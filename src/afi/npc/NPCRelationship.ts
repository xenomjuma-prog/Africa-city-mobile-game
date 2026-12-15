import { getNpcById } from '../../game/npc/NpcCatalog';
import { getLatestNpcDecisionReaction } from '../../game/npc/NpcCatalog';
import { getRelationshipTier } from '../../game/story/StoryCatalog';
import type { NpcId, StoryState } from '../../game/types';
import type { AFIContextSnapshot, AFIEmotion, AFINPCPersonalityProfile } from '../types/AFITypes';

export interface NPCRelationshipAssessment {
  score: number;
  tierLabel: string;
  tierColor: string;
  effectiveTone: AFIEmotion;
  decisionReaction: string | null;
}

export function assessNPCRelationship(
  profile: AFINPCPersonalityProfile,
  context: AFIContextSnapshot
): NPCRelationshipAssessment {
  const story: StoryState = context.story;
  if (profile.isAmbient) {
    return {
      score: 0,
      tierLabel: 'Citizen',
      tierColor: '#cbd5e1',
      effectiveTone: profile.currentTone,
      decisionReaction: null,
    };
  }

  const score = story.relationships[profile.npcId as NpcId] ?? 0;
  const tier = getRelationshipTier(score);

  let effectiveTone: AFIEmotion = profile.currentTone;
  if (score <= -20) {
    effectiveTone = 'guarded';
  } else if (score < 0) {
    effectiveTone = 'cautious';
  } else if (score >= 45) {
    effectiveTone = 'proud';
  } else if (score >= 25 && effectiveTone === 'neutral') {
    effectiveTone = 'warm';
  }

  const catalogNpc = getNpcById(profile.npcId);
  let decisionReaction = catalogNpc
    ? getLatestNpcDecisionReaction(catalogNpc, story)
    : null;

  // Also check Season 1 dec_chron_s1 explicitly if not matched above
  if (!decisionReaction && catalogNpc?.decisionReactions && story.decisions.dec_chron_s1) {
    decisionReaction =
      catalogNpc.decisionReactions[`dec_chron_s1:${story.decisions.dec_chron_s1}`] ?? null;
  }

  return {
    score,
    tierLabel: tier.label,
    tierColor: tier.color,
    effectiveTone,
    decisionReaction,
  };
}
