import * as T from 'three';
import {ringLight} from './ringLight.js';

const TAU=Math.PI*2,STEPS=72;

/** How far the cat's coat reaches in every direction around `center`, measured where a tilted plane cuts the body. */
function slice(triangles,center,normal,right,down,limit){
    const reach=new Float32Array(STEPS),hit=new T.Vector3();
    for(let i=0;i<triangles.length;i+=3)for(let e=0;e<3;e++){
        const a=triangles[i+e],b=triangles[i+(e+1)%3],da=hit.subVectors(a,center).dot(normal),db=hit.subVectors(b,center).dot(normal);
        if(da*db>0||da===db)continue;
        hit.lerpVectors(a,b,da/(da-db)).sub(center);
        const x=hit.dot(right),y=hit.dot(down),far=Math.hypot(x,y);
        if(far>limit)continue;
        const k=Math.round(((Math.atan2(y,x)/TAU+1)%1)*STEPS)%STEPS;
        reach[k]=Math.max(reach[k],far);
    }
    // Close the gaps between the cuts, then iron out the fur.
    for(let i=0;i<STEPS;i++)if(!reach[i]){
        let l=1,r=1;while(l<STEPS&&!reach[(i-l+STEPS)%STEPS])l++;while(r<STEPS&&!reach[(i+r)%STEPS])r++;
        const p=reach[(i-l+STEPS)%STEPS],q=reach[(i+r)%STEPS];reach[i]=-(p+(q-p)*l/(l+r));
    }
    let out=reach.map(Math.abs);
    for(let pass=0;pass<4;pass++)out=out.map((v,i)=>Math.max(v,(out[(i+STEPS-1)%STEPS]+v+out[(i+1)%STEPS])/3)*.5+(out[(i+STEPS-1)%STEPS]+v+out[(i+1)%STEPS])/6);
    return out;
}

/**
 * The hunter's collar, cut to the neck it goes on. Everything is built in the space of the body mesh. With `protector` it is
 * the old one of the first Protector: worn leather, dull gold, and an empty mounting in the shape of a crown.
 */
