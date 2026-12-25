import * as T from 'three';
import {gameSfx} from '../systems/gameSfx.js';
import {matchesBind} from '../core/keybinds.js';
import {createXenoHud} from '../ui/xenoHud.js';
import {Hunt} from './xenoRules.js';
import {castReady} from './xenoCast.js';
import {createXenoFilm} from './xenoFilm.js';
import {createXenoRoom} from './xenoRoom.js';

const {lerp,clamp} = T.MathUtils;
const DISTANCE = 2.7, QUIPS = 8;

/** Runs one hunt: the cat, the low camera, Pawl's comments and the sounds. */
export function createXenoRun({player,camera,look,onEnd}) {
    const game = new Hunt();
    game.reset();
    const room = createXenoRoom(game), hud = createXenoHud(), cat = player.container.position;
    const eye = new T.Vector3(), aim = new T.Vector3(), face = new T.Vector3();
    const film = createXenoFilm({game,room,player,camera,hud}), near = camera.near;
    // The models are large. Fetch them as soon as somebody opens the hunt.
    let ready = false, failed = false, waitingFilm = false, pressed = 0;
    castReady().then(() => { ready = true; },error => { console.error('The hunt could not load its models:',error); failed = true; });
    let active = false, over = false, zoom = DISTANCE, quip = 0, intro = 0, chatter = 0, thud = 0, heart = 0, said = '', bag = [], fov = 0;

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
        fov = camera.fov; zoom = DISTANCE; intro = 0; said = ''; quip = 34; bag = []; waitingFilm = withFilm;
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
        film.clear();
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

    const speak = (id,seconds) => { said = id; hud.speak(id,{n:game.chances},seconds); };
    /** Sounds and comments for what just happened. Clears the list, so nothing plays twice. */
    function react() {
        const x = game.xeno;
        for (const name of game.events) {
            if (name === 'beep') gameSfx.xeno('beep',null,1-Math.min(1,(game.beepDistance ?? 13)/13));
            else if (['tick','hiss','scream','rattle','open','ventIn','ventOut','lost'].includes(name)) gameSfx.xeno(name,name === 'tick' ? null : x);
            else if (['hum','klaxon','gasp','cloak','exhale','empty'].includes(name)) gameSfx.xeno(name,name === 'hum' ? cat : name === 'klaxon' ? game.exit : null);
            else if (name === 'clatter') gameSfx.xeno(name,game.noise ?? cat);
            else if (name === 'caught') { gameSfx.xeno('scream',null); gameSfx.playMeow(); }
            else if (name === 'console' || name === 'liftOpen') gameSfx.tutorialSound('success');
            else if (name === 'hide' || name === 'unhide') gameSfx.heistSound('vent');
            else if (name === 'can' || name === 'toss') gameSfx.heistSound('swipe');
            else if (name === 'trackerOn' || name === 'trackerOff') gameSfx.heistCountdown(6);
            else if (name === 'lift') gameSfx.heistSound('door');
            else if (name === 'respawn') { zoom = DISTANCE; gameSfx.playTeleport(); room.fx.spawnYardSmoke(cat); }
            else if (name === 'skillWarn' || name === 'skillMiss') gameSfx.xeno(name);
            else if (name === 'skillHit') { gameSfx.playSkillHit(game.skills%4+1); hud.good(); }
            if (name === 'skillMiss') { hud.bad(); room.sparks(game.work ?? cat); }
            if (name === 'notFooled') speak('notFooled');
            if (name === 'ventOut' && !hud.talking) speak('vent');
        }
        game.events = [];
        if (game.notice) { speak(game.notice,game.noticeTime+.6); game.notice = ''; quip = 26; }
    }

    function ears(dt) {
        const x = game.xeno;
        gameSfx.xenoEars(player,look.yaw);
        if (x.state === 'vent') return;
        if (x.moving && (thud -= dt*(.6+x.speed*.5)) <= 0) { thud = 1; gameSfx.xeno('thud',x,x.state === 'chase' ? 1 : .5); }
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
        // One reminder, because the film may have been skipped.
        const lines = ['intro'];
        if (intro < lines.length) { if (!hud.talking) speak(lines[intro++],4.2); return; }
        if (hud.talking || game.xeno.state === 'chase' || game.held > 0 || game.xeno.near < 8) return;
        if ((quip -= dt) > 0) return;
        quip = 38+Math.random()*20;
        if (!bag.length) bag = Array.from({length:QUIPS},(_,i) => i).sort(() => Math.random()-.5);
        speak('quip'+bag.pop(),4.5);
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
        if (!game.hidden) cat.y = 0;
        if (pressed > 0) pressed -= dt;
        react(); ears(dt); pulse(dt); talk(dt);
        if (hud.talking && (chatter -= dt) <= 0) { chatter = .1+Math.random()*.1; if (hud.talking > .6) gameSfx.xeno('babble'); }
        player.container.visible = !game.hidden && game.held <= 0;
        player.applyInvulnLook(game.cloaked,.5+.5*Math.sin(room.time*17));
        room.ride(dt,moving,hud.talking > .6);
        hud.update(dt,game,cat,look.yaw);
        if (!result) return;
        over = true;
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
    function frame(dt,renderer) {
        if (!active) return;
        if (failed) { active = true; over = true; onEnd('failed',game); return; }
        if (!ready) { hud.wait(true); return; }
        hud.wait(false);
        if (waitingFilm) { waitingFilm = false; film.start(look.yaw,beginPlay); }
        if (film.active && film.frame(dt)) {
            hud.update(dt,game,cat,look.yaw);
            camera.fov = 46; camera.near = .04; camera.updateProjectionMatrix();
            room.tick(dt,film.lamp,look.yaw);
            renderer.render(room.scene,camera);
            return;
        }
        if (dt && !over) play(dt);
        if (!active) return;
        follow(dt);
        room.tick(dt,cat,look.yaw);
        renderer.render(room.scene,camera);
    }
    return {start,stop,frame,use,cloak,toss,applyPad,game,room,
        get active() { return active; },
        get near() { return playable() || film.active; },
        get film() { return film; }, get checking() { return playable() && !!game.skill; },
        get said() { return said; },
        get canToss() { return playable() && game.cans > 0 && !game.hidden; },
        get loud() { return active && !over && (game.xeno.state === 'chase' || !!game.lift && !game.lift.open); }};
}
