import * as T from 'three';
import {Kit} from './heistProps.js';
import {cover,mesh,paint,picture,plain} from './ratshotProps.js';
import {BOULDER_R,HX,HZ} from './ratshotRules.js';

const TAU = Math.PI*2, {smoothstep} = T.MathUtils;

/** What goes wrong in a room: falling crates, wet floors, mousetraps and one very large cheese. Blackouts are up to the lamps. */
export function createHazards(scene,game) {
    const warn = (geo,opacity) => { const m = mesh(scene,geo.rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xff4a2a,transparent:true,opacity,depthWrite:false}),0,.032,0,false); m.visible = false; return m; };
    const hidden = make => { const g = make(); g.visible = false; scene.add(g); return g; };
    const crates = Array.from({length:3},(_,i) => ({box:hidden(() => { const g = cover('crate',1,1,i); g.scale.setScalar(.95); return g; }),disc:warn(new T.CircleGeometry(.85,36),.3)}));

    const water = new T.MeshPhysicalMaterial({color:0x3f86a8,roughness:.04,metalness:.1,clearcoat:1,transparent:true,opacity:.62,depthWrite:false}), foam = plain(0xf2fbff,.3);
    const puddles = Array.from({length:5},(_,i) => hidden(() => {
        const g = new T.Group(), s = new T.Shape(); for (let k=0;k<=26;k++) { const a = k*TAU/26, r = 1+.09*Math.sin(a*3+i)+.06*Math.sin(a*5+i*2); s[k ? 'lineTo' : 'moveTo'](Math.cos(a)*r,Math.sin(a)*r); }
        const pool = mesh(g,new T.ShapeGeometry(s,3),water,0,.026,0,false); pool.rotation.x = -Math.PI/2; pool.renderOrder = 2;
        for (let k=0;k<8;k++) mesh(g,new T.SphereGeometry(.035+.03*(k%3),10,7),foam,Math.cos(k*2.4+i)*(.75+.03*k),.035,Math.sin(k*2.4+i)*(.75+.03*k),false);
        // Something is down there. It is made of cardboard.
        if (!i) { const fin = new T.Group(); fin.name = 'fin'; g.add(fin); const f = new T.Shape(); f.moveTo(-.17,0); f.quadraticCurveTo(-.05,.24,.15,.3); f.quadraticCurveTo(.07,.12,.15,0); f.closePath(); mesh(fin,new T.ExtrudeGeometry(f,{depth:.02,bevelEnabled:false}),plain(0x5d6b75,.6),0,.02,.55); const wake = mesh(fin,new T.RingGeometry(.16,.19,24),new T.MeshBasicMaterial({color:0xe8fbff,transparent:true,opacity:.6,depthWrite:false}),0,.034,.56,false); wake.rotation.x = -Math.PI/2; wake.scale.x = 1.6; }
        return g;
    }));

    const cheddar = plain(0xf2b632,.5), steel = plain(0xc7ced4,.25,{metalness:.8});
    const traps = Array.from({length:6},(_,i) => hidden(() => {
        const g = new T.Group(), kit = new Kit(840+i,{ground:1}); kit.box('timber',0,.035,0,.42,.05,.72,{soft:.012}); g.add(kit.build());
        for (const x of [-.11,.11]) for (let k=0;k<4;k++) mesh(g,new T.TorusGeometry(.035,.008,6,16),steel,x+k*.02-.03,.085,0,false).rotation.y = Math.PI/2;
        const bar = new T.Group(); bar.name = 'bar'; bar.position.set(0,.075,0); g.add(bar); for (const x of [-.17,.17]) mesh(bar,new T.CylinderGeometry(.011,.011,.32,8),steel,x,0,.16).rotation.x = Math.PI/2; mesh(bar,new T.CylinderGeometry(.013,.013,.35,8),steel,0,0,.32).rotation.z = Math.PI/2;
        const w = new T.Shape(); w.moveTo(0,0); w.lineTo(.17,0); w.lineTo(.17,.11); w.closePath(); const bait = mesh(g,new T.ExtrudeGeometry(w,{depth:.1,bevelEnabled:true,bevelSize:.006,bevelThickness:.006,bevelSegments:1}),cheddar,-.05,.07,-.24); bait.rotation.y = -.5; bait.name = 'bait';
        const ring = mesh(g,new T.RingGeometry(.44,.49,32),new T.MeshBasicMaterial({color:0xff5a34,transparent:true,opacity:.6,depthWrite:false}),0,.03,0,false); ring.rotation.x = -Math.PI/2; ring.name = 'ring';
        return g;
    }));

    // A whole wax-covered cheese, about as tall as the room.
    const ball = new T.Group(), roll = new T.Group(); ball.visible = false; scene.add(ball); ball.add(roll);
    mesh(roll,new T.SphereGeometry(BOULDER_R,40,28),new T.MeshPhysicalMaterial({roughness:.3,clearcoat:.7,map:picture(1024,512,(c,w,h) => {
        c.fillStyle = '#b3201c'; c.fillRect(0,0,w,h); for (let i=0;i<260;i++) { c.fillStyle = i%2 ? '#ff6a4a18' : '#3a040420'; c.beginPath(); c.ellipse((i*397)%w,(i*211)%h,18+i%40,5+i%9,i,0,TAU); c.fill(); }
        c.fillStyle = '#f3c64a'; c.fillRect(0,h/2-62,w,124); c.fillStyle = '#8c1512'; c.font = '700 92px Oswald,Impact,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const x of [w/4,w*3/4]) c.fillText('EDAM',x,h/2+5);
        for (const [x,y,s] of [[120,90,40],[640,430,52],[900,110,34]]) { c.fillStyle = '#f0b93c'; c.beginPath(); c.arc(x,y,s,0,TAU); c.fill(); c.fillStyle = '#c98a1e'; c.beginPath(); c.arc(x-s*.2,y,s*.3,0,TAU); c.arc(x+s*.35,y+s*.3,s*.18,0,TAU); c.fill(); }
    })}));
    const lane = mesh(scene,new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xff4a2a,transparent:true,opacity:.3,depthWrite:false}),0,.031,0,false), shade = mesh(scene,new T.CircleGeometry(.8,30).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x120805,transparent:true,opacity:.5,depthWrite:false}),0,.034,0,false);
    lane.visible = shade.visible = false; let last = null; const axis = new T.Vector3(), quarter = new T.Quaternion();

    return function draw(time) {
        const h = game.phase === 'fight' ? game.hazard : null, items = h?.items ?? [];
        crates.forEach(({box,disc},i) => { const o = h?.type === 'crates' ? items[i] : null; box.visible = disc.visible = !!o; if (!o) return; const u = Math.min(1,o.t/1.25); box.position.set(o.x,2.7*(1-u*u*u),o.z); box.rotation.set((1-u)*.5,o.yaw,(1-u)*.7); disc.position.set(o.x,.032,o.z); disc.scale.setScalar(.5+.5*u); disc.material.opacity = .18+.35*u; });
        // Water and traps stay where they are after the fight.
        const kept = game.hazard?.items ?? [];
        puddles.forEach((g,i) => { const o = game.hazard?.type === 'puddles' ? kept[i] : null; g.visible = !!o; if (!o) return; g.position.set(o.x,0,o.z); g.scale.set(o.r,1,o.r); const fin = g.getObjectByName('fin'); if (fin) fin.rotation.y = time*.9; });
        traps.forEach((g,i) => { const o = game.hazard?.type === 'traps' ? kept[i] : null; g.visible = !!o; if (!o) return; g.position.set(o.x,o.state === 'click' ? .012*Math.sin(time*70) : 0,o.z); g.rotation.y = o.yaw; const shut = o.state === 'shut'; g.getObjectByName('bar').rotation.x = shut ? -Math.PI : -.08; g.getObjectByName('bait').visible = !shut; const ring = g.getObjectByName('ring'); ring.visible = !shut; ring.material.opacity = o.state === 'click' ? 1 : .35+.2*Math.sin(time*4+i); });
        const o = h?.type === 'boulder' ? items[0] : null; ball.visible = !!o; lane.visible = shade.visible = !!o; if (!o) return;
        if (o !== last) { last = o; roll.quaternion.identity(); roll.userData.gone = 0; }
        const wait = o.rolling ? 1 : smoothstep(o.t,0,.6); ball.position.set(o.x,BOULDER_R*wait+o.y+(o.rolling ? .03*Math.abs(Math.sin(o.gone*4)) : .02*Math.sin(time*50)),o.z); ball.scale.setScalar(Math.max(.05,wait));
        const step = (o.gone-roll.userData.gone)/BOULDER_R; roll.userData.gone = o.gone; roll.quaternion.premultiply(quarter.setFromAxisAngle(o.across ? axis.set(0,0,-1) : axis.set(1,0,0),step*o.dir));
        lane.position.set(o.across ? 0 : o.x,.031,o.across ? o.z : 0); lane.scale.set(o.across ? HX*2 : BOULDER_R*2,1,o.across ? BOULDER_R*2 : HZ*2); lane.material.opacity = o.rolling ? .1 : .14+.16*Math.abs(Math.sin(time*9)); shade.position.set(o.x,.034,o.z);
    };
}
