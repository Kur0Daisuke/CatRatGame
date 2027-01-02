import test from 'node:test';
import assert from 'node:assert/strict';
import {ARCHIVE,ASCENT,Defense,LAST,LIFE,RELEASE,readDefense,gap} from '../src/game/defenseRules.js';
import {COURSE,TUBE,holeOf} from '../src/game/ascentRules.js';
import {EDGE,EYE,TURN,WELL} from '../src/game/archiveRules.js';
import {ARROWS,CLOCK,COST,EACH,GRACE,LOCKS,OPPOSITE} from '../src/game/releaseRules.js';
import {softClip} from '../src/systems/alienBass.js';

const p=(x,z=0)=>({x,z});
const layout={gate:p(0),families:[p(12),p(16,6),p(20,-5),p(20,5)],cells:[p(14,12),p(4,18),p(-8,18)],guns:[p(8,18),p(14,22),p(0,26)],home:p(-14,2),arena:p(-2,-16)};
const seeded=(n=7)=>()=>(n=n*16807%2147483647)/2147483647;
const fresh=(step,extra={})=>new Defense(layout,{...readDefense(null),step,energy:50,...extra},()=>{},seeded());
const yaw=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);

test('A save from before the flight goes on with Nana',()=>{
    const cp=readDefense({getItem:()=>JSON.stringify({v:2,step:17,started:true})});assert.equal(cp.step,ASCENT);const g=new Defense(layout,cp);
    assert.equal(g.status,'play');assert.equal(g.stage,'ascent');assert.equal(g.life,LIFE);assert.deepEqual(g.squad,[]);assert.equal(g.unavailable('medic'),'busy');
});

/** Flies like somebody who looks ahead: towards the next hole, towards a generator, and away from everything else. */
const fly=(g,{shoot=true,limit=120}={})=>{
    const b=g.boss;for(let t=0;t<limit&&g.status==='play'&&g.step===ASCENT;t+=1/60){
        const gate=b.ahead.find(o=>o.kind==='gate'&&!o.met&&o.s-b.s<26),gen=b.ahead.find(o=>o.kind==='gen'&&o.s-b.s<44);let to=gate?holeOf(gate,b.time+(gate.s-b.s)/b.speed):gen??p(0);to={x:to.x,y:to.y??0};
        const bad=b.ahead.filter(o=>o.kind==='junk'&&o.s-b.s<14&&o.s>b.s&&Math.hypot(o.x-b.x,o.y-b.y)<o.r+1.3)[0];if(bad&&!gate){const a=Math.atan2(b.x-bad.x||.1,b.y-bad.y);to={x:bad.x+Math.sin(a)*2.6,y:bad.y+Math.cos(a)*2.6};if(Math.hypot(to.x,to.y)>TUBE)to={x:-to.x*.4,y:-to.y*.4};}
        b.steer={x:(to.x-b.x)*1.4,y:(to.y-b.y)*1.4};b.firing=shoot;if(b.impact()<.2)g.dodge(0);g.update(1/60,p(0));
    }return b;
};
test('Nana can be flown to the top, and every generator has to go first',()=>{
    const g=fresh(ASCENT),b=fly(g);assert.equal(g.step,ARCHIVE,'arrived with '+g.life+' hearts');assert.equal(b.gens,0);assert.ok(b.time>25&&b.time<75,b.time+' s');
    const h=fresh(ASCENT);h.boss.s=COURSE-40;h.boss.list=h.boss.list.filter(o=>o.kind==='gen').map(o=>({...o,s:COURSE-38}));for(let t=0;t<9;t+=1/60){h.guard=9;h.update(1/60,p(0));}
    assert.equal(h.boss.state,'fly','the shield is still there');assert.equal(h.boss.gens,3);assert.ok(h.boss.list.some(o=>o.kind==='gen'&&!o.gone),'they come again');
});

test('In the flight, her shield takes one hit, and a roll in the last moment costs nothing',()=>{
    const g=fresh(ASCENT),b=g.boss,wall=()=>b.list=[{kind:'junk',id:1,s:b.s+6,x:b.x,y:b.y,r:1,hp:9,hurt:0}];wall();assert.equal(g.action,'bubble');assert.ok(g.use());assert.equal(g.action,'');for(let i=0;i<60;i++)g.update(1/60,p(0));assert.equal(g.life,LIFE);assert.equal(b.bubble,0);
    g.guard=0;wall();for(let i=0;i<60;i++)g.update(1/60,p(0));assert.equal(g.life,LIFE-1);
    g.guard=0;wall();while(b.impact()>.15)g.update(1/60,p(0));assert.ok(g.dodge(0));assert.equal(g.perfects,1);for(let i=0;i<40;i++)g.update(1/60,p(0));assert.equal(g.life,LIFE-1);
});

