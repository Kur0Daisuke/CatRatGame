import * as THREE from 'three';

const REAL = 3;

/**
 * Every small light in the yard goes through here. A shader is compiled for an exact number of lights, so adding,
 * removing or hiding one makes the graphics card build every material again, and the picture stops while it does.
 * The scene therefore always holds the same few real lights. They stand in for whichever lamps matter most.
 */
export function createYardLamps(scene, real = REAL) {
    const lamps = [], lights = Array.from({ length: real }, () => {
        const light = new THREE.PointLight(0xffffff, 0);
        scene.add(light);
        return light;
    });
    const weight = new Map(), ranked = [];
    return {
        lights,
        /** A lamp is a plain PointLight that never enters the scene. Set its colour, brightness and position as usual. */
        add(color, distance, decay, intensity = 0) {
            const lamp = new THREE.PointLight(color, intensity, distance, decay);
            lamps.push(lamp);
            return lamp;
        },
        update(eye) {
            ranked.length = 0;
            for (const lamp of lamps) {
                if (!lamp.visible || lamp.intensity <= 0) continue;
                weight.set(lamp, lamp.intensity / Math.max(1, lamp.position.distanceToSquared(eye)));
                ranked.push(lamp);
            }
            if (ranked.length > real) ranked.sort((a, b) => weight.get(b) - weight.get(a));
            lights.forEach((light, i) => {
                const lamp = ranked[i];
                light.intensity = lamp?.intensity ?? 0;
                if (!lamp) return;
                light.color.copy(lamp.color);
                light.distance = lamp.distance; light.decay = lamp.decay;
                light.position.copy(lamp.position);
                light.updateMatrixWorld();
            });
        }
    };
}

/** The lamps of this scene. The first caller creates them. */
export const yardLamps = (scene) => scene.userData.lamps ??= createYardLamps(scene);
