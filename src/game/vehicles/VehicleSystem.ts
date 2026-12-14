import * as THREE from 'three';
import { CollisionSystem } from '../physics/CollisionSystem';
import type { InputState, MiniMapEntity, NearbyInteraction, VehicleType } from '../types';
import { expresswaySurfaceAt } from '../world/CityData';
import { buildVehicleModel, type BuiltVehicleMesh } from './VehicleBuilder';

export interface VehicleSpec {
  type: VehicleType;
  displayName: string;
  maxSpeed: number; // m/s
  reverseSpeed: number;
  accel: number;
  brakeDecel: number;
  steerRate: number;
  drag: number;
  color: string;
  /** Optional future Nganya/Matatu route livery hook for expansion packs */
  nganyaRouteTag?: string;
}

export const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  sedan: {
    type: 'sedan',
    displayName: 'Savanna Sedan',
    maxSpeed: 24, // ~86 km/h
    reverseSpeed: 7.5,
    accel: 13.5,
    brakeDecel: 24,
    steerRate: 2.35,
    drag: 2.1,
    color: '#94a3b8',
  },
  taxi: {
    type: 'taxi',
    displayName: 'Mji Mkuu Taxi',
    maxSpeed: 25, // ~90 km/h
    reverseSpeed: 8,
    accel: 14.5,
    brakeDecel: 26,
    steerRate: 2.5,
    drag: 2.2,
    color: '#eab308',
  },
  suv: {
    type: 'suv',
    displayName: 'Rift 4x4 SUV',
    maxSpeed: 22.5, // ~81 km/h
    reverseSpeed: 7,
    accel: 12.2,
    brakeDecel: 23,
    steerRate: 2.15,
    drag: 2.4,
    color: '#1f513b',
  },
  motorcycle: {
    type: 'motorcycle',
    displayName: 'Boda Boda 150',
    maxSpeed: 28, // ~100 km/h
    reverseSpeed: 4.5,
    accel: 18.5,
    brakeDecel: 28,
    steerRate: 3.15,
    drag: 1.9,
    color: '#dc2626',
  },
  minibus: {
    type: 'minibus',
    displayName: 'Nganya Matatu',
    maxSpeed: 20, // ~72 km/h
    reverseSpeed: 6,
    accel: 10.2,
    brakeDecel: 20,
    steerRate: 1.85,
    drag: 2.5,
    color: '#f4f1ea',
    nganyaRouteTag: 'MJI MKUU · METRO NGANYA',
  },
  matatu: {
    type: 'matatu',
    displayName: 'Super Metro HiAce',
    maxSpeed: 22,
    reverseSpeed: 6.5,
    accel: 12,
    brakeDecel: 22,
    steerRate: 2.1,
    drag: 2.2,
    color: '#ffffff',
    nganyaRouteTag: 'ROUTE 23 · CBD - WESTLANDS (SUPER METRO)',
  },
  nganya: {
    type: 'nganya',
    displayName: 'Customized Urban Nganya',
    maxSpeed: 25,
    reverseSpeed: 7.5,
    accel: 14.5,
    brakeDecel: 25,
    steerRate: 2.4,
    drag: 2.1,
    color: '#3b82f6',
    nganyaRouteTag: 'ROUTE 58 · CBD - EASTLANDS (UMOINNER)',
  },
  long_distance_matatu: {
    type: 'long_distance_matatu',
    displayName: 'Long-Distance Commuter',
    maxSpeed: 26,
    reverseSpeed: 7,
    accel: 13,
    brakeDecel: 24,
    steerRate: 1.9,
    drag: 2.4,
    color: '#dc2626',
    nganyaRouteTag: 'ROUTE 111 · CBD - KAREN (METRO TRANS)',
  },
};

export function isMatatuVehicleType(type: VehicleType): boolean {
  return (
    type === 'minibus' ||
    type === 'matatu' ||
    type === 'nganya' ||
    type === 'long_distance_matatu'
  );
}

export interface DrivableVehicle {
  id: string;
  spec: VehicleSpec;
  mesh: BuiltVehicleMesh;
  position: THREE.Vector3;
  prevPosition: THREE.Vector3;
  yaw: number;
  prevYaw: number;
  speed: number; // signed forward speed (m/s)
  steerAngle: number;
  isBraking: boolean;
  bodyPitch: number;
  bodyRoll: number;
  pitchVel: number;
  rollVel: number;
  suspY: number;
  suspVel: number;
  roadPhase: number;
  doorOpenAmount: number;
  doorHoldTimer: number;
  variantIndex: number;
}

const _colOut = { x: 0, z: 0, hitNormalX: 0, hitNormalZ: 0 };

