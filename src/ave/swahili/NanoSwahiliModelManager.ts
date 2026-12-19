import { computeSha256Hex } from '../AVEModelManager';

export const NANO_SW_DB_NAME = 'africa-city-ave-swahili-v1';
const NANO_SW_DB_VERSION = 1;
export const NANO_SW_STORE_ASSETS = 'assets';

const HF_NANO_SW_BASE = 'https://huggingface.co/drmhse/nano-edge-tts-swahili-3M/resolve/main';

export interface NanoSwAssetSpec {
  key: string;
  repoPath: string;
  sizeBytes: number;
  sha256: string | null;
  url: string;
  proxyUrl: string;
  optional?: boolean;
}

export const NANO_SW_MODEL_ID = 'nano-edge-tts-swahili-3M';

export const NANO_SW_ASSETS: readonly NanoSwAssetSpec[] = [
  {
    key: 'config.json',
    repoPath: 'config.json',
    sizeBytes: 2265,
    sha256: null,
    url: `${HF_NANO_SW_BASE}/config.json`,
    proxyUrl: '/api/ave/swahili/config.json',
  },
  {
    key: 'voices.safetensors',
    repoPath: 'voices.safetensors',
    sizeBytes: 1168,
    sha256: '1d7380a35ea0c80aaeedf81bcd4dcaaa5685338a15a3d2ddd52cb91b5b08136e',
    url: `${HF_NANO_SW_BASE}/voices.safetensors`,
    proxyUrl: '/api/ave/swahili/voices.safetensors',
  },
  {
    key: 'text_encoder.onnx',
    repoPath: 'onnx/text_encoder.onnx',
    sizeBytes: 642410,
    sha256: 'b49ca3bee2f4e769584c65068b3fd9104619814cfb81ad7bd2895d31d4c6d553',
    url: `${HF_NANO_SW_BASE}/onnx/text_encoder.onnx`,
    proxyUrl: '/api/ave/swahili/text_encoder.onnx',
  },
  {
    key: 'text_encoder.onnx.data',
    repoPath: 'onnx/text_encoder.onnx.data',
    sizeBytes: 5856256,
    sha256: '14903c34c580471f8fa3d7782788bebdcd0193b39563d3c23651037e4d49d4a4',
    url: `${HF_NANO_SW_BASE}/onnx/text_encoder.onnx.data`,
    proxyUrl: '/api/ave/swahili/text_encoder.onnx.data',
  },
  {
    key: 'text_frames.onnx',
    repoPath: 'onnx/text_frames.onnx',
    sizeBytes: 269515,
    sha256: 'eafb419fd64127f15e7d4372cb81333ad79d2a1f7a885b8a46470af7c27ec8df',
    url: `${HF_NANO_SW_BASE}/onnx/text_frames.onnx`,
    proxyUrl: '/api/ave/swahili/text_frames.onnx',
  },
  {
    key: 'text_frames.onnx.data',
    repoPath: 'onnx/text_frames.onnx.data',
    sizeBytes: 4221392,
    sha256: 'bd170a195859a75da91485b2fbab21ec7d69d319e8576e85e5176c41e9b8b4e8',
    url: `${HF_NANO_SW_BASE}/onnx/text_frames.onnx.data`,
    proxyUrl: '/api/ave/swahili/text_frames.onnx.data',
  },
  {
    key: 'decoder.onnx',
    repoPath: 'onnx/decoder.onnx',
    sizeBytes: 499168,
    sha256: '1d780f10a9a9caca6c31399361b2cab649b334d43e36bf7a2f8cc7a8a4174dcd',
    url: `${HF_NANO_SW_BASE}/onnx/decoder.onnx`,
    proxyUrl: '/api/ave/swahili/decoder.onnx',
  },
  {
    key: 'decoder.onnx.data',
    repoPath: 'onnx/decoder.onnx.data',
    sizeBytes: 6453216,
    sha256: '0e935ba8d946d0bcf4e33303dc63b77962518393344f526093a33f61fe8dc732',
    url: `${HF_NANO_SW_BASE}/onnx/decoder.onnx.data`,
    proxyUrl: '/api/ave/swahili/decoder.onnx.data',
  },
  {
    key: 'lexicon-gb.tsv.gz',
    repoPath: 'frontend/lexicon-gb.tsv.gz',
    sizeBytes: 1477960,
    sha256: 'ba3f1be6bd99371d3bcd963d838ffe4f2b6b2d345e286127cb9d21b51acdf3e1',
    url: `${HF_NANO_SW_BASE}/frontend/lexicon-gb.tsv.gz`,
    proxyUrl: '/api/ave/swahili/lexicon-gb.tsv.gz',
    optional: true,
  },
];

