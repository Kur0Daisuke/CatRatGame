import {dice} from './heistProps.js';
import {mesh,picture,plain} from './ratshotProps.js';
import * as T from 'three';

// Films the rats have seen, more or less. The titles stay in English, like the posters in the casino.
const TAU = Math.PI*2, SERIF = 'Georgia,"Times New Roman",serif', BOLD = 'Oswald,Impact,sans-serif';
function rat(c,x,y,s,color) {
    c.fillStyle = color; for (const m of [-1,1]) { c.beginPath(); c.arc(x+m*s*.55,y-s*.62,s*.36,0,TAU); c.fill(); }
    c.beginPath(); c.ellipse(x,y,s*.62,s*.76,0,0,TAU); c.fill(); c.beginPath(); c.moveTo(x-s*1.1,y+s*2.1); c.quadraticCurveTo(x-s,y+s*.75,x,y+s*.6); c.quadraticCurveTo(x+s,y+s*.75,x+s*1.1,y+s*2.1); c.fill();
}
const rays = (c,x,y,color,n = 14) => { c.save(); c.globalAlpha = .22; c.fillStyle = color; for (let i=0;i<n;i++) { const a = i*TAU/n; c.beginPath(); c.moveTo(x,y); c.arc(x,y,700,a,a+TAU/n/2); c.fill(); } c.restore(); };
const shades = (c,x,y,s,shine = '#8fd0ff') => { for (const m of [-1,1]) { c.fillStyle = '#080808'; c.beginPath(); c.ellipse(x+m*s*.27,y-s*.1,s*.25,s*.17,m*.12,0,TAU); c.fill(); c.strokeStyle = shine; c.lineWidth = 3; c.beginPath(); c.moveTo(x+m*s*.27-s*.12,y-s*.06); c.lineTo(x+m*s*.27+s*.02,y-s*.2); c.stroke(); } c.fillStyle = '#080808'; c.fillRect(x-s*.12,y-s*.17,s*.24,s*.05); };
/** Ground colours top and bottom, ink, title, tagline, and what is on it. */
const FILMS = {
    paws:['#dff0f2','#0f5a80','#c4221f','PAWS','You’ll never leave the kitchen again',(c,w) => {
        c.fillStyle = '#1b7fa8'; c.fillRect(0,170,w,400); c.fillStyle = '#c9e9ef'; for (let x=0;x<w;x+=40) { c.beginPath(); c.arc(x+20,170,22,Math.PI,TAU); c.fill(); }
        c.fillStyle = '#7a5138'; c.beginPath(); c.ellipse(w*.62,158,48,14,-.05,0,TAU); c.arc(w*.62+48,146,13,0,TAU); c.arc(w*.62+42,132,8,0,TAU); c.fill();
        c.fillStyle = '#33383d'; c.beginPath(); c.moveTo(w/2,215); c.bezierCurveTo(w/2+95,250,w/2+125,390,w/2+130,470); c.lineTo(w/2-130,470); c.bezierCurveTo(w/2-125,390,w/2-95,250,w/2,215); c.fill(); for (const m of [-1,1]) { c.beginPath(); c.moveTo(w/2+m*88,330); c.lineTo(w/2+m*112,236); c.lineTo(w/2+m*30,268); c.fill(); }
        c.fillStyle = '#3a0c10'; c.beginPath(); c.ellipse(w/2,372,66,72,0,0,TAU); c.fill(); c.fillStyle = '#fff'; for (let i=-3;i<4;i++) { c.beginPath(); c.moveTo(w/2+i*17-9,312+Math.abs(i)*7); c.lineTo(w/2+i*17+9,312+Math.abs(i)*7); c.lineTo(w/2+i*17,346+Math.abs(i)*4); c.fill(); } c.fillStyle = '#ffe14f'; for (const m of [-1,1]) { c.beginPath(); c.ellipse(w/2+m*52,284,13,8,m*.4,0,TAU); c.fill(); }
    }],
    ratrix:['#02110a','#000','#7dff8a','THE RATRIX','Take the red cheese',(c,w) => {
        const r = dice(3); c.font = '20px monospace'; c.textAlign = 'center'; for (let x=10;x<w;x+=20) { const top = r(-200,300); for (let y=0;y<24;y++) { c.fillStyle = `rgba(90,255,130,${Math.max(.05,r(.1,.75)*(y/24))})`; c.fillText('アカチーズ01ネコ7Z'[Math.floor(r(0,10.99))],x,top+y*20); } } rat(c,w/2,240,88,'#12422a'); shades(c,w/2,240,88,'#7dff8a'); for (const [x,color] of [[w*.24,'#e0352b'],[w*.76,'#3a86ff']]) { c.fillStyle = color; c.beginPath(); c.moveTo(x-30,420); c.lineTo(x+30,396); c.lineTo(x+30,430); c.lineTo(x-30,434); c.fill(); }
    }],
    topcheese:['#f28a3a','#4a1a4c','#ffe9b8','TOP CHEESE','I feel the need. The need for swiss.',(c,w) => {
        c.fillStyle = '#ffd36a'; c.beginPath(); c.arc(w/2,240,130,0,TAU); c.fill(); for (const [x,y,s] of [[80,90,1],[300,60,.7]]) { c.fillStyle = '#2a1230'; c.beginPath(); c.moveTo(x-40*s,y); c.lineTo(x+44*s,y-10*s); c.lineTo(x+4*s,y+6*s); c.lineTo(x-12*s,y+26*s); c.fill(); } rat(c,w/2,245,92,'#2b1420'); shades(c,w/2,245,92,'#ffb04a'); c.fillStyle = '#6d4a26'; c.beginPath(); c.moveTo(w/2-104,440); c.lineTo(w/2-40,330); c.lineTo(w/2,390); c.lineTo(w/2+40,330); c.lineTo(w/2+104,440); c.fill();
    }],
    shawshank:['#5a7d92','#161c22','#f1e6cf','THE SHAWSHANK','Reduction. Nineteen years. One spoon.',(c,w) => {
        const r = dice(8); c.strokeStyle = '#d7ecf566'; c.lineWidth = 2; for (let i=0;i<130;i++) { const x = r(0,w), y = r(0,460); c.beginPath(); c.moveTo(x,y); c.lineTo(x-7,y+30); c.stroke(); } const g = c.createLinearGradient(w*.7,0,w*.4,460); g.addColorStop(0,'#fff8'); g.addColorStop(1,'#fff0'); c.fillStyle = g; c.beginPath(); c.moveTo(w*.7,0); c.lineTo(w*.95,460); c.lineTo(w*.05,460); c.fill(); rat(c,w/2,275,64,'#0c1014'); c.strokeStyle = '#0c1014'; c.lineWidth = 24; c.lineCap = 'round'; for (const m of [-1,1]) { c.beginPath(); c.moveTo(w/2+m*48,350); c.lineTo(w/2+m*125,235); c.stroke(); }
    }],
    snack:['#e0a040','#5a2408','#fff0c4','RAIDERS','of the lost snack',(c,w) => {
        rays(c,w/2,230,'#fff0a0'); c.fillStyle = '#7c1a14'; c.beginPath(); c.arc(w*.68,190,105,0,TAU); c.fill(); c.fillStyle = '#f0c040'; c.fillRect(w*.68-105,176,210,30); rat(c,w*.36,290,70,'#2a1208'); c.fillStyle = '#4a2a12'; c.beginPath(); c.ellipse(w*.36,252,82,15,-.05,0,TAU); c.fill(); c.beginPath(); c.moveTo(w*.36-42,250); c.lineTo(w*.36-34,200); c.quadraticCurveTo(w*.36,214,w*.36+34,196); c.lineTo(w*.36+44,250); c.fill(); c.strokeStyle = '#2a1208'; c.lineWidth = 6; c.beginPath(); c.moveTo(w*.36+70,360); c.bezierCurveTo(w*.75,300,w*.6,430,w*.9,390); c.stroke();
    }],
    grate:['#8c9a5a','#26301a','#fff3cf','THE GRATE','Escape',(c,w) => {
        c.fillStyle = '#c9d0d2'; c.beginPath(); c.moveTo(w/2-76,430); c.lineTo(w/2-48,150); c.lineTo(w/2+48,150); c.lineTo(w/2+76,430); c.fill(); c.fillStyle = '#59645f'; for (let y=0;y<9;y++) for (let x=-2;x<3;x++) { c.beginPath(); c.ellipse(w/2+x*22+(y%2)*8-4,176+y*28,6,8,.5,0,TAU); c.fill(); } c.strokeStyle = '#c9d0d2'; c.lineWidth = 14; c.beginPath(); c.arc(w/2,150,38,Math.PI,TAU); c.stroke(); for (let i=0;i<3;i++) rat(c,62+i*132,395,30,'#1a2012');
    }],
    codfather:['#1a1412','#000','#f1e4cf','THE CODFATHER','A cheese you can’t refuse',(c,w) => {
        c.fillStyle = '#b8b2a4'; c.beginPath(); c.ellipse(w/2,240,130,60,0,0,TAU); c.fill(); c.beginPath(); c.moveTo(w/2-115,240); c.lineTo(w/2-180,180); c.lineTo(w/2-166,240); c.lineTo(w/2-180,300); c.fill(); c.fillStyle = '#120c0a'; c.beginPath(); c.arc(w/2+82,222,11,0,TAU); c.fill(); c.strokeStyle = '#120c0a'; c.lineWidth = 6; c.beginPath(); c.arc(w/2+118,282,34,Math.PI*1.1,Math.PI*1.6); c.stroke(); c.fillStyle = '#c4221f'; c.beginPath(); c.arc(w/2+30,330,17,0,TAU); c.fill(); c.strokeStyle = '#f1e4cf'; c.lineWidth = 2; for (let i=0;i<5;i++) { c.beginPath(); c.moveTo(w/2-70+i*35,0); c.lineTo(w/2-70+i*35,186); c.stroke(); } c.fillStyle = '#f1e4cf'; c.fillRect(w/2-86,64,172,16);
    }],
    casablanket:['#c9b48c','#4a3524','#2a1a10','CASABLANKET','Here’s looking at stew, kid',(c,w) => {
        rat(c,w*.38,270,72,'#2a1a10'); c.beginPath(); c.ellipse(w*.38,222,80,14,-.1,0,TAU); c.fill(); c.beginPath(); c.moveTo(w*.38-44,222); c.lineTo(w*.38-34,166); c.lineTo(w*.38+38,160); c.lineTo(w*.38+46,216); c.fill(); rat(c,w*.68,292,60,'#6a4a34'); c.fillStyle = '#c4221f'; c.beginPath(); c.moveTo(w*.68,346); c.lineTo(w*.68-16,336); c.lineTo(w*.68-16,358); c.lineTo(w*.68+16,336); c.lineTo(w*.68+16,358); c.fill(); c.fillStyle = '#2a1a10'; c.beginPath(); c.moveTo(60,70); c.lineTo(190,58); c.lineTo(120,78); c.lineTo(108,108); c.fill();
    }],
    madmouse:['#ff9a2a','#8c2a08','#fff0c4','MAD MOUSE','Furry road',(c,w) => {
        rays(c,w/2,180,'#ffe08a',10); c.fillStyle = '#5a1c08'; c.beginPath(); c.moveTo(0,460); c.quadraticCurveTo(90,340,w/2,360); c.quadraticCurveTo(300,350,w,460); c.fill(); c.fillStyle = '#1c0e08'; c.fillRect(w/2-105,300,210,66); c.fillRect(w/2-60,252,120,54); for (const x of [-80,80]) { c.beginPath(); c.arc(w/2+x,376,40,0,TAU); c.fill(); } c.fillStyle = '#d8d2c4'; for (let i=-4;i<5;i++) { c.beginPath(); c.moveTo(w/2+i*24-7,366); c.lineTo(w/2+i*24+7,366); c.lineTo(w/2+i*24,396); c.fill(); } rat(c,w/2,205,34,'#1c0e08'); c.fillStyle = '#ffd23a'; for (const m of [-1,1]) { c.beginPath(); c.arc(w/2+m*88,328,12,0,TAU); c.fill(); }
    }],
    piehard:['#24405c','#0a0f18','#ffd27a','PIE HARD','Yippee-ki-yay, Mister Falcon',(c,w) => {
        c.fillStyle = '#0a1420'; c.fillRect(w/2-85,40,170,430); c.fillStyle = '#ffce6a'; const r = dice(12); for (let y=0;y<13;y++) for (let x=0;x<6;x++) if (r() < .5) c.fillRect(w/2-72+x*25,56+y*30,15,17); c.fillStyle = '#ff7a2a'; for (const [x,y,s] of [[w/2+20,70,60],[w/2-40,50,42],[w/2+76,96,36]]) { c.beginPath(); for (let i=0;i<14;i++) { const a = i*TAU/14, l = i%2 ? s : s*.55; c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l); } c.fill(); } rat(c,w*.5,330,66,'#5b7f9e'); c.fillStyle = '#e8b04a'; c.beginPath(); c.ellipse(w/2,404,72,16,0,0,TAU); c.fill(); c.fillStyle = '#b5762a'; c.fillRect(w/2-58,404,116,20);
    }]
};
export const filmPoster = id => picture(384,560,(c,w,h) => {
    const [top,bottom,ink,title,tag,draw] = FILMS[id], sky = c.createLinearGradient(0,0,0,h); sky.addColorStop(0,top); sky.addColorStop(1,bottom); c.fillStyle = sky; c.fillRect(0,0,w,h);
    c.save(); draw(c,w,h); c.restore(); const foot = c.createLinearGradient(0,400,0,470); foot.addColorStop(0,bottom+(bottom.length > 4 ? '00' : '0')); foot.addColorStop(1,bottom); c.fillStyle = foot; c.fillRect(0,400,w,h-400);
    c.fillStyle = id === 'casablanket' ? '#f3e4c2' : ink; c.textAlign = 'center'; let size = 70; do c.font = `700 ${size--}px ${BOLD}`; while (c.measureText(title).width > w-46); c.fillText(title,w/2,502); size = 23; if (id === 'paws') c.fillStyle = '#f3fbff'; do c.font = `italic ${size--}px ${SERIF}`; while (c.measureText(tag).width > w-46); c.fillText(tag,w/2,533);
    c.strokeStyle = '#f3e4c2'; c.lineWidth = 10; c.strokeRect(5,5,w-10,h-10);
    // Folds, wear and four nails.
    const r = dice(id.length*5+2); c.fillStyle = '#ffffff14'; c.fillRect(w/2-1,0,3,h); c.fillRect(0,h/2-1,w,3); for (let i=0;i<260;i++) { c.fillStyle = r() < .5 ? '#fff1' : '#0002'; c.fillRect(r(0,w),r(0,h),r(1,14),r(1,3)); }
});
/** Which posters hang where: far left and far right of the door, then the long wall. Null leaves the bricks bare. */
export const BILLS = {
    range:[null,'topcheese','piehard'],mess:['grate',null,null],corks:['ratrix',null,'codfather'],laundry:[null,'paws',null],maps:['snack',null,null],bunks:[null,null,null],pantry:[null,'codfather',null],lounge:['casablanket',null,null],garage:['madmouse','piehard',null]
};
export function hangPosters(room,parent,hx,hz) {
    BILLS[room].forEach((id,i) => { if (!id) return; const m = mesh(parent,new T.PlaneGeometry(.96,1.4),plain(0xffffff,.75,{map:filmPoster(id)}),i === 2 ? -hx+.06 : i ? 5 : -5,1.12,i === 2 ? 1 : -hz+.06,false); m.rotation.set(0,i === 2 ? Math.PI/2 : 0,.03*(i-1)); });
}
/** Set pieces from films every rat can quote. */
export const SCENES = {
    // A poster hangs by one corner. Behind it is the work of a very patient rat.
    bunks(g,hx,hz) {
        const at = new T.Group(); at.position.set(5,0,-hz+.05); g.add(at); const r = dice(31), hole = new T.Shape(); for (let i=0;i<16;i++) { const a = i*TAU/16, d = r(.34,.44); hole[i ? 'lineTo' : 'moveTo'](Math.cos(a)*d,1.02+Math.sin(a)*d*1.15); }
        mesh(at,new T.ShapeGeometry(hole),new T.MeshBasicMaterial({color:0x7a5232}),0,-.02,.008,false).scale.setScalar(1.04); mesh(at,new T.ShapeGeometry(hole),new T.MeshBasicMaterial({color:0x060403}),0,0,.014,false); mesh(at,new T.PlaneGeometry(.14,.14),new T.MeshBasicMaterial({color:0xffd98a}),.05,1.1,.018,false);
        // One corner has come loose, so the paper curls away from the hole.
        const sheet = new T.PlaneGeometry(.96,1.4,12,16), p = sheet.attributes.position; for (let i=0;i<p.count;i++) { const u = Math.max(0,(p.getX(i)+.48)*.7+(.7-p.getY(i))*.45-.35); p.setZ(i,u*u*.9); p.setX(i,p.getX(i)-u*u*.55); } sheet.computeVertexNormals(); const m = mesh(at,sheet,plain(0xffffff,.8,{map:filmPoster('shawshank'),side:T.DoubleSide}),-.3,1.17,.05); m.rotation.z = .1;
        const spoon = new T.Group(); spoon.position.set(.55,.03,.35); spoon.rotation.set(Math.PI/2,0,.7); at.add(spoon); const tin = plain(0xc9d0d4,.25,{metalness:.8}); mesh(spoon,new T.CylinderGeometry(.018,.018,.5,8),tin); mesh(spoon,new T.SphereGeometry(.09,14,10),tin,0,.32,0).scale.set(1,1.4,.35);
        for (let i=0;i<9;i++) mesh(at,new T.IcosahedronGeometry(r(.03,.08)),plain(0x6b4a35,.95),r(-.5,.5),.03,r(.12,.45));
    },
    // A golden cheese, a pedestal, and a bag of sand that weighs almost the same.
    maps(g,hx,hz) {
        const at = new T.Group(); at.position.set(5,0,-hz+.75); g.add(at); const stone = plain(0x8d8069,.9), gold = plain(0xffc53a,.22,{metalness:.7,emissive:0x7a4a08});
        for (const [r,y,h] of [[.42,.06,.12],[.34,.18,.12],[.26,.5,.55],[.35,.82,.1]]) mesh(at,new T.CylinderGeometry(r,r*1.04,h,8),stone,0,y,0);
        const w = new T.Shape(); w.moveTo(-.2,0); w.lineTo(.2,0); w.lineTo(.2,.24); w.closePath(); const idol = mesh(at,new T.ExtrudeGeometry(w,{depth:.2,bevelEnabled:true,bevelSize:.015,bevelThickness:.015,bevelSegments:2}),gold,0,.89,-.1); idol.rotation.y = -.5; for (const s of [-1,1]) mesh(at,new T.SphereGeometry(.035,10,8),plain(0x3a2208,.5),s*.05,1.0,.13);
        const bag = mesh(at,new T.SphereGeometry(.13,16,12),plain(0xb09468,.95),.55,.11,.25); bag.scale.set(1,.85,1); mesh(at,new T.ConeGeometry(.06,.1,10),plain(0xb09468,.95),.55,.24,.25).rotation.x = Math.PI;
        const shaft = mesh(at,new T.ConeGeometry(.6,2.7,24,1,true),new T.MeshBasicMaterial({color:0xffe2a0,transparent:true,opacity:.1,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}),0,1.4,0,false); shaft.name = 'shaft';
    },
    // Film night. The leader never gets to the film.
    lounge(g,hx,hz) {
        const steel = plain(0x3c4046,.4,{metalness:.6}), at = new T.Group(); at.position.set(-hx+.7,0,3.2); at.rotation.y = Math.PI; g.add(at); for (const [x,z] of [[-.18,-.18],[.18,-.18],[0,.22]]) { const leg = mesh(at,new T.CylinderGeometry(.02,.02,.8,8),steel,x,.4,z); leg.rotation.set(z*.5,0,-x*.5); }
        mesh(at,new T.BoxGeometry(.24,.32,.44),steel,0,.95,0); mesh(at,new T.CylinderGeometry(.06,.07,.16,18),steel,0,.98,.28).rotation.x = Math.PI/2; for (const [y,z] of [[1.28,-.14],[1.3,.2]]) { const reel = mesh(at,new T.TorusGeometry(.17,.03,8,28),steel,.14,y,z); reel.rotation.y = Math.PI/2; for (let i=0;i<3;i++) mesh(at,new T.BoxGeometry(.02,.32,.03),steel,.14,y,z).rotation.x = i*Math.PI/3; }
        const count = [3,2,1].map(n => picture(320,240,(c,w,h) => { c.fillStyle = '#e9e0c8'; c.fillRect(0,0,w,h); c.strokeStyle = '#2a241c'; c.lineWidth = 3; c.beginPath(); c.moveTo(0,h/2); c.lineTo(w,h/2); c.moveTo(w/2,0); c.lineTo(w/2,h); c.stroke(); for (const r of [78,96]) { c.beginPath(); c.arc(w/2,h/2,r,0,TAU); c.stroke(); } c.fillStyle = '#2a241c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 130px ${BOLD}`; c.fillText(String(n),w/2,h/2+8); }));
        const screen = mesh(g,new T.PlaneGeometry(1.7,1.25),new T.MeshBasicMaterial({map:count[0]}),-hx+.07,1.25,1,false); screen.rotation.y = Math.PI/2; mesh(g,new T.PlaneGeometry(1.86,1.41),plain(0x151214,.9),-hx+.06,1.25,1,false).rotation.y = Math.PI/2;
        return time => { screen.material.map = count[Math.floor(time)%3]; screen.material.color.setScalar(.82+.12*Math.sin(time*37)*Math.sin(time*11)); };
    }
};
