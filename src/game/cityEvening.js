import * as T from 'three';
import {t} from '../i18n/index.js';
import {gameSfx} from '../systems/gameSfx.js';
import {createActor} from './kingdomActors.js';
import {canvas,cube,drum,masonry,materials,orb} from './kingdomKit.js';
import {JOBS,JOB_IDS,PLAZA} from './eveningRules.js';
import '../styles/evening.css';

// The last evening in the city: four jobs that put right what the cat has broken. The rules are in eveningRules.js. This file
// stands families, signs and springs in the streets, says what everybody has to say, and keeps the list on the screen.

const {damp} = T.MathUtils,{sin,cos,PI} = Math;
/** Who waits where: role, number, place, facing, and what they do all evening. */
const PEOPLE = {
    bread:[['porter',0,-5.75,1,PI/2,'talk']],signs:[['runner',1,-5.5,-3.95,PI/2,'point']],
    s0:[['parent',0,-12.02,9.7,-PI/2,'listen'],['child',0,-12.05,9.1,-PI/2-.2,'wish']],
    s1:[['elder',1,12.02,9.6,PI/2,'wish'],['child',1,12.05,9.05,PI/2,'listen']],
    s2:[['parent',2,-14.75,-12.95,.1,'listen'],['child',2,-14.2,-12.95,-.1,'wish'],['child',3,-15.15,-12.9,.3,'listen']]
};
const ICON = {bread:'bread',signs:'sign',springs:'spring',drill:'guard',plaza:'gate'};

