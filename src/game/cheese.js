import * as T from 'three';

// Layer small patches of bloom and fine pores over a warm, dry rind.
function cheeseMaterial(rind) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=rind?'#d99b48':'#ffe6a1';
    ctx.fillRect(0,0,256,256);
    let seed=917;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    for(const [count,size,alpha] of [[550,13,.06],[3800,3,.12],[12500,.85,.24]]){
        ctx.globalAlpha=rind?alpha:alpha*.45;
        for(let i=0;i<count;i++){
            ctx.fillStyle=random()>.4?'#fff6d9':'#804416';
            ctx.beginPath();
            ctx.arc(random()*256,random()*256,size*random(),0,Math.PI*2);
            ctx.fill();
        }
    }
    if(!rind){
        ctx.globalAlpha=.65;
        for(let i=0;i<105;i++){
            const x=random()*256,y=random()*256,r=1+random()**4*7;
            const pore=ctx.createLinearGradient(x,y-r,x,y+r);
            pore.addColorStop(0,'#78401e');
            pore.addColorStop(.8,'#eab76a');
            pore.addColorStop(1,'#fffbe4');
            ctx.fillStyle=pore;
            ctx.beginPath();
            ctx.ellipse(x,y,r*.82,r,random(),0,Math.PI*2);
            ctx.fill();
        }
    }
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
    return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:rind ? .012 : .022,roughness:rind ? .86 : .59});
}

export function cheeseWheel() {
    const shape=new T.Shape();
    shape.moveTo(0,0);
    shape.lineTo(.51,0);
    shape.absarc(0,0,.51,0,5.05,false);
    shape.closePath();
    const geo=new T.ExtrudeGeometry(shape,{
        depth:.32,curveSegments:32,bevelSegments:5,bevelSize:.025,bevelThickness:.035
    });
    // Only the two radial cuts reach the hub. Keep the rounded lip as rind.
    const {position,uv}=geo.attributes;
    const side=geo.groups[1];
    geo.groups[0].materialIndex=0;
    geo.groups.pop();
    for(let i=side.start;i<position.count;i+=3){
        const cut=[i,i+1,i+2].some(j=>Math.hypot(position.getX(j),position.getY(j))<.08);
        const last=geo.groups.at(-1);
        if(last.materialIndex===Number(cut)) last.count+=3;
        else geo.addGroup(i,3,Number(cut));
        if(cut) for(let j=i;j<i+3;j++){
            uv.setXY(j,Math.hypot(position.getX(j),position.getY(j))*1.7,position.getZ(j)*1.7);
        }
    }
    geo.rotateX(-Math.PI/2);
    geo.translate(0,.035,0);
    const wheel=new T.Mesh(geo,[cheeseMaterial(true),cheeseMaterial(false)]);
    wheel.castShadow=wheel.receiveShadow=true;
    // Soft contact shadow for the cellar's unshadowed lamps.
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=64;
    const ctx=canvas.getContext('2d');
    const fade=ctx.createRadialGradient(32,32,0,32,32,32);
    fade.addColorStop(0,'rgba(28,12,5,.65)');
    fade.addColorStop(.72,'rgba(28,12,5,.46)');
    fade.addColorStop(1,'rgba(28,12,5,0)');
    ctx.fillStyle=fade;
    ctx.fillRect(0,0,64,64);
    const shadow=new T.Mesh(new T.PlaneGeometry(1.32,1.32),
        new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false}));
    shadow.rotation.x=-Math.PI/2;
    shadow.position.y=.002;
    wheel.add(shadow);
    return wheel;
}
