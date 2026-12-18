import { AVEDiagnostics } from '../AVEDiagnostics';
import type {
  AVEProviderSynthesisInput,
  AVEProviderSynthesisOutput,
  IAVEProvider,
} from '../AVEProvider';
import type { AVEVoiceModelId } from '../types/AVEVoiceTypes';

interface WorkerResponse {
  id: number;
  ok: boolean;
  modelId?: AVEVoiceModelId;
  wavBuffer?: ArrayBuffer;
  sampleRate?: number;
  channels?: number;
  durationMs?: number;
  phonemizeMs?: number;
  modelLoadMs?: number;
  synthesisMs?: number;
  peakMemoryMb?: number | null;
  error?: string;
}

const IDLE_UNLOAD_TIMEOUT_MS = 45_000;

export class PiperWasmProvider implements IAVEProvider {
  readonly providerId = 'piper-wasm';
  readonly displayName = 'Piper Neural TTS (ONNX Runtime Web WASM)';

  private worker: Worker | null = null;
  private reqSeq = 0;
  private pending = new Map<
    number,
    { resolve: (res: WorkerResponse) => void; reject: (err: Error) => void }
  >();
  private queue: Promise<unknown> = Promise.resolve();
  private activeModelId: AVEVoiceModelId | null = null;
  private idleUnloadTimer: number | null = null;

  isAvailable(): boolean {
    return typeof window !== 'undefined' && typeof Worker !== 'undefined' && typeof WebAssembly === 'object';
  }

  getActiveModelId(): AVEVoiceModelId | null {
    return this.activeModelId;
  }

  private scheduleIdleUnload(): void {
    if (typeof window === 'undefined') return;
    if (this.idleUnloadTimer !== null) {
      window.clearTimeout(this.idleUnloadTimer);
      this.idleUnloadTimer = null;
    }
    this.idleUnloadTimer = window.setTimeout(() => {
      this.idleUnloadTimer = null;
      if (!AVEDiagnostics.getSnapshot().workerBusy && this.activeModelId) {
        void this.unloadActiveModel();
      }
    }, IDLE_UNLOAD_TIMEOUT_MS);
  }

