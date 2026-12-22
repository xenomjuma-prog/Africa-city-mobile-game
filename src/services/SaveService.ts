import {
  DEFAULT_SETTINGS,
  type DecisionId,
  type DialogueMessage,
  type DistrictId,
  type EchoAbilityId,
  type EchoesState,
  type EndingId,
  type FactionId,
  type HousingState,
  type NpcId,
  type NpcMemoryEntry,
  type RegionId,
  type SaveData,
  type StoryState,
} from '../game/types';
import { sanitizeAFIMemoryStore, syncAFIMemoryToLegacyMap } from '../afi/memory/MemoryMigration';
import {
  ACTIVE_CAMPAIGN_ID,
  ACTIVE_ENTRY_MISSION_ID,
  createDefaultEchoesState,
  createDefaultRelationships,
  createDefaultStoryState,
} from '../game/story/StoryCatalog';
import {
  detectLegacyCampaignId,
  isLegacyStoryMissionId,
} from '../game/story/LEGACY_ARCHIVED_CAMPAIGNS';
import { INTERIOR_DOORS, PLAYER_SPAWN } from '../game/world/CityData';

const DB_NAME = 'africa-city-mji-mkuu-db';
const DB_VERSION = 1;
const STORE_SAVES = 'saves';
const STORE_DIALOGUES = 'dialogues';
const STORE_TTS = 'tts_audio';
const PRIMARY_SLOT = 'slot_main';
const LEGACY_BACKUP_SLOT = 'legacy_backup_pre_echoes';
const FALLBACK_KEY = 'africa_city_save_v1';
const LEGACY_BACKUP_FALLBACK_KEY = 'africa_city_legacy_save_backup_v1';
export const MAX_IDB_TTS_ENTRIES = 36;

const ALL_NPC_IDS: NpcId[] = [
  'david',
  'brian',
  'amina',
  'kevin',
  'wanjiku',
  'neema',
  'hassan',
  'zuri',
  'baraka',
  'grace',
  'omar',
  'malik',
  'nadia',
  'victor',
  'kito',
  'mama_zawadi',
  'juma',
];

const VALID_DISTRICTS = new Set<DistrictId>([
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
]);

const VALID_DECISIONS = new Set<DecisionId>([
  'dec_loyalty',
  'dec_business',
  'dec_trust',
  'dec_david',
  'dec_final',
  'dec_saga_s1',
  'dec_chron_s1',
]);

const VALID_ENDINGS = new Set<EndingId>([
  'ending_people',
  'ending_empire',
  'ending_shadow',
  'ending_keepers_sacrifice',
  'ending_survivor',
  'ending_revolution',
  'ending_reconciliation',
  'ending_architects_gambit',
  'ending_long_way_home',
]);

const VALID_REGIONS = new Set<RegionId>([
  'mji_mkuu',
  'nakuru',
  'great_rift',
  'mount_nyota',
  'nyika',
  'ziwa_kubwa',
  'bandari',
  'northern_frontier',
]);

const VALID_FACTIONS = new Set<FactionId>([
  'mbele_family',
  'omondi_family',
  'third_family_descendants',
  'nyota_corp',
  'liberation_front',
  'ilmuran_people',
  'maasai',
  'bandari_community',
]);

const VALID_ECHO_ABILITIES = new Set<EchoAbilityId>([
  'echo_vision',
  'echo_pulse',
  'echo_listening',
  'echo_weaving',
]);

interface StoredTtsEntry {
  audio: string;
  ts: number;
}

