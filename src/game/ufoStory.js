// The story of the Harvester without a scene: which visit comes next, what is different about it and what it pays.
// The ship is called Nana. She is Pawl's, she flies by herself and she is looking for him. The rats found her remote control.

/** The four visits, in the order in which the story tells them. */
export const MISSIONS=['rescue','sabotage','heist','showdown'];
/** After the story every visit brings one of these, in turn. */
export const TWISTS=['double','fog','decoy','swift'];
export const STORY_END=MISSIONS.length;
export const MISSION_MARKS={rescue:1500,sabotage:1500,heist:2000,showdown:2500,reunion:3000},TWIST_MARKS=750;

const count=n=>Number.isSafeInteger(n)&&n>0?n:0;
/** `chapter` is the number of chapters behind the cat. `last` keeps two visits in a row from being the same. */
export const readSaga=saved=>({chapter:Math.min(STORY_END,count(saved?.chapter)),wins:count(saved?.wins),last:MISSIONS.includes(saved?.last)?saved.last:null,reunited:saved?.reunited===true,wait:Math.min(2,count(saved?.wait))});
/** The ship is still looking, and somebody has got Pawl out of the laboratory since. */
export const reunionDue=(saga,freed)=>saga.chapter>=STORY_END&&!saga.reunited&&freed;

/** The next visit: the chapter that is due, or any other than the last one. A chapter that went wrong comes again. */
export function nextVisit(saga,random=Math.random,freed=false){
    if(reunionDue(saga,freed))return {kind:'reunion',twist:null,chapter:null};
    if(saga.chapter<STORY_END)return {kind:MISSIONS[saga.chapter],twist:null,chapter:saga.chapter};
    const pool=MISSIONS.filter(id=>id!==saga.last);
    return {kind:pool[Math.floor(random()*pool.length)],twist:TWISTS[saga.wins%TWISTS.length],chapter:null};
}
/**
 * Remembers a win. Answers whether it closed a chapter and how the story stands: `finale` when Pawl has come home, `open`
 * when the last chapter is over and nobody was there to meet the ship.
 */
export function noteVisitWon(saga,{kind,chapter},freed=false){
    saga.wins++;
    if(kind==='reunion'){saga.reunited=true;return {chapter:true,finale:true};}
    saga.last=kind;
    if(chapter===null||chapter!==saga.chapter)return {chapter:false,finale:false};
    saga.chapter++;
    if(saga.chapter<STORY_END)return {chapter:true,finale:false};
    saga.reunited=freed;
    return {chapter:true,finale:freed,...freed?{}:{open:true}};
}
export const visitMarks=({kind,twist})=>MISSION_MARKS[kind]+(twist?TWIST_MARKS:0);

export const REWARD_MARKS=1000,STAR_BONUS=.5;
const GIFTS=['cheese','bacon','smoke','milk','map'],BUFFS=['star','wind','heart'];
const pick=(list,random)=>list[Math.floor(random()*list.length)];
/** Three presents of which the cat takes one: marks, something for the paws and a help for the rest of the night. */
export function pickRewards({full=false,healthy=false}={},random=Math.random){
    return [
        {id:'marks',art:'✨'},
        full?{id:'double',art:'💰'}:{id:'item',item:pick(GIFTS,random)},
        {id:pick(BUFFS.filter(id=>id!=='heart'||!healthy),random)}
    ];
}
