import * as T from 'three';
import {bestiary,regularPage} from './bestiary.js';
import {t} from '../i18n/index.js';
import {casinoPanel,money} from '../ui/casinoPanel.js';
import {gameSfx} from '../systems/gameSfx.js';
import {noteCasino} from '../systems/achievements.js';
import {createCasinoRoom} from './casinoRoom.js';
import {createCast} from './casinoCast.js';
import {createTableProps} from './casinoTable.js';
import {createMischief} from './casinoMischief.js';
import {createCasinoFilm} from './casinoFilm.js';
import {applyEquippedHat} from './catHats.js';
import {isCoatUnlocked,isHatUnlocked,setEquippedCoat,setEquippedHat,unlockCoat,unlockHat} from './wardrobe.js';
import {createGames} from './casinoGames.js';
import {createDonLair} from './donLair.js';
import {DON_INVITE,DON_MIN} from './donRules.js';
import {BUY_IN,DARE_PRIZE,DEBT,FINE,GOODS,LIMITS,LOAN,openPurse,Visit} from './casinoRules.js';
import {chairOf,DOOR,GATE,guests,nearestSpot,pushOut,ROOM,spots,STAGE} from './casinoLayout.js';

const {clamp,damp,lerp,smoothstep} = T.MathUtils;
const BEST = 'lucky-whisker-best', PURSE = 'lucky-whisker-purse', LOOT = [30,70];

