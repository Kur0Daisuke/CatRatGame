import { sampleTerrainHeight } from '../core/collision.js';
import { setPropBounds } from '../game/gardenContact.js';
import { scatterProps } from './harvester.js';
import { textured } from './surfaces.js';
import * as T from 'three';
import { ModelLoader } from '../core/modelLoader.js';

// Mineral grain and broad patches of weathering. Generated once at load time.
function patina(color, stone = false) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(256, 256);
    for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
            const u = x * Math.PI / 128, v = y * Math.PI / 128;
            const grain = (Math.random() - 0.5) * (stone ? 72 : 38);
            const stain = 14 * Math.sin(4*u + 2*Math.sin(v)) * Math.cos(3*v + Math.sin(7*u));
            const rings = stone ? 0 : 6 * Math.sin(v * 44);
            const value = 214 + grain + stain + rings;
            const i = 4 * (256*y + x);
            pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = value;
            pixels.data[i+3] = 255;
        }
    }
    ctx.putImageData(pixels, 0, 0);
    const texture = new T.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(3, 2);
    return new T.MeshStandardMaterial({ color, roughness: 0.94, map: texture, bumpMap: texture, bumpScale: 0.003 });
}

function turned(profile, material) {
    return new T.Mesh(new T.LatheGeometry(profile.map(([r,y]) => new T.Vector2(r,y)), 48), material);
}

function planter(parent) {
    const clay = patina(0xb87553);
    const pot = turned([[0,0],[0.125,0],[0.134,0.009],[0.173,0.205],[0.18,0.21],
        [0.19,0.213],[0.195,0.221],[0.195,0.253],[0.19,0.261],[0.174,0.261],
        [0.167,0.255],[0.163,0.213],[0,0.21]], clay);
    const soil = turned([[0.166,0.225],[0.14,0.232],[0,0.235]], patina(0x49352a, true));
    pot.name = 'clay-pot';
    parent.add(pot, soil);

    // Fold each blade along the midrib and let the outer leaves droop.
    const vertices = [], colors = [], indices = [];
    for (let i = 0; i < 21; i++) {
        const a = 2.4*i, s = Math.sin(a), c = Math.cos(a);
        const outer = i / 20, reach = 0.08 + outer*0.18;
        const h = 0.24 - 0.08*outer + Math.sin(i*3.7)*0.025;
        const tint = new T.Color([0x697c43,0x465d32,0x7f894d,0x566c35][i % 4]);
        for (let j = 0; j <= 9; j++) {
            const t = j/9, radius = 0.055*outer + reach*t*t;
            const width = 0.037*Math.pow(Math.sin(t*Math.PI),0.72);
            const y = 0.228 + h * Math.sin(t * (1.3 + outer*1.4));
            for (let k = -1; k <= 1; k++) {
                const n = vertices.length/3;
                vertices.push(c*radius - s*width*k, y - Math.abs(k)*width*0.33, s*radius + c*width*k);
                const light = (0.45 + t*0.55) * (k ? 0.87 : 1.12);
                colors.push(tint.r*light,tint.g*light,tint.b*light);
                if (j && k > -1) indices.push(n-4,n-3,n, n-4,n,n-1);
            }
        }
    }
    const leaves = new T.BufferGeometry();
    leaves.setAttribute('position', new T.Float32BufferAttribute(vertices,3));
    leaves.setAttribute('color', new T.Float32BufferAttribute(colors,3));
    leaves.setIndex(indices);
    leaves.computeVertexNormals();
    parent.add(new T.Mesh(leaves, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: T.DoubleSide })));
}

function stoneCat(parent, model) {
    // Copy just the body into local coordinates, leaving hats, coat and live pose alone.
    let body;
    model.traverse(child => { if (!body && child.isMesh) body = child; });
    const geometry = body.geometry.clone();
    // The GLB's morph offsets are in mesh space. A static cast only needs the
    // neutral pose, otherwise those offsets inflate the bounds after baking.
    geometry.morphAttributes = {};
    const matrix = new T.Matrix4();
    for (let node = body; node !== model; node = node.parent) {
        node.updateMatrix();
        matrix.premultiply(node.matrix);
    }
    geometry.applyMatrix4(matrix);
    geometry.computeBoundingBox();
    geometry.center();
    const stone = patina(0xb3ac99, true);
    const cat = new T.Mesh(geometry, stone);
    cat.position.y = geometry.boundingBox.getSize(new T.Vector3()).y / 2 + 0.071;
    const plinth = turned([[0,0],[0.35,0],[0.365,0.012],[0.365,0.025],[0.345,0.033],
        [0.345,0.058],[0.36,0.062],[0.35,0.08],[0,0.08]], stone);
    plinth.scale.x = 0.53;
    parent.add(plinth, cat);
}

