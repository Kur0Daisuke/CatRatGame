import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BUILD} from './alienModels.js';
import {FOES,SLAM} from './defenseRules.js';
import {PERFECT_WINDOW} from './fightRules.js';
import {warnSign} from './fightMarks.js';
import {sampleTerrainNormal} from '../core/collision.js';

// Everybody the Collector sends, with the signs of the Fight Club around them: a mark above whoever is about to strike, a lane
// or a circle where it will land, a green ring under whoever is open. And below that, all sparks and smoke of the battle.

const {sin,cos,PI,max,min} = Math,TAU = PI*2,{lerp,damp} = T.MathUtils;

const at = new T.Object3D();
/** Welds [shape, material, x, y, z, w, h, d, rx, ry, rz] into one mesh for every material. */
export function weld(list) {
    const g = new T.Group(),by = new Map();
    for (const [geo,mat,x = 0,y = 0,z = 0,w = 1,h = w,d = w,rx = 0,ry = 0,rz = 0] of list) {
        at.position.set(x,y,z); at.scale.set(w,h,d); at.rotation.set(rx,ry,rz,'YXZ'); at.updateMatrix();
        const part = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(at.matrix); for (const k of Object.keys(part.attributes)) if (!['position','normal','uv'].includes(k)) part.deleteAttribute(k);
        if (!by.has(mat)) by.set(mat,[]); by.get(mat).push(part);
    }
    for (const [mat,parts] of by) { const m = new T.Mesh(mergeGeometries(parts),mat); m.castShadow = !mat.isMeshBasicMaterial; m.receiveShadow = !mat.isMeshBasicMaterial; g.add(m); }
    return g;
}

const flatUp = new T.Vector3(0,1,0),tilt = new T.Vector3(),lean = (o,p) => { const n = sampleTerrainNormal(p.x,p.z); o.quaternion.setFromUnitVectors(flatUp,tilt.set(n.x,n.y,n.z).normalize()); };
const MOOD = {red:new T.Color(0xff4a30),white:new T.Color(0xfff4d8),blue:new T.Color(0x58dcff),gold:new T.Color(0xffd256),green:new T.Color(0x9dff8a),dim:new T.Color(0x7a2a1c)};
const flat = (color,opacity) => new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,fog:false,polygonOffset:true,polygonOffsetFactor:-3});

