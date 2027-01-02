import * as T from 'three';
import {createFilm} from './casinoFilm.js';
import {gameSfx} from '../systems/gameSfx.js';
import {t} from '../i18n/index.js';
import {createActor} from './kingdomActors.js';
import {loadArenaRats} from './arenaRats.js';
import {cube,drum,materials} from './kingdomKit.js';
import {portalCat} from './protectorCollar.js';
import {catStride} from './catStride.js';
import {createMemories} from './truthMemories.js';
import {createShip} from './collectorShip.js';

const {lerp} = T.MathUtils,ease = (v,a = 0,b = 1) => T.MathUtils.smoothstep(v,a,b),mix = (a,b,u) => a.map((v,i) => lerp(v,b[i],u)),{sin,cos,PI,max} = Math;
/** The King explains, and somebody comes back. Shots with their seconds. */
const SHOTS = [
    ['ask',2.6],['joke',1.9],['before',1.8],['which',2],
    ['heist',3.8],['casino',3.5],['fight',3.1],['tank',3.5],['race',3.4],['lab',4],
    ['bad',2.4],['efficient',2.3],['ban',3.1],['signal',4],['nana',3.4],['sorry',3.4],['fleet',3.8],
    ['opening',2.8],['first',3.6],['sealed',3.3],['breakfast',3],['know',2],['bowl',2.8],['silence',3],
    ['scout',2.6],['offer',2.9],['cheese',2],['unlimited',1.8],['deal',2],['eclipse',5]
];
const MEMORIES = ['heist','casino','fight','tank','race','lab','signal','nana','fleet'],order = id => SHOTS.findIndex(([s]) => s === id),TWO = order('opening'),X = 160;
/**
 * Camera in the hall: eye from and to, aim from and to. The two of them sit on the edge at z = 0 and the hall is behind them.
 * Afterwards the King stands on the carpet and somebody comes towards him from the portal.
 */
const VIEWS = {
    ask:[[-.35,.74,1.5],[-.2,.7,1.2],[.42,.52,-.5],[.42,.55,-.5]],joke:[[-.05,.36,.5],[-.12,.34,.36],[-.6,.25,-.62],[-.6,.26,-.62]],
    before:[[-1.5,.42,-.05],[-1.42,.44,.05],[.3,.46,-.5],[.35,.5,-.5]],which:[[.05,.8,3],[0,.72,2.7],[-.05,.36,-.6],[-.05,.36,-.6]],
    bad:[[-.2,.32,.4],[-.3,.29,.14],[-.6,.24,-.62],[-.6,.25,-.62]],efficient:[[1.45,.5,.75],[1.35,.52,.6],[.4,.52,-.5],[.3,.5,-.5]],
    ban:[[-.7,.95,1.7],[-.35,.8,1.45],[.42,.5,-.5],[.42,.52,-.5]],sorry:[[-1.15,.4,-.95],[-1.05,.42,-.85],[.42,.5,-.5],[.42,.52,-.5]],
    opening:[[-.05,.56,1.9],[-.05,.6,1.5],[-.05,.5,-1],[-.05,.7,-4]],first:[[2.3,.6,-3.9],[2.1,.52,-3.1],[-.1,.4,-3.5],[.05,.4,-2.1]],
    sealed:[[.36,.36,-1.75],[.26,.32,-1.95],[-.05,.26,-2.75],[-.05,.27,-2.75]],breakfast:[[-.55,.42,-2.85],[-.45,.44,-2.6],[.3,.56,-1.35],[.3,.6,-1.35]],
    know:[[.22,.27,-2.05],[.16,.25,-2.18],[-.05,.25,-2.75],[-.05,.23,-2.75]],bowl:[[.75,.2,-2.5],[.62,.17,-2.4],[.08,.16,-1.98],[0,.12,-2.05]],
    silence:[[-1.9,.42,-1.9],[-2.3,.55,-1.75],[.1,.34,-2],[.1,.36,-2]],scout:[[-.28,.5,.1],[-.24,.42,-.25],[-.12,.55,-6],[.1,.34,-4]],
    offer:[[-.75,.4,-.5],[-.66,.42,-.55],[.3,.55,-1.4],[.3,.58,-1.4]],cheese:[[-.12,.33,-.75],[-.2,.31,-.9],[-.72,.23,-1.45],[-.72,.24,-1.45]],
    unlimited:[[-.3,.5,-.45],[-.22,.52,-.55],[.3,.58,-1.4],[.3,.6,-1.4]],deal:[[-.2,.26,.75],[-.2,.34,1.25],[-.1,.34,-1.6],[-.1,.38,-1.6]]
};

