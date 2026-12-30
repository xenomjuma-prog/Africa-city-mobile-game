/**
 * ECHOES OF MJI MKUU — THE JUMA CHRONICLES
 * Season 1: THE LONG WAY HOME
 *
 * Authoritative data module mirroring all 57 rendered pages (Parts 1–4) of the
 * supplied PDF: "ECHOES OF MJI MKUU — SEASON 1 STORY BIBLE (Version 2.0 — Expanded Edition)".
 *
 * CANONICAL PRESERVATION:
 *   - 5 Acts, 25 Main Episodes, 8 Regions, 8 Factions, 40+ Characters, 6 Endings
 *   - Zero rewritten plot beats, zero invented story missions
 *   - Season 2 teaser ("ECHOES OF MJI MKUU: THE DEEPER CUTS") is stored strictly as
 *     non-playable epilogue metadata and is never activated as a playable campaign.
 */

import type {
  EchoAbilityId,
  EchoesEndingId,
  EchoesState,
  FactionId,
  RegionId,
  RegionalWeatherId,
} from '../types';
import { EXTRA_ECHOES_COLLECTIBLES } from './EchoesExtraCollectibles';

export const STORY_BIBLE_META = {
  title: 'ECHOES OF MJI MKUU — THE JUMA CHRONICLES',
  seasonTitle: 'Season 1: THE LONG WAY HOME',
  version: '2.0 — Expanded Edition',
  tagline: 'The city took everything from him. The country will give it back.',
  thematicQuestion: 'What do we owe the past—and what do we owe the future?',
  totalActs: 5,
  totalEpisodes: 25,
  totalRegions: 8,
  totalEndings: 6,
  totalEstimatedPlaytime: '40–60 hours (main story) + 20–30 hours (side content)',
} as const;

export interface ActDef {
  act: 1 | 2 | 3 | 4 | 5;
  title: string;
  theme: string;
  episodeRange: [number, number];
  regionsSummary: string;
  endNote: string;
}

export const ECHOES_ACTS: readonly ActDef[] = [
  {
    act: 1,
    title: 'ACT 1: THE CITY',
    theme: 'Finding your place in a world that doesn’t want you.',
    episodeRange: [1, 5],
    regionsSummary: 'Mji Mkuu, 10 Districts',
    endNote: 'The city is established, the central conspiracy is revealed, and the path to Act 2 opens.',
  },
  {
    act: 2,
    title: 'ACT 2: THE ROAD HOME',
    theme: 'You can’t know where you’re going until you know where you came from.',
    episodeRange: [6, 10],
    regionsSummary: 'Nakuru + The Great Rift',
    endNote: 'Juma has learned his family history, the truth of the Mji Accord, and the key to the conspiracy. He’s ready to go deeper.',
  },
  {
    act: 3,
    title: 'ACT 3: THE WILD',
    theme: 'The world is older and stranger than the city will ever admit.',
    episodeRange: [11, 15],
    regionsSummary: 'Mount Nyota + Nyika + Ziwa Kubwa',
    endNote: 'Juma has the key to everything. He knows the cost. He’s ready to make his choice.',
  },
  {
    act: 4,
    title: 'ACT 4: THE COAST',
    theme: 'The truth doesn’t care about your beliefs. It just is.',
    episodeRange: [16, 19],
    regionsSummary: 'Bandari + The Southern Border',
    endNote: 'The pieces are in place. The final act begins.',
  },
  {
    act: 5,
    title: 'ACT 5: THE RECKONING',
    theme: 'Memory is the only thing we truly own. The question is who gets to keep it.',
    episodeRange: [20, 25],
    regionsSummary: 'Mount Nyota + Mji Mkuu + The Northern Frontier',
    endNote: 'END OF SEASON 1. Juma’s story is complete—but the world’s story continues.',
  },
] as const;

export interface RegionLocationDef {
  id: string;
  name: string;
  description: string;
  x: number;
  z: number;
  y?: number;
  enterable?: boolean;
  interiorSummary?: string;
}

export interface RegionNpcDef {
  id: string;
  name: string;
  role: string;
  x: number;
  z: number;
  y?: number;
  accentColor: string;
  dialogue: string;
  factionId?: FactionId;
}

export interface RegionTravelGateDef {
  id: string;
  targetRegionId: RegionId;
  mode: 'road' | 'ferry' | 'air' | 'echo_flashback';
  label: string;
  x: number;
  z: number;
  y?: number;
}

export interface RegionDef {
  id: RegionId;
  name: string;
  actIntroduced: number;
  subtitle: string;
  visualIdentity: string;
  gameplayNotes: string;
  weatherPatternLabel: string;
  defaultWeather: RegionalWeatherId;
  secondaryWeather: RegionalWeatherId;
  weatherHazardNote: string;
  skyDayHex: string;
  fogHex: string;
  accentColor: string;
  isFlashbackOnly?: boolean;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  spawn: { x: number; z: number; yaw: number };
  campSpot?: { x: number; z: number };
  locations: RegionLocationDef[];
  npcs: RegionNpcDef[];
  travelGates: RegionTravelGateDef[];
}

