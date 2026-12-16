import type { VoiceCharacterProfile } from './VoiceTypes';

export interface BrowserVoiceInventory {
  supported: boolean;
  totalVoices: number;
  offlineVoices: number;
  voiceNames: string[];
}

export interface BrowserSpeakCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (reason: string) => void;
}

class BrowserSpeechProviderImpl {
  private voices: SpeechSynthesisVoice[] = [];
  private listenerAttached = false;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private watchdogTimer: number | null = null;
  private startWatchdogTimer: number | null = null;
  private activeSeq = 0;

  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    );
  }

  private ensureVoiceListener(): void {
    if (this.listenerAttached || !this.isSupported()) return;
    this.listenerAttached = true;
    const refresh = () => {
      try {
        this.voices = window.speechSynthesis.getVoices() || [];
      } catch {
        this.voices = [];
      }
    };
    refresh();
    try {
      window.speechSynthesis.addEventListener('voiceschanged', refresh);
    } catch {
      // Older WebViews use onvoiceschanged
      window.speechSynthesis.onvoiceschanged = refresh;
    }
  }

  getInventory(): BrowserVoiceInventory {
    if (!this.isSupported()) {
      return {
        supported: false,
        totalVoices: 0,
        offlineVoices: 0,
        voiceNames: [],
      };
    }
    this.ensureVoiceListener();
    try {
      const current = window.speechSynthesis.getVoices() || [];
      if (current.length > 0) this.voices = current;
    } catch {
      // keep cached
    }
    const offlineCount = this.voices.filter((v) => v.localService).length;
    return {
      supported: true,
      totalVoices: this.voices.length,
      offlineVoices: offlineCount,
      voiceNames: this.voices.slice(0, 8).map((v) => v.name),
    };
  }

  private pickConsistentVoice(profile: VoiceCharacterProfile, preferOffline: boolean): SpeechSynthesisVoice | null {
    const inv = this.getInventory();
    if (!inv.supported || this.voices.length === 0) return null;

    const pool = preferOffline
      ? this.voices.filter((v) => v.localService)
      : this.voices;
    const candidates = pool.length > 0 ? pool : this.voices;

    // Prioritize Kenyan / East African / UK / English / Swahili voices deterministically
    const langPrefix = profile.langHint.split('-')[0].toLowerCase();
    const langMatched = candidates.filter((v) => {
      const vl = (v.lang || '').toLowerCase();
      return (
        vl.startsWith(profile.langHint.toLowerCase()) ||
        vl.startsWith(langPrefix) ||
        vl.startsWith('en') ||
        vl.startsWith('sw')
      );
    });
    const finalPool = langMatched.length > 0 ? langMatched : candidates;

    // Match gender keywords loosely when available, otherwise hash character id deterministically
    const genderRegex =
      profile.gender === 'female'
        ? /female|woman|girl|zira|samantha|karen|serena|susan|veena|fiona|tessa|natural.*aria|kore|zephyr/i
        : /male|man|daniel|alex|david|george|arthur|rishi|james|ryan|charon|fenrir|puck/i;
    const genderMatches = finalPool.filter((v) => genderRegex.test(v.name));
    const pickFrom = genderMatches.length > 0 ? genderMatches : finalPool;

    let hash = 0;
    for (let i = 0; i < profile.speakerId.length; i++) {
      hash = (hash * 33 + profile.speakerId.charCodeAt(i)) | 0;
    }
    return pickFrom[Math.abs(hash) % pickFrom.length] || null;
  }

  stop(): void {
    this.activeSeq += 1;
    if (this.watchdogTimer !== null) {
      window.clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    if (this.startWatchdogTimer !== null) {
      window.clearTimeout(this.startWatchdogTimer);
      this.startWatchdogTimer = null;
    }
    if (this.activeUtterance) {
      this.activeUtterance.onstart = null;
      this.activeUtterance.onend = null;
      this.activeUtterance.onerror = null;
      this.activeUtterance = null;
    }
    if (this.isSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  pause(): void {
    if (!this.isSupported()) return;
    try {
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
      }
    } catch {
      // ignore
    }
  }

  resume(): void {
    if (!this.isSupported()) return;
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    } catch {
      // ignore
    }
  }

  /**
   * Speaks text through the device/browser SpeechSynthesis engine.
   * Resolves true once audio output genuinely starts (or fails fast with explicit reason).
   */
  speak(
    text: string,
    profile: VoiceCharacterProfile,
    volume: number,
    preferOffline: boolean,
    callbacks?: BrowserSpeakCallbacks
  ): Promise<{ started: boolean; voiceLabel: string; error?: string }> {
    return new Promise((resolve) => {
      if (!this.isSupported()) {
        const msg = 'Browser/Android WebSpeech API is not supported in this runtime.';
        callbacks?.onError?.(msg);
        resolve({ started: false, voiceLabel: 'unavailable', error: msg });
        return;
      }

      if (volume <= 0.01) {
        const msg = 'Voice volume is muted.';
        callbacks?.onError?.(msg);
        resolve({ started: false, voiceLabel: 'muted', error: msg });
        return;
      }

      this.stop();
      const seq = this.activeSeq;

      try {
        const utt = new SpeechSynthesisUtterance(text);
        const chosenVoice = this.pickConsistentVoice(profile, preferOffline);
        if (chosenVoice) {
          utt.voice = chosenVoice;
          utt.lang = chosenVoice.lang || profile.langHint;
        } else {
          utt.lang = profile.langHint;
        }
        utt.pitch = profile.pitch;
        utt.rate = profile.rate;
        utt.volume = Math.max(0, Math.min(1, volume));
        this.activeUtterance = utt;

        let settledStart = false;
        const wordCount = Math.max(2, text.trim().split(/\s+/).length);
        const maxDurationMs = Math.min(25000, Math.max(4000, wordCount * 700 + 2500));

        // Watchdog in case Android WebView fails to fire onstart/onerror
        this.startWatchdogTimer = window.setTimeout(() => {
          if (seq !== this.activeSeq || settledStart) return;
          // Some browsers start speaking without firing onstart promptly; check speaking flag
          if (window.speechSynthesis.speaking) {
            settledStart = true;
            callbacks?.onStart?.();
            resolve({
              started: true,
              voiceLabel: chosenVoice ? `${chosenVoice.name} (${chosenVoice.localService ? 'offline' : 'os'})` : 'OS Default Voice',
            });
            return;
          }
          this.stop();
          const msg =
            this.voices.length === 0
              ? 'No OS/Android speech voices installed or engine blocked autoplay.'
              : 'Device speech engine did not start within 1.4s.';
          callbacks?.onError?.(msg);
          resolve({ started: false, voiceLabel: 'none', error: msg });
        }, 1400);

        utt.onstart = () => {
          if (seq !== this.activeSeq) return;
          if (this.startWatchdogTimer !== null) {
            window.clearTimeout(this.startWatchdogTimer);
            this.startWatchdogTimer = null;
          }
          if (!settledStart) {
            settledStart = true;
            callbacks?.onStart?.();
            resolve({
              started: true,
              voiceLabel: chosenVoice ? `${chosenVoice.name} (${chosenVoice.localService ? 'offline' : 'os'})` : 'OS Default Voice',
            });
          }

          // Android Chromium safety watchdog in case onend is dropped after utterance finishes
          if (this.watchdogTimer !== null) window.clearTimeout(this.watchdogTimer);
          this.watchdogTimer = window.setTimeout(() => {
            if (seq !== this.activeSeq) return;
            this.activeUtterance = null;
            callbacks?.onEnd?.();
          }, maxDurationMs);
        };

        utt.onend = () => {
          if (seq !== this.activeSeq) return;
          if (this.watchdogTimer !== null) {
            window.clearTimeout(this.watchdogTimer);
            this.watchdogTimer = null;
          }
          if (this.startWatchdogTimer !== null) {
            window.clearTimeout(this.startWatchdogTimer);
            this.startWatchdogTimer = null;
          }
          this.activeUtterance = null;
          if (!settledStart) {
            settledStart = true;
            callbacks?.onStart?.();
            resolve({
              started: true,
              voiceLabel: chosenVoice ? chosenVoice.name : 'OS Default Voice',
            });
          }
          callbacks?.onEnd?.();
        };

        utt.onerror = (ev) => {
          if (seq !== this.activeSeq) return;
          if (this.watchdogTimer !== null) {
            window.clearTimeout(this.watchdogTimer);
            this.watchdogTimer = null;
          }
          if (this.startWatchdogTimer !== null) {
            window.clearTimeout(this.startWatchdogTimer);
            this.startWatchdogTimer = null;
          }
          this.activeUtterance = null;
          const errCode = (ev as SpeechSynthesisErrorEvent).error || 'synthesis-failed';
          // 'interrupted' / 'canceled' happens intentionally on stop/skip
          if (errCode === 'interrupted' || errCode === 'canceled') {
            if (!settledStart) {
              settledStart = true;
              resolve({ started: false, voiceLabel: 'canceled' });
            }
            return;
          }
          const msg = `Device speech synthesis error (${errCode}).`;
          callbacks?.onError?.(msg);
          if (!settledStart) {
            settledStart = true;
            resolve({ started: false, voiceLabel: 'error', error: msg });
          } else {
            callbacks?.onEnd?.();
          }
        };

        window.speechSynthesis.speak(utt);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'SpeechSynthesis threw unexpectedly.';
        callbacks?.onError?.(msg);
        resolve({ started: false, voiceLabel: 'error', error: msg });
      }
    });
  }
}

export const BrowserSpeechProvider = new BrowserSpeechProviderImpl();
