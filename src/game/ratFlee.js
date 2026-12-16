import * as THREE from 'three';

/** Share of flees that cut left and right instead of holding a straight line. */
export const FLEE_JUKE_CHANCE = 0.42;

/** Dumb rats only. A scared one sometimes takes off like the cat's lightning boost. */
export const DUMB_BOLT_CHANCE = 0.08;
export const DUMB_BOLT_MUL = 2.5;
export const DUMB_BOLT_SECONDS = 1.65;

const BOLT_LINES = ['Lightning!', 'Too fast!', 'Zip!'];

/**
 * @param {string} kind
 * @param {() => number} [rng]
 * @returns {{ juke: boolean, bolt: boolean }}
 */
export function rollFleeStyle(kind, rng = Math.random) {
    const juke = rng() < FLEE_JUKE_CHANCE;
    const bolt = kind === 'dumb' && rng() < DUMB_BOLT_CHANCE;
    return { juke, bolt };
}

export function fleeBoltLine(rng = Math.random) {
    return BOLT_LINES[Math.floor(rng() * BOLT_LINES.length)];
}

/**
 * Weave across a chosen escape heading. The heading still points away;
 * the sine term is the juke.
 * @param {number} awayX
 * @param {number} awayZ
 * @param {number} time
 * @param {boolean} juking
 */
export function jukedFleeDir(awayX, awayZ, time, juking) {
    if (!juking) return { x: awayX, z: awayZ };
    const side = Math.sin(time * 6.4) * 1.05;
    const x = awayX - awayZ * side;
    const z = awayZ + awayX * side;
    const len = Math.hypot(x, z) || 1;
    return { x: x / len, z: z / len };
}

/** Short lightning scraps, the same idea as the cat speed trail, sized for a rat. */
export function createFleeBolts(scene) {
    const bolts = [];

    function spawn(x, y, z, dirX, dirZ) {
        const count = 4;
        const positions = new Float32Array(count * 3);
        let px = x;
        let py = y + 0.08 + Math.random() * 0.1;
        let pz = z;
        for (let i = 0; i < count; i++) {
            positions[i * 3] = px;
            positions[i * 3 + 1] = py;
            positions[i * 3 + 2] = pz;
            px -= dirX * 0.07 + (Math.random() - 0.5) * 0.06;
            pz -= dirZ * 0.07 + (Math.random() - 0.5) * 0.06;
            py += (Math.random() - 0.45) * 0.08;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const material = new THREE.LineBasicMaterial({
            color: Math.random() < 0.35 ? 0xffffff : 0xbdf4ff,
            transparent: true,
            opacity: 0.9,
            depthWrite: false
        });
        const line = new THREE.Line(geometry, material);
        scene.add(line);
        bolts.push({ line, geometry, material, life: 0.16, maxLife: 0.16 });
    }

    function update(delta) {
        for (let i = bolts.length - 1; i >= 0; i--) {
            const bolt = bolts[i];
            bolt.life -= delta;
            bolt.material.opacity = Math.max(0, bolt.life / bolt.maxLife);
            if (bolt.life <= 0) {
                scene.remove(bolt.line);
                bolt.geometry.dispose();
                bolt.material.dispose();
                bolts.splice(i, 1);
            }
        }
    }

    function clear() {
        for (const bolt of bolts) {
            scene.remove(bolt.line);
            bolt.geometry.dispose();
            bolt.material.dispose();
        }
        bolts.length = 0;
    }

    return { spawn, update, clear };
}
