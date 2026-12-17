import type {
  DistrictId,
  DistrictInfo,
  HiddenLocationInfo,
  InteriorDoorInfo,
  LandmarkInfo,
} from '../types';
import { isPointOnStreetNetwork } from './StreetCatalog';

/**
 * MJI MKUU — Expanded 6-District Metropolitan Coordinate System.
 *
 * Central District (preserved coordinates inside [-132, +132]):
 *   Three North-South avenues at X = -64, 0, +64 (width 14m each).
 *   Three East-West boulevards at Z = -64, 0, +64 (width 14m each).
 *   Inner ring road at X = ±128, Z = ±128 (width 12m).
 *
 * Milestone 8 Connected Districts (extending to ±288m):
 *   - Westgate Commercial District:  X ∈ [-280, -138], Z ∈ [-118, +118]
 *   - Enterprise Industrial District: X ∈ [+138, +280], Z ∈ [-118, +118]
 *   - Karen-Ridge Suburbs:           X ∈ [-118, +118], Z ∈ [-280, -138]
 *   - Pwani Coastal Strip:           X ∈ [-118, +118], Z ∈ [+138, +280] (ocean z > 236)
 */
export const ROAD_COORDS = [-64, 0, 64] as const;
export const ROAD_WIDTH = 14;
export const SIDEWALK_HEIGHT = 0.14;
export const LANE_OFFSET = 3.4;

export const GARAGE_REPAIR_POS = { x: 168, z: 24, radius: 7.5 };

export const INTERSECTIONS: Array<{ id: string; x: number; z: number }> = [
  { id: 'nw', x: -64, z: -64 },
  { id: 'n', x: 0, z: -64 },
  { id: 'ne', x: 64, z: -64 },
  { id: 'w', x: -64, z: 0 },
  { id: 'c', x: 0, z: 0 },
  { id: 'e', x: 64, z: 0 },
  { id: 'sw', x: -64, z: 64 },
  { id: 's', x: 0, z: 64 },
  { id: 'se', x: 64, z: 64 },
];

