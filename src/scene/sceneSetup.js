import * as THREE from 'three';
import { adaptiveResolution } from '../core/adaptiveResolution.js';
import { graphics, shadowRes } from '../core/graphics.js';
import { createFilmFrame } from '../ui/filmFrame.js';
import { createMoon, createSun } from '../world/skyBodies.js';

export function setupScene() {
    const scene = new THREE.Scene();
    
    scene.background = new THREE.Color(0xa8d2ec);
    scene.fog = new THREE.Fog(0xf4d9ad, 60, 200);

    const sunDirection = new THREE.Vector3(30, 27, 18).normalize();
    // The light comes from high up, but the sun itself hangs low enough to be seen over the farm.
    const sun = createSun(), moon = createMoon();
    const sunSpot = new THREE.Vector3(30, 6.1, 18).setLength(340);
    sun.position.copy(sunSpot);
    scene.add(sun, moon);

    const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 3.4, 5.6);

    // Phones smooth edges inside their tiles, so it costs them little and hides much of the lower resolution.
    const renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true, powerPreference: 'high-performance' });
    // On the automatic level slower devices settle on a slightly softer picture instead of a stutter.
    let pace = null;
    function applyResolution() {
        const { ratio, floor } = graphics.plan;
        renderer.setPixelRatio(ratio);
        pace = floor < ratio ? adaptiveResolution(ratio, (next) => renderer.setPixelRatio(next), { low: floor }) : null;
    }
    applyResolution();
    const resolution = { frame(dt) { pace?.frame(dt); } };
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    document.body.appendChild(renderer.domElement);

    const skyFill = new THREE.HemisphereLight(0xfff0d8, 0x7ec850, 1.35);
    scene.add(skyFill);

    const sunLight = new THREE.DirectionalLight(0xffdc9a, 3.9);
    sunLight.position.copy(sunDirection.clone().multiplyScalar(80));
    sunLight.target.position.set(0, 0, 0);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.setScalar(shadowRes(2048));
    graphics.onChange(() => {
        applyResolution();
        sunLight.shadow.mapSize.setScalar(shadowRes(2048));
        sunLight.shadow.map?.dispose();
        sunLight.shadow.map = null;
    });
    sunLight.shadow.camera.left = -40;
    sunLight.shadow.camera.right = 40;
    sunLight.shadow.camera.top = 40;
    sunLight.shadow.camera.bottom = -40;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 90;
    sunLight.shadow.bias = -0.0003;
    sunLight.shadow.normalBias = 0.02;
    sunLight.shadow.radius = 2;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const fillLight = new THREE.DirectionalLight(0xffe6cf, 0.85);
    fillLight.position.set(-16, 10, -12);
    scene.add(fillLight);

    const filmFrame = createFilmFrame(camera);
    function resizeRenderer() {
        const width = Math.round(window.visualViewport?.width || window.innerWidth);
        const height = Math.round(window.visualViewport?.height || window.innerHeight);
        document.documentElement.style.height = `${height}px`;
        document.body.style.height = `${height}px`;
        filmFrame.resize(width, height);
        renderer.setSize(width, height, false);
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
    }

    resizeRenderer();
    window.addEventListener('resize', resizeRenderer);
    window.visualViewport?.addEventListener('resize', resizeRenderer);
    window.visualViewport?.addEventListener('scroll', resizeRenderer);

    return {
        scene,
        camera,
        renderer,
        resolution,
        filmFrame,
        sky: {
            sun,
            moon,
            sunSpot,
            sunLight,
            skyFill,
            fillLight,
            dayDirection: sunDirection.clone()
        }
    };
}
