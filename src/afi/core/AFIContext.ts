import {
  ACTIVE_ENTRY_MISSION_ID,
  createDefaultStoryState,
} from '../../game/story/StoryCatalog';
import type { HudSnapshot, StoryState } from '../../game/types';
import type { AFIContextSnapshot } from '../types/AFITypes';

export function createDefaultAFIContext(
  overrides?: Partial<AFIContextSnapshot>
): AFIContextSnapshot {
  const story = overrides?.story ? overrides.story : createDefaultStoryState();
  return {
    playerId: overrides?.playerId || 'juma',
    playerName: overrides?.playerName || 'Juma',
    missionId: overrides?.missionId ?? ACTIVE_ENTRY_MISSION_ID,
    missionTitle: overrides?.missionTitle ?? 'Begin the Investigation',
    objectiveId: overrides?.objectiveId ?? null,
    objectiveLabel: overrides?.objectiveLabel ?? null,
    districtId: overrides?.districtId ?? 'cbd',
    districtName: overrides?.districtName ?? 'Central Business District',
    timePeriod: overrides?.timePeriod ?? 'Morning',
    timeFormatted: overrides?.timeFormatted ?? '09:48',
    weather: overrides?.weather ?? 'clear',
    currency: typeof overrides?.currency === 'number' ? overrides.currency : 2500,
    rentedHomeId: overrides?.rentedHomeId ?? null,
    completedMissionIds: overrides?.completedMissionIds
      ? [...overrides.completedMissionIds]
      : [],
    story,
    isOnline: Boolean(overrides?.isOnline),
    aiConfigured: Boolean(overrides?.aiConfigured),
  };
}

export function buildAFIContextFromGameState(params: {
  hud?: Partial<HudSnapshot> | null;
  story?: StoryState | null;
  playerId?: string;
  isOnline?: boolean;
  aiConfigured?: boolean;
  overrides?: Partial<AFIContextSnapshot>;
}): AFIContextSnapshot {
  const { hud, story, playerId, isOnline, aiConfigured, overrides } = params;
  const effectiveStory = story || hud?.story || overrides?.story || createDefaultStoryState();
  return {
    playerId: playerId || overrides?.playerId || 'juma',
    playerName: overrides?.playerName || 'Juma',
    missionId:
      overrides?.missionId !== undefined
        ? overrides.missionId
        : hud?.activeMission?.id ?? null,
    missionTitle:
      overrides?.missionTitle !== undefined
        ? overrides.missionTitle
        : hud?.activeMission?.title ?? null,
    objectiveId:
      overrides?.objectiveId !== undefined
        ? overrides.objectiveId
        : hud?.activeObjective?.id ?? null,
    objectiveLabel:
      overrides?.objectiveLabel !== undefined
        ? overrides.objectiveLabel
        : hud?.activeObjective?.label ?? null,
    districtId: overrides?.districtId ?? hud?.districtId ?? 'cbd',
    districtName: overrides?.districtName ?? hud?.districtName ?? 'Central Business District',
    timePeriod: overrides?.timePeriod ?? hud?.timePeriod ?? 'Morning',
    timeFormatted: overrides?.timeFormatted ?? hud?.timeFormatted ?? '09:48',
    weather: overrides?.weather ?? hud?.weather ?? 'clear',
    currency:
      typeof overrides?.currency === 'number'
        ? overrides.currency
        : typeof hud?.currency === 'number'
        ? hud.currency
        : 2500,
    rentedHomeId:
      overrides?.rentedHomeId !== undefined
        ? overrides.rentedHomeId
        : hud?.housing?.rentedHomeId ?? null,
    completedMissionIds: overrides?.completedMissionIds
      ? [...overrides.completedMissionIds]
      : hud?.completedMissionIds
      ? [...hud.completedMissionIds]
      : [],
    story: effectiveStory,
    isOnline: overrides?.isOnline ?? Boolean(isOnline),
    aiConfigured: overrides?.aiConfigured ?? Boolean(aiConfigured),
  };
}
