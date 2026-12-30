import * as THREE from 'three';
import type { RegionNpcDef } from '../../story/EchoesBibleData';

/**
 * Shared composite 3D procedural builders (3–12 parts each) for the six outer regions
 * and the Northern Frontier flashback zone. All geometries pivot at bottom-center (y = 0)
 * so every building, vessel, prop, NPC, and animal sits flush on the ground.
 */

export function makeCompositeNpcRig(npc: RegionNpcDef): THREE.Group {
  const g = new THREE.Group();
  const accent = new THREE.Color(npc.accentColor);
  const skinHex = npc.id.includes('elder') || npc.id.includes('mzee') || npc.id.includes('otieno') ? 0x5c3a24 : 0x6f462c;
  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.72 });
  const clothMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.68 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf3e8d2, roughness: 0.62 });

  // Ground halo marker
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.74, 22),
    new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.06;
  g.add(halo);

  // Legs
  for (const lx of [-0.14, 0.14]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.2), darkMat);
    leg.position.set(lx, 0.34, 0);
    g.add(leg);
  }

  // Torso garment (slightly tailored tunic/jacket)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.68, 0.32), clothMat);
  torso.position.y = 1.02;
  g.add(torso);

  // Shoulder scarf / shawl / uniform sash accent
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.36), trimMat);
  sash.position.y = 1.24;
  g.add(sash);

  // Arms
  for (const ax of [-0.34, 0.34]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.54, 0.16), clothMat);
    arm.position.set(ax, 1.04, 0);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), skinMat);
    hand.position.set(ax, 0.72, 0);
    g.add(arm, hand);
  }

  // Head + neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 6), skinMat);
  neck.position.y = 1.42;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), skinMat);
  head.position.y = 1.66;
  g.add(neck, head);

  // Role-distinct headwear / hair silhouette
  const isElder =
    npc.role.toLowerCase().includes('elder') ||
    npc.role.toLowerCase().includes('keeper') ||
    npc.role.toLowerCase().includes('70s') ||
    npc.role.toLowerCase().includes('80s') ||
    npc.role.toLowerCase().includes('90s');
  const isCapRole =
    npc.role.toLowerCase().includes('captain') ||
    npc.role.toLowerCase().includes('officer') ||
    npc.role.toLowerCase().includes('security') ||
    npc.role.toLowerCase().includes('ranger');
  const isShawlRole =
    npc.role.toLowerCase().includes('queen') ||
    npc.role.toLowerCase().includes('aunt') ||
    npc.role.toLowerCase().includes('ilmuran');

  if (isCapRole) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.14, 10), darkMat);
    cap.position.y = 1.84;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.22), darkMat);
    brim.position.set(0, 1.79, 0.16);
    g.add(cap, brim);
  } else if (isShawlRole) {
    const wrap = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), clothMat);
    wrap.position.y = 1.69;
    g.add(wrap);
  } else if (isElder) {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), trimMat);
    hair.position.y = 1.69;
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.65, 6), new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.9 }));
    staff.position.set(0.45, 0.82, 0.12);
    g.add(hair, staff);
  } else {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), darkMat);
    hair.position.y = 1.69;
    g.add(hair);
  }

  return g;
}

export type WildlifeSpecies = 'impala' | 'zebra' | 'giraffe' | 'elephant' | 'cattle';