export function createDefaultHousingState(): HousingState {
  return {
    rentedHomeId: null,
    paidHomeIds: [],
    inspectedHomeIds: [],
    visitedHomeIds: [],
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: 2,
    savedAt: Date.now(),
    playerName: 'Juma',
    playerPos: {
      x: PLAYER_SPAWN.x,
      y: 0.14,
      z: PLAYER_SPAWN.z,
      yaw: PLAYER_SPAWN.yaw,
    },
    currency: 2500,
    xp: 0,
    level: 1,
    health: 100,
    stamina: 100,
    equippedOutfitId: 'starter_tee',
    ownedOutfitIds: ['starter_tee'],
    ownedVehicleIds: ['sedan'],
    activeMissionId: ACTIVE_ENTRY_MISSION_ID,
    completedMissionIds: [],
    missionProgress: {},
    timeOfDayHours: 9.8,
    settings: { ...DEFAULT_SETTINGS },
    story: createDefaultStoryState(),
    housing: createDefaultHousingState(),
    npcMemory: {},
    transportStats: {
      trainRides: 0,
      flightsCompleted: 0,
      visitedStations: [],
      matatuRides: 0,
      visitedStages: [],
    },
    discoveredStreetIds: [],
    interiorState: null,
    echoes: createDefaultEchoesState(),
  };
}

let cachedDbPromise: Promise<IDBDatabase | null> | null = null;

function openDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (cachedDbPromise) return cachedDbPromise;
  cachedDbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SAVES)) db.createObjectStore(STORE_SAVES);
        if (!db.objectStoreNames.contains(STORE_DIALOGUES)) db.createObjectStore(STORE_DIALOGUES);
        if (!db.objectStoreNames.contains(STORE_TTS)) db.createObjectStore(STORE_TTS);
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          cachedDbPromise = null;
        };
        db.onclose = () => {
          cachedDbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        cachedDbPromise = null;
        resolve(null);
      };
    } catch {
      cachedDbPromise = null;
      resolve(null);
    }
  });
  return cachedDbPromise;
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function sanitizeStoryState(raw: unknown, legacyCompletedIds: string[]): StoryState {
  const def = createDefaultStoryState();
  if (!raw || typeof raw !== 'object') {
    // Migrate v1 saves cleanly: already-completed missions are marked rewarded to prevent duplicate cash/XP
    return {
      ...def,
      rewardedMissionIds: [...new Set(legacyCompletedIds)],
    };
  }
  const s = raw as Partial<StoryState>;

  const decisions: Partial<Record<DecisionId, string>> = {};
  if (s.decisions && typeof s.decisions === 'object') {
    for (const [k, v] of Object.entries(s.decisions)) {
      if (VALID_DECISIONS.has(k as DecisionId) && typeof v === 'string' && v.trim()) {
        decisions[k as DecisionId] = v.trim().slice(0, 64);
      }
    }
  }

  const missionOutcomes: Record<string, string> = {};
  if (s.missionOutcomes && typeof s.missionOutcomes === 'object') {
    for (const [k, v] of Object.entries(s.missionOutcomes)) {
      if (typeof v === 'string' && v.trim()) {
        missionOutcomes[k.slice(0, 48)] = v.trim().slice(0, 120);
      }
    }
  }

  const baseRel = createDefaultRelationships();
  if (s.relationships && typeof s.relationships === 'object') {
    for (const id of ALL_NPC_IDS) {
      const val = (s.relationships as Record<string, unknown>)[id];
      if (isFiniteNum(val)) {
        baseRel[id] = Math.max(-100, Math.min(100, Math.round(val)));
      }
    }
  }

  const visited = Array.isArray(s.visitedDistrictIds)
    ? [...new Set(s.visitedDistrictIds.filter((d): d is DistrictId => VALID_DISTRICTS.has(d as DistrictId)))]
    : ['cbd' as DistrictId];
  if (!visited.includes('cbd')) visited.unshift('cbd');

  const strArr = (val: unknown): string[] =>
    Array.isArray(val) ? [...new Set(val.filter((x): x is string => typeof x === 'string'))] : [];

  const unlockedEndings = Array.isArray(s.unlockedEndings)
    ? [...new Set(s.unlockedEndings.filter((e): e is EndingId => VALID_ENDINGS.has(e as EndingId)))]
    : [];

  const completedEndingId =
    typeof s.completedEndingId === 'string' && VALID_ENDINGS.has(s.completedEndingId as EndingId)
      ? (s.completedEndingId as EndingId)
      : null;

  if (completedEndingId && !unlockedEndings.includes(completedEndingId)) {
    unlockedEndings.push(completedEndingId);
  }

  const rewardedMissionIds = [...new Set([...strArr(s.rewardedMissionIds), ...legacyCompletedIds])];

  const storyFlags: Record<string, boolean | string> = {};
  if (s.storyFlags && typeof s.storyFlags === 'object' && !Array.isArray(s.storyFlags)) {
    for (const [k, v] of Object.entries(s.storyFlags)) {
      if ((typeof v === 'boolean' || typeof v === 'string') && k.trim()) {
        storyFlags[k.trim().slice(0, 48)] = typeof v === 'string' ? v.slice(0, 64) : v;
      }
    }
  }

  return {
    currentChapter: isFiniteNum(s.currentChapter)
      ? Math.max(1, Math.min(5, Math.round(s.currentChapter)))
      : 1,
    decisions,
    missionOutcomes,
    relationships: baseRel,
    visitedDistrictIds: visited,
    discoveredSecrets: strArr(s.discoveredSecrets),
    seenCinematics: strArr(s.seenCinematics),
    rewardedMissionIds,
    completedEndingId,
    unlockedEndings,
    storyFlags,
  };
}

