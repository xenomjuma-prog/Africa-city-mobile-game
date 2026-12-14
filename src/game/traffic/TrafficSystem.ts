import * as THREE from 'three';
import type { GraphicsQuality, MiniMapEntity, Vec2, VehicleType } from '../types';
import { buildVehicleModel, type BuiltVehicleMesh } from '../vehicles/VehicleBuilder';
import { LANE_OFFSET, ROAD_WIDTH, SIDEWALK_HEIGHT, expresswaySurfaceAt } from '../world/CityData';

type SignalPhase = 'ns_green' | 'ns_amber' | 'ew_green' | 'ew_amber';

interface TrafficCar {
  id: string;
  mesh: BuiltVehicleMesh;
  waypoints: Vec2[];
  wpIndex: number;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  cruiseSpeed: number;
  bodyPitch: number;
  bodyRoll: number;
  activeInQuality: boolean;
}

export class TrafficSystem {
  public readonly group = new THREE.Group();
  private readonly cars: TrafficCar[] = [];
  private signalTimer = 0;
  private frameIdx = 0;
  public phase: SignalPhase = 'ns_green';

  private readonly nsRedMat: THREE.MeshStandardMaterial;
  private readonly nsAmberMat: THREE.MeshStandardMaterial;
  private readonly nsGreenMat: THREE.MeshStandardMaterial;
  private readonly ewRedMat: THREE.MeshStandardMaterial;
  private readonly ewAmberMat: THREE.MeshStandardMaterial;
  private readonly ewGreenMat: THREE.MeshStandardMaterial;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private readonly signalIntersections: Vec2[] = [
    // Central CBD & Kilimani (9)
    { x: 0, z: 0 },
    { x: 0, z: -64 },
    { x: 0, z: 64 },
    { x: -64, z: 0 },
    { x: 64, z: 0 },
    { x: -64, z: -64 },
    { x: 64, z: -64 },
    { x: -64, z: 64 },
    { x: 64, z: 64 },
    // Outer Nairobi District Junctions (9)
    { x: -360, z: -88 },
    { x: -360, z: 88 },
    { x: -422, z: 0 },
    { x: -360, z: 236 },
    { x: -360, z: 356 },
    { x: 310, z: 0 },
    { x: 382, z: -106 },
    { x: 0, z: -306 },
    { x: 140, z: -398 },
  ];

