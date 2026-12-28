import * as T from 'three';
import { sampleTerrainHeight } from '../core/collision.js';
import { gameSfx } from '../systems/gameSfx.js';
import { t } from '../i18n/index.js';
import { createFilm } from './casinoFilm.js';
import { catStride } from './catStride.js';
import { createActor } from './kingdomActors.js';
import { stairsAt } from './gateStairs.js';
import { SEAL_ROOMS } from './royalSeals.js';
import { yardCheese } from './traderStall.js';

const TAU = Math.PI * 2, { lerp, clamp } = T.MathUtils, ease = (v, a = 0, b = 1) => T.MathUtils.smoothstep(v, a, b), v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
/** Out quickly, then settle. For cameras that arrive. */
const settle = u => 1 - (1 - clamp(u, 0, 1)) ** 3;
const mix = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));

/** Shots with their seconds. The camera of every shot is a function in `cam`, what the actors do is in `act`. */
const OPENING = [['midnight', 3.6], ['dog', 2.4], ['scatter', 3.2], ['forgot', 3.4], ['silence', 1.8], ['seals', 4.8], ['unlock', 1.7], ['rise', 5.2], ['attention', 3.4], ['whose', 1.6], ['owner', 3.4], ['knew', 1.7], ['lived', 2.8], ['doors', 3], ['order', 2.9], ['summons', 3.4], ['trouble', 1.6], ['certainly', 2.2], ['chapter', 3.4]];
const DESCENT = [['stairs', 4.6], ['arch', 2.6], ['board', 1.7], ['leap', 2.3], ['rail', 4.8], ['capital', 6.4], ['watch', 3], ['holes', 4.6]];

/**
 * Both films of chapter IV: the gate that rises at midnight and the way down to the city. `k` lends them the stage: the gate,
 * the lamps of the yard, the animals and later the city.
 */
