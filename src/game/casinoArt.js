import * as T from 'three';
import {dice} from './heistProps.js';

// Everything printed, woven or painted in the casino is drawn once on a canvas.
const TAU = Math.PI*2;

export function paint(w, h, draw, {repeat = false, color = true} = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    draw(canvas.getContext('2d'),w,h);
    const map = new T.CanvasTexture(canvas);
    if (color) map.colorSpace = T.SRGBColorSpace;
    if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 8;
    return map;
}

/** Fibres, dust and wear. */
function grain(ctx, w, h, count, alpha, seed, long = 1) {
    // Written straight into the pixels: a hundred thousand rectangles would hold up the door.
    const r = dice(seed), image = ctx.getImageData(0,0,w,h), px = image.data;
    for (let i=0;i<count;i++) {
        const light = r() < .5, a = light ? r(0,alpha) : r(0,alpha*1.4), x = r(0,w)|0, y = r(0,h)|0, tall = Math.max(1,Math.round(r(.6,1.8)*long)), wide = r() < .3 ? 2 : 1;
        for (let v=y;v<Math.min(h,y+tall);v++) for (let u=x;u<Math.min(w,x+wide);u++) { const k = (v*w+u)*4; px[k] += ((light ? 255 : 0)-px[k])*a; px[k+1] += ((light ? 240 : 0)-px[k+1])*a; px[k+2] += ((light ? 215 : 0)-px[k+2])*a; }
    }
    ctx.putImageData(image,0,0);
}
function fishbone(ctx, x, y, s, turn = 0) {
    ctx.save(); ctx.translate(x,y); ctx.rotate(turn); ctx.scale(s,s);
    ctx.lineWidth = .1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-1,0); ctx.lineTo(.75,0);
    for (let i=0;i<4;i++) { const q = -.55+i*.32, l = .28+.09*i; ctx.moveTo(q-.08,-l); ctx.lineTo(q+.06,0); ctx.lineTo(q-.08,l); }
    ctx.moveTo(-1.3,-.32); ctx.lineTo(-1,0); ctx.lineTo(-1.3,.32); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(.7,-.36); ctx.quadraticCurveTo(1.35,-.2,1.42,0); ctx.quadraticCurveTo(1.35,.2,.7,.36); ctx.closePath(); ctx.fill();
    ctx.restore();
}
export function paw(ctx, x, y, s) {
    ctx.beginPath(); ctx.ellipse(x,y+.25*s,.42*s,.34*s,0,0,TAU); ctx.fill();
    for (const [a,b,k] of [[-.52,-.1,.17],[-.2,-.42,.19],[.2,-.42,.19],[.52,-.1,.17]]) { ctx.beginPath(); ctx.ellipse(x+a*s,y+b*s,k*s*.8,k*s*1.15,a*.5,0,TAU); ctx.fill(); }
}

/** Speakeasy carpet: overlapping gold fans with a fishbone or a paw in each. */
export const carpetMap = () => paint(1024,1024,(ctx,w) => {
    ctx.fillStyle = '#4a0f1e'; ctx.fillRect(0,0,w,w);
    const s = w/4;
    for (let row=0;row<=8;row++) for (let col=-1;col<=4;col++) {
        const x = (col+(row%2)*.5+.5)*s, y = row*s/2;
        for (const [k,color] of [[.5,'#b98a3e'],[.482,row%2 ? '#5b1326' : '#3a0b1b'],[.4,'#8f6430'],[.388,row%2 ? '#6a1a2c' : '#4a0f1e'],[.29,'#8f6430'],[.281,'#2c0815']]) {
            ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x,y,s*k,Math.PI,TAU); ctx.fill();
        }
        ctx.strokeStyle = '#7d5527'; ctx.lineWidth = 2;
        for (let i=1;i<9;i++) { const a = Math.PI+i*Math.PI/9; ctx.beginPath(); ctx.moveTo(x+Math.cos(a)*s*.3,y+Math.sin(a)*s*.3); ctx.lineTo(x+Math.cos(a)*s*.385,y+Math.sin(a)*s*.385); ctx.stroke(); }
        ctx.fillStyle = ctx.strokeStyle = '#d2a659';
        if ((row+col)%2) paw(ctx,x,y-s*.13,s*.11); else fishbone(ctx,x,y-s*.12,s*.09);
    }
    grain(ctx,w,w,90000,.16,5,2.2);
},{repeat:true});

