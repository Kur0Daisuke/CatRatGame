import * as T from 'three';
import {gameSfx} from '../systems/gameSfx.js';
import {t} from '../i18n/index.js';
import {createFilm} from './casinoFilm.js';
import {catStride} from './catStride.js';
import {kickPose} from './fightMoves.js';
import {SEAT} from './palaceRoom.js';
import {palaceFloor} from './throneRules.js';

const {lerp,clamp} = T.MathUtils, ease = (v,a = 0,b = 1) => T.MathUtils.smoothstep(v,a,b), mix = (a,b,u) => a.map((v,i) => lerp(v,b[i],u));
/** Between the Captain and the King, and after the King. Shots with their seconds. */
const SHOTS = {
    fall:[['last',2.4],['slip',2.4],['kick',1.5],['fly',1.4],['crash',2.6],['dust',2.4],['rise',3.6],['blade',3.2],['eyes',3.4]],
    // For a cat that has seen the Captain fall before.
    rise:[['rise',3.6],['blade',3.2],['eyes',3.4]],
    end:[['disarm',2.6],['well',3],['earned',4.4],['quake',3.8]]
};
/** Where the Captain lies afterwards, and where the King stands when he gets up. */
export const REST = {x:-1.35,z:-9.05,yaw:.55,state:'ko',t:9}, STAND = {x:.35,z:-7.9};
/** Where the King goes down on one knee. */
export const HIM = {x:.2,z:-4.6};

