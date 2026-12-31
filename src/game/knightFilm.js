import * as T from 'three';
import {t} from '../i18n/index.js';
import {gameSfx} from '../systems/gameSfx.js';
import {createFilm} from './casinoFilm.js';
import {catStride} from './catStride.js';
import {hatModels} from './hatModels.js';
import {dice} from './heistProps.js';
import {cube,drum,masonry,materials,orb} from './kingdomKit.js';
import {SEAT} from './palaceRoom.js';
import {HIM} from './royalFilm.js';
import {palaceFloor} from './throneRules.js';

const {lerp,clamp} = T.MathUtils, ease = (v,a = 0,b = 1) => T.MathUtils.smoothstep(v,a,b), mix = (a,b,u) => a.map((v,i) => lerp(v,b[i],u));
/** How the machine gets up, how it goes down, and what is said afterwards. Shots with their seconds. */
const SHOTS = {
    wake:[['board',3.2],['split',2.8],['up',4],['pilot',3.4],['foot',2],['trick',5.6]],
    fall:[['flicker',2.2],['stagger',2.6],['topple',3.2],['cling',2.6],['climb',3.4],['see',2.6],['dash',1.6]],
    saved:[['pull',2.4],['why',2.8],['what',2],['whyme',2.8],['dunno',4],['laugh',3.4]]
};
/** The ledge is a place of its own, far away from the hall. */
const LEDGE = 160;
/** How far up the King is when the last pull of the player has worked. The film goes on from there. */
const PULLED = .72, FLAME = new T.Color(0xffb04a);