function lerpVehicleYaw(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export class VehicleSystem {
  public readonly group = new THREE.Group();
  public readonly vehicles: DrivableVehicle[] = [];
  public activeVehicle: DrivableVehicle | null = null;
  private readonly contactShadowTex: THREE.Texture;
  private readonly enableShadows: boolean;
  private readonly headlightBeam: THREE.SpotLight;
  private readonly sprayMesh: THREE.InstancedMesh;
  private readonly sprayCount = 28;
  private readonly sprayState: Float32Array; // [x, y, z, vx, vy, vz, age, life] per puff
  private readonly sprayDummy = new THREE.Object3D();
  private sprayCursor = 0;
  private sprayEmitAccum = 0;
  private blinkPhase = 0;
  private lastNightFactor = -1;

  constructor(contactShadowTex: THREE.Texture, enableShadows: boolean) {
    this.contactShadowTex = contactShadowTex;
    this.enableShadows = enableShadows;

    // Single reusable SpotLight attached to active vehicle at night for Android perf
    this.headlightBeam = new THREE.SpotLight(0xfff1c9, 0, 38, Math.PI / 4.2, 0.55, 1.4);
    this.headlightBeam.castShadow = false;
    this.headlightBeam.visible = false;
    this.group.add(this.headlightBeam);
    this.group.add(this.headlightBeam.target);

    // Zero-GC instanced wet-road tire water-spray mist pool (1 draw call when driving in rain)
    const sprayGeo = new THREE.SphereGeometry(0.18, 6, 5);
    const sprayMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.sprayMesh = new THREE.InstancedMesh(sprayGeo, sprayMat, this.sprayCount);
    this.sprayMesh.frustumCulled = false;
    this.sprayMesh.visible = false;
    this.sprayState = new Float32Array(this.sprayCount * 8);
    this.group.add(this.sprayMesh);

    // Spawn all signature vehicle types across natural city spots (CBD preserved)
    this.spawn('veh_sedan_1', 'sedan', -5.2, -14, Math.PI, '#94a3b8'); // Right near player start!
    this.spawn('veh_taxi_1', 'taxi', -18, 48, Math.PI * 0.5, '#eab308'); // Kevin's Taxi Rank
    this.spawn('veh_boda_1', 'motorcycle', -13, 21, 0.35, '#dc2626'); // Near Brian's Duka
    this.spawn('veh_suv_1', 'suv', 18, 46, -Math.PI * 0.5, '#1f513b'); // Near Amina's parking
    this.spawn('veh_matatu_1', 'minibus', 5.2, -20, 0, '#f4f1ea', {
      variantIndex: 1,
      routeCode: 'RTE 24',
      operatorName: 'KAREN SHUTTLE',
    }); // Kenyatta Ave Bus Stop
    this.spawn('veh_sedan_2', 'sedan', 46, -22, Math.PI, '#1d4ed8'); // Soko Market parking
    this.spawn('veh_suv_2', 'suv', -84, -30, 0, '#b45309'); // Safari Petrol forecourt

    // Milestone 8: Outer district drivable vehicles
    this.spawn('veh_westgate_sedan', 'sedan', -182, -12, Math.PI * 0.5, '#1e293b'); // Westgate executive sedan
    this.spawn('veh_westgate_taxi', 'taxi', -184, 18, -Math.PI * 0.5, '#eab308'); // Westgate Galleria taxi
    this.spawn('veh_enterprise_suv', 'suv', 176, 18, 0, '#365314'); // Enterprise Auto Garage SUV
    this.spawn('veh_enterprise_matatu', 'minibus', 186, -12, Math.PI, '#f4f1ea', {
      variantIndex: 2,
      routeCode: 'RTE 19C',
      operatorName: 'INDUSTRIAL SACCO',
    }); // Enterprise Depot Matatu
    this.spawn('veh_karen_suv', 'suv', -14, -186, Math.PI, '#475569'); // Karen-Ridge Estate 4x4
    this.spawn('veh_karen_boda', 'motorcycle', 14, -188, -0.4, '#b91c1c'); // Jacaranda Park Boda
    this.spawn('veh_pwani_taxi', 'taxi', -16, 184, Math.PI * 0.5, '#eab308'); // Pwani Promenade taxi
    this.spawn('veh_pwani_boda', 'motorcycle', 18, 186, -Math.PI * 0.5, '#0f766e'); // Pwani coastal Boda

    // Expanded Nairobi-inspired outer ring vehicles
    this.spawn('veh_westlands_taxi', 'taxi', -332, -8, Math.PI * 0.5, '#eab308'); // Westlands Acacia Roundabout
    this.spawn('veh_westlands_nganya', 'minibus', -354, 72, Math.PI * 0.5, '#f4f1ea', {
      variantIndex: 0,
      routeCode: 'RTE 115',
      operatorName: 'WESTLANDS METRO',
    }); // Westlands Terminus High-Roof
    this.spawn('veh_upperhill_sedan', 'sedan', -348, 228, Math.PI * 0.5, '#334155'); // Upper Hill Financial Blvd
    this.spawn('veh_uhuru_boda', 'motorcycle', -152, 166, -0.5, '#dc2626'); // Uhuru Park / Parliament corner
    this.spawn('veh_uni_suv', 'suv', 24, -300, Math.PI * 0.5, '#0f766e'); // University & Museum Blvd
    this.spawn('veh_eastlands_nganya', 'minibus', 318, -22, 0, '#f4f1ea', {
      variantIndex: 2,
      routeCode: 'RTE 36',
      operatorName: 'EASTLANDS SACCO',
    }); // Eastlands Matatu Terminus
    this.spawn('veh_eastlands_sedan', 'sedan', 304, 34, Math.PI, '#1e293b'); // Eastlands Rail Museum Ave
    this.spawn('veh_super_metro', 'matatu', 8.5, -24, 0, '#ffffff', {
      variantIndex: 0,
      routeCode: 'RTE 23',
      operatorName: 'SUPER METRO',
    }); // Kenyatta Ave Super Metro Stage
    this.spawn('veh_umoinner_nganya', 'nganya', 324, -28, 0, '#3b82f6', {
      variantIndex: 0,
      routeCode: 'RTE 58',
      operatorName: 'MJI MKUU WAVE',
    }); // Eastlands Umoinner Nganya Stage
    this.spawn('veh_coast_express', 'long_distance_matatu', -346, 68, Math.PI * 0.5, '#dc2626', {
      variantIndex: 0,
      routeCode: 'RTE 125',
      operatorName: 'PWANI EXPRESS',
    }); // Westlands Coast Express Terminus
  }

  private getDefaultMatatuOptions(type: VehicleType, variantSeed: number) {
    if (type === 'nganya') {
      return {
        variantIndex: variantSeed % 3,
        routeCode: 'RTE 58',
        operatorName: ['MJI MKUU WAVE', 'MTAA KING', 'GALAXY EXPRESS'][variantSeed % 3],
      };
    }
    if (type === 'long_distance_matatu') {
      return { variantIndex: variantSeed % 3, routeCode: 'RTE 125', operatorName: 'PWANI EXPRESS' };
    }
    if (type === 'matatu') {
      return { variantIndex: 0, routeCode: 'RTE 23', operatorName: 'SUPER METRO' };
    }
    return { variantIndex: variantSeed % 3, routeCode: 'RTE 106', operatorName: 'KAREN SHUTTLE' };
  }

  private spawn(
    id: string,
    type: VehicleType,
    x: number,
    z: number,
    yaw: number,
    color?: string,
    matatuOpts?: { variantIndex?: number; routeCode?: string; operatorName?: string }
  ): DrivableVehicle {
    const spec = VEHICLE_SPECS[type];
    const variantIndex = matatuOpts?.variantIndex ?? this.vehicles.length;
    const opts = isMatatuVehicleType(type)
      ? matatuOpts ?? this.getDefaultMatatuOptions(type, variantIndex)
      : undefined;
    const mesh = buildVehicleModel(
      type,
      color || spec.color,
      this.contactShadowTex,
      this.enableShadows,
      opts
    );
    const pos = new THREE.Vector3(x, 0.02, z);
    mesh.root.position.copy(pos);
    mesh.root.rotation.y = yaw;
    this.group.add(mesh.root);

    const v: DrivableVehicle = {
      id,
      spec,
      mesh,
      position: pos,
      prevPosition: pos.clone(),
      yaw,
      prevYaw: yaw,
      speed: 0,
      steerAngle: 0,
      isBraking: false,
      bodyPitch: 0,
      bodyRoll: 0,
      pitchVel: 0,
      rollVel: 0,
      suspY: 0,
      suspVel: 0,
      roadPhase: Math.random() * 20,
      doorOpenAmount: 0,
      doorHoldTimer: 0,
      variantIndex,
    };
    this.vehicles.push(v);
    return v;
  }

  /**
   * Delivers an owned vehicle near the player safely on clear ground.
   */
  summonVehicle(type: VehicleType, playerPos: THREE.Vector3, playerYaw: number, collisions: CollisionSystem): DrivableVehicle {
    const existing = this.vehicles.find((v) => v.spec.type === type && v !== this.activeVehicle);
    const spawnX = playerPos.x + Math.sin(playerYaw) * 5.2;
    const spawnZ = playerPos.z + Math.cos(playerYaw) * 5.2;
    collisions.resolveCircle(spawnX, spawnZ, 2.6, _colOut);

    if (existing) {
      existing.position.set(_colOut.x, 0.02, _colOut.z);
      existing.yaw = playerYaw + Math.PI * 0.5;
      existing.speed = 0;
      existing.prevPosition.copy(existing.position);
      existing.prevYaw = existing.yaw;
      if (isMatatuVehicleType(type)) existing.doorHoldTimer = 2.4;
      existing.mesh.root.position.copy(existing.position);
      existing.mesh.root.rotation.y = existing.yaw;
      return existing;
    }
    return this.spawn(`veh_owned_${type}_${Date.now()}`, type, _colOut.x, _colOut.z, playerYaw + Math.PI * 0.5);
  }

  findNearestVehicle(playerPos: THREE.Vector3, maxRange = 4.6): NearbyInteraction | null {
    if (this.activeVehicle) return null;
    let best: DrivableVehicle | null = null;
    let bestDist = maxRange;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.position.x - playerPos.x, v.position.z - playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    if (!best) return null;
    const sublabel =
      best.spec.type === 'motorcycle'
        ? 'Boda Boda'
        : best.spec.type === 'long_distance_matatu'
        ? 'INTERCITY PSV'
        : best.spec.type.toUpperCase();
    return {
      kind: 'vehicle',
      id: best.id,
      label: `Drive ${best.spec.displayName}`,
      sublabel,
      distance: bestDist,
    };
  }

  enterVehicle(vehicleId: string): DrivableVehicle | null {
    const v = this.vehicles.find((item) => item.id === vehicleId);
    if (!v) return null;
    this.activeVehicle = v;
    if (isMatatuVehicleType(v.spec.type)) {
      v.doorHoldTimer = 2.6;
    }
    return v;
  }

  exitVehicle(collisions: CollisionSystem): { x: number; z: number; yaw: number; y: number } | null {
    const v = this.activeVehicle;
    if (!v) return null;
    // Place player on left curb side of vehicle (safe offset outside sliding door)
    const sideOffset =
      v.spec.type === 'motorcycle'
        ? 1.25
        : v.spec.type === 'long_distance_matatu'
        ? 2.35
        : isMatatuVehicleType(v.spec.type)
        ? 2.25
        : 2.15;
    const lx = v.position.x + Math.cos(v.yaw) * sideOffset;
    const lz = v.position.z - Math.sin(v.yaw) * sideOffset;
    collisions.resolveCircle(lx, lz, 0.5, _colOut);
    const result = { x: _colOut.x, z: _colOut.z, yaw: v.yaw, y: Math.max(0, v.position.y - 0.02) };
    if (isMatatuVehicleType(v.spec.type)) {
      v.doorHoldTimer = 3.2;
    }
    this.activeVehicle = null;
    v.isBraking = false;
    return result;
  }

  capturePrevStates(): void {
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      v.prevPosition.copy(v.position);
      v.prevYaw = v.yaw;
    }
  }

  applyVisualInterpolation(alpha: number): void {
    if (alpha >= 0.999) {
      for (let i = 0; i < this.vehicles.length; i++) {
        const v = this.vehicles[i];
        v.mesh.root.position.copy(v.position);
        v.mesh.root.rotation.y = v.yaw;
      }
      return;
    }
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v !== this.activeVehicle && Math.abs(v.speed) < 0.01 && v.prevPosition.distanceToSquared(v.position) < 1e-6) {
        continue;
      }
      v.mesh.root.position.lerpVectors(v.prevPosition, v.position, alpha);
      v.mesh.root.rotation.y = lerpVehicleYaw(v.prevYaw, v.yaw, alpha);
    }
  }

  update(
    dt: number,
    input: InputState,
    collisions: CollisionSystem,
    nightFactor: number,
    onCollisionBump: (impactSpeed: number) => void,
    wetness = 0,
    enableSpray = true,
    playerPos?: THREE.Vector3,
    viewDistScale = 1.0
  ): void {
    const hlIntensity = 0.25 + nightFactor * 2.1;
    this.blinkPhase += dt;
    const blinkOn = Math.sin(this.blinkPhase * 7.2) > 0;
    const nightDirty = Math.abs(nightFactor - this.lastNightFactor) > 0.015;
    if (nightDirty) this.lastNightFactor = nightFactor;
    const focusX = this.activeVehicle ? this.activeVehicle.position.x : playerPos ? playerPos.x : 0;
    const focusZ = this.activeVehicle ? this.activeVehicle.position.z : playerPos ? playerPos.z : 0;
    const scale = Math.max(0.65, Math.min(1.2, viewDistScale));
    const showR = 190 * scale;
    const hideR = showR + 22;
    const showSq = showR * showR;
    const hideSq = hideR * hideR;

    for (const v of this.vehicles) {
      const isActive = v === this.activeVehicle;
      const isMatatu = isMatatuVehicleType(v.spec.type);
      const dxF = v.position.x - focusX;
      const dzF = v.position.z - focusZ;
      const distSqF = dxF * dxF + dzF * dzF;
      const wasVis = v.mesh.root.visible;
      const wantVis =
        isActive ||
        Math.abs(v.speed) > 0.25 ||
        (wasVis ? distSqF <= hideSq : distSqF <= showSq);
      if (wasVis !== wantVis) {
        v.mesh.root.visible = wantVis;
      }

      const isSleeping =
        !isActive &&
        Math.abs(v.speed) < 0.01 &&
        Math.abs(v.suspY) < 0.001 &&
        Math.abs(v.bodyPitch) < 0.001 &&
        Math.abs(v.bodyRoll) < 0.001 &&
        v.doorHoldTimer <= 0 &&
        v.doorOpenAmount < 0.005 &&
        distSqF > 165 * 165;

      if (isSleeping) {
        if (nightDirty) {
          v.mesh.headlightMat.emissiveIntensity = hlIntensity * 0.35;
          v.mesh.brakeLightMat.emissiveIntensity = 0.18 + nightFactor * 0.72;
        }
        continue;
      }

      v.mesh.headlightMat.emissiveIntensity = isActive ? Math.max(0.55, hlIntensity) : hlIntensity * 0.35;

      const prevSpeed = v.speed;
      if (isActive) {
        // Combine keyboard WASD/arrows (moveY/moveX) with dedicated mobile pedals/steering
        const gas = Math.max(input.throttle, input.moveY > 0.05 ? input.moveY : 0);
        const rev = Math.max(input.reverse, input.moveY < -0.05 ? -input.moveY : 0);
        const steerInput =
          Math.abs(input.steer) > 0.05 ? input.steer : Math.abs(input.moveX) > 0.05 ? input.moveX : 0;

        v.isBraking = input.brake || (rev > 0.1 && v.speed > 0.8);

        if (input.brake) {
          // Handbrake deceleration
          const dec = v.spec.brakeDecel * 1.15 * dt;
          if (Math.abs(v.speed) <= dec) v.speed = 0;
          else v.speed -= Math.sign(v.speed) * dec;
        } else if (gas > 0.05) {
          v.speed = Math.min(v.spec.maxSpeed, v.speed + gas * v.spec.accel * dt);
        } else if (rev > 0.05) {
          if (v.speed > 0.5) {
            v.speed = Math.max(0, v.speed - rev * v.spec.brakeDecel * dt);
          } else {
            v.speed = Math.max(-v.spec.reverseSpeed, v.speed - rev * v.spec.accel * 0.72 * dt);
          }
        } else {
          // Natural rolling resistance
          v.speed = THREE.MathUtils.damp(v.speed, 0, v.spec.drag, dt);
          if (Math.abs(v.speed) < 0.04) v.speed = 0;
        }

        // Smooth wheel steering angle (-steerInput: +X right turns yaw clockwise = negative)
        const targetSteer = -steerInput * 0.44;
        v.steerAngle = THREE.MathUtils.damp(v.steerAngle, targetSteer, 11, dt);

        if (Math.abs(v.speed) > 0.15) {
          const speedFactor = THREE.MathUtils.clamp(Math.abs(v.speed) / 5.5, 0.25, 1.0);
          const highSpeedEase = 1 - THREE.MathUtils.clamp((Math.abs(v.speed) - 16) / 34, 0, 0.35);
          const dirSign = v.speed >= 0 ? 1 : -1;
          v.yaw += v.steerAngle * v.spec.steerRate * speedFactor * highSpeedEase * dirSign * dt;
        }

        // Second-order spring-damper suspension (squat/dive, lateral roll, realistic road-bump bounce)
        const accelDelta = (v.speed - prevSpeed) / Math.max(dt, 0.008);
        const isMoto = v.spec.type === 'motorcycle';
        const isTall = v.spec.type === 'suv' || isMatatu;
        const targetPitch = THREE.MathUtils.clamp(
          -accelDelta * (isTall ? 0.004 : 0.0034),
          -0.058,
          0.058
        );
        const targetRoll = isMoto
          ? -v.steerAngle * Math.min(1, Math.abs(v.speed) / 10) * 0.58
          : v.steerAngle * Math.min(1, Math.abs(v.speed) / 13) * (isTall ? 0.125 : 0.095);

        const cDt = Math.min(dt, 0.05);
        const stiff = isMoto ? 68 : isTall ? 44 : 56;
        const dampC = isMoto ? 12.5 : isTall ? 9.2 : 11.0;
        v.pitchVel += ((targetPitch - v.bodyPitch) * stiff - v.pitchVel * dampC) * cDt;
        v.bodyPitch = THREE.MathUtils.clamp(v.bodyPitch + v.pitchVel * cDt, -0.075, 0.075);
        v.rollVel += ((targetRoll - v.bodyRoll) * stiff - v.rollVel * dampC) * cDt;
        v.bodyRoll = THREE.MathUtils.clamp(
          v.bodyRoll + v.rollVel * cDt,
          isMoto ? -0.42 : -0.16,
          isMoto ? 0.42 : 0.16
        );

        // Subtle asphalt seam / aggregate vertical suspension ripple at speed
        const absSpd = Math.abs(v.speed);
        if (absSpd > 0.6) {
          v.roadPhase += absSpd * cDt * 1.45;
          const bumpExc =
            (Math.sin(v.roadPhase * 2.1) * 0.5 + Math.sin(v.roadPhase * 5.3) * 0.5) *
            Math.min(1, absSpd / 18) *
            (isTall ? 0.022 : 0.015);
          v.suspVel += ((bumpExc - v.suspY) * 85 - v.suspVel * 14) * cDt;
        } else {
          v.suspVel += (-v.suspY * 60 - v.suspVel * 12) * cDt;
        }
        v.suspY = THREE.MathUtils.clamp(v.suspY + v.suspVel * cDt, -0.055, 0.055);
      } else {
        // Coasting empty car settles gently on its springs
        v.speed = THREE.MathUtils.damp(v.speed, 0, 3.8, dt);
        if (Math.abs(v.speed) < 0.02) v.speed = 0;
        v.steerAngle = THREE.MathUtils.damp(v.steerAngle, 0, 6, dt);
        v.bodyPitch = THREE.MathUtils.damp(v.bodyPitch, 0, 7, dt);
        v.bodyRoll = THREE.MathUtils.damp(v.bodyRoll, 0, 7, dt);
        v.pitchVel *= 0.85;
        v.rollVel *= 0.85;
        v.suspY = THREE.MathUtils.damp(v.suspY, 0, 9, dt);
        v.suspVel *= 0.85;
        v.isBraking = false;
      }

      // Advance position & resolve building collisions
      if (Math.abs(v.speed) > 0.01) {
        const fwdX = Math.sin(v.yaw);
        const fwdZ = Math.cos(v.yaw);
        const nx = v.position.x + fwdX * v.speed * dt;
        const nz = v.position.z + fwdZ * v.speed * dt;
        const onHighViaduct = v.position.y > 4.2;
        if (onHighViaduct) {
          // Elevated expressway deck rides clear above ground building colliders, bounded by jersey barriers
          v.position.x = nx;
          v.position.z = nz;
          if (v.position.x < 0) {
            if (v.position.x < -299) {
              v.position.z = THREE.MathUtils.clamp(v.position.z, 104 - 5.1, 104 + 5.1);
            } else if (v.position.z > 111) {
              v.position.x = THREE.MathUtils.clamp(v.position.x, -292 - 5.1, -292 + 5.1);
            } else {
              v.position.x = THREE.MathUtils.clamp(v.position.x, -297.1, -286.9);
              v.position.z = THREE.MathUtils.clamp(v.position.z, 98.9, 109.1);
            }
          } else {
            v.position.x = THREE.MathUtils.clamp(v.position.x, 292 - 4.9, 292 + 4.9);
          }
        } else {
          const hit = collisions.resolveCircle(nx, nz, v.mesh.radius, _colOut);
          v.position.x = _colOut.x;
          v.position.z = _colOut.z;
          if (hit && Math.abs(v.speed) > 1.2) {
            const impact = Math.abs(v.speed);
            if (isActive && impact > 4.5) onCollisionBump(impact);
            // Spring jolt impulse on impact
            v.pitchVel += Math.sign(v.speed) * Math.min(0.65, impact * 0.06);
            v.suspVel += Math.min(0.45, impact * 0.04);
            v.speed *= -0.22;
          }
        }
      }

      const expY = expresswaySurfaceAt(v.position.x, v.position.z, Math.max(0, v.position.y - 0.02));
      const targetGroundY = (expY !== null ? expY : 0) + 0.02;
      v.position.y = Math.abs(v.position.y - targetGroundY) < 0.02 ? targetGroundY : THREE.MathUtils.damp(v.position.y, targetGroundY, 24, dt);

      // Animate left-side sliding passenger door, turn indicators & Nganya cabin LEDs
      if (isMatatu && v.mesh.slidingDoorGroup && v.mesh.slidingDoorClosedZ !== undefined && v.mesh.slidingDoorOpenZ !== undefined) {
        if (Math.abs(v.speed) > 1.2) {
          v.doorHoldTimer = 0;
        } else if (v.doorHoldTimer > 0) {
          v.doorHoldTimer = Math.max(0, v.doorHoldTimer - dt);
        }
        const playerNearStopped =
          !isActive &&
          Math.abs(v.speed) < 0.4 &&
          playerPos !== undefined &&
          Math.hypot(v.position.x - playerPos.x, v.position.z - playerPos.z) < 4.3;
        const wantDoorOpen = (v.doorHoldTimer > 0 || playerNearStopped) && Math.abs(v.speed) < 1.2;
        v.doorOpenAmount = THREE.MathUtils.damp(v.doorOpenAmount, wantDoorOpen ? 1 : 0, 8.5, dt);
        v.mesh.slidingDoorGroup.position.z = THREE.MathUtils.lerp(
          v.mesh.slidingDoorClosedZ,
          v.mesh.slidingDoorOpenZ,
          v.doorOpenAmount
        );
      }

      if (v.mesh.leftIndicatorMat && v.mesh.rightIndicatorMat) {
        const hazard = isMatatu && v.doorOpenAmount > 0.15;
        const turnLeft = isActive && v.steerAngle > 0.16;
        const turnRight = isActive && v.steerAngle < -0.16;
        v.mesh.leftIndicatorMat.emissiveIntensity =
          (hazard || turnLeft) && blinkOn ? 2.4 : 0.18 + nightFactor * 0.25;
        v.mesh.rightIndicatorMat.emissiveIntensity =
          (hazard || turnRight) && blinkOn ? 2.4 : 0.18 + nightFactor * 0.25;
      }

      if (v.mesh.cabinLedMat) {
        if (v.spec.type === 'nganya') {
          const pulse = 1.05 + nightFactor * 0.85 + Math.sin(this.blinkPhase * 5.2 + v.variantIndex) * 0.45;
          v.mesh.cabinLedMat.emissiveIntensity = pulse;
        } else {
          v.mesh.cabinLedMat.emissiveIntensity = 0.25 + nightFactor * 0.65;
        }
      }

      // Visual orientation, suspension bounce, lights & wheel spin (position synced after pair separation)
      v.mesh.root.rotation.y = v.yaw;
      v.mesh.bodyPivot.position.y = v.suspY;
      v.mesh.bodyPivot.rotation.x = v.bodyPitch;
      v.mesh.bodyPivot.rotation.z = v.bodyRoll;
      v.mesh.brakeLightMat.emissiveIntensity = v.isBraking ? 2.6 : 0.18 + nightFactor * 0.72;

      for (const pivot of v.mesh.frontSteerPivots) {
        pivot.rotation.y = v.steerAngle;
      }
      const wheelSpin = v.speed * dt * 2.5;
      for (const w of v.mesh.wheels) {
        w.rotation.x += wheelSpin;
      }
    }

    // Symmetric unique-pair vehicle-to-vehicle separation with building-collider re-clamping
    const vCount = this.vehicles.length;
    for (let i = 0; i < vCount; i++) {
      const a = this.vehicles[i];
      for (let j = i + 1; j < vCount; j++) {
        const b = this.vehicles[j];
        if (Math.abs(a.speed) < 0.01 && Math.abs(b.speed) < 0.01 && a !== this.activeVehicle && b !== this.activeVehicle) {
          continue;
        }
        const dx = a.position.x - b.position.x;
        const dz = a.position.z - b.position.z;
        const minDist = a.mesh.radius + b.mesh.radius - 0.35;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDist * minDist) {
          let px = 1;
          let pz = 0;
          let overlap = minDist * 0.5;
          if (dSq > 1e-4) {
            const d = Math.sqrt(dSq);
            px = dx / d;
            pz = dz / d;
            overlap = (minDist - d) * 0.5;
          }
          a.position.x += px * overlap;
          a.position.z += pz * overlap;
          b.position.x -= px * overlap;
          b.position.z -= pz * overlap;

          // Ensure neither separated vehicle is pushed inside a building or world boundary
          collisions.resolveCircle(a.position.x, a.position.z, a.mesh.radius, _colOut);
          a.position.x = _colOut.x;
          a.position.z = _colOut.z;
          collisions.resolveCircle(b.position.x, b.position.z, b.mesh.radius, _colOut);
          b.position.x = _colOut.x;
          b.position.z = _colOut.z;

          if (a === this.activeVehicle && Math.abs(a.speed) > 4.5) {
            onCollisionBump(Math.abs(a.speed));
            a.speed *= 0.45;
          } else if (b === this.activeVehicle && Math.abs(b.speed) > 4.5) {
            onCollisionBump(Math.abs(b.speed));
            b.speed *= 0.45;
          }
        }
      }
    }

    for (const v of this.vehicles) {
      v.mesh.root.position.copy(v.position);
    }

    // Update dynamic night headlight cone on player's active vehicle
    if (this.activeVehicle && nightFactor > 0.25) {
      const av = this.activeVehicle;
      const fx = Math.sin(av.yaw);
      const fz = Math.cos(av.yaw);
      this.headlightBeam.visible = true;
      this.headlightBeam.intensity = nightFactor * 42;
      this.headlightBeam.position.set(av.position.x + fx * 1.8, 1.05, av.position.z + fz * 1.8);
      this.headlightBeam.target.position.set(av.position.x + fx * 18, 0.1, av.position.z + fz * 18);
      this.headlightBeam.target.updateMatrixWorld();
    } else {
      this.headlightBeam.visible = false;
    }

    // Update zero-GC wet-road rear-tire water-spray mist puffs
    const canEmitSpray =
      enableSpray &&
      wetness > 0.15 &&
      this.activeVehicle !== null &&
      Math.abs(this.activeVehicle.speed) > 4.5;
    if (canEmitSpray && this.activeVehicle) {
      const av = this.activeVehicle;
      const spd = Math.abs(av.speed);
      this.sprayEmitAccum += dt * Math.min(44, spd * 2.1 * wetness);
      const fx = Math.sin(av.yaw);
      const fz = Math.cos(av.yaw);
      const rx = Math.cos(av.yaw);
      const rz = -Math.sin(av.yaw);
      const isMoto = av.spec.type === 'motorcycle';
      const isCoach = av.spec.type === 'long_distance_matatu';
      const isBus = isMatatuVehicleType(av.spec.type);
      const rearDist = isMoto ? -0.92 : isCoach ? -2.45 : isBus ? -2.05 : -1.72;
      const trackHalf = isMoto ? 0 : isCoach ? 1.04 : isBus ? 0.98 : 0.88;
      while (this.sprayEmitAccum >= 1) {
        this.sprayEmitAccum -= 1;
        const side = isMoto ? 0 : this.sprayCursor % 2 === 0 ? -1 : 1;
        const base = this.sprayCursor * 8;
        this.sprayState[base] = av.position.x + fx * rearDist + rx * side * trackHalf;
        this.sprayState[base + 1] = 0.22;
        this.sprayState[base + 2] = av.position.z + fz * rearDist + rz * side * trackHalf;
        const dirSign = av.speed >= 0 ? -1 : 1;
        this.sprayState[base + 3] = fx * dirSign * (1.8 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.9;
        this.sprayState[base + 4] = 0.95 + Math.random() * 0.95 + Math.min(0.8, spd * 0.03);
        this.sprayState[base + 5] = fz * dirSign * (1.8 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.9;
        this.sprayState[base + 6] = 0.001; // age
        this.sprayState[base + 7] = 0.34 + Math.random() * 0.2; // life
        this.sprayCursor = (this.sprayCursor + 1) % this.sprayCount;
      }
    }

    let anyAlive = false;
    for (let i = 0; i < this.sprayCount; i++) {
      const b = i * 8;
      const life = this.sprayState[b + 7];
      let age = this.sprayState[b + 6];
      if (life > 0 && age < life && enableSpray) {
        age += dt;
        this.sprayState[b + 6] = age;
        if (age < life) {
          anyAlive = true;
          this.sprayState[b] += this.sprayState[b + 3] * dt;
          this.sprayState[b + 1] += this.sprayState[b + 4] * dt;
          this.sprayState[b + 2] += this.sprayState[b + 5] * dt;
          this.sprayState[b + 4] -= 3.2 * dt; // soft droplet gravity
          const t = age / life;
          const sc = (0.45 + t * 2.1) * (1 - t * 0.68);
          this.sprayDummy.position.set(
            this.sprayState[b],
            Math.max(0.08, this.sprayState[b + 1]),
            this.sprayState[b + 2]
          );
          this.sprayDummy.scale.set(sc, sc * 0.85, sc);
          this.sprayDummy.updateMatrix();
          this.sprayMesh.setMatrixAt(i, this.sprayDummy.matrix);
          continue;
        }
      }
      this.sprayDummy.scale.set(0, 0, 0);
      this.sprayDummy.updateMatrix();
      this.sprayMesh.setMatrixAt(i, this.sprayDummy.matrix);
    }
    this.sprayMesh.visible = anyAlive;
    if (anyAlive) {
      (this.sprayMesh.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp(
        0.16 + wetness * 0.18,
        0.1,
        0.34
      );
      this.sprayMesh.instanceMatrix.needsUpdate = true;
    }
  }

  appendMiniMapEntities(out: MiniMapEntity[]): void {
    for (const v of this.vehicles) {
      if (v === this.activeVehicle) continue;
      out.push({
        id: v.id,
        x: v.position.x,
        z: v.position.z,
        yaw: v.yaw,
        kind: isMatatuVehicleType(v.spec.type) ? 'matatu' : 'vehicle',
        color:
          v.spec.type === 'taxi'
            ? '#facc15'
            : v.spec.type === 'motorcycle'
            ? '#f87171'
            : v.spec.type === 'nganya'
            ? '#ec4899'
            : v.spec.type === 'long_distance_matatu'
            ? '#ef4444'
            : isMatatuVehicleType(v.spec.type)
            ? '#22c55e'
            : '#e2e8f0',
      });
    }
  }

  dispose(): void {
    this.sprayMesh.geometry.dispose();
    (this.sprayMesh.material as THREE.Material).dispose();
    for (const v of this.vehicles) {
      v.mesh.disposables.forEach((d) => d.dispose());
    }
  }
}
