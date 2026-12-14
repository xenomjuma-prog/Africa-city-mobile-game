import * as THREE from 'three';
import { setRegisteredAnisotropy } from './AnisoRegistry';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

// Fast deterministic hash for rich procedural surface variation without Math.random() flicker
function hash2(x: number, y: number, seed = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface TextureLibrary {
  asphalt: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  plazaTile: THREE.CanvasTexture;
  plazaBump: THREE.CanvasTexture;
  glassTowerBlue: THREE.CanvasTexture;
  glassTowerGold: THREE.CanvasTexture;
  glassTowerTeal: THREE.CanvasTexture;
  glassTowerRoughness: THREE.CanvasTexture;
  glassTowerBump: THREE.CanvasTexture;
  glassTowerEmissive: THREE.CanvasTexture;
  glassTowerEmissiveCool: THREE.CanvasTexture;
  glassTowerEmissiveSparse: THREE.CanvasTexture;
  apartmentCream: THREE.CanvasTexture;
  apartmentOchre: THREE.CanvasTexture;
  apartmentBump: THREE.CanvasTexture;
  apartmentEmissive: THREE.CanvasTexture;
  apartmentEmissiveSparse: THREE.CanvasTexture;
  brickWall: THREE.CanvasTexture;
  concreteWall: THREE.CanvasTexture;
  coralStone: THREE.CanvasTexture;
  shopfrontBay: THREE.CanvasTexture;
  shopfrontEmissive: THREE.CanvasTexture;
  corrugatedRoof: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  sandRipple: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  dukaAwningRed: THREE.CanvasTexture;
  dukaAwningGreen: THREE.CanvasTexture;
  dukaAwningBlue: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  buildingAo: THREE.CanvasTexture;
  lampGlowPool: THREE.CanvasTexture;
  setAnisotropy: (anisotropy: number) => void;
  dispose: () => void;
}

// Lazily-shared lightweight linear micro-bump for character fabrics & skin
let sharedFabricBump: THREE.CanvasTexture | null = null;
export function getSharedFabricBumpTexture(): THREE.CanvasTexture {
  if (sharedFabricBump) return sharedFabricBump;
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const weave = ((x + y) >> 1) % 2 === 0 ? 142 : 114;
      const jitter = Math.floor((hash2(x, y, 9) - 0.5) * 14);
      const v = Math.max(85, Math.min(170, weave + jitter));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  sharedFabricBump = tex;
  return tex;
}

// Lazily-shared subtle micro-pore skin bump (avoids woven-cloth pattern on faces/arms)
let sharedSkinBump: THREE.CanvasTexture | null = null;
export function getSharedSkinBumpTexture(): THREE.CanvasTexture {
  if (sharedSkinBump) return sharedSkinBump;
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 4200; i++) {
    const x = (i * 53 + (i >> 4) * 19) % 128;
    const y = (i * 97 + (i >> 3) * 11) % 128;
    const n = hash2(x, y, 27);
    const v = Math.floor(114 + n * 28);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, n > 0.7 ? 2 : 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  sharedSkinBump = tex;
  return tex;
}

// Lazily-shared directional rubber tire-tread bump texture for vehicles
let sharedTireTread: THREE.CanvasTexture | null = null;
export function getSharedTireTreadTexture(): THREE.CanvasTexture {
  if (sharedTireTread) return sharedTireTread;
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#a8a8a8';
  ctx.fillRect(0, 0, 128, 128);
  // Circumferential drainage grooves
  ctx.fillStyle = '#2d2d2d';
  for (const gx of [34, 62, 90]) {
    ctx.fillRect(gx, 0, 5, 128);
  }
  // Angled shoulder tread sipes
  ctx.strokeStyle = '#363636';
  ctx.lineWidth = 4;
  for (let y = -16; y < 144; y += 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(36, y + 9);
    ctx.moveTo(128, y);
    ctx.lineTo(92, y + 9);
    ctx.moveTo(39, y + 5);
    ctx.lineTo(62, y + 11);
    ctx.moveTo(89, y + 5);
    ctx.lineTo(67, y + 11);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.needsUpdate = true;
  sharedTireTread = tex;
  return tex;
}

// Lazily-shared soft organic alpha mask for glossy road rainwater puddles
let sharedPuddleMask: THREE.CanvasTexture | null = null;
export function getSharedPuddleMaskTexture(): THREE.CanvasTexture {
  if (sharedPuddleMask) return sharedPuddleMask;
  const [c, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 128, 128);
  // Composite overlapping organic lobes so puddles never look like perfect circles
  const lobes: Array<[number, number, number]> = [
    [64, 64, 42],
    [46, 58, 30],
    [83, 66, 28],
    [60, 48, 25],
    [71, 80, 24],
    [39, 72, 20],
  ];
  for (const [lx, ly, lr] of lobes) {
    const g = ctx.createRadialGradient(lx, ly, lr * 0.18, lx, ly, lr);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.62, 'rgba(215,215,215,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  sharedPuddleMask = tex;
  return tex;
}

export function createPlateTexture(
  code: string,
  bgColor = '#f8fafc',
  textColor = '#0f172a'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 250, 58);
  // Subtle flag-inspired accent strip on left
  ctx.fillStyle = '#15803d';
  ctx.fillRect(6, 6, 14, 17);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(6, 23, 14, 18);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(6, 41, 14, 17);
  ctx.fillStyle = textColor;
  ctx.font = '800 34px "JetBrains Mono", "Arial Narrow", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, 138, 34, 214);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSignTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  textColor: string,
  accentColor: string,
  anisotropy: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  const grad = ctx.createLinearGradient(0, 0, 0, 160);
  grad.addColorStop(0, bgColor);
  grad.addColorStop(1, '#0b0f14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);

  // Subtle painted surface overlay & warm sheen
  ctx.fillStyle = bgColor;
  ctx.globalAlpha = 0.78;
  ctx.fillRect(0, 0, 512, 160);
  ctx.globalAlpha = 1;

  // Clean horizontal accent bands + inner pinstripe
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 512, 14);
  ctx.fillRect(0, 146, 512, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(10, 18, 492, 2);
  ctx.fillRect(10, 140, 492, 2);

  // Geometric border motifs inspired by East African crafts
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let x = 16; x < 496; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x + 12, 24);
    ctx.lineTo(x + 24, 14);
    ctx.fill();
  }

  // Subtle drop shadow behind display lettering for sunlight readability
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 50px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillText(title.toUpperCase(), 258, subtitle ? 71 : 85, 468);
  ctx.fillStyle = textColor;
  ctx.fillText(title.toUpperCase(), 256, subtitle ? 68 : 82, 468);

  if (subtitle) {
    ctx.fillStyle = accentColor;
    ctx.font = '600 23px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(subtitle, 256, 118, 458);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createKitengeTexture(
  baseColor: string,
  accentColor: string,
  pattern: 'solid' | 'kitenge' | 'stripe' | 'hoodie' | 'blazer' | 'buttondown'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle fabric micro-weave foundation across all garments
  ctx.fillStyle = 'rgba(255,255,255,0.032)';
  for (let y = 0; y < 512; y += 6) ctx.fillRect(0, y, 512, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.03)';
  for (let x = 0; x < 512; x += 8) ctx.fillRect(x, 0, 2, 512);

  if (pattern === 'kitenge') {
    // Rich East African Ankara/Kitenge diamond & sunburst wax-print
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        const alt = ((x >> 6) + (y >> 6)) % 2 === 0;
        // Outer chevron ring
        ctx.strokeStyle = alt ? '#f4d35e' : accentColor;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x + 32, y + 4);
        ctx.lineTo(x + 60, y + 32);
        ctx.lineTo(x + 32, y + 60);
        ctx.lineTo(x + 4, y + 32);
        ctx.closePath();
        ctx.stroke();

        // Inner diamond fill
        ctx.fillStyle = alt ? accentColor : '#f4d35e';
        ctx.beginPath();
        ctx.moveTo(x + 32, y + 12);
        ctx.lineTo(x + 52, y + 32);
        ctx.lineTo(x + 32, y + 52);
        ctx.lineTo(x + 12, y + 32);
        ctx.closePath();
        ctx.fill();

        // Wax-print center medallion + micro-dots
        ctx.fillStyle = '#141a22';
        ctx.beginPath();
        ctx.arc(x + 32, y + 32, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#faf6ee';
        ctx.beginPath();
        ctx.arc(x + 32, y + 32, 3.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(x + 2, y + 2, 4, 4);
      }
    }
    // Subtle vertical shoulder trim bands
    ctx.fillStyle = 'rgba(20,26,34,0.22)';
    ctx.fillRect(0, 240, 512, 10);
    ctx.fillStyle = '#f4d35e';
    ctx.fillRect(0, 244, 512, 3);
  } else if (pattern === 'stripe') {
    for (let y = 0; y < 512; y += 52) {
      ctx.fillStyle = accentColor;
      ctx.fillRect(0, y, 512, 14);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, y + 14, 512, 4);
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.fillRect(0, y - 2, 512, 2);
    }
  } else if (pattern === 'hoodie') {
    // Soft fleece texture + athletic chest stripe + drawstrings + kangaroo pocket shading
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let i = 0; i < 650; i++) {
      ctx.fillRect((i * 89) % 512, (i * 157) % 512, 4, 3);
    }
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 178, 512, 54);
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.fillRect(0, 172, 512, 6);
    ctx.fillRect(0, 232, 512, 8);
    // Center subtle zipper/seam + drawstrings
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(254, 0, 4, 512);
    ctx.fillStyle = '#f1efe9';
    ctx.fillRect(228, 12, 6, 118);
    ctx.fillRect(278, 12, 6, 118);
    // Kangaroo pocket outline
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(142, 355, 228, 112);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 3;
    ctx.strokeRect(144, 357, 224, 108);
    // Ribbed bottom hem
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, 482, 512, 30);
  } else if (pattern === 'blazer') {
    // Tailored suiting pinstripe + crisp inner shirt V-neck + tie + pocket square + buttons
    ctx.fillStyle = 'rgba(255,255,255,0.065)';
    for (let x = 0; x < 512; x += 14) ctx.fillRect(x, 0, 2, 512);
    // White inner dress shirt wedge
    ctx.fillStyle = '#f4f1ea';
    ctx.beginPath();
    ctx.moveTo(204, 0);
    ctx.lineTo(308, 0);
    ctx.lineTo(256, 224);
    ctx.closePath();
    ctx.fill();
    // Accent tie / scarf
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(244, 0);
    ctx.lineTo(268, 0);
    ctx.lineTo(272, 175);
    ctx.lineTo(256, 212);
    ctx.lineTo(240, 175);
    ctx.closePath();
    ctx.fill();
    // Tailored lapel shading
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.moveTo(204, 0);
    ctx.lineTo(176, 86);
    ctx.lineTo(248, 232);
    ctx.lineTo(256, 224);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(308, 0);
    ctx.lineTo(336, 86);
    ctx.lineTo(264, 232);
    ctx.lineTo(256, 224);
    ctx.closePath();
    ctx.fill();
    // Pocket square & buttons
    ctx.fillStyle = accentColor;
    ctx.fillRect(326, 178, 42, 11);
    ctx.fillStyle = '#11161c';
    ctx.beginPath();
    ctx.arc(256, 276, 8, 0, Math.PI * 2);
    ctx.arc(256, 354, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (pattern === 'buttondown') {
    // Crisp matte cotton poplin weave with subtle vertical shirt creases
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let x = 0; x < 512; x += 4) ctx.fillRect(x, 0, 1, 512);
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    for (let y = 0; y < 512; y += 4) ctx.fillRect(0, y, 512, 1);

    // Subtle soft vertical drape shading for realism
    const foldPositions = [180, 212, 302, 342, 48, 464];
    for (const fx of foldPositions) {
      const fg = ctx.createLinearGradient(fx - 18, 0, fx + 18, 0);
      fg.addColorStop(0, 'rgba(0,0,0,0)');
      fg.addColorStop(0.5, 'rgba(0,0,0,0.12)');
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(fx - 18, 40, 36, 440);
    }

    // Back horizontal shoulder yoke double-seam (wraps across rear edges of UV map)
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 88);
    ctx.lineTo(132, 88);
    ctx.moveTo(380, 88);
    ctx.lineTo(512, 88);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 83, 132, 4);
    ctx.fillRect(380, 83, 132, 4);

    // Central front button placket + topstitching
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(241, 46, 30, 466);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(243, 46, 26, 466);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(244, 48, 24, 460);
    ctx.setLineDash([]);

    // 5 crisp smoked-pearl shirt buttons down the front placket
    const btnYs = [96, 178, 262, 346, 430];
    for (const by of btnYs) {
      // Soft drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(257, by + 2, 7.5, 0, Math.PI * 2);
      ctx.fill();
      // Button body + subtle glossy rim highlight
      ctx.fillStyle = '#383d46';
      ctx.beginPath();
      ctx.arc(256, by, 7.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,226,236,0.52)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(256, by, 5.2, 0, Math.PI * 2);
      ctx.stroke();
      // Center thread cross
      ctx.fillStyle = '#15181d';
      ctx.fillRect(254, by - 2, 4, 4);
    }

    // Left chest patch pocket with chamfered bottom corners & top double-stitch hem
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.moveTo(312, 152);
    ctx.lineTo(378, 152);
    ctx.lineTo(378, 214);
    ctx.lineTo(364, 228);
    ctx.lineTo(326, 228);
    ctx.lineTo(312, 214);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(313, 153, 64, 14);

    // Subtle bottom shirt hem shadow & stitch
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, 492, 512, 20);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(0, 492);
    ctx.lineTo(512, 492);
    ctx.stroke();
  } else {
    // Clean cotton tee with subtle chest pocket & shoulder/hem stitch + accent collar line
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, 488, 512, 24);
    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, 0, 512, 16);
    ctx.globalAlpha = 1;
    // Left chest pocket
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(318, 164, 62, 68);
    ctx.fillStyle = accentColor;
    ctx.fillRect(318, 164, 62, 9);
  }

  // Subtle ambient vertical fold drapes & double-needle hem stitching for garment realism
  for (const fx of [118, 198, 314, 396]) {
    const fg = ctx.createLinearGradient(fx - 26, 0, fx + 26, 0);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.5, 'rgba(0,0,0,0.065)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 26, 180, 52, 332);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(0, 488);
  ctx.lineTo(512, 488);
  ctx.moveTo(0, 495);
  ctx.lineTo(512, 495);
  ctx.stroke();
  ctx.setLineDash([]);

  const shade = ctx.createLinearGradient(0, 0, 0, 512);
  shade.addColorStop(0, 'rgba(255,255,255,0.065)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createTextureLibrary(maxAnisotropy: number): TextureLibrary {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));
  const created: THREE.Texture[] = [];
  const anisoTracked: THREE.Texture[] = [];
  const track = <T extends THREE.CanvasTexture>(t: T, trackAniso = true): T => {
    created.push(t);
    if (trackAniso) anisoTracked.push(t);
    return t;
  };

  // =========================================================
  // 1. ASPHALT (512px Albedo + Bump + Puddle Roughness for rain!)
  // =========================================================
  const [ac, actx] = makeCanvas(512, 512);
  const [abc, abctx] = makeCanvas(256, 256);
  const [arc, arctx] = makeCanvas(256, 256);

  actx.fillStyle = '#2b2f36';
  actx.fillRect(0, 0, 512, 512);
  // Subtle wheel-track wear lanes
  const wearGrad = actx.createLinearGradient(0, 0, 512, 0);
  wearGrad.addColorStop(0, 'rgba(18,20,24,0.22)');
  wearGrad.addColorStop(0.22, 'rgba(62,67,75,0.16)');
  wearGrad.addColorStop(0.5, 'rgba(20,22,26,0.18)');
  wearGrad.addColorStop(0.78, 'rgba(62,67,75,0.16)');
  wearGrad.addColorStop(1, 'rgba(18,20,24,0.22)');
  actx.fillStyle = wearGrad;
  actx.fillRect(0, 0, 512, 512);

  // Subtle bitumen repair patches & faint center-lane oil drip sheen
  actx.fillStyle = 'rgba(21,23,28,0.38)';
  actx.fillRect(42, 118, 96, 62);
  actx.fillRect(310, 340, 128, 74);
  actx.strokeStyle = 'rgba(12,14,17,0.55)';
  actx.lineWidth = 2.2;
  actx.strokeRect(42, 118, 96, 62);
  actx.strokeRect(310, 340, 128, 74);

  const oilGrad = actx.createLinearGradient(0, 0, 512, 0);
  oilGrad.addColorStop(0, 'rgba(0,0,0,0)');
  oilGrad.addColorStop(0.26, 'rgba(10,12,15,0.18)');
  oilGrad.addColorStop(0.32, 'rgba(0,0,0,0)');
  oilGrad.addColorStop(0.68, 'rgba(0,0,0,0)');
  oilGrad.addColorStop(0.74, 'rgba(10,12,15,0.18)');
  oilGrad.addColorStop(1, 'rgba(0,0,0,0)');
  actx.fillStyle = oilGrad;
  actx.fillRect(0, 0, 512, 512);

  // Rich mineral aggregate speckle (dark basalt + warm equatorial quartz flecks)
  for (let i = 0; i < 12500; i++) {
    const x = (i * 137 + Math.floor(i / 17) * 29) % 512;
    const y = (i * 251 + Math.floor(i / 7) * 19) % 512;
    const n = hash2(x, y, 1);
    const v = Math.floor(30 + n * 44);
    const warm = n > 0.84 ? 7 : 0;
    actx.fillStyle = `rgb(${v + warm},${v + 2 + warm},${v + 5})`;
    actx.fillRect(x, y, n > 0.72 ? 2 : 1, n > 0.65 ? 2 : 1);
  }
  // Branching tar-sealed bitumen cracks (albedo)
  actx.strokeStyle = 'rgba(11,13,16,0.68)';
  actx.lineWidth = 2.0;
  actx.beginPath();
  actx.moveTo(64, 0);
  actx.lineTo(78, 88);
  actx.lineTo(69, 174);
  actx.lineTo(94, 248);
  actx.moveTo(78, 88);
  actx.lineTo(116, 126);
  actx.moveTo(356, 220);
  actx.lineTo(382, 310);
  actx.lineTo(364, 415);
  actx.lineTo(392, 496);
  actx.moveTo(382, 310);
  actx.lineTo(426, 336);
  actx.moveTo(212, 388);
  actx.lineTo(248, 428);
  actx.lineTo(234, 512);
  actx.stroke();

  // Bump map (high-frequency stone grit + recessed tar crack channels)
  abctx.fillStyle = '#808080';
  abctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8200; i++) {
    const x = (i * 73) % 256;
    const y = (i * 139 + (i >> 3) * 13) % 256;
    const v = 86 + Math.floor(hash2(x, y, 2) * 90);
    abctx.fillStyle = `rgb(${v},${v},${v})`;
    abctx.fillRect(x, y, 2, 2);
  }
  abctx.strokeStyle = '#383838';
  abctx.lineWidth = 1.6;
  abctx.beginPath();
  abctx.moveTo(32, 0);
  abctx.lineTo(39, 44);
  abctx.lineTo(34, 87);
  abctx.lineTo(47, 124);
  abctx.moveTo(178, 110);
  abctx.lineTo(191, 155);
  abctx.lineTo(182, 207);
  abctx.lineTo(196, 248);
  abctx.stroke();

  // Roughness map (lower values = realistic wheel-track polish & tar cracks without tiling polka-dots)
  arctx.fillStyle = '#e0e0e0'; // ~0.88 dry mineral aggregate matte
  arctx.fillRect(0, 0, 256, 256);
  // Continuous anisotropic tire-wear lane sheen
  const laneShine = arctx.createLinearGradient(0, 0, 256, 0);
  laneShine.addColorStop(0.0, 'rgba(224,224,224,0)');
  laneShine.addColorStop(0.22, 'rgba(155,155,155,0.42)');
  laneShine.addColorStop(0.35, 'rgba(210,210,210,0.12)');
  laneShine.addColorStop(0.65, 'rgba(210,210,210,0.12)');
  laneShine.addColorStop(0.78, 'rgba(155,155,155,0.42)');
  laneShine.addColorStop(1.0, 'rgba(224,224,224,0)');
  arctx.fillStyle = laneShine;
  arctx.fillRect(0, 0, 256, 256);
  // Subtle organic moisture/repair variance (non-circular, subtle contrast so dry roads look clean)
  for (let i = 0; i < 18; i++) {
    const px = hash2(i, 3, 21) * 256;
    const py = hash2(i, 7, 21) * 256;
    const rx = 18 + hash2(i, 11, 21) * 34;
    const ry = 28 + hash2(i, 13, 21) * 52;
    arctx.save();
    arctx.translate(px, py);
    arctx.scale(1, ry / rx);
    const pg = arctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    pg.addColorStop(0, 'rgba(156,156,156,0.22)');
    pg.addColorStop(1, 'rgba(224,224,224,0)');
    arctx.fillStyle = pg;
    arctx.beginPath();
    arctx.arc(0, 0, rx, 0, Math.PI * 2);
    arctx.fill();
    arctx.restore();
  }
  // Glossy sealed tar seams catch low golden-hour sun realistically
  arctx.strokeStyle = 'rgb(104,104,104)';
  arctx.lineWidth = 2;
  arctx.beginPath();
  arctx.moveTo(32, 0);
  arctx.lineTo(39, 44);
  arctx.lineTo(34, 87);
  arctx.lineTo(47, 124);
  arctx.moveTo(178, 110);
  arctx.lineTo(191, 155);
  arctx.lineTo(182, 207);
  arctx.stroke();
  for (let i = 0; i < 2400; i++) {
    const x = hash2(i, 4, 29) * 256;
    const y = hash2(i, 9, 29) * 256;
    const v = 178 + (i % 55);
    arctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
    arctx.fillRect(x, y, 2, 2);
  }

  const asphalt = track(finalizeTexture(ac, aniso, 2, 16));
  const asphaltBump = track(finalizeTexture(abc, aniso, 2, 16, false));
  const asphaltRoughness = track(finalizeTexture(arc, aniso, 2, 16, false));

  // =========================================================
  // 2. SIDEWALK PAVING SLABS (512px Albedo + Bump)
  // =========================================================
  const [sc, sctx] = makeCanvas(512, 512);
  const [sbc, sbctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#bfb9ac';
  sctx.fillRect(0, 0, 512, 512);
  sbctx.fillStyle = '#a0a0a0';
  sbctx.fillRect(0, 0, 256, 256);

  // Per-slab subtle tonal variation & beveled mortar seams
  for (let ry = 0; ry < 4; ry++) {
    for (let rx = 0; rx < 4; rx++) {
      const n = hash2(rx, ry, 5);
      const tone = Math.floor(178 + n * 20);
      const warmDust = n > 0.65 ? 5 : 0; // faint Nairobi ochre dust patina
      sctx.fillStyle = `rgb(${tone + warmDust},${tone - 3},${tone - 13})`;
      sctx.fillRect(rx * 128 + 3, ry * 128 + 3, 122, 122);
      // Soft top-left highlight bevel
      sctx.fillStyle = 'rgba(255,252,245,0.22)';
      sctx.fillRect(rx * 128 + 3, ry * 128 + 3, 122, 3);
      sctx.fillRect(rx * 128 + 3, ry * 128 + 3, 3, 122);
      // Soft bottom-right shadow bevel
      sctx.fillStyle = 'rgba(52,48,42,0.18)';
      sctx.fillRect(rx * 128 + 3, ry * 128 + 122, 122, 3);
      sctx.fillRect(rx * 128 + 122, ry * 128 + 3, 3, 122);
    }
  }
  for (let i = 0; i < 4800; i++) {
    const x = (i * 113) % 512;
    const y = (i * 197) % 512;
    const d = (i % 22) - 11;
    sctx.fillStyle = `rgba(${170 + d},${164 + d},${152 + d},0.45)`;
    sctx.fillRect(x, y, 2, 2);
  }
  sctx.strokeStyle = 'rgba(58,53,45,0.48)';
  sctx.lineWidth = 4;
  sbctx.strokeStyle = '#303030';
  sbctx.lineWidth = 3;
  for (let p = 0; p <= 512; p += 128) {
    sctx.beginPath();
    sctx.moveTo(p, 0);
    sctx.lineTo(p, 512);
    sctx.moveTo(0, p);
    sctx.lineTo(512, p);
    sctx.stroke();
  }
  for (let p = 0; p <= 256; p += 64) {
    sbctx.beginPath();
    sbctx.moveTo(p, 0);
    sbctx.lineTo(p, 256);
    sbctx.moveTo(0, p);
    sbctx.lineTo(256, p);
    sbctx.stroke();
  }
  const sidewalk = track(finalizeTexture(sc, aniso, 6, 6));
  const sidewalkBump = track(finalizeTexture(sbc, aniso, 6, 6, false));

  // =========================================================
  // 3. HIGHLAND SAVANNA GRASS (512px Albedo + Bump)
  // =========================================================
  const [gc, gctx] = makeCanvas(512, 512);
  const [gbc, gbctx] = makeCanvas(256, 256);
  gctx.fillStyle = '#476835';
  gctx.fillRect(0, 0, 512, 512);
  gbctx.fillStyle = '#787878';
  gbctx.fillRect(0, 0, 256, 256);

  // Organic non-repeating mottling patches (zero corduroy tiling artifacts)
  for (let i = 0; i < 64; i++) {
    const px = hash2(i, 1, 11) * 512;
    const py = hash2(i, 2, 11) * 512;
    const pr = 28 + hash2(i, 3, 11) * 62;
    const mg = gctx.createRadialGradient(px, py, 4, px, py, pr);
    mg.addColorStop(
      0,
      i % 4 === 0
        ? 'rgba(116,92,56,0.24)'
        : i % 2 === 0
        ? 'rgba(98,132,62,0.22)'
        : 'rgba(48,76,34,0.26)'
    );
    mg.addColorStop(1, 'rgba(71,104,53,0)');
    gctx.fillStyle = mg;
    gctx.beginPath();
    gctx.arc(px, py, pr, 0, Math.PI * 2);
    gctx.fill();
  }
  // Pseudo-random natural turf blades (eliminates linear-modulo diagonal stripes)
  for (let i = 0; i < 9500; i++) {
    const x = hash2(i, 1, 77) * 512;
    const y = hash2(i, 2, 77) * 512;
    const pick = i % 6;
    gctx.fillStyle =
      pick === 0
        ? '#5b7d42'
        : pick === 1
        ? '#3b572c'
        : pick === 2
        ? '#788446'
        : pick === 3
        ? '#4e6e39'
        : pick === 4
        ? '#658548'
        : '#446233';
    gctx.fillRect(x, y, 2, 3);
  }
  for (let i = 0; i < 4200; i++) {
    const x = hash2(i, 3, 79) * 256;
    const y = hash2(i, 4, 79) * 256;
    const v = 98 + Math.floor(hash2(i, 5, 79) * 64);
    gbctx.fillStyle = `rgb(${v},${v},${v})`;
    gbctx.fillRect(x, y, 2, 3);
  }
  const grass = track(finalizeTexture(gc, aniso, 22, 22));
  const grassBump = track(finalizeTexture(gbc, aniso, 22, 22, false));

  // =========================================================
  // 4. UHURU PLAZA TRAVERTINE TILE (512px Albedo + Bump)
  // =========================================================
  const [pc, pctx] = makeCanvas(512, 512);
  const [pbc, pbctx] = makeCanvas(256, 256);
  pctx.fillStyle = '#cfc4ae';
  pctx.fillRect(0, 0, 512, 512);
  pctx.fillStyle = '#b9a88c';
  pctx.fillRect(0, 0, 256, 256);
  pctx.fillRect(256, 256, 256, 256);
  // Subtle travertine mineral veining
  for (let i = 0; i < 240; i++) {
    const y = (i * 17) % 512;
    pctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,236,0.08)' : 'rgba(98,84,62,0.08)';
    pctx.fillRect(0, y, 512, 3);
  }
  // Decorative geometric border inlay
  pctx.strokeStyle = '#7e6d54';
  pctx.lineWidth = 6;
  pctx.strokeRect(3, 3, 506, 506);
  pctx.beginPath();
  pctx.moveTo(256, 0);
  pctx.lineTo(256, 512);
  pctx.moveTo(0, 256);
  pctx.lineTo(512, 256);
  pctx.stroke();
  pctx.fillStyle = '#9c7c4e';
  pctx.beginPath();
  pctx.moveTo(256, 232);
  pctx.lineTo(280, 256);
  pctx.lineTo(256, 280);
  pctx.lineTo(232, 256);
  pctx.closePath();
  pctx.fill();

  pbctx.fillStyle = '#9e9e9e';
  pbctx.fillRect(0, 0, 256, 256);
  pbctx.strokeStyle = '#2d2d2d';
  pbctx.lineWidth = 4;
  pbctx.strokeRect(2, 2, 252, 252);
  pbctx.beginPath();
  pbctx.moveTo(128, 0);
  pbctx.lineTo(128, 256);
  pbctx.moveTo(0, 128);
  pbctx.lineTo(256, 128);
  pbctx.stroke();

  const plazaTile = track(finalizeTexture(pc, aniso, 9, 9));
  const plazaBump = track(finalizeTexture(pbc, aniso, 9, 9, false));

  // =========================================================
  // 5. ARCHITECTURAL GLASS CURTAIN-WALL SKYSCRAPERS (512x512)
  // =========================================================
  const makeGlassFacade = (
    glassDark: string,
    glassMid: string,
    glassHighlight: string,
    mullion: string,
    spandrel: string,
    interiorTint: string
  ) => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = spandrel;
    ctx.fillRect(0, 0, 512, 512);

    const cols = 4;
    const rows = 8;
    const cw = 512 / cols;
    const rh = 512 / rows;

    for (let r = 0; r < rows; r++) {
      // Spandrel shadow recess strip
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(0, r * rh + 10, 512, 4);

      for (let col = 0; col < cols; col++) {
        const seed = hash2(col, r, 31);
        const gx = col * cw + 7;
        const gy = r * rh + 14;
        const gw = cw - 14;
        const gh = rh - 20;

        // Subtle interior ceiling/desk band visible behind glass
        const grad = ctx.createLinearGradient(gx, gy, gx, gy + gh);
        grad.addColorStop(0, seed > 0.65 ? glassHighlight : glassMid);
        grad.addColorStop(0.45, glassDark);
        grad.addColorStop(1, seed > 0.35 ? glassMid : glassDark);
        ctx.fillStyle = grad;
        ctx.fillRect(gx, gy, gw, gh);

        // Faux interior Venetian blinds / ceiling light strips (depth cue!)
        if (seed < 0.45) {
          ctx.fillStyle = interiorTint;
          ctx.fillRect(gx + 3, gy + 3, gw - 6, Math.floor(gh * (0.28 + seed * 0.4)));
        } else if (seed > 0.72) {
          ctx.fillStyle = 'rgba(255,244,218,0.16)';
          ctx.fillRect(gx + 10, gy + 4, gw - 20, 5);
        }

        // Crisp diagonal sky reflection sheen (varied slightly per pane like real tempered glass!)
        ctx.fillStyle = seed > 0.5 ? 'rgba(232,245,255,0.16)' : 'rgba(255,250,235,0.09)';
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + gw * (0.45 + seed * 0.28), gy);
        ctx.lineTo(gx, gy + gh * 0.85);
        ctx.closePath();
        ctx.fill();

        // Fine inner center vertical transom
        ctx.fillStyle = 'rgba(15,23,32,0.55)';
        ctx.fillRect(gx + gw * 0.5 - 1.5, gy, 3, gh);

        // Subtle metallic window perimeter highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(gx + 0.5, gy + 0.5, gw - 1, gh - 1);
      }

      // Horizontal anodized aluminum mullion + sunlit top edge
      ctx.fillStyle = mullion;
      ctx.fillRect(0, r * rh, 512, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, r * rh, 512, 2);
    }

    // Vertical structural mullions
    for (let col = 0; col <= cols; col++) {
      const mx = col * cw - 3;
      ctx.fillStyle = mullion;
      ctx.fillRect(mx, 0, 6, 512);
    }

    return track(finalizeTexture(c, aniso, 2, 3));
  };

  const glassTowerBlue = makeGlassFacade(
    '#1e3b54',
    '#346285',
    '#5e93b8',
    '#7b8896',
    '#182633',
    'rgba(180,208,228,0.12)'
  );
  const glassTowerGold = makeGlassFacade(
    '#3c3428',
    '#66563b',
    '#9a8255',
    '#9e8b6c',
    '#241f18',
    'rgba(238,214,165,0.13)'
  );
  const glassTowerTeal = makeGlassFacade(
    '#173c40',
    '#2b656b',
    '#4f969c',
    '#6f898b',
    '#12272a',
    'rgba(175,226,226,0.12)'
  );

  // Paired linear roughness & bump maps: mirror-smooth glass panes vs matte aluminum mullions!
  const [grc, grctx] = makeCanvas(256, 256);
  const [gbuc, gbuctx] = makeCanvas(256, 256);
  grctx.fillStyle = 'rgb(168,168,168)'; // ~0.66 roughness on aluminum spandrels/mullions
  grctx.fillRect(0, 0, 256, 256);
  gbuctx.fillStyle = 'rgb(210,210,210)'; // raised mullions
  gbuctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    for (let col = 0; col < 4; col++) {
      const gx = col * 64 + 4;
      const gy = r * 32 + 7;
      const gw = 56;
      const gh = 22;
      const slight = Math.floor(hash2(col, r, 41) * 18);
      grctx.fillStyle = `rgb(${24 + slight},${24 + slight},${24 + slight})`; // glossy reflective glass!
      grctx.fillRect(gx, gy, gw, gh);
      gbuctx.fillStyle = 'rgb(70,70,70)'; // recessed glass pane
      gbuctx.fillRect(gx, gy, gw, gh);
    }
  }
  const glassTowerRoughness = track(finalizeTexture(grc, aniso, 2, 3, false));
  const glassTowerBump = track(finalizeTexture(gbuc, aniso, 2, 3, false));

  // Multi-temperature, varied-occupancy emissive night skyline maps (eliminates uniform yellow boxes)
  const makeTowerNightEmissive = (
    mode: 'mixed' | 'cool' | 'sparse'
  ): THREE.CanvasTexture => {
    const [gec, gectx] = makeCanvas(256, 512);
    gectx.fillStyle = '#000000';
    gectx.fillRect(0, 0, 256, 512);
    for (let r = 0; r < 8; r++) {
      // Whole unoccupied dark office floors for real skyline banding
      const floorHash = hash2(r, 9, mode === 'cool' ? 101 : mode === 'sparse' ? 202 : 303);
      if (floorHash < (mode === 'sparse' ? 0.42 : 0.28)) continue;
      for (let col = 0; col < 4; col++) {
        const h = hash2(col, r, mode === 'cool' ? 17 : mode === 'sparse' ? 47 : 83);
        const threshold = mode === 'sparse' ? 0.56 : mode === 'cool' ? 0.48 : 0.46;
        if (h > threshold) {
          const tempRoll = hash2(col + 3, r + 5, 61);
          let tint = '#d8efff';
          if (mode === 'cool') {
            tint = tempRoll > 0.72 ? '#ffe5b4' : tempRoll > 0.35 ? '#bfe4ff' : '#9ed4ff';
          } else if (mode === 'sparse') {
            tint = tempRoll > 0.55 ? '#cfe9ff' : '#ffd896';
          } else {
            tint = tempRoll > 0.62 ? '#cfe8ff' : tempRoll > 0.25 ? '#ffdf9e' : '#f7c16c';
          }
          const dimFactor = 0.55 + (h - threshold) * 0.9;
          gectx.globalAlpha = Math.min(0.92, dimFactor);
          const eg = gectx.createLinearGradient(0, r * 64 + 14, 0, r * 64 + 56);
          eg.addColorStop(0, tint);
          eg.addColorStop(0.55, '#4c5f73');
          eg.addColorStop(1, '#121820');
          gectx.fillStyle = eg;
          gectx.fillRect(col * 64 + 5, r * 64 + 15, 54, 41);
          gectx.globalAlpha = 1;
          // Desk / curtain / mullion shadow breakup
          gectx.fillStyle = 'rgba(0,0,0,0.48)';
          gectx.fillRect(col * 64 + 5, r * 64 + 41, 54, 5);
          gectx.fillRect(col * 64 + 31, r * 64 + 15, 2, 41);
        }
      }
    }
    return track(finalizeTexture(gec, aniso, 2, 3));
  };
  const glassTowerEmissive = makeTowerNightEmissive('mixed');
  const glassTowerEmissiveCool = makeTowerNightEmissive('cool');
  const glassTowerEmissiveSparse = makeTowerNightEmissive('sparse');

  // =========================================================
  // 6. RESIDENTIAL APARTMENT STUCCO FACADES (512px Albedo + Bump)
  // =========================================================
  const makeApartmentFacade = (wall: string, trim: string, shadowTint: string) => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, 512, 512);
    // Warm organic stucco plaster variation
    for (let i = 0; i < 4200; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,252,245,0.06)' : 'rgba(42,32,20,0.05)';
      ctx.fillRect((i * 131) % 512, (i * 89) % 512, 4, 3);
    }
    const cols = 4;
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      // Concrete floor band + subtle drip shadow below it
      ctx.fillStyle = trim;
      ctx.fillRect(0, r * 128, 512, 12);
      ctx.fillStyle = shadowTint;
      ctx.fillRect(0, r * 128 + 12, 512, 7);

      for (let col = 0; col < cols; col++) {
        const wx = col * 128 + 26;
        const wy = r * 128 + 32;
        // Drop shadow under protruding sill & lintel
        ctx.fillStyle = 'rgba(25,18,12,0.28)';
        ctx.fillRect(wx - 4, wy + 70, 84, 9);
        ctx.fillRect(wx - 2, wy + 4, 80, 7);
        // Painted frame + lintel
        ctx.fillStyle = '#ede6d8';
        ctx.fillRect(wx - 4, wy - 4, 84, 74);
        // Recessed deep glass pane with sky gradient & curtain silhouette
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + 64);
        wg.addColorStop(0, '#365166');
        wg.addColorStop(1, '#1d2d3a');
        ctx.fillStyle = wg;
        ctx.fillRect(wx + 4, wy + 4, 68, 60);
        // Soft curtain drape hint on alternate windows
        if ((r + col) % 2 === 0) {
          ctx.fillStyle = 'rgba(244,236,220,0.24)';
          ctx.fillRect(wx + 4, wy + 4, 16, 60);
          ctx.fillRect(wx + 56, wy + 4, 16, 60);
        }
        // Subtle window reflection triangle
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.moveTo(wx + 4, wy + 4);
        ctx.lineTo(wx + 40, wy + 4);
        ctx.lineTo(wx + 4, wy + 44);
        ctx.closePath();
        ctx.fill();
        // Cross mullions & louvers
        ctx.fillStyle = '#ded7c8';
        ctx.fillRect(wx + 36, wy + 4, 4, 60);
        ctx.fillRect(wx + 4, wy + 34, 68, 3);
        // Protruding concrete sill
        ctx.fillStyle = '#f5f0e4';
        ctx.fillRect(wx - 6, wy + 66, 88, 7);
      }
    }
    return track(finalizeTexture(c, aniso, 2, 2));
  };
  const apartmentCream = makeApartmentFacade('#e2d6bf', '#b8a382', 'rgba(65,50,32,0.16)');
  const apartmentOchre = makeApartmentFacade('#d19c64', '#9e6c3a', 'rgba(58,34,14,0.18)');

  const [apbc, apbctx] = makeCanvas(256, 256);
  apbctx.fillStyle = '#9c9c9c';
  apbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const v = 142 + (i % 28);
    apbctx.fillStyle = `rgb(${v},${v},${v})`;
    apbctx.fillRect((i * 71) % 256, (i * 113) % 256, 2, 2);
  }
  for (let r = 0; r < 4; r++) {
    apbctx.fillStyle = '#d8d8d8';
    apbctx.fillRect(0, r * 64, 256, 6);
    for (let col = 0; col < 4; col++) {
      apbctx.fillStyle = '#d4d4d4';
      apbctx.fillRect(col * 64 + 11, r * 64 + 14, 42, 37);
      apbctx.fillStyle = '#383838';
      apbctx.fillRect(col * 64 + 15, r * 64 + 18, 34, 30);
    }
  }
  const apartmentBump = track(finalizeTexture(apbc, aniso, 2, 2, false));

  const makeAptNightEmissive = (sparse: boolean): THREE.CanvasTexture => {
    const [aec, aectx] = makeCanvas(256, 256);
    aectx.fillStyle = '#000000';
    aectx.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        const h = hash2(col, r, sparse ? 91 : 41);
        const cutoff = sparse ? 0.54 : 0.44;
        if (h > cutoff) {
          const temp = hash2(col + 2, r + 1, 73);
          const litColor =
            temp > 0.72
              ? '#cce7ff' // cool TV / fluorescent room
              : temp > 0.42
              ? '#f7dca4' // soft warm lamp
              : temp > 0.18
              ? '#e8aa54' // cozy muted amber
              : '#7b99b5'; // dim screen glow
          aectx.globalAlpha = 0.55 + (h - cutoff) * 0.75;
          aectx.fillStyle = litColor;
          aectx.fillRect(col * 64 + 15, r * 64 + 18, 34, 30);
          aectx.globalAlpha = 1;
          // Curtain half-shade + mullion cross
          aectx.fillStyle = 'rgba(0,0,0,0.55)';
          aectx.fillRect(col * 64 + 31, r * 64 + 18, 2, 30);
          aectx.fillRect(col * 64 + 15, r * 64 + 32, 34, 2);
          if (temp < 0.45) {
            aectx.fillRect(col * 64 + 15, r * 64 + 18, 12, 30);
          }
        }
      }
    }
    return track(finalizeTexture(aec, aniso, 2, 2));
  };
  const apartmentEmissive = makeAptNightEmissive(false);
  const apartmentEmissiveSparse = makeAptNightEmissive(true);

  // =========================================================
  // 7. EXTRA ARCHITECTURAL & NATURAL SURFACE PBR TEXTURES
  // =========================================================
  // Warm terracotta / East African fired brick
  const [brc, brctx] = makeCanvas(256, 256);
  brctx.fillStyle = '#c8bfb0';
  brctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    const offset = (row % 2) * 16;
    for (let col = -1; col < 9; col++) {
      const n = hash2(col, row, 52);
      const r = Math.floor(156 + n * 30);
      const g = Math.floor(78 + n * 20);
      const b = Math.floor(50 + n * 16);
      brctx.fillStyle = `rgb(${r},${g},${b})`;
      brctx.fillRect(col * 32 + offset + 2, row * 16 + 2, 29, 13);
    }
  }
  const brickWall = track(finalizeTexture(brc, aniso, 3, 2));

  // Weathered architectural poured concrete
  const [cnc, cnctx] = makeCanvas(256, 256);
  cnctx.fillStyle = '#7e8389';
  cnctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const v = 108 + Math.floor(hash2(i, 7, 63) * 34);
    cnctx.fillStyle = `rgba(${v},${v + 1},${v + 2},0.35)`;
    cnctx.fillRect((i * 83) % 256, (i * 127) % 256, 3, 2);
  }
  cnctx.strokeStyle = 'rgba(42,45,48,0.28)';
  cnctx.lineWidth = 2;
  for (let y = 0; y <= 256; y += 64) {
    cnctx.beginPath();
    cnctx.moveTo(0, y);
    cnctx.lineTo(256, y);
    cnctx.stroke();
  }
  const concreteWall = track(finalizeTexture(cnc, aniso, 2, 2));

  // Swahili porous warm coral limestone blocks (Pwani Coastal vernacular)
  const [crsc, crsctx] = makeCanvas(256, 256);
  crsctx.fillStyle = '#dfd5c3';
  crsctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      const n = hash2(col, row, 84);
      const r = Math.floor(214 + n * 24);
      const g = Math.floor(203 + n * 22);
      const b = Math.floor(182 + n * 18);
      crsctx.fillStyle = `rgb(${r},${g},${b})`;
      crsctx.fillRect(col * 64 + off + 2, row * 32 + 2, 60, 28);
    }
  }
  for (let i = 0; i < 2400; i++) {
    const x = hash2(i, 1, 95) * 256;
    const y = hash2(i, 2, 95) * 256;
    crsctx.fillStyle = i % 3 === 0 ? 'rgba(130,115,92,0.22)' : 'rgba(255,252,244,0.18)';
    crsctx.fillRect(x, y, 2, 2);
  }
  const coralStone = track(finalizeTexture(crsc, aniso, 2, 2));

  // Detailed Retail Shopfront Bay (glazed showcase, shutter lintel, doorway & lit shelves)
  const [shc, shctx] = makeCanvas(512, 256);
  const [shec, shectx] = makeCanvas(512, 256);
  shctx.fillStyle = '#d4cec2';
  shctx.fillRect(0, 0, 512, 256);
  shectx.fillStyle = '#000000';
  shectx.fillRect(0, 0, 512, 256);
  // Dark shutter box & lintel top bar
  shctx.fillStyle = '#334155';
  shctx.fillRect(0, 0, 512, 34);
  shctx.fillStyle = '#475569';
  for (let y = 6; y < 32; y += 6) shctx.fillRect(0, y, 512, 2);
  // Structural pilasters at edges & between doorway and window
  shctx.fillStyle = '#b9b1a3';
  shctx.fillRect(0, 34, 24, 222);
  shctx.fillRect(320, 34, 22, 222);
  shctx.fillRect(488, 34, 24, 222);
  // Display window interior (left/center bay)
  const dispGrad = shctx.createLinearGradient(0, 44, 0, 212);
  dispGrad.addColorStop(0, '#4f4438');
  dispGrad.addColorStop(0.5, '#2b323b');
  dispGrad.addColorStop(1, '#1a1f26');
  shctx.fillStyle = dispGrad;
  shctx.fillRect(28, 42, 288, 168);
  // Display shelves & merchandise pops inside window
  const merchColors = ['#e11d48', '#eab308', '#22c55e', '#38bdf8', '#f97316'];
  for (const sy of [92, 138, 184]) {
    shctx.fillStyle = '#947856';
    shctx.fillRect(32, sy, 280, 6);
    for (let mx = 42; mx < 296; mx += 26) {
      shctx.fillStyle = merchColors[(mx + sy) % merchColors.length];
      shctx.fillRect(mx, sy - 16, 16, 16);
    }
  }
  // Glass reflection & aluminum mullions
  shctx.fillStyle = 'rgba(212,238,255,0.16)';
  shctx.beginPath();
  shctx.moveTo(28, 42);
  shctx.lineTo(185, 42);
  shctx.lineTo(28, 195);
  shctx.closePath();
  shctx.fill();
  shctx.fillStyle = '#1e293b';
  shctx.fillRect(168, 42, 7, 168);
  // Lower masonry kickplate
  shctx.fillStyle = '#64748b';
  shctx.fillRect(24, 210, 296, 46);
  // Glazed aluminum shop door (right bay)
  shctx.fillStyle = '#1f2937';
  shctx.fillRect(342, 40, 146, 216);
  shctx.fillStyle = '#294860';
  shctx.fillRect(354, 52, 56, 152);
  shctx.fillRect(420, 52, 56, 152);
  shctx.fillStyle = '#cbd5e1';
  shctx.fillRect(402, 128, 5, 34);
  shctx.fillRect(423, 128, 5, 34);
  // Night emissive glow for shop display window & glazed door interior
  shectx.fillStyle = '#ffd994';
  shectx.fillRect(34, 48, 276, 154);
  shectx.fillStyle = '#ffe7b3';
  shectx.fillRect(356, 56, 52, 144);
  shectx.fillRect(422, 56, 52, 144);
  const shopfrontBay = track(finalizeTexture(shc, aniso, 1, 1));
  const shopfrontEmissive = track(finalizeTexture(shec, aniso, 1, 1));

  // Corrugated mabati metal roof ridges
  const [crc, crctx] = makeCanvas(128, 128);
  for (let x = 0; x < 128; x += 8) {
    const g = crctx.createLinearGradient(x, 0, x + 8, 0);
    g.addColorStop(0, '#7c3f2a');
    g.addColorStop(0.45, '#bf6442');
    g.addColorStop(1, '#683322');
    crctx.fillStyle = g;
    crctx.fillRect(x, 0, 8, 128);
  }
  const corrugatedRoof = track(finalizeTexture(crc, aniso, 4, 3));

  // Tree bark (acacia / jacaranda / palm ring texture)
  const [bkc, bkctx] = makeCanvas(128, 256);
  bkctx.fillStyle = '#533c2a';
  bkctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 650; i++) {
    const x = (i * 37) % 128;
    const y = (i * 53) % 256;
    const dark = i % 3 === 0;
    bkctx.fillStyle = dark ? 'rgba(34,22,14,0.52)' : 'rgba(116,89,64,0.34)';
    bkctx.fillRect(x, y, 3, 12 + (i % 14));
  }
  const bark = track(finalizeTexture(bkc, aniso, 1, 2));

  // Warm hardwood planks (benches, pier, crates)
  const [wdc, wdctx] = makeCanvas(256, 256);
  wdctx.fillStyle = '#7b5233';
  wdctx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const py = p * 32;
    const n = hash2(p, 3, 71);
    wdctx.fillStyle = `rgb(${Math.floor(108 + n * 28)},${Math.floor(72 + n * 18)},${Math.floor(44 + n * 12)})`;
    wdctx.fillRect(0, py + 1, 256, 30);
    wdctx.fillStyle = 'rgba(36,20,10,0.42)';
    wdctx.fillRect(0, py, 256, 2);
    for (let g = 0; g < 6; g++) {
      wdctx.fillStyle = 'rgba(48,28,14,0.14)';
      wdctx.fillRect(0, py + 4 + g * 4, 256, 1.5);
    }
  }
  const woodPlank = track(finalizeTexture(wdc, aniso, 2, 2));

  // Golden coastal sand wind-ripples (Pwani beach)
  const [sdc, sdctx] = makeCanvas(256, 256);
  sdctx.fillStyle = '#e0cb9a';
  sdctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 10) {
    sdctx.fillStyle = 'rgba(182,154,104,0.22)';
    sdctx.fillRect(0, y, 256, 4);
  }
  for (let i = 0; i < 2400; i++) {
    const v = 205 + (i % 34);
    sdctx.fillStyle = `rgba(${v},${v - 18},${v - 62},0.35)`;
    sdctx.fillRect((i * 79) % 256, (i * 149) % 256, 2, 2);
  }
  const sandRipple = track(finalizeTexture(sdc, aniso, 14, 3));

  // Water ripple linear bump map for Indian Ocean & Uhuru Fountain
  const [wtc, wtctx] = makeCanvas(256, 256);
  wtctx.fillStyle = '#808080';
  wtctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const a = Math.sin((x / 256) * Math.PI * 8 + Math.cos((y / 256) * Math.PI * 6));
      const b = Math.cos((y / 256) * Math.PI * 10 - (x / 256) * Math.PI * 4);
      const v = Math.floor(128 + (a * 0.55 + b * 0.45) * 62);
      wtctx.fillStyle = `rgb(${v},${v},${v})`;
      wtctx.fillRect(x, y, 4, 4);
    }
  }
  const waterBump = track(finalizeTexture(wtc, aniso, 16, 8, false));

  // =========================================================
  // 8. STRIPED DUKA AWNING FABRICS (with stitched ribs & weave)
  // =========================================================
  const makeAwning = (c1: string, c2: string) => {
    const [c, ctx] = makeCanvas(256, 256);
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? c1 : c2;
      ctx.fillRect(x, 0, 32, 256);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, 0, 2, 256);
    }
    // Canvas cross-weave + slight sun fade toward front edge
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 0; y < 256; y += 6) ctx.fillRect(0, y, 256, 2);
    const ag = ctx.createLinearGradient(0, 0, 0, 256);
    ag.addColorStop(0, 'rgba(0,0,0,0.18)');
    ag.addColorStop(0.82, 'rgba(0,0,0,0)');
    ag.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = ag;
    ctx.fillRect(0, 0, 256, 256);
    return track(finalizeTexture(c, aniso, 3, 1));
  };
  const dukaAwningRed = makeAwning('#b8332a', '#f2e8d5');
  const dukaAwningGreen = makeAwning('#1f7a4c', '#f4d35e');
  const dukaAwningBlue = makeAwning('#1d5c8c', '#f0ede4');

  // =========================================================
  // 9. GROUNDING SHADOWS, BUILDING AO & NIGHT STREETLIGHT POOL
  // =========================================================
  const [csc, csctx] = makeCanvas(128, 128);
  const rad = csctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  rad.addColorStop(0, 'rgba(6,8,12,0.64)');
  rad.addColorStop(0.5, 'rgba(6,8,12,0.32)');
  rad.addColorStop(0.82, 'rgba(6,8,12,0.09)');
  rad.addColorStop(1, 'rgba(6,8,12,0.0)');
  csctx.fillStyle = rad;
  csctx.fillRect(0, 0, 128, 128);
  const contactShadow = track(new THREE.CanvasTexture(csc), false);
  contactShadow.needsUpdate = true;

  // Soft rectangular contact ambient occlusion apron for buildings
  const [aoc, aoctx] = makeCanvas(128, 128);
  aoctx.clearRect(0, 0, 128, 128);
  const steps = 16;
  for (let s = 0; s < steps; s++) {
    const pad = (s / steps) * 24;
    const alpha = 0.045 * ((s + 1) / steps);
    aoctx.fillStyle = `rgba(8,10,14,${alpha.toFixed(4)})`;
    aoctx.fillRect(pad, pad, 128 - pad * 2, 128 - pad * 2);
  }
  const buildingAo = track(new THREE.CanvasTexture(aoc), false);
  buildingAo.needsUpdate = true;

  // Warm sodium/LED road illumination pool beneath streetlights at night
  const [lpc, lpctx] = makeCanvas(128, 128);
  const lgrad = lpctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  lgrad.addColorStop(0, 'rgba(255,214,132,0.72)');
  lgrad.addColorStop(0.38, 'rgba(255,184,84,0.32)');
  lgrad.addColorStop(0.75, 'rgba(255,152,58,0.08)');
  lgrad.addColorStop(1, 'rgba(255,152,58,0.0)');
  lpctx.fillStyle = lgrad;
  lpctx.fillRect(0, 0, 128, 128);
  const lampGlowPool = track(new THREE.CanvasTexture(lpc), false);
  lampGlowPool.colorSpace = THREE.SRGBColorSpace;
  lampGlowPool.needsUpdate = true;

  const setAnisotropy = (nextAniso: number) => {
    const clamped = Math.max(1, Math.min(16, Math.round(nextAniso)));
    for (let i = 0; i < anisoTracked.length; i++) {
      const t = anisoTracked[i];
      if (t.anisotropy !== clamped) {
        t.anisotropy = clamped;
        t.needsUpdate = true;
      }
    }
    setRegisteredAnisotropy(clamped);
  };

  return {
    asphalt,
    asphaltBump,
    asphaltRoughness,
    sidewalk,
    sidewalkBump,
    grass,
    grassBump,
    plazaTile,
    plazaBump,
    glassTowerBlue,
    glassTowerGold,
    glassTowerTeal,
    glassTowerRoughness,
    glassTowerBump,
    glassTowerEmissive,
    glassTowerEmissiveCool,
    glassTowerEmissiveSparse,
    apartmentCream,
    apartmentOchre,
    apartmentBump,
    apartmentEmissive,
    apartmentEmissiveSparse,
    brickWall,
    concreteWall,
    coralStone,
    shopfrontBay,
    shopfrontEmissive,
    corrugatedRoof,
    bark,
    woodPlank,
    sandRipple,
    waterBump,
    dukaAwningRed,
    dukaAwningGreen,
    dukaAwningBlue,
    contactShadow,
    buildingAo,
    lampGlowPool,
    setAnisotropy,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
