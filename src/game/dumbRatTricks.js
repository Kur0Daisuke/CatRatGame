import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { applyTerrainPose, clampPositionToArena, sampleTerrainHeight } from '../core/collision.js';
import { gameSfx } from '../systems/gameSfx.js';
import { rollDumbTrick } from './dumbTrickChance.js';
import { ratNight } from './ratNight.js';

const PINE_LIFE = 10;
const VANISH_DELAY = 0.42;
const FLASH_FUSE = 0.32;
const PINE_LINES = ['You pinned a cone.', 'Blink.', 'Pine cone. Classic.'];
const FLASH_LINES = ['Light!', 'Look away.', 'Wizard trick.'];

function pick(pool) {
    return pool[Math.floor(Math.random() * pool.length)];
}

function fitTemplate(root, height) {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const h = Math.max(size.y, 0.001);
    root.scale.multiplyScalar(height / h);
    root.updateMatrixWorld(true);
    const grounded = new THREE.Box3().setFromObject(root);
    root.position.y -= grounded.min.y;
    root.traverse((child) => {
        if (!child.isMesh) return;
        child.castShadow = true;
        child.receiveShadow = true;
    });
    return root;
}

function releasePin(rat) {
    rat.isPinned = false;
    rat.isFlipping = false;
    rat.flipProgress = 0;
    rat.isEscaping = false;
    rat.ratContainer.scale.set(1, 1, 1);
    if (rat.ratModel) {
        rat.ratModel.rotation.x = 0;
        rat.ratModel.position.y = 0.1;
        rat.ratModel.visible = true;
    }
    rat.hideChat?.();
}

/**
 * Wizard tricks for dumb rats. They only fire after a successful catch check,
 * and they replace the catch: the rat is not eaten.
 */