export const ECHOES_REGIONS: readonly RegionDef[] = [
  {
    id: 'mji_mkuu',
    name: 'Mji Mkuu',
    actIntroduced: 1,
    subtitle: 'Capital City — Starting Region (10 Districts)',
    visualIdentity: 'Dense metropolitan capital with 10 districts (CBD, Kilimani, Westgate, Enterprise, Karen-Ridge, Pwani, Westlands, Upper Hill, Eastlands, University/Parklands). Visibly changes by Act 5 under martial law.',
    gameplayNotes: 'Hub region — Juma returns between acts. Includes The Undercity, The Glass Tower (Nyota Corp HQ), The Old Kibera Clinic, and The Liberation Front’s Safehouse.',
    weatherPatternLabel: 'Mostly sunny, occasional rain',
    defaultWeather: 'clear',
    secondaryWeather: 'rain',
    weatherHazardNote: 'Rain reduces visibility.',
    skyDayHex: '#7eb6e6',
    fogHex: '#b8cfe4',
    accentColor: '#f3b444',
    bounds: { minX: -480, maxX: 480, minZ: -480, maxZ: 480 },
    spawn: { x: 54, z: 112, yaw: 0 },
    locations: [
      { id: 'loc_central_station_cafe', name: 'Central Station Café', description: 'Where Juma meets Malik Omondi and receives David’s Echo Stone.', x: 48, z: 112, enterable: true, interiorSummary: 'Warm wooden café booths beside Central Grand Station.' },
      { id: 'loc_undercity', name: 'The Undercity', description: 'A network of tunnels beneath the CBD, used during the British colonial era and construction boom. Now home to the Sphinx and the Third Family’s last urban sanctuary.', x: -8, z: -42, enterable: true, interiorSummary: 'Colonial brick tunnels lit by blue Echo lanterns — sanctuary of the Sphinx.' },
      { id: 'loc_glass_tower', name: 'The Glass Tower (Nyota HQ)', description: 'Nyota Corporation’s headquarters in Upper Hill. 60 floors. The top 10 are unlisted on any directory.', x: -332, z: 262, enterable: true, interiorSummary: 'Restricted Memory Lab & unlisted top floors of Nyota Corporation.' },
      { id: 'loc_old_kibera_clinic', name: 'The Old Kibera Clinic', description: 'Where Juma’s mother died. The records have been “lost.” Echo Stones in the foundations reveal what really happened.', x: 82, z: 210, enterable: true, interiorSummary: 'Aging ward with foundation Echo Stones preserving Juma’s mother’s memory.' },
      { id: 'loc_liberation_safehouse', name: 'The Liberation Front’s Safehouse', description: 'Nadia’s base of operations in Eastlands, hidden inside a community center.', x: 256, z: 118, enterable: true, interiorSummary: 'Hidden strategy room behind Eastlands Community Center.' },
      { id: 'loc_kitos_garage', name: 'Kito’s Garage', description: 'Garage in Enterprise District where Kito gives Juma his car and grandmother’s Echo Stone.', x: 186, z: -24, enterable: true, interiorSummary: 'Matatu bay, spare axles, and Echo crystal workbench.' },
    ],
    npcs: [
      { id: 'npc_sphinx', name: 'The Sphinx', role: 'Undercity Information Broker', x: -8, z: -42, accentColor: '#38bdf8', dialogue: 'Beneath the glass towers, the old tunnels remember every name the city tried to erase.', factionId: 'third_family_descendants' },
      { id: 'npc_mama_njeri', name: 'Mama Njeri', role: 'Eastlands Vendor', x: 244, z: 110, accentColor: '#fb923c', dialogue: 'I remember David Wanjiru walking these lanes quietly, always watching out for families.', factionId: 'liberation_front' },
      { id: 'npc_baba_rashid', name: 'Baba Rashid', role: 'Pwani Fisherman', x: -12, z: 224, accentColor: '#2dd4bf', dialogue: 'The tide carries voices from Bandari. Keep your ears open, kijana.', factionId: 'bandari_community' },
    ],
    travelGates: [
      { id: 'gate_mji_to_nakuru', targetRegionId: 'nakuru', mode: 'road', label: 'Highway West → Nakuru', x: -240, z: -6, },
      { id: 'gate_mji_to_nyota', targetRegionId: 'mount_nyota', mode: 'road', label: 'Highway North → Mount Nyota', x: 0, z: -248 },
      { id: 'gate_mji_to_nyika', targetRegionId: 'nyika', mode: 'road', label: 'Highway South → The Nyika', x: 0, z: 248 },
      { id: 'gate_mji_to_bandari', targetRegionId: 'bandari', mode: 'road', label: 'Coastal Highway → Bandari', x: 228, z: 180 },
      { id: 'gate_mji_air', targetRegionId: 'ziwa_kubwa', mode: 'air', label: 'MKIA Airport → Regional Flight', x: 328, z: -20 },
    ],
  },
  {
    id: 'nakuru',
    name: 'Nakuru',
    actIntroduced: 2,
    subtitle: 'Juma’s Hometown (Act 2)',
    visualIdentity: 'Quiet streets, acacia trees, small downtown with colonial-era buildings, a large lake ringed by flamingos. Slower pace where everyone knows everyone.',
    gameplayNotes: 'Hub for Act 2. Reconnect with Juma’s past and unlock the first “family” Echo Stones. The Old Quarry is a mini-open-world area with exploration challenges.',
    weatherPatternLabel: 'Mild, occasional fog',
    defaultWeather: 'clear',
    secondaryWeather: 'fog',
    weatherHazardNote: 'Fog settles softly over the flamingo lake.',
    skyDayHex: '#9ac6df',
    fogHex: '#c6d6df',
    accentColor: '#f472b6',
    bounds: { minX: -190, maxX: 190, minZ: -190, maxZ: 190 },
    spawn: { x: 0, z: 92, yaw: Math.PI },
    campSpot: { x: -110, z: 88 },
    locations: [
      { id: 'loc_wanjiru_house', name: 'The Wanjiru House', description: 'Juma’s childhood home. His father’s study is untouched. The basement is not.', x: -34, z: -28, enterable: true, interiorSummary: 'Juma’s childhood bedroom, kitchen, living room, David’s study with safe, and hidden basement Echo Stone chamber.' },
      { id: 'loc_nakuru_market', name: 'Nakuru Central Market', description: 'Where Juma’s father sold “consulting services” to local businesses. The vendors remember him.', x: 28, z: 22 },
      { id: 'loc_lake_view_hotel', name: 'The Lake View Hotel', description: 'Where David Wanjiru held meetings with people who have never been identified.', x: 56, z: -48, enterable: true, interiorSummary: 'Colonial veranda overlooking Lake Nakuru and its pink flamingos.' },
      { id: 'loc_st_marys_school', name: 'St. Mary’s Secondary School', description: 'Juma’s old school. His favorite teacher, Mr. Otieno, still teaches there and remembers David.', x: -78, z: 18, enterable: true, interiorSummary: 'Chalkboard history classroom where Mr. Otieno keeps old records.' },
      { id: 'loc_old_quarry', name: 'The Old Quarry', description: 'Abandoned. Filled with Echo Stones. David used to take Juma here as a child and “show him the stones that sing.” Hidden chamber behind a waterfall holds the Mji Accord records.', x: -124, z: -96, enterable: true, interiorSummary: 'Stone altar behind a waterfall holding the Mji Accord records.' },
      { id: 'loc_lake_nakuru', name: 'Lake Nakuru (Flamingo Shore)', description: 'A large alkaline lake ringed by flamingos beside the Rift escarpment.', x: 96, z: -84 },
    ],
    npcs: [
      { id: 'npc_wanjiku_aunt', name: 'Wanjiku Wanjiru', role: 'Juma’s Aunt · Tailor (64)', x: -24, z: -18, accentColor: '#e879f9', dialogue: 'You came home, Juma. I kept your father’s study untouched… and waited for the day you’d be ready for the basement.', factionId: 'third_family_descendants' },
      { id: 'npc_mr_otieno', name: 'Mr. Otieno', role: 'History Teacher (70s)', x: -74, z: 12, accentColor: '#facc15', dialogue: 'I taught your father, Juma. He knew the stones sing—and why some men would burn history to silence them.' },
      { id: 'npc_baba_kip', name: 'Baba Kip', role: 'Retired Police Officer', x: 24, z: 32, accentColor: '#60a5fa', dialogue: 'Those “missing years” when David vanished? He wasn’t running away. He was tracking the men who erased a whole family.' },
      { id: 'npc_nakuru_elders', name: 'The Lake Elders', role: 'Council of Oral History', x: 84, z: -64, accentColor: '#34d399', dialogue: 'We are the last generation in Nakuru that remembers the Third Family’s true name.', factionId: 'third_family_descendants' },
    ],
    travelGates: [
      { id: 'gate_nakuru_to_mji', targetRegionId: 'mji_mkuu', mode: 'road', label: 'Highway East → Mji Mkuu', x: 0, z: 158 },
      { id: 'gate_nakuru_to_rift', targetRegionId: 'great_rift', mode: 'road', label: 'Escarpment Road West → The Great Rift', x: -160, z: 0 },
    ],
  },
  {
    id: 'great_rift',
    name: 'The Great Rift',
    actIntroduced: 2,
    subtitle: 'Volcanic Escarpment West of Nakuru (Act 2)',
    visualIdentity: 'Towering cliffs, volcanic rock formations, hot springs, terraced farming, dramatic sunsets. The air smells of sulfur. Sound carries strangely.',
    gameplayNotes: 'Challenging exploration zone with environmental hazards (heat, cliffs, unstable ground). The Cave of Whispers is a puzzle-focused Echo Stone dungeon.',
    weatherPatternLabel: 'Hot, dry, occasional sandstorms',
    defaultWeather: 'clear',
    secondaryWeather: 'sandstorm',
    weatherHazardNote: 'Sandstorms damage health.',
    skyDayHex: '#d99a64',
    fogHex: '#cfa17a',
    accentColor: '#f97316',
    bounds: { minX: -195, maxX: 195, minZ: -195, maxZ: 195 },
    spawn: { x: 120, z: 40, yaw: -Math.PI * 0.5 },
    campSpot: { x: 64, z: 68 },
    locations: [
      { id: 'loc_rift_observation', name: 'The Rift Observation Point', description: 'A tourist site overlooking the valley. Ancient glyphs are carved into the rocks beneath visitors’ feet.', x: 88, z: -32 },
      { id: 'loc_hot_springs', name: 'The Hot Springs', description: 'A natural geothermal area. Scalding pools where Echo Stones have formed where the Third Family performed rituals.', x: -18, z: -64 },
      { id: 'loc_nyota_drill_site', name: 'The Abandoned Nyota Drill Site', description: 'Massive drilling operation abandoned 15 years ago after hitting something they weren’t supposed to find: the stabilizer.', x: -120, z: -56, enterable: true, interiorSummary: 'Rusted drill shaft and Dr. Peter Nyong’o’s hidden research cave.' },
      { id: 'loc_nomad_camps', name: 'The Ilmuran Nomad Camps', description: 'Pastoral community who have lived in the Rift for centuries and preserve the old stories.', x: 26, z: 86 },
      { id: 'loc_cave_of_whispers', name: 'The Cave of Whispers', description: 'A sealed cave system where the Third Family hid their most important records.', x: -96, z: 96, enterable: true, interiorSummary: 'Echo Stone glyph chamber deep inside the volcanic escarpment.' },
    ],
    npcs: [
      { id: 'npc_naisiae', name: 'Naisiae', role: 'Ilmuran Glyph Reader (22)', x: 22, z: 78, accentColor: '#fb923c', dialogue: 'The Mji Accord was not a land deal. It was a genocide pact—signed by Mbele and Omondi.', factionId: 'ilmuran_people' },
      { id: 'npc_elder_ololoo', name: 'Elder Ololoo', role: 'Ilmuran Grandfather (80s)', x: 34, z: 82, accentColor: '#f59e0b', dialogue: 'I cannot see with my eyes, Keeper, but I hear the Singing Stones across the valley as if it were yesterday.', factionId: 'ilmuran_people' },
      { id: 'npc_dr_nyongo', name: 'Dr. Peter Nyong’o', role: 'Geologist in Hiding (15 yrs)', x: -116, z: -48, accentColor: '#38bdf8', dialogue: 'Fifteen years down here… Nyota extracted the stabilizer and took it straight to Mount Nyota.' },
    ],
    travelGates: [
      { id: 'gate_rift_to_nakuru', targetRegionId: 'nakuru', mode: 'road', label: 'Highway East → Nakuru', x: 162, z: 40 },
      { id: 'gate_rift_to_nyota', targetRegionId: 'mount_nyota', mode: 'road', label: 'Mountain Track North → Mount Nyota', x: -10, z: -162 },
    ],
  },
  {
    id: 'mount_nyota',
    name: 'Mount Nyota',
    actIntroduced: 3,
    subtitle: 'Sacred Snow-Capped Mountain (Act 3 & Act 5)',
    visualIdentity: 'Dramatic peaks, cloud forests, alpine meadows, glacial lakes. At the summit: the Heart of the Mountain pulsing with blue light.',
    gameplayNotes: 'Vertical open-world zone. Climb from Base Camp to summit, facing Guardian Beasts and entering the Nyota Facility and Heart of the Mountain.',
    weatherPatternLabel: 'Cold, snowy, frequent blizzards',
    defaultWeather: 'clear',
    secondaryWeather: 'blizzard',
    weatherHazardNote: 'Blizzards slow movement and chill warmth.',
    skyDayHex: '#8ab4d8',
    fogHex: '#c8dce8',
    accentColor: '#60a5fa',
    bounds: { minX: -190, maxX: 190, minZ: -190, maxZ: 190 },
    spawn: { x: 0, z: 142, yaw: Math.PI },
    campSpot: { x: 14, z: 132 },
    locations: [
      { id: 'loc_nyota_base_camp', name: 'The Base Camp', description: 'A small settlement of porters, guides, and researchers. The last stop before the mountain proper.', x: 0, z: 132 },
      { id: 'loc_cloud_forest', name: 'The Cloud Forest', description: 'Dense misty forest abundant with Echo Stones — hunting ground of the spectral Guardian Beast.', x: -34, z: 62 },
      { id: 'loc_hermitage', name: 'The Hermitage', description: 'Mzee Baraka’s stone hut halfway up the mountain, home of the last living Keeper.', x: 42, z: 10, enterable: true, interiorSummary: 'Quiet stone hearth illuminated by blue mountain Echo Stones.' },
      { id: 'loc_nyota_facility', name: 'The Nyota Facility', description: 'Massive secret mining operation built into the mountain’s side, drilling toward the Heart and fueling the Silencer.', x: -72, z: -44, enterable: true, interiorSummary: 'Industrial mining galleries, holding cells, and Silencer conduit.' },
      { id: 'loc_heart_of_mountain', name: 'The Heart of the Mountain', description: 'The source of all Echo Stones. A massive glowing blue crystal formation where past and present bleed together.', x: 0, z: -124, enterable: true, interiorSummary: 'Crystalline summit sanctuary glowing with ancient blue Echo energy.' },
    ],
    npcs: [
      { id: 'npc_mzee_baraka', name: 'Mzee Baraka', role: 'Last Living Keeper (90s)', x: 38, z: 14, accentColor: '#93c5fd', dialogue: 'Sixty years I have guarded the Heart. The Keeper returns, and the world will be healed—or destroyed.', factionId: 'third_family_descendants' },
      { id: 'npc_nala_mbele', name: 'Nala Mbele', role: 'Human Rights Lawyer (34)', x: -64, z: -38, accentColor: '#f472b6', dialogue: 'I have been fighting my father from inside Nyota. Help me stop the Silencer before it erases Mji Mkuu.' },
      { id: 'npc_captain_said', name: 'Captain Said', role: 'Nyota Facility Security Chief', x: -82, z: -48, accentColor: '#fbbf24', dialogue: 'I signed on for security, not destroying memories. Give me a reason and I’ll open the gates.' },
    ],
    travelGates: [
      { id: 'gate_nyota_to_mji', targetRegionId: 'mji_mkuu', mode: 'road', label: 'Highway South → Mji Mkuu', x: 0, z: 168 },
      { id: 'gate_nyota_to_frontier', targetRegionId: 'northern_frontier', mode: 'echo_flashback', label: 'Touch Heart Echo Stone → Northern Frontier (Flashback)', x: 10, z: -130 },
    ],
  },
  {
    id: 'nyika',
    name: 'The Nyika',
    actIntroduced: 3,
    subtitle: 'Vast Savannah South of Mji Mkuu (Act 3)',
    visualIdentity: 'Golden grasslands, acacia trees, dramatic storms, endless horizons, moving wildlife herds, and staggering night stars.',
    gameplayNotes: 'Driving-focused zone. Long stretches of road, wildlife encounters, Maasai Homesteads, Rock Art Sites, and the hollow Baobab Tree holding the largest Echo Stone in the world.',
    weatherPatternLabel: 'Hot, dry, occasional thunderstorms',
    defaultWeather: 'clear',
    secondaryWeather: 'thunderstorm',
    weatherHazardNote: 'Thunderstorms reduce visibility across the plains.',
    skyDayHex: '#d8b46e',
    fogHex: '#dec89a',
    accentColor: '#eab308',
    bounds: { minX: -220, maxX: 220, minZ: -220, maxZ: 220 },
    spawn: { x: 0, z: -158, yaw: 0 },
    campSpot: { x: -46, z: -64 },
    locations: [
      { id: 'loc_maasai_homesteads', name: 'The Maasai Homesteads', description: 'Traditional communities who remember the Third Family and guard the secret of the Baobab Tree.', x: -72, z: -46 },
      { id: 'loc_rock_art_sites', name: 'The Rock Art Sites', description: 'Ancient paintings depicting the Third Family and the Echo Stones.', x: 96, z: -32 },
      { id: 'loc_nyika_reserve', name: 'The Nyika Reserve', description: 'Open savannah reserve teeming with wildlife herds and roaming poacher patrols.', x: 24, z: 34 },
      { id: 'loc_baobab_tree', name: 'The Baobab Tree', description: 'A massive ancient hollow baobab housing the world’s largest Echo Stone — the full memory of the Sundering.', x: 0, z: 122, enterable: true, interiorSummary: 'Hollow ancient baobab interior bathed in golden resonance from a car-sized Echo crystal.' },
      { id: 'loc_northern_border', name: 'The Northern Border Crossing', description: 'The desolate edge leading toward the historic frontier.', x: -138, z: 150 },
    ],
    npcs: [
      { id: 'npc_joseph_lenku', name: 'Joseph Ole Lenku', role: 'Maasai Elder', x: -66, z: -40, accentColor: '#ef4444', dialogue: 'We waited years for the son of the Keeper. Inside the great Baobab sleeps the truth of the Sundering.', factionId: 'maasai' },
      { id: 'npc_faith', name: 'Faith', role: 'Maasai Ranger Guide (20)', x: -58, z: -36, accentColor: '#22c55e', dialogue: 'Stay close to the tracks—most herds flee, but the Poachers shoot first.', factionId: 'maasai' },
    ],
    travelGates: [
      { id: 'gate_nyika_to_mji', targetRegionId: 'mji_mkuu', mode: 'road', label: 'Highway North → Mji Mkuu', x: 0, z: -188 },
      { id: 'gate_nyika_to_ziwa', targetRegionId: 'ziwa_kubwa', mode: 'road', label: 'Southwest Track → Ziwa Kubwa', x: -178, z: 80 },
    ],
  },
  {
    id: 'ziwa_kubwa',
    name: 'Ziwa Kubwa',
    actIntroduced: 3,
    subtitle: 'The Great Lake — Southwestern Border (Act 3)',
    visualIdentity: 'Wide expanses of sparkling water, dramatic storms, traditional fishing boats, island villages, and ancient submerged ruins.',
    gameplayNotes: 'Water-based zone with ferry/boat travel, Fishing Villages, Island of the Ancients, the underwater Drowned City dungeon, and the optional Lake Monster encounter.',
    weatherPatternLabel: 'Humid, frequent rain',
    defaultWeather: 'clear',
    secondaryWeather: 'rain',
    weatherHazardNote: 'Rain clouds sweep across open lake water.',
    skyDayHex: '#6ea8c9',
    fogHex: '#9ec4d8',
    accentColor: '#06b6d4',
    bounds: { minX: -210, maxX: 210, minZ: -210, maxZ: 210 },
    spawn: { x: 0, z: 148, yaw: Math.PI },
    campSpot: { x: -38, z: 138 },
    locations: [
      { id: 'loc_fishing_villages', name: 'The Fishing Villages', description: 'Shore communities where Kito’s grandmother’s family settled after fleeing the Third Family’s destruction.', x: -14, z: 126 },
      { id: 'loc_ferry_route', name: 'The Ferry Pier', description: 'Central transport hub connecting shoreline villages to the island stronghold.', x: 18, z: 112 },
      { id: 'loc_island_of_ancients', name: 'The Island of the Ancients', description: 'Ruin-covered island in the lake center where the Keeper tradition began and the Keepers’ Testament rests.', x: 0, z: -18, enterable: true, interiorSummary: 'Ancient mossy Keeper sanctuary holding the Keepers’ Testament Echo Stone.' },
      { id: 'loc_drowned_city', name: 'The Drowned City', description: 'Submerged ancient stronghold destroyed during the original Sundering, guarded by the Lake Monster.', x: 76, z: -76, enterable: true, interiorSummary: 'Flooded stone colonnade lit by bioluminescent Echo Stones.' },
    ],
    npcs: [
      { id: 'npc_captain_achieng', name: 'Captain Achieng', role: 'Lake Ferry Captain', x: 14, z: 116, accentColor: '#22d3ee', dialogue: 'My ferry cuts straight to the Island of the Ancients. Just respect the Lake Monster—it guards what’s beneath.' },
      { id: 'npc_ziwa_elders', name: 'The Lake Elders (Ziwa)', role: 'Third Family Descendants', x: -20, z: 124, accentColor: '#34d399', dialogue: 'Kito’s grandmother was one of us. She carried the lake’s warning inside her stone.', factionId: 'third_family_descendants' },
    ],
    travelGates: [
      { id: 'gate_ziwa_to_nyika', targetRegionId: 'nyika', mode: 'road', label: 'East Track → The Nyika', x: 162, z: 118 },
      { id: 'gate_ziwa_to_bandari', targetRegionId: 'bandari', mode: 'ferry', label: 'Ferry / Coastal Link → Bandari', x: 120, z: 148 },
      { id: 'gate_ziwa_air', targetRegionId: 'mji_mkuu', mode: 'air', label: 'Lake Airstrip → Mji Mkuu', x: -112, z: 142 },
    ],
  },
  {
    id: 'bandari',
    name: 'Bandari',
    actIntroduced: 4,
    subtitle: 'Swahili Coastal Port City (Act 4)',
    visualIdentity: 'Whitewashed buildings, narrow Old Town alleys, ancient mosques, massive shipping port, Spice Market, stilt-built Floating City, and colonial Old Fort.',
    gameplayNotes: 'Stealth and social interaction urban port. Intercept the “empty shells” shipment at the Port, visit the Third Family Descendants in the Floating City, and uncover The Architect inside the Old Fort tunnels.',
    weatherPatternLabel: 'Hot, humid, occasional monsoons',
    defaultWeather: 'clear',
    secondaryWeather: 'monsoon',
    weatherHazardNote: 'Monsoons reduce coastal visibility.',
    skyDayHex: '#5ca9d6',
    fogHex: '#a3cde2',
    accentColor: '#14b8a6',
    bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 },
    spawn: { x: -130, z: -20, yaw: Math.PI * 0.5 },
    campSpot: { x: -138, z: 72 },
    locations: [
      { id: 'loc_bandari_old_town', name: 'The Old Town', description: 'Historic Swahili core with carved wooden doors, mosques, and narrow courtyards.', x: -46, z: -28 },
      { id: 'loc_port_of_bandari', name: 'The Port of Bandari', description: 'Massive shipping port where Nyota exports Echo Stones and “empty shells” labeled as industrial minerals.', x: 86, z: -12 },
      { id: 'loc_spice_market', name: 'The Spice Market', description: 'Bustling coastal market where you can buy spices—and secrets from the Old Women.', x: -34, z: 26 },
      { id: 'loc_floating_city', name: 'The Floating City', description: 'Informal settlement built on stilts over the water where the true Third Family descendants live.', x: 42, z: 98 },
      { id: 'loc_old_fort', name: 'The Old Fort & Tunnels', description: 'Colonial fort concealing escape tunnels dug by the Third Family—and the Architect plans for the Silencer.', x: -96, z: -96, enterable: true, interiorSummary: 'Coral-stone tunnel vaults leading beneath the port toward Nyota’s secret dock.' },
    ],
    npcs: [
      { id: 'npc_salim', name: 'Salim', role: 'Fisherman & Smuggler (40s)', x: -6, z: 54, accentColor: '#2dd4bf', dialogue: 'Nyota isn’t just exporting stones from that port, friend. My boat is ready when you are.', factionId: 'bandari_community' },
      { id: 'npc_spice_queen', name: 'The Spice Queen', role: 'Leader of the Old Women', x: -30, z: 32, accentColor: '#f59e0b', dialogue: 'We waited decades for a Keeper to walk into the Spice Market. Go to the Floating City—they hold the Testimony.', factionId: 'bandari_community' },
      { id: 'npc_port_manager', name: 'The Port Manager', role: 'Corrupt Nyota Official', x: 82, z: -18, accentColor: '#ef4444', dialogue: 'The coup is scheduled for the next full moon. Three weeks until the Silencer wakes!', factionId: 'nyota_corp' },
      { id: 'npc_third_family_heirs', name: 'Third Family Descendants', role: 'Last True Heirs', x: 46, z: 94, accentColor: '#38bdf8', dialogue: 'Touch the Last Keeper’s stone inside our shrine. You must see what your father really did.', factionId: 'third_family_descendants' },
    ],
    travelGates: [
      { id: 'gate_bandari_to_mji', targetRegionId: 'mji_mkuu', mode: 'road', label: 'Coastal Highway → Mji Mkuu', x: -168, z: -20 },
      { id: 'gate_bandari_to_ziwa', targetRegionId: 'ziwa_kubwa', mode: 'ferry', label: 'Salim’s Boat / Ferry → Ziwa Kubwa', x: 58, z: 124 },
    ],
  },
  {
    id: 'northern_frontier',
    name: 'The Northern Frontier',
    actIntroduced: 5,
    subtitle: '20–30 Years Ago (Echo Stone Flashback Only)',
    visualIdentity: 'Barren desolate borderland, ruined buildings, drifting ash, and haunting memories of the genocide where the Third Family was destroyed.',
    gameplayNotes: 'Accessible exclusively through Echo Stone flashbacks from the Heart of the Mountain. Holds the Witness Stone and the Last Keeper’s Testament.',
    weatherPatternLabel: 'Barren dusk & ash',
    defaultWeather: 'ash',
    secondaryWeather: 'sandstorm',
    weatherHazardNote: 'Somber memory resonance — time stands frozen in the past.',
    skyDayHex: '#4f3a36',
    fogHex: '#5c4640',
    accentColor: '#f87171',
    isFlashbackOnly: true,
    bounds: { minX: -160, maxX: 160, minZ: -160, maxZ: 160 },
    spawn: { x: 0, z: 108, yaw: Math.PI },
    locations: [
      { id: 'loc_tf_stronghold', name: 'The Third Family’s Stronghold', description: 'The original home of the Echo Keepers, now destroyed. Echo Stones preserve the full memory of the night it fell.', x: 0, z: 10 },
      { id: 'loc_mbele_camp', name: 'The Mbele Camp', description: 'The original Mbele family’s base of operations during the destruction.', x: -78, z: -38 },
      { id: 'loc_mass_grave', name: 'The Mass Grave', description: 'Where the Third Family’s Keepers were buried—not as remains, as Echo Stones.', x: 74, z: -42 },
      { id: 'loc_the_testament', name: 'The Testament Shrine', description: 'The final message from the Last Keeper, recorded in the Witness Stone.', x: 0, z: -96, enterable: true, interiorSummary: 'Quiet basalt shrine where the Last Keeper records the truth of the genocide.' },
    ],
    npcs: [
      { id: 'npc_young_david', name: 'Young David Wanjiru', role: 'Defected Mbele Officer (30 yrs ago)', x: -24, z: 22, accentColor: '#93c5fd', dialogue: 'I can’t stand by and watch this happen. Run—take the children south! I’ll carry this guilt for the rest of my life.' },
      { id: 'npc_last_keeper', name: 'The Last Keeper', role: 'Leader of the Third Family', x: 0, z: -90, accentColor: '#38bdf8', dialogue: 'Record everything in the Witness Stone, Juma. So the world can never forget what was done here.', factionId: 'third_family_descendants' },
      { id: 'npc_general_mbele', name: 'General Mbele', role: 'Victor’s Father · Architect', x: -72, z: -32, accentColor: '#dc2626', dialogue: 'No records. No survivors. No Third Family.', factionId: 'mbele_family' },
    ],
    travelGates: [
      { id: 'gate_frontier_return', targetRegionId: 'mount_nyota', mode: 'echo_flashback', label: 'Return from Memory → Heart of the Mountain', x: 0, z: 122 },
    ],
  },
] as const;

