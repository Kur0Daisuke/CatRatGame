import * as T from 'three';
import {sardineTank} from './ratshotProps.js';
import {marketStreet} from './marketStreet.js';
import { graphics, shadowRes } from '../core/graphics.js';
import { barrel, crate, dice, sacks } from './heistProps.js';
import { kingdomActors } from './kingdomActors.js';
import { palaceRat } from './kingdomCity.js';
import { buildHouse, nest } from './kingdomHouses.js';
import { cone, cube, drum, masonry, materials, mosaicMap, orb, rubble, rulerMap, softMap, turned } from './kingdomKit.js';
import { kingdomLife } from './kingdomLife.js';
import { moveCitizens, population } from './kingdomPeople.js';
import { repel } from './kingdomRules.js';
import { buildKart } from './racingKart.js';
import { sideDoors } from './ratshotSets.js';
import { crown } from './royalCrest.js';
import { yardCheese } from './traderStall.js';

/** From the street up to the doors of the palace. */
const STAIRS = { foot: -17.05, run: .23, steps: 8, high: 1.2, half: 1.95 };
/** The stop at the top of the stair tower, beside the viaduct. */
const PLATFORM = { x: -23.7, y: 6.12, z: -8.1 };
const TAU = Math.PI * 2, SMOKE = 60, SPRAY = 180;
/** Both sides of the boulevard, from the arch to the palace. The plots and the walls are those of kingdomPeople.js. */
const FRONT = {
    '-1': [{ kind: 'boot' }, { floors: 3, sign: 'bread' }, { kind: 'crates', entry: 'heist' }, { floors: 4, entry: 'fight' }, { floors: 3, sign: 'crown' }],
    1: [{ kind: 'books' }, { floors: 4, sign: 'apple' }, { floors: 3, entry: 'casino' }, { kind: 'tins' }, { floors: 4, sign: 'clock' }]
};
const BEHIND = {
    '-1': [{ floors: 4, sign: 'needle' }, { floors: 5 }, { kind: 'teapot' }, { floors: 4, sign: 'key' }, { floors: 5 }],
    1: [{ floors: 5 }, { floors: 4, sign: 'cup' }, { floors: 5 }, { floors: 4, entry: 'lab' }, { floors: 5, sign: 'boot' }]
};

function glowPoints(scene, list, color, size, map) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list.flat(), 3));
    const p = new T.Points(g, new T.PointsMaterial({ map, color, size, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending, fog: true })); p.renderOrder = 3; scene.add(p); return p;
}