/** The hole under the throne, and the edge from which the King hangs. */
export function createRuin(scene) {
    const M = materials(), r = dice(41), hole = new T.Group(), ledge = new T.Group(); hole.visible = ledge.visible = false; scene.add(hole,ledge);
    const ragged = (inner,outer,seed,color,y) => { const q = dice(seed), s = new T.Shape(), n = 26, at = i => { const a = i%n*Math.PI*2/n; return [Math.sin(a),Math.cos(a)]; }, wild = Array.from({length:n},() => q(inner,outer)); for (let i = 0; i <= n; i++) { const [x,z] = at(i), k = wild[i%n]; if (i) s.lineTo(x*k*1.35,z*k); else s.moveTo(x*k*1.35,z*k); } const o = new T.Mesh(new T.ShapeGeometry(s).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color,fog:false,polygonOffset:true,polygonOffsetFactor:-2})); o.position.y = y; hole.add(o); return o; };
    ragged(2.05,2.6,5,0xff7a2c,0); ragged(1.95,2.45,5,0x080306,.012); hole.position.set(0,.345,-9.75);
    const slabs = masonry(hole); for (let i = 0; i < 16; i++) { const a = r(0,6.28), k = r(2.4,3); slabs.add(cube,i%3 ? M.trim : M.beam,Math.sin(a)*k*1.3,r(.02,.16),Math.cos(a)*k*.9,r(.3,.9),r(.1,.24),r(.25,.6),a,r(-.5,.5),null,r(-.5,.5)); } slabs.finish();
    // The hole in the wall behind the throne. It opens where the head of the machine goes through.
    const breach = new T.Group(); breach.visible = false; breach.position.set(0,2.35,-12.7); scene.add(breach); const q = dice(14), edge = Array.from({length:22},(_,i) => q(1.75,2.5)*(i%11 > 7 ? .82 : 1)), torn = (more,color,z) => { const s = new T.Shape(), n = edge.length; for (let i = 0; i < n; i++) { const a = i*Math.PI*2/n, k = edge[i]+more; s[i ? 'lineTo' : 'moveTo'](Math.sin(a)*k,Math.cos(a)*k); } const o = new T.Mesh(new T.ShapeGeometry(s),new T.MeshBasicMaterial({color,fog:false})); o.position.z = z; breach.add(o); };
    torn(.16,0xb8501c,0); torn(0,0x05030a,.02); const rim = masonry(breach); for (let i = 0; i < 44; i++) { const a = i*Math.PI*2/44, k = lerp(edge[i >> 1],edge[((i >> 1)+i%2)%22],i%2/2)+r(.02,.22); rim.add(cube,i%3 ? M.brick : M.trim,Math.sin(a)*k,Math.cos(a)*k,r(.02,.16),r(.3,.62),r(.2,.36),r(.2,.44),r(-.4,.4),r(-.7,.7),null,r(-.3,.3)); } rim.finish();
    ledge.position.set(LEDGE,0,0); const m = masonry(ledge);
    // What is left of the floor, layer by layer, and nothing in front of it.
    for (let i = 0; i < 25; i++) { const x = -8.4+i*.7; m.add(cube,i%2 ? M.trim : M.brick,x,-.16,-1.6+r(-.05,.03),.69,.32,3.2); m.add(cube,M.beam,x,-.5,-1.75+r(-.1,.1),.7,.36,3.1); m.add(cube,M.brick,x,-1.5,-2+r(-.2,.2),.72,1.7,3); m.add(cube,M.rock,x,-3.6,-2.3+r(-.3,.3),.74,2.6,3); }
    m.add(cube,M.carpet,0,.012,-1.7,2.3,.024,3); m.add(cube,M.carpet,.1,-.34,.03,2.1,.72,.02,0,.05); m.add(cube,M.beam,-1.9,-.62,.5,.16,.16,2.1,.3); m.add(cube,M.beam,2.4,-1.1,.5,.18,.18,2,-.4);
    // Behind the edge lies the hall, with its columns and the doors at the far end.
    for (let i = 0; i < 9; i++) for (let k = 0; k < 9; k++) m.add(cube,(i+k)%2 ? M.trim : M.brick,-6.4+i*1.6,-.1,-4+-k*1.6,1.6,.2,1.6); m.add(cube,M.carpet,0,.012,-10,2.3,.024,14);
    for (const s of [-1,1]) { m.add(cube,M.gold,s*1.05,.022,-8.6,.05,.012,17); m.add(cube,M.brick,s*7.4,4,-9,.4,9,18); for (const z of [-3.6,-7.4,-11.2,-15]) { const x = s*4.4; m.add(cube,M.trim,x,.16,z,1.1,.32,1.1); m.add(drum,M.column,x,3.7,z,.76,7.4,.76); m.add(drum,M.gold,x,.5,z,.9,.1,.9); m.add(cube,M.cloth,x-s*.45,3.6,z,.04,2.6,.7,0,0,0x8c1f30); m.add(orb,M.lamp,x-s*.2,2,z+.5,.24,.32,.24); } }
    m.add(cube,M.brick,0,4,-17.6,16,9,.4); m.add(cube,M.wood,0,2.4,-17.3,3.4,4.8,.2); for (const y of [.6,2.4,4.2]) m.add(cube,M.gold,0,y,-17.18,3.3,.12,.06);
    for (let i = 0; i < 12; i++) m.add(cube,i%2 ? M.trim : M.tin,(i%4 < 2 ? 1 : -1)*r(1.45,3.8),r(.05,.14),r(-2.8,-.9),r(.14,.5),r(.08,.24),r(.14,.44),r(0,6),r(-.4,.4)); m.finish();
    const deep = new T.Mesh(new T.PlaneGeometry(26,16).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x180806,fog:false})), ember = new T.Mesh(new T.PlaneGeometry(9,1.2).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x8a2c10,fog:false})); deep.position.set(0,-7,4); ember.position.set(.5,-6.95,2.4); ledge.add(deep,ember);
    const crown = hatModels.crown(); crown.scale.setScalar(.5); ledge.add(crown);
    return {hole,ledge,crown,breach,ember,parts:[hole,ledge,crown,breach]};
}

