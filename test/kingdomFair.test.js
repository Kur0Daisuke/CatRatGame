import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {BOXES,CAPS,DRILLS,DrillGame,LETTERS,POST_OFFICE,PostGame,TossGame,drillStars,postRoute,streetWay,tossStars} from '../src/game/fairRules.js';
import {compassPlace,compassTalker} from '../src/game/compassRules.js';
import {FULL_ROUNDS,RATE,STREET_GAMES,createMarket,readMarket,streetMarket} from '../src/game/royalMarket.js';
import {KINGDOM_GATE,inGateClearing,isFarmSpot,pathAmount} from '../src/world/farmPlan.js';
import {clearGardenSpot} from '../src/systems/harvester.js';
import {zenHomeSpot} from '../src/game/zenHomePlacement.js';

const dice = seed => () => (seed = seed*16807%2147483647)/2147483647;
const run = (game,seconds,act) => { for (let i = 0; i < seconds*60 && !game.over; i++) { act?.(game); game.update(1/60); } return game; };

describe('The Royal Gate in the garden',() => {
    it('keeps one clearing free in every garden and faces the middle of the yard',() => {
        const g = KINGDOM_GATE, front = d => ({x:g.x+Math.sin(g.yaw)*d,z:g.z+Math.cos(g.yaw)*d}), empty = {trees:[],bushes:[],puddles:[]};
        assert.ok(Math.hypot(front(4).x,front(4).z) < Math.hypot(g.x,g.z)-3.9);
        for (const d of [0,2,4,6,7]) { const p = front(d); assert.ok(inGateClearing(p.x,p.z)); assert.ok(isFarmSpot(p.x,p.z)); assert.ok(!clearGardenSpot(p,empty,.5)); assert.equal(pathAmount(p.x,p.z),0,'no track runs through it'); }
        assert.ok(clearGardenSpot(front(12),empty,.5));
        for (const owned of [[],['cottage'],['cottage','mansion']]) { const h = zenHomeSpot(empty,[],owned); assert.ok(Math.hypot(h.x-g.x,h.z-g.z) > 9); }
    });
});

describe('The compass',() => {
    it('puts a place where the camera would see it',() => {
        const cat = {x:0,z:0};
        assert.equal(compassPlace(cat,{x:0,z:-5},0).x,0); assert.ok(compassPlace(cat,{x:4,z:-5},0).x > 0); assert.ok(compassPlace(cat,{x:-4,z:-5},0).x < 0);
        const back = compassPlace(cat,{x:1,z:9},0); assert.equal(back.x,1); assert.ok(back.behind); assert.ok(Math.abs(compassPlace(cat,{x:-5,z:0},Math.PI/2).x) < 1e-9);
    });
    it('names one place at a time: urgent before straight ahead before new',() => {
        const sign = (id,off,age = 99,urgent = false) => ({id,off,age,item:{urgent}});
        assert.equal(compassTalker([sign('a',1),sign('b',2)]),null); assert.equal(compassTalker([sign('a',.1),sign('b',.05)]).id,'b');
        assert.equal(compassTalker([sign('a',1,1),sign('b',2)]).id,'a'); assert.equal(compassTalker([sign('a',.01),sign('b',2,99,true)]).id,'b');
    });
});

