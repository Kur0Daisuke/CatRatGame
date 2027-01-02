import * as T from 'three';
import {surface} from '../systems/surfaces.js';
import {ball,cast,cutout,forge,hoop,lamp,limb,metals,nightSky,pipe,slab,turn} from './warMetal.js';

// A twin flak gun like those that stood on real roofs once: a cross of steel with four feet, a ring with teeth, a split shield,
// two barrels with springs and flash hiders, clips of brass, two wheels to aim with and a seat. The rats have painted it.

const {sin,cos,PI,max,min} = Math,TAU = PI*2,{damp} = T.MathUtils,both = f => [-1,1].flatMap(f);
let cloth = null;
const sacking = () => cloth ??= new T.MeshStandardMaterial({color:0xd9c79c,map:(() => { const m = new T.TextureLoader().load('/heist/sack.jpg'); m.wrapS = m.wrapT = T.RepeatWrapping; m.colorSpace = T.SRGBColorSpace; return m; })(),normalMap:(() => { const m = new T.TextureLoader().load('/heist/sack_n.jpg'); m.wrapS = m.wrapT = T.RepeatWrapping; return m; })(),roughness:1,vertexColors:true});
/** A filled sack: flat below, slumped, with corners that stick out. */
const sack = seed => { const g = new T.SphereGeometry(1,20,12),p = g.attributes.position; for (let i = 0;i < p.count;i++) { let x = p.getX(i),y = p.getY(i),z = p.getZ(i); const k = Math.pow(Math.max(Math.abs(x),Math.abs(z)*.9,.001),-.28); x *= min(1.25,k); z *= min(1.25,k); y = max(y,-.62)*(1-.16*Math.abs(x))+.07*sin(x*5+seed)*cos(z*4+seed*2); p.setXYZ(i,x*.34,y*.15,z*.21); } g.computeVertexNormals(); return g; };
const lathed = (...points) => turn(points,26);

/** Sandbags in a ring, with a gap to climb in. Laid like bricks. */
function nest() {
    const M = sacking(),list = []; for (let row = 0;row < 3;row++) for (let i = 0;i < 13-row;i++) { const a = .62+(i+row*.5)*.395,r = 1.72-row*.05; if (a > TAU-.55) continue; list.push([sack(i+row*5),M,sin(a)*r,.1+row*.2,cos(a)*r,0,a+.05*sin(i*7+row),.04*sin(i*5+row*3)]); } return forge(list,{scale:2.6,grime:.4});
}

