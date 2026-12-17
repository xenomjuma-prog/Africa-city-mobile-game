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

export interface SelectedOsVoiceInfo {
  voice: SpeechSynthesisVoice | null;
  voiceName: string | null;
  voiceLang: string | null;
  localService: boolean;
  poolCount: number;
  sharedFallbackVoice: boolean;
  fallbackReason: string | null;
}

const FEMALE_VOICE_PATTERN =
  /female|woman|girl|zira|hazel|susan|samantha|victoria|karen|serena|veena|fiona|tessa|moira|kate|heera|aria|jenny|sonia|libby|maisie|clara|neerja|asha|natasha|freya|emily|catherine|carmen|helena|elena|monica|alice|sara|zuri|amara|amina|nadia|kore|zephyr|en-us-x-sfg|en-us-x-tpf|en-us-x-iob|en-gb-x-gba|en-gb-x-gbc|en-gb-x-rjs|en-in-x-ena|en-in-x-enc|en-au-x-afa|en-au-x-afc/i;

const MALE_VOICE_PATTERN =
  /\bmale\b|\bman\b|\bboy\b|david|daniel|alex|george|arthur|rishi|james|ryan|mark|oliver|liam|thomas|guy|christopher|eric|roger|steffan|prabhat|mitchell|connor|charon|fenrir|puck|en-us-x-tpd|en-us-x-iom|en-us-x-iol|en-gb-x-gbb|en-gb-x-gbd|en-in-x-end|en-in-x-ene|en-au-x-afb|en-au-x-afd/i;

export function classifyVoiceGender(voice: Pick<SpeechSynthesisVoice, 'name' | 'voiceURI'>): 'female' | 'male' | 'unknown' {
  const sig = `${voice.name || ''} ${voice.voiceURI || ''}`;
  if (FEMALE_VOICE_PATTERN.test(sig)) return 'female';
  if (MALE_VOICE_PATTERN.test(sig)) return 'male';
  return 'unknown';
}

/**
 * Pure deterministic OS voice selector (shared with automated verification tests).
 * - Filters offline voices first when `preferOffline` is true (if available).
 * - Matches language (`sw` or `en`) gracefully without failing if Swahili OS pack is absent.
 * - Strictly separates female/male voices whenever OS voices carry gender hints, and spreads
 *   `profile.voiceSlot` cleanly across distinct voices instead of colliding everyone on index 0.
 * - Never pretends differentiation when the OS exposes <= 1 matching voice.
 */
