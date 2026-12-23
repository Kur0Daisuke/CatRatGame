import * as THREE from 'three';

/** Dawn through midnight and back to sunrise. Ten minutes for the whole arc. */
const CYCLE_SECONDS = 10 * 60;
const CAT_LIGHT_NIGHT = 1.25;
const CAT_LIGHT_BUSH_DIM = 0.35;

/** Night pool around the cat. Bush cover lowers it so the hide reads darker. */
export function catNightLightIntensity(dark, bushBlend = 0) {
    const cover = Math.min(1, Math.max(0, bushBlend));
    return dark * CAT_LIGHT_NIGHT * (1 - cover * CAT_LIGHT_BUSH_DIM);
}

const DAY_BG = new THREE.Color(0x9fd4ff);
const DAY_FOG = new THREE.Color(0xb8dcff);
const DAY_HEMI = new THREE.Color(0xfff9ef);
const DAY_GROUND = new THREE.Color(0x7ec850);
const DAY_SUN = new THREE.Color(0xfff6cc);
const DAY_FILL = new THREE.Color(0xe8f4ff);
const DAY_GLOW = new THREE.Color(0xfff6d4);
const DAY_CORE = new THREE.Color(0xfff0a8);
const DAY_DOME = new THREE.Color(0xffffff);

function stop(t, dark, sun, elev, hemi, fill, fogNear, fogFar, colors) {
    return {
        t,
        dark,
        sun,
        elev,
        hemi,
        fill,
        fogNear,
        fogFar,
        bg: new THREE.Color(colors.bg),
        fog: new THREE.Color(colors.fog),
        sky: new THREE.Color(colors.sky),
        ground: new THREE.Color(colors.ground),
        sunColor: new THREE.Color(colors.sun),
        fillColor: new THREE.Color(colors.fill),
        glow: new THREE.Color(colors.glow),
        core: new THREE.Color(colors.core),
        dome: new THREE.Color(colors.dome),
        cloud: new THREE.Color(colors.cloud)
    };
}

/** Continuous arc: dawn, bright afternoon, slow dim, near-black midnight, sunrise. */
const STOPS = [
    stop(0, 0.06, 1.25, 0.18, 0.72, 0.38, 28, 92, {
        bg: 0xf0b48a, fog: 0xf6d2b4, sky: 0xffd2b0, ground: 0x6d8f48,
        sun: 0xffb56a, fill: 0xffd8c0, glow: 0xffd2a4, core: 0xffe0b0,
        dome: 0xf2c4a6, cloud: 0xf6dcc8
    }),
    stop(0.10, 0, 2.55, 0.58, 1.15, 0.7, 38, 100, {
        bg: 0xb7dcff, fog: 0xd4ecff, sky: 0xfff4e4, ground: 0x7ec850,
        sun: 0xfff0c0, fill: 0xe7f3ff, glow: 0xfff3d0, core: 0xfff6d8,
        dome: 0xffffff, cloud: 0xffffff
    }),
    stop(0.22, 0, 3.65, 0.94, 1.48, 0.92, 42, 108, {
        bg: 0x7ec8ff, fog: 0xc6e8ff, sky: 0xfffef6, ground: 0x8ed060,
        sun: 0xfff6c8, fill: 0xf4fbff, glow: 0xfff6d4, core: 0xfff0a8,
        dome: 0xffffff, cloud: 0xffffff
    }),
    stop(0.34, 0.28, 1.7, 0.4, 0.85, 0.48, 34, 96, {
        bg: 0xf0a878, fog: 0xe8c49a, sky: 0xffd0a0, ground: 0x6a9844,
        sun: 0xffb060, fill: 0xffd2b0, glow: 0xffc090, core: 0xffd8a8,
        dome: 0xf0c090, cloud: 0xf2d0b4
    }),
    stop(0.42, 0.7, 0.48, 0.14, 0.38, 0.22, 24, 72, {
        bg: 0x5c3e68, fog: 0x7a5568, sky: 0xc08090, ground: 0x3e5a30,
        sun: 0xff8855, fill: 0xc898a8, glow: 0xffa070, core: 0xffc8a0,
        dome: 0x6a5078, cloud: 0x8a7090
    }),
    stop(0.50, 1, 0.1, 0.22, 0.14, 0.08, 14, 46, {
        bg: 0x05060e, fog: 0x080a14, sky: 0x14182c, ground: 0x10160f,
        sun: 0x8ea0c8, fill: 0x1a2038, glow: 0xd7e2ff, core: 0xf4f7ff,
        dome: 0x101624, cloud: 0x1a2038
    }),
    stop(0.88, 1, 0.1, 0.22, 0.14, 0.08, 14, 46, {
        bg: 0x05060e, fog: 0x080a14, sky: 0x14182c, ground: 0x10160f,
        sun: 0x8ea0c8, fill: 0x1a2038, glow: 0xd7e2ff, core: 0xf4f7ff,
        dome: 0x101624, cloud: 0x1a2038
    }),
    stop(1, 0.06, 1.25, 0.18, 0.72, 0.38, 28, 92, {
        bg: 0xf0b48a, fog: 0xf6d2b4, sky: 0xffd2b0, ground: 0x6d8f48,
        sun: 0xffb56a, fill: 0xffd8c0, glow: 0xffd2a4, core: 0xffe0b0,
        dome: 0xf2c4a6, cloud: 0xf6dcc8
    })
];

