import * as THREE from 'three';

// Copies this far outside the picture are still drawn, because their shadow can reach into it.
const MARGIN = 2.2, MOVED = .3, TURNED = Math.cos(.02);
const NOBODY = new THREE.Matrix4().makeScale(0, 0, 0);
const matrix = new THREE.Matrix4(), frustum = new THREE.Frustum(), ball = new THREE.Sphere(), facing = new THREE.Vector3(), eye = new THREE.Vector3();

/**
 * Draw many copies of a loaded model with one call per material.
 * Returns a group with `setCopyVisible(i, visible)` for single copies and `look(camera)`, which leaves out everything
 * the camera cannot see. Until the first `look`, all copies are drawn.
 * `far` is a thinner version of the model with the same parts. It is used beyond `near` metres and for all shadows.
 */
export function instanceModel(template, matrices, { castShadow = true, receiveShadow = false, far = null, near = 12 } = {}) {
    const group = new THREE.Group(), total = matrices.length;
    const shown = matrices.map(() => true), parts = [];
    template.updateMatrixWorld(true);
    far?.updateMatrixWorld(true);
    const add = (source, geometry, shadow) => {
        const mesh = new THREE.InstancedMesh(geometry, source.material, total);
        mesh.castShadow = shadow;
        mesh.receiveShadow = receiveShadow;
        // Culled here, copy by copy.
        mesh.frustumCulled = false;
        group.add(mesh);
        return mesh;
    };
    const thin = [];
    far?.traverse((source) => { if (source.isMesh) thin.push(source); });
    template.traverse((source) => {
        if (!source.isMesh) return;
        const part = { local: source.matrixWorld.clone(), close: add(source, source.geometry, castShadow && !far) };
        if (far) {
            part.distant = add(source, thin[parts.length].geometry, false);
            if (castShadow) {
                // Only the shadow pass sees this one. Its copies are switched on just for that.
                const shade = part.shade = add(source, thin[parts.length].geometry, true);
                shade.onBeforeShadow = () => { shade.count = shade.userData.count; };
                shade.onAfterShadow = () => { shade.count = 0; };
            }
        }
        parts.push(part);
    });

    // Where each copy is and how far it reaches.
    const box = new THREE.Box3().setFromObject(template), whole = box.getBoundingSphere(new THREE.Sphere());
    const places = matrices.map((place) => whole.clone().applyMatrix4(place));
    const slots = new Int32Array(total).map((_, i) => i);
    let stale = true;
    const lastEye = new THREE.Vector3(Infinity), lastFacing = new THREE.Vector3(), lastLens = new THREE.Matrix4();

    function fill(seen) {
        const range = near * near, counts = [0, 0, 0];
        for (let i = 0; i < total; i++) {
            const place = seen(i);
            slots[i] = -1;
            if (!place) continue;
            const level = far && places[i].center.distanceToSquared(eye) > range ? 1 : 0;
            slots[i] = counts[level];
            for (const { local, close, distant, shade } of parts) {
                matrix.multiplyMatrices(matrices[i], local);
                (level ? distant : close).setMatrixAt(counts[level], matrix);
                shade?.setMatrixAt(counts[2], matrix);
            }
            counts[level]++; counts[2]++;
        }
        for (const { close, distant, shade } of parts) {
            close.count = counts[0]; close.instanceMatrix.needsUpdate = true;
            if (distant) { distant.count = counts[1]; distant.instanceMatrix.needsUpdate = true; }
            if (shade) { shade.count = 0; shade.userData.count = counts[2]; shade.instanceMatrix.needsUpdate = true; }
        }
    }
    // Everything is in place before a camera has looked.
    for (let i = 0; i < total; i++) for (const { local, close } of parts) close.setMatrixAt(i, matrix.multiplyMatrices(matrices[i], local));
    for (const { close, distant, shade } of parts) { close.computeBoundingSphere(); if (distant) distant.count = 0; if (shade) { shade.userData.count = 0; shade.count = 0; } }

    group.setCopyVisible = (i, visible) => {
        shown[i] = visible; stale = true;
        if (far || slots[i] < 0) return;
        for (const { local, close } of parts) {
            close.setMatrixAt(slots[i], visible ? matrix.multiplyMatrices(matrices[i], local) : NOBODY);
            close.instanceMatrix.needsUpdate = true;
        }
    };
    /** Moves one copy, for as long as it is needed: the next `look` puts it into the picture. */
    group.setCopyPlace = (i, place) => {
        matrices[i].copy(place); places[i].copy(whole).applyMatrix4(place); stale = true;
    };
    /** Hides the copies whose place `gone` answers true for. */
    group.hideWhere = (gone) => { places.forEach((place, i) => { if (shown[i] && gone(place.center)) group.setCopyVisible(i, false); }); };
    group.look = (camera) => {
        eye.setFromMatrixPosition(camera.matrixWorld);
        facing.set(0, 0, -1).transformDirection(camera.matrixWorld);
        if (!stale && eye.distanceTo(lastEye) < MOVED && facing.dot(lastFacing) > TURNED && lastLens.equals(camera.projectionMatrix)) return;
        stale = false; lastEye.copy(eye); lastFacing.copy(facing); lastLens.copy(camera.projectionMatrix);
        frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        fill((i) => {
            if (!shown[i]) return false;
            ball.copy(places[i]);
            ball.radius += MARGIN;
            return frustum.intersectsSphere(ball);
        });
    };
    return group;
}

/** Free the instance buffers but keep the shared geometry and materials. */
export function dropInstances(group) {
    if (!group) return;
    group.removeFromParent();
    group.traverse((node) => { if (node.isInstancedMesh) node.dispose(); });
}
