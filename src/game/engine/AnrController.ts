import * as THREE from 'three';
import type {
  AnrMemoryPressure,
  AnrStageMode,
  AnrTelemetrySnapshot,
  AnrWebGpuStatus,
  GameSettings,
  GraphicsQuality,
} from '../types';

export interface AnrProfileConfig {
  id: GraphicsQuality;
  label: string;
  defaultResolutionScale: number;
  defaultSharpness: number;
  defaultTemporalEnabled: boolean;
  defaultShadowQuality: 'off' | 'medium' | 'high';
  maxDpr: number;
  maxAnisotropy: number;
  msaaWhenNoTemporal: number;
}

export const ANR_PROFILES: Record<GraphicsQuality, AnrProfileConfig> = {
  low: {
    id: 'low',
    label: 'Low (Battery / High FPS)',
    defaultResolutionScale: 0.72,
    defaultSharpness: 0.26,
    defaultTemporalEnabled: false,
    defaultShadowQuality: 'off',
    maxDpr: 1.25,
    maxAnisotropy: 2,
    msaaWhenNoTemporal: 0,
  },
  medium: {
    id: 'medium',
    label: 'Medium (Helio G99 Balanced)',
    defaultResolutionScale: 0.85,
    defaultSharpness: 0.38,
    defaultTemporalEnabled: true,
    defaultShadowQuality: 'medium',
    maxDpr: 1.75,
    maxAnisotropy: 4,
    msaaWhenNoTemporal: 2,
  },
  high: {
    id: 'high',
    label: 'High (Sharp Metropolitan)',
    defaultResolutionScale: 1.0,
    defaultSharpness: 0.45,
    defaultTemporalEnabled: true,
    defaultShadowQuality: 'high',
    maxDpr: 2.0,
    maxAnisotropy: 8,
    msaaWhenNoTemporal: 4,
  },
};

export interface AnrCapabilityReport {
  isWebGL2: boolean;
  isSoftwareGl: boolean;
  isAndroidDevice: boolean;
  isMaliG57Class: boolean;
  gpuRenderer: string;
  deviceProfileLabel: string;
  maxSamples: number;
  maxAnisotropy: number;
  maxTextureSize: number;
  halfFloatSupported: boolean;
  temporalSupported: boolean;
  timerQuerySupported: boolean;
  deviceMemoryGb: number | null;
}

/**
 * Future extension hook for a genuine lightweight neural reconstruction backend
 * (e.g. WebGPU WGSL compute shader / WebNN / ONNX Runtime WebGPU super-resolution).
 */
export interface AnrReconstructionFrameInput {
  colorTexture: THREE.Texture;
  depthTexture: THREE.DepthTexture | null;
  internalWidth: number;
  internalHeight: number;
  displayWidth: number;
  displayHeight: number;
  jitterX: number;
  jitterY: number;
  reprojMatrix: THREE.Matrix4;
  historyValid: boolean;
}

export interface AnrNeuralUpscalerHook {
  readonly id: string;
  readonly requiresWebGpu: boolean;
  isReady(): boolean;
  processFrame(input: AnrReconstructionFrameInput): THREE.Texture | null;
  dispose(): void;
}

export interface AnrWorkloadSample {
  rawDt: number;
  avgFrameMs: number;
  p95FrameMs: number;
  renderCostMs: number;
  drawCalls: number;
  triangleCount: number;
  visibleMeshes: number;
  activeActors: number; // active NPCs + active road/traffic/matatu vehicles
  estGpuMemoryMb: number;
}

export interface AnrAdaptiveDecision {
  qualityChanged: boolean;
  resolutionChanged: boolean;
  effectiveQuality: GraphicsQuality;
  adaptiveResolutionMultiplier: number;
  viewDistanceScale: number;
  trafficDensityScale: number;
  allowTemporal: boolean;
  adaptiveState: 'locked' | 'optimal' | 'throttled' | 'recovering' | 'software_gl';
  reason: string;
  memoryPressure: AnrMemoryPressure;
}

