import { createPaperPath } from './paperPath.js';
import { gameSfx } from '../systems/gameSfx.js';

let folds;
function prepare() {
    if (folds) return folds;
    const n = 10, vertices = [], triangles = [];
    for (let j=0;j<=n;j++) for (let i=0;i<=n;i++) {
        vertices.push(i/n-0.5,j/n-0.5,0);
        const a = j*(n+1)+i, b = a+n+1;
        if (i<n && j<n) triangles.push(a,b,a+1, b,b+1,a+1);
    }
    const {samples} = createPaperPath(new Float32Array(vertices),triangles,1,6,0.6,0.72,7);
    folds = {samples,triangles};
    return folds;
}
export function warmPaper() {
    if (window.requestIdleCallback) window.requestIdleCallback(prepare);
    else setTimeout(prepare,300);
}

// Paint the actual labels and checkmarks onto a texture before folding the page.
function printPage(el,rect) {
    const page = document.createElement('canvas');
    page.width = rect.width; page.height = rect.height;
    const brush = page.getContext('2d');
    brush.fillStyle='#f8e6bf'; brush.fillRect(0,0,page.width,page.height);
    brush.strokeStyle='#a98758'; brush.strokeRect(8,8,page.width-16,page.height-16);
    brush.textBaseline='middle';
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    const range=document.createRange();
    while (walker.nextNode()) {
        const text=walker.currentNode;
        if (!text.data.trim()) continue;
        range.selectNodeContents(text);
        const box=range.getBoundingClientRect();
        if (!box.width) continue;
        const style=getComputedStyle(text.parentElement);
        brush.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
        brush.fillStyle=style.color;
        brush.fillText(text.data.trim(),box.x-rect.x,box.y-rect.y+box.height/2,box.width);
    }
    return page;
}

export function crumple(el, small=false) {
    if (el.hidden || !el.offsetWidth || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.hidden=true;
        return Promise.resolve();
    }
    const rect=el.getBoundingClientRect();
    const page=printPage(el,rect);
    const {samples,triangles}=prepare();
    const canvas=document.createElement('canvas');
    canvas.width=innerWidth; canvas.height=innerHeight;
    canvas.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:99999';
    (el.closest('dialog[open]') || document.body).append(canvas);
    const ctx=canvas.getContext('2d');
    el.hidden=true;
    gameSfx.paper(true);
    const start=performance.now(), duration=small?530:870;
    const faces=[];
    for(let i=0;i<triangles.length;i+=3) faces.push(triangles.slice(i,i+3).map(k=>k*3));
    return new Promise(resolve=>{
        function frame(now) {
            const t=Math.max(0,Math.min(1,(now-start)/duration));
            if (t>=1) { canvas.remove(); resolve(); return; }
            const fold=Math.min(1,t/0.72), fall=Math.max(0,(t-0.54)/0.46);
            const v=samples[Math.round(fold*(samples.length-1))];
            ctx.clearRect(0,0,canvas.width,canvas.height);
            ctx.save();
            ctx.translate(rect.left+rect.width/2,rect.top+rect.height/2+fall*fall*innerHeight);
            ctx.rotate(fold*0.28+fall*1.6);
            ctx.scale(1-fold*0.36,1-fold*0.36);
            const points=[];
            for(let i=0;i<v.length;i+=3) points[i]=[(v[i]+v[i+2]*0.26)*page.width,(v[i+1]-v[i+2]*0.21)*page.height];
            const depth=f=>v[f[0]+2]+v[f[1]+2]+v[f[2]+2];
            faces.sort((a,b)=>depth(a)-depth(b));
            for (const [a,b,c] of faces) {
                const [x,y]=points[a], [u,w]=points[b], [p,q]=points[c], src=samples[0];
                const X=(src[a]+0.5)*page.width,Y=(src[a+1]+0.5)*page.height;
                const dx=(src[b]-src[a])*page.width,dy=(src[b+1]-src[a+1])*page.height;
                const ex=(src[c]-src[a])*page.width,ey=(src[c+1]-src[a+1])*page.height;
                const det=dx*ey-dy*ex;
                ctx.save();
                ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,w);ctx.lineTo(p,q);ctx.closePath();
                ctx.strokeStyle='#d6c199';ctx.lineWidth=1.4;ctx.stroke();
                ctx.clip();
                ctx.transform(((u-x)*ey-(p-x)*dy)/det,((w-y)*ey-(q-y)*dy)/det,
                    ((p-x)*dx-(u-x)*ex)/det,((q-y)*dx-(w-y)*ex)/det,x,y);
                ctx.drawImage(page,-X,-Y);
                ctx.fillStyle='rgba(52,30,12,'+Math.min(0.65,Math.abs(v[b+2]-v[c+2])*5)+')';
                ctx.fillRect(-X,-Y,page.width,page.height);
                ctx.restore();
            }
            ctx.restore();
            requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    });
}
