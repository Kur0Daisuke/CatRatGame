import * as T from 'three';

// Keep one GPU texture per source. Mesh UVs control grain scale and direction.
const textures = new Map();
const sources = {
    wood: '/wood texture.jpg',
    ground: '/ground texture.jpg',
    rock: '/rock texture.jpg',
    wall: '/wall_texture.jpg',
    gold: '/gold texture.jpg'
};

export function surface(name) {
    if (!textures.has(name)) {
        const map = new T.TextureLoader().load(encodeURI(sources[name]));
        map.userData.sharedSurface = true;
        map.colorSpace = T.SRGBColorSpace;
        map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
        map.anisotropy = 4;
        textures.set(name, map);
    }
    return textures.get(name);
}

export function textured(name, color, bumpScale = .025) {
    const map = surface(name);
    return new T.MeshStandardMaterial({map, color, roughness: .91, bumpMap: map, bumpScale});
}

export function applyWoodGrain(fence,width,length=1,horizontal=false) {
    const {uv,normal}=fence.geometry.attributes;
    for(let i=0;i<uv.count;i++){
        // Box side faces run along Z on rails and Y on posts.
        const swap=horizontal && Math.abs(normal.getX(i))>.5;
        const u=uv.getX(i), v=uv.getY(i);
        uv.setXY(i,(swap?v:u)*width,(swap?u:v)*length);
    }
    const grain = new Float32Array(fence.count);
    for(let i=0;i<fence.count;i++){
        grain[i]=(i*.618034)%1;
        fence.setColorAt(i,new T.Color().setScalar(.72+.24*Math.abs(Math.sin(i*37))));
    }
    fence.geometry.setAttribute('grainOffset',new T.InstancedBufferAttribute(grain,1));
    fence.material.onBeforeCompile = shader => {
        shader.vertexShader = 'attribute float grainOffset;\n' + shader.vertexShader.replace(
            '#include <uv_vertex>',
            '#include <uv_vertex>\n vMapUv.x += grainOffset; vBumpMapUv = vMapUv;'
        );
    };
}
