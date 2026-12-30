import type { DistrictId, GameSettings, InteriorCategory, RegionId, RegionalWeatherId, TimePeriod, VehicleType, WeatherMode } from '../types';
import type { CrowdSoundProfile } from '../npc/CrowdPopulationSystem';
import type { RegionalInteriorAmbience } from '../world/regions/RegionalInteriorManager';

export type MusicMood = 'none' | 'warm' | 'tension' | 'mystery' | 'triumph' | 'coastal';
export type StingKind = 'intro' | 'chapter' | 'twist' | 'decision' | 'ending' | 'discovery';

const MOOD_SCALES: Record<Exclude<MusicMood, 'none'>, { notes: number[]; root: number; stepMs: number }> = {
  // Warm East African major pentatonic (kalimba-like)
  warm: { notes: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25], root: 130.81, stepMs: 560 },
  // Tense low minor pulse
  tension: { notes: [196.0, 220.0, 233.08, 293.66, 311.13], root: 98.0, stepMs: 420 },
  // Mysterious coastal minor pentatonic
  mystery: { notes: [220.0, 261.63, 293.66, 329.63, 392.0], root: 110.0, stepMs: 680 },
  // Triumphant sunrise harmonic lift
  triumph: { notes: [293.66, 369.99, 440.0, 493.88, 587.33, 739.99], root: 146.83, stepMs: 480 },
  // Relaxed Pwani Swahili sea breeze mode
  coastal: { notes: [246.94, 293.66, 329.63, 369.99, 440.0, 493.88], root: 123.47, stepMs: 640 },
};

