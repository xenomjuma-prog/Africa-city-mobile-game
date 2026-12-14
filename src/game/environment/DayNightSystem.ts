import * as THREE from 'three';
import type { GraphicsQuality, TimePeriod, WeatherMode } from '../types';

export interface WetSurfaceBinding {
  mat: THREE.MeshStandardMaterial;
  dryRoughness: number;
  wetRoughness: number;
  dryMetalness: number;
  wetMetalness: number;
  dryEnvIntensity: number;
  wetEnvIntensity: number;
  dryColorHex: number;
  wetTintFactor: number; // e.g. 0.72 darkens damp asphalt naturally
}

/**
 * Generates a realistic outdoor equatorial sky + sun + cloud + warm horizon + red-earth ground
 * PMREM environment map once at startup (zero per-frame runtime cost).
 * Produces authentic sunlit blue-sky & horizon reflections across glass skyscrapers, vehicle
 * clearcoat, chrome trim, trains, aircraft, ocean water, and wet rain puddles.
 */
export function createEquatorialEnvironmentTexture(
  renderer: THREE.WebGLRenderer
): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  const temps: Array<{ dispose: () => void }> = [];

  // Gradient hemisphere dome (sky zenith -> crisp horizon -> terracotta earth bounce)
  const domeGeo = new THREE.SphereGeometry(48, 24, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 zenith = vec3(0.24, 0.56, 0.96);
        vec3 midSky = vec3(0.56, 0.78, 0.99);
        vec3 horizon = vec3(1.12, 1.08, 1.02);
        vec3 groundWarm = vec3(0.42, 0.34, 0.27);
        vec3 groundDeep = vec3(0.18, 0.16, 0.14);

        vec3 col;
        if (d.y >= 0.0) {
          float t1 = smoothstep(0.0, 0.22, d.y);
          float t2 = pow(clamp(d.y, 0.0, 1.0), 0.58);
          col = mix(horizon, midSky, t1);
          col = mix(col, zenith, t2);
        } else {
          float tg = smoothstep(0.0, 0.45, -d.y);
          col = mix(horizon * 0.58, groundWarm, smoothstep(0.0, 0.18, -d.y));
          col = mix(col, groundDeep, tg);
        }

        // Bright equatorial sun disc + warm Mie specular lobe for crisp clearcoat highlights
        vec3 sunDir = normalize(vec3(0.48, 0.74, 0.46));
        float sd = max(dot(d, sunDir), 0.0);
        col += vec3(3.6, 3.25, 2.7) * smoothstep(0.96, 0.996, sd);
        col += vec3(1.15, 0.96, 0.76) * pow(sd, 10.0) * 0.55;

        // Subtle cool opposite sky-fill bounce lobe (helps chrome & windows pop on shaded sides)
        vec3 fillDir = normalize(vec3(-0.62, 0.36, -0.52));
        float fd = max(dot(d, fillDir), 0.0);
        col += vec3(0.55, 0.76, 1.05) * pow(fd, 5.0) * 0.42;

        // Soft skyline silhouette bounce band just above horizon
        float band = exp(-abs(d.y - 0.03) * 28.0);
        float bldg = step(0.35, fract(sin(floor(atan(d.z, d.x) * 14.0) * 91.7) * 437.5));
        col = mix(col, vec3(0.58, 0.62, 0.68), band * bldg * 0.35);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  temps.push(domeGeo, domeMat);
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // Soft sunlit cumulus bounce cards overhead (creates natural elongated automotive reflections)
  const cloudGeo = new THREE.PlaneGeometry(24, 9);
  const cloudMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.85, 1.82, 1.76),
    side: THREE.DoubleSide,
  });
  temps.push(cloudGeo, cloudMat);
  const cards: Array<[number, number, number, number]> = [
    [-16, 26, 14, 0.4],
    [18, 28, -12, -0.5],
    [4, 30, 20, 0.15],
    [-20, 24, -18, 0.8],
  ];
  for (const [cx, cy, cz, ry] of cards) {
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    m.position.set(cx, cy, cz);
    m.lookAt(0, 0, 0);
    m.rotation.z = ry;
    envScene.add(m);
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0.032);
  pmrem.dispose();
  for (const t of temps) t.dispose();
  return envRT;
}

const _zenith = new THREE.Color();
const _horizon = new THREE.Color();
const _sunColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();
const _fillColor = new THREE.Color();
const _tmpColor = new THREE.Color();
const _dryColor = new THREE.Color();

// Palette keyframes tuned for crisp equatorial Nairobi daylight, glowing amber dusk & readable starry nights
const SKY_NIGHT_Z = new THREE.Color(0x050a15);
const SKY_NIGHT_H = new THREE.Color(0x162238);
const SKY_DAWN_Z = new THREE.Color(0x213d69);
const SKY_DAWN_H = new THREE.Color(0xf6a35c);
const SKY_DAY_Z = new THREE.Color(0x1f64ad);
const SKY_DAY_H = new THREE.Color(0xcce2f5);
const SKY_DUSK_Z = new THREE.Color(0x212c54);
const SKY_DUSK_H = new THREE.Color(0xd98057);
const SKY_RAIN_Z = new THREE.Color(0x3a4754);
const SKY_RAIN_H = new THREE.Color(0x7c8b99);

