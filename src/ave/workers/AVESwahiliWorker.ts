/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/wasm';
import {
  NANO_SW_HOP,
  NANO_SW_SAMPLE_RATE,
  applyFricationMask,
  buildProsodyTags,
  computeTokenFrames,
  fillStandardNormal,
  finishContour,
  levelWaveform,
  parseEnglishLexiconTsv,
  parseSafetensorsFloat32,
  phonemizeSwahiliChunks,
  type NanoSwahiliConfig,
} from '../swahili/NanoSwahiliFrontend';

export type NanoSwahiliVoiceId = 'baraka' | 'zawadi';

const SW_DB_NAME = 'africa-city-ave-swahili-v1';
const SW_DB_VERSION = 1;
const SW_STORE_ASSETS = 'assets';

// Read-only reuse of shared ORT WASM runtime cached by AVEModelManager (Phase 1/2 schema untouched)
const SHARED_AVE_DB_NAME = 'africa-city-ave-v1';
const SHARED_AVE_DB_VERSION = 1;
const SHARED_AVE_STORE_RUNTIME = 'runtime_cache';

interface AssetRow {
  key: string;
  data: ArrayBuffer;
}

interface RuntimeRow {
  fileName: string;
  data: ArrayBuffer;
}

type WorkerRequest =
  | { id: number; type: 'PRELOAD' }
  | {
      id: number;
      type: 'SYNTHESIZE';
      text: string;
      voiceId: NanoSwahiliVoiceId;
      speed?: number;
      seed?: number;
    }
  | { id: number; type: 'UNLOAD' };

let swDbPromise: Promise<IDBDatabase | null> | null = null;
let sharedDbPromise: Promise<IDBDatabase | null> | null = null;
let ortWasmBytes: ArrayBuffer | null = null;

let loaded = false;
let config: NanoSwahiliConfig | null = null;
let voices: Record<string, Float32Array> | null = null;
let lexicon: Map<string, string> | null = null;
let pauseIds: Set<number> = new Set();
let fricVoicelessIds: Set<number> = new Set();
let fricVoicedIds: Set<number> = new Set();

let encSession: ort.InferenceSession | null = null;
let framesSession: ort.InferenceSession | null = null;
let decSession: ort.InferenceSession | null = null;

function openDb(name: string, version: number, isSwDb: boolean): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(name, version);
      if (isSwDb) {
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(SW_STORE_ASSETS)) {
            db.createObjectStore(SW_STORE_ASSETS, { keyPath: 'key' });
          }
        };
      }
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function getSwDb(): Promise<IDBDatabase | null> {
  if (!swDbPromise) swDbPromise = openDb(SW_DB_NAME, SW_DB_VERSION, true);
  return swDbPromise;
}

function getSharedDb(): Promise<IDBDatabase | null> {
  if (!sharedDbPromise) sharedDbPromise = openDb(SHARED_AVE_DB_NAME, SHARED_AVE_DB_VERSION, false);
  return sharedDbPromise;
}

