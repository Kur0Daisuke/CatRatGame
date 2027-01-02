import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {createBlasts,createFoes} from './defenseFoes.js';
import {createActor} from './kingdomActors.js';
import {xenorat} from './xenoCast.js';
import {EDGE,EYE,TURN,WELL} from './archiveRules.js';
import {shaft} from './collectorShip.js';
import {ball,cast,cutout,forge,hoop,lamp,limb,metals,nightSky,pipe,shellMaterial,slab,turn} from './warMetal.js';
import {mist} from './nanaShip.js';

// The heart of the Collector: a round hall whose ceiling is made like its floor, glass all around with somebody in it, and the
// Archive in the middle. When it turns the hall over, everything turns except whoever looks at it.

const {sin,cos,PI,max,min,abs,atan2,hypot} = Math,TAU = PI*2,{lerp,damp,clamp,smoothstep} = T.MathUtils,vec = (...a) => new T.Vector3(...a);
const glare = (color,opacity = 1) => new T.MeshBasicMaterial({color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide}),flat = (color,opacity) => new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,fog:false,polygonOffset:true,polygonOffsetFactor:-3});
/** How high the hall is, and where the middle of the Archive hangs. */
export const HIGH = 8,MIDDLE = 3.9;
const even = Object.assign(() => 0,{flat:true});

/** Somebody made of light. Every projection shares it. */
export function hologram() {
    const clock = {value:0},m = new T.MeshPhongMaterial({color:0x58dcff,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}); m.customProgramCacheKey = () => 'hologram';
    m.onBeforeCompile = s => { s.uniforms.clock = clock; s.fragmentShader = 'uniform float clock;\n'+s.fragmentShader.replace('#include <opaque_fragment>','float rim=1.-abs(dot(normal,normalize(vViewPosition)));outgoingLight=diffuse*(.3+1.7*rim*rim)*(.7+.3*sin(gl_FragCoord.y*1.2-clock*9.));\n#include <opaque_fragment>'); };
    /** Dresses somebody in light. */
    return {clock,material:m,dress(o) { o.traverse(q => { if (q.isMesh) { q.material = m; q.castShadow = q.receiveShadow = false; } }); return o; }};
}