export interface FactionDef {
  id: FactionId;
  name: string;
  description: string;
  alwaysNegative?: boolean;
  defaultRep: number;
  accentColor: string;
}

export const ECHOES_FACTIONS: readonly FactionDef[] = [
  { id: 'mbele_family', name: 'The Mbele Family', description: 'The primary antagonist faction.', alwaysNegative: true, defaultRep: -100, accentColor: '#ef4444' },
  { id: 'omondi_family', name: 'The Omondi Family', description: 'Malik’s family. Reputation is affected by the player’s choices.', defaultRep: 10, accentColor: '#38bdf8' },
  { id: 'third_family_descendants', name: 'The Third Family Descendants', description: 'The last true heirs. Reputation is earned through quests.', defaultRep: 20, accentColor: '#a78bfa' },
  { id: 'nyota_corp', name: 'The Nyota Corporation', description: 'The corporate entity behind the Mbele family.', alwaysNegative: true, defaultRep: -100, accentColor: '#dc2626' },
  { id: 'liberation_front', name: 'The Liberation Front', description: 'Nadia’s organization. Reputation is earned through quests.', defaultRep: 15, accentColor: '#10b981' },
  { id: 'ilmuran_people', name: 'The Ilmuran People', description: 'The Rift nomads. Reputation is earned through quests.', defaultRep: 0, accentColor: '#f97316' },
  { id: 'maasai', name: 'The Maasai', description: 'The Nyika pastoralists. Reputation is earned through quests.', defaultRep: 0, accentColor: '#eab308' },
  { id: 'bandari_community', name: 'The Bandari Community', description: 'The coastal people. Reputation is earned through quests.', defaultRep: 0, accentColor: '#14b8a6' },
] as const;

export interface EchoAbilityDef {
  id: EchoAbilityId;
  name: string;
  description: string;
  energyCost: number;
  accentColor: string;
}

export const ECHOES_ABILITIES: readonly EchoAbilityDef[] = [
  { id: 'echo_vision', name: 'Echo Vision', description: 'Touch an Echo Stone to see a memory. The memory is fully rendered—explore it, interact with it, and learn from it.', energyCost: 0, accentColor: '#60a5fa' },
  { id: 'echo_pulse', name: 'Echo Pulse', description: 'Send out a pulse of energy that reveals the “echoes” of the area—ghostly outlines of past structures, paths, and people.', energyCost: 20, accentColor: '#38bdf8' },
  { id: 'echo_listening', name: 'Echo Listening', description: 'Focus on a specific object to hear its memory. The object must be “charged” with Echo energy.', energyCost: 30, accentColor: '#a78bfa' },
  { id: 'echo_weaving', name: 'Echo Weaving', description: 'Combine multiple Echo Stones to create new memories. Used for puzzles and story revelations.', energyCost: 40, accentColor: '#f3b444' },
] as const;

export interface EpisodeChoiceDef {
  id: string;
  prompt: string;
  options: Array<{
    id: string;
    label: string;
    effectNote: string;
    factionDeltas?: Partial<Record<FactionId, number>>;
    regionDeltas?: Partial<Record<RegionId, number>>;
  }>;
}

export interface EpisodeDef {
  episodeNumber: number;
  id: string;
  code: string;
  act: 1 | 2 | 3 | 4 | 5;
  title: string;
  setting: string;
  runtime: string;
  regionId: RegionId;
  targetPos: { x: number; z: number };
  summary: string;
  keyScenes: string[];
  objectives: string[];
  newCharacters: string[];
  locationsUnlocked: string[];
  echoStonesCount: string;
  echoStoneIds?: string[];
  vehicles: string[];
  keyChoice: EpisodeChoiceDef | null;
  sideContentUnlocked: string;
  unlocksRegions?: RegionId[];
  unlocksVehicles?: string[];
  unlocksEchoAbility?: EchoAbilityId;
  setsMartialLaw?: boolean;
}

