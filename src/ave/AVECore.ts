import { buildClientWavHeader } from '../afi/voice/AudioBufferDecoder';
import { AVEDiagnostics } from './AVEDiagnostics';
import { routeLanguageForAVE } from './AVELanguageRouter';
import { AVEModelManager } from './AVEModelManager';
import type { IAVEProvider } from './AVEProvider';
import { getAVECharacterBinding } from './AVEVoiceRegistry';
import { PiperWasmProvider } from './providers/PiperWasmProvider';
import type {
  AVEDiagnosticsSnapshot,
  AVESynthesisRequest,
  AVESynthesisResult,
  AVEVoiceModelId,
} from './types/AVEVoiceTypes';

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

/**
 * Merges multiple 22050Hz 16-bit mono WAV segments cleanly with a short natural pause
 * (90ms) between code-switched clauses.
 */
export function mergePcm16MonoWavSegments(
  segments: Array<{ wavBytes: Uint8Array; sampleRate: number }>
): { wavBytes: Uint8Array; sampleRate: number; durationMs: number } {
  if (segments.length === 1) {
    const wav = segments[0].wavBytes;
    const pcmLen = Math.max(0, wav.byteLength - 44);
    const durMs = Math.round((pcmLen / (segments[0].sampleRate * 2)) * 1000);
    return { wavBytes: wav, sampleRate: segments[0].sampleRate, durationMs: durMs };
  }

  const sampleRate = segments[0].sampleRate || 22050;
  const pauseBytes = Math.round(sampleRate * 0.09) * 2; // 90ms silence aligned to 2-byte samples
  let totalPcmBytes = 0;
  for (let i = 0; i < segments.length; i++) {
    totalPcmBytes += Math.max(0, segments[i].wavBytes.byteLength - 44);
    if (i < segments.length - 1) totalPcmBytes += pauseBytes;
  }

  const header = buildClientWavHeader(totalPcmBytes, sampleRate, 1, 16);
  const out = new Uint8Array(header.byteLength + totalPcmBytes);
  out.set(header, 0);
  let offset = header.byteLength;

  for (let i = 0; i < segments.length; i++) {
    const pcm = segments[i].wavBytes.subarray(44);
    out.set(pcm, offset);
    offset += pcm.byteLength;
    if (i < segments.length - 1) {
      offset += pauseBytes; // zero-initialized silence
    }
  }

  const durationMs = Math.round((totalPcmBytes / (sampleRate * 2)) * 1000);
  return { wavBytes: out, sampleRate, durationMs };
}

class AVECoreService {
  private provider: IAVEProvider = new PiperWasmProvider();
  private initPromise: Promise<void> | null = null;
  private enabled = true;

  /**
   * Allows tests or future native Android engines (e.g. Sherpa-ONNX bridge)
   * to swap the underlying provider via the IAVEProvider adapter cleanly.
   */
  setProvider(provider: IAVEProvider): void {
    this.provider = provider;
  }

  getProvider(): IAVEProvider {
    return this.provider;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    AVEDiagnostics.update({ aveEnabled: enabled });
  }

