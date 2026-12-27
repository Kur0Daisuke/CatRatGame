import * as T from 'three';
import {bestiary,fighterPage} from './bestiary.js';
import {Fight,ARENA,TITLES,REQUIRED_ROUNDS} from './fightRules.js';
import {createFightRoom,PODIUM,TUNNEL_FLOOR} from './fightRoom.js';
import {catStride} from './catStride.js';
import {noteFightEvent} from '../systems/achievements.js';
import {gameSfx} from '../systems/gameSfx.js';
import {matchesBind} from '../core/keybinds.js';
import {aimAssistAmount} from '../core/aimAssist.js';
import {createFightHud} from '../ui/fightHud.js';
import {DUEL_SETS,FILM_SETS,fightChatter,shuffled} from './fightChatter.js';
import '../styles/minigames.css';

// Film cuts, in seconds: the walk ends, the leap lands, then one shot per line.
const WALK = 5, REVEAL = 7.6, LINES = [REVEAL,10.8,13.2], FILM_LENGTH = 16;
// The Champion's entrance: tunnel, charge, near miss, then a greeting, an answer and a taunt.
const DUEL = {leap:1.7,land:2.4,past:3.6,lines:[4.1,6.6,8.9],end:11.1};
const CROWN = {land:1.4,beside:2.5,lines:[2.5,5.2,8.2],end:10.4};
const MOUTH = ARENA+2.4, WALK_LENGTH = 9.4;
const {smoothstep,lerp,clamp} = T.MathUtils;

