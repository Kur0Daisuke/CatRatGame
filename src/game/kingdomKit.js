import * as T from 'three';
import { dice } from './heistProps.js';
import { crown } from './royalCrest.js';

// Building blocks of the Rat Kingdom: painted materials whose texture keeps one size on every wall, and batches that draw
// hundreds of bricks, beams and windows at once.

const TAU = Math.PI * 2, lathe = (points, sides = 24) => new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), sides);
export const cube = new T.BoxGeometry(), drum = new T.CylinderGeometry(.5, .5, 1, 20), cone = new T.ConeGeometry(.5, 1, 20), orb = new T.SphereGeometry(.5, 14, 10), rubble = new T.DodecahedronGeometry(.5);
/** A roof one unit wide, high and deep. The ridge runs along z and the eaves stand on y = 0. */
export const gable = (() => {
    const g = new T.BufferGeometry(), a = [-.5, 0], b = [.5, 0], c = [0, 1], pos = [], tri = (...p) => { for (const [x, y, z] of p) pos.push(x, y, z); };
    const F = .5, B = -.5, at = ([x, y], z) => [x, y, z];
    tri(at(a, F), at(b, F), at(c, F)); tri(at(b, B), at(a, B), at(c, B));
    tri(at(b, F), at(b, B), at(c, B)); tri(at(b, F), at(c, B), at(c, F)); tri(at(a, B), at(a, F), at(c, F)); tri(at(a, B), at(c, F), at(c, B)); tri(at(a, F), at(a, B), at(b, B)); tri(at(a, F), at(b, B), at(b, F));
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals();
    return g;
})();
/** Half a ring that stands on the ground, for arches. */
export const arch = new T.TorusGeometry(.5, .09, 8, 20, Math.PI);
export const turned = lathe;

export function canvas(w, h, draw, repeat = false) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping;
    return map;
}
const photo = (url, color = true) => { const map = new T.TextureLoader().load(url); map.wrapS = map.wrapT = T.RepeatWrapping; map.anisotropy = 8; if (color) map.colorSpace = T.SRGBColorSpace; return map; };

/**
 * Wraps a picture around the world instead of around the part, `k` times per metre. A long wall and a short one then have
 * bricks of the same size. `round` is for columns, which keep their own seam.
 */
function worldly(material, k, round = false) {
    material.onBeforeCompile = shader => {
        shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
            #ifdef USE_INSTANCING
                mat4 place = instanceMatrix;
            #else
                mat4 place = modelMatrix;
            #endif
            vec3 span = vec3(length(place[0].xyz), length(place[1].xyz), length(place[2].xyz));
            ${round ? `vec2 laid = vec2(uv.x * span.x * 3.1416, uv.y * span.y) * ${k.toFixed(3)};` : `
            vec3 out3 = normalize(mat3(place) * (normal / (span * span))), spot = (place * vec4(position, 1.)).xyz;
            vec2 laid = (abs(out3.y) > .9 ? spot.xz : vec2(dot(spot.xz, normalize(vec2(out3.z, -out3.x) + 1e-5)), spot.y * (1. + .45 * abs(out3.y)))) * ${k.toFixed(3)};`}
            #ifdef USE_MAP
                vMapUv = laid;
            #endif
            #ifdef USE_NORMALMAP
                vNormalMapUv = laid;
            #endif
            #ifdef USE_BUMPMAP
                vBumpMapUv = laid;
            #endif`);
    };
    material.customProgramCacheKey = () => 'worldly' + k + round;
    return material;
}

