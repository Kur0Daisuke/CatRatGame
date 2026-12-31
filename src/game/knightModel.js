import * as T from 'three';
import {canvas,cone,cube,drum,masonry,materials,orb,softMap} from './kingdomKit.js';
import {BAIT,KICK,STREAM,SWEEPS} from './knightRules.js';

// The Royal Mechanical Knight: eleven years of things that got lost in a house. Sardine tins, flat irons, the hose of a vacuum
// cleaner, the works of a grandfather clock, and in the middle a light that nobody in the kingdom has built.

const TAU = Math.PI*2, {lerp,clamp} = T.MathUtils, ease = (v,a = 0,b = 1) => T.MathUtils.smoothstep(v,a,b);
/** Everything is built a little larger than it stands in the hall, so that the crown passes under the chandeliers. */
const SIZE = .86, HIP = 1.95, LINKS = 15, UP = new T.Vector3(0,1,0);
const light = (color,opacity = 1) => new T.MeshBasicMaterial({color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false});
const built = (parent,x,y,z,draw) => { const g = new T.Group(); g.position.set(x,y,z); parent.add(g); const m = masonry(g); draw(m); m.finish(); return g; };

export function createKnight(scene) {
    const M = materials(), root = new T.Group(), CORE = new T.MeshBasicMaterial({color:0x7dffe0}), EYE = new T.MeshBasicMaterial({color:0xffd35a});
    root.scale.setScalar(SIZE); scene.add(root);
    const body = built(root,0,HIP,0,m => {
        // Hips: a drum of a washing machine between two bolts.
        m.add(drum,M.iron,0,0,0,.62,1.7,.62,0,Math.PI/2); for (const s of [-1,1]) m.add(drum,M.gold,s*.86,0,0,.72,.1,.72,0,Math.PI/2);
        // The belly is a tin of sardines, and its lid has been rolled up.
        m.add(drum,M.tin,0,.72,0,1.95,1.05,1.6); for (const y of [.22,.72,1.22]) m.add(drum,M.gold,0,y,0,2.02,.07,1.67); for (let i = 0; i < 18; i++) { const a = i*TAU/18; for (const y of [.36,1.08]) m.add(orb,M.iron,Math.sin(a)*.97,y,Math.cos(a)*.8,.08); }
        m.add(new T.TorusGeometry(.42,.09,10,30),M.gold,0,.7,.78,1); m.add(new T.TorusGeometry(.52,.05,8,30),M.iron,0,.7,.74,1);
        for (let i = 0; i < 8; i++) { const a = i*TAU/8+.2; m.add(cube,M.gold,Math.sin(a)*.62,.7+Math.cos(a)*.62,.72,.1,.2,.1,0,-a); }
        // The chest is open at the front. Somebody has to see where he is going.
        m.add(drum,M.tin,0,1.5,-.12,2.1,.42,1.7); m.add(cube,M.tin,0,2.08,-.72,2,1.1,.24); for (const s of [-1,1]) { m.add(cube,M.tin,s*.92,2.05,-.12,.3,1.2,1.35); m.add(cube,M.gold,s*.92,2.05,.57,.34,1.24,.07); m.add(cube,M.paint,s*1.09,2.05,-.1,.05,.8,.9,0,0,0x8c1f30); m.add(orb,M.gold,s*1.12,2.05,-.1,.1,.42,.42); }
        m.add(drum,M.tin,0,2.72,-.12,2.1,.28,1.72); m.add(cube,M.gold,0,2.6,.66,1.7,.1,.1);
        // The seat of the throne has come along.
        m.add(cube,M.cloth,0,2.1,-.55,1.36,.95,.1,0,0,0x24365f); for (let i = 0; i < 6; i++) m.add(orb,M.gold,-.45+i%3*.45,1.9+Math.floor(i/3)*.4,-.49,.07); for (const [y,w,tone] of [[1.76,1,0x2f4f86],[1.86,.88,0xd9a13c]]) m.add(orb,M.cloth,0,y,-.1,w,.18,w*.8,0,0,tone);
        for (const s of [-1,1]) { m.add(drum,M.iron,s*.42,1.86,.42,.05,.42,.05,0,0,null,.5); m.add(orb,M.paint,s*.42,2.05,.52,.12,.12,.12,0,0,0xc2352f); }
        // Exhaust pipes.
        for (const s of [-1,1]) { m.add(drum,M.iron,s*.6,2.2,-1,.24,1.9,.24,0,0,null,-.12); m.add(drum,M.gold,s*.6,3.14,-1.11,.3,.1,.3); }
        m.add(drum,M.iron,0,2.95,0,.6,.4,.6);
    });
    const heart = new T.Mesh(orb,CORE); heart.position.set(0,.7,.56); heart.scale.setScalar(.62); body.add(heart);
    const lid = built(body,0,1.24,.86,m => { for (const s of [-1,1]) { m.add(cube,M.tin,s*.43,-.52,.02,.26,1.04,.05); m.add(cube,M.tin,0,-.52+s*.4,.02,.62,.24,.05); m.add(cube,M.gold,s*.1,-.52,.03,.035,.6,.04); } m.add(new T.TorusGeometry(.3,.035,8,28),M.gold,0,-.52,.05,1); m.add(drum,M.tin,0,0,.03,.16,1.12,.16,0,Math.PI/2); m.add(cube,M.gold,.66,0,.03,.24,.05,.05); });
    // Two wheels out of the grandfather clock carry the arms.
    const gears = [-1,1].map(s => built(body,s*1.3,2.3,-.1,m => { m.add(drum,M.gold,0,0,0,1.05,.16,1.05,0,Math.PI/2); m.add(drum,M.iron,s*.06,0,0,.5,.18,.5,0,Math.PI/2); for (let i = 0; i < 14; i++) { const a = i*TAU/14; m.add(cube,M.gold,0,Math.sin(a)*.57,Math.cos(a)*.57,.15,.15,.13,0,0,null,-a); } for (let i = 0; i < 4; i++) { const a = i*TAU/4; m.add(cube,M.dark,s*.09,Math.sin(a)*.34,Math.cos(a)*.34,.02,.14,.14,0,0,null,-a); } }));
    const hose = (m,len,n) => { for (let i = 0; i < n; i++) m.add(drum,i%2 ? M.iron : M.dark,0,-(i+.5)*len/n,0,i%2 ? .34 : .29,len/n,i%2 ? .34 : .29); };
    const fist = built(body,-1.52,2.3,-.05,m => { hose(m,1.35,12); m.add(orb,M.tin,0,-1.5,0,.62,.55,.62); for (let i = 0; i < 4; i++) m.add(cube,M.gold,-.2+i*.135,-1.78,.18,.09,.34,.1,0,0,null,.3); });
    // The right arm: a cheese grater with three pipes in it.
    const launcher = built(body,1.52,2.3,-.05,m => { hose(m,.95,9); m.add(cube,M.tin,0,-1.05,.36,.72,.66,1.4); for (let i = 0; i < 24; i++) for (const s of [-1,1]) m.add(orb,M.dark,s*.365,-1.28+i%4*.15,-.15+Math.floor(i/4)*.2,.02,.07,.1); for (const [x,y] of [[-.18,-.92],[.18,-.92],[0,-1.2]]) { m.add(drum,M.iron,x,y,1.06,.3,.2,.3,0,0,null,Math.PI/2); m.add(drum,M.dark,x,y,1.165,.23,.02,.23,0,0,null,Math.PI/2); } m.add(cube,M.gold,0,-.7,.36,.78,.06,1.44); });
    const stump = built(body,1.52,2.3,-.05,m => { hose(m,.7,7); m.add(orb,M.fire,0,-.74,0,.2); });
    const head = built(body,0,3.32,.12,m => {
        m.add(orb,M.tin,0,.08,0,1.12,.86,1.2); m.add(drum,M.gold,0,.04,0,1.15,.07,1.22); m.add(cone,M.tin,0,-.04,.82,.68,.95,.56,0,0,null,Math.PI/2); m.add(orb,M.dark,0,-.03,1.3,.2); m.add(cube,M.gold,0,.2,.72,.1,.05,.7,0,0,null,.22);
        for (const s of [-1,1]) { m.add(drum,M.tin,s*.52,.52,-.12,.66,.07,.66,0,s*.22,null,Math.PI/2-.12); m.add(drum,M.paint,s*.52,.52,-.075,.5,.05,.5,0,s*.22,0xb25a62,Math.PI/2-.12); m.add(drum,M.iron,s*.3,.15,.5,.32,.12,.32,0,0,null,Math.PI/2); for (let i = 0; i < 3; i++) m.add(cube,M.iron,s*.42,-.06-i*.07,.98,.62,.018,.018,s*-.35,s*(.12-i*.12)); }
        // The crown is the good cutlery.
        m.add(drum,M.gold,0,.52,-.02,.74,.16,.74); for (let i = 0; i < 9; i++) { const a = i*TAU/9, x = Math.sin(a)*.34, z = -.02+Math.cos(a)*.34; m.add(cube,i%3 ? M.tin : M.gold,x,.8,z,.09,.46,.03,a); m.add(orb,i%3 ? M.tin : M.gold,x,1.06,z,i%3 ? .1 : .2,.26,.05,a); }
    });
    for (const s of [-1,1]) { const eye = new T.Mesh(orb,EYE); eye.position.set(s*.3,.15,.57); eye.scale.setScalar(.21); head.add(eye); }
    // The nozzle of the vacuum cleaner is its lower jaw.
    const jaw = built(head,0,-.3,.3,m => { m.add(cube,M.iron,0,-.06,.42,.78,.2,.66); m.add(cube,M.paint,0,.05,.42,.8,.03,.68,0,0,0xa3182b); m.add(cube,M.dark,0,-.05,.76,.66,.13,.02); for (let i = 0; i < 6; i++) m.add(cube,M.tin,-.27+i*.108,.07,.72,.04,.08,.03); });
    // Legs are pistons between the hip and wherever the foot is put down.
    const legs = [-1,1].map(s => {
        const rod = (w,mat) => { const o = new T.Mesh(drum,mat); o.castShadow = true; o.userData.w = w; root.add(o); return o; }, knee = built(root,0,0,0,m => { m.add(orb,M.gold,0,0,0,.5); m.add(drum,M.iron,0,0,0,.26,.56,.26,0,Math.PI/2); });
        // A flat iron. It weighs what it weighs.
        const foot = built(root,0,0,0,m => { m.add(cube,M.tin,0,.09,-.1,.78,.18,.86); m.add(new T.CylinderGeometry(.5,.5,1,3).rotateY(Math.PI),M.tin,0,.09,.38,.9,.18,.8); m.add(cube,M.gold,0,.2,-.04,.6,.08,.9); m.add(orb,M.iron,0,.3,-.06,.5,.34,.6); for (const q of [-.3,.26]) m.add(drum,M.iron,0,.36,q,.07,.3,.07); m.add(drum,M.paint,0,.52,-.02,.12,.66,.12,0,0,0x8c1f30,Math.PI/2); });
        return {s,rods:[rod(.34,M.iron),rod(.2,M.tin),rod(.42,M.tin)],knee,foot,at:new T.Vector3(s*.95,0,.1),lift:0};
    });
    // A chain of plug sockets and coins, with the big kitchen knife at the end.
    const links = new T.InstancedMesh(orb,M.iron,LINKS), rings = new T.InstancedMesh(drum,M.gold,LINKS), knife = built(root,0,0,0,m => { m.add(cube,M.beam,0,0,.2,.12,.1,.5); m.add(cube,M.tin,0,.1,.86,.035,.4,.95); m.add(cone,M.tin,0,.1,1.44,.4,.24,.035,0,0,null,Math.PI/2); });
    for (const o of [links,rings]) { o.castShadow = true; o.frustumCulled = false; root.add(o); }

    // --- light and floor marks, in the measure of the hall ---
    const marks = new T.Group(); scene.add(marks); const flat = (geo,mat,order = 6) => { const o = new T.Mesh(geo.rotateX(-Math.PI/2),mat); o.renderOrder = order; o.visible = false; marks.add(o); return o; }, red = (o = .2) => Object.assign(light(0xff4a30,o),{blending:T.NormalBlending,polygonOffset:true,polygonOffsetFactor:-3});
    const target = flat(new T.CircleGeometry(1,48),red(.3)), rim = flat(new T.RingGeometry(.94,1.02,56),red(.95)), inner = flat(new T.RingGeometry(.9,1,48),red(.9)), wave = flat(new T.RingGeometry(.9,1,72),Object.assign(red(.9),{color:new T.Color(0xffb45a)})), sole = flat(new T.CircleGeometry(1,36),Object.assign(red(.5),{color:new T.Color(0x05030a)}),5);
    const fans = Object.fromEntries(Object.entries(SWEEPS).map(([id,s]) => [id,flat(new T.CircleGeometry(s.reach,60,Math.PI/2-s.half,s.half*2),red(.2))]));
    const edge = flat(new T.PlaneGeometry(1,1).translate(0,-.5,0),Object.assign(red(.8),{color:new T.Color(0xffc09a)}));
    const beam = new T.Mesh(new T.CylinderGeometry(.07,.13,1,14,1,true).translate(0,.5,0),light(0x8dffe6,.95)), glowBeam = new T.Mesh(new T.CylinderGeometry(.2,.34,1,16,1,true).translate(0,.5,0),light(0x2fe0c0,.3)), burn = flat(new T.PlaneGeometry(1,1).translate(0,-.5,0),light(0x7dffe0,.9),7); for (const o of [beam,glowBeam]) { o.visible = false; o.renderOrder = 8; marks.add(o); }
    const stream = new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(0,0,.5),new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,uniforms:{clock:{value:0},power:{value:0}},
        vertexShader:'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:'uniform float clock,power; varying vec2 v; void main(){ float x=abs(v.x-.5)*2., far=1.-v.y, lines=smoothstep(.62,.95,fract(far*5.+x*.5+clock*2.2)), side=smoothstep(.88,.94,x)*(1.-smoothstep(.97,1.,x)); gl_FragColor=vec4(.86,.93,1.,power*(.1+.5*lines*(1.-x*.5)+.7*side)*(1.-smoothstep(.8,1.,far))); }'})); stream.position.y = .07; stream.renderOrder = 6; stream.visible = false; marks.add(stream);
    // Where to go and what to break: a ring round every keg, an arrow over the next place, the reach of a kick, and a sight on the part.
    const posts = Array.from({length:4},() => flat(new T.RingGeometry(BAIT-.07,BAIT,56),Object.assign(red(.8),{color:new T.Color(0xffe3a0)}))), boot = flat(new T.RingGeometry(KICK-.05,KICK,64),Object.assign(red(.8),{color:new T.Color(0x9fe8ff)}));
    const arrow = new T.Mesh(new T.ConeGeometry(.24,.42,4).rotateX(Math.PI),new T.MeshBasicMaterial({color:0xffd34f,depthTest:false,transparent:true,fog:false})); arrow.renderOrder = 21; arrow.visible = false; marks.add(arrow);
    const sight = new T.Sprite(new T.SpriteMaterial({map:canvas(128,128,c => { c.lineWidth = 9; for (const [ink,w] of [['#1a0c08',17],['#fff',8]]) { c.strokeStyle = ink; c.lineWidth = w; c.beginPath(); for (let i = 0; i < 4; i++) { const a = i*Math.PI/2+.3; c.moveTo(64+44*Math.cos(a),64+44*Math.sin(a)); c.arc(64,64,44,a,a+.97); } c.stroke(); } }),depthTest:false,transparent:true,fog:false})); sight.renderOrder = 19; sight.visible = false; marks.add(sight);
    // Royal powder: a keg with a white mark, and small enough for a foot to miss.
    const kegs = Array.from({length:4},() => { const g = built(scene,0,0,0,m => { m.add(drum,M.paint,0,.34,0,.56,.62,.56,0,0,0xb3282c); m.add(drum,M.paint,0,.34,0,.63,.3,.63,0,0,0xb3282c); for (const y of [.08,.24,.44,.6]) m.add(drum,M.gold,0,y,0,y > .2 && y < .5 ? .65 : .59,.04,y > .2 && y < .5 ? .65 : .59); for (let i = 0; i < 4; i++) m.add(orb,M.cream,Math.sin(i*TAU/4)*.3,.34,Math.cos(i*TAU/4)*.3,.2,.2,.06,i*TAU/4); m.add(drum,M.beam,0,.68,0,.12,.06,.12); m.add(drum,M.cream,.03,.78,0,.03,.2,.03,0,-.3); m.add(orb,M.fire,.07,.89,0,.09); }); g.visible = false; return g; });
    const rockets = Array.from({length:4},() => { const g = built(scene,0,0,0,m => { const y = 0xf2bd3d; m.add(drum,M.paint,0,0,-.05,.26,.46,.26,0,0,y,Math.PI/2); m.add(cone,M.paint,0,0,.32,.26,.3,.26,0,0,0xc2352f,Math.PI/2); for (let i = 0; i < 5; i++) m.add(orb,M.paint,Math.sin(i*2.4)*.12,Math.cos(i*2.4)*.12,-.2+i*.08,.08,.08,.08,0,0,0xc48a1c); for (let i = 0; i < 4; i++) { const a = i*TAU/4; m.add(cube,M.tin,Math.sin(a)*.17,Math.cos(a)*.17,-.27,.03,.2,.16,0,-a); } m.add(cone,M.fire,0,0,-.44,.2,.34,.2,0,0,null,-Math.PI/2); }); g.visible = false; return g; });
    const soft = softMap(), clouds = Array.from({length:22},() => { const s = new T.Sprite(new T.SpriteMaterial({map:soft,color:0xffffff,transparent:true,opacity:0,depthWrite:false})); s.visible = false; scene.add(s); return {s,life:0,all:1,size:1,rise:1,fire:false}; }); let cloud = 0;
    function puff(x,y,z,{size = .7,life = 1,rise = .7,fire = false,dark = false} = {}) { const c = clouds[cloud++%clouds.length]; Object.assign(c,{life,all:life,size,rise,fire}); c.s.material.color.set(fire ? 0xffa348 : dark ? 0x3a3032 : 0xcfc6c0); c.s.material.blending = fire ? T.AdditiveBlending : T.NormalBlending; c.s.position.set(x,y,z); c.s.visible = true; }

    // --- posing ---
    const hip = new T.Vector3(), to = new T.Vector3(), mid = new T.Vector3(), axis = new T.Vector3(), dot = new T.Object3D(), spots = Array.from({length:LINKS+1},() => new T.Vector3()), q = new T.Quaternion();
    const span = (o,a,b,from,upto) => { axis.subVectors(b,a); const l = axis.length() || .01; axis.divideScalar(l); o.position.copy(a).addScaledVector(axis,l*(from+upto)/2); o.quaternion.setFromUnitVectors(UP,axis); o.scale.set(o.userData.w,l*(upto-from),o.userData.w); };
    const pose = {bend:0,open:0,jaw:0,sink:0,roll:0,arm:0,fist:0,head:0,glow:1}; let step = 0, smoke = 0, tailAt = Math.PI, tailLow = 0, last = '';
    const world = (v,x,y,z) => v.set(x,y,z).applyMatrix4(root.matrixWorld);
    /** From the hall into the measure of the machine. */
    const local = (v,x,y,z) => root.worldToLocal(v.set(x,y,z));

    const api = {
        root,marks,kegs,rockets,
        /** The place of the King, and of the core, in the hall. */
        seat(v) { return body.localToWorld(v.set(0,1.9,.02)); },core(v) { return body.localToWorld(v.set(0,.7,1.1)); },arm(v) { return body.localToWorld(v.set(1.5,1.2,.7)); },knee(v) { return v.copy(legs[0].knee.position).applyMatrix4(root.matrixWorld); },
        puff,
        /** A ball of fire with smoke behind it. */
        blast(x,y,z,big = true) { for (let i = 0; i < (big ? 4 : 2); i++) puff(x+(i%2-.5)*.4*i*.5,y+.2*i,z+(i>1 ? .3 : -.1),{size:(big ? 2 : 1.1)-i*.2,life:.42+i*.05,rise:1.4,fire:true}); for (let i = 0; i < (big ? 3 : 1); i++) puff(x+(i-1)*.5,y+.4,z,{size:big ? 1.5 : .8,life:1.1,rise:1.1,dark:true}); },
        cut() { last = ''; tailAt = Math.PI; for (const l of legs) { l.set = false; l.lift = 0; } },
        show(on) { root.visible = on; if (!on) { marks.visible = false; for (const o of [...kegs,...rockets]) o.visible = false; for (const c of clouds) { c.life = 0; c.s.visible = false; } } },
        /**
         * `foe` is the opponent from the rules, or {x, z, yaw, state, y} in a film. `broken` counts the parts that are gone. In a film `lean`, `collapse`
         * and `open` are set by hand.
         */
        draw(foe,broken,dt,time) {
            root.visible = true; const {state,move} = foe, k = r => dt ? 1-Math.exp(-dt*r) : last ? 0 : 1, striking = state === 'strike', aiming = state === 'shake' || state === 'windup', sag = foe.collapse ?? 0;
            root.position.set(foe.x,foe.y ?? 0,foe.z); root.rotation.set(-(foe.tip ?? 0),foe.yaw,0,'YXZ'); root.updateMatrixWorld(true); step += (foe.walk ?? 0)*dt*3.4;
            const hot = state === 'open' || state === 'held', aim = (key,v,r = 7) => { pose[key] += (v-pose[key])*k(r); };
            aim('open',foe.open ?? (hot ? 1 : 0),6); aim('jaw',move === 'vacuum' && (aiming || striking) ? 1 : hot ? .5 : .1); aim('bend',(hot ? .3 : move === 'vacuum' && (aiming || striking) ? .34 : move === 'laser' && aiming ? -.14 : move === 'stomp' && aiming ? -.1 : 0)+(foe.lean ?? 0));
            aim('sink',(hot ? .55 : 0)+(broken > 0 ? .22 : 0)+sag*1.5,5); aim('roll',(broken > 0 ? .1 : 0)+(state === 'reel' ? .1*Math.sin(time*19) : 0),9); aim('arm',move === 'volley' && (aiming || striking) ? 1 : 0,6); aim('fist',hot ? .5 : move === 'tail' && aiming ? .9 : 0); aim('head',hot ? .5 : state === 'reel' ? -.35 : 0);
            const bob = .05*Math.abs(Math.sin(step))+.02*Math.sin(time*2.1); body.position.set(0,HIP-pose.sink+bob,0); body.rotation.set(pose.bend+(hot ? .02*Math.sin(time*31) : 0),.05*Math.sin(step),-pose.roll+.03*Math.sin(step)); lid.rotation.x = -2.2*pose.open;
            head.rotation.set(pose.head*.5-pose.bend*.5+.03*Math.sin(time*1.7),.12*Math.sin(time*.9),state === 'reel' ? .12*Math.sin(time*23) : 0); jaw.rotation.x = .55*pose.jaw+(pose.jaw > .7 ? .05*Math.sin(time*40) : 0);
            gears.forEach((g,i) => { g.rotation.x = (i ? 1 : -1)*(time*.7+step*.6); }); fist.rotation.set(-.25-1.1*pose.fist+.16*Math.sin(step),0,-.18); launcher.visible = broken < 2; stump.visible = !launcher.visible; launcher.rotation.set(-.1-.12*Math.sin(step)-.35*pose.arm,-.12*pose.arm,.12); stump.rotation.set(.1*Math.sin(time*7),0,.2+.1*Math.sin(time*5));
            // Both arms look for something to hold on to.
            if (foe.flail) { fist.rotation.set(-1.5+.9*Math.sin(time*11),0,-.5-.3*Math.sin(time*8)); stump.rotation.set(-1.2+Math.sin(time*13),0,.6); }
            // The core: calm, charging, overheated, or gone out.
            const dead = broken > 2, charge = move === 'laser' && (aiming || striking) ? 1 : 0; pose.glow = dead ? .1 : 1+.25*Math.sin(time*(hot ? 22 : 4))+charge*.6; heart.scale.setScalar(.56*(dead ? 1 : 1+.12*charge+.05*Math.sin(time*(hot ? 24 : 5)))); CORE.color.set(dead ? 0x23312f : hot ? 0xffa04a : 0x6dffdc).multiplyScalar(dead ? 1 : Math.min(1.6,pose.glow)); EYE.color.set(dead ? 0x2a2320 : hot ? 0x9a5a30 : aiming ? 0xff3d26 : 0xffd35a);
            // --- legs ---
            body.updateMatrixWorld(true);
            legs.forEach((leg,i) => {
                const lame = !i && broken > 0, swing = Math.sin(step+(i ? Math.PI : 0)); to.set(leg.s*(lame ? 1.3 : .92),Math.max(0,swing)*.28*Math.min(1,(foe.walk ?? 0)*2),.12+.42*Math.cos(step+(i ? Math.PI : 0))*Math.min(1,(foe.walk ?? 0)*2)); if (lame) to.z -= .35;
                // The left foot does the stamping, as long as there is one.
                if (!i && move === 'stomp' && foe.mark && !lame) {
                    if (state === 'shake') { local(mid,foe.mark.x,0,foe.mark.z); const u = foe.raised ? 1 : ease(1-foe.t/foe.span,0,.45), dip = foe.bluff ? .75*Math.sin(Math.PI*ease(1-foe.t/foe.span,.55,1)) : 0, fall = 1-ease(foe.t,0,.09); to.lerp(mid,u); to.y = 1.75*u*(1-(foe.bluff ? dip : fall)); }
                    else if (striking) { local(mid,foe.mark.x,0,foe.mark.z); to.lerp(mid,1-ease(foe.gone,1.8,4)); to.y = .3*Math.sin(Math.PI*ease(foe.gone,1.8,4)); }
                } else if (!i && move === 'stomp' && state === 'windup') to.y += .5*(1-foe.t/foe.span);
                if (foe.y < 0) to.y = 0; leg.at.lerp(to,leg.set ? k(move === 'stomp' && !i ? 30 : 14) : 1); leg.set = true;
                leg.foot.position.copy(leg.at); leg.foot.rotation.set(-.25*clamp(leg.at.y,0,1),leg.s*.12,lame ? .5 : 0); hip.set(leg.s*.86,body.position.y,0); mid.copy(leg.at); mid.y += .42;
                leg.knee.position.lerpVectors(hip,mid,.5); leg.knee.position.z += .5+.18*leg.at.y-(lame ? .3 : 0); leg.knee.position.x += leg.s*.16; span(leg.rods[0],hip,leg.knee.position,0,1); span(leg.rods[1],leg.knee.position,mid,0,1); span(leg.rods[2],leg.knee.position,mid,0,.55);
            });
            // --- the tail: rolled up behind it, or flat across the floor ---
            const out = move === 'tail' && (state === 'shake' || striking) ? 1 : 0; tailLow += (out-tailLow)*k(out ? 9 : 4); const goal = out ? foe.sweep : Math.PI+.35*Math.sin(time*1.1); tailAt = out ? foe.sweep : tailAt+Math.atan2(Math.sin(goal-tailAt),Math.cos(goal-tailAt))*k(3);
            const lag = striking && out ? -(foe.side ?? 1)*.2 : 0;
            for (let i = 0; i <= LINKS; i++) { const u = i/LINKS, curl = (1-tailLow)*u*1.7, a = tailAt+lag*u*u+curl*Math.sin(time*.8)*.4, r = lerp(.7+2.3*Math.sin(u*2.1),1+5.3*u/SIZE*.98,tailLow); spots[i].set(Math.sin(a)*r,lerp(HIP-.2-pose.sink*.6+1.6*u*u-1.2*Math.sin(u*Math.PI),lerp(1.1,.2,Math.min(1,u*2.2)),tailLow),Math.cos(a)*r); }
            for (let i = 0; i < LINKS; i++) { axis.subVectors(spots[i+1],spots[i]).normalize(); dot.position.copy(spots[i]); dot.quaternion.setFromUnitVectors(UP,axis); const w = lerp(.42,.2,i/LINKS); dot.scale.set(w,w*1.15,w); dot.updateMatrix(); links.setMatrixAt(i,dot.matrix); dot.scale.set(w*1.12,.06,w*1.12); dot.updateMatrix(); rings.setMatrixAt(i,dot.matrix); } links.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = true;
            knife.position.copy(spots[LINKS]); q.setFromUnitVectors(new T.Vector3(0,0,1),axis); knife.quaternion.copy(q); if (tailLow > .5) knife.rotateZ(Math.PI/2);
            last = state; root.updateMatrixWorld(true);
            // Smoke from the pipes, and from everything that is broken.
            if (dt > 0 && (smoke -= dt) <= 0) { smoke = hot || state === 'reel' ? .07 : .22; const n = Math.floor(time*10)%(2+broken*2); if (n < 2) world(mid,(n ? 1 : -1)*.6,body.position.y+3.2,-1.1); else if (n < 4) api.knee(mid); else if (n < 6) api.arm(mid); else api.core(mid); if (hot && n < 1) api.core(mid); puff(mid.x,mid.y,mid.z,{size:hot ? .9 : .55,life:1,rise:.9,dark:n > 1 && broken > 0}); }
        },
        /** Everything that lies or flies in the hall during the fight. */
        arena(game,dt,time,cat,rise = () => 0) {
            const foe = game.main, on = game.phase === 'fight', {move,state} = foe; marks.visible = true;
            const aiming = on && state === 'shake', stamp = on && move === 'stomp' && !!foe.mark; target.visible = rim.visible = inner.visible = aiming && stamp; sole.visible = target.visible;
            if (target.visible) { const u = 1-foe.t/foe.span, good = game.baited; for (const o of [target,rim,inner,sole]) { o.position.set(foe.mark.x,.05,foe.mark.z); o.material.color.set(o === sole ? 0x05030a : good ? 0xffc83d : foe.bluff ? 0xffe27a : 0xff4a30); } sole.scale.setScalar(.35+.55*u); inner.scale.setScalar(clamp(2.3-1.3*u/.9,1,2.3)); target.material.opacity = .16+.25*u; }
            wave.visible = on && stamp && state === 'strike'; if (wave.visible) { wave.position.set(foe.mark.x,.07,foe.mark.z); wave.scale.setScalar(Math.max(.05,foe.gone+.12)); wave.material.opacity = .95-.6*foe.gone/4.1; }
            for (const [id,fan] of Object.entries(fans)) { fan.visible = on && move === id && (state === 'shake' || state === 'strike'); fan.position.set(foe.x,.05,foe.z); fan.rotation.y = foe.yaw+Math.PI; }
            const fan = SWEEPS[move], beaming = on && move === 'laser' && state === 'strike'; edge.visible = !!fan && aiming; if (edge.visible) { edge.position.set(foe.x,.06,foe.z); edge.rotation.y = foe.yaw+foe.sweep; edge.scale.set(.14,1,fan.reach); edge.material.opacity = .4+.4*Math.abs(Math.sin(time*14)); }
            beam.visible = glowBeam.visible = burn.visible = beaming;
            if (beaming) { const a = foe.yaw+foe.sweep; api.core(mid); hip.set(foe.x+Math.sin(a)*13,.05,foe.z+Math.cos(a)*13); axis.subVectors(hip,mid); const l = axis.length(); axis.divideScalar(l); for (const o of [beam,glowBeam]) { o.position.copy(mid); o.quaternion.setFromUnitVectors(UP,axis); o.scale.set(1+.2*Math.sin(time*50),l,1+.2*Math.sin(time*50)); } burn.position.set(foe.x,.08,foe.z); burn.rotation.y = a; burn.scale.set(.34+.08*Math.sin(time*44),1,14); }
            stream.visible = on && move === 'vacuum' && (state === 'windup' || state === 'strike'); if (stream.visible) { stream.position.set(foe.x,.07,foe.z); stream.rotation.y = foe.yaw; stream.scale.set(STREAM.wide*2,1,STREAM.reach); stream.material.uniforms.clock.value = time; stream.material.uniforms.power.value = state === 'windup' ? .5*(1-foe.t/foe.span) : 1; }
            kegs.forEach((g,i) => { const b = game.barrels[i]; g.visible = !!b; if (!b) return; const u = clamp(b.t/.5,0,1); g.position.set(b.x,b.by ? .5+.05*Math.sin(time*16) : (1-u*u)*3.2+rise(b.x,b.z),b.z); g.rotation.y = i*2+b.x; g.scale.setScalar(1.1+(u < 1 ? 0 : .02*Math.sin(time*5+i))); });
            // The signs for the cat.
            const calm = on && state !== 'reel' && state !== 'held', near = game.aimAt === 'leg' ? game.keg(cat) : null, there = near && game.keg(cat,BAIT-.1), thief = game.thieves.find(f => f.state === 'out'), hot = state === 'open', bob = .1*Math.sin(time*6);
            posts.forEach((o,i) => { const b = game.barrels[i]; o.visible = on && !!b && b.t > .5 && !b.by; if (!o.visible) return; const here = b === there; o.position.set(b.x,.055,b.z); o.scale.setScalar(here ? 1+.03*Math.sin(time*9) : 1); o.material.color.set(here ? 0x9dff8a : 0xffe3a0); o.material.opacity = here ? 1 : b === near ? .8 : .35; });
            arrow.visible = calm && (hot || !!thief || !!near && !there); if (arrow.visible) { if (hot) { api.core(mid); arrow.position.set(mid.x,mid.y+.95+bob,mid.z); } else if (thief) arrow.position.set(thief.x,1.75+bob,thief.z); else arrow.position.set(near.x,1.6+bob,near.z); arrow.rotation.y = time*2; }
            const shots = game.missiles.filter(m => m.state === 'strike' || m.state === 'shake'), close = shots.some(m => m.state === 'strike' && Math.hypot(m.x-cat.x,m.z-cat.z) < KICK+.15); boot.visible = on && shots.length > 0; if (boot.visible) { boot.position.set(cat.x,.06,cat.z); boot.material.color.set(close ? 0xffd34f : 0x9fe8ff); boot.material.opacity = close ? 1 : .55; }
            sight.visible = calm && game.part < 3; if (sight.visible) { api[{leg:'knee',arm:'arm',core:'core'}[game.aimAt]](sight.position); sight.scale.setScalar((hot ? 1.5 : 1.05)+.06*Math.sin(time*5)); sight.material.rotation = time*.7; sight.material.color.set(hot ? 0xffd34f : 0xffe9c2); sight.material.opacity = hot ? 1 : .6; }
            const flying = game.missiles; rockets.forEach((g,i) => { const m = flying[i]; g.visible = !!m && m.state !== 'gone'; if (!g.visible) return; g.position.set(m.x,m.height,m.z); g.rotation.set(0,m.yaw,time*(m.state === 'shake' ? 4 : 11),'YXZ'); g.scale.setScalar(m.state === 'spawn' ? .6+.9*Math.min(1,m.t) : 1.5); if (dt > 0 && m.state !== 'shake' && Math.random() < dt*16) puff(m.x,m.height,m.z,{size:.35,life:.5,rise:.2}); });
        },
        air(dt) { for (const c of clouds) { if (c.life <= 0) { c.s.visible = false; continue; } c.life -= dt; const u = 1-Math.max(0,c.life)/c.all; c.s.position.y += c.rise*dt; c.s.scale.setScalar(c.size*(c.fire ? .5+u : .5+1.1*u)); c.s.material.opacity = (c.fire ? 1 : .5)*(1-u)**(c.fire ? 1 : 1.4); } }
    };
    api.show(false); return api;
}
