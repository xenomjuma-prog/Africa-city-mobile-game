import type { CutsceneDef, DecisionDef, DecisionId, EndingDef, EndingId, MissionDef } from '../types';

/**
 * Official Active Campaign — ECHOES OF MJI MKUU — THE JUMA CHRONICLES
 *
 * CANON INTEGRITY NOTICE:
 *   Only the eight core narrative elements supplied in the storyline transition brief
 *   are recorded below. No missing story-bible chapters, dialogue scripts, plot twists,
 *   decisions, or endings have been invented.
 */

export const ACTIVE_CAMPAIGN_ID = 'echoes_of_mji_mkuu' as const;
export const ACTIVE_CAMPAIGN_TITLE = 'ECHOES OF MJI MKUU — THE JUMA CHRONICLES' as const;
export const ACTIVE_CAMPAIGN_SHORT_TITLE = 'Echoes of Mji Mkuu' as const;
export const ACTIVE_CAMPAIGN_SUBTITLE = 'Season 1: THE LONG WAY HOME' as const;
export const ACTIVE_ENTRY_MISSION_ID = 'echoes_01_foundation' as const;
export const ACTIVE_INTRO_CUTSCENE_ID = 'echoes_game_intro' as const;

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
    summary: 'A foundational pillar of Mji Mkuu’s hidden history (full canonical text awaiting supplied story bible).',
    spoilerKeywords: ['mji accord'],
  },
  {
    id: 'three_founding_families',
    title: 'The Three Founding Families',
    summary: 'The three founding families at the root of the Mji Mkuu mystery (full canonical profiles awaiting supplied story bible).',
    spoilerKeywords: ['founding families'],
  },
  {
    id: 'erased_third_family',
    title: 'The Erased Third Family',
    summary: 'The third founding family removed from the official record (full canonical history awaiting supplied story bible).',
    spoilerKeywords: ['third family', 'erased family'],
  },
  {
    id: 'echo_stones',
    title: 'The Echo Stones',
    summary: 'Central artifacts of the Echoes of Mji Mkuu universe (full canonical lore awaiting supplied story bible).',
    spoilerKeywords: ['echo stone', 'echo stones'],
  },
  {
    id: 'listening_ability',
    title: 'The Listening Ability',
    summary: 'The Listening ability tied to Juma’s journey (full canonical rules and scenes awaiting supplied story bible).',
    spoilerKeywords: ['listening ability'],
  },
  {
    id: 'david_wanjiru_disappearance',
    title: 'David "Mzee" Wanjiru’s Disappearance',
    summary: 'The disappearance of David "Mzee" Wanjiru that anchors the investigation (full canonical timeline awaiting supplied story bible).',
    spoilerKeywords: ['mzee wanjiru', 'wanjiru disappearance'],
  },
  {
    id: 'juma_investigation_transformation',
    title: 'Juma’s Investigation & Transformation',
    summary: 'Juma’s investigation and personal transformation across Mji Mkuu (full canonical arc awaiting supplied story bible).',
    spoilerKeywords: ['juma transformation'],
  },
  {
    id: 'political_historical_conspiracy',
    title: 'The Political & Historical Conspiracy',
    summary: 'The political and historical conspiracy surrounding Mji Mkuu (full canonical factions and revelations awaiting supplied story bible).',
    spoilerKeywords: ['conspiracy'],
  },
] as const;

export const ECHOES_STORY_BIBLE_STATUS = {
  fullBibleLoaded: false,
  expectedEpisodeCount: 25,
  loadedEpisodeCount: 0,
  suppliedElementCount: ECHOES_CANON_ELEMENTS.length,
  missingSectionsNote:
    'The supplied four-part story bible for ECHOES OF MJI MKUU — THE JUMA CHRONICLES (Season 1: THE LONG WAY HOME, 25 episodes) was not present in the repository or attachments. Episode scripts, dialogue beats, decisions, missions, and endings are intentionally held open rather than invented.',
} as const;

export interface ActiveChapterDef {
  chapter: number;
  title: string;
  subtitle: string;
  logline: string;
}

export const ECHOES_CHAPTERS: ActiveChapterDef[] = [
  {
    chapter: 1,
    title: 'ECHOES OF MJI MKUU — THE JUMA CHRONICLES',
    subtitle: 'Season 1: THE LONG WAY HOME · 25 Episodes Pending Four-Part Story Bible',
    logline:
      'Active campaign foundation built around the Mji Accord, the three founding families, the erased Third Family, the Echo Stones, the Listening ability, David "Mzee" Wanjiru’s disappearance, Juma’s investigation and transformation, and the political and historical conspiracy surrounding Mji Mkuu.',
  },
];

