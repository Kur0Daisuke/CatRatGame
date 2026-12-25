import * as THREE from 'three';
import { FENCE_RADIUS } from '../core/worldBounds.js';
import { pathAmount } from './farmPlan.js';
import { skins } from './farmSkins.js';

// Bake overlapping blades and their shadows once. Terrain, underfill and hills
// share the source and keep their usual single mipmapped texture lookup.
function grassDetail(texture) {
    const tile=document.createElement('canvas');
    const size=1024;
    tile.width=tile.height=size;
    const ctx=tile.getContext('2d',{alpha:false});
    if(!ctx)return;
    ctx.drawImage(texture.image,0,0,size,size);
    let seed=877;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    const colors=['#374323','#586136','#82934a','#a6ae59','#c5bd77'];
    // Batch by shade, wrapping edge strokes to keep the tile seamless.
    for(let layer=0;layer<colors.length;layer++){
        ctx.fillStyle=colors[layer];
        ctx.globalAlpha=[.47,.47,.54,.52,.53][layer];
        for(let batch=0;batch<12;batch++){
            ctx.beginPath();
            for(let i=0;i<300;i++){
                const x=rand()*size,z=rand()*size;
                const lean=Math.sin(x*.025+Math.cos(z*.031)*2)*1.6+rand()*3;
                for(let j=0;j<3;j++){
                    const a=lean+j*.68, len=5+rand()*15;
                    const dx=Math.cos(a),dz=Math.sin(a);
                    const w=layer===0?2.8:.5+rand()*1.5;
                    const stroke=(u,v)=>{
                        ctx.moveTo(u-w*dz,v+w*dx);
                        ctx.lineTo(u+dx*len,v+dz*len);
                        ctx.lineTo(u+w*dz,v-w*dx);
                    };
                    stroke(x,z);
                    const sx=x<20?size:x>size-20?-size:0;
                    const sz=z<20?size:z>size-20?-size:0;
                    if(sx)stroke(x+sx,z);
                    if(sz)stroke(x,z+sz);
                    if(sx && sz)stroke(x+sx,z+sz);
                }
            }
            ctx.fill();
        }
    }
    texture.image=tile;
    texture.needsUpdate=true;
}

/** Blend trodden earth into the grass. Tufts keep standing along the edges of a track. */
function addTracks(material) {
    material.onBeforeCompile = (shader) => {
        shader.uniforms.farmSkins = skins;
        shader.vertexShader = 'attribute float track;varying float vTrack;varying vec2 vSoil;\n' + shader.vertexShader
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTrack = track; vSoil = position.xz / 3.4;');
        shader.fragmentShader = 'uniform highp sampler2DArray farmSkins;varying float vTrack;varying vec2 vSoil;\n' + shader.fragmentShader
            .replace('#include <color_fragment>', `
                float blade = dot(diffuseColor.rgb, vec3(.4, .5, .1));
                #include <color_fragment>
                if (vTrack > .001) {
                    vec3 soil = texture(farmSkins, vec3(vSoil, 17.)).rgb;
                    float worn = smoothstep(.3, .62, vTrack + (soil.r - .25) * .5 - (blade - .16) * 1.1);
                    diffuseColor.rgb = mix(diffuseColor.rgb, soil * vec3(1.12, 1.06, .95), worn * .93);
                }`);
    };
}

export class Terrain {
    constructor(options = {}) {
        this.size = options.size ?? 112;
        this.segments = options.segments ?? 128;
        this.halfSize = this.size * 0.5;
        this.maxHeight = options.maxHeight ?? 2.65;
        this.seed = options.seed ?? 7.13;
        // Only the farm's yard has worn tracks. The practice garden does not.
        this.tracks = options.tracks ?? false;
        this.mesh = null;
        this.underfill = null;
    }

    noise2(x, z) {
        const s = this.seed;
        return (
            Math.sin(x * 0.065 + s) * Math.cos(z * 0.058 + s * 1.37) * 0.55 +
            Math.sin(x * 0.13 + s * 2.1) * Math.cos(z * 0.12 - s * 0.8) * 0.28 +
            Math.sin(x * 0.26 + z * 0.22 + s) * 0.14 +
            Math.cos(x * 0.04 - z * 0.05 + s * 0.5) * 0.22
        );
    }

    edgeMask(x, z) {
        const nx = x / (this.halfSize * 0.92);
        const nz = z / (this.halfSize * 0.92);
        const d = Math.hypot(nx, nz);
        const t = THREE.MathUtils.clamp(1.15 - d, 0, 1);
        return 0.72 + 0.28 * (t * t * (3 - 2 * t));
    }

    getHeightAt(x, z) {
        const dist = Math.hypot(x, z);
        const mask = this.edgeMask(x, z);
        const n = this.noise2(x, z);
        const hills = (n * 0.5 + 0.5) * this.maxHeight;
        let h = hills * mask;

        if (dist > FENCE_RADIUS - 6) {
            const rimT = THREE.MathUtils.smoothstep(FENCE_RADIUS - 6, FENCE_RADIUS + 10, dist);
            const fenceBlend = terrainRimHeight(x, z, dist);
            h = THREE.MathUtils.lerp(h, fenceBlend, rimT);
        }

        return Math.max(h, 0.08);
    }