/** Damask wallpaper with a crowned cat head. */
export const wallpaperMap = () => paint(512,1024,(ctx,w,h) => {
    ctx.fillStyle = '#3d1226'; ctx.fillRect(0,0,w,h);
    for (let i=0;i<w;i+=64) { ctx.fillStyle = i%128 ? '#45162c' : '#391023'; ctx.fillRect(i,0,64,h); }
    const crest = (x,y) => {
        ctx.save(); ctx.translate(x,y);
        ctx.strokeStyle = '#7d3b4c'; ctx.fillStyle = '#743546'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        for (const m of [-1,1]) {
            ctx.save(); ctx.scale(m,1);
            ctx.beginPath(); ctx.moveTo(0,190); ctx.bezierCurveTo(120,150,140,60,70,40); ctx.bezierCurveTo(30,30,30,90,70,86); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(6,-190); ctx.bezierCurveTo(110,-160,130,-90,78,-74); ctx.bezierCurveTo(44,-66,48,-108,78,-104); ctx.stroke();
            for (let i=0;i<4;i++) { ctx.beginPath(); ctx.ellipse(104-i*13,120+i*22,24,9,-.7,0,TAU); ctx.fill(); }
            ctx.beginPath(); ctx.moveTo(10,-34); ctx.lineTo(48,-62); ctx.lineTo(50,-10); ctx.fill();
            ctx.restore();
        }
        ctx.beginPath(); ctx.ellipse(0,0,52,44,0,0,TAU); ctx.fill();
        ctx.fillStyle = '#3d1226'; for (const m of [-1,1]) { ctx.beginPath(); ctx.ellipse(m*20,-4,8,11,0,0,TAU); ctx.fill(); }
        ctx.fillStyle = '#9c6a48'; ctx.beginPath(); ctx.moveTo(-34,-62); ctx.lineTo(-40,-96); ctx.lineTo(-16,-78); ctx.lineTo(0,-106); ctx.lineTo(16,-78); ctx.lineTo(40,-96); ctx.lineTo(34,-62); ctx.fill();
        ctx.restore();
    };
    crest(w/2,h/4); crest(0,h*.75); crest(w,h*.75);
    grain(ctx,w,h,42000,.1,9);
},{repeat:true});

const SERIF = 'Georgia,"Times New Roman",serif';
const CLOTH = {snap:['#4a2314','#1a0c08'],cups:['#0d5a45','#063327'],blackjack:['#0f5a40','#062d22'],poker:['#123f63','#08203a'],lair:['#4a0d1c','#1a0409']};
/** Printed cloth for one table. The drawing covers the whole oval, player side down. */
export const clothMap = (kind, title) => paint(1536,1024,(ctx,w,h) => {
    const [light,dark] = CLOTH[kind], fade = ctx.createRadialGradient(w/2,h*.52,60,w/2,h/2,w*.56);
    fade.addColorStop(0,light); fade.addColorStop(1,dark);
    ctx.fillStyle = fade; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle = ctx.fillStyle = '#e4c078'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = .82; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(w/2,h/2,w*.445,h*.43,0,0,TAU); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(w/2,h/2,w*.432,h*.413,0,0,TAU); ctx.stroke();
    // The house name bends across the cloth.
    ctx.font = `bold 62px ${SERIF}`;
    const letters = [...title], widths = letters.map(c => ctx.measureText(c).width+5), long = widths.reduce((a,b) => a+b,0), R = 900;
    let a = -long/2/R;
    letters.forEach((c,i) => { a += widths[i]/2/R; ctx.save(); ctx.translate(w/2+Math.sin(a)*R,h*(kind === 'blackjack' ? .5 : .28)-R*(1-Math.cos(a))*-1+0); ctx.rotate(-a*-1); ctx.fillText(c,0,0); ctx.restore(); a += widths[i]/2/R; });
    ctx.globalAlpha = .55; ctx.lineWidth = 4;
    if (kind === 'poker') for (let i=0;i<5;i++) { ctx.beginPath(); ctx.roundRect(w/2+(i-2)*158-68,h*.41,136,190,14); ctx.stroke(); }
    if (kind === 'blackjack') { ctx.beginPath(); ctx.arc(w/2,h*.83,64,0,TAU); ctx.stroke(); paw(ctx,w/2,h*.83,56); }
    if (kind === 'cups') for (const s of [-1,1]) fishbone(ctx,w/2+s*430,h*.62,56,s > 0 ? Math.PI : 0);
    ctx.globalAlpha = 1;
    grain(ctx,w,h,120000,.13,kind.length+3,1.6);
});

