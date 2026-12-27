import * as T from 'three';
import {arenaRat,loadArenaRats,standing} from './arenaRats.js';
import {cheeseWheel} from './cheese.js';
import {crate,dice,sacks,wallLamp} from './heistProps.js';
import {paint,picture} from './ratshotProps.js';
import {ringLight} from './ringLight.js';

const TAU=Math.PI*2;
let wheel=null;
/** The wheel from the cheese heist, cut open. Every copy shares its rind and its paste. */
export function yardCheese(size=1){
    if(!wheel){wheel=cheeseWheel();wheel.clear();}
    const copy=wheel.clone();
    copy.scale.setScalar(size);
    return copy;
}

const streaks=()=>picture(256,64,(c,w,h)=>{
    const r=dice(12);
    c.fillStyle='#8f2f24';c.fillRect(0,0,w,h);
    for(const [y,t,color] of [[.13,.16,'#f0d2ae'],[.46,.1,'#e8c19b'],[.62,.05,'#e2b48c'],[.86,.2,'#f3dabb']]){
        c.fillStyle=color;c.beginPath();
        for(let x=0;x<=w;x+=8)c.lineTo(x,h*(y-t/2)+3*Math.sin(x*.05+y*9)+r(-1.5,1.5));
        for(let x=w;x>=0;x-=8)c.lineTo(x,h*(y+t/2)+3*Math.sin(x*.05+y*9)+r(-1.5,1.5));
        c.fill();
    }
    for(let i=0;i<900;i++){c.fillStyle=`rgba(${r()<.5?'60,14,6':'255,214,170'},${r(.04,.2)})`;c.fillRect(r(0,w),r(0,h),r(1,7),1);}
});
let rasher=null;
/** Three rashers, fried until they curl. */
export function yardBacon(){
    rasher??=(()=>{
        const g=new T.BoxGeometry(.52,.011,.1,40,1,5),p=g.attributes.position,map=streaks();
        for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,p.getY(i)+.022*Math.sin(x*27)+.011*Math.sin(x*49+1)+.09*z*Math.cos(x*20));p.setZ(i,z*(1+.12*Math.sin(x*31))+.008*Math.sin(x*18));}
        g.computeVertexNormals();
        return [g,new T.MeshPhysicalMaterial({map,bumpMap:map,bumpScale:.6,roughness:.42,clearcoat:.45,clearcoatRoughness:.35,envMap:ringLight(),envMapIntensity:.4})];
    })();
    const plate=new T.Group();
    for(const [x,y,z,turn] of [[0,.04,-.1,.12],[.03,.046,.03,-.16],[-.02,.075,-.03,.7]]){const m=new T.Mesh(...rasher);m.position.set(x,y,z);m.rotation.y=turn;m.castShadow=m.receiveShadow=true;plate.add(m);}
    return plate;
}

/** A worn rug with a woven border, knotted from somebody's curtains. */
const rug=()=>picture(512,384,(c,w,h)=>{
    const r=dice(7);
    c.clearRect(0,0,w,h);c.fillStyle='#5f221d';c.fillRect(22,0,w-44,h);
    const band=(inset,color,width)=>{c.strokeStyle=color;c.lineWidth=width;c.strokeRect(22+inset,inset,w-44-inset*2,h-inset*2);};
    band(18,'#b98a45',9);band(34,'#2b2a3c',12);band(48,'#b98a45',4);
    for(let x=0;x<7;x++)for(let y=0;y<5;y++){c.save();c.translate(98+x*53,72+y*60);c.rotate(Math.PI/4);c.fillStyle=(x+y)%2?'#8c3a2a':'#c49a58';c.fillRect(-13,-13,26,26);c.fillStyle='#33293a';c.fillRect(-5,-5,10,10);c.restore();}
    // Warp, weft and years of paws.
    for(let y=0;y<h;y+=3){c.fillStyle=`rgba(0,0,0,${r(.04,.16)})`;c.fillRect(22,y,w-44,1);}
    for(let i=0;i<5200;i++){c.fillStyle=`rgba(${r()<.6?'30,14,8':'235,205,160'},${r(.03,.14)})`;c.fillRect(r(22,w-24),r(0,h),r(1,5),1);}
    for(let i=0;i<60;i++){c.strokeStyle='#cdb084';c.lineWidth=2;const y=i*h/60+3;for(const x of [22,w-22]){c.beginPath();c.moveTo(x,y);c.lineTo(x+(x<100?-1:1)*r(12,21),y+r(-3,3));c.stroke();}}
});