export const LANDMARKS: LandmarkInfo[] = [
  // --- Original CBD & Kilimani Landmarks (exact coordinates preserved) ---
  {
    id: 'uhuru_plaza',
    name: 'Uhuru Plaza & Mji Mkuu Tower',
    districtId: 'cbd',
    category: 'plaza',
    x: -32,
    z: -32,
    radius: 22,
    color: '#e59a24',
  },
  {
    id: 'brians_duka',
    name: "Brian's Duka",
    districtId: 'cbd',
    category: 'shop',
    x: -22,
    z: 20,
    radius: 10,
    color: '#38bdf8',
  },
  {
    id: 'aminas_kitchen',
    name: "Amina's Kitchen",
    districtId: 'cbd',
    category: 'restaurant',
    x: 22,
    z: 20,
    radius: 10,
    color: '#fb7185',
  },
  {
    id: 'taxi_rank',
    name: 'Central Taxi Rank',
    districtId: 'cbd',
    category: 'parking',
    x: -18,
    z: 48,
    radius: 11,
    color: '#facc15',
  },
  {
    id: 'soko_market',
    name: 'Soko Open-Air Market',
    districtId: 'cbd',
    category: 'market',
    x: 34,
    z: -28,
    radius: 16,
    color: '#4ade80',
  },
  {
    id: 'safari_petrol',
    name: 'Safari Petrol Station',
    districtId: 'cbd',
    category: 'fuel',
    x: -96,
    z: -32,
    radius: 14,
    color: '#f97316',
  },
  {
    id: 'kilimani_heights',
    name: 'Kilimani Heights Apartments',
    districtId: 'residential',
    category: 'apartment',
    x: 36,
    z: 96,
    radius: 18,
    color: '#a78bfa',
  },
  {
    id: 'matatu_stage',
    name: 'Kenyatta Ave Bus Stop',
    districtId: 'cbd',
    category: 'bus_stop',
    x: 11,
    z: -16,
    radius: 8,
    color: '#2dd4bf',
  },
  {
    id: 'meeting_point',
    name: 'Mji Mkuu Plaza Meeting Point',
    districtId: 'cbd',
    category: 'plaza',
    x: -18,
    z: -18,
    radius: 6,
    color: '#f3b444',
  },

  // --- Westgate Commercial District (West) ---
  {
    id: 'kibo_tower',
    name: 'Kibo Holdings Tower',
    districtId: 'commercial',
    category: 'commercial',
    x: -216,
    z: -28,
    radius: 18,
    color: '#f59e0b',
  },
  {
    id: 'westgate_galleria',
    name: 'Westgate Galleria Mall',
    districtId: 'commercial',
    category: 'shop',
    x: -214,
    z: 36,
    radius: 18,
    color: '#38bdf8',
  },
  {
    id: 'savanna_hotel',
    name: 'Savanna Grand Hotel',
    districtId: 'commercial',
    category: 'hotel',
    x: -166,
    z: -48,
    radius: 15,
    color: '#eab308',
  },
  {
    id: 'benga_terrace',
    name: 'Benga Night Terrace',
    districtId: 'commercial',
    category: 'entertainment',
    x: -166,
    z: 46,
    radius: 14,
    color: '#f472b6',
  },
  {
    id: 'civic_annex',
    name: 'Westgate Civic Annex',
    districtId: 'commercial',
    category: 'commercial',
    x: -158,
    z: -18,
    radius: 12,
    color: '#c084fc',
  },

  // --- Enterprise Industrial District (East) ---
  {
    id: 'zuri_depot',
    name: 'Enterprise Freight Co-op',
    districtId: 'industrial',
    category: 'industrial',
    x: 196,
    z: -24,
    radius: 16,
    color: '#fb923c',
  },
  {
    id: 'container_yard',
    name: 'Eastgate Container Yard',
    districtId: 'industrial',
    category: 'industrial',
    x: 224,
    z: 40,
    radius: 18,
    color: '#f97316',
  },
  {
    id: 'rail_siding',
    name: 'Highland Rail Siding',
    districtId: 'industrial',
    category: 'industrial',
    x: 256,
    z: 0,
    radius: 16,
    color: '#94a3b8',
  },
  {
    id: 'enterprise_garage',
    name: 'Enterprise Auto Garage',
    districtId: 'industrial',
    category: 'fuel',
    x: 168,
    z: 34,
    radius: 13,
    color: '#4ade80',
  },
  {
    id: 'warehouse_seven',
    name: 'Warehouse Seven',
    districtId: 'industrial',
    category: 'industrial',
    x: 238,
    z: -48,
    radius: 16,
    color: '#ef4444',
  },

  // --- Karen-Ridge Residential District (North) ---
  {
    id: 'neema_estate',
    name: 'Jacaranda Ridge Press House',
    districtId: 'suburban',
    category: 'apartment',
    x: -36,
    z: -214,
    radius: 16,
    color: '#34d399',
  },
  {
    id: 'jacaranda_park',
    name: 'Karen-Ridge Botanical Park',
    districtId: 'suburban',
    category: 'park',
    x: 40,
    z: -210,
    radius: 20,
    color: '#a78bfa',
  },
  {
    id: 'highland_overlook',
    name: 'Highland Overlook Terrace',
    districtId: 'suburban',
    category: 'park',
    x: 0,
    z: -258,
    radius: 16,
    color: '#4ade80',
  },
  {
    id: 'ridge_plaza',
    name: 'Karen-Ridge Courtyard',
    districtId: 'suburban',
    category: 'shop',
    x: -54,
    z: -168,
    radius: 14,
    color: '#f3b444',
  },

  // --- Pwani Coastal Strip (South) ---
  {
    id: 'pwani_promenade',
    name: 'Pwani Oceanfront Promenade',
    districtId: 'coastal',
    category: 'plaza',
    x: 0,
    z: 214,
    radius: 18,
    color: '#2dd4bf',
  },
  {
    id: 'dhow_pier',
    name: 'Old Dhow Pier',
    districtId: 'coastal',
    category: 'harbor',
    x: 36,
    z: 242,
    radius: 14,
    color: '#38bdf8',
  },
  {
    id: 'pwani_cafe',
    name: 'Pwani Spice Café',
    districtId: 'coastal',
    category: 'restaurant',
    x: -38,
    z: 208,
    radius: 12,
    color: '#fb7185',
  },
  {
    id: 'harbor_cove',
    name: 'Coral Lantern Cove',
    districtId: 'coastal',
    category: 'harbor',
    x: -68,
    z: 232,
    radius: 14,
    color: '#06b6d4',
  },

  // --- Westlands Commercial Hub (Far West) ---
  {
    id: 'westlands_roundabout',
    name: 'Westlands Acacia Roundabout',
    districtId: 'westlands',
    category: 'plaza',
    x: -360,
    z: 0,
    radius: 22,
    color: '#f59e0b',
  },
  {
    id: 'one_africa_egg',
    name: 'One Africa Curve Tower',
    districtId: 'westlands',
    category: 'commercial',
    x: -404,
    z: -44,
    radius: 18,
    color: '#38bdf8',
  },
  {
    id: 'westlands_stage',
    name: 'Westlands Matatu Terminus',
    districtId: 'westlands',
    category: 'bus_stop',
    x: -360,
    z: 76,
    radius: 14,
    color: '#2dd4bf',
  },
  {
    id: 'westlands_artisan',
    name: 'Westlands Artisan Promenade',
    districtId: 'westlands',
    category: 'market',
    x: -322,
    z: 54,
    radius: 16,
    color: '#fbbf24',
  },

  // --- Upper Hill Financial, Civic & Uhuru Park (South-West & South Ridge) ---
  {
    id: 'uhuru_park',
    name: 'Uhuru Park Lake & Ferris Wheel',
    districtId: 'upper_hill',
    category: 'park',
    x: -206,
    z: 184,
    radius: 26,
    color: '#22c55e',
  },
  {
    id: 'parliament_civic',
    name: 'Parliament Hall & Clocktower',
    districtId: 'upper_hill',
    category: 'civic',
    x: -158,
    z: 150,
    radius: 16,
    color: '#eab308',
  },
  {
    id: 'holy_cathedral',
    name: 'Holy Family Tented Cathedral',
    districtId: 'upper_hill',
    category: 'civic',
    x: -258,
    z: 150,
    radius: 16,
    color: '#e2e8f0',
  },
  {
    id: 'times_monolith',
    name: 'Times Monolith Tower',
    districtId: 'upper_hill',
    category: 'commercial',
    x: -318,
    z: 188,
    radius: 20,
    color: '#94a3b8',
  },
  {
    id: 'britam_sails',
    name: 'Britam Twin-Sail Tower',
    districtId: 'upper_hill',
    category: 'commercial',
    x: -374,
    z: 194,
    radius: 20,
    color: '#0ea5e9',
  },
  {
    id: 'prism_diagrid',
    name: 'Prism Diagrid Tower',
    districtId: 'upper_hill',
    category: 'commercial',
    x: -318,
    z: 286,
    radius: 18,
    color: '#38bdf8',
  },
  {
    id: 'teleposta_tower',
    name: 'Teleposta Terracotta Tower',
    districtId: 'upper_hill',
    category: 'commercial',
    x: -376,
    z: 288,
    radius: 18,
    color: '#c2410c',
  },
  {
    id: 'upper_hill_pergola',
    name: 'Upper Hill Pergola Hub',
    districtId: 'upper_hill',
    category: 'commercial',
    x: -438,
    z: 212,
    radius: 18,
    color: '#60a5fa',
  },
  {
    id: 'upper_hill_hospital',
    name: 'Upper Hill General Hospital',
    districtId: 'upper_hill',
    category: 'hospital',
    x: -438,
    z: 304,
    radius: 20,
    color: '#ef4444',
  },
  {
    id: 'nairobi_expressway',
    name: 'Elevated Expressway Viaduct',
    districtId: 'upper_hill',
    category: 'bridge',
    x: -292,
    z: 168,
    radius: 16,
    color: '#facc15',
  },

  // --- Eastlands & Heritage Railway Quarter (Far East) ---
  {
    id: 'railway_museum',
    name: 'Heritage Railway Museum & Yard',
    districtId: 'eastlands',
    category: 'museum',
    x: 344,
    z: 68,
    radius: 22,
    color: '#dc2626',
  },
  {
    id: 'eastlands_market',
    name: 'Eastlands Open-Air Market',
    districtId: 'eastlands',
    category: 'market',
    x: 344,
    z: -56,
    radius: 18,
    color: '#4ade80',
  },
  {
    id: 'eastlands_stage',
    name: 'Eastlands Matatu Terminus',
    districtId: 'eastlands',
    category: 'bus_stop',
    x: 334,
    z: -22,
    radius: 14,
    color: '#2dd4bf',
  },
  {
    id: 'eastlands_estates',
    name: 'Eastlands Balcony Flats',
    districtId: 'eastlands',
    category: 'apartment',
    x: 416,
    z: -92,
    radius: 20,
    color: '#fb923c',
  },

  // --- University & National Museum North (Far North) ---
  {
    id: 'national_museum',
    name: 'National Museum of Mji Mkuu',
    districtId: 'university_north',
    category: 'museum',
    x: -56,
    z: -346,
    radius: 22,
    color: '#f59e0b',
  },
  {
    id: 'mji_mkuu_university',
    name: 'Mji Mkuu University Quad',
    districtId: 'university_north',
    category: 'campus',
    x: 76,
    z: -356,
    radius: 26,
    color: '#10b981',
  },
  {
    id: 'campus_stadium',
    name: 'University Sports Complex',
    districtId: 'university_north',
    category: 'park',
    x: 196,
    z: -356,
    radius: 22,
    color: '#22c55e',
  },
  {
    id: 'parklands_estates',
    name: 'Parklands Terrace Estates',
    districtId: 'university_north',
    category: 'apartment',
    x: 74,
    z: -434,
    radius: 20,
    color: '#a78bfa',
  },
  {
    id: 'equity_bank',
    name: 'Savanna Equity Bank',
    districtId: 'commercial',
    category: 'commercial',
    x: -248,
    z: -24,
    radius: 16,
    color: '#38bdf8',
  },
  {
    id: 'civic_annex',
    name: 'Westgate Civic Police Annex',
    districtId: 'commercial',
    category: 'civic',
    x: -160,
    z: -22,
    radius: 14,
    color: '#c084fc',
  },
  {
    id: 'savanna_hotel',
    name: 'Savanna Grand Hotel',
    districtId: 'commercial',
    category: 'hotel',
    x: -164,
    z: -52,
    radius: 18,
    color: '#facc15',
  },
];