describe('Games in the streets of the kingdom',() => {
    it('sends the post to six different boxes that are never next door',() => {
        for (let s = 1; s < 60; s++) { const route = postRoute(dice(s*977)); assert.equal(new Set(route).size,LETTERS); let here = POST_OFFICE; for (const b of route) { assert.ok(Math.hypot(b.x-here.x,b.z-here.z) > 6); assert.ok(streetWay(here,b) >= Math.hypot(b.x-here.x,b.z-here.z)-1e-9); here = b; } }
        for (const p of streetMarket(0)) for (const b of BOXES) assert.ok(Math.hypot(p.x-b.x,p.z-b.z) > 1.2);
    });
    it('gives three stars to a running cat, fewer to a slow one and none when time runs out',() => {
        const walk = speed => { const cat = {...POST_OFFICE}, game = new PostGame(cat,dice(5)); let gone = 0, here = {...cat}, way = 0, to = null; return run(game,400,g => { if (g.phase !== 'play') return; if (to !== g.target) { to = g.target; here = {x:cat.x,z:cat.z}; way = streetWay(here,to); gone = 0; } gone = Math.min(1,gone+speed/60/way); cat.x = here.x+(to.x-here.x)*gone; cat.z = here.z+(to.z-here.z)*gone; }); };
        assert.equal(walk(4.85).stars,3); assert.equal(walk(3.3).stars,2); assert.equal(walk(1.2).stars,0); assert.equal(walk(4.85).index,LETTERS);
    });
    it('accepts the right steps, forgives one mistake and ends on the second',() => {
        const good = run(new DrillGame(dice(3)),200,g => { if (g.phase === 'repeat' && g.t > .1) g.press(g.steps[g.index]); });
        assert.equal(good.stars,3); assert.equal(good.round,DRILLS.length);
        const wrong = g => ['up','left','right','down'].find(s => s !== g.steps[g.index]); let misses = 0;
        const bad = run(new DrillGame(dice(3)),200,g => { if (g.phase !== 'repeat' || g.t < .1) return; if (g.round === 2) { if (g.index === 0) misses++; g.press(wrong(g)); } else g.press(g.steps[g.index]); });
        assert.equal(misses,2); assert.equal(bad.stars,1); assert.equal(bad.round,2);
        assert.equal(run(new DrillGame(dice(3)),60).stars,0,'waiting is a mistake too'); assert.deepEqual([0,1,2,3,4,5].map(drillStars),[0,0,1,1,2,3]);
        const early = new DrillGame(dice(3)); assert.equal(early.press('up'),false);
    });
    it('counts caps by how near the middle they fall and holds the cup still in the meantime',() => {
        const sharp = run(new TossGame(undefined,dice(9)),200,g => { if (g.phase === 'play' && Math.abs(g.bar.qteMarker-g.cup) < .02) { const cup = g.cup; if (g.throw()) { g.update(.2); assert.equal(g.cup,cup); } } });
        assert.equal(sharp.thrown,CAPS); assert.equal(sharp.points,CAPS*2); assert.equal(sharp.stars,3);
        const blind = run(new TossGame(undefined,dice(9)),200,g => { if (g.phase === 'play' && Math.abs(g.bar.qteMarker-g.cup) > .3) g.throw(); }); assert.equal(blind.points,0); assert.equal(blind.stars,0);
        const lazy = run(new TossGame(undefined,dice(9)),40); assert.equal(lazy.over,false); for (let i = 0; i < 500; i++) { lazy.update(1/60); const {qteMarker,qteZoneStart,qteRoundZoneWidth} = lazy.bar; assert.ok(qteMarker >= 0 && qteMarker <= 1 && qteZoneStart >= 0 && qteZoneStart+qteRoundZoneWidth <= 1); }
        assert.deepEqual([4,5,9,13].map(tossStars),[0,1,2,3]);
    });
    it('pays stars in full three times a day, then a single token, and keeps the best',() => {
        const profile = {bank:0,market:readMarket()}, m = createMarket(profile,() => {},() => 1), [id] = STREET_GAMES;
        assert.deepEqual(m.play(id,2,10),{tokens:2,best:true,left:2}); assert.deepEqual(m.play(id,0,10),{tokens:0,best:false,left:2}); m.play(id,3,10); assert.equal(m.play(id,3,10).tokens,3);
        assert.deepEqual(m.play(id,3,10),{tokens:1,best:false,left:0}); assert.equal(m.roundsLeft(STREET_GAMES[1],10),FULL_ROUNDS); assert.equal(m.play(id,1,11).tokens,1); assert.equal(m.roundsLeft(id,11),2);
        const again = readMarket(JSON.parse(JSON.stringify(profile.market))); assert.equal(again.games.best[id],3); assert.equal(again.tokens,profile.market.tokens); assert.equal(readMarket({games:{best:{[id]:99}}}).games.best[id],3);
    });
    it('exchanges both ways for whole tokens only, and never makes money out of nothing',() => {
        const profile = {bank:1000,market:readMarket()}, m = createMarket(profile,() => {},() => 1);
        for (const n of [0,-3,1.5,NaN,21]) assert.equal(m.exchange(n),false); assert.ok(m.exchange(20)); assert.deepEqual([profile.bank,profile.market.tokens],[0,20]);
        for (const n of [0,-1,.5,21]) assert.equal(m.sell(n),false); assert.ok(m.sell(20)); assert.deepEqual([profile.bank,profile.market.tokens],[20*RATE.sell,0]); assert.ok(RATE.sell < RATE.buy);
    });
    it('has every word in three languages',async () => {
        const [en,ja,my] = await Promise.all(['en','ja','my'].map(async l => (await import(`../src/i18n/${l}.js`)).default)), keys = Object.keys(en).filter(k => /^(fair|purse)\.|^market\.(post|drill|toss)$/.test(k)); assert.ok(keys.length > 40);
        for (const id of STREET_GAMES) for (const k of [`market.${id}`,`fair.${id}.text`,...['one','two','three'].map(n => `fair.${id}.f.${n}`)]) assert.ok(en[k],k);
        for (const k of keys) for (const l of [ja,my]) assert.deepEqual([...new Set(l[k].match(/\{\w+\}/g))].sort(),[...new Set(en[k].match(/\{\w+\}/g))].sort(),k);
    });
});
