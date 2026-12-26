import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {Kit,barrel,crate,dice,sacks} from './heistProps.js';
import {ringLight} from './ringLight.js';
import {textured} from '../systems/surfaces.js';

// Household things in rat hands: cover, weapons, gear and the Sardine Tank.
const TAU = Math.PI*2, cache = new Map();
const keep = (key,make) => { if (!cache.has(key)) cache.set(key,make()); return cache.get(key); };
export const plain = (color,roughness = .7,extra = {}) => new T.MeshStandardMaterial({color,roughness,...extra});
const metal = (color,roughness = .35) => new T.MeshStandardMaterial({color,roughness,metalness:.85,envMap:ringLight(),envMapIntensity:1.6});
export const paint = {
    get tin() { return keep('tin',() => metal(0xb9bec2)); }, get brass() { return keep('brass',() => metal(0xd7a04a)); }, get dark() { return keep('dark',() => metal(0x565b60,.5)); },
    get wood() { return keep('wood',() => textured('wood',0xc79260)); }, get red() { return keep('red',() => plain(0xc23a2b,.45)); }, get black() { return keep('black',() => plain(0x1d1b1e,.75)); },
    get cork() { return keep('cork',() => plain(0xc99a63,.95)); }, get rubber() { return keep('rubber',() => plain(0xe2664d,.6)); }, get blue() { return keep('blue',() => plain(0x3d8fc4,.35)); },
    get card() { return keep('card',() => plain(0xb98a56,.95)); }, get green() { return keep('green',() => plain(0x5c7a3c,.7)); }, get white() { return keep('white',() => plain(0xf4ecd9,.8)); }
};
export function mesh(parent,geometry,material,x = 0,y = 0,z = 0,shadow = true) {
    const m = new T.Mesh(geometry,material); m.position.set(x,y,z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
export function picture(w,h,draw) {
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    draw(canvas.getContext('2d'),w,h);
    const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
    return map;
}
const box = (w,h,d) => new T.BoxGeometry(w,h,d), tube = (r,l,top = r,sides = 20) => new T.CylinderGeometry(top,r,l,sides);

function label(name,color,word,ink = '#fff3d6') {
    return keep('label'+name,() => plain(0xffffff,.6,{map:picture(1024,256,(c,w,h) => {
        c.fillStyle = color; c.fillRect(0,0,w,h); c.fillStyle = '#f3e2b8'; c.fillRect(0,18,w,10); c.fillRect(0,h-28,w,10);
        c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 104px Oswald,Impact,sans-serif';
        for (const x of [w/4,w*3/4]) c.fillText(word,x,h/2+6,w/2-40);
    })}));
}
/** Cover, all of it low enough to look over and tall enough to stop a cork. */
const COVER = {
    crate:(w,d,i) => crate(i+3), barrel:(w,d,i) => barrel(i+3), sacks:(w,d,i) => sacks(i+3),
    tin(w,d,i) {
        const g = new T.Group(), kinds = [['beans','#a8442a','BEANS'],['tuna','#2b5f7e','TUNA'],['peas','#4f7a35','PEAS']], [name,color,word] = kinds[i%3];
        mesh(g,tube(.44,.8,.44,36),label(name,color,word),0,.44,0); mesh(g,tube(.45,.03,.45,36),paint.tin,0,.86,0); mesh(g,tube(.45,.05,.45,36),paint.tin,0,.03,0);
        for (const y of [.05,.85]) mesh(g,new T.TorusGeometry(.45,.022,8,36),paint.tin,0,y,0).rotation.x = Math.PI/2;
        return g;
    },
    spool(w,d,i) {
        const g = new T.Group(), thread = keep('thread'+i%3,() => plain([0xb8433a,0x3f6f9e,0xd8a53c][i%3],.9));
        for (const y of [.06,.88]) mesh(g,tube(.48,.12,.44,32),paint.wood,0,y,0);
        for (let k=0;k<9;k++) mesh(g,new T.TorusGeometry(.35,.05,7,30),thread,0,.17+k*.077,0).rotation.x = Math.PI/2;
        mesh(g,tube(.35,.7),thread,0,.47,0);
        return g;
    },
    table(w,d,i) {
        // A ruler on two stacks of buttons.
        const g = new T.Group(), ruler = keep('ruler',() => plain(0xffffff,.6,{map:picture(1024,256,(c,W,H) => {
            c.fillStyle = '#e0b566'; c.fillRect(0,0,W,H); c.fillStyle = '#3d2814'; c.font = '600 60px Oswald,sans-serif';
            for (let k=0;k<41;k++) c.fillRect(k*25,0,4,k%5 ? 46 : 84); for (let k=1;k<9;k++) c.fillText(String(k),k*125-16,150);
        })}));
        mesh(g,box(w,.09,d),[paint.wood,paint.wood,ruler,paint.wood,paint.wood,paint.wood],0,.78,0);
        for (const x of [-w*.33,w*.33]) for (let k=0;k<8;k++) mesh(g,tube(.36,.085,.36,24),[paint.red,paint.blue,paint.white,paint.green][(k+i)%4],x,.045+k*.09,0);
        const r = dice(i+5); for (const x of [-.7,.1,.8]) { mesh(g,tube(.11,.05,.15),paint.tin,x,.85,r(-.25,.25)); mesh(g,new T.SphereGeometry(.07,10,8),paint.cork,x,.89,0); }
        return g;
    },
    corks(w,d,i) {
        const g = new T.Group(), r = dice(i+11), cork = tube(.17,.42,.15,18);
        for (let layer=0;layer<3;layer++) { const n = 3-layer; for (let a=0;a<n;a++) for (const z of [-.42,0,.42]) { const m = mesh(g,cork,paint.cork,(a-(n-1)/2)*.37,.17+layer*.3,z+r(-.03,.03)); m.rotation.set(Math.PI/2,0,r(-.05,.05)); } }
        for (const x of [-.6,.6]) mesh(g,box(.06,.5,1.2),paint.wood,x,.25,0);
        return g;
    },
    soap(w,d,i) {
        const g = new T.Group(), color = [0xf2b8c6,0xbfe3d2,0xf1e3a6][i%3], bar = keep('soap'+i%3,() => new T.MeshPhysicalMaterial({color,roughness:.28,clearcoat:.5}));
        const shape = new T.CapsuleGeometry(.36,w-1.1,6,20); const m = mesh(g,shape,bar,0,.4,0); m.rotation.z = Math.PI/2; m.scale.set(1,1,1.25);
        mesh(g,box(w,.1,d),paint.blue,0,.05,0);
        for (let k=0;k<9;k++) mesh(g,new T.SphereGeometry(.05+.05*(k%3),12,8),paint.white,-w/2+.1+k*w/9,.13,.44*(k%2 ? 1 : -1));
        return g;
    },
    books(w,d,i) {
        const g = new T.Group(), r = dice(i+21); let y = 0;
        for (const [k,h] of [.26,.2,.24,.18].entries()) {
            const m = new T.Group(); m.position.y = y; m.rotation.y = r(-.06,.06); g.add(m);
            const cover = [paint.red,paint.green,paint.blue,paint.black][(k+i)%4], W = w-r(.02,.16), D = d-r(.02,.1);
            mesh(m,box(W,.03,D),cover,0,.015,0); mesh(m,box(W,.03,D),cover,0,h-.015,0); mesh(m,box(.04,h,D),cover,-W/2+.02,h/2,0); mesh(m,box(W-.08,h-.06,D-.06),paint.white,0,h/2,0);
            y += h;
        }
        return g;
    },
    matchbox(w,d,i) {
        const g = new T.Group();
        mesh(g,box(w,.6,d),label('match','#d8a636','MATCHES','#9e2a1c'),0,.32,0); mesh(g,box(w+.02,.36,d*.96),paint.black,0,.32,0);
        mesh(g,box(w*.94,.12,d*.94),paint.white,0,.68,0); mesh(g,box(w*.8,.12,d*.24),paint.red,0,.76,-d*.32);
        for (let k=0;k<3;k++) { const m = mesh(g,box(.05,.05,1.1),paint.wood,-.3+k*.25,.78,.35); m.rotation.y = .2*k-.2; mesh(m,new T.SphereGeometry(.05,8,6),paint.red,0,0,-.55); }
        return g;
    }
};
export function cover(kind,w,d,i) { const key = kind+w+'/'+d+'/'+i%3; return keep('cover'+key,() => COVER[kind](w,d,i)).clone(); }

const soft = (w,h,d,r = .012) => new RoundedBoxGeometry(w,h,d,3,Math.min(r,w*.45,h*.45,d*.45));
const ringOf = (r,t,arc = TAU) => new T.TorusGeometry(r,t,8,28,arc);
/** A flat shape drawn in length and height, cut out of a board `wide` thick with rounded edges. */
function plank(points,wide,edge = .008) {
    const s = new T.Shape(); points.forEach(([z,y],i) => i ? s.lineTo(z,y) : s.moveTo(z,y)); s.closePath();
    return new T.ExtrudeGeometry(s,{depth:wide-edge*2,bevelEnabled:true,bevelSize:edge,bevelThickness:edge,bevelSegments:3}).translate(0,0,-wide/2+edge).rotateY(-Math.PI/2);
}
/** Turned along +z from pairs of radius and length. */
const turned = (points,sides = 26) => new T.LatheGeometry(points.map(([r,z]) => new T.Vector2(r,z)),sides).rotateX(Math.PI/2);
/** A crown cap with its crimped skirt, lying flat. */
export function capGeometry(r = .13) {
    const g = new T.CylinderGeometry(r,r*1.14,r*.46,63,3), {position} = g.attributes;
    for (let i=0;i<position.count;i++) {
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i), l = Math.hypot(x,z), low = T.MathUtils.smoothstep(r*.16-y,0,r*.36);
        if (l > r*.5) { const k = 1+.075*low*Math.cos(Math.atan2(z,x)*21); position.setX(i,x*k); position.setZ(i,z*k); }
    }
    g.computeVertexNormals(); return g;
}
export const corkGeometry = (r = .042) => turned([[0,-r*1.2],[r*.7,-r*1.2],[r*.82,-r*1.05],[r,r*1.05],[r*.9,r*1.2],[0,r*1.2]],16);
/** A ball of yarn: a core with wraps running every way. */
export function yarnBall(r,material) {
    const g = new T.Group(), turn = dice(17); mesh(g,new T.SphereGeometry(r*.93,18,12),material);
    for (let i=0;i<13;i++) mesh(g,new T.TorusGeometry(r*(.93-.02*(i%3)),r*.085,6,30),material,0,0,0,false).rotation.set(turn(0,TAU),turn(0,TAU),0);
    return g;
}
const candy = () => keep('candy',() => plain(0xffffff,.4,{map:(() => { const map = picture(128,128,(c,w) => { c.fillStyle = '#fbf3e4'; c.fillRect(0,0,w,w); c.fillStyle = '#d23a35'; for (let i=-1;i<3;i++) { c.beginPath(); c.moveTo(0,i*64); c.lineTo(w,i*64+64); c.lineTo(w,i*64+96); c.lineTo(0,i*64+32); c.fill(); } }); map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(1,3); return map; })()}));
const walnut = () => keep('walnut',() => textured('wood',0x8a5230)), chrome = () => keep('chrome',() => metal(0xe4e9ee,.16)), leather = () => keep('leather',() => plain(0x4a2a1c,.85)), glow = () => keep('rayglow',() => new T.MeshBasicMaterial({color:0x63ffe0}));

/** Weapons point along +z. `muzzle` is where the shot leaves and `hot` the colour of its flash. */
export const WEAPON_MODELS = {
    // A clothes peg, a carved grip and three stretched rubber bands.
    pistol() {
        const g = new T.Group();
        mesh(g,plank([[-.13,-.1],[-.075,-.115],[-.035,.012],[.03,.028],[.225,.036],[.235,.08],[-.1,.085],[-.125,.05]],.056),paint.wood);
        mesh(g,plank([[-.128,-.09],[-.082,-.1],[-.05,0],[-.105,.02]],.066,.012),leather()); for (let i=0;i<3;i++) mesh(g,soft(.07,.008,.056,.004),paint.brass,0,-.075+i*.03,-.1+i*.01,false).rotation.x = .28;
        const guard = mesh(g,ringOf(.034,.006),paint.brass,0,-.008,.005); guard.rotation.y = Math.PI/2; mesh(g,soft(.012,.036,.012,.004),paint.dark,0,0,.004).rotation.x = -.35;
        for (const s of [-1,1]) { mesh(g,soft(.018,.022,.13,.006),paint.wood,0,.1+s*.013,-.055).rotation.x = s*.13; mesh(g,new T.SphereGeometry(.011,10,8),paint.brass,s*.031,.06,.15); mesh(g,new T.SphereGeometry(.009,10,8),paint.brass,s*.031,.055,-.02); }
        const spring = mesh(g,ringOf(.017,.005),chrome(),0,.1,-.05); spring.rotation.y = Math.PI/2; mesh(g,soft(.012,.032,.012,.004),paint.red,0,.1,.205);
        for (const [y,m] of [[.09,paint.rubber],[.102,paint.blue],[.112,keep('band',() => plain(0xe8c23a,.55))]]) for (const s of [-1,1]) { const b = mesh(g,tube(.0055,.255,.0055,6),m,s*(.021+y*.03),y,.075,false); b.rotation.x = Math.PI/2; b.rotation.z = s*.02; }
        return Object.assign(g,{muzzle:.27,hot:0xffd9a0});
    },
    // Two bottle necks on a walnut stock, corks on strings.
    shotgun() {
        const g = new T.Group(), bottle = keep('bottle',() => new T.MeshPhysicalMaterial({color:0x3f7d42,roughness:.12,clearcoat:1,transparent:true,opacity:.86,envMap:ringLight(),envMapIntensity:1.4}));
        for (const s of [-1,1]) {
            mesh(g,turned([[.0,-.05],[.044,-.05],[.046,.06],[.044,.1],[.026,.17],[.025,.255],[.032,.258],[.032,.282],[.024,.285]]),bottle,s*.045,.075,0);
            const cork = mesh(g,corkGeometry(.026),paint.cork,s*.045,.075,.3); cork.name = 'cork'; mesh(g,tube(.003,.1,.003,5),paint.white,s*.075,.05,.27,false).rotation.x = 1.9;
            mesh(g,soft(.014,.03,.02,.004),chrome(),s*.03,.125,-.075).rotation.x = -.4;
        }
        for (const z of [.02,.13]) mesh(g,soft(.15,.018,.02,.006),paint.brass,0,.113,z); mesh(g,soft(.165,.05,.08,.016),paint.dark,0,.068,-.075);
        mesh(g,plank([[-.3,-.045],[-.27,-.08],[-.12,.02],[-.09,.03],[-.05,.045],[-.05,.09],[-.13,.092],[-.29,.055]],.062,.014),walnut()); mesh(g,soft(.066,.1,.016,.006),paint.rubber,0,0,-.297).rotation.x = .1;
        mesh(g,soft(.11,.045,.12,.018),walnut(),0,.03,.09); for (let i=0;i<4;i++) mesh(g,soft(.114,.007,.008,.003),leather(),0,.012,.05+i*.026,false);
        const guard = mesh(g,ringOf(.03,.006),paint.brass,0,.02,-.08); guard.rotation.y = Math.PI/2;
        return Object.assign(g,{muzzle:.36,hot:0xffe08a});
    },
    // A tomato tin with a mousetrap spring and a stack of caps on top.
    launcher() {
        const g = new T.Group();
        mesh(g,turned([[.0,-.1],[.082,-.1],[.09,-.092],[.082,-.08],[.082,.2],[.092,.212],[.084,.224],[.07,.224],[.07,-.02],[0,-.02]],34),paint.tin,0,.1,.03); mesh(g,tube(.084,.17,.084,34),label('caps','#b5352b','CAPS'),0,.1,.07).rotation.x = Math.PI/2;
        for (const z of [-.045,-.03,.17,.185]) mesh(g,ringOf(.084,.005),paint.tin,0,.1,z,false); mesh(g,new T.CircleGeometry(.068,26),paint.black,0,.1,.235,false);
        mesh(g,plank([[-.1,-.1],[-.045,-.11],[-.01,.01],[-.075,.02]],.056,.012),walnut()); const guard = mesh(g,ringOf(.034,.006),paint.brass,0,-.012,.02); guard.rotation.y = Math.PI/2;
        for (let k=0;k<5;k++) { const cap = mesh(g,capGeometry(.05),k%2 ? paint.red : paint.brass,0,.2+k*.022,-.01); cap.rotation.y = k; } for (const [x,z] of [[-.05,-.05],[.05,-.05],[-.05,.03],[.05,.03]]) mesh(g,tube(.004,.13,.004,6),chrome(),x*1.15,.24,z,false);
        for (let k=0;k<7;k++) mesh(g,ringOf(.026,.0045),chrome(),0,.1,-.11-k*.013,false); mesh(g,new T.SphereGeometry(.03,16,12),paint.red,0,.1,-.21); mesh(g,soft(.012,.034,.02,.004),paint.brass,0,.2,.21);
        return Object.assign(g,{muzzle:.32,hot:0xffa04a});
    },
    water() {
        const g = new T.Group(), body = keep('orange',() => new T.MeshPhysicalMaterial({color:0xf5832a,roughness:.28,clearcoat:.8})), lime = keep('lime',() => new T.MeshPhysicalMaterial({color:0x9ad13c,roughness:.3,clearcoat:.8}));
        const tank = keep('tank',() => new T.MeshPhysicalMaterial({color:0x9fe6ff,transparent:true,opacity:.38,roughness:.05,clearcoat:1,depthWrite:false})), wet = keep('wet',() => plain(0x2f9fe0,.12,{transparent:true,opacity:.85}));
        mesh(g,plank([[-.17,-.085],[-.11,-.1],[-.07,0],[.02,.01],[.19,.035],[.19,.09],[-.13,.105],[-.17,.06]],.075,.02),body); mesh(g,plank([[-.14,.03],[.12,.045],[.1,.07],[-.12,.075]],.084,.01),lime);
        mesh(g,new T.CapsuleGeometry(.066,.13,8,22),tank,0,.17,-.035).rotation.x = Math.PI/2; const water = mesh(g,new T.CapsuleGeometry(.056,.12,8,20),wet,0,.158,-.035,false); water.rotation.x = Math.PI/2; water.scale.set(1,1,.72);
        mesh(g,tube(.022,.04,.022),lime,0,.115,-.03); mesh(g,tube(.032,.018,.032),body,0,.237,-.035); for (const z of [-.12,.05]) mesh(g,ringOf(.064,.006),lime,0,.17,z,false);
        mesh(g,turned([[0,0],[.03,0],[.03,.04],[.018,.055],[.016,.12],[.024,.125],[.024,.145],[.01,.147]]),lime,0,.064,.19); mesh(g,tube(.012,.17,.012,10),chrome(),0,.012,.1).rotation.x = Math.PI/2; mesh(g,soft(.05,.045,.07,.016),lime,0,.006,.13);
        const guard = mesh(g,ringOf(.034,.008),body,0,-.012,-.035); guard.rotation.y = Math.PI/2;
        return Object.assign(g,{muzzle:.34,hot:0x9fe6ff});
    },
    // A pea pod feeding a striped straw.
    peas() {
        const g = new T.Group(), pod = keep('pod',() => plain(0x5f9e36,.5,{side:T.DoubleSide})), pea = keep('pea',() => plain(0x9bd94f,.35));
        const shell = mesh(g,new T.SphereGeometry(1,26,12,0,TAU,Math.PI*.36,Math.PI*.64),pod,0,.105,-.03); shell.scale.set(.056,.062,.2); for (let i=0;i<5;i++) mesh(g,new T.SphereGeometry([.026,.034,.037,.034,.026][i],14,10),pea,0,.122,-.155+i*.062);
        const rim = mesh(g,new T.TorusGeometry(1,.09,6,36),pod,0,.127,-.03,false); rim.rotation.x = Math.PI/2; rim.scale.set(.05,.185,.06);
        mesh(g,tube(.02,.34,.02,18),candy(),0,.075,.16).rotation.x = Math.PI/2; mesh(g,ringOf(.021,.005),paint.red,0,.075,.33,false); mesh(g,ringOf(.026,.008),paint.brass,0,.075,.06);
        mesh(g,plank([[-.09,-.09],[-.04,-.1],[-.005,.03],[.02,.05],[-.08,.055]],.05,.012),walnut()); const guard = mesh(g,ringOf(.032,.006),paint.brass,0,0,.02); guard.rotation.y = Math.PI/2;
        for (const s of [-1,1]) { const leaf = mesh(g,new T.SphereGeometry(.05,12,6),pod,s*.03,.14,-.235); leaf.scale.set(.5,.12,1.1); leaf.rotation.set(.5,s*.6,0); }
        return Object.assign(g,{muzzle:.35,hot:0xd6ff9a});
    },
    // Knitting needles hold the ball, a rubber sling throws it.
    yarn() {
        const g = new T.Group(), wool = keep('wool',() => plain(0xd94a78,.95));
        mesh(g,plank([[-.16,-.1],[-.1,-.115],[-.06,.01],[.14,.03],[.14,.07],[-.13,.065]],.06,.014),walnut()); const guard = mesh(g,ringOf(.034,.006),paint.brass,0,-.012,-.02); guard.rotation.y = Math.PI/2;
        for (const s of [-1,1]) { const n = mesh(g,tube(.009,.42,.009,10),paint.blue,s*.062,.1,.06); n.rotation.set(Math.PI/2-.08,0,-s*.14); mesh(g,new T.SphereGeometry(.018,12,10),paint.red,s*.034,.085,-.15); mesh(g,tube(.005,.2,.005,6),paint.rubber,s*.052,.12,.03,false).rotation.set(Math.PI/2,0,s*.42); }
        mesh(g,soft(.13,.03,.03,.01),paint.brass,0,.06,.09); const ball = yarnBall(.075,wool); ball.name = 'ball'; ball.position.set(0,.145,.09); g.add(ball);
        return Object.assign(g,{muzzle:.3,hot:0xffb3cf});
    },
    // A tin toy ray gun from the lab shelf.
    ufo() {
        const g = new T.Group(), shell = keep('ray',() => new T.MeshPhysicalMaterial({color:0x7a5cc4,roughness:.22,metalness:.35,clearcoat:1,envMap:ringLight(),envMapIntensity:1})), dome = keep('dome',() => new T.MeshPhysicalMaterial({color:0x8dffe4,transparent:true,opacity:.42,roughness:.05,clearcoat:1,depthWrite:false}));
        mesh(g,turned([[0,-.13],[.03,-.125],[.07,-.08],[.082,-.02],[.07,.04],[.04,.075],[.022,.09],[.018,.21],[0,.21]]),shell,0,.085,0); mesh(g,new T.SphereGeometry(.05,20,12,0,TAU,0,Math.PI/2),dome,0,.145,-.025); mesh(g,new T.SphereGeometry(.024,14,10),glow(),0,.158,-.025,false);
        const brim = mesh(g,new T.SphereGeometry(.12,30,10),chrome(),0,.085,-.022); brim.scale.set(1,.13,.85); for (let i=0;i<8;i++) mesh(g,new T.SphereGeometry(.009,8,6),glow(),.112*Math.cos(i*TAU/8),.097,-.022+.095*Math.sin(i*TAU/8),false);
        for (const [z,r] of [[.105,.046],[.14,.039],[.175,.032]]) mesh(g,ringOf(r,.0065),chrome(),0,.085,z); mesh(g,new T.SphereGeometry(.024,16,12),glow(),0,.085,.222,false);
        mesh(g,plank([[-.1,-.1],[-.05,-.11],[-.01,.03],[-.07,.04]],.05,.016),paint.red); const guard = mesh(g,ringOf(.03,.006),chrome(),0,-.005,.012); guard.rotation.y = Math.PI/2; const tail = mesh(g,tube(.004,.09,.004,6),chrome(),0,.13,-.13); tail.rotation.x = -.7; mesh(g,new T.SphereGeometry(.013,10,8),glow(),0,.165,-.159,false);
        return Object.assign(g,{muzzle:.3,hot:0x63ffe0});
    }
};
/** Rat gear, sized for a rat of scale .3 facing -z. */
export const GEAR = {
    popgun() {
        const g = new T.Group();
        mesh(g,turned([[0,-.02],[.034,-.02],[.036,.05],[.028,.07],[.026,.22],[.038,.25],[.036,.262],[.024,.262]],18),paint.dark,0,0,-.03).rotation.y = Math.PI; mesh(g,turned([[.039,0],[.041,.012],[.039,.024]],18),paint.red,0,0,-.27); mesh(g,new T.SphereGeometry(.026,12,8),keep('hotpea',() => new T.MeshBasicMaterial({color:0xff8a3a})),0,0,-.285,false);
        mesh(g,plank([[-.02,-.085],[.025,-.09],[.02,-.005],[-.05,0]],.036),walnut()); mesh(g,soft(.03,.045,.12,.012),walnut(),0,-.012,.06); mesh(g,tube(.022,.03,.022,12),paint.brass,0,.038,-.02);
        return g;
    },
    lid() {
        const g = new T.Group(), face = new T.Group(); g.add(face); face.rotation.x = Math.PI/2;
        mesh(face,new T.SphereGeometry(.62,32,8,0,TAU,0,.6),paint.tin,0,-.51,0); mesh(face,new T.TorusGeometry(.352,.018,8,40),paint.dark,0,0,0).rotation.x = Math.PI/2; mesh(face,tube(.05,.07,.065),paint.black,0,.13,0);
        g.rotation.y = Math.PI; return g;
    },
    rifle() { const g = new T.Group(); mesh(g,tube(.016,.72,.016,10),paint.dark,0,0,-.22).rotation.x = Math.PI/2; mesh(g,box(.05,.07,.2),paint.wood,0,-.02,.1); mesh(g,tube(.026,.14,.03),paint.brass,0,.06,-.02).rotation.x = Math.PI/2; return g; },
    thimble() { const g = new T.Group(); mesh(g,new T.SphereGeometry(.105,18,9,0,TAU,0,Math.PI/2),paint.tin); mesh(g,new T.TorusGeometry(.105,.012,7,24),paint.tin).rotation.x = Math.PI/2; return g; },
    peak() { const g = new T.Group(); mesh(g,tube(.085,.06,.11,20),paint.red,0,.03,0); mesh(g,tube(.118,.016,.118,20),paint.red,0,.066,0); mesh(g,box(.13,.01,.07),paint.black,0,.008,-.1).rotation.x = .2; mesh(g,new T.OctahedronGeometry(.02),paint.brass,0,.045,-.103); return g; },
    flag() { const g = new T.Group(); mesh(g,tube(.012,.62,.012,6),paint.wood,0,.31,0); const cloth = mesh(g,new T.PlaneGeometry(.34,.24,8,1),keep('flag',() => plain(0xffffff,.9,{side:T.DoubleSide})),.17,.5,0); cloth.name = 'cloth'; return g; }
};
export function heart() {
    const s = new T.Shape(); s.moveTo(0,-.2); s.bezierCurveTo(-.36,.04,-.2,.27,0,.12); s.bezierCurveTo(.2,.27,.36,.04,0,-.2);
    return new T.ExtrudeGeometry(s,{depth:.07,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2}).translate(0,0,-.035);
}
export function ammoTin() { const g = new T.Group(); mesh(g,box(.36,.2,.24),paint.green,0,.1,0); mesh(g,box(.38,.04,.26),paint.brass,0,.21,0); for (let i=0;i<3;i++) mesh(g,tube(.04,.1,.035),paint.cork,-.1+i*.1,.27,0); return g; }

/** The Sardine Tank: a sardine tin on toy car wheels, forks for a bumper, a strainer for a turret and a key in its back. Faces +z. */
export function sardineTank() {
    const root = new T.Group(), body = new T.Group(), turret = new T.Group(), hatch = new T.Group(), barrelGroup = new T.Group(); root.add(body); body.add(turret); turret.position.y = 1.02; turret.add(hatch,barrelGroup);
    const hull = metal(0xc3c8cc,.3), trim = metal(0xe2b455,.28);
    // The tin itself, with rounded corners and two pressed ribs.
    const outline = (w,d,r) => { const s = new T.Shape(), x = w/2, z = d/2; s.moveTo(-x+r,-z); s.lineTo(x-r,-z); s.absarc(x-r,-z+r,r,-Math.PI/2,0); s.lineTo(x,z-r); s.absarc(x-r,z-r,r,0,Math.PI/2); s.lineTo(-x+r,z); s.absarc(-x+r,z-r,r,Math.PI/2,Math.PI); s.lineTo(-x,-z+r); s.absarc(-x+r,-z+r,r,Math.PI,Math.PI*1.5); return s; };
    const slab = (w,d,h,r,edge,material,y) => mesh(body,new T.ExtrudeGeometry(outline(w-edge*2,d-edge*2,r),{depth:h-edge*2,bevelEnabled:true,bevelSize:edge,bevelThickness:edge,bevelSegments:4,curveSegments:10}).rotateX(-Math.PI/2),material,0,y+edge,0);
    slab(1.5,2.08,.62,.3,.03,hull,.35); slab(1.6,2.18,.07,.34,.03,trim,.33); slab(1.6,2.18,.08,.34,.035,trim,.92); slab(1.3,1.86,.05,.26,.015,paint.dark,.985);
    const kit = new Kit(77,{ground:.85});
    for (const x of [-.7,.7]) for (let i=0;i<8;i++) kit.rivet(x,1.0,-.82+i*.235,.026,'brass'); for (let i=0;i<5;i++) kit.rivet(-.44+i*.22,1.0,.98,.026,'brass');
    for (const s of [-1,1]) {
        // Skirts over the wheels, held by buttons, and an exhaust on each side.
        kit.box('steel',s*.86,.8,0,.2,.05,2.02,{soft:.02}); kit.box('steel',s*.95,.72,0,.03,.16,2.02,{soft:.01,tone:.8}); for (let i=0;i<4;i++) kit.rod('brass',s*.972,.72,-.75+i*.5,.045,.02,{rz:Math.PI/2,sides:16});
        kit.rod('steel',s*.5,1.2,-.98,.07,.5,{sides:16,tone:.5}); kit.rod('steel',s*.5,1.47,-1.0,.09,.1,{rx:-.35,sides:16,tone:.7});
    }
    body.add(kit.build());
    const side = keep('sardines',() => plain(0xffffff,.42,{map:picture(1024,256,(c,w,h) => {
        c.fillStyle = '#c8352b'; c.fillRect(0,0,w,h); c.fillStyle = '#ffd98a'; c.fillRect(0,14,w,12); c.fillRect(0,h-26,w,12); c.font = '700 128px Oswald,Impact,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SARDINES',w/2,h/2+8,w-300);
        for (const x of [90,w-90]) { c.beginPath(); c.ellipse(x,h/2,52,24,0,0,TAU); c.fill(); c.beginPath(); c.moveTo(x+44,h/2); c.lineTo(x+82,h/2-26); c.lineTo(x+82,h/2+26); c.fill(); }
        // Scratches from a long career.
        const r = dice(41); c.lineCap = 'round'; for (let i=0;i<70;i++) { const x = r(0,w), y = r(0,h), a = r(-.5,.5), l = r(10,90); c.strokeStyle = r() < .5 ? '#d9dde088' : '#3a100c55'; c.lineWidth = r(1,4); c.beginPath(); c.moveTo(x,y); c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l); c.stroke(); }
    })}));
    for (const s of [-1,1]) { const m = mesh(body,new T.PlaneGeometry(1.5,.42),side,s*.763,.64,0,false); m.rotation.y = s*Math.PI/2; }
    // The peeled lid rolls up behind on its own key.
    const lid = mesh(body,tube(.19,1.28,.19,28),hull,0,1.14,-.96); lid.rotation.z = Math.PI/2; for (const s of [-1,1]) { const spiral = mesh(body,new T.TorusGeometry(.12,.018,6,24),paint.dark,s*.645,1.14,-.96,false); spiral.rotation.y = Math.PI/2; } mesh(body,tube(.03,1.8,.03,8),paint.dark,0,1.14,-.96).rotation.z = Math.PI/2;
    // A wind-up key drives all of it.
    const crank = new T.Group(); crank.position.set(0,.66,-1.06); body.add(crank); mesh(crank,tube(.045,.3,.045,14),trim,0,0,-.12).rotation.x = Math.PI/2; for (const s of [-1,1]) { const wing = mesh(crank,new T.TorusGeometry(.15,.045,10,26),trim,s*.17,0,-.28); wing.scale.set(1,.8,1); } mesh(crank,soft(.16,.09,.07,.02),trim,0,0,-.28);
    // Two eyes under angry brows, a zipper for teeth and three forks to say hello with.
    const lamps = [], beams = [], brow = paint.dark;
    for (const s of [-1,1]) {
        const glow = new T.MeshStandardMaterial({color:0xffe9a8,emissive:0xffc14a,emissiveIntensity:1.4}); lamps.push(glow); mesh(body,turned([[0,0],[.15,0],[.17,.05],[.18,.13],[.15,.135],[.14,.08],[0,.08]]),paint.red,s*.5,.85,1.0); mesh(body,new T.SphereGeometry(.135,22,12),glow,s*.5,.85,1.07,false); mesh(body,new T.SphereGeometry(.045,12,8),paint.black,s*.47,.84,1.2,false);
        const lash = mesh(body,soft(.36,.07,.14,.03),brow,s*.49,1.02,1.12); lash.rotation.z = s*.42;
        // The light fades out before the cone ends.
        const shaft = new T.ConeGeometry(.7,3.4,28,1,true).translate(0,-1.7,0).rotateX(-Math.PI/2), fade = shaft.attributes.position, shade = new Float32Array(fade.count*3); for (let i=0;i<fade.count;i++) shade.fill(fade.getZ(i) > 1 ? 0 : 1,i*3,i*3+3); shaft.setAttribute('color',new T.BufferAttribute(shade,3));
        const cone = mesh(body,shaft,new T.MeshBasicMaterial({color:0xffd27a,vertexColors:true,transparent:true,opacity:.07,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}),s*.5,.82,1.15,false); cone.rotation.x = .12; beams.push(cone.material);
    }
    const grin = keep('zipper',() => plain(0xffffff,.4,{map:picture(512,128,(c,w,h) => { c.fillStyle = '#1b1416'; c.fillRect(0,0,w,h); for (let i=0;i<16;i++) { c.fillStyle = '#ece4cf'; const x = 10+i*31; c.beginPath(); if (i%2) { c.moveTo(x,6); c.lineTo(x+30,6); c.lineTo(x+15,78); } else { c.moveTo(x,h-6); c.lineTo(x+30,h-6); c.lineTo(x+15,h-78); } c.fill(); } })}));
    mesh(body,new T.PlaneGeometry(.86,.22),grin,0,.56,1.058,false); for (const y of [.44,.68]) mesh(body,soft(.92,.035,.05,.012),trim,0,y,1.06);
    for (const x of [-.42,0,.42]) { const f = new T.Group(); f.position.set(x,.27,1.06); f.rotation.x = -.12; body.add(f); mesh(f,soft(.045,.03,.24,.01),hull,0,0,.05); mesh(f,soft(.2,.03,.07,.012),hull,0,0,.18); for (let i=0;i<4;i++) mesh(f,new T.ConeGeometry(.014,.24,8),hull,-.075+i*.05,0,.32).rotation.x = Math.PI/2; }
    mesh(body,soft(1.3,.07,.07,.02),paint.dark,0,.27,1.03);
    const wheels = [[-1,1],[1,1],[-1,-1],[1,-1]].map(([x,z]) => {
        const w = new T.Group(); w.position.set(x*.86,.36,z*.66); body.add(w);
        const tyre = new T.MeshStandardMaterial({color:0x242226,roughness:.85}), hub = new T.MeshStandardMaterial({color:0xc23a2b,roughness:.35});
        const ring = mesh(w,new T.TorusGeometry(.24,.115,14,32),tyre); ring.rotation.y = Math.PI/2; for (let i=0;i<16;i++) { const a = i*TAU/16, t = mesh(w,soft(.2,.05,.055,.012),tyre,0,.345*Math.cos(a),.345*Math.sin(a),false); t.rotation.x = a; }
        mesh(w,tube(.18,.17,.18,26),hub).rotation.z = Math.PI/2; const cap = mesh(w,ringOf(.135,.018),trim,x*.09,0,0,false); cap.rotation.y = Math.PI/2; mesh(w,new T.SphereGeometry(.055,14,8),trim,x*.09,0,0,false); for (let i=0;i<5;i++) mesh(w,new T.SphereGeometry(.022,8,6),paint.tin,x*.092,.09*Math.sin(i*TAU/5),.09*Math.cos(i*TAU/5),false);
        return {group:w,hub};
    });
    const holes = keep('strainer',() => { const m = metal(0xd5dade,.24); m.alphaTest = .5; m.side = T.DoubleSide; m.alphaMap = picture(512,256,(c,w,h) => { c.fillStyle = '#fff'; c.fillRect(0,0,w,h); c.fillStyle = '#000'; for (let y=0;y<9;y++) for (let x=0;x<24;x++) { c.beginPath(); c.arc((x+.5*(y%2)+.3)*w/24,30+y*24,6.5,0,TAU); c.fill(); } }); m.alphaMap.colorSpace = T.NoColorSpace; return m; });
    mesh(turret,tube(.64,.1,.6,36),paint.dark,0,-.01,0); mesh(turret,ringOf(.62,.028),trim,0,.045,0).rotation.x = Math.PI/2; for (let i=0;i<14;i++) mesh(turret,new T.SphereGeometry(.026,8,6),trim,.56*Math.cos(i*TAU/14),.05,.56*Math.sin(i*TAU/14),false);
    hatch.position.set(0,.06,-.55); mesh(hatch,new T.SphereGeometry(.56,40,16,0,TAU,0,Math.PI/2),holes,0,0,.55); mesh(hatch,new T.TorusGeometry(.57,.032,10,40),hull,0,.01,.55).rotation.x = Math.PI/2; mesh(hatch,new T.SphereGeometry(.05,14,10),trim,0,.565,.55); mesh(hatch,soft(.13,.045,.46,.02),paint.wood,0,.03,-.24); mesh(hatch,ringOf(.04,.012),hull,0,.03,-.49).rotation.x = Math.PI/2;
    // A paper clip for an antenna, with a flag.
    const mast = mesh(turret,tube(.012,.95,.012,8),hull,-.5,.5,-.3); mast.rotation.z = .1; const flag = mesh(turret,new T.PlaneGeometry(.42,.27,8,1).translate(.21,0,0),keep('ratflag',() => plain(0xffffff,.9,{side:T.DoubleSide,map:picture(256,160,(c,w,h) => { c.fillStyle = '#26212a'; c.fillRect(0,0,w,h); c.fillStyle = '#f2e6c8'; for (const x of [98,158]) { c.beginPath(); c.arc(x,46,24,0,TAU); c.fill(); } c.beginPath(); c.ellipse(w/2,84,42,46,0,0,TAU); c.fill(); c.fillStyle = '#26212a'; for (const x of [112,144]) { c.beginPath(); c.arc(x,78,8,0,TAU); c.fill(); } c.fillRect(120,108,7,18); c.fillRect(130,108,7,18); })})),-.54,.84,-.3);
    barrelGroup.position.set(0,.14,.5); const muzzle = new T.MeshStandardMaterial({color:0x8a9197,metalness:.85,roughness:.32,emissive:0xff5a1e,emissiveIntensity:0,envMap:ringLight(),envMapIntensity:1.2});
    mesh(barrelGroup,turned([[0,-.1],[.25,-.1],[.27,0],[.21,.12],[.19,.4],[.215,.42],[.215,.48],[.185,.5],[.175,.88],[.24,.95],[.25,1.04],[.2,1.06],[.165,1.02],[.16,.7]],30),muzzle); for (const z of [.45,.99]) mesh(barrelGroup,ringOf(z > .6 ? .25 : .215,.022),trim,0,0,z); mesh(barrelGroup,new T.CircleGeometry(.162,24),paint.black,0,0,.9,false);
    // Fuse wire along the barrel.
    mesh(barrelGroup,new T.TubeGeometry(new T.CatmullRomCurve3([[.1,.22,-.05],[.12,.29,.2],[.05,.24,.45],[.09,.25,.7]].map(p => new T.Vector3(...p))),20,.012,6),paint.red);
    return {root,body,turret,hatch,barrel:barrelGroup,muzzle,wheels,lamps,beams,crank,flag,hull,trim};
}