export const DISTRICTS: DistrictInfo[] = [
  {
    id: 'cbd',
    name: 'Central Business District',
    status: 'playable',
    description:
      'Heart of Mji Mkuu featuring the cylindrical Mji Mkuu Tower, Uhuru Plaza, glass commercial towers, Soko Market, local dukas, Amina’s Kitchen, and Safari Petrol.',
    direction: 'Center',
    center: { x: -12, z: -12 },
    accentColor: '#e59a24',
  },
  {
    id: 'residential',
    name: 'Kilimani Residential',
    status: 'playable',
    description:
      'South boulevard apartments shaded by purple jacaranda trees, walkable pavements, and neighborhood parking.',
    direction: 'Central South',
    center: { x: 24, z: 88 },
    accentColor: '#a78bfa',
  },
  {
    id: 'commercial',
    name: 'Westgate Commercial',
    status: 'playable',
    description:
      'Glass corporate headquarters including Kibo Holdings Tower, Westgate Galleria Mall, Savanna Grand Hotel, and Benga Night Terrace.',
    direction: 'West Highway',
    center: { x: -192, z: 0 },
    accentColor: '#f59e0b',
  },
  {
    id: 'industrial',
    name: 'Enterprise Industrial',
    status: 'playable',
    description:
      'Working heart of the city: Zuri’s Freight Co-op depot, container stacks, auto repair garage, rail siding, and Warehouse Seven.',
    direction: 'East Highway',
    center: { x: 196, z: 0 },
    accentColor: '#fb923c',
  },
  {
    id: 'suburban',
    name: 'Karen-Ridge Suburbs',
    status: 'playable',
    description:
      'Leafy highland villas, botanical jacaranda gardens, Neema’s press house, and the scenic northern ridge overlook.',
    direction: 'North Highway',
    center: { x: 0, z: -206 },
    accentColor: '#34d399',
  },
  {
    id: 'coastal',
    name: 'Pwani Coastal Strip',
    status: 'playable',
    description:
      'Swahili coral-stone promenade, swaying coconut palms, golden beach, animated Indian Ocean waters, Spice Café, and Old Dhow Pier.',
    direction: 'South Highway',
    center: { x: 0, z: 212 },
    accentColor: '#2dd4bf',
  },
  {
    id: 'westlands',
    name: 'Westlands Hub',
    status: 'playable',
    description:
      'Vibrant western commercial hub anchored by the One Africa Curve Tower, acacia roundabout, modern glass offices, artisan stalls, and matatu terminus.',
    direction: 'Far West',
    center: { x: -360, z: 0 },
    accentColor: '#38bdf8',
  },
  {
    id: 'upper_hill',
    name: 'Upper Hill & Uhuru Park',
    status: 'playable',
    description:
      'Soaring financial skyline inspired by Nairobi’s Times, Britam, Prism & Teleposta towers beside Parliament, Holy Family Cathedral, Uhuru Park Ferris Wheel, Hospital, and Elevated Expressway.',
    direction: 'South-West',
    center: { x: -346, z: 224 },
    accentColor: '#0ea5e9',
  },
  {
    id: 'eastlands',
    name: 'Eastlands & Rail Yard',
    status: 'playable',
    description:
      'Bustling eastern neighborhoods featuring the terracotta-roofed Heritage Railway Museum & steam yard, balcony apartment flats, open-air market, and matatu terminus.',
    direction: 'Far East',
    center: { x: 358, z: 0 },
    accentColor: '#ef4444',
  },
  {
    id: 'university_north',
    name: 'University & Museum North',
    status: 'playable',
    description:
      'Education and culture corridor housing the National Museum Pavilion, Mji Mkuu University Quad & Clocktower, sports complex, and Parklands residential estates.',
    direction: 'Far North',
    center: { x: 46, z: -362 },
    accentColor: '#10b981',
  },
];

