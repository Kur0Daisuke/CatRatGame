import { loadBushes } from './environment.js';
import { buildBorderFences } from './fences.js';
import { scatterFlowers } from './flowers.js';
import { buildWorldBackdrop } from './backdrop.js';
import { spawnWaterPuddles } from './puddles.js';
import { loadTrees } from './trees.js';
import { createSkyClouds } from './clouds.js';
import { dropInstances } from './instances.js';

function dropGroup(group) {
    if (!group) return;
    group.removeFromParent();
    // Generated meshes can share resources within a group. Release each once.
    const resources = new Set();
    group.traverse((node) => {
        if (node.isInstancedMesh) resources.add(node);
        if (node.geometry) resources.add(node.geometry);
        if (!node.material) return;
        for (const material of [node.material].flat()) {
            resources.add(material);
            for (const value of Object.values(material)) {
                if (value?.isTexture && !value.userData.sharedSurface) resources.add(value);
            }
        }
    });
    for (const resource of resources) resource.dispose();
}

/**
 * Build the yard, or replace an existing one. Bushes, trees, puddles, flowers,
 * fences, and the outer hills are new. Clouds stay, since the sky owns them.
 * Array holders are reused so systems that already point at them keep working.
 */
export function loadWorld(scene, terrain, world = null) {
    const target = world ?? { bushes: [], puddles: [], trees: [] };
    if (target.token) {
        target.token.cancelled = true;
        target.token.finish?.();
    }
    // Detach shared model instances. Only generated groups own their GPU resources.
    dropInstances(target.bushGroup);
    target.treeGroup?.removeFromParent();
    dropInstances(target.flowerGroup);
    dropGroup(target.puddleGroup);
    dropGroup(target.fenceGroup);
    dropGroup(target.backdropGroup);
    target.bushes.length = 0;
    target.puddles.length = 0;
    target.trees.length = 0;

    let resolveReady = () => {};
    target.ready = new Promise((resolve) => {
        resolveReady = resolve;
    });
    const token = {
        cancelled: false,
        settled: false,
        left: 3,
        finish() {
            if (this.settled) return;
            this.settled = true;
            this.cancelled = true;
            resolveReady();
        },
        pieceDone() {
            if (this.cancelled || this.settled) return;
            this.left -= 1;
            if (this.left > 0) return;
            this.settled = true;
            resolveReady();
            target.onReady?.();
        }
    };
    target.token = token;

    target.puddleGroup = spawnWaterPuddles(scene, terrain, 24, target.puddles);
    target.bushGroup = loadBushes(scene, terrain, target.puddles, target.bushes, target.token, (model) => { target.bushModel = model; });
    target.treeGroup = loadTrees(scene, terrain, target.puddles, target.trees, target.token);
    target.fenceGroup = buildBorderFences(scene, terrain);
    target.flowerGroup = scatterFlowers(scene, terrain, 140, target.token);
    target.backdropGroup = buildWorldBackdrop(scene, terrain);
    target.clouds = target.clouds ?? createSkyClouds(scene);
    return target;
}
