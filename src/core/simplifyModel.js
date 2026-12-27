import { BufferAttribute } from 'three';
import { THIN } from './thinModels.js';

/** The scene of a loaded file from the list in `thinModels.js`. The build has already thinned out its own copy. */
export async function thinScene(gltf, name) {
    return gltf.asset?.extras?.thin ? gltf.scene : simplifyModel(gltf.scene, THIN[name]);
}

/**
 * Thin out dense meshes once after loading. Seams and silhouettes are kept as long as the
 * surface moves by less than `error`, which is a share of the model's size.
 */
export async function simplifyModel(root, { keep = 0.25, error = 0.01, normals = 0 } = {}) {
    try {
        const { MeshoptSimplifier } = await import('three/addons/libs/meshopt_simplifier.module.js');
        await MeshoptSimplifier.ready;
        const done = new Set();
        root.traverse((mesh) => {
            const geometry = mesh.geometry;
            if (!mesh.isMesh || !geometry.index || done.has(geometry)) return;
            done.add(geometry);
            // Exported models often pack all attributes into one buffer, so read them out one by one.
            const plain = {};
            for (const [name, source] of Object.entries(geometry.attributes)) {
                const size = source.itemSize, array = new source.array.constructor(source.count * size);
                for (let i = 0; i < source.count; i++) {
                    if (source.isInterleavedBufferAttribute) {
                        const from = i * source.data.stride + source.offset;
                        for (let k = 0; k < size; k++) array[i * size + k] = source.array[from + k];
                    } else for (let k = 0; k < size; k++) array[i * size + k] = source.array[i * size + k];
                }
                plain[name] = array;
            }
            const target = Math.floor(geometry.index.count * keep / 3) * 3;
            const full = new Uint32Array(geometry.index.array), points = new Float32Array(plain.position);
            // Weighing the normals keeps thin curved parts such as petals from turning boxy.
            const [index] = normals && plain.normal
                ? MeshoptSimplifier.simplifyWithAttributes(full, points, 3, new Float32Array(plain.normal), 3,
                    [normals, normals, normals], null, target, error)
                : MeshoptSimplifier.simplify(full, points, 3, target, error);
            // Drop the vertices nothing uses any more.
            const [remap, count] = MeshoptSimplifier.compactMesh(index);
            for (const [name, source] of Object.entries(geometry.attributes)) {
                const size = source.itemSize, array = new source.array.constructor(count * size);
                for (let i = 0; i < source.count; i++) {
                    if (remap[i] === 0xffffffff) continue;
                    for (let k = 0; k < size; k++) array[remap[i] * size + k] = plain[name][i * size + k];
                }
                geometry.setAttribute(name, new BufferAttribute(array, size, source.normalized));
            }
            geometry.setIndex(new BufferAttribute(count < 65536 ? new Uint16Array(index) : index, 1));
        });
    } catch (error) {
        // The full model still works, only slower.
        console.warn('Model was not simplified:', error);
    }
    return root;
}
