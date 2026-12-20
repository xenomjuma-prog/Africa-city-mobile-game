import type { AVEMainCharacterId } from '../types/AVEVoiceTypes';
import type { AVECharacterDeliveryProfile } from './AVEExpressionTypes';

/**
 * Fictional character delivery profiles for all 7 main Mji Mkuu Chronicles characters.
 *
 * CRITICAL:
 * - Juma, Malik Omondi, and Nadia preserve normalPaceMultiplier = 1.00 so their
 *   protected Phase 1 Tecno Spark 20 Pro+ speeds stay completely unchanged in neutral speech.
 * - These are fictional performance direction profiles, NOT instructions to imitate real people.
 */
export const AVE_CHARACTER_DELIVERY_PROFILES: Record<
  AVEMainCharacterId,
  AVECharacterDeliveryProfile
> = {
  juma: {
    characterId: 'juma',
    profileId: 'juma_calm_determined',
    displayName: 'Juma · Calm & Determined',
    traits: ['calm', 'observant', 'determined', 'thoughtful'],
    fictionalProfileNote: 'Fictional protagonist delivery profile (steady, observant cadence).',
    normalPaceMultiplier: 1.0,
    preferredSentencePauseMs: 170,
    preferredClausePauseMs: 95,
    preferredTurnGapMs: 180,
    sentenceRhythm: 'measured_thoughtful',
    speakingConsistency: 0.85,
    conversationalResponseTiming: 'balanced',
    safeSpeedMin: 0.9,
    safeSpeedMax: 1.1,
    emotionBias: {
      curious: 0.35,
      serious: 0.25,
      concerned: 0.2,
      neutral: 0.2,
    },
    deliveryPatterns: [
      'Brief reflective beat before key questions',
      'Even, grounded sentence endings without rushing',
      'Slight forward pace only when determined or excited',
    ],
  },
  malik: {
    characterId: 'malik',
    profileId: 'malik_warm_conversational',
    displayName: 'Malik Omondi · Friendly & Conversational',
    traits: ['friendly', 'humorous', 'confident', 'conversational'],
    fictionalProfileNote: 'Fictional transit-founder delivery profile (warm, relaxed rhythm).',
    normalPaceMultiplier: 1.0,
    preferredSentencePauseMs: 145,
    preferredClausePauseMs: 85,
    preferredTurnGapMs: 140,
    sentenceRhythm: 'warm_conversational',
    speakingConsistency: 0.78,
    conversationalResponseTiming: 'quick',
    safeSpeedMin: 0.88,
    safeSpeedMax: 1.1,
    emotionBias: {
      happy: 0.35,
      reassuring: 0.25,
      excited: 0.15,
      curious: 0.15,
    },
    deliveryPatterns: [
      'Natural quick turn-taking with friends',
      'Lighter conversational pauses around jokes and greetings',
      'Steadier, slower cadence when discussing serious history',
    ],
  },
  nadia: {
    characterId: 'nadia',
    profileId: 'nadia_analytical_composed',
    displayName: 'Nadia · Analytical & Composed',
    traits: ['intelligent', 'composed', 'analytical', 'articulate'],
    fictionalProfileNote: 'Fictional strategist delivery profile (crisp, structured articulation).',
    normalPaceMultiplier: 1.0,
    preferredSentencePauseMs: 185,
    preferredClausePauseMs: 105,
    preferredTurnGapMs: 190,
    sentenceRhythm: 'crisp_analytical',
    speakingConsistency: 0.92,
    conversationalResponseTiming: 'balanced',
    safeSpeedMin: 0.91,
    safeSpeedMax: 1.09,
    emotionBias: {
      serious: 0.35,
      curious: 0.3,
      neutral: 0.25,
    },
    deliveryPatterns: [
      'Clean clause breaks before analytical conclusions',
      'Highly consistent speaking rate across scenes',
      'Restrained speed shifts even during surprises',
    ],
  },
  amina: {
    characterId: 'amina',
    profileId: 'amina_confident_expressive',
    displayName: 'Amina · Confident & Expressive',
    traits: ['confident', 'independent', 'expressive', 'direct'],
    fictionalProfileNote: 'Fictional neighborhood-host delivery profile (clear, warm, direct).',
    normalPaceMultiplier: 1.0,
    preferredSentencePauseMs: 155,
    preferredClausePauseMs: 90,
    preferredTurnGapMs: 150,
    sentenceRhythm: 'confident_direct',
    speakingConsistency: 0.8,
    conversationalResponseTiming: 'quick',
    safeSpeedMin: 0.88,
    safeSpeedMax: 1.1,
    emotionBias: {
      happy: 0.3,
      reassuring: 0.25,
      curious: 0.2,
      frustrated: 0.1,
    },
    deliveryPatterns: [
      'Direct, energetic opening clauses',
      'Warm settling pauses for community reassurance',
      'Tight punchy rhythm when expressing frustration or urgency',
    ],
  },
  victor: {
    characterId: 'victor',
    profileId: 'victor_authoritative_deliberate',
    displayName: 'Victor Mbele · Authoritative & Deliberate',
    traits: ['authoritative', 'composed', 'strategic', 'deliberate'],
    fictionalProfileNote: 'Fictional executive delivery profile (slow, controlled, commanding).',
    normalPaceMultiplier: 1.0,
    preferredSentencePauseMs: 245,
    preferredClausePauseMs: 130,
    preferredTurnGapMs: 260,
    sentenceRhythm: 'deliberate_authoritative',
    speakingConsistency: 0.94,
    conversationalResponseTiming: 'measured',
    safeSpeedMin: 0.83,
    safeSpeedMax: 1.0,
    emotionBias: {
      serious: 0.45,
      neutral: 0.25,
      frustrated: 0.15,
    },
    deliveryPatterns: [
      'Deliberate pauses after declarative statements',
      'Rarely rushes — measured response timing in dialogue',
      'Tightly controlled speed variance reflecting composure',
    ],
  },
  kito: {
    characterId: 'kito',
    profileId: 'kito_energetic_humorous',
    displayName: 'Kito · Energetic & Humorous',
    traits: ['energetic', 'informal', 'humorous', 'expressive'],
    fictionalProfileNote: 'Fictional street-ally delivery profile (upbeat, brisk, expressive).',
    normalPaceMultiplier: 1.0,
    preferredSentencePauseMs: 120,
    preferredClausePauseMs: 75,
    preferredTurnGapMs: 110,
    sentenceRhythm: 'lively_informal',
    speakingConsistency: 0.72,
    conversationalResponseTiming: 'quick',
    safeSpeedMin: 0.94,
    safeSpeedMax: 1.18,
    emotionBias: {
      excited: 0.4,
      happy: 0.35,
      surprised: 0.2,
    },
    deliveryPatterns: [
      'Snappy turn-taking with brief natural pauses',
      'Upbeat tempo lift on greetings, humor, and Sheng slang',
      'Noticeable slow-down when genuinely concerned or serious',
    ],
  },
  mama_zawadi: {
    characterId: 'mama_zawadi',
    profileId: 'mama_zawadi_warm_reassuring',
    displayName: 'Mama Zawadi · Warm & Reassuring',
    traits: ['warm', 'mature', 'reassuring', 'experienced'],
    fictionalProfileNote: 'Fictional community-elder delivery profile (gentle, unhurried, steady).',
    normalPaceMultiplier: 1.0,
    preferredSentencePauseMs: 255,
    preferredClausePauseMs: 135,
    preferredTurnGapMs: 250,
    sentenceRhythm: 'unhurried_reassuring',
    speakingConsistency: 0.9,
    conversationalResponseTiming: 'measured',
    safeSpeedMin: 0.81,
    safeSpeedMax: 0.98,
    emotionBias: {
      reassuring: 0.45,
      sad: 0.2,
      concerned: 0.2,
      happy: 0.15,
    },
    deliveryPatterns: [
      'Unhurried, comforting pauses between complete thoughts',
      'Gentle cadence on blessings and family memories',
      'Never abrupt or rushed during emotional beats',
    ],
  },
};

export function getAVEDeliveryProfile(
  characterId: AVEMainCharacterId
): AVECharacterDeliveryProfile {
  return AVE_CHARACTER_DELIVERY_PROFILES[characterId];
}

export function listAVEDeliveryProfiles(): AVECharacterDeliveryProfile[] {
  return Object.values(AVE_CHARACTER_DELIVERY_PROFILES);
}
