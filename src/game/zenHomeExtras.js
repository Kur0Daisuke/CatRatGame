import * as T from 'three';
import {drawing} from './zenHomeKit.js';

const TAU=Math.PI*2;

const stand=({lathe},q=.15)=>lathe('paint',0x3a2116,0,0,0,[[0,0],[q*1.12,0],[q*1.15,.008],[q*1.02,.02],[q,.032],[0,.034]]);
const word=(text,w,h,ink,size,paper=null)=>drawing(w,h,c=>{
    if(paper){c.fillStyle=paper;c.fillRect(0,0,w,h);}
    c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';c.font=size+'px "Bebas Neue",Impact,sans-serif';c.fillText(text,w/2,h/2+size*.05);
});
/** A wedge of the good stuff, holes and all. */
function wedge({put,ball},x,y,z,size,turn){
    const shape=new T.Shape();shape.moveTo(0,0);shape.absarc(0,0,size,-.42,.42);shape.lineTo(0,0);
    const g=new T.ExtrudeGeometry(shape,{depth:size*.5,bevelEnabled:true,bevelSize:size*.03,bevelThickness:size*.03,bevelSegments:2,curveSegments:10});
    g.rotateX(-Math.PI/2);put(g,'paint',0xf6bd45,x,y,z,{ry:turn});
    const c=Math.cos(turn),n=Math.sin(turn),at=(a,b)=>[x+c*a+n*b,z-n*a+c*b];
    for(const [a,h,q] of [[.35,.3,.08],[.62,.16,.1],[.78,.36,.07]]){const [px,pz]=at(size*a*Math.cos(.42)+.0,size*a*Math.sin(.42)+size*.012);ball('paint',0xc98a22,px,y+size*h,pz,size*q,size*q,size*.03,{fine:12,ry:turn+.42});}
    for(const [a,b,q] of [[.5,.05,.08],[.78,-.16,.07],[.76,.2,.05]]){const [px,pz]=at(size*a,size*b);ball('paint',0xc98a22,px,y+size*.532,pz,size*q,size*.012,size*q,{fine:12});}
}

