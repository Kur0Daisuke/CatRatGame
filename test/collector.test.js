import test from 'node:test';
import assert from 'node:assert/strict';
import {Defense,readDefense,gap,ASCENT,HARVEST,GRAVITY,LIFE} from '../src/game/defenseRules.js';
import {GUN,NODE,hangers} from '../src/game/collectorRules.js';

const p=(x,z=0)=>({x,z});
const layout={gate:p(0),families:[p(12),p(16,6),p(20,-5),p(20,5)],cells:[p(14,12),p(4,18),p(-8,18)],guns:[p(8,18),p(14,22),p(0,26)],home:p(-14,2),arena:p(-2,-16)};
const seeded=(n=7)=>()=>(n=n*16807%2147483647)/2147483647;
const fresh=step=>{const g=new Defense(layout,{...readDefense(null),step,energy:0},()=>{},seeded());g.squad=[];return g;};
const until=(g,f,cat,limit=30)=>{for(let t=0;t<limit&&!f();t+=1/60){const c=typeof cat==='function'?cat():cat;g.update(1/60,c,0);if(g.status!=='play')break;}};
const aimAt=(g,at)=>{const gun=layout.guns[g.boss.seat],eye={x:gun.x,y:1.9,z:gun.z},x=at.x-eye.x,z=at.z-eye.z;g.boss.look(eye,Math.atan2(x,z),Math.atan2(at.y-eye.y,Math.hypot(x,z)));};

const ship=(part=0)=>{const g=fresh(HARVEST+part);Object.assign(g.boss,{state:'hang',t:99});return g;};
const mounted=(part=0)=>{const g=ship(part);g.cat={...layout.guns[0]};assert.equal(g.action,'mount');assert.ok(g.use());assert.equal(g.boss.seat,0);return g;};
const seat={...layout.guns[0]};

test('Every module hangs away from the cannons and from the others',()=>{
    const list=hangers(layout.guns);assert.equal(list.length,3);
    for(const [i,a] of list.entries()){assert.ok(layout.guns.every(g=>gap(g,a)>5),'module '+i);for(const b of list)if(a!==b)assert.ok(gap(a,b)>6);}
});

test('From a cannon only the lit node counts, one after the other, and then the heart',()=>{
    const g=mounted(),b=g.boss;
    const fire=()=>{for(let t=0;t<9&&!b.jam&&b.state==='hang';t+=1/60){aimAt(g,b.mark);g.attack();g.update(1/60,seat);}b.jam=b.heat=0;};
    aimAt(g,b.node(1));b.shoot();assert.equal(b.nodes[1],NODE.hp,'not its turn yet');
    for(let k=0;k<20&&!b.open;k++)fire();assert.deepEqual(b.nodes,[0,0,0]);assert.ok(b.hp<=1);
    for(let k=0;k<12&&b.heart>0;k++)fire();
    assert.equal(b.state,'fallen');for(let i=0;i<300&&g.step===HARVEST;i++)g.update(1/60,g.cat);
    assert.equal(g.step,HARVEST+1);assert.equal(g.boss.part,1);assert.equal(g.boss.seat,-1);
});

test('A cannon that never rests jams, and a shot needs somebody who aims',()=>{
    const g=mounted(),b=g.boss;b.look({x:seat.x,y:1.9,z:seat.z},Math.PI,0);
    for(let t=0;t<6&&!b.jam;t+=1/60){g.attack();g.update(1/60,seat);}
    assert.ok(b.jam>0);assert.ok(b.volley>14&&b.volley<50,b.volley+' shots');assert.equal(b.nodes[0],NODE.hp);
    const before=b.volley;g.attack();g.update(1/60,seat);assert.equal(b.volley,before);
    for(let t=0;t<GUN.jam+.1;t+=1/60)g.update(1/60,seat);g.attack();for(let i=0;i<12;i++)g.update(1/60,seat);assert.ok(b.volley>before);
});

test('A strike takes the cannon out. Whoever jumps off in the last moment shoots twice as hard afterwards',()=>{
    let g=mounted(),b=g.boss;b.act('strike');until(g,()=>!g.strikes.length,seat);
    assert.equal(g.life,LIFE-1);assert.equal(b.seat,-1);assert.ok(b.guns[0].down>5);assert.equal(g.action,'');assert.notEqual(b.nearest,0);
    g=mounted();b=g.boss;b.act('strike');until(g,()=>g.strikes[0].left<.1,seat);assert.ok(g.dodge(0));assert.equal(b.seat,-1);assert.ok(g.counter>0);assert.equal(b.power,2);
    until(g,()=>!g.strikes.length,seat);assert.equal(g.life,LIFE);
    // A shield protects the cannon as well.
    g=mounted();b=g.boss;b.act('strike');g.shield=9;until(g,()=>!g.strikes.length,seat);assert.equal(b.seat,0);assert.equal(g.life,LIFE);
});

