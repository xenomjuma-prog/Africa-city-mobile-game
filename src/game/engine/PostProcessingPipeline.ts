import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { AnrStageMode } from '../types';
import type { AnrController } from './AnrController';

const HALTON_8: ReadonlyArray<readonly [number, number]> = [
  [0.5 - 0.5, 0.3333333 - 0.5],
  [0.25 - 0.5, 0.6666667 - 0.5],
  [0.75 - 0.5, 0.1111111 - 0.5],
  [0.125 - 0.5, 0.4444444 - 0.5],
  [0.625 - 0.5, 0.7777778 - 0.5],
  [0.375 - 0.5, 0.2222222 - 0.5],
  [0.875 - 0.5, 0.5555556 - 0.5],
  [0.0625 - 0.5, 0.8888889 - 0.5],
];

const _curViewProj = new THREE.Matrix4();
const _curInvViewProj = new THREE.Matrix4();
const _prevViewProj = new THREE.Matrix4();
const _reprojMatrix = new THREE.Matrix4();
const _camForward = new THREE.Vector3();
const _prevCamPos = new THREE.Vector3();
const _prevCamForward = new THREE.Vector3(0, 0, -1);

function createTemporalResolveMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'AnrTemporalResolveMaterial',
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      tCurrent: { value: null },
      tHistory: { value: null },
      tDepth: { value: null },
      uInvInternalSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
      uJitterUv: { value: new THREE.Vector2(0, 0) },
      uReprojMatrix: { value: new THREE.Matrix4() },
      uHistoryValid: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tCurrent;
      uniform sampler2D tHistory;
      uniform sampler2D tDepth;
      uniform vec2 uInvInternalSize;
      uniform vec2 uJitterUv;
      uniform mat4 uReprojMatrix;
      uniform float uHistoryValid;
      varying vec2 vUv;

      float luma(vec3 c) {
        return dot(c, vec3(0.299, 0.587, 0.114));
      }

      vec3 karisCompress(vec3 c) {
        return c / (1.0 + max(0.0, luma(c)));
      }

      vec3 karisExpand(vec3 c) {
        return c / max(0.04, 1.0 - max(0.0, luma(c)));
      }

      vec3 rgbToYCoCg(vec3 c) {
        float y  = 0.25 * c.r + 0.5 * c.g + 0.25 * c.b;
        float co = 0.5 * c.r - 0.5 * c.b;
        float cg = -0.25 * c.r + 0.5 * c.g - 0.25 * c.b;
        return vec3(y, co, cg);
      }

      vec3 yCoCgToRgb(vec3 ycc) {
        float t = ycc.x - ycc.z;
        return max(vec3(0.0), vec3(t + ycc.y, ycc.x + ycc.z, t - ycc.y));
      }

      void main() {
        vec2 unjitterUv = clamp(vUv - uJitterUv, vec2(0.0), vec2(1.0));
        vec4 centerSample = texture2D(tCurrent, unjitterUv);

        if (uHistoryValid < 0.5) {
          gl_FragColor = centerSample;
          return;
        }

        // Reconstruct previous-frame screen UV from depth + unjittered inverse ViewProj
        float depth = texture2D(tDepth, vUv).r;
        float clipZ = depth >= 0.9999 ? 1.0 : (depth * 2.0 - 1.0);
        vec4 curClip = vec4(vUv * 2.0 - 1.0, clipZ, 1.0);
        vec4 prevClip = uReprojMatrix * curClip;
        vec2 prevUv = (prevClip.xy / max(abs(prevClip.w), 0.0001)) * 0.5 + 0.5;

        if (prevClip.w <= 0.0001 || any(lessThan(prevUv, vec2(0.001))) || any(greaterThan(prevUv, vec2(0.999)))) {
          gl_FragColor = centerSample;
          return;
        }

        // 3x3 neighborhood YCoCg moments (Karis-weighted to eliminate specular highlight fireflies)
        vec3 m1 = vec3(0.0);
        vec3 m2 = vec3(0.0);
        vec2 dx = vec2(uInvInternalSize.x, 0.0);
        vec2 dy = vec2(0.0, uInvInternalSize.y);

        vec3 c00 = rgbToYCoCg(karisCompress(texture2D(tCurrent, clamp(unjitterUv - dx - dy, vec2(0.0), vec2(1.0))).rgb));
        vec3 c10 = rgbToYCoCg(karisCompress(texture2D(tCurrent, clamp(unjitterUv - dy, vec2(0.0), vec2(1.0))).rgb));
        vec3 c20 = rgbToYCoCg(karisCompress(texture2D(tCurrent, clamp(unjitterUv + dx - dy, vec2(0.0), vec2(1.0))).rgb));
        vec3 c01 = rgbToYCoCg(karisCompress(texture2D(tCurrent, clamp(unjitterUv - dx, vec2(0.0), vec2(1.0))).rgb));
        vec3 c11 = rgbToYCoCg(karisCompress(centerSample.rgb));
        vec3 c21 = rgbToYCoCg(karisCompress(texture2D(tCurrent, clamp(unjitterUv + dx, vec2(0.0), vec2(1.0))).rgb));
        vec3 c02 = rgbToYCoCg(karisCompress(texture2D(tCurrent, clamp(unjitterUv - dx + dy, vec2(0.0), vec2(1.0))).rgb));
        vec3 c12 = rgbToYCoCg(karisCompress(texture2D(tCurrent, clamp(unjitterUv + dy, vec2(0.0), vec2(1.0))).rgb));
        vec3 c22 = rgbToYCoCg(karisCompress(texture2D(tCurrent, clamp(unjitterUv + dx + dy, vec2(0.0), vec2(1.0))).rgb));

        m1 = c00 + c10 + c20 + c01 + c11 + c21 + c02 + c12 + c22;
        m2 = c00*c00 + c10*c10 + c20*c20 + c01*c01 + c11*c11 + c21*c21 + c02*c02 + c12*c12 + c22*c22;

        vec3 mu = m1 / 9.0;
        vec3 sigma = sqrt(max(vec3(0.0), m2 / 9.0 - mu * mu));

        float motionLen = length(prevUv - vUv);
        float gamma = mix(1.22, 0.85, clamp(motionLen * 32.0, 0.0, 1.0));
        vec3 boxMin = mu - gamma * sigma;
        vec3 boxMax = mu + gamma * sigma;

        vec3 histRgb = texture2D(tHistory, prevUv).rgb;
        vec3 histYcc = rgbToYCoCg(karisCompress(histRgb));
        vec3 clampedYcc = clamp(histYcc, boxMin, boxMax);

        // Strong divergence signals a moving vehicle/NPC or disocclusion -> suppress ghosting rapidly
        float divergence = length(histYcc - clampedYcc) / max(0.06, length(sigma));
        float baseBlend = mix(0.18, 0.38, clamp(motionLen * 24.0, 0.0, 1.0));
        float curWeight = mix(baseBlend, 0.68, smoothstep(0.35, 2.0, divergence));

        vec3 blendedYcc = mix(clampedYcc, c11, curWeight);
        vec3 finalRgb = karisExpand(yCoCgToRgb(blendedYcc));
        gl_FragColor = vec4(finalRgb, centerSample.a);
      }
    `,
  });
}

function createSpatialReconstructMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'AnrSpatialReconstructMaterial',
    depthTest: false,
    depthWrite: false,
    toneMapped: true,
    uniforms: {
      tInput: { value: null },
      uInternalSize: { value: new THREE.Vector2(1280, 720) },
      uInvInternalSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
      uSharpness: { value: 0.38 },
      uApplyEdgeAA: { value: 0.0 },
      toneMappingExposure: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tInput;
      uniform vec2 uInternalSize;
      uniform vec2 uInvInternalSize;
      uniform float uSharpness;
      uniform float uApplyEdgeAA;
      varying vec2 vUv;

      float luma(vec3 c) {
        return dot(c, vec3(0.299, 0.587, 0.114));
      }

      void main() {
        // 1. Edge-aware sub-texel coordinate shaping reduces upscaling pixelation & softness
        vec2 texelPos = vUv * uInternalSize - 0.5;
        vec2 baseCoord = floor(texelPos);
        vec2 f = texelPos - baseCoord;
        vec2 fSharp = f * f * (3.0 - 2.0 * f);

        vec3 n = texture2D(tInput, vUv + vec2(0.0, uInvInternalSize.y)).rgb;
        vec3 s = texture2D(tInput, vUv - vec2(0.0, uInvInternalSize.y)).rgb;
        vec3 e = texture2D(tInput, vUv + vec2(uInvInternalSize.x, 0.0)).rgb;
        vec3 w = texture2D(tInput, vUv - vec2(uInvInternalSize.x, 0.0)).rgb;

        float lN = luma(n);
        float lS = luma(s);
        float lE = luma(e);
        float lW = luma(w);

        float gradX = abs(lE - lW);
        float gradY = abs(lN - lS);
        float edgeConfidence = clamp((gradX + gradY) * 2.4, 0.0, 0.85);
        vec2 shapedUv = (baseCoord + 0.5 + mix(f, fSharp, edgeConfidence)) * uInvInternalSize;

        vec4 center = texture2D(tInput, clamp(shapedUv, vec2(0.0), vec2(1.0)));
        vec3 rgb = center.rgb;

        // 2. Single-pass edge smoothing fallback when neither hardware MSAA nor Temporal is active
        if (uApplyEdgeAA > 0.5) {
          float lC = luma(rgb);
          float lAvg = (lN + lS + lE + lW) * 0.25;
          float contrast = max(max(lN, lS), max(lE, lW)) - min(min(lN, lS), min(lE, lW));
          float jagginess = clamp(abs(lC - lAvg) * 3.0, 0.0, 0.45) * smoothstep(0.06, 0.25, contrast);
          vec3 edgeBlend = gradX > gradY ? (n + s) * 0.5 : (e + w) * 0.5;
          rgb = mix(rgb, edgeBlend, jagginess * 0.55);
        }

        // 3. Luminance-clamped RCAS-inspired adaptive sharpening (preserves buildings, road lines, cars without halos)
        if (uSharpness > 0.001) {
          float lC = luma(rgb);
          float lAvg = (lN + lS + lE + lW) * 0.25;
          float localMax = max(max(lN, lS), max(lE, lW));
          float localMin = min(min(lN, lS), min(lE, lW));
          float contrast = clamp(localMax - localMin, 0.0, 0.42);
          float delta = lC - lAvg;
          float maxBoost = 0.085 * uSharpness;
          float clampedDelta = clamp(delta * (uSharpness * 1.15 * (1.0 - contrast * 0.72)), -maxBoost, maxBoost);
          rgb = max(vec3(0.0), rgb + rgb * (clampedDelta / max(lC, 0.05)));
        }

        gl_FragColor = vec4(rgb, center.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export interface AnrPipelineStatusSnapshot {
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
}

export class PostProcessingPipeline {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly anr: AnrController;
  private readonly fsQuad: FullScreenQuad;
  private readonly temporalMat: THREE.ShaderMaterial;
  private readonly spatialMat: THREE.ShaderMaterial;

  private sceneRT: THREE.WebGLRenderTarget | null = null;
  private sceneDepthTex: THREE.DepthTexture | null = null;
  private historyRTs: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] | null = null;
  private historyWriteIdx = 0;

  // Configuration state
  private anrEnabled = true;
  private aaEnabled = true;
  private temporalRequested = true;
  private sharpness = 0.38;
  private msaaTarget = 0;

  // Dimensions
  private cssWidth = 1280;
  private cssHeight = 720;
  private pixelRatio = 1;
  private effectiveScale = 0.85;
  private displayWidth = 1280;
  private displayHeight = 720;
  private internalWidth = 1088;
  private internalHeight = 612;

  // Temporal tracking
  private frameIndex = 0;
  private historyValid = false;
  private historyAgeFrames = 0;
  private cutResetsCount = 0;
  private hasPrevCamera = false;
  private prevFov = 58;
  private forceStaticFrame = false;

  // Fallback tracking
  private activeMode: AnrStageMode = 'spatial+temporal';
  private activeTemporal = false;
  private activeMsaa = 0;
  private fatalFboFallback = false;

  constructor(
    renderer: THREE.WebGLRenderer,
    anr: AnrController,
    width: number,
    height: number,
    pixelRatio: number
  ) {
    this.renderer = renderer;
    this.anr = anr;
    this.temporalMat = createTemporalResolveMaterial();
    this.spatialMat = createSpatialReconstructMaterial();
    this.fsQuad = new FullScreenQuad(this.spatialMat);

    this.cssWidth = Math.max(1, Math.round(width));
    this.cssHeight = Math.max(1, Math.round(height));
    this.pixelRatio = Math.max(0.75, pixelRatio);
    this.recomputeDimensions();
    this.syncRenderTargets();
  }

  configure(opts: {
    anrEnabled: boolean;
    antialiasing: boolean;
    postProcessing: boolean;
    temporalRequested: boolean;
    sharpness: number;
    desiredMsaa: number;
  }): void {
    this.anrEnabled = opts.anrEnabled && !this.fatalFboFallback;
    this.aaEnabled = opts.antialiasing;
    this.temporalRequested = opts.temporalRequested && opts.anrEnabled && opts.postProcessing;
    this.sharpness = opts.postProcessing ? THREE.MathUtils.clamp(opts.sharpness, 0, 1) : 0;
    this.msaaTarget = opts.antialiasing ? Math.max(0, opts.desiredMsaa) : 0;
    this.syncRenderTargets();
  }

  updateResolution(width: number, height: number, pixelRatio: number, effectiveScale: number): void {
    const safeW = Math.max(1, Math.round(width));
    const safeH = Math.max(1, Math.round(height));
    const safePr = Math.max(0.75, pixelRatio);
    const safeScale = THREE.MathUtils.clamp(effectiveScale, 0.55, 1.0);

    const nextDisplayW = Math.max(1, Math.round(safeW * safePr));
    const nextDisplayH = Math.max(1, Math.round(safeH * safePr));
    const nextIntW = Math.max(64, Math.round(nextDisplayW * safeScale));
    const nextIntH = Math.max(64, Math.round(nextDisplayH * safeScale));

    const dimsChanged =
      nextDisplayW !== this.displayWidth ||
      nextDisplayH !== this.displayHeight ||
      nextIntW !== this.internalWidth ||
      nextIntH !== this.internalHeight;

    this.cssWidth = safeW;
    this.cssHeight = safeH;
    this.pixelRatio = safePr;
    this.effectiveScale = safeScale;

    if (!dimsChanged) return;

    this.displayWidth = nextDisplayW;
    this.displayHeight = nextDisplayH;
    this.internalWidth = nextIntW;
    this.internalHeight = nextIntH;
    this.syncRenderTargets();
    this.invalidateTemporalHistory();
  }

  invalidateTemporalHistory(): void {
    if (this.historyValid) {
      this.cutResetsCount += 1;
    }
    this.historyValid = false;
    this.historyAgeFrames = 0;
    this.hasPrevCamera = false;
  }

  private recomputeDimensions(): void {
    this.displayWidth = Math.max(1, Math.round(this.cssWidth * this.pixelRatio));
    this.displayHeight = Math.max(1, Math.round(this.cssHeight * this.pixelRatio));
    this.internalWidth = Math.max(64, Math.round(this.displayWidth * this.effectiveScale));
    this.internalHeight = Math.max(64, Math.round(this.displayHeight * this.effectiveScale));
  }

  private syncRenderTargets(): void {
    if (!this.anrEnabled || this.fatalFboFallback) {
      this.activeMode = 'bypass';
      this.activeTemporal = false;
      this.activeMsaa = 0;
      this.disposeRenderTargets();
      return;
    }

    const useTemporal =
      this.temporalRequested && this.anr.capabilities.temporalSupported;
    // When Temporal is ON, samples MUST be 0 so DepthTexture binds directly with zero Mali MSAA blit overhead
    const desiredSamples = useTemporal
      ? 0
      : this.anr.capabilities.isWebGL2 && !this.anr.capabilities.isSoftwareGl
      ? Math.min(this.msaaTarget, this.anr.capabilities.maxSamples)
      : 0;

    this.activeTemporal = useTemporal;
    this.activeMsaa = desiredSamples;
    this.activeMode = useTemporal ? 'spatial+temporal' : 'spatial';

    const texType = this.anr.capabilities.halfFloatSupported
      ? THREE.HalfFloatType
      : THREE.UnsignedByteType;

    // 1. Scene internal RenderTarget (recreate only if sample count, depth attachment, or type differs; else reuse via setSize!)
    const needsNewSceneRT =
      !this.sceneRT ||
      this.sceneRT.samples !== desiredSamples ||
      Boolean(this.sceneRT.depthTexture) !== useTemporal ||
      this.sceneRT.texture.type !== texType;

    if (needsNewSceneRT) {
      this.disposeSceneRT();
      if (useTemporal) {
        this.sceneDepthTex = new THREE.DepthTexture(this.internalWidth, this.internalHeight);
        this.sceneDepthTex.format = THREE.DepthFormat;
        this.sceneDepthTex.type = THREE.UnsignedIntType;
        this.sceneDepthTex.minFilter = THREE.NearestFilter;
        this.sceneDepthTex.magFilter = THREE.NearestFilter;
        this.sceneDepthTex.generateMipmaps = false;
        this.sceneDepthTex.name = 'AnrSceneDepthTex';
      } else {
        this.sceneDepthTex = null;
      }

      const sceneRtOpts: THREE.RenderTargetOptions = {
        type: texType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: false,
        depthBuffer: true,
        samples: desiredSamples,
      };
      if (this.sceneDepthTex) {
        sceneRtOpts.depthTexture = this.sceneDepthTex;
      }
      this.sceneRT = new THREE.WebGLRenderTarget(
        this.internalWidth,
        this.internalHeight,
        sceneRtOpts
      );
      this.sceneRT.texture.name = 'AnrInternalSceneRT';
    } else if (
      this.sceneRT &&
      (this.sceneRT.width !== this.internalWidth || this.sceneRT.height !== this.internalHeight)
    ) {
      if (this.sceneDepthTex) {
        this.sceneDepthTex.image = { width: this.internalWidth, height: this.internalHeight, depth: 1 };
        this.sceneDepthTex.dispose();
      }
      this.sceneRT.setSize(this.internalWidth, this.internalHeight);
    }

    // 2. Temporal ping-pong history targets (allocated only while Temporal is active)
    if (useTemporal) {
      if (!this.historyRTs || this.historyRTs[0].texture.type !== texType) {
        this.disposeHistoryRTs();
        const opts: THREE.RenderTargetOptions = {
          type: texType,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          generateMipmaps: false,
          depthBuffer: false,
          stencilBuffer: false,
        };
        const h0 = new THREE.WebGLRenderTarget(this.internalWidth, this.internalHeight, opts);
        const h1 = new THREE.WebGLRenderTarget(this.internalWidth, this.internalHeight, opts);
        h0.texture.name = 'AnrHistoryRT0';
        h1.texture.name = 'AnrHistoryRT1';
        this.historyRTs = [h0, h1];
        this.historyValid = false;
        this.historyAgeFrames = 0;
      } else if (
        this.historyRTs[0].width !== this.internalWidth ||
        this.historyRTs[0].height !== this.internalHeight
      ) {
        this.historyRTs[0].setSize(this.internalWidth, this.internalHeight);
        this.historyRTs[1].setSize(this.internalWidth, this.internalHeight);
        this.invalidateTemporalHistory();
      }
    } else {
      this.disposeHistoryRTs();
      this.historyValid = false;
      this.historyAgeFrames = 0;
    }

    this.temporalMat.uniforms.uInvInternalSize.value.set(
      1 / this.internalWidth,
      1 / this.internalHeight
    );
    this.spatialMat.uniforms.uInternalSize.value.set(this.internalWidth, this.internalHeight);
    this.spatialMat.uniforms.uInvInternalSize.value.set(
      1 / this.internalWidth,
      1 / this.internalHeight
    );
  }

  private detectCameraCut(camera: THREE.Camera): boolean {
    camera.updateMatrixWorld();
    _camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const curFov = (camera as THREE.PerspectiveCamera).fov ?? 58;

    if (!this.hasPrevCamera) {
      _prevCamPos.copy(camera.position);
      _prevCamForward.copy(_camForward);
      this.prevFov = curFov;
      this.hasPrevCamera = true;
      return true;
    }

    const dist = camera.position.distanceTo(_prevCamPos);
    const dotFwd = _camForward.dot(_prevCamForward);
    const fovDelta = Math.abs(curFov - this.prevFov);

    _prevCamPos.copy(camera.position);
    _prevCamForward.copy(_camForward);
    this.prevFov = curFov;

    return dist > 11.0 || dotFwd < 0.72 || fovDelta > 6.5;
  }

  render(scene: THREE.Scene, camera: THREE.Camera, isStaticFrame = false): void {
    this.forceStaticFrame = isStaticFrame;
    this.anr.beginGpuTimer();
    const prevAutoReset = this.renderer.info.autoReset;

    try {
      if (!this.anrEnabled || this.fatalFboFallback || !this.sceneRT) {
        this.renderer.setRenderTarget(null);
        this.renderer.render(scene, camera);
        return;
      }

      const useTemporal = this.activeTemporal && Boolean(this.historyRTs) && Boolean(this.sceneDepthTex);
      const savedProj8 = camera.projectionMatrix.elements[8];
      const savedProj9 = camera.projectionMatrix.elements[9];

      // Compute unjittered current view-projection BEFORE applying Halton jitter
      camera.updateMatrixWorld();
      _curViewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      _curInvViewProj.copy(_curViewProj).invert();

      let jitterX = 0;
      let jitterY = 0;
      if (useTemporal && !this.forceStaticFrame) {
        const phase = this.frameIndex % HALTON_8.length;
        jitterX = HALTON_8[phase][0];
        jitterY = HALTON_8[phase][1];
        // Shift NDC projection by sub-pixel Halton sample in internal pixel coordinates
        camera.projectionMatrix.elements[8] = savedProj8 + (jitterX * 2) / this.internalWidth;
        camera.projectionMatrix.elements[9] = savedProj9 + (jitterY * 2) / this.internalHeight;
      }

      // 1. Render 3D scene into internal-resolution target (resets renderer.info.render at start)
      this.renderer.info.autoReset = true;
      this.renderer.setRenderTarget(this.sceneRT);
      this.renderer.clear();
      this.renderer.render(scene, camera);

      // Keep scene drawCalls & triangles intact across ANR reconstruction passes
      this.renderer.info.autoReset = false;

      // Immediately restore projection matrix so game/HUD never observes jitter offset
      camera.projectionMatrix.elements[8] = savedProj8;
      camera.projectionMatrix.elements[9] = savedProj9;

      let reconstructedTex: THREE.Texture = this.sceneRT.texture;

      // 2. Temporal Reconstruction pass (when enabled and supported)
      if (useTemporal && this.historyRTs && this.sceneDepthTex) {
        const isCut = this.detectCameraCut(camera);
        if (isCut) {
          this.invalidateTemporalHistory();
          // Re-latch prev camera pose immediately so the next frame has valid history
          _prevCamPos.copy(camera.position);
          _camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
          _prevCamForward.copy(_camForward);
          this.prevFov = (camera as THREE.PerspectiveCamera).fov ?? 58;
          this.hasPrevCamera = true;
        }

        const readIdx = 1 - this.historyWriteIdx;
        const readRT = this.historyRTs[readIdx];
        const writeRT = this.historyRTs[this.historyWriteIdx];

        if (this.historyValid) {
          _reprojMatrix.multiplyMatrices(_prevViewProj, _curInvViewProj);
        } else {
          _reprojMatrix.identity();
        }

        // Optional future neural reconstruction hook slot
        const neuralHook = this.anr.getNeuralHook();
        let hookResult: THREE.Texture | null = null;
        if (neuralHook && neuralHook.isReady()) {
          hookResult = neuralHook.processFrame({
            colorTexture: this.sceneRT.texture,
            depthTexture: this.sceneDepthTex,
            internalWidth: this.internalWidth,
            internalHeight: this.internalHeight,
            displayWidth: this.displayWidth,
            displayHeight: this.displayHeight,
            jitterX,
            jitterY,
            reprojMatrix: _reprojMatrix,
            historyValid: this.historyValid,
          });
        }

        if (hookResult) {
          reconstructedTex = hookResult;
        } else {
          this.temporalMat.uniforms.tCurrent.value = this.sceneRT.texture;
          this.temporalMat.uniforms.tHistory.value = readRT.texture;
          this.temporalMat.uniforms.tDepth.value = this.sceneDepthTex;
          this.temporalMat.uniforms.uJitterUv.value.set(
            jitterX / this.internalWidth,
            jitterY / this.internalHeight
          );
          this.temporalMat.uniforms.uReprojMatrix.value.copy(_reprojMatrix);
          this.temporalMat.uniforms.uHistoryValid.value = this.historyValid ? 1.0 : 0.0;

          this.fsQuad.material = this.temporalMat;
          this.renderer.setRenderTarget(writeRT);
          this.fsQuad.render(this.renderer);

          reconstructedTex = writeRT.texture;
          this.historyWriteIdx = 1 - this.historyWriteIdx;
          this.historyValid = true;
          this.historyAgeFrames = Math.min(9999, this.historyAgeFrames + 1);
        }

        _prevViewProj.copy(_curViewProj);
      }

      // 3. Final ANR Spatial Super-Resolution + Edge-Aware Sharpening + Tone Mapping + sRGB Output (1 pass to screen)
      this.spatialMat.uniforms.tInput.value = reconstructedTex;
      this.spatialMat.uniforms.uSharpness.value = this.sharpness;
      this.spatialMat.uniforms.uApplyEdgeAA.value =
        this.aaEnabled && !useTemporal && this.activeMsaa === 0 ? 1.0 : 0.0;
      this.spatialMat.uniforms.toneMappingExposure.value = this.renderer.toneMappingExposure;

      this.fsQuad.material = this.spatialMat;
      this.renderer.setRenderTarget(null);
      this.fsQuad.render(this.renderer);

      this.frameIndex += 1;
    } catch (err) {
      // Automatic fallback if driver rejects FBO / DepthTexture configuration
      console.warn('ANR pipeline fell back to direct render:', err);
      this.fatalFboFallback = true;
      this.activeMode = 'bypass';
      this.activeTemporal = false;
      this.disposeRenderTargets();
      this.renderer.info.autoReset = true;
      this.renderer.setRenderTarget(null);
      this.renderer.render(scene, camera);
    } finally {
      this.renderer.info.autoReset = prevAutoReset;
      this.anr.endGpuTimer();
    }
  }

  getStatus(): AnrPipelineStatusSnapshot {
    const bytesPerPixel = this.anr.capabilities.halfFloatSupported ? 8 : 4;
    const rtCount =
      (this.sceneRT ? (this.activeMsaa > 1 ? this.activeMsaa : 1) : 0) +
      (this.historyRTs ? 2 : 0);
    const depthBytes = this.sceneDepthTex ? 4 : 0;
    const estBytes =
      this.internalWidth * this.internalHeight * (rtCount * bytesPerPixel + depthBytes);
    return {
      mode: this.activeMode,
      internalWidth: this.internalWidth,
      internalHeight: this.internalHeight,
      displayWidth: this.displayWidth,
      displayHeight: this.displayHeight,
      temporalActive: this.activeTemporal,
      historyValid: this.historyValid,
      historyAgeFrames: this.historyAgeFrames,
      cutResetsCount: this.cutResetsCount,
      msaaSamples: this.activeMsaa,
      estRtMemoryMb: Math.round((estBytes / 1048576) * 100) / 100,
    };
  }

  private disposeSceneRT(): void {
    if (this.sceneDepthTex) {
      this.sceneDepthTex.dispose();
      this.sceneDepthTex = null;
    }
    if (this.sceneRT) {
      this.sceneRT.dispose();
      this.sceneRT = null;
    }
  }

  private disposeHistoryRTs(): void {
    if (this.historyRTs) {
      this.historyRTs[0].dispose();
      this.historyRTs[1].dispose();
      this.historyRTs = null;
    }
  }

  private disposeRenderTargets(): void {
    this.disposeSceneRT();
    this.disposeHistoryRTs();
  }

  dispose(): void {
    this.disposeRenderTargets();
    this.temporalMat.dispose();
    this.spatialMat.dispose();
    this.fsQuad.dispose();
  }
}
