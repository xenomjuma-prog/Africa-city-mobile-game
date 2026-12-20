import { getAVECharacterBinding } from '../AVEVoiceRegistry';
import type { AVELanguageCode, AVEMainCharacterId } from '../types/AVEVoiceTypes';
import { getAVEDeliveryProfile } from './AVEDeliveryProfiles';
import type {
  AVECharacterDeliveryProfile,
  AVEEmotionCategory,
  AVEEmotionClassification,
  AVEExpressionPlan,
  AVEExpressionSceneContext,
} from './AVEExpressionTypes';

/**
 * Deterministic safe prosody adjustments per emotion category.
 *
 * IMPORTANT: Neither Piper ONNX nor drmhse/nano-edge-tts-swahili-3M exposes
 * native emotional style synthesis. These values ONLY modulate safe speech
 * speed, punctuation-aware pause lengths, and turn-taking timing.
 */
const EMOTION_ADJUSTMENTS: Record<
  AVEEmotionCategory,
  { speedDelta: number; sentencePauseDeltaMs: number; clausePauseDeltaMs: number; turnGapDeltaMs: number }
> = {
  neutral: { speedDelta: 0.0, sentencePauseDeltaMs: 0, clausePauseDeltaMs: 0, turnGapDeltaMs: 0 },
  happy: { speedDelta: 0.03, sentencePauseDeltaMs: -15, clausePauseDeltaMs: -10, turnGapDeltaMs: -15 },
  excited: { speedDelta: 0.06, sentencePauseDeltaMs: -30, clausePauseDeltaMs: -18, turnGapDeltaMs: -35 },
  curious: { speedDelta: 0.01, sentencePauseDeltaMs: 25, clausePauseDeltaMs: 12, turnGapDeltaMs: 15 },
  concerned: { speedDelta: -0.03, sentencePauseDeltaMs: 45, clausePauseDeltaMs: 22, turnGapDeltaMs: 35 },
  sad: { speedDelta: -0.06, sentencePauseDeltaMs: 80, clausePauseDeltaMs: 40, turnGapDeltaMs: 65 },
  frustrated: { speedDelta: 0.04, sentencePauseDeltaMs: -15, clausePauseDeltaMs: -5, turnGapDeltaMs: -30 },
  serious: { speedDelta: -0.035, sentencePauseDeltaMs: 55, clausePauseDeltaMs: 25, turnGapDeltaMs: 40 },
  reassuring: { speedDelta: -0.03, sentencePauseDeltaMs: 40, clausePauseDeltaMs: 20, turnGapDeltaMs: 25 },
  surprised: { speedDelta: 0.05, sentencePauseDeltaMs: 20, clausePauseDeltaMs: 10, turnGapDeltaMs: -40 },
};

const EMOTION_KEYWORDS: Record<Exclude<AVEEmotionCategory, 'neutral'>, readonly string[]> = {
  happy: [
    'welcome', 'good to see', 'glad', 'happy', 'great', 'smile', 'wonderful', 'thank you', 'thanks',
    'karibu', 'asante', 'furaha', 'vizuri', 'poa', 'safi', 'nzuri', 'hongera', 'cheza', 'laughter',
  ],
  excited: [
    'amazing', 'finally', 'fast', 'lets go', "let's go", 'boom', 'ready', 'awesome', 'big news',
    'huge', 'unbelievable', 'twende', 'haraka', 'nganya', 'mbogi', 'moto', 'kali', 'excited',
  ],
  curious: [
    'why', 'how', 'who', 'what happened', 'wonder', 'tell me', 'know about', 'explain', 'where',
    'really', 'kwa nini', 'vipi', 'nani', 'nini', 'wapi', 'gani', 'rada', 'curious', 'heard',
  ],
  concerned: [
    'careful', 'worried', 'trouble', 'danger', 'risk', 'watch out', 'be safe', 'problem', 'debt',
    'missing', 'late', 'threat', 'eviction', 'pressure', 'tahadhari', 'hatari', 'shida', 'wasiwasi',
  ],
  sad: [
    'sorry', 'late father', 'miss him', 'passed away', 'lost', 'alone', 'heavy heart', 'grief',
    'years ago', 'gone', 'remember him', 'hurt', 'pole', 'huzuni', 'alikufa', 'marehemu', 'nyuma',
  ],
  frustrated: [
    'enough', 'stop', 'unfair', 'tired of', 'impossible', 'no way', 'corrupt', 'bribe', 'lied',
    'refuse', 'stubborn', 'ridiculous', 'delay', 'wasting', 'hasira', 'hapana', 'basi', 'noma',
  ],
  serious: [
    'listen closely', 'truth', 'ledger', 'contract', 'lease', 'records', 'court', 'evidence',
    'audit', 'proposal', 'decisively', 'warning', 'must', 'important', 'secret', 'ukweli', 'lazima',
    'mkutano', 'rekodi', 'haki', 'sheria',
  ],
  reassuring: [
    'take your time', 'my child', 'trust', 'safe', 'peace', 'steady', 'together', 'here for you',
    'do not worry', "don't worry", 'calm', 'breathe', 'everything will', 'usijali', 'salama', 'amani',
    'mwanangu', 'polepole', 'tuko pamoja', 'utashinda',
  ],
  surprised: [
    'wait', 'hold on', 'what?!', 'no chance', 'cannot believe', "can't believe", 'seriously',
    'shock', 'never expected', 'whoa', 'kumbe', 'kweli?!', 'eish', 'ati', 'suddenly',
  ],
};