export const HIDDEN_LOCATIONS: HiddenLocationInfo[] = [
  {
    id: 'sec_uhuru_plaque',
    name: 'Founder’s Brass Plaque',
    districtId: 'cbd',
    hint: 'Hidden on the quiet rear terrace behind Mji Mkuu Tower.',
    description:
      'A weathered 1984 inscription dedicating the original transport cooperative to Mji Mkuu’s drivers — Samuel’s name is etched third from the top.',
    x: -50,
    z: -50,
    radius: 5.5,
    rewardCash: 500,
    rewardXp: 120,
  },
  {
    id: 'sec_kilimani_garden',
    name: 'Kilimani Mural Alley',
    districtId: 'residential',
    hint: 'Tucked beside the eastern jacaranda courtyard in Kilimani.',
    description:
      'A vibrant street archive of vintage nganya route emblems painted by retired conductors.',
    x: 68,
    z: 108,
    radius: 6.0,
    rewardCash: 550,
    rewardXp: 130,
  },
  {
    id: 'sec_westgate_sculpture',
    name: 'The Golden Acorn Fountain',
    districtId: 'commercial',
    hint: 'West of Kibo Tower along the executive reflection court.',
    description:
      'A commissioned bronze sculpture gifted during Kibo Holdings’ controversial 2016 rezoning gala.',
    x: -252,
    z: -58,
    radius: 6.5,
    rewardCash: 750,
    rewardXp: 150,
  },
  {
    id: 'sec_enterprise_boxcar',
    name: 'Siding No. 9 Lockbox',
    districtId: 'industrial',
    hint: 'Beside the southernmost freight railcar at Highland Rail Siding.',
    description:
      'Old grease-stained customs stamps proving Samuel’s co-op paid every tariff before the takeover.',
    x: 262,
    z: 58,
    radius: 6.5,
    rewardCash: 800,
    rewardXp: 160,
  },
  {
    id: 'sec_karen_overlook',
    name: 'Savanna Telescope Point',
    districtId: 'suburban',
    hint: 'At the northernmost stone balustrade of Highland Overlook.',
    description:
      'A serene hilltop perch overlooking the full skyline from Westgate’s glass spires to Pwani’s sea mist.',
    x: 16,
    z: -268,
    radius: 6.5,
    rewardCash: 700,
    rewardXp: 160,
  },
  {
    id: 'sec_pwani_cove',
    name: 'Coral Lantern Shrine',
    districtId: 'coastal',
    hint: 'Where the western palm line meets the quiet cove past Pwani Café.',
    description:
      'Hand-carved Lamu coral lanterns maintained by fishermen to guide wooden dhows home after dusk.',
    x: -82,
    z: 230,
    radius: 6.5,
    rewardCash: 900,
    rewardXp: 180,
  },
  {
    id: 'sec_westlands_acacia',
    name: 'Acacia Ring Plaque',
    districtId: 'westlands',
    hint: 'Inside the green yellow-bark acacia island of Westlands Roundabout.',
    description:
      'Commemorates the western traders who preserved mature Fever Trees at the center of Westlands.',
    x: -360,
    z: 0,
    radius: 7.5,
    rewardCash: 900,
    rewardXp: 180,
  },
  {
    id: 'sec_prism_court',
    name: 'Prism Reflection Pool',
    districtId: 'upper_hill',
    hint: 'At the tranquil plaza beside Prism Diagrid Tower & Upper Hill Pergola.',
    description:
      'Glass engineers aligned the basin to mirror all three Upper Hill spires during golden hour.',
    x: -346,
    z: 286,
    radius: 7.0,
    rewardCash: 1000,
    rewardXp: 210,
  },
  {
    id: 'sec_rail_heritage',
    name: '1901 Brass Boiler Bell',
    districtId: 'eastlands',
    hint: 'Between the crimson locomotive sheds of the Heritage Railway Museum.',
    description:
      'An original bronze locomotive bell rung when the first highlands rail line reached Mji Mkuu.',
    x: 344,
    z: 92,
    radius: 7.0,
    rewardCash: 950,
    rewardXp: 200,
  },
  {
    id: 'sec_museum_sculpt',
    name: 'Fossil Courtyard Sundial',
    districtId: 'university_north',
    hint: 'Set in the stone sculpture garden outside National Museum.',
    description:
      'A Rift Valley basalt sundial etched with ancient trade trails between the coast and highlands.',
    x: -56,
    z: -316,
    radius: 7.0,
    rewardCash: 950,
    rewardXp: 200,
  },
];

/**
 * Eight enterable 3D interior spaces lazily constructed on demand at y = -40
 * (and fully disposed on exit for mobile GPU memory efficiency).
 * The original four doors preserve their exact IDs and outdoor coordinates.
 */
