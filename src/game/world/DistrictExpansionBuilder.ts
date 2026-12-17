import * as THREE from 'three';
import { CollisionSystem } from '../physics/CollisionSystem';
import type { DistrictId, GraphicsQuality, InteriorDoorInfo } from '../types';
import type { WetSurfaceBinding } from '../environment/DayNightSystem';
import { HIDDEN_LOCATIONS, INTERIOR_DOORS, SIDEWALK_HEIGHT } from './CityData';
import { batchStaticGroup } from './GeometryBatchHelper';
import { createSignTexture, type TextureLibrary } from './ProceduralTextures';
import { buildNairobiExpansion } from './NairobiExpansionBuilder';
import { buildStreetNetwork, type EnvironmentalDetailTier } from './StreetNetworkBuilder';
import { buildMetropolitanInfill } from './MetropolitanInfillBuilder';
import { WorldStreamingManager, type StreamingSectorSummary } from './WorldStreamingManager';
import {
  AnimatedEntranceRegistry,
  type ArchMaterials,
  addDrainagePipes,
  buildAnimatedEntranceAssembly,
  buildSwahiliCoastalResort,
  buildUpgradedIndustrialWarehouse,
  buildUpgradedKarenVilla,
  buildWestgateGalleriaMall,
  createArchMaterials,
} from './ArchitecturalFacadeHelper';

export interface DistrictChunk {
  id: DistrictId;
  centerX: number;
  centerZ: number;
  coreGroup: THREE.Group;
  detailGroup: THREE.Group;
  coreLoaded: boolean;
  detailLoaded: boolean;
}

export interface DistrictExpansionResult {
  group: THREE.Group;
  chunks: DistrictChunk[];
  nightEmissiveMaterials: Array<{ mat: THREE.MeshStandardMaterial; maxIntensity: number }>;
  wetSurfaces: WetSurfaceBinding[];
  streetlightPositions: THREE.Vector3[];
  disposables: Array<{ dispose: () => void }>;
  minimapBuildings: Array<{ x: number; z: number; w: number; d: number; color: string }>;
  updateStreaming: (
    focusX: number,
    focusZ: number,
    quality: GraphicsQuality,
    dt?: number,
    viewDistanceScale?: number,
    focusY?: number
  ) => DistrictId[];
  updateWater: (elapsedSec: number) => void;
  updateSecretMarkers: (elapsedSec: number, discoveredIds: readonly string[]) => void;
  setActiveInterior: (id: InteriorDoorInfo['id'] | null) => void;
  applyStreetQuality?: (quality: GraphicsQuality, detailTier?: EnvironmentalDetailTier) => void;
  streaming: WorldStreamingManager;
  getSectorSummary: () => StreamingSectorSummary;
  infillStats: {
    totalAdded: number;
    addedByDistrict: Record<DistrictId, number>;
  };
}