/** Rock all around, with small houses, roots from the garden above and a drain that lets the moon in. */
function cavern(scene, m, M, r) {
    const cliff = new T.CylinderGeometry(1, 1, 1, 120, 26, true), p = cliff.attributes.position, bump = (a, y) => Math.sin(a * 7 + y * .31) * 1.7 + Math.sin(a * 17 - y * .7) * .8 + Math.sin(a * 41 + y * 1.9) * .3;
    const edge = (a, y) => 39 + bump(a, y) - (y > 16 ? (y - 16) ** 1.5 * .28 : 0);
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), y = (p.getY(i) + .5) * 34 - 1, e = Math.max(4, edge(a, y)); p.setXYZ(i, Math.sin(a) * e, y, Math.cos(a) * e); }
    cliff.computeVertexNormals(); const rock = M.rock.clone(); rock.onBeforeCompile = M.rock.onBeforeCompile; rock.customProgramCacheKey = M.rock.customProgramCacheKey; rock.side = T.BackSide; const wall = new T.Mesh(cliff, rock); wall.receiveShadow = false; scene.add(wall);
    const lid = new T.Mesh(new T.CircleGeometry(24, 48).rotateX(Math.PI / 2), rock); rock.side = T.DoubleSide; lid.position.y = 32; scene.add(lid);
    for (let i = 0; i < 70; i++) { const a = i * 2.4, d = 9 + (i * 7 % 25), h = r(1.5, 7); m.add(cone, M.rock, Math.sin(a) * d, 31.5 - h / 2 - Math.max(0, d - 17) * .55, Math.cos(a) * d, r(1, 2.6), h, r(1, 2.6), a, Math.PI); }
    const bulbs = [];
    for (let i = 0; i < 132; i++) {
        const a = i * TAU / 44 + Math.floor(i / 44) * .07 + r(-.03, .03), y = [1.2, 6.2, 11.4][Math.floor(i / 44)] + r(-1, 1.1), e = edge(a, y) - 1.1; if (Math.cos(a) > .93 && y < 5) continue;
        m.at(Math.sin(a) * e, y, Math.cos(a) * e, a + Math.PI + r(-.25, .25), () => nest(m, r), r(1, 1.35)); if (i % 3 === 0) bulbs.push([Math.sin(a) * (e - 1.4), y + 1.1, Math.cos(a) * (e - 1.4)]);
        // Rope ladders and planks between the ledges.
        if (i % 5 === 0) { m.add(cube, M.wood, Math.sin(a + .07) * (e - .9), y + .02, Math.cos(a + .07) * (e - .9), 4.4, .1, .7, a); m.add(cube, M.beam, Math.sin(a) * (e - 1.1), y - 2.3, Math.cos(a) * (e - 1.1), .9, 4.6, .08, a); }
    }
    // A third row of houses that nobody can walk to.
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) m.at(s * 28.6, 0, 18 - i * 8.6 + r(-.6, .6), -s * Math.PI / 2, () => buildHouse(m, 300 + i * 7 + s, { floors: 3 + (i + (s > 0 ? 1 : 0)) % 3 }));
    for (const [a, d, l] of [[.6, 15, 22], [2.3, 19, 25], [3.9, 17, 20], [5.2, 21, 27], [1.5, 23, 24], [4.6, 11, 15]]) {
        const x = Math.sin(a) * d, z = Math.cos(a) * d, curve = new T.CatmullRomCurve3([[x * .3, 33, z * .3], [x * .8, 30, z * .8], [x * 1.25, 25, z * 1.25], [x * 1.6, 17, z * 1.6], [x * 1.72, 32 - l, z * 1.72]].map(v => new T.Vector3(...v)));
        const root = new T.TubeGeometry(curve, 40, .75, 9), q = root.attributes.position, ring = 10; for (let i = 0; i < q.count; i++) { const k = 1 - Math.floor(i / ring) / 41 * .82, c = curve.getPointAt(Math.min(1, Math.floor(i / ring) / 40)); q.setXYZ(i, c.x + (q.getX(i) - c.x) * k, c.y + (q.getY(i) - c.y) * k, c.z + (q.getZ(i) - c.z) * k); } root.computeVertexNormals(); const o = new T.Mesh(root, M.post); o.castShadow = false; scene.add(o);
    }
    // The drain cover of the backyard, seen from below.
    m.add(drum, M.iron, 0, 31.2, -3, 8.6, .5, 8.6); m.add(drum, new T.MeshBasicMaterial({ color: 0xa9cdf2, fog: false }), 0, 30.95, -3, 7.4, .1, 7.4); for (let i = -4; i <= 4; i++) m.add(cube, M.iron, i * .85, 30.8, -3, .3, .3, 7.6);
    const beam = new T.Mesh(new T.CylinderGeometry(3.4, 8.5, 30, 32, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { clock: { value: 0 } },
        vertexShader: 'varying vec2 v; varying float rim; void main(){ v=uv; vec3 n=normalize(normalMatrix*normal), e=normalize(-(modelViewMatrix*vec4(position,1.)).xyz); rim=abs(dot(n,e)); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'uniform float clock; varying vec2 v; varying float rim; void main(){ float s=.75+.25*sin(v.x*60.+clock*.3)*sin(v.x*23.-clock*.2); gl_FragColor=vec4(vec3(.36,.55,.85)*pow(rim,1.6)*s*(.05+.17*v.y),1.); }' })); beam.position.set(0, 16, -3); scene.add(beam);
    return { bulbs, beam };
}

function palace(scene, m, M, block, lamps, walls) {
    block(0, -23, 25, 7);
    m.add(cube, M.brick, 0, 5.4, -23.6, 24, 10.8, 5); m.add(cube, M.trim, 0, 10.9, -23.6, 24.6, .35, 5.6);
    for (let i = -11; i <= 11; i++) m.add(cube, M.trim, i * 1.06, 11.45, -21.05, .6, .8, .4);
    for (const s of [-1, 1]) for (const x of [4.9, 8.3]) { m.add(cube, M.trim, s * x, 5.6, -21, 1.5, 5.4, .2); m.add(cube, M.glass, s * x, 5.6, -20.94, 1.16, 5, .2); m.add(cube, M.trim, s * x, 2.7, -20.85, 1.8, .24, .5); }
    // The middle of it, with the gate, a balcony and the clock.
    m.add(cube, M.brick, 0, 8.6, -22.6, 7, 17.2, 5.2); m.add(cube, M.trim, 0, 17.3, -22.6, 7.6, .4, 5.8); m.add(cone, M.tile, 0, 20.6, -22.6, 8.6, 6.4, 8.6, Math.PI / 4, 0, 0x5f7390); m.add(orb, M.gold, 0, 24, -22.6, .9);
    for (const s of [-1, 1]) {
        m.add(drum, M.column, s * 3.55, 8.8, -20.3, 1.3, 17.6, 1.3); for (const y of [.5, 5.9, 11, 16.8]) m.add(drum, M.trim, s * 3.55, y, -20.3, 1.62, .42, 1.62); m.add(cone, M.tile, s * 3.55, 19.1, -20.3, 1.9, 3, 1.9, 0, 0, 0x5f7390); m.add(orb, M.gold, s * 3.55, 20.7, -20.3, .34);
        for (const [x, h, w] of [[7, 14.5, 2.6], [11.6, 17.5, 3.6]]) { m.add(drum, M.column, s * x, h / 2, -21.8, w, h, w); for (const y of [3, h * .55, h - .3]) m.add(drum, M.trim, s * x, y, -21.8, w + .36, .34, w + .36); m.add(cone, M.tile, s * x, h + 2.4, -21.8, w + 1.1, 5, w + 1.1, 0, 0, x > 9 ? 0x5f7390 : 0xa4473a); m.add(orb, M.gold, s * x, h + 5, -21.8, .5); for (const y of [h * .4, h * .74]) { m.add(cube, M.beam, s * x, y, -21.8 + w / 2, .74, 1.24, .16); m.add(cube, M.panes[0], s * x, y, -21.76 + w / 2, .56, 1.04, .14); } }
        // Banners, fire bowls and two of the kings who came before.
        m.add(cube, M.cloth, s * 3.0, 9.2, -19.62, 1, 5.2, .06, 0, 0, 0x8c1f30); m.add(cube, M.gold, s * 3.0, 11.9, -19.6, 1.3, .1, .14); for (const q of [-1, 1]) m.add(cube, M.gold, s * 3.0 + q * .44, 9.2, -19.57, .05, 5.2, .06);
        const mark = new T.Mesh(new T.PlaneGeometry(.94, .94), new T.MeshBasicMaterial({ map: goldCrown(), transparent: true })); mark.position.set(s * 3.0, 9.8, -19.56); scene.add(mark);
        m.add(cube, M.trim, s * 5.55, .75, -19.4, 1.5, 1.5, 1.2); m.add(cube, M.gold, s * 5.55, 1.54, -19.4, 1.64, .1, 1.34); const king = palaceRat(scene, s * 5.55, 1.58, -19.45, false, true); king.scale.setScalar(3.2); king.rotation.y = -s * .3;
        const fx = s * 2.08, fz = STAIRS.foot + .16; m.add(turned([[0, 0], [.18, .02], [.46, .3], [.5, .42], [.42, .4], [0, .3]]), M.gold, fx, 1.05, fz, .8); lamps.push([fx, 1.5, fz, 1.5]); m.add(rubble, M.fire, fx, 1.36, fz, .48, .22, .48); for (const [dx, dz, h] of [[0, 0, .62], [.15, .06, .42], [-.13, .09, .46], [.02, -.15, .38]]) m.add(cone, h > .5 ? M.lamp : M.fire, fx + dx * .8, 1.4 + h / 2, fz + dz * .8, .2, h, .2);
    }
    // Eight steps up to the doors, with a wall on each side.
    for (let j = 0; j < STAIRS.steps; j++) {
        const y = (j + 1) * STAIRS.high / STAIRS.steps, z = STAIRS.foot - j * STAIRS.run, back = -19.7, wide = 3.9; m.add(cube, M.trim, 0, y / 2, (z + back) / 2, wide, y, z - back, 0, 0, j % 2 ? 0xd9ccb8 : 0xc9bba6);
        m.add(cube, M.carpet, 0, y + .008, z - STAIRS.run / 2 + .01, 2.5, .016, STAIRS.run + .02); m.add(cube, M.carpet, 0, y - .07, z + .008, 2.5, .15, .016); m.add(cube, M.gold, 0, y + .018, z - STAIRS.run + .02, 2.5, .024, .03);
        for (const s of [-1, 1]) { m.add(cube, M.brick, s * 2.08, (y + .42) / 2, z - STAIRS.run / 2, .3, y + .42, STAIRS.run); m.add(cube, M.trim, s * 2.08, y + .45, z - STAIRS.run / 2, .4, .08, STAIRS.run + .02); }
    }
    m.add(cube, M.carpet, 0, STAIRS.high + .009, -19.3, 2.5, .018, .9);
    for (const s of [-1, 1]) { m.add(cube, M.brick, s * 2.08, .81, -19.3, .3, 1.62, .9); m.add(cube, M.trim, s * 2.08, 1.65, -19.3, .4, .08, .9); m.add(cube, M.trim, s * 2.08, .5, STAIRS.foot + .16, .5, 1, .5); m.add(cube, M.gold, s * 2.08, 1.02, STAIRS.foot + .16, .58, .06, .58); walls.push({ x: s * 2.08, z: -18.2, w: .34, d: 2.9, low: true, rail: true }); }
    m.add(cube, M.dark, 0, 3.5, -19.98, 3.7, 4.8, .1); for (const s of [-1, 1]) { m.add(cube, M.wood, s * .84, 3.2, -19.9, 1.64, 4, .2); for (let k = 0; k < 4; k++) m.add(cube, M.gold, s * .84, 1.75 + k * 1, -19.8, 1.36, .07, .06); for (const x of [.2, 1.5]) m.add(cube, M.gold, s * x, 3.2, -19.8, .07, 3.8, .06); m.add(orb, M.gold, s * .26, 3, -19.72, .2); m.add(cube, M.trim, s * 1.95, 3.1, -19.85, .4, 4.2, .4); }
    m.add(drum, M.wood, 0, 5.2, -19.9, 3.3, .2, 3.3, 0, 0, null, Math.PI / 2); m.add(new T.TorusGeometry(.5, .06, 8, 24, Math.PI), M.trim, 0, 5.2, -19.8, 4, 4, 3);
    m.add(cube, M.trim, 0, 7.55, -19.7, 3.8, .24, 1.5); for (let i = -6; i <= 6; i++) m.add(drum, M.trim, i * .29, 7.95, -19.05, .1, .62, .1); m.add(cube, M.trim, 0, 8.3, -19.05, 3.8, .12, .2); m.add(cube, M.beam, 0, 8.75, -20, 1.9, 2.3, .16); m.add(cube, M.fire, 0, 8.7, -19.94, 1.6, 2.1, .1); m.add(cube, M.wood, 0, 7.88, -19.35, .62, .42, .5); for (const s of [-1, 1]) m.add(cube, M.gold, s * .22, 7.88, -19.08, .05, .3, .03);
    return { balcony: new T.Vector3(0, 7.67, -19.55) };
}
let crownFace = null;
const goldCrown = () => crownFace ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#e8b84c'; crown(x, 128, 132, 200); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; return map; })();

/** Market, fountain, notices, lamps and everything else that stands in the street. */
function streets(scene, m, M, r, block, walls, lamps) {
    const floor = new T.Mesh(new T.CircleGeometry(46, 64).rotateX(-Math.PI / 2), M.cobble); floor.receiveShadow = true; scene.add(floor);
    const round = new T.Mesh(new T.CircleGeometry(5.6, 64).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: mosaicMap(), transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -1 })); round.position.set(0, .008, 1); round.receiveShadow = true; scene.add(round);
    for (const s of [-1, 1]) {
        // Pavement in front of the houses, and rails for the carts.
        m.add(cube, M.trim, s * 5.62, .012, .8, .62, .024, 41, 0, 0, 0x8f8378); 
        for (const o of [0, .24]) m.add(cube, M.iron, s * (3.7 + o), .006, 0, .05, .014, 50);
        for (let j = 0; j < 9; j++) {
            const x = s * 4.65, z = 21 - j * 5.4; block(x, z, .28, .28);
            m.add(drum, M.iron, x, .16, z, .34, .32, .34); m.add(drum, M.iron, x, 1.3, z, .09, 2.5, .09); m.add(orb, M.gold, x, .36, z, .2); m.add(cube, M.iron, x - s * .22, 2.5, z, .55, .05, .05); m.add(cube, M.iron, x - s * .1, 2.34, z, .05, .36, .05, 0, -s * .8);
            m.add(orb, M.lamp, x - s * .46, 2.2, z, .27, .34, .27); m.add(cone, M.iron, x - s * .46, 2.44, z, .4, .2, .4); m.add(drum, M.gold, x - s * .46, 2.02, z, .16, .05, .16); lamps.push([x - s * .46, 2.2, z, 1]);
        }
        // Stalls under striped cloth.
        const x = s * 4.53; walls.push({ x, z: 9.15, w: .62, d: 1.68, low: true });
        m.add(cube, M.wood, x, .17, 9.15, .62, .34, 1.68); m.add(cube, M.trim, x, .35, 9.15, .68, .04, 1.76); for (const z of [8.36, 9.94]) m.add(drum, M.beam, x + s * .3, .95, z, .07, 1.9, .07);
        for (let i = 0; i < 8; i++) m.add(cube, M.cloth, x - s * .04, 1.86, 8.33 + i * .234, 1.16, .025, .234, 0, s * .3, i % 2 ? 0xf4e6c6 : s < 0 ? 0xb8862e : 0x3f7a4c);
        for (let j = 0; j < 7; j++) for (let k = -1; k <= 1; k++) { const px = x + k * .19, pz = 8.5 + j * .22; if (s < 0) { m.add(orb, M.paint, px, .43, pz, .17, .13, .22, r(-.3, .3), 0, [0xd9953f, 0xc97f2c, 0xe2ad5c][(j + k + 3) % 3]); } else m.add(orb, M.paint, px, .44, pz, .17, .16, .17, 0, 0, j < 3 ? 0xc4362b : j < 5 ? 0x8ea33f : 0xe0932f); }
        for (const z of [-5, 4.55, 12.53]) { const bx = s * 11.45; walls.push({ x: bx, z, w: 1.5, d: .78, low: true }); for (const [i, o] of [-.42, .42].entries()) { const b = i ? crate(3 + i, z > 5) : barrel(4 + z); b.scale.setScalar(i ? .72 : .78); b.position.set(bx + o, 0, z); b.rotation.y = r(-.3, .3); scene.add(b); } }
        for (const [make, z, k, dx] of [[crate(12, true), 11.45, .52, 0], [sacks(3), 12.35, .56, .04], [barrel(8), 6.95, .56, 0], [crate(5), -2.7, .56, 0], [sacks(9), -11.9, .56, .03], [crate(7, true), 14.6, .5, .05]]) { make.position.set(s * (5.62 + dx), 0, z); make.scale.setScalar(k); make.rotation.y = r(-.5, .5); scene.add(make); }
    }
    for (const [x, z, k] of [[-5.55, 7.5, .5], [5.6, 7.62, .42]]) { const w = yardCheese(k); w.position.set(x, .02, z); w.rotation.y = 2; scene.add(w); }
    // The carpet to the palace.
    m.add(cube, M.carpet, 0, .014, -13.9, 2.92, .02, 6.4); for (const s of [-1, 1]) for (const o of [1.24, 1.36]) m.add(cube, M.gold, s * o, .022, -13.9, .045, .02, 6.4);
    // Royal notices.
    walls.push({ x: -3.72, z: 15.37, w: 1.27, d: .22 });
    for (const x of [-4.26, -3.18]) m.add(cube, M.beam, x, .75, 15.37, .1, 1.5, .12); m.add(cube, M.wood, -3.72, .92, 15.37, 1.2, .86, .1); for (const s of [-1, 1]) m.add(cube, M.tile, -3.72 + s * .36, 1.52, 15.37, .84, .05, .42, 0, -s * .34, 0xa4473a);
    for (let j = -1; j <= 1; j++) { const x = -3.72 + j * .37; m.add(cube, M.cream, x, .92, 15.43, .31, .5, .012, 0, .08 * j); m.add(orb, M.paint, x, 1.12, 15.45, .055, .055, .03, 0, 0, 0xb3261f); for (let n = 0; n < 5; n++) m.add(cube, M.dark, x, 1.04 - n * .06, 15.44, .2 - n % 2 * .05, .014, .006, 0, .08 * j); }
    // Lanterns and pennants across the street.
    const strings = [];
    for (const z of [14.2, 6, -2.4, -9.2]) for (let j = -14; j <= 14; j++) {
        const x = j * .41, y = 4.1 + x * x * .028; m.add(cube, M.iron, x, y, z, .43, .02, .02, 0, Math.atan(.056 * x));
        if (j % 4 === 0) { m.add(orb, M.lamp, x, y - .2, z, .24, .3, .24, 0, 0, j % 8 ? 0xffb45c : 0xffe6ac); m.add(drum, M.gold, x, y - .04, z, .13, .05, .13); strings.push([x, y - .2, z]); } else m.add(cone, M.cloth, x, y - .15, z, .22, .3, .03, 0, Math.PI, [0x8c1f30, 0xe0a748, 0x2f6a86][(j + 60) % 3]);
    }
    // The fountain: a king of gold, and next to him a place where somebody used to sit.
    block(0, 1, 4.7, 4.7); const basin = turned([[2.3, 0], [2.36, .1], [2.24, .16], [2.24, .46], [2.38, .52], [2.38, .62], [2.1, .62], [2.08, .3], [0, .3]], 56), bowl = turned([[0, 0], [.3, .02], [.36, .5], [.3, .72], [.9, .98], [1.24, 1.14], [1.26, 1.22], [1.12, 1.2], [.7, 1.08], [0, 1.06]], 40);
    m.add(basin, M.trim, 0, 0, 1, 1); m.add(bowl, M.trim, 0, .3, 1, 1.05, 1.15, 1.05); const water = [new T.Mesh(new T.CircleGeometry(2.12, 48).rotateX(-Math.PI / 2), M.water), new T.Mesh(new T.CircleGeometry(1.2, 40).rotateX(-Math.PI / 2), M.water)]; water[0].position.set(0, .5, 1); water[1].position.set(0, 1.66, 1); scene.add(...water);
    m.add(cube, M.trim, 0, 1.9, 1, 1.34, .5, .62); m.add(cube, M.gold, 0, 2.17, 1, 1.46, .06, .72); const old = palaceRat(scene, -.34, 2.2, 1.02, false, true); old.scale.setScalar(1.75);
    for (const [dx, dz] of [[.24, .1], [.46, -.08]]) { m.add(orb, M.dark, dx, 2.21, 1 + dz, .13, .012, .1); for (let i = 0; i < 4; i++) m.add(orb, M.dark, dx - .075 + i * .05, 2.21, 1 + dz + .09 - Math.abs(i - 1.5) * .012, .04, .012, .05); }
    return { strings, water };
}

