import { decodeAudioForPlayback } from '../afi/voice/AudioBufferDecoder';
import { BrowserSpeechProvider } from '../afi/voice/BrowserSpeechProvider';
import { resolveCharacterVoiceProfile } from '../afi/voice/VoiceProfiles';
import type {
  VoiceAudioContextState,
  VoiceDiagnosticsSnapshot,
  VoiceErrorCode,
  VoicePlaybackMode,
  VoicePlaybackResult,
  VoiceProviderKind,
  VoiceSpeakMeta,
  VoiceSpeakRequest,
} from '../afi/voice/VoiceTypes';
import { AVECore } from '../ave/AVECore';
import { AVEDiagnostics } from '../ave/AVEDiagnostics';
import {
  AVE_MAIN_CHARACTER_IDS,
  getAVECharacterBinding,
  resolveAVECharacterId,
} from '../ave/AVEVoiceRegistry';
import { routeLanguageForAVE } from '../ave/AVELanguageRouter';
import { AVEModelManager } from '../ave/AVEModelManager';
import { planConversationalExpression } from '../ave/expression/AVEEmotionClassifier';
import type {
  AVEEmotionCategory,
  AVEExpressionSceneContext,
} from '../ave/expression/AVEExpressionTypes';
import { NanoSwahiliModelManager } from '../ave/swahili/NanoSwahiliModelManager';
import type {
  AVELanguageProviderKind,
  AVELanguageTag,
  AVEMainCharacterId,
  AVEVoiceModelId,
} from '../ave/types/AVEVoiceTypes';
import { SaveService } from './SaveService';

export type { VoiceErrorCode, VoicePlaybackMode, VoicePlaybackResult, VoiceDiagnosticsSnapshot };

/**
 * Generates a strictly character-scoped IndexedDB cache key for AVE neural audio so
 * no two characters can ever accidentally reuse each other's cached speech clip.
 */
export function buildAveAudioCacheKey(
  characterId: AVEMainCharacterId,
  modelId: AVEVoiceModelId,
  speedScale: number,
  text: string
): string {
  return `ave:${characterId}:${modelId}:${speedScale.toFixed(2)}:${text.trim()}`;
}

/**
 * Character-, provider-, voice-, and language-scoped IndexedDB cache key for Phase 3
 * Kenyan Kiswahili, Sheng, and code-switched clips so cache isolation stays strict.
 */
export function buildAveLanguageCacheKey(
  characterId: AVEMainCharacterId,
  providerKind: AVELanguageProviderKind,
  voiceOrModel: string,
  lang: AVELanguageTag,
  speedScale: number,
  text: string,
  emotion: AVEEmotionCategory = 'neutral'
): string {
  const emoSuffix = emotion === 'neutral' ? '' : `:${emotion}`;
  return `ave:${characterId}:${providerKind}:${voiceOrModel}:${lang}${emoSuffix}:${speedScale.toFixed(2)}:${text.trim()}`;
}

type DiagnosticsListener = (snapshot: VoiceDiagnosticsSnapshot) => void;

class VoiceServiceImpl {
  private audioCtx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeAudioEl: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private activePlaybackType: 'none' | 'webaudio' | 'htmlaudio' | 'browser-tts' | 'cadence' = 'none';
  private activeAudioBuffer: AudioBuffer | null = null;
  private activeStartOffsetSec = 0;
  private activeStartedAtCtxTime = 0;
  private activeExpectedSeq = 0;

  private analyser: AnalyserNode | null = null;
  private gainNode: GainNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private cadenceTimer = 0;
  private cadenceDuration = 0;
  private isPlayingAudio = false;
  private isPaused = false;
  private onSpeakingChange: ((speaking: boolean) => void) | null = null;
  private volume = 0.95;
  private requestSeq = 0;
  private quotaCooldownUntilMs = 0;
  private lastQuotaError: string | null = null;
  private gestureListenersBound = false;
  private lastSpeakRequest: VoiceSpeakRequest | null = null;
  private lastCompletedSpeakerId: string | null = null;
  private turnGapTimer: number | null = null;
  private queue: VoiceSpeakRequest[] = [];
  private processingQueue = false;
  private cachedCount = 0;

  private diagnosticsListeners = new Set<DiagnosticsListener>();
  private diagnostics: VoiceDiagnosticsSnapshot = {
    activeProvider: 'none',
    speechSynthesisSupported: false,
    browserVoicesCount: 0,
    offlineBrowserVoicesCount: 0,
    audioContextState: 'uninitialized',
    audioUnlocked: false,
    generationStatus: 'idle',
    decodingStatus: 'idle',
    playbackStatus: 'idle',
    lastError: null,
    cachedClipCount: 0,
    offlineVoiceReady: false,
    offlineVoiceReason: 'Not checked yet.',
    lastSpokenSpeaker: null,
    lastSpeakerId: null,
    lastCharacterGender: null,
    lastRequestedVoiceProfile: null,
    lastSelectedOsVoice: null,
    lastSelectedOsLang: null,
    lastVoicePoolCount: 0,
    sharedFallbackVoice: false,
    fallbackReason: null,
    lastSpokenFormat: null,
    lastAudioDurationMs: null,
    queueLength: 0,
  };

  constructor() {
    this.bindGestureUnlockListeners();
    this.refreshInventoryDiagnostics();
  }

