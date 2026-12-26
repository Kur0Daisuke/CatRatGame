export function formatHuntTime(seconds) {
    const total = Math.max(0, seconds);
    const ticks = Math.floor(total * 10);
    const mins = Math.floor(ticks / 600);
    const secs = Math.floor(ticks / 10) % 60;
    const tenths = ticks % 10;
    if (mins > 0) {
        return `${mins}:${String(secs).padStart(2, '0')}.${tenths}`;
    }
    return `${secs}.${tenths}s`;
}

// Keep full precision for records, but compare the displayed clock ticks for the ribbon.
export function huntRecord(elapsed, previous) {
    const best = Number.isFinite(previous) && previous > 0 ? previous : null;
    const valid = Number.isFinite(elapsed) && elapsed > 0;
    const first = valid && best === null;
    const improved = valid && best !== null && elapsed < best;
    const ticks = improved ? Math.floor(best * 10) - Math.floor(elapsed * 10) : 0;
    return {
        best: first || improved ? elapsed : best,
        first,
        improved,
        gain: improved ? (ticks ? formatHuntTime(ticks / 10) : '<0.1s') : null
    };
}