export function makeCompositeWildlife(species: WildlifeSpecies, seed = 0): THREE.Group {
  const g = new THREE.Group();
  const legGeo = new THREE.BoxGeometry(0.18, 0.85, 0.18);

  if (species === 'elephant') {
    const hide = new THREE.MeshStandardMaterial({ color: 0x6e6a64, roughness: 0.92 });
    const tuskMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.4 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.9, 3.3), hide);
    body.position.y = 2.1;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.3), hide);
    head.position.set(0, 2.5, 2.0);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 1.9, 7), hide);
    trunk.position.set(0, 1.55, 2.85);
    trunk.rotation.x = 0.25;
    for (const ex of [-0.95, 0.95]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.3, 1.1), hide);
      ear.position.set(ex, 2.55, 1.75);
      ear.rotation.y = ex < 0 ? 0.35 : -0.35;
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.09, 1.0, 6), tuskMat);
      tusk.position.set(ex * 0.42, 1.95, 2.75);
      tusk.rotation.x = 1.25;
      g.add(ear, tusk);
    }
    const eLegGeo = new THREE.BoxGeometry(0.42, 1.4, 0.42);
    for (const lx of [-0.72, 0.72]) {
      for (const lz of [-1.1, 1.1]) {
        const leg = new THREE.Mesh(eLegGeo, hide);
        leg.position.set(lx, 0.7, lz);
        g.add(leg);
      }
    }
    g.add(body, head, trunk);
    return g;
  }

  if (species === 'giraffe') {
    const coat = new THREE.MeshStandardMaterial({ color: 0xd9a45b, roughness: 0.85 });
    const patch = new THREE.MeshStandardMaterial({ color: 0x7a4822, roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.0, 2.15), coat);
    body.position.y = 2.05;
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.7, 0.48), coat);
    neck.position.set(0, 3.55, 0.95);
    neck.rotation.x = 0.14;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.78), coat);
    head.position.set(0, 4.95, 1.25);
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 0.14), patch);
    mane.position.set(0, 3.6, 0.68);
    mane.rotation.x = 0.14;
    const gLegGeo = new THREE.BoxGeometry(0.22, 1.75, 0.22);
    for (const lx of [-0.42, 0.42]) {
      for (const lz of [-0.82, 0.82]) {
        const leg = new THREE.Mesh(gLegGeo, coat);
        leg.position.set(lx, 0.88, lz);
        g.add(leg);
      }
    }
    g.add(body, neck, head, mane);
    return g;
  }

  if (species === 'zebra') {
    const white = new THREE.MeshStandardMaterial({ color: 0xede9df, roughness: 0.82 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1e1f24, roughness: 0.88 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.86, 1.95), white);
    body.position.y = 1.18;
    for (let s = -0.65; s <= 0.65; s += 0.32) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.01, 0.84, 0.12), stripeMat);
      band.position.set(0, 1.19, s);
      g.add(band);
    }
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.68, 0.4), white);
    neck.position.set(0, 1.56, 0.88);
    neck.rotation.x = 0.3;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.66), stripeMat);
    head.position.set(0, 1.84, 1.2);
    for (const lx of [-0.34, 0.34]) {
      for (const lz of [-0.72, 0.72]) {
        const leg = new THREE.Mesh(legGeo, white);
        leg.position.set(lx, 0.42, lz);
        g.add(leg);
      }
    }
    g.add(body, neck, head);
    return g;
  }

  // Impala / Wildebeest / Cattle
  const coatHex = species === 'cattle' ? (seed % 2 === 0 ? 0x6b3e26 : 0xdfd3be) : [0xc88a4b, 0xa86f3e, 0xd4a373][seed % 3];
  const mat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.86 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0x2b2520, roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(species === 'cattle' ? 1.18 : 0.92, species === 'cattle' ? 0.92 : 0.78, 1.95), mat);
  body.position.y = 1.15;
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.58, 0.38), mat);
  neck.position.set(0, 1.48, 0.88);
  neck.rotation.x = 0.25;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.4, 0.62), mat);
  head.position.set(0, 1.76, 1.18);
  for (const hx of [-0.18, 0.18]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, species === 'cattle' ? 0.55 : 0.38, 5), hornMat);
    horn.position.set(hx, 2.02, 1.12);
    horn.rotation.z = hx < 0 ? 0.45 : -0.45;
    g.add(horn);
  }
  for (const lx of [-0.34, 0.34]) {
    for (const lz of [-0.72, 0.72]) {
      const leg = new THREE.Mesh(legGeo, mat);
      leg.position.set(lx, 0.42, lz);
      g.add(leg);
    }
  }
  g.add(body, neck, head);
  return g;
}

export function makeSwahiliTownhouse(
  w: number,
  h: number,
  d: number,
  wallHex = 0xf3ede2,
  trimHex = 0x5c3820
): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.86 });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.82 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x222c38, emissive: 0xfde68a, emissiveIntensity: 0.14, roughness: 0.25 });

  // Ground plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.45, d + 0.4), trimMat);
  plinth.position.y = 0.22;
  // Main coral-stone body
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h * 0.5;
  // Rooftop parapet rim
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.7, d + 0.3), wallMat);
  parapet.position.y = h + 0.35;
  // Carved timber balcony
  const balcDeck = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.25, 1.45), trimMat);
  balcDeck.position.set(0, h * 0.56, d * 0.5 + 0.72);
  const balcRail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.72, 0.14), trimMat);
  balcRail.position.set(0, h * 0.56 + 0.48, d * 0.5 + 1.38);
  // Carved arched wooden door
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.7, 0.18), trimMat);
  door.position.set(0, 1.4, d * 0.5 + 0.08);
  g.add(plinth, body, parapet, balcDeck, balcRail, door);

  // Shuttered upper windows
  const cols = Math.max(2, Math.floor(w / 4.4));
  for (let i = 0; i < cols; i++) {
    const wx = ((i / (cols - 1)) - 0.5) * (w - 3.2);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.5, 0.14), darkMat);
    win.position.set(wx, h * 0.72, d * 0.5 + 0.08);
    g.add(win);
  }
  return g;
}