interface TimerQueryExt {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

export function getAnrSettingsForProfile(
  current: GameSettings,
  profile: GraphicsQuality
): GameSettings {
  const cfg = ANR_PROFILES[profile];
  return {
    ...current,
    graphics: profile,
    shadowQuality: cfg.defaultShadowQuality,
    anrResolutionScale: cfg.defaultResolutionScale,
    anrSharpness: cfg.defaultSharpness,
    anrTemporalEnabled: cfg.defaultTemporalEnabled,
  };
}

export function probeAnrCapabilities(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): AnrCapabilityReport {
  const gl = renderer.getContext();
  const isWebGL2 = Boolean(renderer.capabilities.isWebGL2);
  let gpuRenderer = isSoftwareGl ? 'Software WebGL' : 'WebGL GPU';

  try {
    const dbgExt = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbgExt) {
      gpuRenderer = String(gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) || gpuRenderer);
    } else {
      gpuRenderer = String(gl.getParameter(gl.RENDERER) || gpuRenderer);
    }
  } catch {
    // Keep fallback gpuRenderer string
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isAndroidDevice = /Android/i.test(ua);
  const isMaliG57Class = /Mali-G57|Mali-G52|Helio G99|MT6789/i.test(gpuRenderer + ' ' + ua);

  let halfFloatSupported = false;
  if (isWebGL2) {
    // WebGL2 half-float render target requires EXT_color_buffer_half_float or EXT_color_buffer_float
    const extHalf = gl.getExtension('EXT_color_buffer_half_float');
    const extFloat = gl.getExtension('EXT_color_buffer_float');
    halfFloatSupported = Boolean(extHalf || extFloat);
  } else {
    const extHalfTex = gl.getExtension('OES_texture_half_float');
    const extHalfLinear = gl.getExtension('OES_texture_half_float_linear');
    const extColorHalf = gl.getExtension('EXT_color_buffer_half_float');
    halfFloatSupported = Boolean(extHalfTex && extHalfLinear && extColorHalf);
  }

  const temporalSupported = isWebGL2; // DepthTexture + WebGL2 FBO reprojection
  const timerQuerySupported =
    isWebGL2 && !isSoftwareGl && Boolean(gl.getExtension('EXT_disjoint_timer_query_webgl2'));

  const deviceMemoryGb =
    typeof navigator !== 'undefined' &&
    typeof (navigator as Navigator & { deviceMemory?: number }).deviceMemory === 'number'
      ? (navigator as Navigator & { deviceMemory: number }).deviceMemory
      : null;

  const deviceProfileLabel = isSoftwareGl
    ? 'Software WebGL Fallback'
    : isMaliG57Class
    ? 'Android Mali-G57 / Helio G99 Target'
    : isAndroidDevice
    ? 'Android Mobile WebGL2'
    : isWebGL2
    ? 'Desktop WebGL2'
    : 'WebGL1 Compatibility';

  return {
    isWebGL2,
    isSoftwareGl,
    isAndroidDevice,
    isMaliG57Class,
    gpuRenderer,
    deviceProfileLabel,
    maxSamples: renderer.capabilities.maxSamples || 0,
    maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
    maxTextureSize: renderer.capabilities.maxTextureSize || 2048,
    halfFloatSupported,
    temporalSupported,
    timerQuerySupported,
    deviceMemoryGb,
  };
}

export class AnrController {
  public readonly capabilities: AnrCapabilityReport;

  private webgpuStatus: AnrWebGpuStatus = 'unavailable';
  private webgpuProbeStarted = false;
  private disposed = false;

  // Optional non-blocking WebGL2 GPU frame-time probe
  private readonly gl2: WebGL2RenderingContext | null;
  private readonly timerExt: TimerQueryExt | null;
  private activeTimerQuery: WebGLQuery | null = null;
  private pendingTimerQuery: WebGLQuery | null = null;
  private lastGpuTimeMs: number | null = null;

  // Future neural pass slot (experimental)
  private neuralHook: AnrNeuralUpscalerHook | null = null;

  // Adaptive state with hysteresis
  private effectiveQuality: GraphicsQuality = 'medium';
  private adaptiveResolutionMultiplier = 1.0;
  private viewDistanceScale = 1.0;
  private trafficDensityScale = 1.0;
  private allowTemporal = true;
  private adaptiveState: AnrAdaptiveDecision['adaptiveState'] = 'optimal';
  private adaptiveReason = 'Steady';
  private memoryPressure: AnrMemoryPressure = 'normal';

