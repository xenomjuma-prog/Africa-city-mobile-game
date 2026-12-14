import * as THREE from 'three';
import type { CollisionSystem } from '../physics/CollisionSystem';
import type {
  DistrictId,
  GraphicsQuality,
  MiniMapEntity,
  NearbyInteraction,
  TransportHudState,
  VehicleType,
} from '../types';
import { buildVehicleModel, type BuiltVehicleMesh } from '../vehicles/VehicleBuilder';
import { expresswaySurfaceAt, LANE_OFFSET, SIDEWALK_HEIGHT } from '../world/CityData';
import { STREET_CATALOG } from '../world/StreetCatalog';

export const MATATU_FARE_KSH = 50;

export interface MatatuStage {
  id: string;
  name: string;
  streetId: string;
  districtId: DistrictId;
  roadWidth: number;
  shelterX: number;
  shelterZ: number;
  stopX: number;
  stopZ: number;
  stopYaw: number;
}

interface RouteWaypoint {
  x: number;
  z: number;
  stageId?: string;
}

interface SaccoRouteDef {
  id: string;
  routeCode: string;
  operatorName: string;
  vehicleType: 'matatu' | 'minibus' | 'nganya' | 'long_distance_matatu';
  variantIndex: number;
  primaryColor: string;
  accentHex: string;
  cruiseSpeed: number;
  waypoints: RouteWaypoint[];
}

interface StageCommuter {
  group: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  homeX: number;
  homeZ: number;
  homeYaw: number;
  phase: number;
  state: 'waiting' | 'boarding' | 'hidden';
  cooldown: number;
}

interface RouteMatatu {
  id: string;
  route: SaccoRouteDef;
  mesh: BuiltVehicleMesh;
  waypoints: RouteWaypoint[];
  wpIndex: number;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  bodyPitch: number;
  bodyRoll: number;
  doorOpenAmount: number;
  state: 'driving' | 'dwelling';
  dwellTimer: number;
  currentStage: MatatuStage | null;
  nextStage: MatatuStage | null;
  passengerCount: number;
  passengerSeats: THREE.Group[];
  blinkSignal: 'none' | 'left' | 'hazard';
  musicOn: boolean;
  enabledInQuality: boolean;
}

type MatatuCamMode = 'cabin_right' | 'cabin_left' | 'cockpit' | 'external' | 'orbit';

const CAM_LABELS: Record<MatatuCamMode, string> = {
  cabin_right: 'Window Seat · R',
  cabin_left: 'Window Seat · L',
  cockpit: 'Conductor View',
  external: 'Chase Cam',
  orbit: 'Street Orbit',
};

function extractMatatuStages(): MatatuStage[] {
  const out: MatatuStage[] = [];
  for (const st of STREET_CATALOG) {
    if (!st.busStageName || st.onSidewalkPad || st.elevationY >= 1 || st.points.length < 2) {
      continue;
    }
    const pA = st.points[0];
    const pB = st.points[1];
    const dx = pB.x - pA.x;
    const dz = pB.z - pA.z;
    const segL = Math.hypot(dx, dz) || 1;
    const ux = dx / segL;
    const uz = dz / segL;
    const hw = st.width * 0.5;
    const sDist = Math.min(segL * 0.45, 22);
    const bx = pA.x + ux * sDist - uz * (hw + 1.55);
    const bz = pA.z + uz * sDist + ux * (hw + 1.55);

    // Curbside lane stop position: bus (+X) sliding door faces the shelter directly (Kenyan LHT)
    const stopX = bx + uz * 3.1;
    const stopZ = bz - ux * 3.1;
    const stopYaw = Math.atan2(-ux, -uz);

    out.push({
      id: `stage_${st.id}`,
      name: st.busStageName,
      streetId: st.id,
      districtId: st.districtId,
      roadWidth: st.width,
      shelterX: bx,
      shelterZ: bz,
      stopX,
      stopZ,
      stopYaw,
    });
  }
  return out;
}

export const MATATU_STAGES: MatatuStage[] = extractMatatuStages();

const STAGE_BY_STREET_ID = new Map<string, MatatuStage>(
  MATATU_STAGES.map((s) => [s.streetId, s])
);

function stageWp(streetId: string, overrideX?: number, overrideZ?: number): RouteWaypoint {
  const stg = STAGE_BY_STREET_ID.get(streetId);
  if (!stg) return { x: overrideX ?? 0, z: overrideZ ?? 0 };
  return {
    x: overrideX ?? stg.stopX,
    z: overrideZ ?? stg.stopZ,
    stageId: stg.id,
  };
}

function wp(x: number, z: number): RouteWaypoint {
  return { x, z };
}

const L = LANE_OFFSET;