function sanitizeHousingState(raw: unknown): HousingState {
  const def = createDefaultHousingState();
  if (!raw || typeof raw !== 'object') return def;
  const h = raw as Partial<HousingState>;
  const strArr = (val: unknown): string[] =>
    Array.isArray(val) ? [...new Set(val.filter((x): x is string => typeof x === 'string' && x.length <= 48))] : [];
  const paidHomeIds = strArr(h.paidHomeIds);
  const rentedHomeId =
    typeof h.rentedHomeId === 'string' && h.rentedHomeId.trim() ? h.rentedHomeId.trim().slice(0, 48) : null;
  if (rentedHomeId && !paidHomeIds.includes(rentedHomeId)) {
    paidHomeIds.push(rentedHomeId);
  }
  return {
    rentedHomeId,
    paidHomeIds,
    inspectedHomeIds: strArr(h.inspectedHomeIds),
    visitedHomeIds: strArr(h.visitedHomeIds),
    rentPaidAt: isFiniteNum(h.rentPaidAt) ? h.rentPaidAt : undefined,
  };
}

function sanitizeNpcMemory(raw: unknown): Record<string, NpcMemoryEntry> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, NpcMemoryEntry> = {};
  const entries = Object.entries(raw as Record<string, unknown>).slice(0, 120);
  for (const [key, val] of entries) {
    if (!key || key.length > 48 || !val || typeof val !== 'object') continue;
    const e = val as Partial<NpcMemoryEntry>;
    const strArr = (v: unknown, max: number): string[] =>
      Array.isArray(v)
        ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length <= 120))].slice(-max)
        : [];
    out[key] = {
      interactionCount: isFiniteNum(e.interactionCount) ? Math.max(0, Math.round(e.interactionCount)) : 0,
      lastSpokenAt: isFiniteNum(e.lastSpokenAt) ? e.lastSpokenAt : 0,
      lastDistrictId: VALID_DISTRICTS.has(e.lastDistrictId as DistrictId) ? e.lastDistrictId : undefined,
      sharedFacts: strArr(e.sharedFacts, 8),
      topicsAsked: strArr(e.topicsAsked, 8),
    };
  }
  return out;
}

