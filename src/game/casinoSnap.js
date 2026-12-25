import * as T from 'three';
import {t} from '../i18n/index.js';
import {money} from '../ui/casinoPanel.js';
import {gameSfx} from '../systems/gameSfx.js';
import {cheeseWheel} from './cheese.js';
import {textured} from '../systems/surfaces.js';
import {Snap,SNAP_PAYS,SNAP_STAKE} from './casinoRules.js';
import {tables,TOP} from './casinoLayout.js';

const TAU = Math.PI*2, TRAPS = 6;

/** Six mousetraps on a brass turntable. Five have dead springs. */
function turntable(room, table) {
    const root = new T.Group(), plate = new T.Group(), {brass,envMap} = room;
    root.position.set(table.x,TOP,table.z); root.add(plate); room.scene.add(root);
    const steel = new T.MeshStandardMaterial({color:0xc9ced6,metalness:1,roughness:.26,envMap,envMapIntensity:1.5}), pine = textured('wood',0xd9b07a,.03), walnut = textured('wood',0x5a3018,.03);
    const add = (parent, geometry, material, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geometry,material); m.position.set(x,y,z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    add(root,new T.CylinderGeometry(.13,.2,.03,32),brass,0,.015,0);
    add(plate,new T.CylinderGeometry(.6,.57,.035,64),walnut,0,.05,0); add(plate,new T.TorusGeometry(.6,.016,10,72),brass,0,.06,0).rotation.x = Math.PI/2;
    add(plate,new T.CylinderGeometry(.075,.1,.05,28),brass,0,.09,0); add(plate,new T.SphereGeometry(.05,20,14),brass,0,.135,0);
    const wedge = cheeseWheel(); wedge.scale.setScalar(.1);
    const traps = Array.from({length:TRAPS},(_,i) => {
        const trap = new T.Group(); trap.rotation.y = i*TAU/TRAPS; plate.add(trap);
        const board = new T.Group(); board.position.set(0,.078,.37); trap.add(board);
        add(board,new T.BoxGeometry(.17,.018,.34),pine);
        for (const [x,z] of [[-.07,-.15],[.07,-.15],[-.07,.15],[.07,.15]]) add(board,new T.CylinderGeometry(.005,.005,.008,8),steel,x,.012,z);
        // Coil spring over the axle
        const coil = new T.CatmullRomCurve3(Array.from({length:70},(_,k) => new T.Vector3(-.062+k*.0018,Math.cos(k*.9)*.012,Math.sin(k*.9)*.012)));
        add(board,new T.TubeGeometry(coil,140,.0028,5),steel,0,.022,0);
        const bar = new T.Group(); bar.position.set(0,.022,0); board.add(bar);
        add(bar,new T.TubeGeometry(new T.CatmullRomCurve3([[-.072,0,0],[-.074,0,-.13],[-.064,0,-.145],[.064,0,-.145],[.074,0,-.13],[.072,0,0]].map(p => new T.Vector3(...p)),false,'catmullrom',.12),40,.0055,7),steel);
        const latch = add(board,new T.CylinderGeometry(.0028,.0028,.2,6),steel,.02,.034,-.06); latch.rotation.set(Math.PI/2-.06,0,.12);
        add(board,new T.BoxGeometry(.075,.004,.075),brass,0,.012,.085);
        const cheese = wedge.clone(); cheese.position.set(0,.016,.085); cheese.rotation.y = i*1.3; board.add(cheese);
        return {trap,bar,latch,cheese};
    });
    return {root,plate,traps,
        reset() { for (const x of traps) { x.bar.rotation.x = 0; x.latch.visible = x.cheese.visible = true; x.cheese.position.set(0,.016,.085); } }};
}

/** One stake: every chip in the purse. The cat and Nicky take turns until a trap bites. */
export function createSnap(house, back) {
    const table = tables.find(q => q.id === 'snap'), {props,cast,ui,room} = house, set = turntable(room,table), nicky = 'snap-dealer';
    let round = null, stake = 0, spent = false, front = 0;
    const {after,tween} = props, say = house.say;

    function offer() {
        round = null; ui.sign(t('lw.game.snap')); ui.line();
        const ready = !spent && house.cash >= SNAP_STAKE;
        ui.card({kicker:t('lw.game.snap'),title:t('lw.rat.nicky'),from:t(spent ? 'lw.snap.spent' : ready ? 'lw.snap.offer' : 'lw.snap.poor',{n:money(SNAP_STAKE)}),lines:ready ? [t('lw.snap.rules')] : [],
            actions:ready ? [{label:t('lw.snap.play'),detail:'◉ '+money(house.cash)+' → '+money(Math.floor(house.cash*SNAP_PAYS)),kind:'is-quit',run:sure}] : [],
            quit:{label:t('lw.later'),run:back}});
    }
    function sure() {
        ui.card({kicker:t('lw.game.snap'),title:t('lw.snap.sure'),lines:[t('lw.snap.warn',{n:money(house.cash)})],actions:[{label:t('lw.snap.yes'),kind:'is-quit',run:start}],quit:{id:'no',label:t('lw.back'),kind:'heist-back is-go',run:offer},cancel:offer,focus:'no'});
    }
    function start() {
        round = new Snap(); stake = house.cash; house.cash = 0; spent = true; set.reset(); front = 0;
        room.hush(true); ui.sign(t('lw.game.snap')); say(nicky,'lw.snap.start',2,1);
        twirl(2.6,cat);
    }
    /** Spins the table so that nobody knows which trap comes next. */
    function twirl(seconds, then) {
        ui.bar([]); ui.line(t('lw.snap.spin'));
        const from = set.plate.rotation.y%TAU, to = -front*TAU/TRAPS+TAU*4; let clicks = 0;
        tween(seconds,k => { const e = 1-(1-k)**3; set.plate.rotation.y = from+(to-from)*e; if (Math.floor(e*24) > clicks) { clicks = Math.floor(e*24); gameSfx.casinoClick(); } },{done:then});
    }
    /** Brings the next trap to a player: 0 for the cat, half a turn for Nicky. */
    function present(side, then) {
        const from = set.plate.rotation.y%TAU, raw = -front*TAU/TRAPS+side*Math.PI, to = raw+Math.ceil((from-raw)/TAU+.001)*TAU;
        gameSfx.heistSound('swipe'); tween(.9,k => { set.plate.rotation.y = from+(to-from)*k*k*(3-2*k); },{done:then});
    }
    function cat() {
        present(0,() => {
            cast.rest(nicky,'proud');
            ui.line(t('lw.snap.turn'));
            ui.bar([{id:'take',label:t('lw.snap.take'),detail:t('lw.snap.odds',{n:round.left}),kind:'is-quit',run:() => pull(true)},
                {id:'twirl',label:t('lw.snap.again'),detail:t('lw.snap.once'),kind:'is-plain',off:round.spun,run() { round.spin(); set.reset(); front = 0; say(nicky,'lw.snap.mock',3,1); twirl(1.9,cat); }}]);
        });
    }
    function rat() { present(1,() => { cast.rest(nicky,'nervous'); ui.line(t('lw.snap.his',{n:round.left})); after(1.5,() => pull(false)); }); }
    function pull(mine) {
        ui.bar([]); ui.line('…');
        const trap = set.traps[front], hit = round.pull();
        front++;
        if (mine) house.paw(); else cast.act(nicky,'sneak',2);
        // A long breath before anything happens.
        after(.8+Math.random()*1.1,() => {
            if (!hit) {
                trap.latch.visible = false; gameSfx.casinoClick();
                const y = trap.cheese.position.y; tween(.5,k => { trap.cheese.position.y = y+k*.25; trap.cheese.position.z = .085+k*.2; },{done() { trap.cheese.visible = false; }});
                ui.line(t(mine ? 'lw.snap.safe' : 'lw.snap.hisSafe'),mine ? 'is-won' : ''); if (!mine) say(nicky,'lw.snap.mock',3,.7);
                return after(1.3,mine ? rat : cat);
            }
            trap.latch.visible = false; tween(.05,k => { trap.bar.rotation.x = -Math.PI*k; });
            gameSfx.heistSound('shatter'); gameSfx.playSkillHit(3); house.shake(mine ? 1 : .6);
            if (mine) { gameSfx.playMeow(); flash(); } else { gameSfx.playRatSqueak(); cast.rest(nicky,'dizzy'); }
            after(1.2,() => end(!mine));
        });
    }
    function flash() { const el = document.createElement('div'); el.className = 'lw-snap'; document.body.append(el); setTimeout(() => el.remove(),900); }
    function end(won) {
        room.hush(false); cast.rest(nicky,won ? 'dizzy' : 'cheer');
        if (won) { house.cash = Math.floor(stake*SNAP_PAYS); room.cheer(6); cast.party(5); gameSfx.tutorialSound('success'); }
        house.played(won); say(nicky,won ? 'lw.snap.lost' : 'lw.snap.won',2,1,4);
        ui.line(won ? t('lw.snap.win',{n:money(house.cash-stake)}) : t('lw.snap.lose',{n:money(stake)}),won ? 'is-won' : 'is-lost');
        const go = () => { cast.rest(nicky,'sit'); back(); house.trouble(); };
        ui.bar([{id:'broke',label:t(won ? 'lw.stand' : 'lw.cashier'),run:go}],{cancel:go});
    }
    return {offer,reset() { spent = false; this.abort(); },abort() { round = null; room.hush(false); cast.rest(nicky,'sit'); set.reset(); },get round() { return round; }};
}
