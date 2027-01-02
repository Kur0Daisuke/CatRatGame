import * as T from 'three';
import {gameSfx} from '../systems/gameSfx.js';
import {t} from '../i18n/index.js';

const {lerp,smoothstep,clamp} = T.MathUtils;
/** Shots in order: name, seconds, and whether Pawl has a line. */
const SHOTS = [['sneak',4.8,1],['vent',3,1],['fall',2.5,0],['ouch',4.8,1],['scream',4.8,1],['consoles',5.6,1],['hide',5.8,1],['lift',4.4,1],['deal',5,1]];

/** Opening film: Pawl is one door away from freedom when a cat drops on his head. */
export function createXenoFilm({game,room,player,camera,hud}) {
    const {rider,film,fx} = room, cat = player.container, eye = new T.Vector3(), aim = new T.Vector3(), key = new T.Vector3(), ahead = {x:0,z:1};
    const subtitle = document.querySelector('.heist-subtitle'), skip = document.createElement('button');
    skip.className = 'heist-skip'; skip.hidden = true;
    document.body.append(skip);
    let shot = -1, time = 0, total = 0, done = null, hits = 0, gap = 0, side = 1, far = null, check = null;
    skip.onclick = () => finish();

    /** `yaw` looks down the longest corridor out of the start room. */
    function start(yaw,onDone) {
        shot = -1; time = total = 0; hits = 0; done = onDone; far = null;
        ahead.x = -Math.sin(yaw); ahead.z = -Math.cos(yaw);
        side = 1;
        room.scene.add(rider.group);
        film.hatch(0); film.tidy = true;
        subtitle.textContent = '';
        document.body.classList.add('heist-film');
        skip.textContent = t('heist.skip'); skip.hidden = false;
        rider.fade(1); rider.held = 0; rider.wide = 0; rider.step = 0;
        next();
    }
    function clear() {
        if (shot < 0) return false;
        shot = -1;
        gameSfx.alienVoice(false);
        skip.hidden = true; subtitle.textContent = '';
        document.body.classList.remove('heist-film');
        film.key(null,0); film.door = null; film.dark = film.tidy = false; film.hatch(1);
        hud.demo(null);
        Object.assign(game.xeno,{x:0,z:0,state:'vent',time:11,speed:0,near:99,gap:99});
        cat.visible = true; cat.rotation.set(0,player.headingYaw,0);
        Object.assign(rider,{talk:0,step:0,wide:0,held:0});
        return true;
    }
    function finish() { if (clear()) done(); }
    function next() {
        shot++; time = 0; hits = 0;
        if (shot >= SHOTS.length) { finish(); return; }
        const [name,,line] = SHOTS[shot];
        subtitle.textContent = line ? t('xeno.film.'+name) : '';
        cut = CUTS[name];
    }
    let cut = null;
    /** Runs `act` once, when the shot reaches `at`. */
    const once = (n,at,act) => { if (hits === n && time >= at) { hits++; act(); } };
    const spot = (u,v,y = 0) => ({x:game.start.x+ahead.x*u-ahead.z*v*side,y,z:game.start.z+ahead.z*u+ahead.x*v*side});
    const look = (from,to) => { eye.set(from.x,from.y,from.z); aim.set(to.x,to.y,to.z); };
    const place = (obj,p,yaw,rx = 0,rz = 0) => { obj.position.set(p.x,p.y,p.z); obj.rotation.set(rx,yaw,rz,'YXZ'); };
    const facing = Math.atan2, along = () => facing(ahead.x,ahead.z);
    /** A camera spot in front of something that stands against a wall. */
    const front = (o,out,across,y) => { const f = o.face ?? facing(o.front.x-o.x,o.front.z-o.z), s = Math.sin(f), c = Math.cos(f); return {x:o.x+s*out+c*across,y,z:o.z+c*out-s*across}; };

    const CUTS = {
        sneak() {
            const u = Math.min(1,time/3.9), p = spot(-1.35+1.35*u,-.1);
            cat.visible = false; rider.pose = 'sneak'; rider.step = u < 1 ? .62 : 0; rider.talk = time > .4 && time < 4.3;
            place(rider.group,p,along()+(u < 1 ? .25*Math.sin(time*1.7) : 0));
            look(spot(.86+.12*u,.30,.40),{...p,y:.37});
            film.key(spot(.75,.75,.95),4.4,0xf4ecdc);
        },
        vent() {
            const p = spot(0,-.1), shake = time > .25 && time < 2.7 ? Math.max(0,Math.sin(time*5.2)) : 0;
            rider.pose = 'stand'; rider.step = 0; rider.talk = time > .7 && time < 2; rider.wide = .8;
            place(rider.group,p,along());
            if (rider.ready) rider.bones.head.rotation.x = -.75;
            film.hatch(0,shake);
            once(0,.2,() => { gameSfx.xeno('rattle',game.start); fx.spawnYardSmoke({x:p.x,y:1.9,z:p.z}); });
            once(1,1,() => gameSfx.playMeow());
            once(2,1.6,() => gameSfx.xeno('rattle',game.start));
            look(spot(-.62,.34,.16),spot(.1,-.08,1.35));
            film.key(spot(-.1,.5,1.3),3.2);
        },
        fall() {
            // The last stretch before the cat lands runs slow, long enough for Pawl to see it coming.
            const p = spot(0,-.1), HIT = 1.3, u = clamp((time-.12)/(HIT-.12),0,1), drop = u < .3 ? 2.0*u : .6+.4*((u-.3)/.7)**1.6, landed = u >= 1, since = time-HIT;
            film.hatch(Math.min(1,time/.12));
            cat.visible = true; player.catModel?.position.set(0,0,0);
            rider.pose = landed ? 'flat' : 'alarm'; rider.wide = 1; rider.talk = 0;
            if (landed) place(rider.group,{...p,y:.045},along(),-1.5); else place(rider.group,p,along());
            const bounce = landed ? .16*Math.abs(Math.sin(since*7))*Math.exp(-since*4) : 0;
            place(cat,spot(lerp(.02,.12,drop),-.1,landed ? .075+bounce : lerp(2.35,.62,drop)),along()-Math.PI*.38,(1-drop)*.9,(1-drop)*-1.3);
            once(0,.02,() => { gameSfx.xeno('open',game.start); gameSfx.playMeow(); });
            once(1,HIT,() => { fx.spawnYardSmoke({x:p.x,y:0,z:p.z}); gameSfx.heistSound('land'); gameSfx.xeno('thud',null,1); });
            once(2,HIT+.3,() => gameSfx.xeno('clatter',game.start));
            const jolt = landed ? .05*Math.exp(-since*7)*Math.sin(time*70) : 0, low = landed ? smoothstep(since,0,.5) : 0;
            look(spot(.55,1.9-.35*low,.36+.1*low+jolt),spot(.03,-.1,lerp(lerp(1.15,.68,drop),.24,low)+jolt));
            film.key(spot(.6,1.0,1.7),5.5,0xf4ecdc);
        },
        ouch() {
            const p = spot(0,-.1);
            rider.pose = 'flat'; rider.wide = time < .7 ? 1 : .1; rider.talk = time > .7 && time < 4.4;
            place(rider.group,{...p,y:.045},along(),-1.5);
            place(cat,spot(.22,-.1,.10+.006*Math.sin(time*5)),along()+Math.PI);
            // Down on the floor with him, the cat looking on from his chest.
            look(spot(-.92+.05*time,.42,.20),spot(-.10,-.12,.19));
            film.key(spot(-.75,.75,.95),4.4,0xf4ecdc);
            once(0,2.7,() => gameSfx.playMeow());
        },
        scream() {
            const turn = smoothstep(time,.35,.7);
            rider.pose = time < .5 ? 'sit' : 'alarm'; rider.wide = 1; rider.talk = time > 1.5 && time < 4.4;
            place(rider.group,spot(.08,.32),along()); place(cat,spot(0,-.28),along());
            once(0,.15,() => {
                gameSfx.xeno('roar');
                far = game.reach(game.start,spot(20,0)); far = Math.min(far-.5,8.5);
                Object.assign(game.xeno,{state:'search',yaw:along()+Math.PI*.5,speed:0});
            });
            if (far) {
                // It crosses the far end of the corridor and stops to listen.
                const reach = spot(far-.4*smoothstep(time,2.6,4.8),lerp(1.1,0,smoothstep(time,.6,2.4))), x = game.xeno;
                Object.assign(x,{x:reach.x,z:reach.z,speed:time > .6 && time < 2.4 ? .8 : time > 2.6 ? .3 : 0});
                x.yaw = along()+Math.PI*lerp(.5,1,smoothstep(time,2,2.8));
                film.key({...spot(far-1.3,.5),y:1.7},7,0xff4a30);
            }
            look(spot(-1.35+.18*turn,.05,.62),spot(3.2,0,.50));
        },
        consoles() {
            const o = game.consoles[0], u = time/5.6;
            Object.assign(game.xeno,{state:'vent',time:99});
            cat.visible = false; rider.talk = 0; film.dark = true; rider.group.position.y = -9;
            look(front(o,1.75-.3*u,-.75+.5*u,1.05),front(o,0,0,.86));
            film.key(front(o,1,.8,1.7),1.8);
            // The same bar the player will see.
            if (time > 2 && !check) check = {qteZoneStart:.56,qteRoundZoneWidth:.18,qteMarker:0,qteDirection:1,warn:0};
            if (check) { check.qteMarker = Math.min(.655,(time-2)*.42); hud.demo(check,time > 3.7); once(0,3.6,() => gameSfx.playSkillHit(1)); }
        },
        hide() {
            const o = game.hides.find(h => h.kind === 'locker') ?? game.hides[0], u = time/5.8;
            check = null; hud.demo(null,false,clamp(time/2.2,.15,.9));
            film.door = time > 1.5 && time < 3.6 ? o : null;
            once(0,1.5,() => gameSfx.heistSound('door'));
            look(front(o,2.0-.2*u,.55-.3*u,1.15),front(o,.1,-.05,.88));
            film.key(front(o,1.3,.5,1.9),3.4);
            if ((gap -= room.step) <= 0) { gap = 1.05-.65*clamp(time/4,0,1); gameSfx.xeno('heart',null,.35+.4*clamp(time/4,0,1)); hud.beat(clamp(time/4,.2,.9)); }
        },
        lift() {
            const u = time/4.4, a = along()-.22+u*.4, e = game.exit;
            hud.demo(null); film.door = null;
            look({x:e.x+Math.sin(a)*2.1,y:.75,z:e.z+Math.cos(a)*2.1},{x:e.x,y:1.05,z:e.z});
            film.key({x:e.x+Math.sin(a+.9)*1.2,y:2.1,z:e.z+Math.cos(a+.9)*1.2},4.5,0xffc890);
        },
        deal() {
            film.dark = false; cat.visible = true;
            const jump = smoothstep(time,3.5,4.15), a = along(), from = spot(.62,0), up = {...spot(-.05,0),y:.268};
            place(cat,spot(0,0),a);
            rider.pose = time < 2.4 ? 'explain' : time < 3.5 ? 'grin' : 'ride'; rider.wide = 0; rider.talk = time > .3 && time < 3.3;
            place(rider.group,{x:lerp(from.x,up.x,jump),y:lerp(0,up.y,jump)+.42*Math.sin(jump*Math.PI),z:lerp(from.z,up.z,jump)},a+Math.PI*(1-jump));
            once(0,3.5,() => gameSfx.xeno('toss'));
            once(1,4.2,() => gameSfx.playMeow());
            const pull = smoothstep(time,3.4,5);
            look(spot(lerp(.35,-2.2,pull),lerp(1.25,.25,pull),lerp(.42,1.05,pull)),spot(lerp(.32,.9,pull),0,lerp(.34,.5,pull)));
            film.key(spot(.25,1.25,1.05),4.8*(1-pull),0xf4ecdc);
        }
    };

    /** Returns false once the film is over and the game should take the picture. */
    function frame(dt) {
        if (shot < 0) return false;
        time += dt; total += dt; room.step = dt;
        if (time >= SHOTS[shot][1]) next();
        if (shot < 0) return false;
        cut();
        const [id,,hasLine] = SHOTS[shot];
        const talking = rider.talk || (['consoles','hide','lift'].includes(id) && time > .3);
        gameSfx.alienVoice(dt > 0 && hasLine && talking && id,id === 'scream');
        rider.tip.material.color.setHex(0xffa65c);
        rider.update(dt,room.time);
        // He looks up at the hatch, whatever his pose says.
        if (SHOTS[shot][0] === 'vent' && rider.ready) rider.bones.head.rotation.x = -.62;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const sway = reduced ? 0 : .008;
        camera.position.set(eye.x+sway*Math.sin(total*1.1),eye.y+sway*Math.sin(total*1.7),eye.z); camera.lookAt(aim);
        return true;
    }
    return {start,frame,finish,clear,get active() { return shot >= 0; },get shot() { return SHOTS[shot]?.[0]; },
        /** Where the lamp on Pawl's finger is. */
        get lamp() { return rider.group.position; }};
}
