import type {
  CutsceneDef,
  DecisionDef,
  DecisionId,
  DistrictId,
  EchoesEndingId,
  EndingDef,
  EndingId,
  MissionDef,
} from '../types';
import {
  ECHOES_ABILITIES,
  ECHOES_ACTS,
  ECHOES_COLLECTIBLES,
  ECHOES_ENDINGS,
  ECHOES_EPISODES,
  ECHOES_FACTIONS,
  ECHOES_OPTIONAL_BOSSES,
  ECHOES_REGIONS,
  ECHOES_VEHICLES,
  SEASON_2_TEASER_METADATA,
  STORY_BIBLE_META,
  createDefaultEchoesState,
  evaluateAvailableEnding,
  getEpisodeById,
  getRegionById,
} from './EchoesBibleData';

/**
 * Official Active Campaign — ECHOES OF MJI MKUU — THE JUMA CHRONICLES
 * Season 1: THE LONG WAY HOME (Story Bible v2.0 — Expanded Edition)
 *
 * All 5 Acts, 25 Main Episodes, 8 Regions, 8 Factions, and 6 Endings are derived
 * directly from EchoesBibleData.ts (authoritative 57-page PDF transcription).
 * Season 2 teaser ("ECHOES OF MJI MKUU: THE DEEPER CUTS") is non-playable metadata only.
 */

export const ACTIVE_CAMPAIGN_ID = 'echoes_of_mji_mkuu' as const;
export const ACTIVE_CAMPAIGN_TITLE = STORY_BIBLE_META.title;
export const ACTIVE_CAMPAIGN_SHORT_TITLE = 'Echoes of Mji Mkuu' as const;
export const ACTIVE_CAMPAIGN_SUBTITLE = STORY_BIBLE_META.seasonTitle;
export const ACTIVE_ENTRY_MISSION_ID = 'ep01_arrival' as const;
export const ACTIVE_INTRO_CUTSCENE_ID = 'echoes_game_intro' as const;

export {
  ECHOES_ABILITIES,
  ECHOES_ACTS,
  ECHOES_COLLECTIBLES,
  ECHOES_ENDINGS,
  ECHOES_EPISODES,
  ECHOES_FACTIONS,
  ECHOES_OPTIONAL_BOSSES,
  ECHOES_REGIONS,
  ECHOES_VEHICLES,
  SEASON_2_TEASER_METADATA,
  STORY_BIBLE_META,
  createDefaultEchoesState,
  evaluateAvailableEnding,
  getEpisodeById,
  getRegionById,
};

export interface EchoesCanonElement {
  id:
    | 'mji_accord'
    | 'three_founding_families'
    | 'erased_third_family'
    | 'echo_stones'
    | 'listening_ability'
    | 'david_wanjiru_disappearance'
    | 'juma_investigation_transformation'
    | 'political_historical_conspiracy';
  title: string;
  summary: string;
  spoilerKeywords: string[];
}

export const ECHOES_CANON_ELEMENTS: readonly EchoesCanonElement[] = [
  {
    id: 'mji_accord',
    title: 'The Mji Accord',
    summary: 'Not merely a land deal, but a genocide pact signed by the Mbele and Omondi families to erase the Third Family.',
    spoilerKeywords: ['mji accord'],
  },
  {
    id: 'three_founding_families',
    title: 'The Three Founding Families',
    summary: 'The Mbele (built the city), the Omondi (protected the city), and the Third Family (guarded the Echo Stones).',
    spoilerKeywords: ['founding families'],
  },
  {
    id: 'erased_third_family',
    title: 'The Erased Third Family',
    summary: 'The original Echo Keepers destroyed in the Northern Frontier thirty years ago; their descendants survive in secret across the country.',
    spoilerKeywords: ['third family', 'erased family'],
  },
  {
    id: 'echo_stones',
    title: 'The Echo Stones',
    summary: 'Crystalline artifacts created by the Sundering that preserve human memory—now weaponized by the Nyota Corporation.',
    spoilerKeywords: ['echo stone', 'echo stones'],
  },
  {
    id: 'listening_ability',
    title: 'The Listening Ability',
    summary: 'Expanded into Echo Vision, Echo Pulse, Echo Listening, and Echo Weaving for uncovering hidden memories.',
    spoilerKeywords: ['listening ability'],
  },
  {
    id: 'david_wanjiru_disappearance',
    title: 'David "Mzee" Wanjiru’s Disappearance',
    summary: 'A former Mbele soldier who defected to save Keepers in the Northern Frontier, became a Keeper himself, and vanished fighting Nyota.',
    spoilerKeywords: ['mzee wanjiru', 'wanjiru disappearance'],
  },
  {
    id: 'juma_investigation_transformation',
    title: 'Juma’s Investigation & Transformation',
    summary: 'From arriving in Mji Mkuu with 5,000 KSh to uncovering his lineage across 8 regions and confronting the cost of saving memory itself.',
    spoilerKeywords: ['juma transformation'],
  },
  {
    id: 'political_historical_conspiracy',
    title: 'The Political & Historical Conspiracy',
    summary: 'Project Architect and the Silencer—Nyota Corporation’s planned coup to erase or rewrite Mji Mkuu’s memory.',
    spoilerKeywords: ['conspiracy'],
  },
] as const;

