// The whole story as a programme for the little cinema beside the house: every film in the order in which it happened, and where
// it is played. What happened between two films is told on a page of its own before the next one (`story.<id>` and `.text`).

export const cinemaKey = 'catrat-cinema-v1';
/** The stages: the yard with its portal, the saucer, the posters, a burrow, and everything that belongs to the kingdom. */
const reel = (id,stage,play,extra = {}) => ({id,stage,play,hour:null,...extra});
/** `hour` is the time of day, as a part of it: .625 is midnight. `when` leaves out what has not happened to this cat. */
const NIGHT = .625;
export const CHAPTERS = [
    {id:'one',reels:[reel('portal','portal',null,{hour:.2}),reel('saucer','ufo',['arrival',{kind:'rescue',chapter:0}],{hour:NIGHT,when:s => s.chapter > 0})]},
    {id:'two',reels:[
        reel('heist','burrow','heist'),reel('fight','burrow','fight'),reel('lab','burrow','lab'),reel('casino','burrow','casino'),reel('ratshot','burrow','ratshot'),reel('race','burrow','race'),
        reel('steered','ufo',['arrival',{kind:'sabotage',chapter:1,bare:true}],{hour:NIGHT,when:s => s.chapter > 1}),reel('lullaby','ufo',['arrival',{kind:'heist',chapter:2}],{hour:NIGHT,when:s => s.chapter > 2}),reel('aboard','ufo',['boarding',{chapter:2}],{hour:NIGHT,when:s => s.chapter > 2}),
        reel('angry','ufo',['arrival',{kind:'showdown',chapter:3}],{hour:NIGHT,when:s => s.chapter > 3}),reel('hum','ufo',['crash',{}],{hour:NIGHT,when:s => s.chapter > 3})]},
    {id:'three',reels:[reel('wanted','posters',null,{hour:.2})]},
    {id:'four',reels:[reel('gate','kingdom','gate',{hour:NIGHT}),reel('descent','kingdom','descent',{hour:NIGHT})]},
    {id:'five',reels:[reel('audience','kingdom','audience'),reel('king','kingdom','king'),reel('machine','kingdom','machine'),reel('rescued','kingdom','rescued'),reel('truth','kingdom','truth'),reel('evening','kingdom','evening')]},
    {id:'six',reels:[reel('night','kingdom','opening',{hour:NIGHT}),reel('colossus','kingdom','held',{hour:NIGHT}),reel('fallen','kingdom','fallen',{hour:NIGHT}),reel('loom','kingdom','loom',{hour:NIGHT}),reel('lift','kingdom','lift',{hour:NIGHT}),reel('mydog','kingdom','rescue',{hour:NIGHT}),reel('nana','kingdom','nana',{hour:NIGHT}),reel('archive','kingdom','board',{hour:NIGHT}),reel('cages','kingdom','purge',{hour:NIGHT}),reel('home','kingdom','home',{hour:NIGHT})]},
    {id:'seven',reels:[reel('morning','kingdom','morning',{hour:NIGHT}),reel('credits','kingdom','credits',{hour:NIGHT})]}
];
/** The programme for this cat. `saga` is its story with the ship from the sky. */
export function programme(saga = {}) {
    const mine = {chapter:saga.chapter ?? 0,reunited:!!saga.reunited};
    return CHAPTERS.map(c => ({...c,reels:c.reels.filter(r => !r.when || r.when(mine))})).filter(c => c.reels.length);
}
export const allReels = list => list.flatMap(c => c.reels.map(r => ({...r,chapter:c.id})));
/** Where the last visit ended. Somebody who has seen everything starts again. */
export function bookmark(storage,list) {
    let id = null; try { id = storage?.getItem(cinemaKey) ?? null; } catch { /* private mode */ }
    return {get id() { return list.some(r => r.id === id) ? id : null; },
        set(next) { id = next; try { if (next) storage?.setItem(cinemaKey,next); else storage?.removeItem(cinemaKey); } catch { /* only for now */ } }};
}
