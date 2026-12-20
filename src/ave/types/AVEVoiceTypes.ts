import type { AFILanguage } from '../../afi/types/AFITypes';
import type {
  AVEEmotionCategory,
  AVEExpressionPlan,
  AVEExpressionSceneContext,
} from '../expression/AVEExpressionTypes';

export type AVEMainCharacterId =
  | 'juma'
  | 'malik'
  | 'nadia'
  | 'amina'
  | 'victor'
  | 'kito'
  | 'mama_zawadi';

export type AVEVoiceModelId =
  | 'en_US-joe-medium'
  | 'en_US-john-medium'
  | 'en_GB-cori-medium'
  | 'en_GB-alba-medium'
  | 'en_US-norman-medium'
  | 'en_US-mike-medium'
  | 'en_US-kristin-medium'
  | 'sw_CD-lanfrica-medium';

export type AVEEngineKind =
  | 'ave-piper-wasm'
  | 'ave-nano-swahili-wasm'
  | 'cached-audio'
  | 'gemini-cloud'
  | 'browser-tts'
  | 'subtitle-fallback'
  | 'none';

export type AVELanguageTag = 'en' | 'sw_standard' | 'sw_ke' | 'sheng' | 'mixed';

export type AVELanguageProviderKind =
  | 'piper-english'
  | 'nano-swahili'
  | 'piper-sw_cd-experimental'
  | 'fallback'
  | 'none';

export type AVELanguageCode = AFILanguage | 'auto';

export type AVEDownloadStatus =
  | 'not_downloaded'
  | 'downloading'
  | 'verifying'
  | 'installed'
  | 'interrupted'
  | 'error';

export type AVELoadStatus =
  | 'unloaded'
  | 'loading'
  | 'ready'
  | 'unloading'
  | 'error';

export type AVERuntimeStatus =
  | 'not_cached'
  | 'downloading'
  | 'ready'
  | 'error';

export interface AVEModelLicenseInfo {
  label: string;
  attributionRequired: boolean;
  attributionText: string;
  datasetUrl: string;
  commercialNote: string;
}

export interface AVEVoiceModelSpec {
  modelId: AVEVoiceModelId;
  displayName: string;
  voiceDescription: string;
  languageTag: 'en-US' | 'en-GB' | 'sw-CD';
  routerLanguage: 'en' | 'sw_CD';
  regionDialectLabel: string;
  gender: 'male' | 'female';
  quality: 'medium';
  sampleRate: 22050;
  onnxBytes: number;
  jsonBytes: number;
  sha256Onnx: string;
  onnxUrl: string;
  jsonUrl: string;
  modelCardUrl: string;
  defaultNoiseScale: number;
  defaultLengthScale: number;
  defaultNoiseW: number;
  license: AVEModelLicenseInfo;
  experimental: boolean;
  honestLimitations: string;
}

export interface AVECharacterVoiceBinding {
  characterId: AVEMainCharacterId;
  displayName: string;
  gender: 'male' | 'female';
  modelId: AVEVoiceModelId;
  speedScale: number;
  languageSupportLabel: string;
  personaNotes: string;
  protectedPhase1?: boolean;
}

export interface AVECharacterStatusSummary {
  characterId: AVEMainCharacterId;
  displayName: string;
  modelId: AVEVoiceModelId;
  languageSupport: string;
  downloadStatus: AVEDownloadStatus;
  lastLatencyMs: number | null;
  lastPlaybackStatus: 'idle' | 'playing' | 'paused' | 'completed' | 'error';
  lastFallbackReason: string | null;
  lastMemoryMb: number | null;
  lastSpokenAt: number | null;
  protectedPhase1: boolean;
}

export interface AVEModelDownloadProgress {
  modelId: AVEVoiceModelId | 'runtime';
  phase: 'runtime' | 'config' | 'onnx' | 'verifying' | 'complete' | 'interrupted' | 'error';
  loadedBytes: number;
  totalBytes: number;
  percent: number;
  resumedFromBytes: number;
  message: string;
}

export interface AVEStoredModelRecord {
  modelId: AVEVoiceModelId;
  onnxBuffer: ArrayBuffer;
  jsonText: string;
  sha256Onnx: string;
  onnxBytes: number;
  installedAt: number;
  lastUsedAt: number;
}

export interface AVEPartialDownloadRecord {
  modelId: AVEVoiceModelId;
  receivedBytes: number;
  totalBytes: number;
  chunks: Uint8Array[];
  jsonText?: string;
  updatedAt: number;
}

