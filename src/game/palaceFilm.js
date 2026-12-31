import * as T from 'three';
import { gameSfx } from '../systems/gameSfx.js';
import { t } from '../i18n/index.js';
import { createFilm } from './casinoFilm.js';
import { catStride } from './catStride.js';
import { SEAT } from './palaceRoom.js';
import { palaceFloor } from './throneRules.js';

const { lerp, clamp } = T.MathUtils, ease = (v, a = 0, b = 1) => T.MathUtils.smoothstep(v, a, b), settle = u => 1 - (1 - clamp(u, 0, 1)) ** 3, mix = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
/** Shots with their seconds, just under 40 in all. The camera of every shot is in `cam`, what the actors do is in `act`. */
const SHOTS = [['gates', 3.1], ['spears', 2.8], ['hall', 3.9], ['throne', 2.9], ['meet', 2.4], ['smaller', 2.3], ['rounder', 2.9], ['scroll', 2.3], ['c0', 2.8], ['c1', 2.7], ['c2', 2.7], ['answer', 2.3], ['remove', 3], ['lesson', 3.8]];
/** Where the Captain waits for his order. */
const POST = { x: 3.4, z: -2.4 };

/** An Audience with Royalty: the way in, the King, his list and the guard. `list` is what throneRules.js found in the records. */
export function createPalaceFilm({ room, player, camera, keys, list }) {
    const cat = player.container, films = {}, cues = {}, during = {}, act = {}, cam = {}, eye = new T.Vector3(), aim = new T.Vector3(), now = { u: 0, clock: 0 }, still = matchMedia('(prefers-reduced-motion: reduce)');
    let stride = null, seen = 0, shake = 0, time = 0, said = { list: [], answer: 'rather' };
    const film = createFilm({ films, cues, during, text: id => {
        if (/^c\d$/.test(id)) { const c = said.list[+id[1]]; return c ? t('palace.c.' + c.id, { n: (c.n ?? 0).toLocaleString() }) : ''; }
        const k = keys(), touch = document.body.classList.contains('touch-ui');
        return t('palace.f.' + (id === 'answer' ? said.answer : id), { dodge: touch ? t('touch.dodge') : k.jump, pounce: k.pounce, kick: touch ? t('touch.swipe') : t('fight.click') });
    } });
    for (const [id] of SHOTS) during[id] = (u, dt, clock) => { now.u = u; now.clock = clock; act[id]?.(u, dt, clock); };
    const slide = (a, b, c, d, u) => { eye.fromArray(mix(a, b, u)); aim.fromArray(mix(c, d, u)); };
    const king = () => room.cast.king, guard = () => room.cast.guards[0], sentries = () => room.cast.guards.slice(1);
    function place(x, z, yaw, dt = 0, pace = 0) { cat.position.set(x, palaceFloor({ x, z }), z); cat.rotation.set(0, yaw, 0); if (stride) { stride.phase = (stride.phase ?? 0) + dt * 10 * pace; stride.step(stride.phase, pace ? 1 : 0); } }
    /** The King on his cushions. `move` is one from kingdomActors.js. */
    function reign(move, dt, turn = 0) { const k = king(); if (!k) return; k.root.visible = true; k.root.position.copy(SEAT); k.root.rotation.set(0, turn, 0); k.play(move); k.update(dt, time); room.cheese.visible = move === 'eat'; room.cheese.position.set(SEAT.x, SEAT.y + .46, SEAT.z + .36); }
    function attend(dt, x = POST.x, z = POST.z, yaw = -Math.PI / 2, state = 'watch', more = {}) { room.captain.draw(guard(), { x, z, yaw, state, ...more }, palaceFloor({ x, z }), dt, time); }
    function sentry(dt, cross = 0, x = 2.6) { sentries().forEach((g, i) => { const s = i ? 1 : -1; g.root.visible = true; g.root.position.set(s * x, 0, 11.5); g.root.rotation.y = cross ? Math.PI : -s * Math.PI / 2 - s * .5; g.play(cross ? 'guard' : 'salute'); g.update(dt, time); if (g.staff) g.staff.rotation.z = s * cross; }); }

    // The hall is dark. Then there is a line of light, and somebody small stands in it.
    act.gates = (u, dt, clock) => { const open = ease(clock, .45, 2.3), v = ease(clock, 1.1, 3.1); room.mood(.62 * (1 - ease(u, .6, 1))); room.pose(open); sentry(dt, .001, 2.05); place(0, lerp(17, 13.3, v), Math.PI, dt, v > 0 && v < 1 ? 1 : 0); room.evening(open, cat.position); reign('eat', dt); attend(dt); if (clock > .4 && !seen) { seen = 1; gameSfx.heistSound('door'); } };
    cam.gates = u => slide([.5, .22, 4.6], [.12, .34, 7.1], [0, 1.5, 13], [0, .85, 13], ease(u)); cues.gates = () => { seen = 0; };
    // Two spears close the way. The cat does not turn round.
    act.spears = (u, dt, clock) => { const cross = .82 * ease(clock, .15, .4) * (1 - ease(clock, 1.75, 2.35)); room.mood(0); room.pose(1); sentry(dt, cross + .001, 1.32); place(0, lerp(13.3, 12.5, ease(clock, 0, .5)) - .9 * ease(clock, 2.2, 2.9), Math.PI, dt, clock < .4 || clock > 2.2 ? 1 : 0); cat.rotation.x = -.13 * ease(clock, .5, .9) * (1 - ease(clock, 2, 2.4)); room.evening(1, cat.position); reign('eat', dt); attend(dt); if (clock > .36 && !seen) { seen = 1; shake = .05; gameSfx.playShield(); } if (clock > 1.75 && seen < 2) { seen = 2; gameSfx.heistSound('swipe'); } };
    cam.spears = u => slide([1.35, .5, 9.5], [.8, .42, 9.15], [0, .75, 12.2], [0, .62, 12.2], ease(u)); cues.spears = () => { seen = 0; };
    // Down the whole length of the carpet, and every head turns.
    act.hall = (u, dt) => { const out = 1 - ease(u, 0, .35); room.pose(out); sentry(dt, 0, 2.6); cat.rotation.x = 0; place(0, lerp(10.8, 3, u), Math.PI, dt, 1); room.evening(out, cat.position); room.court(u > .4 ? 'listen' : null); reign('eat', dt); attend(dt); };
    cam.hall = u => { const e = ease(u, .1, 1); slide([.5, .36, 12.6], [-1.5, 2.9, 7.6], [0, .75, 6], [0, 1.9, -9], e); }; cues.hall = () => gameSfx.fightBell(2);
    act.throne = (u, dt, clock) => { place(1.1, lerp(-3.4, -5.8, ease(u, 0, .7)), Math.PI, dt, u < .7 ? 1 : 0); reign('eat', dt); attend(dt); if (clock > 1.6 + seen && seen < 2) { seen++; gameSfx.playBite(); } };
    cam.throne = u => slide([.5, .5, -4.4], [.35, 2.7, -6.1], [0, .7, -9.4], [0, 3.15, -10], ease(u, .08, .92)); cues.throne = () => { seen = 0; };

    act.meet = (u, dt) => { place(1.1, -5.8, Math.PI); reign(u < .3 ? 'eat' : 'read', dt); };
    cam.meet = u => slide([1.15, 3.35, -7.7], [.85, 3.25, -8.1], [0, 3.05, -9.95], [0, 3.08, -9.95], ease(u)); cues.meet = () => gameSfx.playRatSqueak();
    act.smaller = (u, dt, clock) => { place(1.1, -5.8, Math.PI); cat.rotation.z = .1 * Math.sin(ease(u, .2, .8) * Math.PI); reign('king', dt); };
    cam.smaller = u => slide([.5, .5, -7.25], [.72, .46, -6.95], [1.1, .36, -5.8], [1.1, .36, -5.8], settle(u)); cues.smaller = () => gameSfx.playMeow();
    act.rounder = (u, dt) => { place(1.1, -5.8, Math.PI); reign('point', dt, .1); };
    cam.rounder = u => slide([2.05, .95, -3.6], [1.75, .8, -4.1], [.2, 1.9, -9.2], [.2, 1.85, -9.2], ease(u)); cues.rounder = () => gameSfx.playRatSqueak();

    // The list is a little longer than the stairs.
    act.scroll = (u, dt, clock) => { place(1.5, -5.8, Math.PI + .3); reign('read', dt); room.scroll(lerp(-8.7, -4.6, ease(clock, .5, 2.4))); if (clock > .5 && !seen) { seen = 1; gameSfx.paper(); } };
    cam.scroll = u => slide([-1.9, 1.2, -5.1], [-1.5, .8, -4], [0, 1.7, -9.2], [0, .3, -6.4], ease(u, .1, .9)); cues.scroll = () => { seen = 0; };
    act.c0 = (u, dt, clock) => { place(1.5, -5.8, .25); reign('read', dt); room.scroll(lerp(-4.6, 4.4, ease(clock, 0, 2.9))); };
    cam.c0 = u => { const z = lerp(-4.6, 4.4, ease(u * 3.1, 0, 2.9)); slide([-1.1, .28, z + 1.5], [-1.5, .7, z + 2.6], [0, .12, z - .4], [.2, .3, z - 2.4], u); }; cues.c0 = () => gameSfx.paper();
    act.c1 = (u, dt) => { place(1.5, -5.8, Math.PI); reign('read', dt); room.court(u > .12 ? 'gasp' : null); };
    cam.c1 = u => slide([5.45, .95, -5.9], [5.4, .8, -6.6], [6.5, .45, -8], [6.5, .45, -9], ease(u)); cues.c1 = () => gameSfx.playRatSqueak();
    act.c2 = (u, dt) => { place(1.5, -5.8, Math.PI); reign('point', dt, .15); room.court('gasp'); };
    cam.c2 = u => slide([.95, 3, -7.9], [.62, 3.08, -8.6], [0, 3.05, -9.95], [0, 3.12, -9.95], ease(u, 0, .7)); cues.c2 = () => { shake = .05; gameSfx.playRatSqueak(); };
    act.answer = (u, dt) => { place(1.5, -5.8, Math.PI - .5 * ease(u, .15, .5)); reign('king', dt); room.court(null); };
    cam.answer = u => slide([.75, .52, -7.1], [.95, .46, -6.85], [1.5, .36, -5.8], [1.5, .36, -5.8], settle(u)); cues.answer = () => gameSfx.playMeow();

    // The laughing stops. Somebody has been standing in the shadow all this time.
    act.remove = (u, dt, clock) => { room.scroll(-99); room.mood(ease(u, 0, .8)); place(0, 1.2, Math.PI); reign('king', dt); const v = ease(clock, .9, 3); attend(dt, lerp(3.4, .9, v), lerp(-2.4, -3.6, v), lerp(-Math.PI / 2, -.35, v), clock < .9 ? 'watch' : 'prowl'); if (clock > .9 && !seen) { seen = 1; shake = .06; gameSfx.heistSound('groundHit'); } };
    cam.remove = u => slide([.15, .32, -1.4], [-.55, .42, -1.1], [3, .75, -2.7], [.9, .5, -3.6], ease(u, .2, .95)); cues.remove = () => { seen = 0; };
    // Eye to eye, a few steps apart.
    act.lesson = (u, dt) => { room.mood(1); place(-.25 * ease(u), 1.2, Math.PI); reign('king', dt); attend(dt, lerp(.9, 0, ease(u, 0, .5)), lerp(-3.6, -4.4, ease(u, 0, .5)), 0, u < .5 ? 'prowl' : 'set'); };
    cam.lesson = u => slide([5, .7, -2.2], [4.7, 1.15, -.7], [0, .5, -1.7], [0, .5, -1.6], ease(u)); cues.lesson = () => gameSfx.fightBell(1);

    function rest() { stride?.rest(); stride = null; cat.rotation.z = 0; room.scroll(-99); room.evening(0); cat.rotation.x = 0; room.court(null); room.pose(0); room.cheese.visible = false; for (const g of sentries()) if (g.staff) g.staff.rotation.z = 0; }
    return {
        film,
        start(done) { said = list(); seen = 0; shake = 0; room.captain.cut(); room.mood(0); stride = catStride(player.catModel); films.now = SHOTS.map(([id, s]) => [id, s, [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]); film.start('now', () => { rest(); done(); }); },
        stop() { if (film.active) { film.stop(); rest(); } },
        frame(dt, clock) {
            time = clock; const id = film.shot; film.frame(dt, eye, aim, camera.aspect); if (!film.active) return;
            // A cut: everybody is in place on the very first frame.
            if (film.shot !== id) { if (film.shot === 'remove') room.captain.cut(); during[film.shot](0, 0, 0); }
            if (['c1', 'c2', 'answer'].includes(film.shot)) room.scroll(4.4);
            cam[film.shot]?.(now.u, now.clock); shake = Math.max(0, shake - dt * .28);
            // On a narrow screen the camera steps back, or a face would be all there is.
            const wide = Math.max(1, 1.25 / camera.aspect); if (wide > 1) eye.sub(aim).multiplyScalar(wide).add(aim);
            if (!still.matches) { eye.x += .012 * Math.sin(clock * 1.7) + shake * .5 * Math.sin(clock * 61); eye.y += .012 * Math.sin(clock * 2.3 + 1) + shake * .5 * Math.sin(clock * 53 + 2); }
            camera.position.copy(eye); camera.lookAt(aim);
        }
    };
}