export const NANO_SW_TOTAL_BYTES = NANO_SW_ASSETS.reduce((acc, a) => acc + a.sizeBytes, 0);

export type NanoSwDownloadState =
  | 'not_downloaded'
  | 'downloading'
  | 'verifying'
  | 'installed'
  | 'interrupted'
  | 'error';

export interface NanoSwStatusSummary {
  modelId: string;
  status: NanoSwDownloadState;
  installedBytes: number;
  totalBytes: number;
  progressPercent: number;
  verifiedSha256: boolean;
  error: string | null;
}

export interface NanoSwAssetRecord {
  key: string;
  data: ArrayBuffer;
  sizeBytes: number;
  sha256: string | null;
  installedAt: number;
}

export interface NanoSwDownloadProgress {
  loadedBytes: number;
  totalBytes: number;
  percent: number;
  message: string;
}

type StatusListener = (summary: NanoSwStatusSummary) => void;

class NanoSwahiliModelManagerImpl {
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private controller: AbortController | null = null;
  private installed = false;
  private statusListeners = new Set<StatusListener>();
  private status: NanoSwStatusSummary = {
    modelId: NANO_SW_MODEL_ID,
    status: 'not_downloaded',
    installedBytes: 0,
    totalBytes: NANO_SW_TOTAL_BYTES,
    progressPercent: 0,
    verifiedSha256: false,
    error: null,
  };

