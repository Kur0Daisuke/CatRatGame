export const NAP_SECONDS = 60;
const FREE = ['wander', 'greet', 'search'];

/** Dogs share one doghouse. Whoever has waited longest gets the next turn, and only one sleeps at a time. */
export function createDogNaps(den, random = Math.random) {
    let wait, turn, sleeper, trip, night, slept;

    function reset() {
        wait = 70 + random() * 50;
        turn = trip = 0;
        sleeper = null;
        night = false;
        slept = new Map();
    }
    reset();

    /** @returns {'leaves' | 'sleeps' | null} what the sleeper just did, for the cat to comment on. */
    function update(dt, { dogs, dark = 0, busy = false }) {
        // The first tired hour of the night brings the next nap forward.
        if (dark > 0.75 && !night) wait = Math.min(wait, 8);
        night = dark > (night ? 0.35 : 0.75);

        if (sleeper) {
            if (!dogs.includes(sleeper)) sleeper.homebound = false;
            else if (sleeper.napping) {
                // An angry dog has no time to sleep.
                if (sleeper.tier >= 4 && sleeper.state === 'sleep') sleeper.leaveNap('wander');
                if (sleeper.state !== 'sleep' || trip === Infinity) return null;
                trip = Infinity;
                return 'sleeps';
            } else if (sleeper.homebound && (trip -= dt) > 0) return null;
            sleeper.homebound = false;
            sleeper = null;
            const sharing = dogs.length > 1;
            wait = (sharing ? 12 : 90) + random() * (sharing ? 14 : 60);
            return null;
        }
        if (busy || (wait -= dt) > 0) return null;
        const free = dogs.filter((dog) => dog.model && FREE.includes(dog.state) && dog.tier < 4 && !(dog.catchImmunity > 0));
        free.sort((a, b) => (slept.get(a) ?? 0) - (slept.get(b) ?? 0));
        // Wait for the dog whose turn it is rather than letting another one jump the queue.
        const next = free[0], fewest = Math.min(...dogs.map((dog) => slept.get(dog) ?? 0));
        if (!next || ((slept.get(next) ?? 0) > fewest && wait > -20)) return null;
        slept.set(next, ++turn);
        sleeper = next;
        trip = 75;
        next.goHome(den, dogs.length > 1);
        return 'leaves';
    }

    return { reset, update, get sleeper() { return sleeper?.state === 'sleep' ? sleeper : null; } };
}
