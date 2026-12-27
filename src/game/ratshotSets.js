import * as T from 'three';
import {t} from '../i18n/index.js';
import {CHIPS,cardAtlas,chipEdge,chipFace,neonMap} from './casinoArt.js';
import {cheeseWheel} from './cheese.js';
import {Kit,dice} from './heistProps.js';
import {COLORS,glow} from './labProps.js';
import {mesh,paint,picture,plain} from './ratshotProps.js';
import {terminal} from './xenoProps.js';

// The burrow the Armory is dug into: the crack the cat slips through, and side doors to every other place under the garden.
const TAU = Math.PI*2, FONT = 'Oswald,"Noto Sans JP","Noto Sans Myanmar",sans-serif';
const add = (color,opacity) => new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending});
export const softSpot = () => picture(128,128,(c,w) => { const g = c.createRadialGradient(w/2,w/2,2,w/2,w/2,w/2); g.addColorStop(0,'#fff'); g.addColorStop(.35,'#777'); g.addColorStop(1,'#000'); c.fillStyle = g; c.fillRect(0,0,w,w); });
function fitted(c,text,width,size,weight = 700) { do c.font = `${weight} ${size}px ${FONT}`; while (c.measureText(text).width > width && (size -= 3) > 20); }

/** A jagged hole in the brickwork with light behind it. Faces +z; the cat steps out of the black. */
export function wallCrack() {
    const g = new T.Group(), r = dice(23), left = [], right = [];
    for (let i=0;i<=9;i++) { const y = i*.135, w = .3*Math.sin(Math.PI*Math.min(1,.28+i/10.5))*(1-i/11)+.03, sway = .09*Math.sin(i*1.3); left.push([-w+sway+r(-.05,.05),y]); right.push([w+sway+r(-.05,.05),y]); }
    const hole = new T.Shape(); [...left,...right.reverse()].forEach(([x,y],i) => i ? hole.lineTo(x,y) : hole.moveTo(x,y)); hole.closePath();
    const rim = mesh(g,new T.ShapeGeometry(hole),new T.MeshBasicMaterial({color:0x7a4a22}),0,-.02,.052,false); rim.scale.set(1.16,1.05,1);
    mesh(g,new T.ShapeGeometry(hole),new T.MeshBasicMaterial({color:0x050302}),0,0,.056,false);
    // Thin cracks run on from the hole.
    const veins = mesh(g,new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:picture(512,512,(c,w,h) => { c.strokeStyle = '#120a06'; for (let k=0;k<9;k++) { let a = -Math.PI*r(.02,.98), x = w/2+Math.cos(a)*40, y = h-150+Math.sin(a)*80; c.beginPath(); c.moveTo(x,y); for (let i=0;i<9;i++) { a += r(-.5,.5); x += Math.cos(a)*r(12,26); y += Math.sin(a)*r(12,26); c.lineTo(x,y); } c.lineWidth = r(1,2.6); c.stroke(); } })}),0,1,.054,false); veins.name = 'veins';
    const bricks = new Kit(24,{ground:.7});
    for (const [i,[x,y]] of [...left,...right].entries()) if (i%2 && y < .95) bricks.box('brick',x*1.22,y+.03,.075,.17,.09,.1,{rz:r(-.4,.4),ry:r(-.3,.3),soft:.014});
    for (let i=0;i<13;i++) { const a = r(0,Math.PI), d = r(.25,.85); bricks.box('brick',Math.cos(a)*d,.035,.12+Math.sin(a)*d*.7,r(.06,.17),r(.05,.09),r(.06,.12),{ry:r(0,3),rz:r(-.3,.3),soft:.012}); }
    g.add(bricks.build());
    return g;
}
/** An upturned crate with a lamp above, for whatever a rat put down for a minute. */
export function gunRest() {
    const g = new T.Group(), kit = new Kit(25);
    kit.box('timber',0,.13,0,.5,.26,.4,{soft:.02}); for (const x of [-.2,.2]) kit.box('beam',x,.135,.2,.06,.27,.03); kit.box('timber',0,.275,0,.54,.035,.44); kit.box('sack',.02,.3,0,.4,.02,.3,{soft:.008});
    g.add(kit.build()); return g;
}

