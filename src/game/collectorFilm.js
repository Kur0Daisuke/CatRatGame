import * as T from 'three';
import {sampleTerrainHeight as floor} from '../core/collision.js';
import {gameSfx} from '../systems/gameSfx.js';
import {HANG,STEADY} from './collectorRules.js';

const {lerp,clamp,smoothstep} = T.MathUtils,ease = (v,a = 0,b = 1) => smoothstep(v,a,b),{sin,cos,PI,abs,min,max} = Math;
/**
 * Three films around the mothership, for `invasionFilm.js`: it lets down its claws, it takes the weight out of the yard, and
 * somebody the cat has run away from all its life runs towards it once more.
 */
export const COLLECTOR_SHOTS = {
    loom:[['descend',3.8],['hitit',2.8],['which',2.3],['tokill',2.6],['narrow',2.3],['seat',4.4]],
    lift:[['crash',2.8],['lower',3.8],['weight',3.2],['house',3.8],['kidding',2.3],['throwit',4.4]],
    rescue:[['burst',2.8],['hush',2.8],['oncemore',2.7],['shove',1.5],['still',2.9],['walk',3.6],['nudge',3.3],['push',3.2],['mine',4]]
};
/** Shots in which nobody speaks. */
export const COLLECTOR_SILENT = ['descend','crash','burst','hush','shove','still','walk'];

