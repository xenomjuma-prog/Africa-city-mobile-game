import * as THREE from 'three';
import { CollisionSystem } from '../physics/CollisionSystem';
import { surfaceHeightAt } from '../player/PlayerController';
import type { TrainStationDoorEvent } from '../transport/RailwaySystem';
import type { DistrictId, GraphicsQuality, NearbyInteraction, TimePeriod } from '../types';
import { getSharedFabricBumpTexture, getSharedSkinBumpTexture } from '../world/ProceduralTextures';
import {
  createCrowdHandGeometry,
  createCrowdHeadGeometry,
  createCrowdLimbGeometry,
  createCrowdPelvisGeometry,
  createCrowdShoeGeometry,
  createCrowdTorsoGeometry,
  createOrganicAfroGeometry,
} from '../player/HumanoidGeometry';
import {
  AMBIENT_NPC_CATALOG,
  type AmbientIdleStyle,
  type AmbientNpcProfile,
  type AmbientWalkStyle,
  type PublicHubCategory,
} from './AmbientNpcCatalog';
import {
  BUILDING_PORTALS,
  DISTANT_CROWD_ANCHORS,
  EXTRA_SOUND_ZONES,
  PEDESTRIAN_ROUTES,
  PUBLIC_BENCHES,
  PUBLIC_HUBS,
  PUBLIC_QUEUES,
  SOCIAL_CLUSTERS,
  type BenchSpot,
  type BuildingPortalSpot,
  type DistantCrowdAnchor,
  type PedestrianRoute,
  type PublicHubDef,
  type QueueSpot,
  type SocialClusterSpot,
} from './PublicSpaceCatalog';

export type CrowdSoundProfile = PublicHubDef['soundProfile'];

export interface VehicleObstacle {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  radius: number;
}

export interface StoryNpcObstacle {
  x: number;
  z: number;
}

export interface CrowdAudioSample {
  soundProfile: CrowdSoundProfile;
  crowdIntensity: number;
  nearbyCount: number;
  hub: PublicHubCategory;
}

export interface CrowdStats {
  totalProfiles: number;
  activeSimulated: number;
  pooledRigsActive: number;
  pooledRigsCapacity: number;
  instancedActiveCount: number;
  distantCrowdCount: number;
  indoorsCount: number;
  seatedCount: number;
  queuedCount: number;
}

export interface CrowdUpdateContext {
  streamedDistricts?: readonly DistrictId[];
  vehicles?: readonly VehicleObstacle[];
  storyNpcs?: readonly StoryNpcObstacle[];
  isPlayerDriving?: boolean;
  playerSpeed?: number;
}

type AgentBehaviour =
  | 'walk_route'
  | 'wait_crossing'
  | 'cross_road'
  | 'walk_to_bench'
  | 'sit_bench'
  | 'walk_to_queue'
  | 'queue'
  | 'walk_to_cluster'
  | 'cluster'
  | 'walk_to_portal'
  | 'inside_building';

type RigAnimState = 'idle' | 'walk' | 'sit' | 'talk' | 'queue' | 'cheer';

interface QualityBudget {
  maxPooled: number;
  poolRadius: number;
  maxActive: number;
  maxDistant: number;
}

const QUALITY_BUDGETS: Record<GraphicsQuality, QualityBudget> = {
  low: { maxPooled: 10, poolRadius: 30, maxActive: 84, maxDistant: 48 },
  medium: { maxPooled: 16, poolRadius: 40, maxActive: 136, maxDistant: 88 },
  high: { maxPooled: 24, poolRadius: 52, maxActive: 196, maxDistant: 124 },
};

const PERIOD_DENSITY: Record<TimePeriod, number> = {
  Morning: 0.92,
  Afternoon: 1.0,
  Evening: 0.95,
  Night: 0.5,
};

const MAX_INSTANCES = 360;
const POOL_HYSTERESIS_M = 6;
const ALL_DISTRICTS: readonly DistrictId[] = [
  'cbd',
  'residential',
  'commercial',
  'industrial',
  'suburban',
  'coastal',
  'westlands',
  'upper_hill',
  'eastlands',
  'university_north',
];

// Distant silhouette color palettes (cached hex numbers to avoid allocations)
const DISTANT_PALETTES: Record<DistantCrowdAnchor['palette'], { tops: number[]; pants: number[]; hair: number[] }> = {
  stadium: {
    tops: [0x15803d, 0xeab308, 0xdc2626, 0x1d4ed8, 0xf8fafc, 0x059669, 0xf59e0b],
    pants: [0x1e293b, 0x0f172a, 0x334155, 0x27272a],
    hair: [0x15110e, 0x1e1814, 0xdc2626, 0x15803d, 0xeab308],
  },
  market: {
    tops: [0xb45309, 0x0f766e, 0x991b1b, 0x0369a1, 0x6d28d9, 0xd97706, 0x166534],
    pants: [0x1c1917, 0x27272a, 0x334155, 0x475569],
    hair: [0x15110e, 0xd97706, 0x0d9488, 0xbe123c, 0x1e1814],
  },
  beach: {
    tops: [0x38bdf8, 0xfacc15, 0xfb7185, 0x2dd4bf, 0xf97316, 0xf8fafc, 0xa3e635],
    pants: [0xcbb89d, 0x64748b, 0x0284c7, 0xd6c7ae],
    hair: [0x15110e, 0x29201a, 0x1e1814, 0xf8fafc],
  },
  university: {
    tops: [0x2563eb, 0x0f766e, 0x7c3aed, 0xe2e8f0, 0xd97706, 0x334155, 0xe11d48],
    pants: [0x1e293b, 0x0f172a, 0x475569, 0x27272a],
    hair: [0x15110e, 0x1c1714, 0x241c17],
  },
  cbd: {
    tops: [0xf1f5f9, 0x1e293b, 0x1e3a5f, 0x0f766e, 0x312e81, 0xcbd5e1],
    pants: [0x0f172a, 0x1e293b, 0x27272a],
    hair: [0x15110e, 0x1c1714],
  },
  terminal: {
    tops: [0xd97706, 0x0284c7, 0x334155, 0x15803d, 0xfacc15, 0xe2e8f0, 0xdc2626],
    pants: [0x1e293b, 0x1c1917, 0x334155, 0x475569],
    hair: [0x15110e, 0x1c1714, 0x0f4c5c],
  },
  mall: {
    tops: [0xbe185d, 0x0d9488, 0xf8fafc, 0x2563eb, 0xea580c, 0x7c3aed, 0x334155],
    pants: [0x1e293b, 0x334155, 0xcbb89d, 0x0f172a],
    hair: [0x15110e, 0x1e1814, 0xbe123c, 0xd97706],
  },
};

const DISTANT_SKIN_HEX = [0x3d2316, 0x4f2f1d, 0x5c3723, 0x6c422a, 0x7d4e33, 0x8d5b3e];

// Module-scoped scratch objects for ZERO per-frame allocations
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _colOut = { x: 0, z: 0, hitNormalX: 0, hitNormalZ: 0 };

