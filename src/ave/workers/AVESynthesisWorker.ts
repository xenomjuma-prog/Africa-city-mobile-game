/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/wasm';
import type { AVEVoiceModelId } from '../types/AVEVoiceTypes';

const DB_NAME = 'africa-city-ave-v1';
const DB_VERSION = 1;
const STORE_MODELS = 'models';
const STORE_RUNTIME = 'runtime_cache';

interface PiperConfigJson {
  audio: { sample_rate: number; quality?: string };
  espeak: { voice: string };
  inference?: { noise_scale?: number; length_scale?: number; noise_w?: number };
  speaker_id_map?: Record<string, number>;
}

interface StoredModelRow {
  modelId: AVEVoiceModelId;
  onnxBuffer: ArrayBuffer;
  jsonText: string;
}

interface RuntimeRow {
  fileName: string;
  data: ArrayBuffer;
}

type WorkerRequest =
  | { id: number; type: 'PRELOAD'; modelId: AVEVoiceModelId }
  | { id: number; type: 'SYNTHESIZE'; modelId: AVEVoiceModelId; text: string; speedScale?: number }
  | { id: number; type: 'UNLOAD' };

type PiperPhonemizeInstance = {
  callMain: (args: string[]) => void;
};
type PiperFactory = (opts: Record<string, unknown>) => Promise<PiperPhonemizeInstance>;

let dbPromise: Promise<IDBDatabase> | null = null;
let piperFactory: PiperFactory | null = null;
let piperDataBytes: ArrayBuffer | null = null;
let piperWasmBytes: ArrayBuffer | null = null;
let ortWasmBytes: ArrayBuffer | null = null;
let activeModelId: AVEVoiceModelId | null = null;
let activeConfig: PiperConfigJson | null = null;
let activeSession: ort.InferenceSession | null = null;

function openAveDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error || new Error('Failed to open AVE IndexedDB inside worker.'));
    req.onsuccess = () => resolve(req.result);
  });
  return dbPromise;
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  const db = await openAveDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve((req.result as T) ?? null);
    req.onerror = () => reject(req.error || new Error(`IndexedDB read failed on ${storeName}/${key}`));
  });
}

async function loadRuntimeBinary(fileName: string): Promise<ArrayBuffer> {
  try {
    const cached = await idbGet<RuntimeRow>(STORE_RUNTIME, fileName);
    if (cached?.data && cached.data.byteLength > 0) {
      return cached.data;
    }
  } catch {
    // fallback to same-origin local runtime path
  }
  const res = await fetch(`/ave-runtime/${fileName}`);
  if (!res.ok) {
    throw new Error(`Missing local AVE runtime binary '${fileName}' (HTTP ${res.status}).`);
  }
  return res.arrayBuffer();
}

async function ensureRuntimeReady(): Promise<void> {
  if (!piperFactory) {
    const jsBuf = await loadRuntimeBinary('piper_phonemize.js');
    const jsText = new TextDecoder('utf-8').decode(jsBuf);
    const fn = new Function(`${jsText}\nreturn createPiperPhonemize;`) as () => PiperFactory;
    piperFactory = fn();
  }
  if (!piperDataBytes) {
    piperDataBytes = await loadRuntimeBinary('piper_phonemize.data');
  }
  if (!piperWasmBytes) {
    piperWasmBytes = await loadRuntimeBinary('piper_phonemize.wasm');
  }
  if (!ortWasmBytes) {
    ortWasmBytes = await loadRuntimeBinary('ort-wasm-simd-threaded.wasm');
    // Strictly single-threaded inside Web Worker — avoids SharedArrayBuffer / COOP/COEP headers on Android PWA
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    ort.env.wasm.wasmBinary = ortWasmBytes;
    ort.env.wasm.wasmPaths = `${self.location.origin}/ave-runtime/`;
  }
}

async function unloadCurrentModel(): Promise<void> {
  if (activeSession) {
    try {
      await activeSession.release();
    } catch {
      // ignore release edge cases
    }
    activeSession = null;
  }
  activeModelId = null;
  activeConfig = null;
}

async function ensureModelLoaded(modelId: AVEVoiceModelId): Promise<{ modelLoadMs: number }> {
  await ensureRuntimeReady();
  if (activeModelId === modelId && activeSession && activeConfig) {
    return { modelLoadMs: 0 };
  }

  // Helio G99 / 8GB RAM discipline: never hold > 1 active ONNX session simultaneously
  await unloadCurrentModel();

  const t0 = performance.now();
  const row = await idbGet<StoredModelRow>(STORE_MODELS, modelId);
  if (!row || !row.onnxBuffer || !row.jsonText) {
    throw new Error(`Model '${modelId}' is not installed in IndexedDB yet.`);
  }
  const config = JSON.parse(row.jsonText) as PiperConfigJson;
  const session = await ort.InferenceSession.create(row.onnxBuffer, {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  });
  activeModelId = modelId;
  activeConfig = config;
  activeSession = session;
  return { modelLoadMs: Math.round(performance.now() - t0) };
}