/** Everybody who can be on the lawn at the same time, with the marks that belong to them. */
export function createFoes(scene,floor) {
    const slope = floor.flat ? o => o.quaternion.identity() : lean;
    const root = new T.Group(),pools = {},crowd = {crawler:10,drone:6,collector:2,leech:8,sentinel:4}; scene.add(root);
    for (const [kind,n] of Object.entries(crowd)) pools[kind] = Array.from({length:n},() => { const one = BUILD[kind](); one.g.rotation.order = 'YXZ'; root.add(one.g); one.g.visible = false; one.kind = kind; one.was = new T.Vector3(); one.pace = 0; return one; });
    // Where a blow is going to land: a lane that fills, or a circle that fills.
    const strip = new T.PlaneGeometry(1,1).rotateX(-PI/2).translate(0,0,.5),disc = new T.CircleGeometry(1,40).rotateX(-PI/2),rim = new T.RingGeometry(.93,1,48).rotateX(-PI/2),lane = [],spot = [];
    for (let i = 0;i < 3;i++) { lane.push([flat(0xff5a3c,.2),flat(0xff7a4c,.5)].map((m,k) => { const o = new T.Mesh(strip,m); o.renderOrder = 4+k; root.add(o); o.visible = false; return o; })); spot.push([[disc,flat(0xff5a3c,.17)],[disc,flat(0xff7a4c,.4)],[rim,flat(0xffb79a,.95)]].map(([g,m],k) => { const o = new T.Mesh(g,m); o.renderOrder = 4+k; root.add(o); o.visible = false; return o; })); }
    const halo = Array.from({length:10},() => { const o = new T.Mesh(rim,flat(0x58dcff,.8)); root.add(o); o.visible = false; return o; });
    // Health only shows once somebody has been hurt.
    const back = new T.PlaneGeometry(1,1),bars = Array.from({length:10},() => { const g = new T.Group(),a = new T.Mesh(back,new T.MeshBasicMaterial({color:0x120c10,transparent:true,opacity:.75,depthTest:false,fog:false})),b = new T.Mesh(back,new T.MeshBasicMaterial({color:0xff7a4c,transparent:true,depthTest:false,fog:false})); a.scale.set(.72,.09,1); a.renderOrder = 18; b.renderOrder = 19; g.add(a,b); root.add(g); g.visible = false; return {g,b}; });
    // The mark above an attacker: yellow while it thinks, red when it means it. And the ring that closes on the cat.
    const marks = Array.from({length:6},() => { const o = new T.Sprite(new T.SpriteMaterial({map:warnSign(),depthTest:false,transparent:true,fog:false})); o.renderOrder = 20; o.visible = false; root.add(o); return o; }),timer = new T.Mesh(rim,flat(0xffffff,1)); timer.renderOrder = 9; timer.visible = false; root.add(timer);
    const cast = new Map();
    function actor(e) { let one = cast.get(e.id); if (!one) { one = pools[e.kind].find(o => !o.g.visible); if (!one) return null; cast.set(e.id,one); one.g.visible = true; one.was.set(e.x,0,e.z); one.pace = 0; one.fresh = true; } return one; }
    return {
        root,pools,
        clear() { cast.clear(); for (const list of Object.values(pools)) for (const o of list) o.g.visible = false; for (const o of [...lane,...spot].flat()) o.visible = false; for (const o of halo) o.visible = false; for (const o of bars) o.g.visible = false; for (const o of marks) o.visible = false; timer.visible = false; },
        /** `look` is the camera. `prey` is whom the next blow would hit. */
        draw(game,time,dt,look,prey) {
            const alive = new Set(game.enemies.map(e => e.id)); for (const [id,one] of cast) if (!alive.has(id)) { one.g.visible = false; cast.delete(id); }
            let l = 0,s = 0,h = 0,b = 0,w = 0; for (const o of marks) o.visible = false; for (const o of [...lane,...spot].flat()) o.visible = false; for (const o of halo) o.visible = false; for (const o of bars) o.g.visible = false;
            for (const e of game.enemies) {
                // A part of the Colossus has a body already. It only gets a ring and its health.
                if (e.boss) {
                    const y = floor(e.x,e.z),core = e.kind === 'core'; if (h < halo.length) { const o = halo[h++]; o.visible = true; o.material.color.copy(MOOD.green); o.material.opacity = .95; o.position.set(e.x,y+.1,e.z); o.scale.setScalar((core ? 2.1 : 1.75)+.12*sin(time*11)); }
                    if (!core && b < bars.length) { const {g,b:bar} = bars[b++],k = e.hp/e.most; g.visible = true; g.position.set(e.x,y+2.1,e.z); g.quaternion.copy(look.quaternion); bar.scale.set(.68*k,.055,1); bar.position.x = -.34*(1-k); bar.material.color.copy(MOOD.gold); } continue;
                }
                const one = actor(e); if (!one) continue; const y = floor(e.x,e.z),moved = Math.hypot(e.x-one.was.x,e.z-one.was.z); if (dt > 0) one.pace = damp(one.pace,min(1,moved/dt/2),12,dt); one.was.set(e.x,0,e.z);
                const drop = e.state === 'drop' ? max(0,e.t)/.8 : 0; one.g.position.set(e.x,y+drop*drop*26,e.z); one.g.rotation.set(0,e.yaw,0); const size = e.thief ? 1.15 : 1,squash = drop || e.hurt <= 0 ? 0 : e.hurt/.22*.16; one.g.scale.set(size*(1+squash),size*(1-squash),size*(1+squash));
                one.draw(e,time,one.fresh ? 0 : dt,{pace:one.pace,flip:e.state === 'open' && e.kind === 'crawler',held:game.squad.some(g => g.act === 'hold' && g.foe === e) ? 1 : 0}); one.fresh = false;
                const helpless = e.state === 'open' || e.state === 'stun' && e.kind !== 'collector',mood = e.hurt > .1 ? MOOD.white : e.state === 'tell' ? sin(time*38) > -.2 ? MOOD.white : MOOD.red : game.recon > 0 ? MOOD.gold : helpless ? MOOD.blue : e.state === 'latch' ? MOOD.blue : MOOD.red;
                for (const m of one.eyes) m.color.copy(mood); one.core?.color.copy(game.recon > 0 ? MOOD.gold : MOOD.blue);
                if (e.state === 'tell' && w < marks.length) { const real = !e.bluff && e.t < .5,o = marks[w++]; o.visible = true; o.position.set(e.x+(real ? .014*sin(time*70) : 0),y+{crawler:1.05,drone:2.35,sentinel:2.25}[e.kind],e.z); o.scale.setScalar(real ? .52 : .38); o.material.color.copy(real ? MOOD.red : MOOD.gold); }
                if (['tell','strike'].includes(e.state) && e.mark) {
                    const u = e.state === 'strike' ? 1 : 1-e.t/FOES[e.kind].tell;
                    if (e.kind === 'sentinel' && s < spot.length) { const [a,c,r] = spot[s++],m = floor(e.mark.x,e.mark.z); for (const [o,k,up] of [[a,1,.05],[c,u,.06],[r,1,.07]]) { o.visible = true; o.position.set(e.mark.x,m+up+.03,e.mark.z); slope(o,e.mark); o.scale.setScalar(SLAM*max(.01,k)); } }
                    else if (l < lane.length) { const from = e.from && e.state === 'strike' ? e.from : e,len = Math.hypot(e.mark.x-from.x,e.mark.z-from.z),m = floor(e.mark.x,e.mark.z),n = floor(from.x,from.z); for (const [i,o] of lane[l++].entries()) { o.visible = true; o.position.set(from.x,n+.07+i*.01,from.z); o.rotation.set(0,Math.atan2(e.mark.x-from.x,e.mark.z-from.z),0); o.rotation.order = 'YXZ'; o.rotation.x = -Math.atan2(m-n,len); o.scale.set(e.kind === 'drone' ? 1.15 : .8,1,len*(i ? u : 1)); } }
                }
                if ((e.state === 'open' || e === prey) && !drop && h < halo.length) { const o = halo[h++]; o.visible = true; o.material.color.copy(e.state === 'open' ? MOOD.green : MOOD.gold); o.material.opacity = e.state === 'open' ? .9 : .5; o.position.set(e.x,y+.06,e.z); o.scale.setScalar(FOES[e.kind].size*(e.state === 'open' ? 1.15+.12*sin(time*11) : 1.1)); }
                if (e.hp < e.most && b < bars.length) { const {g,b:bar} = bars[b++],k = e.hp/e.most; g.visible = true; g.position.set(e.x,y+{crawler:.95,drone:e.state === 'open' ? .95 : 2.15,collector:3.45,leech:.95,sentinel:2.05}[e.kind],e.z); g.quaternion.copy(look.quaternion); bar.scale.set(.68*k,.055,1); bar.position.x = -.34*(1-k); bar.material.color.copy(e.kind === 'sentinel' && e.state !== 'open' ? MOOD.white : MOOD.red); }
            }
            const left = game.warning(),cat = game.cat; timer.visible = left < .85; if (timer.visible) { const now = left <= PERFECT_WINDOW+.03; timer.position.set(cat.x,floor(cat.x,cat.z)+.1,cat.z); slope(timer,cat); timer.scale.setScalar(.5+2*left); timer.material.color.set(now ? 0x7ff0ff : 0xffffff); timer.material.opacity = now ? 1 : .3+.6*(1-left/.85); }
        }
    };
}

