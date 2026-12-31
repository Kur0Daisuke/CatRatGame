import * as T from 'three';
import {FOES} from './defenseRules.js';
import {ball,carapace,cast,cutout,forge,hoop,lamp,limb,metals,nightSky,pipe,shellMaterial,slab,turn} from './warMetal.js';

// The creatures of the Collector: half grown and half built. Dark shell with something glowing in its cracks, bright metal
// where it is worn, and one light that tells their mood. Each of them faces +z. `draw` moves one of them by its state.

const {sin,cos,PI,max,min,abs} = Math,TAU = PI*2,{lerp,damp,smoothstep} = T.MathUtils;
let kit = null;
export function skins() {
    if (kit) return kit; const M = metals();
    return kit = {...M,shell:shellMaterial(0x4a4f6e,0xff4a26),wasp:shellMaterial(0x3f5a72,0x4fd8ff,{glow:1.4}),bell:shellMaterial(0x59506e,0xff5a30,{glow:1.2}),tick:shellMaterial(0x8a5a34,0xffa040,{glow:1.3,metalness:.6}),armour:shellMaterial(0x3c4560,0x56c8ff,{glow:1,metalness:.75,roughness:.55}),
        flesh:new T.MeshStandardMaterial({color:0x4a2f3a,roughness:.42,metalness:.1,envMap:nightSky(),envMapIntensity:.7,vertexColors:true}),bone:new T.MeshStandardMaterial({color:0xd9d2bf,roughness:.4,metalness:.15,envMap:nightSky(),envMapIntensity:.8,vertexColors:true}),
        ember:lamp(0xff5a30),ice:lamp(0x7fe9ff),film:new T.MeshPhysicalMaterial({color:0x7fd8ff,roughness:.12,metalness:.05,transparent:true,opacity:.3,emissive:0x1f7f9f,emissiveIntensity:.55,side:T.DoubleSide,depthWrite:false,envMap:nightSky(),envMapIntensity:1.6})};
}
const put = (g,o,x = 0,y = 0,z = 0) => { g.add(o); o.position.set(x,y,z); return o; };
/** An eye with a paint of its own, because every creature has its own mood. */
function eyes(g,list) { const m = lamp(0xff4a30); for (const [geo,x,y,z,rx = 0,ry = 0,rz = 0] of list) { const o = new T.Mesh(geo,m); o.position.set(x,y,z); o.rotation.set(rx,ry,rz); g.add(o); } return m; }
const both = f => [-1,1].flatMap(f),EYE = ball(1,14);

