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
import {animateAlchemy} from './alchemist.js';
import {seals,SEAL_ROOMS} from './royalSeals.js';
import {applyEquippedHat} from './catHats.js';
import {yardLamps} from '../world/yardLamps.js';

const SCALE=.86,TAU=Math.PI*2;
export function trophies(){
    const ids=unlockedAchievementIds();
    return [ids.includes('getaway'),fightRecord()>0,ids.includes('pawl-out'),
        ids.includes('casino-first'),ids.includes('ratshot-tank'),ids.includes('race-first')];
}
/** Where the home's camera stands for every object: from, to, both in the yard around the house, and the lens. */
export const VIEWS={
    all:[[.9,2.15,8.1],[.35,.92,.2],38],
    tag:[[.5,1.25,4.6],[0,.95,.4],36],
    cabinet:[[1.6,1.4,2.55],[1.38,.8,0],38],
    fence:[[-2.3,1.3,1.05],[-2.42,.5,-.4],50],
    trunk:[[-.95,.62,3.75],[-.4,.3,1.75],30],
    notes:[[-.5,1.25,2.9],[-1.0,.5,1.62],34],
    board:[[2.95,1.6,3.6],[2.95,1.2,.1],40],
    tin:[[.72,1.2,3.05],[1.1,.24,1.45],36],
    shop:[[1.5,2.3,7.6],[.1,1.05,.2],40],
    cushion:[[.32,1.02,2.5],[0,.36,.45],38],
    instincts:[[.1,.75,4],[-.35,.35,1.9],30]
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
        const {box,paw,picture,rod,ball}=part('box');
        const card=(c,x,y,z,w,h,d,turn)=>box('paint',c,x,y,z,w,h,d,{round:.008,...turn});
        card(KRAFT,0,.12,0,1.42,.16,1.2);card(0xa06c3a,0,.48,-.57,1.42,.8,.05);
        for(const m of [-1,1]){card(KRAFT,m*.69,.47,0,.05,.84,1.18,{rz:m*-.02});card(0xcf9a60,m*.9,.95,0,.5,.03,1.17,{rz:m*.52});card(KRAFT,m*.535,.49,.57,.34,.82,.05);}
        card(KRAFT,0,.86,.57,1.4,.14,.05);card(0xcf9a60,0,1.03,-.79,1.4,.03,.54,{rx:.7});card(0xcf9a60,0,.1,.84,.73,.03,.55,{rx:.24});
        // Corrugation where the flaps were cut, parcel tape where they gave way.
        for(const m of [-1,1])for(let i=0;i<14;i++)rod('paint',0x9a6a3a,m*1.112,1.07,-.54+i*.083,.013,.03,{sides:6,rz:m*.52});
        for(let i=0;i<9;i++)rod('paint',0x9a6a3a,-.32+i*.08,.037,1.105,.013,.03,{sides:6,rx:.24});
        const tape=(x,y,z,w,h,turn)=>picture(drawing(128,64,(c,W,H)=>{c.fillStyle='#e8d6a6e6';c.fillRect(4,0,W-8,H);c.fillStyle='#fff6';c.fillRect(4,6,W-8,5);c.fillStyle='#a9804e55';for(let i=0;i<9;i++)c.fillRect(i*15,0,2,H);}),x,y,z,w,h,turn);
        tape(0,.87,.599,.24,.17);tape(-.36,.42,.599,.2,.08,{rz:.5});tape(.718,.6,.1,.5,.1,{ry:Math.PI/2,rz:.08});
        picture(drawing(256,192,(c,w,h)=>{
            c.strokeStyle=c.fillStyle='#4a2911';c.lineWidth=7;c.textAlign='center';c.textBaseline='middle';
            for(const x of [62,112]){c.beginPath();c.moveTo(x,92);c.lineTo(x,34);c.moveTo(x-18,54);c.lineTo(x,30);c.lineTo(x+18,54);c.stroke();}
            c.fillRect(38,102,98,8);c.font='38px "Bebas Neue",Impact,sans-serif';c.fillText('THIS SIDE UP',w/2,142);c.fillText('(MOSTLY)',w/2,176);
        }),.721,.42,-.24,.52,.39,{ry:Math.PI/2});
        paw(.52,.55,.6,.11,0x5a3114);paw(-.55,.7,.6,.07,0x5a3114);
        box('cloth',0x6f86a0,0,.225,.1,1.02,.1,.86,{ry:.05,round:.045});box('cloth',0xd9c8a4,-.2,.285,-.12,.5,.07,.36,{ry:-.25,round:.03});
        ball('cloth',0xc9473a,.34,.3,.3,.07);
    }

    // --- The house, nailed together from what the farm did not need any more -----------------
    function shingles({plank,ball,rod},x,y,z,k,depth=1.86,rows=7){
        for(const m of [-1,1])for(let i=0;i<rows;i++){
            const n=7,d=m*(.085+i*.168)*k,h=y+(.69-i*.1155)*k;
            for(let j=0;j<n;j++)plank('roof',x+d,h+r(-.006,.008),z+((j+.5+(i%2?.2:-.2)*.6)/n-.5)*depth*k,.255*k,.036,depth*k/n*.97,{rz:-m*(.59+r(-.03,.05)),ry:r(-.03,.03),shade:r(.68,1.25),wild:.2});
        }
        // Moss likes the shady side.
        for(let i=0;i<8;i++){
            const at=r(.15,1.05),m=r()<.65?-1:1,mz=r(-.42,.42);
            for(let j=0;j<6;j++){const a=at+r(-.07,.07);ball('cloth',[0x6b8a3c,0x587a34,0x7d9a48][j%3],x+m*a*k,y+(.765-a*.687)*k,z+mz*depth*k+r(-.08,.08),r(.018,.045)*k,.018,r(.018,.045)*k,{fine:7,rz:-m*.59});}
        }
        rod('trim',.9,x,y+.755*k,z,.05*k,depth*1.03*k,{sides:8,rx:Math.PI/2});
    }
    function gable(set,x,y,z,k,depth){
        const {plank,nail,paw}=set;
        const half=h=>Math.min(.8,(.735-h)/.687);
        for(const back of [0,1])for(let i=0;i<7;i++)plank('wall',x,y+i*.1*k,z+(back?-.65:.64)*k,half(i*.1-.05)*2*k,.102*k,.07*k,{wild:.2,top:half(i*.1+.05)*2*k});
        for(const m of [-1,1]){plank('trim',x+m*.5*k,y+.345*k,z+.93*k,1.32*k,.1*k,.055*k,{rz:-m*.59,wild:.4});nail(x+m*.2*k,y+.55*k,z+.965*k);nail(x+m*.8*k,y+.15*k,z+.965*k);}
        paw(x,y+.2*k,z+.682*k,.2*k);
        shingles(set,x,y,z,k,depth);
    }
    {
        const set=part('cottage'),{plank,box,nail,put,picture,rod,ball}=set;
        for(let i=0;i<7;i++)plank('trim',-.72+i*.24,.13,.04,.235,.14,1.56,{wild:.6});
        // It stands on whatever the plough turned up.
        const stone=(x,z)=>ball('paint',[0x8b8778,0x9d8f78,0x77705f,0x92806a][Math.floor(r(0,4))],x+r(-.04,.04),r(.02,.05),z+r(-.03,.02),r(.08,.15),r(.05,.09),r(.06,.09),{fine:9,ry:r(-.4,.4),rz:r(-.2,.2)});
        for(let i=0;i<9;i++){stone(-.8+i*.2,.83);stone(-.8+i*.2,-.73);}
        for(let i=0;i<8;i++)for(const m of [-1,1])stone(m*.85,-.6+i*.19);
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
        box('wall',.8,0,.71,-.71,1.54,.98,.02);
        for(let i=0;i<5;i++)plank('trim',-.3+i*.15,.95,-.55,.012,.05,.05,{wild:0});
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
            for(const side of [-1,1])for(let i=0;i<3;i++)rod('cloth',0xb9473c,x+side*(.075+i*.032),2.15+i*.004,.0,.021,.33,{sides:8,top:.015,rz:side*(.05+i*.05)});
            rod('cloth',0xe6cf9f,x,2.295,.004,.018,.31,{sides:8,rz:Math.PI/2});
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
        box('cloth',0x8d7a55,.02,.158,1.03,.66,.022,.36,{ry:.04,round:.01});
        put(new T.PlaneGeometry(.58,.29),new T.MeshStandardMaterial({roughness:1,transparent:true,map:drawing(256,128,(c,w,h)=>{c.strokeStyle='#3b2a1acc';c.lineWidth=5;c.strokeRect(6,6,w-12,h-12);c.fillStyle='#3b2a1a';c.textAlign='center';c.textBaseline='middle';c.font='54px "Bebas Neue",Impact,sans-serif';c.fillText('WIPE PAWS',w/2,h/2+4);})}),0xffffff,.02,.171,1.03,{rx:-Math.PI/2,rz:.04});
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
        const {ball,lathe,wire,put}=part('cushion');
        // Plump, buttoned down in the middle, with a cord around the seam.
        const plump=(x,z)=>{const d=Math.hypot(x,z),a=Math.atan2(z,x);return 1-.13*Math.exp(-d*d*60)*4-.035*(1-Math.abs(Math.sin(a*4)))*Math.min(1,d*3);};
        const g=new T.SphereGeometry(1,56,24),p=g.attributes.position;
        for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);p.setXYZ(i,Math.sign(x)*Math.abs(x)**.8*.47,y*.115*(y>0?plump(x*.5,z*.5):1),Math.sign(z)*Math.abs(z)**.8*.54);}
        g.computeVertexNormals();put(g,'cloth',RED,0,.255,.47);
        wire('cloth',GOLD,Array.from({length:32},(_,i)=>{const a=i*TAU/32,c=Math.cos(a),n=Math.sin(a);return [Math.sign(c)*Math.abs(c)**.8*.472,.255,.47+Math.sign(n)*Math.abs(n)**.8*.542];}),.021,{closed:true,steps:96});
        ball('paint',GOLD,0,.322,.47,.036,.016,.036);
        for(const [x,z] of [[-.4,.02],[.4,.02],[-.4,.92],[.4,.92]]){ball('cloth',GOLD,x,.25,z,.036);lathe('cloth',GOLD,x*1.12,.18,.47+(z-.47)*1.08,[[.036,0],[.032,.03],[.014,.06],[0,.07]],{sides:10});}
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
        const {rod,ball,ring,lathe,put}=part('bowl',.65,1.39);
        lathe('paint',0x2f7f98,0,0,0,[[0,0],[.29,0],[.3,.02],[.285,.07],[.255,.15],[.25,.178],[.235,.186],[.222,.17],[.215,.13]],{sides:44});
        ring('paint',0xf0e3c8,0,.18,0,.238,.014,{rx:Math.PI/2,round:44});ring('paint',0xf0e3c8,0,.035,0,.294,.009,{rx:Math.PI/2,round:44});
        rod('paint',0x3a2416,0,.158,0,.222,.02,{sides:30});
        for(let i=0;i<26;i++)ball('paint',[0xa9713b,0xc08a4b,0x8d5a2c][i%3],Math.sin(i*2.4)*Math.sqrt(i)*.038,.187+(26-i)*.0016,Math.cos(i*2.4)*Math.sqrt(i)*.038,.028,.019,.028,{fine:9,rx:i});
        for(let i=0;i<7;i++){const a=i*TAU/7+.35;for(const [dx,dy,q] of [[0,0,.02],[-.02,.026,.009],[0,.034,.009],[.02,.026,.009]])ball('paint',0xf0e3c8,Math.cos(a+dx*3.6)*(.283-(.09+dy)*.17),.09+dy,Math.sin(a+dx*3.6)*(.283-(.09+dy)*.17),q,q,.006,{fine:9,ry:Math.PI/2-a});}
        // Tonight: one sardine, whole.
        const fish=new T.SphereGeometry(1,30,16),fp=fish.attributes.position;
        for(let i=0;i<fp.count;i++){const x=fp.getX(i),k=.55+.45*Math.cos((x-.3)*1.25);fp.setXYZ(i,x*.19,fp.getY(i)*.052*k,fp.getZ(i)*.042*k);}
        fish.computeVertexNormals();put(fish,'metal',0xb4cbd6,.01,.262,0,{ry:.5,rz:.08});
        const at=(d,z=0)=>[.01+Math.cos(.5)*d+Math.sin(.5)*z,.262+d*.08,-Math.sin(.5)*d+Math.cos(.5)*z];
        for(const m of [-1,1]){const [x,y,z]=at(-.2,m*.028);ball('metal',0x8fb0bf,x,y,z,.052,.008,.02,{ry:.5+m*.6});const e=at(.145,m*.027);ball('paint',0xf7f2e2,e[0],e[1]+.012,e[2],.012);ball('paint',INK,e[0]+.003,e[1]+.015,e[2]+m*.007,.007);}
        for(let i=0;i<3;i++){const [x,y,z]=at(.09-i*.055);ring('paint',0x6f8f9f,x,y+.004,z,.043-i*.003,.0025,{ry:.5+Math.PI/2,round:20,sides:4});}
        const [tx,ty,tz]=at(-.01);ball('metal',0x8fb0bf,tx,ty+.052,tz,.045,.02,.005,{ry:.5});
    }
    {
        const {rod,ring,ball,plank,box,put}=part('tower',-1.45,-.42);
        const rug=0x5d7f84,rugDark=0x476469;
        rod('cloth',rugDark,0,.06,0,.46,.12,{sides:36});
        for(const [x,z,y,h] of [[.2,.12,.62,1.05],[-.2,-.1,.9,1.6]]){rod('paint',ROPE,x,y,z,.075,h,{sides:12});for(let i=0;i<h/.05;i++)ring('paint',i%3?ROPE:0xa98a58,x,y-h/2+.03+i*.05,z,.077,.022,{rx:Math.PI/2+.05,round:12,sides:5});}
        // A den half way, a hammock above it, the lookout on top.
        box('cloth',rug,-.05,.86,0,.62,.4,.56,{ry:.1,round:.07});rod('paint',INK,-.02,.86,.27,.13,.05,{sides:32,rx:Math.PI/2,ry:0});ring('paint',0xf0e3c8,-.02,.86,.297,.135,.016);
        rod('cloth',rugDark,.2,1.2,.12,.33,.07,{sides:32});
        ball('cloth',RED,.2,1.25,.12,.28,.05,.28);
        rod('cloth',rugDark,-.2,1.72,-.1,.36,.07,{sides:32});ring('cloth',rug,-.2,1.8,-.1,.32,.06,{rx:Math.PI/2,sides:12,round:36});ball('cloth',0xe6d3a4,-.2,1.77,-.1,.28,.05,.28);
        for(const [x,y,z,q] of [[0,.115,0,.455],[.2,1.235,.12,.325],[-.2,1.69,-.1,.355]])ring('cloth',rug,x,y,z,q,.022,{rx:Math.PI/2,round:40});
        for(const x of [-.09,.09])put(new T.ConeGeometry(.06,.09,4),'cloth',rug,-.03+x*1.9,1.08,.18,{ry:.8});
        for(const [x,y] of [[-.25,.95],[-.27,.77]])ball('paint',0xf0e3c8,x,y,.302,.018,.018,.006);
        rod('paint',0xf0e3c8,.42,1.02,.25,.005,.34,{sides:4});ball('paint',0xf0b13c,.42,.83,.25,.055);
    }
    {
        const {plank,box,nail,ball,rod}=part('cabinet',1.62,0);
        for(let i=0;i<5;i++)plank('wall',-.46+i*.23,.72,-.25,.225,1.36,.045);
        for(const m of [-1,1]){plank('trim',m*.58,.7,0,.08,1.4,.54);nail(m*.58,1.2,.28);nail(m*.58,.3,.28);}
        box('trim',.55,0,.72,-.285,1.16,1.36,.02);
        for(const y of [.12,.7])plank('trim',0,y,.01,1.12,.06,.52,{wild:.3});
        for(const [x,y] of [[-.36,.7],[0,.7],[.36,.7],[-.36,.12],[0,.12],[.36,.12]]){box('metal',0xd9a441,x,y,.278,.15,.04,.012);for(const m of [-1,1])ball('metal',0x7a5520,x+m*.062,y,.286,.005);}
        for(const m of [-1,1]){
            plank('trim',m*.36,1.51,0,.78,.03,.66,{rz:-m*.3,wild:.2});
            for(let i=0;i<4;i++)for(let j=0;j<4;j++)plank('roof',m*(.1+i*.185),1.633-i*.0575,-.27+j*.18+(i%2?.03:0),.24,.026,.172,{rz:-m*(.3+r(-.03,.05)),wild:.2,shade:r(.7,1.2)});
        }
        rod('trim',.9,0,1.66,0,.035,.76,{sides:8,rx:Math.PI/2});
        plank('trim',0,1.4,.26,1.24,.1,.05,{wild:.5});ball('metal',GOLD,0,1.42,.3,.06,.06,.02);
    }
    // Three on each shelf.
    const prizes=TROPHIES.map((build,i)=>{
        const x=1.62+(i%3-1)*.36;
        const set=part('prize'+i,x,.06,i%2?-.18:.14);
        build(set);
        parts['prize'+i].position.y=i<3?.735:.155;parts['prize'+i].scale.setScalar(1.2);
        return parts['prize'+i];
    });

    // A wax seal with the crown hangs below each trophy, once it has been earned.
    const WAX=[0xb9361f,0x9c1f3a,0x3f7d43,0x5e3699,0x345f87,0xb87514];
    SEAL_ROOMS.forEach((room,i)=>{
        const {ball,box}=part('seal-'+room,1.62+(i%3-1)*.36,.06,0),y=i<3?.655:.075,z=.292;
        ball('paint',WAX[i],0,y,z,.047,.047,.013,{fine:24});
        box('metal',GOLD,0,y-.013,z+.013,.04,.009,.006);
        for(const [m,h] of [[-1,.022],[0,.032],[1,.022]])box('metal',GOLD,m*.0155,y-.006+h/2,z+.013,.009,h,.006);
    });

    // --- What was always there: costumes, savings and the neighbourhood's opinion --------------
    {
        const {plank,box,rod,ball,ring,lathe,wire,put,picture}=part('trunk',-1.98,.98,.42);
        const HIDE=0x6e3a24,BRASS=0xd0a04a;
        for(let i=0;i<4;i++)box('paint',[HIDE,0x643320,0x74402a,0x683722][i],0,.09+i*.093,0,.78,.09,.46);
        for(const x of [-.27,.27])box('trim',.8,x,.23,0,.075,.4,.49);
        for(const y of [.05,.4])box('metal',BRASS,0,y,.0,.8,.022,.478);
        for(const mx of [-1,1])for(const y of [.07,.38])for(const z of [-.225,.225])box('metal',BRASS,mx*.38,y,z,.075,.075,.06,{round:.018});
        box('metal',BRASS,0,.35,.236,.13,.13,.025);rod('paint',INK,0,.345,.25,.014,.01,{rx:Math.PI/2});box('paint',INK,0,.323,.25,.01,.035,.008);
        for(const m of [-1,1])wire('trim',.7,[[m*.4,.27,-.1],[m*.45,.24,-.06],[m*.45,.23,.06],[m*.4,.27,.1]],.017);
        // The lid is a barrel, and it has not closed since the second costume.
        const lid=new T.CylinderGeometry(.24,.24,.78,28,1,false,0,Math.PI);lid.rotateZ(Math.PI/2);lid.scale(1,.75,1);
        put(lid,'paint',HIDE,0,.65,-.29,{rx:-1.72});
        box('paint',0x3a1f14,0,.655,-.272,.73,.42,.012,{rx:-.15});
        for(const x of [-.27,.27])ring('trim',.8,x,.65,-.3,.235,.024,{arc:Math.PI,ry:Math.PI/2,rx:0,round:20}).rotation.set(-1.72+Math.PI/2,Math.PI/2,0,'XYZ');
        picture(drawing(192,96,(c,w,h)=>{c.fillStyle='#e9d6ab';c.fillRect(0,0,w,h);c.strokeStyle='#8c2a1f';c.lineWidth=5;c.strokeRect(7,7,w-14,h-14);c.fillStyle='#8c2a1f';c.textAlign='center';c.textBaseline='middle';c.font='46px "Bebas Neue",Impact,sans-serif';c.fillText('WARDROBE',w/2,h/2+3);}),0,.7,-.255,.36,.17,{rx:-.15,rz:.03});
        // Everything the cat has ever been.
        ball('cloth',0xb3241f,-.2,.44,-.02,.17,.09,.16);ball('cloth',0x2f6f86,.13,.43,.02,.19,.07,.16,{rz:-.2});ball('cloth',0x6a3d78,-.02,.45,-.1,.16,.08,.1);
        const drape=(c,x,w,h,z=.245)=>{const g=new T.PlaneGeometry(w,h,14,8),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,.012*Math.sin(p.getX(i)/w*16)+(p.getY(i)>h*.38?-.05*(p.getY(i)-h*.38)/(h*.12):0));g.computeVertexNormals();const back=g.clone().rotateY(Math.PI);put(g,'cloth',c,x,.46-h/2,z);put(back,'cloth',c,x,.46-h/2,z-.004);};
        drape(0xe8ab3f,-.2,.17,.3);drape(0xf0e3c8,.16,.13,.22);
        for(let i=0;i<5;i++)box('cloth',i%2?0xb3241f:0xf0e3c8,.16,.27+i*.036,.262,.12,.018,.006);
        // Top hat
        lathe('cloth',0x1c1920,.2,.5,.02,[[.0,.005],[.155,0],[.168,.012],[.15,.018],[.098,.02],[.093,.1],[.106,.205],[.1,.215],[0,.215]],{rz:-.2,rx:.12,sides:36});ring('cloth',RED,.206,.532,.024,.097,.013,{rx:Math.PI/2+.12,ry:.2,round:32});
        // Spare moustache, sheriff's star, clapperboard
        for(const m of [-1,1])ball('cloth',0x2a1712,-.22+m*.035,.535,.09,.045,.016,.018,{rz:-m*.35});
        box('paint',0x1d1a1c,-.56,.17,.2,.3,.24,.025,{ry:.5,rx:-.16});
        for(let i=0;i<5;i++)box('paint',i%2?0x1d1a1c:0xf4ecd8,-.665+i*.0525,.315,.215-i*.0285,.056,.045,.028,{ry:.5,rx:-.16});
        picture(drawing(192,144,(c,w,h)=>{c.strokeStyle=c.fillStyle='#f1e8d0';c.lineWidth=3;c.strokeRect(6,6,w-12,h-12);c.font='34px "Bebas Neue",Impact,sans-serif';c.fillText('CASA GATO',16,42);c.fillText('TAKE  9',16,92);c.beginPath();c.moveTo(6,54);c.lineTo(w-6,54);c.moveTo(6,104);c.lineTo(w-6,104);c.stroke();}),-.553,.16,.2155,.26,.19,{ry:.5,rx:-.16});
        // Film reel leaning on the side
        for(const z of [.18,.225])rod('metal',0xb4bbbc,.5,.17,z,.17,.008,{sides:36,rx:Math.PI/2});rod('paint',0x241b1a,.5,.17,.2,.135,.035,{sides:32,rx:Math.PI/2});
        for(let i=0;i<5;i++){const a=i*TAU/5;rod('paint',0x3a2c28,.5+Math.cos(a)*.092,.17+Math.sin(a)*.092,.2275,.036,.006,{sides:20,rx:Math.PI/2});}rod('metal',BRASS,.5,.17,.23,.022,.012,{rx:Math.PI/2});
        wire('paint',0x241b1a,[[.64,.1,.2],[.72,.02,.24],[.66,.015,.36],[.52,.012,.38],[.5,.012,.32]],.009);
    }
    {
        const {rod,ball,ring,put,picture}=part('tin',1.42,1.72,-.25);
        ball('paint',0x4a3322,0,.0,0,.36,.09,.32);ball('paint',0x5b402b,-.26,.02,.12,.15,.08,.12);
        rod('metal',0x2f5f88,0,.13,0,.21,.24,{sides:28});for(const y of [.03,.235])ring('metal',0xe0b04f,0,y,0,.212,.012,{rx:Math.PI/2,round:28});
        put(new T.CylinderGeometry(.2125,.2125,.17,48,1,true),new T.MeshStandardMaterial({roughness:.45,metalness:.2,map:drawing(1024,128,(c,w,h)=>{
            c.fillStyle='#1f4c74';c.fillRect(0,0,w,h);c.fillStyle='#f0e3c8';c.fillRect(0,8,w,5);c.fillRect(0,h-13,w,5);
            c.textAlign='center';c.textBaseline='middle';c.font='66px "Bebas Neue",Impact,sans-serif';
            for(let i=0;i<3;i++){const x=(i+.5)*w/3;c.fillStyle='#f0e3c8';c.fillText('BISCUITS',x,h/2+4);c.fillStyle='#e8ab3f';const p=x+w/6;c.beginPath();c.ellipse(p,72,17,13,0,0,TAU);c.fill();for(const [q,v] of [[-21,54],[-8,42],[8,42],[21,54]]){c.beginPath();c.ellipse(p+q,v,6,8,0,0,TAU);c.fill();}}
        })}),0xffffff,0,.13,0,{ry:-.35});
        rod('metal',0x2f5f88,-.28,.13,.08,.215,.04,{sides:28,rz:1.15,ry:.2});
        for(let i=0;i<20;i++){const a=i*2.4,d=.036*Math.sqrt(i);rod('metal',i%4?0xf0b93f:0xffd978,Math.cos(a)*d,.27-d*.18+(i%3)*.006,Math.sin(a)*d,.045,.014,{sides:22,rx:r(-.5,.5),rz:r(-.5,.5)});}
        for(const [x,z] of [[.3,.15],[.24,.27],[-.1,.33]])rod('metal',0xf0b93f,x,.05,z,.045,.014,{sides:22,rx:.2});
    }
    {
        // The field journal, open on the stump the cat sits behind while it watches the yard.
        const {box,ball,rod,ring}=part('notes',-1.2,1.86,.36),BARK=0x5f4229;
        rod('paint',BARK,0,.17,0,.25,.34,{top:.215,sides:22});
        for(let i=0;i<11;i++){const a=i*TAU/11;ball('paint',i%2?0x523823:0x6b4c30,Math.cos(a)*.225,.13+r(-.02,.03),Math.sin(a)*.225,.045,.15,.04,{ry:-a,fine:9});}
        for(const a of [.5,2.3,4.1])ball('paint',BARK,Math.cos(a)*.26,.03,Math.sin(a)*.26,.13,.05,.065,{ry:-a,fine:10});
        rod('paint',0xd0a468,0,.343,0,.21,.012,{sides:28});for(const d of [.06,.11,.16])ring('paint',0xa97a45,0,.35,0,d,.003,{rx:Math.PI/2,round:26,sides:5});
        ball('paint',0x6f8f45,-.17,.2,.19,.07,.045,.03,{ry:.7,fine:10});
        const tilt=.42,book=new T.Group();book.position.set(0,.425,.0);book.rotation.set(tilt,-.12,0);
        parts.notes.add(book);
        const page=kit.tools(book);
        box('trim',.6,0,.4,-.105,.34,.1,.03,{rx:tilt});box('trim',.7,0,.363,.14,.3,.03,.03);
        for(const m of [-1,1]){
            page.box('cloth',0x7a2c20,m*.139,0,0,.272,.016,.37,{round:.006,rz:m*.05});
            page.box('paint',0xe9dcb8,m*.13,.02,0,.25,.026,.34,{round:.004,rz:m*.05});
            const leaf=new T.PlaneGeometry(.25,.34,10,1),q=leaf.attributes.position;
            for(let i=0;i<q.count;i++){const u=m*q.getX(i)/.25+.5;q.setZ(i,.02*Math.sin(u*Math.PI)*(1.25-u)+.013*u);}
            leaf.computeVertexNormals();
            const map=drawing(384,512,(c,w,h)=>{
                c.fillStyle='#f5ead0';c.fillRect(0,0,w,h);const g=c.createLinearGradient(m<0?w:0,0,m<0?w-120:120,0);g.addColorStop(0,'#6b4a2655');g.addColorStop(1,'#6b4a2600');c.fillStyle=g;c.fillRect(0,0,w,h);
                c.fillStyle=c.strokeStyle='#33211a';c.lineCap='round';c.textAlign='center';
                if(m<0){
                    c.font='58px "Bebas Neue",Impact,sans-serif';c.fillText('SUSPECT No. 1',w/2,76);c.lineWidth=7;
                    c.beginPath();c.ellipse(w/2,262,92,108,0,0,TAU);c.stroke();for(const s of [-1,1]){c.beginPath();c.arc(w/2+s*88,166,46,0,TAU);c.fillStyle='#f5ead0';c.fill();c.stroke();c.fillStyle='#33211a';c.beginPath();c.arc(w/2+s*36,242,13,0,TAU);c.fill();c.lineWidth=4;for(const y of [-14,4,22]){c.beginPath();c.moveTo(w/2+s*34,302+y*.4);c.lineTo(w/2+s*132,300+y);c.stroke();}c.lineWidth=7;}
                    c.beginPath();c.ellipse(w/2,290,17,12,0,0,TAU);c.fill();c.fillRect(w/2-13,330,11,22);c.fillRect(w/2+2,330,11,22);
                    c.strokeStyle='#b3241f';c.lineWidth=9;c.beginPath();c.ellipse(w/2,250,158,176,.1,0,TAU*.97);c.stroke();c.fillStyle='#b3241f';c.font='40px "Special Elite",Georgia,serif';c.fillText('TOO CALM',w/2,484);
                }else{
                    c.globalAlpha=.75;c.lineWidth=5;for(let i=0;i<9;i++){const y=66+i*38;c.beginPath();c.moveTo(48,y);for(let x=48;x<(i%4===3?210:336);x+=16)c.lineTo(x+16,y+((x*7+i*13)%9-4));c.stroke();}c.globalAlpha=1;
                    const X=w*.66,Y=440;c.fillStyle='#33211acc';c.beginPath();c.ellipse(X,Y,32,26,0,0,TAU);c.fill();for(const [a,b] of [[-36,-26],[-13,-42],[13,-42],[36,-26]]){c.beginPath();c.ellipse(X+a,Y+b,11,14,0,0,TAU);c.fill();}
                }
            });
            page.put(leaf,new T.MeshStandardMaterial({map,roughness:.95,side:T.DoubleSide}),0xffffff,m*.13,.036,0,{rx:-Math.PI/2,rz:0});
        }
        page.box('cloth',0xe8ab3f,.03,.045,.2,.018,.004,.1);
        // A pencil with opinions about the eraser.
        rod('paint',0xe8ab3f,.2,.375,.16,.012,.2,{sides:6,rz:Math.PI/2-.1,ry:.5});ball('paint',0xd9806f,.112,.372,.208,.014,.014,.014,{fine:7});
    }
    {
        const {plank,paw,picture,box,ball,rod}=part('fence',-2.72,-.38,.32);
        const heights=[.62,.72,.95,.8,.68,.58],colors=[0x2f6f86,0xb3241f,0xe8ab3f,0x4f7f3a,0x6a3d78,0x2a1712];
        heights.forEach((h,i)=>{const x=-.6+i*.24;plank('wall',x,h/2,0,.2,h,.05,{wild:1.4,rz:r(-.03,.03)});paw(x,h-.2,.036,.1,colors[i]);});
        for(const y of [.2,.46])plank('trim',0,y,-.045,1.44,.075,.04);
        for(const [i,c,n] of [[2,GOLD,1],[3,0xc3ccd0,2],[1,0xb9713a,3]]){
            const x=-.6+i*.24,y=heights[i]-.4;
            for(const m of [-1,1])box('cloth',RED,x+m*.024,y-.085,.04,.034,.12,.008,{rz:m*.2});
            for(let j=0;j<12;j++){const a=j*TAU/12;ball('cloth',RED,x+Math.cos(a)*.046,y+Math.sin(a)*.046,.042,.017,.017,.008,{fine:8});}
            rod('metal',c,x,y,.05,.042,.014,{sides:28,rx:Math.PI/2});
            picture(drawing(64,64,(q,w,h)=>{q.fillStyle='#3a220f';q.textAlign='center';q.textBaseline='middle';q.font='54px "Bebas Neue",Impact,sans-serif';q.fillText(n,w/2,h/2+4);}),x,y,.0585,.06,.06);
        }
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
        box('trim',.5,0,1.19,-.045,1.6,1.06,.02);
        // Three hands, three kinds of paper, all of them a little damp.
        const NOTES=[[-.52,1.2,.42,.62,.05,'#f6ecc9','LOST','ONE LEFT BOOT'],[.02,1.13,.4,.56,-.04,'#d8b17a','PSST','NO QUESTIONS'],[.54,1.24,.4,.6,.07,'#f7ead0','WANTED','A FAST CAT']];
        NOTES.forEach(([x,y,w,h,z,paper,title,line],n)=>{
            const map=drawing(256,Math.round(256*h/w),(c,W,H)=>{
                const d=dice(40+n);
                c.fillStyle=paper;c.beginPath();c.moveTo(3,4);for(let i=1;i<=12;i++)c.lineTo(i*W/12-3,3+d()*4);for(let i=1;i<=14;i++)c.lineTo(W-3-d()*4,i*H/14-4);for(let i=11;i>=0;i--)c.lineTo(i*W/12+3,H-3-d()*7);c.closePath();c.fill();
                const g=c.createRadialGradient(W/2,H/2,W*.2,W/2,H/2,H*.7);g.addColorStop(0,'#0000');g.addColorStop(1,'#7a4a1c55');c.globalCompositeOperation='source-atop';c.fillStyle=g;c.fillRect(0,0,W,H);
                c.strokeStyle='#7a4a1c40';c.lineWidth=5;c.beginPath();c.arc(W*.76,H*.83,28,0,5.4);c.stroke();
                c.fillStyle=c.strokeStyle='#3a2212';c.textAlign='center';c.font='68px "Bebas Neue",Impact,sans-serif';c.fillText(title,W/2,82);c.fillRect(32,94,W-64,4);
                c.lineWidth=7;c.lineCap='round';
                if(n===0){c.beginPath();c.moveTo(104,122);c.lineTo(104,196);c.quadraticCurveTo(108,216,150,216);c.quadraticCurveTo(178,214,168,196);c.quadraticCurveTo(146,188,142,170);c.lineTo(142,122);c.closePath();c.stroke();for(let i=0;i<3;i++){c.beginPath();c.moveTo(126,138+i*16);c.lineTo(142,138+i*16);c.stroke();}}
                if(n===1){for(const m of [-1,1]){c.beginPath();c.arc(W/2+m*34,142,20,0,TAU);c.fill();}c.beginPath();c.ellipse(W/2,172,42,38,0,0,TAU);c.fill();c.fillStyle='#0f0906';c.fillRect(W/2-46,154,92,20);c.fillStyle='#f3dcaf';for(const m of [-1,1])c.fillRect(W/2+m*18-7,160,14,6);c.fillStyle='#3a2212';}
                if(n===2){c.beginPath();c.moveTo(88,190);c.lineTo(82,118);c.lineTo(110,140);c.lineTo(146,140);c.lineTo(174,118);c.lineTo(168,190);c.quadraticCurveTo(128,228,88,190);c.fill();c.fillStyle=paper;for(const m of [-1,1]){c.beginPath();c.ellipse(W/2+m*18,168,8,5,0,0,TAU);c.fill();}c.fillStyle='#3a2212';}
                c.font='30px "Special Elite",Georgia,serif';c.fillText(line,W/2,258);c.fillRect(48,280,W-96,4);c.fillRect(66,296,W-132,4);
            });
            // Held by one pin, so the corners lift.
            const g=new T.PlaneGeometry(w,h,8,10),p=g.attributes.position;
            for(let i=0;i<p.count;i++){const u=p.getX(i)/w*2,v=.5-p.getY(i)/h;p.setZ(i,.004+.035*v*v+.03*u*u*v*v);}
            g.computeVertexNormals();
            put(g,new T.MeshStandardMaterial({map,roughness:.95,transparent:true,alphaTest:.4,side:T.DoubleSide}),0xffffff,x,y,.045,{rz:z});
            ball('paint',0xc22a22,x-Math.sin(z)*h*.43,y+h*.43,.072,.026,.026,.02);rod('metal',0xb7bdbd,x-Math.sin(z)*h*.43,y+h*.43,.055,.006,.03,{sides:6,rx:Math.PI/2});
        });
        for(const m of [-1,1])for(const y of [.8,1.06,1.32,1.58])nail(m*.74,y,.04);
        for(const m of [-1,1])for(let i=0;i<5;i++)ball('paint',[0x8b8778,0x9d9887,0x77756b][i%3],m*.8+Math.cos(i*1.3)*.13,.03,Math.sin(i*1.3)*.13,.075,.055,.07,{fine:9});
    }
    for(const id of Object.keys(parts))kit.bake(parts[id],{ground:!/^(prize|seal)/.test(id)&&id!=='cushion'});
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
        for(const [id,side,color] of [['lantern',-1,0xffca64],['ruby',1,0xf43d52]]){
            const {ball,rod}=part(id),x=side*1.28;
            rod('paint',INK,x,.32,1.2,.043,.64,{sides:8});
            for(const y of [.63,.9])rod('paint',0xc08c41,x,y,1.2,.155,.04,{sides:8});
            ball('glow',color,x,.77,1.2,.13,.16,.13,{fine:8});
            kit.bake(parts[id]);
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
        kit.bake(g,{ground:false});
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
        const arm=new T.Group();board.add(arm);kit.tools(arm).plank('trim',0,2.12,.3,.06,.06,.7);kit.bake(arm,{ground:false});
        lamp(board,0,1.88,.58);
    }
    const source=yardLamps(scene).add(0xffb565,8.5,1.7);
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
    let pet,nap,fitting=null,inspection=0;
    function dress(model=player.catModel){
        nap?.dispose();nap=null;pet?.removeFromParent();pet=null;
        if(!model)return;
        pet=clone(model);pet.position.set(0,0,0);pet.rotation.set(0,0,0);pet.visible=true;
        pet.traverse(o=>{if(o.isMesh)o.castShadow=true;});
        inspection=0;
        cat.add(pet);cat.scale.copy(player.container.scale);
    }
    /** Lets the cat in the yard try on a hat or a coat that is not its own yet. Null puts everything back. */
    async function tryOn(item){
        if(fitting?.id===item?.id)return;
        fitting=item;
        if(!item)return dress();
        try{
            const model=item.kind==='coat'?await player.loadCoat(item.id):player.catModel;
            if(fitting!==item||!model)return;
            dress(model);pet.visible=false;
            const now=pet;
            await applyEquippedHat(now,{roll:false,wear:item.kind==='hat'?item.id:null});
            now.visible=true;
        }catch{if(fitting===item){fitting=null;dress();}}
    }
    function undress(){fitting=null;nap?.dispose();nap=null;pet?.removeFromParent();pet=null;}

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
        const style=LOOKS[trying]?trying:profile.style,cottage=has('cottage')||has('mansion')||trying==='lights',mansion=has('mansion');
        paint(style);
        const got=trophies(),size=mansion?'mansion':'cottage';
        for(const [id,g] of Object.entries(parts)){
            g.visible=id==='box'?!cottage:id==='cottage'||id==='sign'?cottage:['trunk','tin','fence','notes','tufts','cabinet'].includes(id)?true
                :id==='lantern'||id==='ruby'?profile.market?.owned.includes(id)
                :id==='lights'?(rank>=9||trying==='lights')&&cottage:id.startsWith('prize')?got[+id.slice(5)]:id.startsWith('seal-')?seals.has(id.slice(5)):id.startsWith('gift-')?souvenirs.includes(id.slice(5))
                :id.startsWith('look-')?id==='look-'+style||(cottage&&id==='look-'+style+'-'+size):has(id);
        }
        for(const [id,g] of Object.entries(parts))for(const mesh of g.children){
            const bare=trying==='lights'&&!owned.includes('cottage');
            const thin=(id===trying&&id!=='lights'&&!owned.includes(id))||((bare||(trying==='cottage'&&!owned.includes('cottage')))&&(id==='sign'||id==='cottage'));
            if(thin){mesh.userData.real??=mesh.material;mesh.material=ghost;mesh.castShadow=false;}
            else if(mesh.userData.real){mesh.material=mesh.userData.real;mesh.castShadow=mesh.material!==materials.glow&&!mesh.material.transparent;delete mesh.userData.real;}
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
        for(const [id,radius] of [['post',.28],['cabinet',.57],['tower',.39],['bowl',.24],['trunk',.34],['tin',.2],['notes',.25],['gift-heist',.44],['gift-casino',.2],['gift-fight',.18],['gift-lab',.38],['gift-ratshot',.38],['gift-race',.24],['gift-boot',.15],['gift-cake',.24]])
            if(parts[id].visible)solid(parts[id].position.clone().multiplyScalar(SCALE),radius,id.startsWith('gift')||id==='trunk'||id==='notes'?.7:3);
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
    /** Wild flowers grow anywhere in the yard, but not through the floor. */
    function weed(){
        const spot=new T.Matrix4(),none=new T.Matrix4().makeScale(0,0,0);
        site.updateMatrixWorld(true);
        const inside=at=>{site.worldToLocal(at);return Math.abs(at.x-.15)<1.7&&at.z>-1&&at.z<1.55;};
        const pull=mesh=>{
            mesh.updateWorldMatrix(true,false);
            for(let i=0;i<mesh.count;i++){
                mesh.getMatrixAt(i,spot);
                if(inside(world.setFromMatrixPosition(spot).applyMatrix4(mesh.matrixWorld))){mesh.setMatrixAt(i,none);mesh.instanceMatrix.needsUpdate=true;}
            }
        };
        scene.traverse(o=>{if(o.name!=='flowers')return;
            if(o.isInstancedMesh)pull(o);
            else for(const patches of o.children)patches.hideWhere(at=>inside(world.copy(at)));
        });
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
        weed();
        // Everything that stands away from the house follows the ground as well.
        for(const [id,g] of Object.entries(parts)){
            if(!/^(gift-|trunk|tin|fence|notes)/.test(id))continue;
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
        if(pet?.userData.alchemy){
            const inspecting=at==='trunk'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
            inspection=inspecting?inspection+delta:0;
            const lean=T.MathUtils.smoothstep(inspection,.3,.95)-T.MathUtils.smoothstep(inspection,1.5,1.68);
            const recoil=Math.max(0,1-Math.abs(inspection-1.73)/.18);
            pet.rotation.x=lean*.095-recoil*.14;
            pet.rotation.z=lean*.1;
            pet.position.y=recoil*.04;
            animateAlchemy(pet,time,inspecting?inspection:-1);
        }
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
    const spots={cabinet:[1.4,.7,.1],fence:[-2.35,.45,-.3],trunk:[-1.7,.35,.85],notes:[-1.03,.45,1.6],board:[2.95,1.2,.1],tin:[1.22,.2,1.48],tag:[0,1.07,.7],cushion:[0,.3,.5]};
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
    return {site,boardPos,camera,lightYard,refresh,dress,undress,tryOn,place,draw,pick,anchor,visit,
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
