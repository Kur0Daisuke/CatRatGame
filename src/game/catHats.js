import { ringLight } from './ringLight.js';
import * as THREE from 'three';
import { ModelLoader } from '../core/modelLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { equippedHatId } from './wardrobe.js';
import { hatModels } from './hatModels.js';
import { catCollar } from './catCollar.js';
import { catGloves } from './boxingGloves.js';
import { alchemistKit } from './alchemist.js';

const BUTT_CHANCE = 0.12;

const HAT_URL = {
    thief: '/models/thief_hat.glb',
    tophat: '/models/top_hat.glb',
    fisher: '/models/fishermans_hat.glb',
    christmas: '/models/christmass_hat.glb',
    wizard: '/models/black_wizard_hat.glb'
};

/** Brim width relative to the cat's body. Wide brims are meant to stick out. */
const BRIM_FIT = { velvet:1.08, jade:1.08, royal:.62, protector:.5, propeller: .74, fedora: 1.08, don: 1.08, crown: .66, visor:.93,aces:.78, thief: .81, graduate: 1.02, helmet: .92, racer: .96, hood: .9, antenna: 1.42, tophat: 0.72, fisher: 1.02, christmas: 0.88, wizard: 1.05 };

const templates = new Map();

// Tailored to the cat's body and exported in its mesh space, so these need no seating.
const FITTED_URL = '/models/cat-fight-gear.glb';
const FITTED = new Set(['headband', 'belt']);
let fittedGear = null;

function loadFitted(id) {
    fittedGear ??= new ModelLoader().loadAsync(FITTED_URL).then(({ scene }) => {
        scene.traverse((child) => {
            if (!child.isMesh) return;
            child.castShadow = true;
            if (child.material.metalness > 0.1 || child.material.metalnessMap) {
                child.material.envMap = ringLight();
                child.material.envMapIntensity = 1.8;
            }
        });
        return scene;
    }).catch((error) => {
        fittedGear = null;
        throw error;
    });
    return fittedGear.then((scene) => scene.getObjectByName(id));
}