export const ECHOES_STORY_BIBLE_STATUS = {
  fullBibleLoaded: true,
  expectedEpisodeCount: 25,
  loadedEpisodeCount: ECHOES_EPISODES.length,
  suppliedElementCount: ECHOES_CANON_ELEMENTS.length,
  version: STORY_BIBLE_META.version,
  pdfPagesRead: 57,
  missingSectionsNote:
    'Complete Season 1 Story Bible v2.0 (57 rendered pages, Parts 1–4) loaded: 5 Acts, 25 Episodes, 8 Regions, 8 Factions, and 6 Endings.',
} as const;

export interface ActiveChapterDef {
  chapter: number;
  title: string;
  subtitle: string;
  logline: string;
}

export const ECHOES_CHAPTERS: ActiveChapterDef[] = ECHOES_ACTS.map((act) => ({
  chapter: act.act,
  title: act.title,
  subtitle: `Episodes ${act.episodeRange[0]}–${act.episodeRange[1]} · ${act.regionsSummary}`,
  logline: act.theme,
}));

export const ACTIVE_DECISION_IDS: readonly DecisionId[] = [];
export const ACTIVE_ENDING_IDS: readonly EchoesEndingId[] = [
  'ending_keepers_sacrifice',
  'ending_survivor',
  'ending_revolution',
  'ending_reconciliation',
  'ending_architects_gambit',
  'ending_long_way_home',
];

export const ACTIVE_DECISIONS: Partial<Record<DecisionId, DecisionDef>> = {};

export const ACTIVE_ENDINGS: Partial<Record<EndingId, EndingDef>> = Object.fromEntries(
  ECHOES_ENDINGS.map((end) => [
    end.id,
    {
      id: end.id as EndingId,
      title: end.title,
      roman: `Ending ${end.number} · ${end.tier.toUpperCase()}`,
      tagline: end.requirementsLabel,
      accentColor: end.accentColor,
      epilogueParagraphs: [end.description],
      bonusCash: end.tier === 'true' ? 10000 : end.tier === 'secret' ? 7500 : 5000,
      bonusXp: end.tier === 'true' ? 2000 : 1200,
      cityImpact: end.description,
    } satisfies EndingDef,
  ])
);

export const ECHOES_CUTSCENES: Record<string, CutsceneDef> = {
  echoes_game_intro: {
    id: 'echoes_game_intro',
    title: ACTIVE_CAMPAIGN_TITLE,
    kicker: 'MJI MKUU — 2031',
    musicMood: 'mystery',
    skippable: true,
    shots: [
      {
        id: 'echoes_intro_1',
        speaker: 'Narrator',
        speakerId: 'narrator',
        text: 'Juma arrives in Mji Mkuu with a backpack, 5,000 KSh, and a single name: Malik Omondi.',
        swahiliTag: 'Karibu Mji Mkuu',
        cameraMode: 'skyline',
        camPos: { x: -82, y: 48, z: 68 },
        camPanTo: { x: -42, y: 30, z: 26 },
        camLook: { x: -24, y: 16, z: -22 },
        fov: 50,
        durationSec: 5.5,
        timeOfDayHint: 6.8,
        titleCard: {
          kicker: 'ECHOES OF MJI MKUU',
          title: 'THE JUMA CHRONICLES',
          subtitle: 'SEASON 1: THE LONG WAY HOME',
        },
        sting: 'intro',
      },
      {
        id: 'echoes_intro_2',
        speaker: 'Narrator',
        speakerId: 'narrator',
        text: 'The city took everything from him. The country will give it back.',
        cameraMode: 'pan',
        camPos: { x: 42, y: 18, z: 88 },
        camPanTo: { x: 10, y: 14, z: 42 },
        camLook: { x: -16, y: 12, z: -18 },
        fov: 46,
        durationSec: 5.2,
        timeOfDayHint: 8.2,
      },
      {
        id: 'echoes_intro_3',
        speaker: 'David Wanjiru',
        speakerId: 'david',
        text: 'Find the Keepers. They will show you the way.',
        cameraMode: 'pan',
        camPos: { x: 64, y: 10, z: 118 },
        camPanTo: { x: 52, y: 4.2, z: 112 },
        camLook: { x: 48, y: 2.0, z: 112 },
        fov: 43,
        durationSec: 5.5,
        timeOfDayHint: 9.0,
        titleCard: {
          kicker: 'ACT 1: THE CITY',
          title: 'EPISODE 1: ARRIVAL',
          subtitle: 'Central Station Café · Mji Mkuu',
        },
        sting: 'chapter',
      },
    ],
  },
};

