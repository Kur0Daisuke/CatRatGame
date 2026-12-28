import {shadowRes} from '../core/graphics.js';
import * as T from 'three';
import {textured} from '../systems/surfaces.js';
import {Kit,dice} from './heistProps.js';
import {ringLight} from './ringLight.js';
import {carpetMap,leatherMap,lairCloth,paint,peltMap,SERIF,TAU,wallpaperMap} from './casinoArt.js';
import {TOP} from './casinoLayout.js';

const {lerp,smoothstep} = T.MathUtils;
export const LAIR = {x:3.7,back:-3.3,front:3.7,height:3.3};
export const DESK = {id:'lair',x:0,z:0,rx:1.62,rz:1.02};
export const THRONE = {x:0,z:-1.62};

/** The Don's private room: one lamp, one table, and a wall that nobody asks about. */
export function createDonRoom() {
    const scene = new T.Scene(), envMap = ringLight(), {x:X,back,front,height:H} = LAIR, deep = front-back, mid = (front+back)/2;
    scene.background = new T.Color(0x040203); scene.fog = new T.FogExp2(0x080405,.07);
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const metal = (color,roughness = .3) => new T.MeshStandardMaterial({color,roughness,metalness:.88,envMap,envMapIntensity:.8});
    const brass = metal(0xb98a40), steel = metal(0x7d8088,.38), black = new T.MeshStandardMaterial({color:0x0c0809,roughness:.6});
    const hide = leatherMap(); hide.repeat.set(14,1.4);
    const leather = new T.MeshStandardMaterial({color:0x2c0d0f,map:hide,bumpMap:hide,bumpScale:.8,roughness:.38,envMap,envMapIntensity:.3});
    const plane = new T.PlaneGeometry(), ball = new T.SphereGeometry(1,18,14), cube = new T.BoxGeometry();
    function put(geo, material, x, y, z, sx = 1, sy = sx, sz = sx, parent = scene) {
        const mesh = new T.Mesh(geo,material);
        mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz); mesh.castShadow = mesh.receiveShadow = !material.transparent; parent.add(mesh);
        return mesh;
    }
    const soft = paint(128,128,ctx => { const g = ctx.createRadialGradient(64,64,0,64,64,64); g.addColorStop(0,'#fff'); g.addColorStop(.45,'#ffffff90'); g.addColorStop(1,'#fff0'); ctx.fillStyle = g; ctx.fillRect(0,0,128,128); });
    const light = (color, opacity, map = soft) => new T.MeshBasicMaterial({color,map,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false});
    const shade = (x, z, w, d) => { put(plane,new T.MeshBasicMaterial({map:soft,color:0,transparent:true,opacity:.7,depthWrite:false}),x,.024,z,w,d,1).rotation.x = -Math.PI/2; };

    // --- shell ----------------------------------------------------------------
    const boards = textured('wood',0x5a3a28,.03); boards.roughness = .42; boards.envMap = envMap; boards.envMapIntensity = .2;
    const paper = new T.MeshStandardMaterial({map:wallpaperMap(),color:0x8d7468,roughness:.85});
    const kit = new Kit(901,{ground:.6}), r = dice(17);
    for (let i=0;i<17;i++) kit.box('timber',(i-8)*X*2/17,-.03,mid,X*2/17-.012,.06,deep,{along:2,tone:r(.32,.5),soft:0});
    const carpet = carpetMap(), rug = new T.MeshStandardMaterial({map:carpet,bumpMap:carpet,bumpScale:1.2,color:0x9b6a62,roughness:.97});
    { const geo = new T.PlaneGeometry(4.9,4.5), uv = geo.attributes.uv; for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*2,uv.getY(i)*1.85); put(geo,rug,0,.014,-.15).rotation.x = -Math.PI/2; for (const s of [-1,1]) { kit.box('brass',s*2.45,.012,-.15,.03,.012,4.5,{tone:.6}); kit.box('brass',0,.012,-.15+s*2.25,4.9,.012,.03,{tone:.6}); } }
    for (const [x,z,yaw,length] of [[0,back,0,X*2],[0,front,Math.PI,X*2],[-X,mid,Math.PI/2,deep],[X,mid,-Math.PI/2,deep]]) {
        const geo = new T.PlaneGeometry(length,H-1), uv = geo.attributes.uv, nx = Math.sin(yaw), nz = Math.cos(yaw);
        for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*length/1.35,uv.getY(i)*(H-1)/2.7);
        put(geo,paper,x,1+(H-1)/2,z).rotation.y = yaw;
        const at = (q, y, out, w, h, d, mat, extra) => kit.box(mat,x+nz*q+nx*out,y,z-nx*q+nz*out,w,h,d,{ry:yaw,...extra});
        at(0,.5,.03,length,1,.06,'beam',{along:0,tone:.6}); at(0,.09,.08,length,.18,.07,'timber',{along:0,tone:.42}); at(0,1.02,.09,length,.09,.13,'timber',{along:0,tone:.5}); at(0,H-.12,.09,length,.24,.16,'timber',{along:0,tone:.4});
        const n = Math.round(length/.95); for (let i=0;i<n;i++) { const q = (i+.5)*length/n-length/2, w = length/n-.18; at(q,.55,.085,w,.56,.03,'timber',{tone:.45}); at(q,.55,.105,w-.18,.38,.02,'timber',{tone:.6}); }
    }
    put(plane,black,0,H,mid,X*2,deep,1).rotation.x = Math.PI/2;
    for (let x=-2.8;x<3;x+=1.4) kit.box('beam',x,H-.09,mid,.2,.2,deep,{tone:.4});

    // --- the table --------------------------------------------------------------
    const {rx,rz} = DESK, oval = (a, b) => new T.CatmullRomCurve3(Array.from({length:48},(_,i) => new T.Vector3(Math.cos(i*TAU/48)*a,0,Math.sin(i*TAU/48)*b)),true);
    const walnut = textured('wood',0x4a2817,.03); Object.assign(walnut,{roughness:.36,envMap,envMapIntensity:.3});
    const skirt = new T.CylinderGeometry(1,.9,.2,64); skirt.scale(rx,1,rz); put(skirt,walnut,0,TOP-.115,0);
    const geo = new T.CircleGeometry(1,72); geo.scale(rx,rz,1); const cloth = lairCloth();
    put(geo,new T.MeshStandardMaterial({map:cloth,bumpMap:cloth,bumpScale:.7,roughness:.93,color:0xa8a0a0}),0,TOP,0).rotation.x = -Math.PI/2;
    put(new T.TubeGeometry(oval(rx+.03,rz+.03),110,.09,12,true),leather,0,TOP+.012,0);
    put(new T.TubeGeometry(oval(rx-.066,rz-.066),110,.013,8,true),brass,0,TOP+.012,0); put(new T.TubeGeometry(oval(rx+.055,rz+.055),110,.016,8,true),brass,0,TOP-.08,0);
    const leg = new T.LatheGeometry([[0,0],[.42,0],[.44,.05],[.3,.08],[.16,.13],[.14,.2],[.22,.28],[.21,.32],[.13,.37],[.18,.43],[.36,.48],[.38,.52],[0,.52]].map(p => new T.Vector2(...p)),28);
    for (const s of [-.8,.8]) kit.add('timber',leg.clone(),s,0,0,0,0,0,{tone:.5});
    shade(0,0,4.6,3.4); shade(0,THRONE.z,2,1.7);

    // --- two chairs --------------------------------------------------------------
    /** Buttoned leather with ears, tall enough to make anyone look small. */
    function wing(z, turn, w, h) {
        const g = new T.Group(); g.position.set(0,0,z); g.rotation.y = turn; scene.add(g);
        const s = new T.Shape(); s.moveTo(-w/2,0); s.lineTo(-w/2,h*.8); s.bezierCurveTo(-w*.52,h*1.02,-w*.2,h*.93,0,h*1.06); s.bezierCurveTo(w*.2,h*.93,w*.52,h*1.02,w/2,h*.8); s.lineTo(w/2,0); s.closePath();
        const slab = new T.ExtrudeGeometry(s,{depth:.1,bevelSize:.05,bevelThickness:.05,bevelSegments:4,curveSegments:20}), uv = slab.attributes.uv;
        for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*.12,uv.getY(i));
        put(slab,leather,0,.3,-.4,1,1,1,g).rotation.x = -.1;
        const rim = new T.TubeGeometry(new T.CatmullRomCurve3(s.getPoints(24).map(p => new T.Vector3(p.x*1.05,p.y*1.02,0))),90,.022,8,false); put(rim,brass,0,.3,-.26,1,1,1,g).rotation.x = -.1;
        const studs = []; for (let row=0;row<6;row++) for (let k=0;k<(row%2 ? 4 : 5);k++) studs.push([(k-(row%2 ? 1.5 : 2))*w*.19,.2+row*h*.13]);
        const pins = new T.InstancedMesh(new T.SphereGeometry(.02,10,8),brass,studs.length), m = new T.Matrix4(); studs.forEach(([x,y],i) => pins.setMatrixAt(i,m.makeTranslation(x,.3+y,-.24+y*-.1))); g.add(pins);
        put(new T.CylinderGeometry(w*.52,w*.55,.16,36),leather,0,.24,.02,1,1,.86,g);
        for (const q of [-1,1]) { put(new T.CapsuleGeometry(.075,.42,6,14).rotateX(Math.PI/2),leather,q*w*.52,.5,.0,1,1,1,g); put(new T.CylinderGeometry(.055,.07,.34,14),leather,q*w*.52,.32,.18,1,1,1,g); put(new T.SphereGeometry(.05,14,10),brass,q*w*.52,.5,.27,1,1,1,g); for (const f of [-1,1]) put(new T.CylinderGeometry(.03,.018,.18,10),brass,q*w*.4,.08,f*.3,1,1,1,g); }
        return g;
    }
    wing(THRONE.z,0,1.12,1.5);
    // The guest gets a stool that is a little too small.
    put(new T.CylinderGeometry(.25,.28,.1,26),leather,0,.36,rz+.55); put(new T.CylinderGeometry(.04,.17,.32,16),brass,0,.16,rz+.55); shade(0,rz+.55,1.1,1.1);

    // --- the wall behind him ---------------------------------------------------------
    // A cat's coat, spread out and nailed to dark boards. The cat is no longer in it.
    const trophy = new T.Group(); trophy.position.set(0,2.06,back+.1); scene.add(trophy);
    {
        const boardsKit = new Kit(905,{ground:1}); for (let i=0;i<5;i++) boardsKit.box('timber',0,(i-2)*.4,0,3.1-Math.abs(i-2)*.12,.385,.07,{along:0,tone:.42+.05*(i%2),rz:(i%2 ? .006 : -.004)});
        for (const s of [-1,1]) boardsKit.box('beam',s*1.05,0,-.03,.14,2.02,.05,{tone:.5}); trophy.add(boardsKit.build(false));
        const {map,bump} = peltMap(), skin = new T.PlaneGeometry(2.9,1.94,60,40), p = skin.attributes.position, q = dice(4);
        for (let i=0;i<p.count;i++) { const x = p.getX(i), y = p.getY(i), edge = Math.min(1,Math.hypot(x/1.35,y/.95)); p.setZ(i,.055+.03*Math.sin(x*7+y*3)*Math.sin(y*6-x*2)+.05*(1-edge)+.05*edge**6*(.5+.5*Math.sin(Math.atan2(y,x)*9))+q(0,.004)+.1*Math.exp(-(((x+0)/.24)**2+((y-.62)/.22)**2))); }
        skin.computeVertexNormals();
        put(skin,new T.MeshStandardMaterial({map,bumpMap:bump,bumpScale:3,roughness:.95,alphaTest:.45,side:T.DoubleSide}),0,0,.03,1,1,1,trophy);
        for (const [x,y] of [[-1.2,.52],[1.2,.52],[-1.22,-.55],[1.22,-.55],[-.2,.8],[.2,.8],[0,-.9]]) { const n = put(new T.CylinderGeometry(.026,.018,.05,10).rotateX(Math.PI/2),steel,x,y,.13,1,1,1,trophy); n.rotation.set(q(-.2,.2),q(-.2,.2),0); }
        // Its collar still hangs from the lowest nail.
        const collar = put(new T.TorusGeometry(.13,.017,8,30),new T.MeshStandardMaterial({color:0x9c1c22,roughness:.6}),0,-1.02,.15,1,1.15,1,trophy); collar.rotation.x = -.15; put(ball,brass,0,-1.2,.17,.036,.036,.036,trophy);
    }
    // Names of earlier guests, one collar each
    const names = ['MITTENS','DUKE','SHADOW','KING','TIGER','LUCKY'];
    names.forEach((name,i) => {
        const x = -3.3+(i%3)*.62, up = i < 3 ? .5 : -.12, z = back+.16;
        const tag = paint(128,48,ctx => { ctx.fillStyle = '#b08a49'; ctx.fillRect(0,0,128,48); ctx.fillStyle = '#1c0f08'; ctx.font = `bold 24px ${SERIF}`; ctx.textAlign = 'center'; ctx.fillText(name,64,32); });
        const ring = put(new T.TorusGeometry(.105,.014,8,26),new T.MeshStandardMaterial({color:[0x23405f,0x5f2320,0x26261f,0x5b4a1c,0x3e2350,0x1f4a35][i],roughness:.65}),x,1.72+up,z,1,1.2,1); ring.rotation.z = r(-.1,.1);
        put(new T.PlaneGeometry(.25,.095),new T.MeshStandardMaterial({map:tag,roughness:.45,emissive:0xffffff,emissiveMap:tag,emissiveIntensity:.16}),x,1.44+up,z+.01); kit.rod('steel',x,1.86+up,z-.02,.01,.08,{rx:Math.PI/2}); if (i%2) put(ball,brass,x,1.585+up,z,.024);
    });

    // --- corners -----------------------------------------------------------------------
    { // A safe with its door ajar would be careless. This one is shut.
        const x = -3.05, z = back+.5; kit.box('steel',x,.62,z,1,1.2,.8,{soft:.04,tone:.3}); kit.box('steel',x,.64,z+.41,.84,1.02,.05,{soft:.03,tone:.42}); kit.box('beam',x,.04,z,1.1,.08,.9);
        put(new T.TorusGeometry(.13,.016,8,28),brass,x+.1,.68,z+.47); for (let i=0;i<3;i++) { const a = i*TAU/6; kit.rod('brass',x+.1,.68,z+.47,.012,.26,{rz:a}); } put(new T.CylinderGeometry(.06,.06,.03,24).rotateX(Math.PI/2),brass,x-.2,.8,z+.45); shade(x,z,1.7,1.5);
        for (let i=0;i<6;i++) kit.box('brass',x-.25+(i%3)*.22,1.27+(i > 2 ? .085 : 0),z,.2,.08,.36,{soft:.02,tone:.7}); }
    { // Glass cabinet, mostly milk
        const x = 3.05, z = back+.42; kit.box('beam',x,1,z,1.05,2,.55,{tone:.45}); for (let i=0;i<3;i++) kit.box('timber',x,.5+i*.5,z+.2,.92,.03,.24,{along:0,tone:.6});
        const glass = [0x24583a,0x6a2c16,0x9a7c42].map(color => new T.MeshStandardMaterial({color,roughness:.12,envMap,envMapIntensity:.9})), flask = new T.LatheGeometry([[0,0],[.055,0],[.06,.02],[.06,.18],[.024,.25],[.022,.33],[0,.33]].map(p => new T.Vector2(...p)),14);
        for (let i=0;i<12;i++) put(flask,glass[i%3],x-.36+(i%4)*.24,.52+(i/4|0)*.5,z+.3+r(-.03,.03),r(.85,1.1)); shade(x,z,1.7,1.3); }
    // Red leather double door behind the guest
    for (const s of [-1,1]) { kit.box('beam',s*.94,1.2,front-.1,.2,2.4,.2,{tone:.5}); put(cube,leather,s*.42,1.15,front-.08,.82,2.2,.08); for (let i=0;i<18;i++) kit.add('brass',new T.SphereGeometry(.018,8,6),s*(.12+(i%3)*.3),.35+(i/3|0)*.33,front-.13); }
    kit.box('beam',0,2.42,front-.1,2.1,.2,.24,{tone:.5});
    // Marks of guests who did not want to leave
    const scratch = paint(256,256,ctx => { ctx.lineCap = 'round'; for (let k=0;k<4;k++) for (let i=0;i<4;i++) { ctx.strokeStyle = `rgba(214,170,120,${.35+.1*(i%3)})`; ctx.lineWidth = 2.5; const x = 40+k*52+i*9, y = 30+k*17; ctx.beginPath(); ctx.moveTo(x,y); ctx.quadraticCurveTo(x+9,y+60,x+2,y+110+i*8); ctx.stroke(); } });
    for (const [x,z,s,a] of [[.95,2.85,.9,.4],[-1.15,3.02,.75,-.3]]) { const m = put(plane,new T.MeshStandardMaterial({map:scratch,transparent:true,depthWrite:false,roughness:.9}),x,.02,z,s,s,1); m.rotation.set(-Math.PI/2,0,a); }
    const stain = paint(256,256,ctx => { const q = dice(9); for (let i=0;i<60;i++) { const a = q(0,TAU), d = q(0,1)**2*105, s = i < 12 ? q(16,38) : q(1,7); ctx.fillStyle = `rgba(${38+q(0,20)|0},4,5,${q(.5,.85)})`; ctx.beginPath(); ctx.ellipse(128+Math.cos(a)*d*(i < 12 ? .35 : 1),128+Math.sin(a)*d*(i < 12 ? .3 : 1),s,s*q(.6,1),a,0,TAU); ctx.fill(); } });
    for (const [x,z,s,a] of [[1.95,1.35,1.3,.5],[-2.75,-.7,.9,2],[.6,back+.75,1.1,1]]) { const m = put(plane,new T.MeshStandardMaterial({map:stain,transparent:true,depthWrite:false,roughness:.32}),x,.027,z,s,s,1); m.rotation.set(-Math.PI/2,0,a); }
    scene.add(kit.build());

    // --- one lamp ------------------------------------------------------------------------
    const pendant = new T.Group(); pendant.position.set(0,H,0); scene.add(pendant);
    const enamel = new T.MeshStandardMaterial({color:0x14261f,roughness:.25,metalness:.4,envMap,envMapIntensity:.6,side:T.DoubleSide}), bulb = new T.MeshBasicMaterial({color:0xfff0cf}), DROP = .78;
    put(new T.LatheGeometry([[.05,.34],[.09,.33],[.12,.27],[.32,.12],[.46,0],[.47,-.03],[.44,-.03],[.31,.09],[.1,.24]].map(p => new T.Vector2(...p)),36),enamel,0,-DROP,0,1,1,1,pendant).castShadow = false;
    put(ball,bulb,0,-DROP+.02,0,.08,.08,.08,pendant).castShadow = false; put(new T.CylinderGeometry(.01,.01,DROP-.3,6),black,0,-(DROP-.3)/2,0,1,1,1,pendant);
    const ramp = paint(8,128,ctx => { const g = ctx.createLinearGradient(0,0,0,128); g.addColorStop(0,'#fff'); g.addColorStop(1,'#000'); ctx.fillStyle = g; ctx.fillRect(0,0,8,128); });
    const beam = put(new T.CylinderGeometry(.42,1.75,1.95,44,1,true),light(0xffc887,.07,ramp),0,-DROP-.97,0,1,1,.8,pendant), glare = new T.Sprite(new T.SpriteMaterial({map:soft,color:0xffb768,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending,fog:false})); glare.position.set(0,-DROP,0); glare.scale.setScalar(1.3); pendant.add(glare);
    const spot = new T.SpotLight(0xffd3a0,44,9,.98,.7,1.5); spot.castShadow = true; spot.shadow.mapSize.setScalar(shadowRes(1024)); spot.shadow.bias = -.001; spot.shadow.normalBias = .02; spot.shadow.radius = 5; Object.assign(spot.shadow.camera,{near:.4,far:7});
    spot.position.set(0,-DROP+.02,0); pendant.add(spot); const target = new T.Object3D(); target.position.set(0,-H,0); pendant.add(target); spot.target = target;
    // What the lamp leaves over: light thrown back by the cloth, and a trace of red from the back wall.
    const bounce = new T.PointLight(0xffa368,3.6,4.6,1.5); bounce.position.set(0,TOP+.5,-.25); scene.add(bounce);
    const ember = new T.PointLight(0xff3a26,2.2,4,1.6); ember.position.set(0,1.1,back+.9); scene.add(ember);
    const ambient = new T.HemisphereLight(0x8a6a66,0x2a1512,.5); scene.add(ambient);
    // A street lamp somewhere outside, cut up by blinds
    const slats = paint(128,256,ctx => { ctx.fillStyle = '#000'; ctx.fillRect(0,0,128,256); for (let i=0;i<11;i++) { const g = ctx.createLinearGradient(0,i*23,0,i*23+15); g.addColorStop(0,'#000'); g.addColorStop(.5,'#fff'); g.addColorStop(1,'#000'); ctx.fillStyle = g; ctx.fillRect(8,i*23,112,15); } });
    const blinds = put(new T.PlaneGeometry(1.5,1.7),light(0x7f9cc4,.085,slats),X-.03,1.95,-.6); blinds.rotation.set(0,-Math.PI/2,0); blinds.geometry.applyMatrix4(new T.Matrix4().makeShear(0,0,.35,0,0,0));
    const rd = dice(8), smoke = Array.from({length:coarse ? 4 : 9},() => { const s = new T.Sprite(new T.SpriteMaterial({map:soft,color:0xc9a58c,transparent:true,opacity:.05,depthWrite:false,fog:false})); s.scale.set(rd(1.6,2.8),rd(.5,1),1); s.userData = {x:rd(-1.6,1.6),y:rd(1.4,2.4),z:rd(-1.4,1.2),s:rd(.03,.09)}; scene.add(s); return s; });
    const dust = new T.BufferGeometry(); dust.setAttribute('position',new T.BufferAttribute(new Float32Array(Array.from({length:240},(_,i) => i%3 === 1 ? rd(.7,2.4) : rd(-1.3,1.3))),3));
    const motes = new T.Points(dust,new T.PointsMaterial({map:soft,color:0xffcf9a,size:.022,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending})); scene.add(motes);

    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let power = 1, goal = 1, rage = 0, anger = 0, stutter = 0, push = 0;
    const warm = new T.Color(0xffd3a0), red = new T.Color(0xff7a55);
    return {scene,envMap,brass,reels:[],levers:[],trophy,
        lit:{x:0,z:0},
        /** The lamp fades to `n`. At once with `now`. */
        lamp(n, now = false) { goal = n; if (now) power = n; },
        /** 0 at the start of the night, 1 near its end. */
        mood(n) { anger = n; },
        flicker(seconds) { stutter = Math.max(stutter,seconds); },
        /** Somebody hit the table. */
        knock(n = 1) { push = n; },
        cheer() {},hush() {},
        animate(dt, time) {
            power += (goal-power)*(1-Math.exp(-dt*5)); rage += (anger-rage)*(1-Math.exp(-dt)); stutter = Math.max(0,stutter-dt); push *= Math.exp(-dt*.9);
            const k = power*(stutter ? .3+.7*Math.abs(Math.sin(time*27)*Math.sin(time*11)) : 1), sway = still.matches ? 0 : .02+.03*rage+.16*push;
            pendant.rotation.set(Math.sin(time*1.5)*sway*.5,0,Math.sin(time*1.9)*sway);
            spot.intensity = 44*k; bounce.intensity = 3.6*k; ambient.intensity = .22+.5*k; ember.intensity = 1.2+1.4*power+2.4*rage*(.8+.2*Math.sin(time*2.4));
            spot.color.copy(warm).lerp(red,rage*.55); bulb.color.setRGB(k,.92*k,.76*k); glare.material.opacity = .5*k; beam.material.opacity = .07*k; motes.material.opacity = .55*k;
            for (const s of smoke) { const u = s.userData; s.position.set(u.x+Math.sin(time*u.s*2+u.z)*.9,u.y+.12*Math.sin(time*u.s*3+u.x),u.z); s.material.opacity = .015+.04*k; }
            motes.rotation.y = time*.02;
        }};
}