const SHIFT_SPEEDS_SEDAN = [5.5, 10.5, 15.8, 21.5] as const;
const SHIFT_SPEEDS_MOTO = [5.0, 9.8, 15.0, 20.5] as const;
const SHIFT_SPEEDS_MINIBUS = [5.2, 10.2, 15.5] as const;
const SHIFT_SPEEDS_COACH = [5.8, 11.2, 16.8, 22.0] as const;
const SHIFT_SPEEDS_SUV = [5.6, 10.8, 16.2, 22.0] as const;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private musicGain: GainNode | null = null;
  private padOsc: OscillatorNode | null = null;
  private padGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private ambientNode: AudioBufferSourceNode | null = null;
  private surfLfo: OscillatorNode | null = null;
  private surfLfoDepth: GainNode | null = null;
  // Weather & wet-asphalt tire spray audio layers
  private rainSrc: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private tireSpraySrc: AudioBufferSourceNode | null = null;
  private tireSprayFilter: BiquadFilterNode | null = null;
  private tireSprayGain: GainNode | null = null;
  private isRaining = false;
  private crowdNode: AudioBufferSourceNode | null = null;
  private crowdLowFilter: BiquadFilterNode | null = null;
  private crowdMidFilter: BiquadFilterNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdLfo: OscillatorNode | null = null;
  private crowdLfoGain: GainNode | null = null;
  private crowdAccentTimer: number | null = null;
  private crowdProfile: CrowdSoundProfile = 'cbd';
  private crowdIntensity = 0;
  private crowdPeriod: TimePeriod = 'Morning';
  private crowdIndoors = false;
  private crowdDucked = false;
  private hornOsc: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  // Milestone 10: Metro-Rail & Aviation procedural audio
  private trainMotorOsc: OscillatorNode | null = null;
  private trainGain: GainNode | null = null;
  private trainRailLfo: OscillatorNode | null = null;
  private trainRailGain: GainNode | null = null;
  private avNoiseSrc: AudioBufferSourceNode | null = null;
  private avFilter: BiquadFilterNode | null = null;
  private avGain: GainNode | null = null;
  private avRotorLfo: OscillatorNode | null = null;
  private avRotorDepth: GainNode | null = null;
  private avTurbineOsc: OscillatorNode | null = null;
  private avTurbineGain: GainNode | null = null;
  private unlocked = false;

  private masterVol = 0.75;
  private sfxVol = 0.8;
  private ambientVol = 0.45;
  private voiceDucked = false;
  private currentMood: MusicMood = 'none';
  private moodTimer: number | null = null;
  private moodStep = 0;
  private nganyaMusicActive = false;
  private nganyaBeatTimer: number | null = null;
  private nganyaBeatStep = 0;

  setVoiceDucking(active: boolean): void {
    if (this.voiceDucked === active) return;
    this.voiceDucked = active;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const tc = active ? 0.1 : 0.28;
    const musicScale = active ? 0.22 : 1.0;
    const ambientScale = active ? 0.35 : 1.0;
    const crowdScale = active ? 0.28 : 1.0;
    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(this.ambientVol * 0.24 * musicScale, now, tc);
    }
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(this.ambientVol * 0.14 * ambientScale, now, tc);
    }
    if (this.crowdGain) {
      const indoorScale = this.crowdIndoors ? 0.28 : 1.0;
      const baseCrowd = this.ambientVol * 0.18 * Math.max(0, Math.min(1, this.crowdIntensity)) * indoorScale;
      const effectiveCrowdScale = this.crowdDucked ? Math.min(0.22, crowdScale) : crowdScale;
      this.crowdGain.gain.setTargetAtTime(baseCrowd * effectiveCrowdScale, now, tc);
    }
    if (this.rainGain && this.isRaining) {
      const rainBase = this.ambientVol * (this.crowdIndoors ? 0.055 : 0.145);
      this.rainGain.gain.setTargetAtTime(rainBase * (active ? 0.4 : 1.0), now, tc);
    }
  }

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVol;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVol;
      this.sfxGain.connect(this.masterGain);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.ambientVol * 0.14;
      this.ambientGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.ambientVol * 0.24;
      this.musicGain.connect(this.masterGain);

      // Soft filtered brown-noise Nairobi city breeze & ocean surf bed
      const bufSize = this.ctx.sampleRate * 3;
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufSize; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        data[i] = last * 2.5;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 320;
      noise.connect(lp);
      lp.connect(this.ambientGain);
      noise.start();
      this.ambientNode = noise;
      this.ambientFilter = lp;

      // Rhythmic ocean surf swell LFO (activated in Pwani Coastal district)
      this.surfLfoDepth = this.ctx.createGain();
      this.surfLfoDepth.gain.value = 0;
      this.surfLfo = this.ctx.createOscillator();
      this.surfLfo.type = 'sine';
      this.surfLfo.frequency.value = 0.14;
      this.surfLfo.connect(this.surfLfoDepth);
      this.surfLfoDepth.connect(lp.frequency);
      this.surfLfo.start();

      // Dual-formant procedural crowd murmur layer (reacts to busy Mji Mkuu hubs & time of day)
      const pinkSize = this.ctx.sampleRate * 4;
      const pinkBuf = this.ctx.createBuffer(1, pinkSize, this.ctx.sampleRate);
      const pData = pinkBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < pinkSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        pData[i] = (b0 + b1 + b2 + white * 0.018) * 1.4;
      }
      const crowdSrc = this.ctx.createBufferSource();
      crowdSrc.buffer = pinkBuf;
      crowdSrc.loop = true;

      const lowFormant = this.ctx.createBiquadFilter();
      lowFormant.type = 'bandpass';
      lowFormant.frequency.value = 380;
      lowFormant.Q.value = 1.1;

      const midFormant = this.ctx.createBiquadFilter();
      midFormant.type = 'bandpass';
      midFormant.frequency.value = 1080;
      midFormant.Q.value = 1.6;

      const midMix = this.ctx.createGain();
      midMix.gain.value = 0.48;

      this.crowdGain = this.ctx.createGain();
      this.crowdGain.gain.value = 0;

      // Slow organic crowd-cadence swell LFO
      this.crowdLfo = this.ctx.createOscillator();
      this.crowdLfo.type = 'sine';
      this.crowdLfo.frequency.value = 0.24;
      this.crowdLfoGain = this.ctx.createGain();
      this.crowdLfoGain.gain.value = 95;
      this.crowdLfo.connect(this.crowdLfoGain);
      this.crowdLfoGain.connect(midFormant.frequency);
      this.crowdLfo.start();

      crowdSrc.connect(lowFormant);
      crowdSrc.connect(midFormant);
      lowFormant.connect(this.crowdGain);
      midFormant.connect(midMix);
      midMix.connect(this.crowdGain);
      this.crowdGain.connect(this.masterGain);
      crowdSrc.start();

      this.crowdNode = crowdSrc;
      this.crowdLowFilter = lowFormant;
      this.crowdMidFilter = midFormant;

      // Subtle periodic venue accents (park birds, terminal chimes, stadium swells)
      this.crowdAccentTimer = window.setInterval(() => {
        this.triggerCrowdAccent();
      }, 3600);

      // Subtle low warm cinematic pad (active during cutscenes/score)
      this.padGain = this.ctx.createGain();
      this.padGain.gain.value = 0;
      const padFilter = this.ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 260;
      this.padOsc = this.ctx.createOscillator();
      this.padOsc.type = 'sine';
      this.padOsc.frequency.value = 130.81;
      this.padOsc.connect(padFilter);
      padFilter.connect(this.padGain);
      this.padGain.connect(this.musicGain);
      this.padOsc.start();

      // Persistent vehicle engine synth (muted when on foot)
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const engFilter = this.ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 280;
      engFilter.Q.value = 1.1;
      this.engineFilter = engFilter;
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 56;
      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 28;
      this.engineOsc.connect(engFilter);
      this.engineSubOsc.connect(engFilter);
      engFilter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);
      this.engineOsc.start();
      this.engineSubOsc.start();

      // Dynamic rainfall patter & wet-asphalt tire water-spray hiss (reuses pinkBuf)
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      this.rainFilter = this.ctx.createBiquadFilter();
      this.rainFilter.type = 'bandpass';
      this.rainFilter.frequency.value = 1650;
      this.rainFilter.Q.value = 0.55;
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = pinkBuf;
      rainSrc.loop = true;
      rainSrc.connect(this.rainFilter);
      this.rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      rainSrc.start();
      this.rainSrc = rainSrc;

      this.tireSprayGain = this.ctx.createGain();
      this.tireSprayGain.gain.value = 0;
      this.tireSprayFilter = this.ctx.createBiquadFilter();
      this.tireSprayFilter.type = 'bandpass';
      this.tireSprayFilter.frequency.value = 2400;
      this.tireSprayFilter.Q.value = 0.72;
      const spraySrc = this.ctx.createBufferSource();
      spraySrc.buffer = pinkBuf;
      spraySrc.loop = true;
      spraySrc.connect(this.tireSprayFilter);
      this.tireSprayFilter.connect(this.tireSprayGain);
      this.tireSprayGain.connect(this.sfxGain);
      spraySrc.start();
      this.tireSpraySrc = spraySrc;

      // Persistent horn oscillator (muted unless holding H / Horn button)
      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.value = 0;
      this.hornOsc = this.ctx.createOscillator();
      this.hornOsc.type = 'sawtooth';
      this.hornOsc.frequency.value = 415;
      const hFilter = this.ctx.createBiquadFilter();
      hFilter.type = 'bandpass';
      hFilter.frequency.value = 700;
      hFilter.Q.value = 1.4;
      this.hornOsc.connect(hFilter);
      hFilter.connect(this.hornGain);
      this.hornGain.connect(this.sfxGain);
      this.hornOsc.start();

      // Persistent Metro-Rail traction motor hum & rhythmic rail click-clack
      this.trainGain = this.ctx.createGain();
      this.trainGain.gain.value = 0;
      const trainFilter = this.ctx.createBiquadFilter();
      trainFilter.type = 'lowpass';
      trainFilter.frequency.value = 340;
      this.trainMotorOsc = this.ctx.createOscillator();
      this.trainMotorOsc.type = 'triangle';
      this.trainMotorOsc.frequency.value = 68;
      this.trainRailGain = this.ctx.createGain();
      this.trainRailGain.gain.value = 0.015;
      this.trainRailLfo = this.ctx.createOscillator();
      this.trainRailLfo.type = 'sine';
      this.trainRailLfo.frequency.value = 2.4;
      this.trainRailLfo.connect(this.trainRailGain);
      this.trainRailGain.connect(this.trainGain.gain);
      this.trainMotorOsc.connect(trainFilter);
      trainFilter.connect(this.trainGain);
      this.trainGain.connect(this.sfxGain);
      this.trainMotorOsc.start();
      this.trainRailLfo.start();

      // Persistent Aviation audio (helicopter rotor blade-slap / jet rush / turboprop hum)
      this.avGain = this.ctx.createGain();
      this.avGain.gain.value = 0;
      this.avFilter = this.ctx.createBiquadFilter();
      this.avFilter.type = 'bandpass';
      this.avFilter.frequency.value = 220;
      this.avFilter.Q.value = 0.9;
      const avSrc = this.ctx.createBufferSource();
      avSrc.buffer = pinkBuf;
      avSrc.loop = true;
      avSrc.connect(this.avFilter);
      this.avFilter.connect(this.avGain);
      this.avGain.connect(this.sfxGain);
      avSrc.start();
      this.avNoiseSrc = avSrc;

      this.avRotorDepth = this.ctx.createGain();
      this.avRotorDepth.gain.value = 0;
      this.avRotorLfo = this.ctx.createOscillator();
      this.avRotorLfo.type = 'sine';
      this.avRotorLfo.frequency.value = 8;
      this.avRotorLfo.connect(this.avRotorDepth);
      this.avRotorDepth.connect(this.avGain.gain);
      this.avRotorLfo.start();

      this.avTurbineGain = this.ctx.createGain();
      this.avTurbineGain.gain.value = 0;
      this.avTurbineOsc = this.ctx.createOscillator();
      this.avTurbineOsc.type = 'sine';
      this.avTurbineOsc.frequency.value = 180;
      this.avTurbineOsc.connect(this.avTurbineGain);
      this.avTurbineGain.connect(this.sfxGain);
      this.avTurbineOsc.start();

      this.unlocked = true;
      if (this.currentMood !== 'none') {
        const pending = this.currentMood;
        this.currentMood = 'none';
        this.setMusicMood(pending);
      }
    } catch {
      // Audio unavailable in restricted sandbox
    }
  }

  getContext(): AudioContext | null {
    return this.ctx;
  }

  setBackgrounded(hidden: boolean): void {
    if (!this.ctx || !this.unlocked) return;
    if (hidden) {
      const now = this.ctx.currentTime;
      this.engineGain?.gain.setTargetAtTime(0, now, 0.02);
      this.hornGain?.gain.setTargetAtTime(0, now, 0.01);
      this.padGain?.gain.setTargetAtTime(0, now, 0.05);
      this.crowdGain?.gain.setTargetAtTime(0, now, 0.04);
      this.trainGain?.gain.setTargetAtTime(0, now, 0.03);
      this.avGain?.gain.setTargetAtTime(0, now, 0.03);
      this.avTurbineGain?.gain.setTargetAtTime(0, now, 0.03);
      this.rainGain?.gain.setTargetAtTime(0, now, 0.04);
      this.tireSprayGain?.gain.setTargetAtTime(0, now, 0.03);
      if (this.nganyaBeatTimer !== null) {
        window.clearInterval(this.nganyaBeatTimer);
        this.nganyaBeatTimer = null;
      }
      if (this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
      if (this.currentMood !== 'none' && this.padGain) {
        this.padGain.gain.setTargetAtTime(0.18, this.ctx.currentTime, 0.4);
      }
      if (this.nganyaMusicActive) {
        const active = this.nganyaMusicActive;
        this.nganyaMusicActive = false;
        this.setNganyaMusic(active);
      }
    }
  }

  applySettings(settings: GameSettings): void {
    this.masterVol = settings.masterVolume;
    this.sfxVol = settings.sfxVolume;
    this.ambientVol = settings.ambientVolume;
    const musicDuck = this.voiceDucked ? 0.22 : 1.0;
    const ambDuck = this.voiceDucked ? 0.35 : 1.0;
    if (this.masterGain) this.masterGain.gain.value = this.masterVol;
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxVol;
    if (this.ambientGain) this.ambientGain.gain.value = this.ambientVol * 0.14 * ambDuck;
    if (this.musicGain) this.musicGain.gain.value = this.ambientVol * 0.24 * musicDuck;
  }

  setDistrictAmbience(districtId: DistrictId): void {
    if (!this.ctx || !this.ambientFilter || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    if (districtId === 'coastal') {
      // Airier surf wash with rhythmic Indian Ocean wave swell
      this.ambientFilter.frequency.setTargetAtTime(510, now, 0.8);
      this.ambientGain.gain.setTargetAtTime(this.ambientVol * 0.2, now, 0.8);
      this.surfLfoDepth?.gain.setTargetAtTime(145, now, 1.0);
    } else if (districtId === 'industrial' || districtId === 'eastlands') {
      this.ambientFilter.frequency.setTargetAtTime(districtId === 'eastlands' ? 275 : 240, now, 0.8);
      this.ambientGain.gain.setTargetAtTime(this.ambientVol * 0.16, now, 0.8);
      this.surfLfoDepth?.gain.setTargetAtTime(0, now, 0.8);
    } else if (districtId === 'suburban' || districtId === 'university_north') {
      this.ambientFilter.frequency.setTargetAtTime(285, now, 0.8);
      this.ambientGain.gain.setTargetAtTime(this.ambientVol * 0.105, now, 0.8);
      this.surfLfoDepth?.gain.setTargetAtTime(0, now, 0.8);
    } else if (districtId === 'westlands' || districtId === 'upper_hill') {
      this.ambientFilter.frequency.setTargetAtTime(districtId === 'westlands' ? 380 : 340, now, 0.8);
      this.ambientGain.gain.setTargetAtTime(this.ambientVol * (districtId === 'westlands' ? 0.155 : 0.13), now, 0.8);
      this.surfLfoDepth?.gain.setTargetAtTime(0, now, 0.8);
    } else {
      this.ambientFilter.frequency.setTargetAtTime(320, now, 0.8);
      this.ambientGain.gain.setTargetAtTime(this.ambientVol * 0.14, now, 0.8);
      this.surfLfoDepth?.gain.setTargetAtTime(0, now, 0.8);
    }
  }

  setRegionalAmbience(regionId: RegionId, weather: RegionalWeatherId): void {
    if (!this.ctx || !this.ambientFilter || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const duckScale = this.voiceDucked ? 0.35 : 1.0;
    let hz = 320;
    let gain = 0.14;
    let surfDepth = 0;

    switch (regionId) {
      case 'bandari':
        hz = weather === 'monsoon' ? 680 : 520;
        gain = weather === 'monsoon' ? 0.24 : 0.19;
        surfDepth = weather === 'monsoon' ? 190 : 150;
        break;
      case 'ziwa_kubwa':
        hz = weather === 'rain' ? 560 : 410;
        gain = weather === 'rain' ? 0.21 : 0.15;
        surfDepth = 85;
        break;
      case 'mount_nyota':
        hz = weather === 'blizzard' ? 760 : 470;
        gain = weather === 'blizzard' ? 0.25 : 0.16;
        surfDepth = weather === 'blizzard' ? 120 : 45;
        break;
      case 'great_rift':
        hz = weather === 'sandstorm' ? 640 : 380;
        gain = weather === 'sandstorm' ? 0.23 : 0.13;
        surfDepth = weather === 'sandstorm' ? 95 : 25;
        break;
      case 'nyika':
        hz = weather === 'thunderstorm' ? 590 : 350;
        gain = weather === 'thunderstorm' ? 0.22 : 0.13;
        surfDepth = 20;
        break;
      case 'nakuru':
        hz = weather === 'fog' ? 250 : 300;
        gain = 0.115;
        surfDepth = 30;
        break;
      case 'northern_frontier':
        hz = 195;
        gain = 0.175;
        surfDepth = 18;
        break;
      default:
        hz = 320;
        gain = 0.14;
        surfDepth = 0;
        break;
    }

    this.ambientFilter.frequency.setTargetAtTime(hz, now, 0.85);
    this.ambientGain.gain.setTargetAtTime(this.ambientVol * gain * duckScale, now, 0.85);
    this.surfLfoDepth?.gain.setTargetAtTime(surfDepth, now, 0.9);
  }

  /**
   * Modulates dynamic rainfall patter (muffled indoors) and wet-asphalt tire spray hiss.
   */
  updateWeatherAudio(
    weather: WeatherMode,
    wetness: number,
    isIndoors: boolean,
    vehicleSpeedAbs: number,
    isDucked = false
  ): void {
    this.isRaining = weather === 'rain';
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const duckScale = isDucked ? 0.35 : 1.0;

    if (this.rainGain && this.rainFilter) {
      const targetRain = this.isRaining
        ? this.ambientVol * (isIndoors ? 0.055 : 0.145) * duckScale
        : 0;
      const targetHz = isIndoors ? 520 : 1680;
      this.rainGain.gain.setTargetAtTime(targetRain, now, 0.55);
      this.rainFilter.frequency.setTargetAtTime(targetHz, now, 0.45);
    }

    if (this.tireSprayGain && this.tireSprayFilter) {
      const wet = Math.max(0, Math.min(1, wetness));
      const spd = Math.max(0, vehicleSpeedAbs);
      const sprayOn = !isIndoors && wet > 0.12 && spd > 3.5;
      const spdNorm = Math.min(1, Math.max(0, (spd - 3.5) / 18));
      const targetSpray = sprayOn ? wet * spdNorm * 0.075 * duckScale : 0;
      this.tireSprayGain.gain.setTargetAtTime(targetSpray, now, 0.12);
      this.tireSprayFilter.frequency.setTargetAtTime(1900 + spdNorm * 1350, now, 0.14);
    }
  }

  /**
   * Modulates the procedural crowd murmur & venue soundscape based on the player's
   * proximity to the 12 busy public spaces in Mji Mkuu, local NPC density, and time of day.
   */
  updateCrowdAmbience(
    profile: CrowdSoundProfile,
    intensity: number,
    period: TimePeriod,
    isIndoors: boolean,
    isDucked: boolean
  ): void {
    this.crowdProfile = profile;
    this.crowdIntensity = intensity;
    this.crowdPeriod = period;
    this.crowdIndoors = isIndoors;
    this.crowdDucked = isDucked;

    if (!this.ctx || !this.unlocked || !this.crowdGain || !this.crowdLowFilter || !this.crowdMidFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    const baseGain = this.ambientVol * 0.18 * Math.max(0, Math.min(1, intensity));
    const indoorScale = isIndoors ? 0.28 : 1.0;
    const duckScale = isDucked ? 0.22 : 1.0;

    let lowHz = 360;
    let midHz = 1040;
    let profileGain = 0.85;
    let lfoHz = 0.24;

    switch (profile) {
      case 'market':
        lowHz = 430;
        midHz = 1320;
        profileGain = 1.25;
        lfoHz = 0.42;
        break;
      case 'stadium':
        lowHz = 310;
        midHz = 880;
        profileGain = period === 'Afternoon' || period === 'Evening' ? 1.38 : 0.65;
        lfoHz = 0.18;
        break;
      case 'terminal':
      case 'rail':
        lowHz = 320;
        midHz = 1120;
        profileGain = 1.05;
        lfoHz = 0.3;
        break;
      case 'airport':
        lowHz = 280;
        midHz = 960;
        profileGain = 0.9;
        lfoHz = 0.16;
        break;
      case 'mall':
      case 'restaurant':
        lowHz = 410;
        midHz = 1220;
        profileGain = 0.96;
        lfoHz = 0.34;
        break;
      case 'university':
        lowHz = 400;
        midHz = 1180;
        profileGain = period === 'Night' ? 0.25 : 0.88;
        lfoHz = 0.28;
        break;
      case 'beach':
        lowHz = 480;
        midHz = 1480;
        profileGain = 0.78;
        lfoHz = 0.14;
        break;
      case 'park':
        lowHz = 340;
        midHz = 940;
        profileGain = 0.42;
        lfoHz = 0.15;
        break;
      case 'civic':
        lowHz = 350;
        midHz = 980;
        profileGain = period === 'Night' ? 0.3 : 0.72;
        lfoHz = 0.2;
        break;
      default:
        lowHz = 370;
        midHz = 1080;
        profileGain = 0.92;
        lfoHz = 0.26;
    }

    this.crowdLowFilter.frequency.setTargetAtTime(lowHz, now, 0.75);
    this.crowdMidFilter.frequency.setTargetAtTime(midHz, now, 0.75);
    this.crowdLfo?.frequency.setTargetAtTime(lfoHz, now, 0.9);
    this.crowdGain.gain.setTargetAtTime(baseGain * profileGain * indoorScale * duckScale, now, 0.6);
  }

  /**
   * Category-aware procedural interior acoustics & gentle room murmur when inside any enterable building.
   */
  setInteriorAmbience(category: InteriorCategory | null): void {
    if (!category) {
      this.crowdIndoors = false;
      this.updateCrowdAmbience(
        this.crowdProfile,
        this.crowdIntensity,
        this.crowdPeriod,
        false,
        this.crowdDucked
      );
      return;
    }

    let profile: CrowdSoundProfile = 'civic';
    let intensity = 0.25;
    switch (category) {
      case 'cafe':
      case 'restaurant':
        profile = 'restaurant';
        intensity = 0.55;
        break;
      case 'mall':
      case 'shop':
        profile = 'mall';
        intensity = 0.5;
        break;
      case 'entertainment':
        profile = 'market';
        intensity = 0.68;
        break;
      case 'transit':
        profile = 'terminal';
        intensity = 0.58;
        break;
      case 'hotel':
      case 'office':
      case 'bank':
      case 'government':
      case 'police':
        profile = 'civic';
        intensity = 0.34;
        break;
      case 'hospital':
      case 'education':
      case 'museum':
        profile = 'university';
        intensity = 0.28;
        break;
      case 'house':
      case 'apartment':
      default:
        profile = 'park';
        intensity = 0.14;
        break;
    }

    this.updateCrowdAmbience(profile, intensity, this.crowdPeriod, true, this.crowdDucked);
  }

  /**
   * Procedural room tone for the 19 enterable 3D Story Bible regional interiors.
   * Reuses the existing ambient filter and crowd murmur nodes with zero new allocations.
   */
  setRegionalInteriorAmbience(ambience: RegionalInteriorAmbience | null): void {
    if (!ambience) {
      this.crowdIndoors = false;
      this.updateCrowdAmbience(
        this.crowdProfile,
        this.crowdIntensity,
        this.crowdPeriod,
        false,
        this.crowdDucked
      );
      return;
    }

    let profile: CrowdSoundProfile = 'civic';
    let intensity = 0.18;
    let hz = 240;
    let ambGain = 0.085;
    let surfDepth = 0;

    switch (ambience) {
      case 'tunnel':
      case 'cavern':
        profile = 'park';
        intensity = 0.12;
        hz = 175;
        ambGain = 0.11;
        surfDepth = 18;
        break;
      case 'crystal_shrine':
        profile = 'park';
        intensity = 0.1;
        hz = 290;
        ambGain = 0.125;
        surfDepth = 26;
        break;
      case 'coastal_fort':
        profile = 'beach';
        intensity = 0.24;
        hz = 310;
        ambGain = 0.11;
        surfDepth = 55;
        break;
      case 'lab':
      case 'garage':
        profile = 'civic';
        intensity = 0.26;
        hz = 230;
        ambGain = 0.095;
        break;
      case 'hotel':
      case 'safehouse':
        profile = 'restaurant';
        intensity = 0.36;
        hz = 260;
        ambGain = 0.08;
        break;
      case 'clinic':
      case 'school':
        profile = 'university';
        intensity = 0.22;
        hz = 250;
        ambGain = 0.075;
        break;
      case 'home':
      default:
        profile = 'park';
        intensity = 0.12;
        hz = 220;
        ambGain = 0.07;
        break;
    }

    if (this.ctx && this.ambientFilter && this.ambientGain) {
      const now = this.ctx.currentTime;
      const duckScale = this.voiceDucked ? 0.35 : 1.0;
      this.ambientFilter.frequency.setTargetAtTime(hz, now, 0.65);
      this.ambientGain.gain.setTargetAtTime(this.ambientVol * ambGain * duckScale, now, 0.65);
      this.surfLfoDepth?.gain.setTargetAtTime(surfDepth, now, 0.75);
    }
    this.updateCrowdAmbience(profile, intensity, this.crowdPeriod, true, this.crowdDucked);
  }

  private triggerCrowdAccent(): void {
    if (
      !this.ctx ||
      !this.unlocked ||
      !this.masterGain ||
      this.ctx.state !== 'running' ||
      this.crowdIndoors ||
      this.crowdDucked ||
      this.ambientVol < 0.05
    ) {
      return;
    }

    const now = this.ctx.currentTime;

    // Occasional distant rolling equatorial thunder during rainfall
    if (this.isRaining && Math.random() < 0.18) {
      const rumbleOsc = this.ctx.createOscillator();
      const rumbleSub = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      const baseHz = 44 + Math.random() * 18;
      rumbleOsc.type = 'sawtooth';
      rumbleOsc.frequency.setValueAtTime(baseHz * 1.4, now);
      rumbleOsc.frequency.exponentialRampToValueAtTime(baseHz * 0.72, now + 2.2);
      rumbleSub.type = 'sine';
      rumbleSub.frequency.setValueAtTime(baseHz, now);
      rumbleSub.frequency.exponentialRampToValueAtTime(baseHz * 0.65, now + 2.4);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(115, now);
      lp.frequency.exponentialRampToValueAtTime(52, now + 2.3);
      const peak = 0.042 * this.ambientVol;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.35);
      g.gain.exponentialRampToValueAtTime(peak * 0.55, now + 1.05);
      g.gain.exponentialRampToValueAtTime(0.0002, now + 2.45);
      rumbleOsc.connect(lp);
      rumbleSub.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      rumbleOsc.start(now);
      rumbleSub.start(now);
      rumbleOsc.stop(now + 2.5);
      rumbleSub.stop(now + 2.5);
      return;
    }

    if (this.crowdIntensity < 0.12) {
      return;
    }
    const volScale = this.ambientVol * this.crowdIntensity;

    if (
      (this.crowdProfile === 'park' || this.crowdProfile === 'university') &&
      (this.crowdPeriod === 'Morning' || this.crowdPeriod === 'Afternoon') &&
      Math.random() < 0.58
    ) {
      // Soft East African highland songbird double-chirp
      const base = 2200 + Math.random() * 650;
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.15;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * (i === 0 ? 1.28 : 0.92), t + 0.085);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.014 * Math.max(0.4, volScale), t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0002, t + 0.095);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.11);
      }
    } else if (
      (this.crowdProfile === 'airport' || this.crowdProfile === 'rail') &&
      Math.random() < 0.28
    ) {
      // Subtle distant terminal two-note departure chime
      const notes = this.crowdProfile === 'airport' ? [523.25, 659.25] : [440, 554.37];
      notes.forEach((f, i) => {
        if (!this.ctx || !this.masterGain) return;
        const t = now + i * 0.22;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.013 * volScale, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0002, t + 0.42);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    } else if (
      this.crowdProfile === 'stadium' &&
      (this.crowdPeriod === 'Afternoon' || this.crowdPeriod === 'Evening') &&
      this.crowdGain &&
      Math.random() < 0.45
    ) {
      // Distant stadium spectator cheer swell
      const cur = this.crowdGain.gain.value;
      this.crowdGain.gain.setTargetAtTime(Math.min(0.18, cur * 1.65), now, 0.28);
      this.crowdGain.gain.setTargetAtTime(cur, now + 1.0, 0.65);
    } else if (
      (this.crowdProfile === 'cbd' || this.crowdProfile === 'terminal') &&
      this.crowdPeriod !== 'Night' &&
      Math.random() < 0.15
    ) {
      // Soft distant Mji Mkuu street traffic horn double-tap
      const base = Math.random() < 0.5 ? 370 : 440;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = 620;
      lp.Q.value = 1.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.0085 * volScale, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0002, now + 0.16);
      g.gain.setValueAtTime(0.0001, now + 0.22);
      g.gain.linearRampToValueAtTime(0.0075 * volScale, now + 0.24);
      g.gain.exponentialRampToValueAtTime(0.0002, now + 0.42);
      lp.connect(g);
      g.connect(this.masterGain);
      for (const ratio of [1, 1.25]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = base * ratio;
        osc.connect(lp);
        osc.start(now);
        osc.stop(now + 0.44);
      }
    }
  }

  /**
   * Plays a gentle procedural Afro-cinematic kalimba/pad underscore during story cutscenes.
   */
  setMusicMood(mood: MusicMood): void {
    if (this.currentMood === mood) return;
    this.currentMood = mood;

    if (this.moodTimer !== null) {
      window.clearInterval(this.moodTimer);
      this.moodTimer = null;
    }

    if (!this.ctx || !this.unlocked || !this.padGain || !this.padOsc || !this.musicGain) return;
    const now = this.ctx.currentTime;

    if (mood === 'none') {
      this.padGain.gain.setTargetAtTime(0, now, 0.45);
      return;
    }

    const cfg = MOOD_SCALES[mood];
    this.padOsc.frequency.setTargetAtTime(cfg.root, now, 0.35);
    this.padGain.gain.setTargetAtTime(0.18, now, 0.55);
    this.moodStep = 0;

    const pattern = [0, 2, 3, 1, 4, 2, 3, 5];
    const playStep = () => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      const idx = pattern[this.moodStep % pattern.length] % cfg.notes.length;
      const freq = cfg.notes[idx];
      this.moodStep++;

      // Soft plucked kalimba-inspired triangle note
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = mood === 'tension' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const peak = this.moodStep % 4 === 1 ? 0.13 : 0.08;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + (cfg.stepMs / 1000) * 1.15);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + (cfg.stepMs / 1000) * 1.25);
    };

    playStep();
    this.moodTimer = window.setInterval(playStep, cfg.stepMs);
  }

  playSting(kind: StingKind): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const map: Record<StingKind, { freqs: number[]; dur: number; gap: number; type: OscillatorType }> = {
      intro: { freqs: [196, 293.66, 392, 587.33], dur: 0.9, gap: 0.14, type: 'triangle' },
      chapter: { freqs: [220, 329.63, 440], dur: 0.75, gap: 0.13, type: 'triangle' },
      twist: { freqs: [146.83, 138.59, 110], dur: 1.0, gap: 0.16, type: 'sawtooth' },
      decision: { freqs: [261.63, 311.13, 392], dur: 0.7, gap: 0.12, type: 'sine' },
      ending: { freqs: [261.63, 329.63, 392, 523.25, 659.25], dur: 1.15, gap: 0.14, type: 'triangle' },
      discovery: { freqs: [523.25, 659.25, 987.77], dur: 0.45, gap: 0.08, type: 'triangle' },
    };
    const cfg = map[kind];
    cfg.freqs.forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * cfg.gap;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = cfg.type;
      osc.frequency.setValueAtTime(f, t);
      lp.type = 'lowpass';
      lp.frequency.value = kind === 'twist' ? 420 : 1400;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(kind === 'twist' ? 0.09 : 0.11, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0008, t + cfg.dur);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + cfg.dur + 0.05);
    });
  }

  updateEngine(active: boolean, speedAbs: number, vehicleType: VehicleType | null, horn: boolean): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.engineSubOsc || !this.hornGain || !this.hornOsc) {
      return;
    }
    const now = this.ctx.currentTime;
    if (active && vehicleType) {
      // Simulated 4/5-speed automatic gear-shift RPM curve per vehicle class
      let baseHz = 54;
      let maxRpmHz = 148;
      let shiftSpeeds: readonly number[] = SHIFT_SPEEDS_SEDAN;
      let filterBase = 230;
      let filterSpan = 340;
      if (vehicleType === 'motorcycle') {
        baseHz = 86;
        maxRpmHz = 265;
        shiftSpeeds = SHIFT_SPEEDS_MOTO;
        filterBase = 340;
        filterSpan = 620;
      } else if (vehicleType === 'minibus' || vehicleType === 'matatu') {
        baseHz = 41;
        maxRpmHz = 114;
        shiftSpeeds = SHIFT_SPEEDS_MINIBUS;
        filterBase = 175;
        filterSpan = 235;
      } else if (vehicleType === 'nganya') {
        baseHz = 44;
        maxRpmHz = 128;
        shiftSpeeds = SHIFT_SPEEDS_MINIBUS;
        filterBase = 195;
        filterSpan = 285;
      } else if (vehicleType === 'long_distance_matatu') {
        baseHz = 36;
        maxRpmHz = 102;
        shiftSpeeds = SHIFT_SPEEDS_COACH;
        filterBase = 155;
        filterSpan = 210;
      } else if (vehicleType === 'suv') {
        baseHz = 47;
        maxRpmHz = 132;
        shiftSpeeds = SHIFT_SPEEDS_SUV;
        filterBase = 195;
        filterSpan = 290;
      }

      let gear = 0;
      while (gear < shiftSpeeds.length && speedAbs >= shiftSpeeds[gear]) {
        gear++;
      }
      const prevCut = gear === 0 ? 0 : shiftSpeeds[gear - 1];
      const nextCut = gear < shiftSpeeds.length ? shiftSpeeds[gear] : prevCut + 9.0;
      const inGearFrac = Math.min(1, Math.max(0, (speedAbs - prevCut) / Math.max(1, nextCut - prevCut)));
      // Higher gears drop slightly less at shift point for smooth highway cruise
      const gearFloor = gear === 0 ? 0 : 0.34 + gear * 0.045;
      const rpmNorm = speedAbs < 0.25 ? 0 : Math.min(1.08, gearFloor + inGearFrac * (1 - gearFloor));
      const rpmHz = baseHz + rpmNorm * (maxRpmHz - baseHz);

      this.engineOsc.frequency.setTargetAtTime(rpmHz, now, 0.065);
      this.engineSubOsc.frequency.setTargetAtTime(rpmHz * 0.5, now, 0.065);
      this.engineFilter?.frequency.setTargetAtTime(filterBase + rpmNorm * filterSpan, now, 0.075);
      const vol = 0.052 + rpmNorm * 0.072 + Math.min(0.02, speedAbs * 0.001);
      this.engineGain.gain.setTargetAtTime(vol, now, 0.08);

      const hornHz =
        vehicleType === 'motorcycle'
          ? 620
          : vehicleType === 'long_distance_matatu'
          ? 245
          : vehicleType === 'nganya'
          ? 385
          : vehicleType === 'minibus' || vehicleType === 'matatu'
          ? 315
          : 420;
      this.hornOsc.frequency.setTargetAtTime(hornHz, now, 0.02);
      this.hornGain.gain.setTargetAtTime(horn ? 0.14 : 0, now, 0.025);
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.1);
      this.hornGain.gain.setTargetAtTime(0, now, 0.025);
    }
  }

  playMatatuHorn(vehicleType: VehicleType): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const isNganya = vehicleType === 'nganya';
    const isCoach = vehicleType === 'long_distance_matatu';
    const pulses: Array<{ t: number; d: number; freqs: number[] }> = isNganya
      ? [
          { t: 0, d: 0.11, freqs: [392, 493.88] },
          { t: 0.14, d: 0.11, freqs: [440, 554.37] },
          { t: 0.28, d: 0.22, freqs: [523.25, 659.25] },
        ]
      : isCoach
      ? [{ t: 0, d: 0.44, freqs: [220, 277.18] }]
      : [
          { t: 0, d: 0.14, freqs: [329.63, 415.3] },
          { t: 0.18, d: 0.2, freqs: [329.63, 415.3] },
        ];

    for (const p of pulses) {
      for (const f of p.freqs) {
        const osc = this.ctx.createOscillator();
        const bp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now + p.t);
        bp.type = 'bandpass';
        bp.frequency.value = isCoach ? 480 : 760;
        bp.Q.value = 1.4;
        g.gain.setValueAtTime(0.001, now + p.t);
        g.gain.linearRampToValueAtTime(0.085, now + p.t + 0.02);
        g.gain.setValueAtTime(0.085, now + p.t + p.d - 0.03);
        g.gain.exponentialRampToValueAtTime(0.0008, now + p.t + p.d);
        osc.connect(bp);
        bp.connect(g);
        g.connect(this.sfxGain);
        osc.start(now + p.t);
        osc.stop(now + p.t + p.d + 0.03);
      }
    }
  }

  playDoorSlide(open: boolean): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(open ? 120 : 175, now);
    osc.frequency.exponentialRampToValueAtTime(open ? 225 : 95, now + 0.22);
    lp.type = 'lowpass';
    lp.frequency.value = 640;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);

    // Metallic latch click
    const latch = this.ctx.createOscillator();
    const lg = this.ctx.createGain();
    const latchT = now + (open ? 0.02 : 0.2);
    latch.type = 'square';
    latch.frequency.setValueAtTime(open ? 320 : 210, latchT);
    latch.frequency.exponentialRampToValueAtTime(85, latchT + 0.045);
    lg.gain.setValueAtTime(0.065, latchT);
    lg.gain.exponentialRampToValueAtTime(0.001, latchT + 0.055);
    latch.connect(lg);
    lg.connect(this.sfxGain);
    latch.start(latchT);
    latch.stop(latchT + 0.065);
  }

  setNganyaMusic(active: boolean): void {
    if (this.nganyaMusicActive === active && (!active || this.nganyaBeatTimer !== null)) return;
    this.nganyaMusicActive = active;

    if (this.nganyaBeatTimer !== null) {
      window.clearInterval(this.nganyaBeatTimer);
      this.nganyaBeatTimer = null;
    }

    if (!active || !this.ctx || !this.unlocked || !this.musicGain) return;
    this.nganyaBeatStep = 0;

    // 108 BPM Afrobeat/Gengetone-inspired clean bass + syncopated percussive groove (eighth steps ~276ms)
    const bassNotes = [73.42, 0, 73.42, 87.31, 98.0, 0, 110.0, 87.31]; // D2, F2, G2, A2
    const chordRiff = [293.66, 349.23, 392.0, 440.0, 523.25];
    const playStep = () => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running' || !this.nganyaMusicActive) return;
      const t = this.ctx.currentTime;
      const step = this.nganyaBeatStep % 16;
      this.nganyaBeatStep++;

      // Warm sub-bass kick & groove bassline
      if (step % 4 === 0) {
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(118, t);
        kick.frequency.exponentialRampToValueAtTime(44, t + 0.13);
        kg.gain.setValueAtTime(0.22, t);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        kick.connect(kg);
        kg.connect(this.musicGain);
        kick.start(t);
        kick.stop(t + 0.18);
      }

      const bHz = bassNotes[step % bassNotes.length];
      if (bHz > 0) {
        const bass = this.ctx.createOscillator();
        const bp = this.ctx.createBiquadFilter();
        const bg = this.ctx.createGain();
        bass.type = 'triangle';
        bass.frequency.setValueAtTime(bHz, t);
        bp.type = 'lowpass';
        bp.frequency.value = 340;
        bg.gain.setValueAtTime(0.001, t);
        bg.gain.linearRampToValueAtTime(0.16, t + 0.015);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        bass.connect(bp);
        bp.connect(bg);
        bg.connect(this.musicGain);
        bass.start(t);
        bass.stop(t + 0.24);
      }

      // Syncopated Afrobeat rim/clave & melodic marimba stab
      if (step === 3 || step === 6 || step === 10 || step === 14) {
        const rim = this.ctx.createOscillator();
        const rg = this.ctx.createGain();
        rim.type = 'triangle';
        rim.frequency.setValueAtTime(920, t);
        rim.frequency.exponentialRampToValueAtTime(420, t + 0.04);
        rg.gain.setValueAtTime(0.06, t);
        rg.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        rim.connect(rg);
        rg.connect(this.musicGain);
        rim.start(t);
        rim.stop(t + 0.06);
      }
      if (step % 2 === 1) {
        const note = chordRiff[(step * 3) % chordRiff.length];
        const synth = this.ctx.createOscillator();
        const sg = this.ctx.createGain();
        synth.type = 'sine';
        synth.frequency.setValueAtTime(note, t);
        sg.gain.setValueAtTime(0.001, t);
        sg.gain.linearRampToValueAtTime(0.065, t + 0.01);
        sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.14);
        synth.connect(sg);
        sg.connect(this.musicGain);
        synth.start(t);
        synth.stop(t + 0.16);
      }
    };

    playStep();
    this.nganyaBeatTimer = window.setInterval(playStep, 276);
  }

  updateTrainAudio(active: boolean, speedMs: number): void {
    if (!this.ctx || !this.trainGain || !this.trainMotorOsc || !this.trainRailLfo || !this.trainRailGain) {
      return;
    }
    const now = this.ctx.currentTime;
    if (active) {
      const spd = Math.max(0, speedMs);
      this.trainMotorOsc.frequency.setTargetAtTime(58 + spd * 4.4, now, 0.12);
      this.trainRailLfo.frequency.setTargetAtTime(1.4 + spd * 0.24, now, 0.15);
      const baseVol = spd < 0.4 ? 0.018 : 0.035 + Math.min(0.065, spd * 0.0028);
      this.trainGain.gain.setTargetAtTime(baseVol, now, 0.12);
      this.trainRailGain.gain.setTargetAtTime(spd > 1 ? Math.min(0.024, spd * 0.0011) : 0, now, 0.12);
    } else {
      this.trainGain.gain.setTargetAtTime(0, now, 0.14);
      this.trainRailGain.gain.setTargetAtTime(0, now, 0.12);
    }
  }

  playTrainHorn(): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // Warm dual-tone East African passenger rail chime horn (D4 + F#4)
    for (const freq of [293.66, 369.99]) {
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      lp.type = 'lowpass';
      lp.frequency.value = 680;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.06);
      g.gain.setValueAtTime(0.085, now + 0.42);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.78);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.82);
    }
  }

  updateAviationAudio(
    kind: 'helicopter' | 'jet' | 'turboprop' | 'none',
    active: boolean,
    rpm: number,
    throttle: number,
    speedMs: number
  ): void {
    if (
      !this.ctx ||
      !this.avGain ||
      !this.avFilter ||
      !this.avRotorLfo ||
      !this.avRotorDepth ||
      !this.avTurbineOsc ||
      !this.avTurbineGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || kind === 'none') {
      this.avGain.gain.setTargetAtTime(0, now, 0.14);
      this.avRotorDepth.gain.setTargetAtTime(0, now, 0.12);
      this.avTurbineGain.gain.setTargetAtTime(0, now, 0.14);
      return;
    }

    if (kind === 'helicopter') {
      this.avFilter.type = 'lowpass';
      this.avFilter.frequency.setTargetAtTime(140 + rpm * 180 + throttle * 90, now, 0.1);
      this.avRotorLfo.frequency.setTargetAtTime(3.2 + rpm * 11.5, now, 0.1);
      const base = 0.025 + rpm * 0.065;
      this.avGain.gain.setTargetAtTime(base, now, 0.1);
      this.avRotorDepth.gain.setTargetAtTime(rpm * 0.042, now, 0.1);
      this.avTurbineOsc.type = 'sine';
      this.avTurbineOsc.frequency.setTargetAtTime(160 + rpm * 260, now, 0.12);
      this.avTurbineGain.gain.setTargetAtTime(rpm * 0.018, now, 0.12);
    } else if (kind === 'jet') {
      this.avFilter.type = 'bandpass';
      this.avFilter.frequency.setTargetAtTime(280 + throttle * 780 + speedMs * 4, now, 0.12);
      this.avFilter.Q.setTargetAtTime(0.65, now, 0.1);
      this.avGain.gain.setTargetAtTime(0.03 + throttle * 0.095, now, 0.12);
      this.avRotorDepth.gain.setTargetAtTime(0, now, 0.08);
      this.avTurbineOsc.type = 'sine';
      this.avTurbineOsc.frequency.setTargetAtTime(220 + throttle * 460, now, 0.12);
      this.avTurbineGain.gain.setTargetAtTime(0.008 + throttle * 0.022, now, 0.12);
    } else {
      // Twin turboprop harmonic hum + prop blade pulse
      this.avFilter.type = 'lowpass';
      this.avFilter.frequency.setTargetAtTime(220 + throttle * 360, now, 0.12);
      this.avRotorLfo.frequency.setTargetAtTime(12 + throttle * 14, now, 0.12);
      this.avGain.gain.setTargetAtTime(0.03 + throttle * 0.065, now, 0.12);
      this.avRotorDepth.gain.setTargetAtTime(0.012 + throttle * 0.02, now, 0.12);
      this.avTurbineOsc.type = 'triangle';
      this.avTurbineOsc.frequency.setTargetAtTime(84 + throttle * 105, now, 0.12);
      this.avTurbineGain.gain.setTargetAtTime(0.015 + throttle * 0.028, now, 0.12);
    }
  }

  private bindOnEndedCleanup(src: AudioScheduledSourceNode, ...nodes: AudioNode[]): void {
    src.onended = () => {
      src.onended = null;
      try {
        src.disconnect();
        for (let i = 0; i < nodes.length; i++) {
          nodes[i].disconnect();
        }
      } catch {
        // ignore already-disconnected nodes
      }
    };
  }

  playFootstep(sprinting: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const startFreq = (sprinting ? 140 : 110) + Math.random() * 25;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.055);
    g.gain.setValueAtTime(sprinting ? 0.08 : 0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.sfxGain);
    this.bindOnEndedCleanup(osc, g);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playJump(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(270, now + 0.11);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.sfxGain);
    this.bindOnEndedCleanup(osc, g);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playBump(strength = 1): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.16);
    const v = Math.min(0.22, 0.06 * strength);
    g.gain.setValueAtTime(v, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    this.bindOnEndedCleanup(osc, g);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playDoorToggle(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.08);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.sfxGain);
    this.bindOnEndedCleanup(osc, g);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playChime(kind: 'objective' | 'mission' | 'purchase' | 'ui'): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes =
      kind === 'mission'
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === 'objective'
        ? [440, 587.33]
        : kind === 'purchase'
        ? [587.33, 880]
        : [520];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(kind === 'ui' ? 0.05 : 0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'mission' ? 0.45 : 0.22));
      osc.connect(g);
      g.connect(this.sfxGain);
      this.bindOnEndedCleanup(osc, g);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  dispose(): void {
    if (this.moodTimer !== null) {
      window.clearInterval(this.moodTimer);
      this.moodTimer = null;
    }
    if (this.nganyaBeatTimer !== null) {
      window.clearInterval(this.nganyaBeatTimer);
      this.nganyaBeatTimer = null;
    }
    this.nganyaMusicActive = false;
    if (this.crowdAccentTimer !== null) {
      window.clearInterval(this.crowdAccentTimer);
      this.crowdAccentTimer = null;
    }
    try {
      this.ambientNode?.stop();
      this.surfLfo?.stop();
      this.rainSrc?.stop();
      this.tireSpraySrc?.stop();
      this.crowdNode?.stop();
      this.crowdLfo?.stop();
      this.padOsc?.stop();
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.hornOsc?.stop();
      this.trainMotorOsc?.stop();
      this.trainRailLfo?.stop();
      this.avNoiseSrc?.stop();
      this.avRotorLfo?.stop();
      this.avTurbineOsc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.ambientGain = null;
    this.ctx = null;
    this.unlocked = false;
  }
}