/** The stall and the rat who runs it. `lamp` tells where the light hangs. The rat faces +z. */
export function traderStall(){
    const stall=new T.Group(),seat=new T.Group(),lamp=new T.Vector3(.8,1.02,.12);
    stall.add(seat);
    const cloth=new T.Mesh(new T.PlaneGeometry(2.5,1.75,1,1).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map:rug(),transparent:true,alphaTest:.25,roughness:.96,polygonOffset:true,polygonOffsetFactor:-3}));
    cloth.position.set(0,.03,.35);cloth.receiveShadow=true;stall.add(cloth);
    const put=(o,x,y,z,s=1,turn=0)=>{o.position.set(x,y,z);o.scale.multiplyScalar(s);o.rotation.y=turn;stall.add(o);return o;};
    put(crate(4),.8,.03,.12,.6,.22);put(crate(9),-.86,.03,-.12,.52,-.3);put(sacks(6),-.42,.03,-.72,.5,.3);
    put(yardCheese(.42),-.86,.51,-.12,1,-.7);
    // A lantern from the storeroom, hung upright on the crate.
    const flame=new T.MeshBasicMaterial({color:0xffd58a}),light=wallLamp(flame);light.traverse(o=>{if(o.isMesh)o.castShadow=false;});put(light,.76,.66,.12,1.05,.4);
    const glass=new T.MeshPhysicalMaterial({color:0xe8f2ee,transparent:true,opacity:.35,roughness:.08,clearcoat:1,envMap:ringLight(),envMapIntensity:1.4}),milk=new T.MeshStandardMaterial({color:0xf7f1e2,roughness:.5});
    const bottle=new T.Group(),lathe=(points,m)=>{const g=new T.Mesh(new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),26),m);g.castShadow=true;bottle.add(g);};
    lathe([[0,.005],[.078,.005],[.08,.2],[.055,.25],[0,.25]],milk);lathe([[0,0],[.086,0],[.088,.21],[.06,.27],[.036,.33],[.036,.38],[.043,.385]],glass);
    const cap=new T.Mesh(new T.CylinderGeometry(.045,.045,.025,20),paint.brass);cap.position.y=.39;bottle.add(cap);put(bottle,-.28,.03,.78);
    const tin=(x,y,z,turn,m)=>{const g=new T.Group();for(const [r,h,py,mat] of [[.1,.075,.04,m],[.104,.012,.008,paint.tin],[.104,.012,.075,paint.tin]]){const c=new T.Mesh(new T.CylinderGeometry(r,r,h,30),mat);c.position.y=py;c.castShadow=c.receiveShadow=true;g.add(c);}put(g,x,y,z,1,turn);};
    tin(.12,.03,.86,0,paint.red);tin(.32,.03,.74,.5,paint.blue);tin(.2,.115,.82,.2,paint.green);
    const bacon=yardBacon();put(bacon,.02,.03,.5,.62,.3);
    let rat=null,pending=null;
    return {
        stall,lamp,
        /** An old hand in a flat cap, from the same family as the fighters below the yard. */
        load(ready){
            pending??=loadArenaRats().then(library=>{
                rat=arenaRat(library,'rogue');
                rat.model.scale.setScalar(.5);rat.model.position.set(0,standing('rogue')*.5+.03,0);rat.model.rotation.y=Math.PI;seat.add(rat.model);
                return ready?.(stall);
            }).catch(error=>{pending=null;console.error('Could not load the trader',error);});
        },
        /** `turn` is where he looks, seen from the stall, and `happy` a deal just made. */
        update(time,dt,turn,happy){
            seat.rotation.y+=Math.atan2(Math.sin(turn-seat.rotation.y),Math.cos(turn-seat.rotation.y))*Math.min(1,dt*3);
            rat?.pose(happy?'speech':'idle',time,dt);
            flame.color.setHSL(.1,1,.72+.05*Math.sin(time*11)+.03*Math.sin(time*27));
        }
    };
}
