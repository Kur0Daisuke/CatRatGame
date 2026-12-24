import * as THREE from 'three';

/**
 * Draw many copies of a loaded model with one call per material.
 * Returns a group with `setCopyVisible(i, visible)` for single copies.
 */
export function instanceModel(template, matrices, { castShadow = true, receiveShadow = false } = {}) {
    const group = new THREE.Group();
    const parts = [];
    const matrix = new THREE.Matrix4(), hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    template.updateMatrixWorld(true);
    template.traverse((source) => {
        if (!source.isMesh) return;
        const mesh = new THREE.InstancedMesh(source.geometry, source.material, matrices.length);
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
        matrices.forEach((place, i) => mesh.setMatrixAt(i, matrix.multiplyMatrices(place, source.matrixWorld)));
        mesh.computeBoundingSphere();
        group.add(mesh);
        parts.push({ mesh, local: source.matrixWorld.clone() });
    });
    group.setCopyVisible = (i, visible) => {
        for (const { mesh, local } of parts) {
            mesh.setMatrixAt(i, visible ? matrix.multiplyMatrices(matrices[i], local) : hidden);
            mesh.instanceMatrix.needsUpdate = true;
        }
    };
    return group;
}

/** Free the instance buffers but keep the shared geometry and materials. */
export function dropInstances(group) {
    if (!group) return;
    group.removeFromParent();
    group.traverse((node) => { if (node.isInstancedMesh) node.dispose(); });
}