  constructor(contactShadowTex: THREE.Texture) {
    const track = <T extends { dispose: () => void }>(item: T): T => {
      this.disposables.push(item);
      return item;
    };

    const makeBulb = (hex: number) =>
      track(
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: new THREE.Color(hex),
          emissiveIntensity: 0.08,
          roughness: 0.25,
        })
      );

    this.nsRedMat = makeBulb(0xef4444);
    this.nsAmberMat = makeBulb(0xf59e0b);
    this.nsGreenMat = makeBulb(0x22c55e);
    this.ewRedMat = makeBulb(0xef4444);
    this.ewAmberMat = makeBulb(0xf59e0b);
    this.ewGreenMat = makeBulb(0x22c55e);

    const poleMat = track(new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.38, metalness: 0.76 }));
    const visorMat = track(new THREE.MeshStandardMaterial({ color: 0x11151a, roughness: 0.7, metalness: 0.3 }));
    const poleGeo = track(new THREE.CylinderGeometry(0.11, 0.145, 5.9, 8));
    const armGeo = track(new THREE.CylinderGeometry(0.065, 0.085, 3.1, 7));
    armGeo.rotateZ(Math.PI / 2);
    const headGeo = track(new THREE.BoxGeometry(0.44, 1.24, 0.44));
    const visorGeo = track(new THREE.BoxGeometry(0.56, 0.09, 0.56));
    const lensGeo = track(new THREE.SphereGeometry(0.135, 8, 6));

    // Place 4-way cantilevered traffic light poles at all 9 central intersections (10 instanced draw calls)
    const cornerOff = ROAD_WIDTH * 0.5 + 1.15;
    const totalPoles = this.signalIntersections.length * 4;
    const halfPoles = totalPoles / 2;

    const postInst = new THREE.InstancedMesh(poleGeo, poleMat, totalPoles);
    const armInst = new THREE.InstancedMesh(armGeo, poleMat, totalPoles);
    const headInst = new THREE.InstancedMesh(headGeo, visorMat, totalPoles);
    const visorInst = new THREE.InstancedMesh(visorGeo, visorMat, totalPoles * 3);
    const nsRedInst = new THREE.InstancedMesh(lensGeo, this.nsRedMat, halfPoles);
    const nsAmberInst = new THREE.InstancedMesh(lensGeo, this.nsAmberMat, halfPoles);
    const nsGreenInst = new THREE.InstancedMesh(lensGeo, this.nsGreenMat, halfPoles);
    const ewRedInst = new THREE.InstancedMesh(lensGeo, this.ewRedMat, halfPoles);
    const ewAmberInst = new THREE.InstancedMesh(lensGeo, this.ewAmberMat, halfPoles);
    const ewGreenInst = new THREE.InstancedMesh(lensGeo, this.ewGreenMat, halfPoles);

    const dummy = new THREE.Object3D();
    let poleIdx = 0;
    let visorIdx = 0;
    let nsIdx = 0;
    let ewIdx = 0;

    for (const inter of this.signalIntersections) {
      const corners: Array<[number, number, boolean]> = [
        [-cornerOff, -cornerOff, true],
        [cornerOff, cornerOff, true],
        [cornerOff, -cornerOff, false],
        [-cornerOff, cornerOff, false],
      ];
      for (const [ox, oz, isNS] of corners) {
        const px = inter.x + ox;
        const pz = inter.z + oz;
        // Cantilever arm extends slightly toward the intersection lane
        const armDirX = ox > 0 ? -1 : 1;
        const armDirZ = oz > 0 ? -1 : 1;
        const hx = isNS ? px + armDirX * 2.4 : px;
        const hz = isNS ? pz : pz + armDirZ * 2.4;

        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.position.set(px, SIDEWALK_HEIGHT + 2.95, pz);
        dummy.updateMatrix();
        postInst.setMatrixAt(poleIdx, dummy.matrix);

        dummy.position.set((px + hx) * 0.5, SIDEWALK_HEIGHT + 5.75, (pz + hz) * 0.5);
        dummy.rotation.set(0, isNS ? 0 : Math.PI / 2, 0);
        dummy.updateMatrix();
        armInst.setMatrixAt(poleIdx, dummy.matrix);

        dummy.rotation.set(0, 0, 0);
        dummy.position.set(hx, SIDEWALK_HEIGHT + 5.45, hz);
        dummy.updateMatrix();
        headInst.setMatrixAt(poleIdx, dummy.matrix);
        poleIdx++;

        // Anti-glare signal hoods over red/amber/green lenses
        for (const vy of [5.91, 5.58, 5.25]) {
          dummy.position.set(hx, SIDEWALK_HEIGHT + vy, hz);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          visorInst.setMatrixAt(visorIdx++, dummy.matrix);
        }

        dummy.scale.set(1.22, 0.92, 1.22);
        const rInst = isNS ? nsRedInst : ewRedInst;
        const aInst = isNS ? nsAmberInst : ewAmberInst;
        const gInst = isNS ? nsGreenInst : ewGreenInst;
        const li = isNS ? nsIdx++ : ewIdx++;

        dummy.position.set(hx, SIDEWALK_HEIGHT + 5.78, hz);
        dummy.updateMatrix();
        rInst.setMatrixAt(li, dummy.matrix);

        dummy.position.set(hx, SIDEWALK_HEIGHT + 5.45, hz);
        dummy.updateMatrix();
        aInst.setMatrixAt(li, dummy.matrix);

        dummy.position.set(hx, SIDEWALK_HEIGHT + 5.12, hz);
        dummy.updateMatrix();
        gInst.setMatrixAt(li, dummy.matrix);
      }
    }

    for (const inst of [
      postInst,
      armInst,
      headInst,
      visorInst,
      nsRedInst,
      nsAmberInst,
      nsGreenInst,
      ewRedInst,
      ewAmberInst,
      ewGreenInst,
    ]) {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.group.add(inst);
    }

    // Spawn lane-following AI traffic loops around the central avenues
    const L = LANE_OFFSET;
    const routes: Array<{ pts: Vec2[]; type: VehicleType; color: string; speed: number; startWp: number }> = [
      // Outer square clockwise loop on ±64 avenues
      {
        pts: [
          { x: -64 - L, z: -64 - L },
          { x: 64 + L, z: -64 - L },
          { x: 64 + L, z: 64 + L },
          { x: -64 - L, z: 64 + L },
        ],
        type: 'sedan',
        color: '#334155',
        speed: 9.2,
        startWp: 0,
      },
      {
        pts: [
          { x: -64 - L, z: -64 - L },
          { x: 64 + L, z: -64 - L },
          { x: 64 + L, z: 64 + L },
          { x: -64 - L, z: 64 + L },
        ],
        type: 'minibus',
        color: '#f4f1ea',
        speed: 8.4,
        startWp: 2,
      },
      // Inner NW/SW figure loop along X=0 & X=-64
      {
        pts: [
          { x: -L, z: 64 - L },
          { x: -L, z: -64 + L },
          { x: -64 + L, z: -64 + L },
          { x: -64 + L, z: 64 - L },
        ],
        type: 'taxi',
        color: '#eab308',
        speed: 8.8,
        startWp: 1,
      },
      // Inner NE/SE loop along X=0 & X=+64
      {
        pts: [
          { x: L, z: -64 + L },
          { x: L, z: 64 - L },
          { x: 64 - L, z: 64 - L },
          { x: 64 - L, z: -64 + L },
        ],
        type: 'suv',
        color: '#0f4c5c',
        speed: 8.5,
        startWp: 0,
      },
      // East-West Z=0 & Z=64 loop
      {
        pts: [
          { x: -64 + L, z: L },
          { x: 64 - L, z: L },
          { x: 64 - L, z: 64 - L },
          { x: -64 + L, z: 64 - L },
        ],
        type: 'sedan',
        color: '#991b1b',
        speed: 9.0,
        startWp: 0,
      },
      // East-West Z=0 & Z=-64 loop
      {
        pts: [
          { x: 64 - L, z: -L },
          { x: -64 + L, z: -L },
          { x: -64 + L, z: -64 + L },
          { x: 64 - L, z: -64 + L },
        ],
        type: 'sedan',
        color: '#e2e8f0',
        speed: 8.6,
        startWp: 2,
      },
      // Milestone 8: Westgate <-> Enterprise cross-city arterial shuttle
      {
        pts: [
          { x: -252, z: L },
          { x: 244, z: L },
          { x: 244, z: -L },
          { x: -252, z: -L },
        ],
        type: 'minibus',
        color: '#f4f1ea',
        speed: 11.2,
        startWp: 0,
      },
      // Milestone 8: Westgate <-> Enterprise executive sedan (reverse start)
      {
        pts: [
          { x: 242, z: -L },
          { x: -248, z: -L },
          { x: -248, z: L },
          { x: 242, z: L },
        ],
        type: 'sedan',
        color: '#1e293b',
        speed: 11.8,
        startWp: 0,
      },
      // Milestone 8: Karen-Ridge <-> Pwani North-South highway cruiser
      {
        pts: [
          { x: -L, z: 186 },
          { x: -L, z: -224 },
          { x: L, z: -224 },
          { x: L, z: 186 },
        ],
        type: 'suv',
        color: '#15803d',
        speed: 11.0,
        startWp: 1,
      },
      // Milestone 8: Pwani Coastal Drive taxi
      {
        pts: [
          { x: -82, z: 188 + L * 0.7 },
          { x: 82, z: 188 + L * 0.7 },
          { x: 82, z: 188 - L * 0.7 },
          { x: -82, z: 188 - L * 0.7 },
        ],
        type: 'taxi',
        color: '#eab308',
        speed: 8.8,
        startWp: 0,
      },
      // Nairobi Expansion: Westlands Acacia Roundabout & Avenue Matatu
      {
        pts: [
          { x: -422 + L, z: -88 + L },
          { x: -360 - L, z: -88 + L },
          { x: -360 - L, z: -23 },
          { x: -343, z: -16 },
          { x: -343, z: 16 },
          { x: -360 + L, z: 23 },
          { x: -360 + L, z: 88 - L },
          { x: -422 + L, z: 88 - L },
        ],
        type: 'minibus',
        color: '#f4f1ea',
        speed: 9.6,
        startWp: 0,
      },
      // Nairobi Expansion: Upper Hill Financial Skyline Loop (Times, Britam, Prism, Teleposta)
      {
        pts: [
          { x: -422 + L, z: 140 + L },
          { x: -360 - L, z: 140 + L },
          { x: -360 - L, z: 356 - L },
          { x: -422 + L, z: 356 - L },
        ],
        type: 'sedan',
        color: '#0f172a',
        speed: 10.4,
        startWp: 1,
      },
      // Nairobi Expansion: Uhuru Park & Parliament Civic Taxi
      {
        pts: [
          { x: -280 + L, z: 140 + L },
          { x: -144 - L, z: 140 + L },
          { x: -144 - L, z: 236 - L },
          { x: -280 + L, z: 236 - L },
        ],
        type: 'taxi',
        color: '#eab308',
        speed: 9.4,
        startWp: 0,
      },
      // Nairobi Expansion: Elevated Nairobi Expressway Cruiser (climbs on-ramp at x=-434, z=104)
      {
        pts: [
          { x: -434, z: 104 },
          { x: -292, z: 104 },
          { x: -292, z: 356 },
          { x: -422, z: 356 },
          { x: -422, z: 140 },
          { x: -434, z: 104 },
        ],
        type: 'suv',
        color: '#334155',
        speed: 13.0,
        startWp: 0,
      },
      // Nairobi Expansion: Eastlands Market, Terminus & Heritage Railway Museum Shuttle
      {
        pts: [
          { x: 310 + L, z: -106 + L },
          { x: 382 - L, z: -106 + L },
          { x: 382 - L, z: 114 - L },
          { x: 310 + L, z: 114 - L },
        ],
        type: 'minibus',
        color: '#f4f1ea',
        speed: 9.8,
        startWp: 2,
      },
      // Nairobi Expansion: National Museum, University Quad & Campus Stadium Loop
      {
        pts: [
          { x: -108 + L, z: -398 + L },
          { x: 252 - L, z: -398 + L },
          { x: 252 - L, z: -306 - L },
          { x: -108 + L, z: -306 - L },
        ],
        type: 'suv',
        color: '#15803d',
        speed: 10.6,
        startWp: 1,
      },
      // Street Expansion 1: Kilimani West & East Annexes + Hurlingham Blvd Matatu
      {
        pts: [
          { x: 158 + L, z: 82 + L },
          { x: 268 - L, z: 82 + L },
          { x: 268 - L, z: 126 - L },
          { x: 158 + L, z: 126 - L },
        ],
        type: 'minibus',
        color: '#f4f1ea',
        speed: 9.0,
        startWp: 0,
      },
      // Street Expansion 2: MKIA Logistics Park & Cargo Circus Shuttle
      {
        pts: [
          { x: -466 + L, z: -462 + L },
          { x: -332 - L, z: -462 + L },
          { x: -332 - L, z: -290 - L },
          { x: -466 + L, z: -290 - L },
        ],
        type: 'suv',
        color: '#0369a1',
        speed: 10.4,
        startWp: 2,
      },
      // Street Expansion 3: Enterprise North Cargo Park Patrol
      {
        pts: [
          { x: 152 + L, z: -274 + L },
          { x: 274 - L, z: -274 + L },
          { x: 274 - L, z: -144 - L },
          { x: 152 + L, z: -144 - L },
        ],
        type: 'sedan',
        color: '#475569',
        speed: 9.8,
        startWp: 1,
      },
      // Street Expansion 4: Karen-Ridge NW Forest Estates Cruise
      {
        pts: [
          { x: -296 + L, z: -460 + L },
          { x: -148 - L, z: -460 + L },
          { x: -148 - L, z: -294 - L },
          { x: -296 + L, z: -294 - L },
        ],
        type: 'suv',
        color: '#166534',
        speed: 9.4,
        startWp: 0,
      },
      // Street Expansion 5: Pwani Harbour Peninsula Waterfront Taxi
      {
        pts: [
          { x: 282 + L, z: 220 + L },
          { x: 464 - L, z: 220 + L },
          { x: 464 - L, z: 460 - L },
          { x: 282 + L, z: 460 - L },
        ],
        type: 'taxi',
        color: '#eab308',
        speed: 10.2,
        startWp: 2,
      },
      // Street Expansion 6: Upper Hill South Financial Quarter Executive Sedan
      {
        pts: [
          { x: -468 + L, z: 384 + L },
          { x: -208 - L, z: 384 + L },
          { x: -208 - L, z: 464 - L },
          { x: -468 + L, z: 464 - L },
        ],
        type: 'sedan',
        color: '#1e293b',
        speed: 10.0,
        startWp: 1,
      },
      // Street Expansion 7: Eastlands Buruburu & Umoja North Estates Nganya
      {
        pts: [
          { x: 310 + L, z: -268 + L },
          { x: 450 - L, z: -268 + L },
          { x: 450 - L, z: -162 - L },
          { x: 310 + L, z: -162 - L },
        ],
        type: 'minibus',
        color: '#f4f1ea',
        speed: 9.6,
        startWp: 0,
      },
      // Street Expansion 8: Parklands East & Thika Link Cruiser
      {
        pts: [
          { x: 252 + L, z: -468 + L },
          { x: 460 - L, z: -468 + L },
          { x: 460 - L, z: -306 - L },
          { x: 252 + L, z: -306 - L },
        ],
        type: 'taxi',
        color: '#eab308',
        speed: 10.5,
        startWp: 3,
      },
    ];

    const psvSaccos = [
      { code: 'RTE 11', op: 'CITY HOPPA', type: 'minibus' as VehicleType },
      { code: 'RTE 44', op: 'ZURI SACCO', type: 'matatu' as VehicleType },
      { code: 'RTE 105', op: 'KIKUYU TRANSIT', type: 'matatu' as VehicleType },
      { code: 'RTE 24', op: 'KAREN LINE', type: 'minibus' as VehicleType },
      { code: 'RTE 19', op: 'KAYOLE LINK', type: 'matatu' as VehicleType },
      { code: 'RTE 111', op: 'RIFT VALLEY', type: 'long_distance_matatu' as VehicleType },
    ];
    let psvCount = 0;

    routes.forEach((r, idx) => {
      const isPsv = r.type === 'minibus';
      const psvMeta = isPsv ? psvSaccos[psvCount++ % psvSaccos.length] : null;
      const vType = psvMeta ? psvMeta.type : r.type;
      const mesh = buildVehicleModel(
        vType,
        r.color,
        contactShadowTex,
        false,
        psvMeta
          ? {
              variantIndex: psvCount % 3,
              routeCode: psvMeta.code,
              operatorName: psvMeta.op,
            }
          : undefined
      );
      const startPt = r.pts[r.startWp];
      const nextPt = r.pts[(r.startWp + 1) % r.pts.length];
      const pos = new THREE.Vector3(startPt.x, 0.02, startPt.z);
      const yaw = Math.atan2(nextPt.x - startPt.x, nextPt.z - startPt.z);
      mesh.root.position.copy(pos);
      mesh.root.rotation.y = yaw;
      this.group.add(mesh.root);
      this.cars.push({
        id: `traffic_${idx}`,
        mesh,
        waypoints: r.pts,
        wpIndex: (r.startWp + 1) % r.pts.length,
        position: pos,
        yaw,
        speed: r.speed * 0.5,
        cruiseSpeed: r.speed,
        bodyPitch: 0,
        bodyRoll: 0,
        activeInQuality: true,
      });
    });

    this.updateSignalMaterials();
  }

  applyQuality(quality: GraphicsQuality, densityScale = 1.0): void {
    const baseCount = quality === 'low' ? 10 : quality === 'medium' ? 18 : this.cars.length;
    const count = Math.max(4, Math.round(baseCount * Math.max(0.45, Math.min(1.0, densityScale))));
    this.cars.forEach((c, idx) => {
      c.activeInQuality = idx < count;
      if (!c.activeInQuality) c.mesh.root.visible = false;
    });
  }

  private updateSignalMaterials(): void {
    const on = 2.4;
    const off = 0.06;
    this.nsGreenMat.emissiveIntensity = this.phase === 'ns_green' ? on : off;
    this.nsAmberMat.emissiveIntensity = this.phase === 'ns_amber' ? on : off;
    this.nsRedMat.emissiveIntensity = this.phase === 'ew_green' || this.phase === 'ew_amber' ? on : off;

    this.ewGreenMat.emissiveIntensity = this.phase === 'ew_green' ? on : off;
    this.ewAmberMat.emissiveIntensity = this.phase === 'ew_amber' ? on : off;
    this.ewRedMat.emissiveIntensity = this.phase === 'ns_green' || this.phase === 'ns_amber' ? on : off;
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    playerVehicles: Array<{ position: THREE.Vector3; radius?: number }>,
    nightFactor: number,
    viewDistScale = 1.0
  ): void {
    this.frameIdx++;
    // 1. Cycle traffic lights: 9s green, 2.2s amber per axis
    this.signalTimer += dt;
    const cycle = this.signalTimer % 22.4;
    const nextPhase: SignalPhase =
      cycle < 9
        ? 'ns_green'
        : cycle < 11.2
        ? 'ns_amber'
        : cycle < 20.2
        ? 'ew_green'
        : 'ew_amber';
    if (nextPhase !== this.phase) {
      this.phase = nextPhase;
      this.updateSignalMaterials();
    }

    const hlIntensity = 0.42 + nightFactor * 2.8;
    const hlDirty = Math.abs(nightFactor - (this as unknown as { _lastNf?: number })._lastNf!) > 0.015;
    (this as unknown as { _lastNf: number })._lastNf = nightFactor;

    const scale = Math.max(0.65, Math.min(1.2, viewDistScale));
    const showR = 185 * scale;
    const hideR = showR + 22;
    const showSq = showR * showR;
    const hideSq = hideR * hideR;
    const farStepSq = 155 * 155;

    // 2. Move AI traffic cars with signal stopping, distance culling & collision avoidance
    for (let cIdx = 0; cIdx < this.cars.length; cIdx++) {
      const car = this.cars[cIdx];
      if (!car.activeInQuality) continue;
      if (hlDirty) {
        car.mesh.headlightMat.emissiveIntensity = hlIntensity;
      }

      const toPX = playerPos.x - car.position.x;
      const toPZ = playerPos.z - car.position.z;
      const distSqP = toPX * toPX + toPZ * toPZ;
      const wasVis = car.mesh.root.visible;
      const wantVis = wasVis ? distSqP <= hideSq : distSqP <= showSq;
      if (wasVis !== wantVis) {
        car.mesh.root.visible = wantVis;
      }

      const isFar = distSqP > farStepSq;
      if (isFar && (this.frameIdx & 1) !== (cIdx & 1)) {
        continue;
      }
      const effDt = isFar ? dt * 2 : dt;

      const wp = car.waypoints[car.wpIndex];
      const dx = wp.x - car.position.x;
      const dz = wp.z - car.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.2) {
        car.wpIndex = (car.wpIndex + 1) % car.waypoints.length;
        continue;
      }

      const dirX = dx / dist;
      const dirZ = dz / dist;
      const movingNS = Math.abs(dirZ) > Math.abs(dirX);

      if (isFar) {
        const cruise = car.cruiseSpeed * (dist < 9.5 ? 0.55 : 1.0);
        car.speed = THREE.MathUtils.damp(car.speed, cruise, 2.35, effDt);
        car.position.x += dirX * car.speed * effDt;
        car.position.z += dirZ * car.speed * effDt;
        car.position.y = expresswaySurfaceAt(car.position.x, car.position.z, car.position.y) ?? 0.02;
        const targetYaw = Math.atan2(dirX, dirZ);
        let diff = ((targetYaw - car.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        car.yaw += diff * (1 - Math.exp(-5.5 * effDt));
        car.mesh.root.position.copy(car.position);
        car.mesh.root.rotation.y = car.yaw;
        continue;
      }

      let shouldStop = false;

      // Check upcoming traffic lights (ground level only; skip if elevated on expressway)
      if (car.position.y < 2.5) {
        for (const inter of this.signalIntersections) {
          const toIX = inter.x - car.position.x;
          const toIZ = inter.z - car.position.z;
          const forwardDist = toIX * dirX + toIZ * dirZ;
          const lateralDist = Math.abs(-toIX * dirZ + toIZ * dirX);
          if (forwardDist > 8.5 && forwardDist < 15.5 && lateralDist < 5.5) {
            if (movingNS && this.phase !== 'ns_green') shouldStop = true;
            if (!movingNS && this.phase !== 'ew_green') shouldStop = true;
          }
        }
      }

      // Check player and parked/driven vehicles ahead only if within 160m of player
      if (distSqP < 160 * 160) {
        const pFwd = toPX * dirX + toPZ * dirZ;
        const pLat = Math.abs(-toPX * dirZ + toPZ * dirX);
        if (pFwd > 0 && pFwd < 9.2 && pLat < 2.9) shouldStop = true;

        if (!shouldStop) {
          for (const pv of playerVehicles) {
            const vx = pv.position.x - car.position.x;
            const vz = pv.position.z - car.position.z;
            const vFwd = vx * dirX + vz * dirZ;
            const vLat = Math.abs(-vx * dirZ + vz * dirX);
            if (vFwd > 0 && vFwd < 8.5 && vLat < 2.8) {
              shouldStop = true;
              break;
            }
          }
        }
      }

      // Check other AI traffic cars ahead
      if (!shouldStop) {
        for (const other of this.cars) {
          if (other === car || !other.activeInQuality) continue;
          const ox = other.position.x - car.position.x;
          const oz = other.position.z - car.position.z;
          const oFwd = ox * dirX + oz * dirZ;
          const oLat = Math.abs(-ox * dirZ + oz * dirX);
          if (oFwd > 0 && oFwd < 9.5 && oLat < 2.6) {
            shouldStop = true;
            break;
          }
        }
      }

      const cornerSlow = dist < 9.5 ? 0.5 : 1.0;
      const targetSpeed = shouldStop ? 0 : car.cruiseSpeed * cornerSlow;
      const prevSpeed = car.speed;
      car.speed = THREE.MathUtils.damp(car.speed, targetSpeed, shouldStop ? 6.8 : 2.35, dt);
      const accel = (car.speed - prevSpeed) / Math.max(dt, 0.008);

      car.position.x += dirX * car.speed * dt;
      car.position.z += dirZ * car.speed * dt;
      car.position.y = expresswaySurfaceAt(car.position.x, car.position.z, car.position.y) ?? 0.02;

      const targetYaw = Math.atan2(dirX, dirZ);
      let diff = ((targetYaw - car.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      const prevYaw = car.yaw;
      car.yaw += diff * (1 - Math.exp(-5.5 * dt));
      const yawVel = (car.yaw - prevYaw) / Math.max(dt, 0.008);

      // Realistic AI vehicle braking dive, throttle squat & cornering roll
      const tPitch = THREE.MathUtils.clamp(-accel * 0.0028, -0.04, 0.04);
      const tRoll = THREE.MathUtils.clamp(yawVel * car.speed * 0.0045, -0.075, 0.075);
      car.bodyPitch = THREE.MathUtils.damp(car.bodyPitch, tPitch, 8, dt);
      car.bodyRoll = THREE.MathUtils.damp(car.bodyRoll, tRoll, 8, dt);

      car.mesh.root.position.copy(car.position);
      car.mesh.root.rotation.y = car.yaw;
      car.mesh.bodyPivot.rotation.x = car.bodyPitch;
      car.mesh.bodyPivot.rotation.z = car.bodyRoll;

      const steerVis = THREE.MathUtils.clamp(diff * 0.65, -0.38, 0.38);
      for (const sp of car.mesh.frontSteerPivots) sp.rotation.y = steerVis;

      const brakingNow = shouldStop || accel < -1.1;
      car.mesh.brakeLightMat.emissiveIntensity = brakingNow ? 2.6 : 0.25 + nightFactor * 1.05;

      const spin = car.speed * dt * 2.5;
      for (const w of car.mesh.wheels) w.rotation.x += spin;
    }
  }

  appendMiniMapEntities(out: MiniMapEntity[]): void {
    for (const car of this.cars) {
      if (!car.activeInQuality) continue;
      out.push({
        id: car.id,
        x: car.position.x,
        z: car.position.z,
        kind: 'traffic',
        color: '#64748b',
      });
    }
  }

  fillVehicleObstacles(
    out: Array<{ x: number; z: number; yaw: number; speed: number; radius: number }>,
    startIdx: number
  ): number {
    let idx = startIdx;
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      if (!car.activeInQuality) continue;
      let slot = out[idx];
      if (!slot) {
        slot = { x: 0, z: 0, yaw: 0, speed: 0, radius: 2.3 };
        out.push(slot);
      }
      slot.x = car.position.x;
      slot.z = car.position.z;
      slot.yaw = car.yaw;
      slot.speed = car.speed;
      slot.radius = 2.3;
      idx++;
    }
    return idx;
  }

  dispose(): void {
    this.cars.forEach((c) => c.mesh.disposables.forEach((d) => d.dispose()));
    this.disposables.forEach((d) => d.dispose());
  }
}
