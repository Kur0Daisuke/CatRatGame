import * as T from 'three';
import {t} from '../i18n/index.js';
import {gameSfx} from '../systems/gameSfx.js';
import {BAR} from './casinoLayout.js';

const {lerp,smoothstep} = T.MathUtils;
/** Shots: name, seconds, camera from and to, target from and to. Every shot with words has a line in the subtitles. */
const FILMS = {
    intro:[
        ['sign',4,[1.4,2,-1.4],[0,2.2,-2.2],[-.2,2.6,-6.8],[0,2.62,-6.8]],
        ['door',4,[-.5,.62,4.5],[-.2,.6,4.8],[1.2,.5,6.4],[1.35,.5,6.4]],
        ['chips',3.6,[-.75,.5,4.35],[-.45,.45,4.55],[0,.42,5.7],[0,.4,5.7]],
        ['welcome',3.4,[-.7,.85,3.6],[-.5,.95,3.3],[.55,.35,6.2],[.5,.32,6.2]],
        ['cards',4.6,[-1.7,1.5,.35],[1.1,1.25,.45],[-.2,.62,-2],[.1,.72,-2.2]],
        ['cheat',4.4,[-3.95,1.05,3.55],[-3.35,1,3.3],[-3.5,.72,1.5],[-3.5,.78,1]],
        ['bar',4.2,[-5.2,1.25,-1.9],[-5.6,1.3,-2.7],[-7,1.15,BAR.z-.3],[-7.4,1.15,BAR.z-.6]],
        ['slick',4,[5.5,.8,4.75],[5.8,.85,5],[7.1,.62,6.35],[7.15,.68,6.4]],
        ['snap',3.8,[-3.3,1.3,-3.9],[-3.7,1.25,-4.3],[-4.45,.62,-5.8],[-4.45,.7,-6.2]],
        ['don',5,[4.1,.95,-2.6],[4.8,1.1,-3.3],[5.5,.85,-5.6],[5.5,.95,-5.8]]
    ],
    security:[
        ['fish',3.2,[.75,.55,3.9],[.55,.5,4.05],[0,.42,5.1],[0,.42,5.1]],
        ['no',2.4,[-.4,.9,4],[-.2,.95,4.1],[1.4,.7,6.4],[1.4,.72,6.4]],
        ['exposure',3.2,[.7,.5,4],[.6,.48,4.1],[0,.42,5.1],[0,.42,5.1]],
        ['out',3,[.1,1.1,2.9],[0,1.2,2.5],[0,.65,6.2],[0,.6,6.2]]
    ]
};

/** Opening and closing film of the Lucky Whisker, in the letterbox that every minigame uses. */
export function createCasinoFilm({cast,room}) {
    const subtitle = document.querySelector('.heist-subtitle'), skip = document.createElement('button');
    skip.type = 'button'; skip.className = 'heist-skip'; skip.hidden = true; skip.onclick = () => finish();
    document.body.append(skip);
    let name = '', shot = -1, time = 0, done = null;
    const CUES = {
        door() { cast.act('bouncer','proud',3); gameSfx.playRatSqueak(); }, chips() { gameSfx.playMeow(); },
        welcome() { cast.act('bouncer','bow',2.6); cast.act('bouncer2','bow',2.6); gameSfx.playRatSqueak(); },
        cards() { cast.act('poker-1','proud',4.6); cast.act('poker-0','nervous',4.6); cast.act('poker-dealer','deal',4.6); },
        cheat() { cast.act('cups-dealer','sneak',4.4); gameSfx.playRatSqueak(); }, bar() { cast.act('barkeep','wipe',4.2); },
        slick() { cast.act('slick','bow',1.4); gameSfx.playRatSqueak(); }, snap() { cast.act('snap-dealer','proud',4); gameSfx.playRatSqueak(); }, don() { cast.act('don-dealer','proud',5); room.cheer(1); },
        no() { cast.act('bouncer','proud',2.4); gameSfx.playRatSqueak(); }, exposure() { gameSfx.playMeow(); }, out() { cast.act('bouncer','tense',3); cast.act('bouncer2','tense',3); gameSfx.heistSound('door'); }
    };
    function next() {
        time = 0;
        if (++shot >= FILMS[name].length) return finish();
        const [id] = FILMS[name][shot];
        subtitle.textContent = t('lw.film.'+id); CUES[id]?.();
    }
    function clear() {
        if (!name) return false;
        name = ''; shot = -1; skip.hidden = true; subtitle.textContent = ''; document.body.classList.remove('heist-film');
        return true;
    }
    function finish() { const last = name; if (clear()) done(last); }
    return {
        get active() { return !!name; },
        start(which, onDone) { clear(); name = which; shot = -1; done = onDone; document.body.classList.add('heist-film'); skip.textContent = t('heist.skip'); skip.hidden = false; next(); },
        stop:clear,skip:finish,
        /** Moves the camera. True on the first frame of a shot, which has to cut and not glide. */
        frame(dt, eye, aim, aspect) {
            const cut = time === 0; time += dt;
            const [,seconds,a,b,c,d] = FILMS[name][shot], u = smoothstep(time/seconds,0,1), wide = Math.max(1,1.3/aspect);
            aim.set(lerp(c[0],d[0],u),lerp(c[1],d[1],u),lerp(c[2],d[2],u));
            eye.set(lerp(a[0],b[0],u),lerp(a[1],b[1],u),lerp(a[2],b[2],u)).sub(aim).multiplyScalar(wide).add(aim);
            // The sign holds the curtain until the bouncer has loaded, for eight seconds at most.
            if (time >= seconds && (shot || time > 12 || cast.get('bouncer').model)) next();
            return cut;
        }
    };
}