function mapRegionToDistrict(regionId: string): DistrictId {
  switch (regionId) {
    case 'mji_mkuu':
      return 'cbd';
    case 'nakuru':
    case 'great_rift':
      return 'suburban';
    case 'mount_nyota':
      return 'university_north';
    case 'nyika':
      return 'eastlands';
    case 'ziwa_kubwa':
    case 'bandari':
      return 'coastal';
    case 'northern_frontier':
      return 'upper_hill';
    default:
      return 'cbd';
  }
}

/**
 * Generates all 25 canonical Season 1 main episodes as sequential playable MissionDefs.
 */
export function createEchoesInitialMissions(): MissionDef[] {
  return ECHOES_EPISODES.map((ep, idx) => {
    const actDef = ECHOES_ACTS.find((a) => a.act === ep.act);
    const prevEp = idx > 0 ? ECHOES_EPISODES[idx - 1] : null;
    const region = getRegionById(ep.regionId);
    const primaryRadius = ep.regionId === 'mji_mkuu' ? 16 : 22;

    const objectives = ep.objectives.map((label, oIdx) => {
      const isLast = oIdx === ep.objectives.length - 1;
      const offsetX = isLast ? 0 : (oIdx - Math.floor(ep.objectives.length / 2)) * 4;
      const offsetZ = isLast ? 0 : (oIdx % 2 === 0 ? -3 : 3);
      return {
        id: `${ep.id}_obj_${oIdx + 1}`,
        label,
        description: `${region.name} · ${ep.setting}`,
        type: (isLast ? 'reach' : 'explore') as 'reach' | 'explore',
        targetPos: { x: ep.targetPos.x + offsetX, z: ep.targetPos.z + offsetZ },
        radius: isLast ? primaryRadius : 0, // Sub-steps display in journal; reaching targetPos advances or manual action completes
        completed: false,
      };
    });

    return {
      id: ep.id,
      code: ep.code,
      chapter: ep.act,
      chapterTitle: actDef ? actDef.title : `ACT ${ep.act}`,
      category: 'story',
      style: ep.act === 5 ? 'cinematic' : ep.act === 3 ? 'exploration' : 'investigation',
      title: ep.title,
      giver: 'The Juma Chronicles',
      districtId: mapRegionToDistrict(ep.regionId),
      introCutsceneId: ep.episodeNumber === 1 ? ACTIVE_INTRO_CUTSCENE_ID : undefined,
      requires: prevEp ? [prevEp.id] : undefined,
      summary: `${ep.summary} (${ep.setting} · ${ep.runtime})`,
      rewardCash: 1500 + ep.episodeNumber * 200,
      rewardXp: 300 + ep.episodeNumber * 45,
      objectives,
    };
  });
}

export const ACTIVE_CAMPAIGN = {
  id: ACTIVE_CAMPAIGN_ID,
  title: ACTIVE_CAMPAIGN_TITLE,
  shortTitle: ACTIVE_CAMPAIGN_SHORT_TITLE,
  subtitle: ACTIVE_CAMPAIGN_SUBTITLE,
  entryMissionId: ACTIVE_ENTRY_MISSION_ID,
  introCutsceneId: ACTIVE_INTRO_CUTSCENE_ID,
  chapters: ECHOES_CHAPTERS,
  canonElements: ECHOES_CANON_ELEMENTS,
  storyBibleStatus: ECHOES_STORY_BIBLE_STATUS,
} as const;
