import * as THREE from 'three';
import { PLAY_RADIUS, randomPointInDisk } from '../core/worldBounds.js';
import { applyPuddleAnchor } from '../core/collision.js';
import { inGateClearing } from './farmPlan.js';

export function isClearOfPuddles(x, z, extraMargin, puddles) {
    if (!puddles || puddles.length === 0) return true;
    for (const puddle of puddles) {
        if (Math.hypot(x - puddle.x, z - puddle.z) < puddle.radius + extraMargin) {
            return false;
        }
    }
    return true;
}

function createPuddleMaterial() {
    const material = new THREE.MeshStandardMaterial({
        color: 0x385953, roughness: .32, transparent: true, depthWrite: false
    });
    const water = material.userData.water = {
        clock: {value: 0},
        skyTint: {value: new THREE.Color(0x88caff)},
        horizon: {value: new THREE.Color(0xc6e8ff)},
        sunDir: {value: new THREE.Vector3(0,1,0)},
        sunTint: {value: new THREE.Color()},
        ripples: {value: Array.from({length:4},()=>new THREE.Vector4(0,0,-10,0))},
        crowns: {value: [new THREE.Vector4(), new THREE.Vector4()]}
    };
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, water);
        const varyings = 'varying vec3 waterPoint; varying vec2 shore;\n';
        shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>', `
            #include <begin_vertex>
            shore = uv*2.-1.;
            waterPoint = (modelMatrix * vec4(position,1.)).xyz;
        `);
        shader.fragmentShader = varyings + `
            uniform float clock;
            uniform vec3 skyTint, horizon, sunDir, sunTint;
            uniform vec4 ripples[4], crowns[2];
        ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
            vec2 p = waterPoint.xz;
            float edge = length(shore) + .025*sin(9.*p.x+4.*p.y) + .016*sin(13.*p.y);
            float depth = 1.-smoothstep(.68,1.,edge);
            vec2 slope = vec2(.021*sin(dot(p,vec2(14.,6.))+clock*1.7),
                              .018*cos(dot(p,vec2(-9.,19.))-clock*1.4));
            slope += .014*sin(p.yx*31.+sin(p*13.+clock)+clock*2.);
            // Disturb only this puddle. Skip the radial wave math for expired footsteps.
            float crest = 0.;
            for(int i=0;i<4;i++){
                float age = clock-ripples[i].z;
                if(age>=0. && age<1.25){
                    vec2 delta = p-ripples[i].xy;
                    float d = length(delta);
                    float phase = d-age*1.16;
                    float wave = sin(phase*43.) * (1.-smoothstep(.04,.32,abs(phase)))
                        * (1.-age*.8) * ripples[i].w;
                    slope += .19*wave*delta/max(.01,d);
                    crest += max(wave,0.);
                }
            }
            vec3 n = normalize(inverseTransformDirection(normal,viewMatrix)+vec3(slope.x,0.,slope.y)*depth);
            vec3 eye = normalize(cameraPosition-waterPoint);
            vec3 ray = reflect(-eye,n);
            float grazing = 1.-clamp(dot(eye,n),0.,1.);
            vec3 sky = mix(horizon,skyTint,smoothstep(.0,.75,ray.y));
            // Approximate the nearest canopies with soft ray/sphere silhouettes.
            for(int i=0;i<2;i++){
                vec3 offset = crowns[i].xyz-waterPoint;
                float along = max(0.,dot(ray,offset));
                float radius = crowns[i].w;
                if(radius>0.) sky *= 1.-vec3(.84,.73,.87)*(
                    1.-smoothstep(radius*.6,radius*1.2,length(offset-ray*along)));
            }
            float glint = max(0.,dot(ray,sunDir));
            vec3 reflection = sky + sunTint*(.15*pow(glint,32.)+1.4*pow(glint,350.));
            outgoingLight = mix(outgoingLight*.68,reflection,.21+.68*grazing*grazing);
            outgoingLight += horizon*crest*.21;
            outgoingLight *= .36+.64*smoothstep(.0,.5,depth);
            diffuseColor.a = (.65+.25*depth)*(1.-smoothstep(.91,1.,edge));
            #include <opaque_fragment>
        `);
    };
    return material;
}

function createPuddleMesh(radiusX, radiusZ) {
    const geo = new THREE.RingGeometry(0, 1, 48, 5);
    const mat = createPuddleMaterial();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.set(radiusX, radiusZ, 1);
    mesh.receiveShadow = true;
    return mesh;
}

/** Water puddles scattered in the playable yard — stand in one to restore stamina. */
export function spawnWaterPuddles(scene, terrain, count = 24, puddles = []) {
    const group = new THREE.Group();
    group.name = 'water-puddles';
    const spawnRadius = PLAY_RADIUS - 5;
    const avoid = [{ x: 15, z: 15, r: 7 }];

    for (let i = 0; i < count; i++) {
        let x = 0;
        let z = 0;
        let ok = false;
        for (let attempt = 0; attempt < 40; attempt++) {
            const p = randomPointInDisk(spawnRadius);
            x = p.x;
            z = p.z;
            ok = !inGateClearing(x, z, 2.7);
            for (const other of puddles) {
                if (Math.hypot(x - other.x, z - other.z) < other.radius + 2.8) {
                    ok = false;
                    break;
                }
            }
            if (ok) {
                for (const spot of avoid) {
                    if (Math.hypot(x - spot.x, z - spot.z) < spot.r) {
                        ok = false;
                        break;
                    }
                }
            }
            if (ok) break;
        }
        if (!ok) continue;

        const radius = 1.15 + Math.random() * 1.45;
        const stretch = 0.75 + Math.random() * 0.5;
        const surfaceYaw = Math.random() * Math.PI * 2;
        const puddleEntry = {
            x,
            z,
            radius,
            mesh: null,
            anchor: null
        };

        const anchor = new THREE.Group();
        anchor.position.set(x, 0, z);
        const mesh = createPuddleMesh(radius * stretch, radius * (1.1 - stretch * 0.35));
        anchor.add(mesh);
        applyPuddleAnchor(anchor, surfaceYaw, 0.035);
        // Fit to the rolling lawn once so the shoreline never cuts into a hillside.
        mesh.updateWorldMatrix(true,false);
        const local = mesh.matrixWorld.clone().invert();
        const point = new THREE.Vector3();
        const vertices = mesh.geometry.attributes.position;
        for(let j=0;j<vertices.count;j++){
            point.fromBufferAttribute(vertices,j).applyMatrix4(mesh.matrixWorld);
            point.y = terrain.getHeightAt(point.x,point.z) + .027;
            point.applyMatrix4(local);
            vertices.setXYZ(j,point.x,point.y,point.z);
        }
        group.add(anchor);

        puddleEntry.mesh = mesh;
        puddleEntry.anchor = anchor;
        puddles.push(puddleEntry);
    }

    scene.add(group);
    return group;
}

export function findPuddleAtPosition(puddles, x, z, padding = 0.35) {
    for (const puddle of puddles) {
        const dx = x - puddle.x;
        const dz = z - puddle.z;
        const effectiveR = puddle.radius + padding;
        if (dx * dx + dz * dz <= effectiveR * effectiveR) {
            return puddle;
        }
    }
    return null;
}
