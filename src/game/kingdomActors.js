import * as T from 'three';
import { arenaRat, loadArenaRats, standing } from './arenaRats.js';
import { manners } from './casinoCast.js';
import { guardHelmet } from './crownGear.js';
import { hatModels } from './hatModels.js';
import { barrel, crate } from './heistProps.js';
import { cube, drum, masonry, materials, orb, turned } from './kingdomKit.js';

// The people of the kingdom. The bodies are the jointed rats of the arena and the hats come from the wardrobe. A job decides
// what they wear, what they carry and what their paws are busy with.

const { damp } = T.MathUtils, ADULT = .3;
/** More things to do with four paws. */
const MOVES = {
    ...manners,
    salute(aim, time) { manners.stand(aim, time, 0); aim('FR', 2.1, 0, -.55); aim('FL', .1, 0, -.1); aim('head', -.8); },
    guard(aim, time, breath) { manners.stand(aim, time, breath); aim('FR', .6, 0, .5); aim('FL', .1); aim('head', -.86, .34 * Math.sin(time * .5)); aim('cape', -.05 + .04 * breath); },
    talk(aim, time) { manners.stand(aim, time, 0); aim('FL', .35 + .35 * Math.sin(time * 5.1), 0, .3); aim('FR', .35 + .35 * Math.sin(time * 4.3 + 1.4), 0, -.3); aim('head', -.72 + .12 * Math.sin(time * 8.5), .14 * Math.sin(time * 1.9)); aim('body', .95, .06 * Math.sin(time * 2.3)); },
    listen(aim, time) { manners.stand(aim, time, 0); aim('head', -.76 + .1 * Math.max(0, Math.sin(time * 3.2)), .1, .2 * Math.sin(time * .8)); aim('FL', .4, 0, .2); aim('FR', .4, 0, -.2); },
    hammer(aim, time) { manners.stand(aim, time, 0); aim('FR', .6 + 1.1 * Math.max(0, Math.sin(time * 6.4)), 0, .1); aim('FL', .8); aim('head', -.95); aim('body', .8 + .06 * Math.sin(time * 6.4)); },
    knead(aim, time) { manners.stand(aim, time, 0); aim('FL', .9 + .3 * Math.sin(time * 5)); aim('FR', .9 - .3 * Math.sin(time * 5)); aim('head', -.92, .16 * Math.sin(time * 1.1)); },
    offer(aim, time) { manners.stand(aim, time, 0); aim('FL', 1 + .25 * Math.sin(time * 2.4), 0, .5 + .3 * Math.sin(time * 1.2)); aim('FR', .5, 0, -.2); aim('head', -.7, .5 * Math.sin(time * .9)); },
    admire(aim, time) { manners.stand(aim, time, 0); aim('head', -.35 + .05 * Math.sin(time), .3 * Math.sin(time * .7)); aim('FL', .45, 0, .2); aim('FR', .45, 0, -.2); },
    wish(aim, time, breath) { manners.sit(aim, time, breath); aim('FL', 1, 0, .35); aim('FR', 1, 0, -.35); aim('head', -.72 + .03 * breath); },
    lute(aim, time) { manners.stand(aim, time, 0); aim('FL', 1.25, 0, .5); aim('FR', .8 + .16 * Math.sin(time * 14), 0, -.4); aim('head', -.62 + .08 * Math.sin(time * 4.6), -.25 + .1 * Math.sin(time * 2.3)); aim('body', .95, .1 * Math.sin(time * 2.3)); },
    king(aim, time, breath) { manners.stand(aim, time, breath); aim('FR', .75, 0, .42); aim('FL', .25, 0, .1); aim('head', -.8, .3 * Math.sin(time * .8), .03 * breath); },
    /** On his throne, with cheese in both paws. */
    eat(aim, time) { manners.sit(aim, time, 0); const bite = Math.max(0, Math.sin(time * 1.7)); aim('body', .8); aim('FL', .55 + .25 * bite, 0, .3); aim('FR', .55 + .25 * bite, 0, -.3); aim('head', -.95 - .12 * bite + .05 * Math.sin(time * 16) * (1 - bite), .1 * Math.sin(time * .6)); },
    point(aim, time) { manners.stand(aim, time, 0); aim('FR', .5 + .08 * Math.sin(time * 20), 0, .8); aim('FL', -.1, 0, -.2); aim('head', -1.05 + .05 * Math.sin(time * 9)); aim('body', 1, .04 * Math.sin(time * 9)); },
    read(aim, time) { manners.stand(aim, time, 0); aim('FL', .5 + .04 * Math.sin(time * 2), 0, .1); aim('FR', .5 - .04 * Math.sin(time * 2), 0, -.1); aim('head', -1.15 + .08 * Math.sin(time * 1.6), .1 * Math.sin(time * 2.4)); },
    gasp(aim, time) { manners.stand(aim, time, 0); aim('head', -.5, .04 * Math.sin(time * 30)); aim('FL', 1.5, 0, .3); aim('FR', 1.5, 0, -.3); aim('body', 1.05); },
    trot(aim, time) { const run = time * 15, s = Math.sin(run) * .5; aim('FL', s); aim('HR', s * .85); aim('FR', -s); aim('HL', -s * .85); aim('head', .06 + .07 * Math.sin(run * 2)); aim('body', .03 * Math.sin(run * 2), .05 * Math.sin(run)); aim('tail', -.3, .3 * Math.sin(run * .5)); aim('tail2', -.1, .4 * Math.sin(run * .5 - 1)); aim('cape', -.2 + .06 * Math.sin(run)); }
};
const UPRIGHT = new Set(['sit', 'wish', 'nervous', 'cheer', 'proud', 'folded', 'scared', 'eat']), FEET = new Set(['stand', 'salute', 'guard', 'talk', 'listen', 'hammer', 'knead', 'offer', 'admire', 'lute', 'gasp', 'king', 'wipe', 'drum', 'bass', 'sing', 'point', 'read']);

