// Chapter III of GATO_RATO_STORY.md without a scene: when the Royal Guard marches, what a poster is worth and what the Crown
// takes from a cat that it catches.

/** So many seals make the cat Public Enemy No. 1. */
export const WANTED_SEALS = 4;
export const POSTERS = 4, POSTER_MARKS = 150, SWEEP_MARKS = 600, GUARD_MARKS = 300;
/** Seconds a patrol stays in the yard. It never leaves in the middle of a chase. */
export const PATROL_SECONDS = 70;

/** A tenth of what is in the pockets, within reason. Nobody is fined for having nothing. */
export const fineOf = pocket => pocket > 0 ? Math.min(pocket, 500, Math.max(50, Math.floor(pocket * 0.1))) : 0;
/** The Crown sends more of them once all six seals are gone. */
export const guardCount = seals => seals >= 6 ? 4 : 3;

/**
 * The clock of the Royal Guard. Every poster that is torn down delays the next patrol, and without posters nobody comes
 * until sunrise, when new ones are put up. `update` answers 'march', 'leave', 'posters' or null.
 */
export function createCrownWatch(random = Math.random) {
    let torn, wait, left, dark;
    const pause = () => 75 + random() * 35 + torn * 25;
    function reset() { torn = left = 0; dark = false; wait = 35 + random() * 20; }
    reset();
    return {
        reset,
        update(dt, { night = 0, calm = true, hunting = false }) {
            if (night > 0.75) dark = true;
            else if (dark && night < 0.35) {
                dark = false;
                if (torn) { torn = 0; wait = Math.max(wait, 30); return 'posters'; }
            }
            if (left > 0) {
                if (hunting || (left -= dt) > 0) return null;
                left = 0; wait = pause();
                return 'leave';
            }
            if (torn >= POSTERS || !calm || (wait -= dt) > 0) return null;
            left = PATROL_SECONDS;
            return 'march';
        },
        /** Marks for one more poster, with the bonus for the last. */
        tear() {
            if (torn >= POSTERS) return 0;
            torn++; wait += 20;
            return POSTER_MARKS + (torn === POSTERS ? SWEEP_MARKS : 0);
        },
        /** The patrol is over early: everybody was caught, or something bigger came. */
        stop() { if (left > 0) { left = 0; wait = pause() + 30; } },
        /** No room to march, or a test that cannot wait. */
        hurry(seconds = 2) { left = 0; wait = seconds; },
        get torn() { return torn; }, get swept() { return torn >= POSTERS; }, get marching() { return left > 0; }, get wait() { return wait; }
    };
}

/** The place of guard `i` behind a leader who looks along `yaw`: two and two, the banner in front. */
export function rank(leader, yaw, i) {
    if (!i) return { x: leader.x, z: leader.z };
    const row = Math.ceil(i / 2) * 1.15, side = (i % 2 ? -1 : 1) * 0.55;
    return { x: leader.x - Math.sin(yaw) * row + Math.cos(yaw) * side, z: leader.z - Math.cos(yaw) * row - Math.sin(yaw) * side };
}
