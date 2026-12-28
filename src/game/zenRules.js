const STORAGE_KEY = 'catrat-zen-unlocked';

export function isZenUnlocked() {
    try {
        return localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
        return false;
    }
}

export function unlockZen() {
    try {
        localStorage.setItem(STORAGE_KEY, '1');
    } catch {
        /* private mode */
    }
}

/** The portal is open in every hunt until Zen is unlocked. */
export const portalOpens = (mode, unlocked = false) => mode === 'hunt' && !unlocked;

/**
 * Finds a place for the portal: clear, level and in front of the cat when it lands in the `center`. `yaw` is the direction
 * from the cat to its camera. The result also holds the `yaw` that turns the portal towards the cat.
 */
export function portalSpot({ yaw = 0, center, limit, isClear, height, random = Math.random }) {
    let best = null, least = Infinity;
    for (let i = 0; i < 160; i++) {
        // In view first. If the garden is too full there, look further around.
        if (i === 90 && best) break;
        const near = i < 90, angle = yaw + Math.PI + (random() - 0.5) * (near ? 0.8 : 6.28), far = 6.5 + random() * (near ? 5 : 11);
        const x = center.x + Math.sin(angle) * far, z = center.z + Math.cos(angle) * far;
        const face = angle + Math.PI, front = { x: x + Math.sin(face) * 2.6, z: z + Math.cos(face) * 2.6 };
        if (Math.hypot(x, z) >= limit || !isClear({ x, z }) || !isClear(front)) continue;
        const y = height(x, z);
        let bumps = Math.abs(height(front.x, front.z) - y);
        for (let k = 0; k < 8; k++) bumps = Math.max(bumps, Math.abs(height(x + Math.sin(k * Math.PI / 4), z + Math.cos(k * Math.PI / 4)) - y));
        if (bumps < least) { best = { x, z, yaw: face }; least = bumps; }
        if (bumps < 0.06) break;
    }
    return best ?? { x: center.x - Math.sin(yaw) * 8, z: center.z - Math.cos(yaw) * 8, yaw };
}

/** Points for a catch in Zen. The HUD and the board use this total. */
export const ZEN_MARKS = {
    dumb: 100,
    scout: 200,
    pouncer: 300
};

export function zenMarkForKind(kind) {
    return ZEN_MARKS[kind] ?? ZEN_MARKS.dumb;
}

/** Zen has no finish line. Lives are the only way out. */
export function huntEndsOnCatchCount({ mode = 'hunt', caught = 0, goal = 25 } = {}) {
    if (mode === 'zen') return false;
    return caught >= goal;
}

export const CATCHES_PER_HEART = 10;

export function advanceZenRecovery(progress, lives, maxLives) {
    const next = (progress + 1) % CATCHES_PER_HEART;
    return { progress: next, lives: next === 0 ? Math.min(lives + 1, maxLives) : lives };
}
