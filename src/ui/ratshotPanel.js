import {syncSynergyRewards,setEquippedHat,isHatUnlocked} from '../game/wardrobe.js';
import {applyEquippedHat} from '../game/catHats.js';
import {alchemyPortrait} from './alchemyPortrait.js';
import {RECIPES,completes,synergyProgress,LEGENDARY_EVOLUTIONS} from '../game/ratshotEvolutions.js';
import {gameSfx} from '../systems/gameSfx.js';
import {t} from '../i18n/index.js';
import {createHoldRepeat,navigateDialog} from '../core/gamepad.js';
import {PERK_RARITY,UPGRADE_KIND,WEAPONS} from '../game/ratshotRules.js';
import {BOSSES,bossRecord} from '../game/ratshotBosses.js';
import {createWinConfetti} from './winConfetti.js';
import {perkReveal} from './perkReveal.js';

/** The choice of one card out of three after a room, and the result card. */
export function ratshotPanel({player,gameMusic}={}) {
    const panel = document.createElement('dialog'); panel.className = 'heist-panel fight-panel ratshot-panel'; panel.setAttribute('aria-labelledby','ratshot-title'); document.body.append(panel);
    const card = document.createElement('div'); card.className = 'wood-board heist-card'; panel.append(card);
    const confetti = createWinConfetti(panel), vertical = createHoldRepeat(), horizontal = createHoldRepeat();
    let readyAt = 0, reading = false;
    const recipe = id => RECIPES[id].map(key => t('ratshot.up.'+key)).join(' + ');
    const tier = id => RECIPES[id].length===3 ? t('ratshot.rarity.legendary')+' · ' : '';
    function celebrate(ids,done) {
        const [id,...rest]=ids;
        if (!id) { done(); return; }
        const stage=element('div','evo-stage');
        const pieces=element('div','evo-pieces');
        for (const key of RECIPES[id]) pieces.append(element('b','',t('ratshot.up.'+key)));
        const award=element('div','evo-award');
        award.append(element('strong','',t('evo.'+id)),element('p','',t('evo.'+id+'.info')));
        const sparks=element('div','evo-sparks');
        for (let i=0;i<20;i++) {
            const mote=element('i','');
            mote.style.setProperty('--a',i*18+'deg');
            mote.style.setProperty('--d',75+i%4*23+'px');
            sparks.append(mote);
        }
        stage.append(pieces,sparks,award);
        const line=element('p','evo-quote','“'+t('evo.line'+Math.floor(Math.random()*3))+'”');
        open(tier(id)+t('ratshot.title'),t('evo.unlock'),[stage,line],
            [button('is-go',t('evo.continue'),'',()=>celebrate(rest,done))],'evo-next');
        panel.classList.add('evo-celebration');
        const sound=()=>gameSfx.perkReveal('evolution');
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) sound();
        else {
            readyAt=performance.now()+1000;
            award.addEventListener('animationstart',sound,{once:true});
        }
    }
    let leavePreview=null;
    function prize(unlocked,done) {
        const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
        const stage=element('div','alchemy-stage');
        const canvas=element('canvas','alchemy-cat');
        const photo=element('img','alchemy-cat');
        photo.src='/wardrobe/alchemist.webp'; photo.alt=t('hat.alchemist');
        stage.append(photo,canvas);
        const show=unlocked&&!reduced;
        if (show) {
            stage.classList.add('is-finale');
            const orbit=element('div','alchemy-orbit');
            orbit.setAttribute('aria-hidden','true');
            Object.keys(RECIPES).forEach((id,i,keys)=>{
                const a=(i/keys.length)*2*Math.PI;
                const tile=element('b','',t('evo.'+id));
                tile.style.left=(50+42*Math.cos(a))+'%';
                tile.style.top=(50+42*Math.sin(a))+'%';
                tile.style.setProperty('--tilt',Math.sin(a*2)*14+'deg');
                tile.style.setProperty('--order',i);
                orbit.append(tile);
                for(let j=0;j<6;j++) {
                    const glow=element('i','');
                    glow.style.left=tile.style.left; glow.style.top=tile.style.top;
                    glow.style.setProperty('--dx',(Math.cos(a)*-190+Math.sin(i*7+j)*65)+'px');
                    glow.style.setProperty('--dy',(Math.sin(a)*-105+Math.cos(i*7+j)*60)+'px');
                    glow.style.setProperty('--order',i+j*.6);
                    orbit.append(glow);
                }
            });
            stage.append(orbit);
        }
        let disposed=false,portrait=null,frame=0;
        const finish=equip=>{
            if (disposed) return;
            disposed=true;
            cancelAnimationFrame(frame);portrait?.dispose();
            if(unlocked)gameMusic?.stopVictory();
            leavePreview=null;
            if (equip) {
                setEquippedHat('alchemist');
                void applyEquippedHat(player?.catModel,{roll:false});
            }
            done();
        };
        if(reading)leavePreview=()=>finish(false);
        const buttons=[];
        if(unlocked)buttons.push(button('is-go',t('evo.equip'),'',()=>finish(true)));
        buttons.push(button(unlocked?'is-plain':'is-go',t(reading?'evo.backBook':'evo.continue'),'',()=>finish(false)));
        const caption=element('p','alchemy-quote',t(unlocked?'film.alchemist':'hat.alchemist.how'));
        open(t(unlocked?'evo.prize':'evo.mythic'),t('hat.alchemist'),[stage,caption],buttons,'alchemy-actions');
        if (unlocked) gameMusic?.playVictory();
        if (show) {
            readyAt=performance.now()+2350;
            stage.addEventListener('animationstart',e=>{
                if(e.animationName==='alchemy-light'&&card.contains(stage))gameSfx.perkReveal('evolution');
            });
        }
        const start=performance.now();
        if (player?.catModel) alchemyPortrait(canvas,player.catModel).then(view=>{
            if(disposed){view.dispose();return;}
            portrait=view;
            const paint=now=>{
                const time=(now-start)/1000;
                view.draw(reduced?0:time,!show||time>=1.91);
                photo.hidden=true;
                if (!reduced) frame=requestAnimationFrame(paint);
            };
            paint(performance.now());
        }).catch(()=>{canvas.hidden=true;});
    }
    function closeBook() {
        if (leavePreview) { leavePreview(); return; }
        reading=false;
        panel.close();
    }
    function journal(game) {
        reading=true;
        panel.classList.remove('heist-gold','evo-celebration');
        const {found,legendary}=synergyProgress(game.evolutions);
        const unlocked=isHatUnlocked('alchemist');
        const reward=element('div','alchemy-progress');
        const image=element('img','');
        image.src='/wardrobe/alchemist.webp';image.alt='';
        const info=element('div','');
        const meter=element('progress','');
        meter.max=Object.keys(RECIPES).length;meter.value=found.size;
        info.append(element('strong','',t('evo.mythic')+' · '+t('hat.alchemist')),meter,
            element('small','',t('ratshot.rarity.legendary')+' '+legendary+' / '+LEGENDARY_EVOLUTIONS.length));
        if(!unlocked)info.append(element('small','',t('hat.alchemist.how')));
        reward.append(image,info);
        const pages=element('div','evo-pages wood-body');
        const entries=Object.keys(RECIPES);
        for (const id of entries) {
            const parts=RECIPES[id], active=game.evolved(id), known=active||found.has(id);
            const entry=element('article','evo-entry'+(active?' is-current':known?'':' is-secret'));
            const clue=parts.find(p=>game.has(p)) ?? parts[0];
            entry.append(element('small','',tier(id)+(active?t('evo.active'):known?t('evo.found'):'◆  ?')),
                element('strong','',known?t('evo.'+id):'???'),
                element('div','',known?recipe(id):t('evo.hint',{perk:t('ratshot.up.'+clue),n:parts.length-1})));
            if (known) entry.append(element('p','',t('evo.'+id+'.info')));
            pages.append(entry);
        }
        open(t('ratshot.title')+' · '+entries.filter(id=>found.has(id)||game.evolved(id)).length+' / '+entries.length,
            t('evo.journal'),[reward,pages],[
                button('is-go',t('evo.back'),'',()=>{reading=false;}),
                button('is-plain',t(unlocked?'evo.replay':'evo.previewHat'),'',()=>prize(unlocked,()=>journal(game)))
            ],'alchemy-actions');
        readyAt=performance.now();
    }
    let reveal = null, opened = '';
    /** Put the cards in their slots and let the tin deal them. */
    function deal(row,buttons,crate) {
        const slots = buttons.map(btn => {
            const slot = element('div','shot-slot'), face = element('div','shot-face');
            if (btn.dataset.rarity) slot.dataset.rarity = btn.dataset.rarity;
            face.append(btn); slot.append(face); row.append(slot);
            return slot;
        });
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const best = ['legendary','epic'].find(tier => buttons.some(b => b.dataset.rarity === tier));
            if (best) gameSfx.perkReveal(best);
            return;
        }
        requestAnimationFrame(() => { if (row.isConnected && panel.open) reveal = perkReveal(panel,row,slots,buttons,{crate}); });
        // Nothing can be picked before the first card has been dealt.
        readyAt = performance.now()+120;
        row.classList.add('is-dealing'); if (crate) row.classList.add('is-sealed');
    }
    /** The first press during the show only ends it. */
    function hurry() { if (!reveal?.active) return false; reveal.skip(); readyAt = performance.now()+320; return true; }
    panel.addEventListener('pointerdown',hurry);
    function element(tag,className,text = '') { const el = document.createElement(tag); if (className) el.className = className; el.textContent = text; return el; }
    function button(kind,label,detail,action) {
        const el = element('button',kind); el.type = 'button'; el.append(element('b','',label)); if (detail) el.append(element('span','',detail));
        // A finger or button that is still firing must not pick a card.
        el.onclick = () => { if (performance.now() < readyAt || hurry()) return; reveal?.stop(); reveal = null; confetti.stop(); panel.close(); action(); };
        return el;
    }
    function open(kicker,title,body,buttons,rowClass = 'heist-tiers',crate = true) {
        reveal?.stop(); reveal = null;
        panel.classList.remove('evo-celebration');
        const heading = element('h1','',title), row = element('div',rowClass); heading.id = 'ratshot-title';
        readyAt = performance.now()+350;
        if (row.classList.contains('shot-cards')) deal(row,buttons,crate);
        else row.append(...buttons);
        card.replaceChildren(element('p','wood-kicker',kicker),heading,...body,row); if (!panel.open) panel.showModal(); buttons[0].focus();
    }
    panel.oncancel = event => { event.preventDefault(); if (reading) closeBook(); };
    panel.onkeydown = event => {
        if (reading && !leavePreview && ['ArrowUp','ArrowDown','PageUp','PageDown'].includes(event.key)) {
            event.preventDefault();
            card.querySelector('.evo-pages').scrollTop += (event.key.endsWith('Up')?-1:1)*(event.key.startsWith('Page')?220:80);
        } else if (event.key.startsWith('Arrow')) { event.preventDefault(); const list = [...card.querySelectorAll('button:enabled')], step = ['ArrowUp','ArrowLeft'].includes(event.key) ? -1 : 1; list[(list.indexOf(document.activeElement)+step+list.length)%list.length].focus(); }
        event.stopPropagation();
    };
    return {
        journal,
        get reading() { return reading; },
        offer(game,ids,done) {
            panel.classList.remove('heist-gold');
            const draw = (cards,crate = true) => {
                const buttons = cards.map(id => {
                    const gun = !!WEAPONS[id], kind = gun ? 'gun' : UPGRADE_KIND[id] ?? 'luck';
                    const unlocks=completes(game.upgrades,id);
                    const el = button('is-plain shot-card is-'+kind,t((gun ? 'ratshot.gun.' : 'ratshot.up.')+id),
                        t((gun ? 'ratshot.gunHow.' : 'ratshot.upHow.')+id),() => { game.choose(id);
                            const earned=syncSynergyRewards(game);
                            celebrate(unlocks,earned?()=>prize(true,done):done); });
                    if (unlocks.length) el.append(element('small','evo-preview',t('evo.preview')+' · '+unlocks.map(key=>t('evo.'+key)).join(' / ')));
                    el.dataset.card = id;
                    const rarity = PERK_RARITY[id];
                    if (rarity) el.dataset.rarity = rarity;
                    const label = (rarity ? t('ratshot.rarity.'+rarity)+' · ' : '')+t('ratshot.kind.'+kind);
                    el.prepend(element('i','',label));
                    return el;
                });
                open(t(game.elitePerkDue ? 'ratshot.eliteReward' : 'ratshot.supplies'),t(!game.guns[1] ? 'ratshot.pickGun' : game.due > 1 ? 'ratshot.pickMore' : 'ratshot.pick',{n:game.due}),[],buttons,'heist-tiers shot-cards',crate);
                if (!game.guns[1]) return;
                const reroll = element('button','is-plain shot-reroll',t(game.canReroll ? 'ratshot.reroll' : 'ratshot.rerolled'));
                reroll.type = 'button';
                reroll.disabled = !game.canReroll;
                reroll.onclick = () => {
                    if (performance.now() < readyAt || hurry()) return;
                    const next = game.reroll(cards);
                    if (next) draw(next,false);
                };
                card.append(reroll);
            };
            // One tin a room. The second and third card come straight from the reels.
            const visit = game.floor+'-'+game.stage;
            draw(ids,opened !== visit); opened = visit;
        },
        show(result,game,{titles,zen,marks,again,leave,deeper,more = ''}) {
            panel.classList.toggle('heist-gold',result === 'won' && game.elite);
            const stats = element('div','heist-stats'), seconds = Math.round(game.elapsed);
            for (const [label,value] of [['ratshot.statRats',game.downed],['fight.statPerfect',game.perfects],['fight.statHits',game.hits],['fight.statTime',Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')]]) { const cell = element('div','',t(label)); cell.prepend(element('strong','',String(value))); stats.append(cell); }
            const words = {champion:'iron',summoner:'hex',alien:'visitor'}[game.encounter], record = bossRecord();
            const body = [element('p','',t(result === 'won' ? words ? words+'.winText' : (game.elite ? 'ratshot.wonElite' : 'ratshot.wonText') : game.floor > 1 ? 'ratshot.lostDeep' : 'ratshot.lostText',{n:game.stage+1,floor:game.floor})),stats];
            if (zen && marks) body.push(element('p','shot-marks',t('ratshot.marks',{n:marks.toLocaleString('en-US')})));
            if (record.floor) body.push(element('p','shot-record',t('ratshot.record',{floor:record.floor,n:record.beaten.length,total:BOSSES.length})));
            if (titles.length) body.push(element('div','heist-awards',t('fight.unlocked',{list:titles.join('  ★  ')})));
            if (deeper) body.push(element('p','shot-deeper',t('ratshot.deeperText')));
            if (more) body.push(element('p','mini-more',more));
            open(t('ratshot.title'),t(result === 'won' ? words ? words+'.win' : 'ratshot.won' : 'ratshot.lost'),body,[...(deeper ? [button('is-go',t('ratshot.deeper'),'',deeper)] : []),button(deeper ? 'is-plain' : 'is-go',t(zen ? 'heist.continue' : 'heist.replay'),'',again),...(zen ? [] : [button('is-quit',t('menu.mainMenu'),'',leave)])]);
            card.querySelector('.heist-tiers')?.classList.toggle('is-single',zen);
            if (result === 'won') confetti.start();
        },
        update(pad,dt) {
            if (!pad?.connected) return;
            if (reading) {
                if (pad.just.b || pad.just.start) { closeBook(); return; }
                if (leavePreview) { navigateDialog(card,pad,dt,vertical,horizontal); return; }
                if (pad.just.a) { document.activeElement?.click(); return; }
                if (horizontal(pad.menuX,dt)) {
                    const choices=card.querySelectorAll('button');
                    choices[document.activeElement===choices[0]?1:0].focus();
                }
                const move = pad.menuY || pad.lookY || 0;
                if (Math.abs(move)>.15) card.querySelector('.evo-pages').scrollTop += move*dt*530;
                return;
            }
            navigateDialog(card,pad,dt,vertical,horizontal);
        }
    };
}