/** The stairs from the garden end in a brick tower. Its door opens to the platform. */
function station(m, M, block) {
    const { x, y, z } = PLATFORM, b = z + 2.55; block(x, b, 3.9, 2.6);
    m.add(cube, M.brick, x, y / 2 - .1, b, 3, y - .2, 2.4); for (const s of [-1, 1]) m.add(cube, M.brick, x + s * 1.12, y + 1.25, b, .76, 2.7, 2.4); m.add(cube, M.brick, x, y + 3.15, b, 3, 1.3, 2.4); m.add(cube, M.trim, x, y + 3.85, b, 3.3, .22, 2.7); m.add(cone, M.tile, x, y + 5, b, 4.4, 2.2, 4, Math.PI / 4, 0, 0xa4473a); m.add(orb, M.gold, x, y + 6.15, b, .3);
    m.add(cube, M.fire, x, y + 1.2, b + .4, 1.5, 2.6, .1); m.add(cube, M.trim, x, y - .02, b, 1.6, .1, 2.4); for (const s of [-1, 1]) m.add(cube, M.trim, x + s * .8, y + 1.2, b - 1.24, .16, 2.5, .14); m.add(cube, M.trim, x, y + 2.5, b - 1.24, 1.9, .2, .2);
    m.add(cube, M.wood, x, y - .08, z - .35, 3.3, .14, 3.2); for (let i = -6; i <= 6; i++) m.add(cube, M.beam, x + i * .25, y - .005, z - .35, .02, .012, 3.2); m.add(cube, M.trim, x, y - .01, z - 1.86, 3.3, .05, .16, 0, 0, 0xf0cf6a);
    for (const s of [-1, 1]) { m.add(cube, M.beam, x + s * 1.45, y / 2 - .1, z - 1.5, .2, y - .1, .2); m.add(drum, M.iron, x + s * 1.5, y + 1, z - .1, .07, 2, .07); m.add(cube, M.iron, x + s * 1.5, y + .85, z - .5, .05, .05, 2.2); m.add(orb, M.lamp, x + s * 1.5, y + 2.1, z - .1, .28, .34, .28); m.add(cone, M.iron, x + s * 1.5, y + 2.34, z - .1, .4, .18, .4); }
}

