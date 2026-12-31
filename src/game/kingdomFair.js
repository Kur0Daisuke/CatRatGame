import * as T from 'three';
import {t} from '../i18n/index.js';
import {gameSfx} from '../systems/gameSfx.js';
import {qteSkill} from '../systems/qteDifficulty.js';
import {createFairHud} from '../ui/fairHud.js';
import {createFilm} from './casinoFilm.js';
import {BOXES,CAPS,DRILLS,DrillGame,FLIGHT,LETTERS,PostGame,TossGame} from './fairRules.js';
import {createActor} from './kingdomActors.js';
import {canvas,cube,drum,masonry,materials,orb,turned} from './kingdomKit.js';

// The street games of the Rat Kingdom. They are played in the city itself, so nothing has to be loaded. The rules are in
// fairRules.js. This file stands the things on the pavement, moves the cat and the camera, and tells what happened.

const {lerp,clamp} = T.MathUtils, smooth = v => T.MathUtils.smoothstep(v,0,1);
const YARD = {x:0,z:-6.9}, SERGEANT = {x:0,z:-9.2}, RIM = {x:1.55,z:3.95}, WATER = .52;
const STONES = {up:[0,-.82,0xb8323a,0],left:[-.82,0,0x2f6fa8,Math.PI/2],right:[.82,0,0xd9a13c,-Math.PI/2],down:[0,.82,0x3b8f6a,Math.PI]};
/** Where each game is started. */
const PLACES = {post:{x:3.7,z:11.9,r:1.3},drill:{x:0,z:-6.4,r:1.5},toss:{x:1.55,z:4.45,r:1.15}};
/** Films: shot, seconds, camera from and to, target from and to. */
const FILMS = {
    post:[['one',3.2,[2.6,.75,13.3],[2.95,.7,12.9],[4.7,.62,11.8],[4.85,.6,11.8]],['two',3.6,[1,3.4,13],[-1.6,2,8.6],[-3.6,.9,5.6],[-5.3,.8,4.3]],['three',2.8,[1.9,.42,10],[2.3,.42,10.3],[3.4,.36,11.9],[3.4,.36,11.9]]],
    drill:[['one',3,[1.5,.5,-7.6],[1,.75,-7.7],[0,.62,-9.2],[0,.66,-9.2]],['two',4,[2.1,2.5,-4.6],[-1.2,2.7,-4.4],[0,0,-6.9],[0,0,-7]],['three',2.8,[-.9,.45,-8.3],[-.6,.45,-8.2],[0,.36,-6.9],[0,.36,-6.9]]],
    toss:[['one',3.2,[3.1,1.1,1.5],[2.7,.95,2.1],[1.55,.5,1.4],[1.55,.5,1]],['two',4,[2.9,1.9,5.8],[2.4,1.7,5.5],[1.5,.6,1.9],[1.5,.55,1.4]],['three',2.6,[.35,1.2,2.2],[.65,1.1,2.4],[1.5,.4,3.95],[1.5,.4,3.95]]]
};

