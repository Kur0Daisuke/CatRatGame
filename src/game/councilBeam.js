import * as THREE from 'three';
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
            uColor: { value: new THREE.Color(0xffc56a) },
            uCore: { value: new THREE.Color(0xfff4d2) },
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

    const light = new THREE.SpotLight(0xffe2a4, 0, 28, 0.7, 0.9, 1.6);
    light.position.set(0, BEAM_HEIGHT * 0.65, 0);
    const target = new THREE.Object3D();
    group.add(light, target);
    light.target = target;
    scene.add(light.target);

    let shown = 0;

    function update(spot, delta) {
        const want = spot ? 1 : 0;
        shown = THREE.MathUtils.damp(shown, want, 2.2, delta);
        group.visible = shown > 0.02;
        light.intensity = shown * 6;
        mat.uniforms.uOpacity.value = shown * 0.78;
        if (!group.visible) return;

        const x = spot ? spot.x : group.position.x;
        const z = spot ? spot.z : group.position.z;
        const ground = sampleTerrainHeight(x, z);
        group.position.set(x, ground, z);
        target.position.set(x, ground, z);
        target.updateMatrixWorld();
    }

    return { update };
}