  private bindGestureUnlockListeners(): void {
    if (this.gestureListenersBound || typeof window === 'undefined') return;
    this.gestureListenersBound = true;
    const onGesture = () => {
      this.unlock();
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('touchstart', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
  }

  subscribeDiagnostics(listener: DiagnosticsListener): () => void {
    this.diagnosticsListeners.add(listener);
    this.refreshInventoryDiagnostics();
    void this.refreshCacheCount();
    listener({ ...this.diagnostics });
    return () => {
      this.diagnosticsListeners.delete(listener);
    };
  }

  getDiagnostics(): VoiceDiagnosticsSnapshot {
    this.refreshInventoryDiagnostics();
    return { ...this.diagnostics };
  }

  async refreshCacheCount(): Promise<number> {
    try {
      const count = await SaveService.countCachedTtsAudio();
      this.cachedCount = count;
      this.refreshInventoryDiagnostics();
      return count;
    } catch {
      return this.cachedCount;
    }
  }

  private refreshInventoryDiagnostics(): void {
    const inv = BrowserSpeechProvider.getInventory();
    const ctxState: VoiceAudioContextState = !this.audioCtx
      ? typeof window !== 'undefined' &&
        (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
        ? 'uninitialized'
        : 'unsupported'
      : (this.audioCtx.state as VoiceAudioContextState);

    const aveDiag = AVEDiagnostics.getSnapshot();
    const installedAveCount = Object.values(aveDiag.modelDownloadStatus).filter(
      (m) => m.status === 'installed'
    ).length;
    const offlineReady = inv.offlineVoices > 0 || this.cachedCount > 0 || installedAveCount > 0;
    const parts: string[] = [];
    if (installedAveCount > 0) parts.push(`${installedAveCount} AVE neural voice(s)`);
    if (inv.offlineVoices > 0) parts.push(`${inv.offlineVoices} local OS voice(s)`);
    if (this.cachedCount > 0) parts.push(`${this.cachedCount} cached clip(s)`);

    const offlineReason =
      parts.length > 0
        ? parts.join(' + ')
        : inv.supported
        ? 'No offline OS voices, downloaded AVE models, or cached clips found yet'
        : 'Browser speech synthesis unavailable and no AVE models downloaded yet';

    this.diagnostics = {
      ...this.diagnostics,
      speechSynthesisSupported: inv.supported,
      browserVoicesCount: inv.totalVoices,
      offlineBrowserVoicesCount: inv.offlineVoices,
      audioContextState: ctxState,
      audioUnlocked: ctxState === 'running',
      cachedClipCount: this.cachedCount,
      offlineVoiceReady: offlineReady,
      offlineVoiceReason: offlineReason,
      queueLength: this.queue.length,
    };
  }

  private emitDiagnostics(patch?: Partial<VoiceDiagnosticsSnapshot>): void {
    if (patch) {
      this.diagnostics = { ...this.diagnostics, ...patch };
    }
    this.refreshInventoryDiagnostics();
    const snap = { ...this.diagnostics };
    for (const cb of this.diagnosticsListeners) {
      cb(snap);
    }
  }

  unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          this.emitDiagnostics();
        })
        .catch(() => {
          this.emitDiagnostics();
        });
    } else {
      this.emitDiagnostics();
    }
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.gainNode) this.gainNode.gain.value = this.volume;
    if (this.activeAudioEl) this.activeAudioEl.volume = this.volume;
  }

  setOnSpeakingChange(cb: ((speaking: boolean) => void) | null): void {
    this.onSpeakingChange = cb;
  }

  isSpeaking(): boolean {
    return (this.isPlayingAudio || this.cadenceDuration > 0) && !this.isPaused;
  }

  isPausedState(): boolean {
    return this.isPaused;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {});
      }
      return this.audioCtx;
    }
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.audioCtx = new Ctx();
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.value = this.volume;
      this.analyser.connect(this.gainNode);
      this.gainNode.connect(this.audioCtx.destination);
      this.audioCtx.onstatechange = () => {
        this.emitDiagnostics();
      };
      return this.audioCtx;
    } catch (err) {
      this.emitDiagnostics({
        lastError: err instanceof Error ? err.message : 'AudioContext initialization failed.',
      });
      return null;
    }
  }

  private releaseActiveAudioResources(): void {
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // ignore
      }
      this.activeSource = null;
    }
    if (this.activeAudioEl) {
      try {
        this.activeAudioEl.onended = null;
        this.activeAudioEl.onerror = null;
        this.activeAudioEl.pause();
        this.activeAudioEl.removeAttribute('src');
        this.activeAudioEl.load();
      } catch {
        // ignore
      }
      this.activeAudioEl = null;
    }
    if (this.activeObjectUrl) {
      try {
        URL.revokeObjectURL(this.activeObjectUrl);
      } catch {
        // ignore
      }
      this.activeObjectUrl = null;
    }
    BrowserSpeechProvider.stop();
    this.activeAudioBuffer = null;
    this.activeStartOffsetSec = 0;
    this.activePlaybackType = 'none';
  }

  stop(): void {
    this.requestSeq += 1;
    if (this.turnGapTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.turnGapTimer);
      this.turnGapTimer = null;
    }
    this.queue = [];
    this.processingQueue = false;
    this.releaseActiveAudioResources();
    this.isPlayingAudio = false;
    this.isPaused = false;
    this.cadenceDuration = 0;
    this.cadenceTimer = 0;
    this.onSpeakingChange?.(false);
    this.emitDiagnostics({
      playbackStatus: this.diagnostics.playbackStatus === 'error' ? 'error' : 'idle',
      queueLength: 0,
    });
    AVEDiagnostics.update({
      audioPlaybackStatus: this.diagnostics.playbackStatus === 'error' ? 'error' : 'idle',
    });
  }

  pause(): void {
    if (this.isPaused || (!this.isPlayingAudio && this.cadenceDuration <= 0)) return;
    this.isPaused = true;

    if (this.activePlaybackType === 'webaudio' && this.audioCtx && this.activeSource && this.activeAudioBuffer) {
      const elapsed = Math.max(0, this.audioCtx.currentTime - this.activeStartedAtCtxTime);
      this.activeStartOffsetSec = Math.min(this.activeAudioBuffer.duration, this.activeStartOffsetSec + elapsed);
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
      } catch {
        // ignore
      }
      this.activeSource = null;
    } else if (this.activePlaybackType === 'htmlaudio' && this.activeAudioEl) {
      try {
        this.activeAudioEl.pause();
      } catch {
        // ignore
      }
    } else if (this.activePlaybackType === 'browser-tts') {
      BrowserSpeechProvider.pause();
    }

    this.onSpeakingChange?.(false);
    this.emitDiagnostics({ playbackStatus: 'paused' });
    AVEDiagnostics.update({ audioPlaybackStatus: 'paused' });
  }

  resume(): void {
    if (!this.isPaused) return;
    this.isPaused = false;

    if (this.activePlaybackType === 'webaudio' && this.audioCtx && this.analyser && this.activeAudioBuffer) {
      if (this.audioCtx.state === 'suspended') void this.audioCtx.resume();
      const remaining = Math.max(0.05, this.activeAudioBuffer.duration - this.activeStartOffsetSec);
      const src = this.audioCtx.createBufferSource();
      src.buffer = this.activeAudioBuffer;
      src.connect(this.analyser);
      const seq = this.activeExpectedSeq;
      this.activeSource = src;
      this.activeStartedAtCtxTime = this.audioCtx.currentTime;
      src.onended = () => {
        if (this.activeSource === src && seq === this.requestSeq) {
          this.handlePlaybackFinished();
        }
      };
      src.start(0, this.activeStartOffsetSec, remaining);
    } else if (this.activePlaybackType === 'htmlaudio' && this.activeAudioEl) {
      void this.activeAudioEl.play().catch(() => {});
    } else if (this.activePlaybackType === 'browser-tts') {
      BrowserSpeechProvider.resume();
    }

    this.onSpeakingChange?.(true);
    this.emitDiagnostics({ playbackStatus: 'playing' });
    AVEDiagnostics.update({ audioPlaybackStatus: 'playing' });
  }

  private handlePlaybackFinished(): void {
    this.releaseActiveAudioResources();
    this.isPlayingAudio = false;
    this.isPaused = false;
    this.onSpeakingChange?.(false);
    this.emitDiagnostics({ playbackStatus: 'completed' });
    AVEDiagnostics.update({ audioPlaybackStatus: 'completed' });
  }

  private beginFallbackCadence(text: string): void {
    this.releaseActiveAudioResources();
    this.isPlayingAudio = false;
    this.isPaused = false;
    const words = Math.max(3, text.trim().split(/\s+/).length);
    this.cadenceDuration = Math.min(7.5, Math.max(1.2, words * 0.28));
    this.cadenceTimer = 0;
    this.activePlaybackType = 'cadence';
    this.onSpeakingChange?.(true);
    this.emitDiagnostics({
      activeProvider: 'subtitle-fallback',
      playbackStatus: 'completed',
    });
    AVEDiagnostics.update({
      activeVoiceEngine: 'subtitle-fallback',
      audioPlaybackStatus: 'completed',
    });
  }

  /**
   * Starts a visual-only speech lip-sync cadence ONLY when all real voice paths fail or voice is muted.
   */
  startOfflineCadence(text: string): void {
    this.stop();
    this.beginFallbackCadence(text);
  }

  sampleAmplitude(dt: number): number {
    if (this.isPaused) return 0;
    if (this.isPlayingAudio && this.activePlaybackType === 'webaudio' && this.analyser && this.freqData) {
      this.analyser.getByteTimeDomainData(this.freqData);
      let sum = 0;
      for (let i = 0; i < this.freqData.length; i++) {
        const norm = (this.freqData[i] - 128) / 128;
        sum += norm * norm;
      }
      const rms = Math.sqrt(sum / this.freqData.length);
      return Math.min(1, rms * 5.6);
    }
    if (this.isPlayingAudio && (this.activePlaybackType === 'browser-tts' || this.activePlaybackType === 'htmlaudio')) {
      const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
      const syll = Math.abs(Math.sin(t * 15.2)) * (0.45 + 0.55 * Math.sin(t * 4.7));
      return Math.max(0.18, Math.min(0.88, syll));
    }
    if (this.cadenceDuration > 0) {
      this.cadenceTimer += dt;
      if (this.cadenceTimer >= this.cadenceDuration) {
        this.cadenceDuration = 0;
        this.activePlaybackType = 'none';
        this.onSpeakingChange?.(false);
        return 0;
      }
      const syll =
        Math.abs(Math.sin(this.cadenceTimer * 14.5)) *
        (0.5 + 0.5 * Math.sin(this.cadenceTimer * 4.3));
      return Math.min(0.85, syll);
    }
    return 0;
  }

  private async playAudioPayload(
    base64Audio: string,
    expectedSeq: number,
    mimeType = 'audio/wav',
    sampleRate = 24000,
    channels = 1,
    onCompleted?: () => void
  ): Promise<{ ok: boolean; durationMs: number; formatNote: string; error?: string }> {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        await Promise.race([
          ctx.resume(),
          new Promise<void>((r) => window.setTimeout(r, 250)),
        ]);
      } catch {
        // continue; HTMLAudio fallback will still try if AudioContext stays suspended
      }
    }

    this.emitDiagnostics({ decodingStatus: 'decoding' });

    let decoded;
    try {
      decoded = await decodeAudioForPlayback(ctx, base64Audio, mimeType, sampleRate, channels);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Audio decoding failed.';
      this.emitDiagnostics({ decodingStatus: 'error', lastError: msg });
      return { ok: false, durationMs: 0, formatNote: 'decode-error', error: msg };
    }

    if (expectedSeq !== this.requestSeq) {
      return { ok: false, durationMs: 0, formatNote: 'canceled' };
    }

    this.emitDiagnostics({
      decodingStatus: 'decoded',
      lastSpokenFormat: decoded.formatDescription,
      lastAudioDurationMs: decoded.durationMs,
    });

    // Primary path: Web Audio API when AudioContext is running and AudioBuffer decoded
    if (ctx && ctx.state === 'running' && this.analyser && decoded.audioBuffer) {
      try {
        this.releaseActiveAudioResources();
        this.cadenceDuration = 0;
        this.cadenceTimer = 0;

        const src = ctx.createBufferSource();
        src.buffer = decoded.audioBuffer;
        src.connect(this.analyser);
        this.activeSource = src;
        this.activeAudioBuffer = decoded.audioBuffer;
        this.activeStartOffsetSec = 0;
        this.activeStartedAtCtxTime = ctx.currentTime;
        this.activeExpectedSeq = expectedSeq;
        this.activePlaybackType = 'webaudio';
        this.isPlayingAudio = true;
        this.isPaused = false;
        this.onSpeakingChange?.(true);
        this.emitDiagnostics({ playbackStatus: 'playing', lastError: null });

        src.onended = () => {
          if (this.activeSource === src && expectedSeq === this.requestSeq) {
            this.handlePlaybackFinished();
            onCompleted?.();
          }
        };
        src.start(0);
        return {
          ok: true,
          durationMs: decoded.durationMs,
          formatNote: decoded.formatDescription,
        };
      } catch (err) {
        // Fall through to HTMLAudioElement fallback below
        const msg = err instanceof Error ? err.message : 'WebAudio start failed';
        this.emitDiagnostics({ lastError: msg });
      }
    }

    // Fallback path: HTMLAudioElement with verified WAV Blob + guaranteed URL cleanup
    if (typeof Audio !== 'undefined' && typeof URL !== 'undefined') {
      try {
        this.releaseActiveAudioResources();
        this.cadenceDuration = 0;
        this.cadenceTimer = 0;

        const blobBytes = new Uint8Array(decoded.wavBytes);
        const blob = new Blob([blobBytes], { type: decoded.mimeType || 'audio/wav' });
        const objectUrl = URL.createObjectURL(blob);
        const el = new Audio(objectUrl);
        el.volume = this.volume;
        el.preload = 'auto';

        this.activeAudioEl = el;
        this.activeObjectUrl = objectUrl;
        this.activePlaybackType = 'htmlaudio';
        this.activeExpectedSeq = expectedSeq;

        el.onended = () => {
          if (this.activeAudioEl === el && expectedSeq === this.requestSeq) {
            this.handlePlaybackFinished();
            onCompleted?.();
          }
        };
        el.onerror = () => {
          if (this.activeAudioEl === el && expectedSeq === this.requestSeq) {
            const mediaErr = el.error?.message || `HTMLAudio media error code ${el.error?.code ?? 'unknown'}`;
            this.releaseActiveAudioResources();
            this.isPlayingAudio = false;
            this.onSpeakingChange?.(false);
            this.emitDiagnostics({ playbackStatus: 'error', lastError: mediaErr });
            onCompleted?.();
          }
        };

        await el.play();
        if (expectedSeq !== this.requestSeq) {
          this.releaseActiveAudioResources();
          return { ok: false, durationMs: 0, formatNote: 'canceled' };
        }
        this.isPlayingAudio = true;
        this.isPaused = false;
        this.onSpeakingChange?.(true);
        this.emitDiagnostics({ playbackStatus: 'playing', lastError: null });
        return {
          ok: true,
          durationMs: decoded.durationMs,
          formatNote: decoded.formatDescription,
        };
      } catch (err) {
        this.releaseActiveAudioResources();
        const msg =
          err instanceof Error
            ? `Playback blocked or failed (${err.message}). Tap screen once to unlock audio.`
            : 'HTMLAudio playback failed.';
        this.emitDiagnostics({ playbackStatus: 'error', lastError: msg });
        return { ok: false, durationMs: 0, formatNote: decoded.formatDescription, error: msg };
      }
    }

    const noAudioMsg =
      ctx && ctx.state === 'suspended'
        ? 'AudioContext is suspended waiting for a user tap/gesture.'
        : 'No WebAudio or HTMLAudio output available in this environment.';
    this.emitDiagnostics({ playbackStatus: 'error', lastError: noAudioMsg });
    return { ok: false, durationMs: 0, formatNote: decoded.formatDescription, error: noAudioMsg };
  }

  enqueueSpeak(request: VoiceSpeakRequest): void {
    this.queue.push(request);
    this.emitDiagnostics();
    if (!this.processingQueue) {
      void this.drainQueue();
    }
  }

  private async drainQueue(): Promise<void> {
    if (this.processingQueue) return;
    this.processingQueue = true;
    try {
      while (this.queue.length > 0) {
        const next = this.queue.shift()!;
        this.emitDiagnostics();

        // Phase 4: natural conversational turn-taking pause between consecutive speakers
        if (this.lastCompletedSpeakerId && typeof window !== 'undefined') {
          const seqAtWait = this.requestSeq;
          const expr = planConversationalExpression({
            speakerId: next.speakerId,
            text: next.text,
            language: next.meta?.language && next.meta.language !== 'auto' ? next.meta.language : 'auto',
            sceneContext: {
              ...(next.meta?.expression || {}),
              previousSpeakerId: next.meta?.expression?.previousSpeakerId ?? this.lastCompletedSpeakerId,
              isTurnTransition: true,
            },
          });
          const gapMs = Math.max(40, Math.min(320, expr.turnGapMs));
          await new Promise<void>((resolve) => {
            this.turnGapTimer = window.setTimeout(() => {
              this.turnGapTimer = null;
              resolve();
            }, gapMs);
          });
          if (seqAtWait !== this.requestSeq) break;
        }

        await new Promise<void>((resolve) => {
          void this.executeSpeakRequest(next, () => {
            this.lastCompletedSpeakerId = next.speakerId;
            resolve();
          });
        });
      }
    } finally {
      this.processingQueue = false;
      this.emitDiagnostics();
    }
  }

  async replayLast(): Promise<VoicePlaybackResult> {
    if (!this.lastSpeakRequest) {
      return {
        played: false,
        source: 'subtitle-fallback',
        legacySource: 'offline-cadence',
        error: 'Nothing spoken yet to replay.',
      };
    }
    return this.speakWithOptions(this.lastSpeakRequest);
  }

  async speak(
    npcId: string,
    text: string,
    allowNetwork: boolean,
    npcMeta?: VoiceSpeakMeta,
    extra?: { mode?: VoicePlaybackMode; onStart?: (provider: VoiceProviderKind) => void; onEnd?: (res: VoicePlaybackResult) => void }
  ): Promise<VoicePlaybackResult> {
    return this.speakWithOptions({
      speakerId: npcId,
      text,
      allowNetwork,
      mode: extra?.mode,
      meta: npcMeta,
      onStart: extra?.onStart,
      onEnd: extra?.onEnd,
    });
  }

  async speakWithOptions(request: VoiceSpeakRequest): Promise<VoicePlaybackResult> {
    this.stop();
    return this.executeSpeakRequest(request);
  }

  private async executeSpeakRequest(
    request: VoiceSpeakRequest,
    queueDone?: () => void
  ): Promise<VoicePlaybackResult> {
    const clean = request.text.trim().slice(0, 400);
    if (!clean) {
      const emptyRes: VoicePlaybackResult = {
        played: false,
        source: 'subtitle-fallback',
        legacySource: 'offline-cadence',
      };
      request.onEnd?.(emptyRes);
      queueDone?.();
      return emptyRes;
    }

    this.lastSpeakRequest = request;
    const seq = this.requestSeq;
    const canonicalCharId = resolveAVECharacterId(request.speakerId);
    const effectiveSpeakerId = canonicalCharId || request.speakerId;
    const profile = resolveCharacterVoiceProfile(
      effectiveSpeakerId,
      request.meta,
      request.meta?.language && request.meta.language !== 'auto' ? request.meta.language : undefined
    );
    const cacheKey = `${effectiveSpeakerId}:${clean}`;
    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
    const localOnlyMode = request.mode === 'local-only' || !request.allowNetwork;
    let completionNotified = false;
    const finishOnce = (res: VoicePlaybackResult) => {
      if (completionNotified) return;
      completionNotified = true;
      request.onEnd?.(res);
      queueDone?.();
    };

    this.emitDiagnostics({
      lastSpokenSpeaker: profile.displayName,
      lastSpeakerId: profile.speakerId,
      lastCharacterGender: profile.gender,
      lastRequestedVoiceProfile: `${profile.voiceName} · ${profile.gender} · p=${profile.pitch.toFixed(2)} r=${profile.rate.toFixed(2)} (${profile.langHint})`,
      lastSelectedOsVoice: null,
      lastSelectedOsLang: null,
      lastVoicePoolCount: 0,
      sharedFallbackVoice: false,
      fallbackReason: localOnlyMode ? 'Offline Local-Only voice mode active' : !isOnline ? 'Device offline — using cached or OS speech' : null,
      generationStatus: 'idle',
      decodingStatus: 'idle',
      lastError: null,
    });

    if (this.volume <= 0.01) {
      this.beginFallbackCadence(clean);
      const mutedRes: VoicePlaybackResult = {
        played: false,
        source: 'subtitle-fallback',
        legacySource: 'offline-cadence',
        error: 'Voice volume is muted (subtitles active).',
      };
      this.emitDiagnostics({
        activeProvider: 'subtitle-fallback',
        generationStatus: 'skipped',
        lastError: mutedRes.error || null,
      });
      finishOnce(mutedRes);
      return mutedRes;
    }

    // 1. Check AVE Offline Neural TTS first for all 7 main Mji Mkuu Chronicles characters
    let aveFallbackReason: string | null = null;
    const aveBinding = getAVECharacterBinding(request.speakerId);
    const requestedLang =
      request.meta?.language && request.meta.language !== 'auto'
        ? request.meta.language
        : 'auto';

    if (aveBinding && AVECore.isEnabled()) {
      await AVECore.initialize();
      const installedAveIds = AVEModelManager.getInstalledModelIds();
      const nanoInstalled = NanoSwahiliModelManager.isInstalledSync();
      const previewPlan = routeLanguageForAVE({
        speakerId: aveBinding.characterId,
        text: clean,
        requestedLanguage: requestedLang,
        installedModelIds: installedAveIds,
        nanoSwahiliInstalled: nanoInstalled,
      });

      const mergedExpressionCtx: AVEExpressionSceneContext = {
        ...(request.meta?.expression || {}),
        previousSpeakerId:
          request.meta?.expression?.previousSpeakerId ?? this.lastCompletedSpeakerId,
      };
      const previewExpr = planConversationalExpression({
        speakerId: aveBinding.characterId,
        text: clean,
        language: requestedLang,
        sceneContext: mergedExpressionCtx,
      });

      const aveEnCacheKey = buildAveAudioCacheKey(
        aveBinding.characterId,
        aveBinding.modelId,
        aveBinding.speedScale,
        clean
      );
      const isPureEnglishPlan =
        previewPlan.detectedLanguage === 'en' && !previewPlan.codeSwitched;
      const isNeutralBaseline =
        previewExpr.emotion === 'neutral' &&
        previewExpr.appliedSpeedScale === aveBinding.speedScale;
      const previewVoiceKey =
        previewPlan.segments[0]?.nanoSwahiliVoice ||
        previewPlan.primaryModelId ||
        aveBinding.modelId;
      const aveCacheKey =
        isPureEnglishPlan && isNeutralBaseline
          ? aveEnCacheKey
          : buildAveLanguageCacheKey(
              aveBinding.characterId,
              previewPlan.activeLanguageProvider,
              previewVoiceKey,
              previewPlan.detectedLanguage,
              previewExpr.appliedSpeedScale,
              clean,
              previewExpr.emotion
            );

      const cachedAve = await SaveService.getCachedTtsAudio(aveCacheKey);
      if (seq !== this.requestSeq) {
        queueDone?.();
        return { played: false, source: 'subtitle-fallback', legacySource: 'offline-cadence' };
      }
      if (cachedAve && (isPureEnglishPlan ? (requestedLang === 'en' || requestedLang === 'auto') && !aveBinding.modelId.startsWith('sw_') : previewPlan.canSynthesizeWithAVE)) {
        const cachedSampleRate =
          previewPlan.activeLanguageProvider === 'nano-swahili' || previewPlan.detectedLanguage === 'mixed'
            ? 24000
            : 22050;
        let cachedAveResult: VoicePlaybackResult | null = null;
        const playRes = await this.playAudioPayload(cachedAve, seq, 'audio/wav', cachedSampleRate, 1, () => {
          AVEDiagnostics.updateCharacterStatus(aveBinding.characterId, {
            lastPlaybackStatus: 'completed',
          });
          if (cachedAveResult) finishOnce(cachedAveResult);
        });
        if (playRes.ok) {
          AVEDiagnostics.incrementCacheHit();
          const voiceLabel = previewPlan.segments[0]?.voiceLabel || aveBinding.modelId;
          AVEDiagnostics.recordSuccessfulPlayback(
            `${aveBinding.displayName} · ${previewPlan.detectedLanguage} · ${previewExpr.emotion} (cached)`
          );
          cachedAveResult = {
            played: true,
            source: 'ave-neural',
            legacySource: 'cache',
            durationMs: playRes.durationMs,
            formatNote: `AVE Neural Cache (${aveBinding.characterId} · ${voiceLabel} · ${previewExpr.emotion}) · ${playRes.formatNote}`,
          };
          this.emitDiagnostics({
            activeProvider: 'ave-neural',
            generationStatus: 'ready',
            fallbackReason: null,
          });
          AVEDiagnostics.update({
            activeVoiceEngine: 'cached-audio',
            activeLanguageProvider: previewPlan.activeLanguageProvider,
            activeVoiceLabel: voiceLabel,
            selectedCharacter: aveBinding.displayName,
            selectedCharacterId: aveBinding.characterId,
            selectedModel: previewPlan.primaryModelId || aveBinding.modelId,
            selectedLanguage: `${previewPlan.detectedLanguage} (cached)`,
            selectedDeliveryProfile: previewExpr.profileLabel,
            detectedEmotion: previewExpr.emotion,
            emotionReason: previewExpr.emotionReason,
            appliedSpeedScale: previewExpr.appliedSpeedScale,
            appliedSentencePauseMs: previewExpr.sentencePauseMs,
            appliedTurnGapMs: previewExpr.turnGapMs,
            expressionLimitationNote: previewExpr.honestCapabilityNote,
            audioDurationMs: playRes.durationMs,
            audioPlaybackStatus: 'playing',
            fallbackReason: null,
          });
          AVEDiagnostics.updateCharacterStatus(aveBinding.characterId, {
            lastPlaybackStatus: 'playing',
            lastFallbackReason: null,
            lastSpokenAt: Date.now(),
          });
          request.onStart?.('ave-neural');
          return cachedAveResult;
        }
      }

      this.emitDiagnostics({ generationStatus: 'generating' });
      const aveRes = await AVECore.synthesize({
        speakerId: aveBinding.characterId,
        text: clean,
        language: requestedLang,
        expressionContext: mergedExpressionCtx,
      });
      if (seq !== this.requestSeq) {
        queueDone?.();
        return { played: false, source: 'subtitle-fallback', legacySource: 'offline-cadence' };
      }

      if (aveRes.ok && aveRes.wavBase64) {
        const resExpr = aveRes.expressionPlan || previewExpr;
        const isEnNeutralSingle =
          !aveRes.routingPlan.codeSwitched &&
          aveRes.routingPlan.detectedLanguage === 'en' &&
          resExpr.emotion === 'neutral' &&
          resExpr.appliedSpeedScale === aveBinding.speedScale;
        const targetKey = isEnNeutralSingle
          ? buildAveAudioCacheKey(
              aveBinding.characterId,
              aveRes.modelId || aveBinding.modelId,
              aveBinding.speedScale,
              clean
            )
          : buildAveLanguageCacheKey(
              aveBinding.characterId,
              aveRes.routingPlan.activeLanguageProvider,
              aveRes.routingPlan.segments[0]?.nanoSwahiliVoice ||
                aveRes.modelId ||
                aveBinding.modelId,
              aveRes.routingPlan.detectedLanguage,
              resExpr.appliedSpeedScale,
              clean,
              resExpr.emotion
            );
        void SaveService.cacheTtsAudio(targetKey, aveRes.wavBase64).then(() => {
          void this.refreshCacheCount();
        });
        let neuralResult: VoicePlaybackResult | null = null;
        const playRes = await this.playAudioPayload(
          aveRes.wavBase64,
          seq,
          'audio/wav',
          aveRes.sampleRate || 22050,
          1,
          () => {
            AVEDiagnostics.updateCharacterStatus(aveBinding.characterId, {
              lastPlaybackStatus: 'completed',
            });
            if (neuralResult) finishOnce(neuralResult);
          }
        );
        if (playRes.ok) {
          const usedLabel = aveRes.voiceLabel || aveRes.modelId || aveBinding.modelId;
          AVEDiagnostics.recordSuccessfulPlayback(
            `${aveBinding.displayName} · ${aveRes.routingPlan.detectedLanguage} · ${resExpr.emotion} (${usedLabel})`
          );
          neuralResult = {
            played: true,
            source: 'ave-neural',
            legacySource: 'cache',
            durationMs: playRes.durationMs,
            formatNote: `AVE Neural (${usedLabel}) · ${aveRes.metrics?.synthesisMs ?? '?'}ms synth · ${playRes.formatNote}`,
          };
          this.emitDiagnostics({
            activeProvider: 'ave-neural',
            generationStatus: 'ready',
            fallbackReason: aveRes.limitationWarning || null,
          });
          AVEDiagnostics.update({
            activeVoiceEngine:
              aveRes.routingPlan.segments.some((s) => s.providerKind === 'nano-swahili')
                ? 'ave-nano-swahili-wasm'
                : 'ave-piper-wasm',
            activeLanguageProvider: aveRes.routingPlan.activeLanguageProvider,
            activeVoiceLabel: usedLabel,
            audioPlaybackStatus: 'playing',
            fallbackReason: null,
          });
          AVEDiagnostics.updateCharacterStatus(aveBinding.characterId, {
            lastPlaybackStatus: 'playing',
            lastLatencyMs: aveRes.metrics?.synthesisMs ?? null,
            lastMemoryMb: aveRes.metrics?.peakMemoryMb ?? AVEDiagnostics.getSnapshot().peakMemoryMb,
            lastFallbackReason: null,
            lastSpokenAt: Date.now(),
          });
          request.onStart?.('ave-neural');
          return neuralResult;
        }
        aveFallbackReason = playRes.error || 'AVE neural WAV playback failed on device.';
        AVEDiagnostics.update({ audioPlaybackStatus: 'error', fallbackReason: aveFallbackReason });
        AVEDiagnostics.updateCharacterStatus(aveBinding.characterId, {
          lastPlaybackStatus: 'error',
          lastFallbackReason: aveFallbackReason,
        });
      } else {
        aveFallbackReason = aveRes.fallbackReason || aveRes.limitationWarning || null;
        AVEDiagnostics.updateCharacterStatus(aveBinding.characterId, {
          lastFallbackReason: aveFallbackReason,
        });
      }
    } else if (!aveBinding) {
      aveFallbackReason = `AVE neural models cover the 7 main Mji Mkuu cast members; '${profile.displayName}' uses fallback speech.`;
      AVEDiagnostics.update({
        selectedCharacter: profile.displayName,
        selectedCharacterId: effectiveSpeakerId,
        selectedModel: null,
        selectedLanguage: requestedLang,
        fallbackReason: aveFallbackReason,
      });
    } else {
      aveFallbackReason = 'AVE neural engine is toggled off.';
      AVEDiagnostics.update({ fallbackReason: aveFallbackReason });
      AVEDiagnostics.updateCharacterStatus(aveBinding.characterId, {
        lastFallbackReason: aveFallbackReason,
      });
    }

    // 2. Check IndexedDB cached audio (100% offline-capable & preserves voice identity)
    const cached = await SaveService.getCachedTtsAudio(cacheKey);
    if (seq !== this.requestSeq) {
      const canceled: VoicePlaybackResult = { played: false, source: 'subtitle-fallback', legacySource: 'offline-cadence' };
      queueDone?.();
      return canceled;
    }
    if (cached) {
      let cachedResult: VoicePlaybackResult | null = null;
      const playRes = await this.playAudioPayload(cached, seq, 'audio/wav', 24000, 1, () => {
        if (cachedResult) finishOnce(cachedResult);
      });
      if (playRes.ok) {
        AVEDiagnostics.incrementCacheHit();
        AVEDiagnostics.recordSuccessfulPlayback(`${profile.displayName} (legacy cache)`);
        cachedResult = {
          played: true,
          source: 'cache',
          legacySource: 'cache',
          durationMs: playRes.durationMs,
          formatNote: playRes.formatNote,
        };
        this.emitDiagnostics({
          activeProvider: 'cache',
          generationStatus: 'ready',
          fallbackReason: null,
        });
        AVEDiagnostics.update({
          activeVoiceEngine: 'cached-audio',
          audioPlaybackStatus: 'playing',
          fallbackReason: aveFallbackReason,
        });
        request.onStart?.('cache');
        return cachedResult;
      }
      if (seq !== this.requestSeq) {
        queueDone?.();
        return { played: false, source: 'subtitle-fallback', legacySource: 'offline-cadence' };
      }
    }

    // 2. If cloud TTS is allowed & online & not in quota cooldown, request /api/npc/tts
    let cloudFailureReason: string | null = null;
    let cloudCode: VoiceErrorCode | undefined;
    let cloudRetryAfter: number | undefined;

    if (!localOnlyMode && isOnline) {
      const now = Date.now();
      if (now < this.quotaCooldownUntilMs) {
        cloudRetryAfter = Math.max(1, Math.ceil((this.quotaCooldownUntilMs - now) / 1000));
        cloudCode = 'QUOTA_EXHAUSTED';
        cloudFailureReason =
          this.lastQuotaError || 'Gemini voice quota cooldown active — falling back to device speech.';
        this.emitDiagnostics({ generationStatus: 'skipped', lastError: cloudFailureReason });
      } else {
        try {
          this.emitDiagnostics({ generationStatus: 'generating' });
          const res = await fetch('/api/npc/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              npcId: request.speakerId,
              text: clean,
              npcMeta: {
                name: profile.displayName,
                voiceName: profile.voiceName,
                speechStyle: profile.speechStyle,
                ...(request.meta || {}),
              },
            }),
          });
          if (seq !== this.requestSeq) {
            queueDone?.();
            return { played: false, source: 'subtitle-fallback', legacySource: 'offline-cadence' };
          }
          const data = (await res.json().catch(() => ({}))) as {
            audioBase64?: string;
            mimeType?: string;
            sampleRate?: number;
            channels?: number;
            error?: string;
            code?: string;
            retryAfterSeconds?: number;
          };

          if (!res.ok || !data.audioBase64) {
            if (res.status === 429 || data.code === 'QUOTA_EXHAUSTED') {
              const headerRetry = Number(res.headers.get('Retry-After'));
              const rawRetry =
                typeof data.retryAfterSeconds === 'number' && Number.isFinite(data.retryAfterSeconds)
                  ? data.retryAfterSeconds
                  : Number.isFinite(headerRetry) && headerRetry > 0
                  ? headerRetry
                  : 300;
              cloudRetryAfter = Math.max(30, Math.min(1800, Math.ceil(rawRetry)));
              this.quotaCooldownUntilMs = Date.now() + cloudRetryAfter * 1000;
              this.lastQuotaError = data.error || 'Gemini voice quota reached.';
              cloudCode = 'QUOTA_EXHAUSTED';
              cloudFailureReason = this.lastQuotaError;
            } else {
              cloudCode =
                data.code === 'NO_API_KEY'
                  ? 'NO_API_KEY'
                  : data.code === 'AUTH_ERROR'
                  ? 'AUTH_ERROR'
                  : 'ERROR';
              cloudFailureReason = data.error || `Cloud TTS unavailable (HTTP ${res.status}).`;
            }
            this.emitDiagnostics({ generationStatus: 'error', lastError: cloudFailureReason });
          } else {
            this.quotaCooldownUntilMs = 0;
            this.lastQuotaError = null;
            this.emitDiagnostics({ generationStatus: 'ready' });
            void SaveService.cacheTtsAudio(cacheKey, data.audioBase64).then(() => {
              void this.refreshCacheCount();
            });

            let geminiResult: VoicePlaybackResult | null = null;
            const playRes = await this.playAudioPayload(
              data.audioBase64,
              seq,
              data.mimeType || 'audio/wav',
              data.sampleRate || 24000,
              data.channels || 1,
              () => {
                if (geminiResult) finishOnce(geminiResult);
              }
            );
            if (playRes.ok) {
              geminiResult = {
                played: true,
                source: 'gemini-cloud',
                legacySource: 'gemini',
                durationMs: playRes.durationMs,
                formatNote: playRes.formatNote,
              };
              this.emitDiagnostics({ activeProvider: 'gemini-cloud' });
              AVEDiagnostics.update({
                activeVoiceEngine: 'gemini-cloud',
                audioPlaybackStatus: 'playing',
                fallbackReason: aveFallbackReason || 'Gemini cloud voice active',
              });
              request.onStart?.('gemini-cloud');
              return geminiResult;
            }
            cloudFailureReason = playRes.error || 'Cloud WAV playback failed on device.';
          }
        } catch (err) {
          cloudCode = 'ERROR';
          cloudFailureReason =
            err instanceof Error ? `Cloud TTS network error: ${err.message}` : 'Voice network unreachable.';
          this.emitDiagnostics({ generationStatus: 'error', lastError: cloudFailureReason });
        }
      }
    } else if (localOnlyMode) {
      this.emitDiagnostics({ generationStatus: 'skipped' });
    }

    if (seq !== this.requestSeq) {
      queueDone?.();
      return { played: false, source: 'subtitle-fallback', legacySource: 'offline-cadence' };
    }

    // 4. Provider-independent local Android/browser SpeechSynthesis fallback (never reported as AVE neural speech)
    const preferOfflineBrowser = localOnlyMode || !isOnline;
    if (BrowserSpeechProvider.isSupported()) {
      const preSelection = BrowserSpeechProvider.resolveVoiceForProfile(profile, preferOfflineBrowser);
      const osFallbackNotes = [
        aveFallbackReason,
        localOnlyMode
          ? 'Local-Only mode (Gemini cloud disabled)'
          : !isOnline
          ? 'Device offline'
          : cloudFailureReason,
        preSelection.fallbackReason,
      ].filter(Boolean);

      let browserResult: VoicePlaybackResult | null = null;
      const startRes = await BrowserSpeechProvider.speak(
        clean,
        profile,
        this.volume,
        preferOfflineBrowser,
        {
          onStart: () => {
            if (seq !== this.requestSeq) return;
            this.releasePlaybackFlagPreserveSpeech();
            this.activePlaybackType = 'browser-tts';
            this.isPlayingAudio = true;
            this.isPaused = false;
            this.onSpeakingChange?.(true);
            const joinedReason = osFallbackNotes.length > 0 ? osFallbackNotes.join(' · ') : 'Browser OS Speech fallback active';
            this.emitDiagnostics({
              activeProvider: 'browser-tts',
              generationStatus: 'ready',
              decodingStatus: 'decoded',
              playbackStatus: 'playing',
              lastSelectedOsVoice: preSelection.voiceName,
              lastSelectedOsLang: preSelection.voiceLang,
              lastVoicePoolCount: preSelection.poolCount,
              sharedFallbackVoice: preSelection.sharedFallbackVoice,
              fallbackReason: joinedReason,
              lastSpokenFormat: `OS Speech (${preSelection.voiceName || 'Default'} · ${profile.voiceName} · p=${profile.pitch.toFixed(2)} r=${profile.rate.toFixed(2)})`,
              lastError: cloudFailureReason,
            });
            AVEDiagnostics.update({
              activeVoiceEngine: 'browser-tts',
              audioPlaybackStatus: 'playing',
              fallbackReason: joinedReason,
            });
            if (aveBinding) {
              AVEDiagnostics.updateCharacterStatus(aveBinding.characterId, {
                lastPlaybackStatus: 'playing',
                lastFallbackReason: joinedReason,
                lastSpokenAt: Date.now(),
              });
            }
            request.onStart?.('browser-tts');
          },
          onEnd: () => {
            if (seq !== this.requestSeq) return;
            this.activePlaybackType = 'none';
            this.isPlayingAudio = false;
            this.isPaused = false;
            this.onSpeakingChange?.(false);
            this.emitDiagnostics({ playbackStatus: 'completed' });
            if (aveBinding) {
              AVEDiagnostics.updateCharacterStatus(aveBinding.characterId, {
                lastPlaybackStatus: 'completed',
              });
            }
            if (browserResult) finishOnce(browserResult);
          },
          onError: (reason) => {
            this.emitDiagnostics({ lastError: reason });
          },
        }
      );

      if (seq !== this.requestSeq) {
        queueDone?.();
        return { played: false, source: 'subtitle-fallback', legacySource: 'offline-cadence' };
      }

      if (startRes.started) {
        browserResult = {
          played: true,
          source: 'browser-tts',
          legacySource: 'offline-cadence',
          formatNote: startRes.voiceLabel,
          error: cloudFailureReason || undefined,
        };
        return browserResult;
      }

      const fallbackErr = [cloudFailureReason, startRes.error].filter(Boolean).join(' · ') ||
        'Device speech unavailable.';
      this.beginFallbackCadence(clean);
      const subRes: VoicePlaybackResult = {
        played: false,
        source: 'subtitle-fallback',
        legacySource: 'offline-cadence',
        code: cloudCode || 'ERROR',
        retryAfterSeconds: cloudRetryAfter,
        error: fallbackErr,
      };
      this.emitDiagnostics({
        activeProvider: 'subtitle-fallback',
        playbackStatus: 'error',
        lastSelectedOsVoice: preSelection.voiceName,
        lastSelectedOsLang: preSelection.voiceLang,
        lastVoicePoolCount: preSelection.poolCount,
        sharedFallbackVoice: true,
        fallbackReason: fallbackErr,
        lastError: fallbackErr,
      });
      finishOnce(subRes);
      return subRes;
    }

    // 4. Silent subtitle fallback ONLY when all voice providers are unavailable/failed
    const reason =
      cloudFailureReason ||
      'No browser/Android speech synthesis available and no cached audio for this line.';
    this.beginFallbackCadence(clean);
    const fallbackRes: VoicePlaybackResult = {
      played: false,
      source: 'subtitle-fallback',
      legacySource: 'offline-cadence',
      code: cloudCode || 'ERROR',
      retryAfterSeconds: cloudRetryAfter,
      error: reason,
    };
    this.emitDiagnostics({
      activeProvider: 'subtitle-fallback',
      playbackStatus: 'error',
      sharedFallbackVoice: true,
      fallbackReason: reason,
      lastError: reason,
    });
    finishOnce(fallbackRes);
    return fallbackRes;
  }

  private releasePlaybackFlagPreserveSpeech(): void {
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
      } catch {
        // ignore
      }
      this.activeSource = null;
    }
    if (this.activeAudioEl) {
      try {
        this.activeAudioEl.pause();
      } catch {
        // ignore
      }
      this.activeAudioEl = null;
    }
    if (this.activeObjectUrl) {
      try {
        URL.revokeObjectURL(this.activeObjectUrl);
      } catch {
        // ignore
      }
      this.activeObjectUrl = null;
    }
    this.cadenceDuration = 0;
    this.cadenceTimer = 0;
  }

  /**
   * Tests actual audible playback using a short original sentence through the voice pipeline.
   * Never reports success unless audio playback genuinely starts.
   */
  async runDiagnosticsPlaybackTest(allowCloud: boolean): Promise<VoicePlaybackResult> {
    this.unlock();
    const testSentence =
      'Karibu Mji Mkuu! Voice playback test from Africa Intelligence is live and clear.';
    return this.speak(
      'malik',
      testSentence,
      allowCloud,
      {
        name: 'Malik Omondi',
        voiceName: 'Puck',
        language: 'en',
        speechStyle: 'Clear East African diagnostic test voice',
      },
      { mode: allowCloud ? 'auto' : 'local-only' }
    );
  }

  /**
   * Tests a single AVE main cast character voice (all 7 characters supported).
   * Preserves Juma, Malik, and Nadia's original Phase 1 test lines unchanged.
   */
  async runAveCharacterTest(
    characterId: AVEMainCharacterId,
    allowCloud = false
  ): Promise<VoicePlaybackResult> {
    this.unlock();
    const samples: Record<AVEMainCharacterId, { name: string; voiceName: string; text: string }> = {
      juma: {
        name: 'Juma',
        voiceName: 'Fenrir',
        text: 'My name is Juma. I just returned to Mji Mkuu to check my father’s old co-op ledger and start fresh.',
      },
      malik: {
        name: 'Malik Omondi',
        voiceName: 'Puck',
        text: 'It is Malik here. Meet me inside Central Station Café — the matatu network is expanding faster than ever.',
      },
      nadia: {
        name: 'Nadia',
        voiceName: 'Zephyr',
        text: 'This is Nadia in Westgate. Every commercial lease has two stories — the signed paper, and who actually benefits.',
      },
      amina: {
        name: 'Amina',
        voiceName: 'Kore',
        text: 'Welcome to Central Avenue, Juma. People here know every story in the neighborhood long before sunset.',
      },
      victor: {
        name: 'Victor Mbele',
        voiceName: 'Charon',
        text: 'Cities are shaped by those who act decisively. Review my proposal for the Westlands corridor before tomorrow morning.',
      },
      kito: {
        name: 'Kito',
        voiceName: 'Puck',
        text: 'Good to see you back, bro! The night Nganya crews already heard you returned to Mji Mkuu.',
      },
      mama_zawadi: {
        name: 'Mama Zawadi',
        voiceName: 'Kore',
        text: 'Take your time, my child. Your father built trust one honest conversation at a time, and this community still remembers.',
      },
    };
    const sample = samples[characterId];
    return this.speak(
      characterId,
      sample.text,
      allowCloud,
      { name: sample.name, voiceName: sample.voiceName, language: 'en' },
      { mode: allowCloud ? 'auto' : 'local-only' }
    );
  }

  /**
   * Queues a selected list of AVE main characters (defaults to all 7) consecutively
   * through the real audio queue so distinct neural speaker voices and transitions
   * can be auditioned side-by-side without overlapping playback.
   */
  runAveComparisonSequence(
    allowCloud = false,
    onStep?: (step: { speakerId: AVEMainCharacterId; displayName: string; text: string; provider?: VoiceProviderKind; done?: boolean }) => void,
    characters: readonly AVEMainCharacterId[] = AVE_MAIN_CHARACTER_IDS
  ): void {
    this.unlock();
    this.stop();

    const catalog: Record<AVEMainCharacterId, { id: AVEMainCharacterId; name: string; voiceName: string; text: string }> = {
      juma: {
        id: 'juma',
        name: 'Juma',
        voiceName: 'Fenrir',
        text: 'Juma speaking. Central Grand Station looks completely different after all these years.',
      },
      malik: {
        id: 'malik',
        name: 'Malik Omondi',
        voiceName: 'Puck',
        text: 'Malik speaking. Good to have you back on the route, partner — coffee is on me today.',
      },
      nadia: {
        id: 'nadia',
        name: 'Nadia',
        voiceName: 'Zephyr',
        text: 'Nadia speaking. Bring those co-op ledgers to Westgate when you are ready for a proper audit.',
      },
      amina: {
        id: 'amina',
        name: 'Amina',
        voiceName: 'Kore',
        text: 'Amina speaking. Pull up a chair by the window and tell me what brings you back downtown.',
      },
      victor: {
        id: 'victor',
        name: 'Victor Mbele',
        voiceName: 'Charon',
        text: 'Victor Mbele speaking. Progress favors clear contracts, not sentimental nostalgia.',
      },
      kito: {
        id: 'kito',
        name: 'Kito',
        voiceName: 'Puck',
        text: 'Kito speaking. Whenever you need a fast ride across town, just give the word!',
      },
      mama_zawadi: {
        id: 'mama_zawadi',
        name: 'Mama Zawadi',
        voiceName: 'Kore',
        text: 'Mama Zawadi speaking. May this city greet your return with peace and steady steps.',
      },
    };

    const lines = characters.map((id) => catalog[id]).filter(Boolean);

    lines.forEach((line, idx) => {
      this.enqueueSpeak({
        speakerId: line.id,
        text: line.text,
        allowNetwork: allowCloud,
        mode: allowCloud ? 'auto' : 'local-only',
        meta: { name: line.name, voiceName: line.voiceName, language: 'en' },
        onStart: (provider) => {
          onStep?.({
            speakerId: line.id,
            displayName: line.name,
            text: line.text,
            provider,
            done: false,
          });
        },
        onEnd: () => {
          if (idx === lines.length - 1) {
            onStep?.({
              speakerId: line.id,
              displayName: line.name,
              text: line.text,
              done: true,
            });
          }
        },
      });
    });
  }

  /**
   * Phase 3 audition helper for Kenyan Kiswahili, Nairobi Sheng, and mixed code-switching.
   */
  async runAveLanguageSampleTest(
    kind: 'sw_ke' | 'sheng' | 'mixed_sw' | 'mixed_sheng',
    speakerId: AVEMainCharacterId = 'juma',
    allowCloud = false
  ): Promise<VoicePlaybackResult> {
    this.unlock();
    const binding = getAVECharacterBinding(speakerId);
    const lines: Record<typeof kind, { text: string; lang: 'sw' | 'sheng' | 'auto' }> = {
      sw_ke: {
        text: 'Habari ya asubuhi! Tukutane Central Grand Station saa nne na nusu, nauli ni shilingi 150 kupitia M-Pesa.',
        lang: 'sw',
      },
      sheng: {
        text: 'Sasa bro, rada gani huko mtaa? Tutachukua nganya hadi Westlands na mbogi.',
        lang: 'sheng',
      },
      mixed_sw: {
        text: 'Karibu Mji Mkuu, I have reviewed the Kilimani lease and we should meet tomorrow morning.',
        lang: 'auto',
      },
      mixed_sheng: {
        text: 'Niaje buda, grab a matatu from Muthurwa before traffic locks up the CBD.',
        lang: 'auto',
      },
    };
    const chosen = lines[kind];
    return this.speak(
      speakerId,
      chosen.text,
      allowCloud,
      {
        name: binding?.displayName || speakerId,
        language: chosen.lang,
        speechStyle: 'Natural Kenyan character speech sample',
        expression: { sceneType: 'free_roam' },
      },
      { mode: allowCloud ? 'auto' : 'local-only' }
    );
  }

  /**
   * Phase 4 audition helper to preview any of the 10 emotion delivery categories
   * on any of the 7 main Mji Mkuu Chronicles characters (safe speed/pause adjustments only).
   */
  async runAveEmotionSampleTest(
    characterId: AVEMainCharacterId,
    emotion: AVEEmotionCategory,
    allowCloud = false
  ): Promise<VoicePlaybackResult> {
    this.unlock();
    const binding = getAVECharacterBinding(characterId);
    const lines: Record<AVEEmotionCategory, string> = {
      neutral: 'We can review the route schedule inside Central Station Café before noon.',
      happy: 'Karibu sana! It is genuinely good to see you smiling back in Mji Mkuu.',
      excited: 'Twende! The Westlands corridor just opened early and the whole crew is ready!',
      curious: 'Wait a second — how did those old cooperative records end up in Westgate?',
      concerned: 'Be careful tonight. The pressure on Duka Row has grown sharper this week.',
      sad: 'Pole sana. It has been years since your father walked these streets, and people still miss him.',
      frustrated: 'Enough delays! We cannot keep pretending those signed papers are lost forever.',
      serious: 'Listen closely. Every lease, signature, and audit line must hold up in court.',
      reassuring: 'Take your time, my friend. Everything will settle — we are standing together here.',
      surprised: 'Hold on, seriously?! Nobody expected Victor Mbele to appear at Station Café!',
    };
    return this.speak(
      characterId,
      lines[emotion],
      allowCloud,
      {
        name: binding?.displayName || characterId,
        language: 'auto',
        speechStyle: `Phase 4 delivery preview (${emotion})`,
        expression: {
          sceneType: 'indoor',
          emotionHint: emotion,
        },
      },
      { mode: allowCloud ? 'auto' : 'local-only' }
    );
  }
}

export const VoiceService = new VoiceServiceImpl();
