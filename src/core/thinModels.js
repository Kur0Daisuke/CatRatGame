/**
 * Downloads with far more triangles than their size on screen can show, and how far each one is thinned out.
 * `npm run build` does it once and for all. In development it happens after loading.
 */
export const THIN = {
    // 110,000 triangles is a film dog. A quarter still looks the same in the yard.
    'shiba_inu.glb': { keep: 0.24, error: 0.004 },
    // One patch has 12,000.
    'purple_flower_patch.glb': { keep: 0.2, error: 0.1, normals: 0.3 },
    // 34,000 for something the size of a mouse.
    'pine_cone.glb': { keep: 0.12, error: 0.05, normals: 0.2 }
};
