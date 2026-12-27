import {t} from '../i18n/index.js';
import {gameSfx} from '../systems/gameSfx.js';
import {createFilm} from './casinoFilm.js';
import {KART} from './racingRules.js';

/** The opening of the Underground Grand Prix and the ceremony after a cup. Shots are placed along the track, so they fit every circuit. */
export function createRacingFilm({race,room,keys}) {
    const {track,racers} = race, {lip,far} = track.ramp, {world} = room;
    // The tightest corner that has no ramp and no fork near it.
    const {at:bend,p:corner} = track.samples.map((p,i) => ({p,at:i*track.step})).filter(({at}) => at > 40 && at < track.length-40 && Math.abs(at-lip) > 26 && !track.inFork(at)).reduce((a,b) => Math.abs(b.p.bend) > Math.abs(a.p.bend) ? b : a);
    const way = -Math.sign(corner.bend), high = s => world.height(track,s), spot = (s,d,up) => world.spot(track,s,d,high(s)+up);
    const pose = (s,extra) => { const p = track.point(s); return {x:p.x,z:p.z,y:high(s),yaw:p.yaw,...extra}; };
    let poses = {}, who = {};
    const grid = () => { poses = {}; }, stage = () => { poses = undefined; }, alone = state => { poses = Object.fromEntries(racers.map(r => [r.id,null])); poses.cat = state; };
    const film = createFilm({text:id => t('race.film.'+id,{...keys(),name:who[id]}),wait:() => !!room.library,films:{intro:[
        ['cistern',5,spot(-34,3.5,5.6),spot(-24,1.5,3.8),spot(2,2,0),spot(8,3,.4)],
        ['crowd',4,spot(5.6,-1.3,.75),spot(4.2,-1.6,.65),spot(3.2,-5,.15),spot(2.4,-5.1,.1)],
        ['kart',4.4,spot(1.2,1.6,.5),spot(.4,-1.5,.75),spot(-3.2,0,.45),spot(-3.2,0,.45)],
        ...(race.trial ? [] : [['rivals',4.6,spot(1.6,2,.6),spot(.6,-1.7,.85),spot(-5,.4,.5),spot(-5.4,-.2,.5)]]),
        ['drift',7.5,spot(bend+9.5,.8,1.9),spot(bend+8.6,.4,1.6),spot(bend-3,0,.2),spot(bend+3,0,.3)],
        ['ramp',5,spot(far+6,-2.1,1.1),spot(far+4.5,-2,.8),spot(lip-4,0,.5),spot(far-1,0,1)],
        [race.trial ? 'line' : 'items',4.8,spot(-14.5,0,2.6),spot(-13,0,1.8),spot(3,0,.6),spot(9,0,.6)]
    ],podium:[
        ['third',3.2,[-3.3,1.15,17.9],[-1.6,1.1,18.3],[-1.75,.85,22],[-1.75,.9,22]],
        ['second',3.2,[3.4,1.4,17.9],[1.7,1.3,18.3],[1.75,1.05,22],[1.75,1.15,22]],
        ['first',5.4,[.6,1.1,18],[-.2,2.1,14.6],[0,1.4,22],[0,1.7,22]]
    ]},cues:{
        cistern() { gameSfx.heistSound('vent'); }, crowd() { gameSfx.playLaugh(); gameSfx.playRatSqueak(); }, kart() { gameSfx.playMeow(); }, rivals() { gameSfx.playLaugh(); },
        drift() { gameSfx.playSkillHit(1); }, ramp() { gameSfx.playSkillHit(3); }, line() { gameSfx.ratshotWhistle(); }, items() { gameSfx.ratshotWhistle(); },
        third() { gameSfx.fightBell(1); }, second() { gameSfx.fightBell(2); }, first() { gameSfx.fightBell(3); gameSfx.playSkillHit(4); }
    },during:{
        cistern:grid,crowd:grid,rivals:grid,line:grid,items:grid,kart:() => alone(pose(-3.2)),third:stage,second:stage,first:stage,
        /** One slow slide through the bend: white, then blue, then gold sparks. */
        drift(u) {
            const slide = u > .16 && u < .84, state = pose(bend-9+u*14,{speed:6,drift:slide ? way : 0,tier:!slide ? 0 : u > .6 ? 2 : u > .36 ? 1 : 0});
            if (slide) state.yaw -= way*.42;
            alone(state);
        },
        ramp(u) {
            const s = lip-11+u*24, end = far+2.6, air = s > lip && s < end, state = pose(s,{speed:KART.top,boost:u > .12 ? 1 : 0,air});
            if (air) { const w = (s-lip)/(end-lip); state.y = high(lip)*(1-w)+high(end)*w+1.5*w*(1-w); }
            alone(state);
        }
    }});
    return {start:film.start,stop:film.stop,skip:film.skip,frame:film.frame,names([first,second,third]) { who = {first,second,third}; },get active() { return film.active; },get poses() { return poses; }};
}
