import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type CollisionSystem, hillHeightAt } from '../physics/CollisionSystem';
import type { DistrictId } from '../types';
import { AIRPORTS, HELIPADS, RAIL_SAMPLES, RAIL_STATIONS } from '../transport/TransportCatalog';
import { MATATU_STAGES } from '../transport/MatatuNetworkSystem';
import { HIDDEN_LOCATIONS, INTERIOR_DOORS, SIDEWALK_HEIGHT } from './CityData';
import type { ArchMaterials } from './ArchitecturalFacadeHelper';
import type { TextureLibrary } from './ProceduralTextures';
import { STREET_CATALOG } from './StreetCatalog';

export interface MetropolitanInfillResult {
  group: THREE.Group;
  districtGroups: Map<DistrictId, THREE.Group>;
  skylineLodGroups: Map<DistrictId, THREE.Group>;
  totalAdded: number;
  addedByDistrict: Record<DistrictId, number>;
  minimapBuildings: Array<{ x: number; z: number; w: number; d: number; color: string }>;
}

type Archetype =
  | 'glass_tower'
  | 'walkup_apt'
  | 'mixed_duka'
  | 'industrial_hall'
  | 'villa_compound'
  | 'civic_block';

interface LotCandidate {
  districtId: DistrictId;
  x: number;
  z: number;
  w: number;
  d: number;
  floors: number;
  archetype: Archetype;
  facing: number; // 0 = +Z, PI = -Z, PI/2 = +X, -PI/2 = -X
}

interface PlacedFootprint {
  x: number;
  z: number;
  hw: number;
  hd: number;
}

const ALL_DISTRICTS: readonly DistrictId[] = [
  'cbd',
  'residential',
  'commercial',
  'industrial',
  'suburban',
  'coastal',
  'westlands',
  'upper_hill',
  'eastlands',
  'university_north',
];

function hashSeed(a: number, b: number, c = 0): number {
  let n = Math.imul(a * 73856093 ^ b * 19349663 ^ c * 83492791, 0x9e3779b1);
  n = (n ^ (n >>> 16)) >>> 0;
  return (n % 100000) / 100000;
}

function prepGeo(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!out.attributes.normal) {
    out.computeVertexNormals();
  }
  if (!out.attributes.uv) {
    const count = out.attributes.position.count;
    out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const key of Object.keys(out.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      out.deleteAttribute(key);
    }
  }
  return out;
}

function makeScaledBox(
  w: number,
  h: number,
  d: number,
  tileU: number,
  tileV: number
): THREE.BufferGeometry {
  const box = new THREE.BoxGeometry(w, h, d);
  const uv = box.attributes.uv;
  const norm = box.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    let sx = w / tileU;
    let sy = h / tileV;
    if (nx > 0.5) {
      sx = d / tileU;
      sy = h / tileV;
    } else if (ny > 0.5) {
      sx = w / tileU;
      sy = d / tileU;
    }
    uv.setXY(i, uv.getX(i) * Math.max(0.5, sx), uv.getY(i) * Math.max(0.5, sy));
  }
  uv.needsUpdate = true;
  const ready = prepGeo(box);
  box.dispose();
  return ready;
}

function makeTransformedGeo(
  base: THREE.BufferGeometry,
  tx: number,
  ty: number,
  tz: number,
  rotY = 0
): THREE.BufferGeometry {
  const g = prepGeo(base);
  if (rotY !== 0) g.rotateY(rotY);
  g.translate(tx, ty, tz);
  return g;
}

function addVertexColor(geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const out = prepGeo(geo);
  const count = out.attributes.position.count;
  const col = new THREE.Color(hex);
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  out.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return out;
}

function distPointToSeg2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  return Math.hypot(px - (ax + t * abx), pz - (az + t * abz));
}

