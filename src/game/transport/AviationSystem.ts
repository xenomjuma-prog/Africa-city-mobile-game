import * as THREE from 'three';
import { CollisionSystem, hillHeightAt } from '../physics/CollisionSystem';
import type {
  GraphicsQuality,
  MiniMapEntity,
  NearbyInteraction,
  TransportCameraMode,
  TransportHudState,
} from '../types';
import {
  AIRCRAFT_MODELS,
  AIRCRAFT_SPAWNS,
  AIRPORTS,
  AIRSPACE_HALF_EXTENT,
  AIRSPACE_MAX_ALTITUDE,
  HELICOPTER_MODELS,
  HELIPADS,
  type AircraftModelSpec,
  type HelicopterModelSpec,
} from './TransportCatalog';

export interface AviationInput {
  /** -1 left .. +1 right (yaw/bank) */
  steer: number;
  /** -1 back .. +1 forward (helicopter forward/back; plane optional throttle nudge) */
  forward: number;
  /** True while holding climb / pitch-up */
  climb: boolean;
  /** True while holding descend / pitch-down */
  descend: boolean;
  /** True while increasing aeroplane throttle */
  throttleUp: boolean;
  /** True while decreasing aeroplane throttle */
  throttleDown: boolean;
  /** True while holding wheel/air brake */
  brake: boolean;
}

export interface AviationAudioState {
  active: boolean;
  kind: 'helicopter' | 'jet' | 'turboprop' | 'none';
  rpm: number; // 0..1
  throttle: number; // 0..1
  speedMs: number;
}

export interface FlightLandingEvent {
  aircraftId: string;
  kind: 'helicopter' | 'aeroplane';
  airportId: 'mkia' | 'pwani_strip' | null;
  helipadId: string | null;
}

interface HelicopterUnit {
  id: string;
  kind: 'helicopter';
  model: HelicopterModelSpec;
  homePadId: string;
  homeX: number;
  homeY: number;
  homeZ: number;
  group: THREE.Group;
  mainRotor: THREE.Group;
  rotorDiscMat: THREE.MeshBasicMaterial;
  tailRotor: THREE.Group;
  strobeMat: THREE.MeshStandardMaterial;
  landingMat: THREE.MeshStandardMaterial;
  shadow: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  rpm: number; // 0..1
  grounded: boolean;
  peakAltitude: number;
}

interface AeroplaneUnit {
  id: string;
  kind: 'aeroplane';
  model: AircraftModelSpec;
  airportId: 'mkia' | 'pwani_strip';
  gateLabel: string;
  homeX: number;
  homeZ: number;
  homeYaw: number;
  group: THREE.Group;
  spinners: THREE.Object3D[];
  propDiscMats: THREE.MeshBasicMaterial[];
  thrustGlowMats: THREE.MeshBasicMaterial[];
  gearGroups: THREE.Group[];
  strobeMat: THREE.MeshStandardMaterial;
  landingMat: THREE.MeshStandardMaterial;
  shadow: THREE.Mesh;
  pos: THREE.Vector3;
  speedMs: number;
  verticalSpeedMs: number;
  throttle: number; // 0..1
  yaw: number;
  pitch: number;
  roll: number;
  gearTargetDown: boolean;
  gearProgress: number; // 1 = down, 0 = retracted
  grounded: boolean;
  peakAltitude: number;
  groundOffsetY: number;
}

type ActiveUnit = HelicopterUnit | AeroplaneUnit;

const FLIGHT_CAMERA_MODES: readonly TransportCameraMode[] = [
  'external',
  'cockpit',
  'cabin_right',
  'cabin_left',
  'orbit',
];

const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _localOffset = new THREE.Vector3();
const _localLook = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _quat = new THREE.Quaternion();
const _colOut = { x: 0, z: 0, hitNormalX: 0, hitNormalZ: 0 };

