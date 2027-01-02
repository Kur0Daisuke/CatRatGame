import * as T from 'three';
import {bestiary,soldierPage} from './bestiary.js';
import {gameSfx} from '../systems/gameSfx.js';
import {matchesBind} from '../core/keybinds.js';
import {aimAssistAmount} from '../core/aimAssist.js';
import {t} from '../i18n/index.js';
import {equippedHatId} from './wardrobe.js';
import {createRatshotHud} from '../ui/ratshotHud.js';
import {createRatshotFilm} from './ratshotFilm.js';
import {createRatshotRoom} from './ratshotRoom.js';
import {shotWarning,BOSS,Ratshot,cast,gap} from './ratshotRules.js';
import '../styles/ratshot.css';

const {lerp,clamp,damp} = T.MathUtils, SPEED = 3.7, DISTANCE = 2.85;
const wrap = a => Math.atan2(Math.sin(a),Math.cos(a));

/** Runs Ratshot: the cat, the low camera, the trigger, the films and the sounds. */
export function createRatshotRun({player,camera,look,onOffer,onEnd}) {
    const game = new Ratshot(), room = createRatshotRoom(game), hud = createRatshotHud(), film = createRatshotFilm({game,room,player});
    const cat = player.container.position, eye = new T.Vector3(), aim = new T.Vector3(), mark = new T.Vector3();
    let active = false, mode = '', paused = false, body = Math.PI, zoom = DISTANCE, rise = 0, fov = 60, mouse = false, padFire = false, shotTime = 9, seen = false, near = .1, speeds = null, onTarget = 0, tip = 0, posed = '';

    function start(withFilm = true,again = false) {
        active = true; mouse = padFire = false; game.reset(); room.scene.add(player.container); if (!speeds) { speeds = [player.walkSpeed,player.runSpeed]; fov = camera.fov; near = camera.near; }
        player.walkSpeed = player.runSpeed = SPEED; document.body.classList.add('in-ratshot'); camera.near = .06; player.container.visible = true; tip = 0;
        place(); hud.hide();
        const jump = import.meta.env.DEV ? new URLSearchParams(location.search).get('ratshot') : null;
        if (jump) { game.choose(game.starter === 'launcher' ? 'shotgun' : 'launcher'); for (const id of new URLSearchParams(location.search).get('perks')?.split(',') ?? []) game.choose(id); const params = new URLSearchParams(location.search), wanted = params.get('room'); if (wanted) game.route.fill(wanted); game.floor=Math.min(20,Math.max(1,parseInt(params.get('floor'),10)||1)); game.enter(Math.min(BOSS,Number(jump))); place(); }
        if (withFilm && (again || !seen && !jump)) { mode = 'film'; seen = true; game.rats = []; film.intro(() => { game.enter(0); begin(); }); } else begin();
    }
    /** One floor further down with everything the cat has picked up. */
    function deeper() { game.deeper(); mode = 'run'; place(); hud.hide(); offer(); }
    /** Put the cat at the entrance of the current room, looking in. */
    function place() { cat.set(game.start.x,0,game.start.z); look.yaw = 0; look.pitch = .5; body = game.yaw = player.headingYaw = Math.PI; zoom = DISTANCE; player.container.rotation.set(0,Math.PI,0,'YXZ'); player.container.visible = true; room.furnish(); }
    function begin() {
        place();
        if (game.stage === BOSS) gameSfx.heistSound('door');
        const play=()=>{mode='run';hud.room(game);};
        if (!game.boss) {play();return;}
        mode='film';hud.hide();mouse=padFire=false;
        film.challenge(()=>{place();play();});
    }
    function stop() {
        if (!active) return;
        active = false; mode = ''; film.stop(); hud.hide(); mouse = padFire = false; [player.walkSpeed,player.runSpeed] = speeds; speeds = null; player.runLocked = false; player.applyInvulnLook?.(false,0);
        camera.fov = fov; camera.near = near; camera.updateProjectionMatrix(); player.container.visible = true; player.container.rotation.set(0,player.headingYaw,0,'XYZ'); cat.y = 0; document.body.classList.remove('in-ratshot');
    }

    // --- input ------------------------------------------------------------------
    const playable = () => active && mode === 'run' && !paused && !player.controlsBlocked;
    const touch = () => document.body.classList.contains('touch-ui');
    function heading() { const x = player.padStick ? player.padMoveX : player.walkDirectionX, z = player.padStick ? player.padMoveZ : player.walkDirectionZ, s = Math.sin(look.yaw), c = Math.cos(look.yaw); return [c*x+s*z,c*z-s*x]; }
    function dodge() { if (film.active) film.skip(); else if (playable()) game.dodge(cat,...heading()); }
    function swap() { if (film.active) film.skip(); else if (playable()) game.swap(); }
    function pounce() { if (playable()) game.pounce(cat); }
    function applyPad(pad) { padFire = !!(pad.held.rt || pad.held.rb); if (pad.just.a) dodge(); else if (pad.just.y) swap(); else if (pad.just.x) pounce(); else if (pad.just.b && film.active) film.skip(); }
    window.addEventListener('keydown',event => { if (!active || event.repeat || player.controlsBlocked) return; if (matchesBind('skill',event)) { event.preventDefault(); dodge(); } else if (matchesBind('pounce',event)) pounce(); else if (event.code === 'KeyR' && playable()) game.refill(); });
    window.addEventListener('mousedown',event => { if (event.button || !playable() || touch() || event.target.closest?.('button,a,input,dialog,.settings')) return; mouse = true; });
    window.addEventListener('mouseup',event => { if (!event.button) mouse = false; });
    window.addEventListener('blur',() => { mouse = padFire = false; });
    window.addEventListener('wheel',() => { if (playable() && game.cool <= 0) { game.swap(); } },{passive:true});

    // --- sound --------------------------------------------------------------------
    function sound({type,gun,part,rat,phase}) {
        if(type==='alert' && ['windup','slam','throw','lob','build'].includes(rat?.state)){gameSfx.heistCountdown(2);return;}
        if(type==='vanish'){gameSfx.heistSound('teleport');return;}
        if(type==='sigil'||type==='field'){gameSfx.heistSound('teleport');gameSfx.heistCountdown(1);return;}
        if(type==='sealed'||type==='relay'||type==='unshielded'){gameSfx.heistSound('shatter');if(type==='unshielded')gameSfx.fightBell();return;}
        if(type==='summoned'){gameSfx.playLaugh();return;}
        if(type==='nodeHit'){gameSfx.playMouseHit();return;}
        if(type==='beam'){if(phase==='sweep')gameSfx.heistSound('stun');else gameSfx.heistCountdown(phase==='lock'?3:1);return;}
        if(type==='reflect'){gameSfx.playShield();gameSfx.xeno('toss');return;}
        if(type==='whistle'){gameSfx.ratshotWhistle();return;}
        if(type==='jab'||type==='aid'){gameSfx.playSkillHit(1);return;}
        if(type==='impact'||type==='armor'){gameSfx.heistSound('groundHit');if(type==='armor')gameSfx.fightBell();return;}
        if (type === 'tired') { gameSfx.playStun(); return; } if (type === 'wake') { gameSfx.playRatSqueak(); gameSfx.heistCountdown(1); return; } if (type === 'creak') { gameSfx.woodCreak(); return; } if (type === 'crate' || type === 'smash' || type === 'roll') { gameSfx.heistSound('groundHit'); if (type !== 'roll') gameSfx.heistSound('shatter'); return; } if (type === 'rumble') { gameSfx.heistCountdown(3); return; } if (type === 'click') { gameSfx.heistCountdown(1); return; } if (type === 'snap') { gameSfx.heistSound('obstacleHit'); return; } if (type === 'slip') { gameSfx.playRatSqueak(); return; }
        if (type === 'fire') { if (gun === 'pistol' || gun === 'yarn') gameSfx.xeno('toss'); else if (gun === 'peas') { if (game.gun.mag%2 === 0) gameSfx.playBubblePop(); } else if (gun === 'ufo') gameSfx.heistSound('teleport'); else if (gun === 'shotgun') { gameSfx.heistSound('swipe'); gameSfx.playBubblePop(); } else if (gun === 'launcher') gameSfx.heistSound('groundHit'); else if (game.gun.mag%6 === 0) gameSfx.heistSound('swipe'); }
        else if (type === 'zap'||type==='discharge') gameSfx.heistSound('stun'); else if (type === 'tangle' || type === 'bump') gameSfx.heistSound('obstacleHit'); else if (type === 'spare') gameSfx.playSkillHit(4); else if (type === 'rush') gameSfx.playSkillHit(2);
        else if (type === 'ratFire') gameSfx.playBubblePop(); else if (type === 'hit') gameSfx.playMouseHit(); else if (type === 'down') { gameSfx.heistSound('stun'); gameSfx.playRatSqueak(); }
        else if (type === 'hurt') gameSfx.playStun(); else if (type === 'clang') gameSfx.playShield(); else if (type === 'dodge' || type === 'leap' || type === 'ratLeap') gameSfx.playJump(); else if (type === 'perfect') gameSfx.playSkillHit(3); else if (type === 'returned') gameSfx.playSkillHit(4);
        else if (type === 'shake') { gameSfx.heistSound('finalHit'); gameSfx.playRatSqueak(); } else if (type === 'smoke') gameSfx.heistSound('teleport'); else if (type === 'lock' || type === 'load') gameSfx.heistCountdown(1); else if (type === 'rev') gameSfx.heistCountdown(3);
        else if (type === 'reload') gameSfx.woodCreak(); else if (type === 'ammo' || type === 'heart') gameSfx.playSkillHit(1); else if (type === 'swap' || type === 'wheel' || type === 'spun') gameSfx.heistSound('obstacleHit'); else if (type === 'crash' || type === 'blast') { gameSfx.heistSound('groundHit'); gameSfx.heistSound('obstacleHit'); } else if (type === 'cannon') gameSfx.heistSound('groundHit');
        else if (type === 'cleared') gameSfx.fightBell(3); else if (type === 'open') gameSfx.heistSound('door'); else if (type === 'wave') gameSfx.playLaugh(); else if (type === 'part' && part) { gameSfx.heistSound('shatter'); gameSfx.playLaugh(); } else if (type === 'lost') gameSfx.playLaugh(); else if (type === 'driver' || type === 'won') gameSfx.playSkillHit(4);
    }

    // --- play ------------------------------------------------------------------------
    /** Aim assist turns the view a little toward a rat that is already close to the sights. */
    function assist(dt) {
        const strength = aimAssistAmount(); game.assist = Math.min(1,strength || 0); if (!strength) return;
        const prey = game.target(cat,look.yaw+Math.PI,touch() ? .55 : .3); if (!prey) return;
        const off = wrap(Math.atan2(cat.x-prey.x,cat.z-prey.z)-look.yaw), pull = touch() ? 2.4 : player.padStick || padFire ? 1.5 : .5;
        if (touch() || shotTime < .5) look.yaw += off*(1-Math.exp(-pull*game.assist*dt));
    }
    function follow(dt) {
        const bx = Math.sin(look.yaw), bz = Math.cos(look.yaw), lift = lerp(.3,.72,(look.pitch-.22)/.93), portrait = clamp(1.25/Math.max(.4,camera.aspect),1,1.5), want = DISTANCE*portrait;
        const wall = cast(cat,bx,bz,want+.3,[],.05), clear = Math.max(.5,Math.min(want,(wall?.t ?? 99)-.25)); zoom = clear < zoom ? clear : lerp(zoom,clear,Math.min(1,dt*4));
        // Rise over furniture that would come between her and the camera.
        const blocked = cast(cat,bx,bz,zoom+.3,game.boxes,.2)?.box ? 1 : 0; rise = damp(rise,blocked,5,dt);
        const short = 1-zoom/want, flat = zoom*Math.cos(lift)*(1-.22*rise), shake = room.shake*.05;
        eye.set(cat.x+bx*flat+shake*Math.sin(room.time*61),Math.min(2.45,.62+zoom*Math.sin(lift)+short*1.1+rise*.75)+shake*Math.sin(room.time*47),cat.z+bz*flat);
        aim.set(cat.x-bx*(2.4+short),.62-(lift-.3)*.8-rise*.25,cat.z-bz*(2.4+short)); camera.position.copy(eye); camera.lookAt(aim);
        if (camera.fov !== 64) { camera.fov = 64; } camera.updateProjectionMatrix();
    }
    /** Rats that take aim behind the player's back, as angles on the screen. */
    function warnings() { return game.rats.filter(r=>shotWarning(r)||r.state==='dash').concat(game.turrets.filter(t=>t.lock),game.nodes.filter(n=>n.live&&n.kind==='sigil')).map(r => wrap(look.yaw-Math.atan2(cat.x-r.x,cat.z-r.z))).filter(a => Math.abs(a) > .75); }
    function run(dt) {
        if (!room.library) { room.draw(dt,cat,body); follow(dt); return; }
        const slow = game.phase === 'lost' ? .5 : 1; dt *= slow; assist(dt); game.yaw = look.yaw+Math.PI; shotTime += dt;
        let moving = false; const frozen = game.phase === 'lost' || game.phase === 'won';
        if (!game.act && !frozen && dt) { player.runLocked = false; player.slowMul = 1; player.walkSpeed = player.runSpeed = SPEED*game.pace; player.update(dt,[],look.yaw,[],[],[],[]); moving = player.isMoving; }
        cat.y = 0;
        const target = game.target(cat,game.yaw,.03+.06*game.assist), dizzy = game.pounceTarget(cat); onTarget = target ? onTarget+dt : 0;
        const trigger = !frozen && (mouse || padFire || touch() && onTarget > .06 && game.phase === 'fight' && (!game.tank || target !== game.tank || game.exposed));
        const shots = game.gun.mag; game.update(dt,cat,trigger); if (game.gun.mag < shots || (trigger && game.freeAmmo && game.hand)) shotTime = 0;
        note(); for (const e of game.drain()) { room.react(e); hud.event(e,game); sound(e); }
        // The body looks where the paws go, unless she has just fired.
        const act = game.act, walkYaw = act?.type === 'dodge' ? Math.atan2(act.dx,act.dz) : act ? Math.atan2(act.prey.x-act.from.x,act.prey.z-act.from.z) : shotTime < .9 || !moving ? game.yaw : player.headingYaw;
        body += wrap(walkYaw-body)*(1-Math.exp(-14*dt)); player.headingYaw = body;
        const u = act ? Math.min(1,act.t/act.len) : 0; cat.y = act ? Math.sin(Math.PI*u)*(act.type === 'dodge' ? .3 : act.prey === game.tank ? 1.3 : .7) : 0;
        player.container.rotation.set(act?.type === 'dodge' ? .3*Math.cos(Math.PI*u) : act ? -.45*Math.cos(Math.PI*u) : 0,body,game.phase === 'lost' ? Math.min(1,game.phaseTime*3)*1.45 : 0,'YXZ');
        player.container.visible = zoom > .7 && !(game.safe > .1 && !game.ghost && game.hits && !act && game.phase === 'fight' && game.slow <= 0 && Math.floor(game.safe*13)%2);
        room.draw(dt,cat,act?.type === 'dodge' ? body : game.yaw,game.phase !== 'lost' && zoom > 1.1 && player.container.visible); follow(dt);
        const sx = Math.sin(game.yaw), sz = Math.cos(game.yaw), hit = cast(cat,sx,sz,12,game.boxes), reach = target ? Math.min(gap(cat,target),hit?.t ?? 12) : Math.min(hit?.t ?? 12,game.weapon.reach); mark.set(cat.x+sx*reach,.42,cat.z+sz*reach); camera.updateMatrixWorld();
        hud.update(dt,game,camera,mark,target,dizzy,warnings(),look.yaw);
        advance(dt);
    }
    /** Everybody who has come through the door gets a page in the cat's journal. */
    function note() {
        for (const r of game.rats) if (r.state !== 'enter') { bestiary.see(soldierPage(r.kind)); if (r.mod) bestiary.see(r.mod); }
        if (game.turrets.length) bestiary.see('turret');
        if (game.tank) bestiary.see('tank-boss');
    }
    function advance(dt) {
        if (game.stage === 0 && game.phase === 'fight' && (tip += dt) > 3.3 && tip < 90) { tip = 99; hud.sign(t('ratshot.howKicker'),t('ratshot.how'),t(touch() ? 'ratshot.howTouch' : 'ratshot.howText',{fire:hud.key('fire'),dodge:hud.key('skill'),pounce:hud.key('pounce')}),5.5); }
        if (game.phase === 'clear' && game.phaseTime > (game.sinking ? .2 : 1) && !game.act) offer();
        else if (game.phase === 'open') { const door = game.door(cat); if (door) { game.through(door); begin(); } }
        else if (game.phase === 'lost' && game.phaseTime > 1.4) { mode = 'over'; onEnd('lost',game); }
        else if (game.phase === 'won' && game.phaseTime > .9) { mode = 'film'; hud.hide(); film.ending(() => { mode = 'over'; onEnd('won',game); }); }
    }
    function offer() {
        mode = 'offer'; mouse = padFire = false;
        onOffer(game,game.offers(),() => {
            if (game.phase !== 'open') { offer(); return; }
            for (const e of game.drain()) sound(e);
            if (game.sinking) { game.sinking = false; game.enter(1); begin(); }
            else mode = 'run';
        });
    }

    /** The cardboard cats look like the player's own, in the coat and hat it wears now. */
    function pose(renderer) { const look = player.catModel && player.catModelId+' '+equippedHatId(); if (look && look !== posed) { posed = look; room.portrait(renderer,player); } }
    /** The cat carries a little night light. Down here it would come and go with the cat, and every change in the number of lights rebuilds every shader. */
    async function warm(renderer,...rest) { room.furnish(); pose(renderer); await room.warm(renderer,...rest); }
    function frame(dt,renderer) {
        paused = !dt;
        pose(renderer);
        if (mode === 'film' && dt) { film.frame(dt,eye,aim,camera.aspect); if (mode === 'film') { room.draw(dt,cat,player.headingYaw,room.arm); camera.position.copy(eye); camera.lookAt(aim); if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); } } }
        else if (mode === 'run' && dt) run(Math.min(dt,.05));
        else if (mode === 'offer' || mode === 'over') { room.draw(1/60,cat,body,game.phase !== 'lost'); follow(1/60); }
        if (active) renderer.render(room.scene,camera);
    }
    return {start,stop,deeper,frame,warm,dodge,swap,pounce,applyPad,game,room,film,ready:room.ready,
        get active() { return active; }, get canPounce() { return playable() && !!game.pounceTarget(cat); }, get canSwap() { return playable() && game.guns.length > 1; }};
}
