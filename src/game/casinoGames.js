import {Vector3} from 'three';
import {t} from '../i18n/index.js';
import {money} from '../ui/casinoPanel.js';
import {noteCasino} from '../systems/achievements.js';
import {gameSfx} from '../systems/gameSfx.js';
import {unlockHat} from './wardrobe.js';
import {advise,Blackjack,DON_STAKE,LIMITS,plotCheat,Poker,pokerRank,shellLevels,shufflePlan,slotWin,spinSlot,total,REEL} from './casinoRules.js';
import {SLOTS,tables} from './casinoLayout.js';
import {createSnap} from './casinoSnap.js';

const HANDS = ['High card','Pair','Two pair','Three of a kind','Straight','Flush','Full house','Four of a kind','Straight flush'];
const ROBBED = [.15,.28,.36,.42], RIVALS = [null,'poker-0','poker-dealer','poker-1'], OPEN = [0,3,4,5];
const handName = name => t('lw.hand.'+HANDS.indexOf(name));

/** The five games. `house` owns the purse, the visit and the camera. */
export function createGames(house) {
    const {props,cast,ui,room,mischief} = house;
    const {after} = props;
    let index = 0, id = '', stake = 0, level = 0, streak = 0, before = 0, round = null, duel = null;
    let cups = null, slot = null, bank = 0;
    const mine = new Vector3(.62,.02,.98), theirs = new Vector3(0,.02,-.75);
    const dealer = () => id+'-dealer', gallery = () => [id+'-0',id+'-1'].filter(n => cast.get(n));
    const say = house.say, name = i => t('lw.rat.'+i);

    function sit(i) {
        index = i; id = tables[i].id; stake = 0; level = Math.min(level,3);
        props.clear(); ui.untag(); props.at(tables[i]);
        house.view('table',tables[i]);
        if (id === 'don') return donOffer();
        if (id === 'snap') return snap.offer();
        ui.sign(t('lw.game.'+id));
        betting(house.met('rules-'+id) ? t('lw.rules.'+id) : '');
    }
    function leave() { snap.abort(); cups = null; round = null; duel = null; slot = null; props.clear(); ui.untag(); for (const r of cast.rats.values()) r.hold = 0; house.stand(); }

    const snap = createSnap(house,() => leave());
    // --- betting --------------------------------------------------------------
    const stepOf = n => n < 100 ? 10 : n < 1000 ? 50 : n < 10000 ? 500 : 5000;
    /** Betting half the purse or more takes a second press. */
    function sure(amount, run, back) {
        if (amount < house.cash/2 || house.cash < 100) return run();
        ui.line(t(amount >= house.cash ? 'lw.sureAll' : 'lw.sure',{n:money(amount)}),'is-lost');
        ui.bar([{id:'no',label:t('lw.back'),run:back},{id:'yes',label:t('lw.yes'),detail:'◉ '+money(amount),kind:'is-quit',run}],{cancel:back});
    }
    /** The last chip is gone. Leaves the table as it is until the player has seen enough. */
    function bust(text) {
        const go = () => { leave(); house.trouble(); };
        ui.line(text,'is-lost'); ui.bar([{id:'broke',label:t('lw.cashier'),run:go}],{cancel:go});
    }
    function betting(line = '', tone = '', ended = false) {
        const min = 1, limit = id === 'poker' ? LIMITS.ante : LIMITS[id], cash = Math.min(house.cash,limit), poor = house.cash < min;
        stake = Math.max(min,Math.min(stake || Math.max(10,Math.min(100,Math.round(house.cash*.05/10)*10)),cash));
        ended ||= !!tone;
        ui.line(poor ? t('lw.poor') : line,tone);
        showStake();
        const again = () => betting(line,tone,ended), change = n => { stake = Math.max(1,Math.min(cash,n > 0 && stake < n ? n : stake+n)); again(); }, go = () => { showStake(); sure(stake,deal,again); }, info = shellLevels[level];
        ui.bar([
            {id:'deal',label:t(ended ? 'lw.next' : id === 'cups' ? 'lw.shuffle' : 'lw.deal'),detail:() => '◉ '+money(stake),run:go,off:poor},
            ...(id === 'cups' ? [{id:'level',label:t('lw.level.'+level),detail:t('lw.pays',{n:info.payout}),kind:'is-plain',run() { level = (level+1)%4; again(); }}] : []),
            {id:'less',label:'−',kind:'is-plain is-small',run:() => change(-stepOf(stake-1)),off:stake <= min},
            {input:true,value:stake,max:Math.max(1,cash),cap:limit,set:n => { stake = n; },enter:go},
            {id:'more',label:'+',kind:'is-plain is-small',run:() => change(stepOf(stake)),off:stake >= cash},
            {id:'leave',label:t('lw.stand'),kind:'is-quit',run:leave}
        ],{cancel:leave,focus:poor ? 'leave' : undefined});
    }
    const betSpot = () => id === 'cups' ? [0,.68] : id === 'poker' ? [-.42,.68] : [0,.7];
    function showStake() { if (!round?.done && !cups) { const [x,z] = betSpot(); props.chips('bet',house.cash >= stake ? stake : 0,x,z,{}); } }
    function deal() {
        before = house.cash; props.sweep(); ui.untag(); ui.line();
        props.chips('won',0); props.chips('pot',0);
        for (const n of [dealer(),...gallery()]) cast.rest(n,'sit');
        if (id === 'cups') return shuffle(stake);
        if (id === 'blackjack') { round = new Blackjack(house.cash,stake); round.spent = {}; props.chips('bet',0,0,0); dealt = new Set(); return syncBlackjack(true); }
        bank = Math.max(0,house.cash-LIMITS.poker); round = new Poker(house.cash-bank,stake); logged = 0; street = 0; props.chips('bet',0,0,0);
        startPoker();
    }
    /** Books a finished round, pays dares and titles, and offers the next one. */
    function settle(text, {table = index,natural = false,bluff = false,showdown = false,quiet = false} = {}) {
        let delta = house.cash-before;
        const back = house.visit.refund(-delta);
        if (back) { house.cash += back; delta += back; house.toast(t('lw.refund',{n:money(back)})); }
        const won = delta > 0;
        if (table === 0) streak = won ? streak+1 : 0;
        const hats = [], {visor} = noteCasino({table,cash:house.cash,won,streak,natural,bluff});
        if (visor && unlockHat('visor',{silent:true})) hats.push(t('lw.hat.visor'));
        if (showdown && unlockHat('aces',{silent:true})) hats.push(t('lw.hat.aces'));
        if (hats.length) house.toast('★ '+hats.join('  ·  '),4.5);
        house.played(won);
        if (won) {
            gameSfx.tutorialSound('success');
            if (delta >= stake*2) { room.cheer(2.4); for (const n of gallery()) cast.act(n,'cheer',2); }
            else cast.act(gallery()[Math.random()*2|0] ?? dealer(),'cheer',1.6);
            if (!quiet) say(dealer(),'lw.say.lose',3,.4);
        } else if (delta < 0 && !quiet) say(gallery()[Math.random()*2|0] ?? dealer(),'lw.say.win',4,.35);
        const [x,z] = betSpot();
        if (won) props.chips('won',Math.min(delta,5000),x+.42,z,{from:theirs});
        if (house.cash < 1) return bust(text+'   −'+money(Math.abs(delta)));
        if (house.wanted) { ui.bar([]); return after(1.3,() => { leave(); house.trouble(); }); }
        betting(text+'   '+(delta > 0 ? '+' : delta < 0 ? '−' : '±')+money(Math.abs(delta)),won ? 'is-won' : delta < 0 ? 'is-lost' : '',true);
    }

    // --- find the cheese ---------------------------------------------------------
    function shuffle(bet) {
        const info = shellLevels[level], plan = shufflePlan(level), slow = house.visit.slow > 0 ? 1.4 : 1;
        if (slow > 1) house.visit.slow--;
        if (bet) house.cash -= bet;
        const me = dealer(), pace = duel ? 1-.1*duel.played : 1;
        const cheat = plotCheat(plan,level,duel ? 1 : ROBBED[level]);
        const game = cups = {info,plan,cheat,bet,step:0,rush:1,open:0,over:false,swats:0};
        ui.untag(); props.setCups(info.cups,plan.cheese);
        for (let i=0;i<info.cups;i++) props.raise(i,true,.3,.05*i);
        ui.line(t('lw.watch'));
        ui.bar([{id:'swat',label:t('lw.swat'),detail:t('lw.swatHint'),run:() => swat(game)}],{});
        after(1.35,() => { for (let i=0;i<info.cups;i++) props.raise(i,false,.28); ui.line(t('lw.follow')); });
        const next = () => {
            if (game.over || cups !== game) return;
            if (game.step >= plan.moves.length) { cast.rest(me,'sit'); game.open = 0; return after(.25,() => guess(game)); }
            if (cheat && game.step === cheat.at && !cheat.done) {
                cheat.done = true;
                // It happens inside an ordinary swap, usually while something else goes on in the room.
                const alert = house.visit.alert > 0, long = info.ms*slow*game.rush*pace/1000*(alert ? 1.7 : 1.2);
                if (alert) { house.visit.alert--; say(me,'lw.say.ahem',1,1); }
                if (Math.random() < .75) mischief.fuss(tables[index]);
                if (Math.random() < .5) cast.act(me,'sly',long+.2);
                props.swap(plan.cheese,cheat.to,long); props.slip(plan.cheese,cheat.to,long); gameSfx.casinoClick(); plan.cheese = cheat.to;
                game.open = long+[.9,.75,.65,.55][level]; game.hot = true;
                return after(long+.06,next);
            }
            const ms = info.ms*slow*game.rush*pace/1000;
            if (level > 0 && !game.feinted && Math.random() < .22) {
                game.feinted = true; const [a,b] = plan.moves[game.step]; props.feint(a,b,ms*.9); gameSfx.casinoClick(); return after(ms*.9+.05,next);
            }
            game.feinted = false;
            const [a,b] = plan.moves[game.step++], [c,d] = plan.moves[game.step] ?? [];
            props.swap(a,b,ms); gameSfx.casinoClick();
            // Fast dealers move two pairs at once.
            if (level > 1 && c !== undefined && game.step !== cheat?.at && ![a,b].includes(c) && ![a,b].includes(d) && Math.random() < .6) { game.step++; props.swap(c,d,ms*1.1); return after(ms*1.1+.06,next); }
            // An itch, a cough: he looks guilty at honest moments too.
            if (Math.random() < .14) cast.act(me,'sly',.6);
            after(ms+.06,next);
        };
        after(1.75,() => { cast.rest(me,'shuffle'); next(); });
    }
    /** One paw on the dealer's wrist. Only worth it when he is really up to something. */
    function swat(game) {
        if (game.over || cups !== game) return;
        gameSfx.heistSound('swipe');
        house.paw();
        if (game.open > 0) {
            game.over = true; ui.line(t('lw.caught'),'is-won'); ui.bar([]);
            cast.rest(dealer(),'sit'); cast.act(dealer(),'scared',2.4); room.cheer(2.6);
            for (const n of gallery()) cast.act(n,'cheer',2.2);
            say(dealer(),'lw.say.caught',3,1);
            house.dare('swat');
            after(.9,() => { props.raise(game.plan.cheese,true); });
            return after(1.7,() => finishCups(game,true,t('lw.caught')));
        }
        if (++game.swats > 1) { ui.line(t('lw.settle')); return; }
        game.rush *= .82;
        say(dealer(),'lw.say.wrong',3,1); ui.line(t('lw.wrongSwat'),'is-lost');
        house.suspect(1);
    }
    function guess(game) {
        if (cups !== game) return;
        game.guessing = true; game.plan.slots = props.order;
        ui.line(t('lw.where'));
        const order = game.plan.slots;
        ui.bar(order.map((cup,i) => ({id:'cup'+i,label:String(i+1),kind:'is-plain is-small',run:() => choose(game,cup)})),{number:true});
        cast.act(dealer(),'proud',9);
    }
    function choose(game, cup) {
        if (!game.guessing || cups !== game) return;
        game.guessing = false; props.glow(-1);
        const right = cup === game.plan.cheese;
        ui.bar([]); ui.line('');
        props.placeCheese(); props.raise(cup,true,.32);
        cast.act(dealer(),right ? 'scared' : 'cheer',1.5);
        if (right && game.cheat) say(dealer(),'lw.say.saw',2,.8);
        if (!right) after(.6,() => props.raise(game.plan.cheese,true,.32));
        after(right ? .9 : 1.5,() => finishCups(game,right,t(right ? 'lw.sharp' : 'lw.under',{n:game.plan.slots.indexOf(game.plan.cheese)+1})));
    }
    function finishCups(game, right, text) {
        if (cups !== game) return;
        cups = null;
        if (duel) return donRound(right,text);
        if (right) { house.cash += Math.floor(game.bet*game.info.payout); house.dare('cups'); if (level >= 2) house.dare('hard'); }
        props.chips('bet',0,0,0,{to:right ? mine : theirs});
        settle(text);
    }
    /** The mouse and the finger point straight at the cups. */
    function pick(x, y, press) {
        if (!cups?.guessing) return;
        const cup = props.pick(x,y,house.camera);
        props.glow(cup);
        if (press && cup >= 0) choose(cups,cup);
    }

    // --- blackjack ------------------------------------------------------------------
    let dealt = new Set();
    const handX = i => round.hands.length > 1 ? (i-.5)*.92 : 0;
    function syncBlackjack(first = false) {
        house.cash = round.balance;
        let wait = 0;
        const put = (key,code,x,z,up,gap) => { if (props.card(key,code,x,z,{up,delay:wait})) wait += gap; };
        const row = (cards,x,k) => i => x+(i-(cards.length-1)/2)*k;
        const player = (h,k) => { const x = row(h.cards,handX(k),.2); h.cards.forEach((c,i) => { if (!first || i < 2) put('p'+c,c,x(i),.34+i*.004,true,.2); }); };
        const dx = row(round.dealer,0,.3);
        if (first) {
            const [a,b] = round.hands[0].cards, x = row([a,b],0,.2);
            put('p'+a,a,x(0),.34,true,.2); put('d0',round.dealer[0],-.15,-.36,true,.2); put('p'+b,b,x(1),.344,true,.2); put('d1',round.dealer[1],.15,-.36,false,.2);
            cast.act(dealer(),'deal',1.2);
        } else { round.hands.forEach(player); cast.act(dealer(),'deal',.6); }
        round.hands.forEach((h,i) => props.chips('bet'+i,h.bet,handX(i),.74,{from:i || !first ? mine : null}));
        if (round.done) {
            wait += .5;
            put('d0',round.dealer[0],dx(0),-.36,true,0); put('d1',round.dealer[1],dx(1),-.36,true,1);
            for (let i=2;i<round.dealer.length;i++) put('d'+i,round.dealer[i],dx(i),-.36,true,.95);
        }
        const tally = done => {
            round.hands.forEach((h,i) => ui.tag('hand'+i,h.result && done ? t('lw.result.'+h.result)+' · '+total(h.cards) : String(total(h.cards)),props.spot(handX(i)-.5,.34),!round.done && round.index === i && round.hands.length > 1 ? 'is-live' : ''));
            ui.tag('dealer',done ? String(total(round.dealer)) : String(total([round.dealer[0]]))+' + ?',props.spot(-.62,-.36));
        };
        ui.bar([]);
        after(wait+.2,() => { tally(round.done); if (round.done) endBlackjack(); else turn(); });
    }
    function turn() {
        const names = {Hit:'is-go',Stand:'is-go',Double:'is-plain',Split:'is-plain'};
        ui.bar([
            ...round.actions.map(a => ({id:a,label:t('lw.act.'+a),kind:names[a],run() { round.play(a); if (a === 'Double') round.doubled = true; syncBlackjack(); }})),
            {id:'ask',label:t('lw.ask'),kind:'is-plain',off:round.spent.ask,run() {
                round.spent.ask = true;
                let word = advise(round);
                if (Math.random() < .15) word = word === 'Hit' ? 'Stand' : 'Hit';
                say('blackjack-0','lw.tip.'+word,1,1); cast.act('blackjack-0','proud',1.6); turn();
            }},
            {id:'peek',label:t('lw.peek'),detail:t('lw.risky'),kind:'is-quit',off:round.spent.peek,run:peek}
        ]);
    }
    /** A long neck over the table. Sometimes the dealer notices. */
    function peek() {
        round.spent.peek = true; house.paw();
        if (Math.random() < .62) {
            ui.line(t('lw.peeked',{n:round.dealer[1][0] === 'T' ? '10'+round.dealer[1][1] : round.dealer[1]}),'is-won');
            cast.act(dealer(),'sneak',1.4);
        } else { say(dealer(),'lw.say.noticed',2,1); cast.act(dealer(),'proud',1.6); ui.line(t('lw.noticed'),'is-lost'); house.suspect(1); }
        turn();
    }
    function endBlackjack() {
        const won = round.hands.filter(h => ['Won','Blackjack'].includes(h.result));
        const natural = round.hands.length === 1 && round.hands[0].cards.length === 2 && total(round.hands[0].cards) === 21;
        if (round.hands.some(h => h.cards.length > 2 && total(h.cards) === 21) || natural) house.dare('exact');
        if (round.doubled && won.length) house.dare('double');
        cast.act(dealer(),won.length ? 'nervous' : 'cheer',1.6);
        round.hands.forEach((h,i) => props.chips('bet'+i,0,0,0,{to:h.result === 'Lost' || h.result === 'Bust' ? theirs : mine,delay:.35}));
        settle(round.hands.map(h => t('lw.result.'+h.result)).join(' · '),{natural});
    }

    // --- hold'em -----------------------------------------------------------------------
    let logged = 0, street = 0;
    const RACK = [[0,.58,0],[-1.02,.0,Math.PI/2],[0,-.62,0],[1.02,.0,-Math.PI/2]];
    const STACK = [[.42,.62],[-.92,.36],[-.42,-.56],[.92,.36]];
    const plate = i => i === 2 ? props.spot(.62,-.72,.16) : props.spot(RACK[i][0]*1.12,-.02,.62);
    const rackAt = (i,k) => { const [x,z,yaw] = RACK[i]; return [x+Math.cos(yaw)*(k-.5)*.29,z-Math.sin(yaw)*(k-.5)*.29,yaw]; };
    function startPoker() {
        house.cash = bank+round.balance;
        ui.bar([]);
        if (house.visit.sober > 0) { house.visit.sober--; round.sober = true; }
        for (let k=0;k<2;k++) for (let i=0;i<4;i++) { const [x,z,yaw] = rackAt(i,k); props.card('s'+i+k,round.seats[i].cards[k],x,z,{up:i === 0,yaw,delay:(k*4+i)*.1,size:i ? .82 : 1}); }
        fast = false; idle = 0; round.gone = new Set();
        round.shown = round.seats.map(() => round.bet);
        round.seats.forEach((_,i) => props.chips('s'+i,round.bet,...STACK[i],{from:new Vector3(RACK[i][0]*1.1,.02,RACK[i][1]*1.4)}));
        tagPot();
        after(1.3,replay);
    }
    const tagPot = () => ui.tag('pot',t('lw.pot')+' ◉ '+money(round.shown.reduce((a,b) => a+b,0)),props.spot(-.68,.42),'is-pot');
    function openBoard(n) { let wait = 0; round.board.slice(0,n).forEach((c,i) => { if (props.card('b'+i,c,(i-2)*.33,.02,{delay:wait})) wait += .16; }); return wait; }
    const mood = (i,tell) => { const s = round.seats[i], honest = round.sober ? s.strong ? 'proud' : 'nervous' : tell; cast.rest(RIVALS[i],s.folded && !tell ? 'folded' : honest || 'sit'); };
    let fast = false, idle = 0;
    const hurry = () => ui.bar([{id:'fast',label:t('lw.faster'),kind:'is-plain',off:fast,run() { fast = true; hurry(); }}]);
    /** Plays back what everyone did since the cat's last move, one rat at a time and in words. */
    function replay() {
        if (!round) return;
        const e = round.log[logged], beat = fast ? .3 : 1.45;
        if (e && e.street > street) {
            street = e.street; ui.line(t('lw.street.'+street));
            for (let i=1;i<4;i++) if (!round.gone.has(i)) { cast.rest(RIVALS[i],'sit'); ui.tag('t'+i,name(i),plate(i)); }
            return after(openBoard(OPEN[street])+beat*.6,replay);
        }
        if (e) {
            logged++;
            const before = round.shown[e.i], more = e.paid-before, high = Math.max(...round.shown);
            const vars = {name:e.i ? name(e.i) : t('lw.you'),n:money(e.action === 'Raise' ? e.paid-high : more)}, word = t('lw.did.'+(e.all ? 'AllIn' : e.action),vars);
            ui.line(word);
            if (e.i) {
                ui.tag('t'+e.i,word,plate(e.i),e.action === 'Raise' ? 'is-live' : e.action === 'Fold' ? 'is-out' : '');
                if (e.action === 'Fold') {
                    round.gone.add(e.i); cast.rest(RIVALS[e.i],'folded');
                    for (let k=0;k<2;k++) { const [x,z,yaw] = rackAt(e.i,k); props.card('s'+e.i+k,round.seats[e.i].cards[k],x*(e.i === 2 ? .6 : 1.05),z*1.08,{up:false,yaw:yaw+.5+k*.3,size:.82}); }
                } else mood(e.i,e.tell);
                if (e.action === 'Raise') say(RIVALS[e.i],'lw.say.raise',3,.7);
            }
            if (more) { round.shown[e.i] = e.paid; props.chips('s'+e.i,e.paid,...STACK[e.i],{from:new Vector3(RACK[e.i][0]*1.1,.02,RACK[e.i][1]*1.4)}); tagPot(); }
            return after(e.i ? beat : .4,replay);
        }
        if (round.done && round.seats[0].folded) round.runOut();
        const wait = openBoard(round.board.length);
        if (round.street > street) ui.line(t('lw.street.'+round.street));
        street = Math.max(street,round.street);
        if (round.done) house.cash = bank+round.balance;
        after(wait+(wait ? .7 : .2),() => round.done ? showdown() : pokerTurn());
    }
    function pokerTurn() {
        const hand = round.seats[0].cards;
        house.cash = bank+round.balance;
        ui.tag('me',round.board.length ? handName(pokerRank([...hand,...round.board]).name) : t('lw.yours'),props.spot(-.68,.66));
        idle = 0;
        const go = (a,n) => { round.play(a,n); fast = false; hurry(); replay(); };
        ui.bar([
            ...round.actions.map(a => ({id:a,label:t('lw.act.'+a),detail:a === 'Call' ? '◉ '+money(round.call) : a === 'AllIn' ? '◉ '+money(round.balance) : a === 'Raise' ? t('lw.anyAmount') : '',kind:a === 'Fold' || a === 'AllIn' ? 'is-quit' : a === 'Raise' ? 'is-plain' : 'is-go',
                run:() => a === 'Raise' ? raiseMenu(go) : a === 'AllIn' ? sure(round.balance,() => go(a),pokerTurn) : go(a)})),
            {id:'stare',label:t('lw.stare'),kind:'is-plain',off:round.stared,run:stareMenu},
            {id:'hiss',label:t('lw.hiss'),detail:t('lw.risky'),kind:'is-plain',off:round.hissed,run:hiss}
        ],{focus:round.call ? 'Call' : 'Check'});
        if (house.met('tells')) ui.line(t('lw.tells'));
    }
    /** The cat names its own price. */
    function raiseMenu(go) {
        const max = round.room;
        let by = Math.min(max,Math.max(1,round.raise));
        const bar = () => ui.bar([
            {id:'raise',label:t('lw.act.Raise'),detail:() => '+ ◉ '+money(by),run:() => sure(round.call+by,() => go('Raise',by),pokerTurn)},
            {id:'less',label:'−',kind:'is-plain is-small',off:by <= 1,run() { by = Math.max(1,by-stepOf(by-1)); bar(); }},
            {input:true,value:by,max,set:n => { by = n; },enter:() => dialogGo()},
            {id:'more',label:'+',kind:'is-plain is-small',off:by >= max,run() { by = Math.min(max,by+stepOf(by)); bar(); }},
            {id:'pot',label:t('lw.pot'),kind:'is-plain',detail:'+ ◉ '+money(Math.min(max,round.pot)),run() { by = Math.min(max,round.pot); bar(); }},
            {id:'back',label:t('lw.back'),kind:'is-quit',run:pokerTurn}
        ],{cancel:pokerTurn});
        const dialogGo = () => sure(round.call+by,() => go('Raise',by),pokerTurn);
        ui.line(t('lw.raiseBy',{n:money(max)})); bar();
    }
    function stareMenu() {
        ui.line(t('lw.stareWho'));
        ui.bar([...[1,2,3].filter(i => !round.seats[i].folded).map(i => ({id:'look'+i,label:name(i),kind:'is-plain',run() {
            const tell = round.stare(i);
            cast.rest(RIVALS[i],tell); say(RIVALS[i],'lw.say.'+tell,2,1); ui.line(t('lw.read.'+tell,{name:name(i)}),'is-won'); pokerTurn();
        }})),{id:'back',label:t('lw.back'),kind:'is-quit',run:pokerTurn}],{cancel:pokerTurn});
    }
    function hiss() {
        house.paw(true); gameSfx.playMeow();
        const scared = round.hiss();
        for (let i=1;i<4;i++) if (!round.seats[i].folded || scared.includes(i)) cast.act(RIVALS[i],'scared',1);
        ui.line(t(scared.length ? 'lw.hissed' : 'lw.brave',{n:scared.map(name).join(' & ')}),scared.length ? 'is-won' : '');
        if (scared.length) house.dare('hiss');
        ui.bar([]);
        if (Math.random() < .5) house.suspect(1);
        replay();
    }
    /** Every hand is turned over at the end, folded ones too, so that nobody has to wonder. */
    function showdown() {
        const me = round.seats[0], live = round.seats.filter(s => !s.folded), delta = bank+round.balance-before, board = round.board;
        const value = s => board.length >= 3 ? pokerRank([...s.cards,...board]) : null;
        const named = i => { const s = round.seats[i], rank = value(s); return [name(i),s.cards.join(' ').replaceAll('T','10'),...(rank ? [handName(rank.name)] : []),...(s.folded ? [t('lw.act.Fold')] : [])].join(' · '); };
        house.cash = bank+round.balance; ui.bar([]); ui.line(t('lw.show'));
        let wait = 0;
        round.seats.forEach((s,i) => {
            if (!i) return;
            after(wait,() => {
                for (let k=0;k<2;k++) { const [x,z,yaw] = rackAt(i,k); props.card('s'+i+k,s.cards[k],x,z,{up:true,yaw:i === 2 ? 0 : yaw*.35,size:.82}); }
                const rank = value(s);
                ui.tag('t'+i,named(i),plate(i),s.folded ? 'is-out' : '');
            });
            wait += .7;
        });
        const mineNow = value(me);
        if (mineNow) ui.tag('me',handName(mineNow.name),props.spot(-.68,.66));
        after(wait+.8,() => {
            const top = Math.max(...live.map(q => q.rank?.score ?? 0)), best = live.filter(s => !s.rank || s.rank.score === top), won = best.includes(me), first = round.seats.indexOf(best[0]);
            round.seats.forEach((s,i) => {
                props.chips('s'+i,0,0,0,{to:won ? mine : new Vector3(RACK[first][0]*.8,.02,RACK[first][1]*.8)});
                if (!i) return;
                cast.rest(RIVALS[i],best.includes(s) ? 'cheer' : 'folded');
                if (best.includes(s)) ui.tag('t'+i,named(i),plate(i),'is-live');
            });
            const name0 = board.length >= 3 ? mineNow.name : '';
            if (won && delta > 0) { house.dare('showdown'); if (me.rank) for (const s of live) if (s !== me) house.dare('beatRat'); }
            const text = me.folded ? t('lw.youFolded')+'. '+t('lw.ratWon',{name:name(first)}) : won ? best.length > 1 ? t('lw.splitPot') : t('lw.youWon') : t('lw.ratWon',{name:name(first)});
            // The winner rubs it in. A rat that got away with worse cards rubs it in harder.
            if (!won) say(RIVALS[first],...(me.folded ? me.rank.score > top ? ['lw.taunt.bluff',3] : ['lw.taunt.fold',4] : ['lw.taunt.win',6]),1,4);
            else if (delta > 0) say(RIVALS[1+Math.floor(Math.random()*3)],'lw.taunt.sore',4,1,4);
            after(1.1,() => { for (let i=1;i<4;i++) cast.rest(RIVALS[i],'sit'); settle(text,{quiet:true,bluff:won && delta > 0 && !me.rank && name0 === 'High card',showdown:won && delta > 0 && !!me.rank}); });
        });
    }

    // --- slot machines -------------------------------------------------------------------
    function sitSlot(i) {
        mischief.reset(); slot = {i,bet:slot?.bet ?? 10,spinning:false}; props.clear(); ui.untag(); id = 'slot';
        house.view('slot',SLOTS[i]);
        ui.sign(t('lw.game.slot')); slotBar(t('lw.rules.slot'));
    }
    function slotBar(line = '', tone = '') {
        ui.line(line,tone);
        const most = Math.min(house.cash,LIMITS.slot); slot.bet = Math.max(1,Math.min(slot.bet,most));
        const go = () => sure(slot.bet,pull,() => slotBar(line,tone));
        ui.bar([
            {id:'spin',label:t('lw.spin'),detail:() => '◉ '+money(slot.bet),run:go,off:house.cash < 1},
            {id:'less',label:'−',kind:'is-plain is-small',run() { slot.bet = Math.max(1,slot.bet-stepOf(slot.bet-1)); slotBar(line,tone); },off:slot.bet <= 1},
            {input:true,value:slot.bet,max:Math.max(1,most),cap:LIMITS.slot,set:n => { slot.bet = n; },enter:go},
            {id:'more',label:'+',kind:'is-plain is-small',run() { slot.bet = Math.min(most,slot.bet+stepOf(slot.bet)); slotBar(line,tone); },off:slot.bet >= most},
            {id:'pay',label:t('lw.payTable'),kind:'is-plain',run:() => slotBar(t('lw.pays.slot'))},
            {id:'leave',label:t('lw.stand'),kind:'is-quit',run:leave}
        ],{cancel:leave});
    }
    function pull() {
        const me = slot, visit = house.visit, hot = me.i === visit.hot && visit.hotSpins > 0;
        if (hot) visit.hotSpins--;
        before = house.cash; house.cash -= me.bet;
        const stops = spinSlot(hot), pays = slotWin(stops);
        ui.line(); ui.bar([]); gameSfx.heistSound('swipe');
        props.spin(me.i,stops,() => gameSfx.casinoClick(),() => {
            if (slot !== me) return;
            const win = pays*me.bet;
            house.cash += win;
            if (pays >= 3) { gameSfx.tutorialSound('success'); room.cheer(pays > 20 ? 6 : 1.8); }
            if (stops.every(s => REEL[s] === REEL[stops[0]])) house.dare('triple');
            if (pays >= 100) cast.party(5);
            noteCasino({table:-1,cash:house.cash,won:false});
            house.played(win > me.bet);
            if (house.cash < 1) return bust(t('lw.slotLost'));
            slotBar(pays ? t(pays >= 100 ? 'lw.jackpot' : pays === 1 ? 'lw.moneyBack' : 'lw.slotWon')+'   +'+money(win) : t('lw.slotLost'),pays > 1 ? 'is-won' : '');
        });
    }

    // --- the Don ---------------------------------------------------------------------------
    function donOffer() {
        const ready = house.donReady(), rich = house.cash >= DON_STAKE;
        let bid = DON_STAKE;
        ui.sign(t('lw.game.don')); ui.line();
        ui.card({kicker:t('lw.game.don'),title:t('lw.rat.don'),from:t(!ready ? 'lw.don.closed' : rich ? 'lw.don.offer' : 'lw.don.poor'),lines:[t(ready ? 'lw.don.rules' : 'lw.don.how')],
            amount:ready && rich ? {value:bid,min:DON_STAKE,max:Math.min(house.cash,LIMITS.don),cap:LIMITS.don,set:n => { bid = n; }} : null,
            actions:ready && rich ? [{label:t('lw.don.play'),detail:() => '◉ '+money(bid)+' → '+money(bid*2),run() { duel = {mine:0,his:0,played:0,bid}; before = house.cash; house.cash -= bid; ui.line(); donStart(); }}] : [],
            quit:{label:t('lw.later'),run:leave}});
    }
    function donStart() {
        level = 2;
        props.chips('bet',duel.bid*2,-.0,.72,{from:mine});
        ui.sign(t('lw.don.score',{you:duel.mine,don:duel.his}));
        shuffle(0);
    }
    function donRound(right, text) {
        duel.played++; duel[right ? 'mine' : 'his']++;
        ui.sign(t('lw.don.score',{you:duel.mine,don:duel.his}));
        ui.line(text,right ? 'is-won' : 'is-lost');
        const over = duel.mine > 1 || duel.his > 1;
        cast.act('don-dealer',right ? 'nervous' : 'proud',2);
        if (!over) return ui.bar([{id:'next',label:t('lw.don.next'),run:donStart}]);
        const won = duel.mine > 1, {bid} = duel;
        duel = null;
        if (won) { house.cash += bid*2; cast.party(5); room.cheer(6); }
        props.chips('bet',0,0,0,{to:won ? mine : theirs});
        say('don-dealer',won ? 'lw.say.donLost' : 'lw.say.donWon',1,1);
        ui.bar([]);
        after(1.8,() => house.donDone(won));
    }

    return {sit,sitSlot,leave,pick,
        /** Counts down the moment in which a cheat can still be caught. */
        update(dt) {
            // Think too long over a hand and somebody has an opinion.
            if (id === 'poker' && round && !round.done && (idle += dt) > 14) { idle = 0; const live = [1,2,3].filter(i => !round.gone.has(i)); if (live.length) say(RIVALS[live[Math.random()*live.length|0]],'lw.taunt.wait',5,1,3.5); }
            if (cups?.open > 0) cups.open -= dt; },
        abort() { snap.abort(); cups = null; round = null; duel = null; slot = null; },
        get stats() { return {round,cups,duel,id,snap:snap.round}; },
        /** While the cups move, or while the cat sits still at a table. */
        get shuffling() { return !!cups && !cups.guessing && !cups.over; },get hushed() { return !!snap.round; },
        reset() { snap.reset(); streak = 0; level = 0; stake = 0; cups = round = duel = slot = null; }};
}
