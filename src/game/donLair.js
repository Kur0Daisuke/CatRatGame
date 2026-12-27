import * as T from 'three';
import {bestiary} from './bestiary.js';
import {t} from '../i18n/index.js';
import {money} from '../ui/casinoPanel.js';
import {gameSfx} from '../systems/gameSfx.js';
import {cardAtlas,CARD} from './casinoArt.js';
import {createCast} from './casinoCast.js';
import {createFilm} from './casinoFilm.js';
import {LIMITS,total} from './casinoRules.js';
import {createTableProps} from './casinoTable.js';
import {createDonRoom,DESK,LAIR,THRONE} from './donRoom.js';
import {DON_MIN,DonBlackjack,DonHoldem,DonMatch,IndianPoker,pickDon} from './donRules.js';
import {hatModels} from './hatModels.js';

const {clamp} = T.MathUtils, LAST = 'lucky-whisker-don', TABLES = {blackjack:DonBlackjack,indian:IndianPoker,holdem:DonHoldem};
const PAPER = 0xa89c88, HANDS = ['High card','Pair','Two pair','Three of a kind','Straight','Flush','Full house','Four of a kind','Straight flush'];
const DON = [0,1.4,THRONE.z+.2];
/** Camera moves of the lair. Shots of the lessons are shared where the lesson is the same. */
const FACE = [[.62,1.36,.0],[.44,1.34,-.3],DON,DON], OVER = [[-.55,1.75,1.5],[.35,1.6,1.25],[0,.66,.05],[0,.66,0]], LOW = [[1.25,1.5,1.6],[.8,1.4,1.4],[0,.82,-.3],[0,.86,-.4]], EYES = [[-1.05,.95,-.75],[-1.3,.95,-1.15],[-2.05,.78,-2.4],[-2.05,.82,-2.4]];
const FILMS = {
    enter:[
        ['hall',3.8,[.7,.62,3.35],[.45,.7,2.7],[0,1.35,-2],[0,1.5,-2]],
        ['wall',4.4,[1.5,1.95,-.5],[.7,2.15,-1.1],[.1,2.2,LAIR.back],[0,2.28,LAIR.back]],
        ['names',3.6,[-1.7,2.1,-1.75],[-2.35,2.05,-1.9],[-2.2,2.02,LAIR.back],[-2.75,1.98,LAIR.back]],
        ['lamp',3.4,[0,1,1.3],[0,1.06,.5],[0,1.36,THRONE.z],[0,1.42,THRONE.z]],
        ['sit',3.6,[.7,1.08,-.2],[.5,1.1,-.45],DON,DON],
        ['small',3.8,[-1.2,2.4,-1.75],[-.95,2.2,-1.4],[.15,.45,1.2],[.1,.55,1.45]],
        ['game',4.2,...OVER]
    ],
    blackjack:[['bj1',6,...LOW],['bj2',5.6,...OVER],['bj3',6.4,...LOW],['heat',6,...EYES],['bj4',5.6,...FACE]],
    indian:[['in1',6,...FACE],['in2',5.4,...OVER],['in3',6,...FACE],['in4',6.4,...LOW],['heat',6,...EYES]],
    holdem:[['ho1',5.6,...OVER],['ho2',5.4,...LOW],['ho3',6.4,...OVER],['heat',6,...EYES],['ho4',5,...FACE]],
    beaten:[['quiet',3.4,...FACE],['nod',4,[-.7,1.3,.4],[-.5,1.25,.1],DON,DON],['open',3.4,[0,1.3,-.6],[0,1.35,-1],[0,.7,2.6],[0,.95,3.6]]],
    taken:[['empty',3.4,...OVER],['wallroom',4.2,[.9,1.7,-.7],[.4,1.9,-1.1],[0,2.05,LAIR.back],[0,2.15,LAIR.back]],['dark',2.8,...FACE]]
};

/** The Don: bone-white hat, a robe, no belt. The brim leaves room for a card. */
function dressDon({model,bones}) {
    const hat = hatModels.don(), at = new T.Vector3(), fur = new Set();
    model.updateMatrixWorld(true); bones.head.getWorldPosition(at);
    hat.position.set(at.x,at.y+.2,at.z-.27); hat.scale.setScalar(.92); hat.rotation.set(-.1,Math.PI,0); hat.updateMatrixWorld(true); bones.head.attach(hat);
    model.traverse(o => { if (o.isMesh && /body/.test(o.name)) fur.add(o.material); });
    for (const m of fur) m.color.multiplyScalar(.5);
}
function crew(add) {
    add('don','champion',THRONE.x,THRONE.z+.12,Math.PI,{y:.3,size:.66,mood:'sit',hide:['champion_dark','champion_plate','champion_gold','champion_gem','champion_trim'],dress:dressDon});
    add('muscle-0','tank',-2.05,-2.4,Math.PI-.5,{size:.5,mood:'stand'});
    add('muscle-1','boxer',2.05,-2.4,Math.PI+.5,{size:.5,mood:'stand',hide:['boxer_glove']});
}

