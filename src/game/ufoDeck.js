import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {CHAIR,CLEANER,DECK,FUSE_REACH,PANELS,TUBES,SOCKETS,beamReach,spot} from '../systems/ufoDeckRules.js';
import {getSoftParticleTexture} from '../systems/softParticleTexture.js';
import {castReady,pawl} from './xenoCast.js';
import {pawlPortrait} from '../ui/pawlPortrait.js';

const TAU=Math.PI*2,R=DECK.radius,TOP=3.9,{lerp,smoothstep:smooth}=T.MathUtils;
const TEAL=0x7ff0d4,AMBER=0xffb45e,RED=0xff3a22;
let seed=7;const rnd=(a=1,b=0)=>{seed=(seed*16807)%2147483647;return b+(a-b)*(seed/2147483647);};

// --- painted surfaces ---------------------------------------------------------------------------------------------
function paint(w,h,draw,color=true){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;draw(canvas.getContext('2d'),w,h);
    const map=new T.CanvasTexture(canvas);if(color)map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    return map;
}
/** Scratches, dust and stains on whatever is already there. */
function wear(c,w,h,n){
    for(let i=0;i<n;i++){c.strokeStyle=rnd()<.55?`rgba(20,16,12,${rnd(.16)})`:`rgba(255,240,215,${rnd(.12)})`;c.lineWidth=rnd(1.6,.5);const x=rnd(w),y=rnd(h),a=rnd(TAU),l=rnd(70,4);c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);c.stroke();}
    for(let i=0;i<n/22;i++){const x=rnd(w),y=rnd(h),r=rnd(90,16),g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,`rgba(38,24,12,${rnd(.2,.04)})`);g.addColorStop(1,'rgba(38,24,12,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
}
/** One drawing for the colour of the floor and one for its relief. */
function floorArt(relief){
    return paint(2048,2048,(c,w)=>{
        const m=w/2,k=m/R;c.fillStyle=relief?'#8a8a8a':'#6d655c';c.fillRect(0,0,w,w);
        c.save();c.translate(m,m);
        const rings=[[DECK.hub,2.9,8],[2.9,4.4,14],[4.4,PANELS.from,18],[PANELS.to,R,48]];
        for(const [from,to,count] of rings)for(let i=0;i<count;i++){
            const a=i*TAU/count,b=(i+1)*TAU/count,v=rnd(15,-15);
            c.beginPath();c.arc(0,0,to*k-3,a+2.4/(to*k),b-2.4/(to*k));c.arc(0,0,from*k+3,b-2.4/(from*k),a+2.4/(from*k),true);c.closePath();
            c.fillStyle=relief?`rgb(${150+v/2},${150+v/2},${150+v/2})`:`rgb(${118+v},${108+v},${97+v})`;c.fill();
            c.lineWidth=relief?7:3;c.strokeStyle=relief?'#3c3c3c':'#2b2520';c.stroke();
            for(const [ra,da] of [[from*k+17,.09],[to*k-17,.09]])for(const s of [1,-1]){const q=(a+b)/2+s*((b-a)/2-da*2.4/(ra/k)),x=Math.cos(q)*ra,y=Math.sin(q)*ra;c.fillStyle=relief?'#e8e8e8':'#c9b89c';c.beginPath();c.arc(x,y,6,0,TAU);c.fill();c.fillStyle=relief?'#555':'#3a3028';c.fillRect(x-4,y-1,8,2);}
        }
        // Anti-slip pads around the engine.
        for(let ring=0;ring<4;ring++)for(let i=0;i<72;i++){const a=(i+ring%2/2)*TAU/72,q=(3.15+ring*.3)*k;c.save();c.rotate(a);c.translate(q,0);c.rotate(ring%2?.75:-.75);c.fillStyle=relief?'#d8d8d8':'#8d8171';c.fillRect(-9,-2.6,18,5.2);c.restore();}
        // The trapdoors: ribbed, with a warning edge.
        for(let i=0;i<PANELS.count;i++){
            const a=(i-.5)*TAU/PANELS.count-Math.PI/2,b=a+TAU/PANELS.count,o=PANELS.to*k,n=PANELS.from*k;
            c.save();c.beginPath();c.arc(0,0,o-2,a+.006,b-.006);c.arc(0,0,n+2,b-.006,a+.006,true);c.closePath();c.fillStyle=relief?'#777':'#4e4943';c.fill();c.clip();
            for(let q=n+26;q<o-20;q+=19){c.lineWidth=8;c.strokeStyle=relief?'#c9c9c9':'#6c655b';c.setLineDash([46,12]);c.lineDashOffset=q*3%58;c.beginPath();c.arc(0,0,q,a+.05,b-.05);c.stroke();}
            c.setLineDash([]);
            if(!relief)for(let s=0;s<46;s++){const q=a+s*(b-a)/46;c.fillStyle=s%2?'#d59a35':'#231d17';for(const [u,v] of [[n+3,n+17],[o-17,o-3]]){c.beginPath();c.arc(0,0,v,q,q+(b-a)/46);c.arc(0,0,u,q+(b-a)/46+.004,q+.004,true);c.fill();}}
            c.restore();
        }
        c.restore();if(!relief)wear(c,w,w,3600);
    },!relief);
}
const wallArt=()=>paint(512,512,(c,w,h)=>{c.fillStyle='#d8cbb3';c.fillRect(0,0,w,h);for(let i=0;i<9000;i++){c.fillStyle=`rgba(${rnd()<.5?'90,70,45':'255,250,235'},${rnd(.09)})`;c.fillRect(rnd(w),rnd(h),rnd(3,1),rnd(3,1));}wear(c,w,h,60);const g=c.createLinearGradient(0,h*.6,0,h);g.addColorStop(0,'rgba(60,40,22,0)');g.addColorStop(1,'rgba(60,40,22,.42)');c.fillStyle=g;c.fillRect(0,0,w,h);});
/** The night outside, with the curve of the world underneath. */
const skyArt=()=>paint(2048,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#03050f');g.addColorStop(.62,'#0c1a44');g.addColorStop(.8,'#3f6fae');g.addColorStop(.84,'#a7d8f2');g.addColorStop(.85,'#1c3550');g.addColorStop(1,'#0c1a26');c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<900;i++){const y=rnd()**1.3*h*.76,s=rnd()**5*2.6+.5;c.fillStyle=`rgba(255,${rnd(255,225)|0},${rnd(255,190)|0},${rnd(1,.25)*(1-y/h)})`;c.beginPath();c.arc(rnd(w),y,s,0,TAU);c.fill();}
    for(let i=0;i<260;i++){c.fillStyle=`rgba(255,${rnd(220,160)|0},90,${rnd(.7,.15)})`;c.beginPath();c.arc(rnd(w),h*rnd(1,.87),rnd(1.7,.5),0,TAU);c.fill();}
    const x=w*.3,y=h*.3,m=c.createRadialGradient(x,y,8,x,y,130);m.addColorStop(0,'rgba(255,248,222,.5)');m.addColorStop(1,'rgba(255,248,222,0)');c.fillStyle=m;c.fillRect(x-130,y-130,260,260);
    c.fillStyle='#f5ecd2';c.beginPath();c.arc(x,y,31,0,TAU);c.fill();c.fillStyle='#cfc4a6';for(const [a,b,r] of [[-9,-7,7],[8,4,9],[-4,13,5],[14,-12,4]]){c.beginPath();c.arc(x+a,y+b,r,0,TAU);c.fill();}
});
/** The farm, a long way down. */
const farmArt=()=>paint(512,512,(c,w,h)=>{
    c.fillStyle='#2f5a4a';c.fillRect(0,0,w,h);const hues=['#4f7d47','#6c9150','#a58a45','#3c6845','#83713b'];
    for(let i=0;i<34;i++){c.save();c.translate(rnd(w),rnd(h));c.rotate(.35);c.fillStyle=hues[i%5];c.fillRect(-40,-28,rnd(96,40),rnd(70,30));c.restore();}
    c.strokeStyle='#cbb98a';c.lineWidth=5;c.beginPath();c.moveTo(0,h*.7);c.bezierCurveTo(w*.4,h*.5,w*.5,h*.9,w,h*.35);c.stroke();c.fillStyle='#f3e4c4';c.fillRect(w*.52,h*.5,17,13);
    for(let i=0;i<26;i++){const x=rnd(w),y=rnd(h),r=rnd(80,25),g=c.createRadialGradient(x,y,2,x,y,r);g.addColorStop(0,'rgba(235,248,255,.6)');g.addColorStop(1,'rgba(235,248,255,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
});
/** What polished things aboard reflect. */
function shipLight(){
    const map=paint(256,128,c=>{const g=c.createLinearGradient(0,0,0,128);for(const [s,v] of [[0,'#5b5346'],[.3,'#91836c'],[.45,'#33507a'],[.58,'#6f6352'],[1,'#1d1814']])g.addColorStop(s,v);c.fillStyle=g;c.fillRect(0,0,256,128);c.fillStyle='#eafff8';c.fillRect(0,16,256,4);for(let i=0;i<8;i++){c.fillStyle=i%2?'#ffd193':'#c8fff0';c.fillRect(8+i*32,34,14,8);}});
    map.mapping=T.EquirectangularReflectionMapping;return map;
}
/** Crochet. Somebody had a lot of time up here. */
function crochet(size,colors){
    return paint(size,size,(c,w)=>{const m=w/2;c.clearRect(0,0,w,w);const rows=Math.floor(m/11);for(let r=rows;r>0;r--){const q=r*11-6,n=Math.round(q*TAU/13);for(let i=0;i<n;i++){const a=i*TAU/n+r*.3;c.save();c.translate(m+Math.cos(a)*q,m+Math.sin(a)*q);c.rotate(a+.6);c.fillStyle=colors[Math.floor(r/3)%colors.length];c.beginPath();c.ellipse(0,0,7.5,4.6,0,0,TAU);c.fill();c.strokeStyle='rgba(30,15,8,.45)';c.lineWidth=1.3;c.stroke();c.restore();}}});
}

/** Collects shapes by material, so that a wall full of parts is one draw call. */
function batch(scene){
    const bags=new Map(),pose=new T.Object3D();
    return {
        add(material,geometry,[x=0,y=0,z=0]=[],[rx=0,ry=0,rz=0]=[],turn=0){
            pose.position.set(x,y,z);pose.rotation.set(rx,ry,rz);pose.updateMatrix();
            let g=geometry.index?geometry.toNonIndexed():geometry.clone();g.applyMatrix4(pose.matrix);if(turn)g.rotateY(turn);
            for(const name of Object.keys(g.attributes))if(!['position','normal','uv'].includes(name))g.deleteAttribute(name);
            g.morphAttributes={};if(!bags.has(material))bags.set(material,[]);bags.get(material).push(g);
        },
        build(){for(const [material,list] of bags){const m=new T.Mesh(mergeGeometries(list),material);m.castShadow=!material.userData.flat;m.receiveShadow=!material.userData.flat;scene.add(m);}bags.clear();}
    };
}
const box=(w,h,d,r=.03)=>new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/2.01,h/2.01,d/2.01)),rod=(r,l,n=16,r2=r)=>new T.CylinderGeometry(r2,r,l,n),ball=(r,n=20)=>new T.SphereGeometry(r,n,Math.ceil(n*.7)),hoop=(r,t,n=64)=>{const g=new T.TorusGeometry(r,t,10,n);g.rotateX(Math.PI/2);return g;};
const lathe=(points,n=40)=>new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),n);
const wire=(points,r=.018)=>new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),28,r,7);