const HINT_MAP: Record<string, AVEEmotionCategory> = {
  neutral: 'neutral',
  calm: 'reassuring',
  warm: 'reassuring',
  friendly: 'happy',
  happy: 'happy',
  smiling: 'happy',
  smile: 'happy',
  excited: 'excited',
  energetic: 'excited',
  upbeat: 'happy',
  curious: 'curious',
  questioning: 'curious',
  thoughtful: 'curious',
  concerned: 'concerned',
  worried: 'concerned',
  anxious: 'concerned',
  tense: 'concerned',
  sad: 'sad',
  somber: 'sad',
  reflective: 'sad',
  melancholy: 'sad',
  frustrated: 'frustrated',
  angry: 'frustrated',
  annoyed: 'frustrated',
  stern: 'serious',
  serious: 'serious',
  determined: 'serious',
  confident: 'serious',
  reassuring: 'reassuring',
  comforting: 'reassuring',
  surprised: 'surprised',
  shocked: 'surprised',
};

function normalizeHint(raw?: string | null): AVEEmotionCategory | null {
  if (!raw) return null;
  const key = raw.trim().toLowerCase();
  if (HINT_MAP[key]) return HINT_MAP[key];
  for (const [token, mapped] of Object.entries(HINT_MAP)) {
    if (key.includes(token)) return mapped;
  }
  return null;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const COMPILED_EMOTION_KEYWORDS: Array<{
  emotion: Exclude<AVEEmotionCategory, 'neutral'>;
  keyword: string;
  weight: number;
  regex: RegExp;
}> = [];

for (const [emotion, keywords] of Object.entries(EMOTION_KEYWORDS) as Array<
  [Exclude<AVEEmotionCategory, 'neutral'>, readonly string[]]
>) {
  for (const kw of keywords) {
    const isPunct = /[?!.]/.test(kw);
    const pattern = isPunct ? escapeRe(kw) : `\\b${escapeRe(kw)}\\b`;
    COMPILED_EMOTION_KEYWORDS.push({
      emotion,
      keyword: kw,
      weight: kw.includes(' ') ? 1.5 : 1.0,
      regex: new RegExp(pattern, 'i'),
    });
  }
}

/**
 * Deterministic, lightweight offline emotion classifier.
 * Uses: (1) explicit scene/AFI/cutscene hint, (2) English/Kiswahili/Sheng lexical &
 * punctuation cues, (3) scene context, and (4) character personality bias.
 * Never assigns emotions randomly.
 */
export function classifyDialogueEmotion(params: {
  text: string;
  profile?: AVECharacterDeliveryProfile | null;
  sceneContext?: AVEExpressionSceneContext;
}): AVEEmotionClassification {
  const { text, profile, sceneContext } = params;

  const explicit =
    normalizeHint(sceneContext?.emotionHint) ||
    normalizeHint(sceneContext?.speakerExpression);

  if (explicit && sceneContext?.emotionHint) {
    return {
      category: explicit,
      confidence: 0.95,
      source: 'explicit_hint',
      reason: `Explicit scene/script hint: "${sceneContext.emotionHint}"`,
    };
  }

  const lower = text.toLowerCase();
  const scores: Record<AVEEmotionCategory, number> = {
    neutral: 0.25,
    happy: 0,
    excited: 0,
    curious: 0,
    concerned: 0,
    sad: 0,
    frustrated: 0,
    serious: 0,
    reassuring: 0,
    surprised: 0,
  };
  const reasons: string[] = [];

  for (const entry of COMPILED_EMOTION_KEYWORDS) {
    if (entry.regex.test(lower)) {
      scores[entry.emotion] += entry.weight;
      if (reasons.length < 3) reasons.push(`cue:"${entry.keyword}"→${entry.emotion}`);
    }
  }

  // Punctuation cues
  const hasQuestion = text.includes('?');
  const exclamCount = (text.match(/!/g) || []).length;
  const hasEllipsis = text.includes('...') || text.includes('…');
  if (hasQuestion && text.includes('!')) {
    scores.surprised += 1.2;
    reasons.push('punct:"?!"→surprised');
  } else if (hasQuestion) {
    scores.curious += 0.95;
    reasons.push('punct:"?"→curious');
  }
  if (exclamCount >= 1) {
    if (scores.frustrated > 0) scores.frustrated += 0.7;
    else if (scores.happy > 0 || scores.excited > 0) scores.excited += 0.9;
    else scores.excited += 0.5;
    reasons.push('punct:"!"→lift');
  }
  if (hasEllipsis) {
    if (scores.sad > 0) scores.sad += 0.6;
    else scores.concerned += 0.55;
    reasons.push('punct:"..."→pause');
  }

  // SpeakerRig visual expression boost (so voice timing matches character animation)
  if (explicit) {
    scores[explicit] += 1.15;
    reasons.push(`rig:"${sceneContext?.speakerExpression}"→${explicit}`);
  }

  // Scene-type context weighting
  if (sceneContext?.sceneType === 'cutscene' || sceneContext?.sceneType === 'cinematic_intro' || sceneContext?.sceneType === 'cinematic_ending') {
    scores.serious += 0.25;
  } else if (sceneContext?.sceneType === 'indoor') {
    scores.reassuring += 0.15;
  }

  if (typeof sceneContext?.relationshipScore === 'number') {
    if (sceneContext.relationshipScore >= 60) scores.happy += 0.2;
    if (sceneContext.relationshipScore < -10) scores.frustrated += 0.35;
  }

  // Character personality tie-breaker (only subtle nudge, never overrides strong text cues)
  if (profile) {
    for (const [emo, bias] of Object.entries(profile.emotionBias) as Array<[AVEEmotionCategory, number]>) {
      scores[emo] += bias * 0.6;
    }
  }

  let best: AVEEmotionCategory = 'neutral';
  let bestScore = scores.neutral;
  for (const [emo, sc] of Object.entries(scores) as Array<[AVEEmotionCategory, number]>) {
    if (sc > bestScore) {
      bestScore = sc;
      best = emo;
    }
  }

  const maxKeywordEvidence = reasons.length > 0;
  if (!maxKeywordEvidence && bestScore < 0.7) {
    return {
      category: 'neutral',
      confidence: 0.65,
      source: 'character_default',
      reason: 'No strong lexical or scene emotion cues; keeping neutral baseline.',
    };
  }

  return {
    category: best,
    confidence: Math.min(0.95, Math.round((0.45 + bestScore * 0.18) * 100) / 100),
    source: 'text_and_scene',
    reason: reasons.length > 0 ? reasons.join(', ') : `Profile bias (${profile?.profileId || 'default'})`,
  };
}

/**
 * Computes safe, deterministic conversational delivery adjustments for a character line.
 * Never exceeds Piper or Nano Swahili safe speed limits and never inserts excessive silences.
 */
export function planConversationalExpression(params: {
  speakerId: string;
  text: string;
  language?: AVELanguageCode;
  sceneContext?: AVEExpressionSceneContext;
}): AVEExpressionPlan {
  const { speakerId, text, language = 'auto', sceneContext } = params;
  const binding = getAVECharacterBinding(speakerId);
  const profile = binding ? getAVEDeliveryProfile(binding.characterId) : null;
  const baseSpeed = binding?.speedScale ?? 1.0;

  const classification = classifyDialogueEmotion({ text, profile, sceneContext });
  const adj = EMOTION_ADJUSTMENTS[classification.category];

  // Scale speed variation gently by (1 - speakingConsistency * 0.45) so composed characters stay steadier
  const varianceDamp = profile ? 1 - (profile.speakingConsistency - 0.7) * 1.4 : 0.75;
  const rawDelta =
    classification.category === 'neutral'
      ? 0
      : Math.round(adj.speedDelta * Math.max(0.45, Math.min(1.05, varianceDamp)) * 1000) / 1000;

  const pacedBase = baseSpeed * (profile?.normalPaceMultiplier ?? 1.0);
  const minBound = Math.max(0.78, profile?.safeSpeedMin ?? 0.85);
  const maxBound = Math.min(1.3, profile?.safeSpeedMax ?? 1.15);
  const appliedSpeedScale =
    classification.category === 'neutral'
      ? Number(pacedBase.toFixed(2))
      : Math.round(Math.max(minBound, Math.min(maxBound, pacedBase + rawDelta)) * 100) / 100;

  const baseSentencePause = profile?.preferredSentencePauseMs ?? 160;
  const baseClausePause = profile?.preferredClausePauseMs ?? 90;
  const baseTurnGap = profile?.preferredTurnGapMs ?? 165;

  // Clamp pauses tightly so dialogue stays crisp with no awkward long silences
  const sentencePauseMs = Math.max(100, Math.min(360, baseSentencePause + adj.sentencePauseDeltaMs));
  const clausePauseMs = Math.max(60, Math.min(200, baseClausePause + adj.clausePauseDeltaMs));

  const isSameSpeaker =
    Boolean(sceneContext?.previousSpeakerId) &&
    sceneContext?.previousSpeakerId?.toLowerCase() === speakerId.toLowerCase();
  const isInterruption = Boolean(sceneContext?.isInterruption);
  const turnGapMs = isInterruption
    ? 55
    : isSameSpeaker
    ? Math.max(90, Math.min(180, Math.round(sentencePauseMs * 0.75)))
    : Math.max(90, Math.min(320, baseTurnGap + adj.turnGapDeltaMs));

  return {
    characterId: (binding?.characterId || speakerId) as AVEMainCharacterId | string,
    profileId: profile?.profileId || 'default_citizen',
    profileLabel: profile?.displayName || 'Standard Conversational Delivery',
    emotion: classification.category,
    emotionSource: classification.source,
    emotionConfidence: classification.confidence,
    emotionReason: classification.reason,
    language,
    baseSpeedScale: baseSpeed,
    speedDelta: Math.round((appliedSpeedScale - baseSpeed) * 100) / 100,
    appliedSpeedScale,
    sentencePauseMs,
    clausePauseMs,
    turnGapMs,
    interruptionDelayMs: 55,
    rhythmStyle: profile?.sentenceRhythm ?? 'warm_conversational',
    supportsNativeEmotionalSynthesis: false,
    honestCapabilityNote:
      'Delivery uses safe speed, punctuation-aware pauses, and turn-taking timing only — Piper and Nano Swahili models do not natively synthesize vocal emotion.',
  };
}

/**
 * Computes the pause (in ms) following a specific dialogue segment based on its ending punctuation.
 * Keeps pauses natural and short so subtitles and character animations remain tightly synchronized.
 */
export function resolvePauseAfterSegmentMs(
  segmentText: string,
  plan: Pick<AVEExpressionPlan, 'sentencePauseMs' | 'clausePauseMs'>
): number {
  const t = segmentText.trim();
  if (!t) return plan.clausePauseMs;
  if (t.endsWith('...') || t.endsWith('…')) {
    return Math.min(380, plan.sentencePauseMs + 85);
  }
  if (t.endsWith('?')) {
    return Math.min(360, plan.sentencePauseMs + 45);
  }
  if (t.endsWith('!')) {
    return Math.max(100, Math.min(320, plan.sentencePauseMs + 10));
  }
  if (t.endsWith('.') || t.endsWith(';') || t.endsWith('—')) {
    return plan.sentencePauseMs;
  }
  return plan.clausePauseMs;
}