function wrapAngle(a: number): number {
  let r = ((a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function headingDegFromYaw(yaw: number): number {
  // In Three.js world: -Z is North (yaw = PI), +X is East (yaw = PI/2), +Z is South (yaw = 0)
  const compass = ((180 - (yaw * 180) / Math.PI) % 360 + 360) % 360;
  return Math.round(compass);
}

function cameraModeLabel(mode: TransportCameraMode): string {
  switch (mode) {
    case 'cockpit':
      return 'Cockpit View';
    case 'cabin_left':
      return 'Cabin Window (L)';
    case 'cabin_right':
      return 'Cabin Window (R)';
    case 'orbit':
      return 'Scenic Orbit';
    default:
      return 'Chase View';
  }
}

/**
 * Manages playable Helicopters (2 distinct models across Mji Mkuu helipads),
 * playable Passenger Aeroplanes (regional jet + twin turboprop at MKIA & Pwani Airstrip),
 * and one ambient AI skyline airliner.
 *
 * Fictional arcade flight physics designed for accessible mobile & keyboard play.
 */
export class AviationSystem {
  readonly group = new THREE.Group();
  private helicopters: HelicopterUnit[] = [];
  private aeroplanes: AeroplaneUnit[] = [];
  private activeUnit: ActiveUnit | null = null;
  private cameraMode: TransportCameraMode = 'external';
  private lookYawOffset = 0;
  private lookPitchOffset = 0.08;
  private elapsed = 0;
  private nearBoundary = false;
  private quality: GraphicsQuality = 'medium';
  private ambientJet: THREE.Group | null = null;
  private ambientAngle = 0.7;
  private disposables: Array<{ dispose: () => void }> = [];
  private sharedGlassMat: THREE.MeshPhysicalMaterial;
  private sharedDarkMat: THREE.MeshStandardMaterial;
  private sharedChromeMat: THREE.MeshStandardMaterial;
  private sharedTireMat: THREE.MeshStandardMaterial;
  private sharedNavRedMat: THREE.MeshStandardMaterial;
  private sharedNavGreenMat: THREE.MeshStandardMaterial;
  private sharedAvionicsMat: THREE.MeshStandardMaterial;
  private sharedSeatMat: THREE.MeshStandardMaterial;
  private shadowTex: THREE.Texture | null;
  private enableShadows: boolean;

  constructor(contactShadowTex: THREE.Texture | null, enableShadows: boolean) {
    this.group.name = 'AviationSystem';
    this.shadowTex = contactShadowTex;
    this.enableShadows = enableShadows;

    this.sharedGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#162d3f',
        roughness: 0.06,
        metalness: 0.55,
        clearcoat: 0.94,
        clearcoatRoughness: 0.07,
        envMapIntensity: 1.45,
        transparent: true,
        opacity: 0.52,
      })
    );
    this.sharedDarkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#1e242c', roughness: 0.52, metalness: 0.48 })
    );
    this.sharedChromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#dce2ea',
        roughness: 0.16,
        metalness: 0.92,
        envMapIntensity: 1.3,
      })
    );
    this.sharedTireMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#14171c', roughness: 0.92, metalness: 0.05 })
    );
    this.sharedNavRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#ef4444',
        emissiveIntensity: 1.4,
      })
    );
    this.sharedNavGreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#22c55e',
        emissive: '#22c55e',
        emissiveIntensity: 1.4,
      })
    );
    this.sharedAvionicsMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0f172a',
        emissive: '#34d399',
        emissiveIntensity: 1.15,
        roughness: 0.25,
      })
    );
    this.sharedSeatMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#2b3a4a', roughness: 0.75, metalness: 0.05 })
    );

    // Spawn helicopters on marked helipads that specify a spawnModel
    for (const pad of HELIPADS) {
      if (!pad.spawnModel) continue;
      const spec = HELICOPTER_MODELS[pad.spawnModel];
      this.helicopters.push(this.buildHelicopter(`heli_${pad.id}`, spec, pad.id, pad.x, pad.y, pad.z));
    }

    // Spawn passenger aeroplanes at MKIA gates & Pwani Regional Airstrip
    for (const spawn of AIRCRAFT_SPAWNS) {
      const spec = AIRCRAFT_MODELS[spawn.modelId];
      this.aeroplanes.push(
        this.buildAeroplane(
          spawn.id,
          spec,
          spawn.airportId,
          spawn.gateLabel,
          spawn.x,
          spawn.z,
          spawn.yaw
        )
      );
    }

    // Build distant ambient AI skyline airliner
    this.ambientJet = this.buildAmbientSkyJet();
    this.group.add(this.ambientJet);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposables.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposables.push(m);
    return m;
  }

  private makeGroundShadow(w: number, d: number): THREE.Mesh {
    const mat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#000000',
        map: this.shadowTex ?? undefined,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    const mesh = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(w, d)), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.09;
    this.group.add(mesh);
    return mesh;
  }

  // =========================================================================
  // COMPOSITE PROCEDURAL HELICOPTER BUILDER (Simba H-145 & Pwani AW-139)
  // =========================================================================
  private buildHelicopter(
    id: string,
    model: HelicopterModelSpec,
    padId: string,
    x: number,
    y: number,
    z: number
  ): HelicopterUnit {
    const g = new THREE.Group();
    g.name = id;

    const primaryMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: model.primaryColor,
        roughness: 0.22,
        metalness: 0.48,
        clearcoat: 0.88,
        clearcoatRoughness: 0.09,
        envMapIntensity: 1.32,
      })
    );
    const secondaryMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: model.secondaryColor,
        roughness: 0.22,
        metalness: 0.3,
        clearcoat: 0.84,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.25,
      })
    );
    const accentMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: model.accentColor,
        roughness: 0.26,
        metalness: 0.55,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.35,
      })
    );
    const strobeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#ffffff',
        emissiveIntensity: 1.5,
      })
    );
    const landingMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fef9c3',
        emissive: '#fef08a',
        emissiveIntensity: 0.3,
      })
    );

    // Lower fuselage belly & cabin floor (local +Z = forward nose!)
    const belly = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.15, 0.72, 4.9)),
      primaryMat
    );
    belly.position.set(0, 1.15, 0.15);
    belly.castShadow = this.enableShadows;
    g.add(belly);

    // Rounded aerodynamic nose cone
    const nose = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(1.06, 12, 10)),
      primaryMat
    );
    nose.scale.set(1.0, 0.72, 1.28);
    nose.position.set(0, 1.32, 2.55);
    nose.castShadow = this.enableShadows;
    g.add(nose);

    // Accent livery stripe along fuselage
    const stripe = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.22, 0.22, 4.4)),
      accentMat
    );
    stripe.position.set(0, 1.38, 0.15);
    g.add(stripe);

    // Rear cabin bulkhead & roof housing
    const rearCabin = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.05, 1.2, 2.0)),
      secondaryMat
    );
    rearCabin.position.set(0, 2.0, -1.25);
    rearCabin.castShadow = this.enableShadows;
    g.add(rearCabin);

    const roofPod = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.85, 0.48, 3.85)),
      secondaryMat
    );
    roofPod.position.set(0, 2.68, -0.15);
    roofPod.castShadow = this.enableShadows;
    g.add(roofPod);

    // Twin turbine engine cowlings + dark exhaust stubs
    for (const sx of [-0.45, 0.45]) {
      const cowling = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 1.9, 10)),
        primaryMat
      );
      cowling.rotation.x = Math.PI / 2;
      cowling.position.set(sx, 2.86, -0.55);
      g.add(cowling);
      const exhaust = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.45, 8)),
        this.sharedDarkMat
      );
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(sx, 2.86, -1.62);
      g.add(exhaust);
    }

    // Visible Cockpit & Passenger Cabin Interior!
    for (const sx of [-0.46, 0.46]) {
      const seat = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.56, 0.78, 0.56)),
        this.sharedSeatMat
      );
      seat.position.set(sx, 1.72, 1.15);
      g.add(seat);
    }
    const rearBench = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.65, 0.68, 0.62)),
      this.sharedSeatMat
    );
    rearBench.position.set(0, 1.7, -0.05);
    g.add(rearBench);

    const dash = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.55, 0.46, 0.52)),
      this.sharedDarkMat
    );
    dash.position.set(0, 1.66, 2.02);
    g.add(dash);
    const mfd = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.22, 0.28)),
      this.sharedAvionicsMat
    );
    mfd.position.set(0, 1.78, 1.74);
    mfd.rotation.y = Math.PI;
    mfd.rotation.x = 0.25;
    g.add(mfd);

    // Panoramic transparent glass canopy & side cabin windows + center windscreen mullion
    const frontGlass = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.98, 1.18, 0.14)),
      this.sharedGlassMat
    );
    frontGlass.position.set(0, 2.02, 2.15);
    frontGlass.rotation.x = -0.52;
    g.add(frontGlass);
    const centerPost = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.11, 1.22, 0.18)),
      this.sharedDarkMat
    );
    centerPost.position.set(0, 2.02, 2.16);
    centerPost.rotation.x = -0.52;
    const wireCutter = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.06, 0.42, 0.22)),
      this.sharedDarkMat
    );
    wireCutter.position.set(0, 2.95, 1.48);
    wireCutter.rotation.x = 0.35;
    const radarTip = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.46, 10, 8)),
      this.sharedDarkMat
    );
    radarTip.scale.set(1.0, 0.72, 1.15);
    radarTip.position.set(0, 1.25, 3.62);
    const searchPod = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 8)),
      this.sharedDarkMat
    );
    searchPod.position.set(0.52, 0.72, 2.1);
    const vhfFin = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.05, 0.42, 0.28)),
      secondaryMat
    );
    vhfFin.position.set(0, 2.38, -3.55);
    vhfFin.rotation.x = -0.32;
    g.add(centerPost, wireCutter, radarTip, searchPod, vhfFin);

    const sideWinGeo = this.trackGeo(new THREE.BoxGeometry(0.1, 1.05, 2.45));
    for (const sx of [-1.02, 1.02]) {
      const sw = new THREE.Mesh(sideWinGeo, this.sharedGlassMat);
      sw.position.set(sx, 2.0, 0.75);
      g.add(sw);
    }

    // Tapered tail boom + vertical fin + horizontal stabilizers
    const boom = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.24, 0.52, 5.4, 10)),
      primaryMat
    );
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, 2.05, -4.65);
    boom.castShadow = this.enableShadows;
    g.add(boom);

    const fin = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.22, 2.15, 1.15)),
      accentMat
    );
    fin.position.set(0, 2.65, -7.25);
    fin.rotation.x = -0.28;
    g.add(fin);

    const hStab = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.5, 0.12, 0.55)),
      secondaryMat
    );
    hStab.position.set(0, 2.1, -5.65);
    g.add(hStab);

    // Tail rotor (spinning on X axis)
    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.24, 2.9, -7.25);
    const trBladeGeo = this.trackGeo(new THREE.BoxGeometry(0.06, 1.45, 0.16));
    const tr1 = new THREE.Mesh(trBladeGeo, this.sharedDarkMat);
    const tr2 = new THREE.Mesh(trBladeGeo, this.sharedDarkMat);
    tr2.rotation.x = Math.PI / 2;
    tailRotor.add(tr1, tr2);
    g.add(tailRotor);

    // Main rotor mast + 4 blades + semi-transparent blurred rotor disc
    const mast = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 0.65, 8)),
      this.sharedChromeMat
    );
    mast.position.set(0, 3.22, 0.05);
    g.add(mast);

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 3.55, 0.05);
    const hub = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 10)),
      this.sharedDarkMat
    );
    mainRotor.add(hub);
    const bladeGeo = this.trackGeo(new THREE.BoxGeometry(0.26, 0.06, model.rotorRadius));
    const tipGeo = this.trackGeo(new THREE.BoxGeometry(0.27, 0.065, 0.45));
    for (let b = 0; b < 4; b++) {
      const arm = new THREE.Group();
      arm.rotation.y = (b * Math.PI) / 2;
      const blade = new THREE.Mesh(bladeGeo, this.sharedDarkMat);
      blade.position.z = model.rotorRadius * 0.5;
      const tip = new THREE.Mesh(tipGeo, accentMat);
      tip.position.z = model.rotorRadius - 0.22;
      arm.add(blade, tip);
      mainRotor.add(arm);
    }
    const rotorDiscMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#cbd5e1',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const rotorDisc = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(model.rotorRadius, 28)),
      rotorDiscMat
    );
    rotorDisc.rotation.x = -Math.PI / 2;
    rotorDisc.position.y = -0.02;
    mainRotor.add(rotorDisc);
    g.add(mainRotor);

    // Landing gear: tubular skids (Simba H-145) OR 3-point wheeled gear (Pwani AW-139)
    if (model.gearKind === 'skids') {
      const skidGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 4.7, 8));
      const strutGeo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 6));
      for (const sx of [-1.18, 1.18]) {
        const skid = new THREE.Mesh(skidGeo, this.sharedChromeMat);
        skid.rotation.x = Math.PI / 2;
        skid.position.set(sx, 0.1, 0.35);
        g.add(skid);
        for (const sz of [-0.95, 1.45]) {
          const strut = new THREE.Mesh(strutGeo, this.sharedDarkMat);
          strut.position.set(sx * 0.84, 0.52, sz);
          strut.rotation.z = sx > 0 ? 0.34 : -0.34;
          g.add(strut);
        }
      }
    } else {
      const wheelGeo = this.trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 10));
      const pts: Array<[number, number]> = [
        [0, 2.25],
        [-1.18, -0.65],
        [1.18, -0.65],
      ];
      for (const [wx, wz] of pts) {
        const strut = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 0.72, 6)),
          this.sharedChromeMat
        );
        strut.position.set(wx, 0.62, wz);
        const w = new THREE.Mesh(wheelGeo, this.sharedTireMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.28, wz);
        g.add(strut, w);
      }
    }

    // Navigation, strobe & nose landing lights
    const bulbGeo = this.trackGeo(new THREE.SphereGeometry(0.11, 6, 6));
    const navL = new THREE.Mesh(bulbGeo, this.sharedNavRedMat);
    navL.position.set(-1.12, 1.4, 0.4);
    const navR = new THREE.Mesh(bulbGeo, this.sharedNavGreenMat);
    navR.position.set(1.12, 1.4, 0.4);
    const strobe = new THREE.Mesh(bulbGeo, strobeMat);
    strobe.position.set(0, 3.78, -7.3);
    const lnd = new THREE.Mesh(bulbGeo, landingMat);
    lnd.position.set(0, 0.92, 3.2);
    g.add(navL, navR, strobe, lnd);

    g.position.set(x, y, z);
    this.group.add(g);

    const shadow = this.makeGroundShadow(7.8, 9.6);
    shadow.position.set(x, y + 0.04, z);

    return {
      id,
      kind: 'helicopter',
      model,
      homePadId: padId,
      homeX: x,
      homeY: y,
      homeZ: z,
      group: g,
      mainRotor,
      rotorDiscMat,
      tailRotor,
      strobeMat,
      landingMat,
      shadow,
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      yaw: 0,
      pitch: 0,
      roll: 0,
      rpm: 0,
      grounded: true,
      peakAltitude: y,
    };
  }

  // =========================================================================
  // COMPOSITE PROCEDURAL AEROPLANE BUILDER (SafariWings E-190 & Dash-8)
  // =========================================================================
  private buildAeroplane(
    id: string,
    model: AircraftModelSpec,
    airportId: 'mkia' | 'pwani_strip',
    gateLabel: string,
    x: number,
    z: number,
    yaw: number
  ): AeroplaneUnit {
    const g = new THREE.Group();
    g.name = id;

    const isJet = model.kind === 'jet';
    const fuseR = isJet ? 1.38 : 1.18;
    const fuseL = isJet ? 14.2 : 12.2;
    const groundOffsetY = isJet ? 2.15 : 1.78;

    const fuseMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: model.fuselageColor,
        roughness: 0.2,
        metalness: 0.34,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.38,
      })
    );
    const tailMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: model.tailColor,
        roughness: 0.24,
        metalness: 0.34,
        clearcoat: 0.88,
        clearcoatRoughness: 0.09,
        envMapIntensity: 1.3,
      })
    );
    const accentMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: model.accentColor,
        roughness: 0.24,
        metalness: 0.52,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.35,
      })
    );
    const wingMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#dce3eb',
        roughness: 0.28,
        metalness: 0.46,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.25,
      })
    );
    const strobeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#ffffff',
        emissiveIntensity: 1.6,
      })
    );
    const landingMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fef9c3',
        emissive: '#fef08a',
        emissiveIntensity: 0.35,
      })
    );

    // Main cylindrical fuselage body (+Z = nose)
    const fuse = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(fuseR, fuseR, fuseL, 16)),
      fuseMat
    );
    fuse.rotation.x = Math.PI / 2;
    fuse.castShadow = this.enableShadows;
    fuse.receiveShadow = this.enableShadows;
    g.add(fuse);

    // Airline livery cheatline stripes along both sides
    const bandGeo = this.trackGeo(new THREE.BoxGeometry(fuseR * 2.03, 0.26, fuseL * 0.92));
    const band = new THREE.Mesh(bandGeo, accentMat);
    band.position.y = -0.15;
    g.add(band);

    // Tapered nose cone & cockpit section
    const nose = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(fuseR, 14, 12)),
      fuseMat
    );
    nose.scale.set(1, 0.92, 2.15);
    nose.position.z = fuseL * 0.5;
    nose.castShadow = this.enableShadows;
    g.add(nose);

    // Tapered rear tail cone
    const tailCone = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(fuseR, 4.8, 14)),
      fuseMat
    );
    tailCone.rotation.x = -Math.PI / 2;
    tailCone.position.z = -(fuseL * 0.5 + 2.35);
    tailCone.castShadow = this.enableShadows;
    g.add(tailCone);

    // Panoramic dark-tinted cockpit windshield + center mullion + dual pilot seats & avionics
    const windscreen = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(fuseR * 1.48, 0.68, 1.35)),
      this.sharedGlassMat
    );
    windscreen.position.set(0, fuseR * 0.45, fuseL * 0.5 + 0.82);
    windscreen.rotation.x = 0.38;
    const wsMullion = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.11, 0.72, 1.38)),
      this.sharedDarkMat
    );
    wsMullion.position.set(0, fuseR * 0.45, fuseL * 0.5 + 0.83);
    wsMullion.rotation.x = 0.38;
    g.add(windscreen, wsMullion);

    // Dual cockpit pilot seats visible through smoked canopy
    for (const px of [-0.4, 0.4]) {
      const pSeat = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.42, 0.62, 0.42)),
        this.sharedSeatMat
      );
      pSeat.position.set(px, fuseR * 0.14, fuseL * 0.5 + 0.18);
      g.add(pSeat);
    }

    // Dorsal SATCOM / VHF blade antenna on top of fuselage
    const satcom = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.38, 10, 8)),
      fuseMat
    );
    satcom.scale.set(0.75, 0.45, 2.2);
    satcom.position.set(0, fuseR + 0.08, -1.2);
    const bladeAnt = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.06, 0.44, 0.34)),
      fuseMat
    );
    bladeAnt.position.set(0, fuseR + 0.2, 2.8);
    bladeAnt.rotation.x = -0.36;
    g.add(satcom, bladeAnt);

    const cockpitDash = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(fuseR * 1.32, 0.38, 0.55)),
      this.sharedDarkMat
    );
    cockpitDash.position.set(0, fuseR * 0.14, fuseL * 0.5 + 0.95);
    g.add(cockpitDash);
    const cockpitMfd = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(fuseR * 1.1, 0.24)),
      this.sharedAvionicsMat
    );
    cockpitMfd.position.set(0, fuseR * 0.28, fuseL * 0.5 + 0.65);
    cockpitMfd.rotation.y = Math.PI;
    cockpitMfd.rotation.x = 0.2;
    g.add(cockpitMfd);

    // Side passenger window porthole strip with warm oval glowing windows (1 crisp texture!)
    const wc = document.createElement('canvas');
    wc.width = 512;
    wc.height = 64;
    const wctx = wc.getContext('2d')!;
    wctx.fillStyle = '#0f172a';
    wctx.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 16; i++) {
      const wx = 18 + i * 31;
      wctx.fillStyle = i % 5 === 2 ? '#1e3a52' : '#fef3c7';
      wctx.beginPath();
      wctx.ellipse(wx, 32, 9, 15, 0, 0, Math.PI * 2);
      wctx.fill();
      wctx.strokeStyle = '#94a3b8';
      wctx.lineWidth = 2;
      wctx.stroke();
    }
    const winTex = new THREE.CanvasTexture(wc);
    winTex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(winTex);
    const winStripMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: winTex,
        emissiveMap: winTex,
        emissive: new THREE.Color(0xffe6a3),
        emissiveIntensity: 0.45,
        roughness: 0.14,
        metalness: 0.55,
      })
    );
    const winStripGeo = this.trackGeo(new THREE.BoxGeometry(fuseR * 2.04, 0.38, fuseL * 0.74));
    const winStrip = new THREE.Mesh(winStripGeo, [
      winStripMat,
      winStripMat,
      this.sharedDarkMat,
      this.sharedDarkMat,
      this.sharedDarkMat,
      this.sharedDarkMat,
    ]);
    winStrip.position.set(0, 0.28, 0.2);
    g.add(winStrip);

    // Interior cabin seats (subtle interior detail visible in cockpit/cabin cameras)
    const cabinFloor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(fuseR * 1.5, 0.08, fuseL * 0.8)),
      this.sharedDarkMat
    );
    cabinFloor.position.set(0, -0.35, 0);
    g.add(cabinFloor);
    const seatGeo = this.trackGeo(new THREE.BoxGeometry(0.45, 0.55, 0.42));
    for (let sz = -4; sz <= 4; sz += 2.0) {
      for (const sx of [-0.58, 0.58]) {
        const s = new THREE.Mesh(seatGeo, this.sharedSeatMat);
        s.position.set(sx, 0.02, sz);
        g.add(s);
      }
    }

    // Main Wings (low swept + winglets for jet; high straight wing for turboprop)
    const halfSpan = model.wingspan * 0.5;
    const wingY = isJet ? -0.45 : fuseR - 0.12;
    const wingChord = isJet ? 3.2 : 2.35;
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(halfSpan, 0.26, wingChord)),
        wingMat
      );
      wing.position.set(side * (halfSpan * 0.5 + 0.35), wingY, isJet ? -0.35 : 0.4);
      if (isJet) {
        wing.rotation.y = side * -0.28;
        wing.rotation.z = side * 0.06;
        // Upturned signature winglet
        const winglet = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.18, 1.35, 1.15)),
          tailMat
        );
        winglet.position.set(side * (halfSpan + 0.15), wingY + 0.92, -1.85);
        winglet.rotation.z = side * -0.22;
        g.add(winglet);
      }
      wing.castShadow = this.enableShadows;
      g.add(wing);

      // Wingtip nav lights
      const nav = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.18, 6, 6)),
        side < 0 ? this.sharedNavRedMat : this.sharedNavGreenMat
      );
      nav.position.set(side * (halfSpan + 0.25), wingY + (isJet ? 0.38 : 0.05), isJet ? -1.65 : 0.4);
      g.add(nav);
    }

    // Vertical tail fin in airline livery + horizontal stabilizers
    const finH = isJet ? 4.4 : 4.1;
    const fin = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.32, finH, 3.3)),
      tailMat
    );
    fin.position.set(0, fuseR + finH * 0.38, -(fuseL * 0.5 + 2.2));
    fin.rotation.x = -0.34;
    fin.castShadow = this.enableShadows;
    g.add(fin);

    const finAccent = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.36, 0.65, 2.7)),
      accentMat
    );
    finAccent.position.set(0, fuseR + finH * 0.48, -(fuseL * 0.5 + 2.2));
    finAccent.rotation.x = -0.34;
    g.add(finAccent);

    const hStab = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(isJet ? 7.6 : 6.4, 0.2, 1.55)),
      wingMat
    );
    hStab.position.set(
      0,
      isJet ? 0.2 : fuseR + finH * 0.72,
      -(fuseL * 0.5 + (isJet ? 3.1 : 2.95))
    );
    g.add(hStab);

    // Tail blinking strobe
    const strobe = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.2, 6, 6)),
      strobeMat
    );
    strobe.position.set(0, fuseR + finH * 0.82, -(fuseL * 0.5 + 3.2));
    g.add(strobe);

    // Engines: Turbofan pods (jet) OR Turboprop nacelles with 4-blade props (Dash-8)
    const spinners: THREE.Object3D[] = [];
    const propDiscMats: THREE.MeshBasicMaterial[] = [];
    const thrustGlowMats: THREE.MeshBasicMaterial[] = [];

    for (const side of [-1, 1]) {
      if (isJet) {
        const podX = side * 4.25;
        const podY = -1.18;
        const podZ = 0.85;
        const nac = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.68, 0.58, 2.9, 12)),
          fuseMat
        );
        nac.rotation.x = Math.PI / 2;
        nac.position.set(podX, podY, podZ);
        nac.castShadow = this.enableShadows;
        // Aerodynamic engine pylon strut connecting nacelle cleanly to underwing
        const pylon = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.28, 0.72, 2.2)),
          wingMat
        );
        pylon.position.set(podX, podY + 0.58, podZ - 0.35);
        g.add(nac, pylon);

        const intakeLip = new THREE.Mesh(
          this.trackGeo(new THREE.TorusGeometry(0.66, 0.08, 6, 14)),
          this.sharedChromeMat
        );
        intakeLip.position.set(podX, podY, podZ + 1.45);
        g.add(intakeLip);

        const fan = new THREE.Group();
        fan.position.set(podX, podY, podZ + 1.15);
        for (let b = 0; b < 4; b++) {
          const fb = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(1.1, 0.14, 0.06)),
            this.sharedDarkMat
          );
          fb.rotation.z = (b * Math.PI) / 4;
          fan.add(fb);
        }
        g.add(fan);
        spinners.push(fan);

        const glowMat = this.trackMat(
          new THREE.MeshBasicMaterial({
            color: '#fb923c',
            transparent: true,
            opacity: 0,
            depthWrite: false,
          })
        );
        const glow = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(0.45, 2.2, 8)),
          glowMat
        );
        glow.rotation.x = -Math.PI / 2;
        glow.position.set(podX, podY, podZ - 2.35);
        g.add(glow);
        thrustGlowMats.push(glowMat);
      } else {
        const podX = side * 3.85;
        const podY = wingY - 0.34;
        const podZ = 1.05;
        const nac = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.88, 0.85, 3.4)),
          fuseMat
        );
        nac.position.set(podX, podY, podZ);
        nac.castShadow = this.enableShadows;
        g.add(nac);

        const prop = new THREE.Group();
        prop.position.set(podX, podY, podZ + 1.88);
        const cone = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(0.28, 0.65, 8)),
          accentMat
        );
        cone.rotation.x = Math.PI / 2;
        prop.add(cone);
        for (let b = 0; b < 4; b++) {
          const pb = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(0.22, 3.1, 0.06)),
            this.sharedDarkMat
          );
          pb.rotation.z = (b * Math.PI) / 4;
          prop.add(pb);
        }
        const discMat = this.trackMat(
          new THREE.MeshBasicMaterial({
            color: '#cbd5e1',
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        const disc = new THREE.Mesh(
          this.trackGeo(new THREE.CircleGeometry(1.62, 18)),
          discMat
        );
        prop.add(disc);
        g.add(prop);
        spinners.push(prop);
        propDiscMats.push(discMat);
      }
    }

    // Animated Retractable Tricycle Landing Gear (pivots cleanly into belly)
    const gearGroups: THREE.Group[] = [];
    const makeGearLeg = (gx: number, gy: number, gz: number, len: number, wheelR: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(gx, gy, gz);
      const strut = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.11, 0.09, len, 6)),
        this.sharedChromeMat
      );
      strut.position.y = -len * 0.5;
      const wheel = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(wheelR, wheelR, 0.34, 10)),
        this.sharedTireMat
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.y = -len + wheelR * 0.5;
      pivot.add(strut, wheel);
      g.add(pivot);
      gearGroups.push(pivot);
    };
    const strutLen = groundOffsetY - fuseR * 0.65;
    makeGearLeg(0, -fuseR * 0.65, fuseL * 0.42, strutLen, 0.32);
    makeGearLeg(-2.1, -fuseR * 0.62, -0.55, strutLen, 0.42);
    makeGearLeg(2.1, -fuseR * 0.62, -0.55, strutLen, 0.42);

    // Nose landing light
    const noseLight = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.22, 6, 6)),
      landingMat
    );
    noseLight.position.set(0, -fuseR * 0.52, fuseL * 0.5 + 1.8);
    g.add(noseLight);

    g.position.set(x, groundOffsetY, z);
    g.rotation.y = yaw;
    this.group.add(g);

    const shadow = this.makeGroundShadow(model.wingspan * 0.78, model.length * 0.9);
    shadow.position.set(x, 0.09, z);
    shadow.rotation.z = -yaw;

    return {
      id,
      kind: 'aeroplane',
      model,
      airportId,
      gateLabel,
      homeX: x,
      homeZ: z,
      homeYaw: yaw,
      group: g,
      spinners,
      propDiscMats,
      thrustGlowMats,
      gearGroups,
      strobeMat,
      landingMat,
      shadow,
      pos: new THREE.Vector3(x, groundOffsetY, z),
      speedMs: 0,
      verticalSpeedMs: 0,
      throttle: 0,
      yaw,
      pitch: 0,
      roll: 0,
      gearTargetDown: true,
      gearProgress: 1,
      grounded: true,
      peakAltitude: 0,
      groundOffsetY,
    };
  }

  private buildAmbientSkyJet(): THREE.Group {
    const g = new THREE.Group();
    const whiteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3, metalness: 0.25 })
    );
    const tailMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#0f5132', roughness: 0.35 })
    );
    const body = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.95, 0.85, 13, 8)),
      whiteMat
    );
    body.rotation.x = Math.PI / 2;
    const wing = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(15.5, 0.22, 2.4)),
      whiteMat
    );
    const fin = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.24, 3.2, 2.2)),
      tailMat
    );
    fin.position.set(0, 1.8, -5.4);
    const navL = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.35, 6, 6)),
      this.sharedNavRedMat
    );
    navL.position.set(-7.8, 0, 0);
    const navR = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.35, 6, 6)),
      this.sharedNavGreenMat
    );
    navR.position.set(7.8, 0, 0);
    g.add(body, wing, fin, navL, navR);
    return g;
  }

  // =========================================================================
  // PUBLIC QUERIES & INTERACTIONS
  // =========================================================================
  isActive(): boolean {
    return this.activeUnit !== null;
  }

  getActiveMode(): 'none' | 'helicopter' | 'aeroplane' {
    if (!this.activeUnit) return 'none';
    return this.activeUnit.kind;
  }

  getActivePosition(out: THREE.Vector3): boolean {
    if (!this.activeUnit) return false;
    out.copy(this.activeUnit.pos);
    return true;
  }

  getActiveYaw(): number {
    return this.activeUnit ? this.activeUnit.yaw : 0;
  }

  getSafeSavePosition(): { x: number; z: number; yaw: number } {
    if (!this.activeUnit) return { x: 0, z: 0, yaw: 0 };
    if (this.activeUnit.kind === 'helicopter') {
      const h = this.activeUnit;
      const clampedX = Math.max(-276, Math.min(276, h.pos.x));
      const clampedZ = Math.max(-276, Math.min(276, h.pos.z));
      if (h.grounded && Math.abs(h.pos.x) <= 278 && Math.abs(h.pos.z) <= 278) {
        return { x: clampedX, z: clampedZ, yaw: h.yaw };
      }
      return { x: h.homeX, z: h.homeZ + 5, yaw: 0 };
    }
    const ap = this.findNearestAirport(this.activeUnit.pos.x, this.activeUnit.pos.z);
    return { x: ap.fastTravelPos.x, z: ap.fastTravelPos.z, yaw: 0 };
  }

  findNearestAircraftPrompt(playerX: number, playerZ: number): NearbyInteraction | null {
    if (this.activeUnit) return null;
    let best: NearbyInteraction | null = null;
    let bestDist = Infinity;

    for (const h of this.helicopters) {
      const d = Math.hypot(playerX - h.pos.x, playerZ - h.pos.z);
      if (d <= 6.2 && d < bestDist) {
        bestDist = d;
        best = {
          kind: 'helicopter',
          id: h.id,
          label: `Fly ${h.model.name}`,
          sublabel: h.model.operator,
          distance: d,
        };
      }
    }

    for (const a of this.aeroplanes) {
      const d = Math.hypot(playerX - a.pos.x, playerZ - a.pos.z);
      if (d <= 12.5 && d < bestDist) {
        bestDist = d;
        best = {
          kind: 'aeroplane',
          id: a.id,
          label: `Board ${a.model.name}`,
          sublabel: `${a.model.airline} · ${a.gateLabel}`,
          distance: d,
        };
      }
    }
    return best;
  }

  enterAircraft(id: string): { ok: boolean; kind?: 'helicopter' | 'aeroplane'; name?: string } {
    const h = this.helicopters.find((u) => u.id === id);
    if (h) {
      this.activeUnit = h;
      this.cameraMode = 'external';
      this.lookYawOffset = 0;
      this.lookPitchOffset = 0.08;
      this.nearBoundary = false;
      return { ok: true, kind: 'helicopter', name: h.model.name };
    }
    const a = this.aeroplanes.find((u) => u.id === id);
    if (a) {
      this.activeUnit = a;
      this.cameraMode = 'external';
      this.lookYawOffset = 0;
      this.lookPitchOffset = 0.08;
      this.nearBoundary = false;
      return { ok: true, kind: 'aeroplane', name: a.model.name };
    }
    return { ok: false };
  }

  canExitSafely(): boolean {
    if (!this.activeUnit) return false;
    if (this.activeUnit.kind === 'helicopter') {
      const groundY = this.getHelicopterSurfaceY(this.activeUnit.pos.x, this.activeUnit.pos.z);
      const agl = this.activeUnit.pos.y - groundY;
      return agl <= 2.4 && Math.hypot(this.activeUnit.vel.x, this.activeUnit.vel.z) <= 5.5;
    }
    return this.activeUnit.grounded && Math.abs(this.activeUnit.speedMs) <= 6.5;
  }

  exitAircraft(force = false): {
    ok: boolean;
    x: number;
    z: number;
    yaw: number;
    reason?: string;
  } {
    if (!this.activeUnit) return { ok: false, x: 0, z: 0, yaw: 0 };
    if (!force && !this.canExitSafely()) {
      return {
        ok: false,
        x: this.activeUnit.pos.x,
        z: this.activeUnit.pos.z,
        yaw: this.activeUnit.yaw,
        reason: 'Land and slow down before exiting the aircraft.',
      };
    }

    const u = this.activeUnit;
    const sideDist = u.kind === 'helicopter' ? 3.8 : 6.4;
    let ex = u.pos.x - Math.cos(u.yaw) * sideDist;
    let ez = u.pos.z + Math.sin(u.yaw) * sideDist;
    const eyaw = u.yaw;

    if (force && (!u.grounded || Math.abs(ex) > 282 || Math.abs(ez) > 282)) {
      if (u.kind === 'helicopter') {
        u.pos.set(u.homeX, u.homeY, u.homeZ);
        u.vel.set(0, 0, 0);
        u.pitch = 0;
        u.roll = 0;
        u.rpm = 0;
        u.grounded = true;
        ex = u.homeX;
        ez = u.homeZ + 5;
      } else {
        const ap = this.findNearestAirport(u.pos.x, u.pos.z);
        u.pos.set(u.homeX, u.groundOffsetY, u.homeZ);
        u.yaw = u.homeYaw;
        u.pitch = 0;
        u.roll = 0;
        u.speedMs = 0;
        u.verticalSpeedMs = 0;
        u.throttle = 0;
        u.gearTargetDown = true;
        u.gearProgress = 1;
        u.grounded = true;
        ex = ap.fastTravelPos.x;
        ez = ap.fastTravelPos.z;
      }
      this.syncUnitTransform(u);
    } else if (u.kind === 'aeroplane') {
      u.throttle = 0;
      u.speedMs = 0;
    } else {
      u.vel.set(0, 0, 0);
    }

    this.activeUnit = null;
    this.nearBoundary = false;
    return { ok: true, x: ex, z: ez, yaw: eyaw };
  }

  /** Mobile-friendly helper: lines up a grounded aeroplane on the nearest airport runway */
  autoLineupOnRunway(): { ok: boolean; runwayLabel?: string } {
    if (!this.activeUnit || this.activeUnit.kind !== 'aeroplane') return { ok: false };
    const a = this.activeUnit;
    if (!a.grounded) return { ok: false };
    const ap = this.findNearestAirport(a.pos.x, a.pos.z);
    a.pos.set(ap.takeoffStart.x, a.groundOffsetY, ap.takeoffStart.z);
    a.yaw = ap.takeoffStart.yaw;
    a.pitch = 0;
    a.roll = 0;
    a.speedMs = 0;
    a.verticalSpeedMs = 0;
    a.throttle = 0;
    a.gearTargetDown = true;
    a.gearProgress = 1;
    this.lookYawOffset = 0;
    this.syncUnitTransform(a);
    return { ok: true, runwayLabel: `${ap.shortName} · ${ap.designator}` };
  }

  toggleGear(): boolean | null {
    if (!this.activeUnit || this.activeUnit.kind !== 'aeroplane') return null;
    const a = this.activeUnit;
    if (a.grounded) {
      a.gearTargetDown = true;
      return true;
    }
    a.gearTargetDown = !a.gearTargetDown;
    return a.gearTargetDown;
  }

  toggleSeatMode(): 'cockpit' | 'cabin' | null {
    if (!this.activeUnit) return null;
    if (this.cameraMode === 'cabin_left' || this.cameraMode === 'cabin_right') {
      this.cameraMode = 'cockpit';
      this.lookYawOffset = 0;
      this.lookPitchOffset = 0;
      return 'cockpit';
    }
    this.cameraMode = 'cabin_right';
    this.lookYawOffset = 0;
    this.lookPitchOffset = 0;
    return 'cabin';
  }

  cycleCameraMode(): TransportCameraMode {
    const idx = FLIGHT_CAMERA_MODES.indexOf(this.cameraMode);
    this.cameraMode = FLIGHT_CAMERA_MODES[(idx + 1) % FLIGHT_CAMERA_MODES.length];
    this.lookYawOffset = 0;
    this.lookPitchOffset = this.cameraMode === 'external' ? 0.08 : 0;
    return this.cameraMode;
  }

  rotateLook(dx: number, dy: number, sensitivity: number, invertY: boolean): void {
    if (!this.activeUnit) return;
    const scale = 0.0042 * sensitivity;
    this.lookYawOffset = wrapAngle(this.lookYawOffset - dx * scale);
    const sign = invertY ? -1 : 1;
    this.lookPitchOffset = Math.max(-0.55, Math.min(0.65, this.lookPitchOffset + dy * scale * sign));
  }

  // =========================================================================
  // SIMULATION UPDATE
  // =========================================================================
  update(
    dt: number,
    input: AviationInput,
    nightFactor: number,
    focusPos: { x: number; z: number },
    collisions: CollisionSystem,
    onLanding?: (ev: FlightLandingEvent) => void,
    onWaterRecovery?: (label: string) => void,
    focusY = 0,
    viewDistScale = 1.0
  ): void {
    const cDt = Math.min(dt, 0.05);
    this.elapsed += cDt;

    const strobeOn = Math.sin(this.elapsed * 6.5) > 0.65;
    const strobeIntensity = strobeOn ? 1.8 + nightFactor * 1.4 : 0.1;

    const scale = Math.max(0.65, Math.min(1.2, viewDistScale));
    const cullGround = focusY < 18;
    const showR = 235 * scale;
    const hideR = showR + 25;
    const showSq = showR * showR;
    const hideSq = hideR * hideR;

    // Update all helicopters
    for (const h of this.helicopters) {
      const isPlayer = this.activeUnit === h;
      if (isPlayer) {
        this.stepHelicopter(h, cDt, input, collisions, onLanding, onWaterRecovery);
      } else {
        // Gently spool down unattended helicopters
        h.rpm = Math.max(0, h.rpm - cDt * 0.35);
      }

      const dx = h.pos.x - focusPos.x;
      const dz = h.pos.z - focusPos.z;
      const dSq = dx * dx + dz * dz;
      const wasVis = h.group.visible;
      const wantVis = isPlayer || !cullGround || (wasVis ? dSq <= hideSq : dSq <= showSq);
      if (wasVis !== wantVis) {
        h.group.visible = wantVis;
        h.shadow.visible = wantVis;
      }

      if (wantVis) {
        const spinRate = h.rpm * 24;
        h.mainRotor.rotation.y += spinRate * cDt;
        h.tailRotor.rotation.x += spinRate * 2.1 * cDt;
        h.rotorDiscMat.opacity = Math.max(0, (h.rpm - 0.32) * 0.44);
        h.strobeMat.emissiveIntensity = isPlayer || h.rpm > 0.1 ? strobeIntensity : 0.15;
        h.landingMat.emissiveIntensity = isPlayer ? 0.8 + nightFactor * 1.6 : 0.1;
        this.syncUnitTransform(h);
      }
    }

    // Update all aeroplanes
    for (const a of this.aeroplanes) {
      const isPlayer = this.activeUnit === a;
      if (isPlayer) {
        this.stepAeroplane(a, cDt, input, collisions, onLanding, onWaterRecovery);
      } else {
        a.throttle = Math.max(0, a.throttle - cDt * 0.4);
      }

      const dx = a.pos.x - focusPos.x;
      const dz = a.pos.z - focusPos.z;
      const dSq = dx * dx + dz * dz;
      const wasVis = a.group.visible;
      const wantVis = isPlayer || !cullGround || (wasVis ? dSq <= hideSq : dSq <= showSq);
      if (wasVis !== wantVis) {
        a.group.visible = wantVis;
        a.shadow.visible = wantVis;
      }

      if (wantVis) {
        // Spin fans / propellers
        const propRate = (isPlayer ? 0.25 + a.throttle * 0.75 : a.throttle) * (a.model.kind === 'jet' ? 28 : 34);
        for (const sp of a.spinners) sp.rotation.z += propRate * cDt;
        for (const dm of a.propDiscMats) {
          dm.opacity = isPlayer ? Math.min(0.42, 0.08 + a.throttle * 0.36) : 0;
        }
        for (const gm of a.thrustGlowMats) {
          gm.opacity = isPlayer ? Math.max(0, (a.throttle - 0.35) * 0.52) : 0;
        }

        // Animate retractable landing gear smoothly
        const target = a.gearTargetDown ? 1 : 0;
        a.gearProgress += (target - a.gearProgress) * Math.min(1, cDt * 3.8);
        for (let i = 0; i < a.gearGroups.length; i++) {
          a.gearGroups[i].rotation.x = -(1 - a.gearProgress) * 1.48;
          a.gearGroups[i].visible = a.gearProgress > 0.06;
        }

        a.strobeMat.emissiveIntensity = isPlayer ? strobeIntensity : 0.22 * (strobeOn ? 2.2 : 0.5);
        a.landingMat.emissiveIntensity =
          isPlayer && a.gearProgress > 0.5 ? 0.9 + nightFactor * 1.8 : 0.12;
        this.syncUnitTransform(a);
      }
    }

    // Update distant ambient AI skyline airliner
    if (this.ambientJet) {
      this.ambientJet.visible = this.quality !== 'low';
      if (this.ambientJet.visible) {
        this.ambientAngle += cDt * 0.075;
        const r = 365;
        const ax = Math.cos(this.ambientAngle) * r;
        const az = Math.sin(this.ambientAngle) * r - 25;
        const ay = 92 + Math.sin(this.ambientAngle * 2) * 10;
        this.ambientJet.position.set(ax, ay, az);
        this.ambientJet.rotation.set(0, -this.ambientAngle, 0.18);
      }
    }
  }

  private getHelicopterSurfaceY(x: number, z: number): number {
    for (const p of HELIPADS) {
      if (Math.hypot(x - p.x, z - p.z) <= p.radius + 1.5) return p.y;
    }
    return Math.max(0, hillHeightAt(x, z));
  }

  private stepHelicopter(
    h: HelicopterUnit,
    dt: number,
    input: AviationInput,
    collisions: CollisionSystem,
    onLanding?: (ev: FlightLandingEvent) => void,
    onWaterRecovery?: (label: string) => void
  ): void {
    // Smooth turbine spool-up whenever pilot is aboard
    h.rpm = Math.min(1, h.rpm + dt * 0.62);
    const liftReady = h.rpm > 0.42;

    const surfaceY = this.getHelicopterSurfaceY(h.pos.x, h.pos.z);

    // Yaw control (accessible direct heading turn)
    if (Math.abs(input.steer) > 0.02 && (!h.grounded || h.rpm > 0.55)) {
      const turnRate = h.grounded ? 1.1 : 1.75;
      h.yaw = wrapAngle(h.yaw - input.steer * turnRate * dt);
    }

    // Vertical collective (auto-hover altitude hold when neutral!)
    let targetVy = 0;
    if (liftReady && input.climb) targetVy = h.model.climbSpeedMs;
    else if (input.descend) targetVy = -h.model.climbSpeedMs * 0.85;
    h.vel.y += (targetVy - h.vel.y) * Math.min(1, dt * 4.5);

    // Horizontal forward/reverse flight along heading
    const fwdX = Math.sin(h.yaw);
    const fwdZ = Math.cos(h.yaw);
    const airFactor = h.grounded ? 0.0 : 1.0;
    const targetSpeed = liftReady ? input.forward * h.model.maxSpeedMs * airFactor : 0;
    const targetVx = fwdX * targetSpeed;
    const targetVz = fwdZ * targetSpeed;
    const horizDamp = Math.abs(input.forward) > 0.05 ? 2.6 : 2.1; // smooth auto-hover damping
    h.vel.x += (targetVx - h.vel.x) * Math.min(1, dt * horizDamp);
    h.vel.z += (targetVz - h.vel.z) * Math.min(1, dt * horizDamp);
    if (input.brake && !h.grounded) {
      h.vel.x *= Math.max(0, 1 - dt * 3.8);
      h.vel.z *= Math.max(0, 1 - dt * 3.8);
    }

    h.pos.x += h.vel.x * dt;
    h.pos.y += h.vel.y * dt;
    h.pos.z += h.vel.z * dt;

    // Gentle low-altitude building deflection while near ground (< 18m)
    if (h.pos.y < 14 && Math.abs(h.pos.x) < 284 && Math.abs(h.pos.z) < 284) {
      const hit = collisions.resolveCircle(h.pos.x, h.pos.z, 2.9, _colOut);
      if (hit) {
        h.pos.x = _colOut.x;
        h.pos.z = _colOut.z;
        h.vel.x *= 0.4;
        h.vel.z *= 0.4;
      }
    }

    // Airspace ceiling & soft perimeter boundary nudge
    if (h.pos.y > AIRSPACE_MAX_ALTITUDE) {
      h.pos.y = AIRSPACE_MAX_ALTITUDE;
      h.vel.y = Math.min(0, h.vel.y);
    }
    this.applyAirspaceBounds(h.pos, h.vel);

    // Ocean water safety recovery (south beyond Pwani beach)
    if (h.pos.z > 246 && h.pos.y < 1.2) {
      h.pos.set(h.homeX, h.homeY + 0.5, h.homeZ);
      h.vel.set(0, 0, 0);
      h.pitch = 0;
      h.roll = 0;
      h.grounded = true;
      h.peakAltitude = h.homeY;
      onWaterRecovery?.('Returned safely to helipad.');
      return;
    }

    // Track altitude & handle landing detection
    const wasGrounded = h.grounded;
    if (h.pos.y <= surfaceY + 0.05) {
      h.pos.y = surfaceY;
      if (h.vel.y < 0) h.vel.y = 0;
      h.grounded = true;
      h.vel.x *= Math.max(0, 1 - dt * 6);
      h.vel.z *= Math.max(0, 1 - dt * 6);

      if (!wasGrounded && h.peakAltitude >= 10) {
        const pad = HELIPADS.find((p) => Math.hypot(h.pos.x - p.x, h.pos.z - p.z) <= p.radius + 6);
        const ap = this.isInsideAirportZone(h.pos.x, h.pos.z);
        onLanding?.({
          aircraftId: h.id,
          kind: 'helicopter',
          airportId: ap,
          helipadId: pad?.id ?? null,
        });
        h.peakAltitude = surfaceY;
      }
    } else {
      h.grounded = false;
      if (h.pos.y > h.peakAltitude) h.peakAltitude = h.pos.y;
    }

    // Expressive visual pitch & bank roll (auto-levels cleanly on hover!)
    const targetPitch = h.grounded ? 0 : input.forward * 0.22;
    const targetRoll = h.grounded ? 0 : -input.steer * 0.28;
    h.pitch += (targetPitch - h.pitch) * Math.min(1, dt * 5.2);
    h.roll += (targetRoll - h.roll) * Math.min(1, dt * 5.2);
  }

  private stepAeroplane(
    a: AeroplaneUnit,
    dt: number,
    input: AviationInput,
    collisions: CollisionSystem,
    onLanding?: (ev: FlightLandingEvent) => void,
    onWaterRecovery?: (label: string) => void
  ): void {
    // Throttle control (dedicated throttle keys/buttons + intuitive W/S forward control)
    let thrDelta = 0;
    if (input.throttleUp || input.forward > 0.25) thrDelta += 0.52;
    if (input.throttleDown || input.forward < -0.25) thrDelta -= 0.58;
    if (input.brake) thrDelta -= 0.72;
    a.throttle = Math.max(0, Math.min(1, a.throttle + thrDelta * dt));

    const terrainY = Math.max(0, hillHeightAt(a.pos.x, a.pos.z));
    const groundY = terrainY + a.groundOffsetY;

    if (a.grounded) {
      // Smooth runway / taxiway acceleration & braking
      const targetSpd = a.throttle * a.model.maxSpeedMs * 0.85;
      const accel = targetSpd > a.speedMs ? 13.5 : 8.0;
      a.speedMs += Math.sign(targetSpd - a.speedMs) * Math.min(Math.abs(targetSpd - a.speedMs), accel * dt);
      if (input.brake) {
        a.speedMs = Math.max(0, a.speedMs - 24 * dt);
      }

      // Nosewheel steering when rolling
      if (Math.abs(input.steer) > 0.02 && a.speedMs > 0.4) {
        const steerScale = Math.min(1, a.speedMs / 10) * (a.speedMs > 22 ? 0.55 : 1.0);
        a.yaw = wrapAngle(a.yaw - input.steer * 1.15 * steerScale * dt);
      }

      // Move forward
      a.pos.x += Math.sin(a.yaw) * a.speedMs * dt;
      a.pos.z += Math.cos(a.yaw) * a.speedMs * dt;
      a.pos.y = groundY;
      a.roll += (0 - a.roll) * Math.min(1, dt * 6);

      // Gentle building collision check only inside ground apron areas
      const hit = collisions.resolveCircle(a.pos.x, a.pos.z, 5.2, _colOut);
      if (hit) {
        a.pos.x = _colOut.x;
        a.pos.z = _colOut.z;
        a.speedMs *= 0.25;
      }

      // Takeoff rotation when at takeoff speed (or helpful auto-lift above 1.2x takeoff speed!)
      const wantsLift = input.climb && a.speedMs >= a.model.takeoffSpeedMs * 0.86;
      const autoLift = a.throttle > 0.82 && a.speedMs >= a.model.takeoffSpeedMs * 1.24;
      if (wantsLift || autoLift) {
        a.grounded = false;
        a.pitch = -0.18;
        a.verticalSpeedMs = 6.5;
        a.pos.y = groundY + 0.45;
      } else {
        a.pitch += (0 - a.pitch) * Math.min(1, dt * 6);
      }
    } else {
      // Airborne smooth arcade flight physics
      const minCruise = a.model.takeoffSpeedMs * 0.78;
      const targetSpd = minCruise + a.throttle * (a.model.maxSpeedMs - minCruise);
      a.speedMs += (targetSpd - a.speedMs) * Math.min(1, dt * 1.65);
      if (input.brake) {
        a.speedMs = Math.max(a.model.takeoffSpeedMs * 0.62, a.speedMs - 14 * dt);
      }

      // Bank-to-turn heading steering
      const targetRoll = -input.steer * 0.52;
      a.roll += (targetRoll - a.roll) * Math.min(1, dt * 3.8);
      a.yaw = wrapAngle(a.yaw - input.steer * 1.05 * dt);

      // Pitch control (climb = nose up, negative Three.js X rotation when nose is +Z)
      let targetPitch = 0;
      if (input.climb) targetPitch = -0.28;
      else if (input.descend) targetPitch = 0.24;
      else if (a.throttle < 0.22) targetPitch = 0.08; // gentle glide on low throttle
      a.pitch += (targetPitch - a.pitch) * Math.min(1, dt * 3.5);

      const climbRate = -Math.sin(a.pitch) * a.speedMs;
      a.verticalSpeedMs += (climbRate - a.verticalSpeedMs) * Math.min(1, dt * 4.5);

      const horizSpd = Math.cos(a.pitch) * a.speedMs;
      a.pos.x += Math.sin(a.yaw) * horizSpd * dt;
      a.pos.z += Math.cos(a.yaw) * horizSpd * dt;
      a.pos.y += a.verticalSpeedMs * dt;

      if (a.pos.y > a.peakAltitude) a.peakAltitude = a.pos.y;

      // Auto-extend gear when descending low & slow for forgiving arcade landings
      const agl = a.pos.y - groundY;
      if (agl < 16 && a.throttle < 0.45 && !a.gearTargetDown) {
        a.gearTargetDown = true;
      }

      // Ceiling cap
      if (a.pos.y > AIRSPACE_MAX_ALTITUDE) {
        a.pos.y = AIRSPACE_MAX_ALTITUDE;
        a.pitch = Math.max(0, a.pitch);
        a.verticalSpeedMs = Math.min(0, a.verticalSpeedMs);
      }

      // Soft airspace boundary turn-back so plane never leaves the skybox
      const distX = Math.abs(a.pos.x);
      const distZ = Math.abs(a.pos.z);
      this.nearBoundary =
        distX > AIRSPACE_HALF_EXTENT - 75 ||
        distZ > AIRSPACE_HALF_EXTENT - 75 ||
        a.pos.y > AIRSPACE_MAX_ALTITUDE - 12;
      if (distX > AIRSPACE_HALF_EXTENT || distZ > AIRSPACE_HALF_EXTENT) {
        const toCenterYaw = Math.atan2(-a.pos.x, -a.pos.z);
        const diff = wrapAngle(toCenterYaw - a.yaw);
        a.yaw = wrapAngle(a.yaw + diff * Math.min(1, dt * 2.2));
        a.pos.x = Math.max(-AIRSPACE_HALF_EXTENT - 14, Math.min(AIRSPACE_HALF_EXTENT + 14, a.pos.x));
        a.pos.z = Math.max(-AIRSPACE_HALF_EXTENT - 14, Math.min(AIRSPACE_HALF_EXTENT + 14, a.pos.z));
      }

      // Ocean water recovery
      if (a.pos.z > 246 && a.pos.y <= a.groundOffsetY + 1.2) {
        const ap = this.findNearestAirport(a.pos.x, a.pos.z);
        a.pos.set(ap.takeoffStart.x, a.groundOffsetY, ap.takeoffStart.z);
        a.yaw = ap.takeoffStart.yaw;
        a.pitch = 0;
        a.roll = 0;
        a.speedMs = 0;
        a.verticalSpeedMs = 0;
        a.throttle = 0;
        a.gearTargetDown = true;
        a.gearProgress = 1;
        a.grounded = true;
        a.peakAltitude = 0;
        onWaterRecovery?.(`Recovered safely to ${ap.shortName} runway.`);
        return;
      }

      // Touchdown detection
      if (a.pos.y <= groundY) {
        a.pos.y = groundY;
        a.verticalSpeedMs = 0;
        a.pitch = 0;
        a.roll = 0;
        a.gearTargetDown = true;
        a.gearProgress = Math.max(a.gearProgress, 0.85);
        a.grounded = true;
        a.speedMs *= 0.72;
        if (a.peakAltitude >= 12) {
          const ap = this.isInsideAirportZone(a.pos.x, a.pos.z);
          onLanding?.({
            aircraftId: a.id,
            kind: 'aeroplane',
            airportId: ap,
            helipadId: null,
          });
          a.peakAltitude = 0;
        }
      }
    }
  }

  private applyAirspaceBounds(pos: THREE.Vector3, vel: THREE.Vector3): void {
    const soft = AIRSPACE_HALF_EXTENT - 65;
    this.nearBoundary =
      Math.abs(pos.x) > soft ||
      Math.abs(pos.z) > soft ||
      pos.y > AIRSPACE_MAX_ALTITUDE - 12;

    if (pos.x < -AIRSPACE_HALF_EXTENT) {
      pos.x = -AIRSPACE_HALF_EXTENT;
      vel.x = Math.max(0, vel.x);
    } else if (pos.x > AIRSPACE_HALF_EXTENT) {
      pos.x = AIRSPACE_HALF_EXTENT;
      vel.x = Math.min(0, vel.x);
    }
    if (pos.z < -AIRSPACE_HALF_EXTENT) {
      pos.z = -AIRSPACE_HALF_EXTENT;
      vel.z = Math.max(0, vel.z);
    } else if (pos.z > AIRSPACE_HALF_EXTENT) {
      pos.z = AIRSPACE_HALF_EXTENT;
      vel.z = Math.min(0, vel.z);
    }
  }

  private findNearestAirport(x: number, z: number) {
    let best = AIRPORTS[0];
    let bestD = Infinity;
    for (const ap of AIRPORTS) {
      const d = Math.hypot(x - ap.runwayCenter.x, z - ap.runwayCenter.z);
      if (d < bestD) {
        bestD = d;
        best = ap;
      }
    }
    return best;
  }

  private isInsideAirportZone(x: number, z: number): 'mkia' | 'pwani_strip' | null {
    if (x >= -418 && x <= -126 && z >= -282 && z <= -142) return 'mkia';
    if (x >= 132 && x <= 322 && z >= 142 && z <= 212) return 'pwani_strip';
    return null;
  }

  private syncUnitTransform(u: ActiveUnit): void {
    u.group.position.copy(u.pos);
    u.group.rotation.order = 'YXZ';
    u.group.rotation.set(u.pitch, u.yaw, u.roll);

    const groundY = Math.max(0.06, hillHeightAt(u.pos.x, u.pos.z) + 0.08);
    const agl = Math.max(0, u.pos.y - groundY);
    u.shadow.position.set(u.pos.x, groundY, u.pos.z);
    u.shadow.rotation.z = -u.yaw;
    const mat = u.shadow.material as THREE.MeshBasicMaterial;
    mat.opacity = Math.max(0.04, 0.42 * (1 - agl / 58));
    const scale = 1 + agl * 0.014;
    u.shadow.scale.set(scale, scale, 1);
  }

  // =========================================================================
  // CAMERA POSITIONING (External / Cockpit / Cabin L & R / Scenic Orbit)
  // =========================================================================
  applyFlightCamera(camera: THREE.PerspectiveCamera, dt: number): boolean {
    if (!this.activeUnit) return false;
    const u = this.activeUnit;
    const isHeli = u.kind === 'helicopter';

    if (this.cameraMode === 'cockpit') {
      _euler.set(u.pitch, u.yaw, u.roll * 0.45, 'YXZ');
      _quat.setFromEuler(_euler);
      _localOffset.set(0, isHeli ? 2.18 : 0.72, isHeli ? 1.52 : u.model.kind === 'jet' ? 7.65 : 6.55);
      _localOffset.applyQuaternion(_quat);
      _camPos.copy(u.pos).add(_localOffset);

      const lookYaw = u.yaw + this.lookYawOffset;
      const lookPitch = u.pitch + this.lookPitchOffset * 0.55;
      _camLook.set(
        _camPos.x + Math.sin(lookYaw) * 28,
        _camPos.y - Math.sin(lookPitch) * 24,
        _camPos.z + Math.cos(lookYaw) * 28
      );
      camera.position.copy(_camPos);
      camera.lookAt(_camLook);
      return true;
    }

    if (this.cameraMode === 'cabin_left' || this.cameraMode === 'cabin_right') {
      const side = this.cameraMode === 'cabin_right' ? -1 : 1; // +Z nose => -X is starboard (right)
      _euler.set(u.pitch * 0.6, u.yaw, u.roll * 0.5, 'YXZ');
      _quat.setFromEuler(_euler);
      _localOffset.set(
        side * (isHeli ? 0.92 : 1.05),
        isHeli ? 1.98 : 0.35,
        isHeli ? 0.15 : 1.8
      );
      _localOffset.applyQuaternion(_quat);
      _camPos.copy(u.pos).add(_localOffset);

      _localLook.set(side * 24, -2.6 + this.lookPitchOffset * 14, 4 + Math.sin(this.lookYawOffset) * 16);
      _localLook.applyQuaternion(_quat);
      _camLook.copy(_camPos).add(_localLook);
      camera.position.copy(_camPos);
      camera.lookAt(_camLook);
      return true;
    }

    if (this.cameraMode === 'orbit') {
      const dist = isHeli ? 16.5 : 29;
      const ang = u.yaw + Math.PI + this.elapsed * 0.35 + this.lookYawOffset;
      _camPos.set(
        u.pos.x + Math.sin(ang) * dist,
        Math.max(2.2, u.pos.y + (isHeli ? 6.2 : 9.2) + this.lookPitchOffset * 10),
        u.pos.z + Math.cos(ang) * dist
      );
      _camLook.set(u.pos.x, u.pos.y + (isHeli ? 1.6 : 0.8), u.pos.z);
      camera.position.lerp(_camPos, Math.min(1, dt * 6));
      camera.lookAt(_camLook);
      return true;
    }

    // Default: smooth banking third-person external chase camera
    const chaseDist = isHeli ? 13.5 : 23.5;
    const chaseHeight = isHeli ? 5.1 : 7.2;
    const camYaw = u.yaw + Math.PI + this.lookYawOffset;
    _camPos.set(
      u.pos.x + Math.sin(camYaw) * chaseDist,
      Math.max(1.8, u.pos.y + chaseHeight + this.lookPitchOffset * 9),
      u.pos.z + Math.cos(camYaw) * chaseDist
    );
    _camLook.set(
      u.pos.x + Math.sin(u.yaw) * (isHeli ? 4 : 8),
      u.pos.y + (isHeli ? 1.7 : 0.9),
      u.pos.z + Math.cos(u.yaw) * (isHeli ? 4 : 8)
    );
    camera.position.lerp(_camPos, Math.min(1, dt * 7.5));
    camera.lookAt(_camLook);
    return true;
  }

  // =========================================================================
  // HUD / AUDIO / MINIMAP SNAPSHOTS
  // =========================================================================
  getHudState(): TransportHudState | null {
    if (!this.activeUnit) return null;
    const u = this.activeUnit;
    const nearestAp = this.findNearestAirport(u.pos.x, u.pos.z);
    const seatMode: 'cockpit' | 'cabin' =
      this.cameraMode === 'cabin_left' || this.cameraMode === 'cabin_right' ? 'cabin' : 'cockpit';

    if (u.kind === 'helicopter') {
      const groundY = this.getHelicopterSurfaceY(u.pos.x, u.pos.z);
      const alt = Math.max(0, Math.round(u.pos.y - groundY));
      const spdMs = Math.hypot(u.vel.x, u.vel.z);
      const phase: TransportHudState['flightPhase'] = u.grounded
        ? 'parked'
        : spdMs < 2.2
          ? 'hover'
          : 'cruise';
      return {
        mode: 'helicopter',
        vehicleName: u.model.name,
        cameraMode: this.cameraMode,
        cameraLabel: cameraModeLabel(this.cameraMode),
        speedKmh: Math.round(spdMs * 3.6),
        altitudeM: alt,
        headingDeg: headingDegFromYaw(u.yaw),
        aircraftId: u.id,
        rotorRpmPct: Math.round(u.rpm * 100),
        isGrounded: u.grounded,
        canExitSafely: this.canExitSafely(),
        seatMode,
        flightPhase: phase,
        nearBoundary: this.nearBoundary,
        canAutoLineup: false,
        nearestAirportName: nearestAp.shortName,
      };
    }

    const alt = Math.max(0, Math.round(u.pos.y - u.groundOffsetY));
    const phase: TransportHudState['flightPhase'] = u.grounded
      ? u.speedMs < 1.2
        ? 'parked'
        : u.speedMs >= u.model.takeoffSpeedMs * 0.7
          ? 'takeoff'
          : 'taxi'
      : alt < 18 && u.throttle < 0.45
        ? 'approach'
        : 'cruise';

    return {
      mode: 'aeroplane',
      vehicleName: u.model.name,
      cameraMode: this.cameraMode,
      cameraLabel: cameraModeLabel(this.cameraMode),
      speedKmh: Math.round(u.speedMs * 3.6),
      altitudeM: alt,
      headingDeg: headingDegFromYaw(u.yaw),
      aircraftId: u.id,
      throttlePct: Math.round(u.throttle * 100),
      gearDown: u.gearTargetDown,
      isGrounded: u.grounded,
      canExitSafely: this.canExitSafely(),
      seatMode,
      flightPhase: phase,
      nearBoundary: this.nearBoundary,
      canAutoLineup: u.grounded && u.speedMs < 8,
      nearestAirportName: nearestAp.shortName,
    };
  }

  getAudioState(): AviationAudioState {
    if (!this.activeUnit) {
      return { active: false, kind: 'none', rpm: 0, throttle: 0, speedMs: 0 };
    }
    if (this.activeUnit.kind === 'helicopter') {
      return {
        active: true,
        kind: 'helicopter',
        rpm: this.activeUnit.rpm,
        throttle: Math.min(1, Math.hypot(this.activeUnit.vel.x, this.activeUnit.vel.z) / 34),
        speedMs: Math.hypot(this.activeUnit.vel.x, this.activeUnit.vel.z),
      };
    }
    return {
      active: true,
      kind: this.activeUnit.model.kind,
      rpm: 0.35 + this.activeUnit.throttle * 0.65,
      throttle: this.activeUnit.throttle,
      speedMs: this.activeUnit.speedMs,
    };
  }

  appendMiniMapEntities(out: MiniMapEntity[]): void {
    for (const p of HELIPADS) {
      out.push({
        id: p.id,
        x: p.x,
        z: p.z,
        kind: 'helipad',
        color: p.accentColor,
        label: p.code,
      });
    }
    for (const h of this.helicopters) {
      out.push({
        id: h.id,
        x: h.pos.x,
        z: h.pos.z,
        yaw: h.yaw,
        kind: 'aircraft',
        color: '#facc15',
        label: h.model.name,
      });
    }
    for (const a of this.aeroplanes) {
      out.push({
        id: a.id,
        x: a.pos.x,
        z: a.pos.z,
        yaw: a.yaw,
        kind: 'aircraft',
        color: '#38bdf8',
        label: a.model.name,
      });
    }
  }

  applyQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    if (this.ambientJet) this.ambientJet.visible = quality !== 'low';
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
  }
}