/** The six trophies, small copies of what was really won. Each stands on y = 0. */
export const TROPHIES=[
    function cheese(set){
        const {lathe,ball}=set;
        stand(set,.145);
        lathe('paint',0xf3b13c,-.01,.034,0,[[0,0],[.118,0],[.13,.014],[.13,.075],[.118,.092],[0,.094]]);
        lathe('paint',0xc23f2c,-.01,.034,0,[[.1305,.03],[.1325,.034],[.1325,.056],[.1305,.06]]);
        for(const [a,d,q] of [[.5,.07,.02],[2.2,.05,.014],[4.1,.08,.024],[5.2,.03,.012]])ball('paint',0xc98a22,-.01+Math.cos(a)*d,.128,Math.sin(a)*d,q,.004,q);
        wedge(set,-.03,.132,.03,.15,-.9);
    },
    function gloves(set){
        const {ball,lathe,wire,box}=set;
        stand(set,.15);
        for(const m of [-1,1]){
            ball('paint',0xb3241f,m*.075,.18,.01,.075,.085,.082,{rz:-m*.22});ball('paint',0xb3241f,m*.07,.215,.035,.066,.05,.066,{rz:-m*.22});
            ball('paint',0xc9332a,m*.022,.165,.062,.028,.052,.032,{rz:m*.45});
            lathe('paint',0xf0e3c8,m*.086,.045,.0,[[.046,0],[.056,.006],[.05,.05],[.056,.072],[.05,.08]],{sides:24});
            box('paint',0xe8ab3f,m*.088,.082,.052,.045,.022,.008,{ry:m*.1});
        }
        wire('paint',0xf0e3c8,[[-.085,.12,-.04],[-.05,.27,-.03],[0,.31,0],[.05,.27,-.03],[.085,.12,-.04]],.006);
    },
    function egg(set){
        const {ball,wire,lathe}=set;
        stand(set,.125);
        lathe('paint',0x4d6a43,0,.03,0,[[.03,0],[.075,.03],[.1,.09],[.103,.14],[.085,.2],[.05,.24]],{sides:28});
        for(let i=0;i<4;i++){const a=i*TAU/4+.4,c=Math.cos(a),n=Math.sin(a);wire('paint',0x86a35d,[[c*.045,.25,n*.045],[c*.075,.275,n*.075],[c*.115,.27,n*.115],[c*.125,.245,n*.125]],.017,{sides:8});}
        ball('glow',0xb9ff6a,0,.262,0,.044,.02);
        for(let i=0;i<14;i++){const a=i*2.4,y=.07+i*.011,q=.098-.6*Math.abs(y-.15)**1.6;ball('paint',i%3?0x3c5337:0x6f8d52,Math.cos(a)*q,y,Math.sin(a)*q,.011+(i%3)*.004,.014,.011);}
        for(let i=0;i<3;i++){const a=i*2.1;wire('paint',0x324a30,[[Math.cos(a)*.03,.035,Math.sin(a)*.03],[Math.cos(a)*.1,.05,Math.sin(a)*.1],[Math.cos(a+.3)*.14,.038,Math.sin(a+.3)*.14]],.009);}
    },
    function chip(set){
        const {rod,box,picture,ring}=set,turn={rx:Math.PI/2};
        rod('paint',0xb3241f,0,.17,0,.14,.036,{sides:48,...turn});
        for(let i=0;i<8;i++){const a=i*TAU/8;box('paint',0xf7ecd2,Math.cos(a)*.121,.17+Math.sin(a)*.121,0,.042,.036,.039,{rz:a,round:.004});}
        rod('paint',0xf7ecd2,0,.17,0,.096,.041,{sides:40,...turn});rod('paint',0x233a5e,0,.17,0,.078,.045,{sides:40,...turn});
        ring('metal',0xe0b04f,0,.17,.0225,.079,.004,{round:40});
        picture(word('100',128,96,'#f7ecd2',88),0,.17,.0235,.11,.082);
        box('paint',0x3a2116,0,.018,0,.2,.036,.11);box('paint',0x3a2116,0,.042,.0,.09,.03,.07);
    },
    function sardineTank({box,rod,ball,wire,picture}){
        for(const m of [-1,1]){
            box('paint',0x23272a,m*.1,.052,0,.052,.085,.31,{round:.024});
            for(let i=0;i<13;i++)box('paint',0x3b4145,m*.1,.096,-.13+i*.0217,.056,.007,.011);
            for(let i=0;i<4;i++){rod('metal',0xb4b9b2,m*.128,.05,-.105+i*.07,.027,.01,{sides:18,rz:Math.PI/2});rod('paint',0x7a2f22,m*.134,.05,-.105+i*.07,.01,.008,{sides:12,rz:Math.PI/2});}
        }
        box('metal',0xc6ccce,0,.12,0,.17,.075,.275,{round:.026});
        picture(word('SARDINES',256,64,'#f3dfae',54,'#b3382b'),.0862,.12,0,.2,.045,{ry:Math.PI/2});picture(word('SARDINES',256,64,'#f3dfae',54,'#b3382b'),-.0862,.12,0,.2,.045,{ry:-Math.PI/2});
        rod('metal',0xd5dada,0,.184,-.02,.064,.055,{sides:28});rod('metal',0x8d9392,0,.214,-.02,.066,.006,{sides:28});
        rod('metal',0x767c7a,0,.187,.12,.013,.2,{sides:14,rx:Math.PI/2});rod('metal',0x5c6261,0,.187,.215,.019,.03,{sides:14,rx:Math.PI/2});
        ball('paint',0x6d4c33,0,.238,-.02,.034,.032,.036);ball('paint',0x7d5a3e,0,.232,.014,.016,.014,.022);ball('paint',0xe79a94,0,.234,.036,.005);
        for(const m of [-1,1]){ball('paint',0x8a6446,m*.028,.266,-.024,.018,.019,.007);ball('paint',0xe0a08e,m*.028,.266,-.018,.011,.012,.004);ball('paint',0x120d0b,m*.013,.246,.013,.005);}
        wire('metal',0x8d9392,[[-.05,.2,-.06],[-.055,.3,-.07],[-.05,.36,-.085]],.0025);
    },
    // The Sardine Express, parked for good.
    function racer(set){
        const {rod,box,ball,wire,picture}=set;
        stand(set,.15);
        box('paint',0xc8452f,0,.125,0,.13,.06,.23,{round:.016});box('paint',0x3a2116,0,.15,-.01,.09,.02,.13,{round:.008});
        for(const m of [-1,1]){
            for(const z of [-.075,.08])rod('metal',0xe0b04f,m*.082,.085,z,.034,.024,{sides:20,rz:Math.PI/2});
            rod('metal',0xd5dada,m*.062,.158,0,.005,.21,{sides:10,rx:Math.PI/2});ball('glow',0xfff0b8,m*.042,.14,.117,.013,.013,.008);
            wire('metal',0xd5dada,[[m*.05,.15,-.1],[m*.052,.195,-.118]],.005);
            picture(word('9',64,48,'#26170e',46,'#f6dfa6'),m*.0662,.125,.01,.07,.046,{ry:m*Math.PI/2});
        }
        box('metal',0xd5dada,0,.2,-.122,.16,.008,.05,{rx:-.2,round:.003});
        ball('paint',0x5b5048,0,.19,-.01,.03,.034,.03);ball('paint',0x5b5048,0,.232,.004,.026,.023,.024);for(const m of [-1,1])ball('paint',0x5b5048,m*.016,.256,0,.007,.013,.006);
    }
];

