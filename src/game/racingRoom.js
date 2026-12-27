import * as T from 'three';
import {ModelLoader} from '../core/modelLoader.js';
import {thinScene} from '../core/simplifyModel.js';
import {arenaRat,loadArenaRats,standing} from './arenaRats.js';
import {barrel,crate,sacks} from './heistProps.js';
import {mesh,paint,picture,plain} from './ratshotProps.js';
import {buildKart,raceCup} from './racingKart.js';
import {checks,createWorld,glow,saucer} from './racingWorld.js';
import {WATER} from './racingRules.js';

const {damp} = T.MathUtils, TAU = Math.PI*2;
/** Colour of the sparks: no can yet, one can, two cans. */
const SPARKS = [0xfff1c4,0x79d8ff,0xffc53a];
/** Who the rivals are among the arena rats, their colour, number and size. */
export const CREW = {
    cat:{color:0xc8452f,number:'9'}, pip:{rat:'rookie',color:0x5a9a3f,number:'2',size:.4}, vex:{rat:'rogue',color:0x7a4bb0,number:'13',size:.42},
    bruno:{rat:'boxer',color:0x2f6fae,number:'1',size:.44}, miso:{rat:'ninja',color:0xe07aa0,number:'7',size:.4}, gouda:{rat:'tank',color:0xe0962f,number:'44',size:.46}
};
const any = (a,b) => a+(b-a)*Math.random();

