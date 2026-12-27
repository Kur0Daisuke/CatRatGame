/**
 * What the cat has learned for good. Only what is worn works, and it can be changed at home and nowhere else.
 * `rank` is the Zen rank that teaches it. Without one it comes from a scroll of the night trader.
 */
export const INSTINCTS=[
    {id:'eyes',rank:2,art:'👁️'},
    {id:'paws',rank:3,art:'🐾'},
    {id:'hound',rank:4,art:'🐕'},
    {id:'whisper',rank:5,art:'👂'},
    {id:'ninth',rank:7,art:'💫'},
    {id:'moon',art:'🌙'},
    {id:'lucky',art:'🍀'}
];
export const SECOND_SLOT_RANK=6;
export const instinctSlots=rank=>rank>=SECOND_SLOT_RANK?2:1;
/** Metres in which Night Eyes finds a rat and Dog Whisperer a dog, how much of a sound Soft Paws leaves, and the chance of a double catch. */
export const EYES_RANGE=18,HOUND_RANGE=45,SOFT_PAWS=.6,LUCKY_CHANCE=.2;

const ids=(list,ok)=>Array.isArray(list)?INSTINCTS.map(i=>i.id).filter(id=>list.includes(id)&&ok(id)):[];
export const readInstincts=saved=>({
    scrolls:ids(saved?.scrolls,id=>!INSTINCTS.find(i=>i.id===id).rank),
    worn:Array.isArray(saved?.worn)?[...new Set(saved.worn)].filter(id=>INSTINCTS.some(i=>i.id===id)).slice(0,2):[]
});

/** `state` is saved with the Zen profile and `rank()` tells how far the cat has come. */
export function createInstincts(state,rank,save){
    const known=id=>{const i=INSTINCTS.find(x=>x.id===id);return !!i&&(i.rank?rank()>=i.rank:state.scrolls.includes(id));};
    const worn=()=>state.worn.filter(known).slice(0,instinctSlots(rank()));
    return {
        known,worn,
        wears:id=>worn().includes(id),
        slots:()=>instinctSlots(rank()),
        /** Something is waiting to be worn. */
        get idle(){return worn().length<instinctSlots(rank())&&INSTINCTS.some(i=>known(i.id)&&!worn().includes(i.id));},
        /** Puts one on or takes it off. A full collar gives up what has been worn longest. */
        toggle(id){
            if(!known(id))return false;
            const now=worn();
            state.worn=now.includes(id)?now.filter(x=>x!==id):[...now,id].slice(-instinctSlots(rank()));
            save();
            return true;
        },
        /** What the trader could still teach. */
        unread:()=>INSTINCTS.filter(i=>!i.rank&&!state.scrolls.includes(i.id)).map(i=>i.id),
        learn(id){if(!this.unread().includes(id))return false;state.scrolls.push(id);save();return true;}
    };
}
