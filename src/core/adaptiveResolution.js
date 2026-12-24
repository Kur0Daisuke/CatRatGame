const SLOW = 1 / 46, FAST = 1 / 57, WINDOW = 75;

/**
 * Trade a little sharpness for smoothness on slower devices. `apply` receives the pixel ratio.
 * Pure timing logic, so tests can feed it frame times.
 */
export function adaptiveResolution(full, apply, { low = Math.min(full, 0.8), step = 0.2 } = {}) {
    let ratio = full, frames = [], calm = 0, wait = 2, before = 0, stuck = 0, ceiling = full;
    const set = (next) => { ratio = next; apply(ratio); frames = []; wait = 1; };
    return {
        get ratio() { return ratio; },
        frame(dt) {
            // Loading hitches and a hidden tab say nothing about the graphics load.
            if (dt > 0.25 || dt <= 0) { frames = []; wait = 1; return; }
            if (wait > 0) { wait -= dt; return; }
            frames.push(dt);
            if (frames.length < WINDOW) return;
            const typical = frames.sort((a, b) => a - b)[WINDOW >> 1];
            frames = [];
            if (before) {
                // A drop that bought nothing means the limit lies elsewhere, such as a 30 Hz power saver.
                if (typical > before * 0.93) stuck++;
                else stuck = 0;
                before = 0;
                if (stuck > 1) { ceiling = full; low = full; set(full); return; }
            }
            if (typical > SLOW && ratio > low) {
                calm = 0; before = typical;
                ceiling = Math.max(low, ratio - step);
                set(ceiling);
            } else if (typical < FAST && ratio < ceiling) set(Math.min(ceiling, ratio + step));
            else if (typical < FAST && ceiling < full && ++calm > 30) { calm = 0; ceiling = Math.min(full, ceiling + step); }
        }
    };
}
