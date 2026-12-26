import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {getSoftParticleTexture} from '../systems/softParticleTexture.js';
import {surface} from '../systems/surfaces.js';
import {zenHomeSpot,BOARD_X,BOARD_Z} from './zenHomePlacement.js';
import {sampleTerrainHeight} from '../core/collision.js';
import {resolveGardenContact} from './gardenContact.js';
import {unlockedAchievementIds} from '../systems/achievements.js';
import {fightRecord} from './fightRecord.js';
import {dice,drawing,houseKit,stain} from './zenHomeKit.js';
import {LOOKS,SOUVENIRS,TROPHIES} from './zenHomeExtras.js';
import {ratTemplate} from './rat.js';
import {hatModels} from './hatModels.js';
import {poseCat} from './zenWake.js';

const SCALE=.86,TAU=Math.PI*2;
export function trophies(){
    const ids=unlockedAchievementIds();
    return [ids.includes('getaway'),fightRecord()>0,ids.includes('pawl-out'),
        ids.includes('casino-first'),ids.includes('ratshot-tank')];
}
/** Where the home's camera stands for every object: from, to, both in the yard around the house, and the lens. */
export const VIEWS={
    all:[[.9,2.15,8.1],[.35,.92,.2],38],
    tag:[[.5,1.25,4.6],[0,.95,.4],36],
    cabinet:[[1.6,1.4,2.55],[1.38,.8,0],38],
    fence:[[-2.3,1.3,1.05],[-2.42,.5,-.4],50],
    trunk:[[-.95,.62,3.75],[-.4,.3,1.75],30],
    board:[[2.95,1.6,3.6],[2.95,1.2,.1],40],
    tin:[[.72,1.2,3.05],[1.1,.24,1.45],36],
    shop:[[1.5,2.3,7.6],[.1,1.05,.2],40],
    cushion:[[.32,1.02,2.5],[0,.36,.45],38]
};

