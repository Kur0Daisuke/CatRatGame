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

const BURROW_INTERVAL = 5 * 60;

// Track outdoor Zen time separately from the lifetime of an open entrance.
export function burrowSchedule() {
    let elapsed = 0, due = BURROW_INTERVAL, retry = 0;
    return (dt, ready, spawn) => {
        elapsed += dt;
        if (!ready || elapsed < due || elapsed < retry) return;
        if (spawn()) due = (Math.floor(elapsed / BURROW_INTERVAL) + 1) * BURROW_INTERVAL;
        else retry = elapsed + 3;
    };
}