export const ECHOES_EPISODES: readonly EpisodeDef[] = [
  // ================= ACT 1: THE CITY =================
  {
    episodeNumber: 1,
    id: 'ep01_arrival',
    code: 'EP-01',
    act: 1,
    title: 'Arrival',
    setting: 'Central Station, CBD',
    runtime: '~45 min',
    regionId: 'mji_mkuu',
    targetPos: { x: 48, z: 112 },
    summary: 'Juma arrives in Mji Mkuu with a backpack, 5,000 KSh, and a name: Malik Omondi. The city overwhelms him. He finds a cheap hostel near the station and spends his first night listening to the city outside his window. In the morning, he walks to Central Station Café, where he meets Malik—a silver-haired man who looks at him like he’s seen a ghost.',
    keyScenes: [
      'Opening cinematic: Juma’s bus enters the city limits. Title card: “Mji Mkuu — 2031”.',
      'The Hostel: Juma checks into a cramped room. Basic movement and interaction.',
      'The Café: Juma meets Malik. Malik reveals he knew Juma’s father and explains the Echo Stones and the “Listening.”',
      'The First Echo: Malik gives Juma David’s Echo Stone. Vision: young David Wanjiru holding the stone says: “Find the Keepers. They will show you the way.”',
    ],
    objectives: ['Navigate the city (tutorial)', 'Find Central Station Café', 'Meet Malik', 'Touch the first Echo Stone', 'Return to the hostel'],
    newCharacters: ['Malik Omondi'],
    locationsUnlocked: ['CBD (Central Station, Café, Hostel)'],
    echoStonesCount: '1 (David’s Stone — gives the “Find the Keepers” vision)',
    echoStoneIds: ['es_david_first_stone'],
    vehicles: ['None'],
    keyChoice: null,
    sideContentUnlocked: 'Exploration of the CBD. Collectibles (city lore), photography spots.',
    unlocksEchoAbility: 'echo_vision',
  },
  {
    episodeNumber: 2,
    id: 'ep02_place_to_call_home',
    code: 'EP-02',
    act: 1,
    title: 'A Place to Call Home',
    setting: 'Mji Mkuu — Kilimani, Eastlands, Pwani',
    runtime: '~60 min',
    regionId: 'mji_mkuu',
    targetPos: { x: 244, z: 110 },
    summary: 'Malik gives Juma three options for housing: a cheap apartment in Eastlands, a shared house in Pwani, or a small room in Kilimani. Each option costs different money and leads to different quests.',
    keyScenes: [
      'The Housing Market: Visits to potential homes, each landlord with a personality.',
      'The Neighbors: Eastlands (Mama Njeri), Pwani (Baba Rashid), or Kilimani (Amina Hassan early).',
      'The First Night: Distinct atmosphere, ambient sounds, and internal monologue.',
    ],
    objectives: ['Visit all three properties', 'Choose a home', 'Move in', 'Complete the neighborhood introduction'],
    newCharacters: ['Mama Njeri', 'Baba Rashid', 'Amina Hassan (early)'],
    locationsUnlocked: ['Kilimani, Eastlands, Pwani (expanded areas)'],
    echoStonesCount: 'Optional 1 (in Eastlands: David’s memory of the neighborhood)',
    echoStoneIds: ['es_ep02_eastlands_optional'],
    vehicles: ['None (still on foot)'],
    keyChoice: {
      id: 'choice_ep02_home',
      prompt: 'Choose Juma’s first home in Mji Mkuu (all three paths converge by Act 2).',
      options: [
        { id: 'eastlands', label: 'Cheap apartment in Eastlands (Mama Njeri)', effectNote: 'Vibrant community, lowest rent.', factionDeltas: { liberation_front: 10 }, regionDeltas: { mji_mkuu: 5 } },
        { id: 'pwani', label: 'Shared house in Pwani (Baba Rashid)', effectNote: 'Swahili coastal neighborhood & secrets.', factionDeltas: { bandari_community: 10 }, regionDeltas: { mji_mkuu: 5 } },
        { id: 'kilimani', label: 'Small room in Kilimani (near Amina Hassan)', effectNote: 'Young professionals district.', regionDeltas: { mji_mkuu: 5 } },
      ],
    },
    sideContentUnlocked: 'Neighborhood exploration, side quests from neighbors, local shops, food vendors.',
    unlocksEchoAbility: 'echo_pulse',
  },
  {
    episodeNumber: 3,
    id: 'ep03_the_garage',
    code: 'EP-03',
    act: 1,
    title: 'The Garage',
    setting: 'Enterprise District, Kito’s Garage',
    runtime: '~50 min',
    regionId: 'mji_mkuu',
    targetPos: { x: 186, z: -24 },
    summary: 'Malik recommends Kito’s Garage in Enterprise. Juma meets Kito—a young mechanic and Third Family descendant—who gives Juma a beat-up car and his grandmother’s Echo Stone.',
    keyScenes: [
      'The Garage: Kito is working on a matatu and says he has been expecting Juma.',
      'The Car: Kito gives Juma an old car and teaches driving mechanics.',
      'The Echo Stone: Vision of Kito’s grandmother fleeing a burning village: “Find the Drowned City. That’s where they hid everything.”',
      'The First Drive: Drive through Enterprise learning handling and traffic.',
    ],
    objectives: ['Visit Kito’s Garage', 'Get a vehicle', 'Touch the second Echo Stone', 'Drive through Enterprise'],
    newCharacters: ['Kito'],
    locationsUnlocked: ['Enterprise District'],
    echoStonesCount: '1 (Kito’s Grandmother’s Stone — points to Ziwa Kubwa in Act 3)',
    echoStoneIds: ['es_kito_grandmother_stone'],
    vehicles: ['Juma’s Car (beat-up sedan; customizable later)'],
    keyChoice: null,
    sideContentUnlocked: 'Vehicle customization (at Kito’s Garage), vehicle-based side missions (deliveries, races).',
    unlocksVehicles: ['juma_car'],
  },
  {
    episodeNumber: 4,
    id: 'ep04_the_journalist',
    code: 'EP-04',
    act: 1,
    title: 'The Journalist',
    setting: 'Westlands, Upper Hill',
    runtime: '~55 min',
    regionId: 'mji_mkuu',
    targetPos: { x: -210, z: -120 },
    summary: 'Juma intervenes when Amina Hassan is harassed in Westlands. Amina investigates mysterious deaths tied to “memory gaps” and Echo Stones—including David Wanjiru’s disappearance five years ago.',
    keyScenes: [
      'The Incident: Juma intervenes in a Westlands alley (melee combat tutorial).',
      'The Investigation: Amina’s apartment map links deaths to Echo Stone sites.',
      'The Connection: File on David Wanjiru dated five years ago notes “anomalous stone activity.”',
      'The Lead: A Nyota Corporation contact in Upper Hill.',
    ],
    objectives: ['Investigate Westlands', 'Meet Amina', 'Learn the memory gap theory', 'Follow the lead to Upper Hill'],
    newCharacters: ['Amina Hassan'],
    locationsUnlocked: ['Westlands, Upper Hill'],
    echoStonesCount: 'Optional 2 (in Westlands: a memory of the deaths)',
    echoStoneIds: ['es_ep04_westlands_1', 'es_ep04_westlands_2'],
    vehicles: ['Juma’s Car (expanded use)'],
    keyChoice: {
      id: 'choice_ep04_trust_amina',
      prompt: 'How much does Juma trust Amina Hassan with what he knows?',
      options: [
        { id: 'tell_all', label: 'Tell Amina everything', effectNote: 'Deepens trust and accelerates her investigation.', factionDeltas: { liberation_front: 10 } },
        { id: 'stay_guarded', label: 'Hold back Echo Stone secrets for now', effectNote: 'Protects the Keepers while keeping her as a lead.' },
      ],
    },
    sideContentUnlocked: 'Investigation side quests (memory gap victims), Westlands nightlife, Upper Hill espionage.',
  },
  {
    episodeNumber: 5,
    id: 'ep05_the_first_stone',
    code: 'EP-05',
    act: 1,
    title: 'The First Stone',
    setting: 'Upper Hill — Nyota Tower',
    runtime: '~70 min',
    regionId: 'mji_mkuu',
    targetPos: { x: -332, z: 262 },
    summary: 'Juma and Amina infiltrate Nyota Tower and discover the hidden “Memory Lab.” Caught and brought before Victor Mbele, they are extracted by Malik, Nadia, and the Liberation Front.',
    keyScenes: [
      'The Infiltration: Enter Nyota Tower as “consultants” (stealth section).',
      'The Memory Lab: Containment chambers holding victims drained into empty shells.',
      'The Capture: Victor Mbele says he is “not the enemy” and “everything will make sense soon.”',
      'The Extraction: Malik, Nadia, and the Liberation Front fight their way out.',
      'The Revelation: Malik reveals David Wanjiru was one of Nyota’s “memory targets.”',
    ],
    objectives: ['Infiltrate Nyota Tower', 'Find the Memory Lab', 'Escape with Malik and Nadia', 'Learn the truth about the Nyota Corporation'],
    newCharacters: ['Nadia Omondi (proper introduction)', 'Victor Mbele (first physical appearance)'],
    locationsUnlocked: ['Nyota Tower (interior)', 'Liberation Front Safehouse (Eastlands)'],
    echoStonesCount: '3 (in the Memory Lab: David’s capture, two other victims)',
    echoStoneIds: ['es_ep05_david_capture', 'es_ep05_victim_1', 'es_ep05_victim_2'],
    vehicles: ['Juma’s Car', 'Nadia’s Motorcycle (temporary)'],
    keyChoice: {
      id: 'choice_ep05_victor_info',
      prompt: 'When Victor Mbele offers information in the capture scene, does Juma accept it?',
      options: [
        { id: 'accept', label: 'Accept Victor’s information', effectNote: 'Affects later interactions with Victor and Nala.' },
        { id: 'refuse', label: 'Refuse Victor’s offer', effectNote: 'Hardens stance against the Mbele family.', factionDeltas: { liberation_front: 10 } },
      ],
    },
    sideContentUnlocked: 'Nyota Tower side area (return with better gear), Liberation Front missions.',
    unlocksRegions: ['nakuru', 'great_rift'],
    unlocksVehicles: ['nadia_motorcycle'],
  },

  // ================= ACT 2: THE ROAD HOME =================
  {
    episodeNumber: 6,
    id: 'ep06_the_road_west',
    code: 'EP-06',
    act: 2,
    title: 'The Road West',
    setting: 'The highway between Mji Mkuu and Nakuru',
    runtime: '~40 min',
    regionId: 'great_rift',
    targetPos: { x: 88, z: -32 },
    summary: 'Juma, Amina, and Malik drive west through the Great Rift escarpment to Nakuru. Malik reveals he once served in the Omondi family’s security forces before resigning to ally with David Wanjiru.',
    keyScenes: [
      'The Departure: Goodbye to Kito, who gives Juma a modified car.',
      'The Drive: Scenic highway through the Great Rift escarpment.',
      'The Conversation: Malik confesses his past in the Omondi security forces and how David was captured.',
      'The Arrival: Reach Nakuru and Juma’s childhood home.',
    ],
    objectives: ['Drive to Nakuru', 'Stop at observation points (optional)', 'Complete the conversation with Malik', 'Arrive at the Wanjiru House'],
    newCharacters: ['None'],
    locationsUnlocked: ['The Great Rift (road)', 'Nakuru (city)'],
    echoStonesCount: 'Optional 1 (Rift Observation Point: young David at the valley edge)',
    echoStoneIds: ['es_ep06_rift_obs'],
    vehicles: ['Juma’s Car (upgraded)'],
    keyChoice: {
      id: 'choice_ep06_amina_feelings',
      prompt: 'At the Rift Observation Point, does Juma share his feelings with Amina?',
      options: [
        { id: 'share', label: 'Open up to Amina', effectNote: 'Strengthens bond with Amina.' },
        { id: 'guarded', label: 'Keep focused on the mission', effectNote: 'Maintains emotional distance.' },
      ],
    },
    sideContentUnlocked: 'The Rift road (optional exploration, photography, time trials).',
    unlocksVehicles: ['kito_truck'],
  },
  {
    episodeNumber: 7,
    id: 'ep07_house_on_the_hill',
    code: 'EP-07',
    act: 2,
    title: 'The House on the Hill',
    setting: 'Nakuru — The Wanjiru House',
    runtime: '~65 min',
    regionId: 'nakuru',
    targetPos: { x: -34, z: -28 },
    summary: 'Juma explores his untouched childhood home. Aunt Wanjiku reveals the Wanjirus are Keepers—descendants of the Third Family. Behind a hidden basement door sits an Echo Stone pointing to the Old Quarry.',
    keyScenes: [
      'The House: Bedroom, kitchen, living room—each holds a childhood Echo Stone memory.',
      'The Study: Locked safe puzzle holding David’s journal investigating Nyota Corporation.',
      'Wanjiku: Reveals the Wanjiru Keeper lineage and destruction of the Third Family.',
      'The Basement: Fist-sized Echo Stone reveals: “You’re not the only Keeper. Find the Old Quarry.”',
    ],
    objectives: ['Explore the Wanjiru House', 'Find the safe combination', 'Read David’s journal', 'Meet Wanjiku', 'Access the basement', 'Touch the Basement Echo Stone'],
    newCharacters: ['Wanjiku Wanjiru'],
    locationsUnlocked: ['Wanjiru House (interior)'],
    echoStonesCount: '5 (house memories) + 1 (basement)',
    echoStoneIds: ['es_ep07_house_1', 'es_ep07_house_2', 'es_ep07_house_3', 'es_ep07_house_4', 'es_ep07_house_5', 'es_ep07_basement'],
    vehicles: ['Juma’s Car'],
    keyChoice: {
      id: 'choice_ep07_tell_wanjiku',
      prompt: 'How much does Juma tell Aunt Wanjiku about what he found in Mji Mkuu?',
      options: [
        { id: 'full_truth', label: 'Tell Wanjiku everything', effectNote: 'Earns deeper family trust.', factionDeltas: { third_family_descendants: 10 }, regionDeltas: { nakuru: 10 } },
        { id: 'partial', label: 'Hold some details back', effectNote: 'Cautious until all secrets are revealed.' },
      ],
    },
    sideContentUnlocked: 'Nakuru town exploration (vendors, market, school), Wanjiku’s side quests.',
    unlocksEchoAbility: 'echo_listening',
  },
  {
    episodeNumber: 8,
    id: 'ep08_the_old_quarry',
    code: 'EP-08',
    act: 2,
    title: 'The Old Quarry',
    setting: 'Nakuru — The Old Quarry',
    runtime: '~70 min',
    regionId: 'nakuru',
    targetPos: { x: -124, z: -96 },
    summary: 'Juma and Wanjiku explore the Old Quarry, finding a hidden chamber behind a waterfall holding the Mji Accord records in the Third Family’s language.',
    keyScenes: [
      'The Quarry: Haunted expanse glowing with Echo Stones.',
      'The Hidden Chamber: Waterfall cave holding a stone altar and the Mji Accord records.',
      'The Vision: David Wanjiru weeping: “I’m sorry. I didn’t know. I didn’t know.”',
      'The Memory: Wanjiku recalls David’s horror turning to resolve to fight Mbele.',
    ],
    objectives: ['Explore the Old Quarry', 'Find the hidden chamber', 'Touch David’s Echo Stone', 'Learn about the Mji Accord'],
    newCharacters: ['None (Naisiae introduced in Episode 9)'],
    locationsUnlocked: ['Old Quarry (major dungeon / exploration area)'],
    echoStonesCount: '10+ (quarry memories)',
    echoStoneIds: ['es_ep08_quarry_david', 'es_ep08_quarry_1', 'es_ep08_quarry_2'],
    vehicles: ['Juma’s Car'],
    keyChoice: {
      id: 'choice_ep08_mji_accord_records',
      prompt: 'Does Juma destroy the Mji Accord records to protect the Third Family’s secrets, or keep them to expose the truth?',
      options: [
        { id: 'keep', label: 'Keep the records to expose the truth', effectNote: 'Preserves evidence for translation by Naisiae.', factionDeltas: { third_family_descendants: 10 } },
        { id: 'destroy', label: 'Destroy the original records (retain Echo memory)', effectNote: 'Protects surviving descendants from exposure.' },
      ],
    },
    sideContentUnlocked: 'Quarry exploration (optional Echo Stones), waterfall chamber puzzle.',
  },
  {
    episodeNumber: 9,
    id: 'ep09_the_glyphs',
    code: 'EP-09',
    act: 2,
    title: 'The Glyphs',
    setting: 'The Great Rift — Ilmuran Camp',
    runtime: '~65 min',
    regionId: 'great_rift',
    targetPos: { x: 22, z: 78 },
    summary: 'Naisiae translates the Mji Accord glyphs: it was not just a land deal, it was a genocide pact signed by BOTH the Mbele and Omondi families. Malik admits he knew and has been trying to atone.',
    keyScenes: [
      'The Camp: Traditional Ilmuran pastoral life.',
      'Naisiae: Reads the Third Family glyphs.',
      'The Translation: The Mji Accord listed Keepers to be erased—signed by Mbele and Omondi heads.',
      'The Confrontation: Malik admits the Omondi family’s guilt and his lifelong atonement.',
    ],
    objectives: ['Travel to the Ilmuran Camp', 'Meet Naisiae', 'Translate the Mji Accord records', 'Confront Malik about the Omondi family’s involvement'],
    newCharacters: ['Naisiae', 'Elder Ololoo'],
    locationsUnlocked: ['Ilmuran Camp (Great Rift)'],
    echoStonesCount: '2 (memories of the Third Family’s destruction)',
    echoStoneIds: ['es_ep09_ilmuran_1', 'es_ep09_ilmuran_2'],
    vehicles: ['Juma’s Car'],
    keyChoice: {
      id: 'choice_ep09_forgive_malik',
      prompt: 'Does Juma forgive Malik for the Omondi family’s role in the Mji Accord?',
      options: [
        { id: 'forgive', label: 'Forgive Malik', effectNote: 'Raises Omondi Family standing (key for Reconciliation ending).', factionDeltas: { omondi_family: 35 }, regionDeltas: { great_rift: 10 } },
        { id: 'withhold', label: 'Keep Malik at arm’s length', effectNote: 'Lowers Omondi Family standing.', factionDeltas: { omondi_family: -20 } },
      ],
    },
    sideContentUnlocked: 'Ilmuran Camp side quests, Rift exploration.',
    unlocksVehicles: ['rift_4x4'],
  },
  {
    episodeNumber: 10,
    id: 'ep10_the_drilling_site',
    code: 'EP-10',
    act: 2,
    title: 'The Drilling Site',
    setting: 'The Great Rift — Abandoned Nyota Drill Site',
    runtime: '~75 min',
    regionId: 'great_rift',
    targetPos: { x: -116, z: -48 },
    summary: 'Dr. Peter Nyong’o reveals that 15 years ago Nyota drilled into a massive underground “stabilizer” that protects Echo Stones from manipulation—and moved it to Mount Nyota.',
    keyScenes: [
      'The Hiding Place: Paranoid geologist Dr. Nyong’o waiting for a Keeper.',
      'The Discovery: Nyota extracted the stabilizer 15 years ago.',
      'The Warning: Drained Echo Stones now fuel memory-erasure tech.',
      'The Mission: Go to Mount Nyota and find the last Keeper, Mzee Baraka.',
    ],
    objectives: ['Find Dr. Nyong’o', 'Learn about the stabilizer', 'Receive the lead to Mount Nyota', 'Prepare for the journey'],
    newCharacters: ['Dr. Peter Nyong’o'],
    locationsUnlocked: ['Nyota Drill Site (Rift dungeon)'],
    echoStonesCount: '3 (memories of the discovery)',
    echoStoneIds: ['es_ep10_drill_1', 'es_ep10_drill_2', 'es_ep10_drill_3'],
    vehicles: ['Juma’s Car'],
    keyChoice: {
      id: 'choice_ep10_dr_nyongo',
      prompt: 'Does Juma offer to take Dr. Peter Nyong’o with him?',
      options: [
        { id: 'bring', label: 'Bring Dr. Nyong’o to safety', effectNote: 'Affects the doctor’s fate.', regionDeltas: { great_rift: 10 } },
        { id: 'leave', label: 'Leave him hidden in the Rift', effectNote: 'He remains underground to watch the drill site.' },
      ],
    },
    sideContentUnlocked: 'The Drill Site dungeon (optional exploration), Rift side quests.',
    unlocksRegions: ['mount_nyota', 'nyika', 'ziwa_kubwa'],
    unlocksEchoAbility: 'echo_weaving',
  },

  // ================= ACT 3: THE WILD =================
  {
    episodeNumber: 11,
    id: 'ep11_the_mountain',
    code: 'EP-11',
    act: 3,
    title: 'The Mountain',
    setting: 'Mount Nyota — Base Camp',
    runtime: '~50 min',
    regionId: 'mount_nyota',
    targetPos: { x: 38, z: 14 },
    summary: 'Juma, Amina, and Naisiae climb Mount Nyota past the misty Cloud Forest and the spectral lion Guardian Beast to reach blind elder Mzee Baraka’s Hermitage.',
    keyScenes: [
      'The Climb: Base Camp to Cloud Forest managing stamina and cold.',
      'The Cloud Forest: Spectral lion Guardian Beast tests Juma’s Echo ability.',
      'The Hermitage: Mzee Baraka knows David and reveals the prophecy.',
    ],
    objectives: ['Travel to Mount Nyota', 'Climb to the Cloud Forest', 'Find Mzee Baraka', 'Learn about the Heart of the Mountain'],
    newCharacters: ['Mzee Baraka', 'Captain Said (mentioned)'],
    locationsUnlocked: ['Mount Nyota (Base Camp, Cloud Forest, Hermitage)'],
    echoStonesCount: '5 (mountain memories)',
    echoStoneIds: ['es_ep11_mtn_1', 'es_ep11_mtn_2', 'es_ep11_mtn_3'],
    vehicles: ['None (on foot)'],
    keyChoice: {
      id: 'choice_ep11_baraka_training',
      prompt: 'Does Juma accept Mzee Baraka’s Keeper training?',
      options: [
        { id: 'accept', label: 'Accept Mzee Baraka’s training', effectNote: 'Boosts Echo Energy and Third Family trust.', factionDeltas: { third_family_descendants: 15 }, regionDeltas: { mount_nyota: 15 } },
        { id: 'decline', label: 'Push straight to the Facility', effectNote: 'Prioritizes speed over Keeper discipline.' },
      ],
    },
    sideContentUnlocked: 'Mountain exploration, Guardian Beast encounters, Echo Stone collection.',
  },
  {
    episodeNumber: 12,
    id: 'ep12_the_facility',
    code: 'EP-12',
    act: 3,
    title: 'The Facility',
    setting: 'Mount Nyota — The Nyota Facility',
    runtime: '~80 min',
    regionId: 'mount_nyota',
    targetPos: { x: -72, z: -44 },
    summary: 'Juma infiltrates the Nyota Facility, learns of the massive “Silencer” weapon, rescues Nala Mbele (Victor’s daughter), and discovers Victor wants a “controlled Sundering.”',
    keyScenes: [
      'The Infiltration: Stealth past patrols using Echo Pulse.',
      'The Operations: Echo Stones shipped to Bandari; energy funneled into the Silencer.',
      'Nala Mbele: Rescued from a holding cell inside the Facility.',
      'The Escape: Echo memory reveals Victor’s controlled Sundering plot.',
    ],
    objectives: ['Infiltrate the Nyota Facility', 'Find Nala Mbele', 'Escape with her', 'Learn about the Silencer'],
    newCharacters: ['Nala Mbele', 'Captain Said'],
    locationsUnlocked: ['Nyota Facility (interior)'],
    echoStonesCount: '7 (facility memories)',
    echoStoneIds: ['es_ep12_fac_victor', 'es_ep12_fac_1', 'es_ep12_fac_2'],
    vehicles: ['None'],
    keyChoice: {
      id: 'choice_ep12_trust_nala',
      prompt: 'Does Juma trust Nala Mbele, Victor’s daughter?',
      options: [
        { id: 'trust', label: 'Trust Nala Mbele', effectNote: 'Enables Nala’s key alliance in Act 5.' },
        { id: 'distrust', label: 'Keep Nala under watch', effectNote: 'Maintains caution regarding the Mbele name.' },
      ],
    },
    sideContentUnlocked: 'Facility side areas (better gear), optional rescues of other prisoners.',
  },
  {
    episodeNumber: 13,
    id: 'ep13_the_baobab',
    code: 'EP-13',
    act: 3,
    title: 'The Baobab',
    setting: 'The Nyika — The Baobab Tree',
    runtime: '~70 min',
    regionId: 'nyika',
    targetPos: { x: 0, z: 122 },
    summary: 'Nala leads Juma, Amina, and Naisiae south to the Nyika. Guided by Maasai elder Joseph Ole Lenku and Faith, they touch the car-sized Echo Stone inside the hollow Baobab Tree—witnessing the true origin of the Sundering.',
    keyScenes: [
      'The Journey: Off-road across golden grasslands past wildlife.',
      'The Maasai: Joseph Ole Lenku recognizes the son of the Keeper.',
      'The Baobab: Full cinematic memory of the Sundering.',
      'The Revelation: The Sundering was a weapon created by Nyota Corp; the Third Family shielded the stones while Mbele ensured they flowed.',
    ],
    objectives: ['Travel to the Nyika', 'Meet the Maasai', 'Access the Baobab Tree', 'Learn the truth about the Sundering'],
    newCharacters: ['Joseph Ole Lenku', 'Faith'],
    locationsUnlocked: ['The Nyika (Baobab Tree, Maasai homesteads)'],
    echoStonesCount: '1 (largest in the world — full cinematic sequence)',
    echoStoneIds: ['es_ep13_baobab_sundering'],
    vehicles: ['Juma’s Car (off-road)'],
    keyChoice: {
      id: 'choice_ep13_tell_sund_truth',
      prompt: 'Does Juma tell his companions the full truth about the Sundering?',
      options: [
        { id: 'tell', label: 'Tell everyone the truth', effectNote: 'Earns deep Maasai and companion trust.', factionDeltas: { maasai: 20 }, regionDeltas: { nyika: 15 } },
        { id: 'hide', label: 'Carry the truth alone for now', effectNote: 'Avoids panic among companions.' },
      ],
    },
    sideContentUnlocked: 'Nyika exploration, wildlife encounters, Maasai side quests, Rock Art sites.',
    unlocksVehicles: ['plane'],
  },
  {
    episodeNumber: 14,
    id: 'ep14_the_drowned_city',
    code: 'EP-14',
    act: 3,
    title: 'The Drowned City',
    setting: 'Ziwa Kubwa — The Lake',
    runtime: '~85 min',
    regionId: 'ziwa_kubwa',
    targetPos: { x: 76, z: -76 },
    summary: 'Captain Achieng ferries Juma across Ziwa Kubwa past the Lake Monster to the submerged Drowned City—uncovering that the conflict between Mbele, Omondi, and the Third Family was always part of the plan.',
    keyScenes: [
      'The Lake: Navigate by ferry; encounter the Lake Monster (befriend or fight).',
      'The Dive: Explore submerged ruins and statues.',
      'The Stronghold: Original Keepers’ records of the Sundering.',
      'The Truth: Scientists created the Sundering to “reset” the world; Omondi was created to ensure the Third Family fell.',
    ],
    objectives: ['Travel to Ziwa Kubwa', 'Meet Captain Achieng', 'Dive into the Drowned City', 'Learn the truth about the Sundering'],
    newCharacters: ['Captain Achieng', 'The Lake Monster'],
    locationsUnlocked: ['Ziwa Kubwa (lake, fishing villages, Drowned City)'],
    echoStonesCount: '10+ (Drowned City memories)',
    echoStoneIds: ['es_ep14_drowned_stronghold', 'es_ep14_drowned_1', 'es_ep14_drowned_2'],
    vehicles: ['Ferry', 'Boats'],
    keyChoice: {
      id: 'choice_ep14_lake_monster',
      prompt: 'Does Juma try to befriend the Lake Monster guarding the Drowned City?',
      options: [
        { id: 'befriend', label: 'Befriend the Lake Monster via Echo resonance', effectNote: 'Peaceful passage; remembered in the endings.', factionDeltas: { third_family_descendants: 15 }, regionDeltas: { ziwa_kubwa: 15 } },
        { id: 'fight', label: 'Fight the Lake Monster', effectNote: 'Proves combat strength to claim the stronghold.' },
      ],
    },
    sideContentUnlocked: 'Lake exploration, underwater caves, fishing villages.',
    unlocksVehicles: ['boat', 'ferry'],
  },
  {
    episodeNumber: 15,
    id: 'ep15_keepers_testament',
    code: 'EP-15',
    act: 3,
    title: 'The Keepers’ Testament',
    setting: 'Ziwa Kubwa — The Island of the Ancients',
    runtime: '~60 min',
    regionId: 'ziwa_kubwa',
    targetPos: { x: 0, z: -18 },
    summary: 'On the Island of the Ancients, Juma discovers the Keepers’ Testament: returning the stabilizer to the Heart of the Mountain will consume the Keeper, turning them into the living Heart forever.',
    keyScenes: [
      'The Island: Ancient Keeper ruins.',
      'The Testament: “The Heart must be guarded. The stabilizer must be returned. The Keeper must become the Heart. This is the sacrifice.”',
      'The Decision: Juma learns the cost of saving the world.',
    ],
    objectives: ['Find the Island of the Ancients', 'Read the Keepers’ Testament', 'Learn the cost of saving the world'],
    newCharacters: ['None (the last Keeper, via Echo Stone)'],
    locationsUnlocked: ['Island of the Ancients (Ziwa Kubwa)'],
    echoStonesCount: '3 (Testament memories)',
    echoStoneIds: ['es_ep15_testament_1', 'es_ep15_testament_2', 'es_ep15_testament_3'],
    vehicles: ['Ferry', 'Juma’s Car'],
    keyChoice: {
      id: 'choice_ep15_tell_sacrifice',
      prompt: 'Does Juma tell his companions about the sacrifice required by the Heart?',
      options: [
        { id: 'tell', label: 'Tell companions about the sacrifice', effectNote: 'Required condition for “The Survivor” ending.' },
        { id: 'keep_secret', label: 'Keep the sacrifice secret', effectNote: 'Proceeds toward “The Keeper’s Sacrifice.”' },
      ],
    },
    sideContentUnlocked: 'Island sanctuary exploration.',
    unlocksRegions: ['bandari'],
  },

  // ================= ACT 4: THE COAST =================
  {
    episodeNumber: 16,
    id: 'ep16_the_port',
    code: 'EP-16',
    act: 4,
    title: 'The Port',
    setting: 'Bandari — The Port, The Old Town',
    runtime: '~65 min',
    regionId: 'bandari',
    targetPos: { x: 86, z: -12 },
    summary: 'Juma meets smuggler Salim and the Old Women of the Spice Market, then infiltrates the Port of Bandari to discover containers packed with both Echo Stones and “empty shells”—victims of the Silencer.',
    keyScenes: [
      'The Port: Stealth infiltration through shipping containers.',
      'The Old Town: Old Women of the Spice Market recognize the Keeper.',
      'The Shipment: Containers labeled “industrial minerals” carry Echo Stones and empty shells.',
    ],
    objectives: ['Travel to Bandari', 'Meet Salim', 'Infiltrate the port', 'Find the shipment', 'Learn about the “empty shells”'],
    newCharacters: ['Salim', 'The Old Women of the Spice Market'],
    locationsUnlocked: ['Bandari (Port, Old Town, Spice Market)'],
    echoStonesCount: '2 (Old Town memories)',
    echoStoneIds: ['es_ep16_oldtown_1', 'es_ep16_oldtown_2'],
    vehicles: ['Boat (Salim’s)', 'Juma’s Car'],
    keyChoice: {
      id: 'choice_ep16_rescue_shells',
      prompt: 'Does Juma try to rescue the “empty shells” inside the port containers?',
      options: [
        { id: 'rescue', label: 'Rescue the empty shells', effectNote: 'Major Bandari reputation boost.', factionDeltas: { bandari_community: 25 }, regionDeltas: { bandari: 20 } },
        { id: 'stealth_exit', label: 'Leave quietly to preserve cover', effectNote: 'Focuses strictly on tracking the shipment.' },
      ],
    },
    sideContentUnlocked: 'Bandari exploration, Salim’s smuggling missions, Spice Market info network.',
  },
  {
    episodeNumber: 17,
    id: 'ep17_the_third_family',
    code: 'EP-17',
    act: 4,
    title: 'The Third Family',
    setting: 'Bandari — The Old Town, The Floating City',
    runtime: '~70 min',
    regionId: 'bandari',
    targetPos: { x: 46, z: 94 },
    summary: 'In Bandari’s stilt-built Floating City, the true Third Family descendants show Juma the Last Keeper’s Echo Stone: young David Wanjiru wasn’t just a witness to the genocide—he was a Mbele soldier who defected.',
    keyScenes: [
      'The Floating City: Stilt houses, walkways, and markets above the sea.',
      'The Descendants: Oral history pointing to the Northern Frontier.',
      'The Testimony: Last Keeper’s Echo Stone reveals young David defecting to save survivors.',
    ],
    objectives: ['Travel to the Floating City', 'Meet the Third Family’s descendants', 'Touch the last Keeper’s Echo Stone', 'Learn the full truth'],
    newCharacters: ['The Third Family’s descendants', 'The Last Keeper (via Echo Stone)'],
    locationsUnlocked: ['The Floating City (Bandari)'],
    echoStonesCount: '1 (last Keeper’s Testimony — full cinematic sequence)',
    echoStoneIds: ['es_ep17_last_keeper_testimony'],
    vehicles: ['Boat'],
    keyChoice: {
      id: 'choice_ep17_accept_david_guilt',
      prompt: 'Does Juma accept his father’s complicated guilt and heroism?',
      options: [
        { id: 'accept', label: 'Accept David’s full humanity', effectNote: 'Deepens Keeper resolve.', factionDeltas: { third_family_descendants: 15 } },
        { id: 'struggle', label: 'Struggle to reconcile his father’s past', effectNote: 'Colors Act 5 reflections.' },
      ],
    },
    sideContentUnlocked: 'Floating City side quests, Third Family’s history.',
  },
  {
    episodeNumber: 18,
    id: 'ep18_the_architect',
    code: 'EP-18',
    act: 4,
    title: 'The Architect',
    setting: 'Bandari — The Old Fort, The Tunnels',
    runtime: '~80 min',
    regionId: 'bandari',
    targetPos: { x: -96, z: -96 },
    summary: 'Beneath the Old Fort, Juma discovers “The Architect” is a coup project: Nyota is selling the Silencer tower to the military to erase Mji Mkuu’s entire memory in three weeks.',
    keyScenes: [
      'The Old Fort: Escape tunnels connecting fort to port.',
      'The Architect: Plans for a massive Silencer tower targeting Mji Mkuu.',
      'The Confrontation: Corrupt Port Manager reveals the coup occurs on the next full moon.',
    ],
    objectives: ['Infiltrate the Old Fort', 'Discover the Architect plans', 'Learn about the coup', 'Confront the Port Manager'],
    newCharacters: ['The Port Manager (confronted)'],
    locationsUnlocked: ['The Old Fort, the Tunnels'],
    echoStonesCount: '2 (tunnel memories)',
    echoStoneIds: ['es_ep18_tunnel_1', 'es_ep18_tunnel_2'],
    vehicles: ['Boat'],
    keyChoice: {
      id: 'choice_ep18_port_manager',
      prompt: 'Does Juma kill the Port Manager?',
      options: [
        { id: 'spare', label: 'Spare the Port Manager', effectNote: 'Preserves moral standing.', factionDeltas: { bandari_community: 10 } },
        { id: 'kill', label: 'Eliminate the Port Manager', effectNote: 'Cuts a loose end at moral cost.' },
      ],
    },
    sideContentUnlocked: 'The Tunnels (optional exploration), Port Manager’s prison (optional rescue).',
  },
  {
    episodeNumber: 19,
    id: 'ep19_the_return',
    code: 'EP-19',
    act: 4,
    title: 'The Return',
    setting: 'Bandari → Mji Mkuu',
    runtime: '~50 min',
    regionId: 'mji_mkuu',
    targetPos: { x: 256, z: 118 },
    summary: 'Juma returns to a tense Mji Mkuu under rising martial law, gathers Malik, Nadia, Amina, Kito, Nala, and Naisiae at the Liberation Front Safehouse, and splits the team for the final operation.',
    keyScenes: [
      'The Return: Security tightens across Mji Mkuu.',
      'The Gathering: Every ally hears the truth about the coup and the Silencer.',
      'The Plan: Juma/Malik/Nala → Mount Nyota; Nadia/Kito → Silencer; Amina → Herald; Naisiae → Rift.',
    ],
    objectives: ['Return to Mji Mkuu', 'Gather allies', 'Plan the final operation'],
    newCharacters: ['None (all introduced)'],
    locationsUnlocked: ['Mji Mkuu (updated with martial law)'],
    echoStonesCount: 'None',
    vehicles: ['Juma’s Car', 'Nadia’s Motorcycle', 'Kito’s Truck'],
    keyChoice: {
      id: 'choice_ep19_final_plan',
      prompt: 'Which priority leads the final operation against Nyota and the Mbele coup?',
      options: [
        { id: 'heart_first', label: 'Prioritize Mount Nyota & the Heart', effectNote: 'Protects the Echo Stones first.' },
        { id: 'revolution', label: 'Back Nadia & the Liberation Front revolution', effectNote: 'Unlocks “The Revolution” path if Liberation Front reputation is high.', factionDeltas: { liberation_front: 25 } },
      ],
    },
    sideContentUnlocked: 'Final pre-Act-5 city preparations.',
    setsMartialLaw: true,
    unlocksRegions: ['northern_frontier'],
  },

  // ================= ACT 5: THE RECKONING =================
  {
    episodeNumber: 20,
    id: 'ep20_the_heart',
    code: 'EP-20',
    act: 5,
    title: 'The Heart',
    setting: 'Mount Nyota — The Heart of the Mountain',
    runtime: '~90 min',
    regionId: 'mount_nyota',
    targetPos: { x: 0, z: -124 },
    summary: 'Juma, Malik, and Nala reach the glowing Heart of the Mountain. They sabotage the active drill and battle Victor Mbele, who intends to use the Heart to remake the world.',
    keyScenes: [
      'The Climb: Final ascent through ambushes and blizzards.',
      'The Drill: Stealth & combat sabotage.',
      'Victor’s Arrival & Battle: Victor offers Juma a seat beside him; Juma refuses and fights.',
    ],
    objectives: ['Climb to the Heart', 'Sabotage the drill', 'Confront Victor Mbele', 'Defeat him'],
    newCharacters: ['Victor Mbele (full confrontation)'],
    locationsUnlocked: ['The Heart of the Mountain (final dungeon)'],
    echoStonesCount: '10+ (Heart memories)',
    echoStoneIds: ['es_ep20_heart_1', 'es_ep20_heart_2', 'es_ep20_heart_3'],
    vehicles: ['None'],
    keyChoice: {
      id: 'choice_ep20_victor_fate',
      prompt: 'Does Juma kill Victor Mbele at the Heart of the Mountain?',
      options: [
        { id: 'spare_victor', label: 'Spare Victor Mbele', effectNote: 'Required condition for “The Reconciliation” ending (with high Omondi reputation).', factionDeltas: { omondi_family: 15 } },
        { id: 'kill_victor', label: 'Kill Victor Mbele', effectNote: 'Ends Victor’s threat permanently.' },
      ],
    },
    sideContentUnlocked: 'Heart of the Mountain exploration.',
  },
  {
    episodeNumber: 21,
    id: 'ep21_the_stabilizer',
    code: 'EP-21',
    act: 5,
    title: 'The Stabilizer',
    setting: 'Mount Nyota — The Heart of the Mountain',
    runtime: '~60 min',
    regionId: 'mount_nyota',
    targetPos: { x: 0, z: -124 },
    summary: 'Juma places the stabilizer into the Heart of the Mountain. The Echo Stones across the world glow and stabilize as Juma ascends into the living Heart—saying goodbye to Malik, Nala, and Naisiae.',
    keyScenes: [
      'The Return: Stabilizer placed into the crystal.',
      'The Sacrifice: Visions of past, present, and future.',
      'The Goodbye & Ascension: Juma becomes the Heart.',
    ],
    objectives: ['Return the stabilizer', 'Make the sacrifice'],
    newCharacters: ['None'],
    locationsUnlocked: ['None'],
    echoStonesCount: 'None',
    vehicles: ['None'],
    keyChoice: {
      id: 'choice_ep21_goodbye',
      prompt: 'How does Juma say goodbye to Malik, Nala, and Naisiae?',
      options: [
        { id: 'hope', label: '“Remember who we are. Save our city.”', effectNote: 'Inspires hope for the final push.' },
        { id: 'warning', label: '“Never let them rewrite history again.”', effectNote: 'Hardens resolve against the Silencer.' },
      ],
    },
    sideContentUnlocked: 'None.',
  },
  {
    episodeNumber: 22,
    id: 'ep22_the_city',
    code: 'EP-22',
    act: 5,
    title: 'The City',
    setting: 'Mji Mkuu — The CBD, The Liberation Front’s Safehouse',
    runtime: '~80 min',
    regionId: 'mji_mkuu',
    targetPos: { x: 256, z: 118 },
    summary: 'Under martial law, Malik, Nala, and Naisiae fight alongside the rising Liberation Front through Mji Mkuu toward the Silencer while Amina’s exposure spreads by word of mouth.',
    keyScenes: [
      'The Return: Martial law grips Mji Mkuu.',
      'The Exposure: Internet shut down, yet Amina’s Herald story spreads.',
      'The Battle: Team fights through CBD toward Upper Hill.',
    ],
    objectives: ['Return to Mji Mkuu', 'Coordinate the resistance', 'Fight through the city', 'Reach the Silencer'],
    newCharacters: ['None'],
    locationsUnlocked: ['Mji Mkuu (updated with martial law)'],
    echoStonesCount: 'None',
    vehicles: ['Juma’s Car', 'Nadia’s Motorcycle', 'Kito’s Truck'],
    keyChoice: {
      id: 'choice_ep22_resistance_order',
      prompt: 'How should the resistance prioritize the push through Mji Mkuu?',
      options: [
        { id: 'citizens', label: 'Protect neighborhoods & rally citizens first', effectNote: 'Boosts Liberation Front standing.', factionDeltas: { liberation_front: 20 } },
        { id: 'tower_strike', label: 'Strike directly toward the Silencer Tower', effectNote: 'Minimizes time before activation.' },
      ],
    },
    sideContentUnlocked: 'None.',
  },
  {
    episodeNumber: 23,
    id: 'ep23_the_silencer',
    code: 'EP-23',
    act: 5,
    title: 'The Silencer',
    setting: 'Mji Mkuu — The Silencer Tower (in Upper Hill)',
    runtime: '~85 min',
    regionId: 'mji_mkuu',
    targetPos: { x: -332, z: 262 },
    summary: 'Inside the Silencer Tower, Victor activates the backup power to rewrite history—making the world forget the Third Family and Juma. Nala volunteers to stay inside to anchor the counter-signal.',
    keyScenes: [
      'The Tower: Malik, Nala, and Naisiae fight upward.',
      'Victor’s Plan: Rewrite Mji Mkuu’s memory instead of erasing it.',
      'The Counter & Sacrifice: Nala anchors the counter-signal to preserve the city’s memory.',
    ],
    objectives: ['Fight through the Silencer Tower', 'Confront Victor', 'Activate the counter-signal', 'Nala’s sacrifice'],
    newCharacters: ['None'],
    locationsUnlocked: ['The Silencer Tower (final dungeon)'],
    echoStonesCount: 'None',
    vehicles: ['None'],
    keyChoice: {
      id: 'choice_ep23_save_nala',
      prompt: 'Does the team try to save Nala Mbele inside the Silencer Tower?',
      options: [
        { id: 'save_nala', label: 'Try to save Nala', effectNote: 'Required condition for “The Survivor” ending.' },
        { id: 'honor_sacrifice', label: 'Honor Nala’s choice and secure the signal', effectNote: 'Preserves the counter-signal immediately.' },
      ],
    },
    sideContentUnlocked: 'None.',
  },
  {
    episodeNumber: 24,
    id: 'ep24_the_northern_frontier',
    code: 'EP-24',
    act: 5,
    title: 'The Northern Frontier',
    setting: 'The Northern Frontier (via Echo Stone flashback)',
    runtime: '~75 min',
    regionId: 'northern_frontier',
    targetPos: { x: 0, z: -96 },
    summary: 'From inside the dying Heart, Juma travels 30 years into the past to the Northern Frontier. He witnesses the genocide, meets young David defecting to help survivors, and records everything into the Witness Stone.',
    keyScenes: [
      'The Flashback: Arrive 30 years ago in the Northern Frontier.',
      'The Horror: Witness the destruction of the Third Family.',
      'The Witness: Create the Witness Stone—the most powerful Echo Stone ever made.',
      'The Father: Meet young David Wanjiru risking everything to help Keepers escape.',
    ],
    objectives: ['Travel to the Northern Frontier (via Echo Stone)', 'Witness the genocide', 'Record the truth', 'Meet young David'],
    newCharacters: ['Young David Wanjiru', 'General Mbele (Victor’s Father)', 'The Last Keeper'],
    locationsUnlocked: ['The Northern Frontier (via flashback)'],
    echoStonesCount: '1 (the Witness Stone — full cinematic sequence)',
    echoStoneIds: ['es_witness_stone'],
    vehicles: ['None'],
    keyChoice: {
      id: 'choice_ep24_save_last_keeper',
      prompt: 'Does Juma try to save the Last Keeper in the Echo memory?',
      options: [
        { id: 'try_save', label: 'Reach out to save the Last Keeper', effectNote: 'Seals the Witness Stone memory.' },
        { id: 'bear_witness', label: 'Bear silent witness and record every detail', effectNote: 'Preserves complete historical accuracy.' },
      ],
    },
    sideContentUnlocked: 'Optional Northern Frontier Echo Stones.',
  },
  {
    episodeNumber: 25,
    id: 'ep25_long_way_home',
    code: 'EP-25',
    act: 5,
    title: 'The Long Way Home',
    setting: 'Mji Mkuu — The CBD, The City',
    runtime: '~60 min',
    regionId: 'mji_mkuu',
    targetPos: { x: -16, z: -18 },
    summary: 'The coup is stopped. The Nyota Corporation is dismantled. The allies gather at the Heart of the Mountain to honor Juma, then take a final drive through a healing Mji Mkuu under the title card: “Mji Mkuu Ni Yetu Sote.”',
    keyScenes: [
      'The Aftermath: Military stands down; Third Family descendants recognized.',
      'The Memorial: Allies place a stone for Juma at the Heart of the Mountain.',
      'The City: Final drive through Mji Mkuu — “Mji Mkuu Ni Yetu Sote.”',
      'The Post-Credits: A mysterious figure touches the crystal. Juma’s voice: “I’ve been waiting for you.”',
    ],
    objectives: ['Return to Mji Mkuu', 'Attend the memorial', 'Plan for the future'],
    newCharacters: ['None'],
    locationsUnlocked: ['Mji Mkuu (updated)', 'Heart of the Mountain (accessible)'],
    echoStonesCount: 'None',
    vehicles: ['None'],
    keyChoice: null,
    sideContentUnlocked: 'Post-game free roam & Season 1 Epilogue.',
  },
] as const;