const speckle = (c, w, h, n, r, tones) => { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${tones[Math.floor(r(0, tones.length - .001))]},${r(.03, .13)})`; c.beginPath(); c.ellipse(r(0, w), r(0, h), r(1, 16), r(1, 7), r(0, 3), 0, TAU); c.fill(); } };
/** Rounded cobbles in uneven rows. Drawn twice: once in colour and once as height. */
function cobbles(height) {
    return canvas(1024, 1024, (c, w, h) => {
        const r = dice(17); c.fillStyle = height ? '#000' : '#1d1714'; c.fillRect(0, 0, w, h);
        for (let row = 0; row < 16; row++) {
            // Every row closes exactly at the edge, or the pattern would show a seam.
            const sizes = Array.from({ length: 12 }, (_, i) => 70 + (i * 37 + row * 53) % 34), all = sizes.reduce((a, b) => a + b); let x = (row * 47) % 90;
            for (const [i, size] of sizes.entries()) {
                const s = size * w / all, y = row * 64, tone = .72 + ((i * 29 + row * 71) % 100) / 210;
                for (const px of [x, x - w]) { if (px + s < 0 || px > w) continue; const g = c.createRadialGradient(px + s * .42, y + 24, 4, px + s / 2, y + 32, 50); if (height) { g.addColorStop(0, '#fff'); g.addColorStop(.65, '#bbb'); g.addColorStop(1, '#333'); } else { const k = v => `rgb(${152 * v * tone | 0},${134 * v * tone | 0},${118 * v * tone | 0})`; g.addColorStop(0, k(1)); g.addColorStop(1, k(.62)); } c.fillStyle = g; c.beginPath(); c.roundRect(px + 4, y + 4, s - 8, 56, 17); c.fill(); }
                x += s;
            }
        }
        if (!height) speckle(c, w, h, 900, r, ['0,0,0', '255,220,170', '60,40,30']);
    }, true);
}
const plaster = () => canvas(512, 512, (c, w, h) => {
    const r = dice(5); c.fillStyle = '#efe6d4'; c.fillRect(0, 0, w, h); speckle(c, w, h, 1500, r, ['120,96,66', '255,255,245', '90,72,56']);
    for (let i = 0; i < 9; i++) { let x = r(0, w), y = r(0, h); c.strokeStyle = 'rgba(80,60,44,.34)'; c.lineWidth = r(1, 2.2); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 8; k++) c.lineTo(x += r(-24, 24), y += r(6, 22)); c.stroke(); }
}, true);
const shingles = () => canvas(512, 512, (c, w, h) => {
    const r = dice(9); c.fillStyle = '#4c4a4e'; c.fillRect(0, 0, w, h);
    for (let y = -1; y < 9; y++) for (let x = -1; x < 9; x++) { const px = x * 64 + (y % 2 ? 32 : 0), py = y * 64, v = 178 + r(-46, 46) | 0, g = c.createLinearGradient(0, py, 0, py + 78); g.addColorStop(0, `rgb(${v * .55 | 0},${v * .55 | 0},${v * .56 | 0})`); g.addColorStop(.8, `rgb(${v},${v},${v})`); c.fillStyle = g; c.beginPath(); c.moveTo(px + 2, py - 8); c.lineTo(px + 62, py - 8); c.lineTo(px + 62, py + 46); c.quadraticCurveTo(px + 60, py + 72, px + 32, py + 74); c.quadraticCurveTo(px + 4, py + 72, px + 2, py + 46); c.fill(); }
}, true);

/** The carpet to the palace: dark red with a small gold crown in every field. */
const weave = () => canvas(512, 512, (c, w, h) => {
    const r = dice(12); c.fillStyle = '#5e1220'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a2a33'; c.lineWidth = 6; for (let i = -2; i < 6; i++) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(i * 128, s > 0 ? 0 : h); c.lineTo(i * 128 + 512, s > 0 ? h : 0); c.stroke(); }
    c.fillStyle = '#c28a3c'; for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) crown(c, x * 128 + (y % 2 ? 64 : 0) * 0, y * 128, 34); for (let i = 0; i < 9000; i++) { c.fillStyle = r() < .5 ? 'rgba(0,0,0,.14)' : 'rgba(255,190,150,.07)'; c.fillRect(r(0, w), r(0, h), 1, r(2, 6)); }
}, true);

/** What can be seen behind a lit window. Curtains, plants, a cook, somebody reading. */
const VIEWS = [
    (c, w, h) => { c.fillStyle = '#b4452f'; for (const s of [0, 1]) { c.beginPath(); c.moveTo(s * w, 0); c.lineTo(s ? w * .58 : w * .42, 0); c.quadraticCurveTo(s ? w * .74 : w * .26, h * .5, s ? w * .86 : w * .14, h); c.lineTo(s * w, h); c.fill(); } },
    (c, w, h) => { c.fillStyle = '#3a1d10'; rat(c, w * .56, h * .66, w * .24); },
    (c, w, h) => { c.fillStyle = '#5b2d14'; c.fillRect(w * .16, h * .72, w * .28, h * .28); c.strokeStyle = '#47622b'; c.lineWidth = 7; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(w * .3, h * .74); c.quadraticCurveTo(w * (.12 + i * .08), h * .5, w * (.02 + i * .12), h * (.42 + i % 2 * .1)); c.stroke(); } },
    (c, w, h) => { c.fillStyle = '#4a2512'; for (let i = 0; i < 3; i++) c.fillRect(0, h * (.34 + i * .24), w, 6); c.fillStyle = '#7b3a1c'; for (let i = 0; i < 15; i++) c.fillRect(w * .06 + i % 5 * w * .18, h * (.17 + Math.floor(i / 5) * .24), w * .09, h * .17); },
    (c, w, h) => { c.fillStyle = '#f7e6bd'; c.fillRect(0, 0, w, h * .4); c.fillStyle = '#d9b67a'; for (let x = 0; x < w; x += 18) c.fillRect(x, h * .4, 9, 5); }
];
function rat(c, x, y, s) { for (const m of [-1, 1]) { c.beginPath(); c.arc(x + m * s * .6, y - s * .62, s * .38, 0, TAU); c.fill(); } c.beginPath(); c.ellipse(x, y, s * .66, s * .8, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(x, y + s * 1.9, s * 1.05, s * 1.4, 0, 0, TAU); c.fill(); }
const pane = (view, warm) => canvas(160, 208, (c, w, h) => {
    const g = c.createRadialGradient(w * .5, h * .3, 8, w * .5, h * .5, h * .8); g.addColorStop(0, warm ? '#ffe9b4' : '#ffd894'); g.addColorStop(.55, warm ? '#f6b457' : '#d98a3c'); g.addColorStop(1, '#8c431b'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    view(c, w, h); c.fillStyle = '#33190e'; c.fillRect(w / 2 - 4, 0, 8, h); c.fillRect(0, h * .42, w, 8); c.lineWidth = 9; c.strokeStyle = '#33190e'; c.strokeRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(w * .1, 0); c.lineTo(w * .34, 0); c.lineTo(0, h * .5); c.lineTo(0, h * .16); c.fill();
});
/** Stained glass for the palace. */
const glassMap = () => canvas(256, 512, (c, w, h) => {
    const tones = ['#e6a63a', '#c2352f', '#2f6fa8', '#e9d08a', '#7b3aa0', '#3b8f6a'], r = dice(31); c.fillStyle = '#150d0c'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < 13; y++) for (let x = 0; x < 6; x++) { const cx = (x + .5) * w / 6, cy = (y + .5) * h / 13; c.fillStyle = tones[Math.floor(r(0, 5.99))]; c.beginPath(); c.moveTo(cx, cy - 18); c.lineTo(cx + 19, cy); c.lineTo(cx, cy + 18); c.lineTo(cx - 19, cy); c.fill(); }
    c.fillStyle = '#150d0c'; c.beginPath(); c.arc(w / 2, h * .36, 92, 0, TAU); c.fill(); c.fillStyle = '#8f1d2c'; c.beginPath(); c.arc(w / 2, h * .36, 84, 0, TAU); c.fill(); c.fillStyle = '#ffd56e'; crown(c, w / 2, h * .36, 108);
});

let shared = null;
export function materials() {
    if (shared) return shared;
    const solid = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: .82, ...extra }), glow = color => new T.MeshBasicMaterial({ color });
    const brick = photo('/heist/brick.jpg'), bump = photo('/heist/brick_n.jpg', false), wood = photo('/wood texture.jpg'), rock = photo('/rock texture.jpg'), stones = cobbles(false);
    shared = {
        brick: worldly(solid(0xc9b09a, { map: brick, normalMap: bump }), .62), column: worldly(solid(0xd8c4ac, { map: brick, normalMap: bump }), .62, true),
        cobble: worldly(solid(0xb9ada6, { map: stones, bumpMap: cobbles(true), bumpScale: 2.2, roughness: .74 }), .29), plaster: worldly(solid(0xffffff, { map: plaster() }), .34),
        tile: worldly(solid(0xffffff, { map: shingles(), roughness: .7 }), .62), wood: worldly(solid(0xb07c56, { map: wood }), .55), beam: worldly(solid(0x6b4630, { map: wood }), .55), post: worldly(solid(0x6b4630, { map: wood }), .55, true),
        rock: worldly(solid(0xa39bab, { map: rock, roughness: .96, emissive: 0x14101c }), .13), trim: worldly(solid(0xe0c7a4, { map: plaster() }), .8), iron: solid(0x2b2a30, { roughness: .5, metalness: .6 }), gold: solid(0xe0a748, { roughness: .32, metalness: .55 }), tin: solid(0xb9c3c8, { roughness: .28, metalness: .75 }),
        paint: solid(0xffffff, { roughness: .6 }), cloth: solid(0xffffff, { roughness: .95, side: T.DoubleSide }), leaf: solid(0x4d7a35), water: solid(0x2f93a8, { roughness: .12, metalness: .1, emissive: 0x0b3440 }), dark: solid(0x17110f), cream: solid(0xf4e3be), carpet: worldly(solid(0xffffff, { map: weave(), roughness: 1 }), .34),
        lamp: glow(0xffdf9e), fire: glow(0xffa63f), glass: new T.MeshBasicMaterial({ map: glassMap() }), panes: VIEWS.flatMap((v, i) => [pane(v, i % 2 === 0)]).map(map => new T.MeshBasicMaterial({ map })),
        shadow: new T.MeshBasicMaterial({ color: 0x0d0709, transparent: true, opacity: .4, depthWrite: false })
    };
    return shared;
}

const parent = new T.Object3D(), part = new T.Object3D(), matrix = new T.Matrix4(), tint = new T.Color();
/** Collects parts and draws every shape of one material in one go. `at` moves the origin, so that a house can be built facing +z. */
export function masonry(scene, { shadows = true } = {}) {
    const batches = new Map(); parent.position.set(0, 0, 0); parent.rotation.set(0, 0, 0); parent.scale.setScalar(1); parent.updateMatrix(); let base = parent.matrix.clone();
    const m = {
        /** `turn` around y, `lean` around z and `nod` around x. `color` stains the material. */
        add(geo, mat, x, y, z, w, h = w, d = w, turn = 0, lean = 0, color = null, nod = 0) {
            const key = geo.uuid + mat.uuid; if (!batches.has(key)) batches.set(key, { geo, mat, list: [] });
            part.position.set(x, y, z); part.scale.set(w, h, d); part.rotation.set(nod, turn, lean, 'YXZ'); part.updateMatrix();
            batches.get(key).list.push({ matrix: matrix.multiplyMatrices(base, part.matrix).clone(), color });
        },
        at(x, y, z, turn, build, size = 1) {
            const before = base; parent.position.set(x, y, z); parent.rotation.set(0, turn, 0); parent.scale.setScalar(size); parent.updateMatrix(); base = before.clone().multiply(parent.matrix); build(m); base = before;
        },
        finish() {
            for (const { geo, mat, list } of batches.values()) {
                const mesh = new T.InstancedMesh(geo, mat, list.length), stained = list.some(i => i.color !== null), basic = mat.isMeshBasicMaterial;
                list.forEach((i, n) => { mesh.setMatrixAt(n, i.matrix); if (stained) mesh.setColorAt(n, tint.set(i.color ?? 0xffffff)); });
                mesh.castShadow = shadows && !basic; mesh.receiveShadow = !basic; mesh.computeBoundingSphere(); scene.add(mesh);
            }
        }
    };
    return m;
}

/** Soft round light. */
export const softMap = () => canvas(128, 128, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });

/** The signs above the shops. Nobody has to be able to read. */
const ICONS = {
    bread(c) { c.fillStyle = '#d9953f'; c.beginPath(); c.ellipse(128, 140, 84, 48, -.12, 0, TAU); c.fill(); c.strokeStyle = '#f9dfa4'; c.lineWidth = 11; for (let i = -1; i < 2; i++) { c.beginPath(); c.moveTo(112 + i * 42, 112); c.lineTo(136 + i * 42, 158); c.stroke(); } },
    apple(c) { c.fillStyle = '#c4362b'; c.beginPath(); c.arc(103, 145, 46, 0, TAU); c.arc(153, 145, 46, 0, TAU); c.fill(); c.fillStyle = '#5c8c38'; c.beginPath(); c.ellipse(152, 82, 28, 12, -.5, 0, TAU); c.fill(); c.fillRect(124, 78, 8, 34); },
    book(c) { c.fillStyle = '#f5e8c8'; c.fillRect(48, 82, 160, 100); c.strokeStyle = '#8f2f2a'; c.lineWidth = 15; c.strokeRect(44, 78, 168, 108); c.fillStyle = '#8f2f2a'; c.fillRect(122, 78, 13, 108); c.fillStyle = '#7a6a50'; for (let i = 0; i < 4; i++) for (const x of [64, 146]) c.fillRect(x, 100 + i * 18, 46, 5); },
    boot(c) { c.fillStyle = '#7a4a28'; c.beginPath(); c.moveTo(92, 62); c.lineTo(152, 62); c.lineTo(152, 134); c.quadraticCurveTo(212, 142, 208, 186); c.lineTo(88, 186); c.fill(); c.fillStyle = '#2b1910'; c.fillRect(84, 182, 128, 15); },
    key(c) { c.strokeStyle = '#e5b34b'; c.lineWidth = 20; c.beginPath(); c.arc(86, 130, 32, 0, TAU); c.moveTo(118, 130); c.lineTo(210, 130); c.moveTo(190, 130); c.lineTo(190, 164); c.stroke(); },
    clock(c) { c.fillStyle = '#f5e8c8'; c.beginPath(); c.arc(128, 132, 68, 0, TAU); c.fill(); c.strokeStyle = '#4a2c18'; c.lineWidth = 13; c.stroke(); c.beginPath(); c.moveTo(128, 132); c.lineTo(128, 88); c.moveTo(128, 132); c.lineTo(162, 146); c.stroke(); },
    cup(c) { c.fillStyle = '#d6dde0'; c.fillRect(66, 92, 98, 88); c.strokeStyle = '#d6dde0'; c.lineWidth = 15; c.beginPath(); c.arc(168, 132, 28, -1.4, 1.4); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(115, 92, 54, 20, 0, 0, TAU); c.fill(); },
    needle(c) { c.strokeStyle = '#dfe5e8'; c.lineWidth = 12; c.beginPath(); c.moveTo(70, 196); c.lineTo(186, 74); c.stroke(); c.strokeStyle = '#c4362b'; c.lineWidth = 7; c.beginPath(); c.moveTo(180, 82); c.bezierCurveTo(90, 40, 60, 130, 140, 150); c.stroke(); },
    crown(c) { c.fillStyle = '#e8b84c'; crown(c, 128, 134, 142); }
};
export const SIGNS = Object.keys(ICONS);
const signs = new Map();
export function signMaterial(id) {
    if (!signs.has(id)) signs.set(id, new T.MeshStandardMaterial({ roughness: .75, side: T.DoubleSide, map: canvas(256, 256, (c, w, h) => { const r = dice(id.length * 7); c.fillStyle = '#4b2d1a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${i % 2 ? '20,8,0' : '190,130,80'},.12)`; c.fillRect(r(0, w), r(0, h), r(20, 120), 2); } c.strokeStyle = '#d5a044'; c.lineWidth = 11; c.strokeRect(12, 12, w - 24, h - 24); ICONS[id](c); }) }));
    return signs.get(id);
}
/** The great crest in the pavement around the fountain. */
export const mosaicMap = () => canvas(1024, 1024, (c, w) => {
    const r = dice(3); c.clearRect(0, 0, w, w); c.translate(w / 2, w / 2);
    for (const [from, to, n, a, b] of [[500, 452, 60, '#7a6a5c', '#5f5148'], [448, 330, 34, '#93795a', '#a98d68'], [326, 300, 48, '#8f2f35', '#a33c3f']]) for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? a : b; c.globalAlpha = r(.84, 1); c.beginPath(); c.arc(0, 0, from, i * TAU / n + .006, (i + 1) * TAU / n - .006); c.arc(0, 0, to, (i + 1) * TAU / n - .006, i * TAU / n + .006, true); c.fill(); }
    c.globalAlpha = .92; c.fillStyle = '#d9aa52'; for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * TAU / 8 + TAU / 16); crown(c, 0, -390, 70); c.restore(); }
    c.globalAlpha = 1; speckle(c, w, w, 700, r, ['0,0,0', '255,230,190']);
});
/** A ruler somebody lost upstairs. It carries the railway now. */
export const rulerMap = () => canvas(1024, 128, (c, w, h) => { const r = dice(4); c.fillStyle = '#e0b765'; c.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(120,72,20,.1)'; c.fillRect(r(0, w), r(0, h), r(60, 300), 1.5); } c.fillStyle = '#3b2413'; for (let i = 0; i < 80; i++) c.fillRect(i * 12.8, 0, 3, i % 10 ? i % 5 ? 26 : 40 : 60); c.font = '700 44px Oswald,sans-serif'; for (let i = 0; i < 8; i++) c.fillText(String(i + 1), i * 128 + 12, 112); }, true);
