import * as T from 'three';
import {yardLamps} from '../world/yardLamps.js';
import {gameSfx} from '../systems/gameSfx.js';
import {sampleTerrainHeight as floor} from '../core/collision.js';
import {Defense,LAST,SIEGE,invasionKey,readDefense,gap,high} from './defenseRules.js';
import {createCheckBar} from '../ui/checkBar.js';
import {aimAssistAmount} from '../core/aimAssist.js';
import {t} from '../i18n/index.js';
import {usingGamepad} from '../core/gamepad.js';
import {battlefield,layoutFor} from './defenseYard.js';
import {createInvasionFilm} from './invasionFilm.js';
import {commandPost,line} from './defenseHud.js';
import {catStride} from './catStride.js';
import {dodgePose} from './fightMoves.js';

/** How far around the Colossus the lawn is flat. */
const LAWN = 13;
const {damp,lerp,smoothstep} = T.MathUtils,{sin,cos,PI,max,min,abs,hypot,atan2} = Math;
/** What is said when a step begins: the board, and a line underneath. */
const BOARD = {evac:'part1',cells:'part2',home:'part3',siege:'part4'},WORD = {barrage:'barrage',twins:'twins',thief:'thief',leeches:'swarm',shields:'shieldman',last:'lastwave',legs:'boss.legs',guns:'boss.guns',core:'boss.core'};