/** An evening at the Lucky Whisker: walking about, talking to the rats, and everything between two hands of cards. */
export function createCasino({player,camera,look,hooks,useLabel,load}) {
    const room = createCasinoRoom(), {scene} = room, cast = createCast(scene), props = createTableProps(room);
    const pos = player.container.position, eye = new T.Vector3(), aim = new T.Vector3(), focus = new T.Vector3(), spot = new T.Vector3(), chest = new T.Vector3();
    let active = false, time = 0, last = 0, film = '', near = null, view = null, fresh = true;
    let visit = new Visit(), cash = 0, zen = false, best = BUY_IN, wins = 0, paw = 0, meals = 0, wanted = false, lessons = new Set();
    let safe = 0, gift = 0, entered = 0, seen = false, wager = 50, jolt = 0;
    let lair = null, escort = null, met = '';
    let thief = null, prowl = 60, chatter = 6, slap = null, after = null;

    const catMouth = into => into.set(pos.x,pos.y+.62,pos.z);
    /** One of `count` lines, sometimes. Rats that never shut up are no fun. */
    function say(who, base, count = 1, chance = 1, seconds = 2.3) {
        if (Math.random() > chance) return;
        const rat = cast.get(who);
        ui.bubbles.say(who,t(count > 1 ? base+'.'+(Math.random()*count|0) : base),rat ? rat.mouth : catMouth,seconds);
        if (rat) gameSfx.playRatSqueak();
    }
    const band = hooks.band;
    const ui = casinoPanel({hooks,use,onPick:(x,y,press) => games.pick(x,y,press)});
    const house = {props,cast,ui,room,camera,say,
        get cash() { return cash; }, set cash(n) { cash = n; paint(); },
        get visit() { return visit; }, get wanted() { return wanted; },
        toast:(text,seconds) => ui.toast(text,seconds),
        view(kind, where) {
            view = {kind,where}; near = null; ui.prompt(''); if (kind === 'talk') { ui.sign(''); ui.line(''); }
            const c = kind === 'table' ? chairOf(where) : kind === 'slot' ? {x:where.x-.98,z:where.z} : pos;
            pos.set(c.x,kind === 'table' ? .27 : 0,c.z);
            player.headingYaw = kind === 'slot' ? Math.PI/2 : kind === 'table' ? Math.PI : Math.atan2(where.x-pos.x,where.z-pos.z);
            player.container.rotation.set(0,player.headingYaw,0);
        },
        stand() {
            const from = view; view = null; ui.close(); ui.sign(''); ui.line(''); pos.y = 0;
            if (from?.kind === 'table') { pos.z += .3; look.yaw = 0; } else if (from?.kind === 'slot') { pos.x -= .2; look.yaw = -Math.PI/2; }
            pushOut(pos); fresh = false;
        },
        /** True the first time in a visit, so that every trick is explained once. */
        met(id) { if (lessons.has(id)) return false; lessons.add(id); return true; },
        dare(id) {
            for (const d of visit.note(id)) {
                cash += DARE_PRIZE; room.cheer(2); gameSfx.tutorialSound('success');
                ui.toast(t('lw.dareDone',{dare:t('lw.dare.'+d.id),n:DARE_PRIZE}),4);
                if (visit.swept) after = {left:4.2,run:() => ui.toast(t('lw.summoned'),5)};
            }
            paint();
        },
        suspect(n) {
            wanted ||= visit.suspicion(n);
            say('bouncer','lw.say.eye',2,.7); cast.act('bouncer','tense',1.4); paint();
        },
        /** Called after every round that ends, won or lost. */
        played(won) { meals++; if (won) wins++; visit.behaved(); if (!zen && cash > best) localStorage.setItem(BEST,String(best = cash)); paint(); },
        trouble() { if (wanted) fine(); else if (cash < 1) broke(); },
        shake(n) { jolt = n; },
        paw(loud) { paw = loud ? .5 : .34; }
    };
    const mischief = house.mischief = createMischief({props,cast,ui,room,say});
    const games = createGames(house);
    props.onSound = kind => { if (kind === 'chip') gameSfx.casinoClick(); else gameSfx.casinoCard(); };
    const films = createCasinoFilm({cast,room,escort:{
        walk(u) { const z = -2.9-2.9*u; pos.set(GATE.x,Math.abs(Math.sin(u*26))*.02,z); player.container.rotation.set(0,Math.PI,0); for (const [id,s] of [['bouncer',-1],['guard',1]]) { const r = cast.get(id); r.holder.position.set(GATE.x+s*.78,0,z+.25); r.holder.rotation.y = 0; r.turn = null; r.home.yaw = 0; } },
        gate(u) { const k = smoothstep(u,.12,.7); room.gate.forEach((leaf,i) => { leaf.rotation.y = (i ? -1 : 1)*k*1.5; }); pos.z = -5.8-.9*u; }
    }});
    const paint = () => { ui.status(cash,visit,safe); if (!zen && active) keep(); };
    /** Chips wait for the next visit. Zen chips are marks and go back to the yard instead. */
    function keep() { try { localStorage.setItem(PURSE,JSON.stringify({chips:cash-visit.owed(cash),safe})); } catch { /* private mode */ } }
    function saved() { try { return JSON.parse(localStorage.getItem(PURSE)); } catch { return null; } }

    // --- arriving and leaving ---------------------------------------------------
    /** With `reel` the cat only watches the film. No marks change hands. */
    function start(isZen,reel = false) {
        active = true; zen = isZen || reel;
        visit = new Visit(); lessons = new Set(); wager = 50;
        ({chips:cash,safe,gift} = isZen ? {chips:BUY_IN,safe:0,gift:0} : openPurse(saved())); entered = cash+safe; wins = meals = 0; wanted = false; thief = null; slap = null; after = null; escort = null; met = ''; prowl = 55; chatter = 6;
        best = Math.max(BUY_IN,Number(localStorage.getItem(BEST)) || 0);
        cast.reset(); games.reset(); mischief.reset(); props.clear(); ui.reset(); ui.sign('');
        scene.add(player.container); player.container.visible = true;
        look.yaw = 0; look.pitch = .4; pos.set(0,0,5.7); player.headingYaw = Math.PI; player.container.rotation.set(0,Math.PI,0);
        time = last = 0; near = view = null; fresh = true;
        ui.hud.hidden = false; document.body.classList.add('in-casino'); paint(); keys();
        if (reel) { cash = 0; roll('intro'); } else if (!zen) opening();
        else {
            const decline = () => { ui.close(); hooks.finish(null); };
            ui.card({title:t('lw.invite.title'),lines:[t('lw.invite.text',{n:money(BUY_IN)})],actions:[{label:t('lw.invite.yes',{n:money(BUY_IN)}),run() { hooks.exchange(-BUY_IN); ui.close(); opening(); }}],quit:{label:t('lw.invite.no'),run:decline}});
        }
    }
    /** The film runs once per session. After that the cat is a regular and walks straight in. */
    function opening() { if (seen) return arrive(); seen = true; roll('intro'); }
    function stop() {
        if (!active) return;
        band.clear();
        active = false; film = ''; films.stop(); lair?.stop(); closeGate(); games.abort(); props.clear(); ui.reset(); ui.hud.hidden = true; ui.prompt('');
        document.body.classList.remove('in-casino');
    }
    const keys = () => ui.keys([]);
    function roll(name) { film = name; films.start(name,endFilm); view = null; ui.bubbles.clear(); ui.sign(''); ui.line(''); ui.untag(); }
    function endFilm(was) {
        film = ''; fresh = true; pos.y = 0;
        if (was === 'security') cashier(); else if (was === 'escort') void enterLair(); else arrive();
    }
    function arrive() {
        ui.sign(t('casino.title')); ui.line(t(gift === BUY_IN || !saved() ? 'lw.welcome' : gift ? 'lw.gift' : 'lw.back2',{n:money(cash)}));
        after = {left:7,run() { ui.line(''); ui.sign(''); }};
    }
    function broke() { roll('security'); pos.set(0,0,5.1); player.headingYaw = 0; }
    /** Three strikes. The bouncer takes a cut and the evening goes on. */
    function fine() {
        const paid = visit.fine(cash); cash -= paid; wanted = false; paint();
        pos.set(.9,0,5.4); view = null; player.headingYaw = Math.PI/2;
        const go = () => { house.stand(); if (cash < 1) broke(); };
        talk('bouncer',{title:t('lw.fine.title'),from:t('lw.fine.line'),lines:[t('lw.fine.text',{n:money(paid)})],actions:[{label:t('lw.fine.ok'),run:go}],cancel:go});
    }
    function cashier() {
        const owed = visit.owed(cash), left = cash-owed, gain = cash+safe-entered-visit.debt, stay = () => house.stand();
        const go = () => { paint(); ui.close(); hooks.finish(left); }, can = cash >= 1;
        house.view('talk',spots.find(s => s.id === 'cashier'));
        const lines = [t(zen ? 'lw.cash.zen' : cash ? 'lw.cash.saved' : safe ? 'lw.cash.safe' : 'lw.cash.gift',{n:money(BUY_IN)}),...(owed ? [t('lw.cash.debt',{n:money(owed)})] : [])], actions = [];
        if (can) actions.push({label:t('lw.keep'),run:stay});
        else if (!zen && !safe) actions.push({label:t('lw.cash.take',{n:money(BUY_IN)}),run() { cash = BUY_IN; entered = cash+safe; paint(); stay(); }});
        if (!zen) actions.push({label:t('lw.safe.title'),detail:'◉ '+money(safe),kind:'is-plain',run:vault});
        ui.card({kicker:t('lw.cashier'),title:t(cash ? 'lw.cash.title' : 'lw.cash.empty'),lines,
            stats:[[t(zen ? 'lw.cash.marks' : 'lw.chips'),money(left)],[t('lw.cash.visit'),(gain > 0 ? '+' : gain < 0 ? '−' : '')+money(Math.abs(gain))],[t('lw.cash.wins'),String(wins)]],
            actions:actions.length ? actions : [{label:t('zen.saveAndLeave'),run:go}],quit:actions.length ? {label:t(zen ? 'lw.cash.zenOut' : 'menu.mainMenu'),run:go} : null,cancel:can ? stay : go});
    }
    /** Chips in the safe cannot be bet, stolen or fined, so a bad night is never the end. */
    function vault() {
        let n = Math.max(1,Math.floor(cash/2));
        const shift = by => { cash -= by; safe += by; gameSfx.casinoClick(); paint(); vault(); };
        ui.card({kicker:t('lw.cashier'),title:t('lw.safe.title'),lines:[t('lw.safe.text')],stats:[[t('lw.chips'),money(cash)],[t('lw.safe.in'),money(safe)]],
            amount:{value:n,max:Math.max(1,cash,safe),set:v => { n = v; }},
            actions:[{label:t('lw.safe.put'),off:cash < 1,run:() => shift(Math.min(n,cash))},{label:t('lw.safe.out'),kind:'is-plain',off:safe < 1,run:() => shift(-Math.min(n,safe))}],quit:{label:t('lw.back'),run:cashier}});
    }

    // --- the Don ------------------------------------------------------------------------
    /** Only for cats with a name, or with money, and only once an evening. */
    const donReady = () => !met && cash >= DON_MIN && (visit.swept || cash >= DON_INVITE);
    const walkers = ['bouncer','guard'];
    /** Two of his rats come and fetch the cat. After a no they go back, and either of them will still open the door. */
    function tickEscort(dt) {
        if (!escort) {
            if (!donReady() || thief || after || cast.get('bouncer').path) return;
            escort = {state:'coming',time:0,again:0}; gameSfx.heistSound('door'); ui.toast(t('dn.coming'),4); return;
        }
        if (escort.state !== 'coming') return;
        escort.time += dt;
        if (!donReady()) return sendHome();
        if ((escort.again -= dt) <= 0) { escort.again = .45; walkers.forEach((id,i) => cast.run(id,{x:pos.x+(i ? .7 : -.7),z:pos.z+.2},2.7)); }
        const gap = Math.min(...walkers.map(id => { const p = cast.get(id).holder.position; return Math.hypot(p.x-pos.x,p.z-pos.z); }));
        if (gap < 1.15 || escort.time > 14) { walkers.forEach(id => { cast.stop(id); cast.look(id,pos.x,pos.z); }); escort.state = 'asked'; summons(true); }
    }
    function sendHome() { for (const id of walkers) { const r = cast.get(id), [x,z,yaw] = r.post; r.home.yaw = yaw; r.turn = null; cast.run(id,{x,z},2.2); } if (escort) escort.state = 'later'; }
    for (const id of walkers) { const {home} = cast.get(id); cast.get(id).post = [home.x,home.z,home.yaw]; }
    function closeGate() { room.gate.forEach(leaf => { leaf.rotation.y = 0; }); room.hush(false); }
    /** `came`: they walked up to the cat. Otherwise the cat walked up to one of them. */
    function summons(came, id = 'bouncer') {
        const later = () => { house.stand(); if (came) sendHome(); ui.toast(t('dn.waits'),4.5); }, p = cast.get(id).holder.position;
        talk(id,{title:t('dn.summons'),from:t('dn.escort'),lines:[t('dn.escortText')],at:{x:p.x,z:p.z},actions:[{label:t('dn.go.yes'),run() { house.stand(); escort = {state:'gone'}; roll('escort'); }}],quit:{label:t('dn.go.no'),run:later}});
    }
    async function enterLair() {
        const visitNow = visit;
        met = 'inside'; await load('don');
        if (!active || visit !== visitNow) return;
        closeGate(); theLair().start();
    }
    const theLair = () => lair ??= createDonLair({player,camera,ui,house,leave:leaveLair});
    /** Back at the red door. `how`: won, lost, walked, or empty when the cat never sat down. */
    function leaveLair(how, stake) {
        met = how; sendHome(); for (const id of walkers) { const r = cast.get(id), [x,z,yaw] = r.post; cast.stop(id); r.holder.position.set(x,0,z); r.holder.rotation.y = yaw; }
        scene.add(player.container); pos.set(GATE.x,0,-5.3); player.headingYaw = 0; player.container.rotation.set(0,0,0); look.yaw = Math.PI; view = null; fresh = true; ui.sign(''); ui.line(''); paint();
        if (!how) { escort = {state:'later'}; return house.stand(); }
        const won = how === 'won', {titles} = noteCasino({table:-1,cash,won:false,don:won}), prize = won && unlockHat('don',{silent:true});
        house.played(won); if (won) { room.cheer(6); cast.party(5); gameSfx.tutorialSound('success'); }
        if (cash < 1) return broke();
        talk('guard',{title:t('dn.end.'+how),from:t('dn.end.'+how+'Line'),lines:[...(won ? [t('dn.end.prize',{n:money(stake)})] : []),...(prize ? ['★ '+t('hat.don')] : []),...(titles.length ? ['★ '+titles.join('  ·  ')] : [])],actions:[{label:t('lw.onward'),run:house.stand}]});
    }

    // --- talking --------------------------------------------------------------------
    /** A wooden card beside the rat it belongs to. */
    function talk(id, {title = t('lw.rat.'+id),from,lines = [],actions = [],cancel = house.stand,quit = null,stay = false,amount = null,wide = false,at = null}) {
        if (!stay || !view) { const g = at ?? guests.find(g => g.id === id) ?? spots.find(s => s.id === id) ?? {x:5.5,z:-5.9}; house.view('talk',g); }
        if (cast.get(id)) cast.look(id,pos.x,pos.z);
        ui.card({title,from,lines,actions,cancel,quit,amount,wide});
    }
    const pay = (n, run) => ({detail:'◉ '+money(n),off:cash < n,run() { cash -= n; gameSfx.casinoClick(); run(); paint(); }});
    const done = (id, text, mood = 'cheer') => { house.stand(); if (cast.get(id)) { cast.act(id,mood,1.8); ui.bubbles.say(id,text,cast.get(id).mouth,3); gameSfx.playRatSqueak(); } };
    const swipe = id => ({label:t('lw.swipe'),detail:t('lw.risky'),kind:'is-plain',off:visit.swiped.has(id),run() {
        visit.swiped.add(id); house.paw(); gameSfx.heistSound('swipe'); gameSfx.playSkillHit(1);
        const loot = LOOT[0]+Math.floor(Math.random()*(LOOT[1]-LOOT[0])/5)*5;
        cash += loot; done(id,t('lw.say.ouch.'+(Math.random()*3|0)),'dizzy'); ui.toast(t('lw.loot',{n:loot})); house.suspect(1);
        if (wanted) after = {left:1.6,run:fine};
    }});
    const stakeBox = () => { wager = Math.max(1,Math.min(wager,cash,LIMITS.side)); return {value:wager,max:Math.max(1,Math.min(cash,LIMITS.side)),cap:LIMITS.side,set:n => { wager = n; }}; };
    const owned = g => g.kind === 'hat' ? isHatUnlocked(g.id) : isCoatUnlocked(g.id);
    async function wear(g) {
        if (g.kind === 'hat') { setEquippedHat(g.id); await applyEquippedHat(player.catModel,{roll:false}); }
        else { setEquippedCoat(g.id); await player.setCatModel(g.id); }
    }
    /** Slick takes chips from the purse first and from the safe after that. */
    function buy(g) {
        if (!owned(g)) {
            if (cash+safe < g.price) return;
            const out = Math.min(cash,g.price); cash -= out; safe -= g.price-out; paint();
            if (g.kind === 'hat') unlockHat(g.id,{silent:true}); else unlockCoat(g.id,{silent:true});
            gameSfx.tutorialSound('success'); room.cheer(3); ui.toast(t('lw.slick.sold',{item:t(g.kind+'.'+g.id)}),4);
        }
        wear(g).catch(console.error); done('slick',t('lw.slick.bye.'+(Math.random()*3|0)),'proud');
    }
    const menus = {
        slick:() => talk('slick',{from:t('lw.slick.line'),wide:true,actions:GOODS.map(g => ({label:t(g.kind+'.'+g.id),kind:owned(g) ? 'is-plain' : 'is-go',detail:owned(g) ? t('lw.slick.wear') : '◉ '+money(g.price),off:!owned(g) && (zen ? cash : cash+safe) < g.price,run:() => buy(g)})),quit:{label:t('lw.later'),run:house.stand}}),
        squint:() => talk('squint',{from:t('lw.squint.line'),actions:[
            {label:t('lw.squint.slot'),...pay(60,() => { visit.knows.add('hot'); done('squint',t('lw.squint.slotTip',{n:visit.hot+1}),'nervous'); ui.toast(t('lw.squint.slotTip',{n:visit.hot+1}),5); }),...(visit.knows.has('hot') ? {off:true} : {})},
            {label:t('lw.squint.cups'),...pay(40,() => { visit.alert = 3; done('squint',t('lw.squint.cupsTip'),'nervous'); })},
            {label:t('lw.squint.talk'),kind:'is-plain',run:() => done('squint',t('lw.gossip.'+(meals++%6)),'proud')},swipe('squint')],quit:{label:t('lw.later'),run:house.stand}}),
        vinnie:() => talk('vinnie',{from:t(visit.debt ? 'lw.vinnie.owe' : cash >= 300 ? 'lw.vinnie.rich' : 'lw.vinnie.line',{n:visit.debt}),actions:[
            visit.debt ? {label:t('lw.vinnie.pay'),...pay(visit.debt,() => { visit.debt = 0; done('vinnie',t('lw.vinnie.paid'),'proud'); })}
                : {label:t('lw.vinnie.loan',{n:LOAN}),detail:t('lw.vinnie.back',{n:DEBT}),off:cash >= 300,run() { visit.debt = DEBT; cash += LOAN; paint(); done('vinnie',t('lw.vinnie.deal'),'proud'); }},swipe('vinnie')],quit:{label:t('lw.later'),run:house.stand}}),
        dolly:() => talk('dolly',{from:t(visit.swept ? 'lw.dolly.done' : 'lw.dolly.line'),lines:[visit.dares.map(d => (d.have >= d.need ? '✓ ' : '• ')+t('lw.dare.'+d.id)+(d.need > 1 ? ' '+d.have+'/'+d.need : '')).join('\n')],amount:stakeBox(),actions:[
            ...['heads','tails'].map(side => ({label:t('lw.flip.'+side),detail:() => '◉ '+money(wager),off:cash < 1,run() {
                const won = Math.random() < .5; cash += won ? wager : -wager; if (won) wins++; paint(); gameSfx.tutorialSound(won ? 'success' : 'hint');
                done('dolly',t(won ? 'lw.flip.won' : 'lw.flip.lost'),won ? 'nervous' : 'cheer'); ui.toast((won ? '+' : '−')+money(wager)); if (cash < 1) after = {left:1.4,run:broke};
            }})),swipe('dolly')],quit:{label:t('lw.later'),run:house.stand}}),
        moe:() => talk('moe',{from:t('lw.moe.line'),lines:[t('lw.moe.rules')],amount:stakeBox(),actions:[{label:t('lw.moe.play'),detail:() => '◉ '+money(wager)+' → '+money(wager*2),off:cash < 1,run:startSlap},swipe('moe')],quit:{label:t('lw.later'),run:house.stand}}),
        guard:() => donReady() ? summons(false,'guard') : talk('guard',{from:t(met ? 'dn.guard.after' : 'dn.guard.closed'),lines:met ? [] : [t('dn.guard.how',{n:money(DON_INVITE)})],actions:[],quit:{label:t('lw.later'),run:house.stand}}),
        bouncer:() => donReady() && escort ? summons(false) : talk('bouncer',{from:t(visit.heat ? 'lw.bouncer.heat' : 'lw.bouncer.line'),actions:[{label:t('lw.bouncer.bribe'),...pay(80,() => { visit.heat = 0; done('bouncer',t('lw.bouncer.thanks'),'proud'); }),...(visit.heat && cash >= 80 ? {} : {off:true})}],quit:{label:t('lw.later'),run:house.stand}}),
        bar:() => { house.view('talk',{x:-7.45,z:-3.7,high:1.5}); ui.card({title:t('lw.bar.title'),from:t('lw.bar.line'),actions:[
            {label:t('lw.bar.milk'),detail:t('lw.bar.milkDoes')+' · ◉ 40',off:cash < 40,run() { cash -= 40; visit.slow = 3; drink('milk'); }},
            {label:t('lw.bar.fizz'),detail:t('lw.bar.fizzDoes')+' · ◉ 60',off:cash < 60,run() { cash -= 60; visit.sober = 3; drink('fizz'); }},
            {label:t('lw.bar.round'),detail:t('lw.bar.roundDoes')+' · ◉ 120',off:cash < 120,run() { cash -= 120; visit.insured = true; visit.heat = 0; cast.party(4); room.cheer(4); drink('round'); }}],quit:{label:t('lw.later'),run:house.stand}}); }
    };
    function drink(what) { paint(); house.stand(); cast.act('barkeep','cheer',1.4); ui.bubbles.say('barkeep',t('lw.bar.'+what+'Say'),cast.get('barkeep').mouth,3); gameSfx.tutorialSound('success'); }
    function tipBand() {
        if (!band.current) return;
        if (!band.queued && cash < 25) return ui.toast(t('lw.band.short'));
        house.view('talk',{x:STAGE.x,z:STAGE.z+.25,high:1});
        songPicker();
    }
    function songPicker() {
        const replacing = band.queued;
        ui.card({
            tone:replacing?'lw-requests is-editing':'lw-requests', wide:true, kicker:t('lw.band.live'), title:t(replacing?'lw.band.change':'lw.band.choose'),
            lines:[t(replacing?'lw.band.edit':'lw.band.cost')],
            actions:band.songs.map(song=>({
                id:'track-'+song.index, label:song.title, off:song===band.current || song===replacing,
                detail:song===band.current?'♫  '+t('lw.band.now'):
                    song===replacing?t('lw.band.next'):replacing?t('lw.band.free'):'◉ 25',
                run(){
                    if ((!replacing && cash<25) || !band.request(song,replacing)) return;
                    if (replacing) {
                        house.stand();
                        gameSfx.tutorialSound('success');
                        return;
                    }
                    cash-=25;
                    visit.heat=Math.max(0,visit.heat-1);
                    house.stand();
                    room.cheer(5); cast.party(3.5);
                    say('singer','lw.say.band',3,1);
                    gameSfx.tutorialSound('success');
                    house.dare('band');
                }
            })),
            quit:{label:t('lw.later'),run:house.stand}
        });
    }

    // --- red paws --------------------------------------------------------------------
    /** Moe slaps, the cat pulls away. He likes to bluff first. */
    function startSlap() {
        cash -= wager; paint();
        slap = {left:1.4+Math.random()*1.4,bluffs:Math.random()*3|0,state:'wait'};
        ui.line(t('lw.moe.wait')); ui.bar([{label:t('lw.moe.pull'),kind:'is-go',run:pull}]);
        view = {kind:'slap',where:guests.find(g => g.id === 'moe')};
        cast.look('moe',pos.x,pos.z); cast.rest('moe','crouch');
    }
    function pull() { if (slap && slap.state !== 'over') endSlap(slap.state === 'slap',slap.state === 'wait'); }
    function endSlap(won, early) {
        slap = {state:'over',left:1.1,won};
        cast.rest('moe','idle'); cast.act('moe',won ? 'dizzy' : 'cheer',1.6); house.paw();
        ui.bar([]); ui.line(t(won ? 'lw.moe.won' : early ? 'lw.moe.early' : 'lw.moe.lost'),won ? 'is-won' : 'is-lost');
        if (won) { cash += wager*2; wins++; gameSfx.tutorialSound('success'); house.dare('paw'); } else gameSfx.playSkillHit(1);
        paint();
    }
    function tickSlap(dt) {
        if (!slap || (slap.left -= dt) > 0) return;
        if (slap.state === 'over') { slap = null; house.stand(); if (cash < 1) broke(); return; }
        if (slap.state === 'slap') return endSlap(false);
        if (slap.bluffs-- > 0) { cast.act('moe','tense',.4); slap.left = .75+Math.random()*1.3; return; }
        slap.state = 'slap'; slap.left = .52; cast.act('moe','lunge',.5); gameSfx.heistSound('swipe'); ui.line('!','is-lost');
    }

    // --- the pickpocket ------------------------------------------------------------------
    function tickThief(dt) {
        const rat = cast.get('thief'), p = rat.holder.position;
        if (!thief) {
            if ((prowl -= dt) > 0 || cash < 10 || !rat.model) return;
            // He comes from the darkest corner behind the cat.
            const from = [[4.9,6.8],[-7.4,3.3],[7.2,-6.4]].map(([x,z]) => ({x,z})).filter(q => Math.hypot(q.x-pos.x,q.z-pos.z) > 4)[0];
            p.set(from.x,0,from.z); rat.holder.visible = true; thief = {state:'sneak',again:0};
            return;
        }
        thief.again -= dt;
        if (thief.state === 'sneak') {
            if (thief.again <= 0) { thief.again = .5; cast.run('thief',{x:pos.x,z:pos.z},2.9); }
            if (Math.hypot(p.x-pos.x,p.z-pos.z) < .85) {
                thief.loot = Math.min(200,Math.max(50,Math.round(cash*.12/5)*5)); cash -= thief.loot; thief.state = 'run'; paint();
                gameSfx.heistSound('swipe'); say('thief','lw.say.thief',2,1); ui.toast(t('lw.robbed',{n:thief.loot}),3.5);
                // Once around the tables first, or nobody would stand a chance.
                const away = [{x:-7.2,z:3.6},{x:7.1,z:-2.6},{x:5.6,z:6.3}].sort((a,b) => Math.hypot(b.x-pos.x,b.z-pos.z)-Math.hypot(a.x-pos.x,a.z-pos.z))[0];
                cast.run('thief',away,3.35); thief.turns = 1;
            }
        } else {
            if (Math.hypot(p.x-pos.x,p.z-pos.z) < .72 && thief.again < -.5) {
                const prize = thief.loot+50; cash += prize; ui.toast(t('lw.thiefCaught',{n:prize}),4); gameSfx.playSkillHit(3); room.cheer(2);
                say('thief','lw.say.sorry',2,1); noteCasino({table:-1,cash,won:false,thief:true}); cast.stop('thief'); cast.act('thief','dizzy',2.4); thief = {state:'out',left:2.4}; house.played(false); return;
            }
            if (thief.state === 'out') { if ((thief.left -= dt) <= 0) gone(); return; }
            if (!rat.path) { if (thief.turns-- > 0) cast.run('thief',DOOR,3.35); else { ui.toast(t('lw.thiefGone')); gone(); } }
        }
    }
    function gone() { cast.get('thief').holder.visible = false; cast.stop('thief'); thief = null; prowl = 80+Math.random()*50; }

    // --- on foot ----------------------------------------------------------------------------
    function use() {
        if (!active || ui.visible) return;
        if (lair?.active) return lair.use();
        if (film) return films.skip();
        const s = near;
        if (!s || !player.isDeployed) return;
        if (s.kind === 'table') games.sit(s.index);
        else if (s.kind === 'slot') games.sitSlot(s.index);
        else if (s.kind === 'cashier') cashier();
        else if (s.kind === 'band') tipBand();
        else menus[s.id]();
    }
    function move(dt) {
        player.update(dt,[],look.yaw,[],[],[],[]);
        pushOut(pos); pos.y = 0; player.container.rotation.set(0,player.headingYaw,0);
        near = nearestSpot(pos);
        if ((chatter -= dt) < 0) {
            chatter = 9+Math.random()*7;
            const close = [...cast.rats.values()].filter(r => r.holder.visible && r.id !== 'thief' && Math.hypot(r.holder.position.x-pos.x,r.holder.position.z-pos.z) < 3.4);
            if (close.length) say(close[Math.random()*close.length|0].id,'lw.idle',24,1,2.8);
        }
        tickThief(dt); tickEscort(dt);
        for (const r of cast.rats.values()) if (r.holder.visible && Math.hypot(r.holder.position.x-pos.x,r.holder.position.z-pos.z) < 2.6) bestiary.see(regularPage(r.id));
    }
    function place() {
        if (view) {
            const {kind,where:w} = view, wide = clamp(1.6/camera.aspect,1,1.7);
            if (w.id === 'snap') { eye.set(w.x,1.2+.62*wide,w.z+.85+.62*wide); aim.set(w.x,.72,w.z-.16); }
            else if (kind === 'table') { eye.set(w.x,1.0+.9*wide,w.z+1.75+.75*wide); aim.set(w.x,.66,w.z-.3); }
            else if (kind === 'slot') { eye.set(w.x-2.2*wide,1.68,w.z+.12); aim.set(w.x,1.32,w.z); }
            else {
                // Over the cat's shoulder, with the rat beside the card.
                const dx = w.x-pos.x, dz = w.z-pos.z, d = Math.hypot(dx,dz) || 1, ux = dx/d, uz = dz/d, side = camera.aspect > 1.1 && kind !== 'slap' ? -.85 : 0, far = 2.55;
                eye.set(clamp(w.x-ux*far-uz*.75,-7.9,7.9),w.high ?? 1.15,clamp(w.z-uz*far+ux*.75,-7,7)); aim.set(w.x+uz*side,(w.high ? w.high-.62 : .42)+(camera.aspect > 1.1 ? 0 : -.5),w.z-ux*side);
            }
        }
        else {
            const d = 3.1*clamp(1.35/camera.aspect,1,1.35), flat = Math.cos(look.pitch), dx = Math.sin(look.yaw)*flat, dz = Math.cos(look.yaw)*flat, dy = Math.sin(look.pitch);
            aim.set(pos.x,.55,pos.z);
            // Pull in rather than look through a wall.
            const room = Math.min(d,dx > 0 ? (ROOM.x-.35-aim.x)/dx : (aim.x+ROOM.x-.35)/(-dx || 1e-6),dz > 0 ? (ROOM.z-.35-aim.z)/dz : (aim.z+ROOM.z-.35)/(-dz || 1e-6),(ROOM.height-.5-aim.y)/dy);
            eye.copy(aim).addScaledVector(chest.set(dx,dy,dz),Math.max(.7,room)); aim.y = lerp(.55,.85,1-look.pitch);
        }
    }
    function frame(dt, renderer) {
        if (lair?.active) { ui.updateSong(null,null); return lair.frame(dt,renderer); }
        if (ui.updateSong(band.current,band.queued) && ui.choosingSong) {
            // Never turn a free edit into a paid prompt under the player's cursor.
            if (ui.editingSong && !band.queued) house.stand();
            else songPicker();
        }
        const now = performance.now(), busy = ui.visible;
        // Menus stop the yard's clock, but not the evening.
        const delta = dt || (busy ? Math.min(.05,(now-last)/1000) : 0);
        last = now; time += delta;
        if (delta) {
            if (after && (after.left -= delta) <= 0 && !ui.visible) { const {run} = after; after = null; run(); }
            if (!busy) { if (!film) move(delta); }
            props.update(delta); games.update(delta); tickSlap(delta);
            paw = Math.max(0,paw-delta);
            if (!film && !games.hushed) mischief.update(delta,view?.kind === 'table' ? view.where : null,games.shuffling);
            cast.animate(delta);
        }
        const chair = view?.kind === 'table';
        player.container.rotation.x = paw ? .5*Math.sin(Math.min(1,paw/.34)*Math.PI) : 0;
        if (chair) pos.y = .27;
        room.animate(delta,time,pos);
        let cut = fresh;
        if (film) cut = films.frame(delta,eye,aim,camera.aspect); else place();
        const blend = cut || film ? 1 : 1-Math.exp(-delta*(view ? 5 : 11));
        camera.position.lerp(eye,blend); focus.lerp(aim,blend); fresh = false;
        camera.position.y = Math.min(camera.position.y,ROOM.height-.4);
        jolt = Math.max(0,jolt-delta*1.8);
        if (jolt) { camera.position.x += jolt*.09*Math.sin(time*71); camera.position.y += jolt*.07*Math.sin(time*57); }
        camera.lookAt(focus); camera.updateMatrixWorld();
        cast.cull(camera,room.lit);
        if (!busy && !film && near?.kind==='band' && band.queued) ui.prompt(useLabel()+'  '+t('lw.band.change'));
        else if (!busy) ui.prompt(film ? '' : near ? useLabel()+'  '+t('lw.use.'+(near.kind === 'guest' ? 'talk' : near.kind === 'table' || near.kind === 'slot' ? 'game' : near.kind),{name:t(near.kind === 'guest' ? 'lw.rat.'+near.id : 'lw.game.'+near.id)}) : '');
        ui.frame(delta,camera,spot);
        renderer.render(scene,camera);
    }
    return {start,stop,frame,use,house,games,cast,scene,ready:cast.ready,get lair() { return theLair(); },
        /** Which music fits. */
        get mood() { return lair?.active ? 'don' : 'casino'; },
        get filming() { return !!film; },get balance() { return cash-visit.owed(cash); },get active() { return active; },get near() { return !!film || !!near || !!lair?.filming; }};
}
