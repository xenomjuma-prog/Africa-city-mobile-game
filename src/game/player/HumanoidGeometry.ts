import * as THREE from 'three';

/**
 * High-fidelity parametric humanoid anatomy geometry & facial texture library.
 * Builds smooth, seamless, anatomically proportioned 3D human meshes in meters:
 *   +Y = up, +Z = forward (face/toes), -X = character-left, +X = character-right (viewer convention).
 * Designed for realistic silhouettes AND lightweight mobile WebGL2 performance
 * (Mali-G57 MC2 / Helio G99 compatible).
 */

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function gauss(d: number, sigma: number): number {
  const q = d / sigma;
  return Math.exp(-0.5 * q * q);
}

function wrapAngle(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

/**
 * Evaluates a point on the continuous sculpted adult human head in local headGroup space.
 *   theta = 0 is dead-center front (+Z); theta = ±PI is rear midline (-Z).
 *   phi   = 0 is crown top (+Y); phi = PI is sub-chin/neck base (-Y).
 * Head height ≈ 0.236m (chin y ≈ -0.006, eye line y ≈ 0.114, crown y ≈ 0.230).
 */
export function evalHeadPoint(
  theta: number,
  phi: number,
  isFemale: boolean,
  out: THREE.Vector3
): THREE.Vector3 {
  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const absT = Math.abs(theta);

  // Base vertical height inside headGroup: centered around y = 0.120 (~0.252m total realistic adult head)
  const halfH = isFemale ? 0.121 : 0.126;
  let y = 0.120 + cosP * halfH;

  // Authentic adult human cranium radii (~0.74 width/height ratio so head never looks narrow/pinheaded!)
  let rx = isFemale ? 0.088 : 0.095;
  let rzFront = isFemale ? 0.100 : 0.106;
  let rzBack = isFemale ? 0.108 : 0.114;

  // Full rounded cranial dome (broad upper forehead & parietal temples — avoids conical egg-head!)
  const upperDome = gauss(phi - 0.68, 0.42);
  rx += upperDome * 0.011;
  rzFront += upperDome * 0.007;
  rzBack += upperDome * 0.008;

  // Fuller parietal width (upper rear sides) & subtle natural temple plane
  const parietal = gauss(phi - 0.96, 0.44) * smoothstep(0.42, 1.85, absT);
  rx += parietal * 0.008;
  const templeFlat = gauss(phi - 1.32, 0.22) * gauss(absT - 0.88, 0.25);
  rx -= templeFlat * 0.0038;

  // Occipital fullness in back + smooth nape tuck at lower back
  const occiput = gauss(phi - 1.35, 0.48) * smoothstep(1.3, 2.7, absT);
  rzBack += occiput * 0.011;
  const napeTuck = smoothstep(1.88, 2.68, phi) * smoothstep(0.95, 2.2, absT);
  rzBack -= napeTuck * 0.042;
  rx -= napeTuck * 0.014;

  // Balanced lower face jaw taper (strong masculine mandibular angles, soft oval feminine jaw)
  const lowerT = smoothstep(1.56, 2.82, phi);
  const jawWidthKeep = gauss(phi - 2.18, 0.25) * gauss(absT - 0.90, 0.36) * (isFemale ? 0.006 : 0.0145);
  rx = rx * (1 - lowerT * (isFemale ? 0.28 : 0.21)) + jawWidthKeep;

  // Subtle front-face flattening vs spherical curve so eyes/nose/mouth sit on a natural facial plane
  const frontMask = smoothstep(1.25, 0.25, absT) * smoothstep(0.55, 1.35, phi) * smoothstep(2.85, 2.05, phi);
  let rz = cosT >= 0 ? rzFront : rzBack;

  // Compute base elliptical coordinate
  let x = sinP * sinT * rx;
  let z = sinP * cosT * rz;

  // Smoothly flatten overly spherical forehead-to-mouth forward bulge before sculpting features
  z -= frontMask * 0.005;

  // Full balanced chin & mandibular line
  const chinProj = gauss(phi - 2.52, 0.24) * gauss(theta, isFemale ? 0.42 : 0.52);
  z += chinProj * (isFemale ? 0.020 : 0.025);
  y -= chinProj * 0.0055;
  const jawShelf = gauss(phi - 2.34, 0.23) * smoothstep(1.38, 0.30, absT) * smoothstep(0.08, 0.48, absT);
  z += jawShelf * (isFemale ? 0.011 : 0.0155);
  x += Math.sign(sinT) * jawShelf * (isFemale ? 0.0035 : 0.0078);

  // Under-chin tuck seamlessly above neck
  const subMental = smoothstep(2.68, 3.05, phi) * smoothstep(1.4, 0.0, absT);
  y += subMental * 0.009;

  // Natural broad forehead plane
  const foreheadSlope = gauss(phi - 0.84, 0.32) * smoothstep(1.05, 0.0, absT);
  z += foreheadSlope * 0.0065;

  // Gentle supraorbital brow arch
  const browPhi = 1.31 + Math.min(0.045, Math.pow(absT / 0.62, 2) * 0.032);
  const browArch = gauss(phi - browPhi, 0.082) * smoothstep(0.76, 0.14, absT);
  const glabellaDip = gauss(theta, 0.10) * gauss(phi - 1.35, 0.06);
  z += browArch * (isFemale ? 0.0042 : 0.0072) - glabellaDip * 0.0018;

  // Recessed orbital eye sockets (wider realistic inter-pupillary spacing: theta = ±0.39)
  const eyeCenterT = 0.39;
  const eyeCenterP = 1.505;
  const eyeSocket =
    (gauss(theta - eyeCenterT, 0.16) + gauss(theta + eyeCenterT, 0.16)) *
    gauss(phi - eyeCenterP, 0.125);
  z -= eyeSocket * 0.0105;

  // Broad natural zygomatic cheekbones (smooth facial planes, zero protruding balls!)
  const cheek =
    (gauss(theta - 0.62, 0.27) + gauss(theta + 0.62, 0.27)) *
    gauss(phi - 1.73, 0.19);
  z += cheek * (isFemale ? 0.0072 : 0.0064);
  x += Math.sign(sinT) * cheek * 0.0052;

  // Gentle sub-malar cheek contour
  const hollow =
    (gauss(theta - 0.62, 0.22) + gauss(theta + 0.62, 0.22)) *
    gauss(phi - 2.09, 0.18);
  z -= hollow * (isFemale ? 0.0015 : 0.0026);
  x -= Math.sign(sinT) * hollow * 0.0018;

  // Natural continuous East African nose: smooth bridge -> rounded soft tip -> balanced alar wings
  const radix = gauss(phi - 1.49, 0.08) * gauss(theta, 0.095);
  const bridge =
    smoothstep(1.38, 1.62, phi) *
    smoothstep(1.94, 1.72, phi) *
    gauss(theta, 0.105 + (phi - 1.48) * 0.055);
  const noseTip = gauss(phi - 1.84, 0.098) * gauss(theta, 0.155);
  const alarWings =
    (gauss(theta - 0.178, 0.082) + gauss(theta + 0.178, 0.082)) *
    gauss(phi - 1.885, 0.072);
  const underNose = gauss(phi - 1.97, 0.036) * gauss(theta, 0.18);
  const nostrilPinch =
    (gauss(theta - 0.11, 0.034) + gauss(theta + 0.11, 0.034)) *
    gauss(phi - 1.955, 0.028);

  z += radix * 0.0045 + bridge * 0.0115 + noseTip * 0.0168 + alarWings * 0.0122 - underNose * 0.0032 - nostrilPinch * 0.0034;
  y -= noseTip * 0.0032 + alarWings * 0.0016;

  // Subtle concave philtrum groove between nose & Cupid's bow
  const philtrum = gauss(phi - 2.05, 0.052) * gauss(theta, 0.048);
  z -= philtrum * 0.002;

  // Muzzle / dental arch fullness so lips rest naturally on curved oral barrel
  const muzzle = gauss(phi - 2.21, 0.22) * gauss(theta, 0.40);
  z += muzzle * 0.0092;

  // Sculpted full lips (Cupid's bow upper + full warm lower + crisp parting groove)
  const lipWidth = isFemale ? 0.258 : 0.278;
  const lipEnv = smoothstep(lipWidth + 0.07, lipWidth - 0.06, absT);
  const cupidsDip = gauss(theta, 0.06) * 0.015 - (gauss(theta - 0.09, 0.055) + gauss(theta + 0.09, 0.055)) * 0.008;
  const upperLipPhi = 2.142 + cupidsDip + Math.pow(absT / lipWidth, 2) * 0.024;
  const upperLip = gauss(phi - upperLipPhi, 0.040) * lipEnv;
  const lipSeamPhi = 2.196 + Math.pow(absT / lipWidth, 2) * 0.008;
  const lipSeam = gauss(phi - lipSeamPhi, 0.016) * lipEnv;
  const lowerLipPhi = 2.260 - Math.pow(absT / lipWidth, 2) * 0.015;
  const lowerLip = gauss(phi - lowerLipPhi, 0.048) * smoothstep(lipWidth + 0.04, lipWidth - 0.08, absT);
  const mentolabialFold = gauss(phi - 2.375, 0.042) * gauss(theta, 0.24);

  z += upperLip * 0.0112 + lowerLip * 0.0128 - lipSeam * 0.0046 - mentolabialFold * 0.0038;

  // Slight inward tuck at mouth corners (oral commissures)
  const corners =
    (gauss(theta - lipWidth * 0.92, 0.055) + gauss(theta + lipWidth * 0.92, 0.055)) *
    gauss(phi - 2.205, 0.042);
  z -= corners * 0.0028;

  // Narrow base toward neck connection smoothly
  const neckBlend = smoothstep(2.74, Math.PI, phi);
  x *= 1 - neckBlend * 0.24;
  z = z * (1 - neckBlend * 0.28) - neckBlend * 0.006;

  return out.set(x, y, z);
}

/**
 * Computes outward smooth normal at (theta, phi) via central differences on evalHeadPoint.
 */
function evalHeadNormal(theta: number, phi: number, isFemale: boolean, out: THREE.Vector3): THREE.Vector3 {
  const eps = 0.015;
  const p0 = evalHeadPoint(theta, Math.max(0.01, phi - eps), isFemale, new THREE.Vector3());
  const p1 = evalHeadPoint(theta, Math.min(Math.PI - 0.01, phi + eps), isFemale, new THREE.Vector3());
  const pL = evalHeadPoint(theta - eps, phi, isFemale, new THREE.Vector3());
  const pR = evalHeadPoint(theta + eps, phi, isFemale, new THREE.Vector3());
  const dPhi = p1.sub(p0);
  const dTheta = pR.sub(pL);
  out.crossVectors(dPhi, dTheta);
  if (out.lengthSq() < 1e-10) out.set(0, phi < Math.PI * 0.5 ? 1 : -1, 0);
  return out.normalize();
}

/**
 * Generates a single continuous high-detail sculpted adult head BufferGeometry.
 * Zero seams across the face; seam at rear midline (theta = ±PI) has welded smooth normals.
 */
export function createSculptedHeadGeometry(isFemale: boolean, segU = 44, segV = 34): THREE.BufferGeometry {
  const cols = segU + 1;
  const rows = segV + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];
  const p = new THREE.Vector3();

  for (let j = 0; j < rows; j++) {
    const v = j / segV;
    const phi = Math.max(0.002, Math.min(Math.PI - 0.002, v * Math.PI));
    for (let i = 0; i < cols; i++) {
      const u = i / segU;
      const theta = (u - 0.5) * Math.PI * 2;
      evalHeadPoint(theta, phi, isFemale, p);
      const idx = (j * cols + i) * 3;
      positions[idx] = p.x;
      positions[idx + 1] = p.y;
      positions[idx + 2] = p.z;
      const uvIdx = (j * cols + i) * 2;
      uvs[uvIdx] = u;
      uvs[uvIdx + 1] = 1 - v;
    }
  }

  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      if (j > 0) indices.push(a, c, b);
      if (j < segV - 1) indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Weld normals along rear midline seam (i=0 and i=segU) for flawless shading
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  for (let j = 0; j < rows; j++) {
    const i0 = j * cols;
    const i1 = j * cols + segU;
    const nx = norm.getX(i0) + norm.getX(i1);
    const ny = norm.getY(i0) + norm.getY(i1);
    const nz = norm.getZ(i0) + norm.getZ(i1);
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i0, nx / len, ny / len, nz / len);
    norm.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  norm.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds a conformal surface-offset shell from evalHeadPoint (for fade hair, cornrows, scalp base,
 * groomed beards, and curved mustaches). Guaranteed zero Z-fighting against the head mesh!
 */
export function createHeadConformalShell(
  isFemale: boolean,
  segU: number,
  segV: number,
  phiMin: number,
  phiMax: number,
  thetaMin: number,
  thetaMax: number,
  offsetFn: (theta: number, phi: number) => number
): THREE.BufferGeometry {
  const cols = segU + 1;
  const rows = segV + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let j = 0; j < rows; j++) {
    const tv = j / segV;
    const phi = THREE.MathUtils.lerp(phiMin, phiMax, tv);
    for (let i = 0; i < cols; i++) {
      const tu = i / segU;
      const theta = THREE.MathUtils.lerp(thetaMin, thetaMax, tu);
      evalHeadPoint(theta, phi, isFemale, p);
      evalHeadNormal(theta, phi, isFemale, n);
      const off = offsetFn(theta, phi);
      p.addScaledVector(n, off);
      const idx = (j * cols + i) * 3;
      positions[idx] = p.x;
      positions[idx + 1] = p.y;
      positions[idx + 2] = p.z;
      const uvIdx = (j * cols + i) * 2;
      uvs[uvIdx] = tu;
      uvs[uvIdx + 1] = 1 - tv;
    }
  }

  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Generates a realistic organic multi-harmonic sculpted Afro dome (zero stuck-on sphere balls).
 */
export function createOrganicAfroGeometry(radius = 0.145, segU = 28, segV = 20): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, segU, segV);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, y, z) || 1;
    const nx = x / r, ny = y / r, nz = z / r;
    const curl =
      Math.sin(nx * 19 + ny * 13) * Math.cos(nz * 17 - nx * 11) * 0.0085 +
      Math.sin(ny * 29 + nz * 23) * 0.0045;
    // Slightly taller & fuller at crown and rear, tucked cleanly above front face
    const crownLift = ny > 0 ? 1.04 : 0.86;
    const frontCarve = nz > 0.45 && ny < 0.15 ? 0.72 : 1.0;
    const scale = (1 + curl / radius) * frontCarve;
    pos.setXYZ(i, x * scale * 1.04, y * scale * crownLift, z * scale * 0.98);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Generates a sculpted anatomical outer ear (helix rim, concha hollow, earlobe).
 * Authored for side = +1 (+X side of head), mirrored automatically for side = -1.
 */