test('Rockets can be shot, sent back with a paw, or they hurt',()=>{
    let g=mounted(),b=g.boss;b.act('seek');until(g,()=>b.shells.every(s=>s.t>.8),seat);const n=b.shells.length;aimAt(g,b.shells[0]);b.shoot();assert.equal(b.shells.length,n-1);
    g=ship();b=g.boss;const cat=p(b.x+9,b.z);b.act('seek');until(g,()=>b.impact(cat)<.2,cat);assert.ok(g.attack());assert.ok(b.shells.some(s=>s.back));
    until(g,()=>b.nodes[0]<NODE.hp,()=>{g.guard=9;return cat;},6);assert.ok(b.nodes[0]<NODE.hp);
    g=ship();b=g.boss;b.act('seek');until(g,()=>g.life<LIFE,cat,8);assert.equal(g.life,LIFE-1);
});

test('The light lifts whoever stays in it, and can be shot down',()=>{
    let g=ship(1),b=g.boss;const cat=p(b.x+6,b.z);b.act('ray');until(g,()=>g.life<LIFE,cat,9);assert.equal(g.life,LIFE-1);
    g=mounted(1);b=g.boss;b.act('ray');for(let t=0;t<4&&b.ray;t+=1/60){b.ray.x=b.x;b.ray.z=b.z;b.heat=0;aimAt(g,b.mark);g.attack();g.update(1/60,seat);}
    assert.equal(b.ray,null);assert.equal(b.seat,0);
});

test('The pulse turns the cannons off for a while',()=>{
    const g=mounted(2),b=g.boss;b.act('pulse');until(g,()=>b.dark>0,seat,9);assert.equal(b.seat,-1);assert.ok(g.enemies.length>=3);assert.equal(b.reach,-1);
    until(g,()=>b.dark<=0,()=>{g.guard=9;g.enemies=[];return seat;},9);assert.equal(b.reach,0);
});

const lifted=(part=0)=>{const g=fresh(GRAVITY+part);g.boss.adds=999;return g;};
test('A stone only hurts the machine while it stands open, and twice as much after a perfect dodge',()=>{
    const g=lifted(),b=g.boss;b.t=99;const o=b.items[0];g.cat=p(o.x,o.z);assert.equal(g.action,'grab');assert.ok(g.attack());assert.equal(b.held,o);assert.equal(g.action,'','not yet');
    g.cool=0;assert.ok(g.attack());for(let i=0;i<60;i++)g.update(1/60,g.cat);assert.equal(b.held,o,'nobody wastes it on the shield');assert.equal(b.hp,6);
    b.bare();assert.equal(g.action,'throw');g.cool=0;g.counter=3;assert.ok(g.attack());assert.equal(b.held,null);until(g,()=>b.hp<6,g.cat,3);assert.equal(b.hp,4);assert.equal(g.counter,0);
});

test('Whoever throws a little early throws as soon as the machine opens, and the pounce key throws as well',()=>{
    const g=lifted(),b=g.boss;b.t=99;const o=b.items[0];g.cat=p(o.x,o.z);assert.ok(g.pounce());assert.equal(b.held,o);g.cool=0;g.attack();b.bare();assert.equal(o.state,'thrown');
    const q=b.near(99);g.cat=p(q.x,q.z);g.cool=0;g.counter=3;assert.ok(g.pounce(),'also right after a perfect dodge');assert.equal(b.held,q);g.cool=0;assert.ok(g.pounce());assert.equal(q.state,'thrown');
});

test('The well pulls, bursts, and leaves the machine open',()=>{
    let g=lifted(),b=g.boss;b.turn=1;b.next();const cat=p(b.well.x+2.5,b.well.z);for(let t=0;t<2;t+=1/60){b.drag(cat,1/60);g.update(1/60,cat);}assert.ok(gap(cat,b.well)<1);
    until(g,()=>!b.well,cat,5);assert.equal(g.life,LIFE-1);assert.ok(b.open);
    g=lifted();b=g.boss;b.turn=1;b.next();const at=p(b.well.x,b.well.z);until(g,()=>b.impact(at)<.12,at);assert.ok(g.dodge(null));assert.ok(Number.isFinite(g.push.yaw),'somebody who stands still still jumps somewhere');assert.ok(g.counter>0);until(g,()=>b.open,at);assert.equal(g.life,LIFE);
});

test('When the yard turns over, the cat floats, and circles show what comes down',()=>{
    const g=lifted(1),b=g.boss;b.turn=0;b.next();assert.equal(b.state,'tremble');until(g,()=>b.state==='flip',g.cat,3);assert.ok(g.strikes.length>=5&&g.strikes.every(s=>s.rock));
    const away=p(b.x+30,b.z);until(g,()=>b.rise>2,away,2);assert.ok(b.rise>2);until(g,()=>b.open,away,5);assert.equal(b.rise,0);assert.equal(g.life,LIFE);assert.ok(b.items.length>=9);
});

test('The last machine ends the fight on the lawn, and everything is saved',()=>{
    const g=lifted(1),b=g.boss;b.bare();b.held=b.items[0];b.hp=1;b.hurl();until(g,()=>g.step===ASCENT,g.cat,8);assert.equal(g.stage,'ascent');assert.equal(g.checkpoint.step,ASCENT);
});