function railway(scene, m, M, block) {
    const ruler = new T.MeshStandardMaterial({ map: rulerMap(), roughness: .6 });
    for (let i = -4; i <= 4; i++) { m.add(cube, ruler, i * 8, 5.86, -11, 7.96, .16, 2.1); m.add(cube, M.beam, i * 8, 5.6, -11, 8, .36, 1.5); }
    for (const s of [-1, 1]) { m.add(cube, M.iron, 0, 6, -11 + s * .55, 70, .1, .08); m.add(cube, M.iron, 0, 6.42, -11 + s * 1, 70, .04, .04); for (let x = -34; x <= 34; x += 2) m.add(cube, M.iron, x, 6.18, -11 + s * 1, .05, .5, .05); }
    for (let x = -25; x <= 25; x += 10) { block(x, -11, .88, 1.6); m.add(cube, M.brick, x, 2.7, -11, .88, 5.4, 1.6); for (const y of [.2, 3.9]) m.add(cube, M.trim, x, y, -11, 1.06, .3, 1.78); }
    const span = new T.TorusGeometry(4.55, .24, 8, 30, Math.PI); for (let x = -30; x <= 30; x += 10) for (const q of [-.66, .66]) m.add(span, M.trim, x, 3.95, -11 + q, 1, .33, 1);
    const train = new T.Group(), carts = []; scene.add(train);
    for (const [i, color] of [0x2f6a86, 0xb8402f, 0xc99a34, 0x4d7a4a, 0x7a4a8c].entries()) { const k = buildKart('sardine', { color, number: String(5 - i) }); k.root.rotation.y = Math.PI / 2; k.root.scale.setScalar(1.45); k.root.position.set(-i * 3.1, 6.05, -11); train.add(k.root); carts.push(k); if (i !== 1) { const rider = palaceRat(k.seat, 0, 0, 0, i === 0); rider.scale.setScalar(.8); } if (i) { const bar = new T.Mesh(cube, M.iron); bar.scale.set(.5, .06, .08); bar.position.set(-i * 3.1 + 1.55, 6.4, -11); train.add(bar); } }
    station(m, M, block);
    return { train, carts };
}

