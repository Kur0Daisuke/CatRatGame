import * as T from 'three';
import {t} from '../i18n/index.js';
import {aimAssistAmount} from '../core/aimAssist.js';
import {gameSfx} from '../systems/gameSfx.js';
import {unlockedAchievementIds,totalCatches} from '../systems/achievements.js';
import {createCheckBar} from '../ui/checkBar.js';
import {createFightHud} from '../ui/fightHud.js';
import {createSpeechBubbles} from '../ui/speechBubbles.js';
import '../styles/palace.css';
import {catStride} from './catStride.js';
import {createFightMarks} from './fightMarks.js';
import {createFightMoves,createKickTrail,fightSound} from './fightMoves.js';
import {createTruth} from './truthFilm.js';
import {createKnightFilm,createRuin} from './knightFilm.js';
import {createKnight} from './knightModel.js';
import {Check,KnightDuel,PARTS} from './knightRules.js';
import {jackpotKey} from './kingdomPeople.js';
import {createPalaceFilm} from './palaceFilm.js';
import {SEAT,buildPalace} from './palaceRoom.js';
import {raceCareer} from './racingRules.js';
import {createRegent} from './regent.js';
import {REST,createRoyalFilm} from './royalFilm.js';
import {COLUMNS,GRATES,HALL,RoyalDuel,charges,keepInHall,palaceFloor} from './throneRules.js';
import {equippedHatId} from './wardrobe.js';
import {JOB_IDS} from './eveningRules.js';

const {damp,lerp,clamp} = T.MathUtils, ease = (v,a = 0,b = 1) => T.MathUtils.smoothstep(v,a,b);
/** Where the Captain stands guard when nobody fights him. */
const WATCH = {x:2.5,z:-6.4,yaw:-.35,state:'watch'};
/** Seconds of the walk through the doors, on every visit without the long film. */
const WALK_IN = 2.3;
/** Films that have been seen since the page was opened. */
const seen = new Set();

