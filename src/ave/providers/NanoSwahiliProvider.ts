import { AVEDiagnostics } from '../AVEDiagnostics';
import { NANO_SW_MODEL_ID } from '../swahili/NanoSwahiliModelManager';
import type { NanoSwahiliVoiceId } from '../workers/AVESwahiliWorker';

export type { NanoSwahiliVoiceId };

interface SwahiliWorkerResponse {
  id: number;
  ok: boolean;
  wavBuffer?: ArrayBuffer;
  sampleRate?: number;
  channels?: number;
  durationMs?: number;
  phonemizeMs?: number;
  modelLoadMs?: number;
  synthesisMs?: number;
  voiceId?: NanoSwahiliVoiceId;
  peakMemoryMb?: number | null;
  error?: string;
}

export interface NanoSwahiliSynthesisInput {
  text: string;
  voiceId: NanoSwahiliVoiceId;
  speed?: number;
  seed?: number;
}

export interface NanoSwahiliSynthesisOutput {
  wavBytes: Uint8Array;
  sampleRate: number;
  channels: number;
  durationMs: number;
  phonemizeMs: number;
  modelLoadMs: number;
  synthesisMs: number;
  voiceId: NanoSwahiliVoiceId;
  peakMemoryMb: number | null;
  usedWorker: boolean;
}

const IDLE_UNLOAD_TIMEOUT_MS = 45_000;

/**
 * Strict male/female voice mapping for drmhse/nano-edge-tts-swahili-3M:
 * - Baraka (male) for Juma, Malik Omondi, Victor Mbele, Kito, and male NPCs.
 * - Zawadi (female) for Nadia, Amina, Mama Zawadi, and female NPCs.
 *
 * NOTE: The model exposes no emotion/style control; only safe speed (0.75–1.35)
 * and punctuation pauses are supported.
 */
export function resolveNanoSwahiliVoiceForGender(gender: 'male' | 'female'): NanoSwahiliVoiceId {
  return gender === 'female' ? 'zawadi' : 'baraka';
}

export class NanoSwahiliProvider {
  readonly providerId = 'nano-swahili';
  readonly displayName = 'Nano Edge TTS Swahili 3M (Baraka / Zawadi · ONNX WASM)';

  private worker: Worker | null = null;
  private reqSeq = 0;
  private pending = new Map<
    number,
    { resolve: (res: SwahiliWorkerResponse) => void; reject: (err: Error) => void }
  >();
  private queue: Promise<unknown> = Promise.resolve();
  private loaded = false;
  private idleUnloadTimer: number | null = null;

  isAvailable(): boolean {
    return typeof window !== 'undefined' && typeof Worker !== 'undefined' && typeof WebAssembly === 'object';
  }

  isLoaded(): boolean {
    return this.loaded;
  }

  private scheduleIdleUnload(): void {
    if (typeof window === 'undefined') return;
    if (this.idleUnloadTimer !== null) {
      window.clearTimeout(this.idleUnloadTimer);
      this.idleUnloadTimer = null;
    }
    this.idleUnloadTimer = window.setTimeout(() => {
      this.idleUnloadTimer = null;
      if (!AVEDiagnostics.getSnapshot().workerBusy && this.loaded) {
        void this.unload();
      }
    }, IDLE_UNLOAD_TIMEOUT_MS);
  }

