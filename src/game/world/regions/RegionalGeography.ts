import type { RegionId } from '../../types';

/**
 * Single source of truth for expanded country geography & per-region 2D terrain geometry.
 * Consumed by:
 *   - ExpandedWorldMapCanvas (Country Overview + Region Detail views inside PauseMenu Main Map & World Atlas)
 *   - MiniMap (renders real outer-region roads, water, cliffs, forests & settlements instead of Mji Mkuu)
 * Every local shape mirrors RegionManager.ts coordinates 1:1 so map pins and 3D world agree.
 */

export interface WorldContinentNode {
  id: RegionId;
  /** Normalized country-map position in world-atlas canvas coordinates [0..1000, 0..760] */
  x: number;
  y: number;
  /** Stylized geographic landmass/biome silhouette radius on country map */
  rx: number;
  ry: number;
  biomeFill: string;
  biomeStroke: string;
  elevationLabel: string;
  shortLabel: string;
}

export interface InterRegionalRoute {
  id: string;
  from: RegionId;
  to: RegionId;
  mode: 'road' | 'ferry' | 'air' | 'echo_flashback';
  label: string;
  points: Array<{ x: number; y: number }>;
}

export const WORLD_MAP_WIDTH = 1000;
export const WORLD_MAP_HEIGHT = 760;

/** Outer landmass outline roughly inspired by East Africa (rift west, highlands north, savannah south, Indian Ocean coast east). */
export const CONTINENT_LANDMASS: Array<{ x: number; y: number }> = [
  { x: 140, y: 120 },
  { x: 310, y: 78 },
  { x: 525, y: 72 },
  { x: 690, y: 112 },
  { x: 785, y: 215 },
  { x: 830, y: 345 },
  { x: 822, y: 472 },
  { x: 786, y: 586 },
  { x: 718, y: 662 },
  { x: 540, y: 682 },
  { x: 332, y: 666 },
  { x: 162, y: 632 },
  { x: 112, y: 515 },
  { x: 96, y: 378 },
  { x: 118, y: 235 },
];

export const INDIAN_OCEAN_SHORE_POLY: Array<{ x: number; y: number }> = [
  { x: 830, y: 345 },
  { x: 1000, y: 345 },
  { x: 1000, y: 760 },
  { x: 680, y: 760 },
  { x: 718, y: 662 },
  { x: 786, y: 586 },
  { x: 822, y: 472 },
];

export const RIFT_VALLEY_SPINE: Array<{ x: number; y: number }> = [
  { x: 250, y: 145 },
  { x: 222, y: 250 },
  { x: 212, y: 360 },
  { x: 245, y: 475 },
  { x: 280, y: 590 },
];

export const WORLD_REGION_NODES: Record<RegionId, WorldContinentNode> = {
  northern_frontier: {
    id: 'northern_frontier',
    x: 492,
    y: 128,
    rx: 126,
    ry: 50,
    biomeFill: '#3b302d',
    biomeStroke: '#f87171',
    elevationLabel: 'Flashback Memory · 30 yrs ago',
    shortLabel: 'Northern Frontier',
  },
  mount_nyota: {
    id: 'mount_nyota',
    x: 525,
    y: 246,
    rx: 105,
    ry: 64,
    biomeFill: '#2f4858',
    biomeStroke: '#60a5fa',
    elevationLabel: 'Snow-Capped Alpine · 5,199m',
    shortLabel: 'Mount Nyota',
  },
  great_rift: {
    id: 'great_rift',
    x: 196,
    y: 342,
    rx: 96,
    ry: 78,
    biomeFill: '#6b472d',
    biomeStroke: '#f97316',
    elevationLabel: 'Volcanic Escarpment',
    shortLabel: 'Great Rift',
  },
  nakuru: {
    id: 'nakuru',
    x: 356,
    y: 356,
    rx: 88,
    ry: 62,
    biomeFill: '#455b31',
    biomeStroke: '#f472b6',
    elevationLabel: 'Highland Basin & Lake',
    shortLabel: 'Nakuru',
  },
  mji_mkuu: {
    id: 'mji_mkuu',
    x: 552,
    y: 392,
    rx: 108,
    ry: 74,
    biomeFill: '#2c3442',
    biomeStroke: '#f3b444',
    elevationLabel: 'Capital Metropolis · 10 Districts',
    shortLabel: 'Mji Mkuu',
  },
  ziwa_kubwa: {
    id: 'ziwa_kubwa',
    x: 238,
    y: 548,
    rx: 112,
    ry: 76,
    biomeFill: '#0e4f68',
    biomeStroke: '#06b6d4',
    elevationLabel: 'Great Lake & Islands',
    shortLabel: 'Ziwa Kubwa',
  },
  nyika: {
    id: 'nyika',
    x: 500,
    y: 572,
    rx: 122,
    ry: 72,
    biomeFill: '#7a6331',
    biomeStroke: '#eab308',
    elevationLabel: 'Golden Savannah Reserve',
    shortLabel: 'The Nyika',
  },
  bandari: {
    id: 'bandari',
    x: 758,
    y: 504,
    rx: 92,
    ry: 76,
    biomeFill: '#1e5352',
    biomeStroke: '#14b8a6',
    elevationLabel: 'Swahili Coastal Port',
    shortLabel: 'Bandari',
  },
};