/** The spiral stairs behind the gate, 90 metres away from everything else. */
function stairwell(scene, M) {
    const shaft = new T.Group(); shaft.position.set(0, 0, 90); scene.add(shaft); const s = masonry(shaft, { shadows: false }), lights = [];
    for (let i = 0; i < 68; i++) {
        const a = i * .18, y = 17 - i * .24, at = d => [Math.sin(a) * d, Math.cos(a) * d];
        const [x, z] = at(2.55); s.add(cube, M.trim, x, y, z, .7, .26, 2.7, a, 0, 0xa89880); s.add(cube, M.brick, ...((([p, q]) => [p, y + 1, q])(at(4.3))), 1, 4.2, .5, a);
        if (i % 6 === 0) { const [p, q] = at(3.94); s.add(cube, M.iron, p, y + 1.35, q, .1, .5, .16, a); s.add(orb, M.lamp, p * .96, y + 1.7, q * .96, .24, .3, .24); lights.push([p * .95, y + 1.7, q * .95 + 90]); }
        if (i % 9 === 4) { const [p, q] = at(3.95); s.add(drum, M.post, p, y + 1, q, .3, 4.4, .3); s.add(drum, M.gold, p * .9, y + .4, q * .9, .16, 5, .16); }
        if (i % 13 === 7) { const [p, q] = at(4.02); s.add(cube, M.cloth, p, y + 1.6, q, .9, 1.5, .05, a, 0, 0x8c1f30); s.add(cube, M.gold, p * .995, y + 2.35, q * .995, 1.1, .07, .08, a); }
    }
    for (const x of [-.8, -.25, .25, .8]) s.add(drum, M.gold, x, 9, 0, .22, 24, .22); 
    // The bottom: a floor, a wall all around and an arch towards the light.
    const door = 13; s.add(drum, M.cobble, 0, .8, 0, 9.4, .1, 9.4);
    for (let i = 0; i < 35; i++) { const a = 68 * .18 + i * .18, off = Math.atan2(Math.sin(a - door), Math.cos(a - door)); if (Math.abs(off) < .24) s.add(cube, M.brick, Math.sin(a) * 4.3, 4.9, Math.cos(a) * 4.3, 1, 3.6, .5, a); else s.add(cube, M.brick, Math.sin(a) * 4.3, 2.9, Math.cos(a) * 4.3, 1, 4.2, .5, a); }
    s.at(Math.sin(door) * 4.3, .85, Math.cos(door) * 4.3, door, () => {
        for (const q of [-1, 1]) { s.add(cube, M.trim, q * .92, 1.15, -.04, .3, 2.3, .7); s.add(cube, M.brick, q * .98, 1.2, 1.2, .3, 2.6, 2); s.add(orb, M.lamp, q * 1.25, 1.9, -.42, .24, .3, .24); s.add(cube, M.iron, q * 1.25, 1.62, -.36, .09, .4, .12); }
        s.add(cube, M.trim, 0, 2.35, -.04, 2.3, .26, .74); s.add(cube, M.brick, 0, 2.5, 1.2, 2.2, .3, 2); s.add(cube, M.trim, 0, -.02, 1.2, 1.9, .1, 2.2); s.add(drum, M.gold, 0, 2.86, -.3, .8, .1, .8, 0, 0, null, Math.PI / 2); s.add(cube, M.lamp, 0, 1.2, 2.1, 2.2, 2.6, .1);
    });
    for (const q of [-1, 0, 1]) lights.push([Math.sin(door + q * .29) * 4, q ? 2.75 : 2, 90 + Math.cos(door + q * .29) * (q ? 4 : 5.6)]); s.finish();
    return { shaft, lights };
}

