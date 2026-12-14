import * as THREE from 'three';
import type { WetSurfaceBinding } from '../environment/DayNightSystem';
import type { CollisionSystem } from '../physics/CollisionSystem';
import type { DistrictId, GraphicsQuality, StreetDef, StreetVec2 } from '../types';
import { registerAnisoTexture } from './AnisoRegistry';
import { SIDEWALK_HEIGHT } from './CityData';
import type { TextureLibrary } from './ProceduralTextures';
import { STREET_CATALOG } from './StreetCatalog';

export type EnvironmentalDetailTier = 'standard' | 'dense' | 'ultra';

export interface StreetChunk {
  districtId: DistrictId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  coreGroup: THREE.Group;
  detailGroup: THREE.Group;
  coreLoaded: boolean;
  detailLoaded: boolean;
}

export interface StreetNetworkBuildResult {
  group: THREE.Group;
  chunks: StreetChunk[];
  nightEmissiveMaterials: Array<{ mat: THREE.MeshStandardMaterial; maxIntensity: number }>;
  wetSurfaces: WetSurfaceBinding[];
  streetlightPositions: THREE.Vector3[];
  disposables: Array<{ dispose: () => void }>;
  updateStreaming: (focusX: number, focusZ: number, quality: GraphicsQuality) => void;
  applyQuality: (quality: GraphicsQuality, detailTier?: EnvironmentalDetailTier) => void;
}

