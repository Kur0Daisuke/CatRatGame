import * as T from 'three';
import {gameSfx} from '../systems/gameSfx.js';
import {matchesBind} from '../core/keybinds.js';
import {usingGamepad} from '../core/gamepad.js';
import {t} from '../i18n/index.js';
import {createRacingHud} from '../ui/racingHud.js';
import {createRacingFilm} from './racingFilm.js';
import {createRacingRoom} from './racingRoom.js';
import {GrandPrix} from './racingGrandPrix.js';
import {CIRCUITS,KART,LAPS,autopilot,buildTrack,raceClock,raceRecord,wrapAngle} from './racingRules.js';

const {clamp,damp} = T.MathUtils;
/** Seconds the kart rolls on after the flag, before the result card. */
const ROLL_OUT = 2.6;

/** Runs the Underground Grand Prix: the controls, the chase camera, the films and the sounds. */
export function createRacingRun({player,camera,look,onEnd}) {
    const room = createRacingRoom(), hud = createRacingHud(), tracks = new Map(), eye = new T.Vector3(), aim = new T.Vector3(), still = matchMedia('(prefers-reduced-motion: reduce)');
    // In development, `?race=auto` lets the robot drive, `&event=dog` or `ufo` picks the surprise and `&circuit=rail` the road.
    const dev = new URLSearchParams(import.meta.env.DEV ? location.search : ''), robot = dev.get('race') === 'auto';
    let race = null, setup = null, film = null, active = false, mode = '', seen = false, cut = true, view = 0, lift = 0, fov = 60, near = .1, over = 0, best = {lap:null,race:null}, paused = false, pad = null, growl = 0;
    // The mouse: left drives, right slides, sideways steers, the wheel opens a can and the middle button plays an item.
    let wheel = 0, lastYaw = 0, mouse = false, driving = false, sliding = false;

    const trackOf = id => { if (!tracks.has(id)) tracks.set(id,buildTrack(CIRCUITS[id] ?? CIRCUITS.sewer)); return tracks.get(id); };
    function put({circuit,vehicle,level,trial}) {
        race = new GrandPrix(trackOf(circuit),{vehicle,level,trial,event:dev.get('event') || undefined}); room.setRace(race); room.board(player);
        film = createRacingFilm({race,room,keys:() => ({drift:hud.key('drift'),boost:hud.key('boost'),item:hud.key('item')})});
    }
    /** `next`: circuit, vehicle, level, trial and the cup it belongs to. Without it the road only fills the screen behind the menu. */
    function start(next = null,again = false) {
        if (!active) { fov = camera.fov; near = camera.near; }
        active = true; document.body.classList.add('in-race'); camera.near = .08; hud.hide(); film?.stop(); release();
        setup = next ?? {circuit:'sewer',vehicle:'sardine',level:0,trial:true}; put(setup); cut = true;
        if (!next) { mode = 'over'; return; }
        if (seen && !again) { begin(); return; }
        seen = true; mode = 'film'; film.start('intro',begin);
    }
    function begin() {
        const {cup,trial,level,circuit} = setup;
        mode = 'run'; over = growl = 0; cut = true; best = raceRecord(circuit); lastYaw = look.yaw; hud.show(race);
        hud.sign(cup ? t('race.cupRace',{n:cup.index+1,total:cup.circuits.length}) : t(trial ? 'race.trial' : 'race.level'+level),t('race.c.'+circuit),
            !trial ? t('race.cd.'+circuit) : best.race ? t('race.beat',{time:raceClock(best.race)}) : t('race.first',{n:LAPS}),2.8);
    }
    function stop() {
        if (!active) return;
        active = false; mode = ''; film?.stop(); hud.hide(); release(); gameSfx.kartEngine(null); document.body.classList.remove('in-race');
        camera.fov = fov; camera.near = near; camera.updateProjectionMatrix(); player.container.rotation.set(0,player.headingYaw,0);
    }
    function release() { wheel = 0; mouse = driving = sliding = false; pad = null; }
    /** The three best on their crates. `ids` are in order. */
    function podium(ids,names,done) { hud.hide(); room.podium(ids); mode = 'film'; film.names(names); film.start('podium',() => { mode = 'over'; done(); }); }

    // --- input ----------------------------------------------------------------------
    const playable = () => active && mode === 'run' && !paused && !player.controlsBlocked, touch = () => document.body.classList.contains('touch-ui') && !usingGamepad();
    const press = act => () => { if (film?.active) film.skip(); else if (playable()) act(); };
    const boost = press(() => race.me.useCan()), recover = press(() => race.me.recover()), item = press(() => race.useItem());
    function applyPad({held,just}) {
        pad = held;
        if (film?.active) { if (just.a || just.b) film.skip(); }
        else if (just.x) boost();
        else if (just.b) item();
        else if (just.y) recover();
    }
    window.addEventListener('keydown',event => {
        if (!active || player.controlsBlocked) return;
        if (matchesBind('skill',event)) event.preventDefault();
        if (event.repeat) return;
        mouse = false;
        if (matchesBind('skill',event)) { if (film?.active) film.skip(); }
        else if (matchesBind('pounce',event) || matchesBind('run',event)) boost();
        else if (matchesBind('item',event) || matchesBind('sneak',event)) item();
    });
    window.addEventListener('mousedown',event => {
        if (!playable() || touch() || event.target.closest?.('button,a,input,dialog,.settings')) return;
        mouse = true;
        if (event.button === 0) driving = true;
        else if (event.button === 2) sliding = true;
        else { event.preventDefault(); item(); }
    });
    window.addEventListener('mouseup',event => { if (event.button === 0) driving = false; else if (event.button === 2) sliding = false; });
    window.addEventListener('wheel',() => { if (mouse) boost(); },{passive:true});
    window.addEventListener('blur',release);
    document.addEventListener('visibilitychange',() => { if (document.hidden) gameSfx.kartEngine(null); });
    function input(dt) {
        const moved = wrapAngle(lastYaw-look.yaw); lastYaw = look.yaw;
        wheel = clamp(damp(wheel,0,2.2,dt)+moved*1.7,-1,1);
        if (player.controlsBlocked) return {};
        if (usingGamepad() && pad) return {steer:player.padStick ? player.padMoveX : 0,throttle:pad.lt ? -1 : pad.rt || pad.a ? 1 : 0,drift:pad.rb || pad.lb};
        const x = player.walkDirectionX, z = player.walkDirectionZ, drift = player.heldHas('skill') || player.touchRun || sliding;
        // On a phone the kart drives by itself. Pulling the stick right back brakes.
        if (touch()) return {steer:x,throttle:z > .75 ? -1 : 1,drift};
        return {steer:mouse ? wheel : x,throttle:mouse && driving ? 1 : -z,drift};
    }

    // --- what the player hears and reads ------------------------------------------------
    const yelp = {
        banana() { gameSfx.playBubblePop(); gameSfx.playMeow(); }, yarn() { gameSfx.heistSound('obstacleHit'); }, rats() { gameSfx.playRatSqueak(); gameSfx.heistSound('obstacleHit'); },
        ufo() { gameSfx.heistSound('teleport'); }, dog() { gameSfx.dogCue('rage'); gameSfx.playMeow(); }
    };
    const SOUNDS = {
        count:({n}) => gameSfx.heistCountdown(4-n), go() { gameSfx.fightBell(); gameSfx.ratshotWhistle(); }, boost:() => gameSfx.heistSound('swipe'),
        spark:({tier}) => gameSfx.playSkillHit(tier), can:() => gameSfx.playBubblePop(), jump:() => gameSfx.playJump(), land({force}) { if (force > .3) gameSfx.playLand(); },
        crash({force}) { gameSfx.heistSound('groundHit'); if (force > .8) gameSfx.playMeow(); }, splash() { gameSfx.heistSound('groundHit'); gameSfx.playMeow(); gameSfx.playLaugh(); },
        recover:() => gameSfx.heistSound('obstacleHit'), lap:() => gameSfx.fightBell(2), finish:() => gameSfx.fightBell(3), hit:({kind}) => yelp[kind](), blocked:() => gameSfx.playShield(),
        box:() => gameSfx.playSkillHit(2), smash() { gameSfx.woodCreak(); gameSfx.heistSound('obstacleHit'); }, slick:() => gameSfx.playBubblePop(), draft:() => gameSfx.playSkillHit(1),
        use({item:kind}) { if (kind === 'whistle') gameSfx.ratshotWhistle(); else if (kind === 'soap') gameSfx.playShield(); else if (kind === 'fish') gameSfx.heistSound('swipe'); else if (kind === 'ufo') gameSfx.heistSound('teleport'); else gameSfx.playBubblePop(); },
        dog:() => gameSfx.dogCue('rage'), dogBack:() => gameSfx.dogCue('rage'), ufo:() => gameSfx.playUfoEnter(), taken:() => gameSfx.heistSound('teleport')
    };
    const WORDS = {
        count:({n}) => hud.shout(String(n),'is-big',.8), go:() => hud.shout(t('race.go'),'is-big'), can:({n}) => hud.shout('+'+n+'  '+t('race.can'),n > 1 ? 'is-perfect' : '',.8),
        splash:() => hud.shout(t('race.splash'),'is-tired',1.3), finish:() => hud.shout(t(race.trial ? 'race.finishShout' : 'race.place'+race.me.place),'is-big',2.4),
        hit:({kind}) => hud.shout(t('race.hit.'+kind),'is-tired',1.3), blocked:() => hud.shout(t('race.blocked'),'is-perfect'), draft:() => hud.shout(t('race.draft'),'is-perfect',.8),
        lap({n,time}) {
            if (n === LAPS) return;
            const gap = race.trial && best.lap ? time-best.lap : null;
            hud.shout(raceClock(time)+(gap === null ? '' : '  '+(gap < 0 ? '−' : '+')+Math.abs(gap).toFixed(2)),gap < 0 ? 'is-perfect' : '',1.8);
            if (n === LAPS-1) hud.sign(t('race.lap',{n:LAPS,total:LAPS}),t('race.lastLap'),'',1.8);
        },
        // The announcer breaks in before anything happens.
        dog:() => hud.sign(t('race.news'),t('race.dog'),t('race.dogText'),3.6), ufo:() => hud.sign(t('race.news'),t('race.ufo'),t('race.ufoText'),4.2)
    };
    /** Rivals are heard when they are close, and a hit by the player is always told. */
    function tell(e) {
        const {me} = race, {who,type} = e;
        if (who === me) { SOUNDS[type]?.(e); WORDS[type]?.(e); return; }
        if (type === 'hit' && e.by === me) { hud.shout(t('race.gotcha',{name:t('race.n.'+who.id)}),'is-perfect',1.2); gameSfx.playLaugh(); return; }
        const gap = Math.hypot(who.kart.x-me.kart.x,who.kart.z-me.kart.z);
        if (type === 'shove') { if (e.other === me || gap < 6) gameSfx.heistSound('obstacleHit'); }
        else if (type === 'use' && e.item === 'whistle') gameSfx.ratshotWhistle();
        else if (type === 'hit' && gap < 9) { gameSfx.playRatSqueak(); if (e.kind === 'dog') gameSfx.dogCue('rage'); }
    }

    // --- picture ----------------------------------------------------------------------
    /** Behind the kart, turned a little toward the next stretch of road, so a bend shows before it arrives. */
    function follow(dt) {
        const {me} = race, k = me.kart, ahead = me.look(5+Math.abs(k.speed)*.45), forward = Math.cos(k.yaw-me.road.yaw) > -.2;
        const want = forward ? k.way+clamp(wrapAngle(Math.atan2(ahead.x-k.x,ahead.z-k.z)-k.way),-.6,.6)*.55 : k.yaw;
        view = cut ? want : wrapAngle(view+wrapAngle(want-view)*(1-Math.exp(-5.5*dt))); lift = cut ? k.y : damp(lift,Math.max(k.y,-.2),7,dt); cut = false;
        const wide = clamp(1.3/Math.max(.5,camera.aspect),1,1.45), back = 3.35*wide, x = Math.sin(view), z = Math.cos(view), jolt = still.matches ? 0 : room.shake*.09;
        eye.set(k.x-x*back+jolt*Math.sin(room.time*61),lift+1.72*wide+jolt*Math.sin(room.time*47),k.z-z*back); aim.set(k.x+x*3.2,lift+.42,k.z+z*3.2);
        shoot(damp(camera.fov,still.matches ? 62 : 60+5*Math.min(1,Math.abs(k.speed)/KART.top)+(me.boost ? 8 : 0),5,dt));
    }
    function shoot(angle) { camera.fov = angle; camera.position.copy(eye); camera.lookAt(aim); camera.updateProjectionMatrix(); }
    function run(dt) {
        const {me} = race;
        race.update(dt,robot ? autopilot(me) : input(dt)); if (robot && me.item && Math.random() < dt*.5) race.useItem();
        for (const e of race.drain()) { if (e.who === me && (e.type === 'recover' || e.type === 'splash')) cut = true; room.react(e); tell(e); }
        room.draw(dt,undefined,eye); follow(dt); hud.update(dt,race,best);
        const chased = race.chased(); growl -= dt; if (chased !== null && chased < 7 && growl <= 0) { growl = 2.2; gameSfx.dogCue('rage'); }
        gameSfx.kartEngine(me.held > 0 || me.lifted > 0 ? null : Math.abs(me.kart.speed)/KART.top,me.boost > 0,me.drift && !me.kart.air);
        if (race.phase === 'done' && (over += dt) > ROLL_OUT) { mode = 'over'; hud.hide(); gameSfx.kartEngine(null); onEnd({race,setup,result:race.trial ? null : race.finishAll()}); }
    }
    function frame(dt,renderer) {
        paused = !dt;
        if (paused) gameSfx.kartEngine(null);
        if (mode === 'film' && dt) {
            film.frame(dt,eye,aim,camera.aspect);
            if (mode === 'film') { room.draw(dt,film.poses); shoot(50); }
        } else if (mode === 'run' && dt) run(dt);
        else if (mode === 'over') { room.draw(1/60); follow(1/60); }
        if (active) renderer.render(room.scene,camera);
    }
    /** Builds a circuit and compiles it once with six karts and the cat in its seat, where the light is not the light of the yard. */
    async function warm(renderer,circuit) {
        const cat = player.container, home = active ? null : cat.parent, from = cat.position.clone(), turn = cat.rotation.clone(), {visible} = cat;
        race = new GrandPrix(trackOf(circuit),{event:null}); room.setRace(race); room.board(player); room.draw(0);
        await renderer.compileAsync(room.scene,camera);
        if (home) { home.add(cat); cat.position.copy(from); cat.rotation.copy(turn); cat.visible = visible; }
    }
    return {start,stop,frame,warm,podium,boost,recover,item,applyPad,room,ready:room.ready,
        get race() { return race; },get filming() { return !!film?.active; },get active() { return active; },get canBoost() { return playable() && race.phase === 'race' && race.me.cans > 0; },
        get hasItem() { return playable() && !!race.me.item; },get stuck() { return !!race?.me.isStuck; }};
}