function fit(obj, limit) {
    const box = new T.Box3().setFromObject(obj,true);
    const size = box.getSize(new T.Vector3());
    const scale = limit / Math.max(size.x,size.y,size.z);
    const center = box.getCenter(new T.Vector3()).setY(box.min.y);
    obj.scale.multiplyScalar(scale);
    obj.position.addScaledVector(center,-scale);
    obj.traverse(m => {
        if (m.isMesh) m.castShadow = m.receiveShadow = true;
    });
}

export async function prepareProps(props, player, catLength) {
    const models = props.map(parent => {
        const model = new T.Group();
        parent.add(model);
        return model;
    });
    const rock = textured('rock',0xcdbda7,.03);
    planter(models[1]);
    await Promise.all([
        new ModelLoader().loadAsync('/models/stone.glb').then(({scene}) => {
            scene.traverse(part => { if (part.isMesh) part.material = rock; });
            models[0].add(scene);
        })
            .catch(() => models[0].add(new T.Mesh(new T.DodecahedronGeometry(1,1), rock))),
        player.ready.then(() => stoneCat(models[2], player.catModel)).catch(error => {
            console.warn('Could not cast the garden cat', error);
            planter(models[2]);
        })
    ]);
    const ratios = [0.84,0.72,0.94];
    models.forEach((model,i) => fit(model,catLength*ratios[i]));
}

// Bake each model's local transform into the instance matrix. Even a yard full
// of stones shares one geometry and one draw call for the rock mesh.
export function createGardenProps(scene, player, catLength) {
    const templates = Array.from({ length: 3 }, () => new T.Group());
    const batches = templates.map(() => []);
    const bounds = [];
    const pose = new T.Object3D(), matrix = new T.Matrix4();
    const root = new T.Group();
    root.name = 'Garden props';
    scene.add(root);
    let props = [], lifted = null;
    const ready = prepareProps(templates, player, catLength).then(() => {
        templates.forEach((model, kind) => {
            model.updateMatrixWorld(true);
            if (kind !== 2) {
                const solid = kind === 1 ? model.getObjectByName('clay-pot') : model;
                const size = new T.Box3().setFromObject(solid, true).getSize(new T.Vector3());
                bounds[kind] = { radius: (size.x + size.z) / 4, height: size.y };
            }
            model.traverse(part => {
                if (!part.isMesh) return;
                const batch = new T.InstancedMesh(part.geometry, part.material, 64);
                batch.count = 0;
                batch.castShadow = batch.receiveShadow = true;
                batches[kind].push({ batch, local: part.matrixWorld.clone() });
                root.add(batch);
            });
        });
        reset();
    });
    function setPose(p, ship, u = 0) {
        p.lifting = !!ship;
        pose.position.set(p.x,p.y,p.z);
        if (ship) {
            pose.position.lerp(ship,u);
            pose.position.y -= u*0.6;
        }
        pose.rotation.set(u*0.65, p.yaw + u*1.2, u*0.48);
        pose.scale.set(p.size,p.size*p.stretch,p.size);
        pose.updateMatrix();
        for (const {batch,local} of batches[p.kind]) {
            if (p.used) matrix.makeScale(0,0,0);
            else matrix.multiplyMatrices(pose.matrix,local);
            batch.setMatrixAt(p.slot,matrix);
            batch.instanceMatrix.needsUpdate = true;
            batch.boundingSphere = null;
        }
    }
    function reset() {
        lifted = null;
        const counts = [0,0,0];
        for (const p of props) {
            setPropBounds(p, bounds[p.kind]);
            p.slot = counts[p.kind]++;
            p.used = false;
            p.y = sampleTerrainHeight(p.x,p.z) - p.sink;
            setPose(p);
        }
        batches.forEach((list,i) => list.forEach(({batch}) => { batch.count = counts[i]; }));
    }
    function update(boss, ship) {
        if (lifted && boss?.state !== 'lift') {
            setPose(lifted);
            lifted = null;
        }
        if (boss?.state === 'lift') {
            lifted = boss.prop;
            setPose(lifted,ship,(boss.elapsed / 1.2)**2);
        }
    }
    return { ready, reset, update, get props() { return props; },
        layout(world) { props = scatterProps(world); reset(); }
    };
}
