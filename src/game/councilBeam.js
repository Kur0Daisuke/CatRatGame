import * as THREE from 'three';
import { getSoftParticleTexture } from '../systems/softParticleTexture.js';
import { sampleTerrainHeight } from '../core/collision.js';

const BEAM_HEIGHT = 30;

/**
 * One soft column of light over a rat council once more than ten of them are circling.
 * The mesh is only a shell. The shader fades across the volume, the way the UFO beam does.
 */
export function createCouncilBeam(scene) {
    const group = new THREE.Group();
    group.name = 'council-summon';
    group.visible = false;
    scene.add(group);

    const geo = new THREE.CylinderGeometry(0.95, 1.7, 1, 40, 1, true);
    geo.translate(0, 0.5, 0);
    const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        fog: false,
        toneMapped: false,
        uniforms: {
            uColor: { value: new THREE.Color(0x56e09e) },
            uCore: { value: new THREE.Color(0xc5ffdf) },
            uOpacity: { value: 0 },
            uCamLocal: { value: new THREE.Vector3() }
        },
        vertexShader: `
            varying vec3 vPos;
            void main() {
                vPos = position;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 uColor;
            uniform vec3 uCore;
            uniform float uOpacity;
            uniform vec3 uCamLocal;
            varying vec3 vPos;

            void main() {
                vec3 ro = uCamLocal;
                vec3 rd = normalize(vPos - ro);
                float horiz = rd.x * rd.x + rd.z * rd.z;
                float reach = length(vPos - ro);
                float t = horiz > 1e-4 ? clamp(-(ro.x * rd.x + ro.z * rd.z) / horiz, 0.0, reach) : 0.0;
                vec3 p = ro + rd * t;
                float h = clamp(p.y, 0.0, 1.0);
                float rad = max(mix(1.0, 0.52, h), 0.0001);
                float norm = length(p.xz) / rad;
                float radial = exp(-norm * norm * 1.45);
                float along = smoothstep(0.0, 0.06, h) * smoothstep(1.02, 0.42, h);
                float alpha = radial * along * uOpacity;
                if (alpha < 0.015) discard;
                vec3 col = mix(uColor, uCore, pow(radial, 0.85));
                gl_FragColor = vec4(col, alpha);
            }
        `
    });

    const glow = new THREE.Mesh(geo, mat);
    glow.scale.set(5.5, BEAM_HEIGHT, 5.5);
    glow.frustumCulled = false;
    glow.renderOrder = 2;
    const camLocal = mat.uniforms.uCamLocal.value;
    glow.onBeforeRender = (_renderer, _scene, camera) => {
        glow.worldToLocal(camLocal.copy(camera.position));
    };
    group.add(glow);

    const light = new THREE.SpotLight(0x74ffc1, 0, 28, 0.7, 0.9, 1.6);
    light.position.set(0, BEAM_HEIGHT * 0.65, 0);
    const target = new THREE.Object3D();
    scene.add(light);
    light.target = target;
    scene.add(light.target);

    // The central crescent and eleven outer marks sit on a terrain-following grid.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.translate(256,256);
    ctx.strokeStyle = ctx.fillStyle = '#fff';
    const circle = (radius,width,x=0,y=0) => {
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.arc(x,y,radius,0,2*Math.PI);
        ctx.stroke();
    };
    circle(236,3);
    circle(194,4);
    circle(184,2);
    circle(94,3);
    for (let i = 0; i < 11; i++) {
        ctx.save();
        ctx.rotate(i*2*Math.PI/11);
        circle(9,4,0,-213);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-18,-164);
        ctx.lineTo(0,-104);
        ctx.lineTo(18,-164);
        ctx.lineTo(0,-185);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0,0,68,0,Math.PI*2);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(26,-13,59,0,Math.PI*2);
    ctx.fill();
    const seal = new THREE.Mesh(new THREE.PlaneGeometry(4.5,4.5,24,24), new THREE.ShaderMaterial({
        transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
        uniforms:{ art:{value:new THREE.CanvasTexture(canvas)}, progress:{value:0}, opacity:{value:0} },
        vertexShader: `
            varying vec2 v;
            void main() {
                v = uv - 0.5;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
            }
        `,
        fragmentShader: `
            uniform sampler2D art;
            uniform float progress, opacity;
            varying vec2 v;
            void main() {
                float angle = fract(atan(v.x,v.y)/6.2831853+1.);
                float filled = step(angle,progress);
                float lines = texture2D(art,v+0.5).a;
                float arc = 1.-smoothstep(.005,.012,abs(length(v)-.443));
                float strength = lines*(.42+.58*filled)+arc*filled;
                gl_FragColor = vec4(mix(vec3(.16,.68,.39),vec3(.66,1.,.81),filled),strength*opacity);
            }
        `
    }));
    seal.geometry.rotateX(-Math.PI/2);
    seal.renderOrder = 3;
    group.add(seal);
    const shade = new THREE.Mesh(seal.geometry, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: seal.material.uniforms,
        vertexShader: seal.material.vertexShader,
        fragmentShader: `
            uniform float opacity;
            varying vec2 v;
            void main() {
                gl_FragColor = vec4(.008,.025,.015, .48*opacity*(1.-smoothstep(.29,.5,length(v))));
            }
        `
    }));
    shade.renderOrder = 1;
    group.add(shade);
    // Anchor a narrow shaft to each of the eleven marks on the seal.
    const shaft = new THREE.CylinderGeometry(0.26, 0.075, 1, 12, 1, true);
    shaft.translate(0, 0.5, 0);
    const rayMaterial = new THREE.ShaderMaterial({
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        uniforms: { strength: { value: 0 } },
        vertexShader: `
            varying float height, facing;
            void main() {
                vec4 p = modelViewMatrix * vec4(position, 1.);
                height = position.y;
                facing = dot(normalize(normalMatrix * normal), normalize(-p.xyz));
                gl_Position = projectionMatrix * p;
            }
        `,
        fragmentShader: `
            uniform float strength;
            varying float height, facing;
            void main() {
                float fade = (1.-smoothstep(.02,1.,height)) * pow(max(0.,facing),3.);
                gl_FragColor = vec4(.56,1.,.78, strength * fade);
            }
        `
    });
    const rays = Array.from({length:11}, (_,i) => {
        const ray = new THREE.Mesh(shaft, rayMaterial);
        const a = i * 2*Math.PI/11, radius = 4.5 * 213/512;
        ray.position.set(radius*Math.sin(a), 0, -radius*Math.cos(a));
        ray.rotation.set(-0.09*Math.cos(a),0,-0.09*Math.sin(a));
        ray.renderOrder = 4;
        group.add(ray);
        return ray;
    });

    // Pool the smoke independently of the seal so it keeps drifting after
    // the rats scatter. A fast ground surge precedes the rising central plume.
    const cloud = new THREE.Group();
    cloud.name = 'council-misfire';
    cloud.visible = false;
    scene.add(cloud);
    const puffs = Array.from({length:40}, (_,i) => {
        const low = i < 22, angle = i*2.39996;
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: getSoftParticleTexture(), depthWrite: false,
            color: low ? 0x857f71 : i%2 ? 0x494e49 : 0x656d68
        }));
        cloud.add(sprite);
        const reach = low ? 3.5 + Math.random()*2 : Math.random()*2.2;
        return { sprite, low, dx: Math.cos(angle)*reach, dz: Math.sin(angle)*reach,
            rise: low ? 0.25 + Math.random()*0.65 : 1.4 + Math.random()*2.5,
            life: (low ? 1.6 : 3) + Math.random()*1.2 };
    });
    let shown = 0, time = 0, age = 0;

    function reset() {
        group.visible = cloud.visible = false;
        group.userData.placed = false;
        light.intensity = shown = time = 0;
    }
    function explode(spot) {
        reset();
        cloud.position.set(spot.x, sampleTerrainHeight(spot.x,spot.z), spot.z);
        cloud.visible = true;
        age = 0;
    }
    function updateSmoke(dt) {
        age += dt;
        if (age >= 4.2) { cloud.visible = false; return; }
        const burst = 1 - Math.exp(-age*6);
        for (const {sprite,low,dx,dz,rise,life} of puffs) {
            const t = Math.min(1,age/life);
            sprite.position.set(dx*burst + 0.6*t, 0.22 + rise*(0.32*burst + t), dz*burst);
            sprite.scale.setScalar((low ? 2.6 : 4.4)*burst + 3*t);
            sprite.material.opacity = (low ? 0.78 : 0.92)*(1-t)*(1-t);
        }
    }

    function update(spot, delta, progress = 0) {
        if (cloud.visible) updateSmoke(delta);
        const want = spot ? 1 : 0;
        shown = THREE.MathUtils.damp(shown, want, 2.2, delta);
        group.visible = shown > 0.02;
        light.intensity = shown * (2 + progress*5);
        if (spot) seal.material.uniforms.progress.value = progress;
        seal.material.uniforms.opacity.value = shown;
        mat.uniforms.uOpacity.value = shown * (0.28 + 0.5*progress);
        if (!group.visible) return;

        time += delta;
        rayMaterial.uniforms.strength.value = shown*(0.36 + 0.64*progress);
        rays.forEach((ray,i) => {
            ray.scale.y = (2.8 + 20*progress)*(0.9 + 0.1*Math.sin(time*3 + i*2.4));
        });
        const x = spot ? spot.x : group.position.x;
        const z = spot ? spot.z : group.position.z;
        if (group.position.x === x && group.position.z === z && group.userData.placed) return;
        group.userData.placed = true;
        const ground = sampleTerrainHeight(x, z);
        group.position.set(x, ground, z);
        for (const {position:p} of rays) p.y = sampleTerrainHeight(x+p.x,z+p.z) - ground + 0.04;
        light.position.set(x, ground + BEAM_HEIGHT*0.65, z);
        const attr = seal.geometry.attributes.position;
        for (let i = 0; i < attr.count; i++) {
            attr.setY(i,sampleTerrainHeight(x + attr.getX(i),z + attr.getZ(i)) - ground + 0.05);
        }
        attr.needsUpdate = true;
        target.position.set(x, ground, z);
        target.updateMatrixWorld();
    }

    return { update, explode, reset };
}
