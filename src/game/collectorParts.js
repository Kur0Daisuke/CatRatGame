import * as T from 'three';
import {textured} from '../systems/surfaces.js';
import {barrel,crate,dice,sacks} from './heistProps.js';
import {shaft} from './collectorShip.js';
import {BODY,HANG,HEART,NODE,PULSE,RAY,STEADY,WELL} from './collectorRules.js';
import {ball,cast,cutout,forge,hoop,lamp,limb,metals,nightSky,pipe,shellMaterial,slab,turn} from './warMetal.js';

// What the Collector lets down on the yard: three harvesting modules with claws, rockets and a light that lifts, and later two
// machines that take the weight out of everything. Around those the lawn comes apart: stones, pots, crates, turf.

const {sin,cos,PI,max,min,abs} = Math,TAU = PI*2,{lerp,damp,clamp,smoothstep} = T.MathUtils,vec = (...a) => new T.Vector3(...a),lathed = (...p) => turn(p,40),DOWN = vec(0,-1,0),UP = vec(0,1,0);
const glare = (color,opacity = 1) => new T.MeshBasicMaterial({color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide}),flat = (color,opacity) => new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,fog:false,polygonOffset:true,polygonOffsetFactor:-2});
/** A lens with light behind it: hot in the middle, darker towards the edge, with an iris that turns. */
function lens(color,veins = 6) { const c = new T.Color(color),m = new T.ShaderMaterial({fog:false,uniforms:{c:{value:c},clock:{value:0},veins:{value:veins}},vertexShader:'varying vec3 n,p;void main(){n=normalize(normalMatrix*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;uniform float clock,veins;varying vec3 n,p;void main(){float f=abs(n.z);float a=atan(n.y,n.x);float iris=.5+.5*sin(a*veins+clock*1.5+f*14.);vec3 v=c*(.22+.85*f*f)+c*iris*.35*(1.-f)+(c*.5+.5*max(c.r,max(c.g,c.b)))*pow(f,7.)*.75;gl_FragColor=vec4(v,1.);}'}); m.color = c; return m; }
/** The ship is as high as this over the lawn, and everything hangs from it. */
const CEILING = 33;

