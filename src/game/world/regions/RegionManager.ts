import * as THREE from 'three';
import type { EchoesState, MiniMapEntity, RegionId, RegionalWeatherId } from '../../types';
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
import { CollisionSystem } from '../../physics/CollisionSystem';
import {
  createBoardOrSignTexture,
  createBrickOrStoneTexture,
  createGroundNoiseTexture,
  createRoadTexture,
  createRockArtTexture,
  createWaterRippleTexture,
} from './RegionalTextures';
import {
  makeAmbientVillagerMesh,
  makeCompositeNpcRig,
  makeCompositeWildlife,
  makeContainerShip,
  makeDhowBoat,
  makeGuardianBeast,
  makeHelipadOrAirstripMarker,
  makeIndustrialWarehouse,
  makeLakeMonsterSerpent,
  makeStreetLamp,
  makeSwahiliTownhouse,
  makeThatchedHut,
  makeWatchtower,
  type WildlifeSpecies,
} from './RegionalWorldBuilders';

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
  kind: 'wildlife' | 'boss' | 'boat' | 'steam' | 'ferry_patrol';
  species?: WildlifeSpecies;
  fleeOffsetX?: number;
  fleeOffsetZ?: number;
  patrolEndX?: number;
  patrolEndZ?: number;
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

export interface EchoListenObjectDef {
  id: string;
  regionId: RegionId;
  label: string;
  memoryText: string;
  x: number;
  z: number;
  energyCost: number;
}

const ECHO_LISTENING_OBJECTS: readonly EchoListenObjectDef[] = [
  {
    id: 'el_nakuru_sundial',
    regionId: 'nakuru',
    label: 'Wanjiru Garden Sundial',
    memoryText: 'David counting dusk shadows with young Juma before warning him to listen beneath the noise.',
    x: -22,
    z: -16,
    energyCost: 30,
  },
  {
    id: 'el_nakuru_lake_bell',
    regionId: 'nakuru',
    label: 'Lake Shore Brass Bell',
    memoryText: 'Elders ringing once at dawn for every family name carried across the flamingo waters.',
    x: 88,
    z: -74,
    energyCost: 30,
  },
  {
    id: 'el_rift_obelisk',
    regionId: 'great_rift',
    label: 'Carved Escarpment Obelisk',
    memoryText: 'A humming cadence translated by Ilmuran songkeepers: three pillars raised, one erased in silence.',
    x: -88,
    z: -8,
    energyCost: 30,
  },
  {
    id: 'el_rift_cairn',
    regionId: 'great_rift',
    label: 'Geothermal Prayer Cairn',
    memoryText: 'Warm steam carrying low voices reciting the names of Keepers who walked the valley floor.',
    x: -26,
    z: -86,
    energyCost: 30,
  },
  {
    id: 'el_nyota_chime',
    regionId: 'mount_nyota',
    label: 'Hermitage Bronze Chime',
    memoryText: 'Mzee Baraka’s voice drifting through frost: “A Keeper listens when the stone remembers what men forget.”',
    x: 36,
    z: 16,
    energyCost: 30,
  },
  {
    id: 'el_nyota_marker',
    regionId: 'mount_nyota',
    label: 'Base Camp Expedition Marker',
    memoryText: 'Footsteps and whispered maps shared by porters guiding David upward five winters ago.',
    x: 12,
    z: 128,
    energyCost: 30,
  },
  {
    id: 'el_nyika_root',
    regionId: 'nyika',
    label: 'Hollow Baobab Root',
    memoryText: 'The deep resonance of the first Sundering vibrating quietly beneath the savannah soil.',
    x: -64,
    z: -76,
    energyCost: 30,
  },
  {
    id: 'el_ziwa_anchor',
    regionId: 'ziwa_kubwa',
    label: 'Old Ferry Anchor Stone',
    memoryText: 'Oars splashing at midnight as Keeper refugees slipped past the fog toward the island ruins.',
    x: -34,
    z: 88,
    energyCost: 30,
  },
  {
    id: 'el_bandari_cannon',
    regionId: 'bandari',
    label: 'Fort Iron Cannon',
    memoryText: 'Clinking lantern glass beneath the stone vaults—the Third Family escaping along the tidal tunnel.',
    x: 92,
    z: 68,
    energyCost: 30,
  },
  {
    id: 'el_nf_banner',
    regionId: 'northern_frontier',
    label: 'Fallen Keeper Banner',
    memoryText: 'Ash swirling around a torn standard as young David turns back to lead the children south.',
    x: -16,
    z: 10,
    energyCost: 30,
  },
];

export interface RegionInteractables {
  collectible: { item: RegionalCollectibleDef; distance: number } | null;
  npc: { npc: RegionNpcDef; distance: number } | null;
  travelGate: { gate: RegionTravelGateDef; targetName: string; distance: number } | null;
  interior: { location: RegionLocationDef; distance: number } | null;
  camp: boolean;
  boss: { id: string; name: string; hp: number; maxHp: number; distance: number } | null;
  wildlife: { key: string; species: WildlifeSpecies; label: string; distance: number } | null;
  listenObject: { def: EchoListenObjectDef; distance: number } | null;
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
  public readonly collisions = new CollisionSystem();
  private colliderSeq = 0;

  public activeRegionId: RegionId = 'mji_mkuu';
  public activeWeather: RegionalWeatherId = 'clear';
  public martialLawBuilt = false;

  private collectibleMeshes = new Map<string, THREE.Object3D>();
  private echoListenMeshes = new Map<string, THREE.Object3D>();
  private listenedRelicIds = new Set<string>();
  private echoPulseRing: THREE.Mesh;
  private echoPulseTimer = 0;
  private echoRevealTimer = 0;
  private echoRevealOrigin = new THREE.Vector3();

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

  private addSolidBox(cx: number, cz: number, w: number, d: number, h = 8): void {
    this.collisions.addBox(`reg_obj_${this.colliderSeq++}`, cx, cz, w, d, h, 'prop');
  }

  private clearOuterRegion(): void {
    this.disposeObjectTree(this.outerRegionGroup);
    while (this.outerRegionGroup.children.length > 0) {
      this.outerRegionGroup.remove(this.outerRegionGroup.children[0]);
    }
    this.collisions.clear();
    this.colliderSeq = 0;
    this.weatherParticles = null;
    this.flamingosMesh = null;
    this.flamingoData = [];
    this.movingEntities = [];
    this.animatedWaterTextures = [];
    this.glowingCrystals = [];
    this.bosses.clear();
    this.echoListenMeshes.clear();
    this.echoRevealTimer = 0;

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
    this.mountEchoListenObjects(this.outerRegionGroup, regionId);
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

  // ==================== 2. NAKURU (Act 2 Hub) ====================
  private buildNakuru(_def: RegionDef): void {
    const groundTex = this.trackTex(createGroundNoiseTexture('#6e8446', '#5e7439', '#7d9254', 20, 20, this.maxAniso, 11));
    const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.92 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(460, 460), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.outerRegionGroup.add(ground);

    // Distant Rift rim hills framing Nakuru
    this.addHorizonRing(this.outerRegionGroup, 212, 26, 0x566945, 28, 54, -1);

    // Colonial Main Road & Cross-Avenue + Quarry Track
    const roadTexNS = this.trackTex(createRoadTexture('#3c3e42', '#70634d', '#e5c168', 16, this.maxAniso));
    const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(14, 370), new THREE.MeshStandardMaterial({ map: roadTexNS, roughness: 0.86 }));
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(0, 0.04, 12);

    const roadTexEW = this.trackTex(createRoadTexture('#3c3e42', '#70634d', '#e5c168', 14, this.maxAniso));
    const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(11, 356), new THREE.MeshStandardMaterial({ map: roadTexEW, roughness: 0.86 }));
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.rotation.z = Math.PI / 2;
    roadEW.position.set(-16, 0.045, 0);

