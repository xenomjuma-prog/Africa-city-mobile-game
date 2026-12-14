import type * as THREE from 'three';
import type { DistrictId, GraphicsQuality } from '../types';

export type SectorResidency = 'active_detail' | 'core_loaded' | 'dormant';

export interface SectorInfo {
  id: DistrictId;
  name: string;
  centerX: number;
  centerZ: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  residency: SectorResidency;
  distanceM: number;
  anchorCore?: boolean;
}

export interface StreamingSectorSummary {
  loadedSectorsCount: number;
  detailSectorsCount: number;
  dormantSectorsCount: number;
  loadedDistricts: DistrictId[];
  detailDistricts: DistrictId[];
  sectors: SectorInfo[];
}

export const WORLD_SECTORS: ReadonlyArray<{
  id: DistrictId;
  name: string;
  centerX: number;
  centerZ: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  anchorCore?: boolean;
}> = [
  { id: 'cbd', name: 'CBD & Uhuru Plaza', centerX: 0, centerZ: -20, minX: -134, maxX: 134, minZ: -134, maxZ: 68, anchorCore: true },
  { id: 'residential', name: 'Kilimani Residential', centerX: 0, centerZ: 102, minX: -286, maxX: 286, minZ: 64, maxZ: 138 },
  { id: 'commercial', name: 'Westgate Commercial', centerX: -260, centerZ: -180, minX: -480, maxX: -132, minZ: -480, maxZ: 86 },
  { id: 'industrial', name: 'Enterprise Industrial', centerX: 208, centerZ: -80, minX: 132, maxX: 288, minZ: -286, maxZ: 80 },
  { id: 'suburban', name: 'Karen-Ridge Suburbs', centerX: -80, centerZ: -290, minX: -322, maxX: 138, minZ: -480, maxZ: -132 },
  { id: 'coastal', name: 'Pwani Coastal Strip', centerX: 160, centerZ: 295, minX: -142, maxX: 480, minZ: 134, maxZ: 480 },
  { id: 'westlands', name: 'Westlands Hub', centerX: -380, centerZ: -60, minX: -480, maxX: -282, minZ: -286, maxZ: 128 },
  { id: 'upper_hill', name: 'Upper Hill Towers', centerX: -315, centerZ: 295, minX: -480, maxX: -134, minZ: 122, maxZ: 480 },
  { id: 'eastlands', name: 'Eastlands & Donholm', centerX: 382, centerZ: -65, minX: 282, maxX: 480, minZ: -286, maxZ: 138 },
  { id: 'university_north', name: 'University & Parklands', centerX: 180, centerZ: -375, minX: -136, maxX: 480, minZ: -480, maxZ: -280 },
];

export interface RegisteredSectorGroups {
  coreGroup?: THREE.Object3D;
  detailGroup?: THREE.Object3D;
  skylineLodGroup?: THREE.Object3D;
}

/**
 * Coordinates all 10 district sectors with velocity-predicted look-ahead,
 * altitude-aware aerial streaming, hysteresis thresholds, and dormant skyline LODs.
 */
export class WorldStreamingManager {
  private readonly sectors: SectorInfo[];
  private readonly bindings = new Map<DistrictId, RegisteredSectorGroups[]>();
  private readonly loadedBuf: DistrictId[] = [];
  private readonly detailBuf: DistrictId[] = [];

  private prevFocusX = 0;
  private prevFocusZ = 0;
  private hasPrevFocus = false;
  private velX = 0;
  private velZ = 0;

  constructor() {
    this.sectors = WORLD_SECTORS.map((s) => ({
      ...s,
      residency: s.anchorCore ? 'core_loaded' : 'dormant',
      distanceM: Math.hypot(s.centerX, s.centerZ),
    }));
  }

  registerDistrictGroups(id: DistrictId, groups: RegisteredSectorGroups): void {
    let list = this.bindings.get(id);
    if (!list) {
      list = [];
      this.bindings.set(id, list);
    }
    list.push(groups);
  }

  resetVelocity(x: number, z: number): void {
    this.prevFocusX = x;
    this.prevFocusZ = z;
    this.hasPrevFocus = true;
    this.velX = 0;
    this.velZ = 0;
  }

