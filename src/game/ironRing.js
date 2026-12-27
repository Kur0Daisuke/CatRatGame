import * as T from 'three';
import {picture,mesh,plain} from './ratshotProps.js';

export function ringDecor(g){
    const red=plain(0x982729),cream=plain(0xe3cdaa),blue=plain(0x244675),black=plain(0x191517);
    const box=(w,h,d,m,x,y,z)=>mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z);
    const canvas=picture(1024,1316,(c,w,h)=>{
        c.fillStyle='#424656';c.fillRect(0,0,w,h);
        for(let i=0;i<26000;i++){
            c.fillStyle=i%2?'#ffffff0b':'#00000016';
            c.fillRect(Math.random()*w,Math.random()*h,Math.random()*6,2);
        }
        c.strokeStyle='#d4b582';c.lineWidth=8;c.strokeRect(54,54,w-108,h-108);
        c.translate(w/2,h/2);
        for(const radius of [228,246]){c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.stroke();}
        c.textAlign='center';c.fillStyle='#dfbd88';c.font="212px 'Bebas Neue',Oswald,Impact,sans-serif";c.fillText('IRON',0,58,360);
        c.font='600 40px Oswald,Impact,sans-serif';c.fillText('★  RAT FIGHT CLUB  ★',0,118,330);
        // Two crossed cheese knives, the house crest.
        c.save();c.translate(0,-150);for(const s of [-1,1]){c.save();c.rotate(s*.95);c.fillRect(-7,-6,14,58);c.beginPath();c.moveTo(-8,-10);c.lineTo(8,-10);c.lineTo(12,-62);c.quadraticCurveTo(0,-84,-9,-58);c.fill();c.restore();}c.restore();
        for(let i=0;i<8;i++){c.rotate(Math.PI/4);c.fillRect(-8,197,16,16);}
    });
    const mat=mesh(g,new T.PlaneGeometry(13.9,17.9),plain(0xffffff,.95,{map:canvas}),0,.015,0,false);
    mat.rotation.x=-Math.PI/2;
    for(const s of [-1,1]){
        for(const f of [-1,1]){
            box(.38,1.72,.38,black,6.83*s,.86,8.8*f);
            for(let j=0;j<3;j++)box(.53,.42,.53,s===f?red:blue,s*6.75,.47+j*.45,f*8.7);
        }
        for(const [i,m] of [blue,cream,red].entries()){
            // Ropes hang a little between the posts.
            const y=.42+.43*i,rope=(a,b,sag)=>{const p=new T.CatmullRomCurve3([a,a.clone().lerp(b,.5).add(sag),b]);mesh(g,new T.TubeGeometry(p,20,.036,8),m);};
            rope(new T.Vector3(s*6.89,y,-8.75),new T.Vector3(s*6.89,y,8.75),new T.Vector3(0,-.05,0));
            rope(new T.Vector3(-6.75,y,s*8.89),new T.Vector3(6.75,y,s*8.89),new T.Vector3(0,-.05,0));
        }
        const banner=picture(768,160,(c,w,h)=>{
            c.fillStyle='#221b20';c.fillRect(0,0,w,h);
            c.strokeStyle='#c7975c';c.lineWidth=7;c.strokeRect(6,6,w-12,h-12);
            c.fillStyle='#f1d79c';c.font="112px 'Bebas Neue',Oswald,Impact,sans-serif";c.textAlign='center';c.fillText('IRON CHAMPION',384,121,560);
            for(const x of [66,702]){c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?12:30;c.lineTo(x+Math.cos(a)*r,82+Math.sin(a)*r);}c.fill();}
        });
        const sign=mesh(g,new T.PlaneGeometry(4.7,.97),plain(0xffffff,.95,{map:banner}),0,1.93,s*8.84,false);
        if(s===1)sign.rotation.y=Math.PI;
    }
}

export function ringActions(scene,game,pieces) {
    const marker=(size,color)=>{
        const m=mesh(scene,new T.RingGeometry(.92,1,64),new T.MeshBasicMaterial({color,transparent:true,opacity:.88,side:T.DoubleSide}),0,.04,0,false);
        m.rotation.x=-Math.PI/2;m.visible=false;m.scale.setScalar(size);return m;
    };
    const wave=marker(1,0xffc04e),target=marker(1.25,0xff4935);
    return ()=>{
        const {shock,toss,champion}=game;
        target.visible=!!toss;wave.visible=!!shock;
        if(!champion)return;
        if(shock){wave.position.set(shock.x,.05,shock.z);wave.scale.setScalar(shock.radius);}
        if(toss)target.position.set(toss.x,.046,toss.z);
        pieces.forEach((piece,i)=>{
            const b=toss?.from.i===i?toss.from:game.boxes.find(o=>o.i===i);
            piece.visible=!!b;if(!b)return;
            if(toss?.from===b){
                const u=1-toss.t/1.1;
                const lift=Math.min(1,u/.43), flight=Math.max(0,(u-.43)/.57);
                const x=b.x+(champion.x-b.x)*lift,z=b.z+(champion.z-b.z)*lift;
                piece.position.set(x+(toss.x-x)*flight,1.35*lift*(1-flight)+.85*Math.sin(flight*Math.PI),z+(toss.z-z)*flight);
                piece.rotation.set(4*u,6*u,0);
            }else{piece.position.set(b.x,0,b.z);piece.rotation.set(0,0,0);}
        });
    };
}
