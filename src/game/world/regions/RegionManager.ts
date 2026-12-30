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
import {
  createBoardOrSignTexture,
  createBrickOrStoneTexture,
  createGroundNoiseTexture,
  createRoadTexture,
  createRockArtTexture,
  createWaterRippleTexture,
} from './RegionalTextures';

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
  homeY: number;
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

const COLLECTIBLE_COLORS: Record<RegionalCollectibleDef['kind'], number> = {
  echo_stone: 0x38bdf8,
  glyph: 0xf59e0b,
  photo: 0xf472b6,
  city_lore: 0x34d399,
  regional_lore: 0xa78bfa,
};

function markShared<T extends THREE.Material | THREE.BufferGeometry | THREE.Texture>(res: T): T {
  res.userData = { ...(res.userData ?? {}), sharedResource: true };
  return res;
}

function isShared(res: { userData?: Record<string, unknown> } | null | undefined): boolean {
  return Boolean(res?.userData?.sharedResource);
}

/**
 * Streams and renders all 8 canonical Season 1 regions of ECHOES OF MJI MKUU.
 * Only one outer region's 3D geometry is mounted at a time (mobile-first GPU budget
 * for Tecno Spark 20 Pro+ / Helio G99 / Mali-G57 MC2). Collectibles share a single
 * geometry and five kind-specific materials so 280 Story Bible collectibles add
 * minimal VRAM and draw-call overhead. Inside `mji_mkuu`, it overlays the Season 1
 * landmarks, collectibles, regional NPCs, travel gates, and Act 5 martial law
 * barricades without disturbing any of the 10 districts.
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
  private animatedWaterTextures: THREE.CanvasTexture[] = [];
  private glowingCrystals: THREE.Object3D[] = [];
  private bosses = new Map<string, BossRuntime>();
  private martialLawGroup = new THREE.Group();
  private weatherTimer = 0;
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private maxAniso: number;

  // Persistent shared resources (disposed ONLY in RegionManager.dispose())
  private sharedTextures: THREE.Texture[] = [];
  private collectibleGeo: THREE.OctahedronGeometry;
  private collectibleMats: Record<RegionalCollectibleDef['kind'], THREE.MeshStandardMaterial>;
  private witnessMat: THREE.MeshStandardMaterial;

  constructor(maxAniso = 2) {
    this.maxAniso = Math.min(4, Math.max(1, maxAniso));
    this.group.add(this.mjiOverlayGroup);
    this.group.add(this.outerRegionGroup);
    this.mjiOverlayGroup.add(this.martialLawGroup);

    // Shared collectible geometry & materials (280 total items reuse these!)
    this.collectibleGeo = markShared(new THREE.OctahedronGeometry(0.5, 0));
    this.collectibleMats = {
      echo_stone: markShared(
        new THREE.MeshStandardMaterial({
          color: COLLECTIBLE_COLORS.echo_stone,
          emissive: new THREE.Color(COLLECTIBLE_COLORS.echo_stone),
          emissiveIntensity: 1.35,
          roughness: 0.18,
          metalness: 0.25,
        })
      ),
      glyph: markShared(
        new THREE.MeshStandardMaterial({
          color: COLLECTIBLE_COLORS.glyph,
          emissive: new THREE.Color(COLLECTIBLE_COLORS.glyph),
          emissiveIntensity: 1.25,
          roughness: 0.22,
          metalness: 0.3,
        })
      ),
      photo: markShared(
        new THREE.MeshStandardMaterial({
          color: COLLECTIBLE_COLORS.photo,
          emissive: new THREE.Color(COLLECTIBLE_COLORS.photo),
          emissiveIntensity: 1.15,
          roughness: 0.25,
          metalness: 0.15,
        })
      ),
      city_lore: markShared(
        new THREE.MeshStandardMaterial({
          color: COLLECTIBLE_COLORS.city_lore,
          emissive: new THREE.Color(COLLECTIBLE_COLORS.city_lore),
          emissiveIntensity: 1.15,
          roughness: 0.28,
          metalness: 0.2,
        })
      ),
      regional_lore: markShared(
        new THREE.MeshStandardMaterial({
          color: COLLECTIBLE_COLORS.regional_lore,
          emissive: new THREE.Color(COLLECTIBLE_COLORS.regional_lore),
          emissiveIntensity: 1.15,
          roughness: 0.28,
          metalness: 0.2,
        })
      ),
    };
    this.witnessMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0xf3b444,
        emissive: new THREE.Color(0xf3b444),
        emissiveIntensity: 1.6,
        roughness: 0.14,
        metalness: 0.35,
      })
    );

    const pulseGeo = markShared(new THREE.RingGeometry(0.8, 1.4, 36));
    pulseGeo.rotateX(-Math.PI / 2);
    const pulseMat = markShared(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.echoPulseRing = new THREE.Mesh(pulseGeo, pulseMat);
    this.echoPulseRing.visible = false;
    this.group.add(this.echoPulseRing);

    this.buildMjiMkuuOverlay();
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    // Region-local textures are disposed cleanly when the outer region unloads
    return t;
  }

  private trackSharedTex<T extends THREE.Texture>(t: T): T {
    markShared(t);
    this.sharedTextures.push(t);
    return t;
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    const seenGeo = new Set<THREE.BufferGeometry>();
    const seenMat = new Set<THREE.Material>();
    const seenTex = new Set<THREE.Texture>();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !isShared(mesh.geometry) && !seenGeo.has(mesh.geometry)) {
          seenGeo.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!m || isShared(m) || seenMat.has(m)) continue;
          seenMat.add(m);
          const std = m as THREE.MeshStandardMaterial;
          if (std.map && !isShared(std.map) && !seenTex.has(std.map)) {
            seenTex.add(std.map);
            std.map.dispose();
          }
          m.dispose();
        }
      }
    });
  }

  private clearOuterRegion(): void {
    this.disposeObjectTree(this.outerRegionGroup);
    while (this.outerRegionGroup.children.length > 0) {
      this.outerRegionGroup.remove(this.outerRegionGroup.children[0]);
    }
    this.weatherParticles = null;
    this.flamingosMesh = null;
    this.flamingoData = [];
    this.movingEntities = [];
    this.animatedWaterTextures = [];
    this.glowingCrystals = [];
    this.bosses.clear();

    // Preserve mji_mkuu collectible refs
    for (const [id] of [...this.collectibleMeshes.entries()]) {
      const def = ECHOES_COLLECTIBLES.find((c) => c.id === id);
      if (def && def.regionId !== 'mji_mkuu') {
        this.collectibleMeshes.delete(id);
      }
    }
  }

  public dispose(): void {
    this.clearOuterRegion();
    this.disposeObjectTree(this.mjiOverlayGroup);
    this.collectibleGeo.dispose();
    Object.values(this.collectibleMats).forEach((m) => m.dispose());
    this.witnessMat.dispose();
    (this.echoPulseRing.geometry as THREE.BufferGeometry).dispose();
    (this.echoPulseRing.material as THREE.Material).dispose();
    for (const t of this.sharedTextures) t.dispose();
    this.sharedTextures.length = 0;
  }

  public getGroundHeight(x: number, z: number): number {
    if (this.activeRegionId === 'mount_nyota') {
      // Gentle climb from Base Camp (z ~ 132) up past Cloud Forest & Hermitage to summit Heart (z ~ -125)
      const norm = Math.max(0, Math.min(1, (132 - z) / 260));
      const ridge = Math.sin(x * 0.03) * 1.4;
      return Math.pow(norm, 1.35) * 28 + ridge * norm;
    }
    if (this.activeRegionId === 'great_rift') {
      const cliffWest = x < -145 ? Math.min(12, (-145 - x) * 0.25) : 0;
      return cliffWest + Math.sin(x * 0.025 + z * 0.02) * 0.6;
    }
    if (this.activeRegionId === 'ziwa_kubwa') {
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

    const entranceStyles: Record<string, { color: number; sub: string; height: number; wall: number }> = {
      loc_undercity: { color: 0x38bdf8, sub: 'SUBTERRANEAN TUNNELS', height: 5.8, wall: 0x334155 },
      loc_glass_tower: { color: 0x60a5fa, sub: 'NYOTA HQ LOBBY', height: 8.6, wall: 0x0f172a },
      loc_old_kibera_clinic: { color: 0xf472b6, sub: 'HISTORIC CLINIC', height: 5.6, wall: 0xd6d3d1 },
      loc_liberation_safehouse: { color: 0x10b981, sub: 'COMMUNITY CENTER', height: 5.6, wall: 0x4b5563 },
      loc_kitos_garage: { color: 0xf59e0b, sub: 'ENTERPRISE WORKSHOP', height: 6.0, wall: 0x57534e },
    };

    for (const loc of def.locations) {
      if (loc.id === 'loc_central_station_cafe') continue;
      const st = entranceStyles[loc.id] ?? { color: 0xf3b444, sub: 'ECHOES LANDMARK', height: 5.6, wall: 0x334155 };
      const entrance = this.makePortalEntrance(loc.name, st.sub, st.color, st.wall, st.height);
      entrance.position.set(loc.x, 0, loc.z);
      this.mjiOverlayGroup.add(entrance);
    }

    this.mountRegionNpcs(this.mjiOverlayGroup, def);
    this.mountTravelGates(this.mjiOverlayGroup, def);
    this.mountCollectibles(this.mjiOverlayGroup, 'mji_mkuu');
    this.mountOptionalBosses(this.mjiOverlayGroup, 'mji_mkuu');
  }

  // ==================== HORIZON PERIMETER ====================
  private addHorizonRing(
    target: THREE.Group,
    radius: number,
    count: number,
    colorHex: number,
    minH: number,
    maxH: number,
    baseY = -2,
    skipAngleTest?: (angle: number) => boolean
  ): void {
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.96 });
    const geo = new THREE.ConeGeometry(42, 1, 6);
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    let placed = 0;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      if (skipAngleTest && skipAngleTest(a)) continue;
      const h = minH + ((Math.sin(i * 2.13) * 0.5 + 0.5) * (maxH - minH));
      const r = radius + Math.cos(i * 1.7) * 14;
      this.dummy.position.set(Math.cos(a) * r, baseY + h * 0.5, Math.sin(a) * r);
      this.dummy.scale.set(1.1 + (i % 3) * 0.28, h, 0.95 + (i % 2) * 0.2);
      this.dummy.rotation.set(0, a + i * 0.4, 0);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(placed, this.dummy.matrix);
      placed++;
    }
    mesh.count = placed;
    mesh.computeBoundingSphere();
    target.add(mesh);
  }

  // ==================== 2. NAKURU ====================
  private buildNakuru(_def: RegionDef): void {
    const groundTex = this.trackTex(createGroundNoiseTexture('#6e8446', '#5e7439', '#7d9254', 18, 18, this.maxAniso, 11));
    const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.92 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(460, 460), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.outerRegionGroup.add(ground);

    // Distant Rift rim hills framing Nakuru
    this.addHorizonRing(this.outerRegionGroup, 212, 24, 0x5c6e4b, 24, 48, -1);

    // Colonial Main Road with dashed lane markings
    const roadTexNS = this.trackTex(createRoadTexture('#3c3e42', '#70634d', '#e5c168', 16, this.maxAniso));
    const roadMatNS = new THREE.MeshStandardMaterial({ map: roadTexNS, roughness: 0.86 });
    const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(14, 360), roadMatNS);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(0, 0.04, 12);

    const roadTexEW = this.trackTex(createRoadTexture('#3c3e42', '#70634d', '#e5c168', 14, this.maxAniso));
    const roadMatEW = new THREE.MeshStandardMaterial({ map: roadTexEW, roughness: 0.86 });
    const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(11, 350), roadMatEW);
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.rotation.z = Math.PI / 2;
    roadEW.position.set(-16, 0.045, 0);
    this.outerRegionGroup.add(roadNS, roadEW);

    // Lake Nakuru (alkaline lake with animated ripples & reed shore)
    const lakeTex = this.trackTex(createWaterRippleTexture('#2b7d8f', '#3d98ab', '#a5f3fc', 6, 6, this.maxAniso));
    this.animatedWaterTextures.push(lakeTex);
    const lakeMat = new THREE.MeshStandardMaterial({
      map: lakeTex,
      roughness: 0.18,
      metalness: 0.22,
      transparent: true,
      opacity: 0.92,
    });
    const lake = new THREE.Mesh(new THREE.CircleGeometry(68, 44), lakeMat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(112, 0.08, -96);
    this.outerRegionGroup.add(lake);

    // Alkaline salt rim & shore reeds
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(66.5, 71.5, 44),
      new THREE.MeshStandardMaterial({ color: 0xcbd5c0, roughness: 0.94, side: THREE.DoubleSide })
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(112, 0.06, -96);
    this.outerRegionGroup.add(rim);

    // Pink Flamingo ring (InstancedMesh for Tecno Spark performance)
    const flamingoGeo = new THREE.ConeGeometry(0.28, 1.05, 6);
    const flamingoMat = new THREE.MeshStandardMaterial({ color: 0xff7fb3, roughness: 0.48 });
    const fCount = 48;
    const flamingos = new THREE.InstancedMesh(flamingoGeo, flamingoMat, fCount);
    this.flamingoData = [];
    for (let i = 0; i < fCount; i++) {
      const a = (i / fCount) * Math.PI * 2;
      const r = 60 + (i % 4) * 2.2;
      this.flamingoData.push({ idx: i, baseAngle: a, radius: r, phase: i * 0.45 });
      this.dummy.position.set(112 + Math.cos(a) * r, 0.55, -96 + Math.sin(a) * r);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.rotation.set(0, -a, 0);
      this.dummy.updateMatrix();
      flamingos.setMatrixAt(i, this.dummy.matrix);
    }
    flamingos.computeBoundingSphere();
    this.flamingosMesh = flamingos;
    this.outerRegionGroup.add(flamingos);

    // Wanjiru House (Juma's childhood home)
    const wanjiru = this.makeColonialBuilding(16, 6.2, 12, 0xe8dcc4, 0x7c3f2c, 'WANJIRU HOUSE');
    wanjiru.position.set(-34, 0, -28);
    this.outerRegionGroup.add(wanjiru);

    // Nakuru Central Market
    const market = this.makeMarketStallCluster(0xd97706, 0x0284c7, 0xdc2626);
    market.position.set(28, 0, 22);
    this.outerRegionGroup.add(market);

    // Lake View Hotel
    const hotel = this.makeColonialBuilding(24, 9.5, 14, 0xf2e9d8, 0x3b4e5a, 'LAKE VIEW HOTEL');
    hotel.position.set(56, 0, -48);
    this.outerRegionGroup.add(hotel);

    // St. Mary's Secondary School
    const school = this.makeColonialBuilding(26, 7.0, 12, 0xd9cbb0, 0x6b2c2c, "ST. MARY'S SCHOOL");
    school.position.set(-78, 0, 18);
    this.outerRegionGroup.add(school);

    // The Old Quarry with stepped strata cliffs, waterfall & glowing hidden chamber
    const quarry = new THREE.Group();
    quarry.position.set(-124, 0, -96);
    const rockTex = this.trackTex(createBrickOrStoneTexture('#6b645c', '#575049', '#3b3632', 4, 3, 2, 2, this.maxAniso));
    const rockMat = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.94 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const hScale = 1.0 + (i % 3) * 0.4;
      const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(6.5 + (i % 2) * 2.2, 0), rockMat);
      cliff.position.set(Math.cos(a) * 25, 3.8 * hScale, Math.sin(a) * 25);
      cliff.scale.set(1.25, hScale, 1.15);
      quarry.add(cliff);
    }
    const wfTex = this.trackTex(createWaterRippleTexture('#38bdf8', '#7dd3fc', '#e0f2fe', 2, 4, this.maxAniso));
    this.animatedWaterTextures.push(wfTex);
    const waterfallMat = new THREE.MeshStandardMaterial({
      map: wfTex,
      emissive: new THREE.Color(0x0ea5e9),
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.82,
    });
    const waterfall = new THREE.Mesh(new THREE.BoxGeometry(6.0, 11.5, 0.9), waterfallMat);
    waterfall.position.set(0, 5.75, -18.5);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(11, 24), waterfallMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.12, -11);
    const altar = this.makeGlowingCrystal(0x38bdf8, 2.2);
    altar.position.set(0, 0, -14);
    this.glowingCrystals.push(altar);
    quarry.add(waterfall, pool, altar);
    this.outerRegionGroup.add(quarry);

    // Acacia groves (InstancedMesh w/ subtle foliage tint variation)
    this.addInstancedAcacias(this.outerRegionGroup, 62, 178, [
      { x: 112, z: -96, r: 75 },
      { x: -124, z: -96, r: 32 },
      { x: 0, z: 0, r: 16 },
      { x: -34, z: -28, r: 18 },
      { x: 56, z: -48, r: 22 },
      { x: -78, z: 18, r: 22 },
    ]);
  }

  // ==================== 3. THE GREAT RIFT ====================
  private buildGreatRift(_def: RegionDef): void {
    const groundTex = this.trackTex(createGroundNoiseTexture('#a2744a', '#8c5f38', '#bd8e5f', 18, 18, this.maxAniso, 22));
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(460, 460),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.outerRegionGroup.add(ground);

    // Escarpment horizon ridges
    this.addHorizonRing(this.outerRegionGroup, 214, 24, 0x7a4b2e, 34, 62, -2);

    // Dirt escarpment road with tire tracks / shoulders
    const roadTex = this.trackTex(createRoadTexture('#6b4b30', '#8c6642', null, 14, this.maxAniso));
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 370),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.94 })
    );
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = Math.PI / 2;
    road.position.set(10, 0.05, 40);
    this.outerRegionGroup.add(road);

    // Towering Terraced Escarpment Strata Cliffs
    const cliffTex = this.trackTex(createBrickOrStoneTexture('#7a4b2e', '#613821', '#422414', 6, 3, 2, 2, this.maxAniso));
    const cliffMat = new THREE.MeshStandardMaterial({ map: cliffTex, roughness: 0.94 });
    const cliffs = new THREE.InstancedMesh(new THREE.BoxGeometry(28, 38, 26), cliffMat, 26);
    for (let i = 0; i < 26; i++) {
      const side = i < 14;
      const t = side ? -170 + i * 26 : -170 + (i - 14) * 30;
      const h = 0.72 + Math.sin(i * 1.4) * 0.42;
      this.dummy.position.set(side ? -182 : t, 14 * h, side ? t : -182);
      this.dummy.scale.set(1, h, 1);
      this.dummy.rotation.set(0, i * 0.3, 0);
      this.dummy.updateMatrix();
      cliffs.setMatrixAt(i, this.dummy.matrix);
    }
    cliffs.computeBoundingSphere();
    this.outerRegionGroup.add(cliffs);

    // Volcanic boulders scattered across valley floor
    const boulderGeo = new THREE.DodecahedronGeometry(2.2, 0);
    const boulderMat = new THREE.MeshStandardMaterial({ color: 0x573b29, roughness: 0.96 });
    const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, 36);
    for (let i = 0; i < 36; i++) {
      const bx = -135 + ((i * 73) % 280);
      const bz = -135 + ((i * 97) % 270);
      if (Math.abs(bz - 40) < 14) continue;
      const s = 0.55 + (i % 5) * 0.32;
      this.dummy.position.set(bx, s * 1.1, bz);
      this.dummy.scale.set(s * 1.2, s * 0.85, s);
      this.dummy.rotation.set(i * 0.3, i * 1.1, 0);
      this.dummy.updateMatrix();
      boulders.setMatrixAt(i, this.dummy.matrix);
    }
    boulders.computeBoundingSphere();
    this.outerRegionGroup.add(boulders);

    // Rift Observation Point deck with railing & painted sign
    const obsDeck = new THREE.Group();
    obsDeck.position.set(88, 0, -32);
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 });
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 9.2, 1.2, 16), deckMat);
    deck.position.y = 0.6;
    const rail = new THREE.Mesh(
      new THREE.TorusGeometry(8.0, 0.14, 6, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 })
    );
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 2.0;
    const glyphSlab = this.makeGlowingCrystal(0xf97316, 1.45);
    glyphSlab.position.set(0, 1.2, 0);
    this.glowingCrystals.push(glyphSlab);
    obsDeck.add(deck, rail, glyphSlab, this.makeSignBoard('RIFT LOOKOUT', 'ANCIENT GLYPHS', '#3b2416', '#f97316', 0, 3.6, 7.6));
    this.outerRegionGroup.add(obsDeck);

    // Sulfur Hot Springs with mineral crust rims & steam wisps
    const springs = new THREE.Group();
    springs.position.set(-18, 0, -64);
    const spTex = this.trackTex(createWaterRippleTexture('#0d9488', '#2dd4bf', '#ccfbf1', 3, 3, this.maxAniso));
    this.animatedWaterTextures.push(spTex);
    const poolMat = new THREE.MeshStandardMaterial({
      map: spTex,
      emissive: new THREE.Color(0x0d9488),
      emissiveIntensity: 0.35,
      roughness: 0.18,
    });
    const crustMat = new THREE.MeshStandardMaterial({ color: 0xe6d49c, roughness: 0.96 });
    const steamMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.24, depthWrite: false });
    for (let i = 0; i < 4; i++) {
      const r = 6.8 + i * 1.6;
      const sx = (i - 1.5) * 14;
      const sz = (i % 2) * 8;
      const crust = new THREE.Mesh(new THREE.RingGeometry(r - 0.5, r + 1.4, 22), crustMat);
      crust.rotation.x = -Math.PI / 2;
      crust.position.set(sx, 0.05, sz);
      const p = new THREE.Mesh(new THREE.CircleGeometry(r, 22), poolMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(sx, 0.09, sz);
      springs.add(crust, p);

      const wisp = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 8), steamMat);
      wisp.position.set(sx, 1.5, sz);
      springs.add(wisp);
      this.movingEntities.push({
        group: wisp,
        homeX: sx,
        homeZ: sz,
        homeY: 1.5,
        radius: 0.8,
        speed: 0.55 + i * 0.12,
        phase: i * 1.4,
        kind: 'steam',
      });
    }
    this.outerRegionGroup.add(springs);

    // Abandoned Nyota Drill Site (composite derrick, pipes, tank, shack)
    const drillSite = new THREE.Group();
    drillSite.position.set(-120, 0, -56);
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.45 });
    const rustMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.88 });
    const derrick = new THREE.Mesh(new THREE.ConeGeometry(7.2, 26, 4, 1, true), steelMat);
    derrick.material.side = THREE.DoubleSide;
    derrick.position.y = 13;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 24, 10), rustMat);
    shaft.position.y = 12;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 1.2, 12), steelMat);
    collar.position.y = 0.6;
    const shack = new THREE.Mesh(new THREE.BoxGeometry(11, 4.4, 7.5), rustMat);
    shack.position.set(12.5, 2.2, 4);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 5.2, 12), steelMat);
    tank.position.set(-10, 2.6, 5);
    drillSite.add(derrick, shaft, collar, shack, tank, this.makeSignBoard('NYOTA DRILL SITE', 'ABANDONED 15 YRS', '#1e293b', '#f59e0b', 12.5, 5.6, 7.9));
    this.outerRegionGroup.add(drillSite);

    // Ilmuran Nomad Camps with thorn fence & hearth
    const camp = new THREE.Group();
    camp.position.set(26, 0, 86);
    const fence = new THREE.Mesh(
      new THREE.TorusGeometry(19, 0.55, 6, 28),
      new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.98 })
    );
    fence.rotation.x = Math.PI / 2;
    fence.position.y = 0.55;
    camp.add(fence);
    const hutMat = new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.95 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xbc8a5f, roughness: 0.9 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const hx = Math.cos(a) * 13.5;
      const hz = Math.sin(a) * 13.5;
      const hut = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 2.4, 10), hutMat);
      hut.position.set(hx, 1.2, hz);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(3.5, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), roofMat);
      dome.position.set(hx, 2.4, hz);
      camp.add(hut, dome);
    }
    const fire = this.makeGlowingCrystal(0xf97316, 0.65);
    fire.position.set(0, 0, 0);
    this.glowingCrystals.push(fire);
    camp.add(fire);
    this.outerRegionGroup.add(camp);

    // Cave of Whispers basalt arch entrance
    const cave = this.makePortalEntrance('CAVE OF WHISPERS', 'SEALED RECORD CHAMBER', 0x38bdf8, 0x3f2d22, 7.2);
    cave.position.set(-96, 0, 96);
    const rockArch = new THREE.Mesh(new THREE.DodecahedronGeometry(9.5, 0), cliffMat);
    rockArch.position.set(-96, 4.8, 104);
    rockArch.scale.set(1.7, 1.15, 1.15);
    this.outerRegionGroup.add(cave, rockArch);
  }

  // ==================== 4. MOUNT NYOTA ====================
  private buildMountNyota(_def: RegionDef): void {
    const seg = 44;
    const planeGeo = new THREE.PlaneGeometry(380, 380, seg, seg);
    planeGeo.rotateX(-Math.PI / 2);
    const pos = planeGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = this.getGroundHeight(x, z);
      pos.setY(i, y);
      if (y < 5.5) this.tmpColor.setHex(0x4b6e44);
      else if (y < 11.5) this.tmpColor.setHex(0x436350);
      else if (y < 17) this.tmpColor.setHex(0x708088);
      else this.tmpColor.setHex(0xe6eff6);
      colors[i * 3] = this.tmpColor.r;
      colors[i * 3 + 1] = this.tmpColor.g;
      colors[i * 3 + 2] = this.tmpColor.b;
    }
    planeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    planeGeo.computeVertexNormals();
    const terrain = new THREE.Mesh(
      planeGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })
    );
    this.outerRegionGroup.add(terrain);

    // Distant snow-capped alpine peaks around perimeter
    this.addHorizonRing(this.outerRegionGroup, 205, 22, 0xcbd5e1, 48, 86, 2);

    // Stone trail cairns guiding player from Base Camp (z=126) up toward Heart (z=-124)
    const cairnMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92 });
    const cairnGlow = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 0.9 });
    for (let z = 112; z >= -104; z -= 24) {
      const cx = Math.sin(z * 0.04) * 10;
      const cy = this.getGroundHeight(cx, z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.8, 6), cairnMat);
      post.position.set(cx, cy + 0.9, z);
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), cairnGlow);
      cap.position.set(cx, cy + 2.0, z);
      this.outerRegionGroup.add(post, cap);
    }

    // Glacial Tarn pool mid-slope
    const tarnTex = this.trackTex(createWaterRippleTexture('#1e6091', '#48cae4', '#e0f2fe', 3, 3, this.maxAniso));
    this.animatedWaterTextures.push(tarnTex);
    const tarnY = this.getGroundHeight(-48, 12);
    const tarn = new THREE.Mesh(
      new THREE.CircleGeometry(15, 24),
      new THREE.MeshStandardMaterial({ map: tarnTex, roughness: 0.14, metalness: 0.25 })
    );
    tarn.rotation.x = -Math.PI / 2;
    tarn.position.set(-48, tarnY + 0.25, 12);
    this.outerRegionGroup.add(tarn);

    // Base Camp tents & supply crates
    const baseY = this.getGroundHeight(0, 126);
    const baseCamp = new THREE.Group();
    baseCamp.position.set(0, baseY, 126);
    const tentMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.7 });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x785634, roughness: 0.9 });
    for (let i = -1; i <= 1; i++) {
      const tent = new THREE.Mesh(new THREE.ConeGeometry(2.7, 3.0, 4), tentMat);
      tent.position.set(i * 9, 1.5, i === 0 ? 4 : -2);
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.0), crateMat);
      crate.position.set(i * 9 + 2.8, 0.45, i === 0 ? 5 : -1);
      baseCamp.add(tent, crate);
    }
    this.outerRegionGroup.add(baseCamp);

    // Cloud Forest composite pine trees (InstancedMesh trunks + lower/upper crowns)
    const count = 68;
    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.28, 0.42, 4.0, 6),
      new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.95 }),
      count
    );
    const pineLow = new THREE.InstancedMesh(
      new THREE.ConeGeometry(2.9, 6.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x1b3b28, roughness: 0.92 }),
      count
    );
    const pineTop = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1.9, 5.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x264f36, roughness: 0.9 }),
      count
    );
    for (let i = 0; i < count; i++) {
      const px = -102 + ((i * 37) % 204);
      const pz = 16 + ((i * 53) % 94);
      const py = this.getGroundHeight(px, pz);
      const s = 0.78 + (i % 4) * 0.2;
      this.dummy.rotation.set(0, i, 0);
      this.dummy.scale.set(s, s, s);
      this.dummy.position.set(px, py + 2.0 * s, pz);
      this.dummy.updateMatrix();
      trunks.setMatrixAt(i, this.dummy.matrix);
      this.dummy.position.set(px, py + 5.2 * s, pz);
      this.dummy.updateMatrix();
      pineLow.setMatrixAt(i, this.dummy.matrix);
      this.dummy.position.set(px, py + 8.3 * s, pz);
      this.dummy.updateMatrix();
      pineTop.setMatrixAt(i, this.dummy.matrix);
    }
    trunks.computeBoundingSphere();
    pineLow.computeBoundingSphere();
    pineTop.computeBoundingSphere();
    this.outerRegionGroup.add(trunks, pineLow, pineTop);

    // Mzee Baraka's Hermitage stone hut
    const hermY = this.getGroundHeight(42, 6);
    const hermitage = this.makeColonialBuilding(9, 4.0, 7.5, 0x78716c, 0x44403c, 'THE HERMITAGE');
    hermitage.position.set(42, hermY, 6);
    this.outerRegionGroup.add(hermitage);

    // Nyota Mining Facility
    const facY = this.getGroundHeight(-72, -42);
    const facility = new THREE.Group();
    facility.position.set(-72, facY, -42);
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.36 });
    const hall = new THREE.Mesh(new THREE.BoxGeometry(24, 8.5, 16), metalMat);
    hall.position.y = 4.25;
    const drill = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 3.4, 20, 12),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 })
    );
    drill.position.set(14.5, 10, -4);
    drill.rotation.z = -0.35;
    const conduit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 })
    );
    conduit.position.set(-10, 6.2, 6);
    facility.add(hall, drill, conduit, this.makeSignBoard('NYOTA FACILITY', 'RESTRICTED ZONE', '#0f172a', '#38bdf8', 0, 10.2, 8.2));
    this.outerRegionGroup.add(facility);

    // The Heart of the Mountain — multi-shard pulsing blue crystal spire at the summit
    const heartY = this.getGroundHeight(0, -124);
    const heart = new THREE.Group();
    heart.position.set(0, heartY, -124);
    const mainShard = this.makeGlowingCrystal(0x38bdf8, 8.6);
    const subL = this.makeGlowingCrystal(0x60a5fa, 4.4);
    subL.position.set(-3.4, 0, 1.2);
    subL.rotation.z = 0.28;
    const subR = this.makeGlowingCrystal(0x60a5fa, 4.8);
    subR.position.set(3.4, 0, -1.2);
    subR.rotation.z = -0.26;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.28, 8, 32),
      new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 1.2 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 4.2;
    heart.add(mainShard, subL, subR, halo);
    this.glowingCrystals.push(heart);
    this.outerRegionGroup.add(heart);

    const heartLight = new THREE.PointLight(0x38bdf8, 4.2, 58);
    heartLight.position.set(0, heartY + 8, -124);
    this.outerRegionGroup.add(heartLight);
  }

  // ==================== 5. THE NYIKA ====================
  private buildNyika(_def: RegionDef): void {
    const groundTex = this.trackTex(createGroundNoiseTexture('#c29b4d', '#ad863c', '#d1b062', 20, 20, this.maxAniso, 33));
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(480, 480),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.outerRegionGroup.add(ground);

    // Distant savannah mesas
    this.addHorizonRing(this.outerRegionGroup, 224, 18, 0x8f6b41, 18, 38, -2);

    // Long red-earth savannah highway for driving
    const roadTex = this.trackTex(createRoadTexture('#6d4c32', '#9c7847', null, 18, this.maxAniso));
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 420),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.92 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.04, 0);
    this.outerRegionGroup.add(road);

    // Granite kopje rock outcrops around the plains
    const kopjeMat = new THREE.MeshStandardMaterial({ color: 0x7c6853, roughness: 0.95 });
    const kopjes = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(6.5, 0), kopjeMat, 14);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = 132 + (i % 3) * 24;
      this.dummy.position.set(Math.cos(a) * r, 2.5, Math.sin(a) * r);
      this.dummy.scale.set(1.4, 0.72 + (i % 3) * 0.3, 1.2);
      this.dummy.rotation.set(0, i, 0);
      this.dummy.updateMatrix();
      kopjes.setMatrixAt(i, this.dummy.matrix);
    }
    kopjes.computeBoundingSphere();
    this.outerRegionGroup.add(kopjes);

    // Maasai Homesteads (authentic boma ring & loaf-shaped enkaj huts)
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
      const hut = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.2, 3.6), hutMat);
      hut.position.set(Math.cos(a) * 12.5, 1.1, Math.sin(a) * 12.5);
      hut.rotation.y = -a;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.45, 3.8), new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.98 }));
      roof.position.set(Math.cos(a) * 12.5, 2.35, Math.sin(a) * 12.5);
      roof.rotation.y = -a;
      boma.add(hut, roof);
    }
    this.outerRegionGroup.add(boma);

    // Rock Art shelter painted with procedural Third Family canvas artwork
    const rockArt = new THREE.Group();
    rockArt.position.set(96, 0, -34);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.92 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(11, 6.2, 4.4), rockMat);
    slab.position.y = 3.1;
    const artTex = this.trackTex(createRockArtTexture(this.maxAniso));
    const paint = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 4.4),
      new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.85 })
    );
    paint.position.set(0, 3.2, 2.25);
    const overhang = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.9, 6.2), rockMat);
    overhang.position.set(0, 6.4, 0.9);
    rockArt.add(slab, paint, overhang);
    this.outerRegionGroup.add(rockArt);

    // Giant Buttressed Hollow Baobab Tree housing the world's largest Echo Stone
    const baobab = new THREE.Group();
    baobab.position.set(0, 0, 122);
    const barkTex = this.trackTex(createBrickOrStoneTexture('#6b5848', '#5c493b', '#3b2e24', 5, 4, 3, 2, this.maxAniso));
    const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.96, side: THREE.DoubleSide });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x5c7c32, roughness: 0.9 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 11.8, 18.5, 14, 1, true), barkMat);
    trunk.position.y = 9.25;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.6, 7.5, 6), barkMat);
      root.position.set(Math.cos(a) * 10.6, 3.2, Math.sin(a) * 10.6);
      root.rotation.z = -Math.cos(a) * 0.25;
      root.rotation.x = Math.sin(a) * 0.25;
      baobab.add(root);
    }
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(16.5, 1), leafMat);
    canopy.scale.set(1.25, 0.55, 1.15);
    canopy.position.y = 20.5;
    const giantStone = this.makeGlowingCrystal(0x60a5fa, 3.8);
    giantStone.position.set(0, 0.5, 0);
    this.glowingCrystals.push(giantStone);
    baobab.add(trunk, canopy, giantStone);
    this.outerRegionGroup.add(baobab);

    // Northern Border crossing barrier
    const border = this.makePortalEntrance('NORTHERN BORDER', 'FRONTIER CROSSING', 0xf59e0b, 0x44403c, 7.4);
    border.position.set(0, 0, -172);
    this.outerRegionGroup.add(border);

    // Composite savannah wildlife herds (body, neck, head, 4 legs)
    const herdColors = [0xd4a373, 0xa98467, 0xbc6c25];
    const legGeo = new THREE.BoxGeometry(0.2, 0.85, 0.2);
    for (let i = 0; i < 12; i++) {
      const animal = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: herdColors[i % herdColors.length], roughness: 0.85 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.85, 2.05), mat);
      body.position.y = 1.15;
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.65, 0.42), mat);
      neck.position.set(0, 1.55, 0.92);
      neck.rotation.x = 0.25;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.65), mat);
      head.position.set(0, 1.85, 1.25);
      for (const lx of [-0.36, 0.36]) {
        for (const lz of [-0.72, 0.72]) {
          const leg = new THREE.Mesh(legGeo, mat);
          leg.position.set(lx, 0.42, lz);
          animal.add(leg);
        }
      }
      animal.add(body, neck, head);
      const hx = (i % 2 === 0 ? 1 : -1) * (35 + (i % 4) * 14);
      const hz = -20 + i * 9;
      animal.position.set(hx, 0, hz);
      this.outerRegionGroup.add(animal);
      this.movingEntities.push({
        group: animal,
        homeX: hx,
        homeZ: hz,
        homeY: 0,
        radius: 10 + (i % 3) * 4,
        speed: 0.25 + (i % 3) * 0.08,
        phase: i * 1.1,
        kind: 'wildlife',
      });
    }

    // Dry grass tufts (InstancedMesh)
    const tuftGeo = new THREE.ConeGeometry(0.42, 1.25, 4);
    const tuftMat = new THREE.MeshStandardMaterial({ color: 0xb69538, roughness: 0.95 });
    const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, 110);
    for (let i = 0; i < 110; i++) {
      const gx = -180 + ((i * 61) % 360);
      const gz = -180 + ((i * 89) % 360);
      if (Math.abs(gx) < 12) continue;
      this.dummy.position.set(gx, 0.55, gz);
      this.dummy.scale.set(0.8 + (i % 3) * 0.35, 0.7 + (i % 4) * 0.22, 0.8);
      this.dummy.rotation.set(0, i * 0.9, 0);
      this.dummy.updateMatrix();
      tufts.setMatrixAt(i, this.dummy.matrix);
    }
    tufts.computeBoundingSphere();
    this.outerRegionGroup.add(tufts);

    this.addInstancedAcacias(this.outerRegionGroup, 64, 195, [
      { x: 0, z: 0, r: 16 },
      { x: 0, z: 122, r: 22 },
      { x: -72, z: -44, r: 26 },
    ]);
  }

  // ==================== 6. ZIWA KUBWA ====================
  private buildZiwaKubwa(_def: RegionDef): void {
    const lakeTex = this.trackTex(createWaterRippleTexture('#0c4f69', '#136b8c', '#67e8f9', 12, 12, this.maxAniso));
    this.animatedWaterTextures.push(lakeTex);
    const waterMat = new THREE.MeshStandardMaterial({
      map: lakeTex,
      roughness: 0.16,
      metalness: 0.28,
      transparent: true,
      opacity: 0.94,
    });
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), waterMat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.y = -0.05;
    this.outerRegionGroup.add(lake);

    // Distant coastal hills encircling the lake
    this.addHorizonRing(this.outerRegionGroup, 232, 22, 0x3b584b, 20, 44, -2);

    // Southern shore Fishing Village & Ferry Pier landmass
    const shoreTex = this.trackTex(createGroundNoiseTexture('#5c7c44', '#4d6b38', '#789458', 8, 8, this.maxAniso, 44));
    const shore = new THREE.Mesh(
      new THREE.CylinderGeometry(110, 122, 1.3, 28),
      new THREE.MeshStandardMaterial({ map: shoreTex, roughness: 0.95 })
    );
    shore.position.set(0, -0.55, 138);
    this.outerRegionGroup.add(shore);

    // Fishing Village thatched huts & fish racks
    const huts = this.makeMarketStallCluster(0x92400e, 0x0369a1, 0xd97706);
    huts.position.set(-88, 0.05, 92);
    this.outerRegionGroup.add(huts);

    // Ferry Pier wooden jetty with pilings & two-deck moored ferry
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x714c33, roughness: 0.9 });
    const pier = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.55, 44), woodMat);
    pier.position.set(-4, 0.32, 98);
    this.outerRegionGroup.add(pier);
    for (let z = 78; z <= 118; z += 10) {
      for (const px of [-7.8, -0.2]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 2.2, 7), woodMat);
        piling.position.set(px, 0.25, z);
        this.outerRegionGroup.add(piling);
      }
    }

    const ferry = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.9, 17), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }));
    hull.position.y = 0.95;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.35, 17.1), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 }));
    stripe.position.y = 1.4;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.2, 9.2), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.42 }));
    cabin.position.set(0, 2.8, -0.8);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.5, 4.0), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 }));
    bridge.position.set(0, 4.6, 1.4);
    ferry.add(hull, stripe, cabin, bridge);
    ferry.position.set(8, 0, 88);
    this.outerRegionGroup.add(ferry);
    this.movingEntities.push({
      group: ferry,
      homeX: 8,
      homeZ: 88,
      homeY: 0,
      radius: 1.8,
      speed: 0.5,
      phase: 0,
      kind: 'boat',
    });

    // Island of the Ancients (central stronghold ruins)
    const island = new THREE.Mesh(
      new THREE.CylinderGeometry(26, 33, 2.4, 24),
      new THREE.MeshStandardMaterial({ color: 0x5c6e4d, roughness: 0.95 })
    );
    island.position.set(0, -0.1, -18);
    const ruinsMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 7.8, 10), ruinsMat);
      col.position.set(Math.cos(a) * 12, 4.8, -18 + Math.sin(a) * 12);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.5, 2.5), ruinsMat);
      cap.position.set(Math.cos(a) * 12, 8.8, -18 + Math.sin(a) * 12);
      this.outerRegionGroup.add(col, cap);
    }
    const testament = this.makeGlowingCrystal(0x38bdf8, 3.0);
    testament.position.set(0, 1.1, -18);
    this.glowingCrystals.push(testament);
    this.outerRegionGroup.add(island, testament);

    // The Drowned City (glowing bioluminescent submerged colonnade)
    const drowned = new THREE.Group();
    drowned.position.set(76, 0, -76);
    const submergedBase = new THREE.Mesh(
      new THREE.CircleGeometry(28, 28),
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
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.0, 2.4), ruinsMat);
      pillar.position.set(Math.cos(a) * 16, 2.8, Math.sin(a) * 16);
      drowned.add(pillar);
    }
    this.outerRegionGroup.add(drowned);
  }

  // ==================== 7. BANDARI ====================
  private buildBandari(_def: RegionDef): void {
    const sandTex = this.trackTex(createGroundNoiseTexture('#dccaa5', '#cbb589', '#e8d8b7', 14, 18, this.maxAniso, 55));
    const land = new THREE.Mesh(
      new THREE.PlaneGeometry(250, 440),
      new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.93 })
    );
    land.rotation.x = -Math.PI / 2;
    land.position.set(-75, 0, 0);

    const surfFoam = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 440),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.55 })
    );
    surfFoam.rotation.x = -Math.PI / 2;
    surfFoam.position.set(48, 0.02, 0);

    const oceanTex = this.trackTex(createWaterRippleTexture('#085566', '#0b7285', '#67e8f9', 10, 14, this.maxAniso));
    this.animatedWaterTextures.push(oceanTex);
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 460),
      new THREE.MeshStandardMaterial({ map: oceanTex, roughness: 0.16, metalness: 0.28 })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(160, -0.1, 0);
    this.outerRegionGroup.add(land, surfFoam, ocean);

    // Coastal palm trees (InstancedMesh)
    const palmCount = 34;
    const pTrunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.24, 0.42, 8.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x6b5139, roughness: 0.94 }),
      palmCount
    );
    const pCrowns = new THREE.InstancedMesh(
      new THREE.ConeGeometry(3.4, 2.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b7a2c, roughness: 0.88 }),
      palmCount
    );
    for (let i = 0; i < palmCount; i++) {
      const px = 28 + (i % 2) * 10 - (i > 22 ? 60 : 0);
      const pz = -165 + i * 10;
      this.dummy.position.set(px, 4.1, pz);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.rotation.set(0, i * 0.7, 0.08 * (i % 2 ? 1 : -1));
      this.dummy.updateMatrix();
      pTrunks.setMatrixAt(i, this.dummy.matrix);
      this.dummy.position.set(px, 8.4, pz);
      this.dummy.updateMatrix();
      pCrowns.setMatrixAt(i, this.dummy.matrix);
    }
    pTrunks.computeBoundingSphere();
    pCrowns.computeBoundingSphere();
    this.outerRegionGroup.add(pTrunks, pCrowns);

    // Swahili Whitewashed Old Town buildings with timber balconies & mosque minaret
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.86 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x5c3820, roughness: 0.85 });
    for (let i = 0; i < 10; i++) {
      const bx = -74 + (i % 2) * 26;
      const bz = -62 + Math.floor(i / 2) * 22;
      const h = 8 + (i % 3) * 2.2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(12, h, 11), wallMat);
      b.position.set(bx, h * 0.5, bz);
      const balc = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.6, 1.4), trimMat);
      balc.position.set(bx, h * 0.55, bz + 5.8);
      this.outerRegionGroup.add(b, balc);
    }
    // Historic mosque minaret
    const minaret = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 22, 10), wallMat);
    minaret.position.set(-62, 11, -86);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.7 }));
    dome.position.set(-62, 22.4, -86);
    this.outerRegionGroup.add(minaret, dome);

    // Port of Bandari — concrete quay, shipping containers & lattice gantry crane
    const quay = new THREE.Mesh(
      new THREE.BoxGeometry(46, 1.4, 86),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 })
    );
    quay.position.set(78, 0.2, -24);
    this.outerRegionGroup.add(quay);

    const portColors = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981];
    for (let i = 0; i < 12; i++) {
      const c = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 3.0, 9.0),
        new THREE.MeshStandardMaterial({ color: portColors[i % portColors.length], roughness: 0.62 })
      );
      c.position.set(68 + (i % 3) * 5, 2.4 + Math.floor(i / 6) * 3.0, -34 + Math.floor((i % 6) / 3) * 14);
      this.outerRegionGroup.add(c);
    }
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.5, roughness: 0.45 });
    const legA = new THREE.Mesh(new THREE.BoxGeometry(1.4, 24, 1.4), craneMat);
    legA.position.set(92, 12, -22);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(1.4, 24, 1.4), craneMat);
    legB.position.set(92, 12, -12);
    const craneArm = new THREE.Mesh(new THREE.BoxGeometry(32, 1.6, 1.8), craneMat);
    craneArm.position.set(100, 23.2, -17);
    this.outerRegionGroup.add(legA, legB, craneArm);

    // Spice Market stalls
    const spice = this.makeMarketStallCluster(0xdc2626, 0xf59e0b, 0x7c3aed);
    spice.position.set(-34, 0, 24);
    this.outerRegionGroup.add(spice);

    // Floating City on stilts over coastal water
    const floatGroup = new THREE.Group();
    floatGroup.position.set(52, 0, 92);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.92 });
    const tinMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.4, roughness: 0.6 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(36, 0.5, 30), woodMat);
    deck.position.y = 1.6;
    floatGroup.add(deck);
    for (let sx = -14; sx <= 14; sx += 14) {
      for (let sz = -10; sz <= 10; sz += 10) {
        const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 2.4, 6), woodMat);
        stilt.position.set(sx, 0.5, sz);
        floatGroup.add(stilt);
      }
    }
    for (let i = 0; i < 6; i++) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.4, 5.4), tinMat);
      sh.position.set(-10 + (i % 3) * 10, 3.5, -6 + Math.floor(i / 3) * 12);
      floatGroup.add(sh);
    }
    this.outerRegionGroup.add(floatGroup);

    // Crenellated coral-stone Old Fort with 4 corner turrets & Tunnels glow
    const fort = new THREE.Group();
    fort.position.set(-96, 0, -96);
    const coralTex = this.trackTex(createBrickOrStoneTexture('#b8a388', '#9c8669', '#6e5e48', 5, 4, 4, 2, this.maxAniso));
    const fortMat = new THREE.MeshStandardMaterial({ map: coralTex, roughness: 0.95 });
    const keep = new THREE.Mesh(new THREE.BoxGeometry(28, 10, 28), fortMat);
    keep.position.y = 5;
    fort.add(keep);
    for (const tx of [-14, 14]) {
      for (const tz of [-14, 14]) {
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 12.6, 10), fortMat);
        turret.position.set(tx, 6.3, tz);
        fort.add(turret);
      }
    }
    const tunnelGlow = this.makeGlowingCrystal(0x38bdf8, 2.0);
    tunnelGlow.position.set(16.5, 0, 0);
    this.glowingCrystals.push(tunnelGlow);
    fort.add(tunnelGlow, this.makeSignBoard('THE OLD FORT', 'ESCAPES & TUNNELS', '#3d2f22', '#14b8a6', 14.5, 5.4, 0));
    this.outerRegionGroup.add(fort);
  }

  // ==================== 8. THE NORTHERN FRONTIER (FLASHBACK ONLY) ====================
  private buildNorthernFrontier(_def: RegionDef): void {
    const ashTex = this.trackTex(createGroundNoiseTexture('#3b3532', '#2d2826', '#524945', 16, 16, this.maxAniso, 66));
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(380, 380),
      new THREE.MeshStandardMaterial({ map: ashTex, roughness: 0.98 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.outerRegionGroup.add(ground);

    // Cracked basalt rim ridges closing in the flashback zone
    this.addHorizonRing(this.outerRegionGroup, 184, 24, 0x24201e, 28, 54, -2);

    // Ruined Third Family Stronghold arches
    const ruinTex = this.trackTex(createBrickOrStoneTexture('#52525b', '#3f3f46', '#18181b', 4, 3, 2, 2, this.maxAniso));
    const ruinMat = new THREE.MeshStandardMaterial({ map: ruinTex, roughness: 0.95 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const h = 4 + (i % 3) * 2.5;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(4.8, h, 1.8), ruinMat);
      wall.position.set(Math.cos(a) * 16, h * 0.5, 12 + Math.sin(a) * 16);
      wall.rotation.y = -a;
      this.outerRegionGroup.add(wall);
    }

    // Mbele Camp (dark tents & military watchtower)
    const camp = new THREE.Group();
    camp.position.set(-76, 0, -32);
    const tentMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
    for (let i = 0; i < 4; i++) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(4.2, 4.5, 4), tentMat);
      t.position.set((i % 2) * 11, 2.25, Math.floor(i / 2) * 11);
      camp.add(t);
    }
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 12.5, 3.2), new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.9 }));
    tower.position.set(-8, 6.25, 4);
    camp.add(tower);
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

    // The Testament Shrine (basalt shrine & obelisks holding the Witness Stone)
    const shrine = new THREE.Group();
    shrine.position.set(0, 0, -96);
    const basalt = new THREE.Mesh(
      new THREE.CylinderGeometry(8.5, 10.5, 1.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.85 })
    );
    basalt.position.y = 0.9;
    for (const ox of [-9.5, 9.5]) {
      const ob = new THREE.Mesh(new THREE.BoxGeometry(1.6, 11.5, 1.6), basalt.material);
      ob.position.set(ox, 5.75, 0);
      shrine.add(ob);
    }
    const witness = this.makeGlowingCrystal(0xf3b444, 4.4);
    witness.position.y = 1.8;
    this.glowingCrystals.push(witness);
    shrine.add(basalt, witness);
    this.outerRegionGroup.add(shrine);

    const shrineLight = new THREE.PointLight(0xf3b444, 3.4, 40);
    shrineLight.position.set(0, 6, -96);
    this.outerRegionGroup.add(shrineLight);
  }

  // ==================== SHARED BUILDERS ====================
  private makeSignBoard(
    title: string,
    subtitle: string,
    bgHex: string,
    borderHex: string,
    x: number,
    y: number,
    z: number
  ): THREE.Mesh {
    const tex = this.trackTex(createBoardOrSignTexture(title, subtitle, bgHex, borderHex, '#f8fafc', '#cbd5e1', 512, 160, this.maxAniso));
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.7),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
    );
    m.position.set(x, y, z);
    return m;
  }

  private makePortalEntrance(
    title: string,
    subtitle: string,
    colorHex: number,
    wallHex: number,
    height: number
  ): THREE.Group {
    const g = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.82 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: new THREE.Color(colorHex),
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    const baseL = new THREE.Mesh(new THREE.BoxGeometry(1.1, height, 1.4), wallMat);
    baseL.position.set(-2.6, height * 0.5, 0);
    const baseR = new THREE.Mesh(new THREE.BoxGeometry(1.1, height, 1.4), wallMat);
    baseR.position.set(2.6, height * 0.5, 0);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.0, 1.6), wallMat);
    lintel.position.set(0, height + 0.3, 0);
    const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.18, height, 0.2), glowMat);
    trimL.position.set(-2.0, height * 0.5, 0.72);
    const trimR = new THREE.Mesh(new THREE.BoxGeometry(0.18, height, 0.2), glowMat);
    trimR.position.set(2.0, height * 0.5, 0.72);
    const sign = this.makeSignBoard(title.toUpperCase(), subtitle, '#0f172a', `#${colorHex.toString(16).padStart(6, '0')}`, 0, height + 0.35, 0.88);
    g.add(baseL, baseR, lintel, trimL, trimR, sign);
    return g;
  }

  private makeColonialBuilding(
    w: number,
    h: number,
    d: number,
    wallHex: number,
    roofHex: number,
    signTitle?: string
  ): THREE.Group {
    const g = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.85 });
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    walls.position.y = h / 2;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.74, 3.2, 4),
      new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.8 })
    );
    roof.position.y = h + 1.5;
    roof.rotation.y = Math.PI / 4;
    const porch = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.75, 0.28, 2.6),
      new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.85 })
    );
    porch.position.set(0, 3.1, d * 0.5 + 1.2);
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 2.6, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x452b1a, roughness: 0.8 })
    );
    door.position.set(0, 1.3, d * 0.5 + 0.08);
    g.add(walls, roof, porch, door);
    // Warm sunlit windows
    const winMat = new THREE.MeshStandardMaterial({ color: 0x263849, emissive: 0xfde68a, emissiveIntensity: 0.15, roughness: 0.2 });
    const winCount = Math.max(2, Math.floor(w / 6));
    for (let i = 0; i < winCount; i++) {
      const wx = ((i / (winCount - 1)) - 0.5) * (w - 4);
      if (Math.abs(wx) < 2.2) continue;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.6, 0.14), winMat);
      win.position.set(wx, h * 0.52, d * 0.5 + 0.08);
      g.add(win);
    }
    if (signTitle) {
      g.add(this.makeSignBoard(signTitle, 'ENTERABLE INTERIOR', '#1e293b', '#f3b444', 0, 4.15, d * 0.5 + 2.55));
    }
    return g;
  }

  private makeMarketStallCluster(c1: number, c2: number, c3: number): THREE.Group {
    const g = new THREE.Group();
    const colors = [c1, c2, c3];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x714c33, roughness: 0.9 });
    for (let i = 0; i < 6; i++) {
      const sx = ((i % 3) - 1) * 7.5;
      const sz = (Math.floor(i / 3) - 0.5) * 8;
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 0.3, 4.2),
        new THREE.MeshStandardMaterial({ color: colors[i % 3], roughness: 0.7 })
      );
      canopy.position.set(sx, 2.85, sz);
      const table = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.9, 2.2), poleMat);
      table.position.set(sx, 0.45, sz);
      for (const px of [-2.2, 2.2]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6), poleMat);
        post.position.set(sx + px, 1.4, sz - 1.6);
        g.add(post);
      }
      g.add(canopy, table);
    }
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
    const shard = new THREE.Mesh(this.collectibleGeo, mat);
    shard.scale.set(0.75 * scale, 2.0 * scale, 0.75 * scale);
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
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }),
      count
    );
    let placed = 0;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    let tries = 0;
    const greens = [0x3f6212, 0x4d7c0f, 0x365314, 0x5a7322];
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
      this.tmpColor.setHex(greens[placed % greens.length]);
      canopies.setColorAt(placed, this.tmpColor);
      placed++;
    }
    trunks.count = placed;
    canopies.count = placed;
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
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
    const modeLabel: Record<RegionTravelGateDef['mode'], string> = {
      road: 'ROAD ROUTE',
      ferry: 'FERRY PIER',
      air: 'AIRSTRIP ROUTE',
      echo_flashback: 'ECHO FLASHBACK',
    };
    for (const gate of def.travelGates) {
      const gy = this.getGroundHeight(gate.x, gate.z);
      const g = this.makePortalEntrance(gate.label, modeLabel[gate.mode], modeColor[gate.mode], 0x1f2937, 5.2);
      g.position.set(gate.x, gy, gate.z);
      target.add(g);
    }
  }

  private mountCollectibles(target: THREE.Group, regionId: RegionId): void {
    const items = ECHOES_COLLECTIBLES.filter((c) => c.regionId === regionId);
    for (const item of items) {
      const gy = this.getGroundHeight(item.x, item.z);
      const scale = item.id === 'es_witness_stone' ? 1.9 : item.kind === 'echo_stone' ? 0.95 : 0.78;
      const mat = item.id === 'es_witness_stone' ? this.witnessMat : this.collectibleMats[item.kind];
      const c = new THREE.Group();
      const shard = new THREE.Mesh(this.collectibleGeo, mat);
      shard.scale.set(0.75 * scale, 1.95 * scale, 0.75 * scale);
      shard.position.y = scale * 1.1;
      c.add(shard);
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
      this.collectibleGeo,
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

    // Scroll water ripple textures gently
    for (let i = 0; i < this.animatedWaterTextures.length; i++) {
      const tex = this.animatedWaterTextures[i];
      tex.offset.x = (tex.offset.x + dt * 0.032) % 1;
      tex.offset.y = (tex.offset.y + dt * 0.018) % 1;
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
        this.dummy.scale.set(1, 1, 1);
        this.dummy.rotation.set(0, -a, 0);
        this.dummy.updateMatrix();
        this.flamingosMesh.setMatrixAt(f.idx, this.dummy.matrix);
      }
      this.flamingosMesh.instanceMatrix.needsUpdate = true;
    }

    // Animate savannah wildlife herds, moored boats & hot spring steam
    for (const ent of this.movingEntities) {
      if (ent.kind === 'wildlife') {
        const angle = elapsed * ent.speed + ent.phase;
        ent.group.position.x = ent.homeX + Math.cos(angle) * ent.radius;
        ent.group.position.z = ent.homeZ + Math.sin(angle) * ent.radius;
        ent.group.rotation.y = -angle;
      } else if (ent.kind === 'boat') {
        ent.group.position.y = Math.sin(elapsed * 1.2) * 0.14;
      } else if (ent.kind === 'steam') {
        const cyc = (elapsed * ent.speed + ent.phase) % 1;
        ent.group.position.y = ent.homeY + cyc * 6.5;
        const sc = 0.7 + cyc * 1.4;
        ent.group.scale.set(sc, sc, sc);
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

    let nearestCollectible: RegionInteractables['collectible'] = null;
    for (const item of ECHOES_COLLECTIBLES) {
      if (item.regionId !== this.activeRegionId) continue;
      if (isCollectibleCollected(echoesState, item)) continue;
      const d = Math.hypot(playerPos.x - item.x, playerPos.z - item.z);
      if (d < 6.5 && (!nearestCollectible || d < nearestCollectible.distance)) {
        nearestCollectible = { item, distance: d };
      }
    }

    let nearestNpc: RegionInteractables['npc'] = null;
    for (const npc of def.npcs) {
      const d = Math.hypot(playerPos.x - npc.x, playerPos.z - npc.z);
      if (d < 6.5 && (!nearestNpc || d < nearestNpc.distance)) {
        nearestNpc = { npc, distance: d };
      }
    }

    let nearestGate: RegionInteractables['travelGate'] = null;
    for (const gate of def.travelGates) {
      const d = Math.hypot(playerPos.x - gate.x, playerPos.z - gate.z);
      if (d < 8.5 && (!nearestGate || d < nearestGate.distance)) {
        nearestGate = { gate, targetName: getRegionById(gate.targetRegionId).name, distance: d };
      }
    }

    const camp = def.campSpot ? Math.hypot(playerPos.x - def.campSpot.x, playerPos.z - def.campSpot.z) < 7.5 : false;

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
