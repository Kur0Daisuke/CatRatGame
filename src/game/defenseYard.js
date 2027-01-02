import * as T from 'three';
import {sampleTerrainHeight as floor,sampleTerrainNormal} from '../core/collision.js';
import {applyWalkBob} from '../systems/walkBob.js';
import {createActor} from './kingdomActors.js';
import {createShip,shaft} from './collectorShip.js';
import {createColossus} from './colossus.js';
import {flakCannon} from './flakCannon.js';
import {bodyOf,poseOf} from './squadMoves.js';
import {createBlasts,createFoes,weld} from './defenseFoes.js';
import {royalBlade} from './regent.js';
import {crate,barrel,sacks} from './heistProps.js';
import {paint,sardineTank} from './ratshotProps.js';
import {canvas} from './kingdomKit.js';
import {BLAST,gap} from './defenseRules.js';
import {createCollectorParts} from './collectorParts.js';
import {hangers} from './collectorRules.js';

const {sin,cos,PI,max,min,abs} = Math,TAU = PI*2,{lerp,damp} = T.MathUtils;
const vec = (...args) => new T.Vector3(...args),yaw = (a,b) => Math.atan2(b.x-a.x,b.z-a.z),ground = (p,y = 0) => vec(p.x,floor(p.x,p.z)+y,p.z);
const UP = vec(0,1,0);
/** Lays a flat sign on the lawn, slope and all. */
const lay = (o,p,h = .07) => { const n = sampleTerrainNormal(p.x,p.z); o.position.copy(ground(p,h)); o.quaternion.setFromUnitVectors(UP,UP.clone().set(n.x,n.y,n.z).normalize()); };
/** From the shoulder of the King to his paw. */
const REACH = new T.Vector3(.09,.095,-.23);
const mix = (a,b,u) => ({x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u)});

/** Finds places on this lawn that are free of trees, ponds and stones. */
export function layoutFor({local,home,isClear}) {
    const taken = [];
    function spot(p) {
        for (let i = 0;i < 400;i++) { const r = Math.sqrt(i)*.6,a = i*2.4,q = {x:p.x+r*sin(a),z:p.z+r*cos(a)}; if (Math.hypot(q.x,q.z) < 33 && taken.every(v => gap(v,q) > 3.4) && isClear(q)) { taken.push(q); return q; } }
        return p;
    }
    const site = home.site.position,far = Math.hypot(site.x,site.z) || 1,at = ([x,z]) => spot(local(x,0,z));
    // The Colossus wants an open lawn, away from the gate, the house and the cannons.
    const posts = [local(0,0,2),site,...[[-6,31],[13,39],[1,46]].map(([x,z]) => local(x,0,z))]; let arena = {x:0,z:0},best = -Infinity;
    for (let r = 0;r <= 20;r += 2) for (let i = 0;i < (r ? 12 : 1);i++) { const q = {x:r*sin(i*TAU/12),z:r*cos(i*TAU/12)}; let v = -r*.4; for (let k = 0;k < 24;k++) { const a = k*2.4,d = 1.5+k*.33; if (isClear({x:q.x+d*sin(a),z:q.z+d*cos(a)})) v++; } posts.forEach((p,k) => { v -= 3*max(0,(k ? k < 2 ? 15 : 12 : 24)-gap(p,q)); }); if (v > best) { best = v; arena = q; } }
    const guns = [[-6,31],[13,39],[1,46]].map(at);
    return {arena,guns,modules:hangers(guns),gate:local(-1.49,0,3.42),home:spot({x:site.x*(1-5/far),z:site.z*(1-5/far)}),families:[[2,14],[-9,17],[9,20],[-4,23]].map(at),cells:[[-14,26],[12,31],[-6,40]].map(at)};
}

const plain = (color,roughness = .8) => new T.MeshStandardMaterial({color,roughness}),bright = color => new T.MeshBasicMaterial({color,fog:false});
const veil = (color,opacity) => new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,fog:false,polygonOffset:true,polygonOffsetFactor:-2});
const ball = new T.SphereGeometry(1,18,12),box = new T.BoxGeometry(),tube = new T.CylinderGeometry(1,1,1,18),hoop = new T.TorusGeometry(1,.1,8,30);