export interface EchoesEndingDef {
  id: EchoesEndingId;
  number: 1 | 2 | 3 | 4 | 5 | 6;
  tier: 'default' | 'alternative' | 'secret' | 'true';
  title: string;
  requirementsLabel: string;
  description: string;
  accentColor: string;
}

export const ECHOES_ENDINGS: readonly EchoesEndingDef[] = [
  {
    id: 'ending_keepers_sacrifice',
    number: 1,
    tier: 'default',
    title: 'The Keeper’s Sacrifice',
    requirementsLabel: 'Default Ending',
    description: 'Juma becomes the Heart of the Mountain. The world is saved. The Echo Stones are stabilized. Juma is gone—but he’s also everywhere. The city is free. The truth is revealed. The world begins to heal.',
    accentColor: '#60a5fa',
  },
  {
    id: 'ending_survivor',
    number: 2,
    tier: 'alternative',
    title: 'The Survivor',
    requirementsLabel: 'Requires: Telling companions about the sacrifice + Saving Nala',
    description: 'Juma doesn’t become the Heart. Instead, Nala volunteers to become the Heart. Juma survives. He returns to Mji Mkuu. He continues the fight. He becomes the leader of the new world. The future is uncertain—but it’s also hopeful.',
    accentColor: '#f472b6',
  },
  {
    id: 'ending_revolution',
    number: 3,
    tier: 'alternative',
    title: 'The Revolution',
    requirementsLabel: 'Requires: High Liberation Front reputation + Choosing the Revolution path',
    description: 'Juma and Nadia lead a revolution. The Mbele family is overthrown. The Nyota Corporation is dismantled. The city is rebuilt on new principles. Juma becomes the leader of the new government. The world is changed—but the cost is high. Many lives are lost.',
    accentColor: '#10b981',
  },
  {
    id: 'ending_reconciliation',
    number: 4,
    tier: 'alternative',
    title: 'The Reconciliation',
    requirementsLabel: 'Requires: High Omondi reputation + Sparing Victor',
    description: 'Juma spares Victor. Victor is arrested. The Mbele family is dismantled. Nala takes over the family’s assets and uses them to rebuild the city. Juma and Nala work together to create a new world. The future is uncertain—but it’s also hopeful.',
    accentColor: '#f59e0b',
  },
  {
    id: 'ending_architects_gambit',
    number: 5,
    tier: 'secret',
    title: 'The Architect’s Gambit',
    requirementsLabel: 'Secret Ending — Requires: Finding all Echo Stones + Completing all side content',
    description: 'Juma discovers that the Nyota Corporation’s plan can be reversed. Instead of destroying the Silencer, he can use it to erase the memory of the Mji Accord—to make the world forget the genocide ever happened. The Third Family is restored. The Mbele family is forgotten. The city is free. But the truth is lost.',
    accentColor: '#a78bfa',
  },
  {
    id: 'ending_long_way_home',
    number: 6,
    tier: 'true',
    title: 'The Long Way Home',
    requirementsLabel: 'True Ending — Requires: All previous conditions + Finding the Witness Stone',
    description: 'Juma uses the Witness Stone—the Echo Stone he created in the Northern Frontier—to reveal the full truth of the genocide to the entire world. The city’s memory is preserved. The Third Family is honored. The Mbele family is exposed. Juma becomes the Heart of the Mountain. But he also becomes something more—he becomes the living memory of the world. He can never return to his physical form. But he’s also never truly gone. The world remembers him. The world will always remember.',
    accentColor: '#f3b444',
  },
] as const;