/** The first act of the invasion. The rules are in defenseRules.js; here they get a lawn, a camera and a sound. */
export function createInvasion(ctx) {
    const {local,player,look,dog,rats,begin,end,card,saveActor,storage,preview,camera,move,portal,blue,scene,home,garden} = ctx,cat = player.container,still = matchMedia('(prefers-reduced-motion: reduce)');
    const lamps = yardLamps(scene),glow = lamps.add(0xc9e4ff,17,1.4),beacon = lamps.add(0xffd797,12,1.4),flash = lamps.add(0xffa05a,26,1.3),ui = commandPost(ctx),aim = new T.Vector3(),eye = new T.Vector3(),old = new T.Vector3();
    let layout = layoutFor(ctx),field = battlefield(ctx,layout),game = null,active = false,time = 0,restore = null,failed = false,shake = 0,freeze = 0,slow = 0,reach = 4.8,lift = 0,ended = false,told = new Set(),pending = '',met = false,bar = null; const press = () => game?.boss?.press();
    const films = createInvasionFilm({field,local,player,dog,camera,home,layout:() => layout,text:id => ['quiet','impact','volley','tremble','foot','stagger','topple','boots'].includes(id) ? '' : line(id)});
    let record = readDefense(storage,preview);
    function save(next) { if (record.step === LAST) return; record = next; if (storage) try { storage.setItem(invasionKey,JSON.stringify(next)); failed = false; } catch { failed = true; } }

    // --- the night of the invasion: colder, and never quite dark ---
    const sky = []; scene.traverse(o => { if (o.isHemisphereLight) sky.push({o,was:o.intensity,color:o.color.clone(),ground:o.groundColor.clone()}); }); let fog = null;
    function night(on) {
        if (on) { for (const s of sky) { s.was = s.o.intensity; s.color.copy(s.o.color); s.ground.copy(s.o.groundColor); } fog = {color:scene.fog.color.clone(),near:scene.fog.near,far:scene.fog.far,back:scene.background?.isColor ? scene.background.clone() : null}; }
        else if (fog) { for (const s of sky) { s.o.intensity = s.was; s.o.color.copy(s.color); s.o.groundColor.copy(s.ground); } scene.fog.color.copy(fog.color); Object.assign(scene.fog,{near:fog.near,far:fog.far}); if (fog.back) scene.background.copy(fog.back); fog = null; }
    }
    /** `k` is how much of it has arrived with the ship. */
    function chill(k) { if (!fog) return; for (const s of sky) { s.o.intensity = lerp(max(s.was,.5),1.7,k); s.o.color.copy(s.color).lerp(tint.a,k*.8); s.o.groundColor.copy(s.ground).lerp(tint.b,k*.7); } scene.fog.color.copy(fog.color).lerp(tint.c,k*.85); scene.fog.near = lerp(fog.near,16,k); scene.fog.far = lerp(fog.far,88,k); if (fog.back) scene.background.copy(fog.back).lerp(tint.c,k*.85); }
    const tint = {a:new T.Color(0x9fc4e8),b:new T.Color(0x3a5548),c:new T.Color(0x141f33)};

    function place(p) { cat.position.set(p.x,floor(p.x,p.z),p.z); look.yaw = atan2(p.x-game.goal.x,p.z-game.goal.z); look.pitch = .27; player.headingYaw = look.yaw+PI; cat.rotation.set(0,player.headingYaw,0); old.copy(cat.position); }
    /** What the giant has trampled lies flat, and nobody bumps into it. */
    let flat = [];
    function trample(on) { for (const [o,was] of flat.splice(0)) o.visible = was; if (!on) return; const {arena} = layout; flat = [...garden().trees,...garden().bushes].filter(o => hypot(o.x-arena.x,o.z-arena.z) < LAWN).map(o => o.mesh ?? o.view).filter(Boolean).map(o => [o,o.visible]); for (const [o] of flat) o.visible = false; }
    /** The house has held. Something larger comes over the fence. */
    function interlude() { met = true; pending = ''; tips.length = 0; game.events.length = 0; game.emit('step',{stage:'siege',twist:game.twist}); game.emit('engage',{twist:game.twist}); ui.hide(); begin(); field.reset(); sweep(home.site.localToWorld(new T.Vector3(0,0,6))); films.start('held',() => { sweep(); play(); }); }
    function play() {
        if (game.boss && !met) { interlude(); return; } trample(!!game.boss);
        const {goal} = game; let spawn = local(.15,0,7.4);
        if (game.boss) { const {arena,guns} = layout,ring = Array.from({length:16},(_,i) => ({x:arena.x+sin(i*PI/8)*9,z:arena.z+cos(i*PI/8)*9})),room = p => min(9,...guns.map(q => hypot(q.x-arena.x-(p.x-arena.x)*1.7,q.z-arena.z-(p.z-arena.z)*1.7)))-.25*max(0,hypot(p.x,p.z)-14); spawn = ring.reduce((a,b) => room(b) > room(a) ? b : a); }
        else if (game.step) { spawn = goal; const angle = atan2(-goal.x,-goal.z); for (let i = 0;i < 40;i++) { const a = angle+i*2.4,p = {x:goal.x+7.5*sin(a),z:goal.z+7.5*cos(a)}; if (ctx.isClear(p)) { spawn = p; break; } } }
        field.reset(); place(spawn); game.cat = {x:spawn.x,z:spawn.z}; for (const g of game.squad) Object.assign(g,{x:spawn.x+sin(g.id*2)*2,z:spawn.z+cos(g.id*2)*2}); chill(1); game.commit(); ended = false; shake = freeze = slow = 0; end();
    }
    function start(branch,help = {}) {
        if (active) return; active = true; time = 0; told = new Set(); pending = ''; ui.hide();
        layout = Object.assign(layout,layoutFor(ctx));
        const undo = [cat,dog.container,...rats.map(r => r.ratContainer).filter(Boolean)].map(saveActor),heading = player.headingYaw,{yaw,pitch} = look,{walkSpeed,stamina} = player;
        restore = () => { for (const f of undo) f(); player.headingYaw = heading; Object.assign(look,{yaw,pitch}); Object.assign(player,{walkSpeed,stamina,jumpLeft:0,runLocked:false}); stride?.rest(); stride = null; cat.visible = true; blue.visible = false; blue.scale.setScalar(1); portal.light.intensity = 0; };
        for (const r of rats) if (r.ratContainer) r.ratContainer.visible = false; night(true); blue.scale.setScalar(.6); player.walkSpeed = 3.5; field.root.visible = true; document.body.classList.add('defending');
        const cp = record.step === LAST ? readDefense(null,null) : {...record}; cp.help = help; if (!cp.started) { cp.branch = branch; if (help.drill) cp.energy = min(100,cp.energy+35); }
        game = new Defense(layout,cp,save); game.ease = aimAssistAmount(); if (!cp.started) met = false; field.reset();
        if (cp.started) play(); else { begin(); place(local(-.4,0,4.35)); sweep(local(0,0,7)); films.start('opening',() => { sweep(); play(); }); }
    }
    function stop() { if (!active) return; active = false; sweep(); trample(false); bar?.hide(); films.stop(); ui.hide(); field.reset(); field.root.visible = false; for (const o of [glow,beacon,flash]) o.intensity = 0; night(false); restore(); document.body.classList.remove('defending'); }
    /** Flower pots, bushes and branches do not get to stand in front of a film. */
    let swept = [];
    function sweep(p) {
        for (const [o,was] of swept.splice(0)) o.visible = was; if (!p) return;
        const list = [scene.getObjectByName('Garden props'),...[...garden().trees,...garden().bushes].filter(o => hypot(o.x-p.x,o.z-p.z) < 9).map(o => o.mesh ?? o.view)].filter(Boolean); swept = list.map(o => [o,o.visible]); for (const o of list) o.visible = false;
    }
    /** The end of a round: a film if the yard has held, and then the card. */
    function result() {
        if (ended) return; ended = true; ui.hide(); bar?.hide(); const won = game.status === 'won';
        const show = () => {
            gameSfx.tutorialSound(won ? 'success' : 'fail'); const buttons = [['exit',line('return'),won ? 'is-go' : 'is-plain']]; if (!won) buttons.unshift(['retry',line('retry'),'is-go']);
            card({kicker:line('begin'),title:line(won ? 'won' : 'lost.'+game.why),text:line(won ? 'fallen' : 'again'),note:failed ? line('error') : line('evac')+'  '+game.rescued+'/8   ·   '+line('cells')+'  '+game.cannons+'/3'+(won && game.flawless ? '   ·   '+line('flawless') : ''),buttons,away:'exit'},pick => { if (pick === 'retry') { game = new Defense(layout,game.checkpoint,save); game.ease = aimAssistAmount(); play(); } else { stop(); end(); } });
        };
        if (won) { begin(); field.reset(); films.start('fallen',() => { end(); show(); }); } else show();
    }

    // --- keys ---
    /** Where the player wants to go right now, or where the cat is looking. */
    let heading = 0,pace = 0;
    function input(code) {
        if (!active || films.film.active || game.status !== 'play') return; if (ui.open || code === 'item') return ui.input(code);
        // The same keys as in the ring. Pounce without anybody open is a blow as well, so one key never does nothing.
        if (code === 'pounce' && !game.pounce()) game.attack(); if (code === 'climb' && !game.use()) game.attack(); if (code === 'skill') game.dodge(pace > .5 ? heading : null);
    }
    window.addEventListener('mousedown',e => { if (e.button === 0 && active && !ui.open && document.body.dataset.phase === 'playing' && !document.body.classList.contains('touch-ui') && !document.body.classList.contains('settings-open') && !e.target.closest?.('button,a,input,dialog,.settings') && !films.film.active && game.status === 'play') game.attack(); });
    function pad(p) { if (ui.open || p.just.b) return ui.pad(p); if (p.just.x) input('pounce'); if (p.just.a) input('skill'); if (p.just.y) input('climb'); }

    // --- what the player sees and hears of an event ---
    const y = p => floor(p.x,p.z),jolt = v => { shake = max(shake,v); },bang = (p,v = 60,color = 0xffa05a) => { flash.position.set(p.x,y(p)+1.6,p.z); flash.color.set(color); flash.intensity = v; };
    const near = p => max(.15,1-gap(p,cat.position)/16);
    const EVENTS = {
        step({stage,twist}) {
            const part = game.count === 0; if (part) { if (game.step) gameSfx.tutorialSound('success'); ui.title(line('part',{n:game.step/3+1}),line(BOARD[stage]),line('goal.'+stage),2.8); if (stage === 'cells') pending = game.checkpoint.branch; if (stage === 'home') pending = 'shelter'; const mended = {evac:'signs',cells:'springs',home:'bread'}[stage]; if (game.help[mended]) tips.push({kind:mended,wait:9}); } else if (stage !== 'siege') { gameSfx.tutorialSound('success'); ui.shout(stage === 'home' ? 'waveDone' : stage === 'cells' ? 'powered' : 'saved','is-big'); if (stage !== 'evac') field.fx.wave(cat.position.x,cat.position.y,cat.position.z,0xffd56a,5,.7); }
            if (WORD[twist]) pending = WORD[twist];
        },
        // --- the Colossus ---
        raise(p) { gameSfx.harvesterCue('warning'); field.fx.chips(p.x,y(p)+.1,p.z,0x5a4a30,14,3,{long:1,big:.07}); },
        stamp(p) { field.fx.boom(p.x,y(p),p.z,1.7,0x8a6a4a); field.fx.wave(p.x,y(p),p.z,0xffb08a,6,.6); field.fx.burn(p.x,p.z,2); for (let i = 0;i < 7;i++) field.fx.puff(p.x+sin(i)*1.2,y(p)+.2,p.z+cos(i)*1.2,0x5a4c3c,2.4,1.5,.8,.55); jolt(.45*near(p)); hop = max(hop,.24); gameSfx.heistSound('groundHit'); gameSfx.harvesterCue('boom'); },
        tread(p) { for (let i = 0;i < 4;i++) field.fx.puff(p.x,y(p)+.2,p.z,0x5a4c3c,1.8,1.2,.6,.45); field.fx.wave(p.x,y(p),p.z,0xc8a880,3,.4); jolt(.14*near(p)); gameSfx.heistSound('groundHit'); },
        exposed({kind}) { if (!told.has(kind)) { told.add(kind); ui.show('boss.'+kind,4.4); } gameSfx.harvesterCue('overload'); },shut() {},
        lock({x,z,n}) { ui.shout('lock','is-big'); field.fx.boom(x,y({x,z})+.8,z,1.4,0xffb05a); field.fx.chips(x,y({x,z})+1,z,0xd8dce6,34,7,{long:1,big:.09}); jolt(.3); slow = max(slow,.45); gameSfx.playShieldBreak(); if (n === 1) ui.show('boss.wave',4.4); },
        charge0() { gameSfx.harvesterCue('detected'); if (!told.has('ray')) { told.add('ray'); ui.show('boss.ray',3.8); } },locked() { gameSfx.harvesterCue('scan'); },ray(p) { field.fx.boom(p.x,y(p),p.z,1.3,0xff6a34); field.fx.burn(p.x,p.z,1.5); bang(p,60,0xff6a3a); jolt(.3*near(p)); gameSfx.harvesterCue('shock'); gameSfx.heistSound('groundHit'); },
        load() { gameSfx.harvesterCue('warning'); if (!told.has('load')) { told.add('load'); ui.show('boss.load',4.6); } },
        shell(m) { const h = y(m)+m.y; field.fx.flare(m.x,h,m.z,0xff9a4a,3.6,.22); for (let i = 0;i < 3;i++) field.fx.puff(m.x,h,m.z,0x6a5a52,1.6,1,.5,.5); gameSfx.heistSound('groundHit'); },
        returned({x,z,power}) { field.fx.flare(x,y({x,z})+.6,z,0x8be9ff,3,.2); field.fx.wave(x,y({x,z}),z,0x8be9ff,2.6,.35); freeze = .06; jolt(.12); if (power > 1) ui.shout('counter','is-perfect'); gameSfx.playSkillHit(3); },
        burst(p) { field.fx.boom(p.x,y(p),p.z,1,0xff8a4a); field.fx.burn(p.x,p.z,1.2); jolt(.16*near(p)); gameSfx.heistSound('obstacleHit'); },
        gunhit(m) { const h = y(m)+m.y; field.fx.boom(m.x,h,m.z,1.7,0x8be9ff); field.fx.flare(m.x,h,m.z,0xfff0c0,6,.3); jolt(.2); ui.shout(m.left ? 'gunhit' : 'gunout',m.left ? 'is-perfect' : 'is-big'); if (!m.left) { gameSfx.playShieldBreak(); slow = max(slow,.4); } else gameSfx.heistSound('obstacleHit'); },
        kneel(p) { ui.show('boss.crack',4.2); field.fire(); field.fx.boom(p.x,y(p)+3,p.z,2,0xffd58a); gameSfx.heistSound('vent'); jolt(.25); },
        climb() { gameSfx.playClimb(); },
        grip({left}) { bar?.answer(true,t('palace.check.hit')); jolt(.26); const p = cat.position; field.fx.boom(p.x,p.y,p.z,.9,0xffd58a); field.fx.chips(p.x,p.y,p.z,0xffc06a,22,6); gameSfx.playSkillHit(5-left); gameSfx.heistSound('obstacleHit'); },
        slip() { bar?.answer(false,t('palace.check.miss')); gameSfx.playStun(); jolt(.12); },
        thrown() { bar?.hide(); hop = .4; gameSfx.playJump(); },
        part({id,x,z}) { ui.shout('part.'+id,'is-big'); slow = max(slow,.7); jolt(.4); gameSfx.heistSound('finalHit'); for (let i = 0;i < 5;i++) field.fx.boom(x+sin(i*2.4)*2.4,y({x,z})+2+i*.8,z+cos(i*2.4)*2.4,1.1,0xffa24a); },
        engage({twist}) { if (pending) { ui.show(pending,4.6); pending = ''; } else if (twist === 'scout') ui.show('first',4.6); },
        spawn({kind}) { if (!told.has(kind)) { told.add(kind); if (kind !== 'collector') tips.push({kind,wait:1.4}); } },
        thud(p) { field.fx.boom(p.x,y(p),p.z,.55,0x7fe9ff); jolt(.05*near(p)); gameSfx.harvesterCue('shock'); },
        swing({yaw,chain,high:up,hit}) { const p = cat.position,h = up ? 1.1 : .42; field.fx.slash(p.x+sin(yaw)*.55,p.y+h,p.z+cos(yaw)*.55,yaw,chain === 2 ? -1 : 1,game.counter > 0,chain === 3); paw = {t:0,len:chain === 3 ? .4 : .27,side:chain === 3 ? 0 : chain === 2 ? -1 : 1}; gameSfx.heistSound('swipe'); if (hit && up) hop = .3; },
        hit({x,z,crit,heavy,high:up,kind,counter,pounce,mate}) { if (mate) { const h = y({x,z})+(up ? 1.4 : .5); field.fx.chips(x,h,z,0xffd58a,heavy ? 12 : 6,heavy ? 5 : 3); if (heavy) field.fx.flare(x,h,z,0xffe0a0,1.6,.14); return; } if (counter) ui.shout('counter','is-perfect'); const h = y({x,z})+(kind === 'collector' ? 2.4 : up ? 1.4 : .45); field.fx.chips(x,h,z,crit ? 0x8be9ff : 0xffd58a,heavy || crit ? 16 : 8,heavy ? 6 : 4); field.fx.flare(x,h,z,crit ? 0x8be9ff : 0xfff0c0,heavy ? 2.6 : 1.7,.14); if (gap({x,z},cat.position) < 3.2) { freeze = max(freeze,pounce ? .1 : heavy || crit ? .07 : .035); jolt(pounce ? .18 : heavy ? .11 : .05); gameSfx.playPounceLand(); if (crit) gameSfx.playSkillHit(2); } },
        kill({x,z,kind,mate,pounce}) { if (!mate && (kind === 'sentinel' || kind === 'collector')) { ui.shout('ko','is-big'); slow = max(slow,.35); } else if (!mate && pounce) ui.shout('ko','is-perfect'); const big = {collector:1.5,sentinel:1.7,lock:1.8}[kind] ?? .85; field.fx.boom(x,y({x,z})+(kind === 'collector' ? 1.6 : .1),z,big,0x7fe9ff); field.fx.chips(x,y({x,z})+.5,z,0x6a7388,14,5,{long:1,big:.075}); field.fx.burn(x,z,big*.9); bang({x,z},70,0x7fd8ff); jolt(.1*big); gameSfx.heistSound('obstacleHit'); },
        clang({x,z}) { const p = cat.position; field.fx.chips((x+p.x)/2,p.y+.6,(z+p.z)/2,0xfff2c0,20,5); freeze = .05; jolt(.09); gameSfx.playShield(); ui.shout('clang'); if (!told.has('clang')) { told.add('clang'); ui.show('tip.sentinel',4.6); } },
        dodge() { gameSfx.playJump(); const p = cat.position; for (let i = 0;i < 4;i++) field.fx.puff(p.x,p.y+.15,p.z,0x8a7f66,.8,.6,.3,.4); },
        block({x,z}) { const p = cat.position; field.fx.chips((x+p.x)/2,p.y+.45,(z+p.z)/2,0xc8d4ff,9,3); gameSfx.playShield(); ui.shout('blocked'); if (!told.has('block')) { told.add('block'); ui.show('tip.cover',4.6); } },
        leapt() { gameSfx.playJump(); const p = cat.position; for (let i = 0;i < 3;i++) field.fx.puff(p.x,p.y+.1,p.z,0x8a7f66,.7,.5,.3,.4); },
        pounced({x,z}) { field.fx.wave(x,y({x,z}),z,0xffe2a0,2.8,.4); field.fx.boom(x,y({x,z})+.1,z,.5,0xffd58a); },
        tired() { ui.shout('tired','is-tired'); gameSfx.playStun(); },
        bluff() { if (!told.has('bluff')) { told.add('bluff'); ui.show('tip.bluff',4.6); } },
        sag({x,z}) { field.fx.flare(x,y({x,z})+1.8,z,0xff7a4a,2.6,.3); gameSfx.harvesterCue('overload'); if (!told.has('sag')) { told.add('sag'); ui.show('tip.sag',4.2); } },
        // --- the squad ---
        punch({x,z,by,force,act,kind}) { const h = y({x,z})+(kind === 'sentinel' ? .95 : .5); field.fx.chips(x,h,z,by === 'king' ? 0xdff4ff : 0xffe0a0,force > 1.3 ? 14 : 7,force > 1.3 ? 5 : 3.2); field.fx.flare(x,h,z,0xfff0c0,force > 1.3 ? 2 : 1.1,.12); if (act === 'pound') { field.fx.wave(x,y({x,z}),z,0xffc08a,3.6,.45); field.fx.burn(x,z,1); jolt(.2*near({x,z})); gameSfx.heistSound('groundHit'); } else if (force > 1.1) { jolt(.06*near({x,z})); gameSfx.playMouseHit(); } },
        star({from,x,z,kind}) { field.fx.bolt(eye.set(from.x,y(from)+.7,from.z),aim.set(x,y({x,z})+(kind === 'drone' ? 1.5 : .4),z),0xdff4ff,.035,.13); gameSfx.heistSound('swipe'); },
        caught(p) { field.fx.chips(p.x,y(p)+1.1,p.z,0xfff2c0,26,6); field.fx.flare(p.x,y(p)+1.1,p.z,0xffe0a0,3,.2); field.fx.wave(p.x,y(p),p.z,0xffe0a0,3.4,.4); jolt(.22*near(p)); gameSfx.playShield(); if (p.kind === 'sentinel') { ui.shout('caught','is-perfect'); if (!told.has('caught')) { told.add('caught'); ui.show('mate.'+p.by,4.2); } } },
        dodged(p) { field.fx.puff(p.x,y(p)+.2,p.z,0x8a7f66,.7,.5,.3,.4); },smoke(p) { for (let i = 0;i < 5;i++) field.fx.puff(p.x,y(p)+.2+i*.18,p.z,0x2c2a34,1,.8,.4,.7); gameSfx.heistSound('teleport'); },bonk(p) { field.fx.chips(p.x,y(p)+.6,p.z,0xffd58a,8,3); gameSfx.playRatSqueak(p); },broken({x,z}) { field.fx.chips(x,y({x,z})+1,z,0xfff2c0,18,5); jolt(.1); ui.shout('opened','is-perfect'); },
        perfect() { slow = .8; ui.shout('perfect','is-perfect'); gameSfx.playSkillHit(3); field.fx.wave(cat.position.x,cat.position.y,cat.position.z,0x8be9ff,3.4,.5); },
        hurt() { jolt(.3); freeze = .09; gameSfx.playStun(); field.fx.flare(cat.position.x,cat.position.y+.4,cat.position.z,0xff5a3c,2.6,.25); if (game.life === 2) ui.show('care',3); },
        ward() { field.ward(); gameSfx.playShield(); jolt(.06); },
        tell({kind}) { if (kind === 'sentinel') gameSfx.harvesterCue('warning'); else if (kind === 'drone') gameSfx.harvesterCue('detected'); },
        lunge({kind,x,z}) { gameSfx.heistSound('swipe'); if (kind === 'drone') field.fx.puff(x,y({x,z})+1.3,z,0x6fb8d0,.8,.5,0,.5); },
        slam(p) { field.fx.boom(p.x,y(p),p.z,.9,0xff8a4a); field.fx.wave(p.x,y(p),p.z,0xffb08a,4.4,.5); field.fx.burn(p.x,p.z,1.4); jolt(.26*near(p)); gameSfx.heistSound('groundHit'); if (gap(p,cat.position) < 5) hop = max(hop,.24); },
        stuck(p) { field.fx.chips(p.x,y(p)+.1,p.z,0x5a4a30,16,3.6,{long:1,big:.06}); field.fx.burn(p.x,p.z,.7); jolt(.08*near(p)); gameSfx.heistSound('groundHit'); },
        latch(p) { field.fx.flare(p.x,y(p)+.6,p.z,0x8be9ff,1.4,.3); gameSfx.harvesterCue('overload'); },
        whistle() { gameSfx.ratshotWhistle(); if (!told.has('whistle')) { told.add('whistle'); ui.show('whistle',3.6); } },
        fire() { field.fire(); gameSfx.heistSound('groundHit'); },
        blast(p) { field.fx.boom(p.x,y(p),p.z,p.ours ? 1.5 : 1.35,p.ours ? 0xffd58a : 0xff7a4a); field.fx.burn(p.x,p.z,p.r*.9); bang(p,110); jolt(.32*near(p)); gameSfx.heistSound('obstacleHit'); if (gap(p,cat.position) < 5) hop = max(hop,.26); },
        flak({n,x,z,high:up,tall}) { const g = field.guns[n]; g.fire(); field.fx.bolt(g.muzzle,aim.set(x,y({x,z})+(tall ? 5+Math.random()*2.5 : up ? 1.5 : .4),z),0xffd58a,.06,.14); if (tall) field.fx.flare(aim.x,aim.y,aim.z,0xffb05a,2.2,.2); field.fx.flare(g.muzzle.x,g.muzzle.y,g.muzzle.z,0xffd58a,1.6,.14); gameSfx.heistSound('groundHit'); },
        jab(p) { field.fx.chips(p.x,y(p)+.5,p.z,0xffe0a0,5,2.6); },
        free() { ui.shout('freed','is-perfect'); gameSfx.playRatSqueak(); if (!told.has('free')) { told.add('free'); ui.show('follow',4.4); } },
        scared() { gameSfx.playRatSqueak(); },
        safe({n}) { const {gate} = layout; field.fx.wave(gate.x,y(gate),gate.z,0x8be9ff,3,.7); field.fx.chips(gate.x,y(gate)+.8,gate.z,0x8be9ff,20,3,{fall:-1}); gameSfx.playTeleport(); if (n === 0) ui.show('child',3.6); },
        take() { gameSfx.playSkillHit(1); ui.show('carry',3.2); },
        dropped() { ui.shout('gotcha','is-perfect'); gameSfx.playLand(); },
        plug() { gameSfx.harvesterCue('emp'); jolt(.06); if (!told.has('plug')) { told.add('plug'); ui.show('cover.long',4.6); } },
        online({n}) { const p = layout.guns[n]; field.fx.wave(p.x,y(p),p.z,0x7fe9ff,7,.9); field.fx.flare(p.x,y(p)+1,p.z,0x7fe9ff,6,.5); gameSfx.harvesterCue('emp'); field.guns[n].fire(); },
        damage() { gameSfx.heistSound('obstacleHit'); if (!told.has('damage')) { told.add('damage'); ui.show('damage',3.6); } },
        rally() { ui.show('rally',5); gameSfx.harvesterCue('rescue'); },
        parcel() { ui.show('parcel',3.4); gameSfx.playRatSqueak(); },supply() { ui.shout('healed','is-perfect'); gameSfx.playBite(); field.fx.chips(cat.position.x,cat.position.y+.4,cat.position.z,0xff8a8a,12,2,{fall:-1.5}); },
        call({id}) { ui.show('help.'+id,2.6); if (['recon','decree'].includes(id)) gameSfx.ratshotWhistle(); if (id === 'decree') { slow = .4; ui.shout('charge','is-big'); jolt(.12); } if (id === 'shield') gameSfx.playShield(); if (id === 'medic') { gameSfx.playBite(); field.fx.chips(cat.position.x,cat.position.y+.3,cat.position.z,0xff8a8a,18,2.4,{fall:-1.5}); } if (id === 'recon') field.fx.wave(cat.position.x,cat.position.y,cat.position.z,0xffd256,14,1.1); },
        refused({why}) { ui.show(why,1.8); gameSfx.playBubblePop(); },
        leap(p) { field.leap(p,p.i); gameSfx.playRatSqueak(); },charge({from,to}) { field.charge(from,to); gameSfx.heistSound('bark'); jolt(.08); }
    };
    let hop = 0,jumped = 0,stride = null,paw = null; const tips = [];
    /** A blow with the right paw, one with the left, and then both from above with the whole weight behind them. */
    function swipe(dt) {
        if (!paw) return; stride ??= catStride(player.catModel); paw.t += dt; const u = min(1,paw.t/paw.len),{side} = paw; if (u >= 1) { stride?.rest(); paw = null; return; }
        if (side) { const lift = smoothstep(u,0,.3)*(1-smoothstep(u,.62,1)),over = lerp(-.55,1,smoothstep(u,.22,.62))*(1-smoothstep(u,.7,1)); stride?.swipe(side,lift,over); cat.rotateY(side*lerp(-.38,.42,smoothstep(u,.15,.6))*(1-smoothstep(u,.65,1))); cat.rotateX(-.2*sin(PI*u)); cat.rotateZ(side*-.16*sin(PI*u)); }
        else { const up = smoothstep(u,0,.34)*(1-smoothstep(u,.4,.58)),down = smoothstep(u,.42,.58)*(1-smoothstep(u,.7,1)); stride?.swipe(0,.95*up+.4*down,.2*up); cat.rotateX(-.85*up+.3*down); cat.position.y += .2*up; }
    }

    function frame(delta) {
        if (!delta) ui.release(true); portal.update(time,.92);
        if (films.film.active) {
            time += delta; flash.intensity = max(0,flash.intensity-delta*260); const going = films.frame(delta); if (!going && films.film.active === false) return;
            // The portal only opens when there is somewhere to flee to.
            blue.visible = !['rumble','quiet','here','many','all','whistle','impact','gunner','driver','drive'].includes(films.film.shot);
            const early = {rumble:0,quiet:0,here:.1,many:.25,all:.6}[films.film.shot]; chill(early ?? 1); glow.position.copy(camera.position).lerp(films.aim,.55); glow.position.y += 1.9; glow.intensity = 15; beacon.position.copy(films.aim); beacon.position.y += 2.4; beacon.intensity = 13; if (['foot','colossus'].includes(films.film.shot)) { const o = field.colossus.root.position; flash.position.copy(camera.position).lerp(o,.62); flash.position.y = 6.5; flash.color.set(0xffc9a0); flash.intensity = 80; } return;
        }
        // A blow stops the picture for a moment, and a dodge in the last moment stretches it.
        const real = delta; slow = max(0,slow-real); if (freeze > 0) { freeze -= real; delta *= .05; } else if (ui.open) delta *= .13; else if (slow > 0) delta *= .35; const dt = delta; time += dt;
        if (game.status !== 'play') { if (!ended) { for (const e of game.events.splice(0)) if (e.type !== 'step') EVENTS[e.type]?.(e); result(); } return; }
        const p = cat.position; player.stamina = 100; player.runLocked = game.winded; old.copy(p);
        if (dt > 0) {
            if (game.act) { const {e,from,t,len} = game.act,u = min(1,(t+dt)/len),a = atan2(e.x-from.x,e.z-from.z),k = max(0,hypot(e.x-from.x,e.z-from.z)-.7); p.x = from.x+sin(a)*k*u; p.z = from.z+cos(a)*k*u; } else if (game.push) { p.x += sin(game.push.yaw)*game.push.speed*dt; p.z += cos(game.push.yaw)*game.push.speed*dt; } if (!ui.open && !game.boss?.check) move(game.push || game.act ? dt*.12 : dt,game.boss ? {...layout.arena,r:LAWN} : null); game.boss?.solid(p); if (player.isRunning && player.isMoving) game.sprint(dt);
            const dx = p.x-old.x,dz = p.z-old.z,v = hypot(dx,dz)/dt; if (!game.push) { pace = v; if (v > .6) heading = atan2(dx,dz); }
        }
        const facing = pace > .6 ? heading : look.yaw+PI; game.update(dt,p,facing,pace);
        // The cat turns towards what it hits. It dodges with the same low hop as in the Fight Club.
        if (game.act) { const u = min(1,game.act.t/game.act.len); player.headingYaw = game.face; cat.rotation.set(0,game.face,0); cat.rotateX(-.75*cos(PI*u)); p.y += (high(game.act.e) || game.act.e.kind === 'collector' ? 1.35 : .85)*sin(PI*u)+.3*u; } else if (game.push?.dodge) { player.headingYaw = game.push.yaw; const {hop:up,tilt} = dodgePose(1-game.push.left/game.push.span); cat.rotation.set(tilt,game.push.yaw,0,'YXZ'); p.y += up; } else if (paw || game.push) { const yaw = paw ? game.face : game.push.yaw; player.headingYaw = yaw; cat.rotation.set(0,yaw,0); }
        swipe(dt);
        const {boss} = game; if (boss?.check) { field.colossus.reactor.getWorldPosition(p); const back = boss.yaw+PI*.5; p.x += sin(back)*1.22; p.z += cos(back)*1.22; p.y -= .3; player.headingYaw = back+PI; cat.rotation.set(-1.05,back+PI,.09*sin(time*13),'YXZ'); bar ??= createCheckBar(press); bar.show(boss.check,line('boss.climb'),'palace.climb.key',document.body.classList.contains('touch-ui') && !usingGamepad() ? t('touch.pounce') : ctx.keys().pounce); } else bar?.hide();
        ui.climbing(!!boss?.check); hop = max(0,hop-dt); jumped = damp(jumped,hop > 0 ? .5 : 0,hop > 0 ? 26 : 10,dt || .001); p.y += jumped;
        for (const e of game.events.splice(0)) EVENTS[e.type]?.(e); if (game.status !== 'play') { result(); return; }
        // The first of every kind is explained once it can be seen.
        const tip = tips[0]; if (tip && (tip.wait -= dt) <= 0) { tips.shift(); ui.show('tip.'+tip.kind,4.6); }
        if (game.boss && !met) { interlude(); return; } const foe = game.prey; field.draw(game,time,dt,{command:ui.selected,prey:foe}); ui.update(game,real,{slow:slow > 0,first:game.step < 2});
        cat.visible = !(game.guard > .1 && Math.floor(game.guard*13)%2); glow.position.set(p.x,p.y+3.9,p.z); glow.intensity = 24; const goal = game.goal; beacon.position.set(goal.x,y(goal)+2.8,goal.z); beacon.intensity = 15; flash.intensity = max(0,flash.intensity-real*220); chill(1);
        camera_(real,p,foe);
    }
    /** The stones of the Royal Gate stand behind the cat at the start. The camera stays in front of them. */
    function clear(p,pitch,far) {
        const o = local(0,0,0),q = local(0,0,1),ax = q.x-o.x,az = q.z-o.z;
        for (let d = .8;d < far;d += .2) { const x = p.x+sin(look.yaw)*d*cos(pitch)-o.x,z = p.z+cos(look.yaw)*d*cos(pitch)-o.z,out = x*ax+z*az,side = abs(x*az-z*ax); if (side < 2.3 && out < 2.1 && out > -1.5 && 1.05+d*.88*sin(pitch) < 3.6) return max(1.1,d-.25); }
        return far;
    }
    function camera_(dt,p,foe) {
        const busy = game.enemies.length > 4 || game.decree > 0; const {boss} = game,hang = !!boss?.check;
        // On the core it looks in from the side, between the front legs and the hind ones.
        if (hang) { const a = boss.yaw+PI*.5+.16; shake = max(0,shake-dt*.9); const s = still.matches ? 0 : shake*.4; camera.position.set(p.x+sin(a)*3.7*max(1,1.2/camera.aspect)+s*sin(time*71),max(p.y-.15,floor(p.x,p.z)+.5),p.z+cos(a)*3.7*max(1,1.2/camera.aspect)+s*sin(time*57)); camera.lookAt(p.x,p.y+.45,p.z); reach = 5.5; blue.visible = true; return; }
        reach = damp(reach,boss ? 7.6 : busy ? 5.7 : 4.8,2,dt); lift = damp(lift,boss ? boss.core || boss.lock ? .45 : 1 : foe && high(foe) ? .5 : 0,3,dt); const pitch = boss ? max(.1,look.pitch-.08) : look.pitch,far = clear(p,pitch,reach*(camera.aspect < 1 ? 1.4 : 1)),arm = far*cos(pitch); shake = max(0,shake-dt*.9); const s = still.matches ? 0 : shake*.45;
        camera.position.set(p.x+sin(look.yaw)*arm+s*sin(time*71),p.y-jumped+1.05+far*.88*sin(pitch)+s*sin(time*63+1),p.z+cos(look.yaw)*arm+s*sin(time*57+2)); camera.position.y = max(camera.position.y,floor(camera.position.x,camera.position.z)+.35); camera.lookAt(p.x,p.y-jumped+1.15+lift,p.z);
        // The gate behind the player must not stand in the picture on the way back.
        const v = eye.subVectors(camera.position,p),u = aim.subVectors(blue.position,p); if (game.boss) { blue.visible = true; return; } blue.visible = u.dot(v) <= 0 || u.lengthSq() > v.lengthSq() || u.cross(v).lengthSq() > 9*v.lengthSq();
    }
    return {start,stop,frame,pad,input,release:ui.release,mouse:ui.mouse,skip:films.film.skip,root:field.root,
        label:() => record.step === LAST ? 'replay' : record.started ? 'resume' : 'begin',
        get game() { return game; },get active() { return active; },get open() { return ui.open; },get filming() { return films.film.active; }};
}