export function sanitizeSaveData(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<SaveData>;
  if (!isFiniteNum(obj.currency)) return null;
  const def = createDefaultSave();
  const validPos =
    obj.playerPos &&
    typeof obj.playerPos === 'object' &&
    isFiniteNum(obj.playerPos.x) &&
    isFiniteNum(obj.playerPos.y) &&
    isFiniteNum(obj.playerPos.z) &&
    isFiniteNum(obj.playerPos.yaw)
      ? {
          x: Math.max(-488, Math.min(488, obj.playerPos.x)),
          y: Math.max(0, Math.min(30, obj.playerPos.y)),
          z: Math.max(-488, Math.min(488, obj.playerPos.z)),
          yaw: obj.playerPos.yaw,
        }
      : def.playerPos;

  const validStringArray = (val: unknown, fallback: string[]): string[] =>
    Array.isArray(val) && val.every((x) => typeof x === 'string') && val.length > 0
      ? [...new Set(val)]
      : fallback;

  const validVehicles = new Set(['sedan', 'taxi', 'suv', 'motorcycle', 'minibus', 'matatu', 'nganya', 'long_distance_matatu']);
  const ownedVehicles = Array.isArray(obj.ownedVehicleIds)
    ? obj.ownedVehicleIds.filter(
        (v): v is SaveData['ownedVehicleIds'][number] =>
          typeof v === 'string' && validVehicles.has(v)
      )
    : [];

  const safeProgress: Record<string, string[]> = {};
  if (obj.missionProgress && typeof obj.missionProgress === 'object' && !Array.isArray(obj.missionProgress)) {
    for (const [k, v] of Object.entries(obj.missionProgress)) {
      if (Array.isArray(v)) {
        safeProgress[k] = v.filter((item): item is string => typeof item === 'string');
      }
    }
  }

  const completedMissionIds = Array.isArray(obj.completedMissionIds)
    ? [...new Set(obj.completedMissionIds.filter((x): x is string => typeof x === 'string'))]
    : def.completedMissionIds;

  const sanitizedStory = sanitizeStoryState(obj.story, completedMissionIds);
  const sanitizedLegacyMem = sanitizeNpcMemory(obj.npcMemory);
  const sanitizedAfiMem = sanitizeAFIMemoryStore(
    obj.afiMemory,
    sanitizedLegacyMem,
    sanitizedStory
  );
  const syncedLegacyMem = syncAFIMemoryToLegacyMap(sanitizedAfiMem, sanitizedLegacyMem);

  return {
    ...def,
    version: 2,
    savedAt: isFiniteNum(obj.savedAt) ? obj.savedAt : def.savedAt,
    playerName:
      typeof obj.playerName === 'string' && obj.playerName.trim()
        ? obj.playerName.trim().slice(0, 32)
        : def.playerName,
    playerPos: validPos,
    currency: Math.max(0, Math.round(obj.currency)),
    xp: isFiniteNum(obj.xp) ? Math.max(0, Math.round(obj.xp)) : def.xp,
    level: isFiniteNum(obj.level) ? Math.max(1, Math.round(obj.level)) : def.level,
    health: isFiniteNum(obj.health) ? Math.max(1, Math.min(100, Math.round(obj.health))) : def.health,
    stamina: isFiniteNum(obj.stamina) ? Math.max(0, Math.min(100, Math.round(obj.stamina))) : def.stamina,
    equippedOutfitId:
      typeof obj.equippedOutfitId === 'string' && obj.equippedOutfitId
        ? obj.equippedOutfitId
        : def.equippedOutfitId,
    ownedOutfitIds: validStringArray(obj.ownedOutfitIds, def.ownedOutfitIds),
    ownedVehicleIds: ownedVehicles.length > 0 ? [...new Set(ownedVehicles)] : def.ownedVehicleIds,
    activeMissionId:
      typeof obj.activeMissionId === 'string' && obj.activeMissionId
        ? obj.activeMissionId
        : def.activeMissionId,
    completedMissionIds,
    missionProgress: safeProgress,
    timeOfDayHours: isFiniteNum(obj.timeOfDayHours)
      ? ((obj.timeOfDayHours % 24) + 24) % 24
      : def.timeOfDayHours,
    settings: sanitizeSettings(obj.settings),
    story: sanitizedStory,
    housing: sanitizeHousingState(obj.housing),
    npcMemory: syncedLegacyMem,
    afiMemory: sanitizedAfiMem,
    transportStats: sanitizeTransportStats(obj.transportStats),
    discoveredStreetIds: Array.isArray(obj.discoveredStreetIds)
      ? [...new Set(obj.discoveredStreetIds.filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= 64))]
      : [],
    interiorState: sanitizeInteriorState(obj.interiorState),
    echoes: sanitizeEchoesState(obj.echoes),
  };
}

