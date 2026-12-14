import * as THREE from 'three';
import { CollisionSystem } from '../physics/CollisionSystem';
import { surfaceHeightAt } from '../player/PlayerController';
import type { DistrictId } from '../types';
import { SIDEWALK_HEIGHT } from '../world/CityData';
import { batchStaticGroup } from '../world/GeometryBatchHelper';
import { createSignTexture } from '../world/ProceduralTextures';
import { PUBLIC_BENCHES } from './PublicSpaceCatalog';

export interface PublicSpacePropsResult {
  group: THREE.Group;
  updateDistrictVisibility: (streamedDistricts: readonly DistrictId[]) => void;
  dispose: () => void;
}

/**
 * Adds grounded, ultra-low-draw-call architectural props supporting all 12 public
 * spaces of Mji Mkuu:
 *  - 28 public benches rendered in 3 InstancedMesh draw calls (seat, backrest, legs)
 *  - Uhuru Community Stadium tiered bleacher stand (Kilimani South: -32, 115)
 *  - Mji Mkuu SkyGate Airport Shuttle Terminal canopy & helipad (Westgate: -236, 77)
 *  - Highland Rail Commuter Platform & awning (Enterprise: 254, -8)
 *  - Mji Mkuu University Quad gateway arch & lecture hall facade (Karen-Ridge: 76, -240)
 *
 * Every prop sits flush on terrain/sidewalk and respects existing building colliders.
 */
