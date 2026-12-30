import React, { useEffect, useRef } from 'react';
import type { MiniMapEntity, RegionId } from '../../game/types';
import { AIRPORTS, RAIL_SAMPLES } from '../../game/transport/TransportCatalog';
import { ROAD_COORDS, ROAD_WIDTH } from '../../game/world/CityData';
import { getRegionById } from '../../game/story/EchoesBibleData';
import { LOCAL_REGION_GEOGRAPHY } from '../../game/world/regions/RegionalGeography';

interface MiniMapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  entities: MiniMapEntity[];
  buildings: Array<{ x: number; z: number; w: number; d: number; color: string }>;
  activeRegionId?: RegionId;
  onClick?: () => void;
  size?: number;
}

export const MiniMap: React.FC<MiniMapProps> = ({
  playerX,
  playerZ,
  playerYaw,
  entities,
  buildings,
  activeRegionId = 'mji_mkuu',
  onClick,
  size = 118,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    const isOuterRegion = activeRegionId !== 'mji_mkuu';
    const half = size * 0.5;
    // Outer regions use slightly wider radar view so roads, water & landmarks read cleanly
    const scale = isOuterRegion ? 0.52 : 0.45;

    // World -> radar helper (North-up for immediate legibility)
    const wx = (x: number) => half + (x - playerX) * scale;
    const wz = (z: number) => half + (z - playerZ) * scale;

    if (isOuterRegion) {
      const geo = LOCAL_REGION_GEOGRAPHY[activeRegionId];
      const b = getRegionById(activeRegionId).bounds;
      ctx.fillStyle = geo.bgColor;
      ctx.fillRect(0, 0, size, size);

      ctx.fillStyle = geo.landColor;
      if (geo.landRect) {
        ctx.fillRect(
          wx(geo.landRect.x - geo.landRect.w * 0.5),
          wz(geo.landRect.z - geo.landRect.d * 0.5),
          geo.landRect.w * scale,
          geo.landRect.d * scale
        );
      } else {
        ctx.fillRect(wx(b.minX), wz(b.minZ), (b.maxX - b.minX) * scale, (b.maxZ - b.minZ) * scale);
      }

      if (geo.contours) {
        for (const ct of geo.contours) {
          ctx.fillStyle = ct.color;
          ctx.beginPath();
          ctx.ellipse(wx(ct.x), wz(ct.z), ct.rx * scale, ct.rz * scale, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (const f of geo.forests) {
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.ellipse(wx(f.x), wz(f.z), f.rx * scale, f.rz * scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const wa of geo.waters) {
        ctx.fillStyle = wa.color;
        ctx.beginPath();
        ctx.ellipse(wx(wa.x), wz(wa.z), wa.rx * scale, wa.rz * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        if (wa.stroke) {
          ctx.strokeStyle = wa.stroke;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      for (const cl of geo.cliffs) {
        ctx.strokeStyle = cl.color;
        ctx.lineWidth = Math.max(2, cl.width * scale);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(wx(cl.x1), wz(cl.z1));
        ctx.lineTo(wx(cl.x2), wz(cl.z2));
        ctx.stroke();
      }

      for (const rd of geo.roads) {
        ctx.strokeStyle = rd.color;
        ctx.lineWidth = Math.max(2, rd.width * scale);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(wx(rd.x1), wz(rd.z1));
        ctx.lineTo(wx(rd.x2), wz(rd.z2));
        ctx.stroke();
        if (rd.dashedCenter) {
          ctx.strokeStyle = 'rgba(243, 180, 68, 0.45)';
          ctx.lineWidth = 0.7;
          ctx.setLineDash([2.5, 2.5]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      for (const rc of geo.rects) {
        ctx.fillStyle = rc.color;
        ctx.fillRect(
          wx(rc.x - rc.w * 0.5),
          wz(rc.z - rc.d * 0.5),
          Math.max(2.5, rc.w * scale),
          Math.max(2.5, rc.d * scale)
        );
      }
    } else {
      // Outer savanna backdrop
      ctx.fillStyle = '#19281e';
      ctx.fillRect(0, 0, size, size);

      // Southern Indian Ocean & golden beach strip (scoped cleanly to Pwani Bay x in [-160, 480])
      ctx.fillStyle = '#0e7490';
      ctx.fillRect(wx(-160), wz(236), 640 * scale, size - wz(236) + 40);
      ctx.fillStyle = '#094e63';
      ctx.fillRect(wx(-160), wz(268), 640 * scale, size - wz(268) + 40);
      ctx.fillStyle = '#c9b382';
      ctx.fillRect(wx(-148), wz(222), 388 * scale, 18 * scale);

    // Connected district ground pads (Original 6 + Nairobi Expansion 4)
    ctx.fillStyle = '#1f2630';
    ctx.fillRect(wx(-132), wz(-132), 264 * scale, 264 * scale); // CBD & Kilimani
    ctx.fillStyle = '#202836';
    ctx.fillRect(wx(-282), wz(-120), 150 * scale, 240 * scale); // Westgate Commercial
    ctx.fillStyle = '#282524';
    ctx.fillRect(wx(132), wz(-120), 150 * scale, 240 * scale); // Enterprise Industrial
    ctx.fillStyle = '#1e2f24';
    ctx.fillRect(wx(-120), wz(-282), 240 * scale, 150 * scale); // Karen-Ridge Suburbs
    ctx.fillStyle = '#222b2e';
    ctx.fillRect(wx(-120), wz(132), 240 * scale, 92 * scale); // Pwani Coastal Strip

    // Westlands Hub (Far West)
    ctx.fillStyle = '#212b3a';
    ctx.fillRect(wx(-472), wz(-124), 188 * scale, 248 * scale);
    // Upper Hill Financial & Uhuru Park (South-West)
    ctx.fillStyle = '#232834';
    ctx.fillRect(wx(-472), wz(124), 334 * scale, 266 * scale);
    ctx.fillStyle = '#1c3b28';
    ctx.fillRect(wx(-252), wz(156), 92 * scale, 64 * scale); // Uhuru Park green
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.ellipse(wx(-208), wz(186), 24 * scale, 15 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eastlands & Heritage Railway Yard (Far East)
    ctx.fillStyle = '#2c2524';
    ctx.fillRect(wx(282), wz(-130), 192 * scale, 264 * scale);
    // University & National Museum North (Far North)
    ctx.fillStyle = '#1d3225';
    ctx.fillRect(wx(-130), wz(-472), 410 * scale, 188 * scale);

    // MKIA International Airport apron & Pwani Regional Airstrip runways
    ctx.fillStyle = '#26303c';
    ctx.fillRect(wx(-406), wz(-276), 274 * scale, 134 * scale);
    ctx.fillRect(wx(138), wz(148), 178 * scale, 56 * scale);
    for (const ap of AIRPORTS) {
      ctx.fillStyle = '#131820';
      ctx.fillRect(
        wx(ap.runwayCenter.x - ap.runwayLength * 0.5),
        wz(ap.runwayCenter.z - ap.runwayWidth * 0.5),
        ap.runwayLength * scale,
        ap.runwayWidth * scale
      );
      ctx.strokeStyle = 'rgba(241,245,249,0.75)';
      ctx.lineWidth = 0.8;
      ctx.setLineDash([2.5, 2.5]);
      ctx.beginPath();
      ctx.moveTo(wx(ap.runwayCenter.x - ap.runwayLength * 0.45), wz(ap.runwayCenter.z));
      ctx.lineTo(wx(ap.runwayCenter.x + ap.runwayLength * 0.45), wz(ap.runwayCenter.z));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Airport connector roads
    ctx.fillStyle = '#39424f';
    ctx.fillRect(wx(-194), wz(-168), 12 * scale, 56 * scale);
    ctx.fillRect(wx(-170), wz(-194), 58 * scale, 12 * scale);
    ctx.fillRect(wx(118), wz(159), 62 * scale, 10 * scale);

    // Walkable wooden Old Dhow Pier
    ctx.fillStyle = '#8b623b';
    ctx.fillRect(wx(31.2), wz(222), 9.6 * scale, 36 * scale);

    // Arterial highways connecting all 10 districts
    ctx.fillStyle = '#39424f';
    ctx.fillRect(wx(-ROAD_WIDTH * 0.5), wz(-468), ROAD_WIDTH * scale, 672 * scale); // N-S spine
    ctx.fillRect(wx(-472), wz(-ROAD_WIDTH * 0.5), 944 * scale, ROAD_WIDTH * scale); // E-W spine

    // Outer district cross-avenues (x = ±188, z = ±188)
    const outerRoadW = 10;
    ctx.fillRect(wx(-188 - outerRoadW * 0.5), wz(-116), outerRoadW * scale, 232 * scale);
    ctx.fillRect(wx(188 - outerRoadW * 0.5), wz(-116), outerRoadW * scale, 232 * scale);
    ctx.fillRect(wx(-116), wz(-188 - outerRoadW * 0.5), 232 * scale, outerRoadW * scale);
    ctx.fillRect(wx(-116), wz(188 - outerRoadW * 0.5), 232 * scale, outerRoadW * scale);

    // Westlands & Upper Hill avenues + Acacia Roundabout
    ctx.fillRect(wx(-366), wz(-108), 12 * scale, 498 * scale);
    ctx.fillRect(wx(-427), wz(-98), 10 * scale, 466 * scale);
    ctx.fillRect(wx(-285), wz(100), 10 * scale, 266 * scale);
    ctx.fillRect(wx(-149), wz(134), 10 * scale, 108 * scale);
    ctx.fillRect(wx(-466), wz(-93), 180 * scale, 10 * scale);
    ctx.fillRect(wx(-466), wz(83), 180 * scale, 10 * scale);
    ctx.fillRect(wx(-466), wz(135), 332 * scale, 10 * scale);
    ctx.fillRect(wx(-466), wz(231), 316 * scale, 10 * scale);
    ctx.fillRect(wx(-466), wz(351), 200 * scale, 10 * scale);

    // Eastlands avenues
    ctx.fillRect(wx(305), wz(-240), 10 * scale, 368 * scale);
    ctx.fillRect(wx(377), wz(-240), 10 * scale, 364 * scale);
    ctx.fillRect(wx(445), wz(-240), 10 * scale, 364 * scale);
    ctx.fillRect(wx(186), wz(-111), 280 * scale, 10 * scale);
    ctx.fillRect(wx(278), wz(23), 188 * scale, 10 * scale);
    ctx.fillRect(wx(278), wz(109), 188 * scale, 10 * scale);

    // University North & Museum avenues
    ctx.fillRect(wx(-124), wz(-311), 512 * scale, 10 * scale);
    ctx.fillRect(wx(-124), wz(-403), 512 * scale, 10 * scale);
    ctx.fillRect(wx(-113), wz(-466), 10 * scale, 280 * scale);
    ctx.fillRect(wx(135), wz(-466), 10 * scale, 280 * scale);
    ctx.fillRect(wx(247), wz(-466), 10 * scale, 362 * scale);

    // Westlands Acacia Roundabout ring
    ctx.strokeStyle = '#39424f';
    ctx.lineWidth = 10 * scale;
    ctx.beginPath();
    ctx.arc(wx(-360), wz(0), 19 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#255c2e';
    ctx.beginPath();
    ctx.arc(wx(-360), wz(0), 10 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Heritage Railway Museum siding tracks
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.85;
    for (const rz of [56, 63, 71, 79]) {
      ctx.beginPath();
      ctx.moveTo(wx(318), wz(rz));
      ctx.lineTo(wx(376), wz(rz));
      ctx.stroke();
    }

    // Central asphalt road grid
    ctx.fillStyle = '#39424f';
    for (const c of ROAD_COORDS) {
      ctx.fillRect(wx(c - ROAD_WIDTH * 0.5), wz(-135), ROAD_WIDTH * scale, 270 * scale);
      ctx.fillRect(wx(-135), wz(c - ROAD_WIDTH * 0.5), 270 * scale, ROAD_WIDTH * scale);
    }

    // Inner ring road
    ctx.strokeStyle = '#39424f';
    ctx.lineWidth = 8 * scale;
    ctx.strokeRect(wx(-128), wz(-128), 256 * scale, 256 * scale);

    // Center road lines
    ctx.strokeStyle = 'rgba(229, 154, 36, 0.34)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(wx(0), wz(-468));
    ctx.lineTo(wx(0), wz(204));
    ctx.moveTo(wx(-472), wz(0));
    ctx.lineTo(wx(472), wz(0));
    for (const c of ROAD_COORDS) {
      if (c === 0) continue;
      ctx.moveTo(wx(c), wz(-130));
      ctx.lineTo(wx(c), wz(130));
      ctx.moveTo(wx(-130), wz(c));
      ctx.lineTo(wx(130), wz(c));
    }
    ctx.stroke();

    // Elevated Nairobi Expressway viaducts
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(wx(-438), wz(104));
    ctx.lineTo(wx(-292), wz(104));
    ctx.lineTo(wx(-292), wz(354));
    ctx.moveTo(wx(292), wz(-148));
    ctx.lineTo(wx(292), wz(136));
    ctx.stroke();

    // Elevated & grade-level Metro-Rail closed loop
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < RAIL_SAMPLES.length; i += 6) {
      const s = RAIL_SAMPLES[i];
      if (i === 0) ctx.moveTo(wx(s.x), wz(s.z));
      else ctx.lineTo(wx(s.x), wz(s.z));
    }
    ctx.closePath();
    ctx.stroke();

    // Building footprints
    ctx.fillStyle = 'rgba(203, 213, 225, 0.24)';
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const rx = wx(b.x - b.w * 0.5);
      const rz = wz(b.z - b.d * 0.5);
      const rw = b.w * scale;
      const rd = b.d * scale;
      if (rx + rw < 0 || rx > size || rz + rd < 0 || rz > size) continue;
      ctx.fillRect(rx, rz, Math.max(1.5, rw), Math.max(1.5, rd));
    }
    }

    // Entities
    const waypoints: MiniMapEntity[] = [];
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (e.kind === 'waypoint') {
        waypoints.push(e);
        continue;
      }
      const ex = wx(e.x);
      const ez = wz(e.z);
      if (ex < -5 || ex > size + 5 || ez < -5 || ez > size + 5) continue;

      if (e.kind === 'traffic') {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(ex - 1.2, ez - 1.2, 2.4, 2.4);
      } else if (e.kind === 'vehicle') {
        ctx.fillStyle = e.color;
        ctx.fillRect(ex - 2, ez - 2, 4, 4);
      } else if (e.kind === 'matatu_stage') {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(ex - 2.1, ez - 2.1, 4.2, 4.2);
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(ex - 2.1, ez - 2.1, 4.2, 4.2);
      } else if (e.kind === 'matatu') {
        ctx.fillStyle = e.color || '#ec4899';
        ctx.fillRect(ex - 2.9, ez - 2.2, 5.8, 4.4);
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 0.85;
        ctx.strokeRect(ex - 2.9, ez - 2.2, 5.8, 4.4);
      } else if (e.kind === 'interior') {
        ctx.fillStyle = e.color || '#38bdf8';
        ctx.fillRect(ex - 3.2, ez - 3.2, 6.4, 6.4);
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 1;
        ctx.strokeRect(ex - 3.2, ez - 3.2, 6.4, 6.4);
        // Tiny doorway notch for instant recognition of enterable buildings
        ctx.fillStyle = '#0d1117';
        ctx.fillRect(ex - 1.1, ez - 0.5, 2.2, 3.2);
      } else if (e.kind === 'secret') {
        ctx.fillStyle = e.color || '#2dd4bf';
        ctx.beginPath();
        ctx.moveTo(ex, ez - 3.6);
        ctx.lineTo(ex + 3.6, ez);
        ctx.lineTo(ex, ez + 3.6);
        ctx.lineTo(ex - 3.6, ez);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      } else if (e.kind === 'station') {
        ctx.fillStyle = e.color || '#38bdf8';
        ctx.fillRect(ex - 3.2, ez - 3.2, 6.4, 6.4);
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 1;
        ctx.strokeRect(ex - 3.2, ez - 3.2, 6.4, 6.4);
      } else if (e.kind === 'train') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(ex - 3.6, ez - 2.2, 7.2, 4.4);
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 0.9;
        ctx.strokeRect(ex - 3.6, ez - 2.2, 7.2, 4.4);
      } else if (e.kind === 'helipad') {
        ctx.fillStyle = '#0d1117';
        ctx.beginPath();
        ctx.arc(ex, ez, 4.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = e.color || '#e59a24';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 5.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('H', ex, ez + 0.3);
      } else if (e.kind === 'aircraft') {
        ctx.fillStyle = e.color || '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(ex, ez - 3.6);
        ctx.lineTo(ex + 3.1, ez + 2.8);
        ctx.lineTo(ex - 3.1, ez + 2.8);
        ctx.closePath();
        ctx.fill();
      } else if (e.kind === 'landmark') {
        ctx.fillStyle = e.color || '#f3b444';
        ctx.beginPath();
        ctx.arc(ex, ez, 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (e.kind === 'npc') {
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(ex, ez, 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Mission Waypoints / Regional Travel Gates / Bosses (clamped to rim so direction is always visible)
    for (let wi = 0; wi < waypoints.length; wi++) {
      const waypoint = waypoints[wi];
      let tx = wx(waypoint.x);
      let tz = wz(waypoint.z);
      const dx = tx - half;
      const dz = tz - half;
      const maxEdge = half - 8;
      const clamped = Math.abs(dx) > maxEdge || Math.abs(dz) > maxEdge;
      if (clamped) {
        const ratio = Math.min(
          maxEdge / Math.max(1, Math.abs(dx)),
          maxEdge / Math.max(1, Math.abs(dz))
        );
        tx = half + dx * ratio;
        tz = half + dz * ratio;
      }
      ctx.fillStyle = waypoint.color || '#f3b444';
      ctx.beginPath();
      ctx.moveTo(tx, tz - 5);
      ctx.lineTo(tx + 5, tz);
      ctx.lineTo(tx, tz + 5);
      ctx.lineTo(tx - 5, tz);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0d1117';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Player heading triangle at center
    ctx.save();
    ctx.translate(half, half);
    const headingAngle = Math.atan2(Math.sin(playerYaw), -Math.cos(playerYaw));
    ctx.rotate(headingAngle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6.2);
    ctx.lineTo(4.4, 4.8);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.4, 4.8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0d1117';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // Subtle North indicator
    ctx.fillStyle = 'rgba(13, 17, 23, 0.85)';
    ctx.fillRect(half - 8, 2, 16, 12);
    ctx.fillStyle = '#f3b444';
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', half, 8.5);

    ctx.restore();
  }, [playerX, playerZ, playerYaw, entities, buildings, activeRegionId, size]);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={activeRegionId !== 'mji_mkuu' ? 'Open World Map' : 'Open City Map'}
      className="pointer-events-auto relative overflow-hidden rounded-lg border border-white/20 bg-[#111720] shadow-lg focus-visible:outline-2 focus-visible:outline-[#e59a24] cursor-pointer"
      style={{ width: size, height: size }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="block"
      />
    </button>
  );
};