async function idbGet<T>(db: IDBDatabase | null, store: string, key: string): Promise<T | null> {
  if (!db) return null;
  if (!db.objectStoreNames.contains(store)) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function loadRuntimeWasm(): Promise<ArrayBuffer> {
  if (ortWasmBytes) return ortWasmBytes;
  try {
    const sharedDb = await getSharedDb();
    const cached = await idbGet<RuntimeRow>(sharedDb, SHARED_AVE_STORE_RUNTIME, 'ort-wasm-simd-threaded.wasm');
    if (cached?.data && cached.data.byteLength > 0) {
      ortWasmBytes = cached.data;
      return ortWasmBytes;
    }
  } catch {
    // fall through to same-origin runtime
  }
  const res = await fetch('/ave-runtime/ort-wasm-simd-threaded.wasm');
  if (!res.ok) {
    throw new Error(`Missing local ORT WASM runtime (HTTP ${res.status}).`);
  }
  ortWasmBytes = await res.arrayBuffer();
  return ortWasmBytes;
}

async function loadSwAsset(key: string, optional = false): Promise<ArrayBuffer | null> {
  const db = await getSwDb();
  const cached = await idbGet<AssetRow>(db, SW_STORE_ASSETS, key);
  if (cached?.data && cached.data.byteLength > 0) {
    return cached.data;
  }

  // Fallback to same-origin allowlisted proxy if worker was invoked before explicit download
  try {
    const res = await fetch(`/api/ave/swahili/${encodeURIComponent(key)}`);
    if (res.ok) {
      return await res.arrayBuffer();
    }
  } catch {
    // ignore fetch error when offline
  }

  if (optional) return null;
  throw new Error(`Swahili voice asset '${key}' is not installed offline yet.`);
}

async function decompressGzipText(gzBuf: ArrayBuffer): Promise<string | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([gzBuf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
  } catch {
    return null;
  }
}

async function unloadAll(): Promise<void> {
  for (const s of [encSession, framesSession, decSession]) {
    if (s) {
      try {
        await s.release();
      } catch {
        // ignore release edge cases
      }
    }
  }
  encSession = null;
  framesSession = null;
  decSession = null;
  config = null;
  voices = null;
  lexicon = null;
  loaded = false;
}

async function ensureLoaded(): Promise<{ modelLoadMs: number }> {
  if (loaded && encSession && framesSession && decSession && config && voices) {
    return { modelLoadMs: 0 };
  }

  const t0 = performance.now();
  const wasmBuf = await loadRuntimeWasm();
  // Strictly single-threaded inside Web Worker — works without COOP/COEP headers on Android WebView/PWA
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
  ort.env.wasm.wasmBinary = wasmBuf;
  ort.env.wasm.wasmPaths = `${self.location.origin}/ave-runtime/`;

  const [
    configBuf,
    voicesBuf,
    encBuf,
    encDataBuf,
    framesBuf,
    framesDataBuf,
    decBuf,
    decDataBuf,
    lexBuf,
  ] = await Promise.all([
    loadSwAsset('config.json'),
    loadSwAsset('voices.safetensors'),
    loadSwAsset('text_encoder.onnx'),
    loadSwAsset('text_encoder.onnx.data'),
    loadSwAsset('text_frames.onnx'),
    loadSwAsset('text_frames.onnx.data'),
    loadSwAsset('decoder.onnx'),
    loadSwAsset('decoder.onnx.data'),
    loadSwAsset('lexicon-gb.tsv.gz', true),
  ]);

  if (!configBuf || !voicesBuf || !encBuf || !encDataBuf || !framesBuf || !framesDataBuf || !decBuf || !decDataBuf) {
    throw new Error('Incomplete drmhse/nano-edge-tts-swahili-3M model bundle in IndexedDB.');
  }

  const parsedConfig = JSON.parse(new TextDecoder('utf-8').decode(configBuf)) as NanoSwahiliConfig;
  const parsedVoices = parseSafetensorsFloat32(voicesBuf);

  let parsedLex: Map<string, string> | null = null;
  if (lexBuf) {
    const tsv = await decompressGzipText(lexBuf);
    if (tsv) parsedLex = parseEnglishLexiconTsv(tsv);
  }

  const vocab = parsedConfig.vocab;
  pauseIds = new Set((parsedConfig.synthesis.pause_at || []).map((c) => vocab[c]).filter((v) => v !== undefined));
  fricVoicelessIds = new Set(
    (parsedConfig.synthesis.frication_voiceless || []).map((c) => vocab[c]).filter((v) => v !== undefined)
  );
  fricVoicedIds = new Set(
    (parsedConfig.synthesis.frication_voiced || []).map((c) => vocab[c]).filter((v) => v !== undefined)
  );

  await unloadAll();

  const opts = (dataName: string, dataBuf: ArrayBuffer): ort.InferenceSession.SessionOptions => ({
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
    externalData: [{ path: dataName, data: new Uint8Array(dataBuf) }],
  });

  encSession = await ort.InferenceSession.create(
    new Uint8Array(encBuf),
    opts('text_encoder.onnx.data', encDataBuf)
  );
  framesSession = await ort.InferenceSession.create(
    new Uint8Array(framesBuf),
    opts('text_frames.onnx.data', framesDataBuf)
  );
  decSession = await ort.InferenceSession.create(
    new Uint8Array(decBuf),
    opts('decoder.onnx.data', decDataBuf)
  );

  config = parsedConfig;
  voices = parsedVoices;
  lexicon = parsedLex;
  loaded = true;

  return { modelLoadMs: Math.round(performance.now() - t0) };
}

function encodeFloat32ToWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const raw = Number.isFinite(samples[i]) ? samples[i] : 0;
    const s = Math.max(-1, Math.min(1, raw));
    view.setInt16(offset, s < 0 ? (s * 0x8000) | 0 : (s * 0x7fff) | 0, true);
    offset += 2;
  }
  return buffer;
}