/** What the floor of a room is made of, painted over the packed earth. */
export function flooring(kind) {
    const W = 1024, H = 1316, r = dice(kind.length*7+1);
    const draw = {
        tiles(c,a,b) { const s = W/14; for (let y=0;y<H/s;y++) for (let x=0;x<14;x++) { if (r() < .06) continue; c.globalAlpha = r(.55,.8); c.fillStyle = (x+y)%2 ? a : b; c.fillRect(x*s+2,y*s+2,s-4,s-4); c.globalAlpha = .25; c.fillStyle = '#fff'; c.fillRect(x*s+4,y*s+4,s-8,3); if (r() < .14) { c.globalAlpha = .6; c.strokeStyle = '#1b120d'; c.lineWidth = 2; c.beginPath(); c.moveTo(x*s+r(0,s),y*s+2); c.lineTo(x*s+r(0,s),y*s+r(20,s)); c.lineTo(x*s+r(0,s),y*s+s-2); c.stroke(); } } },
        planks(c,tone) { const w = W/11; for (let x=0;x<11;x++) for (let y=-r(0,200);y<H;) { const l = r(260,460); c.globalAlpha = r(.6,.85); const k = r(.75,1.12); c.fillStyle = `rgb(${tone.map(v => v*k|0)})`; c.fillRect(x*w+2,y+2,w-4,l-4); c.globalAlpha = .22; c.strokeStyle = '#1d0f06'; c.lineWidth = 2; for (let i=0;i<4;i++) { const q = x*w+r(8,w-8); c.beginPath(); c.moveTo(q,y+6); c.bezierCurveTo(q+r(-9,9),y+l*.3,q+r(-9,9),y+l*.6,q,y+l-6); c.stroke(); } c.globalAlpha = .7; c.fillStyle = '#20120a'; for (const q of [14,w-14]) for (const e of [16,l-16]) { c.beginPath(); c.arc(x*w+q,y+e,3,0,TAU); c.fill(); } y += l; } },
        slabs(c) { const s = W/5; for (let y=0;y<H/s;y++) for (let x=0;x<5;x++) { c.globalAlpha = r(.55,.7); const k = r(82,104)|0; c.fillStyle = `rgb(${k},${k-2},${k-3})`; c.fillRect(x*s+3,y*s+3,s-6,s-6); } }
    };
    const map = picture(W,H,c => {
        if (kind === 'mess') draw.tiles(c,'#a8472f','#d9c193'); else if (kind === 'laundry') draw.tiles(c,'#5f8d9c','#c8d8d2'); else if (kind === 'pantry') draw.tiles(c,'#7d6338','#a98a52');
        else if (kind === 'chamber') draw.slabs(c); else if (kind === 'lab') draw.tiles(c,'#6f8a92','#c3d3d6');
        else if (kind === 'garage') { draw.slabs(c); c.globalAlpha = .75; for (const y of [30,H-60]) for (let x=-30;x<W;x+=60) { c.fillStyle = '#d8a02a'; c.beginPath(); c.moveTo(x,y); c.lineTo(x+30,y); c.lineTo(x+60,y+30); c.lineTo(x+30,y+30); c.fill(); } }
        else if (kind === 'range') { draw.planks(c,[128,88,54]); c.globalAlpha = .6; c.fillStyle = '#e9d9b0'; for (let i=0;i<5;i++) c.fillRect(W*(.186+i*.157)-3,H*.08,6,H*.42); c.fillRect(W*.05,H*.5,W*.9,9); }
        else draw.planks(c,kind === 'maps' ? [112,84,58] : kind === 'bunks' ? [92,82,88] : [120,82,50]);
        // Scorches, spills and tracks.
        for (let i=0;i<26;i++) { const x = r(0,W), y = r(0,H), s = r(12,70), g = c.createRadialGradient(x,y,1,x,y,s); g.addColorStop(0,'rgba(20,10,4,.5)'); g.addColorStop(1,'rgba(20,10,4,0)'); c.globalAlpha = 1; c.fillStyle = g; c.fillRect(x-s,y-s,s*2,s*2); }
        // Worn away toward the walls.
        c.globalAlpha = 1; c.globalCompositeOperation = 'destination-in'; const wear = document.createElement('canvas'); wear.width = W; wear.height = H; const e = wear.getContext('2d'); e.filter = 'blur(26px)'; e.fillStyle = '#000'; e.beginPath(); for (let i=0;i<60;i++) { const a = i*TAU/60, k = 1/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a))); const x = W/2+Math.cos(a)*k*(W/2-r(20,64)), y = H/2+Math.sin(a)*k*(H/2-r(20,64)); if (i) e.lineTo(x,y); else e.moveTo(x,y); } e.fill(); c.drawImage(wear,0,0);
    });
    return new T.MeshStandardMaterial({map,transparent:true,roughness:['laundry','mess','lab'].includes(kind) ? .55 : .85,depthWrite:false});
}

