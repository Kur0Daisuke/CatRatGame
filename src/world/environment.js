import * as THREE from 'three';
import { loadScenery } from '../core/modelLoader.js';
import { isInsideYard, randomPointInDisk, YARD_CENTER_X, YARD_CENTER_Z, YARD_SPAWN_RADIUS } from '../core/worldBounds.js';
import { isClearOfPuddles } from './puddles.js';
import { isFarmSpot, pathAmount } from './farmPlan.js';
import { applyTerrainPose } from '../core/collision.js';
import { instanceModel } from './instances.js';

const BUSH_PUDDLE_CLEARANCE = 1.85;
const CAT_LANDING_CLEAR_RADIUS = 11;

export function loadBushes(scene, terrain = null, puddles = [], bushes = [], token = null, onModel = null) {
    const group = new THREE.Group();
    group.name = 'bushes';
    scene.add(group);

    loadScenery('/bush.glb', (gltf) => {
        void (async () => {
            try {
                if (token?.cancelled) return;
                const pose = new THREE.Object3D(), matrices = [];
                const totalBushes = 520;
                const numberOfClusters = 34;
                const clusterSpreadMax = 7.5;

                let copies = null;
                const clusters = [];
                for (let c = 0; c < numberOfClusters; c++) {
                    const center = randomPointInDisk(YARD_SPAWN_RADIUS - clusterSpreadMax - 1);
                    clusters.push({
                        x: YARD_CENTER_X + center.x,
                        z: YARD_CENTER_Z + center.z,
                        spread: 4 + Math.random() * clusterSpreadMax
                    });
                }

                for (let i = 0; i < totalBushes; i++) {
                    if (token?.cancelled) return;
                    let randomPosX = 0;
                    let randomPosZ = 0;
                    let placed = false;

                    for (let attempt = 0; attempt < 20; attempt++) {
                        const cluster = clusters[Math.floor(Math.random() * clusters.length)];
                        const angle = Math.random() * Math.PI * 2;
                        const distance = Math.random() * cluster.spread;
                        randomPosX = cluster.x + Math.cos(angle) * distance;
                        randomPosZ = cluster.z + Math.sin(angle) * distance;
                        const distFromLanding = Math.hypot(
                            randomPosX - YARD_CENTER_X,
                            randomPosZ - YARD_CENTER_Z
                        );
                        if (distFromLanding < CAT_LANDING_CLEAR_RADIUS) continue;
                        if (isInsideYard(randomPosX, randomPosZ) &&
                            !isFarmSpot(randomPosX, randomPosZ, .5) && pathAmount(randomPosX, randomPosZ) < .2 &&
                            isClearOfPuddles(randomPosX, randomPosZ, BUSH_PUDDLE_CLEARANCE, puddles)) {
                            placed = true;
                            break;
                        }
                    }
                    if (!placed) continue;

                    const bushYaw = Math.random() * Math.PI * 2;
                    pose.position.set(randomPosX, 0, randomPosZ);

                    const bushSize = 0.25 + Math.random() * 0.35;
                    pose.scale.setScalar(bushSize);
                    applyTerrainPose(pose, bushYaw, 0);
                    pose.updateMatrix();
                    const slot = matrices.push(pose.matrix.clone()) - 1;

                    const coverRadius = 0.22 + bushSize * 0.32;

                    let visible = true;
                    bushes.push({
                        x: randomPosX,
                        z: randomPosZ,
                        coverRadius,
                        // Cutscenes clear single bushes out of the shot.
                        view: {
                            get visible() { return visible; },
                            set visible(on) {
                                if (on === visible) return;
                                visible = on;
                                copies?.setCopyVisible(slot, on);
                            }
                        }
                    });
                    if ((i + 1) % 24 === 0) {
                        await new Promise((resolve) => setTimeout(resolve, 0));
                    }
                }
                if (token?.cancelled) return;
                const model = gltf.scene.clone();
                model.position.set(0, 0, 0); model.quaternion.identity(); model.scale.setScalar(1);
                model.traverse((child) => { if (child.isMesh) child.castShadow = true; });
                onModel?.(model);
                copies = instanceModel(model, matrices, { split: true });
                group.add(copies);
            } finally {
                token?.pieceDone?.();
            }
        })();
    }, (err) => {
        console.error('bush.glb load failed', err);
        token?.pieceDone?.();
    });

    return group;
}