  private ensureWorker(): Worker {
    if (!this.isAvailable()) {
      throw new Error('Web Worker or WebAssembly is unavailable in this environment.');
    }
    if (this.worker) return this.worker;

    const worker = new Worker(
      new URL('../workers/AVESynthesisWorker.ts', import.meta.url),
      { type: 'module' }
    );
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const data = event.data;
      const entry = this.pending.get(data.id);
      if (!entry) return;
      this.pending.delete(data.id);
      if (data.ok) {
        entry.resolve(data);
      } else {
        entry.reject(new Error(data.error || 'AVE worker synthesis error.'));
      }
    };
    worker.onerror = (err) => {
      const errObj = new Error(err.message || 'AVE synthesis worker crashed.');
      for (const [, entry] of this.pending) {
        entry.reject(errObj);
      }
      this.pending.clear();
      this.terminateWorker();
    };
    this.worker = worker;
    return worker;
  }

  private terminateWorker(): void {
    if (this.idleUnloadTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.idleUnloadTimer);
      this.idleUnloadTimer = null;
    }
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // ignore
      }
      this.worker = null;
    }
    this.activeModelId = null;
    AVEDiagnostics.update({
      modelLoadStatus: 'unloaded',
      activeLoadedModelId: null,
      workerBusy: false,
    });
  }

  private sendWorkerCommand(payload: Record<string, unknown>, timeoutMs = 45_000): Promise<WorkerResponse> {
    return new Promise((resolve, reject) => {
      let worker: Worker;
      try {
        worker = this.ensureWorker();
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
        return;
      }
      const id = ++this.reqSeq;
      const timer =
        typeof window !== 'undefined'
          ? window.setTimeout(() => {
              if (this.pending.has(id)) {
                this.pending.delete(id);
                this.terminateWorker();
                reject(new Error('AVE synthesis worker timed out.'));
              }
            }, timeoutMs)
          : null;

      this.pending.set(id, {
        resolve: (res) => {
          if (timer !== null && typeof window !== 'undefined') window.clearTimeout(timer);
          resolve(res);
        },
        reject: (err) => {
          if (timer !== null && typeof window !== 'undefined') window.clearTimeout(timer);
          reject(err);
        },
      });

      worker.postMessage({ ...payload, id });
    });
  }

  private enqueueOp<T>(task: () => Promise<T>): Promise<T> {
    const next = this.queue.then(task, task);
    this.queue = next.catch(() => {});
    return next;
  }

  async preloadModel(modelId: AVEVoiceModelId): Promise<{ modelLoadMs: number }> {
    return this.enqueueOp(async () => {
      AVEDiagnostics.update({
        modelLoadStatus: 'loading',
        workerBusy: true,
      });
      try {
        const res = await this.sendWorkerCommand({ type: 'PRELOAD', modelId });
        this.activeModelId = modelId;
        AVEDiagnostics.update({
          modelLoadStatus: 'ready',
          activeLoadedModelId: modelId,
          modelLoadLatencyMs: res.modelLoadMs ?? 0,
          peakMemoryMb: res.peakMemoryMb ?? AVEDiagnostics.getSnapshot().peakMemoryMb,
          workerBusy: false,
        });
        this.scheduleIdleUnload();
        return { modelLoadMs: res.modelLoadMs ?? 0 };
      } catch (err) {
        AVEDiagnostics.update({
          modelLoadStatus: 'error',
          activeLoadedModelId: null,
          workerBusy: false,
        });
        throw err;
      }
    });
  }

  async synthesize(input: AVEProviderSynthesisInput): Promise<AVEProviderSynthesisOutput> {
    return this.enqueueOp(async () => {
      const loadingNewModel = this.activeModelId !== input.modelId;
      AVEDiagnostics.update({
        modelLoadStatus: loadingNewModel ? 'loading' : 'ready',
        selectedModel: input.modelId,
        workerBusy: true,
      });

      try {
        const res = await this.sendWorkerCommand({
          type: 'SYNTHESIZE',
          modelId: input.modelId,
          text: input.text,
          speedScale: input.speedScale,
        });

        this.activeModelId = input.modelId;
        if (!res.wavBuffer) {
          throw new Error('AVE worker returned no WAV audio buffer.');
        }

        const wavBytes = new Uint8Array(res.wavBuffer);
        const lowMemory = AVEDiagnostics.getSnapshot().lowMemoryMode;
        AVEDiagnostics.update({
          modelLoadStatus: 'ready',
          activeLoadedModelId: input.modelId,
          modelLoadLatencyMs:
            typeof res.modelLoadMs === 'number' && res.modelLoadMs > 0
              ? res.modelLoadMs
              : AVEDiagnostics.getSnapshot().modelLoadLatencyMs,
          synthesisLatencyMs: res.synthesisMs ?? null,
          audioDurationMs: res.durationMs ?? null,
          peakMemoryMb: res.peakMemoryMb ?? AVEDiagnostics.getSnapshot().peakMemoryMb,
          workerBusy: false,
        });

        // In low-memory mode (<3GB Android RAM), release heavy ORT session promptly after synthesis
        if (lowMemory) {
          void this.unloadActiveModel();
        } else {
          this.scheduleIdleUnload();
        }

        return {
          wavBytes,
          sampleRate: res.sampleRate || 22050,
          channels: res.channels || 1,
          durationMs: res.durationMs || 0,
          phonemizeMs: res.phonemizeMs || 0,
          modelLoadMs: res.modelLoadMs || 0,
          synthesisMs: res.synthesisMs || 0,
          peakMemoryMb: res.peakMemoryMb ?? null,
          usedWorker: true,
        };
      } catch (err) {
        AVEDiagnostics.update({
          modelLoadStatus: 'error',
          workerBusy: false,
        });
        throw err;
      }
    });
  }

  async unloadActiveModel(): Promise<void> {
    if (!this.worker) {
      this.activeModelId = null;
      AVEDiagnostics.update({ modelLoadStatus: 'unloaded', activeLoadedModelId: null });
      return;
    }
    return this.enqueueOp(async () => {
      if (!this.worker) return;
      AVEDiagnostics.update({ modelLoadStatus: 'unloading' });
      try {
        await this.sendWorkerCommand({ type: 'UNLOAD' }, 8_000);
      } catch {
        this.terminateWorker();
      }
      this.activeModelId = null;
      AVEDiagnostics.update({
        modelLoadStatus: 'unloaded',
        activeLoadedModelId: null,
        workerBusy: false,
      });
    });
  }

  async dispose(): Promise<void> {
    await this.unloadActiveModel();
    this.terminateWorker();
  }
}
