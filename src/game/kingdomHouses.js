import * as T from 'three';
import { dice } from './heistProps.js';
import { arch, cone, cube, drum, gable, materials, orb, rubble, signMaterial, turned } from './kingdomKit.js';

// The houses of the Rat Kingdom. Every one is built facing +z on a plot of 5 by 5.8 metres, at the size of a rat: a floor
// is a metre and a half high, and a door just lets a hat through.

const FLOOR = 1.5, WALLS = [0xe9d8b4, 0xd9a47c, 0xc6cfae, 0xe2c08a, 0xb9c4cc, 0xd8b1a4], ROOFS = [0x7f9099, 0xb5533e, 0x6f8a78, 0x95616a, 0x5f6f8c], SHUTTERS = [0x3f6b62, 0x8c3a34, 0x44608a, 0x7a6a2f];
const flagon = turned([[0, 0], [.5, 0], [.56, .05], [.58, .3], [.5, .5], [.4, .56], [0, .58]]);

/** A window with frame and sill, sometimes with shutters and flowers. The middle of the pane is at x, y. */
function window(m, r, x, y, z, { w = .56, h = .74, view = null, shutter = 0, box = false, turn = 0 } = {}) {
    const M = materials();
    m.at(x, y, z, turn, () => {
        m.add(cube, M.beam, 0, 0, 0, w + .16, h + .16, .1); m.add(cube, M.panes[view ?? Math.floor(r(0, M.panes.length - .01))], 0, 0, .035, w, h, .06);
        m.add(cube, M.beam, 0, -h / 2 - .1, .07, w + .26, .07, .2);
        if (shutter) for (const s of [-1, 1]) { m.add(cube, M.paint, s * (w / 2 + .23), 0, .06, .24, h + .1, .04, 0, 0, shutter); for (const k of [-.22, 0, .22]) m.add(cube, M.paint, s * (w / 2 + .23), k * h, .085, .18, .03, .02, 0, 0, 0x2a1c14); }
        if (box) { m.add(cube, M.wood, 0, -h / 2 - .02, .2, w + .1, .13, .16); for (let i = 0; i < 6; i++) { const px = (i - 2.5) * w / 6; m.add(rubble, M.leaf, px, -h / 2 + .08, .2, .13, .1, .13); m.add(rubble, M.paint, px + r(-.02, .02), -h / 2 + .15 + r(0, .03), .22, .06, .06, .06, 0, 0, [0xe05b4a, 0xf0c14f, 0xe9e2d6][i % 3]); } }
    });
}
/** A door under a round arch, a step in front and a lantern beside it. */
function door(m, r, x, z, color = 0x7a3a26, lantern = 1) {
    const M = materials();
    m.at(x, 0, z, 0, () => {
        m.add(cube, M.beam, 0, .62, 0, .98, 1.24, .14); m.add(cube, M.paint, 0, .56, .06, .74, 1.08, .06, 0, 0, color); m.add(drum, M.paint, 0, 1.08, .06, .74, .06, .5, 0, 0, color, Math.PI / 2);
        m.add(arch, M.trim, 0, 1.08, .09, .86, .72, 1); for (const s of [-1, 1]) m.add(cube, M.trim, s * .43, .54, .09, .09, 1.08, .1);
        for (const k of [-.18, .02, .22]) m.add(cube, M.beam, k - .02, .56, .095, .016, 1, .01); for (const y of [.3, .86]) m.add(cube, M.iron, -.1, y, .1, .5, .05, .02);
        m.add(orb, M.gold, .25, .56, .12, .07); m.add(cube, M.trim, 0, .05, .3, 1.1, .1, .5);
        if (lantern) { m.add(cube, M.iron, lantern * .66, 1.42, .16, .04, .04, .3); m.add(orb, M.lamp, lantern * .66, 1.24, .28, .15, .19, .15); m.add(cone, M.iron, lantern * .66, 1.37, .28, .22, .1, .22); }
    });
}
/** A wide shop window under a scalloped awning, and a sign that swings into the street. */
function shop(m, r, x, z, sign, stripes) {
    const M = materials();
    m.at(x, 0, z, 0, () => {
        m.add(cube, M.beam, 0, .72, .02, 2.3, 1.2, .16); for (const s of [-1, 0, 1]) m.add(cube, M.panes[s ? 3 : 1], s * .72, .78, .085, .66, .94, .05); m.add(cube, M.wood, 0, .16, .12, 2.36, .24, .28);
        for (let i = 0; i < 9; i++) { const px = (i - 4) * .29; m.add(cube, M.cloth, px, 1.56, .42, .29, .03, .86, 0, 0, i % 2 ? 0xf3e4c4 : stripes, .42); m.add(drum, M.cloth, px, 1.36, .82, .29, .02, .2, 0, 0, i % 2 ? 0xf3e4c4 : stripes, Math.PI / 2); }
        m.add(cube, M.iron, 1.55, 1.96, .42, .05, .05, .9); m.add(cube, M.iron, 1.55, 1.8, .2, .04, .4, .04, 0, 0, null, .8); m.add(cube, signMaterial(sign), 1.55, 1.58, .56, .05, .62, .62);
    });
}
function roofs(m, r, y, w, d, tall, color, chimney = true) {
    const M = materials();
    m.add(gable, M.plaster, 0, y, 0, w, tall, d, 0, 0, 0xd9c6a4); m.add(gable, M.tile, 0, y - .1, 0, w + .62, tall + .34, d - .02, 0, 0, color);
    for (const s of [-1, 1]) { const len = Math.hypot(w / 2 + .3, tall + .3), a = Math.atan2(tall + .24, w / 2 + .3); for (const q of [-1, 1]) m.add(cube, M.beam, s * (w / 4 + .14), y + tall / 2 + .06, q * (d / 2 + .05), len, .13, .12, 0, -s * a); }
    m.add(cube, M.beam, 0, y + tall + .22, 0, .16, .12, d + .3); m.add(drum, M.beam, 0, y + tall * .42, d / 2 + .03, .7, .1, .7, 0, 0, null, Math.PI / 2); m.add(drum, M.lamp, 0, y + tall * .42, d / 2 + .06, .54, .1, .54, 0, 0, 0xf2ab52, Math.PI / 2); for (const q of [0, Math.PI / 2]) m.add(cube, M.beam, 0, y + tall * .42, d / 2 + .12, .54, .04, .03, 0, q);
    if (chimney) { const s = r() < .5 ? -1 : 1; m.add(cube, M.brick, s * w * .26, y + tall * .82, -d * .2, .5, 1.5, .5); m.add(cube, M.trim, s * w * .26, y + tall * .82 + .78, -d * .2, .62, .12, .62); return { x: s * w * .26, y: y + tall * .82 + .9, z: -d * .2 }; }
    return null;
}
/** Timber frame: posts, rails and a brace or two between two floors. */
function frame(m, r, y, w, d, h) {
    const M = materials();
    for (const s of [-1, 1]) for (const q of [-1, 1]) m.add(cube, M.beam, s * w / 2, y + h / 2, q * d / 2, .18, h, .18);
    for (const q of [-1, 1]) { m.add(cube, M.beam, 0, y + .08, q * d / 2, w + .2, .17, .2); for (const s of [-1, 1]) m.add(cube, M.beam, s * w * .39, y + h * .5, q * (d / 2 + .02), .1, h * 1.02, .06, 0, s * .52); }
    for (const s of [-1, 1]) { m.add(cube, M.beam, s * w / 2, y + .08, 0, .2, .17, d + .2); m.add(cube, M.beam, s * (w / 2 + .02), y + h / 2, 0, .06, h, .12); }
}

