import { AVE_ALL_MODEL_IDS, AVE_VOICE_MODELS } from './AVEVoiceRegistry';
import type {
  AVEDiagnosticsSnapshot,
  AVEModelStatusSummary,
  AVEVoiceModelId,
} from './types/AVEVoiceTypes';

type AVEListerner = (snapshot: AVEDiagnosticsSnapshot) => void;

function createInitialModelSummaries(): Record<AVEVoiceModelId, AVEModelStatusSummary> {
  const out = {} as Record<AVEVoiceModelId, AVEModelStatusSummary>;
  for (const id of AVE_ALL_MODEL_IDS) {
    const spec = AVE_VOICE_MODELS[id];
    out[id] = {
      modelId: id,
      status: 'not_downloaded',
      installedBytes: 0,
      partialBytes: 0,
      totalBytes: spec.onnxBytes + spec.jsonBytes,
      progressPercent: 0,
      verifiedSha256: false,
      error: null,
    };
  }
  return out;
}

class AVEDiagnosticsStore {
  private listeners = new Set<AVEListerner>();
  private snapshot: AVEDiagnosticsSnapshot = {
    aveEnabled: true,
    activeVoiceEngine: 'none',
    selectedCharacter: null,
    selectedCharacterId: null,
    selectedModel: null,
    selectedLanguage: null,
    runtimeStatus: 'not_cached',
    modelDownloadStatus: createInitialModelSummaries(),
    modelLoadStatus: 'unloaded',
    activeLoadedModelId: null,
    synthesisLatencyMs: null,
    modelLoadLatencyMs: null,
    audioDurationMs: null,
    audioPlaybackStatus: 'idle',
    peakMemoryMb: null,
    lowMemoryMode:
      typeof navigator !== 'undefined' &&
      typeof (navigator as Navigator & { deviceMemory?: number }).deviceMemory === 'number' &&
      ((navigator as Navigator & { deviceMemory?: number }).deviceMemory as number) < 3,
    workerBusy: false,
    fallbackReason: null,
    lastLimitationWarning: null,
    storageInfo: {
      supported: typeof navigator !== 'undefined' && Boolean(navigator.storage?.estimate),
      usageBytes: null,
      quotaBytes: null,
      availableBytes: null,
      hasEnoughSpaceForOneModel: true,
    },
  };

  subscribe(listener: AVEListerner): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): AVEDiagnosticsSnapshot {
    return {
      ...this.snapshot,
      modelDownloadStatus: { ...this.snapshot.modelDownloadStatus },
      storageInfo: { ...this.snapshot.storageInfo },
    };
  }

  update(patch: Partial<AVEDiagnosticsSnapshot>): void {
    this.snapshot = {
      ...this.snapshot,
      ...patch,
    };
    this.emit();
  }

  updateModelSummary(
    modelId: AVEVoiceModelId,
    patch: Partial<AVEModelStatusSummary>
  ): void {
    this.snapshot = {
      ...this.snapshot,
      modelDownloadStatus: {
        ...this.snapshot.modelDownloadStatus,
        [modelId]: {
          ...this.snapshot.modelDownloadStatus[modelId],
          ...patch,
        },
      },
    };
    this.emit();
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const cb of this.listeners) {
      cb(snap);
    }
  }
}

export const AVEDiagnostics = new AVEDiagnosticsStore();
