import * as THREE from 'three';
import { CollisionSystem } from '../physics/CollisionSystem';
import { CharacterRig, type CharacterAppearance, type CharacterExpression } from '../player/CharacterRig';
import { getNpcById } from '../npc/NpcCatalog';
import { getIndoorSpecialistById } from '../npc/IndoorNpcCatalog';
import type { InteriorDoorInfo, InteriorId, NearbyInteraction } from '../types';

export type InteriorPropAction =
  | { type: 'exit' }
  | { type: 'shop'; tab: 'wardrobe' | 'restaurant' | 'vehicles'; title: string }
  | { type: 'light_switch' }
  | { type: 'door_toggle'; doorKey: string }
  | {
      type: 'sit';
      x: number;
      y: number;
      z: number;
      yaw: number;
      standX: number;
      standZ: number;
      label: string;
    }
  | { type: 'rest'; title: string; detail: string }
  | { type: 'info'; title: string; detail: string }
  | { type: 'malik_booth' };

export interface InteriorInteractable {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  label: string;
  sublabel: string;
  shortTag: 'Exit' | 'Shop' | 'Eat' | 'Motors' | 'Lights' | 'Door' | 'Sit' | 'Rest' | 'Talk' | 'Info';
  action: InteriorPropAction;
  /** Optional dynamic label resolver (e.g. open/close door, light mode) */
  getLabel?: () => string;
}

interface HingedInteriorDoor {
  key: string;
  pivot: THREE.Group;
  closedYaw: number;
  openYaw: number;
  isOpen: boolean;
  openT: number;
  collider: { minX: number; maxX: number; minZ: number; maxZ: number };
}

interface IndoorNpcWaypoint {
  x: number;
  z: number;
  y?: number;
  pauseSec: number;
  lookYaw?: number;
  sit?: boolean;
}

interface IndoorNpcAgent {
  id: string;
  afiNpcId: string;
  name: string;
  role: string;
  greeting: string;
  rig: CharacterRig;
  waypoints: IndoorNpcWaypoint[];
  wpIdx: number;
  pauseTimer: number;
  stuckTimer: number;
  speed: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

interface LightControlEntry {
  light: THREE.PointLight | THREE.HemisphereLight;
  baseIntensity: number;
  brightColor?: THREE.Color;
  warmColor?: THREE.Color;
  dimColor?: THREE.Color;
}

interface EmissiveControlEntry {
  mat: THREE.MeshStandardMaterial;
  baseIntensity: number;
}

const LIGHT_MODE_NAMES = ['Bright Day', 'Warm Executive', 'Evening Lounge'] as const;
const LIGHT_MODE_SCALES = [1.0, 0.72, 0.36] as const;

const _colTmp = { x: 0, z: 0, hitNormalX: 0, hitNormalZ: 0 };

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeSrgbTex(
  c: HTMLCanvasElement,
  aniso: number,
  repX = 1,
  repY = 1
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repX !== 1 || repY !== 1) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX, repY);
  }
  t.needsUpdate = true;
  return t;
}

/**
 * Generates the signature Reference Photo 2 ceiling texture:
 * dramatic geometric gold/bronze & dark-frame illuminated triangular coffered lattice.
 */
function createTriangularGoldCeilingTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#1b1510';
  ctx.fillRect(0, 0, 512, 512);
  const cells = 8;
  const step = 512 / cells;
  for (let row = 0; row < cells; row++) {
    for (let col = 0; col < cells; col++) {
      const x = col * step;
      const y = row * step;
      const flip = (row + col) % 2 === 0;

      // Upper / first triangle: glowing backlit warm cream-amber
      const g1 = ctx.createLinearGradient(x, y, x + step, y + step);
      g1.addColorStop(0, '#ffe8b6');
      g1.addColorStop(0.55, '#e8a84a');
      g1.addColorStop(1, '#9d5f1c');
      ctx.fillStyle = g1;
      ctx.beginPath();
      if (flip) {
        ctx.moveTo(x + 4, y + 4);
        ctx.lineTo(x + step - 4, y + 4);
        ctx.lineTo(x + 4, y + step - 4);
      } else {
        ctx.moveTo(x + 4, y + 4);
        ctx.lineTo(x + step - 4, y + 4);
        ctx.lineTo(x + step - 4, y + step - 4);
      }
      ctx.closePath();
      ctx.fill();

      // Opposite triangle: burnished bronze/copper faceted reflection
      const g2 = ctx.createLinearGradient(x + step, y + step, x, y);
      g2.addColorStop(0, '#4f3319');
      g2.addColorStop(0.5, '#b6742a');
      g2.addColorStop(1, '#f4c26b');
      ctx.fillStyle = g2;
      ctx.beginPath();
      if (flip) {
        ctx.moveTo(x + step - 4, y + step - 4);
        ctx.lineTo(x + step - 4, y + 4);
        ctx.lineTo(x + 4, y + step - 4);
      } else {
        ctx.moveTo(x + 4, y + step - 4);
        ctx.lineTo(x + step - 4, y + step - 4);
        ctx.lineTo(x + 4, y + 4);
      }
      ctx.closePath();
      ctx.fill();

      // Dark bronze diagonal & box lattice bars
      ctx.strokeStyle = '#1f1711';
      ctx.lineWidth = 5;
      ctx.strokeRect(x, y, step, step);
      ctx.beginPath();
      if (flip) {
        ctx.moveTo(x + step, y);
        ctx.lineTo(x, y + step);
      } else {
        ctx.moveTo(x, y);
        ctx.lineTo(x + step, y + step);
      }
      ctx.stroke();
    }
  }
  return finalizeSrgbTex(c, aniso, 3.2, 2.4);
}

/**
 * Generates Reference Photo 2 emerald-green vertical-ribbed frosted glass feature wall texture
 * with subtle backlit architectural foliage silhouettes and crisp vertical glass panel seams.
 */
function createEmeraldFrostedGlassTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const bg = ctx.createLinearGradient(0, 0, 512, 512);
  bg.addColorStop(0, '#3e9f76');
  bg.addColorStop(0.45, '#2b8661');
  bg.addColorStop(1, '#1e6e4e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Soft vertical diffused foliage & mullion silhouettes behind the frosted glass
  ctx.fillStyle = 'rgba(12, 48, 34, 0.22)';
  for (let i = 0; i < 16; i++) {
    const sx = (i * 37 + 18) % 512;
    const sw = 12 + (i % 4) * 9;
    ctx.fillRect(sx, 80 + (i % 5) * 40, sw, 420);
  }
  ctx.fillStyle = 'rgba(130, 232, 186, 0.14)';
  for (let i = 0; i < 6; i++) {
    const gx = 30 + i * 86;
    const rad = ctx.createRadialGradient(gx, 110, 6, gx, 160, 120);
    rad.addColorStop(0, 'rgba(186, 252, 218, 0.28)');
    rad.addColorStop(1, 'rgba(40, 130, 92, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(gx - 120, 0, 240, 320);
  }

  // Fine vertical reeded/frosted glass fluting
  for (let x = 0; x < 512; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, 0, 2, 512);
  }

  // Crisp 8-panel architectural frosted glass seams with edge highlights
  const panels = 8;
  const pw = 512 / panels;
  for (let p = 1; p < panels; p++) {
    const sx = p * pw;
    ctx.fillStyle = 'rgba(220,255,238,0.45)';
    ctx.fillRect(sx - 1, 0, 1, 512);
    ctx.fillStyle = 'rgba(12,48,34,0.65)';
    ctx.fillRect(sx, 0, 2, 512);
  }
  // Top warm cove light bleed
  const topGlow = ctx.createLinearGradient(0, 0, 0, 72);
  topGlow.addColorStop(0, 'rgba(235, 255, 240, 0.35)');
  topGlow.addColorStop(1, 'rgba(235, 255, 240, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, 512, 72);

  return finalizeSrgbTex(c, aniso, 1, 1);
}

/** Warm walnut / sculpted wood grain texture for Reference Photo 2 reception desk & cabinetry */
function createRichWoodTexture(
  aniso: number,
  base = '#945225',
  dark = '#5f2f10',
  highlight = '#bf773e',
  repX = 1,
  repY = 1
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, highlight);
  g.addColorStop(0.5, base);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 3) {
    const wave = Math.sin(y * 0.14) * 0.5 + 0.5;
    ctx.fillStyle = wave > 0.55 ? 'rgba(255,220,175,0.08)' : 'rgba(28,12,4,0.11)';
    ctx.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 42; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(42,18,6,0.16)' : 'rgba(240,185,125,0.10)';
    ctx.lineWidth = 1.5;
    const py = (i * 6.3) % 256;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.bezierCurveTo(170, py + Math.sin(i) * 8, 340, py - Math.cos(i) * 8, 512, py);
    ctx.stroke();
  }
  return finalizeSrgbTex(c, aniso, repX, repY);
}

/** Woven African mudcloth / carved wood-top & throw-pillow geometric pattern */
function createMudclothPatternTexture(
  aniso: number,
  bg = '#2d221c',
  ink = '#e5d4be',
  accent = '#b78146',
  repX = 1,
  repY = 1
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 3;
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    ctx.fillStyle = row % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, 256, 64);
    ctx.strokeStyle = ink;
    ctx.beginPath();
    ctx.moveTo(0, y + 6);
    ctx.lineTo(256, y + 6);
    ctx.moveTo(0, y + 58);
    ctx.lineTo(256, y + 58);
    ctx.stroke();
    for (let x = 0; x < 256; x += 32) {
      if (row % 2 === 0) {
        // Chevron zig-zag
        ctx.beginPath();
        ctx.moveTo(x, y + 44);
        ctx.lineTo(x + 16, y + 18);
        ctx.lineTo(x + 32, y + 44);
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(x + 16, y + 44, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Diamonds + cross hatches
        ctx.beginPath();
        ctx.moveTo(x + 16, y + 14);
        ctx.lineTo(x + 28, y + 32);
        ctx.lineTo(x + 16, y + 50);
        ctx.lineTo(x + 4, y + 32);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = ink;
        ctx.fillRect(x + 14, y + 30, 4, 4);
      }
    }
  }
  return finalizeSrgbTex(c, aniso, repX, repY);
}

/** Tiled stone / travertine / marble / terracotta interior floor texture */
function createTiledFloorTexture(
  aniso: number,
  base: string,
  alt: string,
  grout: string,
  grid = 4,
  repX = 4,
  repY = 4,
  veins = false
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, 512, 512);
  const step = 512 / grid;
  for (let r = 0; r < grid; r++) {
    for (let col = 0; col < grid; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? base : alt;
      ctx.fillRect(col * step + 2, r * step + 2, step - 4, step - 4);
      // Subtle mineral speckling
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(col * step + 4, r * step + 4, step - 8, (step - 8) * 0.45);
      if (veins) {
        ctx.strokeStyle = 'rgba(255,245,220,0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(col * step + 8, r * step + step * 0.25);
        ctx.bezierCurveTo(
          col * step + step * 0.4,
          r * step + step * 0.55,
          col * step + step * 0.65,
          r * step + step * 0.15,
          col * step + step - 6,
          r * step + step * 0.78
        );
        ctx.stroke();
      }
    }
  }
  return finalizeSrgbTex(c, aniso, repX, repY);
}

/** Warm hardwood plank flooring texture */
function createWoodFloorTexture(
  aniso: number,
  tones: string[],
  repX = 4,
  repY = 4
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#3a2617';
  ctx.fillRect(0, 0, 512, 512);
  const rows = 8;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 128 + (r % 3) * 48;
    for (let p = -1; p < 3; p++) {
      const px = p * 256 + offset;
      ctx.fillStyle = tones[(r * 3 + p + 6) % tones.length];
      ctx.fillRect(px + 2, r * rh + 2, 252, rh - 4);
      ctx.fillStyle = 'rgba(0,0,0,0.05)';
      ctx.fillRect(px + 2, r * rh + rh * 0.5, 252, 3);
    }
  }
  return finalizeSrgbTex(c, aniso, repX, repY);
}

/** Crisp painted signage texture for boutique headers, menus, reception emblems, TV screens */
function createSignTexture(
  aniso: number,
  bg: string,
  title: string,
  subtitle: string,
  titleColor = '#ffffff',
  accentColor = '#f59e0b',
  w = 512,
  h = 160
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.fillStyle = titleColor;
  ctx.font = `700 ${Math.round(h * 0.34)}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w * 0.5, subtitle ? h * 0.42 : h * 0.52);
  if (subtitle) {
    ctx.fillStyle = accentColor;
    ctx.font = `600 ${Math.round(h * 0.16)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(subtitle, w * 0.5, h * 0.74);
  }
  return finalizeSrgbTex(c, aniso, 1, 1);
}

