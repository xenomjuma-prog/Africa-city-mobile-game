import type { AABBCollider } from '../types';

export const PLAYABLE_HALF_EXTENT = 490;
const SPATIAL_CELL_SIZE = 24;

export function groundHeightAt(_x: number, _z: number): number {
  // Playable urban datum across all connected Nairobi-inspired districts (y = 0)
  return 0;
}

export function hillHeightAt(x: number, z: number): number {
  // Scoped Southern Indian Ocean coastal basin behind Pwani Promenade (keeps SW Upper Hill dry!)
  if (z > 236 && x >= -195 && x <= 268) {
    const seaRamp = Math.min(1, (z - 236) / 42);
    const smoothSea = seaRamp * seaRamp * (3 - 2 * seaRamp);
    const edgeFadeW = x < -155 ? Math.max(0, (x + 195) / 40) : 1;
    const edgeFadeE = x > 228 ? Math.max(0, (268 - x) / 40) : 1;
    return -0.05 - smoothSea * 3.1 * Math.min(edgeFadeW, edgeFadeE);
  }

  // Flat coastal aviation plateau for SE Pwani Regional Airstrip
  if (x >= 132 && x <= 326 && z >= 138 && z <= 216) {
    return -0.05;
  }

  // Flat highland aviation plateau for NW Mji Mkuu International Airport & Runway 09/27
  if (x >= -428 && x <= -128 && z >= -288 && z <= -126) {
    return -0.05;
  }

  // Open ocean horizon directly south of Pwani Bay
  if (z > 280 && x >= -185 && x <= 260) {
    return -3.15;
  }

  // Rolling savanna highlands & Rift escarpment ridges surrounding the expanded ±502m metropolitan basin
  const distFromEdge = Math.max(Math.abs(x), Math.abs(z)) - (PLAYABLE_HALF_EXTENT + 12);
  if (distFromEdge <= 0) return -0.05;
  const ramp = Math.min(1, distFromEdge / 130);
  const smooth = ramp * ramp * (3 - 2 * ramp);
  // Multi-octave foothills + escarpment ridgeline (keeps horizon natural, avoids sine pillows)
  const ridgePrimary = Math.abs(Math.sin(x * 0.0085 + z * 0.0062)) * 28;
  const foothill =
    Math.sin(x * 0.014 - z * 0.011) * 14 +
    Math.cos(z * 0.017 + x * 0.009) * 11;
  const terrace = Math.sin(x * 0.032 + z * 0.027) * 4.2 + Math.cos((x - z) * 0.024) * 3.5;
  // Slightly lower gentle coastal apron in the far SE corridor
  const southFactor = z > 210 ? Math.max(0.25, 1 - (z - 210) / 380) : 1.0;
  const rawElev = Math.max(2.5, (14 + ridgePrimary + foothill + terrace) * southFactor);
  return -0.05 + smooth * rawElev;
}

function cellKey(cx: number, cz: number): number {
  return ((cx + 512) << 12) | ((cz + 512) & 0xfff);
}

export class CollisionSystem {
  private colliders: AABBCollider[] = [];
  private readonly spatialGrid = new Map<number, number[]>();
  private indexDirty = true;
  private visitStamps = new Uint32Array(0);
  private currentStamp = 1;

  clear(): void {
    this.colliders.length = 0;
    this.spatialGrid.clear();
    this.indexDirty = false;
  }

  addBox(
    id: string,
    centerX: number,
    centerZ: number,
    width: number,
    depth: number,
    height: number,
    kind: AABBCollider['kind'] = 'building'
  ): void {
    const hw = width * 0.5;
    const hd = depth * 0.5;
    this.colliders.push({
      id,
      minX: centerX - hw,
      maxX: centerX + hw,
      minZ: centerZ - hd,
      maxZ: centerZ + hd,
      height,
      kind,
    });
    this.indexDirty = true;
  }

  getAll(): readonly AABBCollider[] {
    return this.colliders;
  }

  getStats(): { colliderCount: number; spatialCells: number } {
    if (this.indexDirty) this.rebuildSpatialIndex();
    return {
      colliderCount: this.colliders.length,
      spatialCells: this.spatialGrid.size,
    };
  }

