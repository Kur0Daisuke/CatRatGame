import { PLAY_RADIUS } from '../core/worldBounds.js';

/** Hunt and Zen stay dog-free until this many rats are caught. */
export const DOG_ARRIVAL_CATCHES = 3;
/** Arrival spawn sits farther out than the old 21–26 patrol start. */
export const DOG_ARRIVAL_RANGE_MIN = 32;
export const DOG_ARRIVAL_RANGE_MAX = 38;

/** Pick a landing farther from the cat, still inside the play disk. */
export function farPatrolStart(catX, catZ, rng = Math.random) {
    const limit = PLAY_RADIUS - 3.2;
    let best = { x: catX, z: catZ };
    let bestDist = -1;
    for (let i = 0; i < 18; i++) {
        const angle = rng() * Math.PI * 2;
        const range = DOG_ARRIVAL_RANGE_MIN + rng() * (DOG_ARRIVAL_RANGE_MAX - DOG_ARRIVAL_RANGE_MIN);
        let x = catX + Math.cos(angle) * range;
        let z = catZ + Math.sin(angle) * range;
        const fromOrigin = Math.hypot(x, z);
        if (fromOrigin > limit && fromOrigin > 1e-6) {
            x = (x / fromOrigin) * limit;
            z = (z / fromOrigin) * limit;
        }
        const dist = Math.hypot(x - catX, z - catZ);
        if (dist > bestDist) {
            bestDist = dist;
            best = { x, z };
        }
        if (dist >= DOG_ARRIVAL_RANGE_MIN) return { x, z };
    }
    return best;
}
