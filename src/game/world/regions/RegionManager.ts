import * as THREE from 'three';
import type { EchoesState, RegionId, RegionalWeatherId } from '../../types';
import {
  ECHOES_COLLECTIBLES,
  ECHOES_OPTIONAL_BOSSES,
  getRegionById,
  type RegionalCollectibleDef,
  type RegionDef,
  type RegionLocationDef,
  type RegionNpcDef,
  type RegionTravelGateDef,
} from '../../story/EchoesBibleData';
import { isCollectibleCollected } from '../../systems/EchoSystem';

interface AnimatedFlamingo {
  idx: number;
  baseAngle: number;
  radius: number;
  phase: number;
}

interface MovingEntity {
  group: THREE.Object3D;
  homeX: number;
  homeZ: number;
  radius: number;
  speed: number;
  phase: number;
  kind: 'wildlife' | 'boss' | 'boat' | 'steam';
}

interface BossRuntime {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  x: number;
  z: number;
  group: THREE.Group;
}

export interface RegionInteractables {
  collectible: { item: RegionalCollectibleDef; distance: number } | null;
  npc: { npc: RegionNpcDef; distance: number } | null;
  travelGate: { gate: RegionTravelGateDef; targetName: string; distance: number } | null;
  interior: { location: RegionLocationDef; distance: number } | null;
  camp: boolean;
  boss: { id: string; name: string; hp: number; maxHp: number; distance: number } | null;
  discoveredNow: string[];
}

/**
 * Streams and renders all 8 canonical Season 1 regions of ECHOES OF MJI MKUU.
 * Only one outer region's 3D geometry is mounted at a time (mobile-first GPU budget
 * for Tecno Spark 20 Pro+ / Helio G99 / Mali-G57 MC2). Inside `mji_mkuu`, it overlays
 * the 4 new Season 1 city landmarks, Echo Stones, regional NPCs, travel gates, and
 * Act 5 martial law barricades/beacons without disturbing any of the 10 districts.
 */
export class RegionManager {
  public readonly group = new THREE.Group();
  public readonly mjiOverlayGroup = new THREE.Group();
  public readonly outerRegionGroup = new THREE.Group();

  public activeRegionId: RegionId = 'mji_mkuu';
  public activeWeather: RegionalWeatherId = 'clear';
  public martialLawBuilt = false;

  private collectibleMeshes = new Map<string, THREE.Object3D>();
  private echoPulseRing: THREE.Mesh;
  private echoPulseTimer = 0;

  private weatherParticles: THREE.Points | null = null;
  private weatherVelY = 0;
  private weatherVelX = 0;

  private flamingosMesh: THREE.InstancedMesh | null = null;
  private flamingoData: AnimatedFlamingo[] = [];
  private movingEntities: MovingEntity[] = [];
  private waterMeshes: THREE.Mesh[] = [];
  private glowingCrystals: THREE.Object3D[] = [];
  private bosses = new Map<string, BossRuntime>();
  private martialLawGroup = new THREE.Group();
  private weatherTimer = 0;
  private dummy = new THREE.Object3D();

  // Shared lightweight materials reused per active region
  private sharedMaterials: THREE.Material[] = [];
  private sharedGeometries: THREE.BufferGeometry[] = [];

  constructor() {
    this.group.add(this.mjiOverlayGroup);
    this.group.add(this.outerRegionGroup);
    this.mjiOverlayGroup.add(this.martialLawGroup);

    const pulseGeo = new THREE.RingGeometry(0.8, 1.4, 36);
    pulseGeo.rotateX(-Math.PI / 2);
    const pulseMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.echoPulseRing = new THREE.Mesh(pulseGeo, pulseMat);
    this.echoPulseRing.visible = false;
    this.group.add(this.echoPulseRing);

    this.buildMjiMkuuOverlay();
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.sharedMaterials.push(m);
    return m;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.sharedGeometries.push(g);
    return g;
  }