const cloth = color => new T.MeshStandardMaterial({ color, roughness: .95 });
/** Small things, built once and shared. They are measured in metres next to an adult rat. */
const THINGS = {
    chef() { const g = new T.Group(), white = cloth(0xfaf4e6), a = new T.Mesh(turned([[.1, 0], [.108, .09], [.1, .1]], 24), white), b = new T.Mesh(new T.SphereGeometry(.14, 20, 12), white); white.side = T.DoubleSide; b.position.y = .15; b.scale.y = .62; g.add(a, b); for (let i = 0; i < 6; i++) { const p = new T.Mesh(new T.SphereGeometry(.062, 10, 8), white); p.position.set(Math.sin(i * 1.05) * .09, .165, Math.cos(i * 1.05) * .09); g.add(p); } return g; },
    cane() { return build(m => { const M = materials(); m.add(drum, M.beam, 0, .2, 0, .022, .4, .022); m.add(drum, M.beam, .03, .4, 0, .022, .09, .022, 0, 1.3); }); },
    spear() { return build(m => { const M = materials(); m.add(drum, M.beam, 0, .62, 0, .026, 1.24, .026); m.add(new T.ConeGeometry(.5, 1, 4), M.tin, 0, 1.33, 0, .1, .22, .035); m.add(orb, M.gold, 0, 1.22, 0, .055); m.add(cube, M.cloth, 0, 1.1, .06, .012, .16, .11, 0, 0, 0x8c1f30); }); },
    pick() { return build(m => { const M = materials(); m.add(drum, M.wood, 0, .2, 0, .024, .42, .024); m.add(cube, M.iron, 0, .39, 0, .26, .03, .03); }); },
    hammer() { return build(m => { const M = materials(); m.add(drum, M.wood, 0, .11, 0, .022, .26, .022); m.add(cube, M.iron, 0, .24, 0, .12, .06, .06); }); },
    ledger() { return build(m => { const M = materials(); m.add(cube, M.paint, 0, 0, 0, .2, .025, .26, 0, 0, 0x7b2b2f); m.add(cube, M.cream, 0, .016, 0, .18, .015, .24); for (let i = 0; i < 5; i++) m.add(cube, M.dark, 0, .026, -.08 + i * .04, .13, .003, .008); }); },
    scroll() { return build(m => { const M = materials(); m.add(cube, M.cream, 0, -.14, 0, .2, .3, .008); for (const y of [0, -.3]) m.add(drum, M.gold, 0, y, 0, .035, .26, .035, 0, Math.PI / 2); for (let i = 0; i < 6; i++) m.add(cube, M.dark, 0, -.05 - i * .036, .006, .14 - i % 2 * .04, .008, .002); }); },
    satchel() { return build(m => { const M = materials(); m.add(cube, M.paint, 0, 0, 0, .1, .17, .22, 0, 0, 0x8a5a2e); m.add(cube, M.paint, .012, .05, 0, .1, .09, .23, 0, 0, 0x6d4422); m.add(orb, M.gold, .066, .01, 0, .03); m.add(cube, M.cream, 0, .11, .02, .03, .1, .15); }); },
    lute() { return build(m => { const M = materials(); m.add(orb, M.wood, 0, 0, 0, .24, .3, .12); m.add(drum, M.dark, 0, .02, .056, .08, .012, .08, 0, 0, null, Math.PI / 2); m.add(cube, M.beam, 0, .27, 0, .035, .3, .025); m.add(cube, M.beam, 0, .43, -.02, .06, .07, .03, 0, 0, null, -.6); for (const x of [-.008, .008]) m.add(cube, M.gold, x, .2, .03, .004, .42, .004); }); },
    drum() { return build(m => { const M = materials(); m.add(drum, M.paint, 0, .13, 0, .34, .24, .34, 0, 0, 0x8c1f30); for (const y of [.03, .24]) m.add(drum, M.gold, 0, y, 0, .37, .03, .37); m.add(drum, M.cream, 0, .262, 0, .33, .012, .33); }); },
    loaf() { return build(m => { const M = materials(); for (let i = 0; i < 3; i++) m.add(orb, M.paint, (i - 1) * .1, 0, 0, .12, .1, .24, 0, 0, 0xd9953f); m.add(cube, M.wood, 0, -.055, 0, .36, .02, .28); }); },
    cape() { const g = new T.Group(), a = new T.Mesh(new T.CylinderGeometry(.1, .23, .46, 20, 4, true, Math.PI * .5, Math.PI), new T.MeshStandardMaterial({ color: 0x8c1f30, roughness: .9, side: T.DoubleSide })), b = new T.Mesh(new T.TorusGeometry(.105, .02, 8, 24), cloth(0xf4ead8)), c = new T.Mesh(new T.TorusGeometry(.23, .013, 6, 24, Math.PI), materials().gold); a.position.y = -.2; b.rotation.x = Math.PI / 2; b.position.y = .03; c.position.y = -.43; c.rotation.x = -Math.PI / 2; g.add(a, b, c); return g; },
    crown() { const c = hatModels.crown(); c.scale.setScalar(.3); return c; }
};
function build(draw) { const g = new T.Group(), m = masonry(g); draw(m); m.finish(); return g; }
const made = new Map(), thing = id => { if (!made.has(id)) made.set(id, THINGS[id]()); return made.get(id).clone(); };

