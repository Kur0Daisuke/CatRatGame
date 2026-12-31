import * as T from 'three';
import {canvas,masonry} from './kingdomKit.js';
import {dice} from './heistProps.js';
import {cutout,forge,hullMaterial,lamp,limb,metals,nightSky,pipe,slab,turn} from './warMetal.js';

// The Collector fills the sky over the yard. Its hull is as large as a village: decks and trenches in rings, towers that hang
// down, open bays with light in them, and in the middle a well with a machine that turns. The night air lies between it and
// whoever looks up, so the far side fades.

const {sin,cos,PI,max,min} = Math,TAU = PI*2;
export const RADIUS = 58;
/** A shaft of light: bright at the top, gone at the ground. */
export function shaft(top,bottom,height,color,opacity) {
    const map = canvas(8,128,(c,w,h) => { const g = c.createLinearGradient(0,0,0,h); g.addColorStop(0,'#fff'); g.addColorStop(.5,'#777'); g.addColorStop(1,'#000'); c.fillStyle = g; c.fillRect(0,0,w,h); });
    const o = new T.Mesh(new T.CylinderGeometry(top,bottom,height,28,1,true).translate(0,-height/2,0),new T.MeshBasicMaterial({color,map,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false})); o.renderOrder = 3; return o;
}
const HAZE = [0x1c3148,.0052];

