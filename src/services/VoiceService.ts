import { SaveService } from './SaveService';

export type VoiceErrorCode = 'QUOTA_EXHAUSTED' | 'NO_API_KEY' | 'AUTH_ERROR' | 'ERROR';

export interface VoicePlaybackResult {
  played: boolean;
  source: 'cache' | 'gemini' | 'offline-cadence';
  code?: VoiceErrorCode;
  retryAfterSeconds?: number;
  error?: string;
}

class VoiceServiceImpl {
  private audioCtx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private gainNode: GainNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private cadenceTimer = 0;
  private cadenceDuration = 0;
  private isPlayingAudio = false;
  private onSpeakingChange: ((speaking: boolean) => void) | null = null;
  private volume = 0.95;
  private requestSeq = 0;
  private quotaCooldownUntilMs = 0;
  private lastQuotaError: string | null = null;

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.gainNode) this.gainNode.gain.value = this.volume;
  }

  setOnSpeakingChange(cb: ((speaking: boolean) => void) | null): void {
    this.onSpeakingChange = cb;
  }

  private ensureContext(): AudioContext | null {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') void this.audioCtx.resume();
      return this.audioCtx;
    }
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.audioCtx = new Ctx();
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.value = this.volume;
      this.analyser.connect(this.gainNode);
      this.gainNode.connect(this.audioCtx.destination);
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  stop(): void {
    this.requestSeq += 1;
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
      } catch {
        // ignore
      }
      this.activeSource = null;
    }
    this.isPlayingAudio = false;
    this.cadenceDuration = 0;
    this.cadenceTimer = 0;
    this.onSpeakingChange?.(false);
  }

  /**
   * Starts a visual-only speech lip-sync cadence for offline predefined dialogue lines.
   */
  startOfflineCadence(text: string): void {
    this.stop();
    const words = Math.max(3, text.trim().split(/\s+/).length);
    this.cadenceDuration = Math.min(6.5, Math.max(1.2, words * 0.24));
    this.cadenceTimer = 0;
    this.onSpeakingChange?.(true);
  }

  /**
   * Called each frame by GameEngine to drive the speaking NPC's jaw lip-sync (0..1).
   */
  sampleAmplitude(dt: number): number {
    if (this.isPlayingAudio && this.analyser && this.freqData) {
      this.analyser.getByteTimeDomainData(this.freqData);
      let sum = 0;
      for (let i = 0; i < this.freqData.length; i++) {
        const norm = (this.freqData[i] - 128) / 128;
        sum += norm * norm;
      }
      const rms = Math.sqrt(sum / this.freqData.length);
      return Math.min(1, rms * 5.4);
    }
    if (this.cadenceDuration > 0) {
      this.cadenceTimer += dt;
      if (this.cadenceTimer >= this.cadenceDuration) {
        this.cadenceDuration = 0;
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

  private async playBase64Wav(base64Wav: string, expectedSeq: number): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.analyser) return false;
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      const bin = atob(base64Wav);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const audioBuffer = await ctx.decodeAudioData(bytes.buffer.slice(0));
      if (expectedSeq !== this.requestSeq) return false;

      if (this.activeSource) {
        try {
          this.activeSource.onended = null;
          this.activeSource.stop();
        } catch {
          // ignore
        }
        this.activeSource = null;
      }
      this.cadenceDuration = 0;
      this.cadenceTimer = 0;

      const src = ctx.createBufferSource();
      src.buffer = audioBuffer;
      src.connect(this.analyser);
      this.activeSource = src;
      this.isPlayingAudio = true;
      this.onSpeakingChange?.(true);
      src.onended = () => {
        if (this.activeSource === src) {
          this.activeSource = null;
          this.isPlayingAudio = false;
          this.onSpeakingChange?.(false);
        }
      };
      src.start(0);
      return true;
    } catch {
      return false;
    }
  }

  async speak(
    npcId: string,
    text: string,
    allowNetwork: boolean,
    npcMeta?: {
      name: string;
      archetype: string;
      occupation: string;
      districtName: string;
      personality: string;
      voiceName: string;
      speechStyle: string;
    }
  ): Promise<VoicePlaybackResult> {
    const clean = text.trim().slice(0, 400);
    if (!clean) return { played: false, source: 'offline-cadence' };
    this.stop();
    const seq = this.requestSeq;
    const cacheKey = `${npcId}:${clean}`;

    // 1. Check IndexedDB cached WAV first (works offline too!)
    const cached = await SaveService.getCachedTtsAudio(cacheKey);
    if (seq !== this.requestSeq) return { played: false, source: 'offline-cadence' };
    if (cached) {
      const ok = await this.playBase64Wav(cached, seq);
      if (ok) return { played: true, source: 'cache' };
      if (seq !== this.requestSeq) return { played: false, source: 'offline-cadence' };
    }

    // 2. If offline or offline mode enabled, drive lip-sync cadence gracefully
    if (!allowNetwork || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      this.startOfflineCadence(clean);
      return { played: false, source: 'offline-cadence' };
    }

    // 3. Skip redundant network calls while server TTS quota cooldown is active
    const now = Date.now();
    if (now < this.quotaCooldownUntilMs) {
      const remainingSec = Math.max(1, Math.ceil((this.quotaCooldownUntilMs - now) / 1000));
      this.startOfflineCadence(clean);
      return {
        played: false,
        source: 'offline-cadence',
        code: 'QUOTA_EXHAUSTED',
        retryAfterSeconds: remainingSec,
        error:
          this.lastQuotaError ||
          'Daily Gemini voice quota reached on the free tier. Using subtitles for now.',
      };
    }

    // 4. Request unary WAV from secure server-side Gemini TTS endpoint
    try {
      const res = await fetch('/api/npc/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ npcId, text: clean, npcMeta }),
      });
      if (seq !== this.requestSeq) return { played: false, source: 'offline-cadence' };
      const data = (await res.json().catch(() => ({}))) as {
        audioBase64?: string;
        error?: string;
        code?: string;
        retryAfterSeconds?: number;
      };
      if (seq !== this.requestSeq) return { played: false, source: 'offline-cadence' };
      if (!res.ok || !data.audioBase64) {
        this.startOfflineCadence(clean);
        if (res.status === 429 || data.code === 'QUOTA_EXHAUSTED') {
          const headerRetry = Number(res.headers.get('Retry-After'));
          const rawRetry =
            typeof data.retryAfterSeconds === 'number' && Number.isFinite(data.retryAfterSeconds)
              ? data.retryAfterSeconds
              : Number.isFinite(headerRetry) && headerRetry > 0
              ? headerRetry
              : 300;
          const cooldownSec = Math.max(30, Math.min(1800, Math.ceil(rawRetry)));
          this.quotaCooldownUntilMs = Date.now() + cooldownSec * 1000;
          this.lastQuotaError =
            data.error ||
            'Daily Gemini voice quota reached on the free tier. Using subtitles for now.';
          return {
            played: false,
            source: 'offline-cadence',
            code: 'QUOTA_EXHAUSTED',
            retryAfterSeconds: cooldownSec,
            error: this.lastQuotaError,
          };
        }
        const code: VoiceErrorCode =
          data.code === 'NO_API_KEY'
            ? 'NO_API_KEY'
            : data.code === 'AUTH_ERROR'
            ? 'AUTH_ERROR'
            : 'ERROR';
        return {
          played: false,
          source: 'offline-cadence',
          code,
          error: data.error || `Voice service unavailable (HTTP ${res.status}).`,
        };
      }
      // Clear any stale quota cooldown on successful generation
      this.quotaCooldownUntilMs = 0;
      this.lastQuotaError = null;
      // Cache for instant replay & offline support
      void SaveService.cacheTtsAudio(cacheKey, data.audioBase64);
      const ok = await this.playBase64Wav(data.audioBase64, seq);
      if (ok) return { played: true, source: 'gemini' };
      if (seq !== this.requestSeq) return { played: false, source: 'offline-cadence' };
      this.startOfflineCadence(clean);
      return { played: false, source: 'offline-cadence' };
    } catch {
      if (seq !== this.requestSeq) return { played: false, source: 'offline-cadence' };
      this.startOfflineCadence(clean);
      return {
        played: false,
        source: 'offline-cadence',
        code: 'ERROR',
        error: 'Voice network unreachable.',
      };
    }
  }
}

export const VoiceService = new VoiceServiceImpl();
