import * as THREE from 'three';
import { CollisionSystem } from '../../physics/CollisionSystem';
import {
  ECHOES_COLLECTIBLES,
  getRegionById,
  type RegionalCollectibleDef,
  type RegionLocationDef,
  type RegionNpcDef,
} from '../../story/EchoesBibleData';
import type { EchoesState, RegionId } from '../../types';
import { isCollectibleCollected } from '../../systems/EchoSystem';
import {
  createBoardOrSignTexture,
  createBrickOrStoneTexture,
  createTiledInteriorTexture,
  createVistaTexture,
  createWoodPlankTexture,
} from './RegionalTextures';

export type RegionalInteriorAmbience =
  | 'tunnel'
  | 'lab'
  | 'clinic'
  | 'safehouse'
  | 'garage'
  | 'home'
  | 'hotel'
  | 'school'
  | 'cavern'
  | 'crystal_shrine'
  | 'coastal_fort';

export interface RegionalInteriorSession {
  regionId: RegionId;
  location: RegionLocationDef;
  floorY: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  spawn: { x: number; z: number; yaw: number };
  exitOutdoorPos: { x: number; z: number };
  ambience: RegionalInteriorAmbience;
}

export interface RegionalInteriorInteractable {
  kind: 'exit' | 'npc' | 'collectible' | 'echo_pedestal' | 'prop';
  id: string;
  label: string;
  sublabel: string;
  distance: number;
  npc?: RegionNpcDef;
  collectible?: RegionalCollectibleDef;
  propDetail?: string;
}

interface PlacedProp {
  kind: 'exit' | 'npc' | 'collectible' | 'echo_pedestal' | 'prop';
  id: string;
  x: number;
  z: number;
  radius: number;
  label: string;
  sublabel: string;
  npc?: RegionNpcDef;
  collectible?: RegionalCollectibleDef;
  propDetail?: string;
  mesh?: THREE.Object3D;
}

const ORIGIN_X = -520;
const ORIGIN_Z = 520;
const FLOOR_Y = -48;

const _colOut = { x: 0, z: 0, hitNormalX: 0, hitNormalZ: 0 };

/**
 * Lazy-loaded, GPU-disposable 3D Interior Manager for all 19 Story Bible regional interiors
 * across the 8 regions of ECHOES OF MJI MKUU Season 1.
 * Leaves Mji Mkuu's existing `InteriorManager.ts` 100% untouched.
 * At most ONE regional interior exists in GPU memory at any time.
 */
export class RegionalInteriorManager {
  public readonly group = new THREE.Group();

  private activeSession: RegionalInteriorSession | null = null;
  private activeGroup: THREE.Group | null = null;
  private collisions = new CollisionSystem();
  private colliderSeq = 0;
  private disposables: Array<{ dispose: () => void }> = [];
  private interactables: PlacedProp[] = [];
  private animatedCrystals: THREE.Object3D[] = [];
  private animatedWater: THREE.Mesh | null = null;
  private emberMat: THREE.MeshStandardMaterial | null = null;
  private pulseRing: THREE.Mesh | null = null;
  private pulseTimer = 0;
  private maxAniso: number;

  constructor(maxAniso = 2) {
    this.maxAniso = Math.min(4, Math.max(1, maxAniso));
    this.group.name = 'regional_interior_root';
  }

  public getActiveSession(): RegionalInteriorSession | null {
    return this.activeSession;
  }

  public getLoadedCount(): number {
    return this.activeGroup ? 1 : 0;
  }

  public unload(): void {
    if (this.activeGroup) {
      this.group.remove(this.activeGroup);
      this.activeGroup = null;
    }
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
    this.collisions.clear();
    this.colliderSeq = 0;
    this.interactables.length = 0;
    this.animatedCrystals.length = 0;
    this.animatedWater = null;
    this.emberMat = null;
    this.pulseRing = null;
    this.pulseTimer = 0;
    this.activeSession = null;
  }

  public dispose(): void {
    this.unload();
  }

  private track<T extends { dispose: () => void }>(res: T): T {
    this.disposables.push(res);
    return res;
  }

  private mat(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    return this.track(new THREE.MeshStandardMaterial(params));
  }

