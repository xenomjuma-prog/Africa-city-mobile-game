import type { AFILanguage } from '../types/AFITypes';
import type { AVEExpressionSceneContext } from '../../ave/expression/AVEExpressionTypes';

export type VoiceProviderKind =
  | 'ave-neural'
  | 'cache'
  | 'browser-tts'
  | 'gemini-cloud'
  | 'subtitle-fallback';

export type VoicePlaybackMode = 'local-only' | 'auto' | 'cloud-assisted';

export type VoiceAudioContextState =
  | 'uninitialized'
  | 'suspended'
  | 'interrupted'
  | 'running'
  | 'closed'
  | 'unsupported';

export type VoicePlaybackBackend = 'none' | 'webaudio' | 'htmlaudio' | 'browser-tts' | 'cadence';
export type VoiceSignalStatus = 'none' | 'ok' | 'quiet-boosted' | 'silent' | 'clipped';

export type VoiceGenerationStatus = 'idle' | 'generating' | 'ready' | 'error' | 'skipped';
export type VoiceDecodingStatus = 'idle' | 'decoding' | 'decoded' | 'error';
export type VoicePlaybackStatus = 'idle' | 'playing' | 'paused' | 'completed' | 'error';

export type VoiceErrorCode = 'QUOTA_EXHAUSTED' | 'NO_API_KEY' | 'AUTH_ERROR' | 'ERROR';

export interface VoiceCharacterProfile {
  speakerId: string;
  displayName: string;
  gender: 'male' | 'female' | 'neutral';
  voiceName: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  /** Deterministic index used to spread speakers cleanly across available OS/Android voices */
  voiceSlot: number;
  pitch: number; // 0.72..1.35 for browser/OS TTS consistency
  rate: number;  // 0.85..1.15
  langHint: string;
  speechStyle: string;
}

export interface VoiceSpeakMeta {
  name?: string;
  archetype?: string;
  occupation?: string;
  districtName?: string;
  personality?: string;
  voiceName?: string;
  speechStyle?: string;
  language?: AFILanguage | 'auto';
  gender?: 'male' | 'female' | 'neutral';
  /** Optional Phase 4 expression & conversational timing context */
  expression?: AVEExpressionSceneContext;
}

export interface VoiceSpeakRequest {
  speakerId: string;
  text: string;
  allowNetwork: boolean;
  mode?: VoicePlaybackMode;
  meta?: VoiceSpeakMeta;
  onStart?: (provider: VoiceProviderKind) => void;
  onEnd?: (result: VoicePlaybackResult) => void;
}

export interface VoicePlaybackResult {
  played: boolean;
  ended?: boolean;
  source: VoiceProviderKind;
  /** Legacy compatibility alias kept for existing callers/diagnostics */
  legacySource?: 'cache' | 'gemini' | 'offline-cadence';
  code?: VoiceErrorCode;
  retryAfterSeconds?: number;
  error?: string;
  durationMs?: number;
  formatNote?: string;
  playbackBackend?: VoicePlaybackBackend;
  effectiveGain?: number;
  normalizationGain?: number;
  peakDb?: number | null;
  rmsDb?: number | null;
  signalStatus?: VoiceSignalStatus;
}

export interface VoiceDiagnosticsSnapshot {
  activeProvider: VoiceProviderKind | 'none';
  speechSynthesisSupported: boolean;
  browserVoicesCount: number;
  offlineBrowserVoicesCount: number;
  audioContextState: VoiceAudioContextState;
  audioUnlocked: boolean;
  generationStatus: VoiceGenerationStatus;
  decodingStatus: VoiceDecodingStatus;
  playbackStatus: VoicePlaybackStatus;
  lastError: string | null;
  cachedClipCount: number;
  offlineVoiceReady: boolean;
  offlineVoiceReason: string;
  lastSpokenSpeaker: string | null;
  lastSpeakerId: string | null;
  lastCharacterGender: 'male' | 'female' | 'neutral' | null;
  lastRequestedVoiceProfile: string | null;
  lastSelectedOsVoice: string | null;
  lastSelectedOsLang: string | null;
  lastVoicePoolCount: number;
  sharedFallbackVoice: boolean;
  fallbackReason: string | null;
  lastSpokenFormat: string | null;
  lastAudioDurationMs: number | null;
  queueLength: number;
  /** Audibility & playback pipeline diagnostics */
  playbackBackend: VoicePlaybackBackend;
  effectiveGain: number;
  normalizationGain: number;
  audioPeakDb: number | null;
  audioRmsDb: number | null;
  speechSignalStatus: VoiceSignalStatus;
  playbackFailureReason: string | null;
}