export const INTER_REGIONAL_ROUTES: readonly InterRegionalRoute[] = [
  // Highway Network (Road)
  {
    id: 'rt_mji_nakuru',
    from: 'mji_mkuu',
    to: 'nakuru',
    mode: 'road',
    label: 'Western Highway',
    points: [
      { x: 486, y: 386 },
      { x: 420, y: 372 },
      { x: 356, y: 356 },
    ],
  },
  {
    id: 'rt_nakuru_rift',
    from: 'nakuru',
    to: 'great_rift',
    mode: 'road',
    label: 'Escarpment Road',
    points: [
      { x: 356, y: 356 },
      { x: 278, y: 352 },
      { x: 196, y: 342 },
    ],
  },
  {
    id: 'rt_rift_nyota',
    from: 'great_rift',
    to: 'mount_nyota',
    mode: 'road',
    label: 'Northern Mountain Track',
    points: [
      { x: 196, y: 342 },
      { x: 280, y: 268 },
      { x: 432, y: 252 },
      { x: 525, y: 246 },
    ],
  },
  {
    id: 'rt_mji_nyota',
    from: 'mji_mkuu',
    to: 'mount_nyota',
    mode: 'road',
    label: 'Great North Highway',
    points: [
      { x: 552, y: 392 },
      { x: 540, y: 318 },
      { x: 525, y: 246 },
    ],
  },
  {
    id: 'rt_mji_nyika',
    from: 'mji_mkuu',
    to: 'nyika',
    mode: 'road',
    label: 'Southern Savannah Highway',
    points: [
      { x: 552, y: 392 },
      { x: 524, y: 482 },
      { x: 500, y: 572 },
    ],
  },
  {
    id: 'rt_nyika_ziwa',
    from: 'nyika',
    to: 'ziwa_kubwa',
    mode: 'road',
    label: 'Southwest Reserve Track',
    points: [
      { x: 500, y: 572 },
      { x: 374, y: 576 },
      { x: 238, y: 548 },
    ],
  },
  {
    id: 'rt_mji_bandari',
    from: 'mji_mkuu',
    to: 'bandari',
    mode: 'road',
    label: 'Coastal Highway',
    points: [
      { x: 552, y: 392 },
      { x: 646, y: 434 },
      { x: 758, y: 504 },
    ],
  },
  // Water / Ferry Routes
  {
    id: 'rt_ziwa_bandari_ferry',
    from: 'ziwa_kubwa',
    to: 'bandari',
    mode: 'ferry',
    label: 'Boat & Coastal Ferry Link',
    points: [
      { x: 266, y: 598 },
      { x: 432, y: 658 },
      { x: 650, y: 640 },
      { x: 758, y: 548 },
    ],
  },
  // Regional Air Routes (Act 3+)
  {
    id: 'rt_mji_ziwa_air',
    from: 'mji_mkuu',
    to: 'ziwa_kubwa',
    mode: 'air',
    label: 'MKIA → Lake Airstrip',
    points: [
      { x: 552, y: 392 },
      { x: 396, y: 454 },
      { x: 238, y: 548 },
    ],
  },
  {
    id: 'rt_mji_nyota_air',
    from: 'mji_mkuu',
    to: 'mount_nyota',
    mode: 'air',
    label: 'MKIA → Base Camp Helipad',
    points: [
      { x: 552, y: 392 },
      { x: 615, y: 312 },
      { x: 525, y: 246 },
    ],
  },
  // Echo Flashback Link (Heart of the Mountain → Northern Frontier)
  {
    id: 'rt_nyota_frontier_echo',
    from: 'mount_nyota',
    to: 'northern_frontier',
    mode: 'echo_flashback',
    label: 'Heart Echo Stone Flashback',
    points: [
      { x: 525, y: 246 },
      { x: 508, y: 186 },
      { x: 492, y: 128 },
    ],
  },
];

