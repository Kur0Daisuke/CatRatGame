import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { equippedHatId } from './wardrobe.js';

const BUTT_CHANCE = 0.12;

const HAT_URL = {
    tophat: '/models/top_hat.glb',
    fisher: '/models/fishermans_hat.glb',
    christmas: '/models/christmass_hat.glb',
    wizard: '/models/black_wizard_hat.glb'
};

/** Brim width relative to the cat's body. Wide brims are meant to stick out. */
const BRIM_FIT = { tophat: 0.72, fisher: 1.02, christmas: 0.88, wizard: 1.05 };

const templates = new Map();

function loadTemplate(id) {
    if (!templates.has(id)) {
        const pending = new GLTFLoader().loadAsync(HAT_URL[id]).then(({ scene }) => {
            scene.traverse((child) => {
                if (!child.isMesh) return;
                child.castShadow = true;
                child.frustumCulled = false;
            });
            return scene;
        });
        templates.set(id, pending);
    }
    return templates.get(id);
}

function isHatNode(object) {
    let node = object;
    while (node) {
        if (node.name === 'cat-hat') return true;
        node = node.parent;
    }
    return false;
}

function bodyMesh(model) {
    let best = null;
    let bestVol = -1;
    model.traverse((child) => {
        if (!child.isMesh || isHatNode(child) || !child.geometry) return;
        const box = new THREE.Box3().setFromObject(child, true);
        if (box.isEmpty()) return;
        const size = box.getSize(new THREE.Vector3());
        const vol = size.x * size.y * size.z;
        if (vol > bestVol) {
            bestVol = vol;
            best = child;
        }
    });
    return best;
}

function localDirection(mesh, worldDir) {
    return worldDir.clone().transformDirection(mesh.matrixWorld.clone().invert());
}

function nativeSize(template) {
    const probe = cloneSkinned(template);
    probe.position.set(0, 0, 0);
    probe.quaternion.identity();
    probe.scale.set(1, 1, 1);
    probe.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(probe, true);
    return box.getSize(new THREE.Vector3());
}

/**
 * Moves the hat so the brim sits on `anchor` in world space.
 * The model pivots are not on the brim, so the box is measured after it is parented.
 */
function seatBrim(mesh, hat, anchor) {
    mesh.add(hat);
    mesh.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(hat, true);
    const brim = new THREE.Vector3(
        (box.min.x + box.max.x) * 0.5,
        box.min.y,
        (box.min.z + box.max.z) * 0.5
    );
    const world = new THREE.Vector3();
    hat.getWorldPosition(world);
    world.add(anchor).sub(brim);
    mesh.worldToLocal(world);
    hat.position.copy(world);
}

let hatSerial = 0;

/**
 * Puts the equipped hat on this cat. A small roll parks it on the rump instead of the head.
 * @param {THREE.Object3D | null} model
 * @param {{ roll?: boolean, butt?: boolean | null }} [options]
 * @returns {Promise<void>}
 */
export function applyEquippedHat(model, { roll = true, butt = null } = {}) {
    if (!model) return Promise.resolve(false);
    const req = ++hatSerial;
    model.userData.hatReq = req;
    const previous = model.getObjectByName('cat-hat');
    if (previous) previous.removeFromParent();
    const id = equippedHatId();
    if (!id || !HAT_URL[id]) return Promise.resolve(true);

    return loadTemplate(id).then((template) => {
        if (model.userData.hatReq !== req || equippedHatId() !== id) return false;
        model.updateWorldMatrix(true, true, true);
        const mesh = bodyMesh(model);
        if (!mesh) return;
        const catBox = new THREE.Box3().setFromObject(mesh, true);
        if (catBox.isEmpty()) return;
        const size = catBox.getSize(new THREE.Vector3());
        const center = catBox.getCenter(new THREE.Vector3());

        const hat = cloneSkinned(template);
        hat.name = 'cat-hat';
        const span = nativeSize(template);
        const worldScale = new THREE.Vector3();
        mesh.getWorldScale(worldScale);
        const unit = Math.max(Math.abs(worldScale.x), Math.abs(worldScale.y), Math.abs(worldScale.z), 0.0001);
        const nativeBrim = Math.max(span.x, span.z, 0.0001);
        const target = Math.min(size.x, size.z) * (BRIM_FIT[id] || 0.8);
        hat.scale.setScalar(THREE.MathUtils.clamp(target / (nativeBrim * unit), 0.02, 400));

        const onButt = butt == null ? roll && Math.random() < BUTT_CHANCE : butt;
        hat.userData.butt = onButt;
        const anchor = new THREE.Vector3();
        if (onButt) {
            hat.quaternion.setFromUnitVectors(
                new THREE.Vector3(0, 1, 0),
                localDirection(mesh, new THREE.Vector3(0, 1, -0.35).normalize())
            );
            anchor.set(center.x, catBox.max.y - size.y * 0.34, catBox.min.z + size.z * 0.4);
        } else {
            hat.quaternion.setFromUnitVectors(
                new THREE.Vector3(0, 1, 0),
                localDirection(mesh, new THREE.Vector3(0, 1, 0))
            );
            // Sit the brim on the skull, a little toward the nose and the cat's right.
            anchor.set(
                center.x + size.x * 0.02,
                catBox.max.y - size.y * 0.175,
                catBox.max.z - size.z * 0.1
            );
        }
        seatBrim(mesh, hat, anchor);
        return true;
    }).catch((error) => {
        console.error('Could not load hat', error);
    });
}

/** Copy the live hat, including a butt placement, onto another copy of the cat. */
export function copyHat(from, to) {
    if (!from || !to) return;
    const old = to.getObjectByName('cat-hat');
    if (old) old.removeFromParent();
    const src = from.getObjectByName('cat-hat');
    const mesh = bodyMesh(to);
    if (!src || !mesh) return;
    const hat = cloneSkinned(src);
    mesh.add(hat);
    hat.position.copy(src.position);
    hat.quaternion.copy(src.quaternion);
    hat.scale.copy(src.scale);
    hat.name = 'cat-hat';
}
