import * as T from 'three';
import {drawing} from './zenHomeKit.js';

const TAU=Math.PI*2;

/** The five trophies, small copies of what was really won. Each stands on y = 0. */
export const TROPHIES=[
    function cheese({put,rod,ball}){
        rod('paint',0xf3b13c,0,.09,0,.15,.13,{sides:22});
        rod('paint',0xc4502c,0,.09,0,.153,.045,{sides:22});
        for(const [a,y] of [[.5,.16],[2.2,.157],[4.1,.16]])ball('paint',0xcf8a22,Math.cos(a)*.08,y,Math.sin(a)*.08,.026,.008);
        rod('paint',0x2a1712,0,.012,0,.17,.024,{sides:18});
    },
    function gloves({ball,rod,ring}){
        for(const m of [-1,1]){
            ball('paint',0xb3241f,m*.085,.17,.01,.082,.098,.086,{rz:-m*.25});
            ball('paint',0xcb3328,m*.035,.155,.055,.034,.06,.04,{rz:m*.4});
            rod('paint',0xf0e3c8,m*.095,.062,0,.058,.06,{sides:14});
        }
        ring('paint',0xf0e3c8,0,.3,0,.05,.007);
        rod('paint',0x2a1712,0,.012,0,.17,.024,{sides:18});
    },
    function egg({ball,rod}){
        ball('paint',0x54714a,0,.17,0,.1,.145,.1);
        for(let i=0;i<4;i++){const a=i*TAU/4+.4;ball('paint',0x86a35d,Math.cos(a)*.05,.29,Math.sin(a)*.05,.045,.02,.026,{ry:-a,rz:.5});}
        ball('glow',0xb9ff6a,0,.296,0,.032,.018);
        for(let i=0;i<9;i++){const a=i*2.4;ball('paint',0x3c5337,Math.cos(a)*.094,.09+i*.018,Math.sin(a)*.094,.017);}
        rod('paint',0x2a1712,0,.012,0,.14,.024,{sides:18});
    },
    function chip({rod,box}){
        const turn={rx:Math.PI/2};
        rod('paint',0xb3241f,0,.17,0,.14,.04,{sides:26,...turn});
        rod('paint',0xf7ecd2,0,.17,0,.1,.046,{sides:26,...turn});
        rod('paint',0x233a5e,0,.17,0,.075,.05,{sides:26,...turn});
        for(let i=0;i<8;i++){const a=i*TAU/8;box('paint',0xf7ecd2,Math.cos(a)*.125,.17+Math.sin(a)*.125,0,.034,.026,.043,{rz:a});}
        box('paint',0x2a1712,0,.02,0,.2,.04,.1);
    },
    function sardineTank({box,rod,ball}){
        for(const m of [-1,1]){
            box('paint',0x2f3430,m*.1,.05,0,.05,.075,.3);
            for(let i=0;i<4;i++)rod('metal',0x8b8f86,m*.127,.045,-.105+i*.07,.026,.012,{sides:10,rz:Math.PI/2});
        }
        box('metal',0xb9bfc0,0,.115,0,.17,.075,.27);
        box('paint',0xc7452f,0,.115,0,.174,.03,.274);
        rod('metal',0xc9cfcf,0,.18,-.02,.065,.06,{sides:16});
        rod('metal',0x767c7a,0,.185,.13,.014,.22,{sides:8,rx:Math.PI/2});
        ball('paint',0x6d4c33,0,.225,-.02,.032);
        for(const m of [-1,1])ball('paint',0x8a6446,m*.026,.252,-.02,.017,.017,.008);
    }
];

