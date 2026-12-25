import * as T from 'three';
import {CatVfx} from '../systems/catVfx.js';
import {gameSfx} from '../systems/gameSfx.js';
import {t} from '../i18n/index.js';
import {dist,entry} from './heistRules.js';
import {Lab,pickMission} from './labRules.js';
import {createLabRoom} from './labRoom.js';
import {MARKS} from './labProps.js';

const {smoothstep,lerp,clamp} = T.MathUtils;
const FILM = [3,6.2,10.4];
const SOUNDS = {plate:'land',gate:'door',shut:'vent',cheese:'swipe',paper:'swipe',knock:'mouse_hit',free:'shatter',zap:'stun',
    dark:'groundHit',sabotage:'groundHit',blackout:'finalHit',meltdown:'finalHit',beam:'ufo_abducting',camera:'whistle',caught:'ufo_enter'};
const offstage = {x:100,z:100};

/** Runs one visit to the UFO lab: opening film, mission, holding tube and result. */
export function createLabRun({player,camera,look,useLabel,onEnd}) {
    const game = new Lab();
    game.reset();
    const room = createLabRoom(game), cat = player.container.position;
    const fx = new CatVfx(room.scene);
    const eye = new T.Vector3(), aim = new T.Vector3();
    let active = false, mode = '', time = 0, line = -1, landed = false, last = null, ended = false, lifted = 0;

    const make = (tag,name) => { const el = document.createElement(tag); el.className = name; el.hidden = true; document.body.append(el); return el; };
    const header = make('div','yard-event lab-header'), cue = make('div','yard-marker'), glowEl = make('div','lab-glow');
    const title = document.createElement('b'), steps = document.createElement('span'), status = document.createElement('span'), clock = document.createElement('span');
    header.append(title,steps,clock,status);
    const subtitle = document.querySelector('.heist-subtitle');
    const skip = make('button','heist-skip');
    skip.type = 'button';
    skip.onclick = () => finishFilm();

    const hideHud = () => { header.hidden = cue.hidden = glowEl.hidden = true; };
    function home() {
        cat.set(entry.x,0,entry.z);
        player.headingYaw = Math.PI;
        player.container.rotation.set(0,Math.PI,0);
        player.container.visible = true;
        if (player.catModel) player.catModel.rotation.z = 0;
    }
    function calm() {
        player.tractorX = player.tractorZ = player.empLeft = 0;
    }
    function start(level,mission) {
        active = true; ended = false;
        last = mission ?? devMission() ?? pickMission(last);
        game.reset(level,last);
        room.scene.add(player.container);
        look.yaw = 0; look.pitch = .67;
        calm(); home(); room.reset(); hideHud();
        document.body.classList.add('in-lab');
        mode = 'film'; time = 0; line = -1; landed = false;
        player.container.visible = false;
    }
    const devMission = () => import.meta.env.DEV ? new URLSearchParams(location.search).get('lab') || undefined : undefined;
    function stop() {
        if (!active) return;
        finishFilm();
        active = false; mode = '';
        calm(); home(); hideHud(); room.unfilm();
        fx.update(5);
        document.body.classList.remove('in-lab','heist-film');
    }
    function finishFilm() {
        if (mode !== 'film') return;
        mode = 'play'; skip.hidden = true;
        subtitle.textContent = '';
        document.body.classList.remove('heist-film');
        room.unfilm(); home();
        // Rats rehearse their rounds during the film. The mission clock starts now.
        game.last = null;
    }

    function film(dt) {
        if (!time) {
            document.body.classList.add('heist-film');
            skip.hidden = false; skip.textContent = t('heist.skip');
        }
        time += dt;
        if (time >= FILM[2]) { finishFilm(); return false; }
        const shot = FILM.findIndex(end => time < end);
        if (shot !== line) {
            line = shot;
            subtitle.textContent = t(['lab.film.rats','lab.film.'+game.mission,'lab.film.cat'][shot]);
            if (shot < 2) gameSfx.playRatSqueak();
        }
        for (const rat of game.rats) game.patrol(rat,dt,offstage,false);
        if (shot === 0) {
            const a = .5+time*.16;
            aim.set(0,.8,0); eye.set(Math.sin(a)*4.6,2.7-.2*time,Math.cos(a)*4.6);
        } else if (shot === 1) {
            const stops = game.mission === 'papers' ? game.papers : game.stations;
            const span = (FILM[1]-FILM[0])/stops.length, i = Math.min(stops.length-1,Math.floor((time-FILM[0])/span)), at = stops[i];
            const drift = ((time-FILM[0])%span)/span;
            aim.set(at.x,.6,at.z);
            eye.set(at.x-(Math.sign(at.x) || .6)*(1.7-.3*drift),2.5,at.z+2.3-.3*drift);
        } else {
            const u = time-FILM[1], drop = Math.min(1,u/.72);
            player.container.visible = true;
            cat.set(0,3.5*(1-drop*drop),entry.z);
            player.container.rotation.y = Math.PI*smoothstep(u,3,3.7);
            if (drop >= 1 && !landed) { landed = true; fx.spawnYardSmoke(cat); gameSfx.heistSound('land'); gameSfx.playMeow(); }
            const pull = smoothstep(u,3,4.2);
            aim.set(0,.3+cat.y*.4,entry.z-1.95*pull);
            eye.set(1.25*(1-pull),1.1+cat.y*.66+pull*9.6,7.54+2.36*pull);
        }
        return true;
    }

    /** Sounds and shouts for what just happened. */
    function react() {
        for (const name of game.events) {
            if (SOUNDS[name]) gameSfx.heistSound(SOUNDS[name]);
            if (name === 'repaired') { gameSfx.tutorialSound('fail'); room.shout(mechanic(),'lab.say.fixed'); }
            else if (name === 'mechanic') { gameSfx.playRatSqueak(); room.shout(mechanic(),'lab.say.broken'); }
            else if (name === 'lured') { gameSfx.playRatSqueak(); room.shout(room.nearestRat(game.baits.at(-1) ?? cat),'lab.say.cheese'); }
            else if (name === 'bank') gameSfx.tutorialSound('success');
            else if (name === 'wrong') { gameSfx.tutorialSound('fail'); room.shout(0,'lab.say.wrong'); }
            else if (name === 'meltdown') { gameSfx.playRatSqueak(); game.rats.forEach((_,i) => room.shout(i,'lab.say.run'+i,4)); }
            else if (name === 'blackout') { gameSfx.playRatSqueak(); room.shout(0,'lab.say.dark',3); }
            else if (name === 'zap') player.empLeft = 1.1;
            else if (name === 'free') fx.spawnYardSmoke(cat);
        }
    }
    const mechanic = () => game.rats.length-1;

    function target() {
        if (game.done) return entry;
        if (game.mission === 'papers') {
            const left = game.papers.filter(p => !p.taken);
            return left.length ? viaPlate(left.sort((a,b) => dist(a,cat)-dist(b,cat))[0]) : entry;
        }
        return viaPlate(game.goal ?? entry);
    }
    /** The reactor room needs its plate first. */
    function viaPlate(goal) {
        const inside = p => Math.abs(p.x) < 2 && p.z < -3.3;
        if (game.gate.open || inside(goal) === inside(cat)) return goal;
        return game.plates[inside(cat) ? 1 : 0];
    }
    function arrow(pos) {
        const angle = Math.atan2(cat.x-pos.x,cat.z-pos.z)-look.yaw;
        return ['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(angle*4/Math.PI)%8+8)%8];
    }
    function hud(result) {
        header.hidden = cue.hidden = false;
        title.textContent = t(game.meltdown ? 'lab.escape' : 'lab.mission.'+game.mission);
        steps.replaceChildren(...(game.mission === 'papers'
            ? [game.bank+'/'+game.papers.length+(game.carry ? ' +'+game.carry : '')]
            : game.stations.map(s => {
                const el = document.createElement('i');
                el.textContent = s.kind === 'generator' ? MARKS[s.mark].symbol : s.kind === 'valve' ? '❄' : '☢';
                el.style.color = s.kind === 'generator' ? MARKS[s.mark].color : s.kind === 'valve' ? '#8fe3ff' : '#c9ff63';
                el.classList.toggle('is-off',!s.on);
                return el;
            })));
        const seconds = Math.ceil(game.time), goal = target();
        clock.textContent = seconds+'s';
        clock.classList.toggle('heist-urgent',(seconds <= 10 || game.meltdown) && seconds > 0 && !result);
        status.textContent = t('heist.alarms')+' '+game.alarm+'/'+game.strikes+'   '+arrow(goal)+' '+Math.round(dist(cat,goal))+' m';
        glowEl.hidden = !(game.meltdown || seconds <= 10);
        cue.textContent = hint();
    }
    function hint() {
        if (game.held) return game.alarm >= game.strikes ? t('lab.caught') : game.action === 'break' ? useLabel()+'  '+t('lab.break',{n:game.held.left}) : t('lab.held');
        if (game.work) return t('lab.working');
        if (game.noticeTime > 0) return t('lab.'+game.notice);
        if (game.action && game.action !== 'cheese') return useLabel()+'  '+t('lab.use.'+game.action);
        if (game.done) return t(game.meltdown ? 'lab.run' : 'lab.leave');
        const tips = ['goal.'+game.mission,...(game.lures ? ['tip.cheese'] : []),'tip.camera','tip.gate'];
        const tip = tips[Math.floor(game.elapsed/5)%tips.length];
        return (tip === 'tip.cheese' ? useLabel()+'  ' : '')+t('lab.'+tip,{n:game.lures});
    }

    /** The beam carries the cat to the holding tube, and the cat stays there until it breaks out. */
    function hold() {
        const {held,chamber} = game;
        lifted = Math.min(1,held.time/1.1);
        const u = smoothstep(lifted,.15,.85), rise = Math.sin(Math.PI*Math.min(1,lifted))*1.7;
        cat.set(lerp(held.from.x,chamber.x,u),lerp(0,.18,u)+rise,lerp(held.from.z,chamber.z,u));
        player.container.rotation.set(0,player.headingYaw+(lifted < 1 ? held.time*5 : Math.sin(room.time*3)*.4),0);
        player.headingYaw = -Math.sign(chamber.x)*Math.PI/2;
    }

    function play(dt) {
        let moving = false;
        if (!game.held) {
            const x = cat.x, z = cat.z;
            player.tractorX = game.tractor.fx || 0; player.tractorZ = game.tractor.fz || 0;
            player.update(dt,[],look.yaw,[],[],[]);
            cat.y = 0; player.container.rotation.set(0,player.headingYaw,0);
            moving = player.isMoving;
            if (game.shock > .9) { cat.x = x; cat.z = z; }
        }
        const alarms = game.alarm, result = game.update(dt,cat,player.isSneaking,player.isRunning,moving);
        if (game.held) hold(); else cat.y = 0;
        if (game.alarm > alarms) calm();
        react();
        if (game.tick !== null && game.tick !== undefined) gameSfx.heistCountdown(game.tick);
        fx.update(dt);
        hud(result);
        if (!result || ended) return;
        ended = true; mode = 'over';
        calm(); hideHud();
        if (game.held) { game.held = null; home(); }
        onEnd(result,game);
    }

    function follow() {
        const pitch = clamp(look.pitch+.44,1,1.38), margin = Math.min(1,camera.aspect);
        const x = clamp(cat.x,-9+3.4*margin,9-3.4*margin), z = clamp(cat.z,-8+2.9*margin,8-3.4*margin);
        // An overloading reactor shakes the room, unless the player asked for less motion.
        const shake = game.meltdown && mode === 'play' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? .035 : 0;
        camera.position.set(x+Math.sin(look.yaw)*12*Math.cos(pitch)+shake*Math.sin(room.time*47),12*Math.sin(pitch),
            z+Math.cos(look.yaw)*12*Math.cos(pitch)+shake*Math.sin(room.time*59));
        camera.lookAt(x,.3,z);
    }
    function frame(dt,renderer) {
        if (!active) return;
        const filming = mode === 'film' && (dt ? film(dt) : line >= 0);
        if (!filming && mode === 'play' && dt) play(dt);
        if (!active) return;
        room.tick(mode === 'over' ? 1/60 : dt,cat,camera);
        if (filming) {
            if (dt) fx.update(dt);
            room.film(eye,aim);
            camera.position.copy(eye); camera.lookAt(aim);
        } else follow();
        renderer.render(room.scene,camera);
    }
    function use() {
        if (mode === 'film') { finishFilm(); return; }
        if (mode !== 'play') return;
        game.use(cat);
        react(); game.events = [];
    }
    return {start,stop,frame,use,game,room,
        get active() { return active; },
        get near() { return mode === 'play' && !!game.action; },
        get loud() { return mode === 'play' && game.meltdown; }};
}
