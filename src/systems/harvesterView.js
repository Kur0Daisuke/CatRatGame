import * as T from 'three';
import { createGardenProps } from './harvesterProps.js';
import { sampleTerrainHeight as ground } from '../core/collision.js';
import { getSoftParticleTexture } from './softParticleTexture.js';
import { distance } from './harvester.js';

const green = 0x98c7ac, gold = 0xeac58a, red = 0xe78b6b, cyan = 0x92c4e2;
export function beamColor(state) {
    if (state === 'emp' || state === 'stunned' || state === 'ride') return cyan;
    if (state === 'warning') return gold;
    if (state === 'beam' || state === 'lift' || state === 'collect') return red;
    return green;
}
const mesh = (geo, color, extra) => new T.Mesh(geo, new T.MeshBasicMaterial({ color, ...extra }));
const group = parent => { const g = new T.Group(); parent.add(g); return g; };

// Conform the danger boundaries to the garden instead of clipping through slopes.
export function boundary(parent, width = 0.067, opacity = 0.66) {
    const band = mesh(new T.RingGeometry(0.9, 1, 72), gold, { side: T.DoubleSide, transparent: true, opacity, depthWrite: false });
    band.frustumCulled = false;
    parent.add(band);
    const attr = band.geometry.attributes.position;
    const unit = attr.array.slice();
    return (p, radius, color) => {
        band.visible = !!p;
        if (!p) return;
        band.material.color.setHex(color);
        for (let i = 0; i < attr.count; i++) {
            const r = i < 73 ? Math.max(0, radius - width) / 0.9 : radius;
            const x = p.x + unit[i * 3] * r, z = p.z + unit[i * 3 + 1] * r;
            attr.setXYZ(i, x, ground(x,z) + 0.085, z);
        }
        attr.needsUpdate = true;
    };
}

// Horizontal cross-sections keep the footprint circular even on the angled beams.
export function column(parent) {
    const geometry = new T.CylinderGeometry(0.08, 1, 1, 48, 1, true);
    geometry.translate(0, -0.5, 0);
    const material = new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
        uniforms: {
            offset: { value: new T.Vector3() }, tint: { value: new T.Color() },
            clock: { value: 0 }, radius: { value: 1 }, intensity: { value: 1 }
        },
        vertexShader: `
            uniform vec3 offset;
            uniform float radius;
            varying vec2 coords;
            varying vec3 world;
            varying vec3 axis;
            void main() {
                coords = uv;
                axis = modelMatrix[3].xyz - position.y * offset;
                world = axis + vec3(position.x, 0., position.z) * radius;
                gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
            }
        `,
        fragmentShader: `
            uniform vec3 offset;
            uniform float clock;
            uniform vec3 tint;
            uniform float intensity;
            varying vec2 coords;
            varying vec3 world;
            varying vec3 axis;
            void main() {
                vec3 view = normalize(cameraPosition - world);
                // Approximate the optical path through the cone. Grazing rays
                // pass through very little dust, so the edges dissolve.
                float path = abs(dot(normalize(world - axis), normalize(view - dot(view, normalize(offset)) * normalize(offset))));
                float height = coords.y;
                float mist = sin(5. * axis.y - clock * 1.6 + 2. * sin(world.x * 3. + world.z));
                float density = 0.94 + mist * 0.06;
                float fade = smoothstep(0., 0.09, height) * (1. - smoothstep(0.94, 1., height));
                float alpha = path * path * (0.09 + 0.22 * height * height) * fade * density;
                vec3 scattered = mix(tint, vec3(1., 0.96, 0.88), 0.23 + height * 0.46);
                gl_FragColor = vec4(scattered, alpha * intensity);
                #include <colorspace_fragment>
            }
        `
    });
    const beam = new T.Mesh(geometry, material);
    beam.frustumCulled = false;
    beam.renderOrder = 4;
    parent.add(beam);
    const u = material.uniforms;
    return (ship, p, radius, color, time, power) => {
        beam.visible = !!p;
        if (!p) return;
        beam.position.copy(ship);
        u.offset.value.set(p.x, ground(p.x, p.z), p.z).sub(ship);
        u.tint.value.setHex(color);
        u.radius.value = radius;
        u.clock.value = time;
        u.intensity.value = power;
    };
}

