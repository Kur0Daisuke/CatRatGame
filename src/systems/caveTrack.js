/** Pick Cave or Cave2 for this visit. */
export function pickCaveTrack(rng = Math.random) {
    return rng() < 0.5 ? 0 : 1;
}
