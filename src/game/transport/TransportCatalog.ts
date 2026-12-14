import type { DistrictId, Vec2 } from '../types';

export interface RailStationDef {
  id: string;
  code: string;
  name: string;
  shortName: string;
  districtId: DistrictId;
  /** Exact track-center position where train pauses */
  x: number;
  z: number;
  /** Track elevation at station (5.6 = elevated viaduct, 0.0 = grade-level) */
  trackY: number;
  /** Direction along track (+Z = 0, radians) */
  trackYaw: number;
  /** Which side of the track the platform sits (+1 right / -1 left) */
  platformSide: 1 | -1;
  /** Safe ground-level entrance / fast-travel point outside ticket booth */
  entrancePos: Vec2;
  /** Normalized progress along closed Metro-Rail loop [0..1), computed at module init */
  loopProgress: number;
  isCentral?: boolean;
  connections: string;
  accentColor: string;
  platformLength: number;
}

export interface RailCrossingDef {
  id: string;
  x: number;
  z: number;
  yaw: number;
  label: string;
}

export interface TrainSpec {
  id: string;
  name: string;
  lineCode: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  initialProgress: number;
  cruiseSpeedMs: number;
  carCount: number;
}

export interface HelipadDef {
  id: string;
  name: string;
  shortName: string;
  districtId: DistrictId;
  x: number;
  y: number;
  z: number;
  radius: number;
  code: string;
  accentColor: string;
  spawnModel?: 'simba_h145' | 'pwani_aw139';
}

export interface HelicopterModelSpec {
  id: 'simba_h145' | 'pwani_aw139';
  name: string;
  operator: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  gearKind: 'skids' | 'wheels';
  maxSpeedMs: number;
  climbSpeedMs: number;
  rotorRadius: number;
}

export interface AirportDef {
  id: 'mkia' | 'pwani_strip';
  iata: string;
  name: string;
  shortName: string;
  districtId: DistrictId;
  terminalPos: Vec2;
  fastTravelPos: Vec2;
  runwayCenter: Vec2;
  runwayLength: number;
  runwayWidth: number;
  /** Heading of primary takeoff direction (+X = Math.PI/2, -X = -Math.PI/2) */
  runwayYaw: number;
  takeoffStart: { x: number; z: number; yaw: number };
  designator: string;
  accentColor: string;
  services: string;
}

export interface AircraftModelSpec {
  id: 'safari_e190' | 'kili_dash8';
  name: string;
  airline: string;
  kind: 'jet' | 'turboprop';
  description: string;
  fuselageColor: string;
  tailColor: string;
  accentColor: string;
  wingspan: number;
  length: number;
  cruiseSpeedMs: number;
  takeoffSpeedMs: number;
  maxSpeedMs: number;
}

export interface AircraftSpawnDef {
  id: string;
  modelId: AircraftModelSpec['id'];
  airportId: AirportDef['id'];
  gateLabel: string;
  x: number;
  z: number;
  yaw: number;
}

export interface RailSamplePoint {
  x: number;
  y: number;
  z: number;
  yaw: number;
  slopePitch: number;
  isBridge: boolean;
  isGrade: boolean;
  dist: number;
}

/**
 * Closed Mji Mkuu Metro-Rail Loop control points (clockwise from North-West Airport spur).
 * Carefully routed along the wide open ±138m corridor between the inner ring road (±128m)
 * and the outer districts (±150m+), plus a smooth scenic spur reaching Mji Mkuu International Airport!
 *
 * Bridges span smoothly at y = 5.8m over all 4 arterial highways (x=0 and z=0).
 * Grade-level sections (y = 0.25m) gently touch down at Airport Terminal West & SE Industrial Apron
 * with animated railway crossing barriers!
 */