  private evalWindowSec = 0;
  private cooldownSec = 0;
  private emaFrameMs = 16.7;
  private lowStreak = 0;
  private recoverySec = 0;

  constructor(renderer: THREE.WebGLRenderer, isSoftwareGl: boolean) {
    this.capabilities = probeAnrCapabilities(renderer, isSoftwareGl);

    if (this.capabilities.isWebGL2 && this.capabilities.timerQuerySupported) {
      this.gl2 = renderer.getContext() as WebGL2RenderingContext;
      this.timerExt = this.gl2.getExtension('EXT_disjoint_timer_query_webgl2') as TimerQueryExt | null;
    } else {
      this.gl2 = null;
      this.timerExt = null;
    }

    this.probeWebGpuAvailability();
  }

  private probeWebGpuAvailability(): void {
    if (this.webgpuProbeStarted) return;
    this.webgpuProbeStarted = true;
    if (typeof navigator === 'undefined') return;
    const navGpu = (navigator as Navigator & {
      gpu?: { requestAdapter?: (opts?: { powerPreference?: string }) => Promise<unknown | null> };
    }).gpu;
    if (!navGpu || typeof navGpu.requestAdapter !== 'function') {
      this.webgpuStatus = 'unavailable';
      return;
    }
    this.webgpuStatus = 'available';
    void navGpu
      .requestAdapter({ powerPreference: 'high-performance' })
      .then((adapter) => {
        if (!this.disposed && adapter) {
          this.webgpuStatus = 'adapter_ready';
        }
      })
      .catch(() => {
        // Keep 'available' or 'unavailable' silently
      });
  }

  getWebGpuStatus(): AnrWebGpuStatus {
    return this.webgpuStatus;
  }

  registerExperimentalNeuralHook(hook: AnrNeuralUpscalerHook | null): void {
    if (this.neuralHook && this.neuralHook !== hook) {
      this.neuralHook.dispose();
    }
    this.neuralHook = hook;
  }

  getNeuralHook(): AnrNeuralUpscalerHook | null {
    return this.neuralHook;
  }

  getConstrainedLimits(quality: GraphicsQuality): {
    maxDpr: number;
    maxAnisotropy: number;
    msaaWhenNoTemporal: number;
    maxShadowSize: number;
  } {
    const base = ANR_PROFILES[quality];
    if (this.capabilities.isMaliG57Class || this.capabilities.isAndroidDevice) {
      return {
        maxDpr: quality === 'low' ? 1.15 : quality === 'medium' ? 1.5 : 1.65,
        maxAnisotropy: quality === 'low' ? 2 : 4,
        msaaWhenNoTemporal: quality === 'low' ? 0 : 2,
        maxShadowSize: 1024,
      };
    }
    return {
      maxDpr: base.maxDpr,
      maxAnisotropy: base.maxAnisotropy,
      msaaWhenNoTemporal: base.msaaWhenNoTemporal,
      maxShadowSize: 2048,
    };
  }

  resetForSettings(settings: GameSettings): void {
    this.effectiveQuality = settings.graphics;
    this.adaptiveResolutionMultiplier = 1.0;
    this.viewDistanceScale = 1.0;
    this.trafficDensityScale = 1.0;
    this.allowTemporal = settings.anrTemporalEnabled !== false && this.capabilities.temporalSupported;
    this.evalWindowSec = 0;
    this.cooldownSec = 0;
    this.emaFrameMs = 16.7;
    this.lowStreak = 0;
    this.recoverySec = 0;
    this.adaptiveState = this.capabilities.isSoftwareGl
      ? 'software_gl'
      : settings.adaptiveQuality === false
      ? 'locked'
      : 'optimal';
    this.adaptiveReason = this.capabilities.isSoftwareGl
      ? 'Software WebGL pacing'
      : settings.adaptiveQuality === false
      ? 'Manual lock'
      : 'Profile steady';
  }

  beginGpuTimer(): void {
    if (!this.gl2 || !this.timerExt) return;
    this.pollGpuTimer();
    if (this.pendingTimerQuery || this.activeTimerQuery) return;
    try {
      const q = this.gl2.createQuery();
      if (!q) return;
      this.gl2.beginQuery(this.timerExt.TIME_ELAPSED_EXT, q);
      this.activeTimerQuery = q;
    } catch {
      this.activeTimerQuery = null;
    }
  }

