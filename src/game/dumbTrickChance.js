/** Rare at the start of a hunt, higher once more rats have been caught. */
const DUMB_TRICK_BASE = 0.02;
const DUMB_TRICK_AT_GOAL = 0.24;
/** Share of tricks that are a flashbang. Pine cone is the rest. */
const FLASH_SHARE_DAY = 0.25;
const FLASH_SHARE_NIGHT = 0.8;
/** Added to the trick roll once the yard is dark, so flashbangs come up in night hunts. */
const NIGHT_TRICK_BONUS = 0.22;

function nightWeight(night = 0) {
    const n = Math.min(1, Math.max(0, Number(night) || 0));
    return Math.min(1, Math.max(0, (n - 0.4) / 0.4));
}

export function dumbTrickChance(ratsCaught, ratsToWin = 25) {
    const caught = Math.max(0, Number(ratsCaught) || 0);
    const span = Math.max(1, ratsToWin);
    const t = Math.min(1, caught / span);
    return DUMB_TRICK_BASE + (DUMB_TRICK_AT_GOAL - DUMB_TRICK_BASE) * t;
}

/**
 * @param {number} ratsCaught
 * @param {() => number} [rng]
 * @param {number} [ratsToWin]
 * @param {number} [night] 0 day, 1 full night
 * @returns {'pine' | 'flash' | null}
 */
export function rollDumbTrick(ratsCaught, rng = Math.random, ratsToWin = 25, night = 0) {
    const weight = nightWeight(night);
    const chance = Math.min(0.6, dumbTrickChance(ratsCaught, ratsToWin) + NIGHT_TRICK_BONUS * weight);
    if (rng() >= chance) return null;
    const flashShare = FLASH_SHARE_DAY + (FLASH_SHARE_NIGHT - FLASH_SHARE_DAY) * weight;
    return rng() < (1 - flashShare) ? 'pine' : 'flash';
}

// To test the rollDumbTrick function, you can call it with different numbers of rats caught and a custom RNG if needed.
// export function rollDumbTrick() {
//     return 'pine'; // 'flash' or 'pine' 
// }