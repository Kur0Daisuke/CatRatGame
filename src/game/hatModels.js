import * as T from 'three';
import {ringLight} from './ringLight.js';

// Hats sewn in code. Each is about one unit wide, sits on y = 0 and faces +z.
const TAU = Math.PI*2, {lerp,smoothstep:ease,clamp} = T.MathUtils;
const dice = seed => () => (seed = seed*16807%2147483647)/2147483647;
const maps = new Map();
function drawn(key, w, h, draw, color = true) {
    if (!maps.has(key)) {
        const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
        draw(canvas.getContext('2d'),w,h);
        const map = new T.CanvasTexture(canvas); map.wrapS = map.wrapT = T.RepeatWrapping; map.anisotropy = 4;
        if (color) map.colorSpace = T.SRGBColorSpace;
        maps.set(key,map);
    }
    return maps.get(key);
}
/** Short matted fibres. */
const felt = () => drawn('felt',256,256,(ctx,w) => {
    ctx.fillStyle = '#b4b4b4'; ctx.fillRect(0,0,w,w); const r = dice(71);
    for (let i=0;i<15000;i++) { const v = r() < .5 ? 60+r()*70 : 190+r()*65, a = r()*TAU, x = r()*w, y = r()*w, l = 1.5+r()*5; ctx.strokeStyle = `rgba(${v|0},${v|0},${v|0},.32)`; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l); ctx.stroke(); }
},false);
/** Diagonal cotton weave. */
const twill = () => drawn('twill',128,128,(ctx,w) => {
    const img = ctx.createImageData(w,w), r = dice(9);
    for (let y=0;y<w;y++) for (let x=0;x<w;x++) { const v = 150+75*Math.sin((x+y*2)*TAU/8)*(.6+.4*Math.sin(x*TAU/4))+r()*22; img.data.set([v,v,v,255],(y*w+x)*4); }
    ctx.putImageData(img,0,0);
},false);
/** Grosgrain: fine upright ribs. */
const ribs = () => drawn('ribs',64,8,(ctx,w,h) => { for (let x=0;x<w;x++) { const v = 130+100*Math.sin(x*TAU/4)|0; ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(x,0,1,h); } },false);
/** Brushed silk, combed around the hat. */
const silk = () => drawn('silk',256,128,(ctx,w,h) => {
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(0,0,w,h); const r = dice(33);
    for (let i=0;i<2600;i++) { const v = r()*255|0; ctx.fillStyle = `rgba(${v},${v},${v},.16)`; ctx.fillRect(r()*w,r()*h,14+r()*60,.8); }
},false);
const tile = (map,x,y) => { const key = map.uuid+x+'/'+y; if (!maps.has(key)) { const c = map.clone(); c.repeat.set(x,y); c.needsUpdate = true; maps.set(key,c); } return maps.get(key); };

const cloth = (color, map, scale, sheen = .5, extra = {}) => new T.MeshPhysicalMaterial({color,roughness:.92,bumpMap:map,bumpScale:scale,sheen,sheenRoughness:.55,sheenColor:new T.Color(color).lerp(new T.Color(0xffffff),.35),side:T.DoubleSide,...extra});
const gleam = (color, roughness = .25, extra = {}) => new T.MeshStandardMaterial({color,metalness:1,roughness,envMap:ringLight(),envMapIntensity:2,...extra});

/** A smooth sheet from a function of u around and v along. `closed` joins the ends of u. */
function sheet(nu, nv, fn, closed = true) {
    const pos = [], uv = [], index = [];
    for (let j=0;j<=nv;j++) for (let i=0;i<=nu;i++) { pos.push(...fn(i/nu,j/nv)); uv.push(i/nu,j/nv); }
    for (let j=0;j<nv;j++) for (let i=0;i<nu;i++) { const a = j*(nu+1)+i, b = a+nu+1; index.push(a,b,a+1,a+1,b,b+1); }
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); g.setIndex(index); g.computeVertexNormals();
    // Hide the seam where the sheet meets itself.
    if (closed) { const n = g.attributes.normal, a = new T.Vector3(), b = new T.Vector3(); for (let j=0;j<=nv;j++) { const p = j*(nu+1), q = p+nu; a.fromBufferAttribute(n,p).add(b.fromBufferAttribute(n,q)).normalize(); n.setXYZ(p,a.x,a.y,a.z); n.setXYZ(q,a.x,a.y,a.z); } }
    return g;
}
function sew() {
    const hat = new T.Group();
    return {hat,put(geometry, material, x = 0, y = 0, z = 0) { const m = new T.Mesh(geometry,material); m.position.set(x,y,z); m.castShadow = m.receiveShadow = true; hat.add(m); return m; }};
}
const wobble = (a, y) => .5*Math.sin(a*3+y*7)+.3*Math.sin(a*7-y*11+1)+.2*Math.sin(a*13+y*19);
const tubeAlong = (fn, r, n = 90) => new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:n},(_,i) => new T.Vector3(...fn(i/n))),true),n*2,r,7,true);
/** Side and top of a crown in one piece: `side` gives the radius going up, `round` the softness of the edge. */
const crownAt = (rx, rz, height, taper, round) => (u, v) => {
    const a = u*TAU, up = Math.min(1,v/.62), over = clamp((v-.62)/.38,0,1), k = lerp(1,taper,up)*(1-over**1.6);
    const y = height*(up-round*(ease(up,.72,1))*(1-over)**2*.16)+height*.05*Math.sin(over*Math.PI/2);
    return [Math.cos(a)*rx*k,y,Math.sin(a)*rz*k,a];
};