export function createDumbRatTricks({ scene, player, catVfx, trees = [], music = null }) {
    const jobs = [];
    const cones = [];
    const grenades = [];
    const held = new Set();
    let pineTemplate = null;
    let flashTemplate = null;

    const wash = document.createElement('div');
    wash.className = 'flashbang-wash';
    wash.setAttribute('aria-hidden', 'true');
    document.body.appendChild(wash);

    const loader = new GLTFLoader();
    loader.loadAsync('/models/pine_cone.glb').then((gltf) => {
        pineTemplate = fitTemplate(gltf.scene, 0.26);
    }).catch((error) => console.error('Could not load pine cone:', error));
    loader.loadAsync('/models/flashbang.glb').then((gltf) => {
        flashTemplate = fitTemplate(gltf.scene, 0.16);
    }).catch((error) => console.error('Could not load flashbang:', error));

    function later(delay, fn) {
        jobs.push({ delay, fn });
    }

    function smokeAt(x, z) {
        const y = sampleTerrainHeight(x, z);
        catVfx?.spawnLandingSmoke?.(new THREE.Vector3(x, y, z));
    }

    function spotNearCat() {
        const cat = player.container.position;
        const spot = new THREE.Vector3();
        for (let attempt = 0; attempt < 14; attempt++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 2.35 + Math.random() * 2.35;
            spot.set(cat.x + Math.cos(angle) * dist, 0, cat.z + Math.sin(angle) * dist);
            clampPositionToArena(spot);
            let blocked = false;
            for (const tree of trees) {
                if (Math.hypot(spot.x - tree.x, spot.z - tree.z) < (tree.trunkRadius || 0.45) + 0.85) {
                    blocked = true;
                    break;
                }
            }
            if (!blocked && Math.hypot(spot.x - cat.x, spot.z - cat.z) > 1.6) return spot.clone();
        }
        spot.set(cat.x + 2.8, 0, cat.z);
        clampPositionToArena(spot);
        return spot;
    }

    function parkCollision(rat) {
        if (!rat.collisionSphere || !rat.ratContainer) return;
        rat.collisionSphere.center.set(rat.ratContainer.position.x, 80, rat.ratContainer.position.z);
    }

    function holdRat(rat) {
        releasePin(rat);
        rat.wizardHold = 30;
        held.add(rat);
        parkCollision(rat);
    }

    function dropCone(x, z) {
        if (!pineTemplate) return;
        const group = new THREE.Group();
        const spinner = new THREE.Group();
        spinner.add(pineTemplate.clone(true));
        group.add(spinner);
        group.position.set(x, 0, z);
        applyTerrainPose(group, Math.random() * Math.PI * 2, 0);
        scene.add(group);
        cones.push({ group, spinner, life: PINE_LIFE });
    }

    function fleeWithLine(rat, line) {
        const previous = rat.panicTopic;
        rat.panicTopic = line;
        rat.beginFlee(player.container.position.clone(), 'panic');
        rat.panicTopic = previous;
    }

    function revealRat(rat, spot, line) {
        if (!rat?.ratContainer || rat.isConsumed) return;
        held.delete(rat);
        rat.wizardHold = 0;
        rat.ratContainer.visible = true;
        rat.ratContainer.position.set(spot.x, 0, spot.z);
        const cat = player.container.position;
        rat.headingYaw = Math.atan2(spot.x - cat.x, spot.z - cat.z);
        applyTerrainPose(rat.ratContainer, rat.headingYaw, 0);
        smokeAt(spot.x, spot.z);
        gameSfx.playTeleport();
        fleeWithLine(rat, line);
    }

    function playPine(rat) {
        const from = rat.ratContainer.position;
        const x = from.x;
        const z = from.z;
        holdRat(rat);
        rat.ratContainer.visible = false;
        smokeAt(x, z);
        gameSfx.playTeleport();
        dropCone(x, z);
        const line = pick(PINE_LINES);
        later(VANISH_DELAY, () => revealRat(rat, spotNearCat(), line));
    }

    function throwFlash(rat) {
        const from = rat.ratContainer.position.clone();
        from.y = sampleTerrainHeight(from.x, from.z) + 0.32;
        const cat = player.container.position;
        const to = new THREE.Vector3(
            THREE.MathUtils.lerp(from.x, cat.x, 0.72),
            sampleTerrainHeight(cat.x, cat.z) + 0.12,
            THREE.MathUtils.lerp(from.z, cat.z, 0.72)
        );
        holdRat(rat);

        let mesh = null;
        if (flashTemplate) {
            const group = new THREE.Group();
            group.add(flashTemplate.clone(true));
            group.position.copy(from);
            scene.add(group);
            mesh = group;
        }
        grenades.push({
            mesh,
            from,
            to,
            life: 0,
            duration: 0.62,
            popped: false
        });
        const line = pick(FLASH_LINES);
        later(FLASH_FUSE, () => {
            if (!rat?.ratContainer || rat.isConsumed) return;
            held.delete(rat);
            rat.wizardHold = 0;
            rat.ratContainer.visible = true;
            fleeWithLine(rat, line);
        });
    }

    function popFlash() {
        wash.classList.remove('is-hot');
        void wash.offsetWidth;
        wash.classList.add('is-hot');
        gameSfx.playFlashbang();
        music?.muffle?.(3.6);
        player.confuseTimer = Math.max(player.confuseTimer || 0, 2.3);
        player.confuseStrength = Math.max(player.confuseStrength || 0, 1);
    }

    function restoreHeld() {
        for (const rat of held) {
            if (!rat?.ratContainer) continue;
            rat.wizardHold = 0;
            rat.ratContainer.visible = true;
            releasePin(rat);
        }
        held.clear();
    }

    return {
        /**
         * @returns {'pine' | 'flash' | null}
         */
        tryCounter(rat, ratsCaught) {
            if (!rat || rat.kind !== 'dumb' || rat.isConsumed) return null;
            const trick = rollDumbTrick(ratsCaught, Math.random, 25, ratNight());
            if (trick === 'pine') playPine(rat);
            else if (trick === 'flash') throwFlash(rat);
            return trick;
        },

        update(delta) {
            for (let i = jobs.length - 1; i >= 0; i--) {
                jobs[i].delay -= delta;
                if (jobs[i].delay > 0) continue;
                const fn = jobs[i].fn;
                jobs.splice(i, 1);
                fn();
            }

            for (let i = cones.length - 1; i >= 0; i--) {
                const cone = cones[i];
                cone.life -= delta;
                cone.spinner.rotation.y += delta * 1.3;
                if (cone.life < 0.7) {
                    cone.group.scale.setScalar(Math.max(0.04, cone.life / 0.7));
                }
                if (cone.life <= 0) {
                    scene.remove(cone.group);
                    cones.splice(i, 1);
                }
            }

            for (let i = grenades.length - 1; i >= 0; i--) {
                const grenade = grenades[i];
                grenade.life += delta;
                const t = Math.min(1, grenade.life / grenade.duration);
                const arc = Math.sin(t * Math.PI) * 0.95;
                if (grenade.mesh && t < 1) {
                    grenade.mesh.position.lerpVectors(grenade.from, grenade.to, t);
                    grenade.mesh.position.y += arc;
                    grenade.mesh.rotation.x += delta * 9;
                    grenade.mesh.rotation.z += delta * 6;
                }
                if (!grenade.popped && grenade.life >= FLASH_FUSE) {
                    grenade.popped = true;
                    popFlash();
                }
                if (grenade.life >= 2.2) {
                    if (grenade.mesh) scene.remove(grenade.mesh);
                    grenades.splice(i, 1);
                }
            }
        },

        clear() {
            jobs.length = 0;
            restoreHeld();
            for (const cone of cones) scene.remove(cone.group);
            cones.length = 0;
            for (const grenade of grenades) {
                if (grenade.mesh) scene.remove(grenade.mesh);
            }
            grenades.length = 0;
            wash.classList.remove('is-hot');
        }
    };
}