export function createSculptedEarGeometry(side: -1 | 1): THREE.BufferGeometry {
  const segU = 12;
  const segV = 14;
  const geo = new THREE.SphereGeometry(0.022, segU, segV);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const ny = y / 0.022;
    const nz = z / 0.022;
    // Tall kidney/C-shape ear silhouette (wider at top helix, tapered earlobe at bottom)
    const widthScale = 0.78 + smoothstep(-0.9, 0.65, ny) * 0.34;
    z *= widthScale * 0.82;
    // Slight backward sweep of top helix
    z -= ny * 0.0045;
    y *= 1.38;
    // Flatten thickness along X and carve hollow concha bowl on outer face
    x *= 0.36;
    const isOuter = x * side > 0;
    if (isOuter) {
      const radial = Math.hypot(ny * 0.85, (nz - 0.12) * 1.15);
      const helixRim = gauss(radial - 0.78, 0.22) * smoothstep(-0.85, -0.1, ny);
      const conchaBowl = gauss(radial - 0.18, 0.38);
      x += side * (helixRim * 0.0045 - conchaBowl * 0.0042);
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Generates a cohesive 512x256 procedural facial albedo texture mapped directly onto
 * createSculptedHeadGeometry UVs (u=0.5 front center, v=1 top crown, v=0 chin base).
 * Paints natural equatorial skin undertones, orbital AO, nostril interiors, two-tone lips,
 * realistic feathered eyebrows, hairline taper, and barber skin-fade gradient.
 */
export function createFaceTexture(
  skinHex: string,
  hairHex: string,
  hairStyle: string,
  isFemale: boolean,
  hasStubble: boolean
): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // IMPORTANT: THREE.Color stores linear RGB internally; convert back to sRGB when painting a 2D CanvasTexture
  // with tex.colorSpace = THREE.SRGBColorSpace so face skin matches MeshPhysicalMaterial neck/arms 1:1 (no double gamma)!
  const base = new THREE.Color(skinHex);
  const hair = new THREE.Color(hairHex);
  const srgbTmp = { r: 0, g: 0, b: 0 };

  const rgba = (c: THREE.Color, a: number) => {
    c.getRGB(srgbTmp, THREE.SRGBColorSpace);
    return `rgba(${Math.round(Math.min(1, Math.max(0, srgbTmp.r)) * 255)},${Math.round(
      Math.min(1, Math.max(0, srgbTmp.g)) * 255
    )},${Math.round(Math.min(1, Math.max(0, srgbTmp.b)) * 255)},${a})`;
  };

  const toXY = (theta: number, phi: number): [number, number] => [
    (theta / (Math.PI * 2) + 0.5) * W,
    (phi / Math.PI) * H,
  ];

  // Base skin fill (exact sRGB match to appearance.skinColor)
  ctx.fillStyle = rgba(base, 1);
  ctx.fillRect(0, 0, W, H);

  // Warm forehead/nose-bridge specular undertone & gentle cheek warmth
  const warmHighlight = base.clone().lerp(new THREE.Color(0xdca27c), 0.14);
  const cheekWarm = base.clone().lerp(new THREE.Color(0x9e3f35), isFemale ? 0.16 : 0.09);
  const shadowAO = base.clone().multiplyScalar(0.62);
  const deepAO = base.clone().multiplyScalar(0.32);

  const softSpot = (theta: number, phi: number, radX: number, radY: number, color: THREE.Color, alpha: number) => {
    const [cx, cy] = toXY(theta, phi);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(radX, radY);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, rgba(color, alpha));
    g.addColorStop(0.55, rgba(color, alpha * 0.42));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Forehead, nose bridge, chin sunlit warmth
  softSpot(0, 1.05, 48, 22, warmHighlight, 0.34);
  softSpot(0, 1.72, 12, 22, warmHighlight, 0.36);
  softSpot(0, 2.52, 22, 12, warmHighlight, 0.25);

  // Natural warm blush over cheekbones
  softSpot(-0.54, 1.73, 28, 16, cheekWarm, 0.38);
  softSpot(0.54, 1.73, 28, 16, cheekWarm, 0.38);

  // Subtle orbital eye-socket & under-brow AO shading (aligned to theta = ±0.39)
  softSpot(-0.39, 1.49, 21, 13, shadowAO, 0.34);
  softSpot(0.39, 1.49, 21, 13, shadowAO, 0.34);
  // Subtle lower eyelid crease
  softSpot(-0.39, 1.59, 14, 4, shadowAO, 0.22);
  softSpot(0.39, 1.59, 14, 4, shadowAO, 0.22);

  // Under-nose septum shadow & shaded nostril hollows
  softSpot(0, 1.97, 16, 5, shadowAO, 0.36);
  softSpot(-0.115, 1.955, 5.4, 3.2, deepAO, 0.72);
  softSpot(0.115, 1.955, 5.4, 3.2, deepAO, 0.72);
  // Alar nose crease sides
  softSpot(-0.205, 1.88, 5, 8, shadowAO, 0.25);
  softSpot(0.205, 1.88, 5, 8, shadowAO, 0.25);
  // Subtle philtrum depression
  softSpot(0, 2.05, 4.5, 6, shadowAO, 0.16);

  // Subtle under-lip mentolabial shadow & gentle under-jaw neck transition AO
  softSpot(0, 2.375, 18, 5.5, shadowAO, 0.28);
  const jawGrad = ctx.createLinearGradient(0, H * 0.87, 0, H);
  jawGrad.addColorStop(0, rgba(shadowAO, 0));
  jawGrad.addColorStop(1, rgba(shadowAO, 0.26));
  ctx.fillStyle = jawGrad;
  ctx.fillRect(0, H * 0.87, W, H * 0.13);

  // Two-tone natural East African lips (richer deeper upper lip, warmer rose-umber lower lip)
  const upperLipCol = base.clone().multiplyScalar(0.56).lerp(new THREE.Color(0x4b1f1c), isFemale ? 0.52 : 0.34);
  const lowerLipCol = base.clone().multiplyScalar(0.84).lerp(new THREE.Color(0x9a4640), isFemale ? 0.56 : 0.36);
  const lipWidthPx = (isFemale ? 0.258 : 0.278) / (Math.PI * 2) * W;
  const [mx, my] = toXY(0, 2.196);

  // Upper lip with Cupid's bow
  ctx.fillStyle = rgba(upperLipCol, 0.88);
  ctx.beginPath();
  ctx.moveTo(mx - lipWidthPx, my);
  ctx.quadraticCurveTo(mx - lipWidthPx * 0.5, my - 5.2, mx - lipWidthPx * 0.18, my - 4.2);
  ctx.quadraticCurveTo(mx, my - 2.6, mx + lipWidthPx * 0.18, my - 4.2);
  ctx.quadraticCurveTo(mx + lipWidthPx * 0.5, my - 5.2, mx + lipWidthPx, my);
  ctx.quadraticCurveTo(mx, my + 0.8, mx - lipWidthPx, my);
  ctx.fill();

  // Lower lip (slightly fuller & warmer)
  ctx.fillStyle = rgba(lowerLipCol, 0.88);
  ctx.beginPath();
  ctx.moveTo(mx - lipWidthPx * 0.94, my);
  ctx.quadraticCurveTo(mx, my + 0.8, mx + lipWidthPx * 0.94, my);
  ctx.quadraticCurveTo(mx + lipWidthPx * 0.45, my + 6.4, mx, my + 6.8);
  ctx.quadraticCurveTo(mx - lipWidthPx * 0.45, my + 6.4, mx - lipWidthPx * 0.94, my);
  ctx.fill();

  // Soft lower-lip highlight & crisp oral parting seam
  softSpot(0, 2.255, lipWidthPx * 0.48, 2.1, new THREE.Color(0xe6b8a8), isFemale ? 0.32 : 0.15);
  ctx.strokeStyle = rgba(deepAO, 0.72);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(mx - lipWidthPx * 0.96, my + 0.1);
  ctx.quadraticCurveTo(mx, my + 0.9, mx + lipWidthPx * 0.96, my + 0.1);
  ctx.stroke();

  // Smooth feathered hairline & barber skin-fade gradient (zero sawtooth geometry clipping!)
  const scalpCol = hair.clone();
  for (let px = 0; px < W; px += 2) {
    const theta = (px / W - 0.5) * Math.PI * 2;
    const absT = Math.abs(theta);
    // Clean barber hairline in front, wrapping gently into sideburns near ears & down back nape
    let edgePhi = 0.86;
    if (absT > 0.62 && absT < 1.38) {
      // Temple recess & crisp sideburn drop
      const sb = gauss(absT - 1.15, 0.14);
      edgePhi = 0.88 + sb * 0.62;
    } else if (absT >= 1.38) {
      // Sweeps down behind ears to nape of neck
      edgePhi = 1.1 + smoothstep(1.38, 2.35, absT) * 0.96;
    }
    const edgeY = (edgePhi / Math.PI) * H;
    if (hairStyle === 'fade') {
      // Smooth high/mid barber skin-fade gradient (dark dense crown tapering into skin)
      const fadeSpan = absT < 0.72 ? 5 : 28;
      const g = ctx.createLinearGradient(0, Math.max(0, edgeY - fadeSpan), 0, edgeY + 6);
      g.addColorStop(0, rgba(scalpCol, 0.94));
      g.addColorStop(0.55, rgba(scalpCol, 0.45));
      g.addColorStop(1, rgba(scalpCol, 0));
      ctx.fillStyle = g;
      ctx.fillRect(px, 0, 2, edgeY + 6);
    } else if (hairStyle === 'cornrows') {
      const g = ctx.createLinearGradient(0, Math.max(0, edgeY - 6), 0, edgeY + 4);
      g.addColorStop(0, rgba(scalpCol, 0.38));
      g.addColorStop(1, rgba(scalpCol, 0));
      ctx.fillStyle = g;
      ctx.fillRect(px, 0, 2, edgeY + 4);
    } else {
      const g = ctx.createLinearGradient(0, Math.max(0, edgeY - 8), 0, edgeY + 3);
      g.addColorStop(0, rgba(scalpCol, 0.85));
      g.addColorStop(1, rgba(scalpCol, 0));
      ctx.fillStyle = g;
      ctx.fillRect(px, 0, 2, edgeY + 3);
    }
  }

  // Optional soft facial hair stubble along jaw & upper lip
  if (hasStubble) {
    softSpot(0, 2.48, 62, 22, hair, 0.24);
    softSpot(0, 2.08, 24, 5, hair, 0.22);
  }

  // Natural feathered eyebrows with micro-hair strokes (confident lower horizontal arch)
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.strokeStyle = rgba(hair, isFemale ? 0.82 : 0.90);
    ctx.lineCap = 'round';
    for (let k = 0; k < 18; k++) {
      const t = k / 17;
      const bTheta = s * (0.19 + t * 0.39);
      const arch = Math.sin(t * Math.PI) * (isFemale ? -0.028 : -0.012);
      const tailDrop = t > 0.72 ? (t - 0.72) * 0.045 : 0;
      const bPhi = 1.332 + arch + tailDrop;
      const [bx, by] = toXY(bTheta, bPhi);
      ctx.lineWidth = (isFemale ? 1.5 : 2.3) * (1 - t * 0.40);
      ctx.beginPath();
      ctx.moveTo(bx - s * 1.4, by + 1.0);
      ctx.lineTo(bx + s * 1.8, by - 1.0);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Subtle micro skin-tone grain so skin never reads as flat plastic
  for (let i = 0; i < 1600; i++) {
    const gx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const gy = (Math.sin(i * 78.233) * 24634.6345) % 1;
    const x = Math.abs(gx) * W;
    const y = Math.abs(gy) * H;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,215,0.032)' : 'rgba(20,10,5,0.036)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

let sharedEyeTex: THREE.CanvasTexture | null = null;

/**
 * Shared 128x128 radial iris/sclera eye texture mapped cleanly on front of eyeball (+Z pole).
 */
export function getSharedEyeTexture(): THREE.CanvasTexture {
  if (sharedEyeTex) return sharedEyeTex;
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const half = S / 2;

  // Natural slightly warm ivory sclera with soft outer shading
  const sg = ctx.createRadialGradient(half, half, S * 0.14, half, half, half);
  sg.addColorStop(0, '#f5f2eb');
  sg.addColorStop(0.68, '#ebe4d9');
  sg.addColorStop(1, '#c9b8ac');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, S, S);

  // Dark limbal ring
  ctx.fillStyle = '#1d110a';
  ctx.beginPath();
  ctx.arc(half, half, S * 0.255, 0, Math.PI * 2);
  ctx.fill();

  // Warm deep espresso-amber iris with subtle radial striations
  const ig = ctx.createRadialGradient(half - 2, half - 2, S * 0.04, half, half, S * 0.235);
  ig.addColorStop(0, '#5a351e');
  ig.addColorStop(0.55, '#3b2112');
  ig.addColorStop(1, '#1f1109');
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.arc(half, half, S * 0.232, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(130,82,48,0.28)';
  ctx.lineWidth = 1;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(half + Math.cos(a) * S * 0.1, half + Math.sin(a) * S * 0.1);
    ctx.lineTo(half + Math.cos(a) * S * 0.215, half + Math.sin(a) * S * 0.215);
    ctx.stroke();
  }

  // Deep glossy pupil
  ctx.fillStyle = '#070606';
  ctx.beginPath();
  ctx.arc(half, half, S * 0.118, 0, Math.PI * 2);
  ctx.fill();

  // Crisp studio/sky catchlight highlight
  ctx.fillStyle = 'rgba(255,252,245,0.92)';
  ctx.beginPath();
  ctx.arc(half + S * 0.065, half - S * 0.065, S * 0.042, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(210,232,255,0.45)';
  ctx.beginPath();
  ctx.arc(half - S * 0.055, half + S * 0.06, S * 0.02, 0, Math.PI * 2);
  ctx.fill();

  sharedEyeTex = new THREE.CanvasTexture(c);
  sharedEyeTex.colorSpace = THREE.SRGBColorSpace;
  sharedEyeTex.needsUpdate = true;
  return sharedEyeTex;
}

/**
 * Helper for multi-station harmonic anatomical lofts with optional linear-blend bone skinning weights.
 */
interface LoftStation {
  y: number;
  rx: number;
  rzFront: number;
  rzBack: number;
  zOffset?: number;
  xOffset?: number;
  /** Optional custom radial modifier(theta) -> [dx, dz] in local station space */
  sculpt?: (theta: number) => [number, number];
  /** Optional 2-bone skin weight: [boneA, weightA, boneB, weightB] */
  skin?: [number, number, number, number];
  vCoord?: number;
}

function buildAnatomicalLoft(
  stations: LoftStation[],
  segU: number,
  capBottom = true,
  capTop = true
): THREE.BufferGeometry {
  const rows = stations.length;
  const cols = segU + 1;
  const useSkin = Boolean(stations[0].skin);

  const posArr: number[] = [];
  const uvArr: number[] = [];
  const skinIdxArr: number[] = [];
  const skinWgtArr: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j < rows; j++) {
    const st = stations[j];
    const v = st.vCoord ?? j / Math.max(1, rows - 1);
    const xOff = st.xOffset ?? 0;
    const zOff = st.zOffset ?? 0;
    for (let i = 0; i < cols; i++) {
      const u = i / segU;
      const theta = (u - 0.5) * Math.PI * 2; // 0 = front (+Z)
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const rz = cosT >= 0 ? st.rzFront : st.rzBack;
      let px = xOff + sinT * st.rx;
      let pz = zOff + cosT * rz;
      if (st.sculpt) {
        const [sx, sz] = st.sculpt(theta);
        px += sx;
        pz += sz;
      }
      posArr.push(px, st.y, pz);
      uvArr.push(u, v);
      if (useSkin) {
        const sk = st.skin!;
        skinIdxArr.push(sk[0], sk[2], 0, 0);
        skinWgtArr.push(sk[1], sk[3], 0, 0);
      }
    }
  }

  // Note: stations go bottom -> top (y increases with j), so +j is +Y, +i at theta=0 is +X.
  // Outward normal (+Z) = (+X) x (+Y) = (b - a) x (c - a) -> CCW (a, b, c) and (b, d, c)!
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  if (capBottom) {
    const st = stations[0];
    const centerIdx = posArr.length / 3;
    posArr.push(st.xOffset ?? 0, st.y, st.zOffset ?? 0);
    uvArr.push(0.5, 0);
    if (useSkin) {
      const sk = st.skin!;
      skinIdxArr.push(sk[0], sk[2], 0, 0);
      skinWgtArr.push(sk[1], sk[3], 0, 0);
    }
    for (let i = 0; i < segU; i++) {
      indices.push(centerIdx, i + 1, i);
    }
  }

  if (capTop) {
    const st = stations[rows - 1];
    const baseRow = (rows - 1) * cols;
    const centerIdx = posArr.length / 3;
    posArr.push(st.xOffset ?? 0, st.y, st.zOffset ?? 0);
    uvArr.push(0.5, 1);
    if (useSkin) {
      const sk = st.skin!;
      skinIdxArr.push(sk[0], sk[2], 0, 0);
      skinWgtArr.push(sk[1], sk[3], 0, 0);
    }
    for (let i = 0; i < segU; i++) {
      indices.push(centerIdx, baseRow + i, baseRow + i + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  if (useSkin) {
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdxArr, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWgtArr, 4));
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Weld rear seam normals (i=0 and i=segU)
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  for (let j = 0; j < rows; j++) {
    const i0 = j * cols;
    const i1 = j * cols + segU;
    const nx = norm.getX(i0) + norm.getX(i1);
    const ny = norm.getY(i0) + norm.getY(i1);
    const nz = norm.getZ(i0) + norm.getZ(i1);
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i0, nx / len, ny / len, nz / len);
    norm.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  norm.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Generates a continuous sculpted anatomical torso shirt/jacket SkinnedMesh geometry.
 * Local space origin y=0 is hip pivot (world 0.915m). Top meets neck collar at y=0.565m (world 1.48m).
 * Bone indices: 0 = hips, 1 = spine (y=0.085), 2 = chest (y=0.26).
 * Includes authentic side-profile S-curve, pectorals/bust, waist taper, shoulder blades & spine groove!
 */
export function createSculptedTorsoGeometry(
  isFemale: boolean,
  segU = 28,
  skinned = true
): THREE.BufferGeometry {
  const s = isFemale ? 0.87 : 1.0;
  // Raw stations from shirt hem (y=0.04) up through waist, ribcage, chest, shoulders, trapezius, collar
  const specs: Array<[number, number, number, number, number]> = isFemale
    ? [
        // [y, rx, rzFront, rzBack, zOff]
        [0.035, 0.162, 0.104, 0.118, -0.004],
        [0.075, 0.149, 0.098, 0.108, -0.001],
        [0.125, 0.132, 0.092, 0.094, 0.004],  // high narrow waist + lumbar hollow
        [0.180, 0.138, 0.098, 0.095, 0.004],
        [0.235, 0.151, 0.109, 0.101, 0.001],
        [0.295, 0.160, 0.126, 0.108, -0.002], // natural bust & mid-back
        [0.355, 0.168, 0.130, 0.112, -0.004], // upper chest & scapulae
        [0.415, 0.178, 0.114, 0.109, -0.004], // axillary / upper chest breadth
        [0.468, 0.194, 0.100, 0.098, -0.004], // smooth rounded shoulder transition
        [0.504, 0.168, 0.088, 0.088, -0.004], // trapezius slope starts
        [0.534, 0.120, 0.075, 0.077, -0.004], // trapezius taper
        [0.558, 0.076, 0.066, 0.068, -0.003], // collar base
        [0.580, 0.064, 0.058, 0.060, -0.002], // collar rim
      ]
    : [
        [0.035, 0.162, 0.111, 0.114, -0.002], // lower hem
        [0.075, 0.158, 0.109, 0.109, 0.001],
        [0.125, 0.154, 0.108, 0.102, 0.005],  // waist + lumbar hollow
        [0.185, 0.161, 0.114, 0.106, 0.004],  // obliques
        [0.245, 0.173, 0.122, 0.112, 0.002],  // lower ribcage
        [0.310, 0.187, 0.131, 0.118, -0.001], // lower pectorals & lats
        [0.375, 0.200, 0.136, 0.123, -0.003], // full athletic chest & scapulae
        [0.432, 0.214, 0.126, 0.119, -0.004], // shoulder breadth (clean 2.25x head ratio!)
        [0.482, 0.218, 0.110, 0.106, -0.004], // continuous shoulder dome transition
        [0.516, 0.184, 0.096, 0.094, -0.004], // trapezius slope
        [0.544, 0.128, 0.081, 0.082, -0.003], // upper trapezius
        [0.568, 0.082, 0.071, 0.072, -0.002], // collar base
        [0.588, 0.070, 0.064, 0.065, -0.001], // collar rim
      ];

  const stations: LoftStation[] = specs.map(([y, rx, rzFront, rzBack, zOff]) => {
    const tNorm = (y - 0.035) / (0.588 - 0.035);
    // Smooth 3-bone spine skinning weights: hips(0) -> spine(1) -> chest(2)
    let skin: [number, number, number, number] | undefined;
    if (skinned) {
      if (y < 0.22) {
        const w1 = smoothstep(0.05, 0.21, y);
        skin = [0, 1 - w1, 1, w1];
      } else {
        const w2 = smoothstep(0.20, 0.38, y);
        skin = [1, 1 - w2, 2, w2];
      }
    }
    return {
      y,
      rx,
      rzFront,
      rzBack,
      zOffset: zOff,
      vCoord: tNorm,
      skin,
      sculpt: (theta: number): [number, number] => {
        const absT = Math.abs(theta);
        const rearDist = Math.abs(wrapAngle(theta - Math.PI));
        let dz = 0;
        let dx = 0;
        // Subtle vertical spine groove on the rear!
        const spineBand = smoothstep(0.08, 0.20, y) * smoothstep(0.51, 0.39, y);
        dz += gauss(rearDist, 0.22) * spineBand * 0.0085;
        // Subtle shoulder blades (scapulae) on upper rear back
        const scapBand = gauss(y - 0.395, 0.075);
        dz -= (gauss(rearDist - 0.56, 0.28)) * scapBand * 0.0075 * s;
        // Front pectoral / bust contour & subtle sternum valley
        if (isFemale) {
          const bustBand = gauss(y - 0.325, 0.058);
          dz += (gauss(theta - 0.38, 0.24) + gauss(theta + 0.38, 0.24)) * bustBand * 0.019;
          dz -= gauss(theta, 0.14) * bustBand * 0.007;
        } else {
          const pecBand = gauss(y - 0.365, 0.062);
          dz += (gauss(theta - 0.42, 0.28) + gauss(theta + 0.42, 0.28)) * pecBand * 0.011;
          dz -= gauss(theta, 0.14) * pecBand * 0.004;
        }
        // Soft natural shirt-side squaring vs rigid cylinder (subtle fabric drape)
        const flank = gauss(absT - Math.PI * 0.5, 0.35);
        dx += Math.sign(Math.sin(theta)) * flank * 0.004 * smoothstep(0.15, 0.42, y);
        return [dx, dz];
      },
    };
  });

  return buildAnatomicalLoft(stations, segU, true, true);
}

/**
 * Generates a contoured pelvis/hips trouser base geometry with sculpted rear glutes.
 * Local origin y=0 is hip pivot (world 0.915m).
 */
export function createSculptedPelvisGeometry(isFemale: boolean, segU = 24): THREE.BufferGeometry {
  const specs: Array<[number, number, number, number, number]> = isFemale
    ? [
        [-0.078, 0.072, 0.072, 0.078, -0.004], // tucked smoothly between upper thighs
        [-0.044, 0.146, 0.095, 0.122, -0.005],
        [-0.004, 0.171, 0.100, 0.134, -0.004], // sculpted gluteal peak
        [0.044,  0.164, 0.101, 0.119, -0.003],
        [0.088,  0.148, 0.097, 0.105, -0.001],
      ]
    : [
        [-0.078, 0.074, 0.076, 0.080, -0.003], // tucked smoothly between upper thighs
        [-0.042, 0.146, 0.097, 0.114, -0.004],
        [0.000,  0.163, 0.102, 0.124, -0.003], // natural athletic glutes
        [0.046,  0.162, 0.106, 0.116, -0.002],
        [0.088,  0.157, 0.106, 0.108, 0.0],
      ];

  const stations: LoftStation[] = specs.map(([y, rx, rzFront, rzBack, zOff]) => ({
    y,
    rx,
    rzFront,
    rzBack,
    zOffset: zOff,
    sculpt: (theta) => {
      const rearDist = Math.abs(wrapAngle(theta - Math.PI));
      const gluteBand = gauss(y + 0.035, 0.048);
      // Subtle center gluteal cleft
      const cleft = gauss(rearDist, 0.18) * gluteBand * (isFemale ? 0.013 : 0.009);
      const cheek = gauss(rearDist - 0.48, 0.28) * gluteBand * (isFemale ? 0.008 : 0.005);
      return [0, cleft - cheek];
    },
  }));
  return buildAnatomicalLoft(stations, segU, true, true);
}

/**
 * Generates a continuous sculpted anatomical neck with sternocleidomastoid taper & trapezius flare.
 * Local origin y=0 is torso base; neck sits from y=0.535 up to y=0.655 (head pivot is y=0.630).
 */
export function createSculptedNeckGeometry(isFemale: boolean, segU = 18): THREE.BufferGeometry {
  const s = isFemale ? 0.87 : 1.0;
  const specs: Array<[number, number, number, number, number]> = [
    [0.0, 0.072 * s, 0.062 * s, 0.066 * s, -0.002],   // clavicle/trap flare
    [0.028, 0.056 * s, 0.052 * s, 0.056 * s, -0.003], // lower neck
    [0.068, 0.051 * s, 0.050 * s, 0.052 * s, -0.001], // mid neck
    [0.105, 0.052 * s, 0.053 * s, 0.053 * s, 0.002],  // upper neck into skull base
    [0.130, 0.055 * s, 0.056 * s, 0.054 * s, 0.004],  // tucked inside jaw/skull
  ];
  const stations: LoftStation[] = specs.map(([y, rx, rzF, rzB, zOff]) => ({
    y,
    rx,
    rzFront: rzF,
    rzBack: rzB,
    zOffset: zOff,
    sculpt: (theta) => {
      if (isFemale) return [0, 0];
      // Subtle Adam's apple (thyroid cartilage)
      const adams = gauss(y - 0.072, 0.014) * gauss(theta, 0.24) * 0.0032;
      return [0, adams];
    },
  }));
  return buildAnatomicalLoft(stations, segU, false, true);
}

/**
 * Generates a continuous sculpted SkinnedMesh arm (deltoid -> biceps/triceps -> elbow -> forearm -> wrist).
 * Local space origin (0,0,0) is shoulder joint pivot. Extends downward along -Y to -(upperLen + foreLen).
 * Bone indices: 0 = shoulder, 1 = elbow (at y = -upperLen), 2 = wrist (at y = -upperLen - foreLen).
 * Split support: pass `part = 'sleeve'` or `'skin'` for crisp short-sleeve material separation with seamless overlap!
 */
export function createSculptedArmGeometry(
  isFemale: boolean,
  upperLen: number,
  foreLen: number,
  part: 'full' | 'sleeve' | 'lower_skin',
  side: -1 | 1,
  segU = 16,
  skinned = true
): THREE.BufferGeometry {
  const s = isFemale ? 0.84 : 1.0;
  const totalLen = upperLen + foreLen;

  // Profile stations from rounded deltoid dome (+0.072 tucked smoothly into trapezius) to wrist (-totalLen)
  const raw: Array<[number, number, number, number, number]> = [
    // [y, rx, rzFront, rzBack, xOff]
    [0.068 * s, 0.010 * s, 0.012 * s, 0.012 * s, -side * 0.040], // apex deeply nestled inside torso trapezius!
    [0.056 * s, 0.036 * s, 0.044 * s, 0.043 * s, -side * 0.028], // smooth rounded shoulder slope
    [0.036 * s, 0.054 * s, 0.058 * s, 0.056 * s, -side * 0.014],
    [0.006,     0.060 * s, 0.062 * s, 0.060 * s, -side * 0.002], // curved deltoid belly (zero flat shelf!)
    [-0.045,    0.056 * s, 0.058 * s, 0.057 * s, 0],
    [-0.105,    0.051 * s, 0.054 * s, 0.053 * s, 0],             // mid-sleeve / deltoid insertion
    [-0.165,    0.047 * s, 0.053 * s, 0.051 * s, 0],             // biceps / triceps swell
    [-0.218,    0.044 * s, 0.048 * s, 0.046 * s, 0],             // lower upper-arm
    [-0.262,    0.041 * s, 0.043 * s, 0.042 * s, 0],             // pre-elbow taper
    [-upperLen, 0.039 * s, 0.040 * s, 0.042 * s, 0],             // elbow joint (subtle olecranon back)
    [-upperLen - 0.048, 0.043 * s, 0.044 * s, 0.043 * s, 0],     // brachioradialis upper forearm swell!
    [-upperLen - 0.110, 0.038 * s, 0.040 * s, 0.039 * s, 0],     // mid forearm
    [-upperLen - 0.175, 0.032 * s, 0.036 * s, 0.035 * s, 0],     // distal forearm taper
    [-upperLen - 0.228, 0.0255 * s, 0.0325 * s, 0.0315 * s, 0],  // oval wrist
    [-totalLen - 0.008, 0.0225 * s, 0.0305 * s, 0.0295 * s, 0],  // smooth overlap inside palm heel!
  ];

  let filtered: typeof raw;
  const sleeveEndY = -0.175;
  if (part === 'sleeve') {
    filtered = raw
      .filter(([y]) => y >= sleeveEndY)
      .map(([y, rx, rzf, rzb, xo]) => [y, rx * 1.13, rzf * 1.13, rzb * 1.13, xo]);
    // Crisp rolled short-sleeve hem at sleeveEndY
    const endRx = 0.048 * s * 1.14;
    filtered.push([sleeveEndY - 0.008, endRx, endRx * 1.07, endRx * 1.04, 0]);
    filtered.push([sleeveEndY - 0.012, endRx * 0.87, endRx * 0.93, endRx * 0.90, 0]);
  } else if (part === 'lower_skin') {
    filtered = raw.filter(([y]) => y <= sleeveEndY + 0.045);
    filtered.unshift([sleeveEndY + 0.055, 0.047 * s, 0.051 * s, 0.050 * s, 0]);
  } else {
    // Full long sleeve (blazer/hoodie): subtle tailored cloth fullness + wrist cuff taper
    filtered = raw.map(([y, rx, rzf, rzb, xo]) => {
      const cloth = y < -totalLen + 0.025 ? 1.09 : 1.14;
      return [y, rx * cloth, rzf * cloth, rzb * cloth, xo];
    });
  }

  // Sort bottom-to-top for consistent outward CCW winding in buildAnatomicalLoft
  filtered.sort((a, b) => a[0] - b[0]);

  const stations: LoftStation[] = filtered.map(([y, rx, rzf, rzb, xo]) => {
    let skin: [number, number, number, number] | undefined;
    if (skinned) {
      // Smooth dual-bone blending across elbow (y = -upperLen, ±0.058m window)
      const wElbow = smoothstep(-upperLen + 0.058, -upperLen - 0.058, y);
      skin = [0, 1 - wElbow, 1, wElbow];
    }
    return {
      y,
      rx,
      rzFront: rzf,
      rzBack: rzb,
      xOffset: xo,
      vCoord: (y + totalLen) / (totalLen + 0.06),
      skin,
    };
  });

  return buildAnatomicalLoft(stations, segU, true, true);
}

/**
 * Generates a continuous sculpted SkinnedMesh leg (thigh quads/hamstrings -> knee -> calf -> ankle cuff).
 * Local origin (0,0,0) is hip socket pivot. Extends downward along -Y to -(thighLen + shinLen).
 * Bone indices: 0 = hip, 1 = knee (at y = -thighLen), 2 = ankle (at y = -thighLen - shinLen).
 */
export function createSculptedLegGeometry(
  isFemale: boolean,
  thighLen: number,
  shinLen: number,
  segU = 18,
  skinned = true
): THREE.BufferGeometry {
  const f = isFemale ? 0.96 : 1.0;
  const totalLen = thighLen + shinLen;

  const raw: Array<[number, number, number, number, number]> = [
    // [y, rx, rzFront, rzBack, zOff]
    [0.052,                0.088 * f, 0.094 * f, 0.100 * f, -0.003], // smoothly seated inside waist/pelvis
    [0.004,                0.094 * f, 0.099 * f, 0.106 * f, -0.003], // seamless hip-thigh blend
    [-0.048,               0.092 * f, 0.096 * f, 0.102 * f, -0.002], // upper thigh fullness
    [-0.118,               0.085 * f, 0.091 * f, 0.093 * f,  0.002], // quadriceps / hamstring swell
    [-0.215,               0.077 * f, 0.084 * f, 0.082 * f,  0.004], // mid thigh
    [-0.315,               0.069 * f, 0.074 * f, 0.072 * f,  0.003], // distal thigh taper
    [-thighLen + 0.042,    0.063 * f, 0.066 * f, 0.063 * f,  0.002], // above knee
    [-thighLen,            0.060 * f, 0.064 * f, 0.059 * f,  0.003], // patella knee joint
    [-thighLen - 0.048,    0.058 * f, 0.059 * f, 0.062 * f, -0.001], // just below knee
    [-thighLen - 0.118,    0.062 * f, 0.058 * f, 0.072 * f, -0.006], // gastrocnemius calf peak (posterior!)
    [-thighLen - 0.205,    0.057 * f, 0.055 * f, 0.065 * f, -0.005], // mid calf
    [-thighLen - 0.295,    0.050 * f, 0.050 * f, 0.053 * f, -0.002], // lower trouser taper
    [-totalLen + 0.035,    0.052 * f, 0.054 * f, 0.054 * f,  0.002], // subtle hem break
    [-totalLen + 0.012,    0.053 * f, 0.055 * f, 0.055 * f,  0.002], // trouser cuff hem
    [-totalLen + 0.006,    0.042 * f, 0.044 * f, 0.044 * f,  0.001], // inner cuff tuck
  ];

  raw.sort((a, b) => a[0] - b[0]);

  const stations: LoftStation[] = raw.map(([y, rx, rzf, rzb, zOff]) => {
    let skin: [number, number, number, number] | undefined;
    if (skinned) {
      const wKnee = smoothstep(-thighLen + 0.068, -thighLen - 0.068, y);
      skin = [0, 1 - wKnee, 1, wKnee];
    }
    return {
      y,
      rx,
      rzFront: rzf,
      rzBack: rzb,
      zOffset: zOff,
      vCoord: (y + totalLen) / (totalLen + 0.04),
      skin,
    };
  });

  return buildAnatomicalLoft(stations, segU, true, true);
}

export interface ArticulatedHandRig {
  group: THREE.Group;
  /** Four finger proximal groups [index, middle, ring, pinky] */
  fingerProx: THREE.Group[];
  /** Four finger middle+distal curled groups [index, middle, ring, pinky] */
  fingerDist: THREE.Group[];
  /** Opposable thumb proximal & distal pivots */
  thumbProx: THREE.Group;
  thumbDist: THREE.Group;
}

/**
 * Creates a TRUE anatomical human hand with sculpted palm (thenar & hypothenar pads, knuckle arch)
 * AND ALL 5 INDIVIDUAL TAPERED, MULTI-PHALANX ARTICULATED FINGERS + FINGERNAIL PLATES.
 * Neutral orientation: wrist at (0,0,0), fingers hang down (-Y), palm faces INWARD (-side * X)
 * toward the thigh, thumb points FORWARD (+Z) & gently inward — 100% realistic relaxed anatomy!
 */
export function createAnatomicalHand(
  side: -1 | 1,
  isFemale: boolean,
  skinMat: THREE.Material,
  nailMat: THREE.Material,
  track: <T extends { dispose: () => void }>(x: T) => T,
  enableShadows: boolean
): ArticulatedHandRig {
  const s = isFemale ? 0.87 : 1.0;
  const group = new THREE.Group();

  // 1. Sculpted asymmetric palm loft (wrist y=0 down to metacarpal knuckle arch y=-0.088*s)
  // Thickness is along X (palm inner = -side, dorsum outer = +side); width is along Z (+Z = radial/thumb side, -Z = ulnar/pinky side)
  const palmStations: LoftStation[] = [
    { y: -0.090 * s, rx: 0.0115 * s, rzFront: 0.036 * s, rzBack: 0.034 * s, xOffset: 0 }, // knuckle apex
    { y: -0.072 * s, rx: 0.0145 * s, rzFront: 0.041 * s, rzBack: 0.038 * s, xOffset: 0 }, // MCP knuckle arch
    { y: -0.044 * s, rx: 0.0160 * s, rzFront: 0.040 * s, rzBack: 0.035 * s, xOffset: 0 }, // mid palm
    { y: -0.018 * s, rx: 0.0205 * s, rzFront: 0.034 * s, rzBack: 0.031 * s, xOffset: 0 }, // wrist heel
    { y:  0.004 * s, rx: 0.0220 * s, rzFront: 0.0305 * s, rzBack: 0.0295 * s, xOffset: 0 }, // matched wrist ring
    { y:  0.022 * s, rx: 0.0195 * s, rzFront: 0.0275 * s, rzBack: 0.0265 * s, xOffset: 0 }, // cleanly tucked inside forearm!
  ].map((st) => ({
    ...st,
    sculpt: (theta: number): [number, number] => {
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const isPalmSide = sinT * (-side) > 0;
      const isDorsum = sinT * side > 0;
      let dx = 0;
      // Padded thenar eminence (thumb mound on inner-front palm)
      if (isPalmSide && cosT > 0.05) {
        const thenar = gauss(st.y + 0.036 * s, 0.024 * s) * Math.max(0, cosT) * Math.abs(sinT);
        dx += -side * thenar * 0.0095 * s;
      }
      // Subtle hypothenar pad (pinky heel of palm)
      if (isPalmSide && cosT < -0.1) {
        const hypo = gauss(st.y + 0.042 * s, 0.026 * s) * Math.max(0, -cosT) * Math.abs(sinT);
        dx += -side * hypo * 0.0045 * s;
      }
      // Subtle central palm concavity (natural cupping)
      if (isPalmSide && Math.abs(cosT) < 0.55) {
        const cup = gauss(st.y + 0.056 * s, 0.018 * s) * (1 - Math.abs(cosT) / 0.55);
        dx += side * cup * 0.0032 * s;
      }
      // Subtle dorsal knuckle ridge & gentle camber
      if (isDorsum) {
        const knuck = gauss(st.y + 0.078 * s, 0.011 * s);
        const ripple = Math.pow(Math.abs(Math.cos(cosT * Math.PI * 2)), 2);
        dx += side * knuck * (0.002 + ripple * 0.0022) * s;
      }
      return [dx, 0];
    },
  }));

  const palmGeo = track(buildAnatomicalLoft(palmStations, 16, true, true));
  const palmMesh = new THREE.Mesh(palmGeo, skinMat);
  palmMesh.castShadow = enableShadows;
  group.add(palmMesh);

  // Reusable sculpted phalanx builder (smooth tapered capsule/loft with subtle knuckle swell)
  const makePhalanxGeo = (len: number, rTop: number, rBot: number, roundedTip: boolean): THREE.BufferGeometry => {
    const sts: LoftStation[] = roundedTip
      ? [
          { y: -len,        rx: rBot * 0.35, rzFront: rBot * 0.42, rzBack: rBot * 0.42 },
          { y: -len * 0.90, rx: rBot * 0.78, rzFront: rBot * 0.90, rzBack: rBot * 0.90 },
          { y: -len * 0.55, rx: rBot * 0.92, rzFront: rBot * 1.02, rzBack: rBot * 1.02 },
          { y: -len * 0.14, rx: rTop * 0.96, rzFront: rTop * 1.04, rzBack: rTop * 1.04 },
          { y:  rTop * 0.45, rx: rTop * 0.85, rzFront: rTop * 0.88, rzBack: rTop * 0.88 },
        ]
      : [
          { y: -len - rBot * 0.38, rx: rBot * 0.84, rzFront: rBot * 0.88, rzBack: rBot * 0.88 },
          { y: -len,               rx: rBot * 1.04, rzFront: rBot * 1.06, rzBack: rBot * 1.06 }, // PIP joint knuckle!
          { y: -len * 0.52,        rx: (rTop + rBot) * 0.46, rzFront: (rTop + rBot) * 0.50, rzBack: (rTop + rBot) * 0.50 },
          { y: -len * 0.08,        rx: rTop * 1.02, rzFront: rTop * 1.05, rzBack: rTop * 1.05 }, // MCP knuckle
          { y:  rTop * 0.55,       rx: rTop * 0.82, rzFront: rTop * 0.86, rzBack: rTop * 0.86 },
        ];
    return track(buildAnatomicalLoft(sts, 8, true, true));
  };

  // Subtle curved fingernail plate
  const nailGeo = track(new THREE.SphereGeometry(1, 6, 4));

  // 2. Four articulated fingers along the real curved metacarpal arch: [index, middle, ring, pinky]
  const fingerDefs: Array<{ z: number; y: number; proxLen: number; distLen: number; rad: number; splayX: number }> = [
    { z:  0.029 * s, y: -0.082 * s, proxLen: 0.044 * s, distLen: 0.045 * s, rad: 0.0086 * s, splayX:  0.06 }, // Index
    { z:  0.010 * s, y: -0.086 * s, proxLen: 0.049 * s, distLen: 0.050 * s, rad: 0.0090 * s, splayX:  0.01 }, // Middle (longest)
    { z: -0.010 * s, y: -0.083 * s, proxLen: 0.045 * s, distLen: 0.046 * s, rad: 0.0084 * s, splayX: -0.03 }, // Ring
    { z: -0.028 * s, y: -0.076 * s, proxLen: 0.035 * s, distLen: 0.036 * s, rad: 0.0072 * s, splayX: -0.09 }, // Pinky
  ];

  const fingerProx: THREE.Group[] = [];
  const fingerDist: THREE.Group[] = [];

  for (const fd of fingerDefs) {
    const prox = new THREE.Group();
    // Subtle anatomical palmar arch curve along X
    const archX = side * (Math.abs(fd.z) > 0.02 * s ? -0.0022 * s : 0.0014 * s);
    prox.position.set(archX, fd.y, fd.z);
    prox.rotation.x = fd.splayX;

    const pMesh = new THREE.Mesh(makePhalanxGeo(fd.proxLen, fd.rad, fd.rad * 0.86, false), skinMat);
    prox.add(pMesh);

    const dist = new THREE.Group();
    dist.position.set(0, -fd.proxLen, 0);
    // Split middle + distal visual taper cleanly inside one smooth geometry
    const midGeo = makePhalanxGeo(fd.distLen * 0.56, fd.rad * 0.85, fd.rad * 0.74, false);
    const tipGeo = makePhalanxGeo(fd.distLen * 0.50, fd.rad * 0.73, fd.rad * 0.58, true);
    const midMesh = new THREE.Mesh(midGeo, skinMat);
    const tipMesh = new THREE.Mesh(tipGeo, skinMat);
    tipMesh.position.y = -fd.distLen * 0.52;
    tipMesh.rotation.z = -side * 0.14; // gentle permanent DIP tip curve!

    // Natural trimmed fingernail nested flush on dorsal fingertip (+side * X, never protruding like claws!)
    const nail = new THREE.Mesh(nailGeo, nailMat);
    nail.scale.set(fd.rad * 0.16, fd.distLen * 0.145, fd.rad * 0.50);
    nail.position.set(side * fd.rad * 0.48, -fd.distLen * 0.30, 0);
    tipMesh.add(nail);

    dist.add(midMesh, tipMesh);
    prox.add(dist);
    group.add(prox);
    fingerProx.push(prox);
    fingerDist.push(dist);
  }

  // 3. Opposable Thumb (angled forward +Z & inward -side * X with metacarpal base, proximal & distal phalanges + nail)
  const thumbBase = new THREE.Group();
  thumbBase.position.set(-side * 0.011 * s, -0.026 * s, 0.032 * s);
  thumbBase.rotation.set(0.46, side * 0.42, -side * 0.24);
  group.add(thumbBase);

  const thumbMeta = new THREE.Mesh(makePhalanxGeo(0.028 * s, 0.0135 * s, 0.0112 * s, false), skinMat);
  thumbBase.add(thumbMeta);

  const thumbProx = new THREE.Group();
  thumbProx.position.set(0, -0.026 * s, 0);
  const thumbProxMesh = new THREE.Mesh(makePhalanxGeo(0.032 * s, 0.0108 * s, 0.0094 * s, false), skinMat);
  thumbProx.add(thumbProxMesh);

  const thumbDist = new THREE.Group();
  thumbDist.position.set(0, -0.030 * s, 0);
  const thumbDistMesh = new THREE.Mesh(makePhalanxGeo(0.028 * s, 0.0092 * s, 0.0076 * s, true), skinMat);
  const thumbNail = new THREE.Mesh(nailGeo, nailMat);
  thumbNail.scale.set(0.0018 * s, 0.0056 * s, 0.0052 * s);
  thumbNail.position.set(side * 0.0056 * s, -0.0165 * s, 0.0018 * s);
  thumbDistMesh.add(thumbNail);
  thumbDist.add(thumbDistMesh);

  thumbProx.add(thumbDist);
  thumbBase.add(thumbProx);

  return { group, fingerProx, fingerDist, thumbProx, thumbDist };
}

/**
 * Builds an asymmetric sculpted athletic sneaker (ZERO BoxGeometry!).
 * Sole bottom rests flush at y = -0.088 (matching ankle pivot at world y = 0.088m -> ground y = 0.000!).
 * `side = -1` (viewer-left, medial big-toe at +X) or `side = +1` (viewer-right, medial big-toe at -X).
 */
export function createSculptedSneaker(
  side: -1 | 1,
  isFemale: boolean,
  upperMat: THREE.Material,
  soleMat: THREE.Material,
  treadMat: THREE.Material,
  accentMat: THREE.Material,
  sockMat: THREE.Material,
  track: <T extends { dispose: () => void }>(x: T) => T,
  enableShadows: boolean
): THREE.Group {
  const s = isFemale ? 0.91 : 1.0;
  const foot = new THREE.Group();
  const ankleToGround = 0.088;

  // Exposed ankle / low-cut athletic sock cuff bridging trouser hem to shoe collar
  const sockGeo = track(new THREE.CylinderGeometry(0.038 * s, 0.041 * s, 0.048, 12));
  const sock = new THREE.Mesh(sockGeo, sockMat);
  sock.position.set(0, -0.004, 0.002);
  foot.add(sock);

  // Build custom asymmetric horizontal last (station along Z from heel -0.068 to toe tip +0.195)
  const buildShoeShell = (
    zStations: Array<{ z: number; xMed: number; xLat: number; yBot: number; yTop: number; dome: number }>,
    segR = 16
  ): THREE.BufferGeometry => {
    const rows = zStations.length;
    const cols = segR + 1;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];

    for (let j = 0; j < rows; j++) {
      const st = zStations[j];
      const v = j / (rows - 1);
      const midY = (st.yBot + st.yTop) * 0.5;
      const halfY = Math.max(0.001, (st.yTop - st.yBot) * 0.5);
      for (let i = 0; i < cols; i++) {
        const u = i / segR;
        const a = u * Math.PI * 2; // 0 = +X, PI/2 = +Y (top), PI = -X, 3PI/2 = -Y (bottom)
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);
        // Medial side points toward center (-side * X); lateral side points outward (+side * X)
        const isMedial = cosA * (-side) >= 0;
        const rx = isMedial ? st.xMed : st.xLat;
        // Flat sole bottom with smoothly rounded upper vamp
        let ly: number;
        if (sinA < 0) {
          ly = -Math.pow(Math.abs(sinA), 0.42) * halfY;
        } else {
          ly = Math.pow(sinA, st.dome) * halfY;
        }
        // Subtle inward pinch above outsole for sleek running-shoe profile
        const upperTaper = sinA > 0 ? 1 - Math.pow(sinA, 1.4) * 0.24 : 1 - Math.pow(-sinA, 2.2) * 0.06;
        const px = cosA * rx * upperTaper;
        const py = midY + ly;
        pos.push(px, py, st.z);
        uv.push(u, v);
      }
    }

    // As j increases (+Z), i goes around XY CCW (+X -> +Y -> -X -> -Y):
    // Outward normal at i=0 (+X) is (j+1 - j) x (i+1 - i) = (+Z) x (+Y) = -X (inward), so reverse to (a, b, c)!
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < segR; i++) {
        const a = j * cols + i;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;
        idx.push(a, b, c);
        idx.push(b, d, c);
      }
    }
    // Cap heel (j=0) & toe (j=rows-1)
    const heelC = pos.length / 3;
    const hs = zStations[0];
    pos.push(0, (hs.yBot + hs.yTop) * 0.5, hs.z);
    uv.push(0.5, 0);
    for (let i = 0; i < segR; i++) idx.push(heelC, i + 1, i);

    const toeC = pos.length / 3;
    const ts = zStations[rows - 1];
    const base = (rows - 1) * cols;
    pos.push(-side * 0.006 * s, (ts.yBot + ts.yTop) * 0.5, ts.z);
    uv.push(0.5, 1);
    for (let i = 0; i < segR; i++) idx.push(toeC, base + i, base + i + 1);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return track(g);
  };

  const baseG = -ankleToGround; // -0.088 = flush on ground!
  // 1. Dark rubber waffle outsole tread (with natural toe-spring rocker lift at front)
  const treadGeo = buildShoeShell([
    { z: -0.068 * s, xMed: 0.032 * s, xLat: 0.034 * s, yBot: baseG + 0.004, yTop: baseG + 0.011, dome: 0.7 },
    { z: -0.042 * s, xMed: 0.038 * s, xLat: 0.041 * s, yBot: baseG,         yTop: baseG + 0.009, dome: 0.7 },
    { z:  0.025 * s, xMed: 0.031 * s, xLat: 0.039 * s, yBot: baseG + 0.002, yTop: baseG + 0.009, dome: 0.7 }, // medial arch waist!
    { z:  0.105 * s, xMed: 0.046 * s, xLat: 0.052 * s, yBot: baseG,         yTop: baseG + 0.009, dome: 0.7 }, // ball of foot
    { z:  0.162 * s, xMed: 0.041 * s, xLat: 0.040 * s, yBot: baseG + 0.003, yTop: baseG + 0.011, dome: 0.7 },
    { z:  0.194 * s, xMed: 0.024 * s, xLat: 0.018 * s, yBot: baseG + 0.012, yTop: baseG + 0.019, dome: 0.7 }, // toe-spring lift!
  ], 14);
  foot.add(new THREE.Mesh(treadGeo, treadMat));

  // 2. Sculpted cushioned midsole (thicker athletic heel drop, sleek tapered forefoot)
  const midGeo = buildShoeShell([
    { z: -0.072 * s, xMed: 0.033 * s, xLat: 0.035 * s, yBot: baseG + 0.008, yTop: baseG + 0.034, dome: 0.65 },
    { z: -0.040 * s, xMed: 0.041 * s, xLat: 0.044 * s, yBot: baseG + 0.006, yTop: baseG + 0.033, dome: 0.65 },
    { z:  0.028 * s, xMed: 0.033 * s, xLat: 0.041 * s, yBot: baseG + 0.007, yTop: baseG + 0.029, dome: 0.65 }, // arch curve
    { z:  0.108 * s, xMed: 0.048 * s, xLat: 0.054 * s, yBot: baseG + 0.006, yTop: baseG + 0.025, dome: 0.65 },
    { z:  0.165 * s, xMed: 0.042 * s, xLat: 0.041 * s, yBot: baseG + 0.009, yTop: baseG + 0.025, dome: 0.65 },
    { z:  0.198 * s, xMed: 0.024 * s, xLat: 0.018 * s, yBot: baseG + 0.016, yTop: baseG + 0.028, dome: 0.65 },
  ], 16);
  const midMesh = new THREE.Mesh(midGeo, soleMat);
  midMesh.castShadow = enableShadows;
  foot.add(midMesh);

  // 3. Asymmetric sculpted shoe upper (Achilles collar, contoured instep, smooth sloped toe box!)
  const upperGeo = buildShoeShell([
    { z: -0.064 * s, xMed: 0.032 * s, xLat: 0.034 * s, yBot: baseG + 0.028, yTop: baseG + 0.076, dome: 0.72 },
    { z: -0.035 * s, xMed: 0.039 * s, xLat: 0.042 * s, yBot: baseG + 0.026, yTop: baseG + 0.088, dome: 0.68 }, // heel counter
    { z:  0.008 * s, xMed: 0.039 * s, xLat: 0.042 * s, yBot: baseG + 0.025, yTop: baseG + 0.084, dome: 0.72 }, // ankle opening
    { z:  0.052 * s, xMed: 0.036 * s, xLat: 0.043 * s, yBot: baseG + 0.024, yTop: baseG + 0.078, dome: 0.78 }, // raised instep / tongue
    { z:  0.105 * s, xMed: 0.045 * s, xLat: 0.050 * s, yBot: baseG + 0.022, yTop: baseG + 0.060, dome: 0.85 }, // forefoot vamp
    { z:  0.155 * s, xMed: 0.040 * s, xLat: 0.038 * s, yBot: baseG + 0.022, yTop: baseG + 0.048, dome: 0.90 }, // smooth toe box
    { z:  0.186 * s, xMed: 0.027 * s, xLat: 0.020 * s, yBot: baseG + 0.024, yTop: baseG + 0.039, dome: 0.92 }, // asymmetric big-toe sweep
    { z:  0.197 * s, xMed: 0.014 * s, xLat: 0.009 * s, yBot: baseG + 0.026, yTop: baseG + 0.033, dome: 0.92 },
  ], 18);
  const upperMesh = new THREE.Mesh(upperGeo, upperMat);
  upperMesh.castShadow = enableShadows;
  upperMesh.receiveShadow = enableShadows;
  foot.add(upperMesh);

  // 4. Sleek padded low-top ankle collar + rear heel pull-tab
  const collar = new THREE.Mesh(track(new THREE.TorusGeometry(0.038 * s, 0.0058 * s, 6, 14)), upperMat);
  collar.rotation.x = Math.PI / 2 - 0.14;
  collar.scale.set(0.95, 1.16, 1.0);
  collar.position.set(0, baseG + 0.082, -0.002 * s);
  foot.add(collar);

  const tab = new THREE.Mesh(track(new THREE.TorusGeometry(0.009 * s, 0.0028 * s, 5, 8)), accentMat);
  tab.rotation.y = Math.PI / 2;
  tab.position.set(0, baseG + 0.088, -0.054 * s);
  foot.add(tab);

  // 5. Individual crisscross shoelaces hugging the sloped instep
  const laceGeo = track(new THREE.CylinderGeometry(0.0028 * s, 0.0028 * s, 0.044 * s, 5));
  laceGeo.rotateZ(Math.PI / 2);
  for (let k = 0; k < 4; k++) {
    const t = k / 3;
    const lz = THREE.MathUtils.lerp(0.044, 0.106, t) * s;
    const ly = baseG + THREE.MathUtils.lerp(0.079, 0.060, t);
    const l1 = new THREE.Mesh(laceGeo, soleMat);
    l1.position.set(0, ly, lz);
    l1.rotation.y = 0.24;
    const l2 = new THREE.Mesh(laceGeo, soleMat);
    l2.position.set(0, ly + 0.001, lz);
    l2.rotation.y = -0.24;
    foot.add(l1, l2);
  }

  // 6. Subtle sleek lateral accent trim stripe
  const stripeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.040 * s, baseG + 0.056, -0.032 * s),
    new THREE.Vector3(side * 0.042 * s, baseG + 0.042,  0.032 * s),
    new THREE.Vector3(side * 0.047 * s, baseG + 0.037,  0.102 * s),
  ]);
  const stripe = new THREE.Mesh(track(new THREE.TubeGeometry(stripeCurve, 8, 0.0036 * s, 5, false)), accentMat);
  foot.add(stripe);

  // 7. Toggleable two-tone black-and-white "panda" low-top leather overlays (original sport striping)
  const pandaGroup = new THREE.Group();
  const pandaBlack = track(
    new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.42, metalness: 0.08 })
  );
  // Black leather toe-box mudguard wrap (keeps white perforated vamp center exposed!)
  const toeMudGeo = buildShoeShell([
    { z: 0.118 * s, xMed: 0.047 * s, xLat: 0.052 * s, yBot: baseG + 0.022, yTop: baseG + 0.042, dome: 0.9 },
    { z: 0.160 * s, xMed: 0.042 * s, xLat: 0.040 * s, yBot: baseG + 0.022, yTop: baseG + 0.041, dome: 0.9 },
    { z: 0.190 * s, xMed: 0.029 * s, xLat: 0.022 * s, yBot: baseG + 0.024, yTop: baseG + 0.040, dome: 0.9 },
    { z: 0.200 * s, xMed: 0.015 * s, xLat: 0.010 * s, yBot: baseG + 0.026, yTop: baseG + 0.034, dome: 0.9 },
  ], 14);
  pandaGroup.add(new THREE.Mesh(toeMudGeo, pandaBlack));
  // Black leather heel counter overlay
  const heelGeo = buildShoeShell([
    { z: -0.066 * s, xMed: 0.034 * s, xLat: 0.036 * s, yBot: baseG + 0.027, yTop: baseG + 0.079, dome: 0.7 },
    { z: -0.034 * s, xMed: 0.041 * s, xLat: 0.044 * s, yBot: baseG + 0.025, yTop: baseG + 0.086, dome: 0.68 },
    { z:  0.002 * s, xMed: 0.040 * s, xLat: 0.043 * s, yBot: baseG + 0.025, yTop: baseG + 0.064, dome: 0.72 },
  ], 14);
  pandaGroup.add(new THREE.Mesh(heelGeo, pandaBlack));
  // Black eyestay lace rails flanking white crisscross laces
  for (const es of [-1, 1] as const) {
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(es * 0.025 * s, baseG + 0.082, 0.020 * s),
      new THREE.Vector3(es * 0.024 * s, baseG + 0.071, 0.072 * s),
      new THREE.Vector3(es * 0.028 * s, baseG + 0.056, 0.122 * s),
    ]);
    pandaGroup.add(
      new THREE.Mesh(track(new THREE.TubeGeometry(railCurve, 8, 0.0072 * s, 5, false)), pandaBlack)
    );
    // Bold dynamic black side sport stripes on both lateral and medial panels
    const sideCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(es * 0.042 * s, baseG + 0.068, -0.034 * s),
      new THREE.Vector3(es * 0.044 * s, baseG + 0.043,  0.024 * s),
      new THREE.Vector3(es * 0.048 * s, baseG + 0.040,  0.088 * s),
      new THREE.Vector3(es * 0.045 * s, baseG + 0.050,  0.062 * s),
    ]);
    pandaGroup.add(
      new THREE.Mesh(track(new THREE.TubeGeometry(sideCurve, 10, 0.0056 * s, 5, false)), pandaBlack)
    );
  }
  // Black padded ankle collar rim
  const pCollar = new THREE.Mesh(track(new THREE.TorusGeometry(0.039 * s, 0.0066 * s, 6, 14)), pandaBlack);
  pCollar.rotation.x = Math.PI / 2 - 0.14;
  pCollar.scale.set(0.96, 1.16, 1.0);
  pCollar.position.set(0, baseG + 0.084, -0.002 * s);
  pandaGroup.add(pCollar);
  pandaGroup.visible = false;
  foot.add(pandaGroup);
  foot.userData.pandaGroup = pandaGroup;

  return foot;
}