/**
 * Non-playable Season 2 epilogue teaser metadata from pp. 56–57 of the PDF.
 * NEVER activated as a playable campaign.
 */
export const SEASON_2_TEASER_METADATA = {
  playable: false as const,
  title: 'ECHOES OF MJI MKUU: THE DEEPER CUTS',
  teaserLine: '“The Heart is not the only thing that was buried. The world has deeper secrets. And Juma is not the only Keeper.”',
  postCreditsLine: '“I’ve been waiting for you.”',
  closingLines: [
    'Mji Mkuu Ni Yetu Sote.',
    'Mji Mkuu Belongs to Us All.',
    'Now fight for it. Now remember it. Now keep it.',
  ],
} as const;

export interface EchoesVehicleDef {
  id: string;
  name: string;
  description: string;
  acquiredInAct: number;
}

export const ECHOES_VEHICLES: readonly EchoesVehicleDef[] = [
  { id: 'juma_car', name: 'Juma’s Car', description: 'The starting vehicle. Can be upgraded at Kito’s Garage.', acquiredInAct: 1 },
  { id: 'nadia_motorcycle', name: 'Nadia’s Motorcycle', description: 'Fast and agile.', acquiredInAct: 1 },
  { id: 'kito_truck', name: 'Kito’s Truck', description: 'A heavy-duty truck for off-road travel.', acquiredInAct: 2 },
  { id: 'rift_4x4', name: 'The Rift 4x4', description: 'A specialized off-road vehicle.', acquiredInAct: 2 },
  { id: 'boat', name: 'The Boat', description: 'For lake and coastal travel.', acquiredInAct: 3 },
  { id: 'plane', name: 'The Plane', description: 'A small aircraft for regional travel.', acquiredInAct: 3 },
  { id: 'ferry', name: 'The Ferry', description: 'For long-distance water travel.', acquiredInAct: 3 },
] as const;

