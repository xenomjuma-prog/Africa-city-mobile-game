import type { AABBCollider } from '../types';
import type { DistrictId, StreetDef, StreetHierarchy, StreetVec2 } from '../types';

export interface RoadNodePoint {
  x: number;
  z: number;
}

const pt = (x: number, z: number): StreetVec2 => ({ x, z });

/** Smoothly samples a quadratic Bezier curve into N+1 points. */
function curvePts(p0: StreetVec2, ctrl: StreetVec2, p1: StreetVec2, segments = 8): StreetVec2[] {
  const out: StreetVec2[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const it = 1 - t;
    out.push({
      x: Number((it * it * p0.x + 2 * it * t * ctrl.x + t * t * p1.x).toFixed(2)),
      z: Number((it * it * p0.z + 2 * it * t * ctrl.z + t * t * p1.z).toFixed(2)),
    });
  }
  return out;
}

/** Smoothly samples a circular arc from startAngle to endAngle. */
function arcPts(
  cx: number,
  cz: number,
  radius: number,
  startRad: number,
  endRad: number,
  segments = 12
): StreetVec2[] {
  const out: StreetVec2[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = startRad + (endRad - startRad) * t;
    out.push({
      x: Number((cx + Math.cos(a) * radius).toFixed(2)),
      z: Number((cz + Math.sin(a) * radius).toFixed(2)),
    });
  }
  return out;
}

function makeRoundaboutStreet(
  id: string,
  name: string,
  districtId: DistrictId,
  cx: number,
  cz: number,
  innerRadius: number,
  outerRadius: number,
  legacyBuilt = false
): StreetDef {
  const midR = (innerRadius + outerRadius) * 0.5;
  return {
    id,
    name,
    districtId,
    hierarchy: 'roundabout',
    width: outerRadius - innerRadius,
    elevationY: 0,
    isPedestrianOnly: false,
    hasSidewalks: true,
    surfaceStyle: 'asphalt',
    speedLimitKmh: 30,
    points: arcPts(cx, cz, midR, 0, Math.PI * 2, 20),
    roundabout: { center: { x: cx, z: cz }, innerRadius, outerRadius },
    legacyBuilt,
  };
}

interface QuickStreetOpts {
  width?: number;
  elevationY?: number;
  isPedestrianOnly?: boolean;
  hasSidewalks?: boolean;
  surfaceStyle?: 'asphalt' | 'paver' | 'gravel_lane';
  speedLimitKmh?: number;
  busStageName?: string;
  oneWay?: boolean;
  legacyBuilt?: boolean;
  onSidewalkPad?: boolean;
}

function defStreet(
  id: string,
  name: string,
  districtId: DistrictId,
  hierarchy: StreetHierarchy,
  points: StreetVec2[],
  opts: QuickStreetOpts = {}
): StreetDef {
  const defaultWidth =
    hierarchy === 'avenue'
      ? 14
      : hierarchy === 'secondary'
      ? 10.5
      : hierarchy === 'residential'
      ? 8.5
      : hierarchy === 'connector'
      ? 10
      : hierarchy === 'flyover_access'
      ? 11
      : hierarchy === 'service'
      ? 6.2
      : hierarchy === 'local_lane'
      ? 5.8
      : hierarchy === 'pedestrian'
      ? 3.8
      : 10;
  const defaultSpeed =
    hierarchy === 'avenue'
      ? 60
      : hierarchy === 'flyover_access'
      ? 70
      : hierarchy === 'secondary' || hierarchy === 'connector'
      ? 50
      : hierarchy === 'residential'
      ? 40
      : hierarchy === 'local_lane' || hierarchy === 'service'
      ? 30
      : hierarchy === 'roundabout'
      ? 30
      : 10;

  return {
    id,
    name,
    districtId,
    hierarchy,
    width: opts.width ?? defaultWidth,
    elevationY: opts.elevationY ?? 0,
    isPedestrianOnly: opts.isPedestrianOnly ?? hierarchy === 'pedestrian',
    hasSidewalks:
      opts.hasSidewalks ??
      (hierarchy === 'avenue' || hierarchy === 'secondary' || hierarchy === 'residential'),
    surfaceStyle:
      opts.surfaceStyle ?? (hierarchy === 'pedestrian' ? 'paver' : 'asphalt'),
    speedLimitKmh: opts.speedLimitKmh ?? defaultSpeed,
    points,
    busStageName: opts.busStageName,
    oneWay: opts.oneWay,
    legacyBuilt: opts.legacyBuilt,
    onSidewalkPad: opts.onSidewalkPad,
  };
}

// =====================================================================
// 1. CBD & UHURU PLAZA STREETS (cbd) — 42 Streets
// =====================================================================
const CBD_STREETS: StreetDef[] = [
  // Core Legacy Avenues & Ring Roads (split cleanly by directional quarters)
  defStreet('cbd_kenyatta_w', 'Kenyatta Avenue West', 'cbd', 'avenue', [pt(-128, 0), pt(0, 0)], {
    width: 14, legacyBuilt: true, busStageName: 'Uhuru Plaza Stage',
  }),
  defStreet('cbd_kenyatta_e', 'Kenyatta Avenue East', 'cbd', 'avenue', [pt(0, 0), pt(128, 0)], {
    width: 14, legacyBuilt: true, busStageName: 'Soko Market Stage',
  }),
  defStreet('cbd_uhuru_n', 'Uhuru Highway North', 'cbd', 'avenue', [pt(0, -128), pt(0, 0)], {
    width: 14, legacyBuilt: true,
  }),
  defStreet('cbd_uhuru_s', 'Uhuru Highway Central', 'cbd', 'avenue', [pt(0, 0), pt(0, 64)], {
    width: 14, legacyBuilt: true, busStageName: 'Amina Corner Stage',
  }),
  defStreet('cbd_biashara', 'Biashara Avenue', 'cbd', 'avenue', [pt(-64, -128), pt(-64, 64)], {
    width: 14, legacyBuilt: true,
  }),
  defStreet('cbd_tom_mboya', 'Tom Mboya Street', 'cbd', 'avenue', [pt(64, -128), pt(64, 64)], {
    width: 14, legacyBuilt: true, busStageName: 'East Terminal Stage',
  }),
  defStreet('cbd_harambee', 'Harambee Avenue', 'cbd', 'avenue', [pt(-128, -64), pt(128, -64)], {
    width: 14, legacyBuilt: true,
  }),
  defStreet('cbd_ring_n', 'Moi Ring North', 'cbd', 'avenue', [pt(-128, -128), pt(128, -128)], {
    width: 12, legacyBuilt: true,
  }),
  defStreet('cbd_ring_w', 'Wabera Ring West', 'cbd', 'secondary', [pt(-128, -128), pt(-128, 64)], {
    width: 12, legacyBuilt: true,
  }),
  defStreet('cbd_ring_e', 'Haile Ring East', 'cbd', 'secondary', [pt(128, -128), pt(128, 64)], {
    width: 12, legacyBuilt: true,
  }),

  // Uhuru Plaza Block (-32, -32) — Pedestrian & Paver Walks atop plaza pad
  defStreet('cbd_plaza_n', 'Uhuru North Promenade', 'cbd', 'pedestrian', [pt(-55, -53), pt(-9, -53)], {
    width: 3.6, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cbd_plaza_e', 'KICC Tower Walk', 'cbd', 'pedestrian', [pt(-10, -54), pt(-10, -9)], {
    width: 3.8, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cbd_plaza_s', 'City Hall Footway', 'cbd', 'pedestrian', [pt(-55, -10), pt(-9, -10)], {
    width: 3.6, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cbd_plaza_w', 'Parliament Concourse Walk', 'cbd', 'pedestrian', [pt(-53, -54), pt(-53, -9)], {
    width: 3.4, onSidewalkPad: true, surfaceStyle: 'paver',
  }),

  // Soko Market & Savanna Bank Block (32, -32)
  defStreet('cbd_soko_north_lane', 'Savanna Bank Service Lane', 'cbd', 'service', [pt(10, -54), pt(54, -54)], {
    width: 4.4, onSidewalkPad: true,
  }),
  defStreet('cbd_soko_arcade', 'Soko Traders Arcade', 'cbd', 'pedestrian', [pt(9, -22.5), pt(40, -22.5)], {
    width: 3.2, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cbd_soko_south_walk', 'Mama Ngina Market Walk', 'cbd', 'pedestrian', [pt(9, -10), pt(54, -10)], {
    width: 3.4, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cbd_soko_west_lane', 'Standard Bazaar Way', 'cbd', 'pedestrian', [pt(11, -54), pt(11, -9)], {
    width: 3.2, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cbd_soko_crescent', 'Savanna Rear Crescent', 'cbd', 'service', curvePts(pt(38, -54), pt(52, -52), pt(52, -37), 8), {
    width: 4.2, onSidewalkPad: true,
  }),

  // Duka Row & Taxi Rank Block (-32, 32)
  defStreet('cbd_duka_walk', 'Duka Front Walk', 'cbd', 'pedestrian', [pt(-13, 9), pt(-13, 55)], {
    width: 3.6, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cbd_equator_service', 'Equator Rear Service Lane', 'cbd', 'service', [pt(-54, 9), pt(-54, 55)], {
    width: 4.2, onSidewalkPad: true,
  }),
  defStreet('cbd_kinyozi_alley', 'Banda Kinyozi Alley', 'cbd', 'local_lane', [pt(-55, 11), pt(-9, 11)], {
    width: 3.8, onSidewalkPad: true,
  }),
  defStreet('cbd_taxi_stage_dr', 'Central Taxi Rank Drive', 'cbd', 'service', [pt(-36, 48), pt(-8, 48)], {
    width: 4.8, onSidewalkPad: true, busStageName: 'Central Taxi Bay',
  }),

  // Amina Kitchen & Rift Plaza Block (32, 32)
  defStreet('cbd_amina_walk', 'Amina Patio Promenade', 'cbd', 'pedestrian', [pt(13, 9), pt(13, 55)], {
    width: 3.4, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cbd_highland_lane', 'Highland Coffee Lane', 'cbd', 'pedestrian', [pt(34, 9), pt(34, 55)], {
    width: 3.2, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cbd_rift_north', 'Rift Terrace North Walk', 'cbd', 'pedestrian', [pt(9, 10.5), pt(55, 10.5)], {
    width: 3.4, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cbd_rift_mid', 'Mfangano Court Lane', 'cbd', 'local_lane', [pt(9, 30), pt(55, 30)], {
    width: 4.0, onSidewalkPad: true,
  }),
  defStreet('cbd_rift_east', 'Rift Arcade East', 'cbd', 'service', [pt(54, 9), pt(54, 55)], {
    width: 4.2, onSidewalkPad: true,
  }),

  // Outer CBD Blocks (NW, N, NE, W, E) — clean interior local & service streets
  defStreet('cbd_kimathi_north_s', 'Kimathi Service South', 'cbd', 'service', [pt(-54, -76), pt(-9, -76)], {
    width: 4.8, onSidewalkPad: true,
  }),
  defStreet('cbd_jacaranda_rear', 'Jacaranda Rear Lane', 'cbd', 'service', [pt(-54, -114), pt(-9, -114)], {
    width: 4.8, onSidewalkPad: true,
  }),
  defStreet('cbd_jacaranda_west', 'Muindi West Lane', 'cbd', 'local_lane', [pt(-50, -116), pt(-50, -74)], {
    width: 4.5, onSidewalkPad: true,
  }),
  defStreet('cbd_harambee_hse_s', 'Harambee Court South', 'cbd', 'service', [pt(9, -76), pt(54, -76)], {
    width: 4.8, onSidewalkPad: true,
  }),
  defStreet('cbd_harambee_hse_n', 'Treasury Back Lane', 'cbd', 'service', [pt(9, -114), pt(54, -114)], {
    width: 4.8, onSidewalkPad: true,
  }),
  defStreet('cbd_treasury_east', 'Koinange East Close', 'cbd', 'local_lane', [pt(50, -116), pt(50, -74)], {
    width: 4.5, onSidewalkPad: true,
  }),
  defStreet('cbd_nw_arcade_e', 'Kipande Market Lane', 'cbd', 'local_lane', [pt(-77, -117), pt(-77, -73)], {
    width: 4.6, onSidewalkPad: true,
  }),
  defStreet('cbd_nw_arcade_s', 'Ngara Gateway Lane', 'cbd', 'service', [pt(-117, -76), pt(-73, -76)], {
    width: 4.6, onSidewalkPad: true,
  }),
  defStreet('cbd_ne_arcade_w', 'River Road Terrace', 'cbd', 'local_lane', [pt(77, -117), pt(77, -73)], {
    width: 4.6, onSidewalkPad: true,
  }),
  defStreet('cbd_ne_arcade_s', 'Luthuli Electronics Walk', 'cbd', 'pedestrian', [pt(73, -76), pt(117, -76)], {
    width: 3.8, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cbd_safari_bay_e', 'Safari Forecourt Drive', 'cbd', 'service', [pt(-77, -55), pt(-77, -9)], {
    width: 5.0, onSidewalkPad: true, oneWay: true,
  }),
  defStreet('cbd_safari_north', 'Petrol North Access', 'cbd', 'service', [pt(-117, -51), pt(-73, -51)], {
    width: 4.6, onSidewalkPad: true,
  }),
  defStreet('cbd_east_court_w', 'Afya Centre Walk', 'cbd', 'pedestrian', [pt(77, -55), pt(77, -9)], {
    width: 3.8, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cbd_west_tower_lane', 'West End Plaza Lane', 'cbd', 'local_lane', [pt(-77, 9), pt(-77, 55)], {
    width: 4.6, onSidewalkPad: true,
  }),
  defStreet('cbd_east_apt_lane', 'Wakili Mews', 'cbd', 'local_lane', [pt(77, 9), pt(77, 55)], {
    width: 4.6, onSidewalkPad: true,
  }),
];

