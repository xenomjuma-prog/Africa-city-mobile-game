import * as THREE from 'three';
import type { InteriorId } from '../types';
import { SIDEWALK_HEIGHT } from './CityData';

export interface AnimatedExteriorDoor {
  id: InteriorId;
  worldX: number;
  worldZ: number;
  style: 'sliding_glass' | 'double_swing';
  leftLeaf: THREE.Object3D;
  rightLeaf: THREE.Object3D;
  leftClosedX: number;
  rightClosedX: number;
  slideDist: number;
  openAmount: number;
  beaconMat?: THREE.MeshBasicMaterial;
}

export class AnimatedEntranceRegistry {
  public readonly doors: AnimatedExteriorDoor[] = [];

  register(door: AnimatedExteriorDoor): void {
    this.doors.push(door);
  }

  update(dt: number, playerX: number, playerZ: number, forceOpenId: InteriorId | null = null): void {
    const k = 1 - Math.exp(-8.5 * dt);
    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      const dist = Math.hypot(playerX - d.worldX, playerZ - d.worldZ);
      const target = forceOpenId === d.id || dist < 4.6 ? 1 : 0;
      d.openAmount += (target - d.openAmount) * k;
      if (Math.abs(d.openAmount - target) < 0.002) d.openAmount = target;

      if (d.style === 'sliding_glass') {
        d.leftLeaf.position.x = d.leftClosedX - d.openAmount * d.slideDist;
        d.rightLeaf.position.x = d.rightClosedX + d.openAmount * d.slideDist;
      } else {
        const swing = d.openAmount * 1.25;
        d.leftLeaf.rotation.y = -swing;
        d.rightLeaf.rotation.y = swing;
      }

      if (d.beaconMat) {
        d.beaconMat.opacity = dist < 5.5 ? 0.88 : 0.42;
      }
    }
  }
}

export interface ArchMaterials {
  whiteConcrete: THREE.MeshStandardMaterial;
  warmLimestone: THREE.MeshStandardMaterial;
  coralPlaster: THREE.MeshStandardMaterial;
  darkAluminum: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshStandardMaterial;
  timberSlats: THREE.MeshStandardMaterial;
  warmTimber: THREE.MeshStandardMaterial;
  bronzeGlass: THREE.MeshStandardMaterial;
  bronzeLobbyGlass: THREE.MeshStandardMaterial;
  skyBlueGlass: THREE.MeshStandardMaterial;
  emeraldTealGlass: THREE.MeshStandardMaterial;
  smokedBalconyGlass: THREE.MeshStandardMaterial;
  clearDoorGlass: THREE.MeshStandardMaterial;
  brightShowroom: THREE.MeshStandardMaterial;
  warmGlow: THREE.MeshStandardMaterial;
  clayTileRoof: THREE.MeshStandardMaterial;
  corrugatedSteel: THREE.MeshStandardMaterial;
  roofGravel: THREE.MeshStandardMaterial;
  planterSoil: THREE.MeshStandardMaterial;
  foliageGreen: THREE.MeshStandardMaterial;
  foliageVine: THREE.MeshStandardMaterial;
  palmTrunk: THREE.MeshStandardMaterial;
  palmFrond: THREE.MeshStandardMaterial;
  hazardYellow: THREE.MeshStandardMaterial;
  drainPipeMat: THREE.MeshStandardMaterial;
  waterTankBlue: THREE.MeshStandardMaterial;
  waterTankBlack: THREE.MeshStandardMaterial;
  solarMat: THREE.MeshStandardMaterial;
  jacarandaSignTex: THREE.CanvasTexture;
  nightEmissive: Array<{ mat: THREE.MeshStandardMaterial; maxIntensity: number }>;
  disposables: Array<{ dispose: () => void }>;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalizeTex(
  c: HTMLCanvasElement,
  aniso: number,
  rx = 1,
  ry = 1,
  isColor = true
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.repeat.set(rx, ry);
  t.anisotropy = Math.min(8, Math.max(1, aniso));
  t.needsUpdate = true;
  return t;
}

/**
 * Generates crisp architectural glass curtain-wall texture with realistic sky reflections,
 * subtle vertical mullions, and warm lit interior office/lobby room depth so facades NEVER look flat black.
 */
function makeRealisticCurtainGlass(
  style: 'bronze' | 'sky' | 'teal' | 'lobby',
  aniso: number,
  rx = 1,
  ry = 1
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  if (style === 'bronze') {
    grad.addColorStop(0, '#c8b89b');
    grad.addColorStop(0.28, '#9a8466');
    grad.addColorStop(0.55, '#d9cca8');
    grad.addColorStop(0.8, '#7a654a');
    grad.addColorStop(1, '#b69f7d');
  } else if (style === 'lobby') {
    grad.addColorStop(0, '#f3dfa8');
    grad.addColorStop(0.35, '#d2a968');
    grad.addColorStop(0.7, '#e7c886');
    grad.addColorStop(1, '#8c693d');
  } else if (style === 'sky') {
    grad.addColorStop(0, '#a6cce4');
    grad.addColorStop(0.35, '#6893b4');
    grad.addColorStop(0.65, '#bedaf0');
    grad.addColorStop(1, '#4c7292');
  } else {
    grad.addColorStop(0, '#8cc8c2');
    grad.addColorStop(0.35, '#4b8685');
    grad.addColorStop(0.68, '#aedcd6');
    grad.addColorStop(1, '#39696b');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle floor slabs & warm lit interior office depth behind glass panes
  const rows = style === 'lobby' ? 2 : 4;
  const cols = style === 'lobby' ? 6 : 4;
  const rh = 512 / rows;
  const cw = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const y0 = r * rh;
    for (let col = 0; col < cols; col++) {
      const x0 = col * cw;
      const hash = Math.abs(Math.sin(r * 19.3 + col * 41.7));

      // Interior ceiling warm glow strip
      const warmAlpha = style === 'lobby' ? 0.58 : style === 'bronze' ? 0.34 + hash * 0.25 : 0.16 + hash * 0.2;
      const gRoom = ctx.createLinearGradient(0, y0, 0, y0 + rh);
      gRoom.addColorStop(0, `rgba(255, 240, 200, ${warmAlpha.toFixed(2)})`);
      gRoom.addColorStop(0.38, style === 'lobby' ? 'rgba(218, 174, 108, 0.35)' : 'rgba(90, 82, 68, 0.24)');
      gRoom.addColorStop(0.82, 'rgba(38, 34, 28, 0.42)');
      gRoom.addColorStop(1, 'rgba(24, 22, 20, 0.58)');
      ctx.fillStyle = gRoom;
      ctx.fillRect(x0 + 3, y0 + 3, cw - 6, rh - 6);

      // Subtle vertical interior columns/furniture silhouettes
      if (hash > 0.28) {
        ctx.fillStyle = style === 'lobby' ? 'rgba(60, 44, 28, 0.26)' : 'rgba(26, 30, 36, 0.22)';
        const bw = cw * (0.18 + (hash * 0.22));
        const bh = rh * (0.28 + (hash * 0.26));
        ctx.fillRect(x0 + cw * 0.18, y0 + rh - bh - 4, bw, bh);
      }

      // Soft recessed ceiling light fixture line
      ctx.fillStyle = style === 'lobby' ? 'rgba(255, 247, 220, 0.85)' : 'rgba(255, 244, 214, 0.45)';
      ctx.fillRect(x0 + cw * 0.16, y0 + rh * 0.1, cw * 0.68, Math.max(3, rh * 0.045));

      // Crisp diagonal sky reflection sheen
      ctx.fillStyle = style === 'bronze' ? 'rgba(255, 250, 238, 0.16)' : 'rgba(240, 250, 255, 0.20)';
      ctx.beginPath();
      ctx.moveTo(x0 + 4, y0 + 4);
      ctx.lineTo(x0 + cw * 0.55, y0 + 4);
      ctx.lineTo(x0 + 4, y0 + rh * 0.65);
      ctx.closePath();
      ctx.fill();
    }

    // Horizontal aluminum transom + recessed slab shadow
    ctx.fillStyle = style === 'lobby' ? '#2c2926' : '#3a3e44';
    ctx.fillRect(0, y0, 512, style === 'lobby' ? 6 : 8);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, y0 + (style === 'lobby' ? 6 : 8), 512, 2);
  }

  // Fine vertical aluminum mullions
  for (let col = 0; col <= cols; col++) {
    const x0 = Math.round(col * cw);
    ctx.fillStyle = '#2d3138';
    ctx.fillRect(x0 - 2, 0, 5, 512);
    // Secondary sub-mullion inside wide panes
    if (col < cols) {
      ctx.fillStyle = 'rgba(42, 46, 52, 0.58)';
      ctx.fillRect(x0 + cw * 0.5 - 1, 0, 2, 512);
    }
  }

  return finalizeTex(c, aniso, rx, ry, true);
}

/**
 * Generates realistic multi-temperature night emissive window map for towers & offices
 * with varied floor occupancy, drawn blinds, warm desks, and cool monitor light.
 */
function makeNightWindowEmissive(
  aniso: number,
  rx = 1,
  ry = 1,
  variant: 'warm' | 'cool' | 'sparse' = 'warm'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 512, 512);
  const rows = 8;
  const cols = 8;
  const rh = 512 / rows;
  const cw = 512 / cols;
  const seed = variant === 'cool' ? 3.7 : variant === 'sparse' ? 7.1 : 1.4;
  const threshold = variant === 'sparse' ? 0.61 : variant === 'cool' ? 0.5 : 0.46;

  for (let r = 0; r < rows; r++) {
    const floorBand = Math.abs(Math.sin(r * 4.7 + seed));
    // Whole mechanical/empty floors occasionally dark
    if (floorBand < 0.19) continue;
    const floorOccBoost = floorBand > 0.78 ? -0.1 : 0.04;

    for (let col = 0; col < cols; col++) {
      const h = Math.abs(Math.sin(r * 13.7 + col * 29.1 + seed));
      const h2 = Math.abs(Math.cos(r * 7.3 - col * 17.9 + seed * 2.1));
      if (h > threshold + floorOccBoost) {
        const bright = Math.floor(145 + h2 * 95);
        const coolBias = variant === 'cool' ? 0.45 : variant === 'sparse' ? 0.34 : 0.24;
        if (h2 < coolBias) {
          // Cool LED / workstation monitor glow
          ctx.fillStyle = `rgb(${Math.floor(bright * 0.76)}, ${Math.floor(bright * 0.89)}, ${bright})`;
        } else if (h2 < coolBias + 0.38) {
          // Neutral warm architectural ceiling light
          ctx.fillStyle = `rgb(${bright}, ${Math.floor(bright * 0.9)}, ${Math.floor(bright * 0.72)})`;
        } else {
          // Soft tungsten amber office lamp
          ctx.fillStyle = `rgb(${bright}, ${Math.floor(bright * 0.8)}, ${Math.floor(bright * 0.5)})`;
        }
        // Partial vertical blinds / half-curtained bay variation
        const padL = h2 > 0.76 ? cw * 0.36 : 5;
        const winH = h2 < 0.2 ? (rh - 14) * 0.65 : rh - 14;
        ctx.fillRect(col * cw + padL, r * rh + 7, cw - padL - 5, winH);
      }
    }
  }
  return finalizeTex(c, aniso, rx, ry, true);
}