  private clearOuterRegion(): void {
    this.outerRegionGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose?.();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose?.());
      }
      if ((obj as THREE.Points).isPoints) {
        const pts = obj as THREE.Points;
        pts.geometry?.dispose?.();
        (pts.material as THREE.Material)?.dispose?.();
      }
    });
    while (this.outerRegionGroup.children.length > 0) {
      this.outerRegionGroup.remove(this.outerRegionGroup.children[0]);
    }
    this.weatherParticles = null;
    this.flamingosMesh = null;
    this.flamingoData = [];
    this.movingEntities = [];
    this.waterMeshes = [];
    this.glowingCrystals = [];
    this.bosses.clear();
    this.sharedMaterials.length = 0;
    this.sharedGeometries.length = 0;

    // Preserve mji_mkuu collectible refs
    for (const [id] of [...this.collectibleMeshes.entries()]) {
      const def = ECHOES_COLLECTIBLES.find((c) => c.id === id);
      if (def && def.regionId !== 'mji_mkuu') {
        this.collectibleMeshes.delete(id);
      }
    }
  }

  public getGroundHeight(x: number, z: number): number {
    if (this.activeRegionId === 'mount_nyota') {
      // Gentle climb from Base Camp (z ~ 132) up past Cloud Forest & Hermitage to summit Heart (z ~ -125)
      const norm = Math.max(0, Math.min(1, (132 - z) / 260));
      const ridge = Math.sin(x * 0.03) * 1.4;
      return Math.pow(norm, 1.35) * 28 + ridge * norm;
    }
    if (this.activeRegionId === 'great_rift') {
      // Rift escarpment rises gently to the west and north
      const cliffWest = x < -145 ? Math.min(12, (-145 - x) * 0.25) : 0;
      return cliffWest + Math.sin(x * 0.025 + z * 0.02) * 0.6;
    }
    if (this.activeRegionId === 'ziwa_kubwa') {
      // Shores & Island of the Ancients stay above water (y = 0); Drowned City walkway rests slightly submerged
      const dIsland = Math.hypot(x, z + 18);
      if (dIsland < 28) return 1.1;
      const dDrowned = Math.hypot(x - 76, z + 76);
      if (dDrowned < 32) return 0.15;
      return 0.05;
    }
    return 0;
  }

  public loadRegion(regionId: RegionId, martialLaw: boolean, echoesState?: EchoesState): RegionDef {
    const def = getRegionById(regionId);
    this.activeRegionId = regionId;
    this.activeWeather = def.defaultWeather;
    this.weatherTimer = 0;

    if (regionId === 'mji_mkuu') {
      this.clearOuterRegion();
      this.outerRegionGroup.visible = false;
      this.mjiOverlayGroup.visible = true;
      this.setMartialLaw(martialLaw);
      if (echoesState) this.syncCollectibleVisibility(echoesState);
      return def;
    }

    this.mjiOverlayGroup.visible = false;
    this.clearOuterRegion();
    this.outerRegionGroup.visible = true;

    switch (regionId) {
      case 'nakuru':
        this.buildNakuru(def);
        break;
      case 'great_rift':
        this.buildGreatRift(def);
        break;
      case 'mount_nyota':
        this.buildMountNyota(def);
        break;
      case 'nyika':
        this.buildNyika(def);
        break;
      case 'ziwa_kubwa':
        this.buildZiwaKubwa(def);
        break;
      case 'bandari':
        this.buildBandari(def);
        break;
      case 'northern_frontier':
        this.buildNorthernFrontier(def);
        break;
    }

    // Add shared region elements: NPCs, Travel Gates, Camp, Collectibles, Optional Bosses
    this.mountRegionNpcs(this.outerRegionGroup, def);
    this.mountTravelGates(this.outerRegionGroup, def);
    this.mountCollectibles(this.outerRegionGroup, regionId);
    this.mountOptionalBosses(this.outerRegionGroup, regionId, echoesState);
    if (def.campSpot) {
      this.mountCampSite(this.outerRegionGroup, def.campSpot.x, def.campSpot.z);
    }
    this.buildWeatherParticles(def);

    if (echoesState) {
      this.syncCollectibleVisibility(echoesState);
    }
    return def;
  }

  public setMartialLaw(active: boolean): void {
    if (active && !this.martialLawBuilt) {
      this.martialLawBuilt = true;
      const barMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.7 });
      const stripeMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: new THREE.Color(0xb91c1c),
        emissiveIntensity: 0.75,
        roughness: 0.4,
      });
      const positions = [
        { x: -16, z: -28 },
        { x: 24, z: 12 },
        { x: -322, z: 248 },
        { x: 238, z: 102 },
        { x: 42, z: 98 },
      ];
      for (const p of positions) {
        const g = new THREE.Group();
        g.position.set(p.x, 0, p.z);
        const wall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.1, 0.7), barMat);
        wall.position.y = 0.55;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(7.26, 0.22, 0.74), stripeMat);
        stripe.position.y = 0.9;
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), stripeMat);
        beacon.position.set(0, 2.2, 0);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), barMat);
        pole.position.set(0, 1.1, 0);
        g.add(wall, stripe, pole, beacon);
        this.martialLawGroup.add(g);
      }
    }
    this.martialLawGroup.visible = active;
  }

  private buildMjiMkuuOverlay(): void {
    const def = getRegionById('mji_mkuu');

    // Add distinctive markers/entrances for the 4 new Season 1 city locations + Kito's Garage
    const landmarkColors: Record<string, number> = {
      loc_undercity: 0x38bdf8,
      loc_glass_tower: 0x60a5fa,
      loc_old_kibera_clinic: 0xf472b6,
      loc_liberation_safehouse: 0x10b981,
      loc_kitos_garage: 0xf59e0b,
    };

    for (const loc of def.locations) {
      if (loc.id === 'loc_central_station_cafe') continue;
      const color = landmarkColors[loc.id] ?? 0xf3b444;
      const marker = this.makeLandmarkArch(loc.name, color, loc.id === 'loc_glass_tower' ? 14 : 6);
      marker.position.set(loc.x, 0, loc.z);
      this.mjiOverlayGroup.add(marker);
    }

    this.mountRegionNpcs(this.mjiOverlayGroup, def);
    this.mountTravelGates(this.mjiOverlayGroup, def);
    this.mountCollectibles(this.mjiOverlayGroup, 'mji_mkuu');
    this.mountOptionalBosses(this.mjiOverlayGroup, 'mji_mkuu');
  }

  // ==================== 2. NAKURU ====================
  private buildNakuru(_def: RegionDef): void {
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x6e8446, roughness: 0.92 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.outerRegionGroup.add(ground);

    // Colonial Main Road
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.85 });
    const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(14, 340), roadMat);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(0, 0.04, 12);
    const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(340, 11), roadMat);
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.position.set(-16, 0.04, 0);
    this.outerRegionGroup.add(roadNS, roadEW);

    // Lake Nakuru (alkaline lake ringed by animated pink flamingos)
    const lakeMat = new THREE.MeshStandardMaterial({
      color: 0x3e92a3,
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.9,
    });
    const lake = new THREE.Mesh(new THREE.CircleGeometry(68, 40), lakeMat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(112, 0.08, -96);
    this.outerRegionGroup.add(lake);
    this.waterMeshes.push(lake);

    // Pink Flamingo ring (InstancedMesh for Tecno Spark performance)
    const flamingoGeo = new THREE.ConeGeometry(0.28, 1.0, 6);
    const flamingoMat = new THREE.MeshStandardMaterial({ color: 0xff7fb3, roughness: 0.5 });
    const fCount = 48;
    const flamingos = new THREE.InstancedMesh(flamingoGeo, flamingoMat, fCount);
    this.flamingoData = [];
    for (let i = 0; i < fCount; i++) {
      const a = (i / fCount) * Math.PI * 2;
      const r = 60 + (i % 4) * 2.2;
      this.flamingoData.push({ idx: i, baseAngle: a, radius: r, phase: i * 0.45 });
      this.dummy.position.set(112 + Math.cos(a) * r, 0.55, -96 + Math.sin(a) * r);
      this.dummy.rotation.set(0, -a, 0);
      this.dummy.updateMatrix();
      flamingos.setMatrixAt(i, this.dummy.matrix);
    }
    this.flamingosMesh = flamingos;
    this.outerRegionGroup.add(flamingos);

    // Wanjiru House (Juma's childhood home)
    const wanjiru = this.makeColonialBuilding(16, 6.2, 12, 0xe8dcc4, 0x7c3f2c);
    wanjiru.position.set(-34, 0, -28);
    this.outerRegionGroup.add(wanjiru);

    // Nakuru Central Market
    const market = this.makeMarketStallCluster(0xd97706, 0x0284c7, 0xdc2626);
    market.position.set(28, 0, 22);
    this.outerRegionGroup.add(market);

    // Lake View Hotel
    const hotel = this.makeColonialBuilding(24, 9.5, 14, 0xf2e9d8, 0x3b4e5a);
    hotel.position.set(56, 0, -48);
    this.outerRegionGroup.add(hotel);

    // St. Mary's Secondary School
    const school = this.makeColonialBuilding(26, 7.0, 12, 0xd9cbb0, 0x6b2c2c);
    school.position.set(-78, 0, 18);
    this.outerRegionGroup.add(school);

    // The Old Quarry with waterfall & glowing hidden chamber
    const quarry = new THREE.Group();
    quarry.position.set(-124, 0, -96);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const cliff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(6 + (i % 3) * 2.5, 0),
        rockMat
      );
      cliff.position.set(Math.cos(a) * 24, 4.5, Math.sin(a) * 24);
      cliff.scale.set(1.2, 1.35, 1.1);
      quarry.add(cliff);
    }
    const waterfallMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: new THREE.Color(0x0ea5e9),
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.78,
    });
    const waterfall = new THREE.Mesh(new THREE.BoxGeometry(5.5, 10, 0.8), waterfallMat);
    waterfall.position.set(0, 5, -18);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(10, 20), waterfallMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.12, -11);
    const altar = this.makeGlowingCrystal(0x38bdf8, 2.2);
    altar.position.set(0, 0, -14);
    this.glowingCrystals.push(altar);
    quarry.add(waterfall, pool, altar);
    this.outerRegionGroup.add(quarry);

    // Acacia trees (InstancedMesh)
    this.addInstancedAcacias(this.outerRegionGroup, 58, 175, [
      { x: 112, z: -96, r: 74 },
      { x: -124, z: -96, r: 30 },
      { x: 0, z: 0, r: 16 },
    ]);
  }

  // ==================== 3. THE GREAT RIFT ====================
  private buildGreatRift(_def: RegionDef): void {
    const groundMat = new THREE.MeshStandardMaterial({ color: 0xa2744a, roughness: 0.95 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), groundMat);
    ground.rotation.x = -Math.PI / 2;
    this.outerRegionGroup.add(ground);

    // Dirt escarpment road
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 12),
      new THREE.MeshStandardMaterial({ color: 0x6b4b30, roughness: 0.95 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(10, 0.05, 40);
    this.outerRegionGroup.add(road);

    // Towering Escarpment Cliffs (western & northern walls)
    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x6c4229, roughness: 0.92 });
    const cliffs = new THREE.InstancedMesh(new THREE.BoxGeometry(28, 38, 26), cliffMat, 26);
    for (let i = 0; i < 26; i++) {
      const side = i < 14;
      const t = side ? -170 + i * 26 : -170 + (i - 14) * 30;
      const h = 0.7 + Math.sin(i * 1.4) * 0.45;
      this.dummy.position.set(side ? -182 : t, 14 * h, side ? t : -182);
      this.dummy.scale.set(1, h, 1);
      this.dummy.rotation.set(0, i * 0.3, 0);
      this.dummy.updateMatrix();
      cliffs.setMatrixAt(i, this.dummy.matrix);
    }
    this.outerRegionGroup.add(cliffs);

    // Rift Observation Point deck
    const obsDeck = new THREE.Group();
    obsDeck.position.set(88, 0, -32);
    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(8, 9, 1.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 })
    );
    deck.position.y = 0.6;
    const glyphSlab = this.makeGlowingCrystal(0xf97316, 1.4);
    glyphSlab.position.set(0, 1.2, 0);
    this.glowingCrystals.push(glyphSlab);
    obsDeck.add(deck, glyphSlab);
    this.outerRegionGroup.add(obsDeck);

    // Sulfur Hot Springs with steam particles
    const springs = new THREE.Group();
    springs.position.set(-18, 0, -64);
    const poolMat = new THREE.MeshStandardMaterial({
      color: 0x4fd1c5,
      emissive: new THREE.Color(0x0d9488),
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(new THREE.CircleGeometry(7 + i * 1.8, 22), poolMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set((i - 1.5) * 14, 0.08, (i % 2) * 8);
      springs.add(p);
      this.waterMeshes.push(p);
    }
    this.outerRegionGroup.add(springs);

    // Abandoned Nyota Drill Site
    const drillSite = new THREE.Group();
    drillSite.position.set(-120, 0, -56);
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.45 });
    const rustMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.85 });
    const derrick = new THREE.Mesh(new THREE.ConeGeometry(7, 24, 4, 1, true), steelMat);
    derrick.position.y = 12;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 22, 10), rustMat);
    shaft.position.y = 11;
    const shack = new THREE.Mesh(new THREE.BoxGeometry(10, 4.2, 7), rustMat);
    shack.position.set(12, 2.1, 4);
    drillSite.add(derrick, shaft, shack);
    this.outerRegionGroup.add(drillSite);

    // Ilmuran Nomad Camps
    const camp = new THREE.Group();
    camp.position.set(26, 0, 86);
    const hutMat = new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.95 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xbc8a5f, roughness: 0.9 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const hut = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 2.4, 10), hutMat);
      hut.position.set(Math.cos(a) * 14, 1.2, Math.sin(a) * 14);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(3.5, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), roofMat);
      dome.position.set(Math.cos(a) * 14, 2.4, Math.sin(a) * 14);
      camp.add(hut, dome);
    }
    this.outerRegionGroup.add(camp);

    // Cave of Whispers entrance
    const cave = this.makeLandmarkArch('Cave of Whispers', 0x38bdf8, 8);
    cave.position.set(-96, 0, 96);
    const rockArch = new THREE.Mesh(
      new THREE.DodecahedronGeometry(9, 0),
      cliffMat
    );
    rockArch.position.set(-96, 4.5, 103);
    rockArch.scale.set(1.6, 1.1, 1.1);
    this.outerRegionGroup.add(cave, rockArch);
  }

  // ==================== 4. MOUNT NYOTA ====================
  private buildMountNyota(_def: RegionDef): void {
    // Sloped alpine mountain mesh matching getGroundHeight(x, z)
    const seg = 36;
    const planeGeo = new THREE.PlaneGeometry(360, 360, seg, seg);
    planeGeo.rotateX(-Math.PI / 2);
    const pos = planeGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = this.getGroundHeight(x, z);
      pos.setY(i, y);
      // Green alpine base -> misty pine -> snowy summit
      if (y < 6) tmp.setHex(0x4b6e44);
      else if (y < 14) tmp.setHex(0x526b5c);
      else tmp.setHex(0xe2edf5);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    planeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    planeGeo.computeVertexNormals();
    const terrain = new THREE.Mesh(
      planeGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })
    );
    this.outerRegionGroup.add(terrain);

    // Base Camp tents
    const baseY = this.getGroundHeight(0, 126);
    const baseCamp = new THREE.Group();
    baseCamp.position.set(0, baseY, 126);
    const tentMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.7 });
    for (let i = -1; i <= 1; i++) {
      const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.8, 4), tentMat);
      tent.position.set(i * 9, 1.4, (i === 0 ? 4 : -2));
      baseCamp.add(tent);
    }
    this.outerRegionGroup.add(baseCamp);

    // Cloud Forest pine trees (InstancedMesh)
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x1e3f2b, roughness: 0.9 });
    const pineGeo = new THREE.ConeGeometry(2.4, 9, 6);
    const pines = new THREE.InstancedMesh(pineGeo, pineMat, 64);
    for (let i = 0; i < 64; i++) {
      const px = -95 + (i * 37) % 190;
      const pz = 20 + ((i * 53) % 90);
      const py = this.getGroundHeight(px, pz);
      this.dummy.position.set(px, py + 4.4, pz);
      const s = 0.8 + (i % 4) * 0.2;
      this.dummy.scale.set(s, s, s);
      this.dummy.rotation.set(0, i, 0);
      this.dummy.updateMatrix();
      pines.setMatrixAt(i, this.dummy.matrix);
    }
    this.outerRegionGroup.add(pines);

    // Mzee Baraka's Hermitage stone hut
    const hermY = this.getGroundHeight(42, 6);
    const hermitage = this.makeColonialBuilding(8, 3.6, 7, 0x78716c, 0x44403c);
    hermitage.position.set(42, hermY, 6);
    this.outerRegionGroup.add(hermitage);

    // Nyota Mining Facility
    const facY = this.getGroundHeight(-72, -42);
    const facility = new THREE.Group();
    facility.position.set(-72, facY, -42);
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
    const hall = new THREE.Mesh(new THREE.BoxGeometry(22, 8, 16), metalMat);
    hall.position.y = 4;
    const drill = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 3.2, 18, 10),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 })
    );
    drill.position.set(14, 9, -4);
    drill.rotation.z = -0.35;
    facility.add(hall, drill);
    this.outerRegionGroup.add(facility);

    // The Heart of the Mountain — towering pulsing blue crystal spire at the summit
    const heartY = this.getGroundHeight(0, -124);
    const heart = this.makeGlowingCrystal(0x38bdf8, 8.5);
    heart.position.set(0, heartY, -124);
    this.glowingCrystals.push(heart);
    this.outerRegionGroup.add(heart);

    const heartLight = new THREE.PointLight(0x38bdf8, 4.0, 55);
    heartLight.position.set(0, heartY + 8, -124);
    this.outerRegionGroup.add(heartLight);
  }

  // ==================== 5. THE NYIKA ====================
  private buildNyika(_def: RegionDef): void {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(460, 460),
      new THREE.MeshStandardMaterial({ color: 0xc29b4d, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.outerRegionGroup.add(ground);

    // Long savannah highway for driving
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 410),
      new THREE.MeshStandardMaterial({ color: 0x574c3f, roughness: 0.9 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.04, 0);
    this.outerRegionGroup.add(road);

    // Maasai Homesteads (boma ring)
    const boma = new THREE.Group();
    boma.position.set(-72, 0, -44);
    const hutMat = new THREE.MeshStandardMaterial({ color: 0x8c5a36, roughness: 0.96 });
    const fence = new THREE.Mesh(
      new THREE.TorusGeometry(20, 0.7, 6, 28),
      new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.98 })
    );
    fence.rotation.x = Math.PI / 2;
    fence.position.y = 0.7;
    boma.add(fence);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const hut = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.2, 3.6), hutMat);
      hut.position.set(Math.cos(a) * 12, 1.1, Math.sin(a) * 12);
      hut.rotation.y = -a;
      boma.add(hut);
    }
    this.outerRegionGroup.add(boma);

    // Rock Art boulders
    const rockArt = new THREE.Group();
    rockArt.position.set(96, 0, -34);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.92 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(10, 5.5, 4), rockMat);
    slab.position.y = 2.75;
    const paint = new THREE.Mesh(
      new THREE.PlaneGeometry(7, 3.2),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: new THREE.Color(0x7f1d1d), emissiveIntensity: 0.2 })
    );
    paint.position.set(0, 2.8, 2.04);
    rockArt.add(slab, paint);
    this.outerRegionGroup.add(rockArt);

    // Giant Hollow Baobab Tree housing the world's largest Echo Stone
    const baobab = new THREE.Group();
    baobab.position.set(0, 0, 122);
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x6b5848, roughness: 0.96 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x5c7c32, roughness: 0.9 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 11.5, 18, 12, 1, true), barkMat);
    trunk.material.side = THREE.DoubleSide;
    trunk.position.y = 9;
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(16, 1), leafMat);
    canopy.scale.set(1.2, 0.55, 1.1);
    canopy.position.y = 20;
    const giantStone = this.makeGlowingCrystal(0x60a5fa, 3.8);
    giantStone.position.set(0, 0.5, 0);
    this.glowingCrystals.push(giantStone);
    baobab.add(trunk, canopy, giantStone);
    this.outerRegionGroup.add(baobab);

    // Northern Border crossing barrier
    const border = this.makeLandmarkArch('Northern Border', 0xf59e0b, 10);
    border.position.set(0, 0, -172);
    this.outerRegionGroup.add(border);

    // Non-hostile savannah wildlife herds moving gently
    const herdColors = [0xd4a373, 0xa98467, 0xbc6c25];
    for (let i = 0; i < 12; i++) {
      const animal = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.9, 2.1),
        new THREE.MeshStandardMaterial({ color: herdColors[i % herdColors.length], roughness: 0.85 })
      );
      body.position.y = 1.05;
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.55, 0.7),
        new THREE.MeshStandardMaterial({ color: herdColors[i % herdColors.length], roughness: 0.85 })
      );
      head.position.set(0, 1.5, 1.25);
      animal.add(body, head);
      const hx = (i % 2 === 0 ? 1 : -1) * (35 + (i % 4) * 14);
      const hz = -20 + i * 9;
      animal.position.set(hx, 0, hz);
      this.outerRegionGroup.add(animal);
      this.movingEntities.push({
        group: animal,
        homeX: hx,
        homeZ: hz,
        radius: 10 + (i % 3) * 4,
        speed: 0.25 + (i % 3) * 0.08,
        phase: i * 1.1,
        kind: 'wildlife',
      });
    }

    this.addInstancedAcacias(this.outerRegionGroup, 64, 195, [
      { x: 0, z: 0, r: 16 },
      { x: 0, z: 122, r: 22 },
      { x: -72, z: -44, r: 26 },
    ]);
  }

  // ==================== 6. ZIWA KUBWA ====================
  private buildZiwaKubwa(_def: RegionDef): void {
    // Expansive animated lake surface
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0f5c78,
      roughness: 0.16,
      metalness: 0.3,
      transparent: true,
      opacity: 0.92,
    });
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(460, 460), waterMat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.y = -0.05;
    this.outerRegionGroup.add(lake);
    this.waterMeshes.push(lake);

    // Southern shore Fishing Village & Ferry Pier landmass
    const shore = new THREE.Mesh(
      new THREE.CylinderGeometry(110, 120, 1.2, 24),
      new THREE.MeshStandardMaterial({ color: 0x5c7c44, roughness: 0.95 })
    );
    shore.position.set(0, -0.55, 138);
    this.outerRegionGroup.add(shore);

    // Fishing Village huts
    const huts = this.makeMarketStallCluster(0x92400e, 0x0369a1, 0xd97706);
    huts.position.set(-88, 0.05, 92);
    this.outerRegionGroup.add(huts);

    // Ferry Pier wooden jetty & moored ferry
    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(8, 0.5, 42),
      new THREE.MeshStandardMaterial({ color: 0x714c33, roughness: 0.9 })
    );
    pier.position.set(-4, 0.3, 98);
    const ferry = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(6, 1.8, 16),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
    );
    hull.position.y = 0.9;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 2.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.45 })
    );
    cabin.position.set(0, 2.7, -1);
    ferry.add(hull, cabin);
    ferry.position.set(8, 0, 88);
    this.outerRegionGroup.add(pier, ferry);
    this.movingEntities.push({
      group: ferry,
      homeX: 8,
      homeZ: 88,
      radius: 1.8,
      speed: 0.5,
      phase: 0,
      kind: 'boat',
    });

    // Island of the Ancients (central stronghold ruins)
    const island = new THREE.Mesh(
      new THREE.CylinderGeometry(26, 32, 2.4, 24),
      new THREE.MeshStandardMaterial({ color: 0x5c6e4d, roughness: 0.95 })
    );
    island.position.set(0, -0.1, -18);
    const ruinsMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 7.5, 8), ruinsMat);
      col.position.set(Math.cos(a) * 12, 4.6, -18 + Math.sin(a) * 12);
      this.outerRegionGroup.add(col);
    }
    const testament = this.makeGlowingCrystal(0x38bdf8, 3.0);
    testament.position.set(0, 1.1, -18);
    this.glowingCrystals.push(testament);
    this.outerRegionGroup.add(island, testament);

    // The Drowned City (glowing bioluminescent submerged colonnade)
    const drowned = new THREE.Group();
    drowned.position.set(76, 0, -76);
    const submergedBase = new THREE.Mesh(
      new THREE.CircleGeometry(28, 24),
      new THREE.MeshStandardMaterial({ color: 0x164e63, roughness: 0.6 })
    );
    submergedBase.rotation.x = -Math.PI / 2;
    submergedBase.position.y = 0.08;
    const domeCrystal = this.makeGlowingCrystal(0x2dd4bf, 4.2);
    domeCrystal.position.y = 0.2;
    this.glowingCrystals.push(domeCrystal);
    drowned.add(submergedBase, domeCrystal);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 5.5, 2.4), ruinsMat);
      pillar.position.set(Math.cos(a) * 16, 2.5, Math.sin(a) * 16);
      drowned.add(pillar);
    }
    this.outerRegionGroup.add(drowned);
  }

  // ==================== 7. BANDARI ====================
  private buildBandari(_def: RegionDef): void {
    // Landmass west, Indian Ocean east
    const land = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 420),
      new THREE.MeshStandardMaterial({ color: 0xdccaa5, roughness: 0.92 })
    );
    land.rotation.x = -Math.PI / 2;
    land.position.set(-70, 0, 0);
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 420),
      new THREE.MeshStandardMaterial({ color: 0x0b7285, roughness: 0.16, metalness: 0.25 })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(140, -0.1, 0);
    this.outerRegionGroup.add(land, ocean);
    this.waterMeshes.push(ocean);

    // Swahili Whitewashed Old Town buildings
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.85 });
    for (let i = 0; i < 10; i++) {
      const bx = -72 + (i % 2) * 26;
      const bz = -60 + Math.floor(i / 2) * 22;
      const b = new THREE.Mesh(new THREE.BoxGeometry(12, 8 + (i % 3) * 2, 11), wallMat);
      b.position.set(bx, 4 + (i % 3), bz);
      this.outerRegionGroup.add(b);
    }

    // Port of Bandari — shipping containers & gantry crane
    const portColors = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981];
    for (let i = 0; i < 12; i++) {
      const c = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 3.0, 9.0),
        new THREE.MeshStandardMaterial({ color: portColors[i % portColors.length], roughness: 0.65 })
      );
      c.position.set(68 + (i % 3) * 5, 1.5 + Math.floor(i / 6) * 3.0, -34 + Math.floor((i % 6) / 3) * 14);
      this.outerRegionGroup.add(c);
    }
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.5, roughness: 0.45 });
    const craneLeg = new THREE.Mesh(new THREE.BoxGeometry(1.5, 22, 1.5), craneMat);
    craneLeg.position.set(92, 11, -18);
    const craneArm = new THREE.Mesh(new THREE.BoxGeometry(28, 1.4, 1.6), craneMat);
    craneArm.position.set(100, 21.5, -18);
    this.outerRegionGroup.add(craneLeg, craneArm);

    // Spice Market stalls
    const spice = this.makeMarketStallCluster(0xdc2626, 0xf59e0b, 0x7c3aed);
    spice.position.set(-34, 0, 24);
    this.outerRegionGroup.add(spice);

    // Floating City on stilts over the coastal water
    const floatGroup = new THREE.Group();
    floatGroup.position.set(44, 0, 92);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.92 });
    const tinMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.4, roughness: 0.6 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(34, 0.5, 28), woodMat);
    deck.position.y = 1.6;
    floatGroup.add(deck);
    for (let i = 0; i < 6; i++) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 5), tinMat);
      sh.position.set(-10 + (i % 3) * 10, 3.4, -6 + Math.floor(i / 3) * 12);
      floatGroup.add(sh);
    }
    this.outerRegionGroup.add(floatGroup);

    // Old Fort (coral stone) & Tunnels entrance
    const fort = new THREE.Group();
    fort.position.set(-96, 0, -96);
    const fortMat = new THREE.MeshStandardMaterial({ color: 0xb8a388, roughness: 0.95 });
    const keep = new THREE.Mesh(new THREE.BoxGeometry(28, 10, 28), fortMat);
    keep.position.y = 5;
    const tunnelGlow = this.makeGlowingCrystal(0x38bdf8, 2.0);
    tunnelGlow.position.set(16, 0, 0);
    this.glowingCrystals.push(tunnelGlow);
    fort.add(keep, tunnelGlow);
    this.outerRegionGroup.add(fort);
  }

  // ==================== 8. THE NORTHERN FRONTIER (FLASHBACK ONLY) ====================
  private buildNorthernFrontier(_def: RegionDef): void {
    // Somber ash-covered barren ground
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 360),
      new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.98 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.outerRegionGroup.add(ground);

    // Ruined Third Family Stronghold
    const ruinMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.95 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(4.5, 4 + (i % 3) * 2.5, 1.8), ruinMat);
      wall.position.set(Math.cos(a) * 16, 2 + (i % 3), 12 + Math.sin(a) * 16);
      wall.rotation.y = -a;
      this.outerRegionGroup.add(wall);
    }

    // Mbele Camp (dark tents & watchtower)
    const camp = new THREE.Group();
    camp.position.set(-76, 0, -32);
    const tentMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
    for (let i = 0; i < 4; i++) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(4.2, 4.5, 4), tentMat);
      t.position.set((i % 2) * 11, 2.25, Math.floor(i / 2) * 11);
      camp.add(t);
    }
    this.outerRegionGroup.add(camp);

    // The Mass Grave — glowing buried Echo Stones ("the stones are the bones")
    const grave = new THREE.Group();
    grave.position.set(76, 0, -40);
    for (let i = 0; i < 14; i++) {
      const gx = ((i % 4) - 1.5) * 4.5;
      const gz = (Math.floor(i / 4) - 1.5) * 4.5;
      const st = this.makeGlowingCrystal(0x94a3b8, 0.9 + (i % 3) * 0.25);
      st.position.set(gx, 0, gz);
      this.glowingCrystals.push(st);
      grave.add(st);
    }
    this.outerRegionGroup.add(grave);

    // The Testament Shrine (basalt shrine holding the Witness Stone)
    const shrine = new THREE.Group();
    shrine.position.set(0, 0, -96);
    const basalt = new THREE.Mesh(
      new THREE.CylinderGeometry(8, 10, 1.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.85 })
    );
    basalt.position.y = 0.9;
    const witness = this.makeGlowingCrystal(0xf3b444, 4.4);
    witness.position.y = 1.8;
    this.glowingCrystals.push(witness);
    shrine.add(basalt, witness);
    this.outerRegionGroup.add(shrine);

    const shrineLight = new THREE.PointLight(0xf3b444, 3.2, 36);
    shrineLight.position.set(0, 6, -96);
    this.outerRegionGroup.add(shrineLight);
  }

  // ==================== SHARED BUILDERS ====================
  private makeColonialBuilding(w: number, h: number, d: number, wallHex: number, roofHex: number): THREE.Group {
    const g = new THREE.Group();
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.85 })
    );
    walls.position.y = h / 2;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.72, 3.2, 4),
      new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.8 })
    );
    roof.position.y = h + 1.5;
    roof.rotation.y = Math.PI / 4;
    g.add(walls, roof);
    return g;
  }

  private makeMarketStallCluster(c1: number, c2: number, c3: number): THREE.Group {
    const g = new THREE.Group();
    const colors = [c1, c2, c3];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x714c33, roughness: 0.9 });
    for (let i = 0; i < 6; i++) {
      const sx = (i % 3 - 1) * 7.5;
      const sz = (Math.floor(i / 3) - 0.5) * 8;
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 0.3, 4.2),
        new THREE.MeshStandardMaterial({ color: colors[i % 3], roughness: 0.7 })
      );
      canopy.position.set(sx, 2.8, sz);
      const table = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.9, 2.2), poleMat);
      table.position.set(sx, 0.45, sz);
      g.add(canopy, table);
    }
    return g;
  }

  private makeLandmarkArch(_label: string, colorHex: number, height: number): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: new THREE.Color(colorHex),
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.45, height, 0.45), mat);
    pillarL.position.set(-2.4, height / 2, 0);
    const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.45, height, 0.45), mat);
    pillarR.position.set(2.4, height / 2, 0);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.45, 0.45), mat);
    topBar.position.set(0, height, 0);
    g.add(pillarL, pillarR, topBar);
    return g;
  }

  private makeGlowingCrystal(colorHex: number, scale: number): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: new THREE.Color(colorHex),
      emissiveIntensity: 1.35,
      roughness: 0.18,
      metalness: 0.25,
    });
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.55 * scale, 0), mat);
    shard.scale.set(0.7, 1.85, 0.7);
    shard.position.y = scale * 1.15;
    g.add(shard);
    return g;
  }

  private addInstancedAcacias(
    target: THREE.Group,
    count: number,
    spread: number,
    exclusions: Array<{ x: number; z: number; r: number }>
  ): void {
    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.32, 0.5, 4.8, 6),
      new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.95 }),
      count
    );
    const canopies = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(4.6, 2.2, 1.3, 7),
      new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.92 }),
      count
    );
    let placed = 0;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    let tries = 0;
    while (placed < count && tries < count * 8) {
      tries++;
      const x = (rand() * 2 - 1) * spread;
      const z = (rand() * 2 - 1) * spread;
      if (exclusions.some((ex) => Math.hypot(x - ex.x, z - ex.z) < ex.r)) continue;
      const s = 0.75 + rand() * 0.6;
      this.dummy.position.set(x, 2.4 * s, z);
      this.dummy.scale.set(s, s, s);
      this.dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      this.dummy.updateMatrix();
      trunks.setMatrixAt(placed, this.dummy.matrix);
      this.dummy.position.set(x, 5.1 * s, z);
      this.dummy.updateMatrix();
      canopies.setMatrixAt(placed, this.dummy.matrix);
      placed++;
    }
    trunks.count = placed;
    canopies.count = placed;
    target.add(trunks, canopies);
  }

  private mountRegionNpcs(target: THREE.Group, def: RegionDef): void {
    for (const npc of def.npcs) {
      const g = new THREE.Group();
      const gy = this.getGroundHeight(npc.x, npc.z);
      g.position.set(npc.x, gy, npc.z);
      const color = new THREE.Color(npc.accentColor);
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.32, 0.95, 6, 10),
        new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
      );
      body.position.y = 0.9;
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0x6b442a, roughness: 0.75 })
      );
      head.position.y = 1.72;
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.5, 0.68, 20),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.08;
      g.add(body, head, halo);
      target.add(g);
    }
  }

  private mountTravelGates(target: THREE.Group, def: RegionDef): void {
    const modeColor: Record<RegionTravelGateDef['mode'], number> = {
      road: 0xf3b444,
      ferry: 0x38bdf8,
      air: 0xa78bfa,
      echo_flashback: 0xe879f9,
    };
    for (const gate of def.travelGates) {
      const gy = this.getGroundHeight(gate.x, gate.z);
      const g = this.makeLandmarkArch(gate.label, modeColor[gate.mode], 5.5);
      g.position.set(gate.x, gy, gate.z);
      target.add(g);
    }
  }

  private mountCollectibles(target: THREE.Group, regionId: RegionId): void {
    const items = ECHOES_COLLECTIBLES.filter((c) => c.regionId === regionId);
    const kindColor: Record<RegionalCollectibleDef['kind'], number> = {
      echo_stone: 0x38bdf8,
      glyph: 0xf59e0b,
      photo: 0xf472b6,
      city_lore: 0x34d399,
      regional_lore: 0xa78bfa,
    };
    for (const item of items) {
      const gy = this.getGroundHeight(item.x, item.z);
      const c = this.makeGlowingCrystal(kindColor[item.kind], item.id === 'es_witness_stone' ? 1.8 : 0.9);
      c.position.set(item.x, gy + 0.1, item.z);
      target.add(c);
      this.collectibleMeshes.set(item.id, c);
      this.glowingCrystals.push(c);
    }
  }

  private mountOptionalBosses(target: THREE.Group, regionId: RegionId, echoesState?: EchoesState): void {
    const defs = ECHOES_OPTIONAL_BOSSES.filter((b) => b.regionId === regionId);
    for (const b of defs) {
      if (echoesState?.defeatedBosses.includes(b.id)) continue;
      const gy = this.getGroundHeight(b.x, b.z);
      const g = new THREE.Group();
      g.position.set(b.x, gy, b.z);
      const color = b.id === 'boss_guardian_beast' ? 0x60a5fa : b.id === 'boss_lake_monster' ? 0x2dd4bf : 0xef4444;
      const body = new THREE.Mesh(
        new THREE.DodecahedronGeometry(b.id === 'boss_lake_monster' ? 3.2 : 1.7, 0),
        new THREE.MeshStandardMaterial({
          color,
          emissive: new THREE.Color(color),
          emissiveIntensity: 0.45,
          roughness: 0.4,
        })
      );
      body.position.y = b.id === 'boss_lake_monster' ? 2.6 : 1.8;
      g.add(body);
      target.add(g);
      this.bosses.set(b.id, {
        id: b.id,
        name: b.name,
        hp: b.maxHp,
        maxHp: b.maxHp,
        x: b.x,
        z: b.z,
        group: g,
      });
    }
  }

  private mountCampSite(target: THREE.Group, x: number, z: number): void {
    const gy = this.getGroundHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, gy, z);
    const tent = new THREE.Mesh(
      new THREE.ConeGeometry(2.2, 2.2, 4),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.75 })
    );
    tent.position.set(-2.5, 1.1, 0);
    const fire = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: new THREE.Color(0xea580c),
        emissiveIntensity: 1.6,
      })
    );
    fire.position.set(1.2, 0.45, 0);
    this.glowingCrystals.push(fire);
    g.add(tent, fire);
    target.add(g);
  }

  private buildWeatherParticles(def: RegionDef): void {
    const count = def.id === 'mount_nyota' ? 280 : def.id === 'great_rift' ? 220 : def.id === 'northern_frontier' ? 200 : 180;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() * 2 - 1) * 90;
      positions[i * 3 + 1] = Math.random() * 26;
      positions[i * 3 + 2] = (Math.random() * 2 - 1) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const color =
      def.id === 'mount_nyota'
        ? 0xf8fafc
        : def.id === 'great_rift'
        ? 0xd4a373
        : def.id === 'northern_frontier'
        ? 0xa1a1aa
        : 0xbae6fd;
    const mat = new THREE.PointsMaterial({ color, size: def.id === 'mount_nyota' ? 0.55 : 0.42, transparent: true, opacity: 0.65 });
    const pts = new THREE.Points(geo, mat);
    this.weatherParticles = pts;
    this.weatherVelY = def.id === 'great_rift' ? -0.4 : def.id === 'northern_frontier' ? -1.1 : def.id === 'mount_nyota' ? -3.4 : -10;
    this.weatherVelX = def.id === 'great_rift' ? 11 : def.id === 'mount_nyota' ? 2.5 : 0.8;
    this.outerRegionGroup.add(pts);
  }

  public syncCollectibleVisibility(echoesState: EchoesState): void {
    for (const [id, obj] of this.collectibleMeshes.entries()) {
      const item = ECHOES_COLLECTIBLES.find((c) => c.id === id);
      if (!item) continue;
      obj.visible = !isCollectibleCollected(echoesState, item);
    }
  }

  public triggerEchoPulse(x: number, y: number, z: number): void {
    this.echoPulseRing.position.set(x, y + 0.35, z);
    this.echoPulseRing.scale.set(1, 1, 1);
    this.echoPulseRing.visible = true;
    (this.echoPulseRing.material as THREE.MeshBasicMaterial).opacity = 0.9;
    this.echoPulseTimer = 1.6;
  }

  public isEchoPulseActive(): boolean {
    return this.echoPulseTimer > 0;
  }

  public damageBoss(bossId: string, amount: number): { found: boolean; defeated: boolean; hp: number; maxHp: number; name: string } {
    const b = this.bosses.get(bossId);
    if (!b) return { found: false, defeated: false, hp: 0, maxHp: 0, name: '' };
    b.hp = Math.max(0, b.hp - amount);
    if (b.hp <= 0) {
      b.group.visible = false;
      this.bosses.delete(bossId);
      return { found: true, defeated: true, hp: 0, maxHp: b.maxHp, name: b.name };
    }
    return { found: true, defeated: false, hp: b.hp, maxHp: b.maxHp, name: b.name };
  }

  public removeBoss(bossId: string): void {
    const b = this.bosses.get(bossId);
    if (b) {
      b.group.visible = false;
      this.bosses.delete(bossId);
    }
  }

  public resolveBounds(x: number, z: number): { x: number; z: number } {
    const def = getRegionById(this.activeRegionId);
    return {
      x: Math.max(def.bounds.minX, Math.min(def.bounds.maxX, x)),
      z: Math.max(def.bounds.minZ, Math.min(def.bounds.maxZ, z)),
    };
  }

  public update(dt: number, playerPos: THREE.Vector3, elapsed: number): void {
    const def = getRegionById(this.activeRegionId);

    // Cycle regional weather softly in outer regions
    if (this.activeRegionId !== 'mji_mkuu') {
      this.weatherTimer += dt;
      if (this.weatherTimer > 38) {
        this.weatherTimer = 0;
        this.activeWeather =
          this.activeWeather === def.defaultWeather ? def.secondaryWeather : def.defaultWeather;
      }
    }

    // Echo Pulse ring expansion
    if (this.echoPulseTimer > 0) {
      this.echoPulseTimer = Math.max(0, this.echoPulseTimer - dt);
      const t = 1 - this.echoPulseTimer / 1.6;
      const s = 1 + t * 42;
      this.echoPulseRing.scale.set(s, s, s);
      (this.echoPulseRing.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      if (this.echoPulseTimer <= 0) this.echoPulseRing.visible = false;
    }

    // Animate glowing Echo Crystals
    for (let i = 0; i < this.glowingCrystals.length; i++) {
      const c = this.glowingCrystals[i];
      if (!c.visible) continue;
      c.rotation.y = elapsed * 1.1 + i * 0.7;
    }

    // Animate Lake Nakuru pink flamingos
    if (this.flamingosMesh) {
      for (const f of this.flamingoData) {
        const a = f.baseAngle + Math.sin(elapsed * 0.25 + f.phase) * 0.04;
        const bob = 0.55 + Math.sin(elapsed * 1.8 + f.phase) * 0.08;
        this.dummy.position.set(112 + Math.cos(a) * f.radius, bob, -96 + Math.sin(a) * f.radius);
        this.dummy.rotation.set(0, -a, 0);
        this.dummy.updateMatrix();
        this.flamingosMesh.setMatrixAt(f.idx, this.dummy.matrix);
      }
      this.flamingosMesh.instanceMatrix.needsUpdate = true;
    }

    // Animate savannah wildlife herds & boats
    for (const ent of this.movingEntities) {
      if (ent.kind === 'wildlife') {
        const angle = elapsed * ent.speed + ent.phase;
        ent.group.position.x = ent.homeX + Math.cos(angle) * ent.radius;
        ent.group.position.z = ent.homeZ + Math.sin(angle) * ent.radius;
        ent.group.rotation.y = -angle;
      } else if (ent.kind === 'boat') {
        ent.group.position.y = Math.sin(elapsed * 1.2) * 0.14;
      }
    }

    // Update weather particle field around player
    if (this.weatherParticles) {
      const show =
        this.activeRegionId === 'northern_frontier' ||
        this.activeWeather === 'blizzard' ||
        this.activeWeather === 'sandstorm' ||
        this.activeWeather === 'rain' ||
        this.activeWeather === 'monsoon' ||
        this.activeWeather === 'thunderstorm';
      this.weatherParticles.visible = show;
      if (show) {
        this.weatherParticles.position.set(playerPos.x, playerPos.y, playerPos.z);
        const attr = this.weatherParticles.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < attr.count; i++) {
          let x = attr.getX(i) + this.weatherVelX * dt;
          let y = attr.getY(i) + this.weatherVelY * dt;
          if (y < -2) y = 24;
          if (x > 90) x = -90;
          attr.setX(i, x);
          attr.setY(i, y);
        }
        attr.needsUpdate = true;
      }
    }
  }

  public getNearestInteractables(playerPos: THREE.Vector3, echoesState: EchoesState): RegionInteractables {
    const def = getRegionById(this.activeRegionId);
    const discoveredNow: string[] = [];

    // Auto-discover nearby named locations
    let nearestInterior: RegionInteractables['interior'] = null;
    for (const loc of def.locations) {
      const d = Math.hypot(playerPos.x - loc.x, playerPos.z - loc.z);
      if (d < 22 && !echoesState.discoveredLocations.includes(loc.id)) {
        discoveredNow.push(loc.id);
      }
      if (loc.enterable && d < 9 && (!nearestInterior || d < nearestInterior.distance)) {
        nearestInterior = { location: loc, distance: d };
      }
    }

    // Collectibles
    let nearestCollectible: RegionInteractables['collectible'] = null;
    for (const item of ECHOES_COLLECTIBLES) {
      if (item.regionId !== this.activeRegionId) continue;
      if (isCollectibleCollected(echoesState, item)) continue;
      const d = Math.hypot(playerPos.x - item.x, playerPos.z - item.z);
      if (d < 6.5 && (!nearestCollectible || d < nearestCollectible.distance)) {
        nearestCollectible = { item, distance: d };
      }
    }

    // Regional NPCs
    let nearestNpc: RegionInteractables['npc'] = null;
    for (const npc of def.npcs) {
      const d = Math.hypot(playerPos.x - npc.x, playerPos.z - npc.z);
      if (d < 6.5 && (!nearestNpc || d < nearestNpc.distance)) {
        nearestNpc = { npc, distance: d };
      }
    }

    // Travel Gates
    let nearestGate: RegionInteractables['travelGate'] = null;
    for (const gate of def.travelGates) {
      const d = Math.hypot(playerPos.x - gate.x, playerPos.z - gate.z);
      if (d < 8.5 && (!nearestGate || d < nearestGate.distance)) {
        nearestGate = { gate, targetName: getRegionById(gate.targetRegionId).name, distance: d };
      }
    }

    // Camp Spot
    const camp = def.campSpot ? Math.hypot(playerPos.x - def.campSpot.x, playerPos.z - def.campSpot.z) < 7.5 : false;

    // Optional Bosses
    let nearestBoss: RegionInteractables['boss'] = null;
    for (const b of this.bosses.values()) {
      const d = Math.hypot(playerPos.x - b.x, playerPos.z - b.z);
      if (d < 10.5 && (!nearestBoss || d < nearestBoss.distance)) {
        nearestBoss = { id: b.id, name: b.name, hp: b.hp, maxHp: b.maxHp, distance: d };
      }
    }

    return {
      collectible: nearestCollectible,
      npc: nearestNpc,
      travelGate: nearestGate,
      interior: nearestInterior,
      camp,
      boss: nearestBoss,
      discoveredNow,
    };
  }
}