function measureMemoryMb(): number | null {
  const perf = performance as Performance & { memory?: { usedJSHeapSize?: number } };
  if (perf?.memory && typeof perf.memory.usedJSHeapSize === 'number') {
    return Math.round((perf.memory.usedJSHeapSize / (1024 * 1024)) * 10) / 10;
  }
  return null;
}

async function synthesizeChunks(
  text: string,
  voiceId: NanoSwahiliVoiceId,
  speed: number,
  seed: number
): Promise<{ pcm: Float32Array; phonemizeMs: number; synthesisMs: number }> {
  if (!config || !voices || !encSession || !framesSession || !decSession) {
    throw new Error('Swahili ONNX sessions unavailable.');
  }

  const styleVec = voices[voiceId] || voices.baraka;
  if (!styleVec) {
    throw new Error(`Voice embedding '${voiceId}' missing from voices.safetensors.`);
  }

  const tPh0 = performance.now();
  const chunks = phonemizeSwahiliChunks(text, config.vocab, lexicon);
  const phonemizeMs = Math.round(performance.now() - tPh0);

  if (chunks.length === 0) {
    throw new Error('Swahili frontend produced zero phoneme chunks.');
  }

  const tSyn0 = performance.now();
  const gapSamples = Math.round((config.synthesis.sentence_gap_s || 0.25) * NANO_SW_SAMPLE_RATE);
  const pieces: Float32Array[] = [];
  let totalLen = 0;
  let styleTensor = new ort.Tensor('float32', styleVec, [1, styleVec.length]);

  for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
    const ids = chunks[cIdx];
    const n = ids.length;
    const [ct, de, ds, ub] = buildProsodyTags(ids);
    const flatTags = new BigInt64Array(4 * n);
    for (let i = 0; i < n; i++) {
      flatTags[i] = BigInt(ct[i]);
      flatTags[n + i] = BigInt(de[i]);
      flatTags[2 * n + i] = BigInt(ds[i]);
      flatTags[3 * n + i] = BigInt(ub[i]);
    }

    const encOut = await encSession.run({
      ids: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, n]),
      tags: new ort.Tensor('int64', flatTags, [1, 4, n]),
      style: styleTensor,
    });

    const logDur = encOut.log_dur.data as Float32Array;
    const pause = encOut.pause.data as Float32Array;
    const dur = computeTokenFrames(ids, logDur, pause, pauseIds, speed);
    let totalFrames = 0;
    for (let i = 0; i < dur.length; i++) totalFrames += Number(dur[i]);
    const framesLen = Math.max(totalFrames, 8);

    const frameOut = await framesSession.run({
      hidden: encOut.hidden,
      dur: new ort.Tensor('int64', dur, [1, n]),
      style: styleTensor,
      frames: new ort.Tensor('float32', new Float32Array(framesLen), [framesLen]),
    });

    const melTensor = frameOut.mel;
    const T = melTensor.dims[2];
    const nMels = melTensor.dims[1];
    const melData = melTensor.data as Float32Array;
    const voicingData = new Float32Array(frameOut.voicing.data as Float32Array);
    const f0Raw = frameOut.f0.data as Float32Array;
    const energyRaw = frameOut.energy.data as Float32Array;

    const { f0, energy, tok } = finishContour(ids, dur, f0Raw, energyRaw);
    applyFricationMask(
      melData,
      nMels,
      T,
      tok,
      f0,
      voicingData,
      fricVoicelessIds,
      fricVoicedIds,
      config.synthesis.voiced_frication_scale ?? 0.35
    );

    const zInputMeta = decSession.inputNames.indexOf('z');
    const cDim = 6; // fallback if metadata absent; actual graph validates dynamically
    const zData = new Float32Array(1 * cDim * 2);
    fillStandardNormal(zData, seed + cIdx * 101 + 17);
    const noiseData = new Float32Array(1 * T * NANO_SW_HOP);
    fillStandardNormal(noiseData, seed + cIdx * 313 + 73);

    const feeds: Record<string, ort.Tensor> = {
      mel: melTensor,
      f0: new ort.Tensor('float32', f0, [1, T]),
      energy: new ort.Tensor('float32', energy, [1, T]),
      voicing: new ort.Tensor('float32', voicingData, [1, 4, T]),
      z: new ort.Tensor('float32', zData, [1, cDim, 2]),
      noise: new ort.Tensor('float32', noiseData, [1, T * NANO_SW_HOP]),
    };

    let decOut: ort.InferenceSession.OnnxValueMapType;
    try {
      decOut = await decSession.run(feeds);
    } catch (err) {
      // Retry dynamically if decoder expects a different channel dim C for z ([1, C, 2])
      const msg = err instanceof Error ? err.message : String(err);
      const match = msg.match(/Expected:\s*(\d+)/i);
      if (zInputMeta >= 0 && match) {
        const dynC = Number(match[1]);
        if (dynC > 0 && dynC !== cDim) {
          const dynZ = new Float32Array(dynC * 2);
          fillStandardNormal(dynZ, seed + cIdx * 101 + 17);
          feeds.z = new ort.Tensor('float32', dynZ, [1, dynC, 2]);
          decOut = await decSession.run(feeds);
        } else {
          throw err;
        }
      } else {
        throw err;
      }
    }

    const audio = new Float32Array(decOut.audio.data as Float32Array);
    pieces.push(audio);
    totalLen += audio.length;
    if (cIdx < chunks.length - 1) totalLen += gapSamples;
  }

  const merged = new Float32Array(totalLen);
  let off = 0;
  for (let i = 0; i < pieces.length; i++) {
    merged.set(pieces[i], off);
    off += pieces[i].length;
    if (i < pieces.length - 1) off += gapSamples;
  }

  const leveled = levelWaveform(merged, config.synthesis.level_db ?? -16.0);
  const synthesisMs = Math.round(performance.now() - tSyn0);
  return { pcm: leveled, phonemizeMs, synthesisMs };
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === 'UNLOAD') {
      await unloadAll();
      self.postMessage({ id: msg.id, ok: true });
      return;
    }

    if (msg.type === 'PRELOAD') {
      const { modelLoadMs } = await ensureLoaded();
      self.postMessage({
        id: msg.id,
        ok: true,
        modelLoadMs,
        peakMemoryMb: measureMemoryMb(),
      });
      return;
    }

    if (msg.type === 'SYNTHESIZE') {
      const { modelLoadMs } = await ensureLoaded();
      const speed = Math.max(0.75, Math.min(1.35, msg.speed ?? 1.0));
      const seed = typeof msg.seed === 'number' ? msg.seed : 42;
      const { pcm, phonemizeMs, synthesisMs } = await synthesizeChunks(
        msg.text,
        msg.voiceId,
        speed,
        seed
      );
      const durationMs = Math.round((pcm.length / NANO_SW_SAMPLE_RATE) * 1000);
      const wavBuffer = encodeFloat32ToWav(pcm, NANO_SW_SAMPLE_RATE);

      self.postMessage(
        {
          id: msg.id,
          ok: true,
          wavBuffer,
          sampleRate: NANO_SW_SAMPLE_RATE,
          channels: 1,
          durationMs,
          phonemizeMs,
          modelLoadMs,
          synthesisMs,
          voiceId: msg.voiceId,
          peakMemoryMb: measureMemoryMb(),
        },
        [wavBuffer]
      );
    }
  } catch (err) {
    self.postMessage({
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
