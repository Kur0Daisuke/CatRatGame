import * as T from 'three';
import {ringLight} from './ringLight.js';
import {follow,worn} from './catFollow.js';
import {mergeParts} from '../core/mergeParts.js';

let kit = null;
const materials = () => kit ??= {
    gold:new T.MeshStandardMaterial({color:0xf2a71f,roughness:.34,metalness:.55,envMap:ringLight(),envMapIntensity:1.25}),
    seam:new T.MeshStandardMaterial({color:0xa8661a,roughness:.6}),
    leather:new T.MeshStandardMaterial({color:0x7c1820,roughness:.6}),
    lace:new T.MeshStandardMaterial({color:0xfbf1da,roughness:.85})
};

/** A golden boxing glove, cuff at the origin and knuckles down. The thumb sits on the inside. */
export function glove(side) {
    const g = new T.Group(), {gold,seam,leather,lace} = materials();
    const add = (geometry,material,x = 0,y = 0,z = 0) => { const m = new T.Mesh(geometry,material); m.position.set(x,y,z); m.castShadow = true; g.add(m); return m; };
    // The mitt: full over the knuckles, flat where the fingers fold in.
    const mitt = new T.SphereGeometry(1,26,20), p = mitt.attributes.position;
    for (let i=0;i<p.count;i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), full = .86+.2*T.MathUtils.smoothstep(-y,-.6,.55);
        p.setXYZ(i,x*.42*full,-.66+y*.47,(z < 0 ? z*.44 : z*.32)*full);
    }
    mitt.computeVertexNormals(); add(mitt,gold);
    const thumb = add(new T.CapsuleGeometry(.135,.27,6,14),gold,-side*.35,-.55,.13); thumb.rotation.set(-.12,0,side*-.2);
    const stitch = add(new T.TorusGeometry(.3,.013,6,26,Math.PI*.9),seam,-side*.27,-.56,.1); stitch.rotation.set(0,Math.PI/2+side*.35,-.9); stitch.scale.set(.75,1,1);
    const fold = add(new T.TorusGeometry(.3,.014,6,26,Math.PI*.8),seam,0,-.8,.12); fold.rotation.set(-.5,0,Math.PI*1.1);
    // Cuff with a rolled lip and its laces.
    add(new T.LatheGeometry([[.25,-.3],[.3,-.3],[.315,-.16],[.335,-.02],[.32,.02],[.27,.02]].map(([r,y]) => new T.Vector2(r,y)),26),leather);
    for (const [y,r] of [[-.285,.305],[.005,.32]]) add(new T.TorusGeometry(r,.032,8,28).rotateX(Math.PI/2),gold,0,y,0);
    for (let i=0;i<3;i++) for (const s of [-1,1]) { const m = add(new T.CapsuleGeometry(.014,.15,3,6),lace,0,-.07-i*.075,.325); m.rotation.z = Math.PI/2+s*.42; }
    mergeParts(g); for (const m of g.children) m.castShadow = true;
    return g;
}

let pair = null;
/** One glove on each front paw. */
export function catGloves(mesh) {
    pair ??= [1,-1].map(side => { const g = glove(side); g.scale.set(8.2,7.7,11.2); g.position.set(side > 0 ? 8.2 : -5.6,6.7,15.2); g.rotation.set(-.3,0,side*.04); return g; });
    return worn(...pair.map((template,i) => follow(mesh,template.clone(),new T.Box3(new T.Vector3(i ? -9 : 5,-2,11),new T.Vector3(i ? -2.5 : 11,8,20)))));
}