/**
 * Precast architectural white concrete panels with crisp shadow reveal joints.
 */
function makeArchitecturalConcreteTex(baseHex: string, aniso: number, rx = 2, ry = 2): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  // Fine mineral grain
  for (let i = 0; i < 3600; i++) {
    const x = (i * 53 + (i >> 5) * 17) & 255;
    const y = (i * 97 + (i >> 3) * 13) & 255;
    const n = Math.sin(x * 12.9 + y * 78.2) * 43758.5;
    const f = n - Math.floor(n);
    ctx.fillStyle = f > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(60,55,48,0.035)';
    ctx.fillRect(x, y, 2, 2);
    const bv = Math.floor(114 + f * 28);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2, 2);
  }
  // Subtle precast panel joints
  ctx.strokeStyle = 'rgba(70,66,60,0.16)';
  ctx.lineWidth = 2;
  bctx.strokeStyle = '#404040';
  bctx.lineWidth = 3;
  for (const p of [0, 128]) {
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(256, p); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 256); ctx.stroke();
    bctx.beginPath(); bctx.moveTo(0, p); bctx.lineTo(256, p); bctx.stroke();
    bctx.beginPath(); bctx.moveTo(p, 0); bctx.lineTo(p, 256); bctx.stroke();
  }
  return {
    map: finalizeTex(c, aniso, rx, ry, true),
    bump: finalizeTex(bc, aniso, rx, ry, false),
  };
}

/**
 * Warm vertical architectural cedar/walnut timber cladding (Kilimani balcony recesses & accents).
 */
function makeTimberSlatTex(aniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  const planks = 8;
  const pw = 256 / planks;
  const tones = ['#8a5a36', '#7b4e2d', '#98653e', '#6f4526', '#8d5d38', '#794d2c', '#95623b', '#815230'];
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(i * pw, 0, pw, 256);
    // Horizontal grain lines
    for (let y = 0; y < 256; y += 4) {
      const n = Math.sin(y * 0.21 + i * 3.7);
      ctx.fillStyle = n > 0 ? 'rgba(255,220,180,0.06)' : 'rgba(35,18,8,0.08)';
      ctx.fillRect(i * pw + 2, y, pw - 4, 2);
    }
    ctx.fillStyle = 'rgba(28,15,6,0.42)';
    ctx.fillRect(i * pw, 0, 2, 256);
    bctx.fillStyle = '#929292';
    bctx.fillRect(i * pw + 2, 0, pw - 2, 256);
    bctx.fillStyle = '#303030';
    bctx.fillRect(i * pw, 0, 2, 256);
  }
  return {
    map: finalizeTex(c, aniso, 2, 2, true),
    bump: finalizeTex(bc, aniso, 2, 2, false),
  };
}

/**
 * Bright warm-lit geometric showroom backdrop (Reference Photo 3 ground-floor Kilimani retail!).
 */
function makeShowroomBackdropTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#fff4da');
  g.addColorStop(0.55, '#eed9b5');
  g.addColorStop(1, '#bda074');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle geometric diamond wall feature pattern
  ctx.strokeStyle = 'rgba(130, 96, 52, 0.22)';
  ctx.lineWidth = 2;
  for (let y = 24; y < 210; y += 36) {
    for (let x = 0; x < 512; x += 36) {
      const odd = ((x + y) / 36) % 2 === 0;
      ctx.fillStyle = odd ? 'rgba(255, 245, 224, 0.45)' : 'rgba(182, 146, 98, 0.22)';
      ctx.beginPath();
      ctx.moveTo(x + 18, y);
      ctx.lineTo(x + 36, y + 18);
      ctx.lineTo(x + 18, y + 36);
      ctx.lineTo(x, y + 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  // Track spotlight cones along ceiling
  for (let x = 32; x < 512; x += 64) {
    const rad = ctx.createRadialGradient(x, 14, 2, x, 24, 48);
    rad.addColorStop(0, 'rgba(255, 252, 235, 0.95)');
    rad.addColorStop(1, 'rgba(255, 245, 210, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(x - 48, 0, 96, 72);
    ctx.fillStyle = '#2d2a26';
    ctx.fillRect(x - 4, 6, 8, 8);
  }
  // White display counters & warm vertical interior dividers
  ctx.fillStyle = '#f8f5ef';
  ctx.fillRect(42, 186, 130, 70);
  ctx.fillRect(280, 186, 165, 70);
  ctx.fillStyle = '#d6ccb8';
  ctx.fillRect(42, 182, 130, 5);
  ctx.fillRect(280, 182, 165, 5);

  return finalizeTex(c, aniso, 1, 1, true);
}

/**
 * Terracotta barrel clay roof tiles (Karen-Ridge villas & Pwani coastal roofs).
 */
function makeClayTileTex(aniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9c4328';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#606060';
  bctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    for (let col = 0; col < 10; col++) {
      const x = col * 25.6;
      const v = Math.sin(row * 7.1 + col * 13.3);
      const r = Math.floor(156 + v * 18);
      const g = Math.floor(68 + v * 10);
      const b = Math.floor(40 + v * 8);
      const rg = ctx.createLinearGradient(x, 0, x + 25.6, 0);
      rg.addColorStop(0, `rgb(${r - 36},${g - 20},${b - 14})`);
      rg.addColorStop(0.5, `rgb(${r + 22},${g + 12},${b + 8})`);
      rg.addColorStop(1, `rgb(${r - 38},${g - 22},${b - 14})`);
      ctx.fillStyle = rg;
      ctx.fillRect(x, y, 25.6, 30);
      ctx.fillStyle = 'rgba(28,10,5,0.45)';
      ctx.fillRect(x, y + 29, 25.6, 3);

      const bg = bctx.createLinearGradient(x, 0, x + 25.6, 0);
      bg.addColorStop(0, '#383838');
      bg.addColorStop(0.5, '#d0d0d0');
      bg.addColorStop(1, '#383838');
      bctx.fillStyle = bg;
      bctx.fillRect(x, y, 25.6, 29);
    }
  }
  return {
    map: finalizeTex(c, aniso, 3, 2, true),
    bump: finalizeTex(bc, aniso, 3, 2, false),
  };
}

/**
 * Crisp illuminated white canopy fascia logo texture for JACARANDA ONE (Reference Photo 1 inspired).
 */
function makeJacarandaOneSignTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 256);
  ctx.fillStyle = '#f3f1ec';
  ctx.fillRect(0, 0, 1024, 256);
  // Subtle lower cornice shadow
  const sg = ctx.createLinearGradient(0, 210, 0, 256);
  sg.addColorStop(0, 'rgba(0,0,0,0)');
  sg.addColorStop(1, 'rgba(30,36,42,0.12)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 210, 1024, 46);

  // Geometric twin-loop blue-steel emblem (original Mji Mkuu mark)
  ctx.save();
  ctx.translate(152, 128);
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#3b6ea5';
  ctx.beginPath();
  ctx.roundRect(-64, -42, 68, 84, 18);
  ctx.stroke();
  ctx.strokeStyle = '#5a92c8';
  ctx.beginPath();
  ctx.roundRect(-12, -24, 68, 66, 16);
  ctx.stroke();
  ctx.restore();

  // Sharp architectural title
  ctx.fillStyle = '#366596';
  ctx.font = '800 74px "Inter", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('JACARANDA ONE', 238, 120);

  ctx.fillStyle = '#58697b';
  ctx.font = '600 22px "Inter", "Segoe UI", sans-serif';
  ctx.fillText('UHURU BOULEVARD  ·  MJI MKUU', 242, 178);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, Math.max(1, aniso));
  t.needsUpdate = true;
  return t;
}

/**
 * Generates corrugated galvanized industrial wall texture.
 */
function makeCorrugatedSteelTex(aniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  for (let x = 0; x < 256; x += 8) {
    const g = ctx.createLinearGradient(x, 0, x + 8, 0);
    g.addColorStop(0, '#6e7681');
    g.addColorStop(0.5, '#9aa3ae');
    g.addColorStop(1, '#5e6670');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 8, 256);

    const bg = bctx.createLinearGradient(x, 0, x + 8, 0);
    bg.addColorStop(0, '#3a3a3a');
    bg.addColorStop(0.5, '#d4d4d4');
    bg.addColorStop(1, '#3a3a3a');
    bctx.fillStyle = bg;
    bctx.fillRect(x, 0, 8, 256);
  }
  // Horizontal seam bands
  ctx.fillStyle = 'rgba(30,36,44,0.28)';
  ctx.fillRect(0, 126, 256, 3);
  return {
    map: finalizeTex(c, aniso, 4, 2, true),
    bump: finalizeTex(bc, aniso, 4, 2, false),
  };
}