export function createCityEvening({city,player,story}) {
    const {scene} = city,M = materials(),root = new T.Group(),cat = player.container,evening = () => story.evening; scene.add(root);
    const actors = [],shaded = () => story.allied;

    // --- supper: a blanket, a lantern and an empty bowl per family ---
    const still = masonry(root),loaves = JOBS.bread.spots.map(({x,z},i) => {
        const side = i === 2 ? 0 : Math.sign(x),bx = side ? x-side*.28 : x,bz = side ? z-.05 : z-.42;
        still.add(cube,M.cloth,bx,.012,bz,1,.02,1.25,side ? 0 : PI/2,0,[0x2f4f86,0x8c1f30,0x34523e][i]); still.add(drum,M.tin,bx,.045,bz+.1,.26,.06,.26); still.add(orb,M.lamp,bx+.3,.13,bz-.42,.13,.2,.13); still.add(drum,M.iron,bx+.3,.25,bz-.42,.12,.04,.12);
        const loaf = new T.Group(); for (let k = 0;k < 3;k++) { const o = new T.Mesh(orb,bun); o.position.set((k-1)*.07,.1,0); o.scale.set(.1,.09,.2); loaf.add(o); } loaf.position.set(bx,0,bz+.1); root.add(loaf); return loaf;
    });
    // The vault behind the quartermaster has nothing in it but shelves.
    still.add(cube,M.wood,-5.7,.16,1.75,.5,.32,.34); still.add(cube,M.cream,-5.7,.33,1.75,.4,.012,.26); still.finish();
    /** What the cat has on its back on the way to them. */
    const basket = new T.Group(); { const b = new T.Mesh(cube,M.wood); b.scale.set(.24,.09,.24); basket.add(b); for (let i = 0;i < 3;i++) { const o = new T.Mesh(orb,bun); o.position.set((i-1)*.075,.08,0); o.scale.set(.1,.1,.2); basket.add(o); } } basket.position.set(0,.37,-.04); basket.scale.setScalar(.78); basket.visible = false;

    // --- the arrows of the race track, with the way out painted on the back ---
    const face = (ground,ink,draw,words) => new T.MeshBasicMaterial({map:canvas(384,256,c => { c.fillStyle = ground; c.fillRect(0,0,384,256); c.strokeStyle = ink; c.lineWidth = 10; c.strokeRect(10,10,364,236); c.fillStyle = ink; draw(c); c.font = 'bold 44px Georgia,"Noto Sans JP","Noto Sans Myanmar",serif'; c.textAlign = 'center'; c.fillText(t(words),192,222,340); })});
    const race = face('#26222b','#f4e6c8',c => { for (let y = 0;y < 3;y++) for (let x = 0;x < 8;x++) if ((x+y)%2) c.fillRect(32+x*40,30+y*34,40,34); },'eve.sign.race'),
        exit = face('#1d5b3c','#f5f0d2',c => { c.beginPath(); c.moveTo(70,82); c.lineTo(218,82); c.lineTo(218,42); c.lineTo(318,104); c.lineTo(218,166); c.lineTo(218,126); c.lineTo(70,126); c.fill(); },'eve.sign.exit');
    const signs = JOBS.signs.spots.map(({x,z}) => {
        const g = new T.Group(),plate = new T.Group(); g.position.set(x,0,z); g.rotation.y = Math.abs(x) > 8 ? -Math.sign(x)*PI/2 : -Math.sign(x)*PI*.35; root.add(g); g.add(plate); plate.position.y = 1.02;
        const post = new T.Mesh(drum,M.beam); post.scale.set(.07,1.3,.07); post.position.y = .65; const foot = new T.Mesh(drum,M.iron); foot.scale.set(.36,.05,.36); foot.position.y = .025; g.add(post,foot);
        for (const [mat,s] of [[race,1],[exit,-1]]) { const o = new T.Mesh(new T.PlaneGeometry(.78,.52),mat); o.position.z = .045*s; o.rotation.y = s > 0 ? 0 : PI; plate.add(o); } const wood = new T.Mesh(cube,M.wood); wood.scale.set(.84,.58,.06); plate.add(wood); plate.turn = 0; return plate;
    });

    // --- three springs from under the tank ---
    const coil = new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:49},(_,i) => new T.Vector3(sin(i*.8)*.13,i*.0085,cos(i*.8)*.13))),120,.024,7),springs = JOBS.springs.spots.map(({x,z},i) => { const o = new T.Mesh(coil,M.gold); o.position.set(x,.06,z); o.rotation.set(PI/2*.85,i*1.3,0); root.add(o); return o; });

    // --- light over everything there is to do ---
    const glow = {value:0},beams = Array.from({length:12},() => { const o = new T.Mesh(new T.CylinderGeometry(.3,.4,6,20,1,true),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{clock:glow,power:{value:1}},vertexShader:'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',fragmentShader:'uniform float clock,power; varying vec2 v; void main(){ float s=.7+.3*sin(v.y*18.-clock*5.); gl_FragColor=vec4(vec3(1.,.78,.32)*s*pow(1.-v.y,1.5)*.55*power,1.); }'})); o.position.y = 3; root.add(o); return o; });

    const ready = city.cast.ready.then(() => {
        const lib = city.cast.library; if (!lib) return;
        for (const [group,list] of Object.entries(PEOPLE)) for (const [role,n,x,z,yaw,move] of list) { const a = createActor(lib,role,n); a.root.position.set(x,0,z); a.root.rotation.y = yaw; root.add(a.root); for (let i = 0;i < 6;i++) a.update(.05,i); actors.push({a,group,move,x,z}); }
    });

    // --- the list ---
    const board = document.createElement('aside'),news = document.createElement('p'); board.className = 'evening-board'; news.className = 'evening-news'; news.setAttribute('role','status'); board.hidden = news.hidden = true; document.body.append(board,news);
    let painted = '',left = 0,time = 0,open = false; const queue = [];
    function paint() {
        const e = evening(),rows = e.all ? [['plaza','',t('eve.plaza')]] : JOB_IDS.map(id => { const [n,all] = e.progress(id); return [id,e.done(id) ? '✓' : all > 1 && e.taken(id) ? n+'/'+all : '•',t('eve.'+id)]; }),line = rows.join('|'); if (line === painted) return; painted = line;
        board.replaceChildren(); const head = document.createElement('b'); head.textContent = t('eve.title'); board.append(head);
        for (const [id,mark,words] of rows) { const p = document.createElement('p'),i = document.createElement('i'); p.className = mark === '✓' ? 'is-done' : ''; p.dataset.job = id; i.textContent = mark; p.append(i,words); board.append(p); }
    }
    /** What has just happened pushes older news aside. */
    const tell = (words,next = false) => { if (!next) { queue.length = 0; left = 0; } queue.push(words); };
    /** Somebody close by says it. */
    function speak(group,id,x,z) { const who = actors.find(q => q.group === group) ?? {x,z}; if (who.a) who.a.root.rotation.y = Math.atan2(cat.position.x-who.x,cat.position.z-who.z); city.life.tell(who,t('eve.say.'+id),{x:who.x,z:who.z},4.2); gameSfx.playRatSqueak(); }
    function finished(id,n) { tell('✓  '+t('eve.'+id)+'   —   '+t('eve.help.'+id)); if (!n) tell(t('eve.gather'),true); gameSfx.tutorialSound('success'); }

    const show = () => shaded() && !evening().met;
    return {
        root,ready,basket,
        get open() { return show(); },
        prompt() { if (!show()) return ''; const here = evening().near(cat.position); return !here ? '' : t('eve.do.'+(here.kind === 'take' ? 'take' : here.kind === 'plaza' ? 'plaza' : here.kind === 'back' ? 'back' : here.id)); },
        /** Answers 'plaza' when everybody sits down, and true when there was something else to do. */
        use() {
            if (!show()) return false; const did = evening().use(cat.position); if (!did) return false; if (did.kind === 'plaza') return 'plaza'; const {id,i} = did;
            if (did.kind === 'take') { if (id === 'springs') { const m = city.engineer; city.life.tell(m ?? {},t('eve.say.springs'),m ?? JOBS.springs.at,4.6); gameSfx.playRatSqueak(); } else speak(id,id); tell(t('eve.how.'+id)); return true; }
            if (id === 'bread') { speak('s'+i,'bread'+i); gameSfx.playBite(); } if (id === 'signs') { signs[i].spin = 1; gameSfx.woodCreak(); } if (id === 'springs' && did.kind === 'spot') { gameSfx.perkTin('coins'); if (did.n === JOBS.springs.spots.length) tell(t('eve.return')); }
            if (did.kind === 'back') city.life.tell(city.engineer ?? {},t('eve.say.springs1'),city.engineer ?? JOBS.springs.at,4.2);
            if (did.kind === 'back' || did.kind === 'done') finished(id,did.left); return true;
        },
        /** The sergeant has seen a round. */
        drilled(rounds) { if (!show()) return; const did = evening().drilled(rounds); if (did) finished('drill',did.left); },
        /** For the compass. Before the alliance there is only one place to be. */
        marks() {
            if (show()) return evening().places().map((p,i) => ({id:p.id+(p.i ?? '')+p.kind,icon:ICON[p.id],label:t('eve.'+(p.id === 'plaza' ? 'plaza' : p.id)),at:p,urgent:p.kind === 'plaza'}));
            if (!shaded()) return [{id:'palace',icon:'gate',label:t('market.palace'),at:{x:0,z:-18.4}}]; return [{id:'up',icon:'gate',label:t('market.gate'),at:{x:0,z:22}}];
        },
        /** `busy` while a game, a film or a shop has the screen. */
        frame(dt,busy) {
            time += dt; const on = show(),e = evening(); root.visible = shaded(); const walk = !busy; open = on && walk; board.hidden = !open; if (open) paint();
            if (left > 0) left -= dt; if (left <= 0) { news.hidden = true; if (queue.length && walk) { news.textContent = queue.shift(); news.hidden = false; left = 4.6; } } if (busy) news.hidden = true; else if (left > 0) news.hidden = false;
            basket.visible = on && walk && e.taken('bread') && !e.done('bread'); if (basket.visible && basket.parent !== cat) cat.add(basket);
            if (!root.visible) return; glow.value = time;
            loaves.forEach((o,i) => { o.visible = e.has('bread',i); }); springs.forEach((o,i) => { o.visible = !e.has('springs',i); o.rotation.z = .12*sin(time*2+i); });
            signs.forEach((o,i) => { const goal = e.has('signs',i) ? PI : 0; o.turn = damp(o.turn,goal+(o.spin ? PI*4 : 0),o.spin ? 2.6 : 9,dt); if (o.spin && Math.abs(o.turn-goal-PI*4) < .05) { o.turn = goal; o.spin = 0; } o.rotation.y = o.turn; });
            const spots = on ? e.places() : []; beams.forEach((o,i) => { const p = spots[i]; o.visible = !!p && walk; if (p) { o.position.x = p.x; o.position.z = p.z; o.material.uniforms.power.value = Math.min(1,.12+Math.max(0,Math.hypot(p.x-cat.position.x,p.z-cat.position.z)-1)*.22); } });
            for (const q of actors) { const d = Math.hypot(q.x-cat.position.x,q.z-cat.position.z); q.a.root.visible = d < 17; if (d >= 17) continue; const fed = q.group[0] === 's' && q.group.length === 2 && e.has('bread',+q.group[1]); q.a.play(city.life.telling(q) ? 'talk' : fed ? q.a.role === 'child' ? 'cheer' : 'eat' : q.move); if (dt > 0) q.a.update(dt,time); }
        },
        hide() { for (const o of beams) o.visible = false; board.hidden = news.hidden = true; basket.visible = false; basket.removeFromParent(); queue.length = 0; left = 0; }
    };
}
const bun = new T.MeshStandardMaterial({color:0xd9953f,roughness:.8});
export {PLAZA};
