// A pot's solid rim is smaller than its foliage. Use the scaled model bounds
// of the clay and stone only. A partially buried rock has less exposed height.
export function setPropBounds(p, bounds) {
    if (!bounds || p.kind === 2) return;
    const height = bounds.height * p.size * p.stretch;
    p.height = Math.max(0, height - p.sink);
    const fraction = height > 0 ? p.height / height : 0;
    const taper = p.kind === 0 && fraction < 0.5 ? Math.sqrt(4 * fraction * (1 - fraction)) : 1;
    p.radius = bounds.radius * p.size * taper;
}

function solid(p) {
    return !p.used && !p.lifting && p.radius > 0 && p.height > 0;
}

// Resolve the horizontal footprint without moving the prop. Preserve tangential
// motion when pushing against an edge, including boosted steps past the centre.
export function resolveGardenContact(pos, radius, props, clearance = 0, oldX = pos.x, oldZ = pos.z) {
    let changed = false;
    for (const p of props) {
        if (!solid(p) || clearance >= p.height) continue;
        const limit = p.radius + radius;
        let dx = pos.x - p.x, dz = pos.z - p.z;
        if (dx*dx + dz*dz >= limit*limit) continue;
        const ox = oldX - p.x, oz = oldZ - p.z;
        const before = ox*ox + oz*oz;
        if (before >= limit*limit - 1e-8 && dx*ox + dz*oz <= 0) {
            dx = ox;
            dz = oz;
        }
        const length = Math.hypot(dx,dz);
        pos.x = p.x + (length > 1e-8 ? dx/length : 1)*limit;
        pos.z = p.z + (length > 1e-8 ? dz/length : 0)*limit;
        changed = true;
    }
    return changed;
}

const POT_LINES = [
    'Why is there a flowerpot out here in the open?',
    'No windowsill? How am I supposed to knock this off?',
    'A perfectly good pot. Wasted on a plant.',
    'I could fit in there. The plant would have to go.',
    'Who left their salad outside?'
];
const STONE_LINES = [
    'I stalked that rock for ten minutes yesterday.',
    'Warm on top. Excellent rock.',
    'For a second there, I thought you were a rat.',
    'You saw nothing, rock.'
];

export function createGardenRemarks(random = Math.random) {
    let nearby = null, lastLine = '', cooldown = 0;
    function approach(pos, props, delta) {
        cooldown = Math.max(0, cooldown - delta);
        if (nearby && solid(nearby) && Math.hypot(pos.x-nearby.x, pos.z-nearby.z) < 2.6) return;
        nearby = null;
        for (const p of props) {
            if (!solid(p)) continue;
            const dx = p.x-pos.x, dz = p.z-pos.z;
            if (dx*dx + dz*dz > 1.6*1.6) continue;
            nearby = p;
            if (cooldown || random() >= (p.kind === 1 ? 0.35 : 0.10)) return;
            const lines = (p.kind === 1 ? POT_LINES : STONE_LINES).filter(line => line !== lastLine);
            lastLine = lines[Math.floor(random()*lines.length)];
            cooldown = 30;
            return lastLine;
        }
    }
    return { approach, reset() { nearby = null; cooldown = 0; } };
}
