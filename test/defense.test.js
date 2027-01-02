import test from 'node:test';
import assert from 'node:assert/strict';
import {Defense,readDefense,calls,granted,invasionKey,gap,FOES,INSTALL,ASCENT,SIEGE,HARVEST,LIFE,STAMINA} from '../src/game/defenseRules.js';
import {recruit} from '../src/game/squadRules.js';

const p=(x,z=0)=>({x,z});
const layout={gate:p(0),families:[p(12),p(16,6),p(20,-5),p(20,5)],cells:[p(14,12),p(4,18),p(-8,18)],guns:[p(8,18),p(14,22),p(0,26)],home:p(-14,2),arena:p(-2,-16)};
const seeded=(n=7)=>()=>(n=n*16807%2147483647)/2147483647;
const fresh=(step=0,save,seed)=>new Defense(layout,{...readDefense(null),step,energy:0},save,seeded(seed));
/** On a cannon: shoots at rockets first, and jumps off when something is about to land on it. The hand is not quite steady. */
function gunner(g,cat,late){
    const b=g.boss,gun=g.layout.guns[b.seat];cat.x=gun.x;cat.z=gun.z;const s=g.strikes.find(s=>s.gun===b.seat),at=b.shells.find(s=>!s.back&&s.t>.7)??b.mark;
    if(s&&s.left<(late?.9:.12)||b.ray&&gap(b.ray,cat)<2.8){g.dodge(g.time);return;}
    const eye={x:gun.x,y:1.9,z:gun.z},x=at.x-eye.x,z=at.z-eye.z;b.look(eye,Math.atan2(x,z)+.05*Math.sin(g.time*3.1),Math.atan2(at.y-eye.y,Math.hypot(x,z))+.05*Math.cos(g.time*2.3));if(b.heat<.85)g.attack();
}
/** Runs the game with somebody at the keys. `react` is how late they see things, `calls` whether they use the wheel. */
function play(g,{limit=400,wheel=false,react=.2}={}){
    const cat={...g.cat};let yaw=0,t=0,hand=0,late=false;const dt=1/30;
    while(g.status==='play'&&g.step<ASCENT&&t<limit){
        t+=dt;
        // Whoever misses the moment sees the ring close and stays where they are.
        const left=g.warning(cat);if(left>.5)late=g.random()<react;const threat=left<(late?-1:.12);
        const ring=g.strikes.find(s=>!s.ours&&gap(s,cat)<s.r+.2);
        let to=g.goal,near=1.2;
        const foe=g.enemies.filter(e=>e.state!=='drop'&&(e.kind!=='drone'||e.state==='open'||gap(e,cat)<3.6)).sort((a,b)=>gap(a,cat)-gap(b,cat))[0];
        if(g.boss?.seat>=0){gunner(g,cat,late);g.update(dt,cat,yaw);continue;}
        if(g.boss?.check){g.boss.check.bar.qteMarker=g.boss.check.bar.qteZoneStart+.05;g.pounce();}
        const urgent=g.enemies.find(e=>e.state==='latch'||e.thief);
        if(g.boss?.kind==='harvest'){
            const {ray,shells,dark}=g.boss;to=g.goal;near=.6;if(ray&&gap(ray,cat)<4)to={x:2*cat.x-ray.x,z:2*cat.z-ray.z};else if(dark>0&&foe){to=foe;near=1;}
            if(!late&&shells.some(s=>!s.back&&s.t>.7&&gap(s,cat)<2.4))g.attack();
        }else if(g.boss?.kind==='gravity'){
            const b=g.boss,w=b.well,item=b.near(99);to=w&&gap(w,cat)<6.5?{x:2*cat.x-w.x,z:2*cat.z-w.z}:b.held?b:foe&&gap(foe,cat)<2.5?foe:item??b;near=b.held?4:1;
            if((b.held?b.open:b.near()&&!g.prey)&&(hand-=dt)<=0){g.attack();hand=react;}
        }else if(g.boss){const b=g.boss,open=b.lock??b.core,out=b.t>0?Math.atan2(cat.x-b.x,cat.z-b.z):0;to=open??{x:b.x+Math.sin(out)*6,z:b.z+Math.cos(out)*6};near=1;if(!late&&b.shells.some(s=>!s.back&&gap(s,cat)<2.2))g.attack();if(g.boss.core)g.pounce();}
        else if(urgent){to=urgent;near=1;}
        else if(!g.boss&&foe&&gap(foe,cat)<7&&!g.cell?.held){to=foe;near=foe.kind==='sentinel'&&foe.state!=='open'?3.4:1;}
        let dir=Math.atan2(to.x-cat.x,to.z-cat.z),move=gap(to,cat)>near;
        if(ring){dir=Math.atan2(cat.x-ring.x,cat.z-ring.z);move=true;}
        if(threat)g.dodge(dir+Math.PI/2);
        else if((hand-=dt)<=0&&!g.boss?.held){
            if(g.target){g.pounce();hand=react;}
            else if(foe&&gap(foe,cat)<3&&(foe.kind!=='sentinel'||foe.state==='open')){g.attack();hand=react*.7;}
        }
        if(wheel)for(const id of ['decree','dog','medic'])if(!g.unavailable(id))g.call(id);
        g.use();
        if(g.act){const {e,from,t:at,len}=g.act,u=Math.min(1,(at+dt)/len),a=Math.atan2(e.x-from.x,e.z-from.z);cat.x=from.x+(e.x-Math.sin(a)*.7-from.x)*u;cat.z=from.z+(e.z-Math.cos(a)*.7-from.z)*u;}
        else if(g.push){cat.x+=Math.sin(g.push.yaw)*g.push.speed*dt;cat.z+=Math.cos(g.push.yaw)*g.push.speed*dt;}
        else if(move){cat.x+=Math.sin(dir)*4.4*dt;cat.z+=Math.cos(dir)*4.4*dt;yaw=dir;}
        g.boss?.drag?.(cat,dt);g.update(dt,cat,yaw);
    }
    return t;
}
const kill=(g,kind)=>{for(const e of g.enemies.filter(e=>!kind||e.kind===kind))g.hit(e,99);};
const engaged=(step,seed)=>{const g=fresh(step,undefined,seed);g.update(.01,g.site);return g;};

