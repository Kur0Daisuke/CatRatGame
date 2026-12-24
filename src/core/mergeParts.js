import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Join the still meshes under `root` into one mesh per material, so a chain of 22 links
 * costs one draw instead of 22. Everything under `root` must move as one piece.
 */
export function mergeParts(root) {
    root.updateWorldMatrix(true, true);
    const toRoot = root.matrixWorld.clone().invert();
    const byMaterial = new Map();
    root.traverse((mesh) => {
        if (!mesh.isMesh || mesh.isSkinnedMesh || mesh.morphTargetInfluences || Array.isArray(mesh.material)) return;
        if (!byMaterial.has(mesh.material)) byMaterial.set(mesh.material, []);
        byMaterial.get(mesh.material).push(mesh);
    });
    for (const [material, meshes] of byMaterial) {
        if (meshes.length < 2) continue;
        const shared = Object.keys(meshes[0].geometry.attributes)
            .filter((name) => meshes.every((mesh) => mesh.geometry.attributes[name]));
        const indexed = meshes.every((mesh) => mesh.geometry.index);
        const parts = meshes.map((mesh) => {
            const source = indexed || !mesh.geometry.index ? mesh.geometry : mesh.geometry.toNonIndexed();
            const part = new THREE.BufferGeometry();
            if (indexed) part.setIndex(source.index.clone());
            for (const name of shared) part.setAttribute(name, source.attributes[name].clone());
            return part.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld));
        });
        const geometry = mergeGeometries(parts);
        if (!geometry) continue;
        const merged = new THREE.Mesh(geometry, material);
        merged.name = `${root.name}_${material.name || 'part'}`;
        for (const mesh of meshes) mesh.removeFromParent();
        root.add(merged);
    }
    return root;
}
