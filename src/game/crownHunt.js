import * as T from 'three';
import { applyTerrainPose, sampleTerrainHeight } from '../core/collision.js';
import { PLAY_RADIUS, YARD_CENTER_X, YARD_CENTER_Z } from '../core/worldBounds.js';
import { clearGardenSpot, distance } from '../systems/harvester.js';
import { gameSfx } from '../systems/gameSfx.js';
import { yardLamps } from '../world/yardLamps.js';
import { t } from '../i18n/index.js';
import { pickDlg } from '../i18n/say.js';
import { bestiary } from './bestiary.js';
import { createFilm } from './casinoFilm.js';
import { catPhoto, guardUniform, hammer, noticePost, wantedMap } from './crownGear.js';
import { createCrownWatch, fineOf, guardCount, GUARD_MARKS, POSTERS, rank, WANTED_SEALS } from './crownRules.js';
import { Rat } from './rat.js';
import { getRatKindConfig } from './ratConfig.js';
import { moveRatOnGround } from './ratMovement.js';
import { cancelPouncerEngage } from './ratPouncer.js';
import { seals } from './royalSeals.js';
import { lootSack } from './zenHomeExtras.js';

const TEAR_RANGE = 1.9, MARCH = 1.25, TAU = Math.PI * 2, TURN = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** Guards see a little further than a pouncer, and they do not give up as fast. */
const SENSES = { ...getRatKindConfig('pouncer'), visionRange: 7, engageRange: 6, flankChance: .85, reengageChance: .8, wanderSpeed: 1.35 };

/**
 * Chapter III, “Public Enemy No. 1”: wanted posters with the player's own cat, and the Royal Guard that looks for it. Only in
 * Zen, and only once the cat holds four Royal Seals.
 */