const RAW_LOOP_VERTICES: ReadonlyArray<{ x: number; z: number; y: number }> = [
  // North segment running EAST from Airport Terminal to Karen-Ridge & NE corner
  { x: -196, z: -138, y: 0.28 }, // Airport Station (grade-level right beside MKIA entrance!)
  { x: -162, z: -138, y: 1.8 },
  { x: -124, z: -138, y: 5.6 },
  { x: -64, z: -138, y: 5.8 },
  { x: 0, z: -138, y: 5.8 }, // Bridge over North Highway (Karen-Ridge)
  { x: 56, z: -138, y: 5.6 }, // Karen-Ridge Elevated Station
  { x: 118, z: -138, y: 5.6 },
  // NE rounded corner
  { x: 132, z: -134, y: 5.6 },
  { x: 138, z: -120, y: 5.6 },
  // East segment running SOUTH through Enterprise Industrial
  { x: 138, z: -64, y: 5.6 },
  { x: 138, z: 0, y: 5.8 }, // Bridge over East Highway (Enterprise)
  { x: 138, z: 54, y: 5.6 }, // Enterprise Industrial Station
  { x: 138, z: 118, y: 5.6 },
  // SE rounded corner
  { x: 134, z: 132, y: 5.6 },
  { x: 120, z: 138, y: 5.6 },
  // South segment running WEST through Central Grand Station & Pwani Coast
  { x: 64, z: 138, y: 5.6 }, // Mji Mkuu Central Grand Railway Station
  { x: 0, z: 138, y: 5.8 }, // Bridge over South Highway (Pwani)
  { x: -58, z: 138, y: 5.6 }, // Pwani Coastal Station
  { x: -118, z: 138, y: 5.6 },
  // SW rounded corner
  { x: -132, z: 134, y: 5.6 },
  { x: -138, z: 120, y: 5.6 },
  // West segment running NORTH through Westgate Commercial
  { x: -138, z: 64, y: 5.6 },
  { x: -138, z: 0, y: 5.8 }, // Bridge over West Highway (Westgate)
  { x: -138, z: -56, y: 5.6 }, // Westgate Commercial Station
  { x: -138, z: -98, y: 4.8 },
  // Smooth sweeping curve west into Mji Mkuu International Airport apron (grade-level crossing!)
  { x: -148, z: -118, y: 3.1 },
  { x: -176, z: -124, y: 1.4 },
  { x: -214, z: -128, y: 0.28 },
  { x: -222, z: -134, y: 0.28 },
];