export function buildKingdom(rank) {
    const scene = new T.Scene(), M = materials(), m = masonry(scene), r = dice(2024), walls = [], people = population(), lamps = [], smokers = [], ticks = [], far = masonry(scene, { shadows: false });
    const block = (x, z, w, d) => walls.push({ x, z, w, d });
    scene.background = new T.Color(0x18141f); scene.fog = new T.FogExp2(0x2c2536, .0165);
    const sky = new T.HemisphereLight(0x8fa6d8, 0x5a3a2a, 1.15), key = new T.DirectionalLight(0xbdd4ff, 1.7); scene.add(sky, key, key.target);
    key.castShadow = graphics.plan.shadow >= 1; key.shadow.mapSize.setScalar(shadowRes(2048)); Object.assign(key.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 46 }); key.shadow.bias = -.0006; key.shadow.normalBias = .04; key.shadow.autoUpdate = false;
    const point = (x, y, z, color, power, far) => { const l = new T.PointLight(color, power, far, 1.5); l.position.set(x, y, z); scene.add(l); return l; };
    // Warm light in the street. The lamps themselves only glow, or every wall would have to ask all of them.
    const all = graphics.plan.shadow > .5, warm = [point(0, 3.4, 15.5, 0xffb876, 34, 15), point(0, 3.2, 8.4, 0xffab5e, 31, 15), point(0, 3.6, -6.5, 0xffb876, 31, 15), point(0, 4.2, -15.6, 0xffa659, 36, 15)].filter((l, i) => all || i % 3 === 0 || !scene.remove(l)), follow1 = point(0, 2, 0, 0xffc98a, 7, 6);

    const spot = softMap(), doors = sideDoors(spot); let casinoDoor;
    for (const s of [-1, 1]) for (const [row, plots] of [FRONT[s], BEHIND[s]].entries()) plots.forEach((plot, i) => {
        const x = s * (8.8 + row * 10), z = 18 - i * 8.5, turn = -s * Math.PI / 2; block(x, z, 6.2, 5.4); let chimney = null;
        m.at(x, 0, z, turn, () => { chimney = buildHouse(m, 40 + i * 13 + row * 5 + s, { ...plot, turned: row === 0 }); });
        if (chimney) smokers.push([x + Math.sin(turn) * chimney.z + Math.cos(turn) * chimney.x, chimney.y, z + Math.cos(turn) * chimney.z - Math.sin(turn) * chimney.x]);
        if (plot.entry) { const d = doors[plot.entry], out = plot.entry === 'heist' ? 2.52 : 2.94; d.group.traverse(o => { if (o.isMesh) o.castShadow = false; }); d.group.position.set(x - s * out, 0, z); d.group.rotation.y = turn; scene.add(d.group); ticks.push(d.tick); if (plot.entry === 'casino') casinoDoor = { x: x - s * 3.6, z }; }
    });
    const { bulbs, beam } = cavern(scene, far, M, r), { balcony } = palace(scene, m, M, block, lamps, walls), { strings, water } = streets(scene, m, M, r, block, walls, lamps), { train, carts } = railway(scene, m, M, block), { shaft, lights } = stairwell(scene, M);
    // Washing between the houses of the back lanes.
    for (const s of [-1, 1]) for (const z of [15.8, 7.2, -9.4]) for (let j = 0; j < 6; j++) { const x = s * (12 + j * .68), y = 3.3 - Math.sin((j + .5) / 6 * Math.PI) * .22; m.add(cube, M.cream, x, y + .3, z, .7, .015, .015); m.add(cube, M.cloth, x, y, z, .42, r(.4, .62), .02, 0, r(-.05, .05), [0xe9e2d6, 0xb8402f, 0x2f6a86, 0xe0b04c, 0x8aa38a][(j + (s > 0 ? 2 : 0)) % 5]); }
    // The way back up.
    block(0, 24, 6, 2); for (const x of [-2.4, 2.4]) { m.add(cube, M.brick, x, 2, 24, 1.1, 4, 2); m.add(cube, M.trim, x, .2, 23.95, 1.3, .4, 2.2); m.add(orb, M.lamp, x, 2.6, 22.85, .3, .38, .3); lamps.push([x, 2.6, 22.8, 1.2]); }
    m.add(cube, M.trim, 0, 4.25, 24, 6.2, .5, 2.2); m.add(cone, M.tile, 0, 5.3, 24, 7.6, 1.7, 3, 0, 0, 0xa4473a); m.add(cube, M.dark, 0, 2, 24.2, 3.8, 4, .6); for (let i = 0; i < 9; i++) m.add(cube, M.trim, 0, .16 + i * .28, 23.3 + i * .09, 3.5 - i * .05, .07, .3, 0, 0, 0x9a8b78); m.add(cube, M.fire, 0, 2.9, 23.93, 2.6, .9, .05);
    const over = new T.Mesh(new T.PlaneGeometry(1.5, 1.5), new T.MeshBasicMaterial({ map: goldCrown(), transparent: true })); over.position.set(0, 4.75, 22.6); over.rotation.y = Math.PI; scene.add(over);
    const shops=marketStreet(scene,m,M,walls,people);
    m.finish(); far.finish();

    // Pools of light under every lamp, and a haze around it.
    const pools = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: spot, color: 0xff9a48, transparent: true, opacity: .34, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 }), lamps.length), pose = new T.Object3D(); pools.renderOrder = 2;
    lamps.forEach(([x, , z, k], i) => { pose.position.set(x, .03, z); pose.rotation.set(0, 0, 0); pose.scale.setScalar(4.6 * k); pose.updateMatrix(); pools.setMatrixAt(i, pose.matrix); }); scene.add(pools);
    glowPoints(scene, lamps.map(l => l.slice(0, 3)), 0xffa95a, 2.1, spot); glowPoints(scene, strings, 0xffb868, 1.1, spot); glowPoints(scene, bulbs, 0xffb060, 3.4, spot); glowPoints(scene, lights, 0xffa95a, 2, spot);
    // The number of lights never changes. Every change makes the graphics card build all materials again, which takes seconds.
    const shaftLamp = follow1;

    // Smoke from the chimneys, dust in the moonlight and water in the air.
    const smokeAt = new Float32Array(SMOKE * 3), smokeGeo = new T.BufferGeometry(); smokeGeo.setAttribute('position', new T.BufferAttribute(smokeAt, 3)); const smoke = new T.Points(smokeGeo, new T.PointsMaterial({ map: spot, color: 0x8b8596, size: 2, transparent: true, opacity: .16, depthWrite: false })); smoke.frustumCulled = false; scene.add(smoke);
    const dust = new Float32Array(900); for (let i = 0; i < 900; i += 3) { const a = r(0, TAU), d = Math.sqrt(r()) * 22; dust[i] = Math.sin(a) * d; dust[i + 1] = r(.3, 14); dust[i + 2] = Math.cos(a) * d; } const dustGeo = new T.BufferGeometry(); dustGeo.setAttribute('position', new T.BufferAttribute(dust, 3)); const motes = new T.Points(dustGeo, new T.PointsMaterial({ color: 0xffd9a3, transparent: true, opacity: .5, size: .045, depthWrite: false })); scene.add(motes);
    const spray = new T.InstancedMesh(new T.OctahedronGeometry(.5), new T.MeshBasicMaterial({ color: 0xb9ecf2, transparent: true, opacity: .8 }), SPRAY); spray.frustumCulled = false; scene.add(spray);
    // The clock above the audience doors.
    const clock = new T.Group(); clock.position.set(0, 13.6, -19.95); scene.add(clock); const dial = (mat, size, z) => { const o = new T.Mesh(drum, mat); o.rotation.x = Math.PI / 2; o.scale.set(size, .15, size); o.position.z = z; clock.add(o); }; dial(M.gold, 3.3, 0); dial(M.lamp, 2.96, .06);
    for (let j = 0; j < 12; j++) { const a = TAU * j / 12, o = new T.Mesh(cube, M.dark); o.position.set(1.24 * Math.sin(a), 1.24 * Math.cos(a), .16); o.rotation.z = -a; o.scale.set(.09, j % 3 ? .2 : .34, .04); clock.add(o); } const hand = (w, l) => { const g = new T.Group(), o = new T.Mesh(cube, M.dark); o.position.set(0, l * .42, .2); o.scale.set(w, l, .04); g.add(o); clock.add(g); return g; }, minute = hand(.08, 1.2), hour = hand(.13, .8);

    let repairs,engineer=null;
    function mobilize(){
        if(repairs)return;
        repairs=sardineTank();
        const {root}=repairs;
        root.scale.setScalar(.66);root.position.set(-4,-.01,-10.02);root.rotation.y=1.18;
        scene.add(root);
        walls.push({x:-4,z:-10.02,w:1.54,d:1.1,low:true});
        engineer=people.find(r=>r.role==='mechanic'&&!r.shop&&r.x<0);
        if(engineer){
            engineer.x=-2.89;engineer.z=-10.2;engineer.yaw=-Math.PI/2;
            engineer.route=[[engineer.x,engineer.z,0,'work',engineer.yaw]];
            engineer.index=0;engineer.task='work';engineer.walking=false;
        }
        for(const side of [-1,1])for(let n=0;n<3;n++){
            const parcel=crate(n+9,n===2);
            parcel.position.set(side*4.96,0,4.48+n*.79);
            parcel.scale.setScalar(.72);scene.add(parcel);
        }
        for(const x of [-4.96,4.96])walls.push({x,z:5.27,w:.63,d:2.4,low:true});
    }
    const cast = kingdomActors(scene, people), life = kingdomLife(people, walls, rank), eye = new T.Vector3(), target = new T.Vector3(); let last = 0, frame = 0;
    function follow(p, look) {
        target.set(p.x, p.y + .6, p.z);
        const pitch = T.MathUtils.clamp(look.pitch, .16, 1.05), x = Math.sin(look.yaw), z = Math.cos(look.yaw); let arm = 4.5 * Math.cos(pitch);
        for (let i = .25; i < arm; i += .16) if (walls.some(b => !b.rail && Math.abs(target.x + i * x - b.x) < b.w * .5 + .14 && Math.abs(target.z + i * z - b.z) < b.d * .5 + .14)) { arm = Math.max(.22, i - .16); break; }
        eye.set(p.x + x * arm, p.y + .68 + Math.sin(pitch) * 4.5, p.z + z * arm); return { eye, target };
    }
    return {
        scene, shaft, shaftLamp, mobilize, get engineer() { return engineer; }, platform: PLATFORM, shops, walls, casinoDoor, follow, life, cast, people, balcony, train, carts, palaceLight: warm.at(-1),
        /** `at` is what the camera looks at: the shadows and one small light stay with it. */
        update(time, at, camera) {
            const dt = Math.min(.1, Math.max(0, time - last)); last = time; frame++;
            motes.rotation.y = time * .009; motes.position.y = Math.sin(time * .43) * .32; beam.material.uniforms.clock.value = time;
            train.position.x = (time * 5 + 23) % 92 - 38; for (const k of carts) for (const w of k.wheels) w.spin.rotation.x = time * 14;
            minute.rotation.z = -time * .06; hour.rotation.z = -2 - time * .005; for (const w of water) w.position.y += Math.sin(time * 2.4) * .0004; for (const tick of ticks) tick(time);
            warm.forEach((l, i) => { l.intensity = (all ? [34, 31, 31, 36] : [46, 40])[i] * (1 + .05 * Math.sin(time * 9 + i * 2) * Math.sin(time * 3.1 + i)); });
            for (let i = 0; i < SPRAY; i++) { const top = i % 3 === 0, a = (i * 7 % 24) * TAU / 24, u = (time * (top ? .9 : .8) + i / 13) % 1, d = top ? .12 + 1.02 * u : 1.24 + .72 * u, y = top ? 1.75 + 1.5 * u - 1.6 * u * u : 1.62 + .35 * u - 1.48 * u * u; pose.position.set(d * Math.sin(a), y, 1 + d * Math.cos(a)); pose.rotation.set(0, a, 0); pose.scale.set(.035, .05 + u * .09, .035); pose.updateMatrix(); spray.setMatrixAt(i, pose.matrix); } spray.instanceMatrix.needsUpdate = true;
            for (let i = 0; i < SMOKE; i++) { const [x, y, z] = smokers[i % smokers.length], u = (time * .11 + i * .37) % 1; smokeAt[i * 3] = x + Math.sin(time * .5 + i) * .35 * u + u * .9; smokeAt[i * 3 + 1] = y + u * 5; smokeAt[i * 3 + 2] = z + Math.cos(time * .4 + i * 2) * .3 * u; } smokeGeo.attributes.position.needsUpdate = true;
            if (at) { if (!shaft.visible) { follow1.position.set(at.x, at.y + 1.6, at.z + .4); follow1.intensity = 7; } const gx = Math.round(at.x), gz = Math.round(at.z); key.target.position.set(gx, 0, gz); key.position.set(gx + 7, 26, gz + 9); key.target.updateMatrixWorld(); }
            if (key.castShadow && frame % 3 === 0) key.shadow.needsUpdate = true;
            if(repairs)repairs.turret.rotation.y=.32*Math.sin(time*.68);
            cast.update(dt, time, camera);
        },
        /**
         * Draws everything once behind the curtain, a bit at a time: what is first seen in the middle of a film would stop it.
         * The view is tiny, because only the preparation counts.
         */
        async warm(renderer, camera, player, pause) {
            const cat = player.container, home = cat.parent, was = cat.position.clone(), shown = shaft.visible, size = renderer.getViewport(new T.Vector4()), list = [], view = camera.clone(); view.clearViewOffset?.(); scene.add(cat); cat.position.set(0, 0, 17); shaft.visible = true; scene.updateMatrixWorld(true);
            scene.traverse(o => { if (o.isMesh || o.isPoints || o.isSprite) { list.push([o, o.visible, o.frustumCulled]); o.frustumCulled = false; } }); const off = () => { for (const [o] of list) o.visible = false; };
            view.position.set(0, 12, 34); view.lookAt(0, 4, 0); view.updateMatrixWorld(); renderer.setViewport(0, 0, 2, 2);
            off(); let since = performance.now(); for (const [o, seen] of list) { o.visible = seen; if (performance.now() - since < 14) continue; renderer.render(scene, view); off(); await pause(); since = performance.now(); } renderer.render(scene, view);
            for (const [o, seen, culled] of list) { o.visible = seen; o.frustumCulled = culled; } key.shadow.needsUpdate = true; renderer.render(scene, view);
            renderer.setViewport(size); shaft.visible = shown; cat.position.copy(was); if (home) home.add(cat); else cat.removeFromParent();
        },
        /** Life goes on while the camera looks at something else. */
        stroll(dt) { moveCitizens(people, walls, { x: 0, z: 99 }, dt); },
        constrain(p) { p.x = T.MathUtils.clamp(p.x, -23, 23); p.z = T.MathUtils.clamp(p.z, -19, 22.5); for (const b of walls) repel(p, b); },
        /** Height of the ground: the street is flat, only the stairs of the palace climb. */
        floor(p) { return Math.abs(p.x) < STAIRS.half ? STAIRS.high * T.MathUtils.clamp((STAIRS.foot + .1 - p.z) / (STAIRS.run * STAIRS.steps), 0, 1) : 0; }
    };
}