export function createCrownHunt({ scene, renderer, camera, player, rats, world, props, home, keys, begin, end, say, earn, wallet }) {
    const cat = player.container.position, watch = createCrownWatch(), posters = [], eye = new T.Vector3(), aim = new T.Vector3();
    let guards = [], route = [], leg = 0, on = false, time = 0, alarm = 0, again = 0, thief = null, spare = 0, quiet = 0, photo = null, fit = null, tool = null, chatter = 6, dark = 0;

    const lamp = yardLamps(scene).add(0xffb765, 7, 1.5, 0);
    /** The lantern hangs on the banner of the captain. It goes out with him. */
    function shine(night) {
        const r = guards.find(g => g.lantern && rats.includes(g) && !g.isConsumed && !g.isPinned);
        lamp.intensity = r ? (.6 + 3.2 * night) * (1 + .06 * Math.sin(time * 11)) : 0;
        if (r) r.lantern.getWorldPosition(lamp.position);
    }

    // --- posters -------------------------------------------------------------------------------------------------------
    function room(p, gap) {
        return clearGardenSpot(p, world(), gap) && props().every(q => q.used || distance(p, q) > gap + .8) && !(home() && distance(p, home()) < 6) && posters.every(o => distance(p, o) > 9);
    }
    function hang(p, i) {
        const crimes = seals.rooms, crime = t('wanted.crime.' + crimes[i % crimes.length]), made = noticePost(wantedMap(photo, crime, seals.count * 1000));
        const yaw = p.yaw ?? Math.atan2(YARD_CENTER_X - p.x, YARD_CENTER_Z - p.z) + (Math.random() - .5) * .8;
        made.group.position.set(p.x, 0, p.z); applyTerrainPose(made.group, yaw, 0); scene.add(made.group);
        posters.push({ x: p.x, z: p.z, yaw, ...made, up: true });
    }
    function clearPosters() { for (const p of posters) { p.group.removeFromParent(); p.paper.material.map.dispose(); p.paper.material.dispose(); } posters.length = 0; }
    /** One in sight of the cat, the others spread over the yard. */
    function hangAll() {
        clearPosters(); photo = catPhoto(renderer, player.catModel);
        for (let i = 0; i < 240 && posters.length < POSTERS; i++) {
            const first = !posters.length && i < 120, a = Math.random() * TAU, r = first ? 5.5 + Math.random() * 4 : 6 + Math.random() * (PLAY_RADIUS - 14), from = first ? cat : { x: YARD_CENTER_X, z: YARD_CENTER_Z };
            const p = { x: from.x + Math.sin(a) * r, z: from.z + Math.cos(a) * r }, gap = i < 160 ? 1.1 : .5;
            if (first) { p.yaw = Math.atan2(cat.x - p.x, cat.z - p.z); if (!room({ x: p.x + Math.sin(p.yaw) * 2.4, z: p.z + Math.cos(p.yaw) * 2.4 }, .7)) continue; }
            if (room(p, gap)) hang(p, posters.length);
        }
    }
    const nearest = () => posters.filter(p => p.up).sort((a, b) => distance(a, cat) - distance(b, cat))[0];
    const near = () => { const p = on && !film.active && nearest(); return p && distance(p, cat) < TEAR_RANGE ? p : null; };
    function use() {
        const p = near();
        if (!p) return false;
        p.up = false; p.paper.visible = false;
        player.catVfx.spawnLandingSmoke(new T.Vector3(p.x, sampleTerrainHeight(p.x, p.z) + .8, p.z)); gameSfx.paper();
        earn(watch.tear());
        if (watch.swept) { gameSfx.tutorialSound('success'); say(t('wanted.swept'), 5); } else say(t('wanted.torn.' + (watch.torn - 1) % 3), 3.5);
        return true;
    }

    // --- the guard -----------------------------------------------------------------------------------------------------
    /** Everything in the uniform is measured on the rat that wears it. */
    function measure(rat) {
        const { ratModel: model, ratContainer: box } = rat, home = box.position.clone(), turn = box.quaternion.clone();
        box.position.set(0, 0, 0); box.quaternion.identity(); box.updateMatrixWorld(true);
        const all = new T.Box3(), p = new T.Vector3(), points = [];
        model.traverse(o => { if (!o.isMesh || /accessor/i.test(o.name + (o.parent?.name ?? ''))) return; const at = o.geometry.attributes.position, step = Math.max(1, Math.floor(at.count / 4000)); for (let i = 0; i < at.count; i += step) { p.fromBufferAttribute(at, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, p); points.push(p.applyMatrix4(o.matrixWorld).clone()); all.expandByPoint(p); } });
        const long = all.max.z - all.min.z, slice = (a, b) => { const s = new T.Box3(); for (const q of points) if (q.z > all.max.z - long * b && q.z < all.max.z - long * a) s.expandByPoint(q); return s; };
        box.position.copy(home); box.quaternion.copy(turn);
        return { slice, all, long };
    }
    function dress(rat, captain) {
        if (!fit) {
            const { slice, all, long } = measure(rat), skull = slice(.08, .3), body = slice(.36, .62);
            fit = { head: { y: skull.max.y - (skull.max.y - skull.min.y) * .22, z: all.max.z - long * .2, r: Math.max(.07, (skull.max.x - skull.min.x) * .36) }, back: { y: body.max.y, w: Math.min((body.max.x - body.min.x) / 2, long * .16), front: all.max.z - long * .33, length: long * .34 } };
        }
        // In the rat's own space, so that it jumps, sways and falls over together with the rat.
        const gear = guardUniform(captain, fit), hold = new T.Group(), s = rat.ratModel.scale.x;
        hold.scale.setScalar(1 / s); hold.position.y = -.1 / s; hold.rotation.y = -rat.ratModel.rotation.y; hold.add(gear); rat.ratModel.add(hold);
        if (captain) { rat.lantern = new T.Object3D(); rat.lantern.position.copy(gear.userData.lantern); gear.add(rat.lantern); }
    }
    function recruit(p, yaw, i) {
        const rat = new Rat(scene, 'pouncer', 900 + i);
        rat.guard = true; rat.ritualRole = 'guard'; rat.kindConfig = SENSES; rat.getAllRats = () => rats; rat.sleepsAtNight = false; rat.pouncerTopic = 'dlg.guard.spotted.0'; rat.headingYaw = yaw;
        rat.ratContainer.position.set(p.x, 0, p.z); applyTerrainPose(rat.ratContainer, yaw, 0); rat.ratContainer.scale.setScalar(i ? 1.12 : 1.25);
        rat.modelReady.then(() => { if (rat.ratModel) dress(rat, !i); });
        rats.push(rat); guards.push(rat);
        return rat;
    }
    const alive = r => rats.includes(r) && !r.isConsumed && !r.isAbducted;
    function dismiss(r, smoke = true) {
        const i = rats.indexOf(r);
        if (i >= 0) { if (smoke) player.catVfx.spawnYardSmoke(r.ratContainer.position); rats.splice(i, 1); r.dispose(); }
        if (thief?.r === r) { thief.sack.removeFromParent(); thief = null; }
    }
    function goHome(smoke = true) { for (const r of guards) if (!r.isPinned) dismiss(r, smoke); guards = guards.filter(r => r.isPinned && rats.includes(r)); alarm = 0; }

    /** A walk through the yard that passes the posters which still hang. */
    function plan() {
        const a = Math.random() * TAU, stops = [];
        for (let i = 0; i < 7; i++) {
            const b = a + i * TAU / 7 * (a > 3 ? 1 : -1), r = 8 + Math.random() * (PLAY_RADIUS - 17);
            for (let k = 0; k < 12; k++) { const p = { x: YARD_CENTER_X + Math.sin(b + k * .13) * r, z: YARD_CENTER_Z + Math.cos(b + k * .13) * r }; if (clearGardenSpot(p, world(), .9)) { stops.push(p); break; } }
        }
        for (const p of posters) if (p.up && Math.random() < .6) stops.splice(1 + Math.floor(Math.random() * stops.length), 0, { x: p.x + Math.sin(p.yaw) * 1.6, z: p.z + Math.cos(p.yaw) * 1.6 });
        return stops;
    }
    function march() {
        route = plan().filter(Boolean); leg = 1;
        // They come up where the cat is not standing.
        const first = route.findIndex(p => distance(p, cat) > 13);
        if (route.length < 3 || first < 0) { route = []; watch.hurry(6); return; }
        route = [...route.slice(first), ...route.slice(0, first)];
        const yaw = Math.atan2(route[1].x - route[0].x, route[1].z - route[0].z);
        for (let i = 0; i < guardCount(seals.count); i++) { const r = recruit(rank(route[0], yaw, i), yaw, i); player.catVfx.spawnYardSmoke(r.ratContainer.position); }
        gameSfx.fightBell(2); say(t('guard.come'), 4.5); chatter = 4;
    }
    const busy = r => r.isPinned || r.isEngaging || r.isEscaping && r.pouncerHunter || r.state === 'SEARCHING' || r.pouncerHunter || r.rallyPoint?.until > r.worldTime;
    /** Walks towards a point and turns its nose there. Answers how far it still is. */
    function step(r, to, speed, dt, face = null) {
        const p = r.ratContainer.position, dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz);
        if (d > .05) moveRatOnGround(r, dx / d, dz / d, Math.min(speed, d / dt), dt);
        const yaw = d > .25 ? Math.atan2(dx, dz) : face ?? r.headingYaw;
        r.headingYaw += TURN(r.headingYaw, yaw) * Math.min(1, dt * 7); applyTerrainPose(r.ratContainer, r.headingYaw, 0, dt);
        if (r.ratModel) { const walk = d > .05 ? 1 : 0; r.ratModel.position.y = .1 + walk * .03 * Math.abs(Math.sin(time * 8.5)); r.ratModel.rotation.z = walk * .05 * Math.sin(time * 8.5); }
        r.collisionSphere.center.set(p.x, p.y + .2, p.z);
        return d;
    }
    function patrol(dt) {
        guards = guards.filter(alive);
        const troop = guards.filter(r => r !== thief?.r), hunters = troop.filter(r => r.isEngaging);
        if (!guards.length) { if (watch.marching) { watch.stop(); say(t('guard.none'), 4); } return; }
        // The first one who sees the cat calls the others.
        if (hunters.length && !alarm) {
            alarm = 1; again = 0; gameSfx.fightBell(3); gameSfx.playScoutWhistle?.(hunters[0]); hunters[0].showChatBubble(pickDlg('dlg.guard.spotted', 3)); bestiary.see('royal-guard');
        }
        if (alarm && (again -= dt) <= 0) {
            again = 1;
            if (hunters.length) { quiet = 0; for (const r of troop) if (!r.isEngaging && !r.isPinned && !(r.pouncerEngageCooldown > 0)) r.rallyPoint = { x: cat.x, z: cat.z, until: r.worldTime + 3 }; }
            else if (++quiet > 6) alarm = quiet = 0;
        }
        const free = troop.filter(r => !busy(r) && r.ratModel);
        if (free.length) {
            const lead = free[0], at = lead.ratContainer.position; if (route.length && step(lead, route[leg % route.length], MARCH, dt) < .6) leg++;
            lead.isEscaping = false;
            for (let i = 1; i < free.length; i++) { free[i].isEscaping = false; const to = rank(at, lead.headingYaw, i), far = distance(free[i].ratContainer.position, to); step(free[i], to, far > 1.5 ? 2.6 : MARCH * 1.12, dt, lead.headingYaw); }
            if ((chatter -= dt) <= 0 && distance(at, cat) < 14) { chatter = 7 + Math.random() * 6; free[Math.floor(Math.random() * free.length)].showChatBubble(pickDlg('dlg.guard.march', 5)); }
        }
        fine();
        if (thief) {
            const { r } = thief;
            if ((thief.left -= dt) <= 0) { say(t('guard.away'), 3.5); dismiss(r); }
            else if ((thief.again -= dt) <= 0 && !r.isPinned) { thief.again = 3; r.beginFlee(cat, 'panic'); }
        }
    }
    /** A guard who knocks the cat over takes a tenth of its loose marks, stuffs them in a sack and runs. */
    function fine() {
        if (spare > 0 || !player.isStunned) return;
        const r = guards.find(g => g.hasStunnedCat && !g.isPinned && g !== thief?.r);
        if (!r) return;
        spare = 14; for (const g of guards) { g.pouncerEngageCooldown = Math.max(g.pouncerEngageCooldown ?? 0, 11); g.rallyPoint = null; if (g.isEngaging) cancelPouncerEngage(g); }
        alarm = 0;
        const n = thief ? 0 : wallet.spend(fineOf(wallet.pocket));
        r.showChatBubble(pickDlg('dlg.guard.fine', 3));
        if (!n) { say(t('guard.poor'), 4); return; }
        const sack = lootSack(), body = new T.Box3().setFromObject(r.ratModel), size = r.ratContainer.scale.y;
        sack.scale.setScalar((body.max.y - body.min.y) * .9 / size); sack.position.set(0, .34, -.12); r.ratContainer.add(sack);
        r.loot = n; r.ritualRole = null; r.kindConfig = getRatKindConfig('pouncer'); r.pouncerEngageCooldown = 60; thief = { r, sack, left: 32, again: 0 };
        say(t('guard.fined', { n: n.toLocaleString() }), 5); gameSfx.playLaugh();
    }

    // --- the film that opens the chapter -------------------------------------------------------------------------------
    const films = {}, cues = {}, during = {};
    let stage = null;
    const film = createFilm({ films, cues, during, text: id => t('crown.film.' + id, keys()), wait: () => stage?.cast.every(r => r.ratModel) });
    function local(x, y, z) { const { x: px, z: pz, yaw, g } = stage; return [px + x * Math.cos(yaw) + z * Math.sin(yaw), g + y, pz - x * Math.sin(yaw) + z * Math.cos(yaw)]; }
    function stand(r, x, z, yaw, walk = 0) {
        const [a, , b] = local(x, 0, z); r.ratContainer.position.set(a, 0, b); r.headingYaw = stage.yaw + yaw; applyTerrainPose(r.ratContainer, r.headingYaw, 0);
        if (r.ratModel) { r.ratModel.position.y = .1 + .03 * Math.abs(Math.sin(walk * 8.5)); r.ratModel.rotation.z = .05 * Math.sin(walk * 8.5); }
    }
    /** One nails, one gives advice, the third keeps watch. */
    function nailing(u, dt, clock) {
        const [a, b, c] = stage.cast, hit = Math.max(0, Math.sin(clock * 7));
        stand(b, .56, .42, Math.PI + .5); stand(a, -.75, 1.15, Math.PI - .5); stand(c, 1.7, 1.9, .3);
        tool.visible = true; tool.position.set(...local(.36, .5, .36)); tool.rotation.set(0, stage.yaw, .3 + hit * 1.1);
        if (hit > .95 && !stage.knock) { stage.knock = true; gameSfx.playLand(); } else if (hit < .3) stage.knock = false;
    }
    during.count = during.nail = nailing;
    during.face = () => { tool.visible = false; for (const [i, r] of stage.cast.entries()) stand(r, 2.6 + i, 4, 0); };
    during.march = during.fine = (u, dt, clock) => { tool.visible = false; const z = film.shot === 'march' ? -1.9 + clock * MARCH : 2; stage.cast.forEach((r, i) => { const p = rank({ x: 0, z: 0 }, 0, i); stand(r, -2.4 + p.x, z + p.z, 0, film.shot === 'march' ? clock : 0); }); };
    during.tear = during.shrug = () => { for (const r of stage.cast) r.ratContainer.visible = false; };
    cues.count = () => gameSfx.fightBell(); cues.march = () => gameSfx.fightBell(2); cues.fine = () => gameSfx.playRatSqueak(); cues.shrug = () => gameSfx.playMeow();
    cues.tear = () => { const [x, , z] = local(.1, 0, 1.75); cat.set(x, 0, z); player.headingYaw = stage.yaw + Math.PI; applyTerrainPose(player.container, player.headingYaw, 0); player.container.visible = true; };
    function play() {
        const p = posters.find(o => o.up);
        if (!p) return false;
        stage = { x: p.x, z: p.z, yaw: p.yaw, g: sampleTerrainHeight(p.x, p.z), cast: [] };
        for (let i = 0; i < 3; i++) stage.cast.push(recruit(p, p.yaw, i));
        tool ??= hammer(); scene.add(tool); tool.visible = false; player.container.visible = false;
        const shot = (id, seconds, a, b, c, d) => [id, seconds, local(...a), local(...b), local(...c), local(...d)];
        films.now = [
            shot('count', 4.4, [3.4, 1.6, 5.4], [2.5, 1.25, 4.4], [0, .7, .2], [0, .75, .2]),
            shot('nail', 4.4, [-1.7, .75, 2], [-1.45, .72, 1.8], [.15, .62, .2], [.15, .66, .2]),
            shot('face', 4, [.12, .97, 1.95], [.05, .96, 1.5], [0, .94, 0], [0, .96, 0]),
            shot('march', 4.6, [-3.3, .42, 4.3], [-3.2, .4, 4], [-2.4, .45, .5], [-2.4, .42, 2]),
            shot('fine', 5.2, [-1.5, .62, 3.9], [-1.65, .56, 3.55], [-2.4, .36, 1.9], [-2.4, .36, 1.9]),
            shot('tear', 5.4, [1.15, .95, 3.3], [.95, .85, 3], [0, .72, .5], [0, .75, .4]),
            shot('shrug', 3.4, [.75, .5, .35], [.65, .46, .5], [.1, .36, 1.75], [.1, .36, 1.75])
        ];
        begin(); film.start('now', finish);
        return true;
    }
    function finish() {
        if (!stage) return;
        cues.tear(); for (const r of stage.cast) dismiss(r, false);
        guards = []; stage = null; tool.visible = false; tool.removeFromParent();
        bestiary.see('wanted'); watch.hurry(25); end();
    }

    // --- every frame ---------------------------------------------------------------------------------------------------
    /** `calm`: nothing else has the cat or the camera. `peace`: no ship, no summons and no ritual that could be disturbed. */
    function update(dt, { night, calm, peace }) {
        if (!on) return;
        dark = night; shine(night);
        time += dt; spare = Math.max(0, spare - dt);
        if (!bestiary.met('wanted') && calm && peace && time > 5 && play()) return;
        const event = watch.update(dt, { night, calm: calm && peace, hunting: alarm > 0 });
        if (event === 'posters') { hangAll(); say(t('wanted.again'), 4.5); }
        else if (event === 'march') march();
        else if (event === 'leave') { goHome(); }
        if (!peace && watch.marching) { watch.stop(); goHome(); }
        if (guards.length || watch.marching) patrol(dt);
    }
    return {
        update, use,
        /** The film has the camera while the rest of the yard holds its breath. */
        frame(dt) { if (!film.active) return; time += dt; film.frame(dt, eye, aim, camera.aspect); if (film.active) { camera.position.copy(eye); camera.lookAt(aim); } if (stage) { const far = ['march', 'fine'].includes(film.shot); lamp.position.set(...(far ? local(-2, 1.7, 3.6) : local(.7, 1.9, 2.1))); lamp.intensity = 9 * dark; } },
        get filming() { return film.active; }, skip() { if (film.active) film.skip(); },
        get near() { return !!near(); },
        /** Lines for the board at the top of the yard. */
        notes() {
            if (!on || film.active) return [];
            const list = [], lead = guards.find(r => alive(r) && r !== thief?.r), p = nearest();
            if (thief && alive(thief.r)) list.push({ label: t('guard.sack', { n: thief.r.loot.toLocaleString(), s: Math.ceil(thief.left) }), at: thief.r.ratContainer.position });
            if (lead && (alarm || distance(lead.ratContainer.position, cat) < 24)) list.push({ label: t(alarm ? 'guard.hunting' : 'guard.sign'), at: lead.ratContainer.position });
            if (p && distance(p, cat) < 13) list.push({ label: t('wanted.sign', { n: watch.torn, all: POSTERS }), at: p, prompt: near() ? t('wanted.tear') : '' });
            return list;
        },
        /** A guard has been eaten. */
        caught(info) { if (info.loot) thief = null; earn(GUARD_MARKS); },
        /** Called when a run starts, after the house has been placed. */
        begin() { on = seals.count >= WANTED_SEALS; if (on) hangAll(); },
        reset() { film.stop(); if (stage) { stage = null; tool?.removeFromParent(); } goHome(false); guards = []; thief = null; clearPosters(); watch.reset(); on = false; time = alarm = spare = lamp.intensity = 0; },
        /** For the Vite server: `?crown=march` does not wait. */
        hurry() { bestiary.see('wanted'); watch.hurry(2); }
    };
}
