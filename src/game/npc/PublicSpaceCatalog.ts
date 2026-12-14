import type { DistrictId, Vec2 } from '../types';
import type { PublicHubCategory } from './AmbientNpcCatalog';

export interface PublicHubDef {
  id: PublicHubCategory;
  name: string;
  districtId: DistrictId;
  center: Vec2;
  radius: number;
  soundProfile:
    | 'cbd'
    | 'market'
    | 'terminal'
    | 'rail'
    | 'airport'
    | 'university'
    | 'stadium'
    | 'mall'
    | 'beach'
    | 'restaurant'
    | 'park'
    | 'civic';
}

export interface BenchSpot {
  id: string;
  hub: PublicHubCategory;
  districtId: DistrictId;
  /** Center of the 3D bench */
  x: number;
  z: number;
  /** Facing direction (radians, +Z is 0) outward from bench backrest */
  yaw: number;
  /** Seat height above surfaceHeightAt(x, z) */
  seatHeight: number;
  /** True if bench geometry already exists in MjiMkuuBuilder (don't duplicate mesh) */
  existingMesh?: boolean;
  /** Two seat offsets along local X (-0.58 and +0.58) */
  capacity: 1 | 2;
}

export interface QueueSpot {
  id: string;
  hub: PublicHubCategory;
  districtId: DistrictId;
  /** Front-of-line position */
  headX: number;
  headZ: number;
  /** Direction queue extends backward from head */
  dirX: number;
  dirZ: number;
  /** Yaw everyone in queue faces (toward counter/door/curb) */
  faceYaw: number;
  spacing: number;
  maxLength: number;
  /** Average seconds before the front person finishes and leaves */
  serviceIntervalSec: number;
}

export interface SocialClusterSpot {
  id: string;
  hub: PublicHubCategory;
  districtId: DistrictId;
  x: number;
  z: number;
  radius: number;
  maxMembers: number;
  kind: 'talk' | 'vendor' | 'venue' | 'cheer';
}

export interface BuildingPortalSpot {
  id: string;
  label: string;
  hub: PublicHubCategory;
  districtId: DistrictId;
  /** Exact doorway threshold where NPC enters/disappears */
  doorX: number;
  doorZ: number;
  /** Sidewalk staging point just outside the door */
  outsideX: number;
  outsideZ: number;
  exitYaw: number;
}

export interface PedestrianRoute {
  id: string;
  hub: PublicHubCategory;
  districtId: DistrictId;
  points: Vec2[];
  /** Indices of segments [i -> i+1] that cross an active asphalt roadway at a zebra crossing */
  crossingSegments?: number[];
}

export interface DistantCrowdAnchor {
  id: string;
  hub: PublicHubCategory;
  districtId: DistrictId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  palette: 'stadium' | 'market' | 'beach' | 'university' | 'cbd' | 'terminal' | 'mall';
  /** If true, mainly populated during Afternoon & Evening event hours */
  eventOnly?: boolean;
}

/**
 * All 12 signature busy public location categories across Mji Mkuu.
 */
export const PUBLIC_HUBS: readonly PublicHubDef[] = [
  { id: 'cbd_streets', name: 'CBD Streets & Uhuru Plaza', districtId: 'cbd', center: { x: -12, z: -14 }, radius: 56, soundProfile: 'cbd' },
  { id: 'shopping_mall', name: 'Westgate Galleria Mall', districtId: 'commercial', center: { x: -220, z: 22 }, radius: 34, soundProfile: 'mall' },
  { id: 'bus_terminal', name: 'Kenyatta Bus & Matatu Stage', districtId: 'cbd', center: { x: -2, z: 22 }, radius: 38, soundProfile: 'terminal' },
  { id: 'railway_station', name: 'Highland Rail Station', districtId: 'industrial', center: { x: 248, z: -6 }, radius: 34, soundProfile: 'rail' },
  { id: 'airport', name: 'Mji Mkuu SkyGate Terminal', districtId: 'commercial', center: { x: -234, z: 68 }, radius: 30, soundProfile: 'airport' },
  { id: 'university', name: 'Mji Mkuu University Quad', districtId: 'suburban', center: { x: 72, z: -228 }, radius: 34, soundProfile: 'university' },
  { id: 'stadium', name: 'Uhuru Community Stadium', districtId: 'residential', center: { x: -32, z: 109 }, radius: 34, soundProfile: 'stadium' },
  { id: 'market', name: 'Soko Open-Air Market', districtId: 'cbd', center: { x: 34, z: -28 }, radius: 28, soundProfile: 'market' },
  { id: 'beach', name: 'Pwani Beach & Old Dhow Pier', districtId: 'coastal', center: { x: 6, z: 222 }, radius: 68, soundProfile: 'beach' },
  { id: 'restaurants', name: 'Dining Corners & Spice Café', districtId: 'cbd', center: { x: 20, z: 20 }, radius: 22, soundProfile: 'restaurant' },
  { id: 'parks', name: 'Karen-Ridge Botanical Park', districtId: 'suburban', center: { x: 38, z: -214 }, radius: 40, soundProfile: 'park' },
  { id: 'government_business', name: 'Westgate Civic & Kibo Plaza', districtId: 'commercial', center: { x: -182, z: -26 }, radius: 42, soundProfile: 'civic' },
  // Expanded Nairobi Districts
  { id: 'government_business', name: 'Westlands Acacia & One Africa', districtId: 'westlands', center: { x: -360, z: 0 }, radius: 58, soundProfile: 'cbd' },
  { id: 'parks', name: 'Uhuru Park Lake & Ferris Plaza', districtId: 'upper_hill', center: { x: -206, z: 184 }, radius: 52, soundProfile: 'park' },
  { id: 'government_business', name: 'Upper Hill Financial Mile', districtId: 'upper_hill', center: { x: -346, z: 224 }, radius: 64, soundProfile: 'civic' },
  { id: 'railway_station', name: 'Heritage Railway Museum & Eastlands', districtId: 'eastlands', center: { x: 344, z: 68 }, radius: 48, soundProfile: 'rail' },
  { id: 'market', name: 'Eastlands Open-Air Market', districtId: 'eastlands', center: { x: 344, z: -48 }, radius: 40, soundProfile: 'market' },
  { id: 'university', name: 'National Museum & University Quad', districtId: 'university_north', center: { x: 48, z: -356 }, radius: 64, soundProfile: 'university' },
  { id: 'stadium', name: 'University Sports Complex', districtId: 'university_north', center: { x: 196, z: -356 }, radius: 42, soundProfile: 'stadium' },
];

/**
 * Extra spatial audio zones so sub-hubs (like Pwani Spice Café, Benga Terrace,
 * Harambee House, Highland Overlook, and Central Taxi Rank) also emit authentic soundscapes.
 */
