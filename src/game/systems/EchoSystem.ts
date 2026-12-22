import type { EchoAbilityId, EchoesState, FactionId, RegionId, RegionalWeatherId } from '../types';
import {
  ECHOES_ABILITIES,
  ECHOES_COLLECTIBLES,
  ECHOES_EPISODES,
  ECHOES_FACTIONS,
  getRegionById,
  type RegionalCollectibleDef,
} from '../story/EchoesBibleData';

const ALWAYS_NEGATIVE_FACTIONS = new Set<FactionId>(
  ECHOES_FACTIONS.filter((f) => f.alwaysNegative).map((f) => f.id)
);

export function unlockRegion(state: EchoesState, regionId: RegionId): boolean {
  if (state.unlockedRegionIds.includes(regionId)) return false;
  state.unlockedRegionIds = [...state.unlockedRegionIds, regionId];
  return true;
}

export function unlockEchoAbility(state: EchoesState, abilityId: EchoAbilityId): boolean {
  if (state.unlockedEchoAbilities.includes(abilityId)) return false;
  state.unlockedEchoAbilities = [...state.unlockedEchoAbilities, abilityId];
  return true;
}

export function discoverLocation(state: EchoesState, locationId: string): boolean {
  if (state.discoveredLocations.includes(locationId)) return false;
  state.discoveredLocations = [...state.discoveredLocations, locationId];
  return true;
}

export function adjustFactionReputation(
  state: EchoesState,
  factionId: FactionId,
  delta: number
): number {
  const cur = state.factionReputation[factionId] ?? 0;
  let next = Math.max(-100, Math.min(100, Math.round(cur + delta)));
  if (ALWAYS_NEGATIVE_FACTIONS.has(factionId)) {
    next = Math.min(-10, next);
  }
  state.factionReputation = { ...state.factionReputation, [factionId]: next };
  return next;
}

export function adjustRegionReputation(
  state: EchoesState,
  regionId: RegionId,
  delta: number
): number {
  const cur = state.regionReputation[regionId] ?? 0;
  const next = Math.max(-100, Math.min(100, Math.round(cur + delta)));
  state.regionReputation = { ...state.regionReputation, [regionId]: next };
  return next;
}

export function collectEchoItem(
  state: EchoesState,
  item: RegionalCollectibleDef
): { added: boolean; label: string } {
  switch (item.kind) {
    case 'echo_stone':
      if (state.collectedEchoStones.includes(item.id)) return { added: false, label: item.title };
      state.collectedEchoStones = [...state.collectedEchoStones, item.id];
      adjustRegionReputation(state, item.regionId, 3);
      return { added: true, label: `Echo Stone: ${item.title}` };
    case 'glyph':
      if (state.collectedGlyphs.includes(item.id)) return { added: false, label: item.title };
      state.collectedGlyphs = [...state.collectedGlyphs, item.id];
      adjustFactionReputation(state, 'third_family_descendants', 4);
      return { added: true, label: `Third Family Glyph: ${item.title}` };
    case 'photo':
      if (state.collectedPhotos.includes(item.id)) return { added: false, label: item.title };
      state.collectedPhotos = [...state.collectedPhotos, item.id];
      return { added: true, label: `Historical Photo: ${item.title}` };
    case 'city_lore':
      if (state.collectedCityLore.includes(item.id)) return { added: false, label: item.title };
      state.collectedCityLore = [...state.collectedCityLore, item.id];
      return { added: true, label: `City Lore: ${item.title}` };
    case 'regional_lore':
      if (state.collectedRegionalLore.includes(item.id)) return { added: false, label: item.title };
      state.collectedRegionalLore = [...state.collectedRegionalLore, item.id];
      return { added: true, label: `Regional Lore: ${item.title}` };
  }
}

export function isCollectibleCollected(state: EchoesState, item: RegionalCollectibleDef): boolean {
  switch (item.kind) {
    case 'echo_stone':
      return state.collectedEchoStones.includes(item.id);
    case 'glyph':
      return state.collectedGlyphs.includes(item.id);
    case 'photo':
      return state.collectedPhotos.includes(item.id);
    case 'city_lore':
      return state.collectedCityLore.includes(item.id);
    case 'regional_lore':
      return state.collectedRegionalLore.includes(item.id);
  }
}

export function tryTriggerEchoPulse(state: EchoesState): { ok: boolean; reason?: string } {
  const pulseDef = ECHOES_ABILITIES.find((a) => a.id === 'echo_pulse');
  const cost = pulseDef?.energyCost ?? 20;
  if (state.echoEnergy < cost) {
    return { ok: false, reason: `Need ${cost} Echo Energy (${Math.floor(state.echoEnergy)} available)` };
  }
  state.echoEnergy = Math.max(0, state.echoEnergy - cost);
  if (!state.unlockedEchoAbilities.includes('echo_pulse')) {
    unlockEchoAbility(state, 'echo_pulse');
  }
  return { ok: true };
}

