import {t} from '../i18n/index.js';
import {gameSfx} from '../systems/gameSfx.js';
import {createFilm} from './casinoFilm.js';

const FILMS = {
    // The crack is at x 1 in the near wall, z 9. The gun lies on a crate beside it.
    intro:[
        ['drill',3.3,[-4.4,2.1,6],[-2.9,1.6,4.7],[.2,.5,-3.4],[.2,.45,-5]],
        ['crack',3.5,[.35,.62,6.35],[.62,.44,6.9],[1,.5,9],[1,.38,8.7]],
        ['speak',3.1,[1.75,.4,6.75],[1.5,.4,6.95],[1,.36,8.2],[1,.38,8.2]],
        ['stop',2.7,[1.3,.72,3.5],[.5,.6,3],[-1.4,.42,.6],[-1.9,.45,.75]],
        ['personal',3.5,[.4,.6,6.5],[1.15,.42,6.75],[1.75,.36,8.1],[1.62,.38,7.9]],
        ['go',1.6,[.9,.5,7.7],[0,1.7,9.1],[0,.42,4.4],[0,.35,4.2]]
    ],
    challenge:[
        ['ringside',2.3,[-5.7,2.4,4.5],[-3.3,2.1,2.7],[0,.2,-2],[0,.75,-3.8]],
        ['iron',3.1,[1.7,1.1,-1.25],[.55,.87,-1.72],[0,.8,-4],[0,.95,-4]],
        ['bell',2.3,[1.2,.67,7.9],[0,1.96,8.6],[0,.42,6],[0,.6,2.3]]
    ],
    omen:[
        ['sigil',2.4,[2.5,1.35,-.5],[1.6,1.25,-.9],[4.9,.6,-3.6],[4.2,.6,-3.7]],
        ['hood',3.1,[1.5,1.05,-1.35],[.6,.85,-1.75],[0,.72,-4],[0,.88,-4]],
        ['chant',2.3,[1.2,.67,7.9],[0,1.96,8.6],[0,.42,6],[0,.6,2.3]]
    ],
    arrival:[
        ['relay',2.4,[-2.9,1.5,.6],[-2.5,1.3,.1],[-5.5,.7,-1.8],[-5.2,.7,-2]],
        ['visitor',3.1,[1.5,1.05,-1.9],[.6,.85,-2.1],[0,.72,-4],[0,.9,-4]],
        ['phone',2.3,[1.2,.67,7.9],[0,1.96,8.6],[0,.42,6],[0,.6,2.3]]
    ],
    rematch:[
        ['protest',2.8,[2.25,1.1,2.3],[1.75,.9,2.15],[0,.68,0],[0,.6,0]],
        ['prize',3.2,[2.3,.76,3.55],[1.8,.65,3.2],[0,.53,1.3],[0,.41,1.87]]
    ],
    ending:[
        ['crew',5.9,[3.6,1.5,4.2],[4.1,1.3,3.6],[0,.8,0],[-.5,.6,0]],
        ['hat',4.4,[2,.95,4.7],[1.7,.85,4.3],[.2,.45,1.6],[.3,.45,1.6]]
    ]
};

const LINES = {champion:'iron',summoner:'hex',alien:'visitor'};