/** Snap-brim felt hat: a teardrop crease, two pinches, a grosgrain band with a bow. */
function fedora(color = 0x2c2a31, band = 0x8f1329, edge = 0x1b1a20) {
    const {hat,put} = sew(), wool = cloth(color,tile(felt(),3,2),1.6,.7), base = crownAt(.3,.355,.4,.84,1);
    put(sheet(72,44,(u,v) => {
        let [x,y,z] = base(u,v); const a = u*TAU;
        y += .035*ease(z,-.1,.3)*ease(y,.2,.4);
        y -= .115*Math.exp(-((x/.085)**2))*ease(y,.3,.4)*ease(z,-.33,-.12);
        const pinch = ease(z,.02,.26)*ease(y,.13,.3); x *= 1-.42*pinch*(1-.35*ease(y,.34,.44));
        const w = .0045*wobble(a,y*3); return [x*(1+w*2),y+w,z*(1+w*2)];
    }),wool);
    const drop = (a,t) => { const front = Math.sin(a), side = Math.abs(Math.cos(a)); return .012+t*t*(front > 0 ? -.075*front**2+.055*side : .085*-front+.055*side); };
    const brim = (u,v) => { const a = u*TAU, t = v, r = .285+.31*t; return [Math.cos(a)*r*.97,drop(a,t),Math.sin(a)*(r+.055)]; };
    put(sheet(80,10,brim),wool); put(sheet(80,10,(u,v) => { const p = brim(u,v); p[1] -= .014; return p; }),wool);
    put(tubeAlong(u => { const p = brim(u,1); p[1] -= .007; return p; },.0105),cloth(edge,tile(ribs(),40,1),.8,.2));
    const ribbon = cloth(band,tile(ribs(),26,1),1.2,.8,{roughness:.55});
    put(sheet(72,3,(u,v) => { const a = u*TAU, k = 1.02-.028*v; return [Math.cos(a)*.3*k,.02+.082*v,Math.sin(a)*.355*k]; }),ribbon);
    // Flat bow on the left side
    for (const s of [-1,1]) put(sheet(10,8,(u,v) => [.313+.014*Math.sin(u*Math.PI)-.03*(Math.abs(u-.5)*2)**2*0,.025+.074*v+.004*Math.sin(u*9),.0+s*(.012+.085*u)],false),ribbon);
    put(new T.BoxGeometry(.03,.086,.034),ribbon,.312,.061,0);
    // Pheasant feather tucked behind the bow
    const quill = drawn('feather',64,256,(ctx,w,h) => { const r = dice(5); for (let y=6;y<h-4;y+=1.1) { const half = (w/2-2)*Math.sin(Math.min(1,y/h*1.12)*Math.PI)**.6*(.86+.14*r()); ctx.strokeStyle = (y/18|0)%2 ? '#6d3c18' : '#c99253'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(w/2-half,y-half*.7); ctx.lineTo(w/2,y); ctx.lineTo(w/2+half,y-half*.7); ctx.stroke(); } ctx.fillStyle = '#f0dfbd'; ctx.fillRect(w/2-1,0,2,h); });
    const feather = put(sheet(6,16,(u,v) => [.03*Math.sin(v*2.2)+.012*Math.cos((u-.5)*3),v*.36,(u-.5)*.085],false),new T.MeshStandardMaterial({map:quill,alphaTest:.35,side:T.DoubleSide,roughness:.7}),.325,.05,-.02);
    feather.rotation.set(-.55,0,-.12);
    return hat;
}

/** Six cotton panels, a button, a stitched peak and a tin propeller. */
function propeller() {
    const {hat,put} = sew(), COLORS = ['#c9302f','#e8b52c','#2565b5'];
    const panels = drawn('panels',1024,256,(ctx,w,h) => {
        for (let i=0;i<6;i++) { ctx.fillStyle = COLORS[i%3]; ctx.fillRect(i*w/6,0,w/6+1,h); }
        const r = dice(12); for (let i=0;i<26000;i++) { ctx.fillStyle = r() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(20,8,0,.07)'; ctx.fillRect(r()*w,r()*h,2,1); }
        for (let i=0;i<=6;i++) { const x = i*w/6; ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x-2,0,4,h); ctx.strokeStyle = 'rgba(255,248,225,.75)'; ctx.lineWidth = 2; ctx.setLineDash([6,4]); for (const s of [-9,9]) { ctx.beginPath(); ctx.moveTo(x+s,0); ctx.lineTo(x+s,h); ctx.stroke(); } }
    });
    const dome = (u,v) => { const a = u*TAU, t = v*Math.PI/2, seam = Math.abs(Math.sin(a*3)), r = .335*Math.cos(t)**.82*(.965+.035*seam**.5), w = .004*wobble(a,v*3); return [Math.cos(a)*r,.29*Math.sin(t)**.93+w,Math.sin(a)*r*1.06]; };
    put(sheet(96,24,dome),cloth(0xffffff,tile(twill(),14,5),.9,.25,{map:panels}));
    put(tubeAlong(u => { const a = u*TAU; return [Math.cos(a)*.336,.006,Math.sin(a)*.356]; },.011),cloth(0x1d4c8c,twill(),.6));
    const peak = lift => (u,v) => { const a = lerp(-1.12,1.12,u)+Math.PI/2, r = .335+.25*v*Math.sin(u*Math.PI)**.55; return [Math.cos(a)*r,.012+lift-.075*v*v-.05*Math.cos(a)**2*v*0+.035*v*Math.cos((u-.5)*3),Math.sin(a)*r*1.06]; };
    const stitched = drawn('peak',256,256,(ctx,w) => { ctx.fillStyle = COLORS[0]; ctx.fillRect(0,0,w,w); ctx.strokeStyle = 'rgba(255,240,215,.6)'; ctx.lineWidth = 1.6; ctx.setLineDash([5,4]); for (let i=1;i<7;i++) { ctx.beginPath(); ctx.moveTo(0,i*36); ctx.lineTo(w,i*36); ctx.stroke(); } });
    put(sheet(36,10,peak(.012),false),cloth(0xffffff,tile(twill(),8,4),.8,.2,{map:stitched})); put(sheet(36,10,peak(-.004),false),cloth(0x2f7a4d,tile(twill(),8,4),.8));
    put(tubeAlong(u => { const k = Math.min(1,u*1.0001); return peak(.004)(k < .5 ? k*2 : 2-k*2,1); },.0085,60),cloth(0x9e2222,twill(),.4));
    put(new T.SphereGeometry(.034,18,10),cloth(0x1d4c8c,twill(),.4),0,.285,0).scale.y = .55;
    put(new T.CylinderGeometry(.0085,.0085,.12,12),gleam(0xd9dde2,.22),0,.345,0); put(new T.CylinderGeometry(.021,.026,.026,20),gleam(0xc79a3e,.3),0,.31,0);
    for (const s of [-1,1]) put(sheet(22,8,(u,v) => { const l = .02+.2*u, w = .046*Math.sin(Math.min(1,u*1.15+.1)*Math.PI*.86)**.7*(v-.5)*2, twist = .55*(1-.45*u); return [s*l,Math.sin(twist)*w*s+.004*Math.sin(u*3),Math.cos(twist)*w]; },false),new T.MeshPhysicalMaterial({color:s > 0 ? 0xe8b52c : 0xc9302f,metalness:.35,roughness:.32,clearcoat:1,clearcoatRoughness:.18,envMap:ringLight(),envMapIntensity:1,side:T.DoubleSide}),0,.4,0);
    put(new T.SphereGeometry(.019,18,12),gleam(0xc79a3e,.2),0,.408,0);
    return hat;
}

