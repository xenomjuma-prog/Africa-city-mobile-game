import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Car,
  Check,
  Clock,
  CloudRain,
  Coffee,
  Compass,
  Film,
  Flag,
  Home,
  Lock,
  LogOut,
  MapPin,
  Navigation,
  Plane,
  Play,
  RotateCcw,
  Save,
  Settings,
  Ship,
  Shirt,
  ShoppingBag,
  Sparkles,
  Sun,
  TrainFront,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  FOOD_CATALOG,
  OUTFIT_CATALOG,
  VEHICLE_SHOP_CATALOG,
  getOutfitById,
} from '../../game/economy/EconomyCatalog';
import { getHousingById } from '../../game/economy/HousingCatalog';
import {
  ANR_PROFILES,
  getAnrSettingsForProfile,
} from '../../game/engine/AnrController';
import {
  getEffectiveTimeLimit,
  getObjectiveDisplayLabel,
} from '../../game/missions/MissionSystem';
import { NPC_CATALOG } from '../../game/npc/NpcCatalog';
import {
  ACTIVE_CAMPAIGN_TITLE,
  ACTIVE_DECISION_IDS,
  ACTIVE_ENDING_IDS,
  DECISIONS,
  ECHOES_CANON_ELEMENTS,
  ENDINGS,
  STORY_CHAPTERS,
  getRelationshipTier,
} from '../../game/story/StoryCatalog';
import { ECHOES_REGIONS, getRegionById } from '../../game/story/EchoesBibleData';
import { WORLD_REGION_NODES } from '../../game/world/regions/RegionalGeography';
import {
  ExpandedWorldMapCanvas,
  type ExpandedMapViewMode,
} from '../Echoes/ExpandedWorldMapCanvas';
import type {
  DecisionId,
  DistrictId,
  EndingId,
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  LandmarkInfo,
  LanguagePreference,
  MissionDef,
  RegionId,
  VehicleType,
} from '../../game/types';
import {
  AIRPORTS,
  HELIPADS,
  RAIL_SAMPLES,
  RAIL_STATIONS,
} from '../../game/transport/TransportCatalog';
import {
  DISTRICTS,
  HIDDEN_LOCATIONS,
  INTERIOR_DOORS,
  LANDMARKS,
  ROAD_COORDS,
  ROAD_WIDTH,
} from '../../game/world/CityData';
import { PWAInstallButton } from './PWAInstallButton';
import { AfiVoiceDiagnosticsCard } from '../Diagnostics/AfiVoiceDiagnosticsCard';

export type PauseTab = 'overview' | 'story' | 'missions' | 'shop' | 'map' | 'settings';
export type ShopSubTab = 'wardrobe' | 'vehicles' | 'restaurant';
type MissionFilter = 'all' | 'story' | 'side' | 'done';

const DECISION_ORDER: readonly DecisionId[] = ACTIVE_DECISION_IDS;

const ENDING_ORDER: readonly EndingId[] = ACTIVE_ENDING_IDS;

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

interface FullCityMapCanvasProps {
  hud: HudSnapshot;
  buildings: Array<{ x: number; z: number; w: number; d: number; color: string }>;
  selectedLandmark: LandmarkInfo | null;
  onSelectLandmark: (lm: LandmarkInfo) => void;
}

