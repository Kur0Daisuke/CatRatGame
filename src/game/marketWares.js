import * as T from 'three';
import {cone,cube,drum,orb,turned} from './kingdomKit.js';
import {hatModels} from './hatModels.js';

// What lies on the counters of the Royal Market. Every stall shows the things it really sells.
const TOP=.37;
const BAG=turned([[0,0],[.09,.005],[.125,.06],[.115,.13],[.05,.19],[.045,.21],[.08,.255],[0,.235]],18);
const BOTTLE=turned([[0,0],[.06,.004],[.066,.03],[.066,.11],[.026,.16],[.024,.21],[.032,.215],[0,.22]],16);
const FLASK=turned([[0,0],[.05,.004],[.1,.06],[.098,.13],[.04,.19],[.03,.24],[.04,.25],[0,.255]],18);
const CUP=turned([[0,0],[.05,0],[.09,.05],[.1,.12],[.092,.12],[.08,.05],[0,.02]],20);
/** A cone that points along -z, and a drum that lies along x. */
const HORN=new T.ConeGeometry(.5,1,14).rotateX(-Math.PI/2),ROLL=new T.CylinderGeometry(.5,.5,1,14).rotateZ(Math.PI/2);
let ruby=null;
const glowRuby=()=>ruby??=new T.MeshBasicMaterial({color:0xff5a62});

function lantern(m,M,x,z,glass){
    m.add(drum,M.gold,x,TOP+.03,z,.24,.05,.24);
    m.add(orb,glass,x,TOP+.19,z,.15,.24,.15);
    for(let i=0;i<4;i++){
        const a=i*Math.PI/2+.78;
        m.add(cube,M.gold,x+Math.sin(a)*.1,TOP+.19,z+Math.cos(a)*.1,.014,.3,.014);
    }
    m.add(drum,M.gold,x,TOP+.34,z,.24,.03,.24);
    m.add(cone,M.gold,x,TOP+.4,z,.2,.1,.2);
    m.add(orb,M.gold,x,TOP+.47,z,.045);
}

