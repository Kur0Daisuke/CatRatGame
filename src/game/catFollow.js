import * as T from 'three';

// The yard cat has no bones: walking, bowing and napping move its vertices. Anything worn below the
// neck watches the patch of fur it sits on and moves with it.
const SAMPLES = 28;

/** Holds `part` (drawn in the space of the body mesh) against the fur inside `box`. */
export function follow(mesh,part,box) {
    const found = [], at = new T.Vector3(); for (let i=0;i<mesh.geometry.attributes.position.count;i++) if (box.containsPoint(at.fromBufferAttribute(mesh.geometry.attributes.position,i))) found.push(i);
    const every = Math.max(1,Math.floor(found.length/SAMPLES)), list = found.filter((_,i) => i%every === 0), rest = list.map(i => new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,i)), home = new T.Vector3();
    for (const p of rest) home.addScaledVector(p,1/rest.length);
    const holder = new T.Group(), now = rest.map(() => new T.Vector3()), mid = new T.Vector3(); holder.position.copy(home); part.position.sub(home); holder.add(part);
    holder.userData.track = () => {
        if (!list.length) return;
        mid.set(0,0,0); list.forEach((i,k) => mid.addScaledVector(mesh.getVertexPosition(i,now[k]),1/list.length));
        // Legs and head only ever swing forward and back, so one angle is enough.
        let sin = 0, cos = 0; rest.forEach((r,k) => { const y = r.y-home.y, z = r.z-home.z, v = now[k].y-mid.y, w = now[k].z-mid.z; sin += y*w-z*v; cos += y*v+z*w; });
        holder.position.copy(mid); holder.rotation.x = Math.atan2(sin,cos);
    };
    return holder;
}
/** Gear that keeps up with the fur whenever the scene is drawn. */
export function worn(...holders) {
    const gear = new T.Group(); gear.name = 'cat-hat'; gear.userData.butt = true; gear.add(...holders);
    gear.updateMatrixWorld = function(force) { for (const h of holders) h.userData.track(); T.Object3D.prototype.updateMatrixWorld.call(this,force); };
    return gear;
}
