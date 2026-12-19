import { AVEDiagnostics } from './AVEDiagnostics';
import { AVE_ALL_MODEL_IDS, AVE_VOICE_MODELS, getAVEModelSpec } from './AVEVoiceRegistry';
import type {
  AVEModelDownloadProgress,
  AVEModelStatusSummary,
  AVEPartialDownloadRecord,
  AVEStorageEstimateInfo,
  AVEStoredModelRecord,
  AVEVoiceModelId,
} from './types/AVEVoiceTypes';

export const AVE_DB_NAME = 'africa-city-ave-v1';
const AVE_DB_VERSION = 1;
export const AVE_STORE_MODELS = 'models';
export const AVE_STORE_PARTIAL = 'partial_downloads';
export const AVE_STORE_RUNTIME = 'runtime_cache';

export const AVE_RUNTIME_FILES = [
  'piper_phonemize.js',
  'piper_phonemize.wasm',
  'piper_phonemize.data',
  'ort-wasm-simd-threaded.wasm',
  'ort-wasm-simd-threaded.mjs',
] as const;

export type AVERuntimeFileName = (typeof AVE_RUNTIME_FILES)[number];

export interface AVERuntimeRecord {
  fileName: AVERuntimeFileName;
  data: ArrayBuffer;
  sizeBytes: number;
  cachedAt: number;
}

export async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Web Crypto SHA-256 unavailable for model integrity verification.');
  }
  const hashBuf = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(hashBuf);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) total += c.byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

class AVEModelManagerImpl {
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private activeControllers = new Map<AVEVoiceModelId, AbortController>();
  private installedIdsCache = new Set<AVEVoiceModelId>();
  private initialized = false;

