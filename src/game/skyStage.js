import * as T from 'three';
import {createBlasts} from './defenseFoes.js';
import {COURSE,GATE,PULSE,holeOf} from './ascentRules.js';
import {dice} from './heistProps.js';
import {ball,cast,cutout,forge,hoop,lamp,limb,metals,pipe,shellMaterial,slab,turn} from './warMetal.js';
import {mist,nanaShip} from './nanaShip.js';

// Between the lawn and the hull: storm clouds, falling parts, discs with one hole, and the shield at the end. Nana stays where
// she is and everything else comes towards her, along -z.

const {sin,cos,PI,max,min} = Math,TAU = PI*2,{lerp,damp} = T.MathUtils,vec = (...a) => new T.Vector3(...a);
const glare = (color,opacity = 1) => new T.MeshBasicMaterial({color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide});
const nowhere = Object.assign(() => -999,{flat:true});
/** How far behind Nana the camera flies. */
export const BACK = 6.2;

export function createSky({player,pawl,ship}) {
    const scene = new T.Scene(),M = metals(),armour = shellMaterial(0x424a5c,0xff6a2a,{glow:1.2,metalness:.7,roughness:.65,iridescence:.5}); scene.background = new T.Color(0x160e1e); scene.fog = new T.Fog(0x160e1e,45,170);
    const hemi = new T.HemisphereLight(0xe8b8b0,0x34405e,2),key = new T.DirectionalLight(0xffc9a8,2.6),near = new T.PointLight(0xbfeaff,30,18,1.5); key.position.set(-6,9,4); scene.add(hemi,key,near);
    const fx = createBlasts(scene,nowhere),nana = nanaShip(2.9); scene.add(nana.root); const add = o => { scene.add(o); o.visible = false; return o; },pool = (n,make) => Array.from({length:n},(_,i) => add(make(i)));

    // --- clouds, rain of sparks, and the lawn far below ---
    const r = dice(91),clouds = Array.from({length:44},(_,i) => { const o = new T.Sprite(new T.SpriteMaterial({map:mist(),color:[0x4a2c48,0x2c2540,0x8a4a4c][i%3],transparent:true,opacity:.5,depthWrite:false,fog:false})); const a = r(0,TAU),d = r(9,30); o.userData = {x:sin(a)*d,y:cos(a)*d*.8-2,z:r(0,130),s:r(14,34)}; scene.add(o); return o; });
    const dash = new T.InstancedMesh(new T.BoxGeometry(.018,.018,1),glare(0xffd9c8,.5),110),spot = new T.Object3D(),seeds = Array.from({length:110},() => [r(0,TAU),r(2.2,12),r(0,70),r(.6,1.6)]); dash.frustumCulled = false; scene.add(dash);
    const fires = Array.from({length:16},(_,i) => { const o = new T.Sprite(new T.SpriteMaterial({map:mist(),color:i%3 ? 0xff8a4a : 0x8be9ff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false})); scene.add(o); return o; });
    // From the second half on she flies between the ribs of the hull.
    const ribs = pool(6,() => cast('ascent-rib',() => forge([[turn([[8.6,-.5],[9.6,-.7],[10.2,0],[9.6,.7],[8.6,.5],[8.3,0],[8.6,-.5]],56).rotateX(PI/2),armour],...Array.from({length:12},(_,i) => { const a = i*TAU/12; return [slab(.9,.5,.9,.08),M.gun,sin(a)*8.5,cos(a)*8.5,0,0,0,-a]; }),...Array.from({length:12},(_,i) => { const a = i*TAU/12+.26; return [slab(1.2,.1,.3,.03),lamp(0xff6a3a),sin(a)*8.25,cos(a)*8.25,0,0,0,-a]; }),...[0,1,2,3].map(i => { const a = i*PI/2+.5; return [pipe(.22,16),M.copper,sin(a)*9.2,cos(a)*9.2,-8,PI/2]; })],{scale:.3,grime:0,shadows:false})));

    // --- what is in the way ---
    const plate = new T.MeshStandardMaterial({color:0x6a7080,map:M.gun.map,normalMap:M.gun.normalMap,roughness:.7,metalness:.55,vertexColors:true,envMap:M.gun.envMap,envMapIntensity:1});
    const gates = pool(3,() => cast('ascent-gate',() => {
        const s = new T.Shape(); s.absarc(0,0,5,0,TAU); const hole = new T.Path(); hole.absarc(0,GATE.off,GATE.hole,0,TAU,true); s.holes.push(hole); const disc = new T.ExtrudeGeometry(s,{depth:.34,bevelEnabled:true,bevelSize:.06,bevelThickness:.06,bevelSegments:2,curveSegments:48}).translate(0,0,-.17);
        return forge([[disc,plate],[hoop(5.1,.28,72),armour],[hoop(GATE.hole+.1,.1,48),lamp(0x7fe9ff),0,GATE.off,.24],[hoop(GATE.hole+.34,.06,48),M.bright,0,GATE.off,.24],...Array.from({length:10},(_,i) => { const a = i*TAU/10+.3; return [cutout([[-.4,0],[.4,0],[.26,1],[0,1.3],[-.26,1]],.16,.04),armour,sin(a)*4.7,cos(a)*4.7,.16,0,0,PI-a]; }),...Array.from({length:9},(_,i) => { const a = PI*.62+i*PI*.095; return [slab(.5,.12,.1,.03),lamp(0xff5a34),sin(a)*3.2,cos(a)*3.2,.24,0,0,-a]; }),[turn([[0,-.1],[.7,-.1],[.8,.1],[.5,.4],[0,.5]],24).rotateX(PI/2),M.gun,0,-1.1,.2],[ball(.3),lamp(0xff5a34),0,-1.1,.62]],{scale:.5,grime:0,shadows:false});
    }));
    const LOOKS = [
        () => forge([[cutout([[-1,-.3],[-.4,-.9],[.7,-.6],[1,.2],[.3,.8],[-.6,.7]],.22,.05),armour],[slab(1.2,.1,.4,.03),M.copper,0,.1,.2,.2,.5]],{scale:.6,grime:0,shadows:false}),
        () => forge([[slab(.4,.4,2.4,.06),M.gun],[slab(.9,.16,.5,.04),M.dark,0,.2,.8],[slab(.9,.16,.5,.04),M.dark,0,-.2,-.8],[slab(.1,.44,.3,.02),lamp(0xffa85a),.2,0,0]],{scale:.6,grime:0,shadows:false}),
        () => forge([[pipe(.3,2.1),M.copper],[pipe(.2,2.4),M.gun,.45,0,.2],[hoop(.42,.1),M.bright,0,.7,0,PI/2],[hoop(.42,.1),M.bright,0,-.7,0,PI/2]],{scale:.6,grime:0,shadows:false}),
        () => forge([[turn([[0,-.5],[.7,-.45],[1,0],[.6,.4],[0,.5]],20),armour],[limb([[0,0,0],[.9,.5,.3],[1.3,1.2,0]],[.16,.1,.02]),M.gun],[limb([[0,0,0],[-.8,-.6,-.3],[-1.2,-1.1,.2]],[.16,.1,.02]),M.gun]],{scale:.6,grime:0,shadows:false})
    ],junk = [0,1,2,3].map(k => pool(6,() => cast('ascent-junk'+k,LOOKS[k])));
    const gens = pool(3,() => { const g = new T.Group(); g.add(cast('ascent-gen',() => forge([[hoop(1.05,.12,40),M.bright],[hoop(1.05,.12,40),armour,0,0,0,0,PI/2],...[0,1,2,3].map(i => { const a = i*PI/2+PI/4; return [limb([[sin(a)*1,cos(a)*1,0],[sin(a)*1.7,cos(a)*1.7,-.3],[sin(a)*2,cos(a)*2,-1]],[.16,.12,.02]),armour]; })],{scale:.6,grime:0,shadows:false}))); g.core = new T.Mesh(ball(.72,28),lamp(0xffb03a)); g.halo = new T.Sprite(new T.SpriteMaterial({map:mist(),color:0xffa03a,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false})); g.halo.scale.setScalar(5); g.line = new T.Mesh(new T.CylinderGeometry(.06,.06,60,8).rotateX(PI/2).translate(0,0,-30),glare(0xffb05a,.35)); g.add(g.core,g.halo,g.line); return g; });
    const missiles = pool(6,() => { const g = new T.Group(); g.add(cast('ascent-missile',() => forge([[limb([[0,0,-.42],[0,0,0],[0,0,.5]],[.1,.19,.015],{sides:12,seg:14}),armour],...[0,1,2].map(i => [cutout([[0,-.34],[.3,-.5],[.26,-.24],[.1,.06]],.03,.012).rotateX(PI/2),M.red,0,0,0,0,0,i*TAU/3])],{shadows:false}))); g.fire = new T.Sprite(new T.SpriteMaterial({map:mist(),color:0xff7a3a,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false})); g.fire.position.z = -.6; g.fire.scale.setScalar(1.6); g.add(g.fire); g.scale.setScalar(1.5); return g; });
    const bolts = pool(8,() => new T.Mesh(new T.CapsuleGeometry(.09,1.1,4,10).rotateX(PI/2),glare(0x9dffe0,.95)));
    const bubble = add(new T.Mesh(new T.IcosahedronGeometry(1,3),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{clock:{value:0}},vertexShader:'varying vec3 n,p;void main(){n=normalize(normalMatrix*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float clock;varying vec3 n,p;void main(){float rim=pow(1.-abs(n.z),2.2);gl_FragColor=vec4(vec3(.3,1.,.8)*(rim*1.3+.1*(.5+.5*sin(p.y*16.-clock*5.))),1.);}'})));
    // The sight is a ring on whatever a pulse would hit.
    const mark = add(new T.Mesh(new T.RingGeometry(.86,1,40),new T.MeshBasicMaterial({color:0x9dffe0,transparent:true,depthTest:false,depthWrite:false,fog:false,side:T.DoubleSide}))); mark.renderOrder = 20;
    for (let i = 0;i < 4;i++) { const o = new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([-.14,1.34,0,.14,1.34,0,0,1.04,0],3)),mark.material); o.rotation.z = i*PI/2; o.renderOrder = 20; mark.add(o); }
    /** The ring that closes around Nana. Blue is the moment to roll. */
    const timer = add(new T.Mesh(new T.RingGeometry(.94,1,56),new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthTest:false,depthWrite:false,fog:false,side:T.DoubleSide}))); timer.renderOrder = 21;
    const wall = add(new T.Mesh(new T.CircleGeometry(40,64),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{clock:{value:0},gone:{value:0},left:{value:3}},vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform float clock,gone,left;varying vec2 p;
        float hex(vec2 q){q=abs(q);return max(dot(q,vec2(.5,.866)),q.x);}
        void main(){vec2 s=vec2(1.,1.732),q=p*.55,a=mod(q,s)-s*.5,b=mod(q-s*.5,s)-s*.5;vec2 g=dot(a,a)<dot(b,b)?a:b;vec2 id=q-g;float e=smoothstep(.4,.5,hex(g));float r=length(p);float n=fract(sin(dot(id,vec2(12.98,78.2)))*43758.5);
        float on=step(gone*1.25,n+r*.008);float wave=.5+.5*sin(r*1.2-clock*3.);vec3 c=mix(vec3(.35,.8,1.),vec3(1.,.5,.25),left/3.);gl_FragColor=vec4(c*(e*(.35+.5*wave)+.07+.1*wave*n)*on*(1.-smoothstep(28.,40.,r)),1.);}`})));

    const cat = player.container,eye = vec(),aim = vec(); let tilt = 0,pitch = 0,spin = 0,shake = 0;
    /** The world around her. `s` is how far she has come, `fly` how fast everything passes. */
    function air(time,dt,s,{rushing = 0,hull = min(1,s/COURSE),inside = max(0,(s-175)/60)} = {}) {
        clouds.forEach(o => { const {x,y,z,s:k} = o.userData,d = ((z-s*.9)%130+130)%130; o.position.set(x*(1+.3*inside),y,14-d); o.scale.set(k*1.5,k,1); o.material.opacity = .34*min(1,d/26)*min(1,(130-d)/40)*(1-.55*min(1,inside)); });
        seeds.forEach(([a,d,z,l],i) => { const q = ((z-s*1.7)%70+70)%70; spot.position.set(sin(a)*d,cos(a)*d,8-q); spot.scale.set(1,1,l*(1+rushing*3.5)); spot.updateMatrix(); dash.setMatrixAt(i,spot.matrix); }); dash.instanceMatrix.needsUpdate = true; dash.material.opacity = .22+.4*rushing;
        fires.forEach((o,i) => { const v = (time*.6+i*.37)%1,a = i*2.4; o.position.set(sin(a)*(10+i*2.2),-26-hull*16,-20-i*4); o.scale.setScalar(3+5*v); o.material.opacity = .5*(1-v)*(1-.7*min(1,inside)); });
        ribs.forEach((o,i) => { const d = ((i*24-s)%144+144)%144,z = 10-d,at = s+d-10; o.visible = at > 205; o.position.set(0,0,z); });
        ship.root.visible = true; ship.draw(time,{x:0,y:lerp(70,26,hull),z:lerp(-190,-62,hull),on:1,rock:.35}); ship.root.rotation.x = lerp(.62,1.05,hull); ship.root.scale.setScalar(lerp(.8,.62,hull));
    }
    const hide = () => { for (const list of [gates,...junk,gens,missiles,bolts]) for (const o of list) o.visible = false; mark.visible = timer.visible = wall.visible = bubble.visible = false; };
    /** Puts Nana somewhere with whoever is on her back. */
    function place(x,y,z,{roll = 0,nose = 0,yaw = PI,rider = true,friend = true,time = 0,dt = 0,hurt = 0,beam = 0,pose = 'sneak',crouch = 0} = {}) {
        nana.root.visible = true; nana.root.position.set(x,y,z); nana.root.rotation.set(-nose,0,roll); nana.draw(time,{hurt,beam,spin:0}); nana.root.updateMatrixWorld(true);
        if (rider) { cat.visible = true; cat.position.copy(nana.root.localToWorld(vec(.12,nana.top*.86,-.15))); cat.quaternion.copy(nana.root.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(-.1-crouch*.25,yaw,0,'YXZ'))); }
        pawl.group.visible = friend && pawl.ready; if (friend && pawl.ready) { pawl.pose = pose; pawl.step = 0; pawl.group.scale.setScalar(1.15); pawl.group.position.copy(nana.root.localToWorld(vec(-.62,nana.top*.62,.25))); pawl.group.quaternion.copy(nana.root.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(0,yaw,0))); pawl.update(dt || .001,time); }
        near.position.set(x+1,y+2.2,z+2.5);
    }

    /** One frame of the flight. */
    function draw(g,time,dt) {
        const b = g.boss,{s} = b,fast = b.boost && b.state === 'fly'; hide(); air(time,dt,s,{rushing:damp(draw.rush ?? 0,fast ? 1 : 0,5,dt || .001)}); draw.rush = damp(draw.rush ?? 0,fast ? 1 : 0,5,dt || .001);
        // A roll goes all the way around.
        spin = g.roll > .05 ? spin+(dt || 0)*TAU/.56*(b.vx >= 0 ? -1 : 1) : damp(spin-Math.round(spin/TAU)*TAU,0,12,dt || .001); tilt = damp(tilt,-b.vx*.075,9,dt || .001); pitch = damp(pitch,b.vy*.055,9,dt || .001);
        const ko = g.life <= 2 ? .5 : 0; place(b.x,b.y,0,{roll:tilt+spin,nose:pitch,time,dt,hurt:g.guard > .6 ? 1 : ko}); cat.visible = !(g.guard > .1 && Math.floor(g.guard*13)%2);
        const used = [0,0,0,0]; let n = 0,m = 0,k = 0;
        for (const o of b.list) {
            if (o.gone) continue; const z = -(o.s-s); if (z > 12 || z < -100) continue; const red = o.hurt > 0;
            if (o.kind === 'gate') { const q = gates[n++]; if (!q) continue; q.visible = true; q.position.set(0,0,z); q.rotation.z = -(o.turn+o.spin*b.time); }
            else if (o.kind === 'junk') { const q = junk[o.look][used[o.look]++]; if (!q) continue; q.visible = true; q.position.set(o.x,o.y,z); q.rotation.set(time*.7+o.id,time*.5+o.id*2,o.id); q.scale.setScalar(o.r*(red ? 1.15 : 1)); }
            else if (o.kind === 'gen') { const q = gens[m++]; if (!q) continue; q.visible = true; q.position.set(o.x,o.y,z); q.rotation.z = time*.8; q.scale.setScalar(.9+.05*sin(time*7)); q.core.material.color.set(red ? 0xffffff : 0xffb03a); q.halo.material.opacity = .55+.2*sin(time*9); }
            else if (o.on) { const q = missiles[k++]; if (!q) continue; q.visible = true; q.position.set(o.x,o.y,z); q.rotation.set(0,0,time*6); q.fire.scale.setScalar(1.4+.5*sin(time*41+o.id)); if (dt > 0 && Math.random() < .5) fx.puff(o.x,o.y,z-.8,0xc8a89a,.6,.6,.1,.4); }
        }
        b.bolts.forEach((o,i) => { const q = bolts[i%bolts.length],u = o.o ? o.t/o.len : 0; q.visible = true; q.position.set(o.o ? lerp(o.x,o.o.x,u) : o.x,o.o ? lerp(o.y,o.o.y,u) : o.y,o.o ? lerp(-1.4,-(o.o.s-s),u) : -1.4-o.t*PULSE.speed); });
        const at = b.mark; mark.visible = !!at; if (at) { mark.position.set(at.x,at.y,-(at.s-s)); mark.rotation.z = time; mark.scale.setScalar(max(.9,(at.s-s)*.05)*(1+.06*sin(time*9))); }
        const left = b.impact(); timer.visible = left < .85; if (timer.visible) { const now = left < .2; timer.position.set(b.x,b.y+.3,1.2); timer.scale.setScalar(1.5+2.6*left); timer.material.color.set(now ? 0x7ff0ff : 0xffffff); timer.material.opacity = now ? 1 : .35+.5*(1-left/.85); }
        bubble.visible = b.bubble > 0; bubble.position.set(b.x,b.y+.15,0); bubble.scale.setScalar(2.05*(b.bubble < .5 && sin(time*22) > 0 ? .96 : 1)); bubble.material.uniforms.clock.value = time;
        const far = COURSE+9-s; wall.visible = far < 130; wall.position.z = -far; const u = wall.material.uniforms; u.clock.value = time; u.left.value = b.gens; u.gone.value = b.state === 'through' ? min(1,b.t/1) : 0;
        if (dt > 0) { if (Math.random() < (fast ? .9 : .4)) fx.puff(b.x+(Math.random()-.5),b.y-.3,1.6,fast ? 0x9dffe0 : 0x5a8a80,.7,.4,0,.3); }
        fx.update(dt,cameraOf ?? null);
    }
    let cameraOf = null;
    function camera(cam,b,time,dt,still) {
        cameraOf = cam; shake = max(0,shake-dt*.9); const q = still ? 0 : shake*.5,tall = cam.aspect < 1 ? 1.5 : 1,back = BACK*tall+(draw.rush ?? 0)*.9; eye.set(b.x*.62+q*sin(time*71),b.y*.58+1.35*tall+q*sin(time*63+1),back); aim.set(b.x*.78,b.y*.72+.45,-9); cam.position.copy(eye); cam.lookAt(aim); cam.rotateZ(-tilt*.16);
    }
    return {scene,fx,nana,place,air,hide,draw,camera,wall,gens,jolt(v) { shake = max(shake,v); },reset() { fx.clear(); hide(); tilt = pitch = spin = shake = 0; draw.rush = 0; },ready:nana.ready};
}
