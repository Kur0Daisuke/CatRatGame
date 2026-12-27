// The night trader without a scene: when he comes, what he sells and how a bet ends.

/** `carry`: goes into the paws and is used with the item key. The rest works at once. */
export const GOODS={
    milk:{price:600,art:'🥛',carry:true},
    bacon:{price:400,art:'🥓',carry:true},
    smoke:{price:500,art:'💨',carry:true},
    cheese:{price:500,art:'🧀',carry:true},
    map:{price:900,art:'🗺️',carry:true},
    repel:{price:700,art:'🪄',carry:true},
    tip:{price:400,art:'🔮',carry:true},
    tin:{price:300,art:'🥫',carry:true},
    stake:{price:0,art:'🎲'},
    scroll:{price:5000,art:'📜'}
};
export const STAY_SECONDS=90,SCROLL_CHANCE=.15,REPEL_CHANCE=.7;
export const STAKE_CATCHES=5,STAKE_MIN=100;
export const CHEESE_SECONDS=40,CHEESE_RANGE=22,BACON_SECONDS=45,BACON_RANGE=15,EAT_SECONDS=8,SMOKE_SECONDS=6;

const shuffled=(list,random)=>{const bag=[...list];return bag.map(()=>bag.splice(Math.floor(random()*bag.length),1)[0]);};
/**
 * Three different things. A scroll is rare, and gone once the cat has read them all. The spell against dogs is only there
 * when more than one is about, and then it usually is.
 */
export function pickStock(random=Math.random,{scrolls=0,dogs=0}={}){
    const stock=shuffled(Object.keys(GOODS).filter(id=>id!=='scroll'&&id!=='repel'),random).slice(0,3);
    if(dogs>1&&random()<REPEL_CHANCE)stock[0]='repel';
    if(scrolls&&random()<SCROLL_CHANCE)stock[2]='scroll';
    return stock;
}
/** What is in the sealed tin. */
export function openTin(random=Math.random){
    const roll=random();
    if(roll<.5)return {kind:'marks',n:100+Math.floor(random()*12)*100};
    return {kind:roll<.8?'buff':'angry'};
}

/**
 * One visit a night. `update` answers 'arrive', 'leave' or null. `spawn` looks for a place and may fail.
 * After a sale he packs up.
 */
export function createNightVisits(random=Math.random){
    let state='day',time=0;
    return {
        reset(){state='day';time=0;},
        get here(){return state==='here';},
        get left(){return state==='here'?time:0;},
        sold(){if(state==='here')time=Math.min(time,6);},
        /** Comes at once, for tests in the yard. */
        hurry(){state='soon';time=2;},
        update(dt,{night,ready,spawn}){
            if(state==='day'){if(night>.75){state='soon';time=10+random()*30;}return null;}
            time-=dt;
            if(state==='soon'){
                if(night<.35&&time<-1)state='day';
                if(time>0||!ready)return null;
                if(!spawn()){time=3;return null;}
                state='here';time=STAY_SECONDS;
                return 'arrive';
            }
            if(state==='here'){if(time>0)return null;state='gone';return 'leave';}
            if(night<.35)state='day';
            return null;
        }
    };
}

/** Double or nothing: enough rats before the sun is up. `night` has to have been dark once for a dawn to count. */
export function createStake(){
    let bet=null;
    return {
        get now(){return bet;},
        clear(){bet=null;},
        place(amount){bet={amount,left:STAKE_CATCHES};},
        /** The amount won, or 0. */
        caught(){if(!bet||--bet.left>0)return 0;const {amount}=bet;bet=null;return amount;},
        /** The amount lost, or 0. */
        dawn(night){if(!bet||night>=.35)return 0;const {amount}=bet;bet=null;return amount;}
    };
}