/** `glow` is the lamp of the cell: it shows whether there is power. */
export function flakCannon() {
    const M = metals(),root = new T.Group(),glow = lamp(0xff5a3a),glass = new T.MeshPhysicalMaterial({color:0x9fdcff,roughness:.08,transparent:true,opacity:.35,envMap:nightSky(),envMapIntensity:1.6}); root.add(cast('nest',nest));
    root.add(cast('flak-foot',() => forge([
        // Four arms with a screw foot each.
        ...[0,1,2,3].flatMap(i => { const a = i*PI/2+PI/4,s = sin(a),c = cos(a); return [[slab(.17,.13,.95,.02),M.olive,s*.6,.17,c*.6,0,a],[slab(.21,.03,.75,.01),M.dark,s*.55,.245,c*.55,0,a],[pipe(.045,.26),M.gun,s*1.02,.15,c*1.02],[pipe(.15,.035,.13),M.dark,s*1.02,.02,c*1.02],[hoop(.06,.012,18),M.bright,s*1.02,.285,c*1.02,PI/2],...[.35,.6,.85].map(k => [ball(.018,8),M.bright,s*k,.262,c*k])]; }),
        [lathed([0,0],[.56,0],[.6,.03],[.6,.1],[.5,.14],[.46,.22],[.5,.25],[.5,.29],[0,.29]),M.olive,0,.08,0],...Array.from({length:44},(_,i) => { const a = i*TAU/44; return [slab(.035,.045,.05,.006),M.gun,sin(a)*.53,.335,cos(a)*.53,0,a]; }),[lathed([0,0],[.52,0],[.52,.03],[0,.03]),M.gun,0,.315,0],
        // Boxes with clips that nobody has opened yet.
        [slab(.5,.26,.3,.02),M.olive,-1.02,.13,-.62,0,.5],[slab(.52,.03,.32,.01),M.dark,-1.02,.27,-.62,0,.5],...both(s => [[slab(.05,.1,.03,.008),M.bright,-1.02+s*.12,.2,-.47,0,.5]]),[slab(.42,.24,.28,.02),M.rust,.98,.12,-.72,0,-.6],...Array.from({length:7},(_,i) => [lathed([0,0],[.026,0],[.028,.02],[.026,.15],[.02,.165],[.018,.2],[0,.24]),i%3 ? M.brass : M.copper,.62+.09*(i%4),.03,-1.05+.06*(i%3),PI/2-.05,i*1.9]),
        // The cell goes in here.
        [slab(.44,.34,.26,.03),M.dark,0,.22,.86],[slab(.5,.05,.3,.012),M.olive,0,.41,.86],[hoop(.115,.018,28),M.brass,0,.24,.995],...both(s => [[limb([[s*.18,.2,.8],[s*.34,.1,.7],[s*.3,.12,.45]],[.026,.028,.026],{sides:9}),M.rubber],[ball(.016,8),M.bright,s*.18,.34,.99],[ball(.016,8),M.bright,s*.18,.12,.99]])
    ],{scale:1.5})));
    const slot = new T.Mesh(new T.CircleGeometry(.1,28),glow); slot.position.set(0,.24,1); root.add(slot);
    const turret = new T.Group(); turret.position.y = .37; root.add(turret);
    turret.add(cast('flak-body',() => forge([
        [lathed([0,0],[.48,0],[.5,.02],[.5,.08],[.4,.12],[0,.12]),M.olive],[slab(.62,.07,1.5,.02),M.olive,0,.13,-.22],
        // Two cheeks carry the cradle between them.
        ...both(s => [[cutout([[-.42,0],[.36,0],[.3,.3],[.14,.62],[-.12,.62],[-.34,.24]],.055,.012),M.olive,s*.3-(s > 0 ? 0 : .055),.14,0,0,PI/2],[lathed([0,0],[.13,0],[.14,.02],[.12,.05],[.05,.06],[0,.06]),M.gun,s*.36,.62,0,0,0,s*-PI/2],...Array.from({length:6},(_,i) => { const a = i*TAU/6; return [ball(.014,8),M.bright,s*.405,.62+sin(a)*.09,cos(a)*.09]; }),[slab(.02,.05,.5,.008),M.dark,s*.37,.24,-.02]]),
        // The seat, the pedals, and a wheel for each hand.
        [cutout([[-.17,-.12],[0,-.17],[.17,-.12],[.19,.08],[.1,.17],[-.1,.17],[-.19,.08]],.03,.02,true),M.red,0,.42,-.86,-PI/2],[limb([[-.17,.42,-1],[-.13,.62,-1.08],[.13,.62,-1.08],[.17,.42,-1]],[.018,.018,.018],{sides:8}),M.gun],[pipe(.03,.32),M.gun,0,.28,-.86],[slab(.36,.03,.1,.01),M.dark,0,.2,-.4],
        ...both(s => [[hoop(.15,.014,30),M.gun,s*.5,.6,-.42,0,PI/2],...[0,1,2].map(i => [pipe(.008,.28),M.gun,s*.5,.6,-.42,i*PI/3]),[pipe(.016,.12),M.brass,s*.55,.72,-.42,0,0,PI/2],[pipe(.02,.3),M.gun,s*.4,.6,-.42,0,0,PI/2]])
    ],{scale:1.5})));
    const cradle = new T.Group(); cradle.position.y = .76; turret.add(cradle);
    cradle.add(cast('flak-cradle',() => forge([
        [slab(.5,.2,.62,.03),M.olive,0,0,-.12],[slab(.42,.06,.5,.015),M.dark,0,.12,-.1],[pipe(.05,.74),M.gun,0,0,0,0,0,PI/2],
        // A shield in two halves. It has already been hit.
        ...both(s => [[cutout([[.1,-.36],[.62,-.3],[.66,.12],[.46,.46],[.1,.5]].map(([x,y]) => [x*s,y]),.022,.012),M.olive,0,.02,.3,-.14,s*.16],...[[.2,-.28],[.5,-.24],[.58,.08],[.42,.38],[.18,.42]].map(([x,y]) => [ball(.015,8),M.bright,x*s,y,.35-x*.14*1]),[slab(.05,.6,.03,.01),M.gun,s*.13,.05,.33]]),
        // Clips of four stand in the hoppers.
        ...both(s => [[cutout([[-.07,0],[.07,0],[.1,.24],[-.1,.24]],.2,.01),M.gun,s*.19,.08,-.3],...[0,1,2,3].map(i => [lathed([0,0],[.024,0],[.026,.02],[.024,.15],[.018,.17],[.016,.2],[0,.235]),M.brass,s*.19,.2,-.25+i*.05])]),
        // A sight like a spider's web.
        [pipe(.012,.3),M.gun,-.36,.3,.1],[hoop(.1,.006,28),M.gun,-.36,.52,.1],[hoop(.05,.005,24),M.gun,-.36,.52,.1],...[0,1,2,3].map(i => [pipe(.004,.2),M.gun,-.36,.52,.1,0,0,i*PI/4]),
        // Teeth on the arc that lifts it all.
        ...Array.from({length:9},(_,i) => { const a = -1.2+i*.2; return [slab(.05,.03,.035,.005),M.gun,0,-.34*cos(a),-.34*sin(a)-.05,a]; }),[new T.TorusGeometry(.32,.028,8,24,1.9),M.gun,0,0,-.05,0,PI/2,-2.6]
    ],{scale:1.5})));
    // The barrels jump back on their own, one after the other.
    const barrels = [-1,1].map(s => { const g = cast('flak-barrel',() => forge([
        [lathed([.06,-.3],[.095,-.28],[.1,0],[.085,.02],[.085,.1],[.07,.12],[.06,.5],[.05,.52],[.046,1.2],[.052,1.22],[.052,1.26],[.045,1.28],[.075,1.44],[.078,1.5],[.062,1.5],[.04,1.42]),M.gun,0,0,.1,PI/2],...Array.from({length:15},(_,i) => [hoop(.078,.009,22),M.bright,0,0,.27+i*.026]),...[.62,.66,.7].map(z => [hoop(.053,.008,20),M.dark,0,0,z]),...Array.from({length:6},(_,i) => { const a = i*TAU/6; return [slab(.016,.02,.09,.004),M.dark,sin(a)*.068,cos(a)*.068,1.53]; }),[hoop(.054,.01,20),M.red,0,0,1.18],[slab(.13,.14,.26,.02),M.dark,0,0,-.1],[pipe(.014,.16),M.bright,.1,.04,-.08,0,0,PI/2]
    ],{scale:1.5,grime:.15})); g.position.set(s*.19,.02,.14); cradle.add(g); return g; });
    const heat = barrels.map(b => { const o = new T.Mesh(new T.CylinderGeometry(.05,.05,.24,16,1,true).rotateX(PI/2),new T.MeshBasicMaterial({color:0xff5a1e,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,fog:false})); o.position.z = 1.5; o.scale.set(1.25,1.25,1); b.add(o); return o; }),bulb = new T.Mesh(ball(.045,14),glow); bulb.position.set(.36,.42,-.02); cradle.add(bulb); const dome = new T.Mesh(ball(.07,18),glass); dome.position.copy(bulb.position); cradle.add(dome);
    const kick = [0,0],warm = [0,0]; let side = 0; const muzzle = new T.Vector3();
    return {
        root,turret,barrels,cradle,glow,muzzle,
        fire() { side = 1-side; kick[side] = 1; warm[side] = min(1,warm[side]+.45); this.tip(); },tip() { barrels[side].updateWorldMatrix(true,false); return muzzle.set(0,0,1.62).applyMatrix4(barrels[side].matrixWorld); },
        /** `at` is the target. Without power it hangs its head. */
        aim(dt,at,high,power) {
            const y = at ? Math.atan2(at.x-root.position.x,at.z-root.position.z)-root.rotation.y : sin(performance.now()*.0004)*.5; turret.rotation.y += Math.atan2(sin(y-turret.rotation.y),cos(y-turret.rotation.y))*min(1,dt*7); cradle.rotation.x = damp(cradle.rotation.x,power ? at && !high ? -.1 : -.82 : .2,5,dt);
            this.recoil(dt);
        },
        /** Somebody sits on it and aims for himself. */
        steer(dt,yaw,up) { turret.rotation.y = yaw-root.rotation.y; cradle.rotation.x = -up; this.recoil(dt); },
        recoil(dt) {
            barrels.forEach((b,i) => { kick[i] = max(0,kick[i]-dt*6); warm[i] = max(0,warm[i]-dt*.4); b.position.z = .14-.26*kick[i]; heat[i].material.opacity = warm[i]*.55; }); bulb.scale.setScalar(1+.15*sin(performance.now()*.006)); this.tip();
        }
    };
}
