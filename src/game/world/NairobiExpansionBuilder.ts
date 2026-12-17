import * as THREE from 'three';
import type { WetSurfaceBinding } from '../environment/DayNightSystem';
import { CollisionSystem } from '../physics/CollisionSystem';
import type { DistrictId } from '../types';
import { EXPRESSWAY_DECK_Y, SIDEWALK_HEIGHT } from './CityData';
import type { DistrictChunk } from './DistrictExpansionBuilder';
import {
  type AnimatedEntranceRegistry,
  type ArchMaterials,
  addDrainagePipes,
  buildAnimatedEntranceAssembly,
} from './ArchitecturalFacadeHelper';
import { createSignTexture, type TextureLibrary } from './ProceduralTextures';

export interface NairobiExpansionResult {
  group: THREE.Group;
  chunks: DistrictChunk[];
  nightEmissiveMaterials: Array<{ mat: THREE.MeshStandardMaterial; maxIntensity: number }>;
  wetSurfaces: WetSurfaceBinding[];
  streetlightPositions: THREE.Vector3[];
  disposables: Array<{ dispose: () => void }>;
  minimapBuildings: Array<{ x: number; z: number; w: number; d: number; color: string }>;
  updateAnimation: (elapsedSec: number) => void;
}

export function buildNairobiExpansion(
  textures: TextureLibrary,
  collisions: CollisionSystem,
  maxAnisotropy: number,
  enableShadows: boolean,
  archMats: ArchMaterials,
  asphaltMat: THREE.Material,
  sidewalkMat: THREE.Material,
  plazaMat: THREE.Material,
  grassMat: THREE.Material,
  curbMat: THREE.Material,
  concreteMat: THREE.Material,
  terracottaMat: THREE.Material,
  yellowLineMat: THREE.Material,
  steelMat: THREE.Material,
  darkMetalMat: THREE.Material,
  warmGlowMat: THREE.Material,
  entrances?: AnimatedEntranceRegistry
): NairobiExpansionResult {
  const group = new THREE.Group();
  group.name = 'NairobiExpansion';

  const chunks: DistrictChunk[] = [];
  const nightEmissiveMaterials: Array<{ mat: THREE.MeshStandardMaterial; maxIntensity: number }> = [];
  const wetSurfaces: WetSurfaceBinding[] = [];
  const streetlightPositions: THREE.Vector3[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const minimapBuildings: Array<{ x: number; z: number; w: number; d: number; color: string }> = [];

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

  // Shared Nairobi-inspired facade & architectural materials
  const prismBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x163954,
      map: textures.glassTowerBlue,
      roughness: 0.16,
      metalness: 0.82,
      emissive: new THREE.Color(0x22d3ee),
      emissiveMap: textures.glassTowerEmissive,
      emissiveIntensity: 0.12,
      envMapIntensity: 1.45,
    })
  );
  const smokedTowerGlass = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c201b,
      map: textures.glassTowerGold,
      roughness: 0.2,
      metalness: 0.78,
      emissive: new THREE.Color(0xfbbf24),
      emissiveMap: textures.glassTowerEmissive,
      emissiveIntensity: 0.08,
      envMapIntensity: 1.35,
    })
  );
  const slateGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e3f58,
      map: textures.glassTowerTeal,
      roughness: 0.18,
      metalness: 0.74,
      emissive: new THREE.Color(0x93c5fd),
      emissiveMap: textures.glassTowerEmissive,
      emissiveIntensity: 0.06,
      envMapIntensity: 1.3,
    })
  );
  const flutedGraniteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteWall,
      color: 0x8b8680,
      roughness: 0.84,
      metalness: 0.08,
    })
  );
  const salmonTerracottaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteWall,
      color: 0xb95f3c,
      roughness: 0.78,
      metalness: 0.06,
    })
  );
  const cathedralSlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2f353d,
      roughness: 0.68,
      metalness: 0.22,
    })
  );
  const redCrossMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.45,
      roughness: 0.35,
    })
  );
  const crimsonRailShedMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.corrugatedRoof,
      color: 0x992622,
      roughness: 0.68,
      metalness: 0.18,
    })
  );
  const steamIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181b1f,
      roughness: 0.38,
      metalness: 0.76,
    })
  );
  const brassMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      roughness: 0.26,
      metalness: 0.88,
    })
  );
  const emeraldCoachMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x155e43,
      roughness: 0.48,
      metalness: 0.22,
    })
  );
  const sandstoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.concreteWall,
      color: 0xd9cbb1,
      roughness: 0.85,
      metalness: 0.04,
    })
  );
  const whiteLineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const ferrisRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.22,
      roughness: 0.28,
      metalness: 0.65,
    })
  );

  const skylineBeaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff3b1f,
      emissive: new THREE.Color(0xff3b1f),
      emissiveIntensity: 2.1,
      roughness: 0.25,
    })
  );

  nightEmissiveMaterials.push(
    { mat: prismBlueMat, maxIntensity: 1.48 },
    { mat: smokedTowerGlass, maxIntensity: 1.28 },
    { mat: slateGlassMat, maxIntensity: 1.24 },
    { mat: ferrisRimMat, maxIntensity: 1.65 }
  );

  const unitPlane = trackGeo(new THREE.PlaneGeometry(1, 1));
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  const createChunk = (id: DistrictId, centerX: number, centerZ: number): DistrictChunk => {
    const coreGroup = new THREE.Group();
    coreGroup.name = `district_${id}_core`;
    const detailGroup = new THREE.Group();
    detailGroup.name = `district_${id}_detail`;
    group.add(coreGroup, detailGroup);
    const ch: DistrictChunk = {
      id,
      centerX,
      centerZ,
      coreGroup,
      detailGroup,
      coreLoaded: true,
      detailLoaded: true,
    };
    chunks.push(ch);
    return ch;
  };

  const makePad = (parent: THREE.Group, cx: number, cz: number, w: number, d: number, topMat: THREE.Material) => {
    const pad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, SIDEWALK_HEIGHT, d)),
      [curbMat, curbMat, topMat, curbMat, curbMat, curbMat]
    );
    pad.position.set(cx, SIDEWALK_HEIGHT * 0.5, cz);
    setShadow(pad, false, true);
    parent.add(pad);
  };

  const addRoadPlane = (parent: THREE.Group, cx: number, cz: number, w: number, d: number, y = 0.006) => {
    const road = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, d)), asphaltMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(cx, y, cz);
    setShadow(road, false, true);
    parent.add(road);
  };

  const addRoadDashes = (
    parent: THREE.Group,
    segments: Array<{ x1: number; z1: number; x2: number; z2: number }>
  ) => {
    const matrices: THREE.Matrix4[] = [];
    for (const s of segments) {
      const dx = s.x2 - s.x1;
      const dz = s.z2 - s.z1;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const steps = Math.floor(len / 11);
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        dummy.position.set(s.x1 + dx * t, 0.025, s.z1 + dz * t);
        dummy.rotation.set(-Math.PI / 2, 0, yaw);
        dummy.scale.set(0.28, 4.2, 1);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());
      }
    }
    if (matrices.length === 0) return;
    const inst = new THREE.InstancedMesh(unitPlane, yellowLineMat, matrices.length);
    matrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    parent.add(inst);
  };

  const addSignboard = (
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY: number,
    title: string,
    sub: string,
    bg: string,
    accent: string
  ) => {
    const tex = createSignTexture(title, sub, bg, '#f8f5ec', accent, maxAnisotropy);
    disposables.push(tex);
    const board = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, h, 0.22)),
      trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 }))
    );
    board.position.set(x, y, z);
    board.rotation.y = rotY;
    parent.add(board);
  };

  const addTreeBatch = (
    parent: THREE.Group,
    spots: Array<{ x: number; z: number; kind: 'jacaranda' | 'acacia' | 'palm'; scale?: number }>
  ) => {
    if (spots.length === 0) return;
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.3, 4.4, 7));
    trunkGeo.translate(0, 2.2, 0);
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4330, roughness: 0.94 }));
    const canopyGeo = trackGeo(new THREE.IcosahedronGeometry(2.8, 1));
    const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }));

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, spots.length);
    spots.forEach((sp, i) => {
      const s = sp.scale ?? 1.05;
      dummy.position.set(sp.x, SIDEWALK_HEIGHT, sp.z);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(sp.x, SIDEWALK_HEIGHT + 4.7 * s, sp.z);
      const flat = sp.kind === 'acacia' ? 0.56 : 0.78;
      dummy.scale.set(s * (sp.kind === 'acacia' ? 1.45 : 1.15), s * flat, s * (sp.kind === 'acacia' ? 1.4 : 1.15));
      dummy.updateMatrix();
      canopies.setMatrixAt(i, dummy.matrix);

      if (sp.kind === 'jacaranda') {
        tmpColor.setHex(i % 2 === 0 ? 0x8b6bc2 : 0xa385d6);
      } else if (sp.kind === 'acacia') {
        tmpColor.setHex(i % 2 === 0 ? 0x567f39 : 0x6b8f42);
      } else {
        tmpColor.setHex(0x2f7d44);
      }
      canopies.setColorAt(i, tmpColor);
    });
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    setShadow(trunks, true, true);
    setShadow(canopies, true, true);
    parent.add(trunks, canopies);
  };

  const addStreetlightBatch = (parent: THREE.Group, lamps: Array<{ x: number; z: number; rotY: number }>) => {
    if (lamps.length === 0) return;
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 7.2, 6));
    poleGeo.translate(0, 3.6, 0);
    const armGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.1, 0.12));
    armGeo.translate(1.0, 7.1, 0);
    const bulbGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.16, 0.34));
    bulbGeo.translate(1.85, 6.98, 0);

    const poleInst = new THREE.InstancedMesh(poleGeo, darkMetalMat, lamps.length);
    const armInst = new THREE.InstancedMesh(armGeo, darkMetalMat, lamps.length);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, warmGlowMat, lamps.length);
    lamps.forEach((l, i) => {
      dummy.position.set(l.x, SIDEWALK_HEIGHT, l.z);
      dummy.rotation.set(0, l.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
      armInst.setMatrixAt(i, dummy.matrix);
      bulbInst.setMatrixAt(i, dummy.matrix);
      streetlightPositions.push(
        new THREE.Vector3(l.x + Math.cos(l.rotY) * 1.85, 6.8, l.z - Math.sin(l.rotY) * 1.85)
      );
    });
    poleInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    armInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    parent.add(poleInst, armInst, bulbInst);
  };

  /**
   * Reusable helper for Kenyan mid-rise balcony residential / office flats with rooftop water tanks.
   */
  const buildKenyanApartmentBlock = (
    parent: THREE.Group,
    id: string,
    x: number,
    z: number,
    w: number,
    d: number,
    floors: number,
    wallHex: number,
    mapColor: string,
    rotY = 0
  ) => {
    const h = floors * 3.2 + 1.6;
    const g = new THREE.Group();
    g.position.set(x, SIDEWALK_HEIGHT, z);
    g.rotation.y = rotY;

    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.concreteWall,
        color: wallHex,
        roughness: 0.85,
      })
    );
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), wallMat);
    body.position.y = h * 0.5;
    setShadow(body, true, true);
    g.add(body);

    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.5, 1.4, d + 0.5)), concreteMat);
    plinth.position.y = 0.7;
    g.add(plinth);

    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.7, 0.5, d + 0.7)), terracottaMat);
    roof.position.y = h + 0.25;
    g.add(roof);

    // Recessed floor-by-floor balconies on front face + black cylindrical water tanks on roof
    const balGeo = trackGeo(new THREE.BoxGeometry(w * 0.72, 0.22, 1.35));
    const railGeo = trackGeo(new THREE.BoxGeometry(w * 0.72, 0.95, 0.12));
    for (let f = 1; f < floors; f++) {
      const by = f * 3.2 + 0.8;
      const slab = new THREE.Mesh(balGeo, archMats.whiteConcrete);
      slab.position.set(0, by, d * 0.5 + 0.65);
      const rail = new THREE.Mesh(railGeo, archMats.smokedBalconyGlass);
      rail.position.set(0, by + 0.55, d * 0.5 + 1.25);
      const win = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w * 0.66, 2.0)), slateGlassMat);
      win.position.set(0, by + 1.15, d * 0.5 + 0.03);
      g.add(slab, rail, win);
    }

    // Dual rooftop water tanks (signature Nairobi residential silhouette)
    const tankGeo = trackGeo(new THREE.CylinderGeometry(0.75, 0.75, 1.65, 10));
    for (const tx of [-w * 0.22, w * 0.22]) {
      const tank = new THREE.Mesh(tankGeo, archMats.waterTankBlack);
      tank.position.set(tx, h + 1.3, -d * 0.18);
      g.add(tank);
    }

    addDrainagePipes(g, w, d, h, archMats, trackGeo, [
      [-1, -1],
      [1, -1],
    ]);
    parent.add(g);

    const cw = Math.abs(Math.sin(rotY)) > 0.5 ? d : w;
    const cd = Math.abs(Math.sin(rotY)) > 0.5 ? w : d;
    registerSolid(id, x, z, cw, cd, h + 1.5, mapColor);
  };

  /**
   * Builds concrete box-girder viaduct & twin-column flared T-piers along the Elevated Expressway.
   * Ground road intersections are left clear of piers!
   */
  const buildElevatedExpressway = (parent: THREE.Group, isEastlands = false) => {
    const deckH = EXPRESSWAY_DECK_Y;
    const roadW = 12.6;
    const deckColorMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.concreteWall,
        color: 0xa5acb5,
        roughness: 0.88,
      })
    );

    const addDeckSpan = (cx: number, cz: number, w: number, d: number, y = deckH) => {
      // Top asphalt carriageway
      const asph = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w - 1.2, d - 1.2)), asphaltMat);
      asph.rotation.x = -Math.PI / 2;
      asph.position.set(cx, y + 0.02, cz);
      setShadow(asph, false, true);
      parent.add(asph);

      // Structural pre-stressed concrete box girder slab beneath deck
      const boxG = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 1.05, d)), deckColorMat);
      boxG.position.set(cx, y - 0.525, cz);
      setShadow(boxG, true, true);
      parent.add(boxG);

      // Left/Right Concrete Jersey barriers along span length
      const alongZ = d >= w;
      if (alongZ) {
        const bGeo = trackGeo(new THREE.BoxGeometry(0.55, 1.05, d));
        const b1 = new THREE.Mesh(bGeo, curbMat);
        b1.position.set(cx - w * 0.5 + 0.28, y + 0.52, cz);
        const b2 = new THREE.Mesh(bGeo, curbMat);
        b2.position.set(cx + w * 0.5 - 0.28, y + 0.52, cz);
        parent.add(b1, b2);
        // Center yellow line
        const line = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.28, d - 2)), yellowLineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(cx, y + 0.04, cz);
        parent.add(line);
      } else {
        const bGeo = trackGeo(new THREE.BoxGeometry(w, 1.05, 0.55));
        const b1 = new THREE.Mesh(bGeo, curbMat);
        b1.position.set(cx, y + 0.52, cz - d * 0.5 + 0.28);
        const b2 = new THREE.Mesh(bGeo, curbMat);
        b2.position.set(cx, y + 0.52, cz + d * 0.5 - 0.28);
        parent.add(b1, b2);
        const line = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w - 2, 0.28)), yellowLineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(cx, y + 0.04, cz);
        parent.add(line);
      }
    };

    const addRamp = (
      x1: number,
      z1: number,
      y1: number,
      x2: number,
      z2: number,
      y2: number,
      width: number
    ) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const dy = y2 - y1;
      const horiz = Math.hypot(dx, dz);
      const totalLen = Math.hypot(horiz, dy);
      const pitch = Math.atan2(dy, horiz);
      const yaw = Math.atan2(dx, dz);

      const rg = new THREE.Group();
      rg.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
      rg.rotation.order = 'YXZ';
      rg.rotation.y = yaw;
      rg.rotation.x = -pitch;

      const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, 0.9, totalLen + 0.4)), deckColorMat);
      slab.position.y = -0.45;
      const surface = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width - 1.1, totalLen)), asphaltMat);
      surface.rotation.x = -Math.PI / 2;
      surface.position.y = 0.02;

      const bGeo = trackGeo(new THREE.BoxGeometry(0.5, 0.95, totalLen));
      const b1 = new THREE.Mesh(bGeo, curbMat);
      b1.position.set(-width * 0.5 + 0.25, 0.48, 0);
      const b2 = new THREE.Mesh(bGeo, curbMat);
      b2.position.set(width * 0.5 - 0.25, 0.48, 0);

      const line = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.26, totalLen - 1.5)), yellowLineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.y = 0.035;

      rg.add(slab, surface, b1, b2, line);
      setShadow(slab, true, true);
      parent.add(rg);
    };

    const addPier = (px: number, pz: number, rotY: number, pierH = deckH - 1.0) => {
      const pg = new THREE.Group();
      pg.position.set(px, 0, pz);
      pg.rotation.y = rotY;
      const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, pierH, 1.8)), deckColorMat);
      col.position.y = pierH * 0.5;
      const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roadW - 1.2, 1.0, 2.2)), deckColorMat);
      cap.position.y = pierH - 0.25;
      setShadow(col, true, true);
      pg.add(col, cap);
      parent.add(pg);
      // Small column pier collider so player/cars don't drive through bridge columns
      registerSolid(`pier_${Math.round(px)}_${Math.round(pz)}`, px, pz, 2.4, 2.2, pierH, '#64748b', 'prop');
    };

    if (!isEastlands) {
      // Westlands E-W segment (z = 104, climbing x = -438..-378, deck -378..-298.3)
      addRamp(-438, 104, 0, -378, 104, deckH, roadW);
      addDeckSpan(-338.15, 104, 79.7, roadW);

      // Smooth L-corner junction deck at (-292, 104) with outer-side barriers only (North & East)
      const cornerSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roadW, 1.05, roadW)), deckColorMat);
      cornerSlab.position.set(-292, deckH - 0.525, 104);
      const cornerAsph = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roadW - 0.8, roadW - 0.8)), asphaltMat);
      cornerAsph.rotation.x = -Math.PI / 2;
      cornerAsph.position.set(-292, deckH + 0.02, 104);
      const northBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roadW, 1.05, 0.55)), curbMat);
      northBar.position.set(-292, deckH + 0.52, 104 - roadW * 0.5 + 0.28);
      const eastBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 1.05, roadW)), curbMat);
      eastBar.position.set(-292 + roadW * 0.5 - 0.28, deckH + 0.52, 104);
      parent.add(cornerSlab, cornerAsph, northBar, eastBar);

      // Upper Hill N-S segment (x = -292, deck z = 110.3..294, descending ramp z = 294..354)
      addDeckSpan(-292, 202.15, roadW, 183.7);
      addRamp(-292, 294, deckH, -292, 354, 0, roadW);

      // Piers carefully avoiding street crossings (-422, -360, z=140, z=236)
      for (const px of [-388, -334, -304]) {
        addPier(px, 104, Math.PI / 2, px < -378 ? 5.65 : deckH - 1.0);
      }
      for (const pz of [118, 166, 206, 266, 294]) {
        addPier(-292, pz, 0, deckH - 1.0);
      }

      // Expressway Overhead Directional Gantry at junction
      const gantry = new THREE.Group();
      gantry.position.set(-292, deckH, 174);
      const postGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 6.2, 8));
      const p1 = new THREE.Mesh(postGeo, steelMat);
      p1.position.set(-roadW * 0.5 + 0.35, 3.1, 0);
      const p2 = new THREE.Mesh(postGeo, steelMat);
      p2.position.set(roadW * 0.5 - 0.35, 3.1, 0);
      const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roadW, 0.36, 0.36)), steelMat);
      beam.position.set(0, 5.9, 0);
      gantry.add(p1, p2, beam);
      parent.add(gantry);
      addSignboard(parent, -292, deckH + 5.9, 174.2, 9.8, 1.9, 0, 'MJI MKUU EXPRESSWAY', 'WESTLANDS ◄──► UPPER HILL', '#14532d', '#facc15');
    } else {
      // Eastlands Express Flyover (x = +292, climbing z=-148..-96, deck -96..92, ramp 92..136)
      addRamp(292, -148, 0, 292, -96, deckH, roadW - 0.4);
      addDeckSpan(292, -2, roadW - 0.4, 188);
      addRamp(292, 92, deckH, 292, 136, 0, roadW - 0.4);

      for (const pz of [-82, -46, -18, 14, 52, 86]) {
        addPier(292, pz, 0, deckH - 1.0);
      }
      addSignboard(parent, 292, deckH + 4.4, -70, 9.2, 1.8, 0, 'EASTLANDS FLYOVER', 'EXPRESSWAY · RAIL MUSEUM', '#14532d', '#facc15');
    }
  };

  // =========================================================
  // CHUNK 1: WESTLANDS COMMERCIAL HUB (Far West: x -470..-286)
  // =========================================================
  {
    const ch = createChunk('westlands', -360, 0);
    // Asphalt roads & Acacia roundabout
    addRoadPlane(ch.coreGroup, -376, 0, 192, 15, 0.004); // E-W artery continuation
    addRoadPlane(ch.coreGroup, -360, 0, 14, 240, 0.006); // N-S Westlands spine
    addRoadPlane(ch.coreGroup, -422, 0, 12.4, 224, 0.006); // Far West Ave
    addRoadPlane(ch.coreGroup, -376, -88, 182, 12.4, 0.008); // North Blvd
    addRoadPlane(ch.coreGroup, -376, 88, 182, 12.4, 0.008); // South Blvd

    // Acacia Roundabout (-360, 0)
    const rabRoad = new THREE.Mesh(trackGeo(new THREE.RingGeometry(11.2, 27, 40)), asphaltMat);
    rabRoad.rotation.x = -Math.PI / 2;
    rabRoad.position.set(-360, 0.015, 0);
    ch.coreGroup.add(rabRoad);

    const rabIsland = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(11.0, 11.4, SIDEWALK_HEIGHT + 0.08, 32)), [
      curbMat,
      grassMat,
      curbMat,
    ]);
    rabIsland.position.set(-360, (SIDEWALK_HEIGHT + 0.08) * 0.5, 0);
    setShadow(rabIsland, false, true);
    ch.coreGroup.add(rabIsland);

    // Sculptural stainless-steel ring monument inside Acacia Roundabout
    const monument = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(3.2, 0.28, 10, 32)), steelMat);
    monument.position.set(-360, SIDEWALK_HEIGHT + 4.0, 0);
    monument.rotation.y = Math.PI * 0.25;
    ch.coreGroup.add(monument);
    registerSolid('wl_roundabout_center', -360, 0, 9.0, 9.0, 4.5, '#16a34a', 'prop');

    // Block pads around Westlands
    makePad(ch.coreGroup, -322, -44, 48, 68, plazaMat);
    makePad(ch.coreGroup, -394, -44, 42, 68, plazaMat);
    makePad(ch.coreGroup, -448, -44, 34, 68, sidewalkMat);
    makePad(ch.coreGroup, -322, 48, 48, 62, plazaMat);
    makePad(ch.coreGroup, -394, 48, 42, 62, sidewalkMat);
    makePad(ch.coreGroup, -448, 48, 34, 62, sidewalkMat);

    // One Africa Curve Tower (-404, -44) — curved oval glass tower + notched sloped penthouse crown
    {
      const ox = -404;
      const oz = -44;
      const oa = new THREE.Group();
      oa.position.set(ox, SIDEWALK_HEIGHT, oz);
      const podium = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(10.8, 11.2, 4.8, 28)), archMats.brightShowroom);
      podium.scale.set(1.16, 1, 0.86);
      podium.position.y = 2.4;
      oa.add(podium);

      const coreShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(9.6, 10.2, 34, 28)), slateGlassMat);
      coreShaft.scale.set(1.16, 1, 0.86);
      coreShaft.position.y = 21.8;
      setShadow(coreShaft, true, true);
      oa.add(coreShaft);

      // Crisp horizontal white spandrel rings
      const spandrelGeo = trackGeo(new THREE.CylinderGeometry(9.95, 9.95, 0.36, 28));
      for (const ry of [5.0, 11.8, 18.6, 25.4, 32.2, 38.8]) {
        const ring = new THREE.Mesh(spandrelGeo, archMats.whiteConcrete);
        ring.scale.set(1.17, 1, 0.87);
        ring.position.y = ry;
        oa.add(ring);
      }

      // Signature notched angled crown
      const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(7.2, 9.4, 4.5, 24)), archMats.whiteConcrete);
      crown.scale.set(1.1, 1, 0.82);
      crown.position.y = 41.0;
      oa.add(crown);

      ch.coreGroup.add(oa);
      registerSolid('wl_one_africa', ox, oz, 22, 18, 44, '#0284c7');
      addSignboard(ch.coreGroup, ox, 6.2, oz + 9.8, 11.2, 1.8, 0, 'ONE AFRICA CURVE', 'WESTLANDS FINANCIAL', '#0f172a', '#38bdf8');
    }

    // Westlands Modern Corporate & Retail Blocks
    buildKenyanApartmentBlock(ch.coreGroup, 'wl_sarit_corp', -322, -44, 24, 18, 6, 0xede6da, '#94a3b8', 0);
    buildKenyanApartmentBlock(ch.coreGroup, 'wl_delta_west', -448, -40, 20, 22, 5, 0xdbeafe, '#60a5fa', Math.PI / 2);
    buildKenyanApartmentBlock(ch.coreGroup, 'wl_woodvale_res', -394, 48, 22, 16, 4, 0xf3e8d2, '#d97706', 0);

    // Westlands Matatu Terminus (-360, 76)
    const term = new THREE.Group();
    term.position.set(-360, SIDEWALK_HEIGHT, 76);
    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20, 0.35, 8.2)), archMats.skyBlueGlass);
    roof.position.y = 3.8;
    const pGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 3.8, 8));
    for (const px of [-8, 0, 8]) {
      for (const pz of [-2.8, 2.8]) {
        const post = new THREE.Mesh(pGeo, steelMat);
        post.position.set(px, 1.9, pz);
        term.add(post);
      }
    }
    term.add(roof);
    ch.coreGroup.add(term);
    addSignboard(ch.coreGroup, -360, 4.7, 71.7, 11, 1.5, Math.PI, 'WESTLANDS TERMINUS', 'NGANYA & BUS BAYS', '#064e3b', '#2dd4bf');

    // Westlands Artisan Promenade stalls (-322, 54)
    const stallColors = [0xea580c, 0x0284c7, 0xd97706, 0x16a34a, 0xc026d3, 0xdc2626];
    for (let i = 0; i < 6; i++) {
      const sx = -334 + (i % 3) * 11;
      const sz = 44 + Math.floor(i / 3) * 18;
      const sg = new THREE.Group();
      sg.position.set(sx, SIDEWALK_HEIGHT, sz);
      const canopy = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(3.4, 1.45, 4)),
        trackMat(new THREE.MeshStandardMaterial({ color: stallColors[i], roughness: 0.7 }))
      );
      canopy.rotation.y = Math.PI / 4;
      canopy.position.y = 3.2;
      const counter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 1.1, 2.2)), concreteMat);
      counter.position.y = 0.55;
      sg.add(canopy, counter);
      ch.detailGroup.add(sg);
      registerSolid(`wl_artisan_${i}`, sx, sz, 4.2, 2.8, 3.8, '#f59e0b', 'prop');
    }

    addRoadDashes(ch.detailGroup, [
      { x1: -468, z1: 0, x2: -390, z2: 0 },
      { x1: -330, z1: 0, x2: -282, z2: 0 },
      { x1: -360, z1: -108, x2: -360, z2: -29 },
      { x1: -360, z1: 29, x2: -360, z2: 120 },
      { x1: -466, z1: -88, x2: -286, z2: -88 },
      { x1: -466, z1: 88, x2: -286, z2: 88 },
    ]);

    addTreeBatch(ch.detailGroup, [
      { x: -364, z: -4, kind: 'acacia', scale: 1.25 },
      { x: -355, z: 3, kind: 'acacia', scale: 1.15 },
      { x: -348, z: -26, kind: 'jacaranda', scale: 1.15 },
      { x: -348, z: -58, kind: 'jacaranda', scale: 1.2 },
      { x: -380, z: -26, kind: 'acacia', scale: 1.18 },
      { x: -380, z: 24, kind: 'jacaranda', scale: 1.1 },
      { x: -410, z: 26, kind: 'acacia', scale: 1.2 },
      { x: -342, z: 28, kind: 'palm', scale: 1.15 },
      { x: -302, z: -24, kind: 'jacaranda', scale: 1.15 },
      { x: -302, z: 26, kind: 'acacia', scale: 1.1 },
    ]);

    const wlLamps: Array<{ x: number; z: number; rotY: number }> = [];
    for (const lx of [-446, -402, -318, -296]) {
      wlLamps.push({ x: lx, z: -8.6, rotY: -Math.PI / 2 });
      wlLamps.push({ x: lx, z: 8.6, rotY: Math.PI / 2 });
    }
    for (const lz of [-68, -42, 42, 68]) {
      wlLamps.push({ x: -352.2, z: lz, rotY: Math.PI });
      wlLamps.push({ x: -367.8, z: lz, rotY: 0 });
    }
    addStreetlightBatch(ch.detailGroup, wlLamps);
  }

  // =========================================================
  // CHUNK 2: UPPER HILL SKYLINE, CIVIC QUARTER & UHURU PARK
  // (South-West & South Ridge: x -470..-138, z +124..+390)
  // =========================================================
  let ferrisWheelRim: THREE.Group | null = null;
  const ferrisCabins: THREE.Group[] = [];
  {
    const ch = createChunk('upper_hill', -310, 224);

    // Asphalt boulevards & connector avenues
    addRoadPlane(ch.coreGroup, -300, 140, 334, 13, 0.005); // Parliament / Cathedral / Times Blvd
    addRoadPlane(ch.coreGroup, -308, 236, 318, 13, 0.005); // Upper Hill Mid Blvd
    addRoadPlane(ch.coreGroup, -366, 356, 202, 13, 0.005); // Prism / Hospital South Blvd
    addRoadPlane(ch.coreGroup, -360, 256, 14, 268, 0.006); // Upper Hill Spine
    addRoadPlane(ch.coreGroup, -422, 246, 12.4, 246, 0.006); // Far West Ave
    addRoadPlane(ch.coreGroup, -280, 233, 13, 268, 0.006); // Uhuru Park / Expressway ground corridor
    addRoadPlane(ch.coreGroup, -144, 188, 12.4, 110, 0.006); // Parliament East Link

    // Pads for Civic, Uhuru Park & Financial Skyline
    makePad(ch.coreGroup, -210, 188, 118, 80, grassMat); // Uhuru Park, Parliament & Cathedral green grounds
    makePad(ch.coreGroup, -322, 188, 56, 78, plazaMat); // Times Tower pad
    makePad(ch.coreGroup, -390, 188, 52, 78, plazaMat); // Britam pad
    makePad(ch.coreGroup, -448, 188, 36, 78, sidewalkMat); // Pergola Hub pad
    makePad(ch.coreGroup, -322, 296, 56, 98, plazaMat); // Prism Diagrid pad
    makePad(ch.coreGroup, -390, 296, 52, 98, plazaMat); // Teleposta pad
    makePad(ch.coreGroup, -448, 296, 36, 98, sidewalkMat); // Hospital pad

    // 1. TIMES MONOLITH TOWER (-318, 188) — tall fluted granite ribs + recessed glass + stepped crown
    {
      const tx = -318;
      const tz = 188;
      const g = new THREE.Group();
      g.position.set(tx, SIDEWALK_HEIGHT, tz);

      const podium = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20, 6.2, 20)), flutedGraniteMat);
      podium.position.y = 3.1;
      setShadow(podium, true, true);
      g.add(podium);

      const core = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.6, 58, 13.6)), smokedTowerGlass);
      core.position.y = 35.2;
      setShadow(core, true, true);
      g.add(core);

      // Signature fluted vertical granite corner piers & center ribs
      const cornerPierGeo = trackGeo(new THREE.BoxGeometry(2.6, 60.5, 2.6));
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cp = new THREE.Mesh(cornerPierGeo, flutedGraniteMat);
          cp.position.set(sx * 6.3, 35.8, sz * 6.3);
          g.add(cp);
        }
      }
      const finGeo = trackGeo(new THREE.BoxGeometry(0.65, 58, 14.4));
      const finGeoZ = trackGeo(new THREE.BoxGeometry(14.4, 58, 0.65));
      for (const off of [-2.4, 0, 2.4]) {
        const f1 = new THREE.Mesh(finGeo, flutedGraniteMat);
        f1.position.set(off, 35.2, 0);
        const f2 = new THREE.Mesh(finGeoZ, flutedGraniteMat);
        f2.position.set(0, 35.2, off);
        g.add(f1, f2);
      }

      // Stepped crown collar + mast
      const crown1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.6, 2.8, 16.6)), flutedGraniteMat);
      crown1.position.y = 65.4;
      const crown2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 3.2, 10.5)), concreteMat);
      crown2.position.y = 68.4;
      const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.5, 11, 8)), steelMat);
      mast.position.y = 75.5;
      const topBeacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.45, 8, 8)), skylineBeaconMat);
      topBeacon.position.y = 81.2;
      g.add(crown1, crown2, mast, topBeacon);

      ch.coreGroup.add(g);
      registerSolid('uh_times_monolith', tx, tz, 20, 20, 74, '#64748b');
      addSignboard(ch.coreGroup, tx, 7.6, tz + 10.2, 10.8, 1.7, 0, 'TIMES MONOLITH', 'UPPER HILL FINANCIAL', '#1e293b', '#94a3b8');
    }

    // 2. BRITAM TWIN-SAIL TOWER (-374, 194) — opposing sweeping curved sails + angled gold crowns
    {
      const bx = -374;
      const bz = 194;
      const g = new THREE.Group();
      g.position.set(bx, SIDEWALK_HEIGHT, bz);

      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(21, 5.2, 17)), archMats.whiteConcrete);
      base.position.y = 2.6;
      setShadow(base, true, true);
      g.add(base);

      // Build two gracefully bowing twin glass sails using 6 stacked tapered curved tiers
      const segs = 6;
      for (const side of [-1, 1]) {
        for (let i = 0; i < segs; i++) {
          const t = i / segs;
          const segH = 8.8;
          const segW = 8.4 - t * 2.1;
          const segD = 12.2 - t * 2.4;
          const inward = side * (4.8 - Math.sin(t * Math.PI * 0.68) * 1.45);
          const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW, segH + 0.15, segD)), slateGlassMat);
          wing.position.set(inward, 5.2 + i * segH + segH * 0.5, 0);
          wing.rotation.z = side * (0.06 - t * 0.04);
          setShadow(wing, true, true);
          g.add(wing);

          // Crisp vertical structural spine along outer edge
          const spine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, segH + 0.25, segD + 0.45)), archMats.whiteConcrete);
          spine.position.set(inward + side * (segW * 0.48), 5.2 + i * segH + segH * 0.5, 0);
          spine.rotation.z = wing.rotation.z;
          g.add(spine);
        }

        // Angled golden/steel lattice roof fin crowning each sail + aviation beacon
        const roofCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 5.2, 8.8)), brassMetalMat);
        roofCrown.position.set(side * 3.2, 58.6, 0);
        roofCrown.rotation.z = -side * 0.42;
        const sailBeacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 8, 8)), skylineBeaconMat);
        sailBeacon.position.set(side * 3.2, 62.0, 0);
        g.add(roofCrown, sailBeacon);
      }

      ch.coreGroup.add(g);
      registerSolid('uh_britam_sails', bx, bz, 22, 17, 62, '#0ea5e9');
      addSignboard(ch.coreGroup, bx, 6.2, bz + 8.75, 11, 1.7, 0, 'BRITAM SAILS', 'TWIN SKY TOWERS', '#0c4a6e', '#38bdf8');
    }

    // 3. PRISM DIAGRID TOWER (-318, 286) — twisted stacked crystalline glass prism + white diagrid ribs
    {
      const px = -318;
      const pz = 286;
      const g = new THREE.Group();
      g.position.set(px, SIDEWALK_HEIGHT, pz);

      const podium = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(19, 5.2, 19)), archMats.whiteConcrete);
      podium.position.y = 2.6;
      setShadow(podium, true, true);
      g.add(podium);

      // 4 rotated crystalline prism tiers rising 46m with sharp white concrete diagrid collars
      for (let t = 0; t < 4; t++) {
        const th = 11.4;
        const r = 8.8 - t * 0.35;
        const prism = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(r * 0.92, r * 1.06, th, 4)), prismBlueMat);
        prism.position.y = 5.2 + t * th + th * 0.5;
        prism.rotation.y = (t % 2 === 0 ? 0.25 : 0.65) + t * 0.18;
        setShadow(prism, true, true);
        g.add(prism);

        // White diagrid perimeter truss ring
        const collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(r * 1.04, r * 1.04, 0.48, 4)), archMats.whiteConcrete);
        collar.position.y = 5.2 + (t + 1) * th;
        collar.rotation.y = prism.rotation.y;
        g.add(collar);
      }

      // Glowing cyan rooftop crown strip + aviation beacon
      const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(6.8, 7.2, 1.4, 4)), archMats.skyBlueGlass);
      crown.position.y = 51.4;
      crown.rotation.y = 0.65;
      const prismBeacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 8, 8)), skylineBeaconMat);
      prismBeacon.position.y = 52.8;
      g.add(crown, prismBeacon);

      ch.coreGroup.add(g);
      registerSolid('uh_prism_diagrid', px, pz, 19, 19, 53, '#38bdf8');
      addSignboard(ch.coreGroup, px, 6.2, pz + 9.7, 10.6, 1.65, 0, 'PRISM TOWER', 'DIAGRID CRYSTAL', '#082f49', '#22d3ee');
      if (entrances) {
        const prismDoor = buildAnimatedEntranceAssembly({
          id: 'prism_mbele_office',
          style: 'sliding_glass',
          width: 4.2,
          height: 3.1,
          accentColor: '#06b6d4',
          worldX: px,
          worldZ: pz + 11.2,
          mats: archMats,
          trackGeo,
          trackMat,
          registry: entrances,
        });
        prismDoor.position.set(px, SIDEWALK_HEIGHT + 0.02, pz + 9.6);
        ch.coreGroup.add(prismDoor);
      }
    }

    // 4. TELEPOSTA TERRACOTTA TOWER (-376, 288) — salmon terracotta flanks + curved smoked bronze center + spire
    {
      const tx = -376;
      const tz = 288;
      const g = new THREE.Group();
      g.position.set(tx, SIDEWALK_HEIGHT, tz);

      const podium = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22, 5.2, 18)), salmonTerracottaMat);
      podium.position.y = 2.6;
      setShadow(podium, true, true);
      g.add(podium);

      // Twin terracotta side wings
      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.2, 41, 14.5)), salmonTerracottaMat);
        wing.position.set(sx * 7.2, 25.5, 0);
        setShadow(wing, true, true);
        g.add(wing);
      }
      // Curved smoked-bronze central glass core
      const centerGlass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(7.2, 7.2, 42.5, 18)), smokedTowerGlass);
      centerGlass.scale.set(1.05, 1, 1.08);
      centerGlass.position.set(0, 26.2, 0.4);
      setShadow(centerGlass, true, true);
      g.add(centerGlass);

      // Horizontal terracotta parapet & telecom truss spire
      const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.6, 1.4, 15.2)), salmonTerracottaMat);
      crown.position.y = 47.4;
      const spireBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 8.2, 4.2)), steelMat);
      spireBase.position.y = 52.2;
      const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.35, 8.5, 8)), steelMat);
      mast.position.y = 60.5;
      const teleBeacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 8, 8)), skylineBeaconMat);
      teleBeacon.position.y = 65.0;
      g.add(crown, spireBase, mast, teleBeacon);

      ch.coreGroup.add(g);
      registerSolid('uh_teleposta', tx, tz, 22, 18, 56, '#c2410c');
      addSignboard(ch.coreGroup, tx, 6.2, tz + 9.2, 11, 1.65, 0, 'TELEPOSTA', 'TERRACOTTA TOWERS', '#431407', '#fb923c');
    }

    // 5. UPPER HILL PERGOLA MODERN COMPLEX (-438, 212) — Photo 8: white concrete louver roof + deep blue glass + fence
    {
      const px = -438;
      const pz = 212;
      const g = new THREE.Group();
      g.position.set(px, SIDEWALK_HEIGHT, pz);

      const core = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(19, 17, 21)), slateGlassMat);
      core.position.y = 8.5;
      setShadow(core, true, true);
      g.add(core);

      // Crisp horizontal white cantilevered floor slabs & deep corner columns
      for (const fy of [0.4, 4.2, 8.2, 12.2, 16.2]) {
        const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(21.2, 0.46, 23.2)), archMats.whiteConcrete);
        slab.position.y = fy;
        g.add(slab);
      }
      // Roof overhanging white concrete pergola louvers!
      const louverRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(23.8, 0.55, 25.8)), archMats.whiteConcrete);
      louverRim.position.y = 19.2;
      g.add(louverRim);
      const lBarGeo = trackGeo(new THREE.BoxGeometry(23.4, 0.48, 0.34));
      for (let lz = -11.5; lz <= 11.5; lz += 1.65) {
        const bar = new THREE.Mesh(lBarGeo, archMats.whiteConcrete);
        bar.position.set(0, 19.2, lz);
        g.add(bar);
      }
      // Corner columns & low perimeter fence rails
      const colGeo = trackGeo(new THREE.BoxGeometry(0.75, 19.2, 0.75));
      for (const sx of [-10.2, 10.2]) {
        for (const sz of [-11.2, 11.2]) {
          const col = new THREE.Mesh(colGeo, archMats.whiteConcrete);
          col.position.set(sx, 9.6, sz);
          g.add(col);
        }
      }
      // Perimeter security stone base & fence
      const fenceN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 1.35, 0.32)), darkMetalMat);
      fenceN.position.set(0, 0.68, -13.2);
      const fenceS = fenceN.clone();
      fenceS.position.z = 13.2;
      g.add(fenceN, fenceS);

      ch.coreGroup.add(g);
      registerSolid('uh_pergola_hub', px, pz, 22, 24, 20, '#3b82f6');
      addSignboard(ch.coreGroup, px + 11.2, 6.2, pz, 11, 1.7, Math.PI / 2, 'FORTIS PERGOLA', 'UPPER HILL SUITES', '#1e3a8a', '#93c5fd');
    }

    // 6. UPPER HILL GENERAL HOSPITAL (-438, 304) — Clinical white + sky blue wings + Emergency red cross bay
    {
      const hx = -438;
      const hz = 304;
      const g = new THREE.Group();
      g.position.set(hx, SIDEWALK_HEIGHT, hz);

      const mainWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20, 18, 28)), archMats.whiteConcrete);
      mainWing.position.y = 9;
      setShadow(mainWing, true, true);
      const wingGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.2, 12.5, 22)), slateGlassMat);
      wingGlass.position.y = 10;
      const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.5, 0.55, 11)), archMats.whiteConcrete);
      canopy.position.set(12.2, 4.4, 0);
      const crossV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 3.2, 0.9)), redCrossMat);
      crossV.position.set(10.2, 15.2, 0);
      const crossH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.9, 3.2)), redCrossMat);
      crossH.position.set(10.2, 15.2, 0);
      g.add(mainWing, wingGlass, canopy, crossV, crossH);

      ch.coreGroup.add(g);
      registerSolid('uh_hospital', hx, hz, 21, 29, 19, '#ef4444');
      addSignboard(ch.coreGroup, hx + 13.4, 5.2, hz, 10.6, 1.6, Math.PI / 2, 'UPPER HILL HOSPITAL', '24H EMERGENCY & TRAUMA', '#7f1d1d', '#fca5a5');
      if (entrances) {
        const hospDoor = buildAnimatedEntranceAssembly({
          id: 'upper_hill_hospital',
          style: 'sliding_glass',
          width: 4.4,
          height: 3.2,
          accentColor: '#ef4444',
          worldX: hx + 11.8,
          worldZ: hz,
          mats: archMats,
          trackGeo,
          trackMat,
          registry: entrances,
        });
        hospDoor.rotation.y = Math.PI / 2;
        hospDoor.position.set(hx + 10.1, SIDEWALK_HEIGHT + 0.02, hz);
        ch.coreGroup.add(hospDoor);
      }
    }

    // 7. PARLIAMENT HALL & CLOCKTOWER (-158, 150)
    {
      const px = -158;
      const pz = 150;
      const g = new THREE.Group();
      g.position.set(px, SIDEWALK_HEIGHT, pz);

      const hall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 9.5, 16)), sandstoneMat);
      hall.position.y = 4.75;
      setShadow(hall, true, true);
      const pediment = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(13.5, 3.2, 4)), terracottaMat);
      pediment.position.y = 11.1;
      pediment.rotation.y = Math.PI / 4;
      g.add(hall, pediment);

      // Portico columns
      const colGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 7.6, 10));
      for (const cx of [-8, -4, 0, 4, 8]) {
        const col = new THREE.Mesh(colGeo, archMats.whiteConcrete);
        col.position.set(cx, 3.8, -8.8);
        g.add(col);
      }

      // Neoclassical Square Clocktower rising on west corner
      const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 28, 5.6)), sandstoneMat);
      tower.position.set(-14.5, 14, 0);
      setShadow(tower, true, true);
      const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.8, 6.2, 4)), emeraldCoachMat);
      spire.position.set(-14.5, 31.1, 0);
      spire.rotation.y = Math.PI / 4;
      // 4 glowing clock dials
      const dialGeo = trackGeo(new THREE.CylinderGeometry(1.5, 1.5, 0.25, 16));
      for (const [dx, dz, rx, rz] of [
        [0, 2.85, Math.PI / 2, 0],
        [0, -2.85, Math.PI / 2, 0],
        [2.85, 0, 0, Math.PI / 2],
        [-2.85, 0, 0, Math.PI / 2],
      ]) {
        const dial = new THREE.Mesh(dialGeo, warmGlowMat);
        dial.position.set(-14.5 + dx, 24.5, dz);
        dial.rotation.set(rx, 0, rz);
        g.add(dial);
      }
      g.add(tower, spire);

      ch.coreGroup.add(g);
      registerSolid('uh_parliament', px, pz, 28, 18, 28, '#eab308');
      addSignboard(ch.coreGroup, px, 6.4, pz - 9.4, 12, 1.6, Math.PI, 'PARLIAMENT HALL', 'CIVIC ASSEMBLY & CLOCKTOWER', '#422006', '#facc15');
      if (entrances) {
        const parlDoor = buildAnimatedEntranceAssembly({
          id: 'parliament_hall',
          style: 'double_swing',
          width: 4.0,
          height: 3.1,
          accentColor: '#eab308',
          worldX: px,
          worldZ: pz - 9.8,
          mats: archMats,
          trackGeo,
          trackMat,
          registry: entrances,
        });
        parlDoor.rotation.y = Math.PI;
        parlDoor.position.set(px, SIDEWALK_HEIGHT + 0.02, pz - 8.1);
        ch.coreGroup.add(parlDoor);
      }
    }

    // 8. HOLY FAMILY TENTED CATHEDRAL (-258, 150) — faceted pyramidal nave + tall modernist bell spire
    {
      const cx = -258;
      const cz = 150;
      const g = new THREE.Group();
      g.position.set(cx, SIDEWALK_HEIGHT, cz);

      const naveWall = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(11.5, 12.2, 5.4, 8)), sandstoneMat);
      naveWall.position.y = 2.7;
      setShadow(naveWall, true, true);
      const tentRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(13.2, 14.5, 8)), cathedralSlateMat);
      tentRoof.position.y = 12.6;
      setShadow(tentRoof, true, true);

      // Stained-glass portal strip
      const stained = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 4.4, 0.5)), prismBlueMat);
      stained.position.set(0, 2.5, -11.4);

      // Tall slender modernist bell tower & cross
      const belfry = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 32, 3.8)), archMats.whiteConcrete);
      belfry.position.set(13.5, 16, -2);
      setShadow(belfry, true, true);
      const crossV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 4.5, 0.4)), brassMetalMat);
      crossV.position.set(13.5, 34.2, -2);
      const crossH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.4, 0.4)), brassMetalMat);
      crossH.position.set(13.5, 35.1, -2);

      g.add(naveWall, tentRoof, stained, belfry, crossV, crossH);
      ch.coreGroup.add(g);
      registerSolid('uh_cathedral', cx, cz, 26, 22, 34, '#e2e8f0');
    }

    // 9. UHURU PARK LAKE & ANIMATED FERRIS WHEEL (-206, 184)
    {
      const lakeMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x0d7489,
          bumpMap: textures.waterBump,
          bumpScale: 0.16,
          roughness: 0.12,
          metalness: 0.35,
          clearcoat: 0.7,
        })
      );
      const lake = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(20, 20.5, 0.2, 28)), lakeMat);
      lake.scale.set(1.35, 1, 0.72);
      lake.position.set(-208, SIDEWALK_HEIGHT + 0.08, 204);
      ch.coreGroup.add(lake);

      // Twin colorful paddle-boats on Uhuru Park Lake
      for (const [bx, bz, bcol] of [
        [-214, 202, 0xef4444],
        [-198, 206, 0xfacc15],
      ] as Array<[number, number, number]>) {
        const boat = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.8, 0.55, 1.4)),
          trackMat(new THREE.MeshStandardMaterial({ color: bcol, roughness: 0.45 }))
        );
        boat.position.set(bx, SIDEWALK_HEIGHT + 0.32, bz);
        boat.rotation.y = 0.4;
        ch.detailGroup.add(boat);
      }

      // Animated Glowing Ferris Wheel (-176, 176)
      const fw = new THREE.Group();
      fw.position.set(-176, SIDEWALK_HEIGHT, 176);

      // A-frame support legs
      const legGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 15.2, 8));
      for (const sx of [-1, 1]) {
        for (const sz of [-1.8, 1.8]) {
          const leg = new THREE.Mesh(legGeo, steelMat);
          leg.position.set(sx * 3.4, 7.1, sz);
          leg.rotation.z = sx * 0.42;
          fw.add(leg);
        }
      }

      const rimGroup = new THREE.Group();
      rimGroup.position.set(0, 14.4, 0);
      const r1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(11.4, 0.24, 8, 36)), ferrisRimMat);
      r1.position.z = -1.1;
      const r2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(11.4, 0.24, 8, 36)), ferrisRimMat);
      r2.position.z = 1.1;
      rimGroup.add(r1, r2);

      // 12 radial spokes + dangling colorful gondolas
      const spokeGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 22.8, 6));
      const cabColors = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xf472b6, 0xa855f7];
      const cabGeo = trackGeo(new THREE.BoxGeometry(1.4, 1.5, 1.8));
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        if (i < 6) {
          const spoke = new THREE.Mesh(spokeGeo, steelMat);
          spoke.rotation.z = ang;
          rimGroup.add(spoke);
        }
        const cab = new THREE.Group();
        cab.position.set(Math.cos(ang) * 11.4, Math.sin(ang) * 11.4, 0);
        const pod = new THREE.Mesh(
          cabGeo,
          trackMat(new THREE.MeshStandardMaterial({ color: cabColors[i % cabColors.length], roughness: 0.4 }))
        );
        pod.position.y = -0.95;
        cab.add(pod);
        rimGroup.add(cab);
        ferrisCabins.push(cab);
      }

      rimGroup.userData.noBatch = true;
      fw.add(rimGroup);
      ferrisWheelRim = rimGroup;
      ch.coreGroup.add(fw);
      registerSolid('uh_ferris_base', -176, 176, 8.8, 6.2, 6, '#38bdf8', 'prop');
    }

    // Elevated Expressway (Westlands -> Upper Hill)
    buildElevatedExpressway(ch.coreGroup, false);

    addRoadDashes(ch.detailGroup, [
      { x1: -462, z1: 140, x2: -140, z2: 140 },
      { x1: -462, z1: 236, x2: -156, z2: 236 },
      { x1: -462, z1: 356, x2: -272, z2: 356 },
      { x1: -360, z1: 128, x2: -360, z2: 386 },
      { x1: -280, z1: 112, x2: -280, z2: 360 },
    ]);

    addTreeBatch(ch.detailGroup, [
      { x: -232, z: 184, kind: 'jacaranda', scale: 1.25 },
      { x: -248, z: 194, kind: 'acacia', scale: 1.3 },
      { x: -182, z: 214, kind: 'jacaranda', scale: 1.2 },
      { x: -162, z: 198, kind: 'acacia', scale: 1.15 },
      { x: -206, z: 162, kind: 'jacaranda', scale: 1.25 },
      { x: -346, z: 156, kind: 'jacaranda', scale: 1.1 },
      { x: -346, z: 214, kind: 'acacia', scale: 1.1 },
      { x: -414, z: 168, kind: 'jacaranda', scale: 1.15 },
      { x: -346, z: 264, kind: 'palm', scale: 1.15 },
      { x: -346, z: 318, kind: 'jacaranda', scale: 1.15 },
      { x: -414, z: 266, kind: 'acacia', scale: 1.2 },
    ]);

    const uhLamps: Array<{ x: number; z: number; rotY: number }> = [];
    for (const lx of [-446, -396, -334, -264, -206, -158]) {
      uhLamps.push({ x: lx, z: 132, rotY: Math.PI / 2 });
      uhLamps.push({ x: lx, z: 228.5, rotY: Math.PI / 2 });
    }
    for (const lz of [172, 208, 272, 322]) {
      uhLamps.push({ x: -352.2, z: lz, rotY: Math.PI });
      uhLamps.push({ x: -367.8, z: lz, rotY: 0 });
    }
    addStreetlightBatch(ch.detailGroup, uhLamps);
  }

  // =========================================================
  // CHUNK 3: EASTLANDS & HERITAGE RAILWAY QUARTER (Far East)
  // =========================================================
  {
    const ch = createChunk('eastlands', 358, 0);

    addRoadPlane(ch.coreGroup, 375, 0, 194, 15, 0.004); // E-W artery continuation
    addRoadPlane(ch.coreGroup, 310, -56, 13, 368, 0.006); // Terminus Spine
    addRoadPlane(ch.coreGroup, 382, -58, 13, 364, 0.006); // Estates Ave
    addRoadPlane(ch.coreGroup, 450, -58, 12, 364, 0.006); // Perimeter Rd
    addRoadPlane(ch.coreGroup, 326, -106, 280, 12.4, 0.008); // Market North Ave
    addRoadPlane(ch.coreGroup, 372, 28, 188, 12.4, 0.008); // Railway Museum Ave
    addRoadPlane(ch.coreGroup, 372, 114, 188, 12.4, 0.008); // Railway Yard South Ave

    // Urban district pads
    makePad(ch.coreGroup, 346, -54, 54, 88, plazaMat); // Market & Terminus
    makePad(ch.coreGroup, 416, -54, 52, 88, grassMat); // Eastlands Balcony Flats South
    makePad(ch.coreGroup, 346, -174, 54, 120, grassMat); // North Flats
    makePad(ch.coreGroup, 416, -174, 52, 120, grassMat); // North-East Flats
    makePad(ch.coreGroup, 358, 70, 80, 70, concreteMat); // Heritage Railway Museum Yard

    // 1. HERITAGE RAILWAY MUSEUM & STEAM LOCOMOTIVE YARD (344, 68)
    {
      const mx = 344;
      const mz = 68;
      // Twin terracotta gabled railway museum sheds
      for (const [sx, sz, sw, sd] of [
        [334, 48, 28, 12],
        [372, 48, 22, 12],
      ] as Array<[number, number, number, number]>) {
        const sg = new THREE.Group();
        sg.position.set(sx, SIDEWALK_HEIGHT, sz);
        const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sw, 6.2, sd)), concreteMat);
        body.position.y = 3.1;
        setShadow(body, true, true);
        const roofL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sw + 1.2, 0.42, sd * 0.62)), crimsonRailShedMat);
        roofL.position.set(0, 7.2, -sd * 0.26);
        roofL.rotation.x = -0.34;
        const roofR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sw + 1.2, 0.42, sd * 0.62)), crimsonRailShedMat);
        roofR.position.set(0, 7.2, sd * 0.26);
        roofR.rotation.x = 0.34;
        sg.add(body, roofL, roofR);
        ch.coreGroup.add(sg);
        registerSolid(`el_rail_shed_${sx}`, sx, sz, sw, sd, 8.5, '#dc2626');
      }
      addSignboard(ch.coreGroup, 334, 6.2, 41.7, 13.5, 1.9, Math.PI, 'RAILWAY MUSEUM', 'HERITAGE LOCOMOTIVES · 1901', '#7f1d1d', '#facc15');

      // 4 parallel steel heritage display rail tracks (z = 68..96)
      const trackBedGeo = trackGeo(new THREE.BoxGeometry(64, 0.14, 1.8));
      const trackRailGeo = trackGeo(new THREE.BoxGeometry(64, 0.14, 0.16));
      for (let t = 0; t < 4; t++) {
        const tz = 68 + t * 8;
        const bed = new THREE.Mesh(trackBedGeo, curbMat);
        bed.position.set(mx + 12, SIDEWALK_HEIGHT + 0.07, tz);
        const railN = new THREE.Mesh(trackRailGeo, steelMat);
        railN.position.set(mx + 12, SIDEWALK_HEIGHT + 0.2, tz - 0.65);
        const railS = new THREE.Mesh(trackRailGeo, steelMat);
        railS.position.set(mx + 12, SIDEWALK_HEIGHT + 0.2, tz + 0.65);
        ch.coreGroup.add(bed, railN, railS);
      }

      // Detailed Vintage Black-and-Brass Steam Locomotive + Tender at (334, 68)
      {
        const loco = new THREE.Group();
        loco.position.set(334, SIDEWALK_HEIGHT + 0.24, 68);
        const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.2, 0.9, 2.7)), steamIronMat);
        chassis.position.y = 0.9;
        const boiler = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.15, 1.15, 7.8, 14)), steamIronMat);
        boiler.rotation.z = Math.PI / 2;
        boiler.position.set(-1.1, 2.45, 0);
        const brassBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.2, 1.2, 0.22, 14)), brassMetalMat);
        brassBand.rotation.z = Math.PI / 2;
        brassBand.position.set(-2.5, 2.45, 0);
        const funnel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.28, 1.6, 10)), steamIronMat);
        funnel.position.set(-4.2, 4.0, 0);
        const dome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.65, 10, 8)), brassMetalMat);
        dome.position.set(-1.2, 3.65, 0);
        const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 3.0, 2.85)), steamIronMat);
        cab.position.set(3.8, 2.7, 0);
        const tender = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 2.2, 2.65)), crimsonRailShedMat);
        tender.position.set(8.6, 1.9, 0);

        const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.7, 0.7, 0.22, 12));
        for (const wx of [-4.0, -2.0, 0.2, 2.4, 7.0, 9.8]) {
          for (const wz of [-1.25, 1.25]) {
            const w = new THREE.Mesh(wheelGeo, redCrossMat);
            w.rotation.x = Math.PI / 2;
            w.position.set(wx, 0.72, wz);
            loco.add(w);
          }
        }
        loco.add(chassis, boiler, brassBand, funnel, dome, cab, tender);
        setShadow(loco, true, true);
        ch.coreGroup.add(loco);
        registerSolid('el_steam_loco', 337, 68, 17, 3.4, 4.8, '#18181b', 'prop');
      }

      // 2 Vintage Emerald Passenger Coaches displayed on adjacent rail spurs
      for (const [cx, cz] of [
        [348, 76],
        [362, 84],
      ] as Array<[number, number]>) {
        const coach = new THREE.Group();
        coach.position.set(cx, SIDEWALK_HEIGHT + 0.24, cz);
        const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.5, 2.85, 2.85)), emeraldCoachMat);
        body.position.y = 1.9;
        const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.6, 0.36, 2.9)), brassMetalMat);
        stripe.position.y = 1.35;
        const roof = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.42, 1.42, 14.7, 10)), concreteMat);
        roof.rotation.z = Math.PI / 2;
        roof.scale.set(0.32, 1, 1);
        roof.position.y = 3.35;
        coach.add(body, stripe, roof);
        setShadow(coach, true, true);
        ch.coreGroup.add(coach);
        registerSolid(`el_coach_${cx}`, cx, cz, 15, 3.2, 4, '#15803d', 'prop');
      }
    }

    // 2. EASTLANDS OPEN-AIR MARKET (344, -56) & MATATU TERMINUS (334, -22)
    {
      const marketPalette = [0xf59e0b, 0x16a34a, 0xea580c, 0x0284c7, 0xdc2626, 0x8b5cf6];
      for (let i = 0; i < 8; i++) {
        const sx = 330 + (i % 4) * 9.5;
        const sz = -70 + Math.floor(i / 4) * 14;
        const mg = new THREE.Group();
        mg.position.set(sx, SIDEWALK_HEIGHT, sz);
        const shed = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(6.8, 0.3, 4.6)),
          trackMat(new THREE.MeshStandardMaterial({ color: marketPalette[i % marketPalette.length], roughness: 0.72 }))
        );
        shed.position.y = 3.1;
        shed.rotation.z = 0.08;
        const tbl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 1.0, 2.4)), concreteMat);
        tbl.position.y = 0.5;
        mg.add(shed, tbl);
        ch.detailGroup.add(mg);
        registerSolid(`el_mkt_stall_${i}`, sx, sz, 6.2, 3.4, 3.4, '#4ade80', 'prop');
      }

      // Eastlands Terminus Bay Roof (334, -22)
      const busBay = new THREE.Group();
      busBay.position.set(334, SIDEWALK_HEIGHT, -22);
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22, 0.36, 8.5)), terracottaMat);
      roof.position.y = 3.9;
      busBay.add(roof);
      for (const px of [-9, 0, 9]) {
        const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 3.9, 8)), steelMat);
        post.position.set(px, 1.95, 0);
        busBay.add(post);
      }
      ch.coreGroup.add(busBay);
      addSignboard(ch.coreGroup, 334, 4.8, -17.6, 11.5, 1.5, 0, 'EASTLANDS TERMINUS', 'STAGE · SOKO EAST', '#14532d', '#4ade80');
    }

    // 3. EASTLANDS BALCONY APARTMENT ESTATES
    const estateBlocks: Array<[string, number, number, number, number, number, number]> = [
      ['el_flat_1', 416, -80, 22, 14, 5, 0xf3e8d2],
      ['el_flat_2', 416, -42, 22, 14, 4, 0xf2d6c4],
      ['el_flat_3', 416, -138, 22, 14, 5, 0xe7dfd1],
      ['el_flat_4', 416, -178, 22, 14, 5, 0xf2d6c4],
      ['el_flat_5', 344, -142, 20, 14, 4, 0xf3e8d2],
      ['el_flat_6', 344, -182, 20, 14, 5, 0xe7dfd1],
    ];
    for (const [id, x, z, w, d, fl, hex] of estateBlocks) {
      buildKenyanApartmentBlock(ch.coreGroup, id, x, z, w, d, fl, hex, '#fb923c', -Math.PI / 2);
    }

    // Eastlands Express Flyover (x = +292)
    buildElevatedExpressway(ch.coreGroup, true);

    addRoadDashes(ch.detailGroup, [
      { x1: 280, z1: 0, x2: 468, z2: 0 },
      { x1: 310, z1: -234, x2: 310, z2: 120 },
      { x1: 382, z1: -234, x2: 382, z2: 120 },
      { x1: 282, z1: -106, x2: 462, z2: -106 },
      { x1: 282, z1: 28, x2: 462, z2: 28 },
      { x1: 282, z1: 114, x2: 462, z2: 114 },
    ]);

    addTreeBatch(ch.detailGroup, [
      { x: 326, z: -38, kind: 'acacia', scale: 1.1 },
      { x: 368, z: -42, kind: 'jacaranda', scale: 1.15 },
      { x: 396, z: -26, kind: 'acacia', scale: 1.15 },
      { x: 396, z: -60, kind: 'jacaranda', scale: 1.15 },
      { x: 326, z: 38, kind: 'acacia', scale: 1.2 },
      { x: 364, z: 38, kind: 'jacaranda', scale: 1.2 },
      { x: 394, z: 74, kind: 'acacia', scale: 1.25 },
      { x: 364, z: -162, kind: 'jacaranda', scale: 1.2 },
    ]);

    const elLamps: Array<{ x: number; z: number; rotY: number }> = [];
    for (const lx of [302, 344, 396, 434]) {
      elLamps.push({ x: lx, z: -8.6, rotY: -Math.PI / 2 });
      elLamps.push({ x: lx, z: 8.6, rotY: Math.PI / 2 });
      elLamps.push({ x: lx, z: 21, rotY: -Math.PI / 2 });
    }
    for (const lz of [-88, -32, 54, 92]) {
      elLamps.push({ x: 317.8, z: lz, rotY: Math.PI });
      elLamps.push({ x: 374.2, z: lz, rotY: 0 });
    }
    addStreetlightBatch(ch.detailGroup, elLamps);
  }

  // =========================================================
  // CHUNK 4: UNIVERSITY & NATIONAL MUSEUM NORTH (Far North)
  // =========================================================
  {
    const ch = createChunk('university_north', 46, -362);

    addRoadPlane(ch.coreGroup, 0, -358, 15, 220, 0.004); // N-S main highway north continuation
    addRoadPlane(ch.coreGroup, 132, -306, 514, 13, 0.006); // Museum / University South Blvd
    addRoadPlane(ch.coreGroup, 132, -398, 514, 13, 0.006); // Parklands North Blvd
    addRoadPlane(ch.coreGroup, -108, -326, 12.4, 282, 0.006); // Museum West Link
    addRoadPlane(ch.coreGroup, 140, -326, 12.4, 282, 0.006); // Campus East Ave
    addRoadPlane(ch.coreGroup, 252, -285, 12.4, 364, 0.006); // Parklands East Connector

    // Pads
    makePad(ch.coreGroup, -54, -352, 86, 74, plazaMat); // National Museum Grounds
    makePad(ch.coreGroup, 70, -352, 118, 74, grassMat); // Mji Mkuu University Quad
    makePad(ch.coreGroup, 196, -352, 92, 74, grassMat); // Sports Complex & Stadium
    makePad(ch.coreGroup, 70, -434, 118, 54, grassMat); // Parklands Estates
    makePad(ch.coreGroup, 196, -434, 92, 54, grassMat); // Parklands East Estates

    // 1. NATIONAL MUSEUM OF MJI MKUU (-56, -346) + Sculpture Courtyard (-56, -316)
    {
      const nx = -56;
      const nz = -346;
      const g = new THREE.Group();
      g.position.set(nx, SIDEWALK_HEIGHT, nz);

      const rotunda = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(11.5, 12.2, 10.5, 24)), sandstoneMat);
      rotunda.position.y = 5.25;
      setShadow(rotunda, true, true);
      const dome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(10.8, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)), terracottaMat);
      dome.scale.set(1, 0.58, 1);
      dome.position.y = 10.4;
      const westWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 7.6, 14)), sandstoneMat);
      westWing.position.set(-14, 3.8, -2);
      setShadow(westWing, true, true);
      const glassAtrium = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12, 7.2, 5.5)), slateGlassMat);
      glassAtrium.position.set(0, 3.6, 11.4);
      g.add(rotunda, dome, westWing, glassAtrium);

      // Sculpture garden Rift Valley Sundial at (-56, -316) -> local z = +30
      const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 3.1, 0.7, 12)), sandstoneMat);
      plinth.position.set(0, 0.35, 30);
      const gnomon = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(1.15, 0)), brassMetalMat);
      gnomon.position.set(0, 2.2, 30);
      gnomon.scale.set(0.65, 1.5, 0.65);
      g.add(plinth, gnomon);

      ch.coreGroup.add(g);
      registerSolid('un_national_museum', nx, nz, 36, 22, 16, '#f59e0b');
      addSignboard(ch.coreGroup, nx, 5.6, nz + 14.5, 13.5, 1.9, 0, 'NATIONAL MUSEUM', 'HERITAGE & FOSSIL GALLERY', '#451a03', '#fbbf24');
      if (entrances) {
        const musDoor = buildAnimatedEntranceAssembly({
          id: 'national_museum',
          style: 'sliding_glass',
          width: 4.4,
          height: 3.1,
          accentColor: '#f59e0b',
          worldX: nx,
          worldZ: nz + 15.8,
          mats: archMats,
          trackGeo,
          trackMat,
          registry: entrances,
        });
        musDoor.position.set(nx, SIDEWALK_HEIGHT + 0.02, nz + 14.2);
        ch.coreGroup.add(musDoor);
      }
    }

    // 2. MJI MKUU UNIVERSITY QUAD & CLOCKTOWER (76, -356)
    {
      const ux = 76;
      const uz = -356;
      const g = new THREE.Group();
      g.position.set(ux, SIDEWALK_HEIGHT, uz);

      // Central Academic Hall + Flanking Colonnade Wings
      const hall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(34, 11.2, 16)), sandstoneMat);
      hall.position.set(0, 5.6, -12);
      setShadow(hall, true, true);
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(35.4, 0.7, 17.4)), terracottaMat);
      roof.position.set(0, 11.55, -12);
      const wingL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12, 8.6, 26)), sandstoneMat);
      wingL.position.set(-22, 4.3, 4);
      setShadow(wingL, true, true);
      const wingR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12, 8.6, 26)), sandstoneMat);
      wingR.position.set(22, 4.3, 4);
      setShadow(wingR, true, true);

      // University Clocktower crowning the central hall
      const ct = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 30, 5.8)), sandstoneMat);
      ct.position.set(0, 15, -12);
      setShadow(ct, true, true);
      const ctCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(4.2, 6.4, 4)), emeraldCoachMat);
      ctCap.position.set(0, 33.2, -12);
      ctCap.rotation.y = Math.PI / 4;
      const clock = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.4, 1.4, 0.3, 16)), warmGlowMat);
      clock.rotation.x = Math.PI / 2;
      clock.position.set(0, 26.5, -9.0);
      g.add(hall, roof, wingL, wingR, ct, ctCap, clock);

      ch.coreGroup.add(g);
      registerSolid('un_uni_hall', ux, uz - 12, 34, 16, 35, '#10b981');
      registerSolid('un_uni_wingL', ux - 22, uz + 4, 12, 26, 9, '#10b981');
      registerSolid('un_uni_wingR', ux + 22, uz + 4, 12, 26, 9, '#10b981');
      addSignboard(ch.coreGroup, ux, 6.2, uz + 18, 13.5, 1.9, 0, 'MJI MKUU UNIVERSITY', 'MAIN QUAD & CLOCKTOWER', '#064e3b', '#34d399');
      if (entrances) {
        const uniDoor = buildAnimatedEntranceAssembly({
          id: 'university_hall',
          style: 'double_swing',
          width: 4.2,
          height: 3.1,
          accentColor: '#10b981',
          worldX: ux,
          worldZ: uz - 2.2,
          mats: archMats,
          trackGeo,
          trackMat,
          registry: entrances,
        });
        uniDoor.position.set(ux, SIDEWALK_HEIGHT + 0.02, uz - 3.9);
        ch.coreGroup.add(uniDoor);
      }
    }

    // 3. UNIVERSITY SPORTS COMPLEX & STADIUM (196, -356)
    {
      const sx = 196;
      const sz = -356;
      const pitchMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22793d, roughness: 0.88 }));
      const pitch = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(58, 36)), pitchMat);
      pitch.rotation.x = -Math.PI / 2;
      pitch.position.set(sx, SIDEWALK_HEIGHT + 0.03, sz + 2);
      setShadow(pitch, false, true);
      ch.coreGroup.add(pitch);

      // Pitch markings (center line, halfway circle, touchlines)
      const cLine = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.4, 35)), whiteLineMat);
      cLine.rotation.x = -Math.PI / 2;
      cLine.position.set(sx, SIDEWALK_HEIGHT + 0.05, sz + 2);
      const cRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(4.6, 5.0, 24)), whiteLineMat);
      cRing.rotation.x = -Math.PI / 2;
      cRing.position.set(sx, SIDEWALK_HEIGHT + 0.05, sz + 2);
      ch.coreGroup.add(cLine, cRing);

      // White Grandstand along north edge of pitch
      const stand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(54, 7.2, 9.5)), archMats.whiteConcrete);
      stand.position.set(sx, SIDEWALK_HEIGHT + 3.6, sz - 21);
      setShadow(stand, true, true);
      const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(56, 0.5, 11)), terracottaMat);
      canopy.position.set(sx, SIDEWALK_HEIGHT + 8.6, sz - 19.5);
      ch.coreGroup.add(stand, canopy);
      registerSolid('un_stadium_stand', sx, sz - 21, 54, 10, 9, '#22c55e');
    }

    // 4. PARKLANDS TERRACE ESTATES (North of Parklands North Blvd z = -398)
    for (const [id, x, z, fl, hex] of [
      ['un_pk_1', 34, -434, 5, 0xf3e8d2],
      ['un_pk_2', 74, -434, 6, 0xe7dfd1],
      ['un_pk_3', 112, -434, 5, 0xf2d6c4],
      ['un_pk_4', 180, -434, 5, 0xf3e8d2],
      ['un_pk_5', 220, -434, 4, 0xdbeafe],
    ] as Array<[string, number, number, number, number]>) {
      buildKenyanApartmentBlock(ch.coreGroup, id, x, z, 20, 14, fl, hex, '#a78bfa', 0);
    }

    addRoadDashes(ch.detailGroup, [
      { x1: 0, z1: -464, x2: 0, z2: -268 },
      { x1: -116, z1: -306, x2: 382, z2: -306 },
      { x1: -116, z1: -398, x2: 382, z2: -398 },
      { x1: 140, z1: -464, x2: 140, z2: -200 },
      { x1: 252, z1: -464, x2: 252, z2: -118 },
    ]);

    addTreeBatch(ch.detailGroup, [
      { x: -24, z: -322, kind: 'jacaranda', scale: 1.2 },
      { x: -86, z: -322, kind: 'acacia', scale: 1.2 },
      { x: 34, z: -324, kind: 'jacaranda', scale: 1.25 },
      { x: 116, z: -324, kind: 'jacaranda', scale: 1.25 },
      { x: 76, z: -324, kind: 'acacia', scale: 1.2 },
      { x: 164, z: -322, kind: 'acacia', scale: 1.15 },
      { x: 226, z: -322, kind: 'jacaranda', scale: 1.15 },
      { x: 54, z: -414, kind: 'jacaranda', scale: 1.2 },
      { x: 96, z: -414, kind: 'jacaranda', scale: 1.2 },
      { x: 196, z: -414, kind: 'acacia', scale: 1.2 },
    ]);

    const unLamps: Array<{ x: number; z: number; rotY: number }> = [];
    for (const lx of [-86, -42, 34, 76, 114, 174, 218]) {
      unLamps.push({ x: lx, z: -298, rotY: Math.PI / 2 });
      unLamps.push({ x: lx, z: -390, rotY: Math.PI / 2 });
    }
    addStreetlightBatch(ch.detailGroup, unLamps);
  }

  const updateAnimation = (elapsedSec: number) => {
    if (ferrisWheelRim) {
      const spin = elapsedSec * 0.22;
      ferrisWheelRim.rotation.z = spin;
      // Keep every passenger cabin hanging upright under gravity!
      for (let i = 0; i < ferrisCabins.length; i++) {
        ferrisCabins[i].rotation.z = -spin;
      }
    }
  };

  return {
    group,
    chunks,
    nightEmissiveMaterials,
    wetSurfaces,
    streetlightPositions,
    disposables,
    minimapBuildings,
    updateAnimation,
  };
}