export const INTERIOR_DOORS: InteriorDoorInfo[] = [
  {
    id: 'duka_interior',
    name: "Brian's Duka",
    subtitle: 'Kitenge boutique & neighborhood shop',
    districtId: 'cbd',
    category: 'shop',
    doorStyle: 'double_swing',
    doorYaw: Math.PI * 0.5,
    entryPos: { x: -18.0, z: 18.0 },
    exitPos: { x: -16.6, z: 18.0 },
    exitYaw: Math.PI * 0.5,
    insideSpawn: { x: -100, z: 4.4 },
    insideBounds: { minX: -106.2, maxX: -93.8, minZ: -5.4, maxZ: 5.6 },
    floorY: -40,
    accentColor: '#38bdf8',
    serviceTab: 'wardrobe',
  },
  {
    id: 'kitchen_interior',
    name: "Amina's Kitchen",
    subtitle: 'Dining room & open nyama choma hearth',
    districtId: 'cbd',
    category: 'restaurant',
    doorStyle: 'double_swing',
    doorYaw: -Math.PI * 0.5,
    entryPos: { x: 18.2, z: 20.0 },
    exitPos: { x: 16.8, z: 20.0 },
    exitYaw: -Math.PI * 0.5,
    insideSpawn: { x: 0, z: 5.2 },
    insideBounds: { minX: -7.2, maxX: 7.2, minZ: -6.0, maxZ: 6.2 },
    floorY: -40,
    accentColor: '#fb7185',
    serviceTab: 'restaurant',
  },
  {
    id: 'kibo_lobby',
    name: 'Kibo Holdings Lobby',
    subtitle: 'Executive marble atrium · Westgate',
    districtId: 'commercial',
    category: 'office',
    doorStyle: 'sliding_glass',
    doorYaw: Math.PI * 0.5,
    entryPos: { x: -203.0, z: -28.0 },
    exitPos: { x: -200.5, z: -28.0 },
    exitYaw: Math.PI * 0.5,
    insideSpawn: { x: 100, z: 6.4 },
    insideBounds: { minX: 90.8, maxX: 109.2, minZ: -7.4, maxZ: 7.4 },
    floorY: -40,
    accentColor: '#f59e0b',
    serviceTab: 'vehicles',
  },
  {
    id: 'pwani_cafe',
    name: 'Pwani Spice Café',
    subtitle: 'Swahili lantern lounge & cardamom espresso',
    districtId: 'coastal',
    category: 'cafe',
    doorStyle: 'double_swing',
    doorYaw: Math.PI,
    entryPos: { x: -38.0, z: 200.8 },
    exitPos: { x: -38.0, z: 199.0 },
    exitYaw: Math.PI,
    insideSpawn: { x: 200, z: 4.5 },
    insideBounds: { minX: 193.4, maxX: 206.6, minZ: -5.4, maxZ: 5.6 },
    floorY: -40,
    accentColor: '#2dd4bf',
    serviceTab: 'restaurant',
  },
  {
    id: 'fortis_office',
    name: 'Jacaranda One Tower',
    subtitle: 'Executive office lobby, lounge & boardroom',
    districtId: 'cbd',
    category: 'office',
    doorStyle: 'sliding_glass',
    doorYaw: 0,
    entryPos: { x: -28.0, z: -81.8 },
    exitPos: { x: -28.0, z: -76.5 },
    exitYaw: 0,
    insideSpawn: { x: 300, z: 7.4 },
    insideBounds: { minX: 288.2, maxX: 311.8, minZ: -8.6, maxZ: 8.6 },
    floorY: -40,
    accentColor: '#10b981',
  },
  {
    id: 'kilimani_apartment',
    name: 'Kilimani Terrace · Apt 4B',
    subtitle: 'Contemporary 1-bed apartment & balcony',
    districtId: 'residential',
    category: 'apartment',
    doorStyle: 'sliding_glass',
    doorYaw: Math.PI,
    entryPos: { x: 26.0, z: 85.8 },
    exitPos: { x: 26.0, z: 83.4 },
    exitYaw: Math.PI,
    insideSpawn: { x: 400, z: 5.6 },
    insideBounds: { minX: 391.4, maxX: 408.6, minZ: -7.4, maxZ: 6.8 },
    floorY: -40,
    accentColor: '#a78bfa',
  },
  {
    id: 'westgate_mall',
    name: 'Westgate Galleria Mall',
    subtitle: 'Two-level shopping atrium & boutiques',
    districtId: 'commercial',
    category: 'mall',
    doorStyle: 'sliding_glass',
    doorYaw: Math.PI,
    entryPos: { x: -224.0, z: 27.6 },
    exitPos: { x: -224.0, z: 24.8 },
    exitYaw: Math.PI,
    insideSpawn: { x: 500, z: 11.4 },
    insideBounds: { minX: 485.4, maxX: 514.6, minZ: -12.6, maxZ: 12.6 },
    floorY: -40,
    accentColor: '#38bdf8',
    serviceTab: 'wardrobe',
  },
  {
    id: 'pwani_hotel',
    name: 'Lamu Arch Hotel',
    subtitle: 'Coastal resort lobby & ocean-view suite',
    districtId: 'coastal',
    category: 'hotel',
    doorStyle: 'sliding_glass',
    doorYaw: 0,
    entryPos: { x: 52.0, z: 171.8 },
    exitPos: { x: 52.0, z: 174.6 },
    exitYaw: 0,
    insideSpawn: { x: 600, z: 7.4 },
    insideBounds: { minX: 589.2, maxX: 610.8, minZ: -8.6, maxZ: 8.6 },
    floorY: -40,
    accentColor: '#14b8a6',
  },
  {
    id: 'station_cafe',
    name: 'Central Station Café & Transit Office',
    subtitle: 'Highland roast coffee, chai & dispatch booth',
    districtId: 'residential',
    category: 'cafe',
    doorStyle: 'double_swing',
    doorYaw: Math.PI * 0.5,
    entryPos: { x: 47.4, z: 112.0 },
    exitPos: { x: 49.4, z: 112.0 },
    exitYaw: Math.PI * 0.5,
    insideSpawn: { x: 700, z: 4.8 },
    insideBounds: { minX: 693.2, maxX: 706.8, minZ: -5.4, maxZ: 5.6 },
    floorY: -40,
    accentColor: '#e59a24',
    serviceTab: 'restaurant',
  },
  {
    id: 'juma_bedsitter',
    name: 'Kariokor Quiet Bedsitter',
    subtitle: 'Juma’s Starter House Room · South Kilimani',
    districtId: 'residential',
    category: 'house',
    doorStyle: 'sliding_glass',
    doorYaw: Math.PI,
    entryPos: { x: -32.0, z: 85.8 },
    exitPos: { x: -32.0, z: 83.4 },
    exitYaw: Math.PI,
    insideSpawn: { x: 800, z: 3.8 },
    insideBounds: { minX: 795.6, maxX: 804.4, minZ: -4.2, maxZ: 4.4 },
    floorY: -40,
    accentColor: '#34d399',
  },
  {
    id: 'juma_studio',
    name: 'Kilimani Courtyard Studio',
    subtitle: 'Juma’s Studio Residence · East Kilimani',
    districtId: 'residential',
    category: 'apartment',
    doorStyle: 'sliding_glass',
    doorYaw: Math.PI,
    entryPos: { x: 94.0, z: 85.8 },
    exitPos: { x: 94.0, z: 83.4 },
    exitYaw: Math.PI,
    insideSpawn: { x: 900, z: 4.8 },
    insideBounds: { minX: 894.0, maxX: 906.0, minZ: -5.2, maxZ: 5.2 },
    floorY: -40,
    accentColor: '#38bdf8',
  },
  {
    id: 'juma_executive_loft',
    name: 'Acacia Executive Loft',
    subtitle: 'Executive Residence · East Kilimani',
    districtId: 'residential',
    category: 'apartment',
    doorStyle: 'sliding_glass',
    doorYaw: -Math.PI * 0.5,
    entryPos: { x: 86.2, z: 34.0 },
    exitPos: { x: 84.0, z: 34.0 },
    exitYaw: -Math.PI * 0.5,
    insideSpawn: { x: 1000, z: 5.2 },
    insideBounds: { minX: 992.2, maxX: 1007.8, minZ: -6.2, maxZ: 6.2 },
    floorY: -40,
    accentColor: '#f59e0b',
  },
  {
    id: 'mji_central_bank',
    name: 'Savanna Equity Bank',
    subtitle: 'Teller Counters · Treasury Vault · Westgate',
    districtId: 'commercial',
    category: 'bank',
    doorStyle: 'sliding_glass',
    doorYaw: Math.PI * 0.5,
    entryPos: { x: -237.4, z: -24.0 },
    exitPos: { x: -235.2, z: -24.0 },
    exitYaw: Math.PI * 0.5,
    insideSpawn: { x: 1100, z: 6.4 },
    insideBounds: { minX: 1091.0, maxX: 1109.0, minZ: -7.5, maxZ: 7.5 },
    floorY: -40,
    accentColor: '#38bdf8',
  },
  {
    id: 'civic_police_annex',
    name: 'Westgate Civic Police Annex',
    subtitle: 'Municipal Inspectorate & Precinct Booking Desk',
    districtId: 'commercial',
    category: 'police',
    doorStyle: 'double_swing',
    doorYaw: Math.PI * 0.5,
    entryPos: { x: -150.4, z: -22.0 },
    exitPos: { x: -148.2, z: -22.0 },
    exitYaw: Math.PI * 0.5,
    insideSpawn: { x: 1200, z: 6.0 },
    insideBounds: { minX: 1191.5, maxX: 1208.5, minZ: -7.0, maxZ: 7.0 },
    floorY: -40,
    accentColor: '#c084fc',
  },
  {
    id: 'upper_hill_hospital',
    name: 'Upper Hill General Hospital',
    subtitle: 'Emergency Triage · Medical Ward · Upper Hill',
    districtId: 'upper_hill',
    category: 'hospital',
    doorStyle: 'sliding_glass',
    doorYaw: Math.PI * 0.5,
    entryPos: { x: -426.2, z: 304.0 },
    exitPos: { x: -423.6, z: 304.0 },
    exitYaw: Math.PI * 0.5,
    insideSpawn: { x: 1300, z: 7.2 },
    insideBounds: { minX: 1289.5, maxX: 1310.5, minZ: -8.5, maxZ: 8.5 },
    floorY: -40,
    accentColor: '#ef4444',
  },
  {
    id: 'parliament_hall',
    name: 'Parliament Hall & Civic Assembly',
    subtitle: 'Debating Chamber · Speaker Rostrum · Gallery',
    districtId: 'upper_hill',
    category: 'government',
    doorStyle: 'double_swing',
    doorYaw: Math.PI,
    entryPos: { x: -158.0, z: 140.2 },
    exitPos: { x: -158.0, z: 137.8 },
    exitYaw: Math.PI,
    insideSpawn: { x: 1400, z: 7.4 },
    insideBounds: { minX: 1388.5, maxX: 1411.5, minZ: -9.0, maxZ: 9.0 },
    floorY: -40,
    accentColor: '#eab308',
  },
  {
    id: 'university_hall',
    name: 'Mji Mkuu University Hall & Library',
    subtitle: 'Main Lecture Theater · Archives · University North',
    districtId: 'university_north',
    category: 'education',
    doorStyle: 'double_swing',
    doorYaw: 0,
    entryPos: { x: 76.0, z: -358.2 },
    exitPos: { x: 76.0, z: -355.4 },
    exitYaw: 0,
    insideSpawn: { x: 1500, z: 7.2 },
    insideBounds: { minX: 1488.5, maxX: 1511.5, minZ: -8.6, maxZ: 8.6 },
    floorY: -40,
    accentColor: '#10b981',
  },
  {
    id: 'benga_terrace',
    name: 'Benga Night Terrace & Live Lounge',
    subtitle: 'Afrobeat Stage · Neon Bar · VIP Booths',
    districtId: 'commercial',
    category: 'entertainment',
    doorStyle: 'double_swing',
    doorYaw: -Math.PI * 0.5,
    entryPos: { x: -173.6, z: 46.0 },
    exitPos: { x: -176.2, z: 46.0 },
    exitYaw: -Math.PI * 0.5,
    insideSpawn: { x: 1600, z: 6.4 },
    insideBounds: { minX: 1590.5, maxX: 1609.5, minZ: -7.5, maxZ: 7.5 },
    floorY: -40,
    accentColor: '#f472b6',
  },
  {
    id: 'central_station_concourse',
    name: 'Central Station Grand Concourse',
    subtitle: 'Metro-Rail Ticket Hall · Departures Lounge',
    districtId: 'residential',
    category: 'transit',
    doorStyle: 'sliding_glass',
    doorYaw: Math.PI,
    entryPos: { x: 76.0, z: 121.2 },
    exitPos: { x: 76.0, z: 118.6 },
    exitYaw: Math.PI,
    insideSpawn: { x: 1700, z: 6.4 },
    insideBounds: { minX: 1689.5, maxX: 1710.5, minZ: -7.6, maxZ: 7.6 },
    floorY: -40,
    accentColor: '#f3b444',
  },
  {
    id: 'mkia_terminal',
    name: "Mji Mkuu Int'l Airport · Terminal 1",
    subtitle: 'Check-In Hall · Departures Gate A1 · SafariWings',
    districtId: 'commercial',
    category: 'transit',
    doorStyle: 'sliding_glass',
    doorYaw: 0,
    entryPos: { x: -206.0, z: -170.8 },
    exitPos: { x: -206.0, z: -168.0 },
    exitYaw: 0,
    insideSpawn: { x: 1800, z: 7.4 },
    insideBounds: { minX: 1787.5, maxX: 1812.5, minZ: -8.6, maxZ: 8.6 },
    floorY: -40,
    accentColor: '#38bdf8',
  },
  {
    id: 'savanna_hotel',
    name: 'Savanna Grand Hotel',
    subtitle: 'Atrium Reception & Westgate Guest Suite',
    districtId: 'commercial',
    category: 'hotel',
    doorStyle: 'sliding_glass',
    doorYaw: -Math.PI * 0.5,
    entryPos: { x: -175.6, z: -52.0 },
    exitPos: { x: -178.2, z: -52.0 },
    exitYaw: -Math.PI * 0.5,
    insideSpawn: { x: 1900, z: 6.4 },
    insideBounds: { minX: 1891.0, maxX: 1909.0, minZ: -7.5, maxZ: 7.5 },
    floorY: -40,
    accentColor: '#facc15',
  },
  {
    id: 'prism_mbele_office',
    name: 'Prism Tower · Mbele Executive Suite',
    subtitle: 'Victor Mbele Developments · Upper Hill Skyline',
    districtId: 'upper_hill',
    category: 'office',
    doorStyle: 'sliding_glass',
    doorYaw: 0,
    entryPos: { x: -318.0, z: 297.2 },
    exitPos: { x: -318.0, z: 299.8 },
    exitYaw: 0,
    insideSpawn: { x: 2000, z: 6.8 },
    insideBounds: { minX: 1989.5, maxX: 2010.5, minZ: -8.0, maxZ: 8.0 },
    floorY: -40,
    accentColor: '#22d3ee',
  },
  {
    id: 'national_museum',
    name: 'National Museum of Mji Mkuu',
    subtitle: 'Heritage Rotunda · Rift Fossils & Maritime Wing',
    districtId: 'university_north',
    category: 'museum',
    doorStyle: 'sliding_glass',
    doorYaw: 0,
    entryPos: { x: -56.0, z: -330.2 },
    exitPos: { x: -56.0, z: -327.6 },
    exitYaw: 0,
    insideSpawn: { x: 2100, z: 6.6 },
    insideBounds: { minX: 2089.5, maxX: 2110.5, minZ: -7.8, maxZ: 7.8 },
    floorY: -40,
    accentColor: '#f59e0b',
  },
];