/** An audience with the Don, from the door closing to the last chip. `house` owns the purse. */
export function createDonLair({player,camera,ui,house,leave}) {
    const room = createDonRoom(), {scene} = room, cast = createCast(scene,crew), props = createTableProps(room,PAPER), demo = createTableProps(room,PAPER), don = cast.get('don');
    const pos = player.container.position, eye = new T.Vector3(), aim = new T.Vector3(), focus = new T.Vector3(), at = new T.Vector3(), tip = new T.Vector3();
    const {after,tween} = props;
    let active = false, fresh = true, time = 0, last = 0, jolt = 0, close = 0, kind = '', seen = false, showing = null;
    let match = null, game = null, stake = 0, bid = 0, fast = false, logged = 0, shown = null, tricked = 0;
    for (const p of [props,demo]) { p.at(DESK); p.onSound = k => { if (k === 'chip') gameSfx.casinoClick(); else gameSfx.casinoCard(); }; }

    const say = (key, count = 1, chance = 1, seconds = 2.8) => { if (Math.random() > chance) return; ui.bubbles.say('don',t('dn.say.'+key+(count > 1 ? '.'+(Math.random()*count|0) : '')),mouth,seconds); gameSfx.donVoice(); };
    const mouth = into => into.set(.86,1.5,THRONE.z+.3);
    const knock = n => { room.knock(n); jolt = Math.max(jolt,n*.6); gameSfx.playSkillHit(2); };
    const spot = (x, z, y) => props.spot(x,z,y), mine = new T.Vector3(1.02,.02,.62), his = new T.Vector3(1.02,.02,-.6);

    // --- cards on foreheads --------------------------------------------------------
    const paper = new T.MeshStandardMaterial({map:cardAtlas().map,color:PAPER,roughness:.92,emissive:0xffffff,emissiveMap:cardAtlas().map,emissiveIntensity:.2}), brow = side => {
        const g = new T.Group(), face = new T.Mesh(cardAtlas().face('A♠'),paper), back = new T.Mesh(cardAtlas().back,paper);
        face.position.z = .0015; back.position.z = -.0015; face.castShadow = true; g.add(face,back); g.visible = false; g.userData = {side,rise:0}; g.scale.setScalar(side === 'his' ? .86 : .62); scene.add(g); return g;
    };
    const brows = {mine:brow('mine'),his:brow('his')};
    function pin(side, card) { const g = brows[side]; g.visible = !!card; if (!card) return; g.children[0].geometry = cardAtlas().face(card); g.userData.rise = 1; g.userData.open = side === 'his'; gameSfx.casinoCard(); }
    function pinCards(dt) {
        for (const g of Object.values(brows)) {
            if (!g.visible) continue;
            const u = g.userData; u.rise = Math.max(0,u.rise-dt*2.6); u.turn = T.MathUtils.damp(u.turn ?? 0,u.open ? 0 : Math.PI,8,dt || .016);
            if (u.side === 'his' && don.body) { don.body.bones.head.getWorldPosition(at); g.position.set(at.x,at.y+.44+u.rise*.5,at.z+.36); g.rotation.set(-.16,0,.03); }
            else g.position.set(pos.x,pos.y+.76+u.rise*.4,pos.z-.3), g.rotation.set(.12,u.turn,0);
        }
    }

    // --- coming in --------------------------------------------------------------------
    const film = createFilm({films:FILMS,text:id => t('dn.film.'+id,{game:t('dn.game.'+kind)}),wait:() => don.model,cues:{
        hall() { gameSfx.heistSound('door'); }, wall() { room.lamp(.38); }, names() { room.lamp(.85); },
        lamp() { room.lamp(1,true); room.flicker(.5); knock(.5); }, sit() { gameSfx.donVoice(); cast.act('don','proud',3.4); }, small() { gameSfx.donVoice(); }, game() { gameSfx.donVoice(); lesson('deal'); },
        ...Object.fromEntries(['bj1','bj2','bj3','bj4','in1','in2','in3','in4','ho1','ho2','ho3','ho4','heat'].map(id => [id,() => { gameSfx.donVoice(); lesson(id); }])),
        quiet() { cast.rest('don','folded'); }, nod() { cast.rest('don','sit'); gameSfx.donVoice(); }, open() { for (const m of ['muscle-0','muscle-1']) cast.act(m,'bow',3); gameSfx.heistSound('door'); },
        empty() { cast.rest('don','proud'); }, wallroom() { gameSfx.donVoice(); room.lamp(.3); }, dark() { room.lamp(0); gameSfx.playLaugh(); }
    }});
    function roll(name, then) {
        showing = then; ui.close(); ui.bubbles.clear(); ui.sign(''); ui.line(''); ui.untag(); ui.prompt(''); pin('mine'); pin('his');
        room.lamp(name === 'enter' ? .1 : 1,true); film.start(name,() => { demo.clear(); demo.root.visible = false; props.root.visible = true; for (const g of Object.values(brows)) if (g.userData.demo) { g.visible = false; g.userData.demo = false; } room.lamp(1); fresh = true; const go = showing; showing = null; go(); });
    }
    /** What lies on the table while the Don explains. Nothing of it touches the real hand. */
    function lesson(id) {
        props.root.visible = false; demo.root.visible = true;
        const put = (key,code,x,z,o) => demo.card(key,code,x,z,o), pinned = (a, b) => { for (const [s,c] of [['mine',a],['his',b]]) { pin(s,c); brows[s].userData.demo = true; } };
        if (id === 'deal') return kind === 'indian' ? (put('a','Q♠',-.2,.1,{up:false}),put('b','7♥',.2,.1,{up:false,delay:.4})) : ['A♠','K♥','J♦','7♣','2♠'].forEach((c,i) => put('d'+i,c,(i-2)*.32,.05,{up:i%2 === 0,delay:i*.3}));
        if (id === 'bj1') { put('a','K♠',-.13,.1); put('b','7♥',.13,.104,{delay:.25}); put('c','9♦',-.15,-.42,{delay:.5}); put('d','T♣',.15,-.42,{up:false,delay:.75}); }
        if (id === 'bj2') { demo.chips('m',500,-.62,.06,{tall:true,from:mine}); demo.chips('h',500,-.62,-.32,{tall:true,from:his,delay:.4}); }
        if (id === 'bj3') { put('p0','5♣',.62,-.16,{delay:.6}); put('p1','4♥',.9,-.14,{delay:1}); demo.after(2.6,() => demo.sweep(k => k === 'b')); demo.after(3.1,() => put('e','4♦',.13,.104)); }
        if (id === 'in1') pinned('9♣','Q♦');
        if (id === 'in2') { put('a','9♣',-.42,.06); put('b','Q♦',.42,.06,{delay:.4}); demo.chips('m',600,0,.0,{tall:true,from:mine}); demo.after(2.6,() => demo.chips('m',600,.42,-.3,{tall:true,from:mine})); }
        if (id === 'in3') { cast.act('don','proud',2.8); demo.after(3,() => cast.act('don','nervous',3)); }
        if (id === 'in4') { demo.clear(); put('s','Q♦',0,-.06); demo.after(2.8,() => demo.sweep(k => k === 's')); demo.after(3.3,() => put('t','3♣',0,-.06)); }
        if (id === 'ho1') { put('m0','A♥',-.15,.32); put('m1','K♥',.15,.324,{delay:.2}); put('h0','2♣',-.15,-.5,{up:false,delay:.4}); put('h1','9♠',.15,-.5,{up:false,delay:.6}); ['Q♥','J♥','3♣','T♥','8♦'].forEach((c,i) => put('b'+i,c,(i-2)*.32,-.1,{delay:1.2+i*.35})); }
        if (id === 'ho2') { demo.chips('m',1500,-.7,.2,{tall:true,from:mine}); demo.chips('h',1500,-.7,-.36,{tall:true,from:his,delay:.5}); }
        if (id === 'ho3') { put('h0','2♣',-.15,-.5,{up:true}); demo.after(2.6,() => { put('r0','8♦',.52,.3,{lift:.02}); put('r1','T♥',.82,.3,{lift:.02,delay:.3}); }); }
        if (id === 'heat') { cast.act('muscle-0','proud',5); knock(.4); }
    }

    function start(which = '') {
        active = true; time = 0; last = performance.now(); match = game = null; close = jolt = 0; stake = 0;
        kind = which || pickDon(read()); try { localStorage.setItem(LAST,kind); } catch { /* private mode */ }
        cast.reset(); props.clear(); demo.clear(); demo.root.visible = false; props.root.visible = true; pin('mine'); pin('his'); room.mood(0);
        for (const m of ['muscle-0','muscle-1']) cast.look(m,0,1.4);
        scene.add(player.container); pos.set(0,.4,DESK.rz+.55); player.headingYaw = Math.PI; player.container.rotation.set(0,Math.PI,0);
        ui.untag(); ui.status(house.cash,{heat:0,dares:[]});
        fresh = true; if (seen) { room.lamp(1,true); offer(); } else { seen = true; roll('enter',offer); }
    }
    const read = () => { try { return localStorage.getItem(LAST); } catch { return ''; } };
    function stop() { active = false; film.stop(); showing = null; props.clear(); demo.clear(); pin('mine'); pin('his'); match = game = null; ui.duel(); ui.untag(); }
    function offer() {
        const most = Math.min(house.cash,LIMITS.don); bid = clamp(bid || DON_MIN,DON_MIN,most);
        ui.sign(''); ui.line(''); cast.rest('don','sit');
        ui.card({kicker:t('lw.rat.don'),title:t('dn.game.'+kind),from:t('dn.offer'),lines:[t('dn.brief.'+kind),t('dn.stakes')],
            amount:{value:bid,min:DON_MIN,max:most,cap:LIMITS.don,set:n => { bid = n; }},
            actions:[{id:'play',label:t('dn.sit'),detail:() => '◉ '+money(bid)+' → '+money(bid*2),run:() => bid > house.cash/2 ? sureSeat() : seat()},{id:'help',label:t('dn.explain'),kind:'is-plain',run:() => roll(kind,offer)}],
            quit:{label:t('dn.go'),run:() => finish('')},focus:'play'});
    }
    const sureSeat = () => ui.card({kicker:t('lw.rat.don'),title:t('dn.sure'),lines:[t('lw.sure',{n:money(bid)})],actions:[{label:t('dn.sit'),detail:'◉ '+money(bid),kind:'is-quit',run:seat}],quit:{id:'no',label:t('lw.back'),kind:'heist-back is-go',run:offer},cancel:offer,focus:'no'});
    function seat() {
        house.cash -= bid; match = new DonMatch(bid); game = new TABLES[kind](match); tricked = 0;
        ui.sign(t('dn.game.'+kind)); paint(); props.chips('mine',match.mine,.98,.5,{from:mine,tall:true}); props.chips('his',match.his,.98,-.5,{from:his,tall:true}); say('start',2);
        for (let i=0;i<7;i++) props.card('deck'+i,'A♠',-1.12,-.3,{up:false,lift:i*.004,yaw:.12,from:new T.Vector3(-1.12,.1,-.6)});
        next();
    }
    /** Stacks, the rope between them, the Don's patience and how far the night has gone. */
    function paint() {
        ui.duel(match); if (!match) return;
        ui.status(house.cash,{heat:match.heat,dares:[0,1,2].map(i => ({label:t('dn.phase.'+i),need:1,have:match.phase > i ? 1 : 0})).slice(0,match.phase+1)});
        props.chips('mine',match.mine,.98,.5,{tall:true}); props.chips('his',match.his,.98,-.5,{tall:true}); props.chips('pot',match.pot,kind === 'holdem' ? -.98 : .98,kind === 'holdem' ? .2 : 0,{from:mine,tall:true});
        ui.tag('pot',match.pot ? t('lw.pot')+' ◉ '+money(match.pot) : '',kind === 'holdem' ? spot(-.98,.42) : spot(.72,.02),'is-pot');
    }

    // --- between two hands ------------------------------------------------------------------
    function next(text = '', tone = '') {
        const rose = match.begin();
        if (rose) { room.mood(match.phase/2); room.flicker(.8); knock(.8); close = 2.6; say('phase.'+match.phase,1,1,3.6); }
        paint(); between(text || (rose ? t('dn.rose',{n:money(match.minimum)}) : t('dn.ready')),tone);
    }
    function between(line = '', tone = '') {
        const min = match.minimum, max = Math.min(match.mine,match.his); stake = clamp(stake || min,min,max);
        ui.line(line,tone);
        const again = () => between(line,tone), help = {id:'help',label:'?',kind:'is-plain is-small',run:() => roll(kind,() => { table(); again(); })}, out = {id:'leave',label:t('dn.walk'),kind:'is-quit',run:() => walk(again)};
        if (kind !== 'blackjack') return ui.bar([{id:'deal',label:t('lw.deal'),detail:t('dn.ante',{n:money(min)}),run:deal},help,out],{cancel:() => walk(again),focus:'deal'});
        const step = Math.max(1,Math.round(match.stake/20)), go = () => stake < max || max === min ? deal() : confirm(stake,deal,again);
        ui.tag('count',t('dn.count.'+game.count)+'  '+game.shoe.length,spot(-1.34,-.5));
        ui.bar([{id:'deal',label:t('lw.deal'),detail:() => '◉ '+money(stake),run:go},
            {id:'less',label:'−',kind:'is-plain is-small',off:stake <= min,run() { stake = Math.max(min,stake-step); again(); }},
            {input:true,value:stake,min,max,set:n => { stake = n; },enter:go},
            {id:'more',label:'+',kind:'is-plain is-small',off:stake >= max,run() { stake = Math.min(max,stake+step); again(); }},help,out],{cancel:() => walk(again),focus:'deal'});
    }
    function table() { ui.sign(t('dn.game.'+kind)); paint(); }
    function confirm(n, run, back) {
        ui.line(t(n >= match.mine ? 'lw.sureAll' : 'lw.sure',{n:money(n)}),'is-lost');
        ui.bar([{id:'no',label:t('lw.back'),run:back},{id:'yes',label:t('lw.yes'),detail:'◉ '+money(n),kind:'is-quit',run}],{cancel:back,focus:'no'});
    }
    /** Nobody walks out for free. */
    function walk(back) {
        const keep = Math.floor(match.mine/2);
        ui.line(t('dn.walkSure',{n:money(match.mine-keep)}),'is-lost');
        ui.bar([{id:'no',label:t('lw.back'),run:back},{id:'yes',label:t('dn.walk'),detail:'◉ '+money(keep),kind:'is-quit',run() { house.cash += keep; say('walk'); ui.bar([]); after(1.8,() => finish('walked')); }}],{cancel:back,focus:'no'});
    }
    function deal() {
        ui.line(''); ui.bar([]); ui.untag(); tricked = 0; fast = false; logged = 0; shown = {};
        props.sweep(k => !k.startsWith('deck')); pin('mine'); pin('his'); cast.rest('don','sit');
        const events = game.deal(stake); cast.act('don','deal',1.4); paint();
        let wait = .2; for (const e of events) { after(wait,() => { ui.line(t('dn.event.'+e)); say(e,1,1,2.6); if (e !== 'fresh') knock(.5); }); wait += 1.7; }
        after(wait,{blackjack:() => layBlackjack(true),indian:layIndian,holdem:layHoldem}[kind]);
    }
    const outcome = () => t(game.result === 'Lost' ? 'dn.end.lost' : 'lw.result.'+game.result);
    /** Pays out, lets the Don have his word and offers the next hand, or ends the night. */
    function settle(text) {
        const won = game.result === 'Won' || game.result === 'Blackjack', even = game.result === 'Push';
        ui.tag('next');
        cast.act('don',won ? 'nervous' : even ? 'sit' : 'cheer',2.4); if (won) { gameSfx.tutorialSound('success'); knock(.35); } if (!even) say(won ? 'lose' : 'win',4,.6);
        paint();
        if (match.over) { ui.line(text,won ? 'is-won' : 'is-lost'); ui.bar([]); return after(2.6,() => { const beaten = match.won; roll(beaten ? 'beaten' : 'taken',() => finish(beaten ? 'won' : 'lost')); }); }
        after(.7,() => next(text,won ? 'is-won' : even ? '' : 'is-lost'));
    }
    function finish(how) { if (how === 'won') house.cash += match.mine; const prize = match?.stake ?? 0; stop(); leave(how,prize); }

    // --- tricks -----------------------------------------------------------------------------------
    const tricks = {
        blackjack:() => [['peek',0,() => game.peek()],['sleeve',.06,() => game.sleeve()]],
        indian:() => [['stare',null,() => game.stare()],['mirror',.04,() => game.mirror(),game.known],['swap',.1,() => game.swap()]],
        holdem:() => [['hole',0,() => game.peek(),!!game.seen],['rig',.1,() => game.rig(),!game.riggable]]
    };
    const open = () => tricks[kind]().filter(([id,,,off]) => !off && !match.used.has(id));
    const trickButton = back => ({id:'tricks',label:t('dn.tricks'),detail:t('dn.left',{n:open().length}),kind:'is-quit',off:!open().length,run:() => trickMenu(back)});
    const helpButton = back => ({id:'help',label:'?',kind:'is-plain is-small',run:() => { const tell = don.rest, words = document.querySelector('.lw-line').textContent; roll(kind,() => { table(); tags(); if (kind === 'indian') { pin('his',game.his); pin('mine',game.yours); brows.mine.userData.open = game.known; } cast.rest('don',tell); ui.line(words); back(); }); }});
    function trickMenu(back) {
        ui.line(t('dn.tricksHint'));
        ui.bar([...tricks[kind]().map(([id,extra,run,off]) => ({id,label:t('dn.trick.'+id),detail:match.used.has(id) ? t('dn.usedUp') : extra === null ? t('dn.trick.stareHint') : t('dn.risk',{n:Math.round(match.risk(extra)*100)}),kind:'is-plain',off:off || match.used.has(id),run:() => attempt(id,run,back)})),
            {id:'back',label:t('lw.back'),kind:'is-go',run() { ui.line(''); back(); }}],{cancel:back});
    }
    function attempt(id, run, back) {
        ui.bar([]); ui.line('…'); if (id !== 'stare') { gameSfx.heistSound('swipe'); }
        after(.75,() => {
            const got = run(); paint();
            if (id === 'stare') { cast.rest('don',got || 'sit'); close = 1.8; ui.line(t('dn.stared.'+got),'is-won'); say('stare'); return after(1.9,back); }
            if (!got) return back();
            if (got.caught) {
                knock(1); room.flicker(.5); close = 1.6; cast.act('don','proud',1.8); ui.line(t('dn.caught'),'is-lost'); say('caught',3,1,3.2);
                if (kind === 'holdem' && game.palmed && !tricked) { tricked = 1; after(1.9,() => { ui.line(t('dn.event.palm')); cast.act('don','sneak',1.3); gameSfx.casinoCard(); }); }
                if (got.searched) return after(2,() => { for (const m of ['muscle-0','muscle-1']) cast.act(m,'tense',2.6); room.flicker(1); knock(1); gameSfx.playMeow(); ui.line(t('dn.searched',{n:money(got.fee)}),'is-lost'); paint(); after(2.6,back); });
                return after(tricked === 1 ? (tricked = 2,3.6) : 2.1,back);
            }
            ui.line(t('dn.did.'+id),'is-won');
            if (id === 'peek') { game.peeked.forEach((c,i) => props.card('next'+i,c,-1.0+i*.25,.12,{lift:.01,delay:i*.2,size:.8,from:new T.Vector3(-1.12,.05,-.3)})); ui.tag('next',t('dn.next'),spot(-.86,.36)); }
            if (id === 'sleeve') { props.sweep(k => k.startsWith('p') || k.startsWith('next')); ui.tag('next'); return after(.35,() => layBlackjack()); }
            if (id === 'mirror') brows.mine.userData.open = true;
            if (id === 'swap') { pin('his',game.his); tags(); cast.act('don','sly',1.2); }
            if (id === 'hole') props.card('h0',game.his[0],-.17,-.62,{up:true});
            if (id === 'rig') return after(.4,() => pickNext(back));
            tags(); after(1.3,back);
        });
    }
    function pickNext(back) {
        game.picks.forEach((c,i) => props.card('rig'+i,c,(game.board.length-2)*.36+i*.42,-.08,{size:1.22,lift:.03,delay:i*.2,from:new T.Vector3(-1.12,.05,-.3)}));
        ui.line(t('dn.pick'));
        const plain = c => (c[0] === 'T' ? '10' : c[0])+c[1];
        ui.bar(game.picks.map((c,i) => ({id:'pick'+i,label:plain(c),kind:'is-go',run() { game.choose(i); props.sweep(k => k.startsWith('rig')); ui.line(t('dn.picked',{n:plain(c)}),'is-won'); ui.bar([]); after(.8,back); }})),{number:true});
    }

    // --- blackjack ----------------------------------------------------------------------------------
    const row = (cards, i, k) => (i-(cards.length-1)/2)*k;
    function tags() {
        if (kind === 'blackjack' && game.cards) { ui.tag('me',String(total(game.cards)),spot(-.6,.56)); ui.tag('him',game.done ? String(total(game.dealer)) : total([game.dealer[0]])+' + ?',spot(-.6,-.62)); ui.tag('count',t('dn.count.'+game.count)+'  '+game.shoe.length,spot(-1.34,-.5)); }
        if (kind === 'indian') ui.tag('him',game.his.replace('T','10'),into => into.copy(brows.his.position).setX(brows.his.position.x+.34)), ui.tag('me',game.known || game.done ? t('dn.yourCard',{n:game.yours.replace('T','10')}) : t('dn.unknown'),spot(-.62,.66));
        if (kind === 'holdem') { const r = game.rank?.(game.yours); ui.tag('me',r ? t('lw.hand.'+HANDS.indexOf(r.name)) : t('lw.yours'),spot(-.62,.5)); }
    }
    function layBlackjack(first = false) {
        paint(); let wait = 0; const put = (k,c,x,z,up,gap) => { if (props.card(k,c,x,z,{up,delay:wait,size:1.22,from:new T.Vector3(-1.12,.05,-.3)})) wait += gap; };
        game.cards.forEach((c,i) => put('p'+i+c,c,row(game.cards,i,.27),.42+i*.004,true,.25));
        game.dealer.forEach((c,i) => { if (i < 2 || game.done) put('d'+i,c,row(game.dealer,i,.36),-.44,i !== 1 || game.done,i ? .8 : .25); });
        if (!first) props.sweep(k => k.startsWith('next') && !game.peeked.length);
        ui.bar([]); cast.act('don','deal',.8);
        after(wait+.35,() => { tags(); if (game.done) settle(outcome()+'   '+total(game.cards)+' : '+total(game.dealer)); else turnBlackjack(); });
    }
    function turnBlackjack() {
        if (game.done) return layBlackjack();
        ui.bar([...game.actions.map(a => ({id:a,label:t('lw.act.'+a),detail:a === 'Double' ? '◉ '+money(game.bet) : '',kind:a === 'Double' ? 'is-plain' : 'is-go',run() { ui.line(''); if (game.peeked.length && a !== 'Stand') { props.sweep(k => k.startsWith('next')); ui.tag('next'); } game.play(a); layBlackjack(); }})),trickButton(turnBlackjack),helpButton(turnBlackjack)]);
    }

    // --- both poker games --------------------------------------------------------------------------------
    function layIndian() { pin('his',game.his); after(.4,() => { pin('mine',game.yours); brows.mine.userData.open = false; brows.mine.userData.turn = Math.PI; }); after(1.1,() => { cast.rest('don',game.tell); tags(); replay(); }); }
    function layHoldem() {
        for (let i=0;i<2;i++) { props.card('m'+i,game.yours[i],(i-.5)*.35,.5+i*.004,{size:1.22,delay:i*.3,from:new T.Vector3(-1.12,.05,-.3)}); props.card('h'+i,game.his[i],(i-.5)*.34,-.62,{size:1.1,up:false,delay:.15+i*.3,from:new T.Vector3(-1.12,.05,-.3)}); }
        after(1.1,() => { tags(); replay(); });
    }
    /** What happened since the cat's last move, one beat at a time and in words. */
    function replay() {
        if (!active || !game) return;
        const e = game.log[logged++], beat = fast ? .35 : 1.3;
        if (!e) return game.done ? showdown() : turnPoker();
        if (e.who === 'house') {
            const n = [0,3,4,5][e.n]; let wait = 0;
            game.board.slice(0,n).forEach((c,i) => { if (props.card('b'+i,c,(i-2)*.36,-.08,{size:1.22,delay:wait,from:new T.Vector3(-1.12,.05,-.3)})) wait += .3; });
            ui.line(t('lw.street.'+e.n)); cast.rest('don','sit');
            return after(wait+beat*.6,() => { if (e.n === game.street) tags(); replay(); });
        }
        const me = e.who === 'mine';
        ui.line(t('lw.did.'+(e.all && e.did === 'Raise' ? 'AllIn' : e.did),{name:me ? t('lw.you') : t('lw.rat.don'),n:money(e.n)}));
        if (e.n) gameSfx.casinoClick();
        paint();
        if (!me) { if (e.did === 'Raise') { say('raise',3,.6); if (e.all || e.n > match.pot/2) knock(.4); cast.act('don','proud',1.4); } if (e.did === 'Fold') cast.rest('don','folded'); }
        after(me ? .55 : beat,replay);
    }
    function turnPoker() {
        if (game.done) return replay();
        paint(); tags();
        const go = (a, n) => { ui.bar([{id:'fast',label:t('lw.faster'),kind:'is-plain',run() { fast = true; ui.bar([]); }}]); fast = false; game.play(a,n); replay(); };
        const all = game.owe+game.room;
        if (kind === 'indian' && !game.owe && house.met('don-indian')) ui.line(t('dn.readHim'));
        ui.bar([...game.actions.map(a => ({id:a,label:t('lw.act.'+a),detail:a === 'Call' ? '◉ '+money(Math.min(game.owe,match.mine)) : a === 'AllIn' ? '◉ '+money(all) : a === 'Raise' ? t('lw.anyAmount') : '',kind:a === 'Fold' || a === 'AllIn' ? 'is-quit' : a === 'Raise' ? 'is-plain' : 'is-go',
            run:() => a === 'Raise' ? raise(go) : a === 'AllIn' ? confirm(all,() => go(a),turnPoker) : go(a)})),trickButton(turnPoker),helpButton(turnPoker)],{focus:game.owe ? 'Call' : 'Check'});
    }
    function raise(go) {
        const max = game.room; let by = Math.min(max,game.ante); const step = Math.max(1,Math.round(match.stake/20));
        const send = () => by >= max || by > match.mine/2 ? confirm(game.owe+by,() => go('Raise',by),turnPoker) : go('Raise',by);
        const bar = () => ui.bar([{id:'raise',label:t('lw.act.Raise'),detail:() => '+ ◉ '+money(by),run:send},{id:'less',label:'−',kind:'is-plain is-small',off:by <= 1,run() { by = Math.max(1,by-step); bar(); }},{input:true,value:by,max,set:n => { by = n; },enter:send},{id:'more',label:'+',kind:'is-plain is-small',off:by >= max,run() { by = Math.min(max,by+step); bar(); }},{id:'pot',label:t('lw.pot'),kind:'is-plain',detail:'+ ◉ '+money(Math.min(max,match.pot)),run() { by = Math.min(max,match.pot); bar(); }},{id:'back',label:t('lw.back'),kind:'is-quit',run:turnPoker}],{cancel:turnPoker});
        ui.line(t('lw.raiseBy',{n:money(max)})); bar();
    }
    /** Both hands are always turned over, so nobody has to wonder. */
    function showdown() {
        ui.bar([]); const won = game.result === 'Won', even = game.result === 'Push', who = game.folded ? t(game.folded === 'mine' ? 'dn.youFold' : 'dn.heFolds')+'  ' : '';
        const plain = c => (c[0] === 'T' ? '10' : c[0])+c[1];
        if (kind === 'indian') {
            brows.mine.userData.open = true; gameSfx.casinoCard(); tags();
            return after(1.2,() => settle(who+plain(game.yours)+' : '+plain(game.his)+'   '+outcome()+(game.fee ? '   '+t('dn.fee',{n:money(game.fee)}) : '')));
        }
        for (let i=0;i<2;i++) props.card('h'+i,game.his[i],(i-.5)*.34,-.62,{up:true,delay:.2+i*.4});
        const a = game.rank(game.yours), b = game.rank(game.his), name = r => r ? t('lw.hand.'+HANDS.indexOf(r.name)) : '';
        after(1.4,() => { if (b) ui.tag('him',name(b),spot(-.62,-.62)); if (a) ui.tag('me',name(a),spot(-.62,.5)); });
        after(2.2,() => settle(who+(won ? t('lw.youWon') : even ? t('lw.splitPot') : t('lw.ratWon',{name:t('lw.rat.don')}))));
    }

    // --- every frame ---------------------------------------------------------------------------------------
    function frame(dt, renderer) {
        if (dt) bestiary.see('don');
        const now = performance.now(), delta = dt || (ui.visible ? Math.min(.05,(now-last)/1000) : 0);
        last = now; time += delta;
        if (delta) { props.update(film.active ? 0 : delta); if (film.active) demo.update(delta); cast.animate(delta); close = Math.max(0,close-delta); }
        pinCards(delta); room.animate(delta,time);
        let cut = fresh;
        if (film.active) cut = film.frame(delta,eye,aim,camera.aspect);
        else {
            const wide = clamp(1.6/camera.aspect,1,1.75);
            if (close) { eye.set(.46,1.38,.45*wide); aim.set(.1,1.4,THRONE.z); }
            else { eye.set(0,1.42+.42*wide,1.6+1.3*wide); aim.set(0,(kind === 'indian' ? 1.02 : .93)-.12*(wide-1),-.7); }
        }
        const blend = cut || film.active ? 1 : 1-Math.exp(-delta*(close ? 7 : 4));
        camera.position.lerp(eye,blend); focus.lerp(aim,blend); fresh = false;
        jolt = Math.max(0,jolt-delta*1.6); if (jolt) { camera.position.x += jolt*.06*Math.sin(time*67); camera.position.y += jolt*.05*Math.sin(time*53); }
        camera.position.y = Math.min(camera.position.y,LAIR.height-.3); camera.position.z = Math.min(camera.position.z,LAIR.front-.15);
        camera.lookAt(focus); camera.updateMatrixWorld(); cast.cull(camera,room.lit); ui.frame(delta,camera,tip); renderer.render(scene,camera);
    }
    return {scene,ready:cast.ready,cast,start,stop,frame,use:() => film.active && film.skip(),
        get active() { return active; },get filming() { return film.active; },get match() { return match; },get game() { return game; },get kind() { return kind; }};
}
