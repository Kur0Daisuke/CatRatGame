import * as T from 'three';
import {sampleTerrainHeight as floor} from '../core/collision.js';
import {gameSfx} from '../systems/gameSfx.js';
import {textured} from '../systems/surfaces.js';
import {yardLamps} from '../world/yardLamps.js';
import {storyBook,still} from '../ui/storyBook.js';
import {t} from '../i18n/index.js';
import {allReels,bookmark,programme} from './storyReels.js';
import {slab} from './warMetal.js';

const {sin,cos,PI,hypot} = Math,RANGE = 2.3;
/** A sheet between two posts, a projector on a cheese crate, and three cushions. */
function build() {
    const root = new T.Group(),wood = textured('wood',0x8a5a32),dark = textured('wood',0x4e3220),put = (geo,m,x,y,z,rx = 0,ry = 0,rz = 0) => { const o = new T.Mesh(geo,m); o.position.set(x,y,z); o.rotation.set(rx,ry,rz); o.castShadow = o.receiveShadow = true; root.add(o); return o; };
    for (const s of [-1,1]) { put(new T.CylinderGeometry(.055,.075,2.35,10),wood,s*1.52,1.12,-1.25); put(slab(.34,.1,.34,.02),dark,s*1.52,.05,-1.25); } put(new T.CylinderGeometry(.045,.045,3.3,10),wood,0,2.22,-1.25,0,0,PI/2);
    const sheet = new T.Mesh(new T.PlaneGeometry(2.84,1.6,14,8),new T.MeshStandardMaterial({color:0xf7efdd,roughness:.95,side:T.DoubleSide})),p = sheet.geometry.attributes.position; for (let i = 0;i < p.count;i++) p.setZ(i,.028*sin(p.getX(i)*5)+.03*sin(p.getY(i)*4+1)); sheet.geometry.computeVertexNormals(); sheet.position.set(0,1.32,-1.24); sheet.castShadow = true; root.add(sheet);
    const light = new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,toneMapped:false}),picture = new T.Mesh(sheet.geometry.clone(),light); picture.scale.set(.93,.89,1); picture.position.set(0,1.32,-1.225); root.add(picture);
    put(slab(.56,.42,.46,.03),textured('wood',0xc08a48),.95,.21,1.5); for (const y of [.09,.21,.33]) put(slab(.58,.03,.48,.01),dark,.95,y,1.5); const body = put(slab(.24,.22,.36,.03),new T.MeshStandardMaterial({color:0x6f1f1a,roughness:.5,metalness:.3}),.95,.54,1.48,0,.3),brass = new T.MeshStandardMaterial({color:0xd0a04a,roughness:.35,metalness:.8}),lens = put(new T.CylinderGeometry(.055,.07,.14,18),brass,-.0,.02,-.24,PI/2); root.remove(lens); body.add(lens);
    const reels = [-.1,.13].map((z,i) => { const o = new T.Mesh(new T.TorusGeometry(.11,.022,8,26),brass); o.rotation.y = PI/2; o.position.set(0,.24,z); for (let k = 0;k < 3;k++) { const a = new T.Mesh(slab(.2,.018,.018,.004),brass); a.rotation.z = k*PI/3; o.add(a); } body.add(o); return o; });
    const beam = new T.Mesh(new T.CylinderGeometry(.03,.75,2.75,24,1,true).rotateX(-PI/2),new T.MeshBasicMaterial({color:0xffe9b8,transparent:true,opacity:.06,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false})); beam.position.set(.47,.95,.13); beam.lookAt(0,1.32,-1.24); root.add(beam);
    for (const [x,z,c] of [[-.85,.55,0xb8452f],[-.15,.75,0x3f7fb8],[-1.15,1.3,0xd8a02c]]) { const o = put(new T.SphereGeometry(.3,22,12),new T.MeshStandardMaterial({color:c,roughness:.95}),x,.06,z); o.scale.set(1,.34,1); }
    return {root,light,picture,reels,beam};
}

/**
 * The cinema beside the house, for a cat that has seen the sun come up again. It shows the story from the first portal to the last
 * joke. Every film is played where it happened, so `play` lends one function for every stage: {portal, ufo, posters, burrow, kingdom}.
 */