  subscribe(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener({ ...this.status });
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  getStatus(): NanoSwStatusSummary {
    return { ...this.status };
  }

  isInstalledSync(): boolean {
    return this.installed;
  }

  private emit(patch?: Partial<NanoSwStatusSummary>): void {
    if (patch) this.status = { ...this.status, ...patch };
    const snap = { ...this.status };
    for (const cb of this.statusListeners) cb(snap);
  }

  private openDb(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(NANO_SW_DB_NAME, NANO_SW_DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(NANO_SW_STORE_ASSETS)) {
            db.createObjectStore(NANO_SW_STORE_ASSETS, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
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

  private async idbGet(key: string): Promise<NanoSwAssetRecord | null> {
    const db = await this.openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(NANO_SW_STORE_ASSETS, 'readonly');
        const req = tx.objectStore(NANO_SW_STORE_ASSETS).get(key);
        req.onsuccess = () => resolve((req.result as NanoSwAssetRecord) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private async idbPut(rec: NanoSwAssetRecord): Promise<boolean> {
    const db = await this.openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(NANO_SW_STORE_ASSETS, 'readwrite');
        tx.objectStore(NANO_SW_STORE_ASSETS).put(rec);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  private async idbClear(): Promise<void> {
    const db = await this.openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(NANO_SW_STORE_ASSETS, 'readwrite');
        tx.objectStore(NANO_SW_STORE_ASSETS).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async refreshStatus(): Promise<boolean> {
    let totalPresent = 0;
    let allRequiredOk = true;
    let allVerified = true;

    for (const spec of NANO_SW_ASSETS) {
      const rec = await this.idbGet(spec.key);
      if (rec && rec.data && rec.data.byteLength === spec.sizeBytes) {
        totalPresent += rec.data.byteLength;
        if (spec.sha256 && rec.sha256 !== spec.sha256) {
          allVerified = false;
          if (!spec.optional) allRequiredOk = false;
        }
      } else if (!spec.optional) {
        allRequiredOk = false;
        allVerified = false;
      }
    }

    this.installed = allRequiredOk;
    if (allRequiredOk) {
      this.emit({
        status: 'installed',
        installedBytes: totalPresent,
        progressPercent: 100,
        verifiedSha256: allVerified,
        error: null,
      });
    } else if (totalPresent > 0) {
      this.emit({
        status: 'interrupted',
        installedBytes: totalPresent,
        progressPercent: Math.min(99, Math.round((totalPresent / NANO_SW_TOTAL_BYTES) * 100)),
        verifiedSha256: false,
        error: `Partially downloaded (${(totalPresent / (1024 * 1024)).toFixed(1)} MB) — tap Resume to finish.`,
      });
    } else {
      this.emit({
        status: 'not_downloaded',
        installedBytes: 0,
        progressPercent: 0,
        verifiedSha256: false,
        error: null,
      });
    }
    return allRequiredOk;
  }

  async download(onProgress?: (p: NanoSwDownloadProgress) => void): Promise<NanoSwStatusSummary> {
    if (this.controller) {
      throw new Error('Swahili model download is already in progress.');
    }

    // Check storage quota (~28 MB recommended)
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        if (typeof est.quota === 'number' && typeof est.usage === 'number') {
          const avail = Math.max(0, est.quota - est.usage);
          if (avail < 28 * 1024 * 1024) {
            const msg = `Low device storage (${(avail / (1024 * 1024)).toFixed(1)} MB free; ~28 MB needed).`;
            this.emit({ status: 'error', error: msg });
            throw new Error(msg);
          }
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('Low device storage')) throw err;
      }
    }

    const ctrl = new AbortController();
    this.controller = ctrl;
    this.emit({ status: 'downloading', error: null });

    let completedBytes = 0;
    try {
      for (const spec of NANO_SW_ASSETS) {
        const existing = await this.idbGet(spec.key);
        if (
          existing &&
          existing.data &&
          existing.data.byteLength === spec.sizeBytes &&
          (!spec.sha256 || existing.sha256 === spec.sha256)
        ) {
          completedBytes += existing.data.byteLength;
          continue;
        }

        const urls = [spec.url, spec.proxyUrl];
        let fetchedBuf: ArrayBuffer | null = null;
        let lastErr: unknown;

        for (const url of urls) {
          try {
            const res = await fetch(url, { signal: ctrl.signal });
            if (!res.ok) {
              lastErr = new Error(`HTTP ${res.status} downloading ${spec.key}`);
              continue;
            }
            const ab = await res.arrayBuffer();
            if (ab.byteLength !== spec.sizeBytes) {
              lastErr = new Error(`Size mismatch for ${spec.key}: expected ${spec.sizeBytes}, got ${ab.byteLength}`);
              continue;
            }
            fetchedBuf = ab;
            break;
          } catch (err) {
            if ((err as Error)?.name === 'AbortError') throw err;
            lastErr = err;
          }
        }

        if (!fetchedBuf) {
          if (spec.optional) continue;
          throw lastErr instanceof Error ? lastErr : new Error(`Failed to fetch ${spec.key}.`);
        }

        this.emit({ status: 'verifying' });
        let digest: string | null = null;
        if (spec.sha256) {
          digest = await computeSha256Hex(fetchedBuf);
          if (digest !== spec.sha256) {
            throw new Error(`SHA-256 mismatch for ${spec.key}.`);
          }
        }

        await this.idbPut({
          key: spec.key,
          data: fetchedBuf,
          sizeBytes: fetchedBuf.byteLength,
          sha256: digest,
          installedAt: Date.now(),
        });
        completedBytes += fetchedBuf.byteLength;

        const pct = Math.min(99, Math.round((completedBytes / NANO_SW_TOTAL_BYTES) * 100));
        this.emit({
          status: 'downloading',
          installedBytes: completedBytes,
          progressPercent: pct,
          error: null,
        });
        onProgress?.({
          loadedBytes: completedBytes,
          totalBytes: NANO_SW_TOTAL_BYTES,
          percent: pct,
          message: `Downloaded ${spec.key} (${(completedBytes / (1024 * 1024)).toFixed(1)} / ${(NANO_SW_TOTAL_BYTES / (1024 * 1024)).toFixed(1)} MB)`,
        });
      }

      await this.refreshStatus();
      onProgress?.({
        loadedBytes: NANO_SW_TOTAL_BYTES,
        totalBytes: NANO_SW_TOTAL_BYTES,
        percent: 100,
        message: 'Kenyan Swahili (Baraka & Zawadi) verified & ready offline.',
      });
      return this.getStatus();
    } catch (err) {
      const isAbort = (err as Error)?.name === 'AbortError';
      await this.refreshStatus();
      if (isAbort) {
        this.emit({
          status: completedBytes > 0 ? 'interrupted' : 'not_downloaded',
          error: completedBytes > 0 ? 'Paused — tap Resume to continue from verified assets.' : null,
        });
      } else {
        this.emit({
          status: completedBytes > 0 ? 'interrupted' : 'error',
          error: err instanceof Error ? err.message : 'Swahili model download failed.',
        });
      }
      throw err;
    } finally {
      this.controller = null;
    }
  }

  cancelDownload(): void {
    if (this.controller) {
      this.controller.abort();
      this.controller = null;
    }
  }

  async deleteModel(): Promise<void> {
    this.cancelDownload();
    await this.idbClear();
    this.installed = false;
    await this.refreshStatus();
  }
}

export const NanoSwahiliModelManager = new NanoSwahiliModelManagerImpl();
