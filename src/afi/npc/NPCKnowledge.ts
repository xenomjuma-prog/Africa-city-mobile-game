import {
  computeStoryRestrictions,
  getUnlockedStoryFacts,
  isQuestionAskingForLockedSpoiler,
} from '../knowledge/StoryKnowledge';
import type {
  AFIContextSnapshot,
  AFILanguage,
  AFINPCPersonalityProfile,
  AFIStoryRestriction,
  AFITopic,
} from '../types/AFITypes';

export interface ScopedNpcKnowledgeResult {
  scopedFacts: string[];
  storyRestrictions: AFIStoryRestriction;
  secretLockedReason: string | null;
}

export function buildScopedNpcKnowledge(
  profile: AFINPCPersonalityProfile,
  context: AFIContextSnapshot
): ScopedNpcKnowledgeResult {
  const unlockedGlobal = getUnlockedStoryFacts(context);
  const npcSpecificFacts: string[] = [];

  for (const evId of profile.knownStoryEvents) {
    if (evId === 'juma_return') {
      npcSpecificFacts.push(`Knows ${context.playerName} just returned to Mji Mkuu.`);
    } else if (evId === 'juma_rented_home' && context.rentedHomeId) {
      npcSpecificFacts.push(`Knows Juma found accommodation in Kilimani.`);
    } else if (
      evId === 'malik_cafe_father_records' &&
      context.story.storyFlags?.malikCafeSceneCompleted
    ) {
      npcSpecificFacts.push(`Knows Malik shared historical route records tied to Juma’s late father.`);
    } else if (
      evId === 'nadia_westgate_audit' &&
      context.completedMissionIds.includes('chron_s1_02')
    ) {
      npcSpecificFacts.push(`Knows Nadia examined commercial permits and the old cooperative equity clause.`);
    } else if (
      evId === 'amina_westlands_lead' &&
      context.completedMissionIds.includes('chron_s1_03')
    ) {
      npcSpecificFacts.push(`Knows Amina found disputed Westlands development deeds.`);
    } else if (
      evId === 'victor_alliance_choice' &&
      context.story.decisions.dec_chron_s1
    ) {
      npcSpecificFacts.push(`Knows Juma’s Season 1 strategic alliance decision.`);
    }
  }

  const storyRestrictions = computeStoryRestrictions(
    profile.knowledgeBoundaries.blockedSpoilerTopics,
    context
  );

  return {
    scopedFacts: [...new Set([...npcSpecificFacts, ...unlockedGlobal])].slice(0, 8),
    storyRestrictions,
    secretLockedReason: null,
  };
}

export function checkNpcTopicAccess(
  profile: AFINPCPersonalityProfile,
  topic: AFITopic,
  message: string,
  context: AFIContextSnapshot
): { allowed: boolean; deflectionLine?: Record<AFILanguage, string>; storyRestrictions: AFIStoryRestriction } {
  const storyRestrictions = computeStoryRestrictions(
    profile.knowledgeBoundaries.blockedSpoilerTopics,
    context
  );

  // Check character-specific mission gates
  for (const [secretKey, reqMissions] of Object.entries(
    profile.knowledgeBoundaries.requiresCompletedMissionForSecrets
  )) {
    const hasAccess = reqMissions.every((m) => context.completedMissionIds.includes(m));
    if (hasAccess) continue;

    if (
      (secretKey === 'father_records' || secretKey === 'father_ledger_details') &&
      topic === 'father_records' &&
      !context.story.storyFlags?.malikCafeSceneCompleted
    ) {
      return {
        allowed: false,
        storyRestrictions,
        deflectionLine: {
          en:
            profile.npcId === 'malik'
              ? 'Slow down, brother — let’s settle the station chaos first and sit down inside Central Station Café before we dig into old family papers.'
              : 'Wait until you sit down with Malik at Station Café and hear what he kept safe first — some doors open one step at a time.',
          sw:
            profile.npcId === 'malik'
              ? 'Subiri kidogo ndugu — tumalize shughuli za kituo kwanza kisha tukae Station Café tuzungumzie makaratasi ya zamani.'
              : 'Subiri kwanza ukae na Malik pale Station Café kabla hatujafungua masuala ya kumbukumbu za zamani.',
          sheng:
            'Tulia kwanza bro — tuketi pale Station Café kwanza ndio tufungue hizo story za zamani.',
        },
      };
    }

    if (
      (secretKey === 'equity_clause' || secretKey === 'westlands_dispute' || secretKey === 'tower_terms') &&
      topic === 'westlands_deal'
    ) {
      return {
        allowed: false,
        storyRestrictions,
        deflectionLine: {
          en: 'Those Westlands filings aren’t public yet — finish your current Station Café and Galleria groundwork first, and the numbers will speak clearly.',
          sw: 'Hati hizo za Westlands bado hazijaiva — kamilisha hatua zako za sasa kwanza ndipo maelezo yatafunuka.',
          sheng: 'Hizo files za Westlands bado hazijakuwa clear — maliza step ya saa hii kwanza.',
        },
      };
    }
  }

  if (profile.isAmbient && (topic === 'father_records' || topic === 'westlands_deal')) {
    return {
      allowed: false,
      storyRestrictions,
      deflectionLine: {
        en: `I’m just trying to get through my shift in ${profile.locationLabel}, friend — private corporate deeds and old family files are above my pay grade.`,
        sw: `Mimi ni mkaazi wa kawaida hapa ${profile.locationLabel} tu — siri za mikataba mikubwa sizijui.`,
        sheng: `Mimi ni wa hustle za kawaida hapa ${profile.locationLabel} — mambo ya big office files siyajui.`,
      },
    };
  }

  if (isQuestionAskingForLockedSpoiler(message, storyRestrictions)) {
    return {
      allowed: false,
      storyRestrictions,
      deflectionLine: {
        en: 'Nobody in Mji Mkuu knows tomorrow’s chapter before it is written, Juma. Focus on the road right in front of you.',
        sw: 'Hakuna anayejua kesho ya Mji Mkuu kabla haijafika, Juma. Fanya hatua ya leo kwanza.',
        sheng: 'Hakuna mtu anajua kesho ya mji mapema hivyo, Juma — piga hatua ya leo first.',
      },
    };
  }

  return { allowed: true, storyRestrictions };
}
