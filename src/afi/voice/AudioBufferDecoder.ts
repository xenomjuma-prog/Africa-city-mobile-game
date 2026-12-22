export interface NormalizedAudioBytes {
  bytes: Uint8Array;
  mimeType: string;
  sampleRate: number;
  channels: number;
  wasWrappedFromRawPcm: boolean;
}

export interface AudioLevelStats {
  peakLinear: number;
  rmsLinear: number;
  peakDb: number;
  rmsDb: number;
  hasAudibleSignal: boolean;
}

export interface DecodedAudioResult {
  audioBuffer?: AudioBuffer;
  wavBytes: Uint8Array;
  mimeType: string;
  sampleRate: number;
  channels: number;
  durationMs: number;
  formatDescription: string;
  levelStats?: AudioLevelStats;
}

export function linearToDb(val: number): number {
  if (!Number.isFinite(val) || val <= 1e-6) return -120;
  return Math.round(20 * Math.log10(val) * 10) / 10;
}

/**
 * Measures peak and active-speech RMS of mono/multi-channel PCM samples.
 * Used to detect silent buffers and normalize quiet Piper TTS lines without clipping.
 */
export function analyzeSamplesLevel(samples: Float32Array): AudioLevelStats {
  if (!samples || samples.length === 0) {
    return { peakLinear: 0, rmsLinear: 0, peakDb: -120, rmsDb: -120, hasAudibleSignal: false };
  }
  let peak = 0;
  let sqSum = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = Number.isFinite(samples[i]) ? Math.abs(samples[i]) : 0;
    if (s > peak) peak = s;
    sqSum += s * s;
  }
  const rawRms = Math.sqrt(sqSum / samples.length);
  // Active-frame RMS ignores long leading/trailing pauses so quiet speakers are measured accurately
  const activeThresh = Math.max(0.004, peak * 0.06);
  let activeSq = 0;
  let activeCount = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = Number.isFinite(samples[i]) ? Math.abs(samples[i]) : 0;
    if (s >= activeThresh) {
      activeSq += s * s;
      activeCount++;
    }
  }
  const activeRms = activeCount > 0 ? Math.sqrt(activeSq / activeCount) : rawRms;
  return {
    peakLinear: peak,
    rmsLinear: activeRms,
    peakDb: linearToDb(peak),
    rmsDb: linearToDb(activeRms),
    hasAudibleSignal: peak >= 0.0018, // ~-55 dBFS
  };
}

export function analyzeAudioBufferLevel(buffer: AudioBuffer): AudioLevelStats {
  if (!buffer || buffer.length === 0) {
    return { peakLinear: 0, rmsLinear: 0, peakDb: -120, rmsDb: -120, hasAudibleSignal: false };
  }
  if (buffer.numberOfChannels === 1) {
    return analyzeSamplesLevel(buffer.getChannelData(0));
  }
  const len = buffer.length;
  const chs = buffer.numberOfChannels;
  let peak = 0;
  let sqSum = 0;
  for (let ch = 0; ch < chs; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const s = Number.isFinite(data[i]) ? Math.abs(data[i]) : 0;
      if (s > peak) peak = s;
      sqSum += s * s;
    }
  }
  const rms = Math.sqrt(sqSum / (len * chs));
  return {
    peakLinear: peak,
    rmsLinear: rms,
    peakDb: linearToDb(peak),
    rmsDb: linearToDb(rms),
    hasAudibleSignal: peak >= 0.0018,
  };
}

/**
 * Computes a safe linear gain multiplier to bring quiet neural speech (e.g. Piper at -24 dBFS)
 * up to a clear, consistent phone-speaker target (~-13.5 dBFS active RMS) without hard clipping.
 */