/** Runs the tournament: opening film, rounds, offer and result. */
export function createFightClub({player,camera,look,onOffer,onWin,onEnd}) {
    const game = new Fight();
    const room = createFightRoom(game);
    const cat = player.container.position;
    const eye = new T.Vector3(), aim = new T.Vector3(), old = new T.Vector3();
    const focus = new T.Vector3(), stand = new T.Vector3();
    let active = false, mode = '', time = 0, lift = 0, paused = false, line = -1, stride = null;
    const hud = createFightHud({skip:skipFilm});
    const nextSet = shuffled(FILM_SETS), nextDuel = shuffled(DUEL_SETS);
    let filmSet = 0;
    const chatter = fightChatter((who,key,at) => {
        hud.say(who,key,who === 'crowd' ? room.yell(at,look.yaw) : room.above(who));
        gameSfx.playRatSqueak();
    });

    function home() {
        cat.set(0,0,2.4);
        player.headingYaw = game.yaw = Math.PI;
        player.container.rotation.set(0,Math.PI,0);
        player.container.visible = true;
        if (player.catModel) player.catModel.rotation.x = 0;
        focus.set(0,.3,.8);
        lift = 0;
    }
    /** `duel`: only the Champion, for a single bout. */
    function start(duel = false) {
        active = true;
        game.reset(); room.reset(); game.duel = duel;
        room.scene.add(player.container);
        look.yaw = 0; look.pitch = .7;
        home();
        if (duel) { document.body.classList.add('in-fight'); game.kos = REQUIRED_ROUNDS; game.skipped = true; stride = null; filmSet = nextDuel(); roll('duel'); return; }
        mode = 'film'; time = 0; line = -1; filmSet = nextSet();
        stride = catStride(player.catModel);
        cat.set(0,TUNNEL_FLOOR,MOUTH+WALK_LENGTH);
        document.body.classList.add('in-fight','heist-film');
        hud.film(true);
    }
    function stop() {
        if (!active) return;
        active = false; mode = '';
        player.runLocked = false;
        endWalk();
        document.body.classList.remove('in-fight','heist-film');
        player.container.visible = true;
        if (player.catModel) { player.catModel.rotation.x = 0; player.catModel.position.y = 0; }
        hud.hide();
    }
    function endWalk() {
        stride?.rest(); stride = null;
        if (player.catModel) { player.catModel.rotation.z = 0; player.catModel.position.y = 0; }
    }
    function finishFilm() {
        if (mode !== 'film') return;
        endWalk(); room.speaker(-1);
        document.body.classList.remove('heist-film');
        hud.film(false);
        home();
        const jump = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('fight')) : 0;
        if (jump > 1 && jump <= TITLES.length) { game.kos = jump-1; game.skipped = true; }
        if (game.kos === REQUIRED_ROUNDS) { filmSet = nextDuel(); roll('duel'); }
        else beginRound(game.kos);
    }
    const filming = () => mode === 'film' || mode === 'duel' || mode === 'crown';
    function skipFilm() {
        if (mode === 'film') finishFilm();
        else if (mode === 'duel') finishDuel();
        else if (mode === 'crown') finishCrown();
    }
    function roll(next) {
        mode = next; time = 0; line = -1;
        player.container.visible = true;
        document.body.classList.add('heist-film');
        hud.film(true,'fight.skip');
    }
    function cut() {
        room.champion(null); room.host(null); room.speaker(-1);
        document.body.classList.remove('heist-film');
        hud.film(false);
    }
    function finishDuel() {
        cut();
        home();
        beginRound(REQUIRED_ROUNDS);
        // He has already made his entrance, so ring the bell sooner.
        game.foes[0].t = 1; game.phaseTime = 1;
    }
    function finishCrown() {
        cut();
        mode = 'over';
        onEnd('champion',game);
    }
    function beginRound(index) {
        mode = 'round'; time = 0;
        game.startRound(index);
        hud.round(game);
        chatter.round(index === REQUIRED_ROUNDS);
        gameSfx.playRatSqueak();
        room.excite(.8);
    }
    /** Answer to the double-or-nothing offer. */
    function answer(fightOn) {
        if (mode !== 'offer') return;
        if (!fightOn) { mode = 'over'; onEnd('won',game); return; }
        game.foes = []; game.hazard = null;
        home();
        filmSet = nextDuel();
        roll('duel');
    }

    // --- input ----------------------------------------------------------
    const playable = () => active && mode === 'round' && !paused && !player.controlsBlocked;
    function heading() {
        const x = player.padStick ? player.padMoveX : player.walkDirectionX;
        const z = player.padStick ? player.padMoveZ : player.walkDirectionZ;
        const s = Math.sin(look.yaw), c = Math.cos(look.yaw);
        return [c*x+s*z,c*z-s*x];
    }
    function dodge() {
        if (filming()) { skipFilm(); return; }
        if (playable()) game.dodge(cat,...heading());
    }
    function swipe() {
        if (filming()) { skipFilm(); return; }
        if (playable()) game.swipe(cat);
    }
    function pounce() { if (playable()) game.pounce(cat); }
    function applyPad(pad) {
        if (pad.just.a) dodge();
        else if (pad.just.y) swipe();
        else if (pad.just.x) pounce();
        else if (pad.just.b && filming()) skipFilm();
    }
    window.addEventListener('keydown',event => {
        if (!active || event.repeat || player.controlsBlocked) return;
        if (matchesBind('skill',event)) { event.preventDefault(); dodge(); }
        else if (matchesBind('pounce',event)) pounce();
    });
    window.addEventListener('mousedown',event => {
        if (event.button !== 0 || !playable() || document.body.classList.contains('touch-ui')) return;
        if (event.target.closest?.('button,a,input,dialog,.settings')) return;
        swipe();
    });

    // --- film -------------------------------------------------------------
    function speak(index) {
        if (line === index) return;
        line = index;
        room.speaker(index);
        hud.subtitle(index < 0 ? '' : `fight.film.${filmSet}.${index}`);
        if (index === 0) gameSfx.playRatSqueak();
        else if (index === 1) gameSfx.playLaugh();
        else if (index === 2) gameSfx.playMeow();
    }
    function film(dt) {
        const before = time;
        time += dt;
        if (time >= FILM_LENGTH) { finishFilm(); return; }
        if (time < WALK) {
            // The cat pads down the burrow toward the light and slows at the mouth.
            const u = time/WALK, eased = 1-(1-u)**1.35, left = WALK_LENGTH*(1-eased);
            const pace = Math.min(1,(WALK-time)*1.6), beat = (WALK_LENGTH-left)*7.6;
            cat.set(.07*Math.sin(beat*.13),TUNNEL_FLOOR+.012*Math.abs(Math.sin(beat)),MOUTH+left+.1);
            player.container.rotation.set(0,Math.PI+.05*Math.sin(beat*.13),.022*Math.sin(beat)*pace);
            stride?.step(beat,pace);
            if (time < 2.3) {
                // In front, backing away.
                eye.set(.34-.1*u,TUNNEL_FLOOR+.42,cat.z-1.75+.3*u);
                aim.set(cat.x,TUNNEL_FLOOR+.26,cat.z);
            } else {
                // Over the shoulder as the arena opens up ahead.
                const v = smoothstep(time,2.3,WALK);
                eye.set(-.22+.22*v,TUNNEL_FLOOR+.62+.14*v,cat.z+1.5-.15*v);
                aim.set(0,TUNNEL_FLOOR+.24-.1*v,cat.z-2.5);
            }
        } else if (time < REVEAL) {
            // It hops down into the ring while the camera sweeps over the crowd.
            if (before < WALK) { stride?.rest(); room.excite(1); gameSfx.playLaugh(); gameSfx.playJump(); }
            const u = smoothstep(time,WALK,REVEAL), hop = clamp((time-WALK-.15)/.95,0,1);
            cat.set(0,lerp(TUNNEL_FLOOR,0,hop)+1.5*4*hop*(1-hop)*.55,lerp(MOUTH+.1,2.4,hop));
            player.container.rotation.set(hop > 0 && hop < 1 ? lerp(-.45,.4,hop) : 0,Math.PI,0,'YXZ');
            if (hop === 1 && before-WALK-.15 < .95) { room.react({type:'crates',x:0,z:2.4}); gameSfx.playMouseHit(); }
            // Clear the last beam before swinging around the ring.
            const swing = smoothstep(time,WALK+.75,REVEAL), a = -.8*swing, r = lerp(MOUTH+1.45,5.7,smoothstep(time,WALK,WALK+1.7));
            eye.set(r*Math.sin(a),TUNNEL_FLOOR+.76+2.3*Math.sin(swing*Math.PI*.6),r*Math.cos(a));
            aim.set(0,lerp(TUNNEL_FLOOR+.14,.5,u),lerp(MOUTH-2.4,.5,u));
        } else if (time < LINES[1]) {
            if (before < REVEAL) home();
            speak(0);
            const u = (time-LINES[0])/(LINES[1]-LINES[0]);
            eye.set(-.75+.2*u,1.95,PODIUM.z+1.95-.35*u);
            aim.set(0,1.62,PODIUM.z);
        } else if (time < LINES[2]) {
            speak(1);
            const {a,y} = room.heckler, u = (time-LINES[1])/(LINES[2]-LINES[1]), r = ARENA-.55+.25*u;
            eye.set(Math.sin(a+.09)*r,y+.62,Math.cos(a+.09)*r);
            aim.set(room.heckler.x,y+.33,room.heckler.z);
        } else {
            speak(2);
            const u = (time-LINES[2])/(FILM_LENGTH-LINES[2]);
            eye.set(.85-.55*u,.62-.12*u,cat.z-1.75+.25*u);
            aim.set(0,.26,cat.z);
        }
        room.draw(dt,cat);
        camera.position.copy(eye); camera.lookAt(aim);
    }

    /** Subtitle for the Champion's entrance and the final announcement. */
    function caption(key) {
        if (line === key) return false;
        line = key;
        hud.subtitle(key);
        return true;
    }
    function duel(dt) {
        const before = time;
        // The near miss plays in slow motion.
        time += dt*(time > 2.95 && time < 3.3 ? .3 : 1);
        if (time >= DUEL.end) { finishDuel(); return; }
        const passed = at => before < at && time >= at;
        const run = clamp(time/DUEL.leap,0,1), hop = clamp((time-DUEL.leap)/(DUEL.land-DUEL.leap),0,1), charge = clamp((time-DUEL.land)/(DUEL.past-DUEL.land),0,1);
        const mark = {x:0,y:TUNNEL_FLOOR,z:lerp(MOUTH+6,MOUTH+.2,run),yaw:Math.PI,mood:'charge'};
        if (hop > 0) { mark.y = TUNNEL_FLOOR*(1-hop)+2*hop*(1-hop); mark.z = lerp(MOUTH+.2,4.3,hop); mark.mood = hop < 1 ? 'lunge' : 'charge'; }
        if (charge > 0) mark.z = lerp(4.3,-3.5,charge);
        if (charge === 1) {
            mark.yaw = Math.PI*(1-smoothstep(time,DUEL.past+.1,DUEL.lines[0]));
            mark.mood = time > DUEL.lines[1] && time < DUEL.lines[2] ? 'idle' : time > DUEL.end-.7 ? 'tense' : 'speech';
        }
        // The cat waits until the last moment, then rolls aside.
        const slip = clamp((time-2.95)/.4,0,1), side = 1.25*(1-(1-slip)**2);
        cat.set(side,.42*Math.sin(Math.PI*slip),0);
        const face = smoothstep(time,3.4,4)*(Math.atan2(-side,-3.5)+Math.PI*2);
        player.headingYaw = game.yaw = face;
        player.container.rotation.set(slip > 0 && slip < 1 ? .3*Math.cos(Math.PI*slip) : 0,face,0,'YXZ');
        if (time < DUEL.lines[0] && caption('fight.duelCall')) { room.excite(1); gameSfx.playLaugh(); }
        if (passed(DUEL.land)) { room.react({type:'barricade',x:0,z:4.3}); gameSfx.heistSound('groundHit'); }
        if (passed(2.95)) { room.react({type:'perfect',x:0,z:0}); gameSfx.playJump(); }
        if (passed(DUEL.past)) { room.react({type:'crates',x:0,z:-3.5}); gameSfx.heistSound('obstacleHit'); }
        if (time < 1.25) {
            // Low in the tunnel as he thunders toward the light.
            eye.set(.4,TUNNEL_FLOOR+.34,MOUTH+1.1); aim.set(0,TUNNEL_FLOOR+.28,mark.z);
        } else if (time < DUEL.lines[0]) {
            eye.set(-4.1,1.25,1.7-1.6*charge); aim.set(.2,.35,lerp(1.4,-1.5,charge));
        } else if (time < DUEL.lines[1]) {
            const u = time-DUEL.lines[0];
            if (caption(`fight.duel.${filmSet}.0`)) gameSfx.playRatSqueak();
            eye.set(.85-.1*u,.6,-1.95-.05*u); aim.set(0,.36,-3.5);
        } else if (time < DUEL.lines[2]) {
            const u = time-DUEL.lines[1];
            if (caption(`fight.duel.${filmSet}.1`)) gameSfx.playMeow();
            eye.set(.45+.1*u,.5,-1.55); aim.set(cat.x,.27,cat.z);
        } else {
            const u = time-DUEL.lines[2];
            if (caption(`fight.duel.${filmSet}.2`)) { gameSfx.playLaugh(); room.excite(1); }
            eye.set(-.5+.08*u,.24,-2.05-.12*u); aim.set(0,.42,-3.5);
        }
        room.champion(mark,dt);
        room.draw(dt,cat);
        camera.position.copy(eye); camera.lookAt(aim);
    }
    /** The announcer climbs down to the ring and declares the winner. */
    function crown(dt) {
        const before = time;
        time += dt;
        if (time >= CROWN.end) { finishCrown(); return; }
        const passed = at => before < at && time >= at;
        const hop = clamp((time-.5)/(CROWN.land-.5),0,1), walk = smoothstep(time,CROWN.land,CROWN.beside);
        const mark = hop < 1 ? {x:-.5*hop,y:lerp(PODIUM.y,0,hop)+3.4*hop*(1-hop),z:lerp(PODIUM.z,-3.2,hop),yaw:0,mood:hop > 0 ? 'lunge' : 'crouch'}
            : {x:lerp(-.5,-.72,walk),y:0,z:lerp(-3.2,.05,walk),yaw:time > CROWN.lines[1] ? .55 : 0,mood:walk < 1 ? 'walk' : time < CROWN.lines[2] ? 'speech' : 'idle'};
        const cheerHop = time > CROWN.lines[1]+.6 && time < CROWN.lines[2] ? .16*Math.abs(Math.sin((time-CROWN.lines[1])*5)) : 0;
        cat.set(0,cheerHop,0);
        player.container.rotation.set(0,0,0);
        if (passed(CROWN.land)) { room.react({type:'crates',x:-.5,z:-3.2}); gameSfx.playMouseHit(); }
        if (passed(CROWN.lines[1]+.6) || passed(CROWN.lines[1]+1.5)) { room.confetti(cat); gameSfx.playLaugh(); }
        if (time < CROWN.lines[0]) {
            const u = time/CROWN.lines[0];
            eye.set(1.5-.9*u,1.25-.35*u,3.5-.7*u); aim.set(-.3,.75-.4*u,-2.5+2*u);
        } else if (time < CROWN.lines[2]) {
            const second = time >= CROWN.lines[1], u = time-CROWN.lines[second ? 1 : 0];
            if (caption('fight.crown.'+(second ? 1 : 0))) {
                gameSfx.playRatSqueak(); room.excite(1);
                if (second) gameSfx.fightBell(3);
            }
            if (second) eye.set(-.9+.35*u,.4,2.05); else eye.set(-.15-.1*u,.6,1.75);
            aim.set(second ? -.25 : -.45,.34,0);
        } else {
            if (caption('fight.crown.2')) gameSfx.playMeow();
            const u = time-CROWN.lines[2];
            eye.set(.4-.08*u,.42,1.35-.05*u); aim.set(0,.26,0);
        }
        room.host(mark);
        room.draw(dt,cat);
        camera.position.copy(eye); camera.lookAt(aim);
    }

    // --- round --------------------------------------------------------------
    function sounds(event) {
        const {type} = event;
        if (type === 'swipe') gameSfx.heistSound('swipe');
        else if (type === 'hit') { if (event.strong) gameSfx.heistSound('groundHit'); gameSfx.playMouseHit(); }
        else if (type === 'hurt') gameSfx.playStun();
        else if (type === 'perfect') gameSfx.playSkillHit(3);
        else if (type === 'tired') gameSfx.playStun();
        else if (type === 'dodge' || type === 'leap') gameSfx.playJump();
        else if (type === 'shake') gameSfx.heistCountdown(3);
        else if (type === 'smoke') gameSfx.heistSound('teleport');
        else if (type === 'bluff') gameSfx.heistCountdown(1);
        else if (type === 'lunge' && event.move === 'slam') gameSfx.heistSound('groundHit');
        else if (type === 'lunge' && (event.move === 'throw' || event.move === 'spin')) gameSfx.heistSound('swipe');
        else if (type === 'crash' || type === 'crates' || type === 'barricade') gameSfx.heistSound('obstacleHit');
        else if (type === 'creak') gameSfx.woodCreak();
        else if (type === 'clang' || type === 'block') gameSfx.playShield();
        else if (type === 'splat' || type === 'snack') gameSfx.playBubblePop();
        else if (type === 'ko') { gameSfx.heistSound('finalHit'); gameSfx.playRatSqueak(); }
        else if (type === 'bell') gameSfx.fightBell(1);
        else if (type === 'cleared') gameSfx.fightBell(3);
        else if (type === 'lost' || type === 'rogue') gameSfx.playLaugh();
    }
    function moveCat(dt) {
        if (!dt) return;
        const busy = !!game.act;
        if (!busy && game.phase !== 'lost') {
            old.copy(cat);
            const yaw = player.headingYaw;
            player.runLocked = game.winded;
            player.update(dt,[],look.yaw,[],[],[],[]);
            if (player.isRunning && player.isMoving) game.sprint(dt);
            player.headingYaw += game.steer(cat,old);
            game.glide(dt,cat,old);
            if (player.isMoving) game.yaw = player.headingYaw;
            else {
                // Standing still, keep squared up to the closest opponent.
                const foe = game.nearest(cat,99);
                if (foe) {
                    const turn = Math.atan2(foe.x-cat.x,foe.z-cat.z)-yaw;
                    game.yaw = yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-9*dt));
                } else game.yaw = yaw;
            }
        }
        game.update(dt,cat);
        for (const foe of game.foes) bestiary.see(fighterPage(foe.kind));
        if (busy && game.act?.type === 'dodge') game.yaw = Math.atan2(game.act.dx,game.act.dz);
        player.headingYaw = game.yaw;
    }
    function poseCat() {
        const act = game.act, u = act ? Math.min(1,act.t/act.len) : 0;
        const hop = act ? Math.sin(Math.PI*u)*{dodge:.42,pounce:.75,knock:.3}[act.type] : 0;
        cat.y = hop;
        let tilt = 0;
        if (act?.type === 'dodge') tilt = .3*Math.cos(Math.PI*u);
        if (act?.type === 'pounce') tilt = -.45*Math.cos(Math.PI*u);
        if (act?.type === 'knock') tilt = -.5*Math.sin(Math.PI*u);
        if (!act && game.swipeCool > .2) tilt = .28*(game.swipeCool-.2)/.16;
        if (game.phase === 'lost') tilt = 0;
        player.container.rotation.set(tilt,game.yaw,game.phase === 'lost' ? Math.min(1,game.phaseTime*3)*1.45 : 0,'YXZ');
        // Blink while protected after a hit.
        player.container.visible = !(game.safe > .1 && game.hits && !act && game.phase === 'fight' && !game.counter && Math.floor(game.safe*13)%2);
    }
    /** Turn the camera toward the opponent unless the player is looking around. */
    function assistLook(dt) {
        const foe = game.assist && game.phase === 'fight' && game.nearest(cat,99);
        if (!foe || performance.now()-(look.touched ?? 0) < 700) return;
        const away = Math.hypot(foe.x-cat.x,foe.z-cat.z);
        const off = Math.atan2(cat.x-foe.x,cat.z-foe.z)-look.yaw, turn = Math.atan2(Math.sin(off),Math.cos(off));
        // Leave a loose band in the middle, and ease off up close, so the view does not swim.
        const extra = Math.abs(turn)-.3;
        if (extra <= 0) return;
        const speed = Math.min(1.9,extra*2.2)*smoothstep(away,.5,1.6)*game.assist;
        look.yaw += Math.sign(turn)*Math.min(extra,speed*dt);
    }
    function follow(dt) {
        // Frame the newcomer too while it shows off before the bell.
        const foe = game.nearest(cat,99) ?? (game.phase === 'enter' ? game.foes[0] : null);
        const share = foe ? .38-.2*lift : 0;
        const spread = foe ? Math.hypot(foe.x-cat.x,foe.z-cat.z) : 0;
        aim.set(cat.x+(foe ? (foe.x-cat.x)*share : 0),.3,cat.z+(foe ? (foe.z-cat.z)*share : 0));
        focus.lerp(aim,1-Math.exp(-6*dt));
        const portrait = Math.max(1,1.25/Math.max(.4,camera.aspect));
        const reach = (4.1+spread*.52)*portrait;
        // Look down more steeply near the camera-side barricade so the planks never hide the fight.
        const depth = Math.max(cat.x*Math.sin(look.yaw)+cat.z*Math.cos(look.yaw),foe ? foe.x*Math.sin(look.yaw)+foe.z*Math.cos(look.yaw) : 0);
        lift += (smoothstep(depth,2.4,4.6)-lift)*(1-Math.exp(-5*dt));
        const pitch = lerp(clamp(look.pitch,.55,1.2),1.22,lift);
        eye.set(focus.x+Math.sin(look.yaw)*reach*Math.cos(pitch),focus.y+reach*Math.sin(pitch),focus.z+Math.cos(look.yaw)*reach*Math.cos(pitch));
        const show = game.phase === 'enter' && game.round < REQUIRED_ROUNDS ? 1-smoothstep(game.phaseTime,1.5,2.6) : 0;
        if (show > 0) {
            // Watch the next contender leap out of the back row, then settle behind the cat.
            eye.lerp(stand.set(.8,1.75,.9),show); aim.copy(focus).lerp(stand.set(0,.42,-5),show);
            camera.position.copy(eye); camera.lookAt(aim);
            return;
        }
        camera.position.copy(eye); camera.lookAt(focus);
    }
    function round(dt) {
        if (!room.loaded) { room.draw(dt,cat); follow(dt); return; } // Hold the bell until the fighters arrive.
        time += dt;
        const step = Math.min(game.scale(dt),.05);
        game.assist = aimAssistAmount();
        assistLook(dt);
        moveCat(step);
        for (const event of game.drain()) { room.react(event); sounds(event); hud.event(event,game); chatter.event(event,game); game.earned.push(...noteFightEvent(event,game)); }
        chatter.update(step,game);
        poseCat();
        room.draw(game.freeze > 0 ? 0 : dt*(game.slow > 0 ? .3 : 1),cat);
        follow(dt);
        hud.update(dt,game,!!game.pounceTarget(cat),camera);
        if (game.phase === 'cleared' && game.phaseTime > 2.3) {
            player.onFightRound?.();
            if (game.beatChampion) {
                // Leave the old champion flat on his back behind the winner.
                const [loser] = game.foes;
                game.foes = [loser]; game.hazard = null;
                Object.assign(loser,{x:1.5,z:-1.3,yaw:.6,t:1});
                game.yaw = 0;
                roll('crown');
                onWin?.();
            }
            else if (game.kos >= REQUIRED_ROUNDS) { mode = 'offer'; onOffer(game); }
            else beginRound(game.kos);
        } else if (game.phase === 'lost' && game.phaseTime > 1.8) { mode = 'over'; onEnd('lost',game); }
    }

    function frame(dt, renderer) {
        paused = !dt;
        if (mode === 'film' && dt) film(dt);
        else if (mode === 'duel' && dt) duel(dt);
        else if (mode === 'crown' && dt) crown(dt);
        else if (mode === 'round' && dt) round(dt);
        else if (mode === 'offer' || mode === 'over') {
            // Keep the crowd moving behind the card.
            room.draw(1/60,cat);
            follow(1/60);
        }
        if (active) room.render(renderer,camera);
    }
    return {start,stop,frame,dodge,swipe,pounce,applyPad,answer,game,room,
        get active() { return active; },
        get loud() { return mode === 'round' || mode === 'duel'; },
        get canPounce() { return playable() && !!game.pounceTarget(cat); }};
}