// Six Kenyan SACCO matatu & Nganya routes following verified CityData / StreetCatalog avenues across all 10 districts
const SACCO_ROUTES: SaccoRouteDef[] = [
  {
    id: 'rte_23_metro',
    routeCode: 'RTE 23',
    operatorName: 'SUPER METRO',
    vehicleType: 'matatu',
    variantIndex: 0,
    primaryColor: '#1d4ed8',
    accentHex: '#38bdf8',
    cruiseSpeed: 10.6,
    waypoints: [
      stageWp('cbd_kenyatta_w'), // Uhuru Plaza Stage (-106, -5.45) heading -X
      wp(-128 - L, -L),
      wp(-128 - L, 64 + L),
      wp(-128 + L, 64 + L),
      stageWp('res_kilimani_blvd'), // Kilimani Stage (-112, 58.55) -> wait, stopX/stopZ is at (-112, 58.55)
      wp(64 + L, 64 - L),
      stageWp('res_mboya_s'), // Yaya Terrace Stage (69.45, 86)
      wp(64 + L, 128 - L),
      wp(64 - L, 128 - L),
      wp(64 - L, L),
      stageWp('cbd_kenyatta_e'), // Soko Market Stage (22, 5.45)
      wp(64 + L, L),
      stageWp('cbd_tom_mboya'), // East Terminal Stage (69.45, -106)
      wp(64 - L, -128 + L),
      wp(64 - L, -L),
      wp(0, -L),
    ],
  },
  {
    id: 'rte_58_umoinner',
    routeCode: 'RTE 58',
    operatorName: 'UMOINNER WAVE',
    vehicleType: 'nganya',
    variantIndex: 0,
    primaryColor: '#db2777',
    accentHex: '#f472b6',
    cruiseSpeed: 11.4,
    waypoints: [
      stageWp('cbd_kenyatta_e'), // Soko Market Stage (22, 5.45)
      wp(128, L),
      wp(286, L),
      stageWp('el_jogoo_hwy'), // Eastlands Market Stage (308, 5.95)
      wp(382 - L, L),
      wp(382 - L, -200 + L),
      stageWp('el_umoja_dr'), // Umoja Court Stage (310, -204.2)
      wp(310 + L, -200 + L),
      stageWp('el_terminus_spine'), // Eastlands Terminus (305.05, -258)
      wp(310 + L, 28 + L),
      stageWp('el_rail_museum_ave'), // Railway Museum Stage (308, 32.65)
      wp(310 - L, 28 - L),
      wp(310 - L, -L),
      stageWp('ind_enterprise_e'), // Enterprise Depot Stage (156, -5.95)
      wp(64, -L),
      wp(0, -L),
      wp(0, L),
    ],
  },
  {
    id: 'rte_33_westlands',
    routeCode: 'RTE 33',
    operatorName: 'MTAA KING',
    vehicleType: 'nganya',
    variantIndex: 1,
    primaryColor: '#ea580c',
    accentHex: '#fb923c',
    cruiseSpeed: 11.2,
    waypoints: [
      stageWp('cbd_kenyatta_w'), // Uhuru Plaza Stage (-106, -5.45)
      stageWp('com_westgate_way'), // Westgate Stage (-264, -5.95)
      wp(-340, -L),
      wp(-360 - L, -24),
      stageWp('wl_ring_spine'), // Acacia West Stage (-354.55, -102)
      wp(-360 - L, -88),
      wp(-422 + L, -88),
      wp(-422 + L, 88 - L),
      stageWp('wl_south_blvd'), // Chiromo Tech Stage (-450, 92.65)
      wp(-302, 88 + L),
      wp(-188 + L, 88 + L),
      stageWp('com_galleria_ave'), // Galleria Mall Stage (-183.05, -102)
      wp(-188 - L, -L),
      wp(-128, -L),
    ],
  },
  {
    id: 'rte_46_upperhill',
    routeCode: 'RTE 46',
    operatorName: 'GALAXY EXPRESS',
    vehicleType: 'nganya',
    variantIndex: 2,
    primaryColor: '#7c3aed',
    accentHex: '#a78bfa',
    cruiseSpeed: 11.0,
    waypoints: [
      stageWp('cbd_uhuru_s'), // Amina Corner Stage (5.45, 22)
      wp(L, 64 - L),
      wp(-64 + L, 64 + L),
      wp(-144 + L, 64 + L),
      wp(-144 + L, 140 - L),
      stageWp('uh_cathedral_blvd'), // Parliament Gate Stage (-446, 135.05) -> sweeps along Cathedral Blvd
      wp(-422 + L, 140 + L),
      stageWp('uh_ralph_bunche'), // Upper Hill Plaza Stage (-446, 231.05) -> along Ralph Bunche
      wp(-422 + L, 236 + L),
      wp(-422 + L, 356 - L),
      stageWp('uh_hospital_rd'), // Referral Hospital Stage (-446, 351.05) -> along Hospital Blvd
      wp(-360 - L, 356 - L),
      wp(-360 - L, 140 + L),
      wp(-144 - L, 140 + L),
      wp(-144 - L, 128),
      wp(134, 128),
      wp(134, 82 + L),
      stageWp('res_e_hurlingham'), // Hurlingham Stage (156, 85.2)
      wp(188, 82 - L),
      wp(188, 64 - L),
      wp(L, 64 - L),
      wp(L, L),
    ],
  },
  {
    id: 'rte_106_karen',
    routeCode: 'RTE 106',
    operatorName: 'KAREN SHUTTLE',
    vehicleType: 'minibus',
    variantIndex: 2,
    primaryColor: '#0f766e',
    accentHex: '#2dd4bf',
    cruiseSpeed: 10.4,
    waypoints: [
      wp(-L, -64),
      wp(-L, -134),
      stageWp('sub_karen_spine'), // Karen Highland Stage (5.45, -264) -> NB via x=L, returns SB
      wp(L, -306),
      stageWp('un_uhuru_north_ext'), // University Main Gate (5.95, -450)
      wp(L, -398 + L),
      stageWp('un_parklands_blvd'), // 3rd Parklands Stage (-104, -393.05)
      wp(252 - L, -398 + L),
      stageWp('un_parklands_east'), // Sports Stadium Stage (256.65, -446)
      wp(252 - L, -306 - L),
      stageWp('un_museum_blvd'), // National Museum Stage (-104, -301.05)
      wp(-L, -306 - L),
      wp(-L, -188 - L),
      stageWp('sub_bogani_rd'), // Jacaranda Press Stage (-104, -183.05)
      wp(64, -188 + L),
      wp(-L, -188 + L),
      wp(-L, -L),
      stageWp('cbd_kenyatta_w'), // Uhuru Plaza Stage (-106, -5.45)
      wp(-128 + L, -L),
      wp(-64 + L, -L),
      wp(-L, -L),
    ],
  },
  {
    id: 'rte_125_pwani',
    routeCode: 'RTE 125',
    operatorName: 'PWANI EXPRESS',
    vehicleType: 'long_distance_matatu',
    variantIndex: 0,
    primaryColor: '#b91c1c',
    accentHex: '#f87171',
    cruiseSpeed: 11.6,
    waypoints: [
      stageWp('cbd_uhuru_s'), // Amina Corner Stage (5.45, 22)
      wp(-L, 64),
      wp(-L, 188 - L),
      stageWp('cst_corniche'), // Coral Beach Stage (-104, 192.95)
      wp(126, 188 + L),
      wp(282 - L, 188 + L),
      wp(282 - L, 220 + L),
      stageWp('cst_mama_ngina_dr'), // Dhow Marina Stage (298, 224.7)
      wp(372 - L, 220 + L),
      wp(372 - L, 340 + L),
      stageWp('cst_kilifi_blvd'), // Pwani Ferry Stage (298, 344.7)
      wp(326 + L, 340 - L),
      wp(326 + L, 114),
      wp(188 + L, 114),
      stageWp('ind_lunga_spine'), // Warehouse 7 Stage (192.95, -112)
      wp(188 - L, -L),
      wp(L, -L),
    ],
  },
];

