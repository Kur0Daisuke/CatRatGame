export function wakesDog(db, distance) {
    return distance < 1.2 || (db >= 65 && distance <= 12) || (db >= 45 && distance <= 5);
}

export function inBeam(dx,dz,angle) {
    const d = Math.hypot(dx,dz);
    return d < .55 || (d < 4.8 && dx*Math.sin(angle)+dz*Math.cos(angle) > d*Math.cos(.42));
}

export function canTurnGold(rat) {
    return rat.kind === 'dumb' && !!rat.ratModel && !rat.isConsumed && !rat.isPinned &&
        !rat.isAbducted && !rat.ritualRole && !rat.wizardHold && !rat.isEscorting && !rat.isBeingEscorted;
}

/** Which of the five burrows opens next: any but the last one. */
/** Rooms the cat has never seen (`fresh`) come first. */
export const pickBurrow = (last,random = Math.random,fresh = []) => fresh.length ? fresh[Math.floor(random()*fresh.length)] : last < 0 ? Math.floor(random()*5) : (last+1+Math.floor(random()*4))%5;

const BURROW_INTERVAL = 2 * 60;

/** Chance for a burrow at each check. Starts even and climbs with every miss. */
export const burrowChance = misses => Math.min(1,.5+.2*misses);

// Track outdoor Zen time separately from the lifetime of an open entrance.
export function burrowSchedule(random = Math.random) {
    let elapsed = 0, due = BURROW_INTERVAL, retry = 0, misses = 0, won = false;
    return (dt, ready, spawn) => {
        elapsed += dt;
        if (!ready || elapsed < due || elapsed < retry) return;
        const next = (Math.floor(elapsed / BURROW_INTERVAL) + 1) * BURROW_INTERVAL;
        if (!won && random() >= burrowChance(misses)) { misses++; due = next; return; }
        // A won check keeps looking for clear ground instead of rolling again.
        won = true;
        if (!spawn()) { retry = elapsed + 3; return; }
        won = false; misses = 0; due = next;
    };
}