function angleLerp(cur: number, target: number, t: number): number {
  let d = ((target - cur + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return cur + d * t;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function hash01(seed: number): number {
  let x = (seed * 374761393 + 668265263) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/**
 * One shared BufferGeometry + shared invariant material set used by every pooled
 * articulated ambient NPC rig (allocated once, disposed once).
 */
class SharedNpcAssets {
  public readonly shadowGeo: THREE.PlaneGeometry;
  public readonly pelvisGeo: THREE.BufferGeometry;
  public readonly torsoGeo: THREE.BufferGeometry;
  public readonly collarGeo: THREE.BufferGeometry;
  public readonly apronGeo: THREE.BoxGeometry;
  public readonly vestGeo: THREE.BufferGeometry;
  public readonly neckGeo: THREE.CylinderGeometry;
  public readonly headGeo: THREE.BufferGeometry;
  public readonly eyeGeo: THREE.SphereGeometry;
  public readonly glassesGeo: THREE.BoxGeometry;
  public readonly mustacheGeo: THREE.CapsuleGeometry;
  public readonly beardGeo: THREE.SphereGeometry;

  public readonly fadeGeo: THREE.SphereGeometry;
  public readonly shortCropGeo: THREE.SphereGeometry;
  public readonly afroGeo: THREE.BufferGeometry;
  public readonly locsBackGeo: THREE.CapsuleGeometry;
  public readonly bunGeo: THREE.SphereGeometry;
  public readonly headwrapGeo: THREE.CylinderGeometry;
  public readonly headwrapKnotGeo: THREE.SphereGeometry;
  public readonly capDomeGeo: THREE.SphereGeometry;
  public readonly capBrimGeo: THREE.CylinderGeometry;

  public readonly upperArmGeo: THREE.BufferGeometry;
  public readonly foreArmGeo: THREE.BufferGeometry;
  public readonly handGeo: THREE.BufferGeometry;
  public readonly thighGeo: THREE.BufferGeometry;
  public readonly shinGeo: THREE.BufferGeometry;
  public readonly shoeGeo: THREE.BufferGeometry;

  public readonly briefcaseGeo: THREE.BoxGeometry;
  public readonly bagGeo: THREE.BoxGeometry;
  public readonly backpackGeo: THREE.BoxGeometry;
  public readonly suitcaseGeo: THREE.BoxGeometry;
  public readonly trayGeo: THREE.CylinderGeometry;
  public readonly basketGeo: THREE.CylinderGeometry;

  public readonly eyeMat: THREE.MeshStandardMaterial;
  public readonly glassesMat: THREE.MeshStandardMaterial;
  public readonly shadowMat: THREE.MeshBasicMaterial;

  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(contactShadowTex: THREE.Texture) {
    const t = <T extends { dispose: () => void }>(x: T): T => {
      this.disposables.push(x);
      return x;
    };

    this.shadowGeo = t(new THREE.PlaneGeometry(0.92, 0.92));
    this.shadowGeo.rotateX(-Math.PI / 2);

    this.pelvisGeo = t(createCrowdPelvisGeometry());
    this.torsoGeo = t(createCrowdTorsoGeometry());
    this.collarGeo = t(new THREE.TorusGeometry(0.072, 0.015, 6, 12));
    this.collarGeo.rotateX(Math.PI / 2);
    this.apronGeo = t(new THREE.BoxGeometry(0.30, 0.50, 0.025));
    const vestG = createCrowdTorsoGeometry();
    vestG.scale(1.055, 0.88, 1.06);
    this.vestGeo = t(vestG);
    this.neckGeo = t(new THREE.CylinderGeometry(0.050, 0.062, 0.11, 10));
    this.headGeo = t(createCrowdHeadGeometry());
    this.eyeGeo = t(new THREE.SphereGeometry(0.012, 6, 5));
    this.glassesGeo = t(new THREE.BoxGeometry(0.145, 0.032, 0.018));
    this.mustacheGeo = t(new THREE.CapsuleGeometry(0.008, 0.044, 3, 6));
    this.mustacheGeo.rotateZ(Math.PI / 2);
    this.beardGeo = t(new THREE.SphereGeometry(0.078, 10, 7, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52));
    this.beardGeo.scale(0.95, 0.85, 1.02);

    this.fadeGeo = t(new THREE.SphereGeometry(0.098, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.46));
    this.fadeGeo.scale(0.90, 1.18, 1.08);
    this.shortCropGeo = t(new THREE.SphereGeometry(0.102, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54));
    this.shortCropGeo.scale(0.91, 1.18, 1.10);
    this.afroGeo = t(createOrganicAfroGeometry(0.132, 14, 10));
    this.locsBackGeo = t(new THREE.CapsuleGeometry(0.078, 0.14, 4, 8));
    this.locsBackGeo.scale(1.18, 1.0, 0.65);
    this.bunGeo = t(new THREE.SphereGeometry(0.058, 9, 7));
    this.headwrapGeo = t(new THREE.CylinderGeometry(0.105, 0.108, 0.105, 12));
    this.headwrapGeo.scale(0.92, 1.0, 1.08);
    this.headwrapKnotGeo = t(new THREE.SphereGeometry(0.045, 8, 6));
    this.capDomeGeo = t(new THREE.SphereGeometry(0.104, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.52));
    this.capDomeGeo.scale(0.92, 1.15, 1.08);
    this.capBrimGeo = t(new THREE.CylinderGeometry(0.088, 0.092, 0.014, 10, 1, false, -0.85, 1.7));

    this.upperArmGeo = t(createCrowdLimbGeometry(0.275, 0.056, 0.050, 0.041, 0.42, 10));
    this.foreArmGeo = t(createCrowdLimbGeometry(0.245, 0.041, 0.043, 0.028, 0.25, 10));
    this.handGeo = t(createCrowdHandGeometry());

    this.thighGeo = t(createCrowdLimbGeometry(0.40, 0.084, 0.079, 0.059, 0.36, 10));
    this.shinGeo = t(createCrowdLimbGeometry(0.375, 0.058, 0.064, 0.046, 0.32, 10));
    this.shoeGeo = t(createCrowdShoeGeometry());

    this.briefcaseGeo = t(new THREE.BoxGeometry(0.08, 0.27, 0.35));
    this.bagGeo = t(new THREE.BoxGeometry(0.14, 0.29, 0.25));
    this.backpackGeo = t(new THREE.BoxGeometry(0.27, 0.35, 0.135));
    this.suitcaseGeo = t(new THREE.BoxGeometry(0.18, 0.41, 0.29));
    this.trayGeo = t(new THREE.CylinderGeometry(0.195, 0.175, 0.028, 10));
    this.basketGeo = t(new THREE.CylinderGeometry(0.175, 0.125, 0.22, 10));

    this.eyeMat = t(new THREE.MeshStandardMaterial({ color: 0x0e0c0b, roughness: 0.12, metalness: 0.18 }));
    this.glassesMat = t(new THREE.MeshStandardMaterial({ color: 0x111f2a, roughness: 0.08, metalness: 0.82 }));
    this.shadowMat = t(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}

/**
 * Lightweight articulated humanoid rig recycled across nearby ambient NPCs.
 * Re-skinning mutates ONLY material colors, scales, and mesh visibility flags.
 */
class PooledNpcRig {
  public readonly root = new THREE.Group();
  public assignedAgentIndex = -1;

  private readonly body = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torsoGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftShoulder = new THREE.Group();
  private readonly leftElbow = new THREE.Group();
  private readonly rightShoulder = new THREE.Group();
  private readonly rightElbow = new THREE.Group();
  private readonly leftHip = new THREE.Group();
  private readonly leftKnee = new THREE.Group();
  private readonly rightHip = new THREE.Group();
  private readonly rightKnee = new THREE.Group();

  private readonly torsoMesh: THREE.Mesh;
  private readonly collarMesh: THREE.Mesh;
  private readonly apronMesh: THREE.Mesh;
  private readonly vestMesh: THREE.Mesh;
  private readonly glassesMesh: THREE.Mesh;
  private readonly mustacheMesh: THREE.Mesh;
  private readonly beardMesh: THREE.Mesh;

  private readonly hairFade: THREE.Mesh;
  private readonly hairShort: THREE.Mesh;
  private readonly hairAfro: THREE.Mesh;
  private readonly hairLocsBack: THREE.Mesh;
  private readonly hairBun: THREE.Mesh;
  private readonly hairWrap: THREE.Mesh;
  private readonly hairWrapKnot: THREE.Mesh;
  private readonly hairCapDome: THREE.Mesh;
  private readonly hairCapBrim: THREE.Mesh;

  private readonly propBriefcase: THREE.Mesh;
  private readonly propBag: THREE.Mesh;
  private readonly propBackpack: THREE.Mesh;
  private readonly propSuitcase: THREE.Mesh;
  private readonly propTray: THREE.Mesh;
  private readonly propBasket: THREE.Mesh;

  private readonly skinMat: THREE.MeshStandardMaterial;
  private readonly topMat: THREE.MeshStandardMaterial;
  private readonly accentMat: THREE.MeshStandardMaterial;
  private readonly pantsMat: THREE.MeshStandardMaterial;
  private readonly shoeMat: THREE.MeshStandardMaterial;
  private readonly hairMat: THREE.MeshStandardMaterial;
  private readonly hatWrapMat: THREE.MeshStandardMaterial;
  private readonly overlayMat: THREE.MeshStandardMaterial;
  private readonly propMat: THREE.MeshStandardMaterial;
  private readonly ownMaterials: THREE.Material[];

  private hasTrayProp = false;
  private hasRightHandProp = false;

  constructor(assets: SharedNpcAssets, enableShadows: boolean) {
    const fabricBump = getSharedFabricBumpTexture();
    const skinBump = getSharedSkinBumpTexture();
    this.skinMat = new THREE.MeshStandardMaterial({ roughness: 0.57, metalness: 0.025, bumpMap: skinBump, bumpScale: 0.0016 });
    this.topMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.03, bumpMap: fabricBump, bumpScale: 0.012 });
    this.accentMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.06 });
    this.pantsMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.02, bumpMap: fabricBump, bumpScale: 0.014 });
    this.shoeMat = new THREE.MeshStandardMaterial({ roughness: 0.52, metalness: 0.1 });
    this.hairMat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.03, bumpMap: fabricBump, bumpScale: 0.018 });
    this.hatWrapMat = new THREE.MeshStandardMaterial({ roughness: 0.76, metalness: 0.02, bumpMap: fabricBump, bumpScale: 0.012 });
    this.overlayMat = new THREE.MeshStandardMaterial({ roughness: 0.74, metalness: 0.04, bumpMap: fabricBump, bumpScale: 0.012 });
    this.propMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.18 });

    this.ownMaterials = [
      this.skinMat,
      this.topMat,
      this.accentMat,
      this.pantsMat,
      this.shoeMat,
      this.hairMat,
      this.hatWrapMat,
      this.overlayMat,
      this.propMat,
    ];

    const shadow = new THREE.Mesh(assets.shadowGeo, assets.shadowMat);
    shadow.position.y = 0.025;
    this.root.add(shadow);

    this.root.add(this.body);

    // Hips & pelvis (standing hip pivot at y = 0.795)
    this.hips.position.set(0, 0.795, 0);
    this.body.add(this.hips);
    const pelvis = new THREE.Mesh(assets.pelvisGeo, this.pantsMat);
    pelvis.position.y = 0.03;
    this.hips.add(pelvis);

    // Torso
    this.torsoGroup.position.set(0, 0.09, 0);
    this.hips.add(this.torsoGroup);

    this.torsoMesh = new THREE.Mesh(assets.torsoGeo, this.topMat);
    this.torsoMesh.position.y = 0.25;
    this.torsoMesh.castShadow = enableShadows;
    this.torsoGroup.add(this.torsoMesh);

    this.collarMesh = new THREE.Mesh(assets.collarGeo, this.accentMat);
    this.collarMesh.position.set(0, 0.495, 0);
    this.torsoGroup.add(this.collarMesh);

    this.apronMesh = new THREE.Mesh(assets.apronGeo, this.overlayMat);
    this.apronMesh.position.set(0, 0.14, 0.128);
    this.torsoGroup.add(this.apronMesh);

    this.vestMesh = new THREE.Mesh(assets.vestGeo, this.overlayMat);
    this.vestMesh.position.set(0, 0.25, 0);
    this.torsoGroup.add(this.vestMesh);

    this.propBackpack = new THREE.Mesh(assets.backpackGeo, this.propMat);
    this.propBackpack.position.set(0, 0.27, -0.165);
    this.torsoGroup.add(this.propBackpack);

    // Head (sculpted adult proportions ~7.5 heads tall)
    this.headGroup.position.set(0, 0.50, 0);
    this.torsoGroup.add(this.headGroup);
    const neck = new THREE.Mesh(assets.neckGeo, this.skinMat);
    neck.position.y = 0.045;
    this.headGroup.add(neck);

    const head = new THREE.Mesh(assets.headGeo, this.skinMat);
    head.position.y = 0.168;
    head.castShadow = enableShadows;
    this.headGroup.add(head);

    const eyeL = new THREE.Mesh(assets.eyeGeo, assets.eyeMat);
    eyeL.position.set(-0.039, 0.175, 0.101);
    const eyeR = new THREE.Mesh(assets.eyeGeo, assets.eyeMat);
    eyeR.position.set(0.039, 0.175, 0.101);
    this.headGroup.add(eyeL, eyeR);

    this.glassesMesh = new THREE.Mesh(assets.glassesGeo, assets.glassesMat);
    this.glassesMesh.position.set(0, 0.175, 0.120);
    this.headGroup.add(this.glassesMesh);

    this.mustacheMesh = new THREE.Mesh(assets.mustacheGeo, this.hairMat);
    this.mustacheMesh.position.set(0, 0.115, 0.108);
    this.headGroup.add(this.mustacheMesh);

    this.beardMesh = new THREE.Mesh(assets.beardGeo, this.hairMat);
    this.beardMesh.position.set(0, 0.118, 0.022);
    this.headGroup.add(this.beardMesh);

    // Hairstyles fitted to sculpted oval cranium
    this.hairFade = new THREE.Mesh(assets.fadeGeo, this.hairMat);
    this.hairFade.position.set(0, 0.205, -0.008);
    this.headGroup.add(this.hairFade);

    this.hairShort = new THREE.Mesh(assets.shortCropGeo, this.hairMat);
    this.hairShort.position.set(0, 0.202, -0.008);
    this.headGroup.add(this.hairShort);

    this.hairAfro = new THREE.Mesh(assets.afroGeo, this.hairMat);
    this.hairAfro.position.set(0, 0.238, -0.02);
    this.headGroup.add(this.hairAfro);

    this.hairLocsBack = new THREE.Mesh(assets.locsBackGeo, this.hairMat);
    this.hairLocsBack.position.set(0, 0.145, -0.095);
    this.headGroup.add(this.hairLocsBack);

    this.hairBun = new THREE.Mesh(assets.bunGeo, this.hairMat);
    this.hairBun.position.set(0, 0.312, -0.072);
    this.headGroup.add(this.hairBun);

    this.hairWrap = new THREE.Mesh(assets.headwrapGeo, this.hatWrapMat);
    this.hairWrap.position.set(0, 0.258, -0.012);
    this.hairWrap.rotation.x = -0.18;
    this.headGroup.add(this.hairWrap);

    this.hairWrapKnot = new THREE.Mesh(assets.headwrapKnotGeo, this.hatWrapMat);
    this.hairWrapKnot.position.set(0, 0.305, 0.048);
    this.headGroup.add(this.hairWrapKnot);

    this.hairCapDome = new THREE.Mesh(assets.capDomeGeo, this.hatWrapMat);
    this.hairCapDome.position.set(0, 0.206, -0.006);
    this.headGroup.add(this.hairCapDome);

    this.hairCapBrim = new THREE.Mesh(assets.capBrimGeo, this.hatWrapMat);
    this.hairCapBrim.position.set(0, 0.236, 0.088);
    this.hairCapBrim.rotation.x = 0.08;
    this.headGroup.add(this.hairCapBrim);

    // Arms joined cleanly to sculpted shoulder line
    this.leftShoulder.position.set(-0.215, 0.415, -0.004);
    this.torsoGroup.add(this.leftShoulder);
    const lUpper = new THREE.Mesh(assets.upperArmGeo, this.topMat);
    this.leftShoulder.add(lUpper);
    this.leftElbow.position.set(0, -0.265, 0);
    this.leftShoulder.add(this.leftElbow);
    const lFore = new THREE.Mesh(assets.foreArmGeo, this.skinMat);
    this.leftElbow.add(lFore);
    const lHand = new THREE.Mesh(assets.handGeo, this.skinMat);
    lHand.position.set(0, -0.240, 0);
    this.leftElbow.add(lHand);

    this.rightShoulder.position.set(0.215, 0.415, -0.004);
    this.torsoGroup.add(this.rightShoulder);
    const rUpper = new THREE.Mesh(assets.upperArmGeo, this.topMat);
    this.rightShoulder.add(rUpper);
    this.rightElbow.position.set(0, -0.265, 0);
    this.rightShoulder.add(this.rightElbow);
    const rFore = new THREE.Mesh(assets.foreArmGeo, this.skinMat);
    this.rightElbow.add(rFore);
    const rHand = new THREE.Mesh(assets.handGeo, this.skinMat);
    rHand.position.set(0, -0.240, 0);
    this.rightElbow.add(rHand);

    // Right-hand carried props
    this.propBriefcase = new THREE.Mesh(assets.briefcaseGeo, this.propMat);
    this.propBriefcase.position.set(0.04, -0.37, 0);
    this.rightElbow.add(this.propBriefcase);

    this.propBag = new THREE.Mesh(assets.bagGeo, this.propMat);
    this.propBag.position.set(0.05, -0.38, 0.02);
    this.rightElbow.add(this.propBag);

    this.propSuitcase = new THREE.Mesh(assets.suitcaseGeo, this.propMat);
    this.propSuitcase.position.set(0.09, -0.42, -0.02);
    this.rightElbow.add(this.propSuitcase);

    this.propTray = new THREE.Mesh(assets.trayGeo, this.propMat);
    this.propTray.position.set(0, -0.26, 0.14);
    this.propTray.rotation.x = Math.PI * 0.5;
    this.rightElbow.add(this.propTray);

    this.propBasket = new THREE.Mesh(assets.basketGeo, this.propMat);
    this.propBasket.position.set(0.07, -0.34, 0.03);
    this.rightElbow.add(this.propBasket);

    // Legs
    this.leftHip.position.set(-0.105, -0.01, 0);
    this.hips.add(this.leftHip);
    const lThigh = new THREE.Mesh(assets.thighGeo, this.pantsMat);
    lThigh.castShadow = enableShadows;
    this.leftHip.add(lThigh);
    this.leftKnee.position.set(0, -0.385, 0);
    this.leftHip.add(this.leftKnee);
    const lShin = new THREE.Mesh(assets.shinGeo, this.pantsMat);
    this.leftKnee.add(lShin);
    const lShoe = new THREE.Mesh(assets.shoeGeo, this.shoeMat);
    lShoe.position.set(0, -0.365, 0.045);
    this.leftKnee.add(lShoe);

    this.rightHip.position.set(0.105, -0.01, 0);
    this.hips.add(this.rightHip);
    const rThigh = new THREE.Mesh(assets.thighGeo, this.pantsMat);
    rThigh.castShadow = enableShadows;
    this.rightHip.add(rThigh);
    this.rightKnee.position.set(0, -0.385, 0);
    this.rightHip.add(this.rightKnee);
    const rShin = new THREE.Mesh(assets.shinGeo, this.pantsMat);
    this.rightKnee.add(rShin);
    const rShoe = new THREE.Mesh(assets.shoeGeo, this.shoeMat);
    rShoe.position.set(0, -0.365, 0.045);
    this.rightKnee.add(rShoe);

    this.root.visible = false;
  }

  applyProfile(p: AmbientNpcProfile): void {
    this.skinMat.color.set(p.skinColor);
    this.topMat.color.set(p.topColor);
    this.accentMat.color.set(p.accentColor);
    this.pantsMat.color.set(p.pantsColor);
    this.shoeMat.color.set(p.shoeColor);
    this.hairMat.color.set(p.hairColor);
    this.hatWrapMat.color.set(p.hairStyle === 'headwrap' ? p.headwrapColor : p.hatColor);
    this.overlayMat.color.set(p.hasVest ? p.vestColor : p.apronColor);
    this.propMat.color.set(p.propColor);

    this.body.scale.set(1, p.heightScale, 1);
    this.torsoMesh.scale.set(p.widthScale, 1, p.depthScale);
    this.collarMesh.scale.set(p.widthScale, 1, p.depthScale);
    this.vestMesh.scale.set(p.widthScale, 1, p.depthScale);
    this.apronMesh.scale.set(p.widthScale, 1, 1);
    const shoulderX = 0.196 * p.widthScale + 0.008;
    this.leftShoulder.position.x = -shoulderX;
    this.rightShoulder.position.x = shoulderX;

    this.apronMesh.visible = p.hasApron && !p.hasVest;
    this.vestMesh.visible = p.hasVest;
    this.glassesMesh.visible = p.hasGlasses;
    this.mustacheMesh.visible = p.faceHair === 'mustache' || p.faceHair === 'beard';
    this.beardMesh.visible = p.faceHair === 'beard';

    this.hairFade.visible = p.hairStyle === 'fade';
    this.hairShort.visible =
      p.hairStyle === 'short_crop' || p.hairStyle === 'locs' || p.hairStyle === 'bun';
    this.hairAfro.visible = p.hairStyle === 'afro';
    this.hairLocsBack.visible = p.hairStyle === 'locs';
    this.hairBun.visible = p.hairStyle === 'bun';
    this.hairWrap.visible = p.hairStyle === 'headwrap';
    this.hairWrapKnot.visible = p.hairStyle === 'headwrap';
    this.hairCapDome.visible = p.hairStyle === 'cap';
    this.hairCapBrim.visible = p.hairStyle === 'cap';

    this.propBriefcase.visible = p.propType === 'briefcase';
    this.propBag.visible = p.propType === 'shopping_bag';
    this.propBackpack.visible = p.propType === 'backpack';
    this.propSuitcase.visible = p.propType === 'suitcase';
    this.propTray.visible = p.propType === 'tray';
    this.propBasket.visible = p.propType === 'basket';
    this.hasTrayProp = p.propType === 'tray';
    this.hasRightHandProp =
      p.propType === 'briefcase' ||
      p.propType === 'shopping_bag' ||
      p.propType === 'suitcase' ||
      p.propType === 'basket';
  }

  animate(
    state: RigAnimState,
    walkStyle: AmbientWalkStyle,
    idleStyle: AmbientIdleStyle,
    phase: number,
    gesturePhase: number,
    speedNorm: number,
    waveTimer: number,
    lookYawOffset: number
  ): void {
    // Reset default torso & hip pose
    this.hips.position.set(0, 0.795, 0);
    this.hips.rotation.set(0, 0, 0);
    this.torsoGroup.rotation.set(0, 0, 0);
    this.headGroup.rotation.set(0, lookYawOffset, 0);

    if (state === 'sit') {
      // Relaxed seated posture flush on bench plank
      this.hips.position.set(0, 0.485, 0.04);
      this.torsoGroup.rotation.x = -0.08 + Math.sin(phase * 0.9) * 0.025;
      this.leftHip.rotation.set(-1.48, 0.06, 0);
      this.rightHip.rotation.set(-1.48, -0.06, 0);
      this.leftKnee.rotation.set(1.42, 0, 0);
      this.rightKnee.rotation.set(1.42, 0, 0);

      if (idleStyle === 'phone_check') {
        this.leftShoulder.rotation.set(-0.65, 0, 0.16);
        this.leftElbow.rotation.set(-0.95, 0, 0);
        this.rightShoulder.rotation.set(-0.68, 0, -0.16);
        this.rightElbow.rotation.set(-0.92, 0, 0);
        this.headGroup.rotation.x = 0.34;
      } else {
        this.leftShoulder.rotation.set(-0.42, 0, 0.08);
        this.leftElbow.rotation.set(-0.55, 0, 0);
        this.rightShoulder.rotation.set(-0.42, 0, -0.08);
        this.rightElbow.rotation.set(-0.55, 0, 0);
        this.headGroup.rotation.y = lookYawOffset + Math.sin(phase * 0.55) * 0.22;
      }
    } else if (state === 'walk') {
      const s = clamp(speedNorm, 0.25, 1.35);
      let strideAmp = 0.56 * s;
      let armAmp = 0.44 * s;
      let leanX = 0.06 * s;
      let swaggerZ = 0;

      if (walkStyle === 'brisk') {
        strideAmp = 0.68 * s;
        armAmp = 0.58 * s;
        leanX = 0.11 * s;
      } else if (walkStyle === 'confident') {
        strideAmp = 0.6 * s;
        armAmp = 0.52 * s;
        leanX = 0.02;
        swaggerZ = Math.sin(phase) * 0.045;
      } else if (walkStyle === 'stroll') {
        strideAmp = 0.42 * s;
        armAmp = 0.28 * s;
        leanX = 0.02;
      } else if (walkStyle === 'elderly') {
        strideAmp = 0.34 * s;
        armAmp = 0.22 * s;
        leanX = 0.16;
      }

      const sw = Math.sin(phase);
      const bob = Math.abs(Math.cos(phase)) * 0.042 * s;
      this.hips.position.y = 0.795 + bob;
      this.torsoGroup.rotation.x = leanX;
      this.torsoGroup.rotation.z = swaggerZ;
      this.torsoGroup.rotation.y = -sw * 0.08 * s;

      this.leftHip.rotation.set(sw * strideAmp, 0, 0);
      this.rightHip.rotation.set(-sw * strideAmp, 0, 0);
      this.leftKnee.rotation.set(Math.max(0, -sw) * 0.55 * s, 0, 0);
      this.rightKnee.rotation.set(Math.max(0, sw) * 0.55 * s, 0, 0);

      this.leftShoulder.rotation.set(-sw * armAmp, 0, 0.05);
      this.leftElbow.rotation.set(-0.18 - Math.max(0, sw) * 0.28, 0, 0);

      if (this.hasTrayProp) {
        this.rightShoulder.rotation.set(-0.35, 0, -0.06);
        this.rightElbow.rotation.set(-1.22, 0, 0);
      } else if (this.hasRightHandProp) {
        this.rightShoulder.rotation.set(sw * armAmp * 0.25, 0, -0.1);
        this.rightElbow.rotation.set(-0.08, 0, 0);
      } else {
        this.rightShoulder.rotation.set(sw * armAmp, 0, -0.05);
        this.rightElbow.rotation.set(-0.18 - Math.max(0, -sw) * 0.28, 0, 0);
      }
    } else if (state === 'cheer') {
      const bounce = Math.abs(Math.sin(gesturePhase * 2.4)) * 0.09;
      this.hips.position.y = 0.795 + bounce;
      this.leftHip.rotation.set(0, 0, 0.05);
      this.rightHip.rotation.set(0, 0, -0.05);
      this.leftKnee.rotation.set(bounce * 1.4, 0, 0);
      this.rightKnee.rotation.set(bounce * 1.4, 0, 0);
      const pump = Math.sin(gesturePhase * 2.4);
      this.leftShoulder.rotation.set(-2.55 + pump * 0.35, 0, 0.28);
      this.leftElbow.rotation.set(-0.25, 0, 0);
      this.rightShoulder.rotation.set(-2.45 - pump * 0.35, 0, -0.28);
      this.rightElbow.rotation.set(-0.28, 0, 0);
      this.headGroup.rotation.x = -0.14 + pump * 0.08;
    } else if (state === 'talk') {
      const breathe = Math.sin(phase * 1.4) * 0.012;
      this.hips.position.y = 0.795 + breathe;
      this.leftHip.rotation.set(0.03, 0, 0.03);
      this.rightHip.rotation.set(-0.03, 0, -0.03);
      this.leftKnee.rotation.set(0, 0, 0);
      this.rightKnee.rotation.set(0, 0, 0);

      const g1 = Math.sin(gesturePhase * 2.1);
      const g2 = Math.cos(gesturePhase * 1.6);
      this.torsoGroup.rotation.y = g2 * 0.08;
      this.headGroup.rotation.x = Math.sin(gesturePhase * 2.8) * 0.09;
      this.headGroup.rotation.y = lookYawOffset + g2 * 0.14;

      this.leftShoulder.rotation.set(-0.48 + g1 * 0.28, 0, 0.14);
      this.leftElbow.rotation.set(-0.78 + g2 * 0.28, 0, 0);
      if (this.hasTrayProp) {
        this.rightShoulder.rotation.set(-0.35, 0, -0.06);
        this.rightElbow.rotation.set(-1.22, 0, 0);
      } else {
        this.rightShoulder.rotation.set(-0.42 - g2 * 0.26, 0, -0.14);
        this.rightElbow.rotation.set(-0.72 + g1 * 0.25, 0, 0);
      }
    } else {
      // 'idle' and 'queue' with distinct idleStyle animations
      const shift = state === 'queue' ? Math.sin(phase * 0.65) * 0.035 : Math.sin(phase * 1.1) * 0.01;
      this.hips.position.y = 0.795 + Math.sin(phase * 1.5) * 0.008;
      this.hips.position.x = shift;
      this.leftHip.rotation.set(0, 0, 0.025);
      this.rightHip.rotation.set(0, 0, -0.025);
      this.leftKnee.rotation.set(0, 0, 0);
      this.rightKnee.rotation.set(0, 0, 0);

      if (idleStyle === 'phone_check') {
        this.leftShoulder.rotation.set(-0.58, 0, 0.22);
        this.leftElbow.rotation.set(-1.05, 0, 0);
        this.rightShoulder.rotation.set(-0.18, 0, -0.08);
        this.rightElbow.rotation.set(-0.35, 0, 0);
        this.headGroup.rotation.x = 0.36;
      } else if (idleStyle === 'vendor_call') {
        const beckon = Math.max(0, Math.sin(gesturePhase * 1.2));
        this.leftShoulder.rotation.set(-0.2 - beckon * 1.15, 0, 0.16);
        this.leftElbow.rotation.set(-0.35 - beckon * 0.55, 0, 0);
        this.rightShoulder.rotation.set(-0.28, 0, -0.1);
        this.rightElbow.rotation.set(-0.55, 0, 0);
        this.headGroup.rotation.y = lookYawOffset + Math.sin(phase * 0.8) * 0.28;
      } else if (idleStyle === 'look_around') {
        this.leftShoulder.rotation.set(0.02, 0, 0.06);
        this.leftElbow.rotation.set(-0.12, 0, 0);
        this.rightShoulder.rotation.set(-0.02, 0, -0.06);
        this.rightElbow.rotation.set(-0.12, 0, 0);
        this.headGroup.rotation.y = lookYawOffset + Math.sin(phase * 0.6) * 0.42;
      } else {
        this.leftShoulder.rotation.set(Math.sin(phase * 0.9) * 0.04, 0, 0.06);
        this.leftElbow.rotation.set(-0.16, 0, 0);
        this.rightShoulder.rotation.set(-Math.sin(phase * 0.9) * 0.04, 0, -0.06);
        this.rightElbow.rotation.set(-0.16, 0, 0);
      }

      if (this.hasTrayProp) {
        this.rightShoulder.rotation.set(-0.32, 0, -0.06);
        this.rightElbow.rotation.set(-1.24, 0, 0);
      }
    }

    // Friendly wave override when greeting player
    if (waveTimer > 0 && state !== 'cheer') {
      const w = Math.sin(waveTimer * 12);
      this.leftShoulder.rotation.set(-2.35, 0, 0.35 + w * 0.2);
      this.leftElbow.rotation.set(-0.45 + w * 0.25, 0, 0);
    }
  }

  dispose(): void {
    for (const m of this.ownMaterials) m.dispose();
  }
}

