import * as T from 'three';
import { graphics, shadowRes } from '../core/graphics.js';
import { hatModels } from './hatModels.js';
import { dice } from './heistProps.js';
import { createActor } from './kingdomActors.js';
import { loadArenaRats } from './arenaRats.js';
import { palaceRat } from './kingdomCity.js';
import { canvas, cone, cube, drum, masonry, materials, orb, rubble, softMap, turned } from './kingdomKit.js';
import { crown } from './royalCrest.js';
import { createCaptain } from './captain.js';
import { royalBlade } from './regent.js';
import { COLUMNS, THRONE, palaceFloor } from './throneRules.js';
import { yardCheese } from './traderStall.js';

// The throne room of Reginald the First. The hall is measured in throneRules.js, everything here only has to look like it.

const TAU = Math.PI * 2, HIGH = 7.4, WALL = 8.3, BAYS = [10.5, 6, 1.5, -3, -7.5];
/** Where the King sits: on a chair made for somebody ten times his size, and on three cushions. */
export const SEAT = new T.Vector3(0, 2.62, -9.95);
/** The court behind the ropes. */
const COURT = [['elder', -6.3, -7.1], ['clerk', -6.7, -8.7], ['parent', -6.2, -10.2], ['musician', 6.3, -7], ['tourist', 6.7, -8.5], ['elder', 6.2, -10.1]];

