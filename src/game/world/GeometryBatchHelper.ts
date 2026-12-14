import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface BatchStaticOptions {
  /** Spatial grid cell size in meters for frustum-cullable static batches (default 84m). */
  cellSize?: number;
  /** Optional predicate returning true for subtrees/meshes that must remain unmerged (e.g. animated nodes). */
  skipObject?: (obj: THREE.Object3D) => boolean;
  /** Optional disposables array to register merged geometries for clean teardown. */
  disposables?: Array<{ dispose: () => void }>;
  /** Maximum vertices per merged draw batch (keeps 16-bit indices safe). */
  maxVerticesPerBatch?: number;
}

export interface BatchStats {
  sourceMeshesMerged: number;
  mergedDrawCalls: number;
  skippedMeshes: number;
}

const _invParent = new THREE.Matrix4();
const _relMatrix = new THREE.Matrix4();
const _worldPos = new THREE.Vector3();

function isAnimatedOrSpecial(obj: THREE.Object3D): boolean {
  return (
    obj.userData?.noBatch === true ||
    (obj as THREE.InstancedMesh).isInstancedMesh === true ||
    (obj as THREE.SkinnedMesh).isSkinnedMesh === true ||
    (obj as THREE.LOD).isLOD === true
  );
}

function getGeometrySignature(geo: THREE.BufferGeometry): string {
  const keys = Object.keys(geo.attributes).sort();
  const parts: string[] = [];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const attr = geo.attributes[k];
    if (!attr) continue;
    parts.push(`${k}:${attr.itemSize}`);
  }
  return `${geo.index ? 'idx' : 'raw'}|${parts.join(',')}`;
}

/**
 * Merges static single-material THREE.Mesh descendants under `targetParent` into
 * frustum-cullable spatial cell batches grouped by (cell, material, shadow flags, geometry layout).
 * Preserves any animated/named/skipped subtrees (`userData.noBatch = true` or `skipObject`).
 */
