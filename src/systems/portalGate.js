import * as THREE from 'three';
import { yardLamps } from '../world/yardLamps.js';

const NOISE = `
    float hash(vec2 p) { return fract(sin(dot(p, vec2(43.31,71.79)))*43758.54); }
    float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+1.),f.x), f.y);
    }
    float cloud(vec2 p) { return noise(p)*.55 + noise(p*2.1+3.7)*.3 + noise(p*4.3+9.1)*.15; }
    // The outline breathes and drips, so it is never a clean oval.
    float edge(vec2 v, float t) {
        vec2 d = normalize(v+1e-4);
        return .84 + .1*(noise(d*2.1+vec2(t*.5,-t*.35))-.5) + .05*(noise(d*6.+vec2(-t*.9,t*.7))-.5);
    }
`;
const PLACE = `
    varying vec2 v;
    void main() { v = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }
`;

/** Half the width and height of the portal, and how high its middle floats. */
export const GATE = { width: 1.12, height: 1.5, middle: 1.5 };

/** A round tear in the air, full of slowly turning blue slime. It faces +z. */
export function createPortalGate(root) {
    const clock = { value: 0 }, open = { value: 1 }, oval = new THREE.PlaneGeometry(2 * GATE.width / 0.84, 2 * GATE.height / 0.84);
    const slime = new THREE.Mesh(oval, new THREE.ShaderMaterial({
        uniforms: { clock, open }, side: THREE.DoubleSide, vertexShader: PLACE,
        fragmentShader: `
            uniform float clock, open;
            varying vec2 v;
            ${NOISE}
            void main() {
                float r = length(v), rim = edge(v,clock)*open, k = r/max(rim,.001);
                if (k > 1.) discard;
                // Arms that wind up towards the middle and turn faster there.
                float a = atan(v.y,v.x) + 4.6*pow(1.-k,1.35) + clock*.75;
                vec2 d = vec2(cos(a),sin(a));
                float n = cloud(d*1.7 + vec2(k*4.2-clock*.35, k*2.6)), fine = cloud(d*4.4 + vec2(-k*7.,k*5.+clock*.5));
                n += (fine-.5)*.34;
                vec3 col = mix(vec3(.004,.035,.3),vec3(.008,.17,.86),smoothstep(.3,.42,n));
                col = mix(col,vec3(.03,.5,1.),smoothstep(.47,.53,n));
                col = mix(col,vec3(.36,.86,1.),smoothstep(.6,.65,n));
                col = mix(col,vec3(.93,1.,1.),smoothstep(.735,.77,n));
                col = mix(col,vec3(.75,.96,1.),.85*exp(-k*k*26.));
                col = mix(col,vec3(.62,.93,1.),smoothstep(.9,.945,k));
                col = mix(col,vec3(.01,.24,.95),smoothstep(.965,.985,k));
                gl_FragColor = vec4(col,1.);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`
    }));
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(2 * GATE.width / 0.52, 2 * GATE.height / 0.52), new THREE.ShaderMaterial({
        uniforms: { clock, open }, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: PLACE,
        fragmentShader: `
            uniform float clock, open;
            varying vec2 v;
            ${NOISE}
            void main() {
                float k = length(v)/(.52*max(open,.01));
                // Hollow behind the slime, and gone before it reaches the grass.
                float glow = exp(-max(k-1.,0.)*7.5)*smoothstep(.8,.98,k)*(1.-smoothstep(1.4,1.85,k))*smoothstep(-.52,-.2,v.y)*(.75+.4*noise(normalize(v+1e-4)*3.+clock*.6));
                gl_FragColor = vec4(vec3(.03,.3,1.)*glow*open*.6,1.);
                #include <colorspace_fragment>
            }`
    }));
    slime.position.y = halo.position.y = GATE.middle;
    halo.position.z = -0.03; halo.renderOrder = 2;
    // Drops that fly off the rim.
    const seeds = new Float32Array(46 * 3);
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
    const drops = new THREE.BufferGeometry();
    drops.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
    const spray = new THREE.Points(drops, new THREE.ShaderMaterial({
        uniforms: { clock, open, half_: { value: new THREE.Vector2(GATE.width, GATE.height) } }, transparent: true, depthWrite: false,
        vertexShader: `
            uniform float clock, open; uniform vec2 half_; varying float life;
            void main() {
                life = fract(position.y+clock*(.35+position.z*.4));
                float a = position.x*6.2832 + life*.7, far = 1. + life*(.18+position.z*.35);
                vec3 p = vec3(cos(a)*half_.x*far*open, sin(a)*half_.y*far*open - life*life*.3, (position.z-.5)*life*1.1);
                vec4 seen = modelViewMatrix*vec4(p,1.);
                gl_Position = projectionMatrix*seen;
                gl_PointSize = (projectionMatrix[1][1]*(18.+26.*position.z)*(1.-life)*open)/max(.4,-seen.z);
            }`,
        fragmentShader: `
            varying float life;
            void main() {
                float r = length(gl_PointCoord-.5);
                if (r > .5) discard;
                gl_FragColor = vec4(mix(vec3(.75,.97,1.),vec3(.02,.36,1.),smoothstep(.12,.34,r)),1.-life*.6);
                #include <colorspace_fragment>
            }`
    }));
    spray.position.y = GATE.middle; spray.frustumCulled = false; spray.renderOrder = 3;
    root.add(slime, halo, spray);
    const light = yardLamps(root.parent).add(0x3f9bff, 9, 1.6);
    return {
        light,
        update(time, opening = 1) {
            clock.value = time; open.value = opening;
            light.position.copy(root.position); light.position.y += GATE.middle;
            light.intensity = opening * (9 + Math.sin(time * 2.3) + 0.6 * Math.sin(time * 7.1));
        }
    };
}
