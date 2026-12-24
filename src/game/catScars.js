import {SRGBColorSpace,TextureLoader} from 'three';

/** Swap in the scarred coat. It is painted for the original cat's texture layout. */
export async function wearScars(model) {
    let body = null;
    model.traverse(child => { if (child.isMesh && child.material?.map) body ??= child; });
    if (!body) return;
    const map = await new TextureLoader().loadAsync('/cat-scarred.jpg');
    map.flipY = false;
    map.colorSpace = SRGBColorSpace;
    for (const key of ['wrapS','wrapT','anisotropy']) map[key] = body.material.map[key];
    body.material = body.material.clone();
    body.material.map = map;
}
