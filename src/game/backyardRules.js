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
