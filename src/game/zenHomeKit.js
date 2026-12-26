import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {textured} from '../systems/surfaces.js';

// A small workshop for the cat's house. Pieces are nailed together loosely, then every part is merged into one
// mesh per material, so a house of several hundred planks costs a handful of draw calls.
const {lerp}=T.MathUtils;
export const dice=seed=>(a=0,b=1)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647);

// The wood photo is dark red. Divide its average out, so that a colour below is the colour on screen.
const GRAIN=[.256,.106,.04];
export function stain(material,hex){
    const c=new T.Color(hex);
    material.color.setRGB(...c.toArray().map((v,i)=>v/lerp(GRAIN[i],.13,.3)));
    return material;
}

export function drawing(w,h,draw){
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const paint=()=>{const c=canvas.getContext('2d');c.clearRect(0,0,w,h);draw(c,w,h);map.needsUpdate=true;};
    paint();
    // The lettering may still be on its way.
    void document.fonts?.load('40px "Bebas Neue"').then(paint).catch(()=>{});
    return map;
}

export function houseKit(seed=11){
    const r=dice(seed);
    const wood=()=>{const m=textured('wood',0xffffff,.05);m.vertexColors=true;return m;};
    const materials={
        wall:wood(),trim:wood(),roof:wood(),
        paint:new T.MeshStandardMaterial({vertexColors:true,roughness:.82}),
        metal:new T.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.55}),
        glow:new T.MeshBasicMaterial({vertexColors:true})
    };
    const grained=new Set([materials.wall,materials.trim,materials.roof]);
    const tone=new T.Color(),flip=new T.Quaternion(),turn=new T.Euler();

    /** Grain runs along the longest side at one size everywhere. */
    function grain(geometry,size){
        const {position:p,normal:n,uv}=geometry.attributes;
        const long=size.indexOf(Math.max(...size)),shift=r(0,3),slide=r(0,3);
        const at=(i,axis)=>axis===0?p.getX(i):axis===1?p.getY(i):p.getZ(i);
        for(let i=0;i<p.count;i++){
            const face=[Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i))];
            const out=face.indexOf(Math.max(...face));
            const across=[0,1,2].find(a=>a!==long&&a!==out);
            uv.setXY(i,at(i,across)*.9+shift,at(i,out===long?[0,1,2].find(a=>a!==long&&a!==across):long)*.55+slide);
        }
    }
    function place(group,geometry,material,color,x,y,z,{rx=0,ry=0,rz=0,size=null}={}){
        if(geometry.index)geometry=geometry.toNonIndexed();
        const mesh=new T.Mesh(geometry,materials[material]??material);
        if(size)grain(geometry,size);
        const n=geometry.attributes.position.count,colors=new Float32Array(n*3);
        tone.set(typeof color==='number'&&color>=2?color:0xffffff);
        if(typeof color==='number'&&color<2)tone.setScalar(color);
        for(let i=0;i<n;i++)tone.toArray(colors,i*3);
        geometry.setAttribute('color',new T.BufferAttribute(colors,3));
        for(const name of Object.keys(geometry.attributes))if(!['position','normal','uv','color'].includes(name))geometry.deleteAttribute(name);
        mesh.position.set(x,y,z);
        mesh.quaternion.copy(flip.setFromEuler(turn.set(rx,ry,rz)));
        group.add(mesh);
        return mesh;
    }
    /** Hand tools for one part of the yard. A colour below 2 is a shade of the material's own stain. */
    function tools(group){
        const put=(...a)=>place(group,...a);
        const box=(m,c,x,y,z,w,h,d,turn={})=>put(new T.BoxGeometry(w,h,d),m,c,x,y,z,{...turn,size:grained.has(materials[m])?[w,h,d]:null});
        return {
            group,put,box,
            /** A board that never saw a ruler: bowed, sawn off at an angle and a little twisted. */
            plank(m,x,y,z,w,h,d,{shade=r(.78,1.12),wild=1,...turn}={}){
                const size=[w,h,d],long=size.indexOf(Math.max(...size));
                const segments=[1,1,1];segments[long]=5;
                const g=new T.BoxGeometry(w,h,d,...segments),p=g.attributes.position;
                const bow=r(-.016,.016)*wild*size[long],cut=[r(-.03,.03)*wild,r(-.03,.03)*wild];
                const side=long===1?0:1,thin=r(.95,1.03);
                for(let i=0;i<p.count;i++){
                    const v=[p.getX(i),p.getY(i),p.getZ(i)],t=v[long]/size[long];
                    if(Math.abs(t)>.49)v[long]+=cut[t>0?0:1]*(v[side]/size[side]);
                    v[side]=v[side]*thin+bow*(1-4*t*t);
                    p.setXYZ(i,...v);
                }
                const flat=g.toNonIndexed();flat.computeVertexNormals();
                return put(flat,m,shade,x,y,z,{size,...turn,rz:(turn.rz??0)+(long===0?r(-.008,.008)*wild:0)});
            },
            rod:(m,c,x,y,z,radius,h,{top=radius,sides=14,open=false,...turn}={})=>put(new T.CylinderGeometry(top,radius,h,sides,1,open),m,c,x,y,z,{...turn,size:grained.has(materials[m])?[radius*2,h,radius*2]:null}),
            ball(m,c,x,y,z,w,h=w,d=w,{fine=14,...turn}={}){
                const g=new T.SphereGeometry(1,fine,Math.ceil(fine*.7));g.scale(w,h,d);g.computeVertexNormals();
                return put(g,m,c,x,y,z,turn);
            },
            ring:(m,c,x,y,z,radius,thick,{arc=Math.PI*2,sides=6,round=22,...turn}={})=>put(new T.TorusGeometry(radius,thick,sides,round,arc),m,c,x,y,z,turn),
            nail:(x,y,z)=>put(new T.CylinderGeometry(.011,.011,.012,6),'metal',0x4b4a4c,x,y,z,{rx:Math.PI/2}),
            paw(x,y,z,s,c=0x2a1712){
                const pad=(px,py,w,h)=>{const g=new T.CircleGeometry(1,14);g.scale(w,h,1);put(g,'paint',c,x+px,y+py,z);};
                pad(0,0,s*.54,s*.42);
                for(let i=-1;i<3;i++)pad((i-.5)*s*.4,s*(i===0||i===1?.72:.46),s*.16,s*.23);
            },
            picture(map,x,y,z,w,h,turn={}){
                return put(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.9,transparent:true,alphaTest:.05}),0xffffff,x,y,z,turn);
            }
        };
    }
    /** Weld everything directly inside a part, one mesh per material. */
    function bake(group){
        const piles=new Map();
        group.updateMatrixWorld(true);
        const inverse=group.matrixWorld.clone().invert(),matrix=new T.Matrix4();
        const loose=[];
        group.traverse(o=>{if(o.isMesh&&!o.userData.loose)loose.push(o);});
        for(const o of loose){
            const g=o.geometry;
            g.applyMatrix4(matrix.multiplyMatrices(inverse,o.matrixWorld));
            if(!piles.has(o.material))piles.set(o.material,[]);
            piles.get(o.material).push(g);
            o.removeFromParent();
        }
        for(const [material,geometries] of piles){
            const mesh=new T.Mesh(mergeGeometries(geometries),material);
            geometries.forEach(g=>g.dispose());
            mesh.castShadow=material!==materials.glow;
            mesh.receiveShadow=material!==materials.glow;
            group.add(mesh);
        }
        return group;
    }
    return {r,materials,tools,bake};
}
