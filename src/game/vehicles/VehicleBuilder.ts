import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GraphicsQuality, VehicleType } from '../types';
import { registerAnisoTexture } from '../world/AnisoRegistry';
import { createPlateTexture, getSharedTireTreadTexture } from '../world/ProceduralTextures';
import { batchStaticGroup } from '../world/GeometryBatchHelper';

export interface BuildVehicleOptions {
  variantIndex?: number;
  routeCode?: string;
  operatorName?: string;
}

export interface BuiltVehicleMesh {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  wheels: THREE.Object3D[];
  frontSteerPivots: THREE.Object3D[];
  headlightMat: THREE.MeshStandardMaterial;
  brakeLightMat: THREE.MeshStandardMaterial;
  slidingDoorGroup?: THREE.Group;
  slidingDoorClosedZ?: number;
  slidingDoorOpenZ?: number;
  leftIndicatorMat?: THREE.MeshStandardMaterial;
  rightIndicatorMat?: THREE.MeshStandardMaterial;
  cabinLedMat?: THREE.MeshStandardMaterial;
  radius: number;
  riderSeatOffset?: THREE.Vector3;
  disposables: Array<{ dispose: () => void }>;
}

// Semi-transparent smoked automotive glass (no `transmission` — avoids costly extra render pass on Mali-G57)
const SHARED_GLASS_MAT = new THREE.MeshPhysicalMaterial({
  color: 0x101d28,
  roughness: 0.06,
  metalness: 0.68,
  clearcoat: 0.92,
  clearcoatRoughness: 0.08,
  transparent: true,
  opacity: 0.72,
  envMapIntensity: 1.35,
});
const SHARED_INTERIOR_MAT = new THREE.MeshStandardMaterial({
  color: 0x1c1f24,
  roughness: 0.9,
  metalness: 0.05,
});
const SHARED_SEAT_MAT = new THREE.MeshStandardMaterial({
  color: 0x2b2927,
  roughness: 0.85,
  metalness: 0.04,
});
const SHARED_TRIM_MAT = new THREE.MeshStandardMaterial({
  color: 0x191d23,
  roughness: 0.62,
  metalness: 0.25,
});
const SHARED_GRILLE_DARK_MAT = new THREE.MeshStandardMaterial({
  color: 0x0d1014,
  roughness: 0.78,
  metalness: 0.35,
});
const SHARED_CHROME_MAT = new THREE.MeshStandardMaterial({
  color: 0xd8dee6,
  roughness: 0.14,
  metalness: 0.94,
  envMapIntensity: 1.25,
});
const SHARED_ALLOY_MAT = new THREE.MeshStandardMaterial({
  color: 0xc2cbd4,
  roughness: 0.22,
  metalness: 0.88,
});
const SHARED_DISC_MAT = new THREE.MeshStandardMaterial({
  color: 0x9aa3ad,
  roughness: 0.36,
  metalness: 0.82,
});
const SHARED_CALIPER_MAT = new THREE.MeshStandardMaterial({
  color: 0xb91c1c,
  roughness: 0.42,
  metalness: 0.35,
});
const SHARED_TIRE_MAT = new THREE.MeshStandardMaterial({
  color: 0x16181c,
  roughness: 0.9,
  metalness: 0.04,
  bumpScale: 0.028,
});
let tireBumpAttached = false;
const SHARED_AMBER_SIGNAL_MAT = new THREE.MeshStandardMaterial({
  color: 0xd97706,
  emissive: new THREE.Color(0xf59e0b),
  emissiveIntensity: 0.22,
  roughness: 0.18,
  metalness: 0.1,
});
const SHARED_DRL_MAT = new THREE.MeshStandardMaterial({
  color: 0xf8fafc,
  emissive: new THREE.Color(0xe0f2fe),
  emissiveIntensity: 0.65,
  roughness: 0.12,
});

// Active paint materials for runtime graphics-tier tuning (cleaned up automatically on vehicle dispose)
const activePaintMaterials = new Set<THREE.MeshPhysicalMaterial>();
let currentVehicleQuality: GraphicsQuality = 'medium';

function applyPaintQuality(mat: THREE.MeshPhysicalMaterial, quality: GraphicsQuality): void {
  if (quality === 'low') {
    mat.clearcoat = 0.0;
    mat.envMapIntensity = 0.55;
  } else if (quality === 'medium') {
    mat.clearcoat = 0.72;
    mat.clearcoatRoughness = 0.12;
    mat.envMapIntensity = 1.05;
  } else {
    mat.clearcoat = 0.96;
    mat.clearcoatRoughness = 0.07;
    mat.envMapIntensity = 1.38;
  }
}

export function setVehicleQuality(quality: GraphicsQuality): void {
  currentVehicleQuality = quality;
  SHARED_GLASS_MAT.clearcoat = quality === 'low' ? 0.0 : quality === 'medium' ? 0.65 : 0.92;
  SHARED_GLASS_MAT.envMapIntensity = quality === 'low' ? 0.65 : quality === 'medium' ? 1.1 : 1.4;
  SHARED_CHROME_MAT.envMapIntensity = quality === 'low' ? 0.65 : quality === 'medium' ? 1.05 : 1.35;
  activePaintMaterials.forEach((mat) => applyPaintQuality(mat, quality));
}

const PLATE_CODES = [
  'MJM 412K',
  'MJM 789B',
  'MJM 204T',
  'MJM 651N',
  'MJM 338G',
  'MJM 917S',
  'KDM 118A',
  'KDM 502X',
];
const cachedPlateMats = new Map<string, THREE.MeshStandardMaterial>();
let plateCounter = 0;

function getSharedPlateMaterial(isFront: boolean, isPublicService: boolean): THREE.MeshStandardMaterial {
  const code = PLATE_CODES[plateCounter % PLATE_CODES.length];
  const bg = isPublicService ? '#fef08a' : isFront ? '#f8fafc' : '#fde047';
  const key = `${code}:${bg}`;
  let mat = cachedPlateMats.get(key);
  if (!mat) {
    const tex = createPlateTexture(code, bg, '#0f172a');
    mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.35,
      metalness: 0.18,
    });
    cachedPlateMats.set(key, mat);
  }
  return mat;
}

function finalizeVehicleTex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return registerAnisoTexture(tex);
}

function createMatatuSaccoTexture(
  variant: number,
  routeCode: string,
  operatorName: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  const palette = [
    { top: '#f8fafc', mid: '#e2e8f0', band: '#1d4ed8', accent: '#0f766e', lower: '#1e293b' },
    { top: '#f8f6f0', mid: '#ece8dc', band: '#0f766e', accent: '#dc2626', lower: '#1e293b' },
    { top: '#f1f5f9', mid: '#cbd5e1', band: '#047857', accent: '#b45309', lower: '#0f172a' },
  ][Math.abs(variant) % 3];

  const bg = ctx.createLinearGradient(0, 0, 0, 384);
  bg.addColorStop(0, palette.top);
  bg.addColorStop(0.56, palette.mid);
  bg.addColorStop(1, palette.lower);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 384);

  // Sweeping SACCO ribbon wave
  ctx.fillStyle = palette.band;
  ctx.beginPath();
  ctx.moveTo(0, 146);
  ctx.bezierCurveTo(320, 96, 680, 198, 1024, 130);
  ctx.lineTo(1024, 272);
  ctx.lineTo(0, 272);
  ctx.closePath();
  ctx.fill();

  // Kenyan NTSA mandatory yellow PSV beltline stripe + subtle diamond weave
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 258, 1024, 38);
  ctx.fillStyle = '#111827';
  for (let x = 0; x < 1024; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 296);
    ctx.lineTo(x + 18, 260);
    ctx.lineTo(x + 36, 296);
    ctx.closePath();
    ctx.fill();
  }

  // Secondary accent slash + crisp white pinstripe
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.moveTo(0, 142);
  ctx.lineTo(480, 78);
  ctx.lineTo(1024, 134);
  ctx.lineTo(1024, 166);
  ctx.lineTo(480, 114);
  ctx.lineTo(0, 174);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 182);
  ctx.lineTo(480, 122);
  ctx.lineTo(1024, 174);
  ctx.stroke();

  // Door & body panel seams + wheel-arch shadow + fuel door
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.lineWidth = 3;
  for (const sx of [210, 480, 760]) {
    ctx.beginPath();
    ctx.moveTo(sx, 10);
    ctx.lineTo(sx, 362);
    ctx.stroke();
  }
  ctx.strokeRect(860, 168, 54, 46);

  // Operator & Route badge
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.font = '800 54px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText(operatorName.toUpperCase(), 64, 224);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(operatorName.toUpperCase(), 60, 220);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(790, 184, 184, 58);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(790, 184, 184, 58);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 34px "Barlow Condensed", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(routeCode.toUpperCase(), 882, 224);
  ctx.textAlign = 'left';

  // Lower rocker trim shading
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.fillRect(0, 338, 1024, 46);

  return finalizeVehicleTex(c);
}