export function createArchMaterials(maxAnisotropy: number): ArchMaterials {
  const disposables: Array<{ dispose: () => void }> = [];
  const nightEmissive: Array<{ mat: THREE.MeshStandardMaterial; maxIntensity: number }> = [];
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  const wConc = makeArchitecturalConcreteTex('#f1eee8', maxAnisotropy, 2, 2);
  track(wConc.map); track(wConc.bump);
  const limeConc = makeArchitecturalConcreteTex('#e2d7c5', maxAnisotropy, 3, 2);
  track(limeConc.map); track(limeConc.bump);
  const coralConc = makeArchitecturalConcreteTex('#efe7d6', maxAnisotropy, 3, 2);
  track(coralConc.map); track(coralConc.bump);
  const timber = makeTimberSlatTex(maxAnisotropy);
  track(timber.map); track(timber.bump);
  const clay = makeClayTileTex(maxAnisotropy);
  track(clay.map); track(clay.bump);
  const corr = makeCorrugatedSteelTex(maxAnisotropy);
  track(corr.map); track(corr.bump);

  const bronzeTex = track(makeRealisticCurtainGlass('bronze', maxAnisotropy, 1, 1));
  const lobbyTex = track(makeRealisticCurtainGlass('lobby', maxAnisotropy, 1, 1));
  const skyTex = track(makeRealisticCurtainGlass('sky', maxAnisotropy, 2, 3));
  const tealTex = track(makeRealisticCurtainGlass('teal', maxAnisotropy, 2, 3));
  const emissiveWarmTex = track(makeNightWindowEmissive(maxAnisotropy, 1, 2, 'warm'));
  const emissiveCoolTex = track(makeNightWindowEmissive(maxAnisotropy, 1, 2, 'cool'));
  const emissiveSparseTex = track(makeNightWindowEmissive(maxAnisotropy, 1, 2, 'sparse'));
  const showroomTex = track(makeShowroomBackdropTex(maxAnisotropy));
  const jacarandaSignTex = track(makeJacarandaOneSignTex(maxAnisotropy));

  const bronzeGlass = track(
    new THREE.MeshStandardMaterial({
      map: bronzeTex,
      emissiveMap: emissiveWarmTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.08,
      roughness: 0.18,
      metalness: 0.34,
      envMapIntensity: 1.35,
    })
  );
  nightEmissive.push({ mat: bronzeGlass, maxIntensity: 0.98 });

  const bronzeLobbyGlass = track(
    new THREE.MeshStandardMaterial({
      map: lobbyTex,
      emissive: new THREE.Color(0xffe1a6),
      emissiveIntensity: 0.24,
      roughness: 0.14,
      metalness: 0.24,
      envMapIntensity: 1.2,
    })
  );
  nightEmissive.push({ mat: bronzeLobbyGlass, maxIntensity: 1.08 });

  const skyBlueGlass = track(
    new THREE.MeshStandardMaterial({
      map: skyTex,
      emissiveMap: emissiveCoolTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.05,
      roughness: 0.16,
      metalness: 0.38,
      envMapIntensity: 1.4,
    })
  );
  nightEmissive.push({ mat: skyBlueGlass, maxIntensity: 0.94 });

  const emeraldTealGlass = track(
    new THREE.MeshStandardMaterial({
      map: tealTex,
      emissiveMap: emissiveSparseTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.05,
      roughness: 0.16,
      metalness: 0.36,
      envMapIntensity: 1.35,
    })
  );
  nightEmissive.push({ mat: emeraldTealGlass, maxIntensity: 0.92 });

  const brightShowroom = track(
    new THREE.MeshStandardMaterial({
      map: showroomTex,
      emissiveMap: showroomTex,
      emissive: new THREE.Color(0xfff0cc),
      emissiveIntensity: 0.32,
      roughness: 0.22,
      metalness: 0.1,
    })
  );
  nightEmissive.push({ mat: brightShowroom, maxIntensity: 1.05 });

  const warmGlow = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: new THREE.Color(0xffd27a),
      emissiveIntensity: 0.95,
      roughness: 0.25,
    })
  );
  nightEmissive.push({ mat: warmGlow, maxIntensity: 2.5 });

  return {
    whiteConcrete: track(
      new THREE.MeshStandardMaterial({
        map: wConc.map,
        bumpMap: wConc.bump,
        bumpScale: 0.03,
        roughness: 0.68,
        metalness: 0.04,
      })
    ),
    warmLimestone: track(
      new THREE.MeshStandardMaterial({
        map: limeConc.map,
        bumpMap: limeConc.bump,
        bumpScale: 0.05,
        roughness: 0.78,
        metalness: 0.03,
      })
    ),
    coralPlaster: track(
      new THREE.MeshStandardMaterial({
        map: coralConc.map,
        bumpMap: coralConc.bump,
        bumpScale: 0.06,
        roughness: 0.84,
        metalness: 0.02,
      })
    ),
    darkAluminum: track(
      new THREE.MeshStandardMaterial({
        color: 0x262b33,
        roughness: 0.36,
        metalness: 0.62,
      })
    ),
    brushedSteel: track(
      new THREE.MeshStandardMaterial({
        color: 0xc2cbd4,
        roughness: 0.28,
        metalness: 0.78,
      })
    ),
    timberSlats: track(
      new THREE.MeshStandardMaterial({
        map: timber.map,
        bumpMap: timber.bump,
        bumpScale: 0.04,
        roughness: 0.72,
        metalness: 0.04,
      })
    ),
    warmTimber: track(
      new THREE.MeshStandardMaterial({
        color: 0x7c4f2b,
        roughness: 0.66,
        metalness: 0.05,
      })
    ),
    bronzeGlass,
    bronzeLobbyGlass,
    skyBlueGlass,
    emeraldTealGlass,
    smokedBalconyGlass: track(
      new THREE.MeshStandardMaterial({
        color: 0x2b3c4b,
        roughness: 0.12,
        metalness: 0.45,
        transparent: true,
        opacity: 0.62,
      })
    ),
    clearDoorGlass: track(
      new THREE.MeshStandardMaterial({
        color: 0xb9d7e8,
        emissive: new THREE.Color(0xffe3ab),
        emissiveIntensity: 0.22,
        roughness: 0.1,
        metalness: 0.3,
        transparent: true,
        opacity: 0.56,
      })
    ),
    brightShowroom,
    warmGlow,
    clayTileRoof: track(
      new THREE.MeshStandardMaterial({
        map: clay.map,
        bumpMap: clay.bump,
        bumpScale: 0.08,
        roughness: 0.76,
        metalness: 0.04,
      })
    ),
    corrugatedSteel: track(
      new THREE.MeshStandardMaterial({
        map: corr.map,
        bumpMap: corr.bump,
        bumpScale: 0.07,
        roughness: 0.56,
        metalness: 0.52,
      })
    ),
    roofGravel: track(
      new THREE.MeshStandardMaterial({
        color: 0x5c6066,
        roughness: 0.92,
        metalness: 0.05,
      })
    ),
    planterSoil: track(
      new THREE.MeshStandardMaterial({
        color: 0x3b2d22,
        roughness: 0.96,
      })
    ),
    foliageGreen: track(
      new THREE.MeshStandardMaterial({
        color: 0x3b7236,
        roughness: 0.82,
      })
    ),
    foliageVine: track(
      new THREE.MeshStandardMaterial({
        color: 0x4b873e,
        roughness: 0.85,
      })
    ),
    palmTrunk: track(
      new THREE.MeshStandardMaterial({
        color: 0x6f5741,
        roughness: 0.94,
      })
    ),
    palmFrond: track(
      new THREE.MeshStandardMaterial({
        color: 0x3f7b37,
        roughness: 0.74,
        side: THREE.DoubleSide,
      })
    ),
    hazardYellow: track(
      new THREE.MeshStandardMaterial({
        color: 0xeab308,
        roughness: 0.42,
        metalness: 0.12,
      })
    ),
    drainPipeMat: track(
      new THREE.MeshStandardMaterial({
        color: 0x454c54,
        roughness: 0.5,
        metalness: 0.55,
      })
    ),
    waterTankBlue: track(
      new THREE.MeshStandardMaterial({
        color: 0x1d4e89,
        roughness: 0.55,
        metalness: 0.08,
      })
    ),
    waterTankBlack: track(
      new THREE.MeshStandardMaterial({
        color: 0x20242a,
        roughness: 0.58,
        metalness: 0.08,
      })
    ),
    solarMat: track(
      new THREE.MeshStandardMaterial({
        color: 0x162d4c,
        roughness: 0.22,
        metalness: 0.65,
      })
    ),
    jacarandaSignTex,
    nightEmissive,
    disposables,
  };
}

/** Builds an animated double sliding or swing entrance door assembly with frame, vestibule depth & metallic handles. */
export function buildAnimatedEntranceAssembly(
  opts: {
    id: InteriorId;
    style: 'sliding_glass' | 'double_swing';
    width: number;
    height: number;
    accentColor: string;
    worldX: number;
    worldZ: number;
    mats: ArchMaterials;
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
    trackMat: <T extends THREE.Material>(m: T) => T;
    registry: AnimatedEntranceRegistry;
  }
): THREE.Group {
  const { id, style, width, height, accentColor, worldX, worldZ, mats, trackGeo, trackMat, registry } = opts;
  const g = new THREE.Group();
  g.userData.noBatch = true;

  // Warm recessed lit interior vestibule behind the doors so opening reveals depth, NOT blank wall
  const vestBack = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(width - 0.16, height - 0.12)),
    mats.brightShowroom
  );
  vestBack.position.set(0, height * 0.5, -0.45);
  g.add(vestBack);

  const vestFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(width + 0.3, 0.08, 1.05)),
    mats.darkAluminum
  );
  vestFloor.position.set(0, 0.04, 0.05);
  g.add(vestFloor);

  // Outer anodized door frame + lintel + transom glow bar
  const jambGeo = trackGeo(new THREE.BoxGeometry(0.16, height, 0.42));
  const jL = new THREE.Mesh(jambGeo, mats.darkAluminum);
  jL.position.set(-width * 0.5, height * 0.5, -0.05);
  const jR = new THREE.Mesh(jambGeo, mats.darkAluminum);
  jR.position.set(width * 0.5, height * 0.5, -0.05);
  const header = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(width + 0.32, 0.24, 0.48)),
    mats.darkAluminum
  );
  header.position.set(0, height + 0.08, -0.04);
  const glowBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(width - 0.2, 0.09, 0.14)),
    mats.warmGlow
  );
  glowBar.position.set(0, height - 0.06, 0.14);
  g.add(jL, jR, header, glowBar);

  const leafW = (width - 0.2) * 0.5;
  const leafH = height - 0.14;
  const makeLeaf = (isLeft: boolean, forSwing: boolean): THREE.Group => {
    const pivot = new THREE.Group();
    const ox = forSwing ? (isLeft ? leafW * 0.5 : -leafW * 0.5) : 0;

    // Perimeter aluminum/wood rails
    const leafFrameMat = style === 'sliding_glass' ? mats.darkAluminum : mats.warmTimber;
    const stileGeo = trackGeo(new THREE.BoxGeometry(0.08, leafH, 0.09));
    const railTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW, 0.12, 0.09)), leafFrameMat);
    railTop.position.set(ox, leafH * 0.5 - 0.06, 0);
    const railBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW, 0.22, 0.09)), leafFrameMat);
    railBot.position.set(ox, -leafH * 0.5 + 0.11, 0);
    const stL = new THREE.Mesh(stileGeo, leafFrameMat);
    stL.position.set(ox - leafW * 0.5 + 0.04, 0, 0);
    const stR = new THREE.Mesh(stileGeo, leafFrameMat);
    stR.position.set(ox + leafW * 0.5 - 0.04, 0, 0);

    const glass = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(leafW - 0.14, leafH - 0.3)),
      mats.clearDoorGlass
    );
    glass.position.set(ox, 0.05, 0.01);
    const glassBack = glass.clone();
    glassBack.rotation.y = Math.PI;
    glassBack.position.z = -0.01;

    // Brushed steel push/pull handle bar on inner edge
    const handleX = ox + (isLeft ? leafW * 0.36 : -leafW * 0.36);
    const handle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 6)),
      mats.brushedSteel
    );
    handle.position.set(handleX, -0.08, 0.09);

    pivot.add(railTop, railBot, stL, stR, glass, glassBack, handle);
    return pivot;
  };

  const isSwing = style === 'double_swing';
  const leftLeaf = makeLeaf(true, isSwing);
  const rightLeaf = makeLeaf(false, isSwing);

  const leftClosedX = isSwing ? -(width - 0.2) * 0.5 : -leafW * 0.5 - 0.01;
  const rightClosedX = isSwing ? (width - 0.2) * 0.5 : leafW * 0.5 + 0.01;
  leftLeaf.position.set(leftClosedX, leafH * 0.5 + 0.08, 0.05);
  rightLeaf.position.set(rightClosedX, leafH * 0.5 + 0.08, 0.05);
  g.add(leftLeaf, rightLeaf);

  // Clean subtle doorway welcome glow strip on ground
  const beaconMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const strip = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width * 0.85, 0.55)), beaconMat);
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(0, 0.055, 0.92);
  g.add(strip);

  registry.register({
    id,
    worldX,
    worldZ,
    style,
    leftLeaf,
    rightLeaf,
    leftClosedX,
    rightClosedX,
    slideDist: leafW * 0.86,
    openAmount: 0,
    beaconMat,
  });

  return g;
}

