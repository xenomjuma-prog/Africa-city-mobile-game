import { buildClientWavHeader } from '../afi/voice/AudioBufferDecoder';
import { AVEDiagnostics } from './AVEDiagnostics';
import { routeLanguageForAVE } from './AVELanguageRouter';
import { AVEModelManager } from './AVEModelManager';
import type { IAVEProvider } from './AVEProvider';
import { getAVECharacterBinding } from './AVEVoiceRegistry';
import {
  planConversationalExpression,
  resolvePauseAfterSegmentMs,
} from './expression/AVEEmotionClassifier';
import { NanoSwahiliProvider } from './providers/NanoSwahiliProvider';
import { PiperWasmProvider } from './providers/PiperWasmProvider';
import { NanoSwahiliModelManager } from './swahili/NanoSwahiliModelManager';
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
 * Linearly resamples 16-bit mono PCM bytes between sample rates (e.g. 22050 Hz <-> 24000 Hz)
 * so Piper English and Nano Swahili clauses stitch seamlessly with zero pitch shift.
 */
function resamplePcm16Mono(pcmBytes: Uint8Array, srcRate: number, dstRate: number): Uint8Array {
  if (srcRate === dstRate || pcmBytes.byteLength < 4) return pcmBytes;
  const srcSamples = Math.floor(pcmBytes.byteLength / 2);
  const dstSamples = Math.max(1, Math.round((srcSamples * dstRate) / srcRate));
  const out = new Uint8Array(dstSamples * 2);
  const srcView = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, srcSamples * 2);
  const dstView = new DataView(out.buffer, out.byteOffset, out.byteLength);
  const ratio = (srcSamples - 1) / Math.max(1, dstSamples - 1);

  for (let i = 0; i < dstSamples; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = srcView.getInt16(idx * 2, true);
    const s1 = idx + 1 < srcSamples ? srcView.getInt16((idx + 1) * 2, true) : s0;
    const val = Math.round(s0 + (s1 - s0) * frac);
    dstView.setInt16(i * 2, Math.max(-32768, Math.min(32767, val)), true);
  }
  return out;
}

/**
 * Merges multiple 16-bit mono WAV segments cleanly (resampling mismatched sample rates
 * like Piper 22,050 Hz and Nano Swahili 24,000 Hz to the highest rate) with a natural
 * 90 ms pause between code-switched clauses.
 */
export function mergePcm16MonoWavSegments(
  segments: Array<{ wavBytes: Uint8Array; sampleRate: number }>,
  pauseAfterMsList?: number[]
): { wavBytes: Uint8Array; sampleRate: number; durationMs: number } {
  if (segments.length === 0) {
    const emptyHeader = buildClientWavHeader(0, 24000, 1, 16);
    return { wavBytes: emptyHeader, sampleRate: 24000, durationMs: 0 };
  }
  if (segments.length === 1) {
    const wav = segments[0].wavBytes;
    const pcmLen = Math.max(0, wav.byteLength - 44);
    const durMs = Math.round((pcmLen / (segments[0].sampleRate * 2)) * 1000);
    return { wavBytes: wav, sampleRate: segments[0].sampleRate, durationMs: durMs };
  }

  const targetRate = segments.reduce((max, s) => Math.max(max, s.sampleRate || 22050), 22050);
  const resampledPcm = segments.map((s) =>
    resamplePcm16Mono(s.wavBytes.subarray(44), s.sampleRate || 22050, targetRate)
  );
  const pauseBytesFor = (idx: number): number => {
    const rawMs = pauseAfterMsList && typeof pauseAfterMsList[idx] === 'number' ? pauseAfterMsList[idx] : 90;
    const clampedMs = Math.max(40, Math.min(400, rawMs));
    return Math.round((targetRate * clampedMs) / 1000) * 2;
  };
  let totalPcmBytes = 0;
  for (let i = 0; i < resampledPcm.length; i++) {
    totalPcmBytes += resampledPcm[i].byteLength;
    if (i < resampledPcm.length - 1) totalPcmBytes += pauseBytesFor(i);
  }

  const header = buildClientWavHeader(totalPcmBytes, targetRate, 1, 16);
  const out = new Uint8Array(header.byteLength + totalPcmBytes);
  out.set(header, 0);
  let offset = header.byteLength;

  for (let i = 0; i < resampledPcm.length; i++) {
    out.set(resampledPcm[i], offset);
    offset += resampledPcm[i].byteLength;
    if (i < resampledPcm.length - 1) offset += pauseBytesFor(i);
  }

  const durationMs = Math.round((totalPcmBytes / (targetRate * 2)) * 1000);
  return { wavBytes: out, sampleRate: targetRate, durationMs };
}

