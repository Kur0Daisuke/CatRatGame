import * as THREE from 'three';

/** A flat card that always faces the camera, drawn behind everything but the sky itself. */
function skyCard(name, size, order, options) {
    const material = new THREE.ShaderMaterial({
        ...options,
        uniforms: { size: { value: size }, ...options.uniforms },
        vertexShader: `
            uniform float size;
            varying vec2 at;
            void main() {
                at = position.xy;
                vec4 center = modelViewMatrix * vec4(0., 0., 0., 1.);
                center.xy += position.xy * size;
                gl_Position = projectionMatrix * center;
            }`,
        transparent: true,
        depthWrite: false,
        fog: false
    });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    card.name = name;
    card.renderOrder = order;
    card.frustumCulled = false;
    return card;
}

/** A white-hot disc inside a wide glow. `glow` is the haze around it and `core` tints the edge. */
export function createSun() {
    const uniforms = {
        glow: { value: new THREE.Color(0xffc36e) },
        core: { value: new THREE.Color(0xffe2a6) },
        strength: { value: 1 }
    };
    const sun = skyCard('sun', 122, -18, {
        uniforms,
        blending: THREE.AdditiveBlending,
        fragmentShader: `
            uniform vec3 glow, core;
            uniform float strength;
            varying vec2 at;
            void main() {
                float d = length(at), a = atan(at.y, at.x);
                float disc = smoothstep(.083, .074, d);
                float limb = sqrt(max(0., 1. - d * d / .0069));
                float streaks = .5 + .28 * sin(a * 6. + 1.3) * sin(a * 11.) + .22 * sin(a * 23. + 2.);
                float haze = exp(-max(0., d - .078) * 26.) * .5 + exp(-d * 8.) * .24 + exp(-d * 3.) * .1 + exp(-d * 9.) * .16 * streaks;
                haze *= .42 * smoothstep(1., .3, d);
                vec3 light = glow * haze + mix(core, vec3(1., .97, .88), .1 + .9 * limb) * disc;
                gl_FragColor = vec4(light * strength, 1.);
                #include <colorspace_fragment>
            }`
    });
    return Object.assign(sun, { glow: uniforms.glow.value, core: uniforms.core.value, strength: uniforms.strength });
}

/** Grey highlands, dark seas and craters. */
function paintMoon() {
    const size = 512, canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    let seed = 4711;
    const dice = (low, high) => { seed = seed * 16807 % 2147483647; return low + (high - low) * seed / 2147483647; };
    ctx.fillStyle = '#d9d5cb';
    ctx.fillRect(0, 0, size, size);
    const patch = (x, y, r, color, alpha) => {
        const fade = ctx.createRadialGradient(x, y, r * .1, x, y, r);
        fade.addColorStop(0, color); fade.addColorStop(.6, color); fade.addColorStop(1, color + '00');
        ctx.globalAlpha = alpha; ctx.fillStyle = fade;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    };
    for (let i = 0; i < 260; i++) patch(dice(0, size), dice(0, size), dice(14, 60), i % 2 ? '#f0ede4' : '#aaa69c', .1);
    // Seas grow out of many overlapping pools, so their shores are ragged.
    const sea = (x, y, rx, ry, count) => {
        for (let i = 0; i < count; i++) {
            const a = dice(0, 6.28), d = Math.sqrt(dice(0, 1));
            patch(x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry, dice(10, 30), '#85827e', .2);
        }
    };
    sea(150, 250, 62, 96, 70); sea(196, 138, 66, 44, 46); sea(300, 158, 40, 34, 30); sea(348, 214, 44, 36, 34);
    sea(410, 170, 20, 26, 12); sea(392, 268, 24, 34, 18); sea(214, 330, 46, 26, 22);
    for (let i = 0; i < 420; i++) {
        const x = dice(0, size), y = dice(0, size), r = i < 26 ? dice(8, 19) : dice(1.2, 6);
        patch(x + r * .16, y + r * .16, r * 1.12, '#f7f4ec', .26);
        patch(x, y, r * .82, '#96938b', .3);
    }
    // One young crater with bright rays
    for (let i = 0; i < 54; i++) {
        const a = dice(0, 6.28), reach = dice(30, 150);
        ctx.globalAlpha = .1; ctx.strokeStyle = '#fffdf4'; ctx.lineWidth = dice(1, 5);
        ctx.beginPath(); ctx.moveTo(286, 436); ctx.lineTo(286 + Math.cos(a) * reach, 436 + Math.sin(a) * reach); ctx.stroke();
    }
    patch(286, 436, 13, '#fffdf6', .8);
    ctx.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

/** A nearly full moon with real shading. It covers the stars behind it and rises amber. */
export function createMoon() {
    const uniforms = {
        map: { value: paintMoon() },
        tint: { value: new THREE.Color(0xf2f0e6) },
        show: { value: 0 }
    };
    const moon = skyCard('moon', 48, -17, {
        uniforms,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        fragmentShader: `
            uniform sampler2D map;
            uniform vec3 tint;
            uniform float show;
            varying vec2 at;
            void main() {
                vec2 q = at / .2;
                float d = length(q), cover = smoothstep(1.012, .985, d);
                vec3 normal = vec3(q, sqrt(max(0., 1. - d * d)));
                float day = smoothstep(-.12, .55, dot(normal, normalize(vec3(-.62, .3, .72))));
                vec3 rock = pow(texture2D(map, q * .5 + .5).rgb, vec3(1.25));
                vec3 face = rock * tint * (.016 + .2 * day);
                float away = max(0., d - 1.);
                float halo = (exp(-away * 2.6) * .02 + exp(-away * .9) * .012) * smoothstep(5., 2.2, d);
                gl_FragColor = vec4((face * cover + tint * vec3(.72, .84, 1.) * halo * (1. - cover)) * show, cover * show);
                #include <colorspace_fragment>
            }`
    });
    moon.visible = false;
    return Object.assign(moon, { tint: uniforms.tint.value, show: uniforms.show });
}