const up = new T.Vector3(0,1,0),dir = new T.Vector3(),tone = new T.Color(),turn = new T.Quaternion(),size = new T.Vector3(),matrix = new T.Matrix4(),spinner = new T.Euler();
/** Sparks, smoke, shock waves, claw marks, tracers and scorched grass. Everything is made once and used again. */
export function createBlasts(scene,floor) {
    const slope = floor.flat ? o => o.quaternion.identity() : lean;
    const root = new T.Group(); scene.add(root);
    const N = 260,chips = new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({fog:false}),N),bits = Array.from({length:N},() => ({p:new T.Vector3(),v:new T.Vector3(),left:0,span:1,size:.05,long:1,fall:9})); let next = 0; chips.frustumCulled = false; root.add(chips);
    for (let i = 0;i < N;i++) { chips.setColorAt(i,tone.set(0xffffff)); chips.setMatrixAt(i,matrix.makeScale(0,0,0)); }
    const soft = document.createElement('canvas'); soft.width = soft.height = 128; { const c = soft.getContext('2d'); for (let i = 0;i < 26;i++) { const a = i*2.4,r = 6+i*1.35,x = 64+sin(a)*r*.8,y = 64+cos(a)*r*.8,g = c.createRadialGradient(x,y,1,x,y,30-i*.5); g.addColorStop(0,'rgba(255,255,255,.2)'); g.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0,0,128,128); } } const cloud = new T.CanvasTexture(soft);
    const pool = (n,make) => { const list = Array.from({length:n},() => { const o = make(); o.visible = false; root.add(o); return {o,left:0,span:1}; }); let i = 0; return {list,take(span) { const e = list[i = (i+1)%n]; e.left = e.span = span; e.o.visible = true; return e; }}; };
    const puffs = pool(46,() => new T.Sprite(new T.SpriteMaterial({map:cloud,transparent:true,depthWrite:false,fog:false}))),flares = pool(14,() => new T.Sprite(new T.SpriteMaterial({map:cloud,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false})));
    const waves = pool(12,() => new T.Mesh(new T.RingGeometry(.8,1,56).rotateX(-PI/2),flat(0xffffff,1))),burns = pool(12,() => { const m = flat(0x070504,.7); m.map = cloud; m.polygonOffsetFactor = -2; return new T.Mesh(new T.PlaneGeometry(2,2).rotateX(-PI/2),m); });
    // Three claws and not one line.
    const claw = (() => { const parts = [-.13,0,.13].map((o,i) => { const s = new T.Shape(),R = 1+o,w = i === 1 ? .055 : .036; for (let k = 0;k <= 22;k++) { const a = -1.15+k/22*2.3,q = w*sin(PI*k/22); s[k ? 'lineTo' : 'moveTo'](sin(a)*(R+q),cos(a)*(R+q)); } for (let k = 22;k >= 0;k--) { const a = -1.15+k/22*2.3,q = w*sin(PI*k/22); s.lineTo(sin(a)*(R-q),cos(a)*(R-q)); } return new T.ShapeGeometry(s); }); return mergeGeometries(parts).rotateX(PI/2); })();
    const claws = pool(5,() => { const m = flat(0xffffff,1); m.blending = T.AdditiveBlending; m.depthTest = false; const o = new T.Mesh(claw,m); o.rotation.order = 'YXZ'; o.renderOrder = 12; return o; }),bolts = pool(26,() => new T.Mesh(new T.CylinderGeometry(1,1,1,8,1,true).translate(0,.5,0),new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false})));
    const all = [puffs,flares,waves,burns,claws,bolts];
    const api = {
        root,
        clear() { for (const p of all) for (const e of p.list) { e.left = 0; e.o.visible = false; } for (const b of bits) b.left = 0; },
        /** `power` is how fast they fly, `long` how much they look like sparks and not like splinters. */
        chips(x,y,z,color,n = 12,power = 4,{long = 2.4,big = .035,fall = 10,lift = 1} = {}) { for (let i = 0;i < n;i++) { const k = next = (next+1)%N,b = bits[k],a = Math.random()*TAU,s = power*(.35+Math.random()*.75); b.p.set(x,y,z); b.v.set(sin(a)*s,(.25+Math.random())*s*lift,cos(a)*s); b.left = b.span = .3+Math.random()*.5; b.size = big*(.6+Math.random()); b.long = long; b.fall = fall; chips.setColorAt(k,tone.set(color).multiplyScalar(.75+Math.random()*.5)); } chips.instanceColor.needsUpdate = true; },
        puff(x,y,z,color,s = 1,span = 1.4,rise = .8,alpha = .5) { const e = puffs.take(span*(.8+Math.random()*.4)); e.o.position.set(x+(Math.random()-.5)*s*.5,y,z+(Math.random()-.5)*s*.5); e.o.material.color.set(color); e.o.material.rotation = Math.random()*TAU; Object.assign(e,{s,rise,alpha}); },
        flare(x,y,z,color,s = 2,span = .22) { const e = flares.take(span); e.o.position.set(x,y,z); e.o.material.color.set(color); e.s = s; },
        wave(x,y,z,color,s = 3,span = .5) { const e = waves.take(span); e.o.position.set(x,y+.1,z); slope(e.o,{x,z}); e.o.material.color.set(color); e.s = s; },
        burn(x,z,s) { const e = burns.take(16); e.o.position.set(x,floor(x,z)+.04,z); slope(e.o,{x,z}); e.o.scale.setScalar(s); },
        bolt(a,b,color,w = .05,span = .16) { const e = bolts.take(span); e.o.position.copy(a); e.o.quaternion.setFromUnitVectors(up,dir.subVectors(b,a).normalize()); e.o.scale.set(w,a.distanceTo(b),w); e.o.material.color.set(color); e.w = w; },
        /** The stroke of a paw, from one side to the other. */
        slash(x,y,z,yaw,side,crit,heavy) { const e = claws.take(heavy ? .3 : .22); e.o.position.set(x,y,z); e.yaw = yaw; e.side = side; e.s = heavy ? 1.35 : 1; e.o.material.color.set(crit ? 0x8be9ff : 0xffe2a0); },
        boom(x,y,z,s = 1,color = 0xffa24a) { api.flare(x,y+.4,z,color,3.3*s,.24); api.flare(x,y+.3,z,0xffffff,1.4*s,.11); api.wave(x,y,z,color,3.2*s,.45); api.chips(x,y+.2,z,color,18*s|0,6*s); api.chips(x,y+.1,z,0x4a3a28,12*s|0,4.4*s,{long:1,big:.06}); for (let i = 0;i < 5;i++) api.puff(x,y+.3+i*.24*s,z,i < 2 ? 0x8a5a3a : 0x3c3a40,1.3*s,1.3+i*.16,.9,.46); },
        update(dt,look) {
            for (let i = 0;i < N;i++) { const b = bits[i]; if (b.left <= 0) continue; b.left -= dt; if (b.left <= 0) { chips.setMatrixAt(i,matrix.makeScale(0,0,0)); continue; } b.v.y -= b.fall*dt; b.p.addScaledVector(b.v,dt); const y = floor(b.p.x,b.p.z)+.02; if (b.p.y < y && b.v.y < 0) { b.p.y = y; b.v.y *= -.35; b.v.x *= .6; b.v.z *= .6; } const k = min(1,b.left/b.span*1.6); size.set(b.size*k,b.size*k*(1+b.long*min(1,b.v.length()/5)),b.size*k); if (b.long > 1) turn.setFromUnitVectors(up,dir.copy(b.v).normalize()); else turn.setFromEuler(spinner.set(b.left*14,b.left*9,i)); chips.setMatrixAt(i,matrix.compose(b.p,turn,size)); }
            chips.instanceMatrix.needsUpdate = true;
            const tick = (p,f) => { for (const e of p.list) if (e.left > 0) { e.left -= dt; if (e.left <= 0) { e.o.visible = false; continue; } f(e,1-e.left/e.span); } };
            tick(puffs,(e,u) => { e.o.position.y += e.rise*dt*(1-u*.6); e.o.scale.setScalar(e.s*(.6+1.5*Math.sqrt(u))); e.o.material.opacity = e.alpha*min(1,u*8)*(1-u); });
            tick(flares,(e,u) => { e.o.scale.setScalar(e.s*(.5+.7*u)); e.o.material.opacity = 1-u*u; });
            tick(waves,(e,u) => { const k = 1-(1-u)**3; e.o.scale.set(e.s*max(.05,k),1,e.s*max(.05,k)); e.o.material.opacity = .85*(1-u); });
            tick(burns,(e,u) => { e.o.material.opacity = .72*min(1,(1-u)*4); });
            tick(claws,(e,u) => { const s = e.side > 0 ? 1 : -1; e.o.rotation.set(-.3,e.yaw+s*lerp(1,-.75,1-(1-u)**2),s*.5); e.o.scale.set(e.s*(.75+.35*u),1,e.s*(.75+.35*u)); e.o.material.opacity = (1-u)**1.4; });
            tick(bolts,(e,u) => { e.o.scale.x = e.o.scale.z = e.w*(1-u); e.o.material.opacity = 1-u; });
        }
    };
    return api;
}