test('A careful player gets through the whole act without a single command',()=>{
    let won=0,total=0;
    for(let seed=1;seed<=12;seed++){
        const saved=[],g=fresh(0,cp=>saved.push(cp.step),seed*91);
        // A failed step may be tried again from its checkpoint, like in the game.
        let run=g,tries=0;while(run.step<ASCENT&&tries++<30){total+=play(run);if(run.step>=ASCENT)break;run=new Defense(layout,run.checkpoint,cp=>saved.push(cp.step),seeded(seed*17+tries));}
        if(run.step===ASCENT)won++;
        assert.deepEqual([...new Set(saved)],Array.from({length:ASCENT},(_,i)=>i+1));
    }
    assert.equal(won,12);
    assert.ok(total/12>300&&total/12<1100,'an act takes '+total/12+' s');
});

test('Families need a broken beam, follow the cat and wait when it runs off',()=>{
    const g=engaged(0);const [f]=g.families;
    g.update(.1,g.site);assert.equal(f.free,false);
    kill(g,'collector');assert.equal(f.free,true);
    const at=f.x;g.update(.1,p(40));assert.equal(f.x,at);
    g.update(.1,p(f.x-4));assert.ok(f.x<at);
});

test('A family that nobody helps is taken, and the step starts again',()=>{
    const g=engaged(0);
    for(let i=0;i<900&&g.status==='play';i++){g.guard=9;g.enemies=g.enemies.filter(e=>e.kind==='collector');g.update(.05,p(12,3));}
    assert.equal(g.status,'lost');assert.equal(g.why,'taken');assert.equal(g.checkpoint.step,0);
});

test('The third run brings two families home at once, and eight are safe',()=>{
    const g=engaged(2);assert.equal(g.families.length,2);assert.equal(g.enemies.filter(e=>e.kind==='collector').length,2);
    kill(g,'collector');const [a,b]=g.families;Object.assign(a,p(1));g.guard=9;g.update(.05,p(1));
    assert.ok(a.safe&&!b.safe);assert.equal(g.rescued,6);assert.equal(g.step,2);
    Object.assign(b,p(1));g.update(.05,p(1));assert.equal(g.step,3);assert.equal(g.rescued,8);
});