/**
 * Who plays whom. `hide` leaves out parts of the original costume, `fur` and `dye` stain what stays, and `busy` is what they
 * do at work. `hat` is one from the wardrobe.
 */
const JOBS = {
    baker: [{ cast: 'announcer', hide: ['announcer_'], top: 'chef', busy: 'knead', fur: 0xf4ead8, bring: 'loaf' }],
    merchant: [{ cast: 'rogue', busy: 'offer', dye: [['tweed', 0x9db36a]] }],
    porter: [{ cast: 'rookie', back: 'crate', busy: 'hammer' }, { cast: 'rookie', back: 'barrel', busy: 'hammer', fur: 0xb9a58e }],
    mechanic: [{ cast: 'twinB', hat: 'racer', busy: 'hammer', hold: 'hammer' }],
    miner: [{ cast: 'ninja', hide: ['ninja_'], hat: 'helmet', busy: 'hammer', hold: 'pick', back: 'crate', lampLit: true }],
    guard: [{ cast: 'champion', hide: ['champion_satinw', 'champion_plate', 'champion_dark', 'champion_gem', 'champion_trim', 'champion_gold'], helmet: true, busy: 'guard', size: .345 }],
    sentinel: [{ cast: 'champion', hide: ['champion_satinw', 'champion_plate', 'champion_dark', 'champion_gem', 'champion_trim', 'champion_gold'], helmet: true, spear: true, busy: 'guard', size: .36 }],
    runner: [{ cast: 'twinA', side: 'satchel', busy: 'listen', hat: 'visor' }, { cast: 'twinA', side: 'satchel', busy: 'listen', dye: [['red', 0x8fae5a]], fur: 0xd8c0a0 }],
    tourist: [{ cast: 'rogue', hide: ['rogue_tweed'], hat: 'antenna', busy: 'admire', fur: 0xe9d9bf }, { cast: 'boxer', hide: ['boxer_glove', 'boxer_red', 'boxer_satinw', 'boxer_satin'], hat: 'fedora', busy: 'admire' }],
    child: [{ cast: 'rookie', hide: ['rookie_cotton'], hat: 'propeller', size: .19, busy: 'cheer' }, { cast: 'twinA', size: .175, busy: 'cheer', dye: [['red', 0xe0b04c]] }],
    elder: [{ cast: 'announcer', hide: ['announcer_'], busy: 'wish', hold: 'cane', fur: 0xd9d9de, size: .28 }],
    parent: [{ cast: 'twinB', busy: 'admire', dye: [['blue', 0xb05a7a]], fur: 0xe2c6a4 }],
    herald: [{ cast: 'announcer', busy: 'sing', bring: 'scroll', size: .32 }],
    musician: [{ cast: 'rogue', busy: 'lute', front: 'lute', dye: [['tweed', 0x7fa0b8]] }, { cast: 'ninja', hide: ['ninja_steel'], busy: 'drum', floor: 'drum', dye: [['black', 0x9a4a5a]] }],
    clerk: [{ cast: 'announcer', hide: ['announcer_'], hat: 'visor', busy: 'listen', bring: 'ledger', fur: 0xcdbba6, size: .285 }],
    // Old opponents from the Rat Fight Club, in the gear they fight in.
    boxer: [{ cast: 'boxer', busy: 'guard', size: .4 }], ninja: [{ cast: 'ninja', busy: 'guard', size: .36 }], tank: [{ cast: 'tank', busy: 'guard', size: .47 }], champion: [{ cast: 'champion', busy: 'guard', size: .47 }],
    king: [{ cast: 'announcer', hide: ['announcer_'], fur: 0xc3c8d6, top: 'crown', cape: true, busy: 'king', staff: 'cane', size: .4 }]
};
export const jobOf = (role, n = 0) => { const list = JOBS[role] ?? JOBS.tourist; return list[n % list.length]; };

