import * as THREE from 'three';

// A shallow stone well around a view into a second, moonlit garden.
export function createZenPool(root) {
    const rim = new THREE.Group();
    root.add(rim);
    const stone = new THREE.MeshStandardMaterial({ roughness: 0.96, vertexColors: true });
    const positions = [], colors = [], indices = [];
    const profile = [[0.86,-0.13],[0.86,0.068],[0.884,0.105],[1.026,0.105],[1.06,0.07],[1.06,-0.13]];
    const segments = 20;
    for (let i = 0; i < segments; i++) {
        const shade = 0.73 + Math.random()*0.25;
        const height = Math.random()*0.013;
        const start = positions.length/3;
        for (let j = 0; j <= 5; j++) {
            const a = 2*Math.PI*(i + 0.012 + j*0.195)/segments;
            for (const [radius,y] of profile) {
                const r = radius + (Math.random()-0.5)*0.008;
                positions.push(r*Math.cos(a),y+height,r*Math.sin(a));
                const v = shade*(0.8+Math.random()*0.2);
                colors.push(v*0.26,v*0.25,v*0.21);
            }
            if (!j) continue;
            for (let k = 0; k < 5; k++) {
                const n = start + j*6 + k;
                indices.push(n-6,n,n+1,n-6,n+1,n-5);
            }
        }
        for (const n of [start,start+30]) {
            for (let j = 1; j < 5; j++) {
                if (n === start) indices.push(n,n+j,n+j+1);
                else indices.push(n,n+j+1,n+j);
            }
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const blocks = new THREE.Mesh(geo,stone);
    blocks.castShadow = blocks.receiveShadow = true;
    rim.add(blocks);
    const bronze = new THREE.MeshStandardMaterial({color:0xad9164, roughness:0.47, metalness:0.52});
    for (const r of [0.893,1.012]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(r,0.009,8,128),bronze);
        band.rotation.x = -Math.PI/2;
        band.position.y = 0.116;
        rim.add(band);
    }

    const water = new THREE.ShaderMaterial({
        uniforms: { clock: {value: 0}, opening:{value:1} },
        vertexShader: `
            varying vec2 v;
            varying vec3 world;
            void main() {
                v = uv*2.-1.;
                vec4 p = modelMatrix*vec4(position,1.);
                world = p.xyz;
                gl_Position = projectionMatrix*viewMatrix*p;
            }
        `,
        fragmentShader: `
            uniform float clock, opening;
            varying vec2 v;
            varying vec3 world;
            float hash(vec2 p) { return fract(sin(dot(p, vec2(43.31,71.79)))*43758.54); }
            float noise(vec2 p) {
                vec2 i = floor(p), f = fract(p);
                f = f*f*(3.-2.*f);
                return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                           mix(hash(i+vec2(0,1)),hash(i+1.),f.x), f.y);
            }
            float hills(float x) {
                return noise(vec2(x*3.,2.))*.15+noise(vec2(x*9.,1.))*.055+noise(vec2(x*47.,3.))*.025;
            }
            void main() {
                vec3 eye = normalize(cameraPosition-world);
                float t = clock, r = length(v);
                float swell = sin(32.*r-2.6*t+noise(v*5.+t*.08)*3.);
                float veil = noise(v*6.+vec2(t*.12,0.));
                vec2 q = v + vec2(-eye.x,eye.z)*.12 + v*swell*.013 + (veil-.5)*.032;
                float horizon = -.15;
                float waterline = q.y-horizon;
                float lake = 1.-smoothstep(-.008,.008,waterline);
                q.y = abs(waterline) + horizon;
                q.x += lake*(noise(vec2(q.x*9.,q.y*89.+t))-.5)*.18;
                float cloud = noise(q*4.+vec2(t*.037,0.)) + noise(q*11.-t*.024)*.36;
                vec3 sky = mix(vec3(.13,.34,.38),vec3(.009,.018,.065),smoothstep(-.1,.86,q.y));
                sky += vec3(.04,.088,.12)*cloud;
                float moon = length(q-vec2(.16,.4));
                sky += vec3(.58,.8,.91)*(.9*(1.-smoothstep(.135,.145,moon))+.24*exp(-5.*moon));
                vec2 stars = q*36.;
                sky += step(.96,hash(floor(stars)))*(1.-smoothstep(.01,.085,length(fract(stars)-.5)))*.48;
                float ridge = hills(q.x)-.058;
                sky = mix(vec3(.046,.12,.16),sky,smoothstep(ridge-.008,ridge+.008,q.y));
                float shore = hills(q.x+2.)*.76-.143 + noise(vec2(q.x*110.,1.))*.056;
                sky = mix(vec3(.008,.036,.054),sky,smoothstep(shore-.006,shore+.006,q.y));
                sky *= 1.-.49*lake;
                float fresnel = pow(1.-max(eye.y,0.),3.);
                vec3 col = mix(sky,vec3(.17,.35,.41),fresnel*.54);
                col += vec3(.33,.7,.74)*pow(max(swell,0.),14.)*(.03+.2*r*r);
                col *= 1.-.68*smoothstep(.78,1.,r);
                col += vec3(.32,.83,.79)*exp(-abs(r-.975)*63.)*(.52+veil);
                gl_FragColor = vec4(col*opening,1.);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `
    });
    const surface = new THREE.Mesh(new THREE.CircleGeometry(0.872,112),water);
    surface.rotation.x = -Math.PI/2;
    surface.position.y = 0.061;
    rim.add(surface);
    const light = new THREE.PointLight(0x93d8da,0,4,2);
    // Keep the light count stable when the pool appears and closes.
    root.parent.add(light);
    function update(time, opening = 1) {
        water.uniforms.clock.value = time;
        water.uniforms.opening.value = opening;
        light.position.copy(root.position);
        light.position.y += 0.42;
        light.intensity = opening*(1.05+0.08*Math.sin(time*1.8));
    }
    return { update, light };
}