const hall=(part=0)=>{const g=fresh(ARCHIVE+part);Object.assign(g.boss,{state:'hang',t:99});g.cat=p(0,5);return g;};
test('The eye only hurts who stands in its line, and it shoots its own relays',()=>{
    let g=hall(),b=g.boss;b.begin('eye');for(let t=0;t<2.3;t+=1/60)g.update(1/60,p(0,5));assert.equal(g.life,LIFE-1);assert.equal(b.hp,3,'nothing behind the cat');
    for(let n=3;n>0;n--){g=n===3?hall():g;b=g.boss;const r=b.relay,stand=p(r.x*.7,r.z*.7);b.t=99;b.begin('eye');g.guard=0;for(let t=0;t<2.2&&b.eye;t+=1/60){const late=b.eye.t<.12,at=late?p(stand.x+Math.cos(yaw(b,r))*1.6,stand.z-Math.sin(yaw(b,r))*1.6):stand;g.update(1/60,at);}assert.equal(b.hp,n-1);assert.equal(g.life,LIFE);b.eye=null;}
    assert.equal(b.state,'fallen');for(let t=0;t<4;t+=1/60)g.update(1/60,p(0,5));assert.equal(g.step,ARCHIVE+1);
});

test('An arm that misses is stuck for a moment, and a torn one stays torn',()=>{
    const g=hall(1),b=g.boss;b.begin('arm');for(let t=0;t<1.5;t+=1/60)g.update(1/60,p(0,7.6));const arm=b.weak;assert.equal(arm.kind,'tendril');g.cat=p(0,6.4);assert.equal(g.target,arm);
    g.counter=3;assert.ok(g.pounce());for(let t=0;t<.5;t+=1/60)g.update(1/60,g.cat);assert.equal(b.hp,2);assert.equal(b.weak,undefined);
});

test('A cage only opens from the inside, or it bites',()=>{
    const g=hall(1),b=g.boss;b.begin('cage');const cat=p(0,9);b.solid(cat);assert.ok(gap(cat,b.cage)<=b.cage.r);for(let i=0;i<5;i++){g.cool=0;assert.ok(g.attack());}assert.equal(b.cage,null);assert.ok(g.counter>0);
    b.begin('cage');for(let t=0;t<4;t+=1/60)g.update(1/60,g.cat);assert.equal(g.life,LIFE-1);
});

test('When the hall turns over, the green circle is the place to be, and then a bolt is within reach',()=>{
    let g=hall(2),b=g.boss;b.begin('turn');const good=p(b.safe.x,b.safe.z);assert.ok(Math.hypot(good.x,good.z)>WELL&&Math.hypot(good.x,good.z)<EDGE);for(let t=0;t<TURN.tell+TURN.span+.1;t+=1/60)g.update(1/60,good);assert.equal(g.life,LIFE);assert.equal(b.weak.kind,'bolt');
    g=hall(2);b=g.boss;b.begin('turn');const bad=p(-b.safe.x,-b.safe.z);for(let t=0;t<TURN.tell+.2;t+=1/60)g.update(1/60,bad);assert.equal(g.life,LIFE-1);
});

test('Memories hit where they said they would, and everybody is on the floor of the hall',()=>{
    for(let i=0;i<5;i++){const g=hall(),b=g.boss;b.seen=i;b.begin('memory');const at={...g.cat};assert.ok(b.impact(at)<2);for(let t=0;t<1.8;t+=1/60)g.update(1/60,at);assert.equal(g.life,LIFE-1,b.ghost?.id??'memory '+i);}
    const far=p(40,2);hall().boss.solid(far);assert.ok(Math.hypot(far.x,far.z)<=EDGE+.01);const well=p(.1,0);hall().boss.solid(well);assert.ok(Math.hypot(well.x,well.z)>WELL);assert.ok(EYE.wide<1);
});

/** Puts in every row at `pace` seconds an arrow. */
const codes=(g,pace=.5,limit=90)=>{
    const b=g.boss;let wait=pace;for(let t=0;t<limit&&g.status==='play';t+=1/60){if(b.state==='play'&&(wait-=1/60)<=0){wait=pace;b.press(b.wanted);}else if(b.state!=='play')wait=pace;g.update(1/60,p(0));}return b;
};
test('The codes open twelve cages, three at a time, and then the story goes on',()=>{
    for(let n=1;n<30;n++){const g=new Defense(layout,{...readDefense(null),step:RELEASE},()=>{},seeded(n*991)),b=codes(g,.9);assert.equal(g.status,'won');assert.equal(b.free,12);assert.deepEqual([...b.opened].sort((x,y)=>x-y),Array.from({length:12},(_,i)=>i));assert.equal(b.mistakes,0);assert.ok(b.clock>12,b.clock+' s left at a slow pace');assert.equal(g.checkpoint.step,LAST);}
});

