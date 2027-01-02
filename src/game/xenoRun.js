import * as T from 'three';
import {bestiary} from './bestiary.js';
import {gameSfx} from '../systems/gameSfx.js';
import {matchesBind} from '../core/keybinds.js';
import {createXenoHud} from '../ui/xenoHud.js';
import {pawlPortrait} from '../ui/pawlPortrait.js';
import {Hunt,dist} from './xenoRules.js';
import {castReady} from './xenoCast.js';
import {createXenoFilm} from './xenoFilm.js';
import {createXenoRoom} from './xenoRoom.js';

const {lerp,clamp} = T.MathUtils;
const DISTANCE = 2.7, QUIPS = 8;
// Pawl says these once per run. After that the signs and sounds are enough.
const ONCE = new Set(['hacking','consoleOn','hidden','learnHide','learnCan','winded','gasp','noCans','sniff','skillMiss','closeCall','heard','vent','seen']);

/** Runs one hunt: the cat, the low camera, Pawl's comments and the sounds. */
export function createXenoRun({player,camera,look,onEnd}) {
    const game = new Hunt();
    game.reset();
    const room = createXenoRoom(game), hud = createXenoHud(), cat = player.container.position;
    const eye = new T.Vector3(), aim = new T.Vector3(), face = new T.Vector3(), chest = new T.Vector3();
    const film = createXenoFilm({game,room,player,camera,hud}), near = camera.near;
    // The models are large. Fetch them as soon as somebody opens the hunt.
    let ready = false, failed = false, waitingFilm = false, pressed = 0;
    const loaded = castReady();
    loaded.then(() => { ready = true; },error => { console.error('The hunt could not load its models:',error); failed = true; });
    let active = false, over = false, zoom = DISTANCE, quip = 0, intro = 0, thud = 0, growl = 9, heart = 0, said = '', bag = [], told = new Set(), fov = 0, nook = '';

    function start(level,withFilm = false) {
        active = true; over = false;
        game.reset(level);
        film.clear();
        room.scene.add(player.container);
        player.container.add(room.rider.group);
        room.reset();
        cat.set(game.start.x,0,game.start.z);
        // Look down the longest open line from the pod.
        const ways = [0,Math.PI/2,Math.PI,-Math.PI/2].map(a => [game.reach(cat,{x:cat.x-Math.sin(a)*12,z:cat.z-Math.cos(a)*12}),a]).sort((a,b) => b[0]-a[0]);
        look.yaw = ways[0][1]; look.pitch = .42;
        player.headingYaw = look.yaw+Math.PI;
        player.container.visible = true;
        player.tractorX = player.tractorZ = player.empLeft = 0;
        fov = camera.fov; zoom = DISTANCE; intro = withFilm ? 1 : 0; said = ''; quip = 120; bag = []; told.clear(); waitingFilm = withFilm;
        document.body.classList.add('in-xeno');
        hud.show(true);
    }
    /** The film hands over with everybody back in place. */
    function beginPlay() {
        player.container.add(room.rider.group);
        cat.set(game.start.x,0,game.start.z);
        player.headingYaw = look.yaw+Math.PI;
        player.container.rotation.set(0,player.headingYaw,0,'XYZ');
        zoom = DISTANCE;
    }
    function stop() {
        if (!active) return;
        film.clear(); hush();
        active = false;
        player.runLocked = false; player.runSpeed = 4.85;
        player.applyInvulnLook(false,0);
        player.container.visible = true;
        room.rider.group.removeFromParent();
        camera.fov = fov; camera.near = near; camera.updateProjectionMatrix();
        hud.show(false);
        document.body.classList.remove('in-xeno');
    }
    const playable = () => active && ready && !over && !waitingFilm && !film.active && !player.controlsBlocked;
    const use = () => { if (film.active) film.finish(); else if (playable()) { game.use(cat); react(); } };
    /** One button for both: it answers a skill check, or tells Pawl to hold his breath. */
    const cloak = () => {
        if (film.active) { film.finish(); return; }
        if (!playable()) return;
        // A late press on a skill check should not make him hold his breath.
        if (game.skill) { game.strike(); pressed = .45; }
        else if (pressed <= 0) game.cloak();
        react();
    };
    hud.onCheck(cloak);
    const toss = () => { if (playable()) { game.toss(cat,look.yaw+Math.PI); react(); } };
    window.addEventListener('keydown',event => {
        if (!playable() && !film.active || event.repeat || player.controlsBlocked) return;
        if (matchesBind('skill',event)) { event.preventDefault(); cloak(); }
        else if (matchesBind('pounce',event)) toss();
    });
    function applyPad(pad) {
        if (pad.just.a) cloak();
        else if (pad.just.y) use();
        else if (pad.just.x) toss();
    }

    const speak = (id,seconds) => { if (ONCE.has(id)) { if (told.has(id)) return; told.add(id); } said = id; hud.speak(id,{n:game.chances},seconds); };
    /** Sounds and comments for what just happened. Clears the list, so nothing plays twice. */
    function react() {
        const x = game.xeno;
        for (const name of game.events) {
            if (['hiss','scream','sniff','rattle','open','ventIn','ventOut','lost'].includes(name)) gameSfx.xeno(name,x);
            else if (['klaxon','gasp','cloak','exhale','empty'].includes(name)) gameSfx.xeno(name,name === 'klaxon' ? game.exit : null);
            else if (name === 'heard') { gameSfx.xeno('hiss',x); speak('heard'); }
            else if (name === 'lunge') gameSfx.xeno('roar',x);
            else if (name === 'slam') { gameSfx.xeno('open',x); gameSfx.xeno('thud',x); }
            else if (name === 'clatter') gameSfx.xeno(name,game.noise ?? cat);
            else if (name === 'caught') { gameSfx.xeno('scream',null); gameSfx.playMeow(); }
            else if (name === 'console' || name === 'liftOpen') gameSfx.tutorialSound('success');
            else if (name === 'hide' || name === 'unhide') {
                nook = game.hidden?.spot.kind ?? nook;
                if (nook === 'box') gameSfx.xeno('box',null,name === 'hide' ? 1 : .6); else gameSfx.heistSound('vent');
            }
            else if (name === 'can') gameSfx.heistSound('swipe');
            else if (name === 'toss') gameSfx.xeno('toss');
            else if (name === 'lift') gameSfx.heistSound('door');
            else if (name === 'respawn') { zoom = DISTANCE; gameSfx.playTeleport(); room.fx.spawnYardSmoke(cat); }
            else if (name === 'skillWarn' || name === 'skillMiss') gameSfx.xeno(name);
            else if (name === 'skillHit') { gameSfx.playSkillHit(game.skills%4+1); hud.good(); }
            if (name === 'skillMiss') { hud.bad(); room.sparks(game.work ?? cat); }
            if (name === 'notFooled') speak('notFooled');
            if (name === 'ventOut') { gameSfx.xeno('roar',x,.7); if (!hud.talking) speak('vent'); }
        }
        game.events = [];
        if (game.notice) { speak(game.notice,game.noticeTime+.6); game.notice = ''; }
    }

    function ears(dt) {
        const x = game.xeno, humming = game.consoles.filter(o => o.on).sort((a,b) => dist(a,cat)-dist(b,cat))[0];
        // Sound comes round the corners: count the steps through the corridors, not the metres through the walls.
        const ear = game.hidden?.spot.front ?? cat, field = game.field(ear);
        gameSfx.xenoEars(player,look.yaw,p => {
            const straight = dist(ear,p), clear = game.sees(ear,p), walk = game.walkFrom(field,p);
            return {clear,far:clear ? straight : Math.max(straight,walk === 99 ? straight*1.4 : walk)};
        });
        // The console being restarted, the lift on its way, or the nearest machine left running.
        if (game.held > 0) gameSfx.machine(null);
        else if (game.work) gameSfx.machine(game.work);
        else if (game.lift && !game.lift.open) gameSfx.machine(game.exit,.9);
        else gameSfx.machine(humming,.28);
        if (x.state === 'vent') return;
        // Far away it is mostly quiet. Close by it never shuts up.
        if (x.state !== 'open' && (growl -= dt) <= 0) { growl = lerp(3.2,11,clamp(x.near/18,0,1))+Math.random()*3; gameSfx.xeno('growl',x); }
        if (x.moving && (thud -= dt*(.6+x.speed*.5)) <= 0) { thud = 1; gameSfx.xeno('thud',x,x.state === 'chase' || x.state === 'lunge' ? 1 : .7); }
    }
    /** The heartbeat is the warning: faster and harder the closer it gets. */
    function pulse(dt) {
        const {fear} = game;
        if (fear <= 0) { heart = 0; return; }
        if ((heart -= dt) > 0) return;
        heart = 1.15-.8*fear;
        gameSfx.xeno('heart',null,.25+.75*fear); hud.beat(fear);
    }

    function talk(dt) {
        // The film explains it all. Without it, one reminder.
        const lines = ['intro'];
        if (intro < lines.length) { if (!hud.talking) speak(lines[intro++],4.2); return; }
        if (hud.talking || game.xeno.state === 'chase' || game.held > 0 || game.xeno.near < 8) return;
        if ((quip -= dt) > 0) return;
        quip = 150+Math.random()*90;
        if (!bag.length) bag = Array.from({length:QUIPS},(_,i) => i).sort(() => Math.random()-.5);
        speak('quip'+bag.pop(),4.5);
    }

    /** Arrow and metres to the nearest dead console or the lift, the same pointer as in the cheese heist. */
    function way() {
        const goal = game.finished ? game.exit : game.consoles.filter(o => !o.on).sort((a,b) => dist(a,cat)-dist(b,cat))[0];
        const angle = Math.atan2(cat.x-goal.x,cat.z-goal.z)-look.yaw;
        return ['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(angle*4/Math.PI)%8+8)%8]+' '+Math.round(dist(cat,goal))+' m';
    }

    function play(dt) {
        let moving = false;
        if (game.held <= 0 && !game.hidden) {
            player.runLocked = game.tired;
            player.slowMul = 1;
            player.update(dt,[],look.yaw,[],[],[],[]);
            cat.y = 0;
            player.container.rotation.set(0,player.headingYaw,0);
            moving = player.isMoving;
        }
        const result = game.update(dt,cat,{sneaking:player.isSneaking,running:player.isRunning,moving});
        bestiary.see('pawl');
        if (game.xeno.state !== 'vent' && game.xeno.near < 7) bestiary.see('xenorat');
        if (!game.hidden) cat.y = 0;
        if (pressed > 0) pressed -= dt;
        react(); ears(dt); pulse(dt); talk(dt);
        const scared = game.held > 0 || ['chase','lunge'].includes(game.xeno.state);
        const cue = scared ? 'danger' : hud.talking > .6 && said;
        gameSfx.alienVoice(cue,scared || ['vent','heard','seen','sniff','gasp'].includes(cue));
        hud.face(scared ? 'scared' : game.cloaked ? 'hush' : '');
        player.container.visible = !game.hidden && game.held <= 0;
        player.applyInvulnLook(game.cloaked,.5+.5*Math.sin(room.time*17));
        room.ride(dt,moving,hud.talking > .6);
        hud.update(dt,game,way());
        if (!result) return;
        over = true; hush();
        onEnd(result,game);
    }

    /** Low behind the cat, pulled in wherever a wall would get in the way. */
    function follow(dt) {
        const x = game.xeno;
        let view = 62;
        if (game.held > 0) {
            // Face to face. Nobody enjoys this part.
            const shake = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : .02;
            room.face(face);
            eye.set(face.x+Math.sin(x.yaw)*1.12+shake*Math.sin(room.time*61),face.y-.20+shake*Math.sin(room.time*47),face.z+Math.cos(x.yaw)*1.12);
            camera.position.copy(eye); camera.lookAt(face.x,face.y+.02,face.z);
        } else if (game.hidden) {
            const {spot} = game.hidden, dir = Math.atan2(spot.front.x-spot.x,spot.front.z-spot.z);
            // Peeking out. The view only turns as far as the slits allow.
            const turn = clamp(Math.atan2(Math.sin(look.yaw+Math.PI-dir),Math.cos(look.yaw+Math.PI-dir)),-.75,.75);
            look.yaw = dir+turn-Math.PI;
            const height = spot.kind === 'box' ? .42 : .72, out = spot.kind === 'box' ? .4 : .34;
            camera.position.set(spot.x+Math.sin(dir)*out,height,spot.z+Math.cos(dir)*out);
            camera.lookAt(camera.position.x+Math.sin(dir+turn),height-(look.pitch-.42)*.8,camera.position.z+Math.cos(dir+turn));
            view = 70;
        } else {
            const lift = lerp(.1,.78,(look.pitch-.22)/.93), bx = Math.sin(look.yaw), bz = Math.cos(look.yaw);
            // A thin camera needs elbow room, so test both of its shoulders.
            let clear = DISTANCE;
            for (const s of [.1,.34,.58]) clear = Math.min(clear,game.reach(cat,{x:cat.x+bx*DISTANCE+bz*s,z:cat.z+bz*DISTANCE-bx*s})-.25);
            clear = Math.max(.55,clear);
            zoom = clear < zoom ? clear : lerp(zoom,clear,Math.min(1,dt*4));
            // Over the left shoulder, so she never hides what is straight ahead.
            const flat = zoom*Math.cos(lift), side = .34*zoom/DISTANCE;
            camera.position.set(cat.x+bx*flat+bz*side,Math.min(2.3,.72+zoom*Math.sin(lift)+(DISTANCE-zoom)*.3),cat.z+bz*flat-bx*side);
            aim.set(cat.x-bx*1.6+bz*side,.62-(lift-.3)*.5,cat.z-bz*1.6-bx*side);
            camera.lookAt(aim);
            // With her back to a wall the cat would fill the screen.
            player.container.visible = zoom > .8;
            view = x.state === 'chase' ? 70 : 62;
        }
        camera.near = .06;
        camera.fov = lerp(camera.fov,view,Math.min(1,dt*4));
        camera.updateProjectionMatrix();
    }
    /** The heart beats in the cat's own chest, wherever that is on screen. Hidden, it is yours. */
    function placeHeart() {
        if (game.hidden) { hud.chest(.5,innerHeight < 520 ? .6 : .68,1); return; }
        chest.set(cat.x,.27,cat.z);
        const far = camera.position.distanceTo(chest);
        chest.project(camera);
        hud.chest((chest.x+1)/2,(1-chest.y)/2,clamp(2.6/far,.8,1.4));
    }
    const hush = () => { gameSfx.alienVoice(false); gameSfx.machine(null); };
    function frame(dt,renderer) {
        if (!active) return;
        if (failed) { active = true; over = true; onEnd('failed',game); return; }
        if (!ready) { hud.wait(true); return; }
        hud.wait(false);
        if (!hud.painted) hud.portrait(pawlPortrait(room.rider));
        if (waitingFilm) { waitingFilm = false; film.start(look.yaw,beginPlay); }
        if (film.active && film.frame(dt)) {
            hud.update(dt,game);
            camera.fov = 46; camera.near = .04; camera.updateProjectionMatrix();
            room.tick(dt,film.lamp,look.yaw);
            renderer.render(room.scene,camera);
            return;
        }
        if (dt && !over) play(dt); else hush();
        if (!active) return;
        follow(dt);
        placeHeart();
        room.tick(dt,cat,look.yaw);
        renderer.render(room.scene,camera);
    }
    return {start,stop,frame,use,cloak,toss,applyPad,game,room,ready:loaded.catch(() => {}),
        get active() { return active; },
        get near() { return playable() || film.active; },
        get film() { return film; }, get checking() { return playable() && !!game.skill; },
        get said() { return said; },
        get canToss() { return playable() && game.cans > 0 && !game.flying; },
        get loud() { return active && !over && (game.xeno.state === 'chase' || !!game.lift && !game.lift.open); }};
}
