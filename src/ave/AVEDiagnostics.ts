import {
  AVE_ALL_MODEL_IDS,
  AVE_CHARACTER_BINDINGS,
  AVE_MAIN_CHARACTER_IDS,
  AVE_VOICE_MODELS,
} from './AVEVoiceRegistry';
import type {
  AVECharacterStatusSummary,
  AVEDiagnosticsSnapshot,
  AVEMainCharacterId,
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

function createInitialCharacterSummaries(): Record<AVEMainCharacterId, AVECharacterStatusSummary> {
  const out = {} as Record<AVEMainCharacterId, AVECharacterStatusSummary>;
  for (const charId of AVE_MAIN_CHARACTER_IDS) {
    const b = AVE_CHARACTER_BINDINGS[charId];
    out[charId] = {
      characterId: charId,
      displayName: b.displayName,
      modelId: b.modelId,
      languageSupport: b.languageSupportLabel,
      downloadStatus: 'not_downloaded',
      lastLatencyMs: null,
      lastPlaybackStatus: 'idle',
      lastFallbackReason: null,
      lastMemoryMb: null,
      lastSpokenAt: null,
      protectedPhase1: Boolean(b.protectedPhase1),
    };
  }
  return out;
}

function computeTotalInstalledBytes(
  statuses: Record<AVEVoiceModelId, AVEModelStatusSummary>
): number {
  let total = 0;
  for (const id of AVE_ALL_MODEL_IDS) {
    total += statuses[id]?.installedBytes || 0;
  }
  return total;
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
    characterDiagnostics: createInitialCharacterSummaries(),
    totalInstalledBytes: 0,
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
      characterDiagnostics: { ...this.snapshot.characterDiagnostics },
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
    const nextModelStatuses: Record<AVEVoiceModelId, AVEModelStatusSummary> = {
      ...this.snapshot.modelDownloadStatus,
      [modelId]: {
        ...this.snapshot.modelDownloadStatus[modelId],
        ...patch,
      },
    };
    const nextCharDiagnostics = { ...this.snapshot.characterDiagnostics };
    const updatedStatus = nextModelStatuses[modelId].status;
    for (const charId of AVE_MAIN_CHARACTER_IDS) {
      if (nextCharDiagnostics[charId].modelId === modelId) {
        nextCharDiagnostics[charId] = {
          ...nextCharDiagnostics[charId],
          downloadStatus: updatedStatus,
        };
      }
    }
    this.snapshot = {
      ...this.snapshot,
      modelDownloadStatus: nextModelStatuses,
      characterDiagnostics: nextCharDiagnostics,
      totalInstalledBytes: computeTotalInstalledBytes(nextModelStatuses),
    };
    this.emit();
  }

  updateCharacterStatus(
    characterId: AVEMainCharacterId,
    patch: Partial<AVECharacterStatusSummary>
  ): void {
    const existing = this.snapshot.characterDiagnostics[characterId];
    if (!existing) return;
    this.snapshot = {
      ...this.snapshot,
      characterDiagnostics: {
        ...this.snapshot.characterDiagnostics,
        [characterId]: {
          ...existing,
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