export function createStoryCinema({scene,player,look,site,ready,saga,hour,play,show,hide,begin,end,storage,camera}) {
    let set = null,lamp = null,place = null,on = false,running = false,time = 0,turn = 0,frameNo = -1,mark = null,restore = null,token = 0; const pictures = new Map(),loader = new T.TextureLoader(),book = storyBook(hide),cat = player.container;
    const list = () => programme(saga()),near = () => on && !running && !!place && hypot(cat.position.x-place.x,cat.position.z-place.z) < RANGE;
    /** In front of the house, on the other side of the statue, or wherever there is room. */
    function spot(clear) {
        const s = site(); if (!s?.visible) return null; const at = (x,z) => { const p = s.localToWorld(new T.Vector3(x,0,z)); return {x:p.x,z:p.z,yaw:s.rotation.y}; },free = p => [[0,0],[-1.5,-1.2],[1.5,-1.2],[-1.2,1.2],[1.2,1.4]].every(([x,z]) => clear({x:p.x+x*cos(p.yaw)+z*sin(p.yaw),z:p.z-x*sin(p.yaw)+z*cos(p.yaw)})); const face = (p,x) => ({...p,yaw:p.yaw-Math.sign(x)*.45}),tries = []; for (let d = 0;d < 4;d += .5) for (const x of [6.2,-7.4,7.6,-8.8]) tries.push([x,2.2+d],[x,2.2-d]);
        for (const [x,z] of tries) { const p = face(at(x,z),x); if (free(p)) return p; } return face(at(6.2,2.2),6.2);
    }
    function raise(clear) {
        const p = spot(clear); if (!p) return false; set ??= build(); lamp ??= yardLamps(scene).add(0xffe2ae,5,1.5); scene.add(set.root); place = p; set.root.position.set(p.x,floor(p.x,p.z)-.02,p.z); set.root.rotation.y = p.yaw; set.root.visible = true; frameNo = -1; return true;
    }
    function picture(id) { if (!pictures.has(id)) pictures.set(id,loader.load(still(id),map => { map.colorSpace = T.SRGBColorSpace; map.ready = true; },undefined,() => pictures.delete(id))); return pictures.get(id); }

    // --- the evening ---
    const wash = document.createElement('div'); wash.className = 'finale-wash'; wash.style.background = '#070504'; wash.hidden = true; document.body.append(wash);
    function open() { if (!near()) return false; mark = bookmark(storage,allReels(list())); gameSfx.playBubblePop(); show(book); book.list(list(),mark.id,id => { if (id) void run(id); }); return true; }
    function away() { const was = {p:cat.position.clone(),yaw:player.headingYaw,look:{yaw:look.yaw,pitch:look.pitch},hour:hour()}; restore = () => { restore = null; hour(was.hour); cat.visible = true; cat.position.copy(was.p); cat.rotation.set(0,was.yaw,0); player.headingYaw = was.yaw; Object.assign(look,was.look); if (set) set.root.visible = true; }; }
    /** One page, one film, and so on to the end. Whoever closes the book sits in front of the sheet again. */
    async function run(first) {
        const mine = ++token,reels = allReels(list()),pages = reels.length; running = true; away(); set.root.visible = false; wash.hidden = false;
        for (let i = Math.max(0,reels.findIndex(r => r.id === first));i <= pages;i++) {
            const r = reels[i]; if (r) mark.set(r.id); show(book);
            const pick = await new Promise(answer => book.page(r ? {id:r.id,chapter:r.chapter,n:i+1,of:pages} : {last:true},answer)); if (mine !== token) return;
            if (pick === 'again') { i = -1; continue; } if (pick === 'back') { if (!r) mark.set(null); break; } if (pick === 'next') continue;
            begin(); if (r.hour !== null) hour(r.hour); wash.hidden = true; const fine = await new Promise(answer => { Promise.resolve(play[r.stage](r.play,() => answer(true))).then(ok => { if (ok === false) answer(false); },error => { console.error('The film '+r.id+' tore',error); answer(false); }); }); if (mine !== token) return; wash.hidden = false; if (!fine) end();
        }
        wash.hidden = true; running = false; restore?.(); end();
    }
    return {
        get running() { return running; },get near() { return near(); },get open() { return book.open; },use:open,
        /** On an ordinary day. `clear` says whether nothing stands at a point. */
        update(dt,night,clear) {
            const want = ready(); if (want !== on || want && place && site() && !running && hypot(place.home?.x-site().position.x,place.home?.z-site().position.z) > .1) { on = want; if (on) { if (!raise(clear)) { on = false; return; } place.home = site().position.clone(); } else if (set) { set.root.visible = false; lamp.intensity = 0; } } if (!on) return;
            time += dt; for (const o of set.reels) o.rotation.x = time*2.4; if ((turn -= dt) <= 0) { turn = 4.5; const reels = allReels(list()); frameNo = (frameNo+1)%reels.length; picture(reels[(frameNo+1)%reels.length].id); const map = picture(reels[frameNo].id); if (map?.ready) { set.light.map = map; set.light.needsUpdate = true; } else turn = .4; }
            const k = set.light.map ? .55+.35*night : 0; set.light.opacity = k*(.94+.06*sin(time*31)); set.beam.material.opacity = (.02+.07*night)*(.9+.1*sin(time*31)); lamp.position.set(place.x,floor(place.x,place.z)+1.5,place.z); lamp.intensity = .5+4*night;
        },
        /** The sheet and the crate stand in the way like anything else. */
        collide() {
            if (!on || running || !place) return; const p = cat.position; for (const [x,z,r] of [[-1.5,-1.25,.35],[-.75,-1.25,.4],[0,-1.25,.4],[.75,-1.25,.4],[1.5,-1.25,.35],[.95,1.5,.5]]) { const a = place.x+x*cos(place.yaw)+z*sin(place.yaw),b = place.z-x*sin(place.yaw)+z*cos(place.yaw),dx = p.x-a,dz = p.z-b,d = hypot(dx,dz); if (d < r && d > .001) { p.x = a+dx*r/d; p.z = b+dz*r/d; } }
        },
        notes() { return on && !running && place ? [{icon:'cinema',label:t('story.cinema'),at:place,prompt:near() ? t('story.open') : ''}] : []; },
        reset() { token++; if (running) { running = false; restore?.(); } wash.hidden = true; on = false; if (set) { set.root.visible = false; lamp.intensity = 0; } place = null; }
    };
}
