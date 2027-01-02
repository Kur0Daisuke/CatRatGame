import * as T from 'three';
import {sampleTerrainHeight as floor} from '../core/collision.js';
import {gameSfx} from '../systems/gameSfx.js';
import {createFilm} from './casinoFilm.js';
import {catStride} from './catStride.js';
import {poseOf} from './squadMoves.js';
import {HOME} from './colossusRules.js';
import {COLLECTOR_SHOTS,collectorFilm} from './collectorFilm.js';
import {FINALE_SHOTS,finaleFilm} from './finaleFilm.js';

const {lerp,clamp} = T.MathUtils,ease = (v,a = 0,b = 1) => T.MathUtils.smoothstep(v,a,b),mix = (a,b,u) => a.map((v,i) => lerp(v,b[i],u)),{sin,cos,PI,max,abs} = Math;
/** The night it begins, and what comes over the fence once the guns work. Shots with their seconds. */
const SHOTS = {
    opening:[['rumble',2.8],['quiet',2.4],['here',2.6],['many',2],['all',4.8],['whistle',2.6],['impact',1.9],['gunner',2.7],['driver',1.9],['drive',2.4],['squad',3.2],['orders',3.6]],
    held:[['hot',2.4],['volley',3.4],['cheer',3],['nickname',2.9],['tremble',2.4],['foot',2.3],['colossus',5],['plan',4]],
    fallen:[['stagger',2.6],['topple',3.6],['boots',2.6],['bigger',2.6],['never',2.2],['joy',3],['rings',5]],
    ...COLLECTOR_SHOTS,
    ...FINALE_SHOTS
};
/** Films that take place in the yard. Everything is measured from the Royal Gate, with +z towards the lawn. */
export function createInvasionFilm({field,local,player,dog,camera,text,home,layout,scene,finale,blue,portal,dawn}) {
    const cat = player.container,films = {},cues = {},during = {},act = {},cam = {},eye = new T.Vector3(),aim = new T.Vector3(),now = {u:0,clock:0},still = matchMedia('(prefers-reduced-motion: reduce)');
    let stride = null,seen = 0,shake = 0,time = 0;
    const film = createFilm({films,cues,during,text}),{fx,king,scout,squad,families,tank,guns,colossus} = field;
    for (const [id] of Object.values(SHOTS).flat()) during[id] = (u,dt,clock) => { now.u = u; now.clock = clock; act[id]?.(u,dt,clock); };
    const L = (x,z) => local(x,0,z),slide = (a,b,c,d,u) => { eye.copy(local(...mix(a,b,u))); aim.copy(local(...mix(c,d,u))); };
    /** The gate looks down +z, and so does everybody with a turn of 0. */
    const north = (() => { const a = L(0,0),b = L(0,1); return Math.atan2(b.x-a.x,b.z-a.z); })();
    const put = (a,x,z,turn = 0,move = null,h = 0) => { field.pose(a,L(x,z),h,north+turn); if (move) a.play(move); };
    function place(x,z,turn = 0,dt = 0,pace = 0) { const p = L(x,z); cat.visible = true; cat.position.set(p.x,floor(p.x,p.z),p.z); cat.rotation.set(0,north+turn,0); if (stride) { stride.phase = (stride.phase ?? 0)+dt*13*pace; stride.step(stride.phase,pace ? 1 : 0); } }
    /** One of the squad in a stance of the ring. `u` is how far it has come. */
    const stance = (a,act,u = 0,moving = 0) => a.play(poseOf({kind:a.kind,id:1,act,t:1-u,span:1,side:1,moving,look:0}));
    const hound = (x,z,turn = 0,dt = 0,go = false) => { field.pose(dog.container,L(x,z),0,north+turn); field.bob(dt,go); };
    const engine = (z,dt,roll,x = 2.5,turn = 0) => { field.pose(tank.root,L(x,z),0,north+turn); for (const {group} of tank.wheels) group.rotation.x += dt*roll*3; tank.turret.rotation.y = .12*sin(time*.9); tank.body.position.y = roll ? .02*abs(sin(time*24)) : 0; if (roll && dt > 0 && Math.random() < .5) { const p = L(x-.3,z-1); fx.puff(p.x,floor(p.x,p.z)+.35,p.z,0x4a4640,.8,1,.7,.4); } };
    /** How red the night is and how low the ship, for whoever paints the sky. */
    const mood = {red:0,low:0,branch:'footage',day:0,get time() { return time; }},base = o => { field.low = mood.low; field.hide(); field.sky(time,now.dt,o); for (const c of field.camp) c.visible = true; };
    const jolt = v => { shake = max(shake,v); };

    // --- the opening ---
    // Out of the stairs, as fast as four paws go. Something is coming down behind them.
    act.rumble = (u,dt,clock) => {
        base({fall:1,on:0,wind:.05,war:false}); const run = v => lerp(-1.6,5.6,clamp(v/1.9,0,1)); hound(-3.4,7,PI*.95,dt);
        const c = run(clock-.2),k = run(clock-.55),s = run(clock-.95); if (c > -1.5) place(-.35,max(.2,c),0,dt,c < 5.5 ? 1 : 0); else cat.visible = false; if (k > -1.5) put(king,.5,max(.1,k),0,k < 5.5 ? 'trot' : 'guard'); if (s > -1.5) put(scout,-.1,max(0,s),0,s < 5.5 ? 'trot' : 'listen'); field.hold(false);
        if (clock > seen*.34) { seen++; jolt(.11); const p = L((seen%3-1)*.8,.6); fx.puff(p.x,floor(p.x,p.z)+1.4,p.z,0x8a7a66,1.3,1.2,-.5,.5); fx.chips(p.x,floor(p.x,p.z)+2.2,p.z,0x9a8468,8,1.4,{long:1,big:.06}); if (seen%2) gameSfx.heistSound('groundHit'); }
    };
    cam.rumble = u => slide([1.7,.45,7.6],[1.1,.4,8.3],[0,1.1,1],[0,.45,4.5],ease(u,.1,.9));
    // Not a cricket.
    act.quiet = (u,dt) => { base({fall:1,on:0,wind:.25,war:false}); place(-.45,5.6); put(king,.6,5.5,0,'guard'); field.hold(false); put(scout,-1.5,5,.2,'listen'); hound(-3.2,6.6,.3,dt); };
    cam.quiet = u => slide([.3,.52,3.1],[.2,.6,3.6],[0,.75,8],[0,1.1,10],ease(u)); cues.quiet = () => {};
    act.here = (u,dt) => { base({fall:1-.12*u,on:0,wind:1,war:false}); place(-.45,5.6,.1); put(king,.6,5.5,-.12,u > .35 ? 'admire' : 'guard'); field.hold(false); hound(-3.2,6.6,.3,dt); jolt(.012); };
    cam.here = u => slide([-.5,.62,7.2],[-.2,.55,6.95],[.62,.72,5.5],[.6,.78,5.5],ease(u)); cues.here = () => gameSfx.harvesterCue('arrival');
    act.many = () => { base({fall:.86,on:.15,wind:1.2,war:false}); place(-.45,5.6,.12); cat.rotation.x = -.16; put(king,.75,5.2,0,'admire'); jolt(.015); };
    cam.many = u => slide([-.75,.2,6.75],[-.66,.22,6.55],[-.45,.33,5.7],[-.45,.36,5.7],ease(u)); cues.many = () => gameSfx.playMeow();
    // Down through the clouds, and one light after the other goes on.
    act.all = (u,dt,clock) => { const f = 1-ease(clock,.1,3.6); base({fall:f*.86,on:clamp((clock-1.4)/2.4,0,1),wind:1.5,war:false}); place(-.45,5.6,0); put(king,.6,5.5,0,'admire'); field.hold(false); put(scout,-1.5,5,.2,'gasp'); hound(-3.2,6.6,.2,dt); jolt(.02+.03*(1-f)); if (clock > 1.4+seen*.34 && seen < 7) { seen++; gameSfx.harvesterCue(seen === 1 ? 'scan' : 'shock'); } };
    cam.all = u => slide([.15,.34,2.5],[.15,.3,2.2],[0,3,12],[0,13,22],ease(u,0,.75)); cues.all = () => { seen = 0; gameSfx.playUfoEnter(); };
    act.whistle = (u,dt,clock) => {
        base({on:1,wind:1}); place(-1.1,7.4,.2); put(king,.9,5.7,0,'guard'); field.hold(false); const go = ease(clock,.2,1.5); put(scout,lerp(-3.2,-.35,go),lerp(6.4,9,go),go < 1 ? .9 : .1,go < 1 ? 'trot' : 'point'); const f = families[1]; put(f.mother,.95,12.2,PI,'gasp'); put(f.child,1.5,12.5,PI,'gasp'); hound(-3.2,6.6,.3,dt);
        ring(1.1,12.3,u);
    };
    cam.whistle = u => slide([-2.3,.9,6.6],[-1.7,.8,7.1],[.1,.6,10.5],[.6,.4,11.6],ease(u)); cues.whistle = () => gameSfx.ratshotWhistle();
    // The scout gets the two of them out of the circle. Then the lawn opens.
    act.impact = (u,dt,clock) => {
        base({on:1,wind:1.5,rock:.1}); place(-1.1,7.4,.2); put(king,.9,5.7,0,clock > .5 ? 'gasp' : 'guard'); const go = ease(clock,0,.55),f = families[1],hit = clock > .62; put(scout,lerp(-.35,-1.7,go),lerp(9,9.6,go),PI*1.2,go < 1 ? 'trot' : 'scared'); put(f.mother,lerp(.95,-2.2,go),lerp(12.2,10,go),PI*1.25,go < 1 ? 'trot' : 'scared'); put(f.child,lerp(1.5,-1.4,go),lerp(12.5,10.6,go),PI*1.25,go < 1 ? 'trot' : 'scared'); if (!hit) ring(1.1,12.3,1); hound(-3.2,6.6,.3,dt);
        const p = L(1.1,12.3),y = floor(p.x,p.z); if (hit && dt > 0 && clock < .95) fx.bolt(new T.Vector3(p.x,y+34,p.z),new T.Vector3(p.x,y,p.z),0xff9a6a,.9,.1); if (hit && !seen) { seen = 1; shake = .42; fx.boom(p.x,y,p.z,2.3,0xff8a4a); fx.boom(p.x,y+.4,p.z,1.2,0xffd58a); fx.burn(p.x,p.z,3); fx.flare(p.x,y+1.4,p.z,0xff7a3a,13,.7); fx.flare(p.x,y+1,p.z,0xffe0a0,8,.4); fx.wave(p.x,y,p.z,0xffc08a,5.5,.7); fx.chips(p.x,y+.3,p.z,0x5a4028,46,9,{long:1,big:.11,lift:1.3}); for (let i = 0;i < 7;i++) fx.puff(p.x,y+.5+i*.5,p.z,i < 4 ? 0xb0572a : 0x3a3436,3.2,1.9+i*.12,2.2,.75); gameSfx.heistSound('obstacleHit'); gameSfx.harvesterCue('boom'); } if (hit && dt > 0 && Math.random() < .5) fx.puff(p.x,y+.4,p.z,0x3a3436,2.4,2,1.6,.5);
    };
    cam.impact = u => slide([-2.6,.55,6.2],[-2.9,.6,5.8],[.6,1,11.5],[.6,1.4,11.5],ease(u,0,.4)); cues.impact = () => { seen = 0; };
    act.gunner = (u,dt,clock) => { base({on:1}); const z = lerp(1.6,6,ease(clock,0,2.3)); engine(z,dt,clock < 2.3 ? 1.6 : 0,1.2); place(-1.6,6.2,.7); put(king,-.9,4.6,.5,'point'); field.hold(false); tank.hatch.rotation.x = -.5*ease(clock,.4,.9); tank.barrel.rotation.x = .22*ease(clock,1,1.6); const p = L(1.2,1); if (dt > 0 && clock < 1.2) fx.puff(p.x,floor(p.x,p.z)+.6,p.z,0x7a6a58,1.7,1.3,.5,.45); jolt(.02); };
    cam.gunner = u => slide([3.6,.55,9.4],[2.9,.7,10.1],[1.1,.8,3.6],[1.2,.8,6.2],ease(u)); cues.gunner = () => { gameSfx.heistSound('groundHit'); gameSfx.playRatSqueak(); };
    act.driver = (u,dt) => { base({on:1}); engine(6,dt,0,1.2); tank.body.position.y = .012*sin(time*31); tank.turret.rotation.y = .35*sin(time*2.2); tank.hatch.rotation.x = -.5-.12*sin(time*9); };
    cam.driver = u => slide([.45,.75,8.7],[.6,.72,8.35],[1.15,.62,6.6],[1.18,.62,6.6],ease(u)); cues.driver = () => gameSfx.playRatSqueak();
    act.drive = (u,dt,clock) => { base({on:1}); const go = clamp((clock-.35)/2,0,1),z = 6+go*go*9; engine(z,dt,clock > .35 ? 5 : 0,1.2); tank.body.rotation.x = -.07*ease(clock,.3,.5)*(1-go); place(-1.6,6.4,.4); put(king,-.9,5.2,.2,'gasp'); squad.forEach((a,i) => { put(a,3+i*.7,lerp(3.4,14,go)-i*.9,0); stance(a,'ready',0,5); }); jolt(.05*go); };
    cam.drive = u => slide([-.5,.32,10.6],[-.4,.36,10.7],[1.1,.8,6.6],[1.4,.9,14],ease(u,.25,.95)); cues.drive = () => { gameSfx.playRatSqueak(); gameSfx.heistSound('groundHit'); };
    // You know them. Every one of them has lost to you.
    act.squad = (u,dt,clock) => {
        base({on:1,wind:.8}); cat.visible = false; put(king,2.6,3.2,-.3,'guard'); field.hold(false); const spots = [[-1.75,6.4,.24],[-.7,5.5,.1],[.75,5.5,-.08],[1.85,6.3,-.24]]; squad.forEach((a,i) => { const [x,z,t] = spots[i],on = clock-.25-i*.5,big = a.kind === 'tank' || a.kind === 'champion'; put(a,x,z,t,null,a.kind === 'boxer' && on > 0 ? .05*abs(sin(clock*9)) : 0); if (on > 0 && on < .85) stance(a,a.kind === 'boxer' ? 'combo' : a.kind === 'ninja' ? 'star' : big ? 'pound' : 'cheer',on/.85); else stance(a,on > .85 && big ? 'cheer' : 'ready'); });
        if (clock > .55+seen*.5 && seen < 4) { const [x,z] = spots[seen],p = L(x,z+.6),y = floor(p.x,p.z); if (seen > 1) { fx.wave(p.x,y,p.z,0xffc08a,3,.45); fx.puff(p.x,y+.1,p.z,0x7a6a50,1.2,.9,.4,.5); jolt(.13); gameSfx.heistSound('groundHit'); } else gameSfx.heistSound('swipe'); seen++; }
    };
    cam.squad = u => slide([-1,.34,8.5],[1.3,.4,8.3],[-.45,.42,6],[.45,.44,6],ease(u,.05,.95)); cues.squad = () => { seen = 0; gameSfx.fightBell(1); };
    // He draws, and everybody he has left runs past him.
    act.orders = (u,dt,clock) => {
        base({on:1,wind:.8}); tank.body.rotation.x = 0; engine(7.6,0,0,5.6,-.1); place(-1.05,6.4,.12); const up = clock > .7; put(king,.15,6.1,0,up ? 'salute' : 'guard'); field.hold(up); squad.forEach((a,i) => { const z = lerp(2.5-i*.9,15,clamp((clock-.9)/2.4,0,1)); put(a,[-2.7,1.5,3.2,2.4][i],z,0); stance(a,'ready',0,clock > .9 ? 5 : 0); }); put(scout,-2,7.8,.1,'point'); hound(lerp(-3.4,-3.4,u),lerp(6,15,clamp((clock-1.3)/2,0,1)),0,dt,clock > 1.3);
        if (up && !seen) { seen = 1; const p = L(.05,6.4); fx.flare(p.x,floor(p.x,p.z)+1.2,p.z,0xbfeaff,1.6,.3); gameSfx.heistSound('swipe'); }
    };
    cam.orders = u => slide([-1.5,.5,9.3],[-.7,.42,8.5],[.1,.8,6],[.1,1.1,6],ease(u)); cues.orders = () => { seen = 0; };
    function ring(x,z,u) { const p = L(x,z),[a,b,c] = field.circles[0]; [a,b,c].forEach((o,k) => { o.visible = true; field.lay(o,p,.08+k*.015); o.scale.setScalar(max(.01,2.3*(k === 1 ? u : 1))); o.material.color.set(0xff5a34); }); }

    // --- the guns speak ---
    const G = i => layout().guns[i],shoot = i => { const g = guns[i]; g.fire(); fx.flare(g.muzzle.x,g.muzzle.y,g.muzzle.z,0xffd58a,2.4,.18); const c = L(0,30),b = new T.Vector3(c.x+(Math.random()-.5)*34,33,c.z+(Math.random()-.5)*34); fx.bolt(g.muzzle,b,0xffd58a,.1,.22); fx.flare(b.x,b.y,b.z,0xff9a4a,13,.5); fx.flare(b.x,b.y,b.z,0xfff0c0,5,.2); fx.puff(b.x,b.y,b.z,0x4a4248,6,1.6,.5,.6); };
    const ready = dt => { guns.forEach((g,i) => { g.root.visible = field.cables[i].a.visible = field.cables[i].core.visible = true; field.cables[i].core.geometry.setDrawRange(0,Infinity); g.glow.color.set(0x7fe9ff); g.aim(dt || .02,G(i),true,true); }); };
    /** From a gun towards the middle of the lawn. */
    const near = (i,side,back,h) => { const p = G(i),c = {x:0,z:0},a = Math.atan2(c.x-p.x,c.z-p.z); return new T.Vector3(p.x+sin(a)*back+cos(a)*side,floor(p.x,p.z)+h,p.z+cos(a)*back-sin(a)*side); };
    act.hot = (u,dt) => { base({on:1}); cat.visible = false; ready(dt); const p = near(0,1.3,1.1,0); field.pose(field.tech,p,0,camera.position); field.tech.play('cheer'); };
    cam.hot = u => { eye.lerpVectors(near(0,2.6,4,.9),near(0,2.1,3.3,.75),ease(u)); aim.copy(near(0,.2,0,1.05)); }; cues.hot = () => { gameSfx.harvesterCue('emp'); gameSfx.playRatSqueak(); };
    act.volley = (u,dt,clock) => { base({on:1,rock:ease(clock,.6,1.6)}); cat.visible = false; ready(dt); if (dt > 0 && clock > .3 && clock < 3 && clock > .3+seen*.075) { shoot(seen%3); if (seen%3 === 0) gameSfx.harvesterCue('boom'); else gameSfx.heistSound('groundHit'); seen++; jolt(.09); } };
    cam.volley = u => { eye.lerpVectors(near(0,-3.4,3.8,.6),near(0,-4.2,4.6,.55),ease(u)); aim.copy(near(0,3,-4,lerp(2.4,11,ease(u,.05,.6)))); }; cues.volley = () => { seen = 0; };
    // Outside the house. `H` is measured from its door.
    const H = (x,z) => home.site.localToWorld(new T.Vector3(x,0,z)),turn = () => home.site.rotation.y,stand = (a,x,z,t,move) => { field.pose(a,H(x,z),0,turn()+t); a.play(move); };
    function yard(dt,clock,joy = 'cheer') { field.shelter.visible = true; field.shelter.position.copy(home.site.position); field.shelter.rotation.y = turn(); const f = families; stand(f[0].mother,-.8,2.1,.1,joy); stand(f[1].mother,.75,1.9,-.1,joy); stand(f[2].child,-1.5,2.5,.3,joy); stand(f[3].child,1.35,2.6,-.3,joy); stand(field.guests[0],0,1.6,0,joy); const p = H(.1,4.6); cat.visible = true; cat.position.set(p.x,floor(p.x,p.z),p.z); cat.rotation.set(0,turn()+PI,0); stride?.step(0,0); }
    const from = (a,b,c,d,u) => { const p = H(lerp(a[0],b[0],u),lerp(a[2],b[2],u)),q = H(lerp(c[0],d[0],u),lerp(c[2],d[2],u)); eye.set(p.x,floor(p.x,p.z)+lerp(a[1],b[1],u),p.z); aim.set(q.x,floor(q.x,q.z)+lerp(c[1],d[1],u),q.z); };
    act.cheer = (u,dt,clock) => { base({on:.8,rock:.3}); yard(dt,clock); const go = ease(clock,.1,1); stand(families[0].child,lerp(-.3,.05,go),lerp(1.7,3.95,go),0,go < 1 ? 'trot' : 'cheer'); };
    cam.cheer = u => from([1.8,.75,5.9],[1.5,.6,5.5],[-.1,.45,3.4],[0,.35,3.8],ease(u)); cues.cheer = () => { gameSfx.playRatSqueak(); gameSfx.tutorialSound('success'); };
    act.nickname = (u,dt,clock) => { base({on:.8,rock:.3}); yard(dt,clock); stand(families[0].child,.05,3.95,0,'cheer'); };
    cam.nickname = u => from([-.85,.42,3.4],[-.72,.38,3.6],[.1,.3,4.6],[.1,.3,4.6],ease(u)); cues.nickname = () => gameSfx.playMeow();
    /** The Colossus, seen from the door. Every foot that comes down shakes the ground. */
    function giant(x,z,walk,o) {
        const p = H(x,z),g = colossus.root; g.visible = true; g.position.set(p.x,floor(clamp(p.x,-30,30),clamp(p.z,-30,30)),p.z); g.rotation.y = turn()+PI; for (const f of colossus.draw(time,walk,o)) { if (!now.dt) continue; const q = g.localToWorld(f.clone()); jolt(.3); fx.boom(q.x,q.y,q.z,1.6,0x8a6a4a); for (let i = 0;i < 6;i++) fx.puff(q.x,q.y+.2+i*.2,q.z,0x5a4c3c,3.4,1.9,.9,.6); fx.wave(q.x,q.y,q.z,0xc8a880,7,.7); gameSfx.heistSound('groundHit'); gameSfx.harvesterCue('boom'); }
    }
    // One foot, and nothing of what is above it.
    act.foot = (u,dt,clock) => { base({on:1}); yard(dt,clock,'scared'); colossus.eyes.color.setHex(0xff3a22); giant(-3.4,14.6,1,{stride:2,tempo:.55}); };
    cam.foot = u => from([2.3,.3,6.6],[2,.34,6.9],[.3,.9,10.6],[.2,2.2,11],ease(u,.45,1)); cues.foot = () => { seen = 0; time = 1.02/.55-.95; };
    // One step. Another one. Nobody cheers any more.
    act.tremble = (u,dt,clock) => { base({on:.8}); yard(dt,clock,clock > .5 ? 'gasp' : 'cheer'); stand(families[0].child,.05,3.95,0,clock > .5 ? 'scared' : 'cheer'); if (clock > .45) cat.rotation.y = turn()+PI*(1-ease(clock,.5,1)); if (clock > .4+seen*.95) { seen++; jolt(.2); cat.position.y += .05; for (const x of [-2,0,2]) { const p = H(x,3.4); fx.puff(p.x,floor(p.x,p.z)+.1,p.z,0x6a5a44,1.2,1,.5,.5); fx.chips(p.x,floor(p.x,p.z)+.05,p.z,0x5a4a30,5,1.6,{long:1}); } gameSfx.heistSound('groundHit'); gameSfx.harvesterCue('boom'); } };
    cam.tremble = u => from([.75,.5,6.4],[.6,.42,6],[0,.35,4],[0,.4,4],ease(u)); cues.tremble = () => { seen = 0; };
    act.colossus = (u,dt,clock) => {
        base({on:1}); yard(dt,clock,'gasp'); cat.rotation.y = turn(); const o = colossus.root,roar = ease(clock,3.3,3.7)*(1-ease(clock,4.7,5)),far = lerp(25,19.5,ease(clock,0,3.4)); giant(1.2,far,clock < 3.3 ? 1 : 0,{roar,stride:1.6,tempo:.62,lookAt:.12*sin(clock*1.4)}); const p = H(1.2,far); colossus.eyes.color.setHex(0xff3a22).multiplyScalar(ease(clock,.5,.9)*(1+roar));
        if (clock > 3.35 && seen < 90) { seen = 99; jolt(.36); gameSfx.xeno('scream'); fx.wave(p.x,1,p.z,0xff9a6a,26,1.2); }
    };
    cam.colossus = u => from([-.5,.36,3.55],[-.42,.32,3.8],[.6,2.4,12],[1,4.7,14],ease(u,0,.55)); cues.colossus = () => { seen = 0; };

    // He knows the machine from the recordings. His Champion does not need to know it.
    act.plan = (u,dt,clock) => { base({on:1}); yard(dt,clock,'scared'); cat.rotation.y = turn()+.5; stand(king,.8,3.7,-.35,'talk'); field.hold(false); const c = squad.find(a => a.kind === 'champion'); field.pose(c,H(-.85,3.6),0,turn()+.15); stance(c,clock > 2.3 ? 'cheer' : 'ready'); if (dt > 0 && clock > .8+seen*1.5) { seen++; jolt(.16); gameSfx.heistSound('groundHit'); } };
    cam.plan = u => from([.35,.55,6.7],[.1,.5,6.4],[0,.4,3.9],[-.05,.42,3.8],ease(u)); cues.plan = () => { seen = 0; };

    // --- the machine comes down ---
    /** Measured from the middle of the trampled lawn, with +z towards the gate. */
    const wreck = {part:2,state:'fallen',low:0,guns:[0,0],broken:[true,true,true,false],beam:null,shells:[],wave:null,sweep:null,feet:[]},way = () => { const {arena,gate} = layout(); return Math.atan2(gate.x-arena.x,gate.z-arena.z); },A = (x,z) => { const {arena} = layout(),a = way(); return {x:arena.x+x*cos(a)+z*sin(a),z:arena.z-x*sin(a)+z*cos(a)}; };
    const high = (p,h) => new T.Vector3(p.x,floor(p.x,p.z)+h,p.z),shot = (a,b,c,d,u) => { eye.copy(high(A(lerp(a[0],b[0],u),lerp(a[2],b[2],u)),lerp(a[1],b[1],u))); aim.copy(high(A(lerp(c[0],d[0],u),lerp(c[2],d[2],u)),lerp(c[1],d[1],u))); };
    function ruin(dt,fall,shaky = 0) { const a = way(),{arena} = layout(); Object.assign(wreck,{x:arena.x,z:arena.z,yaw:a,look:a+(1-fall)*.3*sin(time*2.3),feet:HOME.map(([x,z],i) => ({...A(x+shaky*.2*sin(time*9+i),z),y:0}))}); colossus.root.visible = true; colossus.pose(wreck,floor,time,dt || .001,{fall}); }
    const smoke = (dt,n = 1) => { if (dt > 0) for (let i = 0;i < n;i++) { const p = A((Math.random()-.5)*5,(Math.random()-.5)*6); fx.puff(p.x,floor(p.x,p.z)+1+Math.random()*2,p.z,0x2e2c32,3,2.2,1.4,.42); if (Math.random() < .3) fx.flare(p.x,floor(p.x,p.z)+1.4,p.z,0xff8a3a,2.6,.35); } };
    function crowd(move) { squad.forEach((a,i) => { const p = A([-2.6,-1.5,1.7,2.9][i],8.4+[.5,0,.1,.7][i]); field.pose(a,p,0,way()+PI+[.3,.15,-.15,-.3][i]); stance(a,move); }); field.pose(king,A(.9,9.6),0,way()+PI-.1); king.play(move === 'cheer' ? 'salute' : 'guard'); field.hold(move === 'cheer'); }
    const catAt = (x,z,t = PI) => { const p = A(x,z); cat.visible = true; cat.position.copy(high(p,0)); cat.rotation.set(0,way()+t,0); stride?.step(0,0); };
    act.stagger = (u,dt,clock) => { base({on:.8}); ruin(dt,.22*ease(clock,.2,2.4),1); catAt(-.5,10.5); crowd('ready'); smoke(dt,Math.random() < .5 ? 1 : 0); if (dt > 0 && clock > seen*.42) { seen++; const p = A((Math.random()-.5)*4,2*Math.random()); fx.boom(p.x,floor(p.x,p.z)+3+Math.random()*3,p.z,1.5,0xffa24a); jolt(.16); gameSfx.heistSound('obstacleHit'); } };
    cam.stagger = u => shot([3.4,.7,14.5],[2.6,.6,14],[0,3.6,2],[0,4.4,1],ease(u)); cues.stagger = () => { seen = 0; gameSfx.xeno('scream'); };
    act.topple = (u,dt,clock) => { base({on:.8}); const f = .22+.78*ease(clock,.15,1.35)**1.7; ruin(dt,f); catAt(-.5,11.5); crowd('ready'); if (clock > 1.3 && seen < 50) { seen = 99; jolt(.75); gameSfx.harvesterCue('boom'); gameSfx.heistSound('finalHit'); for (let i = 0;i < 16;i++) { const a = i*.39,p = A(sin(a)*5,cos(a)*5); fx.puff(p.x,floor(p.x,p.z)+.5,p.z,0x6a5a48,4.2,2.6,1,.62); fx.chips(p.x,floor(p.x,p.z)+.3,p.z,0x6a5438,8,6,{long:1,big:.1}); } const p = A(0,0); fx.wave(p.x,floor(p.x,p.z),p.z,0xffc08a,17,1); fx.boom(p.x,floor(p.x,p.z)+1,p.z,3,0xffa24a); } if (clock > 1.4) smoke(dt); };
    cam.topple = u => shot([-5.6,.55,11.5],[-6.2,.7,12.4],[0,4.6,1],[0,1.4,1],ease(u,.02,.42)); cues.topple = () => { seen = 0; };
    /** Afterwards somebody stands on it as if he had done it alone. */
    function after(dt,move) { base({on:.8,rock:.2}); ruin(dt,1); smoke(dt,Math.random() < .35 ? 1 : 0); const c = squad.find(a => a.kind === 'champion'),p = A(.4,6.4); field.pose(c,p,0,way()-.12); stance(c,move); catAt(-.75,7.2,PI*.62); }
    act.boots = (u,dt,clock) => { after(dt,clock > 1 && clock < 2 ? 'cheer' : 'rest'); if (dt > 0 && clock > 1.1+seen*.3 && seen < 3) { seen++; const p = A(.4,6.6); for (let i = 0;i < 3;i++) fx.puff(p.x,floor(p.x,p.z)+.75,p.z,0xb8a68a,.55,.8,.3,.6); gameSfx.playPounceLand(); } };
    cam.boots = u => shot([1.7,.45,9.3],[1.35,.5,8.9],[.35,.5,6.4],[.3,.52,6.4],ease(u)); cues.boots = () => { seen = 0; };
    act.bigger = (u,dt) => after(dt,'rest'); cam.bigger = u => shot([.05,.5,8.1],[.12,.52,7.9],[.4,.56,6.4],[.4,.58,6.4],ease(u)); cues.bigger = () => gameSfx.playRatSqueak();
    act.never = (u,dt) => after(dt,'rest'); cam.never = u => shot([.2,.36,7.9],[.12,.35,7.8],[-.75,.27,7.2],[-.75,.27,7.2],ease(u)); cues.never = () => gameSfx.playMeow();
    act.joy = (u,dt,clock) => { base({on:.8,rock:.3}); ruin(dt,1); smoke(dt,Math.random() < .35 ? 1 : 0); crowd('cheer'); catAt(0,9,PI*.1); const d = A(-1.5,10.2); field.pose(dog.container,d,0,way()+PI*.8); field.bob(dt,true); families.forEach((f,i) => { for (const [a,k] of [[f.mother,0],[f.child,.55]]) { field.pose(a,A(-3.4+i*2.2+k,10.6+i%2*.5),0,way()+PI); a.play('cheer'); } }); };
    cam.joy = u => shot([2.8,1.3,14.4],[-1.4,1.7,14.8],[0,.8,8],[0,1.2,7],ease(u)); cues.joy = () => { gameSfx.tutorialSound('success'); gameSfx.playRatSqueak(); };
    // Nobody looks up at first.
    act.rings = (u,dt,clock) => { base({on:1,rock:.4+.6*ease(clock,1,4)}); ruin(dt,1); catAt(0,9,0); crowd('ready'); king.play('gasp'); const c = L(0,30),v = ease(clock,1.4,4.6); if (dt > 0) { if (Math.random() < .5) fx.flare(c.x+(Math.random()-.5)*8,33,c.z+(Math.random()-.5)*8,0xff5a3a,5+9*v,.4); if (clock > 1.6+seen*.8) { seen++; jolt(.12); gameSfx.harvesterCue(seen%2 ? 'boom' : 'warning'); } } };
    cam.rings = u => { const c = L(0,30),p = A(1.2,11.5); eye.copy(high(p,.7)); aim.lerpVectors(high(A(0,8),.8),new T.Vector3(c.x,33,c.z),ease(u,.12,.6)); }; cues.rings = () => { seen = 0; };

    const more = collectorFilm({field,act,cam,cues,eye,aim,state:mood,cat,dog,scene,layout,base,jolt,stance,near,ready,A,way,high,shot,smoke,slide,step:(dt,pace) => { if (stride) { stride.phase = (stride.phase ?? 0)+dt*13*pace; stride.step(stride.phase,pace ? 1 : 0); } }}),last = finaleFilm({finale,field,act,cam,cues,eye,aim,state:mood,player,dog,scene,layout,base,jolt,A,way,high,shot,home,camera,blue,portal,dawn});
    return {
        film,eye,aim,mood,last,
        start(which,done) { seen = shake = 0; time = 0; now.dt = 0; mood.red = mood.low = ['rescue','nana'].includes(which) ? 1 : 0; field.root.visible = true; stride ??= catStride(player.catModel); films.now = SHOTS[which].map(([id,s]) => [id,s,[0,0,0],[0,0,0],[0,0,0],[0,0,0]]); film.start('now',() => { this.calm(); done(); }); },
        calm() { gameSfx.alienVoice(false); more.settle(); last.settle(); stride?.rest(); stride = null; cat.visible = true; tank.body.rotation.x = tank.body.position.y = tank.hatch.rotation.x = 0; for (const a of squad) a.root.rotation.x = 0; colossus.root.visible = false; field.hide(); },
        stop() { if (film.active) { film.stop(); this.calm(); } },
        frame(dt) {
            time += dt; now.dt = dt; const id = film.shot; film.frame(dt,eye,aim,camera.aspect); if (!film.active) return false; if (film.shot !== id) { now.dt = 0; during[film.shot](0,0,0); }
            cam[film.shot]?.(now.u,now.clock); shake = max(0,shake-dt*.4); const wide = max(1,1.25/camera.aspect); if (wide > 1) eye.sub(aim).multiplyScalar(wide).add(aim); const lawn = last.where(film.shot) === 'yard'; if (lawn) eye.y = max(eye.y,floor(eye.x,eye.z)+.16);
            if (!still.matches) { eye.x += .01*sin(time*1.7)+shake*.5*sin(time*61); eye.y += .01*sin(time*2.3+1)+shake*.5*sin(time*53+2); } camera.position.copy(eye); camera.lookAt(aim); if (lawn) field.act(dt,time); return true;
        }
    };
}