export function createHarvesterView(scene, sky, player, catLength) {
    const root = group(scene);
    root.name = 'Harvester';
    root.visible = false;
    const garden = createGardenProps(scene, player, catLength);
    const markers = Array.from({length: 3}, () => boundary(root, 0.039, 0.8));
    // A shallow arc close to the paws indicates the bearing of a distant prop.
    const bearings = markers.map(() => {
        const arc = mesh(new T.RingGeometry(1.04,1.085,12,1,-0.13,0.26), gold,
            { transparent: true, opacity: 0.78, depthWrite: false, side: T.DoubleSide });
        root.add(arc);
        return arc;
    });
    const cores = markers.map(() => {
        const lens = mesh(new T.SphereGeometry(0.205,24,12), green);
        const housing = new T.Mesh(new T.TorusGeometry(0.215,0.062,10,32),
            new T.MeshStandardMaterial({color:0x584f44, roughness:0.47, metalness:0.6}));
        housing.rotation.x = Math.PI/2;
        lens.add(housing);
        lens.scale.y = 0.62;
        root.add(lens);
        return lens;
    });
    const halos = cores.map(core => {
        const halo = new T.Sprite(new T.SpriteMaterial({
            map: getSoftParticleTexture(), blending: T.AdditiveBlending, depthWrite: false, opacity: 0.42
        }));
        halo.scale.set(1.12,1.25,1);
        core.add(halo);
        return halo;
    });
    const bands = Array.from({ length: 4 }, () => boundary(root));
    const beams = Array.from({ length: 4 }, () => column(root));
    const exposure = boundary(root);
    const shadow = mesh(new T.PlaneGeometry(3,3), 0x191811, { map: getSoftParticleTexture(), transparent: true, opacity: 0.7, depthWrite: false });
    shadow.rotation.x = -Math.PI / 2;
    root.add(shadow);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.font = '900 115px Arial';
    ctx.strokeStyle = '#201c18';
    ctx.lineWidth = 12;
    ctx.fillStyle = '#fff0c8';
    ctx.strokeText('!', 45, 104);
    ctx.fillText('!', 45, 104);
    const alert = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(canvas), depthTest: false, depthWrite: false }));
    alert.renderOrder = 8;
    root.add(alert);
    const smoke = Array.from({ length: 9 }, () => {
        const puff = new T.Sprite(new T.SpriteMaterial({
            map: getSoftParticleTexture(), color: 0x494740, depthWrite: false
        }));
        root.add(puff);
        return puff;
    });
    const sparks = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({
        color: 0xffc38a, transparent: true, blending: T.AdditiveBlending, depthWrite: false
    }));
    const trails = new T.BufferAttribute(new Float32Array(18 * 6), 3);
    sparks.geometry.setAttribute('position', trails);
    sparks.frustumCulled = false;
    root.add(sparks);

    // Low gravity lifts a little dust from the paws. Leave it behind in world space.
    const aura = group(scene);
    aura.visible = false;
    const dust = Array.from({ length: 8 }, () => {
        const m = new T.Sprite(new T.SpriteMaterial({
            map: getSoftParticleTexture(), color: 0xd5c3a3, depthWrite: false
        }));
        aura.add(m);
        return m;
    });
    let lastDust = 0, nextDust = 0;
    function reward(cat, seconds) {
        aura.visible = seconds > 0;
        if (!aura.visible) { lastDust = 0; return; }
        const p = cat.container.position;
        if ((cat.isMoving || cat.jumpLeft > 0) && Math.abs(seconds - lastDust) > 0.095) {
            lastDust = seconds;
            const mote = dust[nextDust++ % dust.length];
            mote.position.set(p.x + Math.sin(nextDust)*0.085, ground(p.x,p.z), p.z);
            mote.userData.birth = seconds;
        }
        dust.forEach((m,i) => {
            const age = m.userData.birth - seconds;
            m.visible = age >= 0 && age < 0.75;
            if (!m.visible) return;
            m.position.y = ground(m.position.x,m.position.z) + 0.035 + age * (0.24 + 0.02*i);
            m.scale.setScalar(0.1 + age*0.38);
            m.material.opacity = 0.46 * (1 - age/0.75);
        });
    }

    let restore = null;
    function restoreLights() {
        if (restore) {
            [sky.sunLight.intensity, sky.skyFill.intensity, sky.fillLight.intensity] = restore;
            restore = null;
        }
    }
    /** The lamps of the sky stutter. The session puts them right after every frame. */
    function flicker(amount, time) {
        const lights = [sky.sunLight, sky.skyFill, sky.fillLight];
        restore ??= lights.map(l => l.intensity);
        const drop = Math.sin(time * 31) * Math.sin(time * 7.3) > 0.35 ? amount * 0.75 : 0;
        for (const l of lights) l.intensity *= 1 - drop;
    }
    function draw(b, cat, ship) {
        const { state, time, elapsed: t, pos } = b;
        root.visible = true;
        const arrival = state === 'arrival', down = state === 'stunned' || state === 'ride', crash = state === 'overload' || down;
        const warning = state === 'warning', active = state === 'beam';
        const pulse = state === 'scan' || state === 'emp';
        const color = beamColor(state);
        if (arrival) {
            const lights = [sky.sunLight, sky.skyFill, sky.fillLight];
            restore ??= lights.map(l => l.intensity);
            for (const l of lights) l.intensity *= 0.64 + 0.25 * Math.cos(t * 12);
        }
        const sx = arrival ? b.origin.x + (t - 1.5) * 10 : pos.x;
        const sz = arrival ? b.origin.z : pos.z;
        shadow.visible = arrival || crash;
        shadow.scale.setScalar(arrival ? 6 : 2.4);
        shadow.position.set(sx, ground(sx, sz) + 0.07, sz);
        garden.update(b,ship);
        const nearby = b.props.filter(p => !p.used && !(state === 'lift' && p === b.prop))
            .sort((a,b) => distance(a,cat) - distance(b,cat));
        markers.forEach((mark,i) => {
            const p = nearby[i];
            const arc = bearings[i];
            arc.visible = !!p && distance(cat,p) > 5;
            if (arc.visible) {
                arc.position.set(cat.x, cat.y + 0.12, cat.z);
                arc.rotation.set(-Math.PI/2, Math.atan2(cat.z - p.z,p.x - cat.x), 0, 'YXZ');
            }
            const aligned = p && warning && distance(p,b.goal) <= b.cfg.radius;
            mark(p, p ? 0.51*p.size : 0, aligned ? green : gold);
            const core = cores[i], theta = time * 1.1 + i * Math.PI * 2 / 3;
            core.position.set(ship.x + Math.sin(theta) * 1.42, ship.y - 0.58, ship.z + Math.cos(theta) * 1.42);
            core.material.color.setHex(i >= b.cores ? 0x28251f : crash && Math.sin(time * 24) > 0 ? 0xffffff : [green,gold,red][b.phase]);
            halos[i].visible = i < b.cores;
            halos[i].material.color.copy(core.material.color);
            core.visible = !arrival || t > 2;
        });
        bands.forEach((band,i) => {
            const r = b.rings[i];
            if (down) return band(i ? null : pos, state === 'ride' ? 0.7 + 2.6 * Math.max(0, 1 - t / 1.15) : 3.4, state === 'ride' ? gold : cyan);
            if (!i && pulse) band(pos, b.wave || 0.75 + t * 0.4, color);
            else if (!i && state === 'collect') band(b.rat.ratContainer.position, 1.65, cyan);
            else band(r, r?.radius, color);
        });
        beams.forEach((drawBeam,i) => {
            const circle = b.rings[i];
            const target = i ? (active && circle) : (arrival || crash ? null : circle || pos);
            drawBeam(ship, state === 'fooled' && i ? null : target, circle?.radius ?? (state === 'collect' ? 1.65 : b.cfg.radius),
                color, time, active || state === 'lift' || state === 'collect' ? 1 : 0.55);
        });
        exposure(b.exposure > 0 ? cat : null, 0.35 + 0.7 * (1 - b.exposure / b.cfg.capture), 0xffedb4);
        alert.visible = warning || (pulse && t < 1) || (active && b.exposure > 0) || b.reveal > 0;
        alert.position.set(cat.x, cat.y + 1.45, cat.z);
        alert.material.color.setHex(active ? 0xff7868 : b.reveal && !warning ? green : 0xffffff);
        alert.material.rotation = warning || (pulse && t < 1) ? Math.sin(time * 55) * 0.36 : 0;
        alert.scale.setScalar(0.72 + b.exposure * 0.12);
        smoke.forEach((m,i) => {
            m.visible = crash || (b.cores < 3 && i < 3);
            if (!m.visible) return;
            const age = (time * 0.62 + i * 0.381) % 1;
            m.position.set(ship.x + 0.68 + age*(0.74 + Math.sin(i)*0.3), ship.y + age*1.85,
                ship.z + 0.23*Math.sin(age*4 + i));
            m.scale.setScalar(0.55 + 1.6*age);
            m.material.opacity = Math.sin(age*Math.PI) * (crash ? 0.6 : 0.3);
        });
        sparks.visible = crash && t < 0.85;
        if (sparks.visible) {
            sparks.position.copy(ship);
            sparks.material.opacity = 1 - t/0.85;
            for (let j = 0; j < trails.count; j++) {
                const i = Math.floor(j/2), a = i*2.4;
                const age = Math.max(0, t - (j%2)*0.036);
                const r = age * (1.2 + (i%5)*0.55);
                trails.setXYZ(j, r*Math.cos(a), (i%7)*0.55*age - 4.9*age*age, r*Math.sin(a));
            }
            trails.needsUpdate = true;
        }
    }
    function warm(position) {
        root.visible = aura.visible = true;
        root.traverse(o => {
            if (!o.isMesh && !o.isSprite) return;
            o.frustumCulled = false;
        });
        dust.forEach(m => m.position.copy(position));
    }
    function hide() { restoreLights(); root.visible = aura.visible = false; }
    return { garden, ready: garden.ready, draw, flicker, hide, warm, reward, restoreLights };
}
