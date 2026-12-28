import {boardMap,noticeMap} from './royalCrest.js';
import {shadowRes} from '../core/graphics.js';
import {insignia,devices} from './ratshotDevices.js';
import {dress,titleBelt} from './ratshotGear.js';
import {guarded} from './ratshotArenaRules.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {textured} from '../systems/surfaces.js';
import {CatVfx} from '../systems/catVfx.js';
import {t} from '../i18n/index.js';
import {arenaRat,loadArenaRats,standing} from './arenaRats.js';
import {dice,gate,litter,rack,storeMaterials,wall,wallLamp} from './heistProps.js';
import {GEAR,WEAPON_MODELS,ammoTin,capGeometry,corkGeometry,cover,cutout,heart,mesh,paint,picture,plain,sardineTank,yarnBall} from './ratshotProps.js';
import {NEIGHBOURS,flooring,gunRest,sideDoors,softSpot,wallCrack} from './ratshotSets.js';
import {createHazards} from './ratshotHazards.js';
import {SCENES,hangPosters} from './ratshotPosters.js';
import {ringDecor,ringActions} from './ironRing.js';
import {chamberDecor,labDecor,emitterCover,bossEffects} from './ratshotBossRooms.js';
import {hatModels} from './hatModels.js';
import {shotWarning,BOSS,HX,HZ,LAYOUTS,cast} from './ratshotRules.js';

const TAU = Math.PI*2, GRIP = .175, {smoothstep,clamp} = T.MathUtils, HIGH = 2.75;
/** Which arena rat plays which soldier, its size, gear and how many stand by. */
const CAST = {
    ninja:{name:'ninja',size:.36,gear:[],ready:1},
    grenadier:{name:'rogue',size:.37,gear:[],ready:1},
    engineer:{name:'rookie',size:.36,gear:['popgun'],ready:1},
    juggernaut:{name:'tank',size:.49,gear:[],ready:1},
    berserker:{name:'rookie',size:.36,gear:[],ready:1},
    boxer:{name:'boxer',size:.41,gear:[],ready:1},
    medic:{name:'rookie',size:.34,gear:[],ready:1},
    scout:{name:'rookie',size:.32,gear:[],ready:1},
    champion:{name:'champion',size:.78,gear:[],ready:1}, summoner:{name:'rogue',size:.6,gear:[],ready:1}, alien:{name:'rookie',size:.62,gear:[],ready:1},
    recruit:{name:'rookie',size:.32,gear:['thimble','popgun'],ready:6}, shield:{name:'tank',size:.35,gear:['thimble','lid','popgun'],ready:3}, pouncer:{name:'ninja',size:.33,gear:[],ready:4},
    sniper:{name:'rogue',size:.33,gear:['rifle'],ready:2}, officer:{name:'boxer',size:.39,gear:['peak','popgun'],ready:2}
};
const THEME = {ring:[0xffc480,0x999bc5],range:[0xffb060,0xb9b2bd],mess:[0xffc070,0xc8bba4],corks:[0xffa048,0xbda98c],laundry:[0xa8d8ff,0xb4c4cc],maps:[0xffcf7a,0xb5b89c],bunks:[0x9fb4ff,0xa5a6c0],pantry:[0xffb84a,0xc2b592],lounge:[0xff7a5a,0xc49a94],garage:[0xffd9a0,0xb0b4ba],chamber:[0xc58cff,0xa79cc8],lab:[0x8feaff,0xa9c4cc]};

/** Both gloves up, bouncing on his hind paws. */
const guardUp = (aim,time) => { const hop = Math.sin(time*11); aim('body',.32,.05*hop,0); aim('head',-.3,.06*hop); aim('FL',1.15+.12*hop,0,-.1); aim('FR',1.15-.12*hop,0,.1); aim('HL',-.2+.18*hop); aim('HR',-.2-.18*hop); };