/** Builds a detailed multi-frond royal palm for hero building plazas. */
export function buildPlazaPalm(
  height: number,
  mats: ArchMaterials,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  seed = 0
): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.28, height, 8)),
    mats.palmTrunk
  );
  trunk.position.y = height * 0.5;
  trunk.rotation.z = Math.sin(seed) * 0.03;
  g.add(trunk);

  // Subtle green crownshaft
  const crown = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.2, 0.18, 0.65, 8)),
    mats.foliageGreen
  );
  crown.position.y = height;
  g.add(crown);

  const frondGeo = trackGeo(new THREE.PlaneGeometry(0.68, 2.8, 1, 3));
  const fpos = frondGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fpos.count; i++) {
    const y = fpos.getY(i); // -1.4..1.4
    const t = (y + 1.4) / 2.8;
    const x = fpos.getX(i);
    // Taper to pointed tip + gentle downward arch
    fpos.setX(i, x * Math.sin(Math.min(1, t * 1.15) * Math.PI) * 1.1);
    fpos.setZ(i, -t * t * 0.95);
  }
  frondGeo.translate(0, 1.35, 0);
  frondGeo.computeVertexNormals();

  const count = 9;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + seed;
    const f = new THREE.Mesh(frondGeo, mats.palmFrond);
    f.position.y = height + 0.2;
    f.rotation.order = 'YXZ';
    f.rotation.y = ang;
    f.rotation.x = 0.72 + (i % 3) * 0.24;
    g.add(f);
  }
  return g;
}

/** Adds vertical rainwater drainage downspouts + subtle roof gutter trims to a building corner. */
export function addDrainagePipes(
  parent: THREE.Group,
  w: number,
  d: number,
  h: number,
  mats: ArchMaterials,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  corners: Array<[-1 | 1, -1 | 1]> = [[-1, 1], [1, 1]]
): void {
  const pipeGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.065, h, 6));
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.14, 6));
  for (const [sx, sz] of corners) {
    const px = sx * (w * 0.5 + 0.04);
    const pz = sz * (d * 0.5 + 0.04);
    const pipe = new THREE.Mesh(pipeGeo, mats.drainPipeMat);
    pipe.position.set(px, h * 0.5, pz);
    parent.add(pipe);
    for (let cy = 2.4; cy < h - 0.8; cy += 4.2) {
      const col = new THREE.Mesh(collarGeo, mats.darkAluminum);
      col.position.set(px, cy, pz);
      parent.add(col);
    }
  }
}

/**
 * HERO CBD COMMERCIAL TOWER — "JACARANDA ONE" (`fortis_office`, Reference Photo 1 inspired!)
 * Crisp white precast concrete structural grid mullions, warm sunlit bronze reflective glass with lit
 * interior depth, double-height glowing lobby, cantilevered white canopy with illuminated emblem,
 * recessed animated double sliding glass doors, terraced white planter plaza + stairs + accessible ramp
 * + bollards + lush palms + outdoor café seating + adjacent 3-level green cascading parking deck!
 */
export function buildJacarandaOneTower(opts: {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  mats: ArchMaterials;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  setShadow: (m: THREE.Object3D, cast?: boolean, recv?: boolean) => void;
  registerSolid: (id: string, x: number, z: number, w: number, d: number, h: number, mapColor: string, kind?: 'building' | 'prop') => void;
  registerAo: (x: number, z: number, w: number, d: number) => void;
  registry: AnimatedEntranceRegistry;
}): THREE.Group {
  const { x, z, w, d, h, mats, trackGeo, trackMat, setShadow, registerSolid, registerAo, registry } = opts;
  const g = new THREE.Group();
  g.position.set(x, SIDEWALK_HEIGHT, z);

  // 1. Raised white travertine/concrete terraced plaza deck extending toward the south road (+z)
  const plazaH = 0.72;
  const plazaD = 7.4;
  const plaza = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w + 5.0, plazaH, d + plazaD)),
    mats.whiteConcrete
  );
  plaza.position.set(0, plazaH * 0.5, plazaD * 0.5 - 0.4);
  setShadow(plaza, true, true);
  g.add(plaza);

  // Central wide approach stairs (4 crisp white steps leading up from sidewalk to sliding doors)
  for (let s = 0; s < 4; s++) {
    const sh = plazaH * ((s + 1) / 4);
    const step = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(6.4, plazaH / 4, 0.42)),
      mats.whiteConcrete
    );
    step.position.set(0, sh - plazaH / 8, d * 0.5 + plazaD - 0.35 - s * 0.38);
    g.add(step);
  }
  // Accessible wheelchair ramp on west side of stairs + steel handrail
  const rampLen = 4.6;
  const ramp = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(rampLen, 0.14, 1.5)),
    mats.whiteConcrete
  );
  ramp.position.set(-5.6, plazaH * 0.5, d * 0.5 + plazaD - 0.85);
  ramp.rotation.z = Math.atan2(plazaH, rampLen);
  g.add(ramp);
  const rail = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(rampLen, 0.06, 0.06)),
    mats.brushedSteel
  );
  rail.position.set(-5.6, plazaH * 0.5 + 0.85, d * 0.5 + plazaD - 0.15);
  rail.rotation.z = Math.atan2(plazaH, rampLen);
  g.add(rail);

  // Terraced white planter boxes + lush shrubs along plaza front flanking the entrance
  for (const px of [-9.4, 6.8, 11.4]) {
    const pw = px === -9.4 ? 5.6 : 4.2;
    const pbox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(pw, 0.72, 1.7)),
      mats.whiteConcrete
    );
    pbox.position.set(px, plazaH + 0.36, d * 0.5 + plazaD - 1.3);
    g.add(pbox);
    const soil = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(pw - 0.35, 0.08, 1.35)),
      mats.planterSoil
    );
    soil.position.set(px, plazaH + 0.71, d * 0.5 + plazaD - 1.3);
    g.add(soil);
    for (let k = -1; k <= 1; k++) {
      const bush = new THREE.Mesh(
        trackGeo(new THREE.DodecahedronGeometry(0.55 + Math.abs(k) * 0.08, 0)),
        mats.foliageGreen
      );
      bush.scale.set(1.25, 0.75, 1.0);
      bush.position.set(px + k * (pw * 0.28), plazaH + 0.96, d * 0.5 + plazaD - 1.3);
      g.add(bush);
    }
  }

  // Secondary lower JACARANDA ONE plaque on right white planter terrace wall (just like Ref Photo 1!)
  const miniSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.8, 0.85)),
    trackMat(new THREE.MeshStandardMaterial({ map: mats.jacarandaSignTex, roughness: 0.35 }))
  );
  miniSign.position.set(8.6, plazaH + 0.34, d * 0.5 + plazaD - 0.43);
  g.add(miniSign);

  // Sleek dark architectural security bollards along street edge
  const bolGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.88, 8));
  for (let bx = -13; bx <= 13; bx += 2.6) {
    if (Math.abs(bx) < 3.4) continue;
    const bol = new THREE.Mesh(bolGeo, mats.darkAluminum);
    bol.position.set(bx, 0.44, d * 0.5 + plazaD + 0.55);
    g.add(bol);
  }

  // 4 Lush Royal Palms framing the entrance & corners (Reference Photo 1)
  for (const [px, pz, ph, sd] of [
    [-7.8, d * 0.5 + 4.8, 6.2, 0.2],
    [4.4, d * 0.5 + 4.9, 6.6, 1.4],
    [13.4, d * 0.5 + 4.4, 5.9, 2.5],
    [-14.6, d * 0.5 + 4.2, 6.4, 3.7],
  ] as const) {
    const palm = buildPlazaPalm(ph, mats, trackGeo, sd);
    palm.position.set(px, plazaH, pz);
    g.add(palm);
  }

  // Outdoor café tables, chairs & warm cream parasols on the east terrace
  const tblTopGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 10));
  const tblLegGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.14, 0.72, 6));
  const umbGeo = trackGeo(new THREE.ConeGeometry(1.35, 0.45, 8));
  const umbMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.78 }));
  for (const [tx, tz] of [[7.2, d * 0.5 + 2.8], [10.4, d * 0.5 + 2.8], [-10.2, d * 0.5 + 2.6]] as const) {
    const top = new THREE.Mesh(tblTopGeo, mats.warmTimber);
    top.position.set(tx, plazaH + 0.74, tz);
    const leg = new THREE.Mesh(tblLegGeo, mats.darkAluminum);
    leg.position.set(tx, plazaH + 0.36, tz);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 2.35, 6)), mats.brushedSteel);
    pole.position.set(tx, plazaH + 1.2, tz);
    const umb = new THREE.Mesh(umbGeo, umbMat);
    umb.position.set(tx, plazaH + 2.42, tz);
    g.add(top, leg, pole, umb);
  }

  // 2. Warm Double-Height Ground Lobby Core (bright bronze sunlit glass)
  const lobbyH = 5.4;
  const lobbyGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w - 0.5, lobbyH, d - 0.5)),
    mats.bronzeLobbyGlass
  );
  lobbyGlass.position.y = plazaH + lobbyH * 0.5;
  setShadow(lobbyGlass, true, true);
  g.add(lobbyGlass);

  // Recessed animated double sliding glass entrance doors on the south face (+z)
  const doorAssembly = buildAnimatedEntranceAssembly({
    id: 'fortis_office',
    style: 'sliding_glass',
    width: 4.6,
    height: 3.4,
    accentColor: '#10b981',
    worldX: x,
    worldZ: z + d * 0.5 + 0.25,
    mats,
    trackGeo,
    trackMat,
    registry,
  });
  doorAssembly.position.set(0, plazaH, d * 0.5 - 0.05);
  g.add(doorAssembly);

  // Crisp cantilevered white horizontal entrance canopy wrapping front & sides (Ref Photo 1!)
  const canopyY = plazaH + lobbyH + 0.05;
  const canopy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w + 4.4, 0.68, d + 4.8)),
    mats.whiteConcrete
  );
  canopy.position.set(0, canopyY, 1.7);
  setShadow(canopy, true, true);
  g.add(canopy);

  // Warm recessed soffit glow bars under canopy
  for (const sx of [-7.5, 0, 7.5]) {
    const sg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 0.08, 0.26)), mats.warmGlow);
    sg.position.set(sx, canopyY - 0.36, d * 0.5 + 2.6);
    g.add(sg);
  }

  // Raised white signature signboard bulkhead centered over the entrance canopy (`JACARANDA ONE`)
  const bulkW = 10.6;
  const bulkH = 2.55;
  const bulkhead = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bulkW, bulkH, 0.72)),
    mats.whiteConcrete
  );
  bulkhead.position.set(0, canopyY + bulkH * 0.5 + 0.15, d * 0.5 + 3.72);
  setShadow(bulkhead, true, true);
  g.add(bulkhead);

  const signFace = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(bulkW - 0.2, bulkH - 0.16)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: mats.jacarandaSignTex,
        emissiveMap: mats.jacarandaSignTex,
        emissive: new THREE.Color(0xdbeafe),
        emissiveIntensity: 0.24,
        roughness: 0.32,
      })
    )
  );
  signFace.position.set(0, canopyY + bulkH * 0.5 + 0.15, d * 0.5 + 4.10);
  g.add(signFace);

  // Ground lobby vertical structural piers inside the glass arcades
  const baysX = 6;
  const baysZ = 4;
  const colW = w / baysX;
  const colD = d / baysZ;
  const pierGeo = trackGeo(new THREE.BoxGeometry(0.58, lobbyH, 0.58));
  for (let i = 0; i <= baysX; i++) {
    const px = -w * 0.5 + i * colW;
    for (const sz of [-1, 1]) {
      const p = new THREE.Mesh(pierGeo, mats.whiteConcrete);
      p.position.set(px, plazaH + lobbyH * 0.5, sz * (d * 0.5 - 0.05));
      g.add(p);
    }
  }

  // 3. Upper Tower Bronze Glass Core + Iconic Crisp White Concrete Structural Exoskeleton Grid!
  const shaftBaseY = canopyY + 0.35;
  const floors = 7;
  const floorH = (h - shaftBaseY - 2.6) / floors;
  const shaftH = floors * floorH;

  const glassCore = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w - 0.7, shaftH, d - 0.7)),
    [mats.bronzeGlass, mats.bronzeGlass, mats.roofGravel, mats.roofGravel, mats.bronzeGlass, mats.bronzeGlass]
  );
  glassCore.position.y = shaftBaseY + shaftH * 0.5;
  setShadow(glassCore, true, true);
  g.add(glassCore);

  // Horizontal white architectural floor slab spandrel bands
  const slabGeo = trackGeo(new THREE.BoxGeometry(w + 0.24, 0.58, d + 0.24));
  for (let f = 0; f <= floors; f++) {
    const sy = shaftBaseY + f * floorH;
    const slab = new THREE.Mesh(slabGeo, mats.whiteConcrete);
    slab.position.y = sy;
    g.add(slab);
  }

  // Vertical white architectural grid columns around all 4 facades (Ref Photo 1 signature!)
  const vColGeo = trackGeo(new THREE.BoxGeometry(0.54, shaftH + 0.5, 0.64));
  for (let i = 0; i <= baysX; i++) {
    const cx = -w * 0.5 + i * colW;
    for (const sz of [-1, 1]) {
      const vc = new THREE.Mesh(vColGeo, mats.whiteConcrete);
      vc.position.set(cx, shaftBaseY + shaftH * 0.5, sz * (d * 0.5 - 0.05));
      g.add(vc);
    }
  }
  const vColSideGeo = trackGeo(new THREE.BoxGeometry(0.64, shaftH + 0.5, 0.54));
  for (let j = 1; j < baysZ; j++) {
    const cz = -d * 0.5 + j * colD;
    for (const sx of [-1, 1]) {
      const vc = new THREE.Mesh(vColSideGeo, mats.whiteConcrete);
      vc.position.set(sx * (w * 0.5 - 0.05), shaftBaseY + shaftH * 0.5, cz);
      g.add(vc);
    }
  }

  // Fine dark intermediate bronze-glass window mullions on front facade (second floor mezzanine look)
  const fineMullGeo = trackGeo(new THREE.BoxGeometry(0.09, shaftH, 0.14));
  for (let i = 0; i < baysX; i++) {
    const baseCx = -w * 0.5 + i * colW;
    for (const frac of [0.33, 0.66]) {
      const fm = new THREE.Mesh(fineMullGeo, mats.darkAluminum);
      fm.position.set(baseCx + colW * frac, shaftBaseY + shaftH * 0.5, d * 0.5 - 0.30);
      g.add(fm);
    }
  }

  // 4. Stepped Architectural Rooftop Crown, Mechanical Screen, HVAC, Solar & Spire
  const roofY = shaftBaseY + shaftH + 0.25;
  const parapet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.45, 1.15, d + 0.45)), mats.whiteConcrete);
  parapet.position.y = roofY + 0.55;
  g.add(parapet);
  const crownGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.52, 0.18, d + 0.52)), mats.warmGlow);
  crownGlow.position.y = roofY + 1.05;
  g.add(crownGlow);
  const mechCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.55, 2.8, d * 0.52)), mats.whiteConcrete);
  mechCore.position.set(0, roofY + 2.1, -1.2);
  g.add(mechCore);
  const hvac = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 1.3, 2.8)), mats.brushedSteel);
  hvac.position.set(-4.8, roofY + 1.65, 2.2);
  g.add(hvac);
  const solar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.2, 0.14, 3.0)), mats.solarMat);
  solar.position.set(4.5, roofY + 1.45, 2.4);
  solar.rotation.x = 0.24;
  g.add(solar);
  const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.24, 7.2, 8)), mats.brushedSteel);
  spire.position.set(0, roofY + 7.1, -1.2);
  g.add(spire);

  addDrainagePipes(g, w, d, roofY, mats, trackGeo, [[-1, -1], [1, -1]]);

  // 5. Adjacent 3-Level Green Cascading Parking Deck on West Flank (exact Reference Photo 1 touch!)
  const deckW = 12.5;
  const deckD = 14.2;
  const deckOx = -(w * 0.5 + deckW * 0.5 + 0.8);
  const deckG = new THREE.Group();
  deckG.position.set(deckOx, 0, -0.5);
  for (let lv = 0; lv < 4; lv++) {
    const ly = lv * 3.1 + 0.4;
    const dSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(deckW, 0.48, deckD)), mats.whiteConcrete);
    dSlab.position.y = ly;
    setShadow(dSlab, true, true);
    deckG.add(dSlab);

    if (lv >= 1) {
      // Dark interior parking deck void shadow
      const voidBox = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(deckW - 1.1, 2.55, deckD - 1.1)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.92 }))
      );
      voidBox.position.y = ly - 1.5;
      deckG.add(voidBox);

      // Perimeter concrete parapet + cascading lush green hanging vine boxes!
      const par = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(deckW + 0.2, 0.72, 0.34)), mats.whiteConcrete);
      par.position.set(0, ly + 0.45, deckD * 0.5);
      deckG.add(par);

      const vineCount = 6;
      for (let vi = 0; vi < vineCount; vi++) {
        const vx = -deckW * 0.42 + (vi / (vineCount - 1)) * deckW * 0.84;
        const vh = 0.72 + ((vi * 19 + lv * 7) % 5) * 0.22;
        const vine = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.75, vh, 0.42)),
          vi % 2 === 0 ? mats.foliageVine : mats.foliageGreen
        );
        vine.position.set(vx, ly + 0.62 - vh * 0.38, deckD * 0.5 + 0.24);
        deckG.add(vine);
      }
    }
  }
  // Vertical deck corner/front columns
  const dpColGeo = trackGeo(new THREE.BoxGeometry(0.52, 10.2, 0.52));
  for (const dx of [-deckW * 0.46, 0, deckW * 0.46]) {
    for (const dz of [-deckD * 0.46, deckD * 0.46]) {
      const c = new THREE.Mesh(dpColGeo, mats.whiteConcrete);
      c.position.set(dx, 5.1, dz);
      deckG.add(c);
    }
  }
  // Top glass rooftop terrace guard rail on parking deck
  const roofRail = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(deckW, 1.05, 0.12)),
    mats.smokedBalconyGlass
  );
  roofRail.position.set(0, 10.75, deckD * 0.5 - 0.1);
  deckG.add(roofRail);
  g.add(deckG);

  registerAo(x, z, w + 4, d + 6);
  registerSolid('fortis_jacaranda_one', x, z, w + 0.2, d + 0.2, h, '#d6ccb8');
  registerSolid('fortis_parking_deck', x + deckOx, z - 0.5, deckW, deckD, 11, '#8fa68b');

  return g;
}