/** Side doors to the other games. All of them are shut, or nearly. Each faces +z and is about 1.7 wide. */
export function sideDoors(spot) {
    const black = new T.MeshBasicMaterial({color:0x070405}), pool = (g,color,opacity = .5) => { const m = mesh(g,new T.PlaneGeometry(2.6,2),add(color,opacity),0,.025,.85,false); m.material.map = spot; m.rotation.x = -Math.PI/2; return m; };
    const halo = (g,color,opacity,w,h,y) => { const m = mesh(g,new T.PlaneGeometry(w,h),add(color,opacity),0,y,.09,false); m.material.map = spot; return m; };
    const doors = {
        // Lucky Whisker: velvet, brass and a neon sign.
        casino() {
            const g = new T.Group(), kit = new Kit(801,{ground:.9}), velvet = plain(0x7d1230,.75);
            for (const s of [-1,1]) { kit.box('brass',s*.68,.8,.08,.1,1.6,.18,{soft:.02}); mesh(g,new T.BoxGeometry(.56,1.42,.07),velvet,s*.295,.72,.07); for (const [x,y] of [[-.16,.3],[.16,.3],[0,.62],[-.16,.94],[.16,.94],[0,1.24]]) mesh(g,new T.SphereGeometry(.02,8,6),paint.brass,s*.295+x,y,.112,false); mesh(g,new T.CylinderGeometry(.02,.02,.34,10),paint.brass,s*.07,.72,.14);
                mesh(g,new T.CylinderGeometry(.028,.028,.62,12),paint.brass,s*.9,.31,.75); mesh(g,new T.SphereGeometry(.05,12,8),paint.brass,s*.9,.65,.75); mesh(g,new T.CylinderGeometry(.11,.13,.04,18),paint.brass,s*.9,.02,.75); const rope = mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(s*.9,.58,.75),new T.Vector3(s*.86,.4,.45),new T.Vector3(s*.72,.56,.16)]),14,.024,8),velvet); rope.receiveShadow = false; }
            kit.box('brass',0,1.6,.08,1.5,.1,.2,{soft:.02}); g.add(kit.build());
            mesh(g,new T.PlaneGeometry(1,1.7),plain(0x8c1a34,.95),0,.02,.95,false).rotation.x = -Math.PI/2;
            const name = t('casino.title'), sign = neonMap(768,224,(c,tube) => { fitted(c,name,520,96); tube('#ff3d6e',() => c.strokeText(name,430,112)); tube('#ffb545',() => { c.beginPath(); c.moveTo(74,36); c.lineTo(128,112); c.lineTo(74,188); c.lineTo(20,112); c.closePath(); c.stroke(); }); });
            const neon = mesh(g,new T.PlaneGeometry(1.75,.51),new T.MeshBasicMaterial({map:sign,transparent:true,blending:T.AdditiveBlending,depthWrite:false}),0,2,.14,false); mesh(g,new T.PlaneGeometry(1.7,.52),black,0,2,.1,false); const back = halo(g,0xff3a63,.5,2.6,1.3,2); back.position.z = .115;
            // Someone has been thrown out with their winnings.
            const atlas = cardAtlas(), r = dice(5), face = plain(0xffffff,.6,{map:atlas.map,side:T.DoubleSide}); ['A♠','K♥','7♦','Q♣'].forEach((id,i) => { const m = mesh(g,atlas.face(id),face,-.4+i*.28,.032+i*.002,1.35+r(-.2,.2),false); m.scale.setScalar(.2/(m.geometry.computeBoundingBox(),m.geometry.boundingBox.max.x-m.geometry.boundingBox.min.x)); m.rotation.set(-Math.PI/2,0,r(0,3)); });
            for (const [i,[x,z,n]] of [[-.75,1.2,4],[.7,1.3,6],[.55,1.48,2]].entries()) for (let k=0;k<n;k++) { const color = CHIPS[(i*2+k)%6][1]; mesh(g,new T.CylinderGeometry(.075,.075,.024,20),[plain(0xffffff,.5,{map:chips(color).edge}),plain(0xffffff,.5,{map:chips(color).face}),plain(0xffffff,.5,{map:chips(color).face})],x+r(-.008,.008),.013+k*.025,z); }
            const light = pool(g,0xff4a6a,.42);
            return {group:g,tick(time) { const on = Math.sin(time*23) > .96 || Math.sin(time*1.7) > .995 ? .35 : 1; neon.material.opacity = on; back.material.opacity = .5*on; light.material.opacity = .42*on; }};
        },
        // Project Pawl: a bulkhead, and something on the other side of the glass.
        lab() {
            const g = new T.Group(), kit = new Kit(811,{ground:.7}), hazard = plain(0xffffff,.55,{map:picture(256,64,(c,w,h) => { c.fillStyle = '#e0a92e'; c.fillRect(0,0,w,h); c.fillStyle = '#1b1a1c'; for (let x=-64;x<w;x+=64) { c.beginPath(); c.moveTo(x,h); c.lineTo(x+32,h); c.lineTo(x+64+32,0); c.lineTo(x+64,0); c.fill(); } })});
            for (const s of [-1,1]) { kit.box('steel',s*.7,.82,.08,.18,1.64,.22,{soft:.03,tone:.8}); kit.box('steel',s*.3,.76,.05,.57,1.48,.07,{soft:.02,tone:1.1}); for (const y of [.2,.75,1.3]) kit.rivet(s*.7,y,.2,.026); kit.rod('steel',s*.96,1.25,.09,.045,2.5,{tone:.55}); }
            kit.box('steel',0,1.64,.08,1.62,.2,.26,{soft:.03,tone:.8}); kit.add('steel',new T.TorusGeometry(.26,.045,10,30),0,1.02,.1); for (let i=0;i<8;i++) kit.rivet(.26*Math.cos(i*TAU/8),1.02+.26*Math.sin(i*TAU/8),.145,.02,'brass'); g.add(kit.build());
            for (const s of [-1,1]) mesh(g,new T.PlaneGeometry(.55,.14),hazard,s*.3,.4,.09,false);
            const glass = mesh(g,new T.CircleGeometry(.235,30),new T.MeshBasicMaterial({color:0x2fae9c}),0,1.02,.1,false), eyes = [];
            const shade = mesh(g,new T.CircleGeometry(.15,20),new T.MeshBasicMaterial({color:0x06201c}),0,.95,.104,false); shade.scale.set(1,1.15,1); for (const s of [-1,1]) { mesh(shade,new T.CircleGeometry(.08,16),shade.material,s*.12,.13,0,false); eyes.push(mesh(g,new T.CircleGeometry(.026,12),new T.MeshBasicMaterial({color:0xff3a2e}),s*.055,.98,.108,false)); }
            const name = t('xeno.title'); mesh(g,new T.PlaneGeometry(1.5,.4),new T.MeshBasicMaterial({map:picture(768,205,(c,w,h) => { c.fillStyle = '#08201d'; c.fillRect(0,0,w,h); c.strokeStyle = '#2f9d8c'; c.lineWidth = 8; c.strokeRect(8,8,w-16,h-16); c.fillStyle = '#7dffe6'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitted(c,name,w-90,110); c.fillText(name,w/2,h/2+6); })}),0,1.98,.1,false);
            const lamp = mesh(g,new T.SphereGeometry(.07,16,12),glow(COLORS.red),0,1.79,.2,false), desk = terminal(4,new T.MeshBasicMaterial({map:picture(256,170,(c,w,h) => { c.fillStyle = '#041a17'; c.fillRect(0,0,w,h); c.strokeStyle = '#63ffe0'; c.lineWidth = 3; c.beginPath(); for (let x=0;x<w;x+=4) c.lineTo(x,h/2+Math.sin(x*.12)*32*Math.sin(x*.03)); c.stroke(); c.fillStyle = '#63ffe0'; for (let i=0;i<4;i++) c.fillRect(14,14+i*9,40+i*17,4); })})); desk.group.position.set(1.22,0,.36); desk.group.scale.setScalar(.74); g.add(desk.group);
            pool(g,0x2fe0c4,.5); halo(g,0x2fe0c4,.45,1.5,1.5,1.02).position.z = .14;
            return {group:g,tick(time) { lamp.material.color.setHex(Math.sin(time*5) > 0 ? 0xff3a2e : 0x4a0d0a); const blink = Math.sin(time*.9) > .97 ? .1 : 1; for (const e of eyes) e.scale.y = blink; shade.position.x = .05*Math.sin(time*.6); eyes.forEach((e,i) => { e.position.x = shade.position.x+(i ? 1 : -1)*.055; }); glass.material.color.setHex(Math.sin(time*31) > .97 ? 0x1c6b60 : 0x2fae9c); }};
        },
        // Rat Fight Club: a curtain, a bell and gloves on a nail.
        fight() {
            const g = new T.Group(), kit = new Kit(821), cloth = [plain(0xa3271f,.9),plain(0x7f1c17,.9)];
            for (const s of [-1,1]) { kit.box('beam',s*.74,.82,.08,.17,1.64,.22,{soft:.03}); for (let i=0;i<5;i++) { const f = mesh(g,new T.CylinderGeometry(.075,.095,1.46,10),cloth[i%2],s*(.62-i*.125),.75,.1+.03*(i%2)); f.rotation.z = s*.02*i; } }
            kit.box('beam',0,1.66,.08,1.66,.17,.26,{soft:.03}); g.add(kit.build()); mesh(g,new T.PlaneGeometry(.2,1.45),new T.MeshBasicMaterial({color:0xffb04a}),0,.72,.03,false);
            const bell = new T.Group(); bell.position.set(.74,1.2,.28); g.add(bell); const dome = mesh(bell,new T.SphereGeometry(.15,22,12,0,TAU,0,Math.PI/2),paint.brass); dome.rotation.x = Math.PI/2; dome.scale.set(1,.6,1); mesh(bell,new T.SphereGeometry(.032,10,8),paint.dark,0,0,.1);
            const red = keepGlove(); for (const [x,y,z] of [[-.68,1.06,.26],[-.86,.98,.24]]) { const m = new T.Group(); m.position.set(x,y,z); m.rotation.z = x < -.8 ? .3 : -.2; g.add(m); const fist = mesh(m,new T.SphereGeometry(.12,18,14),red,0,-.05,0); fist.scale.set(.95,1.15,.9); mesh(m,new T.SphereGeometry(.055,12,10),red,.1,.0,.03); mesh(m,new T.CylinderGeometry(.07,.08,.1,16),paint.white,0,.1,0); mesh(m,new T.CylinderGeometry(.004,.004,.24,5),paint.white,0,.25,-.03,false); }
            const name = t('fight.title'); mesh(g,new T.PlaneGeometry(1.8,.5),plain(0xffffff,.8,{map:picture(768,213,(c,w,h) => { c.fillStyle = '#f0dcae'; c.fillRect(0,0,w,h); c.fillStyle = '#a3271f'; c.fillRect(0,0,w,20); c.fillRect(0,h-20,w,20); c.fillStyle = '#221610'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitted(c,name,w-60,112); c.fillText(name,w/2,h/2+4); })}),0,2.03,.12,false);
            const bills = mesh(g,new T.PlaneGeometry(.52,.74),plain(0xffffff,.9,{map:picture(260,370,(c,w,h) => { c.fillStyle = '#ead9ad'; c.fillRect(0,0,w,h); c.fillStyle = '#a3271f'; c.font = `700 62px ${FONT}`; c.textAlign = 'center'; c.fillText('VS',w/2,h*.56); c.fillStyle = '#241711'; for (const [x,y,s] of [[70,100,1],[190,270,1.15]]) { c.beginPath(); c.arc(x,y,42*s,0,TAU); c.arc(x-34*s,y-38*s,21*s,0,TAU); c.arc(x+34*s,y-38*s,21*s,0,TAU); c.fill(); } })}),1.18,1.12,.1,false); bills.rotation.z = -.06;
            const light = pool(g,0xffa23a,.5); let swing = 0;
            return {group:g,tick(time) { swing = .06*Math.sin(time*2.1); bell.rotation.z = swing; light.material.opacity = .42+.1*Math.sin(time*11)*Math.sin(time*3.7); }};
        },
        // The cheese vault: its door does not close any more. The cat knows why.
        heist() {
            const g = new T.Group(), kit = new Kit(831,{ground:.8}), door = new T.Group(), plate = new Kit(832,{ground:1});
            for (let i=0;i<14;i++) { const a = i*TAU/14; kit.box('iron',.72*Math.cos(a),.84+.72*Math.sin(a),.07,.36,.2,.2,{rz:a+Math.PI/2,soft:.03}); kit.rivet(.72*Math.cos(a),.84+.72*Math.sin(a),.18,.03,'brass'); }
            mesh(g,new T.CircleGeometry(.66,36),new T.MeshBasicMaterial({color:0x3a1d08}),0,.84,.03,false); const shine = mesh(g,new T.PlaneGeometry(1.3,1.3),add(0xffc247,.9),0,.84,.04,false); shine.material.map = spot;
            for (const [x,y,s] of [[-.2,.36,.62],[.22,.36,.62],[0,.6,.62]]) { const w = cheeseWheel(); w.position.set(x,y,.06); w.scale.set(s*.6,s,s*.4); w.rotation.y = 1.2; g.add(w); }
            plate.add('iron',new T.CylinderGeometry(.66,.66,.14,40),0,0,0,Math.PI/2); plate.add('steel',new T.CylinderGeometry(.54,.54,.05,40),0,0,.08,Math.PI/2); plate.add('brass',new T.TorusGeometry(.26,.03,10,34),0,0,.19); plate.rod('brass',0,0,.15,.06,.14,{rx:Math.PI/2}); for (let i=0;i<4;i++) plate.rod('brass',0,0,.19,.018,.66,{rz:i*Math.PI/4}); for (let i=0;i<10;i++) plate.rivet(.6*Math.cos(i*TAU/10),.6*Math.sin(i*TAU/10),.08,.03,'brass');
            const leaf = plate.build(); leaf.position.x = .66; door.add(leaf); door.position.set(-.66,.84,.2); door.rotation.y = -.75; g.add(door,kit.build());
            const name = t('heist.title'); mesh(g,new T.PlaneGeometry(1.7,.44),plain(0xffffff,.45,{metalness:.25,map:picture(768,200,(c,w,h) => { const b = c.createLinearGradient(0,0,0,h); b.addColorStop(0,'#f0c766'); b.addColorStop(1,'#b57d25'); c.fillStyle = b; c.fillRect(0,0,w,h); c.strokeStyle = '#5b360e'; c.lineWidth = 9; c.strokeRect(12,12,w-24,h-24); c.fillStyle = '#3a2008'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitted(c,name,w-80,112); c.fillText(name,w/2,h/2+5); })}),0,2.08,.12,false);
            const light = pool(g,0xffb23a,.6);
            return {group:g,tick(time) { door.rotation.y = -.75+.05*Math.sin(time*.8); light.material.opacity = .55+.05*Math.sin(time*3); }};
        }
    };
    return Object.fromEntries(Object.entries(doors).map(([id,make]) => [id,make()]));
}
const chipMaps = new Map();
function chips(color) { if (!chipMaps.has(color)) chipMaps.set(color,{edge:chipEdge(color),face:chipFace(color)}); return chipMaps.get(color); }
let glove = null; const keepGlove = () => glove ??= new T.MeshPhysicalMaterial({color:0xc42a22,roughness:.35,clearcoat:.6});
/** At most one side door in a room, on the far wall to the left (0) or right (1). Most rooms have none. */
export const NEIGHBOURS = {range:['fight',0],laundry:['lab',0],pantry:['heist',0],lounge:['casino',1]};