test('A cell is carried and fitted, and a Leech drains it until somebody pulls it off',()=>{
    const g=engaged(3);g.waves=[];kill(g);
    assert.equal(g.action,'take');g.use();g.update(.05,layout.guns[0]);assert.equal(g.action,'plug');g.use();
    g.waves=[];g.update(1,layout.guns[0]);const full=g.install;assert.ok(full>.9);
    const e=g.spawn('leech',layout.guns[0],0,.5);e.state='latch';g.update(.5,layout.guns[0]);assert.ok(g.install<full);assert.ok(g.drained);
    kill(g);g.squad=[];for(let i=0;i<INSTALL+2&&g.step===3;i++){g.waves=[];g.strikes=[];g.update(1,layout.guns[0]);}
    assert.equal(g.step,4);assert.equal(g.cannons,1);
});

test('The second cell runs away with a thief until the cat catches it',()=>{
    const g=engaged(4);assert.ok(g.cell.thief);assert.equal(g.action,'');
    for(let i=0;i<60;i++){g.guard=9;g.update(.05,layout.cells[1]);}
    assert.ok(gap(g.cell,layout.cells[1])>1);assert.ok(gap(g.cell,layout.cells[1])<11);
    kill(g,'crawler');assert.equal(g.cell.thief,null);g.update(.01,g.cell);assert.equal(g.action,'take');
});

test('A Sentinel stops blows from the front, and is open after its slam',()=>{
    const g=engaged(7);g.waves=[];g.squad=[];const e=g.spawn('sentinel',p(0,0));g.enemies=[e];
    Object.assign(e,p(0,0),{state:'walk',yaw:0,cool:9});g.cat=p(0,1.4);g.face=Math.PI;
    g.attack();g.land(g.blow);assert.equal(e.hp,FOES.sentinel.hp);assert.ok(g.events.some(v=>v.type==='clang'));
    e.state='open';e.t=2;g.cool=0;g.attack();g.land(g.blow);assert.ok(e.hp<FOES.sentinel.hp);
    const before=e.hp;Object.assign(e,{state:'walk'});g.cat=p(0,-1.4);g.cool=0;g.attack();g.land(g.blow);assert.ok(e.hp<before,'the back is not covered');
});

test('A Drone dives along its line and is stuck afterwards',()=>{
    const g=engaged(6);g.waves=[];g.squad=[];g.enemies=[];g.aid=99;const e=g.spawn('drone',p(0,0));Object.assign(e,{state:'walk',cool:0});
    const cat=p(4,0);for(let i=0;i<200&&e.state!=='strike';i++)g.update(1/60,cat);
    assert.equal(e.state,'strike');const life=g.life;
    for(let i=0;i<60&&e.state!=='open';i++)g.update(1/60,p(4,9));
    assert.equal(e.state,'open');assert.equal(g.life,life,'whoever leaves the line is safe');assert.ok(e.t>1.5);
});

test('A dodge in time costs nothing, pays once and makes the next blow a strong one',()=>{
    const g=fresh(7);g.commit();
    const e=g.spawn('crawler',p(0,2));Object.assign(e,{state:'tell',t:.04,yaw:Math.PI,mark:p(0,-.9),at:g.cat});g.dodge();g.hurt();g.hurt();
    assert.equal(g.energy,8);assert.equal(g.life,LIFE);assert.ok(g.counter>0);assert.equal(g.stamina,STAMINA);assert.ok(e.slipped);
    g.safe=0;g.life=1;g.hurt();assert.equal(g.status,'lost');assert.equal(g.why,'cat');
    const retry=new Defense(layout,g.checkpoint);
    assert.equal(retry.life,LIFE);assert.equal(retry.energy,0);assert.equal(retry.step,7);
});

test('A dodge that comes too early costs breath and does not help',()=>{
    const g=engaged(6);g.waves=[];g.squad=[];g.enemies=[];g.cat=p(0);const e=g.spawn('crawler',p(0,2));
    Object.assign(e,{state:'tell',t:.5,yaw:Math.PI,mark:p(0,-.9),at:g.cat});g.dodge();
    assert.equal(g.stamina,STAMINA-1);assert.equal(g.counter,0);assert.ok(!e.slipped);
    for(let i=0;i<60&&e.state!=='open';i++){g.push=null;g.update(1/60,p(0));}
    assert.equal(g.life,LIFE-1);
    g.roll=0;g.stamina=.5;assert.equal(g.dodge(),false);assert.ok(g.events.some(v=>v.type==='tired'));
});