function sanitizeEchoesState(raw: unknown): EchoesState {
  const def = createDefaultEchoesState();
  if (!raw || typeof raw !== 'object') return def;
  const e = raw as Partial<EchoesState>;
  const strArr = (val: unknown, max = 250): string[] =>
    Array.isArray(val)
      ? [...new Set(val.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 96))].slice(0, max)
      : [];

  const unlockedRegionIds = Array.isArray(e.unlockedRegionIds)
    ? [...new Set(e.unlockedRegionIds.filter((r): r is RegionId => VALID_REGIONS.has(r as RegionId)))]
    : def.unlockedRegionIds;
  if (!unlockedRegionIds.includes('mji_mkuu')) unlockedRegionIds.unshift('mji_mkuu');

  const activeRegionId: RegionId =
    typeof e.activeRegionId === 'string' && VALID_REGIONS.has(e.activeRegionId as RegionId)
      ? (e.activeRegionId as RegionId)
      : 'mji_mkuu';

  const regionReputation = { ...def.regionReputation };
  if (e.regionReputation && typeof e.regionReputation === 'object') {
    for (const [k, v] of Object.entries(e.regionReputation)) {
      if (VALID_REGIONS.has(k as RegionId) && isFiniteNum(v)) {
        regionReputation[k as RegionId] = Math.max(-100, Math.min(100, Math.round(v)));
      }
    }
  }

  const factionReputation = { ...def.factionReputation };
  if (e.factionReputation && typeof e.factionReputation === 'object') {
    for (const [k, v] of Object.entries(e.factionReputation)) {
      if (VALID_FACTIONS.has(k as FactionId) && isFiniteNum(v)) {
        const clamped = Math.max(-100, Math.min(100, Math.round(v)));
        factionReputation[k as FactionId] =
          k === 'mbele_family' || k === 'nyota_corp' ? Math.min(-10, clamped) : clamped;
      }
    }
  }

  const episodeChoices: Record<string, string> = {};
  if (e.episodeChoices && typeof e.episodeChoices === 'object' && !Array.isArray(e.episodeChoices)) {
    for (const [k, v] of Object.entries(e.episodeChoices)) {
      if (typeof v === 'string' && k.length <= 64 && v.length <= 64) {
        episodeChoices[k] = v;
      }
    }
  }

  const unlockedEchoAbilities = Array.isArray(e.unlockedEchoAbilities)
    ? [...new Set(e.unlockedEchoAbilities.filter((a): a is EchoAbilityId => VALID_ECHO_ABILITIES.has(a as EchoAbilityId)))]
    : def.unlockedEchoAbilities;
  if (!unlockedEchoAbilities.includes('echo_vision')) unlockedEchoAbilities.unshift('echo_vision');

  const campPos =
    e.campPos &&
    typeof e.campPos === 'object' &&
    VALID_REGIONS.has(e.campPos.regionId as RegionId) &&
    isFiniteNum(e.campPos.x) &&
    isFiniteNum(e.campPos.z)
      ? { regionId: e.campPos.regionId as RegionId, x: e.campPos.x, z: e.campPos.z }
      : null;

  return {
    activeRegionId,
    unlockedRegionIds,
    discoveredLocations: strArr(e.discoveredLocations, 120),
    collectedEchoStones: strArr(e.collectedEchoStones, 200),
    collectedGlyphs: strArr(e.collectedGlyphs, 100),
    collectedPhotos: strArr(e.collectedPhotos, 100),
    collectedCityLore: strArr(e.collectedCityLore, 100),
    collectedRegionalLore: strArr(e.collectedRegionalLore, 100),
    wovenMemories: strArr(e.wovenMemories, 100),
    regionReputation,
    factionReputation,
    episodeChoices,
    unlockedEchoAbilities,
    echoEnergy: isFiniteNum(e.echoEnergy) ? Math.max(0, Math.min(100, e.echoEnergy)) : 100,
    defeatedBosses: strArr(e.defeatedBosses, 20),
    unlockedEchoVehicles: strArr(e.unlockedEchoVehicles, 20),
    campPos,
    completedSideQuests: strArr(e.completedSideQuests, 80),
    martialLawActive: typeof e.martialLawActive === 'boolean' ? e.martialLawActive : false,
    wildlifePhotographed: strArr(e.wildlifePhotographed, 60),
    sawSeason2Teaser: typeof e.sawSeason2Teaser === 'boolean' ? e.sawSeason2Teaser : false,
  };
}