/** Painted sunny city skyline backdrop for exterior-facing interior windows */
function createSkylineVistaTexture(aniso: number, mode: 'city' | 'ocean'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  if (mode === 'ocean') {
    const sky = ctx.createLinearGradient(0, 0, 0, 290);
    sky.addColorStop(0, '#55a8e6');
    sky.addColorStop(0.6, '#9cd8f5');
    sky.addColorStop(1, '#e8f5f8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 295);
    // Soft sun glow
    const sun = ctx.createRadialGradient(740, 110, 12, 740, 110, 140);
    sun.addColorStop(0, 'rgba(255,250,224,0.95)');
    sun.addColorStop(1, 'rgba(255,250,224,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(580, 0, 320, 260);
    // Turquoise Indian Ocean
    const sea = ctx.createLinearGradient(0, 290, 0, 440);
    sea.addColorStop(0, '#0d7ba8');
    sea.addColorStop(0.55, '#1ca7b8');
    sea.addColorStop(1, '#6bd3cc');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 290, 1024, 150);
    // Sparkling sun ripples
    ctx.fillStyle = 'rgba(255,255,240,0.45)';
    for (let i = 0; i < 65; i++) {
      const rx = 560 + Math.sin(i * 4.1) * (20 + (i % 14) * 14);
      const ry = 296 + i * 2.1;
      ctx.fillRect(rx, ry, 14 + (i % 5) * 8, 2);
    }
    // White surf line + golden Pwani sand
    ctx.fillStyle = '#edfafa';
    ctx.fillRect(0, 434, 1024, 12);
    ctx.fillStyle = '#e7cf9e';
    ctx.fillRect(0, 444, 1024, 68);
    // Distant wooden dhow sail silhouette
    ctx.fillStyle = '#fff9ee';
    ctx.beginPath();
    ctx.moveTo(310, 292);
    ctx.lineTo(355, 226);
    ctx.lineTo(368, 292);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4a2e1a';
    ctx.fillRect(298, 292, 78, 8);
  } else {
    // Bright sunlit equatorial sky + warm white/glass Mji Mkuu towers
    const sky = ctx.createLinearGradient(0, 0, 0, 380);
    sky.addColorStop(0, '#cfe6f7');
    sky.addColorStop(0.55, '#edf4fa');
    sky.addColorStop(1, '#f9f3e7');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 512);

    // Distant hazy blue hills
    ctx.fillStyle = '#cfdce6';
    ctx.beginPath();
    ctx.moveTo(0, 390);
    ctx.quadraticCurveTo(260, 315, 520, 365);
    ctx.quadraticCurveTo(780, 300, 1024, 370);
    ctx.lineTo(1024, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();

    // Sunlit apartment & office skyline towers (like outside Ref 2 window!)
    const towers = [
      { x: 40, w: 120, h: 310, col: '#f2efe9', win: '#8ba3b5' },
      { x: 185, w: 92, h: 220, col: '#e3e8ee', win: '#6f8ea8' },
      { x: 300, w: 138, h: 270, col: '#efe9df', win: '#8a9aa8' },
      { x: 468, w: 88, h: 190, col: '#e7e2d9', win: '#7d8f9e' },
      { x: 582, w: 144, h: 335, col: '#dce6ef', win: '#5a7e9a' },
      { x: 750, w: 112, h: 255, col: '#f0ece4', win: '#8798a6' },
      { x: 884, w: 110, h: 290, col: '#e5e9ed', win: '#6d8aa2' },
    ];
    for (const tw of towers) {
      const ty = 460 - tw.h;
      ctx.fillStyle = tw.col;
      ctx.fillRect(tw.x, ty, tw.w, tw.h + 52);
      // Warm shaded side band
      ctx.fillStyle = 'rgba(80,95,115,0.14)';
      ctx.fillRect(tw.x + tw.w * 0.72, ty, tw.w * 0.28, tw.h + 52);
      // Window bands
      ctx.fillStyle = tw.win;
      for (let wy = ty + 16; wy < 460; wy += 20) {
        ctx.fillRect(tw.x + 10, wy, tw.w - 20, 9);
      }
      // Roof coping
      ctx.fillStyle = '#c9c2b8';
      ctx.fillRect(tw.x - 2, ty - 4, tw.w + 4, 6);
    }
    // Green jacaranda/tree canopy belt along street base
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#5c8a53' : i % 3 === 1 ? '#6e9c5e' : '#7b6aa8';
      ctx.beginPath();
      ctx.arc(i * 46, 472 + (i % 2) * 8, 34 + (i % 3) * 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return finalizeSrgbTex(c, aniso, 1, 1);
}

/**
 * Lazy-loaded, GPU-disposable 3D Interior Manager for all 8 enterable buildings of Mji Mkuu.
 * Only 1 interior exists in GPU memory at any time (`getLoadedCount() === 0` outdoors, `1` indoors).
 */
export class InteriorManager {
  public readonly group = new THREE.Group();
  private readonly contactShadowTex: THREE.Texture;
  private readonly maxAniso: number;
  private readonly enableShadows: boolean;

  private activeDoor: InteriorDoorInfo | null = null;
  private activeGroup: THREE.Group | null = null;
  private collisions = new CollisionSystem();
  private upperCollisions = new CollisionSystem();
  private interactables: InteriorInteractable[] = [];
  private hingedDoors: HingedInteriorDoor[] = [];
  private npcs: IndoorNpcAgent[] = [];
  private lights: LightControlEntry[] = [];
  private emissives: EmissiveControlEntry[] = [];
  private lightModeIdx = 0;
  private disposables: Array<{ dispose: () => void }> = [];
  private emberMat: THREE.MeshStandardMaterial | null = null;
  private fountainWater: THREE.Mesh | null = null;
  private elapsed = 0;
  private activeDialogueNpcId: string | null = null;

  constructor(contactShadowTex: THREE.Texture, maxAniso: number, enableShadows: boolean) {
    this.contactShadowTex = contactShadowTex;
    this.maxAniso = maxAniso;
    this.enableShadows = enableShadows;
    this.group.name = 'interior_manager_root';
  }

  getActiveId(): InteriorId | null {
    return this.activeDoor?.id ?? null;
  }

  /** Returns 1 when an interior is lazily loaded, 0 when unloaded outdoors (memory check). */
  getLoadedCount(): number {
    return this.activeGroup ? 1 : 0;
  }

  getIndoorNpcCount(): number {
    return this.npcs.length;
  }

  getLightModeName(): string {
    return LIGHT_MODE_NAMES[this.lightModeIdx];
  }

  setActiveDialogueNpc(npcId: string | null): void {
    this.activeDialogueNpcId = npcId;
  }

  getNpcPosition(npcId: string): THREE.Vector3 | null {
    const npc = this.npcs.find((n) => n.afiNpcId === npcId || n.id === npcId);
    if (npc) return npc.rig.root.position;
    if (npcId === 'malik' && this.malikCafeActor) {
      return this.malikCafeActor.rig.root.position;
    }
    return null;
  }

  /** Unloads and disposes the active interior completely (geometries, materials, textures, NPCs). */
  unload(): void {
    for (const npc of this.npcs) {
      npc.rig.dispose();
    }
    this.npcs.length = 0;

    if (this.activeGroup) {
      this.group.remove(this.activeGroup);
      this.activeGroup = null;
    }

    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;

    this.collisions.clear();
    this.upperCollisions.clear();
    this.interactables.length = 0;
    this.hingedDoors.length = 0;
    this.lights.length = 0;
    this.emissives.length = 0;
    this.emberMat = null;
    this.fountainWater = null;
    this.malikCafeActor = null;
    this.malikCafeSceneState.active = false;
    this.activeDialogueNpcId = null;
    this.activeDoor = null;
    this.lightModeIdx = 0;
  }

  private malikCafeActor: {
    rig: CharacterRig;
    chairX: number;
    chairY: number;
    chairZ: number;
    jumaChairX: number;
    jumaChairZ: number;
    tableX: number;
    tableZ: number;
    yaw: number;
  } | null = null;

  private malikCafeSceneState: {
    active: boolean;
    speaking: boolean;
    amp: number;
    expression: CharacterExpression;
  } = {
    active: false,
    speaking: false,
    amp: 0,
    expression: 'neutral',
  };

  setMalikCafeSceneState(
    active: boolean,
    speaking = false,
    amp = 0,
    expression: CharacterExpression = 'neutral'
  ): void {
    this.malikCafeSceneState.active = active;
    this.malikCafeSceneState.speaking = speaking;
    this.malikCafeSceneState.amp = amp;
    this.malikCafeSceneState.expression = expression;
  }

  triggerMalikBoothWave(): void {
    if (this.malikCafeActor) {
      this.malikCafeActor.rig.triggerWave();
    }
  }

  getStationCafeSeats(): {
    floorY: number;
    malikPos: { x: number; y: number; z: number; yaw: number };
    jumaPos: { x: number; y: number; z: number; yaw: number };
    tablePos: { x: number; y: number; z: number };
  } | null {
    if (!this.malikCafeActor) return null;
    const m = this.malikCafeActor;
    return {
      floorY: m.chairY,
      malikPos: { x: m.chairX, y: m.chairY, z: m.chairZ, yaw: m.yaw },
      jumaPos: { x: m.jumaChairX, y: m.chairY, z: m.jumaChairZ, yaw: Math.PI },
      tablePos: { x: m.tableX, y: m.chairY + 0.78, z: m.tableZ },
    };
  }

  /** Lazily constructs only the requested interior, disposing any previous one first. */
  load(door: InteriorDoorInfo): void {
    this.unload();
    this.activeDoor = door;
    this.lightModeIdx = 0;
    this.elapsed = 0;

    const root = new THREE.Group();
    root.name = `interior_${door.id}`;
    this.activeGroup = root;
    this.group.add(root);

    const cx = (door.insideBounds.minX + door.insideBounds.maxX) * 0.5;
    const cz = (door.insideBounds.minZ + door.insideBounds.maxZ) * 0.5;
    const fy = door.floorY;

    switch (door.id) {
      case 'fortis_office':
        this.buildFortisOfficeLobby(root, door, cx, fy, cz);
        break;
      case 'westgate_mall':
        this.buildWestgateMallAtrium(root, door, cx, fy, cz);
        break;
      case 'kilimani_apartment':
        this.buildKilimaniApartment(root, door, cx, fy, cz);
        break;
      case 'pwani_hotel':
        this.buildPwaniHotel(root, door, cx, fy, cz);
        break;
      case 'kibo_lobby':
        this.buildKiboLobby(root, door, cx, fy, cz);
        break;
      case 'kitchen_interior':
        this.buildAminasKitchen(root, door, cx, fy, cz);
        break;
      case 'duka_interior':
        this.buildBriansDuka(root, door, cx, fy, cz);
        break;
      case 'pwani_cafe':
        this.buildPwaniCafe(root, door, cx, fy, cz);
        break;
      case 'station_cafe':
        this.buildStationCafe(root, door, cx, fy, cz);
        break;
      case 'juma_bedsitter':
        this.buildJumaBedsitter(root, door, cx, fy, cz);
        break;
      case 'juma_studio':
        this.buildJumaStudio(root, door, cx, fy, cz);
        break;
      case 'juma_executive_loft':
        this.buildJumaExecutiveLoft(root, door, cx, fy, cz);
        break;
      case 'mji_central_bank':
        this.buildCentralBankInterior(root, door, cx, fy, cz);
        break;
      case 'civic_police_annex':
        this.buildCivicPoliceAnnexInterior(root, door, cx, fy, cz);
        break;
      case 'upper_hill_hospital':
        this.buildHospitalInterior(root, door, cx, fy, cz);
        break;
      case 'parliament_hall':
        this.buildParliamentHallInterior(root, door, cx, fy, cz);
        break;
      case 'university_hall':
        this.buildUniversityHallInterior(root, door, cx, fy, cz);
        break;
      case 'benga_terrace':
        this.buildBengaTerraceInterior(root, door, cx, fy, cz);
        break;
      case 'central_station_concourse':
        this.buildStationConcourseInterior(root, door, cx, fy, cz);
        break;
      case 'mkia_terminal':
        this.buildAirportTerminalInterior(root, door, cx, fy, cz);
        break;
      case 'savanna_hotel':
        this.buildSavannaHotelInterior(root, door, cx, fy, cz);
        break;
      case 'prism_mbele_office':
        this.buildPrismMbeleOfficeInterior(root, door, cx, fy, cz);
        break;
      case 'national_museum':
        this.buildNationalMuseumInterior(root, door, cx, fy, cz);
        break;
    }

    this.applyLightMode();
  }

  /** Smooth floor height inside active interior (supports Westgate Mall's walkable 2nd-level stairs!). */
  getFloorYAt(x: number, z: number): number {
    if (!this.activeDoor) return -40;
    const fy = this.activeDoor.floorY;
    if (this.activeDoor.id === 'westgate_mall') {
      const lx = x - 500;
      const lz = z;
      // Central-north grand staircase rising south (-1.4) -> north (-8.2) from fy to fy + 3.8
      if (lx >= -2.55 && lx <= 2.55 && lz <= -1.2 && lz >= -8.4) {
        const t = THREE.MathUtils.clamp((-1.2 - lz) / 7.0, 0, 1);
        return fy + t * 3.8;
      }
      // Upper mezzanine walkway deck (north balcony, west balcony, east balcony)
      if (lz < -8.2 || Math.abs(lx) > 10.2) {
        // Only treat as upper deck if caller checks from ramp/mezzanine; PlayerController passes currentY via resolveY
        return fy + 3.8;
      }
    }
    return fy;
  }

  /** Height-aware floor sampler so player can walk BOTH underneath AND on top of Westgate Mall balconies! */
  getFloorYForPlayer(x: number, z: number, currentY: number): number {
    if (!this.activeDoor) return -40;
    const fy = this.activeDoor.floorY;
    if (this.activeDoor.id !== 'westgate_mall') return fy;

    const lx = x - 500;
    const lz = z;
    // Stair ramp zone (accessible from bottom or top)
    if (lx >= -2.45 && lx <= 2.45 && lz <= -1.2 && lz >= -8.35) {
      const t = THREE.MathUtils.clamp((-1.2 - lz) / 7.0, 0, 1);
      return fy + t * 3.8;
    }
    // If already elevated past mid-stair, support full U-shaped upper mezzanine deck
    if (currentY > fy + 2.1) {
      if (lz <= -8.15 || lx <= -10.05 || lx >= 10.05) {
        return fy + 3.8;
      }
    }
    return fy;
  }

  /**
   * Resolves player horizontal circle collision inside the active interior:
   * handles perimeter bounds, solid interior walls & furniture, dynamic closed hinged doors,
   * and Westgate Mall 2nd-floor glass guardrails! Zero allocations.
   */
  resolveCollision(
    x: number,
    z: number,
    y: number,
    radius: number,
    out: { x: number; z: number; hitNormalX: number; hitNormalZ: number }
  ): boolean {
    if (!this.activeDoor) {
      out.x = x;
      out.z = z;
      out.hitNormalX = 0;
      out.hitNormalZ = 0;
      return false;
    }
    const b = this.activeDoor.insideBounds;
    const isUpperMall =
      this.activeDoor.id === 'westgate_mall' && y > this.activeDoor.floorY + 2.2;

    const colSys = isUpperMall ? this.upperCollisions : this.collisions;
    const hit = colSys.resolveCircleInBounds(x, z, radius, b, _colTmp);
    let rx = _colTmp.x;
    let rz = _colTmp.z;
    let nx = _colTmp.hitNormalX;
    let nz = _colTmp.hitNormalZ;
    let anyHit = hit;

    // Closed hinged interior doors act as solid obstacles until opened!
    const rSq = radius * radius;
    for (let i = 0; i < this.hingedDoors.length; i++) {
      const hd = this.hingedDoors[i];
      if (hd.openT > 0.45) continue;
      const c = hd.collider;
      if (
        rx + radius < c.minX ||
        rx - radius > c.maxX ||
        rz + radius < c.minZ ||
        rz - radius > c.maxZ
      ) {
        continue;
      }
      const cx = rx < c.minX ? c.minX : rx > c.maxX ? c.maxX : rx;
      const cz = rz < c.minZ ? c.minZ : rz > c.maxZ ? c.maxZ : rz;
      const dx = rx - cx;
      const dz = rz - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < rSq) {
        anyHit = true;
        if (dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const push = radius - d;
          rx += (dx / d) * push;
          rz += (dz / d) * push;
          nx += dx / d;
          nz += dz / d;
        } else {
          rz = c.maxZ + radius;
          nz += 1;
        }
      }
    }

    // Clamp cleanly inside interior bounds
    rx = THREE.MathUtils.clamp(rx, b.minX + 0.12, b.maxX - 0.12);
    rz = THREE.MathUtils.clamp(rz, b.minZ + 0.12, b.maxZ - 0.12);

    out.x = rx;
    out.z = rz;
    out.hitNormalX = nx;
    out.hitNormalZ = nz;
    return anyHit;
  }

  /** Cycles room lighting between Bright Day -> Warm Executive -> Evening Lounge. */
  cycleLights(): string {
    this.lightModeIdx = (this.lightModeIdx + 1) % LIGHT_MODE_NAMES.length;
    this.applyLightMode();
    return LIGHT_MODE_NAMES[this.lightModeIdx];
  }

  private applyLightMode(): void {
    const scale = LIGHT_MODE_SCALES[this.lightModeIdx];
    for (const entry of this.lights) {
      entry.light.intensity = entry.baseIntensity * scale;
      if (entry.light instanceof THREE.PointLight) {
        const col =
          this.lightModeIdx === 0
            ? entry.brightColor
            : this.lightModeIdx === 1
            ? entry.warmColor
            : entry.dimColor;
        if (col) entry.light.color.copy(col);
      }
    }
    const emScale = this.lightModeIdx === 0 ? 1.0 : this.lightModeIdx === 1 ? 0.78 : 0.42;
    for (const e of this.emissives) {
      e.mat.emissiveIntensity = e.baseIntensity * emScale;
    }
  }

  /** Toggles an animated hinged interior room door and returns its new open state. */
  toggleHingedDoor(doorKey: string): boolean | null {
    const hd = this.hingedDoors.find((d) => d.key === doorKey);
    if (!hd) return null;
    hd.isOpen = !hd.isOpen;
    return hd.isOpen;
  }

  getInteractableById(id: string): InteriorInteractable | null {
    return this.interactables.find((it) => it.id === id) ?? null;
  }

  /** Finds closest interactive indoor prop (light switch, chair, sofa, hinged door, counter, exit). */
  findNearestInteraction(playerPos: THREE.Vector3): NearbyInteraction | null {
    if (!this.activeDoor) return null;
    let best: InteriorInteractable | null = null;
    let bestDist = Infinity;

    for (let i = 0; i < this.interactables.length; i++) {
      const it = this.interactables[i];
      if (Math.abs(playerPos.y - it.y) > 2.2) continue;
      const d = Math.hypot(playerPos.x - it.x, playerPos.z - it.z);
      if (d <= it.radius && d < bestDist) {
        best = it;
        bestDist = d;
      }
    }

    if (best) {
      if (best.action.type === 'exit') {
        return {
          kind: 'exit_interior',
          id: this.activeDoor.id,
          label: best.label,
          sublabel: best.sublabel,
          distance: bestDist,
        };
      }
      return {
        kind: 'interior_prop',
        id: best.id,
        label: best.getLabel ? best.getLabel() : best.label,
        sublabel: best.sublabel,
        distance: bestDist,
      };
    }

    return null;
  }

  /** Finds closest AFI-capable indoor NPC for full spoken & AI dialogue. */
  findNearestNpc(playerPos: THREE.Vector3, maxDist = 3.2): NearbyInteraction | null {
    if (!this.activeDoor) return null;
    let bestNpc: IndoorNpcAgent | null = null;
    let bestDist = maxDist;
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      if (Math.abs(playerPos.y - n.y) > 2.0) continue;
      const d = Math.hypot(playerPos.x - n.x, playerPos.z - n.z);
      if (d < bestDist) {
        bestDist = d;
        bestNpc = n;
      }
    }
    if (!bestNpc) return null;
    return {
      kind: 'npc',
      id: bestNpc.afiNpcId,
      label: `Talk to ${bestNpc.name}`,
      sublabel: bestNpc.role,
      distance: bestDist,
    };
  }

  getNpcGreetingById(interactionId: string): { name: string; role: string; text: string } | null {
    if (!interactionId.startsWith('npc_greet_')) return null;
    const rawId = interactionId.slice('npc_greet_'.length);
    const npc = this.npcs.find((n) => n.id === rawId);
    if (!npc) return null;
    npc.rig.triggerWave();
    return { name: npc.name, role: npc.role, text: npc.greeting };
  }

  /** Animates hinged interior doors, indoor NPC collision-aware waypoint walking/seating/talking, embers, and fountain. */
  update(dt: number, playerPos: THREE.Vector3, dialogueSpeakingAmp = 0): void {
    if (!this.activeDoor || dt <= 0) return;
    this.elapsed += dt;

    // 1. Smoothly swing hinged interior doors
    for (let i = 0; i < this.hingedDoors.length; i++) {
      const hd = this.hingedDoors[i];
      const target = hd.isOpen ? 1 : 0;
      hd.openT = THREE.MathUtils.damp(hd.openT, target, 8.5, dt);
      hd.pivot.rotation.y = THREE.MathUtils.lerp(hd.closedYaw, hd.openYaw, hd.openT);
    }

    // 2. Subtle animated details (nyama choma hearth embers, mall fountain shimmer)
    if (this.emberMat) {
      this.emberMat.emissiveIntensity = 1.45 + Math.sin(this.elapsed * 5.2) * 0.25 + Math.cos(this.elapsed * 8.7) * 0.14;
    }
    if (this.fountainWater) {
      this.fountainWater.position.y = this.activeDoor.floorY + 0.56 + Math.sin(this.elapsed * 2.8) * 0.02;
    }

    if (this.malikCafeActor) {
      const m = this.malikCafeActor;
      m.rig.root.position.set(m.chairX, m.chairY, m.chairZ);
      m.rig.root.rotation.y = m.yaw;
      if (this.malikCafeSceneState.active) {
        m.rig.update(
          dt,
          'seated_talk',
          this.malikCafeSceneState.speaking ? 1 : 0.08,
          this.malikCafeSceneState.speaking ? this.malikCafeSceneState.amp : 0,
          0,
          0,
          0,
          this.malikCafeSceneState.expression
        );
      } else {
        m.rig.update(dt, 'seated_talk', 0.1, 0, 0, 0, 0, 'warm');
      }
    }

    // 3. Indoor NPCs: active dialogue facing/lip-sync, seated poses, collision-safe waypoint patrol & stuck recovery
    const bounds = this.activeDoor.insideBounds;
    const isUpperMall = (y: number) =>
      this.activeDoor?.id === 'westgate_mall' && y > this.activeDoor.floorY + 2.2;

    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      const curWp = n.waypoints[n.wpIdx];
      const isSeatedStop = Boolean(curWp?.sit) && (n.waypoints.length <= 1 || n.pauseTimer > 0);
      const isInDialogue =
        this.activeDialogueNpcId !== null &&
        (n.afiNpcId === this.activeDialogueNpcId || n.id === this.activeDialogueNpcId);

      if (isInDialogue) {
        if (!isSeatedStop) {
          const faceP = Math.atan2(playerPos.x - n.x, playerPos.z - n.z);
          let diff = ((faceP - n.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          n.yaw += diff * (1 - Math.exp(-8.5 * dt));
        } else if (curWp?.lookYaw !== undefined) {
          let diff = ((curWp.lookYaw - n.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          n.yaw += diff * (1 - Math.exp(-6 * dt));
        }
        n.rig.root.position.set(n.x, n.y, n.z);
        n.rig.root.rotation.y = n.yaw;
        n.rig.update(
          dt,
          isSeatedStop ? 'seated_talk' : 'talk',
          dialogueSpeakingAmp > 0.04 ? 0.65 : 0.1,
          dialogueSpeakingAmp,
          0,
          0,
          0,
          'warm'
        );
        continue;
      }

      if (n.waypoints.length <= 1) {
        const distP = Math.hypot(playerPos.x - n.x, playerPos.z - n.z);
        const baseYaw = curWp?.lookYaw ?? n.yaw;
        let goalYaw = baseYaw;
        if (!isSeatedStop && distP < 4.5 && Math.abs(playerPos.y - n.y) < 1.8) {
          goalYaw = Math.atan2(playerPos.x - n.x, playerPos.z - n.z);
        }
        let diff = ((goalYaw - n.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        n.yaw += diff * (1 - Math.exp(-4.5 * dt));
        n.rig.root.position.set(n.x, n.y, n.z);
        n.rig.root.rotation.y = n.yaw;
        n.rig.update(dt, isSeatedStop ? 'sit' : 'idle', 0, 0);
        continue;
      }

      // Pause politely if player stands right in front
      const pDist = Math.hypot(playerPos.x - n.x, playerPos.z - n.z);
      if (pDist < 1.35 && Math.abs(playerPos.y - n.y) < 1.5 && !isSeatedStop) {
        const faceP = Math.atan2(playerPos.x - n.x, playerPos.z - n.z);
        let diff = ((faceP - n.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        n.yaw += diff * (1 - Math.exp(-6 * dt));
        n.rig.root.rotation.y = n.yaw;
        n.rig.update(dt, 'idle', 0, 0);
        continue;
      }

      if (n.pauseTimer > 0) {
        n.pauseTimer -= dt;
        if (curWp?.lookYaw !== undefined) {
          let diff = ((curWp.lookYaw - n.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          n.yaw += diff * (1 - Math.exp(-4 * dt));
        }
        n.rig.root.position.set(n.x, n.y, n.z);
        n.rig.root.rotation.y = n.yaw;
        n.rig.update(dt, isSeatedStop ? 'sit' : 'idle', 0, 0);
        continue;
      }

      const nextIdx = (n.wpIdx + 1) % n.waypoints.length;
      const target = n.waypoints[nextIdx];
      const dx = target.x - n.x;
      const dz = target.z - n.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.24) {
        n.x = target.x;
        n.z = target.z;
        if (target.y !== undefined) n.y = target.y;
        n.wpIdx = nextIdx;
        n.pauseTimer = target.pauseSec;
        n.stuckTimer = 0;
        n.rig.root.position.set(n.x, n.y, n.z);
        n.rig.update(dt, target.sit ? 'sit' : 'idle', 0, 0);
      } else {
        const step = Math.min(dist, n.speed * dt);
        const wantX = n.x + (dx / dist) * step;
        const wantZ = n.z + (dz / dist) * step;
        const colSys = isUpperMall(n.y) ? this.upperCollisions : this.collisions;
        if (!target.sit) {
          colSys.resolveCircleInBounds(wantX, wantZ, 0.34, bounds, _colTmp);
          const moved = Math.hypot(_colTmp.x - n.x, _colTmp.z - n.z);
          n.x = _colTmp.x;
          n.z = _colTmp.z;
          if (moved < step * 0.18) {
            n.stuckTimer += dt;
            if (n.stuckTimer > 1.2) {
              n.wpIdx = nextIdx;
              n.pauseTimer = Math.max(1.2, target.pauseSec * 0.5);
              n.stuckTimer = 0;
            }
          } else {
            n.stuckTimer = 0;
          }
        } else {
          n.x = wantX;
          n.z = wantZ;
        }
        if (target.y !== undefined) {
          n.y = THREE.MathUtils.lerp(n.y, target.y, step / dist);
        }
        const goalYaw = Math.atan2(dx, dz);
        let diff = ((goalYaw - n.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        n.yaw += diff * (1 - Math.exp(-7 * dt));
        n.rig.root.position.set(n.x, n.y, n.z);
        n.rig.root.rotation.y = n.yaw;
        n.rig.update(dt, 'walk', n.speed / 3.8, 0);
      }
    }
  }

  dispose(): void {
    this.unload();
  }

  // ==================== SHARED TRACKING & PROP HELPERS ====================

  private track<T extends { dispose: () => void }>(res: T): T {
    this.disposables.push(res);
    return res;
  }

  private mat(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    return this.track(new THREE.MeshStandardMaterial(params));
  }

  private box(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    castShadow = false,
    receiveShadow = false
  ): THREE.Mesh {
    const m = new THREE.Mesh(this.track(new THREE.BoxGeometry(w, h, d)), material);
    m.position.set(x, y, z);
    m.castShadow = this.enableShadows && castShadow;
    m.receiveShadow = this.enableShadows && receiveShadow;
    parent.add(m);
    return m;
  }

  private cyl(
    parent: THREE.Object3D,
    rt: number,
    rb: number,
    h: number,
    segs: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number
  ): THREE.Mesh {
    const m = new THREE.Mesh(this.track(new THREE.CylinderGeometry(rt, rb, h, segs)), material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  private addRoomLight(
    parent: THREE.Object3D,
    colorHex: number,
    intensity: number,
    distance: number,
    x: number,
    y: number,
    z: number,
    warmHex = 0xffcf94,
    dimHex = 0xffa857
  ): THREE.PointLight {
    const l = new THREE.PointLight(colorHex, intensity, distance, 1.35);
    l.position.set(x, y, z);
    parent.add(l);
    this.lights.push({
      light: l,
      baseIntensity: intensity,
      brightColor: new THREE.Color(colorHex),
      warmColor: new THREE.Color(warmHex),
      dimColor: new THREE.Color(dimHex),
    });
    return l;
  }

  private addHemi(parent: THREE.Object3D, sky: number, ground: number, intensity: number): void {
    const h = new THREE.HemisphereLight(sky, ground, intensity);
    parent.add(h);
    this.lights.push({ light: h, baseIntensity: intensity });
  }

  private addLightSwitch(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    wallFacing: 'north' | 'south' | 'east' | 'west',
    roomName: string
  ): void {
    const plateMat = this.mat({ color: 0xe5e7eb, roughness: 0.3, metalness: 0.2 });
    const ledMat = this.mat({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    this.emissives.push({ mat: ledMat, baseIntensity: 1.2 });

    const g = new THREE.Group();
    g.position.set(x, y + 1.28, z);
    if (wallFacing === 'north') g.rotation.y = Math.PI;
    else if (wallFacing === 'east') g.rotation.y = Math.PI * 0.5;
    else if (wallFacing === 'west') g.rotation.y = -Math.PI * 0.5;
    this.box(g, 0.18, 0.24, 0.03, plateMat, 0, 0, 0);
    this.box(g, 0.05, 0.08, 0.04, this.mat({ color: 0x1f2937, roughness: 0.4 }), -0.03, 0.02, 0.01);
    this.box(g, 0.05, 0.08, 0.04, this.mat({ color: 0x1f2937, roughness: 0.4 }), 0.03, 0.02, 0.01);
    this.box(g, 0.1, 0.018, 0.035, ledMat, 0, -0.07, 0.01);
    parent.add(g);

    this.interactables.push({
      id: `light_switch_${roomName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
      x,
      y,
      z,
      radius: 1.9,
      label: 'Toggle Lights',
      sublabel: roomName,
      shortTag: 'Lights',
      action: { type: 'light_switch' },
      getLabel: () => `Lights · ${LIGHT_MODE_NAMES[this.lightModeIdx]}`,
    });
  }

  private addExitPortal(
    parent: THREE.Object3D,
    door: InteriorDoorInfo,
    x: number,
    fy: number,
    wallZ: number,
    width = 2.8,
    accentHex?: string
  ): void {
    const frameMat = this.mat({ color: 0x1c222b, roughness: 0.32, metalness: 0.65 });
    const glassMat = this.mat({
      color: 0xcbe8f5,
      emissive: 0x8ec5e0,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.72,
    });
    const matTex = createSignTexture(
      this.maxAniso,
      '#1e293b',
      'EXIT',
      'TO STREET',
      '#f8fafc',
      accentHex || door.accentColor,
      256,
      128
    );
    this.track(matTex);

    // Door frame + backlit glazed exit doors
    this.box(parent, width + 0.28, 0.18, 0.24, frameMat, x, fy + 2.62, wallZ - 0.08);
    this.box(parent, 0.14, 2.62, 0.24, frameMat, x - width * 0.5 - 0.07, fy + 1.31, wallZ - 0.08);
    this.box(parent, 0.14, 2.62, 0.24, frameMat, x + width * 0.5 + 0.07, fy + 1.31, wallZ - 0.08);
    this.box(parent, width * 0.48, 2.48, 0.06, glassMat, x - width * 0.25, fy + 1.24, wallZ - 0.06);
    this.box(parent, width * 0.48, 2.48, 0.06, glassMat, x + width * 0.25, fy + 1.24, wallZ - 0.06);
    // Steel handles
    const steel = this.mat({ color: 0xd1d5db, roughness: 0.22, metalness: 0.85 });
    this.box(parent, 0.04, 0.65, 0.09, steel, x - 0.14, fy + 1.12, wallZ - 0.12);
    this.box(parent, 0.04, 0.65, 0.09, steel, x + 0.14, fy + 1.12, wallZ - 0.12);

    // Glowing overhead green EXIT sign
    const exitSignTex = createSignTexture(
      this.maxAniso,
      '#064e3b',
      'EXIT',
      '',
      '#d1fae5',
      '#34d399',
      256,
      96
    );
    this.track(exitSignTex);
    const exitSignMat = this.mat({
      map: exitSignTex,
      emissive: 0x34d399,
      emissiveMap: exitSignTex,
      emissiveIntensity: 0.85,
      roughness: 0.3,
    });
    this.box(parent, 0.92, 0.34, 0.09, exitSignMat, x, fy + 2.95, wallZ - 0.14);

    // Floor welcome/exit mat
    this.box(
      parent,
      2.2,
      0.025,
      1.1,
      this.mat({ map: matTex, roughness: 0.88 }),
      x,
      fy + 0.014,
      wallZ - 0.8
    );

    this.interactables.push({
      id: `exit_${door.id}`,
      x,
      y: fy,
      z: wallZ - 0.95,
      radius: 2.15,
      label: 'Exit to Street',
      sublabel: door.name,
      shortTag: 'Exit',
      action: { type: 'exit' },
    });
  }

  private addHingedDoor(
    parent: THREE.Object3D,
    key: string,
    labelName: string,
    hingeX: number,
    fy: number,
    hingeZ: number,
    width: number,
    height: number,
    orientation: 'along_x' | 'along_z',
    swingSign: 1 | -1,
    style: 'wood' | 'glass' | 'carved_teak',
    startOpen = false
  ): void {
    const pivot = new THREE.Group();
    pivot.position.set(hingeX, fy, hingeZ);
    parent.add(pivot);

    const frameMat = this.mat({
      color: style === 'glass' ? 0x1e252e : style === 'carved_teak' ? 0x4b2b16 : 0x5c3820,
      roughness: style === 'glass' ? 0.3 : 0.65,
      metalness: style === 'glass' ? 0.65 : 0.08,
    });
    const handleMat = this.mat({ color: style === 'carved_teak' ? 0xd4a44a : 0xd1d5db, roughness: 0.25, metalness: 0.85 });

    if (style === 'glass') {
      const gMat = this.mat({
        color: 0xaad8e6,
        roughness: 0.1,
        metalness: 0.2,
        transparent: true,
        opacity: 0.42,
      });
      this.box(pivot, width - 0.08, height - 0.08, 0.04, gMat, width * 0.5, height * 0.5, 0);
      this.box(pivot, width, 0.08, 0.07, frameMat, width * 0.5, 0.04, 0);
      this.box(pivot, width, 0.08, 0.07, frameMat, width * 0.5, height - 0.04, 0);
      this.box(pivot, 0.06, height, 0.07, frameMat, 0.03, height * 0.5, 0);
      this.box(pivot, 0.06, height, 0.07, frameMat, width - 0.03, height * 0.5, 0);
      this.box(pivot, 0.03, 0.58, 0.14, handleMat, width - 0.14, 1.08, 0);
    } else {
      const woodTex = createRichWoodTexture(
        this.maxAniso,
        style === 'carved_teak' ? '#6d3e1e' : '#804d2a',
        '#3d200e',
        '#a66a3c'
      );
      this.track(woodTex);
      const leafMat = this.mat({ map: woodTex, roughness: 0.58, metalness: 0.06 });
      this.box(pivot, width, height, 0.07, leafMat, width * 0.5, height * 0.5, 0);
      // Recessed raised panel mouldings
      this.box(pivot, width * 0.68, height * 0.34, 0.09, frameMat, width * 0.5, height * 0.72, 0);
      this.box(pivot, width * 0.68, height * 0.34, 0.09, frameMat, width * 0.5, height * 0.28, 0);
      this.box(pivot, 0.12, 0.04, 0.16, handleMat, width - 0.14, 1.0, 0);
    }

    const closedYaw = orientation === 'along_x' ? 0 : -Math.PI * 0.5;
    const openYaw = closedYaw + swingSign * (Math.PI * 0.48);
    pivot.rotation.y = startOpen ? openYaw : closedYaw;

    const midX = orientation === 'along_x' ? hingeX + width * 0.5 : hingeX;
    const midZ = orientation === 'along_z' ? hingeZ + width * 0.5 : hingeZ;
    const collider =
      orientation === 'along_x'
        ? { minX: hingeX, maxX: hingeX + width, minZ: hingeZ - 0.14, maxZ: hingeZ + 0.14 }
        : { minX: hingeX - 0.14, maxX: hingeX + 0.14, minZ: hingeZ, maxZ: hingeZ + width };

    const entry: HingedInteriorDoor = {
      key,
      pivot,
      closedYaw,
      openYaw,
      isOpen: startOpen,
      openT: startOpen ? 1 : 0,
      collider,
    };
    this.hingedDoors.push(entry);

    this.interactables.push({
      id: `hdoor_${key}`,
      x: midX,
      y: fy,
      z: midZ,
      radius: 1.85,
      label: `Open ${labelName}`,
      sublabel: 'Interior Door',
      shortTag: 'Door',
      action: { type: 'door_toggle', doorKey: key },
      getLabel: () => `${entry.isOpen ? 'Close' : 'Open'} ${labelName}`,
    });
  }

  private addPottedTree(
    parent: THREE.Object3D,
    x: number,
    fy: number,
    z: number,
    scale = 1.0,
    potColor = 0xd6cfc4,
    addCollider = false
  ): void {
    const g = new THREE.Group();
    g.position.set(x, fy, z);
    const potMat = this.mat({ color: potColor, roughness: 0.62 });
    const soilMat = this.mat({ color: 0x3b2a1d, roughness: 0.95 });
    const barkMat = this.mat({ color: 0x5c422c, roughness: 0.88 });
    const leafDark = this.mat({ color: 0x2f6b35, roughness: 0.68 });
    const leafBright = this.mat({ color: 0x4f8e3f, roughness: 0.62 });

    this.cyl(g, 0.34 * scale, 0.25 * scale, 0.52 * scale, 12, potMat, 0, 0.26 * scale, 0);
    this.cyl(g, 0.31 * scale, 0.31 * scale, 0.04 * scale, 12, soilMat, 0, 0.51 * scale, 0);

    // Multi-stemmed ficus / indoor olive trunk
    const stems = [
      { tx: 0, tz: 0, h: 1.55, rx: 0.05, rz: -0.06 },
      { tx: 0.08, tz: 0.04, h: 1.28, rx: 0.14, rz: 0.18 },
      { tx: -0.07, tz: -0.05, h: 1.18, rx: -0.16, rz: -0.14 },
    ];
    for (let i = 0; i < stems.length; i++) {
      const s = stems[i];
      const trunk = this.cyl(
        g,
        0.024 * scale,
        0.042 * scale,
        s.h * scale,
        7,
        barkMat,
        s.tx * scale,
        (0.48 + s.h * 0.5) * scale,
        s.tz * scale
      );
      trunk.rotation.set(s.rx, 0, s.rz);
    }

    // Layered organic foliage puffs
    const puffs = [
      { px: 0, py: 2.02, pz: 0, r: 0.42, bright: true },
      { px: -0.34, py: 1.72, pz: 0.18, r: 0.36, bright: false },
      { px: 0.36, py: 1.66, pz: -0.14, r: 0.34, bright: true },
      { px: 0.14, py: 1.48, pz: 0.32, r: 0.32, bright: false },
      { px: -0.18, py: 1.44, pz: -0.30, r: 0.30, bright: true },
      { px: 0.22, py: 2.18, pz: 0.14, r: 0.28, bright: true },
      { px: -0.24, py: 1.98, pz: -0.16, r: 0.27, bright: false },
    ];
    for (const pf of puffs) {
      const sp = new THREE.Mesh(
        this.track(new THREE.IcosahedronGeometry(pf.r * scale, 1)),
        pf.bright ? leafBright : leafDark
      );
      sp.position.set(pf.px * scale, pf.py * scale, pf.pz * scale);
      sp.scale.set(1.15, 0.78, 1.05);
      g.add(sp);
    }

    parent.add(g);
    if (addCollider) {
      this.collisions.addBox(`plant_${x}_${z}`, x, z, 0.72 * scale, 0.72 * scale, 2.0, 'prop');
    }
  }

  private addIndoorNpc(
    parent: THREE.Object3D,
    cfg: {
      id: string;
      afiNpcId?: string;
      name: string;
      role: string;
      greeting: string;
      appearance: CharacterAppearance;
      waypoints: IndoorNpcWaypoint[];
      speed?: number;
      defaultY: number;
    }
  ): void {
    const rig = new CharacterRig(cfg.appearance, this.contactShadowTex, false);
    const first = cfg.waypoints[0];
    const startY = first.y ?? cfg.defaultY;
    const startYaw = first.lookYaw ?? 0;
    rig.root.position.set(first.x, startY, first.z);
    rig.root.rotation.set(0, startYaw, 0);
    rig.update(0.016, first.sit ? 'sit' : 'idle', 0, 0);
    parent.add(rig.root);
    this.npcs.push({
      id: cfg.id,
      afiNpcId: cfg.afiNpcId ?? cfg.id,
      name: cfg.name,
      role: cfg.role,
      greeting: cfg.greeting,
      rig,
      waypoints: cfg.waypoints,
      wpIdx: 0,
      pauseTimer: first.pauseSec,
      stuckTimer: 0,
      speed: cfg.speed ?? 1.45,
      x: first.x,
      y: startY,
      z: first.z,
      yaw: startYaw,
    });
  }

  private addCatalogIndoorNpc(
    parent: THREE.Object3D,
    npcId: string,
    defaultY: number,
    waypoints: IndoorNpcWaypoint[],
    speed = 1.2
  ): void {
    const specialist = getIndoorSpecialistById(npcId);
    if (specialist) {
      this.addIndoorNpc(parent, {
        id: specialist.id,
        afiNpcId: specialist.id,
        name: specialist.name,
        role: specialist.occupation,
        greeting: specialist.greeting,
        appearance: specialist.appearance,
        waypoints,
        speed,
        defaultY,
      });
      return;
    }
    const cast = getNpcById(npcId);
    if (cast) {
      this.addIndoorNpc(parent, {
        id: cast.id,
        afiNpcId: cast.id,
        name: cast.name,
        role: cast.occupation,
        greeting: cast.greeting,
        appearance: cast.appearance,
        waypoints,
        speed,
        defaultY,
      });
    }
  }

  private addWallArt(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY: number,
    bg: string,
    ink: string,
    accent: string
  ): void {
    const tex = createMudclothPatternTexture(this.maxAniso, bg, ink, accent, 1, 1);
    this.track(tex);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this.box(g, w + 0.1, h + 0.1, 0.04, this.mat({ color: 0x261d17, roughness: 0.45 }), 0, 0, 0);
    this.box(g, w, h, 0.05, this.mat({ map: tex, roughness: 0.72 }), 0, 0, 0.01);
    parent.add(g);
  }

  private addPendantLamp(
    parent: THREE.Object3D,
    x: number,
    ceilY: number,
    z: number,
    dropLen: number,
    shadeColor: number,
    glowColor = 0xffe4b0,
    radius = 0.24
  ): void {
    const cordMat = this.mat({ color: 0x1f242b, roughness: 0.6 });
    const shadeMat = this.mat({ color: shadeColor, roughness: 0.45, metalness: 0.3 });
    const bulbMat = this.mat({
      color: glowColor,
      emissive: glowColor,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    this.emissives.push({ mat: bulbMat, baseIntensity: 1.5 });
    this.cyl(parent, 0.012, 0.012, dropLen, 6, cordMat, x, ceilY - dropLen * 0.5, z);
    this.cyl(parent, radius * 0.45, radius, 0.22, 12, shadeMat, x, ceilY - dropLen - 0.1, z);
    const bulb = new THREE.Mesh(this.track(new THREE.SphereGeometry(radius * 0.42, 10, 8)), bulbMat);
    bulb.position.set(x, ceilY - dropLen - 0.2, z);
    parent.add(bulb);
  }

  private addSofa(
    parent: THREE.Object3D,
    x: number,
    fy: number,
    z: number,
    length: number,
    rotY: number,
    leatherColor: number,
    pillowTex: THREE.Texture | null,
    id: string,
    label: string,
    sublabel: string,
    registerCollision = true
  ): void {
    const g = new THREE.Group();
    g.position.set(x, fy, z);
    g.rotation.y = rotY;

    const leather = this.mat({ color: leatherColor, roughness: 0.36, metalness: 0.08 });
    const legMat = this.mat({ color: 0x151517, roughness: 0.3, metalness: 0.75 });
    const d = 0.94;

    // Metal frame legs
    this.box(g, 0.05, 0.16, 0.05, legMat, -length * 0.45, 0.08, -d * 0.4);
    this.box(g, 0.05, 0.16, 0.05, legMat, length * 0.45, 0.08, -d * 0.4);
    this.box(g, 0.05, 0.16, 0.05, legMat, -length * 0.45, 0.08, d * 0.4);
    this.box(g, 0.05, 0.16, 0.05, legMat, length * 0.45, 0.08, d * 0.4);

    // Base plinth + segmented plush cushions
    this.box(g, length, 0.18, d, leather, 0, 0.25, 0, true, true);
    const seats = Math.max(2, Math.round(length / 0.95));
    const sw = (length - 0.34) / seats;
    for (let i = 0; i < seats; i++) {
      const sx = -length * 0.5 + 0.17 + sw * (i + 0.5);
      this.box(g, sw - 0.04, 0.14, d - 0.18, leather, sx, 0.41, 0.05);
      this.box(g, sw - 0.06, 0.42, 0.18, leather, sx, 0.66, -d * 0.33);
    }
    // Backrest shell & padded side armrests
    this.box(g, length, 0.68, 0.14, leather, 0, 0.52, -d * 0.44);
    this.box(g, 0.16, 0.48, d, leather, -length * 0.5 + 0.08, 0.48, 0);
    this.box(g, 0.16, 0.48, d, leather, length * 0.5 - 0.08, 0.48, 0);

    // Woven mudcloth / kitenge throw pillows (like Ref 2!)
    if (pillowTex) {
      const pMat = this.mat({ map: pillowTex, roughness: 0.85 });
      const p1 = this.box(g, 0.40, 0.36, 0.13, pMat, -length * 0.32, 0.64, -d * 0.18);
      p1.rotation.set(-0.22, 0.24, 0.08);
      const p2 = this.box(g, 0.40, 0.36, 0.13, pMat, length * 0.28, 0.64, -d * 0.18);
      p2.rotation.set(-0.20, -0.26, -0.06);
      // Center leather bolster cushion
      const p3 = this.box(g, 0.44, 0.42, 0.14, leather, 0, 0.67, -d * 0.21);
      p3.rotation.set(-0.18, 0.06, 0);
    }

    parent.add(g);

    const cos = Math.abs(Math.cos(rotY));
    const sin = Math.abs(Math.sin(rotY));
    if (registerCollision) {
      this.collisions.addBox(
        `sofa_${id}`,
        x,
        z,
        length * cos + d * sin,
        length * sin + d * cos,
        0.9,
        'prop'
      );
    }

    // Forward direction (+Z in local sofa space)
    const fx = Math.sin(rotY);
    const fz = Math.cos(rotY);
    this.interactables.push({
      id: `sit_${id}`,
      x: x + fx * 0.72,
      y: fy,
      z: z + fz * 0.72,
      radius: 1.75,
      label: `Sit on ${label}`,
      sublabel,
      shortTag: 'Sit',
      action: {
        type: 'sit',
        x: x + fx * 0.08,
        y: fy + 0.02,
        z: z + fz * 0.08,
        yaw: rotY,
        standX: x + fx * 1.15,
        standZ: z + fz * 1.15,
        label,
      },
    });
  }

  private addDiningSet(
    parent: THREE.Object3D,
    x: number,
    fy: number,
    z: number,
    id: string,
    sublabel: string,
    woodMat: THREE.Material,
    cushionMat: THREE.Material,
    metalMat: THREE.Material,
    sittable = true
  ): void {
    // Table top + pedestal
    this.box(parent, 1.32, 0.06, 0.88, woodMat, x, fy + 0.76, z);
    this.cyl(parent, 0.06, 0.07, 0.72, 8, metalMat, x, fy + 0.38, z);
    this.box(parent, 0.62, 0.04, 0.48, metalMat, x, fy + 0.02, z);
    // Warm ceramic centerpiece cup & napkin holder
    this.cyl(parent, 0.05, 0.04, 0.11, 8, this.mat({ color: 0xf4ece1, roughness: 0.3 }), x - 0.18, fy + 0.84, z);
    this.cyl(parent, 0.05, 0.04, 0.11, 8, this.mat({ color: 0xd97706, roughness: 0.35 }), x + 0.20, fy + 0.84, z + 0.08);

    // 2 chairs (west & east)
    for (const side of [-1, 1] as const) {
      const cx = x + side * 0.86;
      this.box(parent, 0.44, 0.06, 0.44, cushionMat, cx, fy + 0.46, z);
      this.box(parent, 0.06, 0.48, 0.44, woodMat, cx + side * 0.19, fy + 0.72, z);
      this.box(parent, 0.04, 0.44, 0.04, metalMat, cx - 0.18, fy + 0.22, z - 0.18);
      this.box(parent, 0.04, 0.44, 0.04, metalMat, cx + 0.18, fy + 0.22, z - 0.18);
      this.box(parent, 0.04, 0.44, 0.04, metalMat, cx - 0.18, fy + 0.22, z + 0.18);
      this.box(parent, 0.04, 0.44, 0.04, metalMat, cx + 0.18, fy + 0.22, z + 0.18);
    }

    this.collisions.addBox(`tbl_${id}`, x, z, 1.55, 0.96, 0.85, 'prop');
    if (sittable) {
      this.interactables.push({
        id: `sit_${id}`,
        x: x + 0.95,
        y: fy,
        z: z + 0.55,
        radius: 1.5,
        label: 'Sit at Table',
        sublabel,
        shortTag: 'Sit',
        action: {
          type: 'sit',
          x: x + 0.86,
          y: fy,
          z,
          yaw: -Math.PI * 0.5,
          standX: x + 0.9,
          standZ: z + 0.92,
          label: 'Table',
        },
      });
    }
  }

  // ==================== 1. JACARANDA ONE TOWER (REF PHOTO 2 SHOWCASE!) ====================

  private buildFortisOfficeLobby(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 24.0;
    const D = 17.6;
    const H = 4.85;

    // Warm taupe-sand woven stone/carpet floor (matching Ref 2!)
    const floorTex = createTiledFloorTexture(this.maxAniso, '#b79e82', '#ae9579', '#998064', 4, 7, 5);
    this.track(floorTex);
    const floorMat = this.mat({ map: floorTex, roughness: 0.78, metalness: 0.03 });
    this.box(root, W, 0.2, D, floorMat, cx, fy - 0.1, cz, false, true);

    // Sleek warm-cream corridor stone runner on right side (x = cx + 6.4..11.8)
    const corrTex = createTiledFloorTexture(this.maxAniso, '#ddd3c1', '#d4c9b6', '#bfb4a0', 2, 2, 6);
    this.track(corrTex);
    this.box(root, 5.2, 0.02, D - 0.4, this.mat({ map: corrTex, roughness: 0.35, metalness: 0.06 }), cx + 9.2, fy + 0.01, cz);

    // Signature Reference Photo 2 dramatic geometric gold/bronze & dark-frame triangular coffered ceiling!
    const ceilTex = createTriangularGoldCeilingTexture(this.maxAniso);
    this.track(ceilTex);
    const ceilMat = this.mat({
      map: ceilTex,
      emissive: 0xffc970,
      emissiveMap: ceilTex,
      emissiveIntensity: 0.58,
      roughness: 0.32,
      metalness: 0.48,
    });
    this.emissives.push({ mat: ceilMat, baseIntensity: 0.58 });
    this.box(root, W, 0.18, D, ceilMat, cx, fy + H + 0.09, cz);

    // Real 3D extruded dark-bronze lattice ribs across the ceiling for unmistakable parallax depth!
    const ribMat = this.mat({ color: 0x221912, roughness: 0.32, metalness: 0.72 });
    const brassStripMat = this.mat({
      color: 0xf7d08a,
      emissive: 0xffc86b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    this.emissives.push({ mat: brassStripMat, baseIntensity: 0.9 });
    for (let lx = -W * 0.5 + 1.6; lx <= 6.2; lx += 2.2) {
      this.box(root, 0.09, 0.24, D - 0.2, ribMat, cx + lx, fy + H - 0.12, cz);
    }
    for (let lz = -D * 0.5 + 1.6; lz <= D * 0.5 - 1.2; lz += 2.2) {
      this.box(root, W - 5.4, 0.24, 0.09, ribMat, cx - 2.6, fy + H - 0.12, cz + lz);
    }
    // Signature recessed bronze ceiling beam tracks & linear LED fixtures
    this.box(root, 18.2, 0.14, 0.18, ribMat, cx - 2.6, fy + H - 0.25, cz + 2.4);
    this.box(root, 4.4, 0.04, 0.08, brassStripMat, cx + 1.8, fy + H - 0.33, cz + 2.4);
    this.box(root, 4.4, 0.04, 0.08, brassStripMat, cx - 5.2, fy + H - 0.33, cz + 2.4);

    // Corridor dark acoustic slatted ceiling + recessed warm downlights (Ref 2 right side!)
    const darkCeil = this.mat({ color: 0x2a2521, roughness: 0.72 });
    this.box(root, 5.4, 0.26, D - 0.2, darkCeil, cx + 9.2, fy + H - 0.13, cz);
    const downlightMat = this.mat({ color: 0xfff2d6, emissive: 0xffdfb0, emissiveIntensity: 1.65 });
    this.emissives.push({ mat: downlightMat, baseIntensity: 1.65 });
    for (let lz = -6.8; lz <= 6.8; lz += 2.6) {
      this.cyl(root, 0.11, 0.11, 0.04, 10, downlightMat, cx + 8.6, fy + H - 0.27, cz + lz);
    }

    // Perimeter walls
    const plasterMat = this.mat({ color: 0xeae4da, roughness: 0.72 });
    const darkWallMat = this.mat({ color: 0x1d2024, roughness: 0.35, metalness: 0.45 });
    const mullionMat = this.mat({ color: 0x2b3036, roughness: 0.34, metalness: 0.7 });

    // South wall (entry/exit wall)
    this.box(root, W, H, 0.28, plasterMat, cx, fy + H * 0.5, cz + D * 0.5 + 0.14);
    // North far wall (behind emerald wall & corridor end)
    this.box(root, W, H, 0.28, plasterMat, cx, fy + H * 0.5, cz - D * 0.5 - 0.14);
    // East wall (sleek dark bronze + warm cream office partitions)
    this.box(root, 0.28, H, D, plasterMat, cx + W * 0.5 + 0.14, fy + H * 0.5, cz);
    this.box(root, 0.12, H, 4.2, darkWallMat, cx + W * 0.5 - 0.04, fy + H * 0.5, cz + 6.4);

    // West panoramic floor-to-ceiling sunlit city skyline window (Ref 2 left side!)
    const skylineTex = createSkylineVistaTexture(this.maxAniso, 'city');
    this.track(skylineTex);
    const vistaMat = this.mat({
      map: skylineTex,
      emissive: 0xffffff,
      emissiveMap: skylineTex,
      emissiveIntensity: 0.62,
      roughness: 0.9,
    });
    this.box(root, 0.12, H + 1.2, D + 2.4, vistaMat, cx - W * 0.5 - 1.4, fy + H * 0.5 + 0.2, cz);
    // Thin clear reflective glass pane + crisp black aluminum mullions
    const winGlass = this.mat({
      color: 0xe6f2f8,
      roughness: 0.08,
      metalness: 0.18,
      transparent: true,
      opacity: 0.14,
    });
    this.box(root, 0.04, H - 0.3, D - 0.4, winGlass, cx - W * 0.5 + 0.04, fy + H * 0.5, cz);
    for (let lz = -D * 0.5; lz <= D * 0.5; lz += 2.9) {
      this.box(root, 0.12, H, 0.10, mullionMat, cx - W * 0.5 + 0.08, fy + H * 0.5, cz + lz);
    }
    this.box(root, 0.12, 0.10, D, mullionMat, cx - W * 0.5 + 0.08, fy + 3.05, cz);
    this.box(root, 0.12, 0.12, D, mullionMat, cx - W * 0.5 + 0.08, fy + 0.06, cz);
    // Structural dark concrete window column
    this.box(root, 0.58, H, 0.58, this.mat({ color: 0x383b40, roughness: 0.65 }), cx - W * 0.5 + 0.55, fy + H * 0.5, cz - 1.2);
    this.collisions.addBox('fortis_col_w', cx - W * 0.5 + 0.55, cz - 1.2, 0.65, 0.65, H, 'building');

    // === SIGNATURE EMERALD-GREEN VERTICAL-RIBBED FROSTED GLASS FEATURE WALL (Ref 2!) ===
    const emeraldTex = createEmeraldFrostedGlassTexture(this.maxAniso);
    this.track(emeraldTex);
    const emeraldMat = this.mat({
      map: emeraldTex,
      emissive: 0x26875f,
      emissiveMap: emeraldTex,
      emissiveIntensity: 0.42,
      roughness: 0.22,
      metalness: 0.12,
    });
    this.emissives.push({ mat: emeraldMat, baseIntensity: 0.42 });
    const wallX = cx + 1.5;
    const wallZ = cz - 3.9;
    this.box(root, 10.6, H - 0.16, 0.18, emeraldMat, wallX, fy + (H - 0.16) * 0.5, wallZ);
    // Subtle aluminum top/bottom tracks
    this.box(root, 10.7, 0.07, 0.22, mullionMat, wallX, fy + 0.04, wallZ);
    this.box(root, 10.7, 0.08, 0.22, mullionMat, wallX, fy + H - 0.18, wallZ);
    this.collisions.addBox('fortis_emerald_wall', wallX, wallZ, 10.6, 0.35, H, 'building');

    // Hanging backlit JACARANDA ONE plaque on south-west pier
    const logoTex = createSignTexture(
      this.maxAniso,
      '#182028',
      'JACARANDA ONE',
      'EXECUTIVE TOWERS · MJI MKUU CBD',
      '#f8fafc',
      '#67c8a1',
      512,
      140
    );
    this.track(logoTex);
    this.box(root, 2.8, 0.78, 0.06, this.mat({ map: logoTex, emissive: 0x2b6e56, emissiveIntensity: 0.25, roughness: 0.3 }), cx + 1.5, fy + 3.45, wallZ + 0.14);

    // === SIGNATURE SCULPTED LAYERED WARM-TIMBER CURVED RECEPTION DESK (Ref 2!) ===
    const walnutTex = createRichWoodTexture(this.maxAniso, '#a85b27', '#5a2b0d', '#d48746', 2, 1);
    this.track(walnutTex);
    const walnutMat = this.mat({ map: walnutTex, roughness: 0.32, metalness: 0.08 });
    const darkWalnut = this.mat({ color: 0x3b1f0d, roughness: 0.24, metalness: 0.15 });
    const plinthGlow = this.mat({ color: 0xffe4b8, emissive: 0xffc97a, emissiveIntensity: 1.1 });
    this.emissives.push({ mat: plinthGlow, baseIntensity: 1.1 });

    const rx = cx - 0.6;
    const rz = cz - 0.85;
    const deskGroup = new THREE.Group();
    deskGroup.position.set(rx, fy, rz);
    root.add(deskGroup);

    // Glowing recessed floor plinth
    this.box(deskGroup, 4.6, 0.10, 1.38, plinthGlow, 0, 0.05, 0);
    // 4 sculpted alternating cantilevered rounded horizontal walnut tiers!
    const tiers = [
      { y: 0.21, w: 5.05, d: 1.72, h: 0.20 },
      { y: 0.44, w: 5.55, d: 1.98, h: 0.22 },
      { y: 0.68, w: 5.20, d: 1.78, h: 0.20 },
      { y: 0.92, w: 5.65, d: 2.04, h: 0.22 },
    ];
    for (const tr of tiers) {
      // Main rounded horizontal pill body + curved cylinder ends
      this.box(deskGroup, tr.w - tr.d * 0.55, tr.h, tr.d, walnutMat, 0, tr.y, 0, true, true);
      const endR = tr.d * 0.5;
      this.cyl(deskGroup, endR, endR, tr.h, 16, walnutMat, -(tr.w - tr.d * 0.55) * 0.5, tr.y, 0);
      this.cyl(deskGroup, endR, endR, tr.h, 16, walnutMat, (tr.w - tr.d * 0.55) * 0.5, tr.y, 0);
      // Dark shadow reveal groove between stacked timber tiers
      this.box(deskGroup, tr.w - tr.d * 0.45, 0.04, tr.d * 0.88, darkWalnut, 0, tr.y - tr.h * 0.52, 0);
    }
    // Glossy cantilevered dark walnut top slab
    this.box(deskGroup, 4.9, 0.08, 2.02, darkWalnut, 0, 1.07, 0);
    this.cyl(deskGroup, 1.01, 1.01, 0.08, 16, darkWalnut, -2.45, 1.07, 0);
    this.cyl(deskGroup, 1.01, 1.01, 0.08, 16, darkWalnut, 2.45, 1.07, 0);
    // Reception dual monitors, phone & warm wood privacy riser
    const monMat = this.mat({ color: 0x161a1f, roughness: 0.25, metalness: 0.6 });
    const scrMat = this.mat({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.45 });
    for (const mx of [-1.15, 1.05]) {
      this.box(deskGroup, 0.72, 0.44, 0.05, monMat, mx, 1.38, -0.1);
      this.box(deskGroup, 0.66, 0.38, 0.02, scrMat, mx, 1.38, -0.13);
      this.box(deskGroup, 0.08, 0.20, 0.06, monMat, mx, 1.18, -0.1);
      this.box(deskGroup, 0.28, 0.03, 0.20, monMat, mx, 1.12, -0.1);
    }
    this.box(deskGroup, 1.5, 0.34, 0.14, walnutMat, 0.0, 1.24, -0.78);

    this.collisions.addBox('fortis_reception', rx, rz, 5.75, 2.15, 1.2, 'prop');
    this.interactables.push({
      id: 'fortis_concierge',
      x: rx,
      y: fy,
      z: rz + 1.65,
      radius: 2.3,
      label: 'Speak with Concierge',
      sublabel: 'Jacaranda One Reception',
      shortTag: 'Talk',
      action: {
        type: 'rest',
        title: 'Jacaranda One Concierge',
        detail: 'Karibu! Complimentary highland espresso served — stamina & health restored.',
      },
    });

    // Wall-mounted dark architectural display screen hung on triangular bronze lattice bracket (Ref 2!)
    const scrGroup = new THREE.Group();
    scrGroup.position.set(cx - 6.6, fy + 2.65, cz - 1.15);
    scrGroup.rotation.y = 0.22;
    this.box(scrGroup, 2.9, 1.12, 0.10, this.mat({ color: 0x111317, roughness: 0.18, metalness: 0.5 }), 0, 0, 0);
    // Triangular bronze decorative hanging grille above screen
    this.box(scrGroup, 2.9, 1.18, 0.08, ceilMat, 0, 1.15, 0);
    this.box(scrGroup, 2.96, 0.08, 0.12, ribMat, 0, 0.58, 0);
    this.box(scrGroup, 2.96, 0.08, 0.12, ribMat, 0, 1.74, 0);
    root.add(scrGroup);

    // Lush potted indoor ficus trees behind reception desk & by panoramic window (Ref 2!)
    this.addPottedTree(root, cx - 1.1, fy, cz - 2.65, 1.38, 0x7c4c2b, true);
    this.addPottedTree(root, cx - 3.6, fy, cz - 2.15, 1.05, 0xd8d0c4, true);
    this.addPottedTree(root, cx - 10.2, fy, cz + 0.85, 1.15, 0x302b27, true);
    this.addPottedTree(root, cx - 10.2, fy, cz - 6.4, 1.25, 0x302b27, true);

    // === SIGNATURE ESPRESSO LEATHER LOUNGE + MUDCLOTH PILLOWS + 3 NESTED CARVED COFFEE TABLES (Ref 2!) ===
    const rugMat = this.mat({ color: 0x9b7a68, roughness: 0.94 });
    this.box(root, 7.6, 0.025, 5.2, rugMat, cx - 6.8, fy + 0.015, cz + 3.2);
    this.box(root, 7.75, 0.018, 5.35, this.mat({ color: 0x6f5446, roughness: 0.95 }), cx - 6.8, fy + 0.01, cz + 3.2);

    const pillowTex = createMudclothPatternTexture(this.maxAniso, '#2b201a', '#efe2cf', '#b57b3c', 1, 1);
    this.track(pillowTex);
    this.addSofa(
      root,
      cx - 8.4,
      fy,
      cz + 2.8,
      3.8,
      Math.PI * 0.5,
      0x3d2415,
      pillowTex,
      'fortis_lounge',
      'Leather Lounge Sofa',
      'Jacaranda One Lobby'
    );

    // Matching espresso leather ottoman bench (sittable!)
    const ottoMat = this.mat({ color: 0x3a2214, roughness: 0.34, metalness: 0.08 });
    const metalFrame = this.mat({ color: 0x17181b, roughness: 0.28, metalness: 0.8 });
    this.box(root, 1.9, 0.22, 0.95, ottoMat, cx - 5.1, fy + 0.42, cz + 1.55);
    this.box(root, 0.05, 0.32, 0.05, metalFrame, cx - 5.95, fy + 0.16, cz + 1.15);
    this.box(root, 0.05, 0.32, 0.05, metalFrame, cx - 4.25, fy + 0.16, cz + 1.15);
    this.box(root, 0.05, 0.32, 0.05, metalFrame, cx - 5.95, fy + 0.16, cz + 1.95);
    this.box(root, 0.05, 0.32, 0.05, metalFrame, cx - 4.25, fy + 0.16, cz + 1.95);
    this.collisions.addBox('fortis_ottoman', cx - 5.1, cz + 1.55, 1.9, 0.95, 0.55, 'prop');
    this.interactables.push({
      id: 'sit_fortis_ottoman',
      x: cx - 5.1,
      y: fy,
      z: cz + 2.35,
      radius: 1.5,
      label: 'Sit on Leather Ottoman',
      sublabel: 'Jacaranda One Lobby',
      shortTag: 'Sit',
      action: {
        type: 'sit',
        x: cx - 5.1,
        y: fy,
        z: cz + 1.55,
        yaw: Math.PI,
        standX: cx - 5.1,
        standZ: cz + 2.45,
        label: 'Ottoman',
      },
    });

    // 3 nested round carved dark-wood coffee tables with curved wire bases!
    const carvedTex = createMudclothPatternTexture(this.maxAniso, '#3e2d24', '#cbb79f', '#755742', 2, 2);
    this.track(carvedTex);
    const carvedMat = this.mat({ map: carvedTex, roughness: 0.58, metalness: 0.12 });
    const nested = [
      { tx: cx - 6.35, tz: cz + 3.55, r: 0.72, h: 0.44 },
      { tx: cx - 5.35, tz: cz + 2.85, r: 0.56, h: 0.50 },
      { tx: cx - 7.15, tz: cz + 4.35, r: 0.46, h: 0.38 },
    ];
    for (const nt of nested) {
      this.cyl(root, nt.r, nt.r, 0.06, 22, carvedMat, nt.tx, fy + nt.h, nt.tz);
      const ring = new THREE.Mesh(this.track(new THREE.TorusGeometry(nt.r * 0.78, 0.016, 6, 22)), metalFrame);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(nt.tx, fy + 0.02, nt.tz);
      root.add(ring);
      for (let a = 0; a < 3; a++) {
        const ang = (a / 3) * Math.PI * 2;
        this.cyl(
          root,
          0.014,
          0.014,
          nt.h - 0.04,
          6,
          metalFrame,
          nt.tx + Math.cos(ang) * nt.r * 0.78,
          fy + nt.h * 0.5,
          nt.tz + Math.sin(ang) * nt.r * 0.78
        );
      }
    }
    this.collisions.addBox('fortis_coffee_tbls', cx - 6.15, cz + 3.45, 2.1, 1.8, 0.55, 'prop');

    // === SLEEK GLASS-WALLED OFFICE CORRIDOR + BOARDROOM (behind emerald wall / east side) ===
    const officeGlass = this.mat({
      color: 0xd6ece9,
      roughness: 0.1,
      metalness: 0.22,
      transparent: true,
      opacity: 0.34,
    });
    // Corridor glass partition on x = cx + 6.7 (from z = -8.6 to +3.0, leaving wide entry at z > 3.0)
    this.box(root, 0.08, H - 0.2, 5.2, officeGlass, cx + 6.7, fy + H * 0.5, cz - 6.0);
    this.box(root, 0.12, H, 0.12, mullionMat, cx + 6.7, fy + H * 0.5, cz - 3.4);
    this.box(root, 0.08, H - 0.2, 3.6, officeGlass, cx + 6.7, fy + H * 0.5, cz - 0.2);
    this.box(root, 0.12, H, 0.12, mullionMat, cx + 6.7, fy + H * 0.5, cz + 1.6);
    this.box(root, 0.12, H, 0.12, mullionMat, cx + 6.7, fy + H * 0.5, cz - 2.0);
    this.collisions.addBox('fortis_glass_p1', cx + 6.7, cz - 6.0, 0.22, 5.2, H, 'building');
    this.collisions.addBox('fortis_glass_p2', cx + 6.7, cz - 0.2, 0.22, 3.6, H, 'building');

    // Animated hinged glass door into the Executive Boardroom behind the emerald wall!
    this.addHingedDoor(
      root,
      'fortis_boardroom',
      'Boardroom Door',
      cx + 6.7,
      fy,
      cz - 3.38,
      1.34,
      2.55,
      'along_z',
      1,
      'glass',
      false
    );

    // Executive Boardroom & Workstation Bay (north behind emerald wall: x = cx - 9..+6.4, z = -8.6..-4.2)
    // Oval walnut conference table + 4 ergonomic chairs + whiteboard screen
    this.box(root, 4.4, 0.08, 1.55, walnutMat, cx - 1.2, fy + 0.78, cz - 6.4);
    this.cyl(root, 0.77, 0.77, 0.08, 16, walnutMat, cx - 3.4, fy + 0.78, cz - 6.4);
    this.cyl(root, 0.77, 0.77, 0.08, 16, walnutMat, cx + 1.0, fy + 0.78, cz - 6.4);
    this.box(root, 2.8, 0.72, 0.45, metalFrame, cx - 1.2, fy + 0.38, cz - 6.4);
    this.collisions.addBox('fortis_board_tbl', cx - 1.2, cz - 6.4, 5.6, 1.65, 0.85, 'prop');

    const chairMat = this.mat({ color: 0x22262c, roughness: 0.5 });
    for (const chx of [-2.8, -1.2, 0.4]) {
      for (const side of [-1, 1] as const) {
        const chz = cz - 6.4 + side * 1.15;
        this.box(root, 0.5, 0.08, 0.48, chairMat, cx + chx, fy + 0.48, chz);
        this.box(root, 0.48, 0.58, 0.08, chairMat, cx + chx, fy + 0.82, chz + side * 0.2);
        this.cyl(root, 0.04, 0.04, 0.46, 6, metalFrame, cx + chx, fy + 0.24, chz);
      }
    }
    this.interactables.push({
      id: 'sit_fortis_boardroom',
      x: cx - 1.2,
      y: fy,
      z: cz - 5.1,
      radius: 1.7,
      label: 'Sit in Boardroom',
      sublabel: 'Conference Suite A',
      shortTag: 'Sit',
      action: {
        type: 'sit',
        x: cx - 1.2,
        y: fy,
        z: cz - 5.25,
        yaw: Math.PI,
        standX: cx - 1.2,
        standZ: cz - 4.75,
        label: 'Boardroom Chair',
      },
    });
    // Boardroom presentation screen on north wall
    const presTex = createSignTexture(
      this.maxAniso,
      '#0f172a',
      'MJI MKUU Q4',
      'HARBOR · METRO · ENERGY EXPANSION',
      '#e2e8f0',
      '#34d399',
      512,
      256
    );
    this.track(presTex);
    this.box(root, 3.2, 1.5, 0.08, this.mat({ map: presTex, emissive: 0x1e3a5f, emissiveIntensity: 0.45 }), cx - 1.2, fy + 2.25, cz - D * 0.5 + 0.08);

    // Elevator bank on east corridor wall + interactive directory
    const elevMat = this.mat({ color: 0xb9c0c8, roughness: 0.25, metalness: 0.82 });
    for (const ez of [-1.8, 2.0]) {
      this.box(root, 0.14, 2.65, 1.65, darkWallMat, cx + W * 0.5 - 0.08, fy + 1.32, cz + ez);
      this.box(root, 0.08, 2.48, 0.72, elevMat, cx + W * 0.5 - 0.13, fy + 1.24, cz + ez - 0.37);
      this.box(root, 0.08, 2.48, 0.72, elevMat, cx + W * 0.5 - 0.13, fy + 1.24, cz + ez + 0.37);
    }
    const dirTex = createSignTexture(
      this.maxAniso,
      '#12161c',
      'ELEVATORS',
      'G: LOBBY · 4: LAW · 12: SKY DECK',
      '#f8fafc',
      '#f59e0b',
      256,
      160
    );
    this.track(dirTex);
    this.box(root, 0.08, 0.65, 0.95, this.mat({ map: dirTex, emissive: 0x334155, emissiveIntensity: 0.35 }), cx + W * 0.5 - 0.08, fy + 1.55, cz + 0.1);
    this.interactables.push({
      id: 'fortis_elevator_dir',
      x: cx + W * 0.5 - 1.1,
      y: fy,
      z: cz + 0.1,
      radius: 2.0,
      label: 'Check Elevator Directory',
      sublabel: 'Jacaranda One Lifts',
      shortTag: 'Info',
      action: {
        type: 'info',
        title: 'Jacaranda One Directory',
        detail: 'G: Reception & Boardroom · 4F: Karanja Advocates · 8F: Rift Venture Capital · 12F: Rooftop Sky Lounge (Keycard Only).',
      },
    });

    // Open workstation desk beside west window north corner
    this.box(root, 1.8, 0.07, 0.85, walnutMat, cx - 8.2, fy + 0.76, cz - 6.6);
    this.box(root, 0.06, 0.74, 0.76, metalFrame, cx - 9.0, fy + 0.37, cz - 6.6);
    this.box(root, 0.06, 0.74, 0.76, metalFrame, cx - 7.4, fy + 0.37, cz - 6.6);
    this.box(root, 0.65, 0.40, 0.04, monMat, cx - 8.2, fy + 1.05, cz - 6.82);
    this.collisions.addBox('fortis_workdesk', cx - 8.2, cz - 6.6, 1.9, 0.95, 0.85, 'prop');

    // Light switch & exit sliding doors
    this.addLightSwitch(root, cx + 2.3, fy, cz + D * 0.5 - 0.06, 'north', 'Jacaranda One Lobby');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 3.4, '#10b981');

    // Warm golden ambient & point lighting matching Ref 2!
    this.addHemi(root, 0xfff3dd, 0x8f745c, 1.35);
    this.addRoomLight(root, 0xffe4b8, 28, 18, cx - 1.0, fy + H - 0.5, cz + 1.2);
    this.addRoomLight(root, 0xf2f7ff, 22, 16, cx - 8.6, fy + 3.4, cz + 2.0, 0xffe8cc, 0xc7d2fe);
    this.addRoomLight(root, 0xfff0d4, 18, 15, cx + 8.6, fy + H - 0.5, cz - 1.5);
    this.addRoomLight(root, 0xd8f5e5, 18, 14, cx - 1.2, fy + H - 0.5, cz - 6.2);

    // 3 Indoor NPCs (Receptionist behind curved desk + 2 office professionals)
    this.addIndoorNpc(root, {
      id: 'fortis_rec',
      name: 'Faith Muthoni',
      role: 'Lead Concierge',
      greeting: 'Karibu Jacaranda One! Take a seat on the leather lounge or explore Conference Suite A.',
      defaultY: fy,
      appearance: {
        gender: 'female',
        skinColor: '#6b422a',
        hairStyle: 'bun',
        hairColor: '#14110f',
        topColor: '#1e3a2f',
        topPattern: 'blazer',
        accentColor: '#e5b869',
        pantsColor: '#161b1f',
        shoeColor: '#1f1712',
        hasEarrings: true,
        hasWatch: true,
      },
      waypoints: [{ x: cx - 0.2, z: rz - 1.55, pauseSec: 99, lookYaw: 0 }],
    });
    this.addIndoorNpc(root, {
      id: 'fortis_exec1',
      name: 'Daniel Ochieng',
      role: 'Investment Analyst',
      greeting: 'Busy quarter in Mji Mkuu — love the natural light coming off the west glass wall.',
      defaultY: fy,
      speed: 1.35,
      appearance: {
        gender: 'male',
        skinColor: '#563320',
        hairStyle: 'fade',
        hairColor: '#12100e',
        topColor: '#253244',
        topPattern: 'blazer',
        accentColor: '#60a5fa',
        pantsColor: '#171f2a',
        shoeColor: '#2c1810',
        hasGlasses: true,
        hasWatch: true,
      },
      waypoints: [
        { x: cx + 9.2, z: cz + 5.2, pauseSec: 2.5, lookYaw: Math.PI },
        { x: cx + 9.2, z: cz - 5.2, pauseSec: 3.0, lookYaw: -Math.PI * 0.5 },
        { x: cx + 9.2, z: cz + 0.4, pauseSec: 2.0, lookYaw: Math.PI * 0.5 },
      ],
    });
    this.addIndoorNpc(root, {
      id: 'fortis_exec2',
      name: 'Halima Bakari',
      role: 'Architect',
      greeting: 'The triangular bronze ceiling lattice and ribbed emerald glass were crafted right here in Kenya.',
      defaultY: fy,
      speed: 1.25,
      appearance: {
        gender: 'female',
        skinColor: '#845436',
        hairStyle: 'braids',
        hairColor: '#161210',
        topColor: '#9a3412',
        topPattern: 'solid',
        accentColor: '#f59e0b',
        pantsColor: '#f3eee4',
        shoeColor: '#452817',
        hasNecklace: true,
      },
      waypoints: [
        { x: cx - 2.6, z: cz + 5.2, pauseSec: 3.0, lookYaw: -Math.PI * 0.35 },
        { x: cx + 4.2, z: cz + 4.4, pauseSec: 2.6, lookYaw: Math.PI },
        { x: cx + 3.8, z: cz + 0.8, pauseSec: 2.8, lookYaw: -Math.PI * 0.5 },
      ],
    });
  }

  // ==================== 2. WESTGATE GALLERIA MALL (2-LEVEL GRAND ATRIUM!) ====================

  private buildWestgateMallAtrium(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 29.6;
    const D = 25.6;
    const H = 8.6;
    const mezY = fy + 3.8;

    // Polished warm travertine ground floor
    const floorTex = createTiledFloorTexture(this.maxAniso, '#ebe3d3', '#dfd5c2', '#c0b49e', 4, 9, 8, true);
    this.track(floorTex);
    this.box(root, W, 0.2, D, this.mat({ map: floorTex, roughness: 0.26, metalness: 0.08 }), cx, fy - 0.1, cz);

    // Outer atrium walls
    const limestone = this.mat({ color: 0xe7dfd0, roughness: 0.64 });
    const darkMetal = this.mat({ color: 0x262d36, roughness: 0.32, metalness: 0.72 });
    const glassRail = this.mat({
      color: 0xaad8e6,
      roughness: 0.08,
      metalness: 0.2,
      transparent: true,
      opacity: 0.36,
    });
    this.box(root, W, H, 0.3, limestone, cx, fy + H * 0.5, cz + D * 0.5 + 0.15);
    this.box(root, W, H, 0.3, limestone, cx, fy + H * 0.5, cz - D * 0.5 - 0.15);
    this.box(root, 0.3, H, D, limestone, cx - W * 0.5 - 0.15, fy + H * 0.5, cz);
    this.box(root, 0.3, H, D, limestone, cx + W * 0.5 + 0.15, fy + H * 0.5, cz);

    // Bright vaulted glazed skylight ceiling pouring equatorial daylight inside!
    const skyGlowMat = this.mat({
      color: 0xe6f6ff,
      emissive: 0xdff4ff,
      emissiveIntensity: 0.92,
      roughness: 0.2,
    });
    this.emissives.push({ mat: skyGlowMat, baseIntensity: 0.92 });
    this.box(root, W, 0.2, D, this.mat({ color: 0xd9d2c4, roughness: 0.6 }), cx, fy + H + 0.1, cz);
    this.box(root, 15.6, 0.12, 16.4, skyGlowMat, cx, fy + H - 0.04, cz);
    // Steel skylight trusses
    for (let tz = -7.5; tz <= 7.5; tz += 3.0) {
      this.box(root, 15.8, 0.28, 0.18, darkMetal, cx, fy + H - 0.18, cz + tz);
    }
    this.box(root, 0.18, 0.28, 16.6, darkMetal, cx - 4.2, fy + H - 0.18, cz);
    this.box(root, 0.18, 0.28, 16.6, darkMetal, cx + 4.2, fy + H - 0.18, cz);

    // === CENTRAL ILLUMINATED TIERED FOUNTAIN & PLANTER PLAZA ===
    const stoneBasin = this.mat({ color: 0xd4cbba, roughness: 0.35 });
    const waterMat = this.mat({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.42,
      roughness: 0.08,
      metalness: 0.2,
      transparent: true,
      opacity: 0.84,
    });
    this.cyl(root, 2.85, 3.05, 0.62, 20, stoneBasin, cx, fy + 0.31, cz + 3.6);
    this.fountainWater = this.cyl(root, 2.55, 2.55, 0.10, 20, waterMat, cx, fy + 0.56, cz + 3.6);
    this.cyl(root, 0.45, 0.62, 1.35, 14, stoneBasin, cx, fy + 0.88, cz + 3.6);
    this.cyl(root, 1.25, 0.72, 0.26, 16, stoneBasin, cx, fy + 1.56, cz + 3.6);
    this.cyl(root, 0.16, 0.26, 0.75, 12, this.mat({ color: 0xd9a145, roughness: 0.22, metalness: 0.85 }), cx, fy + 2.02, cz + 3.6);
    this.collisions.addBox('mall_fountain', cx, cz + 3.6, 5.8, 5.8, 1.5, 'prop');

    // Sittable curved-placement timber atrium benches around the fountain
    const benchWood = this.mat({ color: 0x8f562b, roughness: 0.5 });
    const benchConfigs = [
      { bx: cx - 4.8, bz: cz + 3.6, ry: Math.PI * 0.5, id: 'mall_b1' },
      { bx: cx + 4.8, bz: cz + 3.6, ry: -Math.PI * 0.5, id: 'mall_b2' },
    ];
    for (const bc of benchConfigs) {
      const bg = new THREE.Group();
      bg.position.set(bc.bx, fy, bc.bz);
      bg.rotation.y = bc.ry;
      this.box(bg, 2.4, 0.1, 0.62, benchWood, 0, 0.46, 0);
      this.box(bg, 0.12, 0.42, 0.52, darkMetal, -0.95, 0.21, 0);
      this.box(bg, 0.12, 0.42, 0.52, darkMetal, 0.95, 0.21, 0);
      root.add(bg);
      this.collisions.addBox(bc.id, bc.bx, bc.bz, 0.72, 2.45, 0.55, 'prop');
      const fx = Math.sin(bc.ry);
      this.interactables.push({
        id: `sit_${bc.id}`,
        x: bc.bx + fx * 0.7,
        y: fy,
        z: bc.bz,
        radius: 1.6,
        label: 'Sit on Atrium Bench',
        sublabel: 'Westgate Galleria',
        shortTag: 'Sit',
        action: {
          type: 'sit',
          x: bc.bx,
          y: fy,
          z: bc.bz,
          yaw: bc.ry,
          standX: bc.bx + fx * 0.95,
          standZ: bc.bz,
          label: 'Atrium Bench',
        },
      });
    }

    // Lush atrium palms
    this.addPottedTree(root, cx - 6.6, fy, cz + 8.6, 1.45, 0xd8cfc0, true);
    this.addPottedTree(root, cx + 6.6, fy, cz + 8.6, 1.45, 0xd8cfc0, true);
    this.addPottedTree(root, cx - 6.4, fy, cz - 1.8, 1.35, 0xd8cfc0, true);
    this.addPottedTree(root, cx + 6.4, fy, cz - 1.8, 1.35, 0xd8cfc0, true);

    // === 4 DISTINCT GROUND-FLOOR BOUTIQUE STOREFRONTS ===
    const buildShopFront = (
      side: -1 | 1,
      zPos: number,
      title: string,
      sub: string,
      brandBg: string,
      accent: string,
      displayColor: number,
      action?: InteriorPropAction
    ) => {
      const sx = cx + side * 12.8;
      const faceIn = -side;
      // Glowing recessed shop interior box
      const shopBack = this.mat({ color: 0xf7f2e8, emissive: 0xffeec8, emissiveIntensity: 0.28, roughness: 0.65 });
      this.box(root, 3.2, 3.5, 6.2, shopBack, sx + side * 0.3, fy + 1.75, zPos);
      // Brand fascia signboard
      const sTex = createSignTexture(this.maxAniso, brandBg, title, sub, '#ffffff', accent, 512, 128);
      this.track(sTex);
      const signMesh = this.box(
        root,
        0.14,
        0.78,
        5.8,
        this.mat({ map: sTex, emissive: 0xffffff, emissiveMap: sTex, emissiveIntensity: 0.22, roughness: 0.3 }),
        sx + faceIn * 1.42,
        fy + 3.25,
        zPos
      );
      signMesh.rotation.y = side === -1 ? 0 : 0;
      // Glazed display window frame + counter
      this.box(root, 0.12, 2.75, 0.14, darkMetal, sx + faceIn * 1.35, fy + 1.38, zPos - 2.9);
      this.box(root, 0.12, 2.75, 0.14, darkMetal, sx + faceIn * 1.35, fy + 1.38, zPos + 2.9);
      this.box(root, 0.9, 1.0, 3.2, this.mat({ color: displayColor, roughness: 0.4 }), sx + faceIn * 0.95, fy + 0.5, zPos);
      // Display items on counter
      for (let k = -1; k <= 1; k++) {
        this.box(root, 0.35, 0.42, 0.35, this.mat({ color: accent, roughness: 0.35 }), sx + faceIn * 0.9, fy + 1.22, zPos + k * 0.95);
      }
      this.collisions.addBox(`mall_shop_${title}`, sx, zPos, 3.4, 6.4, 3.6, 'building');

      if (action) {
        this.interactables.push({
          id: `mall_${title.toLowerCase().replace(/\s+/g, '_')}`,
          x: sx + faceIn * 2.25,
          y: fy,
          z: zPos,
          radius: 2.3,
          label: action.type === 'shop' ? `Open ${title}` : `Browse ${title}`,
          sublabel: sub,
          shortTag: action.type === 'shop' ? (action.tab === 'restaurant' ? 'Eat' : 'Shop') : 'Info',
          action,
        });
      }
    };

    buildShopFront(-1, cz + 4.8, 'SAVANNA COUTURE', 'WARDROBE & KITENGE', '#14262e', '#f59e0b', 0x2a454f, {
      type: 'shop',
      tab: 'wardrobe',
      title: 'Savanna Couture',
    });
    buildShopFront(-1, cz - 3.6, 'RIFT KICKS', 'SNEAKERS & STREETWEAR', '#1c1917', '#ef4444', 0x3a322d, {
      type: 'info',
      title: 'Rift Kicks Display',
      detail: 'Fresh panda-style low sneakers & custom Nairobi runner colorways in the window!',
    });
    buildShopFront(1, cz + 4.8, 'KAHAWA EXPRESS', 'HIGHLAND COFFEE & CHAI', '#2e1b12', '#fbbf24', 0x6b3f24, {
      type: 'shop',
      tab: 'restaurant',
      title: 'Kahawa Express',
    });
    buildShopFront(1, cz - 3.6, 'SIMBA TECH', 'PHONES · AUDIO · DRONES', '#0f172a', '#38bdf8', 0x1e293b, {
      type: 'info',
      title: 'Simba Tech Flagship',
      detail: 'Showcasing Mji Mkuu’s latest smartphones, studio headphones, and solar power banks.',
    });

    // === REAL WALKABLE GRAND STAIRCASE TO 2ND-LEVEL MEZZANINE (z = -1.2 -> -8.2, y = fy -> fy + 3.8) ===
    const stairSteps = 18;
    const stairStartZ = cz - 1.2;
    const stairEndZ = cz - 8.2;
    const stepD = (stairStartZ - stairEndZ) / stairSteps;
    const stepH = 3.8 / stairSteps;
    const stepMat = this.mat({ color: 0xd8cfc0, roughness: 0.35 });
    const nosingMat = this.mat({ color: 0xb88940, roughness: 0.3, metalness: 0.6 });
    for (let s = 0; s < stairSteps; s++) {
      const sy = fy + (s + 0.5) * stepH;
      const sz = stairStartZ - (s + 0.5) * stepD;
      this.box(root, 4.9, stepH * (s + 1) * 0.25 + stepH, stepD + 0.04, stepMat, cx, sy - stepH * (s) * 0.05, sz);
      this.box(root, 4.92, 0.03, 0.06, nosingMat, cx, fy + (s + 1) * stepH, sz + stepD * 0.48);
    }
    // Diagonal glass & metal stair side balustrades
    for (const side of [-1, 1] as const) {
      const rail = this.box(root, 0.09, 1.05, 7.95, glassRail, cx + side * 2.52, fy + 2.45, cz - 4.7);
      rail.rotation.x = Math.atan2(3.8, 7.0);
      const topBar = this.box(root, 0.12, 0.08, 7.98, darkMetal, cx + side * 2.52, fy + 2.98, cz - 4.7);
      topBar.rotation.x = Math.atan2(3.8, 7.0);
      // Prevent walking laterally through side of staircase on ground level
      this.collisions.addBox(`stair_side_${side}`, cx + side * 2.68, cz - 4.8, 0.28, 7.2, 3.8, 'building');
    }

    // === EXPLORABLE 2ND-LEVEL U-SHAPED MEZZANINE BALCONY DECK (y = mezY = fy + 3.8) ===
    const slabMat = this.mat({ map: floorTex, roughness: 0.32 });
    const fasciaMat = this.mat({ color: 0xf4efe6, roughness: 0.5 });
    // North landing balcony (z = -12.8..-8.2)
    this.box(root, W, 0.32, 4.6, slabMat, cx, mezY - 0.16, cz - 10.5);
    this.box(root, W - 9.2, 0.42, 0.18, fasciaMat, cx, mezY - 0.16, cz - 8.2);
    // West upper balcony (x = -14.8..-10.1, z = -8.2..+12.2)
    this.box(root, 4.7, 0.32, 20.6, slabMat, cx - 12.45, mezY - 0.16, cz + 2.1);
    this.box(root, 0.18, 0.42, 20.6, fasciaMat, cx - 10.1, mezY - 0.16, cz + 2.1);
    // East upper balcony (x = +10.1..+14.8, z = -8.2..+12.2)
    this.box(root, 4.7, 0.32, 20.6, slabMat, cx + 12.45, mezY - 0.16, cz + 2.1);
    this.box(root, 0.18, 0.42, 20.6, fasciaMat, cx + 10.1, mezY - 0.16, cz + 2.1);

    // Smoked-glass balcony guardrails + dark aluminum handrails
    // North rail (left & right of grand staircase opening x = -2.5..+2.5)
    this.box(root, 7.6, 1.05, 0.08, glassRail, cx - 6.3, mezY + 0.52, cz - 8.22);
    this.box(root, 7.6, 0.08, 0.12, darkMetal, cx - 6.3, mezY + 1.06, cz - 8.22);
    this.box(root, 7.6, 1.05, 0.08, glassRail, cx + 6.3, mezY + 0.52, cz - 8.22);
    this.box(root, 7.6, 0.08, 0.12, darkMetal, cx + 6.3, mezY + 1.06, cz - 8.22);
    // West & east rails
    this.box(root, 0.08, 1.05, 20.4, glassRail, cx - 10.12, mezY + 0.52, cz + 2.0);
    this.box(root, 0.12, 0.08, 20.4, darkMetal, cx - 10.12, mezY + 1.06, cz + 2.0);
    this.box(root, 0.08, 1.05, 20.4, glassRail, cx + 10.12, mezY + 0.52, cz + 2.0);
    this.box(root, 0.12, 0.08, 20.4, darkMetal, cx + 10.12, mezY + 1.06, cz + 2.0);

    // Upper-level guardrail collisions keep player safely on mezzanine except down the grand stairs!
    this.upperCollisions.addBox('mez_rail_nl', cx - 6.3, cz - 8.2, 7.5, 0.35, 1.2, 'building');
    this.upperCollisions.addBox('mez_rail_nr', cx + 6.3, cz - 8.2, 7.5, 0.35, 1.2, 'building');
    this.upperCollisions.addBox('mez_rail_w', cx - 10.0, cz + 2.1, 0.35, 20.4, 1.2, 'building');
    this.upperCollisions.addBox('mez_rail_e', cx + 10.0, cz + 2.1, 0.35, 20.4, 1.2, 'building');

    // Upper-level gallery signage, plants & viewpoint bench!
    const upperBannerTex = createSignTexture(
      this.maxAniso,
      '#1e293b',
      'WESTGATE GALLERIA',
      'UPPER TERRACE · CINEMA · SKY LOUNGE',
      '#f8fafc',
      '#38bdf8',
      512,
      128
    );
    this.track(upperBannerTex);
    this.box(root, 6.2, 1.25, 0.12, this.mat({ map: upperBannerTex, emissive: 0x1e3a5f, emissiveIntensity: 0.35 }), cx, mezY + 2.55, cz - D * 0.5 + 0.12);
    this.addPottedTree(root, cx - 7.8, mezY, cz - 10.8, 1.05, 0xe2d9ca, false);
    this.addPottedTree(root, cx + 7.8, mezY, cz - 10.8, 1.05, 0xe2d9ca, false);
    this.box(root, 2.2, 0.1, 0.58, benchWood, cx + 6.2, mezY + 0.45, cz - 9.8);
    this.box(root, 0.12, 0.42, 0.5, darkMetal, cx + 5.3, mezY + 0.21, cz - 9.8);
    this.box(root, 0.12, 0.42, 0.5, darkMetal, cx + 7.1, mezY + 0.21, cz - 9.8);
    this.interactables.push({
      id: 'sit_mall_upper',
      x: cx + 6.2,
      y: mezY,
      z: cz - 9.2,
      radius: 1.6,
      label: 'Sit on Balcony Bench',
      sublabel: '2nd Floor Overlook',
      shortTag: 'Sit',
      action: {
        type: 'sit',
        x: cx + 6.2,
        y: mezY,
        z: cz - 9.8,
        yaw: 0,
        standX: cx + 6.2,
        standZ: cz - 9.0,
        label: 'Balcony Bench',
      },
    });

    // Supporting travertine atrium columns
    for (const colX of [-10.1, 10.1]) {
      for (const colZ of [-8.0, 0.4, 8.6]) {
        this.cyl(root, 0.36, 0.38, 3.8, 14, fasciaMat, cx + colX, fy + 1.9, cz + colZ);
        this.collisions.addBox(`mall_col_${colX}_${colZ}`, cx + colX, cz + colZ, 0.8, 0.8, 3.8, 'building');
      }
    }

    // Light switch & exit doors
    this.addLightSwitch(root, cx + 3.0, fy, cz + D * 0.5 - 0.08, 'north', 'Westgate Galleria');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 4.0, '#38bdf8');

    // Crisp bright atrium lighting
    this.addHemi(root, 0xf6fbff, 0xa89b87, 1.55);
    this.addRoomLight(root, 0xfff8eb, 38, 28, cx, fy + H - 1.2, cz + 2.0);
    this.addRoomLight(root, 0xffe8c2, 26, 22, cx - 7.5, fy + 3.3, cz + 1.0);
    this.addRoomLight(root, 0xffe8c2, 26, 22, cx + 7.5, fy + 3.3, cz + 1.0);
    this.addRoomLight(root, 0xeef7ff, 26, 20, cx, mezY + 3.2, cz - 9.8);

    // 4 Indoor NPCs (2 browsing shoppers + 2 upper/ground visitors)
    this.addIndoorNpc(root, {
      id: 'mall_s1',
      name: 'Wambui Njeri',
      role: 'Shopper',
      greeting: 'Have you walked up the grand stairs yet? Great view of the fountain from the upper balcony!',
      defaultY: fy,
      speed: 1.45,
      appearance: {
        gender: 'female',
        skinColor: '#73482d',
        hairStyle: 'locs',
        hairColor: '#171310',
        topColor: '#0f766e',
        topPattern: 'kitenge',
        accentColor: '#f59e0b',
        pantsColor: '#1f2937',
        shoeColor: '#f8fafc',
        hasBag: true,
      },
      waypoints: [
        { x: cx - 7.5, z: cz + 7.2, pauseSec: 2.2 },
        { x: cx - 7.5, z: cz - 4.0, pauseSec: 2.8, lookYaw: -Math.PI * 0.5 },
        { x: cx + 7.5, z: cz - 4.0, pauseSec: 2.4, lookYaw: Math.PI * 0.5 },
        { x: cx + 7.5, z: cz + 7.2, pauseSec: 2.5 },
      ],
    });
    this.addIndoorNpc(root, {
      id: 'mall_s2',
      name: 'Samuel Kiprop',
      role: 'Galleria Visitor',
      greeting: 'Kahawa Express serves the strongest cardamom latte in Westgate.',
      defaultY: fy,
      speed: 1.35,
      appearance: {
        gender: 'male',
        skinColor: '#5c3621',
        hairStyle: 'fade',
        hairColor: '#12100e',
        topColor: '#374151',
        topPattern: 'hoodie',
        accentColor: '#38bdf8',
        pantsColor: '#111827',
        shoeColor: '#e5e7eb',
      },
      waypoints: [
        { x: cx + 7.2, z: cz + 5.2, pauseSec: 3.2, lookYaw: Math.PI * 0.5 },
        { x: cx + 2.5, z: cz + 8.6, pauseSec: 2.0, lookYaw: Math.PI },
        { x: cx - 4.2, z: cz + 8.4, pauseSec: 2.8, lookYaw: Math.PI },
      ],
    });
    this.addIndoorNpc(root, {
      id: 'mall_sec',
      name: 'Sgt. Peter Mwangi',
      role: 'Mall Security',
      greeting: 'Welcome to Westgate Galleria! All shops on Level 1 and the balcony terrace are open.',
      defaultY: fy,
      appearance: {
        gender: 'male',
        skinColor: '#663c24',
        hairStyle: 'cap',
        hairColor: '#14110f',
        hatColor: '#1e293b',
        topColor: '#1e3a5f',
        topPattern: 'solid',
        accentColor: '#facc15',
        pantsColor: '#0f172a',
        shoeColor: '#111827',
      },
      waypoints: [{ x: cx - 4.4, z: cz + 10.6, pauseSec: 99, lookYaw: 0.45 }],
    });
    this.addIndoorNpc(root, {
      id: 'mall_up',
      name: 'Aisha Hassan',
      role: 'Stylist',
      greeting: 'Checking out the skylight from Level 2 — peaceful up here!',
      defaultY: mezY,
      speed: 1.2,
      appearance: {
        gender: 'female',
        skinColor: '#8d5b3b',
        hairStyle: 'headwrap',
        hairColor: '#14110f',
        headwrapColor: '#d97706',
        topColor: '#fef3c7',
        topPattern: 'stripe',
        accentColor: '#b45309',
        pantsColor: '#292524',
        shoeColor: '#78350f',
      },
      waypoints: [
        { x: cx - 7.8, z: cz - 9.8, y: mezY, pauseSec: 3.0, lookYaw: 0 },
        { x: cx - 12.2, z: cz - 9.8, y: mezY, pauseSec: 1.5 },
        { x: cx - 12.2, z: cz + 4.0, y: mezY, pauseSec: 3.2, lookYaw: Math.PI * 0.5 },
        { x: cx - 12.2, z: cz - 9.8, y: mezY, pauseSec: 1.0 },
      ],
    });
  }

  // ==================== 3. KILIMANI TERRACE · APT 4B (MULTI-ROOM + REF-3 BALCONY!) ====================

  private buildKilimaniApartment(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 17.6;
    const D = 14.6;
    const H = 3.55;

    // Warm oak plank floor throughout living/bedroom; ceramic tile in kitchen & bath; stone tile on balcony
    const oakTex = createWoodFloorTexture(this.maxAniso, ['#b98e62', '#ad8256', '#c2996d', '#a2774c'], 5, 4);
    this.track(oakTex);
    this.box(root, W, 0.2, D, this.mat({ map: oakTex, roughness: 0.58 }), cx, fy - 0.1, cz);

    const bathTileTex = createTiledFloorTexture(this.maxAniso, '#dbe4e8', '#cfd9de', '#9aaab2', 4, 3, 3);
    this.track(bathTileTex);
    this.box(root, 5.4, 0.025, 5.2, this.mat({ map: bathTileTex, roughness: 0.25 }), cx + 6.0, fy + 0.012, cz - 1.7);

    const balcTileTex = createTiledFloorTexture(this.maxAniso, '#cfc9be', '#c2bcb0', '#9b958a', 4, 5, 1);
    this.track(balcTileTex);
    this.box(root, W, 0.03, 2.9, this.mat({ map: balcTileTex, roughness: 0.65 }), cx, fy + 0.015, cz - 5.9);

    // Ceiling (recessed warm soffit over living/kitchen/bedroom/bath + balcony slab w/ Ref-3 downlights)
    const wallCream = this.mat({ color: 0xf1ece3, roughness: 0.78 });
    const whiteConc = this.mat({ color: 0xf4f2ed, roughness: 0.56 });
    const walnutTex = createRichWoodTexture(this.maxAniso, '#7e4a24', '#4d2810', '#a96b3b', 2, 1);
    this.track(walnutTex);
    const walnutMat = this.mat({ map: walnutTex, roughness: 0.45 });
    const darkMetal = this.mat({ color: 0x20242a, roughness: 0.34, metalness: 0.72 });

    this.box(root, W, 0.18, D, this.mat({ color: 0xf6f3ee, roughness: 0.8 }), cx, fy + H + 0.09, cz);

    // Outer perimeter walls (south, west, east)
    this.box(root, W, H, 0.24, wallCream, cx, fy + H * 0.5, cz + D * 0.5 + 0.12);
    this.box(root, 0.24, H, D, wallCream, cx - W * 0.5 - 0.12, fy + H * 0.5, cz);
    this.box(root, 0.24, H, D, wallCream, cx + W * 0.5 + 0.12, fy + H * 0.5, cz);

    // === EXPLORABLE NORTH BALCONY MATCHING REFERENCE PHOTO 3! ===
    const skyTex = createSkylineVistaTexture(this.maxAniso, 'city');
    this.track(skyTex);
    this.box(
      root,
      W + 6,
      H + 3,
      0.12,
      this.mat({ map: skyTex, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0.65 }),
      cx,
      fy + H * 0.5 + 0.6,
      cz - D * 0.5 - 2.6
    );
    // Warm vertical timber inner balcony side walls (signature Ref-3 detail!)
    this.box(root, 0.16, H, 2.9, walnutMat, cx - W * 0.5 + 0.08, fy + H * 0.5, cz - 5.9);
    this.box(root, 0.16, H, 2.9, walnutMat, cx + W * 0.5 - 0.08, fy + H * 0.5, cz - 5.9);
    // Smoked glass balustrade + alternating diagonal white concrete frames!
    const smokedGlass = this.mat({
      color: 0x2f3b46,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.45,
    });
    this.box(root, W - 0.3, 1.08, 0.07, smokedGlass, cx, fy + 0.54, cz - D * 0.5 + 0.08);
    this.box(root, W - 0.3, 0.08, 0.12, darkMetal, cx, fy + 1.10, cz - D * 0.5 + 0.08);
    for (let bx = -7.2; bx <= 7.2; bx += 4.8) {
      this.box(root, 0.34, H, 0.42, whiteConc, cx + bx, fy + H * 0.5, cz - D * 0.5 + 0.16);
      const diag = this.box(root, 0.24, 2.8, 0.32, whiteConc, cx + bx + 1.6, fy + 2.35, cz - D * 0.5 + 0.16);
      diag.rotation.z = bx % 9.6 === 0 ? 0.48 : -0.48;
    }
    // Balcony bistro table & sittable chair + potted palm
    this.cyl(root, 0.42, 0.42, 0.05, 16, walnutMat, cx - 1.2, fy + 0.72, cz - 5.9);
    this.cyl(root, 0.04, 0.05, 0.70, 8, darkMetal, cx - 1.2, fy + 0.36, cz - 5.9);
    this.box(root, 0.48, 0.06, 0.48, this.mat({ color: 0xd97706, roughness: 0.6 }), cx - 0.3, fy + 0.45, cz - 5.9);
    this.box(root, 0.06, 0.45, 0.48, darkMetal, cx - 0.08, fy + 0.68, cz - 5.9);
    this.addPottedTree(root, cx - 6.8, fy, cz - 6.0, 0.92, 0xded6c8, true);
    this.interactables.push({
      id: 'sit_apt_balcony',
      x: cx + 0.1,
      y: fy,
      z: cz - 5.5,
      radius: 1.6,
      label: 'Sit on Balcony',
      sublabel: 'Kilimani Skyline View',
      shortTag: 'Sit',
      action: {
        type: 'sit',
        x: cx - 0.3,
        y: fy,
        z: cz - 5.9,
        yaw: Math.PI,
        standX: cx + 0.55,
        standZ: cz - 5.6,
        label: 'Balcony Chair',
      },
    });

    // Glass wall separating apartment interior from north balcony (WIDE open sliding passage at cx - 1.8..+1.8!)
    const clearGlass = this.mat({ color: 0xdbeafe, roughness: 0.1, transparent: true, opacity: 0.22 });
    this.box(root, 6.8, H, 0.14, clearGlass, cx - 5.4, fy + H * 0.5, cz - 4.4);
    this.box(root, 0.14, H, 0.18, darkMetal, cx - 2.0, fy + H * 0.5, cz - 4.4);
    this.box(root, 1.4, H, 0.18, wallCream, cx + 2.5, fy + H * 0.5, cz - 4.4);
    this.box(root, 5.6, H, 0.18, wallCream, cx + 6.0, fy + H * 0.5, cz - 4.4);
    this.collisions.addBox('apt_balc_wl', cx - 5.4, cz - 4.4, 6.8, 0.25, H, 'building');
    this.collisions.addBox('apt_balc_wr', cx + 5.4, cz - 4.4, 6.8, 0.25, H, 'building');

    // === INTERIOR ROOM PARTITION WALLS WITH HINGED DOORS ===
    // Bedroom partition (west-north: x = cx - 8.8..-2.2, z = cz - 4.4..+0.8; door on east side at x = -2.2, z = -1.6..-0.3)
    this.box(root, 6.6, H, 0.18, wallCream, cx - 5.5, fy + H * 0.5, cz + 0.8);
    this.collisions.addBox('apt_bed_ws', cx - 5.5, cz + 0.8, 6.6, 0.26, H, 'building');
    this.box(root, 0.18, H, 2.7, wallCream, cx - 2.2, fy + H * 0.5, cz - 3.0);
    this.box(root, 0.18, H, 1.15, wallCream, cx - 2.2, fy + H * 0.5, cz + 0.28);
    this.box(root, 0.18, H - 2.35, 1.4, wallCream, cx - 2.2, fy + 2.35 + (H - 2.35) * 0.5, cz - 0.98);
    this.collisions.addBox('apt_bed_we1', cx - 2.2, cz - 3.0, 0.26, 2.7, H, 'building');
    this.collisions.addBox('apt_bed_we2', cx - 2.2, cz + 0.28, 0.26, 1.15, H, 'building');
    this.addHingedDoor(root, 'apt_bedroom', 'Bedroom Door', cx - 2.2, fy, cz - 1.62, 1.28, 2.32, 'along_z', -1, 'wood', false);

    // Bathroom partition (east-north: x = cx + 3.2..+8.8, z = cz - 4.4..+0.8; door on west side at x = +3.2, z = -1.6..-0.3)
    this.box(root, 5.6, H, 0.18, wallCream, cx + 6.0, fy + H * 0.5, cz + 0.8);
    this.collisions.addBox('apt_bath_ws', cx + 6.0, cz + 0.8, 5.6, 0.26, H, 'building');
    this.box(root, 0.18, H, 2.7, wallCream, cx + 3.2, fy + H * 0.5, cz - 3.0);
    this.box(root, 0.18, H, 1.15, wallCream, cx + 3.2, fy + H * 0.5, cz + 0.28);
    this.box(root, 0.18, H - 2.35, 1.4, wallCream, cx + 3.2, fy + 2.35 + (H - 2.35) * 0.5, cz - 0.98);
    this.collisions.addBox('apt_bath_ww1', cx + 3.2, cz - 3.0, 0.26, 2.7, H, 'building');
    this.collisions.addBox('apt_bath_ww2', cx + 3.2, cz + 0.28, 0.26, 1.15, H, 'building');
    this.addHingedDoor(root, 'apt_bathroom', 'Bathroom Door', cx + 3.2, fy, cz - 1.62, 1.28, 2.32, 'along_z', 1, 'wood', false);

    // === LIVING ROOM (west-south: x = cx - 8.4..-2.0, z = cz + 1.4..+6.8) ===
    const rugTex = createMudclothPatternTexture(this.maxAniso, '#362b25', '#efe6d8', '#d97706', 2, 2);
    this.track(rugTex);
    this.box(root, 4.4, 0.025, 3.2, this.mat({ map: rugTex, roughness: 0.92 }), cx - 5.2, fy + 0.015, cz + 4.1);
    this.addSofa(root, cx - 5.3, fy, cz + 5.6, 3.0, Math.PI, 0x3f4752, rugTex, 'apt_sofa', 'Living Room Sofa', 'Apt 4B Lounge');
    // Coffee table
    this.box(root, 1.45, 0.07, 0.78, walnutMat, cx - 5.3, fy + 0.42, cz + 4.0);
    this.box(root, 1.15, 0.36, 0.52, darkMetal, cx - 5.3, fy + 0.20, cz + 4.0);
    this.collisions.addBox('apt_coffee', cx - 5.3, cz + 4.0, 1.5, 0.85, 0.5, 'prop');
    // Walnut TV console + widescreen smart TV mounted against bedroom partition south wall
    this.box(root, 2.4, 0.52, 0.48, walnutMat, cx - 5.3, fy + 0.26, cz + 1.22);
    this.box(root, 1.85, 1.02, 0.06, this.mat({ color: 0x0f1216, roughness: 0.16, metalness: 0.5 }), cx - 5.3, fy + 1.42, cz + 0.98);
    this.collisions.addBox('apt_tv', cx - 5.3, cz + 1.22, 2.45, 0.55, 0.6, 'prop');
    this.addWallArt(root, cx - W * 0.5 + 0.08, fy + 1.85, cz + 4.0, 1.4, 1.0, Math.PI * 0.5, '#7c2d12', '#fef3c7', '#f59e0b');
    this.addPottedTree(root, cx - 8.0, fy, cz + 1.6, 0.88, 0xe7dfd1, true);

    // === OPEN KITCHEN (east-south: x = cx + 3.2..+8.6, z = cz + 1.4..+6.8) ===
    const cabWhite = this.mat({ color: 0xf4f2ee, roughness: 0.35 });
    const granite = this.mat({ color: 0x272a2f, roughness: 0.22, metalness: 0.2 });
    const steel = this.mat({ color: 0xcbd2d9, roughness: 0.26, metalness: 0.8 });
    // Counter along east wall
    this.box(root, 0.78, 0.88, 4.6, cabWhite, cx + 8.35, fy + 0.44, cz + 4.0);
    this.box(root, 0.84, 0.07, 4.66, granite, cx + 8.35, fy + 0.91, cz + 4.0);
    // Upper walnut wall cabinets
    this.box(root, 0.44, 0.82, 3.8, walnutMat, cx + 8.52, fy + 2.18, cz + 3.8);
    // Stainless fridge + stove
    this.box(root, 0.82, 2.05, 0.92, steel, cx + 8.32, fy + 1.02, cz + 1.42);
    this.box(root, 0.66, 0.04, 0.72, this.mat({ color: 0x111827, roughness: 0.2 }), cx + 8.32, fy + 0.96, cz + 3.5);
    this.collisions.addBox('apt_kitch_cab', cx + 8.35, cz + 3.7, 0.95, 5.4, 2.1, 'prop');
    // Kitchen island + 2 barstools (sittable!)
    this.box(root, 0.92, 0.92, 2.6, walnutMat, cx + 5.7, fy + 0.46, cz + 4.1);
    this.box(root, 1.06, 0.07, 2.74, granite, cx + 5.7, fy + 0.95, cz + 4.1);
    this.collisions.addBox('apt_island', cx + 5.7, cz + 4.1, 1.15, 2.75, 1.0, 'prop');
    for (const sz of [3.5, 4.7]) {
      this.cyl(root, 0.22, 0.22, 0.07, 12, this.mat({ color: 0x3a2416, roughness: 0.45 }), cx + 4.85, fy + 0.66, cz + sz);
      this.cyl(root, 0.03, 0.04, 0.64, 8, darkMetal, cx + 4.85, fy + 0.32, cz + sz);
    }
    this.interactables.push({
      id: 'sit_apt_barstool',
      x: cx + 4.4,
      y: fy,
      z: cz + 4.1,
      radius: 1.5,
      label: 'Sit at Kitchen Island',
      sublabel: 'Apt 4B Kitchen',
      shortTag: 'Sit',
      action: {
        type: 'sit',
        x: cx + 4.85,
        y: fy + 0.14,
        z: cz + 3.5,
        yaw: Math.PI * 0.5,
        standX: cx + 4.2,
        standZ: cz + 3.5,
        label: 'Barstool',
      },
    });

    // === BEDROOM (west-north) ===
    const duvetMat = this.mat({ color: 0xf4f0e8, roughness: 0.85 });
    const accentThrow = this.mat({ color: 0xc26a2b, roughness: 0.82 });
    const headbMat = this.mat({ color: 0x45413e, roughness: 0.72 });
    // Queen bed against west wall
    this.box(root, 0.16, 1.18, 2.15, headbMat, cx - 8.55, fy + 0.68, cz - 1.8);
    this.box(root, 2.25, 0.42, 1.98, walnutMat, cx - 7.38, fy + 0.21, cz - 1.8);
    this.box(root, 2.15, 0.26, 1.90, duvetMat, cx - 7.38, fy + 0.52, cz - 1.8);
    this.box(root, 0.85, 0.28, 1.92, accentThrow, cx - 6.72, fy + 0.53, cz - 1.8);
    // Pillows
    this.box(root, 0.42, 0.16, 0.72, duvetMat, cx - 8.15, fy + 0.72, cz - 2.28);
    this.box(root, 0.42, 0.16, 0.72, duvetMat, cx - 8.15, fy + 0.72, cz - 1.32);
    // Nightstands + glowing bedside lamps
    for (const nz of [-3.15, -0.45]) {
      this.box(root, 0.52, 0.52, 0.52, walnutMat, cx - 8.3, fy + 0.26, cz + nz);
      const lampShade = this.mat({ color: 0xfff3d6, emissive: 0xffd58a, emissiveIntensity: 0.9 });
      this.emissives.push({ mat: lampShade, baseIntensity: 0.9 });
      this.cyl(root, 0.14, 0.17, 0.26, 10, lampShade, cx - 8.3, fy + 0.72, cz + nz);
    }
    // Tall walnut wardrobe against south bedroom wall
    this.box(root, 2.2, 2.35, 0.62, walnutMat, cx - 4.4, fy + 1.18, cz + 0.34);
    this.collisions.addBox('apt_bed', cx - 7.35, cz - 1.8, 2.45, 2.35, 0.9, 'prop');
    this.collisions.addBox('apt_wardrobe', cx - 4.4, cz + 0.34, 2.25, 0.68, 2.4, 'prop');
    this.interactables.push({
      id: 'apt_bed_rest',
      x: cx - 5.6,
      y: fy,
      z: cz - 1.8,
      radius: 1.9,
      label: 'Rest on Bed',
      sublabel: 'Restore Health & Stamina',
      shortTag: 'Rest',
      action: {
        type: 'rest',
        title: 'Refreshed in Apt 4B',
        detail: 'Quick power nap complete — health & stamina restored to 100%.',
      },
    });

    // === BATHROOM (east-north) ===
    const porcelain = this.mat({ color: 0xf8fafc, roughness: 0.16, metalness: 0.08 });
    // Floating wood vanity + sink + backlit mirror
    this.box(root, 0.58, 0.54, 1.5, walnutMat, cx + 8.42, fy + 0.62, cz - 0.8);
    this.box(root, 0.42, 0.14, 0.56, porcelain, cx + 8.38, fy + 0.95, cz - 0.8);
    const mirrorGlow = this.mat({ color: 0xe0f2fe, emissive: 0xbae6fd, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.85 });
    this.emissives.push({ mat: mirrorGlow, baseIntensity: 0.55 });
    this.box(root, 0.05, 0.95, 1.25, mirrorGlow, cx + 8.70, fy + 1.68, cz - 0.8);
    // Toilet
    this.box(root, 0.54, 0.42, 0.42, porcelain, cx + 6.3, fy + 0.21, cz + 0.36);
    this.box(root, 0.22, 0.44, 0.42, porcelain, cx + 6.3, fy + 0.62, cz + 0.52);
    // Glass walk-in rain shower alcove
    this.box(root, 1.8, 0.08, 1.8, this.mat({ color: 0xe2e8f0, roughness: 0.2 }), cx + 7.8, fy + 0.05, cz - 3.3);
    this.box(root, 0.06, 2.35, 1.65, clearGlass, cx + 6.9, fy + 1.2, cz - 3.3);
    this.cyl(root, 0.16, 0.16, 0.04, 12, steel, cx + 7.9, fy + 2.55, cz - 3.3);
    this.collisions.addBox('apt_vanity', cx + 8.38, cz - 0.8, 0.68, 1.6, 1.0, 'prop');
    this.collisions.addBox('apt_shower', cx + 7.8, cz - 3.3, 1.9, 1.9, 2.4, 'prop');

    // Hanging pendants, light switch & exit door
    this.addPendantLamp(root, cx - 5.3, fy + H, cz + 4.0, 0.65, 0x2b2d30);
    this.addPendantLamp(root, cx + 5.7, fy + H, cz + 3.5, 0.72, 0xd4a259, 0xffe6b8, 0.18);
    this.addPendantLamp(root, cx + 5.7, fy + H, cz + 4.7, 0.72, 0xd4a259, 0xffe6b8, 0.18);
    this.addLightSwitch(root, cx + 1.9, fy, cz + D * 0.5 - 0.06, 'north', 'Kilimani Apt 4B');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.2, '#a78bfa');

    this.addHemi(root, 0xfff8ee, 0x9c8870, 1.3);
    this.addRoomLight(root, 0xffe8c6, 20, 14, cx - 4.2, fy + H - 0.4, cz + 3.6);
    this.addRoomLight(root, 0xfff4e0, 18, 13, cx + 5.2, fy + H - 0.4, cz + 3.8);
    this.addRoomLight(root, 0xffe0b2, 16, 11, cx - 5.2, fy + H - 0.4, cz - 1.8);
    this.addRoomLight(root, 0xe8f6ff, 14, 10, cx + 6.0, fy + H - 0.4, cz - 1.8);
    this.addRoomLight(root, 0xf0f8ff, 22, 14, cx, fy + H - 0.3, cz - 5.8);

    // 1 Indoor NPC (friendly caretaker / neighbor visiting)
    this.addIndoorNpc(root, {
      id: 'apt_caretaker',
      name: 'Mercy Wairimu',
      role: 'Building Host',
      greeting: 'Welcome to Apt 4B! Try opening the bedroom or bathroom doors, or step out onto the balcony.',
      defaultY: fy,
      speed: 1.15,
      appearance: {
        gender: 'female',
        skinColor: '#7a4d30',
        hairStyle: 'afro',
        hairColor: '#161210',
        topColor: '#7c3aed',
        topPattern: 'solid',
        accentColor: '#fde68a',
        pantsColor: '#1f2937',
        shoeColor: '#f3f4f6',
        hasEarrings: true,
      },
      waypoints: [
        { x: cx + 1.8, z: cz + 2.8, pauseSec: 3.4, lookYaw: -Math.PI * 0.4 },
        { x: cx + 0.4, z: cz - 2.6, pauseSec: 3.6, lookYaw: Math.PI },
        { x: cx + 2.8, z: cz + 3.6, pauseSec: 2.8, lookYaw: Math.PI * 0.4 },
      ],
    });
  }

  // ==================== 4. LAMU ARCH HOTEL (COASTAL LOBBY + OCEAN-VIEW SUITE!) ====================

  private buildPwaniHotel(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 22.0;
    const D = 17.6;
    const H = 4.6;

    // Warm coral-sand terrazzo floor
    const coralTile = createTiledFloorTexture(this.maxAniso, '#eee4d2', '#e4d8c3', '#c8b99e', 4, 7, 5);
    this.track(coralTile);
    this.box(root, W, 0.2, D, this.mat({ map: coralTile, roughness: 0.46 }), cx, fy - 0.1, cz);

    const coralWall = this.mat({ color: 0xf4eee3, roughness: 0.82 });
    const teakTex = createRichWoodTexture(this.maxAniso, '#73411e', '#3e200b', '#9f6132', 2, 1);
    this.track(teakTex);
    const teakMat = this.mat({ map: teakTex, roughness: 0.52 });
    const brassMat = this.mat({ color: 0xd9a441, roughness: 0.26, metalness: 0.82 });

    // Exposed coastal mangrove/teak beamed ceiling
    this.box(root, W, 0.2, D, coralWall, cx, fy + H + 0.1, cz);
    for (let bz = -D * 0.5 + 1.5; bz <= D * 0.5 - 1.5; bz += 2.8) {
      this.box(root, W - 0.2, 0.22, 0.24, teakMat, cx, fy + H - 0.12, cz + bz);
    }

    // Perimeter walls (south, west, east) + north sparkling Indian Ocean arched panorama!
    this.box(root, W, H, 0.28, coralWall, cx, fy + H * 0.5, cz + D * 0.5 + 0.14);
    this.box(root, 0.28, H, D, coralWall, cx - W * 0.5 - 0.14, fy + H * 0.5, cz);
    this.box(root, 0.28, H, D, coralWall, cx + W * 0.5 + 0.14, fy + H * 0.5, cz);

    const oceanTex = createSkylineVistaTexture(this.maxAniso, 'ocean');
    this.track(oceanTex);
    this.box(
      root,
      W + 4,
      H + 1.6,
      0.12,
      this.mat({ map: oceanTex, emissive: 0xffffff, emissiveMap: oceanTex, emissiveIntensity: 0.58 }),
      cx,
      fy + H * 0.5 + 0.2,
      cz - D * 0.5 - 1.8
    );
    // Swahili coral arches along north oceanfront wall
    this.box(root, W, 0.85, 0.34, coralWall, cx, fy + H - 0.42, cz - D * 0.5 + 0.1);
    this.box(root, W, 0.55, 0.34, coralWall, cx, fy + 0.28, cz - D * 0.5 + 0.1);
    for (let ax = -10.5; ax <= 10.5; ax += 4.2) {
      this.box(root, 0.72, H, 0.38, coralWall, cx + ax, fy + H * 0.5, cz - D * 0.5 + 0.1);
    }

    // === LOBBY WING (west-center: x = cx - 11..+2.2) ===
    // Carved teak Swahili reception desk
    this.box(root, 4.6, 1.08, 1.15, teakMat, cx - 5.2, fy + 0.54, cz - 2.6);
    this.box(root, 4.78, 0.08, 1.28, this.mat({ color: 0xefe7d8, roughness: 0.28 }), cx - 5.2, fy + 1.12, cz - 2.6);
    this.box(root, 4.1, 0.06, 0.06, brassMat, cx - 5.2, fy + 0.82, cz - 1.99);
    const hotelSign = createSignTexture(
      this.maxAniso,
      '#134e4a',
      'LAMU ARCH HOTEL',
      'PWANI COASTAL SANCTUARY',
      '#f0fdfa',
      '#fbbf24',
      512,
      128
    );
    this.track(hotelSign);
    this.box(root, 3.6, 0.85, 0.08, this.mat({ map: hotelSign, roughness: 0.35 }), cx - 5.2, fy + 2.8, cz - 4.8);
    this.collisions.addBox('hotel_rec', cx - 5.2, cz - 2.6, 4.75, 1.28, 1.2, 'prop');
    this.interactables.push({
      id: 'hotel_checkin',
      x: cx - 5.2,
      y: fy,
      z: cz - 1.25,
      radius: 2.2,
      label: 'Check-In & Refresh',
      sublabel: 'Lamu Arch Concierge',
      shortTag: 'Rest',
      action: {
        type: 'rest',
        title: 'Lamu Arch Hospitality',
        detail: 'Chilled passion-fruit juice & cold towel served — health & stamina restored!',
      },
    });

    // Coastal woven turquoise rug + rattan/linen lounge sofas
    const coastTex = createMudclothPatternTexture(this.maxAniso, '#115e59', '#f0fdfa', '#f59e0b', 2, 2);
    this.track(coastTex);
    this.box(root, 5.4, 0.025, 4.0, this.mat({ map: coastTex, roughness: 0.92 }), cx - 5.2, fy + 0.015, cz + 2.9);
    this.addSofa(root, cx - 7.1, fy, cz + 2.9, 2.8, Math.PI * 0.5, 0xd8cbb6, coastTex, 'hotel_sofa', 'Coastal Lounge Sofa', 'Lamu Arch Lobby');
    this.cyl(root, 0.72, 0.65, 0.42, 16, teakMat, cx - 4.9, fy + 0.21, cz + 2.9);
    this.collisions.addBox('hotel_tbl', cx - 4.9, cz + 2.9, 1.45, 1.45, 0.5, 'prop');

    // Tropical palms & brass Swahili lanterns
    this.addPottedTree(root, cx - 9.4, fy, cz - 5.8, 1.3, 0xc77d4b, true);
    this.addPottedTree(root, cx - 9.4, fy, cz + 6.4, 1.2, 0xc77d4b, true);
    this.addPottedTree(root, cx + 0.8, fy, cz - 5.8, 1.2, 0xc77d4b, true);
    this.addPendantLamp(root, cx - 5.2, fy + H, cz + 2.9, 0.95, 0xd9a441, 0xffe4a8, 0.32);
    this.addPendantLamp(root, cx - 5.2, fy + H, cz - 2.4, 0.9, 0xd9a441, 0xffe4a8, 0.28);

    // === EXPLORABLE OCEAN-VIEW GUEST SUITE (east wing: x = cx + 2.6..+10.8 behind carved teak door!) ===
    this.box(root, 0.24, H, 9.6, coralWall, cx + 2.6, fy + H * 0.5, cz - 4.0);
    this.box(root, 0.24, H, 6.2, coralWall, cx + 2.6, fy + H * 0.5, cz + 5.7);
    this.box(root, 0.24, H - 2.5, 1.8, coralWall, cx + 2.6, fy + 2.5 + (H - 2.5) * 0.5, cz + 1.7);
    this.collisions.addBox('hotel_sw1', cx + 2.6, cz - 4.0, 0.34, 9.6, H, 'building');
    this.collisions.addBox('hotel_sw2', cx + 2.6, cz + 5.7, 0.34, 6.2, H, 'building');
    this.addHingedDoor(root, 'hotel_suite', 'Ocean Suite 101', cx + 2.6, fy, cz + 0.95, 1.42, 2.45, 'along_z', 1, 'carved_teak', false);

    // Four-poster Swahili canopy king bed facing the turquoise Indian Ocean window!
    const bx = cx + 7.2;
    const bz = cz + 2.2;
    this.box(root, 2.4, 0.44, 2.3, teakMat, bx, fy + 0.22, bz);
    this.box(root, 2.28, 0.28, 2.18, this.mat({ color: 0xfbf9f4, roughness: 0.85 }), bx, fy + 0.54, bz);
    this.box(root, 2.30, 0.30, 0.72, this.mat({ color: 0x0d9488, roughness: 0.8 }), bx, fy + 0.55, bz - 0.65);
    this.box(root, 0.76, 0.16, 0.44, this.mat({ color: 0xffffff, roughness: 0.85 }), bx - 0.52, fy + 0.74, bz + 0.78);
    this.box(root, 0.76, 0.16, 0.44, this.mat({ color: 0xffffff, roughness: 0.85 }), bx + 0.52, fy + 0.74, bz + 0.78);
    for (const px of [-1.14, 1.14]) {
      for (const pz of [-1.08, 1.08]) {
        this.cyl(root, 0.055, 0.06, 2.45, 8, teakMat, bx + px, fy + 1.22, bz + pz);
      }
    }
    this.box(root, 2.38, 0.08, 0.08, teakMat, bx, fy + 2.44, bz - 1.08);
    this.box(root, 2.38, 0.08, 0.08, teakMat, bx, fy + 2.44, bz + 1.08);
    this.box(root, 0.08, 0.08, 2.24, teakMat, bx - 1.14, fy + 2.44, bz);
    this.box(root, 0.08, 0.08, 2.24, teakMat, bx + 1.14, fy + 2.44, bz);
    // Translucent sheer white canopy top drape
    this.box(root, 2.32, 0.04, 2.16, this.mat({ color: 0xffffff, transparent: true, opacity: 0.65, roughness: 0.9 }), bx, fy + 2.46, bz);
    this.collisions.addBox('hotel_bed', bx, bz, 2.5, 2.4, 1.0, 'prop');
    this.interactables.push({
      id: 'hotel_suite_rest',
      x: bx - 1.7,
      y: fy,
      z: bz,
      radius: 1.9,
      label: 'Rest in Ocean Suite',
      sublabel: 'Suite 101 · Restore All',
      shortTag: 'Rest',
      action: {
        type: 'rest',
        title: 'Lamu Arch · Suite 101',
        detail: 'Rested by the Indian Ocean breeze — health & stamina restored to 100%!',
      },
    });

    // Teak writing desk + ocean-facing lounge chair inside suite
    this.box(root, 1.6, 0.07, 0.76, teakMat, cx + 9.4, fy + 0.76, cz - 4.2);
    this.box(root, 0.08, 0.74, 0.68, teakMat, cx + 8.7, fy + 0.37, cz - 4.2);
    this.box(root, 0.08, 0.74, 0.68, teakMat, cx + 10.1, fy + 0.37, cz - 4.2);
    this.collisions.addBox('hotel_desk', cx + 9.4, cz - 4.2, 1.65, 0.82, 0.85, 'prop');
    this.addSofa(root, cx + 5.8, fy, cz - 4.8, 1.6, Math.PI, 0xd8cbb6, coastTex, 'hotel_suite_chair', 'Ocean-View Daybed', 'Suite 101');
    this.addPendantLamp(root, cx + 7.2, fy + H, cz - 1.8, 0.9, 0xd9a441, 0xffe4a8, 0.28);

    this.addLightSwitch(root, cx + 1.8, fy, cz + D * 0.5 - 0.08, 'north', 'Lamu Arch Hotel');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 3.0, '#14b8a6');

    this.addHemi(root, 0xfff8ee, 0x9c9282, 1.4);
    this.addRoomLight(root, 0xffe9c4, 26, 18, cx - 4.5, fy + H - 0.5, cz + 1.2);
    this.addRoomLight(root, 0xe0f7ff, 22, 16, cx - 2.0, fy + H - 0.5, cz - 6.0);
    this.addRoomLight(root, 0xffe6ba, 24, 16, cx + 6.8, fy + H - 0.5, cz - 0.8);

    this.addIndoorNpc(root, {
      id: 'hotel_rec',
      name: 'Salim Rashid',
      role: 'Resort Manager',
      greeting: 'Karibu Pwani! Open the carved teak door on your right to inspect Ocean Suite 101.',
      defaultY: fy,
      appearance: {
        gender: 'male',
        skinColor: '#8a593a',
        hairStyle: 'fade',
        hairColor: '#14110f',
        topColor: '#f4efe6',
        topPattern: 'buttondown',
        accentColor: '#0f766e',
        pantsColor: '#292524',
        shoeColor: '#452614',
        hasWatch: true,
      },
      waypoints: [{ x: cx - 5.2, z: cz - 3.9, pauseSec: 99, lookYaw: 0 }],
    });
    this.addIndoorNpc(root, {
      id: 'hotel_guest',
      name: 'Grace Atieno',
      role: 'Hotel Guest',
      greeting: 'That view over the Indian Ocean from the arches is unbeatable.',
      defaultY: fy,
      speed: 1.15,
      appearance: {
        gender: 'female',
        skinColor: '#613922',
        hairStyle: 'braids',
        hairColor: '#14110f',
        topColor: '#0d9488',
        topPattern: 'stripe',
        accentColor: '#fef3c7',
        pantsColor: '#f5f0e6',
        shoeColor: '#92400e',
        hasGlasses: true,
      },
      waypoints: [
        { x: cx - 1.2, z: cz + 4.4, pauseSec: 2.8 },
        { x: cx - 1.2, z: cz - 5.2, pauseSec: 3.8, lookYaw: Math.PI },
        { x: cx - 3.2, z: cz - 5.0, pauseSec: 2.8, lookYaw: Math.PI },
      ],
    });
  }

  // ==================== 5. KIBO HOLDINGS LOBBY (UPGRADED EXECUTIVE MARBLE ATRIUM) ====================

  private buildKiboLobby(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 18.8;
    const D = 15.2;
    const H = 5.4;

    const marbleTex = createTiledFloorTexture(this.maxAniso, '#2b313b', '#222730', '#484f5c', 4, 6, 5, true);
    this.track(marbleTex);
    this.box(root, W, 0.2, D, this.mat({ map: marbleTex, roughness: 0.18, metalness: 0.22 }), cx, fy - 0.1, cz);

    const wallMarble = this.mat({ color: 0xe2ddd4, roughness: 0.35, metalness: 0.08 });
    const goldMat = this.mat({ color: 0xe2b04a, roughness: 0.22, metalness: 0.88 });
    const obsidian = this.mat({ color: 0x161a21, roughness: 0.22, metalness: 0.4 });
    this.box(root, W, H, 0.28, wallMarble, cx, fy + H * 0.5, cz + D * 0.5 + 0.14);
    this.box(root, W, H, 0.28, obsidian, cx, fy + H * 0.5, cz - D * 0.5 - 0.14);
    this.box(root, 0.28, H, D, wallMarble, cx + W * 0.5 + 0.14, fy + H * 0.5, cz);

    // West panoramic Westgate skyline window
    const skyTex = createSkylineVistaTexture(this.maxAniso, 'city');
    this.track(skyTex);
    this.box(root, 0.12, H + 1, D + 2, this.mat({ map: skyTex, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0.55 }), cx - W * 0.5 - 1.2, fy + H * 0.5, cz);
    for (let lz = -D * 0.5; lz <= D * 0.5; lz += 3.0) {
      this.box(root, 0.14, H, 0.12, obsidian, cx - W * 0.5 + 0.06, fy + H * 0.5, cz + lz);
    }

    // Coffered ceiling w/ glowing gold halo strip
    this.box(root, W, 0.2, D, this.mat({ color: 0x1c2028, roughness: 0.45 }), cx, fy + H + 0.1, cz);
    const haloMat = this.mat({ color: 0xffe4a3, emissive: 0xf5b942, emissiveIntensity: 1.25 });
    this.emissives.push({ mat: haloMat, baseIntensity: 1.25 });
    this.box(root, 11.4, 0.08, 0.22, haloMat, cx, fy + H - 0.08, cz - 3.6);
    this.box(root, 11.4, 0.08, 0.22, haloMat, cx, fy + H - 0.08, cz + 3.6);
    this.box(root, 0.22, 0.08, 7.2, haloMat, cx - 5.7, fy + H - 0.08, cz);
    this.box(root, 0.22, 0.08, 7.2, haloMat, cx + 5.7, fy + H - 0.08, cz);

    // Fluted columns with gold capitals
    for (const px of [-6.4, 6.4]) {
      for (const pz of [-4.2, 3.6]) {
        this.cyl(root, 0.34, 0.38, H, 14, wallMarble, cx + px, fy + H * 0.5, cz + pz);
        this.cyl(root, 0.44, 0.36, 0.24, 14, goldMat, cx + px, fy + H - 0.14, cz + pz);
        this.cyl(root, 0.42, 0.44, 0.22, 14, goldMat, cx + px, fy + 0.11, cz + pz);
        this.collisions.addBox(`kibo_col_${px}_${pz}`, cx + px, cz + pz, 0.8, 0.8, H, 'building');
      }
    }

    // Sculptural brushed gold torus centerpiece
    this.cyl(root, 0.95, 1.05, 0.46, 18, obsidian, cx, fy + 0.23, cz + 1.6);
    const ring = new THREE.Mesh(this.track(new THREE.TorusGeometry(0.75, 0.13, 12, 26)), goldMat);
    ring.position.set(cx, fy + 1.38, cz + 1.6);
    root.add(ring);
    this.collisions.addBox('kibo_sculpt', cx, cz + 1.6, 2.0, 2.0, 2.2, 'prop');

    // Executive reception desk (opens vehicles dealership catalog!)
    this.box(root, 5.2, 1.12, 1.18, obsidian, cx, fy + 0.56, cz - 4.2);
    this.box(root, 5.36, 0.08, 1.28, goldMat, cx, fy + 1.14, cz - 4.2);
    this.box(root, 4.6, 0.07, 0.06, haloMat, cx, fy + 0.08, cz - 3.58);
    const kSign = createSignTexture(this.maxAniso, '#11161e', 'KIBO HOLDINGS', 'FLEET & EXECUTIVE MOTORS', '#fef3c7', '#f59e0b', 512, 128);
    this.track(kSign);
    this.box(root, 4.8, 1.12, 0.08, this.mat({ map: kSign, emissive: 0x78350f, emissiveIntensity: 0.3 }), cx, fy + 3.1, cz - D * 0.5 + 0.1);
    this.collisions.addBox('kibo_desk', cx, cz - 4.2, 5.4, 1.35, 1.2, 'prop');
    this.interactables.push({
      id: 'kibo_motors_desk',
      x: cx,
      y: fy,
      z: cz - 2.9,
      radius: 2.4,
      label: 'Browse Executive Vehicles',
      sublabel: 'Kibo Fleet Desk',
      shortTag: 'Motors',
      action: { type: 'shop', tab: 'vehicles', title: 'Kibo Executive Motors' },
    });

    // Twin leather lounge sofas
    const pTex = createMudclothPatternTexture(this.maxAniso, '#1c1917', '#f5d08a', '#b45309', 1, 1);
    this.track(pTex);
    this.addSofa(root, cx - 5.2, fy, cz + 0.2, 2.7, Math.PI * 0.5, 0x26211e, pTex, 'kibo_sofa_w', 'Executive Sofa', 'Kibo Lobby');
    this.addSofa(root, cx + 5.2, fy, cz + 0.2, 2.7, -Math.PI * 0.5, 0x26211e, pTex, 'kibo_sofa_e', 'Executive Sofa', 'Kibo Lobby');

    this.addPottedTree(root, cx - 7.8, fy, cz - 5.8, 1.25, 0x1f242c, true);
    this.addPottedTree(root, cx + 7.8, fy, cz - 5.8, 1.25, 0x1f242c, true);
    this.addLightSwitch(root, cx + 2.2, fy, cz + D * 0.5 - 0.08, 'north', 'Kibo Holdings Lobby');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 3.0, '#f59e0b');

    this.addHemi(root, 0xfff4de, 0x5c554c, 1.25);
    this.addRoomLight(root, 0xffe5b0, 28, 18, cx, fy + H - 0.5, cz);
    this.addRoomLight(root, 0xfff0cc, 20, 14, cx, fy + H - 0.6, cz - 4.4);
    this.addRoomLight(root, 0xe8f3ff, 18, 14, cx - 6.8, fy + 3.4, cz + 1.0);

    this.addIndoorNpc(root, {
      id: 'kibo_rec',
      name: 'Beatrice Chebet',
      role: 'Fleet Director',
      greeting: 'Karibu Kibo Holdings. Step up to the obsidian desk anytime to order a vehicle.',
      defaultY: fy,
      appearance: {
        gender: 'female',
        skinColor: '#693f26',
        hairStyle: 'bun',
        hairColor: '#12100e',
        topColor: '#111827',
        topPattern: 'blazer',
        accentColor: '#f59e0b',
        pantsColor: '#0f172a',
        shoeColor: '#1c1917',
        hasNecklace: true,
      },
      waypoints: [{ x: cx, z: cz - 5.4, pauseSec: 99, lookYaw: 0 }],
    });
    this.addIndoorNpc(root, {
      id: 'kibo_broker',
      name: 'Victor Kamau',
      role: 'Corporate Counsel',
      greeting: 'The boss watches Westgate closely — stay sharp out there, Juma.',
      defaultY: fy,
      speed: 1.2,
      appearance: {
        gender: 'male',
        skinColor: '#7b4d31',
        hairStyle: 'fade',
        hairColor: '#14110f',
        topColor: '#1e293b',
        topPattern: 'blazer',
        accentColor: '#eab308',
        pantsColor: '#0f172a',
        shoeColor: '#29170e',
      },
      waypoints: [
        { x: cx + 2.8, z: cz + 4.4, pauseSec: 2.8 },
        { x: cx + 2.8, z: cz - 1.6, pauseSec: 3.0, lookYaw: -Math.PI * 0.5 },
      ],
    });
  }

  // ==================== 6. AMINA'S KITCHEN (UPGRADED NYAMA CHOMA DINING ROOM!) ====================

  private buildAminasKitchen(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 14.8;
    const D = 12.6;
    const H = 4.35;

    const terraTex = createTiledFloorTexture(this.maxAniso, '#b96943', '#a65a36', '#723a21', 4, 6, 5);
    this.track(terraTex);
    this.box(root, W, 0.2, D, this.mat({ map: terraTex, roughness: 0.62 }), cx, fy - 0.1, cz);

    const ochreWall = this.mat({ color: 0xf4e3cb, roughness: 0.78 });
    const dadoMat = this.mat({ color: 0x7c3e26, roughness: 0.7 });
    const woodMat = this.mat({ color: 0x6f3e1e, roughness: 0.56 });
    const cushionMat = this.mat({ color: 0xb91c1c, roughness: 0.75 });
    const metalMat = this.mat({ color: 0x262626, roughness: 0.4, metalness: 0.7 });

    this.box(root, W, H, 0.26, ochreWall, cx, fy + H * 0.5, cz + D * 0.5 + 0.13);
    this.box(root, W, H, 0.26, ochreWall, cx, fy + H * 0.5, cz - D * 0.5 - 0.13);
    this.box(root, 0.26, H, D, ochreWall, cx - W * 0.5 - 0.13, fy + H * 0.5, cz);
    this.box(root, 0.26, H, D, ochreWall, cx + W * 0.5 + 0.13, fy + H * 0.5, cz);
    // Warm terracotta lower wall wainscot
    this.box(root, W, 1.05, 0.06, dadoMat, cx, fy + 0.52, cz - D * 0.5 + 0.04);
    this.box(root, 0.06, 1.05, D, dadoMat, cx - W * 0.5 + 0.04, fy + 0.52, cz);
    this.box(root, 0.06, 1.05, D, dadoMat, cx + W * 0.5 - 0.04, fy + 0.52, cz);

    // Timber beamed ceiling + woven basket pendant lamps
    this.box(root, W, 0.18, D, this.mat({ color: 0xead8be, roughness: 0.8 }), cx, fy + H + 0.09, cz);
    for (let bx = -5.5; bx <= 5.5; bx += 2.75) {
      this.box(root, 0.20, 0.22, D - 0.2, woodMat, cx + bx, fy + H - 0.12, cz);
    }

    // === OPEN NYAMA CHOMA BRICK GRILL HEARTH + ANIMATED GLOWING EMBERS ===
    const brickMat = this.mat({ color: 0x8a3d27, roughness: 0.88 });
    this.box(root, 3.6, 1.05, 1.25, brickMat, cx - 2.6, fy + 0.52, cz - 5.2);
    this.emberMat = this.mat({ color: 0xff6b2b, emissive: 0xff4d00, emissiveIntensity: 1.5, roughness: 0.6 });
    this.box(root, 2.8, 0.10, 0.78, this.emberMat, cx - 2.6, fy + 1.08, cz - 5.2);
    // Grill iron bars
    for (let gx = -3.8; gx <= -1.4; gx += 0.24) {
      this.box(root, 0.03, 0.03, 0.82, metalMat, cx + gx, fy + 1.18, cz - 5.2);
    }
    // Stainless steel exhaust hood above hearth
    const hoodMat = this.mat({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.82 });
    this.cyl(root, 0.72, 1.85, 0.9, 4, hoodMat, cx - 2.6, fy + 2.75, cz - 5.2).rotation.y = Math.PI * 0.25;
    this.box(root, 0.8, 1.25, 0.8, hoodMat, cx - 2.6, fy + 3.75, cz - 5.2);

    // Serving counter (opens restaurant menu!)
    this.box(root, 6.2, 1.06, 0.95, woodMat, cx + 1.4, fy + 0.53, cz - 3.3);
    this.box(root, 6.38, 0.08, 1.08, this.mat({ color: 0xf4ece0, roughness: 0.35 }), cx + 1.4, fy + 1.09, cz - 3.3);
    this.collisions.addBox('kitchen_counter', cx + 1.4, cz - 3.3, 6.4, 1.1, 1.2, 'prop');
    this.collisions.addBox('kitchen_hearth', cx - 2.6, cz - 5.2, 3.8, 1.4, 1.4, 'prop');
    this.interactables.push({
      id: 'kitchen_order',
      x: cx + 1.4,
      y: fy,
      z: cz - 2.0,
      radius: 2.5,
      label: 'Order Food & Chai',
      sublabel: "Amina's Kitchen Counter",
      shortTag: 'Eat',
      action: { type: 'shop', tab: 'restaurant', title: "Amina's Kitchen" },
    });

    // Framed chalkboard menu boards on north wall
    const menu1 = createSignTexture(this.maxAniso, '#17201b', "AMINA'S KITCHEN", 'NYAMA CHOMA · UGALI · PILAU', '#fef3c7', '#fb923c', 512, 192);
    const menu2 = createSignTexture(this.maxAniso, '#17201b', 'DAILY SPECIALS', 'CHAI TANGAWIZI · MANDAZI · SAMAKI', '#e2e8f0', '#34d399', 512, 192);
    this.track(menu1);
    this.track(menu2);
    this.box(root, 2.8, 1.1, 0.07, this.mat({ map: menu1, roughness: 0.7 }), cx + 1.4, fy + 2.7, cz - D * 0.5 + 0.08);
    this.box(root, 2.6, 1.1, 0.07, this.mat({ map: menu2, roughness: 0.7 }), cx + 4.4, fy + 2.7, cz - D * 0.5 + 0.08);

    // 4 cozy dining tables with sittable chairs
    this.addDiningSet(root, cx - 4.2, fy, cz + 0.4, 'kit_t1', "Amina's Kitchen", woodMat, cushionMat, metalMat, true);
    this.addDiningSet(root, cx - 4.2, fy, cz + 3.4, 'kit_t2', "Amina's Kitchen", woodMat, cushionMat, metalMat, true);
    this.addDiningSet(root, cx + 4.2, fy, cz + 0.4, 'kit_t3', "Amina's Kitchen", woodMat, cushionMat, metalMat, true);
    this.addDiningSet(root, cx + 4.2, fy, cz + 3.4, 'kit_t4', "Amina's Kitchen", woodMat, cushionMat, metalMat, true);

    this.addPendantLamp(root, cx - 4.2, fy + H, cz + 0.4, 0.95, 0xc28a49);
    this.addPendantLamp(root, cx + 4.2, fy + H, cz + 0.4, 0.95, 0xc28a49);
    this.addPendantLamp(root, cx - 4.2, fy + H, cz + 3.4, 0.95, 0xc28a49);
    this.addPendantLamp(root, cx + 4.2, fy + H, cz + 3.4, 0.95, 0xc28a49);
    this.addWallArt(root, cx - W * 0.5 + 0.07, fy + 2.2, cz + 1.8, 1.8, 1.1, Math.PI * 0.5, '#7c2d12', '#fef3c7', '#fbbf24');
    this.addWallArt(root, cx + W * 0.5 - 0.07, fy + 2.2, cz + 1.8, 1.8, 1.1, -Math.PI * 0.5, '#14532d', '#fef3c7', '#f59e0b');

    this.addLightSwitch(root, cx + 1.9, fy, cz + D * 0.5 - 0.08, 'north', "Amina's Kitchen");
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.4, '#fb7185');

    this.addHemi(root, 0xffeed6, 0x875436, 1.3);
    this.addRoomLight(root, 0xffdcb0, 24, 16, cx, fy + H - 0.5, cz + 1.5);
    this.addRoomLight(root, 0xff9a52, 18, 12, cx - 2.6, fy + 2.4, cz - 4.5);

    this.addIndoorNpc(root, {
      id: 'kit_chef',
      name: 'Chef Musa',
      role: 'Grill Master',
      greeting: 'Karibu sana! Fresh nyama choma just came off the embers — step up to the counter to order.',
      defaultY: fy,
      appearance: {
        gender: 'male',
        skinColor: '#5c3721',
        hairStyle: 'cap',
        hairColor: '#12100e',
        hatColor: '#f8fafc',
        topColor: '#f8fafc',
        topPattern: 'solid',
        accentColor: '#dc2626',
        pantsColor: '#1f2937',
        shoeColor: '#111827',
        hasApron: true,
        apronColor: '#991b1b',
      },
      waypoints: [{ x: cx + 1.0, z: cz - 4.6, pauseSec: 99, lookYaw: 0 }],
    });
    this.addIndoorNpc(root, {
      id: 'kit_server',
      name: 'Esther Nduta',
      role: 'Hostess',
      greeting: 'Have a seat at any table — our spiced chai is brewing hot!',
      defaultY: fy,
      speed: 1.25,
      appearance: {
        gender: 'female',
        skinColor: '#75482c',
        hairStyle: 'headwrap',
        hairColor: '#14110f',
        headwrapColor: '#dc2626',
        topColor: '#fef3c7',
        topPattern: 'solid',
        accentColor: '#b91c1c',
        pantsColor: '#292524',
        shoeColor: '#1f1712',
        hasApron: true,
        apronColor: '#b45309',
      },
      waypoints: [
        { x: cx - 1.2, z: cz + 3.4, pauseSec: 2.6, lookYaw: -Math.PI * 0.5 },
        { x: cx + 1.2, z: cz + 0.6, pauseSec: 2.8, lookYaw: Math.PI * 0.5 },
        { x: cx, z: cz - 1.2, pauseSec: 2.2, lookYaw: Math.PI },
      ],
    });
  }

  // ==================== 7. BRIAN'S DUKA (UPGRADED KITENGE BOUTIQUE & SHOP!) ====================

  private buildBriansDuka(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 12.8;
    const D = 11.4;
    const H = 4.1;

    const plankTex = createWoodFloorTexture(this.maxAniso, ['#a77b50', '#9a6e45', '#b4875b', '#8d633c'], 4, 4);
    this.track(plankTex);
    this.box(root, W, 0.2, D, this.mat({ map: plankTex, roughness: 0.62 }), cx, fy - 0.1, cz);

    const wallMat = this.mat({ color: 0xf2ebe0, roughness: 0.78 });
    const woodMat = this.mat({ color: 0x6e4322, roughness: 0.55 });
    const steel = this.mat({ color: 0xd1d5db, roughness: 0.26, metalness: 0.85 });

    this.box(root, W, H, 0.24, wallMat, cx, fy + H * 0.5, cz + D * 0.5 + 0.12);
    this.box(root, W, H, 0.24, wallMat, cx, fy + H * 0.5, cz - D * 0.5 - 0.12);
    this.box(root, 0.24, H, D, wallMat, cx - W * 0.5 - 0.12, fy + H * 0.5, cz);
    this.box(root, 0.24, H, D, wallMat, cx + W * 0.5 + 0.12, fy + H * 0.5, cz);
    this.box(root, W, 0.18, D, this.mat({ color: 0xe9e1d4, roughness: 0.8 }), cx, fy + H + 0.09, cz);

    // Checkout counter (opens Wardrobe shop!)
    this.box(root, 4.2, 1.04, 0.92, woodMat, cx, fy + 0.52, cz - 3.3);
    this.box(root, 4.36, 0.07, 1.04, this.mat({ color: 0xf8f4ec, roughness: 0.3 }), cx, fy + 1.07, cz - 3.3);
    this.box(root, 0.45, 0.34, 0.32, this.mat({ color: 0x1f2937, roughness: 0.3 }), cx + 1.1, fy + 1.26, cz - 3.3);
    const signTex = createSignTexture(this.maxAniso, '#0c4a6e', "BRIAN'S DUKA", 'KITENGE · STREETWEAR · ESSENTIALS', '#f0f9ff', '#38bdf8', 512, 128);
    this.track(signTex);
    this.box(root, 4.2, 0.98, 0.07, this.mat({ map: signTex, roughness: 0.35 }), cx, fy + 2.75, cz - D * 0.5 + 0.08);
    this.collisions.addBox('duka_counter', cx, cz - 3.3, 4.4, 1.08, 1.2, 'prop');
    this.interactables.push({
      id: 'duka_wardrobe',
      x: cx,
      y: fy,
      z: cz - 2.0,
      radius: 2.4,
      label: 'Browse Outfits & Kitenge',
      sublabel: "Brian's Duka Counter",
      shortTag: 'Shop',
      action: { type: 'shop', tab: 'wardrobe', title: "Brian's Duka" },
    });

    // Colorful Kitenge textile display racks along west & east walls
    const palette = [
      ['#0f4c5c', '#fef3c7', '#f59e0b'],
      ['#991b1b', '#fef3c7', '#fbbf24'],
      ['#065f46', '#ecfdf5', '#f59e0b'],
      ['#4c1d95', '#f5f3ff', '#f472b6'],
    ];
    for (let i = 0; i < 4; i++) {
      const kTex = createMudclothPatternTexture(this.maxAniso, palette[i][0], palette[i][1], palette[i][2], 1, 2);
      this.track(kTex);
      const side = i < 2 ? -1 : 1;
      const rz = cz - 1.4 + (i % 2) * 3.0;
      const rx = cx + side * 5.2;
      this.box(root, 0.12, 2.0, 2.2, woodMat, rx + side * 0.45, fy + 1.0, rz);
      this.cyl(root, 0.025, 0.025, 2.0, 8, steel, rx, fy + 1.65, rz).rotation.x = Math.PI * 0.5;
      // Draped hanging garments
      for (let g = -2; g <= 2; g++) {
        this.box(root, 0.42, 0.85, 0.16, this.mat({ map: kTex, roughness: 0.82 }), rx, fy + 1.18, rz + g * 0.34);
      }
      this.collisions.addBox(`duka_rack_${i}`, rx, rz, 0.9, 2.2, 1.9, 'prop');
    }

    // Center island display rack with folded kitenge bolts & mannequin stand
    this.box(root, 1.9, 0.82, 1.2, woodMat, cx - 2.2, fy + 0.41, cz + 1.2);
    this.box(root, 0.42, 0.22, 0.42, this.mat({ color: 0xe59a24, roughness: 0.78 }), cx - 2.6, fy + 0.93, cz + 1.2);
    this.box(root, 0.42, 0.22, 0.42, this.mat({ color: 0x0d9488, roughness: 0.78 }), cx - 1.8, fy + 0.93, cz + 1.2);
    this.collisions.addBox('duka_tbl_c', cx - 2.2, cz + 1.2, 1.95, 1.25, 1.0, 'prop');

    // Fitting-room mirror & sittable wooden stool
    const mirMat = this.mat({ color: 0xe0f2fe, roughness: 0.08, metalness: 0.88 });
    this.box(root, 0.06, 2.0, 1.1, mirMat, cx + 2.8, fy + 1.15, cz + 4.9);
    this.cyl(root, 0.28, 0.26, 0.46, 12, woodMat, cx + 2.4, fy + 0.23, cz + 1.6);
    this.interactables.push({
      id: 'sit_duka_stool',
      x: cx + 2.4,
      y: fy,
      z: cz + 1.6,
      radius: 1.5,
      label: 'Sit on Fitting Stool',
      sublabel: "Brian's Duka",
      shortTag: 'Sit',
      action: {
        type: 'sit',
        x: cx + 2.4,
        y: fy,
        z: cz + 1.6,
        yaw: -Math.PI * 0.5,
        standX: cx + 1.6,
        standZ: cz + 1.6,
        label: 'Fitting Stool',
      },
    });

    this.addPendantLamp(root, cx - 2.4, fy + H, cz + 0.8, 0.8, 0x0c4a6e);
    this.addPendantLamp(root, cx + 2.4, fy + H, cz + 0.8, 0.8, 0x0c4a6e);
    this.addPendantLamp(root, cx, fy + H, cz - 3.1, 0.8, 0xd97706);
    this.addLightSwitch(root, cx + 1.8, fy, cz + D * 0.5 - 0.08, 'north', "Brian's Duka");
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.2, '#38bdf8');

    this.addHemi(root, 0xfff8ef, 0x8b7054, 1.35);
    this.addRoomLight(root, 0xfff0d4, 24, 15, cx, fy + H - 0.4, cz + 0.5);
    this.addRoomLight(root, 0xffe6ba, 16, 12, cx, fy + H - 0.5, cz - 3.4);

    this.addIndoorNpc(root, {
      id: 'duka_clerk',
      name: 'Lucy Mwende',
      role: 'Boutique Assistant',
      greeting: 'Karibu! Fresh kitenge prints and tailored blazers just landed — check the counter!',
      defaultY: fy,
      appearance: {
        gender: 'female',
        skinColor: '#76482c',
        hairStyle: 'cornrows',
        hairColor: '#14110f',
        topColor: '#0284c7',
        topPattern: 'kitenge',
        accentColor: '#fbbf24',
        pantsColor: '#1e293b',
        shoeColor: '#f3f4f6',
      },
      waypoints: [{ x: cx - 0.4, z: cz - 4.4, pauseSec: 99, lookYaw: 0 }],
    });
    this.addIndoorNpc(root, {
      id: 'duka_cust',
      name: 'Kevin Jr.',
      role: 'Shopper',
      greeting: 'Trying to decide between the Maasai Sunset print and the button-down look!',
      defaultY: fy,
      speed: 1.1,
      appearance: {
        gender: 'male',
        skinColor: '#5c3621',
        hairStyle: 'afro',
        hairColor: '#14110f',
        topColor: '#ca8a04',
        topPattern: 'solid',
        accentColor: '#1f2937',
        pantsColor: '#1f2937',
        shoeColor: '#f8fafc',
      },
      waypoints: [
        { x: cx - 3.4, z: cz - 0.8, pauseSec: 3.2, lookYaw: -Math.PI * 0.5 },
        { x: cx - 3.4, z: cz + 2.8, pauseSec: 2.6, lookYaw: -Math.PI * 0.5 },
        { x: cx + 1.2, z: cz + 2.8, pauseSec: 3.0, lookYaw: Math.PI * 0.5 },
      ],
    });
  }

  // ==================== 8. PWANI SPICE CAFÉ (UPGRADED SWAHILI LANTERN LOUNGE!) ====================

  private buildPwaniCafe(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 13.6;
    const D = 11.4;
    const H = 4.15;

    const sandTile = createTiledFloorTexture(this.maxAniso, '#ece1cd', '#e1d3bb', '#bfb096', 4, 5, 4);
    this.track(sandTile);
    this.box(root, W, 0.2, D, this.mat({ map: sandTile, roughness: 0.54 }), cx, fy - 0.1, cz);

    const coralWall = this.mat({ color: 0xf4ede0, roughness: 0.82 });
    const teakMat = this.mat({ color: 0x6b3e1f, roughness: 0.54 });
    const tealMat = this.mat({ color: 0x0f766e, roughness: 0.65 });
    const metalMat = this.mat({ color: 0x292524, roughness: 0.38, metalness: 0.7 });

    this.box(root, W, H, 0.24, coralWall, cx, fy + H * 0.5, cz + D * 0.5 + 0.12);
    this.box(root, W, H, 0.24, coralWall, cx, fy + H * 0.5, cz - D * 0.5 - 0.12);
    this.box(root, 0.24, H, D, coralWall, cx + W * 0.5 + 0.12, fy + H * 0.5, cz);
    this.box(root, W, 0.18, D, coralWall, cx, fy + H + 0.09, cz);

    // West arched coastal window overlooking sparkling Indian Ocean!
    const oceanTex = createSkylineVistaTexture(this.maxAniso, 'ocean');
    this.track(oceanTex);
    this.box(root, 0.12, H + 0.6, D + 1, this.mat({ map: oceanTex, emissive: 0xffffff, emissiveMap: oceanTex, emissiveIntensity: 0.58 }), cx - W * 0.5 - 1.1, fy + H * 0.5, cz);
    this.box(root, 0.28, 0.85, D, coralWall, cx - W * 0.5 + 0.08, fy + 0.42, cz);
    this.box(root, 0.28, 0.9, D, coralWall, cx - W * 0.5 + 0.08, fy + H - 0.45, cz);
    for (const pz of [-5.2, -1.7, 1.7, 5.2]) {
      this.box(root, 0.30, H, 0.55, coralWall, cx - W * 0.5 + 0.08, fy + H * 0.5, cz + pz);
    }

    // Espresso & spiced chai counter + glass pastry case (opens restaurant menu!)
    this.box(root, 5.4, 1.06, 0.96, teakMat, cx + 1.4, fy + 0.53, cz - 3.3);
    this.box(root, 5.56, 0.07, 1.08, this.mat({ color: 0xf7f2e8, roughness: 0.3 }), cx + 1.4, fy + 1.09, cz - 3.3);
    // Espresso machine + pastry case
    this.box(root, 0.72, 0.48, 0.46, this.mat({ color: 0xd1d5db, roughness: 0.22, metalness: 0.85 }), cx + 0.1, fy + 1.36, cz - 3.35);
    this.box(root, 1.15, 0.44, 0.58, this.mat({ color: 0xcffafe, transparent: true, opacity: 0.42, roughness: 0.08 }), cx + 2.2, fy + 1.34, cz - 3.25);
    this.box(root, 0.95, 0.10, 0.42, this.mat({ color: 0xd97706, roughness: 0.7 }), cx + 2.2, fy + 1.22, cz - 3.25);
    const cafeSign = createSignTexture(this.maxAniso, '#115e59', 'PWANI SPICE CAFÉ', 'CARDAMOM ESPRESSO · MAHAMRI', '#f0fdfa', '#2dd4bf', 512, 128);
    this.track(cafeSign);
    this.box(root, 4.2, 0.96, 0.07, this.mat({ map: cafeSign, roughness: 0.35 }), cx + 1.4, fy + 2.75, cz - D * 0.5 + 0.08);
    this.collisions.addBox('cafe_counter', cx + 1.4, cz - 3.3, 5.6, 1.1, 1.2, 'prop');
    this.interactables.push({
      id: 'cafe_order',
      x: cx + 1.4,
      y: fy,
      z: cz - 2.0,
      radius: 2.4,
      label: 'Order Chai & Pastries',
      sublabel: 'Pwani Spice Café Bar',
      shortTag: 'Eat',
      action: { type: 'shop', tab: 'restaurant', title: 'Pwani Spice Café' },
    });

    // Turquoise woven lounge rug + dining sets + cushioned sofa
    const rugTex = createMudclothPatternTexture(this.maxAniso, '#0f766e', '#f0fdfa', '#fbbf24', 2, 2);
    this.track(rugTex);
    this.box(root, 5.4, 0.025, 3.6, this.mat({ map: rugTex, roughness: 0.92 }), cx - 2.4, fy + 0.015, cz + 1.8);
    this.addDiningSet(root, cx - 3.4, fy, cz + 0.4, 'cafe_t1', 'Pwani Spice Café', teakMat, tealMat, metalMat, true);
    this.addDiningSet(root, cx - 3.4, fy, cz + 3.2, 'cafe_t2', 'Pwani Spice Café', teakMat, tealMat, metalMat, true);
    this.addSofa(root, cx + 4.4, fy, cz + 1.6, 2.8, -Math.PI * 0.5, 0x0f766e, rugTex, 'cafe_sofa', 'Lantern Lounge Sofa', 'Pwani Spice Café');

    this.addPottedTree(root, cx - 5.2, fy, cz - 4.2, 1.05, 0xc77d4b, true);
    this.addPendantLamp(root, cx - 3.2, fy + H, cz + 1.8, 0.88, 0xd9a441, 0xffe4a8, 0.28);
    this.addPendantLamp(root, cx + 3.4, fy + H, cz + 1.6, 0.88, 0xd9a441, 0xffe4a8, 0.28);
    this.addPendantLamp(root, cx + 1.4, fy + H, cz - 3.2, 0.82, 0xd9a441, 0xffe4a8, 0.24);
    this.addLightSwitch(root, cx + 1.9, fy, cz + D * 0.5 - 0.08, 'north', 'Pwani Spice Café');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.2, '#2dd4bf');

    this.addHemi(root, 0xfff8ee, 0x8f806b, 1.38);
    this.addRoomLight(root, 0xffe6bc, 24, 15, cx, fy + H - 0.4, cz + 0.6);
    this.addRoomLight(root, 0xdcf7ff, 16, 12, cx - 5.0, fy + 2.8, cz + 0.8);

    this.addIndoorNpc(root, {
      id: 'cafe_barista',
      name: 'Zainab Ali',
      role: 'Head Barista',
      greeting: 'Karibu! Fresh mahamri and cardamom espresso right at the bar.',
      defaultY: fy,
      appearance: {
        gender: 'female',
        skinColor: '#8d5b3a',
        hairStyle: 'headwrap',
        hairColor: '#14110f',
        headwrapColor: '#0f766e',
        topColor: '#f5f0e6',
        topPattern: 'solid',
        accentColor: '#14b8a6',
        pantsColor: '#292524',
        shoeColor: '#452817',
        hasApron: true,
        apronColor: '#115e59',
      },
      waypoints: [{ x: cx + 1.2, z: cz - 4.4, pauseSec: 99, lookYaw: 0 }],
    });
    this.addIndoorNpc(root, {
      id: 'cafe_patron',
      name: 'Farid Juma',
      role: 'Local Writer',
      greeting: 'Best ocean breeze in Pwani right beside these arches.',
      defaultY: fy,
      speed: 1.05,
      appearance: {
        gender: 'male',
        skinColor: '#7e4f31',
        hairStyle: 'fade',
        hairColor: '#14110f',
        topColor: '#14532d',
        topPattern: 'stripe',
        accentColor: '#fde047',
        pantsColor: '#cbb89d',
        shoeColor: '#78350f',
      },
      waypoints: [
        { x: cx + 1.2, z: cz + 1.2, pauseSec: 3.4, lookYaw: -Math.PI * 0.4 },
        { x: cx - 0.8, z: cz - 0.8, pauseSec: 2.8, lookYaw: -Math.PI * 0.5 },
      ],
    });
  }

  // ==================== 9. CENTRAL STATION CAFÉ & TRANSIT OFFICE ====================

  private buildStationCafe(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 13.6;
    const D = 11.0;
    const H = 4.1;

    const tileTex = createTiledFloorTexture(this.maxAniso, '#d4c3aa', '#c6b397', '#9c886c', 4, 5, 4);
    this.track(tileTex);
    this.box(root, W, 0.2, D, this.mat({ map: tileTex, roughness: 0.48 }), cx, fy - 0.1, cz);

    const creamWall = this.mat({ color: 0xf3ece0, roughness: 0.8 });
    const coffeeWall = this.mat({ color: 0x3b2a20, roughness: 0.75 });
    const teakMat = this.mat({ color: 0x6d3f1e, roughness: 0.5 });
    const brassMat = this.mat({ color: 0xd9a441, roughness: 0.28, metalness: 0.82 });
    const metalMat = this.mat({ color: 0x26292e, roughness: 0.35, metalness: 0.72 });
    const cushionMat = this.mat({ color: 0x92400e, roughness: 0.76 });

    // South, North, West walls + glazed East station window wall
    this.box(root, W, H, 0.24, creamWall, cx, fy + H * 0.5, cz + D * 0.5 + 0.12);
    this.box(root, W, H, 0.24, coffeeWall, cx, fy + H * 0.5, cz - D * 0.5 - 0.12);
    this.box(root, 0.24, H, D, creamWall, cx - W * 0.5 - 0.12, fy + H * 0.5, cz);
    this.box(root, W, 0.18, D, this.mat({ color: 0xefe7da, roughness: 0.78 }), cx, fy + H + 0.09, cz);

    // East wall window looking out toward Central Grand Station skyline
    const skyTex = createSkylineVistaTexture(this.maxAniso, 'city');
    this.track(skyTex);
    this.box(
      root,
      0.12,
      H + 0.4,
      D + 1.2,
      this.mat({ map: skyTex, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0.55 }),
      cx + W * 0.5 + 1.1,
      fy + H * 0.5,
      cz
    );
    this.box(root, 0.26, 0.9, D, coffeeWall, cx + W * 0.5 + 0.06, fy + 0.45, cz);
    this.box(root, 0.26, 0.85, D, coffeeWall, cx + W * 0.5 + 0.06, fy + H - 0.42, cz);
    for (const pz of [-4.6, -1.5, 1.6, 4.6]) {
      this.box(root, 0.28, H, 0.32, coffeeWall, cx + W * 0.5 + 0.06, fy + H * 0.5, cz + pz);
    }

    // Coffee & chai service counter (east-north)
    this.box(root, 4.6, 1.04, 0.92, teakMat, cx + 2.6, fy + 0.52, cz - 3.1);
    this.box(root, 4.76, 0.07, 1.02, this.mat({ color: 0xf7f2e8, roughness: 0.28 }), cx + 2.6, fy + 1.07, cz - 3.1);
    this.box(root, 0.74, 0.48, 0.46, this.mat({ color: 0xd1d5db, roughness: 0.22, metalness: 0.85 }), cx + 1.5, fy + 1.34, cz - 3.15);
    this.box(root, 1.05, 0.42, 0.54, this.mat({ color: 0xdcfce7, transparent: true, opacity: 0.42, roughness: 0.08 }), cx + 3.4, fy + 1.32, cz - 3.05);
    const cafeSign = createSignTexture(
      this.maxAniso,
      '#29180e',
      'STATION CAFÉ',
      'HIGHLAND COFFEE · TRANSIT LOUNGE',
      '#fef3c7',
      '#e59a24',
      512,
      128
    );
    this.track(cafeSign);
    this.box(root, 4.2, 0.95, 0.07, this.mat({ map: cafeSign, roughness: 0.35 }), cx + 2.6, fy + 2.75, cz - D * 0.5 + 0.08);
    this.collisions.addBox('stncafe_counter', cx + 2.6, cz - 3.1, 4.8, 1.06, 1.2, 'prop');
    this.interactables.push({
      id: 'station_cafe_menu',
      x: cx + 2.6,
      y: fy,
      z: cz - 1.8,
      radius: 2.2,
      label: 'Order Highland Coffee & Chai',
      sublabel: 'Station Café Counter',
      shortTag: 'Eat',
      action: { type: 'shop', tab: 'restaurant', title: 'Central Station Café' },
    });

    // === FEATURE CONVERSATION BOOTH (west-north alcove for Malik & Juma!) ===
    const bx = cx - 2.9;
    const bz = cz - 0.9;
    const rugTex = createMudclothPatternTexture(this.maxAniso, '#451a03', '#fef3c7', '#e59a24', 2, 2);
    this.track(rugTex);
    this.box(root, 4.0, 0.025, 3.4, this.mat({ map: rugTex, roughness: 0.92 }), bx, fy + 0.015, bz);
    // Booth wood wall dado + warm framed skyline artwork
    this.addWallArt(root, cx - W * 0.5 + 0.06, fy + 1.9, bz, 1.6, 1.05, Math.PI * 0.5, '#78350f', '#fef3c7', '#f59e0b');
    // Table between Malik (north side, facing South yaw=0) and Juma (south side, facing North yaw=PI)
    this.box(root, 1.48, 0.06, 0.92, teakMat, bx, fy + 0.76, bz);
    this.cyl(root, 0.06, 0.08, 0.72, 8, metalMat, bx, fy + 0.38, bz);
    this.box(root, 0.7, 0.04, 0.52, metalMat, bx, fy + 0.02, bz);
    // Two ceramic steaming chai mugs + folded transit ledger notebook
    const mugMat = this.mat({ color: 0xf8f3eb, roughness: 0.28 });
    this.cyl(root, 0.055, 0.045, 0.12, 10, mugMat, bx - 0.28, fy + 0.85, bz - 0.18);
    this.cyl(root, 0.055, 0.045, 0.12, 10, mugMat, bx + 0.25, fy + 0.85, bz + 0.20);
    this.box(root, 0.32, 0.03, 0.24, this.mat({ color: 0x1e3a5f, roughness: 0.65 }), bx + 0.14, fy + 0.81, bz - 0.04);

    const malikChairZ = bz - 0.82;
    const jumaChairZ = bz + 0.82;
    // Malik's chair (north of table, backrest north)
    this.box(root, 0.56, 0.08, 0.52, cushionMat, bx, fy + 0.45, malikChairZ);
    this.box(root, 0.56, 0.52, 0.08, teakMat, bx, fy + 0.74, malikChairZ - 0.24);
    this.box(root, 0.05, 0.44, 0.05, metalMat, bx - 0.23, fy + 0.22, malikChairZ - 0.20);
    this.box(root, 0.05, 0.44, 0.05, metalMat, bx + 0.23, fy + 0.22, malikChairZ - 0.20);
    this.box(root, 0.05, 0.44, 0.05, metalMat, bx - 0.23, fy + 0.22, malikChairZ + 0.20);
    this.box(root, 0.05, 0.44, 0.05, metalMat, bx + 0.23, fy + 0.22, malikChairZ + 0.20);

    // Juma's chair (south of table, backrest south)
    this.box(root, 0.56, 0.08, 0.52, cushionMat, bx, fy + 0.45, jumaChairZ);
    this.box(root, 0.56, 0.52, 0.08, teakMat, bx, fy + 0.74, jumaChairZ + 0.24);
    this.box(root, 0.05, 0.44, 0.05, metalMat, bx - 0.23, fy + 0.22, jumaChairZ - 0.20);
    this.box(root, 0.05, 0.44, 0.05, metalMat, bx + 0.23, fy + 0.22, jumaChairZ - 0.20);
    this.box(root, 0.05, 0.44, 0.05, metalMat, bx - 0.23, fy + 0.22, jumaChairZ + 0.20);
    this.box(root, 0.05, 0.44, 0.05, metalMat, bx + 0.23, fy + 0.22, jumaChairZ + 0.20);

    this.collisions.addBox('stncafe_booth_tbl', bx, bz, 1.56, 1.0, 0.85, 'prop');
    this.collisions.addBox('stncafe_malik_seat', bx, malikChairZ, 0.65, 0.65, 1.4, 'prop');

    // Seated Malik actor at the booth
    const malikRig = new CharacterRig(
      {
        gender: 'male',
        skinColor: '#7a4d2f',
        hairStyle: 'fade',
        hairColor: '#171310',
        topColor: '#991b1b',
        topPattern: 'blazer',
        accentColor: '#f59e0b',
        pantsColor: '#1f2937',
        shoeColor: '#111827',
        hasWatch: true,
      },
      this.contactShadowTex,
      false
    );
    malikRig.root.position.set(bx, fy, malikChairZ);
    malikRig.root.rotation.set(0, 0, 0);
    malikRig.update(0.016, 'seated_talk', 0.1, 0, 0, 0, 0, 'warm');
    root.add(malikRig.root);
    this.malikCafeActor = {
      rig: malikRig,
      chairX: bx,
      chairY: fy,
      chairZ: malikChairZ,
      jumaChairX: bx,
      jumaChairZ,
      tableX: bx,
      tableZ: bz,
      yaw: 0,
    };

    this.interactables.push({
      id: 'stncafe_malik_booth',
      x: bx,
      y: fy,
      z: jumaChairZ + 0.85,
      radius: 2.35,
      label: 'Sit & Talk with Malik',
      sublabel: 'Central Station Café Booth',
      shortTag: 'Talk',
      action: { type: 'malik_booth' },
    });

    // Additional background café seating & greenery
    this.addDiningSet(root, cx + 3.4, fy, cz + 0.6, 'stncafe_t1', 'Station Café', teakMat, cushionMat, metalMat, true);
    this.addDiningSet(root, cx + 3.4, fy, cz + 3.0, 'stncafe_t2', 'Station Café', teakMat, cushionMat, metalMat, true);
    this.addPottedTree(root, cx - 5.4, fy, cz - 4.1, 1.0, 0xc77d4b, true);
    this.addPottedTree(root, cx + 5.4, fy, cz + 4.1, 0.95, 0xc77d4b, true);

    this.addPendantLamp(root, bx, fy + H, bz, 0.92, 0xd9a441, 0xffe4a8, 0.26);
    this.addPendantLamp(root, cx + 2.6, fy + H, cz - 2.9, 0.82, 0x3b2a20, 0xffe4a8, 0.24);
    this.addPendantLamp(root, cx + 3.4, fy + H, cz + 1.8, 0.85, 0xd9a441, 0xffe4a8, 0.24);
    this.addLightSwitch(root, cx + 2.0, fy, cz + D * 0.5 - 0.08, 'north', 'Central Station Café');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.2, '#e59a24');

    // Warm golden ambient + brass sconce glow for flattering multi-angle dialogue framing
    this.addHemi(root, 0xfff7ea, 0x7c624a, 1.42);
    this.addRoomLight(root, 0xffe3b5, 24, 15, bx, fy + H - 0.5, bz + 0.2);
    this.addRoomLight(root, 0xfff0d4, 20, 14, cx + 2.2, fy + H - 0.4, cz - 1.2);
    this.addRoomLight(root, 0xffe9c8, 15, 12, bx - 1.8, fy + 2.5, bz + 1.4);

    // Subtle background café staff & regular patron (wired to AFI & distinct persistent voices)
    this.addCatalogIndoorNpc(
      root,
      'station_barista',
      fy,
      [
        { x: cx + 2.2, z: cz - 4.1, pauseSec: 5.5, lookYaw: 0 },
        { x: cx + 3.6, z: cz - 4.1, pauseSec: 4.5, lookYaw: 0 },
      ],
      0.75
    );
    this.addIndoorNpc(root, {
      id: 'stncafe_guest',
      name: 'Bramwel Ochieng',
      role: 'Rail Commuter',
      greeting: 'Nothing beats spiced Kenyan tea before catching the express train.',
      defaultY: fy,
      speed: 0.85,
      appearance: {
        gender: 'male',
        skinColor: '#673f25',
        hairStyle: 'fade',
        hairColor: '#14110f',
        topColor: '#1e3a5f',
        topPattern: 'buttondown',
        accentColor: '#e59a24',
        pantsColor: '#374151',
        shoeColor: '#1f2937',
        hasGlasses: true,
      },
      waypoints: [
        { x: cx + 1.5, z: cz + 1.2, pauseSec: 4.8, lookYaw: Math.PI * 0.45 },
        { x: cx + 1.5, z: cz + 3.2, pauseSec: 4.2, lookYaw: Math.PI * 0.5 },
      ],
    });
  }

  // ==================== 10. JUMA'S STARTER BEDSITTER (KARIOKOR QUIET BEDSITTER) ====================

  private buildJumaBedsitter(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 8.8;
    const D = 8.6;
    const H = 3.35;

    const tileTex = createTiledFloorTexture(this.maxAniso, '#d4c8b8', '#c8bba8', '#a3947e', 4, 4, 4);
    this.track(tileTex);
    this.box(root, W, 0.2, D, this.mat({ map: tileTex, roughness: 0.56 }), cx, fy - 0.1, cz);

    const creamWall = this.mat({ color: 0xf4eee4, roughness: 0.82 });
    const terracotta = this.mat({ color: 0xb4532a, roughness: 0.78 });
    const woodMat = this.mat({ color: 0x704222, roughness: 0.54 });
    const darkMetal = this.mat({ color: 0x26292f, roughness: 0.35, metalness: 0.72 });

    this.box(root, W, H, 0.22, creamWall, cx, fy + H * 0.5, cz + D * 0.5 + 0.11);
    this.box(root, W, H, 0.22, terracotta, cx, fy + H * 0.5, cz - D * 0.5 - 0.11);
    this.box(root, 0.22, H, D, creamWall, cx - W * 0.5 - 0.11, fy + H * 0.5, cz);
    this.box(root, 0.22, H, D, creamWall, cx + W * 0.5 + 0.11, fy + H * 0.5, cz);
    this.box(root, W, 0.16, D, this.mat({ color: 0xf5f2eb, roughness: 0.8 }), cx, fy + H + 0.08, cz);

    // North window vista overlooking Kilimani trees
    const skyTex = createSkylineVistaTexture(this.maxAniso, 'city');
    this.track(skyTex);
    this.box(
      root,
      3.4,
      1.6,
      0.06,
      this.mat({ map: skyTex, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0.45 }),
      cx,
      fy + 1.9,
      cz - D * 0.5 + 0.05
    );

    // Woven Kenyan rug
    const rugTex = createMudclothPatternTexture(this.maxAniso, '#065f46', '#fef3c7', '#f59e0b', 2, 2);
    this.track(rugTex);
    this.box(root, 3.2, 0.024, 2.4, this.mat({ map: rugTex, roughness: 0.92 }), cx - 0.2, fy + 0.015, cz + 0.4);

    // Single bed against west-north corner (restable)
    const bx = cx - 2.9;
    const bz = cz - 2.3;
    this.box(root, 2.0, 0.36, 1.35, woodMat, bx, fy + 0.18, bz);
    this.box(root, 1.9, 0.22, 1.26, this.mat({ color: 0xf8f5ef, roughness: 0.85 }), bx, fy + 0.46, bz);
    this.box(root, 0.95, 0.24, 1.28, this.mat({ map: rugTex, roughness: 0.85 }), bx + 0.45, fy + 0.47, bz);
    this.box(root, 0.38, 0.14, 0.65, this.mat({ color: 0xffffff, roughness: 0.85 }), bx - 0.7, fy + 0.63, bz);
    this.collisions.addBox('bed_starter', bx, bz, 2.1, 1.45, 0.75, 'prop');
    this.interactables.push({
      id: 'bedsitter_rest',
      x: bx + 1.35,
      y: fy,
      z: bz,
      radius: 1.85,
      label: 'Rest on Starter Bed',
      sublabel: 'Kariokor Quiet Bedsitter',
      shortTag: 'Rest',
      action: {
        type: 'rest',
        title: 'Kariokor Quiet Bedsitter',
        detail: 'Rested cleanly in your new starter room — health & stamina restored to 100%!',
      },
    });

    // Study desk with Juma's luggage & father's archived folder
    this.box(root, 1.35, 0.06, 0.68, woodMat, cx + 2.7, fy + 0.74, cz - 2.8);
    this.box(root, 0.07, 0.72, 0.62, woodMat, cx + 2.1, fy + 0.36, cz - 2.8);
    this.box(root, 0.07, 0.72, 0.62, woodMat, cx + 3.3, fy + 0.36, cz - 2.8);
    this.box(root, 0.38, 0.04, 0.28, this.mat({ color: 0xb45309, roughness: 0.65 }), cx + 2.65, fy + 0.79, cz - 2.8);
    this.collisions.addBox('bed_desk', cx + 2.7, cz - 2.8, 1.45, 0.78, 0.85, 'prop');
    this.interactables.push({
      id: 'bedsitter_ledger',
      x: cx + 2.6,
      y: fy,
      z: cz - 1.9,
      radius: 1.7,
      label: "Examine Father's Travel Folder",
      sublabel: 'Study Desk',
      shortTag: 'Info',
      action: {
        type: 'info',
        title: "Father's Transport Ledger Clippings",
        detail:
          'Weathered route receipts from Mji Mkuu Co-op stamped 1998 — Malik may know who still holds the full archives.',
      },
    });

    // Kitchenette counter + kettle + wardrobe
    this.box(root, 0.74, 0.86, 2.2, woodMat, cx + 3.85, fy + 0.43, cz + 0.4);
    this.box(root, 0.78, 0.06, 2.25, this.mat({ color: 0xe5e7eb, roughness: 0.28 }), cx + 3.85, fy + 0.89, cz + 0.4);
    this.cyl(root, 0.11, 0.13, 0.24, 10, darkMetal, cx + 3.8, fy + 1.04, cz + 0.1);
    this.collisions.addBox('bed_kitch', cx + 3.85, cz + 0.4, 0.86, 2.3, 1.0, 'prop');

    this.box(root, 0.72, 2.15, 1.35, woodMat, cx - 3.9, fy + 1.08, cz + 0.8);
    this.collisions.addBox('bed_ward', cx - 3.9, cz + 0.8, 0.8, 1.45, 2.2, 'prop');
    this.interactables.push({
      id: 'bedsitter_wardrobe',
      x: cx - 3.0,
      y: fy,
      z: cz + 0.8,
      radius: 1.75,
      label: 'Change Outfit',
      sublabel: 'Starter Wardrobe',
      shortTag: 'Shop',
      action: { type: 'shop', tab: 'wardrobe', title: 'Juma’s Wardrobe' },
    });

    // Sittable woven wooden stool near center rug
    this.cyl(root, 0.26, 0.24, 0.46, 12, woodMat, cx + 0.8, fy + 0.23, cz + 0.4);
    this.interactables.push({
      id: 'bedsitter_stool',
      x: cx + 0.8,
      y: fy,
      z: cz + 0.4,
      radius: 1.45,
      label: 'Sit & Unwind',
      sublabel: 'Kariokor Bedsitter',
      shortTag: 'Sit',
      action: {
        type: 'sit',
        x: cx + 0.8,
        y: fy,
        z: cz + 0.4,
        yaw: -Math.PI * 0.5,
        standX: cx + 0.1,
        standZ: cz + 0.4,
        label: 'Woven Stool',
      },
    });

    this.addPottedTree(root, cx - 3.6, fy, cz + 3.3, 0.8, 0xc77d4b, true);
    this.addPendantLamp(root, cx, fy + H, cz - 0.3, 0.65, 0xd97706, 0xffe6ba, 0.24);
    this.addLightSwitch(root, cx + 1.5, fy, cz + D * 0.5 - 0.08, 'north', 'Kariokor Bedsitter');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.0, '#34d399');

    this.addHemi(root, 0xfff8ed, 0x8c775c, 1.38);
    this.addRoomLight(root, 0xffebc6, 20, 12, cx, fy + H - 0.35, cz - 0.2);
  }

  // ==================== 11. KILIMANI COURTYARD STUDIO ====================

  private buildJumaStudio(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 12.0;
    const D = 10.4;
    const H = 3.5;

    const oakTex = createWoodFloorTexture(this.maxAniso, ['#b5895e', '#a97d52', '#bf9468', '#9c7147'], 4, 4);
    this.track(oakTex);
    this.box(root, W, 0.2, D, this.mat({ map: oakTex, roughness: 0.56 }), cx, fy - 0.1, cz);

    const plasterWall = this.mat({ color: 0xf2ede4, roughness: 0.8 });
    const tealAccent = this.mat({ color: 0x0f5f58, roughness: 0.72 });
    const walnutMat = this.mat({ color: 0x62391b, roughness: 0.48 });
    const darkMetal = this.mat({ color: 0x1f242c, roughness: 0.32, metalness: 0.72 });

    this.box(root, W, H, 0.22, plasterWall, cx, fy + H * 0.5, cz + D * 0.5 + 0.11);
    this.box(root, W, H, 0.22, tealAccent, cx, fy + H * 0.5, cz - D * 0.5 - 0.11);
    this.box(root, 0.22, H, D, plasterWall, cx - W * 0.5 - 0.11, fy + H * 0.5, cz);
    this.box(root, 0.22, H, D, plasterWall, cx + W * 0.5 + 0.11, fy + H * 0.5, cz);
    this.box(root, W, 0.18, D, this.mat({ color: 0xf6f3ed, roughness: 0.78 }), cx, fy + H + 0.09, cz);

    // Courtyard skyline window
    const skyTex = createSkylineVistaTexture(this.maxAniso, 'city');
    this.track(skyTex);
    this.box(
      root,
      5.4,
      2.1,
      0.06,
      this.mat({ map: skyTex, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0.5 }),
      cx,
      fy + 1.85,
      cz - D * 0.5 + 0.05
    );

    // Decorative timber slat screen between sleep zone & lounge
    for (let sx = -1.1; sx <= -0.1; sx += 0.25) {
      this.box(root, 0.08, H - 0.2, 0.16, walnutMat, cx + sx, fy + (H - 0.2) * 0.5, cz - 1.6);
    }
    this.collisions.addBox('studio_screen', cx - 0.6, cz - 1.6, 1.2, 0.24, H, 'prop');

    // Bed zone (west-north)
    const rugTex = createMudclothPatternTexture(this.maxAniso, '#0f4c5c', '#f0f9ff', '#38bdf8', 2, 2);
    this.track(rugTex);
    const bx = cx - 3.9;
    const bz = cz - 2.6;
    this.box(root, 2.15, 0.38, 1.82, walnutMat, bx, fy + 0.19, bz);
    this.box(root, 2.05, 0.24, 1.72, this.mat({ color: 0xfaf7f0, roughness: 0.85 }), bx, fy + 0.48, bz);
    this.box(root, 0.85, 0.26, 1.74, this.mat({ color: 0x0284c7, roughness: 0.8 }), bx + 0.52, fy + 0.49, bz);
    this.box(root, 0.4, 0.14, 0.65, this.mat({ color: 0xffffff, roughness: 0.85 }), bx - 0.72, fy + 0.66, bz - 0.42);
    this.box(root, 0.4, 0.14, 0.65, this.mat({ color: 0xffffff, roughness: 0.85 }), bx - 0.72, fy + 0.66, bz + 0.42);
    this.collisions.addBox('studio_bed', bx, bz, 2.25, 1.9, 0.8, 'prop');
    this.interactables.push({
      id: 'studio_rest',
      x: bx + 1.5,
      y: fy,
      z: bz,
      radius: 1.9,
      label: 'Rest on Studio Bed',
      sublabel: 'Kilimani Courtyard Studio',
      shortTag: 'Rest',
      action: {
        type: 'rest',
        title: 'Kilimani Courtyard Studio',
        detail: 'Quiet evening breeze through the courtyard — health & stamina restored to 100%!',
      },
    });

    // Lounge sofa + coffee table (west-south)
    this.box(root, 3.8, 0.025, 2.8, this.mat({ map: rugTex, roughness: 0.92 }), cx - 3.2, fy + 0.015, cz + 2.1);
    this.addSofa(root, cx - 3.3, fy, cz + 3.4, 2.5, Math.PI, 0x334155, rugTex, 'studio_sofa', 'Studio Sofa', 'Kilimani Studio');
    this.box(root, 1.2, 0.06, 0.68, walnutMat, cx - 3.3, fy + 0.42, cz + 1.9);
    this.collisions.addBox('studio_coffee', cx - 3.3, cz + 1.9, 1.28, 0.76, 0.5, 'prop');

    // Study desk with father's notes & lamp (east-north)
    this.box(root, 1.8, 0.07, 0.78, walnutMat, cx + 3.6, fy + 0.76, cz - 3.8);
    this.box(root, 0.08, 0.74, 0.7, walnutMat, cx + 2.8, fy + 0.37, cz - 3.8);
    this.box(root, 0.08, 0.74, 0.7, walnutMat, cx + 4.4, fy + 0.37, cz - 3.8);
    this.box(root, 0.44, 0.04, 0.32, this.mat({ color: 0xb45309, roughness: 0.62 }), cx + 3.5, fy + 0.81, cz - 3.8);
    this.collisions.addBox('studio_desk', cx + 3.6, cz - 3.8, 1.9, 0.86, 0.9, 'prop');
    this.interactables.push({
      id: 'studio_ledger',
      x: cx + 3.6,
      y: fy,
      z: cz - 2.9,
      radius: 1.8,
      label: "Inspect Father's Records Desk",
      sublabel: 'Kilimani Studio',
      shortTag: 'Info',
      action: {
        type: 'info',
        title: "Father's Business Notes",
        detail:
          'Handwritten notes cross-referencing Mji Mkuu Co-op routes and Westgate zoning files.',
      },
    });

    // Kitchenette + granite breakfast bar (east-south)
    this.box(root, 0.78, 0.88, 3.2, this.mat({ color: 0xf4f2ee, roughness: 0.35 }), cx + 5.4, fy + 0.44, cz + 1.4);
    this.box(root, 0.84, 0.07, 3.28, darkMetal, cx + 5.4, fy + 0.91, cz + 1.4);
    this.collisions.addBox('studio_kitch', cx + 5.4, cz + 1.4, 0.92, 3.35, 1.1, 'prop');

    // Wardrobe (west center wall)
    this.box(root, 0.65, 2.25, 1.8, walnutMat, cx - 5.45, fy + 1.12, cz + 0.3);
    this.collisions.addBox('studio_wardrobe', cx - 5.45, cz + 0.3, 0.74, 1.9, 2.3, 'prop');
    this.interactables.push({
      id: 'studio_wardrobe_open',
      x: cx - 4.4,
      y: fy,
      z: cz + 0.3,
      radius: 1.8,
      label: 'Open Wardrobe',
      sublabel: 'Kilimani Studio',
      shortTag: 'Shop',
      action: { type: 'shop', tab: 'wardrobe', title: 'Juma’s Studio Wardrobe' },
    });

    this.addPottedTree(root, cx + 5.0, fy, cz - 4.2, 0.95, 0xded6c8, true);
    this.addPendantLamp(root, cx - 3.2, fy + H, cz + 2.0, 0.72, 0x1e293b, 0xffe6ba, 0.24);
    this.addPendantLamp(root, cx + 3.4, fy + H, cz - 1.2, 0.72, 0xd9a441, 0xffe6ba, 0.22);
    this.addLightSwitch(root, cx + 1.6, fy, cz + D * 0.5 - 0.08, 'north', 'Kilimani Courtyard Studio');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.2, '#38bdf8');

    this.addHemi(root, 0xfff8ef, 0x927c62, 1.38);
    this.addRoomLight(root, 0xffe8c6, 22, 14, cx - 2.4, fy + H - 0.4, cz + 0.6);
    this.addRoomLight(root, 0xfff3dc, 18, 13, cx + 3.0, fy + H - 0.4, cz - 0.8);
  }

  // ==================== 12. ACACIA EXECUTIVE LOFT ====================

  private buildJumaExecutiveLoft(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 15.6;
    const D = 12.4;
    const H = 3.9;

    const marbleTex = createTiledFloorTexture(this.maxAniso, '#d9d2c5', '#ccc3b4', '#9e9585', 4, 6, 5, true);
    this.track(marbleTex);
    this.box(root, W, 0.2, D, this.mat({ map: marbleTex, roughness: 0.28, metalness: 0.08 }), cx, fy - 0.1, cz);

    const wallCream = this.mat({ color: 0xf4f0e8, roughness: 0.72 });
    const walnutMat = this.mat({ color: 0x5c3418, roughness: 0.45 });
    const goldMat = this.mat({ color: 0xe0aa43, roughness: 0.24, metalness: 0.84 });
    const darkMetal = this.mat({ color: 0x1c2026, roughness: 0.3, metalness: 0.75 });

    this.box(root, W, H, 0.24, wallCream, cx, fy + H * 0.5, cz + D * 0.5 + 0.12);
    this.box(root, 0.24, H, D, wallCream, cx - W * 0.5 - 0.12, fy + H * 0.5, cz);
    this.box(root, 0.24, H, D, wallCream, cx + W * 0.5 + 0.12, fy + H * 0.5, cz);
    this.box(root, W, 0.18, D, this.mat({ color: 0xf6f3ed, roughness: 0.76 }), cx, fy + H + 0.09, cz);

    // Panoramic north city vista
    const skyTex = createSkylineVistaTexture(this.maxAniso, 'city');
    this.track(skyTex);
    this.box(
      root,
      W + 2,
      H + 1,
      0.12,
      this.mat({ map: skyTex, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0.6 }),
      cx,
      fy + H * 0.5,
      cz - D * 0.5 - 0.8
    );
    this.box(root, W, 0.72, 0.22, wallCream, cx, fy + 0.36, cz - D * 0.5 + 0.04);
    for (let mx = -6.0; mx <= 6.0; mx += 3.0) {
      this.box(root, 0.14, H, 0.18, darkMetal, cx + mx, fy + H * 0.5, cz - D * 0.5 + 0.04);
    }

    // Executive lounge (west-south)
    const rugTex = createMudclothPatternTexture(this.maxAniso, '#292524', '#fef3c7', '#f59e0b', 2, 2);
    this.track(rugTex);
    this.box(root, 4.8, 0.025, 3.4, this.mat({ map: rugTex, roughness: 0.92 }), cx - 3.8, fy + 0.015, cz + 2.0);
    this.addSofa(root, cx - 3.9, fy, cz + 3.6, 3.2, Math.PI, 0x3b2b22, rugTex, 'loft_sofa', 'Executive Sofa', 'Acacia Loft');
    this.box(root, 1.6, 0.07, 0.82, walnutMat, cx - 3.9, fy + 0.42, cz + 1.9);
    this.collisions.addBox('loft_coffee', cx - 3.9, cz + 1.9, 1.68, 0.9, 0.5, 'prop');

    // Kitchen & espresso island (east-south)
    this.box(root, 0.82, 0.92, 4.0, walnutMat, cx + 7.2, fy + 0.46, cz + 2.2);
    this.box(root, 0.92, 0.07, 4.08, darkMetal, cx + 7.2, fy + 0.95, cz + 2.2);
    this.box(root, 0.94, 0.92, 2.6, walnutMat, cx + 4.4, fy + 0.46, cz + 2.2);
    this.box(root, 1.06, 0.07, 2.74, goldMat, cx + 4.4, fy + 0.95, cz + 2.2);
    this.collisions.addBox('loft_kitch', cx + 7.2, cz + 2.2, 0.95, 4.1, 1.1, 'prop');
    this.collisions.addBox('loft_island', cx + 4.4, cz + 2.2, 1.15, 2.75, 1.1, 'prop');

    // Master bed (west-north)
    const bx = cx - 4.8;
    const bz = cz - 3.4;
    this.box(root, 2.4, 0.44, 2.1, walnutMat, bx, fy + 0.22, bz);
    this.box(root, 2.28, 0.26, 2.0, this.mat({ color: 0xfbf9f4, roughness: 0.85 }), bx, fy + 0.52, bz);
    this.box(root, 0.9, 0.28, 2.02, this.mat({ color: 0xd97706, roughness: 0.8 }), bx + 0.58, fy + 0.53, bz);
    this.collisions.addBox('loft_bed', bx, bz, 2.5, 2.2, 0.9, 'prop');
    this.interactables.push({
      id: 'loft_rest',
      x: bx + 1.65,
      y: fy,
      z: bz,
      radius: 1.9,
      label: 'Rest in Executive Suite',
      sublabel: 'Acacia Executive Loft',
      shortTag: 'Rest',
      action: {
        type: 'rest',
        title: 'Acacia Executive Loft',
        detail: 'Rested above Kilimani — health & stamina restored to 100%!',
      },
    });

    // Executive desk & wardrobe (east-north)
    this.box(root, 2.2, 0.08, 0.92, walnutMat, cx + 4.4, fy + 0.78, cz - 4.0);
    this.box(root, 0.1, 0.76, 0.8, darkMetal, cx + 3.4, fy + 0.38, cz - 4.0);
    this.box(root, 0.1, 0.76, 0.8, darkMetal, cx + 5.4, fy + 0.38, cz - 4.0);
    this.collisions.addBox('loft_desk', cx + 4.4, cz - 4.0, 2.3, 1.0, 0.9, 'prop');
    this.interactables.push({
      id: 'loft_ledger',
      x: cx + 4.4,
      y: fy,
      z: cz - 3.0,
      radius: 1.85,
      label: "Review Executive Archive",
      sublabel: 'Acacia Executive Loft',
      shortTag: 'Info',
      action: {
        type: 'info',
        title: "Juma's Case Table",
        detail: 'Organized space for every ledger, permit, and contact you uncover across Mji Mkuu.',
      },
    });

    this.box(root, 0.7, 2.4, 2.2, walnutMat, cx - 7.25, fy + 1.2, cz - 0.2);
    this.collisions.addBox('loft_wardrobe', cx - 7.25, cz - 0.2, 0.8, 2.3, 2.4, 'prop');
    this.interactables.push({
      id: 'loft_wardrobe_open',
      x: cx - 6.1,
      y: fy,
      z: cz - 0.2,
      radius: 1.85,
      label: 'Open Walk-In Wardrobe',
      sublabel: 'Acacia Executive Loft',
      shortTag: 'Shop',
      action: { type: 'shop', tab: 'wardrobe', title: 'Executive Wardrobe' },
    });

    this.addPottedTree(root, cx + 6.8, fy, cz - 4.8, 1.1, 0x26292f, true);
    this.addPendantLamp(root, cx - 3.9, fy + H, cz + 1.9, 0.85, 0xd9a441, 0xffe6ba, 0.28);
    this.addPendantLamp(root, cx + 4.4, fy + H, cz + 2.2, 0.85, 0xd9a441, 0xffe6ba, 0.26);
    this.addLightSwitch(root, cx + 1.9, fy, cz + D * 0.5 - 0.08, 'north', 'Acacia Executive Loft');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.4, '#f59e0b');

    this.addHemi(root, 0xfff8ef, 0x8f7e68, 1.4);
    this.addRoomLight(root, 0xffe9c6, 26, 16, cx - 2.8, fy + H - 0.4, cz + 0.4);
    this.addRoomLight(root, 0xfff3de, 22, 15, cx + 3.6, fy + H - 0.4, cz - 0.6);
  }

  // ==================== 13. SAVANNA EQUITY BANK ====================

  private buildCentralBankInterior(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 18.0;
    const D = 15.0;
    const H = 4.4;

    const marbleTex = createTiledFloorTexture(this.maxAniso, '#e5dfd3', '#d6cfc2', '#9b9181', 4, 5, 4, true);
    this.track(marbleTex);
    this.box(root, W, 0.2, D, this.mat({ map: marbleTex, roughness: 0.26, metalness: 0.08 }), cx, fy - 0.1, cz);

    const wallMat = this.mat({ color: 0xf4f0e8, roughness: 0.72 });
    const navyMat = this.mat({ color: 0x0f274a, roughness: 0.52 });
    const brassMat = this.mat({ color: 0xd9a441, roughness: 0.24, metalness: 0.85 });
    const glassMat = this.mat({ color: 0xaad8e6, roughness: 0.1, transparent: true, opacity: 0.38 });

    this.box(root, W, H, 0.24, wallMat, cx, fy + H * 0.5, cz + D * 0.5 + 0.12);
    this.box(root, W, H, 0.24, navyMat, cx, fy + H * 0.5, cz - D * 0.5 - 0.12);
    this.box(root, 0.24, H, D, wallMat, cx - W * 0.5 - 0.12, fy + H * 0.5, cz);
    this.box(root, 0.24, H, D, wallMat, cx + W * 0.5 + 0.12, fy + H * 0.5, cz);
    this.box(root, W, 0.18, D, this.mat({ color: 0xf6f4ee, roughness: 0.76 }), cx, fy + H + 0.09, cz);

    // Teller Desk Counter (north-east section, leaving open aisle to vault door on north-west)
    const walnutTex = createRichWoodTexture(this.maxAniso);
    this.track(walnutTex);
    const deskMat = this.mat({ map: walnutTex, roughness: 0.44 });
    this.box(root, 7.6, 1.05, 0.9, deskMat, cx + 2.8, fy + 0.525, cz - 4.3);
    this.box(root, 7.75, 0.08, 1.05, brassMat, cx + 2.8, fy + 1.09, cz - 4.3);
    this.box(root, 7.4, 1.15, 0.06, glassMat, cx + 2.8, fy + 1.72, cz - 4.0);
    this.collisions.addBox('bank_teller_desk', cx + 2.8, cz - 4.3, 7.8, 1.1, 2.2, 'prop');

    const bankSignTex = createSignTexture(
      this.maxAniso,
      '#0f274a',
      'SAVANNA EQUITY',
      'WESTGATE TREASURY & ESCROW',
      '#ffffff',
      '#fbbf24'
    );
    this.track(bankSignTex);
    this.box(root, 5.2, 1.15, 0.08, this.mat({ map: bankSignTex, roughness: 0.35 }), cx + 2.8, fy + 3.05, cz - D * 0.5 + 0.06);

    // Armored Vault Wing Partition (west side) with hinged vault door
    this.box(root, 2.4, H, 0.22, navyMat, cx - 7.8, fy + H * 0.5, cz - 2.6);
    this.box(root, 2.2, H, 0.22, navyMat, cx - 2.7, fy + H * 0.5, cz - 2.6);
    this.box(root, 0.22, H, 4.9, navyMat, cx - 1.6, fy + H * 0.5, cz - 5.05);
    this.collisions.addBox('bank_vwall_l', cx - 7.8, cz - 2.6, 2.5, 0.3, H, 'prop');
    this.collisions.addBox('bank_vwall_r', cx - 2.7, cz - 2.6, 2.3, 0.3, H, 'prop');
    this.collisions.addBox('bank_vwall_e', cx - 1.6, cz - 5.05, 0.3, 5.0, H, 'prop');
    this.addHingedDoor(root, 'bank_vault', 'Treasury Vault Door', cx - 6.5, fy, cz - 2.6, 1.5, 2.5, 'along_x', 1, 'glass', false);

    // Bullion chest inside vault
    this.box(root, 1.8, 1.15, 1.1, brassMat, cx - 4.8, fy + 0.58, cz - 5.8);
    this.collisions.addBox('bank_bullion', cx - 4.8, cz - 5.8, 1.9, 1.2, 1.2, 'prop');
    this.interactables.push({
      id: 'bank_escrow_index',
      x: cx + 2.8,
      y: fy,
      z: cz - 3.0,
      radius: 2.0,
      label: 'Inspect Co-op Escrow Registry',
      sublabel: 'Savanna Equity Bank',
      shortTag: 'Info',
      action: {
        type: 'info',
        title: '1998 Mji Mkuu Co-op Escrow Index',
        detail:
          'Certified bank microfiche confirming Samuel Kiprop’s original depot shares were never voluntarily liquidated.',
      },
    });

    // Customer lounge seating + coffee table (south-west)
    const pillowTex = createMudclothPatternTexture(this.maxAniso, '#0f274a', '#e2e8f0', '#fbbf24', 2, 2);
    this.track(pillowTex);
    this.addSofa(root, cx - 5.2, fy, cz + 2.4, 2.8, Math.PI * 0.5, 0x1e293b, pillowTex, 'bank_sofa', 'Bank Lounge Sofa', 'Savanna Equity Bank');
    this.box(root, 0.9, 0.44, 1.4, deskMat, cx - 3.3, fy + 0.22, cz + 2.4);
    this.collisions.addBox('bank_tbl', cx - 3.3, cz + 2.4, 1.0, 1.5, 0.5, 'prop');

    this.addPottedTree(root, cx + 7.2, fy, cz - 5.8, 1.0, 0xd4cfc7, true);
    this.addPendantLamp(root, cx + 2.8, fy + H, cz - 2.2, 0.95, 0xd9a441, 0xfff0cc, 0.28);
    this.addPendantLamp(root, cx - 3.5, fy + H, cz + 1.8, 0.95, 0x0f274a, 0xffeacc, 0.26);
    this.addLightSwitch(root, cx + 1.9, fy, cz + D * 0.5 - 0.08, 'north', 'Savanna Equity Bank');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.6, '#38bdf8');

    this.addHemi(root, 0xf8fbff, 0x7c7468, 1.38);
    this.addRoomLight(root, 0xfff5e4, 24, 16, cx + 2.2, fy + H - 0.4, cz - 2.0);
    this.addRoomLight(root, 0xe8f3ff, 20, 15, cx - 4.0, fy + H - 0.4, cz + 1.5);

    this.addCatalogIndoorNpc(
      root,
      'bank_teller_sara',
      fy,
      [
        { x: cx + 1.4, z: cz - 2.9, pauseSec: 5.2, lookYaw: 0 },
        { x: cx + 4.2, z: cz - 2.9, pauseSec: 4.5, lookYaw: 0 },
      ],
      1.05
    );
    this.addCatalogIndoorNpc(
      root,
      'fortis_exec1',
      fy,
      [{ x: cx - 5.1, z: cz + 2.4, pauseSec: 99, lookYaw: Math.PI * 0.5, sit: true }],
      0
    );
  }

  // ==================== 14. WESTGATE CIVIC POLICE ANNEX ====================

  private buildCivicPoliceAnnexInterior(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 17.0;
    const D = 14.0;
    const H = 3.9;

    const tileTex = createTiledFloorTexture(this.maxAniso, '#cbd5e1', '#bfc9d6', '#94a3b8', 4, 5, 4);
    this.track(tileTex);
    this.box(root, W, 0.2, D, this.mat({ map: tileTex, roughness: 0.46 }), cx, fy - 0.1, cz);

    const wallMat = this.mat({ color: 0xf1f5f9, roughness: 0.78 });
    const slateMat = this.mat({ color: 0x1e293b, roughness: 0.55 });
    const walnutMat = this.mat({ color: 0x5c3820, roughness: 0.48 });

    this.box(root, W, H, 0.24, wallMat, cx, fy + H * 0.5, cz + D * 0.5 + 0.12);
    this.box(root, W, H, 0.24, slateMat, cx, fy + H * 0.5, cz - D * 0.5 - 0.12);
    this.box(root, 0.24, H, D, wallMat, cx - W * 0.5 - 0.12, fy + H * 0.5, cz);
    this.box(root, 0.24, H, D, wallMat, cx + W * 0.5 + 0.12, fy + H * 0.5, cz);
    this.box(root, W, 0.18, D, this.mat({ color: 0xe2e8f0, roughness: 0.74 }), cx, fy + H + 0.09, cz);

    const annexSignTex = createSignTexture(
      this.maxAniso,
      '#1e1b4b',
      'CIVIC POLICE ANNEX',
      'MUNICIPAL INSPECTORATE · WESTGATE',
      '#f8fafc',
      '#c084fc'
    );
    this.track(annexSignTex);
    this.box(root, 5.4, 1.15, 0.08, this.mat({ map: annexSignTex, roughness: 0.35 }), cx - 2.2, fy + 2.85, cz - D * 0.5 + 0.06);

    // Precinct Duty Desk (west-north)
    this.box(root, 4.8, 1.06, 0.95, walnutMat, cx - 3.6, fy + 0.53, cz - 4.0);
    this.collisions.addBox('police_desk', cx - 3.6, cz - 4.0, 4.95, 1.1, 1.1, 'prop');

    // Inspector Grace's Evidence & Case Room (east wing with hinged glass door)
    this.box(root, 0.22, H, 5.8, wallMat, cx + 1.5, fy + H * 0.5, cz - 4.1);
    this.box(root, 2.2, H, 0.22, wallMat, cx + 2.6, fy + H * 0.5, cz - 1.2);
    this.box(root, 3.2, H, 0.22, wallMat, cx + 6.9, fy + H * 0.5, cz - 1.2);
    this.collisions.addBox('pol_div_w', cx + 1.5, cz - 4.1, 0.3, 5.9, H, 'prop');
    this.collisions.addBox('pol_div_s1', cx + 2.6, cz - 1.2, 2.3, 0.3, H, 'prop');
    this.collisions.addBox('pol_div_s2', cx + 6.9, cz - 1.2, 3.3, 0.3, H, 'prop');
    this.addHingedDoor(root, 'precinct_evidence', "Inspector's Office Door", cx + 3.8, fy, cz - 1.2, 1.45, 2.45, 'along_x', -1, 'glass', true);

    // Subpoena & Evidence Case Board inside Inspector Grace's wing
    this.box(root, 2.2, 0.78, 0.9, walnutMat, cx + 5.2, fy + 0.39, cz - 4.5);
    this.collisions.addBox('pol_grace_desk', cx + 5.2, cz - 4.5, 2.3, 1.0, 0.9, 'prop');
    this.interactables.push({
      id: 'police_case_board',
      x: cx + 5.2,
      y: fy,
      z: cz - 3.3,
      radius: 2.0,
      label: 'Inspect Westgate Rezoning Dossier',
      sublabel: 'Municipal Inspectorate',
      shortTag: 'Info',
      action: {
        type: 'info',
        title: 'Municipal Zoning & Customs Brief',
        detail:
          'Active subpoena tracker cross-referencing Kibo Holdings permits with old co-op deed seals.',
      },
    });

    // Waiting bench (south-west)
    this.addSofa(root, cx - 5.0, fy, cz + 2.2, 2.8, Math.PI * 0.5, 0x334155, null, 'police_bench', 'Precinct Bench', 'Civic Police Annex');

    this.addPottedTree(root, cx + 6.8, fy, cz + 4.8, 0.9, 0x64748b, true);
    this.addPendantLamp(root, cx - 3.4, fy + H, cz - 1.6, 0.75, 0x334155, 0xe0f2fe, 0.24);
    this.addPendantLamp(root, cx + 4.8, fy + H, cz - 3.8, 0.75, 0x334155, 0xffe8c2, 0.24);
    this.addLightSwitch(root, cx + 1.8, fy, cz + D * 0.5 - 0.08, 'north', 'Civic Police Annex');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.4, '#c084fc');

    this.addHemi(root, 0xf8fafc, 0x64748b, 1.38);
    this.addRoomLight(root, 0xf0f9ff, 22, 15, cx - 2.6, fy + H - 0.35, cz - 1.2);
    this.addRoomLight(root, 0xfff3dc, 18, 13, cx + 4.8, fy + H - 0.35, cz - 3.6);

    this.addCatalogIndoorNpc(
      root,
      'officer_karanja',
      fy,
      [
        { x: cx - 3.8, z: cz - 2.3, pauseSec: 5.5, lookYaw: 0 },
        { x: cx - 1.4, z: cz - 2.3, pauseSec: 4.5, lookYaw: 0 },
      ],
      1.0
    );
    this.addCatalogIndoorNpc(
      root,
      'grace',
      fy,
      [
        { x: cx + 4.8, z: cz - 3.0, pauseSec: 6.5, lookYaw: 0 },
        { x: cx + 5.8, z: cz - 3.0, pauseSec: 4.5, lookYaw: -0.35 },
      ],
      0.95
    );
  }

  // ==================== 15. UPPER HILL GENERAL HOSPITAL ====================

  private buildHospitalInterior(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 21.0;
    const D = 17.0;
    const H = 4.2;

    const floorTex = createTiledFloorTexture(this.maxAniso, '#edf4f5', '#e2ecee', '#bfd1d5', 4, 6, 5);
    this.track(floorTex);
    this.box(root, W, 0.2, D, this.mat({ map: floorTex, roughness: 0.34 }), cx, fy - 0.1, cz);

    const wallMat = this.mat({ color: 0xf8fafc, roughness: 0.74 });
    const tealMat = this.mat({ color: 0x0d9488, roughness: 0.62 });
    const crossMat = this.mat({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.45, roughness: 0.3 });
    const woodMat = this.mat({ color: 0x7a4b2a, roughness: 0.52 });

    this.box(root, W, H, 0.24, wallMat, cx, fy + H * 0.5, cz + D * 0.5 + 0.12);
    this.box(root, W, H, 0.24, wallMat, cx, fy + H * 0.5, cz - D * 0.5 - 0.12);
    this.box(root, 0.24, H, D, wallMat, cx - W * 0.5 - 0.12, fy + H * 0.5, cz);
    this.box(root, 0.24, H, D, wallMat, cx + W * 0.5 + 0.12, fy + H * 0.5, cz);
    this.box(root, W, 0.18, D, this.mat({ color: 0xffffff, roughness: 0.68 }), cx, fy + H + 0.09, cz);

    // Medical red cross emblem & Triage reception desk
    this.box(root, 0.9, 0.28, 0.06, crossMat, cx - 4.5, fy + 2.8, cz - D * 0.5 + 0.06);
    this.box(root, 0.28, 0.9, 0.06, crossMat, cx - 4.5, fy + 2.8, cz - D * 0.5 + 0.06);
    this.box(root, 6.2, 1.04, 0.92, tealMat, cx - 4.5, fy + 0.52, cz - 4.2);
    this.collisions.addBox('hosp_triage', cx - 4.5, cz - 4.2, 6.4, 1.05, 1.1, 'prop');

    // Consultation & Recovery Bay partition (east wing) + Hinged Door
    this.box(root, 0.22, H, 7.6, wallMat, cx + 1.8, fy + H * 0.5, cz - 4.7);
    this.box(root, 2.2, H, 0.22, wallMat, cx + 2.9, fy + H * 0.5, cz - 0.9);
    this.box(root, 5.2, H, 0.22, wallMat, cx + 7.9, fy + H * 0.5, cz - 0.9);
    this.collisions.addBox('hosp_div_w', cx + 1.8, cz - 4.7, 0.3, 7.7, H, 'prop');
    this.collisions.addBox('hosp_div_s1', cx + 2.9, cz - 0.9, 2.3, 0.3, H, 'prop');
    this.collisions.addBox('hosp_div_s2', cx + 7.9, cz - 0.9, 5.3, 0.3, H, 'prop');
    this.addHingedDoor(root, 'hospital_ward', 'Consultation Ward Door', cx + 4.0, fy, cz - 0.9, 1.4, 2.45, 'along_x', -1, 'glass', true);

    // Restable Clean Recovery Bed inside East Ward
    const bx = cx + 7.4;
    const bz = cz - 5.2;
    this.box(root, 2.2, 0.42, 1.45, this.mat({ color: 0xcbd5e1, roughness: 0.4 }), bx, fy + 0.21, bz);
    this.box(root, 2.08, 0.24, 1.35, this.mat({ color: 0xffffff, roughness: 0.78 }), bx, fy + 0.52, bz);
    this.box(root, 0.95, 0.26, 1.37, tealMat, bx + 0.45, fy + 0.53, bz);
    this.collisions.addBox('hosp_bed', bx, bz, 2.3, 1.55, 0.85, 'prop');
    this.interactables.push({
      id: 'hosp_recover',
      x: bx - 1.55,
      y: fy,
      z: bz,
      radius: 1.95,
      label: 'Receive Triage Check-Up',
      sublabel: 'Upper Hill Recovery Bed',
      shortTag: 'Rest',
      action: {
        type: 'rest',
        title: 'Upper Hill General Triage',
        detail: 'Dr. Kiprop’s clinical team restored your health & stamina to 100%!',
      },
    });

    // Skyline window & Patient Waiting Lounge (west-south)
    const skyTex = createSkylineVistaTexture(this.maxAniso, 'city');
    this.track(skyTex);
    this.box(root, 5.4, 2.2, 0.06, this.mat({ map: skyTex, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0.5 }), cx - 5.5, fy + 2.0, cz + 2.2);
    this.box(root, 0.14, 1.8, 4.8, woodMat, cx - 10.2, fy + 0.9, cz + 2.0);
    this.addSofa(root, cx - 6.6, fy, cz + 2.8, 3.2, Math.PI * 0.5, 0x0f766e, null, 'hosp_sofa', 'Waiting Lounge Bench', 'Upper Hill Hospital');

    this.addPottedTree(root, cx - 8.8, fy, cz - 6.6, 1.0, 0xe2e8f0, true);
    this.addPottedTree(root, cx + 8.8, fy, cz + 6.4, 1.0, 0xe2e8f0, true);
    this.addLightSwitch(root, cx + 2.0, fy, cz + D * 0.5 - 0.08, 'north', 'Upper Hill Hospital');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.8, '#ef4444');

    this.addHemi(root, 0xffffff, 0x8fa3ad, 1.48);
    this.addRoomLight(root, 0xf8fafc, 26, 17, cx - 3.5, fy + H - 0.3, cz - 1.0);
    this.addRoomLight(root, 0xe0f7f5, 22, 15, cx + 5.6, fy + H - 0.3, cz - 3.6);

    this.addCatalogIndoorNpc(
      root,
      'nurse_akinyi',
      fy,
      [
        { x: cx - 5.6, z: cz - 2.6, pauseSec: 5.0, lookYaw: 0 },
        { x: cx - 3.2, z: cz - 2.6, pauseSec: 4.5, lookYaw: 0 },
      ],
      1.05
    );
    this.addCatalogIndoorNpc(
      root,
      'doc_kiprop',
      fy,
      [
        { x: cx + 4.4, z: cz - 3.4, pauseSec: 6.0, lookYaw: 0.4 },
        { x: cx + 5.0, z: cz - 5.2, pauseSec: 5.0, lookYaw: -0.6 },
      ],
      0.95
    );
  }

  // ==================== 16. PARLIAMENT HALL & CIVIC ASSEMBLY ====================

  private buildParliamentHallInterior(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 23.0;
    const D = 18.0;
    const H = 5.4;

    const mvuleTex = createWoodFloorTexture(this.maxAniso, ['#6d3d1f', '#5e3217', '#7b4827', '#522911'], 5, 5);
    this.track(mvuleTex);
    this.box(root, W, 0.2, D, this.mat({ map: mvuleTex, roughness: 0.42 }), cx, fy - 0.1, cz);

    const creamWall = this.mat({ color: 0xf4efe4, roughness: 0.74 });
    const greenBaize = this.mat({ color: 0x065f46, roughness: 0.76 });
    const oakMat = this.mat({ color: 0x4f2b14, roughness: 0.45 });
    const goldMat = this.mat({ color: 0xeab308, roughness: 0.22, metalness: 0.85 });

    this.box(root, W, H, 0.26, creamWall, cx, fy + H * 0.5, cz + D * 0.5 + 0.13);
    this.box(root, W, H, 0.26, oakMat, cx, fy + H * 0.5, cz - D * 0.5 - 0.13);
    this.box(root, 0.26, H, D, creamWall, cx - W * 0.5 - 0.13, fy + H * 0.5, cz);
    this.box(root, 0.26, H, D, creamWall, cx + W * 0.5 + 0.13, fy + H * 0.5, cz);
    this.box(root, W, 0.2, D, this.mat({ color: 0xf6f2e8, roughness: 0.76 }), cx, fy + H + 0.1, cz);

    // Speaker's Rostrum & Golden Mace Table at North Center
    this.box(root, 4.6, 0.35, 2.2, oakMat, cx, fy + 0.175, cz - 6.8);
    this.box(root, 2.4, 1.15, 0.85, oakMat, cx, fy + 0.9, cz - 6.4);
    this.cyl(root, 0.07, 0.07, 1.2, 8, goldMat, cx, fy + 1.54, cz - 5.2);
    this.collisions.addBox('parl_rostrum', cx, cz - 6.6, 4.8, 2.4, 2.0, 'prop');
    this.interactables.push({
      id: 'parl_bill',
      x: cx,
      y: fy,
      z: cz - 4.4,
      radius: 2.2,
      label: 'Read Order Paper & Zoning Bill',
      sublabel: 'Parliament Chamber',
      shortTag: 'Info',
      action: {
        type: 'info',
        title: 'Mji Mkuu Heritage & Rezoning Order Paper',
        detail:
          'Active parliamentary bill weighing Westlands high-rise tax breaks against co-op protections for Soko Market and Duka Row.',
      },
    });

    // West & East Facing Parliamentary Benches (green leather, sittable!)
    this.addSofa(root, cx - 5.4, fy, cz - 1.2, 4.4, Math.PI * 0.5, 0x065f46, null, 'parl_bench_w', 'Chamber Bench West', 'Parliament Hall');
    this.addSofa(root, cx + 5.4, fy, cz - 1.2, 4.4, -Math.PI * 0.5, 0x065f46, null, 'parl_bench_e', 'Chamber Bench East', 'Parliament Hall');
    this.box(root, 5.2, 0.04, 7.2, greenBaize, cx, fy + 0.02, cz - 1.2);

    // Clerk's Archive Wing (North-East) with Hinged Oak Door
    this.addHingedDoor(root, 'parliament_committee', 'Committee Room Door', cx + 7.2, fy, cz - 6.0, 1.45, 2.55, 'along_x', 1, 'carved_teak', false);

    this.addPottedTree(root, cx - 9.4, fy, cz - 7.0, 1.1, 0x78350f, true);
    this.addPottedTree(root, cx + 9.4, fy, cz - 7.0, 1.1, 0x78350f, true);
    this.addPendantLamp(root, cx, fy + H, cz - 1.2, 1.15, 0xd9a441, 0xffe4a8, 0.42);
    this.addPendantLamp(root, cx - 5.4, fy + H, cz - 1.2, 1.05, 0xd9a441, 0xffe4a8, 0.28);
    this.addPendantLamp(root, cx + 5.4, fy + H, cz - 1.2, 1.05, 0xd9a441, 0xffe4a8, 0.28);
    this.addLightSwitch(root, cx + 2.2, fy, cz + D * 0.5 - 0.08, 'north', 'Parliament Hall');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 3.0, '#eab308');

    this.addHemi(root, 0xfff8ed, 0x7c6244, 1.42);
    this.addRoomLight(root, 0xffe8b8, 28, 18, cx, fy + H - 0.5, cz - 1.6);

    this.addCatalogIndoorNpc(
      root,
      'speaker_omondi',
      fy,
      [
        { x: cx, z: cz - 3.6, pauseSec: 6.0, lookYaw: 0 },
        { x: cx - 1.8, z: cz - 3.6, pauseSec: 4.5, lookYaw: 0.4 },
      ],
      1.0
    );
  }

  // ==================== 17. MJI MKUU UNIVERSITY HALL & LIBRARY ====================

  private buildUniversityHallInterior(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 23.0;
    const D = 17.2;
    const H = 4.6;

    const timberTex = createWoodFloorTexture(this.maxAniso, ['#9c6f44', '#8b5e35', '#aa7c50', '#7c512a'], 5, 4);
    this.track(timberTex);
    this.box(root, W, 0.2, D, this.mat({ map: timberTex, roughness: 0.5 }), cx, fy - 0.1, cz);

    const wallCream = this.mat({ color: 0xf4f1ea, roughness: 0.78 });
    const pineMat = this.mat({ color: 0x6f4321, roughness: 0.48 });
    const slateBoard = this.mat({ color: 0x064e3b, roughness: 0.72 });

    this.box(root, W, H, 0.24, wallCream, cx, fy + H * 0.5, cz + D * 0.5 + 0.12);
    this.box(root, W, H, 0.24, wallCream, cx, fy + H * 0.5, cz - D * 0.5 - 0.12);
    this.box(root, 0.24, H, D, wallCream, cx - W * 0.5 - 0.12, fy + H * 0.5, cz);
    this.box(root, 0.24, H, D, wallCream, cx + W * 0.5 + 0.12, fy + H * 0.5, cz);
    this.box(root, W, 0.18, D, this.mat({ color: 0xf8f6f1, roughness: 0.76 }), cx, fy + H + 0.09, cz);

    // Lecture Blackboard & Lectern (North)
    this.box(root, 8.2, 2.2, 0.08, slateBoard, cx, fy + 2.25, cz - D * 0.5 + 0.06);
    const boardSign = createSignTexture(
      this.maxAniso,
      '#064e3b',
      'URBAN TRANSIT ECONOMICS',
      'NGANYA CO-OPS · RAIL CORRIDORS · CIVIC CHARTERS',
      '#ecfdf5',
      '#34d399',
      768,
      200
    );
    this.track(boardSign);
    this.box(root, 7.6, 1.9, 0.09, this.mat({ map: boardSign, roughness: 0.65 }), cx, fy + 2.25, cz - D * 0.5 + 0.08);
    this.box(root, 1.6, 1.08, 0.85, pineMat, cx, fy + 0.54, cz - 5.8);
    this.collisions.addBox('uni_lectern', cx, cz - 5.8, 1.75, 0.95, 1.2, 'prop');
    this.interactables.push({
      id: 'uni_archive_brief',
      x: cx,
      y: fy,
      z: cz - 4.5,
      radius: 1.9,
      label: 'Read Transit Research Archive',
      sublabel: 'University Lecture Hall',
      shortTag: 'Info',
      action: {
        type: 'info',
        title: 'Mji Mkuu Matatu & Rail Research Paper',
        detail:
          'Department study documenting how Mji Mkuu’s owner-operated co-op routes outperform speculative private monopolies.',
      },
    });

    // Timber Bookshelves lining East & West Walls
    for (const side of [-1, 1] as const) {
      this.box(root, 0.85, 2.8, 8.8, pineMat, cx + side * 10.6, fy + 1.4, cz - 1.2);
      this.collisions.addBox(`uni_shelf_${side}`, cx + side * 10.6, cz - 1.2, 1.0, 9.0, 2.8, 'prop');
    }

    // Lecture Seminar Seating Benches (West & East rows, clean wide central aisle)
    this.addSofa(root, cx - 4.6, fy, cz + 0.2, 3.6, Math.PI, 0x334155, null, 'uni_bench_w', 'Seminar Bench A', 'University Hall');
    this.addSofa(root, cx + 4.6, fy, cz + 0.2, 3.6, Math.PI, 0x334155, null, 'uni_bench_e', 'Seminar Bench B', 'University Hall');

    this.addHingedDoor(root, 'uni_archive', 'Library Stacks Door', cx + 7.4, fy, cz - 6.4, 1.4, 2.45, 'along_x', 1, 'wood', false);
    this.addPottedTree(root, cx - 9.2, fy, cz + 6.4, 0.95, 0xc27a48, true);
    this.addPendantLamp(root, cx - 4.2, fy + H, cz - 0.6, 0.9, 0x065f46, 0xffe8c2, 0.28);
    this.addPendantLamp(root, cx + 4.2, fy + H, cz - 0.6, 0.9, 0x065f46, 0xffe8c2, 0.28);
    this.addLightSwitch(root, cx + 2.0, fy, cz + D * 0.5 - 0.08, 'north', 'University Hall');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.8, '#10b981');

    this.addHemi(root, 0xfff8ee, 0x7b6d58, 1.42);
    this.addRoomLight(root, 0xfff3de, 26, 17, cx, fy + H - 0.4, cz - 1.0);

    this.addCatalogIndoorNpc(
      root,
      'prof_mutua',
      fy,
      [
        { x: cx - 1.4, z: cz - 4.3, pauseSec: 5.5, lookYaw: 0 },
        { x: cx + 1.8, z: cz - 4.3, pauseSec: 5.0, lookYaw: 0 },
      ],
      1.05
    );
    this.addCatalogIndoorNpc(
      root,
      'mall_s2',
      fy,
      [{ x: cx + 4.6, z: cz + 0.2, pauseSec: 99, lookYaw: Math.PI, sit: true }],
      0
    );
  }

  // ==================== 18. BENGA NIGHT TERRACE & LIVE LOUNGE ====================

  private buildBengaTerraceInterior(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 19.0;
    const D = 15.0;
    const H = 4.4;

    const basaltFloor = createTiledFloorTexture(this.maxAniso, '#1c1f26', '#252932', '#111318', 4, 6, 5);
    this.track(basaltFloor);
    this.box(root, W, 0.2, D, this.mat({ map: basaltFloor, roughness: 0.34, metalness: 0.14 }), cx, fy - 0.1, cz);

    const loungeWall = this.mat({ color: 0x181822, roughness: 0.65 });
    const stageWood = this.mat({ color: 0x4b2a17, roughness: 0.48 });
    const neonPink = this.mat({ color: 0xf472b6, emissive: 0xec4899, emissiveIntensity: 1.5, roughness: 0.2 });
    const neonCyan = this.mat({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.4, roughness: 0.2 });
    this.emissives.push({ mat: neonPink, baseIntensity: 1.5 }, { mat: neonCyan, baseIntensity: 1.4 });

    this.box(root, W, H, 0.24, loungeWall, cx, fy + H * 0.5, cz + D * 0.5 + 0.12);
    this.box(root, W, H, 0.24, loungeWall, cx, fy + H * 0.5, cz - D * 0.5 - 0.12);
    this.box(root, 0.24, H, D, loungeWall, cx - W * 0.5 - 0.12, fy + H * 0.5, cz);
    this.box(root, 0.24, H, D, loungeWall, cx + W * 0.5 + 0.12, fy + H * 0.5, cz);
    this.box(root, W, 0.18, D, this.mat({ color: 0x11131a, roughness: 0.72 }), cx, fy + H + 0.09, cz);

    // Neon Light Strips & Stage Platform + DJ Deck (North-West)
    this.box(root, W - 2.0, 0.08, 0.08, neonPink, cx, fy + H - 0.25, cz - D * 0.5 + 0.14);
    this.box(root, 7.4, 0.38, 3.6, stageWood, cx - 3.6, fy + 0.19, cz - 4.8);
    this.box(root, 2.4, 0.95, 0.9, this.mat({ color: 0x111827, roughness: 0.3 }), cx - 3.6, fy + 0.85, cz - 4.5);
    this.box(root, 7.6, 0.08, 0.08, neonCyan, cx - 3.6, fy + 0.38, cz - 3.02);
    this.collisions.addBox('benga_stage', cx - 3.6, cz - 4.8, 7.6, 3.8, 1.4, 'prop');
    this.interactables.push({
      id: 'benga_setlist',
      x: cx - 3.6,
      y: fy,
      z: cz - 2.1,
      radius: 2.1,
      label: 'Check Live Benga Setlist',
      sublabel: 'DJ Shiku Booth',
      shortTag: 'Info',
      action: {
        type: 'info',
        title: "Benga Terrace Tonight",
        detail:
          'Live vinyl & electric guitar Benga classics curated by DJ Shiku — hub for Mji Mkuu creatives.',
      },
    });

    // Illuminated Cocktail & Grill Bar (East side)
    this.box(root, 1.0, 1.06, 6.4, stageWood, cx + 6.4, fy + 0.53, cz - 1.2);
    this.box(root, 1.15, 0.08, 6.6, neonCyan, cx + 6.4, fy + 1.08, cz - 1.2);
    this.collisions.addBox('benga_bar', cx + 6.4, cz - 1.2, 1.25, 6.7, 1.2, 'prop');
    this.interactables.push({
      id: 'benga_bar_shop',
      x: cx + 4.9,
      y: fy,
      z: cz - 1.2,
      radius: 2.2,
      label: 'Order Drinks & Nyama Bites',
      sublabel: 'Benga Lounge Bar',
      shortTag: 'Eat',
      action: { type: 'shop', tab: 'restaurant', title: 'Benga Terrace Refreshments' },
    });

    // VIP Velvet Lounge Booths (South-West)
    this.addSofa(root, cx - 5.4, fy, cz + 2.4, 3.2, Math.PI * 0.5, 0x831843, null, 'benga_vip', 'VIP Velvet Booth', 'Benga Terrace');

    this.addPottedTree(root, cx + 7.4, fy, cz - 5.8, 0.95, 0x1e293b, true);
    this.addLightSwitch(root, cx + 1.9, fy, cz + D * 0.5 - 0.08, 'north', 'Benga Terrace');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.6, '#f472b6');

    this.addHemi(root, 0xffe4f6, 0x38bdf8, 1.15);
    this.addRoomLight(root, 0xf472b6, 22, 16, cx - 3.6, fy + H - 0.35, cz - 3.4, 0xf472b6, 0xc026d3);
    this.addRoomLight(root, 0x38bdf8, 20, 15, cx + 4.4, fy + H - 0.35, cz + 0.6, 0x38bdf8, 0x2563eb);

    this.addCatalogIndoorNpc(
      root,
      'dj_shiku',
      fy,
      [
        { x: cx - 3.2, z: cz - 2.3, pauseSec: 5.5, lookYaw: 0 },
        { x: cx - 1.2, z: cz - 1.8, pauseSec: 4.5, lookYaw: 0.35 },
      ],
      1.15
    );
  }

  // ==================== 19. CENTRAL STATION GRAND CONCOURSE ====================

  private buildStationConcourseInterior(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 21.0;
    const D = 15.2;
    const H = 4.9;

    const stoneTex = createTiledFloorTexture(this.maxAniso, '#d4cec4', '#c5beb2', '#8f877b', 4, 6, 4);
    this.track(stoneTex);
    this.box(root, W, 0.2, D, this.mat({ map: stoneTex, roughness: 0.4 }), cx, fy - 0.1, cz);

    const concWall = this.mat({ color: 0xf1ece3, roughness: 0.72 });
    const railNavy = this.mat({ color: 0x0f172a, roughness: 0.45 });
    const brassMat = this.mat({ color: 0xe59a24, roughness: 0.26, metalness: 0.8 });

    this.box(root, W, H, 0.24, concWall, cx, fy + H * 0.5, cz + D * 0.5 + 0.12);
    this.box(root, W, H, 0.24, concWall, cx, fy + H * 0.5, cz - D * 0.5 - 0.12);
    this.box(root, 0.24, H, D, concWall, cx - W * 0.5 - 0.12, fy + H * 0.5, cz);
    this.box(root, 0.24, H, D, concWall, cx + W * 0.5 + 0.12, fy + H * 0.5, cz);
    this.box(root, W, 0.18, D, this.mat({ color: 0xe2e8f0, roughness: 0.7 }), cx, fy + H + 0.09, cz);

    // Glowing Metro-Rail Timetable Board (North Wall)
    const boardTex = createSignTexture(
      this.maxAniso,
      '#0f172a',
      'METRO-RAIL DEPARTURES',
      'PWANI · WESTGATE · MKIA · KAREN · ENTERPRISE',
      '#fbbf24',
      '#38bdf8',
      768,
      200
    );
    this.track(boardTex);
    this.box(root, 8.2, 2.1, 0.12, this.mat({ map: boardTex, emissive: 0x38bdf8, emissiveMap: boardTex, emissiveIntensity: 0.42 }), cx, fy + 2.95, cz - D * 0.5 + 0.08);
    this.interactables.push({
      id: 'concourse_timetable',
      x: cx,
      y: fy,
      z: cz - 5.2,
      radius: 2.2,
      label: 'Read Live Rail Schedule',
      sublabel: 'Central Grand Concourse',
      shortTag: 'Info',
      action: {
        type: 'info',
        title: 'Mji Mkuu Metro-Rail Loop',
        detail:
          'Direct trains depart upstairs on Platform 1 serving Central Grand, Westgate, MKIA, Karen-Ridge, Pwani Coast & Enterprise.',
      },
    });

    // Ticket & Refreshment Kiosk (East wing)
    this.box(root, 1.2, 1.05, 5.4, railNavy, cx + 7.2, fy + 0.525, cz - 1.2);
    this.box(root, 1.32, 0.08, 5.5, brassMat, cx + 7.2, fy + 1.08, cz - 1.2);
    this.collisions.addBox('concourse_kiosk', cx + 7.2, cz - 1.2, 1.4, 5.6, 1.2, 'prop');
    this.interactables.push({
      id: 'concourse_snack_shop',
      x: cx + 5.6,
      y: fy,
      z: cz - 1.2,
      radius: 2.1,
      label: 'Buy Traveller Chai & Mandazi',
      sublabel: 'Concourse Express Kiosk',
      shortTag: 'Eat',
      action: { type: 'shop', tab: 'restaurant', title: 'Concourse Express' },
    });

    // Commuter Waiting Benches (West side)
    this.addSofa(root, cx - 6.0, fy, cz - 0.6, 3.6, Math.PI * 0.5, 0x1e3a5f, null, 'concourse_bench_w', 'Commuter Waiting Bench', 'Central Concourse');

    this.addPottedTree(root, cx - 8.4, fy, cz - 5.8, 1.0, 0x334155, true);
    this.addLightSwitch(root, cx + 2.1, fy, cz + D * 0.5 - 0.08, 'north', 'Central Concourse');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.8, '#f59e0b');

    this.addHemi(root, 0xfff8ec, 0x7c746a, 1.44);
    this.addRoomLight(root, 0xfff1d6, 26, 17, cx, fy + H - 0.4, cz - 1.0);

    this.addCatalogIndoorNpc(
      root,
      'station_master_otieno',
      fy,
      [
        { x: cx - 1.4, z: cz - 2.6, pauseSec: 5.5, lookYaw: 0 },
        { x: cx + 2.4, z: cz - 2.6, pauseSec: 4.5, lookYaw: 0 },
      ],
      1.15
    );
  }

  // ==================== 20. MKIA INTERNATIONAL AIRPORT TERMINAL 1 ====================

  private buildAirportTerminalInterior(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 25.0;
    const D = 17.2;
    const H = 5.2;

    const terrazzoTex = createTiledFloorTexture(this.maxAniso, '#dfe7ee', '#cfd9e3', '#9aaab8', 4, 7, 5);
    this.track(terrazzoTex);
    this.box(root, W, 0.2, D, this.mat({ map: terrazzoTex, roughness: 0.28, metalness: 0.06 }), cx, fy - 0.1, cz);

    const wallMat = this.mat({ color: 0xf1f5f9, roughness: 0.7 });
    const aeroBlue = this.mat({ color: 0x0369a1, roughness: 0.42 });

    this.box(root, W, H, 0.26, wallMat, cx, fy + H * 0.5, cz + D * 0.5 + 0.13);
    this.box(root, 0.26, H, D, wallMat, cx - W * 0.5 - 0.13, fy + H * 0.5, cz);
    this.box(root, 0.26, H, D, wallMat, cx + W * 0.5 + 0.13, fy + H * 0.5, cz);
    this.box(root, W, 0.2, D, this.mat({ color: 0xf8fafc, roughness: 0.72 }), cx, fy + H + 0.1, cz);

    // Expansive North Runway Panorama Window + SafariWings Check-In Desk
    const skyTex = createSkylineVistaTexture(this.maxAniso, 'city');
    this.track(skyTex);
    this.box(root, W - 1.2, H - 0.8, 0.08, this.mat({ map: skyTex, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0.52 }), cx, fy + H * 0.52, cz - D * 0.5 - 0.04);
    this.box(root, W, 0.9, 0.22, wallMat, cx, fy + 0.45, cz - D * 0.5);

    const gateTex = createSignTexture(
      this.maxAniso,
      '#0c4a6e',
      'SAFARIWINGS · GATE A1',
      'DIRECT CHARTERS · MKIA <-> PWANI COAST',
      '#ffffff',
      '#38bdf8',
      768,
      200
    );
    this.track(gateTex);
    this.box(root, 7.6, 1.85, 0.1, this.mat({ map: gateTex, roughness: 0.35 }), cx, fy + 3.4, cz - D * 0.5 + 0.15);

    this.box(root, 6.4, 1.04, 1.0, aeroBlue, cx + 4.4, fy + 0.52, cz - 4.6);
    this.collisions.addBox('mkia_checkin', cx + 4.4, cz - 4.6, 6.6, 1.2, 1.2, 'prop');
    this.interactables.push({
      id: 'mkia_gate_info',
      x: cx + 4.4,
      y: fy,
      z: cz - 3.1,
      radius: 2.2,
      label: 'Check Charter Flight Board',
      sublabel: 'MKIA Gate A1',
      shortTag: 'Info',
      action: {
        type: 'info',
        title: 'SafariWings Runway Operations',
        detail:
          'Charter Cessna and helicopter pads sit just outside Terminal 1 on Apron Alpha for fast flights to Pwani Regional Airstrip.',
      },
    });

    // Duty-Free Boutique Counter (West wing)
    this.box(root, 1.1, 1.05, 5.2, aeroBlue, cx - 9.2, fy + 0.525, cz - 1.2);
    this.collisions.addBox('mkia_dutyfree', cx - 9.2, cz - 1.2, 1.3, 5.4, 1.2, 'prop');
    this.interactables.push({
      id: 'mkia_shop',
      x: cx - 7.6,
      y: fy,
      z: cz - 1.2,
      radius: 2.2,
      label: 'Browse MKIA Duty-Free Apparel',
      sublabel: 'Terminal 1 Galleria',
      shortTag: 'Shop',
      action: { type: 'shop', tab: 'wardrobe', title: 'MKIA Duty-Free Boutique' },
    });

    this.addHingedDoor(root, 'mkia_gate', 'Jetbridge Crew Door', cx - 4.2, fy, cz - 6.8, 1.5, 2.55, 'along_x', 1, 'glass', false);
    this.addSofa(root, cx - 4.8, fy, cz + 2.0, 3.6, Math.PI, 0x0284c7, null, 'mkia_lounge', 'Departures Gate Seating', 'MKIA Terminal 1');

    this.addPottedTree(root, cx + 10.2, fy, cz + 5.8, 1.1, 0xe2e8f0, true);
    this.addLightSwitch(root, cx + 2.2, fy, cz + D * 0.5 - 0.08, 'north', 'MKIA Terminal 1');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 3.0, '#38bdf8');

    this.addHemi(root, 0xf8fbff, 0x7c8b99, 1.46);
    this.addRoomLight(root, 0xf0f9ff, 28, 18, cx, fy + H - 0.4, cz - 1.0);

    this.addCatalogIndoorNpc(
      root,
      'pilot_asha',
      fy,
      [
        { x: cx + 2.8, z: cz - 2.9, pauseSec: 5.5, lookYaw: 0 },
        { x: cx + 5.6, z: cz - 2.9, pauseSec: 4.5, lookYaw: -0.25 },
      ],
      1.1
    );
  }

  // ==================== 21. SAVANNA GRAND HOTEL ====================

  private buildSavannaHotelInterior(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 18.0;
    const D = 15.0;
    const H = 4.3;

    const marbleTex = createTiledFloorTexture(this.maxAniso, '#ece4d5', '#dfd5c3', '#a69984', 4, 5, 4, true);
    this.track(marbleTex);
    this.box(root, W, 0.2, D, this.mat({ map: marbleTex, roughness: 0.26, metalness: 0.08 }), cx, fy - 0.1, cz);

    const wallMat = this.mat({ color: 0xf7f2e9, roughness: 0.74 });
    const teakMat = this.mat({ color: 0x62391b, roughness: 0.44 });
    const brassMat = this.mat({ color: 0xeab308, roughness: 0.24, metalness: 0.85 });

    this.box(root, W, H, 0.24, wallMat, cx, fy + H * 0.5, cz + D * 0.5 + 0.12);
    this.box(root, W, H, 0.24, wallMat, cx, fy + H * 0.5, cz - D * 0.5 - 0.12);
    this.box(root, 0.24, H, D, wallMat, cx - W * 0.5 - 0.12, fy + H * 0.5, cz);
    this.box(root, 0.24, H, D, wallMat, cx + W * 0.5 + 0.12, fy + H * 0.5, cz);
    this.box(root, W, 0.18, D, this.mat({ color: 0xf8f5ef, roughness: 0.76 }), cx, fy + H + 0.09, cz);

    // Reception Concierge Counter (West-North)
    this.box(root, 5.2, 1.05, 0.92, teakMat, cx - 3.6, fy + 0.525, cz - 4.2);
    this.box(root, 5.32, 0.08, 1.04, brassMat, cx - 3.6, fy + 1.09, cz - 4.2);
    this.collisions.addBox('sav_concierge_desk', cx - 3.6, cz - 4.2, 5.4, 1.1, 1.15, 'prop');

    // Savanna Bistro Refreshment Corner (South-West)
    this.box(root, 1.1, 1.04, 3.8, teakMat, cx - 7.4, fy + 0.52, cz + 2.4);
    this.collisions.addBox('sav_bistro', cx - 7.4, cz + 2.4, 1.25, 4.0, 1.15, 'prop');
    this.interactables.push({
      id: 'sav_bistro_order',
      x: cx - 5.9,
      y: fy,
      z: cz + 2.4,
      radius: 2.0,
      label: 'Dine at Savanna Bistro',
      sublabel: 'Savanna Grand Hotel',
      shortTag: 'Eat',
      action: { type: 'shop', tab: 'restaurant', title: 'Savanna Grand Bistro' },
    });

    // VIP Guest Suite (East Wing with Carved Teak Hinged Door & Restable King Bed)
    this.box(root, 0.22, H, 6.2, wallMat, cx + 1.6, fy + H * 0.5, cz - 4.4);
    this.box(root, 2.2, H, 0.22, wallMat, cx + 2.7, fy + H * 0.5, cz - 1.3);
    this.box(root, 3.4, H, 0.22, wallMat, cx + 7.3, fy + H * 0.5, cz - 1.3);
    this.collisions.addBox('sav_suite_w', cx + 1.6, cz - 4.4, 0.3, 6.3, H, 'prop');
    this.collisions.addBox('sav_suite_s1', cx + 2.7, cz - 1.3, 2.3, 0.3, H, 'prop');
    this.collisions.addBox('sav_suite_s2', cx + 7.3, cz - 1.3, 3.5, 0.3, H, 'prop');
    this.addHingedDoor(root, 'savanna_suite', 'Savanna VIP Suite Door', cx + 3.9, fy, cz - 1.3, 1.4, 2.45, 'along_x', -1, 'carved_teak', true);

    this.box(root, 2.3, 0.44, 1.9, teakMat, cx + 6.4, fy + 0.22, cz - 4.8);
    this.box(root, 2.18, 0.26, 1.8, this.mat({ color: 0xfbf9f4, roughness: 0.84 }), cx + 6.4, fy + 0.52, cz - 4.8);
    this.collisions.addBox('sav_bed', cx + 6.4, cz - 4.8, 2.4, 2.0, 0.9, 'prop');
    this.interactables.push({
      id: 'sav_rest',
      x: cx + 4.4,
      y: fy,
      z: cz - 4.8,
      radius: 2.0,
      label: 'Rest in Savanna VIP Suite',
      sublabel: 'Savanna Grand Hotel',
      shortTag: 'Rest',
      action: {
        type: 'rest',
        title: 'Savanna Grand Executive Suite',
        detail: 'Rested in Westgate luxury — health & stamina restored to 100%!',
      },
    });

    const pillowTex = createMudclothPatternTexture(this.maxAniso, '#451a03', '#fef3c7', '#eab308', 2, 2);
    this.track(pillowTex);
    this.addSofa(root, cx - 2.6, fy, cz + 1.8, 3.2, Math.PI, 0x78350f, pillowTex, 'sav_sofa', 'Lobby Lounge Sofa', 'Savanna Grand Hotel');

    this.addPottedTree(root, cx + 7.2, fy, cz + 5.2, 1.05, 0xe7e0d4, true);
    this.addPendantLamp(root, cx - 3.0, fy + H, cz - 1.0, 0.95, 0xd9a441, 0xffe4a8, 0.32);
    this.addLightSwitch(root, cx + 1.9, fy, cz + D * 0.5 - 0.08, 'north', 'Savanna Grand Hotel');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.6, '#facc15');

    this.addHemi(root, 0xfff8ed, 0x8b775c, 1.42);
    this.addRoomLight(root, 0xffe8c2, 24, 16, cx - 2.4, fy + H - 0.4, cz - 1.2);
    this.addRoomLight(root, 0xfff0d4, 18, 14, cx + 5.5, fy + H - 0.4, cz - 4.0);

    this.addCatalogIndoorNpc(
      root,
      'concierge_mwangi',
      fy,
      [
        { x: cx - 3.6, z: cz - 2.3, pauseSec: 5.5, lookYaw: 0 },
        { x: cx - 1.2, z: cz - 2.3, pauseSec: 4.5, lookYaw: 0 },
      ],
      1.0
    );
    this.addCatalogIndoorNpc(
      root,
      'hotel_guest',
      fy,
      [{ x: cx - 2.6, z: cz + 1.8, pauseSec: 99, lookYaw: Math.PI, sit: true }],
      0
    );
  }

  // ==================== 22. PRISM TOWER · MBELE EXECUTIVE SUITE ====================

  private buildPrismMbeleOfficeInterior(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 21.0;
    const D = 16.0;
    const H = 4.5;

    const onyxTex = createTiledFloorTexture(this.maxAniso, '#1e242d', '#28303b', '#13171d', 4, 6, 5, true);
    this.track(onyxTex);
    this.box(root, W, 0.2, D, this.mat({ map: onyxTex, roughness: 0.24, metalness: 0.16 }), cx, fy - 0.1, cz);

    const charcoalWall = this.mat({ color: 0x1e293b, roughness: 0.55 });
    const walnutMat = this.mat({ color: 0x4f2c16, roughness: 0.42 });
    const goldMat = this.mat({ color: 0xf59e0b, roughness: 0.22, metalness: 0.85 });

    this.box(root, W, H, 0.24, charcoalWall, cx, fy + H * 0.5, cz + D * 0.5 + 0.12);
    this.box(root, 0.24, H, D, charcoalWall, cx - W * 0.5 - 0.12, fy + H * 0.5, cz);
    this.box(root, 0.24, H, D, charcoalWall, cx + W * 0.5 + 0.12, fy + H * 0.5, cz);
    this.box(root, W, 0.18, D, this.mat({ color: 0x0f172a, roughness: 0.65 }), cx, fy + H + 0.09, cz);

    // Panoramic Upper Hill Diagrid Skyline Curtain Wall (North)
    const skyTex = createSkylineVistaTexture(this.maxAniso, 'city');
    this.track(skyTex);
    this.box(root, W - 0.8, H - 0.6, 0.08, this.mat({ map: skyTex, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0.58 }), cx, fy + H * 0.52, cz - D * 0.5 - 0.04);
    for (let mx = -8.0; mx <= 8.0; mx += 4.0) {
      this.box(root, 0.14, H, 0.16, goldMat, cx + mx, fy + H * 0.5, cz - D * 0.5 + 0.06);
    }

    // Illuminated Architectural Scale Model Table (Center-West)
    this.box(root, 3.8, 0.86, 2.2, walnutMat, cx - 4.4, fy + 0.43, cz - 1.6);
    this.box(root, 3.4, 0.12, 1.8, this.mat({ color: 0x0f172a, roughness: 0.3 }), cx - 4.4, fy + 0.92, cz - 1.6);
    for (let tx = -1.2; tx <= 1.2; tx += 0.6) {
      const hTower = 0.22 + (Math.abs(tx) < 0.7 ? 0.36 : 0.16);
      this.box(root, 0.32, hTower, 0.32, this.mat({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55 }), cx - 4.4 + tx, fy + 0.98 + hTower * 0.5, cz - 1.6);
    }
    this.collisions.addBox('prism_model', cx - 4.4, cz - 1.6, 4.0, 2.4, 1.4, 'prop');
    this.interactables.push({
      id: 'prism_masterplan',
      x: cx - 4.4,
      y: fy,
      z: cz + 0.4,
      radius: 2.1,
      label: 'Inspect Westlands Scale Model',
      sublabel: 'Mbele Developments',
      shortTag: 'Info',
      action: {
        type: 'info',
        title: 'Acacia & Westlands Crown Blueprint',
        detail:
          'Victor Mbele’s glass-tower redevelopment plan proposing high-rise transit hubs across Mji Mkuu’s traditional market belt.',
      },
    });

    // Executive Desk + Conference Sofa (East side) + Hinged Private Study Door
    this.box(root, 3.4, 0.82, 1.3, walnutMat, cx + 4.8, fy + 0.41, cz - 4.8);
    this.collisions.addBox('prism_exec_desk', cx + 4.8, cz - 4.8, 3.6, 1.5, 1.0, 'prop');
    this.addHingedDoor(root, 'prism_vault', 'Executive Vault Door', cx + 7.2, fy, cz - 2.2, 1.4, 2.45, 'along_x', 1, 'glass', false);
    this.addSofa(root, cx + 5.2, fy, cz + 2.2, 3.4, Math.PI, 0x451a03, null, 'prism_sofa', 'Boardroom Sofa', 'Prism Mbele Suite');

    this.addPottedTree(root, cx - 8.6, fy, cz + 5.4, 1.05, 0x334155, true);
    this.addPendantLamp(root, cx - 4.4, fy + H, cz - 1.6, 0.95, 0xd9a441, 0xffe4a8, 0.34);
    this.addPendantLamp(root, cx + 4.8, fy + H, cz - 3.8, 0.95, 0xd9a441, 0xffe4a8, 0.3);
    this.addLightSwitch(root, cx + 2.0, fy, cz + D * 0.5 - 0.08, 'north', 'Prism Executive Suite');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.8, '#22d3ee');

    this.addHemi(root, 0xe0f2fe, 0x475569, 1.36);
    this.addRoomLight(root, 0xffebc6, 24, 16, cx + 3.2, fy + H - 0.4, cz - 2.6);
    this.addRoomLight(root, 0xcffafe, 20, 15, cx - 4.4, fy + H - 0.4, cz - 1.2);

    this.addCatalogIndoorNpc(
      root,
      'victor',
      fy,
      [
        { x: cx + 2.2, z: cz - 3.6, pauseSec: 6.0, lookYaw: 0 },
        { x: cx - 1.5, z: cz - 2.2, pauseSec: 5.0, lookYaw: -0.6 },
      ],
      1.0
    );
  }

  // ==================== 23. NATIONAL MUSEUM OF MJI MKUU ====================

  private buildNationalMuseumInterior(
    root: THREE.Group,
    door: InteriorDoorInfo,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const W = 21.0;
    const D = 15.6;
    const H = 5.0;

    const basaltTex = createTiledFloorTexture(this.maxAniso, '#d6ccbc', '#c8bdac', '#968b7a', 4, 6, 4);
    this.track(basaltTex);
    this.box(root, W, 0.2, D, this.mat({ map: basaltTex, roughness: 0.54 }), cx, fy - 0.1, cz);

    const limestoneWall = this.mat({ color: 0xf4eee2, roughness: 0.78 });
    const ebonyWood = this.mat({ color: 0x3b2416, roughness: 0.48 });
    const glassMat = this.mat({ color: 0xdbeafe, roughness: 0.08, transparent: true, opacity: 0.36 });
    const goldMat = this.mat({ color: 0xd97706, roughness: 0.28, metalness: 0.8 });

    this.box(root, W, H, 0.24, limestoneWall, cx, fy + H * 0.5, cz + D * 0.5 + 0.12);
    this.box(root, W, H, 0.24, limestoneWall, cx, fy + H * 0.5, cz - D * 0.5 - 0.12);
    this.box(root, 0.24, H, D, limestoneWall, cx - W * 0.5 - 0.12, fy + H * 0.5, cz);
    this.box(root, 0.24, H, D, limestoneWall, cx + W * 0.5 + 0.12, fy + H * 0.5, cz);
    this.box(root, W, 0.2, D, this.mat({ color: 0xf5f1e6, roughness: 0.76 }), cx, fy + H + 0.1, cz);

    // Central Illuminated Heritage Vitrine & Brass Railway Artifact Plinth
    this.box(root, 2.8, 0.96, 2.2, ebonyWood, cx, fy + 0.48, cz - 1.6);
    this.box(root, 2.4, 1.35, 1.8, glassMat, cx, fy + 1.62, cz - 1.6);
    this.cyl(root, 0.38, 0.46, 0.72, 12, goldMat, cx, fy + 1.32, cz - 1.6);
    this.collisions.addBox('mus_vitrine_c', cx, cz - 1.6, 3.0, 2.4, 2.4, 'prop');
    this.interactables.push({
      id: 'mus_exhibits',
      x: cx,
      y: fy,
      z: cz + 0.5,
      radius: 2.3,
      label: 'Examine National Heritage Rotunda',
      sublabel: 'National Museum of Mji Mkuu',
      shortTag: 'Info',
      action: {
        type: 'info',
        title: 'Rift Valley, Maritime Dhow & 1984 Co-op Archive',
        detail:
          'Preserves Rift Valley obsidian tools, Swahili brass astrolabes, and founding records of Mji Mkuu’s family-run transport co-ops.',
      },
    });

    // Side Display Pedestals (West & East)
    this.box(root, 1.8, 1.0, 4.4, ebonyWood, cx - 6.6, fy + 0.5, cz - 2.2);
    this.box(root, 1.5, 1.2, 4.0, glassMat, cx - 6.6, fy + 1.6, cz - 2.2);
    this.collisions.addBox('mus_vitrine_w', cx - 6.6, cz - 2.2, 2.0, 4.6, 2.2, 'prop');

    this.box(root, 1.8, 1.0, 4.4, ebonyWood, cx + 6.6, fy + 0.5, cz - 2.2);
    this.box(root, 1.5, 1.2, 4.0, glassMat, cx + 6.6, fy + 1.6, cz - 2.2);
    this.collisions.addBox('mus_vitrine_e', cx + 6.6, cz - 2.2, 2.0, 4.6, 2.2, 'prop');

    this.addHingedDoor(root, 'museum_archive', 'Curator Conservation Room', cx + 6.4, fy, cz - 6.2, 1.45, 2.45, 'along_x', 1, 'carved_teak', false);
    this.addSofa(root, cx - 5.0, fy, cz + 2.8, 3.0, Math.PI, 0x78350f, null, 'mus_bench', 'Rotunda Viewing Bench', 'National Museum');

    this.addPottedTree(root, cx + 8.4, fy, cz + 5.2, 1.05, 0xc77d4b, true);
    this.addPendantLamp(root, cx, fy + H, cz - 1.6, 1.05, 0xd9a441, 0xffe8ba, 0.36);
    this.addLightSwitch(root, cx + 2.0, fy, cz + D * 0.5 - 0.08, 'north', 'National Museum');
    this.addExitPortal(root, door, cx, fy, cz + D * 0.5, 2.8, '#f59e0b');

    this.addHemi(root, 0xfff8ed, 0x8b7b63, 1.44);
    this.addRoomLight(root, 0xffe9c6, 26, 17, cx, fy + H - 0.4, cz - 1.6);

    this.addCatalogIndoorNpc(
      root,
      'curator_nyambura',
      fy,
      [
        { x: cx - 3.0, z: cz - 1.6, pauseSec: 5.5, lookYaw: 0.45 },
        { x: cx - 3.0, z: cz - 3.8, pauseSec: 5.0, lookYaw: 0 },
      ],
      1.0
    );
  }
}
