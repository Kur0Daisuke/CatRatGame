import { textured, applyWoodGrain } from '../systems/surfaces.js';
import * as THREE from 'three';
import { FENCE_RADIUS } from '../core/worldBounds.js';
import { applyTerrainPose } from '../core/collision.js';

export function buildBorderFences(scene, terrain) {
    const group = new THREE.Group();
    group.name = 'border-fences';

    const postMat = textured('wood', 0xf1dbbf, .012);
    const railMat = textured('wood', 0xffefd8, .012);
    const segments = 72;
    const postGeo = new THREE.BoxGeometry(0.14, 1.05, 0.14);
    const railGeo = new THREE.BoxGeometry(0.08, 0.08, 1);

    const posts = new THREE.InstancedMesh(postGeo, postMat, segments);
    const rails = new THREE.InstancedMesh(railGeo, railMat, segments * 2);
    applyWoodGrain(posts, .14);
    applyWoodGrain(rails, .08, 2 * Math.PI * FENCE_RADIUS / segments, true);
    rails.receiveShadow = true;
    posts.castShadow = posts.receiveShadow = rails.castShadow = true;
    group.add(posts, rails);
    const post = new THREE.Object3D();
    const rail = new THREE.Object3D();
    const points = [];
    for (let i = 0; i <= segments; i++) {
        const t = (i / segments) * Math.PI * 2;
        const x = Math.cos(t) * FENCE_RADIUS;
        const z = Math.sin(t) * FENCE_RADIUS;
        const y = terrain.getHeightAt(x, z);
        points.push(new THREE.Vector3(x, y, z));

        if (i === segments) break; // Closing point shares the first post.
        post.position.set(x, y, z);
        applyTerrainPose(post, -t + Math.PI * 0.5, 0.525);
        post.updateMatrix();
        posts.setMatrixAt(i, post.matrix);
    }

    for (let i = 0; i < segments; i++) {
        const a = points[i];
        const b = points[i + 1];
        const mid = a.clone().add(b).multiplyScalar(0.5);
        const len = a.distanceTo(b);
        rail.scale.set(1, 1, len);
        rail.position.set(mid.x, a.y + 0.32, mid.z);
        rail.lookAt(b.x, rail.position.y, b.z);
        rail.updateMatrix();
        rails.setMatrixAt(i * 2, rail.matrix);
        rail.position.y = a.y + 0.72;
        rail.updateMatrix();
        rails.setMatrixAt(i * 2 + 1, rail.matrix);
    }

    scene.add(group);
    return group;
}