export interface OptionalBossDef {
  id: string;
  name: string;
  regionId: RegionId;
  x: number;
  z: number;
  maxHp: number;
  description: string;
}

export const ECHOES_OPTIONAL_BOSSES: readonly OptionalBossDef[] = [
  { id: 'boss_guardian_beast', name: 'The Guardian Beast', regionId: 'mount_nyota', x: -34, z: 62, maxHp: 220, description: 'A spectral lion in the Cloud Forest that tests Juma’s Echo abilities.' },
  { id: 'boss_lake_monster', name: 'The Lake Monster', regionId: 'ziwa_kubwa', x: 48, z: -56, maxHp: 260, description: 'An ancient creature that guards the Drowned City. Can be befriended or fought.' },
  { id: 'boss_poacher_leader', name: 'The Poacher Leader', regionId: 'nyika', x: 64, z: 72, maxHp: 180, description: 'A dangerous criminal hunting Echo Stones in the Nyika.' },
  { id: 'boss_facility_chief', name: 'The Facility Security Chief', regionId: 'mount_nyota', x: -78, z: -42, maxHp: 240, description: 'Heavily armed commander inside the Nyota Facility.' },
  { id: 'boss_the_spy', name: 'The Spy', regionId: 'mji_mkuu', x: 142, z: 64, maxHp: 160, description: 'A mole inside Malik’s organization.' },
  { id: 'boss_bunny_crew_leader', name: 'The Bunny Crew Leader', regionId: 'mji_mkuu', x: 212, z: -46, maxHp: 170, description: 'Enterprise smuggling gang leader with a secret.' },
] as const;

export interface RegionalCollectibleDef {
  id: string;
  regionId: RegionId;
  kind: 'echo_stone' | 'glyph' | 'photo' | 'city_lore' | 'regional_lore';
  title: string;
  memoryText: string;
  x: number;
  z: number;
  y?: number;
}

/**
 * Curated canonical Echo Stones, Third Family Glyphs, Historical Photographs,
 * City Lore Documents, and Regional Lore Documents placed across all 8 regions.
 */