function createNganyaGraffitiTexture(
  variant: number,
  routeCode: string,
  operatorName: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  const themes = [
    {
      c1: '#0f172a',
      c2: '#1d4ed8',
      c3: '#db2777',
      neon1: '#22d3ee',
      neon2: '#facc15',
      tag: 'MJI MKUU WAVE',
    },
    {
      c1: '#18181b',
      c2: '#dc2626',
      c3: '#ea580c',
      neon1: '#34d399',
      neon2: '#fde047',
      tag: 'MTAA KING',
    },
    {
      c1: '#090d16',
      c2: '#6d28d9',
      c3: '#0d9488',
      neon1: '#f472b6',
      neon2: '#38bdf8',
      tag: 'GALAXY EXPRESS',
    },
  ];
  const t = themes[Math.abs(variant) % themes.length];

  // Diagonal rich spray-art base gradient
  const grad = ctx.createLinearGradient(0, 0, 1024, 384);
  grad.addColorStop(0, t.c1);
  grad.addColorStop(0.42, t.c2);
  grad.addColorStop(0.78, t.c3);
  grad.addColorStop(1, '#090d16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 384);

  // Subtle spray mist splatters
  for (let i = 0; i < 42; i++) {
    const px = ((i * 173 + variant * 89) % 980) + 20;
    const py = ((i * 97 + variant * 53) % 310) + 30;
    const r = 24 + (i % 5) * 14;
    const rg = ctx.createRadialGradient(px, py, 2, px, py, r);
    rg.addColorStop(0, i % 2 === 0 ? `${t.neon1}44` : `${t.neon2}38`);
    rg.addColorStop(1, 'transparent');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bold Angular Cyber / Lightning Shards
  ctx.fillStyle = t.neon1;
  ctx.beginPath();
  ctx.moveTo(40, 290);
  ctx.lineTo(310, 88);
  ctx.lineTo(445, 130);
  ctx.lineTo(255, 290);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = t.neon2;
  ctx.beginPath();
  ctx.moveTo(520, 48);
  ctx.lineTo(760, 48);
  ctx.lineTo(635, 255);
  ctx.lineTo(468, 255);
  ctx.closePath();
  ctx.fill();

  // Kenyan Kitenge geometric border + Equalizer bars
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 268, 1024, 52);
  for (let x = 0; x < 1024; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? t.neon2 : t.neon1;
    ctx.beginPath();
    ctx.moveTo(x, 320);
    ctx.lineTo(x + 16, 272);
    ctx.lineTo(x + 32, 320);
    ctx.closePath();
    ctx.fill();
  }

  // Audio equalizer graphic rear flank
  for (let b = 0; b < 14; b++) {
    const bh = 28 + ((b * 37 + variant * 19) % 88);
    ctx.fillStyle = b % 2 === 0 ? t.neon1 : '#ffffff';
    ctx.fillRect(735 + b * 18, 250 - bh, 12, bh);
  }

  // Mandatory slim yellow PSV strip along sill
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 324, 1024, 14);

  // Original Graffiti 3D Wildstyle Title
  const label = operatorName ? `${t.tag}` : t.tag;
  ctx.font = '900 72px "Barlow Condensed", Impact, Arial, sans-serif';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#020617';
  ctx.strokeText(label, 72, 206);
  ctx.lineWidth = 6;
  ctx.strokeStyle = t.neon1;
  ctx.strokeText(label, 72, 206);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, 72, 206);

  // Gloss route stamp
  ctx.fillStyle = '#020617';
  ctx.fillRect(72, 54, 210, 56);
  ctx.strokeStyle = t.neon2;
  ctx.lineWidth = 4;
  ctx.strokeRect(72, 54, 210, 56);
  ctx.fillStyle = t.neon2;
  ctx.font = '900 32px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText(routeCode.toUpperCase(), 92, 92);

  // Panel door seams
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2.5;
  for (const sx of [215, 488, 765]) {
    ctx.beginPath();
    ctx.moveTo(sx, 12);
    ctx.lineTo(sx, 360);
    ctx.stroke();
  }

  return finalizeVehicleTex(c);
}

function createCoachLiveryTexture(routeCode: string, operatorName: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, '#f8fafc');
  grad.addColorStop(0.45, '#e2e8f0');
  grad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 384);

  // Executive crimson & gold swooshes
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(0, 118);
  ctx.bezierCurveTo(340, 74, 650, 178, 1024, 96);
  ctx.lineTo(1024, 260);
  ctx.lineTo(0, 260);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.moveTo(0, 102);
  ctx.bezierCurveTo(340, 56, 650, 160, 1024, 78);
  ctx.lineTo(1024, 102);
  ctx.bezierCurveTo(650, 184, 340, 82, 0, 126);
  ctx.closePath();
  ctx.fill();

  // Yellow PSV stripe & lower luggage locker bay outlines
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 248, 1024, 22);
  ctx.fillStyle = '#450a0a';
  ctx.fillRect(0, 270, 1024, 114);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  for (const bx of [240, 440, 640, 840]) {
    ctx.strokeRect(bx - 160, 282, 150, 78);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(bx - 96, 294, 26, 8);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 50px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText(operatorName.toUpperCase(), 62, 198);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(790, 146, 186, 56);
  ctx.fillStyle = '#111827';
  ctx.font = '900 32px "Barlow Condensed", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(routeCode.toUpperCase(), 883, 185);
  ctx.textAlign = 'left';

  return finalizeVehicleTex(c);
}

function createDestSignTexture(
  routeCode: string,
  label: string,
  bgHex: string,
  fgHex: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#090d14';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = bgHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 88);

  ctx.fillStyle = bgHex;
  ctx.fillRect(10, 10, 128, 76);
  ctx.fillStyle = '#090d14';
  ctx.font = '900 42px "Barlow Condensed", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(routeCode.toUpperCase(), 74, 50);

  ctx.fillStyle = fgHex;
  ctx.font = '800 34px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText(label.toUpperCase(), 324, 50);

  return finalizeVehicleTex(c);
}

function createNganyaTvTexture(variant: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 144;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 144);
  grad.addColorStop(0, variant % 2 === 0 ? '#ec4899' : '#06b6d4');
  grad.addColorStop(0.5, '#6366f1');
  grad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 144);

  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  for (let i = 0; i < 12; i++) {
    const h = 22 + ((i * 29 + variant * 17) % 72);
    ctx.fillRect(18 + i * 19, 126 - h, 13, h);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px "Barlow Condensed", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MJI MKUU BEATS', 128, 34);
  return finalizeVehicleTex(c);
}

function createTaxiCheckTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#facc15');
  grad.addColorStop(0.65, '#eab308');
  grad.addColorStop(1, '#ca8a04');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  // Gloss beltline dark pin strip + crisp twin checkerboard
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 42, 512, 4);
  for (let x = 0; x < 512; x += 20) {
    ctx.fillStyle = (x / 20) % 2 === 0 ? '#111827' : '#ffffff';
    ctx.fillRect(x, 46, 20, 14);
    ctx.fillStyle = (x / 20) % 2 === 1 ? '#111827' : '#ffffff';
    ctx.fillRect(x, 60, 20, 14);
  }
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 74, 512, 4);

  // Subtle door panel seams
  ctx.strokeStyle = 'rgba(17,24,39,0.32)';
  ctx.lineWidth = 2;
  for (const sx of [165, 290, 400]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 128);
    ctx.stroke();
  }

  // City cab emblem text on front door
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 22px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText('MJI MKUU CAB · 24H', 180, 108);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTaxiRoofSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 58px "Barlow Condensed", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TAXI', 128, 52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildVehicleModel(
  type: VehicleType,
  primaryColor: string,
  contactShadowTex: THREE.Texture,
  enableShadows: boolean,
  options?: BuildVehicleOptions
): BuiltVehicleMesh {
  if (!tireBumpAttached) {
    SHARED_TIRE_MAT.bumpMap = getSharedTireTreadTexture();
    SHARED_TIRE_MAT.needsUpdate = true;
    tireBumpAttached = true;
  }
  plateCounter++;
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const trackPaint = (mat: THREE.MeshPhysicalMaterial): THREE.MeshPhysicalMaterial => {
    applyPaintQuality(mat, currentVehicleQuality);
    activePaintMaterials.add(mat);
    disposables.push({
      dispose: () => {
        activePaintMaterials.delete(mat);
        mat.dispose();
      },
    });
    return mat;
  };
  const setShadow = (m: THREE.Object3D, cast = true) => {
    m.castShadow = enableShadows && cast;
    m.receiveShadow = enableShadows;
  };

  const paintMat = trackPaint(
    new THREE.MeshPhysicalMaterial({
      color: primaryColor,
      roughness: 0.2,
      metalness: 0.62,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
    })
  );
  const glassMat = SHARED_GLASS_MAT;
  const interiorMat = SHARED_INTERIOR_MAT;
  const seatMat = SHARED_SEAT_MAT;
  const trimMat = SHARED_TRIM_MAT;
  const grilleDarkMat = SHARED_GRILLE_DARK_MAT;
  const chromeMat = SHARED_CHROME_MAT;
  const alloyMat = SHARED_ALLOY_MAT;
  const tireMat = SHARED_TIRE_MAT;

  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      emissive: new THREE.Color(0xfff4c2),
      emissiveIntensity: 0.28,
      roughness: 0.1,
      metalness: 0.15,
    })
  );
  const brakeLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: new THREE.Color(0xff261b),
      emissiveIntensity: 0.22,
      roughness: 0.15,
    })
  );

  // Cached per-vehicle wheel geometries: tire, dark inner barrel, brake disc, caliper & merged 5-spoke alloy star
  const wheelGeoCache = new Map<
    string,
    {
      tireGeo: THREE.CylinderGeometry;
      barrelGeo: THREE.CylinderGeometry;
      alloyGeo: THREE.BufferGeometry;
      discGeo: THREE.CylinderGeometry;
      caliperGeo: THREE.BoxGeometry;
    }
  >();

  const buildMergedAlloyGeo = (radius: number, width: number, bothSides: boolean, sideSign: number) => {
    const parts: THREE.BufferGeometry[] = [];
    const prep = (g: THREE.BufferGeometry) => {
      const ni = g.index ? g.toNonIndexed() : g;
      if (ni.attributes.uv) ni.deleteAttribute('uv');
      if (ni !== g) g.dispose();
      return ni;
    };
    const hub = new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, width + 0.032, 10);
    hub.rotateZ(Math.PI / 2);
    parts.push(prep(hub));

    const sides = bothSides ? [-1, 1] : [sideSign];
    for (const s of sides) {
      const ring = new THREE.TorusGeometry(radius * 0.62, radius * 0.055, 6, 16);
      ring.rotateY(Math.PI / 2);
      ring.translate(s * (width * 0.48), 0, 0);
      parts.push(prep(ring));

      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const sp = new THREE.BoxGeometry(0.028, radius * 0.54, radius * 0.11);
        sp.rotateX(a);
        sp.translate(
          s * (width * 0.49),
          Math.cos(a) * radius * 0.32,
          Math.sin(a) * radius * 0.32
        );
        parts.push(prep(sp));
      }
    }
    const merged = mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    if (!merged) {
      const fallback = new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.02, 12);
      fallback.rotateZ(Math.PI / 2);
      return fallback;
    }
    return merged;
  };

  const addWheel = (
    x: number,
    y: number,
    z: number,
    radius: number,
    width: number,
    isFront: boolean,
    customRimMat?: THREE.Material
  ) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(x, y, z);
    root.add(steerPivot);
    if (isFront) frontSteerPivots.push(steerPivot);

    const bothSides = x === 0;
    const sideSign = x >= 0 ? 1 : -1;
    const cacheKey = `${radius}:${width}:${bothSides ? 'b' : sideSign}`;
    let geos = wheelGeoCache.get(cacheKey);
    if (!geos) {
      const tireGeo = track(new THREE.CylinderGeometry(radius, radius, width, 20));
      tireGeo.rotateZ(Math.PI / 2);
      const barrelGeo = track(
        new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.01, 14)
      );
      barrelGeo.rotateZ(Math.PI / 2);
      const alloyGeo = track(buildMergedAlloyGeo(radius, width, bothSides, sideSign));
      const discGeo = track(
        new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, width * 0.68, 12)
      );
      discGeo.rotateZ(Math.PI / 2);
      const caliperGeo = track(new THREE.BoxGeometry(width * 0.78, radius * 0.22, radius * 0.14));
      geos = { tireGeo, barrelGeo, alloyGeo, discGeo, caliperGeo };
      wheelGeoCache.set(cacheKey, geos);
    }

    // Non-spinning brake caliper (stays fixed on steering knuckle)
    if (width >= 0.2) {
      const cal = new THREE.Mesh(geos.caliperGeo, SHARED_CALIPER_MAT);
      cal.position.set(0, radius * 0.16, isFront ? -radius * 0.34 : radius * 0.34);
      steerPivot.add(cal);
    }

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    const tire = new THREE.Mesh(geos.tireGeo, tireMat);
    setShadow(tire, true);
    spinGroup.add(tire);

    const barrel = new THREE.Mesh(geos.barrelGeo, grilleDarkMat);
    spinGroup.add(barrel);

    const disc = new THREE.Mesh(geos.discGeo, SHARED_DISC_MAT);
    spinGroup.add(disc);

    const alloy = new THREE.Mesh(geos.alloyGeo, customRimMat || alloyMat);
    spinGroup.add(alloy);

    wheels.push(spinGroup);
  };

  const addContactShadow = (w: number, l: number) => {
    const s = new THREE.Mesh(
      track(new THREE.PlaneGeometry(w, l)),
      track(
        new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.64,
        })
      )
    );
    s.rotation.x = -Math.PI / 2;
    s.position.y = 0.032;
    root.add(s);
  };

  const addLicensePlates = (frontZ: number, rearZ: number, frontY: number, rearY: number, isPSV: boolean, w = 0.56, h = 0.14) => {
    const pGeo = track(new THREE.PlaneGeometry(w, h));
    const fPlate = new THREE.Mesh(pGeo, getSharedPlateMaterial(true, isPSV));
    fPlate.position.set(0, frontY, frontZ);
    bodyPivot.add(fPlate);

    const rPlate = new THREE.Mesh(pGeo, getSharedPlateMaterial(false, isPSV));
    rPlate.rotation.y = Math.PI;
    rPlate.position.set(0, rearY, rearZ);
    bodyPivot.add(rPlate);
  };

  // Adds low-poly visible cabin interior (dashboard, steering wheel, seats) seen through smoked glass
  const addCabinInterior = (floorY: number, cabinW: number, frontZ: number, rearZ: number, rows = 2) => {
    const dash = new THREE.Mesh(
      track(new THREE.BoxGeometry(cabinW * 0.88, 0.24, 0.38)),
      interiorMat
    );
    dash.position.set(0, floorY + 0.16, frontZ + 0.48);
    bodyPivot.add(dash);

    // Steering wheel (right-hand drive — authentic East African roads!)
    const wheel = new THREE.Mesh(track(new THREE.TorusGeometry(0.14, 0.022, 5, 10)), trimMat);
    wheel.position.set(-cabinW * 0.24, floorY + 0.32, frontZ + 0.28);
    wheel.rotation.x = -0.35;
    bodyPivot.add(wheel);

    // Center console armrest & suspended interior rearview mirror
    const consoleBox = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.24, 0.22, 0.72)),
      interiorMat
    );
    consoleBox.position.set(0, floorY + 0.14, frontZ + 0.02);
    const rvMirror = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.055, 0.03)), trimMat);
    rvMirror.position.set(0, floorY + 0.56, frontZ + 0.42);
    bodyPivot.add(consoleBox, rvMirror);

    const seatBackGeo = track(new THREE.BoxGeometry(0.44, 0.46, 0.12));
    const headrestGeo = track(new THREE.BoxGeometry(0.24, 0.14, 0.1));
    for (let r = 0; r < rows; r++) {
      const sz = rows === 1 ? frontZ : THREE.MathUtils.lerp(frontZ, rearZ, r / (rows - 1));
      for (const sx of [-cabinW * 0.24, cabinW * 0.24]) {
        const back = new THREE.Mesh(seatBackGeo, seatMat);
        back.position.set(sx, floorY + 0.24, sz);
        back.rotation.x = -0.18;
        const hr = new THREE.Mesh(headrestGeo, seatMat);
        hr.position.set(sx, floorY + 0.52, sz - 0.04);
        bodyPivot.add(back, hr);
      }
    }
  };

  // Subtle dark wheel-well inner arch liners so chassis doesn't float over tires
  const addWheelWells = (halfX: number, y: number, frontZ: number, rearZ: number, r: number) => {
    const wellGeo = track(new THREE.BoxGeometry(0.28, r * 1.15, r * 2.15));
    for (const sx of [-1, 1]) {
      for (const wz of [frontZ, rearZ]) {
        const well = new THREE.Mesh(wellGeo, grilleDarkMat);
        well.position.set(sx * halfX, y + r * 0.24, wz);
        bodyPivot.add(well);
      }
    }
  };

  // Twin windshield wiper blades resting at base of front glass
  const addWipers = (y: number, z: number, tiltX: number, span: number) => {
    const wiperGeo = track(new THREE.BoxGeometry(span * 0.38, 0.024, 0.028));
    for (const wx of [-span * 0.22, span * 0.2]) {
      const w = new THREE.Mesh(wiperGeo, trimMat);
      w.position.set(wx, y, z);
      w.rotation.set(tiltX, 0, 0.09);
      bodyPivot.add(w);
    }
  };

  // Aerodynamic roof shark-fin antenna
  const addSharkFin = (y: number, z: number) => {
    const fin = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.11, 0.22)), paintMat);
    fin.position.set(0, y + 0.045, z);
    fin.rotation.x = -0.35;
    bodyPivot.add(fin);
  };

  if (type === 'motorcycle') {
    // Boda Boda commuter motorcycle (+Z forward)
    addContactShadow(1.35, 2.55);
    addWheel(0, 0.34, 0.78, 0.34, 0.14, true);
    addWheel(0, 0.34, -0.74, 0.34, 0.16, false);

    // Steel chassis + finned engine block
    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 0.34, 1.24)), trimMat);
    frame.position.set(0, 0.52, 0.02);
    setShadow(frame);
    bodyPivot.add(frame);

    const engine = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.28, 0.44)), alloyMat);
    engine.position.set(0, 0.42, 0.06);
    bodyPivot.add(engine);

    const skid = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.06, 0.46)), chromeMat);
    skid.position.set(0, 0.27, 0.1);
    bodyPivot.add(skid);

    // Sculpted painted fuel tank with side knee grip pads
    const tank = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.24, 0.58)), paintMat);
    tank.position.set(0, 0.84, 0.26);
    tank.rotation.x = -0.12;
    setShadow(tank);
    bodyPivot.add(tank);

    const tankTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.18, 0.52, 10)), paintMat);
    tankTop.rotation.x = Math.PI / 2 - 0.12;
    tankTop.position.set(0, 0.9, 0.24);
    bodyPivot.add(tankTop);

    const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 8)), chromeMat);
    cap.position.set(0, 0.99, 0.32);
    bodyPivot.add(cap);
    const gripGeo = track(new THREE.BoxGeometry(0.025, 0.11, 0.24));
    const pegGeo = track(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 6));
    pegGeo.rotateZ(Math.PI / 2);
    for (const sx of [-1, 1]) {
      const grip = new THREE.Mesh(gripGeo, trimMat);
      grip.position.set(sx * 0.185, 0.82, 0.22);
      const peg = new THREE.Mesh(pegGeo, trimMat);
      peg.position.set(sx * 0.21, 0.34, -0.38);
      bodyPivot.add(grip, peg);
    }

    // Padded boda seat + chrome rear carrier rack + dual rear shock absorbers
    const seat = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.13, 0.78)), seatMat);
    seat.position.set(0, 0.8, -0.34);
    bodyPivot.add(seat);

    const rack = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.045, 0.36)), chromeMat);
    rack.position.set(0, 0.84, -0.86);
    bodyPivot.add(rack);

    const shockGeo = track(new THREE.CylinderGeometry(0.022, 0.022, 0.46, 6));
    for (const sx of [-0.14, 0.14]) {
      const sh = new THREE.Mesh(shockGeo, chromeMat);
      sh.position.set(sx, 0.56, -0.58);
      sh.rotation.x = 0.45;
      bodyPivot.add(sh);
    }

    // Front telescopic forks, curved mudguard & rear mudflap + Kenyan plate
    const forkGeo = track(new THREE.CylinderGeometry(0.028, 0.026, 0.88, 8));
    for (const sx of [-0.11, 0.11]) {
      const fork = new THREE.Mesh(forkGeo, chromeMat);
      fork.position.set(sx, 0.7, 0.62);
      fork.rotation.x = -0.38;
      bodyPivot.add(fork);
    }
    const fender = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.055, 0.52)), paintMat);
    fender.position.set(0, 0.71, 0.78);
    bodyPivot.add(fender);

    const rPlate = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.24, 0.12)),
      getSharedPlateMaterial(false, false)
    );
    rPlate.rotation.y = Math.PI;
    rPlate.position.set(0, 0.63, -0.99);
    bodyPivot.add(rPlate);

    // Handlebars, grips, speedometer pod & twin chrome mirrors
    const bar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.019, 0.019, 0.78, 8)), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.08, 0.48);
    bodyPivot.add(bar);

    const speedo = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 8)), trimMat);
    speedo.position.set(0, 1.12, 0.56);
    speedo.rotation.x = -0.5;
    bodyPivot.add(speedo);

    const stalkGeo = track(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 5));
    const mirGeo = track(new THREE.BoxGeometry(0.09, 0.055, 0.02));
    for (const sx of [-0.31, 0.31]) {
      const stalk = new THREE.Mesh(stalkGeo, chromeMat);
      stalk.position.set(sx, 1.16, 0.49);
      stalk.rotation.z = sx > 0 ? -0.22 : 0.22;
      const mir = new THREE.Mesh(mirGeo, trimMat);
      mir.position.set(sx * 1.1, 1.24, 0.49);
      bodyPivot.add(stalk, mir);
    }

    // Round headlight with chrome bezel + amber turn signals + taillight
    const hlBezel = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.125, 0.115, 0.12, 14)),
      chromeMat
    );
    hlBezel.rotation.x = Math.PI / 2;
    hlBezel.position.set(0, 0.98, 0.68);
    const hl = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.105, 0.105, 0.05, 14)),
      headlightMat
    );
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.98, 0.73);
    bodyPivot.add(hlBezel, hl);

    const sigGeo = track(new THREE.SphereGeometry(0.032, 6, 5));
    for (const sx of [-0.18, 0.18]) {
      const fSig = new THREE.Mesh(sigGeo, SHARED_AMBER_SIGNAL_MAT);
      fSig.position.set(sx, 0.96, 0.66);
      const rSig = new THREE.Mesh(sigGeo, SHARED_AMBER_SIGNAL_MAT);
      rSig.position.set(sx * 0.9, 0.76, -0.94);
      bodyPivot.add(fSig, rSig);
    }

    const tl = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.08, 0.08)), brakeLightMat);
    tl.position.set(0, 0.78, -0.96);
    bodyPivot.add(tl);

    // Chrome exhaust muffler with dark tip
    const exhaust = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.044, 0.054, 0.92, 10)),
      chromeMat
    );
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.22, 0.36, -0.45);
    bodyPivot.add(exhaust);

    batchStaticGroup(bodyPivot, { cellSize: 500, disposables });

    return {
      root,
      bodyPivot,
      wheels,
      frontSteerPivots,
      headlightMat,
      brakeLightMat,
      radius: 1.05,
      riderSeatOffset: new THREE.Vector3(0, 0.2, -0.18),
      disposables,
    };
  }

  if (
    type === 'minibus' ||
    type === 'matatu' ||
    type === 'nganya' ||
    type === 'long_distance_matatu'
  ) {
    const isHiAce = type === 'matatu';
    const isHighRoof = type === 'minibus';
    const isNganya = type === 'nganya';
    const isCoach = type === 'long_distance_matatu';

    const variant = options?.variantIndex ?? plateCounter;
    const routeCode = options?.routeCode ?? (isNganya ? 'RTE 58' : isCoach ? 'RTE 125' : isHighRoof ? 'RTE 106' : 'RTE 23');
    const operatorName =
      options?.operatorName ??
      (isNganya ? 'MJI MKUU WAVE' : isCoach ? 'PWANI COAST EXPRESS' : isHighRoof ? 'KAREN SHUTTLE' : 'SUPER METRO');

    // Distinct chassis proportions per class
    const L = isCoach ? 6.12 : isNganya ? 5.44 : isHighRoof ? 5.36 : 4.94;
    const W = isCoach ? 2.2 : isNganya ? 2.18 : isHighRoof ? 2.12 : 1.98;
    const hw = W * 0.5;
    const hlZ = L * 0.5;
    const wheelR = isCoach ? 0.44 : isNganya || isHighRoof ? 0.42 : 0.39;
    const wheelW = isCoach ? 0.28 : isNganya ? 0.27 : 0.25;
    const fAxleZ = isCoach ? 1.92 : isHighRoof || isNganya ? 1.58 : 1.48;
    const rAxleZ = isCoach ? -1.94 : isHighRoof || isNganya ? -1.62 : -1.5;
    const bodyBaseY = isNganya ? 0.46 : 0.52;
    const waistY = isCoach ? 1.44 : isHighRoof ? 1.42 : isNganya ? 1.38 : 1.32;
    const lowerH = waistY - bodyBaseY;
    const glassH = isCoach ? 0.94 : isHighRoof ? 0.88 : isNganya ? 0.84 : 0.72;
    const roofY = waistY + glassH + (isHighRoof ? 0.14 : isCoach ? 0.12 : 0.08);
    const roofH = isHighRoof ? 0.24 : isCoach ? 0.2 : 0.16;

    addContactShadow(W + 0.78, L + 1.15);

    // Livery material (textured SACCO, Wildstyle Nganya Graffiti, or Intercity Coach)
    const liveryTex = track(
      isNganya
        ? createNganyaGraffitiTexture(variant, routeCode, operatorName)
        : isCoach
        ? createCoachLiveryTexture(routeCode, operatorName)
        : createMatatuSaccoTexture(variant, routeCode, operatorName)
    );
    const liveryMat = trackPaint(
      new THREE.MeshPhysicalMaterial({
        map: liveryTex,
        roughness: isNganya ? 0.16 : 0.22,
        metalness: isNganya ? 0.48 : 0.32,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
      })
    );
    const shellPaintMat = isNganya
      ? liveryMat
      : trackPaint(
          new THREE.MeshPhysicalMaterial({
            color: isCoach ? 0xf8fafc : isHiAce ? 0xf8fafc : primaryColor,
            roughness: 0.22,
            metalness: 0.36,
            clearcoat: 0.88,
            clearcoatRoughness: 0.1,
          })
        );
    const leftIndicatorMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 0.22,
        roughness: 0.18,
      })
    );
    const rightIndicatorMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 0.22,
        roughness: 0.18,
      })
    );
    const cabinLedColors = [0x22d3ee, 0xf43f5e, 0xa855f7];
    const ledHex = isNganya ? cabinLedColors[Math.abs(variant) % cabinLedColors.length] : 0xfef3c7;
    const cabinLedMat = track(
      new THREE.MeshStandardMaterial({
        color: ledHex,
        emissive: new THREE.Color(ledHex),
        emissiveIntensity: isNganya ? 1.55 : 0.35,
        roughness: 0.2,
      })
    );

    // 1. Interior cabin floor + yellow illuminated boarding step at LEFT (+X) doorway
    const floorY = bodyBaseY + 0.06;
    const cabinFloor = new THREE.Mesh(
      track(new THREE.BoxGeometry(W - 0.14, 0.08, L - 0.18)),
      interiorMat
    );
    cabinFloor.position.set(0, floorY, 0);
    setShadow(cabinFloor, false);
    bodyPivot.add(cabinFloor);

    const doorFrontZ = hlZ - 1.32;
    const doorRearZ = doorFrontZ - 1.16;
    const doorSpan = doorFrontZ - doorRearZ;
    const doorCenterZ = (doorFrontZ + doorRearZ) * 0.5;

    const stepSill = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.32, 0.09, doorSpan + 0.08)),
      trimMat
    );
    stepSill.position.set(hw - 0.14, bodyBaseY - 0.02, doorCenterZ);
    const stepTreadMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 0.45,
        roughness: 0.4,
      })
    );
    const stepTread = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.24, 0.025, doorSpan - 0.04)),
      stepTreadMat
    );
    stepTread.position.set(hw - 0.12, bodyBaseY + 0.03, doorCenterZ);
    bodyPivot.add(stepSill, stepTread);

    // 2. Lower hull: Right wall (-X continuous), Left front + rear walls leaving doorway open, Front/Rear fascias
    const rightWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.1, lowerH, L - 0.06)),
      liveryMat
    );
    rightWall.position.set(-hw + 0.05, bodyBaseY + lowerH * 0.5, 0);
    setShadow(rightWall);
    bodyPivot.add(rightWall);

    const leftFrontLen = hlZ - doorFrontZ;
    if (leftFrontLen > 0.1) {
      const lfWall = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.1, lowerH, leftFrontLen)),
        liveryMat
      );
      lfWall.position.set(hw - 0.05, bodyBaseY + lowerH * 0.5, doorFrontZ + leftFrontLen * 0.5);
      setShadow(lfWall);
      bodyPivot.add(lfWall);
    }

    const leftRearLen = doorRearZ - -hlZ;
    if (leftRearLen > 0.1) {
      const lrWall = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.1, lowerH, leftRearLen)),
        liveryMat
      );
      lrWall.position.set(hw - 0.05, bodyBaseY + lowerH * 0.5, -hlZ + leftRearLen * 0.5);
      setShadow(lrWall);
      bodyPivot.add(lrWall);
    }

    // Sloped front nose + rear tailgate lower door
    const frontNose = new THREE.Mesh(
      track(new THREE.BoxGeometry(W - 0.08, lowerH * 0.88, 0.24)),
      shellPaintMat
    );
    frontNose.position.set(0, bodyBaseY + lowerH * 0.44, hlZ - 0.1);
    frontNose.rotation.x = -0.14;
    setShadow(frontNose);

    const rearDoor = new THREE.Mesh(
      track(new THREE.BoxGeometry(W - 0.08, lowerH, 0.18)),
      isNganya ? liveryMat : shellPaintMat
    );
    rearDoor.position.set(0, bodyBaseY + lowerH * 0.5, -hlZ + 0.08);
    setShadow(rearDoor);
    bodyPivot.add(frontNose, rearDoor);

    // Molded wheel arch flares & lower side skirts (Nganya gets deep custom painted aero skirts!)
    const skirtY = bodyBaseY - 0.11;
    const skirtH = isNganya ? 0.22 : 0.14;
    const skirtMat = isNganya ? shellPaintMat : trimMat;
    for (const sx of [-1, 1]) {
      if (sx === -1) {
        const sk = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, skirtH, L - 0.3)), skirtMat);
        sk.position.set(-hw - 0.01, skirtY, 0);
        bodyPivot.add(sk);
      } else {
        const skF = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, skirtH, Math.max(0.4, leftFrontLen - 0.1))), skirtMat);
        skF.position.set(hw + 0.01, skirtY, doorFrontZ + leftFrontLen * 0.5);
        const skR = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, skirtH, Math.max(0.5, leftRearLen - 0.1))), skirtMat);
        skR.position.set(hw + 0.01, skirtY, -hlZ + leftRearLen * 0.5);
        bodyPivot.add(skF, skR);
      }
      for (const az of [fAxleZ, rAxleZ]) {
        const arch = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.24, wheelR * 2.15)), skirtMat);
        arch.position.set(sx * hw, wheelR + 0.24, az);
        bodyPivot.add(arch);
      }
    }

    // 3. Detailed Kenyan RHD cockpit + commuter passenger seats + aisle grab poles
    const seatBaseY = floorY + 0.12;
    const cabDash = new THREE.Mesh(
      track(new THREE.BoxGeometry(W - 0.26, 0.32, 0.44)),
      interiorMat
    );
    cabDash.position.set(0, seatBaseY + 0.22, hlZ - 0.42);
    bodyPivot.add(cabDash);

    // Illuminated gauge binnacle + RHD steering wheel (-X side) + gear stick
    const gaugePod = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.38, 0.14, 0.14)),
      track(new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: new THREE.Color(0x38bdf8), emissiveIntensity: 0.45 }))
    );
    gaugePod.position.set(-hw * 0.46, seatBaseY + 0.4, hlZ - 0.48);
    const steering = new THREE.Mesh(track(new THREE.TorusGeometry(0.15, 0.024, 6, 12)), trimMat);
    steering.position.set(-hw * 0.46, seatBaseY + 0.46, hlZ - 0.64);
    steering.rotation.x = -0.38;
    const gearStick = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.02, 0.28, 6)), chromeMat);
    gearStick.position.set(-0.08, seatBaseY + 0.24, hlZ - 0.72);
    gearStick.rotation.x = 0.2;
    bodyPivot.add(gaugePod, steering, gearStick);

    // Commuter seat upholstery (Nganya gets accented leather seats)
    const commSeatMat = isNganya
      ? track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.15 }))
      : seatMat;
    const seatCushionGeo = track(new THREE.BoxGeometry(0.46, 0.12, 0.42));
    const seatBackGeo = track(new THREE.BoxGeometry(0.46, 0.54, 0.1));
    const headrestGeo = track(new THREE.BoxGeometry(0.28, 0.14, 0.09));

    // Front cab seats (Driver on -X, Conductor/Tout front seat on +X)
    for (const cx of [-hw * 0.46, hw * 0.42]) {
      const csh = new THREE.Mesh(seatCushionGeo, commSeatMat);
      csh.position.set(cx, seatBaseY + 0.18, hlZ - 0.92);
      const bk = new THREE.Mesh(seatBackGeo, commSeatMat);
      bk.position.set(cx, seatBaseY + 0.48, hlZ - 1.1);
      bk.rotation.x = -0.14;
      const hr = new THREE.Mesh(headrestGeo, commSeatMat);
      hr.position.set(cx, seatBaseY + 0.8, hlZ - 1.12);
      bodyPivot.add(csh, bk, hr);
    }

    // Passenger rows (2 seats on right -X, 1 seat on left +X past doorway, plus full back bench)
    const numRows = isCoach ? 4 : 3;
    const rowStartZ = doorRearZ - 0.18;
    const rowEndZ = -hlZ + 0.68;
    for (let r = 0; r < numRows; r++) {
      const rz = THREE.MathUtils.lerp(rowStartZ, rowEndZ, r / (numRows - 1));
      const xs = r === numRows - 1 ? [-hw * 0.54, 0, hw * 0.54] : [-hw * 0.56, -0.08, hw * 0.56];
      for (const sx of xs) {
        const csh = new THREE.Mesh(seatCushionGeo, commSeatMat);
        csh.position.set(sx, seatBaseY + 0.16, rz);
        const bk = new THREE.Mesh(seatBackGeo, commSeatMat);
        bk.position.set(sx, seatBaseY + 0.44, rz - 0.16);
        bk.rotation.x = -0.12;
        bodyPivot.add(csh, bk);
      }
    }

    // Interior ceiling grab rail + grab handrail by sliding doorway
    const ceilingPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, L - 1.4, 6)), chromeMat);
    ceilingPole.rotation.x = Math.PI / 2;
    ceilingPole.position.set(0.24, roofY - 0.24, -0.22);
    const doorGrab = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.95, 6)), stepTreadMat);
    doorGrab.position.set(hw - 0.24, bodyBaseY + 0.64, doorRearZ + 0.06);
    bodyPivot.add(ceilingPole, doorGrab);

    // Cabin interior LED illumination strip + Nganya TV screen & Rear Subwoofer box
    const ledStripGeo = track(new THREE.BoxGeometry(0.05, 0.035, L - 1.5));
    for (const lx of [-hw * 0.52, hw * 0.52]) {
      const strip = new THREE.Mesh(ledStripGeo, cabinLedMat);
      strip.position.set(lx, roofY - 0.13, -0.2);
      bodyPivot.add(strip);
    }

    if (isNganya) {
      // Overhead 32" passenger entertainment TV screen behind cab
      const tvHousing = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.42, 0.06)), trimMat);
      tvHousing.position.set(0, roofY - 0.34, hlZ - 1.24);
      const tvTex = track(createNganyaTvTexture(variant));
      const tvScreenMat = track(
        new THREE.MeshStandardMaterial({
          map: tvTex,
          emissiveMap: tvTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.85,
          roughness: 0.2,
        })
      );
      const tvScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.7, 0.36)), tvScreenMat);
      tvScreen.rotation.y = Math.PI;
      tvScreen.position.set(0, roofY - 0.34, hlZ - 1.275);
      bodyPivot.add(tvHousing, tvScreen);

      // Twin subwoofer bass enclosure at rear behind last row
      const subBox = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.46, 0.32)), trimMat);
      subBox.position.set(0, seatBaseY + 0.22, -hlZ + 0.32);
      const coneGeo = track(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 12));
      coneGeo.rotateX(Math.PI / 2);
      for (const sx of [-0.42, 0.42]) {
        const cone = new THREE.Mesh(coneGeo, grilleDarkMat);
        cone.position.set(sx, seatBaseY + 0.24, -hlZ + 0.49);
        const ring = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.16, 0.02, 6, 12)),
          cabinLedMat
        );
        ring.position.set(sx, seatBaseY + 0.24, -hlZ + 0.51);
        bodyPivot.add(cone, ring);
      }
      bodyPivot.add(subBox);
    }

    // 4. Framed side, front & rear windows (with doorway left clear on +X!)
    const glassMidY = waistY + glassH * 0.5;
    const vanGlassMat = isCoach
      ? track(
          new THREE.MeshPhysicalMaterial({
            color: 0x09131d,
            roughness: 0.05,
            metalness: 0.72,
            clearcoat: 0.94,
            transparent: true,
            opacity: 0.82,
          })
        )
      : glassMat;

    // Front sloped windshield
    const wShield = new THREE.Mesh(
      track(new THREE.BoxGeometry(W - 0.18, glassH + 0.08, 0.06)),
      vanGlassMat
    );
    wShield.position.set(0, glassMidY, hlZ - 0.18);
    wShield.rotation.x = -0.18;
    bodyPivot.add(wShield);

    // Rear tailgate window
    const rGlass = new THREE.Mesh(
      track(new THREE.BoxGeometry(W - 0.22, glassH * 0.86, 0.06)),
      vanGlassMat
    );
    rGlass.position.set(0, glassMidY, -hlZ + 0.08);
    bodyPivot.add(rGlass);

    // Right-side (-X) full glass pane + structural dark mullions
    const rSideGlass = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.06, glassH * 0.9, L - 0.46)),
      vanGlassMat
    );
    rSideGlass.position.set(-hw + 0.05, glassMidY, -0.06);
    bodyPivot.add(rSideGlass);

    // Left-side (+X) front cab window & rear passenger windows (leaving doorway open!)
    if (leftFrontLen > 0.28) {
      const lfGlass = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.06, glassH * 0.88, leftFrontLen - 0.16)),
        vanGlassMat
      );
      lfGlass.position.set(hw - 0.05, glassMidY, doorFrontZ + leftFrontLen * 0.5 - 0.06);
      bodyPivot.add(lfGlass);
    }
    if (leftRearLen > 0.35) {
      const lrGlass = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.06, glassH * 0.88, leftRearLen - 0.22)),
        vanGlassMat
      );
      lrGlass.position.set(hw - 0.05, glassMidY, -hlZ + leftRearLen * 0.5 + 0.06);
      bodyPivot.add(lrGlass);
    }

    // Window corner A/D pillars + side window mullions
    const pillarMat = isNganya ? trimMat : shellPaintMat;
    const pillarF = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, glassH + 0.1, 0.11)), pillarMat);
    for (const sx of [-hw + 0.05, hw - 0.05]) {
      const ap = pillarF.clone();
      ap.position.set(sx, glassMidY, hlZ - 0.16);
      ap.rotation.x = -0.18;
      const dp = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, glassH + 0.04, 0.13)), pillarMat);
      dp.position.set(sx, glassMidY, -hlZ + 0.1);
      bodyPivot.add(ap, dp);
    }
    // B-pillar and C-pillar framing the sliding doorway
    const doorPillarGeo = track(new THREE.BoxGeometry(0.11, glassH + 0.04, 0.11));
    for (const pz of [doorFrontZ, doorRearZ, -hlZ + 1.15]) {
      const lp = new THREE.Mesh(doorPillarGeo, trimMat);
      lp.position.set(hw - 0.05, glassMidY, pz);
      const rp = new THREE.Mesh(doorPillarGeo, trimMat);
      rp.position.set(-hw + 0.05, glassMidY, pz);
      bodyPivot.add(lp, rp);
    }

    // 5. Working LEFT-SIDE (+X) Sliding Door Group + external guide rail
    const guideRail = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.035, 0.045, doorSpan * 1.95)),
      chromeMat
    );
    guideRail.position.set(hw + 0.015, waistY + 0.02, doorCenterZ - doorSpan * 0.42);
    bodyPivot.add(guideRail);

    const slidingDoorGroup = new THREE.Group();
    slidingDoorGroup.userData.noBatch = true;
    const closedDoorZ = doorCenterZ;
    const openDoorZ = doorCenterZ - doorSpan * 0.88;
    slidingDoorGroup.position.set(hw + 0.022, 0, closedDoorZ);
    bodyPivot.add(slidingDoorGroup);

    const doorLower = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.07, lowerH - 0.02, doorSpan - 0.02)),
      shellPaintMat
    );
    doorLower.position.set(0, bodyBaseY + lowerH * 0.5, 0);
    setShadow(doorLower);

    // Yellow PSV safety band across the sliding door
    const doorStripe = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.078, 0.09, doorSpan - 0.04)),
      stepTreadMat
    );
    doorStripe.position.set(0, bodyBaseY + lowerH * 0.34, 0);

    const doorGlass = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.045, glassH * 0.84, doorSpan - 0.16)),
      vanGlassMat
    );
    doorGlass.position.set(-0.01, glassMidY, 0);

    const doorFrameTop = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.07, 0.08, doorSpan)),
      trimMat
    );
    doorFrameTop.position.set(0, waistY + glassH - 0.04, 0);
    const doorFrameStileGeo = track(new THREE.BoxGeometry(0.07, glassH, 0.075));
    const doorStileF = new THREE.Mesh(doorFrameStileGeo, trimMat);
    doorStileF.position.set(0, glassMidY, doorSpan * 0.5 - 0.04);
    const doorStileR = new THREE.Mesh(doorFrameStileGeo, trimMat);
    doorStileR.position.set(0, glassMidY, -doorSpan * 0.5 + 0.04);

    const doorHandle = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.045, 0.16)), chromeMat);
    doorHandle.position.set(0.035, waistY - 0.14, doorSpan * 0.32);

    slidingDoorGroup.add(
      doorLower,
      doorStripe,
      doorGlass,
      doorFrameTop,
      doorStileF,
      doorStileR,
      doorHandle
    );

    // 6. Roof Cap & Distinctive Class Hardware
    const roof = new THREE.Mesh(
      track(new THREE.BoxGeometry(W - 0.08, roofH, L - 0.24)),
      isNganya ? liveryMat : shellPaintMat
    );
    roof.position.set(0, roofY, -0.05);
    setShadow(roof);
    bodyPivot.add(roof);

    // Illuminated Destination LED Sign above windscreen
    const destTex = track(
      createDestSignTexture(
        routeCode,
        isNganya ? 'EXPRESS NGANYA' : isCoach ? 'INTERCITY COACH' : isHighRoof ? 'HIGH-ROOF MATATU' : 'CITY COMMUTER',
        isNganya ? '#22d3ee' : '#facc15',
        isNganya ? '#f8fafc' : '#fde047'
      )
    );
    const destMat = track(
      new THREE.MeshStandardMaterial({
        map: destTex,
        emissiveMap: destTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.85,
        roughness: 0.22,
      })
    );
    const destBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.2, 0.1)), destMat);
    destBar.position.set(0, roofY - 0.04, hlZ - 0.16);
    bodyPivot.add(destBar);

    if (isHiAce) {
      // Twin roof pop-up ventilation hatches
      const ventGeo = track(new THREE.BoxGeometry(0.68, 0.07, 0.54));
      for (const vz of [0.55, -0.95]) {
        const vent = new THREE.Mesh(ventGeo, trimMat);
        vent.position.set(0, roofY + roofH * 0.5 + 0.03, vz);
        bodyPivot.add(vent);
      }
    } else if (isHighRoof) {
      // Rooftop HVAC unit, rear spoiler & chrome boarding ladder
      const acPod = new THREE.Mesh(track(new THREE.BoxGeometry(1.24, 0.2, 1.48)), trimMat);
      acPod.position.set(0, roofY + roofH * 0.5 + 0.09, 0.1);
      const spoiler = new THREE.Mesh(track(new THREE.BoxGeometry(W - 0.18, 0.12, 0.38)), trimMat);
      spoiler.position.set(0, roofY + 0.14, -hlZ + 0.24);
      spoiler.rotation.x = 0.22;
      bodyPivot.add(acPod, spoiler);

      const railGeo = track(new THREE.CylinderGeometry(0.02, 0.02, 1.55, 6));
      for (const lx of [0.44, 0.76]) {
        const rail = new THREE.Mesh(railGeo, chromeMat);
        rail.position.set(lx, waistY + 0.25, -hlZ - 0.04);
        bodyPivot.add(rail);
      }
    } else if (isNganya) {
      // Roof RGB LED lightbar + twin-strut GT wing spoiler + glowing side splitter accent
      const lightPod = new THREE.Mesh(track(new THREE.BoxGeometry(1.28, 0.09, 0.24)), trimMat);
      lightPod.position.set(0, roofY + roofH * 0.5 + 0.045, 0.72);
      const lightGlow = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 0.055, 0.06)), cabinLedMat);
      lightGlow.position.set(0, roofY + roofH * 0.5 + 0.045, 0.85);

      const wingBlade = new THREE.Mesh(track(new THREE.BoxGeometry(W - 0.06, 0.08, 0.42)), trimMat);
      wingBlade.position.set(0, roofY + 0.24, -hlZ + 0.18);
      wingBlade.rotation.x = 0.2;
      const strutGeo = track(new THREE.BoxGeometry(0.06, 0.2, 0.18));
      for (const sx of [-0.62, 0.62]) {
        const strut = new THREE.Mesh(strutGeo, chromeMat);
        strut.position.set(sx, roofY + 0.12, -hlZ + 0.22);
        bodyPivot.add(strut);
      }

      // Aggressive front aero splitter + rear diffuser + dual chrome exhaust cannons
      const splitter = new THREE.Mesh(track(new THREE.BoxGeometry(W + 0.08, 0.07, 0.24)), trimMat);
      splitter.position.set(0, 0.29, hlZ + 0.08);
      const diffuser = new THREE.Mesh(track(new THREE.BoxGeometry(W - 0.14, 0.14, 0.18)), trimMat);
      diffuser.position.set(0, 0.34, -hlZ - 0.02);
      const canGeo = track(new THREE.CylinderGeometry(0.065, 0.07, 0.28, 10));
      canGeo.rotateX(Math.PI / 2);
      for (const ex of [-0.66, 0.66]) {
        const can = new THREE.Mesh(canGeo, chromeMat);
        can.position.set(ex, 0.31, -hlZ - 0.08);
        bodyPivot.add(can);
      }
      bodyPivot.add(lightPod, lightGlow, wingBlade, splitter, diffuser);
    } else if (isCoach) {
      // Tubular steel rooftop luggage carrier rack + strapped cargo bags & spare wheel
      const rackY = roofY + roofH * 0.5 + 0.06;
      const rackRails = track(new THREE.BoxGeometry(0.06, 0.08, 3.35));
      for (const sx of [-0.76, 0.76]) {
        const r = new THREE.Mesh(rackRails, chromeMat);
        r.position.set(sx, rackY + 0.08, -0.58);
        bodyPivot.add(r);
      }
      const rackCross = track(new THREE.BoxGeometry(1.58, 0.05, 0.06));
      for (const cz of [0.95, 0.2, -0.55, -1.3, -2.05]) {
        const c = new THREE.Mesh(rackCross, chromeMat);
        c.position.set(0, rackY + 0.02, cz);
        bodyPivot.add(c);
      }
      const bagMats = [
        track(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.85 })),
        track(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.82 })),
        track(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.84 })),
      ];
      const bagSpecs: Array<[number, number, number, number, number, number]> = [
        [-0.32, 0.38, 0.62, 0.24, 0.72, 0],
        [0.34, 0.32, 0.58, 0.22, 0.68, 1],
        [-0.08, -0.48, 1.18, 0.26, 0.64, 2],
        [0.12, -1.24, 0.96, 0.22, 0.62, 0],
      ];
      for (const [bx, bz, bw, bh, bd, bi] of bagSpecs) {
        const bag = new THREE.Mesh(track(new THREE.BoxGeometry(bw, bh, bd)), bagMats[bi]);
        bag.position.set(bx, rackY + bh * 0.5 + 0.03, bz);
        bodyPivot.add(bag);
      }
      const roofSpare = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.36, 0.2, 14)), tireMat);
      roofSpare.position.set(-0.22, rackY + 0.13, -1.85);
      bodyPivot.add(roofSpare);
    }

    // 7. Front grille, bumpers, headlights, DRLs, L/R turn signals, mirrors, wipers & plates
    const fBumper = new THREE.Mesh(track(new THREE.BoxGeometry(W + 0.04, 0.3, 0.22)), trimMat);
    fBumper.position.set(0, 0.44, hlZ + 0.04);
    const rBumper = fBumper.clone();
    rBumper.position.z = -hlZ - 0.04;
    const grilleBox = new THREE.Mesh(track(new THREE.BoxGeometry(1.22, 0.3, 0.08)), grilleDarkMat);
    grilleBox.position.set(0, 0.84, hlZ - 0.01);
    bodyPivot.add(fBumper, rBumper, grilleBox);

    const slatGeo = track(new THREE.BoxGeometry(1.16, 0.028, 0.095));
    for (const sy of [0.75, 0.84, 0.93]) {
      const sl = new THREE.Mesh(slatGeo, chromeMat);
      sl.position.set(0, sy, hlZ);
      bodyPivot.add(sl);
    }
    const badge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 10)), chromeMat);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0, 0.84, hlZ + 0.04);
    bodyPivot.add(badge);

    const hlGeo = track(new THREE.BoxGeometry(0.34, 0.18, 0.08));
    const drlGeo = track(new THREE.BoxGeometry(0.36, 0.038, 0.09));
    const sigGeo = track(new THREE.BoxGeometry(0.11, 0.18, 0.09));
    const repGeo = track(new THREE.BoxGeometry(0.03, 0.04, 0.12));
    const blGeo = track(new THREE.BoxGeometry(0.24, 0.46, 0.08));
    const rSigGeo = track(new THREE.BoxGeometry(0.22, 0.14, 0.09));
    const mirGeo = track(new THREE.BoxGeometry(0.16, 0.24, 0.1));

    for (const sx of [-1, 1]) {
      const sigMat = sx > 0 ? leftIndicatorMat : rightIndicatorMat;
      const hl = new THREE.Mesh(hlGeo, headlightMat);
      hl.position.set(sx * (hw - 0.32), 0.88, hlZ + 0.02);
      const drl = new THREE.Mesh(drlGeo, SHARED_DRL_MAT);
      drl.position.set(sx * (hw - 0.32), 0.76, hlZ + 0.025);
      const fSig = new THREE.Mesh(sigGeo, sigMat);
      fSig.position.set(sx * (hw - 0.11), 0.88, hlZ + 0.02);
      const sRep = new THREE.Mesh(repGeo, sigMat);
      sRep.position.set(sx * (hw + 0.01), 0.94, fAxleZ + 0.18);
      const bl = new THREE.Mesh(blGeo, brakeLightMat);
      bl.position.set(sx * (hw - 0.2), 1.04, -hlZ - 0.02);
      const rSig = new THREE.Mesh(rSigGeo, sigMat);
      rSig.position.set(sx * (hw - 0.2), 0.74, -hlZ - 0.02);
      const mir = new THREE.Mesh(mirGeo, isNganya ? shellPaintMat : trimMat);
      mir.position.set(sx * (hw + 0.12), waistY + 0.22, hlZ - 0.36);
      bodyPivot.add(hl, drl, fSig, sRep, bl, rSig, mir);
    }

    // Center brake bar (CHMSL), wipers, PSV plates, wheel wells & custom rims for Nganya
    const chmsl = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.055, 0.06)), brakeLightMat);
    chmsl.position.set(0, roofY - 0.04, -hlZ + 0.04);
    bodyPivot.add(chmsl);

    addWipers(waistY + 0.06, hlZ - 0.14, -0.18, W - 0.24);
    addLicensePlates(hlZ + 0.16, -hlZ - 0.16, 0.44, 0.46, true, 0.62, 0.15);
    addWheelWells(hw - 0.16, wheelR, fAxleZ, rAxleZ, wheelR);

    const customRim = isNganya
      ? track(
          new THREE.MeshStandardMaterial({
            color: variant % 2 === 0 ? 0xfbbf24 : 0xe2e8f0,
            roughness: 0.14,
            metalness: 0.95,
            envMapIntensity: 1.4,
          })
        )
      : undefined;

    addWheel(-hw + 0.05, wheelR, fAxleZ, wheelR, wheelW, true, customRim);
    addWheel(hw - 0.05, wheelR, fAxleZ, wheelR, wheelW, true, customRim);
    addWheel(-hw + 0.05, wheelR, rAxleZ, wheelR, wheelW, false, customRim);
    addWheel(hw - 0.05, wheelR, rAxleZ, wheelR, wheelW, false, customRim);

    batchStaticGroup(slidingDoorGroup, { cellSize: 500, disposables });
    batchStaticGroup(bodyPivot, { cellSize: 500, disposables });

    return {
      root,
      bodyPivot,
      wheels,
      frontSteerPivots,
      headlightMat,
      brakeLightMat,
      slidingDoorGroup,
      slidingDoorClosedZ: closedDoorZ,
      slidingDoorOpenZ: openDoorZ,
      leftIndicatorMat,
      rightIndicatorMat,
      cabinLedMat,
      radius: isCoach ? 2.68 : 2.38,
      disposables,
    };
  }

  if (type === 'suv') {
    // 4x4 Safari SUV
    addContactShadow(2.8, 5.65);
    const lower = new THREE.Mesh(track(new THREE.BoxGeometry(2.06, 0.74, 4.68)), paintMat);
    lower.position.set(0, 0.86, 0);
    setShadow(lower);
    bodyPivot.add(lower);

    // Sculpted raised hood + side fender cladding / running boards
    const hood = new THREE.Mesh(track(new THREE.BoxGeometry(1.94, 0.1, 1.38)), paintMat);
    hood.position.set(0, 1.24, 1.58);
    hood.rotation.x = 0.04;
    bodyPivot.add(hood);

    const boardGeo = track(new THREE.BoxGeometry(0.14, 0.1, 2.1));
    const archGeo = track(new THREE.BoxGeometry(0.1, 0.26, 1.05));
    const handleGeo = track(new THREE.BoxGeometry(0.045, 0.045, 0.18));
    for (const sx of [-1, 1]) {
      const rb = new THREE.Mesh(boardGeo, trimMat);
      rb.position.set(sx * 1.07, 0.46, 0);
      bodyPivot.add(rb);
      for (const az of [1.42, -1.42]) {
        const arch = new THREE.Mesh(archGeo, trimMat);
        arch.position.set(sx * 1.04, 0.72, az);
        bodyPivot.add(arch);
      }
      for (const hz of [0.32, -0.78]) {
        const h = new THREE.Mesh(handleGeo, chromeMat);
        h.position.set(sx * 1.04, 1.02, hz);
        bodyPivot.add(h);
      }
    }

    // Visible 2-row interior through smoked cabin glass
    addCabinInterior(1.16, 1.74, 0.25, -0.82, 2);

    const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.88, 0.7, 2.86)), glassMat);
    cabin.position.set(0, 1.56, -0.46);
    setShadow(cabin);
    bodyPivot.add(cabin);

    // Sloped front windshield glass pane + painted A/B/C/D pillars
    const wShield = new THREE.Mesh(track(new THREE.BoxGeometry(1.84, 0.76, 0.08)), glassMat);
    wShield.position.set(0, 1.56, 1.04);
    wShield.rotation.x = -0.34;
    bodyPivot.add(wShield);

    const aPillarGeo = track(new THREE.BoxGeometry(0.11, 0.78, 0.11));
    const vertPillarGeo = track(new THREE.BoxGeometry(1.93, 0.72, 0.12));
    for (const sx of [-0.9, 0.9]) {
      const ap = new THREE.Mesh(aPillarGeo, paintMat);
      ap.position.set(sx, 1.56, 1.03);
      ap.rotation.x = -0.34;
      bodyPivot.add(ap);
    }
    for (const pz of [-0.12, -1.08, -1.86]) {
      const vp = new THREE.Mesh(vertPillarGeo, pz === -1.86 ? paintMat : trimMat);
      vp.position.set(0, 1.56, pz);
      bodyPivot.add(vp);
    }

    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(1.94, 0.12, 2.9)), paintMat);
    roof.position.set(0, 1.94, -0.5);
    setShadow(roof);
    bodyPivot.add(roof);

    // Expedition roof rack with rails & crossbars
    const railGeo = track(new THREE.BoxGeometry(0.08, 0.08, 2.35));
    for (const sx of [-0.8, 0.8]) {
      const r = new THREE.Mesh(railGeo, trimMat);
      r.position.set(sx, 2.06, -0.58);
      bodyPivot.add(r);
    }
    const crossGeo = track(new THREE.BoxGeometry(1.66, 0.06, 0.1));
    for (const cz of [0.35, -0.25, -0.88, -1.52]) {
      const cb = new THREE.Mesh(crossGeo, trimMat);
      cb.position.set(0, 2.08, cz);
      bodyPivot.add(cb);
    }

    // Recessed front grille + tubular chrome bullbar + bumpers
    const grilleBox = new THREE.Mesh(track(new THREE.BoxGeometry(1.06, 0.34, 0.08)), grilleDarkMat);
    grilleBox.position.set(0, 0.96, 2.34);
    bodyPivot.add(grilleBox);
    for (const sy of [0.87, 0.96, 1.05]) {
      const sl = new THREE.Mesh(track(new THREE.BoxGeometry(1.0, 0.03, 0.1)), chromeMat);
      sl.position.set(0, sy, 2.35);
      bodyPivot.add(sl);
    }

    const bullTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038, 0.038, 1.56, 8)), chromeMat);
    bullTop.rotation.z = Math.PI / 2;
    bullTop.position.set(0, 0.92, 2.5);
    const bullBot = bullTop.clone();
    bullBot.position.y = 0.62;
    const bullPostGeo = track(new THREE.CylinderGeometry(0.038, 0.038, 0.38, 8));
    for (const bx of [-0.46, 0.46]) {
      const bp = new THREE.Mesh(bullPostGeo, chromeMat);
      bp.position.set(bx, 0.77, 2.5);
      bodyPivot.add(bp);
    }
    const fBumper = new THREE.Mesh(track(new THREE.BoxGeometry(2.14, 0.28, 0.24)), trimMat);
    fBumper.position.set(0, 0.52, 2.34);
    const rBumper = fBumper.clone();
    rBumper.position.z = -2.34;
    bodyPivot.add(bullTop, bullBot, fBumper, rBumper);

    // Rear-mounted spare tire with painted hub cover
    const spare = new THREE.Mesh(track(new THREE.CylinderGeometry(0.39, 0.39, 0.24, 16)), tireMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0.28, 1.12, -2.44);
    const spareCover = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.24, 0.24, 0.26, 12)),
      paintMat
    );
    spareCover.rotation.x = Math.PI / 2;
    spareCover.position.set(0.28, 1.12, -2.44);
    bodyPivot.add(spare, spareCover);

    // Projectors, DRLs, amber signals, taillights & mirrors
    const suvHlGeo = track(new THREE.BoxGeometry(0.36, 0.19, 0.08));
    const suvDrlGeo = track(new THREE.BoxGeometry(0.38, 0.04, 0.09));
    const suvSigGeo = track(new THREE.BoxGeometry(0.1, 0.19, 0.09));
    const suvBlGeo = track(new THREE.BoxGeometry(0.34, 0.32, 0.08));
    const suvMirGeo = track(new THREE.BoxGeometry(0.2, 0.14, 0.12));
    for (const sx of [-1, 1]) {
      const hl = new THREE.Mesh(suvHlGeo, headlightMat);
      hl.position.set(sx * 0.72, 0.98, 2.35);
      const drl = new THREE.Mesh(suvDrlGeo, SHARED_DRL_MAT);
      drl.position.set(sx * 0.72, 0.86, 2.355);
      const sig = new THREE.Mesh(suvSigGeo, SHARED_AMBER_SIGNAL_MAT);
      sig.position.set(sx * 0.94, 0.98, 2.35);
      const bl = new THREE.Mesh(suvBlGeo, brakeLightMat);
      bl.position.set(sx * 0.82, 1.0, -2.35);
      const mirror = new THREE.Mesh(suvMirGeo, paintMat);
      mirror.position.set(sx * 1.1, 1.32, 0.86);
      bodyPivot.add(hl, drl, sig, bl, mirror);
    }

    // Kenyan plates + dual exhaust tips
    addLicensePlates(2.47, -2.47, 0.52, 0.54, false);
    const exGeo = track(new THREE.CylinderGeometry(0.04, 0.04, 0.26, 8));
    exGeo.rotateX(Math.PI / 2);
    for (const ex of [-0.62, 0.62]) {
      const tip = new THREE.Mesh(exGeo, chromeMat);
      tip.position.set(ex, 0.38, -2.42);
      bodyPivot.add(tip);
    }

    // Wipers, shark-fin antenna, CHMSL rear brake strip, side amber repeaters & wheel-well liners
    addWipers(1.27, 1.18, -0.34, 1.72);
    addSharkFin(2.0, -1.68);
    const suvChmsl = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.05, 0.06)), brakeLightMat);
    suvChmsl.position.set(0, 1.9, -1.94);
    bodyPivot.add(suvChmsl);
    const repGeo = track(new THREE.BoxGeometry(0.03, 0.04, 0.11));
    for (const sx of [-1, 1]) {
      const rep = new THREE.Mesh(repGeo, SHARED_AMBER_SIGNAL_MAT);
      rep.position.set(sx * 1.04, 0.96, 0.96);
      bodyPivot.add(rep);
    }
    addWheelWells(0.88, 0.45, 1.42, -1.42, 0.45);

    addWheel(-1.0, 0.45, 1.42, 0.45, 0.3, true);
    addWheel(1.0, 0.45, 1.42, 0.45, 0.3, true);
    addWheel(-1.0, 0.45, -1.42, 0.45, 0.3, false);
    addWheel(1.0, 0.45, -1.42, 0.45, 0.3, false);

    batchStaticGroup(bodyPivot, { cellSize: 500, disposables });

    return {
      root,
      bodyPivot,
      wheels,
      frontSteerPivots,
      headlightMat,
      brakeLightMat,
      radius: 2.1,
      disposables,
    };
  }

  // SEDAN & TAXI
  const isTaxi = type === 'taxi';
  addContactShadow(2.55, 5.25);

  let sidePaintMat: THREE.Material = paintMat;
  if (isTaxi) {
    const checkTex = track(createTaxiCheckTexture());
    sidePaintMat = trackPaint(
      new THREE.MeshPhysicalMaterial({
        map: checkTex,
        roughness: 0.22,
        metalness: 0.42,
        clearcoat: 0.9,
        clearcoatRoughness: 0.09,
      })
    );
  }

  const chassis = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.88, 0.6, 4.46)),
    [sidePaintMat, sidePaintMat, paintMat, trimMat, paintMat, paintMat]
  );
  chassis.position.set(0, 0.66, 0);
  setShadow(chassis);
  bodyPivot.add(chassis);

  // Subtle side rocker trim, fender arches & chrome door handles
  const sSkirtGeo = track(new THREE.BoxGeometry(0.06, 0.12, 2.08));
  const sHandleGeo = track(new THREE.BoxGeometry(0.04, 0.036, 0.16));
  for (const sx of [-1, 1]) {
    const sk = new THREE.Mesh(sSkirtGeo, trimMat);
    sk.position.set(sx * 0.95, 0.38, 0.01);
    bodyPivot.add(sk);
    for (const hz of [0.22, -0.68]) {
      const h = new THREE.Mesh(sHandleGeo, chromeMat);
      h.position.set(sx * 0.95, 0.84, hz);
      bodyPivot.add(h);
    }
  }

  // Visible 2-row interior inside smoked greenhouse
  addCabinInterior(0.86, 1.54, 0.18, -0.68, 2);

  // Main greenhouse glass box
  const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.64, 0.52, 1.88)), glassMat);
  cabin.position.set(0, 1.21, -0.18);
  setShadow(cabin);
  bodyPivot.add(cabin);

  // Sloped front windshield + rear fastback glass
  const fGlass = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 0.68, 0.07)), glassMat);
  fGlass.position.set(0, 1.19, 0.94);
  fGlass.rotation.x = -0.64;
  bodyPivot.add(fGlass);

  const rGlass = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 0.68, 0.07)), glassMat);
  rGlass.position.set(0, 1.19, -1.28);
  rGlass.rotation.x = 0.68;
  bodyPivot.add(rGlass);

  // Painted A-pillars, dark B-pillars, painted C-pillars
  const pillarA = track(new THREE.BoxGeometry(0.095, 0.72, 0.095));
  const pillarC = track(new THREE.BoxGeometry(0.11, 0.72, 0.11));
  for (const sx of [-0.79, 0.79]) {
    const ap = new THREE.Mesh(pillarA, paintMat);
    ap.position.set(sx, 1.19, 0.93);
    ap.rotation.x = -0.64;
    const cp = new THREE.Mesh(pillarC, paintMat);
    cp.position.set(sx, 1.19, -1.27);
    cp.rotation.x = 0.68;
    bodyPivot.add(ap, cp);
  }
  const bPillar = new THREE.Mesh(track(new THREE.BoxGeometry(1.68, 0.54, 0.11)), trimMat);
  bPillar.position.set(0, 1.21, -0.18);
  bodyPivot.add(bPillar);

  const roof = new THREE.Mesh(track(new THREE.BoxGeometry(1.62, 0.085, 1.88)), paintMat);
  roof.position.set(0, 1.49, -0.18);
  setShadow(roof);
  bodyPivot.add(roof);

  // Sculpted hood & subtle trunk deck lip spoiler
  const hood = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 0.09, 1.24)), paintMat);
  hood.position.set(0, 0.96, 1.54);
  hood.rotation.x = 0.075;
  bodyPivot.add(hood);

  const trunkLip = new THREE.Mesh(track(new THREE.BoxGeometry(1.74, 0.055, 0.18)), paintMat);
  trunkLip.position.set(0, 0.98, -2.12);
  trunkLip.rotation.x = 0.18;
  bodyPivot.add(trunkLip);

  // Front & rear bumpers + recessed grille with chrome slats & emblem
  const fBumper = new THREE.Mesh(track(new THREE.BoxGeometry(1.94, 0.24, 0.2)), trimMat);
  fBumper.position.set(0, 0.42, 2.24);
  const rBumper = fBumper.clone();
  rBumper.position.z = -2.24;
  const grille = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.23, 0.08)), grilleDarkMat);
  grille.position.set(0, 0.69, 2.23);
  bodyPivot.add(fBumper, rBumper, grille);

  for (const sy of [0.63, 0.69, 0.75]) {
    const sl = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.022, 0.095)), chromeMat);
    sl.position.set(0, sy, 2.24);
    bodyPivot.add(sl);
  }
  const emblem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 10)), chromeMat);
  emblem.rotation.x = Math.PI / 2;
  emblem.position.set(0, 0.69, 2.29);
  bodyPivot.add(emblem);

  // Side mirrors, dual-element projector headlights, DRLs, amber turn signals & tail light bars
  const sedHlGeo = track(new THREE.BoxGeometry(0.36, 0.15, 0.08));
  const sedDrlGeo = track(new THREE.BoxGeometry(0.4, 0.034, 0.09));
  const sedSigGeo = track(new THREE.BoxGeometry(0.09, 0.15, 0.09));
  const sedBlGeo = track(new THREE.BoxGeometry(0.46, 0.15, 0.08));
  const sedMirGeo = track(new THREE.BoxGeometry(0.18, 0.1, 0.1));
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(sedHlGeo, headlightMat);
    hl.position.set(sx * 0.66, 0.73, 2.25);
    const drl = new THREE.Mesh(sedDrlGeo, SHARED_DRL_MAT);
    drl.position.set(sx * 0.66, 0.635, 2.255);
    const sig = new THREE.Mesh(sedSigGeo, SHARED_AMBER_SIGNAL_MAT);
    sig.position.set(sx * 0.87, 0.73, 2.25);
    const bl = new THREE.Mesh(sedBlGeo, brakeLightMat);
    bl.position.set(sx * 0.65, 0.75, -2.25);
    const rSig = new THREE.Mesh(sedSigGeo, SHARED_AMBER_SIGNAL_MAT);
    rSig.position.set(sx * 0.89, 0.75, -2.25);
    const mirror = new THREE.Mesh(sedMirGeo, paintMat);
    mirror.position.set(sx * 0.99, 1.04, 0.66);
    bodyPivot.add(hl, drl, sig, bl, rSig, mirror);
  }
  // Center connecting chrome trunk trim bar
  const trunkBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 0.032, 0.06)), chromeMat);
  trunkBar.position.set(0, 0.75, -2.25);
  bodyPivot.add(trunkBar);

  // Dual exhaust tips + Kenyan license plates
  const sExGeo = track(new THREE.CylinderGeometry(0.036, 0.036, 0.24, 8));
  sExGeo.rotateX(Math.PI / 2);
  for (const ex of [-0.56, 0.56]) {
    const tip = new THREE.Mesh(sExGeo, chromeMat);
    tip.position.set(ex, 0.3, -2.31);
    bodyPivot.add(tip);
  }
  addLicensePlates(2.35, -2.35, 0.42, 0.44, isTaxi);

  // Crisp illuminated TAXI roof lightbox with readable label
  if (isTaxi) {
    const taxiSignTex = track(createTaxiRoofSignTexture());
    const signFaceMat = track(
      new THREE.MeshStandardMaterial({
        map: taxiSignTex,
        emissiveMap: taxiSignTex,
        emissive: new THREE.Color(0xfacc15),
        emissiveIntensity: 0.95,
        roughness: 0.24,
      })
    );
    const signSideMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: new THREE.Color(0xeab308),
        emissiveIntensity: 0.65,
        roughness: 0.28,
      })
    );
    const taxBox = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.74, 0.22, 0.28)),
      [signSideMat, signSideMat, signSideMat, trimMat, signFaceMat, signFaceMat]
    );
    taxBox.position.set(0, 1.64, -0.05);
    bodyPivot.add(taxBox);
  }

  // Wipers, roof shark-fin antenna, CHMSL high-mount brake strip, fender repeaters & wheel-well liners
  addWipers(0.99, 1.12, -0.64, 1.52);
  addSharkFin(1.53, -0.95);
  const sedChmsl = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.042, 0.05)), brakeLightMat);
  sedChmsl.position.set(0, 1.43, -1.16);
  bodyPivot.add(sedChmsl);
  const sRepGeo = track(new THREE.BoxGeometry(0.028, 0.034, 0.1));
  for (const sx of [-1, 1]) {
    const rep = new THREE.Mesh(sRepGeo, SHARED_AMBER_SIGNAL_MAT);
    rep.position.set(sx * 0.95, 0.78, 0.88);
    bodyPivot.add(rep);
  }
  addWheelWells(0.8, 0.36, 1.38, -1.36, 0.36);

  addWheel(-0.92, 0.36, 1.38, 0.36, 0.24, true);
  addWheel(0.92, 0.36, 1.38, 0.36, 0.24, true);
  addWheel(-0.92, 0.36, -1.36, 0.36, 0.24, false);
  addWheel(0.92, 0.36, -1.36, 0.36, 0.24, false);

  batchStaticGroup(bodyPivot, { cellSize: 500, disposables });

  return {
    root,
    bodyPivot,
    wheels,
    frontSteerPivots,
    headlightMat,
    brakeLightMat,
    radius: 1.9,
    disposables,
  };
}