/** One thing taken home from every adventure. [x, z, turn, build] in the yard, before the house is scaled. */
export const SOUVENIRS={
    // The vault door makes a fine garden table.
    heist:[-3.35,.75,.3,set=>{
        const {rod,ring,lathe,ball,wire}=set;
        for(let i=0;i<3;i++){const a=i*TAU/3+.3,c=Math.cos(a),n=Math.sin(a);wire('trim',.75,[[c*.16,.43,n*.16],[c*.24,.25,n*.24],[c*.34,.0,n*.34]],.036);}
        ring('trim',.7,0,.2,0,.25,.016,{rx:Math.PI/2});
        lathe('metal',0xaeb6b8,0,.41,0,[[0,0],[.47,0],[.5,.012],[.52,.03],[.52,.075],[.505,.09],[.46,.092],[.45,.084],[.4,.084],[.392,.094],[0,.094]],{sides:56});
        ring('metal',0xe0b04f,0,.503,0,.425,.012,{rx:Math.PI/2,round:56});
        for(let i=0;i<12;i++){const a=i*TAU/12;ball('metal',0x757d80,Math.cos(a)*.482,.503,Math.sin(a)*.482,.017,.012,.017);}
        for(let i=0;i<6;i++){const a=i*TAU/6+.2;rod('metal',0xdfe3e2,Math.cos(a)*.535,.452,Math.sin(a)*.535,.022,.07,{sides:14,rz:Math.PI/2,ry:-a});}
        // The wheel still turns. It just does not open anything.
        ring('metal',0xd2d7d6,0,.56,0,.13,.014,{rx:Math.PI/2,round:36});rod('metal',0xe0b04f,0,.535,0,.03,.07,{sides:20,top:.024});
        for(let i=0;i<5;i++){const a=i*TAU/5;wire('metal',0xd2d7d6,[[0,.565,0],[Math.cos(a)*.17,.56,Math.sin(a)*.17]],.009);ball('metal',0xd2d7d6,Math.cos(a)*.18,.56,Math.sin(a)*.18,.016);}
        lathe('paint',0xf6ead2,.27,.503,.14,[[0,0],[.09,.002],[.115,.014],[.11,.016],[.08,.008],[0,.007]]);wedge(set,.215,.512,.155,.125,.3);
        lathe('paint',0xf6ead2,-.26,.503,.17,[[0,0],[.08,.002],[.1,.012],[.095,.014],[0,.007]]);
        lathe('paint',0x5c8f9e,-.26,.51,.17,[[0,0],[.035,0],[.055,.03],[.062,.075],[.057,.075],[.05,.05]]);rod('paint',0x9b5a28,-.26,.572,.17,.056,.004,{sides:24});
        ring('paint',0x5c8f9e,-.33,.55,.17,.023,.007,{round:20});
    }],
    // A one-armed bandit that only ever pays out light.
    casino:[-1.8,2.1,.5,({box,rod,ball,ring,lathe,wire,picture})=>{
        lathe('metal',0x8f6a34,0,0,0,[[0,0],[.21,0],[.215,.015],[.19,.035],[.09,.055],[.045,.1],[.036,.2],[.05,.29],[.036,.33],[.034,.5],[.07,.53],[0,.54]]);
        box('paint',0x9b1f27,0,.72,0,.4,.36,.26,{round:.045});
        for(const y of [.55,.895])box('metal',0xe2b04b,0,y,0,.425,.032,.285,{round:.014});
        box('metal',0xe2b04b,0,.755,.128,.35,.175,.014,{round:.006});
        const reel=(kind)=>drawing(96,150,(c,w,h)=>{
            const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#8c7a58');g.addColorStop(.25,'#fff6de');g.addColorStop(.75,'#fff6de');g.addColorStop(1,'#8c7a58');c.fillStyle=g;c.fillRect(0,0,w,h);
            if(kind){c.strokeStyle='#3f7a3a';c.lineWidth=5;c.beginPath();c.moveTo(30,92);c.quadraticCurveTo(38,52,62,42);c.quadraticCurveTo(60,70,68,86);c.stroke();c.fillStyle='#c9211f';for(const [x,y] of [[28,98],[68,94]]){c.beginPath();c.arc(x,y,17,0,TAU);c.fill();}c.fillStyle='#fff9';for(const [x,y] of [[23,92],[63,88]]){c.beginPath();c.arc(x,y,4,0,TAU);c.fill();}}
            else{c.fillStyle='#e0a32c';c.beginPath();c.ellipse(w/2,92,23,18,0,0,TAU);c.fill();for(const [x,y] of [[20,68],[38,52],[58,52],[76,68]]){c.beginPath();c.ellipse(x,y,8,11,0,0,TAU);c.fill();}}
        });
        for(let i=-1;i<2;i++)picture(reel(i),i*.112,.755,.1365,.1,.15);
        box('metal',0xb98a3c,0,.605,.135,.24,.03,.07,{round:.012});for(let i=0;i<5;i++)rod('metal',0xffd270,-.07+i*.035,.625,.14+(i%2)*.012,.02,.007,{sides:18,rx:.4*(i%2?1:-1),rz:.2});
        for(let i=0;i<7;i++)ball('glow',i%2?0xffe2a0:0xffb84a,-.165+i*.055,.862,.135,.011);
        rod('metal',0xb7bdbd,.212,.74,0,.035,.03,{sides:20,rz:Math.PI/2});wire('metal',0xd5dada,[[.225,.74,0],[.265,.78,0],[.275,.88,.01],[.27,.95,.02]],.011);ball('paint',0xd3342b,.27,.965,.02,.035);
        lathe('glow',0xffd08a,0,.925,0,[[.185,0],[.178,.02],[.12,.17],[.095,.21]],{sides:40});
        ring('cloth',0xa8322a,0,.93,0,.184,.011,{rx:Math.PI/2,round:40});ring('cloth',0xa8322a,0,1.132,0,.096,.009,{rx:Math.PI/2,round:32});
        for(let i=0;i<20;i++){const a=i*TAU/20;rod('cloth',0xc9473a,Math.cos(a)*.186,.905,Math.sin(a)*.186,.006,.04,{sides:5,top:.004});}
    }],
    // The bell. Nobody has to come out of a corner any more.
    fight:[-2.8,1.85,.35,({box,ring,rod,ball,plank,lathe,wire,picture})=>{
        plank('trim',0,.42,-.03,.1,.84,.1,{wild:.3});box('trim',.8,0,.035,0,.42,.07,.32);
        for(let i=0;i<4;i++)ball('metal',0x6b6f70,(i%2?1:-1)*.17,.072,(i>1?1:-1)*.12,.014,.008,.014);
        for(let i=0;i<3;i++){
            const c=[0xb3241f,0xf4ead6,0x27508c][i],y=.2+i*.085;
            ring('cloth',c,0,y,-.03,.074,.018,{rx:Math.PI/2});
            for(const m of [-1,1])wire('cloth',c,[[m*.07,y,-.03],[m*.16,y-.025,-.04],[m*.21,y-.09,-.03],[m*.2,y-.17,.01]],.013);
        }
        lathe('metal',0xf0bf58,0,.64,.04,[[.17,.004],[.18,0],[.178,.01],[.15,.03],[.1,.045],[.05,.07],[.02,.084],[0,.085]],{rx:Math.PI/2,sides:48});
        ball('metal',0x5a5f61,0,.64,.13,.022,.022,.016);
        box('paint',0xb3241f,0,.875,-.03,.2,.07,.13,{round:.02});picture(word('ROUND 9',192,48,'#ffe2a6',44),0,.875,.0365,.17,.045);
        wire('metal',0x8d9392,[[.12,.86,0],[.21,.8,.06],[.2,.7,.09]],.008);ball('metal',0x6b6f70,.2,.68,.09,.03,.026,.026);
    }],
    // An escape pod, second hand, good for geraniums.
    lab:[4.55,.55,-.35,({ball,rod,box,ring,lathe,wire,picture})=>{
        lathe('metal',0xe2e6e6,0,.3,0,[[.05,-.5],[.2,-.46],[.31,-.32],[.36,-.1],[.36,.12],[.32,.3],[.22,.43],[.14,.46]],{rx:Math.PI/2,sides:44});
        for(const z of [-.26,.24])ring('metal',0x7d8688,0,.3,z,.338,.009,{round:44});ring('paint',0xe08a2c,0,.3,0,.362,.016,{round:48});
        rod('metal',0x6d7577,0,.3,-.5,.16,.09,{sides:28,top:.11,rx:Math.PI/2});rod('glow',0x8de8ff,0,.3,-.545,.1,.01,{sides:24,rx:Math.PI/2});
        for(const m of [-1,1])picture(word('PAWL-9',256,80,'#2b3a44',74),m*.363,.34,.13,.24,.075,{ry:m*Math.PI/2});
        for(let i=0;i<10;i++){const a=i*TAU/10;ball('metal',0x7d8688,Math.cos(a)*.345,.3+Math.sin(a)*.345,.24,.012);}
        ring('metal',0xaab2b3,0,.615,-.02,.215,.026,{rx:Math.PI/2,round:36});rod('paint',0x3a2a1c,0,.605,-.02,.21,.05,{sides:28});
        for(let i=0;i<11;i++){
            const a=i*2.4,d=.03+.015*i,h=.76+(i%3)*.055,x=Math.cos(a)*d,z=-.02+Math.sin(a)*d;
            wire('paint',0x3f7a3a,[[x*.7,.6,-.02+(z+.02)*.7],[x*.8,.7,-.02+(z+.02)*.8],[x*1.1,h,-.02+(z+.02)*1.1]],.007,{sides:5});
            ball('paint',i%2?0x4f8f3f:0x3f7a3a,x*1.25,.655,-.02+(z+.02)*1.25,.052,.012,.034,{ry:-a,rz:.35,fine:9});
            const c=[0xf06f8d,0xffc64a,0xf6f1e4][i%3];
            for(let j=0;j<5;j++){const b=j*TAU/5;ball('paint',c,x*1.1+Math.cos(b)*.024,h+.008,-.02+(z+.02)*1.1+Math.sin(b)*.024,.021,.012,.021,{fine:8});}
            ball('paint',i%3===1?0x9b5a28:0xffc64a,x*1.1,h+.017,-.02+(z+.02)*1.1,.013,.01,.013,{fine:8});
        }
        rod('glow',0x9be8ff,0,.31,.452,.12,.015,{sides:32,rx:Math.PI/2});ring('metal',0x7d8688,0,.31,.462,.13,.024,{round:36});
        for(let i=0;i<8;i++){const a=i*TAU/8;ball('metal',0xd2d7d6,Math.cos(a)*.13,.31+Math.sin(a)*.13,.484,.008);}
        ball('paint',0x1d2a30,0,.275,.4605,.05,.045,.004);for(const m of [-1,1])ball('paint',0x1d2a30,m*.032,.322,.4605,.016,.026,.004,{rz:-m*.3});
        for(const m of [-1,1])for(const z of [-.24,.22]){wire('metal',0x8d9698,[[m*.24,.1,z],[m*.34,.06,z*1.2],[m*.36,.0,z*1.25]],.018);ball('metal',0x6d7577,m*.36,.01,z*1.25,.05,.014,.05);}
    }],
    // Bath time in the Sardine Tank's last can.
    ratshot:[4.4,1.85,-.6,({box,rod,ball,ring,put,wire,picture})=>{
        const outline=(w,d,q)=>{const s=new T.Shape(),x=w/2,y=d/2;s.moveTo(-x+q,-y);s.lineTo(x-q,-y);s.absarc(x-q,-y+q,q,-Math.PI/2,0);s.lineTo(x,y-q);s.absarc(x-q,y-q,q,0,Math.PI/2);s.lineTo(-x+q,y);s.absarc(-x+q,y-q,q,Math.PI/2,Math.PI);s.lineTo(-x,-y+q);s.absarc(-x+q,-y+q,q,Math.PI,Math.PI*1.5);return s;};
        const slab=(m,c,w,d,q,y,h,b=.008)=>{const g=new T.ExtrudeGeometry(outline(w-b*2,d-b*2,q),{depth:h-b*2,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:10});g.rotateX(-Math.PI/2);g.translate(0,b,0);put(g,m,c,0,y,0);};
        slab('metal',0xcdd3d3,.88,.54,.15,.0,.3);slab('metal',0xaab1b2,.91,.57,.16,.0,.024);slab('metal',0xdfe3e2,.92,.58,.165,.288,.03,.012);
        slab('paint',0xb3382b,.89,.55,.155,.075,.16,.004);
        slab('paint',0x76b9cf,.8,.46,.12,.3,.022,.003);
        for(const m of [-1,1])picture(word('SARDINES IN BUBBLES',640,110,'#f3dfae',92),0,.155,m*.2765,.56,.096,{ry:m>0?0:Math.PI});
        // The lid, rolled back with its own key.
        rod('metal',0xdfe3e2,-.49,.4,0,.105,.5,{sides:32,rx:Math.PI/2,open:true});rod('metal',0xb9c0c1,-.49,.4,0,.075,.5,{sides:28,rx:Math.PI/2,open:true});rod('metal',0x8d9392,-.49,.4,.0,.022,.6,{sides:14,rx:Math.PI/2});ring('metal',0x8d9392,-.49,.4,.35,.055,.011,{ry:Math.PI/2,round:24});
        for(let i=0;i<34;i++){const a=i*2.4,d=.024*Math.sqrt(i),q=.028+(i*7%5)*.009;ball('paint',i%6?0xf8fcff:0xdff1fb,-.14+Math.cos(a)*d*1.5,.325+(34-i)*.0022,Math.sin(a)*d*1.05,q,q*.9,q,{fine:10});}
        ball('paint',0xffce3d,.24,.352,.03,.075,.05,.09,{ry:.4});ball('paint',0xffce3d,.21,.372,-.05,.03,.026,.035);ball('paint',0xffd758,.265,.425,.085,.045);
        ball('paint',0xe8772a,.284,.418,.128,.022,.008,.022,{ry:.4});for(const m of [-1,1])ball('paint',0x17120f,.27+m*.024,.437,.12-m*.012,.006);
        // Towel over the side
        const towel=new T.PlaneGeometry(.2,.4,8,16),p=towel.attributes.position;
        for(let i=0;i<p.count;i++){const t=.5-p.getY(i)/.4,a=Math.min(1,t/.22)*Math.PI/2;p.setXYZ(i,.27+p.getX(i),.325+.012*Math.sin(p.getX(i)*50)*t-Math.max(0,t-.22)*.33,.235+Math.sin(a)*.065+.008*Math.sin(p.getX(i)*45));}
        towel.computeVertexNormals();put(towel,'cloth',0xe8ab3f,0,0,0);for(const y of [.13,.16])box('cloth',0xf6ead2,.27,y,.303,.19,.013,.008);
        wire('metal',0xcfd4d3,[[.4,.31,-.22],[.42,.56,-.23],[.36,.64,-.18],[.29,.6,-.12]],.014);ball('metal',0xe0b04f,.42,.44,-.23,.028);
    }],
    // A thimble on a cotton reel. The rats wanted it back, politely, for about a minute.
    race:[-3.4,1.8,.45,({box,rod,ring,lathe,picture})=>{
        rod('trim',.9,0,.03,0,.24,.06,{sides:32});rod('cloth',0xb3241f,0,.16,0,.15,.2,{sides:28});rod('trim',.9,0,.29,0,.22,.06,{sides:32});
        for(let i=0;i<6;i++)ring('cloth',0x8f1c18,0,.08+i*.032,0,.151,.008,{rx:Math.PI/2});
        lathe('metal',0xf0bf4a,0,.32,0,[[0,0],[.12,0],[.115,.025],[.04,.05],[.03,.13],[.09,.17],[.15,.27],[.175,.42],[.19,.44],[.185,.455],[.165,.44],[.14,.3],[.08,.2],[0,.18]],{sides:44});
        for(const m of [-1,1])ring('metal',0xf0bf4a,m*.2,.62,0,.07,.015,{round:22});
        picture(drawing(160,60,(c,w,h)=>{for(let x=0;x<8;x++)for(let y=0;y<3;y++){c.fillStyle=(x+y)%2?'#f6ead2':'#1d1712';c.fillRect(x*w/8,y*h/3,w/8,h/3);}}),0,.16,.153,.2,.075);
        box('paint',0xd3342b,.17,.045,.2,.2,.05,.09,{ry:.5,round:.02});for(const m of [-1,1])rod('metal',0xe0b04f,.17+m*.07,.03,.2-m*.03,.03,.11,{sides:14,rx:Math.PI/2,ry:.5});
    }],
    // It was in the house all along.
    boot:[2.4,1.95,-.3,({ball,lathe,wire,ring,rod,box})=>{
        const LEATHER=0x7d4b27,SOLE=0x2e1c12;
        lathe('paint',LEATHER,0,.06,-.06,[[.115,0],[.125,.06],[.112,.16],[.118,.28],[.136,.38],[.13,.39],[.12,.36]],{sides:32});
        ball('paint',LEATHER,0,.105,.1,.118,.088,.2);ball('paint',0x6b3e20,0,.1,.2,.108,.076,.112);
        for(const [z,w,d] of [[-.07,.27,.25],[.14,.26,.34]])box('paint',SOLE,0,.022,z,w,.044,d,{round:.02});ball('paint',SOLE,0,.022,.27,.128,.022,.09);
        wire('paint',0xd8b583,Array.from({length:18},(_,i)=>{const a=i*TAU/18;return [Math.cos(a)*.128,.05,.085+Math.sin(a)*.25];}),.005,{closed:true});
        ring('paint',0xa77240,0,.445,-.06,.134,.018,{rx:Math.PI/2});box('paint',0xa77240,0,.42,-.2,.05,.11,.012,{round:.005});
        for(let i=0;i<4;i++){const y=.2+i*.06,z=.062-i*.002;for(const m of [-1,1])ball('metal',0xd0a04a,m*.05,y,z-.006,.009);wire('paint',0xe9d6ab,[[-.05,y,z],[0,y+.022,z+.014],[.05,y+.052,z-.002]],.006);wire('paint',0xe9d6ab,[[.05,y,z],[0,y+.026,z+.018],[-.05,y+.052,z-.002]],.006);}
        for(const m of [-1,1]){wire('paint',0xe9d6ab,[[0,.43,.075],[m*.05,.46,.1],[m*.075,.42,.11],[0,.425,.085]],.006);wire('paint',0xe9d6ab,[[0,.425,.085],[m*.03,.36,.11],[m*.05,.3,.1]],.006);}
        rod('paint',0x3a2a1c,0,.435,-.06,.125,.02,{sides:24});
        wire('paint',0x3f7a3a,[[0,.42,-.06],[.012,.6,-.055],[-.006,.8,-.04]],.015);
        for(let q=0;q<2;q++)for(let i=0;i<14;i++){const a=i*TAU/14+q*.22,d=q?.088:.105;ball('paint',q?0xffb51f:0xffc93c,Math.cos(a)*d,.82+Math.sin(a)*d,-.03+q*.01,.052,.02,.009,{rz:a,fine:10});}
        ball('paint',0x4a2a14,0,.82,-.015,.066,.066,.028);for(let i=0;i<26;i++){const a=i*2.4,d=.0118*Math.sqrt(i);ball('paint',i%2?0x7a4a22:0x2e180b,Math.cos(a)*d,.82+Math.sin(a)*d,.012-d*.18,.007,.007,.005,{fine:6});}
        for(const m of [-1,1])ball('paint',0x4f8f3f,m*.085,.59+m*.05,-.05,.085,.012,.042,{rz:m*.5});
    }],
    // Cheese inside, candles outside. Nobody remembers whose birthday it was.
    cake:[-2.1,2.95,.2,set=>{
        const {rod,ball,lathe,wire,ring}=set;
        lathe('metal',0xdfe3e2,0,0,0,[[0,.0],[.12,0],[.1,.02],[.05,.035],[.06,.05],[.3,.062],[.32,.075],[.3,.078],[0,.076]],{sides:48});
        lathe('paint',0xffdf9b,0,.076,0,[[0,0],[.235,0],[.243,.012],[.243,.17],[.225,.19],[0,.192]],{sides:48});
        lathe('paint',0xff9eb0,0,.225,0,[[.244,0],[.254,.01],[.254,.03],[.235,.05],[0,.055]],{sides:48});
        for(let i=0;i<16;i++){const a=i*TAU/16,h=[.05,.095,.035,.075,.055][i%5];rod('paint',0xff9eb0,Math.cos(a)*.246,.235-h/2,Math.sin(a)*.246,.019,h,{sides:10});ball('paint',0xff9eb0,Math.cos(a)*.247,.235-h,Math.sin(a)*.247,.02,.024,.02,{fine:10});}
        for(let i=0;i<20;i++){const a=i*TAU/20;ball('paint',0xfff4e2,Math.cos(a)*.246,.09,Math.sin(a)*.246,.022,.02,.022,{fine:10});}
        lathe('paint',0xffdf9b,0,.28,0,[[0,0],[.15,0],[.155,.01],[.155,.11],[0,.12]],{sides:40});
        lathe('paint',0xfff7ec,0,.375,0,[[.156,0],[.166,.01],[.164,.028],[.145,.042],[0,.046]],{sides:40});
        for(let i=0;i<11;i++){const a=i*TAU/11,h=[.03,.06,.04][i%3];ball('paint',0xfff7ec,Math.cos(a)*.157,.38-h*.6,Math.sin(a)*.157,.018,h*.7,.015,{fine:10});}
        for(let i=0;i<26;i++){const a=i*2.4,d=.17+(i%4)*.017;rod('paint',[0x6cb7d8,0xffd14f,0xc9473a,0x7fb069][i%4],Math.cos(a)*d,.283,Math.sin(a)*d,.0035,.02,{sides:5,rz:Math.PI/2,ry:i});}
        wedge(set,-.04,.42,.0,.105,.2);
        for(let i=0;i<5;i++){
            const a=i*TAU/5+.3,x=Math.cos(a)*.118,z=Math.sin(a)*.118;
            for(let j=0;j<5;j++)rod('paint',j%2?0xfff4e2:[0x6cb7d8,0xe2574c][i%2],x,.43+j*.02,z,.0105,.02,{sides:12});
            wire('paint',0x2a1712,[[x,.52,z],[x+.002,.54,z]],.0025);lathe('glow',0xffb347,x,.532,z,[[0,0],[.014,.014],[.012,.03],[.004,.05],[0,.056]],{sides:14});lathe('glow',0xfff0b0,x,.533,z+.006,[[0,0],[.009,.01],[.006,.024],[0,.032]],{sides:12});
        }
        ring('paint',0xc9473a,0,.277,0,.158,.006,{rx:Math.PI/2,round:36});
    }]
};

