import * as THREE from 'three';
import type {
  GraphicsQuality,
  MiniMapEntity,
  NearbyInteraction,
  TransportCameraMode,
  TransportHudState,
} from '../types';
import { batchStaticGroup } from '../world/GeometryBatchHelper';
import {
  type AnimatedEntranceRegistry,
  buildAnimatedEntranceAssembly,
  createArchMaterials,
} from '../world/ArchitecturalFacadeHelper';
import { createSignTexture } from '../world/ProceduralTextures';
import {
  RAIL_CROSSINGS,
  RAIL_SAMPLES,
  RAIL_STATIONS,
  RAIL_TOTAL_LENGTH,
  TRAIN_SPECS,
  sampleRailAtProgress,
  type RailStationDef,
  type TrainSpec,
} from './TransportCatalog';

export interface TrainStationDoorEvent {
  stationId: string;
  entranceX: number;
  entranceZ: number;
  platformX: number;
  platformZ: number;
  isBoarding: boolean;
  justArrived: boolean;
}

interface TrainCarRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  leftDoorGlow: THREE.Mesh;
  rightDoorGlow: THREE.Mesh;
  isLead: boolean;
  isTail: boolean;
}

interface ActiveTrain {
  spec: TrainSpec;
  cars: TrainCarRig[];
  progress: number; // [0..1) along closed loop
  speedMs: number;
  state: 'running' | 'dwell';
  dwellTimer: number;
  currentStationIdx: number;
  nextStationIdx: number;
  holdAtStation: boolean;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  interiorStripMat: THREE.MeshStandardMaterial;
  doorGlowMat: THREE.MeshStandardMaterial;
  leadPos: THREE.Vector3;
  leadYaw: number;
  leadPitch: number;
  justArrivedStationId: string | null;
}

interface CrossingRig {
  x: number;
  z: number;
  armLeft: THREE.Group;
  armRight: THREE.Group;
  lampMatA: THREE.MeshStandardMaterial;
  lampMatB: THREE.MeshStandardMaterial;
  closeAmount: number;
}

const _sample = { x: 0, y: 0, z: 0, yaw: 0, slopePitch: 0 };
const _dummy = new THREE.Object3D();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();

const CAR_LENGTH = 10.6;
const CAR_GAP = 0.7;
const CAR_STEP_M = CAR_LENGTH + CAR_GAP;
const STATION_DWELL_SEC = 14.0;
const TRAIN_CAMERA_MODES: readonly TransportCameraMode[] = [
  'cabin_right',
  'cabin_left',
  'cockpit',
  'external',
  'orbit',
];

function wrapForwardDist(fromU: number, toU: number): number {
  const d = ((toU - fromU) % 1 + 1) % 1;
  return d * RAIL_TOTAL_LENGTH;
}

function getCameraLabel(mode: TransportCameraMode): string {
  switch (mode) {
    case 'cabin_right':
      return 'Window Seat · R';
    case 'cabin_left':
      return 'Window Seat · L';
    case 'cockpit':
      return 'Driver Cab';
    case 'orbit':
      return 'Scenic Orbit';
    default:
      return 'External Chase';
  }
}

/**
 * Functional elevated & grade-level Metro-Rail network across Mji Mkuu:
 * - Closed rounded-rectangle viaduct loop (~1.16 km) linking all 6 districts + MKIA Airport
 * - Instanced concrete deck segments, steel running rails, timber/concrete sleepers, and viaduct piers
 * - 4 steel-truss highway bridges spanning over the N/S/E/W arterial avenues
 * - Animated Airport Boulevard grade crossing with striped boom barriers & flashing lamps
 * - 6 passenger railway stations (including the grand Mji Mkuu Central Station) with glass canopies,
 *   ticket kiosks, benches, pedestrian stair towers, yellow tactile edges, and illuminated signage
 * - 2 live 3-car articulated passenger trains with detailed interiors & exteriors, panoramic transparent
 *   windows, schedule dwell stops, NPC boarding door events, and interactive player boarding/ride controls
 */
export class RailwaySystem {
  public readonly group = new THREE.Group();
  public readonly detailGroup = new THREE.Group();
  public readonly trains: ActiveTrain[] = [];
  private readonly crossings: CrossingRig[] = [];
  private readonly nightEmissives: Array<{ mat: THREE.MeshStandardMaterial; max: number }> = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly doorEventsBuf: TrainStationDoorEvent[] = [];

  // Active player ride state
  public activeTrainId: string | null = null;
  public cameraMode: TransportCameraMode = 'cabin_right';
  public targetDestinationId: string | null = null;
  private lookOffsetYaw = 0;
  private lookOffsetPitch = 0.04;
  private elapsedSec = 0;
  private quality: GraphicsQuality = 'medium';

  // Callback hooks wired by GameEngine
  public onStationArrival?: (station: RailStationDef, isPlayerAboard: boolean) => void;
  public onStationDeparture?: (station: RailStationDef, next: RailStationDef, isPlayerAboard: boolean) => void;