test('The cat pounces on whoever is open, and harder after a perfect dodge',()=>{
    const g=engaged(6);g.waves=[];g.squad=[];g.enemies=[];g.aid=99;g.cat=p(0);const e=g.spawn('sentinel',p(0,3));
    Object.assign(e,{state:'walk',cool:9});assert.equal(g.pounce(),false);
    Object.assign(e,{state:'open',t:2});assert.ok(g.pounce());for(let i=0;i<30&&g.act;i++)g.update(1/60,p(0,2));
    const plain=FOES.sentinel.hp-e.hp;assert.equal(plain,5);
    g.counter=3;Object.assign(e,{state:'walk'});assert.ok(g.pounce(),'an early press waits');assert.equal(g.act,null);
    Object.assign(e,{state:'open',t:2});for(let i=0;i<40&&(g.act||g.queued);i++)g.update(1/60,p(0,2));
    assert.equal(FOES.sentinel.hp-plain-e.hp,9);assert.equal(g.counter,0);
});

test('A crawler covers up after two scratches, and the third blow goes through',()=>{
    const g=engaged(6);g.waves=[];g.squad=[];g.enemies=[];g.cat=p(0);const e=g.spawn('crawler',p(0,1));e.state='walk';
    const blow=heavy=>{Object.assign(e,p(0,1),{state:'walk'});g.land({e,heavy});};
    blow();blow();assert.equal(e.hp,4);assert.ok(e.cover>0);blow();assert.equal(e.hp,4);assert.ok(g.events.some(v=>v.type==='block'));
    blow(true);assert.equal(e.hp,2);assert.equal(e.state,'stun');assert.equal(g.soft(e),true);
});

test('Bluffs only come later, and nobody can dodge them perfectly',()=>{
    const g=engaged(6);g.waves=[];g.squad=[];g.enemies=[];g.aid=99;g.cat=p(0);const e=g.spawn('crawler',p(0,2));
    Object.assign(e,{state:'tell',t:.1,yaw:Math.PI,mark:p(0,-.9),at:g.cat,bluff:true});
    assert.equal(g.impact(e),Infinity);assert.ok(g.warning()<.5);g.dodge();assert.equal(g.counter,0);
    for(let i=0;i<12;i++)g.update(1/60,p(0));assert.equal(e.state,'walk');assert.equal(g.life,LIFE);
});

test('No more than two enemies get ready to strike at the same time',()=>{
    const g=engaged(6);g.waves=[];g.squad=[];g.enemies=[];for(let i=0;i<7;i++)Object.assign(g.spawn('crawler',p(0,0),i,2),{state:'walk',cool:0});
    for(let i=0;i<240;i++){g.guard=9;g.integrity=100;g.update(1/60,p(0,0));assert.ok(g.enemies.filter(e=>['tell','strike'].includes(e.state)).length<=2,'step '+g.step);}
});

test('Commands are handed out step by step and cost energy only when they work',()=>{
    for(const [id,step] of Object.entries(granted))if(step){const g=fresh(step-1);g.energy=100;assert.equal(g.unavailable(id),'locked');}
    for(const id of Object.keys(calls)){
        const g=engaged(6);g.squad=[];
        assert.equal(g.call(id),false);
        g.energy=100;g.life=LIFE;g.enemies=[];
        if(['medic','dog','pounce','artillery'].includes(id)){assert.equal(g.call(id),false);assert.equal(g.energy,100);}
        Object.assign(g.spawn('sentinel',g.cat,0,3),{state:'walk',hp:30});g.life=2;
        assert.ok(g.call(id),id);assert.equal(g.energy,100-calls[id]);
        if(id==='shield'){g.energy=100;assert.equal(g.call(id),false);g.hurt();assert.equal(g.life,2);}
        if(id==='medic')assert.equal(g.life,5);
    }
});

test('The guards wear enemies down but leave the last blow to the cat',()=>{
    const g=engaged(6);g.waves=[];g.enemies=[];const e=g.spawn('crawler',p(-14,2),0,1);
    for(let i=0;i<400;i++){Object.assign(e,{state:'stun',t:9});for(const s of g.squad)s.mercy=9;g.update(.05,p(-14,6));}
    assert.ok(e.hp>=1&&e.hp<2,'left with '+e.hp);
});

