let lure = null;

/** A wheel of cheese in the grass. Rats who are not busy walk over to it, and nobody sleeps next to it. */
export function setRatLure(spot) {
    lure = spot;
}

/** The cheese, if somebody at `pos` can smell it. */
export function ratLure(pos) {
    return lure && Math.hypot(lure.x - pos.x, lure.z - pos.z) < lure.range ? lure : null;
}
