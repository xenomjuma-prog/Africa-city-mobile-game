import * as THREE from 'three';
import { CollisionSystem, groundHeightAt } from '../physics/CollisionSystem';
import type { InputState, OutfitConfig } from '../types';
import { expresswaySurfaceAt, isOnExpandedRoad, PLAYER_SPAWN, SIDEWALK_HEIGHT } from '../world/CityData';
import { CharacterRig, type CharacterAnimState } from './CharacterRig';

const WALK_SPEED = 4.6;
const RUN_SPEED = 8.4;
const JUMP_VELOCITY = 6.9;
const GRAVITY = 19.5;
const PLAYER_RADIUS = 0.44;

const _colOut = { x: 0, z: 0, hitNormalX: 0, hitNormalZ: 0 };

function angleLerp(current: number, target: number, t: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * t;
}

export function surfaceHeightAt(x: number, z: number, currentY = 0): number {
  const expY = expresswaySurfaceAt(x, z, currentY);
  if (expY !== null) return expY;
  // Walkable wooden Old Dhow Pier deck above beach/water
  if (z >= 222 && z <= 258 && x >= 31.2 && x <= 40.8) return 0.42;
  if (isOnExpandedRoad(x, z)) return groundHeightAt(x, z);
  return SIDEWALK_HEIGHT;
}

