export interface BackgroundTask {
  id: string;
  priority: number;
  run: () => void;
}

export interface LoopMetricsSnapshot {
  fps: number;
  onePercentLowFps: number;
  avgFrameMs: number;
  p95FrameMs: number;
  minFrameMs: number;
  maxFrameMs: number;
  simCostMs: number;
  renderCostMs: number;
  simStepsLastFrame: number;
  alpha: number;
  backgroundQueueLen: number;
}

export class FixedStepLoop {
  public static readonly FIXED_DT = 1 / 60;
  public static readonly MAX_FRAME_DT = 0.1;
  public static readonly MAX_SUB_STEPS = 4;

  private lastTimeMs: number;
  private accumulator = 0;
  private lastRawDt = 1 / 60;

  // Frame-time ring buffer for accurate avg / p95 / 1% low telemetry
  private readonly frameHistoryMs = new Float32Array(120);
  private readonly sortScratch = new Float32Array(120);
  private historyCursor = 0;
  private historyCount = 0;

  private fpsWindowSec = 0;
  private fpsWindowFrames = 0;
  private currentFps = 60;
  private onePercentLowFps = 60;
  private avgFrameMs = 16.7;
  private p95FrameMs = 16.7;
  private minFrameMs = 16.7;
  private maxFrameMs = 16.7;
  private simCostMs = 0;
  private renderCostMs = 0;
  private simStepsLastFrame = 1;
  private lastAlpha = 1;

  // Budgeted background work queue (sector shader warm-up, idle prep)
  private readonly bgQueue: BackgroundTask[] = [];
  private readonly bgQueuedIds = new Set<string>();

  constructor(nowMs = performance.now()) {
    this.lastTimeMs = nowMs;
  }

  /**
   * Advances wall clock and records measured frame duration.
   * Returns clamped delta seconds safe for fixed-step accumulation.
   */
  beginFrame(nowMs = performance.now()): number {
    const rawDt = Math.max(0.001, (nowMs - this.lastTimeMs) / 1000);
    this.lastTimeMs = nowMs;
    this.lastRawDt = rawDt;

    const rawMs = Math.min(500, rawDt * 1000);
    this.frameHistoryMs[this.historyCursor] = rawMs;
    this.historyCursor = (this.historyCursor + 1) % this.frameHistoryMs.length;
    if (this.historyCount < this.frameHistoryMs.length) {
      this.historyCount += 1;
    }

    this.fpsWindowSec += Math.min(1.0, rawDt);
    this.fpsWindowFrames += 1;
    if (this.fpsWindowSec >= 0.48 || this.fpsWindowFrames >= 6) {
      this.currentFps = Math.max(1, Math.round(this.fpsWindowFrames / Math.max(0.01, this.fpsWindowSec)));
      this.fpsWindowSec = 0;
      this.fpsWindowFrames = 0;
      this.recomputeDistributionStats();
    } else if (this.historyCount >= 2 && this.historyCount <= 6) {
      this.recomputeDistributionStats();
      this.currentFps = Math.max(1, Math.round(1000 / Math.max(1, this.avgFrameMs)));
    }

    return Math.min(FixedStepLoop.MAX_FRAME_DT, rawDt);
  }

  /**
   * Runs fixed-dt simulation steps up to MAX_SUB_STEPS and returns render interpolation alpha [0..1].
   */
  stepFixed(
    clampedDt: number,
    simulateStep: (fixedDt: number) => void,
    onBeforeFirstStep?: () => void
  ): { steps: number; alpha: number } {
    this.accumulator = Math.min(
      this.accumulator + clampedDt,
      FixedStepLoop.FIXED_DT * FixedStepLoop.MAX_SUB_STEPS
    );

    let steps = 0;
    const t0 = performance.now();
    while (
      this.accumulator >= FixedStepLoop.FIXED_DT &&
      steps < FixedStepLoop.MAX_SUB_STEPS
    ) {
      if (steps === 0 && onBeforeFirstStep) {
        onBeforeFirstStep();
      }
      simulateStep(FixedStepLoop.FIXED_DT);
      this.accumulator -= FixedStepLoop.FIXED_DT;
      steps += 1;
    }

    // Clamp residual accumulator if spiral-of-death cap was reached
    if (steps === FixedStepLoop.MAX_SUB_STEPS && this.accumulator > FixedStepLoop.FIXED_DT) {
      this.accumulator = FixedStepLoop.FIXED_DT * 0.5;
    }

    this.simCostMs = performance.now() - t0;
    this.simStepsLastFrame = steps;
    this.lastAlpha = this.accumulator / FixedStepLoop.FIXED_DT;
    return { steps, alpha: this.lastAlpha };
  }

  recordRenderCost(costMs: number): void {
    this.renderCostMs = costMs;
  }

  enqueueBackgroundTask(id: string, priority: number, run: () => void): void {
    if (this.bgQueuedIds.has(id)) return;
    this.bgQueuedIds.add(id);
    this.bgQueue.push({ id, priority, run });
    this.bgQueue.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Executes queued background tasks within `maxBudgetMs` when frame budget allows.
   */
  processBackgroundTasks(maxBudgetMs = 1.8): number {
    if (this.bgQueue.length === 0) return 0;
    const start = performance.now();
    let executed = 0;
    while (this.bgQueue.length > 0) {
      if (executed > 0 && performance.now() - start >= maxBudgetMs) break;
      const task = this.bgQueue.shift()!;
      this.bgQueuedIds.delete(task.id);
      task.run();
      executed += 1;
    }
    return executed;
  }

  resetOnResume(nowMs = performance.now()): void {
    this.lastTimeMs = nowMs;
    this.accumulator = 0;
    this.fpsWindowSec = 0;
    this.fpsWindowFrames = 0;
    this.lastAlpha = 1;
    this.simStepsLastFrame = 0;
  }

  clearBackgroundTasks(): void {
    this.bgQueue.length = 0;
    this.bgQueuedIds.clear();
  }

  getRawDt(): number {
    return this.lastRawDt;
  }

  getMetrics(): LoopMetricsSnapshot {
    if (this.historyCount > 0 && this.fpsWindowSec < 0.5 && this.avgFrameMs === 16.7) {
      this.recomputeDistributionStats();
    }
    return {
      fps: this.currentFps,
      onePercentLowFps: this.onePercentLowFps,
      avgFrameMs: Math.round(this.avgFrameMs * 10) / 10,
      p95FrameMs: Math.round(this.p95FrameMs * 10) / 10,
      minFrameMs: Math.round(this.minFrameMs * 10) / 10,
      maxFrameMs: Math.round(this.maxFrameMs * 10) / 10,
      simCostMs: Math.round(this.simCostMs * 100) / 100,
      renderCostMs: Math.round(this.renderCostMs * 100) / 100,
      simStepsLastFrame: this.simStepsLastFrame,
      alpha: this.lastAlpha,
      backgroundQueueLen: this.bgQueue.length,
    };
  }

  private recomputeDistributionStats(): void {
    const n = this.historyCount;
    if (n === 0) return;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const v = this.frameHistoryMs[i];
      sum += v;
      this.sortScratch[i] = v;
    }
    this.avgFrameMs = sum / n;
    const slice = this.sortScratch.subarray(0, n);
    slice.sort();
    this.minFrameMs = slice[0];
    this.maxFrameMs = slice[n - 1];
    this.p95FrameMs = slice[Math.min(n - 1, Math.floor(n * 0.95))];
    const p99Ms = slice[Math.min(n - 1, Math.floor(n * 0.99))];
    this.onePercentLowFps = Math.max(1, Math.round(1000 / Math.max(1, p99Ms)));
  }
}