export const EXPRESSWAY_DECK_Y = 8.4;

/**
 * Returns elevated deck / on-ramp height (m) for the Westlands -> Upper Hill Nairobi Expressway
 * if the entity is on the ramp or already cruising at viaduct height; otherwise null (ground road).
 */
export function expresswaySurfaceAt(x: number, z: number, currentY = 0): number | null {
  // Segment 1: Westlands E-W viaduct along z = 104, climbing from x = -438 (y=0) to -378 (y=8.4), deck to -292
  if (Math.abs(z - 104) <= 7.2 && x >= -440 && x <= -285) {
    if (x < -378) {
      const t = Math.max(0, Math.min(1, (x + 438) / 60));
      const rampY = t * EXPRESSWAY_DECK_Y;
      // Only snap up if close to ramp elevation
      if (Math.abs(currentY - rampY) < 2.8 || x < -422) return rampY;
      return null;
    }
    if (currentY > 3.6) return EXPRESSWAY_DECK_Y;
    return null;
  }

  // Segment 2: Upper Hill N-S viaduct along x = -292, z = 104..294 (deck), descending 294..354 (y=8.4 -> 0)
  if (Math.abs(x + 292) <= 7.2 && z >= 97 && z <= 356) {
    if (z > 294) {
      const t = Math.max(0, Math.min(1, (354 - z) / 60));
      const rampY = t * EXPRESSWAY_DECK_Y;
      if (Math.abs(currentY - rampY) < 2.8 || z > 338) return rampY;
      return null;
    }
    if (currentY > 3.6) return EXPRESSWAY_DECK_Y;
    return null;
  }

  // Segment 3: Eastlands Express Flyover along x = +292, climbing z = -148..-96 -> deck -96..92 -> ramp 92..136
  if (Math.abs(x - 292) <= 7.0 && z >= -150 && z <= 138) {
    if (z < -96) {
      const t = Math.max(0, Math.min(1, (z + 148) / 52));
      const rampY = t * EXPRESSWAY_DECK_Y;
      if (Math.abs(currentY - rampY) < 2.8 || z < -134) return rampY;
      return null;
    }
    if (z > 92) {
      const t = Math.max(0, Math.min(1, (136 - z) / 44));
      const rampY = t * EXPRESSWAY_DECK_Y;
      if (Math.abs(currentY - rampY) < 2.8 || z > 122) return rampY;
      return null;
    }
    if (currentY > 3.6) return EXPRESSWAY_DECK_Y;
    return null;
  }

  return null;
}