export function createKingdomFilms(k) {
    const { camera, player, dog, scene } = k, cat = player.container, films = {}, cues = {}, during = {}, act = {}, cam = {}, eye = v3(), aim = v3(), now = { u: 0, clock: 0 }, still = matchMedia('(prefers-reduced-motion: reduce)');
    const film = createFilm({ films, cues, during, text: id => t('gate.' + id) });
    for (const [id] of [...OPENING, ...DESCENT]) during[id] = (u, dt, clock) => { now.u = u; now.clock = clock; act[id]?.(u, dt, clock); };
    let shake = 0, roll = 0, stride = null, other = null, props = null, seen = 0, king = null, time = 0, near = v3();
    const list = shots => shots.map(([id, seconds]) => [id, seconds, [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]);
    const look = (from, to) => { eye.copy(from); aim.copy(to); }, L = p => k.local(...p), at = (o, h = .36) => o.position.clone().add(near.set(0, h, 0));
    /** The camera slides from one place to another and turns on the way. Places are seen from the gate. */
    const slide = (a, b, c, d, u) => look(L(mix(a, b, u)), L(mix(c, d, u)));

    // --- the yard ------------------------------------------------------------------------------------------------------
    function stage(o, x, z, yaw, lift = 0) { const p = k.local(x, 0, z); o.position.set(p.x, sampleTerrainHeight(p.x, p.z) + lift, p.z); o.rotation.set(0, k.site().yaw + yaw, 0); }
    /** Walks from one place to the next. Paws move as far as the body does. */
    function walk(o, a, b, u, legs, dt, speed = 1) {
        const x = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
        stage(o, x, z, yaw); if (legs) legs.phase = (legs.phase ?? 0) + dt * 9 * speed; legs?.step(legs.phase, u > 0 && u < 1 ? 1 : 0);
    }
    const hop = (o, h) => { o.position.y = sampleTerrainHeight(o.position.x, o.position.z) + h; };
    const turnTo = (o, x, z, dt, rate = 6) => { const p = k.local(x, 0, z), want = Math.atan2(p.x - o.position.x, p.z - o.position.z), d = Math.atan2(Math.sin(want - o.rotation.y), Math.cos(want - o.rotation.y)); o.rotation.y += d * (1 - Math.exp(-dt * rate)); };
    const light = (x, y, z, power) => { k.glow.position.copy(L([x, y, z])); k.glow.intensity = power; };
    /** Rats that potter about, and later run for their lives. */
    const spots = Array.from({ length: 10 }, (_, i) => { const a = i * 2.4, r = .8 + (i * 7 % 10) * .24; return { x: Math.sin(a) * r * 1.25, z: 2 + Math.cos(a) * r, a, wait: (i * 3 % 10) * .055 }; });

    function build() {
        if (props) return props;
        const root = k.gate().root, group = new T.Group(); root.add(group);
        const wedge = yardCheese(.3); group.add(wedge);
        const loader = new T.TextureLoader(), sealed = SEAL_ROOMS.map(id => { const map = loader.load('/journal/seal-' + id + '.webp'); map.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(.95, .95), new T.MeshBasicMaterial({ map, transparent: true, side: T.DoubleSide, fog: false })); group.add(m); return m; });
        const stone = new T.MeshStandardMaterial({ color: 0x6a5a4c, roughness: 1 }), rocks = Array.from({ length: 26 }, (_, i) => { const m = new T.Mesh(new T.DodecahedronGeometry(.09 + i % 5 * .035), stone), a = i * 2.4; m.castShadow = true; group.add(m); m.userData = { a, out: 1.6 + i % 7 * .5, up: 3.4 + i % 6 * .75, wait: i % 9 * .06 }; return m; });
        const paper = new T.Mesh(new T.PlaneGeometry(.5, 1, 1, 40), new T.MeshStandardMaterial({ color: 0xf2dfae, roughness: .9, side: T.DoubleSide })), rod = new T.Mesh(new T.CylinderGeometry(.045, .045, .6, 14).rotateZ(Math.PI / 2), new T.MeshStandardMaterial({ color: 0xe0a748, metalness: .5, roughness: .35 })); group.add(paper, rod);
        return props = { group, wedge, sealed, rocks, paper, rod, herald: null };
    }
    function hire() { if (!props.herald && k.library()) { props.herald = createActor(k.library(), 'herald'); k.gate().root.add(props.herald.root); } }
    function hideProps() { if (!props) return; for (const o of [props.wedge, ...props.sealed, ...props.rocks, props.paper, props.rod]) o.visible = false; if (props.herald) props.herald.root.visible = false; }

    act.midnight = (u, dt, clock) => {
        k.cast.forEach((r, i) => { const s = spots[i], hop = Math.max(0, Math.sin(clock * 5 + i * 1.7)); r.visible = true; r.position.set(s.x + .16 * Math.sin(clock * 1.3 + i), .02 + .05 * hop, s.z + .16 * Math.cos(clock + i)); r.rotation.set(.18 * hop, s.a + .5 * Math.sin(clock * 1.1 + i), 0); });
        stage(dog.container, -1.5, 5.6, Math.PI + .3); light(lerp(.4, 1, u), 3.4, 4.6, 24);
    };
    cam.midnight = u => { const e = ease(u); slide([6.2, 5.6, 10.6], [2.5, .8, 7.1], [-.6, 1.4, -1], [-.3, .35, 2.8], e); roll = .05 * (1 - e); };
    cues.midnight = () => { k.announce(''); gameSfx.fightBell(2); stage(cat, .5, 4.7, Math.PI); };

    act.dog = (u, dt, clock) => { act.midnight(u, dt, clock); const jump = clock > .95 ? Math.max(0, Math.sin((clock - .95) * 11)) * .11 * Math.max(0, 1.7 - clock) : 0; stage(dog.container, lerp(-1.5, -1.2, ease(u)), lerp(5.6, 4.9, ease(u)), Math.PI - .1 + .05 * Math.sin(clock * 9), jump); dog.container.rotation.z = .05 * Math.sin(clock * 7); if (clock > .95 && !seen) { seen = 1; k.sound('bark'); shake = .09; } turnTo(cat, -1.2, 4.9, dt); light(-1.6, 1.5, 3, 11); };
    cam.dog = u => { const e = settle(u); slide([-2.9, .3, 2.2], [-1.75, .42, 3.55], [-1.4, .55, 5.6], [-1.22, .52, 4.8], e); };
    cues.dog = () => { seen = 0; };

    // Everybody down the hole. The cat has never seen them this fast.
    act.scatter = (u, dt, clock) => {
        k.cast.forEach((r, i) => { const s = spots[i], v = clamp((clock - .15 - s.wait) / 1.7, 0, 1), side = Math.sin(v * 9 + i) * .25 * (1 - v); r.visible = v < 1; r.position.set(lerp(s.x, 0, v) + side, .03 + Math.abs(Math.sin(clock * 19 + i)) * .13 - .5 * ease(v, .9, 1), lerp(s.z, .15, v)); r.rotation.set(-.1, Math.atan2(-s.x, .15 - s.z) + side, 0); });
        turnTo(cat, lerp(2, -.4, u), 1, dt, 9); turnTo(dog.container, 0, .4, dt); light(lerp(2.6, -1, u), 1.7, 3.6, 12);
    };
    cam.scatter = u => slide([3.7, .26, 3.9], [-2.7, .34, 2.4], [.9, .2, 2.2], [0, .12, .2], ease(u, 0, .92));
    cues.scatter = () => { gameSfx.ratshotWhistle(); shake = .03; };

    // One of them comes back.
    act.forgot = (u, dt, clock) => {
        const r = k.cast[9], drop = [1.15, 3.55], w = props.wedge; for (const [i, o] of k.cast.entries()) o.visible = i === 9;
        const go = ease(clock, .1, 1.15), back = ease(clock, 2.05, 3.2), x = lerp(lerp(0, drop[0] - .26, go), -.4, back), z = lerp(lerp(.3, drop[1] - .22, go), .2, back), run = go < 1 || back > 0;
        r.position.set(x, .03 + (run ? Math.abs(Math.sin(clock * 20)) * .1 : 0), z); r.rotation.set(0, back > 0 ? Math.PI + .3 : clock > 1.3 ? .15 : .35, 0);
        w.visible = true; if (back > 0) { w.position.set(x + .02, .22 + Math.abs(Math.sin(clock * 20)) * .1, z + .2); w.rotation.set(0, .8, .1); } else { w.position.set(...[drop[0], .02, drop[1]]); w.rotation.set(0, 2.4, 0); }
        turnTo(cat, x, z, dt, 8); light(1.6, 1.6, 4.6, 11);
    };
    cam.forgot = u => { const e = ease(u, 0, .6), f = ease(u, .62, 1); slide([2.5, .5, 4.7], [1.95, .4, 4.35], [.3, .2, 1.4], [.95, .2, 3.35], e); aim.lerp(L([.1, .2, .8]), f); };
    cues.forgot = () => gameSfx.playRatSqueak();

    act.silence = (u, dt) => { for (const r of k.cast) r.visible = false; props.wedge.visible = false; turnTo(cat, 0, 0, dt, 3); light(0, 5, 5, 9 * (1 - .5 * u)); };
    cam.silence = u => { const a = u * .7, r = lerp(1.4, 3.4, u); look(L([Math.sin(a) * r, lerp(2.4, 7.5, settle(u)), 4.6 + Math.cos(a) * r]), L([0, 0, 3.6])); roll = u * .12; };

    // The six seals leave the cabinet and look for their lock.
    const noises = [() => k.sound('door'), () => gameSfx.fightBell(), () => k.sound('teleport'), () => gameSfx.perkTin('coins'), () => k.sound('groundHit'), () => gameSfx.playLaugh()];
    act.seals = (u, dt, clock) => {
        const n = Math.min(6, Math.floor(clock / .46) + 1); if (n > seen) { noises[seen](); seen = n; }
        const fall = ease(clock, 3.75, 4.45); if (fall > .98 && shake < .1 && clock < 4.6) { shake = .2; gameSfx.playLand(); k.sound('groundHit'); }
        props.sealed.forEach((s, i) => {
            const v = settle((clock - i * .46) / .7), a = i * TAU / 6 + clock * .85 + fall * 2, r = lerp(1.62, .95, fall); s.visible = v > 0; s.position.set(Math.sin(a) * r, lerp(-.3, 1.35 + .1 * Math.sin(clock * 3 + i), v) * (1 - fall) + .05, 1.9 + Math.cos(a) * r);
            s.scale.setScalar(v); s.quaternion.copy(props.group.getWorldQuaternion(new T.Quaternion()).invert().multiply(camera.quaternion)); s.rotateY((1 - v) * 9 + fall * 6); if (fall > .5) s.rotateX(-Math.PI / 2 * ease(fall, .5, 1)); s.material.color.setScalar(.75 + .6 * v);
        }); turnTo(cat, 0, 1.9, dt); light(0, 1.4, 1.9, 4 + n * 2.4);
    };
    cam.seals = u => { const a = lerp(.55, 2.35, ease(u, 0, 1)) - .9, r = lerp(6, 4.9, u); look(L([Math.sin(a) * r, lerp(.55, 1.8, u), 1.9 + Math.cos(a) * r]), L([0, lerp(1.15, .8, u), 1.9])); };
    cues.seals = () => { seen = 0; };

    act.unlock = (u, dt, clock) => { for (const s of props.sealed) s.material.color.setScalar(1.3 + Math.sin(clock * 30) * .4); shake = Math.max(shake, .03 + .09 * u); light(0, .5, 1.6, 8 + 26 * u); stage(cat, .5, 4.7 + .25 * ease(u), Math.PI); stage(dog.container, -1.2, 4.9 + .5 * ease(u), Math.PI); };
    cam.unlock = u => slide([-1.9, .22, 5.2], [-.35, .24, 3.6], [0, .2, 1.4], [0, .05, 1.6], settle(u));
    cues.unlock = () => k.sound('groundHit');

    // A palace door comes out of the lawn.
    act.rise = (u, dt, clock) => {
        const g = k.gate(), up = ease(u, 0, .82); for (const s of props.sealed) s.visible = false; g.pose(up, 0); k.light(ease(u, .5, 1)); g.sockets.forEach((o, i) => { o.visible = u > .62 + i * .045; });
        props.rocks.forEach(o => { const { a, out, up: high, wait } = o.userData, v = clamp((clock - wait) / 1.9, 0, 1); o.visible = v > 0 && v < 1; o.position.set(Math.sin(a) * (.8 + out * v), (high * v * 1.9 - 9.2 * v * v * .95) * .7, .3 + Math.cos(a) * (.6 + out * v)); o.rotation.set(clock * 5 + a, clock * 4, 0); });
        if (u < .86 && Math.random() < dt * 9) player.catVfx.spawnYardSmoke(L([Math.random() * 3.8 - 1.9, 0, .7 + Math.random() * .6]));
        const back = ease(clock, .2, 1); stage(cat, lerp(.5, .75, back), lerp(4.95, 6, back), Math.PI, Math.sin(back * Math.PI) * .45); stage(dog.container, lerp(-1.2, -2.6, back), lerp(5.4, 6.2, back), Math.PI - .2, Math.sin(back * Math.PI) * .2);
        shake = u < .82 ? .1 : shake; if (up >= 1 && seen < 9) { seen = 9; shake = .3; k.sound('groundHit'); gameSfx.playLand(); } light(1, 2.6, 5, 13);
    };
    cam.rise = u => { const e = ease(u, .05, .95); slide([1.5, .32, 5.8], [3.6, 2.2, 8.2], [0, .35, .8], [0, 1.45, 0], e); roll = .05 * Math.sin(u * 5) * (1 - u); };
    cues.rise = () => { seen = 6; k.sound('groundHit'); gameSfx.playLaugh?.(); };

    // Portal Cat arrives in the middle of a jump.
    act.attention = (u, dt, clock) => {
        k.gate().pose(1, 0); const v = ease(clock, .7, 1.35); k.blue.visible = k.visitor.visible = true; k.portal.update(time, ease(clock, 0, .5) * (1 - ease(clock, 1.9, 2.8)));
        k.visitor.visible = clock > .7; k.visitor.position.set(lerp(-1.5, -.75, v), .02 + Math.sin(v * Math.PI) * .75, lerp(3.35, 4.7, v)); k.visitor.rotation.set(-.5 * Math.cos(v * Math.PI) * (v < 1 ? 1 : 0), .7, 0); k.visitor.scale.setScalar(1);
        if (v >= 1 && !seen) { seen = 1; gameSfx.playLand(); shake = .06; } stage(cat, .75, 6, Math.PI); turnTo(cat, -.75, 4.7, 1); turnTo(dog.container, -.75, 4.7, dt); light(-1.4, 1.8, 5.6, 9);
    };
    cam.attention = u => slide([2.3, .5, 7.6], [.95, .5, 6.9], [-1.5, 1.4, 3.4], [-.75, .45, 4.75], settle(u * 1.3));
    cues.attention = () => { seen = 0; for (const o of props.rocks) o.visible = false; k.sound('teleport'); gameSfx.playTeleport(); };

    // A stroll around somebody who does not know yet.
    const C = [.75, 6], ring = a => [C[0] + Math.sin(a) * 1.25, C[1] + Math.cos(a) * 1.25];
    function stroll(a0, a1, u, dt) { const a = lerp(a0, a1, u), [x, z] = ring(a), dir = a1 > a0 ? 1 : -1, v = k.visitor; v.visible = true; v.position.set(x, .02, z); v.rotation.set(0, a + dir * Math.PI / 2, 0); if (other) { other.phase = (other.phase ?? 0) + dt * 8.5; other.step(other.phase, u > 0 && u < 1 ? 1 : 0); } turnTo(cat, x, z, dt, 7); light(x * .5 + C[0], 2, z + 1.4, 11); }
    act.whose = (u, dt, clock) => { k.blue.visible = false; k.portal.light.intensity = 0; turnTo(cat, -.75, 4.7, dt); cat.rotation.z = .1 * Math.sin(ease(u, .2, .7) * Math.PI); light(0, 1.5, 4.4, 10); };
    cam.whose = u => { look(L(mix([-.55, .5, 4.35], [-.2, .46, 4.75], settle(u))), at(cat)); };
    act.owner = (u, dt) => { cat.rotation.z = 0; stroll(-2.3, -.2, ease(u, 0, .95), dt); };
    cam.owner = u => { const a = lerp(-3.5, -1.9, u), r = 3.1; look(L([C[0] + Math.sin(a) * r, .85, C[1] + Math.cos(a) * r]), at(k.visitor, .34).lerp(at(cat, .34), .25).setY(at(cat).y)); const p = k.visitor.getWorldPosition(v3()); aim.lerpVectors(p.add(v3(0, .34, 0)), at(cat), .28); };
    act.knew = (u, dt) => { const [x, z] = ring(-.2); turnTo(cat, x, z, dt, 9); hop(cat, .1 * Math.sin(ease(u, 0, .35) * Math.PI)); light(1, 1.7, 8.2, 10); };
    cam.knew = u => look(L(mix([1.7, .62, 8], [1.35, .5, 7.5], settle(u))), at(cat));
    act.lived = (u, dt) => { const v = ease(u, .05, .8), a = [...ring(-.2)], b = [-.35, 5.1]; k.visitor.position.set(lerp(a[0], b[0], v), .02, lerp(a[1], b[1], v)); k.visitor.rotation.set(0, v < 1 ? Math.atan2(b[0] - a[0], b[1] - a[1]) : Math.PI, 0); if (other) { other.phase += dt * 8; other.step(other.phase, v < 1 ? 1 : 0); } turnTo(cat, -.35, 5.1, dt); light(-.6, 1.8, 6.6, 10); };
    cam.lived = u => slide([-1.7, .3, 7.4], [-.9, .42, 6.7], [-.2, .8, 4], [-.1, 1.25, .5], ease(u));

    // The doors open, and out of the ground come two guards.
    act.doors = (u, dt, clock) => { k.gate().pose(1, ease(u, .06, .7)); k.guards(dt, time, ease(clock, 1.1, 2.7)); light(0, 2, 3.4, 9 + 12 * ease(u, .1, .5)); };
    cam.doors = u => slide([0, .5, 7.2], [.15, 2, 2.75], [0, 1, 0], [0, -.55, -1.1], ease(u, .1, .85)); cues.doors = () => { k.sound('door'); gameSfx.fightBell(2); };
    const unrolled = (from, to) => { const { paper, rod } = props, long = Math.max(.01, to - from), p = paper.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const row = Math.floor(i / 2) / 40, z = from + row * long, rise = .085 * ease(1.08 - z, 0, .16); p.setXYZ(i, (i % 2 ? .25 : -.25), (.075 + rise) + .012 * Math.sin(z * 14), z); } p.needsUpdate = true; paper.geometry.computeVertexNormals(); paper.visible = rod.visible = true; rod.position.set(0, .115 + .085 * ease(1.08 - to, 0, .16), to); rod.rotation.x = to * 13; };
    const crier = (dt, clock, move) => { hire(); const h = props.herald; if (!h) return; h.root.visible = true; h.root.scale.setScalar(1.15); h.play(move); h.update(dt, time); };
    act.order = (u, dt, clock) => { k.guards(dt, time, 1); const h = props.herald, v = ease(clock, 0, .9); if (h) { h.root.position.set(0, stairsAt(lerp(-1.2, .72, v)), lerp(-1.2, .72, v)); h.root.rotation.y = 0; } crier(dt, clock, v < 1 ? 'trot' : 'sing'); if (clock > 1.35) unrolled(.96, lerp(1, 2.7, ease(clock, 1.35, 2.7))); light(.9, 1.8, 4, 12); turnTo(cat, 0, 1.4, dt); };
    cam.order = u => slide([1.15, .34, 4.5], [.5, .5, 3.5], [0, .75, .6], [0, .62, .9], settle(u));
    cues.order = () => gameSfx.playRatSqueak();
    act.summons = (u, dt, clock) => { k.guards(dt, time, 1); crier(dt, clock, 'sing'); unrolled(.96, lerp(2.7, 5.25, ease(clock, 0, 2.6))); if (clock > 2.6 && !seen) { seen = 1; gameSfx.paper(); } turnTo(cat, 0, 3.8, dt); light(1, 1.7, lerp(3.4, 6, u), 12); };
    cam.summons = u => { const z = lerp(2.7, 5.25, ease(u * 3.4, 0, 2.6)), e = ease(u, .1, 1); look(L([lerp(1.25, 2, e), lerp(.24, .5, e), z + lerp(.95, 1.9, e)]), L([lerp(0, .3, e), lerp(.1, .3, e), lerp(z - .2, 5.4, e)])); }; cues.summons = () => { seen = 0; };
    act.trouble = (u, dt) => { hop(cat, 0); crier(dt, 0, 'stand'); k.guards(dt, time, 1); turnTo(cat, -.35, 5.1, dt, 9); light(-.4, 1.6, 4.3, 11); };
    cam.trouble = u => look(L(mix([-.35, .3, 4.5], [.02, .36, 4.9], settle(u))), at(cat));
    act.certainly = (u, dt, clock) => { crier(dt, 0, 'stand'); k.guards(dt, time, 1); const p = k.visitor; p.rotation.y = lerp(Math.PI, .85, ease(u, 0, .3)); p.rotation.z = .1 * Math.sin(ease(u, .35, .8) * Math.PI); light(.1, 1.7, 3.6, 11); };
    cam.certainly = u => slide([.75, .62, 3.35], [.35, .56, 3.7], [.1, .42, 5.5], [-.1, .4, 5.4], ease(u));
    act.chapter = (u, dt) => { k.guards(dt, time, 1); crier(dt, 0, 'salute'); walk(cat, C, [.1, 4.5], ease(u, 0, .9), stride, dt); turnTo(dog.container, 0, 1, dt); props.paper.visible = props.rod.visible = false; light(0, 2.4, 6.4, 12); };
    cam.chapter = u => slide([1.1, .55, 7.6], [0, 2.7, 10.6], [0, .9, 1], [0, 1.35, 0], ease(u, 0, .96)); cues.chapter = () => k.announce('found');

    function opening(done) {
        build(); hideProps(); stride = catStride(player.catModel); other = catStride(k.visitor); seen = 0; shake = roll = 0;
        films.now = list(OPENING); film.start('now', () => { hideProps(); rest(); done(); });
    }

    // --- the way down --------------------------------------------------------------------------------------------------
    const city = () => k.city();
    act.stairs = (u, dt) => { const i = 9 + u * 55, a = i * .18; stride?.step(i * Math.PI * .5, 1.3); cat.position.set(Math.sin(a) * 2.55, 17.34 - i * .24, 90 + Math.cos(a) * 2.55); cat.rotation.set(.12, a + Math.PI / 2, 0); const lamp = city().shaftLamp; lamp.position.set(Math.sin(a + .5) * 1.7, cat.position.y + 1.1, 90 + Math.cos(a + .5) * 1.7); lamp.intensity = 12; };
    // First from high above, then racing ahead of the cat.
    cam.stairs = u => { const a = cat.rotation.y - Math.PI / 2, lead = lerp(-1.1, .95, ease(u, .1, .8)), high = lerp(3.6, .5, settle(u * 1.6)); eye.set(Math.sin(a + lead) * 1.05, cat.position.y + high, 90 + Math.cos(a + lead) * 1.05); aim.copy(cat.position); aim.y += .32; roll = .1 * Math.sin(u * 7) * (1 - ease(u, .8, 1)); };
    cues.stairs = () => { stride = catStride(player.catModel); city().shaft.visible = true; k.sound('door'); };

    // The last steps, and light behind an arch.
    const out = new T.CatmullRomCurve3([[-1.5, 0, 1.9], [-.55, 0, 2.55], [.55, 0, 3.05], [1.62, 0, 3.75], [2.5, 0, 5.3]].map(p => v3(...p)));
    act.arch = (u, dt) => { const v = ease(u, -.25, 1.05), p = out.getPoint(clamp(v, 0, 1)), q = out.getTangent(clamp(v, 0, 1)), l = city().shaftLamp; stride?.step(v * 26, 1.2); cat.position.set(p.x, .85, 90 + p.z); cat.rotation.set(0, Math.atan2(q.x, q.z), 0); l.position.set(1.5, 2.5, 93.1); l.intensity = 12; };
    cam.arch = u => { const e = ease(u); eye.set(lerp(-1.75, .35, e), lerp(2, 1.45, e), 90 + lerp(.95, 2.5, e)); aim.set(lerp(.7, 1.95, e), lerp(1.35, 1.7, e), 90 + lerp(3.2, 4.3, e)); };

    // A platform between two chimneys. The evening train does not stop here, so the cat does not either.
    const LEAP = 2.35, LAND = 3.05, trainAt = clock => -20.5 + (clock - LAND) * 7.4;
    act.board = (u, dt, clock) => boarding(dt, clock); act.leap = (u, dt, clock) => boarding(dt, clock + 1.7);
    function boarding(dt, clock) {
        const c = city(), { x, y, z } = c.platform, v = ease(clock, 0, 1.25), j = clamp((clock - LEAP) / (LAND - LEAP), 0, 1), low = ease(clock, 1.95, 2.3) * (1 - ease(clock, LEAP, LEAP + .1)); c.stroll(dt); c.train.position.x = trainAt(clock); c.shaftLamp.position.set(x + .5, y + 1.7, Math.min(z - 1.2, lerp(z, -12, j))); c.shaftLamp.intensity = 13;
        const kart = c.train.position.x - 3.16, z0 = lerp(z + 2.1, z - .95, v); stride?.step(v * 17, v < 1 ? 1.2 : 0); if (v >= 1) stride?.rest();
        cat.position.set(lerp(x, kart, j < 1 ? j * j * (3 - 2 * j) : 1), lerp(y, 6.66, j) + Math.sin(j * Math.PI) * .95 - low * .05, lerp(z0, -11, j));
        cat.rotation.set(j > 0 && j < 1 ? -.45 * Math.cos(j * Math.PI) : low * .1, Math.PI - (j > 0 ? lerp(.25, Math.PI / 2, j) : -.5 * ease(clock, 1.2, 1.5) * (1 - ease(clock, 1.7, 2.1))), 0);
        if (clock > .55 && !seen) { seen = 1; gameSfx.ratshotWhistle(); } if (j > 0 && seen < 2) { seen = 2; gameSfx.playJump?.(); } if (j >= 1 && seen < 3) { seen = 3; shake = .09; gameSfx.playLand(); }
    };
    cam.board = u => { const { x, y, z } = city().platform, e = ease(u); eye.set(x + lerp(.95, 1.25, e), y + lerp(.75, 1.05, e), z - lerp(1.75, 2.35, e)); aim.set(x - .1, y + .45, cat.position.z); };
    cam.leap = u => { const { x, y, z } = city().platform, e = ease(u, 0, .5), f = ease(u, .55, 1); eye.set(x + lerp(.6, 1.7, e) + f * 1.9, y + lerp(1.75, 2, e), lerp(-13, -13.7, e)); aim.set(lerp(x - 1.6 * (1 - e), cat.position.x, .4 + .5 * f), lerp(y + .5, cat.position.y + .3, .6), lerp(z - .6, cat.position.z, .6)); };
    cues.board = () => { seen = 0; stride ??= catStride(player.catModel); city().shaft.visible = false; };

    // On the roof of the evening train.
    act.rail = (u, dt, clock) => { const c = city(); c.stroll(dt); c.train.position.x = -15 + clock * 7.4; cat.position.set(c.train.position.x - 3.16, 6.66 + .02 * Math.sin(clock * 21), -11); cat.rotation.set(0, Math.PI / 2 - .5 * ease(u, .25, .7), .02 * Math.sin(clock * 13)); if (clock > 1 && !seen) { seen = 1; gameSfx.ratshotWhistle(); } };
    cam.rail = u => { const a = lerp(.35, 2.5, ease(u, .04, .96)), r = lerp(3.1, 4.4, u); eye.set(cat.position.x + Math.cos(a) * r, 7.35 + 1.5 * ease(u, .3, 1), -11 - Math.sin(a) * r); aim.copy(cat.position).add(near.set(-.4 * u, .45 - .5 * u, 1.1 * u)); roll = -.05 * Math.sin(u * Math.PI); };
    cues.rail = () => { stride?.rest(); seen = 1; };

    const flight = new T.CatmullRomCurve3([[13, 10.5, -14], [9, 13.5, -4], [2.5, 14.5, 9], [-1.4, 12.5, 20], [-1, 7.6, 17], [0, 4.6, 10.5]].map(p => v3(...p))), gaze = new T.CatmullRomCurve3([[2, 5, 0], [-2, 2.5, 4], [-3, 2, 2], [-.6, 4, -10], [0, 6.4, -20], [0, 7.6, -21]].map(p => v3(...p)));
    act.capital = (u, dt) => { city().stroll(dt); cat.position.set(0, 0, 17); cat.rotation.set(0, Math.PI, 0); };
    cam.capital = u => { const e = ease(u, -.12, 1.02); flight.getPoint(clamp(e, 0, 1), eye); gaze.getPoint(clamp(e, 0, 1), aim); roll = .13 * Math.sin(clamp(e * 1.25, 0, 1) * Math.PI); };
    cues.capital = () => gameSfx.fightBell(3);

    // Somebody has been waiting for this.
    act.watch = (u, dt) => { const c = city(), b = c.balcony; c.stroll(dt); king = c.cast.king; if (king) { king.root.visible = true; king.root.position.set(b.x, b.y + .42, b.z + .2); king.root.rotation.y = .12 * Math.sin(u * 3); c.palaceLight.position.set(b.x + 1.4, b.y + 1.6, b.z + 2.6); c.palaceLight.intensity = 26; king.play('king'); king.update(dt, time * .7); } cat.position.set(0, 0, lerp(9, 6.6, u)); cat.rotation.set(0, Math.PI, 0); if (stride) { stride.phase = (stride.phase ?? 0) + dt * 9; stride.step(stride.phase, 1); } };
    cam.watch = u => { const b = city().balcony, e = ease(u, 0, .9); eye.set(b.x + lerp(3.4, .85, e), b.y + lerp(-1.4, 1.3, e), b.z + lerp(6.2, 2.1, e)); aim.set(b.x, b.y + lerp(1, .98, e), b.z); };

    // The whole market stops chewing.
    act.holes = (u, dt, clock) => {
        const c = city(), v = ease(clock, 0, .5); if (king) king.root.visible = false; c.palaceLight.position.set(0, 4.2, -15.6); stride?.rest(); cat.position.set(0, (1 - v) * 1.5 + Math.sin(v * Math.PI) * .5, lerp(18.6, 17, v)); cat.rotation.set(0, Math.PI, 0);
        if (v >= 1 && !seen) { seen = 1; shake = .08; gameSfx.playLand(); gameSfx.playRatSqueak(); for (const r of c.people) if (Math.hypot(r.x, r.z - 17) < 13) { r.startled = 1; r.look = cat.position; r.walking = false; r.yaw = Math.atan2(-r.x, 17 - r.z); } }
        cat.rotation.y = Math.PI + (clock > 1 ? .5 * Math.sin((clock - 1) * 2.4) * (1 - ease(u, .6, .9)) : 0); if (clock > 3.3) for (const r of c.people) r.startled = 0;
    };
    cam.holes = u => { const a = lerp(2.9, .0, ease(u, .02, .86)), r = lerp(1.9, 4.28, ease(u, .1, .9)); eye.set(Math.sin(a) * r, lerp(.4, 2.05, ease(u, .25, .95)), 17 + Math.cos(a) * r); aim.set(0, lerp(.42, .6, u), 17); };
    cues.holes = () => { seen = 0; };

    function descent(done) { shake = roll = 0; seen = 0; films.now = list(DESCENT); film.start('now', () => { const c = city(); for (const r of c.people) { r.startled = 0; r.look = null; } if (king) king.root.visible = false; rest(); done(); }); }
    function rest() { stride?.rest(); other?.rest(); stride = other = null; cat.rotation.z = 0; }

    return {
        film, opening, descent,
        /** Makes everything the first film needs, so that it can be warmed up. */
        prepare() { build(); hire(); hideProps(); },
        stop() { film.stop(); hideProps(); rest(); },
        /** One frame of whichever film runs. The camera breathes a little, as if somebody held it. */
        frame(dt, clock) {
            time = clock; const id = film.shot; roll = 0; film.frame(dt, eye, aim, camera.aspect); if (!film.active) return false;
            // A cut: everybody is in place on the very first frame.
            if (film.shot !== id) during[film.shot](0, 0, 0);
            cam[film.shot]?.(now.u, now.clock);
            shake = Math.max(0, shake - dt * .28);
            if (!still.matches) { const s = shake, w = .012; eye.x += w * Math.sin(clock * 1.7) + s * .5 * Math.sin(clock * 61); eye.y += w * Math.sin(clock * 2.3 + 1) + s * .5 * Math.sin(clock * 53 + 2); aim.x += w * Math.sin(clock * 1.3 + 2); }
            if (!k.inside()) eye.y = Math.max(eye.y, sampleTerrainHeight(eye.x, eye.z) + .16);
            camera.position.copy(eye); camera.lookAt(aim); if (!still.matches) camera.rotateZ(roll); return true;
        }
    };
}
