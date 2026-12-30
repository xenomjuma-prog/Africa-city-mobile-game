import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  ECHOES_COLLECTIBLES,
  ECHOES_REGIONS,
  getRegionById,
  type RegionDef,
  type RegionLocationDef,
} from '../../game/story/EchoesBibleData';
import { isCollectibleCollected } from '../../game/systems/EchoSystem';
import {
  CONTINENT_LANDMASS,
  INDIAN_OCEAN_SHORE_POLY,
  INTER_REGIONAL_ROUTES,
  LOCAL_REGION_GEOGRAPHY,
  RIFT_VALLEY_SPINE,
  WORLD_MAP_HEIGHT,
  WORLD_MAP_WIDTH,
  WORLD_REGION_NODES,
} from '../../game/world/regions/RegionalGeography';
import { AIRPORTS, RAIL_SAMPLES } from '../../game/transport/TransportCatalog';
import { ROAD_COORDS, ROAD_WIDTH } from '../../game/world/CityData';
import type { EchoesState, RegionId } from '../../game/types';

export type ExpandedMapViewMode = 'world' | 'region';

interface ExpandedWorldMapCanvasProps {
  echoes: EchoesState;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  viewMode: ExpandedMapViewMode;
  selectedRegionId: RegionId;
  onSelectRegion: (regionId: RegionId) => void;
  onSelectLocation?: (regionId: RegionId, loc: RegionLocationDef) => void;
  onChangeViewMode?: (mode: ExpandedMapViewMode) => void;
  heightClass?: string;
}

const ROUTE_COLORS: Record<'road' | 'ferry' | 'air' | 'echo_flashback', string> = {
  road: '#e5c168',
  ferry: '#38bdf8',
  air: '#f8fafc',
  echo_flashback: '#e879f9',
};