/**
 * Builds an anatomically sculpted bare foot with heel, medial arch, ankle malleoli,
 * sloped instep, and ALL 5 INDIVIDUAL TOES + toenails!
 * Used for beach NPCs and toggleable inside the 3D Character Inspector.
 * Bottom of sole rests strictly flush at y = -0.088 (world y = 0.000).
 */
export function createSculptedBareFoot(
  side: -1 | 1,
  isFemale: boolean,
  skinMat: THREE.Material,
  nailMat: THREE.Material,
  track: <T extends { dispose: () => void }>(x: T) => T,
  enableShadows: boolean
): THREE.Group {
  const s = isFemale ? 0.90 : 1.0;
  const foot = new THREE.Group();
  const baseG = -0.088;

  // Lower ankle shaft + medial/lateral malleoli (ankle bone bumps!)
  const ankle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.034 * s, 0.036 * s, 0.058, 12)), skinMat);
  ankle.position.set(0, -0.012, -0.002);
  foot.add(ankle);
  // Subtle blended medial/lateral ankle malleoli (nested flush into ankle contour — no protruding beads!)
  const malGeo = track(new THREE.SphereGeometry(0.010 * s, 8, 6));
  const malMed = new THREE.Mesh(malGeo, skinMat);
  malMed.scale.set(0.42, 1.05, 0.92);
  malMed.position.set(-side * 0.032 * s, baseG + 0.068, -0.002);
  const malLat = new THREE.Mesh(malGeo, skinMat);
  malLat.scale.set(0.42, 1.0, 0.90);
  malLat.position.set(side * 0.031 * s, baseG + 0.060, -0.007);
  foot.add(malMed, malLat);

  // Sculpted foot body from calcaneus heel (-0.056) to metatarsal heads (+0.132)
  const zSpecs = [
    { z: -0.056 * s, xMed: 0.025 * s, xLat: 0.026 * s, yBot: baseG + 0.010, yTop: baseG + 0.044 },
    { z: -0.032 * s, xMed: 0.032 * s, xLat: 0.034 * s, yBot: baseG,         yTop: baseG + 0.062 }, // calcaneus heel
    { z:  0.008 * s, xMed: 0.030 * s, xLat: 0.035 * s, yBot: baseG + 0.004, yTop: baseG + 0.066 }, // ankle base
    { z:  0.048 * s, xMed: 0.026 * s, xLat: 0.038 * s, yBot: baseG + 0.011, yTop: baseG + 0.056 }, // raised medial arch!
    { z:  0.095 * s, xMed: 0.039 * s, xLat: 0.044 * s, yBot: baseG,         yTop: baseG + 0.040 }, // ball / midfoot
    { z:  0.132 * s, xMed: 0.044 * s, xLat: 0.044 * s, yBot: baseG + 0.001, yTop: baseG + 0.031 }, // metatarsal head line
    { z:  0.144 * s, xMed: 0.038 * s, xLat: 0.034 * s, yBot: baseG + 0.005, yTop: baseG + 0.023 },
  ];
  const segR = 16;
  const rows = zSpecs.length;
  const cols = segR + 1;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j < rows; j++) {
    const st = zSpecs[j];
    const midY = (st.yBot + st.yTop) * 0.5;
    const halfY = (st.yTop - st.yBot) * 0.5;
    for (let i = 0; i < cols; i++) {
      const a = (i / segR) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const isMed = cosA * (-side) >= 0;
      const rx = isMed ? st.xMed : st.xLat;
      let ly = sinA < 0 ? -Math.pow(-sinA, 0.5) * halfY : Math.pow(sinA, 0.8) * halfY;
      // Extra authentic upward arch carve on medial sole
      if (isMed && sinA < -0.1 && st.z > 0.01 * s && st.z < 0.088 * s) {
        const archF = Math.sin(((st.z - 0.01 * s) / (0.078 * s)) * Math.PI);
        ly += archF * Math.abs(cosA) * 0.011 * s;
      }
      pos.push(cosA * rx, midY + ly, st.z);
      uv.push(i / segR, j / (rows - 1));
    }
  }
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < segR; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const hc = pos.length / 3;
  pos.push(0, baseG + 0.027, -0.056 * s); uv.push(0.5, 0);
  for (let i = 0; i < segR; i++) idx.push(hc, i + 1, i);
  const tc = pos.length / 3;
  const br = (rows - 1) * cols;
  pos.push(0, baseG + 0.014, 0.144 * s); uv.push(0.5, 1);
  for (let i = 0; i < segR; i++) idx.push(tc, br + i, br + i + 1);

  const fGeo = track(new THREE.BufferGeometry());
  fGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  fGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  fGeo.setIndex(idx);
  fGeo.computeVertexNormals();
  const fMesh = new THREE.Mesh(fGeo, skinMat);
  fMesh.castShadow = enableShadows;
  fMesh.receiveShadow = enableShadows;
  foot.add(fMesh);

  // All 5 graduated anatomical toes (hallux big toe on medial -side * X -> pinky toe on lateral +side * X)
  const toeDefs = [
    { medOff:  0.028, zStart: 0.133, len: 0.044, rx: 0.0135, ry: 0.0112 }, // Hallux (big toe)
    { medOff:  0.008, zStart: 0.134, len: 0.039, rx: 0.0082, ry: 0.0082 }, // 2nd toe
    { medOff: -0.008, zStart: 0.130, len: 0.034, rx: 0.0076, ry: 0.0076 }, // 3rd toe
    { medOff: -0.022, zStart: 0.124, len: 0.029, rx: 0.0070, ry: 0.0070 }, // 4th toe
    { medOff: -0.034, zStart: 0.116, len: 0.023, rx: 0.0064, ry: 0.0065 }, // 5th (pinky) toe
  ];
  const nailUnit = track(new THREE.SphereGeometry(1, 6, 4));
  for (const td of toeDefs) {
    const tGeo = track(new THREE.CapsuleGeometry(td.rx * s, Math.max(0.004, (td.len - td.rx * 1.4) * s), 4, 8));
    tGeo.rotateX(Math.PI / 2);
    tGeo.scale(1.0, td.ry / td.rx, 1.0);
    const toe = new THREE.Mesh(tGeo, skinMat);
    const tx = -side * td.medOff * s;
    const tz = (td.zStart + td.len * 0.45) * s;
    const ty = baseG + td.ry * s * 0.96;
    toe.position.set(tx, ty, tz);
    toe.rotation.x = 0.07; // slight gentle ground-grip curve
    foot.add(toe);

    const nail = new THREE.Mesh(nailUnit, nailMat);
    nail.scale.set(td.rx * 0.68 * s, 0.0018 * s, td.len * 0.24 * s);
    nail.position.set(tx, ty + td.ry * 0.88 * s, tz + td.len * 0.24 * s);
    foot.add(nail);
  }

  return foot;
}

