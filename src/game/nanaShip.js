import * as T from 'three';
import {ModelLoader} from '../core/modelLoader.js';
import {shaft} from './collectorShip.js';
import {ball,lamp,metals,slab} from './warMetal.js';
import {canvas} from './kingdomKit.js';

// Nana, for the night of the invasion. It is the ship from the yard, but one that can be held in the hand: it tilts, it smokes,
// somebody can sit on its back, and it can be in another scene than the lawn.

const {sin,cos,PI} = Math;
let model = null;
const fetchShip = () => model ??= new ModelLoader().loadAsync('/models/ufov2.glb').then(({scene}) => {
    scene.traverse(o => { if (!o.isMesh) return; if (/lightbeam/i.test(o.name+' '+(o.material?.name ?? ''))) { o.visible = false; return; } o.castShadow = true; for (const m of [o.material].flat()) { m.fog = false; if (m.emissive) { m.emissive.setHex(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = .22; } } }); return scene;
});
export const mist = (() => { let map = null; return () => map ??= canvas(128,128,c => { const g = c.createRadialGradient(64,64,2,64,64,62); g.addColorStop(0,'rgba(255,255,255,.9)'); g.addColorStop(.4,'rgba(255,255,255,.35)'); g.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0,0,128,128); }); })();

/** `wide` is how many metres she measures from side to side. Her middle is the origin. */
export function nanaShip(wide = 2.9) {
    const root = new T.Group(),body = new T.Group(),M = metals(); root.add(body); root.rotation.order = 'YXZ'; const api = {root,body,top:.35,ready:null,draw};
    api.ready = fetchShip().then(scene => {
        const ship = scene.clone(),box = new T.Box3(),part = new T.Box3(); ship.updateMatrixWorld(true); ship.traverse(o => { if (o.isMesh && o.visible) box.union(part.setFromObject(o)); });
        const size = box.getSize(new T.Vector3()),mid = box.getCenter(new T.Vector3()),k = wide/Math.max(size.x,size.z); ship.position.sub(mid).multiplyScalar(k); ship.scale.multiplyScalar(k); body.add(ship); api.top = size.y*k/2;
    }).catch(error => console.error('Could not load Nana',error));
    // What she has been through: plates over old holes, each one a little crooked.
    for (const [a,r,y,w,t] of [[.5,.74,.1,.34,.3],[2.3,.8,.06,.28,-.5],[4.1,.7,.12,.3,.9]]) { const p = new T.Mesh(slab(w,.03,w*.8,.01),M.copper); p.position.set(sin(a)*r*wide/2,y*wide/2.9,cos(a)*r*wide/2); p.rotation.set(.42*cos(a),t,-.42*sin(a)); body.add(p); }
    const belly = new T.Mesh(ball(.3),lamp(0xbffff0)); belly.scale.set(wide*.5,.18,wide*.5); belly.position.y = -.12*wide; body.add(belly);
    const glow = new T.Sprite(new T.SpriteMaterial({map:mist(),color:0x7dffd6,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false})); glow.position.y = -.2*wide; glow.scale.setScalar(wide*1.1); body.add(glow);
    const beam = shaft(.4,1.5,1,0xbaffe6,.5); beam.position.y = -.12*wide; root.add(beam); beam.visible = false;
    const puffs = Array.from({length:9},() => { const o = new T.Sprite(new T.SpriteMaterial({map:mist(),color:0x2e2b30,transparent:true,depthWrite:false,fog:false})); o.visible = false; root.add(o); return o; });
    /** `beam` is its length or 0, `hurt` from 0 to 1 how much she smokes and trembles, `spin` how fast she turns. */
    function draw(time,{beam:long = 0,hurt = 0,spin = .25,hum = 1} = {}) {
        body.rotation.y = time*spin; body.position.set(.03*hurt*sin(time*47),.03*sin(time*2.3)+.03*hurt*sin(time*53),0); beam.visible = long > 0; beam.scale.y = Math.max(.01,long); beam.material.opacity = .42+.1*sin(time*15);
        glow.material.opacity = (.34+.12*sin(time*3.1))*hum*(hurt > .6 && sin(time*31) > .2 ? .3 : 1); belly.material.color.setHex(0xbffff0).multiplyScalar(.35+.65*hum*(hurt > .6 && sin(time*31) > .2 ? .2 : 1));
        puffs.forEach((o,i) => { const v = (time*.8+i/puffs.length)%1; o.visible = hurt > 0; o.position.set(.5*sin(i*2.4)+v*.3,.2+v*1.6,.5*cos(i*2.4)+v*1.1); o.scale.setScalar(.5+1.6*v); o.material.opacity = .6*hurt*sin(v*PI); });
    }
    draw(0); return api;
}