/** The turning point of the evening and its end. `room` lends the hall, `regent` moves the King once he has drawn his blade. */
export function createRoyalFilm({room,regent,player,camera}) {
    const cat = player.container, films = {}, cues = {}, during = {}, act = {}, cam = {}, eye = new T.Vector3(), aim = new T.Vector3(), now = {u:0,clock:0}, still = matchMedia('(prefers-reduced-motion: reduce)');
    let stride = null, seen = 0, shake = 0, time = 0;
    const film = createFilm({films,cues,during,text:id => t('palace.k.'+id)});
    for (const [id] of [...SHOTS.fall,...SHOTS.end]) during[id] = (u,dt,clock) => { now.u = u; now.clock = clock; act[id]?.(u,dt,clock); };
    const slide = (a,b,c,d,u) => { eye.fromArray(mix(a,b,u)); aim.fromArray(mix(c,d,u)); }, king = () => room.cast.king;
    const place = (x,z,yaw) => { cat.position.set(x,palaceFloor({x,z}),z); cat.rotation.set(0,yaw,0); cat.visible = true; };
    const captain = (dt,foe) => room.captain.draw(room.cast.guards[0],foe,foe.y ?? palaceFloor(foe),dt,time);
    const ruler = (dt,foe,at) => regent.draw(king(),foe,palaceFloor(foe),dt,time,at);
    /** The King as he was at court, somewhere in the hall. */
    function court(dt,x,y,z,yaw,move,lean = 0) { const k = king(); if (!k) return; regent.dress(k); k.root.visible = true; k.root.scale.setScalar(1.25); k.root.position.set(x,y,z); k.root.rotation.set(lean,yaw,0,'YXZ'); k.play(move); k.update(dt,time); room.cheese.visible = false; }
    const watch = dt => court(dt,SEAT.x,SEAT.y,SEAT.z,0,'king');

    // --- the last charge ---
    act.last = (u,dt,clock) => { room.mood(1); place(0,-.4,0); watch(dt); captain(dt,{x:.12,z:lerp(7.6,1.7,u*u*.6+u*.4),yaw:Math.PI,state:'strike',move:'charge',reach:1,travel:.5}); };
    cam.last = u => slide([1.05,.36,-1.75],[.95,.46,-1.6],[.1,.5,4],[.12,.5,2.6],ease(u)); cues.last = () => { gameSfx.ratshotWhistle(); room.captain.cut(); };
    // Half a step is enough. The point passes its whiskers.
    act.slip = (u,dt,clock) => { const s = ease(u,.28,.62); place(.82*s,-.4,-.25*s); cat.rotation.z = -.3*Math.sin(s*Math.PI); cat.position.y += .1*Math.sin(s*Math.PI); watch(dt); captain(dt*.35,{x:.05,z:lerp(2.5,-1.35,u),yaw:Math.PI,state:'strike',move:'charge',reach:1,travel:.5}); if (u > .3 && !seen) { seen = 1; gameSfx.playSkillHit(3); gameSfx.heistSound('swipe'); } };
    cam.slip = u => slide([3,.52,-.9],[2.7,.62,-1.35],[.1,.42,.4],[.35,.42,-.85],ease(u)); cues.slip = () => { seen = 0; };
    // Once around, with everything it has.
    act.kick = (u,dt,clock) => { const k = clamp(clock*.52,0,.62); place(.55,-.75,0); kickPose(cat,stride,k,Math.PI+.35,palaceFloor(cat.position)); watch(dt); const hit = ease(clock,.5,1.5); captain(dt*.3,{x:.05-.05*hit,z:-1.65-.85*hit,y:.35*hit,yaw:Math.PI,state:hit > 0 ? 'flung' : 'strike',move:'charge',reach:1,travel:.5}); if (clock > .48 && !seen) { seen = 1; shake = .3; gameSfx.heistSound('finalHit'); gameSfx.playMouseHit(); } };
    cam.kick = u => slide([2.7,.75,.6],[2.35,.62,.15],[.35,.45,-1.2],[.2,.5,-1.7],ease(u)); cues.kick = () => { seen = 0; };
    act.fly = (u,dt) => { place(.55,-.75,Math.PI); stride?.rest(); watch(dt); const v = u**.9; captain(dt,{x:0,z:lerp(-2.4,-9.1,v),y:.35+1.05*Math.sin(v*Math.PI*.8),yaw:Math.PI,state:'flung'}); };
    cam.fly = u => { const z = lerp(-2.4,-9.1,u**.9); slide([1.5,.85,.9],[1.9,1.5,-3.6],[0,.8,-3],[0,1.2,-9.4],ease(u)); aim.z = z; };
    // A chair for a giant, and what is left of it.
    act.crash = (u,dt,clock) => { place(.55,-.75,Math.PI); const v = clamp((clock-.12)/1.25,0,1); room.shatter(v); captain(dt,v < .02 ? {x:0,z:-9.2,y:1.1,yaw:Math.PI,state:'flung'} : {...REST,x:lerp(0,REST.x,ease(v,0,.5)),z:lerp(-9.35,REST.z,ease(v,0,.5)),y:palaceFloor(REST)+.8*(1-ease(v,0,.4)),state:v < .4 ? 'flung' : 'ko'});
        const j = clamp((clock-.2)/.9,0,1); court(dt,lerp(SEAT.x,STAND.x,ease(j)),lerp(SEAT.y,palaceFloor(STAND),j*j)+Math.sin(j*Math.PI)*.8,lerp(SEAT.z,STAND.z,ease(j)),0,j < 1 ? 'gasp' : 'king');
        if (clock > .12 && !seen) { seen = 1; shake = .42; gameSfx.heistSound('obstacleHit'); gameSfx.heistSound('groundHit'); for (const x of [-1,0,1]) room.burst(x,1.4,-9.4,20,1.4); } if (j >= 1 && seen < 2) { seen = 2; gameSfx.playLand(); } };
    cam.crash = u => slide([2.3,1.3,-4.2],[2.9,1.75,-3.5],[0,1.8,-10],[0,1.5,-9.8],ease(u,.1,1)); cues.crash = () => { seen = 0; };
    act.dust = (u,dt,clock) => { room.shatter(1); place(.2,-1.4,Math.PI); captain(dt,REST); court(dt,STAND.x,palaceFloor(STAND),STAND.z,lerp(-1.3,0,ease(u,.45,.9)),'king'); if (clock > .5 && !seen) { seen = 1; gameSfx.heistSound('groundHit'); } };
    cam.dust = u => slide([-3.1,.85,-6.1],[-2.5,.75,-5.7],[-1.1,.5,-9],[-.4,.6,-8.6],ease(u)); cues.dust = () => { seen = 0; };

    // --- the King gets up ---
    act.rise = (u,dt,clock) => { room.mood(1); room.shatter(1); place(.2,-1.4,Math.PI); captain(dt,REST); court(dt,STAND.x,palaceFloor(STAND),STAND.z,0,u < .5 ? 'king' : 'stand'); const off = clock > 2.1; if (king()?.cape) king().cape.visible = !off; room.cloak(off ? clamp((clock-2.1)/.9,0,1) : 0); if (off && !seen) { seen = 1; gameSfx.heistSound('swipe'); } };
    cam.rise = u => slide([1.35,.75,-5.5],[.95,.95,-6.05],[.3,.85,-7.9],[.32,.95,-7.9],ease(u)); cues.rise = () => { seen = 0; gameSfx.fightBell(1); };
    act.blade = (u,dt,clock) => { room.cloak(1); captain(dt,REST); if (clock < .7) { court(dt,STAND.x,palaceFloor(STAND),STAND.z,0,'stand'); if (king()?.cape) king().cape.visible = false; } else { if (!seen) { seen = 1; regent.cut(); gameSfx.playShield(); } ruler(dt,{x:STAND.x,z:STAND.z+.25*ease(clock,.7,3),yaw:0,state:clock < 1.2 ? 'stance' : 'prowl'}); } };
    cam.blade = u => slide([-1.1,.62,-6.1],[-.75,.5,-5.75],[.32,.62,-7.9],[.32,.5,-7.5],ease(u)); cues.blade = () => { seen = 0; };
    act.eyes = (u,dt) => { place(0,lerp(-1.4,.2,ease(u,0,.7)),Math.PI); captain(dt,REST); ruler(dt,{x:lerp(.35,0,ease(u,0,.6)),z:lerp(-7.65,-5.4,ease(u,0,.6)),yaw:0,state:u < .6 ? 'prowl' : 'set'}); };
    cam.eyes = u => slide([4.6,.62,-3.6],[4.7,.95,-2.7],[0,.45,-3.8],[0,.45,-2.7],ease(u)); cues.eyes = () => gameSfx.fightBell(2);

    // --- after the last blow ---
    const STUCK = [2.5,.42,-3.4];
    act.disarm = (u,dt,clock) => { place(.1,-2.9,Math.PI); captain(dt,REST); const k = clamp(clock*.6,0,.95); if (k < .9) kickPose(cat,stride,k,Math.PI,0); else stride?.rest(); ruler(dt,{...HIM,yaw:0,state:'ko',t:1,armed:clock < .42}); const v = clamp((clock-.42)/1.35,0,1); room.sword(v > 0 ? [lerp(HIM.x,STUCK[0],v),lerp(.4,STUCK[1],v)+Math.sin(v*Math.PI)*2.3,lerp(HIM.z+.4,STUCK[2],v)] : null,v < 1 ? v*22 : 0,v >= 1); if (clock > .42 && !seen) { seen = 1; shake = .2; gameSfx.heistSound('finalHit'); gameSfx.playShield(); } if (v >= 1 && seen < 2) { seen = 2; shake = .06; gameSfx.playPounceLand(); } };
    cam.disarm = u => slide([3.6,.9,-1.6],[3.9,1.1,-1.9],[.3,.6,-3.9],[1.5,.7,-3.6],ease(u,.15,.8)); cues.disarm = () => { seen = 0; regent.cut(); };
    const beaten = (dt,crowned) => { captain(dt,REST); room.sword(STUCK,0,true); ruler(dt,{...HIM,yaw:0,state:'ko',t:9,armed:false,crowned}); };
    act.well = (u,dt) => { place(.1,-2.4,Math.PI); beaten(dt,false); room.fallenCrown([.75,.02,-4.05]); };
    cam.well = u => slide([1.5,.3,-3],[1.25,.42,-3.15],[.55,.16,-4.2],[.3,.38,-4.5],ease(u,.2,.95)); cues.well = () => gameSfx.fightBell(1);
    act.earned = (u,dt) => { place(.1,-2.4,Math.PI); beaten(dt,false); room.fallenCrown([.75,.02,-4.05]); };
    cam.earned = u => slide([-.95,.42,-3.35],[-.55,.5,-3.6],[.2,.42,-4.55],[.2,.46,-4.55],ease(u));
    // Something very large turns over in its sleep.
    act.quake = (u,dt,clock) => { place(.1,lerp(-2.4,-1.4,ease(u,.1,.5)),Math.PI); beaten(dt,false); room.fallenCrown([.75,.02,-4.05]); room.crack(ease(u,.12,.8)); room.shake(.9); shake = Math.max(shake,.07+.16*u); if (clock > seen*.45) { seen++; room.burst((seen%3-1)*2,.1,-6.8-seen%2*1.4,9,1); gameSfx.heistSound(seen%2 ? 'groundHit' : 'obstacleHit'); } };
    cam.quake = u => slide([.3,1.15,1.2],[.1,2.5,3],[0,.7,-6],[0,1.7,-9],ease(u)); cues.quake = () => { seen = 1; };

    function rest() { stride?.rest(); stride = null; cat.rotation.set(0,cat.rotation.y,0); }
    return {
        film,
        start(which,done) { seen = 0; shake = 0; stride = catStride(player.catModel); room.captain.cut(); regent.cut(); films.now = SHOTS[which].map(([id,s]) => [id,s,[0,0,0],[0,0,0],[0,0,0],[0,0,0]]); film.start('now',() => { rest(); done(); }); },
        stop() { if (film.active) { film.stop(); rest(); } },
        frame(dt,clock) {
            time = clock; const id = film.shot; film.frame(dt,eye,aim,camera.aspect); if (!film.active) return;
            // A cut: everybody is in place on the very first frame.
            if (film.shot !== id) { room.captain.cut(); if (film.shot !== 'eyes') regent.cut(); during[film.shot](0,0,0); }
            room.glow.position.set(cat.position.x+.7,cat.position.y+1.7,cat.position.z-.5); cam[film.shot]?.(now.u,now.clock); shake = Math.max(0,shake-dt*.3);
            const wide = Math.max(1,1.25/camera.aspect); if (wide > 1) eye.sub(aim).multiplyScalar(wide).add(aim);
            if (!still.matches) { eye.x += .012*Math.sin(clock*1.7)+shake*.5*Math.sin(clock*61); eye.y += .012*Math.sin(clock*2.3+1)+shake*.5*Math.sin(clock*53+2); }
            camera.position.copy(eye); camera.lookAt(aim);
        }
    };
}