/** `knight` is the machine, `ruin` the hole and the ledge. */
export function createKnightFilm({room,knight,ruin,regent,player,camera}) {
    const cat = player.container, films = {}, cues = {}, during = {}, act = {}, cam = {}, eye = new T.Vector3(), aim = new T.Vector3(), spot = new T.Vector3(), leap = new T.Vector3(), now = {u:0,clock:0}, still = matchMedia('(prefers-reduced-motion: reduce)');
    let stride = null, seen = 0, shake = 0, time = 0, from = {x:0,z:-3,yaw:0};
    const film = createFilm({films,cues,during,text:id => t('palace.m.'+id)}), king = () => room.cast.king;
    for (const [id] of Object.values(SHOTS).flat()) during[id] = (u,dt,clock) => { now.u = u; now.clock = clock; act[id]?.(u,dt,clock); };
    const slide = (a,b,c,d,u) => { eye.fromArray(mix(a,b,u)); aim.fromArray(mix(c,d,u)); };
    const place = (x,z,yaw,dt = 0,pace = 0) => { cat.position.set(x,palaceFloor({x,z}),z); cat.rotation.set(0,yaw,0); cat.visible = true; if (stride) { stride.phase = (stride.phase ?? 0)+dt*11*pace; stride.step(stride.phase,pace ? 1 : 0); } };
    const away = () => { const a = room.cast.guards[0]; if (a) a.root.visible = false; };
    /** The King in the chest, with his cape and somebody else's levers. */
    function pilot(dt,yaw,move = 'king',crowned = true,tip = 0) { const k = king(); if (!k) return; regent.dress(k); if (k.staff) k.staff.visible = false; if (k.crown) k.crown.visible = crowned; k.root.visible = true; k.root.scale.setScalar(.92); knight.seat(k.root.position); k.root.rotation.set(-tip,yaw,0,'YXZ'); k.play(move); k.update(dt,time); room.cheese.visible = false; }
    function machine(foe,dt,broken = 0) { knight.draw({yaw:0,state:'stalk',...foe},broken,dt,time); }
    const hall = v => { room.mood(1); room.crack(1); room.sink(v); ruin.hole.visible = v > .3; ruin.hole.scale.setScalar(Math.max(.05,ease(v,.3,1))); };

    // --- it gets up ---
    act.board = (u,dt,clock) => { hall(0); away(); place(.1,-1.4,Math.PI); const go = ease(clock,.9,3.1), z = lerp(HIM.z,-8.3,go); regent.draw(king(),{x:lerp(HIM.x,0,go),z,yaw:lerp(0,Math.PI,ease(clock,.5,1.1)),state:'prowl',armed:false},palaceFloor({x:0,z}),dt,time); room.shake(.35); if (clock > seen*.8) { seen++; room.burst(seen%2 ? -2 : 2,.1,-7,7,.8); gameSfx.heistSound('groundHit'); } };
    cam.board = u => slide([2.5,.55,-3.1],[2.1,.8,-4.4],[.1,.45,-5],[0,.75,-8.4],ease(u)); cues.board = () => { seen = 1; };
    act.split = (u,dt,clock) => { const v = ease(clock,.5,2.7); hall(v); away(); place(.1,lerp(-1.4,.6,ease(clock,.3,1.6)),Math.PI,dt,clock > .3 && clock < 1.6 ? 1 : 0); room.shake(1); shake = Math.max(shake,.1); const k = king(); if (k) { regent.dress(k); k.root.visible = v < .8; k.root.scale.setScalar(1.25); k.root.position.set(SEAT.x,SEAT.y-7*v,SEAT.z); k.root.rotation.set(0,0,0); k.play('king'); k.update(dt,time); } if (clock > seen*.3) { seen++; const a = seen*2.4; room.burst(Math.sin(a)*2.6,.4,-9.2+Math.cos(a)*1.6,8,1.3); if (seen%3 === 0) gameSfx.heistSound('obstacleHit'); } };
    cam.split = u => slide([-3,1.5,-2.6],[-2.6,2.3,-1.6],[0,1.4,-9.6],[0,.5,-9.6],ease(u)); cues.split = () => { seen = 0; gameSfx.heistSound('obstacleHit'); };
    act.up = (u,dt,clock) => { hall(1); away(); place(.3,-2.7,Math.PI); const v = 1-(1-clamp((clock-.3)/2.9,0,1))**2.2; machine({x:0,z:lerp(-9.3,-8.2,v),y:lerp(-6.6,.25,v),lean:.35*(1-v),move:clock > 2.9 ? 'vacuum' : '',state:clock > 2.9 ? 'strike' : 'stalk'},dt); pilot(dt,0); room.shake(.6*(1-v)); if (clock > seen*.42 && clock < 3) { seen++; shake = Math.max(shake,.1); room.burst((seen%3-1)*2.2,.5,-8.2,10,1.5); gameSfx.heistSound(seen%2 ? 'groundHit' : 'obstacleHit'); } if (clock > 3 && seen < 99) { seen = 99; shake = .2; gameSfx.xeno('scream'); gameSfx.playUfoEnter(); } };
    cam.up = u => slide([1.3,.34,-.3],[1.05,.42,.2],[0,1.2,-8],[0,2.95,-8],ease(u,0,.8)); cues.up = () => { seen = 0; knight.cut(); };
    act.pilot = (u,dt) => { hall(1); away(); place(0,1.4,Math.PI); machine({x:0,z:-7,y:.12},dt); pilot(dt,.1*Math.sin(time),u > .45 ? 'point' : 'king'); };
    cam.pilot = u => slide([1.25,3.35,-3.5],[.75,3.4,-4.35],[0,3.35,-6.9],[0,3.4,-6.9],ease(u)); cues.pilot = () => { knight.cut(); gameSfx.playRatSqueak(); };
    act.foot = (u,dt,clock) => { hall(1); away(); const mark = {x:-.95,z:-1.6}, hop = ease(clock,.75,1.05); place(lerp(.1,.75,hop),lerp(-1.5,-1.1,hop),Math.PI); cat.position.y += .3*Math.sin(hop*Math.PI); const t0 = .95-clock; machine({x:0,z:-5.2,mark,move:'stomp',state:t0 > 0 ? 'shake' : 'strike',t:Math.max(0,t0),span:1,gone:Math.max(0,-t0)*1.2},dt); pilot(dt,0,'king'); if (t0 <= 0 && !seen) { seen = 1; shake = .4; room.burst(mark.x,.15,mark.z,34,1.4); gameSfx.heistSound('groundHit'); gameSfx.heistSound('obstacleHit'); } };
    cam.foot = u => slide([2.6,.5,1.1],[2.5,.6,1.3],[-.1,1.1,-1.8],[-.1,.65,-1.7],ease(u,0,.55)); cues.foot = () => { seen = 0; knight.cut(); };
    // A keg, a cat, and a foot that does not look where it is going.
    act.trick = (u,dt,clock) => {
        hall(1); away(); const run = ease(clock,.1,1.3), hop = ease(clock,3.05,3.4), down = clock > 3.3, mark = {x:-2,z:1.3}, keg = knight.kegs[0];
        place(lerp(lerp(.6,-1.6,run),.5,hop),lerp(lerp(-.8,1.5,run),2.3,hop),clock < 1.4 ? -.76 : 2.75,dt,clock > .1 && clock < 1.3 ? 1 : 0); cat.position.y += .35*Math.sin(hop*Math.PI);
        keg.visible = !down; keg.scale.setScalar(1.1); keg.position.set(-2.3,0,1.8);
        // It lifts its foot, the cat is gone, and what is left under the foot is powder.
        machine({x:0,z:-4.6,yaw:-.2,mark,move:clock > 3.75 ? '' : 'stomp',state:clock > 3.75 ? 'reel' : down ? 'strike' : 'shake',t:down ? 0 : clock < 3.1 ? lerp(1,.4,ease(clock,1.2,2.6)) : lerp(.4,0,(clock-3.1)/.2),span:1,gone:0},dt); pilot(dt,-.2,down ? 'gasp' : 'point');
        if (down && !seen) { seen = 1; shake = .4; knight.blast(-2.2,.5,1.7,true); room.burst(-2.2,.3,1.7,40,1.7); gameSfx.heistSound('obstacleHit'); gameSfx.heistSound('groundHit'); gameSfx.playShieldBreak(); }
        if (down && dt > 0 && clock > 3.6+seen*.25) { seen++; knight.knee(spot); knight.blast(spot.x,spot.y,spot.z,false); }
    };
    cam.trick = u => slide([.9,.6,5.2],[.7,1,5.9],[-1.6,.6,.6],[-1.1,1.5,-.8],ease(u,0,.75)); cues.trick = () => { seen = 0; knight.cut(); };

    // --- it goes down ---
    act.flicker = (u,dt,clock) => { hall(1); away(); const f = {x:.12*Math.sin(clock*9),z:-4.6,yaw:lerp(clamp(from.yaw,-.5,.5),0,ease(u,0,.4))}; place(.6,.6,Math.PI); machine({...f,state:'reel',open:1},dt,3); pilot(dt,f.yaw,'gasp'); shake = Math.max(shake,.04); if (clock > seen*.4) { seen++; knight.core(spot); knight.blast(spot.x+(seen%3-1)*.7,spot.y+(seen%2)*.8,spot.z,false); gameSfx.heistSound(seen%2 ? 'obstacleHit' : 'groundHit'); } };
    cam.flicker = u => slide([2,1.5,1],[1.3,2.5,-.3],[0,2.2,-4.6],[0,2.9,-4.6],ease(u)); cues.flicker = () => { seen = 0; };
    // Backwards, one step after the other, and both arms look for something to hold on to.
    act.stagger = (u,dt,clock) => {
        hall(1); away(); place(.6,.2,Math.PI); const go = ease(clock,.1,2.5), sway = .16*Math.sin(clock*5.2);
        machine({x:.25*Math.sin(clock*2.6),z:lerp(-4.6,-8.3,go),y:.3*ease(clock,1.6,2.4),yaw:.1*Math.sin(clock*3),state:'reel',open:1,walk:.95,flail:true,lean:-.12+sway,tip:.1*u+.06*Math.sin(clock*5.2)},dt,3); pilot(dt,0,'gasp',true,.1*u);
        if (clock > .35+seen*.55) { seen++; shake = Math.max(shake,.2); room.burst(seen%2 ? -1 : 1,.2,lerp(-4.6,-8.3,go),12,1.1); gameSfx.heistSound('groundHit'); knight.core(spot); knight.blast(spot.x,spot.y,spot.z,false); }
    };
    cam.stagger = u => slide([2.9,.7,-2.2],[3.1,.9,-3.6],[0,2,-5.6],[0,1.9,-8.8],ease(u)); cues.stagger = () => { seen = 0; };
    // The heel finds no floor. It goes over like a cupboard, through the wall behind the throne, and is gone.
    act.topple = (u,dt,clock) => {
        hall(1); away(); place(.6,.2,Math.PI); const v = clamp(clock/1.25,0,1), hit = clock > 1.25, down = clamp((clock-1.25)/1.5,0,1), tip = .1+.72*v*v*v+1.05*ease(down,0,.8);
        const foe = {x:0,z:lerp(-8.3,-9.7,v*v)-3.4*down,y:lerp(.3,-.2,v)-8.5*down*down,yaw:0,tip,state:'reel',open:1,flail:true};
        machine(foe,dt,3); if (down >= 1) knight.root.visible = false;
        // Out of the chest at the last moment, back to the edge.
        const j = clamp((clock-1.05)/.95,0,1), k = king(); pilot(dt,0,'gasp',true,tip); if (k && j > 0) { knight.seat(spot); if (seen < 1) leap.copy(spot); k.root.position.set(lerp(leap.x,.9,j),lerp(leap.y,-.55,j*j)+1.1*Math.sin(j*Math.PI),lerp(leap.z,-7.5,ease(j))); k.root.rotation.set(-.5*Math.sin(j*Math.PI),lerp(0,.4,j),0,'YXZ'); }
        if (hit) { ruin.breach.visible = true; ruin.breach.scale.setScalar(lerp(.45,1,ease(clock,1.25,1.5))); }
        if (hit && !seen) { seen = 1; shake = .55; for (const x of [-1.3,0,1.3]) room.burst(x,2.9,-12,22,2); knight.blast(0,3,-12.2,true); gameSfx.heistSound('obstacleHit'); gameSfx.heistSound('finalHit'); gameSfx.playShieldBreak(); }
        if (hit && clock > 1.3+seen*.3 && seen < 5) { seen++; shake = Math.max(shake,.25); room.burst((seen%3-1)*1.8,1.2,-11.8,16,1.5); knight.blast((seen%3-1)*1.4,1.4,-12.2,seen%2 === 0); gameSfx.heistSound(seen%2 ? 'groundHit' : 'obstacleHit'); }
    };
    cam.topple = u => slide([3.3,1.5,-3.9],[2.9,1.9,-3.4],[0,2.5,-9.4],[0,1.7,-10.6],ease(u)); cues.topple = () => { seen = 0; };

    // --- the ledge ---
    /** Where the two of them are while the King hangs there. `lift` is 0 at the beginning and 1 when he is up. */
    function hang(dt,lift,slip = 0,clock = 0) {
        room.mood(.25); ruin.ledge.visible = true; knight.show(false); away(); const reach = 1-ease(lift,.75,1);
        cat.visible = true; cat.position.set(LEDGE-.02,.02,-.4-.6*lift-.05*Math.sin(clock*9)*(1-lift)); cat.rotation.set(.3*reach,0,0,'YXZ'); stride?.step(lift*7+clock*.4,.35);
        const k = king(); if (!k) return; regent.dress(k); if (k.staff) k.staff.visible = false; if (k.crown) k.crown.visible = false; k.root.visible = true; k.root.scale.setScalar(1);
        const up = ease(lift,.74,1); k.root.position.set(LEDGE+.05*Math.sin(clock*2.3)*(1-lift),lerp(lerp(-.85,-.02,lift),0,up)-.3*slip,lerp(.24,-.42,up)); k.root.rotation.set(.06*Math.sin(clock*3)*(1-up),Math.PI,.09*Math.sin(clock*2.3)*(1-up),'YXZ'); k.play('gasp'); k.update(dt,time); room.cheese.visible = false;
    }
    /** The camera for it: another side after every miss. */
    function watch(side,u) { const s = side%2 ? -1 : 1; eye.set(LEDGE+s*lerp(1.9,1.6,u),lerp(.62,.5,u),lerp(1.75,1.55,u)); aim.set(LEDGE,lerp(-.42,-.2,u),-.1); }
    /** Alone at the edge: the cat is somewhere in the hall. */
    const far = (x,z,yaw,dt = 0,pace = 0) => { cat.position.set(LEDGE+x,.02,z); cat.rotation.set(0,yaw,0); if (pace) { stride.phase = (stride.phase ?? 0)+dt*13*pace; stride.step(stride.phase,1); } else stride?.rest(); };
    // He comes down out of the air and gets hold of the carpet. The crown does not. Far below something large arrives.
    act.cling = (u,dt,clock) => {
        const f = 1-ease(clock,0,.34); hang(dt,0,clock > .34 ? .55*Math.exp(-(clock-.34)*4) : 0,clock); far(-1.7,-4.6,Math.PI*.85); const k = king(); if (k && f > 0) { k.root.position.y += 1.5*f; k.root.position.z += 1.1*f; }
        const c = ruin.crown, g = clamp((clock-.4)/1.5,0,1); c.visible = g < 1; c.position.set(.3+.75*g,.35-5.6*g*g+.7*Math.sin(g*Math.PI*.6),.6+.9*g); c.rotation.set(g*7,g*4,g*3);
        const boom = clamp((clock-1.5)/.7,0,1); ruin.ember.material.color.setHex(0x8a2c10).lerp(FLAME,boom > 0 ? 1-boom : 0);
        if (clock > .34 && !seen) { seen = 1; shake = .14; gameSfx.playSkillHit(1); gameSfx.playRatSqueak(); room.burst(LEDGE,.05,.1,12,.6); } if (clock > 1.5 && seen < 2) { seen = 2; shake = .3; gameSfx.heistSound('groundHit'); gameSfx.heistSound('obstacleHit'); }
    };
    cam.cling = u => slide([LEDGE+2.5,1.25,2.5],[LEDGE+1.9,.95,1.9],[LEDGE+.1,-.35,.1],[LEDGE,-.5,0],ease(u)); cues.cling = () => { seen = 0; };
    // Nobody is there to help. He tries it himself, twice, and each time he hangs a little lower.
    act.climb = (u,dt,clock) => {
        const one = ease(clock,.2,1.1)*(1-ease(clock,1.15,1.35)), two = ease(clock,1.7,2.4)*(1-ease(clock,2.5,2.68)); hang(dt,.42*one+.3*two,clock > 2.6 ? .35*Math.min(1,(clock-2.6)*6) : clock > 1.3 && clock < 1.7 ? .4*(1.7-clock)*2.5 : 0,clock*1.4); far(-1.7,-4.6,Math.PI*.85);
        if (clock > 1.2 && !seen || clock > 2.55 && seen < 2) { seen++; shake = .1; room.burst(LEDGE,.05,.12,10,.6); gameSfx.playStun(); gameSfx.playRatSqueak(); }
    };
    cam.climb = u => slide([LEDGE-1.15,.55,1.5],[LEDGE-.95,.42,1.25],[LEDGE+.05,-.2,0],[LEDGE+.05,-.3,0],ease(u)); cues.climb = () => { seen = 0; };
    // The cat hears it, looks round, and there are two paws at the edge.
    act.see = (u,dt,clock) => { hang(dt,.12+.04*Math.sin(clock*7),0,clock); const turn = ease(clock,.7,1.15); far(.42,-1.35,lerp(-Math.PI*.8,-.22,turn)); if (turn > .5 && clock < 1.9) cat.position.y += .1*Math.max(0,Math.sin((clock-.95)*Math.PI/.3))*(clock < 1.25 ? 1 : 0); if (clock > .95 && !seen) { seen = 1; gameSfx.playMeow(); } };
    cam.see = u => slide([LEDGE+.85,.52,1.15],[LEDGE+.75,.45,.8],[LEDGE+.2,.08,-1],[LEDGE+.28,.12,-1.2],ease(u,.15,.8)); cues.see = () => { seen = 0; };
    act.dash = (u,dt,clock) => { hang(dt,0,0,clock); const go = ease(clock,0,.75); if (go < 1) far(lerp(.42,-.02,go),lerp(-1.35,-.4,go),lerp(-.43,0,ease(go,.7,1)),dt,1); else if (!seen) { seen = 1; shake = .06; gameSfx.playLand(); } };
    cam.dash = u => slide([LEDGE-2.3,.7,.9],[LEDGE-1.9,.62,1.75],[LEDGE-.3,.1,-.9],[LEDGE,-.42,-.1],ease(u)); cues.dash = () => { seen = 0; };
    act.pull = (u,dt,clock) => { ruin.crown.visible = false; hang(dt,lerp(PULLED,1,ease(clock,.1,1.8)),0,clock); if (clock > 1.6 && !seen) { seen = 1; gameSfx.playLand(); } };
    cam.pull = u => slide([LEDGE+1.7,.5,1.6],[LEDGE+2.1,.7,1.5],[LEDGE,-.1,-.1],[LEDGE,.35,-.7],ease(u)); cues.pull = () => { seen = 0; gameSfx.playSkillHit(3); };
    /** They sit next to each other at the edge and look down. */
    function rest(dt,look = 0,move = 'sit') { room.mood(.25); ruin.ledge.visible = true; ruin.crown.visible = false; knight.show(false); away(); cat.visible = true; cat.position.set(LEDGE-.62,.02,-.62); cat.rotation.set(0,look ? .85 : .12,0); stride?.rest(); const k = king(); if (!k) return; regent.dress(k); if (k.staff) k.staff.visible = false; if (k.crown) k.crown.visible = false; k.root.visible = true; k.root.scale.setScalar(1.15); k.root.position.set(LEDGE+.45,.02,-.5); k.root.rotation.set(0,look < 0 ? -.8 : -.15,0,'YXZ'); k.play(move); k.update(dt,time); }
    act.why = (u,dt) => rest(dt,u > .35 ? -1 : 0); cam.why = u => slide([LEDGE+.4,.62,2.7],[LEDGE+.25,.62,2.4],[LEDGE,.38,-.6],[LEDGE,.38,-.6],ease(u));
    act.what = (u,dt) => rest(dt,1); cam.what = u => slide([LEDGE-.1,.4,.62],[LEDGE-.15,.4,.55],[LEDGE-.52,.27,-.6],[LEDGE-.52,.28,-.6],ease(u)); cues.what = () => gameSfx.playMeow();
    act.whyme = (u,dt) => rest(dt,-1); cam.whyme = u => slide([LEDGE-.6,.66,1.15],[LEDGE-.45,.66,1],[LEDGE+.45,.5,-.5],[LEDGE+.45,.52,-.5],ease(u));
    act.dunno = (u,dt) => rest(dt,u < .6 ? 1 : 0); cam.dunno = u => slide([LEDGE-.1,.42,.75],[LEDGE-.2,.4,.45],[LEDGE-.52,.27,-.6],[LEDGE-.55,.28,-.6],ease(u)); cues.dunno = () => gameSfx.playMeow();
    act.laugh = (u,dt) => rest(dt,0,u > .2 && u < .7 ? 'nervous' : 'sit'); cam.laugh = u => slide([LEDGE+.3,.7,2.6],[LEDGE+.2,1.1,3.7],[LEDGE,.4,-.6],[LEDGE,.6,-.8],ease(u)); cues.laugh = () => gameSfx.playRatSqueak();

    function calm() { ruin.ember.material.color.setHex(0x8a2c10); stride?.rest(); stride = null; cat.rotation.set(0,cat.rotation.y,0); knight.kegs[0].visible = false; }
    return {
        film,
        /** `at` is where the machine stands at that moment. */
        start(which,done,at) { if (at) from = {x:at.x,z:at.z,yaw:Math.atan2(Math.sin(at.yaw),Math.cos(at.yaw))}; seen = shake = 0; stride = catStride(player.catModel); regent.cut(); films.now = SHOTS[which].map(([id,s]) => [id,s,[0,0,0],[0,0,0],[0,0,0],[0,0,0]]); film.start('now',() => { calm(); done(); }); },
        stop() { if (film.active) { film.stop(); calm(); } },
        /** One frame of the rescue, which is played and not watched. */
        rescue(dt,clock,lift,slip,side,tug = 0) { time = clock; stride ??= catStride(player.catModel); hang(dt,lift*PULLED,slip-.35*Math.sin(tug*Math.PI),clock+tug*2); ruin.crown.visible = false; watch(side,lift); shake = Math.max(0,shake-dt*.5); look(clock); },
        /** The jolt of a pull that worked, or of a paw that slipped. */
        tug(good) { shake = good ? .16 : .1; room.burst(LEDGE,.05,.05,good ? 16 : 8,good ? .7 : .5); },
        tableau(dt,clock){time=clock;rest(dt,-1);room.glow.position.set(LEDGE,.95,.65);},
        rested:calm,
        frame(dt,clock) {
            time = clock; const id = film.shot; film.frame(dt,eye,aim,camera.aspect); if (!film.active) return;
            // A cut: everybody is in place on the very first frame.
            if (film.shot !== id) during[film.shot](0,0,0);
            cam[film.shot]?.(now.u,now.clock); shake = Math.max(0,shake-dt*.35); look(clock);
        }
    };
    function look(clock) {
        room.glow.position.set(cat.position.x+.8,cat.position.y+1.7,cat.position.z+(cat.position.x > 80 ? 1.7 : -.4)); const wide = Math.max(1,1.25/camera.aspect); if (wide > 1) eye.sub(aim).multiplyScalar(wide).add(aim);
        if (!still.matches) { eye.x += .012*Math.sin(clock*1.7)+shake*.5*Math.sin(clock*61); eye.y += .012*Math.sin(clock*2.3+1)+shake*.5*Math.sin(clock*53+2); }
        camera.position.copy(eye); camera.lookAt(aim);
    }
}
