import {createGuild} from './zenGuild.js';
import {createInstincts,readInstincts} from './instincts.js';
import {noteVisitWon,readSaga} from './ufoStory.js';

// Score belongs to the current run. The bank and lifetime earnings survive it.
import {createMarket,readMarket} from './royalMarket.js';
export const PROFILE_KEY='catrat-zen-profile';
export const UPGRADES=[
    {id:'cushion',price:500},
    {id:'cottage',price:2000},
    {id:'post',price:3000},
    {id:'bowl',price:5000},
    {id:'tower',price:10000},
    {id:'mansion',price:50000,requires:'cottage'}
];
/** The trophy cabinet used to be for sale. Now it stands there from the start, and whoever paid gets it back. */
export const CABINET_REFUND=15000;
/** One for every minigame won, and one for each chain of letters. */
export const SOUVENIRS=['heist','casino','fight','lab','ratshot','race','boot','cake'];
export const STYLES=[
    {id:'barn',price:0},
    {id:'western',price:8000},
    {id:'haunted',price:12000},
    {id:'space',price:20000}
];
/** A nap costs nothing, unless a rat is watching the pockets. */
export function napThief(pocket,random=Math.random){
    return pocket>=200&&random()<.35?Math.min(500,Math.floor(pocket*.1)):0;
}
/** Who sits outside the house after the last run. Nobody came before the first one. */
export function visitorFor({runs,last},rank){
    if(!runs)return null;
    if(last.room==='casino')return 'slick';
    if(last.lost)return 'farmer';
    if(runs%2)return rank>=4?'rat':'farmer';
    return null;
}
const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;

const pick=(all,saved,always=[])=>all.filter(id=>always.includes(id)||(Array.isArray(saved)&&saved.includes(id)));

export function createZenProfile(storage){
    let saved={},failed=false;
    try{saved=JSON.parse(storage.getItem(PROFILE_KEY)||'{}')||{};}
    catch{failed=true;}
    const profile={
        market:readMarket(saved.market),
        name:typeof saved.name==='string'?saved.name.slice(0,24):'',
        bank:count(saved.bank),lifetime:count(saved.lifetime),best:count(saved.best),
        runs:count(saved.runs),rats:count(saved.rats),
        souvenirs:pick(SOUVENIRS,saved.souvenirs),styles:pick(STYLES.map(x=>x.id),saved.styles,['barn']),style:'barn',
        instincts:readInstincts(saved.instincts),saga:readSaga(saved.saga),news:pick(['rank',...SOUVENIRS],saved.news),last:{lost:saved.last?.lost===true,room:SOUVENIRS.includes(saved.last?.room)?saved.last.room:null},
        owned:UPGRADES.map(u=>u.id).filter(id=>Array.isArray(saved.owned)&&saved.owned.includes(id))
    };
    if(profile.styles.includes(saved.style))profile.style=saved.style;
    let active=false,score=0,secured=0,buyIn=0,recovered=0,refund=0;
    if(Array.isArray(saved.owned)&&saved.owned.includes('cabinet')){refund=CABINET_REFUND;profile.bank+=refund;}
    const pocket=()=>score-secured;
    const news=id=>{if(!profile.news.includes(id))profile.news.push(id);};
    // The page was closed in the middle of a run. What was in the pockets is still there.
    if(count(saved.open?.pocket)||count(saved.open?.score)){
        recovered=count(saved.open.pocket);
        profile.bank+=recovered;
        profile.runs++;
        profile.best=Math.max(profile.best,count(saved.open.score));
    }
    const guild=createGuild(saved.guild,save,{
        news,
        award(amount){
            profile.bank+=amount;
            profile.lifetime+=amount;
        },
        gift(id){
            if(SOUVENIRS.indexOf(id)<6&&active)profile.last.room=id;
            if(profile.souvenirs.includes(id))return;
            profile.souvenirs.push(id);news(id);guild.changes.add('gift:'+id);
        }
    });
    const instincts=createInstincts(profile.instincts,()=>guild.rank(),()=>save());
    function save(){
        const open=active?{pocket:pocket()+buyIn,score}:undefined;
        try{storage.setItem(PROFILE_KEY,JSON.stringify({...profile,open,guild:guild.state}));failed=false;}
        catch{failed=true;}
    }
    if(recovered||refund)save();
    function earn(value,rat=false){
        if(!active||!count(value))return score;
        score+=value;
        profile.lifetime+=value;
        if(rat)profile.rats++;
        save();
        return score;
    }
    function deposit(){
        if(!active)return 0;
        const amount=pocket();
        if(amount){profile.bank+=amount;secured+=amount;save();}
        return amount;
    }
    function exchange(amount){
        if(!active||!Number.isSafeInteger(amount))return score;
        if(amount<0){
            if(buyIn || -amount>pocket())return score;
            buyIn=-amount;
        }else{
            if(!buyIn)return score;
            // Returning the stake is not a second earning.
            profile.lifetime+=Math.max(0,amount-buyIn);
            buyIn=0;
        }
        score+=amount;
        save();
        return score;
    }
    return {
        profile,guild,instincts,earn,deposit,exchange,
        market:createMarket(profile,save,guild.rank),
        get failed(){return failed;},
        get score(){return score;},
        get pocket(){return pocket();},
        get active(){return active;},
        begin(){active=true;score=secured=buyIn=0;profile.last={lost:false,room:null};guild.begin();},
        rename(name){profile.name=name.trim().slice(0,24);save();},
        /** A visit of the Harvester that went well. Answers whether it moved the story on. */
        /** Nights until the ship may come again. They also count when the run is over. */
        shipWait(nights){if(profile.saga.wait===nights)return;profile.saga.wait=nights;save();},
        visitWon(visit,freed){const told=noteVisitWon(profile.saga,visit,freed);save();return told;},
        /** Marks saved from a run that was cut off. Told once. */
        takeRecovered(){const n=recovered;recovered=0;return n;},
        /** What was paid for the cabinet, told once. */
        takeRefund(){const n=refund;refund=0;return n;},
        /** What is new since the home was last opened. */
        takeNews(){const fresh=profile.news;profile.news=[];if(fresh.length)save();return fresh;},
        /** A rat runs off with loose marks. The score stays as it was. */
        steal(n){if(!active||!count(n)||n>pocket())return 0;secured+=n;save();return n;},
        /** Pays somebody in the yard from the loose marks. The score stays as it was. */
        spend(n){if(!active||!count(n)||n>pocket())return 0;secured+=n;save();return n;},
        giveBack(n){if(active&&count(n)&&n<=secured){secured-=n;save();}},
        paint(id){
            const style=STYLES.find(x=>x.id===id);
            if(!style)return false;
            if(!profile.styles.includes(id)){
                if(profile.bank<style.price)return false;
                profile.bank-=style.price;profile.styles.push(id);
            }
            profile.style=id;save();
            return true;
        },
        buy(id){
            const u=UPGRADES.find(entry=>entry.id===id);
            if(!u||profile.owned.includes(id)||profile.bank<u.price||
                (u.requires&&!profile.owned.includes(u.requires)))return false;
            profile.bank-=u.price;
            profile.owned.push(id);
            save();
            return true;
        },
        finish(lost=false){
            if(!active)return null;
            const amount=lost?Math.floor(pocket()/2):pocket();
            const forfeited=pocket()-amount;
            profile.bank+=amount;
            profile.runs++;
            profile.best=Math.max(profile.best,score);
            secured=score;
            profile.last.lost=lost;
            active=false;
            guild.finish();
            save();
            return {amount,forfeited};
        }
    };
}