export function createTruth({room,last,camera,player,yard,site,story,saga,blue,gate}) {
    const M = materials(),recall = createMemories(player),stage = new T.Group(),ship = createShip(); stage.position.set(X,0,0); stage.visible = ship.root.visible = false; room.scene.add(stage); yard.add(ship.root);
    // Shares the clock of the real gate. The hall gets no light of its own for it, or every material would be built again.
    const portal = blue.clone(); portal.position.set(-.05,.03,-5.6); portal.rotation.set(0,0,0); portal.scale.setScalar(.74); stage.add(portal);
    const bowl = new T.Group(); { const cup = new T.Mesh(new T.LatheGeometry([[0,.012],[.12,.012],[.15,.03],[.19,.1],[.2,.1],[.165,.02],[.13,0],[0,0]].map(([r,y]) => new T.Vector2(r,y)),36),M.gold),milk = new T.Mesh(drum,M.cream),dent = new T.Mesh(cube,M.iron); cup.material.side = T.DoubleSide; milk.position.y = .05; milk.scale.set(.32,.01,.32); dent.position.set(.175,.075,.03); dent.scale.set(.02,.035,.05); bowl.add(cup,milk,dent); bowl.scale.setScalar(.9); } stage.add(bowl);
    const guest = new T.Group(); stage.add(guest); const flakes = new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(Array.from({length:150},(_,i) => [sin(i*7.3)*2.4,(i*.618%1)*3.4,-1-cos(i*3.1)*5]).flat(),3)),new T.PointsMaterial({color:0xcdb89a,size:.035,transparent:true,opacity:.8})); stage.add(flakes);
    let visitor = null,own = null,scout = null,branch = 'footage',scene = null,time = 0,bright = 0;
    const ready = Promise.all([recall.ready,loadArenaRats().then(lib => { scout = createActor(lib,'runner'); stage.add(scout.root); scout.root.scale.multiplyScalar(1.1); }),
        portalCat(player.catModelId === 'blue' ? 'white' : 'blue').then(m => { guest.add(m); visitor = catStride(m); }).catch(() => { guest.add(player.catModel.clone(true)); })]);
    const silent = ['opening','silence','eclipse'],films = {},eye = new T.Vector3(),aim = new T.Vector3(),rows = SHOTS.map(([id,s]) => [id,s,[0,0,0],[0,0,0],[0,0,0],[0,0,0]]); films.full = rows; films.reunion = rows.slice(TWO);
    const film = createFilm({films,text:id => silent.includes(id) ? '' : t('five.'+(id === 'signal' ? branch : id)),cues:{
        joke() { gameSfx.playMeow(); },heist() { gameSfx.playTeleport(); },casino() { gameSfx.playLand(); },fight() { gameSfx.playPounceLand(); },tank() { gameSfx.heistSound('groundHit'); },race() { gameSfx.playRatSqueak(); },lab() { gameSfx.heistSound('door'); },signal() { gameSfx.harvesterCue('emp'); if(branch==='together')gameSfx.alienVoice('signal'); },nana() { gameSfx.playUfoEnter(); gameSfx.alienVoice('nana'); },fleet() { gameSfx.harvesterCue('scan'); },
        opening() { story.reach('truth'); gameSfx.playTeleport(); },bowl() { gameSfx.playSkillHit(1); },scout() { gameSfx.heistSound('groundHit'); gameSfx.ratshotWhistle(); },deal() { gameSfx.playMeow(); },eclipse() { gameSfx.harvesterCue('arrival'); }
    },during:Object.fromEntries(SHOTS.map(([id]) => [id,(u,dt,clock) => pose(id,u,dt,clock ?? 0)]))});

    function pose(id,u,dt,clock) {
        const n = order(id); stage.visible = n >= TWO && id !== 'eclipse'; ship.root.visible = id === 'eclipse';
        if (id === 'eclipse') {
            // The whole ship slides in front of the moon, and the yard goes dark.
            scene = yard; const p = site(); ship.draw(time,{x:p.x*.3,y:40,z:lerp(-104,-22,ease(clock,0,4.6)),on:.25+.75*ease(clock,1,3.4)}); camera.position.set(p.x*.62,p.y+1.6,p.z*.62); camera.lookAt(p.x*.4,p.y+lerp(9,17,ease(clock,.2,4)),p.z*.62-26); return;
        }
        if (MEMORIES.includes(id)) { scene = recall.scene; recall.show(id,u,dt,time,camera,branch === 'together'); return; }
        scene = room.scene; last.tableau(dt,time); const king = room.cast.king,cat = player.container; own?.rest();
        if (n < TWO) { king?.play(['ban','ask','sorry'].includes(id) ? 'talk' : 'sit'); if (king) king.root.rotation.y = ['efficient','sorry','before','ask'].includes(id) ? -.95 : -.25; cat.rotation.set(0,['joke','which','bad','before','sorry'].includes(id) ? .95 : .3,0); light(['joke','bad'].includes(id) ? [-.1,.95,.5] : [-.5,1.35,1],7); }
        else second(id,u,dt,clock,king,cat);
        const [a,b,c,d] = VIEWS[id],v = .6*u+.4*ease(u),e = mix(a,b,v),f = mix(c,d,v),wide = max(1,1.3/camera.aspect),jolt = id === 'scout' ? .035*max(0,1-clock/1.4) : 0; camera.position.set(...e.map((q,i) => f[i]+(q-f[i])*wide+(i ? 0 : X))); camera.position.y += .006*sin(time*2)+jolt*sin(time*44); camera.lookAt(X+f[0],f[1],f[2]);
    }
    const light = (p,power) => { room.glow.position.set(X+p[0],p[1],p[2]); room.glow.intensity = power; };
    /** From the portal on. Everybody has a mark on the carpet. */
    function second(id,u,dt,clock,king,cat) {
        const n = order(id),open = id === 'opening'; portal.visible = n <= order('first'); if (portal.visible) gate.update(time,open ? ease(clock,.15,.9) : 1-ease(clock,1.6,2.8)); gate.light.intensity = 0;
        // They hear it, and look round.
        const round = open ? ease(clock,.7,1.3) : 1,up = n > TWO; cat.position.set(X-.62-.1*(up ? 1 : 0),.02,up ? -1.45 : -.62); cat.rotation.set(0,up ? id === 'cheese' || id === 'deal' || id === 'offer' ? .95 : PI*.86 : lerp(.12,PI*.86,round),0);
        if (king) { king.root.position.set(X+(up ? .32 : .45),.02,up ? -1.35 : -.5); const face = ['offer','unlimited','deal'].includes(id) ? -PI*.45 : id === 'scout' ? PI*.98 : -PI*.93; king.root.rotation.set(0,up ? face : lerp(-.15,-PI*.9,round),0,'YXZ'); king.play({opening:'sit',first:'gasp',breakfast:'talk',bowl:'offer',silence:'listen',scout:'gasp',offer:'talk',unlimited:'offer',deal:'salute'}[id] ?? 'listen'); king.update(dt,time); }
        const walk = open ? ease(clock,1.1,2.8)*.35 : id === 'first' ? .35+.65*ease(clock,0,2.7) : 1,eat = id === 'silence' ? ease(clock,.6,1.5) : n > order('silence') ? 1 : 0; guest.visible = !open || clock > 1; guest.position.set(-.05,.02,lerp(-5.5,-2.75,walk)+.3*eat); guest.rotation.set(id === 'know' ? .1 : .13*(id === 'silence' ? eat : 0),n > order('silence') ? .3 : .12,0); if (walk < 1) { visitor && (visitor.phase = (visitor.phase ?? 0)+dt*7); visitor?.step(visitor.phase,1); } else visitor?.step(id === 'silence' && eat < 1 ? eat*6 : 0,eat > 0 && eat < 1 && id === 'silence' ? .6 : 0);
        const give = id === 'bowl' ? ease(clock,.2,1) : 1; bowl.visible = n >= order('bowl'); bowl.position.set(lerp(.2,0,give),lerp(.3,.02,give*give),lerp(-1.6,-2.02,give));
        const alarm = n >= order('scout'); flakes.visible = alarm; if (alarm) { const p = flakes.geometry.attributes.position; for (let i = 0;i < p.count;i++) { let y = p.getY(i)-dt*(1.2+i%5*.3); if (y < 0) y += 3.4; p.setY(i,y); } p.needsUpdate = true; }
        if (scout) { scout.root.visible = alarm; const run = id === 'scout' ? ease(clock,0,1.7) : 1; scout.root.position.set(lerp(0,-.85,run),0,lerp(-10,-3.3,run)); scout.root.rotation.y = lerp(0,.35,run); scout.play(run < 1 ? 'trot' : id === 'scout' ? 'talk' : 'listen'); if (alarm) scout.update(dt,time); }
        light(open ? [-.05,.9,-4.4] : ['sealed','know'].includes(id) ? [.5,.9,-1.9] : id === 'bowl' ? [.7,.8,-1.7] : id === 'cheese' ? [-.1,.9,-.8] : id === 'scout' ? [0,1.7,-3.4] : [-.8,1.5,-1.9+(id === 'deal' ? 1.9 : 0)],open ? 9 : 6);
    }
    function clean() { gameSfx.alienVoice(false); stage.visible = ship.root.visible = false; room.glow.intensity = bright; recall.end(); own?.rest(); own = null; visitor?.rest(); last.rested(); }
    return {
        film,ready,get scene() { return scene; },
        start(done,replay = false) { branch = story.branch(saga()); time = 0; scene = room.scene; bright = room.glow.intensity; recall.begin(); own = catStride(player.catModel); film.start(!replay && story.has('truth') ? 'reunion' : 'full',() => { clean(); done(); }); },
        frame(dt) { time += dt; const before = film.shot; film.frame(dt,eye,aim,camera.aspect); if (film.active && before !== film.shot) pose(film.shot,0,0,0); },
        stop() { if (film.active) { film.stop(); clean(); } }
    };
}