function sanitizeInteriorState(raw: unknown): SaveData['interiorState'] {
  if (!raw || typeof raw !== 'object') return null;
  const st = raw as Partial<NonNullable<SaveData['interiorState']>>;
  if (typeof st.id !== 'string') return null;
  const door = INTERIOR_DOORS.find((d) => d.id === st.id);
  if (!door) return null;
  const b = door.insideBounds;
  const x = isFiniteNum(st.x) ? Math.max(b.minX + 0.3, Math.min(b.maxX - 0.3, st.x)) : door.insideSpawn.x;
  const z = isFiniteNum(st.z) ? Math.max(b.minZ + 0.3, Math.min(b.maxZ - 0.3, st.z)) : door.insideSpawn.z;
  const y = isFiniteNum(st.y) ? Math.max(door.floorY, Math.min(door.floorY + 6, st.y)) : door.floorY;
  const yaw = isFiniteNum(st.yaw) ? st.yaw : Math.PI;
  return { id: door.id, x, y, z, yaw };
}

function sanitizeSettings(raw: unknown): SaveData['settings'] {
  const s = raw && typeof raw === 'object' ? (raw as Partial<SaveData['settings']>) : {};
  const merged = { ...DEFAULT_SETTINGS, ...s };
  return {
    ...merged,
    anrEnabled: typeof merged.anrEnabled === 'boolean' ? merged.anrEnabled : DEFAULT_SETTINGS.anrEnabled,
    anrTemporalEnabled:
      typeof merged.anrTemporalEnabled === 'boolean'
        ? merged.anrTemporalEnabled
        : DEFAULT_SETTINGS.anrTemporalEnabled,
    anrResolutionScale: isFiniteNum(merged.anrResolutionScale)
      ? Math.max(0.55, Math.min(1.0, Math.round(merged.anrResolutionScale * 100) / 100))
      : DEFAULT_SETTINGS.anrResolutionScale,
    anrSharpness: isFiniteNum(merged.anrSharpness)
      ? Math.max(0.0, Math.min(1.0, Math.round(merged.anrSharpness * 100) / 100))
      : DEFAULT_SETTINGS.anrSharpness,
    afiEnabled:
      typeof merged.afiEnabled === 'boolean'
        ? merged.afiEnabled
        : DEFAULT_SETTINGS.afiEnabled,
    afiProviderMode:
      merged.afiProviderMode === 'local-only' ||
      merged.afiProviderMode === 'auto-fallback' ||
      merged.afiProviderMode === 'cloud-assisted'
        ? merged.afiProviderMode
        : DEFAULT_SETTINGS.afiProviderMode,
    aveEnabled:
      typeof merged.aveEnabled === 'boolean'
        ? merged.aveEnabled
        : DEFAULT_SETTINGS.aveEnabled,
  };
}