/** The Archive itself: an eye in a ball of plates, rings around it, and arms that reach everywhere. */
export function createArchive() {
    const root = new T.Group(),M = metals(),armour = shellMaterial(0x2f3648,0x4fd8ff,{glow:1.5,metalness:.75,roughness:.55,iridescence:.7}),plate = new T.MeshStandardMaterial({color:0xaab2c4,map:M.gun.map,normalMap:M.gun.normalMap,roughnessMap:M.gun.roughnessMap,roughness:.6,metalness:.75,envMap:nightSky(),envMapIntensity:1.3,vertexColors:true}),body = new T.Group(); root.add(body); body.rotation.order = 'YXZ';
    body.add(cast('archive-ball',() => forge([
        ...Array.from({length:8},(_,i) => { const a = i*TAU/8; return [new T.SphereGeometry(1.2,12,16,-.33,.66,.55,2.1),i%2 ? armour : plate,0,0,0,0,a]; }),[ball(1.08,36),M.dark],...Array.from({length:8},(_,i) => { const a = (i+.5)*TAU/8; return [limb([[0,1.05,.2],[0,.8,.86],[0,0,1.17],[0,-.8,.86],[0,-1.05,.2]],[.03,.05,.05,.05,.03],{sides:7,seg:20}),i%2 ? M.copper : M.rubber,0,0,0,0,a]; }),
        [turn([[.42,0],[.66,.02],[.72,.14],[.62,.26],[.46,.22],[.42,.08]],44).rotateX(PI/2),M.bright,0,0,1.02],...Array.from({length:10},(_,i) => { const a = i*TAU/10; return [slab(.1,.2,.14,.02),armour,sin(a)*.68,cos(a)*.68,1.12,0,0,-a]; }),
        [turn([[.2,0],[.5,.05],[.42,.3],[.2,.5]],28),plate,0,1.02,0],[turn([[.2,0],[.5,-.05],[.42,-.3],[.2,-.5]],28),plate,0,-1.02,0]
    ],{scale:.8,grime:.1,shadows:false})));
    const lens = new T.ShaderMaterial({fog:false,uniforms:{c:{value:new T.Color(0x7fe9ff)},clock:{value:0},wide:{value:.35},look:{value:new T.Vector2()}},vertexShader:'varying vec3 p;varying vec3 n;void main(){p=position;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;uniform float clock,wide;uniform vec2 look;varying vec3 p,n;void main(){vec2 q=p.xy/.52-look*.3;float r=length(q),a=atan(q.y,q.x);float iris=.5+.5*sin(a*24.+sin(r*14.)*2.);float pupil=smoothstep(wide,wide+.06,r);float ring=exp(-pow((r-wide-.08)*13.,2.));vec3 v=c*(.25+.75*iris)*pupil*(1.-smoothstep(.55,1.,r))*1.5+c*ring*1.6+vec3(1.)*exp(-dot(q-vec2(-.25,.3),q-vec2(-.25,.3))*40.);v+=c*.5*pow(1.-abs(n.z),2.);gl_FragColor=vec4(v,1.);}'});
    const eye = new T.Mesh(ball(.52,36),lens); eye.position.z = .98; eye.scale.z = .6; body.add(eye); const halo = new T.Sprite(new T.SpriteMaterial({map:mist(),color:0x7fe9ff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false})); halo.scale.setScalar(5.6); root.add(halo);
    /** Three rings of armour. The first to fall is the outermost. */
    const rings = [2.62,2.16,1.72].map((r,k) => { const g = new T.Group(); g.add(cast('archive-ring'+k,() => forge([[turn([[r-.13,-.2],[r+.1,-.15],[r+.17,0],[r+.1,.15],[r-.13,.2],[r-.18,0],[r-.13,-.2]],84),k%2 ? plate : armour],...Array.from({length:9+k},(_,i) => { const n = 9+k,a = i*TAU/n; return [cutout([[-.13,0],[.13,0],[.07,.28],[0,.38],[-.07,.28]],.14,.03),M.gun,sin(a)*(r+.06),-.07,cos(a)*(r+.06),PI/2,a]; }),...Array.from({length:12},(_,i) => { const a = i*TAU/12+.13; return [slab(.34,.1,.06,.02),lamp(0x7fe9ff),sin(a)*(r+.16),0,cos(a)*(r+.16),0,a]; })],{scale:.7,grime:0,shadows:false}))); root.add(g); return g; });
    // An arm is a chain of eighteen links along a curve.
    const N = 18,ARMS = 6,link = (() => { const g = turn([[.5,-.5],[.86,-.42],[1,0],[.8,.36],[.5,.5],[0,.5]],14).rotateX(PI/2); return g; })(),chain = new T.InstancedMesh(link,new T.MeshStandardMaterial({color:0x59627a,roughness:.5,metalness:.75,envMap:nightSky(),envMapIntensity:1.5}),N*ARMS),joint = new T.InstancedMesh(new T.TorusGeometry(.82,.16,6,16),lamp(0x7fe9ff),N*ARMS); chain.frustumCulled = joint.frustumCulled = false; root.add(chain,joint);
    const tips = Array.from({length:ARMS},() => { const g = new T.Group(); g.add(cast('archive-claw',() => forge([[ball(.17),M.gun],...[0,1,2].map(i => [limb([[0,0,0],[0,.2,.16],[0,.16,.46],[0,0,.64]],[.07,.08,.05,.004],{sides:8,seg:12}),plate,0,0,0,0,0,i*TAU/3])],{scale:1,grime:0,shadows:false}))); root.add(g); return g; }),o = new T.Object3D(),a = vec(),b = vec(),c = vec(),p = vec(),q = vec(),ends = Array.from({length:ARMS},(_,i) => vec(sin(i)*3,0,cos(i)*3));
    const at = (u,out) => out.copy(a).multiplyScalar((1-u)*(1-u)).addScaledVector(b,2*u*(1-u)).addScaledVector(c,u*u);
    return {root,body,eye,rings,lens,
        /** `armour` is how many rings are left, `reach` a list of places an arm is at, `mood` 'calm', 'angry' or 'dying'. Everything is measured from its middle. */
        draw(time,dt,{yaw = 0,pitch = 0,armour:left = 3,arms = 1,reach = [],mood = 'calm',hurt = 0,pupil = .35,open = 0,drop = null} = {}) {
            const col = mood === 'calm' ? 0x7fe9ff : mood === 'angry' ? 0xff5a3a : 0xffb05a; lens.uniforms.c.value.set(hurt > 0 && sin(time*50) > 0 ? 0xffffff : col); lens.uniforms.clock.value = time; lens.uniforms.wide.value = damp(lens.uniforms.wide.value,pupil,10,dt || .001); halo.material.color.set(col); halo.material.opacity = .4+.14*sin(time*(mood === 'dying' ? 19 : 2.4))+hurt*.5;
            body.rotation.set(pitch,yaw,(hurt*.2+(mood === 'dying' ? .09 : 0))*sin(time*43)); body.position.y = .1*sin(time*1.1); eye.position.z = .98+open*.1;
            rings.forEach((g,k) => { const gone = k < 3-left,falling = drop && drop.ring === k; g.visible = !gone || !!falling; const s = mood === 'dying' ? 3.4 : mood === 'angry' ? 1.7 : 1,t = (g.userData.t = (g.userData.t ?? k*2)+(dt || 0)*s*(falling ? 0 : 1)); g.rotation.set(t*[.5,-.42,.34][k]+k,t*[.22,.5,-.6][k],t*.12); g.position.set(0,0,0); g.scale.setScalar(1); if (falling) { g.scale.setScalar(1+drop.u*.5); g.rotation.x += drop.u*2; g.position.y = -drop.u*drop.u*7; } });
            for (let i = 0;i < ARMS;i++) {
                const t = reach[i],w = i*TAU/ARMS+.3; if (t) { const k = 1-Math.exp(-(t.fast ?? 9)*(dt || 1)); ends[i].lerp(p.set(t.x,t.y,t.z),k); } else { const r = 3.5+.7*sin(time*.9+i*2); p.set(sin(w+.4*sin(time*.6+i))*r,-.6+1.9*sin(time*.8+i*1.7),cos(w+.4*sin(time*.6+i))*r); ends[i].lerp(p,1-Math.exp(-3*(dt || 1))); }
                a.set(sin(w)*.7,-.75,cos(w)*.7); c.copy(ends[i]); b.set((a.x+c.x)/2+sin(w)*1.3,max(a.y,c.y)+1.5+.3*sin(time*1.7+i),(a.z+c.z)/2+cos(w)*1.3); const long = a.distanceTo(c)*1.28/N,show = arms > (i+.01)/ARMS;
                for (let k = 0;k < N;k++) { const u = (k+.5)/N; at(u,p); at(min(1,u+.03),q); o.position.copy(p); o.lookAt(q); const s = lerp(.25,.1,u)*(show ? 1 : .0001); o.scale.set(s,s,long*.98*(show ? 1 : .001)); o.updateMatrix(); chain.setMatrixAt(i*N+k,o.matrix); o.scale.set(s,s,s*.8); o.updateMatrix(); joint.setMatrixAt(i*N+k,o.matrix); }
                const g = tips[i]; g.visible = show; at(.97,p); g.position.copy(c); q.copy(c).multiplyScalar(2).sub(p); g.up.set(0,1,0); o.position.copy(c); o.lookAt(q); g.quaternion.copy(o.quaternion); const grab = t ? .5 : 1; g.scale.setScalar(.95); g.children[0].rotation.z = time*(t ? 0 : .5)+i; g.children[0].scale.set(grab*.4+.6,grab*.4+.6,1);
            }
            chain.instanceMatrix.needsUpdate = joint.instanceMatrix.needsUpdate = true; joint.material.color.set(col).multiplyScalar(.75+.25*sin(time*6));
        }
    };
}
/** Animals from everywhere, each in a glass of its own. Nobody knows what half of them are. */
function guest(kind) {
    const fur = new T.MeshStandardMaterial({color:[0xd88a5a,0x7ab8c8,0xa88ad0,0xb8c86a][kind%4],roughness:.9,emissive:[0x5a2a10,0x103a48,0x2a1848,0x343c10][kind%4],emissiveIntensity:.7}),dark = new T.MeshBasicMaterial({color:0x0a0c10}),shine = new T.MeshBasicMaterial({color:0xffffff}),g = new T.Group(),put = (geo,m,x,y,z,s = 1,rx = 0,rz = 0) => { const o = new T.Mesh(geo,m); o.position.set(x,y,z); o.rotation.set(rx,0,rz); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s); g.add(o); return o; };
    if (kind%4 === 0) { put(ball(.42),fur,0,0,0,[1,.95,1]); for (const s of [-1,1]) { put(limb([[0,0,0],[s*.1,.3,0],[s*.24,.5,.1]],[.09,.06,.02]),fur,s*.18,.3,0); put(limb([[0,0,0],[s*.12,-.16,.1]],[.07,.05]),fur,s*.2,-.32,.1); } }
    else if (kind%4 === 1) { put(new T.SphereGeometry(.45,24,14,0,TAU,0,PI*.55),fur,0,.1,0); for (let i = 0;i < 7;i++) { const a = i*TAU/7; put(limb([[0,0,0],[sin(a)*.06,-.3,cos(a)*.06],[-sin(a)*.05,-.7,cos(a)*.02]],[.05,.035,.01]),fur,sin(a)*.28,.06,cos(a)*.28); } }
    else if (kind%4 === 2) { put(ball(.3),fur,0,.3,0); put(limb([[0,.2,0],[0,-.2,.05],[.1,-.55,0],[-.1,-.8,.1]],[.16,.2,.13,.03]),fur,0,0,0); for (const s of [-1,1]) put(cutout([[0,0],[s*.3,.2],[s*.46,-.1],[s*.2,-.24]],.02,.01),fur,s*.16,0,-.05); }
    else { put(ball(.3),fur,0,-.1,0,[1.3,.8,1]); put(ball(.2),fur,.0,.22,.14); for (const s of [-1,1]) for (const z of [-.15,.15]) put(limb([[0,0,0],[s*.16,-.1,0],[s*.2,-.34,0]],[.06,.05,.03]),fur,s*.3,-.16,z); }
    const y = [.1,.2,.34,.28][kind%4],z = [.36,.33,.24,.3][kind%4]; for (const s of [-1,1]) { put(ball(.08,12),shine,s*.13,y,z); put(ball(.05,10),dark,s*.13,y,z+.05); } return g;
}