export function batchStaticGroup(
  targetParent: THREE.Group,
  options: BatchStaticOptions = {}
): BatchStats {
  const cellSize = options.cellSize ?? 84;
  const maxVerts = options.maxVerticesPerBatch ?? 55000;
  const skipObject = options.skipObject;

  targetParent.updateMatrixWorld(true);
  _invParent.copy(targetParent.matrixWorld).invert();

  interface Candidate {
    mesh: THREE.Mesh;
    material: THREE.Material;
    bucketKey: string;
  }

  const buckets = new Map<string, Candidate[]>();
  let skippedMeshes = 0;

  const collect = (obj: THREE.Object3D) => {
    if (obj !== targetParent && (isAnimatedOrSpecial(obj) || skipObject?.(obj))) {
      return;
    }

    const asMesh = obj as THREE.Mesh;
    if (
      obj !== targetParent &&
      asMesh.isMesh &&
      !(asMesh as unknown as THREE.InstancedMesh).isInstancedMesh
    ) {
      const mat = asMesh.material;
      const geo = asMesh.geometry;
      if (
        !mat ||
        Array.isArray(mat) ||
        !geo ||
        !geo.attributes.position ||
        asMesh.morphTargetInfluences
      ) {
        skippedMeshes += 1;
        return;
      }

      // Skip negative-scale transforms to avoid inverted triangle winding
      if (asMesh.matrixWorld.determinant() < 0) {
        skippedMeshes += 1;
        return;
      }

      _worldPos.setFromMatrixPosition(asMesh.matrixWorld);
      const cx = Math.floor(_worldPos.x / cellSize);
      const cz = Math.floor(_worldPos.z / cellSize);
      const sig = getGeometrySignature(geo);
      const bucketKey = `${cx}_${cz}|${mat.uuid}|${asMesh.castShadow ? 1 : 0}|${asMesh.receiveShadow ? 1 : 0}|${asMesh.renderOrder}|${sig}`;

      let list = buckets.get(bucketKey);
      if (!list) {
        list = [];
        buckets.set(bucketKey, list);
      }
      list.push({ mesh: asMesh, material: mat, bucketKey });
    }

    const children = obj.children;
    for (let i = 0; i < children.length; i++) {
      collect(children[i]);
    }
  };

  collect(targetParent);

  let sourceMeshesMerged = 0;
  let mergedDrawCalls = 0;
  const removedParents = new Set<THREE.Object3D>();
  const addedBatches: THREE.Mesh[] = [];

  buckets.forEach((items) => {
    if (items.length < 2) return;

    let chunkGeos: THREE.BufferGeometry[] = [];
    let chunkItems: Candidate[] = [];
    let chunkVerts = 0;

    const flushChunk = () => {
      if (chunkGeos.length < 2) {
        for (let i = 0; i < chunkGeos.length; i++) {
          chunkGeos[i].dispose();
        }
        chunkGeos = [];
        chunkItems = [];
        chunkVerts = 0;
        return;
      }

      const merged = mergeGeometries(chunkGeos, false);
      for (let i = 0; i < chunkGeos.length; i++) {
        chunkGeos[i].dispose();
      }

      if (!merged) {
        chunkGeos = [];
        chunkItems = [];
        chunkVerts = 0;
        return;
      }

      merged.computeBoundingBox();
      merged.computeBoundingSphere();

      const sample = chunkItems[0];
      const batchMesh = new THREE.Mesh(merged, sample.material);
      batchMesh.castShadow = sample.mesh.castShadow;
      batchMesh.receiveShadow = sample.mesh.receiveShadow;
      batchMesh.renderOrder = sample.mesh.renderOrder;
      batchMesh.name = 'StaticBatch';
      batchMesh.matrixAutoUpdate = false;
      batchMesh.updateMatrix();
      addedBatches.push(batchMesh);
      options.disposables?.push(merged);

      for (let i = 0; i < chunkItems.length; i++) {
        const m = chunkItems[i].mesh;
        if (m.parent) {
          removedParents.add(m.parent);
          m.parent.remove(m);
        }
        sourceMeshesMerged += 1;
      }
      mergedDrawCalls += 1;

      chunkGeos = [];
      chunkItems = [];
      chunkVerts = 0;
    };

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const vCount = item.mesh.geometry.attributes.position.count;
      if (chunkGeos.length > 0 && chunkVerts + vCount > maxVerts) {
        flushChunk();
      }
      const cloned = item.mesh.geometry.clone();
      _relMatrix.multiplyMatrices(_invParent, item.mesh.matrixWorld);
      cloned.applyMatrix4(_relMatrix);
      chunkGeos.push(cloned);
      chunkItems.push(item);
      chunkVerts += vCount;
    }

    flushChunk();
  });

  for (let i = 0; i < addedBatches.length; i++) {
    targetParent.add(addedBatches[i]);
  }

  // Prune now-empty anonymous child containers to keep scene traversal fast
  const pruneEmpty = (node: THREE.Object3D) => {
    for (let i = node.children.length - 1; i >= 0; i--) {
      pruneEmpty(node.children[i]);
    }
    if (
      node !== targetParent &&
      node.children.length === 0 &&
      node.type === 'Group' &&
      !node.userData?.noBatch &&
      !node.userData?.keepGroup &&
      !node.name
    ) {
      node.parent?.remove(node);
    }
  };
  if (removedParents.size > 0) {
    pruneEmpty(targetParent);
  }

  return { sourceMeshesMerged, mergedDrawCalls, skippedMeshes };
}

/**
 * Freezes static matrices on unmerged remaining static meshes where transforms never change.
 */
export function freezeStaticTransforms(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (obj.userData?.noBatch || obj.userData?.dynamicTransform) return;
    if ((obj as THREE.Mesh).isMesh || obj.type === 'Group') {
      obj.matrixAutoUpdate = false;
    }
  });
}
