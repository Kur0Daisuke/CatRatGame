import * as T from 'three';
import {gameSfx} from '../systems/gameSfx.js';
import {TOP} from './casinoLayout.js';

/** The evening never sits still. Small scenes around the room pull the eye away, most of all from a dealer with quick paws. */
export function createMischief({props,cast,ui,room,say}) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const coin = new T.Mesh(new T.CylinderGeometry(.052,.052,.012,26),new T.MeshStandardMaterial({color:0xd9a441,metalness:.9,roughness:.3,envMap:room.envMap}));
    coin.castShadow = true;
    // A moth that has fallen in love with the lamp.
    const moth = new T.Group(), dusty = new T.MeshStandardMaterial({color:0x6e563f,roughness:1,side:T.DoubleSide}), wings = [-1,1].map(s => { const shape = new T.Shape(); shape.moveTo(0,-.02); shape.quadraticCurveTo(s*.09,-.09,s*.11,-.02); shape.quadraticCurveTo(s*.1,.05,0,.03); const w = new T.Mesh(new T.ShapeGeometry(shape),dusty); w.rotation.x = -Math.PI/2; const hinge = new T.Group(); hinge.add(w); moth.add(hinge); return hinge; });
    const bug = new T.Mesh(new T.SphereGeometry(.014,10,8),dusty); bug.scale.z = 3; moth.add(bug); moth.visible = false; room.scene.add(moth);
    moth.scale.setScalar(.72);
    let time = 0, flight = 0, next = 9, last = '', where = null;
    const someone = near => { const list = [...cast.rats.values()].filter(r => r.holder.visible && !r.path && !['thief','waiter'].includes(r.id) && !r.id.endsWith('dealer') && (!near || Math.hypot(r.holder.position.x-near.x,r.holder.position.z-near.z) < 4.2)); return list[Math.random()*list.length|0]?.id; };
    const scenes = {
        shout(at) { const id = someone(at); if (id) { cast.act(id,'cheer',1.2); say(id,'lw.fuss.shout',7,1,1.8); } },
        sneeze(at) { const id = someone(at); if (id) { cast.act(id,'scared',.8); say(id,'lw.fuss.sneeze',2,1,1.2); } },
        lights() { if (!reduced.matches) room.flicker(1.1); gameSfx.casinoClick(); },
        glass(at) { gameSfx.heistSound('shatter'); const id = someone(at); if (id) cast.act(id,'scared',1.1); say('barkeep','lw.fuss.glass',2,1,1.6); },
        jackpot() { room.cheer(1.5); for (let i=0;i<7;i++) props.after(i*.11,() => gameSfx.casinoClick()); ui.bubbles.say('jackpot',ui.words('lw.fuss.jackpot'),v => v.set(6.6,1.6,1.7),1.6); },
        /** The waiter always takes the shortest way, straight behind the dealer. */
        waiter(at) {
            const w = cast.get('waiter'), p = w.holder.position, to = at ? {x:at.x+(p.x < at.x ? 2.7 : -2.7),z:at.z-1.75} : {x:p.x < 0 ? 5.9 : -5.3,z:p.z < 1 ? 4.6 : .1};
            cast.run('waiter',{x:Math.max(-7.4,Math.min(7,to.x)),z:Math.max(-5.2,to.z)},at ? 3.1 : 1.9);
        },
        coin(at) {
            if (!at) return scenes.shout(at);
            const from = Math.random() < .5 ? -1 : 1, z = .5+Math.random()*.12; props.root.add(coin); gameSfx.casinoClick();
            props.tween(1.5,k => { const x = from*(1.25-2.5*k), fall = Math.max(0,(k-.82)/.18); coin.position.set(x,.052*(1-fall)+.007,z+.1*Math.sin(k*5)); coin.rotation.set(Math.PI/2*(1-fall),0,x/.052*(1-fall),'YXZ'); },{done() { coin.removeFromParent(); }});
        },
        moth(at) { if (!at) return scenes.sneeze(at); where = at; flight = 3.6; moth.visible = true; }
    };
    const kinds = Object.keys(scenes);
    function fuss(at) {
        let kind; do kind = kinds[Math.random()*kinds.length|0]; while (kind === last);
        last = kind; scenes[kind](at);
    }
    return {fuss,scenes,
        /** `busy` is true while the cups move. `at` is the table the cat sits at, if any. */
        update(dt, at, busy) {
            time += dt;
            if (busy) next = Math.min(next,2.4);
            if ((next -= dt) < 0) { fuss(at); next = busy ? 1.1+Math.random()*1.5 : 9+Math.random()*9; }
            if (flight > 0) {
                flight -= dt; if (flight <= 0) moth.visible = false;
                const q = time*2.1; moth.position.set(where.x+Math.sin(q)*.62+Math.sin(q*2.7)*.2,TOP+.42+.14*Math.sin(q*3.1)+Math.max(0,flight-2.8)*1.2+Math.max(0,.7-flight)*1.6,where.z+.35+Math.cos(q*1.3)*.4); moth.rotation.y = -q; wings.forEach((w,i) => { w.rotation.z = (i ? 1 : -1)*(.25+.75*Math.sin(time*34)); });
            }
        },
        reset() { next = 7; flight = 0; moth.visible = false; coin.removeFromParent(); }
    };
}