/** An ordinary house with a brick ground floor, plaster above and every floor a little wider than the one below. */
function townhouse(m, r, { floors, sign, turned: back }) {
    const M = materials(), wall = WALLS[Math.floor(r(0, 5.99))], roof = ROOFS[Math.floor(r(0, 4.99))], shut = SHUTTERS[Math.floor(r(0, 3.99))], brick = r() < .3;
    let w = 5, d = 5.6; m.add(cube, M.brick, 0, FLOOR / 2, 0, w, FLOOR, d); m.add(cube, M.trim, 0, .09, 0, w + .12, .18, d + .12);
    const side = r() < .5 ? -1 : 1;
    if (sign) { door(m, r, side * 1.66, d / 2 + .02, shut, -side); shop(m, r, -side * .72, d / 2 + .02, sign, shut); }
    else { door(m, r, side * .9, d / 2 + .02, shut, side); window(m, r, -side * 1.2, .86, d / 2 + .02, { shutter: shut, box: true }); }
    m.at(0, 0, 0, Math.PI, () => { if (back) door(m, r, -.8, d / 2 + .02, 0x5a4630, 1); window(m, r, 1.1, .86, d / 2 + .02); });
    for (const s of [-1, 1]) for (const z of [-1.5, 1.4]) window(m, r, s * (w / 2 + .02), .86, z, { turn: s * Math.PI / 2 });
    for (let i = 1; i < floors; i++) {
        const y = i * FLOOR; w += .1; d = Math.min(5.98, d + .1);
        m.add(cube, brick ? M.brick : M.plaster, 0, y + FLOOR / 2, 0, w, FLOOR, d, 0, 0, brick ? null : wall); frame(m, r, y, w, d, FLOOR);
        for (const x of [-1.28, 0, 1.28]) window(m, r, x, y + .82, d / 2 + .02, { shutter: i === 1 ? shut : 0, box: r() < .34 });
        m.at(0, 0, 0, Math.PI, () => { for (const x of [-1.1, 1.1]) window(m, r, x, y + .82, d / 2 + .02); });
        for (const s of [-1, 1]) for (const z of [-1.5, 1.4]) window(m, r, s * (w / 2 + .02), y + .82, z, { turn: s * Math.PI / 2 });
    }
    return roofs(m, r, floors * FLOOR, w, d, r(1.7, 2.5), roof);
}
/** Somebody upstairs lost a boot. It sleeps nine now. */
function boot(m, r) {
    const M = materials(), hide = 0x9a6238, dark = 0x3a2417;
    m.add(cube, M.paint, 0, .2, .1, 4.1, .4, 5.7, 0, 0, dark); m.add(cube, M.paint, 0, .48, .1, 4.3, .18, 5.8, 0, 0, 0xc9a071);
    m.add(orb, M.paint, 0, 1.05, 1.35, 4, 2.6, 3.4, 0, 0, hide); m.add(cube, M.paint, 0, 1.2, -.9, 3.6, 1.7, 3.2, 0, 0, hide);
    for (let i = 0; i < 6; i++) m.add(drum, M.paint, 0, 2.1 + i * .72, -1.05, 3.5 + i * .06, .74, 3.2, 0, 0, i % 2 ? hide : 0x8f5a33);
    m.add(drum, M.paint, 0, 6.42, -1.05, 4.15, .5, 3.75, 0, 0, 0xc48f5b); m.add(drum, M.dark, 0, 6.66, -1.05, 3.4, .06, 3, 0, 0);
    for (let i = 0; i < 5; i++) { const y = 2.5 + i * .72; for (const s of [-1, 1]) m.add(cube, M.cream, s * .3, y, .62 - i * .01, .95, .1, .08, 0, s * .36); for (const s of [-1, 1]) m.add(drum, M.gold, s * .72, y - .1, .52, .16, .06, .16, 0, 0, null, Math.PI / 2); }
    for (const [x, y] of [[-1.1, 3], [1.1, 3], [-1.12, 4.8], [1.12, 4.8]]) window(m, r, x, y, .22, { box: true, turn: x > 0 ? .5 : -.5 });
    for (const s of [-1, 1]) { window(m, r, s * 1.86, 3.4, -1.05, { turn: s * Math.PI / 2 }); window(m, r, s * 1.86, 5, -1.05, { turn: s * Math.PI / 2 }); }
    door(m, r, -.55, 2.86, 0x8c3a34, 1); window(m, r, 1.02, 1.08, 2.74, { box: true, turn: .22 }); m.add(cube, signMaterial('boot'), -1.95, 2.05, 2.7, .05, .8, .8); m.add(cube, M.iron, -1.95, 2.5, 2.35, .05, .05, 1.1);
    m.at(0, 6.6, -1.05, 0, () => { m.add(cone, M.tile, 0, .9, 0, 4.7, 1.8, 4.3, 0, 0, 0xb5533e); m.add(cube, M.brick, 1, 1.3, -.4, .46, 1.5, .46); });
    return { x: 1, y: 8.8, z: -1.45 };
}
/** The library: four thick books, stacked by somebody who was called away. */
function books(m, r) {
    const M = materials(); let y = 0;
    for (const [i, [h, color, turn, w, d]] of [[1.55, 0x7b2b2f, 0, 5, 5.7], [1.35, 0x2f5a57, .09, 4.7, 5.3], [1.6, 0x8a6a2c, -.06, 4.8, 5.5], [1.2, 0x37466f, .13, 4.3, 5]].entries()) {
        m.at(0, y, 0, turn, () => {
            for (const s of [0, 1]) m.add(cube, M.paint, 0, s * (h - .16) + .08, 0, w, .16, d, 0, 0, color); m.add(cube, M.cream, .1, h / 2, 0, w - .42, h - .3, d - .36); for (let k = 0; k < 6; k++) m.add(cube, M.trim, .1, .3 + k * (h - .5) / 5, 0, w - .4, .02, d - .34);
            m.add(cube, M.paint, -w / 2 + .1, h / 2, 0, .22, h, d, 0, 0, color); for (const z of [-.36, .36]) m.add(cube, M.gold, -w / 2 - .02, h / 2, z * d, .04, h - .2, .1);
            if (i) for (const x of [-1.2, 0, 1.2]) window(m, r, x, h / 2, d / 2 - .14, { h: .62, view: 3 });
            for (const z of [-1.2, 1.2]) window(m, r, w / 2 - .08, h / 2, z, { h: .6, view: 3, turn: Math.PI / 2 });
        }); y += h;
    }
    door(m, r, -1.2, 2.72, 0x4a2c18, 1); window(m, r, .1, .82, 2.72, { view: 3 }); window(m, r, 1.2, .82, 2.72, { view: 3 }); m.add(cube, signMaterial('book'), 2, 2.15, 3.05, .05, .75, .75); m.add(cube, M.iron, 2, 2.58, 2.7, .05, .05, 1);
    m.at(0, y, 0, .3, () => { m.add(gable, M.paint, 0, 0, 0, 4.2, 1.15, 5, 0, 0, 0xa4473a); m.add(gable, M.cream, 0, -.05, 0, 3.8, 1, 5.1); });
    return null;
}
/** A teapot with a crack. The spout is the chimney. */
function teapot(m, r) {
    const M = materials(), china = 0xdfe6e2;
    m.add(flagon, M.paint, 0, .1, 0, 4.9, 7.4, 4.9, 0, 0, china); m.add(drum, M.paint, 0, .1, 0, 3.8, .3, 3.8, 0, 0, 0x4a6f8f); for (const [y, w] of [[1.1, 5.55], [3, 5.35]]) m.add(drum, M.paint, 0, y, 0, w, .14, w, 0, 0, 0x4a6f8f);
    m.add(drum, M.paint, 0, 4.42, 0, 3.6, .24, 3.6, 0, 0, 0x4a6f8f); m.add(orb, M.paint, 0, 4.5, 0, 3.3, 1.6, 3.3, 0, 0, china); m.add(orb, M.gold, 0, 5.45, 0, .6);
    for (let i = 0; i < 4; i++) m.add(drum, M.paint, 2.45 + i * .3, 2 + i * .62, 0, .86 - i * .12, .84, .86 - i * .12, 0, -.45, china);
    for (let i = 0; i < 9; i++) { const a = -1.4 + i * .35; m.add(orb, M.paint, -2.45 - Math.cos(a) * .85, 2.5 + Math.sin(a) * 1.25, 0, .5, .5, .5, 0, 0, china); }
    for (const [a, y] of [[-.5, 2.3], [.5, 2.3], [0, 3.35], [-.9, 3.3], [.9, 3.3]]) window(m, r, Math.sin(a) * 2.8, y, Math.cos(a) * 2.8, { turn: a, box: y < 3 });
    door(m, r, 0, 2.82, 0x4a6f8f, 1); m.add(cube, signMaterial('cup'), -1.6, 2, 3.1, .05, .72, .72); m.add(cube, M.iron, -1.6, 2.42, 2.8, .05, .05, .95);
    return { x: 3.5, y: 4.5, z: 0 };
}
/** Three cheese crates and a ladder. */
function crates(m, r) {
    const M = materials(); let y = 0;
    for (const [i, [w, h, turn]] of [[4.9, 2.2, 0], [4.3, 1.9, .12], [3.6, 1.7, -.14]].entries()) {
        m.at(0, y, 0, turn, () => {
            m.add(cube, M.dark, 0, h / 2, 0, w - .2, h - .1, w - .2);
            for (let k = 0; k < 5; k++) for (const q of [0, 1, 2, 3]) m.at(0, 0, 0, q * Math.PI / 2, () => m.add(cube, M.wood, 0, (k + .5) * h / 5, w / 2 - .06, w, h / 5 - .05, .12));
            for (const s of [-1, 1]) for (const q of [-1, 1]) m.add(cube, M.beam, s * w / 2, h / 2, q * w / 2, .26, h + .04, .26); m.add(cube, M.beam, 0, h + .04, 0, w + .2, .12, w + .2);
            for (const x of i ? [-.95, .95] : [1.35]) window(m, r, x, h * .55, w / 2 + .04, { box: i === 1 }); for (const s of [-1, 1]) window(m, r, s * (w / 2 + .03), h * .55, .5, { turn: s * Math.PI / 2 });
        }); y += h + .1;
    }
    m.at(0, y, 0, -.14, () => { m.add(gable, M.tile, 0, 0, 0, 4.2, 1.3, 4.1, 0, 0, 0xd59a3c); });
    return null;
}
/** Sardine tins with the lids rolled up. Home of the armoury. */
function tins(m, r) {
    const M = materials();
    for (const [i, [w, h, color]] of [[5, 1.9, 0xb8402f], [4.7, 1.8, 0x2f6a86], [4.3, 1.6, 0xc99a34]].entries()) {
        const y = [0, 1.9, 3.7][i]; m.add(cube, M.tin, 0, y + h / 2, 0, w - .5, h - .06, 5.6 - i * .3); m.add(cube, M.tin, 0, y + h / 2, 0, w, h - .06, 5.1 - i * .3); m.add(cube, M.paint, 0, y + h / 2, 0, w + .02, h * .66, 5.12 - i * .3, 0, 0, color); m.add(cube, M.paint, 0, y + h / 2, 0, w - .48, h * .66, 5.62 - i * .3, 0, 0, color);
        for (const e of [.04, h - .06]) m.add(cube, M.tin, 0, y + e, 0, w + .1, .09, 5.7 - i * .3); if (i) for (const x of [-1.1, 0, 1.1]) window(m, r, x, y + h / 2, 2.83 - i * .15, { h: .6 }); for (const s of [-1, 1]) window(m, r, s * (w / 2 + .03), y + h / 2, .7, { h: .6, turn: s * Math.PI / 2 });
    }
    m.add(cube, M.tin, 0, 5.36, -.5, 4, .06, 3.6); m.add(drum, M.tin, 0, 5.62, 1.4, .56, 4, .56, 0, Math.PI / 2); m.add(cube, M.iron, 1.8, 5.62, 1.4, .1, .9, .1);
    return { x: -1.2, y: 5.6, z: -1.5 };
}
const BUILD = { townhouse, boot, books, teapot, crates, tins };

