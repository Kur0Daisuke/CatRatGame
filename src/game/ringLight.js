import * as T from 'three';

let map = null;
/** Lantern-lit surroundings for polished gear. The renderer filters it for each roughness. */
export function ringLight() {
    if (map) return map;
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const sky = ctx.createLinearGradient(0,0,0,128);
    for (const [stop,color] of [[0,'#6d5a48'],[.42,'#8d6f55'],[.55,'#4a3327'],[1,'#20140e']]) sky.addColorStop(stop,color);
    ctx.fillStyle = sky; ctx.fillRect(0,0,256,128);
    for (let i=0;i<8;i++) {
        const x = 16+i*32, y = 40+6*(i%2), glow = ctx.createRadialGradient(x,y,1,x,y,15);
        glow.addColorStop(0,'#fff6dc'); glow.addColorStop(.35,'#ffce80'); glow.addColorStop(1,'#ffb04a00');
        ctx.fillStyle = glow; ctx.fillRect(x-16,y-16,32,32);
    }
    ctx.fillStyle = '#fff3dd'; ctx.fillRect(96,8,64,12);
    map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.mapping = T.EquirectangularReflectionMapping;
    return map;
}