/** One thing taken home from every adventure. [x, z, turn, build] in the yard, before the house is scaled. */
export const SOUVENIRS={
    // The vault door makes a fine garden table.
    heist:[-3.35,.75,.3,({rod,ring,box,ball})=>{
        for(let i=0;i<3;i++){const a=i*TAU/3+.3;box('trim',.7,Math.cos(a)*.26,.2,Math.sin(a)*.26,.07,.42,.07,{ry:-a,rz:-.16});}
        rod('metal',0x9ea6a8,0,.45,0,.52,.09,{sides:30});
        ring('metal',0xd6a94b,0,.5,0,.44,.022,{rx:Math.PI/2,round:34});
        for(let i=0;i<10;i++){const a=i*TAU/10;rod('metal',0x656c6e,Math.cos(a)*.49,.49,Math.sin(a)*.49,.026,.03,{sides:8});}
        ring('metal',0xb7bdbd,0,.54,0,.14,.018,{rx:Math.PI/2});
        for(let i=0;i<3;i++)box('metal',0xb7bdbd,0,.53,0,.3,.022,.03,{ry:i*TAU/6});
        ball('paint',0xf3b13c,.27,.56,.1,.08,.07,.08);rod('paint',0xf6ead2,-.25,.535,.17,.07,.09,{sides:14,top:.08});
    }],
    // A one-armed bandit that only ever pays out light.
    casino:[-1.8,2.1,.5,({box,rod,ball,ring})=>{
        rod('metal',0x3b2a20,0,.03,0,.22,.06,{sides:18});rod('metal',0xc99a3e,0,.33,0,.045,.6,{sides:10});
        box('paint',0x9b1f27,0,.72,0,.4,.34,.26);box('metal',0xe2b04b,0,.9,0,.43,.04,.29);box('metal',0xe2b04b,0,.545,0,.43,.04,.29);
        for(let i=-1;i<2;i++){box('paint',0xfff4da,i*.115,.75,.131,.095,.15,.012);ball('paint',[0xd3342b,0xf0b429,0xd3342b][i+1],i*.115,.75,.139,.03,.03,.006);}
        rod('metal',0xb7bdbd,.235,.8,0,.013,.24,{sides:8,rz:-.15});ball('paint',0xd3342b,.255,.93,0,.04);
        rod('glow',0xffd98c,0,1.02,0,.17,.2,{top:.1,sides:18});ring('metal',0xe2b04b,0,.925,0,.17,.014,{rx:Math.PI/2});
    }],
    // The bell. Nobody has to come out of a corner any more.
    fight:[-2.8,1.85,.35,({box,ring,rod,ball,plank})=>{
        plank('trim',0,.42,0,.1,.84,.1);box('trim',.8,0,.04,0,.4,.08,.3);
        for(let i=0;i<3;i++)ring('paint',[0xb3241f,0xf4ead6,0x27508c][i],0,.3+i*.05,0,.075,.024,{rx:Math.PI/2});
        rod('metal',0xe0ac42,0,.66,.085,.17,.05,{sides:26,rx:Math.PI/2});ball('metal',0xf0c25d,0,.66,.115,.075,.075,.035);
        box('paint',0xb3241f,0,.88,.02,.2,.05,.06);ball('metal',0x5a5f61,.15,.62,.14,.03);
    }],
    // An escape pod, second hand, good for geraniums.
    lab:[4.55,.55,-.35,({ball,rod,box,ring})=>{
        ball('metal',0xd4d9da,0,.3,0,.36,.28,.52);ball('paint',0xe08a2c,0,.31,0,.364,.05,.524);
        rod('paint',0x3a2a1c,0,.53,.02,.22,.06,{sides:20});ring('metal',0x7d8688,0,.56,.02,.23,.025,{rx:Math.PI/2});
        for(let i=0;i<9;i++){const a=i*2.4,d=.03+.017*i,h=.68+(i%3)*.05;rod('paint',0x3f7a3a,Math.cos(a)*d,h-.08,.02+Math.sin(a)*d,.008,.2,{sides:5});ball('paint',[0xf06f8d,0xffc64a,0xf6f1e4][i%3],Math.cos(a)*d,h+.02,.02+Math.sin(a)*d,.042,.028,.042);}
        rod('glow',0x9be8ff,0,.36,.49,.1,.05,{sides:18,rx:1.25});ring('metal',0x7d8688,0,.36,.5,.11,.02,{rx:-.3});
        for(const m of [-1,1])box('metal',0x8d9698,m*.26,.08,-.2,.06,.18,.12,{rz:m*.5});
    }],
    // Bath time in the Sardine Tank's last can.
    ratshot:[4.4,1.85,-.6,({box,rod,ball,ring,put})=>{
        box('metal',0xb9bfc0,0,.17,0,.86,.3,.5);box('paint',0xc7452f,0,.17,0,.866,.13,.506);
        box('paint',0x76b9cf,0,.31,0,.78,.03,.42);
        rod('metal',0xcfd4d3,-.49,.42,0,.13,.5,{sides:20,rx:Math.PI/2,open:true});
        for(const [x,z,s] of [[-.2,.08,.07],[-.08,-.06,.09],[.03,.09,.06],[-.27,-.09,.06]])ball('paint',0xf6fbff,x,.34,z,s,s*.8,s);
        ball('paint',0xffce3d,.22,.375,.02,.07,.055,.085);ball('paint',0xffce3d,.22,.44,.06,.042);ball('paint',0xe8772a,.22,.435,.105,.02,.01,.02);
    }],
    // It was in the house all along.
    boot:[2.4,1.95,-.3,({ball,rod,ring})=>{
        rod('paint',0x7a4a26,0,.26,-.06,.12,.36,{top:.135,sides:18});ball('paint',0x7a4a26,0,.1,.09,.125,.1,.22);
        rod('paint',0x2e1c12,0,.02,.045,.13,.04,{sides:18});ball('paint',0x2e1c12,0,.02,.13,.13,.022,.19);
        ring('paint',0xa77240,0,.44,-.06,.135,.022,{rx:Math.PI/2});
        for(let i=0;i<4;i++)ring('paint',0xe9d6ab,0,.2+i*.055,.06,.03,.007,{rx:.3});
        rod('paint',0x3f7a3a,0,.6,-.06,.016,.36,{sides:6});ball('paint',0x5b3417,0,.8,-.02,.06,.06,.03);
        for(let i=0;i<11;i++){const a=i*TAU/11;ball('paint',0xffc02e,Math.cos(a)*.095,.8+Math.sin(a)*.095,-.035,.045,.024,.012,{rz:a});}
        ball('paint',0x3f7a3a,.08,.58,-.05,.08,.02,.04,{rz:.5});
    }],
    // Cheese inside, candles outside. Nobody remembers whose birthday it was.
    cake:[-2.1,2.95,.2,({rod,ball})=>{
        rod('metal',0xd8dcdc,0,.05,0,.3,.03,{sides:26});rod('paint',0xffe3a6,0,.16,0,.24,.2,{sides:26});rod('paint',0xff9eb0,0,.27,0,.247,.045,{sides:26});
        for(let i=0;i<9;i++){const a=i*TAU/9;ball('paint',0xff9eb0,Math.cos(a)*.236,.235-(i%3)*.018,Math.sin(a)*.236,.028,.045,.024);}
        rod('paint',0xffe3a6,0,.36,0,.15,.14,{sides:22});rod('paint',0xfff7ec,0,.435,0,.155,.03,{sides:22});
        for(let i=0;i<5;i++){const a=i*TAU/5;rod('paint',[0x6cb7d8,0xffd14f][i%2],Math.cos(a)*.095,.5,Math.sin(a)*.095,.012,.11,{sides:6});ball('glow',0xffd36a,Math.cos(a)*.095,.58,Math.sin(a)*.095,.017,.032);}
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
