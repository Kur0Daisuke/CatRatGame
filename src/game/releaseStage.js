import * as T from 'three';
import {gameSfx} from '../systems/gameSfx.js';
import {catStride} from './catStride.js';
import {HIGH,MIDDLE} from './hallStage.js';
import {CUT,EACH,LOCKS} from './releaseRules.js';
import {cast,cutout,forge,hoop,lamp,limb,metals,pipe,shellMaterial,slab,turn} from './warMetal.js';

// The cages of the hall, and the four desks that open them. The cat stands at a desk with three glass cages in
// front of it, and every arrow floats over the desk until a paw has hit it. The Archive hangs right behind the camera, out of sight.

const {sin,cos,PI,max,min} = Math,TAU = PI*2,{lerp,clamp,smoothstep} = T.MathUtils,TURNED = {up:0,right:-PI/2,down:PI,left:PI/2};
/** How far from the middle the desk and the cat stand, and in which direction the cages of a lock hang. */
const DESK = 7.1,STAND = 6.45,BESIDE = .15,facing = n => (n*EACH+1)*TAU/12;

export function createRelease({hall,player,pawl}) {
    const {scene,fx,archive} = hall,cat = player.container,M = metals(),shell = shellMaterial(0x39415a,0x3fc8ff,{glow:.9,metalness:.6,roughness:.6}),root = new T.Group(),eye = new T.Vector3(),aim = new T.Vector3(),p = new T.Vector3(); root.visible = false; scene.add(root);
    const desks = LOCKS.map((_,n) => {
        const g = new T.Group(),a = facing(n); g.position.set(sin(a)*DESK,0,cos(a)*DESK); g.rotation.y = a+PI;
        g.add(cast('hall-desk',() => forge([[turn([[0,0],[.5,0],[.56,.08],[.34,.2],[.2,.5],[.26,.62]],26),M.gun],[slab(1.15,.1,.5,.04),shell,0,.68,.02,.42],[slab(.98,.03,.36,.01),M.dark,0,.735,.04,.42],...[-1,1].map(s => [limb([[s*.36,0,-.1],[s*.5,.4,-.16],[s*.52,.72,-.1]],[.06,.05,.03],{sides:8}),M.copper]),[hoop(.3,.03,30),lamp(0x7fe9ff),0,.14,0,PI/2],[pipe(.05,.5),M.bright,0,.9,-.28],...[-1.5,-.5,.5,1.5].map(x => [slab(.16,.03,.16,.01),lamp(0x2f8fb8),x*.23,.76,.05,.42])],{scale:1,grime:.15,shadows:false})));
        const light = new T.Mesh(new T.SphereGeometry(.07,16,12),new T.MeshBasicMaterial({color:0xff5a3a,fog:false})); light.position.set(0,1.18,-.28); g.add(light); root.add(g); return {g,light};
    });
    const shape = cutout([[0,.5],[.46,0],[.2,0],[.2,-.5],[-.2,-.5],[-.2,0],[-.46,0]],.07,.015),glow = () => new T.MeshBasicMaterial({color:0x7fe9ff,transparent:true,opacity:.95,fog:false,depthWrite:false}),arrow = new T.Mesh(shape,glow()),spent = new T.Mesh(shape,glow()); arrow.renderOrder = spent.renderOrder = 8; root.add(arrow,spent);
    let stride = null,shake = 0,hit = null,times = [],side = 1;
    const put = (o,a,r,y,way) => { o.position.set(sin(a)*r,y,cos(a)*r); o.rotation.set(0,a+PI,0); o.rotateZ(TURNED[way]); };
    /** Where the cat is on its way: an angle, and whether it runs. */
    const spot = b => { if (b.state !== 'cut') return [facing(b.n),0]; const u = smoothstep(1-b.t/CUT,0,.8),from = b.n ? facing(b.n-1) : facing(0)-.9; return [lerp(from,facing(b.n),u),u > .01 && u < .99 ? 1 : 0]; };
    /** One frame. `b` are the rules. */
    function draw(b,time,dt,cam) {
        root.visible = true; const late = 1-b.clock/b.full,[a,run] = spot(b),won = b.state === 'won'; for (const i of b.opened) times[i] = (times[i] ?? -.22*(i%EACH))+dt;
        hall.hide(); hall.room(time,dt,{red:1,fury:1+2.2*late,loose:times});
        desks.forEach(({light},i) => light.material.color.set(i < b.n || i === b.n && (b.state === 'open' || won) ? 0x8dff7a : i === b.n ? sin(time*9) > 0 ? 0xffcf5a : 0x6a4a1a : 0xff5a3a));
        const c = a+BESIDE; archive.root.visible = false; cat.visible = true; cat.position.set(sin(c)*STAND,0,cos(c)*STAND); cat.rotation.set(0,run ? a+PI/2 : a-.5,0,'YXZ'); stride ??= catStride(player.catModel);
        if (run) { stride && (stride.phase = (stride.phase ?? 0)+dt*17); stride?.step(stride.phase,1); cat.position.y = .03*Math.abs(sin(time*17)); }
        else if (hit && (hit.t += dt) < .2) { const u = hit.t/.2,k = sin(PI*u); stride?.swipe(side,.75*k,.35*k); cat.rotateX(-.22*k); cat.rotateZ(-side*.07*k); } else { stride?.rest(); hit = null; if (b.hurt > 0) { cat.rotateY(.35*sin(time*40)*b.hurt); cat.position.y = .25*b.hurt; } else if (won) cat.position.y = .1*Math.abs(sin(time*8)); }
        const q = a-.2; hall.friend(time,dt,sin(q)*(DESK-.15),cos(q)*(DESK-.15),a+PI-.2+.9*(run ? 1 : 0),won || b.state === 'open' ? 'grin' : b.hurt > 0 ? 'alarm' : 'point',b.state === 'play' ? 1 : 0);
        const now = b.row[b.done],on = !!now && ['play','cut'].includes(b.state) && !run; arrow.visible = on; if (on) { put(arrow,a,DESK+.1,2.05+.05*sin(time*3),now.way); arrow.scale.setScalar((.66+.05*sin(time*8))*smoothstep(b.pressed,0,.12)); arrow.material.color.set(now.lie ? 0xff5236 : 0x8ff0ff); }
        spent.visible = !!hit?.way && hit.t < .22; if (spent.visible) { const u = hit.t/.22; put(spent,hit.a,DESK+.1-u*.5,2.05+u*.35,hit.way); spent.scale.setScalar(.66+u); spent.material.opacity = 1-u; spent.material.color.set(0xa8ffb0); }
        if (dt > 0 && Math.random() < .05+.22*late) { const r = 3+Math.random()*6,t = Math.random()*TAU,x = sin(t)*r,z = cos(t)*r; fx.chips(x,HIGH-.4,z,0x8a8f9c,4,2,{long:1,big:.08}); if (Math.random() < .3+.3*late) { fx.boom(x,1+Math.random()*5,z,1.1,0xffa24a); if (Math.random() < .35) gameSfx.harvesterCue('boom'); } }
        hall.near.position.set(sin(a)*(STAND-.7),2.3,cos(a)*(STAND-.7)); fx.update(dt,cam);
    }
    /** From behind the cat, with the cages over the desk. When they open, it looks up after everybody. */
    function camera(cam,b,time,dt,still,at = eye,to = aim) {
        const [a] = spot(b),out = b.state === 'open' ? smoothstep(1-b.t/1.7,0,.6) : b.state === 'won' ? 1 : 0,tall = cam.aspect < 1,back = tall ? -1.6 : .2; shake = max(0,shake-dt*.9); const s = still ? 0 : shake*.4+.012*(1-b.share); up = lerp(up,out,1-Math.exp(-5*(dt || 1)));
        p.set(sin(a+PI/2),0,cos(a+PI/2)); at.set(sin(a)*back,2.15-.5*up,cos(a)*back).addScaledVector(p,tall ? .2 : .9); to.set(sin(a)*8.6,(tall ? .6 : 1)+(tall ? 3 : 2.7)*up,cos(a)*8.6).addScaledVector(p,tall ? 0 : -.1); cam.position.set(at.x+s*sin(time*71),at.y+s*sin(time*63+1),at.z+s*sin(time*57+2)); cam.lookAt(to);
    }
    let up = 0;
    return {draw,camera,jolt(v) { shake = max(shake,v); },
        tap(way,b) { side = -side; hit = {t:0,way,a:facing(b.n)}; const a = facing(b.n); fx.flare(sin(a)*DESK,1.7,cos(a)*DESK,0x9ff6ff,1.1,.12); },
        slip(b) { hit = null; const a = facing(b.n); fx.chips(sin(a)*DESK,1,cos(a)*DESK,0xff6a4a,24,5); fx.flare(sin(a)*DESK,1.2,cos(a)*DESK,0xff4a2a,2.6,.25); shake = max(shake,.4); },
        /** The glass of one lock bursts. */
        burst(n) { for (let i = 0;i < EACH;i++) { const a = (n*EACH+i)*TAU/12; fx.chips(sin(a)*10.3,HIGH/2,cos(a)*10.3,0xbff2ff,26,5,{long:1,big:.07}); fx.flare(sin(a)*10.3,HIGH/2,cos(a)*10.3,0x8be9ff,4,.35); } shake = max(shake,.45); },
        reset() { root.visible = false; times = []; hit = null; shake = up = 0; side = 1; stride?.rest(); stride = null; archive.root.position.y = MIDDLE; archive.root.visible = true; },
        hide() { root.visible = false; }};
}