/**
 * Lightweight shared anatomical geometries for pooled ambient crowd NPCs
 * (replaces all BoxGeometry bricks in CrowdPopulationSystem with smooth contoured lofts,
 * keeping 0 extra draw calls per pooled pedestrian for 60 FPS mobile performance).
 */
export function createCrowdTorsoGeometry(): THREE.BufferGeometry {
  const geo = createSculptedTorsoGeometry(false, 12, false);
  // Recenter around local y = 0 (PooledNpcRig places torsoMesh at y = 0.25)
  geo.translate(0, -0.30, 0);
  geo.scale(0.96, 0.92, 0.94);
  return geo;
}

export function createCrowdPelvisGeometry(): THREE.BufferGeometry {
  const geo = createSculptedPelvisGeometry(false, 12);
  geo.scale(0.98, 0.88, 0.94);
  return geo;
}

export function createCrowdHeadGeometry(): THREE.BufferGeometry {
  const geo = createSculptedHeadGeometry(false, 18, 14);
  // Recenter around y=0 (PooledNpcRig expects head centered at headGroup local y)
  geo.translate(0, -0.112, 0);
  geo.scale(1.06, 1.06, 1.06);
  return geo;
}

export function createCrowdLimbGeometry(
  len: number,
  rTop: number,
  rMid: number,
  rBot: number,
  midBias = 0.35,
  segU = 10
): THREE.BufferGeometry {
  const sts: LoftStation[] = [
    { y: -len, rx: rBot, rzFront: rBot * 1.04, rzBack: rBot * 1.04 },
    { y: -len * (0.72), rx: (rMid + rBot) * 0.49, rzFront: (rMid + rBot) * 0.52, rzBack: (rMid + rBot) * 0.53 },
    { y: -len * midBias, rx: rMid, rzFront: rMid * 1.04, rzBack: rMid * 1.12 },
    { y: -len * 0.08, rx: rTop, rzFront: rTop * 1.02, rzBack: rTop * 1.04 },
    { y:  rTop * 0.42, rx: rTop * 0.78, rzFront: rTop * 0.78, rzBack: rTop * 0.78 },
  ];
  return buildAnatomicalLoft(sts, segU, true, true);
}