export function computeSpeechNormalizationGain(
  stats: AudioLevelStats,
  targetRmsDb = -13.5,
  maxPeakLinear = 0.92,
  maxBoost = 4.2
): { gain: number; status: 'ok' | 'quiet-boosted' | 'silent' | 'clipped' } {
  if (!stats.hasAudibleSignal || stats.peakLinear <= 1e-5) {
    return { gain: 1.0, status: 'silent' };
  }
  if (stats.peakLinear >= 0.995) {
    return { gain: Math.min(1.0, maxPeakLinear / stats.peakLinear), status: 'clipped' };
  }
  const targetRms = Math.pow(10, targetRmsDb / 20);
  const desiredGain = targetRms / Math.max(stats.rmsLinear, 1e-4);
  const peakLimitedGain = maxPeakLinear / stats.peakLinear;
  // Allow modest boost even if peak hits ceiling (WebAudio compressor catches tiny transients safely)
  const safeGain = Math.max(0.65, Math.min(maxBoost, Math.min(desiredGain, peakLimitedGain * 1.15)));
  const rounded = Math.round(safeGain * 100) / 100;
  return {
    gain: rounded,
    status: rounded >= 1.25 ? 'quiet-boosted' : 'ok',
  };
}

/**
 * Normalizes a PCM16 WAV byte array in-place onto a fresh copy with soft limiting above 0.88,
 * ensuring the HTMLAudioElement fallback matches WebAudio speech loudness on phone speakers.
 */