/** Chased gold with set stones and a velvet cap, holes and all. */
function crown() {
    const {hat,put} = sew(), POINTS = 7;
    const chased = drawn('chased',1024,256,(ctx,w,h) => {
        ctx.fillStyle = '#808080'; ctx.fillRect(0,0,w,h); const r = dice(3);
        for (let i=0;i<5000;i++) { ctx.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,255,255'},.1)`; ctx.fillRect(r()*w,r()*h,1+r()*9,1); }
        ctx.lineCap = 'round';
        for (let i=0;i<POINTS*2;i++) { const x = (i+.5)*w/POINTS/2, s = i%2 ? 1 : -1; for (const [c,l,o] of [['#2c2c2c',7,2],['#eee',4,0]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(x-30*s,h-62+o); ctx.bezierCurveTo(x-6*s,h-100+o,x+36*s,h-88+o,x+20*s,h-66+o); ctx.bezierCurveTo(x+8*s,h-52+o,x-4*s,h-68+o,x+8*s,h-76+o); ctx.stroke(); } }
        // Cheese holes, hammered into the points
        for (let i=0;i<46;i++) { const x = r()*w, y = r()*(h-120), q = 5+r()*13, g = ctx.createRadialGradient(x,y,q*.3,x,y,q); g.addColorStop(0,'#1e1e1e'); g.addColorStop(.8,'#444'); g.addColorStop(.9,'#ddd'); g.addColorStop(1,'#80808000'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x,y,q,0,TAU); ctx.fill(); }
    },false);
    const gold = gleam(0xf0b03a,.24,{bumpMap:chased,bumpScale:2.4,side:T.DoubleSide}), plain = gleam(0xf6bd4c,.18);
    const rise = a => { const k = Math.abs(((a/TAU*POINTS)%1+1)%1-.5)*2; return .15+.2*k**2.1; };
    const wall = out => (u,v) => { const a = u*TAU, y = v*rise(a), r = .325+.09*y+out+.025*ease(y,.2,.36); return [Math.cos(a)*r,y,Math.sin(a)*r]; };
    put(sheet(168,14,wall(0)),gold); put(sheet(168,14,wall(-.014)),plain); put(tubeAlong(u => wall(-.007)(u,1),.0085,168),plain);
    for (const [y,r,k] of [[.012,.332,.016],[.105,.342,.0085]]) put(new T.TorusGeometry(r,k,10,72),plain,0,y,0).rotation.x = Math.PI/2;
    const bead = new T.InstancedMesh(new T.SphereGeometry(.0088,10,8),plain,64), m = new T.Matrix4(); for (let i=0;i<64;i++) bead.setMatrixAt(i,m.makeTranslation(Math.cos(i*TAU/64)*.345,.036,Math.sin(i*TAU/64)*.345)); hat.add(bead);
    const pearl = new T.MeshPhysicalMaterial({color:0xfff4e3,roughness:.22,clearcoat:1,clearcoatRoughness:.1,envMap:ringLight(),envMapIntensity:.7});
    const stone = color => new T.MeshPhysicalMaterial({color,roughness:.04,metalness:.1,clearcoat:1,emissive:color,emissiveIntensity:.16,envMap:ringLight(),envMapIntensity:2.6,flatShading:true});
    const stones = [stone(0xb30a2c),stone(0x0c7a4a),stone(0x1b3fae)], cut = new T.CylinderGeometry(.018,.031,.014,8).rotateX(Math.PI/2), cup = new T.TorusGeometry(.031,.0065,8,22);
    for (let i=0;i<POINTS;i++) {
        const a = i*TAU/POINTS, tip = wall(-.007)(i/POINTS,1); put(new T.SphereGeometry(.027,18,14),pearl,tip[0],tip[1]+.024,tip[2]); put(new T.TorusGeometry(.017,.006,8,18),plain,tip[0],tip[1]+.004,tip[2]).rotation.x = Math.PI/2;
        for (const [b,s,k] of [[a,1.15,0],[a+Math.PI/POINTS,.72,1]]) { const x = Math.cos(b)*.352, z = Math.sin(b)*.352; for (const [g,mat,o] of [[cut,stones[(i+k)%3],.006],[cup,plain,0]]) { const q = put(g,mat,x+Math.cos(b)*o,.071,z+Math.sin(b)*o); q.rotation.y = Math.PI/2-b; q.scale.setScalar(s); } }
    }
    put(sheet(72,18,(u,v) => { const a = u*TAU, t = v*Math.PI/2, puff = 1-.05*Math.cos(a*POINTS)*Math.sin(t*2), r = .315*Math.cos(t)**.7*puff; return [Math.cos(a)*r,.07+.185*Math.sin(t)-.03*v**6,Math.sin(a)*r]; }),cloth(0x5d0b24,felt(),1.2,1,{sheenColor:new T.Color(0xff6d8c),sheenRoughness:.3}));
    return hat;
}

/** Card dealer's eyeshade: green celluloid on a sweat-stained band. */
function visor() {
    const {hat,put} = sew(), green = new T.MeshPhysicalMaterial({color:0x0c6b40,transparent:true,opacity:.8,roughness:.12,clearcoat:1,clearcoatRoughness:.06,envMap:ringLight(),envMapIntensity:.9,side:T.DoubleSide,emissive:0x06502c,emissiveIntensity:.25});
    const shade = (u,v) => { const a = lerp(-1.3,1.3,u)+Math.PI/2, r = .345+.31*v*Math.sin(u*Math.PI)**.5; return [Math.cos(a)*r,.05-.12*v*v-.02*v,Math.sin(a)*r]; };
    put(sheet(48,12,shade,false),green);
    const piping = cloth(0x1a120d,tile(ribs(),40,1),.6);
    put(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:40},(_,i) => new T.Vector3(...shade(i/39,1)))),80,.0085,7),piping);
    const band = drawn('band',512,64,(ctx,w,h) => { const g = ctx.createLinearGradient(0,0,0,h); g.addColorStop(0,'#4a3322'); g.addColorStop(.5,'#6b4a30'); g.addColorStop(1,'#3a2618'); ctx.fillStyle = g; ctx.fillRect(0,0,w,h); const r = dice(8); for (let i=0;i<3000;i++) { ctx.fillStyle = `rgba(${r() < .6 ? '20,10,4' : '220,180,130'},.12)`; ctx.fillRect(r()*w,r()*h,1+r()*3,1); } ctx.strokeStyle = '#d6b98a'; ctx.lineWidth = 2; ctx.setLineDash([7,5]); for (const y of [7,h-7]) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y); ctx.stroke(); } });
    const leather = new T.MeshPhysicalMaterial({map:band,bumpMap:band,bumpScale:1.5,roughness:.52,clearcoat:.25,clearcoatRoughness:.5,side:T.DoubleSide});
    put(sheet(80,4,(u,v) => { const a = u*TAU, r = .343-.012*v+.006*Math.sin(v*Math.PI); return [Math.cos(a)*r,.0+.1*v,Math.sin(a)*r]; }),leather);
    for (const y of [0,.1]) put(new T.TorusGeometry(y ? .331 : .343,.0055,6,72),piping,0,y,0).rotation.x = Math.PI/2;
    for (const s of [-1,1]) { put(new T.CylinderGeometry(.018,.018,.012,18).rotateZ(Math.PI/2),gleam(0xc79a3e,.25),s*.345,.05,.04); put(new T.TorusGeometry(.022,.004,8,18).rotateY(Math.PI/2),gleam(0xc79a3e,.25),s*.35,.05,-.1); }
    return hat;
}

