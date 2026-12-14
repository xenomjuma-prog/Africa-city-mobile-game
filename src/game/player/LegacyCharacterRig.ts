import * as THREE from 'three';
import type { OutfitConfig } from '../types';
import {
  createKitengeTexture,
  getSharedFabricBumpTexture,
  getSharedSkinBumpTexture,
} from '../world/ProceduralTextures';

export type HairStyle =
  | 'fade'
  | 'locs'
  | 'afro'
  | 'bun'
  | 'headwrap'
  | 'cap'
  | 'braids'
  | 'cornrows';
export type CharacterAnimState = 'idle' | 'walk' | 'run' | 'jump' | 'talk' | 'wave' | 'sit';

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
}

export class LegacyCharacterRig {
  public readonly root = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly mouthMesh: THREE.Mesh;
  private readonly upperLipMesh: THREE.Mesh;
  private readonly leftEyelid: THREE.Mesh;
  private readonly rightEyelid: THREE.Mesh;
  private readonly leftBrow: THREE.Mesh;
  private readonly rightBrow: THREE.Mesh;
  private readonly leftArm = new THREE.Group();
  private readonly leftForeArm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly rightForeArm = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly leftShin = new THREE.Group();
  private readonly leftFoot = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly rightShin = new THREE.Group();
  private readonly rightFoot = new THREE.Group();
  private readonly capMesh: THREE.Group;
  private readonly chestMesh: THREE.Mesh;
  private readonly blazerDetailGroup = new THREE.Group();
  private readonly hoodieDetailGroup = new THREE.Group();

  private readonly topMat: THREE.MeshStandardMaterial;
  private readonly pantsMat: THREE.MeshStandardMaterial;
  private readonly shoeMat: THREE.MeshStandardMaterial;
  private readonly capMat: THREE.MeshStandardMaterial;
  private topTex: THREE.CanvasTexture | null = null;
  private readonly disposables: Array<{ dispose: () => void }> = [];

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

