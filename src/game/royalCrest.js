import * as T from 'three';

// The crown of the Rat Kingdom. It is stamped, painted or carved somewhere in every room under the lawn, long before
// anybody explains it. Every picture uses the same crown, so that it can be recognised.

/** The royal crown, `s` wide, with its middle at x, y. Two round ears stand behind the points. */
export function crown(c, x, y, s) {
    const u = s / 2;
    c.beginPath();
    for (const m of [-1, 1]) { c.moveTo(x + m * u * .52 + u * .3, y - u * .42); c.arc(x + m * u * .52, y - u * .42, u * .3, 0, Math.PI * 2); }
    c.fill();
    c.beginPath();
    c.moveTo(x - u * .8, y + u * .62); c.lineTo(x - u, y - u * .42); c.lineTo(x - u * .46, y + u * .02); c.lineTo(x, y - u * .8); c.lineTo(x + u * .46, y + u * .02); c.lineTo(x + u, y - u * .42); c.lineTo(x + u * .8, y + u * .62);
    c.closePath(); c.fill();
    c.fillRect(x - u * .8, y + u * .7, u * 1.6, u * .16);
}
/** A rat from the front with a crown on its head, black against the light. */
export function crownedRat(c, x, y, s) {
    for (const m of [-1, 1]) { c.beginPath(); c.arc(x + m * s * .55, y - s * .5, s * .36, 0, Math.PI * 2); c.fill(); }
    c.beginPath(); c.ellipse(x, y, s * .62, s * .76, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(x - s * 1.25, y + s * 2.4); c.quadraticCurveTo(x - s * 1.1, y + s * .8, x, y + s * .6); c.quadraticCurveTo(x + s * 1.1, y + s * .8, x + s * 1.25, y + s * 2.4); c.fill();
    crown(c, x, y - s * 1.02, s * 1.05);
}

export function canvasMap(w, h, draw) {
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    draw(canvas.getContext('2d'), w, h);
    const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    return map;
}
/** Words that shrink until they fit. `lines` may hold several, one below the other. */
export function words(c, text, x, y, width, size, face = 'Oswald,"Noto Sans JP","Noto Sans Myanmar",sans-serif') {
    const lines = text.split('\n'), font = () => { c.font = `700 ${size}px ${face}`; };
    c.textAlign = 'center'; c.textBaseline = 'middle'; font();
    while (size > 14 && lines.some(line => c.measureText(line).width > width)) { size -= 2; font(); }
    lines.forEach((line, i) => c.fillText(line, x, y + (i - (lines.length - 1) / 2) * size * 1.35));
}
export function worn(c, w, h, color, count = 260) {
    c.fillStyle = color; c.fillRect(0, 0, w, h);
    for (let i = 0; i < count; i++) { c.fillStyle = `rgba(50,28,12,${(i * 7 % 10) / 140})`; c.fillRect(i * 97 % w, i * 61 % h, 20 + i % 40, 2); }
}

let stamp = null;
/** A crown burnt into wood. */
export const stampMap = () => stamp ??= canvasMap(256, 256, c => {
    c.globalAlpha = .82; c.fillStyle = '#1d0d05'; crown(c, 128, 118, 158);
    c.lineWidth = 9; c.strokeStyle = '#1d0d05'; c.beginPath(); c.arc(128, 128, 116, 0, Math.PI * 2); c.stroke();
    // Not every stamp gets enough ink.
    c.globalCompositeOperation = 'destination-out'; c.globalAlpha = .5;
    for (let i = 0; i < 34; i++) c.fillRect(i * 71 % 256, i * 43 % 256, 5 + i % 26, 2 + i % 3);
});

/** Upright notice: a crowned shape in a ring of light and a line below it. */
export const noticeMap = (text, { paper = '#d9c08c', ink = '#2a160c', glow = '#b5452a' } = {}) => canvasMap(512, 720, (c, w, h) => {
    worn(c, w, h, paper);
    c.fillStyle = glow; c.globalAlpha = .85; c.beginPath(); c.arc(w / 2, 286, 196, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
    c.save(); c.beginPath(); c.rect(0, 0, w, 520); c.clip(); c.fillStyle = ink; crownedRat(c, w / 2, 290, 116); c.restore();
    c.fillStyle = ink; c.fillRect(0, 520, w, h - 520); c.fillStyle = paper; words(c, text, w / 2, 614, w - 60, 62);
    c.lineWidth = 12; c.strokeStyle = ink; c.strokeRect(12, 12, w - 24, h - 24);
});
/** Wide board with a crown on the left and words beside it. */
export const boardMap = (text, { paper = '#26364a', ink = '#f0cf7a' } = {}) => canvasMap(1024, 320, (c, w, h) => {
    worn(c, w, h, paper); c.fillStyle = c.strokeStyle = ink; c.lineWidth = 12; c.strokeRect(20, 20, w - 40, h - 40);
    crown(c, 168, 160, 170); words(c, text, 640, 164, 640, text.includes('\n') ? 88 : 128);
});
/** Oil painting of the owner of all this. The curtain leaves only a shape and a crown. */
export const ownerMap = () => canvasMap(410, 600, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, 250, 20, w / 2, 260, 380); g.addColorStop(0, '#8b2a35'); g.addColorStop(.6, '#40101a'); g.addColorStop(1, '#17060a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#0b0405'; crownedRat(c, w / 2, 290, 92);
    c.fillStyle = '#e0ab45'; crown(c, w / 2, 196, 97);
    for (const m of [-1, 1]) { c.fillStyle = '#ffcf6a'; c.beginPath(); c.ellipse(w / 2 + m * 25, 282, 7, 4, m * .2, 0, Math.PI * 2); c.fill(); }
    for (let i = 0; i < 9; i++) for (const m of [0, 1]) { const x = m ? w - i * 13 : i * 13; c.fillStyle = `rgba(${120 - i * 9},14,26,${.95 - i * .09})`; c.fillRect(m ? x - 13 : x, 0, 13, h); }
});

/** A flat picture. `clear` keeps the see-through parts of a stamp. */
export function sheet(map, w, h, clear = false) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, roughness: .85, ...clear && { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 } }));
    m.receiveShadow = true;
    return m;
}