export function makeDhowBoat(sailHex = 0xf4efe6, hullHex = 0x5c3820): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.84 });
  const sailMat = new THREE.MeshStandardMaterial({ color: sailHex, roughness: 0.7, side: THREE.DoubleSide });
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x3f2718, roughness: 0.9 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 7.6), hullMat);
  hull.position.y = 0.45;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.4, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.55, 4.7);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.18, 6.2), new THREE.MeshStandardMaterial({ color: 0x8a5d3b, roughness: 0.9 }));
  deck.position.y = 0.92;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.4, 6), mastMat);
  mast.position.set(0, 4.1, 0.2);

  // Lateen triangular sail
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(4.8, 0.6);
  shape.lineTo(0.4, 5.2);
  shape.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(shape), sailMat);
  sail.rotation.y = Math.PI * 0.45;
  sail.position.set(0.08, 2.0, -0.4);
  g.add(hull, bow, deck, mast, sail);
  return g;
}

export function makeContainerShip(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.3 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.72 });
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(13.5, 2.6, 48), redMat);
  lower.position.y = 1.0;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(14.0, 3.6, 50), hullMat);
  upper.position.y = 4.0;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(7.2, 10, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 3.6, 29.2);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(12, 9.5, 8.5), bridgeMat);
  bridge.position.set(0, 10.5, -18);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, 5.5, 8), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 }));
  stack.position.set(0, 16.5, -20.5);
  g.add(lower, upper, bow, bridge, stack);

  const cCols = [0xef4444, 0x2563eb, 0xf59e0b, 0x10b981, 0x0ea5e9];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      for (let h = 0; h < 2; h++) {
        const cm = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 2.8, 7.6),
          new THREE.MeshStandardMaterial({ color: cCols[(row + col + h) % cCols.length], roughness: 0.6 })
        );
        cm.position.set((col - 1) * 3.8, 7.2 + h * 2.9, -6 + row * 8.4);
        g.add(cm);
      }
    }
  }
  return g;
}

export function makeStreetLamp(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.45 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xfbbf24),
    emissiveIntensity: 1.1,
    roughness: 0.25,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.5, 6), poleMat);
  base.position.y = 0.25;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.2, 6), poleMat);
  pole.position.y = 2.8;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.12), poleMat);
  arm.position.set(0.5, 5.25, 0);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.28), bulbMat);
  lamp.position.set(0.95, 5.15, 0);
  g.add(base, pole, arm, lamp);
  return g;
}

export function makeWatchtower(height = 11.5, colorHex = 0x5c4028): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });
  for (const lx of [-1.4, 1.4]) {
    for (const lz of [-1.4, 1.4]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, height, 0.28), mat);
      leg.position.set(lx, height * 0.5, lz);
      g.add(leg);
    }
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.36, 3.8), mat);
  deck.position.y = height - 2.4;
  const rail = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.0, 3.8), new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.9, wireframe: true }));
  rail.position.y = height - 1.75;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.0, 1.9, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = height + 0.95;
  g.add(deck, rail, roof);
  return g;
}

export function makeIndustrialWarehouse(w: number, h: number, d: number, wallHex = 0x64748b, roofHex = 0x334155): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.72, metalness: 0.3 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.65, metalness: 0.35 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h * 0.5;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.6, d + 0.8), roofMat);
  roof.position.y = h + 0.3;
  const door = new THREE.Mesh(new THREE.BoxGeometry(Math.min(6, w * 0.45), h * 0.62, 0.25), roofMat);
  door.position.set(0, h * 0.31, d * 0.5 + 0.12);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.45, d + 0.1), stripeMat);
  stripe.position.y = 0.85;
  const vent1 = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.2, 8), roofMat);
  vent1.position.set(-w * 0.25, h + 1.0, 0);
  const vent2 = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.2, 8), roofMat);
  vent2.position.set(w * 0.25, h + 1.0, 0);
  g.add(body, roof, door, stripe, vent1, vent2);
  return g;
}

export function makeThatchedHut(radius = 3.2, wallHex = 0x9c6644, roofHex = 0xbfa065): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.94 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.98 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.05, 2.5, 10), wallMat);
  body.position.y = 1.25;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.28, 2.6, 10), roofMat);
  roof.position.y = 3.6;
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.85, 0.3), doorMat);
  door.position.set(0, 0.92, radius * 0.98);
  g.add(body, roof, door);
  return g;
}

