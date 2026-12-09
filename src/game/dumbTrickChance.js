/** Rare at the start of a hunt, higher once more rats have been caught. */
const DUMB_TRICK_BASE = 0.02;
const DUMB_TRICK_AT_GOAL = 0.24;

export function dumbTrickChance(ratsCaught, ratsToWin = 25) {
    const caught = Math.max(0, Number(ratsCaught) || 0);
    const span = Math.max(1, ratsToWin);
    const t = Math.min(1, caught / span);
    return DUMB_TRICK_BASE + (DUMB_TRICK_AT_GOAL - DUMB_TRICK_BASE) * t;
}

/**
 * @param {number} ratsCaught
 * @param {() => number} [rng]
 * @returns {'pine' | 'flash' | null}
 */
export function rollDumbTrick(ratsCaught, rng = Math.random, ratsToWin = 25) {
    if (rng() >= dumbTrickChance(ratsCaught, ratsToWin)) return null;
    return 'pine';
}

// To test the rollDumbTrick function, you can call it with different numbers of rats caught and a custom RNG if needed.
// export function rollDumbTrick() {
//     return 'pine'; // 'flash' or 'pine' 
// }