interface AmbientAgent {
  index: number;
  profile: AmbientNpcProfile;
  active: boolean;
  isInside: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  targetYaw: number;
  speed: number;
  behaviour: AgentBehaviour;
  stateTimer: number;
  phase: number;
  gesturePhase: number;
  accumDt: number;
  waveTimer: number;
  waveCooldown: number;
  lookYawOffset: number;
  distSqToPlayer: number;
  rigSlot: number; // -1 if instanced

  // Activity reservations
  routeIdx: number;
  wpIndex: number;
  routeDir: 1 | -1;
  benchIdx: number;
  benchSeat: 0 | 1;
  queueIdx: number;
  clusterIdx: number;
  clusterSlot: number;
  portalIdx: number;
  goalX: number;
  goalZ: number;
  seatY: number;

  // Cached colors for fast instanced batching (zero parsing per frame)
  skinColorHex: number;
  topColorHex: number;
  pantsColorHex: number;
  hairColorHex: number;
}

interface QueueRuntime {
  spot: QueueSpot;
  members: number[]; // ordered agent indices (0 = front of line)
  serviceTimer: number;
}

interface DistantSlotRuntime {
  anchor: DistantCrowdAnchor;
  topHex: number;
  pantsHex: number;
  skinHex: number;
  hairHex: number;
  heightScale: number;
  phaseOffset: number;
}

