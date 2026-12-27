import * as THREE from 'three';
import { getSoftParticleTexture } from '../systems/softParticleTexture.js';
import { textured } from '../systems/surfaces.js';
import { sampleTerrainHeight } from '../core/collision.js';
import { gameSfx } from '../systems/gameSfx.js';

const TAU = Math.PI * 2, { damp, smoothstep, lerp, clamp } = THREE.MathUtils;
const MARKS = 11, STONES = 7, STONE_RING = 3.35, CANDLE_RING = 2.62, CEILING = 8.4;
/** The same for every call. Nobody can tell from the outside what is about to answer. */
const BLOOD = 0xff2412;

/** Two circles of thorns and runes around an eye that is not a rat's. */
function sealArt() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    const c = canvas.getContext('2d');
    c.translate(512, 512);
    c.strokeStyle = c.fillStyle = '#fff';
    c.lineJoin = 'miter';
    const ring = (r, w) => { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); };
    const around = (n, r, draw) => { for (let i = 0; i < n; i++) { c.save(); c.rotate(i * TAU / n); c.translate(0, -r); draw(i); c.restore(); } };
    ring(478, 5); ring(462, 2); ring(388, 7); ring(376, 2); ring(196, 5);
    // Thorns on the outside.
    around(66, 478, i => { c.beginPath(); c.moveTo(-9, 2); c.lineTo(i % 6 ? 3 : 0, i % 6 ? -15 : -30); c.lineTo(9, 2); c.fill(); });
    // Scratched letters. They mean something to somebody.
    around(33, 425, i => {
        c.lineWidth = 5; c.beginPath();
        const s = (i * 7) % 5;
        c.moveTo(0, -20); c.lineTo(0, 20);
        if (s === 0) { c.moveTo(-12, -14); c.lineTo(12, 2); } else if (s === 1) { c.moveTo(-12, 4); c.lineTo(0, -8); c.lineTo(12, 4); }
        else if (s === 2) { c.moveTo(0, -20); c.lineTo(13, -8); c.lineTo(0, 3); } else if (s === 3) { c.moveTo(-12, -4); c.lineTo(12, -16); c.moveTo(-12, 12); c.lineTo(12, 0); }
        else { c.moveTo(-12, 20); c.lineTo(0, 6); c.lineTo(12, 20); }
        c.stroke();
    });
    // One long line that visits all eleven places.
    c.lineWidth = 6; c.beginPath();
    for (let i = 0; i <= MARKS; i++) { const a = i * 4 * TAU / MARKS - Math.PI / 2; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 376, Math.sin(a) * 376); }
    c.stroke();
    around(MARKS, 376, () => { c.beginPath(); c.arc(0, 0, 17, 0, TAU); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(0, 0, 8, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; });
    c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(0, 0, 193, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over';
    around(22, 172, i => { c.beginPath(); c.moveTo(-6, 0); c.lineTo(0, i % 2 ? 26 : 46); c.lineTo(6, 0); c.fill(); });
    // The eye, with a slit.
    c.lineWidth = 9; c.beginPath(); c.moveTo(-122, 0); c.quadraticCurveTo(0, -104, 122, 0); c.quadraticCurveTo(0, 104, -122, 0); c.stroke();
    c.beginPath(); c.arc(0, 0, 47, 0, TAU); c.fill();
    c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.ellipse(0, 0, 10, 41, 0, 0, TAU); c.fill();
    return new THREE.CanvasTexture(canvas);
}

/**
 * What a ritual looks like once eleven rats are singing: a burning seal, candles, stones that push up through the lawn,
 * a storm that turns above it all, and eyes that should not glow.
 */
export function createCouncilBeam(scene) {
    const group = new THREE.Group();
    group.name = 'council-summon';
    group.visible = false;
    scene.add(group);
    const soft = getSoftParticleTexture();
    const sprite = (color, blending, parent = group) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color, blending, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
        parent.add(s);
        return s;
    };

    const light = new THREE.SpotLight(0xff3a1c, 0, 30, 0.75, 0.9, 1.5), target = new THREE.Object3D();
    scene.add(light, target);
    light.target = target;

    // --- the seal and the dark around it ----------------------------------------------------------------------------
    const uniforms = { art: { value: sealArt() }, progress: { value: 0 }, opacity: { value: 0 }, clock: { value: 0 } };
    const flatten = `varying vec2 v; void main() { v = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
    const seal = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6, 28, 28), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms, vertexShader: flatten,
        fragmentShader: `
            uniform sampler2D art; uniform float progress, opacity, clock; varying vec2 v;
            float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
            float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
            void main() {
                float r = length(v), a = fract(atan(v.x,v.y)/6.2831853+1.);
                // The two rings turn against each other. The eye holds still.
                float turn = r > .36 ? clock*.05 : r > .19 ? -clock*.035 : 0.;
                vec2 q = mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*v;
                float line = texture2D(art,q+.5).a, near = texture2D(art,q+.5+vec2(.006,.004)).a*.5+texture2D(art,q+.5-vec2(.006,.004)).a*.5;
                float fire = noise(v*16.+vec2(0.,-clock*1.5))*.6+noise(v*38.-clock*.9)*.4;
                float lit = smoothstep(a-.012,a+.004,progress), beat = .78+.22*pow(max(0.,sin(clock*4.6)),6.);
                vec3 ember = mix(vec3(.42,.015,.0),vec3(1.,.17,.03),fire), hot = mix(vec3(1.,.32,.06),vec3(1.,.86,.55),fire);
                vec3 color = mix(ember,hot,lit)*(line*(.75+.7*lit)+near*.4*(.5+lit));
                // Cracks run out from under it.
                float crack = smoothstep(.055,.0,abs(noise(v*9.+3.)-.5))*smoothstep(.5,.2,r)*(.25+progress);
                color += vec3(.85,.08,.01)*crack*.55;
                gl_FragColor = vec4(color*beat,opacity*smoothstep(.5,.485,r));
            }
        `
    }));
    seal.geometry.rotateX(-Math.PI / 2);
    seal.renderOrder = 3;
    group.add(seal);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(17, 17, 28, 28).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms, vertexShader: flatten,
        fragmentShader: `uniform float opacity, progress; varying vec2 v; void main() { float r = length(v)*2.; gl_FragColor = vec4(.012,.0,.004,opacity*(.66+.26*progress)*(1.-smoothstep(.12,1.,r))); }`
    }));
    shade.renderOrder = 1;
    group.add(shade);

    // --- a thin red wound in the air ------------------------------------------------------------------------------------
    const wound = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.5, CEILING, 40, 1, true).translate(0, CEILING / 2, 0), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
        vertexShader: `varying vec2 u; varying vec3 n; varying vec3 e; void main() { u = uv; vec4 p = modelViewMatrix*vec4(position,1.); n = normalMatrix*normal; e = -p.xyz; gl_Position = projectionMatrix*p; }`,
        fragmentShader: `uniform float opacity, progress, clock; varying vec2 u; varying vec3 n; varying vec3 e;
            void main() { float f = abs(dot(normalize(n),normalize(e))); float s = sin(u.x*18.85+u.y*7.-clock*2.6)*.5+.5, t = sin(u.x*31.4-u.y*13.+clock*4.)*.5+.5;
                float a = pow(f,1.6)*(.12+.5*pow(s*t,2.))*smoothstep(1.,.35,u.y)*smoothstep(0.,.05,u.y)*(.25+progress*.9); gl_FragColor = vec4(mix(vec3(.75,.03,.02),vec3(1.,.42,.16),s*t),a*opacity); }`
    }));
    wound.frustumCulled = false;
    wound.renderOrder = 2;
    group.add(wound);

    // --- candles, stolen from eleven different birthdays ------------------------------------------------------------------
    const wax = new THREE.MeshStandardMaterial({ color: 0xcdbb9c, roughness: 0.55, emissive: 0x5a1206, emissiveIntensity: 0.55 }), wick = new THREE.MeshStandardMaterial({ color: 0x120c0a, roughness: 1 });
    const candles = Array.from({ length: MARKS }, (_, i) => {
        const g = new THREE.Group(), high = 0.2 + (i * 7 % 5) * 0.055, a = (i + 0.5) * TAU / MARKS;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.062, high, 14), wax), foot = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 6), wax), thread = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.045, 5), wick);
        body.position.y = high / 2; foot.scale.y = 0.22; thread.position.y = high + 0.02;
        for (let k = 0; k < 3; k++) { const drip = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.05 + 0.03 * k, 3, 6), wax); drip.position.set(Math.cos(k * 2.3 + i) * 0.052, high - 0.05 - k * 0.022, Math.sin(k * 2.3 + i) * 0.052); g.add(drip); }
        g.add(body, foot, thread);
        g.position.set(Math.sin(a) * CANDLE_RING, 0, Math.cos(a) * CANDLE_RING);
        const flame = sprite(0xff8a2c, THREE.AdditiveBlending, g), glow = sprite(BLOOD, THREE.AdditiveBlending, g);
        flame.position.y = high + 0.085; glow.position.y = high + 0.1;
        group.add(g);
        return { g, flame, glow, seed: i * 1.7 };
    });

    // --- standing stones ------------------------------------------------------------------------------------------------------
    const rock = textured('rock', 0x6a5f5c, 0.04), rune = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms, vertexShader: `varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform float opacity, progress, clock; varying vec2 v;
            float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p-a, d = b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
            void main() { vec2 p = vec2(v.x-.5,v.y*2.6); float k = floor(p.y*1.55), y = fract(p.y*1.55)-.5, s = mod(k*3.+1.,4.); vec2 q = vec2(p.x,y*.62);
                float d = seg(q,vec2(0.,-.24),vec2(0.,.24)); d = min(d,s<1.?seg(q,vec2(-.2,.16),vec2(.2,-.02)):s<2.?seg(q,vec2(0.,.22),vec2(.2,.02)):s<3.?min(seg(q,vec2(-.2,-.05),vec2(0.,.1)),seg(q,vec2(.2,-.05),vec2(0.,.1))):seg(q,vec2(-.18,-.2),vec2(.18,.05)));
                float on = smoothstep(v.y-.1,v.y+.05,progress*1.25), a = smoothstep(.05,.012,d)+.35*smoothstep(.16,.0,d); gl_FragColor = vec4(mix(vec3(1.,.12,.03),vec3(1.,.6,.3),.5+.5*sin(clock*5.+k)),a*on*opacity); }`
    });
    const stones = Array.from({ length: STONES }, (_, i) => {
        const g = new THREE.Group(), a = i * TAU / STONES + 0.2, high = 1.5 + (i * 5 % 4) * 0.22, shape = new THREE.CylinderGeometry(0.15, 0.3, high, 5, 6);
        const p = shape.attributes.position;
        for (let k = 0; k < p.count; k++) { const top = p.getY(k) > high / 2 - 0.01, n = Math.sin(Math.round(p.getX(k) * 40) * 1.7 + Math.round(p.getZ(k) * 40) * 2.3 + i * 7.1) * 0.022; p.setXYZ(k, p.getX(k) * 1.2 + n, p.getY(k) + (top ? n * 5 : 0), p.getZ(k) * 0.78 + n); }
        shape.translate(0, high / 2, 0); shape.computeVertexNormals();
        const stone = new THREE.Mesh(shape, rock), sign = new THREE.Mesh(new THREE.PlaneGeometry(0.36, high * 0.72), rune);
        stone.castShadow = stone.receiveShadow = true;
        sign.position.set(0, high * 0.47, -0.262); sign.rotation.set(0.06, Math.PI, 0);
        // Readable from the outside as well.
        const back = new THREE.Mesh(sign.geometry, rune); back.position.set(0, high * 0.47, 0.262); back.rotation.x = -0.1 - 0.06;
        g.add(stone, sign, back);
        g.position.set(Math.sin(a) * STONE_RING, 0, Math.cos(a) * STONE_RING);
        // They lean over the circle, like people at a well.
        g.rotation.set(0, a, 0); stone.rotation.x = sign.rotation.x = -0.1;
        group.add(g);
        return { g, high, up: 0, x: 0, z: 0, seed: i };
    });

    // --- embers and pebbles that forget which way is down --------------------------------------------------------------------
    const EMBERS = 110, spark = new Float32Array(EMBERS * 3), seeds = Array.from({ length: EMBERS }, () => [Math.random(), Math.random() * TAU, 0.3 + Math.random() * 2.7, 0.5 + Math.random()]);
    const embers = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(spark, 3)), new THREE.PointsMaterial({ map: soft, color: 0xff6a2a, size: 0.11, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    embers.frustumCulled = false;
    group.add(embers);
    const pebbles = Array.from({ length: 16 }, (_, i) => {
        const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045 + (i % 4) * 0.022), rock);
        m.castShadow = true;
        group.add(m);
        return { m, a: i * 2.4, r: 0.9 + (i * 5 % 7) * 0.42 };
    });

    // --- the storm ---------------------------------------------------------------------------------------------------------------
    const clouds = Array.from({ length: 26 }, (_, i) => ({ s: sprite(i % 4 ? 0x1a0b10 : 0x5c0f0c, THREE.NormalBlending), a: i * 2.4, r: 1.4 + (i * 7 % 11) * 0.52, y: CEILING + 0.4 + (i * 5 % 7) * 0.24, w: 3.2 + i % 5 * 0.7 }));
    const core = sprite(BLOOD, THREE.AdditiveBlending);
    const bolt = new THREE.Group(), fork = new THREE.MeshBasicMaterial({ color: 0xffd9cc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const links = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 5), fork); m.frustumCulled = false; bolt.add(m); return m; });
    bolt.visible = false;
    group.add(bolt);
    const from = new THREE.Vector3(), to = new THREE.Vector3(), way = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    let flash = 0, nextBolt = 2;
    function strike() {
        const stone = stones[Math.floor(Math.random() * STONES)], end = stone.g.position;
        from.set((Math.random() - 0.5) * 3, CEILING, (Math.random() - 0.5) * 3);
        links.forEach((m, i) => {
            const k = (i + 1) / links.length, rough = i === links.length - 1 ? 0 : 0.75;
            to.set(lerp(from.x, end.x, k * 0.6 + 0.1) + (Math.random() - 0.5) * rough, lerp(CEILING, end.y + stone.high * 0.95, k), lerp(from.z, end.z, k * 0.6 + 0.1) + (Math.random() - 0.5) * rough);
            if (i === links.length - 1) to.set(end.x, end.y + stone.high * 0.95, end.z);
            way.copy(to).sub(from); m.scale.y = way.length(); m.position.copy(from).addScaledVector(way, 0.5); m.quaternion.setFromUnitVectors(UP, way.normalize());
            from.copy(to);
        });
        flash = 1;
        gameSfx.harvesterCue('boom');
    }

    // --- eyes -----------------------------------------------------------------------------------------------------------------------
    const eyes = Array.from({ length: 16 }, () => { const s = [0, 1].map(() => sprite(0xff3a1a, THREE.AdditiveBlending, scene)); for (const e of s) { e.scale.setScalar(0.11); e.visible = false; } return s; });
    /** `members` bow to the middle all at once, and what looks out of them is not quite them. */
    function possess(members, progress) {
        eyes.forEach((pair, i) => {
            const r = members[i], on = r?.ratModel && !r.isPinned && !r.isConsumed;
            for (const e of pair) e.visible = !!on;
            if (!on) return;
            const p = r.ratContainer.position, h = r.headingYaw ?? 0, bow = Math.max(0, Math.sin(time * 2.3)) ** 2 * (0.16 + 0.3 * progress);
            r.ratModel.rotation.x = -bow;
            pair.forEach((e, k) => { const side = (k ? 1 : -1) * 0.055; e.position.set(p.x + Math.sin(h) * 0.33 + Math.cos(h) * side, p.y + 0.27 - bow * 0.24, p.z + Math.cos(h) * 0.33 - Math.sin(h) * side); e.material.opacity = shown * (0.55 + 0.45 * progress) * (Math.sin(time * 0.9 + i * 2.1) > 0.985 ? 0 : 1); });
        });
    }

    // Pool the smoke independently of the seal so it keeps drifting after the rats scatter.
    const cloud = new THREE.Group();
    cloud.name = 'council-misfire';
    cloud.visible = false;
    scene.add(cloud);
    const puffs = Array.from({ length: 40 }, (_, i) => {
        const low = i < 22, angle = i * 2.39996;
        const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, depthWrite: false, color: low ? 0x5a4744 : i % 2 ? 0x2b2322 : 0x453634 }));
        cloud.add(puff);
        const reach = low ? 3.5 + Math.random() * 2 : Math.random() * 2.2;
        return { sprite: puff, low, dx: Math.cos(angle) * reach, dz: Math.sin(angle) * reach, rise: low ? 0.25 + Math.random() * 0.65 : 1.4 + Math.random() * 2.5, life: (low ? 1.6 : 3) + Math.random() * 1.2 };
    });
    // A red edge around the picture for a cat that comes too close.
    const dread = document.createElement('div');
    dread.className = 'ritual-dread';
    document.body.append(dread);
    // The sky goes out. It hangs behind everything that is near.
    const night = new THREE.Mesh(new THREE.SphereGeometry(46, 32, 20), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: { dark: { value: 0 }, clock: uniforms.clock, flash: { value: 0 } },
        vertexShader: `varying vec3 d; void main() { d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform float dark, clock, flash; varying vec3 d;
            float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
            float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
            void main() { vec3 n = normalize(d); vec2 q = n.xz/(abs(n.y)+.32)*2.2; float c = noise(q+clock*.05)*.6+noise(q*2.7-clock*.08)*.4; float low = smoothstep(.45,-.02,n.y);
                vec3 color = mix(vec3(.02,.008,.014),vec3(.17,.02,.018),c*(.35+low*.9))+vec3(.5,.12,.08)*flash*c; gl_FragColor = vec4(color,dark*mix(.96,.86,low)); }`
    }));
    night.frustumCulled = false; night.renderOrder = -1; night.visible = false;
    scene.add(night);
    const GLOOM = new THREE.Color(0x1c0706);
    let shown = 0, time = 0, age = 0, fear = 0, now = 0, gloom = 0;

    function reset() {
        group.visible = cloud.visible = bolt.visible = false;
        group.userData.placed = false;
        light.intensity = shown = time = flash = fear = now = gloom = 0;
        night.visible = false;
        dread.style.opacity = 0;
        for (const s of stones) s.up = 0;
        for (const pair of eyes) for (const e of pair) e.visible = false;
    }
    function explode(spot) {
        reset();
        cloud.position.set(spot.x, sampleTerrainHeight(spot.x, spot.z), spot.z);
        cloud.visible = true;
        age = 0;
    }
    function updateSmoke(dt) {
        age += dt;
        if (age >= 4.2) { cloud.visible = false; return; }
        const burst = 1 - Math.exp(-age * 6);
        for (const { sprite: puff, low, dx, dz, rise, life } of puffs) {
            const t = Math.min(1, age / life);
            puff.position.set(dx * burst + 0.6 * t, 0.22 + rise * (0.32 * burst + t), dz * burst);
            puff.scale.setScalar((low ? 2.6 : 4.4) * burst + 3 * t);
            puff.material.opacity = (low ? 0.78 : 0.92) * (1 - t) * (1 - t);
        }
    }
    function place(x, z) {
        group.userData.placed = true;
        const ground = sampleTerrainHeight(x, z), lay = (mesh, lift) => {
            const p = mesh.geometry.attributes.position;
            for (let i = 0; i < p.count; i++) p.setY(i, sampleTerrainHeight(x + p.getX(i), z + p.getZ(i)) - ground + lift);
            p.needsUpdate = true;
        };
        group.position.set(x, ground, z);
        lay(seal, 0.055); lay(shade, 0.035);
        for (const { g } of candles) g.position.y = sampleTerrainHeight(x + g.position.x, z + g.position.z) - ground;
        for (const s of stones) { s.base = sampleTerrainHeight(x + s.g.position.x, z + s.g.position.z) - ground; s.x = x + s.g.position.x; s.z = z + s.g.position.z; }
        light.position.set(x, ground + CEILING, z);
        target.position.set(x, ground, z);
        target.updateMatrixWorld();
    }

    /** `members` are the singers and `cat` is whoever should be afraid. */
    function update(spot, delta, progress = 0, { members = [], cat = null } = {}) {
        if (cloud.visible) updateSmoke(delta);
        shown = damp(shown, spot ? 1 : 0, spot ? 1.7 : 3.4, delta);
        now = damp(now, spot ? progress : 0, 5, delta);
        group.visible = shown > 0.02;
        possess(spot ? members : [], now);
        fear = damp(fear, spot && cat ? clamp(1 - (Math.hypot(cat.x - spot.x, cat.z - spot.z) - 4) / 13, 0, 1) * (0.3 + 0.7 * now) : 0, 3, delta);
        dread.style.opacity = fear < 0.01 ? 0 : (fear * (0.72 + 0.28 * Math.max(0, Math.sin(time * 4.6)) ** 6)).toFixed(3);
        uniforms.opacity.value = shown;
        if (!group.visible) { light.intensity = 0; return; }
        time += delta;
        uniforms.clock.value = time;
        if (spot) uniforms.progress.value = progress;
        const x = spot ? spot.x : group.position.x, z = spot ? spot.z : group.position.z;
        if (group.position.x !== x || group.position.z !== z || !group.userData.placed) place(x, z);

        for (const { g, flame, glow, seed } of candles) {
            const lick = 0.8 + 0.2 * Math.sin(time * 17 + seed) + 0.14 * Math.sin(time * 29 + seed * 3);
            g.scale.setScalar(smoothstep(shown, 0, 0.5));
            flame.scale.set(0.085 * lick, 0.2 * (0.8 + lick * 0.3 + now * 0.7), 1); flame.material.opacity = shown;
            glow.scale.setScalar(0.75 + 0.25 * lick + now * 0.4); glow.material.opacity = 0.34 * shown;
        }
        stones.forEach(s => {
            // One after the other, and never quietly.
            const goal = spot ? smoothstep(now, 0.04 + s.seed * 0.075, 0.2 + s.seed * 0.075) : 0, was = s.up;
            s.up = damp(s.up, goal, 4, delta);
            if (was < 0.08 && s.up >= 0.08 && spot) gameSfx.harvesterCue('groundHit');
            const moving = Math.abs(goal - s.up) > 0.03;
            s.g.visible = s.up > 0.01;
            s.g.position.y = (s.base ?? 0) - s.high * (1 - s.up) + (moving ? Math.sin(time * 47 + s.seed) * 0.012 : 0);
        });
        for (let i = 0; i < EMBERS; i++) {
            const [phase, a, r, speed] = seeds[i], t = (phase + time * speed * (0.09 + now * 0.16)) % 1, turn = a + time * (0.35 + now) + t * 3, wide = r * (1 - t * 0.55);
            spark[i * 3] = Math.sin(turn) * wide; spark[i * 3 + 1] = t * t * CEILING * (0.35 + 0.65 * now) + 0.05; spark[i * 3 + 2] = Math.cos(turn) * wide;
        }
        embers.geometry.attributes.position.needsUpdate = true;
        embers.material.opacity = shown * (0.45 + 0.55 * now);
        pebbles.forEach(({ m, a, r }, i) => {
            const rise = smoothstep(now, 0.25 + (i % 5) * 0.08, 0.95), turn = a + time * (0.2 + now * 0.55);
            m.visible = rise > 0.01;
            m.position.set(Math.sin(turn) * r, 0.05 + rise * (0.5 + (i % 6) * 0.42) + 0.06 * Math.sin(time * 1.8 + i), Math.cos(turn) * r);
            m.rotation.set(time * 0.7 + i, time * 0.9 + i * 2, 0);
        });
        for (const { s, a, r, y, w } of clouds) {
            const turn = a + time * (0.16 + now * 0.5) * (1.5 - r / 8);
            s.position.set(Math.sin(turn) * r, y - now * 0.7, Math.cos(turn) * r); s.scale.set(w * (0.6 + 0.4 * shown), w * 0.52, 1);
            s.material.opacity = shown * smoothstep(now, 0.02, 0.4) * 0.74;
        }
        core.position.y = CEILING + 0.1; core.scale.setScalar(3 + now * 3 + flash * 3); core.material.opacity = shown * (now * 0.42 + flash * 0.5);

        flash = Math.max(0, flash - delta * 5.5);
        bolt.visible = flash > 0.12;
        fork.opacity = flash;
        if (spot && now > 0.22 && (nextBolt -= delta) <= 0) { nextBolt = lerp(4.2, 0.9, now) * (0.6 + Math.random() * 0.8); strike(); }
        light.color.setHex(0xff3a1c).lerp(WHITE, flash * 0.7);
        light.intensity = shown * (5 + now * 12) * (0.85 + 0.15 * Math.sin(time * 13)) + flash * 60 * shown;
    }
    const WHITE = new THREE.Color(0xffe6dc);
    /** Nobody walks through the standing stones. */
    function keepOut(p) {
        if (!group.visible) return;
        for (const s of stones) {
            if (s.up < 0.35) continue;
            const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz);
            if (d < 0.5 && d > 1e-4) { p.x = s.x + dx / d * 0.5; p.z = s.z + dz / d * 0.5; }
        }
    }
    /** Takes the daylight away for a cat within sight of the circle. Call it after the sky has been set for this frame. */
    function darken({ sunLight, skyFill, fillLight }, eye, delta) {
        const near = group.visible ? clamp(1 - (Math.hypot(eye.x - group.position.x, eye.z - group.position.z) - 17) / 24, 0, 1) : 0;
        gloom = damp(gloom, near * shown * smoothstep(now, -0.05, 0.3), 2.2, delta);
        night.visible = gloom > 0.01;
        if (!night.visible) return;
        night.position.copy(eye); night.material.uniforms.dark.value = gloom; night.material.uniforms.flash.value = flash;
        for (const l of [sunLight, skyFill, fillLight]) l.intensity *= 1 - gloom * 0.8;
        if (scene.fog) { scene.fog.color.lerp(GLOOM, gloom * 0.94); scene.fog.near = lerp(scene.fog.near, Math.min(scene.fog.near, 9), gloom); scene.fog.far = lerp(scene.fog.far, Math.min(scene.fog.far, 40), gloom); }
    }
    return { update, explode, reset, keepOut, darken };
}
