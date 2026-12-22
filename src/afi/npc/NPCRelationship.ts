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
  const decisionReaction = catalogNpc
    ? getLatestNpcDecisionReaction(catalogNpc, story)
    : null;

  return {
    score,
    tierLabel: tier.label,
    tierColor: tier.color,
    effectiveTone,
    decisionReaction,
  };
}
