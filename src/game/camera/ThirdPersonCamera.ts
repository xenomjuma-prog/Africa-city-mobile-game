import * as THREE from 'three';
import type { CinematicShot } from '../types';

const _desiredPos = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();

function shortestAngleDiff(from: number, to: number): number {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class ThirdPersonCamera {
  public readonly camera: THREE.PerspectiveCamera;
  public yaw = -0.5;
  public pitch = 0.28;
  private currentPos = new THREE.Vector3(-4, 14, 18);
  private currentLook = new THREE.Vector3(-24, 6, -24);
  private menuOrbitAngle = 0.65;
  private manualOrbitCooldown = 0;
  private lastShotId: string | null = null;
  private freeCinematic = false;
  private freeCinTime = 0;
  private bobPhase = 0;
  private bobIntensity = 0;
  private shoulderOffset = 0.34;
  private lastInVehicle = false;
  private lastIsIndoors = false;
  private modeTransition = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.2, 1850);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  setViewDistanceScale(scale: number): void {
    const targetFar = Math.round(1850 * THREE.MathUtils.clamp(scale, 0.65, 1.18));
    if (Math.abs(this.camera.far - targetFar) >= 20) {
      this.camera.far = targetFar;
      this.camera.updateProjectionMatrix();
    }
  }

  resetCinematicShot(): void {
    this.lastShotId = null;
  }

  toggleFreeCinematic(): boolean {
    this.freeCinematic = !this.freeCinematic;
    if (this.freeCinematic) {
      this.freeCinTime = 0;
    }
    return this.freeCinematic;
  }

  isFreeCinematic(): boolean {
    return this.freeCinematic;
  }

  setFreeCinematic(active: boolean): void {
    if (this.freeCinematic === active) return;
    this.freeCinematic = active;
    if (active) {
      this.freeCinTime = 0;
    }
  }

  rotate(deltaX: number, deltaY: number, sensitivity: number, invertY: boolean): void {
    if (this.freeCinematic && (Math.abs(deltaX) > 1.5 || Math.abs(deltaY) > 1.5)) {
      this.freeCinematic = false;
      this.modeTransition = 0.55;
    }
    this.yaw -= deltaX * 0.0046 * sensitivity;
    const ySign = invertY ? -1 : 1;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + deltaY * 0.0036 * sensitivity * ySign,
      0.06,
      1.05
    );
    this.manualOrbitCooldown = 1.6;
  }

  snapBehind(
    target: THREE.Vector3,
    targetYaw: number,
    isIndoors = false,
    indoorBounds?: { minX: number; maxX: number; minZ: number; maxZ: number } | null
  ): void {
    this.freeCinematic = false;
    this.yaw = targetYaw + Math.PI;
    this.pitch = isIndoors ? 0.22 : 0.28;
    const dist = isIndoors ? 3.5 : 6.2;
    const hDist = Math.cos(this.pitch) * dist;
    const vDist = Math.sin(this.pitch) * dist + (isIndoors ? 1.3 : 1.75);
    this.shoulderOffset = isIndoors ? 0 : 0.34;
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    let px = target.x + Math.sin(this.yaw) * hDist + rightX * this.shoulderOffset;
    let pz = target.z + Math.cos(this.yaw) * hDist + rightZ * this.shoulderOffset;
    if (isIndoors && indoorBounds) {
      px = THREE.MathUtils.clamp(px, indoorBounds.minX + 0.15, indoorBounds.maxX - 0.15);
      pz = THREE.MathUtils.clamp(pz, indoorBounds.minZ + 0.15, indoorBounds.maxZ - 0.15);
    }
    this.currentPos.set(px, target.y + vDist, pz);
    this.currentLook.set(
      target.x + rightX * (this.shoulderOffset * 0.65),
      target.y + 1.45,
      target.z + rightZ * (this.shoulderOffset * 0.65)
    );
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  updateMenuOrbit(dt: number): void {
    this.menuOrbitAngle += dt * 0.095;
    const radius = 64;
    const cx = -16;
    const cz = -10;
    _desiredPos.set(
      cx + Math.cos(this.menuOrbitAngle) * radius,
      26 + Math.sin(this.menuOrbitAngle * 1.4) * 4.5,
      cz + Math.sin(this.menuOrbitAngle) * radius
    );
    _desiredLook.set(-22, 12, -18);

    const k = 1 - Math.exp(-3.5 * dt);
    this.currentPos.lerp(_desiredPos, k);
    this.currentLook.lerp(_desiredLook, k);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.setFov(52, dt);
  }

  updateFollow(
    dt: number,
    target: THREE.Vector3,
    targetYaw: number,
    speed: number,
    inVehicle: boolean,
    isSprinting: boolean,
    isIndoors = false,
    indoorBounds?: { minX: number; maxX: number; minZ: number; maxZ: number } | null
  ): void {
    if (inVehicle !== this.lastInVehicle || isIndoors !== this.lastIsIndoors) {
      this.lastInVehicle = inVehicle;
      this.lastIsIndoors = isIndoors;
      this.modeTransition = 0.65;
    }
    if (this.modeTransition > 0) {
      this.modeTransition = Math.max(0, this.modeTransition - dt);
    }

    // Optional free-roam cinematic camera (cycling dramatic film angles; auto-exits indoors or on drag)
    if (this.freeCinematic && !isIndoors) {
      this.freeCinTime += dt;
      const shotDur = 7.0;
      const shotIdx = Math.floor(this.freeCinTime / shotDur) % 4;
      const localT = (this.freeCinTime % shotDur) / shotDur;
      const fwdX = Math.sin(targetYaw);
      const fwdZ = Math.cos(targetYaw);
      const rightX = Math.cos(targetYaw);
      const rightZ = -Math.sin(targetYaw);
      const scale = inVehicle ? 1.38 : 1.0;

      if (shotIdx === 0) {
        // Low side tracking shot along wheels / runner stride
        const side = 4.2 * scale;
        const along = (localT - 0.35) * 2.8 * scale;
        _desiredPos.set(
          target.x + rightX * side - fwdX * along,
          Math.max(0.75, target.y + (inVehicle ? 1.05 : 1.15)),
          target.z + rightZ * side - fwdZ * along
        );
        _desiredLook.set(
          target.x + fwdX * (inVehicle ? 2.4 : 0.9),
          target.y + (inVehicle ? 1.05 : 1.32),
          target.z + fwdZ * (inVehicle ? 2.4 : 0.9)
        );
      } else if (shotIdx === 1) {
        // Sweeping elevated three-quarter skyline chase
        const orbit = targetYaw + Math.PI - 0.55 + localT * 0.45;
        const r = 8.4 * scale;
        _desiredPos.set(
          target.x + Math.sin(orbit) * r,
          Math.max(1.8, target.y + 4.4 * scale),
          target.z + Math.cos(orbit) * r
        );
        _desiredLook.set(
          target.x + fwdX * (inVehicle ? 3.2 : 1.4),
          target.y + 1.45,
          target.z + fwdZ * (inVehicle ? 3.2 : 1.4)
        );
      } else if (shotIdx === 2) {
        // Subtle front three-quarter hero reverse angle
        const lead = 5.6 * scale;
        const side = (-2.6 + localT * 1.4) * scale;
        _desiredPos.set(
          target.x + fwdX * lead + rightX * side,
          Math.max(0.95, target.y + (inVehicle ? 1.55 : 1.62)),
          target.z + fwdZ * lead + rightZ * side
        );
        _desiredLook.set(target.x, target.y + (inVehicle ? 1.15 : 1.42), target.z);
      } else {
        // High sweeping aerial crane follow
        const orbit = targetYaw + Math.PI + 0.42 - localT * 0.38;
        const r = 13.5 * scale;
        _desiredPos.set(
          target.x + Math.sin(orbit) * r,
          Math.max(4.5, target.y + 8.6 * scale),
          target.z + Math.cos(orbit) * r
        );
        _desiredLook.set(
          target.x + fwdX * (inVehicle ? 4.2 : 1.8),
          target.y + 1.2,
          target.z + fwdZ * (inVehicle ? 4.2 : 1.8)
        );
      }

      const cinK = 1 - Math.exp(-3.4 * dt);
      const lookK = 1 - Math.exp(-5.2 * dt);
      this.currentPos.lerp(_desiredPos, cinK);
      this.currentLook.lerp(_desiredLook, lookK);
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLook);
      this.setFov(shotIdx === 3 ? 52 : 46, dt);
      return;
    }

    if (this.manualOrbitCooldown > 0) {
      this.manualOrbitCooldown = Math.max(0, this.manualOrbitCooldown - dt);
    }

    if (inVehicle && Math.abs(speed) > 1.8 && this.manualOrbitCooldown <= 0) {
      const idealYaw = speed >= 0 ? targetYaw + Math.PI : targetYaw;
      const diff = shortestAngleDiff(this.yaw, idealYaw);
      this.yaw += diff * (1 - Math.exp(-2.8 * dt));
    }

    const baseDist = isIndoors ? 3.55 : inVehicle ? 8.8 : 5.75;
    const speedPull = isIndoors
      ? 0
      : inVehicle
      ? Math.min(2.4, Math.abs(speed) * 0.09)
      : isSprinting
      ? 0.65
      : 0;
    const dist = baseDist + speedPull;
    const pitch = isIndoors
      ? THREE.MathUtils.clamp(this.pitch, 0.12, 0.42)
      : inVehicle
      ? Math.max(0.2, Math.min(0.68, this.pitch))
      : this.pitch;

    const hDist = Math.cos(pitch) * dist;
    const vDist = Math.sin(pitch) * dist + (isIndoors ? 1.25 : inVehicle ? 2.15 : 1.62);

    // Subtle right over-the-shoulder offset on foot outdoors; centered in vehicles & interiors
    const targetShoulder = !inVehicle && !isIndoors ? 0.34 : 0;
    this.shoulderOffset = THREE.MathUtils.damp(this.shoulderOffset, targetShoulder, 6.5, dt);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    // Gentle walk/run breathing head-bob (comfort-tuned for mobile screens, disabled in vehicle)
    const speedAbs = Math.abs(speed);
    const onFootOutdoor = !inVehicle && !isIndoors;
    const targetBob = onFootOutdoor
      ? speedAbs > 0.35
        ? Math.min(1, speedAbs / 6.2) * (isSprinting ? 0.055 : 0.032)
        : 0.011
      : 0;
    this.bobIntensity = THREE.MathUtils.damp(this.bobIntensity, targetBob, 8, dt);
    const bobFreq = speedAbs > 0.35 ? (isSprinting ? 11.4 : 8.2) : 1.7;
    this.bobPhase = (this.bobPhase + dt * bobFreq) % (Math.PI * 200);
    const bobY = Math.sin(this.bobPhase) * this.bobIntensity;
    const bobX = speedAbs > 0.35 ? Math.cos(this.bobPhase * 0.5) * this.bobIntensity * 0.42 : 0;

    const rawY = target.y + vDist + bobY;
    const clampedY = isIndoors
      ? Math.min(target.y + 3.6, Math.max(target.y + 1.1, rawY))
      : Math.max(0.9, rawY);

    const totalRight = this.shoulderOffset + bobX;
    let camX = target.x + Math.sin(this.yaw) * hDist + rightX * totalRight;
    let camZ = target.z + Math.cos(this.yaw) * hDist + rightZ * totalRight;
    if (isIndoors && indoorBounds) {
      camX = THREE.MathUtils.clamp(camX, indoorBounds.minX + 0.15, indoorBounds.maxX - 0.15);
      camZ = THREE.MathUtils.clamp(camZ, indoorBounds.minZ + 0.15, indoorBounds.maxZ - 0.15);
    }
    _desiredPos.set(camX, clampedY, camZ);
    _desiredLook.set(
      target.x - Math.sin(this.yaw) * (isIndoors ? 0.6 : inVehicle ? 2.8 : 1.0) + rightX * (this.shoulderOffset * 0.65),
      target.y + (inVehicle ? 1.35 : 1.48) + bobY * 0.45,
      target.z - Math.cos(this.yaw) * (isIndoors ? 0.6 : inVehicle ? 2.8 : 1.0) + rightZ * (this.shoulderOffset * 0.65)
    );

    // Slightly softer damping during foot <-> vehicle <-> interior transitions
    const transScale = this.modeTransition > 0 ? 0.58 : 1.0;
    const posDamp = 1 - Math.exp(-(inVehicle ? 7.5 : 10.5) * transScale * dt);
    const lookDamp = 1 - Math.exp(-(inVehicle ? 10 : 14) * transScale * dt);
    this.currentPos.lerp(_desiredPos, posDamp);
    this.currentLook.lerp(_desiredLook, lookDamp);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);

    const targetFov = isIndoors
      ? 60
      : inVehicle
      ? 60 + Math.min(14, speedAbs * 0.55)
      : isSprinting
      ? 63
      : 57;
    this.setFov(targetFov, dt);
  }

  updateDialogue(dt: number, playerPos: THREE.Vector3, npcPos: THREE.Vector3): void {
    const dx = npcPos.x - playerPos.x;
    const dz = npcPos.z - playerPos.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dx / len;
    const nz = dz / len;
    const rx = -nz;
    const rz = nx;

    _desiredPos.set(
      npcPos.x - nx * 2.45 + rx * 0.95,
      npcPos.y + 1.68,
      npcPos.z - nz * 2.45 + rz * 0.95
    );
    _desiredLook.set(npcPos.x, npcPos.y + 1.42, npcPos.z);

    const k = 1 - Math.exp(-5.5 * dt);
    this.currentPos.lerp(_desiredPos, k);
    this.currentLook.lerp(_desiredLook, k);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.setFov(44, dt);
  }

  /**
   * Frames two seated characters opposite each other indoors across a table
   * using film-style coverage angles (two-shot, over-the-shoulder, close-ups, wide room).
   */
  updateIndoorDialogueShot(
    dt: number,
    angle:
      | 'two_shot_booth'
      | 'over_shoulder_malik'
      | 'over_shoulder_juma'
      | 'closeup_malik'
      | 'closeup_juma'
      | 'cafe_wide',
    shotKey: string,
    jumaPos: { x: number; y: number; z: number },
    malikPos: { x: number; y: number; z: number },
    tablePos: { x: number; y: number; z: number },
    indoorBounds: { minX: number; maxX: number; minZ: number; maxZ: number } | null
  ): void {
    const headY = jumaPos.y + 1.24;
    if (angle === 'two_shot_booth') {
      _desiredPos.set(tablePos.x + 2.35, headY + 0.28, tablePos.z + 0.15);
      _desiredLook.set(tablePos.x, headY - 0.04, tablePos.z);
    } else if (angle === 'over_shoulder_malik') {
      // Behind Juma's right shoulder looking straight at seated Malik
      _desiredPos.set(jumaPos.x + 0.56, headY + 0.18, jumaPos.z + 0.65);
      _desiredLook.set(malikPos.x - 0.04, headY - 0.02, malikPos.z);
    } else if (angle === 'over_shoulder_juma') {
      // Behind Malik's left shoulder looking at seated Juma
      _desiredPos.set(malikPos.x - 0.56, headY + 0.18, malikPos.z - 0.62);
      _desiredLook.set(jumaPos.x + 0.04, headY - 0.02, jumaPos.z);
    } else if (angle === 'closeup_malik') {
      _desiredPos.set(malikPos.x + 0.36, headY + 0.08, malikPos.z + 1.25);
      _desiredLook.set(malikPos.x, headY + 0.02, malikPos.z);
    } else if (angle === 'closeup_juma') {
      _desiredPos.set(jumaPos.x - 0.36, headY + 0.08, jumaPos.z - 1.25);
      _desiredLook.set(jumaPos.x, headY + 0.02, jumaPos.z);
    } else {
      // cafe_wide: warm atmospheric corner establishing booth & barista background
      _desiredPos.set(tablePos.x + 3.85, headY + 0.72, tablePos.z + 2.65);
      _desiredLook.set(tablePos.x - 0.25, headY + 0.04, tablePos.z - 0.25);
    }

    if (indoorBounds) {
      _desiredPos.x = THREE.MathUtils.clamp(_desiredPos.x, indoorBounds.minX + 0.28, indoorBounds.maxX - 0.28);
      _desiredPos.z = THREE.MathUtils.clamp(_desiredPos.z, indoorBounds.minZ + 0.28, indoorBounds.maxZ - 0.28);
    }

    const isCut = this.lastShotId !== shotKey;
    this.lastShotId = shotKey;
    const targetFov = angle === 'cafe_wide' ? 50 : angle.startsWith('closeup') ? 38 : 44;

    if (isCut) {
      this.currentPos.copy(_desiredPos);
      this.currentLook.copy(_desiredLook);
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    } else {
      const k = 1 - Math.exp(-3.6 * dt);
      this.currentPos.lerp(_desiredPos, k);
      this.currentLook.lerp(_desiredLook, k);
      this.setFov(targetFov, dt);
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  /**
   * Drives widescreen movie camera cuts (pan, skyline drift, landmark orbit, NPC close-up, two-shot).
   * Snaps crisply on shot cut boundaries when jumping across districts, then glides smoothly.
   */
  updateCinematic(
    dt: number,
    shot: CinematicShot,
    elapsedInShot: number,
    npcPos: THREE.Vector3 | null,
    npcYaw: number,
    playerPos: THREE.Vector3
  ): void {
    const progress = THREE.MathUtils.clamp(
      elapsedInShot / Math.max(0.5, shot.durationSec),
      0,
      1
    );
    const smoothT = progress * progress * (3 - 2 * progress);

    if ((shot.cameraMode === 'closeup_npc' || shot.cameraMode === 'two_shot') && npcPos) {
      const fx = Math.sin(npcYaw);
      const fz = Math.cos(npcYaw);
      const rx = Math.cos(npcYaw);
      const rz = -Math.sin(npcYaw);
      const drift = (smoothT - 0.5) * 0.48;

      if (shot.cameraMode === 'two_shot' && npcPos.distanceTo(playerPos) < 12) {
        const midX = (npcPos.x + playerPos.x) * 0.5;
        const midZ = (npcPos.z + playerPos.z) * 0.5;
        _desiredPos.set(midX + rx * 3.8 + fx * 1.4, npcPos.y + 1.85, midZ + rz * 3.8 + fz * 1.4 + drift);
        _desiredLook.set(midX, npcPos.y + 1.42, midZ);
      } else {
        const dist = shot.cameraMode === 'two_shot' ? 3.2 : 2.35;
        _desiredPos.set(
          npcPos.x + fx * dist + rx * (0.55 + drift),
          npcPos.y + 1.66,
          npcPos.z + fz * dist + rz * (0.55 + drift)
        );
        _desiredLook.set(npcPos.x, npcPos.y + 1.46, npcPos.z);
      }
    } else if (shot.cameraMode === 'orbit_landmark' && shot.camLook) {
      const a = 0.4 + progress * 0.7;
      const r = 34;
      _desiredPos.set(
        shot.camLook.x + Math.cos(a) * r,
        shot.camLook.y + 16,
        shot.camLook.z + Math.sin(a) * r
      );
      _desiredLook.set(shot.camLook.x, shot.camLook.y, shot.camLook.z);
    } else if (shot.camPos && shot.camLook) {
      const to = shot.camPanTo || shot.camPos;
      _desiredPos.set(
        THREE.MathUtils.lerp(shot.camPos.x, to.x, smoothT),
        THREE.MathUtils.lerp(shot.camPos.y, to.y, smoothT),
        THREE.MathUtils.lerp(shot.camPos.z, to.z, smoothT)
      );
      _desiredLook.set(shot.camLook.x, shot.camLook.y, shot.camLook.z);
    } else {
      this.updateMenuOrbit(dt);
      return;
    }

    const isNewShot = this.lastShotId !== shot.id;
    this.lastShotId = shot.id;
    const jumpDist = this.currentPos.distanceTo(_desiredPos);

    if (isNewShot && jumpDist > 8) {
      // Crisp film edit cut between distant angles/characters
      this.currentPos.copy(_desiredPos);
      this.currentLook.copy(_desiredLook);
      this.camera.fov = shot.fov ?? 44;
      this.camera.updateProjectionMatrix();
    } else {
      const k = 1 - Math.exp(-3.8 * dt);
      this.currentPos.lerp(_desiredPos, k);
      this.currentLook.lerp(_desiredLook, k);
      this.setFov(shot.fov ?? 44, dt);
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  private setFov(target: number, dt: number): void {
    const next = THREE.MathUtils.damp(this.camera.fov, target, 6, dt);
    if (Math.abs(next - this.camera.fov) > 0.02) {
      this.camera.fov = next;
      this.camera.updateProjectionMatrix();
    }
  }
}