export function normalizePcm16WavBytes(
  wavBytes: Uint8Array,
  targetRmsDb = -13.5
): { wavBytes: Uint8Array; stats: AudioLevelStats; appliedGain: number; status: 'ok' | 'quiet-boosted' | 'silent' | 'clipped' } {
  if (
    wavBytes.length < 44 ||
    readAscii(wavBytes, 0, 4) !== 'RIFF' ||
    readAscii(wavBytes, 8, 4) !== 'WAVE'
  ) {
    return {
      wavBytes,
      stats: { peakLinear: 0.5, rmsLinear: 0.15, peakDb: -6, rmsDb: -16.5, hasAudibleSignal: true },
      appliedGain: 1.0,
      status: 'ok',
    };
  }
  const copy = new Uint8Array(wavBytes.length);
  copy.set(wavBytes);
  const view = new DataView(copy.buffer, copy.byteOffset, copy.byteLength);
  const audioFormat = view.getUint16(20, true);
  const channels = view.getUint16(22, true);
  const bitsPerSample = view.getUint16(34, true);
  if (audioFormat !== 1 || bitsPerSample !== 16 || channels < 1 || channels > 2) {
    return {
      wavBytes,
      stats: { peakLinear: 0.5, rmsLinear: 0.15, peakDb: -6, rmsDb: -16.5, hasAudibleSignal: true },
      appliedGain: 1.0,
      status: 'ok',
    };
  }

  let offset = 12;
  let dataOffset = -1;
  let dataSize = 0;
  while (offset + 8 <= copy.length) {
    const chunkId = readAscii(copy, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    if (chunkId === 'data') {
      dataOffset = offset + 8;
      dataSize = Math.min(chunkSize, copy.length - dataOffset);
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  const sampleCount = dataOffset >= 0 ? Math.floor(dataSize / 2) : 0;
  if (dataOffset < 0 || sampleCount < 16) {
    return {
      wavBytes: copy,
      stats: { peakLinear: 0, rmsLinear: 0, peakDb: -120, rmsDb: -120, hasAudibleSignal: false },
      appliedGain: 1.0,
      status: 'silent',
    };
  }

  const samples = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    samples[i] = view.getInt16(dataOffset + i * 2, true) / 32768;
  }
  const stats = analyzeSamplesLevel(samples);
  const { gain, status } = computeSpeechNormalizationGain(stats, targetRmsDb, 0.92, 4.2);

  if (status === 'silent' || (status !== 'clipped' && Math.abs(gain - 1.0) < 0.08)) {
    return { wavBytes: copy, stats, appliedGain: 1.0, status };
  }

  for (let i = 0; i < sampleCount; i++) {
    const v = samples[i] * gain;
    const absV = Math.abs(v);
    const limited =
      absV > 0.88
        ? Math.sign(v) * (0.88 + 0.09 * Math.tanh((absV - 0.88) / 0.09))
        : v;
    const clamped = Math.max(-1, Math.min(1, limited));
    view.setInt16(dataOffset + i * 2, clamped < 0 ? (clamped * 0x8000) | 0 : (clamped * 0x7fff) | 0, true);
  }

  return { wavBytes: copy, stats, appliedGain: gain, status };
}

function readAscii(bytes: Uint8Array, start: number, len: number): string {
  let out = '';
  for (let i = 0; i < len && start + i < bytes.length; i++) {
    out += String.fromCharCode(bytes[start + i]);
  }
  return out;
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function buildClientWavHeader(
  pcmByteLength: number,
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16
): Uint8Array {
  const buf = new ArrayBuffer(44);
  const view = new DataView(buf);
  const blockAlign = (channels * bitsPerSample) >> 3;
  const byteRate = sampleRate * blockAlign;

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + pcmByteLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM subchunk
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, pcmByteLength, true);

  return new Uint8Array(buf);
}

export function decodeBase64ToBytes(base64Audio: string): Uint8Array {
  const clean = base64Audio.replace(/^data:[^;]+;base64,/, '').trim();
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

/**
 * Normalizes incoming TTS audio into a valid RIFF/WAV (or native mp3/ogg/webm) byte array.
 * Repairs raw 16-bit PCM payloads (missing RIFF headers) automatically.
 */
export function normalizeAudioBytes(
  rawBytes: Uint8Array,
  declaredMimeType = 'audio/wav',
  declaredSampleRate = 24000,
  declaredChannels = 1
): NormalizedAudioBytes {
  if (rawBytes.length < 32) {
    throw new Error(`Audio payload too small (${rawBytes.length} bytes).`);
  }

  const isRiffWave =
    rawBytes.length >= 44 &&
    readAscii(rawBytes, 0, 4) === 'RIFF' &&
    readAscii(rawBytes, 8, 4) === 'WAVE';

  if (isRiffWave) {
    const view = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
    const channels = Math.max(1, Math.min(2, view.getUint16(22, true) || 1));
    const sampleRate = Math.max(8000, Math.min(96000, view.getUint32(24, true) || 24000));
    return {
      bytes: rawBytes,
      mimeType: 'audio/wav',
      sampleRate,
      channels,
      wasWrappedFromRawPcm: false,
    };
  }

  const lower = declaredMimeType.toLowerCase();
  if (lower.includes('audio/mpeg') || lower.includes('audio/mp3') || lower.includes('audio/ogg') || lower.includes('audio/webm')) {
    return {
      bytes: rawBytes,
      mimeType: lower.split(';')[0].trim(),
      sampleRate: declaredSampleRate,
      channels: declaredChannels,
      wasWrappedFromRawPcm: false,
    };
  }

  // Raw PCM -> wrap with 44-byte RIFF/WAVE header (even byte boundary for 16-bit LE)
  const alignedLen = rawBytes.length % 2 === 1 ? rawBytes.length - 1 : rawBytes.length;
  const pcm = alignedLen === rawBytes.length ? rawBytes : rawBytes.subarray(0, alignedLen);
  const header = buildClientWavHeader(pcm.length, declaredSampleRate, declaredChannels, 16);
  const wav = new Uint8Array(header.length + pcm.length);
  wav.set(header, 0);
  wav.set(pcm, header.length);

  return {
    bytes: wav,
    mimeType: 'audio/wav',
    sampleRate: declaredSampleRate,
    channels: declaredChannels,
    wasWrappedFromRawPcm: true,
  };
}

/**
 * Decodes PCM WAV directly to an AudioBuffer without depending on decodeAudioData codecs
 * when WebView rejects certain sample rates (e.g. 24kHz).
 */
export function tryDecodePcm16WavToAudioBuffer(
  ctx: AudioContext,
  wavBytes: Uint8Array
): AudioBuffer | null {
  if (
    wavBytes.length < 44 ||
    readAscii(wavBytes, 0, 4) !== 'RIFF' ||
    readAscii(wavBytes, 8, 4) !== 'WAVE'
  ) {
    return null;
  }
  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
  const audioFormat = view.getUint16(20, true);
  const channels = view.getUint16(22, true);
  const sampleRate = view.getUint32(24, true);
  const bitsPerSample = view.getUint16(34, true);
  if (audioFormat !== 1 || bitsPerSample !== 16 || channels < 1 || channels > 2 || sampleRate < 8000) {
    return null;
  }

  // Find 'data' chunk robustly (in case extra metadata chunks exist)
  let offset = 12;
  let dataOffset = -1;
  let dataSize = 0;
  while (offset + 8 <= wavBytes.length) {
    const chunkId = readAscii(wavBytes, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    if (chunkId === 'data') {
      dataOffset = offset + 8;
      dataSize = Math.min(chunkSize, wavBytes.length - dataOffset);
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  if (dataOffset < 0 || dataSize < 4) return null;

  const frameCount = Math.floor(dataSize / (channels * 2));
  if (frameCount <= 0) return null;

  const audioBuffer = ctx.createBuffer(channels, frameCount, sampleRate);
  for (let ch = 0; ch < channels; ch++) {
    const out = audioBuffer.getChannelData(ch);
    for (let i = 0; i < frameCount; i++) {
      const bytePos = dataOffset + (i * channels + ch) * 2;
      out[i] = view.getInt16(bytePos, true) / 32768;
    }
  }
  return audioBuffer;
}

export async function decodeAudioForPlayback(
  ctx: AudioContext | null,
  base64Audio: string,
  declaredMimeType = 'audio/wav',
  declaredSampleRate = 24000,
  declaredChannels = 1
): Promise<DecodedAudioResult> {
  const raw = decodeBase64ToBytes(base64Audio);
  const norm = normalizeAudioBytes(raw, declaredMimeType, declaredSampleRate, declaredChannels);

  if (ctx) {
    // 1. Standard browser WebAudio decoder
    try {
      const copy = norm.bytes.buffer.slice(
        norm.bytes.byteOffset,
        norm.bytes.byteOffset + norm.bytes.byteLength
      ) as ArrayBuffer;
      const decoded = await ctx.decodeAudioData(copy);
      return {
        audioBuffer: decoded,
        wavBytes: norm.bytes,
        mimeType: norm.mimeType,
        sampleRate: decoded.sampleRate,
        channels: decoded.numberOfChannels,
        durationMs: Math.round(decoded.duration * 1000),
        formatDescription: `${norm.mimeType} ${decoded.sampleRate}Hz ${decoded.numberOfChannels}ch${
          norm.wasWrappedFromRawPcm ? ' (PCM->WAV)' : ''
        }`,
        levelStats: analyzeAudioBufferLevel(decoded),
      };
    } catch {
      // 2. Direct PCM16 WAV parser fallback (bypasses Android WebView decodeAudioData quirks)
      const pcmBuf = tryDecodePcm16WavToAudioBuffer(ctx, norm.bytes);
      if (pcmBuf) {
        return {
          audioBuffer: pcmBuf,
          wavBytes: norm.bytes,
          mimeType: norm.mimeType,
          sampleRate: pcmBuf.sampleRate,
          channels: pcmBuf.numberOfChannels,
          durationMs: Math.round(pcmBuf.duration * 1000),
          formatDescription: `${norm.mimeType} ${pcmBuf.sampleRate}Hz ${pcmBuf.numberOfChannels}ch (PCM direct)`,
          levelStats: analyzeAudioBufferLevel(pcmBuf),
        };
      }
    }
  }

  // 3. Return normalized WAV bytes for HTMLAudioElement Blob fallback
  const estMs = Math.max(
    400,
    Math.round(((norm.bytes.length - 44) / Math.max(1, norm.sampleRate * norm.channels * 2)) * 1000)
  );
  return {
    wavBytes: norm.bytes,
    mimeType: norm.mimeType,
    sampleRate: norm.sampleRate,
    channels: norm.channels,
    durationMs: estMs,
    formatDescription: `${norm.mimeType} ${norm.sampleRate}Hz ${norm.channels}ch (HTMLAudio)`,
  };
}
