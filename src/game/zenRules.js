const STORAGE_KEY = 'catrat-zen-unlocked';

const MISSES_KEY = 'catrat-door-misses';

/** Chance a quiet door appears in the first normal hunt. Each hunt without one adds a quarter. */
export const PORTAL_CHANCE = 0.5;
export const portalChance = (misses = 0) => Math.min(1, PORTAL_CHANCE + 0.25 * misses);

/** Hunts in a row without a door, kept between visits. */
export function doorMisses() {
    try {
        return Math.max(0, Number(localStorage.getItem(MISSES_KEY)) || 0);
    } catch {
        return 0;
    }
}

export function setDoorMisses(count) {
    try {
        localStorage.setItem(MISSES_KEY, String(count));
    } catch {
        /* private mode */
    }
}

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

/**
 * The door only shows up in the main hunt, and only while Zen is still a secret.
 * `roll` is 0..1. `force` is the dev `?portal` switch.
 */
export function shouldOfferPortal({ unlocked = false, mode = 'hunt', roll = 1, misses = 0, force = false } = {}) {
    if (mode === 'zen') return false;
    if (force) return true;
    if (unlocked) return false;
    return roll < portalChance(misses);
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