export function buildPublicSpaceProps(
  collisions: CollisionSystem,
  maxAnisotropy: number,
  enableShadows: boolean
): PublicSpacePropsResult {
  const group = new THREE.Group();
  group.name = 'MjiMkuuPublicSpaceProps';

  const disposables: Array<{ dispose: () => void }> = [];
  const districtGroups = new Map<DistrictId, THREE.Group>();
  const getDistGroup = (id: DistrictId): THREE.Group => {
    let g = districtGroups.get(id);
    if (!g) {
      g = new THREE.Group();
      g.name = `PublicProps_${id}`;
      districtGroups.set(id, g);
      group.add(g);
    }
    return g;
  };

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared PBR materials
  const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x825534, roughness: 0.84, metalness: 0.04 }));
  const darkMetalMat = track(new THREE.MeshStandardMaterial({ color: 0x242b35, roughness: 0.36, metalness: 0.78 }));
  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.88, metalness: 0.04 }));
  const creamStoneMat = track(new THREE.MeshStandardMaterial({ color: 0xe9dec8, roughness: 0.85, metalness: 0.02 }));
  const glassMat = track(new THREE.MeshStandardMaterial({ color: 0x1e4e68, roughness: 0.16, metalness: 0.76 }));
  const accentGoldMat = track(new THREE.MeshStandardMaterial({ color: 0xe59a24, roughness: 0.42, metalness: 0.45 }));
  const stadiumGreenMat = track(new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.76, metalness: 0.08 }));
  const railBlueMat = track(new THREE.MeshStandardMaterial({ color: 0x0f4c5c, roughness: 0.65, metalness: 0.25 }));

  const addSign = (
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY: number,
    title: string,
    subtitle: string,
    bg: string,
    fg: string
  ) => {
    const tex = track(createSignTexture(title, subtitle, bg, fg, '#e59a24', Math.min(4, maxAnisotropy)));
    const mat = track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.1 }));
    const mesh = new THREE.Mesh(track(new THREE.PlaneGeometry(w, h)), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    parent.add(mesh);
  };

  // =========================================================
  // 1. INSTANCED PUBLIC BENCHES (28 new benches -> 3 draw calls total!)
  // =========================================================
  const newBenches = PUBLIC_BENCHES.filter((b) => !b.existingMesh);
  if (newBenches.length > 0) {
    const seatGeo = track(new THREE.BoxGeometry(2.3, 0.11, 0.58));
    const backGeo = track(new THREE.BoxGeometry(2.3, 0.36, 0.09));
    const legGeo = track(new THREE.BoxGeometry(0.14, 0.44, 0.54));

    const seatInst = new THREE.InstancedMesh(seatGeo, woodMat, newBenches.length);
    const backInst = new THREE.InstancedMesh(backGeo, woodMat, newBenches.length);
    const legInst = new THREE.InstancedMesh(legGeo, darkMetalMat, newBenches.length * 2);
    seatInst.castShadow = enableShadows;
    seatInst.receiveShadow = enableShadows;
    backInst.castShadow = enableShadows;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < newBenches.length; i++) {
      const b = newBenches[i];
      const baseY = surfaceHeightAt(b.x, b.z);
      const sin = Math.sin(b.yaw);
      const cos = Math.cos(b.yaw);

      // Seat plank
      dummy.position.set(b.x, baseY + b.seatHeight - 0.04, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      seatInst.setMatrixAt(i, dummy.matrix);

      // Backrest behind local -Z
      dummy.position.set(b.x - sin * 0.25, baseY + b.seatHeight + 0.22, b.z - cos * 0.25);
      dummy.rotation.set(-0.16, b.yaw, 0);
      dummy.updateMatrix();
      backInst.setMatrixAt(i, dummy.matrix);

      // Left & Right metal legs along local X
      const rx = cos;
      const rz = -sin;
      for (let side = 0; side < 2; side++) {
        const s = side === 0 ? -0.88 : 0.88;
        dummy.position.set(b.x + rx * s, baseY + 0.22, b.z + rz * s);
        dummy.rotation.set(0, b.yaw, 0);
        dummy.updateMatrix();
        legInst.setMatrixAt(i * 2 + side, dummy.matrix);
      }
    }
    seatInst.instanceMatrix.needsUpdate = true;
    backInst.instanceMatrix.needsUpdate = true;
    legInst.instanceMatrix.needsUpdate = true;
    seatInst.computeBoundingSphere();
    backInst.computeBoundingSphere();
    legInst.computeBoundingSphere();
    group.add(seatInst, backInst, legInst);
  }

  // =========================================================
  // 2. UHURU COMMUNITY STADIUM GRANDSTAND (Residential: -32, 115.4)
  // =========================================================
  {
    const g = getDistGroup('residential');
    const stand = new THREE.Group();
    stand.position.set(-32, SIDEWALK_HEIGHT, 115.4);

    // 3 stepped concrete bleacher tiers facing North (-Z)
    const t1 = new THREE.Mesh(track(new THREE.BoxGeometry(28, 1.0, 2.0)), concreteMat);
    t1.position.set(0, 0.5, -2.0);
    const t2 = new THREE.Mesh(track(new THREE.BoxGeometry(28, 2.0, 1.8)), concreteMat);
    t2.position.set(0, 1.0, -0.3);
    const t3 = new THREE.Mesh(track(new THREE.BoxGeometry(28, 3.0, 2.0)), concreteMat);
    t3.position.set(0, 1.5, 1.4);
    stand.add(t1, t2, t3);

    // Emerald rear fascia wall & cantilevered roof canopy
    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(28.4, 5.4, 0.5)), stadiumGreenMat);
    backWall.position.set(0, 2.7, 2.55);
    stand.add(backWall);

    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(29.2, 0.35, 6.8)), darkMetalMat);
    roof.position.set(0, 5.65, -0.2);
    roof.rotation.x = 0.08;
    stand.add(roof);

    const trim = new THREE.Mesh(track(new THREE.BoxGeometry(29.2, 0.22, 0.25)), accentGoldMat);
    trim.position.set(0, 5.38, -3.55);
    stand.add(trim);

    // Support steel columns
    const colGeo = track(new THREE.CylinderGeometry(0.16, 0.16, 5.5, 8));
    for (const cx of [-13.2, -4.4, 4.4, 13.2]) {
      const col = new THREE.Mesh(colGeo, darkMetalMat);
      col.position.set(cx, 2.75, 2.2);
      stand.add(col);
    }

    // Floodlight poles at stand corners
    const poleGeo = track(new THREE.CylinderGeometry(0.12, 0.18, 9.5, 8));
    const lampMat = track(new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
    const lampGeo = track(new THREE.BoxGeometry(1.8, 0.55, 0.24));
    for (const sx of [-13.8, 13.8]) {
      const pole = new THREE.Mesh(poleGeo, darkMetalMat);
      pole.position.set(sx, 4.75, 2.3);
      stand.add(pole);
      const head = new THREE.Mesh(lampGeo, lampMat);
      head.position.set(sx, 9.4, 2.0);
      stand.add(head);
    }

    addSign(
      stand,
      0,
      5.55,
      -3.72,
      11.0,
      1.35,
      Math.PI,
      'UHURU STADIUM',
      'COMMUNITY ARENA · FAN PLAZA',
      '#14532d',
      '#facc15'
    );

    g.add(stand);
    collisions.addBox('uhuru_stadium_stand', -32, 115.6, 28.6, 6.0, 5.8, 'building');
  }

  // =========================================================
  // 3. MJI MKUU SKYGATE AIRPORT SHUTTLE TERMINAL (Commercial: -236, 78)
  // =========================================================
  {
    const g = getDistGroup('commercial');
    const term = new THREE.Group();
    term.position.set(-236, SIDEWALK_HEIGHT, 78.2);

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(24, 5.8, 7.2)), creamStoneMat);
    body.position.y = 2.9;
    term.add(body);

    const glassBand = new THREE.Mesh(track(new THREE.BoxGeometry(20, 3.2, 7.45)), glassMat);
    glassBand.position.y = 2.4;
    term.add(glassBand);

    const wingRoof = new THREE.Mesh(track(new THREE.BoxGeometry(28.5, 0.35, 11.2)), darkMetalMat);
    wingRoof.position.set(0, 6.0, -1.2);
    wingRoof.rotation.x = -0.05;
    term.add(wingRoof);

    const goldStripe = new THREE.Mesh(track(new THREE.BoxGeometry(28.5, 0.2, 0.25)), accentGoldMat);
    goldStripe.position.set(0, 5.75, -6.75);
    term.add(goldStripe);

    // Compact sky-shuttle helipad marking on the west apron
    const padRing = new THREE.Mesh(
      track(new THREE.RingGeometry(4.2, 4.9, 24)),
      track(new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }))
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(-22, 0.04, -2);
    term.add(padRing);

    addSign(
      term,
      0,
      5.2,
      -3.82,
      10.8,
      1.35,
      Math.PI,
      'SKYGATE TERMINAL',
      'AIRPORT EXPRESS · DEPARTURES',
      '#0f172a',
      '#38bdf8'
    );

    g.add(term);
    collisions.addBox('wg_skygate_terminal', -236, 78.2, 24.4, 7.6, 6.2, 'building');
  }

  // =========================================================
  // 4. HIGHLAND RAIL COMMUTER PLATFORM (Industrial: 254.5, -8)
  // =========================================================
  {
    const g = getDistGroup('industrial');
    const plat = new THREE.Group();
    plat.position.set(254.2, SIDEWALK_HEIGHT, -6);

    // Raised low boarding slab (walkable edge beside tracks at x = 262)
    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.14, 58)), concreteMat);
    deck.position.y = 0.05;
    plat.add(deck);

    // Yellow safety tactile edge along track side (+X)
    const safetyLine = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.16, 58)), accentGoldMat);
    safetyLine.position.set(2.55, 0.06, 0);
    plat.add(safetyLine);

    // Overhead shelter canopy covering central waiting zone
    const canopy = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, 0.24, 30)), railBlueMat);
    canopy.position.set(-0.2, 4.1, -6);
    plat.add(canopy);

    const postGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 4.0, 8));
    for (const pz of [-18, -6, 6]) {
      const post = new THREE.Mesh(postGeo, darkMetalMat);
      post.position.set(-1.5, 2.0, pz);
      plat.add(post);
    }

    addSign(
      plat,
      -2.85,
      3.9,
      -6,
      8.8,
      1.25,
      -Math.PI / 2,
      'HIGHLAND RAIL',
      'COMMUTER PLATFORM · LINE 01',
      '#0f172a',
      '#facc15'
    );

    g.add(plat);
  }

  // =========================================================
  // 5. MJI MKUU UNIVERSITY QUAD GATEWAY (Suburban: 76, -242)
  // =========================================================
  {
    const g = getDistGroup('suburban');
    const uni = new THREE.Group();
    uni.position.set(76, SIDEWALK_HEIGHT, -242);

    // Compact lecture hall pavilion north edge of the campus quad
    const hall = new THREE.Mesh(track(new THREE.BoxGeometry(22, 7.6, 9.2)), creamStoneMat);
    hall.position.y = 3.8;
    uni.add(hall);

    const winBand = new THREE.Mesh(track(new THREE.BoxGeometry(18, 3.8, 9.45)), glassMat);
    winBand.position.y = 4.2;
    uni.add(winBand);

    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(23.6, 0.65, 10.6)), railBlueMat);
    roof.position.y = 7.9;
    uni.add(roof);

    // Classical front portico columns
    const colGeo = track(new THREE.CylinderGeometry(0.24, 0.28, 6.2, 10));
    for (const cx of [-6.5, -2.5, 2.5, 6.5]) {
      const col = new THREE.Mesh(colGeo, creamStoneMat);
      col.position.set(cx, 3.1, 5.2);
      uni.add(col);
    }
    const lintel = new THREE.Mesh(track(new THREE.BoxGeometry(16, 0.7, 2.2)), creamStoneMat);
    lintel.position.set(0, 6.45, 5.1);
    uni.add(lintel);

    addSign(
      uni,
      0,
      6.45,
      6.26,
      10.6,
      1.3,
      0,
      'MJI MKUU UNIVERSITY',
      'FACULTY QUAD · KAREN-RIDGE',
      '#1e293b',
      '#f3b444'
    );

    g.add(uni);
    collisions.addBox('kr_university_hall', 76, -242, 22.6, 10.4, 8.2, 'building');
  }

  districtGroups.forEach((dg) => {
    batchStaticGroup(dg, { cellSize: 84, disposables });
  });

  const updateDistrictVisibility = (streamedDistricts: readonly DistrictId[]) => {
    districtGroups.forEach((dg, id) => {
      dg.visible = streamedDistricts.includes(id);
    });
  };

  return {
    group,
    updateDistrictVisibility,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