/** One module. The body turns, the claws open, and each of the three lamps goes out on its own. */
function harvester(M,armour,plate) {
    const root = new T.Group(),mast = new T.Group(),body = new T.Group(),hot = lamp(0xff8a3a),lights = [0,1,2].map(() => lens(0xff5a34)),heart = lens(0x9ff2ff,9); root.add(mast,body);
    // A mast of pipes and collars goes up into the ship.
    mast.add(cast('harvest-mast',() => forge([[pipe(.34,20),M.dark,0,12,0],...[0,1,2].flatMap(i => { const a = i*TAU/3; return [[pipe(.13,20),M.gun,sin(a)*.62,12,cos(a)*.62],[pipe(.07,20),M.copper,sin(a+.6)*.5,12,cos(a+.6)*.5]]; }),...Array.from({length:9},(_,i) => [lathed([.3,-.2],[.9,-.16],[.95,0],[.9,.16],[.3,.2]),i%3 ? M.gun : plate,0,3+i*2.3,0]),...Array.from({length:8},(_,i) => [hoop(.98,.035,40),lamp(0xff8a3a),0,4.1+i*2.3,0,PI/2])],{scale:.5,grime:.2,shadows:false})));
    body.add(cast('harvest-body',() => forge([
        [lathed([0,-.55],[1.2,-.6],[1.3,-1],[1.62,-.92],[2.12,-.4],[BODY,.1],[2.16,.7],[1.6,1.35],[.95,1.7],[.72,2.1],[.72,2.5],[0,2.5]),armour],
        // Plates like scales, a belt with teeth, and pipes that feed it.
        ...Array.from({length:9},(_,i) => { const a = i*TAU/9+.35; return [cutout([[-.5,-.5],[.5,-.5],[.66,.3],[0,.95],[-.66,.3]],.12,.05),plate,sin(a)*1.94,.75,cos(a)*1.94,-.62,a]; }),...Array.from({length:30},(_,i) => { const a = i*TAU/30; return [slab(.18,.26,.22,.04),M.dark,sin(a)*(BODY-.02),.12,cos(a)*(BODY-.02),0,a]; }),
        ...Array.from({length:6},(_,i) => { const a = i*TAU/6; return [limb([[0,2.3,.6],[0,2.2,1.3],[0,1.2,2.1],[0,.3,2.34]],[.1,.14,.12,.09],{sides:9,seg:16}),i%2 ? M.rubber : M.copper,0,0,0,0,a]; }),
        [hoop(1.28,.11,48),M.bright,0,-.98,0,PI/2],[hoop(2.02,.06,56),hot,0,-.52,0,PI/2],...Array.from({length:12},(_,i) => { const a = i*TAU/12+.13; return [slab(.16,.07,.34,.03),hot,sin(a)*1.5,-.98,cos(a)*1.5,.3,a]; }),
        // Three sockets for the lamps.
        ...[0,1,2].flatMap(i => { const a = i*TAU/3,r = BODY-.12; return [[lathed([0,0],[.84,0],[.9,.1],[.84,.3],[.66,.42],[.58,.3],[0,.24]),plate,sin(a)*r,-.25,cos(a)*r,PI/2,a],...[0,1,2,3].map(k => { const q = k*PI/2+PI/4,x = cos(q)*.78,y = sin(q)*.78; return [limb([[0,0,0],[0,0,.3],[-x*.45,-y*.45,.56]],[.12,.1,.03],{sides:8,seg:10}),M.gun,sin(a)*r+cos(a)*x,-.25+y,cos(a)*r-sin(a)*x,0,a]; })]; })
    ],{scale:.5,grime:.35,shadows:false})));
    const halos = lights.map((m,i) => { const a = i*TAU/3,o = new T.Mesh(ball(.78,20),glare(0xffc65a,.2)); o.position.set(sin(a)*(BODY+.25),-.25,cos(a)*(BODY+.25)); body.add(o); return o; });
    const bulbs = lights.map((m,i) => { const a = i*TAU/3,o = new T.Mesh(ball(.5,24),m); o.position.set(sin(a)*(BODY+.22),-.25,cos(a)*(BODY+.22)); body.add(o); return o; });
    const core = new T.Mesh(ball(.92,28),heart); core.position.y = -2.1; body.add(core); const aura = new T.Mesh(ball(1.5,24),glare(0x6fdcff,.25)); aura.position.y = -2.1; body.add(aura);
    // Six fingers close around the heart.
    const claws = Array.from({length:6},(_,i) => { const a = i*TAU/6+.26,g = new T.Group(); g.position.set(sin(a)*1.42,-.85,cos(a)*1.42); g.rotation.order = 'YXZ'; g.rotation.y = a; g.add(cast('harvest-claw',() => forge([[limb([[0,0,0],[0,-.7,.55],[0,-1.7,.62],[0,-2.7,-.1],[0,-3.15,-.95]],[.3,.34,.26,.15,.015],{sides:11,seg:24,flat:.7}),armour],[limb([[0,-.1,.2],[0,-.9,.92],[0,-1.8,.95]],[.05,.12,.02],{sides:8,seg:12}),plate],[hoop(.3,.06,26),M.bright,0,-.28,.24,.9],...[0,1,2].map(k => [limb([[0,0,0],[0,-.16,-.34]],[.07,.008],{sides:7,seg:5}),M.bright,0,-1.15-k*.5,.34-k*k*.13])],{scale:.6,grime:.2,shadows:false}))); body.add(g); return g; });
    return {root,mast,body,bulbs,halos,lights,core,aura,claws,heart,spread:0};
}
/** A core that swirls, and three rings with teeth that never agree on a direction. */
function engine(M,armour,plate) {
    const root = new T.Group(),inner = new T.Group(); root.add(inner);
    const swirl = new T.Mesh(ball(1,40),new T.ShaderMaterial({fog:false,uniforms:{clock:{value:0},calm:{value:0},hit:{value:0}},vertexShader:'varying vec3 n,p;void main(){n=normalize(normalMatrix*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float clock,calm,hit;varying vec3 n,p;void main(){float a=atan(p.z,p.x);float s=.5+.5*sin(a*3.+p.y*7.-clock*6.);float q=.5+.5*sin(a*7.-p.y*12.+clock*4.);vec3 dark=mix(vec3(.10,.02,.24),vec3(.72,.30,1.),pow(s,2.)),light=mix(vec3(.05,.45,.75),vec3(.75,.97,1.),pow(s,2.));vec3 c=mix(dark,light,calm)+pow(q,6.)*.5+pow(1.-abs(n.z),2.)*mix(vec3(.6,.3,1.),vec3(.4,.9,1.),calm)+hit;gl_FragColor=vec4(c,1.);}'})); swirl.scale.setScalar(.95); inner.add(swirl);
    const rings = [1.35,1.78,2.22].map((r,k) => { const g = new T.Group(); g.add(cast('steady-ring'+k,() => forge([[turn([[r-.1,-.17],[r+.1,-.13],[r+.15,0],[r+.1,.13],[r-.1,.17],[r-.15,0],[r-.1,-.17]],72),k%2 ? plate : armour],...Array.from({length:8+k*3},(_,i) => { const n = 8+k*3,a = i*TAU/n; return [cutout([[-.1,0],[.1,0],[.05,.3],[0,.42],[-.05,.3]],.1,.03),M.gun,sin(a)*(r+.05),-.05,cos(a)*(r+.05),PI/2,a]; }),...Array.from({length:6},(_,i) => { const a = i*TAU/6+.2; return [slab(.26,.1,.08,.03),lamp(0xb58cff),sin(a)*(r-.16),0,cos(a)*(r-.16),0,a]; })],{scale:.7,grime:0,shadows:false}))); inner.add(g); return g; });
    const field = new T.Mesh(new T.IcosahedronGeometry(2.75,4),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{clock:{value:0},hit:{value:0},on:{value:1}},vertexShader:'varying vec3 n,p;void main(){n=normalize(normalMatrix*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float clock,hit,on;varying vec3 n,p;void main(){float rim=pow(1.-abs(n.z),2.4);float w=step(.93,sin(p.y*5.+clock*2.)*.5+.5)+step(.95,sin(atan(p.z,p.x)*9.)*.5+.5);gl_FragColor=vec4(vec3(.62,.36,1.)*(rim*1.2+w*.1+hit*.9)*on,1.);}'})); root.add(field);
    const tether = new T.Mesh(new T.CylinderGeometry(.5,.16,1,18,1,true).translate(0,.5,0),glare(0xa070ff,.35)); root.add(tether);
    return {root,inner,swirl,rings,field,tether,calm:0};
}
/** A stone that has been in the ground for a long time. */
const boulder = once => { const g = new T.IcosahedronGeometry(1,3),p = g.attributes.position,r = dice(once*17+5),k = [r(1,4),r(1,4),r(1,4),r(0,6),r(.75,1.15),r(.6,.9)],uv = new Float32Array(p.count*2); for (let i = 0;i < p.count;i++) { let x = p.getX(i),y = p.getY(i),z = p.getZ(i); const d = 1+.13*sin(x*k[0]*2+k[3])*cos(z*k[1]*2)+.09*sin(y*k[2]*3+k[3]*2)+.05*sin(x*9+z*7+k[3]); x *= d*k[4]; y *= d*k[5]; z *= d; p.setXYZ(i,x,y,z); uv[i*2] = (x+z*.6)*.42; uv[i*2+1] = (y+z*.4)*.42; } g.setAttribute('uv',new T.BufferAttribute(uv,2)); g.computeVertexNormals(); return g; };

