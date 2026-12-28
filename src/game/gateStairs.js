import * as T from 'three';
import {materials as kit} from './kingdomKit.js';

// The stairs behind the doors of the Royal Gate go down below the lawn. The doorway is a window into the ground: it wipes away
// the lawn that was drawn behind it, and the stairs are drawn only there. From everywhere else the lawn stays closed.

const ORDER=-7,BIT=128;
const STEPS=14,RUN=.34,DROP=.21,TOP=.13,FRONT=.6,HALF=1.54,ROOM=3.06;
/** How much smaller than drawn the gate stands in the yard: a door for rats that a cat still fits through. */
export const GATE_SIZE=.64;
const floor=z=>TOP-DROP*Math.max(0,Math.min(STEPS,(FRONT-z)/RUN));

/** Height of the floor `z` metres in front of the middle of the gate, on the threshold and on the stairs behind it. */
export function stairsAt(z){
    const v=z/GATE_SIZE;
    return v>1.5?0:GATE_SIZE*floor(v);
}
/** The lawn has to be there before the doorway wipes it, and no blade of grass may grow in the opening. */
export function openGround(scene){
    for(const name of ['terrain','terrain-underfill']){const o=scene.getObjectByName(name);if(o)o.renderOrder=ORDER;}
    const grass=scene.getObjectByName('Nearby grass')?.material;
    if(grass)Object.assign(grass,{stencilWrite:true,stencilWriteMask:0,stencilFunc:T.EqualStencilFunc,stencilRef:0,stencilFuncMask:BIT});
}

