import * as T from 'three';
import {sampleTerrainHeight as floor} from '../core/collision.js';
import {textured} from '../systems/surfaces.js';
import {hatModels} from './hatModels.js';
import {slab} from './warMetal.js';
import {t} from '../i18n/index.js';

/** What the rats put up beside the house in the night after the invasion: the cat, in stone, with a crown that is real. */
export function protectorStatue(scene,player,site) {
    const root = new T.Group(),stone = textured('rock',0xc9c2b2),dark = textured('rock',0x8f887a),at = site.localToWorld(new T.Vector3(-4.3,0,2.6)),top = .74; scene.add(root); root.position.set(at.x,floor(at.x,at.z)-.05,at.z); root.rotation.y = site.rotation.y+.35;
    for (const [w,h,d,y,m] of [[1.15,.2,1.35,.1,dark],[.92,.44,1.1,.42,stone],[1.04,.1,1.22,.69,dark]]) { const o = new T.Mesh(slab(w,h,d,.03),m); o.position.y = y; o.castShadow = o.receiveShadow = true; root.add(o); }
    const cat = player.catModel?.clone(true); if (cat) { const hats = []; cat.traverse(o => { if (o.name === 'cat-hat') hats.push(o); }); for (const o of hats) o.removeFromParent(); cat.traverse(o => { if (o.isMesh) { o.material = stone; o.castShadow = true; } }); cat.position.set(0,top,0); cat.rotation.set(0,0,0); root.add(cat); }
    const crown = hatModels.protector(); crown.scale.setScalar(.19); crown.position.set(0,top+.5,.27); crown.rotation.set(.1,0,.12); root.add(crown);
    // A brass plate. Somebody has polished it already.
    const c = document.createElement('canvas'); c.width = 512; c.height = 150; const x = c.getContext('2d'); x.fillStyle = '#b98a3a'; x.fillRect(0,0,512,150); x.strokeStyle = '#6d4a18'; x.lineWidth = 6; x.strokeRect(10,10,492,130); x.fillStyle = '#3a2408'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 30px Georgia,"Noto Sans Myanmar",serif';
    const words = t('inv.statue'),parts = words.includes(' ') ? words.split(' ') : [...words],lines = ['']; for (const w of parts) { const next = lines.at(-1)+(lines.at(-1) && words.includes(' ') ? ' ' : '')+w; if (x.measureText(next).width > 450 && lines.at(-1)) lines.push(w); else lines[lines.length-1] = next; } lines.slice(0,3).forEach((s,i,a) => x.fillText(s,256,75+(i-(a.length-1)/2)*40));
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const plate = new T.Mesh(new T.PlaneGeometry(.78,.23),new T.MeshStandardMaterial({map,metalness:.5,roughness:.45})); plate.position.set(0,.42,.556); root.add(plate);
    return {root,x:at.x,z:at.z};
}
