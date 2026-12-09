import * as THREE from 'three';
import { sampleTerrainHeight } from '../core/collision.js';
import { createSoftPointsMaterial } from './softParticleTexture.js';

const MAX_FLIES = 160;

function pushFly(flies, x, z, orbit, yLift) {
    if (flies.length >= MAX_FLIES) return;
    const ground = sampleTerrainHeight(x, z);
    flies.push({
        x,
        z,
        orbit,
        yLift,
        phase: Math.random() * Math.PI * 2,
        speed: 0.28 + Math.random() * 0.45,
        bob: 0.12 + Math.random() * 0.28,
        blink: Math.random() * Math.PI * 2
    });
}

function addCluster(flies, x, z, count, orbit, yLift) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const radius = orbit * (0.25 + Math.random() * 0.85);
        pushFly(flies, x + Math.cos(angle) * radius, z + Math.sin(angle) * radius, orbit, yLift + Math.random() * 0.7);
    }
}

export function createFireflies({ scene, puddles = [], trees = [] }) {
    const flies = [];
    for (const puddle of puddles) {
        addCluster(flies, puddle.x, puddle.z, 3 + Math.floor(Math.random() * 3), puddle.radius + 0.8, 0.35);
    }

    const positions = new Float32Array(MAX_FLIES * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = createSoftPointsMaterial({
        color: new THREE.Color(0xd8ff8a),
        size: 0.22,
        opacity: 0,
        blending: THREE.AdditiveBlending
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.visible = false;
    scene.add(points);

    const lights = [];
    function addLight(x, z) {
        if (lights.length >= 12) return;
        const light = new THREE.PointLight(0xc6f56a, 0, 6.5, 2);
        const ground = sampleTerrainHeight(x, z);
        light.position.set(x, ground + 0.8, z);
        light.visible = false;
        scene.add(light);
        lights.push({ light, x, z, phase: Math.random() * Math.PI * 2 });
    }

    for (let i = 0; i < puddles.length; i += 3) addLight(puddles[i].x, puddles[i].z);

    let seededTrees = false;
    let glow = 0;

    function seedTrees() {
        if (seededTrees || !trees.length) return;
        seededTrees = true;
        for (const tree of trees) {
            addCluster(flies, tree.x, tree.z, 2 + Math.floor(Math.random() * 3), 1.7, 0.9);
            addLight(tree.x + 0.4, tree.z - 0.3);
        }
    }

    function update(delta, night = 0) {
        seedTrees();
        const target = Math.min(1, Math.max(0, night));
        glow += (target - glow) * (1 - Math.exp(-1.4 * delta));
        const show = glow > 0.03 && flies.length > 0;
        points.visible = show;
        material.opacity = glow * 0.9;
        if (!show && glow < 0.02) {
            for (const entry of lights) entry.light.visible = false;
            return;
        }

        const attr = geometry.getAttribute('position');
        const time = performance.now() * 0.001;
        for (let i = 0; i < flies.length; i++) {
            const fly = flies[i];
            const angle = fly.phase + time * fly.speed;
            const x = fly.x + Math.cos(angle) * fly.orbit * 0.35;
            const z = fly.z + Math.sin(angle * 0.85) * fly.orbit * 0.35;
            const ground = sampleTerrainHeight(x, z);
            const blink = 0.45 + Math.sin(time * 3.2 + fly.blink) * 0.55;
            const y = ground + fly.yLift + Math.sin(time * 1.7 + fly.phase) * fly.bob;
            attr.setXYZ(i, x, blink > 0.2 ? y : y - 4, z);
        }
        attr.needsUpdate = true;
        geometry.setDrawRange(0, flies.length);

        for (const entry of lights) {
            const flicker = 0.35 + Math.sin(time * 2.4 + entry.phase) * 0.15 + Math.sin(time * 5.1 + entry.phase) * 0.08;
            entry.light.intensity = Math.max(0, flicker) * glow * 1.15;
            entry.light.visible = entry.light.intensity > 0.02;
        }
    }

    return { update };
}