/** Builds one house in the masonry `m`. Answers where its chimney smokes, in the space of the plot. */
export const buildHouse = (m, seed, { kind = 'townhouse', ...options } = {}) => BUILD[kind](m, dice(seed), { floors: 3, sign: null, ...options });

/** Little houses that cling to the rock. Only seen from far away. */
export function nest(m, r) {
    const M = materials(), w = r(1.5, 2.5), h = r(1.3, 2.7), d = 1.5;
    m.add(cube, M.plaster, 0, h / 2, 0, w, h, d, 0, 0, WALLS[Math.floor(r(0, 5.99))]); m.add(gable, M.tile, 0, h - .06, 0, w + .5, r(.8, 1.5), d + .4, 0, 0, ROOFS[Math.floor(r(0, 4.99))]); m.add(cube, M.beam, 0, .02, .3, w + .5, .14, d + .9); for (const s of [-1, 1]) m.add(cube, M.beam, s * w * .4, -.5, .1, .1, 1.1, .1, 0, 0, null, .5);
    for (let y = .75; y < h; y += 1.05) for (const x of w > 1.9 ? [-.45, .45] : [0]) if (r() < .84) { m.add(cube, M.beam, x, y, d / 2 + .02, .46, .6, .06); m.add(cube, M.panes[Math.floor(r(0, 4.99))], x, y, d / 2 + .05, .34, .48, .05); }
}
