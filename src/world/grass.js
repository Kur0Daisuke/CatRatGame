import * as T from 'three';
import { isClearOfPuddles } from './puddles.js';

// Recycle one strip of cells as the camera crosses each metre. Each world
// cell has a stable seed, so turning back reveals the same tufts.
export function createGrass(scene, terrain) {
    const side=20, density=6;
    const positions=[], colors=[];
    for(let i=0;i<5;i++){
        const a=i*2.4, x=Math.sin(a), z=Math.cos(a);
        const r=.017+i*.006;
        positions.push(r*x-.009*z,-.014,r*z+.009*x,
            r*x+.009*z,-.014,r*z-.009*x, (r+.032)*x,.093-i*.009,(r+.032)*z);
        colors.push(.019,.035,.005, .019,.035,.005, .17,.27,.044);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const normals=new Float32Array(positions.length);
    for(let y=1;y<normals.length;y+=3)normals[y]=1;
    geo.setAttribute('normal',new T.BufferAttribute(normals,3));
    const burrow=new T.Vector2(999,999);
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    material.onBeforeCompile=shader=>{
        // Shade both sides like the ground and taper blades before recycling.
        shader.uniforms.burrowXZ={value:burrow};
        shader.vertexShader='uniform vec2 burrowXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>', `
            #include <begin_vertex>
            if(distance(instanceMatrix[3].xz,burrowXZ)<1.75) transformed.y -= 1.;
            float d = distance(instanceMatrix[3].xz, cameraPosition.xz);
            transformed.y -= .13 * smoothstep(5.5, 9., d);
        `);
        shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
            '#include <normal_fragment_begin>\n normal *= faceDirection;');
    };
    const mesh=new T.InstancedMesh(geo,material,side*side*density);
    mesh.name='Nearby grass';
    mesh.frustumCulled=false;
    mesh.receiveShadow=true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    let lastX,lastZ,lastSeed;
    const pose=new T.Object3D();
    return (camera,puddles,hole)=>{
        if(hole)burrow.set(hole.x,hole.z);
        else burrow.set(999,999);
        const left=Math.floor(camera.position.x)-side/2, top=Math.floor(camera.position.z)-side/2;
        if(lastSeed===terrain.seed && left===lastX && top===lastZ)return;
        for(let i=left;i<left+side;i++)for(let j=top;j<top+side;j++){
            if(lastSeed===terrain.seed && i>=lastX && i<lastX+side && j>=lastZ && j<lastZ+side)continue;
            const slot=((i%side+side)%side*side+(j%side+side)%side)*density;
            let seed=(Math.imul(i,73856093)^Math.imul(j,19349663)^91271)>>>0;
            const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
            for(let k=0;k<density;k++){
                const x=i+rand(), z=j+rand();
                const y=isClearOfPuddles(x,z,.24,puddles)?terrain.getHeightAt(x,z):-2;
                pose.position.set(x,y,z);
                pose.rotation.y=rand()*6.28;
                pose.scale.setScalar(.42+rand()*.76);
                pose.updateMatrix();
                mesh.setMatrixAt(slot+k,pose.matrix);
            }
        }
        mesh.instanceMatrix.needsUpdate=true;
        lastX=left; lastZ=top; lastSeed=terrain.seed;
    };
}