export function zenHomeModel(scene,player,environment){
    const kit=houseKit(),{materials,r}=kit,house=new T.Group(),parts={};
    house.scale.setScalar(SCALE);
    const site=new T.Group();site.visible=false;site.name='casa-gato';scene.add(site);site.add(house);
    function part(id,x=0,z=0,turn=0,parent=house){
        const g=new T.Group();
        g.position.set(x,0,z);g.rotation.y=turn;parent.add(g);parts[id]=g;
        return kit.tools(g);
    }
    const PINE=0xd8b57c,ROPE=0xc2a36f,KRAFT=0xbb8048,RED=0xa8322a,INK=0x20140f,GOLD=0xe8ab3f;

    // --- The first home: a box with the flaps still on --------------------------------------
    {
        const {box,plank,paw,put}=part('box');
        const card=(...a)=>box('paint',...a);
        card(KRAFT,0,.12,0,1.42,.16,1.2);card(0xa06c3a,0,.48,-.57,1.42,.8,.05);
        for(const m of [-1,1]){card(KRAFT,m*.69,.47,0,.05,.84,1.18,{rz:m*-.02});card(0xcf9a60,m*.9,.95,0,.5,.03,1.17,{rz:m*.52});card(KRAFT,m*.535,.49,.57,.34,.82,.05);}
        card(KRAFT,0,.86,.57,1.4,.14,.05);card(0xcf9a60,0,1.03,-.79,1.4,.03,.54,{rx:.7});card(0xcf9a60,0,.1,.84,.73,.03,.55,{rx:.24});
        card(0xe5d3a8,0,.87,.6,.2,.16,.012);card(0xe5d3a8,0,.12,-.61,.2,.5,.012);
        paw(.52,.55,.605,.11,0x5a3114);paw(-.55,.7,.605,.07,0x5a3114);
        put(new T.BoxGeometry(.9,.05,.8),'paint',0x6f86a0,0,.215,.12,{ry:.06});
    }

    // --- The house, nailed together from what the farm did not need any more -----------------
    function shingles({plank,ball,rod},x,y,z,k,depth=1.86,rows=7){
        for(const m of [-1,1])for(let i=0;i<rows;i++){
            const n=7,d=m*(.085+i*.168)*k,h=y+(.69-i*.1155)*k;
            for(let j=0;j<n;j++)plank('roof',x+d,h+r(-.006,.008),z+((j+.5+(i%2?.2:-.2)*.6)/n-.5)*depth*k,.255*k,.036,depth*k/n*.97,{rz:-m*(.59+r(-.03,.05)),ry:r(-.03,.03),shade:r(.68,1.25),wild:.2});
        }
        // Moss likes the shady side.
        for(let i=0;i<9;i++){const at=r(.15,1.05),m=r()<.65?-1:1;ball('paint',r()<.5?0x6b8a3c:0x587a34,x+m*at*k,y+(.76-at*.687)*k,z+r(-.42,.42)*depth*k,r(.05,.11)*k,.022,r(.05,.12)*k,{fine:8,rz:-m*.59});}
        rod('trim',.9,x,y+.755*k,z,.05*k,depth*1.03*k,{sides:8,rx:Math.PI/2});
    }
    function gable(set,x,y,z,k,depth){
        const {plank,nail,paw}=set;
        for(const back of [0,1])for(let i=0;i<6;i++)plank('wall',x,y+i*.1*k,z+(back?-.65:.64)*k,(1.66-i*.27)*k,.104*k,.07*k,{wild:.5});
        for(const m of [-1,1]){plank('trim',x+m*.5*k,y+.345*k,z+.93*k,1.32*k,.1*k,.055*k,{rz:-m*.59,wild:.4});nail(x+m*.2*k,y+.55*k,z+.965*k);nail(x+m*.8*k,y+.15*k,z+.965*k);}
        paw(x,y+.2*k,z+.682*k,.2*k);
        shingles(set,x,y,z,k,depth);
    }
    {
        const set=part('cottage'),{plank,box,nail,put,picture,rod}=set;
        for(let i=0;i<7;i++)plank('trim',-.72+i*.24,.1,.04,.235,.2,1.56,{wild:.6});
        for(let i=0;i<6;i++){
            const y=.28+i*.17;
            plank('wall',0,y,-.66,1.6,.168,.07);
            for(const m of [-1,1]){
                plank('wall',m*.765,y,0,.075,.168,1.36);
                plank('wall',m*.59,y,.66,.41,.168,.075);nail(m*.45,y,.702);nail(m*.74,y,.702);
            }
        }
        plank('wall',0,1.12,.66,.8,.2,.075);
        // Inside: a wall that is a wall, a blanket on a peg and the one that got away.
        plank('trim',0,1.02,-.6,.9,.05,.06);
        picture(drawing(256,256,(c,w)=>{
            c.fillStyle='#7d2631';c.fillRect(0,0,w,w);
            for(let i=0;i<8;i++){c.fillStyle=i%2?'#e8c98a66':'#20344f88';c.fillRect(i*32,0,i%2?6:16,w);c.fillRect(0,i*32,w,i%2?6:16);}
            c.fillStyle='#e8c98a';for(let i=0;i<32;i++)c.fillRect(i*8,w-14,4,14);
        }),-.33,.72,-.585,.42,.58,{rz:.02});
        box('trim',.7,.31,.78,-.6,.4,.46,.03,{rz:-.05});
        picture(drawing(192,224,(c,w,h)=>{
            c.fillStyle='#e9d9b6';c.fillRect(0,0,w,h);c.fillStyle='#5b5046';
            for(const m of [-1,1]){c.beginPath();c.arc(w/2+m*34,62,24,0,TAU);c.fill();}
            c.beginPath();c.ellipse(w/2,102,42,50,0,0,TAU);c.fill();c.beginPath();c.ellipse(w/2,196,66,52,0,Math.PI,TAU);c.fill();
            c.fillStyle='#171210';for(const m of [-1,1]){c.beginPath();c.arc(w/2+m*16,92,6,0,TAU);c.fill();}
            c.fillStyle='#d98d8d';c.beginPath();c.arc(w/2,132,8,0,TAU);c.fill();
            c.strokeStyle='#b1241c';c.lineWidth=9;c.beginPath();c.moveTo(22,24);c.lineTo(w-22,h-24);c.stroke();
        }),.31,.78,-.58,.32,.38,{rz:-.05});
        for(const m of [-1,1]){
            plank('trim',m*.4,.6,.73,.075,.86,.07,{rz:m*.015});plank('trim',m*.81,.64,.71,.1,1.2,.11);
            nail(m*.4,.3,.77);nail(m*.4,.9,.77);
        }
        plank('trim',0,1.015,.735,.93,.08,.09,{rz:-.02});
        gable(set,0,1.2,0,1);
    }
    let ridge=1.95;
    {
        const set=part('mansion'),{plank,box,nail,rod,ball,ring,put}=set;
        box('paint',INK,0,1.86,-.42,1.36,1.12,.62);
        for(let i=0;i<9;i++){
            const y=.92+i*.175;
            for(const m of [-1,1])plank('wall',m*.73,y,-.42,.07,.172,.76);
            plank('wall',0,y,-.8,1.5,.172,.07);
            if(y>1.7)plank('wall',0,y,-.05,1.5,.172,.07);
        }
        for(const m of [-1,1])plank('trim',m*.75,1.62,-.05,.09,1.62,.09);
        gable(set,0,2.42,-.42,.92,1.5);
        for(const m of [-1,1]){
            const x=m*.38;
            box('glow',0xffffff,x,2.13,-.012,.32,.36,.02);
            for(const [dx,dy,w,h] of [[0,.2,.42,.055],[0,-.2,.46,.06],[-.18,0,.05,.4],[.18,0,.05,.4],[0,0,.03,.38],[0,0,.36,.03]])plank('trim',x+dx,2.13+dy,.012,w,h,.045,{wild:.4});
            plank('roof',x+m*.27,2.13,.005,.13,.44,.03,{rz:m*.09,wild:.5});
        }
        // Planter with whatever grew.
        plank('trim',0,1.86,.06,1.2,.11,.13);
        for(let i=0;i<13;i++){const x=-.54+i*.09;ball('paint',i%2?0x4f7f3a:0x6a9445,x,1.94,.06,.06,.05,.05,{fine:7});if(i%2)ball('paint',[0xe2574c,0xffc64a,0xf6efe0][i%3],x,1.99,.1,.026,.02,.026,{fine:7});}
        // A chimney laid by a cat.
        for(let i=0;i<9;i++){const lean=i*.012+.02*Math.sin(i*1.9),y=2.42+i*.105;for(const m of [-1,1])box('paint',[0xa2452f,0x8f3b2a,0xb1553b,0x9c4a36][(i*2+(m>0))%4],.55+lean+m*.066*(i%2?1:.9),y,-.62,.128,.095,.25,{ry:r(-.07,.07),rz:r(-.03,.03)});}
        box('paint',0x6d655c,.68,3.39,-.62,.34,.05,.32,{rz:-.05});rod('metal',0x59524c,.69,3.48,-.62,.07,.15,{sides:12,rz:-.09});
        ball('metal',0x59524c,.7,3.57,-.62,.12,.04,.12);
        // Porch
        for(let i=0;i<8;i++)plank('trim',-.87+i*.248,.085,1,.24,.13,.68,{wild:.7});
        plank('trim',0,.035,1.42,.95,.07,.2);
        for(const m of [-1,1]){plank('trim',m*.92,.7,1.22,.08,1.2,.08,{rz:m*.02});rod('trim',.8,m*.92,.42,1,.022,.5,{sides:6,rx:Math.PI/2});}
        // The fish turns with the wind, or did once.
        rod('metal',0x3b3632,0,3.29,.1,.012,.42,{sides:6});ball('metal',0xb7793a,0,3.5,.1,.19,.07,.02);put(new T.ConeGeometry(.08,.14,4),'metal',0xb7793a,-.22,3.5,.1,{rz:-Math.PI/2});box('metal',0x3b3632,0,3.38,.1,.3,.012,.012);
    }
    {
        // The name over the door hangs on whichever roof there is.
        const {plank,picture,rod}=part('sign');
        plank('trim',0,1.245,.8,1.12,.23,.05,{rz:.025,wild:.8});
        picture(drawing(640,128,(c,w,h)=>{
            c.textAlign='center';c.textBaseline='middle';c.font='112px "Bebas Neue",Impact,sans-serif';
            c.fillStyle='#1c0f08';c.fillText('CASA GATO',w/2+4,h/2+11);c.fillStyle='#ffe2a6';c.fillText('CASA GATO',w/2,h/2+6);
        }),0,1.247,.832,1.02,.205,{rz:.025});
        for(const m of [-1,1])rod('metal',0x4b4a4c,m*.44,1.38,.8,.006,.09,{sides:5});
    }
    {
        const {ball,ring,box}=part('cushion');
        ball('paint',RED,0,.25,.47,.47,.1,.54);ring('paint',GOLD,0,.25,0,1,.03,{rx:Math.PI/2,round:30}).scale.set(.485,.55,1);
        parts.cushion.children.at(-1).position.z=.47;
        ball('paint',0x8c2520,0,.325,.47,.05,.02,.05);
        for(const [x,z] of [[-.36,.1],[.36,.1],[-.36,.86],[.36,.86]])ball('paint',GOLD,x,.25,z,.045);
    }
    {
        const {rod,ring,ball,plank}=part('post',-1.19,.63);
        plank('trim',0,.05,0,.62,.09,.56);
        rod('paint',ROPE,0,.56,0,.108,.96);
        for(let i=0;i<24;i++)ring('paint',i%3?ROPE:0xa98a58,0,.12+i*.037,0,.112,.019,{rx:Math.PI/2+.06,round:16});
        // Somebody has been at it.
        for(let i=0;i<9;i++)rod('paint',0xe6d3a4,Math.sin(i*2.1)*.12,.52+Math.sin(i*5)*.2,.09+Math.cos(i*2.1)*.04,.005,.12,{sides:4,rz:r(-1.2,1.2),rx:r(-.6,.6)});
        rod('trim',.9,0,1.08,0,.2,.08,{sides:18});plank('trim',.16,1.11,0,.34,.04,.05);
        rod('paint',0xf0e3c8,.3,.94,0,.005,.32,{sides:4});ball('paint',0xc9473a,.3,.75,0,.07);ball('paint',0xf0b13c,.3,.66,0,.03,.05,.02);
    }
    {
        const {rod,ball,ring}=part('bowl',.65,1.39);
        rod('paint',0x2f6f86,0,.09,0,.29,.16,{top:.25,sides:26});ring('paint',0xf0e3c8,0,.17,0,.235,.022,{rx:Math.PI/2});
        rod('paint',0x3a2416,0,.165,0,.22,.02,{sides:22});
        for(let i=0;i<16;i++)ball('paint',i%3?0xa9713b:0xc08a4b,Math.sin(i*2.4)*i*.011,.19+(16-i)*.0025,Math.cos(i*2.4)*i*.011,.036,.024,.036,{fine:7});
        ball('paint',0x9fb4bd,.02,.25,0,.17,.045,.06,{ry:.5,rz:.1});ball('paint',0x9fb4bd,-.14,.24,.08,.045,.012,.07,{ry:.5});ball('paint',INK,.12,.27,-.03,.012);
    }
    {
        const {rod,ring,ball,plank,box,put}=part('tower',-1.45,-.42);
        const rug=0x5d7f84,rugDark=0x476469;
        rod('paint',rugDark,0,.06,0,.46,.12,{sides:26});
        for(const [x,z,y,h] of [[.2,.12,.62,1.05],[-.2,-.1,.9,1.6]]){rod('paint',ROPE,x,y,z,.075,h,{sides:12});for(let i=0;i<h/.05;i++)ring('paint',i%3?ROPE:0xa98a58,x,y-h/2+.03+i*.05,z,.077,.022,{rx:Math.PI/2+.05,round:12,sides:5});}
        // A den half way, a hammock above it, the lookout on top.
        box('paint',rug,-.05,.86,0,.62,.4,.56,{ry:.1});rod('paint',INK,-.02,.86,.27,.13,.05,{sides:22,rx:Math.PI/2,ry:0});ring('paint',0xf0e3c8,-.02,.86,.297,.135,.016);
        rod('paint',rugDark,.2,1.2,.12,.33,.07,{sides:22});
        ball('paint',RED,.2,1.25,.12,.28,.05,.28);
        rod('paint',rugDark,-.2,1.72,-.1,.36,.07,{sides:22});ring('paint',rug,-.2,1.8,-.1,.32,.06,{rx:Math.PI/2});ball('paint',0xe6d3a4,-.2,1.77,-.1,.28,.05,.28);
        rod('paint',0xf0e3c8,.42,1.02,.25,.005,.34,{sides:4});ball('paint',0xf0b13c,.42,.83,.25,.055);
    }
    {
        const {plank,box,nail,ball,rod}=part('cabinet',1.62,0);
        for(let i=0;i<5;i++)plank('wall',-.46+i*.23,.72,-.25,.225,1.36,.045);
        for(const m of [-1,1]){plank('trim',m*.58,.7,0,.08,1.4,.54);nail(m*.58,1.2,.28);nail(m*.58,.3,.28);}
        for(const y of [.12,.7])plank('trim',0,y,.01,1.12,.06,.52,{wild:.3});
        for(const m of [-1,1])plank('roof',m*.36,1.53,0,.8,.05,.72,{rz:-m*.3,wild:.4});
        plank('trim',0,1.4,.26,1.24,.1,.05,{wild:.5});ball('metal',GOLD,0,1.42,.3,.06,.06,.02);
    }
    // Three on the top shelf, two below.
    const prizes=TROPHIES.map((build,i)=>{
        const x=1.62+(i<3?(i-1)*.36:(i-3.5)*.52);
        const set=part('prize'+i,x,.06,i%2?-.18:.14);
        build(set);
        parts['prize'+i].position.y=i<3?.735:.155;
        return parts['prize'+i];
    });

    // --- What was always there: costumes, savings and the neighbourhood's opinion --------------
    {
        const {plank,box,rod,ball,ring}=part('trunk',-1.98,.98,.42);
        box('paint',0x55301c,0,.22,0,.76,.36,.44);
        for(const x of [-.36,0,.36])plank('trim',x,.22,0,.07,.38,.47,{wild:.2});
        for(const m of [-1,1])box('metal',0xb98a3c,m*.36,.06,.2,.1,.08,.09);
        // The lid is up, and too much is trying to get out.
        box('paint',0x6a3d24,0,.6,-.3,.78,.42,.07,{rx:-.28});for(const x of [-.36,.36])box('metal',0xb98a3c,x,.6,-.26,.06,.42,.03,{rx:-.28});
        ball('paint',0xb3241f,-.2,.42,.02,.18,.1,.17);ball('paint',0x2f6f86,.16,.42,.04,.2,.08,.15,{rz:-.2});box('paint',0xf0e3c8,.04,.36,.235,.2,.2,.02,{rz:.1});
        box('paint',0xe8ab3f,-.27,.33,.235,.13,.26,.02,{rz:-.06});
        rod('paint',0x17141a,.2,.5,.02,.16,.02,{sides:20,rz:-.2,rx:.12});rod('paint',0x17141a,.23,.6,.03,.1,.2,{sides:20,rz:-.2,rx:.12});rod('paint',RED,.212,.53,.025,.104,.045,{sides:20,rz:-.2,rx:.12});
        // Film reel leaning on the side
        rod('metal',0x9aa2a4,.5,.17,.2,.17,.04,{sides:24,rx:Math.PI/2,rz:.25});for(let i=0;i<5;i++){const a=i*TAU/5;rod('paint',INK,.5+Math.cos(a)*.095,.17+Math.sin(a)*.095,.215,.036,.03,{sides:12,rx:Math.PI/2});}
    }
    {
        const {rod,ball,box,ring,put}=part('tin',1.42,1.72,-.25);
        ball('paint',0x4a3322,0,.0,0,.36,.09,.32);ball('paint',0x5b402b,-.26,.02,.12,.15,.08,.12);
        rod('metal',0x2f5f88,0,.13,0,.21,.24,{sides:28});for(const y of [.03,.235])ring('metal',0xe0b04f,0,y,0,.212,.012,{rx:Math.PI/2,round:28});
        for(let i=0;i<9;i++){const a=i*TAU/9;ball('paint',0xf0e3c8,Math.cos(a)*.208,.135,Math.sin(a)*.208,.03,.03,.03);}
        rod('metal',0x2f5f88,-.28,.13,.08,.215,.04,{sides:28,rz:1.15,ry:.2});
        for(let i=0;i<20;i++){const a=i*2.4,d=.036*Math.sqrt(i);rod('metal',i%4?0xf0b93f:0xffd978,Math.cos(a)*d,.27-d*.18+(i%3)*.006,Math.sin(a)*d,.045,.014,{sides:14,rx:r(-.5,.5),rz:r(-.5,.5)});}
        for(const [x,z] of [[.3,.15],[.24,.27],[-.1,.33]])rod('metal',0xf0b93f,x,.05,z,.045,.014,{sides:14,rx:.2});
    }
    {
        const {plank,paw,picture,box}=part('fence',-2.72,-.38,.32);
        const heights=[.62,.72,.95,.8,.68,.58],colors=[0x2f6f86,0xb3241f,0xe8ab3f,0x4f7f3a,0x6a3d78,0x2a1712];
        heights.forEach((h,i)=>{const x=-.6+i*.24;plank('wall',x,h/2,0,.2,h,.05,{wild:1.4,rz:r(-.03,.03)});paw(x,h-.2,.036,.1,colors[i]);});
        for(const y of [.2,.46])plank('trim',0,y,-.045,1.44,.075,.04);
        picture(drawing(128,64,(c,w,h)=>{c.fillStyle='#ffe2a6';c.textAlign='center';c.textBaseline='middle';c.font='60px "Bebas Neue",Impact,sans-serif';c.fillText('NO. 1',w/2,h/2+4);}),-.12,.46,.034,.18,.09);
    }

    // --- The noticeboard. It is not scaled with the house. --------------------------------------
    const board=new T.Group();
    board.position.set(BOARD_X,0,BOARD_Z);site.add(board);
    {
        const {plank,box,paw,rod,ball,put,nail}=kit.tools(board);
        for(const m of [-1,1]){plank('trim',m*.8,.98,0,.12,2,.12,{rz:m*.02});}
        for(let i=0;i<4;i++)plank('wall',0,.8+i*.26,0,1.62,.252,.07);
        for(const y of [.63,1.74])plank('trim',0,y,.02,1.8,.09,.12);
        for(const m of [-1,1])for(let i=0;i<8;i++)plank('roof',-.96+i*.274,2.03,m*.14,.262,.035,.34,{rx:m*.5,wild:.4,shade:r(.7,1.2)});
        for(const [x,y,w,h,z,c] of [[-.52,1.2,.42,.62,.06,0xf1ddae],[.02,1.13,.4,.56,-.04,0xe4d2b4],[.54,1.24,.4,.6,.08,0xf6e7c4]]){
            box('paint',c,x,y,.05,w,h,.012,{rz:z});ball('paint',0xb3241f,x,y+h*.42,.07,.026);paw(x,y+.09,.06,.085);
            for(let j=0;j<3;j++)box('paint',0x6d5236,x,y-.09-j*.055,.058,w*(.66-j*.13),.014,.004,{rz:z});
        }
    }
    for(const id of Object.keys(parts))kit.bake(parts[id]);
    kit.bake(board);
    for(const [id,[x,z,turn,build]] of Object.entries(SOUVENIRS)){build(part('gift-'+id,x,z,turn));kit.bake(parts['gift-'+id]);}
    // Every film leaves something on the ground, and something on the roof of either house.
    for(const [id,look] of Object.entries(LOOKS)){
        if(look.build){look.build(part('look-'+id));kit.bake(parts['look-'+id]);}
        for(const [size,y,z,front] of [['cottage',1.95,0,1.2],['mansion',3.1,-.42,2.42]]){
            if(!look.top&&!look.front)continue;
            const set=part('look-'+id+'-'+size,0,z);
            look.top?.(set,y);
            if(size==='mansion')parts['look-'+id+'-'+size].scale.z=.9;
            look.front?.(set,front);
            kit.bake(parts['look-'+id+'-'+size]);
        }
    }
    {
        // Rank nine: a string of bulbs under the eaves instead of two poles in the way of the camera.
        const {ball,rod}=part('lights');
        for(const m of [-1,1])for(let i=0;i<8;i++){const u=i/7,x=m*(.06+u*1.08),y=1.86-u*.71-.05*Math.sin(u*Math.PI*3)**2;ball('glow',[0xffd36a,0xff8a5a,0xbfe58a,0x9ad8ff][i%4],x,y-.05,.985,.032,.042,.032,{fine:8});rod('paint',INK,x+m*.075,y-.012,.985,.004,.19,{sides:4,rz:m*(Math.PI/2-.59)});}
        kit.bake(parts.lights);
    }

    // --- Light. One lamp, always counted, so that nothing has to be compiled again when it comes on. ---
    const glass=new T.MeshStandardMaterial({color:0xffcf83,emissive:0xffb047,emissiveIntensity:0});
    const halo=new T.SpriteMaterial({map:getSoftParticleTexture(),color:0xffad54,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0});
    function lamp(parent,x,y,z){
        const g=new T.Group();g.position.set(x,y,z);parent.add(g);
        const {rod,ring,plank}=kit.tools(g);
        for(const h of [-.13,.13])rod('metal',0x2b2523,0,h,0,.1,.035,{sides:12,top:h>0?.05:.1});
        ring('metal',0x2b2523,0,.2,0,.045,.008);
        for(let i=0;i<4;i++){const a=i*TAU/4+.7;rod('metal',0x2b2523,Math.cos(a)*.085,0,Math.sin(a)*.085,.006,.26,{sides:5});}
        kit.bake(g);
        g.add(new T.Mesh(new T.CylinderGeometry(.065,.075,.2,14),glass));
        const glow=new T.Sprite(halo);glow.position.z=.1;glow.scale.setScalar(1);g.add(glow);
    }
    {
        const post=new T.Group();site.add(post);
        const {plank}=kit.tools(post);
        plank('trim',-.98,.62,1.12,.08,1.36,.08,{rz:-.03});plank('trim',-.98,1.27,1.3,.07,.07,.46);
        kit.bake(post);
    }
    lamp(site,-.98,1.03,1.48);
    {
        const arm=new T.Group();board.add(arm);kit.tools(arm).plank('trim',0,2.12,.3,.06,.06,.7);kit.bake(arm);
        lamp(board,0,1.88,.58);
    }
    const source=new T.PointLight(0xffb565,0,8.5,1.7);scene.add(source);
    let look=LOOKS.barn,lampOn=0;
    function lightYard(night){
        lampOn=T.MathUtils.smoothstep(night,.04,.9);
        glass.emissiveIntensity=lampOn*2;halo.opacity=lampOn*.55;
        source.intensity=site.visible?lampOn*8.5:0;
        materials.glow.color.set(look.light).lerp(new T.Color(0xffffff),.35).multiplyScalar(.62+.5*lampOn);
    }

    // --- Trodden earth, a path to the door and the grass that kept its distance --------------------
    const ground=new T.Mesh(new T.PlaneGeometry(10.4,9,52,45).rotateX(-Math.PI/2).translate(.5,0,2),new T.MeshStandardMaterial({
        map:surface('ground'),color:0xc9a27c,roughness:1,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
        alphaMap:drawing(512,448,(c,w,h)=>{
            c.fillStyle='#000';c.fillRect(0,0,w,h);
            const at=(x,z)=>[(x+4.7)/10.4*w,(z+2.5)/9*h],k=w/10.4;
            const blot=(x,z,size,power)=>{const [px,py]=at(x,z),g=c.createRadialGradient(px,py,0,px,py,size*k);g.addColorStop(0,`rgba(255,255,255,${power})`);g.addColorStop(.6,`rgba(255,255,255,${power*.8})`);g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h);};
            const d=dice(77);
            for(let i=0;i<26;i++)blot(-2.6+d()*6,-.7+d()*2.2,.45+d()*.5,.5);
            for(let i=0;i<22;i++)blot(Math.sin(i*.5)*.22+(d()-.5)*.3,1+i*.22,.34+d()*.2,.55*(1-i/26));
            for(let i=0;i<8;i++)blot(2.5+d()*.9,.4+d()*1.4,.4+d()*.25,.4);
        })
    }));
    ground.material.alphaMap.colorSpace=T.NoColorSpace;
    ground.receiveShadow=true;ground.renderOrder=1;site.add(ground);
    {
        const {put}=part('tufts',0,0,0,site);
        const spots=[];
        for(let i=0;i<64;i++){const a=i/64*TAU+r(-.05,.05),d=r(.93,1.1);const x=.35+Math.cos(a)*4.2*d,z=.55+Math.sin(a)*2.15*d;if(Math.abs(x)>1||z<1.5)spots.push([x,z]);}
        for(const [x,z] of spots)for(let j=0;j<5;j++){const g=new T.ConeGeometry(.018,r(.12,.27),3);g.translate(0,.08,0);put(g,'paint',[0x567a30,0x6c8f3b,0x84a04a][j%3],x+r(-.09,.09),0,z+r(-.09,.09),{rx:r(-.35,.35),rz:r(-.4,.4)});}
        kit.bake(parts.tufts);
    }

    // --- Guests -----------------------------------------------------------------------------------
    const guest=new T.Group();guest.position.set(1.02,0,2.62);guest.rotation.y=-.5;site.add(guest);
    let guestId=null;
    function visit(id){
        if(id===guestId)return;
        guestId=id;guest.clear();
        if(!id)return;
        const {ball,rod,box,ring,put,plank}=kit.tools(guest);
        if(id==='farmer'){
            // The farmer has already gone back to work. The boots stayed.
            for(const m of [-1,1]){rod('paint',0x4a6b3a,m*.15,.24,-.05,.1,.42,{top:.115,sides:16,rz:m*.05});ball('paint',0x4a6b3a,m*.15,.08,.07,.105,.085,.19);ball('paint',0x3a2a1c,m*.15,.025,.07,.115,.03,.2);}
            rod('trim',1,.48,.14,.1,.2,.24,{top:.24,sides:16});ring('trim',1,.48,.27,.1,.22,.018,{arc:Math.PI});
            for(let i=0;i<6;i++)ball('paint',[0xc7d3d6,0xe2574c,0xf0b13c][i%3],.48+Math.cos(i*2.4)*.11,.3,.1+Math.sin(i*2.4)*.11,.07,.05,.09,{ry:i});
            kit.bake(guest);
            return;
        }
        if(id==='rat'){rod('trim',1,.2,.28,.12,.012,.56,{sides:6});box('paint',0xf4efe2,.3,.47,.12,.2,.15,.008,{rz:-.06});}
        else{rod('metal',0xe0ac42,.24,.02,.2,.05,.014,{sides:14});rod('metal',0xe0ac42,.29,.02,.12,.05,.014,{sides:14});box('paint',0xf7f0df,.18,.02,.05,.1,.008,.14,{ry:.4});}
        kit.bake(guest);
        void ratTemplate(id==='slick'?'scout':'dumb').then(template=>{
            if(guestId!==id)return;
            const rat=new T.Group(),body=clone(template);
            body.updateMatrixWorld(true);
            const box3=new T.Box3().setFromObject(body,true),size=box3.getSize(new T.Vector3()),k=.44/Math.max(size.y,.6*size.z);
            // Rats come in the size of their file. A guest is a little smaller than the host.
            body.position.y-=box3.min.y;body.rotation.y+=Math.PI;rat.add(body);rat.scale.setScalar(k);guest.add(rat);
            if(id==='slick'){const hat=hatModels.fedora();hat.scale.setScalar(size.x*.5);hat.position.set(0,size.y*.9,-box3.min.z-size.z*.17);rat.add(hat);}
        }).catch(()=>{});
    }

    // --- The cat, when it is only being looked at ---------------------------------------------------
    const cat=new T.Group();site.add(cat);
    let pet,nap;
    function dress(){
        nap?.dispose();nap=null;pet?.removeFromParent();pet=null;
        if(!player.catModel)return;
        pet=clone(player.catModel);pet.position.set(0,0,0);pet.rotation.set(0,0,0);pet.visible=true;
        pet.traverse(o=>{if(o.isMesh)o.castShadow=true;});
        cat.add(pet);cat.scale.copy(player.container.scale);
    }
    function undress(){nap?.dispose();nap=null;pet?.removeFromParent();pet=null;}

    const blockers=[],boardPos=new T.Vector3();
    const ghost=new T.MeshBasicMaterial({color:0xffd98a,transparent:true,opacity:.42,depthWrite:false});
    let last={owned:[],souvenirs:[],style:'barn'},rankNow=1,seen=null;
    function paint(style){
        look=LOOKS[style];
        stain(materials.wall,look.wall);stain(materials.trim,look.trim);stain(materials.roof,look.roof);
        lightYard(lampOn);
    }
    /** `trying` shows something that is not bought yet: an upgrade as a golden ghost, a look as itself. */
    function show(profile,rank,trying=null){
        const {owned,souvenirs}=profile,has=id=>owned.includes(id)||trying===id;
        const style=LOOKS[trying]?trying:profile.style,cottage=has('cottage')||has('mansion'),mansion=has('mansion');
        paint(style);
        const got=trophies(),size=mansion?'mansion':'cottage';
        for(const [id,g] of Object.entries(parts)){
            g.visible=id==='box'?!cottage:id==='cottage'||id==='sign'?cottage:['trunk','tin','fence','tufts'].includes(id)?true
                :id==='lights'?rank>=9&&cottage:id.startsWith('prize')?has('cabinet')&&got[+id.slice(5)]:id.startsWith('gift-')?souvenirs.includes(id.slice(5))
                :id.startsWith('look-')?id==='look-'+style||(cottage&&id==='look-'+style+'-'+size):has(id);
        }
        for(const [id,g] of Object.entries(parts))for(const mesh of g.children){
            const thin=id===trying||(trying==='cottage'&&id==='sign');
            if(thin&&!owned.includes(trying)){mesh.userData.real??=mesh.material;mesh.material=ghost;mesh.castShadow=false;}
            else if(mesh.userData.real){mesh.material=mesh.userData.real;mesh.castShadow=mesh.material!==materials.glow;delete mesh.userData.real;}
        }
    }
    function refresh(profile,rank=1){
        last=profile;rankNow=rank;
        show(profile,rank);
        board.getWorldPosition(boardPos);
        blockers.length=0;
        const solid=(v,radius,height)=>{const {x,z}=site.localToWorld(v);blockers.push({x,z,radius,height});};
        solid(new T.Vector3(0,0,0),1.04,3);
        solid(new T.Vector3(-.98,0,1.12),.09,1.3);
        for(const offset of [-.65,0,.65])solid(new T.Vector3(BOARD_X+offset,0,BOARD_Z),.34,2);
        for(const [id,radius] of [['post',.28],['cabinet',.57],['tower',.39],['bowl',.24],['trunk',.34],['tin',.2],['gift-heist',.44],['gift-casino',.2],['gift-fight',.18],['gift-lab',.38],['gift-ratshot',.38],['gift-boot',.15],['gift-cake',.24]])
            if(parts[id].visible)solid(parts[id].position.clone().multiplyScalar(SCALE),radius,id.startsWith('gift')||id==='trunk'?.7:3);
        for(const m of [-.45,0,.45])solid(new T.Vector3((-2.72+m*.95)*SCALE,0,(-.38-m*.32)*SCALE),.2,.9);
    }
    const world=new T.Vector3();
    function drape(geometry,lift){
        const p=geometry.attributes.position;
        site.updateMatrixWorld(true);
        for(let i=0;i<p.count;i++){
            world.set(p.getX(i),0,p.getZ(i)).applyMatrix4(site.matrixWorld);
            p.setY(i,sampleTerrainHeight(world.x,world.z)-site.position.y+lift);
        }
        p.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();
    }
    function place(props,owned){
        const {x,z,yaw,spawn}=zenHomeSpot(environment,props,owned);
        site.position.set(x,sampleTerrainHeight(x,z),z);
        site.rotation.y=yaw;
        board.position.y=0;
        board.getWorldPosition(boardPos);
        board.position.y=sampleTerrainHeight(boardPos.x,boardPos.z)-site.position.y;
        site.visible=true;
        drape(ground.geometry,.022);
        // Everything that stands away from the house follows the ground as well.
        for(const [id,g] of Object.entries(parts)){
            if(!/^(gift-|trunk|tin|fence)/.test(id))continue;
            world.set(g.position.x*SCALE,0,g.position.z*SCALE).applyMatrix4(site.matrixWorld);
            g.position.y=(sampleTerrainHeight(world.x,world.z)-site.position.y)/SCALE;
        }
        world.copy(guest.position).setY(0).applyMatrix4(site.matrixWorld);
        guest.position.y=sampleTerrainHeight(world.x,world.z)-site.position.y;
        source.position.copy(site.localToWorld(world.set(.55,1.55,2.05)));
        return {...spawn,yaw,origin:site.position.clone()};
    }

    // --- The camera of the home screen ---------------------------------------------------------------
    const camera=new T.PerspectiveCamera(38,1,.05,1000),eye=new T.Vector3(),target=new T.Vector3(),toEye=new T.Vector3(),toTarget=new T.Vector3();
    let fov=38,first=true;
    function view(id){
        const tall=last.owned.includes('mansion')||id==='shop';
        const [a,b,lens]=VIEWS[id]??VIEWS.all;
        site.localToWorld(toEye.set(...a));site.localToWorld(toTarget.set(...b));
        if((id==='all'||id==='shop')&&tall){toEye.addScaledVector(toEye.clone().sub(toTarget),.08);toTarget.y+=.25;}
        return lens;
    }
    function pose(id,resting,time,yaw=0){
        const at=resting?[0,.3,.3,0]:id==='trunk'?[-.42,0,1.95,.35+yaw]:id==='cushion'?[0,.3,.3,0]:[-.42,0,1.95,-.3];
        cat.position.set(at[0],at[1],at[2]);cat.rotation.y=at[3];
        if(at[1]===0){world.set(at[0],0,at[2]).applyMatrix4(site.matrixWorld);cat.position.y=sampleTerrainHeight(world.x,world.z)-site.position.y;}
        else if(!last.owned.includes('cushion'))cat.position.y=.19;
        const down=resting||id==='cushion';
        if(down&&pet){nap??=poseCat(pet);nap?.update(time%2.4,{sleep:1,bow:0,stride:0},0);}
        else if(nap){nap.dispose();nap=null;}
    }
    /** `free` is the part of the screen the boards leave open: left, top, right and bottom. */
    function draw(renderer,free,time,delta,{at='all',resting=false,yaw=0}={}){
        pose(at,resting,time,yaw);
        const lens=view(at),blend=first?1:1-Math.exp(-5.5*delta);
        first=false;
        eye.lerp(toEye,blend);target.lerp(toTarget,blend);fov+=(lens-fov)*blend;
        const W=innerWidth,H=innerHeight,w=Math.max(80,free.right-free.left),h=Math.max(80,free.bottom-free.top);
        // Fit what is looked at into the free corner of the screen, whatever its shape.
        const need=at==='all'||at==='shop'?Math.max(H/h*.78,H/w*1.22):Math.max(H/h,H/w*.85);
        camera.aspect=W/H;camera.fov=2*T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(fov/2))*need));
        camera.setViewOffset(W,H,W/2-(free.left+free.right)/2,H/2-(free.top+free.bottom)/2,W,H);
        camera.position.copy(eye);
        camera.position.x+=.05*Math.sin(time*.4);camera.position.y+=.03*Math.sin(time*.31);
        camera.lookAt(target);
        renderer.render(scene,camera);
    }
    /** The object under the pointer, if the pointer is near enough to one. */
    const spots={cabinet:[1.4,.7,.1],fence:[-2.35,.45,-.3],trunk:[-1.7,.35,.85],board:[2.95,1.2,.1],tin:[1.22,.2,1.48],tag:[0,1.07,.7],cushion:[0,.3,.5]};
    function pick(x,y,allowed){
        let best=null,near=95;
        for(const id of allowed){
            if(!spots[id])continue;
            world.set(...spots[id]);site.localToWorld(world).project(camera);
            const d=Math.hypot((world.x+1)/2*innerWidth-x,(1-world.y)/2*innerHeight-y);
            if(world.z<1&&d<near){near=d;best=id;}
        }
        return best;
    }
    function anchor(id){
        if(!spots[id]&&id!=='guest')return null;
        if(id==='guest')world.copy(guest.position).add({x:0,y:.75,z:0});else world.set(...spots[id]);
        site.localToWorld(world).project(camera);
        return {x:(world.x+1)/2*innerWidth,y:(1-world.y)/2*innerHeight};
    }
    paint('barn');
    return {site,boardPos,camera,lightYard,refresh,dress,undress,place,draw,pick,anchor,visit,
        preview(id){if(seen!==id){seen=id;show(last,rankNow,id);}},
        enter(){first=true;},
        off(){site.visible=false;source.intensity=0;},
        /** Compile everything while the menu is quiet, so the first Zen run does not stumble over a new house. */
        async warm(renderer,view){
            const hidden=[];
            site.traverse(o=>{if(!o.visible){hidden.push(o);o.visible=true;}});
            const job=renderer.compileAsync(site,view,scene);
            for(const o of hidden)o.visible=false;
            await job;
        },
        collide(pos,x,z){resolveGardenContact(pos,.23,blockers,0,x,z);}};
}