  endGpuTimer(): void {
    if (!this.gl2 || !this.timerExt || !this.activeTimerQuery) return;
    try {
      this.gl2.endQuery(this.timerExt.TIME_ELAPSED_EXT);
      this.pendingTimerQuery = this.activeTimerQuery;
    } catch {
      this.gl2.deleteQuery(this.activeTimerQuery);
      this.pendingTimerQuery = null;
    } finally {
      this.activeTimerQuery = null;
    }
  }

  private pollGpuTimer(): void {
    if (!this.gl2 || !this.timerExt || !this.pendingTimerQuery) return;
    try {
      const available = this.gl2.getQueryParameter(
        this.pendingTimerQuery,
        this.gl2.QUERY_RESULT_AVAILABLE
      );
      const disjoint = Boolean(this.gl2.getParameter(this.timerExt.GPU_DISJOINT_EXT));
      if (available) {
        if (!disjoint) {
          const ns = Number(
            this.gl2.getQueryParameter(this.pendingTimerQuery, this.gl2.QUERY_RESULT)
          );
          if (Number.isFinite(ns) && ns > 0) {
            this.lastGpuTimeMs = Math.round((ns / 1_000_000) * 100) / 100;
          }
        }
        this.gl2.deleteQuery(this.pendingTimerQuery);
        this.pendingTimerQuery = null;
      }
    } catch {
      this.pendingTimerQuery = null;
    }
  }

  getMeasuredGpuTimeMs(): number | null {
    return this.lastGpuTimeMs;
  }

  sampleMemoryPressure(estGpuMemoryMb: number): AnrMemoryPressure {
    const perfMem = (
      performance as Performance & {
        memory?: { usedJSHeapSize?: number; jsHeapSizeLimit?: number };
      }
    ).memory;

    if (perfMem && perfMem.usedJSHeapSize && perfMem.jsHeapSizeLimit) {
      const ratio = perfMem.usedJSHeapSize / perfMem.jsHeapSizeLimit;
      if (ratio >= 0.8 || estGpuMemoryMb > 380) {
        this.memoryPressure = 'high';
        return this.memoryPressure;
      }
      if (ratio >= 0.62 || estGpuMemoryMb > 260) {
        this.memoryPressure = 'moderate';
        return this.memoryPressure;
      }
      this.memoryPressure = 'normal';
      return this.memoryPressure;
    }

    if (this.capabilities.deviceMemoryGb !== null && this.capabilities.deviceMemoryGb <= 4) {
      this.memoryPressure = estGpuMemoryMb > 220 ? 'high' : 'moderate';
      return this.memoryPressure;
    }
    if (estGpuMemoryMb > 360) {
      this.memoryPressure = 'high';
    } else if (estGpuMemoryMb > 240) {
      this.memoryPressure = 'moderate';
    } else {
      this.memoryPressure = 'normal';
    }
    return this.memoryPressure;
  }

  computeEffectiveInternalScale(settings: GameSettings): number {
    const userScale = THREE.MathUtils.clamp(
      settings.anrResolutionScale ?? ANR_PROFILES[settings.graphics].defaultResolutionScale,
      0.55,
      1.0
    );
    return THREE.MathUtils.clamp(
      Math.round(userScale * this.adaptiveResolutionMultiplier * 100) / 100,
      0.55,
      1.0
    );
  }

