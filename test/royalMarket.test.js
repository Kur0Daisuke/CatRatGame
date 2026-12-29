import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {createZenProfile} from '../src/game/zenProfile.js';
import {readMarket,streetMarket,createMarket,price,caches} from '../src/game/royalMarket.js';

const shops=streetMarket(0);
function enter(){
    const profile={bank:500,market:readMarket()};
    const market=createMarket(profile,()=>{},()=>7,()=>0);
    market.discover({x:0,z:17});
    return {market,s:profile.market,profile};
}
describe('Royal marketplace',()=>{
    it('migrates old profiles, saves discoveries and pays the welcome grant only once',()=>{
        let data='{"bank":250}';
        const load=()=>createZenProfile({getItem:()=>data,setItem:(_,raw)=>{data=raw;}});
        const a=load();
        a.market.discover({x:0,z:17});
        assert.equal(a.market.exchange(),true);
        const b=load();b.market.discover({x:0,z:17});
        assert.equal(b.profile.market.tokens,17);
        assert.ok(b.profile.market.visited.includes('atlas'));
        assert.equal(b.profile.bank,0);
        assert.equal(b.market.exchange(),false);
        assert.equal(b.profile.market.tokens,17);
    });
    it('checks stock, wallet, active buffs and permanent ownership before charging',()=>{
        const {market,s}=enter();
        assert.equal(market.buy(shops[0],'boots'),false);
        assert.equal(market.buy(shops[1],'boots'),false);
        assert.equal(market.buy(shops[0],'tea').amount,3);
        assert.equal(market.buy(shops[0],'tea'),false);
        market.tick(241);
        assert.equal(s.effects.tea,0);
        market.exchange();
        assert.equal(market.buy(shops[1],'boots').amount,14);
        assert.equal(s.tokens,0);
        assert.equal(market.buy(shops[1],'boots'),false);
        assert.equal(readMarket(s).owned.includes('boots'),true);
    });
    it('grants a discount on every third purchase with that merchant',()=>{
        const {market,s}=enter();
        market.buy(shops[0],'tea');market.buy(shops[0],'roll');market.tick(241);
        assert.equal(price(s,'bread','roll'),1);
        assert.equal(market.buy(shops[0],'roll').amount,1);
        assert.equal(price(s,'bread','roll'),2);
    });
    it('requires a chart and proximity and prevents duplicate treasure and delivery payouts',()=>{
        const {market,s}=enter();
        assert.equal(market.dig('west',caches[0]),0);
        market.buy(shops[5],'west');
        assert.equal(market.dig('west',caches[1]),0);
        assert.equal(market.dig('west',caches[0]),10);
        assert.equal(market.dig('west',caches[0]),0);
        assert.equal(market.delivery('collector'),false);
        assert.equal(market.delivery('bread'),true);
        assert.equal(market.delivery('collector'),8);
        assert.equal(market.delivery('bread'),false);
        assert.equal(s.tokens,27);
    });
    it('applies reputation and charm rewards and rotates daily inventory',()=>{
        const {market}=enter();
        assert.equal(market.win(),4);
        market.buy(shops[3],'charm');
        assert.equal(market.win(),5);
        assert.notDeepEqual(shops.at(-1).stock,streetMarket(1).at(-1).stock);
        assert.notEqual(shops.at(-1).x,streetMarket(1).at(-1).x);
    });
    it('keeps the treasure away from every stall, wherever the Midnight Market stands today',()=>{
        for(const day of [0,1])for(const p of streetMarket(day))for(const c of caches)assert.ok(Math.hypot(p.x-c.x,p.z-c.z)>3.5,p.id+' '+c.id);
    });
    it('converts a mystery purse directly into banked Marks',()=>{
        const {market,profile}=enter();
        assert.equal(market.buy(shops[3],'parcel').prize,100);
        assert.equal(profile.bank,600);
    });
});
