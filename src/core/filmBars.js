const BAR = 0.14, SHAPE = 16 / 9;

/**
 * Every film runs between two black bars like in a cinema: one at the top, one at the bottom, never at the sides. Returns
 * the height of one bar. The top one holds the Skip button and the bottom one the subtitles. A tall screen, such as a tablet, gets thicker ones, so that the picture is at least 16:9 wide.
 */
export function filmBar(width, height) {
    return Math.max(height * BAR, (height - width / SHAPE) / 2);
}

/** How far the bars are closed (0..1) one frame later. They close quickly and open a little slower. */
export function moveBars(closed, film, dt) {
    return film ? Math.min(1, closed + dt / 0.45) : Math.max(0, closed - dt / 0.9);
}