/** Catmull-Rom interpolation on a closed loop (zero Three.js dependency so UI/Node import cleanly) */
function buildClosedRailSpline(sampleCount = 480): {
  samples: RailSamplePoint[];
  totalLength: number;
} {
  const pts = RAW_LOOP_VERTICES;
  const n = pts.length;

  const evalCR = (p0: number, p1: number, p2: number, p3: number, t: number): number => {
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      0.5 *
      (2 * p1 +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
    );
  };

  // Oversample first to compute accurate arc-length table for uniform train speed
  const denseN = sampleCount * 2;
  const rawX = new Float64Array(denseN);
  const rawY = new Float64Array(denseN);
  const rawZ = new Float64Array(denseN);
  const cumLen = new Float64Array(denseN + 1);

  for (let i = 0; i < denseN; i++) {
    const u = (i / denseN) * n;
    const seg = Math.floor(u) % n;
    const t = u - Math.floor(u);
    const a = pts[(seg - 1 + n) % n];
    const b = pts[seg];
    const c = pts[(seg + 1) % n];
    const d = pts[(seg + 2) % n];
    rawX[i] = evalCR(a.x, b.x, c.x, d.x, t);
    rawY[i] = Math.max(0.28, Math.min(6.0, evalCR(a.y, b.y, c.y, d.y, t)));
    rawZ[i] = evalCR(a.z, b.z, c.z, d.z, t);
    if (i > 0) {
      cumLen[i] =
        cumLen[i - 1] +
        Math.hypot(rawX[i] - rawX[i - 1], rawY[i] - rawY[i - 1], rawZ[i] - rawZ[i - 1]);
    }
  }
  const totalLength =
    cumLen[denseN - 1] +
    Math.hypot(rawX[0] - rawX[denseN - 1], rawY[0] - rawY[denseN - 1], rawZ[0] - rawZ[denseN - 1]);
  cumLen[denseN] = totalLength;

  // Resample uniformly by arc length
  const samples: RailSamplePoint[] = [];
  let cursor = 0;
  for (let i = 0; i < sampleCount; i++) {
    const targetD = (i / sampleCount) * totalLength;
    while (cursor < denseN - 1 && cumLen[cursor + 1] < targetD) cursor++;
    const segLen = Math.max(1e-5, cumLen[cursor + 1] - cumLen[cursor]);
    const frac = (targetD - cumLen[cursor]) / segLen;
    const nextIdx = (cursor + 1) % denseN;
    const x = rawX[cursor] + (rawX[nextIdx] - rawX[cursor]) * frac;
    const y = rawY[cursor] + (rawY[nextIdx] - rawY[cursor]) * frac;
    const z = rawZ[cursor] + (rawZ[nextIdx] - rawZ[cursor]) * frac;
    const isBridge =
      y > 4.5 &&
      ((Math.abs(x) < 16 && Math.abs(Math.abs(z) - 138) < 10) ||
        (Math.abs(z) < 16 && Math.abs(Math.abs(x) - 138) < 10));
    samples.push({
      x,
      y,
      z,
      yaw: 0,
      slopePitch: 0,
      isBridge,
      isGrade: y < 0.75,
      dist: targetD,
    });
  }

  for (let i = 0; i < sampleCount; i++) {
    const prev = samples[(i - 1 + sampleCount) % sampleCount];
    const next = samples[(i + 1) % sampleCount];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const dz = next.z - prev.z;
    const horiz = Math.max(1e-4, Math.hypot(dx, dz));
    samples[i].yaw = Math.atan2(dx, dz);
    samples[i].slopePitch = Math.atan2(dy, horiz);
  }

  return { samples, totalLength };
}

const BUILT_RAIL = buildClosedRailSpline(480);
export const RAIL_SAMPLES: readonly RailSamplePoint[] = BUILT_RAIL.samples;
export const RAIL_TOTAL_LENGTH = BUILT_RAIL.totalLength;

/**
 * Samples the closed Metro-Rail loop at normalized progress `u` (wraps cleanly modulo 1).
 * Mutates `out` to avoid allocations inside the render loop.
 */