export function collectorFilm({field,act,cam,cues,eye,aim,state,cat,dog,scene,layout,step,base,jolt,stance,near,ready,A,way,high,shot,smoke,slide}) {
    const {parts,fx,king,scout,squad,tech,guns} = field,at = (p,h) => new T.Vector3(p.x,floor(p.x,p.z)+h,p.z),yaw = (a,b) => Math.atan2(b.x-a.x,b.z-a.z);
    let seen = 0,kennel = null,home = null;
    const sets = (id,f = () => {}) => { cues[id] = () => { seen = 0; f(); }; };
    /** The cannon that stands closest to a module, and a stage in front of it with +z towards that module. */
    const pit = () => { const {guns:g,modules} = layout(),m = modules[0],i = [0,1,2].sort((a,b) => Math.hypot(g[a].x-m.x,g[a].z-m.z)-Math.hypot(g[b].x-m.x,g[b].z-m.z))[0]; return {i,o:g[i],m,a:yaw(g[i],m)}; };
    const B = (x,z) => { const {o,a} = pit(); return {x:o.x+x*cos(a)+z*sin(a),z:o.z-x*sin(a)+z*cos(a)}; };
    const from = (a,b,c,d,u) => { eye.copy(at(B(lerp(a[0],b[0],u),lerp(a[2],b[2],u)),lerp(a[1],b[1],u))); aim.copy(at(B(lerp(c[0],d[0],u),lerp(c[2],d[2],u)),lerp(c[1],d[1],u))); };
    const catAt = (p,turn,lean = 0) => { cat.visible = true; cat.position.copy(at(p,0)); cat.rotation.set(0,turn,0); cat.rotateX(-lean); };

    // --- it lets down its claws ---
    /** All three, with `k` of the way still to go. */
    function claws(time,dt,k,open = false) { layout().modules.forEach((p,i) => parts.module(i,{...p,y:HANG+k*15,face:yaw(p,pit().o)+.3*sin(time*.6+i*2),lit:-1,bare:open && !i},time,dt)); }
    const pitCrew = (dt,turn = 0) => { ready(dt); const {a} = pit(); catAt(B(-2.5,-.6),a+turn,.12); field.pose(king,B(-3.6,-1.4),0,a+.2); king.play('admire'); field.hold(false); field.pose(scout,B(-1.7,-1.9),0,a-.1); scout.play('gasp'); };
    act.descend = (u,dt,clock) => { base({on:1,wind:1.2,rock:.2}); pitCrew(dt); claws(state.time,dt,1-ease(clock,.5,3.3)); if (clock > .5) jolt(.03); if (clock > 3.2 && seen < 1) { seen = 1; jolt(.35); gameSfx.harvesterCue('boom'); gameSfx.heistSound('groundHit'); for (const p of layout().modules) fx.flare(p.x,HANG,p.z,0xffb05a,9,.4); } };
    cam.descend = u => { const {m} = pit(); from([-1.9,.5,-4.6],[-1.7,.42,-4.2],[-2,1,0],[-2,1,0],u); aim.lerp(new T.Vector3(m.x,lerp(30,HANG-.5,ease(u,.1,.9)),m.z),ease(u,0,.22)*.92); }; sets('descend',() => { gameSfx.playUfoEnter(); gameSfx.harvesterCue('arrival'); });
    act.hitit = (u,dt) => { base({on:1,rock:.2}); pitCrew(dt); claws(state.time,dt,0); };
    cam.hitit = u => { const {m,a} = pit(),q = {x:m.x-sin(a+.5)*lerp(9,7.4,u),z:m.z-cos(a+.5)*lerp(9,7.4,u)}; eye.set(q.x,HANG-3.4,q.z); aim.set(m.x,HANG-.3,m.z); }; sets('hitit',() => gameSfx.harvesterCue('scan'));
    /** The face of the cat, with whatever it is looking at somewhere behind it. */
    const face = (p,turn,side,u,far = 1.25) => { const q = {x:p.x+sin(turn+side)*lerp(far,far*.9,u),z:p.z+cos(turn+side)*lerp(far,far*.9,u)}; eye.copy(at(q,.3)); aim.copy(at(p,.37)); };
    act.which = (u,dt) => { base({on:1,rock:.2}); pitCrew(dt); claws(state.time,dt,0); cat.rotateY(.35*sin(state.time*2.6)); }; cam.which = u => face(B(-2.5,-.6),pit().a,.5,u); sets('which',() => gameSfx.playMeow());
    act.tokill = (u,dt,clock) => {
        base({on:1,rock:.5}); pitCrew(dt); claws(state.time,dt,0,true); const {m} = pit(),hit = B(1.6,3.4),go = ease(clock,.7,1.7);
        if (clock > .7 && clock < 1.7) { const s = {x:lerp(m.x,hit.x,go),y:lerp(HANG-2,floor(hit.x,hit.z),go*go),z:lerp(m.z,hit.z,go),yaw:yaw(m,hit),up:-.9}; fx.flare(s.x,s.y,s.z,0xff8a3a,1.6,.12); fx.puff(s.x,s.y,s.z,0xc8a89a,.7,.8,.1,.5); } if (clock > .7 && seen < 1) { seen = 1; gameSfx.heistSound('swipe'); } if (clock > 1.7 && seen < 2) { seen = 2; const h = floor(hit.x,hit.z); fx.boom(hit.x,h,hit.z,2,0xff8a4a); fx.burn(hit.x,hit.z,2.2); fx.chips(hit.x,h+.3,hit.z,0x5a4028,30,7,{long:1,big:.1}); jolt(.55); gameSfx.heistSound('obstacleHit'); gameSfx.harvesterCue('boom'); }
    };
    cam.tokill = u => { const {m} = pit(); from([-.6,.5,-5],[-.4,.55,-5.3],[0,2,4],[0,2,4],u); aim.lerp(new T.Vector3(m.x,HANG-3,m.z),.52-.25*ease(u,.3,.65)); }; sets('tokill',() => gameSfx.xeno('scream'));
    act.narrow = (u,dt) => { base({on:1,rock:.3}); pitCrew(dt); claws(state.time,dt,0,true); if (dt > 0 && Math.random() < .2) { const p = B(-2,.4); fx.puff(p.x,floor(p.x,p.z)+.3,p.z,0x5a5048,.9,1.2,.5,.3); } }; cam.narrow = u => face(B(-2.5,-.6),pit().a,-.55,u,1.15); sets('narrow',() => gameSfx.playMeow());
    act.seat = (u,dt,clock) => { base({on:1,rock:.2}); pitCrew(dt); claws(state.time,dt,0); const p = B(1.35,-2.9),c = B(.15,-2.8); field.pose(tech,p,0,yaw(p,c)+.25); catAt(c,0); tech.play(clock > 2.2 ? 'cheer' : 'offer'); cat.rotation.y = yaw(cat.position,pit().o); };
    cam.seat = u => { const {m} = pit(); from([2.3,.62,-5.3],[1.5,.55,-5.9],[.5,.75,-1.5],[.4,1,-1],ease(u)); aim.lerp(new T.Vector3(m.x,HANG,m.z),.12*ease(u,.35,1)); }; sets('seat',() => { gameSfx.harvesterCue('emp'); gameSfx.playRatSqueak(); });

    // --- the yard loses its weight ---
    act.crash = (u,dt,clock) => {
        base({on:1,rock:.8}); cat.visible = false; const p = layout().modules[2],f = clamp((clock-.25)/1.15,0,1)**2,hit = clock > 1.4; for (const i of [0,1]) parts.module(i,{...layout().modules[i],off:true},state.time,dt); parts.module(2,{...p,off:true},state.time,dt); const m = parts.modules[2]; m.body.visible = true; m.body.position.y = lerp(0,floor(p.x,p.z)+1.1-HANG,f); m.body.rotation.set(.75*f,4+f,.4*f);
        if (dt > 0 && !hit) { const y = HANG+m.body.position.y; fx.puff(p.x,y+1,p.z,0x3a3436,2.6,1.6,.6,.5); fx.flare(p.x,y,p.z,0xff8a3a,4,.14); } if (hit && !seen) { seen = 1; jolt(.8); const y = floor(p.x,p.z); fx.boom(p.x,y+.5,p.z,3,0xffa24a); fx.wave(p.x,y,p.z,0xffc08a,15,.9); fx.burn(p.x,p.z,4); for (let i = 0;i < 14;i++) fx.puff(p.x+sin(i*.45)*4,y+.5,p.z+cos(i*.45)*4,0x6a5a48,4,2.4,1,.6); fx.chips(p.x,y+.4,p.z,0x6a5438,50,10,{long:1,big:.12}); gameSfx.heistSound('finalHit'); gameSfx.harvesterCue('boom'); }
    };
    cam.crash = u => { const p = layout().modules[2],a = yaw(p,{x:0,z:0}); eye.copy(at({x:p.x+sin(a+.3)*13,z:p.z+cos(a+.3)*13},1)); aim.set(p.x,lerp(HANG,2.5,ease(u,.1,.5)),p.z); }; sets('crash',() => gameSfx.harvesterCue('overload'));
    act.lower = (u,dt,clock) => { state.red = ease(clock,.2,3); state.low = ease(clock,.3,3.8); base({on:1,wind:1.5,rock:.6}); catAt(A(-.7,7.6),way()+PI,.25); field.pose(king,A(.7,8),0,way()+PI-.1); king.play('admire'); field.hold(false); parts.drift(layout().arena,state.time,ease(clock,1.5,3.8)*.6); jolt(.05+.05*state.low); if (clock > .4+seen*.8) { seen++; gameSfx.harvesterCue(seen%2 ? 'boom' : 'warning'); } };
    cam.lower = u => { shot([.6,.5,11.4],[.4,.42,11],[0,2,0],[0,5,-4],ease(u)); aim.y = lerp(3,11,ease(u,.1,.7)); }; sets('lower',() => { gameSfx.playUfoEnter(); gameSfx.playTeleport(); });
    /** Everybody who is light enough has left the ground. */
    const floaters = (time,k) => { for (let i = 0;i < 9;i++) { const p = A(-5+i*1.35,(i*2.7)%7-1); parts.thing(i,i%7,p.x,floor(p.x,p.z)+k*(1.1+i%3*.8)+.15*sin(time*1.4+i),p.z,time); } parts.drift(layout().arena,time,k); };
    const afloat = (a,x,z,h,turn,roll) => { field.pose(a,A(x,z),h,way()+turn); a.root.rotation.z = roll; };
    act.weight = (u,dt,clock) => { state.red = state.low = 1; base({on:1,wind:.8,rock:.5}); const k = ease(clock,0,1.6),{time} = state; floaters(time,k); squad.forEach((a,i) => { afloat(a,[-2.4,-1,1.5,2.9][i],[4,5.4,5.2,3.6][i],k*(1+.3*(i%2))+.12*sin(time*2+i),[.2,-.3,.3,-.2][i],k*(i%2 ? -.5 : .45)+.2*sin(time*1.7+i)); stance(a,'duck'); }); afloat(scout,.25,6.3,k*.95+.1*sin(time*2.4),0,.35*sin(time*2.6)); scout.play('scared'); catAt(A(-3.6,6.6),way()+.9); };
    cam.weight = u => shot([1.1,.6,9.1],[.75,.9,8.5],[.2,.9,5.8],[.2,1.35,5.8],ease(u)); sets('weight',() => { gameSfx.playRatSqueak(); gameSfx.harvesterCue('lift'); });
    // The one house nobody ever wanted to touch.
    const den = () => { kennel ??= scene.getObjectByName('doghouse'); if (kennel && !home) home = {p:kennel.position.clone(),q:kennel.quaternion.clone(),auto:kennel.matrixAutoUpdate}; return kennel; };
    const D = (x,z) => { const o = home?.p ?? {x:0,z:0},a = yaw(o,{x:0,z:0}); return {x:o.x+x*cos(a)+z*sin(a),z:o.z-x*sin(a)+z*cos(a)}; };
    act.house = (u,dt,clock) => { state.red = state.low = 1; base({on:1,wind:.8,rock:.5}); den(); const k = ease(clock,.5,3.6),{time} = state; cat.visible = false; if (kennel) { kennel.matrixAutoUpdate = true; kennel.position.copy(home.p); kennel.position.y += 2.3*k+.06*sin(time*2); kennel.quaternion.copy(home.q); kennel.rotateZ(.22*k*sin(time*.9)); kennel.rotateX(-.12*k); kennel.updateMatrix(); } parts.drift(D(0,1),time,.5,7,6); const p = D(.35,2.6); field.pose(dog.container,p,0,yaw(p,D(0,0))+.25*ease(clock,2.6,3)); dog.container.rotation.set(-.3*k,dog.container.rotation.y,0,'YXZ'); field.bob(dt,false); if (clock > 1.7 && !seen) { seen = 1; gameSfx.heistSound('bark'); } if (dt > 0 && Math.random() < .5) { const q = D((Math.random()-.5)*1.6,(Math.random()-.5)*1.6); fx.chips(q.x,floor(q.x,q.z)+.1+2*k*Math.random(),q.z,0x6a5438,2,1,{fall:4,long:1,big:.05}); } };
    cam.house = u => { eye.copy(at(D(lerp(2.3,1.7,ease(u)),lerp(6.1,5.5,ease(u))),.55)); aim.copy(at(D(0,.8),lerp(.7,1.5,ease(u,.1,.9)))); }; sets('house',() => { gameSfx.heistSound('wood_creak'); gameSfx.harvesterCue('lift'); });
    act.kidding = (u,dt) => { state.red = state.low = 1; base({on:1,wind:.8,rock:.5}); settle(); floaters(state.time,1); catAt(A(-1.2,7.2),way()+.5,.05); }; cam.kidding = u => face(A(-1.2,7.2),way()+.5,.45,u,1.2); sets('kidding',() => gameSfx.playMeow());
    const machines = (time,dt,o = {}) => { const a = way()+PI/2,{arena} = layout(); [-1,1].forEach((s,i) => parts.machine(i,{x:arena.x+sin(a)*4.6*s,z:arena.z+cos(a)*4.6*s,y:STEADY,...o},time,dt)); };
    act.throwit = (u,dt,clock) => { state.red = state.low = 1; base({on:1,wind:.8,rock:.4}); const {time} = state; floaters(time,1); machines(time,dt); catAt(A(-1.2,8),way()+PI,.2); const up = clock > 1.6; field.pose(king,A(.3,8.2),0,way()+PI-.2); king.play(up ? 'salute' : 'talk'); field.hold(up); squad.forEach((a,i) => { field.pose(a,A([-3.4,-2.4,1.8,3][i],8.6+i%2*.6),.12*abs(sin(time*2+i)),way()+PI); stance(a,up ? 'cheer' : 'ready'); }); if (up && !seen) { seen = 1; gameSfx.heistSound('swipe'); } };
    cam.throwit = u => shot([1.2,.7,12.6],[.2,.6,12],[0,2.6,2],[0,4.2,0],ease(u)); sets('throwit',() => gameSfx.playTeleport());
    /** Puts the house of the dog back where it belongs. */
    function settle() { if (kennel && home) { kennel.position.copy(home.p); kennel.quaternion.copy(home.q); kennel.updateMatrix(); kennel.matrixAutoUpdate = home.auto; home = null; } }

    // --- somebody runs towards the cat once more ---
    /** Nothing blooms any more where all those stones have come down. */
    let blooms = []; const bare = () => { if (!blooms.length) scene.traverse(o => { if (o.name === 'flowers' && o.visible) { blooms.push(o); } }); for (const o of blooms) o.visible = false; };
    const X = [.2,8.2],lies = [.25,8.1],sky = () => { const {arena} = layout(); return new T.Vector3(arena.x,31,arena.z); };
    const ruins = (time,dt) => machines(time,dt,{drop:1,tied:false}),hound = (x,z,turn,dt,go) => { field.pose(dog.container,A(x,z),0,way()+turn); dog.container.rotation.set(0,way()+turn,0); field.bob(dt,go); };
    /** On its belly in the grass, its legs under it. `up` is how far it has lifted its head again. */
    const down = (time,up = 0) => { field.pose(dog.container,A(...lies),lerp(-.3,-.24,up)+.008*sin(time*(2.2+up)),0); field.bob(0,false); dog.container.rotation.set(lerp(.2,-.1,up),way()+PI*1.6,lerp(.34,.06,up),'YXZ'); };
    const ash = (dt,n = .3) => { if (dt > 0 && Math.random() < n) { const p = A(lies[0]+(Math.random()-.5)*1.6,lies[1]+(Math.random()-.5)*1.6); fx.puff(p.x,floor(p.x,p.z)+.1,p.z,0x3a3436,.9,1.9,.9,.3); } };
    act.burst = (u,dt,clock) => {
        bare(); dog.container.visible = false; state.red = state.low = 1; const {time} = state,f = clamp((clock-.7)/.9,0,1)**2; base({on:1,rock:1}); const {arena} = layout(),a = way()+PI/2; parts.machine(0,{x:arena.x-sin(a)*4.6,z:arena.z-cos(a)*4.6,drop:1},time,dt); const p = {x:arena.x+sin(a)*4.6,z:arena.z+cos(a)*4.6}; parts.machine(1,{...p,open:true,hit:1-f,drop:f,tied:clock < .7},time,dt); catAt(A(...X),way()+PI,.1);
        for (let i = 0;i < 9;i++) { const q = A(-5+i*1.35,(i*2.7)%7-2); parts.thing(i,i%7,q.x,floor(q.x,q.z)+lerp(1.1+i%3*.8,.3,f),q.z,f < 1 ? time : 3); } if (dt > 0 && clock < 1.5 && clock > seen*.16) { seen++; fx.boom(p.x+(Math.random()-.5)*2,floor(p.x,p.z)+STEADY*(1-f)+1,p.z+(Math.random()-.5)*2,1.3,0x8be9ff); jolt(.2); if (seen%3 === 1) gameSfx.heistSound('obstacleHit'); } if (f >= 1 && seen < 90) { seen = 99; jolt(.6); fx.boom(p.x,floor(p.x,p.z)+.6,p.z,2.6,0xffa24a); fx.wave(p.x,floor(p.x,p.z),p.z,0xc8a8ff,12,.9); gameSfx.heistSound('finalHit'); }
    };
    cam.burst = u => shot([-2.6,.8,12.4],[-2.2,.7,12],[1.5,4.6,1],[2,2,1],ease(u,.15,.6)); sets('burst',() => gameSfx.harvesterCue('overload'));
    // No music, no shouting. Only a thin line that has found somebody.
    act.hush = (u,dt,clock) => { state.red = state.low = 1; base({on:1,wind:.1,war:false}); ruins(state.time,dt); catAt(A(...X),way()+PI-1.1*ease(clock,1.4,1.9),.3*ease(clock,1.5,2.1)); const k = ease(clock,.5,2.3); if (clock > .5) field.spear(sky(),cat.position,{wide:.008+.012*k,ring:lerp(3.2,1.1,k),hot:clock > 2.3},state.time); if (clock > .6+seen*.55) { seen++; gameSfx.harvesterCue('scan'); } };
    cam.hush = u => shot([1.7,.75,10.5],[1.2,.6,9.9],[.2,.6,8],[.2,.8,8],ease(u)); sets('hush');
    // The same run, the same bark. Every other time it was a reason to jump aside.
    act.oncemore = (u,dt,clock) => { state.red = state.low = 1; const {time} = state; base({on:1,wind:.1,war:false}); ruins(time,dt); const g = ease(clock,0,2.7)*.55+.45*clock/2.7; hound(lerp(7.4,1.25,g),lerp(12.6,8.5,g),PI*1.23,dt*.45,true); dog.container.position.y += .2*abs(sin(clock*7.5)); catAt(A(...X),way()+.95,-.12); field.spear(sky(),cat.position,{wide:.018,ring:1.05,hot:true},time); if (dt > 0 && Math.random() < .5) { const p = dog.container.position; fx.puff(p.x,p.y+.1,p.z,0x7a6a4a,1,.9,.4,.4); } if (clock > .15+seen*1.1) { seen++; gameSfx.heistSound('bark'); } };
    cam.oncemore = u => shot([.75,.42,6.9],[.55,.4,6.8],[2.6,.75,10.4],[1.1,.5,9],ease(u)); sets('oncemore',() => gameSfx.playMeow());
    act.shove = (u,dt,clock) => {
        state.red = state.low = 1; const {time} = state,k = ease(clock,0,.42); base({on:1,wind:.1,war:false}); ruins(time,dt); const c = A(lerp(X[0],-2.5,k),lerp(X[1],7.1,k)); catAt(c,way()+.95-2.2*k,0); cat.position.y += .55*sin(PI*min(1,clock/.5)); cat.rotateZ(1.3*k*(1-ease(clock,.7,1.3))); if (clock < .45) hound(lerp(1.25,lies[0],k),lerp(8.5,lies[1],k),PI*1.23,dt,true); else down(time); const hit = clock > .42;
        if (hit && clock < .95) field.spear(sky(),dog.container.position,{wide:.9*(1-ease(clock,.5,.95)),ring:0,fire:true},time); else if (!hit) field.spear(sky(),at(A(...X),0),{wide:.03,ring:1,hot:true},time); if (hit && !seen) { seen = 1; const p = A(...lies),y = floor(p.x,p.z); jolt(.9); fx.boom(p.x,y,p.z,2.4,0xff6a3a); fx.flare(p.x,y+1,p.z,0xffffff,15,.35); fx.burn(p.x,p.z,2.4); fx.wave(p.x,y,p.z,0xffc0a0,9,.8); gameSfx.heistSound('finalHit'); gameSfx.playDogStun(p); }
    };
    cam.shove = u => shot([-1.2,.8,12.4],[-1.3,.8,12.6],[-.4,.6,8],[-.6,.6,7.8],u); sets('shove',() => gameSfx.playPounceLand());
    act.still = (u,dt,clock) => { state.red = state.low = 1; base({on:1,wind:.05,war:false}); ruins(state.time,dt); down(state.time); const k = ease(clock,1,2.2); catAt(A(-2.5,7.1),way()+lerp(-1.25,1.2,k),0); cat.rotateZ(.35*(1-ease(clock,.2,1.1))); ash(dt,.5); };
    cam.still = u => shot([1.9,.34,8.9],[1.75,.32,8.8],[-.2,.28,7.9],[-.3,.3,7.8],ease(u)); sets('still');
    act.walk = (u,dt,clock) => { state.red = state.low = 1; base({on:1,wind:.05,war:false}); ruins(state.time,dt); down(state.time); ash(dt); const k = clamp(clock/3.1,0,1),e = ease(k); catAt(A(lerp(-2.5,-1.02,e),lerp(7.1,7.95,e)),way()+1.15); step(dt*.42,k < 1 ? .6 : 0); };
    cam.walk = u => shot([-.9,.95,10.9],[-.4,.55,10],[-1.3,.3,7.7],[-.35,.25,8],ease(u)); sets('walk');
    act.nudge = (u,dt,clock) => { state.red = state.low = 1; base({on:1,wind:.05,war:false}); ruins(state.time,dt); const n = sin(PI*clamp((clock-.5)/.7,0,1))+sin(PI*clamp((clock-1.4)/.7,0,1)); down(state.time,.25*ease(clock,2.1,2.9)); ash(dt,.15); catAt(A(-1.02+.15*n,7.95+.02*n),way()+1.25,-.3-.12*n); if (clock > 2.1 && !seen) { seen = 1; gameSfx.dogCue('whine',dog.container.position); } };
    cam.nudge = u => shot([-.75,.42,9.75],[-.7,.36,9.55],[-.45,.24,8],[-.4,.24,8],ease(u)); sets('nudge',() => gameSfx.playMeow());
    act.push = (u,dt,clock) => { state.red = state.low = 1; base({on:1,wind:.05,war:false}); ruins(state.time,dt); down(state.time,lerp(.25,1,ease(clock,.1,.9))+.15*sin(PI*clamp((clock-1.3)/.6,0,1))); ash(dt,.1); const k = ease(clock,1.5,2); catAt(A(-1.02-.3*k,7.95+.1*k),way()+1.2+.5*ease(clock,2.1,2.8),-.1*(1-k)); if (clock > 1.35 && !seen) { seen = 1; gameSfx.playDogSpeak(dog.container.position); } };
    cam.push = u => shot([-1.9,.5,9.9],[-1.8,.46,9.7],[-.3,.28,8],[-.4,.3,8],ease(u)); sets('push');
    act.mine = (u,dt,clock) => { state.red = state.low = 1; base({on:1,wind:.4+.8*u,rock:.3,war:false}); ruins(state.time,dt); down(state.time,.9); ash(dt,.1); catAt(A(-1.5,8.7),way()+PI*.06,.18*ease(clock,.3,1)); if (clock > 1.7 && !seen) { seen = 1; gameSfx.harvesterCue('boom'); gameSfx.xeno('growl'); } };
    cam.mine = u => { shot([-1,.2,10.1],[-.85,.17,10.3],[-1.2,.42,8.5],[-1.2,.55,8.3],ease(u)); aim.y += .5*ease(u,.35,1); }; sets('mine');
    return {settle() { settle(); for (const o of blooms.splice(0)) o.visible = true; dog.container.rotation.x = dog.container.rotation.z = 0; scout.root.rotation.z = 0; for (const a of squad) a.root.rotation.z = 0; }};
}