export function createCrowdHandGeometry(): THREE.BufferGeometry {
  const sts: LoftStation[] = [
    { y: -0.072, rx: 0.011, rzFront: 0.022, rzBack: 0.020 }, // tapered fingertips
    { y: -0.044, rx: 0.015, rzFront: 0.032, rzBack: 0.028 }, // knuckles
    { y: -0.016, rx: 0.018, rzFront: 0.030, rzBack: 0.025 }, // palm + subtle thumb side
    { y:  0.008, rx: 0.020, rzFront: 0.024, rzBack: 0.023 }, // wrist
  ];
  return buildAnatomicalLoft(sts, 8, true, true);
}

export function createCrowdShoeGeometry(): THREE.BufferGeometry {
  // Smooth rounded sneaker last (replaces BoxGeometry shoe brick in CrowdPopulationSystem)
  const sts: LoftStation[] = [
    { y: -0.036, rx: 0.048, rzFront: 0.132, rzBack: 0.068 },
    { y: -0.014, rx: 0.050, rzFront: 0.134, rzBack: 0.068 },
    { y:  0.010, rx: 0.045, rzFront: 0.118, rzBack: 0.062 },
    { y:  0.032, rx: 0.038, rzFront: 0.055, rzBack: 0.054 },
  ];
  return buildAnatomicalLoft(sts, 10, true, true);
}