  update(
    focusX: number,
    focusZ: number,
    dt: number,
    quality: GraphicsQuality,
    viewDistanceScale = 1.0,
    focusY = 0
  ): StreamingSectorSummary {
    if (!this.hasPrevFocus) {
      this.prevFocusX = focusX;
      this.prevFocusZ = focusZ;
      this.hasPrevFocus = true;
    } else if (dt > 0.001) {
      const instVx = (focusX - this.prevFocusX) / dt;
      const instVz = (focusZ - this.prevFocusZ) / dt;
      // Ignore teleport jumps > 120 m/s
      if (Math.hypot(instVx, instVz) < 120) {
        const blend = 1 - Math.exp(-5 * dt);
        this.velX += (instVx - this.velX) * blend;
        this.velZ += (instVz - this.velZ) * blend;
      } else {
        this.velX = 0;
        this.velZ = 0;
      }
      this.prevFocusX = focusX;
      this.prevFocusZ = focusZ;
    }

    // Velocity look-ahead predicts sectors up to 52m ahead of travel
    const predOffsetX = Math.max(-52, Math.min(52, this.velX * 1.75));
    const predOffsetZ = Math.max(-52, Math.min(52, this.velZ * 1.75));
    const sampleX = focusX + predOffsetX * 0.55;
    const sampleZ = focusZ + predOffsetZ * 0.55;

    const scale = Math.max(0.62, Math.min(1.22, viewDistanceScale));
    // Helicopter / aerial altitude boost reveals the metropolitan skyline smoothly across districts
    const altBoost = Math.max(0, focusY - 14) * 3.8;
    const coreIn = (quality === 'low' ? 145 : quality === 'medium' ? 210 : 300) * scale + altBoost;
    const coreOut = coreIn + 44;
    const baseDetailIn = (quality === 'low' ? 58 : quality === 'medium' ? 105 : 155) * scale;
    const detailIn = focusY > 42 ? Math.max(48, baseDetailIn - (focusY - 42) * 1.25) : baseDetailIn;
    const detailOut = detailIn + 32;

    this.loadedBuf.length = 0;
    this.detailBuf.length = 0;

    for (let i = 0; i < this.sectors.length; i++) {
      const sec = this.sectors[i];
      // Nearest AABB distance from current & predicted focus
      const dxCur = focusX < sec.minX ? sec.minX - focusX : focusX > sec.maxX ? focusX - sec.maxX : 0;
      const dzCur = focusZ < sec.minZ ? sec.minZ - focusZ : focusZ > sec.maxZ ? focusZ - sec.maxZ : 0;
      const distCur = Math.hypot(dxCur, dzCur);

      const dxPred = sampleX < sec.minX ? sec.minX - sampleX : sampleX > sec.maxX ? sampleX - sec.maxX : 0;
      const dzPred = sampleZ < sec.minZ ? sec.minZ - sampleZ : sampleZ > sec.maxZ ? sampleZ - sec.maxZ : 0;
      const dist = Math.min(distCur, Math.hypot(dxPred, dzPred));
      sec.distanceM = Math.round(distCur);

      const wasLoaded = sec.residency !== 'dormant';
      const wasDetail = sec.residency === 'active_detail';

      const wantCore = sec.anchorCore ? true : wasLoaded ? dist <= coreOut : dist <= coreIn;
      const wantDetail = wantCore && (wasDetail ? dist <= detailOut : dist <= detailIn);

      sec.residency = wantDetail ? 'active_detail' : wantCore ? 'core_loaded' : 'dormant';

      if (wantCore) this.loadedBuf.push(sec.id);
      if (wantDetail) this.detailBuf.push(sec.id);

      const list = this.bindings.get(sec.id);
      if (list) {
        for (let j = 0; j < list.length; j++) {
          const g = list[j];
          if (g.coreGroup) g.coreGroup.visible = wantCore;
          if (g.detailGroup) g.detailGroup.visible = wantDetail;
          if (g.skylineLodGroup) g.skylineLodGroup.visible = !wantCore;
        }
      }
    }

    const total = this.sectors.length;
    const loadedCount = this.loadedBuf.length;
    return {
      loadedSectorsCount: loadedCount,
      detailSectorsCount: this.detailBuf.length,
      dormantSectorsCount: total - loadedCount,
      loadedDistricts: this.loadedBuf,
      detailDistricts: this.detailBuf,
      sectors: this.sectors,
    };
  }

  isDistrictLoaded(id: DistrictId): boolean {
    return this.loadedBuf.includes(id);
  }

  isDistrictDetailed(id: DistrictId): boolean {
    return this.detailBuf.includes(id);
  }

  getSectorDistance(id: DistrictId): number {
    for (let i = 0; i < this.sectors.length; i++) {
      if (this.sectors[i].id === id) return this.sectors[i].distanceM;
    }
    return 999;
  }
}