/** Silk top hat with two aces up its band. */
function aces() {
    const {hat,put} = sew(), nap = new T.MeshPhysicalMaterial({color:0x17131c,roughness:.42,bumpMap:tile(silk(),2,2),bumpScale:.7,sheen:1,sheenRoughness:.28,sheenColor:new T.Color(0x8a7fa6),clearcoat:.35,clearcoatRoughness:.45,envMap:ringLight(),envMapIntensity:.55,side:T.DoubleSide});
    put(sheet(72,36,(u,v) => { const a = u*TAU, up = Math.min(1,v/.72), over = clamp((v-.72)/.28,0,1), k = (1-.075*Math.sin(up*Math.PI*.92)+.035*up**3)*(1-over**2.2), y = .53*up-.018*ease(up,.93,1)*(1-over)+.012*Math.sin(over*Math.PI/2); return [Math.cos(a)*.312*k,y,Math.sin(a)*.345*k]; }),nap);
    const brim = (u,v) => { const a = u*TAU, r = .3+.18*v, s = Math.cos(a)**2; return [Math.cos(a)*r*(1-.05*v*s),.012+.088*s*v**2.2-.03*(1-s)*v*v,Math.sin(a)*(r+.03)]; };
    put(sheet(80,10,brim),nap); put(sheet(80,10,(u,v) => { const p = brim(u,v); p[1] -= .013; return p; }),nap);
    const satin = cloth(0x5c1630,tile(ribs(),30,1),.9,1,{roughness:.4});
    put(tubeAlong(u => { const p = brim(u,1); p[1] -= .006; return p; },.0115),satin);
    put(sheet(72,3,(u,v) => { const a = u*TAU, k = 1.02-.012*v; return [Math.cos(a)*.312*k,.02+.088*v,Math.sin(a)*.345*k]; }),satin);
    const card = (suit,color) => drawn('ace'+suit,192,268,(ctx,w,h) => { ctx.fillStyle = '#f6eedb'; ctx.fillRect(0,0,w,h); const r = dice(suit.charCodeAt(0)); for (let i=0;i<700;i++) { ctx.fillStyle = `rgba(120,80,30,${r()*.07})`; ctx.fillRect(r()*w,r()*h,3,3); } ctx.strokeStyle = '#cdbd9a'; ctx.lineWidth = 3; ctx.strokeRect(3,3,w-6,h-6); ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.font = 'bold 48px Georgia,serif'; ctx.fillText('A',28,50); ctx.font = '36px Georgia,serif'; ctx.fillText(suit,28,86); ctx.font = '118px Georgia,serif'; ctx.fillText(suit,w/2,h/2+44); });
    for (const [suit,color,x,tilt,z] of [['♠','#17131a',-.055,.24,.349],['♥','#ad1a2e',.05,-.2,.357]]) {
        const c = put(sheet(8,8,(u,v) => { const q = (u-.5)*.19; return [q,(v-.5)*.265,-q*q*1.5-.012*v]; },false),new T.MeshStandardMaterial({map:card(suit,color),roughness:.5,side:T.DoubleSide}),x,.185,z);
        c.rotation.set(-.05,0,tilt);
    }
    return hat;
}