/** The inside of the palace: the films, a walk through the hall, the fight with the Captain, the duel with the King, and what he had built. */
export function createPalace({player,camera,look,prompt,begin,end,key,keys,card,win,exit,story,blue,portal,yard,site,saga,prepare,invade,defenseLabel,upstairs = () => false}) {
    let storage; try { storage = localStorage; } catch { /* session only */ }
    const room = buildPalace(), {captain,squad} = room, regent = createRegent(room.scene), cat = player.container, record = {get captain(){return story.has('captain');},get king(){return story.has('king');},beat:story.reach}, read = id => { try { return storage?.getItem(id); } catch { return null; } };
    const audience = createPalaceFilm({room,player,camera,keys,list:() => {
        const {wins,cups} = raceCareer();
        return charges({catches:totalCatches(),chips:Number(read('lucky-whisker-best')) || 0,hat:equippedHatId(),cups:cups[0]+cups[1],raceWins:wins.flat().length,jackpot:read(jackpotKey) === '1',deeds:unlockedAchievementIds()});
    }}), royal = createRoyalFilm({room,regent,player,camera}), knight = createKnight(room.scene), ruin = createRuin(room.scene), last = createKnightFilm({room,knight,ruin,regent,player,camera}), truth = createTruth({room,last,camera,player,yard,site,story,saga,blue,gate:portal}), films = [audience,royal,last,truth];
    room.hidden.push(knight.root,knight.marks,...knight.kegs,...knight.rockets,...ruin.parts);
    // The arena's own screen: hearts, stamina, the opponent's health and the keys.
    const hud = createFightHud({skip() {}}), marks = createFightMarks(room.scene), trail = createKickTrail(room.scene), bar = createCheckBar(() => press()); hud.element.classList.add('palace-hud');
    const talk = document.createElement('div'); talk.className = 'kingdom-talk'; document.body.append(talk); const bubbles = createSpeechBubbles(talk);
    const focus = new T.Vector3(), eye = new T.Vector3(), want = new T.Vector3(), told = new Set(), places = new Map();
    let inside = false, duel = null, moves = null, stride = null, time = 0, arm = 4.5, cut = true, mood = 0, idle = 0, walking = 0, asking = false, beaten = false, paused = false, jolt = 0, lift = 0, earned = 0, rescue = null, part = 0, held = 0, quake = null, rematch = false; const learnt = new Set();
    const king = () => room.cast.king, atDoor = () => cat.position.z > 10.9 && Math.abs(cat.position.x) < 2.2, atThrone = () => cat.position.z < -5.6 && Math.abs(cat.position.x) < 3, showing = () => films.find(f => f.film.active);
    function put(x,z,yaw) { cat.position.set(x,palaceFloor({x,z}),z); cat.rotation.set(0,yaw,0); player.headingYaw = yaw; look.yaw = 0; look.pitch = .34; cut = true; }
    /** A film, if it has not been seen today. `then` comes right after it either way. */
    function show(id,film,start,then) { if (seen.has(id)) { then(); return; } seen.add(id); prompt.hidden = true; bubbles.clear(); begin(); start(() => { then(); end(); }); }

    /** With `duels` the cat came for a fight, so it stands in the hall at once and gets to choose. */
    function enter(duels = false) {
        inside = true; room.scene.add(cat); document.body.classList.add('in-palace'); calmDown(); idle = 2; mood = 0; earned = 0;
        story.reach('audience');
        if(story.stage==='knight'){save(()=>reveal());return;}
        if(story.resume){reveal();return;}
        if (!seen.has('audience') && !record.captain) { put(0,9.9,Math.PI); meet(); return; }
        if (duels) { put(0,3.4,Math.PI); bouts(); return; }
        // Whoever has been here before simply walks in.
        put(0,9.9,Math.PI); walking = WALK_IN; stride = catStride(player.catModel); gameSfx.heistSound('door');
    }
    /** Films again, one after the other, in an empty hall. */
    const REELS = {audience:[['audience']],king:[['royal','fall']],machine:[['royal','end'],['last','wake']],rescued:[['last','fall'],['last','saved']],truth:[['truth']]};
    function replay(id,done) {
        inside = true; room.scene.add(cat); document.body.classList.add('in-palace'); calmDown(); mood = 0; prompt.hidden = true; put(0,1.2,Math.PI); const list = [...REELS[id]];
        const next = () => {
            const [who,part] = list.shift() ?? []; if (!who) { done(); return; } const ready = (broken,hole) => { calmDown(); if (broken) { room.shatter(1); room.cloak(1); } if (hole) { room.crack(1); room.sink(1); ruin.hole.visible = true; ruin.hole.scale.setScalar(1); } };
            if (who === 'audience') audience.start(next); else if (who === 'truth') truth.start(next,true); else if (who === 'royal') { ready(part === 'end'); royal.start(part,next); } else if (part === 'saved') last.start(part,next); else { ready(true,part === 'fall'); last.start(part,next,part === 'fall' ? {x:0,z:-2.4,yaw:0} : undefined); }
        };
        next();
    }
    const meet = () => show('audience',audience,done => audience.start(done),() => fight('captain'));
    /** The throne remembers how far the cat came. */
    function council(){
        const {evening}=story,note=story.failed?t('home.error'):'',ready=story.has('ready');
        const more=[['duels',t('palace.duels'),'is-plain'],['replay',t('five.replay'),'is-plain']];
        // Before the battle he names everything that is still broken, and who can help with it.
        const picks=ready?[['defend',defenseLabel(),t('palace.pick.defend')]]:evening.all?[['city',t('eve.plaza'),t('eve.gather')]]
            :JOB_IDS.map(id=>['city.'+id,t('eve.'+id),t('eve.where.'+id),{mark:evening.done(id)?t('eve.done'):'',locked:evening.done(id)}]);
        if(ready&&!evening.met)picks.push(['city',t('eve.title'),t('eve.count',{n:evening.count(),all:JOB_IDS.length})]);
        ask({kicker:t('five.title'),title:t(ready?'five.prepare':'eve.title'),text:t(ready?'inv.brief':'eve.king'),note,away:'later',
            picks,first:Math.max(0,picks.findIndex(p=>!p[3]?.locked)),buttons:[...more,['later',t('palace.btn.stay'),'is-quit']]},pick=>{
            if(pick==='replay')reveal(true);
            if(pick==='duels')bouts();
            if(pick==='defend')void invade();
            if(pick.startsWith('city'))exit();
        });
    }
    function reveal(replay=false){
        prompt.hidden=true;bubbles.clear();begin();
        truth.start(()=>{
            story.reach('truth');story.reach('alliance');prepare();
            calmDown();put(0,-5.8,Math.PI);idle=2;end();
            const reward=earned?t('market.gained',{n:earned}):'';
            earned=0;
            ask({kicker:t('five.title'),title:t('five.alliance'),text:t('five.brief'),reward,
                note:story.failed?t('home.error'):'',away:'stay',
                buttons:[['leave',t('palace.btn.leave'),'is-go'],['stay',t('palace.btn.stay'),'is-plain']]},
                pick=>{if(pick==='leave')exit();});
        },replay);
    }
    function step(){if(story.allied)council();else bouts();}
    /** All three opponents on one board. Whoever has been beaten can be fought again at once, without the films and one at a time. */
    function bouts() {
        if (!record.captain) { meet(); return; }
        const beat = {captain:record.captain,king:record.king,knight:story.has('knight')}, open = {captain:true,king:record.captain,knight:record.king};
        const picks = ['captain','king','knight'].map(id => [id,open[id] ? t('palace.'+id) : '? ? ?',t(open[id] ? 'palace.duel.'+id : 'palace.duel.locked'),{mark:beat[id] ? t('palace.duel.beaten') : '',locked:!open[id]}]);
        // The next one in the story comes first.
        const next = picks.findIndex(([id]) => open[id] && !beat[id]);
        ask({kicker:t('palace.duels'),title:t('palace.choose.title'),text:t('palace.choose.text'),away:'stay',picks,first:Math.max(0,next),buttons:[['stay',t(upstairs() ? 'palace.btn.yard' : 'palace.btn.stay'),'is-quit']]},pick => {
            if (pick === 'stay') { if (upstairs()) exit(); else if (duel) hall(); }
            else if (beat[pick]) { part = 0; fight(pick,true); }
            else if (pick === 'king') challenge('rise'); else wake();
        });
    }
    /** Back to an ordinary visit. */
    function hall() { calmDown(); put(0,3.4,Math.PI); idle = 1.5; }
    function challenge(part) { calmDown(); mood = 1; show('fall',royal,done => royal.start(part,done),() => fight('king')); }
    /** The floor opens. */
    function wake() { calmDown(); room.shatter(1); room.cloak(1); mood = 1; part = 0; show('wake',last,done => last.start('wake',done),() => fight('knight')); }
    /** `again` is a friendly duel: it ends with a card and leads nowhere else. */
    function fight(who,again = false) {
        if (who === 'knight') { machine(); rematch = again; return; }
        const crowned = who === 'king'; calmDown(); if (crowned) { room.shatter(1); room.cloak(1); }
        put(0,1.2,Math.PI); look.pitch = .62; mood = 1; captain.cut(); regent.cut();
        duel = new RoyalDuel(cat.position,Math.random,who); duel.yaw = Math.PI; moves = createFightMoves({player,look,game:duel});
        const word = id => t('palace.'+who+id); hud.special({kicker:t('palace.title'),name:word(''),line:word('.line'),note:'',tip:word('.tip')});
        gameSfx.fightBell(crowned ? 2 : 1); rematch = again;
    }
    /** Whatever the cat has broken stays broken when it tries again. */
    function machine() {
        calmDown(); room.crack(1); room.sink(1); ruin.hole.visible = true; ruin.hole.scale.setScalar(1); put(0,2.6,Math.PI); look.pitch = .28; mood = 1; knight.cut(); regent.cut();
        duel = new KnightDuel(cat.position,Math.random,part,learnt); held = 0; duel.yaw = Math.PI; moves = createFightMoves({player,look,game:duel});
        hud.special({kicker:t('palace.title'),name:t('palace.knight'),line:t('palace.knight.'+duel.aimAt),note:'',tip:'',parts:['leg','arm','core'].map(id => t('palace.part.'+id))}); gameSfx.fightBell(3);
    }
    /** Everything from the last fight goes away. `keep` leaves the hall as it is, for the next one. */
    function calmDown(keep = false) { moves?.rest(); duel = moves = null; rematch = false; walking = 0; beaten = false; stride?.rest(); stride = null; places.clear(); for (const a of room.cast.squires) a.root.visible = false; hud.hide(); marks.hide(); trail.draw(null); room.lane(null); captain.cut(); regent.cut(); bar.hide(); rescue = quake = null; knight.show(false); ruin.hole.visible = ruin.ledge.visible = ruin.breach.visible = false; if (!keep) { room.restore(); regent.dress(king()); } }
    /** One sentence under the name says what to do now, and a key appears when it has to be pressed. Something the King says stays for a moment. */
    function guide(dt) {
        const now = duel.hint(cat.position); if (duel.check) hud.note(''); else if ((held -= dt) <= 0) hud.note(t('palace.hint.'+now.id,{n:now.n}),!!now.hot);
        hud.element.classList.toggle('is-lesson',!!duel.lesson); return duel.lesson || now.cue || '';
    }
    /** The floor throws up whatever stands on it, first close to the foot and then further away. */
    function rise(x,z) { if (!quake) return 0; const d = Math.hypot(x-quake.x,z-quake.z), u = (quake.t-d/11)/.42; return u > 0 && u < 1 ? .5*Math.max(.3,1-d/9)*Math.sin(Math.PI*u) : 0; }
    /** What the machine does, on the screen and in the ears. */
    function listen(e) {
        const {type,x,z} = e, y = palaceFloor({x,z}), note = id => { hud.note(t('palace.knight.'+id)); held = 2.2; }, at = focus;
        if (type === 'lost') gameSfx.tutorialSound('fail'); else if (!['ko','cleared','alert'].includes(type)) { fightSound(e); hud.event(e,duel); }
        if (type === 'hurt') { marks.flash(x,y,z,0xff3b28,1.4); jolt = .24; gameSfx.playMeow(); }
        else if (type === 'perfect') marks.flash(x,y,z,0x8be9ff,2.2);
        else if (type === 'stomp') { quake = {x,z,t:0}; room.burst(x,y+.1,z,30,1.6); for (let i = 0; i < 6; i++) knight.puff(x+1.1*Math.sin(i*1.05),.25,z+1.1*Math.cos(i*1.05),{size:.9,life:.7,rise:.5}); jolt = Math.max(jolt,.55); room.shake(.6); gameSfx.heistSound('groundHit'); gameSfx.heistSound('obstacleHit'); }
        else if (type === 'boom') { knight.blast(x,e.high ? 2.1 : .5,z,!!e.big || !!e.high); room.burst(x,y+.3,z,e.big ? 34 : 12,e.big ? 1.6 : .9); jolt = Math.max(jolt,e.big ? .36 : .14); gameSfx.heistSound('obstacleHit'); }
        else if (type === 'launch') gameSfx.heistSound('teleport');
        else if (type === 'return') { marks.flash(x,y,z,0xffd05a,1.6); gameSfx.playSkillHit(3); gameSfx.heistSound('finalHit'); }
        else if (type === 'barrel') gameSfx.playLand();
        else if (type === 'vacuum') gameSfx.playUfoEnter();
        else if (type === 'lunge') { gameSfx.heistSound('swipe'); if (e.move === 'laser') gameSfx.playTeleport(); jolt = Math.max(jolt,.08); }
        else if (type === 'raid') { note('raid'); held = 3.2; gameSfx.ratshotWhistle(); }
        else if (type === 'raider') gameSfx.playRatSqueak();
        else if (type === 'thief') { marks.flash(x,y,z,0xfff0d2,1.2); room.burst(x,y+.2,z,10,.8); gameSfx.playMouseHit(); gameSfx.playRatSqueak(); jolt = Math.max(jolt,.1); }
        else if (type === 'stolen') { note('stolen'); gameSfx.playLaugh(); }
        else if (type === 'heat') { hud.shout(t('palace.shout.heat'),'is-perfect'); gameSfx.heistSound('vent'); }
        else if (type === 'hot') { note('hot'); gameSfx.heistSound('vent'); knight.core(at); knight.blast(at.x,at.y,at.z,false); }
        else if (type === 'climb') { hud.element.classList.add('is-climbing'); gameSfx.playClimb(); }
        else if (type === 'grip') { bar.answer(true,t('palace.check.hit')); gameSfx.playSkillHit(duel.check?.hits ?? 2); jolt = .3; knight.core(at); knight.blast(at.x,at.y,at.z,true); room.burst(at.x,at.y,at.z,22,1.2); }
        else if (type === 'slip') { bar.answer(false,t('palace.check.miss')); gameSfx.playStun(); jolt = .12; }
        else if (type === 'part') { gameSfx.heistSound('finalHit'); jolt = .4; const all = PARTS.find(p => p.id === e.id).hp; if (e.left) hud.shout(t('palace.shout.hit',{part:t('palace.part.'+e.id),n:all-e.left,total:all}),'is-perfect'); if (e.id === 'core') { knight.core(at); knight.blast(at.x,at.y,at.z,true); if (e.left === 1) note('last'); } }
        else if (type === 'break') { part = Math.min(2,duel.part); gameSfx.playShieldBreak(); room.burst(x,y+.6,z,40,1.7); hud.shout(t('palace.shout.broken',{part:t('palace.part.'+e.id)}),'is-big'); }
        else if (type === 'cleared') { record.beat('knight'); earned += win(); }
    }
    function hear(e) {
        if (duel.who === 'knight') { listen(e); return; }
        const {type,x,z} = e, y = palaceFloor({x,z}), {who,main} = duel, once = id => { if (told.has(id)) return; told.add(id); hud.note(t(`palace.${who}.${id}`)); };
        // The arena laughs at a loser and counts him out. Nobody does that here.
        if (type === 'lost') gameSfx.tutorialSound('fail'); else if (type === 'ko') gameSfx.heistSound(e.kind === 'squire' ? 'groundHit' : 'finalHit'); else { fightSound(e); hud.event(e,duel); }
        if (type === 'hit') { marks.flash(x,y,z,e.strong ? 0xffd05a : 0xfff0d2,e.strong ? 1.7 : .95); jolt = Math.max(jolt,e.strong ? .16 : .05); }
        else if (type === 'hurt') { marks.flash(x,y,z,0xff3b28,1.4); jolt = .22; gameSfx.playMeow(); }
        else if (type === 'perfect') marks.flash(x,y,z,0x8be9ff,2.2);
        else if (type === 'lunge' && e.move === 'slam') { room.burst(x,y+.1,z,20,1); jolt = .24; }
        else if (type === 'shake' && main.move === 'charge') once('charge');
        else if (type === 'shake' && main.move === 'crown') once('crown');
        else if (type === 'call') { hud.note(t(`palace.${who}.call`)); gameSfx.ratshotWhistle(); }
        else if (type === 'squire' || type === 'smoke') { room.burst(x,y+.1,z,6,.55); if (type === 'squire') gameSfx.playPounceLand(); }
        else if (type === 'clean') { if (who === 'captain') hud.note(t('palace.captain.clean')); marks.flash(x,y,z,0x9dff8a,2); }
        else if (type === 'stance' || type === 'lure') { once(type); if (type === 'stance') gameSfx.playShield(); }
        else if (type === 'riposte') { marks.flash(x,y,z,0x7fb8ff,1.8); gameSfx.playShield(); }
        else if (type === 'crash') { const a = main.yaw; room.burst(x+Math.sin(a)*.6,y+.7,z+Math.cos(a)*.6,34,1.2); room.shake(e.what === 'throne' ? 1 : .15); jolt = .34; }
        else if (type === 'stage') { hud.note(t(`palace.${who}.stage${e.n}`)); room.burst(x,y+.1,z,16,.9); gameSfx.heistSound('groundHit'); jolt = .2; }
        else if (type === 'cleared') { record.beat(who); earned += win(); }
    }
    function ask(what,then) { asking = true; card(what,pick => { asking = false; if (inside) then(pick); }); }
    /** The fight is decided. After the Captain comes the King, and after the King the floor moves. */
    function over() {
        const {who,phase} = duel;
        if (rematch) { settle(who,phase === 'cleared'); return; }
        if (phase === 'cleared' && who === 'captain') { calmDown(); seen.delete('fall'); show('fall',royal,done => royal.start('fall',done),() => fight('king')); return; }
        if (phase === 'cleared' && who === 'king') { calmDown(true); prompt.hidden = true; begin(); royal.start('end',() => { calmDown(); room.shatter(1); room.cloak(1); part = 0; seen.add('wake'); last.start('wake',() => { fight('knight'); end(); }); }); return; }
        const result = phase === 'lost' ? {king:'kinglost',knight:'knightlost'}[who] ?? 'lost' : 'knightwon', tell = () => {
            const reward = earned ? t('market.gained',{n:earned}) : ''; earned = 0;
            ask({kicker:t('palace.title'),title:t(`palace.${result}.title`),text:t(`palace.${result}.text`)+(result === 'knightlost' ? ' '+t('palace.knight.'+['leg','arm','core'][part]) : ''),reward,away:'stay',buttons:[['again',t('palace.btn.again'),'is-go'],['stay',t('palace.btn.stay'),'is-plain'],['leave',t('palace.btn.leave'),'is-quit']]},pick => { if (pick === 'again') { if (result === 'knightwon') part = 0; fight(who); return; } calmDown(); if (pick === 'leave') exit(); else { put(0,8.6,Math.PI); idle = 1.5; } });
        };
        moves.rest(); hud.hide(); marks.hide(); room.lane(null);
        if (result !== 'knightwon') { tell(); return; }
        // The end is worth seeing every time.
        const at = {...duel.main}; calmDown(); beaten = true; prompt.hidden = true; begin(); last.start('fall',() => { save(story.allied? tell : ()=>reveal()); end(); },at);
    }
    /** The end of a friendly duel: once more, somebody else, or enough. */
    function settle(who,won) {
        const reward = earned ? t('market.gained',{n:earned}) : '', note = who === 'knight' && !won && part ? t('palace.duel.kept') : ''; earned = 0;
        hud.hide(); marks.hide(); bar.hide(); room.lane(null); if (won) gameSfx.tutorialSound('success');
        ask({kicker:t('palace.duels'),title:t(won ? 'palace.duel.won' : 'palace.duel.lost'),text:t('palace.'+who)+'  ·  '+t('palace.duel.'+who),reward,note,away:'stay',buttons:[['again',t('palace.btn.again'),'is-go'],['other',t('palace.btn.other'),'is-plain'],['stay',t(upstairs() ? 'palace.btn.yard' : 'palace.btn.enough'),'is-quit']]},pick => {
            if (pick === 'again') { if (won) part = 0; fight(who,true); } else if (pick === 'other') bouts(); else if (upstairs()) exit(); else hall();
        });
    }
    /** SAVE THE RAT KING. He can slip, but nobody lets him fall. */
    function save(then) { cat.visible = true; rescue = {check:new Check({rounds:3,speed:.72,width:.2+.06*aimAssistAmount(),gentle:true}),lift:0,slip:0,tug:0,side:0,left:0,then}; document.body.classList.add('heist-film'); }
    function rescuing(dt) {
        const r = rescue, {check} = r; check.update(dt); if (check.misses > r.side) { r.side = check.misses; r.slip = 1; last.tug(false); bar.answer(false,t('palace.check.slip')); gameSfx.playStun(); gameSfx.playRatSqueak(); }
        r.slip = Math.max(0,r.slip-dt*1.1); r.tug = Math.max(0,r.tug-dt*2.6); r.lift = damp(r.lift,check.hits/check.rounds,9,dt); last.rescue(dt,time,r.lift,r.slip,r.side,r.tug); if (dt > 0) bar.show(check,t('palace.rescue.title'),'palace.rescue.key',pull());
        if (!check.result || (r.left += dt) < .7) return;
        bar.hide(); rescue = null; story.reach('rescued'); begin(); last.start('saved',() => { end(); r.then(); });
    }
    /** The key that pulls. */
    const pull = () => document.body.classList.contains('touch-ui') ? t('touch.pounce') : keys().pounce;
    /** Any of the three keys counts, and so does a tap. */
    function press() { if (paused || player.controlsBlocked) return; if (rescue) { if (rescue.check.press() === 'hit') { rescue.tug = 1; rescue.slip = 0; last.tug(true); bar.answer(true,t('palace.check.pull')); gameSfx.playSkillHit(rescue.check.hits); gameSfx.playClimb(); } } else if (duel?.check) duel.press(); }

    // --- everybody on stage ---
    /** He watches from his cushions, and he puts the cheese away when it gets serious. In his own duel he is down here. */
    function kings(dt) {
        const k = king(); if (!k) return;
        if (duel?.who === 'king') { const foe = duel.main, at = foe.move === 'crown' && foe.state === 'strike' ? duel.crownAt(foe) : null; room.cheese.visible = false; regent.draw(k,duel.phase === 'enter' ? {...foe,state:'set'} : foe,palaceFloor(foe),dt,time,at && {x:at.x,y:palaceFloor(at)+.42,z:at.z}); return; }
        // He sits in the chest and pulls levers.
        if (duel?.who === 'knight') { const foe = duel.main; if (k.staff) k.staff.visible = false; k.root.visible = true; k.root.scale.setScalar(.92); knight.seat(k.root.position); k.root.rotation.set(0,foe.yaw,0,'YXZ'); k.play(foe.state === 'reel' || foe.state === 'held' ? 'gasp' : foe.state === 'shake' ? 'point' : 'king'); if (dt > 0) k.update(dt,time); room.cheese.visible = false; return; }
        if (beaten) { k.root.visible = room.cheese.visible = false; return; }
        const near = Math.hypot(cat.position.x-SEAT.x,cat.position.z-SEAT.z) < 7, act = duel || near ? 'king' : 'eat';
        k.root.visible = true; if (k.crown) k.crown.visible = !story.allied; k.root.scale.setScalar(1.25); k.root.position.copy(SEAT); k.root.rotation.set(0,duel ? clamp(Math.atan2(duel.main.x-SEAT.x,duel.main.z-SEAT.z)*.6,-.5,.5) : 0,0); k.play(act); if (dt > 0) k.update(dt,time);
        room.cheese.visible = act === 'eat'; room.cheese.position.set(SEAT.x,SEAT.y+.46,SEAT.z+.36);
    }
    function guards(dt,real) {
        const mine = duel?.who === 'captain', giant = duel?.who === 'knight';
        room.cast.guards.forEach((a,i) => {
            if (!i && (giant || beaten)) { a.root.visible = false; return; } if (!i) { const foe = mine ? duel.main : duel ? REST : WATCH; captain.draw(a,mine && duel.phase === 'enter' && duel.phaseTime > 1.3 ? {...foe,state:'set'} : foe,palaceFloor(foe),dt,time); return; }
            const s = i === 1 ? -1 : 1; a.root.visible = true; a.root.position.set(s*2.6,0,11.5); a.root.rotation.y = -s*(Math.PI/2+.5); a.play('guard'); if (dt > 0) a.update(dt,time);
        });
        if (!duel) return; const foe = duel.main;
        if (giant) { knight.draw(foe,duel.part,dt,time); knight.arena(duel,dt,time,cat.position,rise);
            for (let i = 0; i < 2; i++) { const f = duel.thieves.find(q => q.slot === i), a = room.cast.squires[i]; if (!a) continue; if (!f) { a.root.visible = false; squad[i].cut(); continue; } squad[i].draw(a,{x:f.x,z:f.z,yaw:f.yaw,t:f.t,state:f.state === 'ko' ? 'ko' : f.state === 'lift' ? 'windup' : 'strike',move:'charge',reach:1,travel:.5},palaceFloor(f)+rise(f.x,f.z),dt,time); if (a.staff) a.staff.visible = false; }
            marks.draw(duel,foe,cat.position,palaceFloor,4,real,time); return; }
        const small = duel.squires;
        // Every squire keeps his body until he is gone.
        for (const [f,i] of places) if (!small.includes(f)) { places.delete(f); room.cast.squires[i].root.visible = false; }
        for (const f of small) { if (!places.has(f)) { const used = new Set(places.values()), i = room.cast.squires.findIndex((_,n) => !used.has(n)); if (i < 0) continue; places.set(f,i); squad[i].cut(); } const i = places.get(f); squad[i].draw(room.cast.squires[i],f,palaceFloor(f),dt,time); }
        marks.draw(duel,foe,cat.position,palaceFloor,mine ? 1.42 : 1.15,real,time);
        // The way of a thrust, a charge or the crown. It turns to gold when it ends at a wall.
        const runs = duel.phase === 'fight' && foe.state === 'shake' && !foe.bluff && !duel.radial(foe);
        if (runs) room.lane(foe,foe.yaw,Math.min(foe.reach,duel.wallAhead(foe).d+.4),duel.baited,.55+.3*(1-foe.t/foe.span)); else room.lane(null);
    }
    /** How far the camera can go back before a column or a wall is in the way. */
    function reach(x,y,z,far) {
        // During a fight it stays between the grates and below the chandeliers.
        const side = duel ? GRATES.x-.35 : HALL.x+.3, top = duel ? 5.25 : 7;
        for (let d = .4; d < far; d += .15) { const px = focus.x+x*d, py = focus.y+y*d, pz = focus.z+z*d; if (Math.abs(px) > side || pz > HALL.front+.25 || pz < HALL.back || py > top || COLUMNS.some(b => Math.abs(px-b.x) < b.w/2+.05 && Math.abs(pz-b.z) < b.d/2+.05)) return Math.max(.5,d-.2); }
        return far;
    }
    function view(dt) {
        const p = cat.position, foe = duel?.main; let far = 4.6, pitch = clamp(look.pitch,.16,1.05); want.set(p.x,palaceFloor(p)+.6,p.z);
        if (foe) {
            // While the squires run the cat stands in the middle, and there is more of the floor to see.
            const gap = Math.hypot(foe.x-p.x,foe.z-p.z), called = foe.state === 'call', done = duel.phase === 'cleared', share = done ? .6 : called ? .12 : .38; want.x = lerp(want.x,foe.x,share); want.z = lerp(want.z,foe.z,share); want.y -= .15;
            if (duel.who === 'knight') { far = foe.state === 'held' ? 4.6 : clamp(5.8+gap*.4,6.6,8.4); want.x = lerp(p.x,foe.x,foe.state === 'held' ? .7 : .48); want.z = lerp(p.z,foe.z,foe.state === 'held' ? .7 : .3); want.y = foe.state === 'held' ? 1.6 : 2.15; far *= Math.max(1,1.1/Math.max(.5,camera.aspect)); pitch = clamp(look.pitch,.2,1); }
            else far = (done ? 3.4 : called ? 7 : clamp(3.7+gap*.5,4.3,7.2))*Math.max(1,1.2/Math.max(.45,camera.aspect)); if (duel.who !== 'knight') pitch = done ? .35 : clamp(look.pitch+(called ? .22 : 0),.42,1.1);
        }
        const follow = cut ? 1 : 1-Math.exp(-dt*(duel ? 6.5 : 9)); focus.lerp(want,follow); arm = cut ? far : damp(arm,far,3.6,dt);
        const flat = Math.cos(pitch), x = Math.sin(look.yaw)*flat, y = Math.sin(pitch), z = Math.cos(look.yaw)*flat, d = reach(x,y,z,arm); eye.set(focus.x+x*d,focus.y+y*d,focus.z+z*d);
        // No room behind the cat: look down from higher up instead of standing on its back.
        if (duel) { lift = damp(lift,clamp((arm-d)*.75,0,2.6),5,dt); eye.y = Math.min(5.25,eye.y+lift); }
        cut = false; camera.position.copy(eye); camera.lookAt(focus);
        jolt = Math.max(0,jolt-dt*.9); if (jolt > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) { camera.rotateX(jolt*.13*Math.sin(time*77)); camera.rotateY(jolt*.1*Math.sin(time*61)); }
    }
    /** On the chest of the machine, with all claws in the core. */
    function climb(dt) {
        const {check} = duel; hud.element.classList.toggle('is-climbing',!!check); if (!check) { bar.hide(); return; }
        knight.core(cat.position); const a = duel.main.yaw; cat.position.y -= .15; cat.rotation.set(-1.05,a+Math.PI,.09*Math.sin(time*13),'YXZ'); cat.visible = true; if (dt > 0) bar.show(check,t('palace.climb.title'),'palace.climb.key',pull());
    }
    /** In through the doors, with the evening behind it. */
    function walkIn(dt) {
        walking = Math.max(0,walking-dt); const u = 1-walking/WALK_IN, open = ease(u,0,.3)*(1-ease(u,.72,.98)), z = lerp(14.6,9.6,u); cat.position.set(0,0,z); cat.rotation.set(0,Math.PI,0); stride?.step(time*11,u < .97 ? 1 : 0); room.pose(open); room.evening(open,cat.position);
        eye.set(lerp(1.7,1.1,u),lerp(.7,1.5,ease(u)),lerp(7.4,5.4,ease(u))); focus.set(0,.7,z-.4); camera.position.copy(eye); camera.lookAt(focus);
        if (!walking) { stride?.rest(); stride = null; room.pose(0); room.evening(0); put(0,9.6,Math.PI); }
    }

    // --- what the keys do ---
    const fighting = () => !!duel && !asking && duel.phase === 'fight', free = () => fighting() && !duel.check && !paused && !player.controlsBlocked, checking = () => !!rescue || !!duel?.check;
    /** Out of a fight from the settings. In the story the throne is still there for another try. */
    function giveUp() { if (!canGiveUp()) return false; if (rematch) settle(duel.who,false); else hall(); return true; }
    const canGiveUp = () => !!duel && !rescue && !asking && ['enter','fight'].includes(duel.phase);
    const action = () => asking || walking || showing() || duel || rescue ? '' : atDoor() ? 'exit' : atThrone() ? 'again' : '';
    const dodge = () => { if (free()) duel.dodge(cat.position,...moves.heading()); }, kick = () => { if (free()) duel.swipe(cat.position); };
    function pounce() {
        if (showing() || walking || !inside || asking) return; if (checking()) { press(); return; }
        if (duel) { if (free()) duel.pounce(cat.position); return; }
        if (idle <= 0 && atThrone()) { bubbles.say('king',t('palace.s.calm'+(1+Math.floor(time)%2)),v => v.copy(king().root.position).setY(SEAT.y+1.05),2.4); gameSfx.playRatSqueak(); idle = 2.6; }
    }
    window.addEventListener('mousedown',event => {
        if (event.button === 0 && inside && checking() && !document.body.classList.contains('touch-ui') && !event.target.closest?.('button,a,input,dialog,.settings,.palace-check')) { press(); return; }
        if (event.button !== 0 || !free() || document.body.classList.contains('touch-ui') || event.target.closest?.('button,a,input,dialog,.settings')) return;
        kick();
    });

    return {
        scene:room.scene,ready:Promise.all([room.ready,truth.ready]),warm:room.warm,enter,replay,pounce,giveUp,
        get canGiveUp() { return canGiveUp(); },
        get filming() { return !!showing(); },
        get hushed() { return truth.film.active&&['first','sealed','breakfast','know','bowl','silence'].includes(truth.film.shot); },
        get music() { return duel?.who === 'knight' ? 'knight' : duel ? 'royal' : rescue ? 'fight' : undefined; },
        get fighting() { return (!!duel || !!rescue) && !asking; },
        get canPounce() { return checking() || fighting() && !!duel.pounceTarget(cat.position); },
        get near() { return !!action(); },
        skip() { showing()?.film.skip(); },
        /** The skill key dodges. True while there is a fight, so that nothing else takes the key. */
        strike() { if (checking()) { press(); return true; } if (!duel) return false; dodge(); return true; },
        use() { if (checking()) { press(); return; } if (duel) { kick(); return; } const now = action(); if (now === 'exit') exit(); else if (now === 'again') step(); else pounce(); },
        /** Everything stops, whatever was going on. */
        leave() { if (rescue) { document.body.classList.remove('heist-film'); last.rested(); } for (const f of films) f.stop(); inside = asking = false; calmDown(); mood = earned = 0; room.mood(0); document.body.classList.remove('in-palace'); bubbles.clear(); prompt.hidden = true; room.court(null); room.pose(0); cat.rotation.set(0,cat.rotation.y,0); cat.visible = true; },
        frame(dt) {
            paused = !dt; const film = showing();
            if (film) { time += dt; film.frame(dt,time); knight.air(dt); room.update(time,dt,[cat]); if (showing()) return showing()===truth?truth.scene:room.scene; }
            if (rescue) { time += dt; rescuing(dt); knight.air(dt); prompt.hidden = true; room.update(time,dt,[cat]); return room.scene; }
            // A blow stops time for a moment, and a dodge in the last moment stretches it.
            const step = duel && dt > 0 ? Math.min(duel.scale(dt),.05) : dt; time += step; let turn = null;
            if (walking) walkIn(dt);
            else if (dt > 0 && duel && !asking) {
                duel.assist = aimAssistAmount(); duel.behind = look.yaw; duel.narrow = camera.aspect < .9; moves.assistLook(dt); moves.move(step); for (const e of duel.drain()) hear(e);
                if (quake && (quake.t += step) > 1.6) quake = null; turn = moves.pose(palaceFloor(cat.position)+(duel.check || duel.phase === 'lost' ? 0 : rise(cat.position.x,cat.position.z))); const cue = duel.who === 'knight' ? guide(dt) : ''; hud.update(dt,duel,!!duel.pounceTarget(cat.position),camera,cue);
            } else if (dt > 0 && !duel && !asking) { player.update(dt,[],look.yaw,[],[],[],[]); cat.rotation.set(0,player.headingYaw,0); keepInHall(cat.position); cat.position.y = palaceFloor(cat.position); idle -= dt; }
            if (duel?.who === 'knight') climb(dt); knight.air(step); if (dt > 0 || !duel) trail.draw(turn,cat.position,duel?.yaw ?? 0);
            mood = damp(mood,duel || asking && mood > .5 ? 1 : 0,1.8,dt); room.mood(mood); room.glow.position.set(cat.position.x,palaceFloor(cat.position)+2.3,cat.position.z+.8);
            kings(step); guards(step,dt); room.update(time,step,[cat]); if (!walking) view(dt); bubbles.update(dt,camera);
            const now = action(), line = now ? key()+'  '+t(now==='again'&&story.allied?'five.talk':now==='exit'&&upstairs()?'gate.exit':'palace.'+now) : ''; prompt.hidden = !line; prompt.disabled = !line; if (prompt.textContent !== line) prompt.textContent = line;
            if (duel?.over && !asking && dt > 0 && duel.phaseTime > (duel.phase === 'lost' ? 2 : rematch ? 1.8 : .55)) over();
            return room.scene;
        }
    };
}