/**
 * KILIMANI CONTEMPORARY APARTMENT — Reference Photo 3 Inspired!
 * Features the signature alternating diagonal geometric white concrete balcony frames,
 * warm vertical timber inner recess walls, smoked-glass balcony balustrades with top rails,
 * warm glowing soffit downlights, and double-height bright warm-lit ground-floor retail/lobby glass storefronts!
 */
export function buildKilimaniDiagonalApartment(opts: {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  floors: number;
  rotY: number;
  entranceId?: InteriorId;
  entranceAccent?: string;
  label?: string;
  mats: ArchMaterials;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  setShadow: (m: THREE.Object3D, cast?: boolean, recv?: boolean) => void;
  registerSolid: (id: string, x: number, z: number, w: number, d: number, h: number, mapColor: string, kind?: 'building' | 'prop') => void;
  registerAo: (x: number, z: number, w: number, d: number) => void;
  registry?: AnimatedEntranceRegistry;
}): THREE.Group {
  const {
    id, x, z, w, d, floors, rotY, entranceId, entranceAccent,
    mats, trackGeo, trackMat, setShadow, registerSolid, registerAo, registry,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, SIDEWALK_HEIGHT, z);
  g.rotation.y = rotY;

  const podiumH = 4.6; // Double-height warm-lit ground-floor retail & lobby!
  const upperFloors = Math.max(3, floors);
  const floorH = 3.15;
  const upperH = upperFloors * floorH;
  const totalH = podiumH + upperH;

  // Paved residential courtyard apron so apartments never sit awkwardly on bare grass
  const apron = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w + 4.4, 0.12, d + 5.2)),
    mats.warmLimestone
  );
  apron.position.set(0, 0.06, 0.8);
  apron.receiveShadow = true;
  g.add(apron);

  // 1. Double-Height Ground-Floor Illuminated Retail/Lobby Storefront (+z front & sides)
  const podCore = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w - 0.3, podiumH, d - 0.3)),
    mats.darkAluminum
  );
  podCore.position.y = podiumH * 0.5;
  setShadow(podCore, true, true);
  g.add(podCore);

  const frontShow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(w - 0.8, podiumH - 0.65)),
    mats.brightShowroom
  );
  frontShow.position.set(0, podiumH * 0.5 - 0.05, d * 0.5 - 0.12);
  g.add(frontShow);

  const backShow = frontShow.clone();
  backShow.rotation.y = Math.PI;
  backShow.position.z = -(d * 0.5 - 0.12);
  g.add(backShow);

  // Black aluminum storefront mullions & bold horizontal fascia beam (Ref Photo 3!)
  const fascia = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w + 0.9, 0.52, d + 0.9)),
    mats.darkAluminum
  );
  fascia.position.y = podiumH + 0.15;
  g.add(fascia);

  const cols = Math.max(3, Math.round(w / 3.8));
  const bayW = w / cols;
  const mulGeo = trackGeo(new THREE.BoxGeometry(0.24, podiumH, 0.36));
  for (let c = 0; c <= cols; c++) {
    const mx = -w * 0.5 + c * bayW;
    const m = new THREE.Mesh(mulGeo, mats.darkAluminum);
    m.position.set(mx, podiumH * 0.5, d * 0.5 - 0.06);
    g.add(m);
  }

  // Animated entrance door on front (+z) if enterable, otherwise crisp framed glass lobby door
  if (entranceId && registry) {
    const fwdX = Math.sin(rotY);
    const fwdZ = Math.cos(rotY);
    const doorW = 3.2;
    const doorAsm = buildAnimatedEntranceAssembly({
      id: entranceId,
      style: 'sliding_glass',
      width: doorW,
      height: 2.95,
      accentColor: entranceAccent ?? '#a78bfa',
      worldX: x + fwdX * (d * 0.5 + 0.2),
      worldZ: z + fwdZ * (d * 0.5 + 0.2),
      mats,
      trackGeo,
      trackMat,
      registry,
    });
    doorAsm.position.set(0, 0.08, d * 0.5 + 0.02);
    g.add(doorAsm);
    // Warm canopy ledge over lobby entry
    const port = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.24, 1.8)), mats.whiteConcrete);
    port.position.set(0, 3.3, d * 0.5 + 0.85);
    g.add(port);
  } else {
    const dFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 2.8, 0.16)), mats.darkAluminum);
    dFrame.position.set(0, 1.4, d * 0.5 - 0.04);
    const dGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.05, 2.55)), mats.clearDoorGlass);
    dGlass.position.set(0, 1.4, d * 0.5 + 0.06);
    g.add(dFrame, dGlass);
  }

  // 2. Warm Vertical Timber Recessed Inner Building Core (visible inside every diagonal balcony bay!)
  const timberCore = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w - 0.8, upperH, d - 0.8)),
    [mats.timberSlats, mats.timberSlats, mats.roofGravel, mats.roofGravel, mats.timberSlats, mats.timberSlats]
  );
  timberCore.position.y = podiumH + upperH * 0.5;
  setShadow(timberCore, true, true);
  g.add(timberCore);

  // Side recessed strip windows so side walls also read crisp & architectural
  const sideWinGeo = trackGeo(new THREE.PlaneGeometry(d * 0.55, upperH - 1.2));
  for (const sx of [-1, 1]) {
    const sw = new THREE.Mesh(sideWinGeo, mats.bronzeGlass);
    sw.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    sw.position.set(sx * (w * 0.5 - 0.37), podiumH + upperH * 0.5, 0);
    g.add(sw);
    // White vertical flank frames
    for (const fz of [-d * 0.34, d * 0.34]) {
      const ff = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, upperH + 0.6, 0.48)), mats.whiteConcrete);
      ff.position.set(sx * (w * 0.5 - 0.2), podiumH + upperH * 0.5, fz);
      g.add(ff);
    }
  }

  // 3. Signature Geometric Alternating Diagonal White Concrete Balcony Cells (Front & Rear!)
  const balcDepth = 1.38;
  const slabThick = 0.24;
  const finThick = 0.24;
  const finGeo = trackGeo(new THREE.BoxGeometry(finThick, floorH + 0.08, balcDepth));
  const slabGeo = trackGeo(new THREE.BoxGeometry(w + 0.28, slabThick, balcDepth + 0.14));
  const glassBalGeo = trackGeo(new THREE.BoxGeometry(bayW - 0.28, 0.96, 0.07));
  const topRailGeo = trackGeo(new THREE.BoxGeometry(bayW - 0.22, 0.06, 0.12));
  const winPaneGeo = trackGeo(new THREE.PlaneGeometry(bayW - 0.62, floorH - 0.65));
  const downLightGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.05, 0.18));

  // Diagonal chamfered concrete wing brace matching Ref Photo 3's zigzag rhythm
  const diagLen = Math.hypot(bayW * 0.92, floorH * 0.34);
  const diagAngle = Math.atan2(floorH * 0.34, bayW * 0.92);
  const diagGeo = trackGeo(new THREE.BoxGeometry(diagLen, 0.22, balcDepth * 0.92));

  for (const side of [1, -1] as const) {
    const faceZ = side * (d * 0.5 - 0.38);
    const midZ = faceZ + side * (balcDepth * 0.5);
    const outerZ = faceZ + side * (balcDepth - 0.08);

    for (let f = 0; f < upperFloors; f++) {
      const fy = podiumH + f * floorH;
      // Horizontal floor balcony slab
      const slab = new THREE.Mesh(slabGeo, mats.whiteConcrete);
      slab.position.set(0, fy + slabThick * 0.5, midZ);
      g.add(slab);

      for (let c = 0; c <= cols; c++) {
        const vx = -w * 0.5 + c * bayW;
        const fin = new THREE.Mesh(finGeo, mats.whiteConcrete);
        fin.position.set(vx, fy + floorH * 0.5, midZ);
        g.add(fin);
      }

      for (let c = 0; c < cols; c++) {
        const bx = -w * 0.5 + (c + 0.5) * bayW;

        // Recessed warm sliding balcony glass door against the timber wall
        const pane = new THREE.Mesh(winPaneGeo, mats.bronzeGlass);
        pane.position.set(bx, fy + floorH * 0.5, faceZ + side * 0.03);
        if (side < 0) pane.rotation.y = Math.PI;
        g.add(pane);

        // Smoked glass balcony balustrade + dark aluminum handrail
        const bal = new THREE.Mesh(glassBalGeo, mats.smokedBalconyGlass);
        bal.position.set(bx, fy + slabThick + 0.48, outerZ);
        const rail = new THREE.Mesh(topRailGeo, mats.darkAluminum);
        rail.position.set(bx, fy + slabThick + 0.98, outerZ);
        g.add(bal, rail);

        // Iconic alternating diagonal white concrete fascia rib (only front for crisp look & mobile draw budget)
        if (side > 0) {
          const dir = (f + c) % 2 === 0 ? 1 : -1;
          const diag = new THREE.Mesh(diagGeo, mats.whiteConcrete);
          diag.position.set(bx, fy + floorH - 0.52, midZ + 0.06);
          diag.rotation.z = dir * diagAngle;
          g.add(diag);

          // Tiny glowing recessed soffit downlight under each balcony ceiling
          const dl = new THREE.Mesh(downLightGeo, mats.warmGlow);
          dl.position.set(bx, fy + floorH - 0.14, outerZ - 0.28);
          g.add(dl);
        }
      }
    }
    // Top roof overhanging balcony slab
    const topSlab = new THREE.Mesh(slabGeo, mats.whiteConcrete);
    topSlab.position.set(0, totalH + slabThick * 0.5, midZ);
    g.add(topSlab);
  }

  // 4. Rooftop Parapet, Shaded Pergola, Iconic East African Water Tanks & Solar Water Heaters
  const roofParapet = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w + 0.5, 0.95, d + 0.5)),
    mats.whiteConcrete
  );
  roofParapet.position.y = totalH + 0.52;
  g.add(roofParapet);

  const stairBulk = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.4, 2.35, 3.6)),
    mats.whiteConcrete
  );
  stairBulk.position.set(-w * 0.25, totalH + 1.45, -d * 0.14);
  g.add(stairBulk);

  // Twin rooftop water storage tanks
  const tankGeo = trackGeo(new THREE.CylinderGeometry(0.82, 0.86, 1.7, 10));
  const t1 = new THREE.Mesh(tankGeo, mats.waterTankBlack);
  t1.position.set(w * 0.28, totalH + 1.45, -d * 0.22);
  const t2 = new THREE.Mesh(tankGeo, mats.waterTankBlue);
  t2.position.set(w * 0.28 - 1.9, totalH + 1.45, -d * 0.22);
  g.add(t1, t2);

  // Solar panel heater array
  const solar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.12, 1.8)), mats.solarMat);
  solar.position.set(w * 0.16, totalH + 1.15, d * 0.18);
  solar.rotation.x = 0.26;
  g.add(solar);

  // Ornamental hedges flanking ground-floor storefront
  for (const hx of [-w * 0.42, w * 0.42]) {
    const pb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.46, 0.72)), mats.whiteConcrete);
    pb.position.set(hx, 0.34, d * 0.5 + 0.95);
    const bush = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 0.52, 0.56)), mats.foliageGreen);
    bush.position.set(hx, 0.78, d * 0.5 + 0.95);
    g.add(pb, bush);
  }

  addDrainagePipes(g, w, d, totalH, mats, trackGeo, [[-1, -1], [1, -1]]);

  const effW = Math.abs(Math.sin(rotY)) > 0.5 ? d : w;
  const effD = Math.abs(Math.sin(rotY)) > 0.5 ? w : d;
  registerAo(x, z, effW + 1.5, effD + 2.4);
  registerSolid(id, x, z, effW + 0.8, effD + 1.8, totalH + 1.0, '#d8cfc0');

  return g;
}