  private box(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    addCollider = false
  ): THREE.Mesh {
    const m = new THREE.Mesh(this.track(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    parent.add(m);
    if (addCollider) {
      this.collisions.addBox(`reg_int_${this.colliderSeq++}`, x, z, w, d, h + 1, 'prop');
    }
    return m;
  }

  private cyl(
    parent: THREE.Object3D,
    rt: number,
    rb: number,
    h: number,
    segs: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    addCollider = false
  ): THREE.Mesh {
    const m = new THREE.Mesh(this.track(new THREE.CylinderGeometry(rt, rb, h, segs)), mat);
    m.position.set(x, y, z);
    parent.add(m);
    if (addCollider) {
      const r = Math.max(rt, rb);
      this.collisions.addBox(`reg_int_${this.colliderSeq++}`, x, z, r * 2, r * 2, h + 1, 'prop');
    }
    return m;
  }

  private buildRoomShell(
    root: THREE.Group,
    width: number,
    depth: number,
    height: number,
    floorMat: THREE.Material,
    wallMat: THREE.Material,
    ceilMat: THREE.Material,
    trimMat: THREE.Material,
    cx: number,
    cz: number,
    fy: number
  ): void {
    const hw = width * 0.5;
    const hd = depth * 0.5;
    // Floor
    const floor = new THREE.Mesh(this.track(new THREE.PlaneGeometry(width, depth)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, fy, cz);
    root.add(floor);
    // Ceiling
    const ceil = new THREE.Mesh(this.track(new THREE.PlaneGeometry(width, depth)), ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(cx, fy + height, cz);
    root.add(ceil);
    // 4 walls + baseboard trim
    this.box(root, width, height, 0.35, wallMat, cx, fy + height * 0.5, cz - hd, false);
    this.box(root, width, height, 0.35, wallMat, cx, fy + height * 0.5, cz + hd, false);
    this.box(root, 0.35, height, depth, wallMat, cx - hw, fy + height * 0.5, cz, false);
    this.box(root, 0.35, height, depth, wallMat, cx + hw, fy + height * 0.5, cz, false);

    // Baseboard trim
    this.box(root, width - 0.3, 0.22, 0.1, trimMat, cx, fy + 0.11, cz - hd + 0.2, false);
    this.box(root, width - 0.3, 0.22, 0.1, trimMat, cx, fy + 0.11, cz + hd - 0.2, false);
    this.box(root, 0.1, 0.22, depth - 0.3, trimMat, cx - hw + 0.2, fy + 0.11, cz, false);
    this.box(root, 0.1, 0.22, depth - 0.3, trimMat, cx + hw - 0.2, fy + 0.11, cz, false);
  }

  private addExitPortal(
    root: THREE.Group,
    locationName: string,
    x: number,
    fy: number,
    wallZ: number,
    accentHex = '#38bdf8'
  ): void {
    const frameMat = this.mat({ color: 0x1e293b, roughness: 0.35, metalness: 0.65 });
    const doorMat = this.mat({ color: 0x475569, roughness: 0.55, metalness: 0.2 });
    const signTex = this.track(
      createBoardOrSignTexture('EXIT', 'TO REGION', '#0f172a', accentHex, '#f8fafc', accentHex, 256, 110, this.maxAniso)
    );
    const signMat = this.mat({
      map: signTex,
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 0.45,
      emissiveMap: signTex,
      roughness: 0.35,
    });
    this.box(root, 2.5, 2.6, 0.18, frameMat, x, fy + 1.3, wallZ - 0.18);
    this.box(root, 2.0, 2.35, 0.12, doorMat, x, fy + 1.18, wallZ - 0.16);
    this.box(root, 1.1, 0.45, 0.08, signMat, x, fy + 2.95, wallZ - 0.2);
    this.interactables.push({
      kind: 'exit',
      id: 'regional_exit',
      x,
      z: wallZ - 1.25,
      radius: 2.4,
      label: 'Exit Outside',
      sublabel: locationName,
    });
  }

  private addEchoPedestal(
    root: THREE.Group,
    x: number,
    fy: number,
    z: number,
    colorHex = 0x38bdf8,
    scale = 1.0,
    label = 'Listen / Echo Pulse'
  ): void {
    const stone = this.mat({ color: 0x334155, roughness: 0.85, metalness: 0.15 });
    this.cyl(root, 0.65 * scale, 0.82 * scale, 0.9 * scale, 8, stone, x, fy + 0.45 * scale, z, true);

    const cGroup = new THREE.Group();
    cGroup.position.set(x, fy + 1.05 * scale, z);
    const cMat = this.mat({
      color: colorHex,
      emissive: new THREE.Color(colorHex),
      emissiveIntensity: 1.45,
      roughness: 0.15,
      metalness: 0.25,
    });
    const shard = new THREE.Mesh(this.track(new THREE.OctahedronGeometry(0.45 * scale, 0)), cMat);
    shard.scale.set(0.75, 1.85, 0.75);
    shard.position.y = 0.65 * scale;
    cGroup.add(shard);
    root.add(cGroup);
    this.animatedCrystals.push(cGroup);

    this.interactables.push({
      kind: 'echo_pedestal',
      id: 'echo_pedestal',
      x,
      z,
      radius: 2.8,
      label,
      sublabel: 'Echo Resonance',
    });
  }

  private addNpcRig(root: THREE.Group, npc: RegionNpcDef, x: number, fy: number, z: number, yaw = 0): void {
    const g = new THREE.Group();
    g.position.set(x, fy, z);
    g.rotation.y = yaw;
    const outfitMat = this.mat({ color: new THREE.Color(npc.accentColor), roughness: 0.68 });
    const skinMat = this.mat({ color: 0x6b442a, roughness: 0.72 });
    const darkMat = this.mat({ color: 0x1e293b, roughness: 0.8 });

    // Grounded multi-part NPC silhouette (legs, torso, arms, head, halo)
    const legL = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.09, 0.08, 0.78, 7)), darkMat);
    legL.position.set(-0.12, 0.39, 0);
    const legR = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.09, 0.08, 0.78, 7)), darkMat);
    legR.position.set(0.12, 0.39, 0);
    const torso = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.44, 0.62, 0.24)), outfitMat);
    torso.position.y = 1.08;
    const armL = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.065, 0.06, 0.56, 6)), outfitMat);
    armL.position.set(-0.29, 1.05, 0);
    const armR = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.065, 0.06, 0.56, 6)), outfitMat);
    armR.position.set(0.29, 1.05, 0);
    const head = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.19, 10, 10)), skinMat);
    head.position.y = 1.58;
    const ring = new THREE.Mesh(
      this.track(new THREE.RingGeometry(0.44, 0.56, 18)),
      this.track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(npc.accentColor),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.72,
        })
      )
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    g.add(legL, legR, torso, armL, armR, head, ring);
    root.add(g);

    this.interactables.push({
      kind: 'npc',
      id: npc.id,
      x,
      z,
      radius: 2.9,
      label: `Talk to ${npc.name}`,
      sublabel: npc.role,
      npc,
    });
  }

  private addProp(
    root: THREE.Group,
    id: string,
    label: string,
    sublabel: string,
    detail: string,
    x: number,
    z: number,
    radius = 2.4
  ): void {
    this.interactables.push({
      kind: 'prop',
      id,
      x,
      z,
      radius,
      label,
      sublabel,
      propDetail: detail,
    });
    // Tiny subtle interactive floor glint so player immediately spots inspectable objects
    const glint = new THREE.Mesh(
      this.track(new THREE.RingGeometry(0.22, 0.34, 14)),
      this.track(
        new THREE.MeshBasicMaterial({
          color: 0xf3b444,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
        })
      )
    );
    glint.rotation.x = -Math.PI / 2;
    glint.position.set(x, FLOOR_Y + 0.04, z);
    root.add(glint);
  }

  private mountNearbyCollectibles(
    root: THREE.Group,
    regionId: RegionId,
    location: RegionLocationDef,
    echoes: EchoesState,
    cx: number,
    fy: number,
    cz: number
  ): void {
    const items = ECHOES_COLLECTIBLES.filter(
      (c) =>
        c.regionId === regionId &&
        !isCollectibleCollected(echoes, c) &&
        Math.hypot(c.x - location.x, c.z - location.z) <= 18
    ).slice(0, 6);

    const kindColor: Record<RegionalCollectibleDef['kind'], number> = {
      echo_stone: 0x38bdf8,
      glyph: 0xf59e0b,
      photo: 0xf472b6,
      city_lore: 0x34d399,
      regional_lore: 0xa78bfa,
    };

    items.forEach((item, idx) => {
      const angle = (idx / Math.max(1, items.length)) * Math.PI * 1.4 - Math.PI * 0.7;
      const px = cx + Math.sin(angle) * 3.8;
      const pz = cz - 1.4 + Math.cos(angle) * 2.2;
      const g = new THREE.Group();
      g.position.set(px, fy + 0.7, pz);
      const shard = new THREE.Mesh(
        this.track(new THREE.OctahedronGeometry(0.28, 0)),
        this.mat({
          color: kindColor[item.kind],
          emissive: new THREE.Color(kindColor[item.kind]),
          emissiveIntensity: 1.5,
          roughness: 0.15,
        })
      );
      shard.scale.set(0.7, 1.5, 0.7);
      g.add(shard);
      root.add(g);
      this.animatedCrystals.push(g);

      this.interactables.push({
        kind: 'collectible',
        id: item.id,
        x: px,
        z: pz,
        radius: 2.3,
        label: `Collect ${item.title}`,
        sublabel: item.kind.replace('_', ' '),
        collectible: item,
        mesh: g,
      });
    });
  }

  private addTableWithChairs(
    root: THREE.Group,
    x: number,
    fy: number,
    z: number,
    w: number,
    d: number,
    woodMat: THREE.Material,
    chairMat: THREE.Material
  ): void {
    this.box(root, w, 0.08, d, woodMat, x, fy + 0.78, z, true);
    this.box(root, 0.1, 0.76, 0.1, woodMat, x - w * 0.42, fy + 0.38, z - d * 0.38);
    this.box(root, 0.1, 0.76, 0.1, woodMat, x + w * 0.42, fy + 0.38, z - d * 0.38);
    this.box(root, 0.1, 0.76, 0.1, woodMat, x - w * 0.42, fy + 0.38, z + d * 0.38);
    this.box(root, 0.1, 0.76, 0.1, woodMat, x + w * 0.42, fy + 0.38, z + d * 0.38);

    const offsets = [
      { dx: -w * 0.25, dz: d * 0.65 },
      { dx: w * 0.25, dz: d * 0.65 },
      { dx: -w * 0.25, dz: -d * 0.65 },
      { dx: w * 0.25, dz: -d * 0.65 },
    ];
    for (const o of offsets) {
      this.box(root, 0.48, 0.07, 0.48, chairMat, x + o.dx, fy + 0.46, z + o.dz);
      this.box(root, 0.46, 0.45, 0.08, chairMat, x + o.dx, fy + 0.7, z + o.dz + (o.dz > 0 ? 0.2 : -0.2));
      this.box(root, 0.08, 0.45, 0.08, woodMat, x + o.dx - 0.18, fy + 0.22, z + o.dz - 0.18);
      this.box(root, 0.08, 0.45, 0.08, woodMat, x + o.dx + 0.18, fy + 0.22, z + o.dz + 0.18);
    }
  }

  private addVistaWindow(
    root: THREE.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    theme: Parameters<typeof createVistaTexture>[0],
    rotY = 0
  ): void {
    const tex = this.track(createVistaTexture(theme, this.maxAniso));
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const frame = this.mat({ color: 0x1e293b, roughness: 0.35, metalness: 0.5 });
    const glass = this.mat({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.65,
      roughness: 0.15,
    });
    const pane = new THREE.Mesh(this.track(new THREE.PlaneGeometry(w, h)), glass);
    pane.position.z = 0.04;
    const top = new THREE.Mesh(this.track(new THREE.BoxGeometry(w + 0.2, 0.14, 0.12)), frame);
    top.position.y = h * 0.5 + 0.05;
    const bot = new THREE.Mesh(this.track(new THREE.BoxGeometry(w + 0.2, 0.14, 0.16)), frame);
    bot.position.y = -h * 0.5 - 0.05;
    g.add(pane, top, bot);
    root.add(g);
  }

  private addPulseRing(root: THREE.Group, fy: number): void {
    const geo = this.track(new THREE.RingGeometry(0.45, 0.85, 28));
    geo.rotateX(-Math.PI / 2);
    const mat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const ring = new THREE.Mesh(geo, mat);
    ring.position.set(ORIGIN_X, fy + 0.15, ORIGIN_Z);
    ring.visible = false;
    root.add(ring);
    this.pulseRing = ring;
  }

  public triggerPulse(x: number, y: number, z: number): void {
    if (!this.pulseRing) return;
    this.pulseRing.position.set(x, y + 0.18, z);
    this.pulseRing.scale.set(1, 1, 1);
    this.pulseRing.visible = true;
    (this.pulseRing.material as THREE.MeshBasicMaterial).opacity = 0.85;
    this.pulseTimer = 1.4;
  }

  public syncCollected(itemId: string): void {
    const entry = this.interactables.find((it) => it.kind === 'collectible' && it.id === itemId);
    if (entry && entry.mesh) {
      entry.mesh.visible = false;
    }
    this.interactables = this.interactables.filter((it) => !(it.kind === 'collectible' && it.id === itemId));
  }

  public load(
    regionId: RegionId,
    location: RegionLocationDef,
    echoes: EchoesState,
    exitOutdoorPos: { x: number; z: number }
  ): RegionalInteriorSession {
    this.unload();

    const regionDef = getRegionById(regionId);
    const root = new THREE.Group();
    root.name = `regional_interior_${location.id}`;
    this.activeGroup = root;
    this.group.add(root);

    const cx = ORIGIN_X;
    const cz = ORIGIN_Z;
    const fy = FLOOR_Y;

    // Room dimensions tailored per interior
    let w = 16;
    let d = 14;
    let h = 4.6;
    let ambience: RegionalInteriorAmbience = 'home';

    switch (location.id) {
      case 'loc_wanjiru_house':
        w = 22;
        d = 18;
        h = 3.8;
        ambience = 'home';
        this.buildWanjiruHouse(root, cx, fy, cz);
        break;
      case 'loc_old_quarry':
        w = 22;
        d = 20;
        h = 7.2;
        ambience = 'cavern';
        this.buildOldQuarryChamber(root, cx, fy, cz);
        break;
      case 'loc_st_marys_school':
        w = 18;
        d = 14;
        h = 4.0;
        ambience = 'school';
        this.buildSchoolClassroom(root, cx, fy, cz);
        break;
      case 'loc_lake_view_hotel':
        w = 18;
        d = 15;
        h = 4.4;
        ambience = 'hotel';
        this.buildLakeViewHotel(root, cx, fy, cz);
        break;
      case 'loc_undercity':
        w = 20;
        d = 22;
        h = 4.8;
        ambience = 'tunnel';
        this.buildUndercity(root, cx, fy, cz);
        break;
      case 'loc_glass_tower':
        w = 20;
        d = 18;
        h = 4.8;
        ambience = 'lab';
        this.buildGlassTowerMemoryLab(root, cx, fy, cz);
        break;
      case 'loc_old_kibera_clinic':
        w = 18;
        d = 14;
        h = 3.8;
        ambience = 'clinic';
        this.buildOldKiberaClinic(root, cx, fy, cz);
        break;
      case 'loc_liberation_safehouse':
        w = 18;
        d = 14;
        h = 3.9;
        ambience = 'safehouse';
        this.buildLiberationSafehouse(root, cx, fy, cz);
        break;
      case 'loc_kitos_garage':
        w = 20;
        d = 16;
        h = 5.4;
        ambience = 'garage';
        this.buildKitosGarage(root, cx, fy, cz);
        break;
      case 'loc_nyota_drill_site':
        w = 18;
        d = 16;
        h = 5.8;
        ambience = 'cavern';
        this.buildDrillSiteCave(root, cx, fy, cz);
        break;
      case 'loc_cave_of_whispers':
        w = 20;
        d = 20;
        h = 6.8;
        ambience = 'cavern';
        this.buildCaveOfWhispers(root, cx, fy, cz);
        break;
      case 'loc_hermitage':
        w = 14;
        d = 13;
        h = 4.0;
        ambience = 'home';
        this.buildHermitage(root, cx, fy, cz);
        break;
      case 'loc_nyota_facility':
        w = 22;
        d = 18;
        h = 5.4;
        ambience = 'lab';
        this.buildNyotaFacility(root, cx, fy, cz);
        break;
      case 'loc_heart_of_mountain':
        w = 24;
        d = 24;
        h = 9.5;
        ambience = 'crystal_shrine';
        this.buildHeartOfMountain(root, cx, fy, cz);
        break;
      case 'loc_baobab_tree':
        w = 18;
        d = 18;
        h = 8.4;
        ambience = 'crystal_shrine';
        this.buildHollowBaobab(root, cx, fy, cz);
        break;
      case 'loc_island_of_ancients':
        w = 20;
        d = 20;
        h = 7.4;
        ambience = 'crystal_shrine';
        this.buildIslandSanctuary(root, cx, fy, cz);
        break;
      case 'loc_drowned_city':
        w = 22;
        d = 22;
        h = 7.2;
        ambience = 'cavern';
        this.buildDrownedCityHall(root, cx, fy, cz);
        break;
      case 'loc_old_fort':
        w = 22;
        d = 18;
        h = 5.0;
        ambience = 'coastal_fort';
        this.buildOldFortTunnels(root, cx, fy, cz);
        break;
      case 'loc_the_testament':
      default:
        w = 20;
        d = 20;
        h = 7.2;
        ambience = 'crystal_shrine';
        this.buildTestamentShrine(root, cx, fy, cz);
        break;
    }

    const bounds = {
      minX: cx - w * 0.5 + 0.55,
      maxX: cx + w * 0.5 - 0.55,
      minZ: cz - d * 0.5 + 0.55,
      maxZ: cz + d * 0.5 - 0.55,
    };

    // Place matching Story Bible NPC inside the room if one lives nearby
    const nearbyNpc = regionDef.npcs.find(
      (n) => Math.hypot(n.x - location.x, n.z - location.z) <= 22
    );
    if (nearbyNpc) {
      this.addNpcRig(root, nearbyNpc, cx + w * 0.24, fy, cz - d * 0.16, -0.5);
    }

    this.addExitPortal(root, location.name, cx, fy, cz + d * 0.5, regionDef.accentColor);
    this.mountNearbyCollectibles(root, regionId, location, echoes, cx, fy, cz);
    this.addPulseRing(root, fy);

    const session: RegionalInteriorSession = {
      regionId,
      location,
      floorY: fy,
      bounds,
      spawn: { x: cx, z: cz + d * 0.5 - 2.3, yaw: Math.PI },
      exitOutdoorPos,
      ambience,
    };
    this.activeSession = session;
    return session;
  }

  public resolveCollision(
    x: number,
    z: number,
    _y: number,
    radius: number,
    out: { x: number; z: number; hitNormalX: number; hitNormalZ: number }
  ): boolean {
    if (!this.activeSession) {
      out.x = x;
      out.z = z;
      out.hitNormalX = 0;
      out.hitNormalZ = 0;
      return false;
    }
    const b = this.activeSession.bounds;
    const hit = this.collisions.resolveCircleInBounds(x, z, radius, b, _colOut);
    out.x = THREE.MathUtils.clamp(_colOut.x, b.minX + 0.12, b.maxX - 0.12);
    out.z = THREE.MathUtils.clamp(_colOut.z, b.minZ + 0.12, b.maxZ - 0.12);
    out.hitNormalX = _colOut.hitNormalX;
    out.hitNormalZ = _colOut.hitNormalZ;
    return hit;
  }

  public findNearestInteractable(playerPos: THREE.Vector3): RegionalInteriorInteractable | null {
    if (!this.activeSession) return null;
    let best: PlacedProp | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.interactables.length; i++) {
      const it = this.interactables[i];
      const d = Math.hypot(playerPos.x - it.x, playerPos.z - it.z);
      if (d <= it.radius && d < bestDist) {
        best = it;
        bestDist = d;
      }
    }
    if (!best) return null;
    return {
      kind: best.kind,
      id: best.id,
      label: best.label,
      sublabel: best.sublabel,
      distance: Math.round(bestDist * 10) / 10,
      npc: best.npc,
      collectible: best.collectible,
      propDetail: best.propDetail,
    };
  }

  public update(dt: number, elapsed: number): void {
    if (!this.activeSession) return;
    for (let i = 0; i < this.animatedCrystals.length; i++) {
      const c = this.animatedCrystals[i];
      if (c.visible) {
        c.rotation.y = elapsed * 1.15 + i * 0.8;
      }
    }
    if (this.animatedWater) {
      this.animatedWater.position.y = FLOOR_Y + 0.08 + Math.sin(elapsed * 2.1) * 0.03;
    }
    if (this.emberMat) {
      this.emberMat.emissiveIntensity = 1.35 + Math.sin(elapsed * 5.2) * 0.25;
    }
    if (this.pulseRing && this.pulseTimer > 0) {
      this.pulseTimer = Math.max(0, this.pulseTimer - dt);
      const t = 1 - this.pulseTimer / 1.4;
      const s = 1 + t * 18;
      this.pulseRing.scale.set(s, s, s);
      (this.pulseRing.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      if (this.pulseTimer <= 0) this.pulseRing.visible = false;
    }
  }

  // ==================== 19 CANONICAL 3D INTERIOR BUILDERS ====================

  private buildUndercity(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const brickTex = this.track(createBrickOrStoneTexture('#524036', '#3d3029', '#231c18', 6, 4, 4, 2, this.maxAniso));
    const floorTex = this.track(createBrickOrStoneTexture('#36363d', '#2d2d33', '#18181b', 4, 4, 5, 5, this.maxAniso));
    const wallMat = this.mat({ map: brickTex, roughness: 0.92 });
    const floorMat = this.mat({ map: floorTex, roughness: 0.9 });
    const ceilMat = this.mat({ color: 0x262220, roughness: 0.95 });
    const woodMat = this.mat({ color: 0x5c3a21, roughness: 0.78 });
    this.buildRoomShell(root, 20, 22, 4.8, floorMat, wallMat, ceilMat, woodMat, cx, cz, fy);

    // Colonial vaulted brick arches
    for (const az of [-6, 0, 6]) {
      this.box(root, 1.4, 4.6, 1.2, wallMat, cx - 8.8, fy + 2.3, cz + az, true);
      this.box(root, 1.4, 4.6, 1.2, wallMat, cx + 8.8, fy + 2.3, cz + az, true);
      this.box(root, 19.0, 0.7, 1.2, wallMat, cx, fy + 4.35, cz + az);
    }
    this.addTableWithChairs(root, cx - 2.6, fy, cz - 2.0, 3.6, 1.6, woodMat, this.mat({ color: 0x3b2a1c, roughness: 0.85 }));
    this.addEchoPedestal(root, cx, fy, cz - 7.8, 0x38bdf8, 1.1, 'Sphinx Sanctuary Echo');
    const signTex = this.track(createBoardOrSignTexture('THE UNDERCITY', 'THIRD FAMILY SANCTUARY', '#0f172a', '#38bdf8', '#e0f2fe', '#7dd3fc', 512, 160, this.maxAniso));
    const board = this.box(root, 4.8, 1.5, 0.14, this.mat({ map: signTex, roughness: 0.4 }), cx, fy + 2.9, cz - 10.7);
    void board;
    root.add(new THREE.HemisphereLight(0x6495c4, 0x1e2028, 0.72));
    const l1 = new THREE.PointLight(0x38bdf8, 2.8, 22, 1.4);
    l1.position.set(cx, fy + 3.6, cz - 6.5);
    const l2 = new THREE.PointLight(0xf59e0b, 1.8, 18, 1.5);
    l2.position.set(cx - 2.6, fy + 3.2, cz + 2);
    root.add(l1, l2);
  }

  private buildGlassTowerMemoryLab(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const floorTex = this.track(createTiledInteriorTexture('#1e293b', '#172030', '#0f172a', 4, 6, 6, this.maxAniso));
    const floorMat = this.mat({ map: floorTex, roughness: 0.25, metalness: 0.35 });
    const wallMat = this.mat({ color: 0x1e2a3a, roughness: 0.45, metalness: 0.45 });
    const ceilMat = this.mat({ color: 0x0f172a, roughness: 0.5 });
    const steelMat = this.mat({ color: 0x475569, roughness: 0.3, metalness: 0.78 });
    this.buildRoomShell(root, 20, 18, 4.8, floorMat, wallMat, ceilMat, steelMat, cx, cz, fy);
    this.addVistaWindow(root, cx, fy + 2.6, cz - 8.75, 14, 3.0, 'night_city');

    // Containment Chamber glass pods (Memory Lab)
    const glassMat = this.mat({ color: 0x60a5fa, emissive: 0x1d4ed8, emissiveIntensity: 0.55, transparent: true, opacity: 0.45, roughness: 0.1 });
    for (const px of [-6.2, -3.1, 3.1, 6.2]) {
      this.cyl(root, 0.95, 1.0, 0.35, 14, steelMat, cx + px, fy + 0.18, cz - 4.2, true);
      this.cyl(root, 0.85, 0.85, 2.8, 14, glassMat, cx + px, fy + 1.75, cz - 4.2);
      this.cyl(root, 0.95, 0.95, 0.3, 14, steelMat, cx + px, fy + 3.25, cz - 4.2);
    }
    this.addProp(root, 'memory_console', 'Inspect Extraction Log', 'Nyota Memory Lab', 'Unlisted Floor 55 logs confirm Echo Stones are being drained to power memory erasure.', cx, cz - 2.6, 2.6);
    this.box(root, 4.4, 1.05, 1.2, steelMat, cx, fy + 0.52, cz - 1.2, true);
    this.addEchoPedestal(root, cx, fy, cz - 6.2, 0x60a5fa, 1.15, 'Memory Lab Echo');

    root.add(new THREE.HemisphereLight(0x60a5fa, 0x0f172a, 0.78));
    const l1 = new THREE.PointLight(0x60a5fa, 3.0, 22, 1.4);
    l1.position.set(cx, fy + 3.8, cz - 3.0);
    root.add(l1);
  }

  private buildOldKiberaClinic(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const tileTex = this.track(createTiledInteriorTexture('#d6d3c9', '#c7c3b8', '#78716c', 4, 5, 4, this.maxAniso));
    const floorMat = this.mat({ map: tileTex, roughness: 0.78 });
    const wallMat = this.mat({ color: 0xe3dfd5, roughness: 0.88 });
    const ceilMat = this.mat({ color: 0xd6d1c6, roughness: 0.9 });
    const metalMat = this.mat({ color: 0x64748b, roughness: 0.45, metalness: 0.55 });
    const sheetMat = this.mat({ color: 0x94a3b8, roughness: 0.9 });
    this.buildRoomShell(root, 18, 14, 3.8, floorMat, wallMat, ceilMat, metalMat, cx, cz, fy);

    // Aging clinic beds + filing cabinet of lost records
    for (const bx of [-5.8, -1.8, 2.2]) {
      this.box(root, 1.5, 0.55, 2.6, metalMat, cx + bx, fy + 0.28, cz - 3.6, true);
      this.box(root, 1.42, 0.22, 2.45, sheetMat, cx + bx, fy + 0.65, cz - 3.6);
    }
    this.box(root, 1.4, 2.2, 0.7, metalMat, cx + 6.8, fy + 1.1, cz - 5.6, true);
    this.addProp(root, 'lost_records', 'Check Clinic Filing Cabinet', 'Lost Records', 'Pages covering Juma’s mother’s admission have been carefully torn away.', cx + 6.2, cz - 4.4, 2.6);
    this.addEchoPedestal(root, cx - 2.0, fy, cz + 0.5, 0xf472b6, 0.95, 'Foundation Echo Stone');

    root.add(new THREE.HemisphereLight(0xfef3c7, 0x57534e, 0.82));
    const l1 = new THREE.PointLight(0xfde68a, 2.2, 18, 1.4);
    l1.position.set(cx, fy + 3.2, cz - 1.5);
    root.add(l1);
  }

  private buildLiberationSafehouse(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const woodTex = this.track(createWoodPlankTexture('#6b4d32', '#47311e', 4, 4, this.maxAniso));
    const floorMat = this.mat({ map: woodTex, roughness: 0.82 });
    const wallMat = this.mat({ color: 0x374151, roughness: 0.9 });
    const ceilMat = this.mat({ color: 0x262f3b, roughness: 0.92 });
    const greenMat = this.mat({ color: 0x059669, roughness: 0.7 });
    this.buildRoomShell(root, 18, 14, 3.9, floorMat, wallMat, ceilMat, greenMat, cx, cz, fy);

    this.addTableWithChairs(root, cx - 1.0, fy, cz - 1.0, 4.4, 2.0, this.mat({ color: 0x7c5332, roughness: 0.72 }), this.mat({ color: 0x1f2937, roughness: 0.85 }));
    const boardTex = this.track(createBoardOrSignTexture('LIBERATION FRONT', 'STOP THE SILENCER COUP', '#064e3b', '#10b981', '#ecfdf5', '#6ee7b7', 512, 180, this.maxAniso));
    this.box(root, 5.2, 1.8, 0.14, this.mat({ map: boardTex, roughness: 0.5 }), cx, fy + 2.2, cz - 6.7);
    this.box(root, 1.8, 1.0, 1.2, this.mat({ color: 0x4b5563, roughness: 0.78 }), cx - 6.8, fy + 0.5, cz - 4.2, true);
    this.box(root, 1.6, 0.9, 1.1, this.mat({ color: 0x785432, roughness: 0.85 }), cx + 6.6, fy + 0.45, cz + 2.4, true);
    this.addEchoPedestal(root, cx + 5.6, fy, cz - 4.2, 0x10b981, 0.95, 'Resistance Broadcast Echo');

    root.add(new THREE.HemisphereLight(0xa7f3d0, 0x1f2937, 0.78));
    const l1 = new THREE.PointLight(0xfde68a, 2.5, 18, 1.4);
    l1.position.set(cx - 1.0, fy + 3.1, cz - 1.0);
    root.add(l1);
  }

  private buildKitosGarage(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const floorTex = this.track(createTiledInteriorTexture('#52525b', '#44444c', '#27272a', 3, 5, 4, this.maxAniso));
    const floorMat = this.mat({ map: floorTex, roughness: 0.85 });
    const wallMat = this.mat({ color: 0x3f4752, roughness: 0.78 });
    const ceilMat = this.mat({ color: 0x272c34, roughness: 0.85 });
    const amberMat = this.mat({ color: 0xf59e0b, roughness: 0.5, metalness: 0.35 });
    this.buildRoomShell(root, 20, 16, 5.4, floorMat, wallMat, ceilMat, amberMat, cx, cz, fy);

    // Parked project car chassis on bay pad
    const carMat = this.mat({ color: 0xd97706, roughness: 0.38, metalness: 0.45 });
    const tireMat = this.mat({ color: 0x18181b, roughness: 0.9 });
    this.box(root, 2.1, 0.95, 4.4, carMat, cx - 3.8, fy + 0.75, cz - 1.2, true);
    this.box(root, 1.85, 0.75, 2.1, carMat, cx - 3.8, fy + 1.55, cz - 1.0);
    for (const [wx, wz] of [[-4.9, -2.6], [-2.7, -2.6], [-4.9, 0.2], [-2.7, 0.2]]) {
      this.cyl(root, 0.38, 0.38, 0.26, 12, tireMat, cx + wx, fy + 0.38, cz + wz);
    }
    // Tool bench + Echo crystal mount
    this.box(root, 4.2, 0.95, 1.0, this.mat({ color: 0x475569, roughness: 0.5, metalness: 0.6 }), cx + 4.8, fy + 0.48, cz - 6.4, true);
    this.addEchoPedestal(root, cx + 4.8, fy, cz - 4.0, 0xf59e0b, 1.0, 'Kito’s Workbench Echo');
    const signTex = this.track(createBoardOrSignTexture('KITO’S GARAGE', 'ENTERPRISE DISTRICT · MATATU & ECHO BAY', '#1e293b', '#f59e0b', '#fef3c7', '#fbbf24', 512, 150, this.maxAniso));
    this.box(root, 5.4, 1.5, 0.14, this.mat({ map: signTex, roughness: 0.4 }), cx, fy + 3.4, cz - 7.75);

    root.add(new THREE.HemisphereLight(0xfffbeb, 0x334155, 0.85));
    const l1 = new THREE.PointLight(0xfde68a, 2.8, 22, 1.35);
    l1.position.set(cx - 2.0, fy + 4.6, cz);
    root.add(l1);
  }

  private buildWanjiruHouse(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const woodTex = this.track(createWoodPlankTexture('#8c6239', '#5a3d20', 5, 4, this.maxAniso));
    const floorMat = this.mat({ map: woodTex, roughness: 0.78 });
    const wallMat = this.mat({ color: 0xede2cb, roughness: 0.9 });
    const ceilMat = this.mat({ color: 0xf4eee0, roughness: 0.92 });
    const trimMat = this.mat({ color: 0x6b3f22, roughness: 0.75 });
    const rugMat = this.mat({ color: 0x9b2c2c, roughness: 0.92 });
    this.buildRoomShell(root, 22, 18, 3.8, floorMat, wallMat, ceilMat, trimMat, cx, cz, fy);

    // Living room center (sofa + rug + table)
    this.box(root, 5.2, 0.04, 3.6, rugMat, cx, fy + 0.02, cz + 2.2);
    this.box(root, 3.2, 0.85, 1.1, this.mat({ color: 0x4b5563, roughness: 0.88 }), cx, fy + 0.42, cz + 3.6, true);
    this.box(root, 1.8, 0.46, 1.0, trimMat, cx, fy + 0.23, cz + 1.8, true);

    // Partition walls dividing Study (back-left), Bedroom (right), and Basement Alcove (back-center)
    this.box(root, 0.28, 3.8, 7.6, wallMat, cx - 3.6, fy + 1.9, cz - 5.2, true);
    this.box(root, 0.28, 3.8, 7.6, wallMat, cx + 3.6, fy + 1.9, cz - 5.2, true);

    // David's Study (back-left): desk, shelves, locked safe
    this.box(root, 2.8, 0.82, 1.2, trimMat, cx - 7.4, fy + 0.41, cz - 6.8, true);
    this.box(root, 0.95, 1.15, 0.85, this.mat({ color: 0x27272a, roughness: 0.4, metalness: 0.8 }), cx - 9.4, fy + 0.58, cz - 7.6, true);
    this.addProp(root, 'david_safe', 'Inspect David’s Locked Safe', 'David’s Study', 'Inside: David Wanjiru’s journal tracking Nyota Corporation’s memory-gap sites.', cx - 8.4, cz - 6.2, 2.6);

    // Childhood Bedroom (back-right): bed + desk
    this.box(root, 2.2, 0.55, 3.0, this.mat({ color: 0x3b82f6, roughness: 0.9 }), cx + 7.4, fy + 0.28, cz - 6.4, true);

    // Hidden Basement Echo Chamber (back-center)
    this.addEchoPedestal(root, cx, fy, cz - 6.6, 0x38bdf8, 1.15, 'Basement Echo Stone');
    this.addVistaWindow(root, cx - 10.75, fy + 2.1, cz + 2.2, 3.6, 1.8, 'lake_nakuru', Math.PI * 0.5);

    root.add(new THREE.HemisphereLight(0xfff7ed, 0x785432, 0.88));
    const l1 = new THREE.PointLight(0xfde68a, 2.4, 22, 1.35);
    l1.position.set(cx, fy + 3.2, cz + 1.5);
    const l2 = new THREE.PointLight(0x38bdf8, 2.2, 14, 1.4);
    l2.position.set(cx, fy + 2.8, cz - 6.2);
    root.add(l1, l2);
  }

  private buildOldQuarryChamber(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const rockTex = this.track(createBrickOrStoneTexture('#57534e', '#44403c', '#292524', 5, 4, 4, 2, this.maxAniso));
    const wallMat = this.mat({ map: rockTex, roughness: 0.95 });
    const floorMat = this.mat({ color: 0x3f3c38, roughness: 0.94 });
    const ceilMat = this.mat({ color: 0x292524, roughness: 0.98 });
    this.buildRoomShell(root, 22, 20, 7.2, floorMat, wallMat, ceilMat, wallMat, cx, cz, fy);

    // Waterfall curtain & mossy reflecting pool
    const wfMat = this.mat({ color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 0.55, transparent: true, opacity: 0.72, roughness: 0.15 });
    this.box(root, 6.2, 6.8, 0.35, wfMat, cx, fy + 3.4, cz - 9.4);
    const pool = new THREE.Mesh(this.track(new THREE.CircleGeometry(4.6, 24)), wfMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(cx, fy + 0.08, cz - 5.2);
    root.add(pool);
    this.animatedWater = pool;

    // Stone altar holding Mji Accord records
    this.box(root, 3.8, 1.0, 1.8, this.mat({ color: 0x6b7280, roughness: 0.85 }), cx, fy + 0.5, cz - 1.2, true);
    this.addProp(root, 'mji_accord_altar', 'Inspect Mji Accord Altar', 'Hidden Chamber', 'Ancient glyphs naming the Three Founding Families—awaiting Naisiae’s translation.', cx, cz + 0.4, 2.8);
    this.addEchoPedestal(root, cx, fy, cz - 3.6, 0x38bdf8, 1.2, 'David’s Quarry Stone');

    root.add(new THREE.HemisphereLight(0x7dd3fc, 0x292524, 0.72));
    const l1 = new THREE.PointLight(0x38bdf8, 3.2, 26, 1.3);
    l1.position.set(cx, fy + 4.8, cz - 4.5);
    root.add(l1);
  }

  private buildSchoolClassroom(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const floorTex = this.track(createTiledInteriorTexture('#c9bfa8', '#b8ae96', '#78716c', 4, 5, 4, this.maxAniso));
    const wallMat = this.mat({ color: 0xeadfc8, roughness: 0.9 });
    const woodMat = this.mat({ color: 0x7c5332, roughness: 0.78 });
    this.buildRoomShell(root, 18, 14, 4.0, this.mat({ map: floorTex, roughness: 0.85 }), wallMat, this.mat({ color: 0xf5f5f4, roughness: 0.92 }), woodMat, cx, cz, fy);

    const boardTex = this.track(createBoardOrSignTexture('ST. MARY’S HISTORY', 'THE THIRD FAMILY & THE RIFT — MR. OTIENO', '#14532d', '#713f12', '#f0fdf4', '#bbf7d0', 512, 180, this.maxAniso));
    this.box(root, 6.2, 2.1, 0.14, this.mat({ map: boardTex, roughness: 0.75 }), cx, fy + 2.2, cz - 6.7);
    this.box(root, 2.6, 0.82, 1.1, woodMat, cx, fy + 0.41, cz - 4.4, true);

    for (const rx of [-4.6, 0, 4.6]) {
      for (const rz of [-0.5, 2.5]) {
        this.box(root, 2.2, 0.72, 0.9, woodMat, cx + rx, fy + 0.36, cz + rz, true);
      }
    }
    this.addVistaWindow(root, cx - 8.75, fy + 2.2, cz - 1, 5.2, 1.9, 'lake_nakuru', Math.PI * 0.5);
    this.addEchoPedestal(root, cx + 6.2, fy, cz - 4.8, 0xfacc15, 0.9, 'Old Classroom Echo');

    root.add(new THREE.HemisphereLight(0xfefce8, 0x713f12, 0.9));
    const l1 = new THREE.PointLight(0xfffbeb, 2.2, 20, 1.4);
    l1.position.set(cx, fy + 3.4, cz);
    root.add(l1);
  }

  private buildLakeViewHotel(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const floorTex = this.track(createWoodPlankTexture('#71482b', '#4d301b', 5, 4, this.maxAniso));
    const creamMat = this.mat({ color: 0xf2e7d2, roughness: 0.85 });
    const slateMat = this.mat({ color: 0x3b4e5a, roughness: 0.65 });
    this.buildRoomShell(root, 18, 15, 4.4, this.mat({ map: floorTex, roughness: 0.72 }), creamMat, creamMat, slateMat, cx, cz, fy);
    this.addVistaWindow(root, cx, fy + 2.3, cz - 7.25, 11.2, 2.6, 'lake_nakuru');
    this.box(root, 4.6, 1.08, 1.1, slateMat, cx - 4.5, fy + 0.54, cz - 2.0, true);
    this.addTableWithChairs(root, cx + 3.2, fy, cz + 0.6, 2.4, 2.4, this.mat({ color: 0x7c5332, roughness: 0.72 }), this.mat({ color: 0xc29b6d, roughness: 0.88 }));
    this.addEchoPedestal(root, cx + 5.6, fy, cz - 4.8, 0xf472b6, 0.92, 'Veranda Meeting Echo');

    root.add(new THREE.HemisphereLight(0xe0f2fe, 0x785432, 0.88));
    const l1 = new THREE.PointLight(0xfde68a, 2.5, 22, 1.35);
    l1.position.set(cx, fy + 3.6, cz);
    root.add(l1);
  }

  private buildDrillSiteCave(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const rockTex = this.track(createBrickOrStoneTexture('#5f4332', '#473124', '#2c1e16', 5, 4, 4, 2, this.maxAniso));
    const steelMat = this.mat({ color: 0x475569, metalness: 0.72, roughness: 0.4 });
    this.buildRoomShell(root, 18, 16, 5.8, this.mat({ color: 0x3b2c23, roughness: 0.96 }), this.mat({ map: rockTex, roughness: 0.95 }), this.mat({ color: 0x261c17, roughness: 0.98 }), steelMat, cx, cz, fy);
    this.cyl(root, 1.6, 2.0, 5.2, 12, steelMat, cx - 4.6, fy + 2.6, cz - 4.2, true);
    this.box(root, 2.4, 0.65, 1.1, this.mat({ color: 0x7c5332, roughness: 0.85 }), cx + 4.8, fy + 0.32, cz - 4.8, true);
    this.addEchoPedestal(root, cx, fy, cz - 5.2, 0x38bdf8, 1.1, 'Stabilizer Seam Echo');
    root.add(new THREE.HemisphereLight(0xf97316, 0x1c1917, 0.65));
    const l1 = new THREE.PointLight(0x38bdf8, 2.6, 18, 1.4);
    l1.position.set(cx, fy + 3.4, cz - 4.6);
    const l2 = new THREE.PointLight(0xfb923c, 2.0, 14, 1.5);
    l2.position.set(cx + 4.2, fy + 2.8, cz - 3.6);
    root.add(l1, l2);
  }

  private buildCaveOfWhispers(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const basaltTex = this.track(createBrickOrStoneTexture('#2f2f37', '#232329', '#141418', 5, 4, 4, 2, this.maxAniso));
    const wallMat = this.mat({ map: basaltTex, roughness: 0.94 });
    this.buildRoomShell(root, 20, 20, 6.8, this.mat({ color: 0x1e1b18, roughness: 0.96 }), wallMat, this.mat({ color: 0x121216, roughness: 0.98 }), wallMat, cx, cz, fy);
    const glyphMat = this.mat({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.9, roughness: 0.4 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = cx + Math.cos(a) * 6.0;
      const pz = cz - 1.5 + Math.sin(a) * 5.8;
      this.cyl(root, 0.48, 0.62, 4.4, 6, wallMat, px, fy + 2.2, pz, true);
      this.box(root, 0.35, 1.4, 0.12, glyphMat, px, fy + 2.2, pz + 0.45);
    }
    this.addEchoPedestal(root, cx, fy, cz - 1.5, 0x38bdf8, 1.3, 'Whispering Monolith');
    root.add(new THREE.HemisphereLight(0x38bdf8, 0x1c1917, 0.58));
    const l1 = new THREE.PointLight(0x38bdf8, 3.4, 24, 1.3);
    l1.position.set(cx, fy + 4.4, cz - 1.5);
    root.add(l1);
  }

  private buildHermitage(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const stoneTex = this.track(createBrickOrStoneTexture('#6b6560', '#524e4a', '#2e2b29', 5, 4, 3, 2, this.maxAniso));
    const wallMat = this.mat({ map: stoneTex, roughness: 0.94 });
    const woodMat = this.mat({ color: 0x5c3d24, roughness: 0.85 });
    this.buildRoomShell(root, 14, 13, 4.0, this.mat({ color: 0x44403c, roughness: 0.94 }), wallMat, woodMat, woodMat, cx, cz, fy);
    this.addVistaWindow(root, cx, fy + 2.1, cz - 6.25, 4.4, 1.8, 'alpine_snow');
    // Warm stone hearth
    this.emberMat = this.mat({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.5 });
    this.box(root, 2.2, 0.65, 1.2, wallMat, cx - 4.4, fy + 0.32, cz - 3.6, true);
    this.cyl(root, 0.45, 0.6, 0.4, 8, this.emberMat, cx - 4.4, fy + 0.72, cz - 3.6);
    this.addEchoPedestal(root, cx + 2.0, fy, cz - 2.4, 0x93c5fd, 1.0, 'Keeper’s Hearth Echo');
    root.add(new THREE.HemisphereLight(0x93c5fd, 0x44403c, 0.78));
    const l1 = new THREE.PointLight(0xfb923c, 2.8, 16, 1.35);
    l1.position.set(cx - 4.2, fy + 2.2, cz - 3.4);
    const l2 = new THREE.PointLight(0x60a5fa, 1.8, 14, 1.4);
    l2.position.set(cx + 2.0, fy + 2.6, cz - 2.4);
    root.add(l1, l2);
  }

  private buildNyotaFacility(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const floorTex = this.track(createTiledInteriorTexture('#334155', '#293548', '#0f172a', 4, 6, 5, this.maxAniso));
    const steelMat = this.mat({ color: 0x475569, metalness: 0.72, roughness: 0.36 });
    const wallMat = this.mat({ color: 0x1e293b, metalness: 0.48, roughness: 0.55 });
    this.buildRoomShell(root, 22, 18, 5.4, this.mat({ map: floorTex, roughness: 0.48 }), wallMat, this.mat({ color: 0x0f172a, roughness: 0.65 }), steelMat, cx, cz, fy);
    // Holding cell bars (Nala Mbele)
    for (let i = -3; i <= 3; i++) {
      this.cyl(root, 0.06, 0.06, 3.6, 6, steelMat, cx - 6.5 + i * 0.65, fy + 1.8, cz - 3.5);
    }
    this.box(root, 4.4, 0.5, 1.6, this.mat({ color: 0x64748b, roughness: 0.75 }), cx - 6.5, fy + 0.25, cz - 6.2, true);
    // Silencer conduit bore
    this.cyl(root, 1.8, 2.2, 5.2, 12, this.mat({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.85, roughness: 0.2 }), cx + 4.8, fy + 2.6, cz - 5.2, true);
    this.addProp(root, 'facility_silencer_log', 'Inspect Silencer Conduit', 'Nyota Mining Facility', 'Energy from extracted Echo Stones is routed toward Bandari export crates and the Silencer.', cx + 4.8, cz - 2.4, 2.8);
    this.addEchoPedestal(root, cx, fy, cz - 5.6, 0x60a5fa, 1.1, 'Facility Core Echo');
    root.add(new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.74));
    const l1 = new THREE.PointLight(0x38bdf8, 3.2, 24, 1.35);
    l1.position.set(cx + 3.2, fy + 4.2, cz - 4.0);
    root.add(l1);
  }

  private buildHeartOfMountain(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const stoneMat = this.mat({ color: 0x1e293b, roughness: 0.85 });
    const snowMat = this.mat({ color: 0xdbeafe, roughness: 0.7 });
    this.buildRoomShell(root, 24, 24, 9.5, stoneMat, stoneMat, this.mat({ color: 0x0f172a, roughness: 0.9 }), snowMat, cx, cz, fy);
    this.addVistaWindow(root, cx, fy + 4.4, cz - 11.75, 16, 4.2, 'alpine_snow');
    // Concentric altar rings
    const ring1 = this.cyl(root, 5.6, 6.2, 0.45, 24, this.mat({ color: 0x334155, roughness: 0.6 }), cx, fy + 0.22, cz - 2.0);
    void ring1;
    this.addEchoPedestal(root, cx, fy + 0.4, cz - 2.0, 0x38bdf8, 2.2, 'Touch the Heart of the Mountain');
    root.add(new THREE.HemisphereLight(0x60a5fa, 0x0f172a, 0.82));
    const l1 = new THREE.PointLight(0x38bdf8, 4.5, 34, 1.15);
    l1.position.set(cx, fy + 5.6, cz - 2.0);
    root.add(l1);
  }

  private buildHollowBaobab(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const barkTex = this.track(createBrickOrStoneTexture('#6b523d', '#543f2f', '#36271d', 5, 4, 4, 3, this.maxAniso));
    const barkMat = this.mat({ map: barkTex, roughness: 0.96 });
    const floorMat = this.mat({ color: 0x4d3a2a, roughness: 0.96 });
    this.buildRoomShell(root, 18, 18, 8.4, floorMat, barkMat, this.mat({ color: 0x3a2d20, roughness: 0.98 }), barkMat, cx, cz, fy);
    // Root ribs rising along walls
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.cyl(root, 0.5, 0.85, 7.6, 6, barkMat, cx + Math.cos(a) * 7.6, fy + 3.8, cz + Math.sin(a) * 7.6);
    }
    this.addEchoPedestal(root, cx, fy, cz - 1.4, 0xfbbf24, 1.85, 'The Baobab Sundering Stone');
    root.add(new THREE.HemisphereLight(0xfde68a, 0x36271d, 0.78));
    const l1 = new THREE.PointLight(0x60a5fa, 3.6, 26, 1.25);
    l1.position.set(cx, fy + 4.8, cz - 1.4);
    root.add(l1);
  }

  private buildIslandSanctuary(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const stoneTex = this.track(createBrickOrStoneTexture('#7c877c', '#636d63', '#3b423b', 4, 4, 4, 2, this.maxAniso));
    const wallMat = this.mat({ map: stoneTex, roughness: 0.9 });
    this.buildRoomShell(root, 20, 20, 7.4, this.mat({ color: 0x566253, roughness: 0.92 }), wallMat, this.mat({ color: 0x3c5263, roughness: 0.85 }), wallMat, cx, cz, fy);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      this.cyl(root, 0.65, 0.78, 6.2, 8, wallMat, cx + Math.cos(a) * 6.5, fy + 3.1, cz - 1.2 + Math.sin(a) * 6.2, true);
    }
    this.addEchoPedestal(root, cx, fy, cz - 1.2, 0x38bdf8, 1.45, 'Keepers’ Testament');
    root.add(new THREE.HemisphereLight(0x7dd3fc, 0x3f4e3f, 0.82));
    const l1 = new THREE.PointLight(0x38bdf8, 3.0, 24, 1.3);
    l1.position.set(cx, fy + 4.4, cz - 1.2);
    root.add(l1);
  }

  private buildDrownedCityHall(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const floorTex = this.track(createTiledInteriorTexture('#0e7490', '#155e75', '#083344', 4, 6, 6, this.maxAniso));
    const wallMat = this.mat({ color: 0x164e63, roughness: 0.7 });
    this.buildRoomShell(root, 22, 22, 7.2, this.mat({ map: floorTex, roughness: 0.45 }), wallMat, this.mat({ color: 0x083344, roughness: 0.6 }), wallMat, cx, cz, fy);
    this.addVistaWindow(root, cx, fy + 3.2, cz - 10.75, 14, 3.6, 'drowned_sea');
    const water = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(21, 21)),
      this.mat({ color: 0x2dd4bf, transparent: true, opacity: 0.16, roughness: 0.1 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(cx, fy + 0.08, cz);
    root.add(water);
    this.animatedWater = water;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.box(root, 1.2, 6.6, 1.2, wallMat, cx + Math.cos(a) * 7.6, fy + 3.3, cz - 0.8 + Math.sin(a) * 7.2, true);
    }
    this.addEchoPedestal(root, cx, fy, cz - 0.8, 0x2dd4bf, 1.65, 'Drowned Stronghold Echo');
    root.add(new THREE.HemisphereLight(0x2dd4bf, 0x083344, 0.78));
    const l1 = new THREE.PointLight(0x2dd4bf, 3.6, 26, 1.25);
    l1.position.set(cx, fy + 4.8, cz - 0.8);
    root.add(l1);
  }

  private buildOldFortTunnels(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const coralTex = this.track(createBrickOrStoneTexture('#b8a388', '#9e886c', '#63533f', 5, 4, 4, 2, this.maxAniso));
    const wallMat = this.mat({ map: coralTex, roughness: 0.94 });
    const woodMat = this.mat({ color: 0x5c3820, roughness: 0.82 });
    this.buildRoomShell(root, 22, 18, 5.0, this.mat({ color: 0x7d6c56, roughness: 0.95 }), wallMat, wallMat, woodMat, cx, cz, fy);
    this.addVistaWindow(root, cx + 10.75, fy + 2.6, cz - 2.0, 4.4, 2.0, 'coastal_port', -Math.PI * 0.5);
    this.addTableWithChairs(root, cx - 2.0, fy, cz - 2.0, 4.2, 1.8, woodMat, this.mat({ color: 0x3b2618, roughness: 0.86 }));
    this.addProp(root, 'architect_plans', 'Inspect The Architect Plans', 'Old Fort Tunnels', 'Blueprints reveal “The Architect” is a Silencer tower aimed straight at Mji Mkuu.', cx - 2.0, cz - 0.2, 2.8);
    this.addEchoPedestal(root, cx - 6.8, fy, cz - 5.2, 0x14b8a6, 1.05, 'Escape Tunnel Echo');
    root.add(new THREE.HemisphereLight(0xfef3c7, 0x5c4a35, 0.78));
    const l1 = new THREE.PointLight(0xf59e0b, 2.8, 22, 1.35);
    l1.position.set(cx - 2.0, fy + 3.8, cz - 2.0);
    root.add(l1);
  }

  private buildTestamentShrine(root: THREE.Group, cx: number, fy: number, cz: number): void {
    const basaltTex = this.track(createBrickOrStoneTexture('#27272a', '#1c1c1f', '#09090b', 5, 4, 4, 2, this.maxAniso));
    const wallMat = this.mat({ map: basaltTex, roughness: 0.88 });
    this.buildRoomShell(root, 20, 20, 7.2, this.mat({ color: 0x18181b, roughness: 0.94 }), wallMat, this.mat({ color: 0x09090b, roughness: 0.98 }), wallMat, cx, cz, fy);
    this.addVistaWindow(root, cx, fy + 3.8, cz - 9.75, 10, 3.0, 'ash_dusk');
    for (const ox of [-5.2, 5.2]) {
      this.box(root, 1.1, 5.8, 1.1, wallMat, cx + ox, fy + 2.9, cz - 3.6, true);
    }
    this.addEchoPedestal(root, cx, fy, cz - 2.6, 0xf3b444, 1.75, 'The Witness Stone Altar');
    root.add(new THREE.HemisphereLight(0xf3b444, 0x18181b, 0.62));
    const l1 = new THREE.PointLight(0xf3b444, 3.8, 26, 1.2);
    l1.position.set(cx, fy + 4.8, cz - 2.6);
    root.add(l1);
  }
}
