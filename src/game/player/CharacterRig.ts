import * as THREE from 'three';
import type { OutfitConfig } from '../types';
import {
  createKitengeTexture,
  getSharedFabricBumpTexture,
  getSharedSkinBumpTexture,
} from '../world/ProceduralTextures';
import {
  createAnatomicalHand,
  createFaceTexture,
  createHeadConformalShell,
  createOrganicAfroGeometry,
  createSculptedArmGeometry,
  createSculptedBareFoot,
  createSculptedEarGeometry,
  createSculptedHeadGeometry,
  createSculptedLegGeometry,
  createSculptedNeckGeometry,
  createSculptedPelvisGeometry,
  createSculptedSneaker,
  createSculptedTorsoGeometry,
  evalHeadPoint,
  getSharedEyeTexture,
  type ArticulatedHandRig,
} from './HumanoidGeometry';

export type HairStyle =
  | 'fade'
  | 'locs'
  | 'afro'
  | 'bun'
  | 'headwrap'
  | 'cap'
  | 'braids'
  | 'cornrows';
export type CharacterAnimState = 'idle' | 'walk' | 'run' | 'jump' | 'talk' | 'wave' | 'sit' | 'seated_talk';
export type CharacterExpression = 'neutral' | 'happy' | 'laugh' | 'serious' | 'warm';
export type FootwearMode = 'shoes' | 'barefoot';

export interface CharacterAppearance {
  gender: 'male' | 'female';
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  headwrapColor?: string;
  topColor: string;
  topPattern: OutfitConfig['topPattern'];
  accentColor: string;
  pantsColor: string;
  shoeColor: string;
  shoeStyle?: 'solid' | 'panda';
  heightScale?: number;
  hasApron?: boolean;
  apronColor?: string;
  hasGlasses?: boolean;
  hatColor?: string;
  hasWatch?: boolean;
  hasEarrings?: boolean;
  hasBeard?: boolean;
  hasMustache?: boolean;
  hasNecklace?: boolean;
  hasBag?: boolean;
  footwearMode?: FootwearMode;
}

const _tmpV = new THREE.Vector3();

/** Remaps front-hemisphere UVs of an eyeball sphere so radial iris maps crisp on +Z */
function createEyeballGeometry(radius: number): THREE.SphereGeometry {
  const g = new THREE.SphereGeometry(radius, 14, 12);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / radius;
    const ny = pos.getY(i) / radius;
    const nz = pos.getZ(i) / radius;
    if (nz >= -0.05) {
      uv.setXY(i, 0.5 + nx * 0.54, 0.5 + ny * 0.54);
    } else {
      uv.setXY(i, 0.02, 0.02); // ivory sclera edge on rear hidden half
    }
  }
  uv.needsUpdate = true;
  return g;
}

export class CharacterRig {
  public readonly root = new THREE.Group();
  private readonly body = new THREE.Group();

  // Real skeletal Bone hierarchy for seamless linear-blend vertex skinning (no limb gaps!)
  private readonly hipsBone = new THREE.Bone();
  private readonly spineBone = new THREE.Bone();
  private readonly chestBone = new THREE.Bone();
  private readonly neckBone = new THREE.Bone();
  private readonly headGroup = new THREE.Group();

  private readonly leftShoulder = new THREE.Bone();
  private readonly leftElbow = new THREE.Bone();
  private readonly leftWrist = new THREE.Bone();
  private readonly rightShoulder = new THREE.Bone();
  private readonly rightElbow = new THREE.Bone();
  private readonly rightWrist = new THREE.Bone();

  private readonly leftHip = new THREE.Bone();
  private readonly leftKnee = new THREE.Bone();
  private readonly leftAnkle = new THREE.Bone();
  private readonly rightHip = new THREE.Bone();
  private readonly rightKnee = new THREE.Bone();
  private readonly rightAnkle = new THREE.Bone();

  // Articulated 5-finger hands (10 individual multi-phalanx fingers total)
  private readonly leftHand: ArticulatedHandRig;
  private readonly rightHand: ArticulatedHandRig;

  // Toggleable sculpted asymmetric footwear vs 5-toe anatomical bare feet
  private readonly leftShoeGroup: THREE.Group;
  private readonly rightShoeGroup: THREE.Group;
  private readonly leftBareGroup: THREE.Group;
  private readonly rightBareGroup: THREE.Group;

  // Facial animation refs
  private readonly mouthCavity: THREE.Mesh;
  private readonly lowerLipAnim: THREE.Mesh;
  private readonly teethLine: THREE.Mesh;
  private readonly leftUpperLid: THREE.Mesh;
  private readonly rightUpperLid: THREE.Mesh;
  private readonly leftBrowRidge: THREE.Mesh;
  private readonly rightBrowRidge: THREE.Mesh;
  private readonly baseLidRotX = -0.34;
  private readonly baseBrowY: number;

  // Outfit / garment detail groups
  private readonly capMesh: THREE.Group;
  private readonly blazerDetailGroup = new THREE.Group();
  private readonly hoodieDetailGroup = new THREE.Group();
  private readonly buttondownDetailGroup = new THREE.Group();
  private readonly cuffMeshes: THREE.Object3D[] = [];
  private readonly shortSleeveMeshes: THREE.Object3D[] = [];
  private readonly longSleeveMeshes: THREE.Object3D[] = [];
  private watchGroup: THREE.Group | null = null;
  private readonly torsoSkinned: THREE.SkinnedMesh;

  private readonly topMat: THREE.MeshStandardMaterial;
  private readonly sleeveMat: THREE.MeshStandardMaterial;
  private readonly pantsMat: THREE.MeshStandardMaterial;
  private readonly shoeMat: THREE.MeshStandardMaterial;
  private readonly capMat: THREE.MeshStandardMaterial;
  private topTex: THREE.CanvasTexture | null = null;
  private sleeveTex: THREE.CanvasTexture | null = null;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private readonly hipRestY = 0.915;
  private readonly isFemale: boolean;
  private phase = 0;
  private strideCallbackFired = false;
  private talkGestureTimer = 0;
  private waveTimer = 0;
  private blinkTimer = 2.4 + Math.random() * 2.8;
  private blinkProgress = 0;
  private doubleBlinkQueued = false;
  private prevState: CharacterAnimState = 'idle';
  private landingSquash = 0;
  private visemeClock = Math.random() * 10;
  private inspectHandMode = false;

