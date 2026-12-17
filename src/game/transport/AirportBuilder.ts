import * as THREE from 'three';
import { CollisionSystem } from '../physics/CollisionSystem';
import type { GraphicsQuality } from '../types';
import { batchStaticGroup } from '../world/GeometryBatchHelper';
import {
  type AnimatedEntranceRegistry,
  buildAnimatedEntranceAssembly,
  createArchMaterials,
} from '../world/ArchitecturalFacadeHelper';
import { createSignTexture } from '../world/ProceduralTextures';
import { AIRPORTS, HELIPADS } from './TransportCatalog';

export interface AirportBuildResult {
  group: THREE.Group;
  detailGroup: THREE.Group;
  minimapBuildings: Array<{ x: number; z: number; w: number; d: number; color: string }>;
  update: (dt: number, nightFactor: number, focusPos: { x: number; z: number }) => void;
  applyQuality: (quality: GraphicsQuality) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();

function makeRunwayNumberTexture(num: string, anisotropy: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = '#f1f5f9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 170px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.fillText(num, 128, 134);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

function safeSignTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  textColor: string,
  accentColor: string,
  anisotropy: number
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  return createSignTexture(title, subtitle, bgColor, textColor, accentColor, anisotropy);
}

/**
 * Builds Mji Mkuu International Airport (MKIA, NW quadrant),
 * Pwani Regional Airstrip (PWN, SE quadrant), and all 4 marked ground helipads.
 * Uses shared materials, InstancedMesh light/marking/car/cargo batches, and a
 * toggleable detailGroup for high mobile FPS on Helio G99 / Mali-G57 hardware.
 */
export function buildAirportFacilities(
  collisions: CollisionSystem,
  maxAnisotropy: number,
  enableShadows: boolean,
  entrances?: AnimatedEntranceRegistry
): AirportBuildResult {
  const group = new THREE.Group();
  group.name = 'AirportAndAviationFacilities';
  const detailGroup = new THREE.Group();
  detailGroup.name = 'AirportDetailProps';
  group.add(detailGroup);

  const minimapBuildings: Array<{ x: number; z: number; w: number; d: number; color: string }> = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture | null>(t: T): T => {
    if (t) disposables.push(t);
    return t;
  };

  const aniso = Math.min(4, Math.max(1, maxAnisotropy));

  // Shared PBR Materials
  const asphaltDarkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#242931', roughness: 0.92, metalness: 0.04 })
  );
  const apronMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#3b424d', roughness: 0.88, metalness: 0.04 })
  );
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#b7b3a9', roughness: 0.84, metalness: 0.05 })
  );
  const concreteWarmMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#dfd9cc', roughness: 0.78, metalness: 0.04 })
  );
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#2b3038', roughness: 0.9, metalness: 0.04 })
  );
  const whitePaintMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.65, metalness: 0.02 })
  );
  const yellowPaintMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.58, metalness: 0.05 })
  );
  const goldTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#e59a24', roughness: 0.34, metalness: 0.62 })
  );
  const steelDarkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#273240', roughness: 0.44, metalness: 0.62 })
  );
  const steelLightMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.4, metalness: 0.55 })
  );
  const hangarRoofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.52, metalness: 0.45 })
  );
  const glassCurtainMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#6ec4e8',
      roughness: 0.14,
      metalness: 0.12,
      transmission: 0,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    })
  );
  const glassTowerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2c6e8f',
      roughness: 0.12,
      metalness: 0.35,
      transparent: true,
      opacity: 0.62,
    })
  );
  const floorTerrazzoMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#e6e0d2', roughness: 0.48, metalness: 0.06 })
  );
  const terminalGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#fbbf24',
      emissiveIntensity: 0.55,
      roughness: 0.3,
    })
  );
  const screenGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0f172a',
      emissive: '#38bdf8',
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  const woodTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#7c4a26', roughness: 0.72, metalness: 0.04 })
  );
  const turfShoulderMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#45613a', roughness: 0.95, metalness: 0.0 })
  );
  const sandShoulderMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#a89f7c', roughness: 0.94, metalness: 0.0 })
  );
  const rwyLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#fef9c3',
      emissiveIntensity: 0.85,
      roughness: 0.2,
    })
  );
  const taxiLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      emissive: '#3b82f6',
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  const greenThreshMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#4ade80',
      emissive: '#22c55e',
      emissiveIntensity: 1.1,
      roughness: 0.2,
    })
  );
  const beaconRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#dc2626',
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );
  const helipadLampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 0.9,
      roughness: 0.25,
    })
  );
  const darkVoidMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#11161d', roughness: 0.95, metalness: 0.05 })
  );
  const redAccentMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.5, metalness: 0.15 })
  );
  const orangeClothMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.78, metalness: 0.02 })
  );
  const emeraldSeatMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.72, metalness: 0.08 })
  );
  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#2c6b3f', roughness: 0.85, metalness: 0.0 })
  );

  // Collectors for instanced lighting & markings
  const rwyLightPositions: Array<{ x: number; y: number; z: number }> = [];
  const taxiLightPositions: Array<{ x: number; y: number; z: number }> = [];
  const threshLightPositions: Array<{ x: number; y: number; z: number }> = [];
  const helipadLampPositions: Array<{ x: number; y: number; z: number }> = [];
  const whiteStripes: Array<{ x: number; y: number; z: number; sx: number; sz: number }> = [];
  const yellowStripes: Array<{ x: number; y: number; z: number; sx: number; sz: number }> = [];

  const windsocks: THREE.Group[] = [];

  const addWindsock = (x: number, z: number) => {
    const pole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 5.4, 8)),
      steelLightMat
    );
    pole.position.set(x, 2.7, z);
    group.add(pole);

    const pivot = new THREE.Group();
    pivot.position.set(x, 5.25, z);
    for (let s = 0; s < 4; s++) {
      const r0 = 0.42 - s * 0.065;
      const r1 = 0.42 - (s + 1) * 0.065;
      const seg = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(r1, r0, 0.62, 10, 1, true)),
        s % 2 === 0 ? orangeClothMat : whitePaintMat
      );
      seg.rotation.z = -Math.PI / 2;
      seg.position.set(0.38 + s * 0.6, 0, 0);
      pivot.add(seg);
    }
    pivot.userData.noBatch = true;
    group.add(pivot);
    windsocks.push(pivot);
  };

  const addSignBoard = (
    parent: THREE.Object3D,
    title: string,
    subtitle: string,
    bg: string,
    fg: string,
    accent: string,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    rotY = 0
  ) => {
    const tex = trackTex(safeSignTexture(title, subtitle, bg, fg, accent, aniso));
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: tex ? '#ffffff' : bg,
        map: tex ?? undefined,
        emissive: accent,
        emissiveIntensity: 0.14,
        roughness: 0.42,
        metalness: 0.1,
      })
    );
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, 0.22)), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    parent.add(mesh);
  };

  // =========================================================================
  // 1. MJI MKUU INTERNATIONAL AIRPORT (MKIA · NW QUADRANT)
  // =========================================================================
  const mkia = AIRPORTS[0];

  // Flat grass shoulder pad extending across the full MKIA plateau
  const mkiaShoulder = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(294, 0.06, 152)),
    turfShoulderMat
  );
  mkiaShoulder.position.set(-274, -0.01, -208);
  mkiaShoulder.receiveShadow = enableShadows;
  group.add(mkiaShoulder);

  // Main concrete/asphalt apron (gates, hangars, cargo, taxiway shoulder)
  const mkiaApron = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(176, 0.06, 86)),
    apronMat
  );
  mkiaApron.position.set(-216, 0.015, -191);
  mkiaApron.receiveShadow = enableShadows;
  group.add(mkiaApron);

  // Connector road North from Westgate Ave (x = -188, z: -168..-112)
  const connRoadN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12, 0.06, 56)), roadMat);
  connRoadN.position.set(-188, 0.02, -140);
  connRoadN.receiveShadow = enableShadows;
  group.add(connRoadN);
  for (let z = -164; z <= -116; z += 8) {
    yellowStripes.push({ x: -188, y: 0.055, z, sx: 0.22, sz: 3.6 });
  }

  // Connector road West from Karen-Ridge Crescent (z = -188, x: -170..-112)
  const connRoadW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(58, 0.06, 12)), roadMat);
  connRoadW.position.set(-141, 0.02, -188);
  connRoadW.receiveShadow = enableShadows;
  group.add(connRoadW);
  for (let x = -164; x <= -118; x += 8) {
    yellowStripes.push({ x, y: 0.055, z: -188, sx: 3.6, sz: 0.22 });
  }

  // Terminal curbside drop-off lane (z = -164, x: -252..-164)
  const curbRoad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(88, 0.06, 9.5)), roadMat);
  curbRoad.position.set(-208, 0.025, -164);
  curbRoad.receiveShadow = enableShadows;
  group.add(curbRoad);
  yellowStripes.push({ x: -208, y: 0.06, z: -168.4, sx: 74, sz: 0.35 });

  // Runway 09/27 (260m x 22m at (-270, -254))
  const rwyX = mkia.runwayCenter.x;
  const rwyZ = mkia.runwayCenter.z;
  const rwyL = mkia.runwayLength;
  const rwyW = mkia.runwayWidth;
  const mkiaRwy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(rwyL, 0.08, rwyW)),
    asphaltDarkMat
  );
  mkiaRwy.position.set(rwyX, 0.025, rwyZ);
  mkiaRwy.receiveShadow = enableShadows;
  group.add(mkiaRwy);

  // Runway shoulder borders
  whiteStripes.push({ x: rwyX, y: 0.072, z: rwyZ - rwyW * 0.5 + 0.7, sx: rwyL - 2, sz: 0.5 });
  whiteStripes.push({ x: rwyX, y: 0.072, z: rwyZ + rwyW * 0.5 - 0.7, sx: rwyL - 2, sz: 0.5 });

  // Dashed runway centerline
  for (let x = rwyX - rwyL * 0.5 + 30; x <= rwyX + rwyL * 0.5 - 30; x += 14) {
    whiteStripes.push({ x, y: 0.072, z: rwyZ, sx: 7.5, sz: 0.55 });
  }

  // Piano-key threshold markings on West (09) & East (27) ends
  for (const dir of [-1, 1]) {
    const endX = rwyX + dir * (rwyL * 0.5 - 7.5);
    for (let k = -4; k <= 4; k++) {
      if (k === 0) continue;
      whiteStripes.push({ x: endX, y: 0.072, z: rwyZ + k * 2.05, sx: 10.5, sz: 0.95 });
    }
    // Aiming point blocks
    const aimX = rwyX + dir * (rwyL * 0.5 - 38);
    whiteStripes.push({ x: aimX, y: 0.072, z: rwyZ - 5.2, sx: 14, sz: 2.2 });
    whiteStripes.push({ x: aimX, y: 0.072, z: rwyZ + 5.2, sx: 14, sz: 2.2 });

    // Threshold green edge lamps
    const lampX = rwyX + dir * (rwyL * 0.5 - 0.4);
    for (let z = rwyZ - rwyW * 0.5 + 2; z <= rwyZ + rwyW * 0.5 - 2; z += 3.6) {
      threshLightPositions.push({ x: lampX, y: 0.24, z });
    }
  }

  // Runway designator numbers ("09" west, "27" east)
  const addRunwayNumber = (num: string, x: number, z: number, rotZ: number) => {
    const tex = trackTex(makeRunwayNumberTexture(num, aniso));
    if (!tex) return;
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        roughness: 0.72,
        depthWrite: false,
      })
    );
    const plane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.5, 9.5)), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.rotation.z = rotZ;
    plane.position.set(x, 0.08, z);
    group.add(plane);
  };
  addRunwayNumber('09', rwyX - rwyL * 0.5 + 20, rwyZ, -Math.PI / 2);
  addRunwayNumber('27', rwyX + rwyL * 0.5 - 20, rwyZ, Math.PI / 2);

  // Runway edge light posts along north & south shoulders
  for (let x = rwyX - rwyL * 0.5 + 6; x <= rwyX + rwyL * 0.5 - 6; x += 18) {
    rwyLightPositions.push({ x, y: 0.26, z: rwyZ - rwyW * 0.5 - 0.8 });
    rwyLightPositions.push({ x, y: 0.26, z: rwyZ + rwyW * 0.5 + 0.8 });
  }

  // Parallel Taxiway Alpha (z = -228, x: -392..-148)
  const twyZ = -228;
  const twyL = 248;
  const mkiaTaxiway = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(twyL, 0.06, 11)),
    asphaltDarkMat
  );
  mkiaTaxiway.position.set(rwyX, 0.02, twyZ);
  mkiaTaxiway.receiveShadow = enableShadows;
  group.add(mkiaTaxiway);
  yellowStripes.push({ x: rwyX, y: 0.06, z: twyZ, sx: twyL - 6, sz: 0.36 });

  // 3 exit taxiways connecting Taxiway Alpha to Runway 09/27
  for (const ex of [-382, -270, -158]) {
    const link = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11, 0.06, 22)), asphaltDarkMat);
    link.position.set(ex, 0.02, -241);
    link.receiveShadow = enableShadows;
    group.add(link);
    yellowStripes.push({ x: ex, y: 0.06, z: -239, sx: 0.36, sz: 18 });
  }
  for (let x = rwyX - twyL * 0.5 + 10; x <= rwyX + twyL * 0.5 - 10; x += 22) {
    taxiLightPositions.push({ x, y: 0.22, z: twyZ - 5.9 });
    taxiLightPositions.push({ x, y: 0.22, z: twyZ + 5.9 });
  }

  // 4 painted yellow aircraft stand boxes (Gates A3, A1, A2, A4)
  for (const gx of [-254, -224, -186]) {
    yellowStripes.push({ x: gx, y: 0.055, z: -214, sx: 0.32, sz: 18 });
    yellowStripes.push({ x: gx, y: 0.055, z: -206, sx: 6.5, sz: 0.32 });
    yellowStripes.push({ x: gx - 11.5, y: 0.055, z: -212, sx: 0.24, sz: 16 });
    yellowStripes.push({ x: gx + 11.5, y: 0.055, z: -212, sx: 0.24, sz: 16 });
  }

  // --- MAIN PASSENGER TERMINAL (-206, -182) ---
  const termX = mkia.terminalPos.x;
  const termZ = mkia.terminalPos.z;
  const termW = 74;
  const termD = 19;
  const termH = 10.6;
  const termGroup = new THREE.Group();
  termGroup.position.set(termX, 0, termZ);
  group.add(termGroup);

  // Raised terrazzo interior concourse floor
  const termFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(termW, 0.36, termD)),
    floorTerrazzoMat
  );
  termFloor.position.set(0, 0.18, 0);
  termFloor.receiveShadow = enableShadows;
  termGroup.add(termFloor);

  // Solid side wings (East & West cores)
  const wingGeo = trackGeo(new THREE.BoxGeometry(7.5, termH, termD));
  const westWing = new THREE.Mesh(wingGeo, concreteWarmMat);
  westWing.position.set(-termW * 0.5 + 3.75, termH * 0.5, 0);
  westWing.castShadow = enableShadows;
  westWing.receiveShadow = enableShadows;
  termGroup.add(westWing);
  const eastWing = new THREE.Mesh(wingGeo, concreteWarmMat);
  eastWing.position.set(termW * 0.5 - 3.75, termH * 0.5, 0);
  eastWing.castShadow = enableShadows;
  eastWing.receiveShadow = enableShadows;
  termGroup.add(eastWing);

  // Panoramic transparent glass curtain-walls (South landside & North airside)
  const glassWallGeo = trackGeo(new THREE.BoxGeometry(termW - 15, termH - 1.4, 0.22));
  const southGlass = new THREE.Mesh(glassWallGeo, glassCurtainMat);
  southGlass.position.set(0, termH * 0.5 + 0.1, termD * 0.5 - 0.18);
  termGroup.add(southGlass);
  const northGlass = new THREE.Mesh(glassWallGeo, glassCurtainMat);
  northGlass.position.set(0, termH * 0.5 + 0.1, -termD * 0.5 + 0.18);
  termGroup.add(northGlass);

  // Structural steel vertical mullions framing the panoramic glass
  const mullionGeo = trackGeo(new THREE.BoxGeometry(0.45, termH, 0.55));
  for (let mx = -28; mx <= 28; mx += 7) {
    const ms = new THREE.Mesh(mullionGeo, steelDarkMat);
    ms.position.set(mx, termH * 0.5, termD * 0.5 - 0.12);
    termGroup.add(ms);
    const mn = new THREE.Mesh(mullionGeo, steelDarkMat);
    mn.position.set(mx, termH * 0.5, -termD * 0.5 + 0.12);
    termGroup.add(mn);
  }

  // Sweeping cantilevered gold-trimmed roof slab + arched wing ribs
  const roofMain = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(termW + 8, 1.15, termD + 9)),
    steelLightMat
  );
  roofMain.position.set(0, termH + 0.55, 0);
  roofMain.castShadow = enableShadows;
  roofMain.receiveShadow = enableShadows;
  termGroup.add(roofMain);

  const roofCrown = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(termW + 8.6, 0.48, termD + 9.6)),
    goldTrimMat
  );
  roofCrown.position.set(0, termH + 0.18, 0);
  termGroup.add(roofCrown);

  // Subtle curved African-inspired roof sail crest
  const sailRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(termW - 8, 0.65, 11)),
    concreteWarmMat
  );
  sailRoof.position.set(0, termH + 2.05, -0.5);
  sailRoof.castShadow = enableShadows;
  termGroup.add(sailRoof);

  // Warm interior ceiling glow strip (illuminates terminal interior beautifully at dusk/night)
  const ceilGlow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(termW - 18, 0.2, 6.5)),
    terminalGlowMat
  );
  ceilGlow.position.set(0, termH - 0.15, 0);
  termGroup.add(ceilGlow);

  if (entrances) {
    const apArch = createArchMaterials(aniso);
    disposables.push(...apArch.disposables);
    const termPortal = buildAnimatedEntranceAssembly({
      id: 'mkia_terminal',
      style: 'sliding_glass',
      width: 4.8,
      height: 3.3,
      accentColor: '#0ea5e9',
      worldX: termX,
      worldZ: termZ + termD * 0.5 + 1.7,
      mats: apArch,
      trackGeo,
      trackMat,
      registry: entrances,
    });
    termPortal.position.set(0, 0.36, termD * 0.5);
    termGroup.add(termPortal);
  }

  // Exterior shaded drop-off canopy columns (south landside entrance)
  const entryCanopy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(44, 0.4, 5.2)),
    steelDarkMat
  );
  entryCanopy.position.set(0, 4.4, termD * 0.5 + 2.6);
  termGroup.add(entryCanopy);
  for (const cx of [-20, -10, 0, 10, 20]) {
    const col = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 4.4, 8)),
      goldTrimMat
    );
    col.position.set(cx, 2.2, termD * 0.5 + 4.8);
    termGroup.add(col);
  }

  // Visible Terminal Interior Furnishings (inside detailGroup for low-end LOD)
  const termInterior = new THREE.Group();
  termInterior.position.set(termX, 0.36, termZ);
  detailGroup.add(termInterior);

  // 6 Check-in counters + overhead flight status screens
  const counterGeo = trackGeo(new THREE.BoxGeometry(3.4, 1.15, 1.4));
  const fidsGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.9, 0.12));
  for (let i = 0; i < 6; i++) {
    const cx = -21 + i * 5.4;
    const counter = new THREE.Mesh(counterGeo, woodTrimMat);
    counter.position.set(cx, 0.58, 2.8);
    termInterior.add(counter);
    const deskTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.5, 0.12, 1.5)),
      concreteWarmMat
    );
    deskTop.position.set(cx, 1.18, 2.8);
    termInterior.add(deskTop);
    const fids = new THREE.Mesh(fidsGeo, screenGlowMat);
    fids.position.set(cx, 3.0, 2.3);
    termInterior.add(fids);
  }

  // 4 Security scanner portal arches
  const archTopGeo = trackGeo(new THREE.BoxGeometry(1.7, 0.28, 0.8));
  const archLegGeo = trackGeo(new THREE.BoxGeometry(0.24, 2.35, 0.8));
  for (let i = 0; i < 4; i++) {
    const sx = 12 + i * 3.8;
    const legL = new THREE.Mesh(archLegGeo, steelLightMat);
    legL.position.set(sx - 0.72, 1.17, 1.2);
    const legR = new THREE.Mesh(archLegGeo, steelLightMat);
    legR.position.set(sx + 0.72, 1.17, 1.2);
    const top = new THREE.Mesh(archTopGeo, steelDarkMat);
    top.position.set(sx, 2.42, 1.2);
    termInterior.add(legL, legR, top);
  }

  // Boarding gate waiting seat rows (airside half)
  const seatRowGeo = trackGeo(new THREE.BoxGeometry(5.6, 0.65, 0.85));
  for (const gx of [-22, -12, -2, 8, 18]) {
    const row = new THREE.Mesh(seatRowGeo, emeraldSeatMat);
    row.position.set(gx, 0.38, -4.6);
    termInterior.add(row);
  }

  // Baggage claim carousel loop (west arrivals wing)
  const carousel = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(2.4, 0.45, 6, 18)),
    steelDarkMat
  );
  carousel.rotation.x = Math.PI / 2;
  carousel.position.set(-22, 0.55, -1.5);
  termInterior.add(carousel);

  // Interior palm planters
  for (const px of [-26, 0, 26]) {
    const pot = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.65, 0.5, 0.85, 8)),
      goldTrimMat
    );
    pot.position.set(px, 0.42, 6.2);
    const crown = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.4, 2.2, 7)), foliageMat);
    crown.position.set(px, 2.0, 6.2);
    termInterior.add(pot, crown);
  }

  // Terminal signage boards (landside + airside)
  addSignBoard(
    termGroup,
    "MJI MKUU INT'L AIRPORT",
    'DEPARTURES · ARRIVALS · IATA: MJM',
    '#0f172a',
    '#f8fafc',
    '#e59a24',
    24,
    3.6,
    0,
    termH + 1.9,
    termD * 0.5 + 4.45,
    0
  );
  addSignBoard(
    termGroup,
    'TERMINAL 1 · GATES A1 – A4',
    'KARIBU MJI MKUU · SAFARIWINGS HUB',
    '#0f172a',
    '#f8fafc',
    '#38bdf8',
    20,
    3.0,
    0,
    termH + 1.8,
    -(termD * 0.5 + 4.45),
    Math.PI
  );

  // Register terminal collider (solid box avoiding drop-off curb & jetway gates)
  collisions.addBox('mkia_terminal', termX, termZ, termW - 1, termD - 0.5, termH + 2, 'building');
  minimapBuildings.push({ x: termX, z: termZ, w: termW, d: termD, color: '#38bdf8' });

  // --- 2 PASSENGER JETWAY BRIDGES (Gate A1: -224, Gate A2: -186) ---
  for (const [idx, jx] of ([-224, -186] as const).entries()) {
    const bridge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.6, 2.7, 9.2)),
      concreteWarmMat
    );
    bridge.position.set(jx + 4.2, 4.1, -196.2);
    bridge.castShadow = enableShadows;
    group.add(bridge);

    const glassBand = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.72, 1.05, 8.2)),
      glassCurtainMat
    );
    glassBand.position.set(jx + 4.2, 4.35, -196.2);
    group.add(glassBand);

    // Support pylon column at north end of jetway
    const pylon = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.45, 0.58, 3.8, 8)),
      steelDarkMat
    );
    pylon.position.set(jx + 4.2, 1.9, -199.8);
    group.add(pylon);

    addSignBoard(
      group,
      `GATE A${idx + 1}`,
      idx === 0 ? 'SAFARIWINGS E-190' : 'KILIMANJARO DASH-8',
      '#0f2940',
      '#f8fafc',
      '#38bdf8',
      4.4,
      1.3,
      jx,
      6.4,
      -191.9,
      Math.PI
    );
  }

  // --- 34m ATC CONTROL TOWER (-262, -196) ---
  const atcX = -262;
  const atcZ = -196;
  const atcGroup = new THREE.Group();
  atcGroup.position.set(atcX, 0, atcZ);
  group.add(atcGroup);

  const atcBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(10.2, 4.5, 10.2)),
    concreteWarmMat
  );
  atcBase.position.y = 2.25;
  atcBase.castShadow = enableShadows;
  atcBase.receiveShadow = enableShadows;
  atcGroup.add(atcBase);

  const atcShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(2.6, 3.7, 21.5, 8)),
    concreteMat
  );
  atcShaft.position.y = 14.8;
  atcShaft.castShadow = enableShadows;
  atcGroup.add(atcShaft);

  // Decorative gold rings on shaft
  for (const ry of [9.5, 16.5, 23.8]) {
    const ring = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(3.2, 3.2, 0.45, 8)),
      goldTrimMat
    );
    ring.position.y = ry;
    atcGroup.add(ring);
  }

  const atcCollar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(5.6, 3.0, 2.6, 8)),
    steelDarkMat
  );
  atcCollar.position.y = 26.2;
  atcGroup.add(atcCollar);

  const atcCabGlass = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(6.3, 5.4, 3.4, 8)),
    glassTowerMat
  );
  atcCabGlass.position.y = 29.1;
  atcGroup.add(atcCabGlass);

  // Warm illuminated interior ATC radar desk core
  const atcCore = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(2.4, 2.4, 2.2, 8)),
    terminalGlowMat
  );
  atcCore.position.y = 28.6;
  atcGroup.add(atcCore);

  const atcRoof = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(5.8, 6.8, 1.3, 8)),
    steelLightMat
  );
  atcRoof.position.y = 31.35;
  atcRoof.castShadow = enableShadows;
  atcGroup.add(atcRoof);

  // Spinning rooftop ATC radar assembly
  const atcRadar = new THREE.Group();
  atcRadar.userData.noBatch = true;
  atcRadar.position.y = 32.8;
  const radarMast = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 1.4, 8)),
    steelDarkMat
  );
  const radarBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.2, 0.9, 0.32)),
    whitePaintMat
  );
  radarBar.position.y = 0.72;
  const radarStripe = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.26, 0.22, 0.36)),
    redAccentMat
  );
  radarStripe.position.y = 0.72;
  atcRadar.add(radarMast, radarBar, radarStripe);
  atcGroup.add(atcRadar);

  const atcBeacon = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.34, 8, 8)),
    beaconRedMat
  );
  atcBeacon.position.set(0, 34.45, 0);
  atcGroup.add(atcBeacon);

  collisions.addBox('mkia_atc_tower', atcX, atcZ, 10.2, 10.2, 34, 'building');
  minimapBuildings.push({ x: atcX, z: atcZ, w: 11, d: 11, color: '#f3b444' });

  // --- TWIN MAINTENANCE HANGARS (-148, -204) ---
  const hngX = -148;
  const hngZ = -204;
  const hngGroup = new THREE.Group();
  hngGroup.position.set(hngX, 0, hngZ);
  group.add(hngGroup);

  const hngBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(22, 7.6, 17)),
    concreteWarmMat
  );
  hngBody.position.y = 3.8;
  hngBody.castShadow = enableShadows;
  hngBody.receiveShadow = enableShadows;
  hngGroup.add(hngBody);

  // Open hangar bay facade facing North toward Runway 09/27
  const hngDoorVoid = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(17.5, 6.2, 0.3)),
    darkVoidMat
  );
  hngDoorVoid.position.set(0, 3.1, -8.52);
  hngGroup.add(hngDoorVoid);

  const hngWorkGlow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(14, 0.45, 0.2)),
    terminalGlowMat
  );
  hngWorkGlow.position.set(0, 5.8, -8.6);
  hngGroup.add(hngWorkGlow);

  // Arched corrugated twin barrel roof
  const archGeo = trackGeo(
    new THREE.CylinderGeometry(8.6, 8.6, 22.4, 14, 1, false, 0, Math.PI)
  );
  const archRoof = new THREE.Mesh(archGeo, hangarRoofMat);
  archRoof.rotation.z = Math.PI / 2;
  archRoof.scale.set(0.36, 1, 1);
  archRoof.position.set(0, 7.6, 0);
  archRoof.castShadow = enableShadows;
  hngGroup.add(archRoof);

  addSignBoard(
    hngGroup,
    'MJM TECH HANGAR',
    'AIRCRAFT MAINTENANCE BAY 1–2',
    '#1e293b',
    '#f8fafc',
    '#fb923c',
    12,
    1.9,
    0,
    8.2,
    -8.7,
    Math.PI
  );

  collisions.addBox('mkia_hangar', hngX, hngZ, 22, 17, 11, 'building');
  minimapBuildings.push({ x: hngX, z: hngZ, w: 22, d: 17, color: '#64748b' });

  // --- CARGO & FUEL DEPOT (-272, -166) ---
  const cargoX = -272;
  const cargoZ = -166;
  const cargoMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(24, 6.8, 13)),
    concreteMat
  );
  cargoMesh.position.set(cargoX, 3.4, cargoZ);
  cargoMesh.castShadow = enableShadows;
  cargoMesh.receiveShadow = enableShadows;
  group.add(cargoMesh);
  const cargoBand = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(24.3, 0.85, 13.3)),
    steelDarkMat
  );
  cargoBand.position.set(cargoX, 6.2, cargoZ);
  group.add(cargoBand);
  addSignBoard(
    group,
    'MKIA AIR CARGO',
    'FREIGHT & LOGISTICS DEPOT',
    '#142238',
    '#f8fafc',
    '#e59a24',
    12,
    1.8,
    cargoX,
    5.4,
    cargoZ + 6.65,
    0
  );
  collisions.addBox('mkia_cargo', cargoX, cargoZ, 24, 13, 7, 'building');
  minimapBuildings.push({ x: cargoX, z: cargoZ, w: 24, d: 13, color: '#94a3b8' });

  // Twin cylindrical Jet-A1 Fuel Tanks
  const tankGeo = trackGeo(new THREE.CylinderGeometry(2.1, 2.1, 10.5, 12));
  for (const tz of [-178, -183.5]) {
    const tank = new THREE.Mesh(tankGeo, whitePaintMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(-284, 2.35, tz);
    tank.castShadow = enableShadows;
    detailGroup.add(tank);
    const band = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(2.16, 2.16, 1.1, 12)),
      redAccentMat
    );
    band.rotation.z = Math.PI / 2;
    band.position.set(-284, 2.35, tz);
    detailGroup.add(band);
  }
  collisions.addBox('mkia_fuel_tanks', -284, -180.7, 11.2, 10.2, 4.8, 'prop');

  // Instanced ULD aluminum cargo containers near depot
  const cargoSpots = [
    [-268, -177], [-264.5, -177], [-261, -177], [-257.5, -177],
    [-268, -180.5], [-264.5, -180.5], [-261, -180.5], [-273, -177],
  ];
  const uldInst = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(2.6, 1.85, 2.1)),
    steelLightMat,
    cargoSpots.length
  );
  cargoSpots.forEach(([x, z], i) => {
    _dummy.position.set(x, 0.925, z);
    _dummy.rotation.set(0, (i % 3) * 0.04, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    uldInst.setMatrixAt(i, _dummy.matrix);
  });
  uldInst.instanceMatrix.needsUpdate = true;
  detailGroup.add(uldInst);

  // --- PUBLIC PARKING LOT + INSTANCED PARKED CARS (avoiding Airport Station entrance (-196,-149)) ---
  const parkLotWest = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(36, 0.05, 13)),
    asphaltDarkMat
  );
  parkLotWest.position.set(-232, 0.025, -152.5);
  parkLotWest.receiveShadow = enableShadows;
  group.add(parkLotWest);

  const parkedCars: Array<{ x: number; z: number; yaw: number; color: string }> = [
    { x: -246, z: -154.5, yaw: 0, color: '#e2e8f0' },
    { x: -241.5, z: -154.5, yaw: Math.PI, color: '#1e3a5f' },
    { x: -237, z: -154.5, yaw: 0, color: '#b91c1c' },
    { x: -229, z: -154.5, yaw: 0, color: '#334155' },
    { x: -224.5, z: -154.5, yaw: Math.PI, color: '#d97706' },
    { x: -217, z: -154.5, yaw: 0, color: '#0f766e' },
    { x: -244, z: -149.2, yaw: Math.PI, color: '#f8fafc' },
    { x: -235, z: -149.2, yaw: 0, color: '#475569' },
    { x: -226, z: -149.2, yaw: Math.PI, color: '#14532d' },
    { x: -220, z: -149.2, yaw: 0, color: '#eab308' },
  ];
  for (let px = -248; px <= -216; px += 4.2) {
    whiteStripes.push({ x: px, y: 0.056, z: -154.5, sx: 0.14, sz: 4.0 });
  }
  const carBodyInst = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(1.75, 0.72, 3.85)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.36, metalness: 0.42 })),
    parkedCars.length
  );
  const carCabInst = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(1.52, 0.56, 2.05)),
    steelDarkMat,
    parkedCars.length
  );
  const tmpColor = new THREE.Color();
  parkedCars.forEach((car, i) => {
    _dummy.position.set(car.x, 0.52, car.z);
    _dummy.rotation.set(0, car.yaw, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    carBodyInst.setMatrixAt(i, _dummy.matrix);
    carBodyInst.setColorAt(i, tmpColor.set(car.color));
    _dummy.position.set(car.x, 1.1, car.z - (car.yaw === 0 ? 0.12 : -0.12));
    _dummy.updateMatrix();
    carCabInst.setMatrixAt(i, _dummy.matrix);
  });
  carBodyInst.instanceMatrix.needsUpdate = true;
  if (carBodyInst.instanceColor) carBodyInst.instanceColor.needsUpdate = true;
  carCabInst.instanceMatrix.needsUpdate = true;
  detailGroup.add(carBodyInst, carCabInst);

  // Perimeter security fence posts north of Runway 09/27
  const fenceCount = 34;
  const fencePostInst = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(0.16, 2.1, 0.16)),
    steelLightMat,
    fenceCount
  );
  for (let i = 0; i < fenceCount; i++) {
    const fx = -402 + i * 8;
    _dummy.position.set(fx, 1.05, -271);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    fencePostInst.setMatrixAt(i, _dummy.matrix);
  }
  fencePostInst.instanceMatrix.needsUpdate = true;
  detailGroup.add(fencePostInst);

  // MKIA Windsock
  addWindsock(-270, -238.5);

  // Animated Apron Baggage / Shuttle Tug looping smoothly along MKIA apron lane (z = -200.5)
  const tugGroup = new THREE.Group();
  tugGroup.userData.noBatch = true;
  const tugBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.2, 1.15, 1.7)),
    yellowPaintMat
  );
  tugBody.position.y = 0.72;
  const tugCab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.5, 0.85, 1.5)),
    steelDarkMat
  );
  tugCab.position.set(0.4, 1.65, 0);
  const tugBeacon = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.18, 6, 6)),
    helipadLampMat
  );
  tugBeacon.position.set(0.4, 2.22, 0);
  const cart1 = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.3, 0.95, 1.45)),
    steelLightMat
  );
  cart1.position.set(-3.4, 0.68, 0);
  const cart2 = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.3, 0.95, 1.45)),
    concreteWarmMat
  );
  cart2.position.set(-6.2, 0.68, 0);
  tugGroup.add(tugBody, tugCab, tugBeacon, cart1, cart2);
  tugGroup.position.set(-220, 0, -200.5);
  detailGroup.add(tugGroup);

  // =========================================================================
  // 2. PWANI REGIONAL AIRSTRIP (PWN · SE COASTAL QUADRANT)
  // =========================================================================
  const pwn = AIRPORTS[1];
  const pwnX = pwn.runwayCenter.x;
  const pwnZ = pwn.runwayCenter.z;
  const pwnL = pwn.runwayLength;
  const pwnW = pwn.runwayWidth;

  const pwnShoulder = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(188, 0.06, 64)),
    sandShoulderMat
  );
  pwnShoulder.position.set(pwnX, -0.01, 176);
  pwnShoulder.receiveShadow = enableShadows;
  group.add(pwnShoulder);

  const pwnApron = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(92, 0.06, 26)),
    apronMat
  );
  pwnApron.position.set(222, 0.015, 165);
  pwnApron.receiveShadow = enableShadows;
  group.add(pwnApron);

  // Connector road from SE district ring road (z = 164, x: 118..178)
  const pwnConnRoad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(62, 0.06, 10)), roadMat);
  pwnConnRoad.position.set(148, 0.02, 164);
  pwnConnRoad.receiveShadow = enableShadows;
  group.add(pwnConnRoad);

  // Runway 10/28 (168m x 18m at (226, 184))
  const pwnRwy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(pwnL, 0.08, pwnW)),
    asphaltDarkMat
  );
  pwnRwy.position.set(pwnX, 0.025, pwnZ);
  pwnRwy.receiveShadow = enableShadows;
  group.add(pwnRwy);

  whiteStripes.push({ x: pwnX, y: 0.072, z: pwnZ - pwnW * 0.5 + 0.6, sx: pwnL - 2, sz: 0.45 });
  whiteStripes.push({ x: pwnX, y: 0.072, z: pwnZ + pwnW * 0.5 - 0.6, sx: pwnL - 2, sz: 0.45 });
  for (let x = pwnX - pwnL * 0.5 + 24; x <= pwnX + pwnL * 0.5 - 24; x += 13) {
    whiteStripes.push({ x, y: 0.072, z: pwnZ, sx: 6.5, sz: 0.48 });
  }
  for (const dir of [-1, 1]) {
    const endX = pwnX + dir * (pwnL * 0.5 - 6.5);
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      whiteStripes.push({ x: endX, y: 0.072, z: pwnZ + k * 2.1, sx: 8.5, sz: 0.85 });
    }
    const lampX = pwnX + dir * (pwnL * 0.5 - 0.4);
    for (let z = pwnZ - pwnW * 0.5 + 2; z <= pwnZ + pwnW * 0.5 - 2; z += 4.2) {
      threshLightPositions.push({ x: lampX, y: 0.24, z });
    }
  }
  addRunwayNumber('10', pwnX - pwnL * 0.5 + 17, pwnZ, -Math.PI / 2);
  addRunwayNumber('28', pwnX + pwnL * 0.5 - 17, pwnZ, Math.PI / 2);
  for (let x = pwnX - pwnL * 0.5 + 8; x <= pwnX + pwnL * 0.5 - 8; x += 20) {
    rwyLightPositions.push({ x, y: 0.25, z: pwnZ - pwnW * 0.5 - 0.7 });
    rwyLightPositions.push({ x, y: 0.25, z: pwnZ + pwnW * 0.5 + 0.7 });
  }

  // Yellow parking stand for ac_pwani_prop (246, 164)
  yellowStripes.push({ x: 246, y: 0.055, z: 168, sx: 0.3, sz: 14 });
  yellowStripes.push({ x: 246, y: 0.055, z: 162, sx: 6.0, sz: 0.3 });

  // Coastal Charter Lounge Pavilion (210, 155)
  const pwnLounge = new THREE.Group();
  pwnLounge.position.set(210, 0, 155);
  group.add(pwnLounge);
  const loungeBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(20, 4.6, 8.2)),
    concreteWarmMat
  );
  loungeBody.position.y = 2.3;
  loungeBody.castShadow = enableShadows;
  loungeBody.receiveShadow = enableShadows;
  pwnLounge.add(loungeBody);
  const loungeGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(14, 2.8, 0.2)),
    glassCurtainMat
  );
  loungeGlass.position.set(0, 2.1, 4.16);
  pwnLounge.add(loungeGlass);
  const loungeRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(24, 0.6, 12.2)),
    woodTrimMat
  );
  loungeRoof.position.y = 4.9;
  loungeRoof.castShadow = enableShadows;
  pwnLounge.add(loungeRoof);
  addSignBoard(
    pwnLounge,
    'PWANI AIRSTRIP · PWN',
    'COASTAL CHARTER TERMINAL',
    '#0d3b3e',
    '#f8fafc',
    '#2dd4bf',
    11,
    1.6,
    0,
    5.6,
    6.15,
    0
  );
  collisions.addBox('pwani_lounge', 210, 155, 20, 8.2, 5.5, 'building');
  minimapBuildings.push({ x: 210, z: 155, w: 20, d: 8.5, color: '#2dd4bf' });

  // Small Pwani Maintenance Hangar (183, 155)
  const pwnHangar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(16, 6.2, 10.5)),
    concreteMat
  );
  pwnHangar.position.set(183, 3.1, 155);
  pwnHangar.castShadow = enableShadows;
  group.add(pwnHangar);
  const pwnHangarDoor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(12.5, 4.9, 0.22)),
    darkVoidMat
  );
  pwnHangarDoor.position.set(183, 2.45, 160.3);
  group.add(pwnHangarDoor);
  const pwnHangarRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(17, 0.55, 11.4)),
    hangarRoofMat
  );
  pwnHangarRoof.position.set(183, 6.4, 155);
  group.add(pwnHangarRoof);
  collisions.addBox('pwani_hangar', 183, 155, 16, 10.5, 6.8, 'building');
  minimapBuildings.push({ x: 183, z: 155, w: 16, d: 10.5, color: '#64748b' });

  addWindsock(226, 171.5);

  // =========================================================================
  // 3. FOUR MARKED GROUND HELIPADS (H1 – H4)
  // =========================================================================
  const padSlabGeo = trackGeo(new THREE.CylinderGeometry(8.6, 9.2, 0.18, 24));
  const padInnerGeo = trackGeo(new THREE.CylinderGeometry(7.2, 7.2, 0.04, 24));
  const padRingGeo = trackGeo(new THREE.RingGeometry(5.6, 6.35, 28));
  const hSideGeo = trackGeo(new THREE.BoxGeometry(0.75, 0.04, 5.2));
  const hBarGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.04, 0.78));

  for (const pad of HELIPADS) {
    const pg = new THREE.Group();
    pg.position.set(pad.x, 0, pad.z);
    group.add(pg);

    const slab = new THREE.Mesh(padSlabGeo, concreteMat);
    slab.position.y = 0.09;
    slab.receiveShadow = enableShadows;
    pg.add(slab);

    const inner = new THREE.Mesh(padInnerGeo, asphaltDarkMat);
    inner.position.y = 0.18;
    inner.receiveShadow = enableShadows;
    pg.add(inner);

    const ring = new THREE.Mesh(padRingGeo, yellowPaintMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.21;
    pg.add(ring);

    const hl = new THREE.Mesh(hSideGeo, whitePaintMat);
    hl.position.set(-1.65, 0.215, 0);
    const hr = new THREE.Mesh(hSideGeo, whitePaintMat);
    hr.position.set(1.65, 0.215, 0);
    const hb = new THREE.Mesh(hBarGeo, whitePaintMat);
    hb.position.set(0, 0.215, 0);
    pg.add(hl, hr, hb);

    // 4 perimeter beacon lamps
    for (let a = 0; a < 4; a++) {
      const ang = (a * Math.PI) / 2 + Math.PI / 4;
      helipadLampPositions.push({
        x: pad.x + Math.cos(ang) * 7.8,
        y: 0.28,
        z: pad.z + Math.sin(ang) * 7.8,
      });
    }
  }

  // =========================================================================
  // 4. BATCHED INSTANCED MARKINGS & AVIATION LIGHTS (LOW DRAW CALLS!)
  // =========================================================================
  const unitQuadGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  if (whiteStripes.length > 0) {
    const inst = new THREE.InstancedMesh(unitQuadGeo, whitePaintMat, whiteStripes.length);
    whiteStripes.forEach((s, i) => {
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(-Math.PI / 2, 0, 0);
      _dummy.scale.set(s.sx, s.sz, 1);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }
  if (yellowStripes.length > 0) {
    const inst = new THREE.InstancedMesh(unitQuadGeo, yellowPaintMat, yellowStripes.length);
    yellowStripes.forEach((s, i) => {
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(-Math.PI / 2, 0, 0);
      _dummy.scale.set(s.sx, s.sz, 1);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.24, 6, 6));
  const addLightBatch = (
    pts: Array<{ x: number; y: number; z: number }>,
    mat: THREE.MeshStandardMaterial
  ) => {
    if (pts.length === 0) return;
    const inst = new THREE.InstancedMesh(bulbGeo, mat, pts.length);
    pts.forEach((p, i) => {
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  };
  addLightBatch(rwyLightPositions, rwyLightMat);
  addLightBatch(taxiLightPositions, taxiLightMat);
  addLightBatch(threshLightPositions, greenThreshMat);
  addLightBatch(helipadLampPositions, helipadLampMat);

  batchStaticGroup(detailGroup, { cellSize: 84, disposables });
  batchStaticGroup(group, {
    cellSize: 84,
    disposables,
    skipObject: (o) => o === detailGroup,
  });

  let elapsed = 0;
  let qualityMode: GraphicsQuality = 'medium';
  let tugPosX = -246;
  let tugDir = 1;

  const update = (dt: number, nightFactor: number, focusPos: { x: number; z: number }) => {
    elapsed += dt;

    // Distance-cull fine airport interior/tug details on low-end or far camera
    const dMkia = Math.hypot(focusPos.x - termX, focusPos.z - termZ);
    const dPwn = Math.hypot(focusPos.x - pwnX, focusPos.z - pwnZ);
    const nearAnyAirport = dMkia < 420 || dPwn < 420;

    if (nearAnyAirport) {
      // Spin ATC radar dish smoothly
      atcRadar.rotation.y += dt * 1.45;
      // Sway windsocks
      for (let i = 0; i < windsocks.length; i++) {
        windsocks[i].rotation.y = 0.35 + Math.sin(elapsed * 1.7 + i * 2.1) * 0.22;
        windsocks[i].rotation.z = -0.14 + Math.sin(elapsed * 3.8 + i) * 0.08;
      }
    }

    // Blink red aviation beacon atop ATC tower
    const pulse = Math.sin(elapsed * 4.2) > 0.35 ? 1 : 0.15;
    beaconRedMat.emissiveIntensity = (0.8 + nightFactor * 1.6) * pulse;

    // Modulate runway, taxiway, terminal & helipad lighting with day/night cycle
    rwyLightMat.emissiveIntensity = 0.35 + nightFactor * 2.8;
    taxiLightMat.emissiveIntensity = 0.3 + nightFactor * 2.45;
    greenThreshMat.emissiveIntensity = 0.45 + nightFactor * 2.65;
    terminalGlowMat.emissiveIntensity = 0.32 + nightFactor * 1.65;
    helipadLampMat.emissiveIntensity =
      (0.38 + nightFactor * 2.1) * (0.78 + 0.22 * Math.sin(elapsed * 3.1));

    const detailDist = qualityMode === 'low' ? 140 : qualityMode === 'medium' ? 250 : 380;
    const showDetail = qualityMode !== 'low' && (dMkia < detailDist || dPwn < detailDist);
    detailGroup.visible = showDetail;

    // Animate apron baggage shuttle tug along MKIA terminal service lane
    if (showDetail && dMkia < detailDist) {
      tugPosX += tugDir * 5.2 * dt;
      if (tugPosX > -170) {
        tugPosX = -170;
        tugDir = -1;
      } else if (tugPosX < -248) {
        tugPosX = -248;
        tugDir = 1;
      }
      tugGroup.position.x = tugPosX;
      tugGroup.rotation.y = tugDir > 0 ? 0 : Math.PI;
    }
  };

  const applyQuality = (quality: GraphicsQuality) => {
    qualityMode = quality;
    detailGroup.visible = quality !== 'low';
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
    disposables.length = 0;
  };

  return { group, detailGroup, minimapBuildings, update, applyQuality, dispose };
}
