// Coordinates use the same X/Z grid as kingdomTown. The last stall changes alley each day.
export const stalls=[
    {id:'bread',x:-4.53,z:9.15,stock:['roll','tea']},
    {id:'smith',x:4.53,z:-7.5,role:'mechanic',stock:['boots','flask']},
    {id:'tailor',x:-4.53,z:18,role:'clerk',stock:['velvet','jade']},
    {id:'curio',x:4.53,z:9.15,stock:['parcel','charm']},
    {id:'collector',x:-4.53,z:-15.9,role:'elder',stock:['lantern','ruby']},
    {id:'atlas',x:4.53,z:18,role:'herald',stock:['west','east']}
];
export const caches=[{id:'west',x:-13.9,z:-3.3},{id:'east',x:14,z:-12.1}];
export const sites=[...stalls,{id:'gate',x:0,z:22},{id:'palace',x:0,z:-19},{id:'plaza',x:0,z:1},{id:'casino',x:5.2,z:1},{id:'post',x:4.5,z:11.9},{id:'drill',x:0,z:-13.6},{id:'toss',x:1.55,z:4.6}];
const cost={roll:2,tea:3,boots:14,flask:10,velvet:12,jade:12,parcel:7,charm:9,lantern:8,ruby:10,west:3,east:4,letter:5,tonic:5,cache:9,lure:5,biscuit:4,veil:6};
const timed={roll:180,tea:240,tonic:300,lure:180,biscuit:300,veil:180};
const count=n=>Number.isSafeInteger(n)&&n>0?n:0;
const list=(a,ids)=>ids.filter(id=>Array.isArray(a)&&a.includes(id));
/** Marks for one Royal Token, and what the bank gives for one. */
export const RATE={buy:50,sell:35};
/** The games in the streets of the kingdom. See fairRules.js. */
export const STREET_GAMES=['post','drill','toss'],FULL_ROUNDS=3;
const today=()=>Math.floor(Date.now()/86400000);
const perGame=(saved,max)=>Object.fromEntries(STREET_GAMES.map(id=>[id,Math.min(max,count(saved?.[id]))]));
export function readMarket(s={}){
    s=s||{};
    return {games:{day:count(s.games?.day),paid:perGame(s.games?.paid,999),best:perGame(s.games?.best,3)},tokens:count(s.tokens),welcome:s.welcome===true,owned:list(s.owned,Object.keys(cost)),
        visited:list(s.visited,sites.map(p=>p.id)),dug:list(s.dug,['west','east']),delivered:s.delivered===true,
        delivery:s.delivery===true&&!s.delivered,orders:Object.fromEntries([...stalls,{id:'shade'}].map(p=>[p.id,count(s.orders?.[p.id])])),
        effects:Object.fromEntries(Object.entries(timed).map(([id,max])=>[id,Math.min(max,count(Math.ceil(s.effects?.[id])))]))};
}
export function streetMarket(day=Math.floor(Date.now()/86400000)){
    const goods=['letter','tonic','cache','lure','biscuit','veil'];
    return [...stalls,{id:'shade',x:day%2?-15:15,z:5.35,role:'miner',stock:[0,1,2].map(offset=>goods[(day+offset)%goods.length])}];
}
export function price(state,shop,item){
    return Math.max(1,cost[item]-(state.orders[shop]%3===2?1:0)-(state.allied?1:0));
}
export function createMarket(profile,save,rank,random=Math.random){
    const s=profile.market,owns=id=>s.owned.includes(id);
    const bonus=()=>rank()>=7?2:rank()>=4?1:0;
    function award(n){
        s.tokens+=n;save();return n;
    }
    function discover(pos){
        let changed=false;
        if(!s.welcome){s.welcome=true;s.tokens+=12;changed=true;}
        for(const p of sites)if(!s.visited.includes(p.id)&&Math.hypot(p.x-pos.x,p.z-pos.z)<6.5){
            s.visited.push(p.id);changed=true;
        }
        if(changed)save();
    }
    /** Marks from the bank into tokens. The stalls change five at a time, at home it can be any number. */
    function exchange(n=5){
        if(!Number.isSafeInteger(n)||n<1||profile.bank<n*RATE.buy)return false;
        profile.bank-=n*RATE.buy;award(n);return true;
    }
    /** And back again, for a little less. */
    function sell(n){
        if(!Number.isSafeInteger(n)||n<1||s.tokens<n)return false;
        s.tokens-=n;profile.bank+=n*RATE.sell;save();return true;
    }
    /** A round of a street game. Three rounds of each game are paid in full on one day, later ones with a single token. */
    function play(id,stars,day=today()){
        const g=s.games,best=stars>g.best[id];
        if(g.day!==day){g.day=day;for(const k of STREET_GAMES)g.paid[k]=0;}
        const tokens=stars?g.paid[id]<FULL_ROUNDS?stars:1:0;
        if(stars)g.paid[id]++;
        if(best)g.best[id]=stars;
        s.tokens+=tokens;save();
        return {tokens,best,left:Math.max(0,FULL_ROUNDS-g.paid[id])};
    }
    const roundsLeft=(id,day=today())=>s.games.day===day?Math.max(0,FULL_ROUNDS-s.games.paid[id]):FULL_ROUNDS;
    function buy(shop,item){
        if(!shop.stock.includes(item)||!Object.hasOwn(cost,item)||owns(item)||s.effects[item]>0)return false;
        const amount=price(s,shop.id,item);
        if(s.tokens<amount)return false;
        s.tokens-=amount;s.orders[shop.id]++;
        let prize=0;
        if(timed[item])s.effects[item]=timed[item];
        else if(item==='parcel'||item==='cache'){
            prize=(item==='cache'?200:100)+Math.floor(random()*5)*75;
            profile.bank+=prize;
        }else s.owned.push(item);
        save();return {amount,prize};
    }
    function delivery(id){
        if(id==='bread'&&!s.delivery&&!s.delivered){s.delivery=true;save();return true;}
        if(id!=='collector'||!s.delivery)return false;
        s.delivery=false;s.delivered=true;return award(6+bonus());
    }
    function dig(id,pos){
        const c=caches.find(p=>p.id===id);
        if(!c||!owns(id)||s.dug.includes(id)||Math.hypot(c.x-pos.x,c.z-pos.z)>1.5)return 0;
        s.dug.push(id);return award((id==='west'?8:10)+bonus());
    }
    let elapsed=0;
    function tick(dt){
        let running=false,expired=false;
        for(const id of Object.keys(timed))if(s.effects[id]>0){
            s.effects[id]=Math.max(0,s.effects[id]-dt);running=true;
            if(!s.effects[id])expired=true;
        }
        if(running&&((elapsed+=dt)>=10||expired)){elapsed=0;save();}
    }
    return {discover,exchange,sell,play,roundsLeft,buy,delivery,dig,tick,owns,win:()=>award(2+bonus()+(owns('charm')?1:0))};
}