/**
 * Scalable metropolitan crowd simulation for Mji Mkuu:
 * - 420 unique ambient NPC profiles across 12 busy public spaces & 6 districts
 * - ~80-156 active simulated NPCs in loaded districts (quality-scaled)
 * - Distance-pooled shared-geometry articulated rigs near the player (zero GC)
 * - 5 InstancedMesh draw calls for mid/far simulated NPCs + 134 distant crowd silhouettes
 * - Time-sliced updates, road crossing yielding, bench sitting, queues, group talks,
 *   building portals, player/vehicle reactions, daily schedules, and district streaming cleanup.
 */
export class CrowdPopulationSystem {
  public readonly group = new THREE.Group();

  private readonly assets: SharedNpcAssets;
  private readonly pool: PooledNpcRig[] = [];
  private readonly agents: AmbientAgent[] = [];
  private readonly benchSeats: Array<[number, number]> = [];
  private readonly queues: QueueRuntime[] = [];
  private readonly clusterMembers: number[][] = [];
  private readonly distantSlots: DistantSlotRuntime[] = [];

  // Lookup tables by hub and by district for fast activity picking
  private readonly routesByHub = new Map<PublicHubCategory, number[]>();
  private readonly benchesByHub = new Map<PublicHubCategory, number[]>();
  private readonly queuesByHub = new Map<PublicHubCategory, number[]>();
  private readonly clustersByHub = new Map<PublicHubCategory, number[]>();
  private readonly portalsByHub = new Map<PublicHubCategory, number[]>();
  private readonly routesByDistrict = new Map<DistrictId, number[]>();

  // 5 shared InstancedMesh batches for Tier B (far active NPCs) + Tier C (distant crowds)
  private readonly instShadow: THREE.InstancedMesh;
  private readonly instLegs: THREE.InstancedMesh;
  private readonly instTorso: THREE.InstancedMesh;
  private readonly instHead: THREE.InstancedMesh;
  private readonly instHair: THREE.InstancedMesh;
  private readonly instDisposables: Array<{ dispose: () => void }> = [];

  private quality: GraphicsQuality = 'medium';
  private lastPeriod: TimePeriod = 'Morning';
  private streamedSet = new Set<DistrictId>(ALL_DISTRICTS);
  private lastStreamKey = '';
  private frameCounter = 0;
  private rosterTimer = 0;
  private elapsedSec = 0;

  // Reusable scratch arrays for selection & sorting (zero GC)
  private readonly candidateRigAgents: number[] = [];
  private readonly activeScratch: number[] = [];

  // Snapshot counters for stats/verification
  private statActive = 0;
  private statPooled = 0;
  private statInstancedActive = 0;
  private statDistant = 0;
  private statIndoors = 0;
  private statSeated = 0;
  private statQueued = 0;

  private lastInstCount = -1;
  private instanceColorDirty = true;
  private talkingAgentIdx = -1;