export function createCollectorParts({root,fx,floor,lay,ground}) {
    const M = metals(),armour = shellMaterial(0x424a5c,0xff6a2a,{glow:1.3,metalness:.7,roughness:.65,iridescence:.5}),plate = new T.MeshStandardMaterial({color:0x8a8f9c,map:M.gun.map,normalMap:M.gun.normalMap,roughnessMap:M.gun.roughnessMap,roughness:.75,metalness:.6,envMap:nightSky(),envMapIntensity:1.2,vertexColors:true});
    const all = new T.Group(); root.add(all); const add = o => { all.add(o); o.visible = false; return o; };
    const modules = [0,1,2].map(() => { const m = harvester(M,armour,plate); add(m.root); return m; }),engines = [0,1].map(() => { const e = engine(M,armour,plate); add(e.root); return e; });
    // The scouts mark what to shoot at: a ring with four teeth that always faces the cat.
    const mark = add(new T.Mesh((() => { const g = new T.RingGeometry(.86,1,48); return g; })(),new T.MeshBasicMaterial({color:0xffd56a,transparent:true,depthTest:false,depthWrite:false,fog:false,side:T.DoubleSide}))); mark.renderOrder = 20;
    for (let i = 0;i < 4;i++) { const o = new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([-.14,1.34,0,.14,1.34,0,0,1.04,0],3)),mark.material); o.rotation.z = i*PI/2; o.renderOrder = 20; mark.add(o); }
    const light = add(shaft(.35,RAY.r,1,0xa8ecff,.5)),lit = [add(new T.Mesh(new T.CircleGeometry(1,44).rotateX(-PI/2),flat(0x8be9ff,.2))),add(new T.Mesh(new T.RingGeometry(.93,1,60).rotateX(-PI/2),flat(0xd6f7ff,.95)))];
    const wall = add(new T.Mesh(new T.CylinderGeometry(1,1,1.5,80,1,true).translate(0,.75,0),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{on:{value:1}},vertexShader:'varying float h;void main(){h=position.y/1.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float on;varying float h;void main(){gl_FragColor=vec4(vec3(.35,.85,1.)*pow(1.-h,2.)*on,1.);}'}))),front = add(new T.Mesh(new T.RingGeometry(.965,1,90).rotateX(-PI/2),flat(0xbff2ff,.95)));
    const rockets = Array.from({length:6},() => { const g = new T.Group(); g.rotation.order = 'YXZ'; g.add(cast('harvest-rocket',() => forge([[limb([[0,0,-.42],[0,0,0],[0,0,.5]],[.1,.19,.015],{sides:12,seg:14}),armour],[hoop(.15,.035,22),M.bright,0,0,-.3],...[0,1,2].map(i => [cutout([[0,-.34],[.3,-.5],[.26,-.24],[.1,.06]],.03,.012).rotateX(PI/2),plate,0,0,0,0,0,i*TAU/3])],{shadows:false}))); const fire = new T.Mesh(ball(.2,14),glare(0xff8a3a,.9)); fire.position.z = -.5; g.add(fire); g.fire = fire; return add(g); });

    // --- the yard in pieces ---
    const stone = textured('rock',0xb4ada2),clay = textured('rock',0xc07a50,.01),models = [
        () => new T.Mesh(boulder(1),stone),() => new T.Mesh(lathed([0,0],[.55,0],[.6,.05],[.82,.95],[.9,1],[.9,1.22],[.78,1.22],[.72,1],[0,.92]),clay),() => new T.Mesh(boulder(2),stone),() => crate(4),() => barrel(3),() => new T.Mesh(boulder(3),stone),() => sacks(2)
    ],SIZE = [.44,.42,.38,.62,.62,.48,.62],proto = [],things = Array.from({length:18},() => { const g = add(new T.Group()); g.kind = -1; g.rotation.order = 'YXZ'; return g; });
    /** Shows the `i`th loose thing as a stone, a pot, a crate and so on. */
    function thing(i,kind,x,y,z,time,size = 1) {
        const g = things[i%things.length]; if (g.kind !== kind) { g.clear(); const o = (proto[kind] ??= (() => { const m = models[kind](),b = new T.Box3().setFromObject(m),c = b.getCenter(vec()),w = new T.Group(); m.position.sub(c); w.add(m); m.traverse(q => { if (q.isMesh) q.castShadow = true; }); return w; })()).clone(); g.add(o); g.kind = kind; }
        g.visible = true; g.position.set(x,y,z); g.scale.setScalar(SIZE[kind]*size); g.rotation.set(time*.5+i,time*.7+i*2,time*.3); return g;
    }
    const spots = Array.from({length:12},() => { const o = add(new T.Mesh(new T.RingGeometry(.8,1,36).rotateX(-PI/2),flat(0xb58cff,.6))); return o; });
    // Pebbles and turf that have been on their way up for a while.
    const N = 110,bits = [add(new T.InstancedMesh(boulder(7),stone,N)),add(new T.InstancedMesh(boulder(9).scale(1,.55,1),textured('ground',0x9a8460),N))],blade = new T.Object3D(); for (const o of bits) o.frustumCulled = false;
    /** `k` is how much of the yard is in the air, `h` how high it has come. */
    function drift(center,time,k = 1,h = 15,wide = 15) {
        bits.forEach((o,q) => { o.visible = k > 0; if (!o.visible) return; for (let i = 0;i < N;i++) { const a = i*2.4+q,d = 1.5+(i*.618+q*.31)%1*wide,s = .05+(i*7+q*3)%10*.014,v = (i*.137+time*(.012+(i%5)*.004))%1,x = center.x+sin(a+time*.03)*d,z = center.z+cos(a+time*.03)*d; blade.position.set(x,floor(x,z)+.2+v*h,z); blade.rotation.set(time*.4+i,time*.3+i*2,i); blade.scale.setScalar(s*min(1,v*9)*min(1,(1-v)*5)*(i/N < k ? 1 : 0)*(q ? 1.6 : 1)+.0001); blade.updateMatrix(); o.setMatrixAt(i,blade.matrix); } o.instanceMatrix.needsUpdate = true; });
    }

    // --- poses. The game and the films use the same ones ---
    const NO = new T.Color(0x0c0f14),RED = new T.Color(0xff5a34),GOLD = new T.Color(0xffc65a),ICE = new T.Color(0x9ff2ff);
    /** `lamps` is how much is left in each, `lit` the one that counts, `bare` whether the heart lies open, `off` whether the body is gone. */
    function module(i,{x,z,y = HANG,face = 0,lamps = [1,1,1],lit = -1,bare = false,life = 1,off = false,roll = 0,mast = true,jolt = 0},time,dt) {
        const m = modules[i]; m.root.visible = true; m.root.position.set(x,y,z); m.mast.visible = mast; m.body.visible = !off; m.body.rotation.set(roll*.9+jolt*sin(time*50),face,roll*.6+.02*sin(time*.9+i)); m.spread = damp(m.spread,bare ? .85 : .02+.04*sin(time*1.3+i),4,dt || .001);
        m.claws.forEach((c,k) => { c.rotation.x = -m.spread-.05*sin(time*2+k); }); m.lights.forEach((l,k) => { const dead = lamps[k] <= 0,on = k === lit; l.color.copy(dead ? NO : on ? GOLD : RED); if (!dead) l.color.multiplyScalar(on ? 1.15+.35*sin(time*9) : .32); l.uniforms.clock.value = time; m.halos[k].visible = on && !dead; m.halos[k].material.opacity = .24+.14*sin(time*9); m.bulbs[k].scale.setScalar(on && !dead ? 1.08+.08*sin(time*9) : .9); }); m.heart.uniforms.clock.value = time*2;
        m.heart.color.copy(bare ? ICE : RED).multiplyScalar(bare ? .9+.35*sin(time*(7+10*(1-life))) : .5); m.core.scale.setScalar(bare ? 1.05+.06*sin(time*11) : .72); m.aura.visible = bare; m.aura.material.opacity = .22+.1*sin(time*8); return m;
    }
    /** `open` lets everything through. `drop` is how far it has fallen: 1 is on the lawn. */
    function machine(i,{x,z,y = STEADY,open = false,hit = 0,drop = 0,tied = true},time,dt) {
        const e = engines[i],g = floor(x,z); e.root.visible = true; e.calm = damp(e.calm,open ? 1 : 0,6,dt || .001); const h = lerp(g+y+.22*sin(time*.9+i),g+.9,drop); e.root.position.set(x,h,z); e.inner.rotation.set(drop*.7+hit*.2*sin(time*44),0,drop*.5+e.calm*.16*sin(time*2.3)); e.rings.forEach((r,k) => { const v = (1-drop)*(1-.72*e.calm); r.userData.a = (r.userData.a ?? k)+(dt || 0)*v*[1.5,-1.1,.8][k]; r.rotation.set(r.userData.a*[1,.4,.2][k]+k,r.userData.a*[.3,1,.5][k],r.userData.a*[.2,.3,1][k]); });
        const u = e.swirl.material.uniforms; u.clock.value = time; u.calm.value = e.calm; u.hit.value = hit-.42*drop; e.swirl.scale.setScalar(.95*(1-.35*drop)*(1+.05*sin(time*12)*e.calm)); const f = e.field.material.uniforms; f.clock.value = time; f.hit.value = hit; f.on.value = (1-e.calm)*(1-drop); e.field.visible = f.on.value > .02; e.tether.visible = tied && drop < .05; e.tether.scale.set(1+.2*sin(time*13),max(1,CEILING-h),1+.2*sin(time*13)); e.tether.material.opacity = .3+.08*sin(time*9); return e;
    }
    const aimDown = (o,from,to) => { o.position.copy(from); const d = vec().subVectors(to,from),l = d.length(); o.quaternion.setFromUnitVectors(DOWN,d.normalize()); o.scale.set(1,l,1); };
    /** The light from a module to a place on the lawn. */
    function lift(from,to,time,dt,k = 1) { light.visible = k > 0; aimDown(light,from,ground(to,-.1)); light.material.opacity = k*(.46+.08*sin(time*17)); lit.forEach((o,i) => { o.visible = k > 0; lay(o,to,.1+i*.015); o.scale.setScalar(RAY.r); }); if (dt > 0) for (let i = 0;i < 2;i++) { const a = Math.random()*TAU,r = Math.sqrt(Math.random())*RAY.r; fx.chips(to.x+sin(a)*r,floor(to.x,to.z)+.1,to.z+cos(a)*r,i ? 0x9ff2ff : 0x6a5438,1,1.4,{fall:-5,big:.035,long:1}); } }
    function missile(i,s,time,dt) { const o = rockets[i]; if (!o) return; o.visible = true; o.position.set(s.x,s.y,s.z); o.rotation.set(-(s.up ?? -.5),s.yaw ?? 0,time*5); o.scale.setScalar(1.35); o.fire.material.color.set(s.back ? 0x5ad4ff : 0xff8a3a); o.fire.scale.setScalar(1+.35*sin(time*50+i)); if (dt > 0 && Math.random() < .38) fx.puff(s.x,s.y,s.z,s.back ? 0x9adfff : 0xc8a89a,.55,.7,.1,.38); }

    // --- one frame of the game ---
    let steam = 0; const dust = vec(),away = vec();
    function harvest(g,time,dt,camera) {
        const b = g.boss,{hang} = b,floorY = p => floor(p.x,p.z); steam -= dt; const puff = steam < 0; if (puff) steam = .14;
        hang.forEach((p,i) => {
            if (i > b.part) return; const y = HANG;
            // What is down stays down, and the mast above it burns.
            if (i < b.part) { module(i,{...p,off:true},time,dt); wreck(i,p,1,time); if (puff) { fx.puff(p.x,y+2,p.z,0x2c2a30,2.2,2.2,1.2,.45); if (Math.random() < .3) fx.flare(p.x,y+2,p.z,0xff7a34,2.6,.4); if (Math.random() < .4) fx.puff(p.x,floorY(p)+1.2,p.z,0x2c2a30,2,2.4,1.5,.45); } return; }
            const come = b.state === 'come' ? smoothstep(b.t,0,1.9) : 0,fall = b.state === 'fallen' ? 1-b.t/b.span : 0;
            const m = module(i,{...p,y:y+come*15,face:b.face,lamps:b.nodes,lit:b.open || b.state !== 'hang' ? -1 : b.lit,bare:b.open,life:b.heart/HEART.hp,off:fall > .42,jolt:fall ? .05 : 0},time,dt); if (fall > .42) wreck(i,p,clamp((fall-.42)/.24,0,1)**2,time);
            b.nodes.forEach((n,k) => { if (n <= 0 && puff && !fall) { const q = m.bulbs[k].getWorldPosition(dust); fx.puff(q.x,q.y,q.z,0x2c2a30,1.2,1.5,1,.45); if (Math.random() < .3) fx.chips(q.x,q.y,q.z,0xffc06a,3,2); } });
            if (fall && fall < .42 && puff) { const q = {x:p.x+(Math.random()-.5)*4,z:p.z+(Math.random()-.5)*4}; fx.boom(q.x,y-2+Math.random()*3,q.z,1.5,0xffa24a); }
        });
        mark.visible = b.state === 'hang'; if (mark.visible) { const {x,y,z} = b.mark; mark.position.set(x,y,z); mark.quaternion.copy(camera.quaternion); mark.rotateZ(time*.8); const far = mark.position.distanceTo(camera.position); mark.scale.setScalar((b.open ? 1.55 : .95)*(1+.07*sin(time*7))*max(1,far/24)); mark.material.opacity = b.seat >= 0 ? .95 : .6; mark.material.color.set(b.power > 1 ? 0x8be9ff : 0xffd56a); }
        if (b.ray) { const k = min(1,b.ray.t/.5)*min(1,b.ray.left/.4); lift(away.set(b.x,b.y-2.1,b.z),b.ray,time,dt,k); }
        if (b.pulse) { const {r} = b.pulse,k = 1-r/PULSE.far; front.visible = wall.visible = true; lay(front,b.pulse,.2); front.scale.setScalar(r); front.material.opacity = k; wall.position.copy(ground(b.pulse,0)); wall.scale.set(r,1+k,r); wall.material.uniforms.on.value = k; }
        b.shells.forEach((s,i) => { if (s.t >= 0) missile(i,s,time,dt); });
    }
    function wreck(i,p,u,time) { const m = modules[i],y = floor(p.x,p.z); m.body.visible = true; m.body.position.y = lerp(0,y+1.1-HANG,u); m.body.rotation.set(.75*u,i*2+u,.4*u); m.lights.forEach(l => l.color.copy(NO)); m.heart.color.setHex(0xff6a2a).multiplyScalar(.15+.12*sin(time*5+i)); m.aura.visible = false; }
    function gravity(g,time,dt) {
        const b = g.boss,{cat} = g,rise = b.rise,drop = b.state === 'fallen' ? clamp((1-b.t/b.span-.35)/.25,0,1)**2 : 0; drift(g.layout.arena,time,1,15+rise*2);
        b.spots.forEach((p,i) => { if (i < b.part) machine(i,{...p,drop:1},time,dt); else if (i === b.part) machine(i,{...p,open:b.open,hit:b.flash*1.6,drop},time,dt); else machine(i,{...p,y:STEADY+4},time,dt); });
        let n = 0,s = 0; const near = b.held || b.state === 'fallen' ? null : b.near(); for (const o of b.items) {
            const y = floor(o.x,o.z); let h = .95+.16*sin(time*1.6+o.id)+rise*(.7+o.id%3*.3),x = o.x,z = o.z; if (o.fresh) h *= 1-min(1,o.fresh); if (o.state === 'held') { h = 1.5+rise+.05*sin(time*6); } else if (o.state === 'thrown') { const u = min(1,o.t/o.span),q = o.foe ?? b; x = lerp(o.from.x,q.x,u); z = lerp(o.from.z,q.z,u); h = lerp(o.from.y,o.foe ? .5 : b.y,u)+sin(u*PI)*.8; if (dt > 0) fx.puff(x,y+h,z,o.power > 1 ? 0x8be9ff : 0xc8a8ff,.8,.5,.1,.5); }
            thing(n++,o.kind,x,y+h,z,o.state === 'held' ? time*.4 : time,o === near ? 1.1+.05*sin(time*9) : 1); if (o.state === 'float' && s < spots.length) { const m = spots[s++]; m.visible = true; lay(m,o,.09); m.scale.setScalar(o === near ? .75 : .5); m.material.color.set(o === near ? 0xa6ff8a : b.open ? 0x8be9ff : 0xb58cff); m.material.opacity = o === near ? .95 : b.open ? .8 : .38; }
        }
        // What is about to come down hangs over its circle.
        for (const q of g.strikes) if (q.rock) { const k = q.left,y = floor(q.x,q.z),far = q.span > 2 ? 10+((q.x*7+q.z*3)%1+1)%1*2 : 9,h = k > .42 ? far+.2*sin(time*2+q.x) : far*(1-(1-k/.42)**2),u = q.span > 2 ? 1 : clamp((q.span-k)/.7,0,1); thing(n++,[0,2,5][q.kind ?? 0],lerp(b.x,q.x,u),y+lerp(b.y,h,u),lerp(b.z,q.z,u),time,1.3); }
        if (b.well) { const {well} = b,u = 1-b.t/WELL.tell; lit.forEach((o,i) => { o.visible = true; lay(o,well,.1+i*.015); o.scale.setScalar(i ? 2.1 : 2.1*u); o.material.color.set(i ? 0xe2ccff : 0x9a5cff); o.material.opacity = i ? .95 : .4; }); if (dt > 0) for (let i = 0;i < 3;i++) { const a = Math.random()*TAU,r = 2+Math.random()*(well.r-2),x = well.x+sin(a)*r,z = well.z+cos(a)*r; fx.puff(x,floor(x,z)+.25,z,i ? 0x8a6ac8 : 0x6a5a48,.6,.5,.3,.35); } } else { lit[0].material.color.set(0x8be9ff); lit[0].material.opacity = .2; lit[1].material.color.set(0xd6f7ff); }
        if (b.open && dt > 0 && Math.random() < .2) fx.chips(b.x,floor(b.x,b.z)+b.y,b.z,0x8be9ff,4,3); if (b.part && dt > 0 && Math.random() < .08) { const p = b.spots[0]; fx.puff(p.x,floor(p.x,p.z)+1.4,p.z,0x2c2a30,1.8,2,1.3,.45); }
        if (b.state === 'tremble' && dt > 0) for (let i = 0;i < 2;i++) { const a = Math.random()*TAU,r = 1+Math.random()*7,x = cat.x+sin(a)*r,z = cat.z+cos(a)*r; fx.chips(x,floor(x,z)+.05,z,0x6a5438,2,2.4,{fall:-3,long:1,big:.05}); }
    }
    const api = {
        all,modules,engines,module,machine,drift,thing,lift,mark,
        draw(g,time,dt,camera) { if (g.boss.kind === 'harvest') harvest(g,time,dt,camera); else if (g.boss.kind === 'gravity') gravity(g,time,dt); },
        hide() { for (const o of all.children) o.visible = false; },
        reset() { for (const m of modules) { m.body.position.y = 0; m.spread = 0; } for (const e of engines) e.calm = 0; }
    };
    return api;
}
