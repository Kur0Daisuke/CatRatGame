import {t} from '../i18n/index.js';
import {createHoldRepeat,navigateDialog} from '../core/gamepad.js';
import {createWinConfetti} from './winConfetti.js';
import {CIRCUITS,CIRCUIT_IDS,VEHICLES,hasGolden,pickRace,raceCareer,raceClock,raceRecord} from '../game/racingRules.js';

function element(tag,className,text = '') {
    const el = document.createElement(tag);
    if (className) el.className = className;
    el.textContent = text;
    return el;
}

/** The race office: choosing a race, the result and the cup table. `play` gets the mode and the choice, `back` leaves. */
export function racingPanel(play,back) {
    const panel = document.createElement('dialog'), card = element('div','wood-board heist-card');
    panel.className = 'heist-panel racing-panel'; panel.setAttribute('aria-labelledby','race-title');
    panel.append(card); document.body.append(panel);
    const confetti = createWinConfetti(panel), vertical = createHoldRepeat(), horizontal = createHoldRepeat();
    // With a single way on, Escape and B take it too.
    let circuit = 'random', quit = null;
    function close() { confetti.stop(); panel.close(); }
    function button(kind,label,action,detail = '') {
        const el = element('button',kind); el.type = 'button'; el.append(element('b','',label)); if (detail) el.append(element('span','',detail));
        el.onclick = () => { close(); action(); };
        return el;
    }
    panel.oncancel = event => { event.preventDefault(); close(); (quit ?? back)(); };
    panel.onkeydown = event => {
        if (event.key.startsWith('Arrow')) {
            event.preventDefault();
            const list = [...card.querySelectorAll('button')], at = list.indexOf(document.activeElement);
            list[(at+(['ArrowUp','ArrowLeft'].includes(event.key) ? -1 : 1)+list.length)%list.length].focus();
        }
        event.stopPropagation();
    };
    function open(title,body,focus) {
        const heading = element('h1','',title); heading.id = 'race-title';
        card.replaceChildren(element('p','wood-kicker',t('race.kicker')),heading,...body);
        if (!panel.open) panel.showModal();
        focus.focus();
    }
    /** Every press shows the next possibility, so it works the same with a mouse, a key, a thumb and a controller. */
    function choice(label,value,detail,next) {
        const el = element('button','is-plain race-choice'); el.type = 'button'; el.append(element('small','',label),element('b','',value),element('span','',detail));
        el.onclick = () => { next(); const at = [...card.querySelectorAll('button')].indexOf(el); choose(at); };
        return el;
    }
    const cycle = (list,now) => list[(list.indexOf(now)+1)%list.length];
    function choose(focus = 3) {
        quit = null;
        const career = raceCareer(), golden = hasGolden(career), garage = Object.keys(VEHICLES).filter(id => id !== 'cheese' || golden), won = career.wins[career.level].length;
        const vehicle = garage.includes(career.vehicle) ? career.vehicle : 'sardine', record = circuit === 'random' ? null : raceRecord(circuit), pick = {vehicle,level:career.level,circuit};
        const picks = element('div','race-choices'), go = element('div','heist-tiers is-three');
        picks.append(choice(t('race.vehicle'),t('race.v.'+vehicle),t('race.vd.'+vehicle),() => pickRace({vehicle:cycle(garage,vehicle)})),
            choice(t('race.level'),t('race.level'+career.level),t('race.wins',{n:won,total:CIRCUIT_IDS.length}),() => pickRace({level:1-career.level})),
            choice(t('race.circuit'),t('race.c.'+circuit),record?.lap ? t('race.best')+' '+raceClock(record.lap) : t('race.cd.'+circuit),() => { circuit = cycle(['random',...CIRCUIT_IDS],circuit); }));
        go.append(button('is-go',t('race.single'),() => play('race',pick),t('race.singleText')),button('is-go',t('race.cup'),() => play('cup',pick),t('race.cupText')),button('is-go',t('race.trial'),() => play('trial',pick),t('race.trialText')));
        open(t('race.title'),[element('p','',golden ? t('race.goldenHas') : t('race.goldenHow',{n:career.wins[1].length,total:CIRCUIT_IDS.length})),picks,go,button('heist-back is-quit',t('menu.mainMenu'),back)],[...picks.children,...go.children][focus]);
    }
    /** A table of six. Rows are {id, place, note, gain}. */
    function table(rows) {
        const list = element('ol','race-table');
        for (const {id,place,note,gain} of rows) { const row = element('li',id === 'cat' ? 'is-cat' : ''); row.append(element('b','',String(place)),element('span','',t('race.n.'+id)),element('i','',gain ? '+'+gain : ''),element('em','',note)); list.append(row); }
        return list;
    }
    const awards = titles => titles.length ? [element('div','heist-awards',titles.join('  ★  '))] : [];
    const row = (...buttons) => { const el = element('div','heist-tiers'); el.append(...buttons); return el; };
    return {
        choose,
        /** `record` comes from recordRace. */
        trial(race,record,again) {
            quit = null;
            const {me} = race, {news,first} = record, {gold} = CIRCUITS[race.track.id], golden = me.time <= gold, stats = element('div','heist-stats');
            for (const [label,value] of [['race.total',raceClock(me.time)],['race.bestLap',raceClock(Math.min(...me.laps))],['race.falls',me.falls]]) { const cell = element('div','',t(label)); cell.prepend(element('strong','',String(value))); stats.append(cell); }
            const go = button('is-go',t('heist.replay'),again), body = [element('p','',me.laps.map((v,i) => (i+1)+'. '+raceClock(v)).join('   ·   ')),stats,...awards(news.lap && !first ? [t('race.newLap')] : []),
                element('p','',golden ? t('race.goldWon') : t('race.goldNext',{time:raceClock(gold),best:raceClock(record.race)})),row(go,button('is-quit',t('race.office'),choose))];
            panel.classList.toggle('heist-gold',golden); open(t(news.race && !first ? 'race.newRecord' : 'race.finished'),body,go);
            if (news.race || golden) confetti.start();
        },
        /** After a race. `next` is {label, run} for the gold button and `leave` for the other. */
        result({race,result,titles,marks,next,leave,more = ''}) {
            quit = leave ? null : next.run;
            const {place} = race.me, best = result[0].time, go = button('is-go',next.label,next.run), rows = result.map(r => ({...r,note:r.time === null ? '–' : r.place === 1 ? raceClock(r.time) : '+'+(r.time-best).toFixed(2)}));
            panel.classList.toggle('heist-gold',place === 1);
            open(t('race.place'+place),[element('p','',t('race.end'+(place === 1 ? 1 : place <= 3 ? 2 : 3))),table(rows),...awards(titles),...(marks ? [element('p','heist-marks',t('heist.marks',{n:marks}))] : []),...(more ? [element('p','mini-more',more)] : []),leave ? row(go,button('is-quit',leave.label,leave.run)) : row(go)],go);
            if (!leave) go.parentElement.classList.add('is-single');
            if (place <= 3) confetti.start();
        },
        /** The cup table, between races and at the end. */
        cup({cup,titles,next,leave}) {
            quit = null;
            const {standings,over} = cup, mine = standings.findIndex(r => r.id === 'cat')+1, go = button('is-go',next.label,next.run);
            panel.classList.toggle('heist-gold',over && mine === 1);
            open(over ? t(mine === 1 ? 'race.cupWon' : 'race.cupLost',{n:mine}) : t('race.standings'),[element('p','',over ? t(mine === 1 ? 'race.cupWonText' : 'race.cupLostText') : t('race.cupNext',{n:cup.index+1,total:cup.circuits.length,name:t('race.c.'+cup.circuit)})),
                table(standings.map((r,i) => ({id:r.id,place:i+1,gain:over ? 0 : r.gain,note:t('race.points',{n:r.points})}))),...awards(titles),row(go,button('is-quit',leave.label,leave.run))],go);
            if (over && mine <= 3) confetti.start();
        },
        update(pad,dt) {
            if (!pad?.connected || !panel.open) return;
            if (pad.just.b) { close(); (quit ?? back)(); }
            else navigateDialog(card,pad,dt,vertical,horizontal);
        }
    };
}