function sanitizeTransportStats(raw: unknown): NonNullable<SaveData['transportStats']> {
  if (!raw || typeof raw !== 'object') {
    return { trainRides: 0, flightsCompleted: 0, visitedStations: [], matatuRides: 0, visitedStages: [] };
  }
  const t = raw as Partial<NonNullable<SaveData['transportStats']>>;
  const visitedStations = Array.isArray(t.visitedStations)
    ? [...new Set(t.visitedStations.filter((s): s is string => typeof s === 'string' && s.length <= 40))]
    : [];
  const visitedStages = Array.isArray(t.visitedStages)
    ? [...new Set(t.visitedStages.filter((s): s is string => typeof s === 'string' && s.length <= 64))]
    : [];
  return {
    trainRides: isFiniteNum(t.trainRides) ? Math.max(0, Math.round(t.trainRides)) : 0,
    flightsCompleted: isFiniteNum(t.flightsCompleted) ? Math.max(0, Math.round(t.flightsCompleted)) : 0,
    visitedStations,
    matatuRides: isFiniteNum(t.matatuRides) ? Math.max(0, Math.round(t.matatuRides)) : 0,
    visitedStages,
  };
}

async function idbGet<T>(store: string, key: string): Promise<T | null> {
  const db = await openDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut<T>(store: string, key: string, value: T): Promise<boolean> {
  const db = await openDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbDelete(store: string, key: string): Promise<void> {
  const db = await openDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function pruneTtsCache(maxEntries: number): Promise<void> {
  const db = await openDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_TTS, 'readwrite');
      const store = tx.objectStore(STORE_TTS);
      const entries: Array<{ key: IDBValidKey; ts: number }> = [];
      const cursorReq = store.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          const val = cursor.value as unknown;
          const ts =
            val && typeof val === 'object' && isFiniteNum((val as Partial<StoredTtsEntry>).ts)
              ? (val as StoredTtsEntry).ts
              : 0;
          entries.push({ key: cursor.key, ts });
          cursor.continue();
        } else if (entries.length > maxEntries) {
          entries.sort((a, b) => a.ts - b.ts);
          const excess = entries.length - maxEntries;
          for (let i = 0; i < excess; i++) {
            store.delete(entries[i].key);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export const SaveService = {
  async hasSave(): Promise<boolean> {
    const data = await this.loadGame();
    return Boolean(data);
  },

  async loadGame(): Promise<SaveData | null> {
    const fromIdb = await idbGet<unknown>(STORE_SAVES, PRIMARY_SLOT);
    const sanitizedIdb = sanitizeSaveData(fromIdb);
    if (sanitizedIdb) return sanitizedIdb;
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (raw) {
        return sanitizeSaveData(JSON.parse(raw));
      }
    } catch {
      // ignore malformed JSON or storage errors
    }
    return null;
  },

  async saveGame(data: SaveData): Promise<boolean> {
    const payload: SaveData = { ...data, version: 2, savedAt: Date.now() };
    const ok = await idbPut(STORE_SAVES, PRIMARY_SLOT, payload);
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
    return ok;
  },

  async backupLegacySave(legacySave: SaveData): Promise<boolean> {
    const snapshot = {
      backedUpAt: Date.now(),
      legacyCampaignId: detectLegacyCampaignId({
        activeMissionId: legacySave.activeMissionId,
        completedMissionIds: legacySave.completedMissionIds,
        decisions: legacySave.story?.decisions,
      }),
      save: legacySave,
    };
    const ok = await idbPut(STORE_SAVES, LEGACY_BACKUP_SLOT, snapshot);
    try {
      localStorage.setItem(LEGACY_BACKUP_FALLBACK_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore
    }
    return ok;
  },

  async getLegacySaveBackup(): Promise<{
    backedUpAt: number;
    legacyCampaignId: string | null;
    save: SaveData;
  } | null> {
    const fromIdb = await idbGet<{
      backedUpAt: number;
      legacyCampaignId: string | null;
      save: SaveData;
    }>(STORE_SAVES, LEGACY_BACKUP_SLOT);
    if (fromIdb?.save) return fromIdb;
    try {
      const raw = localStorage.getItem(LEGACY_BACKUP_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.save) return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  },

  async migrateLegacySaveToEchoes(existing: SaveData): Promise<SaveData> {
    await this.backupLegacySave(existing);
    const legacyCampaignId =
      detectLegacyCampaignId({
        activeMissionId: existing.activeMissionId,
        completedMissionIds: existing.completedMissionIds,
        decisions: existing.story?.decisions,
      }) ?? 'legacy_unknown';

    // Preserve all open-world side missions (s01..s10) and all player assets/progress/settings.
    const preservedSideCompleted = existing.completedMissionIds.filter(
      (id) => !isLegacyStoryMissionId(id)
    );
    const preservedProgress: Record<string, string[]> = {};
    for (const [mId, objs] of Object.entries(existing.missionProgress || {})) {
      if (!isLegacyStoryMissionId(mId)) {
        preservedProgress[mId] = [...objs];
      }
    }

    const baseStory = existing.story ?? createDefaultStoryState();
    const migrated: SaveData = {
      ...existing,
      version: 2,
      savedAt: Date.now(),
      activeMissionId: ACTIVE_ENTRY_MISSION_ID,
      completedMissionIds: preservedSideCompleted,
      missionProgress: preservedProgress,
      story: {
        ...baseStory,
        currentChapter: 1,
        decisions: {},
        completedEndingId: null,
        unlockedEndings: [],
        storyFlags: {
          ...(baseStory.storyFlags || {}),
          activeCampaignId: ACTIVE_CAMPAIGN_ID,
          migratedFromLegacyCampaign: true,
          legacyCampaignId,
          legacyBackupSavedAt: String(Date.now()),
        },
      },
    };
    await this.saveGame(migrated);
    return migrated;
  },

  async resetGame(): Promise<SaveData> {
    await idbDelete(STORE_SAVES, PRIMARY_SLOT);
    for (const id of ALL_NPC_IDS) {
      await idbDelete(STORE_DIALOGUES, id);
    }
    try {
      localStorage.removeItem(FALLBACK_KEY);
    } catch {
      // ignore
    }
    return createDefaultSave();
  },

  async loadDialogueHistory(npcId: string): Promise<DialogueMessage[]> {
    const list = await idbGet<DialogueMessage[]>(STORE_DIALOGUES, npcId);
    return Array.isArray(list) ? list : [];
  },

  async saveDialogueHistory(npcId: string, messages: DialogueMessage[]): Promise<void> {
    await idbPut(STORE_DIALOGUES, npcId, messages.slice(-28));
  },

  async getCachedTtsAudio(key: string): Promise<string | null> {
    const raw = await idbGet<unknown>(STORE_TTS, key);
    if (typeof raw === 'string') return raw;
    if (raw && typeof raw === 'object' && typeof (raw as Partial<StoredTtsEntry>).audio === 'string') {
      return (raw as StoredTtsEntry).audio;
    }
    return null;
  },

  async cacheTtsAudio(key: string, base64Wav: string): Promise<void> {
    const entry: StoredTtsEntry = { audio: base64Wav, ts: Date.now() };
    const saved = await idbPut(STORE_TTS, key, entry);
    if (saved) {
      await pruneTtsCache(MAX_IDB_TTS_ENTRIES);
    }
  },

  async countCachedTtsAudio(): Promise<number> {
    const db = await openDB();
    if (!db) return 0;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_TTS, 'readonly');
        const req = tx.objectStore(STORE_TTS).count();
        req.onsuccess = () => resolve(typeof req.result === 'number' ? req.result : 0);
        req.onerror = () => resolve(0);
      } catch {
        resolve(0);
      }
    });
  },
};
