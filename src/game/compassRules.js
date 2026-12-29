// Where a sign stands on the compass, and which one says its name. Without a page, so that it can be tested.

/** What the strip shows to each side of the middle, in radians. Everything further round waits at its end. */
export const COMPASS_VIEW = 1.75;
const FACING = .26, NEWS = 4;

/** `x` runs from -1 on the left to 1 on the right. `yaw` is that of the camera behind the cat. */
export function compassPlace(from, to, yaw) {
    const turn = Math.atan2(from.x-to.x,from.z-to.z)-yaw, left = Math.atan2(Math.sin(turn),Math.cos(turn));
    return {x:left ? Math.max(-1,Math.min(1,-left/COMPASS_VIEW)) : 0,behind:Math.abs(left) > COMPASS_VIEW,off:Math.abs(left),far:Math.hypot(from.x-to.x,from.z-to.z)};
}
/** Only one name at a time: what is urgent, then what the cat looks at, then what has just turned up. */
export function compassTalker(signs) {
    const near = (a, b) => a.off-b.off, urgent = signs.filter(s => s.item.urgent).sort(near)[0];
    return urgent ?? signs.filter(s => s.off < FACING).sort(near)[0] ?? signs.filter(s => s.age < NEWS).sort((a, b) => a.age-b.age)[0] ?? null;
}
