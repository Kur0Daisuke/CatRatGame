import * as T from 'three';
import {CARD,cardAtlas,chipEdge,chipFace,CHIPS} from './casinoArt.js';
import {cheeseWheel} from './cheese.js';
import {textured} from '../systems/surfaces.js';
import {TOP} from './casinoLayout.js';
import {REEL} from './casinoRules.js';

const {lerp,clamp} = T.MathUtils;
const ease = t => t*t*(3-2*t);

/** Cards, chips, cups and reels. Positions are local to the table: x to the right, z toward the cat. */
export function createTableProps(room, tint = 0xffffff) {
    const root = new T.Group(); root.position.y = TOP; room.scene.add(root);
    const atlas = cardAtlas(), paper = new T.MeshStandardMaterial({map:atlas.map,color:tint,roughness:tint === 0xffffff ? .46 : .92});
    const chipGeo = new T.CylinderGeometry(.052,.052,.016,26), chipMats = CHIPS.map(([,color]) => { const edge = new T.MeshStandardMaterial({map:chipEdge(color),roughness:.5}), face = new T.MeshStandardMaterial({map:chipFace(color),roughness:.5}); return [edge,face,face]; });
    // Turned cups: a rim, a waist line and a foot, upside down.
    const cupGeo = new T.LatheGeometry([[.168,0],[.182,.004],[.184,.03],[.17,.045],[.163,.09],[.168,.1],[.16,.112],[.138,.24],[.13,.262],[.112,.275],[0,.277]].map(([r,y]) => new T.Vector2(r,y)),36);
    { const uv = cupGeo.attributes.uv; for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getY(i)*.5,uv.getX(i)*2); }
    const cupWood = textured('wood',0xb8753f,.03); cupWood.roughness = .32; cupWood.envMap = room.envMap; cupWood.envMapIntensity = .5; cupWood.side = T.DoubleSide;
    const hot = cupWood.clone(); hot.emissive = new T.Color(0xffb04a); hot.emissiveIntensity = .32;
    const cheese = cheeseWheel(); cheese.scale.setScalar(.2); cheese.rotation.y = .6; cheese.visible = false;
    cheese.traverse(o => { o.castShadow = true; });
    const tweens = new Set(), queue = [], cards = new Map(), stacks = new Map();
    let cups = [];

    /** Runs `fn` with 0..1 over `seconds`, after `delay`. */
    function tween(seconds, fn, {delay = 0,done = null} = {}) { const t = {left:delay,time:0,seconds:Math.max(.001,seconds),fn,done}; tweens.add(t); return t; }
    /** Calls `fn` after a while of table time. */
    const after = (seconds, fn) => { queue.push({left:seconds,fn}); };

    const shoe = new T.Vector3(.95,.12,-.5);
    /** Puts a card on the table under a name. Dealing the same name again moves it. Turned over when `up`. */
    function card(key, code, x, z, {up = true,delay = 0,yaw = 0,lift = 0,size = 1,from = shoe,tilt = 0} = {}) {
        let c = cards.get(key);
        const to = new T.Vector3(x,.006+lift,z);
        if (!c) {
            const inner = new T.Group(), face = new T.Mesh(atlas.face(code),paper), back = new T.Mesh(atlas.back,paper);
            face.position.z = .0014; back.position.z = -.0014; face.castShadow = true; face.receiveShadow = back.receiveShadow = true;
            c = new T.Group(); inner.add(face,back); inner.rotation.order = 'YXZ'; c.add(inner); c.scale.setScalar(size); c.userData = {flip:Math.PI,up:false,code,to};
            pose(c,Math.PI); root.add(c); cards.set(key,c);
            glide(c,to,.34,{delay,arc:.12,yaw,flip:up ? 0 : Math.PI,from,tilt});
            c.userData.up = up;
            return true;
        }
        const moved = c.userData.to.distanceTo(to) > .004, turned = up !== c.userData.up;
        if (moved || turned) { glide(c,to,.32,{delay,arc:turned ? .16 : .03,yaw,flip:up ? 0 : Math.PI,tilt}); c.userData.up = up; c.userData.to = to; }
        return moved || turned;
    }
    function pose(c, flip, tilt = 0) { c.userData.flip = flip; c.children[0].rotation.set(0,0,0); c.children[0].quaternion.setFromEuler(new T.Euler(-Math.PI/2+tilt,0,0)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),flip)); }
    function glide(c, to, seconds, {delay,arc,yaw,flip,from,tilt}) {
        if (from) { c.position.copy(from); c.visible = false; }
        let a, ya, fa;
        tween(seconds,t => {
            if (!a) { a = c.position.clone(); ya = c.rotation.y; fa = c.userData.flip; c.visible = true; api.onSound?.('card'); }
            const e = ease(t);
            c.position.lerpVectors(a,to,e); c.position.y += Math.sin(Math.PI*e)*arc;
            c.rotation.y = lerp(ya,yaw,e); pose(c,lerp(fa,flip,e),tilt*e);
        },{delay});
    }
    /** Slides cards off the table and forgets them. */
    function sweep(test = () => true) {
        for (const [key,c] of cards) if (test(key)) {
            cards.delete(key);
            const a = c.position.clone(), to = new T.Vector3(-.95,.02,-.55);
            tween(.3,t => { c.position.lerpVectors(a,to,ease(t)); c.scale.setScalar(1-.6*t); },{done() { root.remove(c); }});
        }
    }
    /** `tall` skips the big chips, so that a small fortune also looks like one. */
    const split = (amount, tall) => { const out = []; let left = amount; CHIPS.forEach(([value],i) => { if (tall && value > amount/7) return; while (left >= value && out.length < 24) { out.push(i); left -= value; } }); return out.reverse(); };
    /** A named stack that always shows `amount`. New chips slide in from `from`, lost ones slide to `to`. */
    function chips(key, amount, x, z, {from = null,to = null,delay = 0,tall = false} = {}) {
        const old = stacks.get(key);
        if (old?.amount === amount && old.x === x && old.z === z) return;
        if (old) {
            stacks.delete(key);
            const a = old.group.position.clone();
            if (to) tween(.42,t => old.group.position.lerpVectors(a,to,ease(t)),{delay,done() { root.remove(old.group); }}); else root.remove(old.group);
        }
        if (!amount) return;
        const group = new T.Group(), list = split(amount,tall), high = list.length > 12;
        list.forEach((m,i) => { const c = new T.Mesh(chipGeo,chipMats[m]), pile = high ? i%2 : 0; c.position.set(pile*.115-(high ? .055 : 0)+Math.sin(i*7.3)*.004,.01+(high ? Math.floor(i/2) : i)*.0165,Math.cos(i*5.1)*.004); c.rotation.y = i*1.3; c.castShadow = c.receiveShadow = true; group.add(c); });
        root.add(group); stacks.set(key,{amount,group,x,z});
        const home = new T.Vector3(x,0,z);
        if (from) { const start = from.clone(); group.position.copy(start); group.visible = false; tween(.42,t => { if (!group.visible) { group.visible = true; api.onSound?.('chip'); } group.position.lerpVectors(start,home,ease(t)); group.position.y = Math.sin(Math.PI*t)*.05; },{delay}); }
        else group.position.copy(home);
    }

    // --- cups ----------------------------------------------------------------
    const slotX = (i,n) => (i-(n-1)/2)*(n > 5 ? .4 : n > 4 ? .44 : .52), ROW = .12;
    function setCups(n, hidden) {
        for (const c of cups) root.remove(c);
        cups = Array.from({length:n},(_,i) => { const c = new T.Mesh(cupGeo,cupWood); c.castShadow = c.receiveShadow = true; c.position.set(slotX(i,n),0,ROW); c.rotation.y = i*2.1; c.userData = {slot:i,id:i,under:i === hidden}; root.add(c); return c; });
        root.add(cheese); cheese.visible = n > 0; if (n) cheese.position.set(slotX(hidden,n),.005,ROW);
    }
    function raise(id, up, seconds = .36, delay = 0) {
        const c = cups[id], a = up ? 0 : 1, b = up ? 1 : 0;
        tween(seconds,t => { const q = lerp(a,b,ease(t)); c.position.y = q*.34; c.rotation.x = -q*.5; c.position.z = ROW-q*.12; if (c.userData.under && q > 0) cheese.visible = true; },{delay,done() { if (!up) cheese.visible = false; }});
    }
    /** Two cups trade places, one passing in front of the other. */
    function swap(a, b, seconds) {
        const A = cups[a], B = cups[b], n = cups.length, xa = slotX(A.userData.slot,n), xb = slotX(B.userData.slot,n);
        [A.userData.slot,B.userData.slot] = [B.userData.slot,A.userData.slot];
        const mid = (xa+xb)/2, half = (xb-xa)/2, wide = Math.min(.36,Math.abs(half)*.8);
        tween(seconds,t => { const q = ease(t)*Math.PI; A.position.set(mid-Math.cos(q)*half,0,ROW+Math.sin(q)*wide); B.position.set(mid+Math.cos(q)*half,0,ROW-Math.sin(q)*wide); A.rotation.y = t*3; B.rotation.y = -t*3; });
    }
    /** The cheese slips from one cup to the other while they cross. Low, short and half hidden. */
    function slip(from, to, seconds) {
        const A = cups[from], B = cups[to];
        A.userData.under = false; B.userData.under = true;
        tween(seconds,t => {
            const tilt = Math.sin(t*Math.PI)*.2, q = clamp((t-.28)/.44,0,1);
            A.rotation.x = B.rotation.x = -tilt; A.position.y = B.position.y = tilt*.16;
            cheese.visible = q > 0 && q < 1; cheese.position.set(lerp(A.position.x,B.position.x,q),.005,lerp(A.position.z,B.position.z,q)); cheese.rotation.y = .6+q*5;
        },{done() { A.rotation.x = B.rotation.x = 0; A.position.y = B.position.y = 0; cheese.visible = false; }});
    }
    /** Two cups set off, think better of it and go back. */
    function feint(a, b, seconds) {
        const A = cups[a], B = cups[b], n = cups.length, xa = slotX(A.userData.slot,n), xb = slotX(B.userData.slot,n), k = (xb-xa)*.36;
        tween(seconds,t => { const q = Math.sin(t*Math.PI); A.position.set(xa+k*q,0,ROW+q*.13); B.position.set(xb-k*q,0,ROW-q*.13); },{done() { A.position.set(xa,0,ROW); B.position.set(xb,0,ROW); }});
    }
    const placeCheese = () => { const c = cups.find(c => c.userData.under); if (c) cheese.position.set(slotX(c.userData.slot,cups.length),.005,ROW); };

    // --- reels -------------------------------------------------------------------
    const angle = i => Math.PI*2*(1-(i+.5)/REEL.length);
    function setReels(machine, stops) { room.reels[machine].forEach((r,i) => { r.rotation.x = angle(stops[i]); }); }
    function spin(machine, stops, each, done) {
        const lever = room.levers[machine];
        tween(.5,t => { lever.rotation.x = Math.sin(t*Math.PI)*1.1; });
        room.reels[machine].forEach((r,i) => {
            const seconds = .95+i*.45+(i === 2 && stops[0] === stops[1] ? .75 : 0), start = r.rotation.x%(Math.PI*2), end = angle(stops[i])+Math.PI*2*(3+i*2);
            tween(seconds,t => { const k = 1-(1-t)**2.4; r.rotation.x = start+(end-start)*k+(t > .93 ? Math.sin((t-.93)/.07*Math.PI)*.045 : 0); },{done() { each?.(i); if (i === 2) done(); }});
        });
    }

    const ray = new T.Raycaster(), spot = new T.Vector2();
    const api = {root,cards,after,tween,card,sweep,chips,setCups,raise,swap,slip,feint,setReels,spin,placeCheese,onSound:null,
        get cups() { return cups; },
        /** Cup numbers from left to right. */
        get order() { return [...cups].sort((a,b) => a.userData.slot-b.userData.slot).map(c => c.userData.id); },
        get idle() { return !tweens.size && !queue.length; },
        at(table) { root.position.set(table.x,TOP,table.z); },
        /** World position of a point on the table. */
        spot:(x,z,y = .1) => into => into.set(root.position.x+x,TOP+y,root.position.z+z),
        /** The cup under a screen point, or -1. */
        pick(x, y, camera) { spot.set(x/innerWidth*2-1,1-y/innerHeight*2); ray.setFromCamera(spot,camera); const hit = ray.intersectObjects(cups,false)[0]; return hit ? hit.object.userData.id : -1; },
        glow(id) { for (const c of cups) c.material = c.userData.id === id ? hot : cupWood; },
        clear() { tweens.clear(); queue.length = 0; for (const c of cards.values()) root.remove(c); cards.clear(); for (const s of stacks.values()) root.remove(s.group); stacks.clear(); setCups(0,-1); root.clear(); },
        update(dt) {
            for (const t of [...tweens]) {
                if (!tweens.has(t)) continue;
                if (t.left > 0) { t.left -= dt; if (t.left > 0) continue; t.time = -t.left; t.left = 0; } else t.time += dt;
                const k = Math.min(1,t.time/t.seconds);
                t.fn(k);
                if (k === 1) { tweens.delete(t); t.done?.(); }
            }
            for (const q of [...queue]) if ((q.left -= dt) <= 0) { const i = queue.indexOf(q); if (i >= 0) { queue.splice(i,1); q.fn(); } }
        }};
    room.reels.forEach((_,i) => setReels(i,[(i+1)%8,(i*3+2)%8,(i*5+6)%8]));
    return api;
}
export { CARD };