/** One dressed rat. It faces +z. `play(move)` changes what it does, and `update` keeps its hind paws on the ground. */
export function createActor(library, role, n = 0) {
    const job = jobOf(role, n), size = job.size ?? ADULT * (1 + (n * 37 % 7 - 3) * .015), root = new T.Group(), body = arenaRat(library, job.cast), { model, bones } = body, at = new T.Vector3(), probe = new T.Vector3(), seed = n * 1.9 + role.length;
    // Models look along -z, like every rat in the game.
    const turn = new T.Group(); turn.rotation.y = Math.PI; root.add(turn); model.scale.setScalar(size); model.position.y = standing(job.cast) * size; turn.add(model);
    model.traverse(o => {
        if (!o.isMesh) return; if (job.hide?.some(h => o.name.startsWith(h))) o.visible = false; o.receiveShadow = true;
        if (job.fur && o.name.startsWith('body_')) o.material.color.set(job.fur); for (const [part, color] of job.dye ?? []) if (o.name.endsWith(part)) o.material.color.set(color);
    });
    root.updateMatrixWorld(true);
    const inverse = root.matrixWorld.clone().invert(), local = bone => bones[bone].getWorldPosition(at).applyMatrix4(inverse).clone(), k = size / .34;
    /** Fastens something to a bone, at a place next to it in metres of an adult rat. */
    function wear(object, bone, dx, dy, dz, { scale = 1, rx = 0, ry = 0, rz = 0 } = {}) { const p = local(bone); object.position.set(p.x + dx * k, p.y + dy * k, p.z + dz * k); object.rotation.set(rx, ry, rz); object.scale.multiplyScalar(scale * k); root.add(object); root.updateMatrixWorld(true); bones[bone].attach(object); return object; }
    if (job.hat) wear(hatModels[job.hat](), 'head', 0, job.hat === 'antenna' || job.hat === 'visor' ? .075 : .085, .075, { scale: job.hat === 'fedora' ? .27 : .29, rx: .06 });
    const crown = !job.top ? null : wear(thing(job.top), 'head', 0, .1, .06, { rx: .05 }); if (job.helmet) wear(guardHelmet(.112), 'head', 0, .05, .085, { rx: .1 });
    let cargo = null; if (job.back) cargo = wear(job.back === 'crate' ? crate(4 + n) : barrel(3 + n), 'body', 0, .1, -.05, { scale: job.back === 'crate' ? .24 : .26, rz: job.back === 'crate' ? 0 : Math.PI / 2, rx: 0 }); if (cargo && job.back === 'barrel') cargo.position.x += 0;
    if (job.side) wear(thing(job.side), 'body', .15, 0, -.02);
    // Things in the paws only come out when the rat stands up.
    const held = []; for (const [id, bone, dx, dy, dz, o] of [[job.hold, 'FR', 0, -.02, .02, { rx: 1.2 }], [job.front, 'body', 0, -.02, .16, { rz: -.9, rx: .2 }]]) if (id) held.push(wear(thing(id), bone, dx, dy, dz, o));
    const front = job.bring ? thing(job.bring) : null; if (front) { front.scale.multiplyScalar(k); root.add(front); } if (job.floor) { const f = thing(job.floor); f.position.set(0, 0, .34 * k); f.scale.multiplyScalar(k); root.add(f); }
    let staff = null; for (const id of [job.spear && 'spear', job.staff]) if (id) { const s = staff = thing(id); s.position.set(-.24 * k, 0, .18 * k); s.scale.multiplyScalar(k); root.add(s); }
    // The cape hangs from the neck of a rat that stands, so it is hung up while it stands.
    let cape = null; if (job.cape) { for (let i = 0; i < 30; i++) body.pose(MOVES[job.busy], i / 20, .05); root.updateMatrixWorld(true); const p = local('head'), c = thing('cape'); c.position.set(p.x, p.y - .07 * k, p.z - .05 * k); c.rotation.x = .12; c.scale.multiplyScalar(k); root.add(c); root.updateMatrixWorld(true); bones.body.attach(c); cape = c; }
    const down = model.position.y, heels = ['HL', 'HR'].map(key => { const p = bones[key].getWorldPosition(new T.Vector3()); p.y = 0; return { bone: bones[key], tip: bones[key].worldToLocal(p) }; });
    let move = job.busy, up = 0;
    const actor = {
        root, role, job, size, staff, cape, crown, get move() { return move; }, play(next) { move = next; }, loaded: null,
        update(dt, time) {
            body.pose(MOVES[move] ?? move, time + seed, dt || .05); const tall = FEET.has(move) || !!move.tall; let goal = down;
            if (tall) { model.updateWorldMatrix(true, true); goal = root.position.y - Math.min(...heels.map(({ bone, tip }) => bone.localToWorld(probe.copy(tip)).y)) / 1 + model.position.y; } else if (UPRIGHT.has(move)) goal = down + .14 * size;
            model.position.y = damp(model.position.y, T.MathUtils.clamp(goal, 0, size * 2), 11, dt || .05); up = damp(up, tall || UPRIGHT.has(move) ? 1 : 0, 9, dt || .05);
            for (const o of held) o.visible = up > .55; if (cargo) cargo.visible = actor.loaded ?? !tall;
            if (front) { front.visible = up > .55; front.position.set(0, (role === 'herald' ? .47 : .42) * k, .3 * k); front.rotation.set(role === 'herald' ? -.15 : -.5, 0, .05 * Math.sin(time * 2 + seed)); }
        }
    };
    return actor;
}