  constructor(
    maxAnisotropy: number,
    enableShadows: boolean,
    entrances?: AnimatedEntranceRegistry
  ) {
    this.group.name = 'MjiMkuuMetroRail';
    this.detailGroup.name = 'MjiMkuuMetroRailDetails';
    this.group.add(this.detailGroup);

    const track = <T extends { dispose: () => void }>(item: T): T => {
      this.disposables.push(item);
      return item;
    };

    // Shared PBR materials for ultra-low draw-call count
    const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0x8e959c, roughness: 0.88, metalness: 0.05 }));
    const darkConcreteMat = track(new THREE.MeshStandardMaterial({ color: 0x5c646d, roughness: 0.9, metalness: 0.06 }));
    const steelRailMat = track(new THREE.MeshStandardMaterial({ color: 0xb4bec8, roughness: 0.28, metalness: 0.86 }));
    const sleeperMat = track(new THREE.MeshStandardMaterial({ color: 0x4b4640, roughness: 0.92, metalness: 0.04 }));
    const trussSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.38, metalness: 0.72 }));
    const goldTrimMat = track(new THREE.MeshStandardMaterial({ color: 0xe59a24, roughness: 0.36, metalness: 0.58 }));
    const tactileYellowMat = track(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.68, metalness: 0.05 }));
    const canopyGlassMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        roughness: 0.14,
        metalness: 0.22,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      })
    );
    const stationFloorMat = track(new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.82, metalness: 0.03 }));
    const darkMetalMat = track(new THREE.MeshStandardMaterial({ color: 0x202731, roughness: 0.38, metalness: 0.76 }));
    const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x825534, roughness: 0.84, metalness: 0.04 }));
    const platformLampMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfff3cc,
        emissive: new THREE.Color(0xffdfa0),
        emissiveIntensity: 0.35,
        roughness: 0.2,
      })
    );
    this.nightEmissives.push({ mat: platformLampMat, max: 2.2 });

    // =========================================================
    // 1. INSTANCED VIADUCT DECK, BALLAST, SLEEPERS, RAILS & PIERS
    // =========================================================
    const n = RAIL_SAMPLES.length;
    const segLen = (RAIL_TOTAL_LENGTH / n) * 1.14;

    const deckGeo = track(new THREE.BoxGeometry(4.6, 0.58, segLen));
    const railGeo = track(new THREE.BoxGeometry(0.14, 0.18, segLen * 1.04));
    const sleeperGeo = track(new THREE.BoxGeometry(2.5, 0.12, 0.28));
    const pierGeo = track(new THREE.BoxGeometry(1.45, 1.0, 1.1));
    const capGeo = track(new THREE.BoxGeometry(4.4, 0.48, 1.4));
    const parapetGeo = track(new THREE.BoxGeometry(0.22, 0.65, segLen));

    // Count piers (every ~16m on elevated stretches, skipping highway bridge openings!)
    const pierIndices: number[] = [];
    for (let i = 0; i < n; i += 6) {
      const s = RAIL_SAMPLES[i];
      if (s.y < 1.35 || s.isBridge) continue;
      // Avoid planting a pier directly inside cross roads x=±188, z=±188, or inner ring corners
      if (Math.abs(s.x) < 12 || Math.abs(s.z) < 12) continue;
      if (Math.abs(s.x + 188) < 9 || Math.abs(s.x - 188) < 9) continue;
      pierIndices.push(i);
    }

    const deckInst = new THREE.InstancedMesh(deckGeo, concreteMat, n);
    const railInst = new THREE.InstancedMesh(railGeo, steelRailMat, n * 2);
    const sleeperCount = Math.floor(n / 2);
    const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
    const parapetInst = new THREE.InstancedMesh(parapetGeo, darkConcreteMat, n * 2);
    const pierInst = new THREE.InstancedMesh(pierGeo, darkConcreteMat, Math.max(1, pierIndices.length));
    const capInst = new THREE.InstancedMesh(capGeo, concreteMat, Math.max(1, pierIndices.length));

    deckInst.receiveShadow = enableShadows;
    pierInst.castShadow = enableShadows;

    let rIdx = 0;
    let pIdx = 0;
    let sIdx = 0;
    const gaugeHalf = 0.72;
    for (let i = 0; i < n; i++) {
      const s = RAIL_SAMPLES[i];
      const cos = Math.cos(s.yaw);
      const sin = Math.sin(s.yaw);

      // Deck / ballast bed
      _dummy.position.set(s.x, s.y - 0.28, s.z);
      _dummy.rotation.order = 'YXZ';
      _dummy.rotation.set(-s.slopePitch, s.yaw, 0);
      _dummy.scale.set(1, s.isGrade ? 0.35 : 1, 1);
      _dummy.updateMatrix();
      deckInst.setMatrixAt(i, _dummy.matrix);

      // Left & right steel rails
      for (const side of [-1, 1]) {
        const off = side * gaugeHalf;
        _dummy.position.set(s.x + cos * off, s.y + 0.08, s.z - sin * off);
        _dummy.rotation.set(-s.slopePitch, s.yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        railInst.setMatrixAt(rIdx++, _dummy.matrix);
      }

      // Parapet guard walls on elevated viaduct only
      for (const side of [-1, 1]) {
        if (s.y > 1.2) {
          const off = side * 2.18;
          _dummy.position.set(s.x + cos * off, s.y + 0.24, s.z - sin * off);
          _dummy.rotation.set(-s.slopePitch, s.yaw, 0);
          _dummy.scale.set(1, 1, 1);
        } else {
          _dummy.position.set(0, -100, 0);
          _dummy.scale.set(0.001, 0.001, 0.001);
        }
        _dummy.updateMatrix();
        parapetInst.setMatrixAt(pIdx++, _dummy.matrix);
      }

      // Sleepers (every 2nd sample -> ~4.8m spacing crisp instanced silhouette)
      if (i % 2 === 0 && sIdx < sleeperCount) {
        _dummy.position.set(s.x, s.y + 0.01, s.z);
        _dummy.rotation.set(-s.slopePitch, s.yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        sleeperInst.setMatrixAt(sIdx++, _dummy.matrix);
      }
    }

    for (let k = 0; k < pierIndices.length; k++) {
      const s = RAIL_SAMPLES[pierIndices[k]];
      const h = Math.max(0.5, s.y - 0.65);
      _dummy.position.set(s.x, h * 0.5, s.z);
      _dummy.rotation.set(0, s.yaw, 0);
      _dummy.scale.set(1, h, 1);
      _dummy.updateMatrix();
      pierInst.setMatrixAt(k, _dummy.matrix);

      _dummy.position.set(s.x, s.y - 0.68, s.z);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      capInst.setMatrixAt(k, _dummy.matrix);
    }

    for (const im of [deckInst, railInst, sleeperInst, parapetInst, pierInst, capInst]) {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      this.group.add(im);
      this.disposables.push(im);
    }

    // =========================================================
    // 2. FOUR STEEL-TRUSS HIGHWAY BRIDGES (over N/S/E/W spines)
    // =========================================================
    const bridgeSpans = [
      { x: 0, z: -138, rotY: Math.PI / 2, label: 'NORTH EXPRESS BRIDGE' },
      { x: 0, z: 138, rotY: Math.PI / 2, label: 'SOUTH COASTAL BRIDGE' },
      { x: 138, z: 0, rotY: 0, label: 'EASTGATE RAIL BRIDGE' },
      { x: -138, z: 0, rotY: 0, label: 'WESTGATE RAIL BRIDGE' },
    ];
    const chordGeo = track(new THREE.BoxGeometry(0.28, 0.34, 24));
    const postGeo = track(new THREE.BoxGeometry(0.24, 3.6, 0.24));
    const crossBraceGeo = track(new THREE.BoxGeometry(5.2, 0.24, 0.24));
    const abutmentGeo = track(new THREE.BoxGeometry(5.4, 5.5, 2.2));

    for (const b of bridgeSpans) {
      const bg = new THREE.Group();
      bg.position.set(b.x, 5.8, b.z);
      bg.rotation.y = b.rotY;
      for (const side of [-2.45, 2.45]) {
        const topChord = new THREE.Mesh(chordGeo, trussSteelMat);
        topChord.position.set(side, 3.5, 0);
        bg.add(topChord);
        const botChord = new THREE.Mesh(chordGeo, goldTrimMat);
        botChord.position.set(side, -0.1, 0);
        bg.add(botChord);
        for (let zOff = -10; zOff <= 10; zOff += 5) {
          const post = new THREE.Mesh(postGeo, trussSteelMat);
          post.position.set(side, 1.75, zOff);
          bg.add(post);
        }
      }
      for (let zOff = -10; zOff <= 10; zOff += 5) {
        const overhead = new THREE.Mesh(crossBraceGeo, trussSteelMat);
        overhead.position.set(0, 3.55, zOff);
        bg.add(overhead);
      }
      for (const endZ of [-12.5, 12.5]) {
        const ab = new THREE.Mesh(abutmentGeo, darkConcreteMat);
        ab.position.set(0, -3.05, endZ);
        bg.add(ab);
      }
      this.group.add(bg);
    }

    // =========================================================
    // 3. ANIMATED GRADE-LEVEL RAILWAY CROSSING (Airport Blvd)
    // =========================================================
    const xPostGeo = track(new THREE.CylinderGeometry(0.14, 0.16, 3.2, 8));
    const xArmGeo = track(new THREE.BoxGeometry(5.6, 0.14, 0.12));
    xArmGeo.translate(2.8, 0, 0);
    const xStripeMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }));
    const xLampGeo = track(new THREE.SphereGeometry(0.16, 7, 6));

    for (const xc of RAIL_CROSSINGS) {
      const xg = new THREE.Group();
      xg.position.set(xc.x, 0, xc.z);
      xg.rotation.y = xc.yaw;

      const lampMatA = track(
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: new THREE.Color(0xef4444),
          emissiveIntensity: 0.1,
        })
      );
      const lampMatB = track(
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: new THREE.Color(0xef4444),
          emissiveIntensity: 0.1,
        })
      );

      const postL = new THREE.Mesh(xPostGeo, darkMetalMat);
      postL.position.set(-6.4, 1.6, -4.2);
      const postR = new THREE.Mesh(xPostGeo, darkMetalMat);
      postR.position.set(6.4, 1.6, 4.2);
      xg.add(postL, postR);

      const lampL1 = new THREE.Mesh(xLampGeo, lampMatA);
      lampL1.position.set(-6.4, 2.9, -4.0);
      const lampR1 = new THREE.Mesh(xLampGeo, lampMatB);
      lampR1.position.set(6.4, 2.9, 4.0);
      xg.add(lampL1, lampR1);

      const armLeft = new THREE.Group();
      armLeft.userData.noBatch = true;
      armLeft.position.set(-6.2, 1.15, -4.2);
      armLeft.add(new THREE.Mesh(xArmGeo, xStripeMat));
      armLeft.rotation.z = 1.35; // raised open by default
      xg.add(armLeft);

      const armRight = new THREE.Group();
      armRight.userData.noBatch = true;
      armRight.position.set(6.2, 1.15, 4.2);
      armRight.rotation.y = Math.PI;
      armRight.add(new THREE.Mesh(xArmGeo, xStripeMat));
      armRight.rotation.z = 1.35;
      xg.add(armRight);

      // Asphalt crossing pad markings
      const pad = new THREE.Mesh(
        track(new THREE.BoxGeometry(13.2, 0.08, 3.8)),
        darkConcreteMat
      );
      pad.position.set(0, 0.24, 0);
      xg.add(pad);

      this.group.add(xg);
      this.crossings.push({
        x: xc.x,
        z: xc.z,
        armLeft,
        armRight,
        lampMatA,
        lampMatB,
        closeAmount: 0,
      });
    }

    // =========================================================
    // 4. SIX PASSENGER RAILWAY STATIONS (Grand Central + 5 Hubs)
    // =========================================================
    for (const stn of RAIL_STATIONS) {
      const sg = new THREE.Group();
      sg.position.set(stn.x, 0, stn.z);
      sg.rotation.y = stn.trackYaw;

      const s = stn.platformSide; // local X side
      const platLen = stn.platformLength;
      const platW = stn.isCentral ? 7.2 : 5.2;
      const platCenterX = s * (2.25 + platW * 0.5);
      const platY = stn.trackY + 0.72;

      // Elevated or grade platform deck
      const deck = new THREE.Mesh(
        track(new THREE.BoxGeometry(platW, 0.52, platLen)),
        stationFloorMat
      );
      deck.position.set(platCenterX, platY - 0.26, 0);
      deck.castShadow = enableShadows;
      deck.receiveShadow = enableShadows;
      sg.add(deck);

      // Yellow safety tactile edge strip
      const tactile = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.45, 0.04, platLen)),
        tactileYellowMat
      );
      tactile.position.set(s * 2.48, platY + 0.02, 0);
      sg.add(tactile);

      // Structural support columns down to ground if elevated
      if (stn.trackY > 1.2) {
        const colH = platY - 0.52;
        const colGeo = track(new THREE.BoxGeometry(0.8, colH, 0.8));
        for (let z = -platLen * 0.38; z <= platLen * 0.38; z += platLen * 0.38) {
          const c = new THREE.Mesh(colGeo, darkConcreteMat);
          c.position.set(platCenterX + s * (platW * 0.22), colH * 0.5, z);
          sg.add(c);
        }

        // Sloped pedestrian staircase & access tower connecting sidewalk to platform
        const stairLen = Math.hypot(colH, 10.5);
        const stairPitch = Math.atan2(colH, 10.5);
        const stair = new THREE.Mesh(
          track(new THREE.BoxGeometry(2.6, 0.42, stairLen)),
          concreteMat
        );
        stair.position.set(platCenterX + s * (platW * 0.5 + 1.6), colH * 0.5, 4.5);
        stair.rotation.x = stairPitch;
        sg.add(stair);

        const railBar = new THREE.Mesh(
          track(new THREE.BoxGeometry(2.7, 0.14, stairLen)),
          goldTrimMat
        );
        railBar.position.set(platCenterX + s * (platW * 0.5 + 1.6), colH * 0.5 + 0.95, 4.5);
        railBar.rotation.x = stairPitch;
        sg.add(railBar);
      }

      // Canopy frame + tinted glass arched roof (extra grand vault for Central Station!)
      const canopyH = stn.isCentral ? 5.2 : 3.9;
      const postH = canopyH;
      const cPostGeo = track(new THREE.CylinderGeometry(0.14, 0.16, postH, 7));
      for (let z = -platLen * 0.4; z <= platLen * 0.4; z += platLen * 0.266) {
        const p = new THREE.Mesh(cPostGeo, darkMetalMat);
        p.position.set(platCenterX + s * (platW * 0.3), platY + postH * 0.5, z);
        sg.add(p);
      }

      const canopySpan = stn.isCentral ? platW + 5.8 : platW + 1.4;
      const canopyCenterX = stn.isCentral ? platCenterX - s * 2.2 : platCenterX;
      const roof = new THREE.Mesh(
        track(new THREE.BoxGeometry(canopySpan, 0.16, platLen + 1.2)),
        canopyGlassMat
      );
      roof.position.set(canopyCenterX, platY + canopyH, 0);
      sg.add(roof);

      const accentBeam = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.28, 0.42, platLen + 1.4)),
        track(new THREE.MeshStandardMaterial({ color: stn.accentColor, roughness: 0.4, metalness: 0.45 }))
      );
      accentBeam.position.set(platCenterX + s * (platW * 0.5 + 0.2), platY + canopyH - 0.1, 0);
      sg.add(accentBeam);

      // Central Station iconic clock-arch & grand ground concourse pavilion
      if (stn.isCentral) {
        const archGeo = track(new THREE.TorusGeometry(6.8, 0.35, 7, 18, Math.PI));
        for (const az of [-15, 0, 15]) {
          const arch = new THREE.Mesh(archGeo, goldTrimMat);
          arch.position.set(platCenterX - s * 2.2, platY + canopyH - 0.2, az);
          sg.add(arch);
        }
        const concourse = new THREE.Mesh(
          track(new THREE.BoxGeometry(9.5, 4.2, 16)),
          concreteMat
        );
        concourse.position.set(platCenterX + s * (platW * 0.5 + 4.8), 2.1, -6);
        sg.add(concourse);
        const concGlass = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.2, 3.0, 13.5)),
          canopyGlassMat
        );
        concGlass.position.set(platCenterX + s * (platW * 0.5 + 9.6), 2.0, -6);
        sg.add(concGlass);

        // Ground-level Playable Central Station Grand Concourse Pavilion beside stn_central (door centered at world x=76, z=121.2)
        const hallW = 11.0;
        const hallH = 5.4;
        const hallD = 8.4;
        const hallG = new THREE.Group();
        hallG.position.set(77.5, 0.04, 126.2);
        const hallBody = new THREE.Mesh(
          track(new THREE.BoxGeometry(hallW, hallH, hallD)),
          concreteMat
        );
        hallBody.position.y = hallH * 0.5;
        hallG.add(hallBody);
        const hallRoof = new THREE.Mesh(
          track(new THREE.BoxGeometry(hallW + 1.2, 0.48, hallD + 1.8)),
          goldTrimMat
        );
        hallRoof.position.y = hallH + 0.24;
        hallG.add(hallRoof);
        const hallFrontGlass = new THREE.Mesh(
          track(new THREE.BoxGeometry(hallW - 2.2, 3.6, 0.22)),
          canopyGlassMat
        );
        hallFrontGlass.position.set(0, 2.2, -hallD * 0.5 + 0.08);
        hallG.add(hallFrontGlass);
        const signTex = createSignTexture(
          'CENTRAL CONCOURSE',
          'TICKET HALL · DEPARTURES',
          '#0f172a',
          '#ffffff',
          '#f59e0b',
          maxAnisotropy
        );
        this.disposables.push(signTex);
        const signMesh = new THREE.Mesh(
          track(new THREE.BoxGeometry(8.6, 1.35, 0.16)),
          track(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 }))
        );
        signMesh.position.set(-0.6, 4.45, -hallD * 0.5 - 0.12);
        signMesh.rotation.y = Math.PI;
        hallG.add(signMesh);

        if (entrances) {
          const stnArch = createArchMaterials(maxAnisotropy);
          this.disposables.push(...stnArch.disposables);
          const concDoor = buildAnimatedEntranceAssembly({
            id: 'central_station_concourse',
            style: 'sliding_glass',
            width: 4.4,
            height: 3.1,
            accentColor: '#f59e0b',
            worldX: 76.0,
            worldZ: 121.2,
            mats: stnArch,
            trackGeo: <T extends THREE.BufferGeometry>(g: T) => track(g),
            trackMat: <T extends THREE.Material>(m: T) => track(m),
            registry: entrances,
          });
          concDoor.rotation.y = Math.PI;
          concDoor.position.set(-1.5, 0.1, -hallD * 0.5 - 0.05);
          hallG.add(concDoor);
        }
        this.group.add(hallG);
      }

      // Platform illuminated overhead strip lamps
      const lamp = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.45, 0.1, platLen * 0.78)),
        platformLampMat
      );
      lamp.position.set(platCenterX, platY + canopyH - 0.18, 0);
      sg.add(lamp);

      // Ground-level Ticket Booth & Entrance Arch near entrancePos
      const booth = new THREE.Mesh(
        track(new THREE.BoxGeometry(3.2, 2.7, 5.2)),
        darkMetalMat
      );
      booth.position.set(platCenterX + s * (platW * 0.5 + 2.2), 1.35, -3.5);
      sg.add(booth);
      const boothBand = new THREE.Mesh(
        track(new THREE.BoxGeometry(3.35, 0.35, 5.35)),
        goldTrimMat
      );
      boothBand.position.set(platCenterX + s * (platW * 0.5 + 2.2), 2.55, -3.5);
      sg.add(boothBand);

      // Glowing platform waiting benches (detail layer)
      for (const bz of [-8, 0, 8]) {
        const bSeat = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 0.45, 2.4)), woodMat);
        bSeat.position.set(platCenterX + s * (platW * 0.26), platY + 0.24, bz);
        sg.add(bSeat);
      }

      // High-contrast bilingual Station Signboard facing outward AND facing track
      const signTex = track(
        createSignTexture(
          `${stn.code} · ${stn.shortName.toUpperCase()}`,
          stn.isCentral ? 'METRO-RAIL GRAND TERMINAL · FARE KSh 50' : 'METRO-RAIL STATION · BOARD WITH F',
          '#0d1824',
          '#f8f5ec',
          stn.accentColor,
          Math.min(4, maxAnisotropy)
        )
      );
      const signMat = track(
        new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42, metalness: 0.12 })
      );
      const signW = stn.isCentral ? 11.5 : 7.8;
      const signH = stn.isCentral ? 2.4 : 1.7;
      const signOut = new THREE.Mesh(track(new THREE.PlaneGeometry(signW, signH)), signMat);
      signOut.position.set(platCenterX + s * (platW * 0.5 + 0.42), platY + canopyH + 0.45, 0);
      signOut.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
      sg.add(signOut);

      const signIn = new THREE.Mesh(track(new THREE.PlaneGeometry(signW * 0.82, signH * 0.82)), signMat);
      signIn.position.set(platCenterX + s * (platW * 0.35), platY + canopyH - 0.9, 0);
      signIn.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      sg.add(signIn);

      // Ground-level entrance glow ring marker so players spot boarding points instantly
      const ringMat = track(
        new THREE.MeshBasicMaterial({
          color: stn.accentColor,
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const ring = new THREE.Mesh(track(new THREE.RingGeometry(1.4, 2.0, 20)), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(stn.entrancePos.x, 0.19, stn.entrancePos.z);
      this.group.add(ring);

      this.group.add(sg);
    }

    batchStaticGroup(this.detailGroup, { cellSize: 84, disposables: this.disposables });
    batchStaticGroup(this.group, {
      cellSize: 84,
      disposables: this.disposables,
      skipObject: (o) => o === this.detailGroup,
    });

    // =========================================================
    // 5. TWO ARTICULATED 3-CAR PASSENGER TRAINS (detailed int/ext)
    // =========================================================
    for (const spec of TRAIN_SPECS) {
      const active = this.buildTrain(spec, enableShadows);
      this.trains.push(active);
      for (const car of active.cars) {
        this.group.add(car.group);
      }
    }

    this.updateTrainTransforms(0);
  }

  private buildTrain(spec: TrainSpec, enableShadows: boolean): ActiveTrain {
    const track = <T extends { dispose: () => void }>(item: T): T => {
      this.disposables.push(item);
      return item;
    };

    const bodyMat = track(
      new THREE.MeshPhysicalMaterial({
        color: spec.primaryColor,
        roughness: 0.24,
        metalness: 0.48,
        clearcoat: 0.85,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.25,
      })
    );
    const upperMat = track(
      new THREE.MeshPhysicalMaterial({
        color: spec.secondaryColor,
        roughness: 0.22,
        metalness: 0.32,
        clearcoat: 0.82,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.2,
      })
    );
    const stripeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: spec.accentColor,
        roughness: 0.26,
        metalness: 0.55,
        clearcoat: 0.88,
        clearcoatRoughness: 0.09,
        envMapIntensity: 1.3,
      })
    );
    const roofMat = track(
      new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.48, metalness: 0.42 })
    );
    const floorMat = track(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.05 })
    );
    const seatMat = track(
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.82, metalness: 0.04 })
    );
    const railPoleMat = track(
      new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.22, metalness: 0.9 })
    );
    const glassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e3a52,
        roughness: 0.07,
        metalness: 0.42,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.35,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const bogieMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.6, metalness: 0.65 })
    );
    const wheelMat = track(
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.88 })
    );
    const headlightMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: new THREE.Color(0xfef08a),
        emissiveIntensity: 1.4,
      })
    );
    const taillightMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: new THREE.Color(0xef4444),
        emissiveIntensity: 1.1,
      })
    );
    const interiorStripMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfff8e1,
        emissive: new THREE.Color(0xffe9b0),
        emissiveIntensity: 0.6,
      })
    );
    const doorGlowMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: new THREE.Color(0x22c55e),
        emissiveIntensity: 0.0,
      })
    );

    this.nightEmissives.push({ mat: headlightMat, max: 3.4 });
    this.nightEmissives.push({ mat: interiorStripMat, max: 1.8 });

    const floorGeo = track(new THREE.BoxGeometry(2.74, 0.24, CAR_LENGTH));
    const lowerWallGeo = track(new THREE.BoxGeometry(0.12, 0.96, CAR_LENGTH));
    const upperBandGeo = track(new THREE.BoxGeometry(0.12, 0.42, CAR_LENGTH));
    const roofGeo = track(new THREE.BoxGeometry(2.78, 0.26, CAR_LENGTH));
    const pillarGeo = track(new THREE.BoxGeometry(0.13, 1.32, 0.28));
    const windowGlassGeo = track(new THREE.PlaneGeometry(CAR_LENGTH - 0.8, 1.24));
    const stripeGeo = track(new THREE.BoxGeometry(0.14, 0.24, CAR_LENGTH + 0.04));
    const seatGeo = track(new THREE.BoxGeometry(0.66, 0.44, 0.56));
    const seatBackGeo = track(new THREE.BoxGeometry(0.66, 0.62, 0.1));
    const wheelGeo = track(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 10));
    wheelGeo.rotateZ(Math.PI / 2);
    const bogieGeo = track(new THREE.BoxGeometry(2.0, 0.36, 2.2));
    const acPodGeo = track(new THREE.BoxGeometry(1.5, 0.32, 2.4));
    const doorGlowGeo = track(new THREE.BoxGeometry(0.16, 0.18, 1.5));

    const cars: TrainCarRig[] = [];
    for (let c = 0; c < spec.carCount; c++) {
      const isLead = c === 0;
      const isTail = c === spec.carCount - 1;
      const cg = new THREE.Group();

      // Chassis floor at y = 0.86 above rail head
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.position.y = 0.86;
      floor.castShadow = enableShadows;
      cg.add(floor);

      // Left & right side walls split around panoramic transparent windows (so interior is REAL!)
      for (const side of [-1, 1]) {
        const lw = new THREE.Mesh(lowerWallGeo, bodyMat);
        lw.position.set(side * 1.32, 1.44, 0);
        lw.castShadow = enableShadows;
        cg.add(lw);

        const st = new THREE.Mesh(stripeGeo, stripeMat);
        st.position.set(side * 1.33, 1.84, 0);
        cg.add(st);

        const ub = new THREE.Mesh(upperBandGeo, upperMat);
        ub.position.set(side * 1.32, 3.24, 0);
        cg.add(ub);

        const glass = new THREE.Mesh(windowGlassGeo, glassMat);
        glass.position.set(side * 1.33, 2.52, 0);
        glass.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        cg.add(glass);

        // Window mullion pillars
        for (let z = -4.6; z <= 4.61; z += 2.3) {
          const pil = new THREE.Mesh(pillarGeo, upperMat);
          pil.position.set(side * 1.32, 2.52, z);
          cg.add(pil);
        }
      }

      // Roof + AC unit + ceiling interior light strip
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.y = 3.52;
      roof.castShadow = enableShadows;
      cg.add(roof);

      const ac = new THREE.Mesh(acPodGeo, roofMat);
      ac.position.set(0, 3.78, 0);
      const acGrille = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.56, 0.14, 2.05)),
        bogieMat
      );
      acGrille.position.set(0, 3.8, 0);
      cg.add(ac, acGrille);

      const strip = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.45, 0.06, CAR_LENGTH - 1.2)),
        interiorStripMat
      );
      strip.position.y = 3.36;
      cg.add(strip);

      // Overhead stainless grab handrails inside passenger cabin
      for (const side of [-0.48, 0.48]) {
        const bar = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.025, 0.025, CAR_LENGTH - 1.8, 5)),
          railPoleMat
        );
        bar.rotation.x = Math.PI / 2;
        bar.position.set(side, 3.05, 0);
        cg.add(bar);
      }

      // Detailed passenger seating rows visible from inside & outside!
      for (let z = -3.4; z <= 3.4; z += 1.7) {
        for (const side of [-0.86, 0.86]) {
          const seat = new THREE.Mesh(seatGeo, seatMat);
          seat.position.set(side, 1.2, z);
          cg.add(seat);
          const back = new THREE.Mesh(seatBackGeo, seatMat);
          back.position.set(side, 1.62, z - 0.24);
          cg.add(back);
        }
      }

      // End bulkheads or aerodynamic sloped nose cab
      if (isLead || isTail) {
        const endSign = isLead ? 1 : -1;
        const nose = new THREE.Mesh(track(new THREE.BoxGeometry(2.64, 1.18, 1.35)), bodyMat);
        nose.position.set(0, 1.52, endSign * (CAR_LENGTH * 0.5 + 0.55));
        nose.rotation.x = endSign * 0.16;
        cg.add(nose);

        // Lower steel obstacle deflector skirt (cowcatcher) & coupler housing
        const skirt = new THREE.Mesh(track(new THREE.BoxGeometry(2.58, 0.52, 0.85)), bogieMat);
        skirt.position.set(0, 0.72, endSign * (CAR_LENGTH * 0.5 + 0.88));
        skirt.rotation.x = endSign * 0.28;
        const coupler = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.24, 0.55)), bogieMat);
        coupler.position.set(0, 0.96, endSign * (CAR_LENGTH * 0.5 + 1.3));
        cg.add(skirt, coupler);

        // Aerodynamic sloped upper forehead fairing + amber LED route destination display
        const brow = new THREE.Mesh(track(new THREE.BoxGeometry(2.62, 0.44, 0.82)), upperMat);
        brow.position.set(0, 3.3, endSign * (CAR_LENGTH * 0.5 + 0.28));
        brow.rotation.x = endSign * -0.24;
        const destLed = new THREE.Mesh(
          track(new THREE.BoxGeometry(1.48, 0.18, 0.08)),
          track(
            new THREE.MeshStandardMaterial({
              color: 0xfacc15,
              emissive: new THREE.Color(0xf59e0b),
              emissiveIntensity: 1.15,
              roughness: 0.2,
            })
          )
        );
        destLed.position.set(0, 3.22, endSign * (CAR_LENGTH * 0.5 + 0.68));
        cg.add(brow, destLed);

        const cabGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(2.38, 1.15)), glassMat);
        cabGlass.position.set(0, 2.58, endSign * (CAR_LENGTH * 0.5 + 0.42));
        cabGlass.rotation.y = isLead ? 0 : Math.PI;
        cabGlass.rotation.x = -0.22;
        const wiper = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.72, 0.05)), bogieMat);
        wiper.position.set(0.18, 2.38, endSign * (CAR_LENGTH * 0.5 + 0.54));
        wiper.rotation.set(endSign * -0.22, 0, -0.32);
        cg.add(cabGlass, wiper);

        // Glowing cab dashboard inside lead car
        const dash = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.4, 0.6)), bogieMat);
        dash.position.set(0, 1.85, endSign * (CAR_LENGTH * 0.5 - 0.2));
        cg.add(dash);

        // Twin projector headlights / taillights + chrome bezels + amber ditch lights (lead)
        const lampMat = isLead ? headlightMat : taillightMat;
        const ditchMat = isLead
          ? track(
              new THREE.MeshStandardMaterial({
                color: 0xfde68a,
                emissive: new THREE.Color(0xf59e0b),
                emissiveIntensity: 1.2,
              })
            )
          : taillightMat;
        for (const lx of [-0.82, 0.82]) {
          const bezel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10)), railPoleMat);
          bezel.rotation.x = Math.PI / 2;
          bezel.position.set(lx, 1.35, endSign * (CAR_LENGTH * 0.5 + 1.15));
          const lm = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 6, 5)), lampMat);
          lm.position.set(lx, 1.35, endSign * (CAR_LENGTH * 0.5 + 1.18));
          const ditch = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.12, 0.08)), ditchMat);
          ditch.position.set(lx * 0.54, 1.06, endSign * (CAR_LENGTH * 0.5 + 1.16));
          cg.add(bezel, lm, ditch);
        }
      } else {
        // Middle car articulated twin-arm diamond pantograph + carbon collector bow + insulators
        const insGeo = track(new THREE.CylinderGeometry(0.08, 0.1, 0.18, 6));
        for (const ix of [-0.45, 0.45]) {
          const ins = new THREE.Mesh(insGeo, upperMat);
          ins.position.set(ix, 3.74, 1.8);
          cg.add(ins);
        }
        const armGeo = track(new THREE.CylinderGeometry(0.032, 0.032, 0.95, 5));
        const loArm = new THREE.Mesh(armGeo, stripeMat);
        loArm.position.set(0, 4.02, 1.56);
        loArm.rotation.x = 0.62;
        const hiArm = new THREE.Mesh(armGeo, railPoleMat);
        hiArm.position.set(0, 4.46, 1.62);
        hiArm.rotation.x = -0.58;
        const bow = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 0.07, 0.22)), bogieMat);
        bow.position.set(0, 4.74, 1.82);
        cg.add(loArm, hiArm, bow);
      }

      // Door status indicator bars above side doors (glows emerald when doors open at station)
      const leftDoorGlow = new THREE.Mesh(doorGlowGeo, doorGlowMat);
      leftDoorGlow.position.set(-1.35, 3.24, 0);
      const rightDoorGlow = new THREE.Mesh(doorGlowGeo, doorGlowMat);
      rightDoorGlow.position.set(1.35, 3.24, 0);
      cg.add(leftDoorGlow, rightDoorGlow);

      // Dual bogies with coil-spring sideframe accents & 8 spinning steel wheels
      const wheels: THREE.Mesh[] = [];
      const springGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 7));
      for (const bz of [-3.2, 3.2]) {
        const bog = new THREE.Mesh(bogieGeo, bogieMat);
        bog.position.set(0, 0.52, bz);
        cg.add(bog);
        for (const sx of [-0.98, 0.98]) {
          const spr = new THREE.Mesh(springGeo, railPoleMat);
          spr.position.set(sx, 0.56, bz);
          cg.add(spr);
        }
        for (const wz of [-0.72, 0.72]) {
          for (const wx of [-0.72, 0.72]) {
            const w = new THREE.Mesh(wheelGeo, wheelMat);
            w.position.set(wx, 0.42, bz + wz);
            w.userData.noBatch = true;
            cg.add(w);
            wheels.push(w);
          }
        }
      }

      batchStaticGroup(cg, { cellSize: 500, disposables: this.disposables });
      cars.push({ group: cg, wheels, leftDoorGlow, rightDoorGlow, isLead, isTail });
    }

    // Find closest station index for initial progress
    let startStnIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i < RAIL_STATIONS.length; i++) {
      const d = Math.abs(RAIL_STATIONS[i].loopProgress - spec.initialProgress);
      if (d < bestD) {
        bestD = d;
        startStnIdx = i;
      }
    }

    return {
      spec,
      cars,
      progress: RAIL_STATIONS[startStnIdx].loopProgress,
      speedMs: 0,
      state: 'dwell',
      dwellTimer: STATION_DWELL_SEC * 0.75,
      currentStationIdx: startStnIdx,
      nextStationIdx: (startStnIdx + 1) % RAIL_STATIONS.length,
      holdAtStation: false,
      headlightMat,
      taillightMat,
      interiorStripMat,
      doorGlowMat,
      leadPos: new THREE.Vector3(),
      leadYaw: 0,
      leadPitch: 0,
      justArrivedStationId: null,
    };
  }

  private updateTrainTransforms(dt: number): void {
    for (const tr of this.trains) {
      const wheelSpin = tr.speedMs * dt * 2.6;
      for (let c = 0; c < tr.cars.length; c++) {
        // Center the 3-car consist around tr.progress (car 0 lead, car 1 center, car 2 tail)
        const offsetM = (1 - c) * CAR_STEP_M;
        const u = tr.progress + offsetM / RAIL_TOTAL_LENGTH;
        sampleRailAtProgress(u, _sample);
        const car = tr.cars[c];
        car.group.position.set(_sample.x, _sample.y, _sample.z);
        car.group.rotation.order = 'YXZ';
        car.group.rotation.set(-_sample.slopePitch, _sample.yaw, 0);

        if (c === 0) {
          tr.leadPos.set(_sample.x, _sample.y, _sample.z);
          tr.leadYaw = _sample.yaw;
          tr.leadPitch = _sample.slopePitch;
        }
        if (Math.abs(wheelSpin) > 1e-4) {
          for (let w = 0; w < car.wheels.length; w++) {
            car.wheels[w].rotation.x += wheelSpin;
          }
        }
      }
      tr.doorGlowMat.emissiveIntensity = tr.state === 'dwell' ? 1.8 : 0.0;
    }
  }

  applyQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    this.detailGroup.visible = quality !== 'low';
  }

  isPlayerAboard(): boolean {
    return this.activeTrainId !== null;
  }

  getActiveTrain(): ActiveTrain | null {
    if (!this.activeTrainId) return null;
    return this.trains.find((t) => t.spec.id === this.activeTrainId) ?? null;
  }

  rotateLook(dx: number, dy: number, sensitivity: number, invertY: boolean): void {
    this.lookOffsetYaw -= dx * 0.004 * sensitivity;
    const sign = invertY ? -1 : 1;
    this.lookOffsetPitch = THREE.MathUtils.clamp(
      this.lookOffsetPitch + dy * 0.003 * sensitivity * sign,
      -0.35,
      0.55
    );
  }

  cycleCameraMode(): TransportCameraMode {
    const idx = TRAIN_CAMERA_MODES.indexOf(this.cameraMode);
    this.cameraMode = TRAIN_CAMERA_MODES[(idx + 1) % TRAIN_CAMERA_MODES.length];
    this.lookOffsetYaw = 0;
    this.lookOffsetPitch = this.cameraMode === 'external' ? 0.22 : 0.04;
    return this.cameraMode;
  }

  toggleHoldOrDepart(): boolean {
    const tr = this.getActiveTrain();
    if (!tr) return false;
    if (tr.state === 'dwell') {
      if (tr.holdAtStation) {
        tr.holdAtStation = false;
        tr.dwellTimer = Math.min(tr.dwellTimer, 0.4);
      } else {
        // Depart immediately!
        tr.dwellTimer = 0.05;
      }
      return tr.holdAtStation;
    }
    tr.holdAtStation = !tr.holdAtStation;
    return tr.holdAtStation;
  }

  setTargetDestination(stationId: string | null): void {
    this.targetDestinationId = stationId;
    const tr = this.getActiveTrain();
    if (tr && stationId && tr.state === 'dwell') {
      const cur = RAIL_STATIONS[tr.currentStationIdx];
      if (cur && cur.id !== stationId) {
        tr.holdAtStation = false;
        tr.dwellTimer = 0.15; // Promptly depart toward requested station
      }
    }
  }

  /** Express skip ahead to the selected station along the live loop */
  skipToNextOrTargetStation(): RailStationDef | null {
    const tr = this.getActiveTrain();
    if (!tr) return null;
    let targetIdx = tr.nextStationIdx;
    if (this.targetDestinationId) {
      const found = RAIL_STATIONS.findIndex((s) => s.id === this.targetDestinationId);
      if (found >= 0) targetIdx = found;
    }
    const stn = RAIL_STATIONS[targetIdx];
    tr.progress = stn.loopProgress;
    tr.speedMs = 0;
    tr.state = 'dwell';
    tr.dwellTimer = STATION_DWELL_SEC;
    tr.currentStationIdx = targetIdx;
    tr.nextStationIdx = (targetIdx + 1) % RAIL_STATIONS.length;
    this.targetDestinationId = null;
    this.updateTrainTransforms(0);
    this.onStationArrival?.(stn, true);
    return stn;
  }

  /**
   * Finds nearest Metro-Rail station entrance for contextual boarding (`F` / touch Board Train).
   */
  findNearestStationPrompt(playerPos: THREE.Vector3, maxRange = 11.5): NearbyInteraction | null {
    if (this.activeTrainId) return null;
    let best: RailStationDef | null = null;
    let bestDist = maxRange;
    for (const stn of RAIL_STATIONS) {
      const d = Math.hypot(playerPos.x - stn.entrancePos.x, playerPos.z - stn.entrancePos.z);
      if (d < bestDist) {
        bestDist = d;
        best = stn;
      }
    }
    if (!best) return null;

    // Check if a train is stopped at this station right now, or compute shortest ETA
    let stoppedTrain: ActiveTrain | null = null;
    let bestEtaSec = Infinity;
    for (const tr of this.trains) {
      if (tr.state === 'dwell' && RAIL_STATIONS[tr.currentStationIdx]?.id === best.id) {
        stoppedTrain = tr;
        bestEtaSec = 0;
        break;
      }
      const distM = wrapForwardDist(tr.progress, best.loopProgress);
      const eta = Math.max(2, Math.round(distM / tr.spec.cruiseSpeedMs));
      if (eta < bestEtaSec) bestEtaSec = eta;
    }

    return {
      kind: 'train_station',
      id: best.id,
      label: stoppedTrain ? `Board ${stoppedTrain.spec.name}` : `Board Train · ${best.shortName}`,
      sublabel: stoppedTrain
        ? `Doors Open · ${best.code} ${best.shortName}`
        : `Next Express ~${bestEtaSec}s · Express Board`,
      distance: bestDist,
    };
  }

  /**
   * Boards a train from the given station ID (if a train is at the station, boards it directly;
   * otherwise brings the closest approaching train cleanly into the platform so players never wait long).
   */
  boardAtStation(stationId: string): { train: ActiveTrain; station: RailStationDef } | null {
    const stnIdx = RAIL_STATIONS.findIndex((s) => s.id === stationId);
    if (stnIdx < 0) return null;
    const stn = RAIL_STATIONS[stnIdx];

    // Prefer a train already dwelling at this station
    let chosen = this.trains.find((t) => t.state === 'dwell' && t.currentStationIdx === stnIdx) ?? null;
    if (!chosen) {
      // Pick closest train along loop and pull it neatly to the platform
      let bestDist = Infinity;
      for (const tr of this.trains) {
        const d = wrapForwardDist(tr.progress, stn.loopProgress);
        if (d < bestDist) {
          bestDist = d;
          chosen = tr;
        }
      }
      if (!chosen) return null;
      chosen.progress = stn.loopProgress;
      chosen.speedMs = 0;
      chosen.state = 'dwell';
      chosen.currentStationIdx = stnIdx;
      chosen.nextStationIdx = (stnIdx + 1) % RAIL_STATIONS.length;
      chosen.dwellTimer = 6.5;
      this.updateTrainTransforms(0);
    }

    this.activeTrainId = chosen.spec.id;
    this.cameraMode = 'cabin_right';
    this.lookOffsetYaw = 0;
    this.lookOffsetPitch = 0.04;
    this.targetDestinationId = null;
    return { train: chosen, station: stn };
  }

  /**
   * Safely exits the train onto the current (or nearest if moving) station entrance platform.
   */
  exitTrain(): { x: number; z: number; yaw: number; station: RailStationDef } | null {
    const tr = this.getActiveTrain();
    if (!tr) return null;

    let exitStn = RAIL_STATIONS[tr.currentStationIdx];
    if (tr.state === 'running') {
      // Find nearest station along the city so the player always disembarks cleanly on solid ground
      let bestD = Infinity;
      for (const s of RAIL_STATIONS) {
        const d = Math.hypot(tr.leadPos.x - s.x, tr.leadPos.z - s.z);
        if (d < bestD) {
          bestD = d;
          exitStn = s;
        }
      }
    }

    tr.holdAtStation = false;
    this.activeTrainId = null;
    this.targetDestinationId = null;
    return {
      x: exitStn.entrancePos.x,
      z: exitStn.entrancePos.z,
      yaw: exitStn.trackYaw + (exitStn.platformSide > 0 ? Math.PI * 0.5 : -Math.PI * 0.5),
      station: exitStn,
    };
  }

  /**
   * Updates all trains along the closed loop, crossing gates, night emissives,
   * and returns active station door events for ambient NPC boarding/leaving animations.
   */
  update(
    dt: number,
    nightFactor: number,
    focusPos: THREE.Vector3,
    viewDistScale = 1.0
  ): readonly TrainStationDoorEvent[] {
    const safeDt = Math.min(dt, 0.1);
    this.elapsedSec += safeDt;
    this.doorEventsBuf.length = 0;

    // Night emissive modulation
    for (let i = 0; i < this.nightEmissives.length; i++) {
      const ne = this.nightEmissives[i];
      ne.mat.emissiveIntensity = 0.25 + nightFactor * (ne.max - 0.25);
    }

    // Update each train's believable timetable state machine
    for (const tr of this.trains) {
      tr.justArrivedStationId = null;
      const isPlayerAboard = this.activeTrainId === tr.spec.id;

      if (tr.state === 'dwell') {
        tr.speedMs = 0;
        if (!tr.holdAtStation) {
          tr.dwellTimer -= safeDt;
        }
        const curStn = RAIL_STATIONS[tr.currentStationIdx];
        if (tr.dwellTimer <= 0) {
          tr.state = 'running';
          const nextStn = RAIL_STATIONS[tr.nextStationIdx];
          this.onStationDeparture?.(curStn, nextStn, isPlayerAboard);
        } else {
          this.doorEventsBuf.push({
            stationId: curStn.id,
            entranceX: curStn.entrancePos.x,
            entranceZ: curStn.entrancePos.z,
            platformX: curStn.x,
            platformZ: curStn.z,
            isBoarding: true,
            justArrived: false,
          });
        }
      } else {
        const nextStn = RAIL_STATIONS[tr.nextStationIdx];
        const distToStop = wrapForwardDist(tr.progress, nextStn.loopProgress);

        // Smooth approach braking inside 38m of station center
        let targetSpeed = tr.spec.cruiseSpeedMs;
        if (distToStop < 38) {
          targetSpeed = Math.max(1.8, tr.spec.cruiseSpeedMs * Math.sqrt(distToStop / 38));
        }

        // Maintain safe headway from other train (prevent bunching)
        for (const other of this.trains) {
          if (other === tr) continue;
          const gap = wrapForwardDist(tr.progress, other.progress);
          if (gap < 85) {
            targetSpeed = Math.min(targetSpeed, Math.max(0, (gap - 46) * 0.45));
          }
        }

        const accelRate = targetSpeed > tr.speedMs ? 4.8 : 6.4;
        tr.speedMs += Math.sign(targetSpeed - tr.speedMs) * Math.min(Math.abs(targetSpeed - tr.speedMs), accelRate * safeDt);
        const stepM = tr.speedMs * safeDt;

        if (stepM >= distToStop || distToStop < 0.45) {
          tr.progress = nextStn.loopProgress;
          tr.speedMs = 0;
          tr.state = 'dwell';
          tr.dwellTimer = STATION_DWELL_SEC;
          tr.currentStationIdx = tr.nextStationIdx;
          tr.nextStationIdx = (tr.nextStationIdx + 1) % RAIL_STATIONS.length;
          tr.justArrivedStationId = nextStn.id;

          if (isPlayerAboard && this.targetDestinationId === nextStn.id) {
            this.targetDestinationId = null;
          }
          this.onStationArrival?.(nextStn, isPlayerAboard);

          this.doorEventsBuf.push({
            stationId: nextStn.id,
            entranceX: nextStn.entrancePos.x,
            entranceZ: nextStn.entrancePos.z,
            platformX: nextStn.x,
            platformZ: nextStn.z,
            isBoarding: true,
            justArrived: true,
          });
        } else {
          tr.progress = (tr.progress + stepM / RAIL_TOTAL_LENGTH) % 1;
        }
      }

      // Distance culling with hysteresis for distant non-active trains
      if (!isPlayerAboard) {
        const scale = Math.max(0.65, Math.min(1.2, viewDistScale));
        const showR = (this.quality === 'low' ? 195 : this.quality === 'medium' ? 235 : 290) * scale;
        const hideR = showR + 25;
        const dSq =
          (tr.leadPos.x - focusPos.x) * (tr.leadPos.x - focusPos.x) +
          (tr.leadPos.z - focusPos.z) * (tr.leadPos.z - focusPos.z);
        const wasVis = tr.cars[0]?.group.visible ?? true;
        const vis = wasVis ? dSq <= hideR * hideR : dSq <= showR * showR;
        for (const car of tr.cars) car.group.visible = vis;
      } else {
        for (const car of tr.cars) car.group.visible = true;
      }
    }

    this.updateTrainTransforms(safeDt);

    // Update animated grade-level railway crossing barriers & flashing red warning lights
    const flash = Math.sin(this.elapsedSec * 9.5) > 0;
    for (const xr of this.crossings) {
      let trainNear = false;
      for (const tr of this.trains) {
        const d = Math.hypot(tr.leadPos.x - xr.x, tr.leadPos.z - xr.z);
        if (d < 46) {
          trainNear = true;
          break;
        }
      }
      const targetClose = trainNear ? 1 : 0;
      xr.closeAmount += (targetClose - xr.closeAmount) * (1 - Math.exp(-4.5 * safeDt));
      const angle = THREE.MathUtils.lerp(1.38, 0.04, xr.closeAmount);
      xr.armLeft.rotation.z = angle;
      xr.armRight.rotation.z = angle;
      xr.lampMatA.emissiveIntensity = trainNear ? (flash ? 3.2 : 0.15) : 0.08;
      xr.lampMatB.emissiveIntensity = trainNear ? (flash ? 0.15 : 3.2) : 0.08;
    }

    return this.doorEventsBuf;
  }

  /**
   * Computes smooth camera position & look target while the player is riding inside or watching the train.
   */
  applyRideCamera(camera: THREE.PerspectiveCamera, dt: number): boolean {
    const tr = this.getActiveTrain();
    if (!tr) return false;
    const midCar = tr.cars[1] ?? tr.cars[0];
    const leadCar = tr.cars[0];

    const yaw = midCar.group.rotation.y;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);

    if (this.cameraMode === 'cabin_right' || this.cameraMode === 'cabin_left') {
      const side = this.cameraMode === 'cabin_right' ? 1 : -1;
      // Seated inside center passenger carriage looking out through panoramic transparent window!
      _camPos.set(
        midCar.group.position.x + rx * side * 0.52,
        midCar.group.position.y + 2.18,
        midCar.group.position.z + rz * side * 0.52
      );
      const baseViewYaw = yaw - side * Math.PI * 0.42 + this.lookOffsetYaw;
      _camLook.set(
        _camPos.x + Math.sin(baseViewYaw) * 24,
        _camPos.y - Math.sin(this.lookOffsetPitch) * 14,
        _camPos.z + Math.cos(baseViewYaw) * 24
      );
      camera.position.copy(_camPos);
      camera.lookAt(_camLook);
      if (Math.abs(camera.fov - 64) > 0.1) {
        camera.fov = THREE.MathUtils.damp(camera.fov, 64, 6, dt);
        camera.updateProjectionMatrix();
      }
      return true;
    }

    if (this.cameraMode === 'cockpit') {
      const ly = leadCar.group.rotation.y;
      const lfx = Math.sin(ly);
      const lfz = Math.cos(ly);
      _camPos.set(
        leadCar.group.position.x + lfx * 4.5,
        leadCar.group.position.y + 2.42,
        leadCar.group.position.z + lfz * 4.5
      );
      const vy = ly + this.lookOffsetYaw;
      _camLook.set(
        _camPos.x + Math.sin(vy) * 40,
        _camPos.y - 0.8 - Math.sin(this.lookOffsetPitch) * 18,
        _camPos.z + Math.cos(vy) * 40
      );
      camera.position.copy(_camPos);
      camera.lookAt(_camLook);
      if (Math.abs(camera.fov - 62) > 0.1) {
        camera.fov = THREE.MathUtils.damp(camera.fov, 62, 6, dt);
        camera.updateProjectionMatrix();
      }
      return true;
    }

    if (this.cameraMode === 'orbit') {
      const ang = yaw + Math.PI * 0.72 + this.elapsedSec * 0.18 + this.lookOffsetYaw;
      _camPos.set(
        midCar.group.position.x + Math.sin(ang) * 24,
        midCar.group.position.y + 10.5,
        midCar.group.position.z + Math.cos(ang) * 24
      );
      _camLook.set(midCar.group.position.x, midCar.group.position.y + 2.0, midCar.group.position.z);
      camera.position.lerp(_camPos, 1 - Math.exp(-6 * dt));
      camera.lookAt(_camLook);
      return true;
    }

    // External chase behind 3-car train
    const chaseYaw = yaw + Math.PI + this.lookOffsetYaw;
    _camPos.set(
      midCar.group.position.x + Math.sin(chaseYaw) * 22 - fx * 3,
      midCar.group.position.y + 7.8 + this.lookOffsetPitch * 12,
      midCar.group.position.z + Math.cos(chaseYaw) * 22 - fz * 3
    );
    _camLook.set(
      leadCar.group.position.x,
      leadCar.group.position.y + 2.0,
      leadCar.group.position.z
    );
    camera.position.lerp(_camPos, 1 - Math.exp(-7 * dt));
    camera.lookAt(_camLook);
    return true;
  }

  getHudState(): TransportHudState | null {
    const tr = this.getActiveTrain();
    if (!tr) return null;
    const cur = RAIL_STATIONS[tr.currentStationIdx];
    const next = RAIL_STATIONS[tr.nextStationIdx];
    const hdg = ((Math.round((tr.leadYaw * 180) / Math.PI) % 360) + 360) % 360;
    return {
      mode: 'train',
      vehicleName: tr.spec.name,
      cameraMode: this.cameraMode,
      cameraLabel: getCameraLabel(this.cameraMode),
      speedKmh: Math.round(tr.speedMs * 3.6),
      altitudeM: Math.round(tr.leadPos.y),
      headingDeg: hdg,
      trainId: tr.spec.id,
      currentStationName: cur?.shortName ?? 'Central Stn',
      nextStationName: next?.shortName ?? 'Airport Stn',
      nextStationId: next?.id,
      isStoppedAtStation: tr.state === 'dwell',
      dwellRemainingSec: tr.state === 'dwell' ? Math.max(0, Math.ceil(tr.dwellTimer)) : 0,
      expressHeld: tr.holdAtStation,
      targetDestinationId: this.targetDestinationId,
    };
  }

  appendMiniMapEntities(out: MiniMapEntity[]): void {
    for (const s of RAIL_STATIONS) {
      out.push({
        id: s.id,
        x: s.x,
        z: s.z,
        kind: 'station',
        color: s.accentColor,
        label: s.code,
      });
    }
    for (const tr of this.trains) {
      out.push({
        id: tr.spec.id,
        x: tr.leadPos.x,
        z: tr.leadPos.z,
        yaw: tr.leadYaw,
        kind: 'train',
        color: tr.spec.accentColor,
        label: tr.spec.name,
      });
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
