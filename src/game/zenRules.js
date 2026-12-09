const STORAGE_KEY = 'catrat-zen-unlocked';

/** Chance a quiet door appears during a normal hunt, until someone steps through. */
export const PORTAL_CHANCE = 0.24;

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
export function shouldOfferPortal({ unlocked = false, mode = 'hunt', roll = 1, force = false } = {}) {
    if (mode === 'zen') return false;
    if (force) return true;
    if (unlocked) return false;
    return roll < PORTAL_CHANCE;
}

/** Zen has no finish line. Lives are the only way out. */
export function huntEndsOnCatchCount({ mode = 'hunt', caught = 0, goal = 25 } = {}) {
    if (mode === 'zen') return false;
    return caught >= goal;
}