    const quarryTrack = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 115),
      new THREE.MeshStandardMaterial({ map: this.trackTex(createRoadTexture('#6d5842', '#8a7256', null, 8, this.maxAniso)), roughness: 0.95 })
    );
    quarryTrack.rotation.x = -Math.PI / 2;
    quarryTrack.rotation.z = 0.65;
    quarryTrack.position.set(-80, 0.035, -52);
    this.outerRegionGroup.add(roadNS, roadEW, quarryTrack);

    // Colonial streetlamps lining Kenyatta-style Nakuru main street
    for (let z = -32; z <= 96; z += 32) {
      for (const sx of [-9.5, 9.5]) {
        const lamp = makeStreetLamp();
        lamp.position.set(sx, 0, z);
        lamp.rotation.y = sx < 0 ? 0 : Math.PI;
        this.outerRegionGroup.add(lamp);
      }
    }

    // Downtown Nakuru colonial shopfront rows
    const downtownPlots = [
      { x: -19, z: 36, w: 12, h: 6.2, d: 10, wall: 0xe6d9bf, roof: 0x6b3a2e },
      { x: -19, z: 54, w: 12, h: 5.4, d: 10, wall: 0xd9cbb0, roof: 0x3b4e5a },
      { x: 19, z: 54, w: 13, h: 6.8, d: 10, wall: 0xede4d0, roof: 0x7c3f2c },
      { x: 19, z: 72, w: 12, h: 5.6, d: 10, wall: 0xd8c7ab, roof: 0x4b5563 },
      { x: -19, z: 72, w: 12, h: 5.2, d: 9.5, wall: 0xe2d4ba, roof: 0x6b2c2c },
      { x: 52, z: 18, w: 14, h: 6.0, d: 10, wall: 0xeee5d3, roof: 0x703b2c },
    ];
    for (const p of downtownPlots) {
      const b = this.makeColonialBuilding(p.w, p.h, p.d, p.wall, p.roof);
      b.position.set(p.x, 0, p.z);
      b.rotation.y = p.x < 0 ? Math.PI / 2 : -Math.PI / 2;
      this.outerRegionGroup.add(b);
      this.addSolidBox(p.x, p.z, p.d, p.w, p.h);
    }

    // Lake Nakuru (alkaline lake with animated ripples, reed rim & birdwatch jetty)
    const lakeTex = this.trackTex(createWaterRippleTexture('#2b7d8f', '#3d98ab', '#a5f3fc', 6, 6, this.maxAniso));
    this.animatedWaterTextures.push(lakeTex);
    const lake = new THREE.Mesh(
      new THREE.CircleGeometry(68, 44),
      new THREE.MeshStandardMaterial({ map: lakeTex, roughness: 0.18, metalness: 0.22, transparent: true, opacity: 0.92 })
    );
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(112, 0.08, -96);
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(66.5, 72.5, 44),
      new THREE.MeshStandardMaterial({ color: 0xcbd5c0, roughness: 0.94, side: THREE.DoubleSide })
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(112, 0.06, -96);
    this.outerRegionGroup.add(lake, rim);

    // Birdwatch wooden jetty overlooking the flamingo shore
    const jettyMat = new THREE.MeshStandardMaterial({ color: 0x6f4b30, roughness: 0.9 });
    const jetty = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 22), jettyMat);
    jetty.position.set(82, 0.35, -72);
    jetty.rotation.y = -0.65;
    this.outerRegionGroup.add(jetty);

    // Pink Flamingo ring (InstancedMesh for Tecno Spark performance)
    const flamingoGeo = new THREE.ConeGeometry(0.28, 1.05, 6);
    const flamingoMat = new THREE.MeshStandardMaterial({ color: 0xff7fb3, roughness: 0.48 });
    const fCount = 56;
    const flamingos = new THREE.InstancedMesh(flamingoGeo, flamingoMat, fCount);
    this.flamingoData = [];
    for (let i = 0; i < fCount; i++) {
      const a = (i / fCount) * Math.PI * 2;
      const r = 59 + (i % 5) * 2.1;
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

    // Wanjiru House (Juma's childhood home) with garden hedge/fence & neighbouring bungalow
    const wanjiru = this.makeColonialBuilding(16, 6.2, 12, 0xe8dcc4, 0x7c3f2c, 'WANJIRU HOUSE');
    wanjiru.position.set(-34, 0, -28);
    this.outerRegionGroup.add(wanjiru);
    this.addSolidBox(-34, -29.5, 16, 10, 6.2);
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x3b6028, roughness: 0.94 });
    const hedgeL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.25, 18), hedgeMat);
    hedgeL.position.set(-45, 0.62, -26);
    const hedgeR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.25, 18), hedgeMat);
    hedgeR.position.set(-23, 0.62, -26);
    this.outerRegionGroup.add(hedgeL, hedgeR);
    const neighbour = this.makeColonialBuilding(12, 4.8, 9.5, 0xdcccb4, 0x5c4230);
    neighbour.position.set(-60, 0, -28);
    this.outerRegionGroup.add(neighbour);
    this.addSolidBox(-60, -28, 12, 9.5, 5);

    // Nakuru Central Market plaza + stalls
    const plaza = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 28),
      new THREE.MeshStandardMaterial({ color: 0xb8a993, roughness: 0.94 })
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(28, 0.03, 22);
    const market = this.makeMarketStallCluster(0xd97706, 0x0284c7, 0xdc2626);
    market.position.set(28, 0, 22);
    this.outerRegionGroup.add(plaza, market, this.makeSignBoard('NAKURU MARKET', 'CENTRAL PLAZA', '#3b2416', '#f59e0b', 28, 4.6, 8.5));

    // Lake View Hotel + garden wing
    const hotel = this.makeColonialBuilding(24, 9.5, 14, 0xf2e9d8, 0x3b4e5a, 'LAKE VIEW HOTEL');
    hotel.position.set(56, 0, -48);
    const wing = this.makeColonialBuilding(14, 6.2, 10, 0xede2cd, 0x3b4e5a);
    wing.position.set(36, 0, -52);
    this.outerRegionGroup.add(hotel, wing);
    this.addSolidBox(56, -49.5, 24, 12, 9.5);
    this.addSolidBox(36, -52, 14, 10, 6.2);

    // St. Mary's Secondary School campus (main hall + side classroom wing + courtyard)
    const school = this.makeColonialBuilding(26, 7.0, 12, 0xd9cbb0, 0x6b2c2c, "ST. MARY'S SCHOOL");
    school.position.set(-78, 0, 18);
    const schoolWing = this.makeColonialBuilding(16, 5.4, 9.5, 0xd4c3a4, 0x6b2c2c);
    schoolWing.position.set(-98, 0, 26);
    schoolWing.rotation.y = Math.PI / 2;
    const court = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 16),
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9 })
    );
    court.rotation.x = -Math.PI / 2;
    court.position.set(-78, 0.03, 35);
    this.outerRegionGroup.add(school, schoolWing, court);
    this.addSolidBox(-78, 16.5, 26, 10, 7.0);
    this.addSolidBox(-98, 26, 9.5, 16, 5.4);

    // Expanded Old Quarry: stepped strata cliffs, mining rail/cart, waterfall & glowing altar
    const quarry = new THREE.Group();
    quarry.position.set(-124, 0, -96);
    const rockTex = this.trackTex(createBrickOrStoneTexture('#6b645c', '#575049', '#3b3632', 4, 3, 2, 2, this.maxAniso));
    const rockMat = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.94 });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      // Leave southern entry gap wide open
      if (Math.sin(a) > 0.72 && Math.abs(Math.cos(a)) < 0.45) continue;
      const hScale = 1.0 + (i % 3) * 0.42;
      const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(6.8 + (i % 2) * 2.4, 0), rockMat);
      cliff.position.set(Math.cos(a) * 27, 4.0 * hScale, Math.sin(a) * 27);
      cliff.scale.set(1.3, hScale, 1.15);
      quarry.add(cliff);
    }
    // Abandoned quarry ore rail & cart
    const railMat = new THREE.MeshStandardMaterial({ color: 0x52525b, metalness: 0.65, roughness: 0.55 });
    for (const rx of [-0.65, 0.65]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 22), railMat);
      rail.position.set(rx + 8, 0.1, 6);
      quarry.add(rail);
    }
    const cart = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 2.6), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.88 }));
    cart.position.set(8, 0.75, 4);
    const shed = makeIndustrialWarehouse(8.5, 4.2, 6.2, 0x6b645c, 0x44403c);
    shed.position.set(-12, 0, 10);
    quarry.add(cart, shed);

    const wfTex = this.trackTex(createWaterRippleTexture('#38bdf8', '#7dd3fc', '#e0f2fe', 2, 4, this.maxAniso));
    this.animatedWaterTextures.push(wfTex);
    const waterfallMat = new THREE.MeshStandardMaterial({
      map: wfTex,
      emissive: new THREE.Color(0x0ea5e9),
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.82,
    });
    const waterfall = new THREE.Mesh(new THREE.BoxGeometry(7.0, 12.5, 0.9), waterfallMat);
    waterfall.position.set(0, 6.25, -20.5);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(12, 24), waterfallMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.12, -12);
    const altar = this.makeGlowingCrystal(0x38bdf8, 2.4);
    altar.position.set(0, 0, -15);
    this.glowingCrystals.push(altar);
    quarry.add(waterfall, pool, altar, this.makeSignBoard('THE OLD QUARRY', 'SINGING STONES CHAMBER', '#1e293b', '#38bdf8', 0, 4.2, 22));
    this.outerRegionGroup.add(quarry);

    // Ambient townsfolk at market, school & lakeside
    this.outerRegionGroup.add(
      makeAmbientVillagerMesh(18, [
        { x: 24, y: 0, z: 16, color: 0xea580c },
        { x: 32, y: 0, z: 20, color: 0x0284c7 },
        { x: 20, y: 0, z: 26, color: 0x16a34a },
        { x: 36, y: 0, z: 28, color: 0xdc2626 },
        { x: 28, y: 0, z: 30, color: 0xf59e0b },
        { x: -12, y: 0, z: 42, color: 0x7c3aed },
        { x: 12, y: 0, z: 46, color: 0x0ea5e9 },
        { x: -72, y: 0, z: 34, color: 0x64748b },
        { x: -82, y: 0, z: 36, color: 0x64748b },
        { x: -76, y: 0, z: 38, color: 0xf8fafc },
        { x: 64, y: 0, z: -36, color: 0x14b8a6 },
        { x: 50, y: 0, z: -34, color: 0xf43f5e },
        { x: 76, y: 0, z: -64, color: 0xf59e0b },
        { x: 11, y: 0, z: 68, color: 0x0284c7 },
        { x: -11, y: 0, z: 76, color: 0x84cc16 },
        { x: 14, y: 0, z: 18, color: 0xf97316 },
        { x: 46, y: 0, z: 12, color: 0x3b82f6 },
        { x: -46, y: 0, z: -20, color: 0xa855f7 },
      ])
    );

    // Acacia groves (InstancedMesh w/ subtle foliage tint variation)
    this.addInstancedAcacias(this.outerRegionGroup, 76, 182, [
      { x: 112, z: -96, r: 76 },
      { x: -124, z: -96, r: 35 },
      { x: 0, z: 0, r: 22 },
      { x: 0, z: 54, r: 30 },
      { x: -34, z: -28, r: 22 },
      { x: 56, z: -48, r: 26 },
      { x: -78, z: 18, r: 28 },
    ]);
  }

  // ==================== 3. THE GREAT RIFT (Act 2) ====================
  private buildGreatRift(_def: RegionDef): void {
    const groundTex = this.trackTex(createGroundNoiseTexture('#a2744a', '#8c5f38', '#bd8e5f', 20, 20, this.maxAniso, 22));
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(460, 460),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.outerRegionGroup.add(ground);

    // Dramatic Escarpment horizon ridges
    this.addHorizonRing(this.outerRegionGroup, 214, 26, 0x7a4b2e, 38, 68, -2);

    // Dirt escarpment highway + spur track to Drill Site & Cave of Whispers
    const roadTex = this.trackTex(createRoadTexture('#6b4b30', '#8c6642', null, 14, this.maxAniso));
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 370),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.94 })
    );
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = Math.PI / 2;
    road.position.set(10, 0.05, 40);
    const northSpur = new THREE.Mesh(
      new THREE.PlaneGeometry(9.5, 210),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.94 })
    );
    northSpur.rotation.x = -Math.PI / 2;
    northSpur.position.set(-10, 0.045, -62);
    this.outerRegionGroup.add(road, northSpur);

    // Terraced green farming steps along eastern escarpment slope
    const farmMat = new THREE.MeshStandardMaterial({ color: 0x5c7f34, roughness: 0.92 });
    const wallStoneMat = new THREE.MeshStandardMaterial({ color: 0x7c5b3e, roughness: 0.95 });
    for (let t = 0; t < 4; t++) {
      const ty = 0.25 + t * 0.45;
      const plot = new THREE.Mesh(new THREE.BoxGeometry(28 - t * 3, 0.5, 58 - t * 6), farmMat);
      plot.position.set(138 + t * 4, ty, -86);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 58 - t * 6), wallStoneMat);
      curb.position.set(124 + t * 4, ty, -86);
      this.outerRegionGroup.add(plot, curb);
    }

    // Towering Terraced Escarpment Strata Cliffs
    const cliffTex = this.trackTex(createBrickOrStoneTexture('#7a4b2e', '#613821', '#422414', 6, 3, 2, 2, this.maxAniso));
    const cliffMat = new THREE.MeshStandardMaterial({ map: cliffTex, roughness: 0.94 });
    const cliffs = new THREE.InstancedMesh(new THREE.BoxGeometry(28, 42, 26), cliffMat, 28);
    for (let i = 0; i < 28; i++) {
      const side = i < 14;
      const t = side ? -170 + i * 26 : -170 + (i - 14) * 30;
      const h = 0.72 + Math.sin(i * 1.4) * 0.42;
      this.dummy.position.set(side ? -182 : t, 15 * h, side ? t : -182);
      this.dummy.scale.set(1, h, 1);
      this.dummy.rotation.set(0, i * 0.3, 0);
      this.dummy.updateMatrix();
      cliffs.setMatrixAt(i, this.dummy.matrix);
    }
    cliffs.computeBoundingSphere();
    this.outerRegionGroup.add(cliffs);

    // Volcanic boulders scattered across valley floor
    const boulderMat = new THREE.MeshStandardMaterial({ color: 0x573b29, roughness: 0.96 });
    const boulders = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(2.2, 0), boulderMat, 46);
    for (let i = 0; i < 46; i++) {
      const bx = -135 + ((i * 73) % 280);
      const bz = -135 + ((i * 97) % 270);
      if (Math.abs(bz - 40) < 14 || Math.abs(bx + 10) < 12) continue;
      const s = 0.55 + (i % 5) * 0.32;
      this.dummy.position.set(bx, s * 1.1, bz);
      this.dummy.scale.set(s * 1.25, s * 0.85, s);
      this.dummy.rotation.set(i * 0.3, i * 1.1, 0);
      this.dummy.updateMatrix();
      boulders.setMatrixAt(i, this.dummy.matrix);
    }
    boulders.computeBoundingSphere();
    this.outerRegionGroup.add(boulders);

    // Expanded Rift Observation Point (deck, shelter roof, railing, tourist kiosk, glyph rocks)
    const obsDeck = new THREE.Group();
    obsDeck.position.set(88, 0, -32);
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 10.6, 1.2, 16), new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 }));
    deck.position.y = 0.6;
    const rail = new THREE.Mesh(
      new THREE.TorusGeometry(9.3, 0.14, 6, 26),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 })
    );
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 2.05;
    const kiosk = makeThatchedHut(2.8, 0x8c5a36, 0xc2a167);
    kiosk.position.set(14, 0, 10);
    const glyphSlab = this.makeGlowingCrystal(0xf97316, 1.55);
    glyphSlab.position.set(0, 1.2, 0);
    this.glowingCrystals.push(glyphSlab);
    // Viewing shelter posts + telescope stand
    const postMat = new THREE.MeshStandardMaterial({ color: 0x4b3322, roughness: 0.85 });
    const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.32, 3.8), postMat);
    shelterRoof.position.set(0, 4.1, -4.8);
    for (const px of [-2.8, 2.8]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.2, 6), postMat);
      p.position.set(px, 2.6, -4.8);
      obsDeck.add(p);
    }
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.6, 6), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }));
    scope.position.set(5.4, 2.0, -3.5);
    obsDeck.add(deck, rail, glyphSlab, shelterRoof, scope, kiosk, this.makeSignBoard('RIFT LOOKOUT', 'ANCIENT GLYPHS', '#3b2416', '#f97316', 0, 4.8, 7.8));
    this.outerRegionGroup.add(obsDeck);

    // Sulfur Hot Springs with mineral crust rims, boardwalk & steam plumes
    const springs = new THREE.Group();
    springs.position.set(-18, 0, -64);
    const spTex = this.trackTex(createWaterRippleTexture('#0d9488', '#2dd4bf', '#ccfbf1', 3, 3, this.maxAniso));
    this.animatedWaterTextures.push(spTex);
    const poolMat = new THREE.MeshStandardMaterial({ map: spTex, emissive: new THREE.Color(0x0d9488), emissiveIntensity: 0.38, roughness: 0.18 });
    const crustMat = new THREE.MeshStandardMaterial({ color: 0xe6d49c, roughness: 0.96 });
    const steamMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.24, depthWrite: false });
    const plank = new THREE.Mesh(new THREE.BoxGeometry(46, 0.28, 2.6), new THREE.MeshStandardMaterial({ color: 0x6f4b30, roughness: 0.9 }));
    plank.position.set(0, 0.22, 12);
    springs.add(plank);
    for (let i = 0; i < 4; i++) {
      const r = 7.0 + i * 1.6;
      const sx = (i - 1.5) * 14.5;
      const sz = (i % 2) * 8;
      const crust = new THREE.Mesh(new THREE.RingGeometry(r - 0.5, r + 1.5, 22), crustMat);
      crust.rotation.x = -Math.PI / 2;
      crust.position.set(sx, 0.05, sz);
      const p = new THREE.Mesh(new THREE.CircleGeometry(r, 22), poolMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(sx, 0.09, sz);
      springs.add(crust, p);
      const wisp = new THREE.Mesh(new THREE.SphereGeometry(2.4, 8, 8), steamMat);
      wisp.position.set(sx, 1.5, sz);
      springs.add(wisp);
      this.movingEntities.push({ group: wisp, homeX: sx, homeZ: sz, homeY: 1.5, radius: 0.8, speed: 0.5 + i * 0.12, phase: i * 1.4, kind: 'steam' });
    }
    this.outerRegionGroup.add(springs);

    // Expanded Abandoned Nyota Drill Site (derrick, warehouse, gantry, silos, pipe racks, warning beacon)
    const drillSite = new THREE.Group();
    drillSite.position.set(-120, 0, -56);
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.45 });
    const rustMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.88 });
    const derrick = new THREE.Mesh(new THREE.ConeGeometry(7.8, 28, 4, 1, true), steelMat);
    derrick.material.side = THREE.DoubleSide;
    derrick.position.y = 14;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, 25, 10), rustMat);
    shaft.position.y = 12.5;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.2, 1.3, 12), steelMat);
    collar.position.y = 0.65;
    const labShed = makeIndustrialWarehouse(12.5, 5.2, 8.2, 0x6f432b, 0x3b2f28);
    labShed.position.set(14, 0, 4);
    const genShed = makeIndustrialWarehouse(7.5, 3.8, 5.5, 0x52525b, 0x27272a);
    genShed.position.set(-14, 0, -6);
    const tankA = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 5.8, 12), steelMat);
    tankA.position.set(-10, 2.9, 6);
    const tankB = tankA.clone();
    tankB.position.set(-16, 2.9, 6);
    const wt = makeWatchtower(10.5, 0x44403c);
    wt.position.set(12, 0, -12);
    drillSite.add(derrick, shaft, collar, labShed, genShed, tankA, tankB, wt, this.makeSignBoard('NYOTA DRILL SITE', 'ABANDONED 15 YRS', '#1e293b', '#f59e0b', 14, 6.2, 8.6));
    this.outerRegionGroup.add(drillSite);
    this.addSolidBox(-106, -52, 12.5, 8.2, 5.2);

    // Dual Ilmuran Nomad Camps with thorn fence, livestock & hearth
    const buildIlmuranBoma = (bx: number, bz: number, hutCount: number) => {
      const camp = new THREE.Group();
      camp.position.set(bx, 0, bz);
      const fence = new THREE.Mesh(new THREE.TorusGeometry(19, 0.55, 6, 28), new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.98 }));
      fence.rotation.x = Math.PI / 2;
      fence.position.y = 0.55;
      camp.add(fence);
      for (let i = 0; i < hutCount; i++) {
        const a = (i / hutCount) * Math.PI * 2;
        const hut = makeThatchedHut(2.9, 0x9c6644, 0xbc8a5f);
        hut.position.set(Math.cos(a) * 13.5, 0, Math.sin(a) * 13.5);
        camp.add(hut);
      }
      const fire = this.makeGlowingCrystal(0xf97316, 0.65);
      fire.position.set(0, 0, 0);
      this.glowingCrystals.push(fire);
      camp.add(fire);
      this.outerRegionGroup.add(camp);
    };
    buildIlmuranBoma(26, 86, 6);
    buildIlmuranBoma(82, 92, 5);

    // Livestock around Ilmuran settlements
    for (let i = 0; i < 6; i++) {
      const cow = makeCompositeWildlife('cattle', i);
      const hx = 54 + (i % 3) * 6;
      const hz = 76 + Math.floor(i / 3) * 12;
      cow.position.set(hx, 0, hz);
      this.outerRegionGroup.add(cow);
      this.movingEntities.push({ group: cow, homeX: hx, homeZ: hz, homeY: 0, radius: 4.5, speed: 0.18, phase: i * 1.1, kind: 'wildlife', species: 'cattle', fleeOffsetX: 0, fleeOffsetZ: 0 });
    }

    // Cave of Whispers canyon entrance flanked by glyph monoliths
    const cave = this.makePortalEntrance('CAVE OF WHISPERS', 'SEALED RECORD CHAMBER', 0x38bdf8, 0x3f2d22, 7.6);
    cave.position.set(-96, 0, 96);
    const rockArch = new THREE.Mesh(new THREE.DodecahedronGeometry(10.5, 0), cliffMat);
    rockArch.position.set(-96, 5.2, 105);
    rockArch.scale.set(1.8, 1.2, 1.2);
    for (const mx of [-10, 10]) {
      const mono = new THREE.Mesh(new THREE.BoxGeometry(1.8, 7.8, 1.8), cliffMat);
      mono.position.set(-96 + mx, 3.9, 92);
      this.outerRegionGroup.add(mono);
    }
    this.outerRegionGroup.add(cave, rockArch);

    // Ambient Ilmuran villagers & overlook visitors
    this.outerRegionGroup.add(
      makeAmbientVillagerMesh(14, [
        { x: 20, y: 0, z: 92, color: 0xea580c },
        { x: 32, y: 0, z: 94, color: 0xb91c1c },
        { x: 18, y: 0, z: 76, color: 0xf59e0b },
        { x: 78, y: 0, z: 86, color: 0xdc2626 },
        { x: 88, y: 0, z: 98, color: 0xf97316 },
        { x: 92, y: 0, z: -26, color: 0x0284c7 },
        { x: 84, y: 0, z: -28, color: 0x10b981 },
        { x: 96, y: 0, z: -38, color: 0x6366f1 },
        { x: -16, y: 0, z: -50, color: 0x0d9488 },
        { x: -24, y: 0, z: -52, color: 0xf59e0b },
        { x: 46, y: 0, z: 82, color: 0x991b1b },
        { x: 64, y: 0, z: 88, color: 0xd97706 },
        { x: 126, y: 0, z: -64, color: 0x4d7c0f },
        { x: 126, y: 0, z: -90, color: 0x65a30d },
      ])
    );

    this.addInstancedAcacias(this.outerRegionGroup, 36, 170, [
      { x: -120, z: -56, r: 32 },
      { x: -18, z: -64, r: 30 },
      { x: 26, z: 86, r: 28 },
      { x: 82, z: 92, r: 26 },
      { x: 88, z: -32, r: 22 },
      { x: -96, z: 96, r: 26 },
    ]);
  }

  // ==================== 4. MOUNT NYOTA (Act 3 & Act 5) ====================
  private buildMountNyota(_def: RegionDef): void {
    const seg = 48;
    const planeGeo = new THREE.PlaneGeometry(390, 390, seg, seg);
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
    const terrain = new THREE.Mesh(planeGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
    this.outerRegionGroup.add(terrain);

    // Towering snow-capped alpine peaks around perimeter
    this.addHorizonRing(this.outerRegionGroup, 208, 24, 0xcbd5e1, 52, 92, 2);

    // Rope-traversal cairns & warming shelter braziers guiding climb up to Heart
    const cairnMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92 });
    const cairnGlow = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 0.95 });
    const ropeMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    let prevPos: THREE.Vector3 | null = null;
    for (let z = 112; z >= -104; z -= 22) {
      const cx = Math.sin(z * 0.04) * 10;
      const cy = this.getGroundHeight(cx, z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 1.9, 6), cairnMat);
      post.position.set(cx, cy + 0.95, z);
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), cairnGlow);
      cap.position.set(cx, cy + 2.1, z);
      this.outerRegionGroup.add(post, cap);
      const curPos = new THREE.Vector3(cx, cy + 1.4, z);
      if (prevPos) {
        const lineGeo = new THREE.BufferGeometry().setFromPoints([prevPos, curPos]);
        this.outerRegionGroup.add(new THREE.Line(lineGeo, ropeMat));
      }
      prevPos = curPos;
    }

    // Glacial Tarn pool with alpine boulders
    const tarnTex = this.trackTex(createWaterRippleTexture('#1e6091', '#48cae4', '#e0f2fe', 3, 3, this.maxAniso));
    this.animatedWaterTextures.push(tarnTex);
    const tarnY = this.getGroundHeight(-48, 12);
    const tarn = new THREE.Mesh(new THREE.CircleGeometry(16, 26), new THREE.MeshStandardMaterial({ map: tarnTex, roughness: 0.14, metalness: 0.25 }));
    tarn.rotation.x = -Math.PI / 2;
    tarn.position.set(-48, tarnY + 0.25, 12);
    this.outerRegionGroup.add(tarn);

    // Expanded Base Camp: porter hall, research tents, equipment depot, fire pit & helipad
    const baseY = this.getGroundHeight(0, 126);
    const baseCamp = new THREE.Group();
    baseCamp.position.set(0, baseY, 126);
    const tentMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.7 });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x785634, roughness: 0.9 });
    for (let i = -2; i <= 2; i++) {
      const tent = new THREE.Mesh(new THREE.ConeGeometry(2.7, 3.0, 4), tentMat);
      tent.position.set(i * 8.5, 1.5, i % 2 === 0 ? 4 : -4);
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.0), crateMat);
      crate.position.set(i * 8.5 + 2.8, 0.45, i % 2 === 0 ? 5 : -3);
      baseCamp.add(tent, crate);
    }
    const porterLodge = makeIndustrialWarehouse(11, 4.4, 7.5, 0x5c4738, 0x334155);
    porterLodge.position.set(-16, 0, -10);
    const helipad = makeHelipadOrAirstripMarker(7.5);
    helipad.position.set(28, 0.05, 8);
    const fireBrazier = this.makeGlowingCrystal(0xf97316, 0.85);
    fireBrazier.position.set(0, 0, 0);
    this.glowingCrystals.push(fireBrazier);
    baseCamp.add(porterLodge, helipad, fireBrazier, this.makeSignBoard('BASE CAMP', 'MOUNT NYOTA EXPEDITION', '#0f172a', '#f59e0b', -16, 5.8, -6));
    this.outerRegionGroup.add(baseCamp);

    // Dense Cloud Forest composite pine trees (InstancedMesh trunks + lower/upper crowns)
    const count = 92;
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.42, 4.0, 6), new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.95 }), count);
    const pineLow = new THREE.InstancedMesh(new THREE.ConeGeometry(3.0, 6.4, 6), new THREE.MeshStandardMaterial({ color: 0x1b3b28, roughness: 0.92 }), count);
    const pineTop = new THREE.InstancedMesh(new THREE.ConeGeometry(2.0, 5.4, 6), new THREE.MeshStandardMaterial({ color: 0x264f36, roughness: 0.9 }), count);
    for (let i = 0; i < count; i++) {
      const px = -112 + ((i * 37) % 224);
      const pz = 14 + ((i * 53) % 98);
      if (Math.abs(px) < 9) continue;
      const py = this.getGroundHeight(px, pz);
      const s = 0.78 + (i % 4) * 0.22;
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

    // Mzee Baraka's Hermitage stone hut + courtyard training circle
    const hermY = this.getGroundHeight(42, 6);
    const hermitage = this.makeColonialBuilding(10, 4.2, 8, 0x78716c, 0x44403c, 'THE HERMITAGE');
    hermitage.position.set(42, hermY, 6);
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.8, 22), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide, transparent: true, opacity: 0.5 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(42, hermY + 0.15, 16);
    this.outerRegionGroup.add(hermitage, ring);
    this.addSolidBox(42, 5.5, 10, 7, 4.2);

    // Expanded Nyota Mining Facility: main hall, drill rig, conduit pipes, silos, watchtower & gatehouse
    const facY = this.getGroundHeight(-72, -42);
    const facility = new THREE.Group();
    facility.position.set(-72, facY, -42);
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.36 });
    const hall = makeIndustrialWarehouse(26, 9.2, 16, 0x334155, 0x1e293b);
    const annex = makeIndustrialWarehouse(12, 6.2, 11, 0x475569, 0x1e293b);
    annex.position.set(-18, 0, -4);
    const drill = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 3.6, 22, 12), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 }));
    drill.position.set(16, 11, -4);
    drill.rotation.z = -0.35;
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 16, 10), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.95 }));
    conduit.position.set(-10, 7, 7);
    const silo1 = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 11, 10), metalMat);
    silo1.position.set(8, 5.5, -13);
    const silo2 = silo1.clone();
    silo2.position.set(14.5, 5.5, -13);
    const wt = makeWatchtower(12, 0x334155);
    wt.position.set(16, 0, 12);
    facility.add(hall, annex, drill, conduit, silo1, silo2, wt, this.makeSignBoard('NYOTA FACILITY', 'RESTRICTED ZONE', '#0f172a', '#38bdf8', 0, 11.2, 8.6));
    this.outerRegionGroup.add(facility);
    this.addSolidBox(-72, -43, 26, 14, 9.2);

    // Monumental Heart of the Mountain crystal sanctuary
    const heartY = this.getGroundHeight(0, -124);
    const heart = new THREE.Group();
    heart.position.set(0, heartY, -124);
    const mainShard = this.makeGlowingCrystal(0x38bdf8, 9.6);
    const subL = this.makeGlowingCrystal(0x60a5fa, 5.2);
    subL.position.set(-4.2, 0, 1.4);
    subL.rotation.z = 0.28;
    const subR = this.makeGlowingCrystal(0x60a5fa, 5.6);
    subR.position.set(4.2, 0, -1.4);
    subR.rotation.z = -0.26;
    const halo1 = new THREE.Mesh(new THREE.TorusGeometry(7.8, 0.3, 8, 32), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 1.25 }));
    halo1.rotation.x = Math.PI / 2;
    halo1.position.y = 4.6;
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(10.5, 0.22, 8, 32), new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x60a5fa, emissiveIntensity: 0.9 }));
    halo2.rotation.x = Math.PI * 0.42;
    halo2.position.y = 8.4;
    heart.add(mainShard, subL, subR, halo1, halo2);
    this.glowingCrystals.push(heart);
    this.outerRegionGroup.add(heart);

    const heartLight = new THREE.PointLight(0x38bdf8, 4.8, 66);
    heartLight.position.set(0, heartY + 9, -124);
    this.outerRegionGroup.add(heartLight);

    // Alpine wildlife herd in Mount Nyota meadow (non-hostile; flee & photographable per Story Bible)
    const nyotaWildlife: Array<{ x: number; z: number; r: number; speed: number; phase: number }> = [
      { x: -34, z: 98, r: 9, speed: 0.24, phase: 0.2 },
      { x: -24, z: 104, r: 8, speed: 0.26, phase: 1.4 },
      { x: -42, z: 92, r: 10, speed: 0.21, phase: 2.3 },
      { x: 32, z: 96, r: 9, speed: 0.23, phase: 0.8 },
      { x: 44, z: 102, r: 8, speed: 0.25, phase: 1.9 },
      { x: 26, z: 86, r: 7, speed: 0.22, phase: 3.1 },
    ];
    for (let i = 0; i < nyotaWildlife.length; i++) {
      const w = nyotaWildlife[i];
      const animal = makeCompositeWildlife('impala', i + 40);
      const wy = this.getGroundHeight(w.x, w.z);
      animal.position.set(w.x, wy, w.z);
      this.outerRegionGroup.add(animal);
      this.movingEntities.push({
        group: animal,
        homeX: w.x,
        homeZ: w.z,
        homeY: wy,
        radius: w.r,
        speed: w.speed,
        phase: w.phase,
        kind: 'wildlife',
        species: 'impala',
      });
    }

    // Ambient mountain guides & porters at Base Camp
    this.outerRegionGroup.add(
      makeAmbientVillagerMesh(10, [
        { x: -6, y: baseY, z: 124, color: 0xea580c },
        { x: 6, y: baseY, z: 128, color: 0x2563eb },
        { x: -12, y: baseY, z: 130, color: 0xf59e0b },
        { x: 18, y: baseY, z: 126, color: 0x10b981 },
        { x: 0, y: baseY, z: 136, color: 0x64748b },
        { x: -20, y: baseY, z: 122, color: 0xdc2626 },
        { x: 12, y: baseY, z: 118, color: 0x0ea5e9 },
        { x: -8, y: baseY, z: 118, color: 0xea580c },
        { x: 38, y: hermY, z: 14, color: 0x475569 },
        { x: -58, y: facY, z: -32, color: 0x1e293b },
      ])
    );
  }

  // ==================== 5. THE NYIKA (Act 3) ====================
  private buildNyika(_def: RegionDef): void {
    const groundTex = this.trackTex(createGroundNoiseTexture('#c29b4d', '#ad863c', '#d1b062', 22, 22, this.maxAniso, 33));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(480, 480), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2;
    this.outerRegionGroup.add(ground);

    // Distant savannah mesas
    this.addHorizonRing(this.outerRegionGroup, 224, 20, 0x8f6b41, 20, 42, -2);

    // Long red-earth savannah highway + off-road reserve loop track
    const roadTex = this.trackTex(createRoadTexture('#6d4c32', '#9c7847', null, 18, this.maxAniso));
    const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 420), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.92 }));
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.04, 0);
    const loopEW = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 250), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.94 }));
    loopEW.rotation.x = -Math.PI / 2;
    loopEW.rotation.z = Math.PI / 2;
    loopEW.position.set(14, 0.035, -36);
    const borderTrack = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 230), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.94 }));
    borderTrack.rotation.x = -Math.PI / 2;
    borderTrack.rotation.z = 0.72;
    borderTrack.position.set(-76, 0.035, 84);
    this.outerRegionGroup.add(road, loopEW, borderTrack);

    // Granite kopje rock outcrops around the plains
    const kopjeMat = new THREE.MeshStandardMaterial({ color: 0x7c6853, roughness: 0.95 });
    const kopjes = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(6.8, 0), kopjeMat, 18);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = 136 + (i % 3) * 24;
      this.dummy.position.set(Math.cos(a) * r, 2.5, Math.sin(a) * r);
      this.dummy.scale.set(1.4, 0.72 + (i % 3) * 0.3, 1.2);
      this.dummy.rotation.set(0, i, 0);
      this.dummy.updateMatrix();
      kopjes.setMatrixAt(i, this.dummy.matrix);
    }
    kopjes.computeBoundingSphere();
    this.outerRegionGroup.add(kopjes);

    // Dual Maasai Homestead bomas with enkaj huts & grazing cattle
    const buildBoma = (bx: number, bz: number, hutCount: number) => {
      const boma = new THREE.Group();
      boma.position.set(bx, 0, bz);
      const hutMat = new THREE.MeshStandardMaterial({ color: 0x8c5a36, roughness: 0.96 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.98 });
      const fence = new THREE.Mesh(new THREE.TorusGeometry(20, 0.7, 6, 28), new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.98 }));
      fence.rotation.x = Math.PI / 2;
      fence.position.y = 0.7;
      boma.add(fence);
      for (let i = 0; i < hutCount; i++) {
        const a = (i / hutCount) * Math.PI * 2;
        const hut = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.2, 3.6), hutMat);
        hut.position.set(Math.cos(a) * 12.5, 1.1, Math.sin(a) * 12.5);
        hut.rotation.y = -a;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.45, 3.8), roofMat);
        roof.position.set(Math.cos(a) * 12.5, 2.35, Math.sin(a) * 12.5);
        roof.rotation.y = -a;
        boma.add(hut, roof);
      }
      this.outerRegionGroup.add(boma);
    };
    buildBoma(-72, -44, 6);
    buildBoma(-124, -18, 5);

    // Nyika Reserve Ranger Outpost & Watering Hole
    const ranger = new THREE.Group();
    ranger.position.set(28, 0, 36);
    const cabin = this.makeColonialBuilding(10, 4.4, 7.2, 0xd8c9a8, 0x3b5c34, 'NYIKA RANGERS');
    const tower = makeWatchtower(12, 0x5c4028);
    tower.position.set(14, 0, -4);
    ranger.add(cabin, tower);
    this.outerRegionGroup.add(ranger);
    this.addSolidBox(28, 35, 10, 6.2, 4.4);

    const waterHoleTex = this.trackTex(createWaterRippleTexture('#3a7d8f', '#5ca0ad', '#d9f2f7', 3, 3, this.maxAniso));
    this.animatedWaterTextures.push(waterHoleTex);
    const waterHole = new THREE.Mesh(
      new THREE.CircleGeometry(14, 24),
      new THREE.MeshStandardMaterial({ map: waterHoleTex, roughness: 0.2, metalness: 0.2 })
    );
    waterHole.rotation.x = -Math.PI / 2;
    waterHole.position.set(62, 0.06, 54);
    this.outerRegionGroup.add(waterHole);

    // Hidden Poacher Camp on southeastern reserve rim
    const poach = new THREE.Group();
    poach.position.set(112, 0, 96);
    const pTentMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.85 });
    for (let i = 0; i < 3; i++) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3.2, 4), pTentMat);
      t.position.set(i * 8 - 8, 1.6, i % 2 === 0 ? -3 : 4);
      poach.add(t);
    }
    const pFire = this.makeGlowingCrystal(0xf97316, 0.65);
    pFire.position.set(0, 0, 0);
    this.glowingCrystals.push(pFire);
    poach.add(pFire, this.makeSignBoard('POACHER CAMP', 'DANGER ZONE', '#18181b', '#ef4444', 0, 4.4, -8));
    this.outerRegionGroup.add(poach);

    // Expanded Rock Art shelter painted with procedural Third Family canvas artwork
    const rockArt = new THREE.Group();
    rockArt.position.set(96, 0, -34);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.92 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(12.5, 6.8, 4.8), rockMat);
    slab.position.y = 3.4;
    const artTex = this.trackTex(createRockArtTexture(this.maxAniso));
    const paint = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 4.8), new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.85 }));
    paint.position.set(0, 3.4, 2.45);
    const overhang = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.9, 6.6), rockMat);
    overhang.position.set(0, 7.0, 0.9);
    const sideRock = new THREE.Mesh(new THREE.DodecahedronGeometry(4.6, 0), rockMat);
    sideRock.position.set(-10, 2.2, 1.5);
    rockArt.add(slab, paint, overhang, sideRock, this.makeSignBoard('ROCK ART SITE', 'THIRD FAMILY PAINTINGS', '#3b2416', '#f59e0b', 0, 8.2, 2.4));
    this.outerRegionGroup.add(rockArt);
    this.addSolidBox(96, -34, 12.5, 4.8, 6.8);

    // Giant Buttressed Hollow Baobab Tree housing the world's largest Echo Stone
    const baobab = new THREE.Group();
    baobab.position.set(0, 0, 122);
    const barkTex = this.trackTex(createBrickOrStoneTexture('#6b5848', '#5c493b', '#3b2e24', 5, 4, 3, 2, this.maxAniso));
    const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.96, side: THREE.DoubleSide });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x5c7c32, roughness: 0.9 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 12.6, 19.5, 14, 1, true), barkMat);
    trunk.position.y = 9.75;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.8, 8.0, 6), barkMat);
      root.position.set(Math.cos(a) * 11.2, 3.4, Math.sin(a) * 11.2);
      root.rotation.z = -Math.cos(a) * 0.25;
      root.rotation.x = Math.sin(a) * 0.25;
      baobab.add(root);
    }
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(18, 1), leafMat);
    canopy.scale.set(1.28, 0.55, 1.18);
    canopy.position.y = 21.5;
    const giantStone = this.makeGlowingCrystal(0x60a5fa, 4.0);
    giantStone.position.set(0, 0.5, 0);
    this.glowingCrystals.push(giantStone);
    baobab.add(trunk, canopy, giantStone);
    this.outerRegionGroup.add(baobab);

    // Northern Border crossing gatehouse & watchtower
    const border = this.makePortalEntrance('NORTHERN BORDER', 'FRONTIER CROSSING', 0xf59e0b, 0x44403c, 7.6);
    border.position.set(-138, 0, 150);
    border.rotation.y = Math.PI * 0.25;
    const bTower = makeWatchtower(11.5, 0x44403c);
    bTower.position.set(-150, 0, 142);
    this.outerRegionGroup.add(border, bTower);

    // Diverse composite savannah wildlife herds (fleeing when approached, photographable!)
    const wildlifePlan: Array<{ species: WildlifeSpecies; x: number; z: number; r: number }> = [
      { species: 'elephant', x: 46, z: 54, r: 12 },
      { species: 'elephant', x: 54, z: 62, r: 10 },
      { species: 'giraffe', x: 76, z: 42, r: 13 },
      { species: 'giraffe', x: 84, z: 22, r: 12 },
      { species: 'zebra', x: -34, z: 22, r: 14 },
      { species: 'zebra', x: -42, z: 36, r: 13 },
      { species: 'zebra', x: -28, z: 48, r: 12 },
      { species: 'impala', x: 38, z: -8, r: 14 },
      { species: 'impala', x: 48, z: 6, r: 12 },
      { species: 'impala', x: -56, z: 68, r: 13 },
      { species: 'impala', x: -48, z: 78, r: 11 },
      { species: 'cattle', x: -94, z: -32, r: 6 },
      { species: 'cattle', x: -102, z: -24, r: 5 },
      { species: 'cattle', x: -112, z: -18, r: 5 },
    ];
    wildlifePlan.forEach((wp, i) => {
      const animal = makeCompositeWildlife(wp.species, i);
      animal.position.set(wp.x, 0, wp.z);
      this.outerRegionGroup.add(animal);
      this.movingEntities.push({
        group: animal,
        homeX: wp.x,
        homeZ: wp.z,
        homeY: 0,
        radius: wp.r,
        speed: wp.species === 'elephant' ? 0.14 : wp.species === 'giraffe' ? 0.18 : 0.28,
        phase: i * 1.1,
        kind: 'wildlife',
        species: wp.species,
        fleeOffsetX: 0,
        fleeOffsetZ: 0,
      });
    });

    // Ambient Maasai homesteaders & rangers
    this.outerRegionGroup.add(
      makeAmbientVillagerMesh(12, [
        { x: -64, y: 0, z: -50, color: 0xdc2626 },
        { x: -78, y: 0, z: -48, color: 0x2563eb },
        { x: -70, y: 0, z: -30, color: 0xea580c },
        { x: -118, y: 0, z: -14, color: 0xb91c1c },
        { x: -128, y: 0, z: -24, color: 0xdc2626 },
        { x: 24, y: 0, z: 42, color: 0x15803d },
        { x: 34, y: 0, z: 42, color: 0x166534 },
        { x: 92, y: 0, z: -24, color: 0xf59e0b },
        { x: 108, y: 0, z: 92, color: 0x27272a },
        { x: 118, y: 0, z: 98, color: 0x3f3f46 },
        { x: -134, y: 0, z: 146, color: 0x57534e },
        { x: -10, y: 0, z: 108, color: 0xdc2626 },
      ])
    );

    // Dry grass tufts (InstancedMesh)
    const tuftGeo = new THREE.ConeGeometry(0.42, 1.25, 4);
    const tuftMat = new THREE.MeshStandardMaterial({ color: 0xb69538, roughness: 0.95 });
    const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, 160);
    for (let i = 0; i < 160; i++) {
      const gx = -190 + ((i * 61) % 380);
      const gz = -190 + ((i * 89) % 380);
      if (Math.abs(gx) < 12) continue;
      this.dummy.position.set(gx, 0.55, gz);
      this.dummy.scale.set(0.8 + (i % 3) * 0.35, 0.7 + (i % 4) * 0.22, 0.8);
      this.dummy.rotation.set(0, i * 0.9, 0);
      this.dummy.updateMatrix();
      tufts.setMatrixAt(i, this.dummy.matrix);
    }
    tufts.computeBoundingSphere();
    this.outerRegionGroup.add(tufts);

    this.addInstancedAcacias(this.outerRegionGroup, 76, 198, [
      { x: 0, z: 0, r: 16 },
      { x: 0, z: 122, r: 24 },
      { x: -72, z: -44, r: 28 },
      { x: -124, z: -18, r: 24 },
      { x: 28, z: 36, r: 20 },
      { x: 62, z: 54, r: 18 },
    ]);
  }

  // ==================== 6. ZIWA KUBWA (Act 3) ====================
  private buildZiwaKubwa(_def: RegionDef): void {
    const lakeTex = this.trackTex(createWaterRippleTexture('#0c4f69', '#136b8c', '#67e8f9', 14, 14, this.maxAniso));
    this.animatedWaterTextures.push(lakeTex);
    const waterMat = new THREE.MeshStandardMaterial({ map: lakeTex, roughness: 0.16, metalness: 0.28, transparent: true, opacity: 0.94 });
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), waterMat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.y = -0.05;
    this.outerRegionGroup.add(lake);

    // Distant coastal hills encircling the lake
    this.addHorizonRing(this.outerRegionGroup, 234, 24, 0x3b584b, 22, 48, -2);

    // Southern shore Fishing Village & Ferry Pier landmass
    const shoreTex = this.trackTex(createGroundNoiseTexture('#5c7c44', '#4d6b38', '#789458', 10, 10, this.maxAniso, 44));
    const shore = new THREE.Mesh(new THREE.CylinderGeometry(124, 136, 1.3, 30), new THREE.MeshStandardMaterial({ map: shoreTex, roughness: 0.95 }));
    shore.position.set(0, -0.55, 142);
    this.outerRegionGroup.add(shore);

    // Lake Airstrip (Act 3 Air Travel landing pad) on western shoreline
    const airstrip = makeHelipadOrAirstripMarker(9.5);
    airstrip.position.set(-112, 0.06, 142);
    this.outerRegionGroup.add(airstrip);

    // West & East Fishing Villages with thatched huts, market canopies & drying racks
    const buildVillage = (vx: number, vz: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const hut = makeThatchedHut(2.8, 0x8d5b3e, 0xc2a167);
        hut.position.set(vx + (i % 3) * 11, 0.05, vz + Math.floor(i / 3) * 11);
        this.outerRegionGroup.add(hut);
      }
      const stalls = this.makeMarketStallCluster(0x92400e, 0x0369a1, 0xd97706);
      stalls.position.set(vx + 8, 0.05, vz - 12);
      this.outerRegionGroup.add(stalls);
    };
    buildVillage(-48, 128, 5);
    buildVillage(56, 126, 4);

    // Moored traditional dhows along the shore
    const dhowPositions = [
      { x: -34, z: 92, ry: 0.4 },
      { x: 42, z: 86, ry: -0.5 },
      { x: 78, z: 96, ry: -0.9 },
      { x: -64, z: 102, ry: 0.8 },
    ];
    for (let i = 0; i < dhowPositions.length; i++) {
      const dp = dhowPositions[i];
      const dhow = makeDhowBoat(i % 2 === 0 ? 0xf4efe6 : 0xfde68a, 0x5c3820);
      dhow.position.set(dp.x, 0.0, dp.z);
      dhow.rotation.y = dp.ry;
      this.outerRegionGroup.add(dhow);
      this.movingEntities.push({ group: dhow, homeX: dp.x, homeZ: dp.z, homeY: 0, radius: 0.5, speed: 0.8, phase: i * 1.4, kind: 'boat' });
    }

    // Ferry Terminal Pier + Ticket Kiosk + Sailing Two-Deck Ferry patrolling to Island of the Ancients
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x714c33, roughness: 0.9 });
    const pier = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.55, 48), woodMat);
    pier.position.set(18, 0.32, 98);
    const kiosk = this.makeColonialBuilding(6.5, 3.6, 5.2, 0xe8f1f5, 0x0284c7, 'FERRY TERMINAL');
    kiosk.position.set(18, 0.1, 124);
    this.outerRegionGroup.add(pier, kiosk);
    for (let z = 76; z <= 118; z += 10) {
      for (const px of [14, 22]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 2.2, 7), woodMat);
        piling.position.set(px, 0.25, z);
        this.outerRegionGroup.add(piling);
      }
    }

    const ferry = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.9, 18), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }));
    hull.position.y = 0.95;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.35, 18.1), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 }));
    stripe.position.y = 1.4;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.2, 9.8), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.42 }));
    cabin.position.set(0, 2.8, -0.8);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.5, 4.2), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 }));
    bridge.position.set(0, 4.6, 1.4);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 }));
    funnel.position.set(0, 5.4, -2.2);
    ferry.add(hull, stripe, cabin, bridge, funnel);
    ferry.position.set(6, 0, 74);
    this.outerRegionGroup.add(ferry);
    this.movingEntities.push({
      group: ferry,
      homeX: 6,
      homeZ: 74,
      homeY: 0,
      radius: 0,
      speed: 0.14,
      phase: 0,
      kind: 'ferry_patrol',
      patrolEndX: 2,
      patrolEndZ: 14,
    });

    // Expanded Island of the Ancients (stepped stone courtyard, ruined columns & Testament plinth)
    const island = new THREE.Mesh(new THREE.CylinderGeometry(28, 35, 2.4, 24), new THREE.MeshStandardMaterial({ color: 0x5c6e4d, roughness: 0.95 }));
    island.position.set(0, -0.1, -18);
    const dockI = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.5, 16), woodMat);
    dockI.position.set(0, 0.28, 12);
    const ruinsMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 8.2, 10), ruinsMat);
      col.position.set(Math.cos(a) * 14, 5.0, -18 + Math.sin(a) * 14);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 2.6), ruinsMat);
      cap.position.set(Math.cos(a) * 14, 9.2, -18 + Math.sin(a) * 14);
      this.outerRegionGroup.add(col, cap);
    }
    const testament = this.makeGlowingCrystal(0x38bdf8, 3.2);
    testament.position.set(0, 1.1, -18);
    this.glowingCrystals.push(testament);
    this.outerRegionGroup.add(island, dockI, testament);

    // Expanded Drowned City (multi-ring bioluminescent colonnade & sunken spire)
    const drowned = new THREE.Group();
    drowned.position.set(76, 0, -76);
    const submergedBase = new THREE.Mesh(new THREE.CircleGeometry(32, 28), new THREE.MeshStandardMaterial({ color: 0x164e63, roughness: 0.6 }));
    submergedBase.rotation.x = -Math.PI / 2;
    submergedBase.position.y = 0.08;
    const domeCrystal = this.makeGlowingCrystal(0x2dd4bf, 4.8);
    domeCrystal.position.y = 0.2;
    const glowRing = new THREE.Mesh(new THREE.RingGeometry(18, 19.6, 30), new THREE.MeshBasicMaterial({ color: 0x2dd4bf, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.2;
    this.glowingCrystals.push(domeCrystal);
    drowned.add(submergedBase, domeCrystal, glowRing);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.5, 6.4 + (i % 2) * 1.8, 2.5), ruinsMat);
      pillar.position.set(Math.cos(a) * 18, 3.0, Math.sin(a) * 18);
      drowned.add(pillar);
    }
    this.outerRegionGroup.add(drowned);

    // Ambient fishing villagers & ferry passengers
    this.outerRegionGroup.add(
      makeAmbientVillagerMesh(12, [
        { x: -16, y: 0.1, z: 132, color: 0x0284c7 },
        { x: -24, y: 0.1, z: 130, color: 0xf59e0b },
        { x: -38, y: 0.1, z: 134, color: 0x10b981 },
        { x: 10, y: 0.1, z: 120, color: 0xea580c },
        { x: 24, y: 0.1, z: 118, color: 0x0ea5e9 },
        { x: 48, y: 0.1, z: 128, color: 0xef4444 },
        { x: 64, y: 0.1, z: 134, color: 0x22c55e },
        { x: -102, y: 0.1, z: 146, color: 0x64748b },
        { x: 18, y: 0.35, z: 98, color: 0x3b82f6 },
        { x: -28, y: 0.1, z: 122, color: 0xf97316 },
        { x: 52, y: 0.1, z: 118, color: 0x8b5cf6 },
        { x: 0, y: 1.1, z: -12, color: 0x34d399 },
      ])
    );
  }

  // ==================== 7. BANDARI (Act 4) ====================
  private buildBandari(_def: RegionDef): void {
    const sandTex = this.trackTex(createGroundNoiseTexture('#dccaa5', '#cbb589', '#e8d8b7', 16, 20, this.maxAniso, 55));
    const land = new THREE.Mesh(new THREE.PlaneGeometry(250, 440), new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.93 }));
    land.rotation.x = -Math.PI / 2;
    land.position.set(-75, 0, 0);

    const surfFoam = new THREE.Mesh(new THREE.PlaneGeometry(10, 440), new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.55 }));
    surfFoam.rotation.x = -Math.PI / 2;
    surfFoam.position.set(48, 0.02, 0);

    const oceanTex = this.trackTex(createWaterRippleTexture('#085566', '#0b7285', '#67e8f9', 12, 16, this.maxAniso));
    this.animatedWaterTextures.push(oceanTex);
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(280, 460), new THREE.MeshStandardMaterial({ map: oceanTex, roughness: 0.16, metalness: 0.28 }));
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(160, -0.1, 0);
    this.outerRegionGroup.add(land, surfFoam, ocean);

    // Coastal street grid connecting highway, Old Town, Spice Market & Port
    const roadTex = this.trackTex(createRoadTexture('#47474a', '#a89578', '#e5c168', 14, this.maxAniso));
    const portRoad = new THREE.Mesh(new THREE.PlaneGeometry(12, 230), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88 }));
    portRoad.rotation.x = -Math.PI / 2;
    portRoad.rotation.z = Math.PI / 2;
    portRoad.position.set(-56, 0.04, -18);
    const townRoad = new THREE.Mesh(new THREE.PlaneGeometry(10, 175), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88 }));
    townRoad.rotation.x = -Math.PI / 2;
    townRoad.position.set(-16, 0.035, 10);
    this.outerRegionGroup.add(portRoad, townRoad);

    // Coastal palm trees (InstancedMesh)
    const palmCount = 46;
    const pTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.42, 8.2, 6), new THREE.MeshStandardMaterial({ color: 0x6b5139, roughness: 0.94 }), palmCount);
    const pCrowns = new THREE.InstancedMesh(new THREE.ConeGeometry(3.4, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x3b7a2c, roughness: 0.88 }), palmCount);
    for (let i = 0; i < palmCount; i++) {
      const px = 28 + (i % 2) * 10 - (i > 26 ? 68 : 0);
      const pz = -175 + i * 8;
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

    // Dense Swahili Old Town townhouses with carved timber balconies, alleys & mosque minaret
    const oldTownCoords = [
      { x: -78, z: -64, w: 12, h: 9.2, d: 11, ry: 0 },
      { x: -50, z: -64, w: 13, h: 10.5, d: 11, ry: Math.PI },
      { x: -78, z: -38, w: 11, h: 8.6, d: 10, ry: 0 },
      { x: -50, z: -38, w: 12, h: 9.8, d: 10, ry: Math.PI },
      { x: -78, z: 2, w: 12, h: 8.4, d: 11, ry: 0 },
      { x: -56, z: 2, w: 11, h: 9.4, d: 10, ry: Math.PI },
      { x: -96, z: -42, w: 12, h: 8.2, d: 10, ry: Math.PI / 2 },
      { x: -96, z: -2, w: 12, h: 9.0, d: 10, ry: Math.PI / 2 },
      { x: -72, z: 34, w: 13, h: 8.0, d: 11, ry: 0 },
      { x: -72, z: 58, w: 12, h: 8.6, d: 10, ry: Math.PI },
    ];
    for (const ot of oldTownCoords) {
      const th = makeSwahiliTownhouse(ot.w, ot.h, ot.d, 0xf3ede2, 0x5c3820);
      th.position.set(ot.x, 0, ot.z);
      th.rotation.y = ot.ry;
      this.outerRegionGroup.add(th);
      this.addSolidBox(ot.x, ot.z, ot.ry === Math.PI / 2 ? ot.d : ot.w, ot.ry === Math.PI / 2 ? ot.w : ot.d, ot.h);
    }
    // Historic coral-stone mosque & minaret
    const mosque = makeSwahiliTownhouse(18, 9.5, 14, 0xf6f2e8, 0x1e6b68);
    mosque.position.set(-62, 0, -92);
    const minaret = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 24, 10), new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.86 }));
    minaret.position.set(-50, 12, -92);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.65 }));
    dome.position.set(-62, 10.6, -92);
    this.outerRegionGroup.add(mosque, minaret, dome);
    this.addSolidBox(-62, -92, 18, 14, 9.5);

    // Massive Port of Bandari: concrete quay, warehouses, dual gantry cranes, container stacks & docked container ship
    const quay = new THREE.Mesh(new THREE.BoxGeometry(56, 1.4, 118), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 }));
    quay.position.set(78, 0.2, -24);
    const wh1 = makeIndustrialWarehouse(18, 7.6, 26, 0x475569, 0x1e293b);
    wh1.position.set(58, 0.9, -56);
    const wh2 = makeIndustrialWarehouse(16, 6.8, 20, 0x64748b, 0x334155);
    wh2.position.set(58, 0.9, 10);
    this.outerRegionGroup.add(quay, wh1, wh2);
    this.addSolidBox(58, -56, 18, 26, 7.6);
    this.addSolidBox(58, 10, 16, 20, 6.8);

    const portColors = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981];
    for (let i = 0; i < 16; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.0, 9.0), new THREE.MeshStandardMaterial({ color: portColors[i % portColors.length], roughness: 0.62 }));
      c.position.set(74 + (i % 4) * 4.5, 2.4 + Math.floor(i / 8) * 3.0, -34 + Math.floor((i % 8) / 4) * 14);
      this.outerRegionGroup.add(c);
    }
    // Dual gantry cranes
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.5, roughness: 0.45 });
    for (const cz of [-22, -52]) {
      const legA = new THREE.Mesh(new THREE.BoxGeometry(1.4, 24, 1.4), craneMat);
      legA.position.set(96, 12, cz);
      const legB = new THREE.Mesh(new THREE.BoxGeometry(1.4, 24, 1.4), craneMat);
      legB.position.set(96, 12, cz + 10);
      const craneArm = new THREE.Mesh(new THREE.BoxGeometry(34, 1.6, 1.8), craneMat);
      craneArm.position.set(104, 23.2, cz + 5);
      this.outerRegionGroup.add(legA, legB, craneArm);
    }
    // Docked ocean container ship
    const ship = makeContainerShip();
    ship.position.set(118, 0.2, -26);
    this.outerRegionGroup.add(ship);

    // Bustling Spice Market with gateway sign & colorful awnings
    const spice = this.makeMarketStallCluster(0xdc2626, 0xf59e0b, 0x7c3aed);
    spice.position.set(-34, 0, 24);
    const spice2 = this.makeMarketStallCluster(0xea580c, 0x059669, 0xe11d48);
    spice2.position.set(-34, 0, 44);
    this.outerRegionGroup.add(spice, spice2, this.makeSignBoard('SPICE MARKET', 'BANDARI OLD TOWN', '#451a03', '#f59e0b', -34, 4.8, 12));

    // Expanded Floating City on stilts with interconnected boardwalks & moored dhows
    const floatGroup = new THREE.Group();
    floatGroup.position.set(52, 0, 92);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.92 });
    const tinMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.4, roughness: 0.6 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(42, 0.5, 34), woodMat);
    deck.position.y = 1.6;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(34, 0.45, 4.6), woodMat);
    bridge.position.set(-34, 1.35, -2);
    floatGroup.add(deck, bridge);
    for (let sx = -16; sx <= 16; sx += 16) {
      for (let sz = -12; sz <= 12; sz += 12) {
        const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 2.4, 6), woodMat);
        stilt.position.set(sx, 0.5, sz);
        floatGroup.add(stilt);
      }
    }
    for (let i = 0; i < 8; i++) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.6, 5.4), tinMat);
      sh.position.set(-12 + (i % 4) * 8.4, 3.55, -7 + Math.floor(i / 4) * 13);
      floatGroup.add(sh);
    }
    const coastalDhow = makeDhowBoat(0xfde68a, 0x5c3820);
    coastalDhow.position.set(28, 0, 8);
    floatGroup.add(coastalDhow);
    this.outerRegionGroup.add(floatGroup);

    // Monumental Crenellated Coral-Stone Old Fort with 4 corner turrets & escape tunnel glow
    const fort = new THREE.Group();
    fort.position.set(-96, 0, -96);
    const coralTex = this.trackTex(createBrickOrStoneTexture('#b8a388', '#9c8669', '#6e5e48', 5, 4, 4, 2, this.maxAniso));
    const fortMat = new THREE.MeshStandardMaterial({ map: coralTex, roughness: 0.95 });
    const keep = new THREE.Mesh(new THREE.BoxGeometry(30, 10.5, 30), fortMat);
    keep.position.y = 5.25;
    fort.add(keep);
    for (const tx of [-15, 15]) {
      for (const tz of [-15, 15]) {
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.0, 13.5, 10), fortMat);
        turret.position.set(tx, 6.75, tz);
        fort.add(turret);
      }
    }
    const tunnelGlow = this.makeGlowingCrystal(0x38bdf8, 2.2);
    tunnelGlow.position.set(17.5, 0, 0);
    this.glowingCrystals.push(tunnelGlow);
    fort.add(tunnelGlow, this.makeSignBoard('THE OLD FORT', 'ESCAPES & TUNNELS', '#3d2f22', '#14b8a6', 15.6, 5.8, 0));
    this.outerRegionGroup.add(fort);
    this.addSolidBox(-96, -96, 28, 28, 10.5);

    // Ambient Bandari townsfolk, traders & dockworkers
    this.outerRegionGroup.add(
      makeAmbientVillagerMesh(18, [
        { x: -30, y: 0, z: 20, color: 0xf59e0b },
        { x: -38, y: 0, z: 28, color: 0xdc2626 },
        { x: -28, y: 0, z: 36, color: 0x059669 },
        { x: -40, y: 0, z: 46, color: 0x7c3aed },
        { x: -22, y: 0, z: 22, color: 0x0ea5e9 },
        { x: -64, y: 0, z: -26, color: 0xf8fafc },
        { x: -58, y: 0, z: -50, color: 0x14b8a6 },
        { x: -42, y: 0, z: -20, color: 0xf97316 },
        { x: 76, y: 0.9, z: -12, color: 0xf59e0b },
        { x: 84, y: 0.9, z: -24, color: 0x334155 },
        { x: 72, y: 0.9, z: -38, color: 0xef4444 },
        { x: 46, y: 1.85, z: 86, color: 0x22d3ee },
        { x: 58, y: 1.85, z: 92, color: 0xf43f5e },
        { x: 42, y: 1.85, z: 98, color: 0xf59e0b },
        { x: 64, y: 1.85, z: 96, color: 0x10b981 },
        { x: -16, y: 0, z: -8, color: 0x3b82f6 },
        { x: -12, y: 0, z: 54, color: 0x2dd4bf },
        { x: -84, y: 0, z: -82, color: 0x78716c },
      ])
    );
  }

  // ==================== 8. THE NORTHERN FRONTIER (FLASHBACK ONLY) ====================
  private buildNorthernFrontier(_def: RegionDef): void {
    const ashTex = this.trackTex(createGroundNoiseTexture('#3b3532', '#2d2826', '#524945', 16, 16, this.maxAniso, 66));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(380, 380), new THREE.MeshStandardMaterial({ map: ashTex, roughness: 0.98 }));
    ground.rotation.x = -Math.PI / 2;
    this.outerRegionGroup.add(ground);

    // Cracked basalt rim ridges closing in the flashback zone
    this.addHorizonRing(this.outerRegionGroup, 184, 26, 0x24201e, 32, 60, -2);

    // Ruined Third Family Stronghold arches & fallen obelisks
    const ruinTex = this.trackTex(createBrickOrStoneTexture('#52525b', '#3f3f46', '#18181b', 4, 3, 2, 2, this.maxAniso));
    const ruinMat = new THREE.MeshStandardMaterial({ map: ruinTex, roughness: 0.95 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const h = 4.5 + (i % 3) * 2.8;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(5.2, h, 1.8), ruinMat);
      wall.position.set(Math.cos(a) * 18, h * 0.5, 12 + Math.sin(a) * 18);
      wall.rotation.y = -a;
      this.outerRegionGroup.add(wall);
    }
    const fallen = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 9.5), ruinMat);
    fallen.position.set(8, 0.8, 22);
    fallen.rotation.y = 0.6;
    this.outerRegionGroup.add(fallen);

    // Mbele Military Camp (dark command tents, dual watchtowers & barricades)
    const camp = new THREE.Group();
    camp.position.set(-76, 0, -32);
    const tentMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
    for (let i = 0; i < 5; i++) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(4.2, 4.6, 4), tentMat);
      t.position.set((i % 3) * 11 - 6, 2.3, Math.floor(i / 3) * 11);
      camp.add(t);
    }
    const tw1 = makeWatchtower(13, 0x27272a);
    tw1.position.set(-14, 0, 8);
    const tw2 = makeWatchtower(13, 0x27272a);
    tw2.position.set(16, 0, -8);
    camp.add(tw1, tw2);
    this.outerRegionGroup.add(camp);

    // Expanded Mass Grave — rows of glowing buried Echo Stones ("the stones are the bones")
    const grave = new THREE.Group();
    grave.position.set(76, 0, -40);
    for (let i = 0; i < 20; i++) {
      const gx = ((i % 5) - 2) * 4.5;
      const gz = (Math.floor(i / 5) - 1.5) * 4.8;
      const st = this.makeGlowingCrystal(0x94a3b8, 0.9 + (i % 3) * 0.25);
      st.position.set(gx, 0, gz);
      this.glowingCrystals.push(st);
      grave.add(st);
    }
    this.outerRegionGroup.add(grave);

    // Monumental Testament Shrine (basalt plinth, twin obelisks & Witness Stone)
    const shrine = new THREE.Group();
    shrine.position.set(0, 0, -96);
    const basaltMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.85 });
    const basalt = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 11.5, 1.8, 8), basaltMat);
    basalt.position.y = 0.9;
    for (const ox of [-10.5, 10.5]) {
      const ob = new THREE.Mesh(new THREE.BoxGeometry(1.8, 12.5, 1.8), basaltMat);
      ob.position.set(ox, 6.25, 0);
      shrine.add(ob);
    }
    const witness = this.makeGlowingCrystal(0xf3b444, 4.8);
    witness.position.y = 1.8;
    this.glowingCrystals.push(witness);
    shrine.add(basalt, witness);
    this.outerRegionGroup.add(shrine);

    const shrineLight = new THREE.PointLight(0xf3b444, 3.8, 44);
    shrineLight.position.set(0, 6.5, -96);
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
      const g = makeCompositeNpcRig(npc);
      const gy = this.getGroundHeight(npc.x, npc.z);
      g.position.set(npc.x, gy, npc.z);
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

  private mountEchoListenObjects(target: THREE.Group, regionId: RegionId): void {
    const relics = ECHO_LISTENING_OBJECTS.filter((r) => r.regionId === regionId);
    for (const relic of relics) {
      const gy = this.getGroundHeight(relic.x, relic.z);
      const g = new THREE.Group();
      g.position.set(relic.x, gy, relic.z);
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.72, 1.15, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 })
      );
      plinth.position.y = 0.575;
      const listened = this.listenedRelicIds.has(relic.id);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.82, 0.06, 8, 24),
        new THREE.MeshBasicMaterial({
          color: listened ? 0x64748b : 0xa78bfa,
          transparent: true,
          opacity: listened ? 0.35 : 0.85,
        })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.32;
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshStandardMaterial({
          color: listened ? 0x94a3b8 : 0xc4b5fd,
          emissive: new THREE.Color(listened ? 0x334155 : 0x7c3aed),
          emissiveIntensity: listened ? 0.15 : 1.1,
          roughness: 0.25,
        })
      );
      orb.position.y = 1.65;
      this.glowingCrystals.push(orb);
      g.add(plinth, ring, orb);
      target.add(g);
      this.echoListenMeshes.set(relic.id, g);
    }
  }

  public markRelicListened(relicId: string): void {
    this.listenedRelicIds.add(relicId);
    const grp = this.echoListenMeshes.get(relicId);
    if (!grp) return;
    grp.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
        if ('emissiveIntensity' in mat) {
          mat.color.set(0x94a3b8);
          mat.emissive.set(0x334155);
          mat.emissiveIntensity = 0.15;
        } else if ('opacity' in mat && mat.transparent) {
          mat.color.set(0x64748b);
          mat.opacity = 0.35;
        }
      }
    });
  }

  public appendMiniMapEntities(buf: MiniMapEntity[], echoesState: EchoesState): void {
    const def = getRegionById(this.activeRegionId);
    for (const loc of def.locations) {
      buf.push({
        id: `reg_loc_${loc.id}`,
        x: loc.x,
        z: loc.z,
        kind: loc.enterable ? 'interior' : 'landmark',
        color: loc.enterable ? '#34d399' : def.accentColor,
        label: loc.name,
      });
    }
    for (const npc of def.npcs) {
      buf.push({
        id: `reg_npc_${npc.id}`,
        x: npc.x,
        z: npc.z,
        kind: 'npc',
        color: npc.accentColor,
        label: npc.name,
      });
    }
    for (const gate of def.travelGates) {
      buf.push({
        id: `reg_gate_${gate.id}`,
        x: gate.x,
        z: gate.z,
        kind: 'waypoint',
        color: gate.mode === 'echo_flashback' ? '#e879f9' : gate.mode === 'ferry' ? '#38bdf8' : '#f3b444',
        label: gate.label,
      });
    }
    if (def.campSpot) {
      buf.push({
        id: `reg_camp_${def.id}`,
        x: def.campSpot.x,
        z: def.campSpot.z,
        kind: 'landmark',
        color: '#fb923c',
        label: 'Campfire',
      });
    }
    for (const b of this.bosses.values()) {
      buf.push({
        id: `reg_boss_${b.id}`,
        x: b.x,
        z: b.z,
        kind: 'waypoint',
        color: '#ef4444',
        label: b.name,
      });
    }
    for (const item of ECHOES_COLLECTIBLES) {
      if (item.regionId !== this.activeRegionId) continue;
      if (isCollectibleCollected(echoesState, item)) continue;
      buf.push({
        id: `reg_col_${item.id}`,
        x: item.x,
        z: item.z,
        kind: 'secret',
        color: item.kind === 'echo_stone' ? '#38bdf8' : item.kind === 'glyph' ? '#f59e0b' : '#f472b6',
        label: item.title,
      });
    }
    for (const relic of ECHO_LISTENING_OBJECTS) {
      if (relic.regionId !== this.activeRegionId || this.listenedRelicIds.has(relic.id)) continue;
      buf.push({
        id: `reg_el_${relic.id}`,
        x: relic.x,
        z: relic.z,
        kind: 'secret',
        color: '#a78bfa',
        label: relic.label,
      });
    }
    for (let i = 0; i < this.movingEntities.length; i++) {
      const ent = this.movingEntities[i];
      if (ent.kind !== 'wildlife' || !ent.species) continue;
      buf.push({
        id: `reg_wl_${i}`,
        x: ent.group.position.x,
        z: ent.group.position.z,
        kind: 'npc',
        color: '#84cc16',
        label: ent.species,
      });
    }
  }

  private mountOptionalBosses(target: THREE.Group, regionId: RegionId, echoesState?: EchoesState): void {
    const defs = ECHOES_OPTIONAL_BOSSES.filter((b) => b.regionId === regionId);
    for (const b of defs) {
      if (echoesState?.defeatedBosses.includes(b.id)) continue;
      const gy = this.getGroundHeight(b.x, b.z);
      let g: THREE.Group;
      if (b.id === 'boss_guardian_beast') {
        g = makeGuardianBeast();
      } else if (b.id === 'boss_lake_monster') {
        g = makeLakeMonsterSerpent();
      } else {
        g = new THREE.Group();
        const body = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.55, 1.35, 6, 12),
          new THREE.MeshStandardMaterial({
            color: 0xdc2626,
            emissive: new THREE.Color(0x7f1d1d),
            emissiveIntensity: 0.35,
            roughness: 0.45,
          })
        );
        body.position.y = 1.25;
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.7 })
        );
        head.position.y = 2.25;
        const pauldrons = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 0.36, 0.65),
          new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.4, metalness: 0.5 })
        );
        pauldrons.position.y = 1.8;
        const halo = new THREE.Mesh(
          new THREE.RingGeometry(1.1, 1.35, 24),
          new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = 0.08;
        g.add(body, head, pauldrons, halo);
      }
      g.position.set(b.x, gy, b.z);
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
    this.echoRevealTimer = 6.0;
    this.echoRevealOrigin.set(x, y, z);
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

    // Echo Pulse 3D collectible reveal (6s pulsing highlight within 55m)
    if (this.echoRevealTimer > 0) {
      this.echoRevealTimer = Math.max(0, this.echoRevealTimer - dt);
      const expired = this.echoRevealTimer <= 0;
      const pulse = 1 + Math.sin(elapsed * 7.5) * 0.24;
      for (const obj of this.collectibleMeshes.values()) {
        if (!obj.visible) continue;
        if (expired) {
          obj.scale.set(1, 1, 1);
          continue;
        }
        const dist = Math.hypot(
          obj.position.x - this.echoRevealOrigin.x,
          obj.position.z - this.echoRevealOrigin.z
        );
        if (dist <= 55) {
          obj.scale.set(pulse, pulse * 1.12, pulse);
        } else {
          obj.scale.set(1, 1, 1);
        }
      }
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

    // Animate savannah wildlife herds (with fleeing), moored boats, patrolling ferries & hot spring steam
    for (const ent of this.movingEntities) {
      if (ent.kind === 'wildlife') {
        const angle = elapsed * ent.speed + ent.phase;
        const baseX = ent.homeX + Math.cos(angle) * ent.radius;
        const baseZ = ent.homeZ + Math.sin(angle) * ent.radius;
        let offX = ent.fleeOffsetX ?? 0;
        let offZ = ent.fleeOffsetZ ?? 0;
        const curX = baseX + offX;
        const curZ = baseZ + offZ;
        const dx = curX - playerPos.x;
        const dz = curZ - playerPos.z;
        const dPlayer = Math.hypot(dx, dz);
        if (dPlayer < 14 && dPlayer > 0.01) {
          const fleeSpeed = 7.5 * (1 - dPlayer / 14) + 2.2;
          offX += (dx / dPlayer) * fleeSpeed * dt;
          offZ += (dz / dPlayer) * fleeSpeed * dt;
          const offLen = Math.hypot(offX, offZ);
          if (offLen > 24) {
            offX = (offX / offLen) * 24;
            offZ = (offZ / offLen) * 24;
          }
          ent.group.rotation.y = Math.atan2(dx, dz);
        } else {
          const decay = Math.max(0, 1 - dt * 0.45);
          offX *= decay;
          offZ *= decay;
          ent.group.rotation.y = -angle;
        }
        ent.fleeOffsetX = offX;
        ent.fleeOffsetZ = offZ;
        const nx = baseX + offX;
        const nz = baseZ + offZ;
        ent.group.position.x = nx;
        ent.group.position.z = nz;
        ent.group.position.y = this.getGroundHeight(nx, nz);
      } else if (ent.kind === 'ferry_patrol' && ent.patrolEndX !== undefined && ent.patrolEndZ !== undefined) {
        const cyc = (Math.sin(elapsed * ent.speed + ent.phase) + 1) * 0.5;
        const nx = ent.homeX + (ent.patrolEndX - ent.homeX) * cyc;
        const nz = ent.homeZ + (ent.patrolEndZ - ent.homeZ) * cyc;
        const dir = Math.cos(elapsed * ent.speed + ent.phase) >= 0 ? 1 : -1;
        const vx = (ent.patrolEndX - ent.homeX) * dir;
        const vz = (ent.patrolEndZ - ent.homeZ) * dir;
        ent.group.position.set(nx, ent.homeY + Math.sin(elapsed * 1.4 + ent.phase) * 0.16, nz);
        ent.group.rotation.y = Math.atan2(vx, vz);
      } else if (ent.kind === 'boat') {
        ent.group.position.y = Math.sin(elapsed * 1.2 + ent.phase) * 0.14;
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

    let nearestWildlife: RegionInteractables['wildlife'] = null;
    for (let i = 0; i < this.movingEntities.length; i++) {
      const ent = this.movingEntities[i];
      if (ent.kind !== 'wildlife' || !ent.species) continue;
      const key = `${this.activeRegionId}_${ent.species}_${i}`;
      if (echoesState.wildlifePhotographed.includes(key)) continue;
      const d = Math.hypot(playerPos.x - ent.group.position.x, playerPos.z - ent.group.position.z);
      if (d < 18 && (!nearestWildlife || d < nearestWildlife.distance)) {
        const label = ent.species.charAt(0).toUpperCase() + ent.species.slice(1);
        nearestWildlife = { key, species: ent.species, label, distance: d };
      }
    }

    let nearestListenObject: RegionInteractables['listenObject'] = null;
    for (const relic of ECHO_LISTENING_OBJECTS) {
      if (relic.regionId !== this.activeRegionId) continue;
      if (this.listenedRelicIds.has(relic.id)) continue;
      const d = Math.hypot(playerPos.x - relic.x, playerPos.z - relic.z);
      if (d < 7.5 && (!nearestListenObject || d < nearestListenObject.distance)) {
        nearestListenObject = { def: relic, distance: d };
      }
    }

    return {
      collectible: nearestCollectible,
      npc: nearestNpc,
      travelGate: nearestGate,
      interior: nearestInterior,
      camp,
      boss: nearestBoss,
      wildlife: nearestWildlife,
      listenObject: nearestListenObject,
      discoveredNow,
    };
  }
}
