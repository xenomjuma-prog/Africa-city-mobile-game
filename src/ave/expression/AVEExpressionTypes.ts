import type { AVELanguageCode, AVEMainCharacterId } from '../types/AVEVoiceTypes';

export type AVEEmotionCategory =
  | 'neutral'
  | 'happy'
  | 'excited'
  | 'curious'
  | 'concerned'
  | 'sad'
  | 'frustrated'
  | 'serious'
  | 'reassuring'
  | 'surprised';

export const AVE_EMOTION_CATEGORIES: readonly AVEEmotionCategory[] = [
  'neutral',
  'happy',
  'excited',
  'curious',
  'concerned',
  'sad',
  'frustrated',
  'serious',
  'reassuring',
  'surprised',
];

export type AVESceneContextKind =
  | 'mission'
  | 'side_mission'
  | 'indoor'
  | 'outdoor'
  | 'cutscene'
  | 'cinematic_intro'
  | 'cinematic_ending'
  | 'free_roam';

export type AVERhythmStyle =
  | 'measured_thoughtful'
  | 'warm_conversational'
  | 'crisp_analytical'
  | 'confident_direct'
  | 'deliberate_authoritative'
  | 'lively_informal'
  | 'unhurried_reassuring';

export interface AVECharacterDeliveryProfile {
  characterId: AVEMainCharacterId;
  profileId: string;
  displayName: string;
  traits: readonly string[];
  /** Fictional performance note — never imitates real people */
  fictionalProfileNote: string;
  /** Baseline multiplier relative to the character's protected registry speedScale (1.0 preserves Phase 1/2 exactly) */
  normalPaceMultiplier: number;
  /** Preferred pause between sentences in milliseconds */
  preferredSentencePauseMs: number;
  /** Preferred pause between clauses/commas in milliseconds */
  preferredClausePauseMs: number;
  /** Preferred conversational turn-taking gap after another speaker finishes */
  preferredTurnGapMs: number;
  sentenceRhythm: AVERhythmStyle;
  /** 0..1 stability rating: higher = tighter speed bounds & steadier cadence */
  speakingConsistency: number;
  conversationalResponseTiming: 'quick' | 'balanced' | 'measured';
  safeSpeedMin: number;
  safeSpeedMax: number;
  /** Subtle deterministic affinity toward character-appropriate emotions when cues are tied */
  emotionBias: Partial<Record<AVEEmotionCategory, number>>;
  deliveryPatterns: readonly string[];
}

export interface AVEExpressionSceneContext {
  sceneType?: AVESceneContextKind;
  /** Optional explicit emotion hint from AFI, cutscene script, or beat metadata */
  emotionHint?: AVEEmotionCategory | string | null;
  /** Optional CharacterRig expression (e.g. 'happy', 'serious', 'warm', 'thoughtful') */
  speakerExpression?: string | null;
  previousSpeakerId?: string | null;
  isInterruption?: boolean;
  isTurnTransition?: boolean;
  relationshipScore?: number;
  seasonId?: string;
}

export interface AVEEmotionClassification {
  category: AVEEmotionCategory;
  confidence: number;
  source: 'explicit_hint' | 'text_and_scene' | 'character_default';
  reason: string;
}

export interface AVEExpressionPlan {
  characterId: AVEMainCharacterId | string;
  profileId: string;
  profileLabel: string;
  emotion: AVEEmotionCategory;
  emotionSource: AVEEmotionClassification['source'];
  emotionConfidence: number;
  emotionReason: string;
  language: AVELanguageCode;
  baseSpeedScale: number;
  speedDelta: number;
  appliedSpeedScale: number;
  sentencePauseMs: number;
  clausePauseMs: number;
  turnGapMs: number;
  interruptionDelayMs: number;
  rhythmStyle: AVERhythmStyle;
  /** Honest disclosure: Piper & Nano Swahili do NOT natively synthesize vocal emotion */
  supportsNativeEmotionalSynthesis: false;
  honestCapabilityNote: string;
}