export interface AVEStorageEstimateInfo {
  supported: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
  availableBytes: number | null;
  hasEnoughSpaceForOneModel: boolean;
}

export interface AVEModelStatusSummary {
  modelId: AVEVoiceModelId;
  status: AVEDownloadStatus;
  installedBytes: number;
  partialBytes: number;
  totalBytes: number;
  progressPercent: number;
  verifiedSha256: boolean;
  error: string | null;
}

export interface AVELanguageSegment {
  text: string;
  normalizedText: string;
  detectedLang: 'en' | 'sw_standard' | 'sw_ke' | 'sheng';
  providerKind: AVELanguageProviderKind;
  targetModelId: AVEVoiceModelId;
  voiceLabel: string;
  nanoSwahiliVoice?: 'baraka' | 'zawadi';
  supportedNaturally: boolean;
  limitationReason: string | null;
}

export interface AVELanguageRoutingPlan {
  characterId: string;
  originalText: string;
  requestedLanguage: AVELanguageCode;
  detectedLanguage: AVELanguageTag;
  activeLanguageProvider: AVELanguageProviderKind;
  kenyanSwahiliAvailable: boolean;
  shengRoutingStatus: string;
  codeSwitched: boolean;
  preservedOriginalText: boolean;
  canSynthesizeWithAVE: boolean;
  primaryModelId: AVEVoiceModelId | null;
  segments: AVELanguageSegment[];
  limitationWarning: string | null;
}

export interface AVESynthesisMetrics {
  phonemizeMs: number;
  modelLoadMs: number;
  synthesisMs: number;
  totalLatencyMs: number;
  audioDurationMs: number;
  peakMemoryMb: number | null;
  usedWorker: boolean;
}

export interface AVESynthesisRequest {
  speakerId: string;
  text: string;
  language?: AVELanguageCode;
  expressionContext?: AVEExpressionSceneContext;
}

export interface AVESynthesisResult {
  ok: boolean;
  wavBytes?: Uint8Array;
  wavBase64?: string;
  sampleRate?: number;
  channels?: number;
  durationMs?: number;
  modelId?: AVEVoiceModelId;
  providerKind?: AVELanguageProviderKind;
  voiceLabel?: string;
  routingPlan: AVELanguageRoutingPlan;
  expressionPlan?: AVEExpressionPlan;
  metrics?: AVESynthesisMetrics;
  limitationWarning: string | null;
  fallbackReason: string | null;
}

export interface AVEDiagnosticsSnapshot {
  aveEnabled: boolean;
  activeVoiceEngine: AVEEngineKind;
  activeLanguageProvider: AVELanguageProviderKind;
  activeVoiceLabel: string | null;
  selectedCharacter: string | null;
  selectedCharacterId: string | null;
  selectedModel: AVEVoiceModelId | null;
  selectedLanguage: string | null;
  selectedDeliveryProfile: string | null;
  detectedEmotion: AVEEmotionCategory | null;
  emotionReason: string | null;
  appliedSpeedScale: number | null;
  appliedSentencePauseMs: number | null;
  appliedTurnGapMs: number | null;
  expressionLimitationNote: string | null;
  kenyanSwahiliAvailable: boolean;
  shengRoutingStatus: string;
  swahiliModelStatus: AVEDownloadStatus;
  swahiliInstalledBytes: number;
  swahiliLoaded: boolean;
  runtimeStatus: AVERuntimeStatus;
  modelDownloadStatus: Record<AVEVoiceModelId, AVEModelStatusSummary>;
  characterDiagnostics: Record<AVEMainCharacterId, AVECharacterStatusSummary>;
  totalInstalledBytes: number;
  modelLoadStatus: AVELoadStatus;
  activeLoadedModelId: AVEVoiceModelId | null;
  synthesisLatencyMs: number | null;
  modelLoadLatencyMs: number | null;
  audioDurationMs: number | null;
  audioPlaybackStatus: 'idle' | 'playing' | 'paused' | 'completed' | 'error';
  peakMemoryMb: number | null;
  lowMemoryMode: boolean;
  workerBusy: boolean;
  cacheHits: number;
  lastSuccessfulPlaybackAt: number | null;
  lastSuccessfulPlaybackSummary: string | null;
  fallbackReason: string | null;
  lastLimitationWarning: string | null;
  storageInfo: AVEStorageEstimateInfo;
}
