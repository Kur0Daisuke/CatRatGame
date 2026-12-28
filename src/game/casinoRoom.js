import {ownerMap} from './royalCrest.js';
import {shadowRes} from '../core/graphics.js';
import * as T from 'three';
import {textured} from '../systems/surfaces.js';
import {Kit,dice} from './heistProps.js';
import {ringLight} from './ringLight.js';
import {hatModels} from './hatModels.js';
import {carpetMap,clothMap,fishbone,leatherMap,neonMap,paint,paw,reelMap,SERIF,TAU,wallpaperMap,posterMap} from './casinoArt.js';
import {BAR,CAGE,chairOf,GATE,ROOM,seatAt,seats,SLOTS,STAGE,tables,TOP} from './casinoLayout.js';
import {REEL} from './casinoRules.js';

const {lerp,damp,smoothstep} = T.MathUtils;
const lathe = (points,sides = 28) => new T.LatheGeometry(points.map(([r,y]) => new T.Vector2(r,y)),sides);

/** The Lucky Whisker: walls, furniture, lamps and everything that glows. The rats live in casinoCast.js. */
export function createCasinoRoom() {
    const scene = new T.Scene();
    scene.background = new T.Color(0x0b0507);
    scene.fog = new T.FogExp2(0x1d0b10,.028);
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const envMap = ringLight();
    const metal = (color,roughness = .3) => new T.MeshStandardMaterial({color,roughness,metalness:.88,envMap,envMapIntensity:1.5});
    const brass = metal(0xdba24c), chrome = metal(0xb9bcc6,.2), dark = new T.MeshStandardMaterial({color:0x120c10,roughness:.6});
    const velvet = new T.MeshStandardMaterial({color:0x8a1531,roughness:.82}), hide = leatherMap(); hide.repeat.set(14,1.4);
    const leather = new T.MeshStandardMaterial({color:0x5b1d1b,map:hide,bumpMap:hide,bumpScale:.6,roughness:.42,envMap,envMapIntensity:.35});
    const glow = (color,opacity = 1,extra = {}) => new T.MeshBasicMaterial({color,transparent:opacity < 1,opacity,...extra});
    const add = (color,opacity,map = null) => new T.MeshBasicMaterial({color,map,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false});
    const cube = new T.BoxGeometry(), ball = new T.SphereGeometry(1,16,12);
    function put(geo,material,x,y,z,sx = 1,sy = sx,sz = sx,parent = scene) {
        const mesh = new T.Mesh(geo,material);
        mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz); parent.add(mesh);
        return mesh;
    }
    const flat = mesh => { mesh.rotation.x = -Math.PI/2; return mesh; };
    const soft = paint(128,128,ctx => { const g = ctx.createRadialGradient(64,64,0,64,64,64); g.addColorStop(0,'#fff'); g.addColorStop(.45,'#ffffff90'); g.addColorStop(1,'#fff0'); ctx.fillStyle = g; ctx.fillRect(0,0,128,128); });
    const shade = new T.MeshBasicMaterial({map:soft,color:0x080204,transparent:true,opacity:.75,depthWrite:false});
    const plane = new T.PlaneGeometry();
    let layer = 0;
    const contact = (x,z,w,d,y = .02) => flat(put(plane,shade,x,y+(layer++%9)*.0008,z,w,d,1));
    const halo = (color,x,y,z,size,opacity = .5) => { const s = new T.Sprite(new T.SpriteMaterial({map:soft,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,fog:false})); s.position.set(x,y,z); s.scale.setScalar(size); scene.add(s); return s; };

    // --- shell ----------------------------------------------------------
    const wood = textured('wood',0x7a4a30,.03); wood.roughness = .45; wood.envMap = envMap; wood.envMapIntensity = .35;
    const boards = textured('wood',0x9a6a48,.03);
    boards.roughness = .5; boards.envMap = envMap; boards.envMapIntensity = .3;
    {
        // Waxed boards, each cut from another part of the photo.
        const n = 34, w = ROOM.x*2/n, floor = new T.InstancedMesh(new T.PlaneGeometry(w-.012,ROOM.z*2).rotateX(-Math.PI/2),boards,n), m = new T.Matrix4(), r = dice(12);
        const uv = floor.geometry.attributes.uv;
        for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*.22,uv.getY(i)*7);
        for (let i=0;i<n;i++) { floor.setMatrixAt(i,m.makeTranslation((i+.5)*w-ROOM.x,0,0)); floor.setColorAt(i,new T.Color().setScalar(r(.55,1))); }
        const shift = new T.InstancedBufferAttribute(new Float32Array(Array.from({length:n},() => r(0,9))),1);
        floor.geometry.setAttribute('shift',shift);
        boards.onBeforeCompile = shader => { shader.vertexShader = 'attribute float shift;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMapUv += vec2(shift*.37,shift); vBumpMapUv = vMapUv;'); };
        floor.receiveShadow = true; scene.add(floor);
        put(plane,dark,0,-.03,0,ROOM.x*2,ROOM.z*2,1).rotation.x = -Math.PI/2;
    }
    const carpet = carpetMap();
    const rug = (x,z,w,d,round = false) => {
        const geo = round ? new T.CircleGeometry(.5,56) : new T.PlaneGeometry(1,1,1,1), uv = geo.attributes.uv;
        for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*w/2.5,uv.getY(i)*d/2.5);
        flat(put(geo,rugs,x,.012+(layer++%7)*.0006,z,w,d,1)).receiveShadow = true;
        if (!round) for (const s of [-1,1]) put(cube,brass,x+s*w/2,.014,z,.035,.014,d);
        else { const ring = flat(put(new T.RingGeometry(.49,.5,64),brass,x,.02,z,w,d,1)); ring.receiveShadow = true; }
    };
    const rugs = new T.MeshStandardMaterial({map:carpet,bumpMap:carpet,bumpScale:1.4,roughness:.97});
    rug(0,4.15,1.55,6.1);
    for (const t of tables) rug(t.x,t.z+.12,t.rx*2+2.05,t.rz*2+2.5,true);

    const paper = new T.MeshStandardMaterial({map:wallpaperMap(),roughness:.8});
    const H = ROOM.height;
    const wainscot = new Kit(301,{ground:.6});
    for (const [x,z,yaw,length] of [[0,-ROOM.z,0,ROOM.x*2],[0,ROOM.z,Math.PI,ROOM.x*2],[-ROOM.x,0,Math.PI/2,ROOM.z*2],[ROOM.x,0,-Math.PI/2,ROOM.z*2]]) {
        const geo = new T.PlaneGeometry(length,H-1.1), uv = geo.attributes.uv;
        for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*length/1.35,uv.getY(i)*(H-1.1)/2.7);
        const wall = put(geo,paper,x,1.1+(H-1.1)/2,z); wall.rotation.y = yaw; wall.receiveShadow = true;
        const nx = Math.sin(yaw), nz = Math.cos(yaw), tx = nz, tz = -nx;
        const at = (q,y,out,w,h,d,mat,extra) => wainscot.box(mat,x+tx*q+nx*out,y,z+tz*q+nz*out,w,h,d,{ry:yaw,...extra});
        at(0,.55,.03,length,1.1,.06,'beam',{along:0});
        at(0,.09,.08,length,.18,.07,'timber',{along:0,tone:.6}); at(0,1.1,.09,length,.09,.13,'timber',{along:0,tone:.72});
        at(0,H-.12,.09,length,.24,.16,'timber',{along:0,tone:.55}); at(0,1.165,.09,length,.022,.07,'brass'); at(0,H-.27,.1,length,.03,.05,'brass');
        const n = Math.round(length/1.05);
        for (let i=0;i<n;i++) {
            const q = (i+.5)*length/n-length/2, w = length/n-.2;
            if (z > 7 && Math.abs(q) < 1.1) continue;
            at(q,.6,.085,w,.62,.03,'timber',{tone:.62,soft:.012}); at(q,.6,.105,w-.2,.42,.02,'timber',{tone:.85});
        }
        for (let q=-length/2;q<=length/2+.1;q+=length/Math.round(length/4.2)) {
            if (z > 7 && Math.abs(q) < 1) continue; at(q,H/2,.07,.3,H,.16,'beam'); at(q,H-.45,.13,.38,.16,.14,'brass',{soft:.02}); at(q,1.3,.13,.36,.07,.12,'brass',{soft:.01}); }
    }
    // Coffered ceiling with smoke-dark beams.
    const ceiling = textured('wood',0x3a2218,.03);
    { const uv = new T.PlaneGeometry(ROOM.x*2,ROOM.z*2); for (let i=0;i<uv.attributes.uv.count;i++) uv.attributes.uv.setXY(i,uv.attributes.uv.getX(i)*6,uv.attributes.uv.getY(i)*6); put(uv.rotateX(Math.PI/2),ceiling,0,H,0); }
    for (let x=-6.3;x<7;x+=2.1) wainscot.box('beam',x,H-.1,0,.22,.24,ROOM.z*2,{tone:.7});
    for (let z=-6;z<7;z+=3) wainscot.box('beam',0,H-.08,z,ROOM.x*2,.18,.2,{tone:.55,along:0});
    scene.add(wainscot.build(false));

    // --- tables ---------------------------------------------------------
    const oval = (rx,rz,y) => new T.CatmullRomCurve3(Array.from({length:48},(_,i) => new T.Vector3(Math.cos(i*TAU/48)*rx,y,Math.sin(i*TAU/48)*rz)),true);
    const titles = {cups:'FIND THE CHEESE',blackjack:'BLACKJACK PAYS 3 TO 2',poker:'TEXAS HOLD’EM',snap:'ONE TRAP'};
    const furniture = new Kit(303,{ground:.5});
    const legProfile = lathe([[.0,0],[.42,0],[.44,.04],[.3,.075],[.17,.12],[.13,.2],[.2,.27],[.21,.31],[.13,.36],[.16,.42],[.34,.47],[.36,.5],[0,.5]]);
    const cushion = lathe([[0,0],[.25,0],[.285,.03],[.285,.075],[.22,.115],[0,.125]],24);
    function stool(x,z,h) {
        furniture.add('brass',lathe([[0,0],[.21,0],[.2,.025],[.05,.05],[.035,.08],[.035,h-.02],[.12,h],[0,h]],18),x,0,z);
        put(cushion,velvet,x,h,z).castShadow = true;
        furniture.add('brass',new T.TorusGeometry(.283,.012,6,26),x,h+.03,z,Math.PI/2);
        contact(x,z,.95,.95);
    }
    const cloths = {};
    for (const t of tables) {
        const {x,z,rx,rz,id} = t;
        contact(x,z,rx*3.1,rz*3.4); contact(x,z,rx*2.1,rz*2.2);
        for (const s of rx > 1.45 ? [-.62,.62] : [0]) {
            furniture.add('timber',legProfile.clone(),x+s*rx,0,z,0,0,0,{tone:.72});
            for (let i=0;i<4;i++) furniture.add('brass',ball.clone().scale(.07,.045,.07),x+s*rx+Math.cos(i*TAU/4+.78)*.4,.045,z+Math.sin(i*TAU/4+.78)*.4);
        }
        const skirt = new T.CylinderGeometry(1,.93,.17,64); skirt.scale(rx,1,rz);
        const bed = put(skirt,wood,x,TOP-.1,z); bed.castShadow = true; bed.receiveShadow = true;
        const geo = new T.CircleGeometry(1,72); geo.scale(rx,rz,1);
        const cloth = clothMap(id,titles[id]);
        cloths[id] = flat(put(geo,new T.MeshStandardMaterial({map:cloth,bumpMap:cloth,bumpScale:.5,roughness:.95}),x,TOP,z)); cloths[id].receiveShadow = true;
        const rail = put(new T.TubeGeometry(oval(rx+.03,rz+.03,0),110,.085,12,true),leather,x,TOP+.012,z); rail.castShadow = rail.receiveShadow = true;
        put(new T.TubeGeometry(oval(rx-.065,rz-.065,0),110,.014,8,true),brass,x,TOP+.012,z);
        put(new T.TubeGeometry(oval(rx+.055,rz+.055,0),110,.016,8,true),brass,x,TOP-.075,z);
        const studs = new T.InstancedMesh(new T.SphereGeometry(.016,8,6),brass,60), m = new T.Matrix4();
        for (let i=0;i<60;i++) studs.setMatrixAt(i,m.makeTranslation(x+Math.cos(i*TAU/60)*(rx+.108),TOP-.012,z+Math.sin(i*TAU/60)*(rz+.108)));
        scene.add(studs);
        const chair = chairOf(t);
        stool(chair.x,chair.z,.24);
        for (const a of [0,...seats[id]]) { const p = seatAt(t,a); stool(p.x,p.z,.2); }
    }

    // --- bar --------------------------------------------------------------
    const {x:bx,z:bz,w:bw,d:bd,h:bh} = BAR;
    furniture.box('beam',bx,bh/2,bz,bw-.1,bh,bd-.1); furniture.box('timber',bx,bh+.02,bz,bw+.16,.08,bd+.16,{along:2,soft:.03,tone:1.05});
    for (let i=0;i<6;i++) { const q = bz-bd/2+.4+i*(bd-.8)/5; furniture.box('timber',bx+bw/2-.03,bh*.5,q,.04,bh*.68,.52,{tone:.75}); furniture.box('timber',bx+bw/2,bh*.5,q,.03,bh*.46,.34,{tone:1}); }
    furniture.rod('brass',bx+bw/2+.12,.16,bz,.026,bd-.2,{rx:Math.PI/2}); furniture.box('brass',bx+bw/2+.085,bh+.02,bz,.015,.05,bd+.1);
    for (const q of [-1.5,-.3,.9]) stool(bx+.86,bz+q+.25,.34);
    contact(bx,bz,1.7,bd+1);
    // Back shelf with lit glass.
    const wallX = -ROOM.x+.12;
    furniture.box('beam',wallX+.16,1.55,bz,.34,2.5,bd-.3); furniture.box('timber',wallX+.2,2.85,bz,.5,.14,bd-.1,{along:2});
    const shelfGlow = paint(64,256,(ctx,w,h) => { const g = ctx.createLinearGradient(0,0,0,h); for (let i=0;i<3;i++) { g.addColorStop(i/3+.01,'#5a2408'); g.addColorStop((i+1)/3-.02,'#ffbd62'); } ctx.fillStyle = g; ctx.fillRect(0,0,w,h); });
    const backlight = put(new T.PlaneGeometry(bd-.6,2),new T.MeshBasicMaterial({map:shelfGlow,color:0xb58a68}),wallX+.345,1.72,bz); backlight.rotation.y = Math.PI/2;
    const bottles = [0x2f7a4d,0x8a3a1c,0xd9b56a,0x3d4f8f,0xa3203c].map(color => new T.MeshStandardMaterial({color,roughness:.12,transparent:true,opacity:.86,envMap,envMapIntensity:1.6,emissive:color,emissiveIntensity:.22}));
    const bottleShapes = [[[0,0],[.06,0],[.065,.02],[.065,.2],[.025,.27],[.022,.36],[.03,.37],[0,.37]],[[0,0],[.075,0],[.08,.03],[.05,.12],[.075,.2],[.028,.25],[.026,.31],[0,.31]],[[0,0],[.05,0],[.05,.26],[.03,.29],[.03,.33],[0,.33]]].map(p => lathe(p,14));
    const r = dice(44);
    const shelves = bottleShapes.map((geo,i) => bottles.map(m => ({geo,m,list:[]}))).flat();
    for (let s=0;s<3;s++) {
        const y = .78+s*.667; furniture.box('timber',wallX+.43,y-.02,bz,.2,.035,bd-.5,{along:2,tone:1.1});
        for (let i=0;i<22;i++) shelves[Math.floor(r(0,shelves.length-.01))].list.push([wallX+.43+r(-.03,.03),y,bz-bd/2+.42+i*(bd-.84)/21,r(.85,1.15)]);
    }
    for (const {geo,m,list} of shelves) { if (!list.length) continue; const mesh = new T.InstancedMesh(geo,m,list.length), q = new T.Matrix4(); list.forEach(([x,y,z,s],i) => mesh.setMatrixAt(i,q.makeScale(s,s,s).setPosition(x,y,z))); scene.add(mesh); }
    // Milk on tap, naturally.
    for (const q of [-.6,-.35]) { furniture.rod('brass',bx-.08,bh+.24,bz+q,.03,.4); furniture.rod('brass',bx+.02,bh+.38,bz+q,.018,.22,{rz:Math.PI/2}); furniture.add('redWax',ball.clone().scale(.045,.08,.045),bx-.08,bh+.5,bz+q); }
    const mug = lathe([[0,.01],[.05,0],[.06,.01],[.062,.15],[.052,.15],[.05,.03],[0,.03]],16), glassy = new T.MeshStandardMaterial({color:0xdfeaf0,transparent:true,opacity:.38,roughness:.08,envMap,envMapIntensity:2}), milk = new T.MeshStandardMaterial({color:0xfffaf0,roughness:.4});
    for (const [q,full] of [[-1.6,1],[-1.2,0],[.4,1],[1.1,0],[1.35,1]]) { put(mug,glassy,bx+.14,bh+.06,bz+q); if (full) put(new T.CylinderGeometry(.048,.048,.1,16),milk,bx+.14,bh+.14,bz+q); }

    // --- stage --------------------------------------------------------------
    furniture.box('beam',STAGE.x,STAGE.h/2,STAGE.z,STAGE.w,STAGE.h,STAGE.d); furniture.box('timber',STAGE.x,STAGE.h,STAGE.z,STAGE.w+.1,.05,STAGE.d+.1,{along:0,tone:.95});
    furniture.box('brass',STAGE.x,STAGE.h-.04,STAGE.z+STAGE.d/2+.06,STAGE.w+.1,.04,.02);
    const foot = glow(0xffd58a);
    for (let i=0;i<11;i++) { const x = STAGE.x+(i-5)*.56; furniture.add('brass',new T.SphereGeometry(.09,12,8,0,TAU,0,Math.PI/2),x,STAGE.h*.45,STAGE.z+STAGE.d/2+.05,Math.PI/2); put(ball,foot,x,STAGE.h*.45,STAGE.z+STAGE.d/2+.1,.05); }
    const drape = (width,height,folds,depth) => {
        const geo = new T.PlaneGeometry(width,height,folds*8,6), p = geo.attributes.position;
        for (let i=0;i<p.count;i++) { const q = p.getX(i)/width*folds*TAU, v = p.getY(i)/height+.5; p.setZ(i,(Math.sin(q)*.6+Math.sin(q*2.3+1)*.25)*depth*(1.15-.4*v)); }
        geo.computeVertexNormals(); return geo;
    };
    const cloth = new T.MeshStandardMaterial({color:0x7e1029,roughness:.72,side:T.DoubleSide});
    put(drape(7.6,H-.35,19,.16),cloth,0,H/2-.05,-ROOM.z+.32);
    for (const s of [-1,1]) { put(drape(1.15,H-.3,5,.13),cloth,s*3.75,H/2-.02,-ROOM.z+.62).rotation.y = -s*.35; furniture.add('brass',new T.TorusGeometry(.24,.03,8,20),s*3.78,1.5,-ROOM.z+.72,Math.PI/2); }
    { const swag = drape(8.3,.72,16,.1), p = swag.attributes.position; for (let i=0;i<p.count;i++) if (p.getY(i) < 0) p.setY(i,p.getY(i)*(.62+.5*Math.abs(Math.sin((p.getX(i)+4.15)*Math.PI/1.66)))); swag.computeVertexNormals(); put(swag,cloth,0,H-.5,-ROOM.z+.86); furniture.rod('brass',0,H-.16,-ROOM.z+.84,.045,8.5,{rz:Math.PI/2}); }

    // The band's things
    {
        const y = STAGE.h+.03, z = STAGE.z;
        const drumOf = (x,h,zz,r,d,tilt = 0) => { const g = new T.Group(); g.position.set(x,h,zz); g.rotation.x = tilt; scene.add(g); put(new T.CylinderGeometry(r,r,d,28),velvet,0,0,0,1,1,1,g); put(new T.CylinderGeometry(r*.97,r*.97,d+.01,28),new T.MeshStandardMaterial({color:0xf1e6d0,roughness:.6}),0,0,0,1,1,1,g); for (const s of [-1,1]) put(new T.TorusGeometry(r,.012,6,28),brass,0,s*d/2,0,1,1,1,g).rotation.x = Math.PI/2; return g; };
        drumOf(1.75,y+.25,z+.2,.25,.26,Math.PI/2); drumOf(1.38,y+.34,z+.1,.13,.14,.25); drumOf(2.12,y+.34,z+.1,.13,.14,.25);
        for (const [x,h] of [[1.22,.62],[2.28,.68]]) { furniture.rod('brass',x,y+h/2,z-.05,.01,h); const c = put(new T.CylinderGeometry(.19,.19,.008,28),brass,x,y+h,z-.05); c.rotation.x = .2; c.scale.set(1,1,1); }
        // Upright bass: two bouts, a long neck
        const g = new T.Group(); g.position.set(-1.62,y,z+.18); g.rotation.set(-.12,.5,.1); scene.add(g);
        const s = new T.Shape(); s.moveTo(0,0); s.bezierCurveTo(.3,0,.3,.26,.15,.33); s.bezierCurveTo(.14,.38,.22,.42,.19,.52); s.bezierCurveTo(.15,.6,.07,.6,0,.64); s.bezierCurveTo(-.07,.6,-.15,.6,-.19,.52); s.bezierCurveTo(-.22,.42,-.14,.38,-.15,.33); s.bezierCurveTo(-.3,.26,-.3,0,0,0);
        const shell = put(new T.ExtrudeGeometry(s,{depth:.12,bevelSize:.012,bevelThickness:.012,bevelSegments:2,curveSegments:14}),new T.MeshStandardMaterial({color:0x8a4218,roughness:.28,envMap,envMapIntensity:.7}),0,.05,0,1,1,1,g); shell.castShadow = true;
        put(cube,dark,0,.78,.15,.045,.72,.025,g); put(ball,shell.material,0,1.16,.14,.05,.05,.05,g); for (let i=0;i<4;i++) put(cube,chrome,(i-1.5)*.009,.68,.168,.002,.92,.002,g);
        furniture.rod('steel',.02,y+.32,z+.62,.008,.64,{rx:.12}); put(ball,metal(0x8d9099,.35),.02,y+.66,z+.58,.045,.055,.045); furniture.add('steel',new T.CylinderGeometry(.12,.13,.02,20),.02,y+.01,z+.66);
    }
    // Neon over the stage: a winking cat and the name of the house.
    const neon = new T.Group(); neon.position.set(0,2.72,-ROOM.z+.58); scene.add(neon);
    const sign = neonMap(1024,320,(ctx,tube) => {
        ctx.font = `italic 700 128px ${SERIF}`;
        tube('#ff3d6e',() => ctx.strokeText('Lucky Whisker',590,140,800));
        ctx.font = `700 46px ${SERIF}`; tube('#ffb545',() => ctx.strokeText('♦  C A S I N O  ♦',590,258));
        tube('#4fe3d2',() => { ctx.beginPath(); ctx.moveTo(38,110); ctx.lineTo(48,36); ctx.lineTo(88,72); ctx.quadraticCurveTo(112,64,136,72); ctx.lineTo(176,36); ctx.lineTo(186,110); ctx.bezierCurveTo(200,240,24,240,38,110); ctx.stroke(); });
        tube('#ffb545',() => { ctx.beginPath(); for (const y of [146,162]) { ctx.moveTo(66,y); ctx.lineTo(-2,y-8+(y-146)*1.6); ctx.moveTo(158,y); ctx.lineTo(226,y-8+(y-146)*1.6); } ctx.moveTo(102,146); ctx.lineTo(112,156); ctx.lineTo(122,146); ctx.stroke(); });
        tube('#4fe3d2',() => { ctx.beginPath(); ctx.arc(80,118,9,0,TAU); ctx.moveTo(132,120); ctx.quadraticCurveTo(146,108,160,120); ctx.stroke(); });
    });
    const tubes = add(0xffffff,1,sign); put(new T.PlaneGeometry(5,1.56),tubes,0,0,.05,1,1,1,neon);
    const spill = add(0xff3a63,.3,soft); put(plane,spill,0,0,-.12,6.6,2.7,1,neon);

    // --- slot machines ------------------------------------------------------
    const strip = reelMap(REEL), reels = SLOTS.map(() => []), lampsOn = [], marquee = paint(256,96,ctx => { ctx.fillStyle = '#2b0713'; ctx.fillRect(0,0,256,96); ctx.fillStyle = '#ffd97d'; ctx.font = `bold 44px ${SERIF}`; ctx.textAlign = 'center'; ctx.fillText('FAT CAT',128,44); ctx.font = '26px serif'; ctx.fillText('♛ ♛ ♛',128,80); });
    const levers = [];
    for (const [i,s] of SLOTS.entries()) {
        const kit = new Kit(320+i,{ground:.7}), group = new T.Group(); group.position.set(s.x,0,s.z); group.rotation.y = -Math.PI/2; scene.add(group);
        kit.box('beam',0,.3,0,1,.6,.72,{soft:.03}); kit.box('beam',0,1.12,-.1,1,1.1,.5,{soft:.03}); kit.box('timber',0,.3,.365,.8,.42,.02,{tone:.9});
        kit.box('brass',0,.66,.2,1.04,.05,.5,{soft:.01}); kit.box('brass',0,.02,0,1.06,.05,.78,{soft:.01});
        for (const x of [-.47,.47]) kit.rod('brass',x,1.12,.17,.03,1.05,{sides:14});
        for (const y of [.86,1.36]) kit.box('brass',0,y,.17,.86,.045,.05,{soft:.008});
        for (const x of [-.145,.145]) kit.box('brass',x,1.11,.18,.022,.48,.05,{soft:.006});
        kit.box('brass',0,.44,.4,.5,.16,.07,{soft:.02}); kit.box('steel',0,.43,.44,.4,.08,.03,{tone:.3});
        kit.add('brass',lathe([[0,0],[.5,0],[.46,.1],[.3,.2],[.1,.25],[0,.25]],28).scale(1,1,.5),0,1.66,-.1);
        kit.rod('brass',.56,.92,.06,.045,.12,{rz:Math.PI/2});
        group.add(kit.build());
        put(new T.PlaneGeometry(.84,.27),new T.MeshBasicMaterial({map:marquee,color:0xe0d0c0}),0,1.53,.162,1,1,1,group);
        const drum = new T.CylinderGeometry(.33,.33,.262,40,1,true).rotateZ(Math.PI/2);
        { const uv = drum.attributes.uv; for (let k=0;k<uv.count;k++) { const u = uv.getX(k), v = uv.getY(k); uv.setXY(k,v,u); } }
        for (const x of [-1,0,1]) { const reel = put(drum,new T.MeshStandardMaterial({map:strip,roughness:.5,emissive:0xffffff,emissiveMap:strip,emissiveIntensity:.42}),x*.285,1.11,-.13,1,1,1,group); reels[i].push(reel); }
        put(new T.PlaneGeometry(.84,.46),add(0xffffff,.05),0,1.11,.21,1,1,1,group);
        const lever = new T.Group(); lever.position.set(.6,.92,.06); group.add(lever); levers.push(lever);
        put(new T.CylinderGeometry(.02,.026,.46,12),chrome,0,.23,0,1,1,1,lever); put(ball,new T.MeshStandardMaterial({color:0xc01f38,roughness:.2,envMap,envMapIntensity:.8}),0,.48,0,.062,.062,.062,lever);
        const bulb = glow(0xffd98b); lampsOn.push(bulb);
        for (let k=0;k<9;k++) put(ball,bulb,(k-4)*.105,1.7-Math.abs(k-4)*.004,.18,.022,.022,.022,group);
        contact(s.x,s.z,1.6,1.7);
    }

    // --- cashier ---------------------------------------------------------------
    {
        const {x,z,w,d} = CAGE, front = z-d/2;
        furniture.box('beam',x,.42,front+.18,w,.84,.36); furniture.box('timber',x,.86,front+.16,w+.14,.07,.5,{along:0,soft:.02,tone:1.05});
        for (let i=0;i<4;i++) furniture.box('timber',x+(i-1.5)*.6,.42,front-.01,.48,.55,.03,{tone:.85});
        for (let i=0;i<=16;i++) { const q = -w/2+.06+i*(w-.12)/16; if (Math.abs(q) < .36) { furniture.rod('brass',x+q,1.98,front+.2,.016,.7); continue; } furniture.rod('brass',x+q,1.6,front+.2,.016,1.45); }
        furniture.box('brass',x,2.34,front+.2,w,.06,.07,{soft:.01}); for (const s of [-1,1]) { furniture.box('beam',x+s*w/2,1.25,front+.2,.16,2.5,.2); furniture.box('brass',x+s*.36,1.27,front+.2,.03,.8,.04); }
        furniture.add('brass',new T.TorusGeometry(.36,.02,8,28,Math.PI),x,1.63,front+.2);
        const board = paint(512,128,ctx => { ctx.fillStyle = '#260912'; ctx.fillRect(0,0,512,128); ctx.strokeStyle = '#d9ac5c'; ctx.lineWidth = 6; ctx.strokeRect(8,8,496,112); ctx.fillStyle = '#ffe09a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `bold 60px ${SERIF}`; ctx.fillText('♦  $  ♦',256,68); });
        put(new T.PlaneGeometry(1.5,.38),new T.MeshBasicMaterial({map:board,color:0xd8c8b8}),x,2.6,front+.09).rotation.y = Math.PI;
        // Cheese gold and marked sacks in the back.
        for (let i=0;i<7;i++) furniture.box('brass',x+.55+(i%3)*.2,.98+(i > 2 ? .1 : 0)+(i > 5 ? .1 : 0),front+.62,.18,.09,.32,{soft:.02});
        contact(x,z-.2,w+1,d+1);
    }
    // Entrance curtain
    for (const s of [-1,1]) { put(drape(.8,2.5,4,.1),cloth,s*.86,1.25,ROOM.z-.27).rotation.y = Math.PI; }
    furniture.box('timber',0,2.62,ROOM.z-.2,2.9,.26,.34,{along:0,tone:.8}); furniture.box('brass',0,2.47,ROOM.z-.3,2.8,.03,.1);
    put(plane,dark,0,1.25,ROOM.z-.17,1.9,2.5,1).rotation.y = Math.PI;
    // Slick's pop-up shop: an open crate of hats under a bare bulb
    furniture.box('beam',7.75,.25,5.55,.78,.5,.58); furniture.box('timber',7.75,.5,5.55,.86,.04,.66,{along:0}); put(cube,velvet,7.75,.53,5.55,.76,.03,.56);
    [['crown',7.58,5.6,.36],['propeller',7.95,5.5,.36]].forEach(([id,x,z,s]) => { const hat = hatModels[id](); hat.position.set(x,.545,z); hat.scale.setScalar(s); hat.rotation.y = -1.2; scene.add(hat); });
    put(new T.CylinderGeometry(.008,.008,H-2.15,6),dark,7.25,(H+2.15)/2,6); put(ball,glow(0xffdca0),7.25,2.1,6,.055); halo(0xffb060,7.25,2.1,6,.9,.5); contact(7.75,5.55,1.4,1.1);
    // The Don's door: red leather, brass nails, a peephole and nobody who will tell you more
    const gate = [];
    {
        const {x,z} = GATE;
        rug(x,z+2.15,1.35,3.7);
        for (const s of [-1,1]) {
            furniture.box('beam',x+s*.86,1.25,z+.1,.24,2.5,.3); furniture.box('brass',x+s*.73,1.2,z+.24,.03,2.36,.03);
            const leaf = new T.Group(); leaf.position.set(x+s*.72,0,z+.21); scene.add(leaf); gate.push(leaf);
            put(cube,leather,-s*.355,1.2,0,.7,2.36,.08,leaf);
            const pins = new T.InstancedMesh(new T.SphereGeometry(.02,10,8),brass,28), m = new T.Matrix4(); let n = 0;
            for (let row=0;row<7;row++) for (let k=0;k<4;k++) pins.setMatrixAt(n++,m.makeTranslation(-s*(.09+k*.175+(row%2 ? .03 : 0)),.25+row*.32,.045)); leaf.add(pins);
            put(new T.CylinderGeometry(.02,.02,.5,12),brass,-s*.63,1.15,.1,1,1,1,leaf);
        }
        furniture.box('beam',x,2.52,z+.1,1.96,.24,.34); put(plane,new T.MeshBasicMaterial({color:0x050203}),x,1.2,z+.15,1.5,2.4,1);
        const eyelet = put(new T.CircleGeometry(.05,20),glow(0xff5a38),.36,1.75,.045,1,1,1,gate[0]); eyelet.name = 'peephole';
        put(ball,glow(0xff6a48),x,2.8,z+.22,.07); halo(0xff3a22,x,2.8,z+.25,1.5,.6);
        contact(x,z+.5,2.2,1.2);
        for (const q of [-6.8,-5.4]) furniture.add('brass',lathe([[0,0],[.15,0],[.14,.03],[.025,.05],[.025,.72],[.05,.76],[0,.82]],16),4.55,0,q);
        put(new T.TubeGeometry(new T.CatmullRomCurve3([[4.55,.7,-6.8],[4.55,.45,-6.1],[4.55,.7,-5.4]].map(p => new T.Vector3(...p))),20,.03,8),velvet,0,0,0);
    }

    // --- pictures and lamps on the walls ------------------------------------------
    const frames = new Kit(307,{ground:1}), loader = new T.TextureLoader();
    const picture = (file,x,y,z,yaw,w,h) => {
        const map = file.isTexture ? file : loader.load(file); map.colorSpace = T.SRGBColorSpace;
        const nx = Math.sin(yaw), nz = Math.cos(yaw);
        put(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.7}),x+nx*.045,y,z+nz*.045).rotation.y = yaw;
        for (const s of [-1,1]) { frames.box('brass',x+nx*.04,y+s*(h/2+.04),z+nz*.04,w+.16,.09,.06,{ry:yaw,soft:.015}); frames.box('brass',x+nz*s*(w/2+.04)+nx*.04,y,z-nx*s*(w/2+.04)+nz*.04,.09,h+.16,.06,{ry:yaw,soft:.015}); }
    };
    picture('/minigames/heist.jpg',ROOM.x,2.75,-1.7,-Math.PI/2,1.5,.9); picture('/minigames/fight.jpg',-ROOM.x,2.55,2.7,Math.PI/2,1.6,.95); picture('/minigames/lab.jpg',4.7,2.55,ROOM.z,Math.PI,1.6,.95);
    // Posters of films that every gambler has seen too often
    for (const [kind,x,z,yaw] of [['hunter',-4.75,-ROOM.z,0],['royale',ROOM.x,-4.35,-Math.PI/2],['rounders',-ROOM.x,.15,Math.PI/2],['eleven',-ROOM.x,5.5,Math.PI/2]]) picture(posterMap(kind),x,2.45,z,yaw,.82,1.2);
    // Next to the red door: the owner, or as much of him as the curtain shows.
    picture(ownerMap(),ROOM.x,2.45,-6,-Math.PI/2,.82,1.2);
    const shadeGlass = glow(0xffc477), sconceSpots = [[-ROOM.x,1.2,Math.PI/2],[-ROOM.x,4.4,Math.PI/2],[ROOM.x,-3.1,-Math.PI/2],[-5.6,-ROOM.z,0],[4.55,-ROOM.z,0],[7.05,-ROOM.z,0],[-2.6,ROOM.z,Math.PI],[2.6,ROOM.z,Math.PI],[6.6,ROOM.z,Math.PI]];
    const wash = add(0xff9a4a,.34,soft), scallop = lathe([[.04,0],[.12,.05],[.16,.16],[.17,.24]],18);
    shadeGlass.side = T.DoubleSide;
    for (const [x,z,yaw] of sconceSpots) {
        const nx = Math.sin(yaw), nz = Math.cos(yaw);
        put(scallop,shadeGlass,x+nx*.24,2.05,z+nz*.24); frames.box('brass',x+nx*.1,2.03,z+nz*.1,.12,.34,.05,{ry:yaw,soft:.02}); frames.rod('brass',x+nx*.17,2.03,z+nz*.17,.018,.2,{rx:Math.PI/2,ry:0,rz:yaw});
        const pool = put(plane,wash,x+nx*.19,2.75,z+nz*.19,2.1,2.7,1); pool.rotation.y = yaw;
        halo(0xffa75a,x+nx*.3,2.2,z+nz*.3,1.1,.42);
    }
    scene.add(frames.build(false),furniture.build());

    // --- light -----------------------------------------------------------------------
    const ambient = new T.HemisphereLight(0xe0b39a,0x5c2f2c,1.15); scene.add(ambient);
    const shadeShape = lathe([[.05,.34],[.09,.33],[.12,.27],[.3,.12],[.42,.0],[.43,-.03],[.4,-.03],[.29,.09],[.1,.24]],32), shaft = add(0xffc887,.075,paint(8,128,ctx => { const g = ctx.createLinearGradient(0,0,0,128); g.addColorStop(0,'#fff'); g.addColorStop(1,'#000'); ctx.fillStyle = g; ctx.fillRect(0,0,8,128); }));
    const enamel = new T.MeshStandardMaterial({color:0x0f3b30,roughness:.25,metalness:.35,envMap,envMapIntensity:.8,side:T.DoubleSide});
    const spotAt = (l,t) => { l.position.set(t.x,3.02,t.z+.12); l.target.position.set(t.x,0,t.z+.12); l.target.updateMatrixWorld(); };
    const POWER = 34, warm = [0xffd9a0,0xffd9a0,0xffd9a0,0xffa070];
    const lamps = tables.map((t,i) => {
        // The corner table only has the moving lamp: one light less for every surface in the house.
        const l = t.id === 'snap' ? {intensity:0} : new T.SpotLight(warm[i],POWER,8,.86,.75,1.7); if (l.isLight) { spotAt(l,t); scene.add(l,l.target); }
        put(shadeShape,enamel,t.x,3,t.z); put(ball,glow(0xffefcf),t.x,3.02,t.z,.1); put(new T.CylinderGeometry(.012,.012,H-3.3,6),brass,t.x,(H+3.3)/2,t.z);
        put(new T.CylinderGeometry(.36,1.75,2.3,40,1,true),shaft,t.x,1.84,t.z).scale.set(t.rx/1.5,1,t.rz/1.25);
        halo(warm[i],t.x,3,t.z,1.3,.55);
        return l;
    });
    // One lamp throws shadows. It takes the place of the lamp closest to the cat.
    const star = new T.SpotLight(0xffd9a0,POWER,8,.86,.75,1.7);
    star.castShadow = true; star.shadow.mapSize.setScalar(shadowRes(1024)); star.shadow.bias = -.0012; star.shadow.normalBias = .02; star.shadow.radius = 4;
    Object.assign(star.shadow.camera,{near:.5,far:5}); scene.add(star,star.target);
    let bright = -1;
    const point = (color,power,x,y,z,reach) => { const l = new T.PointLight(color,power,reach,1.6); l.position.set(x,y,z); scene.add(l); return l; };
    const stageLight = point(0xff8f86,15,0,2.3,-4.9,7), barLight = point(0xffa04c,10,-6.9,2.1,bz,6), slotLight = point(0xff9a8c,5,6.5,1.9,2.4,6), slickLight = point(0xffbd75,6,7,2,5.9,4), cageLight = point(0xffb763,8,CAGE.x+.6,2.3,CAGE.z-1.5,6), doorLight = point(0xffa968,11,-.4,2.4,4.6,7), gateLight = point(0xff4a30,9,GATE.x,2.5,GATE.z+1.3,5), company = point(0xffd9b0,1.6,0,1.3,0,3.2);
    for (const x of [-1.6,0,1.6]) { const beam = put(new T.CylinderGeometry(.07,.75,2.9,24,1,true),add([0xff5c7e,0xffc070,0x55e0d0][(x+1.6)/1.6|0],.06,shaft.map),x*1.05,1.72,-6.3); beam.rotation.x = -.12; }

    // Slow smoke in the lamplight
    const dust = new T.BufferGeometry(), motes = coarse ? 90 : 220, rd = dice(8);
    dust.setAttribute('position',new T.BufferAttribute(new Float32Array(Array.from({length:motes*3},(_,i) => i%3 === 0 ? rd(-8,8) : i%3 === 1 ? rd(.4,3.6) : rd(-7,7))),3));
    const specks = new T.Points(dust,new T.PointsMaterial({map:soft,color:0xffcf9a,size:.035,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending})); scene.add(specks);
    const smoke = Array.from({length:coarse ? 5 : 10},(_,i) => { const s = new T.Sprite(new T.SpriteMaterial({map:soft,color:0xb98a7c,transparent:true,opacity:.045,depthWrite:false,fog:false})); s.scale.set(rd(3,5),rd(1,1.8),1); s.userData = {x:rd(-7,7),y:rd(2,3.3),z:rd(-6,5),s:rd(.02,.06)}; scene.add(s); return s; });
    const catShade = contact(0,0,1,.75,.028);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let party = 0, shiver = 0, quiet = false, dim = 1;
    return {scene,gate,get lit() { return tables[Math.max(0,bright)]; },cloths,reels,levers,brass,envMap,put,
        /** Lights flash for a while after something worth cheering. */
        cheer(seconds = 2) { party = Math.max(party,seconds); },
        /** The lamps stutter for a moment. */
        flicker(seconds) { shiver = seconds; },
        /** Everything but the lamp over the table goes dark. */
        hush(on) { quiet = on; },
        animate(dt,time,cat) {
            const still = reduced.matches;
            party = Math.max(0,party-dt);
            company.position.set(cat.x,1.5,cat.z+.7);
            catShade.position.x = cat.x; catShade.position.z = cat.z;
            const flick = still ? 1 : (Math.sin(time*31)*Math.sin(time*2.3) > .93 ? .55 : 1)*(.96+.04*Math.sin(time*9)), beat = party && !still ? .65+.6*Math.abs(Math.sin(time*7)) : 1;
            shiver = Math.max(0,shiver-dt); dim += ((quiet ? .22 : 1)-dim)*(1-Math.exp(-dt*3));
            const lamp = shiver ? .25+.75*Math.abs(Math.sin(time*23)*Math.sin(time*9)) : 1; star.intensity = POWER*lamp; ambient.intensity = 1.15*dim*(.6+.4*lamp);
            tubes.opacity = flick; spill.opacity = .3*flick*beat; stageLight.intensity = 15*flick*beat*dim;
            slotLight.intensity = 5*beat*dim; barLight.intensity = 10*dim*lamp; cageLight.intensity = 8; doorLight.intensity = 11;
            if (party && !still) slotLight.color.setHSL(time*.6%1,.8,.6); else slotLight.color.setHex(0xff9a8c);
            lampsOn.forEach((m,i) => m.color.setHex(still || Math.sin(time*(party ? 16 : 4)+i*1.7) > -.3 ? 0xffe0a0 : 0x6b3f1f));
            let near = 0; tables.forEach((t,i) => { if (Math.hypot(t.x-cat.x,t.z-cat.z) < Math.hypot(tables[near].x-cat.x,tables[near].z-cat.z)) near = i; });
            if (near !== bright) { bright = near; spotAt(star,tables[near]); star.color.setHex(warm[near]); lamps.forEach((l,i) => { l.intensity = i === near ? 0 : POWER; }); }
            specks.rotation.y = Math.sin(time*.03)*.1; specks.position.y = .12*Math.sin(time*.2);
            for (const s of smoke) { const u = s.userData; s.position.set(u.x+Math.sin(time*u.s*2+u.z)*1.6,u.y+.15*Math.sin(time*u.s*3+u.x),u.z); }
        }};
}
