import * as T from 'three';
import {PERFECT_WINDOW} from './fightRules.js';
import {canvas} from './kingdomKit.js';

// The signs of the Fight Club for a fight somewhere else: the mark above the opponent, the ring that closes on the cat, the
// circle of a sweep, the wave of a slam, and the light under somebody who is open.

const glow = (color,opacity = 1) => new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3});
const flat = g => g.rotateX(-Math.PI/2);

/** The exclamation mark over somebody who is about to strike. White, so that every use can give it a colour. */
let mark0 = null;
export const warnSign = () => mark0 ??= canvas(128,128,c => { c.font = '900 118px Oswald,Impact,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 16; c.strokeStyle = '#1a0c08'; c.lineJoin = 'round'; c.strokeText('!',64,68); c.fillStyle = '#fff'; c.fillText('!',64,68); });

export function createFightMarks(scene) {
    const add = (g,m,order = 6) => { const o = new T.Mesh(g,m); o.visible = false; o.renderOrder = order; scene.add(o); return o; };
    const sign = warnSign();
    const mark = new T.Sprite(new T.SpriteMaterial({map:sign,depthTest:false,transparent:true})); mark.renderOrder = 20; mark.visible = false; scene.add(mark);
    const timer = add(flat(new T.RingGeometry(.93,1,64)),glow(0xffffff)), halo = add(flat(new T.RingGeometry(.9,1,56)),glow(0x9dff8a,.7)), area = add(flat(new T.CircleGeometry(1,56)),glow(0xff4a30,.22)), rim = add(flat(new T.RingGeometry(.965,1,64)),glow(0xff7a52,.8)), wave = add(flat(new T.RingGeometry(.88,1,64)),glow(0xffb45a));
    const flashes = Array.from({length:5},() => ({mesh:add(flat(new T.RingGeometry(.8,1,40)),glow(0xffffff)),life:0,size:1})); let next = 0;
    // One red line and one small mark for each of the squires.
    const lines = Array.from({length:7},() => ({lane:add(flat(new T.PlaneGeometry(1,1)).translate(0,0,.5),glow(0xff4a30,.42)),mark:(() => { const o = new T.Sprite(new T.SpriteMaterial({map:sign,color:0xff3d26,depthTest:false,transparent:true})); o.renderOrder = 20; o.visible = false; o.scale.setScalar(.3); scene.add(o); return o; })()}));
    const all = [timer,halo,area,rim,wave,...lines.flatMap(l => [l.lane,l.mark])];
    return {
        /** A ring that runs outward: a hit, a hurt cat, a dodge in the last moment. */
        flash(x,y,z,color,size = 1) { const f = flashes[next++%flashes.length]; f.life = 1; f.size = size; f.mesh.position.set(x,y+.07,z); f.mesh.material.color.set(color); f.mesh.visible = true; },
        hide() { mark.visible = false; for (const o of all) o.visible = false; for (const f of flashes) { f.life = 0; f.mesh.visible = false; } },
        /** `game` is a Fight, `foe` its main opponent. `floor` tells the height of the ground at a place. */
        draw(game,foe,cat,floor,tall,dt,time) {
            for (const f of flashes) { if (f.life <= 0) { f.mesh.visible = false; continue; } f.life -= dt*3; f.mesh.material.opacity = Math.max(0,f.life)*.8; f.mesh.scale.setScalar(f.size*(1.3-Math.max(0,f.life))); }
            const on = game.phase === 'fight', y = floor(foe)+.06, radial = game.radial(foe), gone = foe.reach-foe.travel, warn = foe.state === 'windup' || foe.state === 'shake';
            mark.visible = on && warn;
            if (mark.visible) { const now = foe.state === 'shake' && !foe.bluff; mark.position.set(foe.x+(now ? .012*Math.sin(time*70) : 0),floor(foe)+tall+(foe.height ?? 0),foe.z); mark.scale.setScalar(now ? .46 : .34); mark.material.color.set(now ? 0xff3d26 : 0xffd34f); }
            halo.visible = on && foe.state === 'open'; if (halo.visible) { halo.position.set(foe.x,y,foe.z); halo.scale.setScalar((foe.def.halo ?? .95)+.05*Math.sin(time*8)); }
            area.visible = rim.visible = on && !!radial && foe.state === 'shake'; if (area.visible) for (const o of [area,rim]) { o.position.set(foe.x,y,foe.z); o.scale.setScalar(foe.reach); }
            wave.visible = on && !!radial && foe.state === 'strike'; if (wave.visible) { wave.position.set(foe.x,y+.02,foe.z); wave.scale.setScalar(Math.max(.05,gone+.15)); wave.material.opacity = .9-.55*gone/foe.reach; }
            const small = on ? game.foes.filter(f => f !== foe && f.state === 'shake') : [];
            lines.forEach(({lane,mark:sign},i) => { const f = small[i]; lane.visible = sign.visible = !!f; if (!f) return; lane.position.set(f.x,floor(f)+.05,f.z); lane.rotation.y = f.yaw; lane.scale.set(.5,1,f.reach); lane.material.opacity = .2+.35*(1-Math.max(0,f.t)/f.span); sign.position.set(f.x,floor(f)+.92,f.z); });
            const left = on ? game.warning(cat) : Infinity; timer.visible = left < .85;
            if (timer.visible) { const now = left <= PERFECT_WINDOW; timer.position.set(cat.x,floor(cat)+.07,cat.z); timer.scale.setScalar(.45+1.9*left); timer.material.color.set(now ? 0x7ff0ff : 0xffffff); timer.material.opacity = now ? 1 : .25+.6*(1-left/.85); }
        }
    };
}
