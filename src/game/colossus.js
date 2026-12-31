import * as T from 'three';
import {ball,cutout,forge,hoop,lamp,limb,metals,nightSky,pipe,shellMaterial,slab,turn} from './warMetal.js';
import {shaft} from './collectorShip.js';

// The Colossus: a walking fortress on four legs, taller than the trees. Every leg is planted on a real spot and bends to reach
// it, so the body has weight. Pistons slide, the head searches, and two cannons follow whatever it looks at.

const {sin,cos,PI,abs,acos,max} = Math,TAU = PI*2,{lerp,clamp,damp} = T.MathUtils,both = f => [-1,1].flatMap(f),put = (g,o,x = 0,y = 0,z = 0) => { g.add(o); o.position.set(x,y,z); return o; };
const THIGH = 3.5,SHIN = 4.4,HIPS = [[-1,1],[1,1],[-1,-1],[1,-1]],lathed = (...p) => turn(p,30);

export function createColossus() {
    const M = metals(),armour = shellMaterial(0x4a4e60,0xff4a22,{glow:1.5,metalness:.7,roughness:.7,iridescence:.35}),plate = new T.MeshStandardMaterial({color:0x7d8089,map:M.gun.map,normalMap:M.gun.normalMap,roughnessMap:M.gun.roughnessMap,roughness:.8,metalness:.6,envMap:nightSky(),envMapIntensity:1.1,vertexColors:true}),eyes = lamp(0xff3a22),hot = lamp(0xff7a3a),root = new T.Group(),body = put(root,new T.Group(),0,6.2,0),S = {scale:.42,grime:.5};
    body.add(forge([
        // The hull: a keel, a deck, and plates that overlap like the back of an armadillo.
        [slab(3,1.1,5,.32),plate,0,0,0],[slab(2.3,.7,4.4,.24),M.dark,0,-.78,0],...[-1.9,-1,0,.95].map((z,i) => [cutout([[-1.95,-.3],[-1.75,.55],[-1.05,1.15],[0,1.38],[1.05,1.15],[1.75,.55],[1.95,-.3],[1.6,-.36],[1.4,.4],[0,1.02],[-1.4,.4],[-1.6,-.36]],.86,.07),i%2 ? plate : armour,0,.12+(i === 1 || i === 2 ? .14 : 0),z-.3]),
        ...both(s => [[slab(.5,.9,3.7,.16),armour,s*1.72,-.12,0,0,0,s*.2],...[-1.3,-.45,.45,1.3].map(z => [slab(.12,.5,.6,.05),M.dark,s*2.02,-.1,z,0,0,s*.2]),...[-1.3,-.45,.45,1.3].map(z => [slab(.05,.34,.42,.02),hot,s*2.07,-.1,z,0,0,s*.2]),[limb([[s*.8,1.1,-2.1],[s*1.5,1.3,-1],[s*1.6,1,1],[s*1.1,.6,2.1]],[.1,.13,.12,.09],{sides:10,seg:26}),M.rubber]]),
        // Chimneys and a row of horns.
        ...both(s => [[lathed([.28,0],[.34,.1],[.3,.2],[.26,1.3],[.34,1.36],[.34,1.5],[.24,1.5],[.2,1.3]),plate,s*.85,1,-2.1,-.32],[lathed([.18,0],[.22,.1],[.18,.9],[.24,.96],[.24,1.06],[.15,1.06]),plate,s*1.4,.8,-1.75,-.4]]),...[[-1.7,1.1],[-.9,1.35],[-.05,1.3],[.8,1]].map(([z,l]) => [limb([[0,0,0],[0,l*.7,-l*.15],[0,l*1.2,-l*.75]],[.2,.12,.01],{sides:9,seg:14}),armour,0,1.3,z]),
        // Under the belly hangs the reactor, behind bars.
        [lathed([0,-1.05],[.5,-1],[.95,-.7],[1.05,-.2],[1.05,0],[0,0]),plate,0,-1.05,-.2],...Array.from({length:12},(_,i) => { const a = i*TAU/12; return [limb([[0,0,1.08],[0,-.5,1.1],[0,-.95,.7]],[.06,.07,.05],{sides:8}),M.gun,0,-1.05,-.2,0,a]; }),[hoop(.8,.05,40),hot,0,-1.62,-.2,PI/2],
        ...HIPS.map(([s,f]) => [lathed([0,0],[.75,0],[.82,.1],[.82,.4],[.68,.5],[.3,.54],[0,.54]),plate,s*1.55,-.25,f*1.9,0,0,s*-PI/2])
    ],S));
    const reactor = put(body,new T.Mesh(ball(.78,30),hot),0,-1.4,-.2);
    // --- the head: one long skull with four eyes, and jaws that crush ---
    const neck = put(body,new T.Group(),0,.25,2.5); neck.add(forge([[limb([[0,0,-.4],[0,.1,.3],[0,.02,.9]],[.7,.6,.5],{sides:16,seg:14}),M.rubber],...[-.1,.18,.46].map(z => [hoop(.62-z*.16,.09,30),M.gun,0,.06,z])],S));
    const head = put(neck,new T.Group(),0,.05,1); head.add(forge([
        [cutout([[-.95,-.35],[-1,.15],[-.62,.62],[0,.78],[.62,.62],[1,.15],[.95,-.35],[.5,-.6],[-.5,-.6]],1.2,.12),armour,0,0,-.5],[cutout([[-.62,-.2],[-.6,.2],[-.3,.46],[.3,.46],[.6,.2],[.62,-.2],[.3,-.36],[-.3,-.36]],.8,.1),plate,0,.02,.55],[slab(1.5,.2,1,.08),plate,0,.5,.35,.24],[slab(1.7,.12,.3,.05),M.dark,0,.12,1.32],...both(s => [[limb([[0,0,0],[s*.4,.4,-.25],[s*.55,1.05,-.85]],[.2,.14,.01],{sides:10,seg:16}),armour,s*.72,.42,0],[cutout([[0,0],[.5,.1],[.62,.5],[.2,.62]].map(([x,y]) => [x*s,y]),.14,.04),plate,s*.7,-.36,.4],[pipe(.09,.8),M.bright,s*.5,-.5,.35,1.1]])
    ],S));
    [[-.46,.13],[-.16,.17],[.16,.17],[.46,.13]].forEach(([x,y],i) => { const o = put(head,new T.Mesh(ball(1,16),eyes),x,y,1.44); o.scale.set(.12,i%3 ? .075 : .09,.07); });
    const jaws = [-1,1].map(s => put(head,forge([[limb([[0,0,0],[s*.5,-.1,.5],[s*.42,-.18,1.1],[-s*.02,-.2,1.5]],[.2,.22,.16,.015],{sides:10,seg:20,flat:.7}),plate],...[.55,.85,1.15].map(z => [limb([[0,0,0],[-s*.2,0,.12]],[.07,.005],{sides:7,seg:5}),M.bright,s*(.4-abs(z-.8)*.2),-.16,z])],S),s*.55,-.38,.55)),beam = put(head,shaft(.14,2.2,20,0xffb08a,.12),0,.12,1.5); beam.rotation.x = -PI/2+.42;
    // --- the cannons on its shoulders ---
    const guns = [-1,1].map(s => { const g = put(body,new T.Group(),s*1.75,1.35,.9); g.add(forge([[slab(.85,.8,1.5,.18),armour,0,0,-.25],[lathed([0,0],[.42,0],[.46,.08],[.46,.3],[.36,.36],[0,.36]),plate,s*-.4,-.1,-.2,0,0,s*PI/2],[lathed([.2,0],[.34,.04],[.34,.5],[.26,.56],[.25,1.5],[.31,1.56],[.31,1.75],[.24,1.8],[.24,2.2],[.38,2.36],[.38,2.62],[.26,2.62],[.16,2.3]),plate,0,0,.3,PI/2],...[.62,.86,1.1,1.34].map(z => [hoop(.28,.035,28),M.dark,0,0,.3+z]),...Array.from({length:4},(_,i) => { const a = i*TAU/4+PI/4; return [slab(.1,.12,1.1,.03),M.gun,sin(a)*.34,cos(a)*.34,1.55,0,0,-a]; }),[pipe(.05,1.1),M.bright,0,-.42,.35,PI/2],[pipe(.09,.6),M.gun,0,-.42,0,PI/2]],S)); const o = put(g,new T.Mesh(new T.CircleGeometry(.23,26),hot),0,0,2.75); return {g,o}; });
    // --- the legs ---
    const legs = HIPS.map(([s,f]) => {
        const hip = put(body,new T.Group(),s*2,-.25,f*1.9),thigh = put(hip,forge([[limb([[0,0,0],[0,.18,THIGH*.45],[0,0,THIGH]],[.5,.62,.4],{sides:14,seg:18}),armour],[cutout([[-.42,0],[-.5,1.6],[0,2.5],[.5,1.6],[.42,0]],.2,.05),plate,0,.42,.35,PI/2+.05],[slab(.24,.2,2.4,.06),M.dark,0,-.42,1.6],...both(k => [[pipe(.11,1.9),M.gun,k*.36,-.38,1.3,PI/2],[pipe(.065,1.7),M.bright,k*.36,-.38,2.3,PI/2]]),[lathed([0,-.5],[.42,-.5],[.5,-.42],[.5,.42],[.42,.5],[0,.5]),plate,0,0,THIGH,0,0,PI/2],[lathed([0,0],[.24,0],[.24,.06],[0,.08]),hot,.5,0,THIGH,0,0,-PI/2],[lathed([0,0],[.24,0],[.24,.06],[0,.08]),hot,-.5,0,THIGH,0,0,PI/2]],S)),
            shin = put(hip,forge([[limb([[0,0,0],[0,.24,SHIN*.4],[0,.08,SHIN*.8],[0,0,SHIN]],[.4,.52,.34,.26],{sides:14,seg:20}),armour],[cutout([[-.36,0],[-.46,1.3],[0,3],[.46,1.3],[.36,0]],.18,.05),plate,0,.38,.3,PI/2-.03],[limb([[0,.35,.1],[0,.85,-.25],[0,1.25,-.95]],[.2,.14,.01],{sides:9}),armour],...both(k => [[pipe(.1,2),M.gun,k*.3,-.3,1.3,PI/2],[pipe(.06,1.8),M.bright,k*.3,-.26,2.6,PI/2-.03]]),[hoop(.36,.07,28),M.gun,0,.04,SHIN*.82]],S)),
            foot = put(root,forge([[lathed([0,.75],[.3,.72],[.42,.5],[.75,.3],[.95,.12],[.95,0],[0,0]).toNonIndexed(),plate],...[0,1,2,3].flatMap(i => { const a = i*PI/2+(i ? 0 : 0); return [[limb([[0,.42,.4],[0,.5,.95],[0,.26,1.4],[0,.02,1.75]],[.26,.24,.17,.015],{sides:10,seg:16}),armour,0,0,0,0,a],[limb([[0,.6,.3],[0,.72,.8]],[.07,.05],{sides:8,seg:5}),M.bright,0,0,0,0,a+.25]]; })],S));
        // A collar with four clamps around the ankle. It is what the cat tears off.
        const lock = put(foot,forge([[hoop(.52,.14,30),M.dark,0,.98,0,PI/2],[hoop(.52,.05,30),hot,0,1.1,0,PI/2],...[0,1,2,3].flatMap(i => { const a = i*PI/2+PI/4; return [[slab(.3,.42,.2,.05),plate,sin(a)*.56,.98,cos(a)*.56,0,a],[slab(.14,.2,.06,.02),hot,sin(a)*.68,.98,cos(a)*.68,0,a]]; })],S));
        return {s,f,hip,thigh,shin,foot,lock,home:new T.Vector3(s*4.1,0,f*4),at:new T.Vector3(s*4.1,0,f*4),down:true};
    });
    const from = new T.Vector3(),to = new T.Vector3(),knee = new T.Vector3(),pole = new T.Vector3(),line = new T.Vector3(),side = new T.Vector3(),look = new T.Object3D(); let hits = [],turned = 0,jawed = 0,dipped = 0;
    /** Two bones from the hip to the foot. The knee points up and out. */
    function reach(l) {
        l.hip.getWorldPosition(from); root.worldToLocal(from); to.copy(l.at).setY(l.at.y+.72); line.subVectors(to,from); const d = clamp(line.length(),1.2,THIGH+SHIN-.05),a = acos(clamp((THIGH*THIGH+d*d-SHIN*SHIN)/(2*THIGH*d),-1,1)); line.normalize(); pole.set(l.s*.75,1.5,l.f*.5).normalize(); side.crossVectors(line,pole).normalize(); knee.copy(line).applyAxisAngle(side,a).multiplyScalar(THIGH).add(from);
        // Everything is turned inside the body, which sways.
        const aimAt = (o,p,q) => { root.localToWorld(look.position.copy(p)); const w = root.localToWorld(q.clone()); o.position.copy(l.hip.worldToLocal(look.position.clone())); o.parent.updateWorldMatrix(true,false); look.up.set(0,1,0); o.up.copy(look.up); o.lookAt(w); }; aimAt(l.thigh,from,knee); aimAt(l.shin,knee,to); l.foot.position.copy(l.at); l.foot.rotation.set(l.at.y*.14,l.f > 0 ? 0 : PI,0);
    }
    return {
        root,eyes,head,legs,reactor,body,
        /** How it stands in the fight. `b` is the one from colossusRules.js, `floor` the lawn. */
        pose(b,floor,time,dt,{fall = 0} = {}) {
            root.position.set(b.x,floor(b.x,b.z),b.z); root.rotation.y = b.yaw; const low = max(b.low,fall),near = Math.atan2(sin(b.look-b.yaw),cos(b.look-b.yaw)),shake = b.state === 'reel' ? .05*sin(time*31) : b.state === 'heat' ? .02*sin(time*44) : 0;
            body.position.y = lerp(6.2,fall ? 1.75 : 3.25,low)+.05*sin(time*1.3); body.rotation.set(.1*low*(fall ? 1 : 0)+shake,0,.24*fall+shake+.012*sin(time*.9)); body.position.x = 0;
            const aim = clamp(near,-.95,.95),wide = b.state === 'reel' || b.state === 'fallen' ? 1 : b.beam ? 1 : 0; turned = damp(turned,b.sweep ?? aim,b.sweep === null ? 4 : 16,dt || .001); jawed = damp(jawed,wide,7,dt || .001); neck.rotation.set(-jawed*.2+.35*low+.05*sin(time*1.1),turned,0); dipped = damp(dipped,b.dip ?? .18+.12*sin(time*1.7)*(1-low),b.dip === undefined ? 5 : 12,dt || .001); head.rotation.x = dipped; jaws.forEach((j,i) => { j.rotation.y = (i ? 1 : -1)*(-.05+.75*jawed+.07*sin(time*3)); });
            guns.forEach(({g,o},i) => { const dead = b.guns[i] <= 0; g.rotation.set(dead ? .62 : .2+.05*sin(time*2+i),dead ? (i ? -.4 : .4) : clamp(near,-.8,.8),dead ? (i ? .3 : -.3) : 0); o.visible = !dead; o.scale.setScalar(b.state === 'volley' ? 1.15+.2*sin(time*18+i*2) : 1); });
            hot.color.setHex(b.low > .5 ? 0xffc65a : 0xff7a3a).multiplyScalar(.8+.3*sin(time*(b.low > .5 ? 14 : 4))+b.low*.7); eyes.color.setHex(0xff3a22).multiplyScalar(b.state === 'fallen' || fall ? .12+.3*(sin(time*23) > .7) : b.beam ? 1.8 : 1); reactor.scale.setScalar(1+(.03+.07*b.low)*sin(time*(7+8*b.low))); beam.material.opacity = 0;
            root.updateMatrixWorld(true); legs.forEach((l,i) => { const f = b.feet[i]; root.worldToLocal(l.at.set(f.x,floor(f.x,f.z)+f.y,f.z)); l.lock.visible = !b.broken[i]; reach(l); });
        },
        /** `walk` is how fast it goes, from 0 to 1, and `roar` how wide the jaws are. Answers the feet that have just come down, in its own space. */
        draw(time,walk,{roar = 0,stride = 1.7,lookAt = null,tempo = 1.5} = {}) {
            hits = []; const beat = time*tempo; let lean = 0; legs.forEach((l,i) => { const u = (((beat+[0,.5,.75,.25][i])%1)+1)%1,air = u < .3 && walk > .02,k = air ? u/.3 : (u-.3)/.7,z = air ? lerp(-stride/2,stride/2,k*k*(3-2*k)) : lerp(stride/2,-stride/2,k); l.at.set(l.home.x,air ? 1.5*sin(k*PI)*walk : 0,l.home.z+z*walk); if (air) lean += l.s*.02; if (!air && !l.down) hits.push(l.at.clone()); l.down = !air; });
            body.position.y = 6.2+(.14*sin(beat*TAU*2)-.05)*walk+.05*sin(time*1.3); body.rotation.set(.02*sin(beat*TAU*2+1)*walk-roar*.09,0,lean*walk+.012*sin(time*.9)); neck.rotation.set(-roar*.32+.05*sin(time*1.1),.26*sin(time*.6)*(1-roar),0); if (lookAt !== null) neck.rotation.y = lookAt; head.rotation.x = .12-roar*.1; jaws.forEach((j,i) => { const s = i ? 1 : -1; j.rotation.y = s*(-.05+.75*roar+.07*sin(time*3)); });
            guns.forEach(({g,o},i) => { o.visible = true; g.rotation.set(-.05+.1*sin(time*.8+i*2)-roar*.25,neck.rotation.y*.7,0); }); hot.color.setHex(0xff7a3a).multiplyScalar(.8+.3*sin(time*4)+roar*.7); reactor.scale.setScalar(1+.03*sin(time*7)); beam.material.opacity = .12*(eyes.color.r > .3 ? 1 : 0); root.updateMatrixWorld(true); for (const l of legs) reach(l); return hits;
        }
    };
}
