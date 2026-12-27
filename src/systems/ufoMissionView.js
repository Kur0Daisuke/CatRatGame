import * as T from 'three';
import {yardLamps} from '../world/yardLamps.js';
import {boundary,column} from './harvesterView.js';
import {sampleTerrainHeight as ground} from '../core/collision.js';
import {BEACONS,BUBBLES,BUBBLE_REACH,CHEW_REACH,LIGHT_RADIUS,ZAP_SECONDS} from './ufoMissions.js';

const GREEN=0x98c7ac,GOLD=0xeac58a,RED=0xe78b6b,CYAN=0x92c4e2;
const metal=(color,roughness=.45)=>new T.MeshStandardMaterial({color,roughness,metalness:.75});

/** A soap bubble: clear in the middle, bright at the rim. */
function bubble(){
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock:{value:0},power:{value:1}},
        vertexShader:'varying vec3 n;varying vec3 v;varying vec3 p;void main(){vec4 q=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-q.xyz;p=position;gl_Position=projectionMatrix*q;}',
        fragmentShader:'uniform float clock;uniform float power;varying vec3 n;varying vec3 v;varying vec3 p;void main(){float rim=pow(1.-abs(dot(normalize(n),normalize(v))),2.2);vec3 film=.5+.5*cos(vec3(0.,2.1,4.2)+p.y*7.+clock*1.3+sin(p.x*5.+clock));gl_FragColor=vec4(mix(vec3(.55,.95,1.),film,.35),(.10+rim*.85)*power);\n#include <colorspace_fragment>\n}'});
    const ball=new T.Mesh(new T.SphereGeometry(.62,32,20),material);
    ball.renderOrder=5;ball.frustumCulled=false;
    return ball;
}
/** What rats call technology: a crate, a tin can, a bent spoon for a dish and a stolen bicycle lamp. */
function beacon(){
    const group=new T.Group(),wood=new T.MeshStandardMaterial({color:0x7b5a38,roughness:.92}),tin=metal(0xa9adb0,.38),copper=metal(0xb8713c,.4);
    const add=(geometry,material,x,y,z,rx=0,rz=0)=>{const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.rotation.set(rx,0,rz);m.castShadow=m.receiveShadow=true;group.add(m);return m;};
    for(const y of [.05,.17,.29])for(const [x,z,w,d] of [[0,.2,.46,.03],[0,-.2,.46,.03],[.215,0,.03,.4],[-.215,0,.03,.4]])add(new T.BoxGeometry(w,.095,d),wood,x,y,z);
    add(new T.BoxGeometry(.46,.025,.43),wood,0,.35,0);
    add(new T.CylinderGeometry(.11,.11,.26,24),tin,0,.49,0);
    for(let i=0;i<7;i++)add(new T.TorusGeometry(.116,.0085,6,24),copper,0,.4+i*.028,0,Math.PI/2);
    add(new T.CylinderGeometry(.012,.016,.75,8),tin,0,.98,0);
    const dish=add(new T.LatheGeometry(Array.from({length:10},(_,i)=>new T.Vector2(i*.024,(i*.024)**2*1.9)),28),tin,0,1.24,.02,.7);dish.material=tin.clone();dish.material.side=T.DoubleSide;
    add(new T.CylinderGeometry(.03,.035,.05,12),copper,0,1.37,0);
    const bulb=add(new T.SphereGeometry(.05,16,12),new T.MeshStandardMaterial({color:0x5a120c,emissive:0xff2a18,emissiveIntensity:3,roughness:.25}),0,1.43,0);
    // The cable is what the cat is after.
    add(new T.TubeGeometry(new T.CatmullRomCurve3([[.1,.42,.1],[.33,.2,.22],[.5,.03,.18],[.78,.02,.36]].map(p=>new T.Vector3(...p))),24,.016,6),new T.MeshStandardMaterial({color:0x1a1716,roughness:.6}),0,0,0);
    group.userData.bulb=bulb;
    return group;
}