export function getDistrictIdAt(x: number, z: number): DistrictId {
  // Safe District Boundary Expansions for 30+ navigable streets per district:
  // 1) Kilimani West Annex (south of SkyGate Plaza) & East Annex (south of Enterprise Garage/Yard)
  if (x >= -286 && x < -134 && z >= 84 && z <= 134) return 'residential';
  if (x > 134 && x <= 286 && z >= 74 && z <= 134) return 'residential';

  // Expanded far-ring districts first
  if (z < -286 && x >= -134) return 'university_north';
  if (x < -134 && z < -282) return x < -320 ? 'commercial' : 'suburban';
  if (x < -418 && z >= -282 && z < -124) return 'westlands';
  if (x < -286 && z >= -124 && z <= 124) return 'westlands';
  if (x <= -138 && z > 124) return 'upper_hill';
  if (x > 286 && z >= -286 && z <= 136) return 'eastlands';

  // Existing Milestone 8 districts + Enterprise North Cargo Park (x in 134..286, z in -286..74)
  if (x < -134 && z >= -136 && z < 84) return 'commercial';
  if (x > 134 && z >= -286 && z < 74) return 'industrial';
  if (z < -134 && Math.abs(x) <= 136) return 'suburban';
  if (z > 134 && Math.abs(x) <= 136) return 'coastal';

  // Corner quadrants
  if (Math.abs(x) > 134 || Math.abs(z) > 134) {
    if (x < -134 && z < -134) return 'commercial'; // MKIA Int'l Airport Wing
    if (x > 134 && z > 134) return 'coastal'; // Pwani Harbour Peninsula & Regional Airstrip Wing
    if (x > 134 && z < -134) return z < -286 ? 'university_north' : 'eastlands';
    return z < 0 ? 'suburban' : 'upper_hill';
  }
  if (z > 64) return 'residential';
  return 'cbd';
}

export function getDistrictNameAt(x: number, z: number): string {
  if (x < -134 && z < -134) return 'Airport District · MKIA';
  if (x > 134 && z > 138 && z < 216) return 'Pwani Regional Airstrip';
  const id = getDistrictIdAt(x, z);
  if (id === 'westlands') {
    if (Math.hypot(x + 360, z) < 30) return 'Acacia Roundabout · Westlands';
    if (x < -380 && z < -10) return 'One Africa Plaza · Westlands';
    return 'Westlands Commercial Hub';
  }
  if (id === 'upper_hill') {
    if (x > -284 && z < 226) {
      if (x > -182) return 'Parliament & Civic Quarter';
      return 'Uhuru Park & Cathedral Precinct';
    }
    if (z > 240) return 'Prism & Hospital · Upper Hill';
    return 'Upper Hill Financial Skyline';
  }
  if (id === 'eastlands') {
    if (z > 14) return 'Heritage Railway Museum · Eastlands';
    if (x > 382 && z < -30) return 'Balcony Estates · Eastlands';
    return 'Eastlands Market & Terminus';
  }
  if (id === 'university_north') {
    if (x < 10) return 'National Museum Grounds';
    if (x > 155) return 'Campus Stadium & Parklands';
    return 'Mji Mkuu University Campus';
  }
  if (id === 'commercial') {
    if (x < -196 && z < -4) return 'Kibo Plaza · Westgate';
    if (z > 16) return 'Galleria Row · Westgate';
    return 'Westgate Commercial';
  }
  if (id === 'industrial') {
    if (x > 224 && z < -20) return 'Warehouse Seven · Enterprise';
    if (x > 240) return 'Highland Rail Siding';
    return 'Enterprise Industrial';
  }
  if (id === 'suburban') {
    if (z < -240) return 'Highland Overlook · Karen-Ridge';
    if (x > 12) return 'Botanical Park · Karen-Ridge';
    return 'Karen-Ridge Suburbs';
  }
  if (id === 'coastal') {
    if (z > 228 && x > 22) return 'Old Dhow Pier · Pwani';
    if (z > 218) return 'Coral Beach · Pwani Coast';
    return 'Pwani Coastal Strip';
  }
  if (id === 'residential') return 'Kilimani Residential';
  if (x < -72) return 'Safari Gate · CBD West';
  if (x > 10 && z < -8 && x < 58 && z > -58) return 'Soko Market · CBD';
  if (x < -8 && z < -8 && x > -58 && z > -58) return 'Uhuru Plaza · CBD';
  if (z > 8 && x < -8) return 'Duka Row · Central';
  if (z > 8 && x > 8) return 'Amina’s Corner · Central';
  return 'Central District · Mji Mkuu';
}