/** Mortarboard: a stiff board under cotton, with a tassel of real threads. */
function graduate() {
    const {hat,put} = sew(), cotton = cloth(0x1f2133,tile(twill(),10,5),.8,.4), gold = cloth(0xe0a02c,tile(ribs(),6,1),.8,1,{roughness:.45});
    put(sheet(64,8,(u,v) => { const a = u*TAU, dip = .05*Math.max(0,Math.sin(a))*(1-v), k = .33+.045*v+.004*wobble(a,v*4); return [Math.cos(a)*k,.3*v-dip+.04,Math.sin(a)*k*1.04]; }),cotton);
    const top = y => (u,v) => { const x = (u-.5)*1.02, z = (v-.5)*1.02, q = Math.max(Math.abs(x),Math.abs(z))/.51; return [x,y-.018*q**3+.004*Math.sin(x*9)*Math.sin(z*8),z]; };
    for (const [y] of [[.352],[.33]]) put(sheet(24,24,top(y),false),cotton).rotation.y = Math.PI/4;
    const edge = put(tubeAlong(u => { const s = u*4, k = s%1, i = s|0, [a,b] = [[[-.5,-.5],[.5,-.5]],[[.5,-.5],[.5,.5]],[[.5,.5],[-.5,.5]],[[-.5,.5],[-.5,-.5]]][i]; return [lerp(a[0],b[0],k)*1.02,.323,lerp(a[1],b[1],k)*1.02]; },.0125,120),cotton); edge.rotation.y = Math.PI/4;
    put(new T.SphereGeometry(.036,20,10),gold,0,.355,0).scale.y = .55;
    const path = [[0,.366,0],[.24,.362,.12],[.47,.352,.24],[.55,.325,.28],[.562,.22,.286]].map(p => new T.Vector3(...p));
    for (const s of [-1,1]) put(new T.TubeGeometry(new T.CatmullRomCurve3(path.map((p,i) => p.clone().add(new T.Vector3(0,.005*Math.sin(i*3)*s,.006*s)))),44,.0075,7),gold);
    put(new T.CylinderGeometry(.021,.027,.045,16),gold,.562,.205,.286); put(new T.TorusGeometry(.026,.007,8,20),gold,.562,.183,.286).rotation.x = Math.PI/2;
    const r = dice(41), thread = new T.InstancedMesh(new T.CylinderGeometry(.0032,.0026,.17,4),gold,64), m = new T.Matrix4(), e = new T.Euler(), q = new T.Quaternion();
    for (let i=0;i<64;i++) { const a = r()*TAU, k = Math.sqrt(r())*.023; m.compose(new T.Vector3(.562+Math.cos(a)*k*1.3,.098+r()*.01,.286+Math.sin(a)*k*1.3),q.setFromEuler(e.set(Math.sin(a)*.1,0,-Math.cos(a)*.1)),new T.Vector3(1,1,1)); thread.setMatrixAt(i,m); }
    thread.castShadow = true; hat.add(thread);
    return hat;
}

/** A kitchen colander with a chin strap: standard issue for cats who took it from a tank. */
function helmet() {
    const {hat,put} = sew(), enamel = new T.MeshPhysicalMaterial({color:0x54663a,roughness:.42,clearcoat:.6,clearcoatRoughness:.25,envMap:ringLight(),envMapIntensity:.8,side:T.DoubleSide,alphaTest:.5,
        alphaMap:drawn('colander',1024,256,(ctx,w,h) => { ctx.fillStyle = '#fff'; ctx.fillRect(0,0,w,h); ctx.fillStyle = '#000'; for (let y=0;y<6;y++) for (let x=0;x<36;x++) { ctx.beginPath(); ctx.arc((x+.5*(y%2)+.25)*w/36,64+y*25,5.4,0,TAU); ctx.fill(); } },false)});
    put(sheet(96,24,(u,v) => { const a = u*TAU, q = v*Math.PI/2; return [Math.cos(a)*.375*Math.cos(q)**.82,.03+.31*Math.sin(q),Math.sin(a)*.4*Math.cos(q)**.82]; }),enamel);
    const rim = gleam(0x6d7b52,.3), steel = gleam(0xb9c0bd,.22), strap = cloth(0x4b2f1c,twill(),.7,.3);
    put(sheet(72,6,(u,v) => { const a = u*TAU, r = .37+.075*v; return [Math.cos(a)*r,.03-.018*v*v,Math.sin(a)*(r+.025)]; }),new T.MeshPhysicalMaterial({color:0x54663a,roughness:.42,clearcoat:.6,envMap:ringLight(),envMapIntensity:.8,side:T.DoubleSide}));
    const ring = put(new T.TorusGeometry(.445,.0125,10,80),rim,0,.012,0); ring.rotation.x = Math.PI/2; ring.scale.y = 1.056;
    for (const s of [-1,1]) {
        // The two pan handles stick out over the ears.
        put(new T.TubeGeometry(new T.CatmullRomCurve3([[.42,.02,-.1],[.52,.03,-.085],[.55,.035,0],[.52,.03,.085],[.42,.02,.1]].map(([x,y,z]) => new T.Vector3(x*s,y,z))),30,.0145,8),steel);
        for (const z of [-.1,.1]) put(new T.SphereGeometry(.019,12,8),steel,s*.425,.035,z);
        put(new T.TubeGeometry(new T.CatmullRomCurve3([[.36,.02,.05],[.355,-.13,.08],[.24,-.28,.12],[0,-.335,.14]].map(([x,y,z]) => new T.Vector3(x*s,y,z))),30,.0135,7),strap);
    }
    // One gold star, awarded by the wearer.
    const star = new T.Shape(); for (let i=0;i<10;i++) { const r = i%2 ? .027 : .064, a = i*Math.PI/5+Math.PI/2; star[i ? 'lineTo' : 'moveTo'](Math.cos(a)*r,Math.sin(a)*r); }
    const badge = put(new T.ExtrudeGeometry(star,{depth:.012,bevelEnabled:true,bevelSize:.005,bevelThickness:.005,bevelSegments:2}),gleam(0xf0b03a,.2),0,.15,.385); badge.rotation.x = -.42;
    // The strap hangs below the brim, so say where the brim is.
    hat.userData.brim = .012;
    return hat;
}