test('A row has the right length, never the same arrow three times, and only the last one lies',()=>{
    for(let n=1;n<60;n++){const g=new Defense(layout,{...readDefense(null),step:RELEASE},()=>{},seeded(n*313)),b=g.boss;LOCKS.forEach((lock,i)=>{b.n=i;b.code();assert.equal(b.row.length,lock.need);assert.equal(b.row.filter(a=>a.lie).length,lock.lies);assert.equal(b.row[0].lie,false);b.row.forEach((a,k)=>{assert.ok(ARROWS.includes(a.way));assert.ok(!(k>1&&b.row[k-1].way===a.way&&b.row[k-2].way===a.way));});});
        b.done=b.row.findIndex(a=>a.lie);assert.equal(b.wanted,OPPOSITE[b.row[b.done].way]);}
});

test('A wrong arrow starts the row again and costs seconds, and whoever runs out of them gets more the next time',()=>{
    const g=fresh(RELEASE),b=g.boss;assert.equal(b.press('up'),false,'not before it begins');while(b.state!=='play')g.update(1/60,p(0));assert.equal(b.clock,CLOCK,'the clock waits');b.press(b.wanted);assert.equal(b.done,1);b.press(ARROWS.find(w=>w!==b.wanted));assert.equal(b.done,0);assert.equal(b.mistakes,1);assert.equal(b.clock,CLOCK-COST);
    // A stick that is held counts once.
    b.row[0]=b.row[1]={way:'right',lie:false};b.steer(1,0);b.steer(1,0);assert.equal(b.done,1);b.steer(0,0);b.steer(.9,.2);assert.equal(b.done,2);assert.equal(g.attack(),false);
    for(let t=0;t<60&&g.status==='play';t+=1/60)g.update(1/60,p(0));assert.equal(g.status,'lost');assert.equal(g.why,'purge');const again=new Defense(layout,g.checkpoint);assert.equal(again.stage,'release');assert.equal(again.boss.clock,CLOCK+GRACE);assert.equal(EACH*LOCKS.length,12);
});

test('The clipper of the alien sounds is soft, even and never louder than one',()=>{
    const c=softClip(2.2);assert.equal(c.length%2,1);assert.ok(Math.abs(c[(c.length-1)/2])<1e-6);assert.ok(Math.abs(c[0]+1)<1e-6&&Math.abs(c.at(-1)-1)<1e-6);for(let i=1;i<c.length;i++)assert.ok(c[i]>=c[i-1]);
});

/** Somebody who reads the signs, and misses one now and then. */
const fight=(g,miss=.15,limit=240)=>{
    const cat=p(0,6);let t=0,slow=false,was=9;for(;t<limit&&g.status==='play'&&g.stage==='archive';t+=1/60){
        const b=g.boss,left=g.warning(cat);if(left>was+.2||left===Infinity)slow=g.random()<miss;was=left;const weak=b.weak;let to=weak??(b.part===0?p(b.relay.x*.72,b.relay.z*.72):p(Math.sin(t*.4)*5,Math.cos(t*.4)*5));if(b.safe)to=b.safe;
        const ring=g.strikes.find(s=>gap(s,cat)<s.r+.3);if(ring&&!b.safe)to=p(cat.x*2-ring.x+.1,cat.z*2-ring.z);if(left<(slow?-1:.14))g.dodge(yaw(p(0),cat)+Math.PI/2);else if(b.cage||weak&&!g.act){if(!g.pounce())g.attack();}else if(g.target)g.pounce();else if(g.prey)g.attack();
        if(g.act){const {e,from,t:at,len}=g.act,u=Math.min(1,at/len);cat.x=from.x+(e.x-from.x)*u*.8;cat.z=from.z+(e.z-from.z)*u*.8;}else if(g.push){cat.x+=Math.sin(g.push.yaw)*g.push.speed/60;cat.z+=Math.cos(g.push.yaw)*g.push.speed/60;}else if(gap(to,cat)>.5){const a=yaw(cat,to);cat.x+=Math.sin(a)*4.4/60;cat.z+=Math.cos(a)*4.4/60;}
        b.solid(cat);g.update(1/60,cat,yaw(cat,to));
    }return t;
};
test('The Archive can be beaten, in a few minutes and not in a few seconds',()=>{
    let won=0,total=0;for(let n=1;n<=10;n++){let g=new Defense(layout,{...readDefense(null),step:ARCHIVE},()=>{},seeded(n*77)),tries=0;while(g.stage==='archive'&&tries++<12){total+=fight(g);if(g.status!=='play')g=new Defense(layout,g.checkpoint,()=>{},seeded(n*77+tries));}if(g.stage==='release')won++;}
    assert.equal(won,10);assert.ok(total/10>50&&total/10<330,Math.round(total/10)+' s');
});
