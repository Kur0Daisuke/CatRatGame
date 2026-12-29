import * as T from 'three';
import {cube,drum,orb,canvas} from './kingdomKit.js';
import {layOut,treasureChest} from './marketWares.js';
import {streetMarket,caches} from './royalMarket.js';
import {t} from '../i18n/index.js';

export function marketStreet(scene,m,M,walls,people){
    const shops=streetMarket();
    const colors=[0x863829,0x20455b,0x583550,0x34523e,0x7f3821,0x226463,0x272337];
    for(const [i,p] of shops.entries()){
        const {x,z}=p,s=Math.sign(x),color=colors[i];
        if(p.role){
            const route=[[x+s*.65,z,0,'inspect',-s*Math.PI/2]];
            people.push({role:p.role,route,index:0,x:route[0][0],z,yaw:route[0][4],wait:0,task:'inspect',hold:0,stride:0,salute:0});
            walls.push({x,z,w:.62,d:1.65,low:true});
            m.add(cube,M.wood,x,.18,z,.62,.36,1.65);
            m.add(cube,M.gold,x,.35,z,.649,.035,1.69);
            for(const k of [-1,1]){
                m.add(drum,M.post,x+s*.32,.96,z+k*.78,.064,1.92,.064);
                m.add(orb,M.lamp,x+s*.32,1.52,z+k*.78,.13,.2,.13);
            }
            for(let j=-3;j<=3;j++){
                const tint=j%2?color:0xe8d4aa;
                m.add(cube,M.cloth,x+s*.25,1.85,z+j*.26,1.46,.055,.265,0,s*.13,tint);
                m.add(orb,M.cloth,x-s*.465,1.71,z+j*.26,.06,.2,.263,0,0,tint);
            }
        }
        layOut(p.id,m,M,x,z,s,scene);
        m.add(cube,M.beam,x+s*.65,.155,z,.62,.31,1.64);
        p.vendor=people.find(r=>!r.shop&&Math.abs(r.z-z)<.7&&Math.abs(r.x-x-s*.68)<.18);
        if(p.vendor)p.vendor.shop=p.id;
        const sign=canvas(512,108,c=>{
            c.fillStyle='#382116';c.fillRect(0,0,512,108);
            c.strokeStyle='#daa559';c.lineWidth=4;c.strokeRect(6,6,500,96);
            c.font='bold 44px Georgia';c.textAlign='center';c.fillStyle='#ffe7aa';
            c.fillText(t('market.'+p.id),256,69,477);
        });
        const board=new T.Mesh(new T.PlaneGeometry(1.75,.37),new T.MeshBasicMaterial({map:sign}));
        // The old stalls have a deeper awning, so their sign hangs in front of it.
        board.position.set(x-s*(p.role?.52:.7),p.role?1.77:1.93,z);board.rotation.y=-s*Math.PI/2;scene.add(board);
    }
    for(const p of caches){
        const chest=treasureChest(M);
        scene.add(chest);chest.position.set(p.x,0,p.z);chest.visible=false;chest.name='cache-'+p.id;
    }
    return shops;
}
