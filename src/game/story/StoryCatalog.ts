import type {
  CutsceneDef,
  DecisionDef,
  DecisionId,
  EndingDef,
  EndingId,
  NpcId,
  StoryState,
} from '../types';
import {
  ACTIVE_CAMPAIGN,
  ACTIVE_CAMPAIGN_ID,
  ACTIVE_CAMPAIGN_SHORT_TITLE,
  ACTIVE_CAMPAIGN_SUBTITLE,
  ACTIVE_CAMPAIGN_TITLE,
  ACTIVE_DECISIONS,
  ACTIVE_DECISION_IDS,
  ACTIVE_ENDINGS,
  ACTIVE_ENDING_IDS,
  ACTIVE_ENTRY_MISSION_ID,
  ACTIVE_INTRO_CUTSCENE_ID,
  ECHOES_ABILITIES,
  ECHOES_ACTS,
  ECHOES_CANON_ELEMENTS,
  ECHOES_CHAPTERS,
  ECHOES_COLLECTIBLES,
  ECHOES_CUTSCENES,
  ECHOES_ENDINGS,
  ECHOES_EPISODES,
  ECHOES_FACTIONS,
  ECHOES_OPTIONAL_BOSSES,
  ECHOES_REGIONS,
  ECHOES_STORY_BIBLE_STATUS,
  ECHOES_VEHICLES,
  SEASON_2_TEASER_METADATA,
  STORY_BIBLE_META,
  createDefaultEchoesState,
  evaluateAvailableEnding,
  getEpisodeById,
  getRegionById,
  type ActiveChapterDef,
} from './EchoesCampaign';
import {
  LEGACY_ARCHIVED_CAMPAIGNS,
  LEGACY_ARCHIVED_CHARACTER_BIOS,
  LEGACY_ARCHIVED_CONTINUATIONS,
  LEGACY_ARCHIVED_DECISIONS,
  LEGACY_ARCHIVED_ENDINGS,
  LEGACY_ARCHIVED_SEASONS,
  LEGACY_ARCHIVE_MANIFEST,
  type ArchivedCharacterBio,
  type ArchivedContinuationDef,
  type ArchivedSeasonDef,
} from './LEGACY_ARCHIVED_CAMPAIGNS';

// Re-export sole active campaign identity & canonical Story Bible v2.0 foundation
export {
  ACTIVE_CAMPAIGN,
  ACTIVE_CAMPAIGN_ID,
  ACTIVE_CAMPAIGN_SHORT_TITLE,
  ACTIVE_CAMPAIGN_SUBTITLE,
  ACTIVE_CAMPAIGN_TITLE,
  ACTIVE_DECISIONS,
  ACTIVE_DECISION_IDS,
  ACTIVE_ENDINGS,
  ACTIVE_ENDING_IDS,
  ACTIVE_ENTRY_MISSION_ID,
  ACTIVE_INTRO_CUTSCENE_ID,
  ECHOES_ABILITIES,
  ECHOES_ACTS,
  ECHOES_CANON_ELEMENTS,
  ECHOES_CHAPTERS,
  ECHOES_COLLECTIBLES,
  ECHOES_ENDINGS,
  ECHOES_EPISODES,
  ECHOES_FACTIONS,
  ECHOES_OPTIONAL_BOSSES,
  ECHOES_REGIONS,
  ECHOES_STORY_BIBLE_STATUS,
  ECHOES_VEHICLES,
  SEASON_2_TEASER_METADATA,
  STORY_BIBLE_META,
  createDefaultEchoesState,
  evaluateAvailableEnding,
  getEpisodeById,
  getRegionById,
  type ActiveChapterDef,
};

// Re-export archived campaign registry strictly for backup verification & save recovery
export { LEGACY_ARCHIVED_CAMPAIGNS, LEGACY_ARCHIVE_MANIFEST };

/** Sole active campaign chapters (5 Acts of ECHOES OF MJI MKUU Season 1). */
export const STORY_CHAPTERS: ActiveChapterDef[] = ECHOES_CHAPTERS;

/** Sole active campaign cutscenes. Legacy cutscenes live strictly inside LegacyArchivedCampaigns. */
export const CUTSCENES: Record<string, CutsceneDef> = ECHOES_CUTSCENES;

/**
 * Decision/ending lookup maps combining active Echoes endings with archived legacy
 * IDs strictly for backward-compatible save deserialization.
 */