export function gateStairs(){
    const root=new T.Group(),torches=[];
    for(let i=0;i<4;i++)for(const s of [-1,1]){const z=-.5-i*1.35;torches.push([s*(HALF-.27),floor(z)+1.6,z]);}
    const end=FRONT-STEPS*RUN,bottom=TOP-STEPS*DROP,back=end-1;
    /** Painted light: warm around every torch, dark between them. */
    const lit=(x,y,z)=>{let v=.1+1.2/(1+.9*(x*x+(y-bottom-1)**2+(z-back)**2));for(const p of torches)v+=.62/(1+1.5*((x-p[0])**2+(y-p[1])**2+(z-p[2])**2));return Math.min(1.3,v);};
    const tint=new T.Color(),sheet=()=>({pos:[],uv:[],col:[]}),bricks=sheet(),smooth=sheet();
    /** A flat piece from `a` along `b` and `c`, in small squares so that the light can fall off. The steps are plain stone, or they would look like one more wall. */
    function piece(a,b,c,nu,nv,color,bright=1,{pos,uv,col}=bricks){
        tint.set(color);
        const lu=Math.hypot(...b)*.55,lv=Math.hypot(...c)*.55;
        for(let i=0;i<nu;i++)for(let j=0;j<nv;j++)for(const [du,dv] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
            const u=(i+du)/nu,v=(j+dv)/nv,p=a.map((n,k)=>n+b[k]*u+c[k]*v),k=lit(...p)*bright;
            pos.push(...p);uv.push(u*lu,v*lv+a[1]*.55);col.push(tint.r*k,tint.g*k,tint.b*k);
        }
    }
    // Landing behind the threshold, then step after step.
    piece([-HALF,TOP,.75],[HALF*2,0,0],[0,0,FRONT-.75],8,1,0xc9ad88,1.3,smooth);
    for(let i=0;i<STEPS;i++){
        const y=TOP-(i+1)*DROP,z=FRONT-i*RUN;
        piece([-HALF,y,z],[HALF*2,0,0],[0,0,-RUN],10,2,i%2?0xc9ad88:0xb39671,1.35,smooth);
        // Seen from above only the carpet and the brass edge tell one step from the next.
        piece([-.78,y+.006,z],[1.56,0,0],[0,0,-RUN],4,1,i%2?0xa3182b:0x860f22,1.7,smooth);
        piece([-HALF,y+.014,z-RUN+.05],[HALF*2,0,0],[0,0,-.06],8,1,0xf2bf62,1.5,smooth);
    }
    piece([-HALF,bottom,end],[HALF*2,0,0],[0,0,back-end],8,3,0xc9ad88,1.2,smooth);
    // Side walls follow the slope, and so does the ceiling.
    const strips=STEPS+3,deep=(.75-back)/strips;
    for(const x of [-HALF,HALF])for(let i=0;i<strips;i++){
        const z=.75-i*deep,low=floor(z-deep)-.3;
        piece([x,low,z],[0,0,-deep],[0,TOP+ROOM+.2-low,0],1,12,0xb08d70);
    }
    piece([HALF,TOP+ROOM,.75],[-HALF*2,0,0],[0,bottom-TOP,end-.75],6,16,0x9c8069);
    piece([HALF,bottom+ROOM,end],[-HALF*2,0,0],[0,0,back-end],6,4,0x9c8069);
    // One arch after the other, each lower than the one before, and a brass rail on both sides: the way down at first sight.
    for(let i=0;i<4;i++){
        const z=.2-i*1.35,y=floor(z),spring=y+1.42,inner=1.36;
        for(const s of [-1,1])piece([s*HALF,y-.2,z],[-s*(HALF-inner),0,0],[0,spring-y+.2,0],1,6,0x9c7a55,.95,smooth);
        for(let k=0;k<14;k++){const a=k*Math.PI/14,b=a+Math.PI/14+.01,p=(q,d)=>[Math.cos(q)*d,Math.sin(q)*d];const [ax,ay]=p(a,inner),[bx,by]=p(b,inner),[cx,cy]=p(a,HALF+.02);piece([ax,spring+ay,z],[bx-ax,by-ay,0],[cx-ax,cy-ay,0],1,1,0x9c7a55,.95,smooth);}
    }
    for(const s of [-1,1])for(const [h,c] of [[.86,0xffcb63],[.8,0x8a5a24]])piece([s*(HALF-.3),TOP+h,FRONT],[0,bottom-TOP,end-FRONT],[0,.06,0],24,1,c,1.6,smooth);
    piece([-HALF,bottom,back],[HALF*2,0,0],[0,3.6,0],8,8,0xc9a98a);

    const paint=({pos,uv,col})=>{
        const geo=new T.BufferGeometry();
        for(const [name,list,n] of [['position',pos,3],['uv',uv,2],['color',col,3]])geo.setAttribute(name,new T.Float32BufferAttribute(list,n));
        return geo;
    };
    const inside={stencilWrite:true,stencilWriteMask:0,stencilFunc:T.EqualStencilFunc,stencilRef:BIT,stencilFuncMask:BIT,fog:false};
    const add=(g,m,order)=>{const o=new T.Mesh(g,m);o.renderOrder=order;root.add(o);return o;};

    // The doorway itself: no colour, and as deep as the sky.
    const door=new T.PlaneGeometry(HALF*2,ROOM).translate(0,TOP+ROOM/2,.7);
    add(door,new T.ShaderMaterial({
        colorWrite:false,depthFunc:T.AlwaysDepth,stencilWrite:true,stencilWriteMask:BIT,stencilRef:BIT,stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp,
        vertexShader:'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w; }',
        fragmentShader:'void main(){ gl_FragColor=vec4(0.); }'
    }),ORDER+1);
    for(const [part,map] of [[bricks,kit().brick.map],[smooth,null]])add(paint(part),new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,...inside}),ORDER+2);
    // Whoever looks all the way down sees an arch and the light of the city.
    const arch=new T.Shape();
    arch.moveTo(-.72,0);arch.lineTo(.72,0);arch.lineTo(.72,1.25);arch.absarc(0,1.25,.72,0,Math.PI);
    add(new T.ShapeGeometry(arch,20).translate(0,bottom,back+.03),new T.MeshBasicMaterial({color:0xffc873,...inside}),ORDER+3);
    const pose=new T.Object3D();
    for(const [g,color,drop,...size] of [[new T.SphereGeometry(.5,10,8),0xffdf9e,0,.17,.27,.17],[new T.BoxGeometry(),0x3a2a20,.26,.09,.3,.09]]){
        const o=new T.InstancedMesh(g,new T.MeshBasicMaterial({color,...inside}),torches.length);
        torches.forEach(([x,y,z],i)=>{pose.position.set(x,y-drop,z);pose.scale.set(...size);pose.updateMatrix();o.setMatrixAt(i,pose.matrix);});
        o.renderOrder=ORDER+3;root.add(o);
    }
    // And closed again once the stairs are painted, or a tree behind the gate would stand on them.
    const lid=add(door,new T.MeshBasicMaterial({colorWrite:false,...inside,depthFunc:T.AlwaysDepth}),ORDER+4);
    return {root,lid};
}
