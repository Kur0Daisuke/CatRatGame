import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {textured} from '../systems/surfaces.js';
import {ringLight} from './ringLight.js';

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
    const paint=()=>{const c=canvas.getContext('2d');c.clearRect(0,0,w,h);c.save();draw(c,w,h);c.restore();map.needsUpdate=true;};
    paint();
    // The lettering may still be on its way.
    void document.fonts?.load('40px "Bebas Neue"').then(paint).catch(()=>{});
    return map;
}

/** Relief for painted wood (brush strokes) and for carpet and cushions (loops). */
function relief(kind){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
    const c=canvas.getContext('2d'),d=dice(kind==='cloth'?31:57);
    c.fillStyle='#808080';c.fillRect(0,0,256,256);
    if(kind==='cloth')for(let i=0;i<9000;i++){const v=d()<.5?40+d()*60:170+d()*80;c.strokeStyle=`rgba(${v|0},${v|0},${v|0},.5)`;c.lineWidth=1.6;c.beginPath();c.arc(d(0,256),d(0,256),d(1.5,3.5),d(0,6),d(0,6)+2.4);c.stroke();}
    else for(let i=0;i<2600;i++){const v=d()<.5?90:165;c.fillStyle=`rgba(${v},${v},${v},.2)`;c.fillRect(d(-40,256),d(0,256),d(20,120),d(.6,2));}
    const map=new T.CanvasTexture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
    return map;
}

