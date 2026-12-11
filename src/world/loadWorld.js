import { loadBushes } from './environment.js';
import { buildBorderFences } from './fences.js';
import { scatterFlowers } from './flowers.js';
import { buildWorldBackdrop } from './backdrop.js';
import { spawnWaterPuddles } from './puddles.js';
import { loadTrees } from './trees.js';
import { createSkyClouds } from './clouds.js';

function dropGroup(group) {
    group?.removeFromParent();
}

/**
 * Build the yard, or replace an existing one. Bushes, trees, puddles, flowers,
 * fences, and the outer hills are new. Clouds stay, since the sky owns them.
 * Array holders are reused so systems that already point at them keep working.
 */
export function loadWorld(scene, terrain, world = null) {
    const target = world ?? { bushes: [], puddles: [], trees: [] };
    if (target.token) target.token.cancelled = true;
    dropGroup(target.bushGroup);
    dropGroup(target.treeGroup);
    dropGroup(target.puddleGroup);
    dropGroup(target.flowerGroup);
    dropGroup(target.fenceGroup);
    dropGroup(target.backdropGroup);
    target.bushes.length = 0;
    target.puddles.length = 0;
    target.trees.length = 0;
    target.token = { cancelled: false, onReady: () => target.onReady?.() };

    target.puddleGroup = spawnWaterPuddles(scene, terrain, 24, target.puddles);
    target.bushGroup = loadBushes(scene, terrain, target.puddles, target.bushes, target.token);
    target.treeGroup = loadTrees(scene, terrain, target.puddles, target.trees, target.token);
    target.fenceGroup = buildBorderFences(scene, terrain);
    target.flowerGroup = scatterFlowers(scene, terrain);
    target.backdropGroup = buildWorldBackdrop(scene, terrain);
    target.clouds = target.clouds ?? createSkyClouds(scene);
    return target;
}