function loadTemplate(id) {
    if (FITTED.has(id)) return loadFitted(id);
    if (id === 'collar' || id === 'gloves' || id === 'alchemist') return Promise.resolve(null);
    if (hatModels[id] && !templates.has(id)) templates.set(id, Promise.resolve(hatModels[id]()));
    if (!templates.has(id)) {
        const pending = new ModelLoader().loadAsync(HAT_URL[id]).then(({ scene }) => {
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

export function bodyMesh(model) {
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
 * Mesh-local points to the cat model's local space, with the cat's world yaw and tilt removed.
 * Fitting in this space keeps the hat on the head when the cat is turned or standing on a slope.
 */
function meshToModel(model, mesh) {
    model.updateWorldMatrix(true, true);
    const invModel = new THREE.Matrix4().copy(model.matrixWorld).invert();
    return new THREE.Matrix4().multiplyMatrices(invModel, mesh.matrixWorld);
}

export function boundsInModel(model, mesh) {
    const toModel = meshToModel(model, mesh);
    const position = mesh.geometry.getAttribute('position');
    const box = new THREE.Box3();
    const corner = new THREE.Vector3();
    // Rest-pose vertices only. The geometry box is inflated by morph extremes.
    for (let i = 0; i < position.count; i++) {
        mesh.getVertexPosition(i, corner);
        box.expandByPoint(corner.applyMatrix4(toModel));
    }
    return { box, toModel };
}

/**
 * Moves the hat so the brim sits on `localAnchor` in the body mesh's space.
 * Measured on an unrotated holder so the cat's current pose cannot shift the brim.
 */
function seatBrim(mesh, hat, localAnchor, brimHeight) {
    const holder = new THREE.Group();
    holder.add(hat);
    holder.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(hat, true);
    const brim = new THREE.Vector3(
        (box.min.x + box.max.x) * 0.5,
        box.min.y,
        (box.min.z + box.max.z) * 0.5
    );
    if (brimHeight !== undefined) brim.set(0, brimHeight, 0).multiply(hat.scale).applyQuaternion(hat.quaternion);
    hat.position.copy(localAnchor).sub(brim);
    mesh.add(hat);
}

let hatSerial = 0;

/**
 * Puts the equipped hat on this cat. A small roll parks it on the rump instead of the head.
 * @param {THREE.Object3D | null} model
 * @param {{ roll?: boolean, butt?: boolean | null, wear?: string | null }} [options] `wear` tries on a hat that is not equipped.
 * @returns {Promise<void>}
 */
export function applyEquippedHat(model, { roll = true, butt = null, wear = null } = {}) {
    if (!model) return Promise.resolve(false);
    const req = ++hatSerial;
    model.userData.hatReq = req;
    model.userData.alchemy=false;
    const previous = model.getObjectByName('cat-hat');
    if (previous) previous.removeFromParent();
    const id = wear ?? equippedHatId();
    if (!id || (id !== 'collar' && id !== 'gloves' && id !== 'alchemist' && !hatModels[id] && !FITTED.has(id) && !HAT_URL[id])) return Promise.resolve(true);

    return loadTemplate(id).then((template) => {
        if (model.userData.hatReq !== req || (wear ?? equippedHatId()) !== id) return false;
        const mesh = bodyMesh(model);
        if (!mesh?.geometry) return;
        if (FITTED.has(id)) {
            const gear = template.clone();
            gear.name = 'cat-hat';
            mesh.add(gear);
            return true;
        }
        // Worn on the paws and on the back, so these never meet a hat or the collar.
        if (id === 'gloves' || id === 'alchemist') {
            model.userData.alchemy = id === 'alchemist';
            mesh.add(id === 'gloves' ? catGloves(mesh) : alchemistKit(mesh));
            return true;
        }
        const { box, toModel } = boundsInModel(model, mesh);
        if (box.isEmpty()) return;
        if (id === 'collar') {
            const gear = catCollar(mesh, box, toModel);
            gear.name = 'cat-hat';
            mesh.add(gear);
            return true;
        }
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const toMesh = new THREE.Matrix4().copy(toModel).invert();
        const relScale = new THREE.Vector3();
        toModel.decompose(new THREE.Vector3(), new THREE.Quaternion(), relScale);
        const unit = Math.max(Math.abs(relScale.x), Math.abs(relScale.y), Math.abs(relScale.z), 0.0001);

        const hat = cloneSkinned(template);
        hat.name = 'cat-hat';
        const span = nativeSize(template);
        const nativeBrim = Math.max(span.x, span.z, 0.0001);
        const target = Math.min(size.x, size.z) * (BRIM_FIT[id] || 0.8);
        hat.scale.setScalar(THREE.MathUtils.clamp(target / (nativeBrim * unit), 0.02, 400));

        const onButt = butt == null ? id !== 'thief' && !hatModels[id] && roll && Math.random() < BUTT_CHANCE : butt;
        hat.userData.butt = onButt;
        const anchor = new THREE.Vector3();
        const up = new THREE.Vector3(0, 1, 0);
        if (onButt) {
            up.set(0, 1, -0.35).normalize();
            anchor.set(center.x, box.max.y - size.y * 0.34, box.min.z + size.z * 0.4);
        } else if (id === 'thief') {
            // The knitted cap has a sloping cuff. Pull its front down over the ears.
            up.set(0, 1, .16).normalize();
            anchor.set(center.x, box.max.y - size.y * .27, box.max.z - size.z * .13);
        } else {
            // Sit the brim on the skull, a little toward the nose and the cat's right.
            anchor.set(
                center.x + size.x * 0.02,
                box.max.y - size.y * 0.175,
                box.max.z - size.z * 0.1
            );
        }
        hat.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up.transformDirection(toMesh));
        anchor.applyMatrix4(toMesh);
        seatBrim(mesh, hat, anchor, template.userData.brim);
        return true;
    }).catch((error) => {
        console.error('Could not load hat', error);
    });
}