function distBoxToSeg2D(
  cx: number,
  cz: number,
  hw: number,
  hd: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  let minD = Infinity;
  const minX = cx - hw;
  const maxX = cx + hw;
  const minZ = cz - hd;
  const maxZ = cz + hd;

  // Sample segment densely against box (exact enough for city-scale clearance)
  const segLen = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(2, Math.ceil(segLen / 3.5));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const sx = ax + (bx - ax) * t;
    const sz = az + (bz - az) * t;
    const dx = sx < minX ? minX - sx : sx > maxX ? sx - maxX : 0;
    const dz = sz < minZ ? minZ - sz : sz > maxZ ? sz - maxZ : 0;
    const d = Math.hypot(dx, dz);
    if (d < minD) minD = d;
    if (minD === 0) return 0;
  }

  // Also test box corners + center against segment
  const testPts: Array<[number, number]> = [
    [cx, cz],
    [minX, minZ],
    [maxX, minZ],
    [minX, maxZ],
    [maxX, maxZ],
  ];
  for (let i = 0; i < testPts.length; i++) {
    const d = distPointToSeg2D(testPts[i][0], testPts[i][1], ax, az, bx, bz);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Checks whether a candidate building footprint violates any street, roundabout,
 * expressway corridor, rail line, runway/helipad approach, park/water feature,
 * interactive door/stage/secret marker, or existing building collider.
 */
function isLotClear(
  x: number,
  z: number,
  w: number,
  d: number,
  placed: readonly PlacedFootprint[]
): boolean {
  // Keep within inner 470m flat urban basin (outside becomes rolling savanna hills)
  if (Math.abs(x) + w * 0.5 > 472 || Math.abs(z) + d * 0.5 > 472) return false;
  if (Math.abs(hillHeightAt(x, z) + 0.05) > 0.25) return false;

  const hw = w * 0.5;
  const hd = d * 0.5;
  const minX = x - hw;
  const maxX = x + hw;
  const minZ = z - hd;
  const maxZ = z + hd;

  const boxOverlaps = (ox0: number, oz0: number, ox1: number, oz1: number, pad = 0) =>
    maxX + pad > ox0 && minX - pad < ox1 && maxZ + pad > oz0 && minZ - pad < oz1;

  // 1. Central Uhuru Plaza, Soko Market, Taxi Rank, Safari Petrol & Kilimani Stadium
  if (boxOverlaps(-65, -65, 65, 65, 2)) return false;
  if (boxOverlaps(-124, -64, -66, -2, 2)) return false; // Safari Petrol block
  if (boxOverlaps(-124, 68, -70, 124, 2)) return false; // Kilimani Stadium

  // 2. Uhuru Park, Lake, Ferris Wheel, Cathedral & Parliament civic lawns
  if (boxOverlaps(-282, 132, -134, 238, 2.5)) return false;

  // 3. Karen Botanical Park & Pond + Northern Overlook Promenade
  if (Math.hypot(x - 42, z + 222) < 40 + Math.hypot(hw, hd)) return false;
  if (boxOverlaps(-56, -286, 56, -242, 2)) return false;

  // 4. University Quad, National Museum Grounds & University Sports Stadium
  if (boxOverlaps(-114, -396, 250, -304, 2.5)) return false;

  // 5. Pwani Beach, Pier & Indian Ocean (Keep SW/Central south of z=210 clear; allow SE Peninsula x >= 278!)
  if (boxOverlaps(-172, 212, 272, 480, 3)) return false;

  // 6. Heritage Railway Museum Steam Display Yard
  if (boxOverlaps(308, 34, 396, 118, 2.5)) return false;

  // 7. Airports & Extended Takeoff / Landing Corridors
  // MKIA apron + terminal + runway + safety approaches
  if (boxOverlaps(-442, -296, -110, -124, 3)) return false;
  if (boxOverlaps(-480, -278, -108, -224, 2)) return false; // E-W Runway approach safety strip
  // Pwani Airstrip + terminal + runway + safety approaches
  if (boxOverlaps(120, 130, 330, 218, 3)) return false;
  if (boxOverlaps(114, 162, 480, 206, 2)) return false; // E-W Airstrip approach safety strip

  // 8. Elevated Expressway Viaducts & Ramps
  if (boxOverlaps(-446, 94, -280, 116, 2)) return false;
  if (boxOverlaps(-304, 94, -280, 366, 2)) return false;
  if (boxOverlaps(280, -158, 304, 144, 2)) return false;

  // 9. Helipads
  for (let i = 0; i < HELIPADS.length; i++) {
    const hp = HELIPADS[i];
    if (hp.y < 10) {
      if (Math.hypot(x - hp.x, z - hp.z) < hp.radius + Math.hypot(hw, hd) + 12) return false;
    }
  }

  // 10. Rail Corridor & Stations
  for (let i = 0; i < RAIL_SAMPLES.length; i += 2) {
    const rs = RAIL_SAMPLES[i];
    const dx = rs.x < minX ? minX - rs.x : rs.x > maxX ? rs.x - maxX : 0;
    const dz = rs.z < minZ ? minZ - rs.z : rs.z > maxZ ? rs.z - maxZ : 0;
    if (Math.hypot(dx, dz) < 11.5) return false;
  }
  for (let i = 0; i < RAIL_STATIONS.length; i++) {
    const st = RAIL_STATIONS[i];
    if (Math.hypot(x - st.x, z - st.z) < 22 + Math.hypot(hw, hd)) return false;
  }

  // 11. Interactive Interior Doors, Hidden Secrets & Matatu Stages
  for (let i = 0; i < INTERIOR_DOORS.length; i++) {
    const d0 = INTERIOR_DOORS[i].entryPos;
    if (Math.hypot(x - d0.x, z - d0.z) < 11 + Math.hypot(hw, hd)) return false;
  }
  for (let i = 0; i < HIDDEN_LOCATIONS.length; i++) {
    const h0 = HIDDEN_LOCATIONS[i];
    if (Math.hypot(x - h0.x, z - h0.z) < 10.5 + Math.hypot(hw, hd)) return false;
  }
  for (let i = 0; i < MATATU_STAGES.length; i++) {
    const ms = MATATU_STAGES[i];
    if (
      Math.hypot(x - ms.shelterX, z - ms.shelterZ) < 9.5 + Math.hypot(hw, hd) ||
      Math.hypot(x - ms.stopX, z - ms.stopZ) < 9.5 + Math.hypot(hw, hd)
    ) {
      return false;
    }
  }

  // 12. ALL 359 Streets & Roundabouts in STREET_CATALOG (strict edge + Integrity clearance!)
  for (let i = 0; i < STREET_CATALOG.length; i++) {
    const st = STREET_CATALOG[i];
    if (st.elevationY > 3) continue; // elevated expressways already checked above with full ground envelope

    const clearMargin = Math.max(
      st.isPedestrianOnly ? 1.25 : 2.65,
      st.width * 0.5 + (st.isPedestrianOnly ? 0.9 : 1.35)
    );

    if (st.roundabout) {
      const rb = st.roundabout;
      const distC = Math.hypot(x - rb.center.x, z - rb.center.z);
      if (distC < rb.outerRadius + Math.hypot(hw, hd) + 2.4) {
        return false;
      }
    }

    const pts = st.points;
    for (let j = 0; j < pts.length - 1; j++) {
      const a = pts[j];
      const b = pts[j + 1];
      const segMinX = Math.min(a.x, b.x) - clearMargin;
      const segMaxX = Math.max(a.x, b.x) + clearMargin;
      const segMinZ = Math.min(a.z, b.z) - clearMargin;
      const segMaxZ = Math.max(a.z, b.z) + clearMargin;
      if (maxX < segMinX || minX > segMaxX || maxZ < segMinZ || minZ > segMaxZ) continue;

      if (distBoxToSeg2D(x, z, hw, hd, a.x, a.z, b.x, b.z) < clearMargin) {
        return false;
      }
    }
  }

  // 13. All Existing Scene Colliders + Already Accepted Infill Buildings
  const gap = 1.65;
  for (let i = 0; i < placed.length; i++) {
    const p = placed[i];
    if (
      Math.abs(x - p.x) < hw + p.hw + gap &&
      Math.abs(z - p.z) < hd + p.hd + gap
    ) {
      return false;
    }
  }

  return true;
}

interface ZoneSpec {
  districtId: DistrictId;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  archetypes: readonly Archetype[];
  minFloors: number;
  maxFloors: number;
  maxCount: number;
  preferLarge: boolean;
}

const ZONE_SPECS: ZoneSpec[] = [
  // 1. WESTLANDS (Core Towers + Kabete NW Estates)
  { districtId: 'westlands', x0: -462, x1: -298, z0: -112, z1: 112, archetypes: ['glass_tower', 'mixed_duka', 'walkup_apt'], minFloors: 5, maxFloors: 14, maxCount: 42, preferLarge: true },
  { districtId: 'westlands', x0: -464, x1: -424, z0: -278, z1: -130, archetypes: ['walkup_apt', 'villa_compound', 'mixed_duka'], minFloors: 3, maxFloors: 6, maxCount: 16, preferLarge: false },

  // 2. UPPER HILL (Financial Skyline + South Ridge + East Civic Flank)
  { districtId: 'upper_hill', x0: -462, x1: -298, z0: 146, z1: 350, archetypes: ['glass_tower', 'civic_block', 'mixed_duka'], minFloors: 7, maxFloors: 17, maxCount: 36, preferLarge: true },
  { districtId: 'upper_hill', x0: -462, x1: -210, z0: 362, z1: 458, archetypes: ['walkup_apt', 'glass_tower', 'mixed_duka'], minFloors: 4, maxFloors: 10, maxCount: 36, preferLarge: true },
  { districtId: 'upper_hill', x0: -272, x1: -146, z0: 244, z1: 458, archetypes: ['walkup_apt', 'civic_block', 'mixed_duka'], minFloors: 4, maxFloors: 9, maxCount: 28, preferLarge: false },

  // 3. EASTLANDS (Dense Balcony Walk-Ups & Mixed-Use Market Estates)
  { districtId: 'eastlands', x0: 302, x1: 462, z0: -124, z1: 120, archetypes: ['walkup_apt', 'mixed_duka'], minFloors: 3, maxFloors: 7, maxCount: 44, preferLarge: false },
  { districtId: 'eastlands', x0: 302, x1: 462, z0: -278, z1: -126, archetypes: ['walkup_apt', 'mixed_duka'], minFloors: 3, maxFloors: 6, maxCount: 44, preferLarge: false },

  // 4. UNIVERSITY & PARKLANDS NORTH
  { districtId: 'university_north', x0: -102, x1: 246, z0: -462, z1: -402, archetypes: ['walkup_apt', 'mixed_duka', 'civic_block'], minFloors: 4, maxFloors: 7, maxCount: 34, preferLarge: false },
  { districtId: 'university_north', x0: 258, x1: 458, z0: -462, z1: -292, archetypes: ['walkup_apt', 'mixed_duka', 'civic_block'], minFloors: 3, maxFloors: 7, maxCount: 42, preferLarge: false },
  { districtId: 'university_north', x0: -102, x1: -12, z0: -302, z1: -286, archetypes: ['civic_block', 'walkup_apt'], minFloors: 3, maxFloors: 5, maxCount: 8, preferLarge: false },

  // 5. WESTGATE COMMERCIAL + MKIA NW LOGISTICS PARK
  { districtId: 'commercial', x0: -274, x1: -140, z0: -120, z1: 78, archetypes: ['glass_tower', 'mixed_duka', 'walkup_apt'], minFloors: 4, maxFloors: 10, maxCount: 32, preferLarge: true },
  { districtId: 'commercial', x0: -462, x1: -330, z0: -458, z1: -296, archetypes: ['industrial_hall', 'mixed_duka', 'civic_block'], minFloors: 2, maxFloors: 4, maxCount: 40, preferLarge: true },

  // 6. ENTERPRISE INDUSTRIAL YARD (+ North Freight Siding)
  { districtId: 'industrial', x0: 140, x1: 274, z0: -278, z1: -120, archetypes: ['industrial_hall', 'mixed_duka'], minFloors: 2, maxFloors: 4, maxCount: 34, preferLarge: true },
  { districtId: 'industrial', x0: 140, x1: 274, z0: -118, z1: 70, archetypes: ['industrial_hall', 'civic_block'], minFloors: 2, maxFloors: 4, maxCount: 28, preferLarge: true },

  // 7. KILIMANI RESIDENTIAL BOULEVARD (+ Lavington West & Hurlingham East)
  { districtId: 'residential', x0: -276, x1: -140, z0: 74, z1: 128, archetypes: ['walkup_apt', 'mixed_duka'], minFloors: 4, maxFloors: 7, maxCount: 24, preferLarge: false },
  { districtId: 'residential', x0: 140, x1: 276, z0: 72, z1: 128, archetypes: ['walkup_apt', 'mixed_duka'], minFloors: 4, maxFloors: 7, maxCount: 24, preferLarge: false },
  { districtId: 'residential', x0: -62, x1: 120, z0: 70, z1: 124, archetypes: ['walkup_apt', 'mixed_duka'], minFloors: 4, maxFloors: 6, maxCount: 16, preferLarge: false },

  // 8. KAREN-RIDGE SUBURBS (+ NW Forest Estates)
  { districtId: 'suburban', x0: -122, x1: 126, z0: -240, z1: -138, archetypes: ['villa_compound', 'walkup_apt'], minFloors: 2, maxFloors: 3, maxCount: 26, preferLarge: false },
  { districtId: 'suburban', x0: -316, x1: -138, z0: -460, z1: -296, archetypes: ['villa_compound', 'walkup_apt'], minFloors: 2, maxFloors: 4, maxCount: 34, preferLarge: false },

  // 9. PWANI COASTAL STRIP (+ SE Harbour Peninsula East of Wharf)
  { districtId: 'coastal', x0: 282, x1: 460, z0: 212, z1: 458, archetypes: ['walkup_apt', 'villa_compound', 'mixed_duka', 'industrial_hall'], minFloors: 2, maxFloors: 5, maxCount: 44, preferLarge: false },
  { districtId: 'coastal', x0: -128, x1: 122, z0: 140, z1: 204, archetypes: ['walkup_apt', 'villa_compound', 'mixed_duka'], minFloors: 2, maxFloors: 4, maxCount: 18, preferLarge: false },

  // 10. CBD OUTER RING SLOTS
  { districtId: 'cbd', x0: -120, x1: 120, z0: -120, z1: 58, archetypes: ['glass_tower', 'mixed_duka', 'walkup_apt'], minFloors: 5, maxFloors: 11, maxCount: 14, preferLarge: false },
];

const LARGE_SIZES: ReadonlyArray<[number, number]> = [
  [20, 16],
  [17, 15],
  [15, 17],
  [16, 13],
  [13, 16],
  [14, 14],
];

const COMPACT_SIZES: ReadonlyArray<[number, number]> = [
  [14, 12],
  [12, 14],
  [13, 10],
  [10, 13],
  [11.5, 11.5],
  [12, 9],
  [9, 12],
  [10, 10],
  [9.5, 8.5],
  [8.5, 9.5],
  [8.5, 8.5],
  [7.4, 10.5],
  [10.5, 7.4],
  [7.4, 8.4],
  [8.4, 7.4],
];

function findAdaptiveLots(placed: PlacedFootprint[]): LotCandidate[] {
  const candidates: LotCandidate[] = [];
  const facingOptions = [0, Math.PI, Math.PI / 2, -Math.PI / 2];

  const zoneCounts = new Array<number>(ZONE_SPECS.length).fill(0);

  // Two passes: coarse 13m flagship pass first, then 5m dense block-fill pass
  const passes: Array<{ step: number; sizes: ReadonlyArray<[number, number]> }> = [
    { step: 13, sizes: LARGE_SIZES },
    { step: 5, sizes: [...LARGE_SIZES, ...COMPACT_SIZES] },
  ];

  for (let p = 0; p < passes.length; p++) {
    const pass = passes[p];
    for (let zi = 0; zi < ZONE_SPECS.length; zi++) {
      const zSpec = ZONE_SPECS[zi];
      if (p === 0 && !zSpec.preferLarge) continue;

      let seq = 0;
      for (let gx = zSpec.x0; gx <= zSpec.x1; gx += pass.step) {
        if (zoneCounts[zi] >= zSpec.maxCount) break;
        for (let gz = zSpec.z0; gz <= zSpec.z1; gz += pass.step) {
          if (zoneCounts[zi] >= zSpec.maxCount) break;
          seq++;

          const s1 = hashSeed(Math.round(gx), Math.round(gz), 13 + zi * 7 + p * 31);
          const s2 = hashSeed(Math.round(gx), Math.round(gz), 41 + seq);
          const s3 = hashSeed(Math.round(gx), Math.round(gz), 89 + seq);

          const cx = Math.round(gx + (s1 - 0.5) * 2.0);
          const cz = Math.round(gz + (s2 - 0.5) * 2.0);

          // Try rotating size preference slightly for varied urban rhythm
          const offset = Math.floor(s3 * 3);
          let chosenW = 0;
          let chosenD = 0;
          for (let si = 0; si < pass.sizes.length; si++) {
            const [tw, td] = pass.sizes[(si + offset) % pass.sizes.length];
            if (isLotClear(cx, cz, tw, td, placed)) {
              chosenW = tw;
              chosenD = td;
              break;
            }
          }
          if (chosenW === 0) continue;

          placed.push({ x: cx, z: cz, hw: chosenW * 0.5, hd: chosenD * 0.5 });
          zoneCounts[zi] += 1;

          const floors =
            zSpec.minFloors + Math.floor(s1 * (zSpec.maxFloors - zSpec.minFloors + 0.99));
          const archetype =
            zSpec.archetypes[Math.floor(s2 * zSpec.archetypes.length) % zSpec.archetypes.length];
          const facing =
            facingOptions[Math.floor(s3 * facingOptions.length) % facingOptions.length];

          candidates.push({
            districtId: zSpec.districtId,
            x: cx,
            z: cz,
            w: chosenW,
            d: chosenD,
            floors,
            archetype,
            facing,
          });
        }
      }
    }
  }

  return candidates;
}

export function buildMetropolitanInfill(
  textures: TextureLibrary,
  collisions: CollisionSystem,
  archMats: ArchMaterials,
  nightEmissiveMaterials: Array<{ mat: THREE.MeshStandardMaterial; maxIntensity: number }>,
  disposables: Array<{ dispose: () => void }>,
  enableShadows: boolean
): MetropolitanInfillResult {
  const group = new THREE.Group();
  group.name = 'MetropolitanInfill';

  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  // --- Shared Metropolitan Material Palette ---
  const glassBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      map: textures.glassTowerBlue,
      roughnessMap: textures.glassTowerRoughness,
      bumpMap: textures.glassTowerBump,
      bumpScale: 0.05,
      emissiveMap: textures.glassTowerEmissiveCool,
      emissive: new THREE.Color(0xc8e4ff),
      emissiveIntensity: 0.0,
      roughness: 0.22,
      metalness: 0.78,
      envMapIntensity: 1.4,
    })
  );
  const glassGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      map: textures.glassTowerGold,
      roughnessMap: textures.glassTowerRoughness,
      bumpMap: textures.glassTowerBump,
      bumpScale: 0.05,
      emissiveMap: textures.glassTowerEmissive,
      emissive: new THREE.Color(0xffd27d),
      emissiveIntensity: 0.0,
      roughness: 0.24,
      metalness: 0.78,
      envMapIntensity: 1.4,
    })
  );
  const glassTealMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcffafe,
      map: textures.glassTowerTeal,
      roughnessMap: textures.glassTowerRoughness,
      bumpMap: textures.glassTowerBump,
      bumpScale: 0.05,
      emissiveMap: textures.glassTowerEmissiveSparse,
      emissive: new THREE.Color(0xd2ecff),
      emissiveIntensity: 0.0,
      roughness: 0.22,
      metalness: 0.76,
      envMapIntensity: 1.35,
    })
  );
  const aptCreamMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.apartmentCream,
      bumpMap: textures.apartmentBump,
      bumpScale: 0.06,
      emissiveMap: textures.apartmentEmissiveSparse,
      emissive: new THREE.Color(0xffd488),
      emissiveIntensity: 0.0,
      roughness: 0.84,
      metalness: 0.04,
    })
  );
  const aptOchreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.apartmentOchre,
      bumpMap: textures.apartmentBump,
      bumpScale: 0.06,
      emissiveMap: textures.apartmentEmissive,
      emissive: new THREE.Color(0xffcc78),
      emissiveIntensity: 0.0,
      roughness: 0.84,
      metalness: 0.04,
    })
  );
  const aptTerracottaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe69f82,
      map: textures.apartmentCream,
      bumpMap: textures.apartmentBump,
      bumpScale: 0.06,
      emissiveMap: textures.apartmentEmissiveSparse,
      emissive: new THREE.Color(0xffd68e),
      emissiveIntensity: 0.0,
      roughness: 0.85,
      metalness: 0.03,
    })
  );
  const aptSageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbe0d2,
      map: textures.apartmentCream,
      bumpMap: textures.apartmentBump,
      bumpScale: 0.06,
      emissiveMap: textures.apartmentEmissive,
      emissive: new THREE.Color(0xffe19c),
      emissiveIntensity: 0.0,
      roughness: 0.85,
      metalness: 0.03,
    })
  );
  const coralStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4eee2,
      map: textures.coralStone,
      bumpMap: textures.apartmentBump,
      bumpScale: 0.05,
      emissiveMap: textures.apartmentEmissiveSparse,
      emissive: new THREE.Color(0xffda94),
      emissiveIntensity: 0.0,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const shopfrontMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.shopfrontBay,
      emissiveMap: textures.shopfrontEmissive,
      emissive: new THREE.Color(0xffdf9e),
      emissiveIntensity: 0.0,
      roughness: 0.34,
      metalness: 0.28,
      envMapIntensity: 1.1,
    })
  );

  // Colored roof, architectural concrete trim & structural dark metal (vertex-colored, 1 draw call per bucket!)
  const roofVertexMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: textures.corrugatedRoof,
      roughness: 0.62,
      metalness: 0.24,
    })
  );
  const concreteTrimVertexMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: textures.concreteWall,
      roughness: 0.86,
      metalness: 0.05,
    })
  );
  const metalTrimVertexMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.38,
      metalness: 0.72,
    })
  );
  const nightCrownGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: new THREE.Color(0xffca63),
      emissiveIntensity: 0.12,
      roughness: 0.3,
    })
  );

  // Distance Skyline LOD materials (only 3 draw calls per dormant sector!)
  const lodBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.12,
    })
  );
  const lodRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.64,
      metalness: 0.22,
    })
  );
  const lodNightGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe099,
      emissive: new THREE.Color(0xffcf6e),
      emissiveIntensity: 0.04,
      roughness: 0.32,
    })
  );

  nightEmissiveMaterials.push(
    { mat: glassBlueMat, maxIntensity: 0.96 },
    { mat: glassGoldMat, maxIntensity: 0.92 },
    { mat: glassTealMat, maxIntensity: 0.9 },
    { mat: aptCreamMat, maxIntensity: 0.85 },
    { mat: aptOchreMat, maxIntensity: 0.82 },
    { mat: aptTerracottaMat, maxIntensity: 0.82 },
    { mat: aptSageMat, maxIntensity: 0.8 },
    { mat: coralStoneMat, maxIntensity: 0.78 },
    { mat: shopfrontMat, maxIntensity: 1.08 },
    { mat: nightCrownGlowMat, maxIntensity: 1.55 },
    { mat: lodNightGlowMat, maxIntensity: 1.15 }
  );

  // Roof colors reflecting authentic Nairobi / Kenyan coastal & estate aerial photography
  const ROOF_PALETTE = [
    0x1d4ed8, // Cobalt Blue Mabati
    0x0284c7, // Sky Mabati Blue
    0xb91c1c, // Clay Tile Terracotta Red
    0xc2410c, // Burnt Sienna Mabati
    0x15803d, // Forest Green Mabati
    0x0f766e, // Deep Coastal Teal
    0x475569, // Charcoal Slate Steel
    0xb45309, // Savanna Ochre
  ];
  const VILLA_ROOF_PALETTE = [0xb84a2c, 0xa83820, 0x92400e, 0x15803d, 0x0f766e];
  const IND_ROOF_PALETTE = [0x334155, 0x1e40af, 0x0f766e, 0x991b1b, 0x92400e];
  const TRIM_PALETTE = [0xede7dc, 0xdad3c7, 0xc7c2b9, 0x94a3b8, 0xc97b55];
  const AWNING_PALETTE = [0xb91c1c, 0x0284c7, 0x15803d, 0xd97706, 0x4338ca];
  const FASCIA_PALETTE = [0x14532d, 0x7f1d1d, 0x1e3a8a, 0x9a3412, 0x0f4c5c];

  // Snapshot all existing world colliders so we never clip a single landmark, stall, tree-box, or fence
  const placed: PlacedFootprint[] = collisions.getAll().map((b) => ({
    x: (b.minX + b.maxX) * 0.5,
    z: (b.minZ + b.maxZ) * 0.5,
    hw: (b.maxX - b.minX) * 0.5,
    hd: (b.maxZ - b.minZ) * 0.5,
  }));

  type BucketKey =
    | 'glassBlue'
    | 'glassGold'
    | 'glassTeal'
    | 'aptCream'
    | 'aptOchre'
    | 'aptTerra'
    | 'aptSage'
    | 'coralStone'
    | 'shopfront'
    | 'roofs'
    | 'trim'
    | 'metalDark'
    | 'crownGlow';

  const bucketMaterialMap: Record<BucketKey, THREE.Material> = {
    glassBlue: glassBlueMat,
    glassGold: glassGoldMat,
    glassTeal: glassTealMat,
    aptCream: aptCreamMat,
    aptOchre: aptOchreMat,
    aptTerra: aptTerracottaMat,
    aptSage: aptSageMat,
    coralStone: coralStoneMat,
    shopfront: shopfrontMat,
    roofs: roofVertexMat,
    trim: concreteTrimVertexMat,
    metalDark: metalTrimVertexMat,
    crownGlow: nightCrownGlowMat,
  };

  const districtBuckets = new Map<DistrictId, Map<BucketKey, THREE.BufferGeometry[]>>();
  const lodBodyBuckets = new Map<DistrictId, THREE.BufferGeometry[]>();
  const lodRoofBuckets = new Map<DistrictId, THREE.BufferGeometry[]>();
  const lodGlowBuckets = new Map<DistrictId, THREE.BufferGeometry[]>();

  for (const d of ALL_DISTRICTS) {
    districtBuckets.set(d, new Map());
    lodBodyBuckets.set(d, []);
    lodRoofBuckets.set(d, []);
    lodGlowBuckets.set(d, []);
  }

  const pushBucket = (d: DistrictId, key: BucketKey, geo: THREE.BufferGeometry) => {
    const map = districtBuckets.get(d)!;
    let list = map.get(key);
    if (!list) {
      list = [];
      map.set(key, list);
    }
    list.push(geo);
  };

  // Rooftop props accumulated per district & turned into ultra-fast InstancedMeshes
  const districtTanksBlue: Map<DistrictId, THREE.Matrix4[]> = new Map();
  const districtTanksBlack: Map<DistrictId, THREE.Matrix4[]> = new Map();
  const districtHvac: Map<DistrictId, THREE.Matrix4[]> = new Map();
  const districtBeacons: Map<DistrictId, THREE.Matrix4[]> = new Map();
  for (const d of ALL_DISTRICTS) {
    districtTanksBlue.set(d, []);
    districtTanksBlack.set(d, []);
    districtHvac.set(d, []);
    districtBeacons.set(d, []);
  }

  const dummy = new THREE.Object3D();
  const addedByDistrict = ALL_DISTRICTS.reduce((acc, d) => {
    acc[d] = 0;
    return acc;
  }, {} as Record<DistrictId, number>);
  const minimapBuildings: Array<{ x: number; z: number; w: number; d: number; color: string }> = [];
  let totalAdded = 0;

  const candidates = findAdaptiveLots(placed);

  // Build rich multi-part architecture for every adaptively fitted urban lot
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];

    const s1 = hashSeed(c.x, c.z, 5);
    const s2 = hashSeed(c.x, c.z, 19);
    const s3 = hashSeed(c.x, c.z, 43);

    let totalH = 12;
    let minimapColor = '#cbd5e1';
    const baseY = SIDEWALK_HEIGHT;

    const rotY = c.facing;
    const sinR = Math.sin(rotY);
    const cosR = Math.cos(rotY);
    const toWorld = (lx: number, lz: number): [number, number] => [
      c.x + lx * cosR + lz * sinR,
      c.z - lx * sinR + lz * cosR,
    ];

    // Local body size rotated cleanly inside bounding box
    const swapDims = Math.abs(sinR) > 0.5;
    const lw = (swapDims ? c.d : c.w) - 0.5;
    const ld = (swapDims ? c.w : c.d) - 0.5;

    const addPart = (
      bucket: BucketKey,
      rawGeo: THREE.BufferGeometry,
      lx: number,
      ly: number,
      lz: number,
      vColorHex?: number,
      extraRotY = 0
    ) => {
      const [wx, wz] = toWorld(lx, lz);
      const positioned = makeTransformedGeo(rawGeo, wx, baseY + ly, wz, rotY + extraRotY);
      rawGeo.dispose();
      const finalGeo = vColorHex !== undefined ? addVertexColor(positioned, vColorHex) : positioned;
      if (vColorHex !== undefined) positioned.dispose();
      pushBucket(c.districtId, bucket, finalGeo);
    };

    const addLodPart = (
      list: THREE.BufferGeometry[],
      rawGeo: THREE.BufferGeometry,
      lx: number,
      ly: number,
      lz: number,
      vColorHex?: number,
      extraRotY = 0
    ) => {
      const [wx, wz] = toWorld(lx, lz);
      const positioned = makeTransformedGeo(rawGeo, wx, baseY + ly, wz, rotY + extraRotY);
      rawGeo.dispose();
      const finalGeo = vColorHex !== undefined ? addVertexColor(positioned, vColorHex) : positioned;
      if (vColorHex !== undefined) positioned.dispose();
      list.push(finalGeo);
    };

    const trimHex = TRIM_PALETTE[Math.floor(s2 * TRIM_PALETTE.length) % TRIM_PALETTE.length];
    let roofHex = ROOF_PALETTE[Math.floor(s3 * ROOF_PALETTE.length) % ROOF_PALETTE.length];
    let lodBodyHex = 0xd6cfc2;
    let isHippedLod = false;

    // Ground courtyard concrete apron uniting dense blocks cleanly with streets
    if (c.archetype !== 'villa_compound') {
      addPart('trim', makeScaledBox(lw + 1.5, 0.14, ld + 1.5, 8, 1), 0, -0.08, 0, 0x9ca3af);
    }

    if (c.archetype === 'glass_tower') {
      const floorH = 3.45;
      totalH = Math.max(18, Math.round(c.floors * floorH));
      const podiumH = 4.6;
      const shaftH = totalH - podiumH;
      const lowerShaftH = shaftH * 0.68;
      const upperShaftH = shaftH - lowerShaftH;
      const glassBuckets: BucketKey[] = ['glassBlue', 'glassGold', 'glassTeal'];
      const gBucket = glassBuckets[Math.floor(s1 * 3) % 3];
      lodBodyHex = gBucket === 'glassBlue' ? 0x2563eb : gBucket === 'glassGold' ? 0xb45309 : 0x0f766e;
      minimapColor = gBucket === 'glassBlue' ? '#38bdf8' : gBucket === 'glassGold' ? '#eab308' : '#2dd4bf';
      roofHex = 0x334155;

      // Ground podium with glazed shopfront lobby bays & structural colonnade piers
      addPart('trim', makeScaledBox(lw, podiumH, ld, 8, 5), 0, podiumH * 0.5, 0, trimHex);
      addPart('shopfront', makeScaledBox(lw * 0.86, 3.25, ld + 0.12, Math.max(4, lw * 0.43), 3.25), 0, 1.75, 0);
      addPart('shopfront', makeScaledBox(lw + 0.12, 3.25, ld * 0.82, Math.max(4, ld * 0.41), 3.25), 0, 1.75, 0);
      // Podium cantilevered cornice & entrance canopy
      addPart('trim', makeScaledBox(lw + 0.8, 0.42, ld + 0.8, 8, 1), 0, podiumH + 0.18, 0, trimHex);
      addPart('metalDark', makeScaledBox(lw * 0.64, 0.28, 2.3, 6, 1), 0, 3.6, ld * 0.5 + 1.0, 0x334155);

      // Stepped recessed glazed lower shaft
      const sw = lw * 0.88;
      const sd = ld * 0.86;
      addPart(gBucket, makeScaledBox(sw - 0.34, lowerShaftH, sd - 0.34, 10, 12), 0, podiumH + 0.4 + lowerShaftH * 0.5, 0);

      // Projecting horizontal floor spandrel bands around lower shaft (true 3D window recess!)
      const bandStep = Math.max(3.45, lowerShaftH / 5);
      for (let by = podiumH + 3.6; by < podiumH + lowerShaftH; by += bandStep) {
        addPart('trim', makeScaledBox(sw + 0.22, 0.34, sd + 0.22, 8, 1), 0, by, 0, trimHex);
      }

      // Vertical corner piers + mid-facade aluminum exoskeleton mullions
      const pierW = 0.66;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addPart(
            'trim',
            makeScaledBox(pierW, lowerShaftH + 0.6, pierW, 4, 10),
            sx * (sw * 0.5 - pierW * 0.28),
            podiumH + 0.4 + lowerShaftH * 0.5,
            sz * (sd * 0.5 - pierW * 0.28),
            trimHex
          );
        }
      }
      if (sw >= 11) {
        for (const sz of [-1, 1]) {
          addPart('metalDark', makeScaledBox(0.24, lowerShaftH, 0.32, 2, 8), 0, podiumH + 0.4 + lowerShaftH * 0.5, sz * (sd * 0.5), 0x334155);
        }
      }

      // Asymmetric stepped upper setback tower tier (varied Nairobi skyline!)
      const usw = sw * (s2 > 0.5 ? 0.78 : 0.86);
      const usd = sd * (s2 > 0.5 ? 0.84 : 0.74);
      const uox = s2 > 0.5 ? sw * 0.06 : -sw * 0.05;
      addPart(gBucket, makeScaledBox(usw - 0.26, upperShaftH, usd - 0.26, 8, 8), uox, podiumH + 0.4 + lowerShaftH + upperShaftH * 0.5, 0);
      // Setback terrace parapet
      addPart('trim', makeScaledBox(sw + 0.28, 0.72, sd + 0.28, 8, 1), 0, podiumH + 0.4 + lowerShaftH + 0.35, 0, trimHex);

      // Upper mechanical penthouse setback + subtle glowing night crown band
      const pentH = 2.6 + s2 * 1.8;
      const topY = podiumH + 0.4 + shaftH;
      addPart('trim', makeScaledBox(usw + 0.35, 0.58, usd + 0.35, 8, 1), uox, topY + 0.28, 0, trimHex);
      addPart('trim', makeScaledBox(usw * 0.56, pentH, usd * 0.56, 8, 4), uox, topY + pentH * 0.5, 0, trimHex);
      addPart(
        'crownGlow',
        makeScaledBox(usw + 0.25, 0.34, usd + 0.25, 10, 1),
        uox,
        topY - 0.35,
        0
      );

      // Rooftop mast & red aviation beacon on towers >= 24m
      const spireH = 5.5 + s3 * 4.5;
      const [wxTop, wzTop] = toWorld(uox, 0);
      if (totalH >= 24) {
        addPart('metalDark', new THREE.CylinderGeometry(0.11, 0.3, spireH, 6), uox, topY + pentH + spireH * 0.5, 0, 0x64748b);
        dummy.position.set(wxTop, baseY + topY + pentH + spireH, wzTop);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        districtBeacons.get(c.districtId)!.push(dummy.matrix.clone());
      } else {
        dummy.position.set(wxTop, baseY + topY + pentH + 0.55, wzTop);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(1.3, 1.0, 1.3);
        dummy.updateMatrix();
        districtHvac.get(c.districtId)!.push(dummy.matrix.clone());
      }
      totalH = topY + pentH;

      // Stepped 2-tier skyline LOD
      addLodPart(lodBodyBuckets.get(c.districtId)!, new THREE.BoxGeometry(sw, podiumH + lowerShaftH, sd), 0, (podiumH + lowerShaftH) * 0.5, 0, lodBodyHex);
      addLodPart(lodBodyBuckets.get(c.districtId)!, new THREE.BoxGeometry(usw, upperShaftH, usd), uox, podiumH + lowerShaftH + upperShaftH * 0.5, 0, lodBodyHex);
      addLodPart(lodRoofBuckets.get(c.districtId)!, new THREE.BoxGeometry(usw * 0.65, pentH + 0.8, usd * 0.65), uox, topY + pentH * 0.5, 0, roofHex);
      addLodPart(lodGlowBuckets.get(c.districtId)!, new THREE.BoxGeometry(usw + 0.2, 0.42, usd + 0.2), uox, topY - 0.35, 0);
    } else if (c.archetype === 'walkup_apt') {
      const floorH = 3.05;
      const isCoastal = c.districtId === 'coastal';
      totalH = Math.max(10, Math.round(c.floors * floorH));
      const aptBuckets: BucketKey[] = isCoastal
        ? ['aptCream', 'coralStone', 'aptSage']
        : ['aptCream', 'aptOchre', 'aptTerra', 'aptSage'];
      const aBucket = aptBuckets[Math.floor(s1 * aptBuckets.length) % aptBuckets.length];
      const upperBucket: BucketKey = aBucket === 'coralStone' ? 'aptCream' : aBucket;
      lodBodyHex = isCoastal
        ? 0xf0e7d6
        : aBucket === 'aptCream'
        ? 0xf3e8d2
        : aBucket === 'aptOchre'
        ? 0xe8c794
        : aBucket === 'aptTerra'
        ? 0xd6896b
        : 0xb9d1c0;
      minimapColor = isCoastal ? '#5eead4' : aBucket === 'aptOchre' ? '#f59e0b' : aBucket === 'aptTerra' ? '#ea580c' : '#e2e8f0';

      // Ground masonry plinth (coral stone in Pwani) + glazed front lobby entrance alcove & canopy
      addPart(isCoastal ? 'coralStone' : 'trim', makeScaledBox(lw + 0.34, 1.05, ld + 0.34, 8, 2), 0, 0.525, 0, isCoastal ? undefined : 0x9ca3af);
      addPart('shopfront', makeScaledBox(Math.min(lw * 0.44, 4.4), 2.85, 0.34, 4, 2.8), 0, 1.55, ld * 0.5 - 0.04);
      addPart('metalDark', makeScaledBox(Math.min(lw * 0.5, 4.9), 0.2, 1.4, 5, 1), 0, 3.05, ld * 0.5 + 0.56, 0x334155);

      // Recessed main apartment mass + 4-sided projecting concrete floor bands for true 3D shadow relief
      addPart(upperBucket, makeScaledBox(lw, totalH - 0.95, ld, 8, Math.max(4, c.floors * 2.2)), 0, 0.95 + (totalH - 0.95) * 0.5, 0);
      for (let f = 1; f < c.floors; f++) {
        const by = f * floorH + 0.45;
        if (by > totalH - 0.9) break;
        // Full perimeter floor divider cornice
        addPart('trim', makeScaledBox(lw + 0.28, 0.18, ld + 0.28, 8, 1), 0, by, 0, trimHex);
        // Deep front balcony slab + open steel handrail & vertical balusters + recessed sliding glass door
        const balW = lw * 0.72;
        addPart('trim', makeScaledBox(balW, 0.18, 1.02, 8, 1), 0, by + 0.04, ld * 0.5 + 0.46, 0xeae5dc);
        addPart('metalDark', makeScaledBox(balW, 0.08, 0.08, 6, 1), 0, by + 0.82, ld * 0.5 + 0.91, 0x334155);
        addPart('metalDark', makeScaledBox(balW, 0.05, 0.06, 6, 1), 0, by + 0.48, ld * 0.5 + 0.91, 0x334155);
        for (const bx of [-balW * 0.47, -balW * 0.16, balW * 0.16, balW * 0.47]) {
          addPart('metalDark', makeScaledBox(0.08, 0.72, 0.08, 1, 1), bx, by + 0.46, ld * 0.5 + 0.91, 0x334155);
        }
        // Glazed balcony door bay
        addPart('glassTeal', makeScaledBox(balW * 0.62, 1.95, 0.14, 4, 2), 0, by + 1.08, ld * 0.5 - 0.02);
      }

      // Vertical stairwell core fin at side/back for non-box silhouette
      addPart('trim', makeScaledBox(Math.min(2.6, lw * 0.24), totalH + 0.6, 0.68, 3, 6), -lw * 0.28, (totalH + 0.6) * 0.5, -ld * 0.5 - 0.2, trimHex);

      // District-specific Roof: Swahili stepped pergola terrace in Pwani OR hipped/parapet mabati roofs inland!
      if (isCoastal && s2 > 0.35) {
        roofHex = 0x0f766e;
        addPart('trim', makeScaledBox(lw + 0.5, 0.55, ld + 0.5, 8, 1), 0, totalH + 0.28, 0, 0xeae0cf);
        addPart('roofs', makeScaledBox(lw * 0.74, 0.35, ld * 0.74, 6, 6), 0, totalH + 0.7, 0, roofHex);
        totalH += 0.9;
      } else {
        isHippedLod = true;
        const roofH = 1.75 + s2 * 1.05;
        const hipGeo = new THREE.ConeGeometry(Math.hypot(lw, ld) * 0.52, roofH, 4);
        addPart('roofs', hipGeo, 0, totalH + roofH * 0.5, 0, roofHex, Math.PI * 0.25);
        totalH += roofH;
      }

      // Rooftop blue/black water tanks
      const [tx1, tz1] = toWorld(-lw * 0.22, -ld * 0.16);
      dummy.position.set(tx1, baseY + totalH - 0.4, tz1);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      (s3 > 0.45 ? districtTanksBlue : districtTanksBlack).get(c.districtId)!.push(dummy.matrix.clone());

      addLodPart(lodBodyBuckets.get(c.districtId)!, new THREE.BoxGeometry(lw, totalH * 0.88, ld), 0, totalH * 0.44, 0, lodBodyHex);
      if (isHippedLod) {
        addLodPart(lodRoofBuckets.get(c.districtId)!, new THREE.ConeGeometry(Math.hypot(lw, ld) * 0.53, 2.1, 4), 0, totalH * 0.88 + 1.0, 0, roofHex, Math.PI * 0.25);
      } else {
        addLodPart(lodRoofBuckets.get(c.districtId)!, new THREE.BoxGeometry(lw + 0.4, 0.9, ld + 0.4), 0, totalH * 0.94, 0, roofHex);
      }
    } else if (c.archetype === 'mixed_duka') {
      const floorH = 3.2;
      const fl = Math.max(2, Math.min(6, c.floors));
      totalH = fl * floorH;
      const isCoastal = c.districtId === 'coastal';
      const aBucket: BucketKey = isCoastal ? (s1 > 0.55 ? 'aptCream' : 'aptSage') : s1 > 0.5 ? 'aptCream' : 'aptOchre';
      lodBodyHex = isCoastal ? 0xf2ead9 : s1 > 0.5 ? 0xe7dfd1 : 0xe5c48c;
      minimapColor = '#fb923c';

      // Full 3D Shopfront Ground Level (replaces plain grey wall with real retail glazing, columns, fascia & awning!)
      const shopH = 3.65;
      addPart(isCoastal ? 'coralStone' : 'trim', makeScaledBox(lw, shopH, ld, 8, 4), 0, shopH * 0.5, 0, isCoastal ? undefined : trimHex);
      // Detailed illuminated shopfront bays on front/back (+Z/-Z) AND left/right (+X/-X) faces
      addPart('shopfront', makeScaledBox(lw * 0.86, 2.75, ld + 0.14, Math.max(4, lw * 0.43), 2.75), 0, 1.48, 0);
      addPart('shopfront', makeScaledBox(lw + 0.14, 2.75, ld * 0.78, Math.max(4, ld * 0.39), 2.75), 0, 1.48, 0);
      // Veranda pillars + raised 3D shop fascia signboard + vibrant corrugated awning
      const awningHex = AWNING_PALETTE[Math.floor(s2 * AWNING_PALETTE.length) % AWNING_PALETTE.length];
      const fasciaHex = FASCIA_PALETTE[Math.floor((s1 * 17 + s3 * 13) * 10) % FASCIA_PALETTE.length];
      addPart('roofs', makeScaledBox(lw * 0.94, 0.22, 1.75, 6, 2), 0, 3.12, ld * 0.5 + 0.72, awningHex);
      addPart('trim', makeScaledBox(lw * 0.88, 0.56, 0.22, 6, 1), 0, 3.55, ld * 0.5 + 0.16, fasciaHex);
      for (const px of [-lw * 0.42, lw * 0.42]) {
        addPart('metalDark', makeScaledBox(0.18, 3.05, 0.18, 1, 3), px, 1.52, ld * 0.5 + 1.42, 0x1f2937);
      }

      // Upper commercial/apartment levels with perimeter sill cornice & open-rail balcony bays
      if (totalH > shopH) {
        addPart(
          aBucket,
          makeScaledBox(lw * 0.96, totalH - shopH, ld * 0.96, 8, Math.max(4, (fl - 1) * 2)),
          0,
          shopH + (totalH - shopH) * 0.5,
          0
        );
        for (let f = 1; f < fl; f++) {
          const by = shopH + (f - 1) * floorH + 0.25;
          if (by > totalH - 0.8) break;
          addPart('trim', makeScaledBox(lw * 0.98, 0.16, ld * 0.98, 8, 1), 0, by, 0, trimHex);
          const mBalW = lw * 0.72;
          addPart('trim', makeScaledBox(mBalW, 0.18, 0.86, 6, 1), 0, by + 0.04, ld * 0.5 + 0.34, 0xeae5dc);
          addPart('metalDark', makeScaledBox(mBalW, 0.07, 0.07, 6, 1), 0, by + 0.78, ld * 0.5 + 0.74, 0x334155);
          addPart('metalDark', makeScaledBox(mBalW, 0.045, 0.055, 6, 1), 0, by + 0.44, ld * 0.5 + 0.74, 0x334155);
          for (const bx of [-mBalW * 0.46, 0, mBalW * 0.46]) {
            addPart('metalDark', makeScaledBox(0.07, 0.68, 0.07, 1, 1), bx, by + 0.44, ld * 0.5 + 0.74, 0x334155);
          }
        }
      }

      // Parapet & colorful corrugated metal cap
      addPart('trim', makeScaledBox(lw + 0.4, 0.35, ld + 0.4, 8, 1), 0, totalH + 0.16, 0, trimHex);
      addPart('roofs', makeScaledBox(lw + 0.52, 0.55, ld + 0.52, 8, 8), 0, totalH + 0.5, 0, roofHex);
      addPart('crownGlow', makeScaledBox(lw * 0.78, 0.24, 0.24, 6, 1), 0, 3.28, ld * 0.5 + 0.2);

      dummy.position.set(c.x, baseY + totalH + 1.15, c.z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(1.1, 0.85, 1.1);
      dummy.updateMatrix();
      districtHvac.get(c.districtId)!.push(dummy.matrix.clone());

      addLodPart(lodBodyBuckets.get(c.districtId)!, new THREE.BoxGeometry(lw, totalH * 0.92, ld), 0, totalH * 0.46, 0, lodBodyHex);
      addLodPart(lodRoofBuckets.get(c.districtId)!, new THREE.BoxGeometry(lw + 0.5, 0.9, ld + 0.5), 0, totalH * 0.96, 0, roofHex);
    } else if (c.archetype === 'industrial_hall') {
      totalH = 7.5 + s1 * 3.8;
      roofHex = IND_ROOF_PALETTE[Math.floor(s3 * IND_ROOF_PALETTE.length) % IND_ROOF_PALETTE.length];
      lodBodyHex = 0x9ca3af;
      minimapColor = '#64748b';

      // Concrete masonry dado + ribbed steel bay body
      addPart('trim', makeScaledBox(lw, 2.4, ld, 8, 3), 0, 1.2, 0, 0x94a3b8);
      addPart('roofs', makeScaledBox(lw - 0.15, totalH - 2.4, ld - 0.15, 10, 6), 0, 2.4 + (totalH - 2.4) * 0.5, 0, 0xcbd5e1);

      // Exterior structural steel I-beam portal columns along walls
      const bays = Math.max(2, Math.floor(lw / 4.5));
      for (let bi = 0; bi <= bays; bi++) {
        const bx = -lw * 0.5 + (bi / bays) * lw;
        for (const sz of [-1, 1]) {
          addPart('metalDark', makeScaledBox(0.32, totalH, 0.42, 1, 6), bx, totalH * 0.5, sz * (ld * 0.5 + 0.08), 0x334155);
        }
      }

      // Freight roller shutter door + loading bay canopy + dock bollards
      addPart('metalDark', makeScaledBox(Math.min(4.2, lw * 0.42), 3.4, 0.24, 4, 3), 0, 1.7, ld * 0.5 + 0.04, 0x1e293b);
      addPart('roofs', makeScaledBox(Math.min(5.2, lw * 0.52), 0.22, 1.9, 4, 2), 0, 3.7, ld * 0.5 + 0.85, roofHex);
      for (const sx of [-1, 1]) {
        addPart('trim', makeScaledBox(0.24, 0.95, 0.24, 1, 1), sx * Math.min(2.3, lw * 0.24), 0.48, ld * 0.5 + 0.85, 0xeab308);
      }

      // Gable/pitched corrugated metal roof + translucent clerestory monitor
      const roofH = 2.0;
      const gRoof = new THREE.CylinderGeometry(lw * 0.5, lw * 0.56, roofH, 4);
      addPart('roofs', gRoof, 0, totalH + roofH * 0.5, 0, roofHex, Math.PI * 0.25);
      addPart('trim', makeScaledBox(lw * 0.46, 0.85, ld * 0.78, 8, 2), 0, totalH + roofH * 0.7, 0, 0xe2e8f0);
      totalH += roofH;

      addLodPart(lodBodyBuckets.get(c.districtId)!, new THREE.BoxGeometry(lw, totalH * 0.84, ld), 0, totalH * 0.42, 0, lodBodyHex);
      addLodPart(lodRoofBuckets.get(c.districtId)!, new THREE.CylinderGeometry(lw * 0.5, lw * 0.56, 2.0, 4), 0, totalH * 0.9, 0, roofHex, Math.PI * 0.25);
    } else if (c.archetype === 'civic_block') {
      totalH = Math.max(12, Math.round(c.floors * 3.4));
      lodBodyHex = 0xe2e8f0;
      minimapColor = '#10b981';

      // Grand ground colonnade podium + glazed institutional atrium + deep sun-shading fins
      addPart('trim', makeScaledBox(lw, totalH, ld, 8, 8), 0, totalH * 0.5, 0, 0xe7dfd1);
      addPart('shopfront', makeScaledBox(lw * 0.64, 3.3, ld + 0.14, 6, 3.2), 0, 1.75, 0);
      addPart('glassTeal', makeScaledBox(lw * 0.56, totalH - 4.4, ld + 0.26, 8, 8), 0, 3.6 + (totalH - 4.4) * 0.5, 0);
      addPart('glassTeal', makeScaledBox(lw + 0.2, totalH - 4.4, ld * 0.56, 8, 8), 0, 3.6 + (totalH - 4.4) * 0.5, 0);
      // Vertical brise-soleil stone fins across front glass atrium
      for (const fx of [-lw * 0.22, 0, lw * 0.22]) {
        addPart('trim', makeScaledBox(0.32, totalH - 1.0, ld + 0.52, 2, 8), fx, totalH * 0.5, 0, 0xdad3c7);
      }
      const roofH = 1.4;
      addPart('roofs', makeScaledBox(lw + 0.6, roofH, ld + 0.6, 8, 8), 0, totalH + roofH * 0.5, 0, roofHex);
      addPart('crownGlow', makeScaledBox(lw * 0.58, 0.34, ld + 0.34, 8, 1), 0, totalH - 0.5, 0);
      totalH += roofH;

      addLodPart(lodBodyBuckets.get(c.districtId)!, new THREE.BoxGeometry(lw, totalH * 0.9, ld), 0, totalH * 0.45, 0, lodBodyHex);
      addLodPart(lodRoofBuckets.get(c.districtId)!, new THREE.BoxGeometry(lw + 0.5, 1.3, ld + 0.5), 0, totalH * 0.94, 0, roofHex);
    } else {
      // 'villa_compound' — Distinct Karen-Ridge stone gated villa OR Pwani Swahili coastal pavilion
      const isCoastal = c.districtId === 'coastal';
      totalH = c.floors >= 3 ? 8.2 : 6.4;
      roofHex = isCoastal
        ? 0x0f766e
        : VILLA_ROOF_PALETTE[Math.floor(s3 * VILLA_ROOF_PALETTE.length) % VILLA_ROOF_PALETTE.length];
      lodBodyHex = isCoastal ? 0xf2ead8 : 0xf5ebd6;
      minimapColor = isCoastal ? '#2dd4bf' : '#a3e635';

      const vBucket: BucketKey = isCoastal ? 'aptCream' : 'aptCream';
      // Coral stone dado base in Pwani + windowed pavilion above
      if (isCoastal) {
        addPart('coralStone', makeScaledBox(lw * 0.9, 1.4, ld * 0.56, 8, 2), 0, 0.7, -ld * 0.16);
      }
      addPart(vBucket, makeScaledBox(lw * 0.88, totalH, ld * 0.54, 8, 6), 0, totalH * 0.5, -ld * 0.16);
      const mainRoofH = isCoastal ? 0.75 : 2.1;
      if (isCoastal) {
        addPart('trim', makeScaledBox(lw * 0.92, 0.52, ld * 0.58, 6, 1), 0, totalH + 0.25, -ld * 0.16, 0xede6d8);
        addPart('roofs', makeScaledBox(lw * 0.74, 0.32, ld * 0.42, 6, 4), 0, totalH + 0.62, -ld * 0.16, roofHex);
      } else {
        isHippedLod = true;
        addPart(
          'roofs',
          new THREE.ConeGeometry(Math.hypot(lw * 0.92, ld * 0.58) * 0.52, mainRoofH, 4),
          0,
          totalH + mainRoofH * 0.5,
          -ld * 0.16,
          roofHex,
          Math.PI * 0.25
        );
      }
      // Wing / veranda annex
      const wingH = totalH * 0.76;
      addPart(isCoastal ? 'coralStone' : 'aptOchre', makeScaledBox(lw * 0.44, wingH, ld * 0.4, 6, 5), -lw * 0.2, wingH * 0.5, ld * 0.2);
      if (isCoastal) {
        addPart('glassTeal', makeScaledBox(lw * 0.32, 1.8, ld * 0.44, 4, 2), -lw * 0.2, wingH * 0.52, ld * 0.2);
        addPart('trim', makeScaledBox(lw * 0.48, 0.42, ld * 0.44, 4, 1), -lw * 0.2, wingH + 0.2, ld * 0.2, 0xede6d8);
      } else {
        addPart(
          'roofs',
          new THREE.ConeGeometry(Math.hypot(lw * 0.48, ld * 0.44) * 0.52, 1.5, 4),
          -lw * 0.2,
          wingH + 0.75,
          ld * 0.2,
          roofHex,
          Math.PI * 0.25
        );
      }

      // Authentic Nairobi Karen-Ridge perimeter stone compound wall & entrance gate posts
      if (!isCoastal) {
        const wallH = 1.55;
        addPart('trim', makeScaledBox(lw, wallH, 0.28, 6, 2), 0, wallH * 0.5, -ld * 0.5 + 0.14, 0xc7bfb2);
        addPart('trim', makeScaledBox(0.28, wallH, ld, 6, 2), -lw * 0.5 + 0.14, wallH * 0.5, 0, 0xc7bfb2);
        addPart('trim', makeScaledBox(0.28, wallH, ld, 6, 2), lw * 0.5 - 0.14, wallH * 0.5, 0, 0xc7bfb2);
        // Front compound walls leaving center driveway gate gap + gate pillars
        addPart('trim', makeScaledBox(lw * 0.28, wallH, 0.28, 3, 2), -lw * 0.36, wallH * 0.5, ld * 0.5 - 0.14, 0xc7bfb2);
        addPart('trim', makeScaledBox(lw * 0.28, wallH, 0.28, 3, 2), lw * 0.36, wallH * 0.5, ld * 0.5 - 0.14, 0xc7bfb2);
        addPart('metalDark', makeScaledBox(lw * 0.32, 1.35, 0.12, 3, 2), 0, 0.72, ld * 0.5 - 0.14, 0x1f2937);
      }

      totalH += mainRoofH;
      addLodPart(lodBodyBuckets.get(c.districtId)!, new THREE.BoxGeometry(lw * 0.9, totalH * 0.78, ld * 0.6), 0, totalH * 0.39, -ld * 0.12, lodBodyHex);
      if (isHippedLod) {
        addLodPart(lodRoofBuckets.get(c.districtId)!, new THREE.ConeGeometry(Math.hypot(lw * 0.92, ld * 0.62) * 0.5, 2.0, 4), 0, totalH * 0.78 + 0.9, -ld * 0.12, roofHex, Math.PI * 0.25);
      } else {
        addLodPart(lodRoofBuckets.get(c.districtId)!, new THREE.BoxGeometry(lw * 0.9, 0.65, ld * 0.6), 0, totalH * 0.85, -ld * 0.12, roofHex);
      }
    }

    // Register real physics collider & minimap rectangle
    const buildId = `infill_${c.districtId}_${totalAdded}`;
    collisions.addBox(buildId, c.x, c.z, c.w, c.d, totalH, 'building');
    minimapBuildings.push({ x: c.x, z: c.z, w: c.w, d: c.d, color: minimapColor });

    addedByDistrict[c.districtId] += 1;
    totalAdded += 1;
  }

  // Shared geometries for rooftop InstancedMesh batches
  const tankGeo = trackGeo(new THREE.CylinderGeometry(0.65, 0.65, 1.45, 8));
  const hvacGeo = trackGeo(new THREE.BoxGeometry(1.6, 1.0, 1.3));
  const beaconGeo = trackGeo(new THREE.SphereGeometry(0.36, 7, 7));
  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff3b1f,
      emissive: new THREE.Color(0xff3b1f),
      emissiveIntensity: 1.85,
      roughness: 0.25,
    })
  );

  const districtGroups = new Map<DistrictId, THREE.Group>();
  const skylineLodGroups = new Map<DistrictId, THREE.Group>();

  for (const d of ALL_DISTRICTS) {
    const dg = new THREE.Group();
    dg.name = `infill_${d}_core`;
    const buckets = districtBuckets.get(d)!;

    buckets.forEach((geos, bucketKey) => {
      if (geos.length === 0) return;
      const merged = mergeGeometries(geos, false);
      for (let k = 0; k < geos.length; k++) geos[k].dispose();
      if (!merged) return;

      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      disposables.push(merged);

      const mesh = new THREE.Mesh(merged, bucketMaterialMap[bucketKey]);
      mesh.castShadow = enableShadows && bucketKey !== 'crownGlow';
      mesh.receiveShadow = enableShadows;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      dg.add(mesh);
    });

    const addInst = (matrices: THREE.Matrix4[], geo: THREE.BufferGeometry, mat: THREE.Material) => {
      if (matrices.length === 0) return;
      const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
      for (let i = 0; i < matrices.length; i++) {
        inst.setMatrixAt(i, matrices[i]);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingBox();
      inst.computeBoundingSphere();
      dg.add(inst);
    };

    addInst(districtTanksBlue.get(d)!, tankGeo, archMats.waterTankBlue);
    addInst(districtTanksBlack.get(d)!, tankGeo, archMats.waterTankBlack);
    addInst(districtHvac.get(d)!, hvacGeo, archMats.brushedSteel);
    addInst(districtBeacons.get(d)!, beaconGeo, beaconMat);

    group.add(dg);
    districtGroups.set(d, dg);

    // Build ultra-light 3-draw-call skyline LOD group for dormant sectors
    const lodG = new THREE.Group();
    lodG.name = `infill_${d}_skyline_lod`;
    lodG.visible = false;

    const lBody = lodBodyBuckets.get(d)!;
    if (lBody.length > 0) {
      const mBody = mergeGeometries(lBody, false);
      for (let k = 0; k < lBody.length; k++) lBody[k].dispose();
      if (mBody) {
        mBody.computeBoundingBox();
        mBody.computeBoundingSphere();
        disposables.push(mBody);
        const mesh = new THREE.Mesh(mBody, lodBodyMat);
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        lodG.add(mesh);
      }
    }

    const lRoof = lodRoofBuckets.get(d)!;
    if (lRoof.length > 0) {
      const mRoof = mergeGeometries(lRoof, false);
      for (let k = 0; k < lRoof.length; k++) lRoof[k].dispose();
      if (mRoof) {
        mRoof.computeBoundingBox();
        mRoof.computeBoundingSphere();
        disposables.push(mRoof);
        const mesh = new THREE.Mesh(mRoof, lodRoofMat);
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        lodG.add(mesh);
      }
    }

    const lGlow = lodGlowBuckets.get(d)!;
    if (lGlow.length > 0) {
      const mGlow = mergeGeometries(lGlow, false);
      for (let k = 0; k < lGlow.length; k++) lGlow[k].dispose();
      if (mGlow) {
        mGlow.computeBoundingBox();
        mGlow.computeBoundingSphere();
        disposables.push(mGlow);
        const mesh = new THREE.Mesh(mGlow, lodNightGlowMat);
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        lodG.add(mesh);
      }
    }

    group.add(lodG);
    skylineLodGroups.set(d, lodG);
  }

  return {
    group,
    districtGroups,
    skylineLodGroups,
    totalAdded,
    addedByDistrict,
    minimapBuildings,
  };
}