const FullCityMapCanvas: React.FC<FullCityMapCanvasProps> = ({
  hud,
  buildings,
  selectedLandmark,
  onSelectLandmark,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mapMinX = -492;
  const mapMaxX = 492;
  const mapMinZ = -492;
  const mapMaxZ = 492;
  const mapSpanX = mapMaxX - mapMinX;
  const mapSpanZ = mapMaxZ - mapMinZ;
  const clickableLandmarks = useMemo(
    () => LANDMARKS.filter((l) => l.id !== 'meeting_point'),
    []
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const size = 380;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = size / mapSpanX;
    const offsetY = (size - mapSpanZ * scale) * 0.5;
    const wx = (x: number) => (x - mapMinX) * scale;
    const wz = (z: number) => offsetY + (z - mapMinZ) * scale;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Savanna hills outer background
    ctx.fillStyle = '#18271d';
    ctx.fillRect(0, 0, size, size);

    // Playable perimeter subtle frame (±490m)
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(wx(-490), wz(-490), 980 * scale, 980 * scale);

    // Pwani Indian Ocean (scoped to Pwani Bay x in [-160, 492], z > 236) & golden beach
    ctx.fillStyle = '#0e7490';
    ctx.fillRect(wx(-160), wz(236), size - wx(-160), size - wz(236));
    ctx.fillStyle = '#0a5166';
    ctx.fillRect(wx(-160), wz(266), size - wx(-160), size - wz(266));
    ctx.fillStyle = '#c9b382';
    ctx.fillRect(wx(-148), wz(222), 388 * scale, 18 * scale);

    // Connected district ground pads (Original 6 + Nairobi Expansion 4)
    ctx.fillStyle = '#1f2732';
    ctx.fillRect(wx(-132), wz(-132), 264 * scale, 264 * scale); // CBD & Kilimani
    ctx.fillStyle = '#20283a';
    ctx.fillRect(wx(-282), wz(-120), 150 * scale, 240 * scale); // Westgate Commercial
    ctx.fillStyle = '#2a2624';
    ctx.fillRect(wx(132), wz(-120), 150 * scale, 240 * scale); // Enterprise Industrial
    ctx.fillStyle = '#1d3124';
    ctx.fillRect(wx(-120), wz(-282), 240 * scale, 150 * scale); // Karen-Ridge Suburbs
    ctx.fillStyle = '#212d30';
    ctx.fillRect(wx(-120), wz(132), 240 * scale, 92 * scale); // Pwani Coastal Strip

    // Westlands Hub, Upper Hill + Uhuru Park, Eastlands, University North
    ctx.fillStyle = '#212b3a';
    ctx.fillRect(wx(-472), wz(-124), 188 * scale, 248 * scale);
    ctx.fillStyle = '#232834';
    ctx.fillRect(wx(-472), wz(124), 334 * scale, 266 * scale);
    ctx.fillStyle = '#1c3b28';
    ctx.fillRect(wx(-252), wz(156), 92 * scale, 64 * scale);
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.ellipse(wx(-208), wz(186), 24 * scale, 15 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c2524';
    ctx.fillRect(wx(282), wz(-130), 192 * scale, 264 * scale);
    ctx.fillStyle = '#1d3225';
    ctx.fillRect(wx(-130), wz(-472), 410 * scale, 188 * scale);

    // MKIA International Airport (NW) & Pwani Regional Airstrip (SE) aprons + runways
    ctx.fillStyle = '#26303c';
    ctx.fillRect(wx(-406), wz(-276), 274 * scale, 134 * scale);
    ctx.fillRect(wx(138), wz(148), 178 * scale, 56 * scale);
    for (const ap of AIRPORTS) {
      ctx.fillStyle = '#11161d';
      ctx.fillRect(
        wx(ap.runwayCenter.x - ap.runwayLength * 0.5),
        wz(ap.runwayCenter.z - ap.runwayWidth * 0.5),
        ap.runwayLength * scale,
        ap.runwayWidth * scale
      );
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.78)';
      ctx.lineWidth = 0.85;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(wx(ap.runwayCenter.x - ap.runwayLength * 0.45), wz(ap.runwayCenter.z));
      ctx.lineTo(wx(ap.runwayCenter.x + ap.runwayLength * 0.45), wz(ap.runwayCenter.z));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Airport connector roads
    ctx.fillStyle = '#3b4554';
    ctx.fillRect(wx(-194), wz(-168), 12 * scale, 56 * scale);
    ctx.fillRect(wx(-170), wz(-194), 58 * scale, 12 * scale);
    ctx.fillRect(wx(118), wz(159), 62 * scale, 10 * scale);

    // Old Dhow Pier (walkable)
    ctx.fillStyle = '#8b623b';
    ctx.fillRect(wx(31.2), wz(222), Math.max(4, 9.6 * scale), 36 * scale);

    // Arterial highways (Full ±470m corridors)
    ctx.fillStyle = '#3b4554';
    ctx.fillRect(wx(-ROAD_WIDTH * 0.5), wz(-468), ROAD_WIDTH * scale, 672 * scale);
    ctx.fillRect(wx(-472), wz(-ROAD_WIDTH * 0.5), 944 * scale, ROAD_WIDTH * scale);

    // Outer cross-avenues
    const outerW = 10;
    ctx.fillRect(wx(-188 - outerW * 0.5), wz(-116), outerW * scale, 232 * scale);
    ctx.fillRect(wx(188 - outerW * 0.5), wz(-116), outerW * scale, 232 * scale);
    ctx.fillRect(wx(-116), wz(-188 - outerW * 0.5), 232 * scale, outerW * scale);
    ctx.fillRect(wx(-116), wz(188 - outerW * 0.5), 232 * scale, outerW * scale);

    // Westlands & Upper Hill avenues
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

    // Westlands Acacia Roundabout circle
    ctx.strokeStyle = '#3b4554';
    ctx.lineWidth = Math.max(3, 10 * scale);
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

    // Central CBD road grid
    ctx.fillStyle = '#3b4554';
    for (const c of ROAD_COORDS) {
      ctx.fillRect(wx(c - ROAD_WIDTH * 0.5), wz(-135), ROAD_WIDTH * scale, 270 * scale);
      ctx.fillRect(wx(-135), wz(c - ROAD_WIDTH * 0.5), 270 * scale, ROAD_WIDTH * scale);
    }

    // Inner ring road
    ctx.strokeStyle = '#3b4554';
    ctx.lineWidth = Math.max(2.5, 8 * scale);
    ctx.strokeRect(wx(-128), wz(-128), 256 * scale, 256 * scale);

    // Highway centerlines
    ctx.strokeStyle = 'rgba(229, 154, 36, 0.38)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(wx(0), wz(-468));
    ctx.lineTo(wx(0), wz(204));
    ctx.moveTo(wx(-472), wz(0));
    ctx.lineTo(wx(472), wz(0));
    ctx.stroke();

    // Elevated Nairobi Expressway Viaducts (Westlands <-> Upper Hill & Eastlands Flyover)
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(wx(-438), wz(104));
    ctx.lineTo(wx(-292), wz(104));
    ctx.lineTo(wx(-292), wz(354));
    ctx.moveTo(wx(292), wz(-148));
    ctx.lineTo(wx(292), wz(136));
    ctx.stroke();

    // Metro-Rail closed loop (elevated viaduct + airport grade spur)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 1.9;
    ctx.setLineDash([4, 2]);
    ctx.beginPath();
    for (let i = 0; i < RAIL_SAMPLES.length; i += 4) {
      const s = RAIL_SAMPLES[i];
      if (i === 0) ctx.moveTo(wx(s.x), wz(s.z));
      else ctx.lineTo(wx(s.x), wz(s.z));
    }
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);

    // Building footprints
    ctx.fillStyle = 'rgba(203, 213, 225, 0.22)';
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const rx = wx(b.x - b.w * 0.5);
      const rz = wz(b.z - b.d * 0.5);
      ctx.fillRect(rx, rz, Math.max(1.5, b.w * scale), Math.max(1.5, b.d * scale));
    }

    // District labels (quiet uppercase telemetry typography across all 10 districts)
    ctx.font = '700 7.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const d of DISTRICTS) {
      const lx = wx(d.center.x);
      const lz = wz(
        d.id === 'coastal'
          ? 176
          : d.id === 'residential'
          ? 104
          : d.id === 'eastlands' || d.id === 'westlands'
          ? d.center.z - 34
          : d.id === 'commercial'
          ? -32
          : d.center.z - 22
      );
      ctx.fillStyle = 'rgba(13, 17, 23, 0.72)';
      const shortName =
        d.id === 'cbd'
          ? 'CBD'
          : d.id === 'residential'
          ? 'KILIMANI'
          : d.id === 'commercial'
          ? 'WESTGATE'
          : d.id === 'industrial'
          ? 'ENTERPRISE'
          : d.id === 'suburban'
          ? 'KAREN-RIDGE'
          : d.id === 'coastal'
          ? 'PWANI'
          : d.id === 'westlands'
          ? 'WESTLANDS'
          : d.id === 'upper_hill'
          ? 'UPPER HILL'
          : d.id === 'eastlands'
          ? 'EASTLANDS'
          : 'UNI / MUSEUM';
      const tw = ctx.measureText(shortName).width + 6;
      ctx.fillRect(lx - tw * 0.5, lz - 5.5, tw, 11);
      ctx.fillStyle = 'rgba(244, 241, 234, 0.86)';
      ctx.fillText(shortName, lx, lz);
    }

    // Airport IATA labels
    ctx.font = '700 7px "JetBrains Mono", monospace';
    for (const ap of AIRPORTS) {
      const ax = wx(ap.runwayCenter.x);
      const az = wz(ap.runwayCenter.z - ap.runwayWidth * 0.5 - 12);
      const tag = `${ap.iata} · RWY ${ap.designator}`;
      const tw = ctx.measureText(tag).width + 6;
      ctx.fillStyle = 'rgba(13, 17, 23, 0.78)';
      ctx.fillRect(ax - tw * 0.5, az - 5, tw, 10);
      ctx.fillStyle = '#bae6fd';
      ctx.fillText(tag, ax, az);
    }

    // Ocean label
    ctx.fillStyle = 'rgba(186, 230, 253, 0.68)';
    ctx.font = '600 7.5px "JetBrains Mono", monospace';
    ctx.fillText('INDIAN OCEAN', wx(48), wz(282));

    // Interior doorways (8 enterable buildings — crisp colored doorway icon)
    for (const door of INTERIOR_DOORS) {
      const dx = wx(door.entryPos.x);
      const dz = wz(door.entryPos.z);
      ctx.fillStyle = door.accentColor || '#38bdf8';
      ctx.fillRect(dx - 3.4, dz - 3.4, 6.8, 6.8);
      ctx.strokeStyle = '#0d1117';
      ctx.lineWidth = 1;
      ctx.strokeRect(dx - 3.4, dz - 3.4, 6.8, 6.8);
      ctx.fillStyle = '#0d1117';
      ctx.fillRect(dx - 1.2, dz - 0.6, 2.4, 3.6);
    }

    // Hidden locations (teal diamond if found, faint dashed-feel outline if undiscovered)
    for (const sec of HIDDEN_LOCATIONS) {
      const sx = wx(sec.x);
      const sz = wz(sec.z);
      const found = hud.story.discoveredSecrets.includes(sec.id);
      ctx.beginPath();
      ctx.moveTo(sx, sz - 4.2);
      ctx.lineTo(sx + 4.2, sz);
      ctx.lineTo(sx, sz + 4.2);
      ctx.lineTo(sx - 4.2, sz);
      ctx.closePath();
      if (found) {
        ctx.fillStyle = '#2dd4bf';
        ctx.fill();
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.52)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }

    // Clickable landmarks
    for (const lm of clickableLandmarks) {
      const lx = wx(lm.x);
      const lz = wz(lm.z);
      const isSelected = selectedLandmark?.id === lm.id;
      ctx.beginPath();
      ctx.arc(lx, lz, isSelected ? 5.2 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = lm.color;
      ctx.fill();
      ctx.strokeStyle = isSelected ? '#ffffff' : '#0d1117';
      ctx.lineWidth = isSelected ? 1.8 : 1;
      ctx.stroke();
    }

    // Named NPC dots (small warm rings)
    for (const npc of NPC_CATALOG) {
      const nx = wx(npc.homePos.x);
      const nz = wz(npc.homePos.z);
      ctx.fillStyle = npc.accentColor;
      ctx.beginPath();
      ctx.arc(nx, nz, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Metro-Rail Stations (M1–M6)
    ctx.font = '700 6.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const stn of RAIL_STATIONS) {
      const sx = wx(stn.x);
      const sz = wz(stn.z);
      ctx.fillStyle = stn.isCentral ? '#f3b444' : '#38bdf8';
      ctx.fillRect(sx - 4, sz - 4, 8, 8);
      ctx.strokeStyle = '#0d1117';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx - 4, sz - 4, 8, 8);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillText(stn.code, sx, sz - 7.5);
    }

    // Marked Helipads (H1–H4)
    for (const pad of HELIPADS) {
      const hx = wx(pad.x);
      const hz = wz(pad.z);
      ctx.fillStyle = '#0d1117';
      ctx.beginPath();
      ctx.arc(hx, hz, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pad.accentColor || '#e59a24';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 6px sans-serif';
      ctx.fillText('H', hx, hz + 0.3);
    }

    // Live trains, matatu stages, matatus & aircraft from minimap entities
    for (let i = 0; i < hud.minimapEntities.length; i++) {
      const e = hud.minimapEntities[i];
      if (e.kind === 'matatu_stage') {
        const sx = wx(e.x);
        const sz = wz(e.z);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(sx - 2.3, sz - 2.3, 4.6, 4.6);
      } else if (e.kind === 'matatu') {
        const mx = wx(e.x);
        const mz = wz(e.z);
        ctx.fillStyle = e.color || '#38bdf8';
        ctx.fillRect(mx - 2.8, mz - 2.2, 5.6, 4.4);
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(mx - 2.8, mz - 2.2, 5.6, 4.4);
      } else if (e.kind === 'train') {
        const tx = wx(e.x);
        const tz = wz(e.z);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(tx - 4.2, tz - 2.6, 8.4, 5.2);
        ctx.strokeStyle = '#0d1117';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx - 4.2, tz - 2.6, 8.4, 5.2);
      } else if (e.kind === 'aircraft') {
        const ax = wx(e.x);
        const az = wz(e.z);
        ctx.fillStyle = e.color || '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(ax, az - 4);
        ctx.lineTo(ax + 3.4, az + 3);
        ctx.lineTo(ax - 3.4, az + 3);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Active mission objective waypoint ring
    if (hud.activeObjective) {
      const ox = wx(hud.activeObjective.targetPos.x);
      const oz = wz(hud.activeObjective.targetPos.z);
      ctx.strokeStyle = '#f3b444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oz, 8.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f3b444';
      ctx.beginPath();
      ctx.moveTo(ox, oz - 4);
      ctx.lineTo(ox + 4, oz);
      ctx.lineTo(ox, oz + 4);
      ctx.lineTo(ox - 4, oz);
      ctx.closePath();
      ctx.fill();
    }

    // Player heading arrow
    const px = wx(hud.playerX);
    const pz = wz(hud.playerZ);
    ctx.save();
    ctx.translate(px, pz);
    const headingAngle = Math.atan2(Math.sin(hud.playerYaw), -Math.cos(hud.playerYaw));
    ctx.rotate(headingAngle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.6, 5);
    ctx.lineTo(0, 2.6);
    ctx.lineTo(-4.6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0d1117';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    // Compass N / S / E / W indicators
    ctx.fillStyle = 'rgba(13, 17, 23, 0.85)';
    ctx.fillRect(size * 0.5 - 9, 4, 18, 13);
    ctx.fillStyle = '#f3b444';
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', size * 0.5, 10.5);

    ctx.restore();
  }, [hud, buildings, selectedLandmark, clickableLandmarks]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const size = 380;
    const scale = size / mapSpanX;
    const offsetY = (size - mapSpanZ * scale) * 0.5;
    const px = ((e.clientX - rect.left) / rect.width) * size;
    const pz = ((e.clientY - rect.top) / rect.height) * size;
    const worldX = mapMinX + px / scale;
    const worldZ = mapMinZ + (pz - offsetY) / scale;

    let best: LandmarkInfo | null = null;
    let bestDist = 38;
    for (const lm of clickableLandmarks) {
      const d = Math.hypot(lm.x - worldX, lm.z - worldZ);
      if (d < bestDist) {
        bestDist = d;
        best = lm;
      }
    }
    if (best) onSelectLandmark(best);
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleCanvasClick}
      aria-label="Interactive full city map of Mji Mkuu"
      className="w-full max-w-[380px] aspect-square rounded-lg border border-white/15 bg-[#121922] cursor-crosshair block mx-auto"
    />
  );
};

interface PauseMenuProps {
  initialTab: PauseTab;
  initialShopTab?: ShopSubTab;
  fromMainMenu?: boolean;
  hud: HudSnapshot;
  buildings: Array<{ x: number; z: number; w: number; d: number; color: string }>;
  settings: GameSettings;
  missions: MissionDef[];
  isMissionUnlocked: (mission: MissionDef) => boolean;
  lastSavedText: string | null;
  onClose: () => void;
  onSave: () => Promise<void>;
  onResetSave: () => Promise<void>;
  onReturnToTitle: () => void;
  onUpdateSettings: (next: GameSettings) => void;
  onSetTime: (hours: number) => void;
  onSelectMission: (missionId: string) => void;
  onReplayIntro: () => void;
  onReplayFinale: () => void;
  onOpenHousing?: () => void;
  onReplayMalikScene?: () => void;
  onBuyOutfit: (outfitId: string) => { ok: boolean; message: string };
  onBuyVehicle: (type: VehicleType) => { ok: boolean; message: string };
  onBuyFood: (foodId: string) => { ok: boolean; message: string };
  onFastTravel: (x: number, z: number, label: string) => void;
  onTravelRegion?: (
    regionId: RegionId,
    mode: 'road' | 'ferry' | 'air' | 'echo_flashback' | 'fast_travel',
    spawnOverride?: { x: number; z: number }
  ) => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  initialTab,
  initialShopTab = 'wardrobe',
  fromMainMenu = false,
  hud,
  buildings,
  settings,
  missions,
  isMissionUnlocked,
  lastSavedText,
  onClose,
  onSave,
  onResetSave,
  onReturnToTitle,
  onUpdateSettings,
  onSetTime,
  onSelectMission,
  onReplayIntro,
  onReplayFinale,
  onOpenHousing,
  onReplayMalikScene,
  onBuyOutfit,
  onBuyVehicle,
  onBuyFood,
  onFastTravel,
  onTravelRegion,
}) => {
  const [tab, setTab] = useState<PauseTab>(initialTab);
  const [shopTab, setShopTab] = useState<ShopSubTab>(initialShopTab);
  const [missionFilter, setMissionFilter] = useState<MissionFilter>('all');
  const [districtFilter, setDistrictFilter] = useState<DistrictId | 'all'>('all');
  const [selectedLandmark, setSelectedLandmark] = useState<LandmarkInfo | null>(null);
  const [mapMode, setMapMode] = useState<'world' | 'city'>('world');
  const [selectedWorldRegion, setSelectedWorldRegion] = useState<RegionId>(
    hud.activeRegionId ?? 'mji_mkuu'
  );
  const [expandedViewMode, setExpandedViewMode] = useState<ExpandedMapViewMode>('world');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const showNotice = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback((cur) => (cur === msg ? null : cur)), 2800);
  };

  const tabs: Array<{ id: PauseTab; label: string; icon: React.ComponentType<{ className?: string }> }> =
    fromMainMenu
      ? [{ id: 'settings', label: 'Settings', icon: Settings }]
      : [
          { id: 'overview', label: 'Status', icon: Play },
          { id: 'story', label: 'Story', icon: BookOpen },
          { id: 'missions', label: 'Missions', icon: Flag },
          { id: 'shop', label: 'Shops', icon: ShoppingBag },
          { id: 'map', label: 'Map', icon: Compass },
          { id: 'settings', label: 'Settings', icon: Settings },
        ];

  const equippedOutfit = getOutfitById(hud.equippedOutfitId);
  const xpProgress = (hud.xp % 250) / 250;
  const decisionsMadeCount = DECISION_ORDER.filter((d) => Boolean(hud.story.decisions[d])).length;
  const canReplayFinale = false;
  const canReplayMalikScene = Boolean(hud.story.storyFlags?.malikCafeSceneCompleted);

  const currentChapterInfo =
    STORY_CHAPTERS.find((c) => c.chapter === hud.story.currentChapter) || STORY_CHAPTERS[0];

  const filteredMissions = useMemo(() => {
    return missions.filter((m) => {
      const done = hud.completedMissionIds.includes(m.id);
      if (missionFilter === 'story') return m.category === 'story';
      if (missionFilter === 'side') return m.category === 'side';
      if (missionFilter === 'done') return done;
      return true;
    });
  }, [missions, missionFilter, hud.completedMissionIds]);

  const missionTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of missions) map.set(m.id, `${m.code} · ${m.title}`);
    return map;
  }, [missions]);

  const landmarksByDistrict = useMemo(() => {
    const list = LANDMARKS.filter((l) => l.id !== 'meeting_point');
    return DISTRICTS.filter((d) => districtFilter === 'all' || d.id === districtFilter).map(
      (d) => ({
        district: d,
        landmarks: list.filter((l) => l.districtId === d.id),
      })
    );
  }, [districtFilter]);

  return (
    <div className="safe-inset-pad fixed inset-0 z-40 flex items-center justify-center bg-black/78 sm:p-6">
      <div className="flex h-full max-h-[680px] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#12171f] text-[#f4f1ea] shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 sm:px-6 py-3.5">
          <div className="flex items-baseline gap-3 min-w-0">
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#f9f6ef] whitespace-nowrap">
              AFRICA CITY
            </h2>
            <span className="hidden sm:inline text-xs text-white/50 truncate">
              Ch. {hud.story.currentChapter} · {hud.districtName} · {hud.timeFormatted}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!fromMainMenu && (
              <span className="font-mono-num text-sm font-semibold text-[#f3b444] whitespace-nowrap">
                KSh {hud.currency.toLocaleString()}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Menu"
              className="flex h-9 items-center gap-1.5 rounded-lg bg-[#e59a24] px-3.5 text-xs font-bold text-[#0d1117] hover:bg-[#f3b444] cursor-pointer whitespace-nowrap"
            >
              {fromMainMenu ? <X className="h-4 w-4" /> : <Play className="h-3.5 w-3.5 fill-current" />}
              <span>{fromMainMenu ? 'Back' : 'Resume'}</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        {tabs.length > 1 && (
          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-white/10 bg-[#0d1117]/70 px-4 sm:px-6 py-2">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#e59a24] text-[#0d1117]'
                      : 'text-white/70 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Inline action feedback bar */}
        {feedback && (
          <div className="bg-[#1b3a29] border-b border-[#2f7d4f] px-6 py-1.5 text-xs font-medium text-emerald-100">
            {feedback}
          </div>
        )}

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto custom-scroll p-4 sm:p-6">
          {/* ===== OVERVIEW / STATUS ===== */}
          {tab === 'overview' && (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <h3 className="font-display text-xl font-bold tracking-wide text-white">
                    Juma · Level {hud.level}
                  </h3>
                  <p className="text-xs text-white/60 mt-0.5">
                    Outfit: {equippedOutfit.name} · XP {hud.xp} · Ch. {hud.story.currentChapter}: {currentChapterInfo.title}
                  </p>
                  <p className="text-xs text-white/65 mt-0.5">
                    Home: {getHousingById(hud.housing?.rentedHomeId ?? null)?.name ?? 'No home rented yet'}
                  </p>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded bg-white/10">
                    <div
                      className="h-full bg-[#e59a24]"
                      style={{ width: `${Math.round(xpProgress * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 border-t border-white/10 pt-4 text-xs">
                  <div>
                    <div className="text-white/50">Wallet</div>
                    <div className="mt-0.5 font-mono-num text-base font-semibold text-[#f3b444]">
                      KSh {hud.currency.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-white/50">Health</div>
                    <div className="mt-0.5 font-mono-num text-base font-semibold text-emerald-400">
                      {hud.health}%
                    </div>
                  </div>
                  <div>
                    <div className="text-white/50">Stamina</div>
                    <div className="mt-0.5 font-mono-num text-base font-semibold text-sky-300">
                      {hud.stamina}%
                    </div>
                  </div>
                </div>

                {/* Campaign & World Progress Summary */}
                <div className="grid grid-cols-3 gap-3 border-t border-white/10 pt-4 text-xs">
                  <div>
                    <div className="text-white/50">Act</div>
                    <div className="mt-0.5 font-mono-num text-sm font-semibold text-white">
                      {hud.story.currentChapter}/5
                    </div>
                  </div>
                  <div>
                    <div className="text-white/50">Missions</div>
                    <div className="mt-0.5 font-mono-num text-sm font-semibold text-white">
                      {hud.completedMissionIds.length}/{missions.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-white/50">Districts</div>
                    <div className="mt-0.5 font-mono-num text-sm font-semibold text-white">
                      {hud.story.visitedDistrictIds.length}/{DISTRICTS.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-white/50">Secrets</div>
                    <div className="mt-0.5 font-mono-num text-sm font-semibold text-teal-300">
                      {hud.story.discoveredSecrets.length}/{HIDDEN_LOCATIONS.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-white/50">Decisions</div>
                    <div className="mt-0.5 font-mono-num text-sm font-semibold text-amber-300">
                      {decisionsMadeCount}/{DECISION_ORDER.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-white/50">Endings</div>
                    <div className="mt-0.5 font-mono-num text-sm font-semibold text-amber-300">
                      {hud.story.unlockedEndings.length}/6
                    </div>
                  </div>
                </div>

                <div className="border-t border-white/10 pt-4">
                  <div className="text-xs font-semibold text-white/70 mb-2">Quick Time of Day</div>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { label: 'Sunrise', h: 6.4 },
                      { label: 'Noon', h: 12.2 },
                      { label: 'Sunset', h: 18.0 },
                      { label: 'Night', h: 21.5 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          onSetTime(preset.h);
                          showNotice(`Time set to ${preset.label}`);
                        }}
                        className="rounded-lg border border-white/12 bg-white/5 py-2 text-xs font-medium hover:border-[#e59a24] cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t md:border-t-0 md:border-l border-white/10 pt-4 md:pt-0 md:pl-6">
                <h3 className="font-display text-xl font-bold tracking-wide text-white">
                  Game &amp; Local Save
                </h3>
                <p className="text-xs text-white/60">
                  Progress saves locally in IndexedDB (v2) for offline play, including story decisions, relationships, and interiors.
                  {lastSavedText ? ` Last saved: ${lastSavedText}.` : ''}
                </p>

                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      await onSave();
                      showNotice('Game progress saved locally to IndexedDB.');
                    }}
                    className="flex h-10 items-center justify-center gap-2 rounded-lg bg-[#2f7d4f] text-xs font-semibold text-white hover:bg-[#276841] cursor-pointer"
                  >
                    <Save className="h-4 w-4" />
                    <span>Save Game Now</span>
                  </button>

                  <PWAInstallButton variant="subtle" />

                  {onOpenHousing && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenHousing();
                      }}
                      className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[#e59a24]/45 bg-[#e59a24]/10 text-xs font-semibold text-[#f3b444] hover:border-[#e59a24] cursor-pointer"
                    >
                      <Home className="h-4 w-4" />
                      <span>Open Housing Board</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onReplayIntro}
                    className="flex h-10 items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-white/90 hover:border-[#e59a24] cursor-pointer"
                  >
                    <Film className="h-4 w-4 text-[#f3b444]" />
                    <span>Replay Introduction</span>
                  </button>

                  <button
                    type="button"
                    onClick={onReturnToTitle}
                    className="flex h-10 items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-white/90 hover:bg-white/10 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Save &amp; Return to Title</span>
                  </button>

                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="flex h-9 items-center justify-center gap-2 rounded-lg text-xs text-red-300/80 hover:bg-red-950/40 hover:text-red-200 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset Local Progress</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 rounded-lg border border-red-400/40 bg-red-950/50 p-2">
                      <span className="flex-1 text-xs text-red-200">Erase save &amp; restart?</span>
                      <button
                        type="button"
                        onClick={async () => {
                          setConfirmReset(false);
                          await onResetSave();
                          showNotice('Progress reset to start.');
                        }}
                        className="rounded bg-red-600 px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="rounded bg-white/10 px-2.5 py-1 text-xs text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>

                <div className="border-t border-white/10 pt-3 text-[11px] text-white/55 space-y-1">
                  <div className="font-semibold text-white/75">Controls Summary</div>
                  <p>Mobile: Left joystick to move · Drag screen to look · Right buttons for Run, Jump, Talk, Enter, Drive &amp; Driving pedals.</p>
                  <p>Keyboard: WASD / Arrows · Shift Run · Space Jump / Brake · E Talk / Enter / Shop · F Drive · H Horn · 1–3 Story Choice · P / Esc Pause.</p>
                </div>
              </div>
            </div>
          )}

          {/* ===== STORY JOURNAL ===== */}
          {tab === 'story' && (
            <div className="space-y-6">
              {/* Chapter header + Cinema replay buttons */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div className="max-w-xl">
                  <div className="text-[11px] uppercase tracking-[0.22em] text-[#f3b444] font-semibold">
                    {ACTIVE_CAMPAIGN_TITLE}
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white mt-0.5">
                    {currentChapterInfo.title}
                  </h3>
                  <p className="text-xs text-white/70 mt-1 leading-relaxed">
                    {currentChapterInfo.logline}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onReplayMalikScene && (
                    <button
                      type="button"
                      disabled={!canReplayMalikScene}
                      onClick={() => {
                        onClose();
                        onReplayMalikScene();
                      }}
                      title={
                        canReplayMalikScene
                          ? 'Replay Juma and Malik’s Central Station Café meeting'
                          : 'Meet Malik inside Central Station Café first to unlock replay'
                      }
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap ${
                        canReplayMalikScene
                          ? 'border-[#e59a24]/45 bg-[#e59a24]/10 text-[#f3b444] hover:border-[#e59a24] cursor-pointer'
                          : 'border-white/10 bg-white/5 text-white/35 cursor-not-allowed'
                      }`}
                    >
                      <Coffee className="h-3.5 w-3.5" />
                      <span>Replay Malik Café Scene</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onReplayIntro}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/6 px-3 text-xs font-semibold text-white hover:border-[#e59a24] cursor-pointer whitespace-nowrap"
                  >
                    <Film className="h-3.5 w-3.5 text-[#f3b444]" />
                    <span>Replay Prologue</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canReplayFinale}
                    onClick={onReplayFinale}
                    title="Complete Season 1 to unlock finale replay"
                    className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap ${
                      canReplayFinale
                        ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:border-amber-300 cursor-pointer'
                        : 'border-white/10 bg-white/4 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{canReplayFinale ? 'Replay Finale' : 'Unlock Finale in Act 5'}</span>
                  </button>
                </div>
              </div>

              {/* Canonical Story Foundation Elements */}
              <div>
                <h4 className="text-xs uppercase tracking-[0.18em] text-white/55 font-semibold mb-2.5">
                  Canonical Story Pillars · {ECHOES_CANON_ELEMENTS.length} Foundation Elements
                </h4>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {ECHOES_CANON_ELEMENTS.map((el) => (
                    <div
                      key={el.id}
                      className="rounded-lg border border-white/10 bg-white/[0.03] p-3"
                    >
                      <div className="font-display text-base font-bold text-[#f3b444] leading-tight">
                        {el.title}
                      </div>
                      <p className="text-[11px] text-white/70 mt-1 leading-snug">{el.summary}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-2.5 text-[11px] text-emerald-300/80">
                  Season 1: The Long Way Home — 5 Acts, 25 Episodes, 8 Regions, 6 Endings, and 280 collectibles are live in the Echoes Journal &amp; World Atlas.
                </p>
              </div>

              {/* Key Story Decisions */}
              <div>
                <h4 className="text-xs uppercase tracking-[0.18em] text-white/55 font-semibold mb-2.5">
                  Key Decisions · {hud.echoes ? Object.keys(hud.echoes.episodeChoices).length : decisionsMadeCount} Recorded
                </h4>
                {DECISION_ORDER.length === 0 ? (
                  <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-[11px] text-white/70">
                    Open the Echoes Journal from the HUD to review all 25 episode decisions, faction reputations, collected memories, and ending paths. Legacy campaigns remain archived safely.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {DECISION_ORDER.map((dId) => {
                      const def = DECISIONS[dId];
                      const chosenId = hud.story.decisions[dId];
                      const opt = def.options.find((o) => o.id === chosenId);
                      return (
                        <div
                          key={dId}
                          className="rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-semibold text-[#f3b444]">{def.title}</span>
                              <span className="text-white/30" aria-hidden="true">·</span>
                              <span className="text-white/50">Chapter {def.chapter}</span>
                            </div>
                            {opt ? (
                              <>
                                <div className="text-xs font-semibold text-white mt-0.5">
                                  {opt.outcomeTag}
                                </div>
                                <p className="text-[11px] text-white/70 mt-0.5 leading-snug">
                                  {opt.recapText}
                                </p>
                              </>
                            ) : (
                              <p className="text-[11px] text-white/45 mt-0.5">
                                Not yet decided — {def.stakes}
                              </p>
                            )}
                          </div>
                          <span
                            className="text-[11px] font-medium shrink-0"
                            style={{ color: opt ? opt.accentColor : 'rgba(255,255,255,0.35)' }}
                          >
                            {opt ? 'Recorded' : 'Pending'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 11 Character Relationships */}
              <div>
                <h4 className="text-xs uppercase tracking-[0.18em] text-white/55 font-semibold mb-2.5">
                  Character Relationships · {NPC_CATALOG.length} Characters
                </h4>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {NPC_CATALOG.map((npc) => {
                    const score = hud.story.relationships[npc.id] ?? 0;
                    const tier = getRelationshipTier(score);
                    const pct = Math.max(0, Math.min(100, ((score + 100) / 200) * 100));
                    return (
                      <div
                        key={npc.id}
                        className="rounded-lg border border-white/10 bg-white/[0.03] p-3"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span
                            className="font-display text-lg font-bold leading-none truncate"
                            style={{ color: npc.accentColor }}
                          >
                            {npc.name}
                          </span>
                          <span className="font-mono-num text-[11px] font-semibold shrink-0" style={{ color: tier.color }}>
                            {tier.label} ({score >= 0 ? `+${score}` : score})
                          </span>
                        </div>
                        <div className="text-[11px] text-white/55 mt-0.5 truncate">
                          {npc.roleTag} · {npc.locationLabel}
                        </div>
                        {/* Diverging -100..+100 standing meter */}
                        <div className="relative mt-2 h-1.5 w-full rounded bg-white/10 overflow-hidden">
                          <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/30" />
                          <div
                            className="absolute top-0 bottom-0"
                            style={{
                              backgroundColor: tier.color,
                              left: score >= 0 ? '50%' : `${pct}%`,
                              width: `${Math.abs(score) * 0.5}%`,
                            }}
                          />
                        </div>
                        <p className="mt-2 text-[11px] text-white/65 leading-snug line-clamp-2">
                          {npc.bio}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Campaign Endings */}
              <div>
                <h4 className="text-xs uppercase tracking-[0.18em] text-white/55 font-semibold mb-2.5">
                  Campaign Endings
                </h4>
                {ENDING_ORDER.length === 0 ? (
                  <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-[11px] text-white/60">
                    Endings for {ACTIVE_CAMPAIGN_TITLE} are awaiting the full supplied story bible. Legacy campaign endings are archived safely outside active play.
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-3">
                    {ENDING_ORDER.map((eId) => {
                      const def = ENDINGS[eId];
                      const unlocked = hud.story.unlockedEndings.includes(eId);
                      const isLatest = hud.story.completedEndingId === eId;
                      return (
                        <div
                          key={eId}
                          className={`rounded-lg border p-3.5 ${
                            unlocked
                              ? 'border-white/20 bg-white/[0.05]'
                              : 'border-white/8 bg-white/[0.02]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-semibold">
                            <span style={{ color: unlocked ? def.accentColor : 'rgba(255,255,255,0.4)' }}>
                              {def.roman}
                            </span>
                            <span className={unlocked ? 'text-emerald-400' : 'text-white/35'}>
                              {isLatest ? 'Active Ending' : unlocked ? 'Unlocked' : 'Locked'}
                            </span>
                          </div>
                          <div className="font-display text-lg font-bold text-white mt-1 flex items-center gap-1.5">
                            {unlocked ? (
                              <Award className="h-4 w-4 shrink-0" style={{ color: def.accentColor }} />
                            ) : (
                              <Lock className="h-3.5 w-3.5 text-white/35 shrink-0" />
                            )}
                            <span className="truncate">{unlocked ? def.title : 'Undiscovered Ending'}</span>
                          </div>
                          <p className="text-[11px] text-white/65 mt-1 leading-snug">
                            {unlocked ? def.cityImpact : 'Awaiting story completion.'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ===== MISSIONS ===== */}
          {tab === 'missions' && (
            <div className="space-y-4">
              {/* Filter strip */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 rounded-lg bg-black/40 p-1">
                  {(
                    [
                      ['all', `All (${missions.length})`],
                      ['story', `Story (${missions.filter((m) => m.category === 'story').length})`],
                      ['side', `Side (${missions.filter((m) => m.category === 'side').length})`],
                      ['done', `Done (${hud.completedMissionIds.length})`],
                    ] as Array<[MissionFilter, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setMissionFilter(id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        missionFilter === id
                          ? 'bg-[#e59a24] text-[#0d1117]'
                          : 'text-white/70 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-white/50 font-mono-num">
                  Replays keep story progress without duplicating payouts
                </span>
              </div>

              {filteredMissions.length === 0 ? (
                <div className="rounded-lg border border-white/10 bg-white/[0.02] p-6 text-center text-xs text-white/60">
                  No missions match this filter yet.
                </div>
              ) : (
                filteredMissions.map((m, i) => {
                  const prev = i > 0 ? filteredMissions[i - 1] : null;
                  const showGroupHeader =
                    !prev || prev.category !== m.category || prev.chapter !== m.chapter;
                  const isActive = hud.activeMission?.id === m.id;
                  const isDone = hud.completedMissionIds.includes(m.id);
                  const isRewarded = hud.story.rewardedMissionIds.includes(m.id);
                  const unlocked = isMissionUnlocked(m);
                  const effectiveLimit = getEffectiveTimeLimit(m, hud.story.decisions);
                  const unmetReqs = (m.requires || []).filter(
                    (rid) => !hud.completedMissionIds.includes(rid)
                  );

                  return (
                    <React.Fragment key={m.id}>
                      {showGroupHeader && (
                        <div className="pt-2 first:pt-0 text-[11px] uppercase tracking-[0.2em] text-white/50 font-semibold border-b border-white/10 pb-1">
                          {m.category === 'side'
                            ? 'Side Stories · Open Anytime'
                            : `Chapter ${m.chapter} · ${m.chapterTitle}`}
                        </div>
                      )}
                      <div
                        className={`rounded-lg border p-4 ${
                          isActive
                            ? 'border-[#e59a24]/70 bg-[#e59a24]/8'
                            : !unlocked
                            ? 'border-white/8 bg-white/[0.015] opacity-70'
                            : 'border-white/10 bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-white/60">
                              <span className="font-semibold text-[#f3b444]">{m.code}</span>
                              <span aria-hidden="true">·</span>
                              <span className="capitalize">{m.style}</span>
                              <span aria-hidden="true">·</span>
                              <span>Guide: {m.giver}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-num">
                                KSh {m.rewardCash.toLocaleString()} / {m.rewardXp} XP
                              </span>
                              {isRewarded && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-emerald-400 font-medium">Rewarded</span>
                                </>
                              )}
                              {effectiveLimit !== null && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-mono-num text-amber-300">
                                    <Clock className="h-3 w-3" />
                                    {formatDuration(effectiveLimit)}
                                  </span>
                                </>
                              )}
                            </div>
                            <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-white">
                              {m.title}
                            </h3>
                            <p className="mt-1 text-xs text-white/75 max-w-2xl">{m.summary}</p>
                            {!unlocked && unmetReqs.length > 0 && (
                              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-amber-300/80">
                                <Lock className="h-3 w-3 shrink-0" />
                                <span>
                                  Requires:{' '}
                                  {unmetReqs.map((r) => missionTitleById.get(r) || r).join(', ')}
                                </span>
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={!unlocked && !isDone}
                            onClick={() => {
                              onSelectMission(m.id);
                              showNotice(`Tracking ${m.code}: ${m.title}`);
                            }}
                            className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
                              isActive
                                ? 'bg-white/12 text-[#f3b444] cursor-default'
                                : !unlocked && !isDone
                                ? 'bg-white/6 text-white/35 cursor-not-allowed'
                                : 'bg-[#e59a24] text-[#0d1117] hover:bg-[#f3b444] cursor-pointer'
                            }`}
                          >
                            {isActive
                              ? 'Active'
                              : isDone
                              ? 'Replay'
                              : unlocked
                              ? 'Track Mission'
                              : 'Locked'}
                          </button>
                        </div>

                        <ul className="mt-3 space-y-1.5 border-t border-white/10 pt-3 text-xs">
                          {m.objectives.map((obj, idx) => (
                            <li
                              key={obj.id}
                              className={`flex items-start gap-2 ${
                                obj.completed ? 'text-emerald-300/80 line-through' : 'text-white/85'
                              }`}
                            >
                              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-current text-[10px] font-mono-num">
                                {obj.completed ? <Check className="h-3 w-3" /> : idx + 1}
                              </span>
                              <span>{getObjectiveDisplayLabel(obj, hud.story.decisions)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </React.Fragment>
                  );
                })
              )}
            </div>
          )}

          {/* ===== SHOPS & ECONOMY ===== */}
          {tab === 'shop' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'wardrobe' as ShopSubTab, label: "Brian's Duka · Outfits", icon: Shirt },
                  { id: 'vehicles' as ShopSubTab, label: "Kevin's Garage · Vehicles", icon: Car },
                  { id: 'restaurant' as ShopSubTab, label: "Amina's Kitchen · Food", icon: UtensilsCrossed },
                ].map((st) => {
                  const Icon = st.icon;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setShopTab(st.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        shopTab === st.id
                          ? 'border-[#e59a24] bg-[#e59a24]/15 text-[#f7c85c]'
                          : 'border-white/12 bg-white/4 text-white/75 hover:bg-white/8'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{st.label}</span>
                    </button>
                  );
                })}
              </div>

              {shopTab === 'wardrobe' && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {OUTFIT_CATALOG.map((o) => {
                    const owned = hud.ownedOutfitIds.includes(o.id);
                    const equipped = hud.equippedOutfitId === o.id;
                    const storyLocked = o.price === 0 && !owned;
                    return (
                      <div
                        key={o.id}
                        className={`flex flex-col justify-between rounded-lg border p-3.5 ${
                          equipped ? 'border-[#e59a24] bg-[#e59a24]/10' : 'border-white/10 bg-white/[0.03]'
                        }`}
                      >
                        <div>
                          <div className="mb-3 flex h-8 overflow-hidden rounded border border-white/15">
                            <div className="flex-1" style={{ backgroundColor: o.topColor }} />
                            <div className="w-6" style={{ backgroundColor: o.accentColor }} />
                            <div className="w-10" style={{ backgroundColor: o.pantsColor }} />
                            <div className="w-5" style={{ backgroundColor: o.shoeColor }} />
                          </div>
                          <div className="font-semibold text-sm text-white">{o.name}</div>
                          <p className="mt-1 text-xs text-white/65 leading-snug">{o.description}</p>
                        </div>
                        <div className="mt-3 flex items-center justify-between pt-2 border-t border-white/10">
                          <span className="font-mono-num text-xs text-[#f3b444]">
                            {owned
                              ? 'Owned'
                              : storyLocked
                              ? 'Story Unlock'
                              : `KSh ${o.price.toLocaleString()}`}
                          </span>
                          <button
                            type="button"
                            disabled={equipped || storyLocked}
                            onClick={() => {
                              const r = onBuyOutfit(o.id);
                              showNotice(r.message);
                            }}
                            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                              equipped || storyLocked
                                ? 'bg-white/10 text-white/45 cursor-not-allowed'
                                : owned
                                ? 'bg-[#2f7d4f] text-white hover:bg-[#276841] cursor-pointer'
                                : 'bg-[#e59a24] text-[#0d1117] hover:bg-[#f3b444] cursor-pointer'
                            }`}
                          >
                            {equipped
                              ? 'Equipped'
                              : storyLocked
                              ? 'Locked'
                              : owned
                              ? 'Equip'
                              : 'Buy'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {shopTab === 'vehicles' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {VEHICLE_SHOP_CATALOG.map((v) => {
                    const owned = hud.ownedVehicleIds.includes(v.id);
                    return (
                      <div
                        key={v.id}
                        className="flex flex-col justify-between rounded-lg border border-white/10 bg-white/[0.03] p-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-3.5 w-3.5 rounded-xs border border-white/30 shrink-0"
                                style={{ backgroundColor: v.color }}
                              />
                              <span className="font-semibold text-sm text-white">{v.name}</span>
                            </div>
                            <span className="font-mono-num text-xs text-white/60">
                              {v.topSpeedKmh} km/h
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-white/65 leading-snug">{v.description}</p>
                        </div>
                        <div className="mt-3 flex items-center justify-between pt-2 border-t border-white/10">
                          <span className="font-mono-num text-xs text-[#f3b444]">
                            {owned ? 'Owned' : `KSh ${v.price.toLocaleString()}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const r = onBuyVehicle(v.id);
                              showNotice(r.message);
                              if (r.ok) onClose();
                            }}
                            className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                              owned
                                ? 'bg-[#2f7d4f] text-white hover:bg-[#276841]'
                                : 'bg-[#e59a24] text-[#0d1117] hover:bg-[#f3b444]'
                            }`}
                          >
                            {owned ? 'Deliver Nearby' : 'Buy & Deliver'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {shopTab === 'restaurant' && (
                <div className="grid gap-3 sm:grid-cols-3">
                  {FOOD_CATALOG.map((f) => (
                    <div
                      key={f.id}
                      className="flex flex-col justify-between rounded-lg border border-white/10 bg-white/[0.03] p-4"
                    >
                      <div>
                        <div className="font-semibold text-sm text-white">{f.name}</div>
                        <p className="mt-1 text-xs text-white/65 leading-snug">{f.description}</p>
                        <div className="mt-2 text-[11px] text-emerald-300 font-mono-num">
                          +{f.healthRestore} Health · +{f.staminaRestore} Stamina
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between pt-2 border-t border-white/10">
                        <span className="font-mono-num text-xs text-[#f3b444]">
                          KSh {f.price}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const r = onBuyFood(f.id);
                            showNotice(r.message);
                          }}
                          className="rounded-md bg-[#e59a24] px-3 py-1.5 text-xs font-semibold text-[#0d1117] hover:bg-[#f3b444] cursor-pointer"
                        >
                          Order
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ===== INTERACTIVE EXPANDED WORLD & FULL-CITY MAP ===== */}
          {tab === 'map' && (
            <div className="space-y-4">
              {/* Top Mode Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 pb-3">
                <div className="flex items-center gap-1.5 rounded-lg bg-black/45 p-1 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setMapMode('world')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      mapMode === 'world'
                        ? 'bg-[#e59a24] text-[#0d1117]'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    Expanded World (8 Regions)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapMode('city')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      mapMode === 'city'
                        ? 'bg-[#e59a24] text-[#0d1117]'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    Mji Mkuu City (10 Districts)
                  </button>
                </div>
                <span className="text-[11px] text-white/55">
                  Current Region:{' '}
                  <strong className="text-[#f3b444]">
                    {hud.activeRegionName ?? getRegionById(hud.activeRegionId ?? 'mji_mkuu').name}
                  </strong>
                </span>
              </div>

              {mapMode === 'world' && hud.echoes ? (() => {
                const echoes = hud.echoes;
                const selRegion = getRegionById(selectedWorldRegion);
                const selNode = WORLD_REGION_NODES[selectedWorldRegion];
                const isUnlocked =
                  selRegion.id === 'mji_mkuu' || echoes.unlockedRegionIds.includes(selRegion.id);
                const frontierLocked = Boolean(selRegion.isFlashbackOnly && !isUnlocked);
                const rep = echoes.regionReputation[selRegion.id] ?? 0;
                const airUnlocked =
                  echoes.unlockedEchoVehicles.includes('plane') ||
                  echoes.unlockedRegionIds.includes('mount_nyota') ||
                  echoes.unlockedRegionIds.includes('nyika') ||
                  echoes.unlockedRegionIds.includes('ziwa_kubwa');
                const defaultMode = selRegion.isFlashbackOnly
                  ? 'echo_flashback'
                  : selRegion.id === 'ziwa_kubwa' || selRegion.id === 'bandari'
                  ? 'ferry'
                  : selRegion.actIntroduced >= 3 && airUnlocked
                  ? 'air'
                  : 'road';

                return (
                  <div className="grid gap-4 lg:grid-cols-[1fr_330px]">
                    <div className="space-y-2.5 min-w-0">
                      <ExpandedWorldMapCanvas
                        echoes={echoes}
                        playerX={hud.playerX}
                        playerZ={hud.playerZ}
                        playerYaw={hud.playerYaw}
                        viewMode={expandedViewMode}
                        selectedRegionId={selectedWorldRegion}
                        onSelectRegion={(rid) => setSelectedWorldRegion(rid)}
                        onSelectLocation={(rid, loc) => {
                          if (!onTravelRegion) return;
                          const targetDef = getRegionById(rid);
                          const locked =
                            targetDef.isFlashbackOnly &&
                            rid !== 'mji_mkuu' &&
                            !echoes.unlockedRegionIds.includes(rid);
                          if (locked) return;
                          const disc = echoes.discoveredLocations.includes(loc.id);
                          onTravelRegion(rid, disc ? 'fast_travel' : defaultMode, {
                            x: loc.x,
                            z: loc.z + 5,
                          });
                          onClose();
                        }}
                        onChangeViewMode={setExpandedViewMode}
                        heightClass="h-[340px] sm:h-[440px]"
                      />
                    </div>

                    <div className="space-y-3 min-w-0">
                      {/* Selected region card */}
                      <div className="rounded-lg border border-amber-400/30 bg-[#121923] p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: selRegion.accentColor }}
                              />
                              <h3 className="font-display text-base font-bold text-white leading-tight">
                                {selRegion.name}
                              </h3>
                            </div>
                            <p className="text-[11px] text-white/55 mt-0.5">
                              Act {selRegion.actIntroduced} · {selNode.elevationLabel}
                            </p>
                          </div>
                          <span className="font-mono-num text-[11px] text-amber-300">
                            {rep >= 0 ? `+${rep}` : rep}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/75 leading-relaxed">
                          {selRegion.visualIdentity}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedViewMode(expandedViewMode === 'world' ? 'region' : 'world')
                            }
                            className="rounded border border-white/15 bg-white/5 hover:bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white cursor-pointer"
                          >
                            {expandedViewMode === 'world'
                              ? `Open ${selRegion.name} Map`
                              : 'Back to Country View'}
                          </button>
                          {selRegion.id === 'mji_mkuu' && (
                            <button
                              type="button"
                              onClick={() => setMapMode('city')}
                              className="rounded border border-amber-400/40 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1 text-[10px] font-semibold text-amber-200 cursor-pointer"
                            >
                              10-District Street Map
                            </button>
                          )}
                        </div>
                        {/* Fast travel landmarks */}
                        <div className="flex flex-wrap gap-1 pt-1 border-t border-white/10 max-h-[120px] overflow-y-auto">
                          {selRegion.locations.map((loc) => {
                            const disc = echoes.discoveredLocations.includes(loc.id);
                            return (
                              <button
                                key={loc.id}
                                type="button"
                                disabled={frontierLocked || !onTravelRegion}
                                onClick={() => {
                                  if (!onTravelRegion) return;
                                  onTravelRegion(selRegion.id, disc ? 'fast_travel' : defaultMode, {
                                    x: loc.x,
                                    z: loc.z + 5,
                                  });
                                  onClose();
                                }}
                                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] border ${
                                  frontierLocked
                                    ? 'border-white/10 text-white/30 cursor-not-allowed'
                                    : loc.enterable
                                    ? 'border-emerald-400/45 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20 cursor-pointer'
                                    : 'border-white/15 bg-white/5 text-white/75 hover:border-[#e59a24] cursor-pointer'
                                }`}
                              >
                                <MapPin className="h-2.5 w-2.5" />
                                <span>{loc.name}</span>
                              </button>
                            );
                          })}
                        </div>
                        {/* Travel controls */}
                        {onTravelRegion && (
                          <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-white/10">
                            {selRegion.isFlashbackOnly ? (
                              <button
                                type="button"
                                disabled={frontierLocked}
                                onClick={() => {
                                  onTravelRegion(selRegion.id, 'echo_flashback');
                                  onClose();
                                }}
                                className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-[11px] font-semibold ${
                                  frontierLocked
                                    ? 'bg-white/10 text-white/40 cursor-not-allowed'
                                    : 'bg-fuchsia-600/80 hover:bg-fuchsia-500 text-white cursor-pointer'
                                }`}
                              >
                                {frontierLocked ? <Lock className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
                                <span>{frontierLocked ? 'Flashback Locked (Act 5)' : 'Echo Flashback'}</span>
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onTravelRegion(selRegion.id, 'road');
                                    onClose();
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                                >
                                  <Navigation className="h-3 w-3" />
                                  <span>Road</span>
                                </button>
                                {(selRegion.id === 'ziwa_kubwa' || selRegion.id === 'bandari') && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onTravelRegion(selRegion.id, 'ferry');
                                      onClose();
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md bg-sky-600/80 hover:bg-sky-500 px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                                  >
                                    <Ship className="h-3 w-3" />
                                    <span>Ferry</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    onTravelRegion(selRegion.id, 'air');
                                    onClose();
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#e59a24] hover:bg-[#f3b444] px-2.5 py-1.5 text-[11px] font-bold text-[#0d1117] cursor-pointer"
                                >
                                  <Plane className="h-3 w-3" />
                                  <span>{airUnlocked ? 'Air' : 'Fly'}</span>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>

                      {/* All 8 Regions directory */}
                      <div className="rounded-lg border border-white/10 bg-white/[0.02] p-2.5 space-y-1.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-white/50 px-1">
                          All 8 Regions
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {ECHOES_REGIONS.map((reg) => {
                            const active = reg.id === selectedWorldRegion;
                            const here = reg.id === echoes.activeRegionId;
                            const unl = reg.id === 'mji_mkuu' || echoes.unlockedRegionIds.includes(reg.id);
                            const lock = Boolean(reg.isFlashbackOnly && !unl);
                            return (
                              <button
                                key={reg.id}
                                type="button"
                                onClick={() => setSelectedWorldRegion(reg.id)}
                                className={`rounded border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                                  active
                                    ? 'border-[#f3b444] bg-[#e59a24]/15 text-white'
                                    : lock
                                    ? 'border-fuchsia-500/20 bg-black/30 text-white/45'
                                    : 'border-white/10 bg-black/25 text-white/80 hover:border-white/25'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span
                                    className="h-2 w-2 rounded-full shrink-0"
                                    style={{ backgroundColor: reg.accentColor }}
                                  />
                                  <span className="text-[9px] font-mono text-white/50">
                                    {here ? 'HERE' : lock ? 'LOCK' : `A${reg.actIntroduced}`}
                                  </span>
                                </div>
                                <div className="mt-0.5 text-[11px] font-semibold truncate">
                                  {WORLD_REGION_NODES[reg.id].shortLabel}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })() : (
            <div className="grid gap-6 lg:grid-cols-[390px_1fr]">
              {/* Left Column: 2D Canvas Full-City Map + Legend + Selected Pin + Secrets */}
              <div className="space-y-3">
                <FullCityMapCanvas
                  hud={hud}
                  buildings={buildings}
                  selectedLandmark={selectedLandmark}
                  onSelectLandmark={setSelectedLandmark}
                />

                <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-white/60">
                  <span>Tap pin to travel</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#f3b444]">Gold = Goal</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-400">Cyan Line = Metro-Rail</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-yellow-300">Yellow = Live Train</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-400">Green = Matatu Stage</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">H = Helipad</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-teal-300">Diamond = Secret</span>
                </div>

                {selectedLandmark && (
                  <div className="rounded-lg border border-[#e59a24]/60 bg-[#e59a24]/10 p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {selectedLandmark.name}
                      </div>
                      <div className="text-[11px] text-white/65 font-mono-num">
                        {Math.round(
                          Math.hypot(
                            selectedLandmark.x - hud.playerX,
                            selectedLandmark.z - hud.playerZ
                          )
                        )}
                        m away
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onFastTravel(
                          selectedLandmark.x + 4,
                          selectedLandmark.z + 4,
                          selectedLandmark.name
                        );
                        onClose();
                      }}
                      className="rounded-md bg-[#e59a24] px-3.5 py-1.5 text-xs font-bold text-[#0d1117] hover:bg-[#f3b444] cursor-pointer shrink-0"
                    >
                      Fast Travel
                    </button>
                  </div>
                )}

                {/* Metro-Rail & Aviation Fast Travel Directory */}
                <div className="rounded-lg border border-sky-400/25 bg-white/[0.025] p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-white">
                    <span className="flex items-center gap-1.5 text-sky-300">
                      <TrainFront className="h-3.5 w-3.5" />
                      <span>Transport Network · Fast Travel</span>
                    </span>
                    <span className="text-[10px] font-mono-num text-white/50">12 hubs</span>
                  </div>

                  {/* Airports & Airstrips (2) */}
                  <div>
                    <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-sky-200/80">
                      <Plane className="h-3 w-3" />
                      <span>Airports &amp; Airstrips (2)</span>
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {AIRPORTS.map((ap) => (
                        <button
                          key={ap.id}
                          type="button"
                          onClick={() => {
                            onFastTravel(ap.fastTravelPos.x, ap.fastTravelPos.z, ap.name);
                            onClose();
                          }}
                          className="flex items-center justify-between gap-2 rounded-md border border-white/10 bg-black/35 px-2.5 py-1.5 text-left text-[11px] hover:border-sky-400/70 cursor-pointer"
                        >
                          <span className="min-w-0 truncate text-white font-medium">
                            <span className="font-mono-num text-sky-300 mr-1.5">{ap.iata}</span>
                            {ap.shortName}
                          </span>
                          <span className="shrink-0 font-mono-num text-[10px] text-[#f3b444]">
                            RWY {ap.designator} · Go
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Metro-Rail Stations (6) */}
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-sky-200/80">
                      Metro-Rail Stations (6)
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {RAIL_STATIONS.map((stn) => (
                        <button
                          key={stn.id}
                          type="button"
                          onClick={() => {
                            onFastTravel(stn.entrancePos.x, stn.entrancePos.z, stn.name);
                            onClose();
                          }}
                          className="flex items-center justify-between gap-1 rounded-md border border-white/10 bg-black/35 px-2 py-1 text-left text-[11px] hover:border-sky-400/70 cursor-pointer"
                        >
                          <span className="truncate text-white/90">
                            <span
                              className={`font-mono-num font-bold mr-1 ${
                                stn.isCentral ? 'text-[#f3b444]' : 'text-sky-300'
                              }`}
                            >
                              {stn.code}
                            </span>
                            {stn.shortName}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Helipads (4) */}
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-amber-200/80">
                      Helipads (4)
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {HELIPADS.map((pad) => (
                        <button
                          key={pad.id}
                          type="button"
                          onClick={() => {
                            onFastTravel(pad.x + 8, pad.z + 8, pad.name);
                            onClose();
                          }}
                          className="flex items-center justify-between gap-1 rounded-md border border-white/10 bg-black/35 px-2 py-1 text-left text-[11px] hover:border-[#e59a24]/70 cursor-pointer"
                        >
                          <span className="truncate text-white/90">
                            <span className="font-mono-num font-bold text-[#f3b444] mr-1">
                              {pad.code}
                            </span>
                            {pad.shortName}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Hidden Locations / Secrets */}
                <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
                  <div className="flex items-center justify-between text-xs font-semibold mb-2">
                    <span className="flex items-center gap-1.5 text-teal-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        Secrets · {hud.story.discoveredSecrets.length}/{HIDDEN_LOCATIONS.length} Found
                      </span>
                    </span>
                    <span className="text-[11px] text-white/45">Explore on foot</span>
                  </div>
                  <div className="space-y-1.5 text-[11px]">
                    {HIDDEN_LOCATIONS.map((sec) => {
                      const found = hud.story.discoveredSecrets.includes(sec.id);
                      return (
                        <div
                          key={sec.id}
                          className="border-t border-white/8 pt-1.5 first:border-t-0 first:pt-0"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={found ? 'text-white font-semibold' : 'text-white/60'}>
                              {found ? sec.name : 'Undiscovered Secret'}
                            </span>
                            <span className={found ? 'text-teal-300 font-mono-num' : 'text-white/35'}>
                              {found ? 'Found' : `KSh ${sec.rewardCash}`}
                            </span>
                          </div>
                          <p className="text-white/50 leading-snug">
                            {found ? sec.description : `Hint: ${sec.hint}`}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: District Filter & Grouped Fast Travel Directory */}
              <div className="space-y-3 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold tracking-wide text-white">
                    Ten Connected Districts · Fast Travel
                  </h3>
                  <span className="text-[11px] text-emerald-400 font-medium">
                    {hud.story.visitedDistrictIds.length}/{DISTRICTS.length} Visited
                  </span>
                </div>

                {/* District Filter Bar */}
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-black/40 p-1">
                  <button
                    type="button"
                    onClick={() => setDistrictFilter('all')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                      districtFilter === 'all'
                        ? 'bg-[#e59a24] text-[#0d1117]'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    All ({DISTRICTS.length})
                  </button>
                  {DISTRICTS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDistrictFilter(d.id)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                        districtFilter === d.id
                          ? 'bg-[#e59a24] text-[#0d1117]'
                          : 'text-white/70 hover:text-white'
                      }`}
                    >
                      {d.id === 'upper_hill'
                        ? 'Upper Hill'
                        : d.id === 'university_north'
                        ? 'University'
                        : d.name.split(' ')[0]}
                    </button>
                  ))}
                </div>

                <div className="space-y-3">
                  {landmarksByDistrict.map(({ district, landmarks }) => {
                    const visited = hud.story.visitedDistrictIds.includes(district.id);
                    return (
                      <div
                        key={district.id}
                        className="rounded-lg border border-white/10 bg-white/[0.02] overflow-hidden"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-3.5 py-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {district.name}
                            </div>
                            <div className="text-[11px] text-white/50 truncate">
                              {district.description}
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-medium shrink-0 ${
                              visited ? 'text-emerald-400' : 'text-amber-300/80'
                            }`}
                          >
                            {visited ? 'Visited' : 'Open'}
                          </span>
                        </div>
                        <div className="divide-y divide-white/8">
                          {landmarks.map((lm) => {
                            const dist = Math.round(
                              Math.hypot(lm.x - hud.playerX, lm.z - hud.playerZ)
                            );
                            const active = selectedLandmark?.id === lm.id;
                            return (
                              <div
                                key={lm.id}
                                className={`flex items-center justify-between gap-3 px-3.5 py-2 ${
                                  active ? 'bg-[#e59a24]/10' : ''
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => setSelectedLandmark(lm)}
                                  className="min-w-0 flex-1 text-left cursor-pointer"
                                >
                                  <div className="flex items-center gap-2 text-xs font-medium text-white">
                                    <MapPin
                                      className="h-3.5 w-3.5 shrink-0"
                                      style={{ color: lm.color }}
                                    />
                                    <span className="truncate">{lm.name}</span>
                                  </div>
                                  <div className="text-[11px] text-white/45 font-mono-num pl-5">
                                    {dist}m away
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onFastTravel(lm.x + 4, lm.z + 4, lm.name);
                                    onClose();
                                  }}
                                  className="rounded-md border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white hover:border-[#e59a24] hover:text-[#f3b444] cursor-pointer shrink-0"
                                >
                                  Travel
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
              )}
            </div>
          )}

          {/* ===== SETTINGS ===== */}
          {tab === 'settings' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="space-y-4 min-w-0">
                <h3 className="font-display text-lg font-bold tracking-wide text-white">
                  Graphics &amp; Environment
                </h3>

                <div>
                  <label className="block text-white/70 mb-1.5">
                    Graphics Preset (Android Optimization)
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-black/40 p-1">
                    {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => onUpdateSettings(getAnrSettingsForProfile(settings, q))}
                        className={`rounded-md py-1.5 font-semibold capitalize cursor-pointer ${
                          settings.graphics === q
                            ? 'bg-[#e59a24] text-[#0d1117]'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Africa Neural Render (ANR 1.0) */}
                <div className="rounded-lg border border-white/10 bg-black/25 p-3 space-y-2.5 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 min-w-0">
                    <span className="font-semibold text-[#f3b444] tracking-wide uppercase text-[11px] whitespace-nowrap shrink-0">
                      ANR 1.0 · Super-Res
                    </span>
                    <span className="font-mono-num text-[10px] text-white/55 tabular-nums truncate max-w-full">
                      {hud.diagnostics?.anr
                        ? `${
                            hud.diagnostics.anr.mode === 'spatial+temporal'
                              ? 'Spatial+Temporal'
                              : hud.diagnostics.anr.mode === 'spatial'
                              ? 'Spatial'
                              : 'Bypass'
                          } · ${hud.diagnostics.anr.backend.toUpperCase()} · WebGPU: ${
                            hud.diagnostics.anr.webgpuStatus === 'adapter_ready'
                              ? 'Ready'
                              : hud.diagnostics.anr.webgpuStatus === 'available'
                              ? 'Detect'
                              : 'Off'
                          }`
                        : settings.anrEnabled !== false
                        ? 'WebGL2 Super-Res'
                        : 'Bypass'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="flex items-center gap-2 text-white/85 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.anrEnabled !== false}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, anrEnabled: e.target.checked })
                        }
                        className="accent-[#e59a24]"
                      />
                      <span>ANR Upscaling</span>
                    </label>
                    <label
                      className={`flex items-center gap-2 cursor-pointer ${
                        settings.anrEnabled === false ? 'text-white/35' : 'text-white/85'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={settings.anrEnabled === false}
                        checked={settings.anrTemporalEnabled !== false}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, anrTemporalEnabled: e.target.checked })
                        }
                        className="accent-[#e59a24]"
                      />
                      <span>Temporal Reproj.</span>
                    </label>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-white/70 mb-1">
                      <span>Internal Render Scale</span>
                      <span className="font-mono-num text-[#f3b444] tabular-nums">
                        {Math.round(
                          (settings.anrResolutionScale ??
                            ANR_PROFILES[settings.graphics].defaultResolutionScale) * 100
                        )}
                        %
                        {hud.diagnostics?.anr
                          ? ` (${hud.diagnostics.anr.internalWidth}×${hud.diagnostics.anr.internalHeight})`
                          : ''}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.55}
                      max={1.0}
                      step={0.05}
                      disabled={settings.anrEnabled === false}
                      value={
                        settings.anrResolutionScale ??
                        ANR_PROFILES[settings.graphics].defaultResolutionScale
                      }
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          anrResolutionScale: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#e59a24] disabled:opacity-40"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-white/70 mb-1">
                      <span>Edge-Aware Sharpness</span>
                      <span className="font-mono-num text-[#f3b444] tabular-nums">
                        {Math.round(
                          (settings.anrSharpness ??
                            ANR_PROFILES[settings.graphics].defaultSharpness) * 100
                        )}
                        %
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.0}
                      step={0.02}
                      disabled={settings.anrEnabled === false}
                      value={
                        settings.anrSharpness ?? ANR_PROFILES[settings.graphics].defaultSharpness
                      }
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          anrSharpness: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#e59a24] disabled:opacity-40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-white/70 mb-1.5">Texture Quality &amp; Sharpness</label>
                  <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-black/40 p-1">
                    {(['medium', 'high', 'ultra'] as const).map((tq) => (
                      <button
                        key={tq}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, textureQuality: tq })}
                        className={`rounded-md py-1.5 font-semibold capitalize cursor-pointer ${
                          settings.textureQuality === tq
                            ? 'bg-[#e59a24] text-[#0d1117]'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        {tq}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-white/70 mb-1.5">Shadow Quality</label>
                  <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-black/40 p-1">
                    {(['off', 'medium', 'high'] as const).map((sq) => (
                      <button
                        key={sq}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, shadowQuality: sq })}
                        className={`rounded-md py-1.5 font-semibold capitalize cursor-pointer ${
                          settings.shadowQuality === sq
                            ? 'bg-[#e59a24] text-[#0d1117]'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        {sq}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-white/70 mb-1.5">Environmental Detail</label>
                  <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-black/40 p-1">
                    {(['standard', 'dense', 'ultra'] as const).map((ed) => (
                      <button
                        key={ed}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, environmentalDetail: ed })}
                        className={`rounded-md py-1.5 font-semibold capitalize cursor-pointer ${
                          settings.environmentalDetail === ed
                            ? 'bg-[#e59a24] text-[#0d1117]'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        {ed}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                  <label className="flex items-center gap-2 text-white/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.antialiasing}
                      onChange={(e) => onUpdateSettings({ ...settings, antialiasing: e.target.checked })}
                      className="accent-[#e59a24]"
                    />
                    Antialiasing
                  </label>
                  <label className="flex items-center gap-2 text-white/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.anisotropicFiltering}
                      onChange={(e) => onUpdateSettings({ ...settings, anisotropicFiltering: e.target.checked })}
                      className="accent-[#e59a24]"
                    />
                    Anisotropic Filter
                  </label>
                  <label className="flex items-center gap-2 text-white/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.postProcessing}
                      onChange={(e) => onUpdateSettings({ ...settings, postProcessing: e.target.checked })}
                      className="accent-[#e59a24]"
                    />
                    Post-Processing
                  </label>
                  <label className="flex items-center gap-2 text-white/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.adaptiveQuality !== false}
                      onChange={(e) => onUpdateSettings({ ...settings, adaptiveQuality: e.target.checked })}
                      className="accent-[#e59a24]"
                    />
                    Adaptive Quality
                  </label>
                  <label className="flex items-center gap-2 text-white/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.showDiagnosticsPanel)}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, showDiagnosticsPanel: e.target.checked })
                      }
                      className="accent-[#e59a24]"
                    />
                    Diagnostics (F3)
                  </label>
                </div>

                <div>
                  <div className="flex items-center justify-between text-white/70 mb-1">
                    <span>Time of Day</span>
                    <span className="font-mono-num text-[#f3b444]">
                      {hud.timeFormatted} · {hud.timePeriod}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={23.9}
                    step={0.1}
                    value={hud.timeHours}
                    onChange={(e) => onSetTime(Number(e.target.value))}
                    className="w-full accent-[#e59a24]"
                  />
                  <label className="mt-1.5 flex items-center gap-2 text-white/75 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.autoTimeCycle}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, autoTimeCycle: e.target.checked })
                      }
                      className="accent-[#e59a24]"
                    />
                    <span>Automatic Day &amp; Night Cycle</span>
                  </label>
                </div>

                <div>
                  <label className="block text-white/70 mb-1.5">Weather</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, weather: 'clear' })}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 font-semibold cursor-pointer ${
                        settings.weather === 'clear'
                          ? 'border-[#e59a24] bg-[#e59a24]/15 text-[#f7c85c]'
                          : 'border-white/12 bg-white/4 text-white/70'
                      }`}
                    >
                      <Sun className="h-3.5 w-3.5" />
                      <span>Clear Skies</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, weather: 'rain' })}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 font-semibold cursor-pointer ${
                        settings.weather === 'rain'
                          ? 'border-[#e59a24] bg-[#e59a24]/15 text-[#f7c85c]'
                          : 'border-white/12 bg-white/4 text-white/70'
                      }`}
                    >
                      <CloudRain className="h-3.5 w-3.5" />
                      <span>Highland Rain</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-white/70 mb-1.5">On-Screen Touch Controls</label>
                  <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-black/40 p-1">
                    {(['auto', 'always', 'hidden'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, showTouchControls: mode })}
                        className={`rounded-md py-1.5 font-semibold capitalize cursor-pointer ${
                          settings.showTouchControls === mode
                            ? 'bg-[#e59a24] text-[#0d1117]'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-4 min-w-0 border-t md:border-t-0 md:border-l border-white/10 pt-4 md:pt-0 md:pl-6">
                <h3 className="font-display text-lg font-bold tracking-wide text-white">
                  Audio &amp; AI Dialogue
                </h3>

                {(
                  [
                    ['Master Volume', 'masterVolume'],
                    ['SFX & Vehicles', 'sfxVolume'],
                    ['NPC Voices', 'voiceVolume'],
                    ['City Ambience', 'ambientVolume'],
                  ] as const
                ).map(([label, key]) => (
                  <div key={key}>
                    <div className="flex justify-between text-white/70 mb-1">
                      <span>{label}</span>
                      <span className="font-mono-num">{Math.round(settings[key] * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings[key]}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, [key]: Number(e.target.value) })
                      }
                      className="w-full accent-[#e59a24]"
                    />
                  </div>
                ))}

                <div>
                  <div className="flex justify-between text-white/70 mb-1">
                    <span>Camera Sensitivity</span>
                    <span className="font-mono-num">{settings.cameraSensitivity.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.1}
                    value={settings.cameraSensitivity}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, cameraSensitivity: Number(e.target.value) })
                    }
                    className="w-full accent-[#e59a24]"
                  />
                </div>

                <div>
                  <label className="block text-white/70 mb-1.5">Preferred Dialogue Language</label>
                  <div className="grid grid-cols-4 gap-1 rounded-lg bg-black/40 p-1">
                    {(
                      [
                        ['auto', 'Auto'],
                        ['en', 'English'],
                        ['sw', 'Swahili'],
                        ['sheng', 'Sheng'],
                      ] as Array<[LanguagePreference, string]>
                    ).map(([code, label]) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, language: code })}
                        className={`rounded-md py-1.5 font-semibold cursor-pointer ${
                          settings.language === code
                            ? 'bg-[#e59a24] text-[#0d1117]'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-white/10 bg-black/30 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#f3b444]">
                      Africa Intelligence (AFI)
                    </span>
                    <label className="flex items-center gap-2 text-xs text-white/85 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.afiEnabled !== false}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, afiEnabled: e.target.checked })
                        }
                        className="accent-[#e59a24]"
                      />
                      <span>Enabled</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-black/45 p-1 text-[11px]">
                    {(
                      [
                        ['local-only', 'Local-Only'],
                        ['auto-fallback', 'Auto Fallback'],
                        ['cloud-assisted', 'Cloud Assist'],
                      ] as const
                    ).map(([modeId, label]) => {
                      const activeMode = settings.offlineDialogueOnly
                        ? 'local-only'
                        : settings.afiProviderMode ?? 'local-only';
                      return (
                        <button
                          key={modeId}
                          type="button"
                          disabled={settings.afiEnabled === false}
                          onClick={() =>
                            onUpdateSettings({
                              ...settings,
                              afiProviderMode: modeId,
                              offlineDialogueOnly: modeId === 'local-only',
                            })
                          }
                          className={`rounded-md py-1.5 font-semibold cursor-pointer disabled:opacity-40 ${
                            activeMode === modeId
                              ? 'bg-[#e59a24] text-[#0d1117]'
                              : 'text-white/70 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-white/55 leading-snug">
                    Local-Only runs 100% offline inside Mji Mkuu with zero cloud or Gemini calls.
                  </p>
                </div>

                <label className="flex items-center gap-2 text-white/80 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={settings.offlineDialogueOnly}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        offlineDialogueOnly: e.target.checked,
                        afiProviderMode: e.target.checked ? 'local-only' : 'auto-fallback',
                      })
                    }
                    className="accent-[#e59a24]"
                  />
                  <span>Force offline NPC dialogue (zero Gemini API calls)</span>
                </label>

                <label className="flex items-center gap-2 text-white/80 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.aveEnabled !== false}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        aveEnabled: e.target.checked,
                      })
                    }
                    className="accent-[#e59a24]"
                  />
                  <span>Enable Africa Voice Engine (AVE) offline neural speech (Phase 1)</span>
                </label>

                <AfiVoiceDiagnosticsCard
                  compact
                  allowCloud={
                    !settings.offlineDialogueOnly && settings.afiProviderMode !== 'local-only'
                  }
                />

                <div className="pt-2">
                  <PWAInstallButton variant="subtle" />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