/**
 * Returns true if (x, z) lies on an asphalt road surface (elevation y = 0)
 * across the original CBD, Milestone 8 wings, and expanded Nairobi districts.
 */
export function isOnExpandedRoad(x: number, z: number): boolean {
  const inCbd = Math.abs(x) <= 134 && Math.abs(z) <= 134;
  if (inCbd) {
    const onNS = ROAD_COORDS.some((c) => Math.abs(x - c) < ROAD_WIDTH * 0.5);
    const onEW = ROAD_COORDS.some((c) => Math.abs(z - c) < ROAD_WIDTH * 0.5);
    const onRing = Math.abs(Math.abs(x) - 128) < 6 || Math.abs(Math.abs(z) - 128) < 6;
    if (onNS || onEW || onRing) return true;
  }

  // Main arterial E-W Highway (Westlands <-> CBD <-> Eastlands: x -470..+470)
  if (Math.abs(z) < 7.5 && Math.abs(x) <= 472) return true;
  // Main arterial N-S Highway (University North <-> CBD <-> Pwani: z -468..+204)
  if (Math.abs(x) < 7.5 && z >= -468 && z <= 204) return true;

  // Milestone 8 internal district avenues (preserved)
  if (Math.abs(x + 188) < 6.5 && Math.abs(z) <= 122) return true;
  if (Math.abs(x - 188) < 6.5 && Math.abs(z) <= 122) return true;
  if (Math.abs(z + 188) < 6.5 && Math.abs(x) <= 122) return true;
  if (Math.abs(z - 188) < 6.5 && Math.abs(x) <= 126) return true;

  // Westlands roads & Acacia Roundabout (x = -360, z = 0)
  const dRoundabout = Math.hypot(x + 360, z);
  if (dRoundabout >= 11 && dRoundabout <= 27) return true;
  if (Math.abs(x + 360) < 7.0 && z >= -108 && z <= 390) return true; // Westlands -> Upper Hill Spine
  if (Math.abs(x + 422) < 6.2 && z >= -98 && z <= 368) return true; // Far West Avenue
  if (Math.abs(z + 88) < 6.2 && x >= -466 && x <= -286) return true; // Westlands North Blvd
  if (Math.abs(z - 88) < 6.2 && x >= -466 && x <= -286) return true; // Westlands South Blvd

  // Upper Hill & Uhuru Park boulevards
  if (Math.abs(z - 140) < 6.5 && x >= -466 && x <= -134) return true; // Cathedral / Parliament / Times Blvd
  if (Math.abs(z - 236) < 6.5 && x >= -466 && x <= -150) return true; // Upper Hill Mid Blvd
  if (Math.abs(z - 356) < 6.5 && x >= -466 && x <= -266) return true; // Prism / Hospital South Blvd
  if (Math.abs(x + 280) < 6.5 && z >= 100 && z <= 366) return true; // Uhuru Park / Express Parallel Road
  if (Math.abs(x + 144) < 6.2 && z >= 134 && z <= 242) return true; // Parliament East Link

  // Eastlands & Heritage Railway avenues
  if (Math.abs(x - 310) < 6.5 && z >= -240 && z <= 128) return true; // Eastlands Terminus Spine
  if (Math.abs(x - 382) < 6.5 && z >= -240 && z <= 124) return true; // Eastlands Estates Ave
  if (Math.abs(x - 450) < 6.0 && z >= -240 && z <= 124) return true; // Far East Perimeter Rd
  if (Math.abs(z + 106) < 6.2 && x >= 186 && x <= 466) return true; // Eastlands Market North Ave
  if (Math.abs(z - 28) < 6.2 && x >= 278 && x <= 466) return true; // Railway Museum Ave
  if (Math.abs(z - 114) < 6.2 && x >= 278 && x <= 466) return true; // Railway Yard South Ave

  // University North, National Museum & Parklands avenues
  if (Math.abs(z + 306) < 6.5 && x >= -124 && x <= 388) return true; // Museum / University South Blvd
  if (Math.abs(z + 398) < 6.5 && x >= -124 && x <= 388) return true; // Parklands North Blvd
  if (Math.abs(x + 108) < 6.2 && z >= -466 && z <= -186) return true; // Museum West Link
  if (Math.abs(x - 140) < 6.2 && z >= -466 && z <= -186) return true; // Campus East Ave
  if (Math.abs(x - 252) < 6.2 && z >= -466 && z <= -104) return true; // Parklands / Eastlands North Connector

  // Airport connector roads & aviation tarmac/runways (y = 0 datum)
  if (Math.abs(x + 188) < 6.5 && z >= -168 && z <= -90) return true;
  if (Math.abs(z + 188) < 6.5 && x >= -162 && x <= -90) return true;
  if (x >= -414 && x <= -134 && z >= -276 && z <= -140) return true;
  // SE Pwani Regional Airstrip & connector road
  if (Math.abs(z - 188) < 6.5 && x >= 94 && x <= 148) return true;
  if (x >= 138 && x <= 318 && z >= 146 && z <= 206) return true;

  // Sandy beach drop along Pwani Bay only
  if (z > 224 && x >= -160 && x <= 246 && !(x >= 30 && x <= 42)) return true;

  // All new ground-level navigable streets across the 10-district expanded road network
  if (isPointOnStreetNetwork(x, z)) return true;

  return false;
}

export const PLAYER_SPAWN = {
  x: 52,
  y: 0.14,
  z: 104,
  yaw: Math.PI * 0.25, // Facing Malik at Central Grand Station concourse
};
