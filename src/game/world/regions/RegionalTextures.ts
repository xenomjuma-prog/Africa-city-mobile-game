import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalize(
  canvas: HTMLCanvasElement,
  aniso = 2,
  repX = 1,
  repY = 1
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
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

/** Deterministic PRNG for procedural speckle/grain */
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createGroundNoiseTexture(
  baseHex: string,
  altHex: string,
  speckHex: string,
  repX: number,
  repY: number,
  aniso = 2,
  seed = 101
): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  const rng = makeRng(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const r = 3 + rng() * 14;
    ctx.fillStyle = i % 3 === 0 ? speckHex : altHex;
    ctx.globalAlpha = 0.14 + rng() * 0.16;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return finalize(c, aniso, repX, repY);
}

export function createRoadTexture(
  baseHex: string,
  shoulderHex: string,
  dashHex: string | null,
  repY = 12,
  aniso = 2
): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128, 256);
  const rng = makeRng(202);
  ctx.fillStyle = shoulderHex;
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(10, 0, 108, 256);

  for (let i = 0; i < 380; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(10 + rng() * 108, rng() * 256, 2, 4);
  }
  if (dashHex) {
    ctx.fillStyle = dashHex;
    for (let y = 16; y < 256; y += 64) {
      ctx.fillRect(61, y, 6, 32);
    }
  }
  return finalize(c, aniso, 1, repY);
}

export function createWaterRippleTexture(
  deepHex: string,
  midHex: string,
  causticHex: string,
  repX = 8,
  repY = 8,
  aniso = 2
): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  const rng = makeRng(303);
  ctx.fillStyle = deepHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 110; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const w = 18 + rng() * 44;
    const h = 3 + rng() * 6;
    ctx.fillStyle = i % 4 === 0 ? causticHex : midHex;
    ctx.globalAlpha = i % 4 === 0 ? 0.28 : 0.22;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h * 0.5, rng() * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return finalize(c, aniso, repX, repY);
}

export function createBrickOrStoneTexture(
  baseHex: string,
  altHex: string,
  mortarHex: string,
  rows = 6,
  cols = 4,
  repX = 2,
  repY = 2,
  aniso = 2
): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 256, 256);
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? baseHex : altHex;
      ctx.fillRect(col * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(col * cw + off + 2, r * rh + 2, cw - 4, rh * 0.35);
    }
  }
  return finalize(c, aniso, repX, repY);
}

export function createWoodPlankTexture(
  baseHex = '#7c5332',
  darkHex = '#4f321b',
  repX = 2,
  repY = 2,
  aniso = 2
): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 64;
    for (let p = -1; p < 3; p++) {
      ctx.fillStyle = baseHex;
      ctx.fillRect(p * 128 + off + 2, r * rh + 2, 124, rh - 4);
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(p * 128 + off + 2, r * rh + rh * 0.55, 124, 2);
    }
  }
  return finalize(c, aniso, repX, repY);
}

export function createTiledInteriorTexture(
  c1: string,
  c2: string,
  grout: string,
  grid = 4,
  repX = 3,
  repY = 3,
  aniso = 2
): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, 256, 256);
  const step = 256 / grid;
  for (let r = 0; r < grid; r++) {
    for (let col = 0; col < grid; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? c1 : c2;
      ctx.fillRect(col * step + 2, r * step + 2, step - 4, step - 4);
    }
  }
  return finalize(c, aniso, repX, repY);
}