// Reusable scratch buffers (zero per-frame allocations)
const _tmpForward = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpUp = new THREE.Vector3(0, 1, 0);
const _tmpCamPos = new THREE.Vector3();
const _tmpLookAt = new THREE.Vector3();
const _tmpSafe = { x: 0, z: 0, hitNormalX: 0, hitNormalZ: 0 };

function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export class MatatuNetworkSystem {
  public readonly group = new THREE.Group();
  public onStageArrival?: (stage: MatatuStage, isPlayerAboard: boolean, routeLabel: string) => void;
  public onDoorToggle?: (open: boolean, distToPlayer: number) => void;

  private readonly matatus: RouteMatatu[] = [];
  private readonly commutersByStage = new Map<string, StageCommuter[]>();
  private readonly allCommuters: StageCommuter[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private activeMatatuId: string | null = null;
  private cameraMode: MatatuCamMode = 'cabin_right';
  private lookYaw = 0;
  private lookPitch = 0.04;
  private blinkClock = 0;
  private quality: GraphicsQuality = 'medium';

  constructor(contactShadowTex: THREE.Texture, enableShadows: boolean) {
    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    // Shared seated passenger geometries (lightweight seated silhouettes visible inside matatus)
    const seatTorsoGeo = track(new THREE.BoxGeometry(0.32, 0.38, 0.2));
    const seatHeadGeo = track(new THREE.SphereGeometry(0.115, 7, 6));
    const shirtPalette = [0xe2e8f0, 0xf59e0b, 0x2563eb, 0x0f766e, 0xdc2626, 0x7c3aed, 0x16a34a];
    const shirtMats = shirtPalette.map((hex) =>
      track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.78 }))
    );
    const skinMats = [
      track(new THREE.MeshStandardMaterial({ color: 0x5c3621, roughness: 0.72 })),
      track(new THREE.MeshStandardMaterial({ color: 0x452719, roughness: 0.74 })),
      track(new THREE.MeshStandardMaterial({ color: 0x73462c, roughness: 0.7 })),
    ];
    const trouserMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));

    const buildPassengerRowSeats = (
      isCoach: boolean
    ): { seats: THREE.Group[]; seatCoords: Array<[number, number, number]> } => {
      const seatCoords: Array<[number, number, number]> = isCoach
        ? [
            [-0.58, 1.05, -0.35],
            [-0.1, 1.05, -0.35],
            [0.58, 1.05, -0.35],
            [-0.58, 1.05, -1.25],
            [0.58, 1.05, -1.25],
            [-0.58, 1.05, -2.1],
            [0.0, 1.05, -2.1],
            [0.58, 1.05, -2.1],
          ]
        : [
            [-0.52, 1.02, -0.15],
            [-0.08, 1.02, -0.15],
            [0.54, 1.02, -0.15],
            [-0.52, 1.02, -1.0],
            [0.54, 1.02, -1.0],
            [-0.52, 1.02, -1.78],
            [0.0, 1.02, -1.78],
            [0.54, 1.02, -1.78],
          ];
      const seats: THREE.Group[] = [];
      seatCoords.forEach(([sx, sy, sz], idx) => {
        const g = new THREE.Group();
        g.position.set(sx, sy, sz);
        const torso = new THREE.Mesh(seatTorsoGeo, shirtMats[idx % shirtMats.length]);
        torso.position.set(0, 0, 0);
        const head = new THREE.Mesh(seatHeadGeo, skinMats[idx % skinMats.length]);
        head.position.set(0, 0.3, 0.02);
        g.add(torso, head);
        seats.push(g);
      });
      return { seats, seatCoords };
    };

    // Spawn 2 PSVs per route cleanly spaced around the loop (12 circulating matatus & Nganyas)
    SACCO_ROUTES.forEach((route, rIdx) => {
      for (let copy = 0; copy < 2; copy++) {
        const startIdx = copy === 0 ? 0 : Math.floor(route.waypoints.length * 0.5);
        const nextIdx = (startIdx + 1) % route.waypoints.length;
        const p0 = route.waypoints[startIdx];
        const p1 = route.waypoints[nextIdx];
        const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);

        const mesh = buildVehicleModel(
          route.vehicleType,
          route.primaryColor,
          contactShadowTex,
          enableShadows && copy === 0,
          {
            variantIndex: (route.variantIndex + copy) % 3,
            routeCode: route.routeCode,
            operatorName: route.operatorName,
          }
        );

        // Add driver silhouette in RHD (-X) cab seat + interior commuter passengers
        const driverGrp = new THREE.Group();
        driverGrp.position.set(-0.44, 1.05, route.vehicleType === 'long_distance_matatu' ? 2.12 : 1.7);
        const drvTorso = new THREE.Mesh(seatTorsoGeo, shirtMats[(rIdx + copy) % shirtMats.length]);
        const drvHead = new THREE.Mesh(seatHeadGeo, skinMats[(rIdx + copy) % skinMats.length]);
        drvHead.position.set(0, 0.3, 0.02);
        driverGrp.add(drvTorso, drvHead);
        mesh.bodyPivot.add(driverGrp);

        const { seats } = buildPassengerRowSeats(route.vehicleType === 'long_distance_matatu');
        seats.forEach((s) => mesh.bodyPivot.add(s));
        const initPax = 3 + ((rIdx * 3 + copy * 2) % (seats.length - 1));
        seats.forEach((s, si) => {
          s.visible = si < initPax;
        });

        const pos = new THREE.Vector3(p0.x, 0.02, p0.z);
        mesh.root.position.copy(pos);
        mesh.root.rotation.y = yaw;
        this.group.add(mesh.root);

        this.matatus.push({
          id: `${route.id}_${copy}`,
          route,
          mesh,
          waypoints: route.waypoints,
          wpIndex: nextIdx,
          position: pos,
          yaw,
          speed: route.cruiseSpeed * 0.5,
          bodyPitch: 0,
          bodyRoll: 0,
          doorOpenAmount: 0,
          state: 'driving',
          dwellTimer: 0,
          currentStage: null,
          nextStage: this.findNextStageFrom(route.waypoints, nextIdx),
          passengerCount: initPax,
          passengerSeats: seats,
          blinkSignal: 'none',
          musicOn: route.vehicleType === 'nganya',
          enabledInQuality: true,
        });
      }
    });

    // Spawn lightweight waiting commuters at all ground matatu stages
    const bodyGeo = track(new THREE.BoxGeometry(0.36, 0.56, 0.22));
    const headGeo = track(new THREE.SphereGeometry(0.13, 7, 6));
    const limbGeo = track(new THREE.BoxGeometry(0.11, 0.44, 0.11));
    const legGeo = track(new THREE.BoxGeometry(0.13, 0.5, 0.14));

    MATATU_STAGES.forEach((stage, sIdx) => {
      const list: StageCommuter[] = [];
      const roadDirX = -Math.sin(stage.stopYaw);
      const roadDirZ = -Math.cos(stage.stopYaw);
      // Vector pointing from shelter into the road bay
      const faceYaw = Math.atan2(stage.stopX - stage.shelterX, stage.stopZ - stage.shelterZ);
      const alongX = -Math.sin(stage.stopYaw);
      const alongZ = -Math.cos(stage.stopYaw);

      for (let k = 0; k < 2; k++) {
        const grp = new THREE.Group();
        const offsetAlong = (k === 0 ? -1.1 : 1.15);
        const hx = stage.shelterX + alongX * offsetAlong + roadDirX * 0.15;
        const hz = stage.shelterZ + alongZ * offsetAlong + roadDirZ * 0.15;
        grp.position.set(hx, SIDEWALK_HEIGHT, hz);
        grp.rotation.y = faceYaw;

        const cIdx = (sIdx * 2 + k) % shirtMats.length;
        const torso = new THREE.Mesh(bodyGeo, shirtMats[cIdx]);
        torso.position.y = 0.78;
        const head = new THREE.Mesh(headGeo, skinMats[(sIdx + k) % skinMats.length]);
        head.position.y = 1.2;
        const lArm = new THREE.Mesh(limbGeo, shirtMats[cIdx]);
        lArm.position.set(-0.24, 0.76, 0);
        const rArm = new THREE.Mesh(limbGeo, shirtMats[cIdx]);
        rArm.position.set(0.24, 0.76, 0);
        const lLeg = new THREE.Mesh(legGeo, trouserMat);
        lLeg.position.set(-0.1, 0.26, 0);
        const rLeg = new THREE.Mesh(legGeo, trouserMat);
        rLeg.position.set(0.1, 0.26, 0);

        grp.add(torso, head, lArm, rArm, lLeg, rLeg);
        this.group.add(grp);

        const c: StageCommuter = {
          group: grp,
          leftArm: lArm,
          rightArm: rArm,
          leftLeg: lLeg,
          rightLeg: rLeg,
          homeX: hx,
          homeZ: hz,
          homeYaw: faceYaw,
          phase: (sIdx * 1.3 + k * 2.1) % (Math.PI * 2),
          state: 'waiting',
          cooldown: 0,
        };
        list.push(c);
        this.allCommuters.push(c);
      }
      this.commutersByStage.set(stage.id, list);
    });
  }

  private findNextStageFrom(waypoints: RouteWaypoint[], idx: number): MatatuStage | null {
    for (let i = 0; i < waypoints.length; i++) {
      const wpCur = waypoints[(idx + i) % waypoints.length];
      if (wpCur.stageId) {
        return MATATU_STAGES.find((s) => s.id === wpCur.stageId) ?? null;
      }
    }
    return null;
  }

  applyQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    this.matatus.forEach((m, idx) => {
      const copyIdx = idx % 2;
      m.enabledInQuality =
        this.activeMatatuId === m.id || quality === 'high' || quality === 'medium' || copyIdx === 0;
      if (!m.enabledInQuality) m.mesh.root.visible = false;
    });
    this.allCommuters.forEach((c, idx) => {
      const isSecond = idx % 2 === 1;
      if (quality === 'low' && isSecond) {
        c.group.visible = false;
      } else if (c.state !== 'hidden') {
        c.group.visible = true;
      }
    });
  }

  update(
    dt: number,
    focusPos: THREE.Vector3,
    trafficPhase: 'ns_green' | 'ns_amber' | 'ew_green' | 'ew_amber',
    nightFactor: number,
    timePeriod: 'Morning' | 'Afternoon' | 'Evening' | 'Night',
    collisions: CollisionSystem,
    playerVehicles: Array<{ position: THREE.Vector3; radius?: number }>,
    viewDistScale = 1.0
  ): void {
    this.blinkClock += dt;
    const blinkOn = Math.sin(this.blinkClock * 7.5) > 0;
    const hlIntensity = 0.35 + nightFactor * 1.95;
    const scale = Math.max(0.65, Math.min(1.2, viewDistScale));
    const showR = 195 * scale;
    const hideR = showR + 22;
    const showSq = showR * showR;
    const hideSq = hideR * hideR;

    for (const m of this.matatus) {
      if (!m.enabledInQuality) continue;
      const distSqEarly =
        (m.position.x - focusPos.x) * (m.position.x - focusPos.x) +
        (m.position.z - focusPos.z) * (m.position.z - focusPos.z);
      const isAboard = this.activeMatatuId === m.id;
      const wasVis = m.mesh.root.visible;
      const wantVis = isAboard || (wasVis ? distSqEarly <= hideSq : distSqEarly <= showSq);
      if (wasVis !== wantVis) m.mesh.root.visible = wantVis;

      m.mesh.headlightMat.emissiveIntensity = hlIntensity;

      // Nganya cabin LED ambient glow
      if (m.mesh.cabinLedMat) {
        const isNganya = m.route.vehicleType === 'nganya';
        if (isNganya) {
          const pulse = m.musicOn
            ? 1.15 + 0.55 * Math.sin(this.blinkClock * 6.4)
            : 0.9 + nightFactor * 0.6;
          m.mesh.cabinLedMat.emissiveIntensity = pulse;
        } else {
          m.mesh.cabinLedMat.emissiveIntensity = 0.25 + nightFactor * 0.95;
        }
      }

      if (m.state === 'dwelling') {
        m.dwellTimer -= dt;
        m.speed = THREE.MathUtils.damp(m.speed, 0, 7.5, dt);
        m.doorOpenAmount = THREE.MathUtils.damp(m.doorOpenAmount, 1, 7.5, dt);
        m.blinkSignal = 'hazard';

        if (m.currentStage) {
          const dYaw = shortestAngleDiff(m.yaw, m.currentStage.stopYaw);
          m.yaw += dYaw * (1 - Math.exp(-6.5 * dt));
        }

        if (m.dwellTimer <= 0.7 && m.doorOpenAmount > 0.25) {
          // Begin sliding door shut cleanly before pulling out
          m.doorOpenAmount = THREE.MathUtils.damp(m.doorOpenAmount, 0, 8.5, dt);
        }

        if (m.dwellTimer <= 0) {
          m.state = 'driving';
          m.doorOpenAmount = 0;
          m.blinkSignal = 'none';
          m.currentStage = null;
          m.wpIndex = (m.wpIndex + 1) % m.waypoints.length;
          m.nextStage = this.findNextStageFrom(m.waypoints, m.wpIndex);
          if (this.onDoorToggle) {
            const distP = m.position.distanceTo(focusPos);
            if (distP < 28) this.onDoorToggle(false, distP);
          }
        }
      } else {
        m.doorOpenAmount = THREE.MathUtils.damp(m.doorOpenAmount, 0, 8.5, dt);
        const wpTarget = m.waypoints[m.wpIndex];
        const dx = wpTarget.x - m.position.x;
        const dz = wpTarget.z - m.position.z;
        const dist = Math.hypot(dx, dz);

        // Arrived at waypoint
        const arrivalRadius = wpTarget.stageId ? 2.6 : 3.2;
        if (dist < arrivalRadius) {
          if (wpTarget.stageId) {
            const stg = MATATU_STAGES.find((s) => s.id === wpTarget.stageId) ?? null;
            m.state = 'dwelling';
            m.dwellTimer = this.activeMatatuId === m.id ? 4.8 : 5.4;
            m.currentStage = stg;
            m.speed = 0;
            m.blinkSignal = 'hazard';

            // Update seated passengers count dynamically
            const deltaPax = ((Math.floor(this.blinkClock * 3) + m.wpIndex) % 3) - 1;
            const maxSeats = m.passengerSeats.length;
            m.passengerCount = THREE.MathUtils.clamp(m.passengerCount + deltaPax + 1, 2, maxSeats);
            for (let si = 0; si < maxSeats; si++) {
              m.passengerSeats[si].visible = si < m.passengerCount;
            }

            if (stg) {
              // Trigger waiting stage commuters to walk toward bus
              const stgComs = this.commutersByStage.get(stg.id);
              if (stgComs) {
                stgComs.forEach((sc, cIdx) => {
                  if (cIdx === 0 && sc.state === 'waiting') {
                    sc.state = 'boarding';
                    sc.cooldown = 3.2;
                  }
                });
              }
              const distToP = m.position.distanceTo(focusPos);
              if (this.onDoorToggle && distToP < 30) {
                this.onDoorToggle(true, distToP);
              }
              if (this.onStageArrival) {
                this.onStageArrival(
                  stg,
                  this.activeMatatuId === m.id,
                  `${m.route.routeCode} · ${m.route.operatorName}`
                );
              }
            }
            continue;
          } else {
            m.wpIndex = (m.wpIndex + 1) % m.waypoints.length;
            m.nextStage = this.findNextStageFrom(m.waypoints, m.wpIndex);
            continue;
          }
        }

        const dirX = dx / dist;
        const dirZ = dz / dist;
        const movingNS = Math.abs(dirZ) > Math.abs(dirX);

        // Indicate LEFT when approaching a named stage within 24m
        m.blinkSignal = wpTarget.stageId && dist < 24 ? 'left' : 'none';

        let shouldStop = false;

        // Traffic signal awareness near main central junctions
        if (m.position.y < 2.5) {
          for (const ix of [-64, 0, 64]) {
            for (const iz of [-64, 0, 64]) {
              const toIX = ix - m.position.x;
              const toIZ = iz - m.position.z;
              const fwd = toIX * dirX + toIZ * dirZ;
              const lat = Math.abs(-toIX * dirZ + toIZ * dirX);
              if (fwd > 8.5 && fwd < 15.5 && lat < 5.5) {
                if (movingNS && trafficPhase !== 'ns_green') shouldStop = true;
                if (!movingNS && trafficPhase !== 'ew_green') shouldStop = true;
              }
            }
          }
        }

        // Yield to player on foot (only when NOT riding inside this matatu)
        if (this.activeMatatuId !== m.id) {
          const toPX = focusPos.x - m.position.x;
          const toPZ = focusPos.z - m.position.z;
          const pFwd = toPX * dirX + toPZ * dirZ;
          const pLat = Math.abs(-toPX * dirZ + toPZ * dirX);
          if (pFwd > 0 && pFwd < 9.0 && pLat < 2.8) shouldStop = true;
        }

        // Yield to player's drivable vehicles ahead
        if (!shouldStop) {
          for (let i = 0; i < playerVehicles.length; i++) {
            const pv = playerVehicles[i];
            const vx = pv.position.x - m.position.x;
            const vz = pv.position.z - m.position.z;
            const vFwd = vx * dirX + vz * dirZ;
            const vLat = Math.abs(-vx * dirZ + vz * dirX);
            if (vFwd > 0 && vFwd < 8.8 && vLat < 2.8) {
              shouldStop = true;
              break;
            }
          }
        }

        // Keep safe spacing behind other route matatus
        if (!shouldStop) {
          for (let i = 0; i < this.matatus.length; i++) {
            const other = this.matatus[i];
            if (other === m || !other.enabledInQuality) continue;
            const ox = other.position.x - m.position.x;
            const oz = other.position.z - m.position.z;
            const oFwd = ox * dirX + oz * dirZ;
            const oLat = Math.abs(-ox * dirZ + oz * dirX);
            if (oFwd > 0 && oFwd < 10.5 && oLat < 2.6) {
              shouldStop = true;
              break;
            }
          }
        }

        const cornerSlow = dist < 11 ? 0.52 : 1.0;
        const rushBoost = timePeriod === 'Night' ? 1.06 : 1.0;
        const targetSpeed = shouldStop ? 0 : m.route.cruiseSpeed * cornerSlow * rushBoost;
        const prevSpeed = m.speed;
        m.speed = THREE.MathUtils.damp(m.speed, targetSpeed, shouldStop ? 6.5 : 2.3, dt);
        const accel = (m.speed - prevSpeed) / Math.max(dt, 0.008);

        m.position.x += dirX * m.speed * dt;
        m.position.z += dirZ * m.speed * dt;

        // Building / prop collision safety nudge without breaking route progress
        _tmpSafe.x = m.position.x;
        _tmpSafe.z = m.position.z;
        collisions.resolveCircle(m.position.x, m.position.z, 1.35, _tmpSafe);
        m.position.x = _tmpSafe.x;
        m.position.z = _tmpSafe.z;
        m.position.y = expresswaySurfaceAt(m.position.x, m.position.z, m.position.y) ?? 0.02;

        const targetYaw = Math.atan2(dirX, dirZ);
        const diff = shortestAngleDiff(m.yaw, targetYaw);
        const prevYaw = m.yaw;
        m.yaw += diff * (1 - Math.exp(-5.4 * dt));
        const yawVel = (m.yaw - prevYaw) / Math.max(dt, 0.008);

        const tPitch = THREE.MathUtils.clamp(-accel * 0.0026, -0.04, 0.04);
        const tRoll = THREE.MathUtils.clamp(yawVel * m.speed * 0.0044, -0.075, 0.075);
        m.bodyPitch = THREE.MathUtils.damp(m.bodyPitch, tPitch, 8, dt);
        m.bodyRoll = THREE.MathUtils.damp(m.bodyRoll, tRoll, 8, dt);

        const steerVis = THREE.MathUtils.clamp(diff * 0.65, -0.38, 0.38);
        for (const sp of m.mesh.frontSteerPivots) sp.rotation.y = steerVis;

        const brakingNow = shouldStop || accel < -1.1;
        m.mesh.brakeLightMat.emissiveIntensity = brakingNow ? 2.4 : 0.22 + nightFactor * 0.68;
      }

      const distSqToFocus =
        (m.position.x - focusPos.x) * (m.position.x - focusPos.x) +
        (m.position.z - focusPos.z) * (m.position.z - focusPos.z);

      m.mesh.root.position.copy(m.position);
      m.mesh.root.rotation.y = m.yaw;

      if (this.activeMatatuId === m.id || distSqToFocus <= 220 * 220) {
        // Apply door slide, wheel spin & blinker states for nearby or active matatus
        if (
          m.mesh.slidingDoorGroup &&
          m.mesh.slidingDoorClosedZ !== undefined &&
          m.mesh.slidingDoorOpenZ !== undefined
        ) {
          m.mesh.slidingDoorGroup.position.z = THREE.MathUtils.lerp(
            m.mesh.slidingDoorClosedZ,
            m.mesh.slidingDoorOpenZ,
            m.doorOpenAmount
          );
        }

        if (m.mesh.leftIndicatorMat) {
          m.mesh.leftIndicatorMat.emissiveIntensity =
            blinkOn && (m.blinkSignal === 'left' || m.blinkSignal === 'hazard') ? 2.5 : 0.16;
        }
        if (m.mesh.rightIndicatorMat) {
          m.mesh.rightIndicatorMat.emissiveIntensity =
            blinkOn && m.blinkSignal === 'hazard' ? 2.5 : 0.16;
        }

        m.mesh.bodyPivot.rotation.x = m.bodyPitch;
        m.mesh.bodyPivot.rotation.z = m.bodyRoll;

        const spin = m.speed * dt * 2.4;
        for (const w of m.mesh.wheels) w.rotation.x += spin;
      }
    }

    // Animate stage waiting commuters (nearby stages within 120m for performance)
    for (const stg of MATATU_STAGES) {
      const dStage = Math.hypot(stg.shelterX - focusPos.x, stg.shelterZ - focusPos.z);
      const list = this.commutersByStage.get(stg.id);
      if (!list) continue;

      if (dStage > 125) {
        for (let i = 0; i < list.length; i++) {
          if (list[i].group.visible) list[i].group.visible = false;
        }
        continue;
      }

      for (let i = 0; i < list.length; i++) {
        const sc = list[i];
        if (this.quality === 'low' && i % 2 === 1) continue;

        if (sc.state === 'waiting') {
          sc.group.visible = true;
          const sway = Math.sin(this.blinkClock * 1.9 + sc.phase) * 0.04;
          sc.leftArm.rotation.x = sway;
          sc.rightArm.rotation.x = -sway;
          sc.leftLeg.rotation.x = 0;
          sc.rightLeg.rotation.x = 0;
        } else if (sc.state === 'boarding') {
          const tx = stg.stopX + Math.cos(stg.stopYaw) * 1.25;
          const tz = stg.stopZ - Math.sin(stg.stopYaw) * 1.25;
          const dx = tx - sc.group.position.x;
          const dz = tz - sc.group.position.z;
          const dd = Math.hypot(dx, dz);
          if (dd < 0.4 || sc.cooldown <= 0) {
            sc.state = 'hidden';
            sc.group.visible = false;
            sc.cooldown = 12;
          } else {
            sc.cooldown -= dt;
            const walkStep = Math.min(dd, 1.55 * dt);
            sc.group.position.x += (dx / dd) * walkStep;
            sc.group.position.z += (dz / dd) * walkStep;
            sc.group.rotation.y = Math.atan2(dx, dz);
            const stride = Math.sin(this.blinkClock * 9.5 + sc.phase) * 0.55;
            sc.leftLeg.rotation.x = stride;
            sc.rightLeg.rotation.x = -stride;
            sc.leftArm.rotation.x = -stride * 0.6;
            sc.rightArm.rotation.x = stride * 0.6;
          }
        } else {
          sc.cooldown -= dt;
          if (sc.cooldown <= 0) {
            sc.state = 'waiting';
            sc.group.position.set(sc.homeX, SIDEWALK_HEIGHT, sc.homeZ);
            sc.group.rotation.y = sc.homeYaw;
            sc.group.visible = true;
          }
        }
      }
    }
  }

  findNearestBoardablePrompt(playerPos: THREE.Vector3, maxDist = 11.0): NearbyInteraction | null {
    let best: RouteMatatu | null = null;
    let bestDist = maxDist;
    for (const m of this.matatus) {
      if (!m.mesh.root.visible) continue;
      // Can board any stopped or slow-moving matatu/Nganya, or hail one pulling up
      if (m.speed > 7.5) continue;
      const d = Math.hypot(m.position.x - playerPos.x, m.position.z - playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
    if (!best) return null;
    const isNganya = best.route.vehicleType === 'nganya';
    return {
      kind: 'matatu_ride',
      id: best.id,
      label: `Board ${best.route.routeCode} · ${best.route.operatorName}`,
      sublabel: isNganya
        ? `Nganya · KSh ${MATATU_FARE_KSH}`
        : `Matatu · Next: ${best.nextStage?.name ?? 'City Loop'} · KSh ${MATATU_FARE_KSH}`,
      distance: bestDist,
    };
  }

  boardMatatu(matatuId: string): {
    ok: boolean;
    routeCode: string;
    operatorName: string;
    vehicleType: VehicleType;
    stageName: string | null;
    nextStageName: string | null;
    isNganya: boolean;
  } | null {
    const m = this.matatus.find((x) => x.id === matatuId);
    if (!m) return null;
    this.activeMatatuId = m.id;
    m.enabledInQuality = true;
    m.mesh.root.visible = true;
    m.doorOpenAmount = 1;
    if (m.state === 'driving') {
      m.state = 'dwelling';
      m.dwellTimer = 2.6;
      m.speed = 0;
    }
    this.cameraMode = 'cabin_right';
    this.lookYaw = 0;
    this.lookPitch = 0.04;
    m.musicOn = m.route.vehicleType === 'nganya';
    return {
      ok: true,
      routeCode: m.route.routeCode,
      operatorName: m.route.operatorName,
      vehicleType: m.route.vehicleType,
      stageName: m.currentStage?.name ?? m.nextStage?.name ?? null,
      nextStageName: m.nextStage?.name ?? null,
      isNganya: m.route.vehicleType === 'nganya',
    };
  }

  isPlayerAboard(): boolean {
    return this.activeMatatuId !== null;
  }

  getActiveMatatu() {
    if (!this.activeMatatuId) return null;
    const m = this.matatus.find((x) => x.id === this.activeMatatuId);
    if (!m) return null;
    return {
      id: m.id,
      routeCode: m.route.routeCode,
      operatorName: m.route.operatorName,
      vehicleType: m.route.vehicleType,
      speedMs: m.speed,
      musicOn: m.musicOn,
      isNganya: m.route.vehicleType === 'nganya',
      position: m.position,
      yaw: m.yaw,
      currentStage: m.currentStage,
      nextStage: m.nextStage,
    };
  }

  toggleMusic(): boolean {
    if (!this.activeMatatuId) return false;
    const m = this.matatus.find((x) => x.id === this.activeMatatuId);
    if (!m) return false;
    m.musicOn = !m.musicOn;
    return m.musicOn;
  }

  skipToNextStage(): MatatuStage | null {
    if (!this.activeMatatuId) return null;
    const m = this.matatus.find((x) => x.id === this.activeMatatuId);
    if (!m) return null;

    // Locate next waypoint with a stageId
    let targetIdx = m.wpIndex;
    if (m.state === 'dwelling') {
      targetIdx = (targetIdx + 1) % m.waypoints.length;
    }
    for (let i = 0; i < m.waypoints.length; i++) {
      const idx = (targetIdx + i) % m.waypoints.length;
      const wpCand = m.waypoints[idx];
      if (wpCand.stageId) {
        const stg = MATATU_STAGES.find((s) => s.id === wpCand.stageId) ?? null;
        if (stg) {
          const approachX = stg.stopX + Math.sin(stg.stopYaw) * -9.5;
          const approachZ = stg.stopZ + Math.cos(stg.stopYaw) * -9.5;
          m.position.set(approachX, 0.02, approachZ);
          m.yaw = stg.stopYaw;
          m.wpIndex = idx;
          m.state = 'driving';
          m.speed = 6.5;
          m.doorOpenAmount = 0;
          m.nextStage = stg;
          m.mesh.root.position.copy(m.position);
          m.mesh.root.rotation.y = m.yaw;
          return stg;
        }
      }
    }
    return null;
  }

  exitMatatu(collisions: CollisionSystem): {
    x: number;
    z: number;
    yaw: number;
    stageName: string | null;
  } | null {
    if (!this.activeMatatuId) return null;
    const m = this.matatus.find((x) => x.id === this.activeMatatuId);
    this.activeMatatuId = null;
    if (!m) return null;

    m.doorOpenAmount = 1;
    // Step out cleanly onto LEFT (+X) curbside sidewalk
    const leftX = Math.cos(m.yaw);
    const leftZ = -Math.sin(m.yaw);
    const ex = m.position.x + leftX * 2.35;
    const ez = m.position.z + leftZ * 2.35;
    _tmpSafe.x = ex;
    _tmpSafe.z = ez;
    collisions.resolveCircle(ex, ez, 0.55, _tmpSafe);
    return {
      x: _tmpSafe.x,
      z: _tmpSafe.z,
      yaw: Math.atan2(leftX, leftZ),
      stageName: m.currentStage?.name ?? null,
    };
  }

  cycleCameraMode(): string {
    const order: MatatuCamMode[] = ['cabin_right', 'cabin_left', 'cockpit', 'external', 'orbit'];
    const nextIdx = (order.indexOf(this.cameraMode) + 1) % order.length;
    this.cameraMode = order[nextIdx];
    this.lookYaw = 0;
    this.lookPitch = this.cameraMode === 'external' ? 0.2 : 0.04;
    return CAM_LABELS[this.cameraMode];
  }

  rotateLook(dx: number, dy: number, sensitivity: number, invertY: boolean): void {
    const scale = 0.004 * sensitivity;
    this.lookYaw -= dx * scale;
    const dirY = invertY ? -1 : 1;
    this.lookPitch = THREE.MathUtils.clamp(this.lookPitch + dy * scale * dirY, -0.45, 0.65);
  }

  applyRideCamera(camera: THREE.Camera, dt: number): void {
    const m = this.matatus.find((x) => x.id === this.activeMatatuId);
    if (!m) return;

    const sinY = Math.sin(m.yaw);
    const cosY = Math.cos(m.yaw);
    _tmpForward.set(sinY, 0, cosY);
    _tmpRight.set(cosY, 0, -sinY); // +X local left side

    if (this.cameraMode === 'cabin_right' || this.cameraMode === 'cabin_left' || this.cameraMode === 'cockpit') {
      const localX =
        this.cameraMode === 'cabin_right' ? -0.48 : this.cameraMode === 'cabin_left' ? 0.48 : 0.36;
      const localY = 1.62;
      const localZ = this.cameraMode === 'cockpit' ? 1.08 : -0.55;

      _tmpCamPos
        .copy(m.position)
        .addScaledVector(_tmpRight, localX)
        .addScaledVector(_tmpUp, localY)
        .addScaledVector(_tmpForward, localZ);

      const baseYaw =
        this.cameraMode === 'cabin_right'
          ? m.yaw - 0.55
          : this.cameraMode === 'cabin_left'
          ? m.yaw + 0.55
          : m.yaw;
      const viewYaw = baseYaw + this.lookYaw;
      _tmpLookAt.set(
        _tmpCamPos.x + Math.sin(viewYaw) * 8,
        _tmpCamPos.y - Math.sin(this.lookPitch) * 6,
        _tmpCamPos.z + Math.cos(viewYaw) * 8
      );
      camera.position.copy(_tmpCamPos);
      camera.lookAt(_tmpLookAt);
      return;
    }

    // External chase or street orbit
    const dist = this.cameraMode === 'external' ? 8.8 : 7.6;
    const height = this.cameraMode === 'external' ? 3.5 : 2.9;
    const yawAngle = this.cameraMode === 'external' ? m.yaw + this.lookYaw * 0.45 : m.yaw + this.lookYaw + 0.65;
    _tmpCamPos.set(
      m.position.x - Math.sin(yawAngle) * dist,
      m.position.y + height + this.lookPitch * 2.5,
      m.position.z - Math.cos(yawAngle) * dist
    );
    _tmpLookAt.set(m.position.x, m.position.y + 1.35, m.position.z);
    const alpha = 1 - Math.exp(-8 * dt);
    camera.position.lerp(_tmpCamPos, alpha);
    camera.lookAt(_tmpLookAt);
  }

  getHudState(): TransportHudState | null {
    if (!this.activeMatatuId) return null;
    const m = this.matatus.find((x) => x.id === this.activeMatatuId);
    if (!m) return null;
    return {
      mode: 'matatu',
      vehicleName: `${m.route.routeCode} · ${m.route.operatorName}`,
      cameraMode: this.cameraMode,
      cameraLabel: CAM_LABELS[this.cameraMode],
      speedKmh: Math.round(m.speed * 3.6),
      altitudeM: 0,
      headingDeg: Math.round((((m.yaw * 180) / Math.PI) % 360 + 360) % 360),
      canExitSafely: true,
      matatuId: m.id,
      routeCode: m.route.routeCode,
      saccoName: m.route.operatorName,
      isNganya: m.route.vehicleType === 'nganya',
      currentStageName: m.currentStage?.name,
      nextStageName: m.nextStage?.name,
      isStoppedAtStage: m.state === 'dwelling',
      dwellRemainingSec: m.state === 'dwelling' ? Math.max(0, m.dwellTimer) : undefined,
      fareKsh: MATATU_FARE_KSH,
      musicOn: m.musicOn,
      doorOpen: m.doorOpenAmount > 0.25,
      passengerCount: m.passengerCount,
    };
  }

  appendMiniMapEntities(out: MiniMapEntity[]): void {
    for (const stg of MATATU_STAGES) {
      out.push({
        id: stg.id,
        x: stg.shelterX,
        z: stg.shelterZ,
        kind: 'matatu_stage',
        color: '#22c55e',
        label: stg.name,
      });
    }
    for (const m of this.matatus) {
      if (!m.enabledInQuality) continue;
      out.push({
        id: m.id,
        x: m.position.x,
        z: m.position.z,
        kind: 'matatu',
        color: m.route.accentHex,
        label: `${m.route.routeCode} ${m.route.operatorName}`,
      });
    }
  }

  fillVehicleObstacles(
    out: Array<{ x: number; z: number; yaw: number; speed: number; radius: number }>,
    startIdx: number
  ): number {
    let idx = startIdx;
    for (let i = 0; i < this.matatus.length; i++) {
      const m = this.matatus[i];
      if (!m.enabledInQuality) continue;
      let slot = out[idx];
      if (!slot) {
        slot = { x: 0, z: 0, yaw: 0, speed: 0, radius: 2.55 };
        out.push(slot);
      }
      slot.x = m.position.x;
      slot.z = m.position.z;
      slot.yaw = m.yaw;
      slot.speed = m.speed;
      slot.radius = 2.55;
      idx++;
    }
    return idx;
  }

  dispose(): void {
    this.matatus.forEach((m) => m.mesh.disposables.forEach((d) => d.dispose()));
    this.disposables.forEach((d) => d.dispose());
  }
}