export function makeLakeMonsterSerpent(): THREE.Group {
  const g = new THREE.Group();
  const scaleMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    emissive: new THREE.Color(0x0d9488),
    emissiveIntensity: 0.42,
    roughness: 0.35,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: new THREE.Color(0x2dd4bf),
    emissiveIntensity: 0.8,
    roughness: 0.25,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  // Sinuous emerging coils
  const segments = [
    { x: 0, y: 1.6, z: 4.5, r: 1.3 },
    { x: 0.6, y: 2.9, z: 2.8, r: 1.15 },
    { x: 0, y: 4.2, z: 1.2, r: 1.0 },
    { x: -0.4, y: 1.4, z: -2.2, r: 1.25 },
    { x: 0.4, y: 0.8, z: -5.4, r: 0.9 },
  ];
  for (const s of segments) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(s.r, 10, 10), scaleMat);
    seg.position.set(s.x, s.y, s.z);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.32, s.r * 1.4, 5), finMat);
    fin.position.set(s.x, s.y + s.r * 0.95, s.z);
    g.add(seg, fin);
  }
  // Head crest & glowing eyes
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 2.6), scaleMat);
  head.position.set(0, 4.9, 2.2);
  for (const ex of [-0.55, 0.55]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), eyeMat);
    eye.position.set(ex, 5.15, 3.3);
    g.add(eye);
  }
  g.add(head);
  return g;
}

export function makeGuardianBeast(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: new THREE.Color(0x2563eb),
    emissiveIntensity: 0.65,
    roughness: 0.28,
    transparent: true,
    opacity: 0.88,
  });
  const maneMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.25, 3.1), bodyMat);
  torso.position.y = 1.9;
  const mane = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), maneMat);
  mane.position.set(0, 2.25, 1.45);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.95, 1.2), bodyMat);
  head.position.set(0, 2.35, 2.2);
  for (const lx of [-0.58, 0.58]) {
    for (const lz of [-1.15, 1.0]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.4, 0.36), bodyMat);
      leg.position.set(lx, 0.7, lz);
      g.add(leg);
    }
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.9, 6), maneMat);
  tail.position.set(0, 2.0, -2.0);
  tail.rotation.x = -0.9;
  g.add(torso, mane, head, tail);
  return g;
}

export function makeHelipadOrAirstripMarker(radius = 8): THREE.Group {
  const g = new THREE.Group();
  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 24),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.06;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.85, radius - 0.25, 24),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  const hBarL = new THREE.Mesh(new THREE.PlaneGeometry(0.65, radius * 0.85), new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide }));
  hBarL.rotation.x = -Math.PI / 2;
  hBarL.position.set(-1.6, 0.09, 0);
  const hBarR = hBarL.clone();
  hBarR.position.set(1.6, 0.09, 0);
  const hCross = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.65), new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide }));
  hCross.rotation.x = -Math.PI / 2;
  hCross.position.set(0, 0.09, 0);
  // Windsock pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.4, 6), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5 }));
  pole.position.set(radius + 1.5, 2.2, 0);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.1, 7), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 }));
  sock.rotation.z = -Math.PI / 2;
  sock.position.set(radius + 2.6, 4.2, 0);
  g.add(pad, ring, hBarL, hBarR, hCross, pole, sock);
  return g;
}

export function makeAmbientVillagerMesh(count: number, positions: Array<{ x: number; y: number; z: number; color: number }>): THREE.Group {
  const g = new THREE.Group();
  const actual = Math.min(count, positions.length);
  if (actual === 0) return g;

  const bodyGeo = new THREE.BoxGeometry(0.48, 0.85, 0.3);
  const headGeo = new THREE.SphereGeometry(0.2, 7, 7);
  const legGeo = new THREE.BoxGeometry(0.36, 0.6, 0.24);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0x6b442a, roughness: 0.8 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.9 });

  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, actual);
  const heads = new THREE.InstancedMesh(headGeo, headMat, actual);
  const legs = new THREE.InstancedMesh(legGeo, legMat, actual);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  for (let i = 0; i < actual; i++) {
    const p = positions[i];
    dummy.rotation.set(0, (i * 1.9) % (Math.PI * 2), 0);
    dummy.scale.set(1, 0.94 + (i % 3) * 0.05, 1);

    dummy.position.set(p.x, p.y + 0.3, p.z);
    dummy.updateMatrix();
    legs.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, p.y + 1.0, p.z);
    dummy.updateMatrix();
    bodies.setMatrixAt(i, dummy.matrix);
    col.setHex(p.color);
    bodies.setColorAt(i, col);

    dummy.position.set(p.x, p.y + 1.62, p.z);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
  }
  legs.computeBoundingSphere();
  bodies.computeBoundingSphere();
  heads.computeBoundingSphere();
  if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
  g.add(legs, bodies, heads);
  return g;
}