export function createRockArtTexture(aniso = 2): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(512, 256);
  ctx.fillStyle = '#6f4c30';
  ctx.fillRect(0, 0, 512, 256);
  // Subtle sandstone banding
  for (let y = 0; y < 256; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,210,160,0.06)';
    ctx.fillRect(0, y, 512, 4);
  }
  // Ochre, chalk, and charcoal Third Family & Echo Stone motifs
  ctx.strokeStyle = '#f3d9b1';
  ctx.lineWidth = 4;
  // Concentric Echo resonance rings
  for (const r of [24, 42, 60]) {
    ctx.beginPath();
    ctx.arc(256, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Three stylized family diamonds (one faded/erased)
  const drawDiamond = (cx: number, cy: number, col: string, dashed = false) => {
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 6;
    if (dashed) ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(cx, cy - 36);
    ctx.lineTo(cx + 28, cy);
    ctx.lineTo(cx, cy + 36);
    ctx.lineTo(cx - 28, cy);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  };
  drawDiamond(112, 128, '#e85d04');
  drawDiamond(256, 128, '#7dd3fc', true);
  drawDiamond(400, 128, '#f3b444');
  // Subtle ridge silhouette along bottom
  ctx.fillStyle = '#4a2f1c';
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(80, 196);
  ctx.lineTo(180, 224);
  ctx.lineTo(256, 168);
  ctx.lineTo(348, 220);
  ctx.lineTo(440, 194);
  ctx.lineTo(512, 256);
  ctx.closePath();
  ctx.fill();
  return finalize(c, aniso, 1, 1);
}

export function createBoardOrSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  borderHex: string,
  titleHex = '#f8fafc',
  subHex = '#cbd5e1',
  w = 512,
  h = 200,
  aniso = 2
): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(w, h);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.fillStyle = titleHex;
  ctx.font = `700 ${Math.round(h * 0.28)}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w * 0.5, subtitle ? h * 0.42 : h * 0.52);
  if (subtitle) {
    ctx.fillStyle = subHex;
    ctx.font = `600 ${Math.round(h * 0.14)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(subtitle, w * 0.5, h * 0.72);
  }
  return finalize(c, aniso, 1, 1);
}

export function createVistaTexture(
  theme: 'lake_nakuru' | 'alpine_snow' | 'night_city' | 'rift_sunset' | 'baobab_canopy' | 'drowned_sea' | 'coastal_port' | 'ash_dusk',
  aniso = 2
): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(512, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  if (theme === 'lake_nakuru') {
    g.addColorStop(0, '#74b9e6');
    g.addColorStop(0.55, '#c7e3f0');
    g.addColorStop(0.65, '#3b92a6');
    g.addColorStop(1, '#266d7e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#ff85b3';
    for (let i = 0; i < 40; i++) ctx.fillRect(30 + i * 11, 168 + (i % 3) * 4, 6, 4);
  } else if (theme === 'alpine_snow') {
    g.addColorStop(0, '#5a8bbd');
    g.addColorStop(0.55, '#c9dfef');
    g.addColorStop(1, '#e8f1f8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 210);
    ctx.lineTo(140, 105);
    ctx.lineTo(256, 175);
    ctx.lineTo(380, 92);
    ctx.lineTo(512, 198);
    ctx.lineTo(512, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();
  } else if (theme === 'night_city') {
    g.addColorStop(0, '#09101f');
    g.addColorStop(1, '#1d2d4a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 16; i++) {
      const bw = 20 + (i % 3) * 14;
      const bh = 60 + ((i * 37) % 130);
      const bx = i * 32;
      ctx.fillStyle = '#111b2f';
      ctx.fillRect(bx, 256 - bh, bw, bh);
      ctx.fillStyle = i % 2 === 0 ? '#60a5fa' : '#f3b444';
      for (let wy = 256 - bh + 8; wy < 250; wy += 12) {
        ctx.fillRect(bx + 4, wy, bw - 8, 3);
      }
    }
  } else if (theme === 'rift_sunset') {
    g.addColorStop(0, '#b5542c');
    g.addColorStop(0.5, '#f4a261');
    g.addColorStop(1, '#5a321e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
  } else if (theme === 'drowned_sea') {
    g.addColorStop(0, '#083344');
    g.addColorStop(0.6, '#0e7490');
    g.addColorStop(1, '#14b8a6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
  } else if (theme === 'coastal_port') {
    g.addColorStop(0, '#4ca3d9');
    g.addColorStop(0.6, '#b7e0f2');
    g.addColorStop(0.62, '#0b7285');
    g.addColorStop(1, '#084c5c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
  } else if (theme === 'ash_dusk') {
    g.addColorStop(0, '#271e1c');
    g.addColorStop(0.6, '#523b35');
    g.addColorStop(1, '#1d1817');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
  } else {
    g.addColorStop(0, '#6a4c32');
    g.addColorStop(0.5, '#9d7438');
    g.addColorStop(1, '#4a351e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
  }
  return finalize(c, aniso, 1, 1);
}