  constructor(
    appearance: CharacterAppearance,
    contactShadowTex: THREE.Texture,
    enableShadows: boolean
  ) {
    const isFemale = appearance.gender === 'female';
    this.isFemale = isFemale;
    // Realistic adult proportions: ~1.78m male, ~1.67m female (~7.55 heads tall!)
    const scale = (appearance.heightScale ?? 1.0) * (isFemale ? 0.955 : 1.0);

    const shoulderW = isFemale ? 0.172 : 0.198;
    const hipW = isFemale ? 0.088 : 0.086;
    const upperArmLen = 0.282;
    const foreArmLen = 0.256;
    const thighLen = 0.415;
    const shinLen = 0.407;

    const track = <T extends { dispose: () => void }>(item: T): T => {
      this.disposables.push(item);
      return item;
    };

    const setShadow = (m: THREE.Object3D, cast = true) => {
      m.castShadow = enableShadows && cast;
      m.receiveShadow = enableShadows;
    };

    const fabricBump = getSharedFabricBumpTexture();
    const skinBump = getSharedSkinBumpTexture();
    const eyeTex = getSharedEyeTexture();

    const skinColorObj = new THREE.Color(appearance.skinColor);
    const lipLowerObj = skinColorObj
      .clone()
      .multiplyScalar(0.70)
      .lerp(new THREE.Color(0x8a3a36), isFemale ? 0.46 : 0.30);
    const eyelidColorObj = skinColorObj.clone().multiplyScalar(0.84);
    const nailColorObj = skinColorObj.clone().lerp(new THREE.Color(0xc29e8a), 0.24);

    // Subtle sheen/micro-pore equatorial skin material (natural satin specular, never flat plastic)
    const skinMat = track(
      new THREE.MeshPhysicalMaterial({
        color: skinColorObj,
        roughness: 0.56,
        metalness: 0.015,
        sheen: 0.18,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color(0xc98d6b),
        bumpMap: skinBump,
        bumpScale: 0.0014,
      })
    );

    const faceTex = track(
      createFaceTexture(
        appearance.skinColor,
        appearance.hairColor,
        appearance.hairStyle,
        isFemale,
        Boolean(appearance.hasBeard || appearance.hasMustache)
      )
    );
    const faceMat = track(
      new THREE.MeshPhysicalMaterial({
        map: faceTex,
        roughness: 0.54,
        metalness: 0.015,
        sheen: 0.2,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color(0xd09574),
        bumpMap: skinBump,
        bumpScale: 0.0012,
      })
    );

    const eyelidMat = track(
      new THREE.MeshStandardMaterial({
        color: eyelidColorObj,
        roughness: 0.56,
        metalness: 0.01,
      })
    );
    const lashMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x120d0b,
        roughness: 0.85,
      })
    );
    const nailMat = track(
      new THREE.MeshStandardMaterial({
        color: nailColorObj,
        roughness: 0.46,
        metalness: 0.02,
      })
    );
    const hairMat = track(
      new THREE.MeshStandardMaterial({
        color: appearance.hairColor,
        roughness: 0.90,
        metalness: 0.03,
        bumpMap: fabricBump,
        bumpScale: 0.026,
      })
    );
    this.topTex = createKitengeTexture(
      appearance.topColor,
      appearance.accentColor,
      appearance.topPattern
    );
    this.topMat = track(
      new THREE.MeshStandardMaterial({
        map: this.topTex,
        bumpMap: fabricBump,
        bumpScale: 0.013,
        roughness: 0.78,
        metalness: 0.03,
      })
    );
    // Dedicated sleeve/collar material: for blazers & button-downs, uses solid matching cloth so front placket/tie never wrap onto arms!
    this.sleeveTex =
      appearance.topPattern === 'blazer' || appearance.topPattern === 'buttondown'
        ? createKitengeTexture(appearance.topColor, appearance.topColor, 'solid')
        : null;
    this.sleeveMat = track(
      new THREE.MeshStandardMaterial({
        map: this.sleeveTex ?? this.topTex,
        bumpMap: fabricBump,
        bumpScale: 0.013,
        roughness: 0.78,
        metalness: 0.03,
      })
    );
    this.pantsMat = track(
      new THREE.MeshStandardMaterial({
        color: appearance.pantsColor,
        bumpMap: fabricBump,
        bumpScale: 0.015,
        roughness: 0.84,
        metalness: 0.02,
      })
    );
    this.shoeMat = track(
      new THREE.MeshStandardMaterial({
        color: appearance.shoeColor,
        roughness: 0.44,
        metalness: 0.08,
        bumpMap: fabricBump,
        bumpScale: 0.004,
      })
    );
    const soleMat = track(new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.74 }));
    const treadMat = track(new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.92 }));
    const sockMat = track(new THREE.MeshStandardMaterial({ color: 0x252830, roughness: 0.88 }));
    const beltMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1c1714, roughness: 0.36, metalness: 0.22 })
    );
    const goldMat = track(
      new THREE.MeshStandardMaterial({ color: 0xe6ba52, roughness: 0.22, metalness: 0.9 })
    );
    const steelMat = track(
      new THREE.MeshStandardMaterial({ color: 0xd0d9e3, roughness: 0.22, metalness: 0.88 })
    );
    const trimAccentMat = track(
      new THREE.MeshStandardMaterial({
        color: appearance.accentColor,
        bumpMap: fabricBump,
        bumpScale: 0.009,
        roughness: 0.7,
      })
    );
    const shirtInnerMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf1efe9,
        bumpMap: fabricBump,
        bumpScale: 0.007,
        roughness: 0.76,
      })
    );
    this.capMat = track(
      new THREE.MeshStandardMaterial({
        color: appearance.hatColor || '#1e293b',
        bumpMap: fabricBump,
        bumpScale: 0.012,
        roughness: 0.72,
      })
    );

    // Grounded soft contact shadow disc at bottom-center (y = 0.016)
    const shadowDisc = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.96, 0.96)),
      track(
        new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.54,
        })
      )
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.016;
    this.root.add(shadowDisc);

    // Body scaled around feet flush at y = 0.000
    this.body.scale.setScalar(scale);
    this.root.add(this.body);

    // --- 1. Skeletal Spine Hierarchy ---
    this.hipsBone.position.set(0, this.hipRestY, 0);
    this.body.add(this.hipsBone);

    this.spineBone.position.set(0, 0.085, 0);
    this.hipsBone.add(this.spineBone);

    this.chestBone.position.set(0, 0.175, 0); // local y = 0.260 in hips space
    this.spineBone.add(this.chestBone);

    this.neckBone.position.set(0, 0.282, -0.003); // local y = 0.542 in hips space (world 1.457)
    this.chestBone.add(this.neckBone);

    this.headGroup.position.set(0, 0.066, 0.005); // natural adult neck length (~0.066m exposed above collar!)
    this.neckBone.add(this.headGroup);

    // --- 2. Contoured Pelvis/Hips & Belt (sculpted gluteal contour, zero boxes!) ---
    const pelvisGeo = track(createSculptedPelvisGeometry(isFemale, 24));
    const pelvisMesh = new THREE.Mesh(pelvisGeo, this.pantsMat);
    setShadow(pelvisMesh);
    this.hipsBone.add(pelvisMesh);

    // Sculpted conforming waist belt
    const beltRx = isFemale ? 0.153 : 0.165;
    const beltRz = isFemale ? 0.106 : 0.115;
    const beltGeo = track(new THREE.CylinderGeometry(beltRx, beltRx * 1.015, 0.036, 24, 1, true));
    beltGeo.scale(1.0, 1.0, beltRz / beltRx);
    const belt = new THREE.Mesh(beltGeo, beltMat);
    belt.position.set(0, 0.068, -0.002);
    this.hipsBone.add(belt);

    // Chamfered metallic belt buckle
    const buckleFrame = new THREE.Mesh(track(new THREE.TorusGeometry(0.019, 0.0045, 6, 12)), goldMat);
    buckleFrame.scale.set(1.28, 0.92, 0.58);
    buckleFrame.position.set(0, 0.068, beltRz + 0.001);
    this.hipsBone.add(buckleFrame);

    // --- 3. Seamless Skinned Torso (pectorals/bust, waist taper, spine groove, shoulder blades, trapezius!) ---
    const torsoGeo = track(createSculptedTorsoGeometry(isFemale, 28, true));
    this.torsoSkinned = new THREE.SkinnedMesh(torsoGeo, this.topMat);
    this.torsoSkinned.frustumCulled = false;
    setShadow(this.torsoSkinned);
    this.hipsBone.add(this.torsoSkinned);

    // Subtle folded collar band hugging top of torso smoothly
    const collarGeo = track(new THREE.TorusGeometry(isFemale ? 0.066 : 0.072, 0.010, 8, 20));
    const collarRing = new THREE.Mesh(collarGeo, this.sleeveMat);
    collarRing.rotation.x = Math.PI / 2 + 0.12;
    collarRing.position.set(0, 0.568 - 0.260, -0.001);
    this.chestBone.add(collarRing);

    // Tailored Blazer V-front undershirt & conforming sculpted lapels (no clipping strips!)
    const vShirtCurve = new THREE.Shape();
    vShirtCurve.moveTo(-0.048, 0.295);
    vShirtCurve.lineTo(0.048, 0.295);
    vShirtCurve.lineTo(0.0, 0.075);
    vShirtCurve.closePath();
    const vShirtGeo = track(
      new THREE.ExtrudeGeometry(vShirtCurve, { depth: 0.012, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 2 })
    );
    const vShirt = new THREE.Mesh(vShirtGeo, shirtInnerMat);
    vShirt.position.set(0, 0.0, isFemale ? 0.122 : 0.130);
    vShirt.rotation.x = -0.11;
    this.blazerDetailGroup.add(vShirt);

    // Crisp silk tie inside V-opening for male blazers
    if (!isFemale) {
      const tieShape = new THREE.Shape();
      tieShape.moveTo(-0.012, 0.285);
      tieShape.lineTo(0.012, 0.285);
      tieShape.lineTo(0.019, 0.115);
      tieShape.lineTo(0, 0.088);
      tieShape.lineTo(-0.019, 0.115);
      tieShape.closePath();
      const tieGeo = track(new THREE.ExtrudeGeometry(tieShape, { depth: 0.006, bevelEnabled: false }));
      const tie = new THREE.Mesh(tieGeo, trimAccentMat);
      tie.position.set(0, 0, 0.141);
      tie.rotation.x = -0.11;
      this.blazerDetailGroup.add(tie);
    }

    for (const s of [-1, 1]) {
      const lapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.062, 0.298, isFemale ? 0.068 : 0.076),
        new THREE.Vector3(s * 0.072, 0.220, isFemale ? 0.126 : 0.138),
        new THREE.Vector3(s * 0.044, 0.125, isFemale ? 0.135 : 0.145),
        new THREE.Vector3(s * 0.010, 0.055, isFemale ? 0.124 : 0.133),
      ]);
      const lapGeo = track(new THREE.TubeGeometry(lapCurve, 12, 0.013, 6, false));
      lapGeo.scale(1.25, 1.0, 0.55);
      const lap = new THREE.Mesh(lapGeo, this.sleeveMat);
      this.blazerDetailGroup.add(lap);
    }
    const pocketSq = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.006, 0.028, 3, 6)),
      trimAccentMat
    );
    pocketSq.rotation.z = Math.PI / 2 + 0.08;
    pocketSq.position.set(-0.095, 0.125, isFemale ? 0.128 : 0.136);
    this.blazerDetailGroup.add(pocketSq);
    this.blazerDetailGroup.visible = appearance.topPattern === 'blazer';
    this.chestBone.add(this.blazerDetailGroup);

    // Draped Hoodie cowl hood & curved cord drawstrings
    const hoodCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.082, 0.295, 0.025),
      new THREE.Vector3(-0.105, 0.275, -0.078),
      new THREE.Vector3(0.0,    0.228, -0.145),
      new THREE.Vector3(0.105,  0.275, -0.078),
      new THREE.Vector3(0.082,  0.295, 0.025),
    ]);
    const hoodTube = new THREE.Mesh(track(new THREE.TubeGeometry(hoodCurve, 18, 0.036, 8, false)), this.topMat);
    hoodTube.scale.set(1.0, 0.88, 1.0);
    this.hoodieDetailGroup.add(hoodTube);

    const cordMat = track(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.78 }));
    for (const s of [-1, 1]) {
      const cCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.032, 0.292, isFemale ? 0.082 : 0.090),
        new THREE.Vector3(s * 0.036, 0.215, isFemale ? 0.136 : 0.144),
        new THREE.Vector3(s * 0.031, 0.130, isFemale ? 0.142 : 0.148),
      ]);
      this.hoodieDetailGroup.add(
        new THREE.Mesh(track(new THREE.TubeGeometry(cCurve, 8, 0.0042, 5, false)), cordMat)
      );
    }
    this.hoodieDetailGroup.visible = appearance.topPattern === 'hoodie';
    this.chestBone.add(this.hoodieDetailGroup);

    // Tailored Button-Down open spread collar, subtle collarbone skin V & crisp front shirt buttons (matches Ref 4!)
    const collarStandGeo = track(
      new THREE.CylinderGeometry(isFemale ? 0.068 : 0.075, isFemale ? 0.078 : 0.085, 0.036, 18, 1, true, Math.PI * 0.16, Math.PI * 1.68)
    );
    const collarStandMat = track(
      new THREE.MeshStandardMaterial({
        color: appearance.topColor,
        bumpMap: fabricBump,
        bumpScale: 0.012,
        roughness: 0.76,
        side: THREE.DoubleSide,
      })
    );
    const collarStand = new THREE.Mesh(collarStandGeo, this.sleeveMat);
    collarStand.material = collarStandMat;
    collarStand.position.set(0, 0.312, -0.002);
    this.buttondownDetailGroup.add(collarStand);

    // Folded spread collar flaps left & right angling outward cleanly over upper chest
    for (const s of [-1, 1] as const) {
      const flapShape = new THREE.Shape();
      flapShape.moveTo(0, 0.030);
      flapShape.lineTo(s * 0.064, 0.018);
      flapShape.lineTo(s * 0.076, -0.022);
      flapShape.lineTo(s * 0.022, -0.014);
      flapShape.closePath();
      const flapGeo = track(
        new THREE.ExtrudeGeometry(flapShape, {
          depth: 0.008,
          bevelEnabled: true,
          bevelSize: 0.002,
          bevelThickness: 0.002,
          bevelSegments: 2,
        })
      );
      const flap = new THREE.Mesh(flapGeo, this.sleeveMat);
      flap.position.set(s * 0.016, 0.284, isFemale ? 0.078 : 0.088);
      flap.rotation.set(-0.34, s * 0.42, -s * 0.12);
      this.buttondownDetailGroup.add(flap);
    }
    // Natural open top-button skin collarbone V reveal
    const skinVShape = new THREE.Shape();
    skinVShape.moveTo(-0.042, 0.308);
    skinVShape.lineTo(0.042, 0.308);
    skinVShape.lineTo(0, 0.232);
    skinVShape.closePath();
    const skinVGeo = track(new THREE.ExtrudeGeometry(skinVShape, { depth: 0.010, bevelEnabled: false }));
    const skinV = new THREE.Mesh(skinVGeo, skinMat);
    skinV.position.set(0, 0, isFemale ? 0.072 : 0.082);
    skinV.rotation.x = 0.48;
    this.buttondownDetailGroup.add(skinV);

    // Subtle 3D smoked-pearl buttons down the front chest placket
    const btnMat = track(new THREE.MeshStandardMaterial({ color: 0x454b56, roughness: 0.28, metalness: 0.45 }));
    const btnPos = [
      { y: 0.215, z: 0.140 },
      { y: 0.135, z: 0.146 },
      { y: 0.055, z: 0.138 },
      { y: -0.025, z: 0.128 },
    ];
    for (const bp of btnPos) {
      const bm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0056, 0.0056, 0.004, 10)), btnMat);
      bm.rotation.x = Math.PI * 0.5;
      bm.position.set(0, bp.y, isFemale ? bp.z - 0.008 : bp.z);
      this.buttondownDetailGroup.add(bm);
    }
    this.buttondownDetailGroup.visible = appearance.topPattern === 'buttondown';
    this.chestBone.add(this.buttondownDetailGroup);

    // Continuous curved cloth apron (single seamless shell hugging torso & thighs — zero flat floating box!)
    if (appearance.hasApron) {
      const apronMat = track(
        new THREE.MeshStandardMaterial({
          color: appearance.apronColor || '#f59e0b',
          bumpMap: fabricBump,
          bumpScale: 0.014,
          roughness: 0.82,
          side: THREE.DoubleSide,
        })
      );
      const apSegU = 14;
      const apSegV = 12;
      const aPos: number[] = [];
      const aUv: number[] = [];
      const aIdx: number[] = [];
      const apHTop = 0.455;
      const apHBot = -0.22;
      for (let j = 0; j <= apSegV; j++) {
        const tv = j / apSegV;
        const y = THREE.MathUtils.lerp(apHBot, apHTop, tv);
        // Wider wrap at waist/skirt, narrower bib across chest
        const halfAng = y < 0.09 ? 1.18 : THREE.MathUtils.lerp(1.02, 0.62, (y - 0.09) / (apHTop - 0.09));
        const rx = (isFemale ? 0.172 : 0.184) * (y < 0.09 ? 1.04 : 0.94 + Math.sin(tv * Math.PI) * 0.06);
        const rz = (isFemale ? 0.125 : 0.136) + (y > 0.20 && y < 0.40 ? (isFemale ? 0.026 : 0.016) : 0.004);
        for (let i = 0; i <= apSegU; i++) {
          const tu = i / apSegU;
          const th = THREE.MathUtils.lerp(-halfAng, halfAng, tu);
          aPos.push(Math.sin(th) * rx, y, Math.cos(th) * rz);
          aUv.push(tu, tv);
        }
      }
      const cols = apSegU + 1;
      for (let j = 0; j < apSegV; j++) {
        for (let i = 0; i < apSegU; i++) {
          const a = j * cols + i;
          aIdx.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
        }
      }
      const apGeo = track(new THREE.BufferGeometry());
      apGeo.setAttribute('position', new THREE.Float32BufferAttribute(aPos, 3));
      apGeo.setAttribute('uv', new THREE.Float32BufferAttribute(aUv, 2));
      apGeo.setIndex(aIdx);
      apGeo.computeVertexNormals();
      const apronMesh = new THREE.Mesh(apGeo, apronMat);
      setShadow(apronMesh, false);
      this.hipsBone.add(apronMesh);

      // Apron neck loop & waist tie sash
      const loopCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.082, 0.195, isFemale ? 0.112 : 0.122),
        new THREE.Vector3(-0.072, 0.305, 0.02),
        new THREE.Vector3(0, 0.312, -0.072),
        new THREE.Vector3(0.072, 0.305, 0.02),
        new THREE.Vector3(0.082, 0.195, isFemale ? 0.112 : 0.122),
      ]);
      this.chestBone.add(
        new THREE.Mesh(track(new THREE.TubeGeometry(loopCurve, 16, 0.008, 6, false)), apronMat)
      );
      const sash = new THREE.Mesh(
        track(new THREE.TorusGeometry(beltRx + 0.006, 0.009, 6, 22)),
        apronMat
      );
      sash.rotation.x = Math.PI / 2;
      sash.scale.set(1.0, (beltRz + 0.01) / (beltRx + 0.006), 1.0);
      sash.position.set(0, 0.082, 0);
      this.hipsBone.add(sash);
    }

    // Optional delicate gold chain necklace curving organically around the collarbone
    if (appearance.hasNecklace) {
      const chainCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.295, -0.068),
        new THREE.Vector3(-0.076, 0.282, 0.006),
        new THREE.Vector3(-0.056, 0.246, isFemale ? 0.098 : 0.106),
        new THREE.Vector3(0, 0.214, isFemale ? 0.130 : 0.139),
        new THREE.Vector3(0.056, 0.246, isFemale ? 0.098 : 0.106),
        new THREE.Vector3(0.076, 0.282, 0.006),
      ], true);
      const chain = new THREE.Mesh(track(new THREE.TubeGeometry(chainCurve, 24, 0.0045, 6, true)), goldMat);
      this.chestBone.add(chain);
      const pendant = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.011, 1)), goldMat);
      pendant.scale.set(0.75, 1.25, 0.35);
      pendant.position.set(0, 0.200, isFemale ? 0.136 : 0.144);
      this.chestBone.add(pendant);
    }

    // Optional crossbody urban leather messenger bag — curved strap hugging the exact torso contour!
    if (appearance.hasBag) {
      const leatherMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x30231a,
          roughness: 0.48,
          metalness: 0.14,
          bumpMap: fabricBump,
          bumpScale: 0.008,
        })
      );
      const fz = isFemale ? 0.142 : 0.149;
      const bz = isFemale ? -0.122 : -0.134;
      const strapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.118, 0.525,  0.005), // over left shoulder
        new THREE.Vector3(-0.048, 0.390,  fz),    // across upper chest
        new THREE.Vector3( 0.065, 0.215,  fz * 0.88), // across lower ribs
        new THREE.Vector3( 0.172, 0.048,  0.045), // right hip front
        new THREE.Vector3( 0.180, -0.015, -0.015),// bag ring
        new THREE.Vector3( 0.155, 0.085,  bz * 0.82), // right lower back
        new THREE.Vector3( 0.025, 0.275,  bz),    // mid back
        new THREE.Vector3(-0.095, 0.455,  bz * 0.82), // left scapula
      ], true);
      const strapGeo = track(new THREE.TubeGeometry(strapCurve, 32, 0.011, 6, true));
      const strap = new THREE.Mesh(strapGeo, leatherMat);
      this.hipsBone.add(strap);

      // Softly beveled satchel pouch resting snugly against right hip
      const pouchShape = new THREE.Shape();
      const pw = 0.088, ph = 0.095, r = 0.018;
      pouchShape.moveTo(-pw + r, -ph);
      pouchShape.lineTo(pw - r, -ph);
      pouchShape.quadraticCurveTo(pw, -ph, pw, -ph + r);
      pouchShape.lineTo(pw, ph - r);
      pouchShape.quadraticCurveTo(pw, ph, pw - r, ph);
      pouchShape.lineTo(-pw + r, ph);
      pouchShape.quadraticCurveTo(-pw, ph, -pw, ph - r);
      pouchShape.lineTo(-pw, -ph + r);
      pouchShape.quadraticCurveTo(-pw, -ph, -pw + r, -ph);
      const pouchGeo = track(
        new THREE.ExtrudeGeometry(pouchShape, {
          depth: 0.056,
          bevelEnabled: true,
          bevelSize: 0.012,
          bevelThickness: 0.012,
          bevelSegments: 3,
        })
      );
      pouchGeo.center();
      pouchGeo.rotateY(Math.PI / 2);
      const pouch = new THREE.Mesh(pouchGeo, leatherMat);
      pouch.position.set(isFemale ? 0.205 : 0.210, -0.055, -0.018);
      pouch.rotation.z = 0.06;
      setShadow(pouch, false);
      this.hipsBone.add(pouch);

      const clasp = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.005, 0.022, 3, 6)), steelMat);
      clasp.position.set(isFemale ? 0.246 : 0.251, -0.042, -0.018);
      this.hipsBone.add(clasp);
    }

    // --- 4. Sculpted Anatomical Neck & Single Continuous Sculpted Head ---
    const neckGeo = track(createSculptedNeckGeometry(isFemale, 18));
    const neckMesh = new THREE.Mesh(neckGeo, skinMat);
    setShadow(neckMesh);
    this.neckBone.add(neckMesh);

    const headGeo = track(createSculptedHeadGeometry(isFemale, 44, 34));
    const headMesh = new THREE.Mesh(headGeo, faceMat);
    setShadow(headMesh);
    this.headGroup.add(headMesh);

    // Sculpted anatomical ears (positioned exactly at ear landmark level, angled ~18° back)
    const showEarrings = appearance.hasEarrings ?? isFemale;
    const hoopGeo = showEarrings ? track(new THREE.TorusGeometry(0.0125, 0.0026, 6, 12)) : null;
    for (const s of [-1, 1] as const) {
      evalHeadPoint(s * 1.56, 1.66, isFemale, _tmpV);
      const ear = new THREE.Mesh(track(createSculptedEarGeometry(s)), skinMat);
      ear.position.set(_tmpV.x + s * 0.0025, _tmpV.y, _tmpV.z - 0.006);
      ear.rotation.y = -s * 0.30;
      ear.rotation.z = -s * 0.06;
      this.headGroup.add(ear);

      if (hoopGeo) {
        const hoop = new THREE.Mesh(hoopGeo, goldMat);
        hoop.rotation.y = Math.PI / 2;
        hoop.position.set(_tmpV.x + s * 0.005, _tmpV.y - 0.032, _tmpV.z - 0.002);
        this.headGroup.add(hoop);
      }
    }

    // Recessed glossy eyeballs seated INSIDE the sculpted orbital sockets + blinking curved eyelids!
    const eyeMat = track(
      new THREE.MeshPhysicalMaterial({
        map: eyeTex,
        roughness: 0.08,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
      })
    );
    const eyeRadius = isFemale ? 0.0148 : 0.0144;
    const eyeGeo = track(createEyeballGeometry(eyeRadius));
    const upperLidGeo = track(
      new THREE.SphereGeometry(eyeRadius * 1.10, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)
    );
    const lowerLidGeo = track(
      new THREE.SphereGeometry(eyeRadius * 1.07, 12, 6, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.32)
    );
    const lashCurveGeo = track(
      new THREE.TorusGeometry(eyeRadius * 1.12, isFemale ? 0.0018 : 0.0013, 4, 12, Math.PI * 0.72)
    );
    // Subtle arched expressive 3D eyebrow accent hugging painted feathered brow
    const makeBrowGeo = (s: -1 | 1) => {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 5; k++) {
        const t = k / 5;
        const bt = s * (0.19 + t * 0.39);
        const arch = Math.sin(t * Math.PI) * (isFemale ? -0.028 : -0.012);
        const tail = t > 0.72 ? (t - 0.72) * 0.045 : 0;
        const bp = 1.332 + arch + tail;
        const p = evalHeadPoint(bt, bp, isFemale, new THREE.Vector3());
        p.z += 0.0022;
        pts.push(p);
      }
      return track(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, isFemale ? 0.0023 : 0.0033, 5, false)
      );
    };

    const upperLids: THREE.Mesh[] = [];
    const browMeshes: THREE.Mesh[] = [];
    for (const s of [-1, 1] as const) {
      evalHeadPoint(s * 0.39, 1.505, isFemale, _tmpV);
      const ex = _tmpV.x;
      const ey = _tmpV.y;
      const ez = _tmpV.z - eyeRadius * 0.32; // naturally recessed into orbital socket!

      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, ey, ez);
      eye.scale.set(1.08, 0.92, 0.98);
      this.headGroup.add(eye);

      const uLid = new THREE.Mesh(upperLidGeo, eyelidMat);
      uLid.position.set(ex, ey, ez);
      uLid.scale.set(1.10, 0.95, 1.0);
      uLid.rotation.x = this.baseLidRotX;
      // Attach dark lashline rim right along upper eyelid front edge
      const lash = new THREE.Mesh(lashCurveGeo, lashMat);
      lash.rotation.x = Math.PI / 2;
      lash.rotation.z = Math.PI * 0.14;
      uLid.add(lash);
      this.headGroup.add(uLid);
      upperLids.push(uLid);

      const lLid = new THREE.Mesh(lowerLidGeo, eyelidMat);
      lLid.position.set(ex, ey, ez);
      lLid.scale.set(1.08, 0.95, 1.0);
      lLid.rotation.x = 0.22;
      this.headGroup.add(lLid);

      const bMesh = new THREE.Mesh(makeBrowGeo(s), hairMat);
      this.headGroup.add(bMesh);
      browMeshes.push(bMesh);
    }
    this.leftUpperLid = upperLids[0];
    this.rightUpperLid = upperLids[1];
    this.leftBrowRidge = browMeshes[0];
    this.rightBrowRidge = browMeshes[1];
    this.baseBrowY = 0;

    // Animated lip-sync oral cavity + subtle teeth + lower lip drop (hidden cleanly when mouth is closed!)
    evalHeadPoint(0, 2.195, isFemale, _tmpV);
    const mouthY = _tmpV.y;
    const mouthZ = _tmpV.z;
    const cavityMat = track(new THREE.MeshStandardMaterial({ color: 0x240d0c, roughness: 0.95 }));
    const teethMat = track(new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.25 }));
    const lowerLipMat = track(
      new THREE.MeshStandardMaterial({
        color: lipLowerObj,
        roughness: isFemale ? 0.36 : 0.56,
      })
    );
    this.mouthCavity = new THREE.Mesh(track(new THREE.SphereGeometry(0.017, 10, 6)), cavityMat);
    this.mouthCavity.position.set(0, mouthY, mouthZ - 0.002);
    this.mouthCavity.scale.set(1.05, 0.08, 0.35);
    this.mouthCavity.visible = false;
    this.headGroup.add(this.mouthCavity);

    this.teethLine = new THREE.Mesh(track(new THREE.SphereGeometry(0.013, 8, 5)), teethMat);
    this.teethLine.position.set(0, mouthY + 0.0022, mouthZ - 0.0012);
    this.teethLine.scale.set(1.05, 0.14, 0.22);
    this.teethLine.visible = false;
    this.headGroup.add(this.teethLine);

    this.lowerLipAnim = new THREE.Mesh(track(new THREE.SphereGeometry(0.017, 10, 6)), lowerLipMat);
    this.lowerLipAnim.position.set(0, mouthY - 0.006, mouthZ + 0.001);
    this.lowerLipAnim.scale.set(1.12, 0.26, 0.38);
    this.lowerLipAnim.visible = false;
    this.headGroup.add(this.lowerLipAnim);

    // Conformal groomed facial hair (follows exact sculpted jawline & upper lip — ZERO floating boxes!)
    if (appearance.hasBeard) {
      const beardGeo = track(
        createHeadConformalShell(
          isFemale,
          24,
          12,
          1.98,
          2.84,
          -1.26,
          1.26,
          (theta, phi) => {
            const absT = Math.abs(theta);
            // Cut clean hole around lips so mouth stays clearly visible!
            const mouthCut =
              Math.exp(-0.5 * Math.pow(theta / 0.30, 2)) *
              Math.exp(-0.5 * Math.pow((phi - 2.18) / 0.14, 2));
            const topFade = THREE.MathUtils.smoothstep(phi, 1.98, 2.24);
            const sideFade = 1 - THREE.MathUtils.smoothstep(absT, 0.88, 1.26);
            const botFade = 1 - THREE.MathUtils.smoothstep(phi, 2.66, 2.84);
            const chinThick = Math.exp(-0.5 * Math.pow(theta / 0.45, 2)) * 0.0035;
            const raw = (0.0042 + chinThick) * topFade * sideFade * botFade * (1 - mouthCut * 1.15);
            return Math.max(-0.0015, raw);
          }
        )
      );
      this.headGroup.add(new THREE.Mesh(beardGeo, hairMat));
    }
    if (appearance.hasMustache || appearance.hasBeard) {
      const stachePts: THREE.Vector3[] = [];
      for (let k = -4; k <= 4; k++) {
        const t = k / 4;
        const st = t * 0.30;
        const sp = 2.065 + t * t * 0.068;
        const p = evalHeadPoint(st, sp, isFemale, new THREE.Vector3());
        p.z += 0.0022;
        stachePts.push(p);
      }
      const stacheGeo = track(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stachePts), 14, 0.0048, 6, false)
      );
      stacheGeo.scale(1.0, 0.78, 0.72);
      this.headGroup.add(new THREE.Mesh(stacheGeo, hairMat));
    }

    // Sleek fitted eyeglasses resting on actual nose bridge & curving cleanly over the ears!
    if (appearance.hasGlasses) {
      const frameMat = track(
        new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.2, metalness: 0.82 })
      );
      const lensMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0x182b3a,
          roughness: 0.06,
          metalness: 0.18,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.42,
        })
      );
      evalHeadPoint(0.39, 1.505, isFemale, _tmpV);
      const gx = _tmpV.x;
      const gy = _tmpV.y;
      const gz = _tmpV.z + 0.017;
      const earPt = evalHeadPoint(1.56, 1.52, isFemale, new THREE.Vector3());

      for (const s of [-1, 1] as const) {
        const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.0225, 0.0022, 6, 18)), frameMat);
        rim.scale.set(1.22, 0.84, 0.65);
        rim.position.set(s * gx, gy, gz);
        rim.rotation.y = s * 0.14;
        this.headGroup.add(rim);

        const lens = new THREE.Mesh(track(new THREE.CircleGeometry(0.0215, 16)), lensMat);
        lens.scale.set(1.15, 0.82, 1.0);
        lens.position.set(s * gx, gy, gz - 0.0005);
        lens.rotation.y = s * 0.14;
        this.headGroup.add(lens);

        // Curved temple arm hugging right alongside temple down behind ear helix!
        const tCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * (gx + 0.023), gy + 0.003, gz - 0.003),
          new THREE.Vector3(s * (earPt.x + 0.007), gy + 0.006, 0.036),
          new THREE.Vector3(s * (earPt.x + 0.004), earPt.y + 0.014, earPt.z - 0.008),
          new THREE.Vector3(s * (earPt.x + 0.001), earPt.y - 0.002, earPt.z - 0.024),
        ]);
        this.headGroup.add(
          new THREE.Mesh(track(new THREE.TubeGeometry(tCurve, 12, 0.0018, 5, false)), frameMat)
        );
      }
      const bridgeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-(gx - 0.022), gy + 0.004, gz + 0.001),
        new THREE.Vector3(0, gy + 0.008, gz + 0.007),
        new THREE.Vector3(gx - 0.022, gy + 0.004, gz + 0.001),
      ]);
      this.headGroup.add(
        new THREE.Mesh(track(new THREE.TubeGeometry(bridgeCurve, 8, 0.0019, 5, false)), frameMat)
      );
    }

    // --- 5. Conformal Sculpted Hairstyles (ZERO Z-fighting, braids/locs strictly on sides & back!) ---
    if (appearance.hairStyle === 'fade') {
      // Crisp close-cropped East African tapered buzz/fade hugging the rounded skull with a clean high hairline (Ref 4!)
      const crownGeo = track(
        createHeadConformalShell(
          isFemale,
          40,
          18,
          0.02,
          1.34,
          -Math.PI,
          Math.PI,
          (theta, phi) => {
            const absT = Math.abs(theta);
            const linePhi = absT < 0.72 ? 0.84 : 0.84 + THREE.MathUtils.smoothstep(absT, 0.72, 2.2) * 0.42;
            const mask = 1 - THREE.MathUtils.smoothstep(phi, linePhi - 0.26, linePhi);
            const cornerFill = Math.exp(-0.5 * Math.pow((phi - 0.46) / 0.26, 2)) * 0.0055;
            const topFull = (1 - THREE.MathUtils.smoothstep(phi, 0.20, 0.74)) * 0.0062;
            const micro = Math.sin(theta * 29 + phi * 23) * 0.0009;
            return mask > 0.01 ? (0.0042 + topFull + cornerFill + micro) * mask : -0.002;
          }
        )
      );
      const crownMesh = new THREE.Mesh(crownGeo, hairMat);
      setShadow(crownMesh);
      this.headGroup.add(crownMesh);
    } else if (appearance.hairStyle === 'afro') {
      const afro = new THREE.Mesh(track(createOrganicAfroGeometry(0.146, 28, 20)), hairMat);
      afro.position.set(0, 0.184, -0.018);
      setShadow(afro);
      this.headGroup.add(afro);
    } else if (appearance.hairStyle === 'locs' || appearance.hairStyle === 'braids') {
      const isBraids = appearance.hairStyle === 'braids';
      // Smooth conformal braided scalp crown
      const scalpGeo = track(
        createHeadConformalShell(
          isFemale,
          32,
          14,
          0.02,
          1.25,
          -Math.PI,
          Math.PI,
          (theta, phi) => {
            const absT = Math.abs(theta);
            const linePhi = absT < 0.75 ? 0.82 : 0.82 + THREE.MathUtils.smoothstep(absT, 0.75, 2.2) * 0.42;
            const mask = 1 - THREE.MathUtils.smoothstep(phi, linePhi - 0.16, linePhi);
            const rib = Math.cos(theta * (isBraids ? 16 : 12)) * 0.0022;
            return mask > 0.01 ? (0.0085 + rib) * mask : -0.002;
          }
        )
      );
      const scalp = new THREE.Mesh(scalpGeo, hairMat);
      setShadow(scalp);
      this.headGroup.add(scalp);

      // Flowing curved TubeGeometry strands draped ONLY around sides & rear (NEVER in front of face!)
      // Remember: theta = 0 is FRONT (+Z), theta = ±PI is REAR (-Z)!
      // So abs(theta) in [0.95 .. PI] places strands cleanly from beside the temples around the back!
      const strandCount = isBraids ? 18 : 14;
      const cuffGeo = track(new THREE.CylinderGeometry(0.0105, 0.0105, 0.014, 7));
      for (let i = 0; i < strandCount; i++) {
        const frac = i / (strandCount - 1); // 0..1 across left temple -> rear -> right temple
        const theta = THREE.MathUtils.lerp(0.98, Math.PI * 2 - 0.98, frac); // wrapped around PI (back -Z!)
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta); // <= 0.55 near temple, -1.0 at dead rear
        const pRoot = evalHeadPoint(theta, 0.56, isFemale, new THREE.Vector3());
        const pMid1 = evalHeadPoint(theta, 1.32, isFemale, new THREE.Vector3());
        pMid1.x += sinT * 0.015;
        pMid1.z += cosT * 0.015;
        // Tuck side temple strands gently slightly behind cheekbones/ears so face stays 100% clear!
        if (cosT > 0.1) pMid1.z -= (cosT - 0.1) * 0.025;
        const dropLen = isBraids ? 0.25 + (i % 3) * 0.022 : 0.18 + (i % 3) * 0.018;
        const pMid2 = new THREE.Vector3(
          pMid1.x + sinT * 0.018,
          pMid1.y - dropLen * 0.54,
          pMid1.z + cosT * 0.014 - 0.008
        );
        const pTip = new THREE.Vector3(
          pMid2.x + sinT * 0.010,
          pMid1.y - dropLen,
          pMid2.z + cosT * 0.010 - 0.010
        );
        const curve = new THREE.CatmullRomCurve3([pRoot, pMid1, pMid2, pTip]);
        const rad = isBraids ? 0.0088 : 0.0112;
        const strand = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 12, rad, 6, false)), hairMat);
        setShadow(strand, i % 2 === 0);
        this.headGroup.add(strand);

        if (i % 4 === 1) {
          const cuffPos = curve.getPoint(0.84);
          const cuff = new THREE.Mesh(cuffGeo, goldMat);
          cuff.position.copy(cuffPos);
          this.headGroup.add(cuff);
        }
      }
    } else if (appearance.hairStyle === 'cornrows') {
      // Conformal front-to-back braided cornrow ridges strictly BEHIND the forehead hairline!
      const rowsGeo = track(
        createHeadConformalShell(
          isFemale,
          44,
          20,
          0.02,
          1.98,
          -Math.PI,
          Math.PI,
          (theta, phi) => {
            const absT = Math.abs(theta);
            const p = evalHeadPoint(theta, phi, isFemale, _tmpV);
            // Only grow behind forehead hairline (front line at phi ≈ 0.88, curving down rear to nape phi ≈ 1.92)
            const edgePhi = absT < 0.78 ? 0.86 : 0.86 + THREE.MathUtils.smoothstep(absT, 0.78, 2.2) * 1.06;
            const mask = 1 - THREE.MathUtils.smoothstep(phi, edgePhi - 0.14, edgePhi);
            if (mask <= 0.01) return -0.002;
            // Parallel front-to-back rows parameterized by lateral X coordinate across the skull!
            const rowWave = Math.pow(Math.abs(Math.cos(p.x * Math.PI / 0.020)), 1.6);
            return (0.0025 + rowWave * 0.0082) * mask;
          }
        )
      );
      const rowsMesh = new THREE.Mesh(rowsGeo, hairMat);
      setShadow(rowsMesh);
      this.headGroup.add(rowsMesh);
    } else if (appearance.hairStyle === 'bun') {
      const baseGeo = track(
        createHeadConformalShell(
          isFemale,
          32,
          14,
          0.02,
          1.62,
          -Math.PI,
          Math.PI,
          (theta, phi) => {
            const absT = Math.abs(theta);
            const edgePhi = absT < 0.78 ? 0.84 : 0.84 + THREE.MathUtils.smoothstep(absT, 0.78, 2.2) * 0.72;
            const mask = 1 - THREE.MathUtils.smoothstep(phi, edgePhi - 0.15, edgePhi);
            return mask > 0.01 ? 0.0075 * mask : -0.002;
          }
        )
      );
      this.headGroup.add(new THREE.Mesh(baseGeo, hairMat));
      const band = new THREE.Mesh(track(new THREE.TorusGeometry(0.044, 0.0085, 6, 14)), trimAccentMat);
      band.position.set(0, 0.215, -0.068);
      band.rotation.x = Math.PI / 2 - 0.52;
      this.headGroup.add(band);
      const bun = new THREE.Mesh(track(createOrganicAfroGeometry(0.058, 16, 12)), hairMat);
      bun.position.set(0, 0.246, -0.088);
      setShadow(bun);
      this.headGroup.add(bun);
    } else if (appearance.hairStyle === 'headwrap') {
      const wrapTex = track(
        createKitengeTexture(
          appearance.headwrapColor || '#d97706',
          appearance.accentColor || '#fde68a',
          'kitenge'
        )
      );
      const wrapMat = track(
        new THREE.MeshStandardMaterial({
          map: wrapTex,
          bumpMap: fabricBump,
          bumpScale: 0.016,
          roughness: 0.74,
        })
      );
      const wrapGeo = track(
        createHeadConformalShell(
          isFemale,
          34,
          14,
          0.02,
          1.45,
          -Math.PI,
          Math.PI,
          (theta, phi) => {
            const absT = Math.abs(theta);
            const edgePhi = absT < 0.8 ? 0.90 : 0.90 + THREE.MathUtils.smoothstep(absT, 0.8, 2.3) * 0.50;
            const mask = 1 - THREE.MathUtils.smoothstep(phi, edgePhi - 0.14, edgePhi);
            const pleats = Math.sin(phi * 26 + theta * 2) * 0.0045;
            const loft = (1 - THREE.MathUtils.smoothstep(phi, 0.15, 0.88)) * 0.026;
            return mask > 0.01 ? (0.018 + loft + pleats) * mask : -0.002;
          }
        )
      );
      const wrapMesh = new THREE.Mesh(wrapGeo, wrapMat);
      setShadow(wrapMesh);
      this.headGroup.add(wrapMesh);

      const band = new THREE.Mesh(track(new THREE.TorusGeometry(0.092, 0.015, 8, 22)), wrapMat);
      band.rotation.x = Math.PI / 2 - 0.22;
      band.scale.set(0.92, 1.12, 1.0);
      band.position.set(0, 0.186, -0.006);
      this.headGroup.add(band);

      const knot = new THREE.Mesh(track(new THREE.SphereGeometry(0.044, 14, 10)), wrapMat);
      knot.scale.set(1.22, 0.78, 0.86);
      knot.position.set(0, 0.232, 0.046);
      this.headGroup.add(knot);
    }

    // Optional toggleable curved baseball cap (conformal dome + sculpted curved visor brim!)
    this.capMesh = new THREE.Group();
    const capDomeGeo = track(
      createHeadConformalShell(isFemale, 32, 14, 0.02, 1.18, -Math.PI, Math.PI, (_t, p) => {
        const edge = 1 - THREE.MathUtils.smoothstep(p, 1.02, 1.18);
        return edge > 0.01 ? (0.015 + Math.exp(-0.5 * Math.pow((p - 0.55) / 0.30, 2)) * 0.008) * edge : -0.002;
      })
    );
    const capDome = new THREE.Mesh(capDomeGeo, this.capMat);
    const capBtn = new THREE.Mesh(track(new THREE.SphereGeometry(0.010, 8, 6)), this.capMat);
    capBtn.position.set(0, 0.262, -0.004);
    // Bold curved duckbill visor brim extending clearly forward over brow
    const brimGeo = track(new THREE.BoxGeometry(0.175, 0.007, 0.095, 14, 1, 5));
    const bPos = brimGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bPos.count; i++) {
      const bx = bPos.getX(i);
      const by = bPos.getY(i);
      const bz = bPos.getZ(i); // -0.0475 back to +0.0475 tip
      const zNorm = (bz + 0.0475) / 0.095;
      const roundScale = Math.sqrt(Math.max(0.14, 1 - Math.pow(bx / 0.092, 2) * 0.72));
      const newZ = bz * roundScale;
      const curveY = by - Math.pow(bx / 0.090, 2) * 0.022 - zNorm * 0.020;
      bPos.setXYZ(i, bx, curveY, newZ);
    }
    brimGeo.computeVertexNormals();
    const brim = new THREE.Mesh(brimGeo, this.capMat);
    brim.position.set(0, 0.186, 0.118);
    this.capMesh.add(capDome, capBtn, brim);
    this.capMesh.visible = appearance.hairStyle === 'cap' || Boolean(appearance.hatColor);
    this.headGroup.add(this.capMesh);

    // --- 6. Seamless Skinned Arms + Articulated 5-Finger Hands ---
    const showWatch = appearance.hasWatch ?? true;
    const isButtonDown = appearance.topPattern === 'buttondown';
    const isLongSleeve =
      appearance.topPattern === 'blazer' || appearance.topPattern === 'hoodie' || isButtonDown;

    const buildSkinnedArm = (
      shBone: THREE.Bone,
      elBone: THREE.Bone,
      wrBone: THREE.Bone,
      side: -1 | 1
    ): ArticulatedHandRig => {
      shBone.position.set(side * shoulderW, 0.436 - 0.260, -0.004);
      this.chestBone.add(shBone);

      elBone.position.set(0, -upperArmLen, 0);
      shBone.add(elBone);

      wrBone.position.set(0, -foreArmLen, 0);
      elBone.add(wrBone);

      // Short-sleeve top + seamless skinned exposed arm (biceps -> elbow -> forearm -> wrist!)
      const shortSleeveGeo = track(
        createSculptedArmGeometry(isFemale, upperArmLen, foreArmLen, 'sleeve', side, 16, true)
      );
      const shortSleeve = new THREE.SkinnedMesh(shortSleeveGeo, this.sleeveMat);
      shortSleeve.frustumCulled = false;
      shortSleeve.visible = !isLongSleeve;
      setShadow(shortSleeve);
      shBone.add(shortSleeve);

      const lowerSkinGeo = track(
        createSculptedArmGeometry(isFemale, upperArmLen, foreArmLen, 'lower_skin', side, 16, true)
      );
      const lowerSkin = new THREE.SkinnedMesh(lowerSkinGeo, skinMat);
      lowerSkin.frustumCulled = false;
      lowerSkin.visible = !isLongSleeve;
      setShadow(lowerSkin);
      shBone.add(lowerSkin);

      // Long-sleeve full tailored arm (uses solid sleeveMat for blazer so tie/shirt never leak onto arms!)
      const longSleeveGeo = track(
        createSculptedArmGeometry(isFemale, upperArmLen, foreArmLen, 'full', side, 16, true)
      );
      const longSleeve = new THREE.SkinnedMesh(longSleeveGeo, this.sleeveMat);
      longSleeve.frustumCulled = false;
      longSleeve.visible = isLongSleeve;
      setShadow(longSleeve);
      shBone.add(longSleeve);

      this.shortSleeveMeshes.push(shortSleeve, lowerSkin);
      this.longSleeveMeshes.push(longSleeve);

      // Tailored buttoned shirt cuff ring just above wrist for button-down shirts
      const cuff = new THREE.Mesh(
        track(new THREE.CylinderGeometry(isFemale ? 0.032 : 0.036, isFemale ? 0.030 : 0.034, 0.056, 14)),
        this.sleeveMat
      );
      cuff.position.y = 0.054;
      cuff.visible = isButtonDown;
      wrBone.add(cuff);
      this.cuffMeshes.push(cuff);

      // Metallic silver-bezel wristwatch on anatomical LEFT wrist (side = +1 when facing +Z, matching Ref 4!)
      if (side === 1 && showWatch) {
        const wg = new THREE.Group();
        const strap = new THREE.Mesh(
          track(new THREE.TorusGeometry(isFemale ? 0.028 : 0.032, 0.0058, 6, 16)),
          beltMat
        );
        strap.rotation.x = Math.PI / 2;
        strap.scale.set(0.88, 1.12, 1.0);
        strap.position.y = 0.016;
        const bezel = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.0165, 0.0165, 0.0075, 14)),
          steelMat
        );
        bezel.rotation.z = Math.PI / 2;
        bezel.position.set(0.029, 0.016, 0.004);
        const face = new THREE.Mesh(
          track(new THREE.CircleGeometry(0.013, 14)),
          track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.14, metalness: 0.45 }))
        );
        face.rotation.y = Math.PI / 2;
        face.position.set(0.0332, 0.016, 0.004);
        wg.add(strap, bezel, face);
        // Visible on short sleeves AND seated neatly below button-down cuff (hidden only under blazer/hoodie!)
        wg.visible = !isLongSleeve || isButtonDown;
        wrBone.add(wg);
        this.watchGroup = wg;
      }

      // True 5-finger articulated anatomical hand!
      const hand = createAnatomicalHand(side, isFemale, skinMat, nailMat, track, enableShadows);
      wrBone.add(hand.group);

      // Store skeleton bindings after world matrix update below
      return hand;
    };

    this.leftHand = buildSkinnedArm(this.leftShoulder, this.leftElbow, this.leftWrist, -1);
    this.rightHand = buildSkinnedArm(this.rightShoulder, this.rightElbow, this.rightWrist, 1);

    // --- 7. Seamless Skinned Legs + Asymmetric Sneakers & Toggleable 5-Toe Bare Feet ---
    const legSkinnedPairs: Array<{ mesh: THREE.SkinnedMesh; bones: THREE.Bone[] }> = [];
    const buildSkinnedLeg = (
      hBone: THREE.Bone,
      kBone: THREE.Bone,
      aBone: THREE.Bone,
      side: -1 | 1
    ) => {
      hBone.position.set(side * hipW, -0.005, 0);
      this.hipsBone.add(hBone);

      kBone.position.set(0, -thighLen, 0);
      hBone.add(kBone);

      aBone.position.set(0, -shinLen, 0); // world y = 0.915 - 0.005 - 0.415 - 0.407 = 0.088m!
      kBone.add(aBone);

      const legGeo = track(createSculptedLegGeometry(isFemale, thighLen, shinLen, 18, true));
      const legMesh = new THREE.SkinnedMesh(legGeo, this.pantsMat);
      legMesh.frustumCulled = false;
      setShadow(legMesh);
      hBone.add(legMesh);
      legSkinnedPairs.push({ mesh: legMesh, bones: [hBone, kBone, aBone] });

      const shoe = createSculptedSneaker(
        side,
        isFemale,
        this.shoeMat,
        soleMat,
        treadMat,
        trimAccentMat,
        sockMat,
        track,
        enableShadows
      );
      const pandaGroup = shoe.userData.pandaGroup as THREE.Group | undefined;
      if (pandaGroup) pandaGroup.visible = appearance.shoeStyle === 'panda';
      const bare = createSculptedBareFoot(side, isFemale, skinMat, nailMat, track, enableShadows);
      const isBare = appearance.footwearMode === 'barefoot';
      shoe.visible = !isBare;
      bare.visible = isBare;
      aBone.add(shoe, bare);
      return { shoe, bare };
    };

    const lf = buildSkinnedLeg(this.leftHip, this.leftKnee, this.leftAnkle, -1);
    const rf = buildSkinnedLeg(this.rightHip, this.rightKnee, this.rightAnkle, 1);
    this.leftShoeGroup = lf.shoe;
    this.leftBareGroup = lf.bare;
    this.rightShoeGroup = rf.shoe;
    this.rightBareGroup = rf.bare;

    // Bind ALL skeletons in clean rest pose once all bone transforms exist!
    this.root.updateMatrixWorld(true);

    const torsoSkeleton = new THREE.Skeleton([this.hipsBone, this.spineBone, this.chestBone]);
    this.torsoSkinned.bind(torsoSkeleton);

    const leftArmBones = [this.leftShoulder, this.leftElbow, this.leftWrist];
    const rightArmBones = [this.rightShoulder, this.rightElbow, this.rightWrist];
    const leftArmSkel = new THREE.Skeleton(leftArmBones);
    const rightArmSkel = new THREE.Skeleton(rightArmBones);
    this.leftShoulder.children.forEach((c) => {
      if ((c as THREE.SkinnedMesh).isSkinnedMesh) {
        (c as THREE.SkinnedMesh).bind(leftArmSkel);
      }
    });
    this.rightShoulder.children.forEach((c) => {
      if ((c as THREE.SkinnedMesh).isSkinnedMesh) {
        (c as THREE.SkinnedMesh).bind(rightArmSkel);
      }
    });

    for (const pair of legSkinnedPairs) {
      pair.mesh.bind(new THREE.Skeleton(pair.bones));
    }

    // Apply natural relaxed finger cascade immediately at construction
    this.applyFingerPose(this.leftHand, -1, 0.24, 0.04, 1);
    this.applyFingerPose(this.rightHand, 1, 0.24, 0.04, 1);
  }

  /**
   * Switches between sculpted asymmetric sneakers and 5-toe anatomical bare feet.
   */
  setFootwearMode(mode: FootwearMode): void {
    const bare = mode === 'barefoot';
    this.leftShoeGroup.visible = !bare;
    this.rightShoeGroup.visible = !bare;
    this.leftBareGroup.visible = bare;
    this.rightBareGroup.visible = bare;
  }

  /**
   * Optional inspector pose that presents the right hand gently forward & open so all 5 fingers are clearly visible.
   */
  setInspectHandMode(active: boolean): void {
    this.inspectHandMode = active;
  }

  applyOutfit(outfit: OutfitConfig): void {
    const newTex = createKitengeTexture(outfit.topColor, outfit.accentColor, outfit.topPattern);
    this.topMat.map = newTex;
    this.topMat.needsUpdate = true;
    this.topTex?.dispose();
    this.topTex = newTex;

    this.sleeveTex?.dispose();
    this.sleeveTex =
      outfit.topPattern === 'blazer' || outfit.topPattern === 'buttondown'
        ? createKitengeTexture(outfit.topColor, outfit.topColor, 'solid')
        : null;
    this.sleeveMat.map = this.sleeveTex ?? newTex;
    this.sleeveMat.needsUpdate = true;

    const isBtn = outfit.topPattern === 'buttondown';
    const isLong = outfit.topPattern === 'blazer' || outfit.topPattern === 'hoodie' || isBtn;
    this.blazerDetailGroup.visible = outfit.topPattern === 'blazer';
    this.hoodieDetailGroup.visible = outfit.topPattern === 'hoodie';
    this.buttondownDetailGroup.visible = isBtn;
    for (const c of this.cuffMeshes) c.visible = isBtn;
    for (const m of this.shortSleeveMeshes) m.visible = !isLong;
    for (const m of this.longSleeveMeshes) m.visible = isLong;
    if (this.watchGroup) {
      const wantWatch = outfit.hasWatch ?? true;
      this.watchGroup.visible = wantWatch && (!isLong || isBtn);
    }

    this.pantsMat.color.set(outfit.pantsColor);
    this.shoeMat.color.set(outfit.shoeColor);
    const isPanda = outfit.shoeStyle === 'panda';
    const lp = this.leftShoeGroup.userData.pandaGroup as THREE.Group | undefined;
    const rp = this.rightShoeGroup.userData.pandaGroup as THREE.Group | undefined;
    if (lp) lp.visible = isPanda;
    if (rp) rp.visible = isPanda;
    if (outfit.hatColor) {
      this.capMat.color.set(outfit.hatColor);
      this.capMesh.visible = true;
    } else {
      this.capMesh.visible = false;
    }
  }

  triggerWave(): void {
    this.waveTimer = 1.1;
  }

  /**
   * Applies natural staggered curl & splay across all 5 articulated fingers of a hand.
   * `curl` in [0 = fully open splayed, 0.25 = relaxed idle, 1.0 = athletic sprint fist].
   */
  private applyFingerPose(
    hand: ArticulatedHandRig,
    side: -1 | 1,
    curl: number,
    splay: number,
    damp: number
  ): void {
    const cascade = [0.78, 0.96, 1.12, 1.28]; // index least curled -> pinky most curled!
    const baseSplay = [0.07, 0.01, -0.03, -0.10];
    for (let i = 0; i < 4; i++) {
      const c = Math.min(1.25, curl * cascade[i]);
      // Fingers curl INWARD toward the palm (-side * X) -> rotation around Z is +side * angle?
      // Wait: local finger points along -Y. Rotating by +angle around +Z tilts -Y toward +X!
      // For side = +1 (right hand, palm faces -X), curling inward (-X) is NEGATIVE rot.z (-side * angle)!
      // For side = -1 (left hand, palm faces +X), curling inward (+X) is POSITIVE rot.z (-side * angle)!
      const targetProxZ = -side * (0.06 + c * 1.05);
      const targetDistZ = -side * (0.10 + c * 1.18);
      const targetSplayX = baseSplay[i] * (1 + splay * 1.4);
      const fp = hand.fingerProx[i];
      const fd = hand.fingerDist[i];
      fp.rotation.z = THREE.MathUtils.lerp(fp.rotation.z, targetProxZ, damp);
      fp.rotation.x = THREE.MathUtils.lerp(fp.rotation.x, targetSplayX, damp);
      fd.rotation.z = THREE.MathUtils.lerp(fd.rotation.z, targetDistZ, damp);
    }
    // Thumb opposes across front of palm as fingers curl into a fist
    const tProxZ = -side * (0.12 + curl * 0.58);
    const tDistZ = -side * (0.14 + curl * 0.62);
    hand.thumbProx.rotation.z = THREE.MathUtils.lerp(hand.thumbProx.rotation.z, tProxZ, damp);
    hand.thumbDist.rotation.z = THREE.MathUtils.lerp(hand.thumbDist.rotation.z, tDistZ, damp);
  }

  /**
   * Advances smooth skeletal animation across spine, limbs, ankles, eyelids, lips, and all 10 fingers.
   * Returns true on the exact frame a footstep strikes the ground (for audio sync).
   */
  update(
    dt: number,
    state: CharacterAnimState,
    speedNorm: number,
    lipSyncAmplitude = 0,
    turnRate = 0,
    lookYaw = 0,
    lookPitch = 0,
    expression: CharacterExpression = 'neutral'
  ): boolean {
    let footstep = false;
    const damp = 1 - Math.exp(-12 * dt);
    const bank = THREE.MathUtils.clamp(turnRate, -1, 1);
    const clampedLookYaw = THREE.MathUtils.clamp(lookYaw, -0.55, 0.55);
    const clampedLookPitch = THREE.MathUtils.clamp(lookPitch, -0.24, 0.24);

    // Jump landing squash recovery impulse
    if (this.prevState === 'jump' && state !== 'jump') {
      this.landingSquash = 1.0;
      footstep = true;
    }
    this.prevState = state;
    if (this.landingSquash > 0.001) {
      this.landingSquash = Math.max(0, this.landingSquash - dt * 4.8);
    }
    const squashDip = Math.sin(this.landingSquash * Math.PI) * 0.085;

    // Natural eye blinking with occasional realistic quick double-blink
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkProgress += dt / 0.145;
      if (this.blinkProgress >= 1) {
        this.blinkProgress = 0;
        if (this.doubleBlinkQueued) {
          this.doubleBlinkQueued = false;
          this.blinkTimer = 0.11;
        } else {
          this.doubleBlinkQueued = Math.random() < 0.18;
          this.blinkTimer = 2.6 + Math.random() * 3.1;
        }
      }
    }
    const blinkAmt = this.blinkProgress > 0 ? Math.sin(this.blinkProgress * Math.PI) : 0;
    const laughSquint = expression === 'laugh' ? 0.22 : expression === 'happy' ? 0.09 : 0;
    const lidRotX = this.baseLidRotX + blinkAmt * 1.12 + laughSquint;
    this.leftUpperLid.rotation.x = lidRotX;
    this.rightUpperLid.rotation.x = lidRotX;

    // Subtle expressive eyebrow lift during speech / wave / mood expressions
    const moodBrowOffset =
      expression === 'serious'
        ? -0.0036
        : expression === 'laugh'
        ? 0.0046
        : expression === 'happy' || expression === 'warm'
        ? 0.0024
        : 0;
    const browLift =
      (state === 'talk' || state === 'seated_talk' || this.waveTimer > 0
        ? 0.0022 + Math.min(1, lipSyncAmplitude) * 0.0038
        : state === 'run'
        ? -0.0018
        : 0) + moodBrowOffset;
    this.leftBrowRidge.position.y = THREE.MathUtils.lerp(
      this.leftBrowRidge.position.y,
      this.baseBrowY + browLift,
      damp
    );
    this.rightBrowRidge.position.y = THREE.MathUtils.lerp(
      this.rightBrowRidge.position.y,
      this.baseBrowY + browLift,
      damp
    );
    const browTilt = expression === 'serious' ? 0.12 : expression === 'laugh' ? -0.08 : 0;
    this.leftBrowRidge.rotation.z = THREE.MathUtils.lerp(this.leftBrowRidge.rotation.z, -browTilt, damp);
    this.rightBrowRidge.rotation.z = THREE.MathUtils.lerp(this.rightBrowRidge.rotation.z, browTilt, damp);

    // Viseme-inspired lip-sync + laugh mouth animation
    const baseAmp = Math.min(1, lipSyncAmplitude);
    const amp = expression === 'laugh' ? Math.max(baseAmp, 0.34 + 0.22 * Math.sin(this.talkGestureTimer * 4.5)) : baseAmp;
    if (amp > 0.03) {
      this.visemeClock += dt * (9.5 + amp * 7.5);
      const vowelRound = Math.sin(this.visemeClock * 1.37) * 0.5 + 0.5;
      this.mouthCavity.visible = true;
      this.lowerLipAnim.visible = true;
      this.teethLine.visible = amp > 0.18 || expression === 'laugh' || expression === 'happy';
      this.mouthCavity.scale.y = THREE.MathUtils.lerp(
        this.mouthCavity.scale.y,
        0.18 + amp * (0.42 + vowelRound * 0.25),
        1 - Math.exp(-24 * dt)
      );
      this.mouthCavity.scale.x = THREE.MathUtils.lerp(
        this.mouthCavity.scale.x,
        (expression === 'laugh' ? 1.24 : 1.08) - vowelRound * 0.26,
        1 - Math.exp(-20 * dt)
      );
      this.lowerLipAnim.position.y =
        this.mouthCavity.position.y - 0.004 - this.mouthCavity.scale.y * 0.011;
    } else {
      this.mouthCavity.visible = false;
      this.lowerLipAnim.visible = false;
      this.teethLine.visible = false;
    }

    if (this.waveTimer > 0) {
      this.waveTimer = Math.max(0, this.waveTimer - dt);
    }

    let leftCurl = 0.24;
    let rightCurl = 0.24;
    let leftSplay = 0.05;
    let rightSplay = 0.05;

    if (state === 'walk' || state === 'run') {
      const isRun = state === 'run';
      const freq = isRun ? 11.2 : 6.8;
      this.phase += dt * freq * Math.max(0.45, speedNorm);
      const s = Math.sin(this.phase);
      const c = Math.cos(this.phase);

      if (Math.abs(s) > 0.92 && !this.strideCallbackFired) {
        footstep = true;
        this.strideCallbackFired = true;
      } else if (Math.abs(s) < 0.45) {
        this.strideCallbackFired = false;
      }

      const legAmp = isRun ? 0.88 : 0.50;
      const armAmp = isRun ? 0.86 : 0.42;
      const bob = Math.abs(c) * (isRun ? 0.072 : 0.032);

      this.hipsBone.position.y = THREE.MathUtils.lerp(
        this.hipsBone.position.y,
        this.hipRestY - (isRun ? 0.025 : 0.012) + bob - squashDip,
        damp
      );
      this.hipsBone.rotation.z = THREE.MathUtils.lerp(
        this.hipsBone.rotation.z,
        s * (isRun ? 0.062 : (this.isFemale ? 0.056 : 0.038)) - bank * (isRun ? 0.085 : 0.042),
        damp
      );
      this.hipsBone.rotation.y = THREE.MathUtils.lerp(
        this.hipsBone.rotation.y,
        s * (isRun ? 0.11 : 0.068),
        damp
      );

      // Distributed natural twist & forward lean across lower spine + upper chest!
      const leanX = (isRun ? 0.22 : 0.068) + squashDip * 1.25;
      const twistY = -s * (isRun ? 0.18 : 0.105) + bank * (isRun ? 0.13 : 0.065);
      const sideZ = -s * (isRun ? 0.042 : 0.026) - bank * (isRun ? 0.095 : 0.045);

      this.spineBone.rotation.x = THREE.MathUtils.lerp(this.spineBone.rotation.x, leanX * 0.45, damp);
      this.spineBone.rotation.y = THREE.MathUtils.lerp(this.spineBone.rotation.y, twistY * 0.45, damp);
      this.spineBone.rotation.z = THREE.MathUtils.lerp(this.spineBone.rotation.z, sideZ * 0.45, damp);

      this.chestBone.rotation.x = THREE.MathUtils.lerp(this.chestBone.rotation.x, leanX * 0.55, damp);
      this.chestBone.rotation.y = THREE.MathUtils.lerp(this.chestBone.rotation.y, twistY * 0.55, damp);
      this.chestBone.rotation.z = THREE.MathUtils.lerp(this.chestBone.rotation.z, sideZ * 0.55, damp);
      this.chestBone.scale.setScalar(1);

      this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, s * legAmp, damp);
      this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, -s * legAmp, damp);
      // Natural heel lift & knee drive
      this.leftKnee.rotation.x = THREE.MathUtils.lerp(
        this.leftKnee.rotation.x,
        Math.max(0, -s) * (isRun ? 1.18 : 0.52) + Math.max(0, c) * (isRun ? 0.18 : 0.06) + squashDip * 2.1,
        damp
      );
      this.rightKnee.rotation.x = THREE.MathUtils.lerp(
        this.rightKnee.rotation.x,
        Math.max(0, s) * (isRun ? 1.18 : 0.52) + Math.max(0, -c) * (isRun ? 0.18 : 0.06) + squashDip * 2.1,
        damp
      );

      // Authentic ankle roll (heel-strike dorsiflexion -> toe-off plantarflexion)
      this.leftAnkle.rotation.x = THREE.MathUtils.lerp(this.leftAnkle.rotation.x, -s * (isRun ? 0.28 : 0.17), damp);
      this.rightAnkle.rotation.x = THREE.MathUtils.lerp(this.rightAnkle.rotation.x, s * (isRun ? 0.28 : 0.17), damp);

      this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, -s * armAmp, damp);
      this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, s * armAmp, damp);
      this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, isRun ? -0.10 : -0.055, damp);
      this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, isRun ? 0.10 : 0.055, damp);
      this.leftElbow.rotation.x = THREE.MathUtils.lerp(
        this.leftElbow.rotation.x,
        isRun ? -1.24 : -0.28 - Math.max(0, s) * 0.28,
        damp
      );
      this.rightElbow.rotation.x = THREE.MathUtils.lerp(
        this.rightElbow.rotation.x,
        isRun ? -1.24 : -0.28 - Math.max(0, -s) * 0.28,
        damp
      );
      this.leftWrist.rotation.set(0, 0, 0);
      this.rightWrist.rotation.set(0, 0, 0);

      // Athletic closed fists while sprinting, relaxed curl while walking!
      leftCurl = isRun ? 0.88 : 0.30;
      rightCurl = isRun ? 0.88 : 0.30;
      leftSplay = isRun ? -0.45 : 0.02;
      rightSplay = isRun ? -0.45 : 0.02;

      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        s * 0.06 + bank * 0.18 + clampedLookYaw * 0.6,
        damp
      );
      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        (isRun ? -0.15 : -0.035) + clampedLookPitch * 0.5,
        damp
      );
    } else if (state === 'jump') {
      this.hipsBone.position.y = THREE.MathUtils.lerp(this.hipsBone.position.y, this.hipRestY + 0.07, damp);
      this.hipsBone.rotation.z = THREE.MathUtils.lerp(this.hipsBone.rotation.z, 0, damp);
      this.hipsBone.rotation.y = THREE.MathUtils.lerp(this.hipsBone.rotation.y, -0.06, damp);
      this.spineBone.rotation.x = THREE.MathUtils.lerp(this.spineBone.rotation.x, 0.08, damp);
      this.spineBone.rotation.y = THREE.MathUtils.lerp(this.spineBone.rotation.y, 0.04, damp);
      this.spineBone.rotation.z = THREE.MathUtils.lerp(this.spineBone.rotation.z, 0, damp);
      this.chestBone.rotation.x = THREE.MathUtils.lerp(this.chestBone.rotation.x, 0.11, damp);
      this.chestBone.rotation.y = THREE.MathUtils.lerp(this.chestBone.rotation.y, 0.05, damp);
      this.chestBone.rotation.z = THREE.MathUtils.lerp(this.chestBone.rotation.z, 0, damp);

      this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, -0.64, damp);
      this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, 0.34, damp);
      this.leftKnee.rotation.x = THREE.MathUtils.lerp(this.leftKnee.rotation.x, 0.96, damp);
      this.rightKnee.rotation.x = THREE.MathUtils.lerp(this.rightKnee.rotation.x, 0.56, damp);
      this.leftAnkle.rotation.x = THREE.MathUtils.lerp(this.leftAnkle.rotation.x, 0.32, damp);
      this.rightAnkle.rotation.x = THREE.MathUtils.lerp(this.rightAnkle.rotation.x, 0.28, damp);

      this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, -0.92, damp);
      this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -0.42, damp);
      this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, -0.34, damp);
      this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.36, damp);
      this.leftElbow.rotation.x = THREE.MathUtils.lerp(this.leftElbow.rotation.x, -0.58, damp);
      this.rightElbow.rotation.x = THREE.MathUtils.lerp(this.rightElbow.rotation.x, -0.48, damp);

      leftCurl = 0.14;
      rightCurl = 0.14;
      leftSplay = 0.55;
      rightSplay = 0.55;
    } else if (state === 'sit' || state === 'seated_talk') {
      this.talkGestureTimer += dt * (2.2 + amp * 2.2);
      const isActiveSpeak = state === 'seated_talk';
      const g = isActiveSpeak ? Math.sin(this.talkGestureTimer) : 0;
      const g2 = isActiveSpeak ? Math.cos(this.talkGestureTimer * 0.72) : 0;
      const laughBounce = expression === 'laugh' ? Math.sin(this.talkGestureTimer * 4.8) * 0.045 : 0;
      const leanForward = expression === 'serious' ? 0.17 : expression === 'laugh' ? 0.04 : 0.11;

      this.hipsBone.position.y = THREE.MathUtils.lerp(this.hipsBone.position.y, 0.67, damp);
      this.hipsBone.rotation.set(0, 0, 0);
      this.spineBone.rotation.set(leanForward + laughBounce * 0.4, g2 * 0.03, 0);
      this.chestBone.rotation.set(leanForward + 0.03 + laughBounce * 0.7, g2 * 0.04, 0);
      this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, -1.06, damp);
      this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, -1.06, damp);
      this.leftHip.rotation.z = THREE.MathUtils.lerp(this.leftHip.rotation.z, -0.20, damp);
      this.rightHip.rotation.z = THREE.MathUtils.lerp(this.rightHip.rotation.z, 0.20, damp);
      this.leftKnee.rotation.x = THREE.MathUtils.lerp(this.leftKnee.rotation.x, 1.16, damp);
      this.rightKnee.rotation.x = THREE.MathUtils.lerp(this.rightKnee.rotation.x, 1.16, damp);
      this.leftAnkle.rotation.x = THREE.MathUtils.lerp(this.leftAnkle.rotation.x, 0.14, damp);
      this.rightAnkle.rotation.x = THREE.MathUtils.lerp(this.rightAnkle.rotation.x, 0.14, damp);

      if (isActiveSpeak && (amp > 0.05 || expression === 'laugh' || expression === 'serious')) {
        const gest = 0.24 + amp * 0.42;
        this.rightShoulder.rotation.x = THREE.MathUtils.lerp(
          this.rightShoulder.rotation.x,
          -0.78 - g * 0.22 * gest,
          damp
        );
        this.rightShoulder.rotation.z = THREE.MathUtils.lerp(
          this.rightShoulder.rotation.z,
          0.14 + Math.abs(g2) * 0.08,
          damp
        );
        this.rightElbow.rotation.x = THREE.MathUtils.lerp(
          this.rightElbow.rotation.x,
          -0.96 + g * 0.22,
          damp
        );
        this.rightWrist.rotation.y = THREE.MathUtils.lerp(this.rightWrist.rotation.y, 0.45 + g * 0.18, damp);

        this.leftShoulder.rotation.x = THREE.MathUtils.lerp(
          this.leftShoulder.rotation.x,
          -0.72 + g2 * 0.14 * gest,
          damp
        );
        this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, -0.11, damp);
        this.leftElbow.rotation.x = THREE.MathUtils.lerp(
          this.leftElbow.rotation.x,
          -0.64 - g2 * 0.12,
          damp
        );
        this.leftWrist.rotation.y = THREE.MathUtils.lerp(this.leftWrist.rotation.y, -0.25, damp);

        this.headGroup.rotation.x = THREE.MathUtils.lerp(
          this.headGroup.rotation.x,
          (expression === 'serious' ? 0.05 : -0.02) + g * 0.06 * (0.35 + amp) + laughBounce + clampedLookPitch,
          damp
        );
        this.headGroup.rotation.y = THREE.MathUtils.lerp(
          this.headGroup.rotation.y,
          g2 * 0.09 + clampedLookYaw,
          damp
        );
        leftCurl = 0.24;
        rightCurl = 0.16 - amp * 0.06;
        leftSplay = 0.22;
        rightSplay = 0.44 + amp * 0.25;
      } else {
        this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, -0.82, damp);
        this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -0.82, damp);
        this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, -0.10, damp);
        this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.10, damp);
        this.leftElbow.rotation.x = THREE.MathUtils.lerp(this.leftElbow.rotation.x, -0.28, damp);
        this.rightElbow.rotation.x = THREE.MathUtils.lerp(this.rightElbow.rotation.x, -0.28, damp);
        this.headGroup.rotation.x = THREE.MathUtils.lerp(
          this.headGroup.rotation.x,
          (expression === 'serious' ? 0.05 : -0.02) + clampedLookPitch,
          damp
        );
        this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, clampedLookYaw, damp);
        leftCurl = 0.65;
        rightCurl = 0.65;
      }
    } else if (state === 'talk') {
      this.talkGestureTimer += dt * (2.6 + amp * 2.5);
      const g = Math.sin(this.talkGestureTimer);
      const g2 = Math.cos(this.talkGestureTimer * 0.7);
      this.hipsBone.position.y = THREE.MathUtils.lerp(
        this.hipsBone.position.y,
        this.hipRestY + Math.sin(this.talkGestureTimer * 0.5) * 0.008 - squashDip,
        damp
      );
      this.hipsBone.rotation.z = THREE.MathUtils.lerp(this.hipsBone.rotation.z, g2 * 0.022, damp);
      this.hipsBone.rotation.y = THREE.MathUtils.lerp(this.hipsBone.rotation.y, 0, damp);
      this.spineBone.rotation.set(0.015, g2 * 0.035, -g2 * 0.008);
      this.chestBone.rotation.set(0.02, g2 * 0.045, -g2 * 0.01);
      this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, 0.02, damp);
      this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, -0.02, damp);
      this.leftKnee.rotation.x = THREE.MathUtils.lerp(this.leftKnee.rotation.x, 0.02, damp);
      this.rightKnee.rotation.x = THREE.MathUtils.lerp(this.rightKnee.rotation.x, 0.02, damp);
      this.leftAnkle.rotation.x = THREE.MathUtils.lerp(this.leftAnkle.rotation.x, 0, damp);
      this.rightAnkle.rotation.x = THREE.MathUtils.lerp(this.rightAnkle.rotation.x, 0, damp);

      const gest = 0.28 + amp * 0.56;
      this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -0.52 - g * 0.28 * gest, damp);
      this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.16 + Math.abs(g2) * 0.12, damp);
      this.rightElbow.rotation.x = THREE.MathUtils.lerp(this.rightElbow.rotation.x, -0.82 + g * 0.24, damp);
      this.rightWrist.rotation.y = THREE.MathUtils.lerp(this.rightWrist.rotation.y, 0.45 + g * 0.2, damp);

      this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, -0.34 + g2 * 0.18 * gest, damp);
      this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, -0.12, damp);
      this.leftElbow.rotation.x = THREE.MathUtils.lerp(this.leftElbow.rotation.x, -0.60 - g2 * 0.14, damp);
      this.leftWrist.rotation.y = THREE.MathUtils.lerp(this.leftWrist.rotation.y, -0.35, damp);

      leftCurl = 0.18 - amp * 0.08;
      rightCurl = 0.12 - amp * 0.06;
      leftSplay = 0.32;
      rightSplay = 0.52 + amp * 0.35;

      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        g * 0.075 * (0.4 + amp),
        damp
      );
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, g2 * 0.12, damp);
    } else if (state === 'wave') {
      this.phase += dt * 10.5;
      const w = Math.sin(this.phase);
      this.hipsBone.position.y = THREE.MathUtils.lerp(this.hipsBone.position.y, this.hipRestY, damp);
      this.hipsBone.rotation.z = THREE.MathUtils.lerp(this.hipsBone.rotation.z, -0.025, damp);
      this.spineBone.rotation.set(0, -0.04, 0.018);
      this.chestBone.rotation.set(0, -0.05, 0.022);
      this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, 0, damp);
      this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, 0, damp);
      this.leftKnee.rotation.x = THREE.MathUtils.lerp(this.leftKnee.rotation.x, 0, damp);
      this.rightKnee.rotation.x = THREE.MathUtils.lerp(this.rightKnee.rotation.x, 0, damp);
      this.leftAnkle.rotation.x = THREE.MathUtils.lerp(this.leftAnkle.rotation.x, 0, damp);
      this.rightAnkle.rotation.x = THREE.MathUtils.lerp(this.rightAnkle.rotation.x, 0, damp);

      this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, 0.03, damp);
      this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, -0.085, damp);
      this.leftElbow.rotation.x = THREE.MathUtils.lerp(this.leftElbow.rotation.x, -0.14, damp);

      this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -2.35, damp);
      this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.42 + w * 0.24, damp);
      this.rightElbow.rotation.x = THREE.MathUtils.lerp(this.rightElbow.rotation.x, -0.28, damp);
      this.rightWrist.rotation.y = THREE.MathUtils.lerp(this.rightWrist.rotation.y, 1.35, damp);

      rightCurl = 0.04;
      rightSplay = 0.85;
      leftCurl = 0.25;
    } else {
      // Relaxed natural standing idle with breathing chest expansion & gentle contrapposto sway
      this.phase += dt * 1.75;
      const breath = Math.sin(this.phase);
      const sway = Math.sin(this.phase * 0.36);

      this.hipsBone.position.y = THREE.MathUtils.lerp(
        this.hipsBone.position.y,
        this.hipRestY + breath * 0.005 - squashDip,
        damp
      );
      this.hipsBone.rotation.z = THREE.MathUtils.lerp(this.hipsBone.rotation.z, sway * 0.018, damp * 0.6);
      this.hipsBone.rotation.y = THREE.MathUtils.lerp(this.hipsBone.rotation.y, sway * 0.020, damp * 0.5);

      this.spineBone.rotation.x = THREE.MathUtils.lerp(
        this.spineBone.rotation.x,
        breath * 0.008 + squashDip * 0.6,
        damp
      );
      this.spineBone.rotation.y = THREE.MathUtils.lerp(this.spineBone.rotation.y, -sway * 0.010, damp * 0.5);
      this.spineBone.rotation.z = THREE.MathUtils.lerp(this.spineBone.rotation.z, -sway * 0.008, damp * 0.6);

      this.chestBone.rotation.x = THREE.MathUtils.lerp(
        this.chestBone.rotation.x,
        breath * 0.011 + squashDip * 0.6,
        damp
      );
      this.chestBone.rotation.y = THREE.MathUtils.lerp(this.chestBone.rotation.y, -sway * 0.012, damp * 0.5);
      this.chestBone.rotation.z = THREE.MathUtils.lerp(this.chestBone.rotation.z, -sway * 0.010, damp * 0.6);

      const chestExpand = 1 + (breath * 0.5 + 0.5) * 0.014;
      this.chestBone.scale.set(chestExpand, 1, chestExpand * 1.006);

      // Slight athletic stance knee softness (never hyper-extended broomsticks)
      this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, -0.02 - squashDip * 1.5, damp);
      this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, 0.015 - squashDip * 1.5, damp);
      this.leftKnee.rotation.x = THREE.MathUtils.lerp(this.leftKnee.rotation.x, 0.04 + squashDip * 3.0, damp);
      this.rightKnee.rotation.x = THREE.MathUtils.lerp(this.rightKnee.rotation.x, 0.015 + squashDip * 3.0, damp);
      this.leftAnkle.rotation.x = THREE.MathUtils.lerp(this.leftAnkle.rotation.x, -0.02, damp);
      this.rightAnkle.rotation.x = THREE.MathUtils.lerp(this.rightAnkle.rotation.x, -0.02, damp);

      // Relaxed arms resting outward away from hips (no arm clipping through pelvis!)
      this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, breath * 0.025 + 0.02, damp);
      this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, -0.078, damp);
      this.leftElbow.rotation.x = THREE.MathUtils.lerp(this.leftElbow.rotation.x, -0.14, damp);
      this.leftWrist.rotation.set(0, 0, 0);

      if (this.inspectHandMode) {
        this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -0.68, damp * 1.5);
        this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.14, damp * 1.5);
        this.rightElbow.rotation.x = THREE.MathUtils.lerp(this.rightElbow.rotation.x, -0.85, damp * 1.5);
        this.rightWrist.rotation.y = THREE.MathUtils.lerp(this.rightWrist.rotation.y, 1.05, damp * 1.5);
        rightCurl = 0.08;
        rightSplay = 0.72;
      } else if (this.waveTimer > 0) {
        const w = Math.sin(this.waveTimer * 14);
        this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -2.25, damp * 1.6);
        this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.36 + w * 0.28, damp * 1.6);
        this.rightElbow.rotation.x = THREE.MathUtils.lerp(this.rightElbow.rotation.x, -0.24, damp);
        this.rightWrist.rotation.y = THREE.MathUtils.lerp(this.rightWrist.rotation.y, 1.35, damp);
        rightCurl = 0.05;
        rightSplay = 0.8;
      } else {
        this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -breath * 0.025 + 0.02, damp);
        this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.078, damp);
        this.rightElbow.rotation.x = THREE.MathUtils.lerp(this.rightElbow.rotation.x, -0.14, damp);
        this.rightWrist.rotation.set(0, 0, 0);
      }

      const idleHeadYaw =
        Math.abs(clampedLookYaw) > 0.01
          ? clampedLookYaw
          : Math.sin(this.phase * 0.42) * 0.09;
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        idleHeadYaw,
        damp * (Math.abs(clampedLookYaw) > 0.01 ? 0.65 : 0.4)
      );
      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        breath * 0.010 + clampedLookPitch,
        damp
      );
    }

    if (state !== 'sit' && state !== 'seated_talk') {
      // Natural tiny subtle stance angle (feet not locked parallel touching each other)
      const stanceZ = state === 'idle' ? 0.018 : 0.0;
      this.leftHip.rotation.z = THREE.MathUtils.lerp(this.leftHip.rotation.z, -stanceZ, damp);
      this.rightHip.rotation.z = THREE.MathUtils.lerp(this.rightHip.rotation.z, stanceZ, damp);
      this.leftAnkle.rotation.y = THREE.MathUtils.lerp(this.leftAnkle.rotation.y, state === 'idle' ? -0.06 : 0, damp);
      this.rightAnkle.rotation.y = THREE.MathUtils.lerp(this.rightAnkle.rotation.y, state === 'idle' ? 0.06 : 0, damp);
    }

    this.applyFingerPose(this.leftHand, -1, leftCurl, leftSplay, damp);
    this.applyFingerPose(this.rightHand, 1, rightCurl, rightSplay, damp);

    return footstep;
  }

  dispose(): void {
    this.topTex?.dispose();
    this.sleeveTex?.dispose();
    this.disposables.forEach((d) => d.dispose());
  }
}