/**
 * WESTGATE GALLERIA SHOPPING MALL (`westgate_mall`) — Multi-Wing Vaulted Atrium Skylight Mall
 */
export function buildWestgateGalleriaMall(opts: {
  x: number;
  z: number;
  mats: ArchMaterials;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  setShadow: (m: THREE.Object3D, cast?: boolean, recv?: boolean) => void;
  registerSolid: (id: string, x: number, z: number, w: number, d: number, h: number, mapColor: string, kind?: 'building' | 'prop') => void;
  registry: AnimatedEntranceRegistry;
}): THREE.Group {
  const { x, z, mats, trackGeo, trackMat, setShadow, registerSolid, registry } = opts;
  const w = 40, d = 24, h = 14.5;
  const g = new THREE.Group();
  g.position.set(x, SIDEWALK_HEIGHT, z);

  // Main stepped travertine & limestone wing masses
  const baseBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mats.warmLimestone);
  baseBody.position.y = h * 0.5;
  setShadow(baseBody, true, true);
  g.add(baseBody);

  // Two protruding glazed corner retail pavilions breaking up the silhouette
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, h + 1.6, d + 1.6)), mats.whiteConcrete);
    wing.position.set(sx * 15.2, (h + 1.6) * 0.5, 0);
    setShadow(wing, true, true);
    g.add(wing);

    const wingGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.2, h - 2.6, d + 1.85)), mats.skyBlueGlass);
    wingGlass.position.set(sx * 15.2, h * 0.5 - 0.3, 0);
    g.add(wingGlass);
  }

  // Central double-height illuminated storefront arcade facing North (-z, toward highway) & South
  for (const sz of [-1, 1]) {
    const arcade = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(19.4, 5.2)), mats.brightShowroom);
    arcade.position.set(0, 2.75, sz * (d * 0.5 + 0.08));
    if (sz < 0) arcade.rotation.y = Math.PI;
    g.add(arcade);

    const upperGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(19.4, 5.8)), mats.bronzeGlass);
    upperGlass.position.set(0, 9.2, sz * (d * 0.5 + 0.08));
    if (sz < 0) upperGlass.rotation.y = Math.PI;
    g.add(upperGlass);

    // Bold limestone vertical colonnade piers
    for (let px = -9.6; px <= 9.6; px += 4.8) {
      const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, h - 0.6, 0.85)), mats.whiteConcrete);
      pier.position.set(px, h * 0.5, sz * (d * 0.5 + 0.18));
      g.add(pier);
    }
  }

  // Horizontal upper cornice belt + glowing warm architectural fascia
  const belt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 2.0, 0.9, d + 2.4)), mats.darkAluminum);
  belt.position.y = 6.0;
  g.add(belt);
  const roofBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 2.4, 1.0, d + 2.8)), mats.whiteConcrete);
  roofBand.position.y = h + 0.3;
  g.add(roofBand);
  const glowLine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.6, 0.24, 0.26)), mats.warmGlow);
  glowLine.position.set(0, 13.0, -(d * 0.5 + 0.32));
  g.add(glowLine);

  // Vaulted barrel-arch glazed atrium skylight spanning the roof!
  const vaultGeo = trackGeo(new THREE.CylinderGeometry(5.6, 5.6, 22, 14, 1, false, 0, Math.PI));
  vaultGeo.rotateZ(Math.PI / 2);
  const vault = new THREE.Mesh(vaultGeo, mats.skyBlueGlass);
  vault.position.set(0, h + 0.5, 0);
  g.add(vault);
  for (let rx = -10; rx <= 10; rx += 4) {
    const rib = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(5.68, 0.14, 6, 16, Math.PI)),
      mats.darkAluminum
    );
    rib.rotation.y = Math.PI / 2;
    rib.position.set(rx, h + 0.5, 0);
    g.add(rib);
  }

  // Grand North Entrance Canopy + Animated Double Sliding Glass Doors (-z face)
  const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.8, 0.55, 4.4)), mats.whiteConcrete);
  canopy.position.set(0, 4.4, -(d * 0.5 + 2.1));
  setShadow(canopy, true, true);
  g.add(canopy);
  for (const sx of [-5.2, 5.2]) {
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 4.3, 8)), mats.brushedSteel);
    post.position.set(sx, 2.15, -(d * 0.5 + 3.8));
    g.add(post);
  }

  const doorAsm = buildAnimatedEntranceAssembly({
    id: 'westgate_mall',
    style: 'sliding_glass',
    width: 5.2,
    height: 3.5,
    accentColor: '#38bdf8',
    worldX: x,
    worldZ: z - d * 0.5 - 0.4,
    mats,
    trackGeo,
    trackMat,
    registry,
  });
  doorAsm.rotation.y = Math.PI;
  doorAsm.position.set(0, 0.02, -(d * 0.5 + 0.12));
  g.add(doorAsm);

  // Entrance plaza planters & palms
  for (const px of [-9.5, 9.5]) {
    const planter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.65, 1.8)), mats.whiteConcrete);
    planter.position.set(px, 0.32, -(d * 0.5 + 3.0));
    const hedge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.7, 0.55, 1.3)), mats.foliageGreen);
    hedge.position.set(px, 0.82, -(d * 0.5 + 3.0));
    g.add(planter, hedge);
    const palm = buildPlazaPalm(5.8, mats, trackGeo, px);
    palm.position.set(px + (px < 0 ? -3.4 : 3.4), 0, -(d * 0.5 + 3.4));
    g.add(palm);
  }

  addDrainagePipes(g, w, d, h, mats, trackGeo, [[-1, 1], [1, 1], [-1, -1], [1, -1]]);

  registerSolid('wg_galleria_mall', x, z, w, d, h + 2, '#0284c7');
  return g;
}