export function tryWeaveMemories(
  state: EchoesState,
  stoneIds: string[]
): { ok: boolean; memoryText?: string; reason?: string } {
  if (stoneIds.length < 2) {
    return { ok: false, reason: 'Select at least 2 collected Echo Stones to weave.' };
  }
  const uniqueIds = [...new Set(stoneIds)].sort();
  if (!uniqueIds.every((id) => state.collectedEchoStones.includes(id))) {
    return { ok: false, reason: 'All selected Echo Stones must be collected first.' };
  }
  const cost = ECHOES_ABILITIES.find((a) => a.id === 'echo_weaving')?.energyCost ?? 40;
  if (state.echoEnergy < cost) {
    return { ok: false, reason: `Need ${cost} Echo Energy to weave memories.` };
  }
  const key = uniqueIds.join('+');
  if (state.wovenMemories.includes(key)) {
    return { ok: false, reason: 'These memories are already woven together in your Journal.' };
  }
  state.echoEnergy = Math.max(0, state.echoEnergy - cost);
  state.wovenMemories = [...state.wovenMemories, key];
  if (!state.unlockedEchoAbilities.includes('echo_weaving')) {
    unlockEchoAbility(state, 'echo_weaving');
  }
  const titles = uniqueIds
    .map((id) => ECHOES_COLLECTIBLES.find((c) => c.id === id)?.title ?? id)
    .join(' + ');
  return {
    ok: true,
    memoryText: `Echo Resonance Woven: ${titles} — hidden threads connect the Mji Accord, the Sundering, and the Third Family.`,
  };
}

export function applyEpisodeChoice(
  state: EchoesState,
  episodeId: string,
  choiceId: string,
  optionId: string
): { ok: boolean; effectNote?: string } {
  const ep = ECHOES_EPISODES.find((e) => e.id === episodeId);
  if (!ep || !ep.keyChoice || ep.keyChoice.id !== choiceId) return { ok: false };
  const option = ep.keyChoice.options.find((o) => o.id === optionId);
  if (!option) return { ok: false };

  state.episodeChoices = { ...state.episodeChoices, [choiceId]: optionId };
  if (option.factionDeltas) {
    for (const [fid, delta] of Object.entries(option.factionDeltas)) {
      if (typeof delta === 'number') {
        adjustFactionReputation(state, fid as FactionId, delta);
      }
    }
  }
  if (option.regionDeltas) {
    for (const [rid, delta] of Object.entries(option.regionDeltas)) {
      if (typeof delta === 'number') {
        adjustRegionReputation(state, rid as RegionId, delta);
      }
    }
  }
  return { ok: true, effectNote: option.effectNote };
}

export function applyEpisodeUnlocks(state: EchoesState, episodeId: string): string[] {
  const ep = ECHOES_EPISODES.find((e) => e.id === episodeId);
  if (!ep) return [];
  const notes: string[] = [];
  if (ep.unlocksRegions) {
    for (const rid of ep.unlocksRegions) {
      if (unlockRegion(state, rid)) {
        notes.push(`Region Unlocked: ${getRegionById(rid).name}`);
      }
    }
  }
  if (ep.unlocksVehicles) {
    for (const v of ep.unlocksVehicles) {
      if (!state.unlockedEchoVehicles.includes(v)) {
        state.unlockedEchoVehicles = [...state.unlockedEchoVehicles, v];
        notes.push(`Vehicle Unlocked: ${v}`);
      }
    }
  }
  if (ep.unlocksEchoAbility && unlockEchoAbility(state, ep.unlocksEchoAbility)) {
    const ab = ECHOES_ABILITIES.find((a) => a.id === ep.unlocksEchoAbility);
    notes.push(`Echo Ability Unlocked: ${ab?.name ?? ep.unlocksEchoAbility}`);
  }
  if (ep.setsMartialLaw && !state.martialLawActive) {
    state.martialLawActive = true;
    notes.push('Mji Mkuu is now under Martial Law.');
  }
  return notes;
}

export function getWeatherModifiers(weather: RegionalWeatherId): {
  speedMultiplier: number;
  hpDrainPerSec: number;
  fogMultiplier: number;
  label: string;
} {
  switch (weather) {
    case 'blizzard':
      return { speedMultiplier: 0.68, hpDrainPerSec: 0, fogMultiplier: 0.55, label: 'Blizzard' };
    case 'sandstorm':
      return { speedMultiplier: 0.85, hpDrainPerSec: 1.4, fogMultiplier: 0.52, label: 'Sandstorm' };
    case 'monsoon':
    case 'thunderstorm':
      return { speedMultiplier: 0.9, hpDrainPerSec: 0, fogMultiplier: 0.68, label: weather === 'monsoon' ? 'Monsoon' : 'Thunderstorm' };
    case 'rain':
      return { speedMultiplier: 0.96, hpDrainPerSec: 0, fogMultiplier: 0.78, label: 'Rain' };
    case 'fog':
      return { speedMultiplier: 1.0, hpDrainPerSec: 0, fogMultiplier: 0.62, label: 'Fog' };
    default:
      return { speedMultiplier: 1.0, hpDrainPerSec: 0, fogMultiplier: 1.0, label: 'Clear' };
  }
}

export function recordBossOutcome(
  state: EchoesState,
  bossId: string,
  regionId: RegionId,
  befriended = false
): void {
  if (!state.defeatedBosses.includes(bossId)) {
    state.defeatedBosses = [...state.defeatedBosses, bossId];
  }
  if (befriended) {
    adjustFactionReputation(state, 'third_family_descendants', 12);
    adjustRegionReputation(state, regionId, 15);
  } else {
    adjustRegionReputation(state, regionId, 10);
  }
}

export function photographWildlife(state: EchoesState, wildlifeKey: string): boolean {
  if (state.wildlifePhotographed.includes(wildlifeKey)) return false;
  state.wildlifePhotographed = [...state.wildlifePhotographed, wildlifeKey];
  return true;
}