export const DECISIONS: Record<DecisionId, DecisionDef> = LEGACY_ARCHIVED_DECISIONS;
export const ENDINGS: Record<EndingId, EndingDef> = {
  ...LEGACY_ARCHIVED_ENDINGS,
  ...(ACTIVE_ENDINGS as Record<string, EndingDef>),
};

export function createDefaultRelationships(): Record<NpcId, number> {
  return {
    david: 30,
    brian: 20,
    amina: 20,
    kevin: 15,
    wanjiku: 15,
    neema: 45,
    hassan: 0,
    zuri: 10,
    baraka: 0,
    grace: 5,
    omar: 25,
    malik: 15,
    nadia: 25,
    victor: -10,
    kito: 35,
    mama_zawadi: 20,
    juma: 100,
  };
}

export function createDefaultStoryState(): StoryState {
  return {
    currentChapter: 1,
    decisions: {},
    missionOutcomes: {},
    relationships: createDefaultRelationships(),
    visitedDistrictIds: ['cbd'],
    discoveredSecrets: [],
    seenCinematics: [],
    rewardedMissionIds: [],
    completedEndingId: null,
    unlockedEndings: [],
    storyFlags: {
      activeCampaignId: ACTIVE_CAMPAIGN_ID,
      storyBibleVersion: STORY_BIBLE_META.version,
    },
  };
}

export function getRelationshipTier(score: number): {
  label: string;
  color: string;
} {
  if (score >= 60) return { label: 'Devoted Ally', color: '#4ade80' };
  if (score >= 30) return { label: 'Trusted Friend', color: '#34d399' };
  if (score >= 10) return { label: 'Warm', color: '#f3b444' };
  if (score > -15) return { label: 'Neutral', color: '#cbd5e1' };
  if (score > -35) return { label: 'Strained', color: '#fb923c' };
  return { label: 'Rival', color: '#f87171' };
}

export function buildEndingCutscene(endingId: EndingId): CutsceneDef {
  const def = ACTIVE_ENDINGS[endingId];
  return {
    id: `cutscene_${endingId}`,
    title: def?.title ?? ACTIVE_CAMPAIGN_SHORT_TITLE,
    kicker: def?.roman ?? ACTIVE_CAMPAIGN_SUBTITLE,
    musicMood: 'mystery',
    endingId,
    skippable: true,
    shots: [
      {
        id: `${endingId}_s1`,
        speaker: 'Narrator',
        speakerId: 'narrator',
        text: def?.epilogueParagraphs?.[0] ?? 'The story of Mji Mkuu continues.',
        swahiliTag: 'Mji Mkuu Ni Yetu Sote',
        cameraMode: 'skyline',
        camPos: { x: 24, y: 28, z: 24 },
        camPanTo: { x: -12, y: 24, z: -8 },
        camLook: { x: -34, y: 20, z: -34 },
        fov: 48,
        durationSec: 6.5,
        timeOfDayHint: 6.9,
        titleCard: {
          kicker: ACTIVE_CAMPAIGN_SHORT_TITLE,
          title: def?.title ?? ACTIVE_CAMPAIGN_SUBTITLE,
          subtitle: def?.tagline ?? '',
        },
        sting: 'ending',
      },
      {
        id: `${endingId}_s2`,
        speaker: 'Juma',
        speakerId: 'juma',
        text: SEASON_2_TEASER_METADATA.postCreditsLine,
        cameraMode: 'pan',
        camPos: { x: 0, y: 12, z: 22 },
        camPanTo: { x: 0, y: 8, z: 8 },
        camLook: { x: 0, y: 4, z: -4 },
        fov: 44,
        durationSec: 4.5,
        timeOfDayHint: 20.5,
        titleCard: {
          kicker: 'END OF SEASON 1',
          title: 'Mji Mkuu Ni Yetu Sote',
          subtitle: 'Mji Mkuu Belongs to Us All',
        },
      },
    ],
  };
}

// Legacy type aliases preserved solely for archived reference compatibility
export type ChroniclesCharacterBio = ArchivedCharacterBio;
export type ChroniclesSeasonDef = ArchivedSeasonDef;
export type ContinuationCampaignDef = ArchivedContinuationDef;
export const ARCHIVED_CHARACTER_BIOS = LEGACY_ARCHIVED_CHARACTER_BIOS;
export const ARCHIVED_SEASONS = LEGACY_ARCHIVED_SEASONS;
export const ARCHIVED_CONTINUATIONS = LEGACY_ARCHIVED_CONTINUATIONS;
