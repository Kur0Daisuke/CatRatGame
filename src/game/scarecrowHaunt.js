/** How far from the cat the scarecrow stands each time it is caught out of place. */
/** Cat statues within this many metres of the cat drive the scarecrow off for the night. */
export const STATUE_RANGE = 3.5;
export const HAUNT_STEPS = [17, 12, 8, 5.2];
/** One Zen night in three is a bad one. */
export const NIGHT_CHANCE = 1 / 3;

/**
 * When the scarecrow leaves its post. It only moves while nobody is looking, one stage closer each time.
 * Seeing it at the last stage, or ignoring it for too long there, ends in a jump scare.
 * `update` returns what should happen now: 'step', 'scare', 'banish', 'home' or null.
 */
export function createHaunt(random = Math.random) {
    let state, step, wait, held, restless, zen, armed, rolled, called = false;

    function home() {
        state = 'post';
        step = -1;
        held = restless = 0;
        armed = called = false;
    }

    function arm(chance, soonest, spread) {
        armed = random() < chance;
        wait = soonest + random() * spread;
    }

    /** Zen haunts one night in three. In Hunt it is a coin flip, once a round. */
    function reset(mode) {
        home();
        zen = mode === 'zen';
        rolled = zen;
        if (zen) arm(NIGHT_CHANCE, 20, 30);
        else arm(0.5, 60, 80);
    }
    reset('hunt');

    function update(dt, { calm, seen, dark = 0, gap = 0, statue = Infinity }) {
        if (zen && dark > 0.75) rolled = false;
        if (zen && dark < 0.3 && !rolled) {
            // One roll per day decides whether the coming night is a bad one.
            rolled = true;
            const away = state !== 'post';
            home();
            arm(NIGHT_CHANCE, 20, 40);
            if (away) return 'home';
        }
        if (state === 'scare' || state === 'fall') {
            if ((held -= dt) > 0) return null;
            home();
            return 'home';
        }
        if (state === 'post') {
            if (!armed || (zen && dark < 0.75 && !called) || !calm) return null;
            wait -= dt;
            if (wait > 0 || seen) return null;
            state = 'stalk';
            step = 0;
            wait = 5 + random() * 4;
            return 'step';
        }
        if (statue <= STATUE_RANGE) {
            state = 'fall';
            held = 1.1;
            return 'banish';
        }
        if (!calm) {
            // The dog, a pounce or the Harvester outranks a scarecrow.
            if ((restless += dt) < 8) return null;
            home();
            arm(1, 30, 30);
            return 'home';
        }
        restless = 0;
        const last = step === HAUNT_STEPS.length - 1;
        if (seen) {
            if (!last || (held += dt) < 0.4) return null;
            return scare();
        }
        held = 0;
        // Outrun it and it is simply there again.
        if (last && gap > 8.5) wait = Math.min(wait, 1.5);
        if ((wait -= dt) > 0) return null;
        if (last && gap <= 8.5) return scare();
        if (!last) step++;
        wait = step === HAUNT_STEPS.length - 1 ? 14 : 4 + random() * 3;
        return 'step';
    }

    function scare() {
        state = 'scare';
        held = 1.15;
        return 'scare';
    }

    return {
        reset, update,
        /** Somebody has asked for him. He comes at any hour. */
        call() { if (state !== 'post') return; armed = called = true; wait = 1.5; },
        get called() { return called; },
        /** There was no room to stand. Try again shortly. */
        retry() { wait = 0.8; if (step > 0) step--; },
        /** Three o'clock is over. On a bad night it comes down from the attic sooner, on a good one it stays there. */
        hurry() { if (state !== 'post') return; if (!zen) arm(0.6, 5, 8); else if (armed) wait = Math.min(wait, 5 + random() * 8); },
        get distance() { return HAUNT_STEPS[Math.max(0, step)]; },
        get state() { return state; }
    };
}