  evaluateAdaptiveBudget(
    settings: GameSettings,
    sample: AnrWorkloadSample,
    isPlaying: boolean
  ): AnrAdaptiveDecision {
    this.memoryPressure = this.sampleMemoryPressure(sample.estGpuMemoryMb);

    if (this.capabilities.isSoftwareGl) {
      this.adaptiveState = 'software_gl';
      this.adaptiveReason = 'Software WebGL';
      return {
        qualityChanged: false,
        resolutionChanged: false,
        effectiveQuality: this.effectiveQuality,
        adaptiveResolutionMultiplier: 1.0,
        viewDistanceScale: this.viewDistanceScale,
        trafficDensityScale: this.trafficDensityScale,
        allowTemporal: settings.anrTemporalEnabled !== false && this.capabilities.temporalSupported,
        adaptiveState: 'software_gl',
        reason: this.adaptiveReason,
        memoryPressure: this.memoryPressure,
      };
    }

    if (settings.adaptiveQuality === false) {
      this.adaptiveState = 'locked';
      this.adaptiveReason = 'Manual lock';
      return {
        qualityChanged: false,
        resolutionChanged: false,
        effectiveQuality: settings.graphics,
        adaptiveResolutionMultiplier: 1.0,
        viewDistanceScale: 1.0,
        trafficDensityScale: 1.0,
        allowTemporal: settings.anrTemporalEnabled !== false && this.capabilities.temporalSupported,
        adaptiveState: 'locked',
        reason: this.adaptiveReason,
        memoryPressure: this.memoryPressure,
      };
    }

    if (!isPlaying || sample.rawDt > 0.35) {
      return {
        qualityChanged: false,
        resolutionChanged: false,
        effectiveQuality: this.effectiveQuality,
        adaptiveResolutionMultiplier: this.adaptiveResolutionMultiplier,
        viewDistanceScale: this.viewDistanceScale,
        trafficDensityScale: this.trafficDensityScale,
        allowTemporal: this.allowTemporal,
        adaptiveState: this.adaptiveState,
        reason: this.adaptiveReason,
        memoryPressure: this.memoryPressure,
      };
    }

    // Smooth EMA frame-time filter prevents transient spikes from triggering resolution thrash
    this.emaFrameMs = this.emaFrameMs * 0.84 + sample.avgFrameMs * 0.16;

    if (this.cooldownSec > 0) {
      this.cooldownSec = Math.max(0, this.cooldownSec - sample.rawDt);
    }

    this.evalWindowSec += sample.rawDt;
    if (this.evalWindowSec < 3.4 || this.cooldownSec > 0) {
      return {
        qualityChanged: false,
        resolutionChanged: false,
        effectiveQuality: this.effectiveQuality,
        adaptiveResolutionMultiplier: this.adaptiveResolutionMultiplier,
        viewDistanceScale: this.viewDistanceScale,
        trafficDensityScale: this.trafficDensityScale,
        allowTemporal: this.allowTemporal,
        adaptiveState: this.adaptiveState,
        reason: this.adaptiveReason,
        memoryPressure: this.memoryPressure,
      };
    }

    const elapsedWin = this.evalWindowSec;
    this.evalWindowSec = 0;

    const tiers: GraphicsQuality[] = ['low', 'medium', 'high'];
    const curIdx = tiers.indexOf(this.effectiveQuality);
    const maxIdx = tiers.indexOf(settings.graphics);

    const frameStruggling = this.emaFrameMs > 28.5 || sample.p95FrameMs > 42.0;
    const gpuStruggling =
      this.lastGpuTimeMs !== null ? this.lastGpuTimeMs > 25.0 : sample.renderCostMs > 18.5;
    const heavyScene =
      (sample.activeActors > 135 || sample.drawCalls > 4000 || sample.triangleCount > 780000) &&
      this.emaFrameMs > 23.0;
    const memStruggling = this.memoryPressure === 'high';

    const needsThrottle = frameStruggling || gpuStruggling || memStruggling || heavyScene;
    const hasHeadroom =
      this.emaFrameMs < 18.5 &&
      sample.p95FrameMs < 26.0 &&
      this.memoryPressure !== 'high' &&
      (this.lastGpuTimeMs === null || this.lastGpuTimeMs < 14.5);

    let qualityChanged = false;
    let resolutionChanged = false;
    const quantize5 = (v: number) => Math.round(v * 20) / 20;

    if (needsThrottle) {
      this.lowStreak += 1;
      this.recoverySec = 0;
      if (this.lowStreak >= 2 || memStruggling) {
        this.lowStreak = 0;
        this.cooldownSec = 5.0;
        const reasonTag = memStruggling
          ? 'Memory pressure'
          : heavyScene
          ? `Actor/scene load (${sample.activeActors})`
          : gpuStruggling
          ? 'GPU workload'
          : 'Frame pacing';

        // Step 1: Smooth quantized 5% ANR internal resolution steps before dropping world/tier
        if (this.adaptiveResolutionMultiplier > 0.82) {
          this.adaptiveResolutionMultiplier = Math.max(
            0.80,
            quantize5(this.adaptiveResolutionMultiplier - 0.05)
          );
          resolutionChanged = true;
          this.adaptiveReason = `${reasonTag} -> scale ${Math.round(this.adaptiveResolutionMultiplier * 100)}%`;
        } else if (this.viewDistanceScale > 0.85 || this.trafficDensityScale > 0.85) {
          // Step 2: Trim view distance & crowd/traffic density
          this.viewDistanceScale = 0.82;
          this.trafficDensityScale = 0.78;
          qualityChanged = true;
          this.adaptiveReason = `${reasonTag} -> draw distance`;
        } else if (curIdx > 0) {
          // Step 3: Step down graphics tier
          this.effectiveQuality = tiers[curIdx - 1];
          this.adaptiveResolutionMultiplier = 0.95;
          this.viewDistanceScale = 0.88;
          this.trafficDensityScale = 0.84;
          if (this.effectiveQuality === 'low') {
            this.allowTemporal = false;
          }
          qualityChanged = true;
          resolutionChanged = true;
          this.adaptiveReason = `${reasonTag} -> ${this.effectiveQuality.toUpperCase()} tier`;
        } else if (this.allowTemporal) {
          // Step 4: Disable temporal RT pass on constrained GPU
          this.allowTemporal = false;
          resolutionChanged = true;
          this.adaptiveReason = `${reasonTag} -> single-pass spatial`;
        } else if (this.adaptiveResolutionMultiplier > 0.66) {
          this.adaptiveResolutionMultiplier = Math.max(
            0.65,
            quantize5(this.adaptiveResolutionMultiplier - 0.05)
          );
          resolutionChanged = true;
          this.adaptiveReason = `${reasonTag} -> floor ${Math.round(this.adaptiveResolutionMultiplier * 100)}%`;
        }
        this.adaptiveState = 'throttled';
      }
    } else if (
      hasHeadroom &&
      (curIdx < maxIdx ||
        this.adaptiveResolutionMultiplier < 0.99 ||
        this.viewDistanceScale < 0.99 ||
        this.trafficDensityScale < 0.99 ||
        (settings.anrTemporalEnabled !== false &&
          this.capabilities.temporalSupported &&
          !this.allowTemporal))
    ) {
      this.lowStreak = 0;
      this.recoverySec += elapsedWin;
      this.adaptiveState = 'recovering';
      this.adaptiveReason = 'Recovering headroom';
      if (this.recoverySec >= 11.0) {
        this.recoverySec = 0;
        this.cooldownSec = 5.5;
        if (this.adaptiveResolutionMultiplier < 0.99) {
          // Single quantized 5% recovery step — avoids jarring snaps back to 1.0
          this.adaptiveResolutionMultiplier = Math.min(
            1.0,
            quantize5(this.adaptiveResolutionMultiplier + 0.05)
          );
          resolutionChanged = true;
          this.adaptiveReason = `Headroom -> scale ${Math.round(this.adaptiveResolutionMultiplier * 100)}%`;
        } else if (this.viewDistanceScale < 0.99 || this.trafficDensityScale < 0.99) {
          this.viewDistanceScale = 1.0;
          this.trafficDensityScale = 1.0;
          this.allowTemporal =
            settings.anrTemporalEnabled !== false &&
            this.capabilities.temporalSupported &&
            this.effectiveQuality !== 'low';
          qualityChanged = true;
          resolutionChanged = true;
          this.adaptiveReason = 'Restored distance & crowd';
        } else if (curIdx < maxIdx) {
          this.effectiveQuality = tiers[curIdx + 1];
          this.viewDistanceScale = 0.92;
          this.trafficDensityScale = 0.9;
          this.allowTemporal =
            settings.anrTemporalEnabled !== false &&
            this.capabilities.temporalSupported &&
            this.effectiveQuality !== 'low';
          qualityChanged = true;
          resolutionChanged = true;
          this.adaptiveReason = `Restored ${this.effectiveQuality.toUpperCase()} tier`;
        } else {
          this.allowTemporal =
            settings.anrTemporalEnabled !== false && this.capabilities.temporalSupported;
          qualityChanged = true;
          resolutionChanged = true;
          this.adaptiveReason = 'Restored quality';
        }
      }
    } else {
      this.lowStreak = 0;
      this.recoverySec = 0;
      const isThrottled =
        curIdx < maxIdx ||
        this.adaptiveResolutionMultiplier < 0.99 ||
        this.viewDistanceScale < 0.99 ||
        this.trafficDensityScale < 0.99;
      this.adaptiveState = isThrottled ? 'throttled' : 'optimal';
      if (!isThrottled) this.adaptiveReason = 'Steady';
    }

    return {
      qualityChanged,
      resolutionChanged,
      effectiveQuality: this.effectiveQuality,
      adaptiveResolutionMultiplier: this.adaptiveResolutionMultiplier,
      viewDistanceScale: this.viewDistanceScale,
      trafficDensityScale: this.trafficDensityScale,
      allowTemporal: this.allowTemporal,
      adaptiveState: this.adaptiveState,
      reason: this.adaptiveReason,
      memoryPressure: this.memoryPressure,
    };
  }

