import { PLAY_RADIUS } from '../core/worldBounds.js';
import { clampPositionToArena, deflectDirFromArenaEdge } from '../core/collision.js';

export function moveRatOnGround(rat, dirX, dirZ, speed, delta) {
    const pos = rat.ratContainer.position;
    const deflected = deflectDirFromArenaEdge(pos.x, pos.z, dirX, dirZ);
    pos.x += deflected.x * speed * delta;
    pos.z += deflected.z * speed * delta;
    clampPositionToArena(pos);
}

// Bend outward runs into a consistent arc, then cut back into open ground.
// The arena disk is centred at (0, 0), separate from the player's spawn.
export function steerEscape(pos, dir, side) {
    const radius = Math.hypot(pos.x, pos.z);
    const weight = Math.min(1, (radius - (PLAY_RADIUS - 11)) / 6);
    if (weight <= 0) return dir;
    const nx = pos.x / radius, nz = pos.z / radius;
    const radial = dir.x * nx + dir.z * nz;
    if (radial <= -0.55) return dir;
    const tangent = dir.z * nx - dir.x * nz;
    const sign = Math.abs(tangent) > 0.1 ? Math.sign(tangent) : side;
    const inward = radial - (radial + 0.55) * weight;
    const across = tangent * (1 - weight) + sign * weight;
    return dir.set(nx * inward - nz * across, 0, nz * inward + nx * across).normalize();
}