/** The Don's own: bone white with a black band. */
const don = () => fedora(0xd9cfba,0x0e0c10,0x15131a);
/** The crown of a backyard: a sardine tin, bottle caps, two fish dinners and some corn. */
function royal(){
    const {hat,put}=sew(),r=dice(19),SPIKES=8;
    const label=drawn('sardineTin',1024,160,(c,w,h)=>{
        c.fillStyle='#c9ccc8';c.fillRect(0,0,w,h);const n=dice(5);
        for(let i=0;i<2600;i++){c.fillStyle=`rgba(${n()<.5?'60,64,66':'255,255,255'},.12)`;c.fillRect(n()*w,n()*h,4+n()*40,1);}
        c.fillStyle='#b3382b';c.fillRect(0,54,w,74);c.fillStyle='#f0d9a4';c.fillRect(0,58,w,4);c.fillRect(0,120,w,4);
        c.font='700 50px "Bebas Neue",Oswald,sans-serif';c.textAlign='center';c.textBaseline='middle';for(let i=0;i<4;i++)c.fillText('SARDINES',(i+.5)*w/4,93);
        for(let i=0;i<60;i++){const x=n()*w,y=n()<.5?h-n()*22:n()*40,q=3+n()*11,g=c.createRadialGradient(x,y,0,x,y,q);g.addColorStop(0,'#7a3a17cc');g.addColorStop(1,'#7a3a1700');c.fillStyle=g;c.fillRect(x-q,y-q,q*2,q*2);}
    });
    label.repeat.x=-1;
    const tin=new T.MeshStandardMaterial({map:label,metalness:.55,roughness:.38,envMap:ringLight(),envMapIntensity:1.1,side:T.DoubleSide}),steel=gleam(0xc4c8c6,.32,{side:T.DoubleSide});
    // Cut open with something that was not meant for it.
    const jag=Array.from({length:SPIKES*2},()=>.8+r()*.4);
    const edge=u=>{const k=u*SPIKES*2,i=Math.floor(k)%(SPIKES*2),f=k-Math.floor(k),at=n=>n%2?.265*jag[n]:.15;return lerp(at(i),at((i+1)%(SPIKES*2)),f);};
    const wall=out=>(u,v)=>{const a=u*TAU,y=v*edge(u),q=.33+.07*y+out;return [Math.cos(a)*q,y,Math.sin(a)*q];};
    put(sheet(160,8,wall(0)),tin);put(sheet(160,8,wall(-.01)),steel);put(tubeAlong(u=>wall(-.005)(u,1),.0055,160),steel);
    for(const y of [.008,.14])put(new T.TorusGeometry(y>.1?.342:.333,.011,8,56),steel,0,y,0).rotation.x=Math.PI/2;
    // Bottle caps where the jewels would be.
    const colors=[0xd8382c,0x2c7dbf,0xf0b32c,0x2f9a5d],rim=new T.Shape();
    for(let i=0;i<=84;i++){const a=i/84*TAU,q=.056+.0045*Math.cos(a*21);i?rim.lineTo(Math.cos(a)*q,Math.sin(a)*q):rim.moveTo(q,0);}
    const cap=new T.ExtrudeGeometry(rim,{depth:.014,bevelEnabled:true,bevelSize:.005,bevelThickness:.007,bevelSegments:3,curveSegments:4});
    for(let i=0;i<SPIKES;i++){
        const a=(i+.5)/SPIKES*TAU+TAU/16,big=i===1?1.25:.95,m=put(cap,new T.MeshStandardMaterial({color:colors[i%4],metalness:.35,roughness:.32,envMap:ringLight(),envMapIntensity:.8}),Math.cos(a)*.345,.078,Math.sin(a)*.345);
        m.rotation.set(0,Math.PI/2-a,r()*TAU,'YXZ');m.scale.setScalar(big);
    }
    // Corn between fish bones, tied on with string.
    const corn=new T.MeshStandardMaterial({color:0xffc935,roughness:.42}),husk=new T.MeshStandardMaterial({color:0x7f9b46,roughness:.9,side:T.DoubleSide}),bone=new T.MeshStandardMaterial({color:0xf6edd8,roughness:.6});
    const kernel=new T.SphereGeometry(.0155,8,6);
    for(let i=0;i<4;i++){
        const a=i*TAU/4+Math.PI/2,x=Math.cos(a)*.335,z=Math.sin(a)*.335,part=new T.Group();
        const piece=(g,m,px,py,pz)=>{const o=new T.Mesh(g,m);o.position.set(px,py,pz);o.castShadow=true;part.add(o);return o;};
        if(i%2){
            for(let j=0;j<9;j++){const k=j/8,q=.034*(1-k**2.4*.72);for(let n=0;n<8;n++){const b=n*TAU/8+j*.4;piece(kernel,corn,Math.cos(b)*q,.05+j*.0215,Math.sin(b)*q);}}
            for(let n=0;n<4;n++){const o=piece(new T.ConeGeometry(.024,.14,5),husk,Math.cos(n*TAU/4)*.032,.055,Math.sin(n*TAU/4)*.032);o.rotation.set(Math.sin(n*TAU/4)*.28,0,-Math.cos(n*TAU/4)*.28);}
        }else{
            piece(new T.CylinderGeometry(.006,.009,.25,7),bone,0,.125,0);
            for(let j=0;j<5;j++){const o=piece(new T.CapsuleGeometry(.0052,.125-j*.016,4,6),bone,0,.05+j*.034,0);o.rotation.z=Math.PI/2;}
            const head=piece(new T.SphereGeometry(.044,16,12),bone,0,.275,0);head.scale.set(.95,1.15,.5);
            piece(new T.SphereGeometry(.0105,10,8),new T.MeshStandardMaterial({color:0x1a1512,roughness:.4}),.012,.288,.019);
        }
        part.position.set(x,.075,z);part.rotation.set(0,Math.PI/2-a,0);hat.add(part);
    }
    return hat;
}
/** The Summoner's: a tea cosy with ambitions. The candle never quite goes out. */
function hood() {
    const {hat,put} = sew(), velvet = cloth(0x5f2f8f,felt(),1.2,1,{sheenColor:new T.Color(0xb98aff)}), lining = cloth(0x2c1244,felt(),.8), gold = gleam(0xe8b044,.24), wax = new T.MeshStandardMaterial({color:0xf0e4c8,roughness:.55});
    // Soft gathered crown, pulled up into a blunt point that leans back.
    put(sheet(90,26,(u,v) => { const a = u*TAU, k = 1-v**1.5, fold = 1+.035*Math.sin(a*11)*(1-v*.6), r = (.05+.355*k)*fold; return [Math.cos(a)*r,.03+.46*v**.9,Math.sin(a)*r*1.05-.17*v*v]; }),velvet);
    // A thick rolled brim, twisted like a rope.
    put(new T.TorusGeometry(.415,.058,14,96).rotateX(Math.PI/2),lining,0,.035,0); for (let i=0;i<26;i++) { const a = i/26*TAU, m = put(new T.TorusGeometry(.062,.009,6,18),gold,Math.cos(a)*.415,.035,Math.sin(a)*.415); m.rotation.set(.5,-a,0,'YXZ'); }
    // The tail falls down the back of the neck.
    put(sheet(24,14,(u,v) => { const a = -Math.PI/2+(u-.5)*2.1, r = .42+.05*v+.012*Math.sin(u*TAU*4)*v; return [Math.cos(a)*r*(1-.18*v),.03-.34*v+.05*Math.cos((u-.5)*Math.PI)*v,Math.sin(a)*r]; },false),velvet);
    // A gold wedge of cheese in a ring, right between the eyes.
    const badge = new T.Group(); badge.position.set(0,.17,.375); badge.rotation.x = -.34; hat.add(badge); const stick = (g,m,x = 0,y = 0,z = 0) => { const o = new T.Mesh(g,m); o.position.set(x,y,z); o.castShadow = true; badge.add(o); return o; };
    stick(new T.TorusGeometry(.105,.013,10,44),gold); const wedge = new T.Shape(); [[-.062,-.042],[.066,-.042],[.066,.0],[-.062,.052]].forEach(([x,y],i) => i ? wedge.lineTo(x,y) : wedge.moveTo(x,y)); for (const [x,y,r] of [[-.028,-.006,.013],[.026,-.02,.01]]) wedge.holes.push(new T.Path().absarc(x,y,r,0,TAU,true)); stick(new T.ExtrudeGeometry(wedge,{depth:.018,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:2,curveSegments:10}),new T.MeshStandardMaterial({color:0xffc93c,roughness:.4}));
    // The candle on top, and where it has dripped.
    put(new T.CylinderGeometry(.052,.06,.17,18),wax,0,.52,-.165); put(new T.SphereGeometry(.075,16,8),wax,0,.45,-.16).scale.y = .4; for (let i=0;i<6;i++) { const a = i*1.1, m = put(new T.CapsuleGeometry(.013,.05+.03*(i%3),4,8),wax,Math.cos(a)*.056,.55-.02*(i%3),-.165+Math.sin(a)*.056); m.rotation.z = -Math.cos(a)*.1; }
    put(new T.LatheGeometry([[0,0],[.026,.02],[.031,.05],[.017,.09],[0,.135]].map(([x,y]) => new T.Vector2(x,y)),14),new T.MeshBasicMaterial({color:0x8dffae}),0,.615,-.165); put(new T.LatheGeometry([[0,0],[.012,.015],[.013,.03],[0,.06]].map(([x,y]) => new T.Vector2(x,y)),10),new T.MeshBasicMaterial({color:0xffffff}),0,.62,-.163);
    hat.userData.brim = .03; return hat;
}
/** Baking foil, two springs and the wrong idea about reception. */
function antenna() {
    const {hat,put} = sew(), foil = new T.MeshStandardMaterial({color:0xf0f5f8,metalness:.7,roughness:.42,flatShading:true,envMap:ringLight(),envMapIntensity:1.7,side:T.DoubleSide}), steel = gleam(0xc4ccd2,.22), red = new T.MeshPhysicalMaterial({color:0xd23a48,roughness:.3,clearcoat:.7}), light = new T.MeshBasicMaterial({color:0x8dff6a}), r = dice(41);
    const creases = Array.from({length:31*13},() => r()-.5); put(sheet(30,12,(u,v) => { const i = Math.round(u*30)%30, j = Math.round(v*12), a = u*TAU, q = v*Math.PI/2, k = 1+creases[j*31+i]*.075*(1-v*.5); return [Math.cos(a)*.375*Math.cos(q)**.8*k,.03+.27*Math.sin(q)*k,Math.sin(a)*.395*Math.cos(q)**.8*k]; }),foil);
    put(new T.TorusGeometry(.392,.03,10,64).rotateX(Math.PI/2),red,0,.035,0);
    for (const s of [-1,1]) {
        // A bed spring, a ping-pong ball and a promise.
        const lean = y => [s*(.15+.42*y*y+.12*y),.27+.52*y,-.02], coil = Array.from({length:91},(_,i) => { const y = i/90, a = y*TAU*9, [x,h,z] = lean(y), q = .036-.012*y; return new T.Vector3(x+Math.cos(a)*q,h,z+Math.sin(a)*q); }); put(new T.TubeGeometry(new T.CatmullRomCurve3(coil),300,.0068,6),steel);
        put(new T.CylinderGeometry(.05,.062,.05,18),red,s*.15,.28,-.02).rotation.z = -s*.35; put(new T.SphereGeometry(.078,22,16),light,s*.71,.83,-.02); const orbit = put(new T.TorusGeometry(.115,.0075,8,40),steel,s*.71,.83,-.02); orbit.rotation.set(1.25,s*.4,0);
    }
    // A bottle cap for a dial.
    const dial = put(new T.CylinderGeometry(.068,.072,.03,21),red,0,.165,.372); dial.rotation.x = Math.PI/2-.42; const needle = put(new T.BoxGeometry(.012,.062,.012),new T.MeshStandardMaterial({color:0xfff3d0}),0,.178,.395); needle.rotation.set(-.42,0,-.5);
    hat.userData.brim = .03; return hat;
}
/** Half a ping-pong ball, a stripe of checks and goggles made from two bottle bottoms. */
function racer() {
    const {hat,put} = sew(), shell = new T.MeshPhysicalMaterial({color:0xc8322a,roughness:.28,clearcoat:.9,clearcoatRoughness:.15,envMap:ringLight(),envMapIntensity:.7,side:T.DoubleSide}), strap = cloth(0x2a1c14,twill(),.7,.3), steel = gleam(0xc8ced1,.2);
    const dome = k => (u,v) => { const a = u*TAU, q = v*Math.PI/2; return [Math.cos(a)*.385*k*Math.cos(q)**.8,.03+.33*k*Math.sin(q),Math.sin(a)*.41*k*Math.cos(q)**.8]; };
    put(sheet(72,22,dome(1)),shell);
    // The stripe runs from the brow to the neck.
    const flagged = drawn('racer',64,512,(ctx,w,h) => { for (let x=0;x<4;x++) for (let y=0;y<32;y++) { ctx.fillStyle = (x+y)%2 ? '#f6ecd4' : '#1b1714'; ctx.fillRect(x*w/4,y*h/32,w/4,h/32); } });
    put(sheet(8,48,(u,v) => { const s = (v-.5)*Math.PI*.98, x = (u-.5)*.2; return [x,.034+.334*Math.cos(s)**.9*(1-x*x*2),Math.sin(s)*.415*Math.max(.02,Math.abs(Math.sin(s)))**0]; },false),new T.MeshPhysicalMaterial({map:flagged,roughness:.35,clearcoat:.8,side:T.DoubleSide}));
    put(new T.TorusGeometry(.392,.018,10,72).rotateX(Math.PI/2),cloth(0x1d1613,twill(),.6,.3),0,.03,0).scale.z = 1.06;
    put(sheet(72,3,(u,v) => { const a = u*TAU, r = 1.012; return [Math.cos(a)*.385*r,.09+.05*v,Math.sin(a)*.41*r]; }),strap);
    const glass = new T.MeshPhysicalMaterial({color:0x7fd0e8,transparent:true,opacity:.6,roughness:.06,clearcoat:1,envMap:ringLight(),envMapIntensity:1.6});
    for (const s of [-1,1]) { const x = s*.125, ring = put(new T.TorusGeometry(.092,.02,10,30),steel,x,.15,.39); ring.rotation.set(-.35,s*.28,0); const lens = put(new T.SphereGeometry(.09,20,10,0,TAU,0,Math.PI/2).rotateX(Math.PI/2).scale(1,1,.35),glass,x,.15,.392); lens.rotation.set(-.35,s*.28,0); }
    put(new T.CylinderGeometry(.012,.012,.07,8).rotateZ(Math.PI/2),steel,0,.15,.415);
    hat.userData.brim = .03; return hat;
}
/** The crown of the first Protector: small, old, beaten by hand from one strip of gold, and bent where somebody sat on it. */
function protector() {
    const {hat,put} = sew(),worn = drawn('beaten',512,128,(c,w,h) => { c.fillStyle = '#8a8a8a'; c.fillRect(0,0,w,h); const r = dice(77); for (let i=0;i<420;i++) { const x = r()*w, y = r()*h, q = 4+r()*12, g = c.createRadialGradient(x,y,0,x,y,q); g.addColorStop(0,r() < .5 ? '#4a4a4a' : '#d8d8d8'); g.addColorStop(1,'#8a8a8a00'); c.fillStyle = g; c.beginPath(); c.arc(x,y,q,0,TAU); c.fill(); } },false);
    const gold = gleam(0xe6a63a,.34,{bumpMap:worn,bumpScale:3,side:T.DoubleSide}),bright = gleam(0xf8cf6a,.2),N = 5,bend = a => 1+.07*Math.cos(a*2+.6),sag = a => -.05*Math.max(0,Math.cos(a-2.3))**3;
    const wall = out => (u,v) => { const a = u*TAU, k = Math.abs(((u*N)%1+1)%1-.5)*2, rise = .13+.19*(1-k)**.85+sag(a)*1.6, y = v*rise, r = (.3+.1*y+out)*bend(a); return [Math.cos(a)*r,y+sag(a)*.3+.06,Math.sin(a)*r]; };
    put(sheet(150,10,wall(0)),gold); put(sheet(150,10,wall(-.016)),gold); for (const v of [0,1]) put(tubeAlong(u => wall(-.008)(u,v),v ? .009 : .019,150),bright);
    for (let i=0;i<N;i++) { const [x,y,z] = wall(-.008)((i+.5)/N,1); put(new T.SphereGeometry(i === 2 ? .024 : .034,16,12),bright,x,y+.022,z); }
    // One stone is left of five.
    const [x,y,z] = wall(.006)(.25,.42); put(new T.TorusGeometry(.045,.009,8,24),bright,x,y,z); put(new T.SphereGeometry(.04,18,12),new T.MeshPhysicalMaterial({color:0x2f9fe0,roughness:.05,clearcoat:1,emissive:0x1f6fb0,emissiveIntensity:.4,envMap:ringLight(),envMapIntensity:2}),x,y,z).scale.z = .6;
    return hat;
}
const velvet=()=>fedora(0x651335,0xf6bd53,0x361328);
const jade=()=>fedora(0x125f56,0xf0d6a2,0x153d3b);
export const hatModels = {velvet,jade,royal,protector,fedora,don,propeller,crown,visor,aces,graduate,helmet,hood,antenna,racer};