const sample = {
    bg: new THREE.Color(),
    fog: new THREE.Color(),
    sky: new THREE.Color(),
    ground: new THREE.Color(),
    sunColor: new THREE.Color(),
    fillColor: new THREE.Color(),
    glow: new THREE.Color(),
    core: new THREE.Color(),
    dome: new THREE.Color(),
    cloud: new THREE.Color(),
    dark: 0,
    sun: 1,
    elev: 0.5,
    hemi: 1,
    fill: 0.5,
    fogNear: 42,
    fogFar: 105,
    az: 0
};

function smooth(t) {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
}

function blendStops(cycleT) {
    let index = 0;
    while (index < STOPS.length - 2 && cycleT > STOPS[index + 1].t) index += 1;
    const a = STOPS[index];
    const b = STOPS[index + 1];
    const span = Math.max(0.0001, b.t - a.t);
    const u = smooth((cycleT - a.t) / span);
    sample.bg.copy(a.bg).lerp(b.bg, u);
    sample.fog.copy(a.fog).lerp(b.fog, u);
    sample.sky.copy(a.sky).lerp(b.sky, u);
    sample.ground.copy(a.ground).lerp(b.ground, u);
    sample.sunColor.copy(a.sunColor).lerp(b.sunColor, u);
    sample.fillColor.copy(a.fillColor).lerp(b.fillColor, u);
    sample.glow.copy(a.glow).lerp(b.glow, u);
    sample.core.copy(a.core).lerp(b.core, u);
    sample.dome.copy(a.dome).lerp(b.dome, u);
    sample.cloud.copy(a.cloud).lerp(b.cloud, u);
    sample.dark = a.dark + (b.dark - a.dark) * u;
    sample.sun = a.sun + (b.sun - a.sun) * u;
    sample.elev = a.elev + (b.elev - a.elev) * u;
    sample.hemi = a.hemi + (b.hemi - a.hemi) * u;
    sample.fill = a.fill + (b.fill - a.fill) * u;
    sample.fogNear = a.fogNear + (b.fogNear - a.fogNear) * u;
    sample.fogFar = a.fogFar + (b.fogFar - a.fogFar) * u;
    sample.az = cycleT * Math.PI * 2 - Math.PI * 0.5;
}

function makeStars() {
    const count = 140;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const elev = 0.18 + Math.random() * 1.15;
        const radius = 220 + Math.random() * 40;
        const dir = new THREE.Vector3(Math.cos(angle), Math.sin(elev), Math.sin(angle) * 0.85).normalize();
        positions[i * 3] = dir.x * radius;
        positions[i * 3 + 1] = dir.y * radius;
        positions[i * 3 + 2] = dir.z * radius;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
        color: 0xf4f7ff,
        size: 1.35,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false
    });
    const stars = new THREE.Points(geometry, material);
    stars.name = 'zen-stars';
    stars.frustumCulled = false;
    stars.renderOrder = -19;
    return stars;
}

