import { FENCE_RADIUS } from '../core/worldBounds.js';

/** Where everything on Nine Lives Farm stands. The yard's middle is (0, 0) and -z is north. */
export const HOUSE = { x: 21, z: -58, r: 8, yaw: -.3 };
export const BARN = { x: -13, z: -59, r: 7, yaw: .22 };
export const TOWER = { x: -21, z: 53, r: 3, yaw: .6 };
export const PUMP = { x: 40, z: -40, r: 3, yaw: .7 };
export const GATE = { x: 6, z: -Math.sqrt(FENCE_RADIUS ** 2 - 36) };
export const CROP_CIRCLE = { x: -65, z: 3, r: 11.5 };
export const CORN = { from: Math.PI * .8, to: Math.PI * 1.24, inner: FENCE_RADIUS + 2.2, outer: 77 };

/** Set pieces in the strip between the cat's limit and the fence, so nothing blocks play. */
export const SPOTS = {
    truck: at(-110, 42.9, 2.6), woodpile: at(-68, 42.9, 1.9), pumpkins: at(122, 42.9, 2.7),
    laundry: at(28, 43.2, 2.8), hives: at(62, 42.9, 1.7), doghouse: at(-28, 42.9, 1.6), bales: at(-134, 42.9, 2.2)
};
/** The door of the Rat Kingdom comes out of the lawn here, in every garden. It faces the middle of the yard. */
export const KINGDOM_GATE = { x: 20.3, z: 26, yaw: Math.atan2(-20.3, -26) };
/** The clearing in front of it. No tree, bush, pond, stone or house may stand there, whether the door is open or not. */
export function inGateClearing(x, z, margin = 0) {
    const s = Math.sin(KINGDOM_GATE.yaw), c = Math.cos(KINGDOM_GATE.yaw), dx = x - KINGDOM_GATE.x, dz = z - KINGDOM_GATE.z;
    const front = dx * s + dz * c, side = Math.abs(dx * c - dz * s);
    return Math.hypot(dx, dz) < 3.6 + margin || (front > 0 && front < 7.5 + margin && side < 2.7 + margin);
}
export const SUNFLOWERS = { from: 78 * Math.PI / 180, to: 108 * Math.PI / 180, r: FENCE_RADIUS - 1.6 };

function at(degrees, r, size) {
    const a = degrees * Math.PI / 180;
    // `yaw` turns local +z toward the middle of the yard.
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, r: size, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)) };
}

const PATHS = [
    [[GATE.x, GATE.z], [9, -34], [4, -20], [10, -4], [15, 15]],
    [[7, -33], [-5, -38.5], [SPOTS.truck.x, SPOTS.truck.z]],
    [[15, 15], [25, 20], [SPOTS.laundry.x, SPOTS.laundry.z]]
];

function toSegment(x, z, [ax, az], [bx, bz]) {
    const dx = bx - ax, dz = bz - az;
    const u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * u, z - az - dz * u);
}

/** 0 on grass, 1 in the middle of a worn track. */
export function pathAmount(x, z) {
    let near = 9;
    for (const path of PATHS) for (let i = 1; i < path.length; i++) near = Math.min(near, toSegment(x, z, path[i - 1], path[i]));
    const wobble = .3 * Math.sin(x * .9 + z * .4) + .2 * Math.sin(z * 1.7 - x);
    return Math.min(1, Math.max(0, (1.75 + wobble - near) / .9));
}

/** Keep scattered bushes, flowers and hills out of the set pieces. */
export function isFarmSpot(x, z, margin = 0) {
    for (const spot of [...Object.values(SPOTS), HOUSE, BARN, TOWER, PUMP]) if (Math.hypot(x - spot.x, z - spot.z) < spot.r + margin) return true;
    if (Math.hypot(x - GATE.x, z - GATE.z) < 3.4 + margin || inGateClearing(x, z, margin)) return true;
    const a = (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2), r = Math.hypot(x, z);
    return (a > CORN.from && a < CORN.to && r > CORN.inner && r < CORN.outer) || (a > SUNFLOWERS.from && a < SUNFLOWERS.to && Math.abs(r - SUNFLOWERS.r) < 1 + margin);
}

/** True where the corn lies flat. After the Harvester has been beaten, the circle turns into a cat. */
export function isFlattened(x, z, cat = false) {
    // Read from the yard: `up` points away from the fence.
    const up = (CROP_CIRCLE.x - x) / CROP_CIRCLE.r, side = (z - CROP_CIRCLE.z) / CROP_CIRCLE.r, d = Math.hypot(up, side);
    if (!cat) return Math.abs(d - .92) < .1 || Math.abs(d - .58) < .09 || d < .2 || (d < .92 && Math.abs(side) < .07);
    const s = Math.abs(side), face = Math.hypot((up + .15) / 1.12, side);
    const ear = up > .2 && up < 1.24 - Math.abs(s - .5) * 3.1;
    const eye = Math.hypot(up - .02, s - .3) < .13, nose = Math.hypot(up + .3, side) < .08;
    const whisker = s > .5 && s < 1.15 && (Math.abs(up + .2 - (s - .5) * .25) < .06 || Math.abs(up + .45 + (s - .5) * .25) < .06);
    return ((face < .72 || ear) && !eye && !nose) || (whisker && face >= .72);
}