  constructor(
    appearance: CharacterAppearance,
    contactShadowTex: THREE.Texture,
    enableShadows: boolean
  ) {
    const scale = appearance.heightScale ?? 1.0;
    const isFemale = appearance.gender === 'female';
    const shoulderW = isFemale ? 0.212 : 0.258;
    const torsoW = isFemale ? 0.335 : 0.415;
    const waistW = isFemale ? 0.285 : 0.36;
    const hipW = isFemale ? 0.112 : 0.104;

    const track = <T extends { dispose: () => void }>(item: T): T => {
      this.disposables.push(item);
      return item;
    };

    const setShadow = (m: THREE.Object3D, cast = true) => {
      m.castShadow = enableShadows && cast;
      m.receiveShadow = enableShadows;
    };

    // Shared linear micro-bump maps (not pushed to per-rig disposables)
    const fabricBump = getSharedFabricBumpTexture();
    const skinBump = getSharedSkinBumpTexture();

    // Natural equatorial skin material with soft micro-pore specular response
    const skinColorObj = new THREE.Color(appearance.skinColor);
    const lipColorObj = skinColorObj.clone().multiplyScalar(0.56).lerp(new THREE.Color(0x5b2824), 0.35);
    const eyelidColorObj = skinColorObj.clone().multiplyScalar(0.86);
    const nostrilShadeObj = skinColorObj.clone().multiplyScalar(0.36);

    const skinMat = track(
      new THREE.MeshStandardMaterial({
        color: skinColorObj,
        roughness: 0.56,
        metalness: 0.025,
        bumpMap: skinBump,
        bumpScale: 0.0018,
      })
    );
    const eyelidMat = track(
      new THREE.MeshStandardMaterial({
        color: eyelidColorObj,
        roughness: 0.58,
        metalness: 0.02,
      })
    );
    const nostrilMat = track(
      new THREE.MeshStandardMaterial({
        color: nostrilShadeObj,
        roughness: 0.88,
        metalness: 0.0,
      })
    );
    const hairMat = track(
      new THREE.MeshStandardMaterial({
        color: appearance.hairColor,
        roughness: 0.88,
        metalness: 0.04,
        bumpMap: fabricBump,
        bumpScale: 0.022,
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
        bumpScale: 0.014,
        roughness: 0.76,
        metalness: 0.04,
      })
    );
    this.pantsMat = track(
      new THREE.MeshStandardMaterial({
        color: appearance.pantsColor,
        bumpMap: fabricBump,
        bumpScale: 0.016,
        roughness: 0.84,
        metalness: 0.03,
      })
    );
    this.shoeMat = track(
      new THREE.MeshStandardMaterial({
        color: appearance.shoeColor,
        roughness: 0.46,
        metalness: 0.1,
      })
    );
    const soleMat = track(new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.78 }));
    const treadMat = track(new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.92 }));
    const beltMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.4, metalness: 0.25 })
    );
    const goldMat = track(
      new THREE.MeshStandardMaterial({ color: 0xe6ba52, roughness: 0.22, metalness: 0.88 })
    );
    const steelMat = track(
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.86 })
    );
    const trimAccentMat = track(
      new THREE.MeshStandardMaterial({
        color: appearance.accentColor,
        bumpMap: fabricBump,
        bumpScale: 0.01,
        roughness: 0.72,
      })
    );
    this.capMat = track(
      new THREE.MeshStandardMaterial({
        color: appearance.hatColor || '#1e293b',
        bumpMap: fabricBump,
        bumpScale: 0.012,
        roughness: 0.7,
      })
    );

    // Grounded contact shadow disc at bottom-center (y = 0.028)
    const shadowDisc = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.02, 1.02)),
      track(
        new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.56,
        })
      )
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.028;
    this.root.add(shadowDisc);

    // Rigged body container (scaled around feet at y=0)
    const body = new THREE.Group();
    body.scale.setScalar(scale);
    this.root.add(body);

    // Hips & Pelvis (center ~0.92m above ground)
    this.hips.position.y = 0.92;
    body.add(this.hips);

    const pelvisGeo = track(new THREE.CylinderGeometry(waistW * 0.51, torsoW * (isFemale ? 0.53 : 0.47), 0.17, 12));
    pelvisGeo.scale(1.0, 1.0, isFemale ? 0.66 : 0.58);
    const pelvis = new THREE.Mesh(pelvisGeo, this.pantsMat);
    setShadow(pelvis);
    this.hips.add(pelvis);

    const beltGeo = track(new THREE.CylinderGeometry(waistW * 0.525, waistW * 0.525, 0.052, 12));
    beltGeo.scale(1.0, 1.0, 0.61);
    const belt = new THREE.Mesh(beltGeo, beltMat);
    belt.position.y = 0.072;
    this.hips.add(belt);

    const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.062, 0.048, 0.024)), goldMat);
    buckle.position.set(0, 0.072, waistW * 0.32);
    this.hips.add(buckle);

    // Torso (pivots from waist)
    this.torso.position.y = 0.09;
    this.hips.add(this.torso);

    // Tapered sculpted chest (narrower waist, athletic shoulders)
    const chestGeo = track(new THREE.CylinderGeometry(torsoW * 0.53, waistW * 0.5, 0.47, 14));
    chestGeo.scale(1.0, 1.0, isFemale ? 0.56 : 0.58);
    this.chestMesh = new THREE.Mesh(chestGeo, this.topMat);
    this.chestMesh.position.y = 0.24;
    setShadow(this.chestMesh);
    this.torso.add(this.chestMesh);

    // Subtle chest contour front panel so Kitenge / Blazer textures read crisply without seam distortion
    const frontPanel = new THREE.Mesh(
      track(new THREE.BoxGeometry(torsoW * 0.84, 0.44, 0.185)),
      this.topMat
    );
    frontPanel.position.set(0, 0.235, 0.022);
    setShadow(frontPanel);
    this.torso.add(frontPanel);

    // Lower hem tuck band
    const hemGeo = track(new THREE.CylinderGeometry(waistW * 0.525, waistW * 0.535, 0.045, 12));
    hemGeo.scale(1.0, 1.0, 0.6);
    const hem = new THREE.Mesh(hemGeo, this.topMat);
    hem.position.y = 0.018;
    this.torso.add(hem);

    // Rounded shoulder caps for natural human silhouette
    const shCapGeo = track(new THREE.SphereGeometry(isFemale ? 0.076 : 0.092, 10, 8));
    for (const s of [-1, 1]) {
      const cap = new THREE.Mesh(shCapGeo, this.topMat);
      cap.scale.set(1.02, 0.92, 0.96);
      cap.position.set(s * (torsoW * 0.49), 0.415, 0);
      setShadow(cap);
      this.torso.add(cap);
    }

    // Crisp collar ring
    const collar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.088, 0.108, 0.062, 12)),
      this.topMat
    );
    collar.position.y = 0.485;
    this.torso.add(collar);

    // Blazer lapel strips (toggled by topPattern === 'blazer')
    const lapelGeo = track(new THREE.BoxGeometry(0.052, 0.24, 0.022));
    for (const s of [-1, 1]) {
      const lapel = new THREE.Mesh(lapelGeo, this.topMat);
      lapel.position.set(s * 0.062, 0.34, 0.118);
      lapel.rotation.z = s * 0.24;
      this.blazerDetailGroup.add(lapel);
    }
    const pocketSq = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.018, 0.014)), trimAccentMat);
    pocketSq.position.set(-0.098, 0.33, 0.12);
    pocketSq.rotation.z = 0.1;
    this.blazerDetailGroup.add(pocketSq);
    this.blazerDetailGroup.visible = appearance.topPattern === 'blazer';
    this.torso.add(this.blazerDetailGroup);

    // Hoodie draped back hood & drawstrings (toggled by topPattern === 'hoodie')
    const backHood = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.118, 10, 8)),
      this.topMat
    );
    backHood.scale.set(1.15, 0.62, 0.85);
    backHood.position.set(0, 0.44, -0.095);
    this.hoodieDetailGroup.add(backHood);
    const stringMat = track(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 }));
    const stringGeo = track(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 5));
    for (const s of [-1, 1]) {
      const st = new THREE.Mesh(stringGeo, stringMat);
      st.position.set(s * 0.036, 0.39, 0.122);
      st.rotation.z = s * 0.06;
      this.hoodieDetailGroup.add(st);
    }
    this.hoodieDetailGroup.visible = appearance.topPattern === 'hoodie';
    this.torso.add(this.hoodieDetailGroup);

    // Optional shopkeeper / chef apron with front pocket & waist tie
    if (appearance.hasApron) {
      const apronMat = track(
        new THREE.MeshStandardMaterial({
          color: appearance.apronColor || '#f59e0b',
          bumpMap: fabricBump,
          bumpScale: 0.014,
          roughness: 0.82,
        })
      );
      const bib = new THREE.Mesh(track(new THREE.BoxGeometry(torsoW * 0.72, 0.42, 0.028)), apronMat);
      bib.position.set(0, 0.21, 0.128);
      this.torso.add(bib);
      const neckStrap = new THREE.Mesh(track(new THREE.TorusGeometry(0.092, 0.011, 5, 12)), apronMat);
      neckStrap.rotation.x = Math.PI / 2 - 0.25;
      neckStrap.position.set(0, 0.455, 0.01);
      this.torso.add(neckStrap);
      const skirt = new THREE.Mesh(track(new THREE.BoxGeometry(torsoW * 0.88, 0.35, 0.032)), apronMat);
      skirt.position.set(0, -0.14, 0.126);
      this.hips.add(skirt);
      const pocket = new THREE.Mesh(track(new THREE.BoxGeometry(torsoW * 0.46, 0.13, 0.018)), apronMat);
      pocket.position.set(0, -0.1, 0.146);
      this.hips.add(pocket);
    }

    // Optional gold/beaded chain necklace resting around collarbone
    if (appearance.hasNecklace) {
      const chain = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.088, 0.007, 5, 14)),
        goldMat
      );
      chain.rotation.x = Math.PI / 2 + 0.36;
      chain.position.set(0, 0.458, 0.042);
      this.torso.add(chain);
      const pendant = new THREE.Mesh(
        track(new THREE.OctahedronGeometry(0.014, 0)),
        goldMat
      );
      pendant.scale.set(0.8, 1.25, 0.45);
      pendant.position.set(0, 0.422, 0.122);
      this.torso.add(pendant);
    }

    // Optional crossbody urban sling/messenger bag (authentic Nairobi commuter silhouette)
    if (appearance.hasBag) {
      const leatherMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x2c221b,
          roughness: 0.54,
          metalness: 0.12,
          bumpMap: fabricBump,
          bumpScale: 0.008,
        })
      );
      const strap = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.036, 0.58, 0.245)),
        leatherMat
      );
      strap.position.set(0, 0.24, 0.004);
      strap.rotation.z = -0.58;
      this.torso.add(strap);
      const pouch = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.11, 0.22, 0.2)),
        leatherMat
      );
      pouch.position.set(torsoW * 0.53, -0.02, -0.02);
      pouch.rotation.z = 0.08;
      setShadow(pouch, false);
      this.hips.add(pouch);
      const clasp = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, 0.03, 0.042)), steelMat);
      clasp.position.set(torsoW * 0.585, 0.01, -0.02);
      this.hips.add(clasp);
    }

    // Neck & Head
    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.056, 0.068, 0.11, 10)), skinMat);
    neck.position.y = 0.54;
    this.torso.add(neck);

    this.headGroup.position.y = 0.6;
    this.torso.add(this.headGroup);

    // Sculpted cranium + defined jawline/chin
    const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.132, 16, 14)), skinMat);
    skull.scale.set(0.91, 1.07, 0.96);
    skull.position.y = 0.128;
    setShadow(skull);
    this.headGroup.add(skull);

    const jaw = new THREE.Mesh(track(new THREE.SphereGeometry(0.096, 12, 10)), skinMat);
    jaw.scale.set(isFemale ? 0.84 : 0.92, 0.72, 0.94);
    jaw.position.set(0, 0.058, 0.024);
    this.headGroup.add(jaw);

    // Subtle anatomical brow ridge & sculpted cheekbones for lifelike sunlight shading
    const browRidge = new THREE.Mesh(track(new THREE.BoxGeometry(0.136, 0.02, 0.028)), skinMat);
    browRidge.position.set(0, 0.158, 0.104);
    this.headGroup.add(browRidge);

    const cheekGeo = track(new THREE.SphereGeometry(0.034, 8, 6));
    for (const s of [-1, 1]) {
      const cheek = new THREE.Mesh(cheekGeo, skinMat);
      cheek.scale.set(1.05, 0.72, 0.52);
      cheek.position.set(s * 0.064, 0.105, 0.096);
      this.headGroup.add(cheek);
    }

    // Ears with subtle inner concha shading + optional gold hoop earrings
    const earGeo = track(new THREE.SphereGeometry(0.026, 8, 6));
    const earInnerGeo = track(new THREE.SphereGeometry(0.015, 6, 5));
    const showEarrings = appearance.hasEarrings ?? isFemale;
    const hoopGeo = showEarrings ? track(new THREE.TorusGeometry(0.015, 0.0032, 5, 10)) : null;
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.scale.set(0.48, 1.18, 0.68);
      ear.position.set(s * 0.12, 0.114, -0.004);
      this.headGroup.add(ear);
      const inner = new THREE.Mesh(earInnerGeo, eyelidMat);
      inner.scale.set(0.35, 0.95, 0.55);
      inner.position.set(s * 0.126, 0.114, 0.002);
      this.headGroup.add(inner);
      if (hoopGeo) {
        const hoop = new THREE.Mesh(hoopGeo, goldMat);
        hoop.rotation.y = Math.PI / 2;
        hoop.position.set(s * 0.124, 0.082, 0.002);
        this.headGroup.add(hoop);
      }
    }

    // Detailed facial features (+Z is forward): sclera, brown iris, glossy pupil, catchlight, blinking eyelid, sculpted brow
    const eyeWhiteMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.25, metalness: 0.0 })
    );
    const irisMat = track(
      new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.12, metalness: 0.12 })
    );
    const pupilMat = track(
      new THREE.MeshStandardMaterial({ color: 0x0b0908, roughness: 0.06, metalness: 0.2 })
    );
    const catchlightMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const eyeGeo = track(new THREE.SphereGeometry(0.0195, 10, 8));
    const irisGeo = track(new THREE.SphereGeometry(0.0125, 8, 6));
    const pupilGeo = track(new THREE.SphereGeometry(0.0072, 6, 6));
    const catchGeo = track(new THREE.SphereGeometry(0.003, 5, 4));
    const lidGeo = track(new THREE.SphereGeometry(0.0215, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56));
    const browGeo = track(new THREE.BoxGeometry(0.042, isFemale ? 0.009 : 0.012, 0.013));

    const lids: THREE.Mesh[] = [];
    const brows: THREE.Mesh[] = [];
    for (const s of [-1, 1]) {
      const ew = new THREE.Mesh(eyeGeo, eyeWhiteMat);
      ew.position.set(s * 0.043, 0.136, 0.111);
      ew.scale.set(1.12, 0.78, 0.56);
      this.headGroup.add(ew);

      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.position.set(s * 0.043, 0.136, 0.1185);
      iris.scale.set(1.0, 1.0, 0.55);
      this.headGroup.add(iris);

      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(s * 0.043, 0.136, 0.1235);
      this.headGroup.add(pupil);

      const catchlight = new THREE.Mesh(catchGeo, catchlightMat);
      catchlight.position.set(s * 0.043 + 0.0045, 0.141, 0.1285);
      this.headGroup.add(catchlight);

      const lid = new THREE.Mesh(lidGeo, eyelidMat);
      lid.position.set(s * 0.043, 0.141, 0.112);
      lid.scale.set(1.14, 0.42, 0.62);
      this.headGroup.add(lid);
      lids.push(lid);

      const brow = new THREE.Mesh(browGeo, hairMat);
      brow.position.set(s * 0.043, 0.165, 0.115);
      brow.rotation.z = s * -0.09;
      this.headGroup.add(brow);
      brows.push(brow);
    }
    this.leftEyelid = lids[0];
    this.rightEyelid = lids[1];
    this.leftBrow = brows[0];
    this.rightBrow = brows[1];

    // Sculpted nose: tapered bridge + rounded tip + subtle nostril wings
    const noseBridge = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.011, 0.015, 0.038, 7)),
      skinMat
    );
    noseBridge.position.set(0, 0.118, 0.123);
    noseBridge.rotation.x = -0.22;
    this.headGroup.add(noseBridge);

    const noseTip = new THREE.Mesh(track(new THREE.SphereGeometry(0.0175, 8, 6)), skinMat);
    noseTip.scale.set(1.22, 0.8, 0.92);
    noseTip.position.set(0, 0.097, 0.132);
    this.headGroup.add(noseTip);

    const alaGeo = track(new THREE.SphereGeometry(0.009, 6, 5));
    const holeGeo = track(new THREE.SphereGeometry(0.0042, 5, 4));
    for (const s of [-1, 1]) {
      const ala = new THREE.Mesh(alaGeo, skinMat);
      ala.scale.set(1.1, 0.78, 0.85);
      ala.position.set(s * 0.0155, 0.093, 0.125);
      const hole = new THREE.Mesh(holeGeo, nostrilMat);
      hole.position.set(s * 0.01, 0.0875, 0.129);
      this.headGroup.add(ala, hole);
    }

    // Expressive dual-lip mouth (upper lip + animated lower lip for viseme lip-sync)
    const lipMat = track(
      new THREE.MeshStandardMaterial({
        color: lipColorObj,
        roughness: isFemale ? 0.36 : 0.62,
        metalness: 0.04,
      })
    );
    this.upperLipMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.025, 8, 6)), lipMat);
    this.upperLipMesh.scale.set(1.12, 0.28, 0.46);
    this.upperLipMesh.position.set(0, 0.061, 0.119);
    this.headGroup.add(this.upperLipMesh);

    this.mouthMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.013, 0.015)), lipMat);
    this.mouthMesh.position.set(0, 0.051, 0.117);
    this.headGroup.add(this.mouthMesh);

    // Optional sculpted facial hair (trimmed beard / goatee / mustache)
    if (appearance.hasBeard) {
      const jawBeard = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.098, 12, 8, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.54)),
        hairMat
      );
      jawBeard.scale.set(0.95, 0.78, 0.99);
      jawBeard.position.set(0, 0.054, 0.024);
      this.headGroup.add(jawBeard);
      const chinBeard = new THREE.Mesh(track(new THREE.SphereGeometry(0.042, 8, 6)), hairMat);
      chinBeard.scale.set(1.18, 0.66, 0.75);
      chinBeard.position.set(0, 0.017, 0.088);
      this.headGroup.add(chinBeard);
    }
    if (appearance.hasMustache || appearance.hasBeard) {
      const stache = new THREE.Mesh(track(new THREE.BoxGeometry(0.062, 0.012, 0.016)), hairMat);
      stache.position.set(0, 0.072, 0.118);
      this.headGroup.add(stache);
    }

    // Optional stylish dual-tone glasses with side temples
    if (appearance.hasGlasses) {
      const frameMat = track(
        new THREE.MeshStandardMaterial({ color: 0x12161c, roughness: 0.18, metalness: 0.82 })
      );
      const lensMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x10222f,
          roughness: 0.06,
          metalness: 0.85,
          transparent: true,
          opacity: 0.72,
        })
      );
      const rimGeo = track(new THREE.BoxGeometry(0.054, 0.036, 0.008));
      const lensGeo = track(new THREE.BoxGeometry(0.046, 0.028, 0.012));
      const templeGeo = track(new THREE.BoxGeometry(0.006, 0.008, 0.12));
      for (const s of [-1, 1]) {
        const rim = new THREE.Mesh(rimGeo, frameMat);
        rim.position.set(s * 0.043, 0.136, 0.128);
        const lens = new THREE.Mesh(lensGeo, lensMat);
        lens.position.set(s * 0.043, 0.136, 0.129);
        const temple = new THREE.Mesh(templeGeo, frameMat);
        temple.position.set(s * 0.098, 0.136, 0.072);
        temple.rotation.y = s * 0.34;
        this.headGroup.add(rim, lens, temple);
      }
      const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.008, 0.009)), frameMat);
      bridge.position.set(0, 0.142, 0.129);
      this.headGroup.add(bridge);
    }

    // Detailed hairstyles
    if (appearance.hairStyle === 'fade') {
      const topHair = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.115, 0.118, 0.072, 14)),
        hairMat
      );
      topHair.scale.set(0.95, 1.0, 0.98);
      topHair.position.set(0, 0.228, -0.004);
      setShadow(topHair);
      this.headGroup.add(topHair);
      const taperBand = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.119, 0.122, 0.035, 14)),
        track(
          new THREE.MeshStandardMaterial({
            color: skinColorObj.clone().lerp(new THREE.Color(appearance.hairColor), 0.52),
            roughness: 0.85,
          })
        )
      );
      taperBand.position.set(0, 0.185, -0.008);
      this.headGroup.add(taperBand);
      const backHair = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.124, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
        hairMat
      );
      backHair.position.set(0, 0.15, -0.01);
      this.headGroup.add(backHair);
    } else if (appearance.hairStyle === 'afro') {
      const afro = new THREE.Mesh(track(new THREE.SphereGeometry(0.172, 14, 12)), hairMat);
      afro.position.set(0, 0.205, -0.018);
      setShadow(afro);
      this.headGroup.add(afro);
      const puffGeo = track(new THREE.SphereGeometry(0.095, 8, 8));
      const puffs: Array<[number, number, number]> = [
        [-0.09, 0.23, -0.01],
        [0.09, 0.23, -0.01],
        [0, 0.275, -0.02],
        [-0.07, 0.19, -0.09],
        [0.07, 0.19, -0.09],
      ];
      for (const [px, py, pz] of puffs) {
        const p = new THREE.Mesh(puffGeo, hairMat);
        p.position.set(px, py, pz);
        this.headGroup.add(p);
      }
    } else if (appearance.hairStyle === 'locs') {
      const crown = new THREE.Mesh(track(new THREE.SphereGeometry(0.135, 12, 10)), hairMat);
      crown.position.set(0, 0.194, -0.01);
      setShadow(crown);
      this.headGroup.add(crown);
      const locGeo = track(new THREE.CylinderGeometry(0.016, 0.013, 0.21, 6));
      const beadGeo = track(new THREE.CylinderGeometry(0.019, 0.019, 0.018, 6));
      for (let i = 0; i < 12; i++) {
        const a = Math.PI * 0.2 + (i / 11) * Math.PI * 1.6;
        const loc = new THREE.Mesh(locGeo, hairMat);
        const lx = Math.sin(a) * 0.118;
        const lz = -Math.cos(a) * 0.108;
        loc.position.set(lx, 0.088, lz);
        loc.rotation.z = -Math.sin(a) * 0.17;
        loc.rotation.x = Math.cos(a) * 0.08;
        this.headGroup.add(loc);
        if (i % 3 === 1) {
          const bead = new THREE.Mesh(beadGeo, goldMat);
          bead.position.set(lx * 1.07, 0.018, lz * 1.04);
          this.headGroup.add(bead);
        }
      }
    } else if (appearance.hairStyle === 'bun') {
      const base = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.133, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)),
        hairMat
      );
      base.position.set(0, 0.15, -0.008);
      this.headGroup.add(base);
      const band = new THREE.Mesh(track(new THREE.TorusGeometry(0.062, 0.011, 6, 12)), trimAccentMat);
      band.position.set(0, 0.242, -0.042);
      band.rotation.x = Math.PI / 2 - 0.3;
      this.headGroup.add(band);
      const bun = new THREE.Mesh(track(new THREE.SphereGeometry(0.076, 12, 10)), hairMat);
      bun.position.set(0, 0.278, -0.056);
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
      const wrap = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.144, 0.132, 0.145, 16)),
        wrapMat
      );
      wrap.position.set(0, 0.214, -0.012);
      wrap.rotation.x = -0.18;
      setShadow(wrap);
      this.headGroup.add(wrap);
      const pleat = new THREE.Mesh(track(new THREE.TorusGeometry(0.132, 0.018, 6, 16)), wrapMat);
      pleat.rotation.x = Math.PI / 2 - 0.18;
      pleat.position.set(0, 0.202, -0.008);
      this.headGroup.add(pleat);
      const knot = new THREE.Mesh(track(new THREE.SphereGeometry(0.058, 10, 8)), wrapMat);
      knot.scale.set(1.15, 0.9, 0.85);
      knot.position.set(0, 0.28, 0.068);
      this.headGroup.add(knot);
    } else if (appearance.hairStyle === 'braids') {
      const base = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.134, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)),
        hairMat
      );
      base.position.set(0, 0.16, -0.008);
      setShadow(base);
      this.headGroup.add(base);
      const braidGeo = track(new THREE.CylinderGeometry(0.013, 0.01, 0.28, 6));
      const cuffGeo = track(new THREE.CylinderGeometry(0.016, 0.016, 0.016, 6));
      for (let i = 0; i < 14; i++) {
        const a = Math.PI * 0.26 + (i / 13) * Math.PI * 1.48;
        const bx = Math.sin(a) * 0.118;
        const bz = -Math.cos(a) * 0.112;
        const br = new THREE.Mesh(braidGeo, hairMat);
        br.position.set(bx, 0.052, bz);
        br.rotation.z = -Math.sin(a) * 0.12;
        br.rotation.x = Math.cos(a) * 0.12;
        this.headGroup.add(br);
        if (i % 4 === 1) {
          const cf = new THREE.Mesh(cuffGeo, goldMat);
          cf.position.set(bx * 1.06, -0.025, bz * 1.05);
          this.headGroup.add(cf);
        }
      }
    } else if (appearance.hairStyle === 'cornrows') {
      const scalpMat = track(
        new THREE.MeshStandardMaterial({
          color: skinColorObj.clone().lerp(new THREE.Color(appearance.hairColor), 0.45),
          roughness: 0.78,
        })
      );
      const scalp = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.128, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
        scalpMat
      );
      scalp.position.set(0, 0.156, -0.008);
      this.headGroup.add(scalp);
      const rowGeo = track(new THREE.TorusGeometry(0.118, 0.014, 5, 14, Math.PI * 1.08));
      for (let r = -3; r <= 3; r++) {
        const row = new THREE.Mesh(rowGeo, hairMat);
        row.rotation.y = Math.PI / 2;
        row.rotation.z = -0.18;
        row.position.set(r * 0.026, 0.158 - Math.abs(r) * 0.008, -0.008);
        row.scale.set(1, 1 - Math.abs(r) * 0.055, 1);
        this.headGroup.add(row);
      }
    }

    // Optional toggleable beveled baseball cap (also toggled by outfits)
    this.capMesh = new THREE.Group();
    const dome = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.139, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54)),
      this.capMat
    );
    dome.position.set(0, 0.168, 0);
    const topBtn = new THREE.Mesh(track(new THREE.SphereGeometry(0.014, 6, 5)), this.capMat);
    topBtn.position.set(0, 0.308, 0);
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.105, 0.112, 0.016, 12, 1, false, -0.95, 1.9)), this.capMat);
    brim.position.set(0, 0.175, 0.092);
    brim.rotation.x = 0.09;
    this.capMesh.add(dome, topBtn, brim);
    this.capMesh.visible = appearance.hairStyle === 'cap' || Boolean(appearance.hatColor);
    this.headGroup.add(this.capMesh);

    // Arms (Sleeve + Upper + Elbow + Forearm + Articulated Hand + Optional Wristwatch)
    const showWatch = appearance.hasWatch ?? true;
    const isLongSleeve =
      appearance.topPattern === 'blazer' || appearance.topPattern === 'hoodie';
    const buildArm = (armGroup: THREE.Group, foreGroup: THREE.Group, side: -1 | 1) => {
      armGroup.position.set(side * shoulderW, 0.415, 0);
      this.torso.add(armGroup);

      const sleeve = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.056, 0.051, 0.23, 10)),
        this.topMat
      );
      sleeve.position.y = -0.115;
      setShadow(sleeve);
      armGroup.add(sleeve);

      const upperSkin = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.048, 0.043, 0.11, 10)),
        isLongSleeve ? this.topMat : skinMat
      );
      upperSkin.position.y = -0.25;
      armGroup.add(upperSkin);

      foreGroup.position.y = -0.295;
      armGroup.add(foreGroup);

      const fore = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.043, 0.035, 0.235, 10)),
        isLongSleeve ? this.topMat : skinMat
      );
      fore.position.y = -0.118;
      setShadow(fore);
      foreGroup.add(fore);

      if (isLongSleeve) {
        const cuff = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.037, 0.036, 0.025, 10)),
          this.topMat
        );
        cuff.position.y = -0.228;
        foreGroup.add(cuff);
      }

      // Metallic wristwatch on left wrist
      if (side === -1 && showWatch && !isLongSleeve) {
        const strap = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.039, 0.039, 0.022, 10)),
          beltMat
        );
        strap.position.y = -0.208;
        const dial = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.017, 0.017, 0.009, 8)),
          steelMat
        );
        dial.rotation.z = Math.PI / 2;
        dial.position.set(-0.039, -0.208, 0.008);
        foreGroup.add(strap, dial);
      }

      // Articulated hand: palm + finger cluster + angled thumb
      const handGroup = new THREE.Group();
      handGroup.position.y = -0.248;
      const palm = new THREE.Mesh(track(new THREE.BoxGeometry(0.046, 0.056, 0.062)), skinMat);
      palm.position.y = -0.014;
      const fingers = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.048, 0.056)), skinMat);
      fingers.position.set(0, -0.055, 0.004);
      fingers.rotation.x = -0.18;
      const thumb = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.009, 0.042, 6)), skinMat);
      thumb.position.set(-side * 0.02, -0.02, 0.032);
      thumb.rotation.x = 0.55;
      thumb.rotation.z = side * 0.25;
      handGroup.add(palm, fingers, thumb);
      foreGroup.add(handGroup);
    };
    buildArm(this.leftArm, this.leftForeArm, -1);
    buildArm(this.rightArm, this.rightForeArm, 1);

    // Legs (Thigh + Knee + Shin + Detailed Footwear with ankle pitch pivot)
    const buildLeg = (
      legGroup: THREE.Group,
      shinGroup: THREE.Group,
      footGroup: THREE.Group,
      side: -1 | 1
    ) => {
      legGroup.position.set(side * hipW, -0.05, 0);
      this.hips.add(legGroup);

      const thigh = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.083, 0.067, 0.42, 10)),
        this.pantsMat
      );
      thigh.position.y = -0.21;
      setShadow(thigh);
      legGroup.add(thigh);

      shinGroup.position.y = -0.42;
      legGroup.add(shinGroup);

      const shin = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.065, 0.05, 0.385, 10)),
        this.pantsMat
      );
      shin.position.y = -0.192;
      setShadow(shin);
      shinGroup.add(shin);

      // Trouser hem cuff
      const cuff = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.054, 0.055, 0.032, 10)),
        this.pantsMat
      );
      cuff.position.y = -0.37;
      shinGroup.add(cuff);

      footGroup.position.set(0, -0.39, 0);
      shinGroup.add(footGroup);

      // Sculpted sneaker: upper + rounded toe-cap + heel counter + lace tongue + midsole + tread
      const shoeUpper = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.106, 0.068, 0.2)),
        this.shoeMat
      );
      shoeUpper.position.set(0, -0.008, 0.034);
      setShadow(shoeUpper);
      footGroup.add(shoeUpper);

      const toeCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.053, 8, 6)), this.shoeMat);
      toeCap.scale.set(0.98, 0.58, 1.15);
      toeCap.position.set(0, -0.018, 0.132);
      footGroup.add(toeCap);

      const laces = new THREE.Mesh(track(new THREE.BoxGeometry(0.056, 0.014, 0.085)), soleMat);
      laces.position.set(0, 0.022, 0.072);
      laces.rotation.x = 0.24;
      footGroup.add(laces);

      const midsole = new THREE.Mesh(track(new THREE.BoxGeometry(0.114, 0.024, 0.252)), soleMat);
      midsole.position.set(0, -0.044, 0.052);
      footGroup.add(midsole);

      const tread = new THREE.Mesh(track(new THREE.BoxGeometry(0.112, 0.01, 0.248)), treadMat);
      tread.position.set(0, -0.058, 0.052);
      footGroup.add(tread);
    };
    buildLeg(this.leftLeg, this.leftShin, this.leftFoot, -1);
    buildLeg(this.rightLeg, this.rightShin, this.rightFoot, 1);
  }

  applyOutfit(outfit: OutfitConfig): void {
    const newTex = createKitengeTexture(outfit.topColor, outfit.accentColor, outfit.topPattern);
    this.topMat.map = newTex;
    this.topMat.needsUpdate = true;
    this.topTex?.dispose();
    this.topTex = newTex;

    this.blazerDetailGroup.visible = outfit.topPattern === 'blazer';
    this.hoodieDetailGroup.visible = outfit.topPattern === 'hoodie';

    this.pantsMat.color.set(outfit.pantsColor);
    this.shoeMat.color.set(outfit.shoeColor);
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
   * Advances procedural skeletal animation.
   * Returns true on the exact frame a footstep strikes the ground (for audio sync).
   */
  update(
    dt: number,
    state: CharacterAnimState,
    speedNorm: number,
    lipSyncAmplitude = 0,
    turnRate = 0,
    lookYaw = 0,
    lookPitch = 0
  ): boolean {
    let footstep = false;
    const damp = 1 - Math.exp(-12 * dt);
    const bank = THREE.MathUtils.clamp(turnRate, -1, 1);
    const clampedLookYaw = THREE.MathUtils.clamp(lookYaw, -0.55, 0.55);
    const clampedLookPitch = THREE.MathUtils.clamp(lookPitch, -0.24, 0.24);

    // Detect jump landing for subtle natural squash recovery impulse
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
      this.blinkProgress += dt / 0.15;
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
    const lidScaleY = 0.4 + blinkAmt * 0.92;
    const lidPosY = 0.142 - blinkAmt * 0.008;
    this.leftEyelid.scale.y = lidScaleY;
    this.rightEyelid.scale.y = lidScaleY;
    this.leftEyelid.position.y = lidPosY;
    this.rightEyelid.position.y = lidPosY;

    // Subtle expressive eyebrow height & tilt
    const browTargetY =
      state === 'talk' || this.waveTimer > 0
        ? 0.169 + Math.min(1, lipSyncAmplitude) * 0.0065
        : state === 'run'
          ? 0.161
          : 0.165;
    const browTargetTilt = state === 'run' ? 0.14 : state === 'talk' ? 0.05 : 0.09;
    this.leftBrow.position.y = THREE.MathUtils.lerp(this.leftBrow.position.y, browTargetY, damp);
    this.rightBrow.position.y = THREE.MathUtils.lerp(this.rightBrow.position.y, browTargetY, damp);
    this.leftBrow.rotation.z = THREE.MathUtils.lerp(this.leftBrow.rotation.z, browTargetTilt, damp);
    this.rightBrow.rotation.z = THREE.MathUtils.lerp(this.rightBrow.rotation.z, -browTargetTilt, damp);

    // Viseme-inspired lip-sync mouth modulation (varies height & lip rounding naturally)
    const amp = Math.min(1, lipSyncAmplitude);
    if (amp > 0.02) this.visemeClock += dt * (9.5 + amp * 7.5);
    const vowelRound = amp > 0.02 ? Math.sin(this.visemeClock * 1.37) * 0.5 + 0.5 : 0;
    const targetMouthY = 1 + amp * (2.2 + vowelRound * 1.15);
    const targetSmile = this.waveTimer > 0 || state === 'talk' ? 1.12 : 1.0;
    const targetMouthX = targetSmile - amp * (0.08 + vowelRound * 0.24);
    this.mouthMesh.scale.y = THREE.MathUtils.lerp(
      this.mouthMesh.scale.y,
      targetMouthY,
      1 - Math.exp(-26 * dt)
    );
    this.mouthMesh.scale.x = THREE.MathUtils.lerp(
      this.mouthMesh.scale.x,
      targetMouthX,
      1 - Math.exp(-20 * dt)
    );
    this.upperLipMesh.position.y = THREE.MathUtils.lerp(
      this.upperLipMesh.position.y,
      0.061 + amp * (0.004 + vowelRound * 0.003),
      1 - Math.exp(-22 * dt)
    );

    if (this.waveTimer > 0) {
      this.waveTimer = Math.max(0, this.waveTimer - dt);
    }

    if (state === 'walk' || state === 'run') {
      const freq = state === 'run' ? 11.4 : 6.9;
      this.phase += dt * freq * Math.max(0.45, speedNorm);
      const s = Math.sin(this.phase);
      const c = Math.cos(this.phase);

      // Detect footstep zero-crossing peaks
      if (Math.abs(s) > 0.92 && !this.strideCallbackFired) {
        footstep = true;
        this.strideCallbackFired = true;
      } else if (Math.abs(s) < 0.45) {
        this.strideCallbackFired = false;
      }

      const isRun = state === 'run';
      const legAmp = isRun ? 0.9 : 0.54;
      const armAmp = isRun ? 0.84 : 0.44;
      const bob = Math.abs(c) * (isRun ? 0.082 : 0.038);

      this.hips.position.y = THREE.MathUtils.lerp(this.hips.position.y, 0.9 + bob - squashDip, damp);
      this.hips.rotation.z = THREE.MathUtils.lerp(
        this.hips.rotation.z,
        s * (isRun ? 0.065 : 0.042) - bank * (isRun ? 0.095 : 0.045),
        damp
      );
      this.hips.rotation.y = THREE.MathUtils.lerp(this.hips.rotation.y, s * (isRun ? 0.11 : 0.065), damp);

      this.torso.rotation.x = THREE.MathUtils.lerp(
        this.torso.rotation.x,
        (isRun ? 0.23 : 0.075) + squashDip * 1.4,
        damp
      );
      this.torso.rotation.y = THREE.MathUtils.lerp(
        this.torso.rotation.y,
        -s * (isRun ? 0.18 : 0.11) + bank * (isRun ? 0.14 : 0.07),
        damp
      );
      this.torso.rotation.z = THREE.MathUtils.lerp(
        this.torso.rotation.z,
        -s * (isRun ? 0.045 : 0.028) - bank * (isRun ? 0.11 : 0.05),
        damp
      );

      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, s * legAmp, damp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -s * legAmp, damp);
      this.leftShin.rotation.x = THREE.MathUtils.lerp(
        this.leftShin.rotation.x,
        Math.max(0, -s) * (isRun ? 1.12 : 0.5) + squashDip * 2.2,
        damp
      );
      this.rightShin.rotation.x = THREE.MathUtils.lerp(
        this.rightShin.rotation.x,
        Math.max(0, s) * (isRun ? 1.12 : 0.5) + squashDip * 2.2,
        damp
      );

      // Subtle ankle roll (heel-strike toe-up / push-off toe-down)
      this.leftFoot.rotation.x = THREE.MathUtils.lerp(this.leftFoot.rotation.x, -s * (isRun ? 0.28 : 0.18), damp);
      this.rightFoot.rotation.x = THREE.MathUtils.lerp(this.rightFoot.rotation.x, s * (isRun ? 0.28 : 0.18), damp);

      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -s * armAmp, damp);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, s * armAmp, damp);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, isRun ? 0.1 : 0.06, damp);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, isRun ? -0.1 : -0.06, damp);
      this.leftForeArm.rotation.x = THREE.MathUtils.lerp(
        this.leftForeArm.rotation.x,
        isRun ? -1.16 : -0.34 - Math.max(0, s) * 0.26,
        damp
      );
      this.rightForeArm.rotation.x = THREE.MathUtils.lerp(
        this.rightForeArm.rotation.x,
        isRun ? -1.16 : -0.34 - Math.max(0, -s) * 0.26,
        damp
      );

      // Head counter-stabilizes against torso twist & leads gently into turns / look target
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
      this.chestMesh.scale.setScalar(1);
    } else if (state === 'jump') {
      this.hips.position.y = THREE.MathUtils.lerp(this.hips.position.y, 0.96, damp);
      this.hips.rotation.z = THREE.MathUtils.lerp(this.hips.rotation.z, 0, damp);
      this.hips.rotation.y = THREE.MathUtils.lerp(this.hips.rotation.y, 0, damp);
      this.torso.rotation.x = THREE.MathUtils.lerp(this.torso.rotation.x, 0.15, damp);
      this.torso.rotation.z = THREE.MathUtils.lerp(this.torso.rotation.z, 0, damp);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, -0.52, damp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0.36, damp);
      this.leftShin.rotation.x = THREE.MathUtils.lerp(this.leftShin.rotation.x, 0.78, damp);
      this.rightShin.rotation.x = THREE.MathUtils.lerp(this.rightShin.rotation.x, 0.48, damp);
      this.leftFoot.rotation.x = THREE.MathUtils.lerp(this.leftFoot.rotation.x, 0.28, damp);
      this.rightFoot.rotation.x = THREE.MathUtils.lerp(this.rightFoot.rotation.x, 0.24, damp);
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -0.82, damp);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -0.58, damp);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, 0.38, damp);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, -0.38, damp);
      this.leftForeArm.rotation.x = THREE.MathUtils.lerp(this.leftForeArm.rotation.x, -0.45, damp);
      this.rightForeArm.rotation.x = THREE.MathUtils.lerp(this.rightForeArm.rotation.x, -0.45, damp);
    } else if (state === 'sit') {
      // Riding boda boda motorcycle pose
      this.hips.position.y = THREE.MathUtils.lerp(this.hips.position.y, 0.68, damp);
      this.hips.rotation.z = THREE.MathUtils.lerp(this.hips.rotation.z, 0, damp);
      this.hips.rotation.y = THREE.MathUtils.lerp(this.hips.rotation.y, 0, damp);
      this.torso.rotation.x = THREE.MathUtils.lerp(this.torso.rotation.x, 0.22, damp);
      this.torso.rotation.y = THREE.MathUtils.lerp(this.torso.rotation.y, 0, damp);
      this.torso.rotation.z = THREE.MathUtils.lerp(this.torso.rotation.z, 0, damp);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, -1.05, damp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -1.05, damp);
      this.leftLeg.rotation.z = THREE.MathUtils.lerp(this.leftLeg.rotation.z, -0.22, damp);
      this.rightLeg.rotation.z = THREE.MathUtils.lerp(this.rightLeg.rotation.z, 0.22, damp);
      this.leftShin.rotation.x = THREE.MathUtils.lerp(this.leftShin.rotation.x, 1.15, damp);
      this.rightShin.rotation.x = THREE.MathUtils.lerp(this.rightShin.rotation.x, 1.15, damp);
      this.leftFoot.rotation.x = THREE.MathUtils.lerp(this.leftFoot.rotation.x, 0.12, damp);
      this.rightFoot.rotation.x = THREE.MathUtils.lerp(this.rightFoot.rotation.x, 0.12, damp);
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -0.82, damp);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -0.82, damp);
      this.leftForeArm.rotation.x = THREE.MathUtils.lerp(this.leftForeArm.rotation.x, -0.28, damp);
      this.rightForeArm.rotation.x = THREE.MathUtils.lerp(this.rightForeArm.rotation.x, -0.28, damp);
    } else if (state === 'talk') {
      this.talkGestureTimer += dt * (2.6 + amp * 2.5);
      const g = Math.sin(this.talkGestureTimer);
      const g2 = Math.cos(this.talkGestureTimer * 0.7);
      this.hips.position.y = THREE.MathUtils.lerp(
        this.hips.position.y,
        0.92 + Math.sin(this.talkGestureTimer * 0.5) * 0.01 - squashDip,
        damp
      );
      this.hips.rotation.z = THREE.MathUtils.lerp(this.hips.rotation.z, g2 * 0.025, damp);
      this.hips.rotation.y = THREE.MathUtils.lerp(this.hips.rotation.y, 0, damp);
      this.torso.rotation.x = THREE.MathUtils.lerp(this.torso.rotation.x, 0.035, damp);
      this.torso.rotation.y = THREE.MathUtils.lerp(this.torso.rotation.y, g2 * 0.08, damp);
      this.torso.rotation.z = THREE.MathUtils.lerp(this.torso.rotation.z, -g2 * 0.018, damp);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0.025, damp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.025, damp);
      this.leftShin.rotation.x = THREE.MathUtils.lerp(this.leftShin.rotation.x, 0, damp);
      this.rightShin.rotation.x = THREE.MathUtils.lerp(this.rightShin.rotation.x, 0, damp);
      this.leftFoot.rotation.x = THREE.MathUtils.lerp(this.leftFoot.rotation.x, 0, damp);
      this.rightFoot.rotation.x = THREE.MathUtils.lerp(this.rightFoot.rotation.x, 0, damp);

      const gest = 0.28 + amp * 0.58;
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -0.58 - g * 0.3 * gest, damp);
      this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, -0.18 - Math.abs(g2) * 0.14, damp);
      this.rightForeArm.rotation.x = THREE.MathUtils.lerp(this.rightForeArm.rotation.x, -0.78 + g * 0.24, damp);
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -0.36 + g2 * 0.2 * gest, damp);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, 0.13, damp);
      this.leftForeArm.rotation.x = THREE.MathUtils.lerp(this.leftForeArm.rotation.x, -0.58 - g2 * 0.12, damp);

      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        g * 0.085 * (0.4 + amp),
        damp
      );
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, g2 * 0.13, damp);
    } else {
      // Idle breathing, subtle chest expansion & relaxed hip weight shift
      this.phase += dt * 1.85;
      const breath = Math.sin(this.phase);
      const sway = Math.sin(this.phase * 0.38);
      this.hips.position.y = THREE.MathUtils.lerp(
        this.hips.position.y,
        0.92 + breath * 0.008 - squashDip,
        damp
      );
      this.hips.rotation.z = THREE.MathUtils.lerp(this.hips.rotation.z, sway * 0.022, damp * 0.6);
      this.hips.rotation.y = THREE.MathUtils.lerp(this.hips.rotation.y, sway * 0.025, damp * 0.5);
      this.torso.rotation.x = THREE.MathUtils.lerp(
        this.torso.rotation.x,
        breath * 0.015 + squashDip * 1.3,
        damp
      );
      this.torso.rotation.y = THREE.MathUtils.lerp(this.torso.rotation.y, -sway * 0.02, damp * 0.5);
      this.torso.rotation.z = THREE.MathUtils.lerp(this.torso.rotation.z, -sway * 0.015, damp * 0.6);

      // Subtle breathing chest expansion
      const chestExpand = 1 + (breath * 0.5 + 0.5) * 0.018;
      this.chestMesh.scale.set(chestExpand, 1, chestExpand * 1.005);

      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, -squashDip * 1.6, damp);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -squashDip * 1.6, damp);
      this.leftShin.rotation.x = THREE.MathUtils.lerp(this.leftShin.rotation.x, squashDip * 3.1, damp);
      this.rightShin.rotation.x = THREE.MathUtils.lerp(this.rightShin.rotation.x, squashDip * 3.1, damp);
      this.leftFoot.rotation.x = THREE.MathUtils.lerp(this.leftFoot.rotation.x, 0, damp);
      this.rightFoot.rotation.x = THREE.MathUtils.lerp(this.rightFoot.rotation.x, 0, damp);

      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, breath * 0.032, damp);
      this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, 0.085, damp);
      this.leftForeArm.rotation.x = THREE.MathUtils.lerp(this.leftForeArm.rotation.x, -0.15, damp);

      if (this.waveTimer > 0) {
        const w = Math.sin(this.waveTimer * 14);
        this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -2.2, damp * 1.6);
        this.rightArm.rotation.z = THREE.MathUtils.lerp(
          this.rightArm.rotation.z,
          -0.35 + w * 0.35,
          damp * 1.6
        );
        this.rightForeArm.rotation.x = THREE.MathUtils.lerp(this.rightForeArm.rotation.x, -0.25, damp);
      } else {
        this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -breath * 0.032, damp);
        this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, -0.085, damp);
        this.rightForeArm.rotation.x = THREE.MathUtils.lerp(this.rightForeArm.rotation.x, -0.15, damp);
      }

      const idleHeadYaw =
        Math.abs(clampedLookYaw) > 0.01
          ? clampedLookYaw
          : Math.sin(this.phase * 0.42) * 0.14;
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        idleHeadYaw,
        damp * (Math.abs(clampedLookYaw) > 0.01 ? 0.65 : 0.4)
      );
      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        breath * 0.012 + clampedLookPitch,
        damp
      );
    }

    if (state !== 'sit') {
      this.leftLeg.rotation.z = THREE.MathUtils.lerp(this.leftLeg.rotation.z, 0, damp);
      this.rightLeg.rotation.z = THREE.MathUtils.lerp(this.rightLeg.rotation.z, 0, damp);
    }

    return footstep;
  }

  dispose(): void {
    this.topTex?.dispose();
    this.disposables.forEach((d) => d.dispose());
  }
}