export function createShip() {
    const root = new T.Group(),tilt = new T.Group(); root.add(tilt); const skin = hullMaterial({haze:HAZE}),under = hullMaterial({color:0xc4cde0,haze:HAZE,glow:1.5}),line = lamp(0x7fe3ff),amber = lamp(0xffa85a),ember = lamp(0xff5a34),eye = lamp(0xd9f8ff),M = metals();
    const rough = new T.MeshStandardMaterial({color:0x5d6374,map:M.gun.map,normalMap:M.gun.normalMap,roughness:.75,metalness:.5,envMap:nightSky(),envMapIntensity:.7,fog:false}); rough.onBeforeCompile = skin.onBeforeCompile; rough.userData = skin.userData; rough.customProgramCacheKey = () => 'hazy steel';
    // The hull is turned in rings. Every ring has its own height, so light and shadow show the decks.
    const ring = (points,mat) => { const g = turn(points,144).toNonIndexed(),p = g.attributes.position,uv = new Float32Array(p.count*2),c = new Float32Array(p.count*3).fill(1); for (let i = 0;i < p.count;i += 3) { const ang = [0,1,2].map(k => Math.atan2(p.getX(i+k),p.getZ(i+k))),r0 = [0,1,2].map(k => Math.hypot(p.getX(i+k),p.getZ(i+k))),mid = (r0[0]+r0[1]+r0[2])/3,turns = max(1,Math.round(mid*TAU/26)); for (let k = 0;k < 3;k++) { let a = ang[k]; if (ang[0]-a > PI) a += TAU; if (a-ang[0] > PI) a -= TAU; uv[(i+k)*2] = a/TAU*turns; uv[(i+k)*2+1] = (r0[k]+p.getY(i+k))/26; } } g.setAttribute('uv',new T.BufferAttribute(uv,2)); g.setAttribute('color',new T.BufferAttribute(c,3)); g.computeVertexNormals(); const o = new T.Mesh(g,mat); tilt.add(o); return o; };
    ring([[10,2],[10,-4.4],[11.2,-5.6],[17,-6.1],[18.2,-5.2],[18.4,-3.3],[21.5,-3],[22,-4.6],[26.5,-5],[27.2,-4],[27.4,-2.2]],under); ring([[27.4,-2.2],[33,-1.8],[33.4,-3.6],[38.6,-4],[39.4,-3],[39.6,-.8],[45,-.2],[45.4,-1.9],[50.5,-2.2],[51.4,-1.2],[51.6,.2],[55.5,.7],[58,2.2],[58.4,3.4]],under); ring([[58.4,3.4],[56.8,5],[51,6.2],[49.8,7.6],[42,9],[40.6,11],[31,13],[29.6,15.6],[20,17.8],[18,21],[8,23],[0,23.6]],skin);
    for (const [r,y,w,m] of [[10.3,-4.6,.16,line],[18.35,-4.3,.14,line],[27.35,-3.2,.12,line],[39.55,-2,.13,line],[51.5,-.5,.13,line],[58.3,2.8,.22,line]]) { const o = new T.Mesh(new T.TorusGeometry(r,w,6,160).rotateX(PI/2),m); o.position.y = y; tilt.add(o); }
    // Buildings that hang from the ceiling of the world.
    const r = dice(404),city = [[],[],[]],at = new T.Object3D(),blocks = [slab(1,1,1,.06),turn([[0,0],[.5,0],[.5,.4],[.42,.45],[.42,.8],[.3,.86],[.28,1],[0,1]],14),turn([[0,0],[.5,.05],[.5,.2],[.2,.3],[.18,.92],[.05,1],[0,1]],12)];
    for (const [r0,r1,y,n,big] of [[11.8,17,-5.8,90,1],[22.4,26.4,-4.8,110,1],[28,32.8,-2,150,.8],[34,38.4,-3.8,150,1],[40,44.8,-.5,170,.85],[46,50.4,-2,170,.9],[52,55.4,.4,120,.7]]) for (let i = 0;i < n;i++) { const a = r(0,TAU),d = r(r0,r1),k = r() < .62 ? 0 : r() < .6 ? 1 : 2,w = r(.5,2.1)*big,h = (r() < .1 ? r(2.4,5.4) : r(.3,1.5))*big; at.position.set(sin(a)*d,y-(k ? 0 : h/2),cos(a)*d); at.rotation.set(k ? PI : 0,a+(k ? 0 : 0),0); at.scale.set(w,h,k ? w : r(.5,2.6)*big); at.updateMatrix(); city[k].push(at.matrix.clone()); }
    city.forEach((list,k) => { const g = blocks[k].index ? blocks[k].toNonIndexed() : blocks[k],o = new T.InstancedMesh(g,k ? rough : under.clone(),list.length); if (!k) { o.material.onBeforeCompile = under.onBeforeCompile; o.material.customProgramCacheKey = () => 'hazy city'; o.material.userData = under.userData; o.material.vertexColors = false; } list.forEach((m,i) => o.setMatrixAt(i,m)); o.computeBoundingSphere(); tilt.add(o); });
    // Open bays along the rim. Something is always about to leave.
    const bays = masonry(tilt,{shadows:false}),cube = new T.BoxGeometry(); for (let i = 0;i < 16;i++) { const a = i*TAU/16,d = 53.8,x = sin(a),z = cos(a); bays.add(cube,amber,x*d,-.18,z*d,4.4,.12,2.6,a); for (const s of [-1,1]) bays.add(cube,rough,x*d+cos(a)*s*2.6,-.7,z*d-sin(a)*s*2.6,.5,1.5,3.4,a); bays.add(cube,rough,x*(d+1.6),-.6,z*(d+1.6),5.2,1.2,.5,a); bays.add(cube,rough,x*(d-1.6),-.6,z*(d-1.6),5.2,1.2,.5,a); } for (let i = 0;i < 90;i++) { const a = i*TAU/90; bays.add(cube,i%5 ? line : ember,sin(a)*57.6,1.4,cos(a)*57.6,.55,.12,.3,a); } bays.finish();
    // Eight ribs run from the well to the rim, each with an anchor.
    const ribs = forge(Array.from({length:8},(_,i) => { const a = i*TAU/8+.2; return [[limb([[0,-5.8,12],[0,-7.4,22],[0,-6,36],[0,-3.4,50],[0,1.6,59]],[1.1,1.6,1.4,1.2,.7],{sides:9,seg:30,flat:.8}),rough,0,0,0,0,a],[cutout([[-1.2,0],[1.2,0],[.8,-4.4],[0,-7],[-.8,-4.4]],1,.16),rough,sin(a)*30,-6.4,cos(a)*30,0,a],[pipe(.16,5,.16,8),line,sin(a)*30,-9.6,cos(a)*30]]; }).flat(),{scale:.12,grime:.1,shadows:false}); tilt.add(ribs); for (const o of ribs.children) o.material.vertexColors = false;
    // The well. Three rings turn against each other, and the light behind them is not a lamp.
    const well = new T.Mesh(new T.CircleGeometry(10,60).rotateX(PI/2),new T.ShaderMaterial({fog:false,uniforms:{clock:{value:0},on:{value:1}},vertexShader:'varying vec2 p;void main(){p=position.xz/10.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float clock,on;varying vec2 p;void main(){float r=length(p),a=atan(p.y,p.x);float s=.5+.5*sin(a*5.+clock*.7-9.*r);float q=.5+.5*sin(a*13.-clock*1.1+22.*r);vec3 c=mix(vec3(.02,.09,.2),vec3(.25,.75,1.),pow(s,3.)*(1.-r)*1.1+pow(q,8.)*.35);c+=vec3(.85,.97,1.)*exp(-r*r*9.)*1.5;gl_FragColor=vec4(c*on,1.);}'})); well.position.y = 1.4; tilt.add(well);
    const rings = [[9.4,-4.2,20,1.5],[6.9,-2.6,14,1.25],[4.5,-1,10,1]].map(([d,y,n,s],k) => { const g = new T.Group(); g.position.y = y; tilt.add(g); const list = [[turn([[d-1.1*s,-.5],[d+.2,-.7],[d+.5,-.1],[d+.3,.6],[d-1*s,.5],[d-1.1*s,-.5]],80),rough]]; for (let i = 0;i < n;i++) { const a = i*TAU/n; list.push([cutout([[-.42,0],[.42,0],[.3,1.3],[0,1.9],[-.3,1.3]],.5,.08),rough,sin(a)*(d-1*s),-.3,cos(a)*(d-1*s),-PI/2,a+PI],[slab(.5,.2,.9,.05),k === 1 && i%2 ? ember : line,sin(a)*(d-.2),-.72,cos(a)*(d-.2),0,a]); } const o = forge(list,{scale:.2,grime:0,shadows:false}); g.add(o); return g; });
    const lamps = Array.from({length:7},(_,i) => { const g = new T.Group(),o = shaft(.5,4.4,48,0xa8ecff,.2); g.add(o); root.add(g); g.userData = {a:i*TAU/7+.4,r:i%2 ? 21 : 34,o}; return g; });
    // Escorts, too far away for details, and freight on its way in and out.
    const speck = new T.InstancedMesh(fighter(),new T.MeshStandardMaterial({color:0x39435a,roughness:.5,metalness:.6,envMap:nightSky(),fog:false}),54),spark = new T.InstancedMesh(new T.SphereGeometry(.16,6,5),line,54),p = new T.Object3D(); speck.frustumCulled = spark.frustumCulled = false; root.add(speck,spark);
    const mist = canvas(256,256,c => { const q = dice(6); for (let i = 0;i < 60;i++) { const a = q(0,TAU),d = q(0,74),x = 128+cos(a)*d,y = 128+sin(a)*d*.55,s = q(16,46),g = c.createRadialGradient(x,y,1,x,y,s); g.addColorStop(0,'rgba(255,255,255,.12)'); g.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0,0,256,256); } });
    const clouds = Array.from({length:22},(_,i) => { const o = new T.Sprite(new T.SpriteMaterial({map:mist,color:i%3 ? 0x24304a : 0x3d5c78,transparent:true,opacity:.6,depthWrite:false,fog:false})); o.userData = {a:i*TAU/22,r:50+i%4*7,s:34+i%5*7}; root.add(o); return o; });
    // Where it has been hit it burns.
    const wounds = Array.from({length:5},(_,i) => { const o = new T.Sprite(new T.SpriteMaterial({map:mist,color:0xff7a34,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,fog:false})); o.position.set(sin(i*2.4)*(24+i*5),-6,cos(i*2.4)*(24+i*5)); o.scale.setScalar(13); tilt.add(o); return o; });
    return {
        root,lamps,
        /** `fall` is how far it still has to come down, `on` how many lights are burning, `rock` how hard it has been hit. */
        draw(time,{x,y,z,fall = 0,on = 1,rock = 0,busy = 1}) {
            root.position.set(x,y+fall*46,z); tilt.rotation.set(rock*.05*sin(time*2.1),time*.012,rock*.07*sin(time*1.6+1)); rings.forEach((g,i) => { g.rotation.y = time*[.16,-.26,.42][i]; g.position.y = [-4.2,-2.6,-1][i]+.22*sin(time*.8+i*2); }); const dip = rock > .4 && sin(time*37) > .3 ? .3 : 1; skin.emissiveIntensity = 1.3*on*dip; under.emissiveIntensity = 1.5*on*dip; city0(on*dip); well.material.uniforms.clock.value = time; well.material.uniforms.on.value = on*dip;
            lamps.forEach((g,i) => { const {a,r:d,o} = g.userData,k = min(1,max(0,on*lamps.length-i)); g.visible = k > 0; g.position.set(sin(a+time*.05)*d,-3.4,cos(a+time*.05)*d); g.rotation.set(.24*sin(time*.37+i*1.9),0,.24*cos(time*.31+i*2.6)); o.material.opacity = .2*k*(k < 1 ? .5+.5*sin(time*50) : 1); });
            speck.visible = spark.visible = on > .2; for (let i = 0;i < 54;i++) { const lane = i%3,a = time*(.16+lane*.05)*(lane === 1 ? -1 : 1)*busy+i*2.4,d = 16+lane*13+5*sin(i*7.1); p.position.set(sin(a)*d,-12.5-lane*2.3-1.8*sin(time*.5+i),cos(a)*d); p.rotation.set(0,a+(lane === 1 ? -PI/2 : PI/2),.3); p.scale.setScalar(.8+i%4*.22); p.updateMatrix(); speck.setMatrixAt(i,p.matrix); p.position.y -= .1; p.updateMatrix(); spark.setMatrixAt(i,p.matrix); } speck.instanceMatrix.needsUpdate = spark.instanceMatrix.needsUpdate = true;
            for (const o of clouds) { const {a,r:d,s} = o.userData,b = a+time*.006; o.position.set(sin(b)*d*(1+fall*.12),4+4*sin(a*3),cos(b)*d*(1+fall*.12)); o.scale.set(s*1.5,s*.62,1); } wounds.forEach((o,i) => { o.material.opacity = rock*(.6+.4*sin(time*(9+i*2)+i)); o.scale.setScalar(12+3*sin(time*7+i*3)); });
        }
    };
    function city0(k) { for (const o of tilt.children) if (o.isInstancedMesh && o.material.emissiveMap) o.material.emissiveIntensity = .9*k; }
}
/** A small ship with a body, two swept wings and a fin. */
function fighter() { const g = forge([[limb([[0,0,-.8],[0,.06,0],[0,0,1]],[.14,.26,.03],{sides:8,seg:8}),lamp(0)],...[-1,1].map(s => [cutout([[0,.3],[s*1.1,-.55],[s*1.05,-.8],[0,-.45]],.06,.02).rotateX(PI/2),lamp(0)]),[cutout([[-.5,0],[.1,0],[-.5,.5]],.05,.01),lamp(0),0,.1,-.2,0,-PI/2]],{shadows:false}); let geo = null; g.traverse(o => { if (o.isMesh) geo ??= o.geometry; }); return geo; }