async function phonemizeText(espeakVoice: string, text: string): Promise<number[]> {
  if (!piperFactory || !piperDataBytes || !piperWasmBytes) {
    throw new Error('Piper phonemizer WASM runtime not initialized.');
  }
  let phonemeIds: number[] = [];
  const dataCopy = piperDataBytes.slice(0);
  const wasmCopy = piperWasmBytes.slice(0);
  let errText = '';

  const mod = await piperFactory({
    wasmBinary: wasmCopy,
    getPreloadedPackage: () => dataCopy,
    print: (line: string) => {
      try {
        const parsed = JSON.parse(line) as { phoneme_ids?: number[] };
        if (Array.isArray(parsed.phoneme_ids)) {
          phonemeIds = parsed.phoneme_ids;
        }
      } catch {
        // ignore non-JSON stdout lines
      }
    },
    printErr: (line: string) => {
      errText += `${line}\n`;
    },
    locateFile: (file: string) => `/ave-runtime/${file}`,
  });

  mod.callMain([
    '-l',
    espeakVoice,
    '--input',
    JSON.stringify([{ text }]),
    '--espeak_data',
    '/espeak-ng-data',
  ]);

  if (phonemeIds.length === 0) {
    throw new Error(errText.trim() || `Phonemizer produced zero phoneme IDs for voice '${espeakVoice}'.`);
  }
  return phonemeIds;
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
  const perf = performance as Performance & {
    memory?: { usedJSHeapSize?: number };
  };
  if (perf?.memory && typeof perf.memory.usedJSHeapSize === 'number') {
    return Math.round((perf.memory.usedJSHeapSize / (1024 * 1024)) * 10) / 10;
  }
  return null;
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === 'UNLOAD') {
      await unloadCurrentModel();
      self.postMessage({ id: msg.id, ok: true });
      return;
    }

    if (msg.type === 'PRELOAD') {
      const { modelLoadMs } = await ensureModelLoaded(msg.modelId);
      self.postMessage({
        id: msg.id,
        ok: true,
        modelId: msg.modelId,
        modelLoadMs,
        peakMemoryMb: measureMemoryMb(),
      });
      return;
    }

    if (msg.type === 'SYNTHESIZE') {
      const { modelLoadMs } = await ensureModelLoaded(msg.modelId);
      if (!activeConfig || !activeSession) {
        throw new Error('Model session unavailable after load.');
      }

      const tPh0 = performance.now();
      const phonemeIds = await phonemizeText(activeConfig.espeak.voice || 'en-us', msg.text);
      const phonemizeMs = Math.round(performance.now() - tPh0);

      const noiseScale = activeConfig.inference?.noise_scale ?? 0.5;
      const baseLengthScale = activeConfig.inference?.length_scale ?? 1.0;
      const lengthScale = msg.speedScale && msg.speedScale > 0
        ? baseLengthScale / msg.speedScale
        : baseLengthScale;
      const noiseW = activeConfig.inference?.noise_w ?? 0.333;

      const tRun0 = performance.now();
      const feeds: Record<string, ort.Tensor> = {
        input: new ort.Tensor('int64', BigInt64Array.from(phonemeIds.map(BigInt)), [1, phonemeIds.length]),
        input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(phonemeIds.length)]), [1]),
        scales: new ort.Tensor('float32', new Float32Array([noiseScale, lengthScale, noiseW]), [3]),
      };
      if (activeConfig.speaker_id_map && Object.keys(activeConfig.speaker_id_map).length > 0) {
        feeds.sid = new ort.Tensor('int64', BigInt64Array.from([0n]), [1]);
      }

      const outputMap = await activeSession.run(feeds);
      const rawTensor = outputMap.output;
      const pcmData = rawTensor?.data as Float32Array | undefined;
      if (!pcmData || pcmData.length === 0) {
        throw new Error('ONNX inference produced empty audio buffer.');
      }
      const synthesisMs = Math.round(performance.now() - tRun0);

      const sampleRate = activeConfig.audio?.sample_rate || 22050;
      const durationMs = Math.round((pcmData.length / sampleRate) * 1000);
      const wavBuffer = encodeFloat32ToWav(pcmData, sampleRate);

      self.postMessage(
        {
          id: msg.id,
          ok: true,
          wavBuffer,
          sampleRate,
          channels: 1,
          durationMs,
          phonemizeMs,
          modelLoadMs,
          synthesisMs,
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