function tracePolygon(ctx: CanvasRenderingContext2D, pts: Array<{ x: number; y: number }>) {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

export const ExpandedWorldMapCanvas: React.FC<ExpandedWorldMapCanvasProps> = ({
  echoes,
  playerX,
  playerZ,
  playerYaw,
  viewMode,
  selectedRegionId,
  onSelectRegion,
  onSelectLocation,
  onChangeViewMode,
  heightClass = 'h-[360px] sm:h-[430px]',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number; moved: boolean }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });

  // Reset zoom/pan when toggling between Country Overview and Region Detail
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [viewMode, selectedRegionId]);

  const activeRegionDef: RegionDef = useMemo(() => getRegionById(selectedRegionId), [selectedRegionId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const w = Math.max(280, Math.floor(container.clientWidth));
    const h = Math.max(260, Math.floor(container.clientHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Base sea / deep background
    ctx.fillStyle = viewMode === 'world' ? '#072a38' : '#0f1722';
    ctx.fillRect(0, 0, w, h);

    if (viewMode === 'world') {
      const fit = Math.min(w / WORLD_MAP_WIDTH, h / WORLD_MAP_HEIGHT);
      const effScale = fit * zoom;
      const ox = w * 0.5 + pan.x - (WORLD_MAP_WIDTH * 0.5) * effScale;
      const oy = h * 0.5 + pan.y - (WORLD_MAP_HEIGHT * 0.5) * effScale;

      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(effScale, effScale);

      // Subtle latitude / longitude grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1 / effScale;
      for (let gx = 0; gx <= WORLD_MAP_WIDTH; gx += 100) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, WORLD_MAP_HEIGHT);
        ctx.stroke();
      }
      for (let gy = 0; gy <= WORLD_MAP_HEIGHT; gy += 100) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(WORLD_MAP_WIDTH, gy);
        ctx.stroke();
      }

      // Ocean waves tint on the east
      tracePolygon(ctx, INDIAN_OCEAN_SHORE_POLY);
      ctx.fillStyle = '#083a4d';
      ctx.fill();

      // Main East African landmass silhouette
      tracePolygon(ctx, CONTINENT_LANDMASS);
      const landGrad = ctx.createLinearGradient(120, 80, 820, 680);
      landGrad.addColorStop(0, '#362e29');
      landGrad.addColorStop(0.28, '#4a4a33');
      landGrad.addColorStop(0.55, '#595036');
      landGrad.addColorStop(0.82, '#6d5e37');
      landGrad.addColorStop(1, '#3d584e');
      ctx.fillStyle = landGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Subtle sandy shoreline along Bandari coast
      ctx.strokeStyle = 'rgba(226, 204, 152, 0.55)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(785, 215);
      ctx.lineTo(830, 345);
      ctx.lineTo(822, 472);
      ctx.lineTo(786, 586);
      ctx.lineTo(718, 662);
      ctx.stroke();

      // Great Rift Escarpment fracture line running North-South in the west
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.35)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      RIFT_VALLEY_SPINE.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(67, 20, 7, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Biome zones / topographic fills per region
      for (const region of ECHOES_REGIONS) {
        const node = WORLD_REGION_NODES[region.id];
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(node.x, node.y, node.rx, node.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = node.biomeFill;
        ctx.globalAlpha = region.isFlashbackOnly ? 0.72 : 0.65;
        ctx.fill();
        ctx.globalAlpha = region.id === selectedRegionId ? 0.95 : 0.45;
        ctx.strokeStyle = node.biomeStroke;
        ctx.lineWidth = region.id === selectedRegionId ? 3.5 : 1.5;
        if (region.isFlashbackOnly) ctx.setLineDash([8, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Draw actual regional water bodies (Lake Nakuru, Ziwa Kubwa Great Lake, Indian Ocean label)
      // Lake Nakuru
      ctx.fillStyle = '#0d7e92';
      ctx.beginPath();
      ctx.ellipse(386, 336, 20, 14, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Ziwa Kubwa massive inland lake + Island of the Ancients
      ctx.fillStyle = '#0e7490';
      ctx.beginPath();
      ctx.ellipse(234, 540, 78, 52, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#4d7c43';
      ctx.beginPath();
      ctx.ellipse(228, 534, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Mount Nyota snow peak contours
      ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.beginPath();
      ctx.ellipse(525, 232, 34, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(525, 228, 16, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(525, 228, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Mji Mkuu urban footprint cluster inside the capital zone
      ctx.fillStyle = 'rgba(203, 213, 225, 0.36)';
      for (let bx = -36; bx <= 36; bx += 14) {
        for (let bz = -20; bz <= 20; bz += 14) {
          ctx.fillRect(552 + bx - 4, 392 + bz - 4, 8, 8);
        }
      }

      // Indian Ocean label
      ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.font = '700 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('INDIAN OCEAN', 908, 560);

      // Inter-regional travel network (Road / Ferry / Air / Flashback)
      for (const route of INTER_REGIONAL_ROUTES) {
        ctx.save();
        ctx.beginPath();
        route.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.strokeStyle = ROUTE_COLORS[route.mode];
        if (route.mode === 'road') {
          ctx.lineWidth = 4.2;
          ctx.globalAlpha = 0.85;
        } else if (route.mode === 'ferry') {
          ctx.lineWidth = 3;
          ctx.setLineDash([10, 8]);
          ctx.globalAlpha = 0.85;
        } else if (route.mode === 'air') {
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 8]);
          ctx.globalAlpha = 0.58;
        } else {
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 6]);
          ctx.globalAlpha = 0.88;
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Plot each region's settlements / landmarks as small pins around the hub
      for (const region of ECHOES_REGIONS) {
        const node = WORLD_REGION_NODES[region.id];
        const unlocked = region.id === 'mji_mkuu' || echoes.unlockedRegionIds.includes(region.id);
        const lockedFrontier = Boolean(region.isFlashbackOnly && !unlocked);
        const isCurrent = echoes.activeRegionId === region.id;
        const isSelected = selectedRegionId === region.id;

        const span = Math.max(160, (region.bounds.maxX - region.bounds.minX) * 0.5);
        for (const loc of region.locations) {
          const lx = node.x + (loc.x / span) * (node.rx * 0.62);
          const ly = node.y + (loc.z / span) * (node.ry * 0.62);
          const discovered = echoes.discoveredLocations.includes(loc.id);
          ctx.fillStyle = lockedFrontier
            ? 'rgba(148,163,184,0.35)'
            : loc.enterable
            ? '#34d399'
            : discovered
            ? '#f3b444'
            : 'rgba(248,250,252,0.72)';
          ctx.beginPath();
          ctx.arc(lx, ly, loc.enterable ? 3.8 : 2.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Region centerpiece badge
        ctx.save();
        ctx.beginPath();
        ctx.arc(node.x, node.y, isSelected ? 12 : 9, 0, Math.PI * 2);
        ctx.fillStyle = lockedFrontier ? '#1e1b24' : node.biomeStroke;
        ctx.fill();
        ctx.strokeStyle = isSelected ? '#ffffff' : '#0d1117';
        ctx.lineWidth = isSelected ? 3 : 2;
        ctx.stroke();

        // Player live location pulse ring on active region
        if (isCurrent) {
          ctx.beginPath();
          ctx.arc(node.x, node.y, 19, 0, Math.PI * 2);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          ctx.fillStyle = '#0d1117';
          ctx.fillRect(node.x - 24, node.y - 38, 48, 15);
          ctx.fillStyle = '#f3b444';
          ctx.font = '800 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('YOU', node.x, node.y - 30.5);
        }

        // Region name pill
        const label = `${node.shortLabel.toUpperCase()}${lockedFrontier ? ' (LOCKED)' : ''}`;
        ctx.font = '700 12px sans-serif';
        const tw = ctx.measureText(label).width + 14;
        ctx.fillStyle = isSelected ? 'rgba(15, 23, 42, 0.96)' : 'rgba(11, 17, 26, 0.86)';
        ctx.fillRect(node.x - tw * 0.5, node.y + 15, tw, 19);
        ctx.strokeStyle = isSelected ? node.biomeStroke : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(node.x - tw * 0.5, node.y + 15, tw, 19);
        ctx.fillStyle = lockedFrontier ? '#d8b4fe' : '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, node.x, node.y + 24.5);
        ctx.restore();
      }

      // Compass rose
      ctx.save();
      ctx.translate(928, 72);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(243, 180, 68, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#f3b444';
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(6, 0);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('N', 0, -21);
      ctx.restore();

      ctx.restore();
    } else {
      // ===== DETAILED ACTIVE / SELECTED REGION MAP (1:1 REAL COORDINATES) =====
      const b = activeRegionDef.bounds;
      const spanX = b.maxX - b.minX;
      const spanZ = b.maxZ - b.minZ;
      const fit = Math.min((w - 28) / spanX, (h - 28) / spanZ);
      const effScale = fit * zoom;
      const cx = (b.minX + b.maxX) * 0.5;
      const cz = (b.minZ + b.maxZ) * 0.5;
      const wx = (x: number) => w * 0.5 + pan.x + (x - cx) * effScale;
      const wz = (z: number) => h * 0.5 + pan.y + (z - cz) * effScale;

      if (selectedRegionId === 'mji_mkuu') {
        // Real 10-district Mji Mkuu footprint
        ctx.fillStyle = '#18251c';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#0e7490';
        ctx.fillRect(wx(-480), wz(236), 960 * effScale, 260 * effScale);
        ctx.fillStyle = '#c9b382';
        ctx.fillRect(wx(-148), wz(222), 388 * effScale, 16 * effScale);
        ctx.fillStyle = '#1f2630';
        ctx.fillRect(wx(-132), wz(-132), 264 * effScale, 264 * effScale);
        ctx.fillRect(wx(-282), wz(-120), 150 * effScale, 240 * effScale);
        ctx.fillRect(wx(132), wz(-120), 150 * effScale, 240 * effScale);
        ctx.fillRect(wx(-472), wz(-124), 188 * effScale, 248 * effScale);
        ctx.fillRect(wx(-472), wz(124), 334 * effScale, 266 * effScale);
        ctx.fillRect(wx(282), wz(-130), 192 * effScale, 264 * effScale);
        ctx.fillStyle = '#1d3225';
        ctx.fillRect(wx(-130), wz(-472), 410 * effScale, 188 * effScale);
        ctx.fillRect(wx(-120), wz(-282), 240 * effScale, 150 * effScale);
        ctx.fillStyle = '#39424f';
        ctx.fillRect(wx(-ROAD_WIDTH * 0.5), wz(-468), ROAD_WIDTH * effScale, 672 * effScale);
        ctx.fillRect(wx(-472), wz(-ROAD_WIDTH * 0.5), 944 * effScale, ROAD_WIDTH * effScale);
        for (const c of ROAD_COORDS) {
          ctx.fillRect(wx(c - ROAD_WIDTH * 0.5), wz(-135), ROAD_WIDTH * effScale, 270 * effScale);
          ctx.fillRect(wx(-135), wz(c - ROAD_WIDTH * 0.5), 270 * effScale, ROAD_WIDTH * effScale);
        }
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = Math.max(1.5, 2.2 * zoom);
        ctx.beginPath();
        for (let i = 0; i < RAIL_SAMPLES.length; i += 6) {
          const s = RAIL_SAMPLES[i];
          if (i === 0) ctx.moveTo(wx(s.x), wz(s.z));
          else ctx.lineTo(wx(s.x), wz(s.z));
        }
        ctx.closePath();
        ctx.stroke();
        for (const ap of AIRPORTS) {
          ctx.fillStyle = '#131820';
          ctx.fillRect(
            wx(ap.runwayCenter.x - ap.runwayLength * 0.5),
            wz(ap.runwayCenter.z - ap.runwayWidth * 0.5),
            ap.runwayLength * effScale,
            ap.runwayWidth * effScale
          );
        }
      } else {
        const geo = LOCAL_REGION_GEOGRAPHY[selectedRegionId];
        ctx.fillStyle = geo.bgColor;
        ctx.fillRect(0, 0, w, h);

        // Playable region bounds frame
        ctx.fillStyle = geo.landColor;
        if (geo.landRect) {
          ctx.fillRect(
            wx(geo.landRect.x - geo.landRect.w * 0.5),
            wz(geo.landRect.z - geo.landRect.d * 0.5),
            geo.landRect.w * effScale,
            geo.landRect.d * effScale
          );
        } else {
          ctx.fillRect(wx(b.minX), wz(b.minZ), spanX * effScale, spanZ * effScale);
        }

        // Contours (Mount Nyota elevation bands)
        if (geo.contours) {
          for (const ct of geo.contours) {
            ctx.fillStyle = ct.color;
            ctx.beginPath();
            ctx.ellipse(wx(ct.x), wz(ct.z), ct.rx * effScale, ct.rz * effScale, 0, 0, Math.PI * 2);
            ctx.fill();
            if (ct.stroke) {
              ctx.strokeStyle = ct.stroke;
              ctx.lineWidth = 1.2;
              ctx.stroke();
            }
          }
        }

        // Forests & farmed terraces
        for (const f of geo.forests) {
          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.ellipse(wx(f.x), wz(f.z), f.rx * effScale, f.rz * effScale, 0, 0, Math.PI * 2);
          ctx.fill();
          if (f.label) {
            ctx.fillStyle = 'rgba(241,245,249,0.68)';
            ctx.font = '600 9px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(f.label, wx(f.x), wz(f.z) + 3);
          }
        }

        // Water bodies / lakes / islands / ocean
        for (const wa of geo.waters) {
          ctx.fillStyle = wa.color;
          ctx.beginPath();
          ctx.ellipse(wx(wa.x), wz(wa.z), wa.rx * effScale, wa.rz * effScale, 0, 0, Math.PI * 2);
          ctx.fill();
          if (wa.stroke) {
            ctx.strokeStyle = wa.stroke;
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
          if (wa.label) {
            ctx.fillStyle = 'rgba(240,249,255,0.88)';
            ctx.font = '700 9px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(wa.label, wx(wa.x), wz(wa.z) + 3);
          }
        }

        // Escarpment cliffs
        for (const cl of geo.cliffs) {
          ctx.strokeStyle = cl.color;
          ctx.lineWidth = Math.max(4, cl.width * effScale);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(wx(cl.x1), wz(cl.z1));
          ctx.lineTo(wx(cl.x2), wz(cl.z2));
          ctx.stroke();
        }

        // Roads & tracks
        for (const rd of geo.roads) {
          ctx.strokeStyle = rd.color;
          ctx.lineWidth = Math.max(3, rd.width * effScale);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(wx(rd.x1), wz(rd.z1));
          ctx.lineTo(wx(rd.x2), wz(rd.z2));
          ctx.stroke();
          if (rd.dashedCenter) {
            ctx.strokeStyle = 'rgba(243, 180, 68, 0.55)';
            ctx.lineWidth = 1;
            ctx.setLineDash([5, 5]);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }

        // Built settlement / landmark pads
        for (const rc of geo.rects) {
          ctx.fillStyle = rc.color;
          ctx.fillRect(
            wx(rc.x - rc.w * 0.5),
            wz(rc.z - rc.d * 0.5),
            Math.max(4, rc.w * effScale),
            Math.max(4, rc.d * effScale)
          );
          if (rc.label) {
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.font = '600 8.5px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(rc.label, wx(rc.x), wz(rc.z - rc.d * 0.5) - 4);
          }
        }
      }

      // Uncollected Echo Collectibles in this region
      for (const item of ECHOES_COLLECTIBLES) {
        if (item.regionId !== selectedRegionId) continue;
        if (isCollectibleCollected(echoes, item)) continue;
        const ix = wx(item.x);
        const iz = wz(item.z);
        ctx.fillStyle = item.kind === 'echo_stone' ? '#38bdf8' : item.kind === 'glyph' ? '#f59e0b' : '#f472b6';
        ctx.beginPath();
        ctx.moveTo(ix, iz - 3.2);
        ctx.lineTo(ix + 3.2, iz);
        ctx.lineTo(ix, iz + 3.2);
        ctx.lineTo(ix - 3.2, iz);
        ctx.closePath();
        ctx.fill();
      }

      // Campfire
      if (activeRegionDef.campSpot) {
        const fx = wx(activeRegionDef.campSpot.x);
        const fz = wz(activeRegionDef.campSpot.z);
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(fx, fz, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Travel gates linking to neighboring regions
      for (const gate of activeRegionDef.travelGates) {
        const gx = wx(gate.x);
        const gz = wz(gate.z);
        ctx.fillStyle =
          gate.mode === 'echo_flashback' ? '#e879f9' : gate.mode === 'ferry' ? '#38bdf8' : '#f3b444';
        ctx.beginPath();
        ctx.moveTo(gx, gz - 7);
        ctx.lineTo(gx + 7, gz);
        ctx.lineTo(gx, gz + 7);
        ctx.lineTo(gx - 7, gz);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Landmarks & enterable interiors (clickable!)
      for (const loc of activeRegionDef.locations) {
        const lx = wx(loc.x);
        const lz = wz(loc.z);
        const discovered = echoes.discoveredLocations.includes(loc.id);
        ctx.fillStyle = loc.enterable ? '#34d399' : discovered ? '#f3b444' : '#ffffff';
        ctx.beginPath();
        ctx.arc(lx, lz, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.font = '700 9.5px sans-serif';
        const tw = ctx.measureText(loc.name).width + 8;
        ctx.fillStyle = 'rgba(13, 17, 23, 0.85)';
        ctx.fillRect(lx - tw * 0.5, lz + 9, tw, 13);
        ctx.fillStyle = loc.enterable ? '#a7f3d0' : '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(loc.name, lx, lz + 15.5);
      }

      // Live player heading marker (only when viewing the player's actual active region)
      if (echoes.activeRegionId === selectedRegionId) {
        const px = wx(playerX);
        const pz = wz(playerZ);
        ctx.save();
        ctx.translate(px, pz);
        ctx.rotate(Math.atan2(Math.sin(playerYaw), -Math.cos(playerYaw)));
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(5.8, 6);
        ctx.lineTo(0, 3);
        ctx.lineTo(-5.8, 6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      // Scale bar
      ctx.fillStyle = 'rgba(13, 17, 23, 0.78)';
      ctx.fillRect(10, h - 26, 98, 18);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 9.5px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.round(60 / effScale)}m`, 16, h - 17);
      ctx.strokeStyle = '#f3b444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(48, h - 17);
      ctx.lineTo(100, h - 17);
      ctx.stroke();
    }

    ctx.restore();
  }, [echoes, playerX, playerZ, playerYaw, viewMode, selectedRegionId, activeRegionDef, zoom, pan]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
    setPan({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved) return;

    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const rect = canvas.getBoundingClientRect();
    const w = container.clientWidth;
    const h = container.clientHeight;
    const mx = ((e.clientX - rect.left) / rect.width) * w;
    const my = ((e.clientY - rect.top) / rect.height) * h;

    if (viewMode === 'world') {
      const fit = Math.min(w / WORLD_MAP_WIDTH, h / WORLD_MAP_HEIGHT);
      const effScale = fit * zoom;
      const ox = w * 0.5 + pan.x - WORLD_MAP_WIDTH * 0.5 * effScale;
      const oy = h * 0.5 + pan.y - WORLD_MAP_HEIGHT * 0.5 * effScale;
      const mapX = (mx - ox) / effScale;
      const mapY = (my - oy) / effScale;

      let best: RegionId | null = null;
      let bestDist = 110;
      for (const region of ECHOES_REGIONS) {
        const node = WORLD_REGION_NODES[region.id];
        const d = Math.hypot(mapX - node.x, mapY - node.y);
        if (d < Math.max(node.rx * 0.85, bestDist) && d < bestDist) {
          bestDist = d;
          best = region.id;
        }
      }
      if (best) onSelectRegion(best);
    } else if (onSelectLocation) {
      const b = activeRegionDef.bounds;
      const spanX = b.maxX - b.minX;
      const spanZ = b.maxZ - b.minZ;
      const fit = Math.min((w - 28) / spanX, (h - 28) / spanZ);
      const effScale = fit * zoom;
      const cx = (b.minX + b.maxX) * 0.5;
      const cz = (b.minZ + b.maxZ) * 0.5;
      const worldX = cx + (mx - w * 0.5 - pan.x) / effScale;
      const worldZ = cz + (my - h * 0.5 - pan.y) / effScale;

      let bestLoc: RegionLocationDef | null = null;
      let bestDist = 28 / zoom;
      for (const loc of activeRegionDef.locations) {
        const d = Math.hypot(loc.x - worldX, loc.z - worldZ);
        if (d < bestDist) {
          bestDist = d;
          bestLoc = loc;
        }
      }
      if (bestLoc) onSelectLocation(selectedRegionId, bestLoc);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 1.15 : 0.87;
    setZoom((z) => Math.max(0.75, Math.min(4.2, z * delta)));
  };

  return (
    <div ref={containerRef} className={`relative w-full ${heightClass} overflow-hidden rounded-xl border border-amber-400/25 bg-[#072a38] select-none`}>
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          dragRef.current.active = false;
        }}
        onWheel={handleWheel}
        aria-label={
          viewMode === 'world'
            ? 'Expanded World Map of all 8 regions of Echoes of Mji Mkuu'
            : `Detailed regional map of ${activeRegionDef.name}`
        }
        className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
      />

      {/* Top-Left View Toggle */}
      {onChangeViewMode && (
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1 rounded-lg border border-white/15 bg-[#0d1117]/88 p-1 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => onChangeViewMode('world')}
            className={`rounded px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
              viewMode === 'world' ? 'bg-[#f3b444] text-[#0d1117]' : 'text-white/75 hover:text-white'
            }`}
          >
            Country (8 Regions)
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('region')}
            className={`rounded px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
              viewMode === 'region' ? 'bg-[#f3b444] text-[#0d1117]' : 'text-white/75 hover:text-white'
            }`}
          >
            {activeRegionDef.name} Map
          </button>
        </div>
      )}

      {/* Top-Right Zoom / Pan / Locate controls */}
      <div className="absolute top-2.5 right-2.5 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(4.2, z * 1.25))}
          aria-label="Zoom in"
          className="flex h-7 w-7 items-center justify-center rounded border border-white/15 bg-[#0d1117]/88 text-white hover:bg-white/20 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.75, z / 1.25))}
          aria-label="Zoom out"
          className="flex h-7 w-7 items-center justify-center rounded border border-white/15 bg-[#0d1117]/88 text-white hover:bg-white/20 cursor-pointer"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            onSelectRegion(echoes.activeRegionId);
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          aria-label="Center on player"
          title="Center on player region"
          className="flex h-7 w-7 items-center justify-center rounded border border-white/15 bg-[#0d1117]/88 text-[#f3b444] hover:bg-white/20 cursor-pointer"
        >
          <LocateFixed className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          aria-label="Reset map view"
          className="flex h-7 w-7 items-center justify-center rounded border border-white/15 bg-[#0d1117]/88 text-white/80 hover:bg-white/20 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Bottom Legend */}
      <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-md bg-[#0d1117]/80 px-2.5 py-1 text-[10px] text-white/75">
        {viewMode === 'world' ? (
          <>
            <span className="flex items-center gap-1"><span className="h-1.5 w-3 rounded bg-[#e5c168]" />Road</span>
            <span className="flex items-center gap-1"><span className="h-0.5 w-3 border-t-2 border-dashed border-[#38bdf8]" />Ferry</span>
            <span className="flex items-center gap-1"><span className="h-0.5 w-3 border-t-2 border-dotted border-white/80" />Air</span>
            <span className="flex items-center gap-1"><span className="h-0.5 w-3 border-t-2 border-dashed border-[#e879f9]" />Echo Flashback</span>
            <span className="text-white/50">Drag to pan · Scroll to zoom · Click region</span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#34d399]" />Enterable</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#f3b444]" />Landmark</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rotate-45 bg-[#38bdf8]" />Echo</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#fb923c]" />Camp</span>
            <span className="text-white/50">Click pin to travel</span>
          </>
        )}
      </div>
    </div>
  );
};