  async initialize(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = AVEModelManager.ensureInitialized().then(() => undefined);
    }
    await this.initPromise;
  }

  subscribeDiagnostics(listener: (snap: AVEDiagnosticsSnapshot) => void): () => void {
    void this.initialize();
    return AVEDiagnostics.subscribe(listener);
  }

  getDiagnostics(): AVEDiagnosticsSnapshot {
    return AVEDiagnostics.getSnapshot();
  }

  canHandleOffline(speakerId: string, text: string, language?: AVESynthesisRequest['language']): boolean {
    if (!this.enabled || !this.provider.isAvailable()) return false;
    const binding = getAVECharacterBinding(speakerId);
    if (!binding) return false;
    const installed = AVEModelManager.getInstalledModelIds();
    const plan = routeLanguageForAVE({
      speakerId,
      text,
      requestedLanguage: language,
      installedModelIds: installed,
    });
    return plan.canSynthesizeWithAVE;
  }

  async preloadCharacterVoice(speakerId: string): Promise<{ ok: boolean; modelId?: AVEVoiceModelId; reason?: string }> {
    await this.initialize();
    const binding = getAVECharacterBinding(speakerId);
    if (!binding) {
      return { ok: false, reason: `Character '${speakerId}' is not one of the 7 AVE main cast members.` };
    }
    if (!AVEModelManager.isModelInstalledSync(binding.modelId)) {
      return { ok: false, modelId: binding.modelId, reason: `Model '${binding.modelId}' not downloaded yet.` };
    }
    await this.provider.preloadModel(binding.modelId);
    return { ok: true, modelId: binding.modelId };
  }

  async unloadActiveModel(): Promise<void> {
    await this.provider.unloadActiveModel();
  }

  async synthesize(request: AVESynthesisRequest): Promise<AVESynthesisResult> {
    await this.initialize();
    const binding = getAVECharacterBinding(request.speakerId);
    const installed = AVEModelManager.getInstalledModelIds();
    const plan = routeLanguageForAVE({
      speakerId: request.speakerId,
      text: request.text,
      requestedLanguage: request.language,
      installedModelIds: installed,
    });

    AVEDiagnostics.update({
      selectedCharacter: binding?.displayName || request.speakerId,
      selectedCharacterId: binding?.characterId || request.speakerId,
      selectedModel: plan.primaryModelId,
      selectedLanguage: plan.detectedLanguage,
      lastLimitationWarning: plan.limitationWarning,
    });

    if (!this.enabled) {
      const reason = 'AVE neural engine is toggled off.';
      AVEDiagnostics.update({ fallbackReason: reason });
      if (binding) {
        AVEDiagnostics.updateCharacterStatus(binding.characterId, {
          lastFallbackReason: reason,
          lastPlaybackStatus: 'idle',
        });
      }
      return {
        ok: false,
        routingPlan: plan,
        limitationWarning: plan.limitationWarning,
        fallbackReason: reason,
      };
    }

    if (!this.provider.isAvailable()) {
      const reason = 'Web Worker / WebAssembly neural synthesis unavailable in this runtime.';
      AVEDiagnostics.update({ fallbackReason: reason });
      if (binding) {
        AVEDiagnostics.updateCharacterStatus(binding.characterId, {
          lastFallbackReason: reason,
          lastPlaybackStatus: 'error',
        });
      }
      return {
        ok: false,
        routingPlan: plan,
        limitationWarning: plan.limitationWarning,
        fallbackReason: reason,
      };
    }

    if (!binding) {
      const reason = `AVE covers the 7 main Mji Mkuu cast members; '${request.speakerId}' uses fallback speech.`;
      AVEDiagnostics.update({ fallbackReason: reason });
      return {
        ok: false,
        routingPlan: plan,
        limitationWarning: plan.limitationWarning,
        fallbackReason: reason,
      };
    }

    if (!plan.canSynthesizeWithAVE) {
      const firstReason =
        plan.segments.find((s) => !s.supportedNaturally)?.limitationReason ||
        plan.limitationWarning ||
        `Required neural model '${binding.modelId}' is not installed.`;
      AVEDiagnostics.update({ fallbackReason: firstReason });
      AVEDiagnostics.updateCharacterStatus(binding.characterId, {
        lastFallbackReason: firstReason,
        lastPlaybackStatus: 'idle',
      });
      return {
        ok: false,
        routingPlan: plan,
        limitationWarning: plan.limitationWarning,
        fallbackReason: firstReason,
      };
    }

    try {
      const tStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const renderedSegments: Array<{ wavBytes: Uint8Array; sampleRate: number }> = [];
      let totalPhonemizeMs = 0;
      let totalModelLoadMs = 0;
      let totalSynthMs = 0;
      let peakMem: number | null = null;

      for (const seg of plan.segments) {
        const res = await this.provider.synthesize({
          modelId: seg.targetModelId,
          text: seg.normalizedText,
          speedScale: binding.speedScale,
        });
        renderedSegments.push({ wavBytes: res.wavBytes, sampleRate: res.sampleRate });
        totalPhonemizeMs += res.phonemizeMs;
        totalModelLoadMs += res.modelLoadMs;
        totalSynthMs += res.synthesisMs;
        if (res.peakMemoryMb !== null) {
          peakMem = peakMem === null ? res.peakMemoryMb : Math.max(peakMem, res.peakMemoryMb);
        }
      }

      const merged = mergePcm16MonoWavSegments(renderedSegments);
      const totalLatencyMs = Math.round(
        (typeof performance !== 'undefined' ? performance.now() : Date.now()) - tStart
      );

      AVEDiagnostics.update({
        activeVoiceEngine: 'ave-piper-wasm',
        selectedModel: plan.primaryModelId,
        selectedLanguage: `${plan.detectedLanguage}${plan.codeSwitched ? ' (code-switched)' : ''}`,
        synthesisLatencyMs: totalSynthMs,
        audioDurationMs: merged.durationMs,
        peakMemoryMb: peakMem ?? AVEDiagnostics.getSnapshot().peakMemoryMb,
        fallbackReason: null,
        lastLimitationWarning: plan.limitationWarning,
      });
      AVEDiagnostics.updateCharacterStatus(binding.characterId, {
        lastLatencyMs: totalSynthMs,
        lastMemoryMb: peakMem ?? AVEDiagnostics.getSnapshot().peakMemoryMb,
        lastFallbackReason: null,
        lastSpokenAt: Date.now(),
      });

      return {
        ok: true,
        wavBytes: merged.wavBytes,
        wavBase64: uint8ToBase64(merged.wavBytes),
        sampleRate: merged.sampleRate,
        channels: 1,
        durationMs: merged.durationMs,
        modelId: plan.primaryModelId || binding.modelId,
        routingPlan: plan,
        metrics: {
          phonemizeMs: totalPhonemizeMs,
          modelLoadMs: totalModelLoadMs,
          synthesisMs: totalSynthMs,
          totalLatencyMs,
          audioDurationMs: merged.durationMs,
          peakMemoryMb: peakMem,
          usedWorker: true,
        },
        limitationWarning: plan.limitationWarning,
        fallbackReason: null,
      };
    } catch (err) {
      const reason =
        err instanceof Error ? `AVE synthesis error: ${err.message}` : 'AVE neural synthesis failed.';
      AVEDiagnostics.update({
        fallbackReason: reason,
      });
      AVEDiagnostics.updateCharacterStatus(binding.characterId, {
        lastFallbackReason: reason,
        lastPlaybackStatus: 'error',
      });
      return {
        ok: false,
        routingPlan: plan,
        limitationWarning: plan.limitationWarning,
        fallbackReason: reason,
      };
    }
  }
}

export const AVECore = new AVECoreService();