  private ensureWorker(): Worker {
    if (!this.isAvailable()) {
      throw new Error('Web Worker or WebAssembly is unavailable for Swahili neural synthesis.');
    }
    if (this.worker) return this.worker;

    const worker = new Worker(
      new URL('../workers/AVESwahiliWorker.ts', import.meta.url),
      { type: 'module' }
    );
    worker.onmessage = (event: MessageEvent<SwahiliWorkerResponse>) => {
      const data = event.data;
      const entry = this.pending.get(data.id);
      if (!entry) return;
      this.pending.delete(data.id);
      if (data.ok) entry.resolve(data);
      else entry.reject(new Error(data.error || 'Swahili worker synthesis error.'));
    };
    worker.onerror = (err) => {
      const errObj = new Error(err.message || 'Swahili synthesis worker crashed.');
      for (const [, entry] of this.pending) entry.reject(errObj);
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
    this.loaded = false;
    AVEDiagnostics.update({
      swahiliLoaded: false,
      workerBusy: false,
    });
  }

  private sendCommand(payload: Record<string, unknown>, timeoutMs = 45_000): Promise<SwahiliWorkerResponse> {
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
                reject(new Error('Swahili synthesis worker timed out.'));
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

  async preload(): Promise<{ modelLoadMs: number }> {
    return this.enqueueOp(async () => {
      AVEDiagnostics.update({
        modelLoadStatus: 'loading',
        workerBusy: true,
      });
      try {
        const res = await this.sendCommand({ type: 'PRELOAD' });
        this.loaded = true;
        AVEDiagnostics.update({
          modelLoadStatus: 'ready',
          swahiliLoaded: true,
          modelLoadLatencyMs: res.modelLoadMs ?? 0,
          peakMemoryMb: res.peakMemoryMb ?? AVEDiagnostics.getSnapshot().peakMemoryMb,
          workerBusy: false,
        });
        this.scheduleIdleUnload();
        return { modelLoadMs: res.modelLoadMs ?? 0 };
      } catch (err) {
        this.loaded = false;
        AVEDiagnostics.update({
          modelLoadStatus: 'error',
          swahiliLoaded: false,
          workerBusy: false,
        });
        throw err;
      }
    });
  }

  async synthesize(input: NanoSwahiliSynthesisInput): Promise<NanoSwahiliSynthesisOutput> {
    return this.enqueueOp(async () => {
      const voiceLabel = input.voiceId === 'zawadi' ? 'Zawadi (female)' : 'Baraka (male)';
      AVEDiagnostics.update({
        modelLoadStatus: this.loaded ? 'ready' : 'loading',
        activeVoiceLabel: `${NANO_SW_MODEL_ID} · ${voiceLabel}`,
        workerBusy: true,
      });
      try {
        const safeSpeed = Math.max(0.75, Math.min(1.35, input.speed ?? 1.0));
        const res = await this.sendCommand({
          type: 'SYNTHESIZE',
          text: input.text,
          voiceId: input.voiceId,
          speed: safeSpeed,
          seed: input.seed ?? 42,
        });
        this.loaded = true;
        if (!res.wavBuffer) {
          throw new Error('Swahili worker returned no WAV audio buffer.');
        }

        const lowMemory = AVEDiagnostics.getSnapshot().lowMemoryMode;
        AVEDiagnostics.update({
          modelLoadStatus: 'ready',
          swahiliLoaded: true,
          modelLoadLatencyMs:
            typeof res.modelLoadMs === 'number' && res.modelLoadMs > 0
              ? res.modelLoadMs
              : AVEDiagnostics.getSnapshot().modelLoadLatencyMs,
          synthesisLatencyMs: res.synthesisMs ?? null,
          audioDurationMs: res.durationMs ?? null,
          peakMemoryMb: res.peakMemoryMb ?? AVEDiagnostics.getSnapshot().peakMemoryMb,
          workerBusy: false,
        });

        if (lowMemory) {
          void this.unload();
        } else {
          this.scheduleIdleUnload();
        }

        return {
          wavBytes: new Uint8Array(res.wavBuffer),
          sampleRate: res.sampleRate || 24000,
          channels: res.channels || 1,
          durationMs: res.durationMs || 0,
          phonemizeMs: res.phonemizeMs || 0,
          modelLoadMs: res.modelLoadMs || 0,
          synthesisMs: res.synthesisMs || 0,
          voiceId: res.voiceId || input.voiceId,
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

  async unload(): Promise<void> {
    if (!this.worker) {
      this.loaded = false;
      AVEDiagnostics.update({ swahiliLoaded: false });
      return;
    }
    return this.enqueueOp(async () => {
      if (!this.worker) return;
      try {
        await this.sendCommand({ type: 'UNLOAD' }, 8_000);
      } catch {
        this.terminateWorker();
      }
      this.loaded = false;
      AVEDiagnostics.update({
        swahiliLoaded: false,
        workerBusy: false,
      });
    });
  }

  async dispose(): Promise<void> {
    await this.unload();
    this.terminateWorker();
  }
}
