import * as T from 'three';
import {t} from '../i18n/index.js';
import {aimAssistAmount} from '../core/aimAssist.js';
import {gameSfx} from '../systems/gameSfx.js';
import {unlockedAchievementIds,totalCatches} from '../systems/achievements.js';
import {createFightHud} from '../ui/fightHud.js';
import {createSpeechBubbles} from '../ui/speechBubbles.js';
import '../styles/palace.css';
import {createFightMarks} from './fightMarks.js';
import {createFightMoves,createKickTrail,fightSound} from './fightMoves.js';
import {jackpotKey} from './kingdomPeople.js';
import {createPalaceFilm} from './palaceFilm.js';
import {SEAT,buildPalace} from './palaceRoom.js';
import {raceCareer} from './racingRules.js';
import {COLUMNS,GRATES,HALL,RoyalDuel,charges,keepInHall,palaceFloor,palaceRecord} from './throneRules.js';
import {equippedHatId} from './wardrobe.js';

const {damp,lerp,clamp} = T.MathUtils;
/** Where the Captain stands guard when nobody fights him. */
const WATCH = {x:2.5,z:-6.4,yaw:-.35,state:'watch'};
let filmSeen = false;

/** The inside of the palace: the film, a walk through the hall and the fight with the Captain of the guard. */
export function createPalace({player,camera,look,prompt,begin,end,key,keys,ask,exit}) {
    let storage; try { storage = localStorage; } catch { /* session only */ }
    const room = buildPalace(), {captain} = room, cat = player.container, record = palaceRecord(storage), read = id => { try { return storage?.getItem(id); } catch { return null; } };
    const film = createPalaceFilm({room,player,camera,keys,list:() => {
        const {wins,cups} = raceCareer();
        return charges({catches:totalCatches(),chips:Number(read('lucky-whisker-best')) || 0,hat:equippedHatId(),cups:cups[0]+cups[1],raceWins:wins.flat().length,jackpot:read(jackpotKey) === '1',deeds:unlockedAchievementIds()});
    }});
    // The arena's own screen: hearts, stamina, his health and the keys.
    const hud = createFightHud({skip() {}}), marks = createFightMarks(room.scene), trail = createKickTrail(room.scene); hud.element.classList.add('palace-hud');
    const talk = document.createElement('div'); talk.className = 'kingdom-talk'; document.body.append(talk); const bubbles = createSpeechBubbles(talk);
    const focus = new T.Vector3(), eye = new T.Vector3(), want = new T.Vector3();
    let inside = false, duel = null, moves = null, time = 0, arm = 4.5, cut = true, mood = 0, idle = 0, asking = false, warned = false, paused = false, jolt = 0, lift = 0;
    const king = () => room.cast.king, atDoor = () => cat.position.z > 10.9 && Math.abs(cat.position.x) < 2.2, atThrone = () => cat.position.z < -5.6 && Math.abs(cat.position.x) < 3;
    function put(x,z,yaw) { cat.position.set(x,palaceFloor({x,z}),z); cat.rotation.set(0,yaw,0); player.headingYaw = yaw; look.yaw = 0; look.pitch = .34; cut = true; }

    function enter() {
        inside = true; room.scene.add(cat); document.body.classList.add('in-palace'); duel = null; idle = 2; mood = 0; captain.cut();
        put(0,10.2,Math.PI);
        if (!filmSeen && !record.won) audience();
    }
    function audience() {
        room.glow.position.set(0,4.6,-7); bubbles.clear();
        if (filmSeen) { fight(); return; }
        filmSeen = true; prompt.hidden = true; begin(); film.start(() => { fight(); end(); });
    }
    function fight() {
        put(0,1.2,Math.PI); look.pitch = .62; mood = 1; warned = false; captain.cut();
        duel = new RoyalDuel(cat.position); duel.yaw = Math.PI; moves = createFightMoves({player,look,game:duel});
        hud.special({kicker:t('palace.title'),name:t('palace.captain'),line:t('palace.captain.line'),note:'',tip:t('palace.captain.tip')});
        gameSfx.fightBell(1);
    }
    function calmDown() { moves?.rest(); duel = moves = null; hud.hide(); marks.hide(); trail.draw(null); room.lane(null); }
    function hear(e) {
        const {type,x,z} = e, y = palaceFloor({x,z}); 
        // The arena laughs at a loser and counts him out. Nobody does that here.
        if (type === 'lost') gameSfx.tutorialSound('fail'); else if (type === 'ko') gameSfx.heistSound('finalHit'); else { fightSound(e); hud.event(e,duel); }
        if (type === 'hit') { marks.flash(x,y,z,e.strong ? 0xffd05a : 0xfff0d2,e.strong ? 1.7 : .95); jolt = Math.max(jolt,e.strong ? .16 : .05); }
        else if (type === 'hurt') { marks.flash(x,y,z,0xff3b28,1.4); jolt = .22; gameSfx.playMeow(); }
        else if (type === 'perfect') marks.flash(x,y,z,0x8be9ff,2.2);
        else if (type === 'lunge' && e.move === 'slam') { room.burst(x,y+.1,z,20,1); jolt = .24; }
        else if (type === 'shake' && duel.captain.move === 'charge' && !warned) { warned = true; hud.note(t('palace.captain.charge')); }
        else if (type === 'crash') { const a = duel.captain.yaw; room.burst(x+Math.sin(a)*.6,y+.7,z+Math.cos(a)*.6,34,1.2); room.shake(e.what === 'throne' ? 1 : .15); jolt = .34; }
        else if (type === 'stage') { hud.note(t('palace.captain.stage'+e.n)); room.burst(x,y+.1,z,16,.9); gameSfx.heistSound('groundHit'); jolt = .2; }
        else if (type === 'cleared') { record.win(); hud.note(t('palace.captain.yield')); }
    }
    function over() {
        const result = duel.phase === 'lost' ? 'lost' : 'won'; asking = true; moves.rest(); hud.hide(); marks.hide(); room.lane(null);
        ask(result,pick => { asking = false; calmDown(); if (!inside) return; if (pick === 'again') fight(); else if (pick === 'leave') exit(); else { captain.cut(); put(0,result === 'lost' ? 8.6 : -3,Math.PI); idle = 1.5; } });
    }

    // --- everybody on stage ---
    /** The King does not take part. He watches from his cushions, and he puts the cheese away when it gets serious. */
    function kings(dt) {
        const k = king(); if (!k) return; const near = Math.hypot(cat.position.x-SEAT.x,cat.position.z-SEAT.z) < 7, act = duel || near ? 'king' : 'eat';
        k.root.visible = true; k.root.position.copy(SEAT); k.root.rotation.set(0,duel ? clamp(Math.atan2(duel.captain.x-SEAT.x,duel.captain.z-SEAT.z)*.6,-.5,.5) : 0,0); k.play(act); if (dt > 0) k.update(dt,time);
        room.cheese.visible = act === 'eat'; room.cheese.position.set(SEAT.x,SEAT.y+.46,SEAT.z+.36);
    }
    function guards(dt,real) {
        room.cast.guards.forEach((a,i) => {
            if (!i) { const foe = duel?.captain ?? WATCH; captain.draw(a,duel && duel.phase === 'enter' && duel.phaseTime > 1.3 ? {...foe,state:'set'} : foe,palaceFloor(foe),dt,time); return; }
            const s = i === 1 ? -1 : 1; a.root.visible = true; a.root.position.set(s*2.6,0,11.5); a.root.rotation.y = -s*(Math.PI/2+.5); a.play('guard'); if (dt > 0) a.update(dt,time);
        });
        if (!duel) return; const foe = duel.captain;
        marks.draw(duel,foe,cat.position,palaceFloor,1.42,real,time);
        // The way of a thrust or a charge. It turns to gold when it ends at a wall.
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
        const p = cat.position, foe = duel?.captain; let far = 4.6, pitch = clamp(look.pitch,.16,1.05); want.set(p.x,palaceFloor(p)+.6,p.z);
        if (foe) {
            const gap = Math.hypot(foe.x-p.x,foe.z-p.z), done = duel.phase === 'cleared', share = done ? .75 : .38; want.x = lerp(want.x,foe.x,share); want.z = lerp(want.z,foe.z,share); want.y -= .15;
            far = (done ? 3.1 : clamp(3.7+gap*.5,4.3,7.2))*Math.max(1,1.2/Math.max(.45,camera.aspect)); pitch = done ? .3 : clamp(look.pitch,.42,1.1);
        }
        const follow = cut ? 1 : 1-Math.exp(-dt*(duel ? 6.5 : 9)); focus.lerp(want,follow); arm = cut ? far : damp(arm,far,3.6,dt);
        const flat = Math.cos(pitch), x = Math.sin(look.yaw)*flat, y = Math.sin(pitch), z = Math.cos(look.yaw)*flat, d = reach(x,y,z,arm); eye.set(focus.x+x*d,focus.y+y*d,focus.z+z*d);
        // No room behind the cat: look down from higher up instead of standing on its back.
        if (duel) { lift = damp(lift,clamp((arm-d)*.75,0,2.6),5,dt); eye.y = Math.min(5.25,eye.y+lift); }
        cut = false; camera.position.copy(eye); camera.lookAt(focus);
        jolt = Math.max(0,jolt-dt*.9); if (jolt > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) { camera.rotateX(jolt*.13*Math.sin(time*77)); camera.rotateY(jolt*.1*Math.sin(time*61)); }
    }

    // --- what the keys do ---
    const fighting = () => !!duel && !asking && duel.phase === 'fight', free = () => fighting() && !paused && !player.controlsBlocked;
    const action = () => asking || film.film.active || duel ? '' : atDoor() ? 'exit' : atThrone() ? 'again' : '';
    const dodge = () => { if (free()) duel.dodge(cat.position,...moves.heading()); }, kick = () => { if (free()) duel.swipe(cat.position); };
    function pounce() {
        if (film.film.active || !inside || asking) return;
        if (duel) { if (free()) duel.pounce(cat.position); return; }
        if (idle <= 0 && atThrone()) { bubbles.say('king',t('palace.s.calm'+(1+Math.floor(time)%2)),v => v.copy(king().root.position).setY(SEAT.y+1.05),2.4); gameSfx.playRatSqueak(); idle = 2.6; }
    }
    window.addEventListener('mousedown',event => {
        if (event.button !== 0 || !free() || document.body.classList.contains('touch-ui') || event.target.closest?.('button,a,input,dialog,.settings')) return;
        kick();
    });

    return {
        scene:room.scene,ready:room.ready,warm:room.warm,enter,pounce,
        get filming() { return film.film.active; },
        get fighting() { return !!duel && !asking; },
        get canPounce() { return fighting() && !!duel.pounceTarget(cat.position); },
        get near() { return !!action(); },
        skip() { film.film.skip(); },
        /** The skill key dodges. True while there is a fight, so that nothing else takes the key. */
        strike() { if (!duel) return false; dodge(); return true; },
        use() { if (duel) { kick(); return; } const now = action(); if (now === 'exit') exit(); else if (now === 'again') audience(); else pounce(); },
        /** Everything stops, whatever was going on. */
        leave() { film.stop(); inside = asking = false; calmDown(); mood = 0; room.mood(0); document.body.classList.remove('in-palace'); bubbles.clear(); prompt.hidden = true; room.court(null); room.pose(0); cat.rotation.z = 0; cat.visible = true; },
        frame(dt) {
            paused = !dt;
            if (film.film.active) { time += dt; film.frame(dt,time); room.update(time,dt,[cat]); if (film.film.active) return room.scene; }
            // A blow stops time for a moment, and a dodge in the last moment stretches it.
            const step = duel && dt > 0 ? Math.min(duel.scale(dt),.05) : dt; time += step; let turn = null;
            if (dt > 0 && duel && !asking) {
                duel.assist = aimAssistAmount(); moves.assistLook(dt); moves.move(step); for (const e of duel.drain()) hear(e);
                turn = moves.pose(palaceFloor(cat.position)); hud.update(dt,duel,!!duel.pounceTarget(cat.position),camera);
            } else if (dt > 0 && !duel) { player.update(dt,[],look.yaw,[],[],[],[]); cat.rotation.set(0,player.headingYaw,0); keepInHall(cat.position); cat.position.y = palaceFloor(cat.position); idle -= dt; }
            if (dt > 0 || !duel) trail.draw(turn,cat.position,duel?.yaw ?? 0);
            mood = damp(mood,duel ? 1 : 0,1.8,dt); room.mood(mood); room.glow.position.set(cat.position.x,palaceFloor(cat.position)+2.3,cat.position.z+.8);
            kings(step); guards(step,dt); room.update(time,step,[cat]); view(dt); bubbles.update(dt,camera);
            const now = action(), line = now ? key()+'  '+t('palace.'+now) : ''; prompt.hidden = !line; prompt.disabled = !line; if (prompt.textContent !== line) prompt.textContent = line;
            if (duel?.over && !asking && dt > 0 && duel.phaseTime > (duel.phase === 'lost' ? 2 : 2.6)) over();
            return room.scene;
        }
    };
}