/** Colours of the wood, the lit windows, and what else the film needs. `build` gets the height of the ridge. */
export const LOOKS={
    barn:{wall:0x9c8a70,trim:0x5d4331,roof:0x4e6a4c,light:0xffce68},
    western:{wall:0xb98a56,trim:0x5b3620,roof:0x7a4a32,light:0xffc25a,build({rod,ball,ring,box}){
        // A cactus and a wheel that fell off something.
        rod('paint',0x4f8a45,-3.5,.42,2.6,.1,.84,{sides:12});ball('paint',0x4f8a45,-3.5,.84,2.6,.1);
        for(const [m,y] of [[-1,.38],[1,.52]]){rod('paint',0x4f8a45,-3.5+m*.13,y,2.6,.055,.2,{sides:10,rz:Math.PI/2});rod('paint',0x4f8a45,-3.5+m*.22,y+.14,2.6,.055,.28,{sides:10});ball('paint',0x4f8a45,-3.5+m*.22,y+.28,2.6,.055);}
        ball('paint',0xf0799a,-3.5,.95,2.6,.05,.035,.05);
        ring('trim',1,1.12,.36,1.12,.3,.035,{rx:-.25,round:28});for(let i=0;i<4;i++)box('trim',1,1.12,.36,1.12,.58,.035,.03,{rx:-.25,rz:i*TAU/8});rod('trim',.8,1.12,.36,1.13,.06,.07,{rx:Math.PI/2-.25});
    },front({plank,picture},y){
        // The false front every town in the west put on a very small building.
        // On the tall house it stays below the camera that starts a Zen run.
        const k=y>2?.8:1;
        for(let i=0;i<7;i++)plank('wall',-.78+i*.26,y+.42*k,1.06,.25,(.9-Math.abs(i-3)*.07)*k,.06,{wild:.6});
        plank('trim',0,y+.84*k,1.09,1.95,.09,.12);
        picture(drawing(512,128,(c,w,h)=>{c.fillStyle='#e7cf9f';c.fillRect(0,0,w,h);c.strokeStyle='#5a2a14';c.lineWidth=8;c.strokeRect(10,10,w-20,h-20);c.fillStyle='#7c1f14';c.textAlign='center';c.textBaseline='middle';c.font='84px "Bebas Neue",Impact,sans-serif';c.fillText('★ SALOON ★',w/2,h/2+6);}),0,y+.5*k,1.098,1.42,.36);
    }},
    haunted:{wall:0x5e586c,trim:0x2c2634,roof:0x3b3150,light:0xb6ff5c,build({plank,ball,rod,box,put}){
        for(const [x,z,s] of [[-1.05,1.75,.2],[1.15,1.3,.16],[-3.5,2.6,.25]]){
            for(let i=0;i<7;i++){const a=i*TAU/7;ball('paint',i%2?0xe07a1f:0xd0691a,x+Math.cos(a)*s*.42,s*.75,z+Math.sin(a)*s*.42,s*.62,s*.78,s*.62);}
            rod('paint',0x4b6b2c,x,s*1.6,z,s*.12,s*.4,{sides:7,rz:.3});
            for(const m of [-1,1])ball('glow',0xffd24a,x+m*s*.34,s*.95,z+s*.99,s*.16,s*.17,s*.06);
            box('glow',0xffd24a,x,s*.52,z+s*.99,s*.6,s*.12,s*.1);
        }
        // Three stones with room for one more life each.
        for(const [x,z,h,turn] of [[-4.4,2.1,.5,.12],[4.2,2.6,.42,-.14],[4.75,2.45,.55,.06]]){box('paint',0x7e8088,x,h/2,z,.34,h,.09,{rz:turn});rod('paint',0x7e8088,x-Math.sin(turn)*h/2,h,z,.17,.09,{sides:18,rx:Math.PI/2});box('paint',0x4a4c55,x,h*.8,z+.05,.05,.22,.01,{rz:turn});box('paint',0x4a4c55,x,h*.86,z+.05,.15,.045,.01,{rz:turn});}
        for(let i=0;i<5;i++)plank('trim',-3.1-i*.2,.3,2.95+i*.04,.07,.62,.05,{wild:3,rz:(i%2?.12:-.1)});
        plank('trim',-3.5,.38,3.0,1,.06,.04,{ry:-.2,wild:2});
    },top({ball,box},y){
        // Bats on the ridge.
        for(const [x,z,s] of [[-.34,.6,1],[.3,.75,.8],[.02,.95,1.15]]){ball('paint',0x17131f,x,y+.16,z,.05*s,.06*s,.04*s);for(const m of [-1,1]){box('paint',0x17131f,x+m*.09*s,y+.19,z,.14*s,.012,.08*s,{rz:m*.5});box('paint',0x17131f,x+m*.03*s,y+.235,z,.02,.05*s,.02);ball('glow',0xff5a4a,x+m*.018*s,y+.175,z+.037*s,.008);}}
    }},
    space:{wall:0xc6ced4,trim:0x4d5b68,roof:0x3f6f98,light:0x8df3ff,build({rod,ball,box,ring}){
        // Landing lights along the path, and a flag that does not wave.
        for(const m of [-1,1])for(let i=0;i<3;i++){rod('metal',0x7f8b92,m*1.12,.05,1.8+i*.7,.07,.1,{sides:12});ball('glow',i%2?0xff7a5a:0x8df3ff,m*1.12,.12,1.8+i*.7,.05,.035,.05);}
        rod('metal',0xd0d6d8,-3.5,.6,2.6,.015,1.2,{sides:8});box('paint',0xf4f1e6,-3.27,1.06,2.6,.45,.26,.012);ball('paint',0xe0732a,-3.27,1.06,2.68,.075,.075,.004);
        for(const [x,z,s] of [[-3.95,2.75,.17],[-3.15,2.85,.1],[4.85,2.5,.2]]){ball('paint',0x9aa0a8,x,s*.5,z,s*1.2,s*.8,s);}
        ring('glow',0x8df3ff,0,.2,1.62,.36,.012,{rx:Math.PI/2,round:30});
    },top({rod,ball,ring,put},y){
        rod('metal',0x8b969c,-.32,y+.12,.35,.03,.36,{sides:8});
        ball('metal',0xe6ebed,-.32,y+.36,.38,.24,.24,.07,{rx:-.7});ring('metal',0x7f8b92,-.32,y+.37,.4,.235,.016,{rx:-.7});rod('metal',0x7f8b92,-.32,y+.47,.5,.01,.25,{sides:6,rx:.87});ball('glow',0xff7a5a,-.32,y+.55,.6,.026);
        rod('metal',0x8b969c,.3,y+.3,.1,.012,.7,{sides:6});ball('glow',0x8df3ff,.3,y+.67,.1,.035);
    }}
};

/** What a rat carries off while the cat is asleep. */
export function lootSack(){
    const sack=new T.Group(),cloth=new T.MeshStandardMaterial({color:0xc9a878,roughness:.95});
    const body=new T.Mesh(new T.SphereGeometry(.13,14,10),cloth);body.scale.set(1,1.1,.95);
    const neck=new T.Mesh(new T.CylinderGeometry(.075,.035,.09,10),cloth);neck.position.y=.15;
    const cord=new T.Mesh(new T.TorusGeometry(.042,.012,6,14),new T.MeshStandardMaterial({color:0xa8322a}));cord.position.y=.115;cord.rotation.x=Math.PI/2;
    const coin=new T.Mesh(new T.CylinderGeometry(.05,.05,.012,16),new T.MeshBasicMaterial({color:0xffcf5a}));coin.position.set(.05,.21,.02);coin.rotation.z=.9;
    sack.add(body,neck,cord,coin);sack.position.set(0,.42,-.1);sack.rotation.z=.2;
    for(const m of sack.children)m.castShadow=true;
    return sack;
}