export const BUILD = {
    /** A hunter on six legs: three plates that slide over each other, jaws like shears, and five eyes. */
    crawler() {
        const S = skins(),g = new T.Group(),body = put(g,cast('crawler',() => forge([
            [carapace(.29,.25,.3,{keel:.2,ribs:5,taper:.55}),S.shell,0,.02,-.3,-.16],[carapace(.32,.27,.23,{keel:.16,ribs:4,taper:.12}),S.shell,0,.06,-.04],[carapace(.26,.21,.2,{keel:.12,ribs:3,taper:-.1}),S.shell,0,.05,.18,.16],
            [ball(1),S.flesh,0,-.01,-.06,0,0,0,[.22,.13,.44]],...[-.36,-.18,0,.16].map(z => [hoop(1,.09),S.gun,0,-.02,z,0,0,0,[.235-abs(z+.05)*.18,.14,.16]]),
            // A row of thorns, larger towards the shoulders.
            ...[[-.5,.1,.34],[-.38,.15,.3],[-.24,.19,.26],[-.1,.2,.2],[.05,.15,.14]].map(([z,l,b]) => [limb([[0,0,0],[0,l*.7,-l*.12],[0,l*1.15,-l*.7]],[.032,.018,.001],{sides:7,seg:8}),S.bone,0,.2+b*.24,z]),
            ...both(s => [[limb([[0,0,0],[s*.1,.05,-.04],[s*.16,.02,-.16]],[.03,.016,.001],{sides:7,seg:8}),S.bone,s*.2,.13,.02],[limb([[s*.12,.02,.24],[s*.2,.06,.08],[s*.21,.06,-.16],[s*.12,.02,-.42]],[.012,.014,.012,.004],{sides:6,seg:18}),S.ember]]),
            // The head is a wedge that hangs low between the shoulders.
            [carapace(.17,.13,.2,{keel:.24,ribs:2,taper:-.25,depth:.6}),S.shell,0,-.01,.4,.3],[ball(1),S.flesh,0,-.05,.4,0,0,0,[.13,.08,.16]],...both(s => [[limb([[0,0,0],[s*.05,.07,-.06],[s*.03,.13,-.2]],[.02,.013,.001],{sides:6,seg:8}),S.bone,s*.1,.08,.38]])
        ])),0,.33,0),jaws = [-1,1].map(s => put(body,cast('jaw'+s,() => forge([[limb([[0,0,0],[s*.09,-.01,.1],[s*.06,-.02,.21],[-s*.02,-.03,.28]],[.03,.034,.022,.002],{sides:8,seg:14,flat:.6}),S.bone],...[.08,.14,.2].map(z => [limb([[0,0,0],[-s*.03,0,.02]],[.012,.001],{sides:5,seg:3}),S.bone,s*(.09-abs(z-.12)*.4),-.015,z])],{grime:.15})),s*.07,-.06,.48));
        const eye = eyes(body,[[slab(.05,.018,.03,.008),-.06,.035,.535,-.2,-.35,.35],[slab(.05,.018,.03,.008),.06,.035,.535,-.2,.35,-.35],[EYE,-.1,.058,.475],[EYE,.1,.058,.475],[EYE,0,.075,.525]]); body.children.slice(-3).forEach(o => o.scale.setScalar(.014));
        const legs = both(s => [0,1,2].map(i => {
            const hip = put(body,new T.Group(),s*.17,-.02,-.24+i*.2); hip.add(cast('thigh'+s,() => forge([[limb([[0,0,0],[s*.13,.13,0],[s*.27,.17,0]],[.052,.05,.03],{seg:10}),S.shell],[ball(.045),S.gun,s*.27,.17,0],[limb([[0,-.02,0],[s*.13,.08,0],[s*.26,.14,0]],[.02,.026,.02],{sides:7,seg:8}),S.flesh]],{grime:.1})));
            const shin = put(hip,cast('shin'+s,() => forge([[limb([[0,0,0],[s*.08,-.08,0],[s*.13,-.26,0],[s*.1,-.47,0]],[.034,.045,.024,.003],{seg:14,flat:.7}),S.shell],[limb([[s*.03,.01,0],[s*.1,.05,0]],[.018,.001],{sides:5,seg:4}),S.bone],[limb([[s*.115,-.33,0],[s*.1,-.48,0]],[.02,.001],{sides:7,seg:6}),S.bone]],{grime:.35})),s*.27,.17,0); hip.userData = {turn:(i-1)*-.55*s,beat:(i%2 ? 0 : PI)+(s > 0 ? PI : 0),s,shin}; return hip; }));
        return {g,body,eyes:[eye],draw(e,time,dt,o) {
            const run = o.pace*time*15,low = e.state === 'tell' ? smoothstep(1-e.t/FOES.crawler.tell,0,.7) : 0,air = e.state === 'strike' ? sin(PI*min(1,e.done/.26)) : 0,held = o.held ?? 0,curl = e.cover > 0 ? 1 : 0;
            for (const l of legs) { const {turn:t,beat,s,shin} = l.userData,step = sin(run+beat)*o.pace,lift = max(0,cos(run+beat))*o.pace; l.rotation.set(0,t+step*.44+low*.3*s,s*(lift*.42+low*.26-air*.6-curl*.2+(o.flip || held ? sin(time*24+beat)*.42 : 0))); shin.rotation.z = s*(lift*-.35-low*.42+air*.7+curl*.35); }
            body.position.y = .33-low*.13+air*.46-curl*.1+.016*sin(run*2)*o.pace+.006*sin(time*3+e.id); body.rotation.set(low*-.24+(air ? .4-air*.55 : 0)+curl*.2,0,o.flip ? PI*.94 : low ? .035*sin(time*70) : .03*sin(run)*o.pace); if (o.flip) body.position.y = .24;
            const bite = low ? .62+.06*sin(time*50) : air ? -.28 : .1+.12*max(0,sin(time*5+e.id)); jaws[0].rotation.y = -bite; jaws[1].rotation.y = bite;
        }};
    },
    /** A wasp with the wings of a ray. The nose is a drill, and the tail is all bones. */
    drone() {
        const S = skins(),g = new T.Group(),body = put(g,new T.Group(),0,1.5,0);
        body.add(cast('drone',() => forge([
            [carapace(.2,.17,.34,{keel:.2,ribs:5,taper:.5,depth:.66}),S.wasp,0,.02,-.02],[ball(1),S.flesh,0,-.01,.02,0,0,0,[.15,.1,.26]],[carapace(.14,.11,.15,{keel:.1,ribs:2,taper:0}),S.wasp,0,.03,.2,.2],
            ...both(s => [[limb([[s*.1,.05,.08],[s*.34,.1,.12],[s*.62,.06,-.02],[s*.98,-.02,-.38]],[.05,.036,.024,.004],{seg:22}),S.wasp],[limb([[s*.12,.04,-.02],[s*.36,.06,-.08],[s*.62,.02,-.3]],[.02,.014,.003],{sides:7}),S.bone],[limb([[s*.12,.03,-.12],[s*.26,.03,-.24],[s*.36,0,-.42]],[.018,.012,.003],{sides:7}),S.bone],
                [turn([[.045,-.1],[.075,-.06],[.085,.05],[.06,.1],[.04,.08]],18),S.gun,s*.2,-.05,-.1,PI/2],[limb([[0,0,0],[s*.05,-.12,.03],[s*.02,-.2,.12],[0,-.21,.2]],[.026,.024,.016,.002],{sides:7}),S.bone,s*.11,-.05,.14],[limb([[s*.13,.1,.14],[s*.3,.135,.13],[s*.6,.09,0]],[.006,.008,.004],{sides:5}),S.ice]]),
            ...Array.from({length:6},(_,i) => [ball(1,12),i%2 ? S.wasp : S.bone,0,.02+.012*i*i*.3,-.34-i*.085,0,0,0,[.06-i*.007,.055-i*.006,.055]]),[limb([[0,.1,-.82],[0,.16,-.93],[0,.1,-1.08]],[.03,.022,.001],{sides:7}),S.bone]
        ],{grime:.2})));
        const sail = cast('sails',() => { const m = new T.Group(); for (const s of [-1,1]) { const o = new T.Mesh(cutout([[s*.12,.1],[s*.36,.13],[s*.62,0],[s*.96,-.36],[s*.66,-.3],[s*.5,-.42],[s*.36,-.44],[s*.24,-.34],[s*.1,-.3]],.004,.004,true).rotateX(PI/2),S.film); o.position.y = .06; m.add(o); } return m; }); body.add(sail);
        const eye = eyes(body,[[EYE,-.07,.05,.29],[EYE,.07,.05,.29],[EYE,0,.09,.28]]); body.children.slice(-3).forEach((o,i) => o.scale.set(i < 2 ? .035 : .018,i < 2 ? .028 : .018,.03));
        const drill = put(body,cast('drill',() => forge([[turn([[0,0],[.07,0],[.055,.06],[.03,.18],[.02,.3],[0,.36]],20),S.bright,0,0,0,PI/2],...Array.from({length:3},(_,i) => [limb(Array.from({length:9},(_,k) => { const a = k*.85+i*TAU/3,r = .068*(1-k/9)+.006; return [cos(a)*r,sin(a)*r,k*.036]; }),[.014,.012,.003],{sides:6,seg:30}),S.gun])],{grime:.1,scale:3})),0,-.02,.3),jet = [-1,1].map(s => put(body,new T.Mesh(new T.ConeGeometry(.055,.55,14,1,true).rotateX(-PI/2).translate(0,0,-.28),new T.MeshBasicMaterial({color:0x7fe9ff,transparent:true,opacity:.6,blending:T.AdditiveBlending,depthWrite:false,fog:false})),s*.2,-.05,-.18));
        let y = 1.5,bank = 0;
        return {g,body,eyes:[eye],draw(e,time,dt,o) {
            const tell = e.state === 'tell' ? 1-e.t/FOES.drone.tell : 0,u = e.state === 'strike' ? min(1,e.done/.52) : 0,down = e.state === 'open',to = down ? .24 : u ? lerp(1.55,.42,sin(min(1,u*1.5)*PI/2)) : 1.5+.12*sin(time*2.6+e.id*2)+tell*.25;
            y = dt ? damp(y,to,u || down ? 22 : 7,dt) : to; body.position.y = y; bank = damp(bank,e.state === 'walk' ? e.spin*.36 : 0,6,dt || .02); const flap = down ? .1*sin(time*40) : .05*sin(time*(tell ? 60 : 9)+e.id); sail.scale.y = 1; sail.rotation.x = flap*.5;
            body.rotation.set(down ? .95+.05*sin(time*30) : u ? .42 : -tell*.38,0,down ? .35 : bank+flap+(e.state === 'stun' ? sin(time*34)*.4 : 0)); drill.rotation.z += (dt || 0)*(u ? 44 : 4+tell*34); drill.scale.setScalar(1+.5*max(tell,u)); for (const j of jet) j.scale.set(1,1,u ? 2.6 : down ? .01 : .8+.25*sin(time*40));
        }};
    },
    /** A bell of glass and bone, with a brain that has never let anything go. */
    collector() {
        const S = skins(),g = new T.Group(),body = put(g,new T.Group(),0,2.55,0);
        body.add(cast('collector',() => forge([
            // Six plates like the leaves of a bud. Between them you can look inside.
            ...Array.from({length:6},(_,i) => { const a = i*TAU/6,shape = new T.SphereGeometry(1,14,18,PI/2-.36,.72,.1,PI*.42); return [shape,S.bell,0,.02,0,0,a,0,[.86,.62,.86]]; }),...Array.from({length:6},(_,i) => { const a = i*TAU/6; return [limb([[0,.64,.1],[0,.6,.42],[0,.36,.74],[0,.02,.88],[0,-.16,.8]],[.02,.045,.05,.055,.01],{seg:22}),S.bone,0,0,0,0,a]; }),
            [turn([[.62,-.08],[.8,-.1],[.9,-.02],[.92,.06],[.84,.1],[.74,.06],[.62,.02]],56),S.gun],[turn([[.34,-.2],[.5,-.18],[.6,-.08],[.6,.02],[.5,0],[.36,-.1]],44),S.flesh],[hoop(.74,.022,56),S.ember,0,-.09,0,PI/2],
            ...Array.from({length:12},(_,i) => { const a = i*TAU/12+.26; return [limb([[0,0,0],[0,.05,.08],[0,-.02,.17]],[.03,.02,.001],{sides:7,seg:8}),S.bone,sin(a)*.86,.03,cos(a)*.86,0,a]; }),[limb([[0,.6,0],[.03,.86,0],[-.03,1.12,.02]],[.1,.05,.002],{seg:12}),S.bone],...[0,1,2].map(i => [limb([[0,0,0],[0,.16,.1],[0,.36,.09]],[.035,.02,.001],{sides:7}),S.bone,sin(i*2.1)*.16,.58,cos(i*2.1)*.16,0,i*2.1])
        ],{grime:.25})));
        const glass = put(body,new T.Mesh(new T.SphereGeometry(.78,36,20,0,TAU,0,PI*.52),S.film),0,.0,0); glass.scale.y = .72;
        const mind = put(body,cast('mind',() => { const p = ball(.3,36),a = p.attributes.position; for (let i = 0;i < a.count;i++) { const x = a.getX(i),y = a.getY(i),z = a.getZ(i),k = 1+.09*sin(x*26+sin(y*21)*2)*cos(z*24+y*9)-.16*Math.exp(-((x/.03)**2)); a.setXYZ(i,x*k*1.05,y*k*.8,z*k*1.2); } p.computeVertexNormals(); return forge([[p,new T.MeshStandardMaterial({color:0xff8a6a,emissive:0xff4a26,emissiveIntensity:.8,roughness:.35,vertexColors:true})]],{grime:.5}); }),0,.24,0);
        const eye = eyes(body,[[EYE,0,-.17,0]]); body.children.at(-1).scale.set(.3,.1,.3); const arms = [];
        for (let i = 0;i < 7;i++) { const a = i*TAU/7,root = put(body,new T.Group(),sin(a)*.62,-.06,cos(a)*.62); root.rotation.y = a; let from = root; const links = []; for (let k = 0;k < 4;k++) { const r = .042-k*.008,last = k === 3; const link = put(from,new T.Group(),0,k ? -.24 : 0,0); link.add(cast('tentacle'+k,() => forge([[limb([[0,.02,0],[0,-.12,.012],[0,-.25,0]],[r*1.25,r,r*.95],{seg:8}),k%2 ? S.flesh : S.bell],[ball(r*1.25,12),S.gun,0,-.24,0],...(last ? [-1,0,1].map(s => [limb([[0,-.24,0],[s*.05,-.32,.03],[s*.02,-.42,.05]],[.018,.014,.001],{sides:6}),S.bone]) : [])],{grime:.1}))); links.push(link); from = link; } arms.push(links); }
        return {g,body,eyes:[eye],mind,draw(e,time) {
            const hurt = e.hurt/.22,open = e.state === 'open' ? 1 : 0; body.position.y = 2.55-open*.75+.07*sin(time*1.7+e.id)+hurt*.15; body.rotation.set(.12*sin(time*30)*hurt+open*.16*sin(time*6),time*.35,.18*sin(time*34)*hurt+open*.24); mind.scale.setScalar(1+.05*sin(time*5)+hurt*.2); mind.rotation.y = -time*.6;
            arms.forEach((links,i) => links.forEach((l,k) => { l.rotation.x = -.42+k*.3+.17*sin(time*2.4+i*1.7-k*.8)*(k+1)*.6-hurt*.5+open*.35; l.rotation.z = .1*sin(time*1.6+i*2.3-k*.7); }));
        }};
    },
    /** A tick with a glass belly. You can see what it has stolen. */
    leech() {
        const S = skins(),g = new T.Group(),body = put(g,cast('leech',() => forge([
            [carapace(.17,.14,.2,{keel:.1,ribs:4,taper:-.2,depth:.7}),S.tick,0,0,.12],[turn([[.05,-.02],[.1,.02],[.115,.08],[.085,.13],[.06,.12],[.045,.06]],24),S.flesh,0,0,.29,PI/2],...Array.from({length:9},(_,i) => { const a = i*TAU/9; return [limb([[0,0,0],[0,-.02,.05],[0,-.05,.08]],[.013,.009,.001],{sides:5,seg:5}),S.bone,sin(a)*.078,cos(a)*.078,.4,0,0,-a]; }),
            ...both(s => [[limb([[0,0,0],[s*.05,.06,.03],[s*.1,.05,.12]],[.018,.01,.001],{sides:6}),S.bone,s*.08,.1,.2]])
        ],{grime:.25})),0,.24,0),sack = put(body,new T.Group(),0,.05,-.2);
        const belly = put(sack,new T.Mesh(ball(1,28),new T.MeshPhysicalMaterial({color:0xffb45a,roughness:.1,transparent:true,opacity:.42,emissive:0x8a3a08,emissiveIntensity:.5,envMap:nightSky(),envMapIntensity:1.7,depthWrite:false})),0,0,0); belly.scale.set(.23,.2,.29); sack.add(cast('ribs',() => forge([-.2,-.07,.07,.2].map(z => [hoop(1,.07,30),S.tick,0,0,z,0,0,0,[.235*sqrtish(z),.205*sqrtish(z),.13]]),{grime:.2})));
        const glow = eyes(sack,[[ball(1,18),0,-.01,0]]); sack.children.at(-1).scale.set(.13,.11,.17); const juice = sack.children.at(-1);
        const legs = both(s => [0,1,2].map(i => { const l = put(body,cast('stump'+s,() => forge([[limb([[0,0,0],[s*.1,.05,0],[s*.17,-.06,0],[s*.16,-.2,0]],[.03,.026,.018,.002],{sides:8}),S.tick]],{grime:.3})),s*.1,-.02,-.04+i*.11); l.userData.beat = i*2.1+(s > 0 ? PI/2 : 0); return l; }));
        return {g,body,eyes:[glow],draw(e,time,dt,o) {
            const drink = e.state === 'latch',beat = drink ? .5+.5*sin(time*9) : 0; sack.scale.setScalar(1+(drink ? .3+.14*beat : 0)); sack.scale.z += .1*sin(time*13)*o.pace; juice.scale.set(.13,.11,.17).multiplyScalar(drink ? 1.35+.15*beat : .8+.08*sin(time*4)); for (const l of legs) { l.rotation.y = .5*sin(time*13+l.userData.beat)*o.pace; l.rotation.z = .12*sin(time*13+l.userData.beat+1)*o.pace; }
            body.position.y = drink ? .52 : .24+.03*abs(sin(time*13))*o.pace; body.rotation.set(drink ? -.4+.05*beat : 0,0,o.flip ? 2.6 : 0);
        }};
    },
    /** A knight of the ship: bent legs, plates over plates, a shield like a door, and a reactor on its back. */
    sentinel() {
        const S = skins(),g = new T.Group(),body = put(g,new T.Group(),0,.84,0);
        const chest = put(body,cast('chest',() => forge([
            [carapace(.4,.36,.3,{keel:.1,ribs:3,taper:.1,depth:.75}),S.armour,0,.24,0],[ball(1),S.flesh,0,.08,.02,0,0,0,[.24,.26,.2]],[cutout([[-.3,.16],[0,.24],[.3,.16],[.24,-.14],[0,-.26],[-.24,-.14]],.05,.03),S.armour,0,.34,.2,-.22],[cutout([[-.2,.1],[0,.15],[.2,.1],[.14,-.12],[0,-.18],[-.14,-.12]],.03,.02),S.gun,0,.36,.27,-.22],
            ...[0,1,2].map(i => [carapace(.24-i*.025,.1,.17-i*.01,{keel:.04,ribs:1,taper:0,depth:.5}),S.armour,0,.03-i*.085,.035,.25]),
            // Shoulders in three layers, with horns.
            ...both(s => [...[0,1,2].map(i => [carapace(.22-i*.02,.16,.24-i*.02,{keel:.14,ribs:2,taper:0,depth:.55}),i === 1 ? S.gun : S.armour,s*(.42+i*.045),.5-i*.075,0,0,0,s*(-.42-i*.22)]),[limb([[0,0,0],[s*.1,.16,-.03],[s*.06,.34,-.12]],[.05,.03,.001],{sides:8}),S.bone,s*.46,.6,-.03],[limb([[0,0,0],[s*.09,.08,.02],[s*.12,.18,0]],[.03,.02,.001],{sides:7}),S.bone,s*.54,.54,.08],[limb([[s*.12,.42,.3],[s*.24,.3,.27],[s*.18,.1,.22]],[.009,.011,.005],{sides:6}),S.ice]]),
            // Nobody covers the reactor.
            [turn([[.12,-.05],[.21,-.03],[.23,.05],[.2,.12],[.15,.1],[.14,.02]],30),S.gun,0,.28,-.27,-PI/2],...Array.from({length:6},(_,i) => { const a = i*TAU/6; return [slab(.05,.13,.06,.015),S.dark,sin(a)*.21,.28+cos(a)*.21,-.34,0,0,-a]; }),...both(s => [[limb([[s*.16,.2,-.34],[s*.28,.05,-.36],[s*.2,-.14,-.16]],[.025,.028,.022],{sides:9}),S.rubber],[limb([[s*.1,.44,-.32],[s*.2,.6,-.26],[s*.3,.52,-.08]],[.022,.024,.02],{sides:9}),S.rubber]])
        ],{grime:.3})));
        const core = eyes(chest,[[EYE,0,.28,-.36]]); chest.children.at(-1).scale.set(.13,.13,.06);
        const head = put(chest,cast('helm',() => forge([[carapace(.15,.19,.2,{keel:.3,ribs:2,taper:.2,depth:.62}),S.armour,0,.02,0],[ball(1),S.flesh,0,-.05,.05,0,0,0,[.1,.09,.12]],[cutout([[-.11,.05],[0,.08],[.11,.05],[.08,-.08],[0,-.15],[-.08,-.08]],.03,.02),S.gun,0,-.03,.15,.15],...both(s => [[limb([[0,0,0],[s*.08,.07,-.06],[s*.1,.2,-.18]],[.03,.02,.001],{sides:7}),S.bone,s*.1,.08,.0],[limb([[0,0,0],[s*.02,-.08,.05],[0,-.13,.1]],[.016,.011,.001],{sides:6}),S.bone,s*.05,-.1,.15]])],{grime:.2})),0,.66,.14),eye = eyes(head,[[slab(.085,.022,.03,.01),-.055,.035,.185,-.1,-.25,.22],[slab(.085,.022,.03,.01),.055,.035,.185,-.1,.25,-.22]]);
        const legs = [-1,1].map(s => {
            const hip = put(body,cast('hip'+s,() => forge([[limb([[0,.02,0],[s*.05,-.14,.09],[s*.03,-.34,.13]],[.11,.125,.07],{sides:12}),S.armour],[carapace(.12,.09,.19,{keel:.1,ribs:2,taper:.1,depth:.5}),S.gun,s*.04,-.14,.14,1.15],[ball(.085),S.gun,s*.03,-.36,.13]],{grime:.2})),s*.18,-.04,0);
            const knee = put(hip,cast('knee',() => forge([[limb([[0,0,0],[0,-.13,-.12],[0,-.26,-.19]],[.075,.085,.05],{sides:12}),S.armour],[limb([[0,.05,.05],[0,-.02,.12],[0,.09,.16]],[.05,.035,.001],{sides:8}),S.bone],[pipe(.018,.26),S.bright,.055,-.13,-.14,.6],[pipe(.028,.14),S.gun,.055,-.08,-.1,.6]],{grime:.25})),s*.03,-.36,.13),foot = put(knee,cast('foot',() => forge([[limb([[0,0,0],[0,-.08,.04],[0,-.13,.1]],[.055,.06,.05],{sides:12}),S.gun],[carapace(.1,.075,.16,{keel:.08,ribs:2,taper:0,depth:.55}),S.armour,0,-.13,.14],...[-1,0,1].map(k => [limb([[k*.05,-.1,.2],[k*.085,-.1,.3],[k*.09,-.17,.37]],[.035,.03,.003],{sides:8}),S.bone]),[limb([[0,-.1,.04],[0,-.12,-.08],[0,-.17,-.13]],[.03,.024,.002],{sides:7}),S.bone]],{grime:.4})),0,-.26,-.19); return {hip,knee,foot};
        });
        const left = put(chest,new T.Group(),-.46,.38,.04),shield = put(left,cast('shield',() => { const rim = [[-.38,.5],[-.2,.66],[0,.72],[.2,.66],[.38,.5],[.4,-.2],[.26,-.56],[0,-.78],[-.26,-.56],[-.4,-.2]],inner = rim.map(([x,y]) => [x*.8,y*.82]); return forge([[cutout(rim,.05,.035),S.gun],[cutout(inner,.05,.03),S.armour,0,0,.045],[limb([[0,.62,.12],[0,.2,.17],[0,-.3,.16],[0,-.72,.08]],[.02,.05,.045,.01],{sides:9}),S.bone],...both(s => [[limb([[s*.05,.42,.13],[s*.24,.34,.12],[s*.3,.05,.11],[s*.2,-.3,.11]],[.02,.026,.024,.006],{sides:8}),S.bone],[limb([[s*.11,.24,.12],[s*.17,0,.125],[s*.1,-.32,.12]],[.01,.013,.006],{sides:6}),S.ice],[ball(.035,12),S.bright,s*.34,.42,.07],[ball(.035,12),S.bright,s*.33,-.22,.07]]),[turn([[0,.04],[.08,.03],[.12,0],[.12,-.02]],26),S.bright,0,.08,.16,PI/2],[pipe(.05,.26),S.dark,0,.1,-.13,PI/2],[limb([[.02,.1,-.24],[-.02,.12,-.38],[0,.14,-.5]],[.07,.09,.07],{sides:12}),S.armour]],{grime:.3}); }),.24,-.22,.5);
        const right = put(chest,cast('hammer',() => forge([[limb([[0,.02,0],[.04,-.16,.02],[0,-.34,0]],[.09,.1,.07],{sides:12}),S.armour],[ball(.085),S.gun,0,-.35,0],[limb([[0,-.35,0],[-.02,-.5,.03],[0,-.66,0]],[.075,.12,.1],{sides:12}),S.armour],[pipe(.02,.34),S.bright,.11,-.42,.02,0,0,.06],
            // Not a hand. A piston with a fist of stone at its end.
            [turn([[.1,0],[.16,.02],[.17,.1],[.13,.14],[.1,.13]],24),S.gun,0,-.78,0],[slab(.36,.28,.42,.07),S.armour,0,-.9,.02],[slab(.4,.08,.46,.03),S.gun,0,-1.03,.02],...both(s => [0,1].map(k => [limb([[0,0,0],[0,-.05,.05],[0,-.13,.06]],[.05,.04,.002],{sides:8}),S.bone,s*.1,-.98,.16-k*.26])),...both(s => [[slab(.02,.16,.2,.008),S.ember,s*.185,-.9,.02]])],{grime:.35})),.48,.4,0);
        let guard = 0,swing = -.3;
        return {g,body,eyes:[eye],core,draw(e,time,dt,o) {
            const run = time*5.4,open = e.state === 'open',tell = e.state === 'tell' ? smoothstep(1-e.t/FOES.sentinel.tell,0,.75) : 0,hit = e.state === 'strike',k = dt || .02,held = o.held ?? 0;
            legs.forEach(({hip,knee,foot},i) => { const a = sin(run+i*PI)*o.pace,up = max(0,-cos(run+i*PI))*o.pace,bend = open ? .75 : tell*.35; hip.rotation.x = a*-.55-bend*.7-up*.3; knee.rotation.x = up*.7+bend*1.15; foot.rotation.x = -(hip.rotation.x+knee.rotation.x)*.85; });
            body.position.y = .84+.035*abs(sin(run))*o.pace-(open ? .2 : tell*.08); body.rotation.set(open ? .46+.03*sin(time*5) : tell*-.24+(hit ? .42 : .06)-held*.2,(tell-.5*(hit ? 1 : 0))*.35,held*.05*sin(time*40));
            guard = damp(guard,open ? 1 : tell || hit ? .35 : 0,10,k); left.rotation.set(guard*.9,guard*-.9,guard*-.35); shield.position.y = -.22-guard*.18+.02*sin(time*2.3);
            swing = damp(swing,held ? -2.4 : hit ? -1.35 : open ? -.5 : tell ? -3.05*tell-.15 : -.3+.12*sin(run)*o.pace,hit ? 34 : 14,k); right.rotation.set(swing,0,-.12); if (tell > .8 || held) right.rotation.z += .05*sin(time*60); head.rotation.set(open ? .45 : -.05,.2*sin(time*.9+e.id)*(tell ? 0 : 1),0);
        }};
    }
};
/** How round a barrel is at `z`, for the rings around a belly. */
function sqrtish(z) { return Math.sqrt(max(.1,1-(z/.29)**2)); }