    /** Unit up-vector for the deformed heightfield at (x, z). */
    getNormalAt(x, z, eps = 0.38) {
        const dhdx =
            (this.getHeightAt(x + eps, z) - this.getHeightAt(x - eps, z)) / (2 * eps);
        const dhdz =
            (this.getHeightAt(x, z + eps) - this.getHeightAt(x, z - eps)) / (2 * eps);
        return new THREE.Vector3(-dhdx, 1, -dhdz).normalize();
    }

    tintGrass(color,x,z) {
        const patch = this.noise2(x*4.3,z*4.3);
        color.multiplyScalar(.97+.19*patch);
        color.r*=1.12-.13*patch;
        color.g*=.93;
    }

    build(scene, renderer, grassTexture) {
        const geometry = new THREE.PlaneGeometry(this.size, this.size, this.segments, this.segments);
        geometry.rotateX(-Math.PI / 2);

        const pos = geometry.attributes.position;
        const colors = [];
        const lowColor = new THREE.Color(0x8ec971);
        const highColor = new THREE.Color(0xd8f5a8);
        const dirtColor = new THREE.Color(0xa8926a);
        const tmp = new THREE.Color();

        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i);
            const y = this.getHeightAt(x, z);
            pos.setY(i, y);

            const hNorm = THREE.MathUtils.clamp(y / this.maxHeight, 0, 1);
            tmp.copy(lowColor).lerp(highColor, hNorm);
            if (hNorm < 0.22) {
                tmp.lerp(dirtColor, 0.28 * (1 - hNorm / 0.22));
            }
            this.tintGrass(tmp,x,z);
            colors.push(tmp.r, tmp.g, tmp.b);
        }

        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.computeVertexNormals();

        if (grassTexture) {
            grassTexture.colorSpace = THREE.SRGBColorSpace;
            grassTexture.wrapS = THREE.RepeatWrapping;
            grassTexture.wrapT = THREE.RepeatWrapping;
            grassTexture.repeat.set(38, 38);
            if (renderer) {
                grassTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
            }
        }

        const material = new THREE.MeshLambertMaterial({
            map: grassTexture,
            vertexColors: true,
            color: 0xffffff
        });
        if (this.tracks) {
            const track = new Float32Array(pos.count);
            for (let i = 0; i < pos.count; i++) track[i] = pathAmount(pos.getX(i), pos.getZ(i));
            geometry.setAttribute('track', new THREE.BufferAttribute(track, 1));
            addTracks(material);
        }

        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.receiveShadow = true;
        this.mesh.name = 'terrain';
        this.grassTexture = grassTexture;
        scene.add(this.mesh);

        this.buildUnderfill(scene, grassTexture);
        return this.mesh;
    }

    buildUnderfill(scene, grassTexture) {
        const underMap = grassTexture ? grassTexture.clone() : null;
        if (underMap) {
            underMap.wrapS = THREE.RepeatWrapping;
            underMap.wrapT = THREE.RepeatWrapping;
            underMap.repeat.set(40, 40);
        }
        const mat = new THREE.MeshLambertMaterial({
            map: underMap,
            color: 0x9ec978
        });
        const disk = new THREE.Mesh(new THREE.CircleGeometry(130, 64), mat);
        disk.rotation.x = -Math.PI / 2;
        disk.position.y = -0.35;
        disk.receiveShadow = true;
        disk.name = 'terrain-underfill';
        scene.add(disk);
        this.underfill = disk;
    }

    /** New hills for the next round. The mesh stays; only the heights change. */
    reshuffle() {
        this.seed = 1 + Math.random() * 40;
        const geometry = this.mesh?.geometry;
        const pos = geometry?.attributes?.position;
        const colorAttr = geometry?.attributes?.color;
        if (!pos || !colorAttr) return;
        const lowColor = new THREE.Color(0x8ec971);
        const highColor = new THREE.Color(0xd8f5a8);
        const dirtColor = new THREE.Color(0xa8926a);
        const tmp = new THREE.Color();
        const colors = colorAttr.array;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i);
            const y = this.getHeightAt(x, z);
            pos.setY(i, y);
            const hNorm = THREE.MathUtils.clamp(y / this.maxHeight, 0, 1);
            tmp.copy(lowColor).lerp(highColor, hNorm);
            if (hNorm < 0.22) tmp.lerp(dirtColor, 0.28 * (1 - hNorm / 0.22));
            this.tintGrass(tmp,x,z);
            colors[i * 3] = tmp.r;
            colors[i * 3 + 1] = tmp.g;
            colors[i * 3 + 2] = tmp.b;
        }
        pos.needsUpdate = true;
        colorAttr.needsUpdate = true;
        geometry.computeVertexNormals();
    }
}

function terrainRimHeight(x, z, dist) {
    const angle = Math.atan2(z, x);
    const wobble = Math.sin(angle * 5 + dist * 0.08) * 0.12;
    return 0.42 + wobble + Math.min((dist - FENCE_RADIUS) * 0.04, 0.35);
}

export function createTerrain(scene, renderer, options = {}) {
    const loader = new THREE.TextureLoader();
    const grassTexture = loader.load('/grass.jpg',grassDetail);
    const terrain = new Terrain(options);
    terrain.build(scene, renderer, grassTexture);
    return terrain;
}