test('Old saves keep their place, previews skip real progress and damaged storage is harmless',()=>{
    const store=raw=>({getItem(key){assert.equal(key,invasionKey);return raw;}});
    assert.equal(readDefense(store('{"step":9,"energy":102,"started":true}')).step,8);
    assert.equal(readDefense(store('{"step":9,"energy":102,"started":true}')).energy,100);
    assert.equal(readDefense(store('{"step":10,"started":true}')).step,SIEGE);
    assert.equal(readDefense(store('{"step":4,"started":true}')).step,3);
    assert.equal(readDefense(store('{"v":2,"step":9,"started":true}')).step,SIEGE);
    assert.equal(readDefense(store('{"v":2,"step":12,"started":true}')).step,HARVEST,'whoever has beaten the Colossus goes on with the mothership');
    assert.equal(readDefense(store('{"v":2,"step":17,"started":true}')).step,ASCENT,'and then with the flight');
    for(const [mode,n] of [['1',0],['cells',3],['home',6],['legs',9],['guns',10],['core',11],['ship',12],['storm',14],['gravity',15],['flip',16],['nana',17],['archive',18],['release',21]])assert.equal(readDefense(store('{"step":9}'),mode).step,n);
    assert.equal(readDefense({getItem(){throw Error();}}).step,0);
});

test('The squad reacts: the boxer slips a leap, the iron one catches the hammer, the ninja reaches what flies',()=>{
    const alone=kind=>{const g=engaged(6);g.waves=[];g.enemies=[];g.strikes=[];g.bomb=g.aid=99;g.squad=[recruit(kind,0,p(-14,2))];return g;};
    let g=alone('boxer'),e=g.spawn('crawler',p(-14,2),0,1.6);Object.assign(e,{state:'walk',cool:0,hp:60});
    let slipped=false;for(let i=0;i<400&&!slipped;i++){g.integrity=100;g.update(1/60,p(-24,2));slipped=g.events.some(v=>v.type==='dodged');}
    assert.ok(slipped);
    g=alone('tank');e=g.spawn('sentinel',p(-14,2),0,2);Object.assign(e,{state:'tell',t:.45,yaw:Math.PI,mark:p(-14,2.5),at:g.cat});
    for(let i=0;i<60&&e.state!=='open';i++)g.update(1/60,p(-14,2));
    assert.ok(g.events.some(v=>v.type==='caught'));assert.equal(g.life,LIFE);assert.equal(e.state,'open');
    g=alone('ninja');e=g.spawn('drone',p(-14,2),0,3);Object.assign(e,{state:'walk',cool:99});g.aid=99;
    for(let i=0;i<240;i++)g.update(1/60,p(-24,2));assert.ok(e.hp<FOES.drone.hp);assert.ok(g.events.some(v=>v.type==='star'));
});

const siege=(part,seed)=>{const g=fresh(SIEGE+part,undefined,seed);g.squad=[];g.boss.adds=999;return g;};
const until=(g,f,cat,limit=30)=>{for(let t=0;t<limit&&!f();t+=1/60){const c=typeof cat==='function'?cat():cat;g.update(1/60,c,0);if(g.status!=='play')break;}};

test('A foot of the Colossus stamps on the cat, gets stuck, and its lock can be torn off',()=>{
    const g=siege(0),b=g.boss,cat=p(b.x+5,b.z+5);until(g,()=>b.state==='stomp',cat);
    assert.ok(g.strikes.some(s=>s.foot));until(g,()=>g.boss.lock||g.life<LIFE,cat);assert.equal(g.life,LIFE-1,'whoever stays is hit');
    g.guard=0;const {lock}=b;assert.equal(g.target,lock);assert.equal(g.aim(),lock);
    g.hit(lock,20);assert.equal(b.hp,2);assert.equal(b.broken.filter(Boolean).length,1);assert.equal(b.lock,null);assert.ok(!g.enemies.length);
    // What the cat has begun is still there the next time.
    until(g,()=>b.lock,()=>{g.guard=9;return p(b.x+5,b.z+5);});const other=b.lock,leg=b.leg;g.hit(other,5);b.t=0;g.update(.01,cat);assert.equal(b.lock,null);assert.equal(b.health[leg],7);
});