const marble = () => canvas(1024, 1024, (c, w, h) => {
    const r = dice(8), n = 4, s = w / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const dark = (x + y) % 2, v = r(-9, 9); c.save(); c.beginPath(); c.rect(x * s, y * s, s, s); c.clip();
        c.fillStyle = dark ? `rgb(${70 + v},${44 + v},${48 + v})` : `rgb(${206 + v},${186 + v},${160 + v})`; c.fillRect(x * s, y * s, s, s);
        for (let i = 0; i < 9; i++) { let px = x * s + r(-20, s), py = y * s + r(-20, s); c.strokeStyle = dark ? `rgba(214,170,140,${r(.05, .2)})` : `rgba(110,74,54,${r(.05, .2)})`; c.lineWidth = r(.8, 3); c.beginPath(); c.moveTo(px, py); for (let k = 0; k < 7; k++) c.lineTo(px += r(4, 48), py += r(-26, 40)); c.stroke(); }
        c.restore(); c.strokeStyle = 'rgba(30,16,14,.6)'; c.lineWidth = 4; c.strokeRect(x * s, y * s, s, s);
    }
}, true);
const heaven = () => canvas(512, 512, (c, w, h) => {
    const r = dice(21); c.fillStyle = '#1c2747'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(90,120,190,${r(.02, .1)})`; c.beginPath(); c.arc(r(0, w), r(0, h), r(10, 60), 0, TAU); c.fill(); }
    c.fillStyle = '#e2b053'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = (i + .5) * w / 4, y = (j + .5) * h / 4; if ((i + j) % 2) crown(c, x, y, 44); else { c.beginPath(); for (let k = 0; k < 10; k++) { const a = k * TAU / 10, d = k % 2 ? 5 : 15; c.lineTo(x + Math.sin(a) * d, y + Math.cos(a) * d); } c.fill(); } }
}, true);
/** The great window: a crown in a wheel of coloured glass. */
const rose = () => canvas(1024, 1024, (c, w) => {
    const tones = ['#c2352f', '#e6a63a', '#2f6fa8', '#7b3aa0', '#3b8f6a', '#e9d08a']; c.clearRect(0, 0, w, w); c.translate(w / 2, w / 2); c.fillStyle = '#1b0f0d'; c.beginPath(); c.arc(0, 0, 508, 0, TAU); c.fill();
    for (const [from, to, n, shift] of [[492, 380, 24, 0], [368, 262, 12, 2]]) for (let i = 0; i < n; i++) { const a = i * TAU / n + .025, b = (i + 1) * TAU / n - .025, g = c.createRadialGradient(0, 0, to, 0, 0, from); g.addColorStop(0, '#ffe9b0'); g.addColorStop(.25, tones[(i + shift) % 6]); g.addColorStop(1, tones[(i + shift) % 6]); c.fillStyle = g; c.beginPath(); c.arc(0, 0, from, a, b); c.arc(0, 0, to, b, a, true); c.fill(); }
    const g = c.createRadialGradient(0, 0, 10, 0, 0, 250); g.addColorStop(0, '#d8404a'); g.addColorStop(1, '#6d1220'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 250, 0, TAU); c.fill(); c.fillStyle = '#ffd672'; crown(c, 0, 14, 330);
});
const shaftMap = () => canvas(64, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, w, h); const e = c.createLinearGradient(0, 0, w, 0); e.addColorStop(0, '#000'); e.addColorStop(.25, 'rgba(0,0,0,0)'); e.addColorStop(.75, 'rgba(0,0,0,0)'); e.addColorStop(1, '#000'); c.fillStyle = e; c.fillRect(0, 0, w, h); });

function hall(scene, m, M, lamps) {
    const floor = new T.Mesh(new T.PlaneGeometry(WALL * 2, 27).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: marble(), roughness: .38, metalness: .05 })); floor.material.map.repeat.set(WALL * 2 / 5.2, 27 / 5.2); floor.position.z = .1; floor.receiveShadow = true; scene.add(floor);
    // The carpet runs from the doors to the seat.
    m.add(cube, M.carpet, 0, .012, 2.75, 2.7, .024, 20.2); for (const s of [-1, 1]) for (const o of [1.12, 1.24]) m.add(cube, M.gold, s * o, .022, 2.75, .045, .012, 20.2);
    for (const [y, z, w] of [[.08, -9.9, 7.4], [.24, -10.15, 7]]) { m.add(cube, M.trim, 0, y, z - .05, w, .16, 5); m.add(cube, M.gold, 0, y + .07, z + 2.45, w + .06, .035, .05); m.add(cube, M.carpet, 0, y + .084, z + 2, 2.7, .012, 1.04); m.add(cube, M.carpet, 0, y, z + 2.456, 2.7, .15, .02); }
    for (const s of [-1, 1]) {
        m.add(cube, M.brick, s * (WALL + .25), 4, 0, .5, 8, 27); m.add(cube, M.trim, s * (WALL - .06), .45, 0, .14, .9, 27); m.add(cube, M.gold, s * (WALL - .14), .92, 0, .06, .06, 27); m.add(cube, M.trim, s * (WALL - .1), HIGH - .1, 0, .3, .4, 27);
        m.add(cube, M.beam, s * 6.7, HIGH + .22, 0, 3.4, .3, 27);
        // The wall above the columns, and under the painted vault.
        m.add(cube, M.brick, s * 5.1, HIGH + .75, 0, .7, .8, 27); m.add(cube, M.gold, s * 4.72, HIGH + 1.02, 0, .08, .1, 27); m.add(cube, M.trim, s * 4.7, HIGH + .42, 0, .14, .18, 27);
        BAYS.forEach((z, i) => {
            const x = s * (WALL - .04); m.add(cube, M.trim, x, 4.5, z, .16, 4.7, 1.9); m.add(cube, M.glass, x - s * .07, 4.5, z, .1, 4.35, 1.6); m.add(drum, M.trim, x, 6.85, z, 1.9, .16, 1.9, 0, Math.PI / 2); m.add(drum, M.fire, x - s * .06, 6.85, z, 1.45, .1, 1.45, 0, Math.PI / 2); m.add(cube, M.trim, x - s * .1, 2.05, z, .4, .16, 2.2);
            if (i > 3) return;
            // The kings who came before, each on his own block.
            m.add(cube, M.trim, s * 7.05, .1, z, 1.5, .2, 1.5); m.add(cube, M.brick, s * 7.05, .62, z, 1.15, .9, 1.15); m.add(cube, M.trim, s * 7.05, 1.12, z, 1.36, .14, 1.36); m.add(cube, M.gold, s * 6.46, .62, z, .03, .34, .7);
            const king = palaceRat(scene, s * 7.05, 1.18, z, false, true); king.scale.setScalar([3, 2.5, 3.4, 2.7][(i + (s > 0 ? 2 : 0)) % 4]); king.rotation.y = -s * (1.15 - .1 * i);
        });
        for (const { z } of COLUMNS.filter(c => c.x * s > 0)) {
            const x = s * 5.1; m.add(cube, M.trim, x, .14, z, 1.16, .28, 1.16); m.add(drum, M.trim, x, .38, z, 1.02, .22, 1.02); m.add(drum, M.column, x, HIGH / 2, z, .78, HIGH, .78); for (const [y, w] of [[.56, .9], [HIGH - .7, .94], [HIGH - .42, 1.14]]) m.add(drum, M.gold, x, y, z, w, .1, w); m.add(cube, M.trim, x, HIGH - .16, z, 1.3, .36, 1.3);
            // A banner on the inside, a lamp towards the door.
            m.add(cube, M.cloth, x - s * .47, 4.7, z, .04, 2.9, .74, 0, 0, 0x8c1f30); for (const q of [-1, 1]) m.add(cube, M.gold, x - s * .5, 4.7, z + q * .32, .03, 2.9, .04); m.add(cube, M.gold, x - s * .47, 6.17, z, .1, .08, .96); m.add(cone, M.cloth, x - s * .47, 3.08, z, .04, .36, .74, 0, Math.PI, 0x8c1f30);
            m.add(cube, M.iron, x, 2.2, z + .5, .06, .3, .3); m.add(orb, M.lamp, x, 2.42, z + .62, .22, .3, .22); m.add(drum, M.gold, x, 2.26, z + .62, .24, .06, .24); lamps.push([x, 2.45, z + .64]);
            m.add(cube, M.trim, x, HIGH + 1.1, z, .5, .5, .5);
        }
        // Ropes for the court.
        for (const z of [-5.95, -7.55, -9.15, -10.75]) { m.add(drum, M.gold, s * 5.1, .42, z, .07, .84, .07); m.add(orb, M.gold, s * 5.1, .88, z, .13); m.add(drum, M.gold, s * 5.1, .03, z, .3, .06, .3); }
        for (const z of [-6.75, -8.35, -9.95]) for (let i = -5; i <= 5; i++) m.add(orb, M.cloth, s * 5.1, .72 - .16 * (1 - (i / 5) ** 2), z + i * .15, .07, .07, .19, 0, 0, 0x9c1b2e);
        // Fire on both sides of the steps.
        const x = s * 3.05, z = -8.7; m.add(drum, M.trim, x, .5, z, .5, .7, .5); m.add(turned([[0, 0], [.18, .02], [.46, .3], [.5, .42], [.42, .4], [0, .3]]), M.gold, x, .84, z, 1.1); m.add(rubble, M.fire, x, 1.26, z, .62, .28, .62); for (const [dx, dz, h] of [[0, 0, .8], [.2, .08, .5], [-.18, .1, .56], [.03, -.2, .46]]) m.add(cone, h > .7 ? M.lamp : M.fire, x + dx, 1.3 + h / 2, z + dz, .26, h, .26); lamps.push([x, 1.6, z]);
    }
    // The painted vault with its ribs.
    const sky = heaven(); sky.repeat.set(5, 10); const vault = new T.Mesh(new T.CylinderGeometry(4.85, 4.85, 27, 40, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ map: sky, side: T.BackSide, roughness: .9, emissive: 0x26304f, emissiveIntensity: .8 })); vault.geometry.rotateZ(Math.PI); vault.position.y = HIGH + 1.1; vault.scale.y = .72; scene.add(vault);
    const rib = new T.TorusGeometry(4.75, .16, 8, 36, Math.PI); for (const z of [12.75, 8.25, 3.75, -.75, -5.25, -9.75]) m.add(rib, M.trim, 0, HIGH + 1.1, z, 1, .72, 1);
    // Chandeliers of coins and candles.
    const ring = new T.TorusGeometry(1.15, .06, 8, 36).rotateX(Math.PI / 2); for (const z of [8.2, 2.2, -4]) { m.add(cube, M.iron, 0, 8.7, z, .05, 5, .05); m.add(ring, M.gold, 0, 6, z, 1); m.add(ring, M.gold, 0, 6.5, z, .55); m.add(orb, M.gold, 0, 6.15, z, .34); for (let i = 0; i < 10; i++) { const a = i * TAU / 10, x = Math.sin(a) * 1.15, q = z + Math.cos(a) * 1.15; m.add(drum, M.gold, x, 6.07, q, .26, .03, .26); m.add(drum, M.cream, x, 6.22, q, .1, .28, .1); m.add(orb, M.lamp, x, 6.44, q, .09, .17, .09); if (i % 2) lamps.push([x, 6.45, q]); m.add(cube, M.gold, x / 2, 6.03, q * .5 + z * .5, .04, .04, 1.1, a); } }
    // Behind the throne: the great window between two heavy curtains.
    m.add(cube, M.brick, 0, 6, -13.3, 17.4, 12, .5); m.add(cube, M.trim, 0, .6, -13, 17, 1.2, .2);
    const glass = new T.Mesh(new T.CircleGeometry(2.9, 64), new T.MeshBasicMaterial({ map: rose(), transparent: true, fog: false })); glass.position.set(0, 7.3, -12.9); scene.add(glass); m.add(new T.TorusGeometry(3, .2, 10, 64), M.trim, 0, 7.3, -12.95, 1); m.add(new T.TorusGeometry(2.84, .06, 8, 64), M.gold, 0, 7.3, -12.8, 1);
    for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) m.add(drum, M.cloth, s * (2.9 + i * .23), 4.6, -12.75 + (i % 2) * .12, .3, 9.2, .3, 0, 0, i % 2 ? 0x7d1626 : 0x9a2234); m.add(cube, M.gold, s * 3.85, 2.3, -12.5, 2.2, .14, .2); }
}

/** A chair for a giant, with half of a kitchen drawer behind it. */
function throne(scene, M) {
    const root = new T.Group(); root.position.set(THRONE.x, .32, THRONE.z); scene.add(root); const m = masonry(root);
    m.add(cube, M.beam, 0, .16, 0, 3.4, .32, 2.5); m.add(cube, M.wood, 0, .85, 0, 3, 1.1, 2.2); m.add(cube, M.gold, 0, .36, 0, 3.46, .1, 2.56); m.add(cube, M.gold, 0, 1.42, .02, 3.1, .1, 2.3);
    for (const s of [-1, 1]) { m.add(cube, M.gold, s * 1.36, .86, 1.12, .12, 1, .06); m.add(cube, M.gold, s * .62, .86, 1.12, .06, .74, .04); }
    m.add(orb, M.gold, 0, .88, 1.1, .5, .5, .12); m.add(orb, M.paint, 0, .88, 1.14, .3, .3, .12, 0, 0, 0xa3182b);
    m.add(orb, M.cloth, 0, 1.5, .12, 2.7, .46, 2.2, 0, 0, 0x9a1c30); for (const [y, w, turn, tone] of [[1.74, 1.2, .1, 0x2f4f86], [1.9, 1.05, -.2, 0xd9a13c], [2.06, .92, .25, 0x8c1f30]]) { m.add(orb, M.cloth, 0, y, .72, w, .26, w * .86, turn, 0, tone); }
    // Cotton reels carry the arms.
    for (const s of [-1, 1]) { const x = s * 1.5; m.add(drum, M.wood, x, 1.5, .85, .62, .1, .62); m.add(drum, M.cloth, x, 1.86, .85, .46, .64, .46, 0, 0, 0xb0263a); for (let i = 0; i < 7; i++) m.add(drum, M.cloth, x, 1.59 + i * .09, .85, .485, .03, .485, 0, 0, 0x7d1626); m.add(drum, M.wood, x, 2.22, .85, .62, .1, .62); m.add(cube, M.wood, x, 2.34, -.05, .44, .16, 2.1); m.add(cube, M.cloth, x, 2.44, -.05, .4, .07, 1.9, 0, 0, 0x9a1c30); m.add(orb, M.gold, x, 2.5, .95, .3); }
    const back = new T.Group(), b = masonry(back), rays = []; root.add(back); b.add(cube, M.wood, 0, 3.2, -.95, 2.9, 3.6, .3); b.add(cube, M.cloth, 0, 3.2, -.78, 2.3, 3, .1, 0, 0, 0x24365f); for (let i = 0; i < 12; i++) b.add(orb, M.gold, -.8 + i % 4 * .533, 2.4 + Math.floor(i / 4) * .8, -.72, .1); for (const s of [-1, 1]) b.add(cube, M.gold, s * 1.36, 3.2, -.76, .14, 3.6, .12); b.add(cube, M.gold, 0, 5.02, -.8, 2.9, .16, .2); b.finish();
    // Forks, spoons and knives, like the rays of a sun.
    for (let i = 0; i < 13; i++) {
        const a = (i - 6) * .215, tall = i % 2 ? 2.7 : 3.15, kind = ['fork', 'knife', 'spoon'][Math.abs(i - 6) % 3], metal = i % 2 ? M.tin : M.gold;
        const ray = new T.Group(), q = masonry(ray), home = -1.16 - (i % 2) * .1; ray.position.set(0, 3.5, home); root.add(ray); rays.push({ ray, a, home });
        {
            // `lean` turns the handle, so every part is placed along the same ray.
            const put = (geo, along, aside, w, h, d) => q.add(geo, metal, Math.sin(a) * along + Math.cos(a) * aside, Math.cos(a) * along - Math.sin(a) * aside, 0, w, h, d, 0, -a);
            put(cube, tall / 2 + .3, 0, .13, tall, .06);
            if (kind === 'fork') { put(orb, tall + .42, 0, .44, .5, .1); for (const q of [-.16, -.055, .055, .16]) put(cube, tall + .86, q, .055, .62, .05); }
            else if (kind === 'spoon') put(orb, tall + .7, 0, .52, .86, .14); else { put(orb, tall + .78, 0, .3, 1.2, .05); }
            q.finish();
        }
    }
    // The King is a small rat. There is a ladder.
    m.at(1.98, 0, .55, 0, () => { for (const s of [-1, 1]) m.add(cube, M.wood, -.1, 1.15, s * .2, .06, 2.5, .06, 0, .13); for (let i = 0; i < 7; i++) m.add(cube, M.beam, .03 - i * .045, .2 + i * .33, 0, .05, .05, .4); });
    m.finish(); const top = hatModels.crown(); top.scale.setScalar(1.5); top.position.set(0, 5.1, -.85); back.add(top);
    const wheel = yardCheese(1.1); wheel.position.set(-2.35, .02, .35); root.add(wheel); const small = yardCheese(.6); small.position.set(-2.3, .42, .3); small.rotation.y = 2; root.add(small);
    /** 0 is a throne, 1 is what a Captain leaves of it. In between the cutlery comes down. */
    function shatter(v) {
        const lean = T.MathUtils.smoothstep(v, 0, .35); back.rotation.set(-.2 * lean, 0, .1 * lean); root.userData.lean = lean;
        rays.forEach(({ ray, a, home }, i) => {
            const wait = i * 5 % 13 * .035, u = T.MathUtils.clamp((v - wait) / (1 - wait), 0, 1), fall = u * u, s = i % 4 < 2 ? 1 : -1;
            // Half of it lies in front of the seat, the other half hangs behind it.
            if (i % 2) { ray.position.set(s * .5 * fall, 3.5 - 1.5 * fall, home); ray.rotation.set(-.12 * fall, 0, -s * (.35 + i * .03) * fall); }
            else { ray.position.set(-s * .7 * fall, 3.5 + 1.2 * Math.sin(u * Math.PI) - 3.36 * fall, home + (2.45 + i * .025) * fall); ray.rotation.set(0, 0, (a - s * 1.52) * fall + s * 3 * Math.sin(u * Math.PI)); }
        });
    }
    return Object.assign(root, { shatter });
}

function doors(scene, m, M) {
    m.add(cube, M.brick, -5.3, 6, 13.35, 6.8, 12, .5); m.add(cube, M.brick, 5.3, 6, 13.35, 6.8, 12, .5); m.add(cube, M.brick, 0, 8.7, 13.35, 4, 6.6, .5);
    for (const s of [-1, 1]) { m.add(cube, M.trim, s * 2.05, 2.7, 13.1, .5, 5.4, .5); m.add(cube, M.trim, s * 5.3, .45, 13.05, 6, .9, .14); } m.add(cube, M.trim, 0, 5.5, 13.1, 4.7, .5, .56); m.add(orb, M.gold, 0, 5.85, 12.9, .9, .9, .3);
    // The lights of the city, for the moment in which the doors stand open.
    const town = new T.Mesh(new T.PlaneGeometry(9, 7), new T.MeshBasicMaterial({ fog: false, map: canvas(512, 512, (c, w, h) => { const r = dice(6), g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#141a33'); g.addColorStop(.6, '#4a3350'); g.addColorStop(1, '#a8623a'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { const x = r(-20, w), tall = r(90, 250), wide = r(40, 80); c.fillStyle = '#1c1420'; c.fillRect(x, h - tall, wide, tall); c.beginPath(); c.moveTo(x - 8, h - tall); c.lineTo(x + wide / 2, h - tall - 40); c.lineTo(x + wide + 8, h - tall); c.fill(); c.fillStyle = '#ffc266'; for (let k = 0; k < 9; k++) if (r() < .6) c.fillRect(x + 8 + k % 3 * wide / 3.4, h - tall + 16 + Math.floor(k / 3) * 34, 9, 15); } }) })); town.position.set(0, 2.6, 16.5); town.rotation.y = Math.PI; scene.add(town);
    const leaves = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * 1.82, 0, 13.2); scene.add(g); const d = masonry(g); d.add(cube, M.wood, -s * .9, 2.62, 0, 1.78, 5.24, .18); for (const y of [.4, 1.75, 3.1, 4.6]) d.add(cube, M.gold, -s * .9, y, 0, 1.6, .09, .26); for (const x of [.14, 1.62]) d.add(cube, M.gold, -s * x, 2.6, 0, .08, 4.9, .24); for (const q of [-1, 1]) d.add(orb, M.gold, -s * 1.5, 2.3, q * .16, .22); d.finish(); return g; });
    return v => leaves.forEach((g, i) => { g.rotation.y = (i ? -1 : 1) * 1.75 * v; });
}

export function buildPalace() {
    const scene = new T.Scene(), M = materials(), m = masonry(scene), lamps = [], spot = softMap(), r = dice(77);
    scene.background = new T.Color(0x140d12); scene.fog = new T.FogExp2(0x2a1a1c, .014);
    const sky = new T.HemisphereLight(0xc9b6da, 0x5a3626, 1.25), key = new T.DirectionalLight(0xffdfb4, 1.9); key.position.set(9, 15, 5); scene.add(sky, key, key.target);
    key.castShadow = graphics.plan.shadow >= 1; key.shadow.mapSize.setScalar(shadowRes(2048)); Object.assign(key.shadow.camera, { left: -15, right: 15, top: 13, bottom: -13, near: 1, far: 40 }); key.shadow.bias = -.0005; key.shadow.normalBias = .04; key.shadow.autoUpdate = false;
    // As in the city the number of lights never changes.
    const point = (x, y, z, color, power, far) => { const l = new T.PointLight(color, power, far, 1.5); l.position.set(x, y, z); scene.add(l); return l; };
    const fires = [-1, 1].map(s => point(s * 2.7, 2.4, -7.9, 0xff9a4a, 26, 11)), middle = point(0, 5.2, 4.2, 0xffc27c, 34, 16), glow = point(0, 4.6, -7, 0xffd9a0, 13, 9);
    hall(scene, m, M, lamps); const seat = throne(scene, M), pose = doors(scene, m, M); m.finish();

    // Evening light through the coloured windows, on the floor and in the air.
    const beam = new T.MeshBasicMaterial({ map: shaftMap(), color: 0xffd08a, transparent: true, opacity: .13, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }), patch = new T.MeshBasicMaterial({ map: M.glass.map, transparent: true, opacity: .2, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: false });
    for (const z of BAYS) {
        const a = [8.1, 6.4, z], b = [3.1, .04, z - 1.1], pts = [], uv = [0, 1, 1, 1, 1, 0, 0, 0]; for (const [p, q] of [[a, -.8], [a, .8], [b, 1.05], [b, -1.05]]) pts.push(p[0], p[1], p[2] + q);
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const o = new T.Mesh(g, beam); o.renderOrder = 4; scene.add(o);
        const f = new T.Mesh(new T.PlaneGeometry(2, 3.4).rotateX(-Math.PI / 2).rotateZ(0), patch); f.rotation.y = Math.PI / 2; f.position.set(2.6, .03, z - 1.2); f.renderOrder = 2; scene.add(f);
    }
    const halo = (list, color, size, opacity) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list.flat(), 3)); const p = new T.Points(g, new T.PointsMaterial({ map: spot, color, size, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending })); p.renderOrder = 5; scene.add(p); return p; };
    halo(lamps, 0xffa95a, 1.7, .45); const motes = halo(Array.from({ length: 220 }, () => [r(-5, 5), r(.3, 6), r(-11, 12)]), 0xffe0a8, .05, .55);

    // Iron between the columns. It comes out of the floor when somebody is not supposed to leave.
    const iron = new T.Group(), bars = masonry(iron); for (const s of [-1, 1]) for (let i = 0; i < 118; i++) { const z = 12.7 - i * .19; if (COLUMNS.some(c => Math.abs(c.z - z) < .52)) continue; bars.add(drum, M.iron, s * 5.1, 1.05, z, .055, 2.1, .055); bars.add(cone, M.iron, s * 5.1, 2.2, z, .09, .22, .09); } for (const s of [-1, 1]) for (const y of [.35, 1.85]) bars.add(cube, M.iron, s * 5.1, y, 1.5, .07, .07, 22.4); for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) { bars.add(drum, M.iron, s * (3.5 + i * .19), 1.05, -8.1, .055, 2.1, .055); bars.add(cone, M.iron, s * (3.5 + i * .19), 2.2, -8.1, .09, .22, .09); } for (const y of [.35, 1.85]) bars.add(cube, M.iron, s * 4.2, y, -8.1, 1.6, .07, .07); } bars.finish(); iron.position.y = -2.5; iron.visible = false; scene.add(iron);

    // Marks on the floor: where the guard is about to run.
    const lane = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5), new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { tone: { value: new T.Color(0xff5a3c) }, power: { value: 0 }, clock: { value: 0 }, far: { value: 1 } },
        vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'uniform vec3 tone; uniform float power,clock,far; varying vec2 v; void main(){ float x=abs(v.x-.5)*2., along=(1.-v.y)*far, edge=smoothstep(.84,.92,x)*(1.-smoothstep(.97,1.,x)), arrow=smoothstep(.42,.5,fract(along*.8+x*.42-clock*1.6))*(1.-smoothstep(.72,.8,x)); gl_FragColor=vec4(tone,power*(.2+.75*edge+.4*arrow)); }' })); lane.position.y = .05; lane.renderOrder = 6; lane.visible = false; scene.add(lane);
    // The King's list. It is longer than the stairs.
    const paper = new T.Mesh(new T.PlaneGeometry(.62, 1, 1, 90), new T.MeshStandardMaterial({ color: 0xf2dfae, roughness: .9, side: T.DoubleSide })), rod = new T.Mesh(new T.CylinderGeometry(.06, .06, .76, 14).rotateZ(Math.PI / 2), M.gold), ink = new T.InstancedMesh(cube, M.dark, 60), dot = new T.Object3D(); rod.castShadow = paper.receiveShadow = true; paper.frustumCulled = ink.frustumCulled = false; scene.add(paper, rod, ink);
    const START = -8.75, lie = z => palaceFloor({ x: 0, z }) + .04 + (z > -7.2 ? .02 : 0);
    function scroll(to) {
        const on = to > START + .05; paper.visible = rod.visible = ink.visible = on; if (!on) return;
        const p = paper.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const z = START + Math.floor(i / 2) / 90 * (to - START), hang = Math.max(0, START + .5 - z) * 1.1; p.setXYZ(i, i % 2 ? .31 : -.31, lie(z) + hang + .012 * Math.sin(z * 9), z); } p.needsUpdate = true; paper.geometry.computeVertexNormals(); rod.position.set(0, lie(to) + .05, to); rod.rotation.x = to * 14;
        for (let i = 0; i < 60; i++) { const z = START + .75 + i * .26, seen = z < to - .1; dot.position.set((i % 3 - 1) * .02, lie(z) + .016 + .012 * Math.sin(z * 9), z); if (seen) dot.scale.set(.44 - i % 4 * .05, .004, .05); else dot.scale.setScalar(0); dot.updateMatrix(); ink.setMatrixAt(i, dot.matrix); } ink.instanceMatrix.needsUpdate = true;
    }
    scroll(-99);

    // Dust and splinters.
    const BITS = 60, bits = new T.InstancedMesh(new T.DodecahedronGeometry(.5), new T.MeshStandardMaterial({ color: 0xc9b190, roughness: 1 }), BITS), flying = []; bits.frustumCulled = false; scene.add(bits);
    function burst(x, y, z, n = 22, power = 1) { for (let i = 0; i < n; i++) { const a = r(0, TAU), v = r(1, 3.4) * power; flying.push({ x, y, z, vx: Math.sin(a) * v, vy: r(1.6, 4.6) * power, vz: Math.cos(a) * v, size: r(.04, .14), left: r(.6, 1.1), all: 1.1 }); } if (flying.length > BITS) flying.splice(0, flying.length - BITS); }

    const cast = { king: null, guards: [], squires: [], court: [], library: null }, blobs = new T.InstancedMesh(new T.CircleGeometry(.5, 20).rotateX(-Math.PI / 2), M.shadow, 18); blobs.frustumCulled = false; scene.add(blobs);
    const cheese = yardCheese(.13); scene.add(cheese); cheese.visible = false;
    const ready = loadArenaRats().then(async lib => {
        cast.library = lib; const dress = (role, n, size) => { const a = createActor(lib, role, n); a.root.scale.setScalar(size); scene.add(a.root); for (let i = 0; i < 6; i++) a.update(.05, i); return a; };
        cast.king = dress('king', 0, 1.25); cast.guards = [dress('sentinel', 0, 1.45), dress('sentinel', 1, 1.3), dress('sentinel', 2, 1.3)];
        for (let i = 0; i < 6; i++) { const a = dress('sentinel', 3 + i, .8); a.root.visible = false; cast.squires.push(a); await new Promise(done => setTimeout(done)); }
        for (const [i, [role, x, z]] of COURT.entries()) { const a = dress(role, i % 2, 1.15); a.root.position.set(x, 0, z); a.root.rotation.y = Math.atan2(-x, -6 - z); cast.court.push(a); await new Promise(done => setTimeout(done)); }
    });
    // What is left lying about after a fight: a cape, a blade that stands in the floor, a crown. And the crack.
    const cape = new T.Mesh(new T.PlaneGeometry(1.1, .95, 14, 10), new T.MeshStandardMaterial({ color: 0x8c1f30, roughness: .95, side: T.DoubleSide })); { const p = cape.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .05 * Math.sin(p.getX(i) * 11 + p.getY(i) * 4) + .04 * Math.cos(p.getY(i) * 13)); cape.geometry.computeVertexNormals(); } cape.rotation.order = 'YXZ'; cape.castShadow = true;
    const sword = royalBlade(), lost = hatModels.crown(), glare = new T.Group(), hot = new T.MeshBasicMaterial({ color: 0xff8a32, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false }); lost.scale.setScalar(.52);
    let bend = 0; for (let i = 0; i < 15; i++) { const next = (i % 2 ? 1 : -1) * r(.12, .42), x = -3.6 + i * .5, dx = .5, dz = next - bend, o = new T.Mesh(cube, hot); o.position.set(x + dx / 2, .045, -6.55 + (bend + next) / 2); o.scale.set(Math.hypot(dx, dz) + .04, .02, .05 + .1 * Math.sin((i + .5) / 15 * Math.PI)); o.rotation.y = -Math.atan2(dz, dx); glare.add(o); bend = next; }
    for (const o of [cape, sword, lost, glare]) { o.visible = false; scene.add(o); }
    // The evening of the city falls through the open doors, and the shadow of whoever stands in them.
    const spill = new T.Mesh(new T.PlaneGeometry(4.2, 9).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: shaftMap(), color: 0xffa860, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false })), shade = new T.Mesh(new T.CircleGeometry(.5, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x05020a, transparent: true, opacity: 0, depthWrite: false })); spill.rotation.y = Math.PI; spill.position.set(0, .05, 8.6); shade.position.y = .06; spill.renderOrder = 5; shade.renderOrder = 6; spill.visible = shade.visible = false; scene.add(spill, shade);

    let shake = 0, last = 0, frame = 0, serious = 0, broken = 0, risen = 0, sunk = 0; const hidden = []; const COLD = new T.Color(0x9db4e6), { lerp } = T.MathUtils;
    return {
        scene, ready, cast, pose, scroll, burst, cheese, glow, captain: createCaptain(), squad: Array.from({ length: 6 }, () => createCaptain(.8)),
        shake(v) { shake = Math.max(shake, v); },
        /** Things from other files that start out of sight. `warm` draws them once. */
        hidden,
        /** The throne goes down through the floor. 1 is gone. */
        sink(v) { sunk = v; seat.visible = v < .98; },
        shatter(v) { broken = v; seat.shatter(v); },
        /** From the shoulders of the King to the floor. 0 is not there. */
        cloak(v) { cape.visible = v > 0; const e = T.MathUtils.smoothstep(v, 0, 1); cape.position.set(lerp(.42, .95, e), lerp(1.05, .4, e * e), lerp(-8.2, -8.75, e)); cape.rotation.set(lerp(-.15, -Math.PI / 2, e), .5 * e, .35 * e); },
        sword(at, spin = 0, stuck = false) { sword.visible = !!at; if (!at) return; sword.position.set(...at); sword.rotation.set(stuck ? Math.PI / 2 + .16 : spin, 1.2, 0, 'YXZ'); },
        fallenCrown(at) { lost.visible = !!at; if (at) { lost.position.set(...at); lost.rotation.set(1.15, .5, .2); } },
        crack(v) { glare.visible = v > 0; glare.scale.x = Math.max(.001, v); hot.opacity = v * .95; risen = v; },
        /** The doors stand open: light on the floor, and `at` stands in it. */
        evening(v, at = null) { spill.visible = v > .01; spill.material.opacity = .75 * v; shade.visible = v > .01 && !!at; if (at) { shade.position.set(at.x, .06, at.z - 1.9); shade.scale.set(.85, 1, 3.7); shade.material.opacity = .6 * v; } },
        /** The court repairs everything over night. Nobody asks how. */
        restore() { this.sink(0); this.shatter(0); this.cloak(0); this.sword(null); this.fallenCrown(null); this.crack(0); this.evening(0); for (const a of cast.squires) a.root.visible = false; },
        /** `yaw` null hides the lane. It is red, and gold as soon as it leads to the throne. */
        lane(from, yaw = null, long = 0, good = false, power = 1) { lane.visible = yaw !== null; if (!lane.visible) return; lane.position.set(from.x, .05, from.z); lane.rotation.y = yaw; lane.scale.set(1.15, 1, long); lane.material.uniforms.tone.value.set(good ? 0xffc83d : 0xff4a30); lane.material.uniforms.power.value = power; lane.material.uniforms.far.value = long; },
        update(time, dt, people = []) {
            last = time; frame++; if (dt > 0) shake = Math.max(0, shake - dt * 1.3);
            seat.rotation.z = .035 * broken + shake * .05 * Math.sin(time * 47); seat.rotation.x = -shake * .06 * Math.abs(Math.sin(time * 31)); seat.position.y = .32 + .45 * risen * (1 - sunk) - 7 * sunk + shake * .04 * Math.abs(Math.sin(time * 53));
            motes.rotation.y = .06 * Math.sin(time * .1); motes.position.y = .25 * Math.sin(time * .4); lane.material.uniforms.clock.value = time; beam.opacity = (.13 - .06 * serious) + .02 * Math.sin(time * .7);
            fires.forEach((l, i) => { l.intensity = (26 + 14 * serious) * (1 + .1 * Math.sin(time * 11 + i * 2) * Math.sin(time * 4.3 + i)); }); middle.intensity = 34 * (1 - .72 * serious) * (1 + .03 * Math.sin(time * 7));
            for (const b of flying) { b.left -= dt; b.vy -= 11 * dt; b.x += b.vx * dt; b.y = Math.max(.04, b.y + b.vy * dt); b.z += b.vz * dt; } for (let i = flying.length; i--;) if (flying[i].left <= 0) flying.splice(i, 1);
            for (let i = 0; i < BITS; i++) { const b = flying[i]; dot.rotation.set(0, 0, 0); if (b) { dot.position.set(b.x, b.y, b.z); dot.rotation.set(b.left * 9, b.left * 7, 0); dot.scale.setScalar(b.size * Math.min(1, b.left * 4)); } else dot.scale.setScalar(0); dot.updateMatrix(); bits.setMatrixAt(i, dot.matrix); } bits.instanceMatrix.needsUpdate = true; dot.rotation.set(0, 0, 0);
            const feet = [...people, ...cast.guards.map(a => a.root), ...cast.squires.map(a => a.root), ...cast.court.map(a => a.root)]; for (let i = 0; i < 18; i++) { const o = feet[i]; if (o?.visible) { dot.position.set(o.position.x, Math.max(.03, palaceFloor(o.position) + .03), o.position.z); dot.scale.set(.6, 1, .6); } else dot.scale.setScalar(0); dot.updateMatrix(); blobs.setMatrixAt(i, dot.matrix); } blobs.instanceMatrix.needsUpdate = true;
            for (const a of cast.court) if (a.root.visible) a.update(dt, time);
            if (key.castShadow && frame % 2 === 0) key.shadow.needsUpdate = true;
        },
        /** 0 is an evening at court, 1 is a fight: the daylight goes, the fires stay, and the court has left. */
        mood(v) {
            serious = v; sky.intensity = lerp(1.25, .42, v); key.intensity = lerp(1.9, .75, v); key.color.setHex(0xffdfb4).lerp(COLD, v); scene.fog.density = lerp(.014, .036, v); patch.opacity = .2 * (1 - .7 * v);
            for (const a of cast.court) a.root.visible = v < .5;
            iron.visible = v > .02; iron.position.y = -2.5 * (1 - T.MathUtils.smoothstep(v, .15, .85));
        },
        court(move) { for (const a of cast.court) a.play(move ?? a.job.busy); },
        /** Draws everything once behind the curtain, also what is hidden at first. */
        async warm(renderer, camera, player, pause) {
            const cat = player.container, home = cat.parent, was = cat.position.clone(), size = renderer.getViewport(new T.Vector4()), list = [], view = camera.clone(); view.clearViewOffset?.(); scene.add(cat); cat.position.set(0, 0, 3); scroll(3); scene.updateMatrixWorld(true);
            scene.traverse(o => { if (o.isMesh || o.isPoints) { list.push([o, o.visible, o.frustumCulled]); o.frustumCulled = false; } }); const parents = [cheese, cape, sword, lost, glare, ...cast.squires.map(a => a.root), ...hidden].map(o => [o, o.visible]); for (const [o] of parents) o.visible = true;
            view.position.set(0, 5, 12); view.lookAt(0, 2, -8); view.updateMatrixWorld(); renderer.setViewport(0, 0, 2, 2); key.shadow.needsUpdate = true;
            for (const [o] of list) o.visible = true; renderer.render(scene, view); await pause(); renderer.render(scene, view);
            for (const [o, seen, culled] of list) { o.visible = seen; o.frustumCulled = culled; } for (const [o, seen] of parents) o.visible = seen; scroll(-99);
            renderer.setViewport(size); cat.position.copy(was); if (home) home.add(cat); else cat.removeFromParent();
        }
    };
}