  buildTelemetry(
    settings: GameSettings,
    pipelineInfo: {
      mode: AnrStageMode;
      internalWidth: number;
      internalHeight: number;
      displayWidth: number;
      displayHeight: number;
      temporalActive: boolean;
      historyValid: boolean;
      historyAgeFrames: number;
      cutResetsCount: number;
      msaaSamples: number;
      estRtMemoryMb: number;
    },
    activeActorWorkload: number
  ): AnrTelemetrySnapshot {
    const userScale = THREE.MathUtils.clamp(
      settings.anrResolutionScale ?? ANR_PROFILES[settings.graphics].defaultResolutionScale,
      0.55,
      1.0
    );
    const effectiveScale = this.computeEffectiveInternalScale(settings);
    const experimentalFeatures = [
      'WebGPU future compute hook (probe only)',
      'Neural network weight loader (unpopulated hook)',
    ];
    if (this.neuralHook) {
      experimentalFeatures.push(`Custom hook: ${this.neuralHook.id}`);
    }

    return {
      enabled: settings.anrEnabled !== false,
      mode: pipelineInfo.mode,
      backend: this.capabilities.isSoftwareGl
        ? 'software'
        : this.capabilities.isWebGL2
        ? 'webgl2'
        : 'webgl1',
      webgpuStatus: this.webgpuStatus,
      gpuRenderer: this.capabilities.gpuRenderer,
      deviceProfileLabel: this.capabilities.deviceProfileLabel,
      internalWidth: pipelineInfo.internalWidth,
      internalHeight: pipelineInfo.internalHeight,
      displayWidth: pipelineInfo.displayWidth,
      displayHeight: pipelineInfo.displayHeight,
      userResolutionScale: Math.round(userScale * 100) / 100,
      effectiveResolutionScale: Math.round(effectiveScale * 100) / 100,
      sharpness: THREE.MathUtils.clamp(
        settings.anrSharpness ?? ANR_PROFILES[settings.graphics].defaultSharpness,
        0,
        1
      ),
      temporalSupported: this.capabilities.temporalSupported,
      temporalActive: pipelineInfo.temporalActive,
      historyValid: pipelineInfo.historyValid,
      historyAgeFrames: pipelineInfo.historyAgeFrames,
      cutResetsCount: pipelineInfo.cutResetsCount,
      msaaSamples: pipelineInfo.msaaSamples,
      halfFloatSupported: this.capabilities.halfFloatSupported,
      gpuTimeMs: this.lastGpuTimeMs,
      memoryPressure: this.memoryPressure,
      adaptiveReason: this.adaptiveReason,
      activeActorWorkload,
      estRtMemoryMb: pipelineInfo.estRtMemoryMb,
      experimentalFeatures,
    };
  }

  dispose(): void {
    this.disposed = true;
    if (this.gl2) {
      if (this.activeTimerQuery) {
        try {
          this.gl2.deleteQuery(this.activeTimerQuery);
        } catch {
          // ignore
        }
        this.activeTimerQuery = null;
      }
      if (this.pendingTimerQuery) {
        try {
          this.gl2.deleteQuery(this.pendingTimerQuery);
        } catch {
          // ignore
        }
        this.pendingTimerQuery = null;
      }
    }
    if (this.neuralHook) {
      this.neuralHook.dispose();
      this.neuralHook = null;
    }
  }
}