export function createFair({city,player,camera,look,begin,end,key,keys,card,market,walk,played}) {
    const {scene,walls} = city, M = materials(), m = masonry(scene), cat = player.container, seen = new Set();
    let game = null, id = '', time = 0, ending = 0, neutral = true, hop = null, clerk = null, sergeant = null, saluting = 0, asking = false;
    const hud = createFairHud({strike:() => strike(),step:s => step(s)});

    // --- what stands in the street ---
    function board(x,z,turn,name) {
        for (const s of [-1,1]) m.add(cube,M.beam,x+Math.cos(turn)*s*.42,.62,z-Math.sin(turn)*s*.42,.07,1.24,.07);
        const face = canvas(512,176,c => { c.fillStyle = '#5b1a22'; c.fillRect(0,0,512,176); c.strokeStyle = '#e0a748'; c.lineWidth = 7; c.strokeRect(8,8,496,160); c.fillStyle = '#ffe7aa'; c.font = 'bold 58px Georgia,"Noto Sans JP","Noto Sans Myanmar",serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t('market.'+name),256,72,470); c.font = '40px Georgia'; c.fillText('♛  ★ ★ ★',256,136); });
        const o = new T.Mesh(new T.PlaneGeometry(1.05,.36),new T.MeshBasicMaterial({map:face,side:T.DoubleSide})); o.position.set(x,1.12,z); o.rotation.y = turn; o.position.x += Math.sin(turn)*.05; o.position.z += Math.cos(turn)*.05; scene.add(o);
        m.at(x,1.12,z,turn,() => m.add(cube,M.wood,0,0,0,1.13,.44,.05));
    }
    const cap = turned([[0,0],[.045,0],[.05,.02],[0,.024]],14);
    // The post office: a counter full of letters and a big red box.
    walls.push({x:4.5,z:11.9,w:.55,d:1.3,low:true}); m.add(cube,M.wood,4.5,.18,11.9,.55,.36,1.3); m.add(cube,M.gold,4.5,.365,11.9,.59,.03,1.34); m.add(cube,M.beam,5.1,.15,11.8,.5,.3,1);
    for (let i = 0; i < 9; i++) { const x = 4.4+(i%3)*.1, z = 11.5+Math.floor(i/3)*.17, y = .39+(i%2)*.014; m.add(cube,M.cream,x,y,z,.2,.012,.14,(i*37%10-5)*.08); m.add(orb,M.paint,x,y+.008,z,.035,.012,.035,0,0,0xb3261f); }
    m.add(drum,M.paint,4.5,.56,12.3,.3,.4,.3,0,0,0xb8323a); m.add(orb,M.paint,4.5,.76,12.3,.3,.16,.3,0,0,0xb8323a); m.add(cube,M.dark,4.35,.66,12.3,.02,.03,.16); m.add(cube,M.gold,4.35,.55,12.3,.02,.1,.1);
    board(4.78,10.75,-Math.PI/2+.25,'post');
    // Letter boxes, two red doors on a post.
    for (const {x,z} of BOXES) { m.add(cube,M.beam,x,.32,z,.08,.64,.08); m.add(cube,M.paint,x,.75,z,.26,.26,.26,0,0,0xb8323a); m.add(cube,M.gold,x,.89,z,.3,.03,.3); m.add(cube,M.dark,x,.79,z,.17,.025,.27); m.add(cube,M.dark,x,.79,z,.27,.025,.17); }
    // Four stones for the drill, and the fence behind the sergeant.
    const stones = {}; for (const [name,[dx,dz,color,turn]] of Object.entries(STONES)) {
        const face = canvas(256,256,c => { c.fillStyle = '#fff'; c.fillRect(0,0,256,256); c.strokeStyle = '#0004'; c.lineWidth = 14; c.strokeRect(12,12,232,232); c.fillStyle = '#2a1a12'; c.beginPath(); c.moveTo(128,52); c.lineTo(204,142); c.lineTo(156,142); c.lineTo(156,204); c.lineTo(100,204); c.lineTo(100,142); c.lineTo(52,142); c.fill(); });
        const mat = new T.MeshStandardMaterial({map:face,color:new T.Color(color).multiplyScalar(.42),roughness:.6,emissive:color,emissiveMap:face,emissiveIntensity:.05}), o = new T.Mesh(new T.BoxGeometry(.66,.05,.66),mat); o.position.set(YARD.x+dx,.025,YARD.z+dz); o.rotation.y = turn; o.receiveShadow = true; scene.add(o); stones[name] = o;
    }
    walls.push({x:SERGEANT.x,z:SERGEANT.z,w:.5,d:.5}); board(-1.5,-9.3,.25,'drill'); for (const s of [-1,1]) { m.add(drum,M.paint,s*.95,.2,-9.35,.42,.36,.42,0,0,s < 0 ? 0x8c1f30 : 0x24365f); m.add(drum,M.cream,s*.95,.385,-9.35,.4,.02,.4); for (const y of [.05,.36]) m.add(drum,M.gold,s*.95,y,-9.35,.45,.03,.45); }
    // The cup in the fountain and a bucket of caps.
    board(3.75,2.9,-.55,'toss'); m.add(drum,M.tin,2.35,.14,4.15,.3,.28,.3); for (let i = 0; i < 8; i++) m.add(cap,[M.gold,M.tin][i%2],2.35+Math.sin(i*2.4)*.07,.27+i*.006,4.15+Math.cos(i*2.4)*.07,1.1,1.1,1.1,0,.3); m.finish();
    const cup = new T.Group(); scene.add(cup); { const add = (g,mat,y,k = 1) => { const o = new T.Mesh(g,mat); o.position.y = y; o.scale.setScalar(k); cup.add(o); return o; }; const tin = M.tin.clone(); tin.side = T.DoubleSide; add(turned([[0,0],[.13,0],[.2,.16],[.19,.16],[.12,.02]],24),tin,0,1.15); const ring = add(new T.TorusGeometry(.225,.014,8,28),M.gold,.185); ring.rotation.x = Math.PI/2; add(new T.CylinderGeometry(.012,.012,.5,8),M.beam,.36).position.x = .2; const flag = add(new T.PlaneGeometry(.2,.13),M.cloth.clone(),.54); flag.material.color.set(0x8c1f30); flag.position.x = .3; }
    const flying = new T.Mesh(cap,M.gold); flying.scale.setScalar(1.7); flying.visible = false; scene.add(flying);
    const ripple = new T.Mesh(new T.RingGeometry(.8,1,32).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xe6fbff,transparent:true,opacity:0,depthWrite:false})); ripple.position.y = WATER+.02; scene.add(ripple); let wave = 9;
    // The light above the next letter box.
    const beam = new T.Mesh(new T.CylinderGeometry(.34,.42,7,24,1,true),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{clock:{value:0}},vertexShader:'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',fragmentShader:'uniform float clock; varying vec2 v; void main(){ float s=.7+.3*sin(v.y*18.-clock*5.); gl_FragColor=vec4(vec3(1.,.78,.32)*s*pow(1.-v.y,1.4)*.75,1.); }'})); beam.visible = false; scene.add(beam);
    const cupAt = u => lerp(2.3,-.3,u);
    /** The drill sergeant and the clerk of the post belong to the street, whether anybody plays or not. */
    const ready = city.cast.ready.then(() => {
        const lib = city.cast.library; if (!lib) return;
        clerk = createActor(lib,'runner',1); clerk.root.position.set(5.1,.3,11.8); clerk.root.rotation.y = -Math.PI/2; sergeant = createActor(lib,'sentinel',5); sergeant.root.scale.setScalar(1.25); sergeant.root.position.set(SERGEANT.x,0,SERGEANT.z);
        for (const a of [clerk,sergeant]) { scene.add(a.root); for (let i = 0; i < 6; i++) a.update(.05,i); }
    });

    // --- films: each of them once per visit to the page ---
    const films = {}, during = {}, cues = {};
    const film = createFilm({films,during,cues,text:shot => t(`fair.${id}.f.${shot}`,{key:keys().skip || t('touch.tap')})});
    during.one = during.two = during.three = (u,dt,clock) => {
        if (id === 'drill') { const show = film.shot === 'two' ? ['left','up','right'][Math.floor(clock/1.1)] : null, on = show && clock%1.1 < .75; glow(on ? show : null); if (on && film.lit !== show+Math.floor(clock/1.1)) { film.lit = show+Math.floor(clock/1.1); tone(show); } saluting = film.shot === 'one' ? 1 : 0; }
        if (id === 'toss') { cup.position.set(RIM.x,WATER-.03+.015*Math.sin(clock*3),cupAt(.5+.3*Math.sin(clock*.9+(film.shot === 'one' ? 0 : 2)))); if (film.shot === 'two') { const v = clamp((clock-1.3)/FLIGHT,0,1); fly(v > 0 && v < 1 ? v : null,(2.3-cup.position.z)/2.6); } else flying.visible = false; }
        if (id === 'post') { beam.visible = film.shot === 'two'; beam.position.set(BOXES[1].x,3.5,BOXES[1].z); }
    };
    cues.one = () => { gameSfx.playRatSqueak(); if (id === 'drill') gameSfx.fightBell(); };
    cues.three = () => gameSfx.playMeow();

    const TONES = {up:.5,left:.25,right:.75,down:0};
    function tone(name) { gameSfx.playSkillHit?.(1+Math.round((TONES[name] ?? 0)*4)); }
    function glow(name,good = true) { for (const [k,o] of Object.entries(stones)) { const on = k === name; o.material.emissiveIntensity = on ? good ? 1.7 : 0 : .05; o.position.y = on ? .012 : .025; } }
    function fly(v,u) { flying.visible = v !== null; if (v === null) return; const z = lerp(RIM.z-.25,cupAt(u),v); flying.position.set(RIM.x,lerp(.45,WATER+.05,v)+Math.sin(v*Math.PI)*1.15,z); flying.rotation.set(v*15,0,v*4); }
    /** Residents who stand where the game is played go for a walk while it lasts. */
    function clearStage(on) { const c = {toss:{x:1.7,z:3.8,r:3},drill:{x:0,z:-7,r:3.2},post:{x:3.2,z:12,r:2.6}}[id] ?? {x:0,z:0,r:0}; for (const p of city.people) p.away = on && !p.shop && Math.hypot(p.x-c.x,p.z-c.z) < c.r; }

    function start(which) {
        id = which; city.life.clear(); ending = 0; hop = null; neutral = false; saluting = 0; clearStage(true);
        if (id !== 'post') { const p = id === 'toss' ? RIM : YARD; cat.position.set(p.x,0,p.z); player.headingYaw = Math.PI; } else { cat.position.set(3.4,0,11.9); player.headingYaw = Math.PI; look.yaw = 0; }
        cat.rotation.set(0,player.headingYaw,0);
        if (seen.has(id)) { play(); return; }
        seen.add(id); begin(); films.now = FILMS[id]; film.start('now',() => { still(); play(); end(); });
    }
    function still() { glow(null); flying.visible = beam.visible = false; saluting = 0; }
    function play() {
        game = id === 'post' ? new PostGame(cat.position) : id === 'drill' ? new DrillGame() : new TossGame(cfg => qteSkill.scale(cfg));
        if (id === 'post') clearStage(false);
        neutral = false; hud.show(true); hud.shout(t('fair.ready')); document.body.classList.toggle('is-delivering',id === 'post'); document.body.classList.toggle('is-on-stage',id !== 'post');
    }
    function stop() { film.stop(); still(); clearStage(false); game = null; ending = 0; asking = false; hop = null; cat.position.y = 0; hud.show(false); document.body.classList.remove('is-delivering','is-on-stage'); }
    function finish() {
        const {stars} = game, done = game, was = id, pay = market().play(was,stars), n = {post:done.index,drill:done.round,toss:done.points}[was], total = {post:LETTERS,drill:DRILLS.length,toss:CAPS*2}[was]; stop(); asking = true; played?.(was,n);
        card({kicker:t('fair.title'),title:t(stars ? 'fair.won.'+stars : 'fair.lost'),stars,text:t(`fair.${was}.text`,{n,total,s:Math.round(done.time)}),reward:pay.tokens ? t('market.gained',{n:pay.tokens}) : '',note:(pay.best ? t('fair.best')+'  ' : '')+t(pay.left ? 'fair.left' : 'fair.spent',{n:pay.left}),away:'leave',buttons:[['again',t('palace.btn.again'),'is-go'],['leave',t('fair.leave'),'is-quit']]},pick => { asking = false; if (pick === 'again') start(was); });
    }

    // --- what the keys do ---
    function strike() { return game?.id === 'toss' && game.throw(); }
    function step(name) { if (game?.id !== 'drill' || !game.press(name)) return; const [dx,dz] = STONES[name]; hop = {dx,dz,t:0}; }
    function steer() {
        const x = player.padStick ? player.padMoveX : player.walkDirectionX, z = player.padStick ? player.padMoveZ : player.walkDirectionZ, big = Math.max(Math.abs(x),Math.abs(z));
        if (big < .3) { neutral = true; return; } if (!neutral || big < .55) return;
        neutral = false; step(Math.abs(x) > Math.abs(z) ? x < 0 ? 'left' : 'right' : z < 0 ? 'up' : 'down');
    }
    function hear({type,step:which,points,stars,n}) {
        if (type === 'go') { hud.shout(t('fair.go'),'is-big'); gameSfx.ratshotWhistle(); }
        else if (type === 'letter') { gameSfx.paper(); gameSfx.perkTin('coins'); hud.shout(n+' / '+LETTERS); }
        else if (type === 'lit') tone(which); else if (type === 'step') tone(which);
        else if (type === 'cleared') { hud.shout(t('fair.drill.good')); saluting = 1.2; gameSfx.playSkillHit(5); }
        else if (type === 'miss') { hud.shout(t('fair.drill.bad'),'is-tired'); gameSfx.playLaugh(); }
        else if (type === 'throw') gameSfx.playJump();
        else if (type === 'splash') { ripple.position.set(RIM.x,WATER+.02,cupAt(last)); wave = 0; if (points) { hud.shout(points === 2 ? t('fair.toss.middle') : '+1',points === 2 ? 'is-perfect' : ''); gameSfx.playSkillHit(points*2); } else { hud.shout(t('fair.toss.wet'),'is-tired'); gameSfx.playBubblePop(); } }
        else if (type === 'end') { ending = 1.5; hud.shout(t(stars ? 'fair.won.'+stars : 'fair.lost'),'is-big'); if (stars) gameSfx.fightBell(stars); else gameSfx.tutorialSound('fail'); }
    }
    let last = .5;

    /** A camera that stands still. On a narrow screen it steps back, or half of the game would be outside. */
    const spot = new T.Vector3(), goal = new T.Vector3();
    function watch(from,to) { goal.fromArray(to); spot.fromArray(from).sub(goal).multiplyScalar(Math.min(1.75,Math.max(1,1.25/camera.aspect))).add(goal); camera.position.copy(spot); camera.lookAt(goal); }
    function people(dt) {
        const near = Math.hypot(cat.position.x-4,cat.position.z-11) < 15, close = Math.abs(cat.position.z-YARD.z) < 16; if (clerk) { clerk.root.visible = near; if (near) { clerk.play(id === 'post' && film.active ? 'talk' : 'offer'); clerk.update(dt,time); } }
        if (sergeant) { sergeant.root.visible = close; saluting = Math.max(0,saluting-dt); if (close) { sergeant.play(saluting > 0 ? 'salute' : game?.id === 'drill' && game.phase === 'show' ? 'point' : 'guard'); sergeant.update(dt,time); } }
        wave += dt; ripple.scale.setScalar(.15+wave*.8); ripple.material.opacity = clamp(.75-wave*1.1,0,1);
    }
    function sign() {
        if (!game || game.phase === 'ready') return t('market.'+id);
        if (id === 'post') return t('fair.post.sign',{n:Math.min(LETTERS,game.index+1),total:LETTERS,s:Math.ceil(game.left)});
        if (id === 'toss') return t('fair.toss.sign',{n:game.points,left:CAPS-game.thrown});
        return game.phase === 'show' ? t('fair.drill.watch') : game.phase === 'repeat' ? t('fair.drill.repeat') : '';
    }
    function row() {
        if (id === 'post') return Array.from({length:LETTERS},(_,i) => i < game.index ? 'is-on' : i === game.index ? 'is-next' : '');
        if (id === 'toss') return Array.from({length:CAPS},(_,i) => i < game.results.length ? ['is-lost','is-on','is-gold'][game.results[i]] : '');
        return [...Array.from({length:DRILLS.length},(_,i) => i < game.round ? 'is-on' : i === game.round ? 'is-next' : ''),...(game.hearts < 2 ? ['is-lost'] : [])];
    }
    const at = () => Object.entries(PLACES).find(([,p]) => Math.hypot(cat.position.x-p.x,cat.position.z-p.z) < p.r)?.[0];
    return {
        ready,film,strike,
        get active() { return !!game || film.active || asking; },
        /** The bar of the fountain wants the skill key. */
        get checking() { return game?.id === 'toss' && game.phase === 'play'; },
        /** The cat walks by itself while it carries letters. */
        get marks() { const to = game?.id === 'post' ? game.target : null; return to ? [{id:'letter',icon:'letter',label:t('fair.post.letter'),at:to,urgent:true}] : []; },
        prompt() { const here = at(); return here ? t('fair.play',{game:t('market.'+here)}) : ''; },
        use() { const here = at(); if (!here || game || film.active) return false; start(here); return true; },
        stop,
        /** The street goes on in every frame. Answers true if the game had the camera. */
        frame(dt,clock,eye,aim) {
            time = clock; beam.material.uniforms.clock.value = clock; people(dt);
            if (film.active) { film.frame(dt,eye,aim,camera.aspect); if (film.active) { cat.rotation.set(0,id === 'post' ? Math.PI+.4 : Math.PI,0); camera.position.copy(eye); camera.lookAt(aim); return true; } }
            if (!game) { cup.position.set(RIM.x,WATER-.03+.015*Math.sin(clock*2.1),cupAt(.5+.33*Math.sin(clock*.4))); return asking; }
            if (dt > 0) { if (id === 'drill') steer(); game.update(dt); for (const e of game.take()) hear(e); }
            if (id === 'post') { walk(dt); const to = game.target; beam.visible = !!to; if (to) beam.position.set(to.x,3.5,to.z); }
            else if (id === 'drill') {
                glow(game.lit ?? game.stepped?.step,game.lit ? true : game.stepped?.good); let x = 0, z = 0, y = 0;
                if (hop) { hop.t += dt/.3; const v = Math.sin(Math.min(1,hop.t)*Math.PI); x = hop.dx*v; z = hop.dz*v; y = .22*Math.abs(Math.sin(Math.min(1,hop.t)*Math.PI*2)); if (hop.t >= 1) hop = null; }
                cat.position.set(YARD.x+x,y,YARD.z+z); cat.rotation.set(0,Math.PI,0); watch([0,2.95,-3.05],[0,.3,-7.55]);
            } else {
                cup.position.set(RIM.x,WATER-.03+.015*Math.sin(clock*3),cupAt(game.cup)); if (game.flight) { last = game.flight.at; fly(1-game.flight.left/FLIGHT,last); } else flying.visible = false;
                cat.position.set(RIM.x,0,RIM.z); cat.rotation.set(game.flight ? -.12*Math.sin((1-game.flight.left/FLIGHT)*Math.PI) : 0,Math.PI,0); watch([2.5,2.35,6.7],[1.35,.5,2.15]);
            }
            hud.update(dt,{line:sign(),row:row(),state:id === 'toss' && game.phase === 'play' && !game.flight ? game.bar : null,key:keys().skip || t('touch.tap'),steps:id === 'drill' ? {lit:game.lit ?? game.stepped?.step ?? '',waiting:game.phase !== 'repeat'} : null});
            if (ending > 0 && dt > 0 && (ending -= dt) <= 0) finish();
            return true;
        }
    };
}