export function buildDistrictExpansion(
  textures: TextureLibrary,
  collisions: CollisionSystem,
  maxAnisotropy: number,
  enableShadows: boolean,
  sharedArchMats?: ArchMaterials,
  sharedEntrances?: AnimatedEntranceRegistry
): DistrictExpansionResult {
  const group = new THREE.Group();
  group.name = 'MjiMkuuDistrictExpansion';

  const nightEmissiveMaterials: Array<{ mat: THREE.MeshStandardMaterial; maxIntensity: number }> = [];
  const wetSurfaces: WetSurfaceBinding[] = [];
  const streetlightPositions: THREE.Vector3[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const minimapBuildings: Array<{ x: number; z: number; w: number; d: number; color: string }> = [];
  const archMats = sharedArchMats ?? createArchMaterials(maxAnisotropy);
  if (!sharedArchMats) {
    disposables.push(...archMats.disposables);
    nightEmissiveMaterials.push(...archMats.nightEmissive);
  }
  const entrances = sharedEntrances ?? new AnimatedEntranceRegistry();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const setShadow = (mesh: THREE.Object3D, cast = true, receive = true) => {
    mesh.castShadow = enableShadows && cast;
    mesh.receiveShadow = enableShadows && receive;
  };

  const registerSolid = (
    id: string,
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    mapColor: string,
    kind: 'building' | 'prop' = 'building'
  ) => {
    collisions.addBox(id, x, z, w, d, h, kind);
    if (kind === 'building') {
      minimapBuildings.push({ x, z, w, d, color: mapColor });
    }
  };

  // --- Shared PBR materials (low draw overhead) ---
  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.asphalt,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.08,
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.92,
      metalness: 0.04,
      envMapIntensity: 0.85,
    })
  );
  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.sidewalk,
      bumpMap: textures.sidewalkBump,
      bumpScale: 0.055,
      roughness: 0.86,
      metalness: 0.02,
      envMapIntensity: 0.8,
    })
  );
  const plazaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.plazaTile,
      bumpMap: textures.plazaBump,
      bumpScale: 0.05,
      roughness: 0.76,
      metalness: 0.05,
      envMapIntensity: 0.9,
    })
  );
  wetSurfaces.push(
    {
      mat: asphaltMat,
      dryRoughness: 0.92,
      wetRoughness: 0.22,
      dryMetalness: 0.04,
      wetMetalness: 0.28,
      dryEnvIntensity: 0.85,
      wetEnvIntensity: 1.85,
      dryColorHex: 0xffffff,
      wetTintFactor: 0.68,
    },
    {
      mat: sidewalkMat,
      dryRoughness: 0.86,
      wetRoughness: 0.34,
      dryMetalness: 0.02,
      wetMetalness: 0.16,
      dryEnvIntensity: 0.8,
      wetEnvIntensity: 1.5,
      dryColorHex: 0xffffff,
      wetTintFactor: 0.78,
    },
    {
      mat: plazaMat,
      dryRoughness: 0.76,
      wetRoughness: 0.26,
      dryMetalness: 0.05,
      wetMetalness: 0.22,
      dryEnvIntensity: 0.9,
      wetEnvIntensity: 1.65,
      dryColorHex: 0xffffff,
      wetTintFactor: 0.8,
    }
  );
  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.grass,
      bumpMap: textures.grassBump,
      bumpScale: 0.09,
      roughness: 0.94,
    })
  );
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteWall,
      color: 0xbcb6aa,
      roughness: 0.9,
    })
  );
  const darkMetalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.34, metalness: 0.8 }));
  const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9aa4b0, roughness: 0.26, metalness: 0.86 }));
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteWall,
      color: 0x676d76,
      roughness: 0.86,
      metalness: 0.08,
    })
  );
  const terracottaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.corrugatedRoof,
      color: 0xc86b48,
      roughness: 0.76,
      metalness: 0.14,
    })
  );
  const coralStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteWall,
      color: 0xf1e6cf,
      roughness: 0.86,
    })
  );
  const creamWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteWall,
      color: 0xf6efe0,
      roughness: 0.84,
    })
  );
  const sandMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.sandRipple,
      bumpMap: textures.sandRipple,
      bumpScale: 0.06,
      color: 0xebd9b0,
      roughness: 0.94,
    })
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0xb98c68,
      roughness: 0.84,
    })
  );
  const pierWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x9e7d5f,
      roughness: 0.88,
    })
  );
  const sailMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf6f0e2, roughness: 0.78, side: THREE.DoubleSide }));
  const yellowLineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.68,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteWall,
      color: 0x9aa0a8,
      roughness: 0.88,
    })
  );
  const industrialWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.corrugatedRoof,
      color: 0x74808e,
      roughness: 0.72,
      metalness: 0.28,
    })
  );
  const rustAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.corrugatedRoof,
      color: 0xc2651c,
      roughness: 0.58,
      metalness: 0.36,
    })
  );

  const glassBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.glassTowerBlue,
      roughnessMap: textures.glassTowerRoughness,
      bumpMap: textures.glassTowerBump,
      bumpScale: 0.06,
      emissiveMap: textures.glassTowerEmissive,
      emissive: new THREE.Color(0xffdfa0),
      emissiveIntensity: 0,
      roughness: 0.26,
      metalness: 0.76,
      envMapIntensity: 1.25,
    })
  );
  const glassGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.glassTowerGold,
      roughnessMap: textures.glassTowerRoughness,
      bumpMap: textures.glassTowerBump,
      bumpScale: 0.06,
      emissiveMap: textures.glassTowerEmissive,
      emissive: new THREE.Color(0xffd27d),
      emissiveIntensity: 0,
      roughness: 0.26,
      metalness: 0.8,
      envMapIntensity: 1.25,
    })
  );
  const glassTealMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.glassTowerTeal,
      roughnessMap: textures.glassTowerRoughness,
      bumpMap: textures.glassTowerBump,
      bumpScale: 0.06,
      emissiveMap: textures.glassTowerEmissive,
      emissive: new THREE.Color(0xd7efff),
      emissiveIntensity: 0,
      roughness: 0.26,
      metalness: 0.74,
      envMapIntensity: 1.25,
    })
  );
  const warmGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe6b3,
      emissive: new THREE.Color(0xffbe4a),
      emissiveIntensity: 0.16,
      roughness: 0.32,
    })
  );
  const neonPinkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: new THREE.Color(0xec4899),
      emissiveIntensity: 0.28,
      roughness: 0.25,
    })
  );
  const neonTealMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: new THREE.Color(0x14b8a6),
      emissiveIntensity: 0.26,
      roughness: 0.25,
    })
  );
  const lobbyGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b2e3d,
      roughness: 0.14,
      metalness: 0.68,
      emissive: new THREE.Color(0xffd28a),
      emissiveIntensity: 0.08,
    })
  );
  nightEmissiveMaterials.push(
    { mat: glassBlueMat, maxIntensity: 0.95 },
    { mat: glassGoldMat, maxIntensity: 0.92 },
    { mat: glassTealMat, maxIntensity: 0.9 },
    { mat: warmGlowMat, maxIntensity: 1.85 },
    { mat: neonPinkMat, maxIntensity: 2.1 },
    { mat: neonTealMat, maxIntensity: 2.0 },
    { mat: lobbyGlassMat, maxIntensity: 0.85 }
  );

  // Reusable small helpers
  const unitPlane = trackGeo(new THREE.PlaneGeometry(1, 1));
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  const makePad = (
    parent: THREE.Group,
    cx: number,
    cz: number,
    w: number,
    d: number,
    topMat: THREE.Material
  ) => {
    const pad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, SIDEWALK_HEIGHT, d)),
      [curbMat, curbMat, topMat, curbMat, curbMat, curbMat]
    );
    pad.position.set(cx, SIDEWALK_HEIGHT * 0.5, cz);
    setShadow(pad, false, true);
    parent.add(pad);
  };

  const addRoadPlane = (parent: THREE.Group, cx: number, cz: number, w: number, d: number, y = 0.006) => {
    const road = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, d)), asphaltMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(cx, y, cz);
    setShadow(road, false, true);
    parent.add(road);
  };

  const addSignboard = (
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY: number,
    title: string,
    sub: string,
    bg: string,
    accent: string
  ) => {
    const tex = createSignTexture(title, sub, bg, '#f8f5ec', accent, maxAnisotropy);
    disposables.push(tex);
    const board = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, h, 0.22)),
      trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 }))
    );
    board.position.set(x, y, z);
    board.rotation.y = rotY;
    parent.add(board);
  };

  const addStreetlightBatch = (parent: THREE.Group, lamps: Array<{ x: number; z: number; rotY: number }>) => {
    if (lamps.length === 0) return;
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 7.2, 6));
    poleGeo.translate(0, 3.6, 0);
    const armGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.1, 0.12));
    armGeo.translate(1.0, 7.1, 0);
    const bulbGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.16, 0.34));
    bulbGeo.translate(1.85, 6.98, 0);

    const poleInst = new THREE.InstancedMesh(poleGeo, darkMetalMat, lamps.length);
    const armInst = new THREE.InstancedMesh(armGeo, darkMetalMat, lamps.length);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, warmGlowMat, lamps.length);
    lamps.forEach((l, i) => {
      dummy.position.set(l.x, SIDEWALK_HEIGHT, l.z);
      dummy.rotation.set(0, l.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
      armInst.setMatrixAt(i, dummy.matrix);
      bulbInst.setMatrixAt(i, dummy.matrix);
      streetlightPositions.push(
        new THREE.Vector3(l.x + Math.cos(l.rotY) * 1.85, 6.8, l.z - Math.sin(l.rotY) * 1.85)
      );
    });
    poleInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    armInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    parent.add(poleInst, armInst, bulbInst);
  };

  // =========================================================
  // PERMANENT ARTERIAL HIGHWAY CORRIDORS (ALWAYS VISIBLE)
  // =========================================================
  const hwyGroup = new THREE.Group();
  hwyGroup.name = 'ArterialHighways';
  // West highway (-280..-132, z=0) & East highway (+132..+280, z=0)
  addRoadPlane(hwyGroup, -206, 0, 148, 15, 0.004);
  addRoadPlane(hwyGroup, 206, 0, 148, 15, 0.004);
  // North highway (z=-250..-132, x=0) & South highway (z=+132..+204, x=0)
  addRoadPlane(hwyGroup, 0, -191, 15, 118, 0.004);
  addRoadPlane(hwyGroup, 0, 168, 15, 72, 0.004);

  // Dashed yellow highway markings (single InstancedMesh)
  const hwyDashes: THREE.Matrix4[] = [];
  for (let p = 140; p <= 272; p += 10) {
    for (const s of [-1, 1]) {
      if (Math.abs(p - 188) < 10) continue;
      dummy.position.set(s * p, 0.025, 0);
      dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      dummy.scale.set(0.3, 4.4, 1);
      dummy.updateMatrix();
      hwyDashes.push(dummy.matrix.clone());
    }
  }
  for (let p = 140; p <= 242; p += 10) {
    if (Math.abs(p - 188) < 10) continue;
    dummy.position.set(0, 0.025, -p);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.scale.set(0.3, 4.4, 1);
    dummy.updateMatrix();
    hwyDashes.push(dummy.matrix.clone());
  }
  for (let p = 140; p <= 198; p += 10) {
    if (Math.abs(p - 188) < 10) continue;
    dummy.position.set(0, 0.025, p);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.scale.set(0.3, 4.4, 1);
    dummy.updateMatrix();
    hwyDashes.push(dummy.matrix.clone());
  }
  const hwyDashInst = new THREE.InstancedMesh(unitPlane, yellowLineMat, hwyDashes.length);
  hwyDashes.forEach((m, i) => hwyDashInst.setMatrixAt(i, m));
  hwyDashInst.instanceMatrix.needsUpdate = true;
  hwyDashInst.computeBoundingSphere();
  hwyGroup.add(hwyDashInst);
  group.add(hwyGroup);

  const chunks: DistrictChunk[] = [];
  const createChunk = (id: DistrictId, centerX: number, centerZ: number): DistrictChunk => {
    const coreGroup = new THREE.Group();
    coreGroup.name = `district_${id}_core`;
    const detailGroup = new THREE.Group();
    detailGroup.name = `district_${id}_detail`;
    group.add(coreGroup, detailGroup);
    const ch: DistrictChunk = {
      id,
      centerX,
      centerZ,
      coreGroup,
      detailGroup,
      coreLoaded: true,
      detailLoaded: true,
    };
    chunks.push(ch);
    return ch;
  };

  // Helper: Architectural glass skyscraper with structural grid & stepped setbacks for Westgate Commercial
  const buildGlassTower = (
    parent: THREE.Group,
    id: string,
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    mat: THREE.Material,
    mapColor: string,
    crownGlow = false
  ) => {
    const g = new THREE.Group();
    g.position.set(x, SIDEWALK_HEIGHT, z);

    const isGold = mat === glassGoldMat;
    const isBlue = mat === glassBlueMat;
    const brightMat = isGold ? archMats.bronzeGlass : isBlue ? archMats.skyBlueGlass : archMats.emeraldTealGlass;
    const frameMat = isGold ? archMats.whiteConcrete : archMats.warmLimestone;

    const podium = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, 5.4, d)),
      isGold ? archMats.bronzeLobbyGlass : archMats.brightShowroom
    );
    podium.position.y = 2.7;
    setShadow(podium, true, true);
    g.add(podium);

    const collar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 1.5, 0.65, d + 1.5)), frameMat);
    collar.position.y = 5.55;
    g.add(collar);

    const totalShaft = Math.max(8, h - 8.8);
    const lowerH = totalShaft * 0.66;
    const upperH = totalShaft * 0.34;

    const shaft = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w - 0.65, lowerH, d - 0.65)),
      [brightMat, brightMat, roofMat, roofMat, brightMat, brightMat]
    );
    shaft.position.y = 5.9 + lowerH * 0.5;
    setShadow(shaft, true, true);
    g.add(shaft);

    const upW = w * 0.84;
    const upD = d * 0.84;
    const upper = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(upW, upperH, upD)),
      [brightMat, brightMat, roofMat, roofMat, brightMat, brightMat]
    );
    upper.position.y = 5.9 + lowerH + upperH * 0.5;
    setShadow(upper, true, true);
    g.add(upper);

    // Structural concrete/limestone floor spandrels & corner/mid pilasters
    const bandCount = Math.max(3, Math.floor(lowerH / 4.2));
    const bGeo = trackGeo(new THREE.BoxGeometry(w + 0.12, 0.38, d + 0.12));
    for (let bi = 1; bi <= bandCount; bi++) {
      const b = new THREE.Mesh(bGeo, frameMat);
      b.position.y = 5.9 + (bi / bandCount) * lowerH;
      g.add(b);
    }
    const pGeo = trackGeo(new THREE.BoxGeometry(0.55, lowerH + 5.6, 0.55));
    for (const sx of [-1, 0, 1]) {
      for (const sz of [-1, 1]) {
        const p = new THREE.Mesh(pGeo, frameMat);
        p.position.set(sx * (w * 0.5 - 0.18), (lowerH + 5.6) * 0.5, sz * (d * 0.5 - 0.18));
        g.add(p);
      }
    }

    const crownTop = 5.9 + totalShaft;
    const parapet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(upW + 0.55, 0.8, upD + 0.55)), frameMat);
    parapet.position.y = crownTop + 0.4;
    g.add(parapet);

    const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(upW * 0.66, 3.0, upD * 0.66)), frameMat);
    crown.position.y = crownTop + 2.0;
    g.add(crown);

    if (crownGlow) {
      const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(upW + 0.64, 0.36, upD + 0.64)), archMats.warmGlow);
      band.position.y = crownTop + 0.72;
      g.add(band);
      const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.42, 11, 8)), steelMat);
      spire.position.y = crownTop + 8.5;
      g.add(spire);
    }

    addDrainagePipes(g, w, d, 5.9 + lowerH, archMats, trackGeo, [[-1, -1], [1, -1]]);
    parent.add(g);
    registerSolid(id, x, z, w, d, h, mapColor);
  };

  // =========================================================
  // 1. WESTGATE COMMERCIAL DISTRICT (West: x -280..-138)
  // =========================================================
  {
    const ch = createChunk('commercial', -208, 0);
    // Internal North-South avenue at x = -188
    addRoadPlane(ch.coreGroup, -188, 0, 13, 184, 0.008);
    // 4 raised urban plaza blocks flanking the highway & avenue
    makePad(ch.coreGroup, -162, -48, 38, 76, plazaMat);
    makePad(ch.coreGroup, -162, 48, 38, 76, sidewalkMat);
    makePad(ch.coreGroup, -234, -48, 74, 76, plazaMat);
    makePad(ch.coreGroup, -234, 48, 74, 76, plazaMat);

    // Kibo Holdings Flagship Tower (-218, -28) — enterable lobby door on east face (-203, -28)
    buildGlassTower(ch.coreGroup, 'wg_kibo_tower', -218, -28, 22, 20, 56, glassGoldMat, '#b45309', true);
    addSignboard(
      ch.coreGroup,
      -206.6,
      6.9,
      -28,
      11.5,
      2.1,
      Math.PI / 2,
      'KIBO HOLDINGS',
      'EXECUTIVE TOWERS · WESTGATE',
      '#1a140d',
      '#f59e0b'
    );
    // Cantilevered white canopy + real animated sliding double glass doors on Kibo Tower east face
    const kiboCanopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.42, 7.2)), archMats.whiteConcrete);
    kiboCanopy.position.set(-205.0, SIDEWALK_HEIGHT + 3.9, -28);
    ch.coreGroup.add(kiboCanopy);
    const kiboDoor = buildAnimatedEntranceAssembly({
      id: 'kibo_lobby',
      style: 'sliding_glass',
      width: 4.4,
      height: 3.3,
      accentColor: '#f59e0b',
      worldX: -203.0,
      worldZ: -28.0,
      mats: archMats,
      trackGeo,
      trackMat,
      registry: entrances,
    });
    kiboDoor.rotation.y = Math.PI / 2;
    kiboDoor.position.set(-206.9, SIDEWALK_HEIGHT + 0.02, -28);
    ch.coreGroup.add(kiboDoor);

    // Twin Westgate Tech & Banking Towers
    buildGlassTower(ch.coreGroup, 'wg_equity_spire', -248, -24, 18, 18, 46, glassBlueMat, '#335c7d', false);
    addSignboard(
      ch.coreGroup,
      -238.6,
      6.4,
      -24,
      9.6,
      1.8,
      Math.PI / 2,
      'SAVANNA EQUITY',
      'CENTRAL BANK · TREASURY',
      '#0f172a',
      '#60a5fa'
    );
    const bankDoor = buildAnimatedEntranceAssembly({
      id: 'mji_central_bank',
      style: 'sliding_glass',
      width: 4.0,
      height: 3.1,
      accentColor: '#2563eb',
      worldX: -237.4,
      worldZ: -24.0,
      mats: archMats,
      trackGeo,
      trackMat,
      registry: entrances,
    });
    bankDoor.rotation.y = Math.PI / 2;
    bankDoor.position.set(-238.9, SIDEWALK_HEIGHT + 0.02, -24.0);
    ch.coreGroup.add(bankDoor);

    buildGlassTower(ch.coreGroup, 'wg_aurora_hub', -222, -66, 20, 16, 40, glassTealMat, '#1e5f63', false);
    buildGlassTower(ch.coreGroup, 'wg_savanna_hotel', -164, -52, 20, 22, 34, glassGoldMat, '#92400e', true);
    addSignboard(
      ch.coreGroup,
      -174.4,
      6.4,
      -52,
      10,
      1.9,
      -Math.PI / 2,
      'SAVANNA GRAND',
      'HOTEL & SKY LOUNGE',
      '#1e293b',
      '#facc15'
    );
    const hotelDoor = buildAnimatedEntranceAssembly({
      id: 'savanna_hotel',
      style: 'sliding_glass',
      width: 4.2,
      height: 3.2,
      accentColor: '#eab308',
      worldX: -175.6,
      worldZ: -52.0,
      mats: archMats,
      trackGeo,
      trackMat,
      registry: entrances,
    });
    hotelDoor.rotation.y = -Math.PI / 2;
    hotelDoor.position.set(-174.1, SIDEWALK_HEIGHT + 0.02, -52.0);
    ch.coreGroup.add(hotelDoor);

    // Westgate Civic Annex (-160, -22) where Inspector Grace operates
    buildGlassTower(ch.coreGroup, 'wg_civic_annex', -160, -22, 16, 14, 18, glassBlueMat, '#6d28d9', false);
    addSignboard(
      ch.coreGroup,
      -151.6,
      5.8,
      -22,
      8.5,
      1.6,
      Math.PI / 2,
      'CIVIC ANNEX',
      'MUNICIPAL INSPECTORATE',
      '#2e1065',
      '#c084fc'
    );
    const annexDoor = buildAnimatedEntranceAssembly({
      id: 'civic_police_annex',
      style: 'sliding_glass',
      width: 3.8,
      height: 3.0,
      accentColor: '#7c3aed',
      worldX: -150.4,
      worldZ: -22.0,
      mats: archMats,
      trackGeo,
      trackMat,
      registry: entrances,
    });
    annexDoor.rotation.y = Math.PI / 2;
    annexDoor.position.set(-151.9, SIDEWALK_HEIGHT + 0.02, -22.0);
    ch.coreGroup.add(annexDoor);

    // Westgate Galleria Shopping Mall (-224, 42) — ENTERABLE 2-level atrium (`westgate_mall`!)
    ch.coreGroup.add(
      buildWestgateGalleriaMall({
        x: -224,
        z: 42,
        mats: archMats,
        trackGeo,
        trackMat,
        setShadow,
        registerSolid,
        registry: entrances,
      })
    );
    addSignboard(
      ch.coreGroup,
      -224,
      11.6,
      29.55,
      14.5,
      2.3,
      Math.PI,
      'WESTGATE GALLERIA',
      'BOUTIQUES · CAFÉ · 2-LEVEL ATRIUM',
      '#0f172a',
      '#38bdf8'
    );

    // Benga Night Terrace (-162, 46)
    const club = new THREE.Group();
    club.position.set(-162, SIDEWALK_HEIGHT, 46);
    const clubBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20, 9.5, 22)), darkMetalMat);
    clubBody.position.y = 4.75;
    setShadow(clubBody, true, true);
    club.add(clubBody);
    const clubTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.6, 0.5, 22.6)), neonPinkMat);
    clubTrim.position.y = 8.4;
    club.add(clubTrim);
    const clubTrim2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.6, 0.35, 22.6)), neonTealMat);
    clubTrim2.position.y = 4.1;
    club.add(clubTrim2);
    ch.coreGroup.add(club);
    registerSolid('wg_benga_terrace', -162, 46, 20, 22, 10, '#be185d');
    addSignboard(
      ch.coreGroup,
      -172.3,
      6.4,
      46,
      10.5,
      1.9,
      -Math.PI / 2,
      'BENGA TERRACE',
      'LIVE AFROBEAT · ROOFTOP',
      '#3b0764',
      '#f472b6'
    );
    const bengaDoor = buildAnimatedEntranceAssembly({
      id: 'benga_terrace',
      style: 'double_swing',
      width: 3.6,
      height: 3.0,
      accentColor: '#ec4899',
      worldX: -173.6,
      worldZ: 46.0,
      mats: archMats,
      trackGeo,
      trackMat,
      registry: entrances,
    });
    bengaDoor.rotation.y = -Math.PI / 2;
    bengaDoor.position.set(-172.1, SIDEWALK_HEIGHT + 0.02, 46.0);
    ch.coreGroup.add(bengaDoor);

    // Detail group: Golden Acorn reflection sculpture (near secret sec_westgate_sculpture), palms & lamps
    const fountain = new THREE.Group();
    fountain.position.set(-252, SIDEWALK_HEIGHT, -58);
    const basin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.4, 4.8, 0.65, 20)), curbMat);
    basin.position.y = 0.32;
    const fWater = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(3.8, 3.8, 0.5, 20)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.08, metalness: 0.4 }))
    );
    fWater.position.y = 0.38;
    const sculpture = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(1.7, 1)), warmGlowMat);
    sculpture.position.y = 3.1;
    sculpture.scale.set(0.8, 1.35, 0.8);
    fountain.add(basin, fWater, sculpture);
    ch.detailGroup.add(fountain);
    registerSolid('wg_sculpture_basin', -252, -58, 7.6, 7.6, 3.5, '#0e7490', 'prop');

    const wgLamps: Array<{ x: number; z: number; rotY: number }> = [];
    for (const lx of [-152, -176, -206, -234, -260]) {
      wgLamps.push({ x: lx, z: -8.6, rotY: -Math.PI / 2 });
      wgLamps.push({ x: lx, z: 8.6, rotY: Math.PI / 2 });
    }
    for (const lz of [-64, -34, 34, 64]) {
      wgLamps.push({ x: -180.5, z: lz, rotY: Math.PI });
      wgLamps.push({ x: -195.5, z: lz, rotY: 0 });
    }
    addStreetlightBatch(ch.detailGroup, wgLamps);
  }

  // =========================================================
  // 2. ENTERPRISE INDUSTRIAL DISTRICT (East: x +138..+280)
  // =========================================================
  {
    const ch = createChunk('industrial', 208, 0);
    addRoadPlane(ch.coreGroup, 188, 0, 13, 184, 0.008);
    makePad(ch.coreGroup, 162, -48, 38, 76, concreteMat);
    makePad(ch.coreGroup, 162, 48, 38, 76, concreteMat);
    makePad(ch.coreGroup, 234, -48, 76, 76, concreteMat);
    makePad(ch.coreGroup, 234, 48, 76, 76, concreteMat);

    const addWarehouse = (
      id: string,
      x: number,
      z: number,
      w: number,
      d: number,
      h: number,
      accentHex: number,
      mapColor: string,
      title?: string,
      sub?: string,
      signFace: 'w' | 's' | 'n' = 's'
    ) => {
      ch.coreGroup.add(
        buildUpgradedIndustrialWarehouse({
          id,
          x,
          z,
          w,
          d,
          h,
          accentHex,
          mapColor,
          mats: archMats,
          trackGeo,
          trackMat,
          setShadow,
          registerSolid,
        })
      );

      if (title && sub) {
        if (signFace === 's') {
          addSignboard(ch.coreGroup, x, h - 1.2, z + d * 0.5 + 0.36, Math.min(w - 2, 13), 2.0, 0, title, sub, '#1f2937', '#fb923c');
        } else if (signFace === 'w') {
          addSignboard(ch.coreGroup, x - w * 0.5 - 0.36, h - 1.2, z, Math.min(d - 2, 12), 2.0, -Math.PI / 2, title, sub, '#1f2937', '#fb923c');
        } else {
          addSignboard(ch.coreGroup, x, h - 1.2, z - d * 0.5 - 0.36, Math.min(w - 2, 13), 2.0, Math.PI, title, sub, '#1f2937', '#4ade80');
        }
      }
    };

    // Zuri's Enterprise Freight Co-op Depot (206, -34) — Zuri stands at (194, -18)
    addWarehouse('ind_zuri_depot', 208, -36, 22, 18, 9.5, 0xea580c, '#c2410c', 'ENTERPRISE CO-OP', 'MATATU & FREIGHT DEPOT', 's');
    // Warehouse Seven (244, -52) — key story mission destination
    addWarehouse('ind_warehouse_7', 244, -54, 24, 18, 10.5, 0xdc2626, '#991b1b', 'WAREHOUSE 07', 'KIBO BONDED CARGO', 's');
    // North logistics shed
    addWarehouse('ind_north_shed', 162, -52, 22, 24, 8.5, 0x0284c7, '#475569');
    // Enterprise Auto Garage (164, 44) — interactive repair bay in front at (168, 24)
    addWarehouse('ind_auto_garage', 162, 46, 22, 18, 7.6, 0x16a34a, '#15803d', 'AUTO GARAGE', 'FREE TUNE-UP & FIRST AID', 'n');

    // Green glowing ground bay marker at (168, 24)
    const repairPad = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(8.5, 5.8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 }))
    );
    repairPad.rotation.x = -Math.PI / 2;
    repairPad.position.set(168, SIDEWALK_HEIGHT + 0.03, 24);
    ch.coreGroup.add(repairPad);

    // Overhead yellow gantry crane spanning container yard
    const crane = new THREE.Group();
    crane.position.set(222, SIDEWALK_HEIGHT, 44);
    const legGeo = trackGeo(new THREE.BoxGeometry(0.9, 15.5, 0.9));
    for (const sx of [-13, 13]) {
      for (const sz of [-8, 8]) {
        const leg = new THREE.Mesh(legGeo, rustAccentMat);
        leg.position.set(sx, 7.75, sz);
        crane.add(leg);
      }
    }
    const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(30, 1.4, 2.2)), rustAccentMat);
    beam.position.set(0, 15.8, 0);
    crane.add(beam);
    const cross1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.1, 17)), rustAccentMat);
    cross1.position.set(-13, 15.2, 0);
    const cross2 = cross1.clone();
    cross2.position.x = 13;
    crane.add(cross1, cross2);
    ch.coreGroup.add(crane);

    // Instanced colorful shipping containers (single draw call!)
    const containers: Array<{ x: number; y: number; z: number; rot: number; hex: number }> = [
      { x: 212, y: 1.4, z: 36, rot: 0, hex: 0xb91c1c },
      { x: 212, y: 4.2, z: 36, rot: 0, hex: 0x1d4ed8 },
      { x: 212, y: 1.4, z: 42, rot: 0, hex: 0x0f766e },
      { x: 224, y: 1.4, z: 36, rot: 0, hex: 0xd97706 },
      { x: 224, y: 4.2, z: 36, rot: 0, hex: 0x334155 },
      { x: 224, y: 1.4, z: 52, rot: 0, hex: 0x15803d },
      { x: 234, y: 1.4, z: 44, rot: Math.PI / 2, hex: 0x991b1b },
      { x: 234, y: 4.2, z: 44, rot: Math.PI / 2, hex: 0xea580c },
      { x: 204, y: 1.4, z: 62, rot: 0, hex: 0x1e40af },
      { x: 218, y: 1.4, z: 62, rot: 0, hex: 0x047857 },
      { x: 228, y: 1.4, z: -22, rot: 0, hex: 0x475569 },
      { x: 244, y: 1.4, z: -24, rot: Math.PI / 2, hex: 0xb45309 },
    ];
    const contGeo = trackGeo(new THREE.BoxGeometry(8.2, 2.75, 2.7));
    const contMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0.35 }));
    const contInst = new THREE.InstancedMesh(contGeo, contMat, containers.length);
    containers.forEach((c, i) => {
      dummy.position.set(c.x, SIDEWALK_HEIGHT + c.y, c.z);
      dummy.rotation.set(0, c.rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      contInst.setMatrixAt(i, dummy.matrix);
      tmpColor.setHex(c.hex);
      contInst.setColorAt(i, tmpColor);
      if (c.y < 2) {
        const cw = Math.abs(Math.sin(c.rot)) > 0.5 ? 2.8 : 8.3;
        const cd = Math.abs(Math.sin(c.rot)) > 0.5 ? 8.3 : 2.8;
        registerSolid(`cont_${i}`, c.x, c.z, cw, cd, 5.5, '#64748b', 'prop');
      }
    });
    contInst.instanceMatrix.needsUpdate = true;
    if (contInst.instanceColor) contInst.instanceColor.needsUpdate = true;
    contInst.computeBoundingSphere();
    setShadow(contInst, true, true);
    ch.coreGroup.add(contInst);

    // Highland Rail Siding (detailGroup): twin steel rails + 3 parked freight cars along x = 262
    const railGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.16, 152));
    const r1 = new THREE.Mesh(railGeo, steelMat);
    r1.position.set(260.6, SIDEWALK_HEIGHT + 0.08, 0);
    const r2 = new THREE.Mesh(railGeo, steelMat);
    r2.position.set(263.4, SIDEWALK_HEIGHT + 0.08, 0);
    ch.detailGroup.add(r1, r2);

    const carGeo = trackGeo(new THREE.BoxGeometry(3.2, 3.8, 15));
    for (const cz of [-44, 24, 42]) {
      const car = new THREE.Mesh(carGeo, cz === 42 ? rustAccentMat : industrialWallMat);
      car.position.set(262, SIDEWALK_HEIGHT + 2.2, cz);
      setShadow(car, true, true);
      ch.detailGroup.add(car);
      registerSolid(`railcar_${cz}`, 262, cz, 3.4, 15.2, 4.2, '#475569', 'prop');
    }

    const indLamps: Array<{ x: number; z: number; rotY: number }> = [];
    for (const lx of [152, 176, 208, 238]) {
      indLamps.push({ x: lx, z: -8.6, rotY: -Math.PI / 2 });
      indLamps.push({ x: lx, z: 8.6, rotY: Math.PI / 2 });
    }
    for (const lz of [-62, -32, 32, 62]) {
      indLamps.push({ x: 180.5, z: lz, rotY: Math.PI });
      indLamps.push({ x: 195.5, z: lz, rotY: 0 });
    }
    addStreetlightBatch(ch.detailGroup, indLamps);
  }

  // =========================================================
  // 3. KAREN-RIDGE RESIDENTIAL DISTRICT (North: z -280..-138)
  // =========================================================
  {
    const ch = createChunk('suburban', 0, -208);
    addRoadPlane(ch.coreGroup, 0, -188, 184, 13, 0.008);
    makePad(ch.coreGroup, -48, -162, 76, 36, grassMat);
    makePad(ch.coreGroup, 48, -162, 76, 36, grassMat);
    makePad(ch.coreGroup, -48, -230, 76, 68, grassMat);
    makePad(ch.coreGroup, 48, -230, 76, 68, grassMat);
    // Highland Overlook scenic terrace at z = -260
    makePad(ch.coreGroup, 0, -262, 76, 22, plazaMat);

    const addVilla = (
      id: string,
      x: number,
      z: number,
      w: number,
      d: number,
      wallMat: THREE.Material,
      label?: string
    ) => {
      ch.coreGroup.add(
        buildUpgradedKarenVilla({
          id,
          x,
          z,
          w,
          d,
          mats: archMats,
          wallMat,
          trackGeo,
          setShadow,
          registerSolid,
        })
      );

      if (label) {
        addSignboard(ch.coreGroup, x - w * 0.14, 6.2, z + d * 0.5 + 0.34, 8.2, 1.25, 0, label, 'KAREN-RIDGE', '#14532d', '#34d399');
      }
    };

    // Neema's Press House & Residence (-36, -220) — Neema stands at (-30, -206)
    addVilla('kr_neema_house', -36, -222, 16, 12, creamWallMat, 'JACARANDA PRESS');
    addVilla('kr_villa_w2', -68, -222, 15, 12, coralStoneMat);
    addVilla('kr_villa_s1', -52, -162, 18, 12, coralStoneMat, 'RIDGE COURTYARD');
    addVilla('kr_villa_s2', 42, -162, 16, 12, creamWallMat);
    addVilla('kr_villa_e1', 72, -162, 14, 11, coralStoneMat);
    addVilla('kr_villa_n1', -66, -248, 15, 11, creamWallMat);

    // Botanical Park pavilion + reflective pond (40, -218)
    const pond = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(8.5, 8.8, 0.25, 24)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1d7f8c, roughness: 0.12, metalness: 0.35 }))
    );
    pond.position.set(42, SIDEWALK_HEIGHT + 0.14, -222);
    ch.coreGroup.add(pond);

    const gazebo = new THREE.Group();
    gazebo.position.set(42, SIDEWALK_HEIGHT, -204);
    const gBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.2, 4.5, 0.35, 8)), curbMat);
    gBase.position.y = 0.18;
    const gRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.8, 2.1, 8)), terracottaMat);
    gRoof.position.y = 4.2;
    gazebo.add(gBase, gRoof);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 6)), woodMat);
      p.position.set(Math.cos(a) * 3.5, 1.7, Math.sin(a) * 3.5);
      gazebo.add(p);
    }
    ch.detailGroup.add(gazebo);

    // Highland Overlook balustrade + brass telescope
    const railWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(72, 1.1, 0.65)), coralStoneMat);
    railWall.position.set(0, SIDEWALK_HEIGHT + 0.55, -272);
    ch.detailGroup.add(railWall);
    registerSolid('kr_overlook_rail', 0, -272, 72, 0.9, 1.2, '#a8a29e', 'prop');

    // Instanced lush jacaranda & acacia grove across Karen-Ridge
    const krTrees: Array<{ x: number; z: number; jac: boolean; s: number }> = [
      { x: -16, z: -206, jac: true, s: 1.15 },
      { x: -18, z: -232, jac: true, s: 1.22 },
      { x: -54, z: -204, jac: false, s: 1.1 },
      { x: -78, z: -204, jac: true, s: 1.2 },
      { x: 22, z: -208, jac: true, s: 1.28 },
      { x: 24, z: -236, jac: false, s: 1.25 },
      { x: 60, z: -210, jac: true, s: 1.2 },
      { x: 66, z: -234, jac: true, s: 1.3 },
      { x: 42, z: -244, jac: false, s: 1.35 },
      { x: -24, z: -158, jac: true, s: 1.1 },
      { x: 18, z: -156, jac: true, s: 1.15 },
      { x: -78, z: -160, jac: false, s: 1.2 },
      { x: -24, z: -258, jac: true, s: 1.1 },
      { x: 26, z: -258, jac: true, s: 1.1 },
    ];
    const tTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.34, 4.4, 7));
    tTrunkGeo.translate(0, 2.2, 0);
    const tTrunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4330, roughness: 0.94 }));
    const tCanopyGeo = trackGeo(new THREE.IcosahedronGeometry(2.9, 1));
    const tCanopyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }));
    const tInst = new THREE.InstancedMesh(tTrunkGeo, tTrunkMat, krTrees.length);
    const cInst = new THREE.InstancedMesh(tCanopyGeo, tCanopyMat, krTrees.length);
    krTrees.forEach((t, i) => {
      dummy.position.set(t.x, SIDEWALK_HEIGHT, t.z);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.scale.setScalar(t.s);
      dummy.updateMatrix();
      tInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, SIDEWALK_HEIGHT + 4.7 * t.s, t.z);
      dummy.scale.set(t.s * 1.2, t.s * 0.68, t.s * 1.15);
      dummy.updateMatrix();
      cInst.setMatrixAt(i, dummy.matrix);
      tmpColor.setHex(t.jac ? (i % 2 === 0 ? 0x8b6bc2 : 0xa385d6) : 0x3b7240);
      cInst.setColorAt(i, tmpColor);
    });
    tInst.instanceMatrix.needsUpdate = true;
    cInst.instanceMatrix.needsUpdate = true;
    if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
    tInst.computeBoundingSphere();
    cInst.computeBoundingSphere();
    ch.detailGroup.add(tInst, cInst);

    const krLamps: Array<{ x: number; z: number; rotY: number }> = [];
    for (const lx of [-68, -32, 32, 68]) {
      krLamps.push({ x: lx, z: -180.5, rotY: Math.PI / 2 });
      krLamps.push({ x: lx, z: -195.5, rotY: -Math.PI / 2 });
    }
    addStreetlightBatch(ch.detailGroup, krLamps);
  }

  // =========================================================
  // 4. PWANI COASTAL STRIP (South: z +138..+280, Indian Ocean)
  // =========================================================
  let oceanMesh: THREE.Mesh;
  let oceanBaseY: Float32Array;
  let foamMat!: THREE.MeshBasicMaterial;
  let foamMesh!: THREE.Mesh;
  const dhowBoats: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  {
    const ch = createChunk('coastal', 0, 212);
    addRoadPlane(ch.coreGroup, 0, 188, 196, 13, 0.008);
    // Coral stone promenade
    makePad(ch.coreGroup, 0, 210, 196, 28, plazaMat);
    makePad(ch.coreGroup, -52, 162, 74, 34, coralStoneMat);
    makePad(ch.coreGroup, 52, 162, 74, 34, coralStoneMat);

    // Golden coastal beach sloping toward Pwani Bay only (keeping SW Upper Hill completely dry)
    const beach = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(310, 44)), sandMat);
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(42, 0.01, 236);
    setShadow(beach, false, true);
    ch.coreGroup.add(beach);

    // Animated Indian Ocean plane scoped strictly to Pwani Bay (x in [-159, 251], z > 232)
    const oceanGeo = trackGeo(new THREE.PlaneGeometry(410, 360, 36, 20));
    oceanGeo.rotateX(-Math.PI / 2);
    const pos = oceanGeo.attributes.position;
    oceanBaseY = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      oceanBaseY[i] = pos.getY(i);
    }
    const oceanMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x0a6c80,
        emissive: new THREE.Color(0x053444),
        emissiveIntensity: 0.2,
        bumpMap: textures.waterBump,
        bumpScale: 0.22,
        roughness: 0.14,
        metalness: 0.36,
        clearcoat: 0.72,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.35,
        transparent: true,
        opacity: 0.93,
      })
    );
    oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.userData.noBatch = true;
    oceanMesh.position.set(46, -0.32, 412);
    group.add(oceanMesh);

    // White shoreline foam ribbon (gently pulses with surf along Pwani Bay)
    foamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe6f9fc,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      })
    );
    foamMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(310, 3.6)), foamMat);
    foamMesh.userData.noBatch = true;
    foamMesh.rotation.x = -Math.PI / 2;
    foamMesh.position.set(42, 0.026, 240);
    ch.coreGroup.add(foamMesh);

    // Soft shoreline barrier colliders scoped to Pwani Bay, leaving Old Dhow Pier (x: 30..42) open
    registerSolid('pwani_sea_wall_w', -64, 247, 188, 3, 2, '#0b7285', 'prop');
    registerSolid('pwani_sea_wall_e', 144, 247, 204, 3, 2, '#0b7285', 'prop');
    registerSolid('pwani_cove_west_stop', -158, 240, 2, 14, 2, '#0b7285', 'prop');
    registerSolid('pwani_pier_end_stop', 36, 260, 12, 2, 2, '#6b4b32', 'prop');

    // Walkable wooden Old Dhow Pier (x = 36, z = 222..258) — Baraka waits at (36, 238)
    const pierDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 0.36, 36)), pierWoodMat);
    pierDeck.position.set(36, 0.24, 240);
    setShadow(pierDeck, true, true);
    ch.coreGroup.add(pierDeck);
    minimapBuildings.push({ x: 36, z: 240, w: 9.6, d: 36, color: '#854d0e' });

    const pilingGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 3.2, 7));
    const pilingInst = new THREE.InstancedMesh(pilingGeo, woodMat, 14);
    let pi = 0;
    for (let pz = 225; pz <= 255; pz += 5) {
      for (const px of [31.8, 40.2]) {
        dummy.position.set(px, -0.45, pz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pilingInst.setMatrixAt(pi++, dummy.matrix);
      }
    }
    pilingInst.instanceMatrix.needsUpdate = true;
    pilingInst.computeBoundingSphere();
    ch.detailGroup.add(pilingInst);

    // Swahili Pwani Spice Café (-38, 208) — enterable animated double-swing door on north face (-38, 200.8)
    const cafe = new THREE.Group();
    cafe.position.set(-38, SIDEWALK_HEIGHT, 208);
    const cafeBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14, 5.4, 9.5)), archMats.coralPlaster);
    cafeBody.position.y = 2.7;
    setShadow(cafeBody, true, true);
    cafe.add(cafeBody);
    const cafeRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(15.2, 0.65, 10.8)), archMats.clayTileRoof);
    cafeRoof.position.y = 5.72;
    cafe.add(cafeRoof);
    const cafeGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10.6, 2.6)), archMats.brightShowroom);
    cafeGlass.rotation.y = Math.PI;
    cafeGlass.position.set(0, 2.05, -4.78);
    cafe.add(cafeGlass);
    const cafeDoor = buildAnimatedEntranceAssembly({
      id: 'pwani_cafe',
      style: 'double_swing',
      width: 2.4,
      height: 2.65,
      accentColor: '#2dd4bf',
      worldX: -38.0,
      worldZ: 200.8,
      mats: archMats,
      trackGeo,
      trackMat,
      registry: entrances,
    });
    cafeDoor.rotation.y = Math.PI;
    cafeDoor.position.set(0, 0.02, -4.82);
    cafe.add(cafeDoor);
    const cafeAwning = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(12.8, 0.16, 3.2)),
      trackMat(new THREE.MeshStandardMaterial({ map: textures.dukaAwningBlue, roughness: 0.78 }))
    );
    cafeAwning.position.set(0, 3.35, -6.2);
    cafeAwning.rotation.x = -0.18;
    cafe.add(cafeAwning);
    for (const px of [-5.8, -2.1, 2.1, 5.8]) {
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 3.1, 6)), archMats.warmTimber);
      post.position.set(px, 1.55, -7.4);
      const lan = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.16, 0)), archMats.warmGlow);
      lan.position.set(px, 2.85, -7.1);
      cafe.add(post, lan);
    }
    addDrainagePipes(cafe, 14, 9.5, 5.4, archMats, trackGeo, [[-1, 1], [1, 1]]);
    ch.coreGroup.add(cafe);
    registerSolid('pw_spice_cafe', -38, 208, 14, 9.5, 6.2, '#0d9488');
    addSignboard(
      ch.coreGroup,
      -38,
      4.55,
      202.9,
      11.2,
      1.6,
      Math.PI,
      'PWANI SPICE CAFÉ',
      'BIRYANI · KAHAWA · SWAHILI TEA',
      '#134e4a',
      '#2dd4bf'
    );

    // Coastal whitewashed Swahili arched resorts & ENTERABLE Lamu Arch Hotel (`pwani_hotel`!)
    ch.coreGroup.add(
      buildSwahiliCoastalResort({
        id: 'pw_resort_w',
        x: -48,
        z: 162,
        w: 24,
        d: 16,
        h: 11,
        mats: archMats,
        trackGeo,
        trackMat,
        setShadow,
        registerSolid,
      })
    );
    addSignboard(ch.coreGroup, -48, 5.1, 171.95, 11.2, 1.5, 0, 'BAHARINI SUITES', 'PWANI BAY RESORT', '#0f3d3e', '#5eead4');

    ch.coreGroup.add(
      buildSwahiliCoastalResort({
        id: 'pw_resort_e',
        x: 52,
        z: 162,
        w: 24,
        d: 16,
        h: 12,
        entranceId: 'pwani_hotel',
        mats: archMats,
        trackGeo,
        trackMat,
        setShadow,
        registerSolid,
        registry: entrances,
      })
    );
    addSignboard(ch.coreGroup, 52, 5.15, 171.95, 11.8, 1.55, 0, 'LAMU ARCH HOTEL', 'LOBBY & OCEAN SUITES · ENTER', '#0f3d3e', '#5eead4');

    ch.coreGroup.add(
      buildSwahiliCoastalResort({
        id: 'pw_boathouse',
        x: 66,
        z: 208,
        w: 14,
        d: 10,
        h: 6.2,
        mats: archMats,
        trackGeo,
        trackMat,
        setShadow,
        registerSolid,
      })
    );
    addSignboard(ch.coreGroup, 66, 4.9, 214.9, 9.6, 1.35, 0, 'OMAR BOATWORKS', 'DHOW CHARTERS', '#0f3d3e', '#5eead4');

    // Coral Lantern Shrine landmark (near secret sec_pwani_cove)
    const shrine = new THREE.Group();
    shrine.position.set(-82, 0, 230);
    const sBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 3.0, 0.5, 8)), coralStoneMat);
    sBase.position.y = 0.25;
    const sPillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.72, 3.2, 8)), coralStoneMat);
    sPillar.position.y = 1.9;
    const sLantern = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.65, 0)), warmGlowMat);
    sLantern.position.y = 3.9;
    shrine.add(sBase, sPillar, sLantern);
    ch.detailGroup.add(shrine);

    // Traditional East African wooden dhow sailboats bobbing gently in Pwani Bay
    const addDhow = (x: number, z: number, rotY: number, phase: number, scale = 1) => {
      const dg = new THREE.Group();
      dg.position.set(x, 0.12, z);
      dg.rotation.y = rotY;
      dg.scale.setScalar(scale);

      const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 1.1, 9.2)), woodMat);
      hull.position.y = 0.35;
      const prow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.5, 3.6, 4)), woodMat);
      prow.rotation.x = Math.PI / 2;
      prow.rotation.z = Math.PI / 4;
      prow.position.set(0, 0.55, 6.2);
      const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.14, 8.8, 6)), pierWoodMat);
      mast.position.set(0, 4.8, 0.4);
      // Lateen triangular sail
      const sailShape = new THREE.Shape();
      sailShape.moveTo(0, 0);
      sailShape.lineTo(6.8, 1.8);
      sailShape.lineTo(0.8, 7.6);
      sailShape.closePath();
      const sailGeo = trackGeo(new THREE.ShapeGeometry(sailShape));
      const sail = new THREE.Mesh(sailGeo, sailMat);
      sail.rotation.y = Math.PI / 2;
      sail.position.set(0.18, 1.6, 3.4);
      dg.add(hull, prow, mast, sail);
      dg.userData.noBatch = true;
      ch.coreGroup.add(dg);
      dhowBoats.push({ group: dg, baseY: 0.12, phase });
    };
    addDhow(54, 258, -0.45, 0.2, 1.05);
    addDhow(-12, 272, 0.6, 1.7, 1.2);
    addDhow(-64, 266, 0.25, 3.1, 0.95);
    addDhow(96, 282, -0.8, 4.4, 1.3);

    // Instanced coconut palms along Pwani Promenade
    const palmCoords: Array<[number, number, number]> = [];
    for (let px = -88; px <= 88; px += 16) {
      if (Math.abs(px - 36) < 10 || Math.abs(px + 38) < 10) continue;
      palmCoords.push([px, 221, 1.05 + ((Math.abs(px) * 3) % 7) * 0.05]);
    }
    for (let px = -80; px <= 80; px += 22) {
      if (Math.abs(px) < 12) continue;
      palmCoords.push([px, 198, 0.98]);
    }
    const pTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.3, 7.4, 7));
    pTrunkGeo.translate(0, 3.7, 0);
    const pFrondGeo = trackGeo(new THREE.ConeGeometry(3.2, 1.5, 7));
    const pTrunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.92 }));
    const pFrondMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2f7d44, roughness: 0.74 }));
    const pTrunkInst = new THREE.InstancedMesh(pTrunkGeo, pTrunkMat, palmCoords.length);
    const pFrondInst = new THREE.InstancedMesh(pFrondGeo, pFrondMat, palmCoords.length * 2);
    palmCoords.forEach(([px, pz, s], i) => {
      dummy.position.set(px, SIDEWALK_HEIGHT, pz);
      dummy.rotation.set(0.06, i * 0.9, 0.05);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      pTrunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px + 0.3, SIDEWALK_HEIGHT + 7.1 * s, pz + 0.25);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      pFrondInst.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(px + 0.3, SIDEWALK_HEIGHT + 7.75 * s, pz + 0.25);
      dummy.rotation.set(0, i * 0.7 + 0.45, 0);
      dummy.scale.set(s * 0.72, s * 0.9, s * 0.72);
      dummy.updateMatrix();
      pFrondInst.setMatrixAt(i * 2 + 1, dummy.matrix);
    });
    pTrunkInst.instanceMatrix.needsUpdate = true;
    pFrondInst.instanceMatrix.needsUpdate = true;
    pTrunkInst.computeBoundingSphere();
    pFrondInst.computeBoundingSphere();
    ch.detailGroup.add(pTrunkInst, pFrondInst);

    const pwLamps: Array<{ x: number; z: number; rotY: number }> = [];
    for (const lx of [-76, -42, -14, 14, 48, 78]) {
      pwLamps.push({ x: lx, z: 180.5, rotY: Math.PI / 2 });
      pwLamps.push({ x: lx, z: 218, rotY: -Math.PI / 2 });
    }
    addStreetlightBatch(ch.detailGroup, pwLamps);
  }

  // =========================================================
  // 5. FLOATING DISCOVERY MARKERS FOR 6 HIDDEN LOCATIONS
  // =========================================================
  const secretMarkers: Array<{ id: string; group: THREE.Group; crystal: THREE.Mesh; ring: THREE.Mesh }> = [];
  const crystalGeo = trackGeo(new THREE.OctahedronGeometry(0.55, 0));
  const ringGeo = trackGeo(new THREE.RingGeometry(0.9, 1.2, 20));
  ringGeo.rotateX(-Math.PI / 2);
  const secretMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: new THREE.Color(0x14b8a6),
      emissiveIntensity: 1.5,
      roughness: 0.15,
      metalness: 0.4,
    })
  );
  const secretRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  for (const loc of HIDDEN_LOCATIONS) {
    const sg = new THREE.Group();
    sg.userData.noBatch = true;
    sg.position.set(loc.x, SIDEWALK_HEIGHT, loc.z);
    const crystal = new THREE.Mesh(crystalGeo, secretMat);
    crystal.position.y = 1.65;
    const ring = new THREE.Mesh(ringGeo, secretRingMat);
    ring.position.y = 0.08;
    sg.add(crystal, ring);
    group.add(sg);
    secretMarkers.push({ id: loc.id, group: sg, crystal, ring });
  }

  // =========================================================
  // 6. SUBTLE GROUND DOORWAY GLOW RINGS FOR ALL 8 ENTERABLE INTERIORS
  // =========================================================
  const doorMatGeo = trackGeo(new THREE.RingGeometry(0.58, 0.92, 18));
  doorMatGeo.rotateX(-Math.PI / 2);
  for (const door of INTERIOR_DOORS) {
    const dm = new THREE.Mesh(
      doorMatGeo,
      trackMat(
        new THREE.MeshBasicMaterial({
          color: door.accentColor,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    dm.position.set(door.entryPos.x, SIDEWALK_HEIGHT + 0.06, door.entryPos.z);
    group.add(dm);
  }

  // Note: 3D Interiors are now lazily constructed ON DEMAND and fully disposed on exit
  // inside `src/game/world/InteriorManager.ts` (zero idle interior GPU memory while outdoors!).
  // =========================================================
  // 4B. EXPANDED NAIROBI-INSPIRED OUTER DISTRICTS & EXPRESSWAY
  // =========================================================
  const nairobiExp = buildNairobiExpansion(
    textures,
    collisions,
    maxAnisotropy,
    enableShadows,
    archMats,
    asphaltMat,
    sidewalkMat,
    plazaMat,
    grassMat,
    curbMat,
    concreteMat,
    terracottaMat,
    yellowLineMat,
    steelMat,
    darkMetalMat,
    warmGlowMat,
    entrances
  );
  group.add(nairobiExp.group);
  chunks.push(...nairobiExp.chunks);
  nightEmissiveMaterials.push(...nairobiExp.nightEmissiveMaterials);
  wetSurfaces.push(...nairobiExp.wetSurfaces);
  streetlightPositions.push(...nairobiExp.streetlightPositions);
  disposables.push(...nairobiExp.disposables);
  minimapBuildings.push(...nairobiExp.minimapBuildings);

  // =========================================================
  // 4C. EXPANDED 10-DISTRICT STREET NETWORK, MARKINGS & SIGNAGE
  // =========================================================
  const streetNetwork = buildStreetNetwork(textures, maxAnisotropy, enableShadows, collisions);
  group.add(streetNetwork.group);
  nightEmissiveMaterials.push(...streetNetwork.nightEmissiveMaterials);
  wetSurfaces.push(...streetNetwork.wetSurfaces);
  streetlightPositions.push(...streetNetwork.streetlightPositions);
  disposables.push(...streetNetwork.disposables);

  // =========================================================
  // 4D. METROPOLITAN DENSITY INFILL & SKYLINE LOD 2.0
  // =========================================================
  const metropolitanInfill = buildMetropolitanInfill(
    textures,
    collisions,
    archMats,
    nightEmissiveMaterials,
    disposables,
    enableShadows
  );
  group.add(metropolitanInfill.group);
  minimapBuildings.push(...metropolitanInfill.minimapBuildings);

  // =========================================================
  // STREAMING 2.0, GEOMETRY BATCHING & GATED WATER/ANIMATION
  // =========================================================
  const streaming = new WorldStreamingManager();

  for (let i = 0; i < chunks.length; i++) {
    const ch = chunks[i];
    batchStaticGroup(ch.coreGroup, { cellSize: 84, disposables });
    batchStaticGroup(ch.detailGroup, { cellSize: 84, disposables });
    streaming.registerDistrictGroups(ch.id, {
      coreGroup: ch.coreGroup,
      detailGroup: ch.detailGroup,
    });
  }

  for (let i = 0; i < streetNetwork.chunks.length; i++) {
    const sc = streetNetwork.chunks[i];
    streaming.registerDistrictGroups(sc.districtId, {
      coreGroup: sc.coreGroup,
      detailGroup: sc.detailGroup,
    });
  }

  metropolitanInfill.districtGroups.forEach((dg, districtId) => {
    const lodG = metropolitanInfill.skylineLodGroups.get(districtId);
    streaming.registerDistrictGroups(districtId, {
      coreGroup: dg,
      skylineLodGroup: lodG,
    });
  });

  let lastSummary: StreamingSectorSummary = streaming.update(0, 18, 0, 'medium', 1.0, 0);
  const streamedBuffer: DistrictId[] = [...lastSummary.loadedDistricts];

  const updateStreaming = (
    focusX: number,
    focusZ: number,
    quality: GraphicsQuality,
    dt = 0.016,
    viewDistanceScale = 1.0,
    focusY = 0
  ): DistrictId[] => {
    lastSummary = streaming.update(focusX, focusZ, dt, quality, viewDistanceScale, focusY);
    const coastalActive = streaming.isDistrictLoaded('coastal');
    if (oceanMesh) oceanMesh.visible = coastalActive || focusY > 18;
    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      ch.coreLoaded = ch.coreGroup.visible;
      ch.detailLoaded = ch.detailGroup.visible;
    }
    for (let i = 0; i < streetNetwork.chunks.length; i++) {
      const sc = streetNetwork.chunks[i];
      sc.coreLoaded = sc.coreGroup.visible;
      sc.detailLoaded = sc.detailGroup.visible;
    }
    streamedBuffer.length = 0;
    for (let i = 0; i < lastSummary.loadedDistricts.length; i++) {
      streamedBuffer.push(lastSummary.loadedDistricts[i]);
    }
    return streamedBuffer;
  };

  let lastWaveUpdate = -1;
  const updateWater = (elapsedSec: number) => {
    if (streaming.isDistrictLoaded('upper_hill')) {
      nairobiExp.updateAnimation(elapsedSec);
    }
    if (!streaming.isDistrictLoaded('coastal')) {
      return;
    }
    // Scroll procedural water wave normal/bump smoothly for sparkling sun glints
    textures.waterBump.offset.set(elapsedSec * 0.028, elapsedSec * 0.019);
    if (foamMat && foamMesh) {
      const surf = Math.sin(elapsedSec * 1.45);
      foamMat.opacity = 0.42 + (surf * 0.5 + 0.5) * 0.24;
      foamMesh.position.z = 240 + surf * 0.55;
    }
    // Gentle bob on traditional dhows only when Pwani Bay is active
    for (const boat of dhowBoats) {
      boat.group.position.y = boat.baseY + Math.sin(elapsedSec * 1.35 + boat.phase) * 0.16;
      boat.group.rotation.z = Math.sin(elapsedSec * 1.1 + boat.phase) * 0.045;
      boat.group.rotation.x = Math.cos(elapsedSec * 0.9 + boat.phase) * 0.025;
    }
    // Throttle vertex wave update to ~15Hz for Android smoothness
    if (elapsedSec - lastWaveUpdate < 0.065) return;
    lastWaveUpdate = elapsedSec;
    const pos = oceanMesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const wave =
        Math.sin(x * 0.045 + elapsedSec * 1.4) * 0.18 +
        Math.cos(z * 0.06 - elapsedSec * 1.15) * 0.14;
      pos.setY(i, oceanBaseY[i] + wave);
    }
    pos.needsUpdate = true;
  };

  const updateSecretMarkers = (elapsedSec: number, discoveredIds: readonly string[]) => {
    for (let i = 0; i < secretMarkers.length; i++) {
      const m = secretMarkers[i];
      const found = discoveredIds.includes(m.id);
      m.group.visible = !found;
      if (!found) {
        m.crystal.rotation.y = elapsedSec * 1.6 + i;
        m.crystal.position.y = 1.6 + Math.sin(elapsedSec * 2.4 + i) * 0.22;
        const pulse = 0.92 + Math.sin(elapsedSec * 3 + i) * 0.14;
        m.ring.scale.set(pulse, pulse, 1);
      }
    }
  };

  // Kept as a no-op hook for backwards compatibility; InteriorManager owns lazy loading & disposal.
  const setActiveInterior = (_id: InteriorDoorInfo['id'] | null) => {
    void _id;
  };

  return {
    group,
    chunks,
    nightEmissiveMaterials,
    wetSurfaces,
    streetlightPositions,
    disposables,
    minimapBuildings,
    updateStreaming,
    updateWater,
    updateSecretMarkers,
    setActiveInterior,
    applyStreetQuality: streetNetwork.applyQuality,
    streaming,
    getSectorSummary: () => lastSummary,
    infillStats: {
      totalAdded: metropolitanInfill.totalAdded,
      addedByDistrict: metropolitanInfill.addedByDistrict,
    },
  };
}
