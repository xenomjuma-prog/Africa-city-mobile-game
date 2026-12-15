import { DECISIONS, ENDINGS, STORY_CHAPTERS } from '../../game/story/StoryCatalog';
import type { DecisionId } from '../../game/types';
import type { AFIContextSnapshot, AFIStoryRestriction } from '../types/AFITypes';

export interface StoryFactEntry {
  id: string;
  fact: string;
  requiredCompletedMission?: string;
  requiredFlag?: string;
  requiredDecision?: DecisionId;
  spoilerKeywords: string[];
}

export const STORY_CANON_FACTS: StoryFactEntry[] = [
  {
    id: 'juma_return',
    fact: 'Juma recently returned to Mji Mkuu after five years away.',
    spoilerKeywords: [],
  },
  {
    id: 'juma_rented_home',
    fact: 'Juma secured his own place in Kilimani to begin building his independent life.',
    requiredFlag: 'homeRented',
    spoilerKeywords: [],
  },
  {
    id: 'malik_cafe_father_records',
    fact: 'Malik confirmed at Central Station Café that Juma’s late father left behind historical business records.',
    requiredFlag: 'malikCafeSceneCompleted',
    spoilerKeywords: ['records', 'ledger', 'father', 'co-op', 'agreement'],
  },
  {
    id: 'nadia_westgate_audit',
    fact: 'Business strategist Nadia analyzed commercial permits and Juma’s father’s reciprocal equity clause at Westgate Galleria.',
    requiredCompletedMission: 'chron_s1_02',
    spoilerKeywords: ['equity', 'clause', 'permits', 'audit'],
  },
  {
    id: 'amina_westlands_lead',
    fact: 'Amina uncovered disputed Westlands development deeds connected to Juma’s family archive.',
    requiredCompletedMission: 'chron_s1_03',
    spoilerKeywords: ['eviction', 'deed', 'dispute'],
  },
  {
    id: 'victor_alliance_choice',
    fact: 'Juma made his Season 1 strategic choice between Victor Mbele and Malik & Nadia’s independent transit network.',
    requiredDecision: 'dec_chron_s1',
    spoilerKeywords: ['victor deal', 'season 1 finale', 'alliance'],
  },
  {
    id: 'season1_finale_plaza',
    fact: 'Juma rallied allies at Uhuru Plaza beneath Mji Mkuu Tower to conclude Season 1.',
    requiredCompletedMission: 'chron_s1_05',
    spoilerKeywords: ['night over mji mkuu', 'finale rally'],
  },
  {
    id: 'jacaranda_final_ending',
    fact: 'The truth of the Jacaranda Ledger has reshaped Mji Mkuu’s skyline and communities.',
    requiredDecision: 'dec_final',
    spoilerKeywords: ['ending', 'crown of glass', 'ghosts of pwani'],
  },
];

export const UNRELEASED_SEASON_SPOILERS = [
  'season 2',
  'season two',
  'chron_s2',
  'future season',
];

export function isStoryFactUnlocked(
  entry: StoryFactEntry,
  context: AFIContextSnapshot
): boolean {
  const flags = context.story.storyFlags || {};
  if (entry.id === 'juma_rented_home' && context.rentedHomeId) {
    return true;
  }
  if (
    entry.requiredCompletedMission &&
    !context.completedMissionIds.includes(entry.requiredCompletedMission)
  ) {
    return false;
  }
  if (entry.requiredFlag && !flags[entry.requiredFlag]) {
    return false;
  }
  if (entry.requiredDecision && !context.story.decisions[entry.requiredDecision]) {
    return false;
  }
  return true;
}

export function getUnlockedStoryFacts(context: AFIContextSnapshot): string[] {
  return STORY_CANON_FACTS.filter((entry) => isStoryFactUnlocked(entry, context)).map(
    (entry) => entry.fact
  );
}

export function getKnowledgeStageLabel(context: AFIContextSnapshot): string {
  if (context.story.completedEndingId) {
    return `Post-Finale (${ENDINGS[context.story.completedEndingId].title})`;
  }
  if (context.completedMissionIds.includes('chron_s1_05')) {
    return 'Season 1 Complete';
  }
  if (context.missionId) {
    return `Active: ${context.missionId}`;
  }
  const ch = STORY_CHAPTERS.find((c) => c.chapter === context.story.currentChapter);
  return ch ? ch.title : 'Season 1: A New Beginning';
}

export function computeStoryRestrictions(
  npcBlockedTopics: string[],
  context: AFIContextSnapshot
): AFIStoryRestriction {
  const lockedSpoilerTopics = STORY_CANON_FACTS.filter(
    (entry) => !isStoryFactUnlocked(entry, context)
  ).flatMap((entry) => entry.spoilerKeywords);

  return {
    spoilerFree: true,
    blockedTopics: [...new Set([...UNRELEASED_SEASON_SPOILERS, ...npcBlockedTopics, ...lockedSpoilerTopics])],
    knowledgeStage: getKnowledgeStageLabel(context),
    reason: 'Characters may only reference events Juma has already reached or completed.',
  };
}

export function isQuestionAskingForLockedSpoiler(
  message: string,
  restrictions: AFIStoryRestriction
): boolean {
  const low = message.toLowerCase();
  if (UNRELEASED_SEASON_SPOILERS.some((kw) => low.includes(kw))) {
    return true;
  }
  if (
    low.includes('spoiler') ||
    low.includes('ending') ||
    low.includes('what happens later') ||
    low.includes('what happens next mission') ||
    low.includes('mwisho wa stori')
  ) {
    return true;
  }
  return restrictions.blockedTopics.some((t) => t.length > 4 && low.includes(t.toLowerCase()));
}

export function getDecisionLabelsSummary(context: AFIContextSnapshot): string[] {
  const out: string[] = [];
  for (const [dId, optId] of Object.entries(context.story.decisions)) {
    const def = DECISIONS[dId as DecisionId];
    const opt = def?.options.find((o) => o.id === optId);
    if (opt) out.push(opt.outcomeTag);
  }
  return out;
}