export function selectVoiceFromList(
  voices: readonly SpeechSynthesisVoice[],
  profile: VoiceCharacterProfile,
  preferOffline: boolean
): SelectedOsVoiceInfo {
  if (!voices || voices.length === 0) {
    return {
      voice: null,
      voiceName: null,
      voiceLang: null,
      localService: false,
      poolCount: 0,
      sharedFallbackVoice: true,
      fallbackReason: 'Device OS/WebView exposed zero SpeechSynthesis voices.',
    };
  }

  const offlinePool = preferOffline ? voices.filter((v) => v.localService) : [...voices];
  const basePool = offlinePool.length > 0 ? offlinePool : [...voices];

  const langPrefix = (profile.langHint || 'en-KE').split('-')[0].toLowerCase();
  const exactRegion = (profile.langHint || 'en-KE').toLowerCase();

  let langPool = basePool.filter((v) => (v.lang || '').toLowerCase().startsWith(langPrefix));
  let langFallbackNote: string | null = null;

  if (langPool.length === 0) {
    // Fallback gracefully to English if Swahili pack is missing, or any voice
    const englishPool = basePool.filter((v) => (v.lang || '').toLowerCase().startsWith('en'));
    if (englishPool.length > 0) {
      langPool = englishPool;
      if (langPrefix === 'sw') {
        langFallbackNote = `No '${profile.langHint}' OS voice installed; using English OS voice.`;
      }
    } else {
      langPool = basePool;
    }
  }

  // Prefer matching gender; avoid opposite-gender voices when unknown or matching voices exist
  let genderPool: SpeechSynthesisVoice[];
  let genderNote: string | null = null;
  if (profile.gender === 'female' || profile.gender === 'male') {
    const exactGender = langPool.filter((v) => classifyVoiceGender(v) === profile.gender);
    if (exactGender.length > 0) {
      genderPool = exactGender;
    } else {
      const neutralOrUnknown = langPool.filter((v) => classifyVoiceGender(v) === 'unknown');
      if (neutralOrUnknown.length > 0) {
        genderPool = neutralOrUnknown;
        genderNote = `No gender-tagged ${profile.gender} OS voice; using untagged voice with pitch/rate tuning.`;
      } else {
        genderPool = langPool;
        genderNote = `OS only provides non-${profile.gender} voices in ${langPrefix}; tuned pitch/rate as fallback.`;
      }
    }
  } else {
    genderPool = langPool;
  }

  // Deterministic ordering putting exact regional locale first (e.g. en-KE / sw-KE / en-GB), then stable alpha
  const sorted = [...genderPool].sort((a, b) => {
    const aExact = (a.lang || '').toLowerCase() === exactRegion ? 0 : 1;
    const bExact = (b.lang || '').toLowerCase() === exactRegion ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    const nameCmp = (a.name || '').localeCompare(b.name || '');
    if (nameCmp !== 0) return nameCmp;
    return (a.lang || '').localeCompare(b.lang || '');
  });

  const chosen = sorted[profile.voiceSlot % sorted.length] || sorted[0];
  const shared = sorted.length <= 1;
  const reasons = [
    langFallbackNote,
    genderNote,
    shared
      ? `Device OS exposes only ${sorted.length} compatible ${profile.gender} voice (${chosen.name}); character identity relies on rate (${profile.rate.toFixed(2)}) and pitch (${profile.pitch.toFixed(2)}).`
      : null,
  ].filter(Boolean);

  return {
    voice: chosen,
    voiceName: chosen.name,
    voiceLang: chosen.lang || profile.langHint,
    localService: Boolean(chosen.localService),
    poolCount: sorted.length,
    sharedFallbackVoice: shared,
    fallbackReason: reasons.length > 0 ? reasons.join(' ') : null,
  };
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
      voiceNames: this.voices.slice(0, 12).map((v) => v.name),
    };
  }

  resolveVoiceForProfile(profile: VoiceCharacterProfile, preferOffline: boolean): SelectedOsVoiceInfo {
    this.getInventory();
    return selectVoiceFromList(this.voices, profile, preferOffline);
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
  ): Promise<{ started: boolean; voiceLabel: string; selection: SelectedOsVoiceInfo; error?: string }> {
    return new Promise((resolve) => {
      const selection = this.resolveVoiceForProfile(profile, preferOffline);

      if (!this.isSupported()) {
        const msg = 'Browser/Android WebSpeech API is not supported in this runtime.';
        callbacks?.onError?.(msg);
        resolve({ started: false, voiceLabel: 'unavailable', selection, error: msg });
        return;
      }

      if (volume <= 0.01) {
        const msg = 'Voice volume is muted.';
        callbacks?.onError?.(msg);
        resolve({ started: false, voiceLabel: 'muted', selection, error: msg });
        return;
      }

      this.stop();
      const seq = this.activeSeq;

      try {
        const utt = new SpeechSynthesisUtterance(text);
        if (selection.voice) {
          utt.voice = selection.voice;
          utt.lang = selection.voice.lang || profile.langHint;
        } else {
          utt.lang = profile.langHint;
        }
        utt.pitch = profile.pitch;
        utt.rate = profile.rate;
        utt.volume = Math.max(0, Math.min(1, volume));
        this.activeUtterance = utt;

        const chosenLabel = selection.voice
          ? `${selection.voice.name} (${selection.voice.localService ? 'offline' : 'os'})`
          : 'OS Default Voice';

        let settledStart = false;
        const wordCount = Math.max(2, text.trim().split(/\s+/).length);
        const maxDurationMs = Math.min(25000, Math.max(4000, wordCount * 700 + 2500));

        // Watchdog in case Android WebView fails to fire onstart/onerror
        this.startWatchdogTimer = window.setTimeout(() => {
          if (seq !== this.activeSeq || settledStart) return;
          if (window.speechSynthesis.speaking) {
            settledStart = true;
            callbacks?.onStart?.();
            resolve({
              started: true,
              voiceLabel: chosenLabel,
              selection,
            });
            return;
          }
          this.stop();
          const msg =
            this.voices.length === 0
              ? 'No OS/Android speech voices installed or engine blocked autoplay.'
              : 'Device speech engine did not start within 1.4s.';
          callbacks?.onError?.(msg);
          resolve({ started: false, voiceLabel: 'none', selection, error: msg });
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
              voiceLabel: chosenLabel,
              selection,
            });
          }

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
              voiceLabel: chosenLabel,
              selection,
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
          if (errCode === 'interrupted' || errCode === 'canceled') {
            if (!settledStart) {
              settledStart = true;
              resolve({ started: false, voiceLabel: 'canceled', selection });
            }
            return;
          }
          const msg = `Device speech synthesis error (${errCode}).`;
          callbacks?.onError?.(msg);
          if (!settledStart) {
            settledStart = true;
            resolve({ started: false, voiceLabel: 'error', selection, error: msg });
          } else {
            callbacks?.onEnd?.();
          }
        };

        window.speechSynthesis.speak(utt);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'SpeechSynthesis threw unexpectedly.';
        callbacks?.onError?.(msg);
        resolve({ started: false, voiceLabel: 'error', selection, error: msg });
      }
    });
  }
}

export const BrowserSpeechProvider = new BrowserSpeechProviderImpl();