export const ECHOES_COLLECTIBLES: readonly RegionalCollectibleDef[] = [
  // Mji Mkuu
  { id: 'es_david_first_stone', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'David’s Echo Stone', memoryText: 'Young David Wanjiru looks straight at Juma: “Find the Keepers. They will show you the way.”', x: 52, z: 112 },
  { id: 'es_ep02_eastlands_optional', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'Eastlands Memory Stone', memoryText: 'David quietly checking on families in Eastlands under the evening streetlights.', x: 248, z: 114 },
  { id: 'es_kito_grandmother_stone', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'Kito’s Grandmother’s Stone', memoryText: 'A woman fleeing a burning village cries out: “Find the Drowned City. That’s where they hid everything.”', x: 190, z: -22 },
  { id: 'es_ep04_westlands_1', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'Westlands Alley Echo', memoryText: 'A victim loses minutes of memory as a blue pulse fades between the towers.', x: -206, z: -116 },
  { id: 'es_ep04_westlands_2', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'Westlands Rooftop Echo', memoryText: 'A silenced courier dropping a torn Nyota manifest.', x: -192, z: -98 },
  { id: 'es_ep05_david_capture', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'David’s Capture (Memory Lab)', memoryText: 'David Wanjiru resisting containment inside the unlisted 55th floor of Nyota Tower.', x: -328, z: 258 },
  { id: 'es_ep05_victim_1', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'Memory Lab Victim I', memoryText: 'A faint voice repeating a child’s name before falling silent.', x: -336, z: 266 },
  { id: 'es_ep05_victim_2', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'Memory Lab Victim II', memoryText: 'A municipal clerk recognizing the erased Third Family signature.', x: -324, z: 270 },
  { id: 'es_kibera_mother', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'Old Kibera Clinic Foundation Stone', memoryText: 'The true record of Juma’s mother’s final night, hidden beneath the clinic floor.', x: 84, z: 214 },
  { id: 'gl_mji_undercity', regionId: 'mji_mkuu', kind: 'glyph', title: 'Undercity Sanctuary Glyph', memoryText: 'Carved marker pointing the Third Family toward the colonial tunnel sanctuary.', x: -10, z: -40 },
  { id: 'ph_mji_accord_copy', regionId: 'mji_mkuu', kind: 'photo', title: 'Photo: Mji Mkuu Groundbreaking', memoryText: 'Archival photo showing two founding families—and one blank chair.', x: -14, z: -16 },
  { id: 'cl_mji_herald_1', regionId: 'mji_mkuu', kind: 'city_lore', title: 'City Lore: Lost Clinic Archive', memoryText: 'Old newspaper clipping noting missing medical records from Kibera.', x: 78, z: 204 },

  // Nakuru
  { id: 'es_ep07_house_1', regionId: 'nakuru', kind: 'echo_stone', title: 'Childhood Bedroom Memory', memoryText: 'Juma as a boy listening to his father hum beside the window.', x: -30, z: -24 },
  { id: 'es_ep07_house_2', regionId: 'nakuru', kind: 'echo_stone', title: 'Family Kitchen Memory', memoryText: 'Warm morning tea and laughter before the years of silence.', x: -38, z: -22 },
  { id: 'es_ep07_house_3', regionId: 'nakuru', kind: 'echo_stone', title: 'Living Room Memory', memoryText: 'David teaching young Juma to listen carefully to the room.', x: -32, z: -32 },
  { id: 'es_ep07_house_4', regionId: 'nakuru', kind: 'echo_stone', title: 'Study Memory', memoryText: 'David locking his journal on the Nyota Corporation inside the safe.', x: -40, z: -30 },
  { id: 'es_ep07_house_5', regionId: 'nakuru', kind: 'echo_stone', title: 'Porch Memory', memoryText: 'Aunt Wanjiku promising to keep the house standing until Juma returns.', x: -28, z: -18 },
  { id: 'es_ep07_basement', regionId: 'nakuru', kind: 'echo_stone', title: 'Wanjiru Basement Stone', memoryText: '“You’re not the only Keeper. There are others. Find the Old Quarry. Everything is there.”', x: -36, z: -36 },
  { id: 'es_ep08_quarry_david', regionId: 'nakuru', kind: 'echo_stone', title: 'David at the Old Quarry', memoryText: 'David weeping over the Mji Accord records: “I’m sorry. I didn’t know. I didn’t know.”', x: -126, z: -98 },
  { id: 'es_ep08_quarry_1', regionId: 'nakuru', kind: 'echo_stone', title: 'Singing Stone I', memoryText: 'A shimmering blue chime recalling the Third Family council.', x: -116, z: -88 },
  { id: 'es_ep08_quarry_2', regionId: 'nakuru', kind: 'echo_stone', title: 'Singing Stone II', memoryText: 'Voices agreeing to guard the stones from misuse.', x: -132, z: -102 },
  { id: 'gl_nakuru_school', regionId: 'nakuru', kind: 'glyph', title: 'Glyph in St. Mary’s Margin', memoryText: 'A Third Family symbol sketched in David’s old history notebook.', x: -76, z: 20 },
  { id: 'ph_nakuru_hotel', regionId: 'nakuru', kind: 'photo', title: 'Photo: Lake View Hotel Meeting', memoryText: 'Blurry 2024 photograph of David meeting an unidentified envoy.', x: 58, z: -46 },
  { id: 'rl_nakuru_market', regionId: 'nakuru', kind: 'regional_lore', title: 'Regional Lore: Vendor Ledger', memoryText: 'Notes recalling David’s quiet visits across Nakuru Central Market.', x: 30, z: 24 },

  // Great Rift
  { id: 'es_ep06_rift_obs', regionId: 'great_rift', kind: 'echo_stone', title: 'Rift Observation Point Echo', memoryText: 'Young David standing at the edge of the escarpment watching the sunrise.', x: 90, z: -28 },
  { id: 'es_ep09_ilmuran_1', regionId: 'great_rift', kind: 'echo_stone', title: 'Ilmuran Memory I', memoryText: 'Nomads sheltering fleeing Third Family families along the cliffs.', x: 20, z: 82 },
  { id: 'es_ep09_ilmuran_2', regionId: 'great_rift', kind: 'echo_stone', title: 'Ilmuran Memory II', memoryText: 'The night riders crossed the northern ridge.', x: 32, z: 88 },
  { id: 'es_ep10_drill_1', regionId: 'great_rift', kind: 'echo_stone', title: 'Drill Discovery I', memoryText: 'The drill bit fracturing against the humming blue stabilizer.', x: -118, z: -54 },
  { id: 'es_ep10_drill_2', regionId: 'great_rift', kind: 'echo_stone', title: 'Drill Discovery II', memoryText: 'Engineers rushing to crate the stabilizer for Mount Nyota.', x: -124, z: -60 },
  { id: 'es_ep10_drill_3', regionId: 'great_rift', kind: 'echo_stone', title: 'Drill Discovery III', memoryText: 'Dr. Nyong’o slipping away into the volcanic cliffs with the blueprints.', x: -112, z: -44 },
  { id: 'gl_rift_cave', regionId: 'great_rift', kind: 'glyph', title: 'Cave of Whispers Glyph', memoryText: 'Sealed covenant carving preserving the true Keeper lineage.', x: -94, z: 98 },
  { id: 'rl_rift_springs', regionId: 'great_rift', kind: 'regional_lore', title: 'Regional Lore: Geothermal Survey', memoryText: 'Field log noting sulfur heat spikes near the singing pools.', x: -14, z: -62 },

  // Mount Nyota
  { id: 'es_ep11_mtn_1', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Cloud Forest Stone I', memoryText: 'Porters descending through snow whispering of the blue summit.', x: -28, z: 68 },
  { id: 'es_ep11_mtn_2', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Cloud Forest Stone II', memoryText: 'A Keeper calming the spectral Guardian Beast with pure resonance.', x: -38, z: 54 },
  { id: 'es_ep11_mtn_3', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Hermitage Memory', memoryText: 'David sitting across from blind Mzee Baraka forty feet above the clouds.', x: 44, z: 8 },
  { id: 'es_ep12_fac_victor', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Victor Mbele’s Memory', memoryText: 'Victor planning a “controlled Sundering” using the Third Family’s stabilizer.', x: -70, z: -46 },
  { id: 'es_ep12_fac_1', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Facility Shipment Log Stone', memoryText: 'Crates bound for Bandari harbor marked “Industrial Minerals.”', x: -66, z: -40 },
  { id: 'es_ep12_fac_2', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Nala’s Cell Echo', memoryText: 'Nala refusing to surrender her father’s private ledger key.', x: -76, z: -48 },
  { id: 'es_ep20_heart_1', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Heart Resonance I', memoryText: 'Ancient chant of the first Keepers sealing the summit crystal.', x: -4, z: -120 },
  { id: 'es_ep20_heart_2', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Heart Resonance II', memoryText: 'A vision of every Echo Stone across Kenya pulsing in unison.', x: 6, z: -122 },
  { id: 'es_ep20_heart_3', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Heart Resonance III', memoryText: 'The memory of David returning to warn the mountain before vanishing.', x: 0, z: -128 },
  { id: 'gl_nyota_base', regionId: 'mount_nyota', kind: 'glyph', title: 'Base Camp Guide Glyph', memoryText: 'Descendant trail marker leading safely through the Cloud Forest.', x: 4, z: 128 },

  // The Nyika
  { id: 'es_ep13_baobab_sundering', regionId: 'nyika', kind: 'echo_stone', title: 'The Baobab Sundering Stone', memoryText: 'The largest Echo Stone in the world reveals the Sundering was a deliberate weapon created by Nyota Corp.', x: 0, z: 122 },
  { id: 'gl_nyika_rockart', regionId: 'nyika', kind: 'glyph', title: 'Nyika Rock Art Glyph', memoryText: 'Ochre painting illustrating the Three Families and the creation of the Stones.', x: 98, z: -30 },
  { id: 'ph_nyika_wildlife', regionId: 'nyika', kind: 'photo', title: 'Photo: Nyika Acacia Dusk', memoryText: 'Golden savannah horizon beneath gathering storm clouds.', x: 26, z: 36 },
  { id: 'rl_nyika_prophecy', regionId: 'nyika', kind: 'regional_lore', title: 'Regional Lore: Maasai Oral Record', memoryText: 'Account of the hollow baobab’s crystal song remembered across generations.', x: -68, z: -42 },

  // Ziwa Kubwa
  { id: 'es_ep14_drowned_stronghold', regionId: 'ziwa_kubwa', kind: 'echo_stone', title: 'Drowned Stronghold Stone', memoryText: 'The Sundering was created to “reset” the world; Mbele, Omondi, and the Third Family were bound by design.', x: 76, z: -76 },
  { id: 'es_ep14_drowned_1', regionId: 'ziwa_kubwa', kind: 'echo_stone', title: 'Drowned Colonnade Echo I', memoryText: 'Children playing along sunlit lakeside steps before the water rose.', x: 68, z: -68 },
  { id: 'es_ep14_drowned_2', regionId: 'ziwa_kubwa', kind: 'echo_stone', title: 'Drowned Colonnade Echo II', memoryText: 'Kito’s grandmother sealing her stone before fleeing east.', x: 82, z: -80 },
  { id: 'es_ep15_testament_1', regionId: 'ziwa_kubwa', kind: 'echo_stone', title: 'Keepers’ Testament I', memoryText: '“The Heart must be guarded.”', x: -4, z: -14 },
  { id: 'es_ep15_testament_2', regionId: 'ziwa_kubwa', kind: 'echo_stone', title: 'Keepers’ Testament II', memoryText: '“The stabilizer must be returned.”', x: 4, z: -16 },
  { id: 'es_ep15_testament_3', regionId: 'ziwa_kubwa', kind: 'echo_stone', title: 'Keepers’ Testament III', memoryText: '“The Keeper must become the Heart. This is the sacrifice.”', x: 0, z: -22 },
  { id: 'gl_ziwa_island', regionId: 'ziwa_kubwa', kind: 'glyph', title: 'Island of the Ancients Glyph', memoryText: 'Original founding emblem of the Echo Keepers.', x: 6, z: -12 },

  // Bandari
  { id: 'es_ep16_oldtown_1', regionId: 'bandari', kind: 'echo_stone', title: 'Bandari Old Town Stone I', memoryText: 'Refugees arriving by dhow under cover of monsoon rain.', x: -44, z: -26 },
  { id: 'es_ep16_oldtown_2', regionId: 'bandari', kind: 'echo_stone', title: 'Bandari Old Town Stone II', memoryText: 'The Spice Market elders passing news silently between stalls.', x: -32, z: 28 },
  { id: 'es_ep17_last_keeper_testimony', regionId: 'bandari', kind: 'echo_stone', title: 'Last Keeper’s Testimony', memoryText: 'Full account of the genocide—and young David Wanjiru defecting to save survivors.', x: 46, z: 94 },
  { id: 'es_ep18_tunnel_1', regionId: 'bandari', kind: 'echo_stone', title: 'Old Fort Tunnel Echo I', memoryText: 'Third Family families escaping underground toward the waiting dhows.', x: -92, z: -92 },
  { id: 'es_ep18_tunnel_2', regionId: 'bandari', kind: 'echo_stone', title: 'Old Fort Tunnel Echo II', memoryText: 'Blueprint echo showing the Silencer tower aimed straight at Mji Mkuu.', x: -100, z: -100 },
  { id: 'ph_bandari_manifest', regionId: 'bandari', kind: 'photo', title: 'Photo: Port Mineral Manifest', memoryText: 'Cargo list revealing human weight discrepancies inside mineral containers.', x: 84, z: -10 },

  // The Northern Frontier (Flashback Only)
  { id: 'es_witness_stone', regionId: 'northern_frontier', kind: 'echo_stone', title: 'The Witness Stone', memoryText: 'The most powerful Echo Stone ever made, recording the complete truth of the genocide so the world can never forget.', x: 0, z: -96 },
  { id: 'es_nf_stronghold', regionId: 'northern_frontier', kind: 'echo_stone', title: 'Stronghold Final Echo', memoryText: 'Lanterns shattering as Keepers shield the children.', x: 2, z: 14 },
  { id: 'es_nf_mbele_camp', regionId: 'northern_frontier', kind: 'echo_stone', title: 'Mbele Camp Echo', memoryText: 'General Mbele issuing the erasure order thirty years ago.', x: -74, z: -34 },
  { id: 'es_nf_mass_grave', regionId: 'northern_frontier', kind: 'echo_stone', title: 'The Betrayed (Mass Grave)', memoryText: 'The stones are the bones—dozens of faint voices refusing to fade.', x: 74, z: -42 },
  { id: 'gl_nf_testament', regionId: 'northern_frontier', kind: 'glyph', title: 'Testament Final Glyph', memoryText: 'The final seal of the Third Family.', x: -4, z: -92 },
  ...EXTRA_ECHOES_COLLECTIBLES,
] as const;

export function createDefaultEchoesState(): EchoesState {
  return {
    activeRegionId: 'mji_mkuu',
    unlockedRegionIds: ['mji_mkuu'],
    discoveredLocations: ['loc_central_station_cafe'],
    collectedEchoStones: [],
    collectedGlyphs: [],
    collectedPhotos: [],
    collectedCityLore: [],
    collectedRegionalLore: [],
    wovenMemories: [],
    regionReputation: {
      mji_mkuu: 0,
      nakuru: 0,
      great_rift: 0,
      mount_nyota: 0,
      nyika: 0,
      ziwa_kubwa: 0,
      bandari: 0,
      northern_frontier: 0,
    },
    factionReputation: {
      mbele_family: -100,
      omondi_family: 10,
      third_family_descendants: 20,
      nyota_corp: -100,
      liberation_front: 15,
      ilmuran_people: 0,
      maasai: 0,
      bandari_community: 0,
    },
    episodeChoices: {},
    unlockedEchoAbilities: ['echo_vision'],
    echoEnergy: 100,
    defeatedBosses: [],
    unlockedEchoVehicles: [],
    campPos: null,
    completedSideQuests: [],
    martialLawActive: false,
    wildlifePhotographed: [],
    sawSeason2Teaser: false,
  };
}

export function getRegionById(id: RegionId): RegionDef {
  return ECHOES_REGIONS.find((r) => r.id === id) ?? ECHOES_REGIONS[0];
}

export function getEpisodeById(id: string): EpisodeDef | undefined {
  return ECHOES_EPISODES.find((ep) => ep.id === id);
}

/**
 * Evaluates all 6 canonical Season 1 endings strictly against the supplied PDF conditions.
 */
export function evaluateAvailableEnding(state: EchoesState, completedMissionIds: string[]): EchoesEndingDef {
  const toldSacrifice = state.episodeChoices['choice_ep15_tell_sacrifice'] === 'tell';
  const savedNala = state.episodeChoices['choice_ep23_save_nala'] === 'save_nala';
  const highLibFront = (state.factionReputation.liberation_front ?? 0) >= 60;
  const choseRevolution = state.episodeChoices['choice_ep19_final_plan'] === 'revolution';
  const highOmondi = (state.factionReputation.omondi_family ?? 0) >= 40;
  const sparedVictor = state.episodeChoices['choice_ep20_victor_fate'] === 'spare_victor';

  const allStoryStones = ECHOES_COLLECTIBLES.filter((c) => c.kind === 'echo_stone').map((c) => c.id);
  const foundAllStones = allStoryStones.every((id) => state.collectedEchoStones.includes(id));
  const completedAllSide = ['s01_matatu_express', 's02_wanjiku_runway', 's03_spice_trail'].every((id) =>
    completedMissionIds.includes(id)
  );
  const foundWitnessStone = state.collectedEchoStones.includes('es_witness_stone');

  const condSurvivor = toldSacrifice && savedNala;
  const condRevolution = highLibFront && choseRevolution;
  const condReconciliation = highOmondi && sparedVictor;
  const condArchitect = foundAllStones && completedAllSide;

  if (condSurvivor && condRevolution && condReconciliation && condArchitect && foundWitnessStone) {
    return ECHOES_ENDINGS[5]; // Ending 6: The Long Way Home (True Ending)
  }
  if (condArchitect) {
    return ECHOES_ENDINGS[4]; // Ending 5: The Architect's Gambit (Secret Ending)
  }
  if (condReconciliation) {
    return ECHOES_ENDINGS[3]; // Ending 4: The Reconciliation
  }
  if (condRevolution) {
    return ECHOES_ENDINGS[2]; // Ending 3: The Revolution
  }
  if (condSurvivor) {
    return ECHOES_ENDINGS[1]; // Ending 2: The Survivor
  }
  return ECHOES_ENDINGS[0]; // Ending 1: The Keeper's Sacrifice (Default)
}
