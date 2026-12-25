import * as THREE from 'three';

/**
 * Draw many copies of a loaded model with one call per material.
 * Returns a group with `setCopyVisible(i, visible)` for single copies.
 * With `split`, copies are grouped by quarter of the yard, so those behind the camera are skipped.
 */
export function instanceModel(template, matrices, { castShadow = true, receiveShadow = false, split = false } = {}) {
    const group = new THREE.Group();
    const parts = [];
    const matrix = new THREE.Matrix4(), hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    // Each copy's quarter, and its slot inside that quarter.
    const quarters = split ? [[], [], [], []] : [[]];
    const slots = matrices.map((place, i) => {
        const [x, , z] = place.elements.slice(12), quarter = split ? (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0) : 0;
        return [quarter, quarters[quarter].push(i) - 1];
    });
    template.updateMatrixWorld(true);
    template.traverse((source) => {
        if (!source.isMesh) return;
        const meshes = quarters.map((copies) => {
            if (!copies.length) return null;
            const mesh = new THREE.InstancedMesh(source.geometry, source.material, copies.length);
            mesh.castShadow = castShadow;
            mesh.receiveShadow = receiveShadow;
            copies.forEach((i, slot) => mesh.setMatrixAt(slot, matrix.multiplyMatrices(matrices[i], source.matrixWorld)));
            mesh.computeBoundingSphere();
            group.add(mesh);
            return mesh;
        });
        parts.push({ meshes, local: source.matrixWorld.clone() });
    });
    group.setCopyVisible = (i, visible) => {
        const [quarter, slot] = slots[i];
        for (const { meshes, local } of parts) {
            const mesh = meshes[quarter];
            mesh.setMatrixAt(slot, visible ? matrix.multiplyMatrices(matrices[i], local) : hidden);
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