export class DayNightSystem {
  public timeHours = 9.8; // Crisp golden equatorial morning on start
  public autoCycle = true;
  public weather: WeatherMode = 'clear';
  public nightFactor = 0;
  public wetness = 0; // Smooth 0..1 dampness factor for wet-road reflections
  public recommendedExposure = 1.08;

  private readonly sunLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly skyMesh: THREE.Mesh;
  private readonly skyUniforms: {
    uZenith: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunGlow: { value: number };
    uTime: { value: number };
    uNight: { value: number };
    uRain: { value: number };
    uCloudMix: { value: number };
    uGolden: { value: number };
  };
  private readonly nightPointLights: THREE.PointLight[] = [];
  private readonly nearestLampIndices: [number, number, number, number] = [-1, -1, -1, -1];
  private readonly rainMesh: THREE.InstancedMesh;
  private readonly splashMesh: THREE.InstancedMesh;
  private readonly maxRainCount = 280;
  private readonly maxSplashCount = 72;
  private activeRainCount = 180;
  private activeSplashCount = 36;
  private activePointLightCount = 2;
  private wetReflectionsEnabled = true;
  private envIntensityMultiplier = 1.0;
  private shadowFrustumHalf = 60;
  private currentQuality: GraphicsQuality | null = null;
  private readonly rainOffsets: Float32Array;
  private readonly splashData: Float32Array; // [dx, dz, phase] per ring
  private readonly rainDummy = new THREE.Object3D();
  private readonly fog: THREE.FogExp2;
  private readonly streetlightPositions: THREE.Vector3[];
  private readonly nightEmissives: Array<{ mat: THREE.MeshStandardMaterial; maxIntensity: number }>;
  private readonly wetSurfaces: WetSurfaceBinding[] = [];
  private readonly puddleMats: Array<{ mat: THREE.MeshStandardMaterial; maxOpacity: number }> = [];
  private readonly lampPoolMats: Array<{ mat: THREE.MeshBasicMaterial; maxOpacity: number }> = [];
  private readonly scene: THREE.Scene;
  private readonly isSoftwareGl: boolean;
  private mobileConstrained = false;
  private indoorMode = false;
  private readonly indoorLight: THREE.PointLight;
  private readonly indoorFillLight: THREE.PointLight;
  private elapsedSec = 0;

  constructor(
    scene: THREE.Scene,
    streetlightPositions: THREE.Vector3[],
    nightEmissives: Array<{ mat: THREE.MeshStandardMaterial; maxIntensity: number }>,
    isSoftwareGl: boolean
  ) {
    this.scene = scene;
    this.streetlightPositions = streetlightPositions;
    this.nightEmissives = nightEmissives;
    this.isSoftwareGl = isSoftwareGl;

    // 1. Horizon-matched exponential atmospheric fog
    this.fog = new THREE.FogExp2(0xcce2f5, 0.0024);
    scene.fog = this.fog;
    scene.background = new THREE.Color(0xcce2f5);

    // 2. Warm equatorial sun key light (single texel-snapped dynamic shadow caster)
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.45);
    this.sunLight.position.set(55, 78, 42);
    this.sunLight.castShadow = !isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 230;
    const d = this.shadowFrustumHalf;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.032;
    this.sunLight.shadow.radius = 2.2;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // 3. Cool sky / warm golden-hour rim fill directional light (no shadow)
    this.fillLight = new THREE.DirectionalLight(0xa3c9ee, 0.52);
    this.fillLight.position.set(-48, 34, -56);
    scene.add(this.fillLight);

    // 4. Cool sky / warm East African red-earth ground hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0x9ec9f2, 0x765c45, 0.88);
    scene.add(this.hemiLight);