/** The Underground Armory: one burrow that is refurnished for every room, its rats, their shots and the Sardine Tank. */
export function createRatshotRoom(game) {
    const scene = new T.Scene(); scene.background = new T.Color(0x120b08); scene.fog = new T.Fog(0x120b08,16,32);
    const materials = storeMaterials(), still = matchMedia('(prefers-reduced-motion: reduce)');
    const fx = new CatVfx(scene);
    // Lamps are dimmed, never switched off: another number of lights would make every material compile again.
    let time = 0, library = null, room = '', photo = null, neon = 0;

    // --- the burrow ------------------------------------------------------------
    const ambient = new T.HemisphereLight(0xb9b2bd,0x5a4a48,1.75); scene.add(ambient);
    const key = new T.DirectionalLight(0xffe6cf,1.7); key.position.set(-4.5,11,4.5); key.castShadow = true;
    key.shadow.mapSize.setScalar(shadowRes(2048)); key.shadow.bias = -.0006; key.shadow.normalBias = .025; key.shadow.radius = 3;
    Object.assign(key.shadow.camera,{left:-10,right:10,top:11,bottom:-11,near:2,far:22}); scene.add(key);
    {
        const floor = new T.PlaneGeometry(HX*2+1.4,HZ*2+1.4,30,38).rotateX(-Math.PI/2), {position,uv} = floor.attributes, tone = new Float32Array(position.count*3), r = dice(9);
        for (let i=0;i<position.count;i++) { const x = position.getX(i), z = position.getZ(i); uv.setXY(i,x*.36,z*.36); tone.fill((.5+.5*smoothstep(Math.min(HX-Math.abs(x),HZ-Math.abs(z)),-.1,1.6))*r(.88,1.06),i*3,i*3+3); }
        floor.setAttribute('color',new T.BufferAttribute(tone,3));
        mesh(scene,floor,materials.floor,0,0,0,false);
        const ceiling = mesh(scene,new T.PlaneGeometry(HX*2+2,HZ*2+2),textured('ground',0x59443a,.06),0,HIGH,0,false); ceiling.rotation.x = Math.PI/2;
        for (let z=-HZ+1.5;z<HZ;z+=3) { const b = mesh(scene,new T.BoxGeometry(HX*2,.22,.26),textured('wood',0x5b4030),0,HIGH-.1,z,false); b.receiveShadow = false; }
    }
    const walls = new T.Group(); scene.add(walls);
    for (const [x,z,w,d,seed] of [[0,-HZ-.22,HX*2+.8,.42,1],[0,HZ+.22,HX*2+.8,.42,2],[-HX-.22,0,.42,HZ*2,3],[HX+.22,0,.42,HZ*2,4]]) { const o = wall(w,d,seed); o.position.set(x,0,z); o.scale.y = HIGH/1.86; walls.add(o); o.traverse(m => { if (m.isMesh) m.castShadow = false; }); }
    const straw = litter(); straw.scale.set(HX/9,1,HZ/8); scene.add(straw);
    const glass = new T.MeshBasicMaterial({color:0xffcf61}), lamps = [];
    for (const x of [-1,1]) for (const z of [-4.6,3.6]) {
        const light = new T.PointLight(0xffa544,17,10,1.7); light.position.set(x*(HX-.7),2.05,z); scene.add(light); lamps.push(light);
        const lamp = wallLamp(glass); lamp.position.set(x*(HX-.06),1.7,z); lamp.rotation.y = x > 0 ? Math.PI : 0; lamp.scale.setScalar(1.25); scene.add(lamp);
    }
    // A cool light from behind the far wall draws an edge around fur and tin.
    const edge = new T.DirectionalLight(0x8fb4ff,1.15); edge.position.set(5,5,-9); scene.add(edge);
    const spot = softSpot(), additive = (color,opacity,extra = {}) => new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,...extra}), pools = additive(0xffa544,.3,{map:spot}), shine = additive(0xffb765,.75,{map:spot});
    for (const x of [-1,1]) for (const z of [-4.6,3.6]) {
        const puddle = mesh(scene,new T.PlaneGeometry(4.4,4.4),pools,x*(HX-1.5),.022,z,false); puddle.rotation.x = -Math.PI/2; puddle.renderOrder = 1;
        const bloom = mesh(scene,new T.PlaneGeometry(1.7,1.7),shine,x*(HX-.2),1.82,z,false); bloom.rotation.y = -x*Math.PI/2;
    }
    // A string of bulbs along each side, and dust in the air.
    const bulbs = new T.InstancedMesh(new T.SphereGeometry(.035,8,6),new T.MeshBasicMaterial({color:0xffd98e}),44), wires = [];
    { const m = new T.Matrix4(); let n = 0; for (const x of [-HX+.5,HX-.5]) for (let i=0;i<22;i++) { const z = -HZ+.8+i*(HZ*2-1.6)/21, y = 2.42-.2*Math.abs(Math.sin(i/21*Math.PI*4)); m.makeTranslation(x,y,z); bulbs.setMatrixAt(n++,m); wires.push([x,y+.04,z]); }
        scene.add(bulbs); for (const k of [0,22]) scene.add(new T.Line(new T.BufferGeometry().setFromPoints(wires.slice(k,k+22).map(p => new T.Vector3(...p))),new T.LineBasicMaterial({color:0x120c08}))); }
    const motes = new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:0xffdca8,size:.035,map:spot,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending})); { const r = dice(77), p = new Float32Array(180*3); for (let i=0;i<180;i++) p.set([r(-HX,HX),r(.1,2.5),r(-HZ,HZ)],i*3); motes.geometry.setAttribute('position',new T.BufferAttribute(p,3)); } motes.frustumCulled = false; scene.add(motes);
    const near = new T.PointLight(0xffe2c4,5,4.4,1.7); scene.add(near);
    const flash = new T.PointLight(0xffc36a,0,5,1.6); scene.add(flash);

    // --- doors --------------------------------------------------------------------
    const doors = [0,1].map(i => {
        const group = new T.Group(); group.position.z = -HZ; scene.add(group);
        mesh(group,new T.PlaneGeometry(1.35,1.5),new T.MeshBasicMaterial({color:0x050303}),0,.75,.015,false);
        const bars = gate(1.4,.16,i === 1); bars.position.z = .09; group.add(bars);
        const glow = mesh(group,new T.PlaneGeometry(1.5,1.7),new T.MeshBasicMaterial({color:i ? 0xff6a4a : 0xa9ffb0,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}),0,.03,.95,false); glow.rotation.x = -Math.PI/2;
        for (const x of [-.82,.82]) mesh(group,new T.BoxGeometry(.18,1.7,.24),paint.wood,x,.85,.06,false); mesh(group,new T.BoxGeometry(1.9,.18,.28),paint.wood,0,1.66,.06,false);
        const sign = mesh(group,new T.PlaneGeometry(1.7,.56),plain(0xffffff,.8),0,2.06,.1,false);
        return {group,bars,glow,sign};
    });
    // Behind the cat: the crack it came through, or the shut door of the last room.
    const crack = wallCrack(); crack.position.set(1,0,HZ+.01); crack.rotation.y = Math.PI; scene.add(crack);
    const rest = gunRest(); rest.position.set(2.05,0,HZ-.75); scene.add(rest);
    const back = new T.Group(); back.position.z = HZ-.02; back.rotation.y = Math.PI; scene.add(back); mesh(back,new T.PlaneGeometry(1.35,1.5),new T.MeshBasicMaterial({color:0x050303}),0,.75,.03,false); { const bars = gate(1.4,.16,true); bars.position.z = .1; back.add(bars); for (const x of [-.82,.82]) mesh(back,new T.BoxGeometry(.18,1.7,.24),paint.wood,x,.85,.08,false); mesh(back,new T.BoxGeometry(1.9,.18,.28),paint.wood,0,1.66,.08,false); }
    const sides = sideDoors(spot), accents = matchMedia('(pointer: coarse)').matches ? [] : [0xffffff].map(color => { const l = new T.PointLight(color,6,5,1.6); scene.add(l); return l; }), HUE = {casino:0xff4a6a,lab:0x43e6cc,fight:0xffa23a,heist:0xffc04a};
    for (const {group} of Object.values(sides)) { group.traverse(o => { if (o.isMesh) o.castShadow = false; }); scene.add(group); }
    /** A painted board. Text that is too long for one line wraps onto a second. */
    function board(key,color = '#e9d6a8',ink = '#3a2413') {
        const text = t(key);
        return picture(1024,336,(c,w,h) => {
            c.fillStyle = color; c.fillRect(0,0,w,h); const r = dice(7); for (let i=0;i<900;i++) { c.fillStyle = `rgba(60,30,10,${r()*.08})`; c.fillRect(r()*w,r()*h,r()*80,2); }
            c.strokeStyle = ink; c.lineWidth = 10; c.strokeRect(16,16,w-32,h-32); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
            const lines = text.split('\n'); let size = lines.length > 1 ? 92 : 128; const font = () => { c.font = `700 ${size}px Oswald,"Noto Sans JP","Noto Sans Myanmar",sans-serif`; };
            font(); while (size > 30 && lines.some(line => c.measureText(line).width > w-90)) { size -= 4; font(); }
            lines.forEach((line,i) => c.fillText(line,w/2,h/2+(i-(lines.length-1)/2)*size*1.25));
        });
    }
    const paintSign = (sign,key,...colors) => { sign.material.map?.dispose(); sign.material.map = board(key,...colors); sign.material.needsUpdate = true; };

    // --- furniture ------------------------------------------------------------------
    const contact = new T.MeshBasicMaterial({map:picture(64,64,c => { c.filter = 'blur(6px)'; c.fillStyle = '#160b05'; c.fillRect(11,11,42,42); }),transparent:true,opacity:.75,depthWrite:false});
    const sets = {};
    for (const [name,list] of Object.entries(LAYOUTS)) {
        const group = new T.Group(), pieces = list.map(([kind,,,w,d],i) => { const o = new T.Group(); o.add(kind === 'emitter' ? emitterCover() : cover(kind,w,d,i)); mesh(o,new T.PlaneGeometry(w*1.5+.1,d*1.5+.1),contact,0,.012,0,false).rotation.x = -Math.PI/2; group.add(o); return o; });
        const extra = new T.Group(); group.add(extra); const own = {ring:ringDecor,chamber:chamberDecor,lab:labDecor}[name], alive = own?.(extra); if (!own) { decorate(name,extra); hangPosters(name,extra,HX,HZ); } const play = alive ?? SCENES[name]?.(extra,HX,HZ); const ground = mesh(group,new T.PlaneGeometry(HX*2+.2,HZ*2+.2),flooring(name),0,.008,0,false); ground.rotation.x = -Math.PI/2; scene.add(group); sets[name] = {group,pieces,extra,play};
    }
    function hang(parent,map,w,h,x,y,z,yaw = 0) { const m = mesh(parent,new T.PlaneGeometry(w,h),plain(0xffffff,.9,{map}),x,y,z,false); m.rotation.y = yaw; return m; }
    function decorate(name,g) {
        const r = dice(name.length*13+3), poster = (draw,x,z,yaw,w = 1.9,h = 1.2) => hang(g,picture(760,480,draw),w,h,x,1.25,z,yaw), left = -HX+.05, right = HX-.05;
        const paper = (c,w,h,color = '#e8d8b0') => { c.fillStyle = color; c.fillRect(0,0,w,h); for (let i=0;i<500;i++) { c.fillStyle = `rgba(90,60,20,${r()*.07})`; c.fillRect(r()*w,r()*h,r()*50,3); } };
        const catFace = (c,x,y,s) => { c.beginPath(); c.moveTo(x-s,y-s*.2); c.lineTo(x-s*.85,y-s*1.25); c.lineTo(x-s*.3,y-s*.8); c.lineTo(x+s*.3,y-s*.8); c.lineTo(x+s*.85,y-s*1.25); c.lineTo(x+s,y-s*.2); c.arc(x,y,s,0,Math.PI); c.closePath(); };
        // Everything in here is addressed to somebody else.
        if (name === 'range') { hang(g,noticeMap(t('crest.guardBox')),.96,1.35,-HX+.06,1.15,-4.6,Math.PI/2); }
        if (name === 'corks' || name === 'pantry' || name === 'maps') hang(g,boardMap(t('crest.guard')),1.9,.6,0,2.35,-HZ+.06);
        // Wanted: one cat.
        poster((c,w,h) => { paper(c,w,h); c.fillStyle = '#2b1c12'; catFace(c,w/2,h*.55,110); c.fill(); c.fillStyle = '#ffce3f'; for (const s of [-1,1]) { c.beginPath(); c.ellipse(w/2+s*44,h*.53,18,26,0,0,TAU); c.fill(); } c.strokeStyle = '#c8352b'; c.lineWidth = 12; c.beginPath(); c.arc(w/2,h*.5,175,0,TAU); c.moveTo(w/2-215,h*.5); c.lineTo(w/2+215,h*.5); c.moveTo(w/2,h*.04); c.lineTo(w/2,h*.96); c.stroke(); },left,-1,Math.PI/2,1.5,1);
        if (name === 'maps' || name === 'range') poster((c,w,h) => {
            paper(c,w,h,'#d9cf9e'); c.strokeStyle = '#6b7f4a'; c.lineWidth = 5; for (let i=0;i<6;i++) { c.beginPath(); c.arc(w*.3,h*.5,30+i*36,0,TAU); c.stroke(); }
            c.strokeStyle = '#c8352b'; c.lineWidth = 12; c.setLineDash([26,16]); c.beginPath(); c.moveTo(60,h-70); c.bezierCurveTo(w*.35,h*.1,w*.6,h*.9,w-130,110); c.stroke(); c.setLineDash([]); c.fillStyle = '#e8b13a'; c.beginPath(); c.moveTo(w-190,150); c.lineTo(w-60,150); c.lineTo(w-60,80); c.closePath(); c.fill();
        },right,-1,-Math.PI/2,2.8,1.7);
        if (name === 'range') for (const x of [-3.2,-1.7,1.7,3.2]) { const c = cutout(); c.position.set(x,0,-HZ+.75); c.name = 'cutout'; g.add(c); }
        if (name === 'laundry') for (const z of [-2.6,2.4]) {
            mesh(g,new T.CylinderGeometry(.012,.012,HX*2,6),paint.white,0,2.5,z,false).rotation.z = Math.PI/2;
            for (let i=0;i<9;i++) { const m = mesh(g,new T.BoxGeometry(.5,.55,.02),[paint.green,paint.white,paint.red,paint.green][Math.floor(r(0,3.99))],-5.6+i*1.4,2.22,z); m.rotation.x = r(-.1,.1); for (const s of [-1,1]) mesh(m,new T.BoxGeometry(.2,.2,.02),m.material,s*.3,.16,0).rotation.z = s*.5; mesh(m,new T.BoxGeometry(.04,.12,.05),paint.wood,0,.28,0,false); }
        }
        if (name === 'pantry' || name === 'corks') for (const [x,z] of [[-HX+.45,5.6],[HX-.45,-6.4]]) { const o = rack(.8,2.6,z > 0 ? 3 : 4); o.position.set(x,0,z); g.add(o); }
        if (name === 'mess') {
            const pot = new T.Group(); pot.position.set(HX-.9,0,-HZ+3.1); g.add(pot); mesh(pot,new T.CylinderGeometry(.62,.5,.7,28),paint.dark,0,.55,0); mesh(pot,new T.TorusGeometry(.62,.05,8,30),paint.tin,0,.9,0).rotation.x = Math.PI/2; mesh(pot,new T.CircleGeometry(.58,24),plain(0xd9912f,.3),0,.84,0,false).rotation.x = -Math.PI/2;
            for (let i=0;i<6;i++) { const s = new T.Group(); s.position.set(-4+i*1.6,1.95,-HZ+.1); g.add(s); mesh(s,new T.CylinderGeometry(.02,.02,.7,8),paint.tin,0,0,0); const bowl = mesh(s,new T.SphereGeometry(.13,14,10),paint.tin,0,-.42,0); bowl.scale.set(1,1.35,.4); }
        }
        if (name === 'lounge') { const rug = mesh(g,new T.PlaneGeometry(6.5,9),plain(0xffffff,1,{map:picture(512,704,(c,w,h) => { c.fillStyle = '#6d1f22'; c.fillRect(0,0,w,h); c.strokeStyle = '#d9a24a'; for (const q of [22,46]) { c.lineWidth = q > 30 ? 4 : 12; c.strokeRect(q,q,w-q*2,h-q*2); } c.fillStyle = '#d9a24a'; for (let y=0;y<7;y++) for (let x=0;x<4;x++) { c.save(); c.translate(100+x*104,95+y*86); c.rotate(Math.PI/4); c.fillRect(-13,-13,26,26); c.restore(); } })}),0,.02,0,false); rug.rotation.x = -Math.PI/2; }
        if (name === 'garage') { const mark = mesh(g,new T.RingGeometry(1.7,1.85,48),new T.MeshBasicMaterial({color:0xe8b13a,transparent:true,opacity:.6}),0,.013,-4.4,false); mark.rotation.x = -Math.PI/2; for (let i=0;i<4;i++) { const o = mesh(g,new T.TorusGeometry(.3,.14,10,24),paint.black,HX-.7,.14+i*.27,7.4); o.rotation.x = Math.PI/2; } }
    }

    // --- soldiers ----------------------------------------------------------------------
    let filmCrew = false;
    const drawDevices=devices(scene,game);
    const ringside=ringActions(scene,game,sets.ring.pieces);
    const bossplay=bossEffects(scene,game);
    const trophy=new T.Group(),title=titleBelt();title.position.set(0,-1,.3);trophy.add(title);trophy.visible=false;scene.add(trophy);
    const prizes={champion:title,summoner:hatModels.hood(),alien:hatModels.antenna()};for(const id of ['summoner','alien'])trophy.add(prizes[id]);
    /** The prize that leaves the floor with the cat. */
    const award=id=>{for(const [who,o] of Object.entries(prizes))o.visible=who===id;trophy.visible=true;};
    const actors = [], loaded = loadArenaRats().then(scene => { library = scene; for (const [kind,c] of Object.entries(CAST)) for (let i=0;i<c.ready;i++) hire(kind); driver = crewRat('champion',.36); crew = ['rookie','ninja','boxer','tank','announcer','champion'].map((name,i) => crewRat(name,.17+i*.043)); });
    let driver = null, crew = [];
    const alertMark = tag('!','#ff7651'), starGeo = new T.OctahedronGeometry(.055), starMat = new T.MeshBasicMaterial({color:0xffe14f}), footGeo = new T.RingGeometry(.3,.36,32).rotateX(-Math.PI/2), footMat = new T.MeshBasicMaterial({color:0xff5a3a,transparent:true,opacity:.6,depthWrite:false}), beamGeo = new T.BoxGeometry(1,1,1).translate(0,0,.5);
    function tag(text,color) { return new T.SpriteMaterial({depthTest:false,transparent:true,map:picture(96,96,c => { c.fillStyle = '#21150eed'; c.beginPath(); c.arc(48,48,42,0,TAU); c.fill(); c.fillStyle = color; c.font = 'bold 66px Georgia'; c.textAlign = 'center'; c.fillText(text,48,71); })}); }
    function crewRat(name,size) {
        const rat = arenaRat(library,name), root = new T.Group();
        // Brown rats on a brown floor need a little light of their own.
        for (const m of rat.materials) if (m.emissive && m.metalness < .5) { m.emissive.setHex(0xffd9b8); m.emissiveMap = m.map; m.emissiveIntensity = .2; }
        rat.model.scale.setScalar(size); rat.model.position.y = standing(name)*size; root.add(rat.model); root.visible = false; scene.add(root); return {rat,root,size};
    }
    function hire(kind) {
        const {name,size,gear} = CAST[kind], a = {...crewRat(name,size),kind,busy:null,gear:{}};
        const body = new T.Group(); a.body = body; body.add(a.rat.model); a.root.add(body);
        for (const id of [...gear,'flag']) { const g = GEAR[id](); a.gear[id] = g; a.root.add(g); }
        const {bones} = a.rat; a.root.updateMatrixWorld(true);
        const at = bones.head.getWorldPosition(new T.Vector3());
        for (const id of ['thimble','peak']) if (a.gear[id]) { a.gear[id].position.set(at.x,at.y+size*.2,at.z-size*.22); a.gear[id].rotation.x = -.12; a.root.updateMatrixWorld(true); bones.head.attach(a.gear[id]); }
        a.gear.popgun?.position.set(size*.5,size*1.12,-size*.5); a.gear.rifle?.position.set(size*.5,size*1.1,-size*.5); a.gear.lid?.position.set(0,.34,-size*1.4); a.gear.lid?.scale.setScalar(.86); a.gear.flag.position.set(size*.8,.05,-.1); a.gear.flag.visible = false;
        a.alert = new T.Sprite(alertMark); a.alert.scale.setScalar(.42); a.alert.renderOrder = 5; a.alert.visible = false; scene.add(a.alert);
        a.stars = new T.Group(); for (let i=0;i<4;i++) mesh(a.stars,starGeo,starMat,.24*Math.cos(i*TAU/4),0,.24*Math.sin(i*TAU/4),false); a.stars.visible = false; scene.add(a.stars);
        a.beam = mesh(scene,beamGeo,new T.MeshBasicMaterial({color:0xff3a2a,transparent:true,opacity:.5,depthWrite:false}),0,0,0,false); a.beam.visible = false;
        a.ring = mesh(scene,new T.RingGeometry(.62,.75,36).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xff5a34,transparent:true,opacity:.8,depthWrite:false}),0,0,0,false); a.ring.visible = false;
        a.foot = mesh(a.root,footGeo,footMat,0,.022,0,false);
        // Remember how it stands before the first pose: elites get dressed later.
        a.rest=new Map(Object.values(bones).map(b=>[b,b.quaternion.clone()]));
        dress(a,name);
        actors.push(a); return a;
    }
    const actorOf = rat => actors.find(a => a.busy === rat) ?? (() => { const a = actors.find(o => o.kind === rat.kind && !o.busy) ?? hire(rat.kind); a.busy = rat; a.spin = 0; a.shotAt = -9; return a; })();
    function release(a) { a.busy = null; a.root.visible = a.alert.visible = a.stars.visible = a.beam.visible = a.ring.visible = false; }
    function soldiers(dt,cat) {
        for (const a of actors) if (a.busy && !game.rats.includes(a.busy)) release(a);
        if (!library) return;
        for (const rat of game.rats) {
            const a = actorOf(rat), {state} = rat, aiming = shotWarning(rat);
            a.root.visible = state!=='vanish'; a.root.position.set(rat.x,rat.height,rat.z); a.root.rotation.y = rat.yaw+Math.PI;
            const rise = state === 'enter' && game.stage !== 0 ? smoothstep(.6-rat.t,0,.45) : 1; a.root.scale.setScalar(Math.max(.05,rise)*(rat.mini?.68:1));
            insignia(a,rat,time,game);
            const mood = state === 'dizzy' || state === 'stunned' || rat.turned > 0 ? 'dizzy' : state === 'flag' ? 'speech' : state === 'leap' ? 'lunge' : aiming ? (rat.kind === 'pouncer' ? 'tense' : 'crouch') : rat.moving ? 'walk' : 'idle';
            const pose=rat.swing>0?'jab':rat.kind==='boxer'&&guarded(rat)?guardUp:['signal','treat','build','cast','beam','field'].includes(state)?'speech':state==='lob'?'jab':state==='dash'?'charge':state==='windup'?'tense':state==='recover'?'crouch':mood;
            a.rat.pose(pose,time+rat.side*3+rat.x,dt,rat.swing>0?(rat.combo%2?-1:1):rat.side);
            if(a.belt || rat.kind==='boxer'){
                a.body.position.y=state==='slam'?.48*Math.sin(Math.PI*Math.min(1,rat.t/1.05)):0;
                a.body.rotation.z=state==='windup' && rat.feint && rat.t>.72?.2*Math.sin(rat.t*17):0;
            }
            if(a.belt){
                a.belt.visible=a.crown.visible=!rat.stripped;
                for(const plate of a.plates)plate.visible=rat.round<2;
            }
            const recoil = clamp(1-(time-a.shotAt)/.18,0,1);
            a.body.position.z = recoil*.06; a.body.rotation.x = rat.flash > 0 ? .28 : rat.swing>0 && rat.combo===0 ? .35 : 0;
            for (const id of ['popgun','rifle']) if (a.gear[id]) { a.gear[id].visible = rat.hp > 0; a.gear[id].rotation.x = recoil*.5; }
            if (a.gear.lid) { a.gear.lid.visible = rat.hp > 0; const open = state === 'aimOpen' || state === 'stunned' ? 1 : 0; a.spin = T.MathUtils.damp(a.spin,open,12,dt); a.gear.lid.position.x = -a.spin*.42; a.gear.lid.rotation.y = Math.PI-a.spin*.9; }
            a.gear.flag.visible = state === 'flag'; if (state === 'flag') { a.gear.flag.rotation.z = .35*Math.sin(time*13); a.gear.flag.getObjectByName('cloth').rotation.y = .5*Math.sin(time*17); }
            a.alert.visible = aiming; a.alert.position.set(rat.x+(aiming && rat.t<.3 && !still.matches?.065*Math.sin(time*62):0), (a.belt?2.12:a.outfit?.souvenir?1.62:rat.kind==='juggernaut'?1.45:rat.mod?1.4:1.02)+.04*Math.sin(time*18),rat.z);
            a.stars.visible = state === 'dizzy' || state === 'stunned'; a.stars.position.set(rat.x,a.outfit?.souvenir?1.35:.78,rat.z); a.stars.rotation.y = time*5;
            a.foot.visible = rat.hp > 0;
            // Dizzy rats that are about to come round blink.
            if (state === 'dizzy' && rat.t < 1) a.stars.visible = Math.sin(time*26) > 0;
            a.beam.visible = rat.kind === 'sniper' && state === 'aim';
            if (a.beam.visible) { const yaw = rat.lock ?? rat.yaw, dx = Math.sin(yaw), dz = Math.cos(yaw), hit = cast(rat,dx,dz,24,game.boxes), w = rat.lock ? .05 : .018; a.beam.position.set(rat.x+dx*.4,.36,rat.z+dz*.4); a.beam.rotation.y = yaw; a.beam.scale.set(w,w,Math.max(.1,(hit?.t ?? 24)-.4)); a.beam.material.opacity = rat.lock ? .95 : .4+.2*Math.sin(time*20); }
            if(state==='windup'){
                const dx=Math.sin(rat.lock),dz=Math.cos(rat.lock);
                const wall=cast(rat,dx,dz,rat.range,game.boxes,a.belt?.63:.32);
                a.beam.visible=true;a.beam.position.set(rat.x,.043,rat.z);a.beam.rotation.y=rat.lock;
                a.beam.scale.set(a.belt?1.5:.92,.018,(a.belt&&rat.round>0)||rat.kind==='juggernaut'?rat.range:wall?.t??rat.range);
                a.beam.material.opacity=rat.t<.28?.55:.26;
            }
            const mark = rat.kind === 'pouncer' && state === 'leap' ? rat.goal : null; a.ring.visible = !!mark; if (mark) { a.ring.position.set(mark.x,.04,mark.z); a.ring.scale.setScalar(.7+.5*rat.t); }
            if (rat.kind === 'pouncer' && state === 'aim') { a.ring.visible = true; a.ring.position.set(cat.x,.04,cat.z); a.ring.scale.setScalar(1.2+rat.t); a.ring.material.opacity = .35; } else a.ring.material.opacity = .85;
            if(['slam','punch','treat','signal'].includes(state)){
                a.ring.visible=true;a.ring.position.set(rat.x,.05,rat.z);
                a.ring.material.color.setHex(state==='treat'?0x68ffaa:state==='signal'?0xffce60:0xff5234);
                a.ring.scale.setScalar(state==='slam'?2.4:state==='punch'?(a.belt?2.15:1.45):.85);
            }
            if(['vanish','build','lob'].includes(state)){
                const p=state==='vanish'?rat:rat.site;
                a.ring.visible=true;a.ring.position.set(p.x,.048,p.z);
                a.ring.material.color.setHex(state==='vanish'?0xbba4fa:state==='build'?0xffb21a:0xff4222);
                a.ring.scale.setScalar(state==='lob'?2.05/.75:state==='build'?.58:.6+rat.t*.65);
            }
        }
    }

    // --- shots, bits and pickups --------------------------------------------------------
    // Every shot is one merged shape with its own colours, so a hundred of them are still one draw.
    const tint = (geo,color) => { const g = geo.index ? geo.toNonIndexed() : geo, c = new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n*3); for (let i=0;i<n;i++) c.toArray(a,i*3); g.setAttribute('color',new T.BufferAttribute(a,3)); for (const id of Object.keys(g.attributes)) if (!['position','normal','color'].includes(id)) g.deleteAttribute(id); return g; };
    const join = (...list) => mergeGeometries(list.map(([geo,color]) => tint(geo,color))), painted = (roughness,extra) => new T.MeshStandardMaterial({vertexColors:true,roughness,...extra}), lit = (extra) => new T.MeshBasicMaterial({vertexColors:true,...extra});
    const ring = (r,thick,x = 0,y = 0,z = 0) => new T.TorusGeometry(r,thick,7,22).rotateX(x).rotateY(y).rotateZ(z), wool = yarnBall(.17,paint.red); wool.updateMatrixWorld(true);
    const kinds = {
        pistol:[join([ring(.07,.014,Math.PI/2).scale(.72,1,1.5),0xf0573a],[ring(.05,.012,Math.PI/2).scale(.7,1,1.6).translate(0,.022,-.03),0xffc53a]),painted(.5,{emissive:0x5a1a0c})],
        shotgun:[join([corkGeometry(.05),0xd8a970],[ring(.051,.007).translate(0,0,.02),0x9e2a1c]),painted(.9,{emissive:0x3a2510})],
        launcher:[join([capGeometry(.135),0xd8372b],[new T.CylinderGeometry(.105,.105,.012,26).translate(0,.034,0),0xffe6a8],[new T.CylinderGeometry(.06,.06,.016,5).translate(0,.036,0),0xd8372b]),painted(.32,{metalness:.25,emissive:0x40100a})],
        water:[join([new T.SphereGeometry(.055,12,9).scale(1,1,1.2),0x8fe2ff],[new T.ConeGeometry(.052,.2,12).rotateX(-Math.PI/2).translate(0,0,-.12),0x54b8ee],[new T.SphereGeometry(.02,8,6).translate(.018,.034,.03),0xffffff]),lit({transparent:true,opacity:.85})],
        peas:[join([new T.SphereGeometry(.055,14,10),0x9ade4a],[new T.SphereGeometry(.018,8,6).translate(.018,.034,.022),0xf2ffd8]),painted(.3,{emissive:0x2c5a10})],
        yarn:[join(...wool.children.map((m,i) => [m.geometry.clone().applyMatrix4(m.matrixWorld),i%2 ? 0xe85a88 : 0xc93a68]),[new T.TorusGeometry(.2,.014,6,16,2).rotateY(Math.PI/2).translate(0,-.05,-.2),0xe85a88]),painted(.95,{emissive:0x3a0c1c})],
        ufo:[join([ring(.13,.02),0x63ffe0],[ring(.085,.014).translate(0,0,-.09),0xb58cff],[ring(.05,.01).translate(0,0,-.16),0x63ffe0],[new T.SphereGeometry(.04,10,8),0xf0fffb]),lit()],
        pea:[join([new T.SphereGeometry(.1,14,10),0xff7a2a],[new T.SphereGeometry(.05,10,8).translate(.02,.055,.02),0xffe9b0],[ring(.1,.012,Math.PI/2),0xc2401a]),lit()],
        hex:[join([new T.OctahedronGeometry(.13),0xd06bff],[new T.OctahedronGeometry(.07).rotateY(.7).translate(0,.04,0),0xffffff],[ring(.15,.014,Math.PI/2),0xff9af0]),lit()],
        nail:[join([new T.CylinderGeometry(.026,.026,.5,10).rotateX(Math.PI/2),0xffd8cc],[new T.ConeGeometry(.026,.12,10).rotateX(Math.PI/2).translate(0,0,.31),0xff6a4a],[new T.CylinderGeometry(.075,.075,.025,14).rotateX(Math.PI/2).translate(0,0,-.25),0xffb09a]),lit()]
    };
    // Tapered light behind every shot: how long, how wide and what colour.
    const TRAIL = {pistol:[.75,.05,0xff9a5a],shotgun:[.5,.045,0xffd9a0],launcher:[.8,.12,0xff7a4a],water:[.3,.05,0x5ec8ff],peas:[.6,.045,0xa8ff5a],yarn:[.6,.12,0xff8ab4],ufo:[1.5,.1,0x63ffe0],pea:[.5,.085,0xff6a2a],hex:[.6,.1,0xd06bff],nail:[2,.05,0xff4a3a],can:[.9,.3,0xff9a3a]};
    const streaks = new T.InstancedMesh((() => { const g = new T.BufferGeometry(), v = [], c = []; for (const flat of [0,1]) for (const k of [1,.42]) { const e = q => flat ? [0,q*k,0] : [q*k,0,0]; v.push(...e(1),...e(-1),0,0,-1); const b = k === 1 ? .5 : 1; c.push(b,b,b,b,b,b,0,0,0); } g.setAttribute('position',new T.Float32BufferAttribute(v,3)); g.setAttribute('color',new T.Float32BufferAttribute(c,3)); return g; })(),new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.75,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),220); streaks.frustumCulled = false; streaks.count = 0; scene.add(streaks); for (let i=0;i<220;i++) streaks.setColorAt(i,new T.Color());
    // Flashes and puffs always face the camera.
    const starMap = picture(128,128,(c,w) => { c.fillStyle = '#000'; c.fillRect(0,0,w,w); const g = c.createRadialGradient(64,64,2,64,64,62); g.addColorStop(0,'#fff'); g.addColorStop(.3,'#bbb'); g.addColorStop(1,'#000'); c.fillStyle = g; c.beginPath(); for (let i=0;i<16;i++) { const a = i*TAU/16, l = i%2 ? 20 : i%4 ? 46 : 63; c.lineTo(64+Math.cos(a)*l,64+Math.sin(a)*l); } c.fill(); });
    const smokeMap = picture(96,96,(c,w) => { const g = c.createRadialGradient(48,48,2,48,48,46); g.addColorStop(0,'rgba(255,255,255,.8)'); g.addColorStop(.5,'rgba(255,255,255,.35)'); g.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0,0,w,w); });
    const sprites = (n,options) => Array.from({length:n},() => { const o = new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false,...options})); o.visible = false; o.life = 9; scene.add(o); return o; });
    const flares = sprites(18,{map:starMap,blending:T.AdditiveBlending}), puffs = sprites(26,{map:smokeMap}); let flare = 0, puff = 0;
    function pop(x,y,z,color,size,len = .12) { const o = flares[flare++%flares.length]; o.position.set(x,y,z); o.material.color.setHex(color); o.material.rotation = Math.random()*TAU; Object.assign(o,{life:0,len,size,visible:true}); }
    function smoke(x,y,z,color = 0x6a625c,size = .5,len = .9) { const o = puffs[puff++%puffs.length]; o.position.set(x,y,z); o.material.color.setHex(color); Object.assign(o,{life:0,len,size,visible:true}); }
    // Static fur jumps from rat to rat.
    const bolts = Array.from({length:6},() => { const o = mesh(scene,new T.BufferGeometry(),additive(0x8ffff0,1,{side:T.DoubleSide}),0,0,0,false); o.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(9*2*3),3)); o.geometry.setIndex(Array.from({length:8},(_,i) => [i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2]).flat()); o.frustumCulled = false; o.visible = false; o.life = 1; return o; }); let bolt = 0;
    function zap(a,b) { const o = bolts[bolt++%6], p = o.geometry.attributes.position; for (let i=0;i<9;i++) { const u = i/8, k = Math.sin(u*Math.PI)*.2, x = a.x+(b.x-a.x)*u+(Math.random()-.5)*k, y = .5+(Math.random()-.5)*k*2, z = a.z+(b.z-a.z)*u+(Math.random()-.5)*k; p.setXYZ(i*2,x,y+.035,z); p.setXYZ(i*2+1,x,y-.035,z); } p.needsUpdate = true; o.life = 0; o.visible = true; }
    const batches = {}, dummy = new T.Object3D(), bits = [];
    for (const [id,[geo,mat]] of Object.entries(kinds)) { const m = new T.InstancedMesh(geo,mat,96); m.frustumCulled = false; m.count = 0; scene.add(m); batches[id] = m; }
    const halos = new T.InstancedMesh(new T.RingGeometry(.12,.2,18).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xff6a30,transparent:true,opacity:.55,depthWrite:false}),96); halos.frustumCulled = false; scene.add(halos);
    const cans = Array.from({length:3},() => { const g = new T.Group(), c = cover('tin',.9,.9,0); c.scale.setScalar(.62); c.position.y = -.27; g.add(c); g.visible = false; scene.add(g); return g; });
    const crumbs = new T.InstancedMesh(new T.IcosahedronGeometry(.032),plain(0xffffff,.8),160); crumbs.frustumCulled = false; crumbs.count = 0; scene.add(crumbs); for (let i=0;i<160;i++) crumbs.setColorAt(i,new T.Color());
    const spray = (p,n,color,power = 2.2,y = .4) => { for (let i=0;i<n && bits.length<160;i++) { const a = Math.random()*TAU, s = power*(.4+Math.random()*.8); bits.push({x:p.x,y,z:p.z,vx:Math.cos(a)*s,vy:1.2+Math.random()*2.2,vz:Math.sin(a)*s,t:.55+Math.random()*.4,c:new T.Color(color)}); } };
    const blastRing = mesh(scene,new T.RingGeometry(.86,1,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffb347,transparent:true,depthWrite:false}),0,.05,0,false); let blast = 9, blastSize = 1;
    const pickups = Array.from({length:14},() => { const g = new T.Group(), a = ammoTin(), h = mesh(g,heart(),paint.red); g.add(a); g.visible = false; const halo = mesh(g,new T.RingGeometry(.3,.36,28).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffe07a,transparent:true,opacity:.7,depthWrite:false}),0,.03,0,false); scene.add(g); return {g,a,h,halo}; });
    function missiles(dt) {
        const count = {}; let halo = 0, can = 0, tail = 0; const hue = new T.Color();
        for (const s of game.shots) {
            if (s.kind === 'can') { const g = cans[can++]; if (g) { g.visible = true; g.position.set(s.x,.45,s.z); g.rotation.set(time*7,Math.atan2(s.dx,s.dz),0,'YXZ'); } }
            else {
                const m = batches[s.kind], n = count[s.kind] ?? 0; if (n >= 96) continue; count[s.kind] = n+1;
                dummy.position.set(s.x,s.mine ? .38 : .4,s.z); dummy.rotation.set(0,Math.atan2(s.dx,s.dz),0); if (s.kind === 'launcher') { dummy.rotateX(.25); dummy.rotateY(time*20); } else if (s.kind === 'yarn') { dummy.position.y += .5*Math.sin(Math.PI*clamp(s.left/6.5,0,1)); dummy.rotateX(time*9); } else if (s.kind === 'pistol') dummy.rotateZ(time*16+s.x); else if (s.kind === 'shotgun') dummy.rotateX(time*14+s.dx*9); else if (s.kind === 'ufo') dummy.rotateZ(time*9); const pulse = ['pea','hex'].includes(s.kind) ? 1+.12*Math.sin(time*24) : 1; dummy.scale.setScalar((s.mine && ['pea','hex'].includes(s.kind) ? 1.4 : 1)*(s.lucky ? 1.7 : 1)*pulse); dummy.updateMatrix(); m.setMatrixAt(n,dummy.matrix);
            }
            if (tail < 220) { const [long,wide,color] = TRAIL[s.kind]; dummy.position.set(s.x,s.kind === 'yarn' ? .42+.5*Math.sin(Math.PI*clamp(s.left/6.5,0,1)) : .42,s.z); dummy.rotation.set(0,Math.atan2(s.dx,s.dz),0); dummy.scale.set(wide*(s.lucky ? 1.8 : 1),wide,long); dummy.updateMatrix(); streaks.setMatrixAt(tail,dummy.matrix); streaks.setColorAt(tail++,hue.setHex(s.lucky ? 0xffe14f : color)); }
            if (!s.mine && halo < 96) { dummy.position.set(s.x,.035,s.z); dummy.rotation.set(0,0,0); dummy.scale.setScalar(s.kind === 'can' ? 2.6 : 1); dummy.updateMatrix(); halos.setMatrixAt(halo++,dummy.matrix); }
        }
        for (const [id,m] of Object.entries(batches)) { m.count = count[id] ?? 0; m.instanceMatrix.needsUpdate = true; } halos.count = halo; halos.instanceMatrix.needsUpdate = true;
        for (let i=can;i<cans.length;i++) cans[i].visible = false;
        streaks.count = tail; streaks.instanceMatrix.needsUpdate = true; streaks.instanceColor.needsUpdate = true;
        for (const o of flares) if (o.visible) { const u = (o.life += dt)/o.len; o.visible = u < 1; o.scale.setScalar(o.size*(.55+.6*u)); o.material.opacity = 1-u*u; }
        for (const o of puffs) if (o.visible) { const u = (o.life += dt)/o.len; o.visible = u < 1; o.scale.setScalar(o.size*(.4+u)); o.position.y += dt*.7; o.material.opacity = .55*(1-u); }
        for (const o of bolts) if (o.visible) { o.life += dt; o.visible = o.life < .16; o.material.opacity = 1-o.life/.18; }
        for (let i=bits.length-1;i>=0;i--) { const b = bits[i]; b.t -= dt; if (b.t <= 0) { bits.splice(i,1); continue; } b.vy -= 9*dt; b.x += b.vx*dt; b.y = Math.max(.03,b.y+b.vy*dt); b.z += b.vz*dt; }
        crumbs.count = bits.length; bits.forEach((b,i) => { dummy.position.set(b.x,b.y,b.z); dummy.rotation.set(b.t*14,b.t*9,0); dummy.scale.setScalar(Math.min(1,b.t*4)); dummy.updateMatrix(); crumbs.setMatrixAt(i,dummy.matrix); crumbs.setColorAt(i,b.c); }); crumbs.instanceMatrix.needsUpdate = true; crumbs.instanceColor.needsUpdate = true;
        blast += dt; blastRing.visible = blast < .4; if (blastRing.visible) { blastRing.scale.setScalar(blastSize*(.2+.8*Math.sqrt(blast/.4))); blastRing.material.opacity = 1-blast/.4; }
        pickups.forEach(({g,a,h,halo},i) => { const d = game.drops[i]; g.visible = !!d; if (!d) return; g.position.set(d.x,0,d.z); a.visible = d.kind === 'ammo'; h.visible = d.kind === 'heart'; const y = .14+.05*Math.sin(time*3+i); a.position.y = y; h.position.y = y+.3; a.rotation.y = h.rotation.y = time*1.8; halo.material.color.setHex(d.kind === 'heart' ? 0xff8a7a : 0xffe07a); });
    }

    // --- the cat's weapon --------------------------------------------------------------------
    const holster = new T.Group(), guns = {}; scene.add(holster);
    for (const [id,make] of Object.entries(WEAPON_MODELS)) { guns[id] = make(); guns[id].visible = false; holster.add(guns[id]); }
    const spare = {}; for (const [id,make] of Object.entries(WEAPON_MODELS)) { const g = make(); g.position.set(.02,.375,0); g.rotation.set(0,1.1,-1.35); g.visible = false; rest.add(g); spare[id] = g; }
    // A leather harness carries the gun at the cat's side, clear of its head and whatever it wears.
    const harness = new T.Group(), leather = plain(0x5a3420,.8); scene.add(harness);
    for (const z of [-.02,.085]) { const band = mesh(harness,new T.TorusGeometry(.122,.011,8,36),leather,0,.18,z); band.scale.set(1,1.06,1.9); mesh(harness,new T.BoxGeometry(.03,.034,.03),paint.brass,-.03,.308,z,false); }
    mesh(harness,new T.BoxGeometry(.03,.1,.17),leather,-.128,.2,.033);
    let kick = 0, muzzle = 0, flareDue = false, grab = 1; const from = new T.Vector3(), turned = new T.Quaternion(), held = new T.Quaternion();
    function arm(dt,cat,yaw,show) {
        kick = Math.max(0,kick-dt*7); muzzle = Math.max(0,muzzle-dt*9); holster.visible = show;
        for (const [id,g] of Object.entries(guns)) g.visible = id === game.gun.id;
        const s = Math.sin(yaw), c = Math.cos(yaw); holster.position.set(cat.x+s*(.12-kick*.07)-c*GRIP,cat.y+.175,cat.z+c*(.12-kick*.07)+s*GRIP); holster.rotation.set(game.reload > 0 ? -.7*Math.sin(Math.min(1,game.reload/game.reloadTime)*Math.PI) : -kick*.22,yaw,0,'YXZ'); holster.scale.setScalar(1.05); harness.visible = show && grab > .8; harness.position.set(cat.x,cat.y,cat.z); harness.rotation.y = yaw;
// It is lifted off the crate in an arc around the cat's head, and only then hangs in the harness.
        if (grab < 1) { const g = spare[game.starter], u = smoothstep(grab,0,1); g.getWorldPosition(from); g.getWorldQuaternion(turned); held.copy(holster.quaternion); holster.quaternion.copy(turned).slerp(held,u); holster.position.lerpVectors(from,holster.position.clone(),u); const out = Math.sin(u*Math.PI); holster.position.x -= c*.3*out; holster.position.z += s*.3*out; holster.position.y += .05*out; }
        flash.intensity = muzzle*9; flash.position.set(cat.x+s*.6,.6,cat.z+c*.6);
        const ball = guns.yarn.getObjectByName('ball'); ball.visible = game.gun.mag > 0; guns.shotgun.traverse(o => { if (o.name === 'cork') o.visible = game.gun.mag > 0 && kick < .3; });
        if (flareDue) { flareDue = false; const g = guns[game.gun.id], q = .05+g.muzzle*1.05; pop(cat.x+s*(q+.08)-c*GRIP,cat.y+.27,cat.z+c*(q+.08)+s*GRIP,g.hot,game.gun.id === 'water' ? .2 : game.gun.id === 'peas' ? .32 : .55,.07); if (['shotgun','launcher'].includes(game.gun.id)) for (let i=0;i<2;i++) smoke(cat.x+s*(q+.1*i),cat.y+.5,cat.z+c*(q+.1*i),0xcfc4b4,.34,.45); flash.color.setHex(g.hot); }
    }

    // --- the Sardine Tank -------------------------------------------------------------------------
    const tank = sardineTank(); tank.root.visible = false; scene.add(tank.root);
    const lane = mesh(scene,new T.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(0,0,.5),new T.MeshBasicMaterial({color:0xff4a2a,transparent:true,opacity:.3,depthWrite:false}),0,.03,0,false); lane.visible = false;
    let shake = 0, rolled = 0, struck = 0, fume = 0; const loose = [];
    function armour(dt) {
        const o = game.tank; tank.root.visible = !!o; lane.visible = false; if (driver && !filmCrew) driver.root.visible = false;
        for (let i=loose.length-1;i>=0;i--) { const w = loose[i]; w.t -= dt; w.vy -= 11*dt; const {position} = w.o; position.x = clamp(position.x+w.vx*dt,-HX+.3,HX-.3); position.z = clamp(position.z+w.vz*dt,-HZ+.3,HZ-.3); position.y += w.vy*dt; if (position.y < .34) { position.y = .34; w.vy = Math.abs(w.vy)*.45; w.vx *= .8; w.vz *= .8; } w.o.rotation.x += dt*9; w.o.scale.setScalar(Math.min(1,w.t*3)); if (w.t <= 0) { w.o.removeFromParent(); loose.splice(i,1); } }
        if (!o) return;
        // Exhaust when it works, black smoke when it does not, and a key that never stops turning.
        const s = Math.sin(o.yaw), c = Math.cos(o.yaw), busy = o.state === 'rev' || o.state === 'charge' || o.state === 'arrive';
        if ((fume -= dt) <= 0 && o.part < 3) { fume = busy ? .07 : o.part ? .16 : .4; const side = Math.random() < .5 ? -.5 : .5; smoke(o.x+c*side-s*1,1.55,o.z-s*side-c*1,o.part > 1 ? 0x2c2624 : o.part ? 0x554c46 : 0xa89c8c,.4+.22*o.part,1); if (o.part && Math.random() < .3) { spray({x:o.x+(Math.random()-.5),z:o.z+(Math.random()-.5)},2,0xffd36a,1.6,1.1); } }
        tank.crank.rotation.z += dt*(busy ? 16 : o.state === 'crash' ? .6 : 3); tank.flag.rotation.y = .35*Math.sin(time*6);
        struck = Math.max(0,struck-dt*7); tank.hull.emissive.setHex(0xffb060); tank.hull.emissiveIntensity = struck*.7; tank.hull.color.setHex([0xc3c8cc,0xa9a49e,0x8b827b,0x8b827b][o.part]);
        rolled += (o.state === 'charge' ? 14 : o.state === 'arrive' ? 5 : o.state === 'back' ? -2 : 0)*dt; const rev = o.state === 'rev' ? .03*Math.sin(time*60) : 0, bump = still.matches ? 0 : rev;
        tank.root.position.set(o.x+bump,0,o.z); tank.root.rotation.y = o.yaw; tank.turret.rotation.y = o.turret-o.yaw;
        const flat = o.wheels.filter(hp => hp <= 0).length; tank.body.position.y = T.MathUtils.damp(tank.body.position.y,-.045*flat,6,dt); tank.body.rotation.z = o.state === 'crash' ? .03*Math.sin(time*9) : 0; tank.body.rotation.x = T.MathUtils.damp(tank.body.rotation.x,o.state === 'rev' ? -.09 : o.state === 'charge' ? .05 : o.state === 'crash' ? .06 : 0,9,dt);
        for (const m of tank.beams) m.opacity = T.MathUtils.damp(m.opacity,o.part > 2 ? 0 : o.state === 'crash' ? .03 : busy ? .16 : .07,8,dt);
        tank.wheels.forEach(({group,hub},i) => { group.rotation.x = rolled; group.visible = o.wheels[i] > 0; hub.emissive.setHex(0xffc21e); hub.emissiveIntensity = o.part === 0 && o.state === 'crash' ? .7+.5*Math.sin(time*11) : 0; });
        tank.muzzle.emissiveIntensity = o.part === 1 ? o.glow*1.6 : 0; tank.barrel.visible = o.part < 2; tank.barrel.scale.setScalar(1+o.glow*.12);
        tank.hatch.rotation.x = -(o.part >= 2 ? o.hatch : 0)*1.75;
        for (const g of tank.lamps) g.emissiveIntensity = o.state === 'rev' || o.state === 'charge' ? 4 : 1.4;
        if (o.state === 'rev' || o.state === 'charge') { const hit = cast(o,Math.sin(o.yaw),Math.cos(o.yaw),20,game.boxes,1); lane.visible = true; lane.position.set(o.x,.03,o.z); lane.rotation.y = o.yaw; lane.scale.set(1.9,1,hit?.t ?? 18); lane.material.opacity = .16+.14*Math.sin(time*16); lane.material.color.setHex(0xff4a2a); }
        if (o.part === 1 && o.state === 'load') { const hit = cast(o,Math.sin(o.turret),Math.cos(o.turret),20,game.boxes); lane.visible = true; lane.position.set(o.x,.03,o.z); lane.rotation.y = o.turret; lane.scale.set(.5,1,hit?.t ?? 18); lane.material.opacity = .15+.4*o.glow; }
        if (driver && !filmCrew && o.part >= 2 && o.part < 3) { driver.root.visible = o.hatch > .1; driver.root.scale.setScalar(1); driver.root.position.set(o.x,.78+.34*o.hatch+tank.body.position.y,o.z); driver.root.rotation.y = o.turret+Math.PI; driver.rat.pose(o.driver <= 0 ? 'dizzy' : 'speech',time,dt); }
    }
        // The hat somebody comes back for.
    const cap = GEAR.peak(); cap.scale.setScalar(1.6); cap.visible = false; scene.add(cap);

    function react(e) {
        const {type} = e;
        if (type === 'crate') { spray(e,18,0xb88350,3.4,.3); for (let i=0;i<3;i++) smoke(e.x+(Math.random()-.5),.3,e.z+(Math.random()-.5),0xb79c78,.9,.7); shake = Math.max(shake,.55); }
        else if (type === 'smash') { spray(e,34,0xc4261f,4,.9); spray(e,12,0xf3c64a,3.6,.9); pop(e.x,.8,e.z,0xffd36a,2.2,.2); for (let i=0;i<4;i++) smoke(e.x+(Math.random()-.5)*1.4,.5,e.z+(Math.random()-.5)*1.4,0x9c8468,1.1,.9); shake = .8; }
        else if (type === 'roll') shake = Math.max(shake,.4);
        else if (type === 'snap') { spray(e,9,0xc79260,2.8,.2); pop(e.x,.25,e.z,0xfff0c8,.9,.1); }
        else if (type === 'slip') spray(e,12,0x9fdcf5,2.4,.1);
        else if (type === 'fire') { kick = 1; muzzle = e.gun === 'water' ? 0 : 1; flareDue = true; }
        else if(type==='impact'||type==='armor'){
            shake=1; spray(e,24,0xd39250,4,.65);smoke(e.x,.35,e.z,0xbaa48a,1.5,.7);
        }
        else if(type==='aid'){zap(e,e.to);pop(e.to.x,.7,e.to.z,0x57ffa5,1);}
        else if (type === 'petals') pop(e.x,.5,e.z,0xf681ac,1.6,.22);
        else if(type==='mist') smoke(e.x,.25,e.z,0x615969,.54,.46);
        else if(type==='staticFlash') spray(e,7,0x77eaff,1.8,.5);
        else if(type==='discharge') {
            for(let i=0;i<6;i++) zap(e,{x:e.x+Math.sin(i*TAU/6)*e.radius,z:e.z+Math.cos(i*TAU/6)*e.radius});
            pop(e.x,.4,e.z,0x8ffff0,1.4);
        }
        else if (type === 'zap') { zap(e,e.to); pop(e.to.x,.5,e.to.z,0x8ffff0,.8); }
        else if (type === 'tangle') { blast = 0; blastSize = e.radius; blastRing.position.set(e.x,.05,e.z); spray(e,22,0xe85a88,3); pop(e.x,.4,e.z,0xffb3cf,1.3,.2); }
        else if (type === 'spare') { blast = 0; blastSize = 4; blastRing.position.set(e.x,.05,e.z); pop(e.x,.5,e.z,0xffe9a0,3,.4); shake = 1; }
        else if (type === 'bump') { spray(e,8,0xfff0c4,3,.5); pop(e.x,.4,e.z,0xffe9a0,.8); }
        else if (type === 'sigil') { pop(e.x,.7,e.z,0x7dffa0,2.4,.3); spray(e,10,0x9dffb6,1.6,.2); }
        else if (type === 'sealed') { spray(e,26,0xc8ffd6,3.6,.7); pop(e.x,.7,e.z,0xeafff0,2.6,.24); shake = Math.max(shake,.45); }
        else if (type === 'summoned') { for (let i=0;i<5;i++) smoke(e.x+(Math.random()-.5)*.9,.4,e.z+(Math.random()-.5)*.9,0x6fae84,1,.9); pop(e.x,.6,e.z,0x7dffa0,3,.3); }
        else if (type === 'nodeHit') { spray(e,4,0xeafff0,2,.7); pop(e.x,.65,e.z,0xffffff,.55,.1); }
        else if (type === 'relay') { spray(e,30,0x6ff0ff,4,.9); for (let i=0;i<4;i++) smoke(e.x+(Math.random()-.5)*.6,.9,e.z+(Math.random()-.5)*.6,0x555b60,1,1.1); pop(e.x,1,e.z,0xffffff,2.6,.22); shake = 1; }
        else if (type === 'unshielded') { spray(e,34,0x9ff6ff,4.4,.9); pop(e.x,.8,e.z,0x9ff6ff,4,.32); blast = 0; blastSize = 3; blastRing.position.set(e.x,.05,e.z); shake = 1; }
        else if (type === 'beam' && e.phase === 'sweep') { pop(e.x,1.1,e.z,0x9ff6ff,3,.25); shake = Math.max(shake,.4); }
        else if (type === 'field') pop(e.x,.55,e.z,0xb58cff,2.4,.4);
        else if (type === 'swallow') pop(e.x,.55,e.z,0xd8b8ff,.7,.12);
        else if (type === 'ratFire') { const a = actors.find(o => o.busy === e.rat); if (a) a.shotAt = time; }
        else if (type === 'hit') { spray(e,4,0xf6e3b4); pop(e.x,.45,e.z,0xfff0c8,.5,.1); }
        else if (type === 'down') { spray(e,12,0xffe14f,2.6,.6); pop(e.x,.5,e.z,0xffd24a,1.2,.18); }
        else if (type === 'shake') { spray(e,14,0xe0a04a,2.8,.6); fx.spawnYardSmoke({x:e.x,y:0,z:e.z}); }
        else if (type === 'smoke' || type === 'drop') fx.spawnYardSmoke({x:e.x,y:0,z:e.z});
        else if (type === 'spark') { const [,,color] = TRAIL[e.kind]; spray(e,3,e.kind === 'shotgun' ? 0xc99a63 : color,1.4); if (e.kind !== 'water') pop(e.x,.42,e.z,color,.32,.09); }
        else if (type === 'wake') { spray(e,8,0xffe14f,1.8,.7); pop(e.x,.7,e.z,0xff8a4a,.9,.16); }
        else if (type === 'reflect') { spray(e,9,0xffc45e,3.4,.45); pop(e.x,.45,e.z,0xfff3c4,.85,.14); }
        else if (type === 'clang' || type === 'bounce') { spray(e,3,0xfff3c4,2,.45); pop(e.x,.45,e.z,0xfff3c4,.4,.08); }
        else if (type === 'blast') { blast = 0; blastSize = e.radius; blastRing.position.set(e.x,.05,e.z); spray(e,18,0xffa040,3.4); pop(e.x,.5,e.z,0xffb347,e.radius*1.7,.2); for (let i=0;i<4;i++) smoke(e.x+(Math.random()-.5)*e.radius,.4,e.z+(Math.random()-.5)*e.radius,0x8a6a50,1,.8); shake = Math.max(shake,.6); }
        else if (type === 'crash') { spray(e,26,0xd9c8a8,4,.7); fx.spawnYardSmoke({x:e.x,y:0,z:e.z}); shake = 1; }
        else if (type === 'wheel') { spray(e,20,0x2a2628,3.6,.4); pop(e.x,.5,e.z,0xffc14a,1.6,.2); shake = .6; const lost = tank.wheels[e.i].group.clone(), o = game.tank, a = Math.atan2(e.x-o.x,e.z-o.z); lost.position.set(e.x,.4,e.z); lost.rotation.set(0,o.yaw,0); scene.add(lost); loose.push({o:lost,vx:Math.sin(a)*3.4,vy:4.4,vz:Math.cos(a)*3.4,t:2.6}); } else if (type === 'part') { spray(e,30,0xffc14a,4,.9); shake = 1; for (let i=0;i<5;i++) { const a = i*TAU/5; pop(e.x+Math.sin(a)*.7,.6+.3*(i%2),e.z+Math.cos(a)*.7,i%2 ? 0xffe9a0 : 0xff8a3a,1.9,.18+.06*i); smoke(e.x+Math.sin(a)*.6,.9,e.z+Math.cos(a)*.6,0x5a5048,1.3,1.3); } }
        else if (type === 'cannon') { const o = game.tank; pop(o.x+Math.sin(o.turret)*1.7,1.15,o.z+Math.cos(o.turret)*1.7,0xffa040,2,.16); for (let i=0;i<4;i++) smoke(o.x+Math.sin(o.turret)*(1.6+.2*i),1.15,o.z+Math.cos(o.turret)*(1.6+.2*i),0xbfb2a0,.9,.8); shake = Math.max(shake,.4); }
        else if (type === 'tankHit') { spray(e,5,0xffd36a,2.2,.6); pop(e.x,.7,e.z,0xffd36a,.8,.1); struck = 1; } else if (type === 'hurt') shake = Math.max(shake,.5);
    }
    /**
     * Draw everything in the burrow once, a little at a time and very small, while the curtain is still down.
     * Rats, shots, smoke and the other rooms are hidden at first, and a graphics card prepares a thing only when it is drawn.
     */
    async function warm(renderer,camera,player,pause) {
        const {container} = player, home = container.parent, view = renderer.getViewport(new T.Vector4()), kept = new Map(), size = renderer.getPixelRatio();
        const keep = (o,...keys) => { if (!kept.has(o)) kept.set(o,keys.map(k => [k,o[k]])); };
        const puff = fx.sample(), parts = scene.children.filter(o => !o.isLight);
        scene.traverse(o => { if (o.isLight) return; keep(o,'visible','frustumCulled',...(o.isInstancedMesh ? ['count'] : [])); o.frustumCulled = false; if (o.isInstancedMesh) o.count = Math.max(1,o.count); });
        for (const o of parts) { o.visible = false; for (const c of o.children) c.traverse(q => { if (!q.isLight) q.visible = true; }); }
        // Large groups are drawn piece by piece.
        const jobs = parts.flatMap(o => { const list = []; o.traverse(q => { if (q.isMesh) list.push(q); }); return list.length < 60 ? [[o]] : o.children.map(c => [o,c]); });
        const draw = () => { renderer.setViewport(0,0,16/size,16/size); renderer.render(scene,camera); renderer.setViewport(view); };
        let since = performance.now();
        for (const [o,only] of jobs) {
            o.visible = true; if (only) for (const c of o.children) c.visible = c === only;
            draw(); o.visible = false;
            if (performance.now()-since > 24) { await pause(); since = performance.now(); }
        }
        const shown = container.visible; container.visible = true; scene.add(container); draw(); container.visible = shown; if (home) home.add(container); else container.removeFromParent();
        for (const [o,list] of kept) for (const [k,v] of list) o[k] = v;
        puff();
    }
    let canvas = null;
    /** Take a picture of the player's own cat for the cardboard targets. */
    function portrait(renderer,player) {
        const target = canvas ??= new T.WebGLRenderTarget(384,480,{samples:4}), studio = new T.Scene(), eye = new T.PerspectiveCamera(30,.8,.05,10), {container} = player, home = container.parent;
        const position = container.position.clone(), rotation = container.rotation.clone(), shown = container.visible;
        studio.add(new T.HemisphereLight(0xffffff,0xbbaa99,3.6)); const sun = new T.DirectionalLight(0xffffff,1.6); sun.position.set(1,2,3); studio.add(sun);
        studio.add(container); container.position.set(0,0,0); container.rotation.set(0,0,0); container.visible = true; eye.position.set(0,.4,1.2); eye.lookAt(0,.3,0);
        const old = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), color = renderer.getClearColor(new T.Color());
        renderer.setRenderTarget(target); renderer.setClearColor(0,0); renderer.clear(); renderer.render(studio,eye); renderer.setRenderTarget(old); renderer.setClearColor(color,alpha);
        container.position.copy(position); container.rotation.copy(rotation); container.visible = shown; (home ?? scene).add(container);
        if (photo) return;
        photo = plain(0xffffff,.9,{map:target.texture,transparent:true,polygonOffset:true,polygonOffsetFactor:-2});
        for (const o of [...sets.range.extra.children]) if (o.name === 'cutout') { const c = cutout(photo); c.name = 'cutout'; c.position.copy(o.position); o.removeFromParent(); sets.range.extra.add(c); }
    }
    /** Refurnish the burrow for the room the rules are in. */
    function furnish() {
        room = game.room; for (const a of actors) release(a);
        for (const [name,set] of Object.entries(sets)) { set.group.visible = name === room; if (name !== room) continue; set.pieces.forEach((o,i) => { const b = game.boxes.find(q => q.i === i); o.visible = !!b; if (b) o.position.set(b.x,0,b.z); }); }
        const [lamp,sky] = THEME[room]; for (const l of lamps) l.color.setHex(lamp); ambient.color.setHex(sky); pools.color.setHex(lamp); shine.color.setHex(lamp);
        crack.visible = rest.visible = room === 'range'; back.visible = !crack.visible;
        for (const {group} of Object.values(sides)) group.visible = false;
        const [id,right] = NEIGHBOURS[room] ?? []; neon = id ? 6 : 0;
        if (id) { const x = right ? 5 : -5, {group} = sides[id]; group.visible = true; group.position.set(x,0,-HZ+.05); for (const l of accents) { l.color.setHex(HUE[id]); l.position.set(x,1.3,-HZ+1.1); } }
        for (const w of loose) w.o.removeFromParent(); loose.length = 0;
        doors.forEach((d,i) => { const at = game.doors[i]; d.group.visible = !!at; d.bars.position.y = 0; if (!at) return; d.group.position.x = at.x; const next = game.stage+1; paintSign(d.sign,at.elite ? 'ratshot.door.elite' : next === BOSS ? 'ratshot.room.'+game.bossRoom : 'ratshot.room.'+game.route[next-1],...(at.elite ? ['#a5281f','#ffe9b8'] : [])); });
        bits.length = 0; tank.body.position.y = 0; filmCrew = false; for (const c of crew) c.root.visible = false;
    }
    const hazards = createHazards(scene,game); let resting = false, gloom = 0, sky = null;
    // Reuse the same floor markers for the maximum number of concurrent effects.
    function marker(geometry,color,opacity) {
        const mesh = new T.Mesh(geometry,new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:T.DoubleSide}));
        mesh.rotation.x=-Math.PI/2; mesh.visible=false; scene.add(mesh);
        return mesh;
    }
    const vortexes = Array.from({length:4},()=>({
        core:marker(new T.CircleGeometry(.6,32),0x10071c,.95),
        rim:marker(new T.RingGeometry(.58,.7,32),0xbf7bff,.9),
        spiral:marker(new T.RingGeometry(1.2,1.27,32,1,0,4.7),0xe1c7ff,.85)
    }));
    const tracks = Array.from({length:3},()=>marker(new T.PlaneGeometry(1,1),0xffb647,.6));
    const aura = marker(new T.RingGeometry(.53,.6,32),0xffcd55,.85);
    function evolvedEffects(cat) {
        vortexes.forEach(({core,rim,spiral},i)=>{
            const w=game.wells[i];
            core.visible=rim.visible=spiral.visible=!!w;
            if (!w) return;
            for (const m of [core,rim,spiral]) m.position.set(w.x,.04,w.z);
            spiral.rotation.z=time*7;
            spiral.scale.setScalar(.7+w.life);
        });
        tracks.forEach((mesh,i)=>{
            const p=game.trails[i]; mesh.visible=!!p;
            if (!p) return;
            mesh.position.set(p.x+p.dx*p.length/2,.045,p.z+p.dz*p.length/2);
            mesh.rotation.z=-Math.atan2(p.dx,p.dz);
            mesh.scale.set(.72,p.length,1); mesh.material.opacity=p.life*.5;
        });
        aura.visible=!!(game.royal||game.ghost||game.freeze);
        if (aura.visible) {
            aura.position.set(cat.x,.055,cat.z);
            aura.material.color.setHex(game.ghost ? 0xbca5ff : game.royal ? 0xffc343 : 0x97edff);
            aura.scale.setScalar(1+.12*Math.sin(time*8));
        }
    }
    function draw(dt,cat,yaw,armed = true) {
        evolvedEffects(cat);ringside();drawDevices();bossplay(still.matches ? 0 : time);
        if(!game.champion) sets[game.room].pieces.forEach((piece,i)=>{
            if(piece.visible && !game.boxes.some(b=>b.i===i)) piece.visible=false;
        });
        time += dt; shake = Math.max(0,shake-dt*3);
        near.position.set(cat.x,1.5,cat.z); soldiers(dt,cat); missiles(dt); arm(dt,cat,yaw,armed); armour(dt); fx.update(dt);
        for (const {group,tick} of Object.values(sides)) if (group.visible) tick(still.matches ? 0 : time);
        for (const [id,g] of Object.entries(spare)) g.visible = resting && id === game.starter; motes.position.y = still.matches ? 0 : .12*Math.sin(time*.4); motes.rotation.y = still.matches ? 0 : .03*Math.sin(time*.13);
        hazards(time); if (!still.matches) sets[room]?.play?.(time);
        // Lights out: only the cat's own circle, the red marks and the shots stay bright.
        gloom = game.darkness ? T.MathUtils.damp(gloom,game.darkness,14,dt) : Math.max(0,gloom-dt*5); const lit = 1-.94*gloom; sky ??= [ambient.intensity,key.intensity,edge.intensity,pools.opacity,shine.opacity]; ambient.intensity = sky[0]*(1-.86*gloom); key.intensity = sky[1]*(1-.95*gloom); edge.intensity = sky[2]*(1-.5*gloom); pools.opacity = sky[3]*lit; shine.opacity = sky[4]*lit; for (const l of accents) l.intensity = neon*(1-.5*gloom); glass.color.setHex(0xffcf61).multiplyScalar(1-.85*gloom);
        lamps.forEach((l,i) => { l.intensity = 17*lit*(still.matches ? 1 : 1+.05*Math.sin(time*8.7+i*17)); });
        doors.forEach(d => { if (!d.group.visible) return; const open = game.phase === 'open'; d.bars.position.y = T.MathUtils.damp(d.bars.position.y,open ? 1.5 : 0,4,dt); d.bars.visible = d.bars.position.y < 1.4; d.glow.material.opacity = T.MathUtils.damp(d.glow.material.opacity,open ? .22+.08*Math.sin(time*4) : 0,6,dt); });
    }
    return {scene,trophy,award,ready:loaded,warm,arm:true,cap,furnish,draw,react,portrait,fx,spray,tank,actors,
        get library() { return library; }, get time() { return time; }, get shake() { return still.matches ? 0 : shake; }, get crew() { return crew; }, get driver() { return driver; },
        set filming(on) { filmCrew = on; }, set flash(v) { muzzle = v; }, holster,pop,smoke,set grab(u) { grab = u; },set resting(on) { resting = on; },
        cutouts:() => sets.range.extra.children.filter(o => o.name === 'cutout'), actorOf, release};
}