  private rebuildSpatialIndex(): void {
    this.spatialGrid.clear();
    const count = this.colliders.length;
    if (this.visitStamps.length < count) {
      this.visitStamps = new Uint32Array(Math.max(256, count * 2));
      this.currentStamp = 1;
    }

    for (let i = 0; i < count; i++) {
      const c = this.colliders[i];
      const minCx = Math.floor(c.minX / SPATIAL_CELL_SIZE);
      const maxCx = Math.floor(c.maxX / SPATIAL_CELL_SIZE);
      const minCz = Math.floor(c.minZ / SPATIAL_CELL_SIZE);
      const maxCz = Math.floor(c.maxZ / SPATIAL_CELL_SIZE);

      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const key = cellKey(cx, cz);
          let bucket = this.spatialGrid.get(key);
          if (!bucket) {
            bucket = [];
            this.spatialGrid.set(key, bucket);
          }
          bucket.push(i);
        }
      }
    }
    this.indexDirty = false;
  }

  private nextVisitStamp(): number {
    this.currentStamp += 1;
    if (this.currentStamp >= 0xfffffffe) {
      this.visitStamps.fill(0);
      this.currentStamp = 1;
    }
    return this.currentStamp;
  }

  /**
   * Resolves a horizontal circle against all spatially indexed AABB colliders and world boundaries.
   * Mutates `out` in place to prevent GC allocations inside the per-frame loop.
   * Returns true if a collision occurred.
   */
  resolveCircle(
    x: number,
    z: number,
    radius: number,
    out: { x: number; z: number; hitNormalX: number; hitNormalZ: number }
  ): boolean {
    if (this.indexDirty) {
      this.rebuildSpatialIndex();
    }

    let rx = x;
    let rz = z;
    let hit = false;
    let nx = 0;
    let nz = 0;

    // World perimeter clamp (±490m expanded urban boundary; Pwani Bay open ocean clamped at shoreline)
    const minXLimit = -PLAYABLE_HALF_EXTENT + radius;
    const maxXLimit = PLAYABLE_HALF_EXTENT - radius;
    const minZLimit = -PLAYABLE_HALF_EXTENT + radius;
    const inPwaniBayBand = rx > -164 && rx < 252;
    const maxZLimit = (inPwaniBayBand ? 286 : PLAYABLE_HALF_EXTENT) - radius;

    if (rx < minXLimit) {
      rx = minXLimit;
      nx = 1;
      hit = true;
    } else if (rx > maxXLimit) {
      rx = maxXLimit;
      nx = -1;
      hit = true;
    }
    if (rz < minZLimit) {
      rz = minZLimit;
      nz = 1;
      hit = true;
    } else if (rz > maxZLimit) {
      rz = maxZLimit;
      nz = -1;
      hit = true;
    }

    const rSq = radius * radius;
    const pad = radius + 2.5;
    const minCx = Math.floor((rx - pad) / SPATIAL_CELL_SIZE);
    const maxCx = Math.floor((rx + pad) / SPATIAL_CELL_SIZE);
    const minCz = Math.floor((rz - pad) / SPATIAL_CELL_SIZE);
    const maxCz = Math.floor((rz + pad) / SPATIAL_CELL_SIZE);
    const stamp = this.nextVisitStamp();

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = this.spatialGrid.get(cellKey(cx, cz));
        if (!bucket) continue;

        for (let b = 0; b < bucket.length; b++) {
          const idx = bucket[b];
          if (this.visitStamps[idx] === stamp) continue;
          this.visitStamps[idx] = stamp;

          const c = this.colliders[idx];
          if (
            rx + radius < c.minX ||
            rx - radius > c.maxX ||
            rz + radius < c.minZ ||
            rz - radius > c.maxZ
          ) {
            continue;
          }

          const closestX = rx < c.minX ? c.minX : rx > c.maxX ? c.maxX : rx;
          const closestZ = rz < c.minZ ? c.minZ : rz > c.maxZ ? c.maxZ : rz;
          const dx = rx - closestX;
          const dz = rz - closestZ;
          const dSq = dx * dx + dz * dz;

          if (dSq < rSq) {
            hit = true;
            if (dSq > 1e-6) {
              const dist = Math.sqrt(dSq);
              const push = radius - dist;
              const px = dx / dist;
              const pz = dz / dist;
              rx += px * push;
              rz += pz * push;
              nx += px;
              nz += pz;
            } else {
              const penLeft = Math.abs(rx - c.minX);
              const penRight = Math.abs(c.maxX - rx);
              const penTop = Math.abs(rz - c.minZ);
              const penBottom = Math.abs(c.maxZ - rz);
              const minPen = Math.min(penLeft, penRight, penTop, penBottom);
              if (minPen === penLeft) {
                rx = c.minX - radius;
                nx -= 1;
              } else if (minPen === penRight) {
                rx = c.maxX + radius;
                nx += 1;
              } else if (minPen === penTop) {
                rz = c.minZ - radius;
                nz -= 1;
              } else {
                rz = c.maxZ + radius;
                nz += 1;
              }
            }
          }
        }
      }
    }

    const nLen = Math.hypot(nx, nz);
    if (nLen > 1e-4) {
      nx /= nLen;
      nz /= nLen;
    }
    out.x = rx;
    out.z = rz;
    out.hitNormalX = nx;
    out.hitNormalZ = nz;
    return hit;
  }

  /**
   * Resolves a horizontal circle against spatially indexed AABBs clamped to custom bounds
   * (used by lazy-loaded 3D building interiors placed at x = -100..600).
   */
  resolveCircleInBounds(
    x: number,
    z: number,
    radius: number,
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    out: { x: number; z: number; hitNormalX: number; hitNormalZ: number }
  ): boolean {
    if (this.indexDirty) {
      this.rebuildSpatialIndex();
    }

    let rx = x;
    let rz = z;
    let hit = false;
    let nx = 0;
    let nz = 0;

    if (rx < bounds.minX) {
      rx = bounds.minX;
      nx = 1;
      hit = true;
    } else if (rx > bounds.maxX) {
      rx = bounds.maxX;
      nx = -1;
      hit = true;
    }
    if (rz < bounds.minZ) {
      rz = bounds.minZ;
      nz = 1;
      hit = true;
    } else if (rz > bounds.maxZ) {
      rz = bounds.maxZ;
      nz = -1;
      hit = true;
    }

    const rSq = radius * radius;
    const pad = radius + 2.5;
    const minCx = Math.floor((rx - pad) / SPATIAL_CELL_SIZE);
    const maxCx = Math.floor((rx + pad) / SPATIAL_CELL_SIZE);
    const minCz = Math.floor((rz - pad) / SPATIAL_CELL_SIZE);
    const maxCz = Math.floor((rz + pad) / SPATIAL_CELL_SIZE);
    const stamp = this.nextVisitStamp();

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = this.spatialGrid.get(cellKey(cx, cz));
        if (!bucket) continue;

        for (let b = 0; b < bucket.length; b++) {
          const idx = bucket[b];
          if (this.visitStamps[idx] === stamp) continue;
          this.visitStamps[idx] = stamp;

          const c = this.colliders[idx];
          if (
            rx + radius < c.minX ||
            rx - radius > c.maxX ||
            rz + radius < c.minZ ||
            rz - radius > c.maxZ
          ) {
            continue;
          }
          const closestX = rx < c.minX ? c.minX : rx > c.maxX ? c.maxX : rx;
          const closestZ = rz < c.minZ ? c.minZ : rz > c.maxZ ? c.maxZ : rz;
          const dx = rx - closestX;
          const dz = rz - closestZ;
          const dSq = dx * dx + dz * dz;

          if (dSq < rSq) {
            hit = true;
            if (dSq > 1e-6) {
              const dist = Math.sqrt(dSq);
              const push = radius - dist;
              const px = dx / dist;
              const pz = dz / dist;
              rx += px * push;
              rz += pz * push;
              nx += px;
              nz += pz;
            } else {
              const penLeft = Math.abs(rx - c.minX);
              const penRight = Math.abs(c.maxX - rx);
              const penTop = Math.abs(rz - c.minZ);
              const penBottom = Math.abs(c.maxZ - rz);
              const minPen = Math.min(penLeft, penRight, penTop, penBottom);
              if (minPen === penLeft) {
                rx = c.minX - radius;
                nx -= 1;
              } else if (minPen === penRight) {
                rx = c.maxX + radius;
                nx += 1;
              } else if (minPen === penTop) {
                rz = c.minZ - radius;
                nz -= 1;
              } else {
                rz = c.maxZ + radius;
                nz += 1;
              }
            }
          }
        }
      }
    }

    const nLen = Math.hypot(nx, nz);
    if (nLen > 1e-4) {
      nx /= nLen;
      nz /= nLen;
    }
    out.x = rx;
    out.z = rz;
    out.hitNormalX = nx;
    out.hitNormalZ = nz;
    return hit;
  }
}