/** Draws a race on any circuit: the world around it, the karts and whatever is thrown, dropped or let loose. */
export function createRacingRoom() {
    const scene = new T.Scene(), coarse = matchMedia('(pointer: coarse)').matches, worlds = new Map(), karts = new Map();
    let race = null, world = null, time = 0, library = null, shake = 0, stage = null;
    scene.background = new T.Color(); scene.fog = new T.Fog(0,20,60);

    // --- light. The number of lights never changes, or every material would compile again. ---
    const sky = new T.HemisphereLight(), key = new T.DirectionalLight(), beam = new T.PointLight(0xffd694,5,7,1.6);
    key.castShadow = true; key.shadow.mapSize.setScalar(coarse ? 1024 : 2048); key.shadow.bias = -.0006; key.shadow.normalBias = .03;
    Object.assign(key.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:1,far:30}); scene.add(sky,key,key.target,beam);

    // --- the stands. Every circuit begins on the same straight, so they never move. ----------
    const crowd = [], seats = [], stands = new T.Group(); scene.add(stands);
    function raft(x,z,rats) {
        const g = new T.Group(); g.position.set(x,WATER+.32,z); g.rotation.y = Math.PI/2; stands.add(g);
        for (let i=0;i<7;i++) mesh(g,new T.CylinderGeometry(.2,.2,2.3,10),paint.wood,(i-3)*.42,0,0).rotation.x = Math.PI/2;
        [crate(rats+3),barrel(rats+4),sacks(rats+5)].forEach((o,i) => { o.position.set(i-1,.2,-.25); g.add(o); });
        for (let i=0;i<rats;i++) seats.push({g,x:(i-(rats-1)/2)*.62,y:i%2 ? .2 : 1.1,z:i%2 ? .62 : -.25});
    }
    raft(-5.1,27,4); raft(-5.2,36,3);
    const flag = new T.Group(), wave = new T.PlaneGeometry(.5,.34,8,1); let marshal = null;
    mesh(flag,new T.CylinderGeometry(.014,.014,.8,8),paint.wood,0,.4,0); mesh(flag,wave,plain(0xffffff,.8,{map:checks(),side:T.DoubleSide}),.26,.62,0);

    // --- things on the road ------------------------------------------------------------------
    const dummy = new T.Object3D(), pool = (geometry,material,n,shadow = true) => { const m = new T.InstancedMesh(geometry,material,n); m.count = 0; m.frustumCulled = false; m.castShadow = shadow; scene.add(m); return m; };
    const gift = pool(new T.BoxGeometry(.62,.62,.62),new T.MeshStandardMaterial({roughness:.35,metalness:.2,map:picture(128,128,c => { c.fillStyle = '#e8a52c'; c.fillRect(0,0,128,128); c.strokeStyle = '#fff1c4'; c.lineWidth = 10; c.strokeRect(9,9,110,110); c.fillStyle = '#fff6dd'; c.font = '700 92px Oswald,Impact,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?',64,70); })}),20);
    const junk = pool(new T.BoxGeometry(.85,.85,.85),new T.MeshStandardMaterial({roughness:.9,map:picture(128,128,c => { c.fillStyle = '#a87443'; c.fillRect(0,0,128,128); c.fillStyle = '#7d5230'; for (const y of [30,62,94]) c.fillRect(0,y,128,4); c.fillStyle = '#c08a55'; c.fillRect(0,0,16,128); c.fillRect(112,0,16,128); c.save(); c.translate(64,64); c.rotate(.75); c.fillRect(-90,-9,180,18); c.restore(); })}),12);
    const puddle = pool(new T.CircleGeometry(1,28).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x5b7f8c,roughness:.05,metalness:.6,transparent:true,opacity:.62,polygonOffset:true,polygonOffsetFactor:-4,depthWrite:false}),4,false);
    const peel = pool(new T.TorusGeometry(.2,.07,8,16,Math.PI*1.1).rotateX(-.4),plain(0xffd93a,.5),12);
    function lay(m,list,pose) { m.count = Math.min(list.length,m.instanceMatrix.count); for (let i=0;i<m.count;i++) { dummy.position.set(list[i].x,list[i].y ?? 0,list[i].z); dummy.rotation.set(0,0,0); dummy.scale.setScalar(1); pose(dummy,list[i],i); dummy.updateMatrix(); m.setMatrixAt(i,dummy.matrix); } m.instanceMatrix.needsUpdate = true; }
    const ships = [0,1].map(() => { const s = saucer(.9); mesh(s,new T.CylinderGeometry(.3,.62,1.7,20,1,true).translate(0,-.95,0),glow(0x9dffe4,.25,{side:T.DoubleSide,depthWrite:false}),0,0,0,false); s.visible = false; scene.add(s); return s; });
    const bubble = new T.SphereGeometry(.95,24,16), film = new T.MeshStandardMaterial({color:0xbfeaff,transparent:true,opacity:.28,roughness:.05,depthWrite:false,emissive:0x5f9fc4,emissiveIntensity:.35});
    const runners = [], dog = new T.Group(); let paws = null; dog.visible = false; scene.add(dog);

    // --- models --------------------------------------------------------------------------------
    function add(name,size,parent,x = 0,y = 0,z = 0) {
        const rat = arenaRat(library,name), root = new T.Group();
        rat.model.scale.setScalar(size); rat.model.position.y = standing(name)*size; rat.model.rotation.y = Math.PI;
        root.position.set(x,y,z); root.add(rat.model); parent.add(root);
        return {rat,root};
    }
    const drivers = {};
    const ready = loadArenaRats().then(lib => {
        const names = ['rookie','rogue','boxer','ninja','tank']; library = lib;
        seats.forEach(({g,x,y,z},i) => crowd.push({...add(names[i%5],.42,g,x,y,z),phase:i*1.7,base:y}));
        marshal = add('rookie',.5,scene,2.95,.3,28.5); marshal.root.rotation.y = -Math.PI/2+.5; flag.position.set(.2,.35,.2); marshal.root.add(flag);
        for (let i=0;i<6;i++) { const c = add('rookie',.44,scene); c.root.visible = false; runners.push(c); }
        for (const [id,c] of Object.entries(CREW)) if (c.rat) drivers[id] = add(c.rat,c.size/1.25,new T.Group());
        // Whoever was built before the rats arrived gets a driver now.
        for (const [id,v] of karts) if (drivers[id]) v.kart.seat.add(drivers[id].root);
    });
    new ModelLoader().loadAsync('/models/shiba_inu.glb').then(async gltf => {
        const model = await thinScene(gltf,'shiba_inu.glb'), fit = new T.Box3().setFromObject(model), size = fit.getSize(new T.Vector3()), k = 1.75/size.y;
        model.scale.setScalar(k); model.position.y = -fit.min.y*k; model.traverse(o => { if (o.isMesh) o.castShadow = true; }); paws = new T.Group(); paws.add(model); dog.add(paws);
    }).catch(error => console.error('Could not load the dog for the race',error));

    const crown = raceCup(); crown.visible = false; scene.add(crown);
    const steps = new T.Group(); steps.visible = false; scene.add(steps);
    [[0,.9],[1.75,.58],[-1.75,.34]].forEach(([x,h],i) => { mesh(steps,new T.BoxGeometry(1.7,h,1.9),plain([0xe0a93a,0xb9bec2,0xb87a4a][i],.6),x,h/2,0); mesh(steps,new T.BoxGeometry(1.72,.05,1.92),paint.white,x,h,0); });

    function show(track) {
        if (!worlds.has(track.id)) { const w = createWorld(track); w.group.visible = false; scene.add(w.group); worlds.set(track.id,w); }
        const next = worlds.get(track.id); if (world && world !== next) world.group.visible = false;
        world = next; world.group.visible = true;
        const {look} = world; scene.background.set(look.sky); scene.fog.color.set(look.sky); [scene.fog.near,scene.fog.far] = look.fog;
        sky.color.set(look.hemi[0]); sky.groundColor.set(look.hemi[1]); sky.intensity = look.hemi[2]; key.color.set(look.key[0]); key.intensity = look.key[1];
    }
    /** Puts a new race on the road. Karts are built again, because the player may have picked another one. */
    function setRace(next) {
        race = next; stage = null; steps.visible = crown.visible = false; show(race.track);
        for (const [id,v] of karts) { drivers[id]?.root.removeFromParent(); v.kart.root.removeFromParent(); }
        karts.clear();
        for (const r of race.racers) {
            const kart = buildKart(r.vehicle,CREW[r.id]), soap = mesh(kart.body,bubble,film,0,.45,0,false); soap.visible = false; scene.add(kart.root);
            if (drivers[r.id]) kart.seat.add(drivers[r.id].root);
            karts.set(r.id,{r,kart,soap,spin:0,whirl:0});
        }
        for (const b of bits) b.life = 0;
    }

    // --- sparks, splinters and spray ------------------------------------------------------------
    const MAX = 280, bits = Array.from({length:MAX},() => ({life:0,x:0,y:0,z:0})), tone = new T.Color(), dust = pool(new T.IcosahedronGeometry(1,0),glow(0xffffff),MAX,false); dust.count = MAX; for (let i=0;i<MAX;i++) dust.setColorAt(i,tone);
    let turn = 0;
    function puff(x,y,z,vx,vy,vz,size,life,color,fall = 9) { Object.assign(bits[turn++%MAX],{x,y,z,vx,vy,vz,size,life,full:life,color,fall}); }
    const burst = (n,{x,y,z},spread,rise,size,life,colors,fall) => { for (let i=0;i<n;i++) puff(x+any(-.3,.3),y+.2,z+any(-.3,.3),any(-spread,spread),any(rise*.3,rise),any(-spread,spread),size*any(.7,1.3),life*any(.7,1.2),colors[i%colors.length],fall); };
    function react(e) {
        const k = e.who?.kart, mine = e.who === race.me;
        if (!k) return;
        if (e.type === 'crash') { if (mine) shake = .35*e.force+.15; burst(mine ? 16 : 6,k,3,4,.04,.5,[0xffd07a,0xd8d3c0]); }
        else if (e.type === 'shove') { if (mine || e.other === race.me) shake = .25*e.force+.05; burst(8,{x:(k.x+e.other.kart.x)/2,y:k.y+.2,z:(k.z+e.other.kart.z)/2},2.5,3,.035,.4,[0xffd07a,0xffffff]); }
        else if (e.type === 'land') burst(mine ? 12 : 5,k,2,1.6,.07,.45,[0xb9bba8],3);
        else if (e.type === 'splash') for (let i=0;i<40;i++) { const a = any(0,TAU), v = any(.6,2.6); puff(e.x,WATER,e.z,Math.sin(a)*v,any(2.5,6.5),Math.cos(a)*v,any(.05,.13),any(.6,1.1),world.look.splash[i%3 ? 0 : 1]); }
        else if (e.type === 'smash') { if (mine) shake = .2; burst(18,e,3.4,4.5,.08,.8,[0xa87443,0x7d5230,0xc08a55]); }
        else if (e.type === 'box') burst(10,k,2,3,.05,.5,[0xffd45e,0xfff1c4]);
        else if (e.type === 'blocked') burst(22,k,3,3,.05,.6,[0xd8f4ff,0xffffff],1);
        else if (e.type === 'use' && e.item === 'yarn') for (let i=0;i<34;i++) { const a = i*TAU/34; puff(k.x,k.y+.3,k.z,Math.sin(a)*11,1.4,Math.cos(a)*11,.09,.6,i%2 ? 0xe07aa0 : 0xf5b6cb,2); }
        else if (e.type === 'hit') { if (mine) shake = .35; burst(14,k,2.6,3.4,.06,.6,{banana:[0xffd93a,0xfff1a0],yarn:[0xe07aa0,0xf5b6cb],dog:[0xe0a55a,0xffffff],rats:[0x9a8468,0xd8d3c0],ufo:[0x9dffe4,0xffffff]}[e.kind]); }
    }

    // --- drawing ----------------------------------------------------------------------------------
    function drawKart(v,{x,y,z,yaw,speed = 0,steer = 0,drift = 0,boost = 0,air = false,tier = 0,pitch = 0,spin = 0,lifted = 0,shield = 0,grease = 0},dt) {
        const {root,body,wheels,flames,radius} = v.kart, up = lifted ? 1.5*Math.min(1,lifted*3,(1.5-lifted)*4+.01) : 0;
        v.whirl = spin > 0 ? v.whirl+dt*13 : damp(v.whirl%TAU > Math.PI ? v.whirl%TAU-TAU : v.whirl%TAU,0,9,dt);
        root.position.set(x,y+up,z); root.rotation.set(0,yaw+v.whirl+(grease ? .22*Math.sin(time*13) : 0)+(lifted ? time*2.4 : 0),0); v.soap.visible = shield > 0 && (shield > 2 || Math.sin(time*16) > -.3);
        flames.forEach((f,i) => { f.visible = boost > 0; f.scale.z = .8+.4*Math.sin(time*50+i*2); });
        if (!dt) return;
        body.rotation.x = damp(body.rotation.x,air ? -.16 : pitch-(boost ? .07 : 0),12,dt); body.rotation.z = damp(body.rotation.z,.13*drift+steer*.05,10,dt); body.position.y = Math.abs(speed) > 1 && !air ? .01*Math.sin(time*46+x) : 0;
        v.spin += speed*dt/radius; for (const w of wheels) { w.spin.rotation.x = v.spin; if (w.front) w.hub.rotation.y = damp(w.hub.rotation.y,-(steer-drift*.9)*.42,16,dt); }
        const s = Math.sin(yaw), c = Math.cos(yaw), mine = v.r === race.me;
        if (drift && !air) for (const k of [-1,1]) {
            if (!mine && Math.random() < .6) continue;
            const a = x-s*.42-c*k*.44, b = z-c*.42+s*k*.44; puff(a,y+.04,b,-s*2+any(-1.3,1.3),any(.6,2.2),-c*2+any(-1.3,1.3),tier ? .035 : .022,.3,SPARKS[tier]); if (Math.random() < .35) puff(a,y+.04,b,any(-.4,.4),any(.3,.8),any(-.4,.4),.05,.35,0x9aa392,0);
        }
        if (boost && Math.random() < (mine ? .7 : .3)) puff(x-s*.95,y+.25,z-c*.95,-s*2+any(-.6,.6),any(0,.8),-c*2+any(-.6,.6),.05,.32,Math.random() < .5 ? 0x9beaff : 0xffffff,0);
    }
    function live(r) {
        const k = r.kart, {path,d} = r, high = at => { const y = path.ground(at); return y === -Infinity ? k.y : y; }, facing = Math.cos(k.yaw-r.road.yaw);
        return {...k,pitch:k.air ? 0 : -Math.atan2(high(d+.4)-high(d-.4),.8)*facing,drift:r.drift,boost:r.boost,tier:r.tier,spin:r.spin,lifted:r.lifted,shield:r.shield,grease:r.grease};
    }
    const at = new T.Matrix4(), size = new T.Vector3(), here = new T.Vector3(), level = new T.Quaternion();
    /** `poses` puts karts somewhere else for a film. A kart that gets null stays out of the picture. */
    function draw(dt,poses = stage,eye = null) {
        time += dt; shake = Math.max(0,shake-dt); let ship = 0; const lead = poses?.cat ?? race.me.kart;
        for (const [id,v] of karts) {
            const state = poses && id in poses ? poses[id] : live(v.r); v.kart.root.visible = !!state; if (!state) continue;
            // A rival who sits in the camera would fill the whole picture.
            if (eye && id !== 'cat' && Math.hypot(state.x-eye.x,state.z-eye.z) < 2.3) v.kart.root.visible = false;
            drawKart(v,state,dt);
            if (state.lifted > 0 && ship < 2) { const s = ships[ship++]; s.visible = true; s.position.set(state.x,state.y+3.1,state.z); s.rotation.y = time*3; }
            const d = drivers[id]; if (d && dt) d.rat.pose(state.spin > 0 || state.lifted > 0 ? 'dizzy' : stage ? 'speech' : state.boost ? 'tense' : 'crouch',time+v.r.slot,dt);
        }
        for (;ship < 2;ship++) ships[ship].visible = false;
        const {x,y,z,yaw} = lead; key.position.set(x-5,y+15,z+6); key.target.position.set(x,y,z); beam.position.set(x+Math.sin(yaw)*1.8,y+.9,z+Math.cos(yaw)*1.8);
        lay(gift,race.boxes.filter(b => !b.wait),(o,b,i) => { o.position.y += .62+.09*Math.sin(time*3+i); o.rotation.set(.35,time*1.6+i,0); }); lay(junk,race.crates.filter(c => !c.broken),(o,c,i) => { o.position.y += .42; o.rotation.y = i; }); lay(puddle,race.slicks,(o,p,i) => { o.position.y += .02; o.scale.set(1,1,.8+.15*(i%3)); }); lay(peel,race.traps,(o,t,i) => { o.position.y += .1; o.rotation.y = i*2; });
        runners.forEach((c,i) => { const b = race.blockers[i]; c.root.visible = !!b; if (!b) return; const side = Math.cos(b.left*3+b.phase) > 0 ? 1 : -1, p = b.path.point(b.d); c.root.position.set(b.x,b.path.ground(b.d),b.z); c.root.rotation.y = p.yaw-side*Math.PI/2+Math.PI; c.rat.pose('charge',time+i,dt||.016); });
        const d = race.dog; dog.visible = !!d && !!paws && !stage;
        if (dog.visible) { const run = Math.min(1,d.speed/8), hop = Math.abs(Math.sin(time*9)); dog.position.set(d.x,d.y,d.z); dog.rotation.y = d.yaw; paws.position.y = run*.32*hop; paws.rotation.x = run*.14*Math.cos(time*18)+(d.air ? -.25 : 0); paws.rotation.z = d.rest ? .09*Math.sin(time*30) : 0; }
        world.update(time,race.course.fork,race.saucer);
        bits.forEach((b,i) => {
            if (b.life > 0) { b.life -= dt; b.vy -= b.fall*dt; b.x += b.vx*dt; b.y += b.vy*dt; b.z += b.vz*dt; dust.setColorAt(i,tone.set(b.color)); }
            dust.setMatrixAt(i,at.compose(here.set(b.x,b.y,b.z),level,size.setScalar(b.life > 0 ? b.size*Math.min(1,b.life/b.full*1.6) : 0)));
        });
        dust.instanceMatrix.needsUpdate = dust.instanceColor.needsUpdate = true;
        const near = Math.hypot(x,z-30) < 34; stands.visible = Math.hypot(x,z-30) < 70;
        if (near) for (const c of crowd) { const wild = !!stage || Math.hypot(x+5,z-30) < 13; c.root.position.y = c.base+(wild ? .13*Math.abs(Math.sin(time*7+c.phase)) : 0); c.rat.pose(wild ? 'speech' : 'idle',time+c.phase,dt,c.phase%2 > 1 ? 1 : -1); }
        if (stage) { crown.position.y = 2.55+.08*Math.sin(time*2.4); crown.rotation.y = time*1.3; if (dt && Math.random() < .8) puff(any(-3,3),6,stage.z+any(-2,2),any(-.4,.4),-.4,any(-.4,.4),.05,3.2,[0xff6a5a,0xffd34f,0x79d8ff,0x9be07a][turn%4],.6); }
        if (!marshal || !dt || !near) return;
        const waves = race.phase === 'done' || race.phase === 'race' && race.me.time < 1.5, cloth = wave.attributes.position;
        marshal.rat.pose(waves ? 'speech' : 'idle',time,dt); flag.rotation.z = waves ? .7*Math.sin(time*11) : damp(flag.rotation.z,.35,6,dt);
        for (let i=0;i<cloth.count;i++) cloth.setZ(i,.1*Math.sin(cloth.getX(i)*13-time*9)*(cloth.getX(i)+.25));
        cloth.needsUpdate = true;
    }
    /** Three karts on three crates, the winner in the middle with the cup above. `ids` are in order. */
    function podium(ids) {
        const z = 22; stage = {z}; for (const id of karts.keys()) stage[id] = null;
        [[0,.93],[1.75,.61],[-1.75,.37]].forEach(([x,y],i) => { stage[ids[i]] = {x,y,z,yaw:Math.PI+(i === 0 ? 0 : i === 1 ? .25 : -.25)}; });
        steps.position.set(0,0,z); crown.position.set(0,2.55,z); steps.visible = crown.visible = true; world.update(time,'main',null);
    }
    /** Seats the cat in its vehicle. */
    function board({container}) { karts.get('cat').kart.seat.add(container); container.position.set(0,0,0); container.rotation.set(0,0,0); container.visible = true; }
    return {scene,ready,draw,react,board,setRace,podium,get world() { return world; },get shake() { return shake; },get time() { return time; },get library() { return library; }};
}
