import * as THREE from 'three';
import { loadScenery } from '../core/modelLoader.js';
import { PLAY_RADIUS } from '../core/worldBounds.js';
import { applyTerrainPose } from '../core/collision.js';
import { simplifyModel } from '../core/simplifyModel.js';
import { instanceModel } from './instances.js';
import { pathAmount } from './farmPlan.js';

let thin = null;
const FLOWER_MODEL = '/models/purple_flower_patch.glb';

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
                    // One patch has 12,000 triangles, far more than its size on screen can show.
                    thin ??= simplifyModel(gltf.scene, { keep: 0.2, error: 0.1, normals: 0.3 });
                    const template = await thin;
                    if (token?.cancelled) return;
                    const base = template.clone(true);
                    base.position.set(0, 0, 0); base.quaternion.identity(); base.scale.setScalar(1);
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
                    // Grouped by area, so patches behind the camera are skipped.
                    const areas = new Map(), side = (playLimit * 2) / 3;
                    for (const place of matrices) {
                        const key = [12, 14].map((i) => Math.floor((place.elements[i] + playLimit) / side)).join();
                        if (!areas.has(key)) areas.set(key, []);
                        areas.get(key).push(place);
                    }
                    for (const places of areas.values()) group.add(instanceModel(base, places, { receiveShadow: true }));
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