/** The inside of the ship: a round deck, an engine that runs on yarn, and far too many memories. */
export function createUfoDeck(){
    const scene=new T.Scene();scene.background=new T.Color(0x070605);scene.fog=new T.Fog(0x15110e,11,27);
    const env=shipLight(),b=batch(scene);
    const mat=(color,roughness,metalness,more={})=>new T.MeshStandardMaterial({color,roughness,metalness,envMap:env,envMapIntensity:.8,...more});
    const shine=(color,opacity=1)=>{const m=new T.MeshBasicMaterial({color,fog:false,transparent:opacity<1,opacity,depthWrite:opacity===1,blending:opacity<1?T.AdditiveBlending:T.NormalBlending});m.userData.flat=true;return m;};
    const iron=mat(0x3b3632,.46,.85),steel=mat(0x8b8378,.36,.9),brass=mat(0xc08a45,.33,.92),ivory=mat(0xffffff,.62,.05,{map:wallArt()}),rubber=mat(0x1b1816,.82,.1),wood=mat(0x8c6238,.9,0),oak=mat(0x54371f,.88,0),tealGlow=shine(TEAL),amberGlow=shine(AMBER);
    const put=(geometry,material,x=0,y=0,z=0,parent=scene)=>{const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m;};
    const flat=(geometry,material,x,y,z,parent)=>{const m=put(geometry,material,x,y,z,parent);m.castShadow=m.receiveShadow=false;return m;};
    const halo=(color,size,x,y,z,parent=scene,opacity=.7)=>{const s=new T.Sprite(new T.SpriteMaterial({map:getSoftParticleTexture(),color,opacity,blending:T.AdditiveBlending,depthWrite:false,fog:false}));s.scale.setScalar(size);s.position.set(x,y,z);parent.add(s);return s;};

    // --- floor ---
    const floorMap=floorArt(false),relief=floorArt(true),plate=mat(0xffffff,.55,.5,{map:floorMap,bumpMap:relief,bumpScale:1.6,envMapIntensity:.55});
    /** Part of the painted floor, cut out where it belongs. */
    function slab(from,to,a=0,length=TAU,segments=96,thick=0){
        const s=new T.Shape();s.absarc(0,0,to,a,a+length,false);
        if(length<TAU)s.absarc(0,0,from,a+length,a,true);else if(from){const hole=new T.Path();hole.absarc(0,0,from,0,TAU,true);s.holes.push(hole);}
        const g=thick?new T.ExtrudeGeometry(s,{depth:thick,bevelEnabled:false,curveSegments:segments}):new T.ShapeGeometry(s,segments);
        g.rotateX(-Math.PI/2);if(thick)g.translate(0,-thick,0);
        const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/R/2,.5-p.getZ(i)/R/2);
        return g;
    }
    const inner=put(slab(0,PANELS.from-.03),plate),outer=put(slab(PANELS.to+.03,R+.1),plate);inner.castShadow=outer.castShadow=false;
    const farm=new T.MeshBasicMaterial({map:farmArt(),fog:false}),fields=new T.MeshBasicMaterial({map:farm.map.clone(),fog:false});for(const m of [farm.map,fields.map])m.wrapS=m.wrapT=T.MirroredRepeatWrapping;fields.map.repeat.set(4,4);const below=flat(new T.CircleGeometry(R,48),fields,0,-3.2,0);below.rotation.x=-Math.PI/2;
    for(const [r,side] of [[PANELS.from-.03,T.FrontSide],[PANELS.to+.03,T.BackSide]]){const wall=flat(new T.CylinderGeometry(r,r,1.1,96,1,true),mat(0x2b2723,.7,.6,{side}),0,-.56,0);wall.receiveShadow=true;}
    for(const r of [PANELS.from+.04,PANELS.to-.04])flat(hoop(r,.018,128),tealGlow,0,-.28,0);
    const panels=Array.from({length:PANELS.count},(_,i)=>{
        // The shape is drawn in the plane, where the hatch lies at -90 degrees.
        const a=(i-.5)*TAU/PANELS.count-Math.PI/2+.008,g=new T.Group(),mid=i*TAU/PANELS.count,skin=plate.clone(),mesh=put(slab(PANELS.from+.02,PANELS.to-.02,a,TAU/PANELS.count-.016,14,.09),skin,0,0,0,g);
        skin.emissive=new T.Color(RED);skin.emissiveIntensity=0;scene.add(g);mesh.userData.mid=mid;
        return {group:g,skin,mid,drop:0};
    });
    b.add(steel,hoop(PANELS.from-.02,.022,128));b.add(steel,hoop(PANELS.to+.02,.022,128));

    // --- the hull ---
    const sky=new T.MeshBasicMaterial({map:skyArt(),side:T.BackSide,fog:false});sky.map.wrapS=T.RepeatWrapping;sky.map.repeat.x=3;const dome=flat(new T.CylinderGeometry(R+2.6,R+2.6,5,96,1,true),sky,0,2.1,0);
    const BAYS=24,step=TAU/BAYS,span=2*(R+.1)*Math.tan(step/2),blind=k=>k>=9&&k<=11||k===12||k===14||k===13;
    const glass=new T.MeshStandardMaterial({color:0x9fd8e8,transparent:true,opacity:.1,roughness:.05,metalness:.2,envMap:env,envMapIntensity:1.6,depthWrite:false});glass.userData.flat=true;
    for(let k=0;k<BAYS;k++){
        const a=k*step,at=(x,y,z)=>[x,y,z];
        // Padded below, like the inside of a very old car.
        b.add(iron,box(span,1.12,.16,.02),at(0,.56,R+.16),[],a);
        for(const x of [-1,0,1])b.add(ivory,box(span/3-.045,.74,.17,.07),at(x*span/3,.62,R+.05),[],a);
        b.add(rubber,box(span,.2,.12,.04),at(0,.1,R+.03),[],a);b.add(tealGlow,box(span*.82,.022,.02,.008),at(0,.225,R-.03),[],a);
        b.add(brass,box(span,.055,.24,.02),at(0,1.06,R+.03),[],a);
        if(blind(k)){b.add(iron,box(span,1.36,.12,.02),at(0,1.75,R+.13),[],a);b.add(ivory,box(span-.1,1.2,.1,.06),at(0,1.75,R+.06),[],a);}
        else{b.add(glass,new T.PlaneGeometry(span-.1,1.3),at(0,1.74,R+.1),[0,Math.PI,0],a);b.add(rubber,box(span,.07,.12,.02),at(0,1.12,R+.1),[],a);b.add(rubber,box(span,.07,.12,.02),at(0,2.4,R+.1),[],a);if(k%2)b.add(iron,box(.05,1.3,.07,.015),at(0,1.75,R+.12),[],a);}
        // A bent rib between two bays, with bolts.
        const h=a+step/2,rr=R+.12;
        b.add(steel,box(.17,2.5,.2,.045),[0,1.25,rr],[],h);b.add(steel,box(.17,1.75,.18,.045),[0,3.08,rr-.68],[-.94,0,0],h);
        for(const y of [.35,.85,1.35,2.15])b.add(brass,rod(.022,.03,8),[0,y,rr-.105],[Math.PI/2,0,0],h);
        b.add(k%3?tealGlow:amberGlow,box(.035,.42,.02,.01),[0,1.75,rr-.11],[],h);
        // The roof leans in.
        b.add(k%2?ivory:iron,box(span*.86,1.72,.08,.05),[0,3.06,rr-.56],[-.94,0,0],a);
        if(k%4===1){b.add(rubber,box(.8,.5,.05,.02),[0,3.02,rr-.62],[-.94,0,0],a);for(let i=0;i<5;i++)b.add(steel,box(.74,.03,.05,.01),[0,2.86+i*.075,rr-.45-i*.105],[-.94,0,0],a);}
    }
    for(const [r,y,t] of [[R+.02,2.47,.05],[R-1.32,3.62,.075],[R-3.3,TOP-.02,.055]])b.add(brass,hoop(r,t,128),[0,y,0]);
    for(const [y,r,m] of [[2.56,.045,iron],[2.68,.03,brass]])b.add(m,hoop(R-.12-(y-2.5)*.6,r,128),[0,y,0]);
    const roof=put(new T.RingGeometry(1.5,R-1.25,96),mat(0x2a2521,.7,.6,{side:T.DoubleSide}),0,TOP,0);roof.rotation.x=Math.PI/2;roof.castShadow=false;
    for(let i=0;i<12;i++){const a=i*TAU/12;b.add(iron,box(.12,.16,R-2.6,.03),[0,TOP-.08,(R+1.4)/2],[],a);b.add(steel,rod(.025,R-3,8),[.13,TOP-.09,(R+1.4)/2],[Math.PI/2,0,0],a);if(i%2)b.add(amberGlow,rod(.13,.03,24),[0,TOP-.17,5.2],[],a);else b.add(rubber,wire([[-.1,TOP-.1,3.4],[.35,TOP-.55,4.2],[.1,TOP-.42,5.2],[-.2,TOP-.12,6.2]],.03),[],[],a);}
    b.add(tealGlow,hoop(3.05,.03,96),[0,TOP-.1,0]);

    // --- the engine: a ball of yarn that glows, which explains a lot ---
    b.add(iron,lathe([[0,0],[DECK.hub,0],[DECK.hub,.09],[DECK.hub-.12,.15],[DECK.hub-.2,.17],[1.05,.42],[.98,.52],[.62,.56],[.6,.66],[0,.66]],64));
    b.add(brass,hoop(DECK.hub-.1,.032,96),[0,.155,0]);b.add(tealGlow,hoop(1.2,.016,96),[0,.36,0]);b.add(steel,hoop(.62,.04,64),[0,.64,0]);
    for(let i=0;i<16;i++)b.add(steel,box(.1,.05,.34,.02),[0,.29,1.24],[.62,0,0],i*TAU/16);
    b.add(iron,lathe([[0,TOP],[1.5,TOP],[1.45,TOP-.16],[.9,TOP-.42],[.64,TOP-.5],[.6,TOP-.72],[0,TOP-.72]],64));b.add(brass,hoop(.62,.045,64),[0,TOP-.7,0]);
    for(let i=0;i<8;i++)b.add(rubber,wire([[0,TOP-.3,1.05],[.1,TOP-.75,1.5],[.05,TOP-.5,2.2],[0,TOP-.12,2.7]],.035),[],[],i*TAU/8+.2);
    const column=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{clock:{value:0},tint:{value:new T.Color(TEAL)}},
        vertexShader:'varying vec2 u;varying vec3 n;varying vec3 v;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
        fragmentShader:'uniform float clock;uniform vec3 tint;varying vec2 u;varying vec3 n;varying vec3 v;void main(){float f=abs(dot(normalize(n),normalize(v)));float w=sin(u.x*25.+u.y*9.-clock*3.)*.5+.5;float s=sin(u.x*12.6-u.y*22.+clock*5.)*.5+.5;float a=(.05+.2*pow(w*s,2.)+.16*pow(1.-f,2.))*smoothstep(0.,.1,u.y)*smoothstep(1.,.9,u.y);gl_FragColor=vec4(mix(tint,vec3(1.),w*s*.4),a);\n#include <colorspace_fragment>\n}'});
    flat(rod(.5,TOP-1.4,48),column,0,TOP/2,0).geometry=new T.CylinderGeometry(.5,.5,TOP-1.4,48,1,true);
    flat(new T.CylinderGeometry(.55,.55,TOP-1.4,48,1,true),glass,0,TOP/2,0);
    const yarn=new T.Group();yarn.position.y=1.75;scene.add(yarn);
    const wool=new T.MeshStandardMaterial({color:0xc9fff0,emissive:0x35c9a4,emissiveIntensity:.95,roughness:.9});
    for(let i=0;i<13;i++){const t=put(new T.TorusGeometry(.27+.012*(i%3),.03,8,40),wool,0,0,0,yarn);t.rotation.set(i*.83,i*1.37,i*.4);t.castShadow=false;}
    put(ball(.26),new T.MeshStandardMaterial({color:0x7fe8cc,emissive:0x2aa586,emissiveIntensity:.9,roughness:1}),0,0,0,yarn).castShadow=false;
    const rings=[.4,.46].map((r,i)=>{const m=put(new T.TorusGeometry(r,.014,8,64),brass,0,1.75,0);m.userData.i=i;return m;}),heartHalo=halo(TEAL,2.6,0,1.75,0,scene,.5);

    // --- the turning beams, each with its own lens on the engine ---
    const arms=Array.from({length:4},()=>{
        const g=new T.Group();scene.add(g);
        const turret=put(box(.34,.2,.36,.05),steel,0,DECK.height-.05,DECK.hub-.12,g),lens=flat(ball(.075),shine(0xffc2b0),0,DECK.height-.05,DECK.hub+.07,g);
        const beam=new T.Group();beam.position.set(0,DECK.height-.05,DECK.hub+.08);g.add(beam);
        for(const [r,o,c] of [[.016,1,0xfff1ea],[.05,.55,0xff6a4a],[.13,.16,RED]]){const q=new T.CylinderGeometry(r,r,1,10,1,true);q.rotateX(Math.PI/2);q.translate(0,0,.5);flat(q,shine(c,o),0,0,0,beam).frustumCulled=false;}
        // Its light on the plates.
        const q=new T.PlaneGeometry(1.15,1);q.rotateX(-Math.PI/2);q.translate(0,0,.5);const m=shine(RED,.42);m.map=glowStrip();flat(q,m,0,-DECK.height+.062,0,beam).frustumCulled=false;
        const end=halo(0xff7a55,.7,0,DECK.height-.05,1,g,.95);
        return {g,beam,end,turret,lens};
    });
    function glowStrip(){return paint(64,8,(c,w,h)=>{const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'#000');g.addColorStop(.5,'#fff');g.addColorStop(1,'#000');c.fillStyle=g;c.fillRect(0,0,w,h);});}

    // --- Nana's collection ---
    const clay=mat(0xb5663e,.85,0),orange=mat(0xdb7420,.6,0),yellow=mat(0xf2c11f,.38,0),leather=mat(0x5a3520,.62,.05),blue=mat(0x3c6ea8,.6,0),skin=mat(0xe3b08a,.7,0),white=mat(0xf0ebe0,.75,0),green=mat(0x4d7a35,.8,0),scarlet=mat(0xb3322a,.65,0);
    const treasures=[
        g=>{for(let i=0;i<10;i++){const s=put(ball(.17),orange,Math.cos(i*TAU/10)*.1,0,Math.sin(i*TAU/10)*.1,g);s.scale.set(.75,1,.75);}put(rod(.03,.14,8,.02),green,0,.2,0,g).rotation.z=.25;},
        g=>{put(ball(.17),yellow,0,-.03,0,g).scale.set(1,.78,1.25);put(ball(.115),yellow,0,.17,.12,g);put(new T.ConeGeometry(.05,.11,16),orange,0,.155,.265,g).rotation.x=Math.PI/2;for(const s of [-1,1])put(ball(.017,10),rubber,s*.05,.2,.215,g);put(new T.ConeGeometry(.07,.14,12),yellow,0,.05,-.22,g).rotation.x=-.9;},
        g=>{put(lathe([[0,-.25],[.15,-.25],[.17,-.1],[.11,.08],[0,.1]]),blue,0,0,0,g);put(ball(.09),skin,0,.13,0,g);put(new T.ConeGeometry(.105,.26,20),scarlet,0,.29,-.01,g).rotation.x=-.12;put(new T.ConeGeometry(.085,.17,16),white,0,.05,.06,g).rotation.x=Math.PI-.25;put(ball(.024,10),skin,0,.13,.095,g);put(new T.TorusGeometry(.155,.018,8,32),leather,0,-.08,0,g).rotation.x=Math.PI/2;},
        g=>{put(lathe([[0,-.2],[.12,-.2],[.17,.06],[.19,.06],[.19,.12],[.155,.12],[.15,.07],[0,.07]]),clay,0,0,0,g);for(let i=0;i<11;i++){const l=put(new T.ConeGeometry(.035,.3,6),green,Math.cos(i*2.4)*.07,.2,Math.sin(i*2.4)*.07,g);l.rotation.set(Math.sin(i*2.4)*.55,0,-Math.cos(i*2.4)*.55);}},
        g=>{put(rod(.095,.26,20,.11),leather,0,.08,-.05,g);const toe=put(ball(.105),leather,0,-.09,.07,g);toe.scale.set(.95,.72,1.75);put(box(.2,.05,.4,.02),rubber,0,-.17,.05,g);put(new T.TorusGeometry(.105,.02,8,28),oak,0,.21,-.05,g).rotation.x=Math.PI/2;for(let i=0;i<3;i++)put(rod(.008,.12,6),white,0,.0+i*.06,.05,g).rotation.z=Math.PI/2;},
        g=>{put(rod(.15,.1,32),steel,0,0,0,g).rotation.x=Math.PI/2;put(new T.CircleGeometry(.13,32),white,0,0,.052,g);for(const s of [-1,1]){put(ball(.06,14),brass,s*.09,.17,0,g).scale.y=.7;put(rod(.015,.09,8),brass,s*.08,-.16,0,g).rotation.z=s*.4;}const h=put(box(.014,.09,.01,.004),rubber,0,.04,.058,g);put(box(.012,.07,.01,.004),rubber,.03,-.005,.058,g).rotation.z=1.2;h.rotation.z=.2;}
    ];
    const floats=TUBES.map((s,i)=>{
        // Everything above the base steps aside when it stands between the camera and the cat.
        const high=new T.Group(),t=batch(high);scene.add(high);
        b.add(iron,lathe([[0,0],[s.r+.04,0],[s.r+.04,.08],[s.r-.02,.13],[s.r-.02,.34],[s.r-.1,.4],[0,.4]],40),[s.x,0,s.z]);b.add(brass,hoop(s.r-.05,.03,48),[s.x,.395,s.z]);b.add(tealGlow,hoop(s.r-.015,.014,48),[s.x,.235,s.z]);
        t.add(iron,lathe([[0,2.02],[s.r-.1,2.02],[s.r-.02,2.08],[s.r-.02,2.24],[.3,2.36],[.24,2.5],[0,2.5]],40),[s.x,0,s.z]);t.add(brass,hoop(s.r-.05,.026,48),[s.x,2.04,s.z]);t.add(rubber,rod(.11,TOP-2.45,16),[s.x,(TOP+2.45)/2,s.z]);
        for(let k=0;k<3;k++){const q=k*TAU/3+i;t.add(steel,rod(.017,1.64,8),[s.x+Math.sin(q)*(s.r-.045),1.21,s.z+Math.cos(q)*(s.r-.045)]);}
        flat(new T.CylinderGeometry(s.r-.08,s.r-.08,1.62,40,1,true),glass,s.x,1.21,s.z,high).renderOrder=3;
        const light=shine(i%2?0xffc987:TEAL,.13);light.side=T.DoubleSide;flat(new T.CylinderGeometry(s.r-.3,s.r-.12,1.6,32,1,true),light,s.x,1.2,s.z,high);const pad=flat(new T.CircleGeometry(s.r-.12,32),shine(i%2?0xffe0b3:0xc6fff0,.75),s.x,.41,s.z);pad.rotation.x=-Math.PI/2;
        const thing=new T.Group();treasures[i](thing);thing.scale.setScalar(1.12);thing.position.set(s.x,1.15,s.z);high.add(thing);t.build();thing.userData.high=high;
        return thing;
    });

    // --- the pilot's corner: a chair, a lamp, a rug and a blanket for somebody who is late ---
    const face=Math.atan2(CHAIR.x,CHAIR.z),nook=new T.Group();nook.position.set(CHAIR.x,0,CHAIR.z);nook.rotation.y=face;scene.add(nook);
    const rug=flat(new T.CircleGeometry(1.05,64),mat(0xffffff,1,0,{map:crochet(512,['#b5523c','#e8d9b5','#4f8577','#d9a441']),transparent:true,envMapIntensity:.1}),0,.014,-.25,nook);rug.rotation.x=-Math.PI/2;rug.receiveShadow=true;
    const plush=mat(0x8d3f30,.85,0),velvet=(g,x,y,z)=>put(g,plush,x,y,z,nook);
    put(rod(.2,.05,28,.17),iron,0,.03,0,nook);put(rod(.045,.2,16),steel,0,.14,0,nook);velvet(box(.52,.13,.48,.06),0,.29,0);const rest=velvet(box(.5,.56,.13,.065),0,.59,-.24);rest.rotation.x=-.14;for(const s of [-1,1]){velvet(box(.09,.14,.42,.045),s*.28,.4,.0);put(ball(.016,8),brass,s*.12,.7,-.155,nook);put(ball(.016,8),brass,s*.12,.52,-.175,nook);}
    const knit=mat(0xffffff,1,0,{map:crochet(256,['#e6b84f','#d9773f','#efe3c8']),envMapIntensity:.1}),blanket=put(box(.4,.36,.035,.017),knit,.09,.5,-.13,nook);blanket.rotation.set(-.2,0,.12);
    put(rod(.012,.95,10),brass,.72,.5,-.2,nook);put(rod(.13,.03,24),brass,.72,.03,-.2,nook);put(new T.CylinderGeometry(.11,.21,.22,28,1,true),mat(0xffe2b0,.9,0,{side:T.DoubleSide,emissive:0xffa648,emissiveIntensity:.95}),.72,1.02,-.2,nook).castShadow=false;halo(0xffb25e,1.7,.72,.98,-.2,nook,.5);
    // The desk stands against the hull and watches three things at once.
    b.add(iron,box(1.7,.5,.34,.05),[0,.62,R-.18],[-.25,0,0],face);b.add(steel,box(1.74,.05,.5,.02),[0,.86,R-.24],[],face);
    const screens=[-.55,0,.55].map((x,i)=>{
        const canvas=document.createElement('canvas');canvas.width=192;canvas.height=128;const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
        const g=new T.Group();g.rotation.y=face;scene.add(g);put(box(.5,.37,.07,.03),rubber,x,1.13,R-.24,g);const s=flat(new T.PlaneGeometry(.43,.3),new T.MeshBasicMaterial({map,fog:false}),x,1.13,R-.279,g);s.rotation.y=Math.PI;
        return {ctx:canvas.getContext('2d'),map,i};
    });
    for(let i=0;i<15;i++)b.add([amberGlow,tealGlow,brass][i%3],rod(.018,.02,10),[-.63+i*.09,.893,R-.4+(i%2)*.06],[],face);
    let screenAt=-1;
    function drawScreens(time,alarm){
        const f=Math.floor(time*9);if(f===screenAt)return;screenAt=f;const on=alarm?'#ff6a50':'#8dffe0';
        for(const {ctx:c,map,i} of screens){
            c.fillStyle=alarm?'#2a0705':'#04201b';c.fillRect(0,0,192,128);c.strokeStyle=c.fillStyle=on;c.lineWidth=2;
            if(i===0){for(const r of [18,36,54]){c.globalAlpha=.4;c.beginPath();c.arc(96,64,r,0,TAU);c.stroke();}c.globalAlpha=1;const a=time*1.6;c.beginPath();c.moveTo(96,64);c.lineTo(96+Math.cos(a)*54,64+Math.sin(a)*54);c.stroke();c.font='700 26px sans-serif';if(f%8<5)c.fillText('?',126,48);}
            else if(i===1){c.beginPath();for(let x=0;x<192;x+=2){const k=(x/192+time*.25)%1*6%1,y=64-(k>.42&&k<.5?38*Math.sin((k-.42)*39):k>.5&&k<.56?-20*Math.sin((k-.5)*52):2*Math.sin(x*.3+time*4));x?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();}
            else for(let k=0;k<9;k++){const h=22+50*Math.abs(Math.sin(k*1.7+time*(1+k*.13)));c.fillRect(18+k*18,112-h,11,h);}
            c.globalAlpha=.12;for(let y=f%4;y<128;y+=4){c.fillStyle='#000';c.fillRect(0,y,192,2);}c.globalAlpha=1;map.needsUpdate=true;
        }
    }
    // The wall that Nana has been keeping.
    const frames=[];
    for(let i=0;i<8;i++){
        const a=T.MathUtils.degToRad(136+(i%4)*10.4+(i>3?5:0)),y=i>3?1.48:2.02,g=new T.Group(),s=spot(a,R-.02);g.position.set(s.x,y+.05*Math.sin(i*5),s.z);g.rotation.set(0,a+Math.PI,.08*Math.sin(i*7),'YXZ');
        put(box(.46,.46,.035,.012),i%2?oak:brass,0,0,.02,g);const photo=flat(new T.PlaneGeometry(.37,.37),new T.MeshStandardMaterial({color:0xffffff,roughness:.55,emissive:0xffffff,emissiveIntensity:.18}),0,0,.041,g);
        scene.add(g);frames.push(photo);
    }
    const bulbs=Array.from({length:14},(_,i)=>{const a=T.MathUtils.degToRad(133+i*3.1),y=2.34-.09*Math.abs(Math.sin(i*.72)),s=spot(a,R-.09);const l=flat(ball(.026,10),shine(i%3?0xffd99a:0xff9c6a),s.x,y,s.z);return l;});
    const ready=castReady().then(()=>{
        const rider=pawl();
        return new Promise(resolve=>{(function wait(n){if(rider.ready||!n)resolve(rider);else setTimeout(wait,50,n-1);})(100);});
    }).then(rider=>{
        if(!rider.ready)return;
        const strip=pawlPortrait(rider);
        frames.forEach((photo,i)=>{
            const map=paint(192,192,c=>{const g=c.createLinearGradient(0,0,0,192);const [p,q]=[['#e6cf98','#b98d57'],['#b6d4c4','#5f8c80'],['#e2b197','#a5614b'],['#c6c0de','#6d668f']][i%4];g.addColorStop(0,p);g.addColorStop(1,q);c.fillStyle=g;c.fillRect(0,0,192,192);c.drawImage(strip,(i%8)*160,0,160,160,6,10,182,182);wear(c,192,192,30);});
            photo.material.map=photo.material.emissiveMap=map;photo.material.needsUpdate=true;
        });
    }).catch(error=>console.error('The pictures on the wall are missing',error));

    // --- what the rats did to it ---
    const {core}=DECK,z=core.z-.1;
    b.add(iron,lathe([[0,0],[.52,0],[.52,.07],[.4,.13],[.34,.5],[.42,.56],[0,.56]],32),[0,0,z]);
    const chest=new T.Group();chest.position.set(0,.8,z);scene.add(chest);
    put(box(.62,.42,.44,.015),wood,0,0,0,chest);for(const x of [-.23,.23])put(box(.075,.45,.47,.01),oak,x,0,0,chest);for(const y of [-.19,.19])put(box(.64,.05,.465,.01),oak,0,y,0,chest);
    for(const x of [-.23,.23])for(const y of [-.19,.19])put(rod(.013,.02,6),steel,x,y,.24,chest).rotation.x=Math.PI/2;
    put(rod(.1,.1,20),steel,-.12,.27,.02,chest);const dish=put(lathe(Array.from({length:9},(_,i)=>[i*.028,(i*.028)**2*2]),24),mat(0x9aa0a0,.35,.9,{side:T.DoubleSide}),.15,.3,0,chest);dish.rotation.set(.5,0,-.3);
    const eye=put(ball(.085,24),new T.MeshStandardMaterial({color:0x4a0d08,emissive:RED,emissiveIntensity:3,roughness:.2}),0,.02,.225,chest),eyeHalo=halo(RED,1.1,0,.02,.32,chest,.8);
    const scrawl=flat(new T.PlaneGeometry(.52,.16),new T.MeshStandardMaterial({transparent:true,map:paint(256,80,c=>{c.fillStyle='#c7341f';c.strokeStyle='#c7341f';c.lineWidth=9;c.lineCap='round';c.font='700 60px "Comic Sans MS",cursive';c.fillText('→ 🐀 ←',20,60);})}),0,-.12,.238,chest);
    [[-.7,0xb63a2b],[-.4,0x2d8a5a],[.35,0xd8a531],[.72,0x3b69a8]].forEach(([x,c],i)=>{const m=mat(c,.6,0);b.add(m,wire([[x*.35,1.05,z-.05],[x*.7,1.42+i*.05,z-.35],[x*1.25,1.05,z-.75],[x*1.7,.3+i*.1,z-1.05]],.02));b.add(m,wire([[x*.4,.75,z+.2],[x*1.1,.12,z+.5],[x*2,.03,z+.15],[x*2.7,.05,z-.8]],.018));});
    for(const [x,r] of [[-1.15,.14],[1.2,-.1]]){b.add(wood,box(.2,1.55,.05,.008),[x,1.75,z-1.12],[0,0,r]);b.add(wood,box(.2,1.4,.05,.008),[x*.8,1.8,z-1.09],[0,0,1.1+r]);}
    // The cage of light around it. Every fuse holds one of its rings.
    const cage=new T.Group();cage.position.set(0,0,z);scene.add(cage);
    const wall=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{clock:{value:0},power:{value:1}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'uniform float clock;uniform float power;varying vec2 u;void main(){vec2 g=vec2(u.x*26.+u.y*8.,u.x*26.-u.y*8.);vec2 f=abs(fract(g)-.5);float e=smoothstep(.36,.5,max(f.x,f.y));float s=.5+.5*sin(u.y*9.-clock*4.);gl_FragColor=vec4(vec3(1.,.62,.28)*(e*.75+.1+s*.12),(e*.5+.09)*power);\n#include <colorspace_fragment>\n}'});
    flat(new T.CylinderGeometry(.86,.86,1.6,48,1,true),wall,0,.9,0,cage);
    const bands=[.3,.9,1.5].map(y=>flat(hoop(.87,.028,64),shine(0xffa04a),0,y,0,cage));

    // --- fuses ---
    const sockets=SOCKETS.map(angle=>{
        const g=new T.Group();g.rotation.y=angle;scene.add(g);
        put(box(.72,.95,.34,.07),iron,0,.62,R-.14,g);put(box(.56,.74,.1,.05),ivory,0,.64,R-.32,g);for(const y of [.36,.92])put(rod(.13,.06,24),brass,0,y,R-.42,g);
        const lamp=flat(rod(.018,.02,8),shine(0x5b5146),.21,.95,R-.375,g);
        const tube=new T.Group();tube.position.set(0,.64,R-.42);g.add(tube);const core_=shine(AMBER),shell=flat(rod(.085,.46,24),new T.MeshBasicMaterial({color:AMBER,transparent:true,opacity:.35,blending:T.AdditiveBlending,depthWrite:false}),0,0,0,tube);flat(rod(.03,.44,12),core_,0,0,0,tube);for(const s of [-1,1])put(rod(.095,.06,24),steel,0,s*.23,0,tube);const glow=halo(AMBER,1.3,0,0,.1,tube,.75);
        // The ring on the floor fills while the cat pulls.
        const at=new T.Group();at.position.set(0,.02,R-1.3);g.add(at);const track=flat(new T.RingGeometry(FUSE_REACH-.13,FUSE_REACH-.05,64),shine(AMBER,.35),0,0,0,at),fill=flat(new T.RingGeometry(FUSE_REACH-.17,FUSE_REACH-.01,64),shine(0x9dff8a),0,.004,0,at);track.rotation.x=fill.rotation.x=-Math.PI/2;
        return {angle,tube,at,fill,lamp,shell,glow,off:0};
    });

    // --- the cleaner. The doily was Nana's idea ---
    const cleaner=new T.Group(),hull=new T.Group();scene.add(cleaner);cleaner.add(hull);
    put(lathe([[0,.05],[.36,.05],[.4,.09],[.41,.16],[.37,.23],[.2,.27],[0,.275]],48),ivory,0,0,0,hull);put(hoop(.405,.022,48),rubber,0,.12,0,hull);put(hoop(.3,.012,48),brass,0,.253,0,hull);
    const lace=flat(new T.CircleGeometry(.25,48),new T.MeshStandardMaterial({color:0xfffaf0,roughness:1,transparent:true,alphaMap:paint(256,256,c=>{c.fillStyle='#000';c.fillRect(0,0,256,256);c.fillStyle='#fff';for(let i=0;i<16;i++){const a=i*TAU/16;c.beginPath();c.arc(128+Math.cos(a)*104,128+Math.sin(a)*104,22,0,TAU);c.fill();}c.beginPath();c.arc(128,128,104,0,TAU);c.fill();c.fillStyle='#000';for(const [n,r,s] of [[16,104,8],[16,82,7],[12,58,9],[8,32,8]])for(let i=0;i<n;i++){const a=(i+.5*(r%4))*TAU/n;c.beginPath();c.arc(128+Math.cos(a)*r,128+Math.sin(a)*r,s,0,TAU);c.fill();}},false)}),0,.279,0,hull);lace.rotation.x=-Math.PI/2;lace.receiveShadow=true;
    const visor=put(box(.4,.085,.06,.03),rubber,0,.165,.37,hull);visor.rotation.x=-.2;const look=[-.075,.075].map(x=>flat(box(.07,.045,.02,.01),shine(TEAL),x,.17,.403,hull));
    put(rod(.008,.2,8),steel,-.2,.36,-.12,hull);const tip=flat(ball(.024,10),shine(TEAL),-.2,.47,-.12,hull);
    const brushes=[-1,1].map(s=>{const g=new T.Group();g.position.set(s*.27,.03,.3);cleaner.add(g);for(let i=0;i<9;i++){const h=put(box(.012,.008,.2,.003),rubber,0,0,0,g);h.geometry=h.geometry.clone();h.geometry.translate(0,0,.09);h.rotation.y=i*TAU/9;h.castShadow=false;}return g;});
    const sight=new T.MeshBasicMaterial({color:TEAL,transparent:true,opacity:.22,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,map:paint(256,256,c=>{const g=c.createRadialGradient(128,128,10,128,128,126);g.addColorStop(0,'#fff');g.addColorStop(.75,'#777');g.addColorStop(1,'#000');c.fillStyle=g;c.fillRect(0,0,256,256);})});
    const cone=flat(new T.CircleGeometry(CLEANER.sight,40,Math.PI/2-CLEANER.cone,CLEANER.cone*2),sight,0,.03,0,cleaner);cone.geometry.rotateX(-Math.PI/2);cone.geometry.rotateY(Math.PI);
    const stars=Array.from({length:3},()=>halo(0xffe27a,.22,0,.5,0,cleaner,1));

    // --- the way out ---
    const hatch=new T.Group();hatch.position.set(DECK.hatch.x,.016,DECK.hatch.z);scene.add(hatch);
    const well=flat(new T.CircleGeometry(.8,48),farm,0,0,0,hatch);well.rotation.x=-Math.PI/2;
    const blades=Array.from({length:8},(_,i)=>{const s=new T.Shape();s.moveTo(0,0);s.lineTo(.82,0);s.absarc(0,0,.82,0,TAU/8+.02,false);const g=new T.ExtrudeGeometry(s,{depth:.018,bevelEnabled:false});g.rotateX(-Math.PI/2);const m=put(g,steel,0,.006,0,hatch);m.userData.a=i*TAU/8;return m;});
    put(hoop(.88,.075,64),iron,0,.03,0,hatch);const collar=flat(hoop(.88,.022,64),shine(AMBER),0,.105,0,hatch),shaft=shine(0xcdf6ff,.0);shaft.side=T.DoubleSide;flat(new T.CylinderGeometry(1.05,.78,2.6,40,1,true),shaft,0,1.3,0,hatch);
    b.build();

    // --- light ---
    scene.add(new T.HemisphereLight(0xffe9cc,0x3a4442,1.3));
    const key=new T.SpotLight(0xfff0d8,95,13,1.12,.75,1.7),engine=new T.PointLight(TEAL,13,11,1.7),lamp=new T.PointLight(0xffa04f,7,6,1.7),danger=new T.PointLight(RED,5,6,1.7);
    key.position.set(.6,TOP-.15,1.2);key.target.position.set(0,0,0);key.castShadow=true;key.shadow.mapSize.set(1536,1536);key.shadow.camera.near=.4;key.shadow.camera.far=13;key.shadow.bias=-.0006;key.shadow.normalBias=.03;
    engine.position.set(0,2,0);const l=spot(face,CHAIR&&R-1.35);lamp.position.set(l.x+.6,1.35,l.z+.2);danger.position.set(0,1.5,core.z+.9);scene.add(key,key.target,engine,lamp,danger);
    const calm=new T.Color(TEAL),alarmed=new T.Color(0xff5a3a),tint=new T.Color();
    // A little light goes wherever the cat goes.
    const follow=new T.PointLight(0xffe3bd,5,4.5,1.4);scene.add(follow);
    let lift=0;
    return {scene,ready,
        /** Keeps the cat in sight and in the light. */
        watch(eye,cat){
            follow.position.set(cat.x*.88,1.7,cat.z*.88);
            const dx=cat.x-eye.x,dz=cat.z-eye.z,l=dx*dx+dz*dz||1;
            floats.forEach((g,i)=>{const s=TUBES[i],u=Math.max(0,Math.min(1,((s.x-eye.x)*dx+(s.z-eye.z)*dz)/l));g.userData.high.visible=u>=.93||Math.hypot(eye.x+dx*u-s.x,eye.z+dz*u-s.z)>s.r+.22;});
        },
        reset(run){
            sockets.forEach(s=>{s.fuse=run.fuses.find(f=>f.angle===s.angle)??null;s.off=s.fuse?0:1;s.tube.visible=s.at.visible=!!s.fuse;s.lamp.material.color.set(s.fuse?AMBER:0x3a332c);});
            panels.forEach(p=>{p.drop=0;});lift=0;chest.visible=true;this.update(0,run);
        },
        update(dt,run){
            const {time,core:gone,cleaner:c}=run,alarm=gone?.5+.5*Math.sin(time*8):0,open=run.hatch;
            arms.forEach((a,i)=>{
                a.g.visible=i<run.arms;if(!a.g.visible)return;
                const angle=run.armAngle(i),length=Math.max(.05,beamReach(angle)-DECK.hub-.08);a.g.rotation.y=angle;a.beam.scale.z=length;a.end.position.z=DECK.hub+.08+length;a.end.scale.setScalar(.6+.18*Math.sin(time*31+i));
            });
            yarn.rotation.set(time*.35,time*(gone?2.4:.8),0);yarn.position.y=1.75+.05*Math.sin(time*1.6);rings.forEach((m,i)=>m.rotation.set(time*(.7+i*.4),time*(i?-.9:.5),0));column.uniforms.clock.value=time*(gone?2:1);
            floats.forEach((g,i)=>{g.position.y=1.15+.07*Math.sin(time*.9+i*1.9);g.rotation.set(.12*Math.sin(time*.5+i),time*(.25+.05*i),.1*Math.sin(time*.7+i));});
            sockets.forEach(s=>{
                if(!s.fuse)return;
                if(s.fuse.out)s.off=Math.min(1,s.off+dt*1.8);
                const pull=s.fuse.pulled;s.tube.position.z=R-.42-.16*pull-s.off*.5;s.tube.position.y=.64+s.off*(.5-1.6*s.off);s.tube.rotation.z=.05*Math.sin(time*40)*(pull>0&&pull<1?1:0)+s.off*2;s.tube.visible=s.off<1;s.at.visible=!s.fuse.out;
                s.fill.geometry.setDrawRange(0,Math.floor(64*Math.min(1,pull))*6);s.glow.material.opacity=.55+.2*Math.sin(time*3+s.angle);s.lamp.material.color.set(s.fuse.out?0x7dff72:AMBER);
            });
            const out=run.fuses.filter(f=>f.out).length;bands.forEach((m,i)=>{m.visible=i>=out;});wall.uniforms.clock.value=time;wall.uniforms.power.value=lerp(wall.uniforms.power.value,out===3?0:1-out*.22,Math.min(1,dt*5||1));cage.visible=!gone;
            chest.visible=!gone;eye.material.emissiveIntensity=(time*2)%1<.5?4:1;eyeHalo.material.opacity=(time*2)%1<.5?.85:.25;
            // The trapdoors blink, fall and come back up.
            panels.forEach((p,i)=>{
                const s=run.panels[i],down=s.state==='open';p.drop=T.MathUtils.clamp(p.drop+(down?dt*3.6:-dt*2.2),0,1);const k=p.drop*p.drop;
                p.group.position.set(Math.sin(p.mid)*k*-.2,-2.9*k,Math.cos(p.mid)*k*-.2);p.group.visible=p.drop<.98;p.skin.emissiveIntensity=s.state==='warn'?(Math.sin(time*26)>0?.75:.12):0;if(s.state==='warn')p.group.position.y=.012*Math.sin(time*70+i);
            });
            // The cleaner.
            const mood=c.state==='stunned'?0x4a4a44:c.state==='chase'||gone?RED:TEAL,dizzy=c.state==='stunned';
            cleaner.position.set(c.x,0,c.z);cleaner.rotation.y=c.yaw;hull.position.y=dizzy?0:.012+.008*Math.sin(time*19);hull.rotation.z=dizzy?.13*Math.sin(time*5):c.state==='chase'?.03*Math.sin(time*33):0;
            for(const e of look)e.material.color.set(mood);tip.material.color.set(mood);sight.color.set(mood);sight.opacity=dizzy?0:c.state==='chase'?.4:.24;cone.visible=!dizzy;brushes.forEach((g,i)=>{g.rotation.y+=dizzy?0:dt*(i?-13:13);});
            stars.forEach((s,i)=>{s.visible=dizzy;const a=time*4+i*TAU/3;s.position.set(Math.cos(a)*.3,.48,Math.sin(a)*.3);});
            // The hatch turns open bit by bit, so that everybody can see how long it still takes.
            lift=lerp(lift,open,Math.min(1,dt*6||1));for(const m of blades){const a=m.userData.a+lift*1.1;m.rotation.y=a;m.position.set(Math.cos(a+.4)*lift*.72,.006,-Math.sin(a+.4)*lift*.72);m.scale.setScalar(1-.62*lift);m.visible=lift<.985;}
            shaft.opacity=.16*smooth(open,.9,1);collar.material.color.set(open===1?0x9dff8a:gone?((time*4)%1<.5?0xffd27a:0x6a4a22):AMBER);
            tint.copy(calm).lerp(alarmed,gone?.5+.5*alarm:0);tealGlow.color.copy(tint);column.uniforms.tint.value.copy(tint);engine.color.copy(tint);engine.intensity=gone?9+10*alarm:13+1.2*Math.sin(time*2.1);heartHalo.material.color.copy(tint);
            key.intensity=gone?46:95;danger.intensity=gone?0:4+2*Math.sin(time*6);bulbs.forEach((m,i)=>{m.visible=!gone||(i+Math.floor(time*6))%3>0;});
            dome.rotation.y=time*.012;farm.map.offset.x=time*.004;fields.map.offset.x=time*.016;drawScreens(time,gone);
        }
    };
}