export const ACTIVE_DECISION_IDS: readonly DecisionId[] = [];
export const ACTIVE_ENDING_IDS: readonly EndingId[] = [];
export const ACTIVE_DECISIONS: Partial<Record<DecisionId, DecisionDef>> = {};
export const ACTIVE_ENDINGS: Partial<Record<EndingId, EndingDef>> = {};

export const ECHOES_CUTSCENES: Record<string, CutsceneDef> = {
  echoes_game_intro: {
    id: 'echoes_game_intro',
    title: ACTIVE_CAMPAIGN_TITLE,
    kicker: 'OFFICIAL MAIN CAMPAIGN',
    musicMood: 'mystery',
    skippable: true,
    shots: [
      {
        id: 'echoes_intro_1',
        speaker: 'Narrator',
        speakerId: 'narrator',
        text: 'Welcome to Mji Mkuu. Beneath the living skyline lies a new chapter: ECHOES OF MJI MKUU — THE JUMA CHRONICLES.',
        swahiliTag: 'Karibu Mji Mkuu',
        cameraMode: 'skyline',
        camPos: { x: -82, y: 48, z: 68 },
        camPanTo: { x: -42, y: 30, z: 26 },
        camLook: { x: -24, y: 16, z: -22 },
        fov: 50,
        durationSec: 6.0,
        timeOfDayHint: 6.8,
        titleCard: {
          kicker: 'AFRICA CITY',
          title: 'ECHOES OF MJI MKUU',
          subtitle: 'SEASON 1: THE LONG WAY HOME',
        },
        sting: 'intro',
      },
      {
        id: 'echoes_intro_2',
        speaker: 'Narrator',
        speakerId: 'narrator',
        text: 'The Mji Accord. The three founding families — and the erased Third Family. The Echo Stones, and the Listening ability.',
        cameraMode: 'pan',
        camPos: { x: 42, y: 18, z: 88 },
        camPanTo: { x: 10, y: 14, z: 42 },
        camLook: { x: -16, y: 12, z: -18 },
        fov: 46,
        durationSec: 6.5,
        timeOfDayHint: 8.2,
      },
      {
        id: 'echoes_intro_3',
        speaker: 'Narrator',
        speakerId: 'narrator',
        text: 'David "Mzee" Wanjiru has disappeared. Juma’s investigation and transformation begin amid the political and historical conspiracy surrounding Mji Mkuu.',
        cameraMode: 'pan',
        camPos: { x: 64, y: 10, z: 118 },
        camPanTo: { x: 54, y: 4.5, z: 107 },
        camLook: { x: 52, y: 2.0, z: 104 },
        fov: 43,
        durationSec: 6.5,
        timeOfDayHint: 9.0,
        titleCard: {
          kicker: 'THE JUMA CHRONICLES',
          title: 'PROLOGUE READY',
          subtitle: 'Full story-bible scenes awaiting canonical import',
        },
        sting: 'chapter',
      },
    ],
  },
};

export function createEchoesInitialMissions(): MissionDef[] {
  return [
    {
      id: ACTIVE_ENTRY_MISSION_ID,
      code: 'ECHOES-01',
      chapter: 1,
      chapterTitle: 'Echoes of Mji Mkuu — The Juma Chronicles',
      category: 'story',
      style: 'cinematic',
      title: 'Begin the Investigation',
      giver: 'The Juma Chronicles',
      districtId: 'cbd',
      introCutsceneId: ACTIVE_INTRO_CUTSCENE_ID,
      summary:
        'Canonical opening entry point for ECHOES OF MJI MKUU — THE JUMA CHRONICLES. Explore Mji Mkuu freely while awaiting the full supplied story-bible mission script covering the Mji Accord, the three founding families, the erased Third Family, the Echo Stones, the Listening ability, David "Mzee" Wanjiru’s disappearance, and the conspiracy surrounding Mji Mkuu.',
      rewardCash: 0,
      rewardXp: 0,
      objectives: [
        {
          id: 'echoes_01_orient',
          label: 'Explore Central Grand Station & Mji Mkuu',
          description:
            'Open-world districts, interiors, vehicles, transit, and housing are ready. Full mission steps will be loaded when the canonical Echoes of Mji Mkuu story bible is supplied.',
          type: 'explore',
          targetPos: { x: -16, z: -18 },
          radius: 0,
          completed: false,
        },
      ],
    },
  ];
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