export function sampleRailAtProgress(
  u: number,
  out: { x: number; y: number; z: number; yaw: number; slopePitch: number }
): void {
  const n = RAIL_SAMPLES.length;
  const wrapped = ((u % 1) + 1) % 1;
  const f = wrapped * n;
  const i0 = Math.floor(f) % n;
  const i1 = (i0 + 1) % n;
  const t = f - Math.floor(f);
  const a = RAIL_SAMPLES[i0];
  const b = RAIL_SAMPLES[i1];
  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  out.z = a.z + (b.z - a.z) * t;

  let dyaw = ((b.yaw - a.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (dyaw < -Math.PI) dyaw += Math.PI * 2;
  out.yaw = a.yaw + dyaw * t;
  out.slopePitch = a.slopePitch + (b.slopePitch - a.slopePitch) * t;
}

function findClosestLoopProgress(tx: number, tz: number): { progress: number; sample: RailSamplePoint } {
  let bestI = 0;
  let bestD = Infinity;
  for (let i = 0; i < RAIL_SAMPLES.length; i++) {
    const s = RAIL_SAMPLES[i];
    const d = (s.x - tx) * (s.x - tx) + (s.z - tz) * (s.z - tz);
    if (d < bestD) {
      bestD = d;
      bestI = i;
    }
  }
  return { progress: bestI / RAIL_SAMPLES.length, sample: RAIL_SAMPLES[bestI] };
}

function makeStation(
  def: Omit<RailStationDef, 'x' | 'z' | 'trackY' | 'trackYaw' | 'loopProgress'> & {
    approxX: number;
    approxZ: number;
  }
): RailStationDef {
  const { progress, sample } = findClosestLoopProgress(def.approxX, def.approxZ);
  return {
    id: def.id,
    code: def.code,
    name: def.name,
    shortName: def.shortName,
    districtId: def.districtId,
    x: sample.x,
    z: sample.z,
    trackY: sample.y,
    trackYaw: sample.yaw,
    platformSide: def.platformSide,
    entrancePos: def.entrancePos,
    loopProgress: progress,
    isCentral: def.isCentral,
    connections: def.connections,
    accentColor: def.accentColor,
    platformLength: def.platformLength,
  };
}

/**
 * 6 passenger railway stations linking every district of Mji Mkuu + the International Airport.
 */
export const RAIL_STATIONS: readonly RailStationDef[] = [
  makeStation({
    id: 'stn_airport',
    code: 'M1',
    name: 'Mji Mkuu Int’l Airport Station',
    shortName: 'Airport Stn',
    districtId: 'commercial',
    approxX: -196,
    approxZ: -138,
    platformSide: -1,
    entrancePos: { x: -196, z: -149 },
    connections: 'MKIA Terminal · Shuttle & Taxi · Gate A1–A4',
    accentColor: '#38bdf8',
    platformLength: 36,
  }),
  makeStation({
    id: 'stn_karen',
    code: 'M2',
    name: 'Karen-Ridge Highland Station',
    shortName: 'Karen-Ridge',
    districtId: 'suburban',
    approxX: 56,
    approxZ: -138,
    platformSide: -1,
    entrancePos: { x: 56, z: -151 },
    connections: 'Botanical Park · University Quad · Press House',
    accentColor: '#34d399',
    platformLength: 30,
  }),
  makeStation({
    id: 'stn_enterprise',
    code: 'M3',
    name: 'Enterprise Industrial Station',
    shortName: 'Enterprise',
    districtId: 'industrial',
    approxX: 138,
    approxZ: 54,
    platformSide: -1,
    entrancePos: { x: 151, z: 54 },
    connections: 'Auto Garage · Freight Co-op · Container Yard',
    accentColor: '#fb923c',
    platformLength: 30,
  }),
  makeStation({
    id: 'stn_central',
    code: 'M4',
    name: 'Mji Mkuu Central Station',
    shortName: 'Central Stn',
    districtId: 'residential',
    approxX: 64,
    approxZ: 138,
    platformSide: 1,
    entrancePos: { x: 64, z: 121 },
    isCentral: true,
    connections: 'Grand Interchange · CBD · Kilimani · Stadium',
    accentColor: '#f3b444',
    platformLength: 42,
  }),
  makeStation({
    id: 'stn_pwani',
    code: 'M5',
    name: 'Pwani Coastal Station',
    shortName: 'Pwani Coast',
    districtId: 'coastal',
    approxX: -58,
    approxZ: 138,
    platformSide: -1,
    entrancePos: { x: -58, z: 151 },
    connections: 'Coral Beach · Spice Café · Old Dhow Pier',
    accentColor: '#2dd4bf',
    platformLength: 30,
  }),
  makeStation({
    id: 'stn_westgate',
    code: 'M6',
    name: 'Westgate Commercial Station',
    shortName: 'Westgate',
    districtId: 'commercial',
    approxX: -138,
    approxZ: -56,
    platformSide: -1,
    entrancePos: { x: -151, z: -56 },
    connections: 'Kibo Tower · Savanna Hotel · Galleria Mall',
    accentColor: '#f59e0b',
    platformLength: 30,
  }),
].sort((a, b) => a.loopProgress - b.loopProgress);

/** Animated grade-level railway crossing gates along the Airport connector road */
export const RAIL_CROSSINGS: readonly RailCrossingDef[] = [
  {
    id: 'xing_airport_ave',
    x: -188,
    z: -138,
    yaw: 0,
    label: 'Airport Boulevard Crossing',
  },
];

/** Two active 3-car Metro-Rail passenger trains circulating clockwise on offset timetable */
export const TRAIN_SPECS: readonly TrainSpec[] = [
  {
    id: 'train_savanna_01',
    name: 'Savanna Express 01',
    lineCode: 'LINE M · CLOCKWISE',
    primaryColor: '#14532d',
    secondaryColor: '#f4f1ea',
    accentColor: '#e59a24',
    initialProgress: RAIL_STATIONS.find((s) => s.id === 'stn_central')?.loopProgress ?? 0.5,
    cruiseSpeedMs: 22,
    carCount: 3,
  },
  {
    id: 'train_jacaranda_02',
    name: 'Jacaranda Metro 02',
    lineCode: 'LINE M · AIRPORT EXP',
    primaryColor: '#1e3a5f',
    secondaryColor: '#f1f5f9',
    accentColor: '#e11d48',
    initialProgress: RAIL_STATIONS.find((s) => s.id === 'stn_airport')?.loopProgress ?? 0.0,
    cruiseSpeedMs: 22,
    carCount: 3,
  },
];

/** Two distinct helicopter models */
export const HELICOPTER_MODELS: Record<HelicopterModelSpec['id'], HelicopterModelSpec> = {
  simba_h145: {
    id: 'simba_h145',
    name: 'Simba Air H-145',
    operator: 'Mji Mkuu Executive Charter',
    description: 'Agile twin-turbine executive helicopter with panoramic cabin glass and landing skids.',
    primaryColor: '#0f5132',
    secondaryColor: '#f8f5ec',
    accentColor: '#e59a24',
    gearKind: 'skids',
    maxSpeedMs: 36,
    climbSpeedMs: 14,
    rotorRadius: 5.2,
  },
  pwani_aw139: {
    id: 'pwani_aw139',
    name: 'Pwani Rescue AW-139',
    operator: 'Coast Guard & Utility Wing',
    description: 'High-visibility coastal rescue helicopter with wheeled landing gear and twin sliding doors.',
    primaryColor: '#b91c1c',
    secondaryColor: '#f8fafc',
    accentColor: '#facc15',
    gearKind: 'wheels',
    maxSpeedMs: 40,
    climbSpeedMs: 15,
    rotorRadius: 5.8,
  },
};

/** Four marked helipads across Mji Mkuu */
export const HELIPADS: readonly HelipadDef[] = [
  {
    id: 'pad_cbd',
    name: 'CBD West Sky-Helipad',
    shortName: 'CBD Helipad',
    districtId: 'cbd',
    x: -96,
    y: 0.18,
    z: 32,
    radius: 8.5,
    code: 'H1',
    accentColor: '#e59a24',
    spawnModel: 'simba_h145',
  },
  {
    id: 'pad_airport',
    name: 'MKIA Airport Executive Helipad',
    shortName: 'MKIA Helipad',
    districtId: 'commercial',
    x: -158,
    y: 0.18,
    z: -164,
    radius: 8.5,
    code: 'H2',
    accentColor: '#38bdf8',
    spawnModel: 'simba_h145',
  },
  {
    id: 'pad_pwani',
    name: 'Pwani Coastal Rescue Helipad',
    shortName: 'Pwani Helipad',
    districtId: 'coastal',
    x: -90,
    y: 0.18,
    z: 164,
    radius: 8.5,
    code: 'H3',
    accentColor: '#ef4444',
    spawnModel: 'pwani_aw139',
  },
  {
    id: 'pad_enterprise',
    name: 'Enterprise Depot Helipad',
    shortName: 'Enterprise Pad',
    districtId: 'industrial',
    x: 166,
    y: 0.18,
    z: -74,
    radius: 8.5,
    code: 'H4',
    accentColor: '#fb923c',
  },
];

/** International Airport (NW Airport District) + Pwani Regional Airstrip (SE) */
export const AIRPORTS: readonly AirportDef[] = [
  {
    id: 'mkia',
    iata: 'MJM',
    name: 'Mji Mkuu International Airport',
    shortName: 'Int’l Airport',
    districtId: 'commercial',
    terminalPos: { x: -206, z: -182 },
    fastTravelPos: { x: -206, z: -162 },
    runwayCenter: { x: -270, z: -254 },
    runwayLength: 260,
    runwayWidth: 22,
    runwayYaw: Math.PI / 2, // East-West 09/27
    takeoffStart: { x: -380, z: -254, yaw: Math.PI / 2 },
    designator: 'RWY 09 / 27',
    accentColor: '#38bdf8',
    services: 'Terminal · Gates A1–A4 · ATC Tower · Hangars · Cargo · Metro M1',
  },
  {
    id: 'pwani_strip',
    iata: 'PWN',
    name: 'Pwani Regional Airstrip',
    shortName: 'Pwani Airstrip',
    districtId: 'coastal',
    terminalPos: { x: 210, z: 158 },
    fastTravelPos: { x: 204, z: 164 },
    runwayCenter: { x: 226, z: 184 },
    runwayLength: 168,
    runwayWidth: 18,
    runwayYaw: -Math.PI / 2, // Takeoff heading West toward coast/city
    takeoffStart: { x: 294, z: 184, yaw: -Math.PI / 2 },
    designator: 'RWY 10 / 28',
    accentColor: '#2dd4bf',
    services: 'Coastal Runway · Charter Lounge · Fuel Apron',
  },
];

/** Two distinct playable passenger aeroplane models */
export const AIRCRAFT_MODELS: Record<AircraftModelSpec['id'], AircraftModelSpec> = {
  safari_e190: {
    id: 'safari_e190',
    name: 'SafariWings E-190',
    airline: 'SafariWings International',
    kind: 'jet',
    description: 'Twin-turbofan regional passenger jet with swept winglets, panoramic cockpit, and cabin seating.',
    fuselageColor: '#f4f6f8',
    tailColor: '#14532d',
    accentColor: '#e59a24',
    wingspan: 21,
    length: 20,
    cruiseSpeedMs: 56,
    takeoffSpeedMs: 25,
    maxSpeedMs: 74,
  },
  kili_dash8: {
    id: 'kili_dash8',
    name: 'Kilimanjaro Dash-8',
    airline: 'Kilimanjaro Air Express',
    kind: 'turboprop',
    description: 'High-wing twin turboprop commuter built for short regional hops across East African skies.',
    fuselageColor: '#f7f3eb',
    tailColor: '#991b1b',
    accentColor: '#1e3a8a',
    wingspan: 18.5,
    length: 16.5,
    cruiseSpeedMs: 46,
    takeoffSpeedMs: 20,
    maxSpeedMs: 60,
  },
};

/** Spawned playable aircraft parked cleanly at MKIA gates & Pwani Regional Airstrip */
export const AIRCRAFT_SPAWNS: readonly AircraftSpawnDef[] = [
  {
    id: 'ac_mkia_jet',
    modelId: 'safari_e190',
    airportId: 'mkia',
    gateLabel: 'Gate A1 · MKIA',
    x: -224,
    z: -210,
    yaw: Math.PI, // Nose pointed North toward Taxiway Alpha / Runway
  },
  {
    id: 'ac_mkia_prop',
    modelId: 'kili_dash8',
    airportId: 'mkia',
    gateLabel: 'Gate A2 · MKIA',
    x: -186,
    z: -210,
    yaw: Math.PI,
  },
  {
    id: 'ac_pwani_prop',
    modelId: 'kili_dash8',
    airportId: 'pwani_strip',
    gateLabel: 'Apron 1 · Pwani',
    x: 246,
    z: 164,
    yaw: 0,
  },
];

/** Generous aerial airspace limits so aircraft can bank smoothly around the whole metropolis */
export const AIRSPACE_HALF_EXTENT = 640;
export const AIRSPACE_MAX_ALTITUDE = 158;
export const RAIL_TICKET_FARE_KSH = 50;