export function catCollar(mesh,box,toModel,{protector=false}={}){
    const size=box.getSize(new T.Vector3()),mid=box.getCenter(new T.Vector3()),unit=size.y;
    const normal=new T.Vector3(0,.8,.6),right=new T.Vector3(1,0,0),down=new T.Vector3(0,-.6,.8);
    const center=new T.Vector3(mid.x,box.max.y-size.y*.42,box.max.z-size.z*.215);
    const {index,attributes:{position}}=mesh.geometry,n=index?.count??position.count,triangles=[];
    for(let i=0;i<n;i++)triangles.push(mesh.getVertexPosition(index?index.getX(i):i,new T.Vector3()).applyMatrix4(toModel));
    const wide=unit*.08,rows=[-1,-.5,0,.5,1].map(k=>{
        const at=center.clone().addScaledVector(normal,k*wide/2);
        return {at,reach:slice(triangles,at,normal,right,down,unit*.62)};
    });
    const point=(row,i,extra)=>{
        const a=i/STEPS*TAU,r=rows[row].reach[(i+STEPS)%STEPS]+extra;
        return rows[row].at.clone().addScaledVector(right,Math.cos(a)*r).addScaledVector(down,Math.sin(a)*r);
    };
    const gear=new T.Group(),puff=[.012,.024,.027,.024,.012];
    const add=(geometry,material)=>{const m=new T.Mesh(geometry,material);m.castShadow=m.receiveShadow=true;gear.add(m);return m;};
    const vertices=[],faces=[];
    rows.forEach((_,j)=>{for(let i=0;i<STEPS;i++)vertices.push(...point(j,i,unit*puff[j]).toArray());});
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<STEPS;i++){const a=j*STEPS+i,b=j*STEPS+(i+1)%STEPS;faces.push(a,b,a+STEPS,b,b+STEPS,a+STEPS);}
    const band=new T.BufferGeometry();band.setAttribute('position',new T.Float32BufferAttribute(vertices,3));band.setIndex(faces);band.computeVertexNormals();
    const leather=new T.MeshStandardMaterial({color:protector?0x7d2a26:0x9c2226,roughness:protector?.85:.55,side:T.DoubleSide});
    const gold=new T.MeshStandardMaterial({color:protector?0xc99a4e:0xffbf50,metalness:1,roughness:protector?.45:.26,envMap:ringLight(),envMapIntensity:1.9});
    add(band,leather);
    const loop=(row,extra,r,material)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:STEPS/2},(_,i)=>point(row,i*2,extra)),true),STEPS*2,r,6,true),material);
    loop(0,unit*.013,unit*.0085,gold);loop(4,unit*.013,unit*.0085,gold);
    // Studs, then a ring and the name tag under the chin.
    const chin=STEPS/4,face=new T.Quaternion();
    for(let i=4;i<STEPS;i+=6){if(Math.abs(i-chin)<4)continue;const s=add(new T.SphereGeometry(unit*.014,10,8),gold);s.position.copy(point(2,i,unit*.03));}
    const front=down.clone().multiplyScalar(.35).add(normal).normalize();
    face.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(0,.12,1).normalize());
    const hook=point(4,chin,unit*.03);
    if(protector){
        // Five points and a base, open in the middle. Small claws stand around it and hold nothing.
        const crown=k=>[[-1,-.72],[1,-.72],[1.16,.62],[.5,.02],[0,.92],[-.5,.02],[-1.16,.62]].map(([x,y])=>new T.Vector2(x*k*unit*.074,(y+.05)*k*unit*.074));
        const rim=new T.Shape(crown(1)),mount=new T.Group();rim.holes.push(new T.Path(crown(.7).reverse()));
        const frame=new T.Mesh(new T.ExtrudeGeometry(rim,{depth:unit*.022,bevelEnabled:true,bevelSize:unit*.004,bevelThickness:unit*.004,bevelSegments:2,curveSegments:2}),gold);
        const hollow=new T.Mesh(new T.ShapeGeometry(new T.Shape(crown(.86))),new T.MeshStandardMaterial({color:0x1a0f0c,roughness:1,side:T.DoubleSide}));hollow.position.z=unit*.004;
        for(const [x,y] of [[-1.16,.62],[0,.92],[1.16,.62]]){const pearl=new T.Mesh(new T.SphereGeometry(unit*.0135,12,9),gold);pearl.position.set(x*unit*.074,(y+.13)*unit*.074,unit*.012);mount.add(pearl);}
        for(const [x,y] of [[-.62,-.42],[.62,-.42],[0,.3]]){const claw=new T.Mesh(new T.ConeGeometry(unit*.006,unit*.022,7).rotateX(Math.PI/2),gold);claw.position.set(x*unit*.074,y*unit*.074,unit*.028);mount.add(claw);}
        frame.castShadow=true;mount.add(frame,hollow);mount.quaternion.copy(face);mount.position.copy(point(2,chin,unit*.05)).add(new T.Vector3(0,-unit*.03,unit*.03));gear.add(mount);
        gear.applyMatrix4(new T.Matrix4().copy(toModel).invert());return gear;
    }
    const ring=add(new T.TorusGeometry(unit*.026,unit*.0065,8,20),gold);ring.position.copy(hook).addScaledVector(front,unit*.004);ring.rotation.y=Math.PI/2;
    const art=document.createElement('canvas');art.width=art.height=128;
    const c=art.getContext('2d');c.fillStyle='#e9ae45';c.fillRect(0,0,128,128);c.strokeStyle='#8c5a17';c.lineWidth=5;c.beginPath();c.arc(64,64,52,0,TAU);c.stroke();c.fillStyle='#7a4a12';
    c.beginPath();c.ellipse(64,80,22,17,0,0,TAU);c.fill();for(const [x,y] of [[34,58],[52,42],[76,42],[94,58]]){c.beginPath();c.ellipse(x,y,8,11,0,0,TAU);c.fill();}
    const stamp=new T.CanvasTexture(art);stamp.colorSpace=T.SRGBColorSpace;
    const tag=new T.Group();
    const coin=new T.Mesh(new T.CylinderGeometry(unit*.068,unit*.068,unit*.016,30).rotateX(Math.PI/2),gold),print=new T.Mesh(new T.CircleGeometry(unit*.061,30),new T.MeshStandardMaterial({map:stamp,metalness:.55,roughness:.38,envMap:ringLight(),envMapIntensity:.9}));
    print.position.z=unit*.0085;coin.castShadow=true;tag.add(coin,print);tag.quaternion.copy(face);
    tag.position.copy(hook).add(new T.Vector3(0,-unit*.078,unit*.028));gear.add(tag);
    gear.applyMatrix4(new T.Matrix4().copy(toModel).invert());
    return gear;
}