interface RawGeoArrays {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

function createEmptyRawGeo(): RawGeoArrays {
  return { positions: [], normals: [], uvs: [], indices: [] };
}

function rawGeoToBuffer(raw: RawGeoArrays): THREE.BufferGeometry | null {
  if (raw.positions.length === 0 || raw.indices.length === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(raw.positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(raw.normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(raw.uvs, 2));
  g.setIndex(raw.indices);
  g.computeBoundingSphere();
  return g;
}

/**
 * Appends a continuous horizontal triangle-strip ribbon along polyline `pts` at elevation `y`.
 * Lateral offset `[leftOff, rightOff]` allows centering road carriageways OR flanking sidewalks cleanly.
 */
function appendRibbonStrip(
  out: RawGeoArrays,
  pts: readonly StreetVec2[],
  leftOff: number,
  rightOff: number,
  y: number,
  uvScaleU: number,
  uvScaleV: number
) {
  if (pts.length < 2) return;
  const baseVertex = out.positions.length / 3;
  let accumLen = 0;

  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const cur = pts[i];
    const next = pts[Math.min(pts.length - 1, i + 1)];

    if (i > 0) {
      accumLen += Math.hypot(cur.x - prev.x, cur.z - prev.z);
    }

    let dx0 = cur.x - prev.x;
    let dz0 = cur.z - prev.z;
    const l0 = Math.hypot(dx0, dz0);
    if (l0 > 1e-4) {
      dx0 /= l0;
      dz0 /= l0;
    }

    let dx1 = next.x - cur.x;
    let dz1 = next.z - cur.z;
    const l1 = Math.hypot(dx1, dz1);
    if (l1 > 1e-4) {
      dx1 /= l1;
      dz1 /= l1;
    }

    let tx = l0 > 1e-4 && l1 > 1e-4 ? dx0 + dx1 : l1 > 1e-4 ? dx1 : dx0;
    let tz = l0 > 1e-4 && l1 > 1e-4 ? dz0 + dz1 : l1 > 1e-4 ? dz1 : dz0;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;

    // Perpendicular vector to tangent in XZ plane: left = (tz, -tx)
    let nx = tz;
    let nz = -tx;
    if (l0 > 1e-4 && l1 > 1e-4) {
      const p0x = dz0;
      const p0z = -dx0;
      const dot = nx * p0x + nz * p0z;
      if (dot > 0.25) {
        const miter = Math.min(1.45, 1 / dot);
        nx *= miter;
        nz *= miter;
      }
    }

    out.positions.push(cur.x + nx * leftOff, y, cur.z + nz * leftOff);
    out.normals.push(0, 1, 0);
    out.uvs.push(leftOff * uvScaleU, accumLen * uvScaleV);

    out.positions.push(cur.x + nx * rightOff, y, cur.z + nz * rightOff);
    out.normals.push(0, 1, 0);
    out.uvs.push(rightOff * uvScaleU, accumLen * uvScaleV);
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const v0 = baseVertex + i * 2;
    const v1 = v0 + 1;
    const v2 = v0 + 2;
    const v3 = v0 + 3;
    out.indices.push(v0, v2, v1, v1, v2, v3);
  }
}

/** Appends a 3D raised rectangular box strip along a polyline (e.g. sidewalk slab or curb). */
function appendRaisedBoxStrip(
  out: RawGeoArrays,
  pts: readonly StreetVec2[],
  leftOff: number,
  rightOff: number,
  yBottom: number,
  yTop: number,
  uvScale = 0.25
) {
  if (pts.length < 2) return;
  // Top face
  appendRibbonStrip(out, pts, leftOff, rightOff, yTop, uvScale, uvScale);
  // Left & Right vertical curb walls
  const addWall = (off: number, flip: boolean) => {
    const base = out.positions.length / 3;
    let accum = 0;
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const cur = pts[i];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      if (i > 0) accum += Math.hypot(cur.x - prev.x, cur.z - prev.z);

      let dx = next.x - prev.x;
      let dz = next.z - prev.z;
      const dl = Math.hypot(dx, dz) || 1;
      dx /= dl;
      dz /= dl;
      const px = dz;
      const pz = -dx;
      const wx = cur.x + px * off;
      const wz = cur.z + pz * off;

      const wnx = flip ? -px : px;
      const wnz = flip ? -pz : pz;
      out.positions.push(wx, yTop, wz);
      out.normals.push(wnx, 0, wnz);
      out.uvs.push(accum * uvScale, 1);

      out.positions.push(wx, yBottom, wz);
      out.normals.push(wnx, 0, wnz);
      out.uvs.push(accum * uvScale, 0);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = base + i * 2;
      if (flip) {
        out.indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      } else {
        out.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  };
  addWall(leftOff, false);
  addWall(rightOff, true);
}

/** Appends a flat circular annulus ring (roundabout asphalt carriageway). */
function appendAnnulusRing(
  out: RawGeoArrays,
  cx: number,
  cz: number,
  innerR: number,
  outerR: number,
  y: number,
  segments = 36
) {
  const base = out.positions.length / 3;
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const arcU = (i / segments) * 6;
    out.positions.push(cx + ca * innerR, y, cz + sa * innerR);
    out.normals.push(0, 1, 0);
    out.uvs.push(0, arcU);
    out.positions.push(cx + ca * outerR, y, cz + sa * outerR);
    out.normals.push(0, 1, 0);
    out.uvs.push(1, arcU);
  }
  for (let i = 0; i < segments; i++) {
    const v0 = base + i * 2;
    out.indices.push(v0, v0 + 2, v0 + 1, v0 + 1, v0 + 2, v0 + 3);
  }
}

/** Appends a double-sided sign blade quad mapped to an atlas cell. */
function appendSignBladeQuad(
  out: RawGeoArrays,
  wx: number,
  wy: number,
  wz: number,
  rotY: number,
  w: number,
  h: number,
  u0: number,
  v0: number,
  u1: number,
  v1: number
) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cr = Math.cos(rotY);
  const sr = Math.sin(rotY);
  const pushSide = (sideSign: number) => {
    const base = out.positions.length / 3;
    const zOff = sideSign * 0.024;
    const nx = sr * sideSign;
    const nz = cr * sideSign;
    const corners: Array<[number, number, number, number]> = [
      [-hw, -hh, sideSign > 0 ? u0 : u1, v0],
      [hw, -hh, sideSign > 0 ? u1 : u0, v0],
      [hw, hh, sideSign > 0 ? u1 : u0, v1],
      [-hw, hh, sideSign > 0 ? u0 : u1, v1],
    ];
    for (const [lx, ly, cu, cv] of corners) {
      const gx = wx + lx * cr + zOff * sr;
      const gz = wz - lx * sr + zOff * cr;
      out.positions.push(gx, wy + ly, gz);
      out.normals.push(nx, 0, nz);
      out.uvs.push(cu, cv);
    }
    if (sideSign > 0) {
      out.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    } else {
      out.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  };
  pushSide(1);
  pushSide(-1);
}

const ATLAS_COLS = 4;
const ATLAS_ROWS = 16;
const ATLAS_CAPACITY = ATLAS_COLS * ATLAS_ROWS; // 64 blades per 1024x1024 atlas

function hierarchyBadgeColors(h: StreetDef['hierarchy']): { bg: string; accent: string } {
  switch (h) {
    case 'avenue':
    case 'flyover_access':
      return { bg: '#0f4c5c', accent: '#facc15' };
    case 'secondary':
    case 'connector':
      return { bg: '#14532d', accent: '#fde047' };
    case 'roundabout':
      return { bg: '#1e3a8a', accent: '#fbbf24' };
    case 'pedestrian':
      return { bg: '#7c2d12', accent: '#fdba74' };
    default:
      return { bg: '#1e293b', accent: '#38bdf8' };
  }
}

function createTurnArrowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 256);
  ctx.fillStyle = '#f8fafc';
  // Straight forward + subtle right turn shaft (crisp Kenyan road marking)
  ctx.fillRect(54, 88, 20, 152);
  ctx.beginPath();
  ctx.moveTo(64, 18);
  ctx.lineTo(106, 98);
  ctx.lineTo(22, 98);
  ctx.closePath();
  ctx.fill();
  const tex = registerAnisoTexture(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createMatatuTotemTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 22);
  ctx.fillRect(0, 108, 256, 20);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KENYA PSV · KSh 50', 128, 11);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.fillText('MATATU STAGE', 128, 56);
  ctx.fillStyle = '#fde047';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('BOARD HERE · SAFE BAY', 128, 86);
  const tex = registerAnisoTexture(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function buildStreetNetwork(
  textures: TextureLibrary,
  maxAnisotropy: number,
  enableShadows: boolean,
  collisions?: CollisionSystem
): StreetNetworkBuildResult {
  const group = new THREE.Group();
  group.name = 'MjiMkuuStreetNetwork';

  const nightEmissiveMaterials: Array<{ mat: THREE.MeshStandardMaterial; maxIntensity: number }> = [];
  const wetSurfaces: WetSurfaceBinding[] = [];
  const streetlightPositions: THREE.Vector3[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const chunks: StreetChunk[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const setShadow = (mesh: THREE.Object3D, cast = false, receive = true) => {
    mesh.castShadow = enableShadows && cast;
    mesh.receiveShadow = enableShadows && receive;
  };

  // --- Shared PBR road materials ---
  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.asphalt,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.08,
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.91,
      metalness: 0.04,
      envMapIntensity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const gravelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.asphalt,
      color: 0x6b6760,
      roughness: 0.96,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const paverMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.plazaTile,
      bumpMap: textures.plazaBump,
      bumpScale: 0.06,
      color: 0xd9cdb9,
      roughness: 0.78,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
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
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteWall,
      color: 0xbcb6aa,
      roughness: 0.9,
    })
  );
  const islandGrassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.grass,
      bumpMap: textures.grassBump,
      bumpScale: 0.08,
      roughness: 0.94,
    })
  );
  const yellowLineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    })
  );
  const whiteLineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.62,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    })
  );
  const arrowTex = createTurnArrowTexture(maxAnisotropy);
  disposables.push(arrowTex);
  const arrowMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: arrowTex,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.58,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    })
  );
  const darkMetalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.36, metalness: 0.8 }));
  const steelPostMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.82 }));
  const solarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x162447, roughness: 0.22, metalness: 0.72 }));
  const warmLampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe6b3,
      emissive: new THREE.Color(0xffbe4a),
      emissiveIntensity: 0.16,
      roughness: 0.3,
    })
  );
  const busGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e3a4c,
      roughness: 0.15,
      metalness: 0.7,
    })
  );

  wetSurfaces.push(
    {
      mat: asphaltMat,
      dryRoughness: 0.91,
      wetRoughness: 0.22,
      dryMetalness: 0.04,
      wetMetalness: 0.28,
      dryEnvIntensity: 0.85,
      wetEnvIntensity: 1.85,
      dryColorHex: 0xffffff,
      wetTintFactor: 0.68,
    },
    {
      mat: paverMat,
      dryRoughness: 0.78,
      wetRoughness: 0.28,
      dryMetalness: 0.04,
      wetMetalness: 0.2,
      dryEnvIntensity: 0.85,
      wetEnvIntensity: 1.6,
      dryColorHex: 0xd9cdb9,
      wetTintFactor: 0.78,
    }
  );
  nightEmissiveMaterials.push({ mat: warmLampMat, maxIntensity: 2.45 });

  // --- Pre-bake dynamic street-name sign atlases covering all ~345 streets ---
  const atlasMaterials: THREE.MeshStandardMaterial[] = [];
  const streetAtlasCoords = new Map<
    string,
    { atlasIdx: number; u0: number; v0: number; u1: number; v1: number }
  >();

  const numAtlases = Math.ceil(STREET_CATALOG.length / ATLAS_CAPACITY);
  for (let a = 0; a < numAtlases; a++) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 1024, 1024);

    const cellW = 1024 / ATLAS_COLS; // 256
    const cellH = 1024 / ATLAS_ROWS; // 64
    const start = a * ATLAS_CAPACITY;
    const end = Math.min(STREET_CATALOG.length, start + ATLAS_CAPACITY);

    for (let idx = start; idx < end; idx++) {
      const st = STREET_CATALOG[idx];
      const local = idx - start;
      const col = local % ATLAS_COLS;
      const row = Math.floor(local / ATLAS_COLS);
      const px = col * cellW;
      const py = row * cellH;
      const { bg, accent } = hierarchyBadgeColors(st.hierarchy);

      ctx.fillStyle = bg;
      ctx.fillRect(px + 2, py + 2, cellW - 4, cellH - 4);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(px + 4, py + 4, cellW - 8, cellH - 8);
      ctx.fillStyle = accent;
      ctx.fillRect(px + 6, py + 6, 8, cellH - 12);

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const label = st.name.toUpperCase();
      ctx.font = label.length > 22 ? '700 14px system-ui, sans-serif' : '700 17px system-ui, sans-serif';
      ctx.fillText(label, px + 20, py + cellH * 0.42, cellW - 28);

      ctx.fillStyle = accent;
      ctx.font = '600 11px system-ui, sans-serif';
      const sub = `${st.hierarchy.replace('_', ' ').toUpperCase()} · ${st.speedLimitKmh} KM/H`;
      ctx.fillText(sub, px + 20, py + cellH * 0.74, cellW - 28);

      const u0 = (px + 1) / 1024;
      const u1 = (px + cellW - 1) / 1024;
      // Canvas Y=0 is top; WebGL UV v=1 is top
      const v1 = 1 - (py + 1) / 1024;
      const v0 = 1 - (py + cellH - 1) / 1024;
      streetAtlasCoords.set(st.id, { atlasIdx: a, u0, v0, u1, v1 });
    }

    const tex = registerAnisoTexture(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = maxAnisotropy;
    disposables.push(tex);
    atlasMaterials.push(
      trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.14 }))
    );
  }

  // Reusable small primitive geometries
  const unitPlane = trackGeo(new THREE.PlaneGeometry(1, 1));
  const grateGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.036, 0.46));
  const manholeGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.44, 0.025, 10));
  const signPostGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.052, 3.05, 6));
  signPostGeo.translate(0, 1.525, 0);

  const lampPoleGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.13, 6.8, 6));
  lampPoleGeo.translate(0, 3.4, 0);
  const lampArmGeo = trackGeo(new THREE.BoxGeometry(1.85, 0.09, 0.11));
  lampArmGeo.translate(0.9, 6.72, 0);
  const lampBulbGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.15, 0.32));
  lampBulbGeo.translate(1.65, 6.62, 0);
  const lampSolarGeo = trackGeo(new THREE.BoxGeometry(0.85, 0.06, 0.55));
  lampSolarGeo.translate(0.15, 7.05, 0);

  // Bus Stage shelter & totem geometry
  const stageBackGeo = trackGeo(new THREE.BoxGeometry(4.4, 2.2, 0.12));
  const stageRoofGeo = trackGeo(new THREE.BoxGeometry(4.9, 0.16, 1.95));
  const stageStripeGeo = trackGeo(new THREE.BoxGeometry(4.92, 0.18, 0.1));
  const stagePostGeo = trackGeo(new THREE.BoxGeometry(0.11, 2.32, 0.11));
  const stageBenchGeo = trackGeo(new THREE.BoxGeometry(3.3, 0.1, 0.52));
  const stageLampGeo = trackGeo(new THREE.BoxGeometry(3.5, 0.08, 0.18));
  const stageTotemPostGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 2.85, 8));
  const stageTotemSignGeo = trackGeo(new THREE.BoxGeometry(1.18, 0.6, 0.08));
  const stageBayBorderGeo = trackGeo(new THREE.BoxGeometry(6.8, 0.018, 0.22));
  const stageGuardGeo = trackGeo(new THREE.BoxGeometry(3.8, 0.07, 0.07));
  const stageGuardPostGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.88, 6));
  const stageTotemTex = createMatatuTotemTexture(maxAnisotropy);
  disposables.push(stageTotemTex);
  const stageTotemMat = trackMat(
    new THREE.MeshStandardMaterial({ map: stageTotemTex, roughness: 0.42, metalness: 0.12 })
  );

  // Kenyan urban street-life geometries & materials (instanced per district for high FPS)
  const dukaBodyGeo = trackGeo(new THREE.BoxGeometry(2.6, 2.38, 1.85));
  dukaBodyGeo.translate(0, 1.19, 0);
  const dukaShopFaceGeo = trackGeo(new THREE.PlaneGeometry(2.22, 1.54));
  dukaShopFaceGeo.translate(0, 1.38, 0.94);
  const dukaAwningGeo = trackGeo(new THREE.BoxGeometry(2.85, 0.16, 1.25));
  dukaAwningGeo.translate(0, 2.28, 1.05);
  const dukaSignGeo = trackGeo(new THREE.BoxGeometry(2.66, 0.32, 0.16));
  dukaSignGeo.translate(0, 2.52, 0.92);
  const dukaCounterGeo = trackGeo(new THREE.BoxGeometry(2.3, 0.12, 0.55));
  dukaCounterGeo.translate(0, 0.88, 0.96);

  const mpesaBodyGeo = trackGeo(new THREE.BoxGeometry(1.42, 2.22, 1.38));
  mpesaBodyGeo.translate(0, 1.11, 0);
  const mpesaHeaderGeo = trackGeo(new THREE.BoxGeometry(1.5, 0.34, 1.46));
  mpesaHeaderGeo.translate(0, 2.18, 0);

  const stallPostGeo = trackGeo(new THREE.BoxGeometry(2.2, 2.1, 1.55));
  stallPostGeo.translate(0, 1.05, 0);
  const stallCanopyGeo = trackGeo(new THREE.BoxGeometry(2.55, 0.14, 1.9));
  stallCanopyGeo.translate(0, 2.16, 0);

  const benchSeatGeo = trackGeo(new THREE.BoxGeometry(1.85, 0.1, 0.52));
  benchSeatGeo.translate(0, 0.48, 0);
  const benchBackGeo = trackGeo(new THREE.BoxGeometry(1.85, 0.36, 0.08));
  benchBackGeo.translate(0, 0.72, -0.22);

  const binBodyGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.21, 0.82, 8));
  binBodyGeo.translate(0, 0.41, 0);
  const planterPotGeo = trackGeo(new THREE.BoxGeometry(1.18, 0.52, 1.18));
  planterPotGeo.translate(0, 0.26, 0);
  const planterBushGeo = trackGeo(new THREE.DodecahedronGeometry(0.62, 0));
  planterBushGeo.translate(0, 0.76, 0);

  const dukaWallMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.woodPlank, color: 0xe7dcc8, roughness: 0.82 }));
  const dukaShopFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.shopfrontBay,
      emissiveMap: textures.shopfrontEmissive,
      emissive: new THREE.Color(0xffe1ad),
      emissiveIntensity: 0.14,
      roughness: 0.28,
      metalness: 0.22,
    })
  );
  nightEmissiveMaterials.push({ mat: dukaShopFaceMat, maxIntensity: 0.92 });
  const dukaSignMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.52, metalness: 0.1 }));
  const dukaAwningRedMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.dukaAwningRed, roughness: 0.65 }));
  const dukaAwningGreenMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.dukaAwningGreen, roughness: 0.65 }));
  const dukaAwningBlueMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.dukaAwningBlue, roughness: 0.65 }));
  const mpesaGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45, metalness: 0.12 }));
  const mpesaRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.18 }));
  const benchWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.78 }));
  const binGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55, metalness: 0.18 }));
  const planterSoilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9c8f7b, roughness: 0.9 }));
  const shrubLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2d6a36, roughness: 0.85 }));

  const scalableDetailMeshes: Array<{ mesh: THREE.InstancedMesh; maxCount: number }> = [];

  // Speed limit texture cache
  const speedTexCache = new Map<number, THREE.CanvasTexture>();
  const getSpeedSignMat = (limit: number): THREE.MeshStandardMaterial => {
    let tex = speedTexCache.get(limit);
    if (!tex) {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(64, 64, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(64, 64, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.font = '800 46px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(limit), 64, 66);
      tex = registerAnisoTexture(new THREE.CanvasTexture(c));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = maxAnisotropy;
      disposables.push(tex);
      speedTexCache.set(limit, tex);
    }
    return trackMat(
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, side: THREE.DoubleSide })
    );
  };
  const speedDiscGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 16));
  speedDiscGeo.rotateX(Math.PI / 2);

  const allColliders = collisions ? collisions.getAll() : [];
  const isSpotClear = (wx: number, wz: number, pad: number): boolean => {
    if (allColliders.length === 0) return true;
    for (let i = 0; i < allColliders.length; i++) {
      const c = allColliders[i];
      if (wx >= c.minX - pad && wx <= c.maxX + pad && wz >= c.minZ - pad && wz <= c.maxZ + pad) {
        return false;
      }
    }
    return true;
  };

  // Group catalog by district
  const byDistrict = new Map<DistrictId, StreetDef[]>();
  for (const st of STREET_CATALOG) {
    let list = byDistrict.get(st.districtId);
    if (!list) {
      list = [];
      byDistrict.set(st.districtId, list);
    }
    list.push(st);
  }

  const dummy = new THREE.Object3D();
  const detailGroups: THREE.Group[] = [];

  for (const [districtId, streets] of byDistrict.entries()) {
    const coreGroup = new THREE.Group();
    coreGroup.name = `StreetCore_${districtId}`;
    const detailGroup = new THREE.Group();
    detailGroup.name = `StreetDetail_${districtId}`;
    detailGroups.push(detailGroup);

    const asphaltRaw = createEmptyRawGeo();
    const gravelRaw = createEmptyRawGeo();
    const paverRaw = createEmptyRawGeo();
    const sidewalkRaw = createEmptyRawGeo();
    const curbRaw = createEmptyRawGeo();
    const bladeRawPerAtlas = atlasMaterials.map(() => createEmptyRawGeo());

    const dashMatrices: THREE.Matrix4[] = [];
    const whiteLineMatrices: THREE.Matrix4[] = [];
    const arrowMatrices: THREE.Matrix4[] = [];
    const grateMatrices: THREE.Matrix4[] = [];
    const manholeMatrices: THREE.Matrix4[] = [];
    const signPostMatrices: THREE.Matrix4[] = [];
    const lampMatrices: THREE.Matrix4[] = [];
    const dukaRedMatrices: THREE.Matrix4[] = [];
    const dukaGreenMatrices: THREE.Matrix4[] = [];
    const dukaBlueMatrices: THREE.Matrix4[] = [];
    const mpesaMatrices: THREE.Matrix4[] = [];
    const stallMatrices: THREE.Matrix4[] = [];
    const benchMatrices: THREE.Matrix4[] = [];
    const binMatrices: THREE.Matrix4[] = [];
    const planterMatrices: THREE.Matrix4[] = [];
    const speedDiscSpots: Array<{ x: number; y: number; z: number; rotY: number; limit: number }> = [];

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    const expandBounds = (x: number, z: number, pad = 12) => {
      if (x - pad < minX) minX = x - pad;
      if (x + pad > maxX) maxX = x + pad;
      if (z - pad < minZ) minZ = z - pad;
      if (z + pad > maxZ) maxZ = z + pad;
    };

    for (const st of streets) {
      for (const p of st.points) expandBounds(p.x, p.z);
      if (st.roundabout) {
        expandBounds(st.roundabout.center.x, st.roundabout.center.z, st.roundabout.outerRadius + 6);
      }

      const hw = st.width * 0.5;
      const yRoad = st.onSidewalkPad
        ? SIDEWALK_HEIGHT + 0.024
        : st.elevationY > 2
        ? st.elevationY + 0.02
        : st.hierarchy === 'avenue' || st.hierarchy === 'connector'
        ? 0.011
        : 0.015;

      // 1) Roundabout ring & landscaped central island
      if (st.roundabout && !st.legacyBuilt) {
        const rb = st.roundabout;
        appendAnnulusRing(asphaltRaw, rb.center.x, rb.center.z, rb.innerRadius, rb.outerRadius, 0.016, 36);
        // Inner curb + landscaped island mound
        const islandCurb = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(rb.innerRadius + 0.35, rb.innerRadius + 0.55, 0.28, 28)),
          curbMat
        );
        islandCurb.position.set(rb.center.x, 0.14, rb.center.z);
        setShadow(islandCurb, false, true);
        coreGroup.add(islandCurb);

        const islandTop = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(Math.max(1.8, rb.innerRadius - 0.6), rb.innerRadius + 0.1, 0.34, 24)),
          islandGrassMat
        );
        islandTop.position.set(rb.center.x, 0.2, rb.center.z);
        setShadow(islandTop, false, true);
        coreGroup.add(islandTop);

        // Central roundabout bollard/beacon column
        const monument = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.45, 0.72, 2.8, 10)),
          curbMat
        );
        monument.position.set(rb.center.x, 1.6, rb.center.z);
        coreGroup.add(monument);
        const capGlow = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.25, 10)), warmLampMat);
        capGlow.position.set(rb.center.x, 3.05, rb.center.z);
        detailGroup.add(capGlow);

        // Circular dashed lane divider around roundabout midpoint
        const midR = (rb.innerRadius + rb.outerRadius) * 0.5;
        const dashCount = 20;
        for (let d = 0; d < dashCount; d++) {
          const a = (d / dashCount) * Math.PI * 2;
          dummy.position.set(rb.center.x + Math.cos(a) * midR, 0.025, rb.center.z + Math.sin(a) * midR);
          dummy.rotation.set(-Math.PI / 2, 0, -a);
          dummy.scale.set(0.22, 1.5, 1);
          dummy.updateMatrix();
          whiteLineMatrices.push(dummy.matrix.clone());
        }
      }

      // 2) Carriageway / Walkway Ribbon + Sidewalks + Curbs (skip duplicate asphalt if legacyBuilt)
      if (!st.roundabout && !st.legacyBuilt && st.points.length >= 2) {
        const targetRaw =
          st.surfaceStyle === 'paver'
            ? paverRaw
            : st.surfaceStyle === 'gravel_lane'
            ? gravelRaw
            : asphaltRaw;
        appendRibbonStrip(targetRaw, st.points, -hw, hw, yRoad, 0.14, 0.11);

        if (st.hasSidewalks && !st.onSidewalkPad && st.elevationY < 1) {
          const swWidth = st.hierarchy === 'avenue' ? 2.2 : st.hierarchy === 'secondary' ? 1.8 : 1.4;
          appendRaisedBoxStrip(sidewalkRaw, st.points, -hw - swWidth, -hw - 0.18, 0, SIDEWALK_HEIGHT, 0.25);
          appendRaisedBoxStrip(sidewalkRaw, st.points, hw + 0.18, hw + swWidth, 0, SIDEWALK_HEIGHT, 0.25);
          appendRaisedBoxStrip(curbRaw, st.points, -hw - 0.2, -hw, 0, SIDEWALK_HEIGHT + 0.015, 0.35);
          appendRaisedBoxStrip(curbRaw, st.points, hw, hw + 0.2, 0, SIDEWALK_HEIGHT + 0.015, 0.35);
        } else if (st.isPedestrianOnly && !st.onSidewalkPad) {
          appendRaisedBoxStrip(curbRaw, st.points, -hw - 0.22, -hw, 0, 0.07, 0.35);
          appendRaisedBoxStrip(curbRaw, st.points, hw, hw + 0.22, 0, 0.07, 0.35);
        }
      }

      // 3) Road Markings, Zebras, Drainage, Parking, Lights & Street-Name Signs
      if (!st.roundabout && st.points.length >= 2) {
        const pStart = st.points[0];
        const pEnd = st.points[st.points.length - 1];
        const totalSegs = st.points.length - 1;
        const yMark = yRoad + 0.012;

        // Place municipal street-name sign near start & end corners of non-pad ground streets (and start of pad lanes)
        const atlasInfo = streetAtlasCoords.get(st.id);
        if (atlasInfo) {
          const addSignAt = (ptA: StreetVec2, ptB: StreetVec2) => {
            const dx = ptB.x - ptA.x;
            const dz = ptB.z - ptA.z;
            const len = Math.hypot(dx, dz) || 1;
            const ux = dx / len;
            const uz = dz / len;
            const inset = Math.min(8.5, len * 0.22);
            const px = ptA.x + ux * inset + uz * (hw + 0.85);
            const pz = ptA.z + uz * inset - ux * (hw + 0.85);
            const baseY = st.elevationY > 2 ? st.elevationY : SIDEWALK_HEIGHT;
            const rotY = Math.atan2(dx, dz);

            dummy.position.set(px, baseY, pz);
            dummy.rotation.set(0, rotY, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            signPostMatrices.push(dummy.matrix.clone());

            appendSignBladeQuad(
              bladeRawPerAtlas[atlasInfo.atlasIdx],
              px,
              baseY + 2.75,
              pz,
              rotY,
              1.68,
              0.42,
              atlasInfo.u0,
              atlasInfo.v0,
              atlasInfo.u1,
              atlasInfo.v1
            );

            if (!st.isPedestrianOnly && st.hierarchy !== 'local_lane' && st.hierarchy !== 'service') {
              speedDiscSpots.push({
                x: px,
                y: baseY + 2.18,
                z: pz,
                rotY,
                limit: st.speedLimitKmh,
              });
            }
          };

          addSignAt(pStart, st.points[1]);
          if (Math.hypot(pEnd.x - pStart.x, pEnd.z - pStart.z) > 48) {
            addSignAt(pEnd, st.points[totalSegs - 1]);
          }
        }

        // Markings, lights & drains for newly built carriageways
        if (!st.legacyBuilt && !st.isPedestrianOnly) {
          for (let i = 0; i < totalSegs; i++) {
            const a = st.points[i];
            const b = st.points[i + 1];
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const segLen = Math.hypot(dx, dz);
            if (segLen < 2) continue;
            const ux = dx / segLen;
            const uz = dz / segLen;
            const yaw = Math.atan2(dx, dz);

            // Center dashed line + white edge shoulder stripes (for roads >= 7.2m wide)
            if (st.width >= 7.2) {
              for (let s = 3.5; s < segLen - 3.5; s += 7.0) {
                const mx = a.x + ux * s;
                const mz = a.z + uz * s;
                dummy.position.set(mx, yMark, mz);
                dummy.rotation.set(-Math.PI / 2, 0, yaw);
                dummy.scale.set(0.22, 3.0, 1);
                dummy.updateMatrix();
                dashMatrices.push(dummy.matrix.clone());
              }
            }

            if (st.width >= 9.0) {
              const edgeOff = hw - 0.45;
              for (const side of [-1, 1]) {
                dummy.position.set(
                  (a.x + b.x) * 0.5 + uz * side * edgeOff,
                  yMark,
                  (a.z + b.z) * 0.5 - ux * side * edgeOff
                );
                dummy.rotation.set(-Math.PI / 2, 0, yaw);
                dummy.scale.set(0.18, Math.max(1, segLen - 4), 1);
                dummy.updateMatrix();
                whiteLineMatrices.push(dummy.matrix.clone());
              }
            }

            // Zebra crosswalks & directional turn arrows at ends of avenues/secondary roads
            if (segLen >= 28 && st.width >= 8.0 && (i === 0 || i === totalSegs - 1)) {
              const endS = i === 0 ? 6.5 : segLen - 6.5;
              const zx = a.x + ux * endS;
              const zz = a.z + uz * endS;
              const zWidth = Math.min(st.width - 1.6, 8.4);
              for (let k = -zWidth * 0.45; k <= zWidth * 0.45; k += 1.3) {
                dummy.position.set(zx + uz * k, yMark + 0.002, zz - ux * k);
                dummy.rotation.set(-Math.PI / 2, 0, yaw);
                dummy.scale.set(0.55, 2.2, 1);
                dummy.updateMatrix();
                whiteLineMatrices.push(dummy.matrix.clone());
              }
              // Turn arrow ahead of crosswalk
              if (segLen >= 34) {
                const arS = i === 0 ? 12 : segLen - 12;
                const arrowYaw = i === 0 ? yaw : yaw + Math.PI;
                dummy.position.set(
                  a.x + ux * arS + uz * (hw * 0.42),
                  yMark + 0.002,
                  a.z + uz * arS - ux * (hw * 0.42)
                );
                dummy.rotation.set(-Math.PI / 2, 0, arrowYaw);
                dummy.scale.set(1.3, 2.8, 1);
                dummy.updateMatrix();
                arrowMatrices.push(dummy.matrix.clone());
              }
            }

            // Storm drainage grates, manholes & solar streetlights
            if (!st.onSidewalkPad && st.elevationY < 1) {
              for (let s = 18; s < segLen - 14; s += 36) {
                const mx = a.x + ux * s;
                const mz = a.z + uz * s;
                dummy.position.set(mx + uz * (hw - 0.55), yRoad + 0.01, mz - ux * (hw - 0.55));
                dummy.rotation.set(0, yaw, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                grateMatrices.push(dummy.matrix.clone());

                dummy.position.set(mx - uz * 1.4, yRoad + 0.01, mz + ux * 1.4);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                manholeMatrices.push(dummy.matrix.clone());

                if (st.hasSidewalks && (s === 18 || s % 72 === 18)) {
                  const side = Math.round(s / 36) % 2 === 0 ? 1 : -1;
                  const lx = mx + uz * side * (hw + 0.72);
                  const lz = mz - ux * side * (hw + 0.72);
                  const lampRot = Math.atan2(-uz * side, ux * side);
                  dummy.position.set(lx, SIDEWALK_HEIGHT, lz);
                  dummy.rotation.set(0, lampRot, 0);
                  dummy.scale.set(1, 1, 1);
                  dummy.updateMatrix();
                  lampMatrices.push(dummy.matrix.clone());
                  streetlightPositions.push(new THREE.Vector3(lx, 6.4, lz));
                }

                // Kenyan sidewalk street life (dukas, M-Pesa kiosks, stalls, benches, bins, planters, parking bays)
                if (st.hasSidewalks && !st.busStageName && s % 36 === 18) {
                  const swCenterDist = hw + 1.55;
                  const propSide = (Math.round(s / 18) + i) % 2 === 0 ? 1 : -1;
                  const px = mx + uz * propSide * swCenterDist;
                  const pz = mz - ux * propSide * swCenterDist;
                  const faceRoadYaw = Math.atan2(-uz * propSide, ux * propSide);

                  const hash = Math.abs(Math.round(px * 13 + pz * 29)) % 12;
                  if (hash === 0 || hash === 1) {
                    if (isSpotClear(px, pz, 1.9)) {
                      dummy.position.set(px, SIDEWALK_HEIGHT, pz);
                      dummy.rotation.set(0, faceRoadYaw, 0);
                      dummy.scale.set(1, 1, 1);
                      dummy.updateMatrix();
                      if (hash === 0) dukaRedMatrices.push(dummy.matrix.clone());
                      else dukaGreenMatrices.push(dummy.matrix.clone());
                    }
                  } else if (hash === 2) {
                    if (isSpotClear(px, pz, 1.35)) {
                      dummy.position.set(px, SIDEWALK_HEIGHT, pz);
                      dummy.rotation.set(0, faceRoadYaw, 0);
                      dummy.scale.set(1, 1, 1);
                      dummy.updateMatrix();
                      mpesaMatrices.push(dummy.matrix.clone());
                    }
                  } else if (hash === 3) {
                    if (isSpotClear(px, pz, 1.65)) {
                      dummy.position.set(px, SIDEWALK_HEIGHT, pz);
                      dummy.rotation.set(0, faceRoadYaw, 0);
                      dummy.scale.set(1, 1, 1);
                      dummy.updateMatrix();
                      stallMatrices.push(dummy.matrix.clone());
                    }
                  } else if (hash === 4 || hash === 5) {
                    if (isSpotClear(px, pz, 1.15)) {
                      dummy.position.set(px, SIDEWALK_HEIGHT, pz);
                      dummy.rotation.set(0, faceRoadYaw, 0);
                      dummy.scale.set(1, 1, 1);
                      dummy.updateMatrix();
                      benchMatrices.push(dummy.matrix.clone());
                    }
                  } else if (hash === 6 || hash === 7) {
                    if (isSpotClear(px, pz, 0.7)) {
                      dummy.position.set(px, SIDEWALK_HEIGHT, pz);
                      dummy.rotation.set(0, 0, 0);
                      dummy.scale.set(1, 1, 1);
                      dummy.updateMatrix();
                      binMatrices.push(dummy.matrix.clone());
                    }
                  } else if (hash === 8 || hash === 9) {
                    if (isSpotClear(px, pz, 0.9)) {
                      dummy.position.set(px, SIDEWALK_HEIGHT, pz);
                      dummy.rotation.set(0, yaw, 0);
                      dummy.scale.set(1, 1, 1);
                      dummy.updateMatrix();
                      planterMatrices.push(dummy.matrix.clone());
                    }
                  } else if (hash === 10 && st.hierarchy !== 'local_lane') {
                    if (isSpotClear(px, pz, 1.9)) {
                      dummy.position.set(px, SIDEWALK_HEIGHT, pz);
                      dummy.rotation.set(0, faceRoadYaw, 0);
                      dummy.scale.set(1, 1, 1);
                      dummy.updateMatrix();
                      dukaBlueMatrices.push(dummy.matrix.clone());
                    }
                  }

                  // Marked curbside parking bay stripes on wide avenues & commercial secondary streets
                  if (st.width >= 9.0 && hash % 3 === 0) {
                    const bayX = mx - uz * propSide * (hw - 1.15);
                    const bayZ = mz + ux * propSide * (hw - 1.15);
                    dummy.position.set(bayX, yMark + 0.002, bayZ);
                    dummy.rotation.set(-Math.PI / 2, 0, yaw);
                    dummy.scale.set(0.14, 4.4, 1);
                    dummy.updateMatrix();
                    whiteLineMatrices.push(dummy.matrix.clone());
                  }
                }
              }
            }
          }

          // Upgraded Kenyan Matatu Stage shelter, bench, totem sign & PSV yellow bay when busStageName is defined
          if (st.busStageName && !st.onSidewalkPad && st.elevationY < 1) {
            const pA = st.points[0];
            const pB = st.points[Math.min(1, totalSegs)];
            const dx = pB.x - pA.x;
            const dz = pB.z - pA.z;
            const segL = Math.hypot(dx, dz) || 1;
            const ux = dx / segL;
            const uz = dz / segL;
            const sDist = Math.min(segL * 0.45, 22);
            const bx = pA.x + ux * sDist - uz * (hw + 1.55);
            const bz = pA.z + uz * sDist + ux * (hw + 1.55);
            const rotY = Math.atan2(uz, -ux);

            const sh = new THREE.Group();
            sh.position.set(bx, SIDEWALK_HEIGHT, bz);
            sh.rotation.y = rotY;
            const back = new THREE.Mesh(stageBackGeo, busGlassMat);
            back.position.set(0, 1.18, -0.68);
            const postL = new THREE.Mesh(stagePostGeo, darkMetalMat);
            postL.position.set(-2.22, 1.16, -0.68);
            const postR = new THREE.Mesh(stagePostGeo, darkMetalMat);
            postR.position.set(2.22, 1.16, -0.68);
            const bench = new THREE.Mesh(stageBenchGeo, benchWoodMat);
            bench.position.set(0, 0.46, -0.18);
            const roof = new THREE.Mesh(stageRoofGeo, darkMetalMat);
            roof.position.set(0, 2.38, 0.05);
            const stripe = new THREE.Mesh(stageStripeGeo, yellowLineMat);
            stripe.position.set(0, 2.38, 1.0);
            const lampBar = new THREE.Mesh(stageLampGeo, warmLampMat);
            lampBar.position.set(0, 2.26, 0.15);
            const guardRail = new THREE.Mesh(stageGuardGeo, steelPostMat);
            guardRail.position.set(-0.2, 0.85, 0.82);
            const gpL = new THREE.Mesh(stageGuardPostGeo, steelPostMat);
            gpL.position.set(-1.95, 0.44, 0.82);
            const gpR = new THREE.Mesh(stageGuardPostGeo, steelPostMat);
            gpR.position.set(1.55, 0.44, 0.82);

            // Kenyan green & yellow Matatu Stage Totem alongside shelter
            const totemPost = new THREE.Mesh(stageTotemPostGeo, steelPostMat);
            totemPost.position.set(2.75, 1.425, 0.42);
            const totemSign = new THREE.Mesh(stageTotemSignGeo, stageTotemMat);
            totemSign.position.set(2.75, 2.55, 0.42);
            sh.add(back, postL, postR, bench, roof, stripe, lampBar, guardRail, gpL, gpR, totemPost, totemSign);
            detailGroup.add(sh);

            // Road PSV Bay yellow box stripes aligned at curbside stop lane
            const bayGroup = new THREE.Group();
            bayGroup.position.set(bx + uz * 3.1, yRoad + 0.014, bz - ux * 3.1);
            bayGroup.rotation.y = rotY;
            const bayOuter = new THREE.Mesh(stageBayBorderGeo, yellowLineMat);
            bayOuter.position.set(0, 0, -1.05);
            const bayInner = new THREE.Mesh(stageBayBorderGeo, yellowLineMat);
            bayInner.position.set(0, 0, 1.05);
            bayGroup.add(bayOuter, bayInner);
            coreGroup.add(bayGroup);
          }
        }
      }
    }

    // Flush merged static meshes into Core Group
    const flushRaw = (raw: RawGeoArrays, mat: THREE.Material, receiveOnly = true) => {
      const geo = rawGeoToBuffer(raw);
      if (!geo) return;
      trackGeo(geo);
      const m = new THREE.Mesh(geo, mat);
      setShadow(m, false, receiveOnly);
      coreGroup.add(m);
    };
    flushRaw(asphaltRaw, asphaltMat);
    flushRaw(gravelRaw, gravelMat);
    flushRaw(paverRaw, paverMat);
    flushRaw(sidewalkRaw, sidewalkMat);
    flushRaw(curbRaw, curbMat);

    // Flush instanced surface markings & furniture
    const pushInst = (
      parent: THREE.Group,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      matrices: THREE.Matrix4[],
      scalable = false
    ) => {
      if (matrices.length === 0) return;
      const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
      for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i]);
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      parent.add(inst);
      if (scalable) {
        scalableDetailMeshes.push({ mesh: inst, maxCount: matrices.length });
      }
    };

    // Keep dashes & white crosswalks in coreGroup (clean navigation readability); grates, manholes, lights, signs, street life in detailGroup
    pushInst(coreGroup, unitPlane, yellowLineMat, dashMatrices);
    pushInst(coreGroup, unitPlane, whiteLineMat, whiteLineMatrices);
    pushInst(coreGroup, unitPlane, arrowMat, arrowMatrices);

    pushInst(detailGroup, grateGeo, darkMetalMat, grateMatrices, true);
    pushInst(detailGroup, manholeGeo, darkMetalMat, manholeMatrices, true);
    pushInst(detailGroup, signPostGeo, steelPostMat, signPostMatrices);

    const allDukaMatrices = [...dukaRedMatrices, ...dukaGreenMatrices, ...dukaBlueMatrices];
    if (allDukaMatrices.length > 0) {
      pushInst(detailGroup, dukaBodyGeo, dukaWallMat, allDukaMatrices, true);
      pushInst(detailGroup, dukaShopFaceGeo, dukaShopFaceMat, allDukaMatrices, true);
      pushInst(detailGroup, dukaSignGeo, dukaSignMat, allDukaMatrices, true);
      pushInst(detailGroup, dukaCounterGeo, benchWoodMat, allDukaMatrices, true);
    }
    if (dukaRedMatrices.length > 0) {
      pushInst(detailGroup, dukaAwningGeo, dukaAwningRedMat, dukaRedMatrices, true);
    }
    if (dukaGreenMatrices.length > 0) {
      pushInst(detailGroup, dukaAwningGeo, dukaAwningGreenMat, dukaGreenMatrices, true);
    }
    if (dukaBlueMatrices.length > 0) {
      pushInst(detailGroup, dukaAwningGeo, dukaAwningBlueMat, dukaBlueMatrices, true);
    }
    if (mpesaMatrices.length > 0) {
      pushInst(detailGroup, mpesaBodyGeo, mpesaGreenMat, mpesaMatrices, true);
      pushInst(detailGroup, mpesaHeaderGeo, mpesaRedMat, mpesaMatrices, true);
    }
    if (stallMatrices.length > 0) {
      pushInst(detailGroup, stallPostGeo, benchWoodMat, stallMatrices, true);
      pushInst(detailGroup, stallCanopyGeo, dukaAwningRedMat, stallMatrices, true);
    }
    if (benchMatrices.length > 0) {
      pushInst(detailGroup, benchSeatGeo, benchWoodMat, benchMatrices, true);
      pushInst(detailGroup, benchBackGeo, darkMetalMat, benchMatrices, true);
    }
    if (binMatrices.length > 0) {
      pushInst(detailGroup, binBodyGeo, binGreenMat, binMatrices, true);
    }
    if (planterMatrices.length > 0) {
      pushInst(detailGroup, planterPotGeo, planterSoilMat, planterMatrices, true);
      pushInst(detailGroup, planterBushGeo, shrubLeafMat, planterMatrices, true);
    }

    if (lampMatrices.length > 0) {
      pushInst(detailGroup, lampPoleGeo, darkMetalMat, lampMatrices);
      pushInst(detailGroup, lampArmGeo, darkMetalMat, lampMatrices);
      pushInst(detailGroup, lampBulbGeo, warmLampMat, lampMatrices);
      pushInst(detailGroup, lampSolarGeo, solarMat, lampMatrices);
    }

    // Flush merged sign blades per atlas
    for (let a = 0; a < atlasMaterials.length; a++) {
      const bGeo = rawGeoToBuffer(bladeRawPerAtlas[a]);
      if (!bGeo) continue;
      trackGeo(bGeo);
      const bladeMesh = new THREE.Mesh(bGeo, atlasMaterials[a]);
      detailGroup.add(bladeMesh);
    }

    // Flush speed discs grouped by limit
    const discsByLimit = new Map<number, THREE.Matrix4[]>();
    for (const sp of speedDiscSpots) {
      let arr = discsByLimit.get(sp.limit);
      if (!arr) {
        arr = [];
        discsByLimit.set(sp.limit, arr);
      }
      dummy.position.set(sp.x, sp.y, sp.z);
      dummy.rotation.set(0, sp.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      arr.push(dummy.matrix.clone());
    }
    for (const [limit, mats] of discsByLimit.entries()) {
      pushInst(detailGroup, speedDiscGeo, getSpeedSignMat(limit), mats);
    }

    group.add(coreGroup, detailGroup);
    chunks.push({
      districtId,
      minX,
      maxX,
      minZ,
      maxZ,
      coreGroup,
      detailGroup,
      coreLoaded: true,
      detailLoaded: true,
    });
  }

  /**
   * Distance-to-AABB chunk streaming so driving anywhere inside even large districts
   * (like Pwani Harbour Peninsula or MKIA Cargo Park) keeps dist === 0!
   */
  const updateStreaming = (focusX: number, focusZ: number, quality: GraphicsQuality) => {
    const coreIn = quality === 'low' ? 300 : quality === 'medium' ? 420 : 640;
    const coreOut = coreIn + 45;
    const detailIn = quality === 'low' ? 160 : quality === 'medium' ? 250 : 380;
    const detailOut = detailIn + 35;

    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      if (ch.districtId === 'cbd' || ch.districtId === 'residential') {
        ch.coreLoaded = true;
        ch.detailLoaded = quality !== 'low' || Math.hypot(focusX, focusZ) < 220;
        ch.coreGroup.visible = true;
        ch.detailGroup.visible = ch.detailLoaded;
        continue;
      }

      const dx = focusX < ch.minX ? ch.minX - focusX : focusX > ch.maxX ? focusX - ch.maxX : 0;
      const dz = focusZ < ch.minZ ? ch.minZ - focusZ : focusZ > ch.maxZ ? focusZ - ch.maxZ : 0;
      const dist = Math.hypot(dx, dz);

      if (!ch.coreLoaded && dist < coreIn) ch.coreLoaded = true;
      else if (ch.coreLoaded && dist > coreOut) ch.coreLoaded = false;

      if (!ch.detailLoaded && dist < detailIn) ch.detailLoaded = true;
      else if (ch.detailLoaded && dist > detailOut) ch.detailLoaded = false;

      ch.coreGroup.visible = ch.coreLoaded;
      ch.detailGroup.visible = ch.coreLoaded && ch.detailLoaded;
    }
  };

  const applyQuality = (quality: GraphicsQuality, detailTier: EnvironmentalDetailTier = 'dense') => {
    const isLow = quality === 'low';
    for (let i = 0; i < detailGroups.length; i++) {
      detailGroups[i].visible = !isLow;
    }
    const factor =
      isLow ? 0 : detailTier === 'standard' ? 0.45 : detailTier === 'dense' ? 0.78 : 1.0;
    for (let i = 0; i < scalableDetailMeshes.length; i++) {
      const entry = scalableDetailMeshes[i];
      entry.mesh.count = factor === 0 ? 0 : Math.max(1, Math.round(entry.maxCount * factor));
    }
  };

  return {
    group,
    chunks,
    nightEmissiveMaterials,
    wetSurfaces,
    streetlightPositions,
    disposables,
    updateStreaming,
    applyQuality,
  };
}
