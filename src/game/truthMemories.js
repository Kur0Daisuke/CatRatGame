import * as T from 'three';
import {createActor} from './kingdomActors.js';
import {loadArenaRats} from './arenaRats.js';
import {buildKart} from './racingKart.js';
import {saucer} from './racingWorld.js';
import {sardineTank} from './ratshotProps.js';
import {pawl} from './xenoCast.js';
import {yardCheese} from './traderStall.js';
import {barrel,crate,dice,sacks} from './heistProps.js';
import {arch,cone,cube,drum,masonry,materials,orb,rubble} from './kingdomKit.js';
import {createShip} from './collectorShip.js';
import {catStride} from './catStride.js';

// What the King remembers. The cat knows all of these places, but it has never seen them from this side. Every memory is a
// small stage of its own, with its own light, its own camera and one thing that happens.

const {lerp} = T.MathUtils,ease = (v,a = 0,b = 1) => T.MathUtils.smoothstep(v,a,b),mix = (a,b,u) => a.map((v,i) => lerp(v,b[i],u)),{sin,cos,PI,max,abs} = Math,TAU = PI*2;
/** Light of every stage: sky, ground, key colour, key place, rim colour, rim place, fog and its depth. */
const MOODS = {
    heist:[0xffdcb0,0x4a3020,.75,0xffb066,[-1.2,1.9,.9],26,0x6f8cff,[2.4,1.6,-1.6],9,0x1a100c,.13],
    casino:[0xcfa983,0x2a1c14,1,0xffa648,[.9,1.1,-1.7],24,0xffd58a,[-1,1.3,1.6],13,0x120b08,.2],
    fight:[0xd8c8ff,0x3a2a30,.7,0xffc27a,[-2,2.4,1.2],30,0xff7a4a,[2.2,1.2,-2],16,0x160e12,.12],
    tank:[0x9fb4d8,0x2a2c28,.8,0xff9a52,[-1.5,1.2,.4],24,0x86b4ff,[2,2.6,-1.4],22,0x141a26,.09],
    race:[0xffd9a8,0x4a3628,.8,0xffb45e,[-2,2.2,1.6],30,0x7fb0ff,[3,1.6,-2],18,0x1b120e,.1],
    lab:[0x86c8b8,0x10241f,.5,0x7ff5c8,[0,2.1,.2],20,0x4a7aff,[-2,1.2,1.6],7,0x061310,.16],
    signal:[0x9fb8f0,0x3a5040,1.5,0x7fe9ff,[0,1.6,.6],34,0xffb070,[-2.6,1.4,2.2],16,0x070c1a,.07],
    nana:[0x8fb0ff,0x1a2040,1,0xffe0b0,[-1.6,2,2.4],24,0x7fe9ff,[1.6,-.6,-1],16,0x040816,.0],
    fleet:[0x7f9fe0,0x0a1024,1,0x9fd8ff,[0,2,3],8,0x7fe9ff,[0,0,-2],4,0x040816,.0]
};
/** Eye from and to, aim from and to. */
const VIEWS = {
    heist:[[-1.35,.78,1.7],[-.5,.66,1.45],[-.3,.28,-.6],[.4,.28,-.7]],
    casino:[[.75,.42,1.45],[.5,.86,1.2],[.1,.24,.2],[-.1,.3,-1.7]],
    fight:[[-2.1,.32,1.3],[-1.1,.5,1.9],[.3,.42,-.2],[.3,.6,-.9]],
    tank:[[1.7,.36,2.1],[1.15,.5,1.75],[-.2,.45,0],[-.15,.62,-.1]],
    race:[[-1.5,.32,2.3],[-1.1,.36,2.1],[.6,.35,-.4],[-.1,.35,-.2]],
    lab:[[.95,.75,1.95],[.35,.62,1.2],[0,.45,0],[0,.5,0]],
    signal:[[-1.9,.35,2.7],[-1.1,.5,3.1],[0,.6,-.2],[0,1.9,-.6]],
    nana:[[-1.3,.05,2.5],[-.7,.3,1.9],[.2,.1,0],[0,.15,0]],
    fleet:[[-.6,-.9,4.2],[0,-1.3,4.8],[0,.5,-8],[0,2.2,-12]]
};

