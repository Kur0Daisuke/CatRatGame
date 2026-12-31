import {visitorTemplate} from '../systems/zenPortal.js';
import {catCollar} from './catCollar.js';
import {bodyMesh,boundsInModel} from './catHats.js';

// Portal Cat wears the collar of the first Protector. The little crown that belongs into its mounting is missing. The torn
// portrait in the journal shows the same collar.

const gear = new Map();
/** A Portal Cat of one's own, with paws that can be moved. */
export async function portalCat(coat) {
    const model = (await visitorTemplate(coat)).clone(true); model.traverse(o => { if (o.isMesh) { o.geometry = o.geometry.clone(); o.castShadow = true; } });
    const mesh = bodyMesh(model); if (!mesh) return model;
    if (!gear.has(coat)) { const {box,toModel} = boundsInModel(model,mesh); gear.set(coat,catCollar(mesh,box,toModel,{protector:true})); }
    const own = gear.get(coat).clone(true); own.name = 'protector-collar'; mesh.add(own); return model;
}
