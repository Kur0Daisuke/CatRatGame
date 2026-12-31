import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {campaign,campaignKey,pawlBranch} from '../src/game/chapterFive.js';
import {palaceKey} from '../src/game/throneRules.js';
import {STORY_END} from '../src/game/ufoStory.js';
import {JOBS,JOB_IDS,PLAZA} from '../src/game/eveningRules.js';
import {createFound,foundKey} from '../src/game/foundRooms.js';
import {pickBurrow} from '../src/game/backyardRules.js';
import {gossip} from '../src/game/royalSeals.js';
import {Defense,readDefense} from '../src/game/defenseRules.js';
import {createMarket,readMarket,price,stalls} from '../src/game/royalMarket.js';

function memory(){
    const data=new Map();
    return {getItem:key=>data.get(key),setItem:(key,val)=>data.set(key,val)};
}
describe('The Last Burrow',()=>{
    it('requires each checkpoint in order and survives a reload after every one',()=>{
        const db=memory();
        let story=campaign(db);
        assert.equal(story.reach('ready'),false);
        for(const id of ['city','audience','captain','king','knight','rescued','truth','alliance','ready']){
            assert.equal(story.objectives(6,true).at(-1)[0],id);
            assert.ok(story.reach(id));
            story=campaign(db);
            assert.equal(story.stage,id);
            assert.equal(story.reach(id),false);
            assert.equal(story.resume,['knight','rescued','truth'].includes(id));
        }
        assert.ok(story.allied);
        assert.equal(story.reach('captain'),false);
        assert.equal(db.getItem(palaceKey),'knight');
    });
    it('offers a rescue to older Knight saves and never infers an alliance from winning a fight',()=>{
        const db=memory();db.setItem(palaceKey,'knight');
        const story=campaign(db);
        assert.equal(story.stage,'knight');
        assert.equal(story.allied,false);
        assert.equal(story.reach('truth'),false);
        assert.ok(story.reach('rescued'));
        assert.equal(campaign(db).stage,'rescued');
    });
    it('keeps the selected signal story stable on replay',()=>{
        assert.equal(pawlBranch({chapter:2}),'footage');
        assert.equal(pawlBranch({chapter:STORY_END}),'apart');
        assert.equal(pawlBranch({reunited:true}),'together');
        const db=memory();db.setItem(palaceKey,'knight');
        const c=campaign(db);c.reach('rescued');c.branch({chapter:0});
        assert.equal(campaign(db).branch({reunited:true}),'footage');
    });
    it('runs the shortcut without reading or writing campaign and palace milestones',()=>{
        const db=memory();db.setItem(palaceKey,'won');
        const story=campaign(db,'truth','together');
        assert.equal(story.stage,'rescued');
        assert.equal(story.branch({chapter:0}),'together');
        story.reach('truth');story.reach('alliance');story.reach('ready');
        assert.equal(db.getItem(campaignKey),undefined);
        assert.equal(db.getItem(palaceKey),'won');
    });
    it('mends four things on the last evening and only then sits down with the city',()=>{
        const db=memory();db.setItem(palaceKey,'knight');
        let story=campaign(db);for(const id of ['rescued','truth','alliance'])story.reach(id);
        assert.equal(story.evening.meet(),false);
        for(const id of ['bread','signs','springs']){
            assert.equal(story.evening.use(JOBS[id].at).kind,'take');
            for(const p of JOBS[id].spots)assert.equal(story.evening.use(p).id,id);
            // Half of the work survives a reload as well.
            story=campaign(db);
            if(JOBS[id].back){assert.ok(!story.evening.done(id));assert.equal(story.evening.use(JOBS[id].at).kind,'done');}
            assert.ok(story.evening.done(id),id);
        }
        assert.equal(story.evening.use({x:0,z:20}),null);
        assert.equal(story.evening.drilled(1),null);assert.equal(story.evening.drilled(0),null);assert.equal(story.evening.drilled(0).left,0);
        assert.ok(story.evening.all);assert.equal(story.evening.near(PLAZA).kind,'plaza');
        assert.ok(story.evening.meet());assert.ok(story.reach('ready'));
        story=campaign(db);assert.ok(story.evening.met);assert.deepEqual(story.evening.places(),[]);
        assert.deepEqual(story.evening.help,{bread:true,signs:true,springs:true,drill:true});
    });
    it('keeps the defense open for a save that was ready before there were jobs',()=>{
        const db=memory();db.setItem(palaceKey,'knight');db.setItem(campaignKey,JSON.stringify({step:'ready',supplies:2}));
        const story=campaign(db);assert.ok(story.has('ready'));assert.equal(story.evening.count(),0);assert.equal(story.evening.places().length,4);
        assert.equal(campaign(null).evening.count(),0);
    });
    it('keeps the jobs apart, so that one key press never means two of them',()=>{
        const all=Object.values(JOBS).flatMap(j=>[j.at,...j.spots]);
        for(const [i,a] of all.entries())for(const b of all.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>1.5);
    });
    it('gives everything that was mended to the battle',()=>{
        const layout={gate:{x:0,z:0},families:[0,1,2,3].map(i=>({x:i*9,z:20})),cells:[0,1,2].map(i=>({x:i*9,z:-20})),guns:[0,1,2].map(i=>({x:i*9,z:-30})),home:{x:-20,z:0}};
        const plain=new Defense(layout,readDefense()),good=new Defense(layout,{...readDefense(),help:{bread:true,signs:true,springs:true,drill:true}});
        assert.ok(good.installs<plain.installs);
        const run=g=>{g.engaged=true;g.waves=[];g.enemies=[];g.bomb=99;const f=g.families[0];Object.assign(f,{free:true,x:0,z:20});for(let i=0;i<20;i++){g.enemies=[];g.update(.05,{x:0,z:12});}return f.z;};
        assert.ok(run(good)<run(plain));
        assert.ok(good.commit()===undefined&&good.checkpoint.help.bread);
    });
    it('has every line of the evening in three languages',async()=>{
        const all=await Promise.all(['en','ja','my'].map(async l=>(await import('../src/i18n/'+l+'.js')).default)),keys=Object.keys(all[0]).filter(k=>/^(eve|city)\.|^mini\./.test(k));
        for(const text of all)for(const k of keys)assert.ok(text[k],k);
        const roles=['baker','merchant','porter','miner','mechanic','guard','runner','tourist','sentinel','child','elder','parent','herald','musician','clerk'];
        for(const mood of ['eve','held'])for(const r of roles)assert.ok(all[0]['city.'+mood+'.'+r],mood+r);
        for(const id of JOB_IDS)for(const k of ['','where.','help.'])assert.ok(all[0]['eve.'+k+id],k+id);
    });
});
describe('Rooms the cat has found',()=>{
    it('remembers a burrow once and leaves the rest a secret',()=>{
        const db=memory(),a=createFound(db);
        assert.equal(a.count,0);assert.ok(a.find('lab'));assert.equal(a.find('lab'),false);assert.equal(a.find('palace'),false);
        a.adopt(['race','lab']);assert.deepEqual(createFound(db).rooms,['lab','race']);
        db.setItem(foundKey,'{oops');assert.equal(createFound(db).count,0);
    });
    it('opens new burrows first, so nobody has to wait for luck',()=>{
        for(let i=0;i<40;i++)assert.ok([1,4].includes(pickBurrow(1,Math.random,[1,4])));
        assert.notEqual(pickBurrow(2),2);
    });
    it('lets the yard talk about the truce',()=>{
        assert.deepEqual(gossip({count:6,rooms:['heist'],allied:true},()=>0),['dlg.royal.ally',4]);
        assert.equal(gossip({count:6,rooms:['heist'],allied:true},()=>.9),null);
    });
});
describe('Prices of the alliance',()=>{
    it('charges the alliance price with a one-token floor',()=>{
        const profile={market:readMarket({tokens:10,orders:{bread:2}})};
        const trade=createMarket(profile,()=>{},()=>1);
        profile.market.allied=true;
        assert.equal(price(profile.market,'bread','roll'),1);
        assert.equal(trade.buy(stalls[0],'tea').amount,1);
        assert.equal(profile.market.tokens,9);
    });
    it('continues in memory when storage is unavailable',()=>{
        const story=campaign(null);
        assert.ok(story.reach('city'));assert.ok(story.failed);
        assert.equal(story.stage,'city');
    });
});
