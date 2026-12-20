import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Static Architectural Sub-Mesh Batcher (Step B — Zero Visual Change, Massive Draw-Call Reduction!)
 * Merges static architectural child meshes inside a group by (material, castShadow, receiveShadow)
 * using Three.js BufferGeometryUtils.mergeGeometries, while preserving lights, animated objects,
 * shootables, skinned meshes, and instanced meshes untouched.
 */
export function batchStaticGroup(rootGroup, excludedObjects = new Set()) {
  rootGroup.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();

  const buckets = new Map();
  const toRemove = [];

  // Mark descendants of excluded objects so they are never merged
  const skipSet = new Set();
  for (const ex of excludedObjects) {
    if (!ex) continue;
    ex.traverse((c) => skipSet.add(c));
  }

  rootGroup.traverse((obj) => {
    if (skipSet.has(obj) || obj.userData?.noBatch) return;
    if (!obj.isMesh || obj.isSkinnedMesh || obj.isInstancedMesh) return;
    if (!obj.geometry || !obj.material || Array.isArray(obj.material)) return;
    if (obj.geometry.morphAttributes && Object.keys(obj.geometry.morphAttributes).length > 0) return;

    // Normalize geometry attributes (position + normal + uv) so mergeGeometries never fails on mismatch
    let g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip extra attributes (e.g. color/tangent) so every geometry in a bucket matches identically
    for (const attr of Object.keys(g.attributes)) {
      if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
        g.deleteAttribute(attr);
      }
    }

    const relMatrix = new THREE.Matrix4().multiplyMatrices(invRoot, obj.matrixWorld);
    g.applyMatrix4(relMatrix);

    const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        material: obj.material,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        geos: [],
        meshes: [],
      });
    }
    const b = buckets.get(key);
    b.geos.push(g);
    b.meshes.push(obj);
  });

  let mergedCount = 0;
  for (const b of buckets.values()) {
    // Only merge when 2+ meshes share the same bucket
    if (b.geos.length < 2) {
      b.geos[0].dispose();
      continue;
    }
    const mergedGeo = mergeGeometries(b.geos, false);
    b.geos.forEach((g) => g.dispose());
    if (!mergedGeo) continue;

    const mergedMesh = new THREE.Mesh(mergedGeo, b.material);
    mergedMesh.castShadow = b.castShadow;
    mergedMesh.receiveShadow = b.receiveShadow;
    rootGroup.add(mergedMesh);
    for (const m of b.meshes) toRemove.push(m);
    mergedCount += b.meshes.length - 1;
  }

  for (const m of toRemove) {
    if (m.parent) m.parent.remove(m);
  }
  return mergedCount;
}
