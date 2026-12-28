import { filmBar, moveBars } from '../core/filmBars.js';

/**
 * The black bars of every film. While they are closed the camera composes its picture for the space between them, and
 * the rest of the canvas shows a little more of the same view. That way nothing jumps when the bars open again.
 */
export function createFilmFrame(camera) {
    const frame = document.createElement('div'), root = document.documentElement, still = matchMedia('(prefers-reduced-motion:reduce)');
    frame.className = 'film-frame'; frame.hidden = true; document.body.append(frame);
    let width = 1, height = 1, closed = 0;
    function apply() {
        const k = closed * closed * (3 - 2 * closed), y = filmBar(width, height) * k, h = height - 2 * y;
        camera.aspect = width / Math.max(1, h);
        if (k) camera.setViewOffset(width, h, 0, -y, width, height);
        else { camera.clearViewOffset(); camera.updateProjectionMatrix(); }
        frame.hidden = !k;
        root.style.setProperty('--film-y', y + 'px');
    }
    return {
        resize(w, h) { width = w; height = h; root.style.setProperty('--film-bar', filmBar(w, h) + 'px'); apply(); },
        update(dt) {
            const { classList, dataset } = document.body, film = classList.contains('heist-film') || dataset.phase === 'cutscene';
            const next = still.matches ? Number(film) : moveBars(closed, film, Math.min(dt, 0.05));
            if (next !== closed) { closed = next; apply(); }
        }
    };
}