// ==================== PER-REGION LOCAL 2D GEOMETRY (1:1 WITH RegionManager.ts) ====================

export interface LocalRoadSeg {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  color: string;
  dashedCenter?: boolean;
}

export interface LocalEllipse {
  x: number;
  z: number;
  rx: number;
  rz: number;
  color: string;
  stroke?: string;
  label?: string;
}

export interface LocalRect {
  x: number;
  z: number;
  w: number;
  d: number;
  color: string;
  label?: string;
}

export interface LocalRegionGeography {
  bgColor: string;
  landColor: string;
  landRect?: { x: number; z: number; w: number; d: number };
  roads: LocalRoadSeg[];
  waters: LocalEllipse[];
  forests: LocalEllipse[];
  rects: LocalRect[];
  cliffs: Array<{ x1: number; z1: number; x2: number; z2: number; color: string; width: number }>;
  contours?: LocalEllipse[];
}

export const LOCAL_REGION_GEOGRAPHY: Record<Exclude<RegionId, 'mji_mkuu'>, LocalRegionGeography> = {
  nakuru: {
    bgColor: '#3f5129',
    landColor: '#5c7238',
    roads: [
      { x1: 0, z1: -172, x2: 0, z2: 178, width: 14, color: '#3b3e42', dashedCenter: true },
      { x1: -180, z1: 0, x2: 162, z2: 0, width: 11, color: '#3b3e42', dashedCenter: true },
      { x1: -34, z1: -24, x2: -124, z2: -96, width: 7.5, color: '#78624a' },
    ],
    waters: [
      { x: 112, z: -96, rx: 62, rz: 48, color: '#0d7e92', stroke: '#f472b6', label: 'Lake Nakuru' },
    ],
    forests: [
      { x: -135, z: 75, rx: 40, rz: 36, color: '#3e5a28' },
      { x: -145, z: -130, rx: 32, rz: 28, color: '#3e5a28' },
      { x: 120, z: 85, rx: 48, rz: 44, color: '#42602a' },
    ],
    rects: [
      { x: -34, z: -28, w: 18, d: 14, color: '#cbd5e1', label: 'Wanjiru' },
      { x: 28, z: 22, w: 26, d: 20, color: '#b45309', label: 'Market' },
      { x: 56, z: -48, w: 24, d: 14, color: '#e2e8f0', label: 'Hotel' },
      { x: -78, z: 18, w: 28, d: 18, color: '#94a3b8', label: 'School' },
      { x: -124, z: -96, w: 30, d: 26, color: '#78716c', label: 'Quarry' },
    ],
    cliffs: [],
  },
  great_rift: {
    bgColor: '#5c3c24',
    landColor: '#8d623b',
    roads: [
      { x1: -175, z1: 40, x2: 180, z2: 40, width: 12, color: '#5f432b' },
      { x1: -10, z1: -175, x2: -10, z2: 42, width: 9.5, color: '#5f432b' },
    ],
    waters: [
      { x: -18, z: -64, rx: 28, rz: 18, color: '#0891b2', stroke: '#bae6fd', label: 'Hot Springs' },
    ],
    forests: [
      { x: 138, z: -86, rx: 32, rz: 42, color: '#4f6e2d', label: 'Terraced Farms' },
    ],
    rects: [
      { x: -120, z: -56, w: 28, d: 20, color: '#475569', label: 'Drill Site' },
      { x: 26, z: 86, w: 30, d: 22, color: '#a16207', label: 'Ilmuran' },
      { x: -96, z: 96, w: 24, d: 20, color: '#44403c', label: 'Cave' },
      { x: 88, z: -32, w: 18, d: 14, color: '#d97706', label: 'Overlook' },
    ],
    cliffs: [
      { x1: -182, z1: -182, x2: -182, z2: 182, color: '#4a2a16', width: 18 },
      { x1: -182, z1: -182, x2: 182, z2: -182, color: '#4a2a16', width: 16 },
    ],
  },
  mount_nyota: {
    bgColor: '#2d3b46',
    landColor: '#485b4f',
    roads: [
      { x1: 0, z1: 174, x2: 0, z2: -124, width: 8, color: '#64748b' },
      { x1: 0, z1: 10, x2: 42, z2: 10, width: 6, color: '#64748b' },
      { x1: 0, z1: -44, x2: -72, z2: -44, width: 7, color: '#475569' },
    ],
    waters: [
      { x: -38, z: -102, rx: 18, rz: 14, color: '#38bdf8', stroke: '#e0f2fe', label: 'Glacial Tarn' },
    ],
    forests: [
      { x: -46, z: 62, rx: 60, rz: 44, color: '#1f442c', label: 'Cloud Forest' },
      { x: 56, z: 62, rx: 52, rz: 42, color: '#1f442c' },
    ],
    rects: [
      { x: 0, z: 132, w: 46, d: 20, color: '#ea580c', label: 'Base Camp' },
      { x: 28, z: 140, w: 16, d: 16, color: '#334155', label: 'H' },
      { x: 42, z: 6, w: 16, d: 12, color: '#78716c', label: 'Hermitage' },
      { x: -72, z: -42, w: 32, d: 22, color: '#334155', label: 'Facility' },
      { x: 0, z: -124, w: 28, d: 24, color: '#38bdf8', label: 'Heart' },
    ],
    cliffs: [],
    contours: [
      { x: 0, z: -40, rx: 168, rz: 135, color: 'rgba(148,163,184,0.16)', stroke: 'rgba(203,213,225,0.28)' },
      { x: 0, z: -85, rx: 122, rz: 96, color: 'rgba(203,213,225,0.22)', stroke: 'rgba(226,232,240,0.42)' },
      { x: 0, z: -120, rx: 68, rz: 54, color: 'rgba(241,245,249,0.4)', stroke: 'rgba(248,250,252,0.7)' },
    ],
  },
  nyika: {
    bgColor: '#8d6c31',
    landColor: '#b89143',
    roads: [
      { x1: 0, z1: -205, x2: 0, z2: 205, width: 14, color: '#6b4c30' },
      { x1: -115, z1: -36, x2: 140, z2: -36, width: 9.5, color: '#6b4c30' },
      { x1: 0, z1: 8, x2: -178, z2: 168, width: 9.5, color: '#6b4c30' },
    ],
    waters: [
      { x: 46, z: 24, rx: 18, rz: 12, color: '#0284c7', stroke: '#fde68a', label: 'Water Hole' },
    ],
    forests: [
      { x: -120, z: -115, rx: 38, rz: 28, color: '#697a33' },
      { x: 112, z: 92, rx: 46, rz: 36, color: '#697a33' },
    ],
    rects: [
      { x: -72, z: -46, w: 30, d: 24, color: '#9a3412', label: 'Maasai' },
      { x: 96, z: -32, w: 22, d: 18, color: '#78716c', label: 'Rock Art' },
      { x: 0, z: 122, w: 24, d: 24, color: '#713f12', label: 'Baobab' },
      { x: -138, z: 150, w: 24, d: 16, color: '#475569', label: 'Border' },
      { x: 64, z: 72, w: 20, d: 16, color: '#991b1b', label: 'Poachers' },
    ],
    cliffs: [],
  },
  ziwa_kubwa: {
    bgColor: '#0b4f69',
    landColor: '#0d5e7a',
    roads: [
      { x1: -112, z1: 142, x2: 162, z2: 122, width: 8, color: '#78624a' },
      { x1: 18, z1: 120, x2: 18, z2: 72, width: 9, color: '#714c33' },
    ],
    waters: [
      { x: 0, z: -18, rx: 28, rz: 28, color: '#4d7c43', stroke: '#cbd5e1', label: 'Island of Ancients' },
      { x: 76, z: -76, rx: 32, rz: 28, color: '#0ea5e9', stroke: '#7dd3fc', label: 'Drowned City' },
      { x: 0, z: 152, rx: 146, rz: 66, color: '#5c7c44', stroke: '#d6c18d', label: 'South Shore' },
    ],
    forests: [],
    rects: [
      { x: -112, z: 142, w: 24, d: 18, color: '#475569', label: 'Airstrip' },
      { x: -40, z: 132, w: 32, d: 22, color: '#8d5b3e', label: 'West Village' },
      { x: 62, z: 130, w: 28, d: 20, color: '#8d5b3e', label: 'East Village' },
      { x: 18, z: 112, w: 14, d: 16, color: '#0284c7', label: 'Ferry' },
    ],
    cliffs: [],
  },
  bandari: {
    bgColor: '#085566',
    landColor: '#d2be96',
    landRect: { x: -75, z: 0, w: 250, d: 440 },
    roads: [
      { x1: -172, z1: -18, x2: 60, z2: -18, width: 12, color: '#47474a', dashedCenter: true },
      { x1: -16, z1: -98, x2: -16, z2: 88, width: 10, color: '#47474a' },
      { x1: 12, z1: 92, x2: 64, z2: 92, width: 6, color: '#714c33' },
    ],
    waters: [
      { x: 160, z: 0, rx: 140, rz: 240, color: '#0a6c82', stroke: '#bae6fd', label: 'Indian Ocean' },
    ],
    forests: [
      { x: 24, z: -120, rx: 16, rz: 52, color: '#3b7a2c' },
      { x: 24, z: 112, rx: 16, rz: 48, color: '#3b7a2c' },
    ],
    rects: [
      { x: -46, z: -28, w: 46, d: 34, color: '#e7e0d2', label: 'Old Town' },
      { x: 86, z: -12, w: 58, d: 72, color: '#475569', label: 'Port' },
      { x: -34, z: 26, w: 30, d: 24, color: '#d97706', label: 'Spice Mkt' },
      { x: 54, z: 96, w: 44, d: 32, color: '#0ea5e9', label: 'Floating City' },
      { x: -96, z: -96, w: 32, d: 32, color: '#78716c', label: 'Old Fort' },
    ],
    cliffs: [],
  },
  northern_frontier: {
    bgColor: '#24201e',
    landColor: '#3b3532',
    roads: [
      { x1: 0, z1: 125, x2: 0, z2: -96, width: 7, color: '#524945' },
      { x1: -78, z1: -38, x2: 74, z2: -42, width: 5, color: '#4b433f' },
    ],
    waters: [],
    forests: [],
    rects: [
      { x: 0, z: 12, w: 38, d: 34, color: '#52525b', label: 'Stronghold' },
      { x: -78, z: -38, w: 34, d: 28, color: '#7f1d1d', label: 'Mbele Camp' },
      { x: 74, z: -42, w: 28, d: 24, color: '#71717a', label: 'Mass Grave' },
      { x: 0, z: -96, w: 22, d: 20, color: '#38bdf8', label: 'Testament' },
    ],
    cliffs: [],
  },
};