export const EXTRA_SOUND_ZONES: ReadonlyArray<{
  x: number;
  z: number;
  radius: number;
  soundProfile: PublicHubDef['soundProfile'];
  hub: PublicHubCategory;
}> = [
  { x: -38, z: 204, radius: 22, soundProfile: 'restaurant', hub: 'restaurants' },
  { x: -162, z: 34, radius: 22, soundProfile: 'restaurant', hub: 'restaurants' },
  { x: -18, z: 48, radius: 22, soundProfile: 'terminal', hub: 'bus_terminal' },
  { x: 11, z: -16, radius: 18, soundProfile: 'terminal', hub: 'bus_terminal' },
  { x: -32, z: -78, radius: 24, soundProfile: 'civic', hub: 'government_business' },
  { x: 0, z: -258, radius: 26, soundProfile: 'park', hub: 'parks' },
  // Milestone 10: MKIA International Airport & Metro-Rail Stations
  { x: -206, z: -182, radius: 52, soundProfile: 'airport', hub: 'airport' },
  { x: 210, z: 164, radius: 34, soundProfile: 'airport', hub: 'beach' },
  { x: -196, z: -146, radius: 24, soundProfile: 'rail', hub: 'airport' },
  { x: 64, z: 128, radius: 28, soundProfile: 'rail', hub: 'stadium' },
  { x: 56, z: -148, radius: 22, soundProfile: 'rail', hub: 'parks' },
  { x: 148, z: 54, radius: 22, soundProfile: 'rail', hub: 'railway_station' },
  { x: -58, z: 148, radius: 22, soundProfile: 'rail', hub: 'beach' },
  { x: -148, z: -56, radius: 22, soundProfile: 'rail', hub: 'government_business' },
  // Expanded Nairobi Districts
  { x: -360, z: 76, radius: 28, soundProfile: 'terminal', hub: 'bus_terminal' },
  { x: -322, z: 54, radius: 24, soundProfile: 'market', hub: 'market' },
  { x: -158, z: 150, radius: 24, soundProfile: 'civic', hub: 'government_business' },
  { x: 334, z: -22, radius: 24, soundProfile: 'terminal', hub: 'bus_terminal' },
  { x: -56, z: -346, radius: 28, soundProfile: 'park', hub: 'parks' },
];

/**
 * 31 seating benches across all 6 districts & 12 hubs.
 * Existing 4 Uhuru Plaza benches are flagged `existingMesh: true` so geometry is never duplicated;
 * the remaining 27 are rendered in just 2 InstancedMesh draw calls via PublicSpacePropsBuilder.
 */