test('A dodge as the foot comes down is free, and the foot stays stuck for longer',()=>{
    const g=siege(0),b=g.boss,cat=p(b.x+5,b.z+5);until(g,()=>g.strikes.some(s=>s.left<.12),cat);assert.ok(g.warning()<.15);
    assert.ok(g.dodge());assert.ok(b.slipped);assert.ok(g.counter>0);until(g,()=>b.lock,cat);assert.equal(g.life,LIFE);assert.ok(b.t>5);
});

test('Shells go back to the cannon they came from, twice as hard after a perfect dodge',()=>{
    const g=siege(1),b=g.boss,cat=p(b.x+8,b.z+2);until(g,()=>b.shells.some(s=>gap(s,cat)<2),()=>{g.strikes=[];b.wave=null;return cat;});
    assert.ok(g.attack());assert.ok(b.shells[0].back);until(g,()=>b.hp<5,cat);assert.equal(b.hp,4);
    until(g,()=>b.shells.some(s=>!s.back&&gap(s,cat)<2),()=>{g.guard=9;return cat;});g.counter=2;g.cool=0;g.attack();const before=b.hp;until(g,()=>b.hp<before,()=>{g.guard=9;return cat;});assert.ok(before-b.hp>=1);
    g.guard=0;g.safe=0;b.shells=[];until(g,()=>g.life<LIFE,()=>cat);assert.ok(g.life<LIFE,'a shell nobody strikes hurts');
});

test('The overheated core is climbed with two presses at a time and four in all',()=>{
    const g=siege(2),b=g.boss;for(let n=0;n<2;n++){
        until(g,()=>b.core,()=>{g.guard=9;return p(b.x+2,b.z);},60);assert.ok(b.core,'round '+n);assert.ok(g.pounce());until(g,()=>b.check,p(b.x,b.z));
        const press=()=>{b.check.pause=0;b.check.bar.qteMarker=b.check.bar.qteZoneStart+.05;return g.dodge();};assert.ok(press());assert.ok(press());until(g,()=>!b.check,p(b.x,b.z));
    }
    assert.equal(b.hp,0);until(g,()=>g.step===HARVEST,p(b.x+4,b.z));assert.equal(g.stage,'harvest');assert.equal(g.checkpoint.step,HARVEST);assert.equal(g.life,LIFE);
});

test('The laser follows the cat, locks on and hits whoever stays, and the ripple can be slipped through',()=>{
    const g=siege(0),b=g.boss,at=()=>p(b.head.x+Math.sin(b.yaw)*7,b.head.z+Math.cos(b.yaw)*7);const cat=at();b.beamStart();
    const other=p(cat.x+1.5,cat.z);until(g,()=>b.t<.8,other);assert.deepEqual([b.beam.x,b.beam.z],[other.x,other.z],'it follows');
    until(g,()=>b.impact(cat)<.12,cat);assert.ok(b.beam.locked);assert.ok(g.dodge());assert.ok(g.counter>0);until(g,()=>!b.beam,cat);assert.equal(g.life,LIFE);
    b.beamStart();g.safe=0;until(g,()=>!b.beam,cat);assert.equal(g.life,LIFE-1);
    // Out of the ring once it has locked is as good as a dodge.
    g.guard=g.safe=0;b.beamStart();until(g,()=>b.beam?.locked,cat);until(g,()=>!b.beam,p(cat.x+1.3,cat.z));assert.equal(g.life,LIFE-1);
    b.hp=2;b.beamStart();assert.equal(b.rays,2);g.guard=99;until(g,()=>!b.beam,cat);g.guard=0;b.hp=3;
    g.guard=g.safe=0;b.wave={x:cat.x+4,z:cat.z,r:.6,met:false};until(g,()=>!b.wave,cat);assert.equal(g.life,LIFE-2);
});

test('Artillery makes an opening, and the squad holds the foot that is stuck',()=>{
    const g=fresh(SIEGE);g.boss.adds=999;g.energy=100;assert.ok(g.call('artillery'));assert.ok(g.boss.lock);assert.equal(g.unavailable('dog'),'');
    until(g,()=>g.boss.held,p(g.boss.x+7,g.boss.z),4);assert.ok(g.squad.some(s=>s.act==='hold'));
    assert.equal(g.unavailable('artillery'),'busy');
});