export function battlefield({scene,library,local,dog,home,player,camera},layout) {
    const root = new T.Group(); scene.add(root); root.visible = false; const cat = player.container;
    const add = (o,p,h = 0,turn = 0,s = 1) => { root.add(o); if (p) o.position.copy(ground(p,h)); o.rotation.y = turn; o.scale.setScalar(s); return o; };
    const ship = createShip(),colossus = createColossus(),fx = createBlasts(root,floor),foes = createFoes(root,floor),parts = createCollectorParts({root,fx,floor,lay,ground}); root.add(ship.root,colossus.root); colossus.root.visible = false;

    // --- friends ---
    // Next to them the cat has to stay the largest thing in the picture. A rat on two legs is barely taller than the cat on four.
    const SMALL = .52,actors = [];
    function ally(role,size = 1.35,n = 0) {
        if (!library) return {root:add(new T.Group()),play() {},update() {}};
        const a = createActor(library,role,n); root.add(a.root); a.root.scale.multiplyScalar(size*SMALL); a.root.rotation.order = 'YXZ'; a.home = a.root.scale.x; actors.push(a); return a;
    }
    const king = ally('king',1.6),scout = ally('runner',1.3),tech = ally('mechanic'),runner = ally('porter',1.2),squad = ['boxer','ninja','tank','champion'].map(k => Object.assign(ally(k,1.42),{kind:k})),leapers = [0,1,2].map(i => ally('miner',1.2,i)),herald = ally('musician',1.25,1);
    const families = [0,1,2,3].map(i => ({mother:ally('parent',1.35),child:ally('child',1.45,i)})),guests = [ally('elder',1.3),ally('tourist',1.25,1),ally('child',1.4,1)];
    if (king.crown) king.crown.visible = false; if (king.staff) king.staff.visible = false;
    const blade = royalBlade(); blade.scale.setScalar(.6); king.root.add(blade); let paw = null; king.root.traverse(o => { if (o.isBone && /^FR(_|$)/.test(o.name)) paw = o; }); const grip = vec(),lean = new T.Quaternion(),facing = new T.Quaternion();
    const tank = sardineTank(); root.add(tank.root); tank.root.scale.setScalar(.72); let rolled = 0;

    // --- the front line at the gate, and what is left of the lawn ---
    const timber = plain(0x8a6238,.95),camp = [[-4.4,5.6,.5,sacks(3)],[-3.5,6.6,.2,crate(5)],[4.7,6.5,-.4,sacks(8)],[5.6,5.5,-.7,barrel(4)],[-5.3,4.5,1,barrel(9)]].map(([x,z,a,o]) => add(o,local(x,0,z),0,a,.85));
    for (const [x,z,a] of [[-2.9,7.9,.35],[3.4,8.1,-.3]]) { const stakes = weld([...[-1,-.5,0,.5,1].flatMap(k => [[new T.ConeGeometry(1,1,6),timber,k*.8,.24,.09,.05,.85,.05,.6],[new T.ConeGeometry(1,1,6),timber,k*.8+.2,.24,-.09,.05,.85,.05,-.6]]),[tube,timber,0,.27,0,.045,2.2,.045,0,0,PI/2]]); camp.push(add(stakes,local(x,0,z),0,a)); }
    const banner = [-1,1].map(s => { const g = weld([[tube,paint.wood,0,1.2,0,.035,2.4,.035],[ball,paint.brass,0,2.44,0,.07],[tube,paint.brass,.26,2.18,0,.025,.62,.025,0,0,PI/2]]),flag = new T.Mesh(new T.PlaneGeometry(.52,.95,4,8).translate(.28,-.5,0),new T.MeshStandardMaterial({color:s < 0 ? 0x9b2432 : 0x2f6fa8,roughness:.95,side:T.DoubleSide})); flag.position.y = 2.18; g.add(flag); add(g,local(s*3.1,0,5.2)); return flag; });
    const guns = layout.guns.map(p => { const g = flakCannon(); add(g.root,p,0,yaw(p,{x:0,z:0})); return g; });
    // One cable from every gun to the gate. Power runs along it.
    const wire = plain(0x17191f),live = bright(0x7fe9ff),cables = layout.guns.map((p,i) => { const from = local(-2.4+i*.3,0,3),n = 40,line = new T.CatmullRomCurve3(Array.from({length:n+1},(_,k) => { const u = k/n,q = mix(p,from,u),b = sin(u*PI)*1.4*sin(u*9+i*2); return ground({x:q.x+b,z:q.z+b*.6},.05); })),shape = new T.TubeGeometry(line,150,.032,6),a = new T.Mesh(shape,wire),core = new T.Mesh(new T.TubeGeometry(line,150,.05,6),live); root.add(a,core); return {a,core,full:core.geometry.index.count,u:0}; });
    const cell = new T.Group(); root.add(cell); cell.add(weld([[tube,bright(0x7fe9ff),0,0,0,.15,.42,.15],[tube,paint.dark,0,.26,0,.2,.1,.2],[tube,paint.dark,0,-.26,0,.2,.1,.2],...[0,1,2].map(i => [box,paint.brass,sin(i*TAU/3)*.18,0,cos(i*TAU/3)*.18,.035,.5,.035])])); const cellGlow = new T.Mesh(ball,new T.MeshBasicMaterial({color:0x7fe9ff,transparent:true,opacity:.16,blending:T.AdditiveBlending,depthWrite:false,fog:false})); cellGlow.scale.setScalar(.5); cell.add(cellGlow);

    // --- the house ---
    const site = home.site,shelter = new T.Group(); root.add(shelter);
    for (const [o,x,z,a,s] of [[sacks(12),-2.1,2.2,.2,.85],[crate(7),-1.2,2.75,.4,.78],[crate(2),1.5,2.7,-.2,.78],[barrel(6),2.3,2.1,0,.8],[sacks(5),3,1.2,-1,.85]]) { o.position.set(x,0,z); o.rotation.y = a; o.scale.setScalar(s); shelter.add(o); }
    // The cupboard has come out through the door, with everything that was in it.
    const cupboard = weld([[box,paint.wood,0,.36,0,1.5,.72,.7],...[-.5,0,.5].map(x => [box,paint.card,x,.73,0,.42,.03,.6]),...[-.5,0,.5].map(x => [ball,paint.brass,x,.77,.18,.035]),[tube,paint.tin,.95,.09,.5,.13,.18,.13,.3,0,1.3],[tube,paint.tin,1.2,.1,.15,.13,.18,.13,0,.4,1.5],[box,paint.wood,-.9,.04,.6,.7,.05,.34,0,.6,.06],[box,paint.wood,-1.2,.05,.1,.8,.05,.3,0,-.5,-.05]]); cupboard.position.set(-3.1,.02,.6); cupboard.rotation.set(0,.9,.12); shelter.add(cupboard);

    // --- signs ---
    const ringShape = new T.RingGeometry(.93,1,56).rotateX(-PI/2),discShape = new T.CircleGeometry(1,40).rotateX(-PI/2),marker = add(new T.Mesh(ringShape,veil(0xffd56a,.9))),pillar = add(shaft(.4,.62,7,0xffd58a,.3));
    const arrow = add(new T.Mesh(new T.ConeGeometry(.17,.36,4).rotateX(PI),bright(0xffd56a)));
    const circles = Array.from({length:8},() => [new T.Mesh(discShape,veil(0xff4a2c,.18)),new T.Mesh(discShape,veil(0xff5a34,.34)),new T.Mesh(ringShape,veil(0xff8a62,1))].map((o,i) => { o.renderOrder = 3+i; root.add(o); o.visible = false; return o; })),beams = Array.from({length:2},() => add(shaft(.22,1.02,2.55,0x8cecff,.62))),aimed = add(new T.Mesh(ringShape,veil(0x7fe9ff,1))),path = add(new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-PI/2).translate(0,0,.5),veil(0x7fe9ff,.3)));
    const ward = add(new T.Mesh(new T.IcosahedronGeometry(1,3),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{clock:{value:0},hit:{value:0}},vertexShader:'varying vec3 n,p;void main(){n=normalize(normalMatrix*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float clock,hit;varying vec3 n,p;void main(){float rim=pow(1.-abs(n.z),2.2);float w=.5+.5*sin(p.y*16.-clock*5.+sin(p.x*9.+clock)*1.5);gl_FragColor=vec4(vec3(.25,.78,1.)*(rim*1.3+w*.12+hit*.6),1.);}'})));
    // What the Colossus throws at the cat: shells, a laser and a ripple in the lawn.
    const shells = Array.from({length:5},() => { const g = new T.Group(),a = new T.Mesh(ball,bright(0xffe0b0)),b = new T.Mesh(ball,new T.MeshBasicMaterial({color:0xff6a2a,transparent:true,opacity:.35,blending:T.AdditiveBlending,depthWrite:false,fog:false})); a.scale.setScalar(.2); b.scale.setScalar(.42); g.add(a,b); g.shine = b; root.add(g); g.visible = false; return g; });
    const glare = color => new T.MeshBasicMaterial({color,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}),rod = new T.CylinderGeometry(1,1,1,14,1,true).rotateX(PI/2).translate(0,0,.5),laser = [add(new T.Mesh(rod,glare(0xff3a1e))),add(new T.Mesh(rod,glare(0xfff0dc)))],spark = add(new T.Mesh(ball,glare(0xff5a2e))),
        reticle = [add(new T.Mesh(new T.RingGeometry(.9,1,48).rotateX(-PI/2),veil(0xff4a2c,1))),add(new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,1,2,3].flatMap(i => { const a = i*PI/2,at = (r,w) => [sin(a)*r+cos(a)*w,0,cos(a)*r-sin(a)*w]; return [...at(1.18,-.13),...at(1.18,.13),...at(.62,0)]; }),3)),veil(0xff4a2c,1)))],ripple = [add(new T.Mesh(new T.RingGeometry(.94,1,72).rotateX(-PI/2),veil(0xffc08a,.95))),add(new T.Mesh(new T.RingGeometry(.8,.95,72).rotateX(-PI/2),veil(0xff7a3a,.4)))]; reticle.forEach(o => { o.renderOrder = 5; });
    const parcel = add(weld([[box,paint.white,0,.16,0,.42,.32,.32],[box,paint.red,0,.16,.165,.24,.075,.01],[box,paint.red,0,.16,.165,.075,.24,.01],[box,paint.red,0,.325,0,.24,.01,.075],[box,paint.red,0,.325,0,.075,.01,.24],[hoop,paint.brass,0,.36,0,.09,.09,.09]]));
    // A thin ring keeps the cat in sight between bigger animals.
    const paws = add(new T.Mesh(new T.RingGeometry(.44,.5,40).rotateX(-PI/2),veil(0xfff0c8,.5)));
    // A round from the tank on its way.
    const rounds = Array.from({length:6},() => { const o = new T.Mesh(ball,bright(0xffd58a)); o.scale.setScalar(.12); root.add(o); o.visible = false; return o; });
    const leaves = new T.InstancedMesh(new T.PlaneGeometry(.12,.06),new T.MeshStandardMaterial({color:0x8a6a3a,side:T.DoubleSide,roughness:1}),90),leaf = new T.Object3D(); leaves.frustumCulled = false; root.add(leaves);
    const smoke = [[-15,20],[18,26],[-20,38],[9,48],[22,14]].map(([x,z]) => local(x,0,z)); let smoking = 0,shooting = 0,puffing = 0;

    const pose = (a,p,h = 0,face = null) => { const o = a.root ?? a; o.visible = true; o.position.copy(ground(p,h)); if (face !== null) o.rotation.y = typeof face === 'number' ? face : yaw(p,face); };
    /** Walks over to a place, and stops when it is there. */
    function travel(a,p,dt,speed,face,rest = 'guard',go = 'trot') { const o = a.root ?? a,d = gap(o.position,p); if (!dt || d > 26) { pose(a,p,0,face); a.play?.(rest); return 0; } const step = min(d,speed*dt),turn = d > .25 ? yaw(o.position,p) : typeof face === 'number' ? face : yaw(o.position,face); if (d > .02) { o.position.x += (p.x-o.position.x)*step/d; o.position.z += (p.z-o.position.z)*step/d; } o.position.y = floor(o.position.x,o.position.z); o.rotation.y += Math.atan2(sin(turn-o.rotation.y),cos(turn-o.rotation.y))*min(1,dt*9); o.visible = true; a.play?.(d > .25 ? go : rest); return d; }
    /** The sword lies in his right paw, whatever the paw is doing. */
    function hold(raised,own = null) {
        const swing = own?.act === 'slash' ? sin((1-max(0,own.t)/own.span)*PI*2) : 0; blade.rotation.set(raised ? -1.35 : swing ? .1 : -.5,(raised ? .1 : -.2)-swing*1.5,swing*.6); if (!paw) return; king.root.updateWorldMatrix(true,true);
        // The bone sits in the shoulder. The paw is at the end of the arm.
        paw.getWorldPosition(grip); king.root.worldToLocal(grip); paw.getWorldQuaternion(lean).premultiply(king.root.getWorldQuaternion(facing).invert()); blade.position.copy(grip).add(REACH.clone().applyQuaternion(lean));
    }
    const dashes = {dog:null,leap:[]}; let warded = 0,wasPack = [];
    function bob(dt,moving) { if (dog.model && dt) applyWalkBob(dog.walkBob,dog.model,moving,dt,dog.footY); }

    /** What happens all the time: the ship, the wind, smoke far away, and shots that have nothing to do with the cat. */
    function sky(time,dt,{fall = 0,on = 1,rock = 0,wind = .4,war = true} = {}) {
        const c = local(0,0,30); ship.draw(time,{x:c.x,y:37-6*api.low,z:c.z,fall,on,rock}); banner.forEach((f,i) => { const p = f.geometry.attributes.position; for (let k = 0;k < p.count;k++) p.setZ(k,.09*(-p.getY(k))*sin(time*3.4+p.getY(k)*4+i)*(1+wind)); p.needsUpdate = true; });
        for (let i = 0;i < 90;i++) { const a = i*2.4,s = 1+i%5*.25,u = (i*.137+time*(.05+.1*wind)*s)%1,p = local(sin(a)*(4+i%9),0,((i*1.7+time*1.6*s)%22)-2); leaf.position.set(p.x,floor(p.x,p.z)+(wind > .8 ? u*9 : .04+1.6*max(0,sin(u*TAU))),p.z); leaf.rotation.set(time*3*s+i,time*2+i,i); leaf.scale.setScalar(wind > .05 ? 1 : .001); leaf.updateMatrix(); leaves.setMatrixAt(i,leaf.matrix); } leaves.instanceMatrix.needsUpdate = true;
        if (war && dt > 0) {
            if ((smoking -= dt) < 0) { smoking = .3; const p = smoke[Math.random()*smoke.length|0]; fx.puff(p.x,floor(p.x,p.z)+.6,p.z,0x2c2c34,3.4,5,1.7,.36); if (Math.random() < .5) fx.flare(p.x,floor(p.x,p.z)+.5,p.z,0xff7a34,2.4,.5); }
            if ((shooting -= dt) < 0) { shooting = .16+Math.random()*.5; const a = Math.random()*TAU,p = {x:sin(a)*(34+Math.random()*16),z:cos(a)*(34+Math.random()*16)},b = vec(p.x+(Math.random()-.5)*12,30,p.z+(Math.random()-.5)*12); if (Math.random() < .55) { fx.bolt(vec(p.x,1,p.z),b,0xffc36a,.07,.22); fx.flare(b.x,b.y,b.z,0xffb05a,3.4,.3); } else { fx.bolt(b,vec(p.x,0,p.z),0xff5a3c,.1,.2); fx.flare(p.x,1,p.z,0xff7a4c,4.5,.28); } }
        }
    }
    const hide = () => { parts.hide(); for (const a of actors) a.root.visible = false; for (const c of cables) c.a.visible = c.core.visible = false; for (const q of guns) q.root.visible = false; for (const o of [paws,marker,pillar,arrow,aimed,path,ward,parcel,cell,shelter,colossus.root,spark,...laser,...reticle,...ripple,...shells,...beams,...rounds,...circles.flat()]) o.visible = false; };
    /** Whoever stands between the camera and the cat becomes invisible for that moment. */
    function clear() { const v = camera.position,w = cat.position,x = w.x-v.x,z = w.z-v.z,l = x*x+z*z || 1; for (const o of [...actors.map(a => a.root),tank.root,dog.container,...guns.map(q => q.root),...camp]) { if (!o.visible && !o.userData.veiled || o.userData.taken) continue; const u = ((o.position.x-v.x)*x+(o.position.z-v.z)*z)/l,off = Math.hypot(o.position.x-v.x-x*u,o.position.z-v.z-z*u),big = o === tank.root ? 1.25 : guns.some(q => q.root === o) ? 1.9 : .55,block = u > -.35 && u < .86 && off < big; if (block && o.visible) { o.visible = false; o.userData.veiled = true; } else if (o.userData.veiled) { o.visible = !block; if (!block) o.userData.veiled = false; } } }

    /** One frame of the game. Returns nothing: the goal is `game.goal`. */
    function draw(g,time,dt,{command = '',prey = null} = {}) {
        for (const o of [...actors.map(a => a.root),dog.container,tank.root,...guns.map(q => q.root),...camp]) o.userData.veiled = false; hide(); for (const o of camp) o.visible = true;
        const {gate} = g.layout,front = local(0,0,11),c = cat.position; sky(time,dt); foes.draw(g,time,dt,camera,prey);
        /** One of the fighters, with the step or the hop that belongs to the pose. */
        const fighter = (a,s) => { const b = bodyOf(s,time); const bulk = {tank:.95,champion:1.04}[s.kind] ?? 1; pose(a,{x:s.x+sin(s.yaw)*b.forward,z:s.z+cos(s.yaw)*b.forward},b.y,s.yaw+b.turn); a.root.rotation.x = b.lean; a.root.scale.set(a.home*bulk*(1+b.squash),a.home*bulk*(1-b.squash),a.home*bulk*(1+b.squash)); a.play(poseOf(s)); };
        // The King leads from the gate, stands by the guns and at the house, and runs with the cat when he has called everybody.
        const field = g.boss && g.boss.kind !== 'harvest',post = g.boss?.kind === 'harvest' ? (() => { const s = g.layout.guns[g.boss.seat >= 0 ? g.boss.seat : g.boss.nearest],a = yaw(s,gate); return {x:s.x+sin(a+.7)*4.4,z:s.z+cos(a+.7)*4.4}; })() : field ? (() => { const a = yaw(g.layout.arena,gate); return {x:g.layout.arena.x+sin(a)*11,z:g.layout.arena.z+cos(a)*11}; })() : g.stage === 'evac' ? local(-3,0,6.1) : ((s) => { const a = yaw(s,gate); return {x:s.x+sin(a+.9)*4.2,z:s.z+cos(a+.9)*4.2}; })(g.stage === 'cells' ? g.socket : g.layout.home);
        const lead = g.decree > 0 ? {x:c.x+sin(g.face+1.2)*1.5,z:c.z+cos(g.face+1.2)*1.5} : post; if (!(g.decree > 0) && gap(lead,c) < 2.6) { const a = yaw(c,lead); lead.x = c.x+sin(a)*2.6; lead.z = c.z+cos(a)*2.6; } const own = g.squad.find(s => s.kind === 'king'); if (own) { fighter(king,own); hold(false,own); } else { king.root.rotation.x = 0; king.root.scale.setScalar(king.home); travel(king,lead,dt,g.decree ? 6 : 4.6,g.enemies[0] ?? front,g.decree ? 'salute' : 'guard'); hold(g.decree > 0); }
        travel(scout,{x:post.x+cos(time*.1)*1.4,z:post.z+1.3},dt,4,g.strikes[0] ?? front,g.strikes.length ? 'salute' : 'listen');
        for (const s of g.squad) { const a = squad.find(a => a.kind === s.kind); if (a) { fighter(a,s); if (s.act === 'vanish' && s.t > .12 && s.t < .36) a.root.visible = false; if (dt > 0 && s.moving > 3.4 && Math.random() < .3) fx.puff(s.x,floor(s.x,s.z)+.1,s.z,0x6a5f48,.6,.7,.3,.35); } }
        // The dog waits at the gate, wants to join in, and gets its turn when it is called.
        const d = dashes.dog; if (d) { d.t += dt; const u = min(1,d.t/.95),p = mix(d.from,d.to,u); pose(dog.container,p,.16*abs(sin(u*22)),yaw(d.from,d.to)); bob(dt,true); if (dt > 0 && Math.random() < .7) fx.puff(p.x,floor(p.x,p.z)+.2,p.z,0x7a6a4a,.9,.7,.4,.4); if (u >= 1) dashes.dog = null; }
        else { const seat = g.stage === 'evac' ? local(2.3,0,5.4) : {x:post.x-1.3,z:post.z-.6}; bob(dt,travel(dog.container,seat,dt,5,g.enemies[0] ?? front) > .25); }
        // The tank stands at the gate and follows the enemy with its gun.
        const bed = local(5.6,0,7.6),mark = g.aim(); pose(tank.root,bed,0,local(5,0,20)); const want = mark ? yaw(bed,mark)-tank.root.rotation.y : 0; tank.turret.rotation.y += Math.atan2(sin(want-tank.turret.rotation.y),cos(want-tank.turret.rotation.y))*min(1,dt*4); tank.crank.rotation.z = time; tank.muzzle.emissiveIntensity = max(0,tank.muzzle.emissiveIntensity-dt*3); tank.barrel.position.z = damp(tank.barrel.position.z,.5,8,dt || .001);

        // --- families ---
        beams.forEach(b => { b.visible = false; }); let nb = 0;
        for (const f of g.families) {
            const {mother,child} = families[f.n],up = f.free ? 0 : f.lift*1.55+.12; if (f.safe) { const t = f.gone = (f.gone ?? 0)+dt; if (t < .7) for (const [a,k] of [[mother,0],[child,.4]]) { pose(a,mix(f,gate,min(1,t*1.4)),0,yaw(f,gate)+k); a.root.scale.setScalar(a.home*(1-t/.7)); a.play('trot'); } continue; }
            const side = (f.yaw ?? 0)+PI/2,kid = {x:f.x+sin(side)*.46-sin(f.yaw ?? 0)*.3,z:f.z+cos(side)*.46-cos(f.yaw ?? 0)*.3}; for (const a of [mother,child]) a.root.scale.setScalar(a.home);
            pose(mother,f,up+(f.free ? 0 : .06*sin(time*3)),f.free ? f.yaw ?? 0 : yaw(f,c)+.3*sin(time*1.3)); pose(child,f.free ? kid : {x:f.x+.42,z:f.z+.16},up*1.12+(f.free ? 0 : .07*sin(time*3.6+1)),f.free ? f.yaw ?? 0 : yaw(f,c)-.4*sin(time*1.7)); mother.root.rotation.z = f.free ? 0 : .16*sin(time*2.1); child.root.rotation.z = f.free ? 0 : .3*sin(time*2.7);
            const move = f.free ? f.shy ? 'scared' : f.moving ? 'trot' : 'listen' : 'gasp'; mother.play(move); child.play(f.free && !f.moving && !f.shy ? 'cheer' : move === 'listen' ? 'cheer' : move);
            if (!f.free) { const b = beams[nb++]; b.visible = true; b.position.copy(ground(f,2.45)); b.material.opacity = .5+.14*sin(time*8); if (dt > 0 && Math.random() < .25) fx.chips(f.x+(Math.random()-.5),floor(f.x,f.z)+.1,f.z+(Math.random()-.5),0x9ff2ff,1,.7,{fall:-2.4,big:.022,long:1}); }
        }
        // --- the guns ---
        guns.forEach((q,i) => {
            const harvest = g.boss?.kind === 'harvest',taken = harvest && g.boss.seat === i,on = i < g.cannons && (!harvest || g.boss.works(i)),busy = g.stage === 'cells' && g.socket === g.layout.guns[i],u = on ? 1 : busy ? g.install/g.installs : 0,cable = cables[i]; q.root.visible = cable.a.visible = true; q.root.userData.taken = taken; q.root.children[0].visible = !taken; if (harvest && !on && dt > 0 && g.boss.guns[i].down > 0 && Math.random() < .16) { fx.puff(q.root.position.x,q.root.position.y+.9,q.root.position.z,0x2c2a30,1.3,1.7,1.2,.5); if (Math.random() < .3) fx.chips(q.root.position.x,q.root.position.y+.8,q.root.position.z,0xffc06a,3,2); } if (taken) q.steer(dt || 0,g.boss.yaw,g.boss.up); else q.aim(dt,on ? mark : null,mark && (!!g.boss || ['drone','collector'].includes(mark.kind)),on); q.glow.color.set(on ? 0x7fe9ff : busy && g.install ? g.drained ? sin(time*16) > 0 ? 0xff5a3a : 0x451208 : 0xffc65a : 0xff5a3a);
            cable.u = dt ? damp(cable.u,u,4,dt) : u; cable.core.visible = cable.u > .01; cable.core.geometry.setDrawRange(0,Math.floor(cable.full*min(1,cable.u)/36)*36);
        });
        tech.root.visible = g.stage === 'cells'; if (tech.root.visible) { const q = guns[g.step-3].root,p = q.localToWorld(vec(.95,0,.75)); pose(tech,p,0,g.install ? g.socket : c); tech.play(g.install && !g.drained ? 'hammer' : g.install ? 'gasp' : 'offer'); if (g.install && !g.drained && dt > 0 && Math.random() < .18) fx.chips(p.x-.3,p.y+.4,p.z-.2,0xffd58a,4,1.8); }
        const loose = g.cell; cell.visible = !!loose && !g.install; if (cell.visible) { const h = loose.held ? .92+.05*sin(time*7) : loose.thief ? .82 : .62+.09*sin(time*3); cell.position.copy(ground(loose,h)); cell.rotation.set(loose.thief ? 1.3 : 0,time*1.4,0); cell.scale.setScalar(loose.held ? .8 : 1); }
        // --- the house ---
        shelter.visible = g.stage === 'home'; if (shelter.visible) {
            shelter.position.copy(site.position); shelter.rotation.y = site.rotation.y; shelter.updateMatrixWorld(true); const hard = 1-g.integrity/100;
            [[families[0].mother,-.55,1.15],[families[0].child,.1,1.45],[families[2].mother,.7,1.2],[guests[0],-1.15,1.5],[guests[2],1.25,1.6]].forEach(([a,x,z],i) => { pose(a,site.localToWorld(vec(x,0,z)),0,mark && gap(mark,g.layout.home) < 7 ? mark : c); a.play(hard > .5 ? 'scared' : g.enemies.length ? i%2 ? 'gasp' : 'nervous' : 'cheer'); });
            if (dt > 0 && Math.random() < hard*.35) { const p = site.localToWorld(vec((Math.random()-.5)*2.6,1.1,.6)); fx.puff(p.x,p.y,p.z,0x35343a,1.2,1.6,1,.45); if (hard > .45) fx.flare(p.x,p.y-.4,p.z,0xff7a34,1.1,.4); }
        }
        // --- circles, rounds and gifts ---
        circles.forEach((set,i) => { const s = g.strikes[i]; for (const o of set) o.visible = !!s; if (!s) return; const u = 1-s.left/s.span; set.forEach((o,k) => { lay(o,s,.08+k*.015); o.scale.setScalar(max(.01,(s.r ?? BLAST)*(k === 1 ? u : 1))); o.material.color.set(s.ours ? 0x7fe9ff : s.rock ? 0xc08aff : 0xff5a34); }); if (!s.ours && !s.foot && !s.rock && s.left < .16 && dt > 0) fx.bolt(ground(s,34),ground(s),0xff8a5a,.34,.12); });
        let r = 0; const from = tank.root.position; for (const s of g.strikes) if (s.ours && r < rounds.length && s.left < .75) { const u = 1-s.left/min(.75,s.span),o = rounds[r++],p = mix(from,s,u); o.visible = true; o.position.set(p.x,lerp(from.y+1,floor(s.x,s.z),u)+sin(u*PI)*5,p.z); if (dt > 0) fx.puff(o.position.x,o.position.y,o.position.z,0xb8a27a,.35,.4,.1,.5); }
        parcel.visible = !!g.supply; if (g.supply) { parcel.position.copy(ground(g.supply,.08+.07*abs(sin(time*4)))); parcel.rotation.y = time*1.2; pose(runner,{x:g.supply.x+.8,z:g.supply.z+.5},0,g.supply); runner.play('offer'); }
        dashes.leap = dashes.leap.filter(l => (l.t += dt) < .62); dashes.leap.forEach((l,i) => { const u = min(1,l.t/.34),a = leapers[i%3]; pose(a,mix(l.from,l.to,u),sin(u*PI)*1.5,yaw(l.from,l.to)); a.play(u < 1 ? 'lunge' : 'jab'); });
        const armour = g.shield || g.decree; warded = max(0,warded-dt*3); if (armour > 0) { ward.visible = true; ward.position.copy(ground(c,.4)); ward.scale.setScalar(1.25*(armour < 1.5 && sin(time*22) > 0 ? .97 : 1)); ward.material.uniforms.clock.value = time; ward.material.uniforms.hit.value = warded; }
        paws.visible = !(g.boss?.seat >= 0); lay(paws,c,.07); paws.material.color.set(g.counter > 0 ? 0x8be9ff : 0xfff0c8); paws.material.opacity = g.guard > 0 ? .3+.3*sin(time*30) : .5;
        // --- where to go ---
        const goal = g.goal,close = gap(goal,c) < 2.2,fighting = g.stage === 'home' && g.engaged || field || g.boss?.seat >= 0 || g.boss?.busy; for (const o of [marker,pillar]) o.visible = !fighting && !(g.stage === 'cells' && g.install); lay(marker,goal,.09); marker.scale.setScalar(1.35+.1*sin(time*4)); pillar.position.copy(ground(goal,7)); pillar.material.opacity = close ? .08 : .26; arrow.visible = marker.visible && !close; arrow.position.copy(ground(goal,(g.stage === 'evac' && goal !== gate ? 3.9 : 2.1)+.14*sin(time*5))); arrow.rotation.y = time*2;
        if (command) { const target = ['dog','pounce','artillery'].includes(command) ? mark : null,at = target ?? c; aimed.visible = true; lay(aimed,at,.15); aimed.scale.setScalar(command === 'artillery' ? 4 : command === 'recon' ? 14 : 1.2); if (command === 'dog' && target) { path.visible = true; path.position.copy(ground(c,.14)); path.rotation.y = yaw(c,target); path.scale.set(4.4,1,14); } }
        if (g.boss?.kind === 'colossus') giant(g,time,dt); else if (g.boss) parts.draw(g,time,dt,camera);
        // Without weight nobody stays on the ground, and nobody looks dignified.
        const up = g.boss?.kind === 'gravity' ? g.boss.rise : 0; for (const [i,a] of actors.entries()) if (a.root.visible && g.boss?.kind === 'gravity') { a.root.position.y += up*(.55+i%3*.2); a.root.rotation.z = up*.16*sin(time*1.7+i*2); } if (up) dog.container.position.y += up*.6; if (g.boss?.kind === 'gravity' && up < .01) for (const a of actors) a.root.rotation.z = 0;
        if (g.recon > 0 && dt > 0 && (puffing -= dt) < 0) { puffing = 1.4; fx.wave(c.x,c.y,c.z,0xffd256,9,.9); }
        for (const a of actors) if (a.root.visible) a.update(dt,time); foes.root.visible = true; fx.update(dt,camera); clear(); unveil(g);
    }
    /** The red line from its jaws to the cat, the ring that closes around the aim, and the shot itself. */
    function sight(b,time,dt) {
        const on = !!b.beam,fire = b.state === 'beam'; for (const o of [spark,...laser,...reticle]) o.visible = on; if (!on) return;
        const {beam} = b,left = max(0,b.t),from = colossus.head.localToWorld(vec(0,.05,1.5)),to = ground(beam,fire ? .1 : beam.locked ? .3 : .35),long = from.distanceTo(to),fade = fire ? min(1,left/.22) : 1,blink = beam.locked ? .75+.25*sin(time*70) : .55+.15*sin(time*16);
        laser.forEach((o,i) => { o.position.copy(from); o.lookAt(to); const w = fire ? (i ? .17 : .42)*(.35+.65*fade)*(1+.12*sin(time*60)) : beam.locked ? (i ? .02 : .06) : i ? .008 : .028; o.scale.set(w,w,long); o.material.opacity = fire ? (i ? 1 : .6)*fade : blink*(i ? .9 : .7); });
        spark.position.copy(from); spark.scale.setScalar(fire ? .75*fade+.1 : .12+.4*(1-min(1,left/1.2))+.05*sin(time*40)); spark.material.opacity = fire ? .9*fade : .75;
        // It is as wide as the shot once it stands still.
        const wide = 1.05*(1+1.3*min(1,max(0,left-.34)/1.1)); reticle.forEach((o,i) => { o.visible = !fire; lay(o,beam,.13+i*.01); o.scale.setScalar(wide); if (i) o.rotateY(time*(beam.locked ? 0 : 1.6)); o.material.color.set(beam.locked ? 0xfff2d0 : 0xff4a2c); o.material.opacity = blink+.2; });
        if (fire && dt > 0) { fx.chips(to.x,to.y+.1,to.z,0xffb05a,6,5,{long:1}); fx.puff(to.x,to.y+.2,to.z,0x4a3a30,1.2,1.1,1,.45); }
    }
    /** The Colossus, and everything that is on its way from there. */
    let steam = 0;
    function giant(g,time,dt) {
        const b = g.boss,c = cat.position; colossus.root.visible = true; b.look = yaw(b,c); b.sweep = null; b.dip = undefined;
        if (b.beam) { const a = yaw(b,b.beam)-b.yaw,h = colossus.head.getWorldPosition(vec()); b.sweep = Math.atan2(sin(a),cos(a)); b.dip = min(1.1,Math.atan2(h.y-floor(b.beam.x,b.beam.z)-.3,max(1,gap(h,b.beam)))); } colossus.pose(b,floor,time,dt); sight(b,time,dt);
        ripple.forEach((o,i) => { o.visible = !!b.wave; if (b.wave) { lay(o,b.wave,.12+i*.01); o.scale.setScalar(b.wave.r); } }); if (b.wave && dt > 0) for (let i = 0;i < 2;i++) { const a = Math.random()*TAU,x = b.wave.x+sin(a)*b.wave.r,z = b.wave.z+cos(a)*b.wave.r; fx.chips(x,floor(x,z)+.05,z,0x6a5438,2,2,{long:1,big:.06}); }
        shells.forEach((o,i) => { const s = b.shells[i]; o.visible = !!s; if (!s) return; const y = s.back ? s.y : floor(s.x,s.z)+s.y; o.position.set(s.x,y,s.z); o.shine.material.color.set(s.back ? 0x5ad4ff : 0xff6a2a); o.shine.scale.setScalar(.42+.08*sin(time*30+i)); if (dt > 0) fx.puff(s.x,y,s.z,s.back ? 0x9adfff : 0xffb37a,.5,.45,.2,.4); });
        // Whatever is broken smokes.
        if (dt > 0 && (steam -= dt) < 0) { steam = .16; b.feet.forEach((f,i) => { if (b.broken[i] && Math.random() < .4) { fx.puff(f.x,floor(f.x,f.z)+1.1+f.y,f.z,0x2c2a30,1,1.6,1.1,.45); fx.chips(f.x,floor(f.x,f.z)+1+f.y,f.z,0xffc06a,3,2); } }); b.guns.forEach((n,i) => { if (n <= 0) { const m = b.muzzle(i); fx.puff(m.x,floor(b.x,b.z)+m.y-3*b.low,m.z,0x2c2a30,1.8,2,1.3,.5); } }); if (b.low > .4) for (let i = 0;i < 2;i++) fx.puff(b.x+(Math.random()-.5)*3,floor(b.x,b.z)+1.4+Math.random(),b.z+(Math.random()-.5)*3,0xffb58a,1.5,1.1,1.6,.35); }
    }
    /** Its legs step aside while they stand between the camera and the cat. */
    function unveil(g) { if (g.boss?.kind !== 'colossus') return; const v = camera.position,w = cat.position,x = w.x-v.x,z = w.z-v.z,l = x*x+z*z || 1; colossus.legs.forEach((o,i) => { const f = g.boss.feet[i],u = ((f.x-v.x)*x+(f.z-v.z)*z)/l,off = Math.hypot(f.x-v.x-x*u,f.z-v.z-z*u),hide = u > -.1 && u < .8 && off < 1.1; o.foot.visible = o.shin.visible = !hide; }); }
    /** For the films. They place everybody themselves. */
    const act = (dt,time) => { for (const a of actors) if (a.root.visible) a.update(dt,time); fx.update(dt,camera); };
    /** A line of light from the sky to somebody, thin while it aims. `ring` is the circle around them, or 0. */
    function spear(from,to,{wide = .05,ring = 0,hot = false,fire = false},time) {
        const long = from.distanceTo(to); laser.forEach((o,i) => { o.visible = wide > .001; o.position.copy(from); o.lookAt(to); o.scale.set(wide*(i ? .4 : 1),wide*(i ? .4 : 1),long); o.material.opacity = fire ? 1 : (hot ? .75+.25*sin(time*60) : .6)*(i ? 1 : .8); }); spark.visible = false;
        reticle.forEach((o,i) => { o.visible = ring > 0; if (!ring) return; lay(o,to,.13+i*.01); o.scale.setScalar(ring); if (i) o.rotateY(time*(hot ? 0 : 1.2)); o.material.color.set(hot ? 0xfff2d0 : 0xff4a2c); o.material.opacity = .9; });
    }
    const api = {low:0,parts,spear,root,ship,colossus,fx,foes,king,scout,tech,runner,squad,leapers,lay,herald,families,guests,tank,guns,cables,shelter,blade,circles,giant,draw,sky,act,hide,hold,pose,bob,marker,camp,cell,
        /** The dog has been called, or three of the others have. */
        charge(from,to) { dashes.dog = {from,to,t:0}; },leap(to,i) { const c = cat.position,a = i*2.1; dashes.leap.push({from:{x:c.x+sin(a)*2.2,z:c.z+cos(a)*2.2},to:{...to},t:-.05*i}); },ward() { warded = 1; },fire() { tank.barrel.position.z = .2; tank.muzzle.emissiveIntensity = 1.6; const p = tank.barrel.getWorldPosition(vec()); fx.flare(p.x,p.y,p.z,0xffb05a,2.6,.2); for (let i = 0;i < 3;i++) fx.puff(p.x,p.y,p.z,0x8a8580,1.1,1,.6,.45); },
        reset() { parts.reset(); for (const q of guns) { q.root.userData.taken = false; q.root.children[0].visible = true; } for (const a of actors) a.root.rotation.z = 0; for (const o of colossus.legs) o.foot.visible = o.shin.visible = o.lock.visible = true; dashes.dog = null; dashes.leap = []; foes.clear(); fx.clear(); hide(); for (const c of cables) c.u = 0; for (const f of families) for (const a of [f.mother,f.child]) { a.root.scale.setScalar(a.home); a.root.rotation.z = 0; } }};
    return api;
}