  private openDb(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(AVE_DB_NAME, AVE_DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(AVE_STORE_MODELS)) {
            db.createObjectStore(AVE_STORE_MODELS, { keyPath: 'modelId' });
          }
          if (!db.objectStoreNames.contains(AVE_STORE_PARTIAL)) {
            db.createObjectStore(AVE_STORE_PARTIAL, { keyPath: 'modelId' });
          }
          if (!db.objectStoreNames.contains(AVE_STORE_RUNTIME)) {
            db.createObjectStore(AVE_STORE_RUNTIME, { keyPath: 'fileName' });
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          db.onversionchange = () => {
            db.close();
            this.dbPromise = null;
          };
          db.onclose = () => {
            this.dbPromise = null;
          };
          resolve(db);
        };
        req.onerror = () => {
          this.dbPromise = null;
          resolve(null);
        };
      } catch {
        this.dbPromise = null;
        resolve(null);
      }
    });
    return this.dbPromise;
  }

  private async idbGet<T>(storeName: string, key: string): Promise<T | null> {
    const db = await this.openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve((req.result as T) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private async idbPut<T>(storeName: string, value: T): Promise<boolean> {
    const db = await this.openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(value);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  private async idbDelete(storeName: string, key: string): Promise<boolean> {
    const db = await this.openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  private async idbGetAllKeys(storeName: string): Promise<string[]> {
    const db = await this.openDb();
    if (!db) return [];
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAllKeys();
        req.onsuccess = () =>
          resolve(Array.isArray(req.result) ? req.result.map(String) : []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  async checkStorageAvailability(requiredBytes = 85 * 1024 * 1024): Promise<AVEStorageEstimateInfo> {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
      return {
        supported: false,
        usageBytes: null,
        quotaBytes: null,
        availableBytes: null,
        hasEnoughSpaceForOneModel: true,
      };
    }
    try {
      const est = await navigator.storage.estimate();
      const usage = typeof est.usage === 'number' ? est.usage : null;
      const quota = typeof est.quota === 'number' ? est.quota : null;
      const available = usage !== null && quota !== null ? Math.max(0, quota - usage) : null;
      return {
        supported: true,
        usageBytes: usage,
        quotaBytes: quota,
        availableBytes: available,
        hasEnoughSpaceForOneModel: available === null ? true : available >= requiredBytes,
      };
    } catch {
      return {
        supported: false,
        usageBytes: null,
        quotaBytes: null,
        availableBytes: null,
        hasEnoughSpaceForOneModel: true,
      };
    }
  }

  async refreshStatus(): Promise<Set<AVEVoiceModelId>> {
    const installed = new Set<AVEVoiceModelId>();
    const runtimeKeys = new Set(await this.idbGetAllKeys(AVE_STORE_RUNTIME));
    const runtimeReady = AVE_RUNTIME_FILES.every((f) => runtimeKeys.has(f));

    for (const id of AVE_ALL_MODEL_IDS) {
      const spec = AVE_VOICE_MODELS[id];
      const rec = await this.idbGet<AVEStoredModelRecord>(AVE_STORE_MODELS, id);
      if (rec && rec.onnxBuffer && rec.onnxBuffer.byteLength === spec.onnxBytes && rec.sha256Onnx === spec.sha256Onnx) {
        installed.add(id);
        AVEDiagnostics.updateModelSummary(id, {
          status: 'installed',
          installedBytes: rec.onnxBuffer.byteLength + (rec.jsonText?.length || 0),
          partialBytes: 0,
          totalBytes: spec.onnxBytes + spec.jsonBytes,
          progressPercent: 100,
          verifiedSha256: true,
          error: null,
        });
      } else {
        const partial = await this.idbGet<AVEPartialDownloadRecord>(AVE_STORE_PARTIAL, id);
        if (partial && partial.receivedBytes > 0) {
          const pct = Math.min(
            99,
            Math.round((partial.receivedBytes / Math.max(1, spec.onnxBytes)) * 100)
          );
          AVEDiagnostics.updateModelSummary(id, {
            status: 'interrupted',
            installedBytes: 0,
            partialBytes: partial.receivedBytes,
            totalBytes: spec.onnxBytes + spec.jsonBytes,
            progressPercent: pct,
            verifiedSha256: false,
            error: `Interrupted at ${(partial.receivedBytes / (1024 * 1024)).toFixed(1)} MB — tap Download to resume cleanly.`,
          });
        } else {
          AVEDiagnostics.updateModelSummary(id, {
            status: 'not_downloaded',
            installedBytes: 0,
            partialBytes: 0,
            totalBytes: spec.onnxBytes + spec.jsonBytes,
            progressPercent: 0,
            verifiedSha256: false,
            error: null,
          });
        }
      }
    }

    this.installedIdsCache = installed;
    this.initialized = true;
    const storageInfo = await this.checkStorageAvailability();
    AVEDiagnostics.update({
      runtimeStatus: runtimeReady ? 'ready' : 'not_cached',
      storageInfo,
    });
    return installed;
  }

  getInstalledModelIds(): Set<AVEVoiceModelId> {
    return new Set(this.installedIdsCache);
  }

  isModelInstalledSync(modelId: AVEVoiceModelId): boolean {
    return this.installedIdsCache.has(modelId);
  }

  async ensureInitialized(): Promise<void> {
    if (!this.initialized) {
      await this.refreshStatus();
    }
  }

  async getStoredModel(modelId: AVEVoiceModelId): Promise<AVEStoredModelRecord | null> {
    const rec = await this.idbGet<AVEStoredModelRecord>(AVE_STORE_MODELS, modelId);
    if (!rec || !rec.onnxBuffer || !rec.jsonText) return null;
    const spec = getAVEModelSpec(modelId);
    if (rec.onnxBuffer.byteLength !== spec.onnxBytes || rec.sha256Onnx !== spec.sha256Onnx) {
      return null;
    }
    return rec;
  }

  async saveVerifiedModelRecord(record: AVEStoredModelRecord): Promise<boolean> {
    const ok = await this.idbPut(AVE_STORE_MODELS, record);
    if (ok) {
      await this.idbDelete(AVE_STORE_PARTIAL, record.modelId);
      this.installedIdsCache.add(record.modelId);
      const spec = getAVEModelSpec(record.modelId);
      AVEDiagnostics.updateModelSummary(record.modelId, {
        status: 'installed',
        installedBytes: record.onnxBuffer.byteLength + record.jsonText.length,
        partialBytes: 0,
        totalBytes: spec.onnxBytes + spec.jsonBytes,
        progressPercent: 100,
        verifiedSha256: true,
        error: null,
      });
    }
    return ok;
  }

  async ensureRuntimeCached(
    onProgress?: (p: AVEModelDownloadProgress) => void,
    signal?: AbortSignal
  ): Promise<boolean> {
    const existingKeys = new Set(await this.idbGetAllKeys(AVE_STORE_RUNTIME));
    const missing = AVE_RUNTIME_FILES.filter((f) => !existingKeys.has(f));
    if (missing.length === 0) {
      AVEDiagnostics.update({ runtimeStatus: 'ready' });
      return true;
    }

    AVEDiagnostics.update({ runtimeStatus: 'downloading' });
    let loadedRuntime = 0;
    const approxTotal = 19 * 1024 * 1024;

    for (const fileName of missing) {
      if (signal?.aborted) {
        AVEDiagnostics.update({ runtimeStatus: 'not_cached' });
        throw new DOMException('Runtime download canceled', 'AbortError');
      }
      onProgress?.({
        modelId: 'runtime',
        phase: 'runtime',
        loadedBytes: loadedRuntime,
        totalBytes: approxTotal,
        percent: Math.min(95, Math.round((loadedRuntime / approxTotal) * 100)),
        resumedFromBytes: 0,
        message: `Caching offline WASM runtime (${fileName})...`,
      });
      const res = await fetch(`/ave-runtime/${fileName}`, { signal });
      if (!res.ok) {
        AVEDiagnostics.update({ runtimeStatus: 'error' });
        throw new Error(`Failed to fetch AVE runtime binary '${fileName}' (HTTP ${res.status}).`);
      }
      const data = await res.arrayBuffer();
      loadedRuntime += data.byteLength;
      await this.idbPut<AVERuntimeRecord>(AVE_STORE_RUNTIME, {
        fileName,
        data,
        sizeBytes: data.byteLength,
        cachedAt: Date.now(),
      });
    }

    AVEDiagnostics.update({ runtimeStatus: 'ready' });
    return true;
  }

  private async fetchJsonConfig(modelId: AVEVoiceModelId, signal: AbortSignal): Promise<string> {
    const spec = getAVEModelSpec(modelId);
    const urls = [spec.jsonUrl, `/api/ave/model/${modelId}/json`];
    let lastErr: unknown;
    for (const url of urls) {
      try {
        const res = await fetch(url, { signal });
        if (!res.ok) continue;
        const text = await res.text();
        const parsed = JSON.parse(text) as { audio?: { sample_rate?: number }; espeak?: { voice?: string } };
        if (!parsed?.audio?.sample_rate || !parsed?.espeak?.voice) {
          throw new Error(`Invalid Piper JSON config for ${modelId}.`);
        }
        return text;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') throw err;
        lastErr = err;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(`Failed to download config for ${modelId}.`);
  }

  /**
   * User-controlled streaming model download with:
   * - Pre-flight storage availability check
   * - Safe resume after interrupted download (Range header + persisted chunks in IndexedDB)
   * - Exact byte length & SHA-256 verification before installing
   */
  async downloadModel(
    modelId: AVEVoiceModelId,
    onProgress?: (progress: AVEModelDownloadProgress) => void
  ): Promise<AVEModelStatusSummary> {
    const spec = getAVEModelSpec(modelId);
    if (this.activeControllers.has(modelId)) {
      throw new Error(`Download already in progress for ${spec.displayName}.`);
    }

    const storage = await this.checkStorageAvailability(spec.onnxBytes + 25 * 1024 * 1024);
    AVEDiagnostics.update({ storageInfo: storage });
    if (!storage.hasEnoughSpaceForOneModel && storage.availableBytes !== null) {
      const availMb = (storage.availableBytes / (1024 * 1024)).toFixed(1);
      const errMsg = `Insufficient device storage (${availMb} MB available; ~85 MB recommended for model + runtime).`;
      AVEDiagnostics.updateModelSummary(modelId, { status: 'error', error: errMsg });
      throw new Error(errMsg);
    }

    const controller = new AbortController();
    this.activeControllers.set(modelId, controller);

    const existingPartial = await this.idbGet<AVEPartialDownloadRecord>(AVE_STORE_PARTIAL, modelId);
    let chunks: Uint8Array[] = existingPartial?.chunks ? [...existingPartial.chunks] : [];
    let receivedBytes = existingPartial?.receivedBytes || 0;
    if (receivedBytes > spec.onnxBytes) {
      chunks = [];
      receivedBytes = 0;
    }
    const resumedFrom = receivedBytes;

    let jsonText = existingPartial?.jsonText;

    AVEDiagnostics.updateModelSummary(modelId, {
      status: 'downloading',
      partialBytes: receivedBytes,
      progressPercent: Math.round((receivedBytes / spec.onnxBytes) * 100),
      error: null,
    });

    try {
      await this.ensureRuntimeCached(onProgress, controller.signal);

      if (!jsonText) {
        onProgress?.({
          modelId,
          phase: 'config',
          loadedBytes: receivedBytes,
          totalBytes: spec.onnxBytes,
          percent: Math.round((receivedBytes / spec.onnxBytes) * 100),
          resumedFromBytes: resumedFrom,
          message: `Downloading ${spec.displayName} config...`,
        });
        jsonText = await this.fetchJsonConfig(modelId, controller.signal);
        await this.idbPut<AVEPartialDownloadRecord>(AVE_STORE_PARTIAL, {
          modelId,
          receivedBytes,
          totalBytes: spec.onnxBytes,
          chunks,
          jsonText,
          updatedAt: Date.now(),
        });
      }

      if (receivedBytes < spec.onnxBytes) {
        const candidateUrls = [spec.onnxUrl, `/api/ave/model/${modelId}/onnx`];
        let downloadedThisAttempt = false;
        let lastNetErr: unknown = null;

        for (const url of candidateUrls) {
          try {
            const headers: Record<string, string> = {};
            if (receivedBytes > 0) {
              headers.Range = `bytes=${receivedBytes}-`;
            }
            const res = await fetch(url, { headers, signal: controller.signal });
            if (res.status === 416) {
              // Range mismatch — reset cleanly from byte 0
              chunks = [];
              receivedBytes = 0;
              continue;
            }
            if (!res.ok) {
              lastNetErr = new Error(`HTTP ${res.status} downloading ${spec.modelId}`);
              continue;
            }

            // If server ignored Range and returned 200 full file, reset chunks cleanly
            if (receivedBytes > 0 && res.status === 200) {
              chunks = [];
              receivedBytes = 0;
            }

            const reader = res.body?.getReader();
            if (!reader) {
              const ab = await res.arrayBuffer();
              chunks = [new Uint8Array(ab)];
              receivedBytes = ab.byteLength;
            } else {
              let bytesSinceCheckpoint = 0;
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (!value || value.byteLength === 0) continue;
                chunks.push(value);
                receivedBytes += value.byteLength;
                bytesSinceCheckpoint += value.byteLength;

                const pct = Math.min(99, Math.round((receivedBytes / spec.onnxBytes) * 100));
                AVEDiagnostics.updateModelSummary(modelId, {
                  status: 'downloading',
                  partialBytes: receivedBytes,
                  progressPercent: pct,
                });
                onProgress?.({
                  modelId,
                  phase: 'onnx',
                  loadedBytes: receivedBytes,
                  totalBytes: spec.onnxBytes,
                  percent: pct,
                  resumedFromBytes: resumedFrom,
                  message: `Downloading ${spec.displayName}: ${(receivedBytes / (1024 * 1024)).toFixed(1)} / ${(spec.onnxBytes / (1024 * 1024)).toFixed(1)} MB`,
                });

                // Checkpoint every ~4 MB so aborted/interrupted mobile downloads resume safely
                if (bytesSinceCheckpoint >= 4 * 1024 * 1024) {
                  bytesSinceCheckpoint = 0;
                  await this.idbPut<AVEPartialDownloadRecord>(AVE_STORE_PARTIAL, {
                    modelId,
                    receivedBytes,
                    totalBytes: spec.onnxBytes,
                    chunks,
                    jsonText,
                    updatedAt: Date.now(),
                  });
                }
              }
            }

            downloadedThisAttempt = true;
            break;
          } catch (err) {
            if ((err as Error)?.name === 'AbortError') throw err;
            lastNetErr = err;
          }
        }

        if (!downloadedThisAttempt) {
          throw lastNetErr instanceof Error ? lastNetErr : new Error(`Download failed for ${modelId}.`);
        }
      }

      // Integrity verification: exact byte length + SHA-256
      AVEDiagnostics.updateModelSummary(modelId, {
        status: 'verifying',
        partialBytes: receivedBytes,
        progressPercent: 99,
      });
      onProgress?.({
        modelId,
        phase: 'verifying',
        loadedBytes: receivedBytes,
        totalBytes: spec.onnxBytes,
        percent: 99,
        resumedFromBytes: resumedFrom,
        message: `Verifying SHA-256 integrity of ${spec.displayName}...`,
      });

      const mergedBytes = concatUint8Arrays(chunks);
      if (mergedBytes.byteLength !== spec.onnxBytes) {
        await this.idbDelete(AVE_STORE_PARTIAL, modelId);
        throw new Error(
          `Integrity check failed for ${modelId}: expected ${spec.onnxBytes} bytes, received ${mergedBytes.byteLength}.`
        );
      }

      const exactBuffer = mergedBytes.buffer.slice(
        mergedBytes.byteOffset,
        mergedBytes.byteOffset + mergedBytes.byteLength
      ) as ArrayBuffer;

      const digest = await computeSha256Hex(exactBuffer);
      if (digest !== spec.sha256Onnx) {
        await this.idbDelete(AVE_STORE_PARTIAL, modelId);
        throw new Error(
          `SHA-256 mismatch for ${modelId}: expected ${spec.sha256Onnx.slice(0, 12)}..., got ${digest.slice(0, 12)}...`
        );
      }

      await this.saveVerifiedModelRecord({
        modelId,
        onnxBuffer: exactBuffer,
        jsonText,
        sha256Onnx: digest,
        onnxBytes: exactBuffer.byteLength,
        installedAt: Date.now(),
        lastUsedAt: Date.now(),
      });

      const summary = AVEDiagnostics.getSnapshot().modelDownloadStatus[modelId];
      onProgress?.({
        modelId,
        phase: 'complete',
        loadedBytes: spec.onnxBytes,
        totalBytes: spec.onnxBytes,
        percent: 100,
        resumedFromBytes: resumedFrom,
        message: `${spec.displayName} verified & installed.`,
      });
      await this.refreshStatus();
      return summary;
    } catch (err) {
      const isAbort = (err as Error)?.name === 'AbortError';
      if (receivedBytes > 0 && receivedBytes < spec.onnxBytes) {
        await this.idbPut<AVEPartialDownloadRecord>(AVE_STORE_PARTIAL, {
          modelId,
          receivedBytes,
          totalBytes: spec.onnxBytes,
          chunks,
          jsonText,
          updatedAt: Date.now(),
        });
        const pct = Math.min(99, Math.round((receivedBytes / spec.onnxBytes) * 100));
        const reason = isAbort
          ? `Paused at ${(receivedBytes / (1024 * 1024)).toFixed(1)} MB — tap Resume to continue.`
          : `Interrupted at ${(receivedBytes / (1024 * 1024)).toFixed(1)} MB (${err instanceof Error ? err.message : 'network error'}). Tap Resume.`;
        AVEDiagnostics.updateModelSummary(modelId, {
          status: 'interrupted',
          partialBytes: receivedBytes,
          progressPercent: pct,
          error: reason,
        });
        onProgress?.({
          modelId,
          phase: 'interrupted',
          loadedBytes: receivedBytes,
          totalBytes: spec.onnxBytes,
          percent: pct,
          resumedFromBytes: resumedFrom,
          message: reason,
        });
      } else {
        const msg = err instanceof Error ? err.message : 'Model download failed.';
        AVEDiagnostics.updateModelSummary(modelId, {
          status: 'error',
          error: msg,
        });
        onProgress?.({
          modelId,
          phase: 'error',
          loadedBytes: 0,
          totalBytes: spec.onnxBytes,
          percent: 0,
          resumedFromBytes: resumedFrom,
          message: msg,
        });
      }
      throw err;
    } finally {
      this.activeControllers.delete(modelId);
    }
  }

  cancelDownload(modelId: AVEVoiceModelId): void {
    const ctrl = this.activeControllers.get(modelId);
    if (ctrl) {
      ctrl.abort();
      this.activeControllers.delete(modelId);
    }
  }

  /**
   * Simulates/persists a verified interrupted chunk state (useful for diagnostics & automated recovery tests)
   */
  async savePartialDownloadCheckpoint(record: AVEPartialDownloadRecord): Promise<boolean> {
    const ok = await this.idbPut<AVEPartialDownloadRecord>(AVE_STORE_PARTIAL, record);
    if (ok) await this.refreshStatus();
    return ok;
  }

  async deleteModel(modelId: AVEVoiceModelId): Promise<void> {
    this.cancelDownload(modelId);
    await this.idbDelete(AVE_STORE_MODELS, modelId);
    await this.idbDelete(AVE_STORE_PARTIAL, modelId);
    this.installedIdsCache.delete(modelId);
    await this.refreshStatus();
  }

  getTotalInstalledBytes(): number {
    return AVEDiagnostics.getSnapshot().totalInstalledBytes;
  }

  async deleteAllModels(): Promise<void> {
    for (const id of AVE_ALL_MODEL_IDS) {
      this.cancelDownload(id);
      await this.idbDelete(AVE_STORE_MODELS, id);
      await this.idbDelete(AVE_STORE_PARTIAL, id);
    }
    this.installedIdsCache.clear();
    await this.refreshStatus();
  }
}

export const AVEModelManager = new AVEModelManagerImpl();