export function houseKit(seed=11){
    const r=dice(seed);
    const wood=()=>{const m=textured('wood',0xffffff,.05);m.vertexColors=true;return m;};
    const materials={
        wall:wood(),trim:wood(),roof:wood(),
        paint:new T.MeshStandardMaterial({vertexColors:true,roughness:.62,bumpMap:relief('paint'),bumpScale:.7}),
        cloth:new T.MeshStandardMaterial({vertexColors:true,roughness:1,bumpMap:relief('cloth'),bumpScale:1.1}),
        metal:new T.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.8,envMap:ringLight(),envMapIntensity:1.25}),
        glow:new T.MeshBasicMaterial({vertexColors:true})
    };
    const grained=new Set([materials.wall,materials.trim,materials.roof]);
    const tone=new T.Color(),flip=new T.Quaternion(),turn=new T.Euler();

    /** Grain runs along the longest side at one size everywhere. */
    function grain(geometry,size,scale=1){
        const {position:p,normal:n,uv}=geometry.attributes;
        const long=size.indexOf(Math.max(...size)),shift=r(0,3),slide=r(0,3);
        const at=(i,axis)=>axis===0?p.getX(i):axis===1?p.getY(i):p.getZ(i);
        for(let i=0;i<p.count;i++){
            const face=[Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i))];
            const out=face.indexOf(Math.max(...face));
            const across=[0,1,2].find(a=>a!==long&&a!==out);
            uv.setXY(i,(at(i,across)*.9+shift)*scale,(at(i,out===long?[0,1,2].find(a=>a!==long&&a!==across):long)*(scale>1?.9:.55)+slide)*scale);
        }
    }
    function place(group,geometry,material,color,x,y,z,{rx=0,ry=0,rz=0,size=null}={}){
        if(geometry.index)geometry=geometry.toNonIndexed();
        const mesh=new T.Mesh(geometry,materials[material]??material);
        if(size||material==='cloth'){geometry.computeBoundingBox();grain(geometry,size??geometry.boundingBox.getSize(new T.Vector3()).toArray(),material==='cloth'?3.2:1);}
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
    /** As round as its size needs: a radius nobody can see up close gets by with a few corners. */
    const facets=(want,radius,least=6)=>Math.min(want,Math.round(least+radius*95));
    /** Hand tools for one part of the yard. A colour below 2 is a shade of the material's own stain. */
    function tools(group){
        const put=(...a)=>place(group,...a);
        // Nothing in this yard has a sharp corner: paint wears, tin is folded and carpet is glued around the edge.
        const box=(m,c,x,y,z,w,h,d,{round,...turn}={})=>{
            const least=Math.min(w,h,d),edge=round??Math.min(least*.3,m==='cloth'?.06:.018);
            return put(least<.02||grained.has(materials[m])?new T.BoxGeometry(w,h,d):new RoundedBoxGeometry(w,h,d,edge>.03?2:1,edge),m,c,x,y,z,{...turn,size:[w,h,d]});
        };
        return {
            group,put,box,
            /** A board that never saw a ruler: bowed, sawn off at an angle and a little twisted. */
            plank(m,x,y,z,w,h,d,{shade=r(.78,1.12),wild=1,top=null,...turn}={}){
                const size=[w,h,d],long=size.indexOf(Math.max(...size));
                const segments=[1,1,1];segments[long]=5;
                const g=new T.BoxGeometry(w,h,d,...segments),p=g.attributes.position;
                const bow=r(-.016,.016)*wild*size[long],cut=[r(-.03,.03)*wild,r(-.03,.03)*wild];
                const side=long===1?0:1,thin=r(.95,1.03);
                for(let i=0;i<p.count;i++){
                    const v=[p.getX(i),p.getY(i),p.getZ(i)],t=v[long]/size[long];
                    if(Math.abs(t)>.49)v[long]+=cut[t>0?0:1]*(v[side]/size[side]);
                    v[side]=v[side]*thin+bow*(1-4*t*t);
                    // Sawn to the slope of a roof: `top` is how wide the upper edge is.
                    if(top!==null&&v[1]>0)v[0]*=top/w;
                    p.setXYZ(i,...v);
                }
                const flat=g.toNonIndexed();flat.computeVertexNormals();
                return put(flat,m,shade,x,y,z,{size,...turn,rz:(turn.rz??0)+(long===0?r(-.008,.008)*wild:0)});
            },
            rod:(m,c,x,y,z,radius,h,{top=radius,sides=14,open=false,...turn}={})=>put(new T.CylinderGeometry(top,radius,h,facets(sides,Math.max(top,radius),5),1,open),m,c,x,y,z,{...turn,size:grained.has(materials[m])?[radius*2,h,radius*2]:null}),
            ball(m,c,x,y,z,w,h=w,d=w,{fine=18,...turn}={}){
                const n=facets(fine,Math.max(w,h,d)),g=new T.SphereGeometry(1,n,Math.ceil(n*.7));g.scale(w,h,d);g.computeVertexNormals();
                return put(g,m,c,x,y,z,turn);
            },
            ring:(m,c,x,y,z,radius,thick,{arc=Math.PI*2,sides=8,round=28,...turn}={})=>put(new T.TorusGeometry(radius,thick,facets(sides,thick*2,4),facets(round,radius,10),arc),m,c,x,y,z,turn),
            /** Anything turned on a wheel: [radius, height] from the bottom up. */
            lathe:(m,c,x,y,z,points,{sides=32,...turn}={})=>put(new T.LatheGeometry(points.map(([a,b])=>new T.Vector2(a,b)),facets(sides,Math.max(...points.map(q=>q[0])),8)),m,c,x,y,z,turn),
            /** A bent wire, rope or strap through the given points. */
            wire:(m,c,points,radius,{steps=points.length*(radius<.012?4:6),sides=facets(7,radius,4),closed=false}={})=>put(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed),steps,radius,sides,closed),m,c,0,0,0),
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
    function bake(group,{ground=true}={}){
        const piles=new Map();
        group.updateMatrixWorld(true);
        const inverse=group.matrixWorld.clone().invert(),matrix=new T.Matrix4();
        const loose=[];
        group.traverse(o=>{if(o.isMesh&&!o.userData.loose)loose.push(o);});
        for(const o of loose){
            const g=o.geometry;
            g.applyMatrix4(matrix.multiplyMatrices(inverse,o.matrixWorld));
            // Soft shade below things and splashed earth near the ground, painted in so that it costs nothing.
            if(o.material!==materials.glow){
                const {position:p,normal:n,color:c}=g.attributes;
                for(let i=0;i<c.count;i++){
                    const low=ground?lerp(.6,1,T.MathUtils.smoothstep(p.getY(i),-.02,.3)):1,under=1-.34*Math.max(0,-n.getY(i));
                    const k=low*under;
                    c.setXYZ(i,c.getX(i)*k,c.getY(i)*(k-(1-low)*.05),c.getZ(i)*(k-(1-low)*.12));
                }
            }
            if(!piles.has(o.material))piles.set(o.material,[]);
            piles.get(o.material).push(g);
            o.removeFromParent();
        }
        for(const [material,geometries] of piles){
            const mesh=new T.Mesh(mergeGeometries(geometries),material);
            geometries.forEach(g=>g.dispose());
            mesh.castShadow=material!==materials.glow&&!material.transparent;
            mesh.receiveShadow=material!==materials.glow;
            group.add(mesh);
        }
        return group;
    }
    return {r,materials,tools,bake};
}
