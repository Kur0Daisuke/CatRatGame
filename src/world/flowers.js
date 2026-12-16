import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PLAY_RADIUS } from '../core/worldBounds.js';
import { applyTerrainPose } from '../core/collision.js';

const FLOWER_MODEL = '/models/purple_flower_patch.glb';

export function scatterFlowers(scene, terrain, count = 140, token = null) {
    const group = new THREE.Group();
    group.name = 'flowers';
    scene.add(group);

    const loader = new GLTFLoader();
    loader.load(
        FLOWER_MODEL,
        (gltf) => {
            void (async () => {
                try {
                    if (token?.cancelled) return;
                    const template = gltf.scene;
                    template.traverse((child) => {
                        if (child.isMesh) {
                            child.castShadow = true;
                            child.receiveShadow = true;
                        }
                    });

                    const playLimit = PLAY_RADIUS - 2.5;
                    let placed = 0;
                    let attempts = 0;

                    while (placed < count && attempts < count * 20) {
                        if (token?.cancelled) return;
                        attempts++;
                        const x = (Math.random() * 2 - 1) * playLimit;
                        const z = (Math.random() * 2 - 1) * playLimit;
                        if (Math.hypot(x, z) > playLimit) continue;

                        const y = terrain.getHeightAt(x, z);
                        if (y < 0.35) continue;

                        const slope = Math.abs(terrain.getHeightAt(x + 0.3, z) - terrain.getHeightAt(x - 0.3, z));
                        if (slope > 0.42) continue;

                        const flower = template.clone(true);
                        const scale = 0.35 + Math.random() * 0.45;
                        flower.scale.setScalar(scale);
                        const flowerYaw = Math.random() * Math.PI * 2;
                        flower.position.set(x, 0, z);
                        applyTerrainPose(flower, flowerYaw, 0);
                        group.add(flower);
                        placed++;
                        if (placed % 28 === 0) {
                            await new Promise((resolve) => setTimeout(resolve, 0));
                        }
                    }
                } finally {
                    token?.pieceDone?.();
                }
            })();
        },
        undefined,
        (err) => {
            console.error('Flower model load failed:', err);
            token?.pieceDone?.();
        }
    );

    return group;
}