export function createDayNight({ scene, sky, player }) {
    const dome = scene.getObjectByName('sky-dome');
    const cloudGroup = scene.getObjectByName('sky-clouds');
    const cloudMaterials = [];
    cloudGroup?.traverse((child) => {
        if (!child.isMesh || child === dome || !child.material?.color) return;
        cloudMaterials.push({ material: child.material, color: child.material.color.clone() });
    });

    const stars = makeStars();
    stars.visible = false;
    scene.add(stars);

    // Soft pool so the grass, rats, and bubbles near the cat stay readable after dark.
    const catLight = new THREE.PointLight(0xd5e4ff, 0, 8, 2);
    catLight.name = 'cat-night-light';
    catLight.position.set(0, 0.72, 0.1);
    player?.container?.add(catLight);

    const dir = new THREE.Vector3();
    let elapsed = 0;
    let active = false;
    let nightMix = 0;

    function applyCycle() {
        const cycleT = (elapsed / CYCLE_SECONDS) % 1;
        blendStops(cycleT);
        nightMix = sample.dark;

        const pitch = sample.elev * Math.PI * 0.46;
        dir.set(
            Math.cos(sample.az) * Math.cos(pitch),
            Math.sin(pitch),
            Math.sin(sample.az) * Math.cos(pitch)
        ).normalize();
        sky.sunLight.position.copy(dir).multiplyScalar(80);
        sky.sunVisual.position.copy(dir).multiplyScalar(340);
        sky.sunVisual.scale.setScalar(THREE.MathUtils.lerp(1, 0.36, sample.dark));
        sky.sunGlow.color.copy(sample.glow);
        sky.sunGlow.opacity = THREE.MathUtils.lerp(0.32, 0.5, sample.dark);
        sky.sunCore.color.copy(sample.core);

        sky.sunLight.intensity = sample.sun;
        sky.sunLight.color.copy(sample.sunColor);
        sky.skyFill.intensity = sample.hemi;
        sky.skyFill.color.copy(sample.sky);
        sky.skyFill.groundColor.copy(sample.ground);
        sky.fillLight.intensity = sample.fill;
        sky.fillLight.color.copy(sample.fillColor);

        scene.background.copy(sample.bg);
        scene.fog.color.copy(sample.fog);
        scene.fog.near = sample.fogNear;
        scene.fog.far = sample.fogFar;

        if (dome?.material?.color) dome.material.color.copy(sample.dome);
        for (const cloud of cloudMaterials) cloud.material.color.copy(sample.cloud);
        stars.material.opacity = nightMix * 0.95;
        stars.visible = stars.material.opacity > 0.02;
        syncCatLight();
    }

    function syncCatLight() {
        catLight.intensity = active ? catNightLightIntensity(nightMix, player?.bushBlend ?? 0) : 0;
        catLight.visible = catLight.intensity > 0.05;
    }

    function restoreDay() {
        sky.sunLight.position.copy(sky.dayDirection).multiplyScalar(80);
        sky.sunLight.intensity = 3.2;
        sky.sunLight.color.copy(DAY_SUN);
        sky.sunVisual.position.copy(sky.dayDirection).multiplyScalar(340);
        sky.sunVisual.scale.setScalar(1);
        sky.sunGlow.color.copy(DAY_GLOW);
        sky.sunGlow.opacity = 0.32;
        sky.sunCore.color.copy(DAY_CORE);
        sky.skyFill.intensity = 1.35;
        sky.skyFill.color.copy(DAY_HEMI);
        sky.skyFill.groundColor.copy(DAY_GROUND);
        sky.fillLight.intensity = 0.85;
        sky.fillLight.color.copy(DAY_FILL);
        scene.background.copy(DAY_BG);
        scene.fog.color.copy(DAY_FOG);
        scene.fog.near = 42;
        scene.fog.far = 105;
        if (dome?.material?.color) dome.material.color.copy(DAY_DOME);
        for (const cloud of cloudMaterials) cloud.material.color.copy(cloud.color);
        stars.material.opacity = 0;
        stars.visible = false;
        catLight.intensity = 0;
        catLight.visible = false;
        nightMix = 0;
    }

    return {
        setActive(on) {
            active = on;
            if (on) {
                elapsed = Math.random() * CYCLE_SECONDS;
                applyCycle();
                return;
            }
            restoreDay();
        },
        nightAmount() {
            return active ? nightMix : 0;
        },
        syncCatLight,
        update(delta) {
            if (!active) return;
            elapsed += delta;
            applyCycle();
        }
    };
}
