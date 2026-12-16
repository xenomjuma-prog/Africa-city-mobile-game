import * as THREE from 'three';
import { CollisionSystem } from '../physics/CollisionSystem';
import { CharacterRig } from '../player/CharacterRig';
import { surfaceHeightAt } from '../player/PlayerController';
import type { GraphicsQuality, MiniMapEntity, NearbyInteraction, TimePeriod, Vec2 } from '../types';
import {
  CrowdPopulationSystem,
  type CrowdUpdateContext,
  type StoryNpcObstacle,
} from './CrowdPopulationSystem';
import { NPC_CATALOG, type NpcProfile } from './NpcCatalog';

export interface ActiveNpc {
  profile: NpcProfile;
  rig: CharacterRig;
  position: THREE.Vector3;
  yaw: number;
  targetPos: Vec2;
  targetYaw: number;
  currentActivity: string;
  labelSprite: THREE.Sprite;
  wavedRecently: number;
}

const _colOut = { x: 0, z: 0, hitNormalX: 0, hitNormalZ: 0 };

function angleLerp(cur: number, target: number, t: number): number {
  let d = ((target - cur + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return cur + d * t;
}

function createNpcNameSprite(name: string, role: string, accent: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 72;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(13, 17, 23, 0.84)';
  ctx.beginPath();
  ctx.roundRect(12, 8, 232, 56, 8);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8f5ec';
  ctx.font = '700 24px "Barlow Condensed", Arial, sans-serif';
  ctx.fillText(name.toUpperCase(), 128, 32);

  ctx.fillStyle = accent;
  ctx.font = '500 14px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(role, 128, 52, 212);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.05, 0.58, 1);
  sprite.position.set(0, 2.25, 0);
  sprite.renderOrder = 5;
  return sprite;
}

export class NpcSystem {
  public readonly group = new THREE.Group();
  public readonly npcs: ActiveNpc[] = [];
  public readonly crowd: CrowdPopulationSystem;
  private readonly storyNpcPosBuf: StoryNpcObstacle[] = [];
  private readonly ambientPosScratch = new THREE.Vector3();
  private activeDialogueNpcId: string | null = null;
  private cinematicSpeakerId: string | null = null;
  private lipSyncAmplitude = 0;
  private finaleStaged = false;
  private savedPreFinale = new Map<string, { x: number; y: number; z: number; yaw: number }>();
  private malikCafeGuideMode: 'normal' | 'walk_to_door' | 'inside_cafe' = 'normal';
  private malikCafeDoorPos: Vec2 = { x: 48.6, z: 112.0 };
  private malikInsideCafeHidden = false;

  constructor(contactShadowTex: THREE.Texture, enableShadows: boolean) {
    // 1. Spawn all 11 named African story NPCs across all six districts
    for (const profile of NPC_CATALOG) {
      const rig = new CharacterRig(profile.appearance, contactShadowTex, enableShadows);
      const startY = surfaceHeightAt(profile.homePos.x, profile.homePos.z);
      const pos = new THREE.Vector3(profile.homePos.x, startY, profile.homePos.z);
      const initialRoutine = profile.routines[0];
      rig.root.position.copy(pos);
      rig.root.rotation.y = initialRoutine.faceYaw;

      const labelSprite = createNpcNameSprite(profile.name, profile.occupation, profile.accentColor);
      rig.root.add(labelSprite);

      this.group.add(rig.root);
      this.npcs.push({
        profile,
        rig,
        position: pos,
        yaw: initialRoutine.faceYaw,
        targetPos: { ...initialRoutine.pos },
        targetYaw: initialRoutine.faceYaw,
        currentActivity: initialRoutine.activity,
        labelSprite,
        wavedRecently: 0,
      });
      this.storyNpcPosBuf.push({ x: pos.x, z: pos.z });
    }

    // 2. Mount scalable metropolitan ambient crowd population (420 unique profiles)
    this.crowd = new CrowdPopulationSystem(contactShadowTex, enableShadows);
    this.group.add(this.crowd.group);
  }

  applyQuality(quality: GraphicsQuality): void {
    this.crowd.applyQuality(quality);
  }

  setCinematicSpeaker(npcId: string | null): void {
    this.cinematicSpeakerId = npcId;
  }

  setMalikCafeGuideState(
    mode: 'normal' | 'walk_to_door' | 'inside_cafe',
    doorPos?: Vec2
  ): void {
    if (doorPos) {
      this.malikCafeDoorPos = { ...doorPos };
    }
    if (mode === 'normal') {
      const wasHidden = this.malikInsideCafeHidden;
      this.malikCafeGuideMode = 'normal';
      this.malikInsideCafeHidden = false;
      if (wasHidden) {
        const malik = this.npcs.find((n) => n.profile.id === 'malik');
        if (malik) {
          malik.position.set(malik.profile.homePos.x, surfaceHeightAt(malik.profile.homePos.x, malik.profile.homePos.z), malik.profile.homePos.z);
          malik.rig.root.position.copy(malik.position);
        }
      }
      return;
    }
    this.malikCafeGuideMode = mode;
    if (mode === 'inside_cafe') {
      this.malikInsideCafeHidden = true;
      const malik = this.npcs.find((n) => n.profile.id === 'malik');
      if (malik) {
        malik.rig.root.visible = false;
        malik.labelSprite.visible = false;
      }
    }
  }

  /**
   * Temporarily gathers the core cast into a dramatic circle at Uhuru Plaza
   * during the Chapter IV finale cutscene, restoring them cleanly afterward.
   */
  setFinaleStaging(active: boolean): void {
    if (active === this.finaleStaged) return;
    this.finaleStaged = active;
    const spots: Partial<Record<string, { x: number; z: number; yaw: number }>> = {
      david: { x: -16, z: -18, yaw: 0.45 },
      neema: { x: -12.5, z: -16.5, yaw: -0.55 },
      hassan: { x: -18.8, z: -14.8, yaw: 1.1 },
      baraka: { x: -11.6, z: -12.8, yaw: -1.4 },
      zuri: { x: -14.8, z: -20.2, yaw: 0.1 },
      grace: { x: -19.2, z: -19.2, yaw: 0.8 },
    };

    if (active) {
      this.savedPreFinale.clear();
      for (const npc of this.npcs) {
        const spot = spots[npc.profile.id];
        if (!spot) continue;
        this.savedPreFinale.set(npc.profile.id, {
          x: npc.position.x,
          y: npc.position.y,
          z: npc.position.z,
          yaw: npc.yaw,
        });
        const sy = surfaceHeightAt(spot.x, spot.z);
        npc.position.set(spot.x, sy, spot.z);
        npc.yaw = spot.yaw;
        npc.rig.root.position.copy(npc.position);
        npc.rig.root.rotation.y = npc.yaw;
        npc.rig.root.visible = true;
        npc.labelSprite.visible = false;
      }
    } else {
      for (const npc of this.npcs) {
        const prev = this.savedPreFinale.get(npc.profile.id);
        if (!prev) continue;
        npc.position.set(prev.x, prev.y, prev.z);
        npc.yaw = prev.yaw;
        npc.rig.root.position.copy(npc.position);
        npc.rig.root.rotation.y = npc.yaw;
      }
      this.savedPreFinale.clear();
    }
  }

  setDialogueNpc(npcId: string | null): void {
    this.activeDialogueNpcId = npcId;
    if (npcId && npcId.startsWith('amb_')) {
      const idx = Number(npcId.slice(4));
      this.crowd.setTalkingAgent(Number.isInteger(idx) ? idx : -1);
    } else {
      this.crowd.setTalkingAgent(-1);
    }
    if (!npcId) this.lipSyncAmplitude = 0;
  }

  setLipSyncAmplitude(amp: number): void {
    this.lipSyncAmplitude = amp;
  }

  getNpcPosition(npcId: string): THREE.Vector3 | null {
    const found = this.npcs.find((n) => n.profile.id === npcId);
    if (found) return found.position;
    if (npcId.startsWith('amb_')) {
      const idx = Number(npcId.slice(4));
      if (Number.isInteger(idx)) {
        return this.crowd.getAgentPosition(idx, this.ambientPosScratch);
      }
    }
    return null;
  }

  findNearestNpc(playerPos: THREE.Vector3, maxRange = 4.6): NearbyInteraction | null {
    let best: ActiveNpc | null = null;
    let bestDist = maxRange;
    for (const npc of this.npcs) {
      if (npc.profile.id === 'malik' && this.malikInsideCafeHidden) continue;
      const d = Math.hypot(npc.position.x - playerPos.x, npc.position.z - playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = npc;
      }
    }
    if (best) {
      return {
        kind: 'npc',
        id: best.profile.id,
        label: `Talk to ${best.profile.name}`,
        sublabel: best.profile.occupation,
        distance: bestDist,
      };
    }
    return this.crowd.findNearestInteractableAgent(playerPos, Math.min(maxRange, 3.8));
  }

  update(
    dt: number,
    period: TimePeriod,
    playerPos: THREE.Vector3,
    collisions: CollisionSystem,
    crowdCtx?: CrowdUpdateContext
  ): void {
    // 1. Update named NPCs with autonomous daily routines
    for (const npc of this.npcs) {
      if (npc.wavedRecently > 0) npc.wavedRecently -= dt;

      const routine = npc.profile.routines.find((r) => r.period === period) || npc.profile.routines[0];
      npc.targetPos.x = routine.pos.x;
      npc.targetPos.z = routine.pos.z;
      npc.targetYaw = routine.faceYaw;
      npc.currentActivity = routine.activity;

      const distToPlayer = Math.hypot(playerPos.x - npc.position.x, playerPos.z - npc.position.z);
      const isTalking =
        this.activeDialogueNpcId === npc.profile.id || this.cinematicSpeakerId === npc.profile.id;
      const isCinematicActive = this.cinematicSpeakerId !== null || this.finaleStaged;

      // Label fades cleanly outside 18m (and hidden during cutscenes)
      const showLabel = distToPlayer < 19 && !isTalking && !isCinematicActive;
      npc.labelSprite.visible = showLabel;
      if (showLabel) {
        const mat = npc.labelSprite.material as THREE.SpriteMaterial;
        mat.opacity = THREE.MathUtils.clamp(1 - (distToPlayer - 12) / 7, 0.15, 0.95);
      }

      if (this.finaleStaged && this.savedPreFinale.has(npc.profile.id)) {
        const amp = this.cinematicSpeakerId === npc.profile.id ? this.lipSyncAmplitude : 0;
        npc.rig.update(dt, amp > 0.05 ? 'talk' : 'idle', 0, amp);
        npc.rig.root.position.copy(npc.position);
        npc.rig.root.rotation.y = npc.yaw;
        continue;
      }

      if (npc.profile.id === 'malik' && this.malikCafeGuideMode !== 'normal') {
        if (this.malikCafeGuideMode === 'inside_cafe' || this.malikInsideCafeHidden) {
          npc.rig.root.visible = false;
          npc.labelSprite.visible = false;
          continue;
        }
        const gx = this.malikCafeDoorPos.x;
        const gz = this.malikCafeDoorPos.z;
        const dDoor = Math.hypot(gx - npc.position.x, gz - npc.position.z);
        if (dDoor <= 1.6) {
          this.malikInsideCafeHidden = true;
          npc.rig.root.visible = false;
          npc.labelSprite.visible = false;
          continue;
        }
        npc.rig.root.visible = distToPlayer < 185;
        npc.labelSprite.visible = distToPlayer < 19;
        const nx = (gx - npc.position.x) / dDoor;
        const nz = (gz - npc.position.z) / dDoor;
        const step = Math.min(dDoor, 3.2 * dt);
        npc.position.x += nx * step;
        npc.position.z += nz * step;
        npc.position.y = surfaceHeightAt(npc.position.x, npc.position.z);
        npc.yaw = angleLerp(npc.yaw, Math.atan2(nx, nz), 1 - Math.exp(-8 * dt));
        npc.rig.root.position.copy(npc.position);
        npc.rig.root.rotation.y = npc.yaw;
        npc.rig.update(dt, 'walk', 0.85, 0);
        continue;
      }

      const wasVis = npc.rig.root.visible;
      const showNpc =
        isTalking || isCinematicActive || (wasVis ? distToPlayer < 185 : distToPlayer < 170);
      if (wasVis !== showNpc) {
        npc.rig.root.visible = showNpc;
      }

      // Skip expensive per-frame rig bone updates for far-offscreen NPCs (> 165m) unless focused in cutscene
      if (distToPlayer > 165 && !isTalking) {
        npc.rig.root.position.copy(npc.position);
        continue;
      }

      if (isTalking) {
        if (this.activeDialogueNpcId === npc.profile.id) {
          const facePlayer = Math.atan2(playerPos.x - npc.position.x, playerPos.z - npc.position.z);
          npc.yaw = angleLerp(npc.yaw, facePlayer, 1 - Math.exp(-8 * dt));
        }
        npc.rig.update(dt, 'talk', 0, this.lipSyncAmplitude);
      } else {
        const dx = npc.targetPos.x - npc.position.x;
        const dz = npc.targetPos.z - npc.position.z;
        const distToGoal = Math.hypot(dx, dz);

        // Subtle natural head-look toward Juma when he walks within 11m
        let lookYaw = 0;
        if (distToPlayer < 11.0) {
          const toPlayerYaw = Math.atan2(playerPos.x - npc.position.x, playerPos.z - npc.position.z);
          let rel = ((toPlayerYaw - npc.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (rel < -Math.PI) rel += Math.PI * 2;
          if (Math.abs(rel) < 1.35) {
            lookYaw = THREE.MathUtils.clamp(rel, -0.52, 0.52);
          }
        }

        if (distToGoal > 0.65 && distToPlayer > 3.4) {
          // Walk along routine toward scheduled destination
          const walkSpeed = 1.9;
          const nx = dx / distToGoal;
          const nz = dz / distToGoal;
          const nextX = npc.position.x + nx * walkSpeed * dt;
          const nextZ = npc.position.z + nz * walkSpeed * dt;
          collisions.resolveCircle(nextX, nextZ, 0.42, _colOut);
          npc.position.x = _colOut.x;
          npc.position.z = _colOut.z;
          npc.position.y = surfaceHeightAt(npc.position.x, npc.position.z);
          const prevY = npc.yaw;
          npc.yaw = angleLerp(npc.yaw, Math.atan2(nx, nz), 1 - Math.exp(-6 * dt));
          const turnHint = THREE.MathUtils.clamp(((npc.yaw - prevY) / Math.max(dt, 0.01)) * 0.18, -0.6, 0.6);
          npc.rig.update(dt, 'walk', 0.62, 0, turnHint, lookYaw * 0.55, 0);
        } else {
          // Idle at station — turn warmly and wave if player walks close
          if (distToPlayer < 5.5) {
            const facePlayer = Math.atan2(playerPos.x - npc.position.x, playerPos.z - npc.position.z);
            npc.yaw = angleLerp(npc.yaw, facePlayer, 1 - Math.exp(-5 * dt));
            if (distToPlayer < 4.5 && npc.wavedRecently <= 0) {
              npc.rig.triggerWave();
              npc.wavedRecently = 16;
            }
          } else {
            npc.yaw = angleLerp(npc.yaw, npc.targetYaw, 1 - Math.exp(-3 * dt));
          }
          npc.rig.update(dt, 'idle', 0, 0, 0, lookYaw, 0);
        }
      }

      npc.rig.root.position.copy(npc.position);
      npc.rig.root.rotation.y = npc.yaw;
    }

    // 2. Sync named story NPC coords & update ambient living crowd population
    for (let i = 0; i < this.npcs.length; i++) {
      this.storyNpcPosBuf[i].x = this.npcs[i].position.x;
      this.storyNpcPosBuf[i].z = this.npcs[i].position.z;
    }
    this.crowd.update(dt, period, playerPos, collisions, {
      streamedDistricts: crowdCtx?.streamedDistricts,
      vehicles: crowdCtx?.vehicles,
      storyNpcs: this.storyNpcPosBuf,
      isPlayerDriving: crowdCtx?.isPlayerDriving,
      playerSpeed: crowdCtx?.playerSpeed,
    });
  }

  appendMiniMapEntities(out: MiniMapEntity[]): void {
    for (const npc of this.npcs) {
      if (npc.profile.id === 'malik' && this.malikInsideCafeHidden) continue;
      out.push({
        id: `npc_${npc.profile.id}`,
        x: npc.position.x,
        z: npc.position.z,
        kind: 'npc',
        color: npc.profile.accentColor,
        label: npc.profile.name,
      });
    }
  }

  dispose(): void {
    for (const n of this.npcs) {
      n.rig.dispose();
      const mat = n.labelSprite.material as THREE.SpriteMaterial;
      mat.map?.dispose();
      mat.dispose();
    }
    this.crowd.dispose();
  }
}