class AVECoreService {
  private provider: IAVEProvider = new PiperWasmProvider();
  private swahiliProvider = new NanoSwahiliProvider();
  private initPromise: Promise<void> | null = null;
  private swSubscribed = false;
  private enabled = true;

  setProvider(provider: IAVEProvider): void {
    this.provider = provider;
  }

  getProvider(): IAVEProvider {
    return this.provider;
  }

  getSwahiliProvider(): NanoSwahiliProvider {
    return this.swahiliProvider;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    AVEDiagnostics.update({ aveEnabled: enabled });
  }

  async initialize(): Promise<void> {
    if (!this.swSubscribed) {
      this.swSubscribed = true;
      NanoSwahiliModelManager.subscribe((sw) => {
        const installed = sw.status === 'installed';
        AVEDiagnostics.update({
          swahiliModelStatus: sw.status,
          swahiliInstalledBytes: sw.installedBytes,
          kenyanSwahiliAvailable: installed,
          shengRoutingStatus: installed
            ? 'Hybrid active: heavy Sheng → Nano Swahili (approximate), light loans → English + Kenyan dictionary'
            : 'English + Kenyan dictionary only (download Nano Swahili for Kenyan Kiswahili/Sheng)',
        });
      });
    }
    if (!this.initPromise) {
      this.initPromise = Promise.all([
        AVEModelManager.ensureInitialized(),
        NanoSwahiliModelManager.refreshStatus(),
      ]).then(() => undefined);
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
    if (!this.enabled) return false;
    const binding = getAVECharacterBinding(speakerId);
    if (!binding) return false;
    const installed = AVEModelManager.getInstalledModelIds();
    const nanoInstalled = NanoSwahiliModelManager.isInstalledSync();
    const plan = routeLanguageForAVE({
      speakerId,
      text,
      requestedLanguage: language,
      installedModelIds: installed,
      nanoSwahiliInstalled: nanoInstalled,
    });
    if (!plan.canSynthesizeWithAVE) return false;
    const needsPiper = plan.segments.some(
      (s) => s.providerKind === 'piper-english' || s.providerKind === 'piper-sw_cd-experimental'
    );
    const needsSw = plan.segments.some((s) => s.providerKind === 'nano-swahili');
    if (needsPiper && !this.provider.isAvailable()) return false;
    if (needsSw && !this.swahiliProvider.isAvailable()) return false;
    return true;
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
    if (this.swahiliProvider.isLoaded()) {
      await this.swahiliProvider.unload();
    }
    await this.provider.preloadModel(binding.modelId);
    return { ok: true, modelId: binding.modelId };
  }

  async unloadActiveModel(): Promise<void> {
    await Promise.all([
      this.provider.unloadActiveModel(),
      this.swahiliProvider.unload(),
    ]);
  }

  async unloadSwahiliModel(): Promise<void> {
    await this.swahiliProvider.unload();
  }

  async synthesize(request: AVESynthesisRequest): Promise<AVESynthesisResult> {
    await this.initialize();
    const binding = getAVECharacterBinding(request.speakerId);
    const installed = AVEModelManager.getInstalledModelIds();
    const nanoInstalled = NanoSwahiliModelManager.isInstalledSync();
    const plan = routeLanguageForAVE({
      speakerId: request.speakerId,
      text: request.text,
      requestedLanguage: request.language,
      installedModelIds: installed,
      nanoSwahiliInstalled: nanoInstalled,
    });
    const expressionPlan = planConversationalExpression({
      speakerId: request.speakerId,
      text: request.text,
      language: request.language,
      sceneContext: request.expressionContext,
    });

    AVEDiagnostics.update({
      selectedCharacter: binding?.displayName || request.speakerId,
      selectedCharacterId: binding?.characterId || request.speakerId,
      selectedModel: plan.primaryModelId,
      selectedLanguage: plan.detectedLanguage,
      selectedDeliveryProfile: expressionPlan.profileLabel,
      detectedEmotion: expressionPlan.emotion,
      emotionReason: expressionPlan.emotionReason,
      appliedSpeedScale: expressionPlan.appliedSpeedScale,
      appliedSentencePauseMs: expressionPlan.sentencePauseMs,
      appliedTurnGapMs: expressionPlan.turnGapMs,
      expressionLimitationNote: expressionPlan.honestCapabilityNote,
      activeLanguageProvider: plan.activeLanguageProvider,
      kenyanSwahiliAvailable: plan.kenyanSwahiliAvailable,
      shengRoutingStatus: plan.shengRoutingStatus,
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
        expressionPlan,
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
        expressionPlan,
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
        expressionPlan,
        limitationWarning: plan.limitationWarning,
        fallbackReason: firstReason,
      };
    }

    const needsPiper = plan.segments.some(
      (s) => s.providerKind === 'piper-english' || s.providerKind === 'piper-sw_cd-experimental'
    );
    const needsSw = plan.segments.some((s) => s.providerKind === 'nano-swahili');

    if ((needsPiper && !this.provider.isAvailable()) || (needsSw && !this.swahiliProvider.isAvailable())) {
      const reason = 'Web Worker / WebAssembly neural synthesis unavailable in this runtime.';
      AVEDiagnostics.update({ fallbackReason: reason });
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

    try {
      const tStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const renderedSegments: Array<{ wavBytes: Uint8Array; sampleRate: number }> = [];
      const segmentPausesMs: number[] = [];
      let totalPhonemizeMs = 0;
      let totalModelLoadMs = 0;
      let totalSynthMs = 0;
      let peakMem: number | null = null;
      let usedNano = false;

      for (const seg of plan.segments) {
        if (seg.providerKind === 'nano-swahili') {
          // Strict Helio G99 / 8GB RAM discipline: max 1 active ONNX session across providers
          if (this.provider.getActiveModelId()) {
            await this.provider.unloadActiveModel();
          }
          usedNano = true;
          const res = await this.swahiliProvider.synthesize({
            text: seg.normalizedText,
            voiceId: seg.nanoSwahiliVoice || (binding.gender === 'female' ? 'zawadi' : 'baraka'),
            speed: expressionPlan.appliedSpeedScale,
          });
          renderedSegments.push({ wavBytes: res.wavBytes, sampleRate: res.sampleRate });
          segmentPausesMs.push(resolvePauseAfterSegmentMs(seg.text, expressionPlan));
          totalPhonemizeMs += res.phonemizeMs;
          totalModelLoadMs += res.modelLoadMs;
          totalSynthMs += res.synthesisMs;
          if (res.peakMemoryMb !== null) {
            peakMem = peakMem === null ? res.peakMemoryMb : Math.max(peakMem, res.peakMemoryMb);
          }
        } else {
          if (this.swahiliProvider.isLoaded()) {
            await this.swahiliProvider.unload();
          }
          const res = await this.provider.synthesize({
            modelId: seg.targetModelId,
            text: seg.normalizedText,
            speedScale: expressionPlan.appliedSpeedScale,
          });
          renderedSegments.push({ wavBytes: res.wavBytes, sampleRate: res.sampleRate });
          segmentPausesMs.push(resolvePauseAfterSegmentMs(seg.text, expressionPlan));
          totalPhonemizeMs += res.phonemizeMs;
          totalModelLoadMs += res.modelLoadMs;
          totalSynthMs += res.synthesisMs;
          if (res.peakMemoryMb !== null) {
            peakMem = peakMem === null ? res.peakMemoryMb : Math.max(peakMem, res.peakMemoryMb);
          }
        }
      }

      const merged = mergePcm16MonoWavSegments(renderedSegments, segmentPausesMs);
      const totalLatencyMs = Math.round(
        (typeof performance !== 'undefined' ? performance.now() : Date.now()) - tStart
      );
      const primaryVoiceLabel = plan.segments[0]?.voiceLabel || binding.modelId;

      AVEDiagnostics.update({
        activeVoiceEngine: usedNano ? 'ave-nano-swahili-wasm' : 'ave-piper-wasm',
        activeLanguageProvider: plan.activeLanguageProvider,
        activeVoiceLabel: primaryVoiceLabel,
        selectedModel: plan.primaryModelId,
        selectedLanguage: `${plan.detectedLanguage}${plan.codeSwitched ? ' (code-switched)' : ''}`,
        selectedDeliveryProfile: expressionPlan.profileLabel,
        detectedEmotion: expressionPlan.emotion,
        emotionReason: expressionPlan.emotionReason,
        appliedSpeedScale: expressionPlan.appliedSpeedScale,
        appliedSentencePauseMs: expressionPlan.sentencePauseMs,
        appliedTurnGapMs: expressionPlan.turnGapMs,
        expressionLimitationNote: expressionPlan.honestCapabilityNote,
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
        providerKind: plan.activeLanguageProvider,
        voiceLabel: primaryVoiceLabel,
        routingPlan: plan,
        expressionPlan,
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
      AVEDiagnostics.update({ fallbackReason: reason });
      AVEDiagnostics.updateCharacterStatus(binding.characterId, {
        lastFallbackReason: reason,
        lastPlaybackStatus: 'error',
      });
      return {
        ok: false,
        routingPlan: plan,
        expressionPlan,
        limitationWarning: plan.limitationWarning,
        fallbackReason: reason,
      };
    }
  }
}

export const AVECore = new AVECoreService();