/** What somebody is doing right now, from the plan in kingdomPeople.js. */
export function moveOf(r) {
    if (r.salute > .1) return 'salute'; if (r.startled > 0) return 'gasp';
    if (r.walking) return r.speed > 1.5 ? 'trot' : 'walk'; if (r.look) return r.speaking ? 'talk' : 'listen';
    return { work: JOBS[r.role]?.[0].busy, load: 'hammer', deliver: 'hammer', inspect: 'admire', watch: r.role === 'guard' || r.role === 'sentinel' ? 'guard' : 'admire', wish: 'wish', read: r.role === 'herald' ? 'sing' : 'listen', play: JOBS[r.role]?.[0].busy }[r.task] ?? 'stand';
}

/** Everybody in the street. Rats that nobody can see do not move their paws. */
export function kingdomActors(scene, people) {
    const cast = new Map(), frustum = new T.Frustum(), view = new T.Matrix4(), ball = new T.Sphere(), count = new Map(), M = materials();
    const blobs = new T.InstancedMesh(new T.CircleGeometry(.5, 20).rotateX(-Math.PI / 2), M.shadow, people.length), pose = new T.Object3D(); blobs.frustumCulled = false; scene.add(blobs);
    let library = null, king = null;
    const ready = loadArenaRats().then(async lib => {
        library = lib;
        for (const r of people) { const n = count.get(r.role) ?? 0; count.set(r.role, n + 1); const a = createActor(lib, r.role, r.role === 'musician' ? n : n + (r.x > 0 ? 0 : 0)); if (r.role === 'musician' && n === 1) a.play('drum'); a.root.position.set(r.x, 0, r.z); scene.add(a.root); cast.set(r, a); for (let i = 0; i < 6; i++) a.update(.05, i); await new Promise(resolve => setTimeout(resolve)); }
        // He only shows himself in the film, but he is dressed in time for it.
        king = createActor(lib, 'king'); king.root.visible = false; king.root.position.set(0, -20, 0); scene.add(king.root);
    });
    return {
        ready, get library() { return library; }, get king() { return king; }, of: r => cast.get(r),
        update(dt, time, camera) {
            if (camera) { view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(view); }
            people.forEach((r, i) => {
                pose.position.set(r.x, .011, r.z); pose.rotation.set(0, r.yaw, 0); pose.scale.set(r.role === 'child' ? .3 : .46, 1, r.walking ? .74 : .5); if (r.role === 'child') pose.scale.z *= .6; if (r.away) pose.scale.setScalar(0); pose.updateMatrix(); blobs.setMatrixAt(i, pose.matrix);
                const a = cast.get(r); if (!a) return; a.root.position.set(r.x, r.shop ? .32 : 0, r.z); a.root.rotation.y = r.yaw;
                ball.center.set(r.x, .45, r.z); ball.radius = 1; a.root.visible = !r.away && (!camera || frustum.intersectsSphere(ball)); if (!a.root.visible) return;
                const want = moveOf(r); a.play(r.role === 'musician' && !r.look ? a.job.busy : want); a.loaded = r.loaded === undefined ? null : r.loaded; a.update(dt, time);
            }); blobs.instanceMatrix.needsUpdate = true;
        }
    };
}
