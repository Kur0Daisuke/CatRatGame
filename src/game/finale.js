import * as T from 'three';
import {gameSfx} from '../systems/gameSfx.js';
import {usingGamepad} from '../core/gamepad.js';
import {createCheckBar} from '../ui/checkBar.js';
import {t} from '../i18n/index.js';
import {pawl as createPawl} from './xenoCast.js';
import {createSky} from './skyStage.js';
import {createHall} from './hallStage.js';
import {createLives} from './livesStage.js';
import {livesBoard} from './livesHud.js';
import {line} from './defenseHud.js';
import {LIVES} from './livesRules.js';

const {min,max} = Math,LOOK = {yaw:0,pitch:.6};
/**
 * Everything after the lawn: the flight on Nana's back, the hall of the Archive, and nine lives. Each of them is a scene of its
 * own. `invasion.js` runs the fight in the hall with the same paws as on the lawn, and hands the other two over completely.
 */
export function createFinale({scene:yard,player,look,camera,field,ui,library,dog,keys}) {
    const cat = player.container,pawl = createPawl(),sky = createSky({player,pawl,ship:field.ship}),hall = createHall({player,pawl,library,dog,own:field}),lives = createLives({player,pawl,library}),scenes = {yard,sky:sky.scene,hall:hall.scene,lives:lives.scene},board = livesBoard(),still = matchMedia('(prefers-reduced-motion: reduce)'); pawl.group.visible = false;
    let where = 'yard',bar = null,slow = 0,freeze = 0,told = new Set(),game = null; const even = {sky:true,hall:true,lives:true};
    /** Takes the cat, Pawl and Nana along to another scene. */
    function enter(next) {
        if (camera.zoom !== 1) { camera.zoom = 1; camera.updateProjectionMatrix(); } if (next === where) return; where = next; const to = scenes[next]; to.add(cat,pawl.group); pawl.group.visible = false; if (next === 'sky' || next === 'yard') { (next === 'sky' ? to : field.root).add(sky.nana.root); (next === 'sky' ? to : field.root).add(field.ship.root); } if (next === 'yard') { field.ship.root.rotation.set(0,0,0); field.ship.root.scale.setScalar(1); sky.nana.root.visible = false; cat.scale.setScalar(1); } else sky.nana.root.visible = true; player.underground = next !== 'yard';
    }
    const fx = () => where === 'sky' ? sky.fx : where === 'hall' ? hall.fx : where === 'lives' ? lives.fx : field.fx;
    const tell = (id,key = id,seconds = 4.4) => { if (told.has(id)) return; told.add(id); ui.show('ship.'+key,seconds); };
    /** What the walking keys, a finger or the stick say: x is right, z is back. */
    const stick = () => player.padStick ? {x:player.padMoveX,z:player.padMoveZ} : {x:player.walkDirectionX,z:player.walkDirectionZ};

    // --- what the player sees and hears of it ---
    const AIR = {
        pulse0() { gameSfx.xeno('open'); },chip({o}) { sky.fx.chips(o.x,o.y,-(o.s-game.boss.s),0x9dffe0,6,5); },
        scrapped({o}) { const z = -(o.s-game.boss.s); sky.fx.boom(o.x,o.y,z,o.kind === 'missile' ? 1 : 1.5,0xffa24a); gameSfx.heistSound('obstacleHit'); },
        gen({o,left}) { const z = -(o.s-game.boss.s); sky.fx.boom(o.x,o.y,z,2.6,0xffc06a); sky.fx.flare(o.x,o.y,z,0xffffff,9,.3); sky.jolt(.3); slow = .35; gameSfx.playShieldBreak(); gameSfx.harvesterCue('overload'); ui.shout(left ? 'lampdown' : 'shielddown','is-big'); },
        missed() { ui.show('ship.missed',3.2); },launch() { gameSfx.harvesterCue('warning'); tell('missile'); },
        ringed({near}) { gameSfx.playBubblePop(); if (near) ui.shout('threaded','is-perfect'); },slipby() { sky.jolt(.08); },
        bubble() { gameSfx.playShield(); },ward0() { gameSfx.playShieldBreak(); sky.jolt(.25); ui.shout('blocked'); },
        bump({o}) { const b = game.boss; sky.fx.boom(b.x,b.y,-.6,1.5,0xff7a4a); sky.jolt(.55); freeze = .08; gameSfx.playStun(); gameSfx.heistSound('obstacleHit'); if (o.kind === 'gate') tell('gate'); },
        hurt() {},dodge() { gameSfx.playJump(); gameSfx.heistSound('swipe'); },tired() { ui.shout('tired','is-tired'); gameSfx.playStun(); },perfect() { slow = .7; ui.shout('perfect','is-perfect'); gameSfx.playSkillHit(3); },
        breach() { sky.jolt(.5); slow = .5; ui.shout('through','is-big'); gameSfx.playShieldBreak(); gameSfx.harvesterCue('boom'); for (let i = 0;i < 6;i++) sky.fx.flare(Math.sin(i)*5,Math.cos(i)*5,-12,0x8be9ff,10,.5); }
    };
    const INSIDE = {
        go({id}) { board.go(id); gameSfx.fightBell?.(); },tick({id}) { if (id === 'climb') gameSfx.playClimb(); else if (id === 'hack') gameSfx.xeno('open'); else if (id === 'counter') { lives.hit(); lives.fx.flare(0,1,1,0xfff0c0,3,.2); lives.fx.chips(0,1,1,0x8be9ff,26,6); lives.jolt(.3); gameSfx.playSkillHit(3); gameSfx.heistSound('swipe'); } },
        hop() { gameSfx.playJump(); },bang({ok}) { lives.fire(ok); gameSfx.heistSound('groundHit'); if (ok) gameSfx.playShieldBreak(); },scan0({phase}) { if (phase === 'warn') gameSfx.harvesterCue('scan'); },
        oops({why}) { board.oops(why); lives.jolt(.3); gameSfx.playStun(); },life({n}) { board.life(n); gameSfx.playSkillHit(min(6,1+n*.5)); if (n < 9) gameSfx.playMeow?.(); },scene0() { gameSfx.heistSound('door'); },
        ninth({flawless}) { const p = lives.core.root.position; slow = 1.4; lives.jolt(.6); gameSfx.tutorialSound('success'); gameSfx.heistSound('finalHit'); for (let i = 0;i < 7;i++) lives.fx.boom(p.x+Math.sin(i*2.4),p.y+Math.cos(i*1.9),p.z-.6,1.5,0xffd58a); lives.fx.flare(p.x,p.y,p.z-1,0xffffff,18,.7); if (flawless) board.flawless(); }
    };
    const HALL = {
        gaze() { gameSfx.harvesterCue('detected'); },locked0() { gameSfx.harvesterCue('scan'); tell('locked0','eye'); },burn({end}) { gameSfx.harvesterCue('shock'); gameSfx.heistSound('groundHit'); hall.jolt(.3); hall.flash(end,70,0xff6a3a); hall.fx.boom(end.x*.96,.1,end.z*.96,1,0xff6a34); },
        reach() { gameSfx.harvesterCue('warning'); },slam0(p) { hall.jolt(.4); hall.fx.boom(p.x,0,p.z,1.3,0x7fbfe0); hall.fx.wave(p.x,0,p.z,0x9fe0ff,4.6,.5); gameSfx.heistSound('groundHit'); },
        exposed0({kind}) { ui.shout(kind === 'tendril' ? 'stuck' : 'boltout','is-perfect'); gameSfx.harvesterCue('overload'); tell('ex'+kind,kind); },shut1({kind}) { gameSfx.playShield(); ui.shout(kind === 'tendril' ? 'pulledout' : 'boltback'); },
        crack({x,z,what,left}) { ui.shout(left ? 'cracked' : 'ringdown','is-big'); slow = .5; hall.jolt(.45); hall.flash({x,z}); hall.fx.boom(x,what === 'relay' ? 1.4 : .5,z,1.9,0xffc06a); hall.fx.chips(x,1,z,0x8be9ff,34,8,{long:1,big:.09}); gameSfx.playShieldBreak(); gameSfx.heistSound('obstacleHit'); },
        ringdown() { slow = 1; hall.jolt(.7); gameSfx.heistSound('finalHit'); gameSfx.harvesterCue('boom'); for (let i = 0;i < 8;i++) hall.fx.boom(Math.sin(i*.8)*2.4,3.4+Math.sin(i*2),Math.cos(i*.8)*2.4,1.5,i%2 ? 0xffb05a : 0x8be9ff); },
        memory({who}) { gameSfx.harvesterCue('scan'); if (who === 'pouncer') gameSfx.playRatSqueak(); if (who === 'dog') gameSfx.heistSound('bark'); if (who === 'champion') gameSfx.fightBell(1); if (who === 'xenorat') gameSfx.xeno('growl'); tell('m'+who,'mem.'+who,3.4); },struck0({who,x,z}) { gameSfx.heistSound('swipe'); if (who === 'champion') { hall.jolt(.35); hall.fx.wave(x,0,z,0x8be9ff,6,.5); gameSfx.heistSound('groundHit'); } },shatter({x,z}) { hall.fx.chips(x,.8,z,0x8be9ff,40,7); hall.fx.flare(x,.8,z,0x8be9ff,4,.25); gameSfx.playShieldBreak(); },
        cage() { gameSfx.harvesterCue('emp'); gameSfx.playShield(); tell('cage'); },bar({x,z,left}) { hall.fx.chips(x,.7,z,0x8be9ff,14,5); hall.jolt(.1); gameSfx.playSkillHit(5-left); },freed0(p) { ui.shout('freed','is-perfect'); hall.fx.wave(p.x,0,p.z,0x8be9ff,5,.5); gameSfx.playShieldBreak(); },snap(p) { hall.fx.flare(p.x,.8,p.z,0xff6a4a,5,.25); hall.jolt(.3); gameSfx.harvesterCue('shock'); },
        tilting() { gameSfx.harvesterCue('warning'); gameSfx.harvesterCue('arrival'); tell('tilting','turn'); },over({safe}) { gameSfx.playTeleport(); gameSfx.harvesterCue('lift'); hall.jolt(.3); if (safe) ui.shout('held','is-perfect'); },landed0() { hall.jolt(.5); gameSfx.playPounceLand(); gameSfx.heistSound('groundHit'); hall.fx.wave(cat.position.x,0,cat.position.z,0xc8d8ff,5,.5); }
    };
    const say = map => { for (const e of game.events.splice(0)) map[e.type]?.(e); };

    // --- the two parts in which the cat does not walk ---
    /** One frame of the flight or of the nine lives. Time stretches here as it does on the lawn. */
    function ride(g,real,time) {
        game = g; const b = g.boss; let dt = real; if (freeze > 0) { freeze -= real; dt *= .05; } else if (slow > 0) dt *= .4; slow = max(0,slow-real); g.auto = document.body.classList.contains('touch-ui') && !usingGamepad(); const s = stick(); player.stamina = 100;
        if (g.stage === 'ascent') {
            // The mouse pushes her as well: every movement is a shove that fades.
            if (real > 0) { const dx = Math.atan2(Math.sin(look.yaw-LOOK.yaw),Math.cos(look.yaw-LOOK.yaw)),dy = look.pitch-LOOK.pitch; shove.x = T.MathUtils.clamp(shove.x*Math.exp(-7*real)-dx*9,-1.4,1.4); shove.y = T.MathUtils.clamp(shove.y*Math.exp(-7*real)-dy*9,-1.4,1.4); } look.yaw = LOOK.yaw; look.pitch = LOOK.pitch;
            b.steer = {x:s.x+shove.x,y:-s.z+shove.y}; b.boost = player.shiftHeld || player.touchRun || player.padRun; g.update(dt,{x:0,z:0},0,0); say(AIR); if (g.stage !== 'ascent' || g.status !== 'play') return dt; sky.draw(g,time,dt); sky.camera(camera,b,time,real,still.matches); ui.update(g,real,{slow:slow > 0}); return dt;
        }
        b.steer(s.x,s.z); g.update(dt,{x:0,z:0},0,0); say(INSIDE); if (g.stage !== 'lives' || g.status === 'won') { bar?.hide(); return dt; } lives.draw(g,time,dt); lives.camera(camera,time,real,still.matches); ui.hide(); board.update(b,real,{key:b.verb === 'dodge' ? touch() ? t('touch.dodge') : keys().jump : touch() ? line('act.'+b.life.id) : keys().pounce,touch:touch(),run:b.life.id === 'run' ? 'move' : ''});
        if (b.life.id === 'pounce' && b.state === 'play') { bar ??= createCheckBar(() => { b.press('strike'); }); bar.show(b.bar,line('life.pounce'),'palace.climb.key',touch() ? t('touch.pounce') : keys().pounce); } else bar?.hide(); return dt;
    }
    const shove = {x:0,y:0},touch = () => document.body.classList.contains('touch-ui') && !usingGamepad();

    return {
        sky,hall,lives,pawl,enter,fx,HALL,board,scenes,get where() { return where; },get scene() { return scenes[where]; },get flat() { return !!even[where]; },get slow() { const s = slow; slow = 0; return s; },
        rides:stage => stage === 'ascent' || stage === 'lives',ride,
        /** Gets a part ready and puts the cat into it. */
        begin(g) {
            game = g; slow = freeze = 0; shove.x = shove.y = 0; g.events.length = 0; board.hide(); bar?.hide(); bar = null; const {stage} = g; cat.visible = true; cat.scale.setScalar(1);
            if (stage === 'ascent') { enter('sky'); sky.reset(); look.yaw = LOOK.yaw; look.pitch = LOOK.pitch; }
            else if (stage === 'archive') { enter('hall'); hall.reset(); cat.position.set(0,0,6); player.headingYaw = Math.PI; cat.rotation.set(0,Math.PI,0); look.yaw = 0; look.pitch = .3; g.cat = {x:0,z:6}; g.boss.relays.forEach((r,i) => { hall.relays[i].position.set(r.x,0,r.z); }); }
            else { enter('lives'); lives.reset(); board.show(LIVES.length); }
        },
        /** The cat walks in the hall with the legs it has on the lawn. */
        walk(dt) { player.update(dt,[],look.yaw,[],[],[],[]); cat.rotation.set(0,player.headingYaw,0); },
        input(g,code) { if (g.stage === 'lives') g.boss.press(code === 'skill' ? 'dodge' : 'strike'); else if (code === 'skill') g.dodge(0); else if (code === (touch() ? 'pounce' : 'climb')) g.use(); else g.attack(); },
        /** Draws every room once, so that the first look at one does not stop the picture. */
        async warm(renderer,view) { for (const id of ['sky','hall','lives']) { enter(id); cat.visible = pawl.group.visible = true; await renderer.compileAsync(scenes[id],view).catch(() => {}); } enter('yard'); },
        ready:Promise.all([sky.ready,new Promise(done => { const from = Date.now(),look_ = () => pawl.ready && hall.ready() || Date.now()-from > 9000 ? done() : setTimeout(look_,80); look_(); })]),
        stop() { board.hide(); bar?.hide(); sky.reset(); hall.reset(); lives.reset(); enter('yard'); if (camera.zoom !== 1) { camera.zoom = 1; camera.updateProjectionMatrix(); } pawl.group.visible = false; sky.nana.root.visible = false; told.clear(); cat.scale.setScalar(1); }
    };
}