/**
 * SWAHILI COASTAL RESORT & HOTEL (Pwani Coastal Strip — `pwani_hotel` for Lamu Arch Hotel!)
 * Whitewashed coral stone, sculpted arched verandas, upper timber balconies with carved rails,
 * mashrabiya louver screens, clay barrel-tile hipped roof, rooftop terrace pergola, palms!
 */
export function buildSwahiliCoastalResort(opts: {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  entranceId?: InteriorId;
  mats: ArchMaterials;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  setShadow: (m: THREE.Object3D, cast?: boolean, recv?: boolean) => void;
  registerSolid: (id: string, x: number, z: number, w: number, d: number, h: number, mapColor: string, kind?: 'building' | 'prop') => void;
  registry?: AnimatedEntranceRegistry;
}): THREE.Group {
  const { id, x, z, w, d, h, entranceId, mats, trackGeo, trackMat, setShadow, registerSolid, registry } = opts;
  const g = new THREE.Group();
  g.position.set(x, SIDEWALK_HEIGHT, z);

  // Raised coral-stone veranda plinth
  const plinthH = 0.48;
  const plinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w + 2.6, plinthH, d + 4.2)),
    mats.coralPlaster
  );
  plinth.position.set(0, plinthH * 0.5, 1.0);
  setShadow(plinth, true, true);
  g.add(plinth);

  // Main stepped whitewashed coral-stone hotel body
  const body = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w, h, d)),
    mats.coralPlaster
  );
  body.position.y = plinthH + h * 0.5;
  setShadow(body, true, true);
  g.add(body);

  // Recessed warm-lit ground & upper veranda facades facing South (+z, toward beach & coastal drive)
  const archCount = Math.max(3, Math.floor(w / 4.2));
  const bayW = (w - 1.2) / archCount;
  const arcadeDepth = 1.65;

  // Ground-floor glowing lobby band behind Swahili arches
  const lobbyBack = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(w - 1.4, 3.8)),
    mats.brightShowroom
  );
  lobbyBack.position.set(0, plinthH + 2.0, d * 0.5 + 0.04);
  g.add(lobbyBack);

  // Arched whitewashed colonnade pillars & top spandrel arch headers
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.58, 4.1, 0.58));
  for (let i = 0; i <= archCount; i++) {
    const px = -(w - 1.2) * 0.5 + i * bayW;
    const pil = new THREE.Mesh(pillarGeo, mats.coralPlaster);
    pil.position.set(px, plinthH + 2.05, d * 0.5 + arcadeDepth);
    g.add(pil);
  }
  const lowerSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w + 0.6, 0.36, arcadeDepth + 0.45)),
    mats.coralPlaster
  );
  lowerSlab.position.set(0, plinthH + 4.25, d * 0.5 + arcadeDepth * 0.5);
  g.add(lowerSlab);

  // Sculpted Swahili timber arch spandrels & warm hanging veranda lanterns
  for (let i = 0; i < archCount; i++) {
    const bx = -(w - 1.2) * 0.5 + (i + 0.5) * bayW;
    const archCurve = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(bayW * 0.42, 0.14, 6, 12, Math.PI)),
      mats.coralPlaster
    );
    archCurve.position.set(bx, plinthH + 3.05, d * 0.5 + arcadeDepth);
    g.add(archCurve);
    const lantern = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.18, 0)), mats.warmGlow);
    lantern.position.set(bx, plinthH + 3.55, d * 0.5 + arcadeDepth * 0.55);
    g.add(lantern);
  }

  // Upper floor balconies with carved warm teak railings, recessed bronze windows & timber louver screens
  const upperFloors = h >= 10 ? 2 : 1;
  const uFloorH = (h - 4.3) / upperFloors;
  for (let f = 0; f < upperFloors; f++) {
    const fy = plinthH + 4.4 + f * uFloorH;
    const balSlab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.6, 0.28, arcadeDepth + 0.3)),
      mats.coralPlaster
    );
    balSlab.position.set(0, fy + uFloorH, d * 0.5 + arcadeDepth * 0.5);
    g.add(balSlab);

    for (let i = 0; i < archCount; i++) {
      const bx = -(w - 1.2) * 0.5 + (i + 0.5) * bayW;
      const win = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(bayW * 0.64, uFloorH * 0.72)),
        mats.bronzeGlass
      );
      win.position.set(bx, fy + uFloorH * 0.46, d * 0.5 + 0.05);
      g.add(win);

      // Teak vertical louver shutter accent beside each suite window
      const shutter = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(bayW * 0.18, uFloorH * 0.72, 0.09)),
        mats.timberSlats
      );
      shutter.position.set(bx + bayW * 0.36, fy + uFloorH * 0.46, d * 0.5 + 0.08);
      g.add(shutter);

      // Carved timber veranda balustrade
      const railTop = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(bayW - 0.32, 0.09, 0.12)),
        mats.warmTimber
      );
      railTop.position.set(bx, fy + 0.96, d * 0.5 + arcadeDepth - 0.05);
      const railPanel = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(bayW - 0.38, 0.72, 0.06)),
        mats.timberSlats
      );
      railPanel.position.set(bx, fy + 0.52, d * 0.5 + arcadeDepth - 0.05);
      g.add(railTop, railPanel);
    }
  }

  // Side framed coastal windows with teal-turquoise shutters
  for (const sx of [-1, 1]) {
    for (const wz of [-d * 0.26, d * 0.26]) {
      const sw = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.2, 2.2)), mats.bronzeGlass);
      sw.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      sw.position.set(sx * (w * 0.5 + 0.04), plinthH + h * 0.58, wz);
      g.add(sw);
    }
  }

  // Clay barrel-tile hipped overhanging coastal roof + timber rafter beams + rooftop pergola
  const eave = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(w + 2.4, 0.44, d + 4.0)),
    mats.warmTimber
  );
  eave.position.set(0, plinthH + h + 0.25, 0.8);
  g.add(eave);

  const hipRoof = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(Math.max(w, d) * 0.72, 3.4, 4)),
    mats.clayTileRoof
  );
  hipRoof.rotation.y = Math.PI / 4;
  hipRoof.scale.set((w + 1.8) / Math.max(w, d), 1, (d + 3.0) / Math.max(w, d));
  hipRoof.position.set(0, plinthH + h + 2.1, 0.6);
  setShadow(hipRoof, true, true);
  g.add(hipRoof);

  // Subtle exterior water tank tucked behind roof peak
  const tank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 0.8, 1.5, 10)), mats.waterTankBlue);
  tank.position.set(-w * 0.32, plinthH + h + 1.2, -d * 0.34);
  g.add(tank);

  // Wide front veranda stairs + animated entrance door if enterable (`pwani_hotel`)
  for (let s = 0; s < 3; s++) {
    const st = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, plinthH / 3, 0.42)), mats.coralPlaster);
    st.position.set(0, (s + 0.5) * (plinthH / 3), d * 0.5 + 2.95 - s * 0.38);
    g.add(st);
  }
  if (entranceId && registry) {
    const doorAsm = buildAnimatedEntranceAssembly({
      id: entranceId,
      style: 'sliding_glass',
      width: 3.8,
      height: 3.1,
      accentColor: '#14b8a6',
      worldX: x,
      worldZ: z + d * 0.5 + 1.8,
      mats,
      trackGeo,
      trackMat,
      registry,
    });
    doorAsm.position.set(0, plinthH, d * 0.5 + 0.14);
    g.add(doorAsm);
  }

  // Flanking coastal palms
  for (const px of [-w * 0.48 - 1.2, w * 0.48 + 1.2]) {
    const palm = buildPlazaPalm(6.4, mats, trackGeo, px + z);
    palm.position.set(px, 0, d * 0.5 + 3.1);
    g.add(palm);
  }

  addDrainagePipes(g, w, d, plinthH + h, mats, trackGeo, [[-1, -1], [1, -1]]);
  registerSolid(id, x, z, w, d + 1.4, h + 3, '#0f766e');
  return g;
}

/**
 * INDUSTRIAL WAREHOUSE WITH SAWTOOTH CLERESTORY ROOF, STEEL RIBS, HOODED LOADING DOCKS & BOLLARDS
 */