    // 5. Atmospheric Sky Dome: Rayleigh gradient, Mie sun glow, procedural drifting clouds, moon & stars
    this.skyUniforms = {
      uZenith: { value: SKY_DAY_Z.clone() },
      uHorizon: { value: SKY_DAY_H.clone() },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
      uSunGlow: { value: 1.0 },
      uTime: { value: 0 },
      uNight: { value: 0 },
      uRain: { value: 0 },
      uCloudMix: { value: 1.0 },
      uGolden: { value: 0.15 },
    };
    const skyGeo = new THREE.SphereGeometry(1550, 28, 18);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform float uSunGlow;
        uniform float uTime;
        uniform float uNight;
        uniform float uRain;
        uniform float uCloudMix;
        uniform float uGolden;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.54));

          // Warm golden-hour equatorial horizon haze band (photographic balance)
          float horizonBand = exp(-h * 8.2);
          vec3 sunDir = normalize(uSunDir);
          float sunDot = max(dot(dir, sunDir), 0.0);
          col += vec3(0.96, 0.56, 0.28) * horizonBand * uGolden * (0.12 + 0.24 * pow(sunDot, 3.0)) * (1.0 - uRain * 0.75);

          // Sun disc + soft Mie atmospheric halo
          float disc = smoothstep(0.9974, 0.9993, sunDot);
          float innerHalo = pow(sunDot, 72.0) * 0.44;
          float outerHalo = pow(sunDot, 11.0) * (0.18 + uGolden * 0.16);
          vec3 sunTint = mix(vec3(1.0, 0.95, 0.84), vec3(1.0, 0.72, 0.44), uGolden * 0.75);
          col += sunTint * (disc * 1.65 + innerHalo + outerHalo) * uSunGlow;

          // Subtle night moon + crisp pinpoint equatorial starfield
          if (uNight > 0.05 && h > 0.02) {
            vec3 moonDir = normalize(vec3(-0.48, 0.68, -0.34));
            float mDot = max(dot(dir, moonDir), 0.0);
            float mDisc = smoothstep(0.9984, 0.9993, mDot);
            float mHalo = pow(mDot, 28.0) * 0.22;
            col += vec3(0.76, 0.86, 1.0) * (mDisc * 1.35 + mHalo) * uNight * (1.0 - uRain * 0.85);

            // Project unit-sphere direction into equirectangular star grid with circular radial falloff
            float lon = atan(dir.z, dir.x);
            float lat = asin(clamp(dir.y, -1.0, 1.0));
            vec2 starUv = vec2(lon * 42.0, lat * 42.0);
            vec2 starCell = floor(starUv);
            vec2 starLocal = fract(starUv) - 0.5;
            float sv = hash21(starCell);
            if (sv > 0.955) {
              vec2 jitter = vec2(hash21(starCell + 17.3) - 0.5, hash21(starCell + 53.7) - 0.5) * 0.52;
              float distToStar = length(starLocal - jitter);
              float starRadius = mix(0.055, 0.115, (sv - 0.955) / 0.045);
              float starDot = 1.0 - smoothstep(starRadius * 0.25, starRadius, distToStar);
              float twinkle = 0.72 + 0.28 * sin(uTime * 2.1 + sv * 140.0);
              float starVis = smoothstep(0.07, 0.32, h) * uNight * (1.0 - uRain * 0.9);
              vec3 starTint = mix(vec3(0.84, 0.91, 1.0), vec3(1.0, 0.93, 0.82), fract(sv * 73.1));
              col += starTint * starDot * twinkle * starVis * (0.65 + (sv - 0.955) * 12.0);
            }
          }

          // 4-octave layered volumetric-style clouds (high cirrus wisps + sunlit self-shaded cumulus)
          if (uCloudMix > 0.01 && dir.y > 0.025) {
            float fadeEdge = smoothstep(0.025, 0.2, dir.y);

            // High-altitude thin cirrus wisps (2 octaves)
            vec2 ciUv = dir.xz / (dir.y + 0.16) * 2.1;
            ciUv.x += uTime * 0.022;
            ciUv.y += uTime * 0.005;
            float ci = vnoise(vec2(ciUv.x * 1.9, ciUv.y * 0.65)) * 0.65
                     + vnoise(vec2(ciUv.x * 3.8 + 5.1, ciUv.y * 1.4 - 2.3)) * 0.35;
            float cirrus = smoothstep(0.58, 0.88, ci) * fadeEdge * (1.0 - uRain * 0.75) * (1.0 - uNight * 0.82);
            vec3 cirrusCol = mix(vec3(0.95, 0.97, 1.0), vec3(1.0, 0.8, 0.62), uGolden * 0.9);
            col = mix(col, cirrusCol, cirrus * 0.28 * uCloudMix);

            // Main equatorial cumulus bank (4-octave fBm + directional sun-side self-shadowing)
            vec2 cuv = dir.xz / (dir.y + 0.23) * 1.32;
            cuv.x += uTime * 0.013;
            cuv.y -= uTime * 0.0055;
            float n1 = vnoise(cuv);
            float n2 = vnoise(cuv * 2.15 + vec2(4.2, -1.7));
            float n3 = vnoise(cuv * 4.45 + vec2(-2.9, 6.1));
            float n4 = vnoise(cuv * 8.6 + vec2(7.3, 3.4));
            float fbm = n1 * 0.52 + n2 * 0.27 + n3 * 0.14 + n4 * 0.07;

            // Sample slightly toward sun for convincing volumetric light/shadow underside relief
            vec2 sunStep = sunDir.xz * 0.16;
            float nSun = vnoise(cuv + sunStep) * 0.65 + vnoise((cuv + sunStep) * 2.15 + vec2(4.2, -1.7)) * 0.35;
            float selfLit = clamp(0.55 + (fbm - nSun) * 2.4, 0.0, 1.0);

            float coverage = mix(0.55, 0.3, uRain);
            float cloud = smoothstep(coverage, coverage + 0.26, fbm);
            float silverLining = pow(sunDot, 12.0) * (1.0 - cloud * 0.45) * 0.48 * (1.0 - uNight);

            vec3 dayTop = mix(vec3(0.98, 0.98, 1.0), vec3(1.0, 0.84, 0.64), uGolden * 0.85);
            vec3 dayBase = mix(vec3(0.71, 0.77, 0.85), vec3(0.68, 0.5, 0.46), uGolden * 0.75);
            vec3 rainTop = vec3(0.62, 0.67, 0.72);
            vec3 rainBase = vec3(0.34, 0.39, 0.45);
            vec3 nightCol = vec3(0.1, 0.14, 0.22);

            vec3 topC = mix(dayTop, rainTop, uRain * 0.84);
            vec3 baseC = mix(dayBase, rainBase, uRain * 0.88);
            vec3 cCol = mix(baseC, topC, selfLit);
            cCol = mix(cCol, nightCol, uNight * 0.9);
            cCol += sunTint * silverLining * (1.0 - uRain * 0.65);

            float density = cloud * fadeEdge * uCloudMix * mix(0.72, 0.88, uRain);
            col = mix(col, cCol, density);
          }

          // Subtle warm urban horizon glow at night (Mji Mkuu skyline bounce)
          col += vec3(0.28, 0.17, 0.08) * exp(-h * 9.5) * uNight * 0.45;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.renderOrder = -1000;
    this.skyMesh.frustumCulled = false;
    scene.add(this.skyMesh);

    // 6. Pool of 4 dynamic warm streetlight PointLights tracking closest lamps to player at night
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffbd59, 0, 30, 1.55);
      pl.castShadow = false;
      pl.visible = false;
      scene.add(pl);
      this.nightPointLights.push(pl);
    }

    // Dedicated warm interior key + soft bounce lights (active only while indoors)
    this.indoorLight = new THREE.PointLight(0xffe6bd, 0, 28, 1.12);
    this.indoorLight.castShadow = false;
    this.indoorLight.visible = false;
    scene.add(this.indoorLight);

    this.indoorFillLight = new THREE.PointLight(0xd9ecff, 0, 24, 1.3);
    this.indoorFillLight.castShadow = false;
    this.indoorFillLight.visible = false;
    scene.add(this.indoorFillLight);

    // 7. Mobile-friendly instanced rain streaks
    const rainGeo = new THREE.BoxGeometry(0.032, 1.25, 0.032);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xd9e8f6,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, this.maxRainCount);
    this.rainMesh.count = this.activeRainCount;
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    this.rainOffsets = new Float32Array(this.maxRainCount * 3);
    for (let i = 0; i < this.maxRainCount; i++) {
      this.rainOffsets[i * 3] = (Math.random() - 0.5) * 46;
      this.rainOffsets[i * 3 + 1] = Math.random() * 24;
      this.rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 46;
    }
    scene.add(this.rainMesh);

    // 8. Instanced raindrop ground ripple rings (1 draw call, visible in rain on medium/high)
    const splashGeo = new THREE.RingGeometry(0.08, 0.16, 10);
    splashGeo.rotateX(-Math.PI / 2);
    const splashMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.splashMesh = new THREE.InstancedMesh(splashGeo, splashMat, this.maxSplashCount);
    this.splashMesh.count = this.activeSplashCount;
    this.splashMesh.frustumCulled = false;
    this.splashMesh.visible = false;
    this.splashData = new Float32Array(this.maxSplashCount * 3);
    for (let i = 0; i < this.maxSplashCount; i++) {
      this.splashData[i * 3] = (Math.random() - 0.5) * 28;
      this.splashData[i * 3 + 1] = (Math.random() - 0.5) * 28;
      this.splashData[i * 3 + 2] = Math.random();
    }
    scene.add(this.splashMesh);

    this.applyLighting(0, 0);
  }

  registerWetSurfaces(surfaces: ReadonlyArray<WetSurfaceBinding>): void {
    for (let i = 0; i < surfaces.length; i++) {
      this.wetSurfaces.push(surfaces[i]);
    }
    this.applyWetness();
  }

  registerLampPoolMaterial(mat: THREE.MeshBasicMaterial, maxOpacity = 0.36): void {
    this.lampPoolMats.push({ mat, maxOpacity });
  }

  registerPuddleMaterial(mat: THREE.MeshStandardMaterial, maxOpacity = 0.58): void {
    this.puddleMats.push({ mat, maxOpacity });
    this.applyWetness();
  }

  setMobileConstraint(constrained: boolean): void {
    this.mobileConstrained = constrained;
    if (constrained && this.sunLight.shadow.mapSize.x > 1024) {
      this.shadowFrustumHalf = 60;
      this.sunLight.shadow.radius = 2.0;
      this.updateShadowFrustum(1024);
    }
  }

  applyQuality(quality: GraphicsQuality): void {
    if (this.currentQuality === quality) return;
    this.currentQuality = quality;

    this.activeRainCount = quality === 'low' ? 96 : quality === 'medium' ? 180 : this.maxRainCount;
    this.rainMesh.count = this.activeRainCount;
    this.activeSplashCount = quality === 'low' ? 0 : quality === 'medium' ? 36 : this.maxSplashCount;
    this.splashMesh.count = this.activeSplashCount;
    if (this.activeSplashCount === 0) this.splashMesh.visible = false;

    this.activePointLightCount = quality === 'low' ? 0 : quality === 'medium' ? 2 : 4;
    this.wetReflectionsEnabled = quality !== 'low';
    this.envIntensityMultiplier = quality === 'low' ? 0.58 : quality === 'medium' ? 0.92 : 1.12;
    this.skyUniforms.uCloudMix.value = quality === 'low' ? 0.0 : quality === 'medium' ? 0.85 : 1.0;

    if (this.activePointLightCount < this.nightPointLights.length) {
      for (let k = this.activePointLightCount; k < this.nightPointLights.length; k++) {
        this.nightPointLights[k].visible = false;
      }
    }

    this.applyWetness();

    if (this.isSoftwareGl) {
      this.sunLight.castShadow = false;
      return;
    }

    if (quality === 'low') {
      this.sunLight.castShadow = false;
    } else if (quality === 'medium' || this.mobileConstrained) {
      this.sunLight.castShadow = true;
      this.shadowFrustumHalf = this.mobileConstrained && quality === 'high' ? 62 : 58;
      this.sunLight.shadow.radius = 1.9;
      this.updateShadowFrustum(1024);
    } else {
      this.sunLight.castShadow = true;
      this.shadowFrustumHalf = 74;
      this.sunLight.shadow.radius = 2.6;
      this.updateShadowFrustum(2048);
    }
  }

  setShadowQuality(shadowQuality: 'off' | 'medium' | 'high'): void {
    if (this.isSoftwareGl || shadowQuality === 'off') {
      this.sunLight.castShadow = false;
      return;
    }
    this.sunLight.castShadow = true;
    if (shadowQuality === 'high' && !this.mobileConstrained) {
      this.shadowFrustumHalf = 76;
      this.sunLight.shadow.radius = 2.6;
      this.updateShadowFrustum(2048);
    } else {
      this.shadowFrustumHalf = shadowQuality === 'high' ? 62 : 58;
      this.sunLight.shadow.radius = 1.9;
      this.updateShadowFrustum(1024);
    }
  }

  private updateShadowFrustum(mapSize: number): void {
    const cam = this.sunLight.shadow.camera;
    const d = this.shadowFrustumHalf;
    cam.left = -d;
    cam.right = d;
    cam.top = d;
    cam.bottom = -d;
    cam.updateProjectionMatrix();
    if (this.sunLight.shadow.mapSize.x !== mapSize || this.sunLight.shadow.mapSize.y !== mapSize) {
      this.sunLight.shadow.mapSize.set(mapSize, mapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  private viewDistanceScale = 1.0;

  setViewDistanceScale(scale: number): void {
    this.viewDistanceScale = THREE.MathUtils.clamp(scale, 0.62, 1.15);
  }

  setTime(hours: number): void {
    this.timeHours = ((hours % 24) + 24) % 24;
  }

  syncSkyPosition(focusX: number, focusZ: number): void {
    this.skyMesh.position.set(focusX, 0, focusZ);
  }

  setIndoorMode(indoor: boolean, centerX = 0, floorY = -40, centerZ = 0): void {
    this.indoorMode = indoor;
    this.indoorLight.visible = indoor;
    this.indoorFillLight.visible = indoor;
    if (indoor) {
      this.indoorLight.position.set(centerX, floorY + 3.65, centerZ);
      this.indoorLight.intensity = 42;
      this.indoorFillLight.position.set(centerX + 3.2, floorY + 2.4, centerZ - 2.8);
      this.indoorFillLight.intensity = 10;
    } else {
      this.indoorLight.intensity = 0;
      this.indoorFillLight.intensity = 0;
    }
    this.applyWetness();
  }

  getTimePeriod(): TimePeriod {
    const h = this.timeHours;
    if (h >= 5.5 && h < 12) return 'Morning';
    if (h >= 12 && h < 17) return 'Afternoon';
    if (h >= 17 && h < 20) return 'Evening';
    return 'Night';
  }

  getFormattedTime(): string {
    const totalMins = Math.floor(this.timeHours * 60);
    const hh = Math.floor(totalMins / 60) % 24;
    const mm = totalMins % 60;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  private applyWetness(): void {
    const w = this.wetReflectionsEnabled ? this.wetness : 0;
    for (let i = 0; i < this.wetSurfaces.length; i++) {
      const s = this.wetSurfaces[i];
      s.mat.roughness = THREE.MathUtils.lerp(s.dryRoughness, s.wetRoughness, w);
      s.mat.metalness = THREE.MathUtils.lerp(s.dryMetalness, s.wetMetalness, w);
      s.mat.envMapIntensity =
        THREE.MathUtils.lerp(s.dryEnvIntensity, s.wetEnvIntensity, w) *
        (0.75 + 0.25 * this.envIntensityMultiplier);
      _dryColor.setHex(s.dryColorHex);
      const darken = THREE.MathUtils.lerp(1.0, s.wetTintFactor, w);
      s.mat.color.setRGB(_dryColor.r * darken, _dryColor.g * darken, _dryColor.b * darken);
    }
    const puddleVis = w > 0.02 && !this.indoorMode;
    for (let i = 0; i < this.puddleMats.length; i++) {
      const p = this.puddleMats[i];
      p.mat.visible = puddleVis;
      p.mat.opacity = p.maxOpacity * Math.pow(w, 0.85);
      p.mat.envMapIntensity = (1.15 + w * 0.55) * (0.75 + 0.25 * this.envIntensityMultiplier);
    }
  }

  update(dt: number, focusX: number, focusZ: number, focusY = 0): void {
    this.elapsedSec += dt;
    this.skyUniforms.uTime.value = this.elapsedSec;

    if (this.autoCycle) {
      // 1 full 24h cycle ≈ 10 minutes real time
      this.timeHours = (this.timeHours + dt * 0.038) % 24;
    }

    // Smooth wet-surface transition (wets quickly in rain, dries gently after clearing)
    const targetWet = this.weather === 'rain' ? 1 : 0;
    const prevWet = this.wetness;
    const rate = targetWet > this.wetness ? 0.45 : 0.22;
    this.wetness = THREE.MathUtils.lerp(this.wetness, targetWet, Math.min(1, dt * rate));
    if (Math.abs(this.wetness - targetWet) < 0.004) this.wetness = targetWet;
    if (Math.abs(this.wetness - prevWet) > 0.001) {
      this.applyWetness();
    }

    this.skyMesh.position.set(focusX, 0, focusZ);
    this.applyLighting(focusX, focusZ, focusY);

    // Update instanced rain streaks & ground ripple splashes (hidden indoors)
    if (this.weather === 'rain' && !this.indoorMode) {
      this.rainMesh.visible = true;
      const gust = Math.sin(this.elapsedSec * 0.68) * 0.065 + Math.cos(this.elapsedSec * 1.43) * 0.025;
      const windX = 3.2 + gust * 22;
      const windZ = 1.9 + gust * 14;
      const slantX = 0.11 + gust * 0.85;
      const slantZ = 0.075 + gust * 0.55;
      for (let i = 0; i < this.activeRainCount; i++) {
        let rx = this.rainOffsets[i * 3] - windX * dt;
        let y = this.rainOffsets[i * 3 + 1] - dt * (26 + (i % 5) * 1.6);
        let rz = this.rainOffsets[i * 3 + 2] - windZ * dt;
        if (y < 0.2) y += 24;
        if (rx < -23) rx += 46;
        else if (rx > 23) rx -= 46;
        if (rz < -23) rz += 46;
        else if (rz > 23) rz -= 46;
        this.rainOffsets[i * 3] = rx;
        this.rainOffsets[i * 3 + 1] = y;
        this.rainOffsets[i * 3 + 2] = rz;
        this.rainDummy.position.set(focusX + rx, y, focusZ + rz);
        this.rainDummy.rotation.set(slantX, 0, slantZ);
        this.rainDummy.scale.set(1, 0.92 + (i % 4) * 0.14, 1);
        this.rainDummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, this.rainDummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;

      if (this.activeSplashCount > 0) {
        this.splashMesh.visible = true;
        for (let i = 0; i < this.activeSplashCount; i++) {
          let ph = this.splashData[i * 3 + 2] + dt * 2.6;
          if (ph >= 1) {
            ph -= 1;
            this.splashData[i * 3] = (Math.random() - 0.5) * 28;
            this.splashData[i * 3 + 1] = (Math.random() - 0.5) * 28;
          }
          this.splashData[i * 3 + 2] = ph;
          const sc = 0.4 + ph * 2.1;
          this.rainDummy.position.set(
            focusX + this.splashData[i * 3],
            0.045,
            focusZ + this.splashData[i * 3 + 1]
          );
          this.rainDummy.rotation.set(0, 0, 0);
          this.rainDummy.scale.set(sc, 1, sc);
          this.rainDummy.updateMatrix();
          this.splashMesh.setMatrixAt(i, this.rainDummy.matrix);
        }
        this.splashMesh.instanceMatrix.needsUpdate = true;
      }
    } else {
      if (this.rainMesh.visible) this.rainMesh.visible = false;
      if (this.splashMesh.visible) this.splashMesh.visible = false;
    }
  }

  private applyLighting(focusX: number, focusZ: number, focusY = 0): void {
    const h = this.timeHours;
    if (h >= 5 && h < 7.5) {
      const t = THREE.MathUtils.smoothstep((h - 5) / 2.5, 0, 1);
      _zenith.copy(SKY_NIGHT_Z).lerp(SKY_DAWN_Z, t);
      _horizon.copy(SKY_NIGHT_H).lerp(SKY_DAWN_H, t);
    } else if (h >= 7.5 && h < 10.2) {
      const t = THREE.MathUtils.smoothstep((h - 7.5) / 2.7, 0, 1);
      _zenith.copy(SKY_DAWN_Z).lerp(SKY_DAY_Z, t);
      _horizon.copy(SKY_DAWN_H).lerp(SKY_DAY_H, t);
    } else if (h >= 10.2 && h < 16.2) {
      _zenith.copy(SKY_DAY_Z);
      _horizon.copy(SKY_DAY_H);
    } else if (h >= 16.2 && h < 18.9) {
      const t = THREE.MathUtils.smoothstep((h - 16.2) / 2.7, 0, 1);
      _zenith.copy(SKY_DAY_Z).lerp(SKY_DUSK_Z, t);
      _horizon.copy(SKY_DAY_H).lerp(SKY_DUSK_H, t);
    } else if (h >= 18.9 && h < 20.8) {
      const t = THREE.MathUtils.smoothstep((h - 18.9) / 1.9, 0, 1);
      _zenith.copy(SKY_DUSK_Z).lerp(SKY_NIGHT_Z, t);
      _horizon.copy(SKY_DUSK_H).lerp(SKY_NIGHT_H, t);
    } else {
      _zenith.copy(SKY_NIGHT_Z);
      _horizon.copy(SKY_NIGHT_H);
    }

    // Equatorial sun arc: rises east (+X) at 06:00, high zenith ~12:30, sets west (-X) at 19:00
    const dayPhase = ((h - 6) / 13) * Math.PI;
    const sunElev = Math.sin(dayPhase);
    const sunX = Math.cos(dayPhase) * 94;
    const sunY = Math.max(14, Math.abs(sunElev) * 98);
    const sunZ = 34;

    const isDay = h >= 5.5 && h <= 19.5;
    const dayStrength = isDay ? THREE.MathUtils.clamp(sunElev * 1.48 + 0.24, 0, 1) : 0;
    this.nightFactor = THREE.MathUtils.clamp(1 - dayStrength * 1.25, 0, 1);
    const golden = isDay
      ? Math.pow(1 - THREE.MathUtils.clamp(Math.abs(sunElev) * 1.65, 0, 1), 1.25)
      : 0;

    // Rain overcast blending
    const rainMix = this.weather === 'rain' ? 0.64 : 0;
    if (rainMix > 0) {
      _zenith.lerp(SKY_RAIN_Z, rainMix * (1 - this.nightFactor * 0.48));
      _horizon.lerp(SKY_RAIN_H, rainMix * (1 - this.nightFactor * 0.48));
    }

    this.skyUniforms.uZenith.value.copy(_zenith);
    this.skyUniforms.uHorizon.value.copy(_horizon);
    this.skyUniforms.uSunDir.value.set(sunX, isDay ? sunElev * 96 : -22, sunZ).normalize();
    this.skyUniforms.uSunGlow.value = isDay ? 1 - rainMix * 0.85 : 0.0;
    this.skyUniforms.uNight.value = this.nightFactor;
    this.skyUniforms.uRain.value = this.weather === 'rain' ? 1.0 : 0.0;
    this.skyUniforms.uGolden.value = golden;

    if (this.indoorMode) {
      this.fog.color.setHex(0x141210);
      this.fog.density = 0.0007;
      (this.scene.background as THREE.Color).setHex(0x141210);
    } else {
      this.fog.color.copy(_horizon);
      const baseFog =
        this.weather === 'rain'
          ? 0.00165
          : 0.0004 + golden * 0.00012 + this.nightFactor * 0.00018;
      const altitudeRelief = 1 - THREE.MathUtils.clamp((focusY - 12) / 140, 0, 0.44);
      this.fog.density = (baseFog * altitudeRelief) / Math.max(0.65, this.viewDistanceScale);
      (this.scene.background as THREE.Color).copy(_horizon);
    }

    // Texel-snap shadow camera target so shadows don't shimmer while player walks/drives!
    const mapRes = Math.max(512, this.sunLight.shadow.mapSize.x || 1024);
    const texelWorld = (this.shadowFrustumHalf * 2) / mapRes;
    const snapX = Math.round(focusX / texelWorld) * texelWorld;
    const snapZ = Math.round(focusZ / texelWorld) * texelWorld;

    if (isDay) {
      _sunColor.setHex(0xfff5e4).lerp(_tmpColor.setHex(0xffa764), golden * 0.58);
      this.sunLight.color.copy(_sunColor);
      this.sunLight.intensity = (0.88 + dayStrength * 1.8) * (1 - rainMix * 0.44);
      this.sunLight.position.set(snapX + sunX * 0.72, sunY, snapZ + sunZ * 0.72);
    } else {
      this.sunLight.color.setHex(0x8db6ec);
      this.sunLight.intensity = 0.72 * (1 - rainMix * 0.25);
      this.sunLight.position.set(snapX - 46, 68, snapZ - 32);
    }
    this.sunLight.target.position.set(snapX, 0, snapZ);
    this.sunLight.target.updateMatrixWorld();

    // Rich warm/cool bounce hemisphere & rim light contrast
    _hemiSky
      .setHex(0x9dcdf5)
      .lerp(_tmpColor.setHex(0xf2ba8c), golden * 0.38)
      .lerp(_tmpColor.setHex(0x2d4772), this.nightFactor);
    _hemiGround
      .setHex(0x7c6148)
      .lerp(_tmpColor.setHex(0x6e4730), golden * 0.35)
      .lerp(_tmpColor.setHex(0x272b3a), this.nightFactor);
    this.hemiLight.color.copy(_hemiSky);
    this.hemiLight.groundColor.copy(_hemiGround);
    this.hemiLight.intensity = this.indoorMode
      ? 0.78
      : (0.48 + (1 - this.nightFactor) * 0.52) * (1 - rainMix * 0.12);

    _fillColor
      .setHex(0x9cc4ec)
      .lerp(_tmpColor.setHex(0x889bc8), golden * 0.45)
      .lerp(_tmpColor.setHex(0x4f6894), this.nightFactor);
    this.fillLight.color.copy(_fillColor);
    this.fillLight.intensity = this.indoorMode ? 0.28 : 0.30 + (1 - this.nightFactor) * 0.32;

    // Reflections scale gracefully with outdoor PMREM, time-of-day, rain wetness & quality preset
    const baseEnv = this.indoorMode
      ? 0.34
      : 0.30 + (1 - this.nightFactor) * 0.56 + this.wetness * 0.2;
    this.scene.environmentIntensity = baseEnv * this.envIntensityMultiplier;

    // Natural photographic exposure adaptation (balanced ACES Filmic — never blown out or neon)
    this.recommendedExposure = this.indoorMode
      ? 1.08
      : 1.04 + golden * 0.045 + this.nightFactor * 0.12 - rainMix * 0.035;

    // Streetlight & window emissive ramp at dusk/night
    for (let i = 0; i < this.nightEmissives.length; i++) {
      const item = this.nightEmissives[i];
      item.mat.emissiveIntensity = item.maxIntensity * this.nightFactor;
    }

    // Warm streetlight ground illumination pools fade in cleanly at dusk/night (boosted slightly on wet roads!)
    const poolStrength = THREE.MathUtils.clamp((this.nightFactor - 0.12) / 0.88, 0, 1);
    const wetBoost = 1 + this.wetness * 0.35;
    for (let i = 0; i < this.lampPoolMats.length; i++) {
      const lp = this.lampPoolMats[i];
      lp.mat.opacity = lp.maxOpacity * poolStrength * wetBoost;
      lp.mat.visible = poolStrength > 0.01 && !this.indoorMode;
    }

    // Move pooled warm PointLights to up to 4 nearest streetlights at dusk/night (zero GC)
    const usePointLights =
      !this.indoorMode &&
      this.activePointLightCount > 0 &&
      this.nightFactor > 0.18 &&
      this.streetlightPositions.length > 0;
    if (usePointLights) {
      let i0 = -1, i1 = -1, i2 = -1, i3 = -1;
      let d0 = Infinity, d1 = Infinity, d2 = Infinity, d3 = Infinity;
      for (let i = 0; i < this.streetlightPositions.length; i++) {
        const p = this.streetlightPositions[i];
        const dx = p.x - focusX;
        const dz = p.z - focusZ;
        const ds = dx * dx + dz * dz;
        if (ds < d0) {
          d3 = d2; i3 = i2;
          d2 = d1; i2 = i1;
          d1 = d0; i1 = i0;
          d0 = ds; i0 = i;
        } else if (ds < d1) {
          d3 = d2; i3 = i2;
          d2 = d1; i2 = i1;
          d1 = ds; i1 = i;
        } else if (ds < d2) {
          d3 = d2; i3 = i2;
          d2 = ds; i2 = i;
        } else if (ds < d3) {
          d3 = ds; i3 = i;
        }
      }
      this.nearestLampIndices[0] = i0;
      this.nearestLampIndices[1] = i1;
      this.nearestLampIndices[2] = i2;
      this.nearestLampIndices[3] = i3;
      const intensity = this.nightFactor * (30 + this.wetness * 8);
      for (let k = 0; k < this.nightPointLights.length; k++) {
        const pl = this.nightPointLights[k];
        const idx = k < this.activePointLightCount ? this.nearestLampIndices[k] : -1;
        if (idx >= 0) {
          pl.visible = true;
          pl.position.copy(this.streetlightPositions[idx]);
          pl.intensity = intensity;
        } else {
          pl.visible = false;
        }
      }
    } else {
      for (let k = 0; k < this.nightPointLights.length; k++) {
        this.nightPointLights[k].visible = false;
      }
    }
  }

  dispose(): void {
    this.sunLight.shadow.map?.dispose();
    this.sunLight.shadow.map = null;
    this.skyMesh.geometry.dispose();
    (this.skyMesh.material as THREE.Material).dispose();
    this.rainMesh.geometry.dispose();
    (this.rainMesh.material as THREE.Material).dispose();
    this.splashMesh.geometry.dispose();
    (this.splashMesh.material as THREE.Material).dispose();
  }
}