// =====================================================================
// 2. KILIMANI RESIDENTIAL BOULEVARD (residential) — 35 Streets
//    Includes safe West Annex ([-286..-134, 84..134]) & East Annex ([134..286, 74..134])
// =====================================================================
const RESIDENTIAL_STREETS: StreetDef[] = [
  // Primary Kilimani Corridors
  defStreet('res_kilimani_blvd', 'Kilimani Boulevard', 'residential', 'avenue', [pt(-134, 64), pt(134, 64)], {
    width: 14, legacyBuilt: true, busStageName: 'Kilimani Stage',
  }),
  defStreet('res_south_ring', 'Ngong Ring Boulevard', 'residential', 'avenue', [pt(-134, 128), pt(134, 128)], {
    width: 12, legacyBuilt: true,
  }),
  defStreet('res_uhuru_kilimani', 'Uhuru South Connector', 'residential', 'avenue', [pt(0, 64), pt(0, 134)], {
    width: 14, legacyBuilt: true,
  }),
  defStreet('res_biashara_s', 'Argwings Kodhek Link', 'residential', 'avenue', [pt(-64, 64), pt(-64, 134)], {
    width: 14, legacyBuilt: true,
  }),
  defStreet('res_mboya_s', 'Denis Pritt Way', 'residential', 'avenue', [pt(64, 64), pt(64, 134)], {
    width: 14, legacyBuilt: true, busStageName: 'Yaya Terrace Stage',
  }),

  // Central Kilimani Apartment Lanes & Curves (avoiding apartments at ±94 and stadium at -96,96)
  defStreet('res_terrace_north', 'Kilimani Terrace Lane', 'residential', 'residential', [pt(-56, 77), pt(56, 77)], {
    width: 5.5, onSidewalkPad: true,
  }),
  defStreet('res_terrace_south', 'Chania Court Drive', 'residential', 'residential', [pt(-56, 111), pt(56, 111)], {
    width: 5.5, onSidewalkPad: true,
  }),
  defStreet('res_wood_ave', 'Wood Avenue Close', 'residential', 'local_lane', [pt(-14, 73), pt(-14, 119)], {
    width: 4.8, onSidewalkPad: true,
  }),
  defStreet('res_kindaruma', 'Kindaruma Mews', 'residential', 'local_lane', [pt(12, 73), pt(12, 119)], {
    width: 4.8, onSidewalkPad: true,
  }),
  defStreet('res_kirichwa', 'Kirichwa Garden Walk', 'residential', 'pedestrian', [pt(-50, 74), pt(-50, 118)], {
    width: 3.4, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('res_stadium_east', 'Stadium Gate Parade', 'residential', 'pedestrian', [pt(-76, 74), pt(-76, 118)], {
    width: 4.0, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('res_east_estate_n', 'Lenana North Walk', 'residential', 'pedestrian', [pt(74, 76), pt(118, 76)], {
    width: 3.4, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('res_east_estate_s', 'Rose Avenue Close', 'residential', 'residential', [pt(74, 113), pt(118, 113)], {
    width: 4.8, onSidewalkPad: true,
  }),
  defStreet('res_east_estate_w', 'Ole Dume Lane', 'residential', 'local_lane', [pt(76, 74), pt(76, 118)], {
    width: 4.8, onSidewalkPad: true,
  }),
  defStreet('res_east_estate_e', 'State House Ridge Lane', 'residential', 'local_lane', [pt(113, 74), pt(113, 118)], {
    width: 4.8, onSidewalkPad: true,
  }),

  // Kilimani West Annex (x in [-286..-134], z in [84..134]) — Clean ground roads with sidewalks!
  defStreet('res_w_kawangware', 'Gitanga Avenue', 'residential', 'secondary', [pt(-282, 88), pt(-134, 88)], {
    width: 9.5,
  }),
  defStreet('res_w_lavington', 'Riara Road', 'residential', 'residential', [pt(-282, 108), pt(-134, 108)], {
    width: 8.5, busStageName: 'Riara Junction Stage',
  }),
  defStreet('res_w_valley', 'Valley Arcade Drive', 'residential', 'secondary', [pt(-282, 128), pt(-134, 128)], {
    width: 9.5,
  }),
  defStreet('res_w_thomson', 'James Gichuru Link', 'residential', 'residential', [pt(-266, 86), pt(-266, 132)], {
    width: 8.0,
  }),
  defStreet('res_w_convent', 'Convent Drive', 'residential', 'residential', [pt(-238, 86), pt(-238, 132)], {
    width: 8.0,
  }),
  defStreet('res_w_olenguruone', 'Olenguruone Crescent', 'residential', 'local_lane', curvePts(pt(-212, 88), pt(-198, 108), pt(-212, 128), 8), {
    width: 6.2,
  }),
  defStreet('res_w_makindi', 'Makindi Close', 'residential', 'local_lane', [pt(-184, 86), pt(-184, 132)], {
    width: 6.0,
  }),
  defStreet('res_w_mabrouk', 'Mabrouk Court', 'residential', 'service', [pt(-156, 88), pt(-156, 128)], {
    width: 5.5,
  }),
  defStreet('res_w_junction_walk', 'Junction Mall Footpath', 'residential', 'pedestrian', [pt(-252, 88), pt(-252, 128)], {
    width: 3.5, surfaceStyle: 'paver',
  }),

  // Kilimani East Annex (x in [134..286], z in [74..134]) — Open south wing of Enterprise
  defStreet('res_e_hurlingham', 'Hurlingham Park Drive', 'residential', 'secondary', [pt(134, 82), pt(282, 82)], {
    width: 9.5, busStageName: 'Hurlingham Stage',
  }),
  defStreet('res_e_nyangumi', 'Nyangumi Avenue', 'residential', 'residential', [pt(134, 104), pt(282, 104)], {
    width: 8.5,
  }),
  defStreet('res_e_south_link', 'Southlands Parkway', 'residential', 'secondary', [pt(134, 126), pt(282, 126)], {
    width: 9.5,
  }),
  makeRoundaboutStreet('res_hurlingham_rotary', 'Hurlingham Circus', 'residential', 214, 104, 8, 17, false),
  defStreet('res_e_kamburu', 'Kamburu Drive', 'residential', 'residential', [pt(158, 76), pt(158, 132)], {
    width: 8.0,
  }),
  defStreet('res_e_jabavu', 'Jabavu Lane', 'residential', 'residential', [pt(184, 76), pt(184, 132)], {
    width: 7.5,
  }),
  defStreet('res_e_muringa', 'Muringa Crescent', 'residential', 'local_lane', curvePts(pt(238, 82), pt(256, 104), pt(238, 126), 8), {
    width: 6.2,
  }),
  defStreet('res_e_galana', 'Galana Road', 'residential', 'residential', [pt(242, 76), pt(242, 132)], {
    width: 7.5,
  }),
  defStreet('res_e_tana', 'Tana Service Court', 'residential', 'service', [pt(268, 78), pt(268, 130)], {
    width: 5.8,
  }),
  defStreet('res_e_garden_walk', 'Jacaranda Grove Footpath', 'residential', 'pedestrian', [pt(171, 82), pt(171, 126)], {
    width: 3.4, surfaceStyle: 'paver',
  }),
  defStreet('res_e_east_gate', 'Southlands Link Ramp', 'residential', 'connector', [pt(214, 76), pt(214, 132)], {
    width: 9.0,
  }),
];

// =====================================================================
// 3. WESTGATE COMMERCIAL & MKIA AIRPORT WING (commercial) — 35 Streets
//    Includes Westgate core ([-286..-134, -134..84]) + MKIA Logistics Park ([-478..-320, -478..-282])
// =====================================================================
const COMMERCIAL_STREETS: StreetDef[] = [
  // Core Westgate Roads
  defStreet('com_westgate_way', 'Westgate Way', 'commercial', 'avenue', [pt(-286, 0), pt(-134, 0)], {
    width: 15, legacyBuilt: true, busStageName: 'Westgate Stage',
  }),
  defStreet('com_galleria_ave', 'Galleria Spine Avenue', 'commercial', 'avenue', [pt(-188, -124), pt(-188, 84)], {
    width: 13, legacyBuilt: true, busStageName: 'Galleria Mall Stage',
  }),
  defStreet('com_airport_spur', 'Airport Terminal Spur', 'commercial', 'connector', [pt(-188, -142), pt(-188, -124)], {
    width: 13, legacyBuilt: true,
  }),
  defStreet('com_airport_gate_rd', 'MKIA Terminal Boulevard', 'commercial', 'connector', [pt(-164, -188), pt(-134, -188)], {
    width: 13, legacyBuilt: true,
  }),
  defStreet('com_peponi_n', 'Peponi Commercial Road', 'commercial', 'secondary', [pt(-284, -108), pt(-136, -108)], {
    width: 10.5,
  }),
  defStreet('com_kibo_north', 'Kibo Plaza Terrace', 'commercial', 'secondary', [pt(-284, -78), pt(-136, -78)], {
    width: 10,
  }),
  defStreet('com_karura_view', 'Karura View West Drive', 'commercial', 'secondary', [pt(-276, -126), pt(-276, 82)], {
    width: 10,
  }),
  defStreet('com_mvuli_ave', 'Mvuli Commercial Lane', 'commercial', 'residential', [pt(-254, -126), pt(-254, 82)], {
    width: 8.5,
  }),
  defStreet('com_benga_alley', 'Benga Terrace Service', 'commercial', 'service', [pt(-152, 8), pt(-152, 76)], {
    width: 4.8, onSidewalkPad: true,
  }),
  defStreet('com_mall_plaza_walk', 'Westgate Fountain Walk', 'commercial', 'pedestrian', [pt(-242, 16), pt(-198, 16)], {
    width: 3.8, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('com_kibo_service', 'Kibo Loading Lane', 'commercial', 'service', [pt(-242, -18), pt(-198, -18)], {
    width: 4.8, onSidewalkPad: true,
  }),
  defStreet('com_skygate_dr', 'SkyGate Concierge Drive', 'commercial', 'service', [pt(-252, 66), pt(-196, 66)], {
    width: 5.5, onSidewalkPad: true,
  }),
  defStreet('com_west_arcade', 'Artisan Arcade Walk', 'commercial', 'pedestrian', [pt(-264, -68), pt(-264, -22)], {
    width: 3.6, onSidewalkPad: true, surfaceStyle: 'paver',
  }),

  // NW MKIA Logistics Park ([-476..-322, -474..-286]) — North of MKIA Airport Runway
  defStreet('com_cargo_blvd', 'Nyayo Cargo Boulevard', 'commercial', 'avenue', [pt(-474, -290), pt(-322, -290)], {
    width: 13, busStageName: 'MKIA Cargo Stage',
  }),
  defStreet('com_hangar_north', 'Northern Hangar Avenue', 'commercial', 'avenue', [pt(-474, -462), pt(-322, -462)], {
    width: 12,
  }),
  defStreet('com_bonded_way', 'Bonded Customs Way', 'commercial', 'secondary', [pt(-474, -424), pt(-322, -424)], {
    width: 10,
  }),
  defStreet('com_runway_freight', 'Air-Freight Parkway', 'commercial', 'secondary', [pt(-474, -380), pt(-322, -380)], {
    width: 10.5,
  }),
  defStreet('com_transit_rd', 'Transit Courier Road', 'commercial', 'secondary', [pt(-474, -334), pt(-322, -334)], {
    width: 10,
  }),
  makeRoundaboutStreet('com_cargo_rotary', 'MKIA Cargo Circus', 'commercial', -398, -380, 9, 19, false),
  defStreet('com_west_freight_spine', 'Western Perimeter Cargo Rd', 'commercial', 'avenue', [pt(-466, -470), pt(-466, -284)], {
    width: 12,
  }),
  defStreet('com_jetfuel_ave', 'Jet-Fuel Logistics Avenue', 'commercial', 'secondary', [pt(-434, -470), pt(-434, -284)], {
    width: 10.5,
  }),
  defStreet('com_express_cargo_s', 'Freight Terminal Spine', 'commercial', 'secondary', [pt(-398, -470), pt(-398, -288)], {
    width: 10.5,
  }),
  defStreet('com_courier_row', 'Parcel Hub Street', 'commercial', 'residential', [pt(-364, -470), pt(-364, -288)], {
    width: 8.5,
  }),
  defStreet('com_customs_east', 'Border Clearance Road', 'commercial', 'secondary', [pt(-332, -470), pt(-332, -288)], {
    width: 9.5,
  }),
  defStreet('com_bay_1_lane', 'Freight Bay Alpha Lane', 'commercial', 'service', [pt(-462, -444), pt(-402, -444)], {
    width: 6.0,
  }),
  defStreet('com_bay_2_lane', 'Freight Bay Bravo Lane', 'commercial', 'service', [pt(-394, -444), pt(-336, -444)], {
    width: 6.0,
  }),
  defStreet('com_bay_3_lane', 'Cold-Chain Service Lane', 'commercial', 'service', [pt(-462, -356), pt(-404, -356)], {
    width: 6.0,
  }),
  defStreet('com_bay_4_lane', 'Dutiable Stores Lane', 'commercial', 'service', [pt(-394, -356), pt(-336, -356)], {
    width: 6.0,
  }),
  defStreet('com_tarmac_crescent', 'Cargo Crescent Loop', 'commercial', 'local_lane', curvePts(pt(-450, -404), pt(-450, -372), pt(-420, -356), 8), {
    width: 6.2,
  }),
  defStreet('com_gate_west_pass', 'MKIA West Gate Link', 'commercial', 'connector', [pt(-466, -288), pt(-466, -124)], {
    width: 11,
  }),
  defStreet('com_ramp_west_434', 'Tarmac West Link Rd', 'commercial', 'connector', [pt(-434, -288), pt(-434, -124)], {
    width: 10.5,
  }),
  defStreet('com_dispatch_lane', 'Dispatch Riders Alley', 'commercial', 'local_lane', [pt(-416, -462), pt(-416, -380)], {
    width: 5.5,
  }),
  defStreet('com_inspection_lane', 'Customs Inspection Lane', 'commercial', 'local_lane', [pt(-348, -462), pt(-348, -334)], {
    width: 5.5,
  }),
  defStreet('com_cargo_staff_walk', 'Terminal Staff Walkway', 'commercial', 'pedestrian', [pt(-380, -334), pt(-380, -290)], {
    width: 3.6, surfaceStyle: 'paver',
  }),
  defStreet('com_skyline_service', 'Control Tower Service Rd', 'commercial', 'service', [pt(-380, -424), pt(-380, -396)], {
    width: 5.8,
  }),
];

// =====================================================================
// 4. ENTERPRISE INDUSTRIAL YARD (industrial) — 34 Streets
//    South Core ([134..286, -134..74]) + North Cargo Sidings ([134..286, -284..-134])
// =====================================================================
const INDUSTRIAL_STREETS: StreetDef[] = [
  // Core Enterprise Roads
  defStreet('ind_enterprise_e', 'Enterprise Highway', 'industrial', 'avenue', [pt(134, 0), pt(286, 0)], {
    width: 15, legacyBuilt: true, busStageName: 'Enterprise Depot Stage',
  }),
  defStreet('ind_lunga_spine', 'Lunga Lunga Spine', 'industrial', 'avenue', [pt(188, -134), pt(188, 74)], {
    width: 13, legacyBuilt: true, busStageName: 'Warehouse 7 Stage',
  }),
  defStreet('ind_likoni_n', 'Likoni Freight Boulevard', 'industrial', 'secondary', [pt(136, -106), pt(284, -106)], {
    width: 11,
  }),
  defStreet('ind_dakar_n', 'Dakar Depot Avenue', 'industrial', 'secondary', [pt(136, -82), pt(284, -82)], {
    width: 10,
  }),
  defStreet('ind_siding_east', 'Highland Rail Siding Road', 'industrial', 'secondary', [pt(274, -130), pt(274, 72)], {
    width: 9.5,
  }),
  defStreet('ind_west_service', 'Enterprise West Frontage', 'industrial', 'service', [pt(146, -124), pt(146, 36)], {
    width: 5.8,
  }),
  defStreet('ind_foundry_lane', 'Foundry Gate Lane', 'industrial', 'service', [pt(146, -18), pt(272, -18)], {
    width: 6.2,
  }),
  defStreet('ind_container_n', 'Container Yard Access North', 'industrial', 'service', [pt(144, 22), pt(272, 22)], {
    width: 6.0,
  }),
  defStreet('ind_garage_drive', 'Auto Garage Service Bay', 'industrial', 'service', [pt(144, 68), pt(272, 68)], {
    width: 6.0,
  }),
  defStreet('ind_depot_cross', 'Zuri Weighbridge Lane', 'industrial', 'local_lane', [pt(226, -78), pt(226, -20)], {
    width: 4.8, onSidewalkPad: true,
  }),
  defStreet('ind_nanyuki_walk', 'Station Siding Footpath', 'industrial', 'pedestrian', [pt(152, 36), pt(152, 70)], {
    width: 3.4, surfaceStyle: 'paver',
  }),

  // North Cargo Sidings ([134..286, -284..-134]) — Spacious freight grid & rotary!
  defStreet('ind_mombasa_goods', 'Mombasa Goods Avenue', 'industrial', 'avenue', [pt(136, -274), pt(284, -274)], {
    width: 12.5,
  }),
  defStreet('ind_bunyala_rd', 'Bunyala Logistics Road', 'industrial', 'secondary', [pt(136, -242), pt(284, -242)], {
    width: 10.5,
  }),
  defStreet('ind_dar_ave', 'Dar es Salaam Drive', 'industrial', 'avenue', [pt(136, -210), pt(284, -210)], {
    width: 11.5, busStageName: 'Cargo Yards Stage',
  }),
  defStreet('ind_athi_rd', 'Athi River Crescent', 'industrial', 'secondary', [pt(136, -176), pt(284, -176)], {
    width: 10.0,
  }),
  defStreet('ind_changamwe', 'Changamwe Link Boulevard', 'industrial', 'secondary', [pt(136, -144), pt(284, -144)], {
    width: 10.5,
  }),
  makeRoundaboutStreet('ind_cargo_rotary', 'Enterprise Freight Circus', 'industrial', 210, -210, 9, 19, false),
  defStreet('ind_shimo_spine', 'Shimo la Tewa Street', 'industrial', 'secondary', [pt(152, -282), pt(152, -136)], {
    width: 10.0,
  }),
  defStreet('ind_kilindini_st', 'Kilindini Haulage Avenue', 'industrial', 'avenue', [pt(184, -282), pt(184, -136)], {
    width: 11.5,
  }),
  defStreet('ind_cargo_center_rd', 'Freight Spine North', 'industrial', 'avenue', [pt(210, -282), pt(210, -136)], {
    width: 11.5,
  }),
  defStreet('ind_nanyuki_rd', 'Nanyuki Mill Road', 'industrial', 'secondary', [pt(242, -282), pt(242, -136)], {
    width: 10.0,
  }),
  defStreet('ind_siding_n_east', 'Marshalling Yard East Rd', 'industrial', 'secondary', [pt(274, -282), pt(274, -132)], {
    width: 10.0,
  }),
  defStreet('ind_timber_lane', 'Timber Yard Lane', 'industrial', 'local_lane', [pt(152, -258), pt(210, -258)], {
    width: 6.0,
  }),
  defStreet('ind_steel_lane', 'Steelworks Service Rd', 'industrial', 'service', [pt(210, -258), pt(274, -258)], {
    width: 6.0,
  }),
  defStreet('ind_cold_bay', 'Cold Storage Alley', 'industrial', 'service', [pt(152, -226), pt(184, -226)], {
    width: 5.8,
  }),
  defStreet('ind_crane_way', 'Gantry Crane Way', 'industrial', 'service', [pt(242, -226), pt(274, -226)], {
    width: 5.8,
  }),
  defStreet('ind_customs_lane', 'Excise Shed Lane', 'industrial', 'local_lane', [pt(152, -194), pt(184, -194)], {
    width: 5.8,
  }),
  defStreet('ind_dispatch_dock', 'Haulage Dispatch Court', 'industrial', 'service', [pt(242, -194), pt(274, -194)], {
    width: 5.8,
  }),
  defStreet('ind_scrap_lane', 'Scrapyard Bypass', 'industrial', 'local_lane', [pt(152, -160), pt(274, -160)], {
    width: 6.0,
  }),
  defStreet('ind_turning_loop', 'Trailer Turning Crescent', 'industrial', 'connector', curvePts(pt(242, -176), pt(268, -160), pt(274, -144), 8), {
    width: 7.5,
  }),
  defStreet('ind_rail_ramp', 'North Siding Transfer Rd', 'industrial', 'connector', [pt(188, -144), pt(188, -106)], {
    width: 11,
  }),
  defStreet('ind_workers_walk', 'Depot Canteen Walk', 'industrial', 'pedestrian', [pt(168, -242), pt(168, -176)], {
    width: 3.5, surfaceStyle: 'paver',
  }),
  defStreet('ind_boiler_lane', 'Boiler House Access', 'industrial', 'service', [pt(226, -242), pt(226, -222)], {
    width: 5.5,
  }),
  defStreet('ind_paint_alley', 'Spray Booth Lane', 'industrial', 'local_lane', [pt(168, -176), pt(168, -144)], {
    width: 5.5,
  }),
];

// =====================================================================
// 5. KAREN-RIDGE SUBURBS (suburban) — 35 Streets
//    Core ([-134..134, -286..-134]) + NW Forest Estates ([-320..-134, -478..-282])
// =====================================================================
const SUBURBAN_STREETS: StreetDef[] = [
  // Core Karen-Ridge Avenues & Botanical Park Trails
  defStreet('sub_karen_spine', 'Karen-Ridge North Highway', 'suburban', 'avenue', [pt(0, -286), pt(0, -134)], {
    width: 14, legacyBuilt: true, busStageName: 'Karen Highland Stage',
  }),
  defStreet('sub_bogani_rd', 'Bogani Boulevard', 'suburban', 'avenue', [pt(-126, -188), pt(126, -188)], {
    width: 13, legacyBuilt: true, busStageName: 'Jacaranda Press Stage',
  }),
  defStreet('sub_overlook_dr', 'Highland Overlook Drive', 'suburban', 'residential', [pt(-94, -278), pt(94, -278)], {
    width: 9.0,
  }),
  defStreet('sub_mioton_w', 'Miotoni West Crescent', 'suburban', 'residential', curvePts(pt(-124, -188), pt(-124, -258), pt(-74, -278), 10), {
    width: 8.0,
  }),
  defStreet('sub_marula_e', 'Marula East Crescent', 'suburban', 'residential', curvePts(pt(124, -188), pt(124, -258), pt(74, -278), 10), {
    width: 8.0,
  }),
  defStreet('sub_hardy_lane', 'Hardy Villa Close', 'suburban', 'local_lane', [pt(-124, -150), pt(-76, -150)], {
    width: 5.5,
  }),
  defStreet('sub_langata_n', 'Langata Ridge Link', 'suburban', 'residential', [pt(-106, -274), pt(-106, -146)], {
    width: 8.0,
  }),
  defStreet('sub_botanical_e', 'Botanical Park Road', 'suburban', 'residential', [pt(106, -274), pt(106, -146)], {
    width: 8.0,
  }),
  defStreet('sub_windy_ridge', 'Windy Ridge Trail', 'suburban', 'pedestrian', [pt(-12, -264), pt(-12, -196)], {
    width: 3.4, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('sub_botanical_walk', 'Acacia Arboretum Walk', 'suburban', 'pedestrian', [pt(12, -264), pt(12, -196)], {
    width: 3.4, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('sub_press_lane', 'Jacaranda Press Way', 'suburban', 'local_lane', [pt(-88, -206), pt(-12, -206)], {
    width: 4.8, onSidewalkPad: true,
  }),
  defStreet('sub_karen_east_close', 'Mukoma Estate Close', 'suburban', 'local_lane', [pt(14, -242), pt(88, -242)], {
    width: 5.5, onSidewalkPad: true,
  }),

  // NW Forest Estates ([-318..-136, -474..-284]) — Leafy curves, crescents, roundabouts
  defStreet('sub_runda_grove', 'Runda Forest Boulevard', 'suburban', 'avenue', [pt(-318, -460), pt(-136, -460)], {
    width: 12,
  }),
  defStreet('sub_kitisuru_way', 'Kitisuru Ridge Way', 'suburban', 'secondary', [pt(-318, -420), pt(-136, -420)], {
    width: 10, busStageName: 'Kitisuru Glade Stage',
  }),
  defStreet('sub_ololua_dr', 'Ololua Canopy Drive', 'suburban', 'secondary', [pt(-318, -380), pt(-136, -380)], {
    width: 10,
  }),
  defStreet('sub_kibiku_rd', 'Kibiku Glade Road', 'suburban', 'residential', [pt(-318, -338), pt(-136, -338)], {
    width: 8.5,
  }),
  defStreet('sub_karen_plains', 'Karen Plains Parkway', 'suburban', 'avenue', [pt(-318, -294), pt(-136, -294)], {
    width: 11.5,
  }),
  makeRoundaboutStreet('sub_forest_rotary', 'Runda Forest Rotary', 'suburban', -226, -380, 9, 18.5, false),
  defStreet('sub_nyari_spine', 'Nyari Valley Avenue', 'suburban', 'secondary', [pt(-296, -470), pt(-296, -286)], {
    width: 10,
  }),
  defStreet('sub_rosslyn_dr', 'Rosslyn Lone Tree Drive', 'suburban', 'secondary', [pt(-260, -470), pt(-260, -286)], {
    width: 9.5,
  }),
  defStreet('sub_karen_park_sp', 'Whispering Pines Spine', 'suburban', 'avenue', [pt(-226, -470), pt(-226, -286)], {
    width: 11,
  }),
  defStreet('sub_limuru_forest_rd', 'Gigiri Embassy Avenue', 'suburban', 'secondary', [pt(-186, -470), pt(-186, -286)], {
    width: 10,
  }),
  defStreet('sub_muthaiga_north', 'Muthaiga North Link', 'suburban', 'secondary', [pt(-148, -470), pt(-148, -286)], {
    width: 10,
  }),
  defStreet('sub_nandi_crescent', 'Nandi Hills Crescent', 'suburban', 'residential', curvePts(pt(-296, -420), pt(-278, -448), pt(-260, -420), 8), {
    width: 7.2,
  }),
  defStreet('sub_karura_trail_c', 'Karura Glade Crescent', 'suburban', 'residential', curvePts(pt(-226, -420), pt(-206, -448), pt(-186, -420), 8), {
    width: 7.2,
  }),
  defStreet('sub_mwitu_close', 'Mwitu Green Close', 'suburban', 'local_lane', [pt(-296, -358), pt(-260, -358)], {
    width: 5.8,
  }),
  defStreet('sub_mukinduri_lane', 'Mukinduri Court', 'suburban', 'local_lane', [pt(-186, -358), pt(-148, -358)], {
    width: 5.8,
  }),
  defStreet('sub_kuru_culdesac', 'Kerarapon Close', 'suburban', 'local_lane', [pt(-296, -314), pt(-270, -314)], {
    width: 5.8,
  }),
  defStreet('sub_tana_brook', 'Silole Sanctuary Lane', 'suburban', 'local_lane', [pt(-186, -314), pt(-158, -314)], {
    width: 5.8,
  }),
  defStreet('sub_bridle_path_w', 'Karen Bridle Path West', 'suburban', 'pedestrian', [pt(-278, -380), pt(-278, -294)], {
    width: 3.4, surfaceStyle: 'paver',
  }),
  defStreet('sub_bridle_path_e', 'Karura Stream Trail', 'suburban', 'pedestrian', [pt(-166, -460), pt(-166, -380)], {
    width: 3.4, surfaceStyle: 'paver',
  }),
  defStreet('sub_bamboo_walk', 'Bamboo Terrace Walk', 'suburban', 'pedestrian', [pt(-244, -460), pt(-244, -398)], {
    width: 3.4, surfaceStyle: 'paver',
  }),
  defStreet('sub_manor_service', 'Estate Gatehouse Service', 'suburban', 'service', [pt(-206, -338), pt(-206, -294)], {
    width: 5.5,
  }),
  defStreet('sub_forest_link_east', 'Museum Gate Forest Link', 'suburban', 'connector', [pt(-148, -306), pt(-108, -306)], {
    width: 10.5,
  }),
  defStreet('sub_ridge_ramp', 'Karen Plains East Spur', 'suburban', 'connector', [pt(-148, -294), pt(-148, -188)], {
    width: 9.5,
  }),
];

// =====================================================================
// 6. PWANI COASTAL STRIP & HARBOUR PENINSULA (coastal) — 35 Streets
//    North Terrace ([-134..134, 134..232]) + SE Pwani Peninsula ([272..472, 212..472] + [326..472, 138..212])
// =====================================================================
const COASTAL_STREETS: StreetDef[] = [
  // Core Pwani North Strip
  defStreet('cst_corniche', 'Pwani Coastal Boulevard', 'coastal', 'avenue', [pt(-126, 188), pt(126, 188)], {
    width: 13, legacyBuilt: true, busStageName: 'Coral Beach Stage',
  }),
  defStreet('cst_uhuru_pier_link', 'Harbour Causeway North', 'coastal', 'avenue', [pt(0, 134), pt(0, 204)], {
    width: 14, legacyBuilt: true,
  }),
  defStreet('cst_airstrip_link', 'Pwani Airstrip Approach', 'coastal', 'connector', [pt(96, 188), pt(144, 188)], {
    width: 13, legacyBuilt: true,
  }),
  defStreet('cst_beach_promenade', 'Coral Sands Promenade', 'coastal', 'pedestrian', [pt(-94, 212), pt(94, 212)], {
    width: 4.0, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cst_dhow_pier_walk', 'Old Dhow Pier Boardwalk', 'coastal', 'pedestrian', [pt(36, 212), pt(36, 256)], {
    width: 4.2, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cst_lamu_arch_lane', 'Lamu Arch Service Lane', 'coastal', 'service', [pt(-114, 146), pt(-114, 184)], {
    width: 5.5,
  }),
  defStreet('cst_spice_cafe_walk', 'Spice Quay Walk', 'coastal', 'pedestrian', [pt(-70, 198), pt(-10, 198)], {
    width: 3.4, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('cst_baharini_lane', 'Baharini Palm Drive', 'coastal', 'residential', [pt(112, 144), pt(112, 218)], {
    width: 8.0,
  }),
  defStreet('cst_breeze_cove', 'Monsoon Breeze Crescent', 'coastal', 'residential', [pt(-122, 146), pt(-122, 224)], {
    width: 8.0,
  }),
  defStreet('cst_north_rail_side', 'Coastal Line Frontage', 'coastal', 'service', [pt(-122, 148), pt(112, 148)], {
    width: 6.0,
  }),

  // SE Pwani Harbour Peninsula (x in [272..472], z in [212..472] & East Runway Wing [326..472, 138..212])
  defStreet('cst_mama_ngina_dr', 'Mama Ngina Waterfront Dr', 'coastal', 'avenue', [pt(276, 220), pt(468, 220)], {
    width: 12.5, busStageName: 'Dhow Marina Stage',
  }),
  defStreet('cst_nyali_palm', 'Nyali Palm Avenue', 'coastal', 'avenue', [pt(276, 280), pt(468, 280)], {
    width: 12,
  }),
  defStreet('cst_kilifi_blvd', 'Kilifi Bay Boulevard', 'coastal', 'avenue', [pt(276, 340), pt(468, 340)], {
    width: 12.5, busStageName: 'Pwani Ferry Stage',
  }),
  defStreet('cst_diani_dr', 'Diani Coral Drive', 'coastal', 'secondary', [pt(276, 400), pt(468, 400)], {
    width: 10,
  }),
  defStreet('cst_galu_esplanade', 'Galu South Esplanade', 'coastal', 'secondary', [pt(276, 460), pt(468, 460)], {
    width: 10.5,
  }),
  makeRoundaboutStreet('cst_marina_rotary', 'Pwani Marina Circus', 'coastal', 372, 340, 9.5, 19.5, false),
  defStreet('cst_harbour_quay', 'Shimo Marina Quay', 'coastal', 'avenue', [pt(282, 214), pt(282, 468)], {
    width: 12,
  }),
  defStreet('cst_malindi_ave', 'Malindi Breeze Avenue', 'coastal', 'secondary', [pt(326, 138), pt(326, 468)], {
    width: 10.5,
  }),
  defStreet('cst_watamu_spine', 'Watamu Lagoon Spine', 'coastal', 'avenue', [pt(372, 138), pt(372, 468)], {
    width: 12,
  }),
  defStreet('cst_bamburi_rd', 'Bamburi Wharf Road', 'coastal', 'secondary', [pt(418, 138), pt(418, 468)], {
    width: 10,
  }),
  defStreet('cst_shanzu_coast', 'Shanzu Reef Perimeter', 'coastal', 'secondary', [pt(464, 138), pt(464, 468)], {
    width: 10.5,
  }),
  defStreet('cst_airstrip_east_loop', 'Runway East Perimeter', 'coastal', 'connector', [pt(326, 152), pt(464, 152)], {
    width: 10,
  }),
  defStreet('cst_terminal_east', 'Airstrip Hangar Gate Rd', 'coastal', 'service', [pt(326, 186), pt(464, 186)], {
    width: 6.5,
  }),
  defStreet('cst_mtwapa_crescent', 'Mtwapa Creek Crescent', 'coastal', 'residential', curvePts(pt(282, 280), pt(302, 310), pt(282, 340), 8), {
    width: 7.5,
  }),
  defStreet('cst_shela_crescent', 'Shela Dune Crescent', 'coastal', 'residential', curvePts(pt(418, 280), pt(444, 310), pt(418, 340), 8), {
    width: 7.5,
  }),
  defStreet('cst_vipingo_lane', 'Vipingo Ridge Lane', 'coastal', 'residential', [pt(282, 370), pt(372, 370)], {
    width: 7.5,
  }),
  defStreet('cst_tiwi_lane', 'Tiwi Palm Lane', 'coastal', 'local_lane', [pt(372, 370), pt(464, 370)], {
    width: 6.0,
  }),
  defStreet('cst_shimoni_lane', 'Shimoni Boatyard Street', 'coastal', 'local_lane', [pt(282, 430), pt(372, 430)], {
    width: 6.0,
  }),
  defStreet('cst_kiwayu_close', 'Kiwayu Cove Close', 'coastal', 'local_lane', [pt(372, 430), pt(464, 430)], {
    width: 6.0,
  }),
  defStreet('cst_kipini_walk', 'Kipini Spice Walk', 'coastal', 'pedestrian', [pt(304, 220), pt(304, 280)], {
    width: 3.6, surfaceStyle: 'paver',
  }),
  defStreet('cst_fort_walk', 'Old Fort Bazaar Walk', 'coastal', 'pedestrian', [pt(348, 220), pt(348, 340)], {
    width: 3.6, surfaceStyle: 'paver',
  }),
  defStreet('cst_fisherman_quay', 'Fisherman Jetty Lane', 'coastal', 'service', [pt(282, 248), pt(326, 248)], {
    width: 5.8,
  }),
  defStreet('cst_marina_dock_lane', 'Yacht Berth Service Rd', 'coastal', 'service', [pt(395, 248), pt(464, 248)], {
    width: 5.8,
  }),
  defStreet('cst_beacon_walk', 'Lighthouse Point Walk', 'coastal', 'pedestrian', [pt(442, 340), pt(442, 460)], {
    width: 3.6, surfaceStyle: 'paver',
  }),
  defStreet('cst_dhow_east_link', 'Tudor Creek Connector', 'coastal', 'connector', [pt(326, 220), pt(326, 124)], {
    width: 10.5,
  }),
];

// =====================================================================
// 7. WESTLANDS COMMERCIAL HUB (westlands) — 34 Streets
//    ([-478..-286, -134..124]) + West of MKIA ([-478..-418, -282..-134])
// =====================================================================
const WESTLANDS_STREETS: StreetDef[] = [
  // Core Westlands Arteries & Acacia Roundabout
  defStreet('wl_waiyaki_way', 'Waiyaki Commercial Highway', 'westlands', 'avenue', [pt(-474, 0), pt(-286, 0)], {
    width: 15, legacyBuilt: true,
  }),
  makeRoundaboutStreet('wl_acacia_rotary', 'Acacia Roundabout', 'westlands', -360, 0, 11, 25, true),
  defStreet('wl_ring_spine', 'Westlands Ring Spine', 'westlands', 'avenue', [pt(-360, -124), pt(-360, 124)], {
    width: 14, legacyBuilt: true, busStageName: 'Acacia West Stage',
  }),
  defStreet('wl_far_west_ave', 'Peponi Far-West Avenue', 'westlands', 'avenue', [pt(-422, -124), pt(-422, 124)], {
    width: 12.4, legacyBuilt: true,
  }),
  defStreet('wl_north_blvd', 'Karuna North Boulevard', 'westlands', 'avenue', [pt(-472, -88), pt(-286, -88)], {
    width: 12.4, legacyBuilt: true,
  }),
  defStreet('wl_south_blvd', 'Chiromo South Boulevard', 'westlands', 'avenue', [pt(-472, 88), pt(-286, 88)], {
    width: 12.4, legacyBuilt: true, busStageName: 'Chiromo Tech Stage',
  }),
  // Elevated Expressway Westlands Segment + On-Ramp
  defStreet('wl_expressway_elev', 'Mji Mkuu Expressway West (Upper)', 'westlands', 'flyover_access', [pt(-438, 104), pt(-292, 104)], {
    width: 12, elevationY: 8.4, legacyBuilt: true, oneWay: false, speedLimitKmh: 80,
  }),
  defStreet('wl_express_ramp_w', 'Westlands Express Slip Ramp', 'westlands', 'flyover_access', [pt(-466, 104), pt(-438, 104)], {
    width: 11, elevationY: 0, speedLimitKmh: 50,
  }),

  // Secondary & Local Grid in Westlands
  defStreet('wl_mpaka_rd', 'Mpaka Boulevard', 'westlands', 'secondary', [pt(-472, -116), pt(-288, -116)], {
    width: 10.0,
  }),
  defStreet('wl_mwanzi_rd', 'Mwanzi Business Street', 'westlands', 'secondary', [pt(-472, -64), pt(-288, -64)], {
    width: 9.0, onSidewalkPad: true,
  }),
  defStreet('wl_crossway_ave', 'Crossway Terrace Road', 'westlands', 'secondary', [pt(-472, -24), pt(-288, -24)], {
    width: 9.0, onSidewalkPad: true,
  }),
  defStreet('wl_woodvale_grove', 'Woodvale Grove', 'westlands', 'secondary', [pt(-472, 24), pt(-288, 24)], {
    width: 9.0, onSidewalkPad: true, busStageName: 'Woodvale Stage',
  }),
  defStreet('wl_electric_dr', 'Electric Drive', 'westlands', 'residential', [pt(-472, 66), pt(-288, 66)], {
    width: 8.0, onSidewalkPad: true,
  }),
  defStreet('wl_parklands_w', 'Mogotio Boundary Avenue', 'westlands', 'secondary', [pt(-468, -124), pt(-468, 124)], {
    width: 10.0,
  }),
  defStreet('wl_sarit_spine', 'Sarit Centre Avenue', 'westlands', 'secondary', [pt(-392, -124), pt(-392, 124)], {
    width: 8.5, onSidewalkPad: true,
  }),
  defStreet('wl_sports_rd', 'Sports Road', 'westlands', 'secondary', [pt(-302, -124), pt(-302, 124)], {
    width: 9.5, onSidewalkPad: true,
  }),
  defStreet('wl_matundu_lane', 'Matundu Lane', 'westlands', 'local_lane', [pt(-336, -86), pt(-336, -12)], {
    width: 5.5, onSidewalkPad: true,
  }),
  defStreet('wl_general_mathenge', 'General Mathenge Lane', 'westlands', 'local_lane', [pt(-448, -116), pt(-448, 86)], {
    width: 5.8, onSidewalkPad: true,
  }),
  defStreet('wl_apollo_crescent', 'One Africa Crescent', 'westlands', 'residential', curvePts(pt(-422, -64), pt(-434, -44), pt(-422, -24), 8), {
    width: 6.2, onSidewalkPad: true,
  }),
  defStreet('wl_delta_service', 'Delta Towers Service Lane', 'westlands', 'service', [pt(-344, -84), pt(-304, -84)], {
    width: 5.2, onSidewalkPad: true,
  }),
  defStreet('wl_artisan_walk', 'Westlands Artisan Market Walk', 'westlands', 'pedestrian', [pt(-344, 38), pt(-304, 38)], {
    width: 3.6, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('wl_sankara_lane', 'Sankara Valet Drive', 'westlands', 'service', [pt(-344, 72), pt(-304, 72)], {
    width: 5.2, onSidewalkPad: true,
  }),
  defStreet('wl_kempinski_walk', 'Chiromo Promenade Walk', 'westlands', 'pedestrian', [pt(-414, 32), pt(-374, 32)], {
    width: 3.6, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('wl_riverfront_service', 'Riverside Rear Service', 'westlands', 'service', [pt(-464, 48), pt(-430, 48)], {
    width: 5.2, onSidewalkPad: true,
  }),
  defStreet('wl_express_frontage_s', 'Expressway Frontage South', 'westlands', 'connector', [pt(-468, 118), pt(-292, 118)], {
    width: 9.5,
  }),
  defStreet('wl_shauri_connector', 'Commercial District Link', 'westlands', 'connector', [pt(-292, 0), pt(-292, 88)], {
    width: 9.5,
  }),

  // West of MKIA Wing ([-476..-422, -280..-124]) — Clean industrial-commercial frontier corridor
  defStreet('wl_perimeter_nw', 'Kabete West Bypass', 'westlands', 'avenue', [pt(-468, -284), pt(-468, -124)], {
    width: 11.5,
  }),
  defStreet('wl_lower_kabete', 'Lower Kabete Avenue', 'westlands', 'secondary', [pt(-434, -284), pt(-434, -124)], {
    width: 10.5,
  }),
  defStreet('wl_spring_valley', 'Spring Valley Drive', 'westlands', 'residential', [pt(-472, -252), pt(-426, -252)], {
    width: 8.5,
  }),
  defStreet('wl_shanzu_w', 'Shanzu Hill Close', 'westlands', 'residential', [pt(-472, -216), pt(-426, -216)], {
    width: 8.0,
  }),
  defStreet('wl_kyuna_crescent', 'Kyuna Crescent', 'westlands', 'residential', [pt(-472, -180), pt(-426, -180)], {
    width: 8.0,
  }),
  defStreet('wl_lavington_n', 'Loresho Ridge Road', 'westlands', 'secondary', [pt(-472, -144), pt(-426, -144)], {
    width: 9.0,
  }),
  defStreet('wl_kibarage_lane', 'Kibarage Green Lane', 'westlands', 'local_lane', [pt(-451, -252), pt(-451, -144)], {
    width: 5.8,
  }),
  defStreet('wl_getathuru_walk', 'Getathuru Footpath', 'westlands', 'pedestrian', [pt(-451, -198), pt(-426, -198)], {
    width: 3.4, surfaceStyle: 'paver',
  }),
];

// =====================================================================
// 8. UPPER HILL & UHURU PARK PRECINCT (upper_hill) — 36 Streets
//    ([-478..-196, 124..478]) + ([-196..-138, 124..236])
// =====================================================================
const UPPER_HILL_STREETS: StreetDef[] = [
  // Core Upper Hill & Civic Boulevards
  defStreet('uh_cathedral_blvd', 'Cathedral & Parliament Blvd', 'upper_hill', 'avenue', [pt(-468, 140), pt(-136, 140)], {
    width: 13, legacyBuilt: true, busStageName: 'Parliament Gate Stage',
  }),
  defStreet('uh_ralph_bunche', 'Ralph Bunche Boulevard', 'upper_hill', 'avenue', [pt(-468, 236), pt(-150, 236)], {
    width: 13, legacyBuilt: true, busStageName: 'Upper Hill Plaza Stage',
  }),
  defStreet('uh_hospital_rd', 'Hospital South Boulevard', 'upper_hill', 'avenue', [pt(-468, 356), pt(-266, 356)], {
    width: 13, legacyBuilt: true, busStageName: 'Referral Hospital Stage',
  }),
  defStreet('uh_elgon_spine', 'Elgon Financial Spine', 'upper_hill', 'avenue', [pt(-360, 124), pt(-360, 468)], {
    width: 14, legacyBuilt: true,
  }),
  defStreet('uh_menengai_ave', 'Menengai West Avenue', 'upper_hill', 'avenue', [pt(-422, 124), pt(-422, 468)], {
    width: 12.4, legacyBuilt: true,
  }),
  defStreet('uh_uhuru_park_rd', 'Uhuru Park Corridor', 'upper_hill', 'avenue', [pt(-280, 124), pt(-280, 468)], {
    width: 13, legacyBuilt: true,
  }),
  defStreet('uh_parliament_east', 'Parliament East Link', 'upper_hill', 'secondary', [pt(-144, 134), pt(-144, 240)], {
    width: 12.4, legacyBuilt: true,
  }),
  // Upper Hill Expressway Elevated & South Ramp
  defStreet('uh_expressway_elev', 'Mji Mkuu Expressway South (Upper)', 'upper_hill', 'flyover_access', [pt(-292, 104), pt(-292, 354)], {
    width: 12, elevationY: 8.4, legacyBuilt: true, speedLimitKmh: 80,
  }),
  defStreet('uh_express_ramp_s', 'Upper Hill Express Off-Ramp', 'upper_hill', 'flyover_access', [pt(-292, 354), pt(-292, 392)], {
    width: 11, elevationY: 0, speedLimitKmh: 50,
  }),

  // South Financial Quarter Grid (z = 356..472, completely clear flat ground!)
  defStreet('uh_kilimanjaro_rd', 'Kilimanjaro Ridge Avenue', 'upper_hill', 'avenue', [pt(-472, 412), pt(-204, 412)], {
    width: 12,
  }),
  defStreet('uh_chyulu_parkway', 'Chyulu Hills Parkway', 'upper_hill', 'avenue', [pt(-472, 464), pt(-204, 464)], {
    width: 12,
  }),
  makeRoundaboutStreet('uh_south_rotary', 'Kilimanjaro Circus', 'upper_hill', -360, 412, 9.5, 19, false),
  defStreet('uh_longonot_rd', 'Longonot Avenue', 'upper_hill', 'secondary', [pt(-472, 384), pt(-204, 384)], {
    width: 9.5,
  }),
  defStreet('uh_matumbato_close', 'Matumbato Terrace', 'upper_hill', 'residential', [pt(-472, 438), pt(-204, 438)], {
    width: 8.5,
  }),
  defStreet('uh_ngong_ridge_w', 'Upper Hill Rim West', 'upper_hill', 'secondary', [pt(-468, 124), pt(-468, 468)], {
    width: 10.5,
  }),
  defStreet('uh_ragati_ave', 'Ragati Road', 'upper_hill', 'secondary', [pt(-392, 356), pt(-392, 468)], {
    width: 9.5,
  }),
  defStreet('uh_masaba_ave', 'Masaba Avenue', 'upper_hill', 'secondary', [pt(-322, 356), pt(-322, 468)], {
    width: 9.5,
  }),
  defStreet('uh_mara_south', 'Mara South Parkway', 'upper_hill', 'secondary', [pt(-240, 236), pt(-240, 468)], {
    width: 10.5,
  }),
  defStreet('uh_tanzanite_bay', 'Pwani View South Drive', 'upper_hill', 'secondary', [pt(-208, 240), pt(-208, 468)], {
    width: 10.0,
  }),
  defStreet('uh_amboseli_ave', 'Amboseli Court', 'upper_hill', 'residential', [pt(-280, 278), pt(-206, 278)], {
    width: 8.0,
  }),
  defStreet('uh_tsavo_lane', 'Tsavo Crescent', 'upper_hill', 'residential', curvePts(pt(-280, 316), pt(-240, 336), pt(-208, 316), 8), {
    width: 7.5,
  }),
  defStreet('uh_kenyatta_hosp_bay', 'Emergency Ambulance Lane', 'upper_hill', 'service', [pt(-462, 334), pt(-426, 334)], {
    width: 5.5, onSidewalkPad: true,
  }),
  defStreet('uh_times_plaza_walk', 'Times Tower Forecourt Walk', 'upper_hill', 'pedestrian', [pt(-344, 166), pt(-300, 166)], {
    width: 3.6, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('uh_britam_arcade', 'Britam Wind-Sail Walk', 'upper_hill', 'pedestrian', [pt(-412, 166), pt(-368, 166)], {
    width: 3.6, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('uh_prism_court', 'Prism Diagrid Promenade', 'upper_hill', 'pedestrian', [pt(-344, 272), pt(-300, 272)], {
    width: 3.6, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('uh_teleposta_service', 'Teleposta Loading Lane', 'upper_hill', 'service', [pt(-412, 322), pt(-368, 322)], {
    width: 5.2, onSidewalkPad: true,
  }),

  // Uhuru Park Lake Perimeter & Civic Trails (keeping lake [-244..-168, 164..216] completely untouched!)
  defStreet('uh_park_lake_n', 'Uhuru Lake North Trail', 'upper_hill', 'pedestrian', [pt(-260, 156), pt(-154, 156)], {
    width: 3.6, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('uh_park_lake_w', 'Freedom Corner Walk', 'upper_hill', 'pedestrian', [pt(-256, 156), pt(-256, 224)], {
    width: 3.6, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('uh_park_lake_s', 'Lakeside Promenade South', 'upper_hill', 'pedestrian', [pt(-260, 224), pt(-154, 224)], {
    width: 3.6, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('uh_parliament_walk', 'Parliament Steps Esplanade', 'upper_hill', 'pedestrian', [pt(-154, 154), pt(-154, 224)], {
    width: 3.8, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('uh_cathedral_close', 'Holy Family Cloister Lane', 'upper_hill', 'service', [pt(-266, 188), pt(-252, 188)], {
    width: 4.6, onSidewalkPad: true,
  }),
  defStreet('uh_south_crescent', 'Naivasha Crescent', 'upper_hill', 'residential', curvePts(pt(-322, 412), pt(-292, 444), pt(-280, 412), 8), {
    width: 6.5,
  }),
  defStreet('uh_baringo_lane', 'Baringo Service Lane', 'upper_hill', 'local_lane', [pt(-446, 384), pt(-446, 464)], {
    width: 5.8,
  }),
  defStreet('uh_turkana_lane', 'Turkana Mews', 'upper_hill', 'local_lane', [pt(-260, 356), pt(-260, 464)], {
    width: 5.8,
  }),
  defStreet('uh_service_south_loop', 'Mbagathi Edge Drive', 'upper_hill', 'connector', [pt(-422, 356), pt(-392, 384)], {
    width: 9.0,
  }),
  defStreet('uh_pergola_access', 'Civic Pergola Lane', 'upper_hill', 'service', [pt(-462, 212), pt(-430, 212)], {
    width: 5.2, onSidewalkPad: true,
  }),
];

// =====================================================================
// 9. EASTLANDS & HERITAGE RAIL (eastlands) — 36 Streets
//    ([286..478, -286..136])
// =====================================================================
const EASTLANDS_STREETS: StreetDef[] = [
  // Core Eastlands Boulevards & Flyover
  defStreet('el_jogoo_hwy', 'Jogoo East Highway', 'eastlands', 'avenue', [pt(286, 0), pt(472, 0)], {
    width: 15, legacyBuilt: true, busStageName: 'Eastlands Market Stage',
  }),
  defStreet('el_terminus_spine', 'Outering Terminus Spine', 'eastlands', 'avenue', [pt(310, -280), pt(310, 134)], {
    width: 13, legacyBuilt: true, busStageName: 'Eastlands Terminus',
  }),
  defStreet('el_estates_ave', 'Buruburu Estates Avenue', 'eastlands', 'avenue', [pt(382, -280), pt(382, 134)], {
    width: 13, legacyBuilt: true,
  }),
  defStreet('el_perimeter_east', 'Kangundo Perimeter Road', 'eastlands', 'secondary', [pt(450, -280), pt(450, 134)], {
    width: 12, legacyBuilt: true,
  }),
  defStreet('el_market_north', 'Rabai Market North Avenue', 'eastlands', 'avenue', [pt(286, -106), pt(472, -106)], {
    width: 12.4, legacyBuilt: true,
  }),
  defStreet('el_rail_museum_ave', 'Heritage Railway Avenue', 'eastlands', 'avenue', [pt(286, 28), pt(472, 28)], {
    width: 12.4, legacyBuilt: true, busStageName: 'Railway Museum Stage',
  }),
  defStreet('el_yard_south_ave', 'Makadara Yard South Ave', 'eastlands', 'avenue', [pt(286, 114), pt(472, 114)], {
    width: 12.4, legacyBuilt: true,
  }),
  // Eastlands Elevated Flyover & Slip Ramps
  defStreet('el_flyover_elev', 'Eastlands Express Flyover (Upper)', 'eastlands', 'flyover_access', [pt(292, -148), pt(292, 136)], {
    width: 12, elevationY: 8.4, legacyBuilt: true, speedLimitKmh: 80,
  }),
  defStreet('el_flyover_ramp_n', 'Outering North Slip Road', 'eastlands', 'flyover_access', [pt(292, -192), pt(292, -148)], {
    width: 11, elevationY: 0, speedLimitKmh: 50,
  }),

  // North Estates Sector (z = -280..-112 — completely open ground north of pads & in upper flat fields!)
  defStreet('el_manyanja_rd', 'Manyanja Avenue', 'eastlands', 'avenue', [pt(288, -268), pt(472, -268)], {
    width: 12,
  }),
  defStreet('el_donholm_blvd', 'Donholm Terrace Blvd', 'eastlands', 'secondary', [pt(288, -238), pt(472, -238)], {
    width: 10.5,
  }),
  defStreet('el_umoja_dr', 'Umoja Inner Boulevard', 'eastlands', 'avenue', [pt(288, -200), pt(472, -200)], {
    width: 11.5, busStageName: 'Umoja Court Stage',
  }),
  makeRoundaboutStreet('el_buruburu_rotary', 'Buruburu Peace Circus', 'eastlands', 382, -200, 9, 18.5, false),
  defStreet('el_mumias_rd', 'Mumias South Road', 'eastlands', 'secondary', [pt(288, -162), pt(472, -162)], {
    width: 10, onSidewalkPad: true,
  }),
  defStreet('el_kayole_spine', 'Komarock Spine Road', 'eastlands', 'secondary', [pt(346, -280), pt(346, -112)], {
    width: 9.0, onSidewalkPad: true,
  }),
  defStreet('el_saika_ave', 'Saika Balcony Avenue', 'eastlands', 'secondary', [pt(416, -280), pt(416, -112)], {
    width: 9.0, onSidewalkPad: true,
  }),
  defStreet('el_maringo_close', 'Maringo Court Lane', 'eastlands', 'residential', [pt(312, -252), pt(380, -252)], {
    width: 7.5,
  }),
  defStreet('el_bahati_lane', 'Bahati Estate Lane', 'eastlands', 'residential', [pt(384, -252), pt(450, -252)], {
    width: 7.5,
  }),
  defStreet('el_kaloleni_cres', 'Kaloleni Arch Crescent', 'eastlands', 'residential', curvePts(pt(310, -200), pt(328, -172), pt(346, -200), 8), {
    width: 7.0, onSidewalkPad: true,
  }),
  defStreet('el_makongeni_lane', 'Makongeni Close', 'eastlands', 'local_lane', [pt(312, -132), pt(380, -132)], {
    width: 5.8, onSidewalkPad: true,
  }),
  defStreet('el_shauri_moyo', 'Shauri Moyo Terrace', 'eastlands', 'local_lane', [pt(384, -132), pt(450, -132)], {
    width: 5.8, onSidewalkPad: true,
  }),
  defStreet('el_dandora_lane', 'Nairobi River East Lane', 'eastlands', 'local_lane', [pt(468, -268), pt(468, 114)], {
    width: 6.5,
  }),

  // South-Central Sector (Market, Terminus & Rail Heritage Museum)
  defStreet('el_bazaar_walk', 'Gikomba Craft Walk', 'eastlands', 'pedestrian', [pt(322, -92), pt(368, -92)], {
    width: 3.6, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('el_matatu_concourse', 'Terminus Matatu Slip', 'eastlands', 'service', [pt(320, -20), pt(372, -20)], {
    width: 5.8, onSidewalkPad: true, oneWay: true,
  }),
  defStreet('el_balcony_drive', 'Balcony Flats Drive', 'eastlands', 'residential', [pt(390, -54), pt(442, -54)], {
    width: 7.2, onSidewalkPad: true,
  }),
  defStreet('el_terrace_south_lane', 'Nyayo Estate Lane', 'eastlands', 'local_lane', [pt(390, -20), pt(442, -20)], {
    width: 5.8, onSidewalkPad: true,
  }),
  defStreet('el_madaraka_east', 'Harambee Flats Court', 'eastlands', 'local_lane', [pt(416, -96), pt(416, -10)], {
    width: 5.6, onSidewalkPad: true,
  }),
  defStreet('el_locomotive_walk', 'Steam Locomotive Walk', 'eastlands', 'pedestrian', [pt(320, 46), pt(376, 46)], {
    width: 3.8, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('el_coach_gallery', 'Vintage Coach Gallery', 'eastlands', 'pedestrian', [pt(320, 96), pt(376, 96)], {
    width: 3.8, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('el_shed_service', 'Red Shed Freight Lane', 'eastlands', 'service', [pt(386, 42), pt(386, 102)], {
    width: 5.4, onSidewalkPad: true,
  }),
  defStreet('el_turn_table_rd', 'Turntable Courtyard', 'eastlands', 'service', [pt(404, 70), pt(444, 70)], {
    width: 5.6,
  }),
  defStreet('el_carriage_row', 'Carriage Works Street', 'eastlands', 'residential', [pt(418, 34), pt(418, 108)], {
    width: 7.8,
  }),
  defStreet('el_signal_box_lane', 'Signal Box Close', 'eastlands', 'local_lane', [pt(390, 44), pt(446, 44)], {
    width: 5.8,
  }),
  defStreet('el_station_master_rd', 'Station Master Row', 'eastlands', 'local_lane', [pt(390, 96), pt(446, 96)], {
    width: 5.8,
  }),
  defStreet('el_savanna_east_ramp', 'Savanna Flyover Frontage', 'eastlands', 'connector', [pt(296, -120), pt(296, 120)], {
    width: 8.5,
  }),
  defStreet('el_south_gate_link', 'Machakos Stage Link', 'eastlands', 'connector', [pt(310, 124), pt(450, 124)], {
    width: 9.0,
  }),
];

// =====================================================================
// 10. UNIVERSITY NORTH & PARKLANDS (university_north) — 36 Streets
//     ([-134..478, -478..-282])
// =====================================================================
const UNIVERSITY_NORTH_STREETS: StreetDef[] = [
  // Core University & Parklands Boulevards
  defStreet('un_uhuru_north_ext', 'University Way North', 'university_north', 'avenue', [pt(0, -472), pt(0, -284)], {
    width: 15, legacyBuilt: true, busStageName: 'University Main Gate',
  }),
  defStreet('un_museum_blvd', 'Museum & Quad Boulevard', 'university_north', 'avenue', [pt(-126, -306), pt(388, -306)], {
    width: 13, legacyBuilt: true, busStageName: 'National Museum Stage',
  }),
  defStreet('un_parklands_blvd', 'Parklands North Boulevard', 'university_north', 'avenue', [pt(-126, -398), pt(388, -398)], {
    width: 13, legacyBuilt: true, busStageName: '3rd Parklands Stage',
  }),
  defStreet('un_museum_west_link', 'Harry Thuku Ridge', 'university_north', 'avenue', [pt(-108, -468), pt(-108, -284)], {
    width: 12.4, legacyBuilt: true,
  }),
  defStreet('un_campus_east_ave', 'Chancellery East Avenue', 'university_north', 'avenue', [pt(140, -468), pt(140, -284)], {
    width: 12.4, legacyBuilt: true,
  }),
  defStreet('un_parklands_east', 'Limuru Road North', 'university_north', 'avenue', [pt(252, -468), pt(252, -284)], {
    width: 12.4, legacyBuilt: true, busStageName: 'Sports Stadium Stage',
  }),

  // Far-North Rim & East Parklands Expansion (x up to 472, z up to -470)
  defStreet('un_north_ring', 'Karura Rim Highway', 'university_north', 'avenue', [pt(-126, -468), pt(468, -468)], {
    width: 12.5,
  }),
  defStreet('un_6th_parklands', '6th Parklands Avenue', 'university_north', 'secondary', [pt(-126, -434), pt(468, -434)], {
    width: 9.5, onSidewalkPad: true,
  }),
  defStreet('un_ojijo_rd', 'Ojijo Terrace Road', 'university_north', 'secondary', [pt(252, -398), pt(468, -398)], {
    width: 11,
  }),
  defStreet('un_kipande_ave', 'Kipande Gardens Drive', 'university_north', 'secondary', [pt(252, -352), pt(468, -352)], {
    width: 10,
  }),
  defStreet('un_pangani_link', 'Pangani Tunnel Way', 'university_north', 'avenue', [pt(252, -306), pt(468, -306)], {
    width: 12,
  }),
  makeRoundaboutStreet('un_chancellor_rotary', 'Chancellor Oval Circus', 'university_north', 0, -398, 9.5, 19, true),
  defStreet('un_wambugu_ave', 'Wambugu Road', 'university_north', 'secondary', [pt(308, -470), pt(308, -284)], {
    width: 10,
  }),
  defStreet('un_muthaiga_rd', 'Muthaiga Crescent', 'university_north', 'secondary', [pt(358, -470), pt(358, -284)], {
    width: 10,
  }),
  defStreet('un_pangani_e', 'Thika Link Avenue', 'university_north', 'avenue', [pt(408, -470), pt(408, -284)], {
    width: 11.5,
  }),
  defStreet('un_mathare_rim', 'Mathare Ridge Way', 'university_north', 'secondary', [pt(460, -470), pt(460, -284)], {
    width: 10.5,
  }),

  // Museum & University Campus Pedestrian Walks & Service Lanes
  defStreet('un_museum_courtyard', 'Museum Artefact Walk', 'university_north', 'pedestrian', [pt(-94, -372), pt(-14, -372)], {
    width: 3.8, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('un_snake_park_lane', 'Botanical Museum Path', 'university_north', 'pedestrian', [pt(-94, -322), pt(-14, -322)], {
    width: 3.8, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('un_graduation_mall', 'Graduation Square Walk', 'university_north', 'pedestrian', [pt(18, -342), pt(126, -342)], {
    width: 4.0, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('un_library_walk', 'Jomo Library Steps', 'university_north', 'pedestrian', [pt(76, -384), pt(76, -314)], {
    width: 3.6, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('un_faculty_science', 'Science Quad Lane', 'university_north', 'pedestrian', [pt(24, -384), pt(24, -314)], {
    width: 3.4, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('un_dorm_service', 'Halls of Residence Service', 'university_north', 'service', [pt(122, -384), pt(122, -314)], {
    width: 5.4, onSidewalkPad: true,
  }),
  defStreet('un_stadium_ring', 'Sports Arena Ring Walk', 'university_north', 'pedestrian', [pt(152, -334), pt(240, -334)], {
    width: 3.8, onSidewalkPad: true, surfaceStyle: 'paver',
  }),
  defStreet('un_athletics_service', 'Stadium VIP Access', 'university_north', 'service', [pt(154, -384), pt(238, -384)], {
    width: 5.5, onSidewalkPad: true,
  }),

  // Parklands Residential Streets & Local Lanes
  defStreet('un_2nd_parklands', '2nd Parklands Terrace', 'university_north', 'residential', [pt(-98, -450), pt(-14, -450)], {
    width: 8.0,
  }),
  defStreet('un_west_park_lane', 'Riverside Campus Lane', 'university_north', 'local_lane', [pt(-60, -470), pt(-60, -398)], {
    width: 6.0,
  }),
  defStreet('un_bat_crescent', 'Kolobot Crescent', 'university_north', 'residential', curvePts(pt(24, -434), pt(48, -458), pt(72, -434), 8), {
    width: 6.8, onSidewalkPad: true,
  }),
  defStreet('un_masari_rd', 'Masari Road', 'university_north', 'local_lane', [pt(98, -468), pt(98, -398)], {
    width: 5.8, onSidewalkPad: true,
  }),
  defStreet('un_agha_khan', ' Aga Khan Walk North', 'university_north', 'local_lane', [pt(196, -468), pt(196, -398)], {
    width: 6.0, onSidewalkPad: true,
  }),
  defStreet('un_highridge_close', 'Highridge Close', 'university_north', 'residential', [pt(254, -374), pt(358, -374)], {
    width: 7.5,
  }),
  defStreet('un_diamond_plaza_dr', 'Diamond Bazaar Lane', 'university_north', 'service', [pt(254, -328), pt(358, -328)], {
    width: 6.0,
  }),
  defStreet('un_karura_park_lane', 'Getathuru Ridge Crescent', 'university_north', 'residential', curvePts(pt(358, -434), pt(384, -416), pt(408, -434), 8), {
    width: 7.0,
  }),
  defStreet('un_forest_edge_walk', 'Karura Arboretum Trail', 'university_north', 'pedestrian', [pt(434, -468), pt(434, -398)], {
    width: 3.5, surfaceStyle: 'paver',
  }),
  defStreet('un_roysambu_lane', 'Roysambu Mews', 'university_north', 'local_lane', [pt(358, -328), pt(460, -328)], {
    width: 6.0,
  }),
  defStreet('un_kiambu_service', 'Kiambu Stage Bypass', 'university_north', 'service', [pt(382, -398), pt(382, -306)], {
    width: 6.2,
  }),
  defStreet('un_eastlands_n_link', 'Pangani Eastlands Link', 'university_north', 'connector', [pt(310, -306), pt(310, -280)], {
    width: 12,
  }),
];

export const STREET_CATALOG: readonly StreetDef[] = [
  ...CBD_STREETS,
  ...RESIDENTIAL_STREETS,
  ...COMMERCIAL_STREETS,
  ...INDUSTRIAL_STREETS,
  ...SUBURBAN_STREETS,
  ...COASTAL_STREETS,
  ...WESTLANDS_STREETS,
  ...UPPER_HILL_STREETS,
  ...EASTLANDS_STREETS,
  ...UNIVERSITY_NORTH_STREETS,
].map((s) => ({ ...s, name: s.name.trim() }));

export const STREET_BY_ID: ReadonlyMap<string, StreetDef> = new Map(
  STREET_CATALOG.map((s) => [s.id, s])
);

const STREETS_BY_DISTRICT: Map<DistrictId, StreetDef[]> = new Map();
for (const s of STREET_CATALOG) {
  let list = STREETS_BY_DISTRICT.get(s.districtId);
  if (!list) {
    list = [];
    STREETS_BY_DISTRICT.set(s.districtId, list);
  }
  list.push(s);
}

export function getStreetsByDistrict(districtId: DistrictId): readonly StreetDef[] {
  return STREETS_BY_DISTRICT.get(districtId) ?? [];
}

export function getDistrictStreetCounts(): Record<DistrictId, number> {
  return {
    cbd: STREETS_BY_DISTRICT.get('cbd')?.length ?? 0,
    residential: STREETS_BY_DISTRICT.get('residential')?.length ?? 0,
    commercial: STREETS_BY_DISTRICT.get('commercial')?.length ?? 0,
    industrial: STREETS_BY_DISTRICT.get('industrial')?.length ?? 0,
    suburban: STREETS_BY_DISTRICT.get('suburban')?.length ?? 0,
    coastal: STREETS_BY_DISTRICT.get('coastal')?.length ?? 0,
    westlands: STREETS_BY_DISTRICT.get('westlands')?.length ?? 0,
    upper_hill: STREETS_BY_DISTRICT.get('upper_hill')?.length ?? 0,
    eastlands: STREETS_BY_DISTRICT.get('eastlands')?.length ?? 0,
    university_north: STREETS_BY_DISTRICT.get('university_north')?.length ?? 0,
  };
}

// =====================================================================
// SPATIAL HASH INDEX FOR O(1) RUNTIME LOOKUPS (ZERO ALLOCATIONS)
// =====================================================================
interface SegmentEntry {
  street: StreetDef;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  dx: number;
  dz: number;
  lenSq: number;
  halfWidth: number;
}

const CELL_SIZE = 32;
const GRID_OFFSET = 520;
const GRID_COLS = Math.ceil((GRID_OFFSET * 2) / CELL_SIZE);
const SPATIAL_GRID: Map<number, SegmentEntry[]> = new Map();
const ROUNDABOUT_STREETS: StreetDef[] = [];

function cellKey(cx: number, cz: number): number {
  return cz * GRID_COLS + cx;
}

function registerSegmentToGrid(seg: SegmentEntry) {
  const pad = seg.halfWidth + 4;
  const minX = Math.min(seg.ax, seg.bx) - pad;
  const maxX = Math.max(seg.ax, seg.bx) + pad;
  const minZ = Math.min(seg.az, seg.bz) - pad;
  const maxZ = Math.max(seg.az, seg.bz) + pad;
  const cMinX = Math.max(0, Math.floor((minX + GRID_OFFSET) / CELL_SIZE));
  const cMaxX = Math.min(GRID_COLS - 1, Math.floor((maxX + GRID_OFFSET) / CELL_SIZE));
  const cMinZ = Math.max(0, Math.floor((minZ + GRID_OFFSET) / CELL_SIZE));
  const cMaxZ = Math.min(GRID_COLS - 1, Math.floor((maxZ + GRID_OFFSET) / CELL_SIZE));
  for (let cz = cMinZ; cz <= cMaxZ; cz++) {
    for (let cx = cMinX; cx <= cMaxX; cx++) {
      const k = cellKey(cx, cz);
      let bucket = SPATIAL_GRID.get(k);
      if (!bucket) {
        bucket = [];
        SPATIAL_GRID.set(k, bucket);
      }
      bucket.push(seg);
    }
  }
}

for (const st of STREET_CATALOG) {
  if (st.roundabout) {
    ROUNDABOUT_STREETS.push(st);
  }
  const hw = st.width * 0.5 + 1.2;
  for (let i = 0; i < st.points.length - 1; i++) {
    const a = st.points[i];
    const b = st.points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 0.01) continue;
    registerSegmentToGrid({
      street: st,
      ax: a.x,
      az: a.z,
      bx: b.x,
      bz: b.z,
      dx,
      dz,
      lenSq,
      halfWidth: hw,
    });
  }
}

function distToSegmentSq(x: number, z: number, s: SegmentEntry): number {
  let t = ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const px = s.ax + t * s.dx;
  const pz = s.az + t * s.dz;
  const ex = x - px;
  const ez = z - pz;
  return ex * ex + ez * ez;
}

const HIERARCHY_PRIORITY: Record<StreetHierarchy, number> = {
  flyover_access: 9,
  roundabout: 8,
  avenue: 7,
  connector: 6,
  secondary: 5,
  residential: 4,
  local_lane: 3,
  service: 2,
  pedestrian: 1,
};

/**
 * Returns the active street under (x, z, y) or null if off-street.
 * Zero heap allocations per call.
 */
export function getStreetAt(x: number, z: number, y = 0): StreetDef | null {
  const onHighDeck = y > 3.6;
  // Check circular roundabouts first at ground elevation
  if (!onHighDeck) {
    for (let i = 0; i < ROUNDABOUT_STREETS.length; i++) {
      const rb = ROUNDABOUT_STREETS[i];
      const info = rb.roundabout!;
      const d = Math.hypot(x - info.center.x, z - info.center.z);
      if (d >= info.innerRadius - 1 && d <= info.outerRadius + 1.5) {
        return rb;
      }
    }
  }

  const cx = Math.floor((x + GRID_OFFSET) / CELL_SIZE);
  const cz = Math.floor((z + GRID_OFFSET) / CELL_SIZE);
  if (cx < 0 || cx >= GRID_COLS || cz < 0 || cz >= GRID_COLS) return null;
  const bucket = SPATIAL_GRID.get(cellKey(cx, cz));
  if (!bucket) return null;

  let best: StreetDef | null = null;
  let bestScore = -1e9;

  for (let i = 0; i < bucket.length; i++) {
    const seg = bucket[i];
    const st = seg.street;
    if (st.elevationY > 3 && !onHighDeck) continue;
    if (st.elevationY < 2 && onHighDeck) continue;

    const dSq = distToSegmentSq(x, z, seg);
    const maxR = seg.halfWidth;
    if (dSq > maxR * maxR) continue;

    // Prefer exact center carriageways and higher hierarchy when avenues cross minor lanes
    const normDist = Math.sqrt(dSq) / maxR;
    const score = HIERARCHY_PRIORITY[st.hierarchy] * 10 - normDist * 4;
    if (score > bestScore) {
      bestScore = score;
      best = st;
    }
  }
  return best;
}

/** True if (x, z) lies on any drivable ground-level street in the expanded network. */
export function isPointOnStreetNetwork(x: number, z: number): boolean {
  const st = getStreetAt(x, z, 0);
  return Boolean(st && !st.isPedestrianOnly && !st.onSidewalkPad && st.elevationY < 1);
}

/** Safe respawn/fast-travel point along the middle of a street. */
export function getStreetTeleportTarget(st: StreetDef): { x: number; y: number; z: number; yaw: number } {
  if (st.roundabout) {
    const r = (st.roundabout.innerRadius + st.roundabout.outerRadius) * 0.5;
    return {
      x: st.roundabout.center.x + r,
      y: st.elevationY > 2 ? st.elevationY + 0.25 : 0.25,
      z: st.roundabout.center.z,
      yaw: 0,
    };
  }
  const midIdx = Math.floor((st.points.length - 1) * 0.5);
  const a = st.points[midIdx];
  const b = st.points[Math.min(st.points.length - 1, midIdx + 1)];
  const mx = (a.x + b.x) * 0.5;
  const mz = (a.z + b.z) * 0.5;
  const yaw = Math.atan2(b.x - a.x, b.z - a.z);
  const baseY = st.elevationY > 2 ? st.elevationY + 0.25 : st.onSidewalkPad ? 0.35 : 0.25;
  return { x: mx, y: baseY, z: mz, yaw };
}

export interface StreetNetworkIntegrityReport {
  totalStreets: number;
  countsByDistrict: Record<DistrictId, number>;
  duplicateIds: string[];
  duplicateNames: string[];
  underTargetDistricts: DistrictId[];
  buildingOverlaps: Array<{ streetId: string; streetName: string; colliderId: string }>;
  disconnectedDistricts: DistrictId[];
  passed: boolean;
}

/**
 * Validates street uniqueness, ≥30 per district, zero building collisions, and full 10-district road connectivity.
 */
export function verifyStreetNetworkIntegrity(
  colliders: readonly AABBCollider[]
): StreetNetworkIntegrityReport {
  const ids = new Set<string>();
  const names = new Set<string>();
  const duplicateIds: string[] = [];
  const duplicateNames: string[] = [];

  for (const st of STREET_CATALOG) {
    if (ids.has(st.id)) duplicateIds.push(st.id);
    ids.add(st.id);
    const key = st.name.toLowerCase();
    if (names.has(key)) duplicateNames.push(st.name);
    names.add(key);
  }

  const countsByDistrict = getDistrictStreetCounts();
  const underTargetDistricts = (Object.keys(countsByDistrict) as DistrictId[]).filter(
    (d) => countsByDistrict[d] < 30
  );

  // Check street samples against 'building' colliders
  const buildingOverlaps: Array<{ streetId: string; streetName: string; colliderId: string }> = [];
  const buildings = colliders.filter((c) => c.kind === 'building');

  for (const st of STREET_CATALOG) {
    if (st.elevationY > 3) continue; // elevated expressway deck clears ground boxes
    let hitCollider: string | null = null;
    for (let i = 0; i < st.points.length - 1 && !hitCollider; i++) {
      const a = st.points[i];
      const b = st.points[i + 1];
      const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 4));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const sx = a.x + (b.x - a.x) * t;
        const sz = a.z + (b.z - a.z) * t;
        const clearance = st.isPedestrianOnly ? 0.6 : Math.min(2.2, st.width * 0.28);
        for (const box of buildings) {
          if (
            sx >= box.minX - clearance &&
            sx <= box.maxX + clearance &&
            sz >= box.minZ - clearance &&
            sz <= box.maxZ + clearance
          ) {
            hitCollider = box.id;
            break;
          }
        }
        if (hitCollider) break;
      }
    }
    if (hitCollider) {
      buildingOverlaps.push({ streetId: st.id, streetName: st.name, colliderId: hitCollider });
    }
  }

  // BFS graph connectivity across districts via intersecting/nearby street endpoints
  const visitedDistricts = new Set<DistrictId>(['cbd']);
  const visitedStreets = new Set<number>();
  const queue: number[] = [];

  for (let i = 0; i < STREET_CATALOG.length; i++) {
    if (STREET_CATALOG[i].districtId === 'cbd' && !STREET_CATALOG[i].isPedestrianOnly) {
      visitedStreets.add(i);
      queue.push(i);
    }
  }

  // Simple point-to-street proximity check for intersection graph edges
  const distPtToStreet = (px: number, pz: number, st: StreetDef): number => {
    if (st.roundabout) {
      const d = Math.hypot(px - st.roundabout.center.x, pz - st.roundabout.center.z);
      return Math.abs(d - (st.roundabout.innerRadius + st.roundabout.outerRadius) * 0.5) - st.width * 0.5;
    }
    let minD = Infinity;
    for (let k = 0; k < st.points.length - 1; k++) {
      const a = st.points[k];
      const b = st.points[k + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const lSq = dx * dx + dz * dz;
      let t = lSq > 0 ? ((px - a.x) * dx + (pz - a.z) * dz) / lSq : 0;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(px - (a.x + t * dx), pz - (a.z + t * dz)) - st.width * 0.5;
      if (d < minD) minD = d;
    }
    return minD;
  };

  while (queue.length > 0) {
    const idx = queue.shift()!;
    const cur = STREET_CATALOG[idx];
    visitedDistricts.add(cur.districtId);

    for (let j = 0; j < STREET_CATALOG.length; j++) {
      if (visitedStreets.has(j)) continue;
      const other = STREET_CATALOG[j];
      if (other.isPedestrianOnly || other.elevationY > 3 !== cur.elevationY > 3) continue;

      let connected = false;
      for (let p = 0; p < cur.points.length; p++) {
        if (distPtToStreet(cur.points[p].x, cur.points[p].z, other) <= cur.width * 0.5 + 3.0) {
          connected = true;
          break;
        }
      }
      if (!connected) {
        for (let p = 0; p < other.points.length; p++) {
          if (distPtToStreet(other.points[p].x, other.points[p].z, cur) <= other.width * 0.5 + 3.0) {
            connected = true;
            break;
          }
        }
      }
      if (connected) {
        visitedStreets.add(j);
        queue.push(j);
      }
    }
  }

  const allDistricts = Object.keys(countsByDistrict) as DistrictId[];
  const disconnectedDistricts = allDistricts.filter((d) => !visitedDistricts.has(d));

  return {
    totalStreets: STREET_CATALOG.length,
    countsByDistrict,
    duplicateIds,
    duplicateNames,
    underTargetDistricts,
    buildingOverlaps,
    disconnectedDistricts,
    passed:
      duplicateIds.length === 0 &&
      duplicateNames.length === 0 &&
      underTargetDistricts.length === 0 &&
      buildingOverlaps.length === 0 &&
      disconnectedDistricts.length === 0,
  };
}