export class PlayerController {
  public readonly rig: CharacterRig;
  public readonly position = new THREE.Vector3(PLAYER_SPAWN.x, SIDEWALK_HEIGHT, PLAYER_SPAWN.z);
  public yaw = PLAYER_SPAWN.yaw;
  public velocityY = 0;
  public speed = 0;
  public isGrounded = true;
  public isSprinting = false;
  public health = 100;
  public stamina = 100;
  public hiddenInCar = false;
  public ridingBike = false;
  public interiorOverride: {
    floorY: number;
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
    resolveCollision?: (
      x: number,
      z: number,
      y: number,
      radius: number,
      out: { x: number; z: number; hitNormalX: number; hitNormalZ: number }
    ) => boolean;
    getFloorYForPlayer?: (x: number, z: number, currentY: number) => number;
  } | null = null;
  public seatedPose: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    standX: number;
    standZ: number;
    label: string;
  } | null = null;

  private prevJump = false;
  private smoothedTurnRate = 0;
  private readonly prevPosition = new THREE.Vector3(PLAYER_SPAWN.x, SIDEWALK_HEIGHT, PLAYER_SPAWN.z);
  private prevYaw = PLAYER_SPAWN.yaw;

  constructor(
    initialOutfit: OutfitConfig,
    contactShadowTex: THREE.Texture,
    enableShadows: boolean
  ) {
    this.rig = new CharacterRig(
      {
        gender: 'male',
        skinColor: '#7a4c30',
        hairStyle: 'fade',
        hairColor: '#14110f',
        topColor: initialOutfit.topColor,
        topPattern: initialOutfit.topPattern,
        accentColor: initialOutfit.accentColor,
        pantsColor: initialOutfit.pantsColor,
        shoeColor: initialOutfit.shoeColor,
        shoeStyle: initialOutfit.shoeStyle,
        hasWatch: initialOutfit.hasWatch ?? true,
        hatColor: initialOutfit.hatColor,
        heightScale: 1.03,
      },
      contactShadowTex,
      enableShadows
    );
    this.syncTransform();
  }

  setOutfit(outfit: OutfitConfig): void {
    this.rig.applyOutfit(outfit);
  }

  sitAt(pose: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    standX: number;
    standZ: number;
    label: string;
  }): void {
    this.seatedPose = pose;
    this.position.set(pose.x, pose.y, pose.z);
    this.yaw = pose.yaw;
    this.speed = 0;
    this.velocityY = 0;
    this.isGrounded = true;
    this.isSprinting = false;
    this.syncTransform();
  }

  standUp(): boolean {
    if (!this.seatedPose) return false;
    const p = this.seatedPose;
    this.seatedPose = null;
    const sy = this.interiorOverride?.getFloorYForPlayer
      ? this.interiorOverride.getFloorYForPlayer(p.standX, p.standZ, p.y)
      : this.interiorOverride
      ? this.interiorOverride.floorY
      : surfaceHeightAt(p.standX, p.standZ, p.y);
    this.position.set(p.standX, sy, p.standZ);
    this.velocityY = 0;
    this.isGrounded = true;
    this.syncTransform();
    return true;
  }

  teleport(x: number, z: number, yaw?: number, explicitY?: number): void {
    this.seatedPose = null;
    const sy = explicitY !== undefined ? explicitY : this.interiorOverride ? this.interiorOverride.floorY : surfaceHeightAt(x, z);
    this.position.set(x, sy, z);
    if (yaw !== undefined) this.yaw = yaw;
    this.velocityY = 0;
    this.speed = 0;
    this.isGrounded = true;
    this.prevPosition.copy(this.position);
    this.prevYaw = this.yaw;
    this.syncTransform();
  }

  capturePrevState(): void {
    this.prevPosition.copy(this.position);
    this.prevYaw = this.yaw;
  }

  applyVisualInterpolation(alpha: number): void {
    if (this.hiddenInCar || this.ridingBike) return;
    if (alpha >= 0.999) {
      this.syncTransform();
      return;
    }
    this.rig.root.position.lerpVectors(this.prevPosition, this.position, alpha);
    this.rig.root.rotation.set(0, angleLerp(this.prevYaw, this.yaw, alpha), 0);
  }

  update(
    dt: number,
    input: InputState,
    cameraYaw: number,
    collisions: CollisionSystem,
    isTalking: boolean,
    onFootstep: (sprinting: boolean) => void,
    onJump: () => void,
    onLand: () => void
  ): void {
    if (this.hiddenInCar) {
      this.seatedPose = null;
      this.rig.root.visible = false;
      this.speed = 0;
      this.stamina = Math.min(100, this.stamina + dt * 16);
      return;
    }

    this.rig.root.visible = true;

    if (this.ridingBike) {
      this.seatedPose = null;
      this.rig.update(dt, 'sit', 0, 0);
      this.stamina = Math.min(100, this.stamina + dt * 14);
      return;
    }

    if (this.seatedPose) {
      const moveMag = Math.hypot(input.moveX, input.moveY);
      if (moveMag > 0.25 || (input.jump && !this.prevJump)) {
        this.standUp();
      } else {
        this.prevJump = input.jump;
        this.position.set(this.seatedPose.x, this.seatedPose.y, this.seatedPose.z);
        this.yaw = this.seatedPose.yaw;
        this.speed = 0;
        this.isSprinting = false;
        this.stamina = Math.min(100, this.stamina + dt * 20);
        this.rig.update(dt, 'sit', 0, 0);
        this.syncTransform();
        return;
      }
    }

    if (isTalking) {
      this.speed = THREE.MathUtils.damp(this.speed, 0, 10, dt);
      this.isSprinting = false;
      this.rig.update(dt, 'idle', 0, 0);
      this.syncTransform();
      return;
    }

    // Camera-relative movement direction
    const rawX = input.moveX;
    const rawY = input.moveY;
    const mag = Math.min(1, Math.hypot(rawX, rawY));

    const wantsSprint = (input.sprint || mag > 0.96) && mag > 0.25 && this.stamina > 4;
    this.isSprinting = wantsSprint && input.sprint;
    if (this.isSprinting) {
      this.stamina = Math.max(0, this.stamina - dt * 16);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * 14);
    }

    const maxSpeed = this.isSprinting ? RUN_SPEED : WALK_SPEED;
    const targetSpeed = mag > 0.08 ? mag * maxSpeed : 0;
    this.speed = THREE.MathUtils.damp(this.speed, targetSpeed, targetSpeed > this.speed ? 11 : 14, dt);

    if (mag > 0.08) {
      // Forward from cameraYaw: camera looks toward (-sin(cameraYaw), -cos(cameraYaw))
      const fwdX = -Math.sin(cameraYaw);
      const fwdZ = -Math.cos(cameraYaw);
      const rightX = Math.cos(cameraYaw);
      const rightZ = -Math.sin(cameraYaw);

      const dirX = fwdX * rawY + rightX * rawX;
      const dirZ = fwdZ * rawY + rightZ * rawX;
      const dLen = Math.hypot(dirX, dirZ) || 1;
      const nx = dirX / dLen;
      const nz = dirZ / dLen;

      const targetYaw = Math.atan2(nx, nz);
      const prevYaw = this.yaw;
      this.yaw = angleLerp(this.yaw, targetYaw, 1 - Math.exp(-12 * dt));
      let dYaw = ((this.yaw - prevYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (dYaw < -Math.PI) dYaw += Math.PI * 2;
      const instTurn = THREE.MathUtils.clamp((dYaw / Math.max(dt, 0.008)) * 0.22, -1, 1);
      this.smoothedTurnRate = THREE.MathUtils.damp(this.smoothedTurnRate, instTurn, 9, dt);

      const nextX = this.position.x + nx * this.speed * dt;
      const nextZ = this.position.z + nz * this.speed * dt;
      if (this.interiorOverride) {
        if (this.interiorOverride.resolveCollision) {
          this.interiorOverride.resolveCollision(nextX, nextZ, this.position.y, 0.40, _colOut);
          this.position.x = _colOut.x;
          this.position.z = _colOut.z;
        } else {
          const b = this.interiorOverride.bounds;
          this.position.x = THREE.MathUtils.clamp(nextX, b.minX, b.maxX);
          this.position.z = THREE.MathUtils.clamp(nextZ, b.minZ, b.maxZ);
        }
      } else {
        collisions.resolveCircle(nextX, nextZ, PLAYER_RADIUS, _colOut);
        this.position.x = _colOut.x;
        this.position.z = _colOut.z;
      }
    } else if (this.interiorOverride) {
      if (this.interiorOverride.resolveCollision) {
        this.interiorOverride.resolveCollision(
          this.position.x,
          this.position.z,
          this.position.y,
          0.40,
          _colOut
        );
        this.position.x = _colOut.x;
        this.position.z = _colOut.z;
      } else {
        const b = this.interiorOverride.bounds;
        this.position.x = THREE.MathUtils.clamp(this.position.x, b.minX, b.maxX);
        this.position.z = THREE.MathUtils.clamp(this.position.z, b.minZ, b.maxZ);
      }
    } else {
      collisions.resolveCircle(this.position.x, this.position.z, PLAYER_RADIUS, _colOut);
      this.position.x = _colOut.x;
      this.position.z = _colOut.z;
    }

    // Jump & smooth sidewalk/stair step-up
    const jumpPressed = input.jump && !this.prevJump;
    this.prevJump = input.jump;

    if (jumpPressed && this.isGrounded && this.stamina >= 8) {
      this.velocityY = JUMP_VELOCITY;
      this.isGrounded = false;
      this.stamina = Math.max(0, this.stamina - 8);
      onJump();
    }

    const floorY = this.interiorOverride
      ? this.interiorOverride.getFloorYForPlayer
        ? this.interiorOverride.getFloorYForPlayer(this.position.x, this.position.z, this.position.y)
        : this.interiorOverride.floorY
      : surfaceHeightAt(this.position.x, this.position.z, this.position.y);
    if (!this.isGrounded) {
      this.velocityY -= GRAVITY * dt;
      this.position.y += this.velocityY * dt;
      if (this.position.y <= floorY) {
        this.position.y = floorY;
        const hardLand = this.velocityY < -4;
        this.velocityY = 0;
        this.isGrounded = true;
        if (hardLand) onLand();
      }
    } else {
      // Smoothly glide over sidewalk curb height & interior grand stairs
      this.position.y = THREE.MathUtils.damp(this.position.y, floorY, 18, dt);
    }

    // Animation state
    let anim: CharacterAnimState = 'idle';
    if (!this.isGrounded) {
      anim = 'jump';
    } else if (this.speed > WALK_SPEED * 1.18) {
      anim = 'run';
    } else if (this.speed > 0.35) {
      anim = 'walk';
    }

    if (mag <= 0.08) {
      this.smoothedTurnRate = THREE.MathUtils.damp(this.smoothedTurnRate, 0, 8, dt);
    }
    const stepHit = this.rig.update(
      dt,
      anim,
      this.speed / (anim === 'run' ? RUN_SPEED : WALK_SPEED),
      0,
      this.smoothedTurnRate
    );
    if (stepHit && this.isGrounded) {
      onFootstep(anim === 'run');
    }

    this.syncTransform();
  }

  private syncTransform(): void {
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.set(0, this.yaw, 0);
  }

  dispose(): void {
    this.rig.dispose();
  }
}