/** Cardboard cat for target practice, with a photo of the real one. */
export function cutout(photo) {
    const g = new T.Group(), s = new T.Shape(); s.moveTo(-.3,0); s.lineTo(-.34,.62); s.lineTo(-.3,1.0); s.lineTo(-.12,.88); s.lineTo(.12,.88); s.lineTo(.3,1.0); s.lineTo(.34,.62); s.lineTo(.3,0); s.closePath();
    mesh(g,new T.ExtrudeGeometry(s,{depth:.035,bevelEnabled:false}),paint.card);
    const back = mesh(g,new T.PlaneGeometry(.56,.66),paint.white,0,.45,.037,false); back.receiveShadow = true;
    const ring = keep('target',() => plain(0xffffff,.9,{transparent:true,polygonOffset:true,polygonOffsetFactor:-1,map:picture(256,256,(c,w) => { for (const [r,color] of [[120,'#c8352b'],[92,'#f4ecd9'],[64,'#c8352b'],[36,'#f4ecd9']]) { c.fillStyle = color; c.beginPath(); c.arc(w/2,w/2,r,0,TAU); c.fill(); } })}));
    mesh(g,new T.PlaneGeometry(.54,.54),ring,0,.45,.039,false);
    if (photo) mesh(g,new T.PlaneGeometry(.6,.75),photo,0,.48,.044,false);
    for (const x of [-.18,.18]) { const m = mesh(g,box(.05,.03,.5),paint.wood,x,.015,0); m.rotation.y = 0; }
    return g;
}
