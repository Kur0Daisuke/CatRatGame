let amount = 0;
let bushes = [];

export function setRatNight(value) {
    amount = value;
}

export function ratNight() {
    return amount;
}

export function setSleepBushes(list) {
    bushes = list || [];
}

export function claimSleepBush(rat) {
    let best = null;
    let bestDist = Infinity;
    const x = rat.ratContainer.position.x;
    const z = rat.ratContainer.position.z;
    for (const bush of bushes) {
        if (bush.sleeper && bush.sleeper !== rat && !bush.sleeper.isConsumed) continue;
        const dist = Math.hypot(bush.x - x, bush.z - z);
        if (dist < bestDist) {
            bestDist = dist;
            best = bush;
        }
    }
    if (!best) return null;
    if (rat.sleepBush && rat.sleepBush !== best && rat.sleepBush.sleeper === rat) {
        rat.sleepBush.sleeper = null;
    }
    best.sleeper = rat;
    return best;
}

export function releaseSleepBush(rat) {
    if (rat.sleepBush?.sleeper === rat) rat.sleepBush.sleeper = null;
    rat.sleepBush = null;
}