export function createMemories(player) {
    const scene = new T.Scene(),M = materials(),sets = {},hemi = new T.HemisphereLight(0xffffff,0x444444,1),key = new T.PointLight(0xffffff,20,9,1.7),rim = new T.PointLight(0xffffff,10,8,1.7);
    scene.background = new T.Color(); scene.fog = new T.FogExp2(0,.1); scene.add(hemi,key,rim); const glow = color => new T.MeshBasicMaterial({color,fog:false}),cyan = glow(0x8befff),ring = new T.TorusGeometry(1,.03,8,60);
    // There is only one of him, so he moves from the cage to the ship.
    const alien = pawl(),cast = {},set = id => { const g = sets[id] = new T.Group(); g.visible = false; scene.add(g); cast[id] = []; return g; };
    const put = (g,o,x,y,z,turn = 0,s = 1) => { g.add(o); o.position.set(x,y,z); o.rotation.y = turn; o.scale.setScalar(s); return o; };
    let rats = null; const wanted = [];
    /** Somebody in a memory. The rats arrive later than the stages, so they are booked first. */
    const hire = (id,role,x,z,turn,move,{size = 1,n = 0,y = 0} = {}) => { const a = {root:new T.Group(),move,x,z,y,turn,actor:null,size,play(m) { this.move = m; }}; put(sets[id],a.root,x,y,z,turn); cast[id].push(a); wanted.push([a,role,n]); return a; };
    /** Somebody who looks exactly like you. */
    let twin = null,stride = null; const guilty = new T.Group();
    function vault(g,{wall = M.brick,floor = M.cobble,back = -2.6,wide = 4.2,high = 2.6} = {}) { const m = masonry(g); m.add(cube,floor,0,-.1,0,wide*2,.2,9); m.add(cube,wall,0,high/2,back,wide*2,high,.3); for (const s of [-1,1]) m.add(cube,wall,s*wide,high/2,0,.3,high,9); m.add(cube,M.beam,0,high,0,wide*2,.2,9); return m; }

    const turf = new T.TextureLoader().load('/grass.jpg'); turf.wrapS = turf.wrapT = T.RepeatWrapping; turf.repeat.set(12,9); turf.colorSpace = T.SRGBColorSpace; const lawn = new T.MeshStandardMaterial({map:turf,color:0x9fb890,roughness:1});

    // The month after the heist: a long table, clean plates, and shelves with nothing on them.
    { const g = set('heist'),m = vault(g); for (const x of [-2.9,-1,.9,2.8]) { m.add(cube,M.beam,x,1.3,-2.35,.14,2.6,.2); } for (const y of [.55,1.05,1.55]) for (const x of [-1.95,1.85]) m.add(cube,M.wood,x,y,-2.2,1.75,.05,.42); m.add(cube,M.wood,.1,.3,-.35,2.9,.06,.72); for (const x of [-1.2,1.4]) m.add(cube,M.beam,x,.14,-.35,.1,.28,.6); for (let i = 0;i < 6;i++) { m.add(drum,M.cream,-1.1+i*.48,.342,-.28+i%2*.05,.26,.018,.26); m.add(drum,M.trim,-1.1+i*.48,.352,-.28+i%2*.05,.16,.014,.16); } m.add(drum,M.tin,.35,.42,-.5,.2,.18,.2); m.add(orb,M.lamp,-1.95,2,-2.2,.16,.22,.16); for (let i = 0;i < 5;i++) m.add(rubble,M.gold,1.5+i*.14,.03,.4+i*.12,.05); m.finish();
        put(g,crate(4,true),-3,0,-.8,.3,.8); put(g,barrel(3),3.1,0,-1,0,.8); for (const [r,x,z,t,mv,o] of [['child',-1,.35,PI,'listen',{n:0}],['child',-.35,.42,PI,'wish',{n:1}],['child',-.7,-1,0,'nervous',{n:1}],['child',.02,-1,.1,'wish',{n:0}],['parent',.75,-1.05,-.2,'listen',{}],['elder',1.45,-1,-.4,'wish',{}]]) hire('heist',r,x,z,t,mv,o); put(g,yardCheese(),0,0,0,0,.36).name = 'loot'; }
    // Every chip was a shovel: the counting table in front, and behind it the hole they were digging.
    { const g = set('casino'),m = masonry(g),r = dice(7); m.add(cube,M.rock,0,-.12,-1,7,.24,8); for (const s of [-1,1]) for (let i = 0;i < 9;i++) m.add(rubble,M.rock,s*(1.55+r(0,.35)),r(.1,1.3),1.2-i*.55,r(.7,1.2),r(.7,1.4),r(.7,1.1),r(0,6)); for (let i = 0;i < 12;i++) m.add(rubble,M.rock,r(-1.4,1.4),r(1.6,2.1),1.3-i*.4,r(.9,1.5),r(.5,.9),r(.8,1.2),r(0,6)); for (let i = 0;i < 14;i++) m.add(rubble,M.rock,r(-1.3,1.3),r(.1,1.5),-2.9+r(-.2,.2),r(.6,1.1),r(.6,1),r(.5,.9),r(0,6)); for (const z of [.6,-.7,-1.9]) { for (const s of [-1,1]) m.add(cube,M.beam,s*1.1,.75,z,.12,1.5,.14); m.add(cube,M.beam,0,1.5,z,2.5,.14,.16); m.add(orb,M.lamp,.8,1.28,z,.11,.16,.11); } m.add(cube,M.wood,.15,.2,.6,1,.05,.5); for (const x of [-.25,.55]) m.add(cube,M.beam,x,.09,.6,.07,.18,.4); for (let j = 0;j < 7;j++) for (let i = 0;i < 3+j*3%7;i++) m.add(drum,[M.gold,M.cream,M.paint][(i+j)%3],-.2+j*.115,.236+i*.021,.58+.1*sin(j*2.3),.1,.019,.1,0,0,(i+j)%3 === 2 ? 0xa5303a : null); for (let i = 0;i < 9;i++) m.add(cube,M.beam,0,.01,.1-i*.34,.7,.03,.07); for (const x of [-.24,.24]) m.add(cube,M.iron,x,.04,-1.3,.035,.04,3); m.finish();
        put(g,sacks(4),-.95,0,-.4,.4,.55); hire('casino','clerk',.55,.05,.2,'read',{size:.95}); hire('casino','miner',-.45,-2.15,PI*.9,'hammer',{n:0}); hire('casino','miner',.42,-2.3,PI*1.1,'hammer',{n:3}); hire('casino','porter',-.75,-1.1,.2,'trot',{size:.9}); }
    // The same punches, but in rows, and in front of a gate that has to hold.
    { const g = set('fight'),m = vault(g,{back:-2.9}); m.add(cube,M.beam,.3,1.15,-2.7,2.7,2.3,.14); for (const y of [.4,1.15,1.9]) m.add(cube,M.iron,.3,y,-2.6,2.7,.12,.06); m.add(cube,M.iron,.3,1.15,-2.58,.1,2.2,.07); m.add(arch,M.trim,.3,2.2,-2.65,2.9,1.2,1); m.add(orb,M.gold,.3,1.3,-2.55,.4,.4,.1); for (const s of [-1,1]) { m.add(cube,M.cloth,.3+s*1.9,1.5,-2.68,.6,1.5,.03,0,0,0x8c1f30); m.add(cube,M.gold,.3+s*1.9,.76,-2.66,.62,.05,.03); m.add(drum,M.iron,.3+s*2.7,.5,-2.2,.08,1,.08); m.add(cone,M.fire,.3+s*2.7,1.12,-2.2,.22,.4,.22); } m.finish(); for (let i = 0;i < 6;i++) hire('fight',i%3 === 1 ? 'mechanic' : 'guard',-.75+(i%3)*.85+(i > 2 ? .4 : 0),i > 2 ? -1.35 : -.35,-.35,'jab',{n:0,size:i > 2 ? .95 : 1}); hire('fight','king',-1.55,-1.6,.9,'king',{size:.85}); }
    // The last gun, after the finest shot of the evening.
    { const g = set('tank'),m = masonry(g),r = dice(23); m.add(cube,M.cobble,0,-.1,-1,14,.2,11); for (let i = 0;i < 22;i++) m.add(cube,M.wood,-4+i*.38,.5,-3+.1*sin(i*3),.3,r(.8,1.15),.05,0,r(-.05,.05)); for (let i = 0;i < 16;i++) { const a = r(0,TAU),d = r(1,1.9); m.add(i%2 ? rubble : cube,i%3 ? M.tin : M.dark,sin(a)*d,.04,cos(a)*d*.8,r(.06,.2),r(.03,.08),r(.06,.2),a,r(-.4,.4)); } for (let i = 0;i < 5;i++) m.add(orb,M.dark,r(-.5,.5),.01,r(-.3,.4),r(.8,1.4),.02,r(.7,1.1)); m.finish(); const tank = sardineTank(); put(g,tank.root,-.1,0,-.1,.5,.62); sets.tank.userData.tank = tank; hire('tank','mechanic',1.15,-.15,-1.9,'gasp'); hire('tank','child',.95,.62,-2.5,'nervous',{n:0}); hire('tank','porter',-1.25,.35,1.4,'scared',{size:.95}); const cork = new T.Mesh(new T.CylinderGeometry(.045,.055,.13,12),new T.MeshStandardMaterial({color:0xc99a63})); put(g,cork,.62,.05,.95); cork.rotation.z = 1.3;
        const puffs = Array.from({length:9},() => { const o = new T.Sprite(new T.SpriteMaterial({map:soft(),color:0x2c2a2e,transparent:true,opacity:.6,depthWrite:false})); g.add(o); return o; }); sets.tank.userData.puffs = puffs; }
    // The road out, full of families, and somebody who is only here to win.
    { const g = set('race'),m = vault(g,{back:-2.4,wide:6,high:2.4}); m.add(cube,M.dark,0,.006,.1,11,.012,1.5); for (let i = 0;i < 22;i++) for (const z of [-.72,.92]) m.add(cube,i%2 ? M.cream : M.paint,-5.3+i*.5,.03,z,.48,.06,.12,0,0,i%2 ? null : 0xa5303a); for (const x of [-3,-1,1,3]) { m.add(cube,M.beam,x,1.2,-2.2,.16,2.4,.2); m.add(orb,M.lamp,x,1.6,-2.02,.14,.2,.14); } m.add(cube,M.wood,1.9,1.35,-2.15,1.1,.42,.05); m.add(cone,M.gold,2.25,1.35,-2.1,.24,.3,.03,0,-PI/2); m.add(cube,M.gold,1.85,1.35,-2.1,.5,.08,.03); m.finish(); const kart = buildKart(); put(g,kart.root,0,0,.45,PI/2,.8); sets.race.userData.kart = kart; [['parent',-.9,0],['child',-.55,0],['porter',.1,0],['child',.6,1],['elder',1.15,0],['tourist',1.8,1]].forEach(([r,x,n]) => hire('race',r,x,-.28+.12*sin(x*5),PI/2,'trot',{n,size:.95})); }
    // A guest behind bars.
    { const g = set('lab'),m = vault(g,{wall:M.rock,back:-1.7,wide:2.6,high:2.3}); for (let i = 0;i < 9;i++) { const a = -PI*.5+i*PI/8; m.add(drum,M.iron,sin(a)*.62,.72,cos(a)*.62,.04,1.44,.04); } m.add(drum,M.iron,0,.02,0,1.4,.06,1.4); m.add(drum,M.iron,0,1.46,0,1.4,.08,1.4); m.add(cube,M.wood,-.05,.12,-.2,.5,.05,.3); m.add(cube,M.iron,-1.5,.4,-1,.7,.8,.5); for (let i = 0;i < 4;i++) m.add(orb,M.glass,-1.72+i*.15,.88,-.9,.08,.16,.08); m.finish();  hire('lab','sentinel',1.15,.1,-.9,'guard',{size:.9}); hire('lab','sentinel',-1.1,.3,.8,'guard',{size:.9,n:1}); }
    // Three boxes at once, and a dance around each of them.
    { const g = set('signal'),m = masonry(g),r = dice(3); m.add(cube,lawn,0,-.1,-3,26,.2,18); for (let i = 0;i < 40;i++) m.add(rubble,M.leaf,r(-7,7),.1,r(-9,-2.6),r(.5,1.5),r(.4,1.1),r(.5,1.4),r(0,6)); for (const x of [-1.5,0,1.5]) { m.add(cube,M.iron,x,.2,-.25+abs(x)*-.3,.46,.4,.42); m.add(cube,M.gold,x,.41,-.25+abs(x)*-.3,.5,.03,.46); m.add(orb,cyan,x,.47,-.25+abs(x)*-.3,.18); } m.finish(); const beams = [],waves = []; for (const x of [-1.5,0,1.5]) { const o = new T.Mesh(drum,new T.MeshBasicMaterial({color:0x7fe9ff,transparent:true,opacity:.35,blending:T.AdditiveBlending,depthWrite:false,fog:false})); put(g,o,x,6,-.25+abs(x)*-.3); beams.push(o); for (let i = 0;i < 3;i++) { const w = new T.Mesh(ring,new T.MeshBasicMaterial({color:0x8befff,transparent:true,fog:false})); put(g,w,x,1,-.25+abs(x)*-.3); w.rotation.x = PI/2; waves.push([w,i/3]); } } Object.assign(g.userData,{beams,waves}); for (let k = 0;k < 3;k++) for (let i = 0;i < 3;i++) hire('signal',['porter','runner','miner'][i],0,0,0,'cheer',{n:k+i}).orbit = [(k-1)*1.5,-.25-abs(k-1)*.45,i*TAU/3+k]; g.add(stars(300,30)); }
    // She came alone.
    { const g = set('nana'),ship = saucer(1.15); put(g,ship,0,0,0); g.userData.ship = ship; g.add(stars(700,40)); g.userData.trail = Array.from({length:12},() => { const o = new T.Sprite(new T.SpriteMaterial({map:soft(),color:0x7fe9ff,transparent:true,blending:T.AdditiveBlending,depthWrite:false})); g.add(o); return o; }); }
    // They did not.
    { const g = set('fleet'),ship = createShip(); ship.root.scale.setScalar(.16); g.add(ship.root); g.add(stars(800,60)); const swarm = Array.from({length:16},(_,i) => { const o = saucer(.55+.2*(i%3)); g.add(o); return o; }); Object.assign(g.userData,{ship,swarm}); const planet = new T.Mesh(new T.SphereGeometry(9,48,32),new T.MeshStandardMaterial({color:0x2f6fa8,roughness:.9,emissive:0x0a1c3a,fog:false})); planet.position.set(0,-11.6,2); g.add(planet); }

    const ready = loadArenaRats().then(lib => { rats = lib; for (const [a,role,n] of wanted) { a.actor = createActor(lib,role,n); a.root.add(a.actor.root); a.actor.root.scale.multiplyScalar(a.size); if (role === 'king' && a.actor.crown) a.actor.crown.visible = true; } });
    let shown = '';
    return {
        scene,ready,
        /** `twin` is a copy of the cat, for the memories in which it did it. */
        begin() { guilty.clear(); twin = player.catModel?.clone(true); if (!twin) return; twin.traverse(o => { if (o.isMesh) o.geometry = o.geometry.clone(); }); guilty.add(twin); stride = catStride(twin); },
        end() { for (const o of [guilty]) o.removeFromParent(); shown = ''; },
        show(id,u,dt,time,camera,joined) {
            const [sky,ground,power,kc,kp,ki,rc,rp,ri,fog,deep] = MOODS[id],g = sets[id],data = g.userData; for (const [name,o] of Object.entries(sets)) o.visible = name === id; hemi.color.set(sky); hemi.groundColor.set(ground); hemi.intensity = power; key.color.set(kc); key.position.fromArray(kp); key.intensity = ki*(id === 'fight' || id === 'heist' ? 1+.05*sin(time*11) : 1); rim.color.set(rc); rim.position.fromArray(rp); rim.intensity = ri; scene.background.set(fog); scene.fog.color.set(fog); scene.fog.density = deep;
            if (shown !== id) { shown = id; guilty.removeFromParent(); if (id === 'heist' || id === 'race') g.add(guilty); }
            const run = (amount = 1) => { if (stride) { stride.phase = (stride.phase ?? 0)+dt*13; stride.step(stride.phase,amount); } }; let shake = 0;
            if (id === 'heist') { const x = lerp(-3.6,3.9,ease(u,.18,.72)); guilty.position.set(x,0,-1.45); guilty.rotation.y = PI/2; run(); const loot = g.getObjectByName('loot'); loot.position.set(x+.4,.2+.03*sin(time*13),-1.45); loot.rotation.z = -.3; for (const a of cast.heist) if (a.z < -.5) a.root.rotation.y = a.turn; }
            if (id === 'casino') { const p = cast.casino[3]; p.root.position.z = lerp(-1.9,-.5,(time*.35)%1); if (p.root.position.z > 0) p.root.position.z = 0; }
            if (id === 'fight') cast.fight.forEach((a,i) => { if (i < 6) a.move = (time*1.15+(i > 2 ? .5 : 0))%1 < .45 ? 'jab' : 'crouch'; });
            if (id === 'tank') { const {tank,puffs} = data; tank.turret.rotation.set(.16,.9,-.14); tank.barrel.rotation.x = .38+.02*sin(time*3); tank.hatch.rotation.x = -.7; tank.body.rotation.z = .07; for (const m of tank.lamps) m.emissiveIntensity = sin(time*19)*sin(time*7) > .2 ? 1 : .05; puffs.forEach((o,i) => { const v = (time*.32+i/9)%1; o.position.set(-.15+.25*sin(i*2.1)+v*.5,.75+v*2,-.2); o.scale.setScalar(.35+v*1.5); o.material.opacity = .62*(1-v)*Math.min(1,v*6); }); }
            if (id === 'race') { const x = lerp(-5.5,6.5,ease(u,.18,.95)); const {kart} = data; kart.root.position.set(x,.02*abs(sin(time*31)),.45); for (const w of kart.wheels) w.spin.rotation.x = time*26; guilty.position.set(x-.1,.33,.45); guilty.rotation.y = PI/2; guilty.scale.setScalar(.72); stride?.rest(); cast.race.forEach((a,i) => { const near = 1-ease(abs(x-a.x),.2,1.7); a.root.position.x = a.x+u*.5; a.root.position.z = a.z-.42*near-(x > a.x ? .3 : 0); a.root.position.y = .28*sin(near*PI)*(near < 1 ? 1 : 0); a.move = x > a.x-1.6 ? 'gasp' : 'trot'; a.root.rotation.y = x > a.x-1.6 ? .5 : PI/2; }); shake = .03*(1-ease(abs(x),.5,3)); } else guilty.scale.setScalar(1);
            if (id === 'lab') { put(g,alien.group,0,.05,.05,.25+.3*sin(time*.6),1.95); alien.talk = 0; alien.wide = .6; alien.update(dt,time); }
            if (id === 'signal') { const {beams,waves} = data,on = i => ease(u,.08+i*.13,.16+i*.13); beams.forEach((o,i) => { const k = on(i); o.scale.set(.09+.03*sin(time*9+i),12*k+.01,.09+.03*sin(time*9+i)); o.position.y = .5+6*k; }); waves.forEach(([w,o],i) => { const k = on(i/3|0),v = (time*.75+o)%1; w.visible = k > .5; w.position.y = .5+v*3.4; w.scale.setScalar(.12+v*.75); w.material.opacity = .9*(1-v); }); key.intensity = ki*(.25+.75*on(2)); for (const a of cast.signal) { const [x,z,s] = a.orbit,t = s+time*1.1; a.root.position.set(x+sin(t)*.72,.1*abs(sin(time*5+s)),z+cos(t)*.72); a.root.rotation.y = t+PI/2; a.move = 'cheer'; } }
            if (id === 'nana') { const {ship} = data; ship.position.set(.2*sin(time*.7),.12*sin(time*1.6),0); ship.rotation.set(.1+.05*sin(time*1.1),.5+.1*sin(time*.5),.12*sin(time*.9)); alien.group.removeFromParent(); if (joined) { put(ship,alien.group,0,-.08,.02,-.5,.8); alien.wide = 0; alien.talk = 1; alien.update(dt,time); } g.children[1].rotation.y = time*.035; g.userData.trail.forEach((o,i) => { const v = (time*.5+i/12)%1; o.position.set(ship.position.x+v*2.6,ship.position.y-.02+.05*sin(i*3),-.2-v*3.4); o.scale.setScalar(.75*(1-v)+.1); o.material.opacity = .5*(1-v); }); }
            if (id === 'fleet') { const {ship,swarm} = data; ship.draw(time,{x:0,y:4.2-1.2*u,z:-13+6*u,on:1}); ship.root.rotation.x = .28; swarm.forEach((o,i) => { const k = i-7.5,row = abs(k); o.position.set(k*1.25,-.55+row*.24+(i%3)*.35+.1*sin(time*1.4+i),-3.4-row*.75-(i%4)*.9+u*3.2); o.rotation.set(.12,0,.08*sin(time+i)); }); }
            for (const a of cast[id]) if (a.actor) { a.actor.play(a.move); a.actor.update(dt,time); }
            const [a,b,c,d] = VIEWS[id],v = ease(u,0,1)*.5+u*.5,eye = mix(a,b,v),aim = mix(c,d,v),wide = max(1,1.35/camera.aspect); camera.position.set(...eye.map((n,i) => aim[i]+(n-aim[i])*wide)); camera.position.x += shake*sin(time*61); camera.position.y = Math.max(id === 'nana' || id === 'fleet' ? -9 : .12,camera.position.y+.008*sin(time*2.1)+shake*sin(time*53)); camera.lookAt(...aim);
        }
    };
}
let cloud = null;
function soft() { if (cloud) return cloud; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'),g = x.createRadialGradient(32,32,2,32,32,32); g.addColorStop(0,'rgba(255,255,255,.9)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0,0,64,64); return cloud = new T.CanvasTexture(c); }
function stars(n,r) { const q = dice(n),p = new Float32Array(n*3); for (let i = 0;i < n;i++) { const a = q(0,TAU),h = q(-.35,1),k = Math.sqrt(1-h*h); p.set([sin(a)*k*r,h*r,cos(a)*k*r],i*3); } const g = new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(p,3)); return new T.Points(g,new T.PointsMaterial({color:0xdfeaff,size:.22*r/30,map:soft(),transparent:true,depthWrite:false,fog:false})); }