/** `x` and `z` are the middle of the counter, and `s` tells on which side of the street it stands. */
const WARES={
    /** An anvil, a pair of buckled boots and the copper flask. */
    smith(m,M,x,z,s){
        const a=z-.42;
        m.add(cube,M.beam,x,TOP+.05,a,.26,.1,.28);
        m.add(cube,M.iron,x,TOP+.13,a,.17,.06,.2);
        m.add(cube,M.iron,x,TOP+.18,a,.09,.06,.12);
        m.add(cube,M.iron,x,TOP+.25,a,.15,.08,.3);
        m.add(HORN,M.iron,x,TOP+.255,a-.24,.11,.07,.2);
        for(const k of [-1,1]){
            const u=z+.1+k*.085;
            m.add(drum,M.paint,x+s*.05,TOP+.13,u,.12,.22,.12,0,0,0x7a4524);
            m.add(orb,M.paint,x-s*.05,TOP+.045,u,.25,.1,.125,0,0,0x7a4524);
            m.add(cube,M.dark,x-s*.03,TOP+.012,u,.27,.024,.12);
            m.add(cube,M.gold,x-s*.02,TOP+.1,u,.05,.045,.13);
        }
        m.add(FLASK,M.gold,x,TOP,z+.52,1.15);
        m.add(drum,M.wood,x,TOP+.31,z+.52,.05,.05,.05);
    },
    /** Both hats, cloth and thread. */
    tailor(m,M,x,z,s,scene){
        for(const [i,id] of ['velvet','jade'].entries()){
            const u=z-.42+i*.52;
            m.add(drum,M.wood,x,TOP+.02,u,.2,.03,.2);
            m.add(drum,M.wood,x,TOP+.08,u,.035,.13,.035);
            m.add(orb,M.cream,x,TOP+.155,u,.15,.12,.15);
            const hat=hatModels[id]();
            hat.scale.setScalar(.27);hat.position.set(x,TOP+.18,u);hat.rotation.y=-s*Math.PI/2;scene.add(hat);
        }
        for(const [o,y,color] of [[-.07,.06,0x914357],[.07,.06,0x2f6a58],[0,.165,0xd9a13c]])
            m.add(ROLL,M.cloth,x+o,TOP+y,z+.58,.3,.12,.12,Math.PI/2,0,color);
        for(const [o,color] of [[-.16,0xb0263a],[.16,0x2f4f86]]){
            m.add(drum,M.cloth,x+o,TOP+.05,z-.7,.07,.07,.07,0,0,color);
            for(const y of [.012,.09])m.add(drum,M.wood,x+o,TOP+y,z-.7,.095,.015,.095);
        }
    },
    /** Two lanterns, and a cup that fell out of a kitchen upstairs. */
    collector(m,M,x,z){
        lantern(m,M,x,z-.4,M.lamp);lantern(m,M,x,z+.12,glowRuby());
        m.add(CUP,M.cream,x,TOP+.012,z+.55,1);
        m.add(drum,M.cream,x,TOP+.01,z+.55,.27,.015,.27);
        m.add(drum,M.gold,x,TOP+.019,z+.55,.21,.006,.21);
    },
    /** Rolled maps, one that lies open with a cross on it, a compass and ink. */
    atlas(m,M,x,z,s){
        for(const [o,y,u] of [[-.1,.045,-.5],[.02,.045,-.48],[-.04,.125,-.49]]){
            m.add(ROLL,M.cream,x+o,TOP+y,z+u,.42,.09,.09,Math.PI/2);
            m.add(ROLL,M.cloth,x+o,TOP+y,z+u,.05,.096,.096,Math.PI/2,0,0x8c1f30);
        }
        m.add(cube,M.cream,x,TOP+.008,z+.06,.44,.012,.46);
        for(const [a,b,w,d] of [[-.08,-.08,.015,.2],[0,.02,.18,.015],[.09,.1,.015,.17]])m.add(cube,M.beam,x+a,TOP+.016,z+.06+b,w,.006,d);
        for(const a of [.78,-.78])m.add(cube,M.paint,x-s*.1,TOP+.018,z+.2,.09,.006,.02,a,0,0xb3261f);
        m.add(drum,M.gold,x,TOP+.03,z+.42,.17,.05,.17);
        m.add(drum,M.cream,x,TOP+.058,z+.42,.14,.006,.14);
        m.add(cube,M.paint,x,TOP+.066,z+.42,.1,.006,.018,.6,0,0xb3261f);
        m.add(drum,M.dark,x+.08,TOP+.05,z+.65,.1,.1,.1);
        m.add(cube,M.cream,x+.08,TOP+.19,z+.65,.012,.24,.05,0,.35);
    },
    /** Bottles without labels, letters with somebody else's seal, a purse and one candle. */
    shade(m,M,x,z,s){
        m.add(cube,M.cloth,x,TOP+.006,z,.66,.014,1.5,0,0,0x2b2140);
        m.add(cube,M.cloth,x-s*.325,TOP-.12,z,.012,.25,1.5,0,0,0x2b2140);
        for(const [u,color,k] of [[-.55,0x7b3aa0,1.1],[-.38,0x3b8f6a,.85],[-.24,0x2f6fa8,1]]){
            m.add(BOTTLE,M.paint,x,TOP+.012,z+u,k,k,k,0,0,color);
            m.add(drum,M.wood,x,TOP+.012+.235*k,z+u,.04,.05,.04);
        }
        for(const [o,y,u,turn] of [[.03,.022,.02,.3],[-.04,.036,.08,-.2]]){
            m.add(cube,M.cream,x+o,TOP+y,z+u,.2,.012,.28,turn);
            m.add(orb,M.paint,x+o,TOP+y+.008,z+u,.06,.02,.06,0,0,0xb3261f);
        }
        m.add(BAG,M.cloth,x,TOP+.012,z+.36,1,1,1,0,0,0x6a5438);
        m.add(drum,M.gold,x,TOP+.21,z+.36,.1,.02,.1);
        m.add(drum,M.cream,x,TOP+.08,z+.62,.09,.16,.09);
        m.add(orb,M.fire,x,TOP+.2,z+.62,.05,.1,.05);
    },
    /** Two purses between the apples. Nobody asks. */
    curio(m,M,x,z){
        for(const [o,u,k,turn] of [[-.06,-.3,1.15,.4],[.08,.12,.95,2]]){
            m.add(BAG,M.cloth,x+o,.47,z+u,k,k,k,turn,0,0x8a5a2e);
            m.add(drum,M.gold,x+o,.47+.2*k,z+u,.105*k,.022,.105*k);
        }
    }
};
export function layOut(id,m,M,x,z,s,scene){WARES[id]?.(m,M,x,z,s,scene);}

/** A chest with a round lid, banded with gold. */
export function treasureChest(M){
    const chest=new T.Group(),lid=new T.CylinderGeometry(.5,.5,1,18,1,false,0,Math.PI).rotateY(Math.PI/2).rotateZ(Math.PI/2).rotateX(-Math.PI/2);
    const add=(g,mat,x,y,z,w,h,d)=>{
        const o=new T.Mesh(g,mat);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=true;chest.add(o);
    };
    add(cube,M.wood,0,.15,0,.58,.3,.38);add(lid,M.wood,0,.3,0,.58,.32,.38);
    for(const x of [-.22,.22]){add(cube,M.gold,x,.15,0,.055,.31,.4);add(lid,M.gold,x,.3,0,.055,.35,.4);}
    add(cube,M.gold,0,.3,0,.6,.035,.4);add(cube,M.gold,0,.27,.2,.12,.14,.03);add(cube,M.dark,0,.26,.218,.03,.05,.01);
    return chest;
}
