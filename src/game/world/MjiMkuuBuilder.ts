import * as THREE from 'three';
import type { WetSurfaceBinding } from '../environment/DayNightSystem';
import { CollisionSystem, PLAYABLE_HALF_EXTENT, hillHeightAt } from '../physics/CollisionSystem';
import type { GraphicsQuality } from '../types';
import { ROAD_COORDS, ROAD_WIDTH, SIDEWALK_HEIGHT } from './CityData';
import { batchStaticGroup } from './GeometryBatchHelper';
import {
  createSignTexture,
  getSharedPuddleMaskTexture,
  type TextureLibrary,
} from './ProceduralTextures';
import { buildDistrictExpansion, type DistrictExpansionResult } from './DistrictExpansionBuilder';
import {
  AnimatedEntranceRegistry,
  addDrainagePipes,
  buildAnimatedEntranceAssembly,
  buildJacarandaOneTower,
  buildKilimaniDiagonalApartment,
  createArchMaterials,
} from './ArchitecturalFacadeHelper';

export interface CityBuildResult {
  group: THREE.Group;
  nightEmissiveMaterials: Array<{ mat: THREE.MeshStandardMaterial; maxIntensity: number }>;
  wetSurfaces: WetSurfaceBinding[];
  lampPoolMat: THREE.MeshBasicMaterial;
  puddleMat: THREE.MeshStandardMaterial;
  streetlightPositions: THREE.Vector3[];
  disposables: Array<{ dispose: () => void }>;
  minimapBuildings: Array<{ x: number; z: number; w: number; d: number; color: string }>;
  expansion: DistrictExpansionResult;
  entrances: AnimatedEntranceRegistry;
  updateEnvironment: (elapsedSec: number, windStrength: number, focusX?: number, focusZ?: number) => void;
  applyQuality: (quality: GraphicsQuality, detailTier?: 'standard' | 'dense' | 'ultra') => void;
}

/**
 * Builds a single merged BufferGeometry of 8 gracefully arched, V-folded tropical palm fronds
 * radiating from the crown origin (1 instanced draw call across all city palms).
 */
function buildArchedPalmCrownGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const frondCount = 8;
  const segs = 5;

  for (let f = 0; f < frondCount; f++) {
    const yaw = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.14;
    const len = f % 2 === 0 ? 3.25 : 2.75;
    const pitchLift = f % 2 === 0 ? 1.15 : 1.55;
    const droop = f % 2 === 0 ? 2.15 : 1.7;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const baseVert = positions.length / 3;

    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const r = t * len;
      const y = pitchLift * t - droop * t * t;
      // Wide feathered leaf blade tapering cleanly to stem and pointed tip
      const halfW = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.56 + (t < 0.12 ? 0.08 : 0);
      const foldDrop = halfW * 0.34;

      // Center midrib vertex
      positions.push(cosY * r, y, sinY * r);
      // Left edge vertex
      positions.push(cosY * r - sinY * halfW, y - foldDrop, sinY * r + cosY * halfW);
      // Right edge vertex
      positions.push(cosY * r + sinY * halfW, y - foldDrop, sinY * r - cosY * halfW);
    }

    for (let s = 0; s < segs; s++) {
      const a = baseVert + s * 3;
      const b = baseVert + (s + 1) * 3;
      // Left half blade (double-sided material renders undersides cleanly)
      indices.push(a, a + 1, b, b, a + 1, b + 1);
      // Right half blade
      indices.push(a, b, a + 2, b, b + 2, a + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildMjiMkuuCity(
  textures: TextureLibrary,
  collisions: CollisionSystem,
  maxAnisotropy: number,
  enableShadows: boolean
): CityBuildResult {
  const group = new THREE.Group();
  group.name = 'MjiMkuuCity';
  const nightEmissiveMaterials: Array<{ mat: THREE.MeshStandardMaterial; maxIntensity: number }> = [];
  const wetSurfaces: WetSurfaceBinding[] = [];
  const aoAprons: Array<{ x: number; z: number; w: number; d: number; rotY: number }> = [];
  const streetlightPositions: THREE.Vector3[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const minimapBuildings: Array<{ x: number; z: number; w: number; d: number; color: string }> = [];
  const archMats = createArchMaterials(maxAnisotropy);
  disposables.push(...archMats.disposables);
  nightEmissiveMaterials.push(...archMats.nightEmissive);
  const entrances = new AnimatedEntranceRegistry();

  const registerAo = (x: number, z: number, w: number, d: number, rotY = 0) => {
    aoAprons.push({ x, z, w: w + 3.4, d: d + 3.4, rotY });
  };

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const setShadow = (mesh: THREE.Object3D, cast = true, receive = true) => {
    mesh.castShadow = enableShadows && cast;
    mesh.receiveShadow = enableShadows && receive;
  };

  // --- Shared PBR Materials ---
  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.asphalt,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.08,
      roughnessMap: textures.asphaltRoughness,
      roughness: 0.92,
      metalness: 0.04,
      envMapIntensity: 0.85,
    })
  );
  const roadLineWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xebe8de,
      roughness: 0.68,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const roadLineYellowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.64,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.sidewalk,
      bumpMap: textures.sidewalkBump,
      bumpScale: 0.055,
      roughness: 0.86,
      metalness: 0.02,
      envMapIntensity: 0.8,
    })
  );
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteWall,
      color: 0xbcb6aa,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const plazaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.plazaTile,
      bumpMap: textures.plazaBump,
      bumpScale: 0.05,
      roughness: 0.76,
      metalness: 0.05,
      envMapIntensity: 0.9,
    })
  );
  wetSurfaces.push(
    {
      mat: asphaltMat,
      dryRoughness: 0.92,
      wetRoughness: 0.22,
      dryMetalness: 0.04,
      wetMetalness: 0.28,
      dryEnvIntensity: 0.85,
      wetEnvIntensity: 1.85,
      dryColorHex: 0xffffff,
      wetTintFactor: 0.68,
    },
    {
      mat: sidewalkMat,
      dryRoughness: 0.86,
      wetRoughness: 0.34,
      dryMetalness: 0.02,
      wetMetalness: 0.16,
      dryEnvIntensity: 0.8,
      wetEnvIntensity: 1.5,
      dryColorHex: 0xffffff,
      wetTintFactor: 0.78,
    },
    {
      mat: plazaMat,
      dryRoughness: 0.76,
      wetRoughness: 0.26,
      dryMetalness: 0.05,
      wetMetalness: 0.22,
      dryEnvIntensity: 0.9,
      wetEnvIntensity: 1.65,
      dryColorHex: 0xffffff,
      wetTintFactor: 0.8,
    }
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x242a32,
      roughness: 0.32,
      metalness: 0.82,
    })
  );
  const brushedSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9ea8b4,
      roughness: 0.25,
      metalness: 0.88,
    })
  );
  const solarPanelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x162b4a,
      roughness: 0.18,
      metalness: 0.78,
      envMapIntensity: 1.3,
    })
  );
  const tankBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.42,
      metalness: 0.12,
    })
  );
  const tankBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1f2429,
      roughness: 0.48,
      metalness: 0.1,
    })
  );
  const balconyGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c4b5f,
      roughness: 0.14,
      metalness: 0.6,
      transparent: true,
      opacity: 0.58,
    })
  );
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteWall,
      color: 0x676d76,
      roughness: 0.86,
      metalness: 0.08,
    })
  );
  const terracottaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.corrugatedRoof,
      color: 0xc86b48,
      roughness: 0.76,
      metalness: 0.14,
    })
  );
  const brickAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.brickWall,
      bumpMap: textures.brickWall,
      bumpScale: 0.05,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const lobbyGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b3042,
      roughness: 0.12,
      metalness: 0.68,
      emissive: new THREE.Color(0xffd28a),
      emissiveIntensity: 0.08,
      envMapIntensity: 1.25,
    })
  );
  nightEmissiveMaterials.push({ mat: lobbyGlassMat, maxIntensity: 0.9 });

  const glassBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.glassTowerBlue,
      roughnessMap: textures.glassTowerRoughness,
      bumpMap: textures.glassTowerBump,
      bumpScale: 0.06,
      emissiveMap: textures.glassTowerEmissiveCool,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.0,
      roughness: 0.26,
      metalness: 0.76,
      envMapIntensity: 1.25,
    })
  );
  const glassGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.glassTowerGold,
      roughnessMap: textures.glassTowerRoughness,
      bumpMap: textures.glassTowerBump,
      bumpScale: 0.06,
      emissiveMap: textures.glassTowerEmissive,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.0,
      roughness: 0.26,
      metalness: 0.8,
      envMapIntensity: 1.25,
    })
  );
  const glassTealMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.glassTowerTeal,
      roughnessMap: textures.glassTowerRoughness,
      bumpMap: textures.glassTowerBump,
      bumpScale: 0.06,
      emissiveMap: textures.glassTowerEmissiveSparse,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.0,
      roughness: 0.26,
      metalness: 0.74,
      envMapIntensity: 1.25,
    })
  );
  nightEmissiveMaterials.push(
    { mat: glassBlueMat, maxIntensity: 0.94 },
    { mat: glassGoldMat, maxIntensity: 0.98 },
    { mat: glassTealMat, maxIntensity: 0.92 }
  );

  const aptCreamMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.apartmentCream,
      bumpMap: textures.apartmentBump,
      bumpScale: 0.07,
      emissiveMap: textures.apartmentEmissiveSparse,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.0,
      roughness: 0.84,
      metalness: 0.02,
    })
  );
  const aptOchreMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.apartmentOchre,
      bumpMap: textures.apartmentBump,
      bumpScale: 0.07,
      emissiveMap: textures.apartmentEmissive,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.0,
      roughness: 0.85,
      metalness: 0.02,
    })
  );
  nightEmissiveMaterials.push(
    { mat: aptCreamMat, maxIntensity: 0.86 },
    { mat: aptOchreMat, maxIntensity: 0.88 }
  );

  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0xb98c68,
      roughness: 0.84,
      metalness: 0.02,
    })
  );
  const lampBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff5dc,
      emissive: new THREE.Color(0xffc864),
      emissiveIntensity: 0.05,
      roughness: 0.28,
      metalness: 0.1,
    })
  );
  nightEmissiveMaterials.push({ mat: lampBulbMat, maxIntensity: 2.4 });

  const warmSignEmissive = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: new THREE.Color(0xffbd4a),
      emissiveIntensity: 0.15,
      roughness: 0.35,
    })
  );
  nightEmissiveMaterials.push({ mat: warmSignEmissive, maxIntensity: 1.75 });

  // =========================================================
  // 1. EXTENDED SAVANNA HIGHLAND TERRAIN & NATURAL HILLS
  // =========================================================
  const terrainSize = 1600;
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(terrainSize, terrainSize, 144, 144));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, hillHeightAt(x, z));
  }
  terrainGeo.computeVertexNormals();

  // Biome-driven terrain vertex tinting: neutral inside urban grid, warm murram edge transition,
  // golden-ochre savanna foothills, olive valleys, coastal coral sand, and grey Rift rock ridges.
  const normAttr = terrainGeo.attributes.normal;
  const colArr = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const ny = normAttr.getY(i);
    const edgeDist = Math.max(Math.abs(x), Math.abs(z));

    let r = 1.0;
    let g = 1.0;
    let b = 1.0;

    if (z > 205 && x >= -195 && x <= 268 && y < 2.2) {
      // Pwani coastal sand basin
      const sandMix = Math.min(1, (z - 205) / 28);
      r = 1.0 + sandMix * 0.22;
      g = 1.0 + sandMix * 0.1;
      b = 1.0 - sandMix * 0.14;
    } else if (edgeDist > PLAYABLE_HALF_EXTENT - 8) {
      const rimMix = Math.min(1, (edgeDist - (PLAYABLE_HALF_EXTENT - 8)) / 48);
      const patch =
        Math.sin(x * 0.021 + z * 0.015) * 0.5 +
        Math.cos(z * 0.037 - x * 0.029) * 0.5;
      // Baseline dry savanna earth + golden highland grass variation
      let hr = 1.06 + patch * 0.1;
      let hg = 0.82 + patch * 0.06;
      let hb = 0.46 + patch * 0.04;

      // Red Nairobi murram soil belt right along the urban boundary
      const murramBand = Math.exp(-Math.pow((edgeDist - 512) / 36, 2));
      hr = hr * (1 - murramBand * 0.48) + 1.12 * (murramBand * 0.48);
      hg = hg * (1 - murramBand * 0.48) + 0.68 * (murramBand * 0.48);
      hb = hb * (1 - murramBand * 0.48) + 0.42 * (murramBand * 0.48);

      // Steeper Rift escarpment slopes & high ridges weather to cool basalt grey-brown stone
      const slopeFactor = Math.min(1, Math.max(0, (0.975 - ny) * 18));
      const elevRock = Math.min(1, Math.max(0, (y - 14) / 20));
      const rockMix = Math.min(0.9, Math.max(slopeFactor * 0.88, elevRock * 0.72));
      hr = hr * (1 - rockMix) + 0.68 * rockMix;
      hg = hg * (1 - rockMix) + 0.62 * rockMix;
      hb = hb * (1 - rockMix) + 0.54 * rockMix;

      r = 1.0 * (1 - rimMix) + hr * rimMix;
      g = 1.0 * (1 - rimMix) + hg * rimMix;
      b = 1.0 * (1 - rimMix) + hb * rimMix;
    }

    colArr[i * 3] = r;
    colArr[i * 3 + 1] = g;
    colArr[i * 3 + 2] = b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));

  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.grass,
      bumpMap: textures.grassBump,
      bumpScale: 0.045,
      roughness: 0.95,
      metalness: 0.0,
      vertexColors: true,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = enableShadows;
  group.add(terrainMesh);

  // Subtle urban base asphalt slab under central district (keeps outer hills & southern ocean clean)
  const baseSlabGeo = trackGeo(new THREE.PlaneGeometry(268, 268));
  baseSlabGeo.rotateX(-Math.PI / 2);
  const baseSlabMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4047, roughness: 0.92 }));
  const baseSlab = new THREE.Mesh(baseSlabGeo, baseSlabMat);
  baseSlab.position.y = -0.025;
  baseSlab.receiveShadow = enableShadows;
  group.add(baseSlab);

  // =========================================================
  // 2. ROAD NETWORK, LANE MARKINGS, STOP BARS & MANHOLES
  // =========================================================
  const roadLen = 268; // Central district avenues; outer arterial highways are placed by DistrictExpansionBuilder
  const roadNSGeo = trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH, roadLen));
  roadNSGeo.rotateX(-Math.PI / 2);

  for (const coord of ROAD_COORDS) {
    const ns = new THREE.Mesh(roadNSGeo, asphaltMat);
    ns.position.set(coord, 0.0, 0);
    setShadow(ns, false, true);
    group.add(ns);

    // Rotate roadNSGeo so (2,16) tire-track & asphalt roughness grain runs lengthwise along E-W avenues too
    const ew = new THREE.Mesh(roadNSGeo, asphaltMat);
    ew.rotation.y = Math.PI / 2;
    ew.position.set(0, 0.004, coord);
    setShadow(ew, false, true);
    group.add(ew);
  }

  // Ring perimeter avenue framing the district
  const ringDist = 128;
  const ringGeo = trackGeo(new THREE.PlaneGeometry(ROAD_WIDTH - 2, ringDist * 2 + 12));
  ringGeo.rotateX(-Math.PI / 2);
  for (const s of [-1, 1]) {
    const rNS = new THREE.Mesh(ringGeo, asphaltMat);
    rNS.position.set(s * ringDist, 0.0, 0);
    setShadow(rNS, false, true);
    group.add(rNS);
    const rEW = new THREE.Mesh(ringGeo, asphaltMat);
    rEW.rotation.y = Math.PI / 2;
    rEW.position.set(0, 0.004, s * ringDist);
    setShadow(rEW, false, true);
    group.add(rEW);
  }

  // Instanced dashed center yellow lines, shoulder white edge lines, stop bars, zebra crossings & manhole covers
  const dashMatrices: THREE.Matrix4[] = [];
  const zebraMatrices: THREE.Matrix4[] = [];
  const manholeMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const edgeOffset = ROAD_WIDTH * 0.5 - 0.55;

  for (const coord of ROAD_COORDS) {
    for (let p = -120; p <= 120; p += 8) {
      const nearInter = ROAD_COORDS.some((ic) => Math.abs(p - ic) < ROAD_WIDTH * 0.68);
      if (nearInter) continue;
      // N-S center dash
      dummy.position.set(coord, 0.022, p);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(0.28, 3.8, 1);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());
      // E-W center dash
      dummy.position.set(p, 0.024, coord);
      dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      dummy.scale.set(0.28, 3.8, 1);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());

      // Crisp white shoulder edge lines (batched right into zebraInst for zero extra draw calls!)
      for (const side of [-1, 1]) {
        dummy.position.set(coord + side * edgeOffset, 0.02, p);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(0.16, 7.8, 1);
        dummy.updateMatrix();
        zebraMatrices.push(dummy.matrix.clone());

        dummy.position.set(p, 0.021, coord + side * edgeOffset);
        dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
        dummy.scale.set(0.16, 7.8, 1);
        dummy.updateMatrix();
        zebraMatrices.push(dummy.matrix.clone());
      }

      // Subtle cast-iron utility manhole covers every ~24m
      if (Math.abs(p) % 24 === 0) {
        dummy.position.set(coord + 2.2, 0.019, p + 1.5);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        manholeMatrices.push(dummy.matrix.clone());
      }
    }
  }

  // Zebra pedestrian crossings + solid stop bars around all 9 intersections
  for (const ix of ROAD_COORDS) {
    for (const iz of ROAD_COORDS) {
      for (const side of [-1, 1]) {
        for (let s = -4.5; s <= 4.5; s += 1.5) {
          // Across N-S road
          dummy.position.set(ix + s, 0.028, iz + side * (ROAD_WIDTH * 0.5 + 1.8));
          dummy.rotation.set(-Math.PI / 2, 0, 0);
          dummy.scale.set(0.65, 2.8, 1);
          dummy.updateMatrix();
          zebraMatrices.push(dummy.matrix.clone());
          // Across E-W road
          dummy.position.set(ix + side * (ROAD_WIDTH * 0.5 + 1.8), 0.028, iz + s);
          dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
          dummy.scale.set(0.65, 2.8, 1);
          dummy.updateMatrix();
          zebraMatrices.push(dummy.matrix.clone());
        }
        // Solid intersection stop bars just behind each crosswalk
        dummy.position.set(ix, 0.026, iz + side * (ROAD_WIDTH * 0.5 + 3.9));
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(ROAD_WIDTH - 2.0, 0.44, 1);
        dummy.updateMatrix();
        zebraMatrices.push(dummy.matrix.clone());

        dummy.position.set(ix + side * (ROAD_WIDTH * 0.5 + 3.9), 0.026, iz);
        dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
        dummy.scale.set(ROAD_WIDTH - 2.0, 0.44, 1);
        dummy.updateMatrix();
        zebraMatrices.push(dummy.matrix.clone());
      }
    }
  }

  const unitPlane = trackGeo(new THREE.PlaneGeometry(1, 1));
  const dashInst = new THREE.InstancedMesh(unitPlane, roadLineYellowMat, dashMatrices.length);
  dashMatrices.forEach((m, i) => dashInst.setMatrixAt(i, m));
  dashInst.instanceMatrix.needsUpdate = true;
  dashInst.computeBoundingSphere();
  group.add(dashInst);

  const zebraInst = new THREE.InstancedMesh(unitPlane, roadLineWhiteMat, zebraMatrices.length);
  zebraMatrices.forEach((m, i) => zebraInst.setMatrixAt(i, m));
  zebraInst.instanceMatrix.needsUpdate = true;
  zebraInst.computeBoundingSphere();
  group.add(zebraInst);

  const manholeGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.48, 0.025, 10));
  const manholeInst = new THREE.InstancedMesh(manholeGeo, darkMetalMat, manholeMatrices.length);
  manholeMatrices.forEach((m, i) => manholeInst.setMatrixAt(i, m));
  manholeInst.instanceMatrix.needsUpdate = true;
  manholeInst.computeBoundingSphere();
  group.add(manholeInst);

  // =========================================================
  // 3. RAISED SIDEWALK BLOCKS & CURBS
  // =========================================================
  const addBlockPad = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    mat: THREE.Material = sidewalkMat,
    addGrassCenter = false
  ) => {
    const padGeo = trackGeo(new THREE.BoxGeometry(w, SIDEWALK_HEIGHT, d));
    const pad = new THREE.Mesh(padGeo, [curbMat, curbMat, mat, curbMat, curbMat, curbMat]);
    pad.position.set(cx, SIDEWALK_HEIGHT * 0.5, cz);
    setShadow(pad, false, true);
    group.add(pad);

    if (addGrassCenter) {
      const gGeo = trackGeo(new THREE.PlaneGeometry(w - 9, d - 9));
      gGeo.rotateX(-Math.PI / 2);
      const gm = new THREE.Mesh(gGeo, terrainMat);
      gm.position.set(cx, SIDEWALK_HEIGHT + 0.015, cz);
      setShadow(gm, false, true);
      group.add(gm);
    }
  };

  // Inner 4 playable blocks (between -64, 0, +64 -> span 50m each)
  addBlockPad(-32, -32, 50, 50, plazaMat, false); // NW: Uhuru Plaza & Mji Mkuu Tower
  addBlockPad(32, -32, 50, 50, sidewalkMat, false); // NE: Soko Market & Commercial Tower
  addBlockPad(-32, 32, 50, 50, sidewalkMat, false); // SW: Brian's Duka, Shops & Taxi Rank
  addBlockPad(32, 32, 50, 50, sidewalkMat, false); // SE: Amina's Kitchen & Commercial/Apartments

  // Outer ring blocks (centered at ±96)
  const outerCenters: Array<[number, number, number, number, boolean]> = [
    [-96, -96, 48, 48, true],
    [-32, -96, 50, 48, true],
    [32, -96, 50, 48, true],
    [96, -96, 48, 48, true],
    [-96, -32, 48, 50, false], // Safari Petrol Station
    [96, -32, 48, 50, true],
    [-96, 32, 48, 50, true],
    [96, 32, 48, 50, true],
    [-96, 96, 48, 48, true],
    [-32, 96, 50, 48, true],
    [32, 96, 50, 48, true], // Kilimani Heights Apartments
    [96, 96, 48, 48, true],
  ];
  for (const [cx, cz, w, d, grass] of outerCenters) {
    addBlockPad(cx, cz, w, d, sidewalkMat, grass);
  }

  // Helper: Register building collider + minimap rectangle
  const registerSolid = (
    id: string,
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    mapColor: string,
    kind: 'building' | 'prop' = 'building'
  ) => {
    collisions.addBox(id, x, z, w, d, h, kind);
    if (kind === 'building') {
      minimapBuildings.push({ x, z, w, d, color: mapColor });
    }
  };

  let fountainFinialRef: THREE.Mesh | null = null;
  // =========================================================
  // 4. ICONIC LANDMARK: MJI MKUU TOWER (KICC-INSPIRED)
  // =========================================================
  {
    const tx = -36;
    const tz = -36;
    const tower = new THREE.Group();
    tower.position.set(tx, SIDEWALK_HEIGHT, tz);

    // Grand 2-step travertine podium
    const step1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(13.5, 14.2, 0.8, 24)), curbMat);
    step1.position.y = 0.4;
    setShadow(step1, true, true);
    tower.add(step1);

    const podium = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(11.2, 11.8, 4.4, 24)),
      lobbyGlassMat
    );
    podium.position.y = 3.0;
    setShadow(podium, true, true);
    tower.add(podium);

    // Podium roof overhang ring
    const podiumCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(12.6, 12.2, 0.9, 24)),
      terracottaMat
    );
    podiumCap.position.y = 5.4;
    setShadow(podiumCap, true, true);
    tower.add(podiumCap);

    // Tall fluted cylindrical core
    const core = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(7.2, 7.6, 38, 20)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xc89a6e,
          map: textures.glassTowerGold,
          emissiveMap: textures.glassTowerEmissive,
          emissive: new THREE.Color(0xffd27a),
          emissiveIntensity: 0.0,
          roughness: 0.55,
          metalness: 0.25,
        })
      )
    );
    nightEmissiveMaterials.push({ mat: core.material as THREE.MeshStandardMaterial, maxIntensity: 1.25 });
    core.position.y = 24.5;
    setShadow(core, true, true);
    tower.add(core);

    // Vertical terracotta fins around the cylinder
    const finGeo = trackGeo(new THREE.BoxGeometry(0.65, 37, 1.2));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const fin = new THREE.Mesh(finGeo, terracottaMat);
      fin.position.set(Math.cos(a) * 7.5, 24.5, Math.sin(a) * 7.5);
      fin.rotation.y = -a;
      setShadow(fin, false, true);
      tower.add(fin);
    }

    // Horizontal architectural collar rings
    for (const ry of [14, 24, 34, 42]) {
      const ring = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(8.2, 8.2, 0.7, 24)),
        brushedSteelMat
      );
      ring.position.y = ry;
      tower.add(ring);
    }

    // Flared revolving sky-deck crown (signature silhouette)
    const crown = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(11.4, 7.4, 3.8, 24)),
      terracottaMat
    );
    crown.position.y = 45.2;
    setShadow(crown, true, true);
    tower.add(crown);

    const skyGlass = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(10.8, 10.8, 2.2, 24)),
      lobbyGlassMat
    );
    skyGlass.position.y = 48.0;
    tower.add(skyGlass);

    // Golden helipad cap & illuminated beacon ring
    const heliCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(11.8, 11.4, 0.8, 24)),
      roofMat
    );
    heliCap.position.y = 49.5;
    tower.add(heliCap);

    const glowBand = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(11.5, 0.25, 8, 32)),
      warmSignEmissive
    );
    glowBand.rotation.x = Math.PI / 2;
    glowBand.position.y = 49.5;
    tower.add(glowBand);

    // Spire mast
    const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.6, 11, 8)), brushedSteelMat);
    spire.position.y = 55.2;
    tower.add(spire);

    const beacon = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.45, 10, 10)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xff5a36,
          emissive: new THREE.Color(0xff3b1f),
          emissiveIntensity: 1.5,
        })
      )
    );
    beacon.position.y = 60.8;
    tower.add(beacon);

    group.add(tower);
    registerSolid('mji_mkuu_tower', tx, tz, 20, 20, 60, '#d9912b');
    registerAo(tx, tz, 26, 26);

    // Ornamental circular fountain on Uhuru Plaza (-19, -24)
    const fountain = new THREE.Group();
    fountain.position.set(-20, SIDEWALK_HEIGHT, -26);
    const basin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.6, 3.9, 0.65, 24)), curbMat);
    basin.position.y = 0.32;
    fountain.add(basin);
    const water = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(3.18, 3.18, 0.48, 24)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1d8aa6,
          bumpMap: textures.waterBump,
          bumpScale: 0.14,
          roughness: 0.07,
          metalness: 0.42,
          envMapIntensity: 1.4,
        })
      )
    );
    water.position.y = 0.36;
    fountain.add(water);
    const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.65, 0.9, 2.2, 12)), terracottaMat);
    plinth.position.y = 1.2;
    fountain.add(plinth);
    const finial = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.75, 0)), warmSignEmissive);
    finial.position.y = 2.8;
    finial.name = 'uhuru_finial';
    finial.userData.noBatch = true;
    fountain.add(finial);
    fountainFinialRef = finial;
    group.add(fountain);
    registerSolid('uhuru_fountain', -20, -26, 6.8, 6.8, 2.8, '#2b8ea8', 'prop');

    // Plaza benches
    const benchGeoSeat = trackGeo(new THREE.BoxGeometry(2.6, 0.14, 0.7));
    const benchGeoLeg = trackGeo(new THREE.BoxGeometry(0.18, 0.45, 0.65));
    const benchCoords: Array<[number, number, number]> = [
      [-14, -22, 0],
      [-14, -30, 0],
      [-24, -16, Math.PI / 2],
      [-34, -14, Math.PI / 2],
    ];
    for (const [bx, bz, rot] of benchCoords) {
      const b = new THREE.Group();
      b.position.set(bx, SIDEWALK_HEIGHT, bz);
      b.rotation.y = rot;
      const seat = new THREE.Mesh(benchGeoSeat, woodMat);
      seat.position.y = 0.48;
      const back = new THREE.Mesh(benchGeoSeat, woodMat);
      back.position.set(0, 0.85, -0.28);
      back.rotation.x = 0.2;
      const l1 = new THREE.Mesh(benchGeoLeg, darkMetalMat);
      l1.position.set(-1.0, 0.22, 0);
      const l2 = new THREE.Mesh(benchGeoLeg, darkMetalMat);
      l2.position.set(1.0, 0.22, 0);
      b.add(seat, back, l1, l2);
      group.add(b);
    }
  }

  // =========================================================
  // 5. MODERN COMMERCIAL GLASS TOWERS
  // =========================================================
  const addCommercialTower = (
    id: string,
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    style: 'blue' | 'gold' | 'teal',
    label?: string
  ) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(x, SIDEWALK_HEIGHT, z);

    const facadeMat =
      style === 'blue'
        ? archMats.skyBlueGlass
        : style === 'gold'
        ? archMats.bronzeGlass
        : archMats.emeraldTealGlass;
    const frameMat = style === 'gold' ? archMats.whiteConcrete : style === 'blue' ? archMats.warmLimestone : archMats.darkAluminum;

    // Raised stone lobby entrance plinth + front entry steps
    const podiumH = 4.6;
    const podium = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, podiumH, d)),
      style === 'gold' ? archMats.bronzeLobbyGlass : archMats.brightShowroom
    );
    podium.position.y = podiumH * 0.5;
    setShadow(podium, true, true);
    bGroup.add(podium);

    // Architectural cantilevered podium cornice canopy
    const cornice = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 1.4, 0.58, d + 1.4)), frameMat);
    cornice.position.y = podiumH + 0.28;
    bGroup.add(cornice);

    // Structural colonnade columns at ground level + full-height corner pilasters
    const colGeo = trackGeo(new THREE.BoxGeometry(0.68, podiumH, 0.68));
    const lowerShaftH = (h - podiumH - 4.2) * 0.68;
    const upperShaftH = (h - podiumH - 4.2) * 0.32;
    const shaftH = lowerShaftH + upperShaftH;
    const pilGeo = trackGeo(new THREE.BoxGeometry(0.58, lowerShaftH + 0.4, 0.58));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const col = new THREE.Mesh(colGeo, frameMat);
        col.position.set(sx * (w * 0.5 - 0.15), podiumH * 0.5, sz * (d * 0.5 - 0.15));
        bGroup.add(col);
        const pil = new THREE.Mesh(pilGeo, frameMat);
        pil.position.set(sx * (w * 0.5 - 0.18), podiumH + 0.58 + lowerShaftH * 0.5, sz * (d * 0.5 - 0.18));
        bGroup.add(pil);
      }
    }

    // Welcoming cantilevered glass-and-concrete entrance canopy + framed double door & handles
    const awning = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(Math.min(w * 0.62, 8.2), 0.32, 2.8)),
      frameMat
    );
    awning.position.set(0, 3.35, d * 0.5 + 1.3);
    bGroup.add(awning);
    const awningGlow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(Math.min(w * 0.5, 6.4), 0.12, 0.18)),
      archMats.warmGlow
    );
    awningGlow.position.set(0, 3.16, d * 0.5 + 0.4);
    bGroup.add(awningGlow);
    const doorFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 2.85, 0.2)), archMats.darkAluminum);
    doorFrame.position.set(0, 1.42, d * 0.5 + 0.04);
    const doorGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.0, 2.55)), archMats.clearDoorGlass);
    doorGlass.position.set(0, 1.42, d * 0.5 + 0.16);
    for (const hx of [-0.18, 0.18]) {
      const hdl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 6)), brushedSteelMat);
      hdl.position.set(hx, 1.25, d * 0.5 + 0.22);
      bGroup.add(hdl);
    }
    bGroup.add(doorFrame, doorGlass);

    // Lower main glass curtain-wall shaft
    const lowerShaft = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w - 0.55, lowerShaftH, d - 0.55)),
      [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat]
    );
    lowerShaft.position.y = podiumH + 0.58 + lowerShaftH * 0.5;
    setShadow(lowerShaft, true, true);
    bGroup.add(lowerShaft);

    // Architectural stepped setback upper shaft (eliminates monotone boxes!)
    const setW = w * 0.86;
    const setD = d * 0.86;
    const upperShaft = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(setW, upperShaftH, setD)),
      [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat]
    );
    upperShaft.position.y = podiumH + 0.58 + lowerShaftH + upperShaftH * 0.5;
    setShadow(upperShaft, true, true);
    bGroup.add(upperShaft);

    // Crisp horizontal floor slab spandrel bands across lower shaft
    const bandCount = Math.max(3, Math.floor(lowerShaftH / 3.8));
    const bandGeo = trackGeo(new THREE.BoxGeometry(w + 0.12, 0.34, d + 0.12));
    for (let bi = 1; bi <= bandCount; bi++) {
      const band = new THREE.Mesh(bandGeo, frameMat);
      band.position.y = podiumH + 0.58 + (bi / bandCount) * lowerShaftH;
      bGroup.add(band);
    }
    // Setback sky-terrace balustrade glass rim
    const terrRail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w - 0.2, 0.9, d - 0.2)),
      archMats.smokedBalconyGlass
    );
    terrRail.position.y = podiumH + 0.58 + lowerShaftH + 0.55;
    bGroup.add(terrRail);

    // Vertical structural exoskeleton mullions
    const mullionGeo = trackGeo(new THREE.BoxGeometry(0.28, lowerShaftH, 0.34));
    const mullionsX = Math.max(3, Math.floor(w / 4.2));
    for (let mi = 1; mi < mullionsX; mi++) {
      const mx = -w * 0.5 + (mi / mullionsX) * w;
      for (const sz of [-1, 1]) {
        const rib = new THREE.Mesh(mullionGeo, frameMat);
        rib.position.set(mx, podiumH + 0.58 + lowerShaftH * 0.5, sz * (d * 0.5 - 0.16));
        bGroup.add(rib);
      }
    }
    const mullionsZ = Math.max(2, Math.floor(d / 4.6));
    for (let mi = 1; mi < mullionsZ; mi++) {
      const mz = -d * 0.5 + (mi / mullionsZ) * d;
      for (const sx of [-1, 1]) {
        const rib = new THREE.Mesh(mullionGeo, frameMat);
        rib.rotation.y = Math.PI / 2;
        rib.position.set(sx * (w * 0.5 - 0.16), podiumH + 0.58 + lowerShaftH * 0.5, mz);
        bGroup.add(rib);
      }
    }

    // Stepped crown / parapet + glowing architectural night crown strip
    const topY = podiumH + 0.58 + shaftH;
    const frameTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(setW + 0.5, 0.72, setD + 0.5)),
      frameMat
    );
    frameTop.position.y = topY + 0.36;
    bGroup.add(frameTop);

    const crown = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(setW * 0.68, 2.8, setD * 0.68)),
      frameMat
    );
    crown.position.y = topY + 1.8;
    setShadow(crown, true, true);
    bGroup.add(crown);

    const crownGlow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(setW + 0.56, 0.2, setD + 0.56)),
      archMats.warmGlow
    );
    crownGlow.position.y = topY + 0.66;
    bGroup.add(crownGlow);

    // Rooftop mechanical units (twin HVAC chillers + water tank + solar panel bank)
    const hvac = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(setW * 0.26, 1.35, setD * 0.24)),
      brushedSteelMat
    );
    hvac.position.set(-setW * 0.16, topY + 3.85, -setD * 0.08);
    bGroup.add(hvac);
    const rTank = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.85, 0.88, 1.65, 10)),
      archMats.waterTankBlack
    );
    rTank.position.set(setW * 0.2, topY + 3.9, -setD * 0.14);
    bGroup.add(rTank);
    const solar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(setW * 0.44, 0.12, setD * 0.22)),
      solarPanelMat
    );
    solar.position.set(0, topY + 3.35, setD * 0.18);
    solar.rotation.x = 0.28;
    bGroup.add(solar);

    if (h > 28) {
      const mast = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.08, 0.22, 6.8, 6)),
        brushedSteelMat
      );
      mast.position.set(-setW * 0.14, topY + 6.9, -setD * 0.08);
      bGroup.add(mast);
    }

    addDrainagePipes(bGroup, w, d, podiumH + 0.58 + lowerShaftH, archMats, trackGeo, [[-1, -1], [1, -1]]);

    if (label) {
      const signTex = createSignTexture(label, 'MJI MKUU', '#121820', '#f4f1ea', '#e59a24', maxAnisotropy);
      disposables.push(signTex);
      const sign = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(Math.min(w - 1.5, 9), 2.1)),
        trackMat(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }))
      );
      sign.position.set(0, podiumH + 1.55, d * 0.5 + 0.12);
      bGroup.add(sign);
    }

    group.add(bGroup);
    registerAo(x, z, w, d);
    registerSolid(
      id,
      x,
      z,
      w,
      d,
      h,
      style === 'blue' ? '#5e88a8' : style === 'gold' ? '#b8a586' : '#4a8584'
    );
  };

  addCommercialTower('tower_savanna_bank', 24, -44, 15, 13, 34, 'blue', 'SAVANNA BANK');
  addCommercialTower('tower_equator_hub', -44, 22, 14, 14, 29, 'teal', 'EQUATOR TECH');
  addCommercialTower('tower_rift_plaza', 44, 42, 16, 14, 32, 'gold', 'RIFT PLAZA');

  // HERO ENTERABLE CBD COMMERCIAL TOWER — "JACARANDA ONE" (`fortis_office`, Ref Photo 1 inspired!)
  // Replaces plain tower_north_1 on the wide north CBD block facing Uhuru Plaza & z = -64 boulevard
  group.add(
    buildJacarandaOneTower({
      x: -28,
      z: -92,
      w: 24,
      d: 16,
      h: 40,
      mats: archMats,
      trackGeo,
      trackMat,
      setShadow,
      registerSolid,
      registerAo,
      registry: entrances,
    })
  );

  addCommercialTower('tower_north_2', 32, -92, 16, 18, 38, 'gold', 'HARAMBEE HOUSE');
  addCommercialTower('tower_east_1', 94, -32, 16, 18, 30, 'teal');
  addCommercialTower('tower_west_1', -94, 32, 16, 16, 26, 'blue');
  addCommercialTower('tower_nw_1', -94, -94, 18, 16, 24, 'gold');
  addCommercialTower('tower_ne_1', 94, -94, 18, 18, 36, 'blue');

  // =========================================================
  // 6. RESIDENTIAL APARTMENTS (KILIMANI HEIGHTS & TERRACES)
  // =========================================================
  const addApartmentBuilding = (
    id: string,
    x: number,
    z: number,
    w: number,
    d: number,
    floors: number,
    tone: 'cream' | 'ochre',
    rotY = 0
  ) => {
    const h = floors * 3.4 + 1.2;
    const aGroup = new THREE.Group();
    aGroup.position.set(x, SIDEWALK_HEIGHT, z);
    aGroup.rotation.y = rotY;

    const wallMat = tone === 'cream' ? aptCreamMat : aptOchreMat;
    const body = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, h, d)),
      [wallMat, wallMat, roofMat, roofMat, wallMat, wallMat]
    );
    body.position.y = h * 0.5;
    setShadow(body, true, true);
    aGroup.add(body);

    // Pitched / stepped terracotta parapet roof
    const overhang = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 1.1, 0.7, d + 1.1)),
      terracottaMat
    );
    overhang.position.y = h + 0.35;
    setShadow(overhang, true, true);
    aGroup.add(overhang);

    const roofCap = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(Math.max(w, d) * 0.58, 2.8, 4)),
      terracottaMat
    );
    roofCap.rotation.y = Math.PI / 4;
    roofCap.position.y = h + 2.0;
    roofCap.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    aGroup.add(roofCap);

    // Ground brick/stone foundation plinth trim
    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.24, 1.4, d + 0.24)),
      brickAccentMat
    );
    plinth.position.y = 0.7;
    aGroup.add(plinth);

    // Cantilevered balconies with tinted glass guard panels, steel handrail & window sunshade lintels
    const balcSlabGeo = trackGeo(new THREE.BoxGeometry(3.3, 0.24, 1.25));
    const balcGlassGeo = trackGeo(new THREE.BoxGeometry(3.1, 0.74, 0.08));
    const balcTopRailGeo = trackGeo(new THREE.BoxGeometry(3.26, 0.09, 0.14));
    const acBoxGeo = trackGeo(new THREE.BoxGeometry(0.75, 0.52, 0.36));
    for (let f = 1; f < floors; f++) {
      const by = f * 3.4 + 0.6;
      for (const side of [-1, 1]) {
        for (const bx of [-w * 0.26, w * 0.26]) {
          const slab = new THREE.Mesh(balcSlabGeo, curbMat);
          slab.position.set(bx, by, side * (d * 0.5 + 0.56));
          aGroup.add(slab);
          const guard = new THREE.Mesh(balcGlassGeo, balconyGlassMat);
          guard.position.set(bx, by + 0.48, side * (d * 0.5 + 1.12));
          aGroup.add(guard);
          const rail = new THREE.Mesh(balcTopRailGeo, brushedSteelMat);
          rail.position.set(bx, by + 0.88, side * (d * 0.5 + 1.12));
          aGroup.add(rail);
        }
        // Subtle exterior split-AC compressor unit
        if (f % 2 === 1) {
          const ac = new THREE.Mesh(acBoxGeo, brushedSteelMat);
          ac.position.set(0, by + 0.45, side * (d * 0.5 + 0.18));
          aGroup.add(ac);
        }
      }
    }

    // Iconic East African rooftop water storage tanks + solar water heater panel
    const tank = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.95, 0.98, 1.85, 12)),
      tone === 'cream' ? tankBlackMat : tankBlueMat
    );
    tank.position.set(w * 0.28, h + 1.55, -d * 0.24);
    aGroup.add(tank);
    const solarHeater = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.6, 0.14, 1.5)),
      solarPanelMat
    );
    solarHeater.position.set(-w * 0.26, h + 1.18, d * 0.2);
    solarHeater.rotation.x = 0.26;
    aGroup.add(solarHeater);

    // Ground entrance portico with warm night lobby light bar
    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.3, 2.1)), darkMetalMat);
    canopy.position.set(0, 3.05, d * 0.5 + 1.0);
    aGroup.add(canopy);
    const porchLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.12, 0.14)), warmSignEmissive);
    porchLight.position.set(0, 2.84, d * 0.5 + 0.18);
    aGroup.add(porchLight);
    const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 2.8, 0.2)), lobbyGlassMat);
    door.position.set(0, 1.4, d * 0.5 + 0.05);
    aGroup.add(door);

    group.add(aGroup);
    const effW = Math.abs(Math.sin(rotY)) > 0.5 ? d : w;
    const effD = Math.abs(Math.sin(rotY)) > 0.5 ? w : d;
    registerAo(x, z, effW, effD);
    registerSolid(id, x, z, effW + 0.8, effD + 0.8, h, tone === 'cream' ? '#a69a82' : '#9c7852');
  };

  // Kilimani contemporary diagonal-balcony apartments (Reference Photo 3 inspired!)
  // apt_kilimani_1 is ENTERABLE (`kilimani_apartment` — Apt 4B & balcony overlooking Kilimani Rd!)
  group.add(
    buildKilimaniDiagonalApartment({
      id: 'apt_kilimani_1',
      x: 26,
      z: 94,
      w: 16,
      d: 12,
      floors: 5,
      rotY: Math.PI,
      entranceId: 'kilimani_apartment',
      entranceAccent: '#a78bfa',
      mats: archMats,
      trackGeo,
      trackMat,
      setShadow,
      registerSolid,
      registerAo,
      registry: entrances,
    })
  );
  // Crisp residence signboard above Kilimani Terrace entrance
  {
    const kSignTex = createSignTexture(
      'KILIMANI TERRACE',
      'CONTEMPORARY RESIDENCES · APT 4B',
      '#1a1d24',
      '#f8f5ef',
      '#a78bfa',
      maxAnisotropy
    );
    disposables.push(kSignTex);
    const kSign = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(7.2, 1.05, 0.16)),
      trackMat(new THREE.MeshStandardMaterial({ map: kSignTex, roughness: 0.36 }))
    );
    kSign.rotation.y = Math.PI;
    kSign.position.set(26, SIDEWALK_HEIGHT + 4.35, 87.45);
    group.add(kSign);
  }
  group.add(
    buildKilimaniDiagonalApartment({
      id: 'apt_kilimani_2',
      x: 46,
      z: 94,
      w: 15,
      d: 11.5,
      floors: 6,
      rotY: Math.PI,
      mats: archMats,
      trackGeo,
      trackMat,
      setShadow,
      registerSolid,
      registerAo,
    })
  );
  group.add(
    buildKilimaniDiagonalApartment({
      id: 'apt_south_w1',
      x: -32,
      z: 94,
      w: 16,
      d: 12,
      floors: 5,
      rotY: Math.PI,
      entranceId: 'juma_bedsitter',
      entranceAccent: '#34d399',
      mats: archMats,
      trackGeo,
      trackMat,
      setShadow,
      registerSolid,
      registerAo,
      registry: entrances,
    })
  );
  addApartmentBuilding('apt_south_w2', -94, 94, 16, 12, 4, 'cream', Math.PI);
  group.add(
    buildKilimaniDiagonalApartment({
      id: 'apt_south_e1',
      x: 94,
      z: 94,
      w: 16,
      d: 12,
      floors: 5,
      rotY: Math.PI,
      entranceId: 'juma_studio',
      entranceAccent: '#38bdf8',
      mats: archMats,
      trackGeo,
      trackMat,
      setShadow,
      registerSolid,
      registerAo,
      registry: entrances,
    })
  );
  addApartmentBuilding('apt_east_2', 94, 34, 15, 12, 4, 'ochre', -Math.PI / 2);
  {
    const loftDoor = buildAnimatedEntranceAssembly({
      id: 'juma_executive_loft',
      style: 'sliding_glass',
      width: 2.6,
      height: 2.8,
      accentColor: '#f59e0b',
      worldX: 86.2,
      worldZ: 34.0,
      mats: archMats,
      trackGeo,
      trackMat,
      registry: entrances,
    });
    loftDoor.rotation.y = -Math.PI / 2;
    loftDoor.position.set(87.9, SIDEWALK_HEIGHT + 0.02, 34.0);
    group.add(loftDoor);
  }
  addApartmentBuilding('apt_sw_corner', -45, 44, 13, 10, 4, 'cream', 0);

  // =========================================================
  // 7. AFRICAN-STYLE LOCAL SHOPS (DUKAS) — INCLUDING BRIAN'S DUKA
  // =========================================================
  const addDuka = (
    id: string,
    x: number,
    z: number,
    w: number,
    d: number,
    wallHex: number,
    awningTex: THREE.Texture,
    title: string,
    subtitle: string,
    signBg: string,
    accent: string,
    rotY = 0
  ) => {
    const h = 4.6;
    const dGroup = new THREE.Group();
    dGroup.position.set(x, SIDEWALK_HEIGHT, z);
    dGroup.rotation.y = rotY;

    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.concreteWall,
        color: wallHex,
        roughness: 0.86,
      })
    );
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), wallMat);
    body.position.y = h * 0.5;
    setShadow(body, true, true);
    dGroup.add(body);

    // Corrugated mabati parapet roof cap + slight top plinth band
    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.55, 0.54, d + 0.55)), terracottaMat);
    cap.position.y = h + 0.27;
    dGroup.add(cap);

    // Striped tilted storefront awning
    const awningMat = trackMat(
      new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.72, side: THREE.DoubleSide })
    );
    const awning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.15, 0.14, 2.45)), awningMat);
    awning.position.set(0, 3.05, d * 0.5 + 1.05);
    awning.rotation.x = 0.26;
    setShadow(awning, true, false);
    dGroup.add(awning);

    // Hanging warm storefront bulb beneath awning
    const porchBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 7, 6)), warmSignEmissive);
    porchBulb.position.set(0.2, 2.74, d * 0.5 + 0.9);
    dGroup.add(porchBulb);

    // Support poles for awning
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.75, 8));
    for (const sx of [-1, 1]) {
      const pole = new THREE.Mesh(poleGeo, darkMetalMat);
      pole.position.set(sx * (w * 0.5 - 0.35), 1.38, d * 0.5 + 2.05);
      dGroup.add(pole);
    }

    // Framed storefront glass window with warm recessed interior depth, shelves & security door
    const winW = w * 0.42;
    const innerBack = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(winW - 0.14, 1.72)),
      warmSignEmissive
    );
    innerBack.position.set(-w * 0.2, 1.65, d * 0.5 + 0.015);
    dGroup.add(innerBack);
    const shelfGeo = trackGeo(new THREE.BoxGeometry(winW - 0.18, 0.07, 0.09));
    for (const sy of [1.2, 1.68, 2.12]) {
      const sh = new THREE.Mesh(shelfGeo, woodMat);
      sh.position.set(-w * 0.2, sy, d * 0.5 + 0.045);
      dGroup.add(sh);
    }
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW, 1.85, 0.12)), lobbyGlassMat);
    win.position.set(-w * 0.2, 1.65, d * 0.5 + 0.075);
    dGroup.add(win);
    const mullionV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.9, 0.19)), darkMetalMat);
    mullionV.position.set(-w * 0.2, 1.65, d * 0.5 + 0.08);
    const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW + 0.24, 0.14, 0.3)), curbMat);
    sill.position.set(-w * 0.2, 0.72, d * 0.5 + 0.1);
    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW + 0.28, 0.12, 0.26)), curbMat);
    lintel.position.set(-w * 0.2, 2.58, d * 0.5 + 0.09);
    dGroup.add(mullionV, sill, lintel);

    const door = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.4, 2.45, 0.18)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x22384c, roughness: 0.42, metalness: 0.38 }))
    );
    door.position.set(w * 0.24, 1.22, d * 0.5 + 0.04);
    const doorHandle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.48, 6)),
      brushedSteelMat
    );
    doorHandle.position.set(w * 0.24 - 0.46, 1.15, d * 0.5 + 0.16);
    const doorGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.92, 0.06)), lobbyGlassMat);
    doorGlass.position.set(w * 0.24, 1.78, d * 0.5 + 0.12);
    dGroup.add(door, doorHandle, doorGlass);

    // Hand-painted African signboard
    const signTex = createSignTexture(title, subtitle, signBg, '#f9f6ef', accent, maxAnisotropy);
    disposables.push(signTex);
    const signBoard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w - 0.3, 1.25, 0.18)),
      trackMat(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.44 }))
    );
    signBoard.position.set(0, 4.05, d * 0.5 + 0.12);
    dGroup.add(signBoard);

    // Display wooden crate with vibrant produce items outside
    const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.72, 0.82)), woodMat);
    crate.position.set(-w * 0.24, 0.36, d * 0.5 + 0.8);
    dGroup.add(crate);
    const itemGeo = trackGeo(new THREE.SphereGeometry(0.22, 6, 5));
    const itemColors = [0xe84d2c, 0xf2b705, 0x3b8c3e];
    for (let k = 0; k < 3; k++) {
      const it = new THREE.Mesh(
        itemGeo,
        trackMat(new THREE.MeshStandardMaterial({ color: itemColors[k], roughness: 0.62 }))
      );
      it.scale.set(1.1, 0.68, 0.9);
      it.position.set(-w * 0.24 + (k - 1) * 0.44, 0.78, d * 0.5 + 0.8);
      dGroup.add(it);
    }

    if (id === 'brians_duka') {
      const animDoor = buildAnimatedEntranceAssembly({
        id: 'duka_interior',
        style: 'double_swing',
        width: 2.1,
        height: 2.55,
        accentColor: '#38bdf8',
        worldX: -18.0,
        worldZ: 18.0,
        mats: archMats,
        trackGeo,
        trackMat,
        registry: entrances,
      });
      animDoor.position.set(w * 0.24, 0.02, d * 0.5 + 0.08);
      dGroup.add(animDoor);
    }
    addDrainagePipes(dGroup, w, d, h, archMats, trackGeo, [[-1, 1], [1, -1]]);
    const rTank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.58, 0.62, 1.15, 8)), archMats.waterTankBlack);
    rTank.position.set(-w * 0.3, h + 0.92, -d * 0.24);
    dGroup.add(rTank);

    group.add(dGroup);
    const effW = Math.abs(Math.sin(rotY)) > 0.5 ? d : w;
    const effD = Math.abs(Math.sin(rotY)) > 0.5 ? w : d;
    registerAo(x, z, effW, effD);
    registerSolid(id, x, z, effW, effD, h, signBg);
  };

  // Brian's Duka — facing east toward Central Avenue (x=0), right next to player's path
  addDuka(
    'brians_duka',
    -24,
    18,
    10.5,
    8.0,
    0xe2c799,
    textures.dukaAwningGreen,
    "BRIAN'S DUKA",
    'OUTFITS · KITENGE · COLD DRINKS',
    '#14532d',
    '#f4d35e',
    Math.PI / 2
  );
  // Neighboring Duka row shops
  addDuka(
    'duka_mpesa',
    -24,
    29,
    8.5,
    7.5,
    0xd8e8dc,
    textures.dukaAwningBlue,
    'M-CASH & CYBER',
    'AGENTS · AIRTIME · PRINT',
    '#0f4c5c',
    '#4ade80',
    Math.PI / 2
  );
  addDuka(
    'duka_kinyozi',
    -35,
    36,
    8.0,
    7.0,
    0xead2c5,
    textures.dukaAwningRed,
    'SAVANNA KINYOZI',
    'FRESH CUTS · GROOMING',
    '#7f1d1d',
    '#fbbf24',
    0
  );

  // =========================================================
  // 8. AMINA'S KITCHEN RESTAURANT + OUTDOOR PATIO
  // =========================================================
  {
    const rx = 25;
    const rz = 20;
    const rest = new THREE.Group();
    rest.position.set(rx, SIDEWALK_HEIGHT, rz);
    rest.rotation.y = -Math.PI / 2; // Faces west toward Central Avenue

    const body = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(13, 5.4, 9.5)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: textures.concreteWall,
          color: 0xeed7bd,
          roughness: 0.82,
        })
      )
    );
    body.position.y = 2.7;
    setShadow(body, true, true);
    rest.add(body);

    const lowerTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(13.15, 1.3, 9.65)),
      terracottaMat
    );
    lowerTrim.position.y = 0.65;
    rest.add(lowerTrim);

    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.0, 0.8, 10.5)), terracottaMat);
    roof.position.y = 5.6;
    setShadow(roof, true, true);
    rest.add(roof);

    // Warm illuminated storefront windows flanking animated double-swing restaurant doors
    const frontGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 2.6, 0.16)), archMats.brightShowroom);
    frontGlass.position.set(0, 2.05, 4.74);
    rest.add(frontGlass);
    const kitchenDoor = buildAnimatedEntranceAssembly({
      id: 'kitchen_interior',
      style: 'double_swing',
      width: 2.4,
      height: 2.65,
      accentColor: '#fb7185',
      worldX: 18.2,
      worldZ: 20.0,
      mats: archMats,
      trackGeo,
      trackMat,
      registry: entrances,
    });
    kitchenDoor.position.set(0, 0.02, 4.82);
    rest.add(kitchenDoor);
    addDrainagePipes(rest, 13, 9.5, 5.4, archMats, trackGeo, [[-1, 1], [1, 1]]);
    const kHoodVent = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.52, 1.4, 8)), brushedSteelMat);
    kHoodVent.position.set(3.2, 6.5, -1.8);
    rest.add(kHoodVent);

    // Big restaurant signboard
    const rSignTex = createSignTexture(
      "AMINA'S KITCHEN",
      'NYAMA CHOMA · PILAU · CHAI',
      '#7c2d12',
      '#fff7ed',
      '#f59e0b',
      maxAnisotropy
    );
    disposables.push(rSignTex);
    const rSign = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(11.6, 1.55, 0.24)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: rSignTex,
          emissive: new THREE.Color(0x552208),
          emissiveIntensity: 0.25,
          roughness: 0.4,
        })
      )
    );
    rSign.position.set(0, 4.55, 4.9);
    rest.add(rSign);

    // Shaded timber patio pergola
    const pergolaRoof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(12.2, 0.16, 4.8)),
      trackMat(new THREE.MeshStandardMaterial({ map: textures.dukaAwningRed, roughness: 0.78 }))
    );
    pergolaRoof.position.set(0, 3.45, 7.15);
    pergolaRoof.rotation.x = 0.12;
    setShadow(pergolaRoof, true, false);
    rest.add(pergolaRoof);

    const postGeo = trackGeo(new THREE.BoxGeometry(0.22, 3.3, 0.22));
    for (const px of [-5.8, -1.9, 1.9, 5.8]) {
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(px, 1.65, 9.3);
      rest.add(post);
      // Warm hanging patio lantern
      const lantern = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 8)), warmSignEmissive);
      lantern.position.set(px, 3.0, 9.1);
      rest.add(lantern);
    }

    // 3 Outdoor round tables + chairs
    const tableTopGeo = trackGeo(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 12));
    const tableLegGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.22, 0.78, 8));
    const chairGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.48, 0.45));
    for (const tx of [-3.8, 0, 3.8]) {
      const top = new THREE.Mesh(tableTopGeo, woodMat);
      top.position.set(tx, 0.8, 7.2);
      const leg = new THREE.Mesh(tableLegGeo, darkMetalMat);
      leg.position.set(tx, 0.4, 7.2);
      rest.add(top, leg);
      for (const cz of [-0.95, 0.95]) {
        const ch = new THREE.Mesh(chairGeo, terracottaMat);
        ch.position.set(tx, 0.24, 7.2 + cz);
        rest.add(ch);
      }
    }

    group.add(rest);
    registerAo(rx, rz, 10.2, 13.2);
    registerSolid('aminas_kitchen', rx, rz, 10.2, 13.2, 6.0, '#9a3412');
  }

  // Secondary coffee cafe beside Amina's
  addDuka(
    'cafe_java_ridge',
    42,
    20,
    9.5,
    8.5,
    0xf1e7d8,
    textures.dukaAwningRed,
    'HIGHLAND COFFEE',
    'KENYAN AA · PASTRIES',
    '#3b2314',
    '#f59e0b',
    0
  );

  // Central Station Café & Transit Office (right across from Malik at Central Grand Station!)
  {
    const scx = 42;
    const scz = 112;
    const scGroup = new THREE.Group();
    scGroup.position.set(scx, SIDEWALK_HEIGHT, scz);
    scGroup.rotation.y = Math.PI / 2;

    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.concreteWall,
        color: 0xe9dcc9,
        roughness: 0.82,
      })
    );
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.0, 4.9, 8.6)), wallMat);
    body.position.y = 2.45;
    setShadow(body, true, true);
    scGroup.add(body);

    const roofTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 0.56, 9.2)), terracottaMat);
    roofTrim.position.y = 5.1;
    scGroup.add(roofTrim);

    const awning = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(9.6, 0.14, 2.5)),
      trackMat(new THREE.MeshStandardMaterial({ map: textures.dukaAwningGreen, roughness: 0.72, side: THREE.DoubleSide }))
    );
    awning.position.set(0, 3.15, 5.25);
    awning.rotation.x = 0.24;
    scGroup.add(awning);

    const winGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 2.2, 0.12)), warmSignEmissive);
    winGlow.position.set(-2.0, 1.55, 4.32);
    const winGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.5, 2.25, 0.16)), lobbyGlassMat);
    winGlass.position.set(-2.0, 1.55, 4.38);
    scGroup.add(winGlow, winGlass);

    const scSignTex = createSignTexture(
      'STATION CAFÉ & TRANSIT',
      'CHAI · HIGHLAND ROAST · OFFICE',
      '#142530',
      '#f8f5ef',
      '#e59a24',
      maxAnisotropy
    );
    disposables.push(scSignTex);
    const scSign = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(9.2, 1.25, 0.18)),
      trackMat(new THREE.MeshStandardMaterial({ map: scSignTex, roughness: 0.4 }))
    );
    scSign.position.set(0, 4.15, 4.42);
    scGroup.add(scSign);

    const scDoor = buildAnimatedEntranceAssembly({
      id: 'station_cafe',
      style: 'double_swing',
      width: 2.2,
      height: 2.65,
      accentColor: '#e59a24',
      worldX: 47.4,
      worldZ: 112.0,
      mats: archMats,
      trackGeo,
      trackMat,
      registry: entrances,
    });
    // Local x = +0.0 maps to world z = 112; local z = +4.4 maps to world x = 46.4 (threshold at 47.4)
    scDoor.position.set(0.0, 0.02, 4.38);
    scGroup.add(scDoor);

    group.add(scGroup);
    registerAo(scx, scz, 8.6, 10.0);
    registerSolid('station_cafe_bldg', scx, scz, 8.8, 10.2, 5.2, '#e59a24');
  }

  // =========================================================
  // 9. SAFARI PETROL STATION (NW OUTER BLOCK -96, -32)
  // =========================================================
  {
    const fx = -96;
    const fz = -32;
    const fuel = new THREE.Group();
    fuel.position.set(fx, SIDEWALK_HEIGHT, fz);

    // Concrete forecourt slab
    const forecourt = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(34, 28)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x565c64, roughness: 0.84 }))
    );
    forecourt.rotation.x = -Math.PI / 2;
    forecourt.position.set(4, 0.02, 0);
    fuel.add(forecourt);

    // Tall illuminated red & gold cantilevered canopy
    const canopy = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(15, 1.35, 22)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.4 }))
    );
    canopy.position.set(6, 5.6, 0);
    setShadow(canopy, true, true);
    fuel.add(canopy);

    const fascia = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(15.3, 0.65, 22.3)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xc82820, roughness: 0.35 }))
    );
    fascia.position.set(6, 5.9, 0);
    fuel.add(fascia);

    const underGlow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(13, 19)),
      warmSignEmissive
    );
    underGlow.rotation.x = Math.PI / 2;
    underGlow.position.set(6, 4.91, 0);
    fuel.add(underGlow);

    // Support columns + fuel pump islands
    const fuelPumpMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe59a24, roughness: 0.35, metalness: 0.45 })
    );
    for (const pz of [-6, 6]) {
      const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 5.2, 0.9)), brushedSteelMat);
      col.position.set(6, 2.6, pz);
      fuel.add(col);

      const island = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.25, 5.2)), curbMat);
      island.position.set(6, 0.13, pz);
      fuel.add(island);

      for (const dz of [-1.5, 1.5]) {
        const pump = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 1.75, 0.65)), fuelPumpMat);
        pump.position.set(6, 1.1, pz + dz);
        fuel.add(pump);
      }
      registerSolid(`fuel_island_${pz}`, fx + 6, fz + pz, 2.4, 5.4, 2.5, '#c82820', 'prop');
    }

    // Mini-mart kiosk behind pumps (plinth + glazed retail frontage + red fascia header)
    const mart = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(9, 4.5, 16)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xe5e0d5, roughness: 0.78 }))
    );
    mart.position.set(-8, 2.25, 0);
    setShadow(mart, true, true);
    fuel.add(mart);
    const martGlazing = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 2.55, 12.6)),
      lobbyGlassMat
    );
    martGlazing.position.set(-3.45, 1.5, 0);
    fuel.add(martGlazing);
    const martHeader = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.38, 0.72, 16.2)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45 }))
    );
    martHeader.position.set(-3.4, 4.12, 0);
    fuel.add(martHeader);
    const martAwning = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.5, 0.14, 14.2)),
      darkMetalMat
    );
    martAwning.position.set(-2.75, 3.05, 0);
    fuel.add(martAwning);

    const signTex = createSignTexture(
      'SAFARI PETROL',
      'SUPER · DIESEL · MART 24H',
      '#b91c1c',
      '#ffffff',
      '#facc15',
      maxAnisotropy
    );
    disposables.push(signTex);
    const canopySign = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(14, 1.4)),
      trackMat(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.38 }))
    );
    canopySign.rotation.y = Math.PI / 2;
    canopySign.position.set(13.7, 5.7, 0);
    fuel.add(canopySign);

    // Tall roadside price totem
    const totem = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.7, 8.5, 2.4)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.45 }))
    );
    totem.position.set(20, 4.25, -13);
    fuel.add(totem);
    const totemCap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.85, 1.4, 2.6)),
      warmSignEmissive
    );
    totemCap.position.set(20, 7.8, -13);
    fuel.add(totemCap);

    group.add(fuel);
    registerAo(fx - 8, fz, 9.2, 16.2);
    registerSolid('safari_mart', fx - 8, fz, 9.2, 16.2, 4.6, '#b91c1c');
    minimapBuildings.push({ x: fx + 6, z: fz, w: 15, d: 22, color: '#dc2626' });
  }

  // =========================================================
  // 10. SOKO OPEN-AIR MARKET (NE BLOCK 34, -22)
  // =========================================================
  {
    const stallColors = [0xb8332a, 0xd98a1e, 0x1f6e4a, 0x264c7d, 0x8b3a62];
    const produceColors = [0xe84d2c, 0xf2b705, 0x3b8c3e, 0xf27d16];
    const canopyMats = stallColors.map((color) =>
      trackMat(new THREE.MeshStandardMaterial({ color, roughness: 0.78 }))
    );
    const produceMats = produceColors.map((color) =>
      trackMat(new THREE.MeshStandardMaterial({ color, roughness: 0.65 }))
    );
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6));
    const counterGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.85, 1.3));
    const roofGeo = trackGeo(new THREE.BoxGeometry(3.9, 0.12, 2.7));
    const moundGeo = trackGeo(new THREE.SphereGeometry(0.32, 7, 5));

    const stallPositions: Array<[number, number, number]> = [
      [20, -18, 0],
      [26, -18, 0],
      [32, -18, 0],
      [38, -18, 0],
      [20, -27, Math.PI],
      [26, -27, Math.PI],
      [32, -27, Math.PI],
      [38, -27, Math.PI],
    ];

    stallPositions.forEach(([sx, sz, rot], idx) => {
      const st = new THREE.Group();
      st.position.set(sx, SIDEWALK_HEIGHT, sz);
      st.rotation.y = rot;

      const canopy = new THREE.Mesh(roofGeo, canopyMats[idx % canopyMats.length]);
      canopy.position.set(0, 2.55, 0);
      canopy.rotation.x = 0.16;
      setShadow(canopy, true, false);
      st.add(canopy);

      for (const px of [-1.65, 1.65]) {
        for (const pz of [-1.05, 1.05]) {
          const p = new THREE.Mesh(postGeo, woodMat);
          p.position.set(px, 1.3, pz);
          st.add(p);
        }
      }

      const counter = new THREE.Mesh(counterGeo, woodMat);
      counter.position.set(0, 0.42, 0.2);
      st.add(counter);

      // Produce displays
      for (let m = -1; m <= 1; m++) {
        const prod = new THREE.Mesh(
          moundGeo,
          produceMats[(idx + m + 4) % produceMats.length]
        );
        prod.scale.set(1.3, 0.65, 0.9);
        prod.position.set(m * 1.0, 0.92, 0.2);
        st.add(prod);
      }

      group.add(st);
      registerSolid(`soko_stall_${idx}`, sx, sz, 3.6, 2.0, 2.6, '#2f7d4f', 'prop');
    });

    // Soko Market arched welcome gate
    const gateTex = createSignTexture(
      'SOKO MARKET',
      'FRESH PRODUCE · FABRICS · CRAFTS',
      '#1e3a2f',
      '#f8f5ec',
      '#f59e0b',
      maxAnisotropy
    );
    disposables.push(gateTex);
    const gateGroup = new THREE.Group();
    gateGroup.position.set(14, SIDEWALK_HEIGHT, -22.5);
    gateGroup.rotation.y = Math.PI / 2;
    const gPost = trackGeo(new THREE.BoxGeometry(0.45, 4.4, 0.45));
    const gp1 = new THREE.Mesh(gPost, terracottaMat);
    gp1.position.set(-3.2, 2.2, 0);
    const gp2 = new THREE.Mesh(gPost, terracottaMat);
    gp2.position.set(3.2, 2.2, 0);
    const gSign = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(7.2, 1.35, 0.3)),
      trackMat(new THREE.MeshStandardMaterial({ map: gateTex, roughness: 0.48 }))
    );
    gSign.position.set(0, 4.2, 0);
    gateGroup.add(gp1, gp2, gSign);
    group.add(gateGroup);
    minimapBuildings.push({ x: 29, z: -22.5, w: 24, d: 13, color: '#2f7d4f' });
  }

  // =========================================================
  // 11. BUS STOPS (MATATU STAGES) & PARKING AREAS
  // =========================================================
  const addBusStop = (x: number, z: number, rotY: number, routeText: string) => {
    const bs = new THREE.Group();
    bs.position.set(x, SIDEWALK_HEIGHT, z);
    bs.rotation.y = rotY;

    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 2.3, 0.14)), lobbyGlassMat);
    back.position.set(0, 1.35, -0.75);
    bs.add(back);

    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 0.18, 2.1)), darkMetalMat);
    roof.position.set(0, 2.65, 0.05);
    roof.rotation.x = -0.08;
    setShadow(roof, true, false);
    bs.add(roof);

    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.82, 0.22, 0.12)), roadLineYellowMat);
    stripe.position.set(0, 2.65, 1.08);
    bs.add(stripe);

    const postGeo = trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 8));
    for (const px of [-2.4, 2.4]) {
      const p = new THREE.Mesh(postGeo, brushedSteelMat);
      p.position.set(px, 1.3, -0.7);
      bs.add(p);
    }

    const bench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 0.14, 0.55)), woodMat);
    bench.position.set(0, 0.52, -0.25);
    bs.add(bench);

    // Waiting queue guardrail bar & base plinth
    const guardRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.08, 0.08)), brushedSteelMat);
    guardRail.position.set(-0.2, 0.88, 0.85);
    bs.add(guardRail);
    for (const gx of [-2.1, 0, 1.8]) {
      const gp = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 6)), brushedSteelMat);
      gp.position.set(gx, 0.45, 0.85);
      bs.add(gp);
    }

    const sTex = createSignTexture('MATATU STAGE', routeText, '#111827', '#facc15', '#2dd4bf', maxAnisotropy);
    disposables.push(sTex);
    const poleSign = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8)), brushedSteelMat);
    poleSign.position.set(3.2, 1.6, 0.2);
    const board = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.7, 0.75, 0.1)),
      trackMat(new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.45 }))
    );
    board.position.set(3.2, 2.9, 0.2);
    bs.add(poleSign, board);

    group.add(bs);
  };

  addBusStop(9.5, -14, -Math.PI / 2, 'CBD · KILIMANI');
  addBusStop(-9.5, 42, Math.PI / 2, 'WESTGATE · SOKO');
  addBusStop(16, 55, 0, 'SOUTH RING');

  // Parking Areas: Central Taxi Rank (-20, 48) + Soko Parking (47, -18)
  const addParkingLot = (cx: number, cz: number, w: number, d: number, bays: number, color: 'yellow' | 'white') => {
    const lot = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, d)), asphaltMat);
    lot.rotation.x = -Math.PI / 2;
    lot.position.set(cx, SIDEWALK_HEIGHT + 0.02, cz);
    setShadow(lot, false, true);
    group.add(lot);

    const lineMat = color === 'yellow' ? roadLineYellowMat : roadLineWhiteMat;
    const step = w / bays;
    for (let i = 0; i <= bays; i++) {
      const lx = cx - w * 0.5 + i * step;
      const stripe = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.18, d - 1.2)), lineMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(lx, SIDEWALK_HEIGHT + 0.035, cz);
      group.add(stripe);
    }
  };

  addParkingLot(-22, 48, 22, 10, 5, 'yellow'); // Kevin's Central Taxi Rank
  addParkingLot(46, -24, 12, 20, 3, 'white'); // Soko Market Parking
  addParkingLot(20, 46, 18, 9, 4, 'white'); // Amina's & Plaza Parking

  // =========================================================
  // 12. INSTANCED TREES: JACARANDA (PURPLE), ACACIA & PALMS
  // =========================================================
  const treeSpots: Array<{ x: number; z: number; kind: 'jacaranda' | 'acacia' | 'palm'; scale: number }> = [];

  // Boulevard lined trees along sidewalks
  const boulevardCoords = [-48, -28, -14, 14, 30, 48];
  for (const p of boulevardCoords) {
    // Along X = 0 avenue
    if (Math.abs(p - 20) > 8 && Math.abs(p - 18) > 8 && Math.abs(p + 14) > 5) {
      treeSpots.push({ x: -8.8, z: p, kind: 'jacaranda', scale: 0.92 + ((Math.abs(p) * 7) % 10) * 0.025 });
      treeSpots.push({ x: 8.8, z: p, kind: 'jacaranda', scale: 0.9 + ((Math.abs(p) * 11) % 10) * 0.025 });
    }
    // Along Z = 0 boulevard
    treeSpots.push({ x: p, z: -8.8, kind: p % 28 === 0 ? 'palm' : 'jacaranda', scale: 0.95 });
    treeSpots.push({ x: p, z: 8.8, kind: p % 28 === 0 ? 'palm' : 'acacia', scale: 0.95 });
    // Along Z = 64 Kilimani residential boulevard
    treeSpots.push({ x: p, z: 73, kind: 'jacaranda', scale: 1.05 });
    treeSpots.push({ x: p, z: -73, kind: 'acacia', scale: 1.08 });
    // Along X = ±64 outer avenues
    treeSpots.push({ x: -73, z: p, kind: 'acacia', scale: 1.0 });
    treeSpots.push({ x: 73, z: p, kind: 'jacaranda', scale: 1.02 });
  }

  // Uhuru Plaza ornamental palms
  treeSpots.push(
    { x: -12, z: -48, kind: 'palm', scale: 1.15 },
    { x: -50, z: -48, kind: 'palm', scale: 1.1 },
    { x: -50, z: -14, kind: 'jacaranda', scale: 1.12 },
    { x: -24, z: -50, kind: 'jacaranda', scale: 1.05 }
  );

  // Outer rolling highland acacia grove & Rift foothills clusters (leaving south ocean, urban corners & runway corridors open)
  const rockSpots: Array<{ x: number; z: number; sx: number; sy: number; sz: number; rotY: number; rotX: number; tint: number }> = [];
  for (let i = 0; i < 296; i++) {
    const clusterAngle = (i / 296) * Math.PI * 2 + Math.sin(i * 1.7) * 0.09;
    const cosA = Math.cos(clusterAngle);
    const sinA = Math.sin(clusterAngle);
    const squareScale = 1 / Math.max(Math.abs(cosA), Math.abs(sinA), 0.001);
    const band = (i % 5) * 40;
    const jitter = ((i * 53) % 34);
    const dist = (PLAYABLE_HALF_EXTENT + 22) * squareScale + band + jitter;
    const tx = cosA * dist;
    const tz = sinA * dist;
    if (Math.max(Math.abs(tx), Math.abs(tz)) <= PLAYABLE_HALF_EXTENT + 18) continue;
    if (Math.max(Math.abs(tx), Math.abs(tz)) > 775) continue;
    if (tz > 180) continue; // Keep Pwani Indian Ocean horizon & coast completely clear
    // Keep MKIA Runway 09/27 approach & Pwani airstrip approach clear
    if (tx < -100 && Math.abs(tz + 250) < 42) continue;
    if (tx > 100 && Math.abs(tz - 185) < 38) continue;
    if (Math.abs(tx) < 18 || Math.abs(tz) < 18) continue;
    treeSpots.push({
      x: tx,
      z: tz,
      kind: i % 5 === 0 ? 'jacaranda' : 'acacia',
      scale: 1.15 + ((i * 19) % 12) * 0.08,
    });
  }

  for (let i = 0; i < 220; i++) {
    const angle = (i / 220) * Math.PI * 2 + Math.cos(i * 2.3) * 0.08;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const squareScale = 1 / Math.max(Math.abs(cosA), Math.abs(sinA), 0.001);
    const dist = (PLAYABLE_HALF_EXTENT + 28) * squareScale + ((i * 61) % 210);
    const rx = cosA * dist;
    const rz = sinA * dist;
    if (Math.max(Math.abs(rx), Math.abs(rz)) <= PLAYABLE_HALF_EXTENT + 24) continue;
    if (Math.max(Math.abs(rx), Math.abs(rz)) > 780) continue;
    if (rz > 205) continue;
    if (rx < -100 && Math.abs(rz + 250) < 44) continue;
    if (rx > 100 && Math.abs(rz - 185) < 40) continue;
    rockSpots.push({
      x: rx,
      z: rz,
      sx: 1.8 + ((i * 7) % 10) * 0.34,
      sy: 0.95 + ((i * 11) % 8) * 0.22,
      sz: 1.6 + ((i * 13) % 9) * 0.32,
      rotY: (i * 1.41) % (Math.PI * 2),
      rotX: ((i % 7) - 3) * 0.14,
      tint: i % 3 === 0 ? 0x6b6359 : i % 3 === 1 ? 0x7e7262 : 0x58524a,
    });
  }

  // GPU vertex wind animation uniforms (zero per-frame matrix uploads!)
  const windUniforms = {
    uWindTime: { value: 0 },
    uWindStrength: { value: 1.0 },
  };
  const attachWindSway = (
    mat: THREE.MeshStandardMaterial,
    ampX: number,
    ampY: number,
    freq: number
  ) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windUniforms.uWindTime;
      shader.uniforms.uWindStrength = windUniforms.uWindStrength;
      shader.vertexShader =
        `uniform float uWindTime;\nuniform float uWindStrength;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float wPhase = uWindTime * ${freq.toFixed(2)} + position.x * 0.7 + position.z * 0.6;
          #ifdef USE_INSTANCING
            wPhase += instanceMatrix[3][0] * 0.11 + instanceMatrix[3][2] * 0.09;
          #endif
          float wMask = clamp((position.y + 1.2) * 0.32, 0.0, 1.4);
          transformed.x += sin(wPhase) * ${ampX.toFixed(3)} * wMask * uWindStrength;
          transformed.z += cos(wPhase * 0.82) * ${(ampX * 0.72).toFixed(3)} * wMask * uWindStrength;
          transformed.y += sin(wPhase * 1.4) * ${ampY.toFixed(3)} * wMask * uWindStrength;
          `
        );
    };
    mat.customProgramCacheKey = () => `mji_wind_${ampX}_${ampY}_${freq}`;
  };

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.36, 4.2, 8));
  trunkGeo.translate(0, 2.1, 0);
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.bark,
      bumpMap: textures.bark,
      bumpScale: 0.06,
      color: 0xa48a70,
      roughness: 0.94,
    })
  );
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);

  const jacarandaSpots = treeSpots.filter((t) => t.kind === 'jacaranda');
  const acaciaSpots = treeSpots.filter((t) => t.kind === 'acacia');
  const palmSpots = treeSpots.filter((t) => t.kind === 'palm');
  const forkedSpots = [...jacarandaSpots, ...acaciaSpots];

  // Upper angled branch forks for natural non-lollipop silhouettes (1 instanced draw call)
  const branchGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.15, 2.2, 6));
  branchGeo.translate(0, 1.1, 0);
  const branchInst = new THREE.InstancedMesh(branchGeo, trunkMat, forkedSpots.length * 3);

  // Jacaranda: 3-cluster lush sculpted violet/lavender bloom crown
  const jacCanopyGeo = trackGeo(new THREE.IcosahedronGeometry(2.35, 1));
  const jacCanopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      bumpMap: textures.grassBump,
      bumpScale: 0.05,
    })
  );
  attachWindSway(jacCanopyMat, 0.14, 0.04, 1.55);
  const jacInst = new THREE.InstancedMesh(jacCanopyGeo, jacCanopyMat, jacarandaSpots.length * 3);

  // Fallen violet jacaranda petal rings beneath urban boulevard trees
  const urbanJacs = jacarandaSpots.filter(
    (t) => Math.max(Math.abs(t.x), Math.abs(t.z)) <= PLAYABLE_HALF_EXTENT
  );
  const petalGeo = trackGeo(new THREE.CircleGeometry(2.55, 12));
  petalGeo.rotateX(-Math.PI / 2);
  const petalMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x9b7ed0,
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, urbanJacs.length);

  // Acacia: iconic 2-tier flat-topped East African umbrella crown
  const acCanopyGeo = trackGeo(new THREE.CylinderGeometry(3.75, 1.85, 1.15, 10));
  const acCanopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.87,
      bumpMap: textures.grassBump,
      bumpScale: 0.045,
    })
  );
  attachWindSway(acCanopyMat, 0.12, 0.03, 1.35);
  const acInst = new THREE.InstancedMesh(acCanopyGeo, acCanopyMat, acaciaSpots.length * 2);

  // Palm: true composite 8-frond arched radiating crown + coconut cluster
  const palmCrownGeo = trackGeo(buildArchedPalmCrownGeometry());
  const palmMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      side: THREE.DoubleSide,
    })
  );
  attachWindSway(palmMat, 0.22, 0.07, 1.85);
  const palmInst = new THREE.InstancedMesh(palmCrownGeo, palmMat, palmSpots.length * 2);

  const cocoGeo = trackGeo(new THREE.SphereGeometry(0.18, 6, 5));
  const cocoMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b321d, roughness: 0.82 }));
  const cocoInst = new THREE.InstancedMesh(cocoGeo, cocoMat, palmSpots.length * 3);

  const tmpColor = new THREE.Color();
  treeSpots.forEach((t, i) => {
    const baseY =
      Math.max(Math.abs(t.x), Math.abs(t.z)) > PLAYABLE_HALF_EXTENT
        ? hillHeightAt(t.x, t.z)
        : SIDEWALK_HEIGHT;
    dummy.position.set(t.x, baseY, t.z);
    dummy.rotation.set(0, (i * 1.7) % (Math.PI * 2), 0);
    dummy.scale.set(
      t.kind === 'palm' ? t.scale * 0.85 : t.scale,
      t.kind === 'palm' ? t.scale * 1.52 : t.scale,
      t.kind === 'palm' ? t.scale * 0.85 : t.scale
    );
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  setShadow(trunkInst, true, false);
  group.add(trunkInst);

  if (rockSpots.length > 0) {
    const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1.75, 0));
    const rockMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.94,
        metalness: 0.04,
        bumpMap: textures.sidewalkBump,
        bumpScale: 0.06,
      })
    );
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
    for (let i = 0; i < rockSpots.length; i++) {
      const r = rockSpots[i];
      const baseY = hillHeightAt(r.x, r.z) - 0.35;
      dummy.position.set(r.x, baseY, r.z);
      dummy.rotation.set(r.rotX, r.rotY, 0);
      dummy.scale.set(r.sx, r.sy, r.sz);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
      tmpColor.setHex(r.tint);
      rockInst.setColorAt(i, tmpColor);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    rockInst.computeBoundingSphere();
    setShadow(rockInst, false, true);
    group.add(rockInst);
  }

  forkedSpots.forEach((t, i) => {
    const baseY =
      Math.max(Math.abs(t.x), Math.abs(t.z)) > PLAYABLE_HALF_EXTENT
        ? hillHeightAt(t.x, t.z)
        : SIDEWALK_HEIGHT;
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2 + i * 0.8;
      dummy.position.set(t.x, baseY + 3.05 * t.scale, t.z);
      dummy.rotation.set(Math.sin(a) * 0.62, a, Math.cos(a) * 0.62);
      dummy.scale.setScalar(t.scale * (t.kind === 'acacia' ? 1.05 : 0.85));
      dummy.updateMatrix();
      branchInst.setMatrixAt(i * 3 + b, dummy.matrix);
    }
  });
  branchInst.instanceMatrix.needsUpdate = true;
  branchInst.computeBoundingSphere();
  group.add(branchInst);

  jacarandaSpots.forEach((t, i) => {
    const baseY =
      Math.max(Math.abs(t.x), Math.abs(t.z)) > PLAYABLE_HALF_EXTENT
        ? hillHeightAt(t.x, t.z)
        : SIDEWALK_HEIGHT;
    const shade = (i * 13) % 3;
    // Lower lush bloom crown
    dummy.position.set(t.x, baseY + 4.45 * t.scale, t.z);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.set(t.scale * 1.18, t.scale * 0.68, t.scale * 1.12);
    dummy.updateMatrix();
    jacInst.setMatrixAt(i * 3, dummy.matrix);
    tmpColor.setHex(shade === 0 ? 0x8668b8 : shade === 1 ? 0x9b7ed0 : 0x7356a6);
    jacInst.setColorAt(i * 3, tmpColor);

    // Side blossom cluster
    dummy.position.set(t.x - 0.9 * t.scale, baseY + 4.95 * t.scale, t.z + 0.65 * t.scale);
    dummy.scale.set(t.scale * 0.84, t.scale * 0.56, t.scale * 0.86);
    dummy.updateMatrix();
    jacInst.setMatrixAt(i * 3 + 1, dummy.matrix);
    tmpColor.setHex(shade === 0 ? 0x9476c7 : 0x7f62b5);
    jacInst.setColorAt(i * 3 + 1, tmpColor);

    // Upper sunlit offset crown
    dummy.position.set(t.x + 0.65 * t.scale, baseY + 5.55 * t.scale, t.z - 0.4 * t.scale);
    dummy.scale.set(t.scale * 0.82, t.scale * 0.58, t.scale * 0.82);
    dummy.updateMatrix();
    jacInst.setMatrixAt(i * 3 + 2, dummy.matrix);
    tmpColor.setHex(shade === 0 ? 0xae92e0 : 0x9c7fd4);
    jacInst.setColorAt(i * 3 + 2, tmpColor);
  });
  jacInst.instanceMatrix.needsUpdate = true;
  if (jacInst.instanceColor) jacInst.instanceColor.needsUpdate = true;
  jacInst.computeBoundingSphere();
  setShadow(jacInst, true, true);
  group.add(jacInst);

  urbanJacs.forEach((t, i) => {
    dummy.position.set(t.x, SIDEWALK_HEIGHT + 0.018, t.z);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.set(t.scale * 1.05, 1, t.scale * 0.92);
    dummy.updateMatrix();
    petalInst.setMatrixAt(i, dummy.matrix);
  });
  petalInst.instanceMatrix.needsUpdate = true;
  petalInst.computeBoundingSphere();
  group.add(petalInst);

  acaciaSpots.forEach((t, i) => {
    const baseY =
      Math.max(Math.abs(t.x), Math.abs(t.z)) > PLAYABLE_HALF_EXTENT
        ? hillHeightAt(t.x, t.z)
        : SIDEWALK_HEIGHT;
    const s = i % 3;
    // Lower wide umbrella tier
    dummy.position.set(t.x, baseY + 4.35 * t.scale, t.z);
    dummy.rotation.set(0, i * 1.3, 0);
    dummy.scale.set(t.scale * 1.18, t.scale * 0.86, t.scale * 1.1);
    dummy.updateMatrix();
    acInst.setMatrixAt(i * 2, dummy.matrix);
    tmpColor.setHex(s === 0 ? 0x356436 : s === 1 ? 0x44753d : 0x2b552e);
    acInst.setColorAt(i * 2, tmpColor);

    // Upper sunlit flat canopy tier
    dummy.position.set(t.x + 0.45 * t.scale, baseY + 5.15 * t.scale, t.z - 0.3 * t.scale);
    dummy.rotation.set(0, i * 1.3 + 0.7, 0);
    dummy.scale.set(t.scale * 0.78, t.scale * 0.62, t.scale * 0.74);
    dummy.updateMatrix();
    acInst.setMatrixAt(i * 2 + 1, dummy.matrix);
    tmpColor.setHex(s === 0 ? 0x4b8044 : s === 1 ? 0x588c4b : 0x3c6e3b);
    acInst.setColorAt(i * 2 + 1, tmpColor);
  });
  acInst.instanceMatrix.needsUpdate = true;
  if (acInst.instanceColor) acInst.instanceColor.needsUpdate = true;
  acInst.computeBoundingSphere();
  setShadow(acInst, true, true);
  group.add(acInst);

  palmSpots.forEach((t, i) => {
    const baseY = SIDEWALK_HEIGHT;
    const crownY = baseY + 6.25 * t.scale;
    // Outer sweeping fronds
    dummy.position.set(t.x, crownY, t.z);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    palmInst.setMatrixAt(i * 2, dummy.matrix);
    tmpColor.setHex(0x2d743e);
    palmInst.setColorAt(i * 2, tmpColor);

    // Inner younger sunlit fronds rotated 22.5 deg
    dummy.position.set(t.x, crownY + 0.28 * t.scale, t.z);
    dummy.rotation.set(0, i * 0.7 + 0.39, 0);
    dummy.scale.set(t.scale * 0.72, t.scale * 1.1, t.scale * 0.72);
    dummy.updateMatrix();
    palmInst.setMatrixAt(i * 2 + 1, dummy.matrix);
    tmpColor.setHex(0x439151);
    palmInst.setColorAt(i * 2 + 1, tmpColor);

    // 3 coconuts tucked beneath frond crown
    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * Math.PI * 2 + i;
      dummy.position.set(
        t.x + Math.cos(ca) * 0.26 * t.scale,
        crownY - 0.18 * t.scale,
        t.z + Math.sin(ca) * 0.26 * t.scale
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      cocoInst.setMatrixAt(i * 3 + c, dummy.matrix);
    }
  });
  palmInst.instanceMatrix.needsUpdate = true;
  if (palmInst.instanceColor) palmInst.instanceColor.needsUpdate = true;
  palmInst.computeBoundingSphere();
  setShadow(palmInst, true, false);
  group.add(palmInst);

  cocoInst.instanceMatrix.needsUpdate = true;
  cocoInst.computeBoundingSphere();
  group.add(cocoInst);

  // =========================================================
  // 13. INSTANCED SMART SOLAR STREETLIGHTS + NIGHT LIGHT-POOLS
  // =========================================================
  const lampTransforms: Array<{ x: number; z: number; rotY: number }> = [];
  for (const coord of ROAD_COORDS) {
    for (const p of [-42, -18, 18, 42]) {
      lampTransforms.push({ x: coord - 7.8, z: p, rotY: 0 });
      lampTransforms.push({ x: coord + 7.8, z: p, rotY: Math.PI });
      lampTransforms.push({ x: p, z: coord - 7.8, rotY: -Math.PI / 2 });
    }
  }

  const basePlinthGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.26, 0.65, 8));
  basePlinthGeo.translate(0, 0.325, 0);
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 7.2, 8));
  poleGeo.translate(0, 3.6, 0);
  const armGeo = trackGeo(new THREE.BoxGeometry(2.15, 0.11, 0.14));
  armGeo.translate(1.02, 7.12, 0);
  const solarCapGeo = trackGeo(new THREE.BoxGeometry(0.75, 0.06, 0.45));
  solarCapGeo.rotateZ(-0.18);
  solarCapGeo.translate(0.2, 7.42, 0);
  const bulbGeo = trackGeo(new THREE.BoxGeometry(0.74, 0.16, 0.36));
  bulbGeo.translate(1.88, 6.98, 0);

  const plinthInst = new THREE.InstancedMesh(basePlinthGeo, darkMetalMat, lampTransforms.length);
  const poleInst = new THREE.InstancedMesh(poleGeo, darkMetalMat, lampTransforms.length);
  const armInst = new THREE.InstancedMesh(armGeo, darkMetalMat, lampTransforms.length);
  const solarInst = new THREE.InstancedMesh(solarCapGeo, solarPanelMat, lampTransforms.length);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampTransforms.length);

  // Additive warm ground illumination pools (1 single draw call for all urban streetlights at night!)
  const lampPoolMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.lampGlowPool,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const poolGeo = trackGeo(new THREE.PlaneGeometry(11.5, 11.5));
  poolGeo.rotateX(-Math.PI / 2);
  const lampPoolInst = new THREE.InstancedMesh(poolGeo, lampPoolMat, lampTransforms.length);

  lampTransforms.forEach((l, i) => {
    dummy.position.set(l.x, SIDEWALK_HEIGHT, l.z);
    dummy.rotation.set(0, l.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    plinthInst.setMatrixAt(i, dummy.matrix);
    poleInst.setMatrixAt(i, dummy.matrix);
    armInst.setMatrixAt(i, dummy.matrix);
    solarInst.setMatrixAt(i, dummy.matrix);
    bulbInst.setMatrixAt(i, dummy.matrix);

    const bx = l.x + Math.cos(l.rotY) * 1.88;
    const bz = l.z - Math.sin(l.rotY) * 1.88;
    streetlightPositions.push(new THREE.Vector3(bx, 6.8, bz));

    dummy.position.set(bx, 0.034, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPoolInst.setMatrixAt(i, dummy.matrix);
  });
  plinthInst.instanceMatrix.needsUpdate = true;
  poleInst.instanceMatrix.needsUpdate = true;
  armInst.instanceMatrix.needsUpdate = true;
  solarInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  lampPoolInst.instanceMatrix.needsUpdate = true;
  plinthInst.computeBoundingSphere();
  poleInst.computeBoundingSphere();
  armInst.computeBoundingSphere();
  solarInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  lampPoolInst.computeBoundingSphere();
  group.add(plinthInst, poleInst, armInst, solarInst, bulbInst, lampPoolInst);

  // =========================================================
  // 14. HIGHWAY DISTRICT DIRECTION GANTRY SIGNS
  // =========================================================
  const addHighwaySign = (x: number, z: number, rotY: number, title: string, sub: string) => {
    const tex = createSignTexture(title, sub, '#14532d', '#ffffff', '#facc15', maxAnisotropy);
    disposables.push(tex);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const p1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 7.2, 8)), brushedSteelMat);
    p1.position.set(-7.6, 3.6, 0);
    const p2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 7.2, 8)), brushedSteelMat);
    p2.position.set(7.6, 3.6, 0);
    const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 0.35, 0.35)), brushedSteelMat);
    bar.position.set(0, 6.8, 0);
    const board = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(9.6, 2.0, 0.22)),
      trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }))
    );
    board.position.set(0, 6.8, 0.18);
    g.add(p1, p2, bar, board);
    group.add(g);
  };

  addHighwaySign(0, -118, 0, 'KAREN-RIDGE · OPEN', 'SUBURBS · OVERLOOK · 0.2 KM');
  addHighwaySign(0, 118, Math.PI, 'PWANI COAST · OPEN', 'PROMENADE · DHOW PIER · 0.2 KM');
  addHighwaySign(-118, 0, Math.PI / 2, 'WESTGATE HUB · OPEN', 'KIBO TOWER · GALLERIA · 0.2 KM');
  addHighwaySign(118, 0, -Math.PI / 2, 'ENTERPRISE RD · OPEN', 'CO-OP DEPOT · GARAGE · 0.2 KM');

  // Batched soft ground-contact AO aprons beneath all core buildings (1 draw call, zero colliders)
  const aoMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.buildingAo,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })
  );
  const aoInst = new THREE.InstancedMesh(unitPlane, aoMat, Math.max(1, aoAprons.length));
  aoAprons.forEach((a, i) => {
    dummy.position.set(a.x, SIDEWALK_HEIGHT + 0.016, a.z);
    dummy.rotation.set(-Math.PI / 2, 0, a.rotY);
    dummy.scale.set(a.w, a.d, 1);
    dummy.updateMatrix();
    aoInst.setMatrixAt(i, dummy.matrix);
  });
  aoInst.count = aoAprons.length;
  aoInst.instanceMatrix.needsUpdate = true;
  aoInst.computeBoundingSphere();
  group.add(aoInst);

  // =========================================================
  // 14B. REALISM STREET-SURFACE & NATURE DETAIL LAYER (Instanced, ZERO colliders)
  // =========================================================
  // A) Glossy organic road rainwater puddle decals (opacity driven smoothly by dayNight.wetness!)
  const puddleMask = getSharedPuddleMaskTexture();
  const puddleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x243447,
      alphaMap: puddleMask,
      bumpMap: textures.waterBump,
      bumpScale: 0.018,
      roughness: 0.045,
      metalness: 0.78,
      envMapIntensity: 1.55,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    })
  );
  puddleMat.visible = false;
  const puddleSpots: Array<[number, number, number, number, number]> = [];
  let pSeed = 17;
  const pRand = () => {
    pSeed = (pSeed * 1664525 + 1013904223) >>> 0;
    return pSeed / 4294967296;
  };
  for (const rc of ROAD_COORDS) {
    for (let s = -104; s <= 104; s += 26) {
      if (Math.abs(s % 64) < 8) continue;
      // Along N-S road rc
      puddleSpots.push([
        rc + (pRand() - 0.5) * (ROAD_WIDTH - 4.4),
        s + (pRand() - 0.5) * 10,
        2.6 + pRand() * 2.8,
        1.8 + pRand() * 2.0,
        pRand() * Math.PI * 2,
      ]);
      // Along E-W road rc
      puddleSpots.push([
        s + (pRand() - 0.5) * 10,
        rc + (pRand() - 0.5) * (ROAD_WIDTH - 4.4),
        2.6 + pRand() * 2.8,
        1.8 + pRand() * 2.0,
        pRand() * Math.PI * 2,
      ]);
    }
  }
  // Extra highway puddles leading into outer districts
  for (const dist of [-175, -145, 145, 175]) {
    puddleSpots.push([(pRand() - 0.5) * 6, dist, 3.8, 2.4, pRand() * 3.14]);
    puddleSpots.push([dist, (pRand() - 0.5) * 6, 3.6, 2.2, pRand() * 3.14]);
  }
  const puddleInst = new THREE.InstancedMesh(unitPlane, puddleMat, puddleSpots.length);
  puddleSpots.forEach(([px, pz, sx, sz, ry], i) => {
    dummy.position.set(px, 0.028, pz);
    dummy.rotation.set(-Math.PI / 2, 0, ry);
    dummy.scale.set(sx, sz, 1);
    dummy.updateMatrix();
    puddleInst.setMatrixAt(i, dummy.matrix);
  });
  puddleInst.instanceMatrix.needsUpdate = true;
  puddleInst.computeBoundingSphere();
  group.add(puddleInst);

  // B) Cast-iron slotted curb storm-drainage grates along avenue gutters
  const grateGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.04, 0.52));
  const grateMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.62, metalness: 0.72 })
  );
  const grateTransforms: Array<[number, number, number]> = [];
  const gutterOff = ROAD_WIDTH * 0.5 - 0.42;
  for (const rc of ROAD_COORDS) {
    for (const seg of [-84, -44, -20, 20, 44, 84]) {
      grateTransforms.push([rc - gutterOff, seg, Math.PI / 2]);
      grateTransforms.push([rc + gutterOff, seg, Math.PI / 2]);
      grateTransforms.push([seg, rc - gutterOff, 0]);
      grateTransforms.push([seg, rc + gutterOff, 0]);
    }
  }
  const grateInst = new THREE.InstancedMesh(grateGeo, grateMat, grateTransforms.length);
  grateTransforms.forEach(([gx, gz, ry], i) => {
    dummy.position.set(gx, 0.022, gz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    grateInst.setMatrixAt(i, dummy.matrix);
  });
  grateInst.instanceMatrix.needsUpdate = true;
  grateInst.computeBoundingSphere();
  group.add(grateInst);

  // C) Sleek reflective steel corner bollards along Uhuru Plaza & CBD curb edges
  const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.1, 0.86, 8));
  const bollardBandGeo = trackGeo(new THREE.CylinderGeometry(0.091, 0.091, 0.1, 8));
  const bollardBandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.2,
    })
  );
  const bollardSpots: Array<[number, number]> = [];
  const cOff = ROAD_WIDTH * 0.5 + 0.62;
  for (const ix of ROAD_COORDS) {
    for (const iz of ROAD_COORDS) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          bollardSpots.push([ix + sx * (cOff + 2.8), iz + sz * cOff]);
          bollardSpots.push([ix + sx * cOff, iz + sz * (cOff + 2.8)]);
        }
      }
    }
  }
  const bollardInst = new THREE.InstancedMesh(bollardGeo, darkMetalMat, bollardSpots.length);
  const bollardBandInst = new THREE.InstancedMesh(bollardBandGeo, bollardBandMat, bollardSpots.length);
  bollardSpots.forEach(([bx, bz], i) => {
    dummy.position.set(bx, SIDEWALK_HEIGHT + 0.43, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bollardInst.setMatrixAt(i, dummy.matrix);
    dummy.position.y = SIDEWALK_HEIGHT + 0.68;
    dummy.updateMatrix();
    bollardBandInst.setMatrixAt(i, dummy.matrix);
  });
  bollardInst.instanceMatrix.needsUpdate = true;
  bollardBandInst.instanceMatrix.needsUpdate = true;
  bollardInst.computeBoundingSphere();
  bollardBandInst.computeBoundingSphere();
  group.add(bollardInst, bollardBandInst);

  // D) Wind-swaying 3D grass-tuft clusters tucked neatly along green pads & Kilimani verges
  const buildGrassTuftGeo = (): THREE.BufferGeometry => {
    const pos: number[] = [];
    const idx: number[] = [];
    const blades = 5;
    for (let b = 0; b < blades; b++) {
      const a = (b / blades) * Math.PI * 2 + 0.2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const h = 0.26 + (b % 3) * 0.08;
      const lean = 0.1 + (b % 2) * 0.06;
      const hw = 0.048;
      const base = b * 3;
      pos.push(-sa * hw, 0, ca * hw);
      pos.push(sa * hw, 0, -ca * hw);
      pos.push(ca * lean, h, sa * lean);
      idx.push(base, base + 1, base + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const grassTuftGeo = trackGeo(buildGrassTuftGeo());
  const grassTuftMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4c7c32,
      roughness: 0.86,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );
  attachWindSway(grassTuftMat, 0.16, 0.02, 2.25);
  const tuftSpots: Array<[number, number, number, number]> = [];
  const grassZones: Array<[number, number, number, number]> = [
    [-32, 96, 42, 38],
    [32, 96, 42, 38],
    [-96, 96, 38, 38],
    [96, 96, 38, 38],
    [-96, -96, 38, 38],
    [96, -96, 38, 38],
    [-20, -26, 12, 12], // Around Uhuru Plaza planters
  ];
  for (const [zx, zz, zw, zd] of grassZones) {
    const count = zw > 20 ? 22 : 12;
    for (let k = 0; k < count; k++) {
      const edge = k % 4;
      let tx = zx;
      let tz = zz;
      if (edge === 0) {
        tx = zx + (pRand() - 0.5) * zw;
        tz = zz - zd * 0.48 + pRand() * 2.2;
      } else if (edge === 1) {
        tx = zx + (pRand() - 0.5) * zw;
        tz = zz + zd * 0.48 - pRand() * 2.2;
      } else if (edge === 2) {
        tx = zx - zw * 0.48 + pRand() * 2.2;
        tz = zz + (pRand() - 0.5) * zd;
      } else {
        tx = zx + zw * 0.48 - pRand() * 2.2;
        tz = zz + (pRand() - 0.5) * zd;
      }
      tuftSpots.push([tx, tz, 0.85 + pRand() * 0.65, pRand() * Math.PI * 2]);
    }
  }
  const grassTuftInst = new THREE.InstancedMesh(grassTuftGeo, grassTuftMat, tuftSpots.length);
  tuftSpots.forEach(([tx, tz, sc, ry], i) => {
    dummy.position.set(tx, SIDEWALK_HEIGHT + 0.02, tz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    grassTuftInst.setMatrixAt(i, dummy.matrix);
  });
  grassTuftInst.instanceMatrix.needsUpdate = true;
  grassTuftInst.computeBoundingSphere();
  group.add(grassTuftInst);

  // E) Crisp Kenyan street-name & speed-limit roadside signs at CBD avenue corners
  const addStreetSign = (x: number, z: number, rotY: number, title: string, sub: string, bg: string) => {
    const tex = createSignTexture(title, sub, bg, '#ffffff', '#facc15', maxAnisotropy);
    disposables.push(tex);
    const sg = new THREE.Group();
    sg.position.set(x, SIDEWALK_HEIGHT, z);
    sg.rotation.y = rotY;
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 3.1, 6)), brushedSteelMat);
    post.position.y = 1.55;
    const plate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.55, 0.46, 0.06)),
      trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.15 }))
    );
    plate.position.y = 2.95;
    sg.add(post, plate);
    group.add(sg);
  };
  addStreetSign(-8.6, -12.5, 0, 'KENYATTA AVE', 'CBD · 50 KM/H', '#0f4c5c');
  addStreetSign(8.6, 12.5, Math.PI, 'UHURU HIGHWAY', 'PLAZA · 50 KM/H', '#0f4c5c');
  addStreetSign(-12.5, 8.6, Math.PI / 2, 'SOKO MARKET RD', 'EAST · 40 KM/H', '#14532d');
  addStreetSign(12.5, -8.6, -Math.PI / 2, 'WESTGATE WAY', 'WEST · 50 KM/H', '#14532d');
  addStreetSign(-8.6, 54.5, 0, 'KILIMANI RD', 'RESIDENTIAL · 40', '#1e3a5f');
  addStreetSign(8.6, -54.5, Math.PI, 'KAREN-RIDGE AVE', 'NORTH · 60 KM/H', '#1e3a5f');

  // Batch static CBD & Kilimani architectural meshes into 84m frustum-cullable cells
  batchStaticGroup(group, { cellSize: 84, disposables });

  // =========================================================
  // 15. MILESTONE 8: 4 CONNECTED PLAYABLE DISTRICTS & ANIMATED ENTRANCES
  // =========================================================
  const expansion = buildDistrictExpansion(
    textures,
    collisions,
    maxAnisotropy,
    enableShadows,
    archMats,
    entrances
  );
  group.add(expansion.group);
  nightEmissiveMaterials.push(...expansion.nightEmissiveMaterials);
  wetSurfaces.push(...expansion.wetSurfaces);
  streetlightPositions.push(...expansion.streetlightPositions);
  disposables.push(...expansion.disposables);
  minimapBuildings.push(...expansion.minimapBuildings);

  const updateEnvironment = (
    elapsedSec: number,
    windStrength: number,
    focusX = 0,
    focusZ = 0
  ) => {
    windUniforms.uWindTime.value = elapsedSec;
    windUniforms.uWindStrength.value = windStrength;
    if (fountainFinialRef && Math.hypot(focusX + 20, focusZ + 26) < 150) {
      fountainFinialRef.rotation.y = elapsedSec * 0.55;
      fountainFinialRef.position.y = 2.8 + Math.sin(elapsedSec * 1.8) * 0.08;
    }
  };

  const applyQuality = (
    quality: GraphicsQuality,
    detailTier: 'standard' | 'dense' | 'ultra' = 'dense'
  ) => {
    const isLow = quality === 'low';
    lampPoolInst.visible = !isLow;
    petalInst.visible = !isLow;
    manholeInst.visible = !isLow;
    puddleInst.visible = !isLow;
    grateInst.visible = !isLow;
    grassTuftInst.visible = !isLow && detailTier !== 'standard';
    bollardInst.visible = !isLow;
    bollardBandInst.visible = !isLow;
    aoMat.opacity = isLow ? 0.45 : quality === 'medium' ? 0.72 : 0.84;
    const glassEnv = isLow ? 0.65 : quality === 'medium' ? 1.15 : 1.55;
    glassBlueMat.envMapIntensity = glassEnv;
    glassGoldMat.envMapIntensity = glassEnv;
    glassTealMat.envMapIntensity = glassEnv;
    lobbyGlassMat.envMapIntensity = glassEnv;
    archMats.bronzeGlass.envMapIntensity = glassEnv;
    archMats.skyBlueGlass.envMapIntensity = glassEnv;
    archMats.emeraldTealGlass.envMapIntensity = glassEnv;
    expansion.applyStreetQuality?.(quality, detailTier);
    if (isLow) windUniforms.uWindStrength.value = 0;
  };

  return {
    group,
    nightEmissiveMaterials,
    wetSurfaces,
    lampPoolMat,
    puddleMat,
    streetlightPositions,
    disposables,
    minimapBuildings,
    expansion,
    entrances,
    updateEnvironment,
    applyQuality,
  };
}