export function createHall({player,pawl,library,dog,own}) {
    const scene = new T.Scene(),world = new T.Group(),M = metals(),hull = new T.MeshStandardMaterial({color:0x525c74,map:M.gun.map,normalMap:M.gun.normalMap,roughnessMap:M.gun.roughnessMap,roughness:.75,metalness:.5,envMap:nightSky(),envMapIntensity:.9,vertexColors:true}),shell = shellMaterial(0x39415a,0x3fc8ff,{glow:.9,metalness:.6,roughness:.6}); scene.background = new T.Color(0x070b14); scene.fog = new T.Fog(0x0b1422,12,46); world.position.y = HIGH/2; scene.add(world);
    const hemi = new T.HemisphereLight(0xa8d8ee,0x3a4258,1.9),heart = new T.PointLight(0x7fe9ff,70,20,1.5),near = new T.PointLight(0xfff0d8,15,9,1.5),flash = new T.PointLight(0xff8a4a,0,20,1.4); heart.position.set(0,MIDDLE,0); scene.add(hemi,heart,near,flash);
    const fx = createBlasts(scene,even),foes = createFoes(scene,even),archive = createArchive(),holo = hologram(); archive.root.position.y = MIDDLE; scene.add(archive.root); const add = (o,to = scene) => { to.add(o); o.visible = false; return o; };

    // --- the hall. Everything in `world` is measured from its middle, and looks the same upside down ---
    const edge = EDGE+.55,half = HIGH/2; for (const s of [1,-1]) {
        const g = cast('hall-floor',() => forge([[turn([[WELL-.25,-.55],[WELL-.3,-.1],[WELL-.1,0],[edge,0],[edge+.25,-.14],[edge+.1,-.6],[WELL-.25,-.55]],96),hull],[hoop(WELL,.07,72),lamp(0x7fe9ff),0,.02,0,PI/2],[hoop(edge,.06,96),lamp(0x7fe9ff),0,.02,0,PI/2],[hoop(5.45,.022,96),lamp(0x2f8fb8),0,.008,0,PI/2],...Array.from({length:12},(_,i) => { const a = i*TAU/12; return [slab(.05,.02,edge-WELL-.5,.008),lamp(0x2f8fb8),sin(a)*(edge+WELL)/2,.004,cos(a)*(edge+WELL)/2,0,a]; }),...Array.from({length:12},(_,i) => { const a = (i+.5)*TAU/12; return [limb([[0,-.3,edge],[0,-1.4,edge+1.1],[0,-2,edge+3.4]],[.3,.34,.4],{sides:9}),shell,0,0,0,0,a]; })],{scale:.45,grime:0,shadows:false}));
        g.position.y = -s*half; if (s < 0) g.rotation.z = PI; for (const m of g.children) m.receiveShadow = false; world.add(g);
    }
    const jars = [],GLASS = new T.MeshPhysicalMaterial({color:0x8fe8ff,roughness:.08,transparent:true,opacity:.2,emissive:0x1f7f9f,emissiveIntensity:.5,side:T.DoubleSide,depthWrite:false,envMap:nightSky(),envMapIntensity:1.6}),juice = lamp(0x1d5f78,{transparent:true,opacity:.35,depthWrite:false,side:T.BackSide});
    for (let i = 0;i < 12;i++) { const a = i*TAU/12,g = new T.Group(); g.position.set(sin(a)*11.4,0,cos(a)*11.4); g.rotation.y = a+PI; g.add(cast('hall-jar',() => forge([[turn([[0,-2.5],[1.25,-2.5],[1.3,-2],[1.05,-1.7],[.98,-1.6]],32),shell],[turn([[0,2.5],[1.25,2.5],[1.3,2],[1.05,1.7],[.98,1.6]],32),shell],[hoop(1.04,.05,40),lamp(0x7fe9ff),0,1.66,0,PI/2],[hoop(1.04,.05,40),lamp(0x7fe9ff),0,-1.66,0,PI/2],[pipe(.3,3),M.copper,0,3.9,0],[pipe(.3,3),M.copper,0,-3.9,0]],{scale:.6,grime:0,shadows:false}))); const glass = new T.Mesh(pipe(.96,3.3,.96,32),GLASS),back = new T.Mesh(pipe(.94,3.3,.94,28),juice),who = guest(i); who.scale.setScalar(1.05); g.add(back,glass,who); world.add(g); jars.push({g,who,glass,i}); }
    world.add(cast('hall-ribs',() => forge([...Array.from({length:12},(_,i) => { const a = (i+.5)*TAU/12; return [limb([[0,-9,15],[0,-4.5,12.6],[0,0,12.1],[0,4.5,12.6],[0,9,15]],[1.1,.7,.55,.7,1.1],{sides:9,seg:30,flat:.7}),shell,0,0,0,0,a]; }),[new T.CylinderGeometry(14.6,14.6,24,48,1,true),hull],...[-7.4,-3.2,3.2,7.4].map(y => [hoop(14.2,.1,90),lamp(0x2f8fb8),0,y,0,PI/2])],{scale:.25,grime:0,shadows:false}))); world.children.at(-1).traverse(o => { if (o.isMesh && o.material === hull) { o.material = hull.clone(); o.material.side = T.DoubleSide; } });
    const light = shaft(WELL*.55,WELL*.9,22,0x4fc8ff,.3); light.position.y = 11; world.add(light);

    // --- signs on the floor ---
    const disc = new T.CircleGeometry(1,48).rotateX(-PI/2),rim = new T.RingGeometry(.93,1,56).rotateX(-PI/2),strip = new T.PlaneGeometry(1,1).rotateX(-PI/2).translate(0,0,.5),lay = (o,p,h,s) => { o.visible = true; o.position.set(p.x,h,p.z); o.scale.setScalar(max(.01,s)); };
    const circles = Array.from({length:6},() => [[disc,flat(0xff4a2c,.18)],[disc,flat(0xff5a34,.36)],[rim,flat(0xff8a62,1)]].map(([g,m],k) => { const o = add(new T.Mesh(g,m)); o.renderOrder = 3+k; return o; })),lanes = Array.from({length:3},() => [flat(0xff5a3c,.2),flat(0xff7a4c,.5)].map((m,k) => { const o = add(new T.Mesh(strip,m)); o.renderOrder = 4+k; return o; }));
    const haven = [[disc,flat(0x7dff8a,.3)],[rim,flat(0xb4ffb0,1)]].map(([g,m],k) => { const o = add(new T.Mesh(g,m)); o.renderOrder = 6+k; return o; }),pillar = add(shaft(TURN.safe*.8,TURN.safe,5,0x7dff8a,.4)),paws = add(new T.Mesh(new T.RingGeometry(.44,.5,40).rotateX(-PI/2),flat(0xfff0c8,.5)));
    const arrow = add(new T.Mesh(new T.ConeGeometry(.17,.36,4).rotateX(PI),lamp(0xffd56a))),parcel = add(cast('hall-parcel',() => forge([[slab(.42,.32,.32,.04),new T.MeshStandardMaterial({color:0xf2ead8,roughness:.8,vertexColors:true}),0,.16,0],[slab(.24,.075,.34,.01),M.red,0,.16,0],[slab(.075,.24,.34,.01),M.red,0,.16,0]],{shadows:false})));
    // --- what belongs to the three rings ---
    const relays = [0,1,2].map(() => { const g = new T.Group(); g.add(cast('hall-relay',() => forge([[turn([[0,0],[.62,0],[.66,.12],[.4,.3],[.3,.8],[.44,1]],28),M.gun],...[0,1,2].map(i => [limb([[0,.2,.5],[0,.9,.6],[0,1.7,.34],[0,2.05,.1]],[.09,.1,.07,.02],{sides:8}),shell,0,0,0,0,i*TAU/3]),[hoop(.44,.05,30),lamp(0xffb03a),0,1,0,PI/2]],{scale:1,grime:.2,shadows:false}))); g.core = new T.Mesh(new T.OctahedronGeometry(.3,1),new T.MeshBasicMaterial({color:0xffc65a,fog:false})); g.core.position.y = 1.5; g.halo = new T.Sprite(new T.SpriteMaterial({map:mist(),color:0xffa83a,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false})); g.halo.position.y = 1.5; g.halo.scale.setScalar(2.6); g.add(g.core,g.halo); return add(g); });
    const rod = new T.CylinderGeometry(1,1,1,14,1,true).rotateX(PI/2).translate(0,0,.5),ray = [add(new T.Mesh(rod,glare(0xff3a1e))),add(new T.Mesh(rod,glare(0xfff0dc)))],bolt = add(cast('hall-bolt',() => forge([[turn([[0,0],[.5,0],[.62,.16],[.5,.34],[.34,.42],[.3,1.05],[.44,1.2],[.2,1.5],[0,1.5]],24),M.bright],[hoop(.52,.08,30),lamp(0x8dff8a),0,.24,0,PI/2],...[0,1,2,3].map(i => { const a = i*PI/2; return [slab(.14,.5,.2,.03),armourOf(),sin(a)*.4,.66,cos(a)*.4,0,a]; })],{shadows:false}))); function armourOf() { return shell; }
    const bars = new T.InstancedMesh(new T.CylinderGeometry(.045,.045,2.3,8).translate(0,1.15,0),lamp(0x7fe9ff),22),hat = add(new T.Mesh(new T.TorusGeometry(1,.022,8,70).rotateX(PI/2),lamp(0xbff6ff))),spot = new T.Object3D(); add(bars); bars.frustumCulled = false;
    const boxes = Array.from({length:60},(_,i) => ({a:i*2.4,r:2.9+(i*.618%1)*5.6,s:.05+(i%5)*.03})),bits = new T.InstancedMesh(new T.BoxGeometry(1,1,1),hull,60); bits.frustumCulled = false; scene.add(bits);

    // --- whom it remembers ---
    const cast_ = {},lit = (id,root,extra = {}) => { add(root); cast_[id] = {root,...extra}; };
    for (const [id,role,size] of [['pouncer','ninja',1],['champion','champion',1.25],['king','king',1.15]]) if (library) { const a = createActor(library,role); a.root.scale.multiplyScalar(size); a.root.rotation.order = 'YXZ'; holo.dress(a.root); lit(id,a.root,{actor:a}); }
    { const g = new T.Group(),copy = dog?.model ? clone(dog.model) : null; if (copy) { g.add(copy); copy.visible = true; holo.dress(copy); } lit('dog',g); }
    const beast = xenorat(),den = new T.Group(); den.add(beast.group); lit('xenorat',den,{beast}); let dressed = false;

    const cat = player.container,pos = vec(),to = vec(),eye = vec(),aim = vec(); let shake = 0,reach = 5,lift = .5;
    const spotlight = (id,g,time,dt) => {
        const c = cast_[id]; if (!c) return; if (c.beast?.ready && !dressed) { dressed = true; holo.dress(c.beast.group); } const u = 1-max(0,g.t)/g.span,go = g.t <= 0 ? min(1,-g.t/.3) : 0; c.root.visible = !(g.shy && g.t > .55) && !(g.done && -g.t > .42); const lane = g.lanes?.[0]; let x = g.from.x,z = g.from.z,y = 0,yaw = g.yaw;
        if (lane) { const k = g.t < .22 ? min(1,(.22-g.t)/.55) : .04*u; x = lerp(lane[0].x,lane[1].x,k); z = lerp(lane[0].z,lane[1].z,k); y = id === 'dog' ? .16*abs(sin(k*20)) : 0; } else if (g.t < .34) { const k = min(1,(.34-g.t)/.34); x = lerp(g.from.x,g.x,k*(id === 'champion' ? .75 : 1)); z = lerp(g.from.z,g.z,k*(id === 'champion' ? .75 : 1)); y = sin(k*PI)*(id === 'champion' ? 1.6 : 1.3); }
        if (g.cross && go) yaw += go*TAU; c.root.position.set(x,y,z); c.root.rotation.y = yaw; if (c.actor) { c.actor.play(g.t > .34 ? id === 'king' ? 'guard' : 'crouch' : id === 'king' ? 'salute' : 'lunge'); c.actor.update(dt || .001,time); } if (c.beast?.ready) c.beast.update(dt || .001,time,g.t < .22 ? 5 : .4,'chase',yaw,false); if (id === 'dog' && own?.bob) own.bob(dt,true);
    };
    const hide = () => { for (const o of [...circles.flat(),...lanes.flat(),...haven,pillar,paws,arrow,parcel,...relays,...ray,bolt,bars,hat,...Object.values(cast_).map(c => c.root)]) o.visible = false; };
    const lane = (i,a,b,w,u,color = 0xff5a3c) => { const pair = lanes[i]; if (!pair) return; pair.forEach((o,k) => { o.visible = true; o.position.set(a.x,.05+k*.01,a.z); o.rotation.y = atan2(b.x-a.x,b.z-a.z); o.scale.set(w*2,1,hypot(b.x-a.x,b.z-a.z)*(k ? max(.01,u) : 1)); o.material.color.set(color); }); };
    /** The hall without a fight. The films use it as well. `over` is how far it has been turned, in half turns. */
    function room(time,dt,{over = 0,red = 0,fury = 1,free = 0} = {}) {
        world.rotation.z = over*PI; scene.background.setRGB(lerp(.027,.14,red),lerp(.043,.03,red),lerp(.078,.03,red)); scene.fog.color.copy(scene.background); hemi.color.set(red > .5 ? 0xffb09a : 0xa8d8ee); hemi.intensity = lerp(1.9,1.5+.5*sin(time*6),red); heart.color.set(red > .5 ? 0xff6a3a : 0x7fe9ff); holo.clock.value = time;
        for (const {g,who,glass,i} of jars) { who.position.set(.1*sin(time*.7+i),.25*sin(time*.9+i*1.3),0); who.rotation.set(0,.5*sin(time*.5+i*2),.15*sin(time*.8+i)); who.visible = glass.visible = free <= i/12; }
        boxes.forEach((b,i) => { const v = 1+.9*sin(time*.4+i)+(i%7)*.55; spot.position.set(sin(b.a+time*.03)*b.r,.5+v,cos(b.a+time*.03)*b.r); spot.rotation.set(time*.3+i,time*.4,i); spot.scale.setScalar(eye.distanceTo(spot.position) < 3.4 ? .0001 : b.s*.6*fury); spot.updateMatrix(); bits.setMatrixAt(i,spot.matrix); }); bits.instanceMatrix.needsUpdate = true; flash.intensity = max(0,flash.intensity-(dt || 0)*320);
    }
    function friend(time,dt,x,z,yaw,pose = 'point',talk = 0) { pawl.group.visible = pawl.ready; if (!pawl.ready) return; pawl.pose = pose; pawl.talk = talk; pawl.step = 0; pawl.group.scale.setScalar(1.15); pawl.group.position.set(x,0,z); pawl.group.rotation.set(0,yaw,0); pawl.update(dt || .001,time); }

    /** One frame of the fight. */
    function draw(g,time,dt,prey,cam) {
        const b = g.boss,c = cat.position; hide(); foes.draw(g,time,dt,cam,prey); let over = b.flips%2; if (b.state === 'turning') { const u = smoothstep(1-b.t/b.span,0,1); over = (b.flips-1)%2+u; } room(time,dt,{over,red:b.state === 'tilt' ? .5+.5*sin(time*12) > .6 ? .6 : 0 : 0});
        // Pawl stays behind a relay and points at things. He stands on whatever is the floor right now.
        const side = 2.55; friend(time,dt,sin(side)*(EDGE+.1),cos(side)*(EDGE+.1),atan2(c.x-sin(side)*EDGE,c.z-cos(side)*EDGE),b.cage || b.safe ? 'alarm' : b.weak ? 'point' : 'explain',g.events.length ? 0 : .01); if (b.state === 'turning') pawl.group.position.y = sin((1-b.t/b.span)*PI)*2;
        const {eye:e,weak} = b,angry = !!e || b.state === 'tilt' || b.hurt > 0,down = b.state === 'fallen',list = []; let n = 0;
        g.strikes.forEach((s,i) => { const set = circles[n++]; if (!set) return; const u = 1-s.left/s.span; set.forEach((o,k) => { lay(o,s,.05+k*.012,s.r*(k === 1 ? u : 1)); o.material.color.set([0xff4a2c,0xff5a34,0xff8a62][k]); }); if (s.arm) list[i%6] = {x:s.x,y:(s.left < .15 ? .15 : 3.6+.2*sin(time*30)*(s.left < .5 ? 1 : 0))-MIDDLE,z:s.z,fast:s.left < .15 ? 32 : 6}; });
        if (weak?.kind === 'tendril') { list[0] = {x:weak.x+(weak.hurt > 0 ? .12*sin(time*60) : 0),y:.2-MIDDLE,z:weak.z,fast:14}; if (dt > 0 && Math.random() < .2) fx.chips(weak.x,.3,weak.z,0x8be9ff,3,2); }
        bolt.visible = weak?.kind === 'bolt'; if (bolt.visible) { const q = smoothstep(weak.t,TURN.open-.5,TURN.open); bolt.position.set(weak.x,q*3,weak.z); bolt.rotation.y = time*1.4; bolt.scale.setScalar(1+(weak.hurt > 0 ? .12*sin(time*60) : 0)); }
        const look = e ?? c,high = MIDDLE-.4; archive.draw(time,dt,{yaw:b.yaw,pitch:min(.95,atan2(high,max(1,hypot(look.x,look.z)))),armour:3-b.part,arms:1,reach:list,mood:down ? 'dying' : angry ? 'angry' : 'calm',hurt:min(1,b.hurt*2),pupil:e ? e.locked ? .12 : .24 : .36,drop:down ? {ring:b.part,u:max(0,1-b.t/b.span-.15)*1.1} : null}); if (b.state === 'wake' && b.part === 0) archive.root.position.y = MIDDLE; heart.intensity = 60+12*sin(time*3)+b.hurt*90;
        // The eye: a thread that follows, a line that stands still, and the shot.
        if (e) { const end = e.end ?? {x:sin(atan2(e.x,e.z))*(EDGE+1),z:cos(atan2(e.x,e.z))*(EDGE+1)},r = b.lined && !b.part ? b.lined : null,fire = e.fired,fade = fire ? clamp(1+e.t/(EYE.rest*.6),0,1) : 1; pos.set(sin(b.yaw)*1.2,MIDDLE-.55,cos(b.yaw)*1.2); to.set(r ? r.x : end.x,r ? 1.5 : .1,r ? r.z : end.z); const wide = fire ? .34*fade : e.locked ? .05+.02*sin(time*70) : .02; ray.forEach((o,i) => { o.visible = true; o.position.copy(pos); o.lookAt(to); o.scale.set(wide*(i ? .45 : 1),wide*(i ? .45 : 1),pos.distanceTo(to)); o.material.opacity = fire ? fade : e.locked ? 1 : .6; }); const a = {x:sin(atan2(end.x,end.z))*WELL,z:cos(atan2(end.x,end.z))*WELL}; if (!fire) lane(0,a,end,EYE.wide,e.locked ? 1 : 1-(e.t-EYE.lock)/EYE.aim,r ? 0xffc65a : 0xff5a3c); }
        const {ghost} = b; if (ghost) { spotlight(ghost.id,ghost,time,dt); if (ghost.t > 0) { const u = 1-ghost.t/ghost.span; if (ghost.lanes) ghost.lanes.forEach(([p,q],i) => { const k = (v) => { const r = hypot(v.x,v.z); return r > EDGE+.3 ? {x:v.x*(EDGE+.3)/r,z:v.z*(EDGE+.3)/r} : v; }; lane(1+i,k(p),k(q),ghost.wide,u,0x4fc8ff); }); else { const set = circles[n++]; set?.forEach((o,k) => { lay(o,ghost,.05+k*.012,ghost.r*(k === 1 ? u : 1)); o.material.color.set([0x3fa8ff,0x58c8ff,0xa8e8ff][k]); }); } } }
        if (b.cage) { const {cage} = b,k = cage.hit > 0 ? .1*sin(time*70) : 0; bars.visible = hat.visible = true; for (let i = 0;i < 22;i++) { const a = i*TAU/22+time*.3; spot.position.set(cage.x+sin(a)*(cage.r+k),0,cage.z+cos(a)*(cage.r+k)); spot.rotation.set(0,0,0); spot.scale.set(1,i%5 < cage.hp ? 1 : .25,1); spot.updateMatrix(); bars.setMatrixAt(i,spot.matrix); } bars.instanceMatrix.needsUpdate = true; bars.material.color.set(cage.t < 1.1 && sin(time*26) > 0 ? 0xff5a3a : 0x7fe9ff); hat.position.set(cage.x,2.25,cage.z); hat.scale.setScalar(cage.r); }
        if (b.safe && b.state === 'tilt') { haven.forEach((o,i) => lay(o,b.safe,.07+i*.01,TURN.safe*(1+.03*sin(time*9)))); pillar.visible = true; pillar.position.set(b.safe.x,5,b.safe.z); arrow.visible = true; arrow.position.set(b.safe.x,2.4+.15*sin(time*6),b.safe.z); arrow.rotation.y = time*2; arrow.material.color.set(0x9dff8a); }
        relays.forEach((o,i) => { const r = b.relays[i]; o.visible = b.part === 0; if (!o.visible) return; o.position.set(r.x,0,r.z); o.rotation.y = atan2(-r.x,-r.z); const hot = b.lined === r; const near_ = eye.distanceTo(pos.set(r.x,1.2,r.z)) < 3.9; o.children[0].visible = !near_; o.core.visible = !r.out && !near_; o.halo.visible = !r.out; o.core.rotation.y = time*(hot ? 7 : 1.6); o.core.scale.setScalar(hot ? 1.3+.15*sin(time*20) : 1); o.halo.material.opacity = hot ? 1 : .55+.15*sin(time*4+i); if (r.out && dt > 0 && Math.random() < .12) { fx.puff(r.x,1.3,r.z,0x2a2c34,1.1,1.6,1.1,.5); if (Math.random() < .4) fx.chips(r.x,1.2,r.z,0xffc06a,4,2); } });
        if (b.part === 0 && b.hint === 'relay' || b.hint === 'bait') { const r = b.relay; arrow.visible = true; arrow.position.set(r.x*.72,1.5+.15*sin(time*6),r.z*.72); arrow.rotation.y = time*2; arrow.material.color.set(0xffd56a); }
        parcel.visible = !!g.supply; if (g.supply) { parcel.position.set(g.supply.x,.1+.08*abs(sin(time*4)),g.supply.z); parcel.rotation.y = time*1.2; }
        lay(paws,c,.04,1); paws.material.color.set(g.counter > 0 ? 0x8be9ff : 0xfff0c8); paws.material.opacity = g.guard > 0 ? .3+.3*sin(time*30) : .5; near.position.set(c.x,c.y+2.6,c.z); foes.root.visible = true; fx.update(dt,cam);
    }
    /** Behind the cat, never behind the glass, and a little to the side of whatever it looks at. */
    function camera(cam,look,b,time,dt,still) {
        const p = cat.position; reach = damp(reach,b.state === 'turning' ? 7 : b.cage ? 4.6 : 5.9,3,dt || .001); lift = damp(lift,1.05,3,dt || .001); shake = max(0,shake-dt*.9); const s = still ? 0 : shake*.45,far = reach*(cam.aspect < 1 ? 1.35 : 1),pitch = max(.12,look.pitch-.06); eye.set(p.x+sin(look.yaw)*far*cos(pitch),.95+far*.86*sin(pitch),p.z+cos(look.yaw)*far*cos(pitch)); const r = hypot(eye.x,eye.z); if (r > 10.1) { eye.x *= 10.1/r; eye.z *= 10.1/r; eye.y += min(2.4,(r-10.1)*.34); }
        eye.y = min(HIGH-.6,eye.y); cam.position.set(eye.x+s*sin(time*71),eye.y+s*sin(time*63+1),eye.z+s*sin(time*57+2)); aim.set(p.x,cam.aspect < 1 ? 1.1 : 1+lift*.8,p.z); cam.lookAt(aim);
    }
    return {scene,fx,foes,archive,world,holo,cast:cast_,room,friend,draw,camera,hide,flash(p,v = 90,color = 0xffa05a) { flash.position.set(p.x,1.4,p.z); flash.color.set(color); flash.intensity = v; },jolt(v) { shake = max(shake,v); },near,heart,jars,relays,
        ready:() => !library || beast.ready && pawl.ready,
        reset() { fx.clear(); foes.clear(); hide(); shake = 0; reach = 5; world.rotation.z = 0; flash.intensity = 0; archive.root.position.y = MIDDLE; }};
}