  constructor(contactShadowTex: THREE.Texture, enableShadows: boolean) {
    this.group.name = 'MjiMkuuCrowdPopulation';
    this.assets = new SharedNpcAssets(contactShadowTex);

    // Build shared pooled articulated rigs (max high budget = 24; activated up to quality cap)
    const maxCap = QUALITY_BUDGETS.high.maxPooled;
    for (let i = 0; i < maxCap; i++) {
      // Enable shadow casting only on the closest 8 rigs to stay silky smooth on Mali-G57
      const rig = new PooledNpcRig(this.assets, enableShadows && i < 8);
      this.pool.push(rig);
      this.group.add(rig.root);
    }

    // Build 5 InstancedMesh batches for Tier B & Tier C crowds
    const trackInst = <T extends { dispose: () => void }>(item: T): T => {
      this.instDisposables.push(item);
      return item;
    };
    const instShadowGeo = trackInst(new THREE.PlaneGeometry(0.88, 0.88));
    instShadowGeo.rotateX(-Math.PI / 2);
    const instLegsGeo = trackInst(new THREE.BoxGeometry(0.31, 0.78, 0.19));
    instLegsGeo.translate(0, 0.39, 0);
    const instTorsoGeo = trackInst(new THREE.BoxGeometry(0.42, 0.56, 0.23));
    instTorsoGeo.translate(0, 1.06, 0);
    const instHeadGeo = trackInst(new THREE.SphereGeometry(0.15, 7, 5));
    instHeadGeo.translate(0, 1.49, 0);
    const instHairGeo = trackInst(new THREE.SphereGeometry(0.168, 7, 5));
    instHairGeo.translate(0, 1.575, 0);

    const instShadowMat = trackInst(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      })
    );
    const instBodyMat = trackInst(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.02 })
    );
    const instSkinMat = trackInst(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0.02 })
    );

    this.instShadow = new THREE.InstancedMesh(instShadowGeo, instShadowMat, MAX_INSTANCES);
    this.instLegs = new THREE.InstancedMesh(instLegsGeo, instBodyMat, MAX_INSTANCES);
    this.instTorso = new THREE.InstancedMesh(instTorsoGeo, instBodyMat, MAX_INSTANCES);
    this.instHead = new THREE.InstancedMesh(instHeadGeo, instSkinMat, MAX_INSTANCES);
    this.instHair = new THREE.InstancedMesh(instHairGeo, instBodyMat, MAX_INSTANCES);

    for (const im of [this.instShadow, this.instLegs, this.instTorso, this.instHead, this.instHair]) {
      im.frustumCulled = false;
      im.castShadow = false;
      im.receiveShadow = false;
      im.count = 0;
      this.group.add(im);
    }

    // Index public spaces
    PUBLIC_BENCHES.forEach((b, idx) => {
      this.benchSeats.push([-1, -1]);
      const arr = this.benchesByHub.get(b.hub) ?? [];
      arr.push(idx);
      this.benchesByHub.set(b.hub, arr);
    });
    PUBLIC_QUEUES.forEach((q, idx) => {
      this.queues.push({ spot: q, members: [], serviceTimer: q.serviceIntervalSec * (0.4 + hash01(idx + 7) * 0.6) });
      const arr = this.queuesByHub.get(q.hub) ?? [];
      arr.push(idx);
      this.queuesByHub.set(q.hub, arr);
    });
    SOCIAL_CLUSTERS.forEach((c, idx) => {
      this.clusterMembers.push([]);
      const arr = this.clustersByHub.get(c.hub) ?? [];
      arr.push(idx);
      this.clustersByHub.set(c.hub, arr);
    });
    BUILDING_PORTALS.forEach((p, idx) => {
      const arr = this.portalsByHub.get(p.hub) ?? [];
      arr.push(idx);
      this.portalsByHub.set(p.hub, arr);
    });
    PEDESTRIAN_ROUTES.forEach((r, idx) => {
      const hArr = this.routesByHub.get(r.hub) ?? [];
      hArr.push(idx);
      this.routesByHub.set(r.hub, hArr);
      const dArr = this.routesByDistrict.get(r.districtId) ?? [];
      dArr.push(idx);
      this.routesByDistrict.set(r.districtId, dArr);
    });

    // Pre-compute deterministic colors for all 134 distant crowd anchors
    DISTANT_CROWD_ANCHORS.forEach((anchor, i) => {
      const pal = DISTANT_PALETTES[anchor.palette];
      this.distantSlots.push({
        anchor,
        topHex: pal.tops[Math.floor(hash01(i * 13 + 3) * pal.tops.length)],
        pantsHex: pal.pants[Math.floor(hash01(i * 17 + 5) * pal.pants.length)],
        skinHex: DISTANT_SKIN_HEX[Math.floor(hash01(i * 19 + 11) * DISTANT_SKIN_HEX.length)],
        hairHex: pal.hair[Math.floor(hash01(i * 23 + 17) * pal.hair.length)],
        heightScale: 0.91 + hash01(i * 29 + 2) * 0.16,
        phaseOffset: hash01(i * 31 + 9) * Math.PI * 2,
      });
    });

    // Initialize all 420 unique ambient NPC agents
    for (let i = 0; i < AMBIENT_NPC_CATALOG.length; i++) {
      const p = AMBIENT_NPC_CATALOG[i];
      const hubDef = PUBLIC_HUBS.find((h) => h.id === p.homeHub) ?? PUBLIC_HUBS[0];
      const startX = hubDef.center.x;
      const startZ = hubDef.center.z;

      _color.set(p.skinColor);
      const skinColorHex = _color.getHex();
      _color.set(p.topColor);
      const topColorHex = _color.getHex();
      _color.set(p.pantsColor);
      const pantsColorHex = _color.getHex();
      _color.set(p.hairStyle === 'headwrap' ? p.headwrapColor : p.hairStyle === 'cap' ? p.hatColor : p.hairColor);
      const hairColorHex = _color.getHex();

      this.agents.push({
        index: i,
        profile: p,
        active: false,
        isInside: false,
        x: startX,
        y: surfaceHeightAt(startX, startZ),
        z: startZ,
        yaw: hash01(i * 7 + 1) * Math.PI * 2,
        targetYaw: 0,
        speed: p.baseSpeed,
        behaviour: 'walk_route',
        stateTimer: 10 + hash01(i * 11 + 4) * 20,
        phase: hash01(i * 5 + 2) * Math.PI * 2,
        gesturePhase: hash01(i * 9 + 6) * Math.PI * 2,
        accumDt: 0,
        waveTimer: 0,
        waveCooldown: 0,
        lookYawOffset: 0,
        distSqToPlayer: 999999,
        rigSlot: -1,
        routeIdx: 0,
        wpIndex: 0,
        routeDir: i % 2 === 0 ? 1 : -1,
        benchIdx: -1,
        benchSeat: 0,
        queueIdx: -1,
        clusterIdx: -1,
        clusterSlot: 0,
        portalIdx: -1,
        goalX: startX,
        goalZ: startZ,
        seatY: 0,
        skinColorHex,
        topColorHex,
        pantsColorHex,
        hairColorHex,
      });
    }

    // Seed initial active roster around CBD spawn
    this.recomputeActiveRoster('Morning', 0, 0, true);
  }

  applyQuality(quality: GraphicsQuality): void {
    if (this.quality === quality) return;
    this.quality = quality;
    const budget = QUALITY_BUDGETS[quality];
    // Immediately release any pooled rig above the new quality cap
    for (let s = budget.maxPooled; s < this.pool.length; s++) {
      this.releaseRigSlot(s);
    }
    this.rosterTimer = 0; // force roster rebalance next update
  }

  getStats(): CrowdStats {
    return {
      totalProfiles: this.agents.length,
      activeSimulated: this.statActive,
      pooledRigsActive: this.statPooled,
      pooledRigsCapacity: QUALITY_BUDGETS[this.quality].maxPooled,
      instancedActiveCount: this.statInstancedActive,
      distantCrowdCount: this.statDistant,
      indoorsCount: this.statIndoors,
      seatedCount: this.statSeated,
      queuedCount: this.statQueued,
    };
  }

  setTalkingAgent(agentIdx: number): void {
    this.talkingAgentIdx = agentIdx;
  }

  getAgentPosition(agentIdx: number, out: THREE.Vector3): THREE.Vector3 | null {
    const a = this.agents[agentIdx];
    if (!a || !a.active || a.isInside) return null;
    out.set(a.x, a.y, a.z);
    return out;
  }

  findNearestInteractableAgent(playerPos: THREE.Vector3, maxRange = 3.8): NearbyInteraction | null {
    let best: AmbientAgent | null = null;
    let bestDistSq = maxRange * maxRange;
    for (let s = 0; s < this.pool.length; s++) {
      const idx = this.pool[s].assignedAgentIndex;
      if (idx < 0) continue;
      const a = this.agents[idx];
      if (!a || !a.active || a.isInside) continue;
      const dx = a.x - playerPos.x;
      const dz = a.z - playerPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = a;
      }
    }
    if (!best) return null;
    return {
      kind: 'npc',
      id: best.profile.id,
      label: `Talk to ${best.profile.name}`,
      sublabel: best.profile.occupationLabel,
      distance: Math.sqrt(bestDistSq),
    };
  }

  sampleLocalCrowdAudio(x: number, z: number, period: TimePeriod): CrowdAudioSample {
    let bestProfile: CrowdSoundProfile = 'cbd';
    let bestHub: PublicHubCategory = 'cbd_streets';
    let bestScore = Infinity;

    for (const ez of EXTRA_SOUND_ZONES) {
      const d = Math.hypot(x - ez.x, z - ez.z);
      if (d < ez.radius) {
        const norm = d / ez.radius;
        if (norm < bestScore) {
          bestScore = norm;
          bestProfile = ez.soundProfile;
          bestHub = ez.hub;
        }
      }
    }

    for (const h of PUBLIC_HUBS) {
      const d = Math.hypot(x - h.center.x, z - h.center.z);
      const norm = d / Math.max(1, h.radius);
      if (norm < bestScore) {
        bestScore = norm;
        bestProfile = h.soundProfile;
        bestHub = h.id;
      }
    }

    // Count nearby active outdoor agents within 38m (radiusSq = 1444)
    let nearby = 0;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (!a.active || a.isInside) continue;
      const dx = a.x - x;
      const dz = a.z - z;
      if (dx * dx + dz * dz < 1444) nearby++;
    }

    // Add distant stadium crowd presence when near stadium during Afternoon/Evening
    let distantBoost = 0;
    if (bestHub === 'stadium' && bestScore < 1.35) {
      distantBoost = period === 'Evening' ? 0.42 : period === 'Afternoon' ? 0.34 : 0.1;
    } else if (bestHub === 'market' && bestScore < 1.1 && period !== 'Night') {
      distantBoost = 0.22;
    } else if (bestHub === 'beach' && bestScore < 1.2) {
      distantBoost = 0.18;
    }

    const densityBase = clamp(nearby / 18, 0, 1);
    const zoneFactor = bestScore < 1.2 ? clamp(1.15 - bestScore * 0.55, 0.25, 1) : 0.25;
    const periodFactor = period === 'Night' ? 0.52 : 1.0;
    const crowdIntensity = clamp((densityBase * 0.78 + distantBoost) * zoneFactor * periodFactor, 0.05, 1);

    return {
      soundProfile: bestProfile,
      crowdIntensity,
      nearbyCount: nearby,
      hub: bestHub,
    };
  }

  private releaseRigSlot(slot: number): void {
    const rig = this.pool[slot];
    if (!rig) return;
    if (rig.assignedAgentIndex >= 0) {
      const prev = this.agents[rig.assignedAgentIndex];
      if (prev) prev.rigSlot = -1;
      rig.assignedAgentIndex = -1;
      this.instanceColorDirty = true;
    }
    rig.root.visible = false;
  }

  private releaseAgentReservations(a: AmbientAgent): void {
    if (a.benchIdx >= 0) {
      const seats = this.benchSeats[a.benchIdx];
      if (seats && seats[a.benchSeat] === a.index) seats[a.benchSeat] = -1;
      a.benchIdx = -1;
    }
    if (a.queueIdx >= 0) {
      const q = this.queues[a.queueIdx];
      if (q) {
        const pos = q.members.indexOf(a.index);
        if (pos >= 0) q.members.splice(pos, 1);
      }
      a.queueIdx = -1;
    }
    if (a.clusterIdx >= 0) {
      const cm = this.clusterMembers[a.clusterIdx];
      if (cm) {
        const pos = cm.indexOf(a.index);
        if (pos >= 0) cm.splice(pos, 1);
      }
      a.clusterIdx = -1;
    }
    a.portalIdx = -1;
  }

  private deactivateAgent(a: AmbientAgent): void {
    if (a.rigSlot >= 0) {
      this.releaseRigSlot(a.rigSlot);
    }
    this.releaseAgentReservations(a);
    a.active = false;
    a.isInside = false;
    a.accumDt = 0;
  }

  /**
   * Checks anti-repetition: avoids placing two identical styleSignatures directly
   * adjacent on the same bench, queue back, or social conversation circle.
   */
  private hasSameSignature(agentIdx: number, otherIdx: number): boolean {
    if (otherIdx < 0) return false;
    return this.agents[agentIdx].profile.styleSignature === this.agents[otherIdx].profile.styleSignature;
  }

  private assignActivity(a: AmbientAgent, period: TimePeriod, snapImmediately: boolean): void {
    this.releaseAgentReservations(a);
    a.isInside = false;

    const hub = a.profile.homeHub;
    const slot = a.profile.schedule[period];
    const r = hash01(a.index * 97 + Math.floor(this.elapsedSec * 3.1) + this.frameCounter);

    // Choose activity weighted toward the agent's scheduled primary activity
    let desired = slot.primaryActivity;
    if (r > 0.56) {
      const roll = (r - 0.56) / 0.44;
      if (roll < 0.34) desired = 'walk';
      else if (roll < 0.52) desired = 'talk';
      else if (roll < 0.67) desired = 'bench';
      else if (roll < 0.80) desired = 'queue';
      else if (roll < 0.92) desired = 'building';
      else desired = slot.primaryActivity;
    }

    // 1. Bench sitting
    if (desired === 'bench') {
      const benches = this.benchesByHub.get(hub);
      if (benches && benches.length > 0) {
        const start = Math.floor(r * benches.length);
        for (let k = 0; k < benches.length; k++) {
          const bIdx = benches[(start + k) % benches.length];
          const spot: BenchSpot = PUBLIC_BENCHES[bIdx];
          if (spot.districtId !== a.profile.districtId || !this.streamedSet.has(spot.districtId)) continue;
          const seats = this.benchSeats[bIdx];
          for (let s = 0; s < spot.capacity; s++) {
            const seatNum = s as 0 | 1;
            const other = seats[seatNum === 0 ? 1 : 0];
            if (seats[seatNum] === -1 && !this.hasSameSignature(a.index, other)) {
              seats[seatNum] = a.index;
              a.benchIdx = bIdx;
              a.benchSeat = seatNum;
              const localX = spot.capacity === 1 ? 0 : seatNum === 0 ? -0.58 : 0.58;
              const cos = Math.cos(spot.yaw);
              const sin = Math.sin(spot.yaw);
              a.goalX = spot.x + cos * localX + sin * 0.08;
              a.goalZ = spot.z - sin * localX + cos * 0.08;
              a.targetYaw = spot.yaw;
              a.seatY = surfaceHeightAt(spot.x, spot.z);
              a.stateTimer = 20 + hash01(a.index + 53 + this.frameCounter) * 28;
              if (snapImmediately) {
                a.x = a.goalX;
                a.z = a.goalZ;
                a.y = a.seatY;
                a.yaw = spot.yaw;
                a.behaviour = 'sit_bench';
              } else {
                a.behaviour = 'walk_to_bench';
              }
              return;
            }
          }
        }
      }
    }

    // 2. Single-file public queues
    if (desired === 'queue') {
      const qs = this.queuesByHub.get(hub);
      if (qs && qs.length > 0) {
        const start = Math.floor(r * qs.length);
        for (let k = 0; k < qs.length; k++) {
          const qIdx = qs[(start + k) % qs.length];
          const qr = this.queues[qIdx];
          if (qr.spot.districtId !== a.profile.districtId || !this.streamedSet.has(qr.spot.districtId)) continue;
          if (qr.members.length < qr.spot.maxLength) {
            const prev = qr.members.length > 0 ? qr.members[qr.members.length - 1] : -1;
            if (!this.hasSameSignature(a.index, prev)) {
              const posInLine = qr.members.length;
              qr.members.push(a.index);
              a.queueIdx = qIdx;
              a.goalX = qr.spot.headX + qr.spot.dirX * posInLine * qr.spot.spacing;
              a.goalZ = qr.spot.headZ + qr.spot.dirZ * posInLine * qr.spot.spacing;
              a.targetYaw = qr.spot.faceYaw;
              a.stateTimer = 60;
              if (snapImmediately) {
                a.x = a.goalX;
                a.z = a.goalZ;
                a.y = surfaceHeightAt(a.x, a.z);
                a.yaw = qr.spot.faceYaw;
                a.behaviour = 'queue';
              } else {
                a.behaviour = 'walk_to_queue';
              }
              return;
            }
          }
        }
      }
    }

    // 3. Social cluster (talk / vendor / venue / cheer)
    if (desired === 'talk' || desired === 'vendor' || desired === 'venue' || desired === 'cheer') {
      const cs = this.clustersByHub.get(hub);
      if (cs && cs.length > 0) {
        const start = Math.floor(r * cs.length);
        for (let pass = 0; pass < 2; pass++) {
          for (let k = 0; k < cs.length; k++) {
            const cIdx = cs[(start + k) % cs.length];
            const spot: SocialClusterSpot = SOCIAL_CLUSTERS[cIdx];
            if (spot.districtId !== a.profile.districtId || !this.streamedSet.has(spot.districtId)) continue;
            if (pass === 0 && spot.kind !== desired) continue;
            const mem = this.clusterMembers[cIdx];
            if (mem.length >= spot.maxMembers) continue;
            let dup = false;
            for (let m = 0; m < mem.length; m++) {
              if (this.hasSameSignature(a.index, mem[m])) {
                dup = true;
                break;
              }
            }
            if (dup) continue;
            const slotIdx = mem.length;
            mem.push(a.index);
            a.clusterIdx = cIdx;
            a.clusterSlot = slotIdx;
            const ang = (slotIdx / spot.maxMembers) * Math.PI * 2 + (cIdx % 5) * 0.45;
            const rad = spot.kind === 'vendor' && slotIdx === 0 ? 0.45 : spot.radius;
            a.goalX = spot.x + Math.cos(ang) * rad;
            a.goalZ = spot.z + Math.sin(ang) * rad;
            a.targetYaw = Math.atan2(spot.x - a.goalX, spot.z - a.goalZ);
            a.stateTimer = 18 + hash01(a.index + 89 + this.frameCounter) * 28;
            if (snapImmediately) {
              a.x = a.goalX;
              a.z = a.goalZ;
              a.y = surfaceHeightAt(a.x, a.z);
              a.yaw = a.targetYaw;
              a.behaviour = 'cluster';
            } else {
              a.behaviour = 'walk_to_cluster';
            }
            return;
          }
        }
      }
    }

    // 4. Enter/exit public building portal
    if (desired === 'building' && !snapImmediately) {
      const ps = this.portalsByHub.get(hub);
      if (ps && ps.length > 0) {
        const start = Math.floor(r * ps.length);
        for (let k = 0; k < ps.length; k++) {
          const pIdx = ps[(start + k) % ps.length];
          const portal: BuildingPortalSpot = BUILDING_PORTALS[pIdx];
          if (portal.districtId !== a.profile.districtId || !this.streamedSet.has(portal.districtId)) continue;
          a.portalIdx = pIdx;
          a.goalX = portal.doorX;
          a.goalZ = portal.doorZ;
          a.targetYaw = Math.atan2(portal.doorX - portal.outsideX, portal.doorZ - portal.outsideZ);
          a.behaviour = 'walk_to_portal';
          a.stateTimer = 24;
          return;
        }
      }
    }

    // 5. Fallback / Primary: sidewalk pedestrian route inside agent's home district (with zebra crossings!)
    const hubRoutes = this.routesByHub.get(hub);
    const sameDistHubRoutes = hubRoutes?.filter(
      (idx) => PEDESTRIAN_ROUTES[idx].districtId === a.profile.districtId
    );
    const distRoutes = this.routesByDistrict.get(a.profile.districtId);
    const list =
      sameDistHubRoutes && sameDistHubRoutes.length > 0
        ? sameDistHubRoutes
        : distRoutes && distRoutes.length > 0
        ? distRoutes
        : hubRoutes;
    const rIdx = list && list.length > 0 ? list[Math.floor(hash01(a.index * 31 + this.frameCounter) * list.length)] : 0;
    const route: PedestrianRoute = PEDESTRIAN_ROUTES[rIdx];
    a.routeIdx = rIdx;
    a.routeDir = hash01(a.index * 13 + this.frameCounter) > 0.5 ? 1 : -1;
    const wpCount = route.points.length;
    const startWp = Math.floor(hash01(a.index * 41 + 17) * wpCount);
    const nextWp = (startWp + a.routeDir + wpCount) % wpCount;
    a.wpIndex = nextWp;
    a.behaviour = 'walk_route';
    a.stateTimer = 24 + hash01(a.index * 59 + this.frameCounter) * 36;

    if (snapImmediately) {
      const p0 = route.points[startWp];
      const p1 = route.points[nextWp];
      const frac = hash01(a.index * 71 + 3);
      // Slight lateral sidewalk spread so pedestrians don't march in a robotic single line
      const lat = (hash01(a.index * 83 + 5) - 0.5) * 1.3;
      const segDx = p1.x - p0.x;
      const segDz = p1.z - p0.z;
      const len = Math.max(0.01, Math.hypot(segDx, segDz));
      a.x = p0.x + segDx * frac + (-segDz / len) * lat;
      a.z = p0.z + segDz * frac + (segDx / len) * lat;
      a.y = surfaceHeightAt(a.x, a.z);
      a.yaw = Math.atan2(segDx, segDz);
      a.targetYaw = a.yaw;
    }
  }

  private recomputeActiveRoster(
    period: TimePeriod,
    playerX: number,
    playerZ: number,
    snapNew: boolean
  ): void {
    const budget = QUALITY_BUDGETS[this.quality];
    const targetActive = Math.max(
      24,
      Math.round(budget.maxActive * PERIOD_DENSITY[period])
    );

    // Immediately deactivate any agent in an unloaded district (zero leaks!)
    this.activeScratch.length = 0;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (!this.streamedSet.has(a.profile.districtId)) {
        if (a.active) this.deactivateAgent(a);
        continue;
      }
      this.activeScratch.push(i);
    }

    // Score eligible agents by daily schedule weight + proximity boost so busy hubs around player stay full
    const scores = new Float32Array(this.agents.length);
    for (let k = 0; k < this.activeScratch.length; k++) {
      const idx = this.activeScratch[k];
      const a = this.agents[idx];
      const weight = a.profile.schedule[period].activeWeight;
      const hubDef =
        PUBLIC_HUBS.find((h) => h.id === a.profile.homeHub && h.districtId === a.profile.districtId) ||
        PUBLIC_HUBS.find((h) => h.id === a.profile.homeHub);
      const hx = a.active ? a.x : hubDef ? hubDef.center.x : 0;
      const hz = a.active ? a.z : hubDef ? hubDef.center.z : 0;
      const dist = Math.hypot(hx - playerX, hz - playerZ);
      const proxBoost = dist < 85 ? 0.42 : dist < 165 ? 0.2 : 0.0;
      const stayBoost = a.active ? 0.14 : 0.0; // hysteresis avoids popping
      const jitter = hash01(idx * 17 + (period === 'Morning' ? 1 : period === 'Afternoon' ? 2 : period === 'Evening' ? 3 : 4)) * 0.25;
      scores[idx] = weight + proxBoost + stayBoost + jitter;
    }

    this.activeScratch.sort((ia, ib) => scores[ib] - scores[ia]);

    const keepCount = Math.min(targetActive, this.activeScratch.length);
    for (let k = 0; k < this.activeScratch.length; k++) {
      const a = this.agents[this.activeScratch[k]];
      if (k < keepCount) {
        if (!a.active) {
          a.active = true;
          this.instanceColorDirty = true;
          this.assignActivity(a, period, snapNew || Math.hypot(a.x - playerX, a.z - playerZ) > 30);
        }
      } else if (a.active) {
        this.deactivateAgent(a);
        this.instanceColorDirty = true;
      }
    }
  }

  private isCrossingSegment(route: PedestrianRoute, fromWp: number, toWp: number): boolean {
    if (!route.crossingSegments || route.crossingSegments.length === 0) return false;
    const n = route.points.length;
    for (let i = 0; i < route.crossingSegments.length; i++) {
      const seg = route.crossingSegments[i];
      const next = (seg + 1) % n;
      if ((fromWp === seg && toWp === next) || (fromWp === next && toWp === seg)) {
        return true;
      }
    }
    return false;
  }

  private isRoadBlockedByVehicle(
    midX: number,
    midZ: number,
    vehicles: readonly VehicleObstacle[] | undefined
  ): boolean {
    if (!vehicles || vehicles.length === 0) return false;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (Math.abs(v.speed) < 0.7) continue;
      const dx = v.x - midX;
      const dz = v.z - midZ;
      if (dx * dx + dz * dz < 132) {
        // ~11.5m safety buffer for moving vehicles at zebra crosswalk
        return true;
      }
    }
    return false;
  }

  private moveAgentToward(
    a: AmbientAgent,
    tx: number,
    tz: number,
    dt: number,
    speedMult: number,
    playerPos: THREE.Vector3,
    collisions: CollisionSystem,
    vehicles: readonly VehicleObstacle[] | undefined,
    storyNpcs: readonly StoryNpcObstacle[] | undefined,
    avoidPlayer: boolean
  ): number {
    const dx = tx - a.x;
    const dz = tz - a.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.001) return 0;

    let dirX = dx / dist;
    let dirZ = dz / dist;
    let effectiveSpeed = a.speed * speedMult;

    // Gentle moving-vehicle lateral evade
    if (vehicles) {
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        const vx = a.x - v.x;
        const vz = a.z - v.z;
        const vDistSq = vx * vx + vz * vz;
        const evadeR = v.radius + (Math.abs(v.speed) > 1.2 ? 3.2 : 1.4);
        if (vDistSq < evadeR * evadeR && vDistSq > 0.001) {
          const vDist = Math.sqrt(vDistSq);
          const push = (evadeR - vDist) / evadeR;
          dirX += (vx / vDist) * push * 1.9;
          dirZ += (vz / vDist) * push * 1.9;
          if (Math.abs(v.speed) > 2.2) effectiveSpeed *= 1.32;
        }
      }
    }

    // Avoid overlapping the 11 named story NPCs
    if (storyNpcs) {
      for (let i = 0; i < storyNpcs.length; i++) {
        const sn = storyNpcs[i];
        const sx = a.x - sn.x;
        const sz = a.z - sn.z;
        const sDistSq = sx * sx + sz * sz;
        if (sDistSq < 2.89 && sDistSq > 0.001) {
          const sDist = Math.sqrt(sDistSq);
          const push = (1.7 - sDist) / 1.7;
          dirX += (sx / sDist) * push * 1.4;
          dirZ += (sz / sDist) * push * 1.4;
        }
      }
    }

    // Natural player-approach reaction
    if (avoidPlayer) {
      const px = a.x - playerPos.x;
      const pz = a.z - playerPos.z;
      const pDistSq = px * px + pz * pz;
      const personalSpace = a.profile.personality === 'reserved' ? 2.8 : 1.9;
      if (pDistSq < personalSpace * personalSpace && pDistSq > 0.001) {
        const pDist = Math.sqrt(pDistSq);
        if (a.profile.personality === 'curious' && pDist < 1.8) {
          // Pause & glance briefly
          effectiveSpeed *= 0.15;
          a.lookYawOffset = clamp(
            Math.atan2(-px, -pz) - a.yaw,
            -0.55,
            0.55
          );
        } else {
          const push = (personalSpace - pDist) / personalSpace;
          const sidestepMult = a.profile.personality === 'hurried' ? 2.1 : 1.35;
          dirX += (px / pDist) * push * sidestepMult;
          dirZ += (pz / pDist) * push * sidestepMult;
        }
      }
    }

    const dLen = Math.hypot(dirX, dirZ);
    if (dLen > 0.001) {
      dirX /= dLen;
      dirZ /= dLen;
    }

    const step = Math.min(dist, effectiveSpeed * dt);
    const nextX = a.x + dirX * step;
    const nextZ = a.z + dirZ * step;

    // Resolve building collisions only for closer active agents (< 90m) to save CPU on mobile
    if (a.distSqToPlayer < 8100) {
      collisions.resolveCircle(nextX, nextZ, 0.34, _colOut);
      a.x = _colOut.x;
      a.z = _colOut.z;
    } else {
      a.x = nextX;
      a.z = nextZ;
    }
    a.y = surfaceHeightAt(a.x, a.z);
    a.targetYaw = Math.atan2(dirX, dirZ);
    a.yaw = angleLerp(a.yaw, a.targetYaw, 1 - Math.exp(-7 * dt));

    const gaitFreq =
      a.profile.walkStyle === 'brisk'
        ? 5.6
        : a.profile.walkStyle === 'elderly'
        ? 3.6
        : a.profile.walkStyle === 'stroll'
        ? 4.1
        : 4.9;
    a.phase += dt * gaitFreq * clamp(effectiveSpeed / 1.5, 0.4, 1.5);
    return dist - step;
  }

  private stepAgent(
    a: AmbientAgent,
    dt: number,
    period: TimePeriod,
    playerPos: THREE.Vector3,
    collisions: CollisionSystem,
    vehicles: readonly VehicleObstacle[] | undefined,
    storyNpcs: readonly StoryNpcObstacle[] | undefined,
    isPlayerDriving: boolean
  ): void {
    if (a.waveTimer > 0) a.waveTimer = Math.max(0, a.waveTimer - dt);
    if (a.waveCooldown > 0) a.waveCooldown = Math.max(0, a.waveCooldown - dt);
    a.lookYawOffset *= Math.exp(-4 * dt);

    if (a.index === this.talkingAgentIdx) {
      const toPlayerYaw = Math.atan2(playerPos.x - a.x, playerPos.z - a.z);
      a.yaw = angleLerp(a.yaw, toPlayerYaw, 1 - Math.exp(-8 * dt));
      a.phase += dt * 1.1;
      a.gesturePhase += dt * 2.1;
      a.lookYawOffset = 0;
      return;
    }

    // Friendly / energetic greeting when player walks close on foot
    if (!isPlayerDriving && !a.isInside && a.distSqToPlayer < 23.04) {
      const p = a.profile.personality;
      const toPlayerYaw = Math.atan2(playerPos.x - a.x, playerPos.z - a.z);
      let rel = ((toPlayerYaw - a.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (rel < -Math.PI) rel += Math.PI * 2;
      if (Math.abs(rel) < 1.25) {
        a.lookYawOffset = clamp(rel * 0.65, -0.5, 0.5);
        if (
          (p === 'friendly' || p === 'energetic') &&
          a.distSqToPlayer < 16 &&
          a.waveCooldown <= 0 &&
          a.behaviour !== 'cross_road'
        ) {
          a.waveTimer = 1.25;
          a.waveCooldown = 20 + hash01(a.index + this.frameCounter) * 14;
        }
      }
    }

    switch (a.behaviour) {
      case 'inside_building': {
        a.stateTimer -= dt;
        if (a.stateTimer <= 0) {
          const portal = BUILDING_PORTALS[a.portalIdx];
          if (portal) {
            a.x = portal.outsideX + (hash01(a.index + this.frameCounter) - 0.5) * 0.9;
            a.z = portal.outsideZ + (hash01(a.index + 3 + this.frameCounter) - 0.5) * 0.6;
            a.y = surfaceHeightAt(a.x, a.z);
            a.yaw = portal.exitYaw;
          }
          a.isInside = false;
          this.assignActivity(a, period, false);
        }
        return;
      }

      case 'walk_to_portal': {
        const portal = BUILDING_PORTALS[a.portalIdx];
        if (!portal) {
          this.assignActivity(a, period, false);
          return;
        }
        const rem = this.moveAgentToward(
          a,
          portal.doorX,
          portal.doorZ,
          dt,
          1.0,
          playerPos,
          collisions,
          vehicles,
          storyNpcs,
          !isPlayerDriving
        );
        a.stateTimer -= dt;
        if (rem < 0.75 || a.stateTimer <= 0) {
          // Enter building & free pooled rig immediately so outdoor NPCs benefit!
          a.isInside = true;
          a.behaviour = 'inside_building';
          a.stateTimer = 14 + hash01(a.index * 29 + this.frameCounter) * 20;
          if (a.rigSlot >= 0) this.releaseRigSlot(a.rigSlot);
          this.instanceColorDirty = true;
        }
        return;
      }

      case 'walk_to_bench': {
        const rem = this.moveAgentToward(
          a,
          a.goalX,
          a.goalZ,
          dt,
          0.95,
          playerPos,
          collisions,
          vehicles,
          storyNpcs,
          !isPlayerDriving
        );
        if (rem < 0.35) {
          a.x = a.goalX;
          a.z = a.goalZ;
          a.y = a.seatY;
          a.behaviour = 'sit_bench';
        }
        return;
      }

      case 'sit_bench': {
        a.yaw = angleLerp(a.yaw, a.targetYaw, 1 - Math.exp(-6 * dt));
        a.phase += dt * 1.2;
        a.gesturePhase += dt * 1.1;
        a.stateTimer -= dt;
        if (a.stateTimer <= 0) {
          // Step slightly forward off the bench before picking next task
          a.x += Math.sin(a.yaw) * 0.65;
          a.z += Math.cos(a.yaw) * 0.65;
          a.y = surfaceHeightAt(a.x, a.z);
          this.assignActivity(a, period, false);
        }
        return;
      }

      case 'walk_to_queue':
      case 'queue': {
        const qr = this.queues[a.queueIdx];
        if (!qr) {
          this.assignActivity(a, period, false);
          return;
        }
        const linePos = qr.members.indexOf(a.index);
        if (linePos < 0) {
          this.assignActivity(a, period, false);
          return;
        }
        a.goalX = qr.spot.headX + qr.spot.dirX * linePos * qr.spot.spacing;
        a.goalZ = qr.spot.headZ + qr.spot.dirZ * linePos * qr.spot.spacing;
        const d = Math.hypot(a.goalX - a.x, a.goalZ - a.z);
        if (d > 0.25) {
          a.behaviour = 'walk_to_queue';
          this.moveAgentToward(
            a,
            a.goalX,
            a.goalZ,
            dt,
            0.85,
            playerPos,
            collisions,
            vehicles,
            storyNpcs,
            false
          );
        } else {
          a.behaviour = 'queue';
          a.yaw = angleLerp(a.yaw, qr.spot.faceYaw, 1 - Math.exp(-6 * dt));
          a.phase += dt * 1.1;
          a.gesturePhase += dt * 0.9;
        }
        return;
      }

      case 'walk_to_cluster': {
        const rem = this.moveAgentToward(
          a,
          a.goalX,
          a.goalZ,
          dt,
          0.95,
          playerPos,
          collisions,
          vehicles,
          storyNpcs,
          !isPlayerDriving
        );
        if (rem < 0.45) {
          a.behaviour = 'cluster';
        }
        return;
      }

      case 'cluster': {
        a.yaw = angleLerp(a.yaw, a.targetYaw, 1 - Math.exp(-5 * dt));
        a.phase += dt * 1.3;
        a.gesturePhase += dt * 1.65;
        a.stateTimer -= dt;
        if (a.stateTimer <= 0) {
          this.assignActivity(a, period, false);
        }
        return;
      }

      case 'wait_crossing': {
        const route = PEDESTRIAN_ROUTES[a.routeIdx];
        const wp = route.points[a.wpIndex];
        const midX = (a.x + wp.x) * 0.5;
        const midZ = (a.z + wp.z) * 0.5;
        a.phase += dt * 1.1;
        a.lookYawOffset = Math.sin(this.elapsedSec * 2.4 + a.index) * 0.48;
        a.stateTimer -= dt;
        if (!this.isRoadBlockedByVehicle(midX, midZ, vehicles) || a.stateTimer <= 0) {
          a.behaviour = 'cross_road';
        }
        return;
      }

      case 'cross_road': {
        const route = PEDESTRIAN_ROUTES[a.routeIdx];
        const wp = route.points[a.wpIndex];
        const rem = this.moveAgentToward(
          a,
          wp.x,
          wp.z,
          dt,
          1.28,
          playerPos,
          collisions,
          vehicles,
          storyNpcs,
          false
        );
        if (rem < 0.95) {
          const n = route.points.length;
          a.wpIndex = (a.wpIndex + a.routeDir + n) % n;
          a.behaviour = 'walk_route';
        }
        return;
      }

      case 'walk_route':
      default: {
        const route = PEDESTRIAN_ROUTES[a.routeIdx];
        const wp = route.points[a.wpIndex];
        const rem = this.moveAgentToward(
          a,
          wp.x,
          wp.z,
          dt,
          1.0,
          playerPos,
          collisions,
          vehicles,
          storyNpcs,
          !isPlayerDriving
        );
        a.stateTimer -= dt;
        if (rem < 1.1) {
          const n = route.points.length;
          const prevWp = a.wpIndex;
          const nextWp = (prevWp + a.routeDir + n) % n;
          if (a.stateTimer <= 0) {
            this.assignActivity(a, period, false);
            return;
          }
          a.wpIndex = nextWp;
          if (this.isCrossingSegment(route, prevWp, nextWp)) {
            const np = route.points[nextWp];
            const midX = (a.x + np.x) * 0.5;
            const midZ = (a.z + np.z) * 0.5;
            if (this.isRoadBlockedByVehicle(midX, midZ, vehicles)) {
              a.behaviour = 'wait_crossing';
              a.stateTimer = 5.5;
            } else {
              a.behaviour = 'cross_road';
            }
          }
        }
      }
    }
  }

  private getAgentAnimState(a: AmbientAgent): RigAnimState {
    if (a.index === this.talkingAgentIdx) return 'talk';
    if (a.behaviour === 'sit_bench') return 'sit';
    if (a.behaviour === 'queue') return 'queue';
    if (a.behaviour === 'wait_crossing') return 'idle';
    if (a.behaviour === 'cluster') {
      const spot = SOCIAL_CLUSTERS[a.clusterIdx];
      if (!spot) return 'idle';
      if (spot.kind === 'cheer') return 'cheer';
      const mem = this.clusterMembers[a.clusterIdx];
      const count = Math.max(1, mem ? mem.length : 1);
      // Alternate active speaker smoothly every ~4.5 seconds
      const speakerSlot = Math.floor(this.elapsedSec / 4.5 + a.clusterIdx) % count;
      if (spot.kind === 'vendor' && a.clusterSlot === 0) {
        return speakerSlot === 0 ? 'talk' : 'idle';
      }
      return a.clusterSlot === speakerSlot ? 'talk' : 'idle';
    }
    return 'walk';
  }

  update(
    dt: number,
    period: TimePeriod,
    playerPos: THREE.Vector3,
    collisions: CollisionSystem,
    ctx?: CrowdUpdateContext
  ): void {
    const safeDt = Math.min(dt, 0.1);
    this.elapsedSec += safeDt;
    this.frameCounter++;

    // Sync streamed districts
    const districts = ctx?.streamedDistricts ?? ALL_DISTRICTS;
    let streamKey = '';
    for (let i = 0; i < districts.length; i++) streamKey += districts[i] + ',';
    const streamChanged = streamKey !== this.lastStreamKey;
    if (streamChanged) {
      this.lastStreamKey = streamKey;
      this.streamedSet.clear();
      for (let i = 0; i < districts.length; i++) this.streamedSet.add(districts[i]);
    }

    const periodChanged = period !== this.lastPeriod;
    if (periodChanged) this.lastPeriod = period;

    this.rosterTimer -= safeDt;
    if (streamChanged || periodChanged || this.rosterTimer <= 0) {
      this.recomputeActiveRoster(period, playerPos.x, playerPos.z, false);
      this.rosterTimer = 2.0;
    }

    // 1. Advance public queue front service timers
    for (let q = 0; q < this.queues.length; q++) {
      const qr = this.queues[q];
      if (qr.members.length === 0) continue;
      if (!this.streamedSet.has(qr.spot.districtId)) continue;
      qr.serviceTimer -= safeDt;
      if (qr.serviceTimer <= 0) {
        qr.serviceTimer = qr.spot.serviceIntervalSec * (0.75 + hash01(q * 19 + this.frameCounter) * 0.5);
        const frontIdx = qr.members.shift();
        if (frontIdx !== undefined) {
          const front = this.agents[frontIdx];
          if (front && front.active) {
            front.queueIdx = -1;
            this.assignActivity(front, period, false);
          }
        }
      }
    }

    // 2. Time-sliced simulation update for active agents
    const budget = QUALITY_BUDGETS[this.quality];
    const vehicles = ctx?.vehicles;
    const storyNpcs = ctx?.storyNpcs;
    const isDriving = Boolean(ctx?.isPlayerDriving);

    const promoteMaxSq = (budget.poolRadius + POOL_HYSTERESIS_M) * (budget.poolRadius + POOL_HYSTERESIS_M);
    this.candidateRigAgents.length = 0;

    let activeCount = 0;
    let indoorsCount = 0;
    let seatedCount = 0;
    let queuedCount = 0;

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (!a.active) continue;
      activeCount++;

      const dx = a.x - playerPos.x;
      const dz = a.z - playerPos.z;
      a.distSqToPlayer = dx * dx + dz * dz;

      // Distance-based simulation frequency slicing
      if (a.distSqToPlayer < 1444) {
        // < 38m: full frame rate
        this.stepAgent(a, safeDt + a.accumDt, period, playerPos, collisions, vehicles, storyNpcs, isDriving);
        a.accumDt = 0;
      } else if (a.distSqToPlayer < 9025) {
        // 38–95m: 1/2 rate
        a.accumDt += safeDt;
        if ((this.frameCounter & 1) === (i & 1)) {
          this.stepAgent(a, a.accumDt, period, playerPos, collisions, vehicles, storyNpcs, isDriving);
          a.accumDt = 0;
        }
      } else {
        // > 95m: 1/4 rate
        a.accumDt += safeDt;
        if ((this.frameCounter & 3) === (i & 3)) {
          this.stepAgent(a, a.accumDt, period, playerPos, collisions, vehicles, storyNpcs, isDriving);
          a.accumDt = 0;
        }
      }

      if (a.isInside) {
        indoorsCount++;
        continue;
      }
      if (a.behaviour === 'sit_bench') seatedCount++;
      else if (a.behaviour === 'queue') queuedCount++;

      if (a.distSqToPlayer <= promoteMaxSq) {
        this.candidateRigAgents.push(i);
      }
    }

    // 3. Reconcile distance-pooled articulated rigs with hysteresis (zero flicker, zero alloc)
    const releaseDistSq = promoteMaxSq;
    for (let s = 0; s < budget.maxPooled; s++) {
      const rig = this.pool[s];
      if (rig.assignedAgentIndex < 0) continue;
      const a = this.agents[rig.assignedAgentIndex];
      if (!a || !a.active || a.isInside || a.distSqToPlayer > releaseDistSq) {
        this.releaseRigSlot(s);
      }
    }

    if (this.candidateRigAgents.length > 1) {
      this.candidateRigAgents.sort(
        (ia, ib) => this.agents[ia].distSqToPlayer - this.agents[ib].distSqToPlayer
      );
    }

    const promoteSq = budget.poolRadius * budget.poolRadius;
    const maxWanted = Math.min(budget.maxPooled, this.candidateRigAgents.length);
    for (let k = 0; k < maxWanted; k++) {
      const a = this.agents[this.candidateRigAgents[k]];
      if (a.rigSlot >= 0) continue;
      if (a.distSqToPlayer > promoteSq) break;

      // Grab first free slot, or evict farthest assigned rig outside top hysteresis band
      let freeSlot = -1;
      let farthestSlot = -1;
      let farthestDistSq = a.distSqToPlayer + 120; // hysteresis gap before swapping
      for (let s = 0; s < budget.maxPooled; s++) {
        const occ = this.pool[s].assignedAgentIndex;
        if (occ < 0) {
          freeSlot = s;
          break;
        }
        const occDistSq = this.agents[occ].distSqToPlayer;
        if (occDistSq > farthestDistSq) {
          farthestDistSq = occDistSq;
          farthestSlot = s;
        }
      }
      const chosen = freeSlot >= 0 ? freeSlot : farthestSlot;
      if (chosen < 0) continue;

      if (this.pool[chosen].assignedAgentIndex >= 0) {
        this.releaseRigSlot(chosen);
      }
      const rig = this.pool[chosen];
      rig.assignedAgentIndex = a.index;
      rig.applyProfile(a.profile);
      rig.root.visible = true;
      a.rigSlot = chosen;
      this.instanceColorDirty = true;
    }

    // 4. Pose active pooled articulated rigs
    let pooledActive = 0;
    for (let s = 0; s < budget.maxPooled; s++) {
      const rig = this.pool[s];
      if (rig.assignedAgentIndex < 0) continue;
      const a = this.agents[rig.assignedAgentIndex];
      pooledActive++;
      rig.root.position.set(a.x, a.y, a.z);
      rig.root.rotation.y = a.yaw;
      const animState = this.getAgentAnimState(a);
      const speedNorm =
        a.behaviour === 'cross_road'
          ? 1.25
          : a.behaviour === 'walk_to_queue'
          ? 0.72
          : clamp(a.speed / 1.65, 0.45, 1.2);
      const effectiveIdle: AmbientIdleStyle =
        a.behaviour === 'cluster' &&
        SOCIAL_CLUSTERS[a.clusterIdx]?.kind === 'vendor' &&
        a.clusterSlot === 0
          ? 'vendor_call'
          : a.profile.idleStyle;
      rig.animate(
        animState,
        a.profile.walkStyle,
        effectiveIdle,
        a.phase,
        a.gesturePhase,
        speedNorm,
        a.waveTimer,
        a.lookYawOffset
      );
    }

    // 5. Batch Tier B (remaining outdoor active simulated NPCs) + Tier C (distant crowd silhouettes)
    //    into the 5 shared InstancedMesh draw calls
    const needColorRefresh =
      this.instanceColorDirty || streamChanged || periodChanged || (this.frameCounter & 15) === 0;
    let instIdx = 0;
    let instActiveCount = 0;
    const isNight = period === 'Night';
    const isEventHours = period === 'Afternoon' || period === 'Evening';

    for (let i = 0; i < this.agents.length && instIdx < MAX_INSTANCES; i++) {
      const a = this.agents[i];
      if (!a.active || a.isInside || a.rigSlot >= 0) continue;
      const hs = a.profile.heightScale;
      const isSeated = a.behaviour === 'sit_bench';
      const walkBob =
        a.behaviour === 'walk_route' || a.behaviour === 'cross_road'
          ? Math.abs(Math.sin(a.phase)) * 0.04
          : 0;
      const yOffset = isSeated ? -0.26 : walkBob;

      _dummy.position.set(a.x, a.y + 0.03, a.z);
      _dummy.rotation.set(0, a.yaw, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.instShadow.setMatrixAt(instIdx, _dummy.matrix);

      _dummy.position.set(a.x, a.y + yOffset, a.z);
      _dummy.scale.set(a.profile.widthScale, hs * (isSeated ? 0.84 : 1), a.profile.depthScale);
      _dummy.updateMatrix();
      this.instLegs.setMatrixAt(instIdx, _dummy.matrix);
      this.instTorso.setMatrixAt(instIdx, _dummy.matrix);
      this.instHead.setMatrixAt(instIdx, _dummy.matrix);
      this.instHair.setMatrixAt(instIdx, _dummy.matrix);

      if (needColorRefresh) {
        _color.setHex(a.pantsColorHex);
        this.instLegs.setColorAt(instIdx, _color);
        _color.setHex(a.topColorHex);
        this.instTorso.setColorAt(instIdx, _color);
        _color.setHex(a.skinColorHex);
        this.instHead.setColorAt(instIdx, _color);
        _color.setHex(a.hairColorHex);
        this.instHair.setColorAt(instIdx, _color);
      }

      instIdx++;
      instActiveCount++;
    }

    // Tier C: Distant crowd silhouettes (stadium bleacher spectators, market/mall/airport/rail/uni/beach)
    let distantRendered = 0;
    const maxDistSlots = Math.min(budget.maxDistant, this.distantSlots.length);
    const swayTime = Math.floor(this.elapsedSec * 4) * 0.25; // gently quantized sway
    for (let i = 0; i < this.distantSlots.length && distantRendered < maxDistSlots && instIdx < MAX_INSTANCES; i++) {
      const ds = this.distantSlots[i];
      const an = ds.anchor;
      if (!this.streamedSet.has(an.districtId)) continue;
      if (an.eventOnly && !isEventHours) continue;
      if (isNight && an.hub !== 'stadium' && (i & 1) === 1) continue;
      if (isNight && an.hub === 'university') continue;

      // For ground-level non-bleacher distant silhouettes, avoid popping directly next to camera (< 16m)
      const isBleacher = an.hub === 'stadium';
      if (!isBleacher) {
        const ddx = an.x - playerPos.x;
        const ddz = an.z - playerPos.z;
        if (ddx * ddx + ddz * ddz < 256) continue;
      }

      const groundY = isBleacher ? an.y : Math.max(an.y, surfaceHeightAt(an.x, an.z));
      const cheerBob =
        isBleacher && isEventHours
          ? Math.max(0, Math.sin(swayTime * 3.1 + ds.phaseOffset)) * 0.14
          : Math.sin(swayTime * 1.4 + ds.phaseOffset) * 0.025;

      _dummy.position.set(an.x, groundY + 0.03, an.z);
      _dummy.rotation.set(0, an.yaw, 0);
      _dummy.scale.set(isBleacher ? 0.65 : 0.95, 1, isBleacher ? 0.65 : 0.95);
      _dummy.updateMatrix();
      this.instShadow.setMatrixAt(instIdx, _dummy.matrix);

      _dummy.position.set(an.x, groundY + cheerBob - (isBleacher ? 0.22 : 0), an.z);
      _dummy.scale.set(1, ds.heightScale * (isBleacher ? 0.85 : 1), 1);
      _dummy.updateMatrix();
      this.instLegs.setMatrixAt(instIdx, _dummy.matrix);
      this.instTorso.setMatrixAt(instIdx, _dummy.matrix);
      this.instHead.setMatrixAt(instIdx, _dummy.matrix);
      this.instHair.setMatrixAt(instIdx, _dummy.matrix);

      if (needColorRefresh) {
        _color.setHex(ds.pantsHex);
        this.instLegs.setColorAt(instIdx, _color);
        _color.setHex(ds.topHex);
        this.instTorso.setColorAt(instIdx, _color);
        _color.setHex(ds.skinHex);
        this.instHead.setColorAt(instIdx, _color);
        _color.setHex(ds.hairHex);
        this.instHair.setColorAt(instIdx, _color);
      }

      instIdx++;
      distantRendered++;
    }

    this.instShadow.count = instIdx;
    this.instLegs.count = instIdx;
    this.instTorso.count = instIdx;
    this.instHead.count = instIdx;
    this.instHair.count = instIdx;

    if (instIdx > 0) {
      this.instShadow.instanceMatrix.needsUpdate = true;
      this.instLegs.instanceMatrix.needsUpdate = true;
      this.instTorso.instanceMatrix.needsUpdate = true;
      this.instHead.instanceMatrix.needsUpdate = true;
      this.instHair.instanceMatrix.needsUpdate = true;
      if (needColorRefresh || instIdx !== this.lastInstCount) {
        if (this.instLegs.instanceColor) this.instLegs.instanceColor.needsUpdate = true;
        if (this.instTorso.instanceColor) this.instTorso.instanceColor.needsUpdate = true;
        if (this.instHead.instanceColor) this.instHead.instanceColor.needsUpdate = true;
        if (this.instHair.instanceColor) this.instHair.instanceColor.needsUpdate = true;
      }
    }
    this.lastInstCount = instIdx;
    this.instanceColorDirty = false;

    this.statActive = activeCount;
    this.statPooled = pooledActive;
    this.statInstancedActive = instActiveCount;
    this.statDistant = distantRendered;
    this.statIndoors = indoorsCount;
    this.statSeated = seatedCount;
    this.statQueued = queuedCount;
  }

  /**
   * Synchronizes existing ambient NPC agents with live Metro-Rail station door events.
   * Reuses the existing 420 unique ambient profiles (zero duplicate NPCs) and keeps
   * every agent inside its home `profile.districtId` so district unloading stays leak-free.
   */
  syncTrainDoorEvents(
    events: readonly TrainStationDoorEvent[],
    period: TimePeriod
  ): { boarded: number; alighted: number } {
    let boarded = 0;
    let alighted = 0;
    if (events.length === 0) return { boarded, alighted };

    for (let e = 0; e < events.length; e++) {
      const ev = events[e];
      if (!ev.justArrived) continue;

      let stationBoarded = 0;
      let stationAlighted = 0;
      const targetExchanges = period === 'Night' ? 1 : 2;

      for (let i = 0; i < this.agents.length; i++) {
        const a = this.agents[i];
        if (!a.active || !this.streamedSet.has(a.profile.districtId)) continue;

        // Board up to `targetExchanges` nearby waiting outdoor commuters
        if (!a.isInside && stationBoarded < targetExchanges) {
          const dx = a.x - ev.entranceX;
          const dz = a.z - ev.entranceZ;
          if (dx * dx + dz * dz <= 46 * 46) {
            if (a.rigSlot >= 0) this.releaseRigSlot(a.rigSlot);
            this.releaseAgentReservations(a);
            a.isInside = true;
            a.behaviour = 'inside_building';
            a.x = ev.entranceX;
            a.z = ev.entranceZ;
            a.stateTimer = 18 + (a.index % 7) * 3;
            stationBoarded++;
            boarded++;
            continue;
          }
        }

        // Alight up to `targetExchanges` hidden indoor agents belonging to this station's district
        if (a.isInside && stationAlighted < targetExchanges) {
          const dx = a.x - ev.entranceX;
          const dz = a.z - ev.entranceZ;
          if (dx * dx + dz * dz <= 120 * 120) {
            a.isInside = false;
            const spread = (stationAlighted - 0.5) * 2.2;
            a.x = ev.entranceX + spread;
            a.z = ev.entranceZ + (ev.entranceZ > 0 ? -1.4 : 1.4);
            a.y = surfaceHeightAt(a.x, a.z);
            this.assignActivity(a, period, false);
            stationAlighted++;
            alighted++;
          }
        }

        if (stationBoarded >= targetExchanges && stationAlighted >= targetExchanges) break;
      }
    }

    return { boarded, alighted };
  }

  dispose(): void {
    for (const rig of this.pool) {
      rig.dispose();
    }
    this.instShadow.dispose();
    this.instLegs.dispose();
    this.instTorso.dispose();
    this.instHead.dispose();
    this.instHair.dispose();
    for (const d of this.instDisposables) d.dispose();
    this.assets.dispose();
  }
}