/** Bubbles, beacons and the ship's lights for the visits that are not a fight. Everything exists from the start and is only shown. */
export function createMissionView(scene){
    const root=new T.Group();root.name='Harvester visit';root.visible=false;scene.add(root);
    const bubbles=Array.from({length:BUBBLES},()=>{const b=bubble();root.add(b);return b;});
    const beacons=Array.from({length:BEACONS},()=>{const b=beacon();root.add(b);return b;});
    const lights=[0,1].map(()=>({ring:boundary(root,.07,.8),beam:column(root)}));
    const marks=Array.from({length:BUBBLES},()=>boundary(root,.045,.75)),burn=boundary(root),lamp=yardLamps(scene).add(0xffc188,8,1.3,0);
    function draw(visit,cat,ship){
        root.visible=true;
        const {kind,time}=visit,held=kind==='rescue'?visit.bubbles:[],stakes=kind==='sabotage'?visit.beacons:[];
        bubbles.forEach((ball,i)=>{
            const b=held[i],on=b?.state==='held';
            ball.visible=on;
            if(!on)return;
            const y=ground(b.x,b.z)+.62+.09*Math.sin(time*2+i*1.7)+b.lift*b.lift*3.4;
            ball.position.set(b.x,y,b.z);ball.scale.setScalar(1+.03*Math.sin(time*5+i));ball.material.uniforms.clock.value=time+i*3;
            const rat=b.rat.ratContainer;rat.position.set(b.x,y-.16,b.z);
            if(b.rat.ratModel){b.rat.ratModel.rotation.z=.3*Math.sin(time*1.7+i);b.rat.ratModel.rotation.x=.25*Math.sin(time*1.3+i*2);}
        });
        beacons.forEach((group,i)=>{
            const b=stakes[i];group.visible=!!b;
            if(!b)return;
            if(b.placed!==group){b.placed=group;group.position.set(b.x,ground(b.x,b.z)-.02,b.z);group.rotation.set(0,i*2.1,0);}
            b.fall=b.broken?Math.min(1,(b.fall??0)+.045):0;group.rotation.z=1.35*b.fall*b.fall+(visit.chewing===b?.035*Math.sin(time*38):0);
            const {material}=group.userData.bulb;material.emissiveIntensity=b.broken?0:(time*1.6+i*.3)%1<.5?4:.6;
        });
        marks.forEach((mark,i)=>{
            const b=held[i],s=stakes[i];
            if(b?.state==='held')mark(b,BUBBLE_REACH*.6,GOLD);
            else if(s&&!s.broken)mark(s,CHEW_REACH*(1-.75*s.chewed),visit.chewing===s?GREEN:GOLD);
            else mark(null);
        });
        const invite=kind==='heist',hot=visit.state==='lift',color=invite?CYAN:visit.exposure>0||hot?RED:GOLD;
        lights.forEach(({ring,beam},i)=>{
            const l=visit.lights[i],radius=invite?1.1+.08*Math.sin(time*3):LIGHT_RADIUS;
            ring(l??null,radius,color);beam(ship,l??null,radius,color,time,invite?.9:hot?1:.75);
        });
        // One small lamp for the thing that is next, or nobody would find it after dark.
        const next=visit.focus??[...held.filter(b=>b.state==='held'),...stakes.filter(b=>!b.broken)].reduce((a,b)=>!a||Math.hypot(b.x-cat.x,b.z-cat.z)<Math.hypot(a.x-cat.x,a.z-cat.z)?b:a,null);
        lamp.intensity=next?3.4:0;if(next)lamp.position.set(next.x+.8,ground(next.x,next.z)+1.7,next.z+.8);
        burn(visit.exposure>0?cat:null,.35+.8*(1-visit.exposure/ZAP_SECONDS),0xffedb4);
    }
    return {root,draw,hide(){root.visible=false;lamp.intensity=0;}};
}
