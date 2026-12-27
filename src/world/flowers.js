import * as THREE from 'three';
import { loadScenery } from '../core/modelLoader.js';
import { PLAY_RADIUS } from '../core/worldBounds.js';
import { applyTerrainPose } from '../core/collision.js';
import { simplifyModel, thinScene } from '../core/simplifyModel.js';
import { instanceModel } from './instances.js';
import { pathAmount } from './farmPlan.js';

let thin = null, faint = null;
const FLOWER_MODEL = '/models/purple_flower_patch.glb';

function ownGeometry(model) {
    const copy = model.clone(true);
    copy.traverse((node) => { if (node.isMesh) node.geometry = node.geometry.clone(); });
    return copy;
}
function resetPose(model) {
    model.position.set(0, 0, 0); model.quaternion.identity(); model.scale.setScalar(1);
    return model;
}

export function scatterFlowers(scene, terrain, count = 140, token = null) {
    const group = new THREE.Group();
    group.name = 'flowers';
    scene.add(group);

    loadScenery(
        FLOWER_MODEL,
        (gltf) => {
            void (async () => {
                try {
                    if (token?.cancelled) return;
                    thin ??= thinScene(gltf, 'purple_flower_patch.glb');
                    const template = await thin;
                    // Farther away, and in the shadows, the patch is a hand's breadth of pixels.
                    faint ??= simplifyModel(ownGeometry(template), { keep: 0.22, error: 0.2, normals: 0.2 });
                    const far = resetPose((await faint).clone(true));
                    if (token?.cancelled) return;
                    const base = resetPose(template.clone(true));
                    const flower = new THREE.Object3D(), matrices = [];

                    const playLimit = PLAY_RADIUS - 2.5;
                    let placed = 0;
                    let attempts = 0;

                    while (placed < count && attempts < count * 20) {
                        if (token?.cancelled) return;
                        attempts++;
                        const x = (Math.random() * 2 - 1) * playLimit;
                        const z = (Math.random() * 2 - 1) * playLimit;
                        if (Math.hypot(x, z) > playLimit || pathAmount(x, z) > .1) continue;

                        const y = terrain.getHeightAt(x, z);
                        if (y < 0.35) continue;

                        const slope = Math.abs(terrain.getHeightAt(x + 0.3, z) - terrain.getHeightAt(x - 0.3, z));
                        if (slope > 0.42) continue;

                        const scale = 0.35 + Math.random() * 0.45;
                        flower.scale.setScalar(scale);
                        const flowerYaw = Math.random() * Math.PI * 2;
                        flower.position.set(x, 0, z);
                        applyTerrainPose(flower, flowerYaw, 0);
                        flower.updateMatrix();
                        matrices.push(flower.matrix.clone());
                        placed++;
                        if (placed % 28 === 0) {
                            await new Promise((resolve) => setTimeout(resolve, 0));
                        }
                    }
                    if (token?.cancelled) return;
                    group.add(instanceModel(base, matrices, { receiveShadow: true, far, near: 11 }));
                } finally {
                    token?.pieceDone?.();
                }
            })();
        },
        (err) => {
            console.error('Flower model load failed:', err);
            token?.pieceDone?.();
        }
    );

    return group;
}
