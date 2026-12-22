import {
  ACTIVE_CAMPAIGN_TITLE,
  ACTIVE_DECISIONS,
  ACTIVE_ENDINGS,
  ECHOES_CANON_ELEMENTS,
  STORY_CHAPTERS,
} from '../../game/story/StoryCatalog';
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

/**
 * Active canonical story facts strictly derived from the eight supplied
 * ECHOES OF MJI MKUU — THE JUMA CHRONICLES elements. No legacy campaign
 * spoilers or unprovided story-bible plot twists are placed here.
 */
export const STORY_CANON_FACTS: StoryFactEntry[] = [
  {
    id: 'echoes_campaign_active',
    fact: `The active story universe is ${ACTIVE_CAMPAIGN_TITLE}.`,
    spoilerKeywords: [],
  },
  ...ECHOES_CANON_ELEMENTS.map((el) => ({
    id: el.id,
    fact: `${el.title}: ${el.summary}`,
    requiredFlag: `echoes_canon_${el.id}`,
    spoilerKeywords: el.spoilerKeywords,
  })),
];

export const UNRELEASED_SEASON_SPOILERS = [
  'season 2',
  'season two',
  'future season',
  'unreleased episode',
];

export function isStoryFactUnlocked(
  entry: StoryFactEntry,
  context: AFIContextSnapshot
): boolean {
  const flags = context.story.storyFlags || {};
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
  if (context.story.completedEndingId && ACTIVE_ENDINGS[context.story.completedEndingId]) {
    return `Post-Finale (${ACTIVE_ENDINGS[context.story.completedEndingId]!.title})`;
  }
  if (context.missionId) {
    return `Active: ${context.missionId}`;
  }
  const ch = STORY_CHAPTERS.find((c) => c.chapter === context.story.currentChapter);
  return ch ? ch.title : ACTIVE_CAMPAIGN_TITLE;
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
    blockedTopics: [
      ...new Set([...UNRELEASED_SEASON_SPOILERS, ...npcBlockedTopics, ...lockedSpoilerTopics]),
    ],
    knowledgeStage: getKnowledgeStageLabel(context),
    reason: 'Characters only reference canonical ECHOES OF MJI MKUU events Juma has reached.',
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
    const def = ACTIVE_DECISIONS[dId as DecisionId];
    const opt = def?.options.find((o) => o.id === optId);
    if (opt) out.push(opt.outcomeTag);
  }
  return out;
}