/** The Don's own cloth: a gold web of fishbones, worn thin where his guests hold on. */
export const lairCloth = () => paint(1536,1024,(ctx,w,h) => {
    const [light,dark] = CLOTH.lair, fade = ctx.createRadialGradient(w/2,h*.5,40,w/2,h/2,w*.55);
    fade.addColorStop(0,light); fade.addColorStop(1,dark); ctx.fillStyle = fade; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle = ctx.fillStyle = '#c79a52'; ctx.globalAlpha = .7;
    for (const [k,width] of [[.45,5],[.436,2]]) { ctx.lineWidth = width; ctx.beginPath(); ctx.ellipse(w/2,h/2,w*k,h*(k-.015),0,0,TAU); ctx.stroke(); }
    ctx.globalAlpha = .3; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(w/2,h/2,150,0,TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(w/2,h/2,138,0,TAU); ctx.stroke();
    for (let i=0;i<8;i++) { const a = i*TAU/8; fishbone(ctx,w/2+Math.cos(a)*225,h/2+Math.sin(a)*205,34,a); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `bold 150px ${SERIF}`; ctx.fillText('D',w/2,h/2+6);
    // Claws, at the guest's side
    ctx.lineCap = 'round';
    for (const x of [470,980]) for (let i=0;i<4;i++) { ctx.globalAlpha = .55; ctx.strokeStyle = '#0a0203'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x+i*24,h*.8); ctx.quadraticCurveTo(x+i*24-10,h*.86,x+i*26,h*.93-i%2*12); ctx.stroke(); ctx.globalAlpha = .35; ctx.strokeStyle = '#a05a4a'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.globalAlpha = 1; grain(ctx,w,h,120000,.14,21,1.6);
});

/** A tabby coat laid flat, seen from its back: head up, four paws out, the tail hanging. */
export function peltMap() {
    const W = 1024, H = 686, r = dice(61), c = W/2;
    const half = [[0,40],[34,44],[52,52],[96,6],[112,86],[122,128],[112,172],[150,186],[236,168],[330,120],[404,84],[444,92],[448,140],[396,186],[310,236],[262,270],[250,330],[262,392],[320,436],[404,496],[446,548],[436,596],[392,596],[318,548],[238,508],[160,500],[84,520],[34,556],[26,600],[22,650],[8,680]];
    const right = half.map(([x,y]) => [c+x,y]), left = half.map(([x,y]) => [c-x,y]).reverse(), line = [...right,...left];
    const hidePath = ctx => { ctx.beginPath(); line.forEach(([x,y],i) => { const [nx,ny] = line[(i+1)%line.length]; if (!i) ctx.moveTo((x+nx)/2,(y+ny)/2); else ctx.quadraticCurveTo(x,y,(x+nx)/2,(y+ny)/2); }); ctx.closePath(); };
    const strokes = (ctx,count,color,long,wide) => { for (let i=0;i<count;i++) { const x = r(30,W-30), y = r(0,H), dx = (x-c)/c, a = Math.atan2(.55+Math.abs(y-300)/900,dx*1.5)+r(-.35,.35), l = r(.5,1)*long; ctx.strokeStyle = color(); ctx.lineWidth = r(.6,1)*wide; ctx.beginPath(); ctx.moveTo(x,y); ctx.quadraticCurveTo(x+Math.cos(a)*l*.5+r(-2,2),y+Math.sin(a)*l*.5,x+Math.cos(a)*l,y+Math.sin(a)*l); ctx.stroke(); } };
    const edge = ctx => { for (let i=0;i<line.length;i++) { const [x,y] = line[i], [nx,ny] = line[(i+1)%line.length], n = Math.hypot(nx-x,ny-y)/1.6|0; for (let k=0;k<n;k++) { const u = k/n, px = x+(nx-x)*u, py = y+(ny-y)*u, a = Math.atan2(py-300,px-c)+r(-.6,.6), l = r(7,20); ctx.strokeStyle = r() < .5 ? '#4a2c14' : '#7d5228'; ctx.lineWidth = r(1,2.6); ctx.beginPath(); ctx.moveTo(px-Math.cos(a)*9,py-Math.sin(a)*9); ctx.lineTo(px+Math.cos(a)*l*.6,py+Math.sin(a)*l*.6); ctx.stroke(); } } };
    const map = paint(W,H,ctx => {
        hidePath(ctx); ctx.fillStyle = '#6b431f'; ctx.fill(); edge(ctx);
        ctx.save(); hidePath(ctx); ctx.clip();
        const g = ctx.createRadialGradient(c,320,40,c,320,470); g.addColorStop(0,'#5a3617'); g.addColorStop(.5,'#8d5c2a'); g.addColorStop(1,'#c89a63'); ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
        // Tabby: a dark spine, ribs curling away from it, bars on the legs and the tail
        ctx.lineCap = 'round'; ctx.strokeStyle = '#1d0f07'; ctx.globalAlpha = .8;
        ctx.lineWidth = 34; ctx.beginPath(); ctx.moveTo(c,190); ctx.lineTo(c,560); ctx.stroke();
        for (const s of [-1,1]) {
            for (let i=0;i<9;i++) { const y = 206+i*35; ctx.lineWidth = 17-Math.abs(i-4)*1.2; ctx.beginPath(); ctx.moveTo(c+s*14,y); ctx.bezierCurveTo(c+s*90,y-34,c+s*150,y+12,c+s*(205+18*Math.sin(i*2)),y+(i-4)*9); ctx.stroke(); }
            for (let i=0;i<5;i++) { ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(c+s*(272+i*36),126-i*7); ctx.quadraticCurveTo(c+s*(300+i*34),176-i*9,c+s*(296+i*36),214-i*22); ctx.stroke(); ctx.beginPath(); ctx.moveTo(c+s*(262+i*38),424+i*24); ctx.quadraticCurveTo(c+s*(270+i*36),470+i*20,c+s*(246+i*38),520+i*20); ctx.stroke(); }
            ctx.lineWidth = 8; for (let i=0;i<3;i++) { ctx.beginPath(); ctx.moveTo(c+s*(10+i*16),58+i*4); ctx.quadraticCurveTo(c+s*(8+i*18),84,c+s*(18+i*18),104); ctx.stroke(); }
        }
        ctx.lineWidth = 11; for (let i=0;i<4;i++) { ctx.beginPath(); ctx.moveTo(c-30,580+i*25); ctx.lineTo(c+30,580+i*25); ctx.stroke(); }
        ctx.globalAlpha = 1;
        strokes(ctx,15000,() => { const k = r(); return k < .4 ? 'rgba(28,14,6,.4)' : k < .75 ? 'rgba(205,150,88,.32)' : 'rgba(240,205,155,.26)'; },20,1.7);
        // Empty eyes, stitched shut, and a bald nose
        for (const s of [-1,1]) { ctx.fillStyle = '#0d0504'; ctx.beginPath(); ctx.ellipse(c+s*46,128,21,9,s*.28,0,TAU); ctx.fill(); ctx.strokeStyle = '#b79a72'; ctx.lineWidth = 3; for (let i=-2;i<3;i++) { ctx.beginPath(); ctx.moveTo(c+s*46+i*8,117+i*s*2); ctx.lineTo(c+s*46+i*8+3,140+i*s*2); ctx.stroke(); } ctx.fillStyle = '#7a4237'; ctx.beginPath(); ctx.moveTo(c+s*84,40); ctx.lineTo(c+s*98,24); ctx.lineTo(c+s*104,74); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = '#4a201c'; ctx.beginPath(); ctx.moveTo(c-14,156); ctx.lineTo(c+14,156); ctx.lineTo(c,172); ctx.closePath(); ctx.fill();
        // Dried edges
        ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(52,10,8,.42)'; hidePath(ctx); ctx.stroke();
        ctx.restore();
    });
    const bump = paint(W/2,H/2,ctx => { ctx.scale(.5,.5); ctx.fillStyle = '#777'; ctx.fillRect(0,0,W,H); strokes(ctx,9000,() => r() < .5 ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.35)',22,2.4); },{color:false});
    return {map,bump};
}

/** Buttoned leather for the padded rail. */
export const leatherMap = () => paint(256,256,(ctx,w) => {
    ctx.fillStyle = '#8b8b8b'; ctx.fillRect(0,0,w,w);
    const r = dice(77);
    for (let i=0;i<2600;i++) { ctx.strokeStyle = `rgba(${r() < .5 ? '20,20,20' : '235,235,235'},${r(.05,.2)})`; ctx.beginPath(); ctx.arc(r(0,w),r(0,w),r(2,7),r(0,TAU),r(0,TAU)); ctx.stroke(); }
},{repeat:true,color:false});

const RANKS = '23456789TJQKA', SUITS = '♠♥♦♣';
export const CARD = {w:.27,h:.38};
const CELL = [160,224];
/** One picture holds all 52 faces and the back. */
let atlas = null;
export const cardAtlas = () => atlas ??= drawCards();
function drawCards() {
    const [cw,ch] = CELL, faces = {J:'♞',Q:'♛',K:'♚'};
    const map = paint(cw*13,ch*5,ctx => {
        const card = (x,y,draw) => { ctx.save(); ctx.translate(x,y); ctx.fillStyle = '#fbf4e2'; ctx.fillRect(0,0,cw,ch); draw(); ctx.restore(); };
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (let s=0;s<4;s++) for (let r=0;r<13;r++) card(r*cw,s*ch,() => {
            const suit = SUITS[s], label = RANKS[r] === 'T' ? '10' : RANKS[r];
            ctx.fillStyle = s === 1 || s === 2 ? '#b51a30' : '#1c1522';
            ctx.strokeStyle = '#d8c594'; ctx.lineWidth = 2; ctx.strokeRect(6,6,cw-12,ch-12);
            for (const turn of [0,1]) {
                ctx.save(); if (turn) { ctx.translate(cw,ch); ctx.rotate(Math.PI); }
                ctx.font = `bold ${label.length > 1 ? 44 : 52}px ${SERIF}`; ctx.fillText(label,31,36);
                ctx.font = '38px serif'; ctx.fillText(suit,31,76); ctx.restore();
            }
            ctx.font = `${faces[label] ? 104 : 96}px serif`; ctx.fillText(faces[label] ?? suit,cw/2+8,ch/2+4);
        });
        card(0,4*ch,() => {
            ctx.fillStyle = '#6d1429'; ctx.fillRect(9,9,cw-18,ch-18);
            ctx.strokeStyle = '#d9ac5c'; ctx.lineWidth = 1.5;
            for (let i=-ch;i<cw+ch;i+=15) { ctx.beginPath(); ctx.moveTo(i,9); ctx.lineTo(i+ch,ch+9); ctx.moveTo(i,ch-9); ctx.lineTo(i+ch,-9); ctx.save(); ctx.beginPath(); ctx.rect(12,12,cw-24,ch-24); ctx.clip(); ctx.beginPath(); ctx.moveTo(i,0); ctx.lineTo(i+ch,ch); ctx.moveTo(i,ch); ctx.lineTo(i+ch,0); ctx.stroke(); ctx.restore(); }
            ctx.fillStyle = '#6d1429'; ctx.beginPath(); ctx.arc(cw/2,ch/2,42,0,TAU); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#ecc67a'; paw(ctx,cw/2,ch/2,48);
        });
    });
    const place = (geo,col,row) => {
        const uv = geo.attributes.uv;
        for (let i=0;i<uv.count;i++) uv.setXY(i,(col+uv.getX(i))/13,1-(row+1-uv.getY(i))/5);
        return geo;
    };
    const shape = new T.Shape(), {w,h} = CARD, k = .022;
    shape.moveTo(-w/2+k,-h/2); shape.lineTo(w/2-k,-h/2); shape.quadraticCurveTo(w/2,-h/2,w/2,-h/2+k); shape.lineTo(w/2,h/2-k); shape.quadraticCurveTo(w/2,h/2,w/2-k,h/2);
    shape.lineTo(-w/2+k,h/2); shape.quadraticCurveTo(-w/2,h/2,-w/2,h/2-k); shape.lineTo(-w/2,-h/2+k); shape.quadraticCurveTo(-w/2,-h/2,-w/2+k,-h/2);
    const plain = () => { const geo = new T.ShapeGeometry(shape,3), p = geo.attributes.position, uv = geo.attributes.uv; for (let i=0;i<p.count;i++) uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5); return geo; };
    const cache = new Map();
    return {map,
        face(card) { if (!cache.has(card)) cache.set(card,place(plain(),RANKS.indexOf(card[0]),SUITS.indexOf(card[1]))); return cache.get(card); },
        back:place(plain(),0,4).rotateY(Math.PI)};
}

export const CHIPS = [[10000,'#c99a2e'],[1000,'#d46a1c'],[500,'#5a2a86'],[100,'#1d1a26'],[25,'#1c6b4a'],[5,'#a32634'],[1,'#7b8792']];
export const chipFace = color => paint(128,128,ctx => {
    ctx.fillStyle = color; ctx.fillRect(0,0,128,128);
    ctx.fillStyle = '#f5e8cd';
    for (let i=0;i<8;i++) { ctx.beginPath(); ctx.moveTo(64,64); ctx.arc(64,64,64,i*TAU/8,i*TAU/8+.36); ctx.fill(); }
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(64,64,46,0,TAU); ctx.fill();
    ctx.strokeStyle = '#f5e8cd'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(64,64,38,0,TAU); ctx.stroke();
    ctx.fillStyle = '#f5e8cd'; paw(ctx,64,64,34);
});
export const chipEdge = color => paint(256,32,ctx => { ctx.fillStyle = color; ctx.fillRect(0,0,256,32); ctx.fillStyle = '#f5e8cd'; for (let i=0;i<8;i++) ctx.fillRect(i*32,0,14,32); ctx.fillStyle = '#0005'; ctx.fillRect(0,0,256,3); ctx.fillRect(0,29,256,3); });

/** Slot symbols from top to bottom, wrapped around a reel. */
export const reelMap = symbols => paint(256,256*symbols.length,(ctx,w) => {
    symbols.forEach((id,i) => {
        const y = i*256;
        const back = ctx.createLinearGradient(0,y,0,y+256); back.addColorStop(0,'#efe0bd'); back.addColorStop(.5,'#fffaf0'); back.addColorStop(1,'#efe0bd');
        ctx.fillStyle = back; ctx.fillRect(0,y,w,256);
        ctx.strokeStyle = '#c9a565'; ctx.lineWidth = 3; ctx.strokeRect(-4,y,w+8,256);
        ctx.save(); ctx.translate(128,y+128); ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = '#2b1712'; ctx.lineWidth = 7;
        const fill = c => { ctx.fillStyle = c; ctx.fill(); ctx.stroke(); };
        if (id === 'cheese') { ctx.beginPath(); ctx.moveTo(-82,34); ctx.lineTo(62,-62); ctx.quadraticCurveTo(90,-30,84,34); ctx.closePath(); fill('#ffd45e'); ctx.beginPath(); ctx.rect(-82,34,166,38); fill('#eba932'); for (const [x,q,r] of [[-8,8,13],[44,-14,16],[48,54,10],[-34,54,9]]) { ctx.beginPath(); ctx.arc(x,q,r,0,TAU); ctx.fillStyle = '#c47d1c'; ctx.fill(); } }
        if (id === 'fish') { ctx.beginPath(); ctx.moveTo(-42,0); ctx.lineTo(-88,-42); ctx.lineTo(-80,0); ctx.lineTo(-88,42); ctx.closePath(); fill('#3a7fb0'); ctx.beginPath(); ctx.ellipse(16,0,68,42,0,0,TAU); fill('#59a9d6'); ctx.beginPath(); ctx.arc(52,-10,8,0,TAU); ctx.fillStyle = '#1b1320'; ctx.fill(); }
        if (id === 'yarn') { ctx.beginPath(); ctx.arc(0,0,66,0,TAU); fill('#d1486b'); ctx.lineWidth = 5; ctx.strokeStyle = '#8a2242'; for (const a of [-.9,-.3,.4]) { ctx.beginPath(); ctx.ellipse(0,0,62,26,a,0,TAU); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(48,46); ctx.quadraticCurveTo(80,84,100,60); ctx.stroke(); }
        if (id === 'bell') { ctx.beginPath(); ctx.moveTo(-68,46); ctx.quadraticCurveTo(-44,30,-44,-14); ctx.quadraticCurveTo(-40,-68,0,-70); ctx.quadraticCurveTo(40,-68,44,-14); ctx.quadraticCurveTo(44,30,68,46); ctx.closePath(); fill('#f4b93a'); ctx.beginPath(); ctx.arc(0,60,14,0,TAU); fill('#a86a18'); }
        if (id === 'crown') { ctx.beginPath(); ctx.moveTo(-74,52); ctx.lineTo(-84,-34); ctx.lineTo(-38,2); ctx.lineTo(0,-62); ctx.lineTo(38,2); ctx.lineTo(84,-34); ctx.lineTo(74,52); ctx.closePath(); fill('#ffcf4a'); for (const x of [-40,0,40]) { ctx.beginPath(); ctx.arc(x,32,9,0,TAU); ctx.fillStyle = '#c22b48'; ctx.fill(); } }
        if (id === 'paw') { ctx.fillStyle = '#b21d3a'; paw(ctx,0,0,104); }
        ctx.restore();
    });
},{repeat:true});

/** Glass tubing on a dark board. `mask` keeps only the light, for the glow around it. */
export const neonMap = (w, h, draw) => paint(w,h,ctx => {
    ctx.lineCap = ctx.lineJoin = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tube = (color,path) => {
        for (const [width,blur,style] of [[13,38,color],[11,18,color],[4.5,4,'#fff6ea']]) { ctx.shadowColor = color; ctx.shadowBlur = blur; ctx.strokeStyle = style; ctx.lineWidth = width; path(); }
    };
    draw(ctx,tube);
});
export { fishbone, SERIF, TAU };

/** Films the rats swear they were in. */
const FILMS = {
    royale:['#7d1226','#e9c46a','RAT ROYALE','He likes his milk shaken'],
    eleven:['#123c4a','#f3d9a0','OCEAN’S ELEVEN CHEESES','One vault. No plan. Snacks.'],
    rounders:['#173d2b','#efe0b4','ROUNDEARS','Know when to nibble'],
    hunter:['#2a2320','#e07b3a','THE DEAL HUNTER','One trap. One cheese.']
};
export const posterMap = kind => paint(384,560,(ctx,w,h) => {
    const [ground,ink,title,tag] = FILMS[kind];
    const sky = ctx.createLinearGradient(0,0,0,h); sky.addColorStop(0,ink); sky.addColorStop(.2,ground); sky.addColorStop(1,'#0c0808'); ctx.fillStyle = sky; ctx.fillRect(0,0,w,h);
    ctx.save(); ctx.globalAlpha = .2; ctx.fillStyle = ink; for (let i=0;i<14;i++) { ctx.beginPath(); ctx.moveTo(w/2,h*.45); const a = i*TAU/14; ctx.arc(w/2,h*.45,w,a,a+.2); ctx.fill(); } ctx.restore();
    const rat = (x,y,s,color) => { ctx.fillStyle = color; for (const m of [-1,1]) { ctx.beginPath(); ctx.arc(x+m*s*.52,y-s*.62,s*.36,0,TAU); ctx.fill(); } ctx.beginPath(); ctx.ellipse(x,y,s*.62,s*.78,0,0,TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(x-s*1.05,y+s*1.95); ctx.quadraticCurveTo(x-s,y+s*.75,x,y+s*.62); ctx.quadraticCurveTo(x+s,y+s*.75,x+s*1.05,y+s*1.95); ctx.fill(); };
    const eyes = (x,y,s,color) => { ctx.fillStyle = color; for (const m of [-1,1]) { ctx.beginPath(); ctx.ellipse(x+m*s*.24,y-s*.12,s*.09,s*.06,m*.3,0,TAU); ctx.fill(); } };
    if (kind === 'eleven') for (let i=0;i<11;i++) { const row = i < 5 ? 0 : 1, x = w/2+(row ? i-8 : i-2)*(row ? 58 : 62), y = 235+row*70; rat(x,y,34,row ? '#0b0707' : '#1c1210'); eyes(x,y,34,ink); }
    else {
        rat(w/2,250,92,'#0b0707'); eyes(w/2,250,92,ink);
        if (kind === 'royale') { ctx.fillStyle = '#f4ead6'; ctx.beginPath(); ctx.moveTo(w/2-30,330); ctx.lineTo(w/2+30,330); ctx.lineTo(w/2,430); ctx.fill(); ctx.fillStyle = '#a5182f'; ctx.beginPath(); ctx.moveTo(w/2,338); ctx.lineTo(w/2-32,322); ctx.lineTo(w/2-32,354); ctx.lineTo(w/2,338); ctx.lineTo(w/2+32,322); ctx.lineTo(w/2+32,354); ctx.fill(); }
        if (kind === 'rounders') { ctx.fillStyle = '#0b0707'; ctx.fillRect(w/2-66,190,132,20); ctx.fillRect(w/2-46,142,92,54); ctx.save(); ctx.translate(w/2,392); for (let i=0;i<2;i++) { ctx.save(); ctx.rotate((i-.5)*.45); ctx.fillStyle = '#f4ead6'; ctx.fillRect(-32+(i-.5)*34,-46,62,88); ctx.fillStyle = i ? '#a5182f' : '#1a1414'; ctx.font = `bold 46px ${SERIF}`; ctx.textAlign = 'center'; ctx.fillText(i ? 'A♥' : 'A♠',(i-.5)*34,14); ctx.restore(); } ctx.restore(); }
        if (kind === 'hunter') { ctx.fillStyle = '#b3261e'; ctx.fillRect(w/2-60,196,120,17); ctx.beginPath(); ctx.moveTo(w/2+56,200); ctx.lineTo(w/2+104,222); ctx.lineTo(w/2+92,240); ctx.lineTo(w/2+54,212); ctx.fill(); ctx.fillStyle = '#ffd05a'; ctx.beginPath(); ctx.moveTo(w/2-46,424); ctx.lineTo(w/2+50,404); ctx.lineTo(w/2+50,440); ctx.lineTo(w/2-46,446); ctx.fill(); }
    }
    ctx.textAlign = 'center'; ctx.fillStyle = ink; let size = 52; do ctx.font = `bold ${size--}px ${SERIF}`; while (ctx.measureText(title).width > w-44); ctx.fillText(title,w/2,496);
    ctx.font = `italic 21px ${SERIF}`; ctx.fillText(tag,w/2,528); ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.strokeRect(12,12,w-24,h-24);
    grain(ctx,w,h,16000,.16,kind.length+20,2);
});