export function buildUpgradedIndustrialWarehouse(opts: {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  accentHex: number;
  mapColor: string;
  mats: ArchMaterials;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  setShadow: (m: THREE.Object3D, cast?: boolean, recv?: boolean) => void;
  registerSolid: (id: string, x: number, z: number, w: number, d: number, h: number, mapColor: string, kind?: 'building' | 'prop') => void;
}): THREE.Group {
  const { id, x, z, w, d, h, accentHex, mapColor, mats, trackGeo, trackMat, setShadow, registerSolid } = opts;
  const wg = new THREE.Group();
  wg.position.set(x, SIDEWALK_HEIGHT, z);

  // Lower concrete dado wall (prevents forklift impact) + upper corrugated steel cladding
  const dadoH = 2.4;
  const dado = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.14, dadoH, d + 0.14)), mats.warmLimestone);
  dado.position.y = dadoH * 0.5;
  wg.add(dado);

  const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mats.corrugatedSteel);
  body.position.y = h * 0.5;
  setShadow(body, true, true);
  wg.add(body);

  // High-visibility brand stripe fascia
  const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.48, metalness: 0.2 }));
  const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.34, 1.05, d + 0.34)), accentMat);
  stripe.position.y = h - 0.85;
  wg.add(stripe);

  // Exterior structural steel I-beam ribs along walls
  const ribGeo = trackGeo(new THREE.BoxGeometry(0.32, h, 0.38));
  const ribCount = Math.max(3, Math.floor(w / 6));
  for (let i = 0; i <= ribCount; i++) {
    const rx = -w * 0.5 + (i / ribCount) * w;
    for (const sz of [-1, 1]) {
      const r = new THREE.Mesh(ribGeo, mats.darkAluminum);
      r.position.set(rx, h * 0.5, sz * (d * 0.5 + 0.12));
      wg.add(r);
    }
  }

  // Sawtooth pitched industrial roof bays + translucent north clerestory skylight bands!
  const bayCount = 3;
  const sawD = d / bayCount;
  const roofH = 2.2;
  const sawShape = new THREE.Shape();
  sawShape.moveTo(0, 0);
  sawShape.lineTo(sawD, 0);
  sawShape.lineTo(sawD, roofH);
  sawShape.closePath();
  const sawGeo = trackGeo(new THREE.ExtrudeGeometry(sawShape, { depth: w + 0.4, bevelEnabled: false }));
  sawGeo.rotateY(Math.PI / 2);
  sawGeo.translate(-(w + 0.4) * 0.5, 0, 0);
  for (let i = 0; i < bayCount; i++) {
    const saw = new THREE.Mesh(sawGeo, mats.corrugatedSteel);
    saw.position.set(0, h, -d * 0.5 + i * sawD + sawD);
    wg.add(saw);
    const sky = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(w - 1.0, roofH * 0.62)),
      mats.skyBlueGlass
    );
    sky.position.set(0, h + roofH * 0.5, -d * 0.5 + i * sawD + 0.04);
    sky.rotation.y = Math.PI;
    wg.add(sky);
  }

  // Galvanized rooftop rotary exhaust turbines
  const turbGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.42, 0.85, 8));
  for (const tx of [-w * 0.28, 0, w * 0.28]) {
    const t = new THREE.Mesh(turbGeo, mats.brushedSteel);
    t.position.set(tx, h + 1.85, -d * 0.18);
    wg.add(t);
  }

  // Recessed hooded roller loading bays + raised loading dock platform + yellow safety bollards!
  const rollerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2e343d, roughness: 0.48, metalness: 0.62 }));
  const doors = Math.max(2, Math.floor(w / 8.5));
  const dock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.86, 0.72, 2.2)), mats.roofGravel);
  dock.position.set(0, 0.36, d * 0.5 + 1.1);
  wg.add(dock);

  for (let i = 0; i < doors; i++) {
    const bx = -w * 0.34 + (doors === 1 ? 0 : (i / (doors - 1)) * w * 0.68);
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 4.3, 0.4)), mats.darkAluminum);
    frame.position.set(bx, 2.4, d * 0.5 + 0.12);
    const roller = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.1, 3.9, 0.16)), rollerMat);
    roller.position.set(bx, 2.35, d * 0.5 + 0.28);
    const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.9, 0.26, 2.0)), mats.darkAluminum);
    hood.position.set(bx, 4.75, d * 0.5 + 1.0);
    hood.rotation.x = 0.14;
    const lamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.16, 0.2)), mats.warmGlow);
    lamp.position.set(bx, 4.95, d * 0.5 + 0.35);
    wg.add(frame, roller, hood, lamp);

    for (const s of [-1, 1]) {
      const bol = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 1.05, 8)), mats.hazardYellow);
      bol.position.set(bx + s * 2.45, 0.52, d * 0.5 + 2.35);
      wg.add(bol);
    }
  }

  // Attached industrial foreman office vestibule with glazed window & door on east side
  const off = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 3.6, 5.2)), mats.warmLimestone);
  off.position.set(w * 0.5 + 1.2, 1.8, d * 0.22);
  const offWin = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 1.4)), mats.skyBlueGlass);
  offWin.rotation.y = Math.PI / 2;
  offWin.position.set(w * 0.5 + 2.63, 2.2, d * 0.22);
  wg.add(off, offWin);

  addDrainagePipes(wg, w, d, h, mats, trackGeo, [[-1, 1], [1, 1], [-1, -1], [1, -1]]);
  registerSolid(id, x, z, w, d, h + 1, mapColor);
  return wg;
}

/**
 * KAREN-RIDGE SUBURBAN EXECUTIVE VILLA — Articulated L-shaped House, Garage, Clay-Tile Roof & Gated Garden!
 */
export function buildUpgradedKarenVilla(opts: {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  mats: ArchMaterials;
  wallMat: THREE.Material;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  setShadow: (m: THREE.Object3D, cast?: boolean, recv?: boolean) => void;
  registerSolid: (id: string, x: number, z: number, w: number, d: number, h: number, mapColor: string, kind?: 'building' | 'prop') => void;
}): THREE.Group {
  const { id, x, z, w, d, mats, wallMat, trackGeo, setShadow, registerSolid } = opts;
  const v = new THREE.Group();
  v.position.set(x, SIDEWALK_HEIGHT, z);

  // Paved driveway & courtyard strip
  const drive = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 5.2, 0.08, d + 6.4)), mats.warmLimestone);
  drive.position.set(0, 0.04, 1.1);
  v.add(drive);

  // Two-storey main house volume with stone base plinth
  const mainH = 6.6;
  const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.72 + 0.3, 0.9, d + 0.3)), mats.roofGravel);
  plinth.position.set(-w * 0.14, 0.45, 0);
  const main = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.72, mainH, d)), wallMat);
  main.position.set(-w * 0.14, mainH * 0.5, 0);
  setShadow(main, true, true);
  v.add(plinth, main);

  // Hipped clay barrel-tile roof + overhanging timber fascia
  const mw = w * 0.72;
  const eave = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(mw + 1.8, 0.32, d + 1.8)), mats.warmTimber);
  eave.position.set(-w * 0.14, mainH + 0.16, 0);
  const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(Math.max(mw, d) * 0.72, 3.4, 4)), mats.clayTileRoof);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set((mw + 1.6) / Math.max(mw, d), 1, (d + 1.6) / Math.max(mw, d));
  roof.position.set(-w * 0.14, mainH + 1.9, 0);
  setShadow(roof, true, true);
  v.add(eave, roof);

  // Stone chimney & rooftop solar heater
  const chim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 2.8, 0.95)), mats.warmLimestone);
  chim.position.set(-w * 0.36, mainH + 2.4, -d * 0.22);
  const solar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.1, 1.3)), mats.solarMat);
  solar.position.set(w * 0.04, mainH + 1.4, d * 0.26);
  solar.rotation.x = 0.42;
  v.add(chim, solar);

  // Attached double garage wing on east flank (+x) with ribbed panelled garage door & pitched roof
  const gw = w * 0.34;
  const gd = d * 0.74;
  const gh = 3.4;
  const gx = w * 0.34;
  const garage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(gw, gh, gd)), wallMat);
  garage.position.set(gx, gh * 0.5, d * 0.1);
  setShadow(garage, true, true);
  const gRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(Math.max(gw, gd) * 0.72, 1.7, 4)), mats.clayTileRoof);
  gRoof.rotation.y = Math.PI / 4;
  gRoof.scale.set((gw + 0.9) / Math.max(gw, gd), 1, (gd + 0.9) / Math.max(gw, gd));
  gRoof.position.set(gx, gh + 0.9, d * 0.1);
  const gDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(gw * 0.78, 2.35, 0.14)), mats.timberSlats);
  gDoor.position.set(gx, 1.18, d * 0.1 + gd * 0.5 + 0.04);
  v.add(garage, gRoof, gDoor);

  // Framed French windows with mullions & warm dark shutters (ground + upper floor!)
  for (const fy of [1.85, 4.75]) {
    for (const wx of [-w * 0.36, -w * 0.02]) {
      const fr = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 1.65, 0.16)), mats.darkAluminum);
      fr.position.set(wx, fy, d * 0.5 + 0.04);
      const gl = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.92, 1.42)), mats.bronzeGlass);
      gl.position.set(wx, fy, d * 0.5 + 0.13);
      v.add(fr, gl);
    }
  }

  // Upper floor balcony over columned covered timber veranda
  const porchW = mw * 0.76;
  const porchSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(porchW, 0.28, 2.6)), mats.whiteConcrete);
  porchSlab.position.set(-w * 0.14, 3.25, d * 0.5 + 1.2);
  v.add(porchSlab);
  const balRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(porchW - 0.1, 0.85, 0.08)), mats.smokedBalconyGlass);
  balRail.position.set(-w * 0.14, 3.82, d * 0.5 + 2.42);
  v.add(balRail);
  for (const cx of [-porchW * 0.44, 0, porchW * 0.44]) {
    const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 3.15, 0.32)), mats.whiteConcrete);
    col.position.set(-w * 0.14 + cx, 1.6, d * 0.5 + 2.25);
    v.add(col);
  }
  // Carved timber front door + warm porch lamp
  const fDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 2.4, 0.18)), mats.warmTimber);
  fDoor.position.set(-w * 0.18, 1.2, d * 0.5 + 0.06);
  const pLamp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 6, 6)), mats.warmGlow);
  pLamp.position.set(-w * 0.18 + 1.05, 2.25, d * 0.5 + 0.22);
  v.add(fDoor, pLamp);

  // Low perimeter stone compound wall + hedges + open wrought-iron driveway gate pillars
  const cw = w + 5.2;
  const cd = d + 6.4;
  const wallH = 1.25;
  const backW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cw, wallH, 0.32)), mats.warmLimestone);
  backW.position.set(0, wallH * 0.5, -cd * 0.5 + 1.1);
  const sideWL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, wallH, cd)), mats.warmLimestone);
  sideWL.position.set(-cw * 0.5, wallH * 0.5, 1.1);
  const sideWR = sideWL.clone();
  sideWR.position.x = cw * 0.5;
  // Front wall with wide driveway opening
  const fWL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cw * 0.34, wallH, 0.32)), mats.warmLimestone);
  fWL.position.set(-cw * 0.33, wallH * 0.5, cd * 0.5 + 1.1);
  const fWR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cw * 0.22, wallH, 0.32)), mats.warmLimestone);
  fWR.position.set(cw * 0.39, wallH * 0.5, cd * 0.5 + 1.1);
  const hL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cw * 0.31, 0.65, 0.55)), mats.foliageGreen);
  hL.position.set(-cw * 0.33, wallH + 0.25, cd * 0.5 + 0.7);
  v.add(backW, sideWL, sideWR, fWL, fWR, hL);

  for (const gxP of [-cw * 0.15, cw * 0.27]) {
    const pil = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 1.85, 0.55)), mats.whiteConcrete);
    pil.position.set(gxP, 0.92, cd * 0.5 + 1.1);
    const cap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 6, 6)), mats.warmGlow);
    cap.position.set(gxP, 1.98, cd * 0.5 + 1.1);
    v.add(pil, cap);
  }

  addDrainagePipes(v, mw, d, mainH, mats, trackGeo, [[-1, 1], [-1, -1]]);
  registerSolid(id, x, z, w + 0.8, d + 1.2, mainH + 2, '#d6c8ad');
  return v;
}