export const PUBLIC_BENCHES: readonly BenchSpot[] = [
  // Existing Uhuru Plaza benches (exact coords from MjiMkuuBuilder.ts lines 568-573)
  { id: 'b_uhuru_1', hub: 'cbd_streets', districtId: 'cbd', x: -14, z: -22, yaw: 0, seatHeight: 0.48, existingMesh: true, capacity: 2 },
  { id: 'b_uhuru_2', hub: 'cbd_streets', districtId: 'cbd', x: -14, z: -30, yaw: 0, seatHeight: 0.48, existingMesh: true, capacity: 2 },
  { id: 'b_uhuru_3', hub: 'cbd_streets', districtId: 'cbd', x: -24, z: -16, yaw: Math.PI / 2, seatHeight: 0.48, existingMesh: true, capacity: 2 },
  { id: 'b_uhuru_4', hub: 'cbd_streets', districtId: 'cbd', x: -34, z: -14, yaw: Math.PI / 2, seatHeight: 0.48, existingMesh: true, capacity: 2 },
  // CBD boulevard & bus stop
  { id: 'b_cbd_bus', hub: 'bus_terminal', districtId: 'cbd', x: 11.4, z: -19.5, yaw: -Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_cbd_taxi', hub: 'bus_terminal', districtId: 'cbd', x: -12, z: 46, yaw: -Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_cbd_soko', hub: 'market', districtId: 'cbd', x: 14, z: -32, yaw: Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_cbd_amina_1', hub: 'restaurants', districtId: 'cbd', x: 14.5, z: 14, yaw: Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_cbd_amina_2', hub: 'restaurants', districtId: 'cbd', x: 14.5, z: 26, yaw: Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_cbd_harambee', hub: 'government_business', districtId: 'cbd', x: -24, z: -76, yaw: 0, seatHeight: 0.46, capacity: 2 },
  // Kilimani / Stadium plaza
  { id: 'b_stad_1', hub: 'stadium', districtId: 'residential', x: -42, z: 105, yaw: Math.PI, seatHeight: 0.46, capacity: 2 },
  { id: 'b_stad_2', hub: 'stadium', districtId: 'residential', x: -22, z: 105, yaw: Math.PI, seatHeight: 0.46, capacity: 2 },
  { id: 'b_kili_1', hub: 'cbd_streets', districtId: 'residential', x: 16, z: 82, yaw: Math.PI, seatHeight: 0.46, capacity: 2 },
  // Westgate Commercial — Mall, Kibo/Civic, SkyGate Airport Terminal
  { id: 'b_mall_1', hub: 'shopping_mall', districtId: 'commercial', x: -230, z: 23, yaw: Math.PI, seatHeight: 0.46, capacity: 2 },
  { id: 'b_mall_2', hub: 'shopping_mall', districtId: 'commercial', x: -214, z: 23, yaw: Math.PI, seatHeight: 0.46, capacity: 2 },
  { id: 'b_mall_3', hub: 'shopping_mall', districtId: 'commercial', x: -202, z: 32, yaw: Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_kibo_1', hub: 'government_business', districtId: 'commercial', x: -200, z: -18, yaw: Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_civic_1', hub: 'government_business', districtId: 'commercial', x: -172, z: -18, yaw: -Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_benga_1', hub: 'restaurants', districtId: 'commercial', x: -162, z: 28, yaw: Math.PI, seatHeight: 0.46, capacity: 2 },
  { id: 'b_air_1', hub: 'airport', districtId: 'commercial', x: -222, z: 68, yaw: Math.PI, seatHeight: 0.46, capacity: 2 },
  { id: 'b_air_2', hub: 'airport', districtId: 'commercial', x: -234, z: 68, yaw: Math.PI, seatHeight: 0.46, capacity: 2 },
  // Enterprise Industrial — Highland Rail Station Platform
  { id: 'b_rail_1', hub: 'railway_station', districtId: 'industrial', x: 251.5, z: -20, yaw: Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_rail_2', hub: 'railway_station', districtId: 'industrial', x: 251.5, z: -8, yaw: Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_rail_3', hub: 'railway_station', districtId: 'industrial', x: 251.5, z: 14, yaw: Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  // Karen-Ridge Suburbs — Botanical Park, Overlook & University Quad
  { id: 'b_park_1', hub: 'parks', districtId: 'suburban', x: 30, z: -212, yaw: Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_park_2', hub: 'parks', districtId: 'suburban', x: 46, z: -220, yaw: 0, seatHeight: 0.46, capacity: 2 },
  { id: 'b_over_1', hub: 'parks', districtId: 'suburban', x: -12, z: -265, yaw: Math.PI, seatHeight: 0.46, capacity: 2 },
  { id: 'b_uni_1', hub: 'university', districtId: 'suburban', x: 64, z: -228, yaw: Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_uni_2', hub: 'university', districtId: 'suburban', x: 76, z: -218, yaw: 0, seatHeight: 0.46, capacity: 2 },
  // Pwani Coastal Strip — Oceanfront Promenade & Spice Café
  { id: 'b_beach_1', hub: 'beach', districtId: 'coastal', x: -14, z: 218, yaw: 0, seatHeight: 0.46, capacity: 2 },
  { id: 'b_beach_2', hub: 'beach', districtId: 'coastal', x: 14, z: 218, yaw: 0, seatHeight: 0.46, capacity: 2 },
  { id: 'b_cafe_1', hub: 'restaurants', districtId: 'coastal', x: -30, z: 201, yaw: Math.PI, seatHeight: 0.46, capacity: 2 },
  // Milestone 10: MKIA Airport drop-off curb & Metro-Rail station waiting seats (meshes built by Airport/Railway systems)
  { id: 'b_mkia_curb_1', hub: 'airport', districtId: 'commercial', x: -214, z: -169, yaw: 0, seatHeight: 0.46, existingMesh: true, capacity: 2 },
  { id: 'b_mkia_curb_2', hub: 'airport', districtId: 'commercial', x: -198, z: -169, yaw: 0, seatHeight: 0.46, existingMesh: true, capacity: 2 },
  { id: 'b_stn_central', hub: 'stadium', districtId: 'residential', x: 61, z: 123, yaw: Math.PI, seatHeight: 0.46, existingMesh: true, capacity: 2 },
  { id: 'b_stn_airport', hub: 'airport', districtId: 'commercial', x: -199, z: -149, yaw: 0, seatHeight: 0.46, existingMesh: true, capacity: 2 },
  // Westlands, Upper Hill, Eastlands, University North benches
  { id: 'b_wl_one_africa', hub: 'government_business', districtId: 'westlands', x: -396, z: -26, yaw: Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_wl_artisan', hub: 'government_business', districtId: 'westlands', x: -342, z: 38, yaw: 0, seatHeight: 0.46, capacity: 2 },
  { id: 'b_uh_uhuru_1', hub: 'parks', districtId: 'upper_hill', x: -242, z: 168, yaw: Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_uh_uhuru_2', hub: 'parks', districtId: 'upper_hill', x: -168, z: 194, yaw: -Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_uh_towers', hub: 'government_business', districtId: 'upper_hill', x: -344, z: 194, yaw: Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_uh_prism', hub: 'government_business', districtId: 'upper_hill', x: -344, z: 284, yaw: -Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_el_rail_mus', hub: 'railway_station', districtId: 'eastlands', x: 326, z: 54, yaw: 0, seatHeight: 0.46, capacity: 2 },
  { id: 'b_el_market', hub: 'market', districtId: 'eastlands', x: 324, z: -42, yaw: 0, seatHeight: 0.46, capacity: 2 },
  { id: 'b_un_museum', hub: 'university', districtId: 'university_north', x: -64, z: -326, yaw: 0, seatHeight: 0.46, capacity: 2 },
  { id: 'b_un_quad_1', hub: 'university', districtId: 'university_north', x: 68, z: -352, yaw: Math.PI / 2, seatHeight: 0.46, capacity: 2 },
  { id: 'b_un_quad_2', hub: 'university', districtId: 'university_north', x: 84, z: -352, yaw: -Math.PI / 2, seatHeight: 0.46, capacity: 2 },
];

/**
 * 13 ordered single-file public queues (front agent is served periodically and steps away,
 * remaining agents smoothly shuffle forward).
 */
export const PUBLIC_QUEUES: readonly QueueSpot[] = [
  { id: 'q_bus_kenyatta', hub: 'bus_terminal', districtId: 'cbd', headX: 9.8, headZ: -12.5, dirX: 0, dirZ: -1, faceYaw: -Math.PI / 2, spacing: 1.25, maxLength: 5, serviceIntervalSec: 11 },
  { id: 'q_taxi_rank', hub: 'bus_terminal', districtId: 'cbd', headX: -15.5, headZ: 44, dirX: 0, dirZ: 1, faceYaw: -Math.PI / 2, spacing: 1.3, maxLength: 4, serviceIntervalSec: 14 },
  { id: 'q_amina_lunch', hub: 'restaurants', districtId: 'cbd', headX: 16.5, headZ: 22.4, dirX: 0, dirZ: 1, faceYaw: Math.PI / 2, spacing: 1.2, maxLength: 4, serviceIntervalSec: 12 },
  { id: 'q_soko_north', hub: 'market', districtId: 'cbd', headX: 28, headZ: -20, dirX: -1, dirZ: 0, faceYaw: 0, spacing: 1.2, maxLength: 4, serviceIntervalSec: 10 },
  { id: 'q_duka_mcash', hub: 'cbd_streets', districtId: 'cbd', headX: -17.5, headZ: 29, dirX: 0, dirZ: 1, faceYaw: -Math.PI / 2, spacing: 1.2, maxLength: 4, serviceIntervalSec: 13 },
  { id: 'q_mall_entry', hub: 'shopping_mall', districtId: 'commercial', headX: -222, headZ: 27.5, dirX: 1, dirZ: 0, faceYaw: 0, spacing: 1.25, maxLength: 5, serviceIntervalSec: 10 },
  { id: 'q_civic_desk', hub: 'government_business', districtId: 'commercial', headX: -150, headZ: -24, dirX: 0, dirZ: -1, faceYaw: -Math.PI / 2, spacing: 1.25, maxLength: 4, serviceIntervalSec: 15 },
  { id: 'q_airport_checkin', hub: 'airport', districtId: 'commercial', headX: -238, headZ: 71.5, dirX: 1, dirZ: 0, faceYaw: 0, spacing: 1.35, maxLength: 5, serviceIntervalSec: 12 },
  { id: 'q_rail_platform', hub: 'railway_station', districtId: 'industrial', headX: 254.5, headZ: -18, dirX: 0, dirZ: 1, faceYaw: Math.PI / 2, spacing: 1.35, maxLength: 6, serviceIntervalSec: 14 },
  { id: 'q_stad_gate', hub: 'stadium', districtId: 'residential', headX: -32, headZ: 106, dirX: -1, dirZ: 0, faceYaw: 0, spacing: 1.2, maxLength: 6, serviceIntervalSec: 9 },
  { id: 'q_uni_hall', hub: 'university', districtId: 'suburban', headX: 74, headZ: -232, dirX: -1, dirZ: 0, faceYaw: Math.PI, spacing: 1.25, maxLength: 4, serviceIntervalSec: 13 },
  { id: 'q_pwani_cafe', hub: 'restaurants', districtId: 'coastal', headX: -35, headZ: 199.5, dirX: 1, dirZ: 0, faceYaw: 0, spacing: 1.2, maxLength: 4, serviceIntervalSec: 12 },
  { id: 'q_pier_ferry', hub: 'beach', districtId: 'coastal', headX: 34, headZ: 224, dirX: -1, dirZ: 0, faceYaw: 0, spacing: 1.3, maxLength: 4, serviceIntervalSec: 15 },
  // Milestone 10: MKIA International Airport & Metro-Rail Ticket Queues
  { id: 'q_mkia_checkin', hub: 'airport', districtId: 'commercial', headX: -208, headZ: -170, dirX: -1, dirZ: 0, faceYaw: Math.PI, spacing: 1.3, maxLength: 5, serviceIntervalSec: 11 },
  { id: 'q_mkia_shuttle', hub: 'airport', districtId: 'commercial', headX: -194, headZ: -167, dirX: 1, dirZ: 0, faceYaw: 0, spacing: 1.35, maxLength: 4, serviceIntervalSec: 13 },
  { id: 'q_mkia_gate_a1', hub: 'airport', districtId: 'commercial', headX: -222, headZ: -194, dirX: -1, dirZ: 0, faceYaw: Math.PI, spacing: 1.3, maxLength: 4, serviceIntervalSec: 14 },
  { id: 'q_stn_central', hub: 'stadium', districtId: 'residential', headX: 66, headZ: 122, dirX: 1, dirZ: 0, faceYaw: 0, spacing: 1.25, maxLength: 5, serviceIntervalSec: 12 },
  // Expanded Nairobi queues
  { id: 'q_wl_stage', hub: 'government_business', districtId: 'westlands', headX: -348, headZ: 74, dirX: 0, dirZ: -1, faceYaw: -Math.PI / 2, spacing: 1.25, maxLength: 4, serviceIntervalSec: 11 },
  { id: 'q_uh_ferris', hub: 'parks', districtId: 'upper_hill', headX: -182, headZ: 184, dirX: 0, dirZ: 1, faceYaw: Math.PI / 2, spacing: 1.25, maxLength: 5, serviceIntervalSec: 12 },
  { id: 'q_el_stage', hub: 'market', districtId: 'eastlands', headX: 324, headZ: -22, dirX: 0, dirZ: -1, faceYaw: -Math.PI / 2, spacing: 1.25, maxLength: 4, serviceIntervalSec: 11 },
  { id: 'q_el_market_stall', hub: 'market', districtId: 'eastlands', headX: 336, headZ: -33, dirX: -1, dirZ: 0, faceYaw: 0, spacing: 1.2, maxLength: 4, serviceIntervalSec: 10 },
  { id: 'q_pwani_arcade', hub: 'beach', districtId: 'coastal', headX: -6, headZ: 205, dirX: -1, dirZ: 0, faceYaw: Math.PI, spacing: 1.2, maxLength: 4, serviceIntervalSec: 11 },
  { id: 'q_el_rail_mus', hub: 'railway_station', districtId: 'eastlands', headX: 332, headZ: 52, dirX: 1, dirZ: 0, faceYaw: 0, spacing: 1.3, maxLength: 4, serviceIntervalSec: 14 },
  { id: 'q_un_museum', hub: 'university', districtId: 'university_north', headX: -48, headZ: -330, dirX: 1, dirZ: 0, faceYaw: Math.PI, spacing: 1.25, maxLength: 4, serviceIntervalSec: 13 },
];

/**
 * Small-group conversation circles, vendor serving points, patio dining spots, and stadium fan clusters.
 */
export const SOCIAL_CLUSTERS: readonly SocialClusterSpot[] = [
  // CBD & Uhuru Plaza
  { id: 'sc_uhuru_1', hub: 'cbd_streets', districtId: 'cbd', x: -16, z: -12, radius: 1.5, maxMembers: 4, kind: 'talk' },
  { id: 'sc_uhuru_2', hub: 'cbd_streets', districtId: 'cbd', x: -28, z: -20, radius: 1.6, maxMembers: 4, kind: 'talk' },
  { id: 'sc_cbd_vendor_1', hub: 'cbd_streets', districtId: 'cbd', x: -10.5, z: -40, radius: 1.3, maxMembers: 3, kind: 'vendor' },
  { id: 'sc_cbd_vendor_2', hub: 'cbd_streets', districtId: 'cbd', x: 10.5, z: 36, radius: 1.3, maxMembers: 3, kind: 'vendor' },
  { id: 'sc_harambee', hub: 'government_business', districtId: 'cbd', x: -32, z: -78, radius: 1.8, maxMembers: 4, kind: 'talk' },
  // Soko Open-Air Market
  { id: 'sc_soko_1', hub: 'market', districtId: 'cbd', x: 24, z: -25, radius: 1.5, maxMembers: 4, kind: 'vendor' },
  { id: 'sc_soko_2', hub: 'market', districtId: 'cbd', x: 38, z: -24, radius: 1.6, maxMembers: 4, kind: 'vendor' },
  { id: 'sc_soko_3', hub: 'market', districtId: 'cbd', x: 32, z: -34, radius: 1.5, maxMembers: 4, kind: 'vendor' },
  { id: 'sc_soko_4', hub: 'market', districtId: 'cbd', x: 46, z: -30, radius: 1.4, maxMembers: 3, kind: 'talk' },
  // Bus & Matatu Terminal
  { id: 'sc_bus_1', hub: 'bus_terminal', districtId: 'cbd', x: 14, z: -14, radius: 1.6, maxMembers: 4, kind: 'talk' },
  { id: 'sc_taxi_1', hub: 'bus_terminal', districtId: 'cbd', x: -23, z: 48, radius: 1.7, maxMembers: 4, kind: 'talk' },
  // Restaurants
  { id: 'sc_amina_1', hub: 'restaurants', districtId: 'cbd', x: 14.5, z: 18, radius: 1.5, maxMembers: 4, kind: 'venue' },
  { id: 'sc_benga_1', hub: 'restaurants', districtId: 'commercial', x: -162, z: 32, radius: 1.8, maxMembers: 4, kind: 'venue' },
  { id: 'sc_pwani_cafe', hub: 'restaurants', districtId: 'coastal', x: -44, z: 199, radius: 1.6, maxMembers: 4, kind: 'venue' },
  // Stadium Fan Plaza
  { id: 'sc_stad_1', hub: 'stadium', districtId: 'residential', x: -38, z: 103, radius: 2.0, maxMembers: 5, kind: 'cheer' },
  { id: 'sc_stad_2', hub: 'stadium', districtId: 'residential', x: -24, z: 103, radius: 2.0, maxMembers: 5, kind: 'cheer' },
  { id: 'sc_stad_vendor', hub: 'stadium', districtId: 'residential', x: -49, z: 107, radius: 1.4, maxMembers: 3, kind: 'vendor' },
  // Shopping Mall
  { id: 'sc_mall_1', hub: 'shopping_mall', districtId: 'commercial', x: -226, z: 19, radius: 1.8, maxMembers: 4, kind: 'talk' },
  { id: 'sc_mall_2', hub: 'shopping_mall', districtId: 'commercial', x: -210, z: 19, radius: 1.7, maxMembers: 4, kind: 'venue' },
  { id: 'sc_mall_sec', hub: 'shopping_mall', districtId: 'commercial', x: -234, z: 27, radius: 1.2, maxMembers: 2, kind: 'venue' },
  // Government & Business (Westgate)
  { id: 'sc_kibo_1', hub: 'government_business', districtId: 'commercial', x: -199, z: -34, radius: 1.8, maxMembers: 4, kind: 'talk' },
  { id: 'sc_hotel_1', hub: 'government_business', districtId: 'commercial', x: -178, z: -50, radius: 1.7, maxMembers: 4, kind: 'venue' },
  { id: 'sc_civic_1', hub: 'government_business', districtId: 'commercial', x: -148, z: -18, radius: 1.6, maxMembers: 3, kind: 'talk' },
  // Airport Terminal
  { id: 'sc_air_1', hub: 'airport', districtId: 'commercial', x: -226, z: 62, radius: 1.8, maxMembers: 4, kind: 'talk' },
  { id: 'sc_air_2', hub: 'airport', districtId: 'commercial', x: -246, z: 66, radius: 1.7, maxMembers: 4, kind: 'venue' },
  // Railway Station
  { id: 'sc_rail_1', hub: 'railway_station', districtId: 'industrial', x: 245, z: -14, radius: 1.8, maxMembers: 4, kind: 'talk' },
  { id: 'sc_rail_2', hub: 'railway_station', districtId: 'industrial', x: 245, z: 16, radius: 1.7, maxMembers: 4, kind: 'vendor' },
  // University Quad
  { id: 'sc_uni_1', hub: 'university', districtId: 'suburban', x: 66, z: -222, radius: 1.9, maxMembers: 5, kind: 'talk' },
  { id: 'sc_uni_2', hub: 'university', districtId: 'suburban', x: 78, z: -226, radius: 1.8, maxMembers: 4, kind: 'talk' },
  // Parks & Overlook
  { id: 'sc_park_1', hub: 'parks', districtId: 'suburban', x: 36, z: -206, radius: 1.9, maxMembers: 4, kind: 'talk' },
  { id: 'sc_overlook_1', hub: 'parks', districtId: 'suburban', x: 4, z: -264, radius: 1.8, maxMembers: 4, kind: 'talk' },
  // Pwani Beach & Pier
  { id: 'sc_beach_1', hub: 'beach', districtId: 'coastal', x: -8, z: 229, radius: 2.1, maxMembers: 4, kind: 'talk' },
  { id: 'sc_beach_2', hub: 'beach', districtId: 'coastal', x: 16, z: 229, radius: 2.0, maxMembers: 4, kind: 'talk' },
  { id: 'sc_beach_vendor', hub: 'beach', districtId: 'coastal', x: 2, z: 217, radius: 1.5, maxMembers: 3, kind: 'vendor' },
  { id: 'sc_pier_1', hub: 'beach', districtId: 'coastal', x: 36, z: 247, radius: 1.5, maxMembers: 3, kind: 'talk' },
  // Milestone 10: MKIA Airport Passengers, Ground Crew & Metro-Rail Station Waiters
  { id: 'sc_mkia_departures', hub: 'airport', districtId: 'commercial', x: -216, z: -168, radius: 2.0, maxMembers: 4, kind: 'talk' },
  { id: 'sc_mkia_arrivals', hub: 'airport', districtId: 'commercial', x: -196, z: -168, radius: 2.0, maxMembers: 4, kind: 'venue' },
  { id: 'sc_mkia_ground_a1', hub: 'airport', districtId: 'commercial', x: -234, z: -206, radius: 1.6, maxMembers: 3, kind: 'venue' },
  { id: 'sc_mkia_ground_a2', hub: 'airport', districtId: 'commercial', x: -176, z: -206, radius: 1.6, maxMembers: 3, kind: 'venue' },
  { id: 'sc_stn_airport', hub: 'airport', districtId: 'commercial', x: -196, z: -148, radius: 2.0, maxMembers: 4, kind: 'talk' },
  { id: 'sc_stn_karen', hub: 'parks', districtId: 'suburban', x: 56, z: -151, radius: 1.8, maxMembers: 4, kind: 'talk' },
  { id: 'sc_stn_enterprise', hub: 'railway_station', districtId: 'industrial', x: 151, z: 54, radius: 1.8, maxMembers: 4, kind: 'talk' },
  { id: 'sc_stn_central', hub: 'stadium', districtId: 'residential', x: 64, z: 120, radius: 2.2, maxMembers: 5, kind: 'talk' },
  { id: 'sc_stn_pwani', hub: 'beach', districtId: 'coastal', x: -58, z: 151, radius: 1.8, maxMembers: 4, kind: 'talk' },
  { id: 'sc_stn_westgate', hub: 'government_business', districtId: 'commercial', x: -151, z: -56, radius: 1.8, maxMembers: 4, kind: 'talk' },
  // Expanded Nairobi social clusters
  { id: 'sc_wl_oneafrica', hub: 'government_business', districtId: 'westlands', x: -386, z: -26, radius: 1.8, maxMembers: 4, kind: 'talk' },
  { id: 'sc_wl_artisan', hub: 'government_business', districtId: 'westlands', x: -322, z: 36, radius: 1.6, maxMembers: 4, kind: 'vendor' },
  { id: 'sc_uh_park', hub: 'parks', districtId: 'upper_hill', x: -172, z: 186, radius: 1.8, maxMembers: 4, kind: 'talk' },
  { id: 'sc_uh_cathedral', hub: 'government_business', districtId: 'upper_hill', x: -258, z: 166, radius: 1.8, maxMembers: 4, kind: 'talk' },
  { id: 'sc_uh_prism', hub: 'government_business', districtId: 'upper_hill', x: -346, z: 276, radius: 1.8, maxMembers: 4, kind: 'talk' },
  { id: 'sc_el_market', hub: 'market', districtId: 'eastlands', x: 344, z: -42, radius: 1.8, maxMembers: 4, kind: 'vendor' },
  { id: 'sc_el_stage_talk', hub: 'market', districtId: 'eastlands', x: 317, z: -26, radius: 1.6, maxMembers: 4, kind: 'talk' },
  { id: 'sc_el_arcade_vendor', hub: 'market', districtId: 'eastlands', x: 331, z: -31, radius: 1.6, maxMembers: 4, kind: 'vendor' },
  { id: 'sc_pwani_arcade_1', hub: 'beach', districtId: 'coastal', x: -15, z: 207, radius: 1.7, maxMembers: 4, kind: 'vendor' },
  { id: 'sc_pwani_arcade_2', hub: 'beach', districtId: 'coastal', x: 8, z: 205, radius: 1.7, maxMembers: 4, kind: 'talk' },
  { id: 'sc_kili_front_1', hub: 'stadium', districtId: 'residential', x: -37, z: 75, radius: 1.6, maxMembers: 4, kind: 'talk' },
  { id: 'sc_el_rail_mus', hub: 'railway_station', districtId: 'eastlands', x: 324, z: 68, radius: 1.8, maxMembers: 4, kind: 'talk' },
  { id: 'sc_un_museum', hub: 'university', districtId: 'university_north', x: -56, z: -322, radius: 1.9, maxMembers: 4, kind: 'talk' },
  { id: 'sc_un_quad', hub: 'university', districtId: 'university_north', x: 76, z: -344, radius: 2.0, maxMembers: 5, kind: 'talk' },
  { id: 'sc_un_stadium', hub: 'stadium', districtId: 'university_north', x: 196, z: -332, radius: 2.0, maxMembers: 5, kind: 'cheer' },
];

/**
 * Selected public building doorways that NPCs visibly walk into, spend time indoors, and emerge from.
 */
export const BUILDING_PORTALS: readonly BuildingPortalSpot[] = [
  { id: 'p_brians_duka', label: "Brian's Duka", hub: 'cbd_streets', districtId: 'cbd', doorX: -18.5, doorZ: 18, outsideX: -15.2, outsideZ: 18, exitYaw: Math.PI / 2 },
  { id: 'p_aminas_kitchen', label: "Amina's Kitchen", hub: 'restaurants', districtId: 'cbd', doorX: 18.2, doorZ: 20, outsideX: 14.8, outsideZ: 20, exitYaw: -Math.PI / 2 },
  { id: 'p_savanna_bank', label: 'Savanna Bank', hub: 'cbd_streets', districtId: 'cbd', doorX: 24, doorZ: -37.2, outsideX: 24, outsideZ: -34.2, exitYaw: 0 },
  { id: 'p_harambee', label: 'Harambee House', hub: 'government_business', districtId: 'cbd', doorX: -32, doorZ: -83.6, outsideX: -32, outsideZ: -80, exitYaw: 0 },
  { id: 'p_kibo_tower', label: 'Kibo Holdings Lobby', hub: 'government_business', districtId: 'commercial', doorX: -206.4, doorZ: -28, outsideX: -201, outsideZ: -28, exitYaw: Math.PI / 2 },
  { id: 'p_savanna_hotel', label: 'Savanna Grand Hotel', hub: 'government_business', districtId: 'commercial', doorX: -174.4, doorZ: -52, outsideX: -178.5, outsideZ: -52, exitYaw: -Math.PI / 2 },
  { id: 'p_civic_annex', label: 'Westgate Civic Annex', hub: 'government_business', districtId: 'commercial', doorX: -151.6, doorZ: -22, outsideX: -148.5, outsideZ: -22, exitYaw: Math.PI / 2 },
  { id: 'p_galleria_mall', label: 'Westgate Galleria Mall', hub: 'shopping_mall', districtId: 'commercial', doorX: -224, doorZ: 29.6, outsideX: -224, outsideZ: 25.5, exitYaw: Math.PI },
  { id: 'p_benga_terrace', label: 'Benga Night Terrace', hub: 'restaurants', districtId: 'commercial', doorX: -162, doorZ: 34.6, outsideX: -162, outsideZ: 30.5, exitYaw: Math.PI },
  { id: 'p_airfield_gate', label: 'SkyGate Terminal', hub: 'airport', districtId: 'commercial', doorX: -236, doorZ: 74.5, outsideX: -236, outsideZ: 70.5, exitYaw: Math.PI },
  { id: 'p_zuri_depot', label: 'Enterprise Co-op', hub: 'railway_station', districtId: 'industrial', doorX: 208, doorZ: -26.5, outsideX: 208, outsideZ: -22.5, exitYaw: 0 },
  { id: 'p_uni_hall', label: 'University Lecture Hall', hub: 'university', districtId: 'suburban', doorX: 76, doorZ: -237, outsideX: 76, outsideZ: -233, exitYaw: 0 },
  { id: 'p_pwani_cafe', label: 'Pwani Spice Café', hub: 'restaurants', districtId: 'coastal', doorX: -38, doorZ: 202.8, outsideX: -38, outsideZ: 198.8, exitYaw: Math.PI },
  // Milestone 10: MKIA International Airport Terminal Entrance & Metro-Rail Central Station Concourse
  { id: 'p_mkia_terminal', label: 'MKIA Terminal 1', hub: 'airport', districtId: 'commercial', doorX: -206, doorZ: -172.2, outsideX: -206, outsideZ: -168.4, exitYaw: 0 },
  { id: 'p_pwani_airstrip', label: 'Pwani Charter Lounge', hub: 'beach', districtId: 'coastal', doorX: 210, doorZ: 159.4, outsideX: 210, outsideZ: 163.5, exitYaw: 0 },
  { id: 'p_pwani_souk', label: 'Pwani Coral Arcade', hub: 'beach', districtId: 'coastal', doorX: -10, doorZ: 201, outsideX: -10, outsideZ: 205, exitYaw: 0 },
  { id: 'p_kilimani_res', label: 'Kilimani Residence', hub: 'stadium', districtId: 'residential', doorX: -41, doorZ: 78, outsideX: -41, outsideZ: 74, exitYaw: Math.PI },
  { id: 'p_eastlands_mart', label: 'Eastlands Traders Arcade', hub: 'market', districtId: 'eastlands', doorX: 332, doorZ: -38, outsideX: 332, outsideZ: -33, exitYaw: 0 },
];

/**
 * Connected sidewalk routes & designated zebra crosswalk crossings across all 6 districts.
 * `crossingSegments` identify exact street-crossing segments so NPCs pause and check traffic!
 */
export const PEDESTRIAN_ROUTES: readonly PedestrianRoute[] = [
  // CBD NW Uhuru Plaza sidewalk + zebra crossing across Central Ave (x = 0) & z = 0
  {
    id: 'r_cbd_nw_loop',
    hub: 'cbd_streets',
    districtId: 'cbd',
    points: [
      { x: -10, z: -10 },
      { x: -54, z: -10 },
      { x: -54, z: -54 },
      { x: -10, z: -54 },
    ],
  },
  // CBD Crosswalk shuttle linking Uhuru Plaza <-> Soko Market <-> Amina's <-> Brian's Duka at zebra crossings!
  {
    id: 'r_cbd_zebra_ring',
    hub: 'cbd_streets',
    districtId: 'cbd',
    points: [
      { x: -9.5, z: -9.5 },
      { x: 9.5, z: -9.5 },   // seg 0: zebra crossing across x = 0 (North of central intersection)
      { x: 9.5, z: 9.5 },    // seg 1: zebra crossing across z = 0 (East side)
      { x: -9.5, z: 9.5 },   // seg 2: zebra crossing across x = 0 (South side)
    ],
    crossingSegments: [0, 1, 2, 3],
  },
  // CBD Soko Market loop
  {
    id: 'r_cbd_soko_loop',
    hub: 'market',
    districtId: 'cbd',
    points: [
      { x: 10.5, z: -10.5 },
      { x: 10.5, z: -54 },
      { x: 54, z: -54 },
      { x: 54, z: -10.5 },
    ],
  },
  // CBD Duka Row & Central Taxi Rank commuter flow (with zebra crossing at z = 0)
  {
    id: 'r_cbd_duka_commute',
    hub: 'bus_terminal',
    districtId: 'cbd',
    points: [
      { x: -10, z: 10 },
      { x: -10, z: 54 },
      { x: -54, z: 54 },
      { x: -54, z: 10 },
    ],
  },
  // CBD Bus stop <-> Taxi rank express commuter crossing across x = 0 and z = 0
  {
    id: 'r_cbd_transit_xfer',
    hub: 'bus_terminal',
    districtId: 'cbd',
    points: [
      { x: 10.5, z: -20 },
      { x: 10.5, z: -9.5 },
      { x: 10.5, z: 9.5 },   // seg 2: crossing z = 0
      { x: 10.5, z: 46 },
      { x: -10.5, z: 46 },   // seg 4: crossing x = 0 near taxi rank
      { x: -10.5, z: 9.5 },
      { x: -10.5, z: -9.5 }, // seg 6: crossing z = 0
      { x: -10.5, z: -20 },
      { x: 10.5, z: -20 },   // seg 8: crossing x = 0
    ],
    crossingSegments: [2, 4, 6, 8],
  },
  // CBD SE Amina's Corner
  {
    id: 'r_cbd_se_loop',
    hub: 'restaurants',
    districtId: 'cbd',
    points: [
      { x: 10, z: 10 },
      { x: 54, z: 10 },
      { x: 54, z: 54 },
      { x: 10, z: 54 },
    ],
  },
  // CBD North Government / Harambee House boulevard
  {
    id: 'r_cbd_gov_walk',
    hub: 'government_business',
    districtId: 'cbd',
    points: [
      { x: -10, z: -74 },
      { x: -54, z: -74 },
      { x: -54, z: -112 },
      { x: -10, z: -112 },
    ],
  },
  // Kilimani Residential & Community Stadium Fan Promenade
  {
    id: 'r_stad_fan_loop',
    hub: 'stadium',
    districtId: 'residential',
    points: [
      { x: -54, z: 104 },
      { x: -10, z: 104 },
      { x: -10, z: 75 },
      { x: -54, z: 75 },
    ],
  },
  {
    id: 'r_kilimani_cross',
    hub: 'stadium',
    districtId: 'residential',
    points: [
      { x: -10, z: 74 },
      { x: 10, z: 74 }, // seg 0: zebra crossing across x = 0
      { x: 54, z: 74 },
      { x: 54, z: 112 },
      { x: 10, z: 112 },
      { x: -10, z: 112 }, // seg 5: crossing x = 0
    ],
    crossingSegments: [0, 5],
  },
  // Westgate Commercial — Galleria Mall promenade
  {
    id: 'r_wg_mall_walk',
    hub: 'shopping_mall',
    districtId: 'commercial',
    points: [
      { x: -198, z: 13 },
      { x: -252, z: 13 },
      { x: -252, z: 27 },
      { x: -198, z: 27 },
    ],
  },
  // Westgate Commercial — Airport SkyGate traveller walk
  {
    id: 'r_wg_airport_walk',
    hub: 'airport',
    districtId: 'commercial',
    points: [
      { x: -202, z: 60 },
      { x: -256, z: 60 },
      { x: -256, z: 70 },
      { x: -202, z: 70 },
    ],
  },
  // Westgate Commercial — Kibo Tower / Civic Annex / Savanna Hotel business walk (with avenue crossing at x = -188)
  {
    id: 'r_wg_biz_cross',
    hub: 'government_business',
    districtId: 'commercial',
    points: [
      { x: -198, z: -14 },
      { x: -178, z: -14 }, // seg 0: crossing Westgate Ave x = -188
      { x: -178, z: -64 },
      { x: -198, z: -64 }, // seg 2: crossing Westgate Ave x = -188
    ],
    crossingSegments: [0, 2],
  },
  // Westgate Benga Terrace evening dining loop
  {
    id: 'r_wg_benga_loop',
    hub: 'restaurants',
    districtId: 'commercial',
    points: [
      { x: -178, z: 14 },
      { x: -146, z: 14 },
      { x: -146, z: 32 },
      { x: -178, z: 32 },
    ],
  },
  // Enterprise Industrial — Highland Rail Station commuter platform & depot transfer
  {
    id: 'r_rail_platform',
    hub: 'railway_station',
    districtId: 'industrial',
    points: [
      { x: 248, z: -36 },
      { x: 255, z: -36 },
      { x: 255, z: 26 },
      { x: 248, z: 26 },
    ],
  },
  {
    id: 'r_ind_commute',
    hub: 'railway_station',
    districtId: 'industrial',
    points: [
      { x: 198, z: -12 },
      { x: 246, z: -12 },
      { x: 246, z: 12 }, // seg 1: crossing East Highway z = 0
      { x: 198, z: 12 },
    ],
    crossingSegments: [1, 3],
  },
  // Karen-Ridge Suburbs — Botanical Park stroll
  {
    id: 'r_park_stroll',
    hub: 'parks',
    districtId: 'suburban',
    points: [
      { x: 16, z: -198 },
      { x: 54, z: -198 },
      { x: 54, z: -236 },
      { x: 16, z: -236 },
    ],
  },
  // Karen-Ridge — Highland Overlook scenic terrace
  {
    id: 'r_overlook_walk',
    hub: 'parks',
    districtId: 'suburban',
    points: [
      { x: -24, z: -256 },
      { x: 24, z: -256 },
      { x: 24, z: -266 },
      { x: -24, z: -266 },
    ],
  },
  // Karen-Ridge — University Quad campus walk
  {
    id: 'r_uni_quad',
    hub: 'university',
    districtId: 'suburban',
    points: [
      { x: 58, z: -206 },
      { x: 88, z: -206 },
      { x: 88, z: -234 },
      { x: 58, z: -234 },
    ],
  },
  // Pwani Coastal Strip — Oceanfront Promenade, Golden Beach & Old Dhow Pier
  {
    id: 'r_pwani_promenade',
    hub: 'beach',
    districtId: 'coastal',
    points: [
      { x: -58, z: 215 },
      { x: 28, z: 215 },
      { x: 28, z: 201 },
      { x: -58, z: 201 },
    ],
  },
  {
    id: 'r_pwani_beach_east',
    hub: 'beach',
    districtId: 'coastal',
    points: [
      { x: -26, z: 227 },
      { x: 26, z: 227 },
      { x: 26, z: 233 },
      { x: -26, z: 233 },
    ],
  },
  {
    id: 'r_pwani_pier_walk',
    hub: 'beach',
    districtId: 'coastal',
    points: [
      { x: 34, z: 223 },
      { x: 38, z: 223 },
      { x: 38, z: 253 },
      { x: 34, z: 253 },
    ],
  },
  // Milestone 10: MKIA International Airport Terminal Curb & Metro-Rail Transfer Walk
  {
    id: 'r_mkia_terminal',
    hub: 'airport',
    districtId: 'commercial',
    points: [
      { x: -236, z: -168.5 },
      { x: -176, z: -168.5 },
      { x: -176, z: -159.5 },
      { x: -196, z: -149.5 },
      { x: -236, z: -159.5 },
    ],
  },
  {
    id: 'r_mkia_central_stn',
    hub: 'stadium',
    districtId: 'residential',
    points: [
      { x: 46, z: 120 },
      { x: 80, z: 120 },
      { x: 80, z: 113 },
      { x: 46, z: 113 },
    ],
  },
  // Expanded Nairobi pedestrian walkways
  {
    id: 'r_westlands_plaza',
    hub: 'government_business',
    districtId: 'westlands',
    points: [
      { x: -396, z: -26 },
      { x: -372, z: -26 },
      { x: -372, z: 74 },
      { x: -348, z: 74 },
      { x: -348, z: 32 },
      { x: -322, z: 32 },
    ],
  },
  {
    id: 'r_uhuru_park_walk',
    hub: 'parks',
    districtId: 'upper_hill',
    points: [
      { x: -244, z: 164 },
      { x: -168, z: 164 },
      { x: -168, z: 212 },
      { x: -244, z: 212 },
    ],
  },
  {
    id: 'r_upper_hill_mile',
    hub: 'government_business',
    districtId: 'upper_hill',
    points: [
      { x: -348, z: 166 },
      { x: -348, z: 218 },
      { x: -348, z: 256 },
      { x: -348, z: 306 },
      { x: -338, z: 306 },
      { x: -338, z: 166 },
    ],
  },
  {
    id: 'r_eastlands_market_rail',
    hub: 'market',
    districtId: 'eastlands',
    points: [
      { x: 324, z: -42 },
      { x: 368, z: -42 },
      { x: 368, z: -18 },
      { x: 324, z: -18 },
    ],
  },
  {
    id: 'r_eastlands_rail_mus',
    hub: 'railway_station',
    districtId: 'eastlands',
    points: [
      { x: 322, z: 52 },
      { x: 366, z: 52 },
      { x: 366, z: 86 },
      { x: 322, z: 86 },
    ],
  },
  {
    id: 'r_museum_north',
    hub: 'university',
    districtId: 'university_north',
    points: [
      { x: -84, z: -324 },
      { x: -28, z: -324 },
      { x: -28, z: -332 },
      { x: -84, z: -332 },
    ],
  },
  {
    id: 'r_uni_north_quad',
    hub: 'university',
    districtId: 'university_north',
    points: [
      { x: 64, z: -328 },
      { x: 88, z: -328 },
      { x: 88, z: -356 },
      { x: 64, z: -356 },
    ],
  },
  {
    id: 'r_uni_stadium_walk',
    hub: 'stadium',
    districtId: 'university_north',
    points: [
      { x: 170, z: -332 },
      { x: 222, z: -332 },
      { x: 222, z: -366 },
      { x: 170, z: -366 },
    ],
  },
  // Street Network Expansion pedestrian loops & crossings across newly built boulevards
  {
    id: 'r_kilimani_west_annex',
    hub: 'bus_terminal',
    districtId: 'residential',
    points: [
      { x: -252, z: 93 },
      { x: -196, z: 93 },
      { x: -196, z: 121 }, // seg 1: crosses Riara Road z = 108
      { x: -252, z: 121 },
    ],
    crossingSegments: [1, 3],
  },
  {
    id: 'r_hurlingham_walk',
    hub: 'restaurants',
    districtId: 'residential',
    points: [
      { x: 164, z: 88 },
      { x: 178, z: 88 },
      { x: 178, z: 120 }, // seg 1: crosses Nyangumi Ave z = 104
      { x: 164, z: 120 },
    ],
    crossingSegments: [1, 3],
  },
  {
    id: 'r_mkia_cargo_walk',
    hub: 'airport',
    districtId: 'commercial',
    points: [
      { x: -380, z: -296 },
      { x: -380, z: -330 },
      { x: -360, z: -330 },
      { x: -360, z: -296 },
    ],
  },
  {
    id: 'r_karen_bridle_loop',
    hub: 'parks',
    districtId: 'suburban',
    points: [
      { x: -278, z: -302 },
      { x: -278, z: -374 },
      { x: -244, z: -374 },
      { x: -244, z: -302 },
    ],
  },
  {
    id: 'r_pwani_peninsula_walk',
    hub: 'beach',
    districtId: 'coastal',
    points: [
      { x: 348, z: 226 },
      { x: 348, z: 334 }, // seg 0: crosses Nyali Palm Ave z = 280
      { x: 304, z: 334 },
      { x: 304, z: 226 }, // seg 2: crosses Nyali Palm Ave z = 280
    ],
    crossingSegments: [0, 2],
  },
  {
    id: 'r_eastlands_umoja_walk',
    hub: 'market',
    districtId: 'eastlands',
    points: [
      { x: 318, z: -232 },
      { x: 340, z: -232 },
      { x: 340, z: -168 }, // seg 1: crosses Umoja Blvd z = -200
      { x: 318, z: -168 },
    ],
    crossingSegments: [1, 3],
  },
  {
    id: 'r_parklands_thika_walk',
    hub: 'government_business',
    districtId: 'university_north',
    points: [
      { x: 314, z: -392 },
      { x: 352, z: -392 },
      { x: 352, z: -312 }, // seg 1: crosses Kipande Ave z = -352
      { x: 314, z: -312 },
    ],
    crossingSegments: [1, 3],
  },
  {
    id: 'r_pwani_arcade_walk',
    hub: 'beach',
    districtId: 'coastal',
    points: [
      { x: -28, z: 204 },
      { x: 18, z: 204 },
      { x: 18, z: 214 },
      { x: -28, z: 214 },
    ],
  },
  {
    id: 'r_eastlands_frontage_walk',
    hub: 'market',
    districtId: 'eastlands',
    points: [
      { x: 312, z: -18 },
      { x: 348, z: -18 },
      { x: 348, z: -38 },
      { x: 312, z: -38 },
    ],
  },
];

/**
 * Generates up to 132 lightweight distant crowd anchors rendered inside the shared
 * InstancedMesh batches (0 extra draw calls!) — giving stadium bleachers real packed
 * match spectators plus lively distant horizon clusters around busy hubs.
 */
function buildDistantCrowdAnchors(): DistantCrowdAnchor[] {
  const out: DistantCrowdAnchor[] = [];

  // 1. Uhuru Community Stadium Grandstand Bleachers (3 tiered rows at z = 113.5, 115.4, 117.3)
  // Positioned at (-32, 115.4), facing North (yaw = Math.PI) toward the fan plaza
  const rows = [
    { z: 113.4, y: 1.05, count: 22 },
    { z: 115.1, y: 2.05, count: 24 },
    { z: 116.8, y: 3.05, count: 22 },
  ];
  let idx = 0;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.count; c++) {
      const t = (c + 0.5) / row.count - 0.5;
      const jitterX = ((idx * 17) % 11 - 5) * 0.05;
      out.push({
        id: `dc_stad_${r}_${c}`,
        hub: 'stadium',
        districtId: 'residential',
        x: -32 + t * 25.5 + jitterX,
        y: row.y,
        z: row.z,
        yaw: Math.PI + (((idx * 7) % 5) - 2) * 0.08,
        palette: 'stadium',
        eventOnly: r === 2 && c % 2 === 0,
      });
      idx++;
    }
  }

  // 2. Soko Market peripheral browsers & vendors (16 silhouettes)
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const rad = 12.5 + (i % 3) * 3.2;
    out.push({
      id: `dc_soko_${i}`,
      hub: 'market',
      districtId: 'cbd',
      x: 34 + Math.cos(angle) * rad,
      y: 0.14,
      z: -28 + Math.sin(angle) * (rad * 0.72),
      yaw: angle + Math.PI,
      palette: 'market',
    });
  }

  // 3. Westgate Galleria Mall & Airport outer terrace clusters (16 silhouettes)
  for (let i = 0; i < 10; i++) {
    out.push({
      id: `dc_mall_${i}`,
      hub: 'shopping_mall',
      districtId: 'commercial',
      x: -242 + i * 3.8,
      y: 0.14,
      z: 29.0 + (i % 2) * 0.6,
      yaw: Math.PI + ((i % 3) - 1) * 0.25,
      palette: 'mall',
    });
  }
  for (let i = 0; i < 6; i++) {
    out.push({
      id: `dc_air_${i}`,
      hub: 'airport',
      districtId: 'commercial',
      x: -248 + i * 4.5,
      y: 0.14,
      z: 72.8,
      yaw: Math.PI,
      palette: 'terminal',
    });
  }

  // 4. Highland Rail platform waiting crowd (12 silhouettes)
  for (let i = 0; i < 12; i++) {
    out.push({
      id: `dc_rail_${i}`,
      hub: 'railway_station',
      districtId: 'industrial',
      x: 256.2 + (i % 2) * 0.7,
      y: 0.26,
      z: -30 + i * 5.2,
      yaw: Math.PI / 2,
      palette: 'terminal',
    });
  }

  // 5. University Quad lawn study crowd (10 silhouettes)
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    out.push({
      id: `dc_uni_${i}`,
      hub: 'university',
      districtId: 'suburban',
      x: 72 + Math.cos(a) * 8.5,
      y: 0.14,
      z: -222 + Math.sin(a) * 6.5,
      yaw: a + Math.PI,
      palette: 'university',
    });
  }

  // 6. Pwani sandy beach loungers & distant shoreline visitors (12 silhouettes)
  for (let i = 0; i < 12; i++) {
    out.push({
      id: `dc_beach_${i}`,
      hub: 'beach',
      districtId: 'coastal',
      x: -46 + i * 7.2 + (i > 9 ? 18 : 0),
      y: 0.0,
      z: 232.2 + (i % 3) * 1.1,
      yaw: ((i % 5) - 2) * 0.2,
      palette: 'beach',
    });
  }

  // 7. MKIA International Airport terminal curb & apron waiting crowd (14 silhouettes)
  for (let i = 0; i < 14; i++) {
    out.push({
      id: `dc_mkia_${i}`,
      hub: 'airport',
      districtId: 'commercial',
      x: -234 + i * 4.4,
      y: 0.08,
      z: i % 2 === 0 ? -170.2 : -150.2,
      yaw: i % 2 === 0 ? 0 : Math.PI,
      palette: 'terminal',
    });
  }

  // 8. Central Grand Metro-Rail Station concourse crowd (10 silhouettes)
  for (let i = 0; i < 10; i++) {
    out.push({
      id: `dc_central_stn_${i}`,
      hub: 'stadium',
      districtId: 'residential',
      x: 48 + i * 3.4,
      y: 0.12,
      z: 121.8 + (i % 2) * 0.8,
      yaw: Math.PI,
      palette: 'terminal',
    });
  }

  // 9. Expanded Nairobi distant silhouettes (Westlands, Uhuru Park, Eastlands Market & Campus Stadium)
  for (let i = 0; i < 6; i++) {
    out.push({
      id: `dc_wl_${i}`,
      hub: 'government_business',
      districtId: 'westlands',
      x: -396 + i * 7.5,
      y: 0.14,
      z: -28,
      yaw: Math.PI,
      palette: 'cbd',
    });
  }
  for (let i = 0; i < 6; i++) {
    out.push({
      id: `dc_uhuru_park_${i}`,
      hub: 'parks',
      districtId: 'upper_hill',
      x: -234 + i * 10,
      y: 0.14,
      z: 214,
      yaw: Math.PI,
      palette: 'mall',
    });
  }
  for (let i = 0; i < 6; i++) {
    out.push({
      id: `dc_eastlands_${i}`,
      hub: 'market',
      districtId: 'eastlands',
      x: 326 + i * 7.2,
      y: 0.14,
      z: -42,
      yaw: 0,
      palette: 'market',
    });
  }
  for (let i = 0; i < 10; i++) {
    out.push({
      id: `dc_campus_stad_${i}`,
      hub: 'stadium',
      districtId: 'university_north',
      x: 174 + i * 4.8,
      y: 1.4,
      z: -376,
      yaw: 0,
      palette: 'stadium',
      eventOnly: i % 2 === 1,
    });
  }

  return out;
}

export const DISTANT_CROWD_ANCHORS: readonly DistantCrowdAnchor[] = buildDistantCrowdAnchors();
