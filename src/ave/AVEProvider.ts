import type { AVEVoiceModelId } from './types/AVEVoiceTypes';

export interface AVEProviderSynthesisInput {
  modelId: AVEVoiceModelId;
  text: string;
  speedScale?: number;
}

export interface AVEProviderSynthesisOutput {
  wavBytes: Uint8Array;
  sampleRate: number;
  channels: number;
  durationMs: number;
  phonemizeMs: number;
  modelLoadMs: number;
  synthesisMs: number;
  peakMemoryMb: number | null;
  usedWorker: boolean;
}

export interface IAVEProvider {
  readonly providerId: string;
  readonly displayName: string;
  isAvailable(): boolean;
  getActiveModelId(): AVEVoiceModelId | null;
  preloadModel(modelId: AVEVoiceModelId): Promise<{ modelLoadMs: number }>;
  synthesize(input: AVEProviderSynthesisInput): Promise<AVEProviderSynthesisOutput>;
  unloadActiveModel(): Promise<void>;
  dispose(): Promise<void>;
}
