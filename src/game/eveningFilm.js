import * as T from 'three';
import {t} from '../i18n/index.js';
import {gameSfx} from '../systems/gameSfx.js';
import {portalCat} from './protectorCollar.js';
import {createFilm} from './casinoFilm.js';

// The whole city sits down at the fountain before the fleet arrives. The King says thank you in his own way, and the seat
// next to the old statue is taken again. He wears no crown: that one lies under the palace.

const {smoothstep} = T.MathUtils,{sin,cos,PI,max} = Math;
/** Shots: name, seconds, camera from and to, target from and to. */
const SHOTS = [
    ['call',3.4,[5.6,4.4,11.4],[2.6,2.5,9.6],[0,1.4,1],[0,1,3]],['tonight',2.8,[.95,1.1,5.7],[.65,1.08,5.2],[0,1.02,3.2],[0,1.02,3.2]],
    ['mended',4,[1.95,1.5,3.2],[1.6,1.45,3.05],[-.5,.25,5.2],[-.45,.25,5.4]],['welcome',1.9,[-.12,.42,4.05],[-.2,.4,4.2],[-.55,.28,5],[-.55,.28,5]],
    ['broke',2.3,[.5,1.2,4.5],[.42,1.18,4.35],[0,1.08,3.2],[0,1.08,3.2]],['seat',3.8,[1.75,2,5.4],[1.15,2.45,3.9],[.1,2.1,1],[.25,2.5,1]],
    ['half',3.7,[-1.05,1.25,4.5],[-.9,1.3,4.3],[.05,1.3,2.7],[.05,1.35,2.7]],['cheese',2.2,[.95,2.62,2.55],[.85,2.6,2.4],[.35,2.48,1],[.35,2.48,1]],['under',2,[.45,1.2,4.4],[.38,1.18,4.25],[0,1.1,3.2],[0,1.1,3.2]],
    ['pup',2.7,[.95,.5,3.9],[.75,.46,4],[-.2,.26,5.05],[-.2,.26,5.05]],['never',2.2,[-.1,.4,4],[-.2,.38,4.15],[-.55,.27,5],[-.55,.27,5]],['bell',4,[0,.55,9.2],[0,.9,8.4],[0,1.4,1],[0,8,-12]]
];
const SPEAKS = {tonight:1,mended:1,broke:1,seat:1,half:1,under:1};

export function createEveningFilm({city,player}) {
    const {scene} = city,cat = player.container,guest = new T.Group(),films = {evening:SHOTS}; guest.visible = false; guest.position.set(.36,2.2,1.02); scene.add(guest);
    const ready = portalCat(player.catModelId === 'blue' ? 'white' : 'blue').then(m => { guest.add(m); }).catch(() => {});
    let time = 0,shake = 0,seats = [],cue = '';
    const film = createFilm({films,text:id => t('eve.f.'+id),cues:{
        call() { gameSfx.fightBell(1); },welcome() { gameSfx.playMeow(); },never() { gameSfx.playMeow(); },pup() { gameSfx.playRatSqueak(); },bell() { gameSfx.fightBell(3); shake = .09; gameSfx.harvesterCue('arrival'); }
    }});
    /** Half a circle in front of the fountain. Whoever keeps a stall or a door stays there. */
    function gather() {
        seats = city.people.filter(p => !p.shop && p.role !== 'sentinel').map(p => ({p,was:{x:p.x,z:p.z,yaw:p.yaw,task:p.task,walking:p.walking,look:p.look,speaking:p.speaking,away:p.away,index:p.index}}));
        const child = seats.findIndex(s => s.p.role === 'child'); if (child > 0) seats.unshift(...seats.splice(child,1));
        seats.forEach(({p},i) => {
            // The first one is the pup that sits next to the cat.
            const row = i < 1 ? 0 : i < 9 ? 1 : i < 19 ? 2 : 3,n = [1,8,10,14][row],k = row ? i-[0,1,9,19][row] : 0,a = row ? ((k+.5)/n-.5)*2.3 : 0,r = [0,3.2,4.1,5][row];
            p.x = row ? sin(a)*r : .02; p.z = row ? 3+cos(a)*r : 5.05; p.yaw = Math.atan2(-p.x,3.1-p.z); p.walking = false; p.away = false; p.task = 'inspect'; p.look = null; p.speaking = false;
        });
    }
    function pose(dt) {
        const id = film.shot,king = city.cast.king; if (id !== cue) cue = id;
        cat.position.set(-.55,0,5); cat.rotation.set(id === 'bell' ? -.25 : 0,PI+(id === 'pup' || id === 'never' ? -.9 : .12),0); guest.visible = true; guest.rotation.set(id === 'cheese' ? .12 : 0,id === 'bell' ? PI*.9 : -.12+.05*sin(time),0);
        if (king) { king.root.visible = true; if (king.crown) king.crown.visible = false; king.root.position.set(0,.62,3.2); king.root.rotation.set(0,id === 'half' ? -2.7 : id === 'under' ? .4 : id === 'broke' ? -.35 : .1*sin(time*.8),0); king.play(id === 'bell' ? 'gasp' : SPEAKS[id] ? 'talk' : 'listen'); if (dt > 0) king.update(dt,time); }
        for (const [i,{p}] of seats.entries()) { p.look = id === 'bell' ? {x:0,z:-20} : id === 'welcome' || id === 'broke' ? cat.position : {x:0,z:3.2}; p.speaking = i === 0 && id === 'pup'; p.startled = id === 'bell' ? 1 : 0; if (i === 0) p.yaw = id === 'pup' || id === 'never' ? -PI/2 : PI; }
    }
    function clean() { guest.visible = false; const king = city.cast.king; if (king) { king.root.visible = false; if (king.crown) king.crown.visible = true; } for (const {p,was} of seats) Object.assign(p,was,{startled:0}); seats = []; cat.rotation.set(0,PI,0); }
    return {
        film,ready,
        start(done) { time = shake = 0; gather(); film.start('evening',() => { clean(); done(); }); pose(0); },
        frame(dt,eye,aim,camera) { time += dt; film.frame(dt,eye,aim,camera.aspect); if (!film.active) return false; pose(dt); shake = max(0,shake-dt*.02); if (film.shot === 'bell') { eye.x += shake*.6*sin(time*51); eye.y += shake*.6*sin(time*63); } camera.position.copy(eye); camera.lookAt(aim); return true; },
        stop() { if (film.active) { film.stop(); clean(); } }
    };
}