/** Opening: a squad at target practice, and a cat that squeezes in behind them, says so, and picks up a gun. Closing: everyone who fits in a sardine tin. */
export function createRatshotFilm({game,room,player}) {
    const cat = player.container.position, squad = [];
    let armed = false, loaded = false, hatTaken = false;
    /** Put the cat down with a turn and a nod. */
    const put = (x,z,yaw,nod = 0) => { cat.set(x,0,z); player.headingYaw = yaw; player.container.rotation.set(nod,yaw,0,'YXZ'); player.container.visible = true; };
    function drill(time) {
        squad.forEach((s,i) => {
            const a = s.actor; a.root.visible = true; a.root.position.set(s.x,0,s.z); a.root.rotation.y = 0; a.root.scale.setScalar(1);
            const beat = (time*1.25+i*.19)%1; a.rat.pose(i === 3 ? 'speech' : 'crouch',time+i,1/60,1); a.body.position.z = i !== 3 ? .07*Math.max(0,1-beat*7) : 0;
            if (i !== 3 && s.beat > beat) { room.spray({x:s.x+s.off,z:-8},2,0xc99a63,1.2,.5); if (i%2) gameSfx.playBubblePop(); }
            s.beat = beat;
        });
    }
    /** The whole squad turns round, one after the other. */
    function stare(time) {
        squad.forEach((s,i) => { const a = s.actor, u = Math.min(1,Math.max(0,(time-.1-i*.09)/.22)); a.root.visible = true; a.root.position.set(s.x,u > 0 && u < 1 ? .12*Math.sin(u*Math.PI) : 0,s.z); a.root.rotation.y = Math.PI*u; a.body.position.z = 0; a.rat.pose(i === 3 ? 'speech' : 'tense',time+i,1/60,1); a.alert.visible = u >= 1 && time < 1.6; a.alert.position.set(s.x,1.02,s.z); });
    }
    /** Head first, then a wriggle, then all of the cat at once. */
    function squeeze(time) {
        const {scale} = player.container; if (time < .7) { player.container.visible = false; if (Math.random() < .3) room.spray({x:1+(Math.random()-.5)*.5,z:8.8},1,0x9a6a48,.7,.8*Math.random()+.2); return; }
        const slow = Math.min(1,(time-.7)/1.5), free = Math.min(1,Math.max(0,(time-2.2)/.3)), thin = .5+.06*Math.sin(time*19)*(1-free);
        put(1+.03*Math.sin(time*13)*(1-free),9.75-slow*.8-free*.75,Math.PI+.09*Math.sin(time*11)*(1-free)); cat.y = .28*Math.sin(free*Math.PI);
        const wobble = time > 2.5 ? .16*Math.exp(-(time-2.5)*7)*Math.cos((time-2.5)*22) : 0;
        scale.set(size*(thin+(1-thin)*free+wobble),size*(1.12-.12*free-wobble),size);
        if (free > 0 && !popped) { popped = true; gameSfx.playBubblePop(); room.spray({x:1,z:8.5},16,0xa8744c,2.4,.4); for (let i=0;i<4;i++) room.smoke(.7+i*.2,.3,8.6,0xc2a88c,.7,.7); }
    }
    const size = player.container.scale.x; let popped = false;
    function dismiss() { for (const s of squad) { s.actor.busy = null; s.actor.root.visible = s.actor.alert.visible = false; s.actor.body.position.z = 0; } squad.length = 0; }
    const film = createFilm({
        films:FILMS,wait:() => !!room.library,text:id => ({iron:t('iron.taunt'),bell:t('iron.answer'),hood:t('hex.taunt'),chant:t('hex.answer'),visitor:t('visitor.taunt'),phone:t('visitor.answer'),protest:game.boss ? t(LINES[game.boss.kind]+'.protest') : '',prize:game.boss ? t(LINES[game.boss.kind]+'.retort') : '',drill:t('ratshot.film.drill'),speak:t('ratshot.film.cheese'),stop:t('ratshot.film.stop'),personal:t('ratshot.film.personal'),hat:t('ratshot.film.hat')})[id] ?? '',
        cues:{
            ringside(){ gameSfx.fightBell(); },iron(){gameSfx.playRatSqueak();},
            bell(){gameSfx.playMeow();},protest(){gameSfx.playRatSqueak();},
            prize(){gameSfx.playMeow();game.boss.stripped=true;room.award(game.boss.kind);},
            sigil(){Object.assign(game.nodes[0],{live:true,hp:game.nodes[0].full,t:3});gameSfx.heistSound('teleport');},hood(){gameSfx.playLaugh();},chant(){gameSfx.playMeow();},
            relay(){for(const n of game.nodes)n.live=true;gameSfx.heistCountdown(3);},visitor(){gameSfx.heistSound('teleport');},phone(){gameSfx.playMeow();},
            crack() { gameSfx.woodCreak(); popped = false; }, speak() { player.container.scale.setScalar(size); gameSfx.playMeow(); }, stop() { gameSfx.playLaugh(); gameSfx.playRatSqueak(); }, personal() { armed = loaded = false; },
            crew() { gameSfx.heistSound('door'); }, hat() { gameSfx.playRatSqueak(); }
        },
        during:{
            ringside(){put(0,game.start.z,Math.PI);},
            sigil(u){put(0,game.start.z,Math.PI);game.nodes[0].t=3*(1-u*.7);game.boss.state='cast';game.boss.yaw=.9;},hood(u){game.boss.yaw=.9*(1-Math.min(1,u*2.5))+.25;},chant(){put(0,game.start.z,Math.PI);},
            relay(){put(0,game.start.z,Math.PI);game.boss.yaw=-1;},visitor(u){game.boss.state='beam';game.boss.yaw=-1+1.3*Math.min(1,u*2.5);},phone(){put(0,game.start.z,Math.PI);},
            iron(u){game.champion.swing=u>.4&&u<.65?.2:0;game.champion.combo=1;},
            bell(){put(0,game.start.z,Math.PI);},
            protest(){put(-1.35,1.35,2.45);},
            prize(u){
                const k=Math.min(1,u*2.4), walk=Math.max(0,(u-.45)/.55);
                put(-1.35+1.35*k,1.35+.69*walk,2.45-2.15*k,.12*Math.sin(u*Math.PI));
                cat.y=.31*Math.sin(Math.PI*k);
                // The belt goes around the neck, everything else on the head.
                const belt=!!game.champion;
                room.trophy.scale.setScalar(belt?1-.61*k:.5-.2*k);
                room.trophy.position.set(cat.x*k,belt?.54+.23*Math.sin(k*Math.PI)-.29*k:.8+.23*Math.sin(k*Math.PI)-.4*k,cat.z*k+(belt?.14:.12)*k);
                room.trophy.rotation.y=belt?Math.PI:player.headingYaw*k;
            },
            drill(u,dt,time) { gather(); room.resting = true; player.container.visible = false; drill(time); }, crack(u,dt,time) { gather(); drill(time); squeeze(time); },
            speak(u,dt,time) { drill(time+2); put(1,8.2,Math.PI-.35*Math.min(1,time*3),.05*Math.sin(time*6)*(u < .7 ? 1 : 0)); },
            stop(u,dt,time) { put(1,8.2,Math.PI); stare(time); },
// Two steps to the crate, up on the hind legs, and the gun comes down into the paws.
            personal(u,dt,time) {
                stare(9); const ease = (from,len) => { const k = Math.min(1,Math.max(0,(time-from)/len)); return k*k*(3-2*k); };
                const walk = ease(0,.8), reach = ease(.85,.3)-ease(1.45,.35), take = ease(1.1,.5), turn = ease(1.65,.45), caught = Math.max(0,time-1.6);
                put(1+.62*walk,8.2-.05*walk,Math.PI-1.95*walk*(1-turn)+.25*turn,-.42*reach+(caught ? .12*Math.exp(-caught*6)*Math.sin(caught*18) : 0)); cat.y = .05*Math.abs(Math.sin(walk*Math.PI*3))+.05*reach;
                if (take > 0) { room.arm = true; room.resting = false; room.grab = take; }
                if (take > 0 && !armed) { armed = true; gameSfx.woodCreak(); }
                if (take >= 1 && !loaded) { loaded = true; gameSfx.heistSound('obstacleHit'); }
            },
            go(u,dt,time) { room.grab = 1; put(0,game.start.z,Math.PI); stare(9); },
            crew(u,dt,time) { crew(time,dt); }, hat(u,dt,time) { fetch(time,dt); }
        }
    });
    function gather() {
        if (squad.length || !room.library) return;
        for (const [i,[x,z]] of [[-3.4,-1.6],[-.6,-1.6],[2.2,-1.6],[-2.1,.75],[.8,.4],[3.4,.4]].entries()) {
            const actor = room.actors.find(a => !a.busy && a.kind === (i === 3 ? 'officer' : 'recruit')); if (!actor) break; actor.busy = squad; actor.gear.flag.visible = false; squad.push({actor,x,z,off:.2*(i%3-1),beat:0});
        }
    }
    /** Six rats leave the tin, each bigger than the last. */
    function crew(time,dt) {
        const {x,z} = game.tank; game.tank.hatch = 1; room.filming = true; if (room.driver) room.driver.root.visible = false; put(x-2.6,z+1.4,1.9);
        room.crew.forEach((c,i) => {
            const at = time-.35-i*.82, jump = Math.min(1,Math.max(0,at/.55)); c.root.visible = at > 0 && at < 3.2; if (at <= 0) return;
            const run = Math.max(0,at-.55)*3.4, side = 1.7+run; c.root.position.set(x+(at < .55 ? jump*1.7 : side),at < .55 ? 1.05*(1-jump)+1.6*jump*(1-jump) : 0,z+jump*.9+run*.35); c.root.rotation.y = -Math.PI/2-.33; c.rat.pose(at < .55 ? 'lunge' : 'charge',time+i,dt);
            if (at-dt <= 0) { gameSfx.playBubblePop(); room.spray({x,z},4,0xe9e0c8,1.6,1.1); }
        });
    }
    function fetch(time,dt) {
        const c = room.crew[5]; if (!c) return; const {x,z} = game.tank, hx = x+.1, hz = z+1.75, cap = room.cap; put(x-1.3,z+2.2,1.7);
        for (const o of room.crew) o.root.visible = o === c;
        const come = Math.min(1,time/1.5), go = Math.max(0,time-2.7); c.root.position.set(hx+.5+3.6*(1-come)+go*3.6,0,hz); c.root.rotation.y = go > 0 ? -Math.PI/2 : Math.PI/2; c.rat.pose(go > 0 || come < 1 ? 'charge' : time < 2.1 ? 'crouch' : 'speech',time,dt);
        if (cap) { cap.visible = true; if (time < 2.1) { cap.position.set(hx,.02,hz); cap.rotation.y = .6; } else { if (!hatTaken) { hatTaken = true; gameSfx.playBubblePop(); } c.root.updateMatrixWorld(true); c.rat.bones.head.getWorldPosition(cap.position); cap.position.y += .17; cap.position.x += go > 0 ? .16 : -.16; cap.rotation.y = c.root.rotation.y; } }
    }
    return {get active() { return film.active; },
        intro(done) { armed = false; room.arm = false; film.start('intro',() => { settle(); dismiss(); done(); }); },
        challenge(done) {
            room.arm=false;
            const {boss}=game;
            film.start({champion:'challenge',summoner:'omen',alien:'arrival'}[boss.kind],()=>{
                Object.assign(boss,{swing:0,state:'move',yaw:0});
                for(const n of game.nodes)n.live=false;
                room.arm=true;gameSfx.fightBell(2);done();
            });
        },
        ending(done) {
            if(game.boss){
                room.arm=false;
                Object.assign(game.boss,{x:0,z:0,yaw:0,shield:false});
                game.drops=[];game.rats=[game.boss];game.nodes=[];game.boxes=game.boxes.filter(b=>Math.hypot(b.x,b.z)>2.6);
                film.start('rematch',()=>{clear();done();});
                return;
            }
            // The camera is set up around a tank in the middle of the garage.
            const {tank} = game; Object.assign(tank,{x:0,z:0,yaw:0,turret:0}); game.rats = []; game.drops = []; hatTaken = false; film.start('ending',() => { clear(); done(); });
        },
        stop() { film.stop(); settle(); clear(); },skip:() => film.skip(),frame:film.frame};
    function settle() { room.resting = false; room.grab = 1; room.arm = true; player.container.scale.setScalar(size); cat.y = 0; }
    function clear() { room.trophy.visible=false; dismiss(); room.arm = true; for (const c of room.crew) c.root.visible = false; if (room.cap) room.cap.visible = false; }
}
