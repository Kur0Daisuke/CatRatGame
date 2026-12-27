import {t} from '../i18n/index.js';
import {tiers,heistClockText} from '../game/heistRules.js';
import {createHoldRepeat} from '../core/gamepad.js';
import {createWinConfetti} from './winConfetti.js';

function duration(seconds){
    const tenths=Math.round(seconds*10);
    return Math.floor(tenths/600)+':'+((tenths%600)/10).toFixed(1).padStart(4,'0');
}

export function heistPanel(play,back){
    const panel=document.createElement('dialog');
    panel.className='heist-panel';
    panel.setAttribute('aria-labelledby','heist-name');
    document.body.append(panel);
    const card=document.createElement('div');
    card.className='wood-board heist-card';
    panel.append(card);
    const confetti=createWinConfetti(panel);
    let level=1,leave=back;
    const vertical=createHoldRepeat(),horizontal=createHoldRepeat();
    function move(step){
        const buttons=[...card.querySelectorAll('button')];
        const i=buttons.indexOf(document.activeElement);
        buttons[(i+step+buttons.length)%buttons.length].focus();
    }
    function close(){
        confetti.stop();
        panel.close();
    }
    panel.oncancel=e=>{e.preventDefault();close();leave();};
    panel.onkeydown=e=>{
        if(e.key.startsWith('Arrow')){
            e.preventDefault();
            move(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1);
        }
        e.stopPropagation();
    };
    /** In Zen the cat is back in the yard already: there is only one way on, and `more` tells about the full game. */
    function show(result,game,marks,continueZen,more=''){
        leave=continueZen??back;
        const won=result==='won',gold=won&&game.bank===4;
        const heading=gold?'goldWin':result||'title';
        panel.classList.toggle('heist-gold',gold);
        card.innerHTML='<p class="wood-kicker">'+t('heist.file')+'</p><h1 id="heist-name">'+t('heist.'+heading)+'</h1>';
        const list=document.createElement('div');
        list.className='heist-tiers';
        if(result){
            const message=won?t(gold?'heist.goldPraise':'heist.praise'):t(game.time<=0?'heist.timeout':'heist.busted');
            const stats=[[t('heist.time'),duration(won?game.deliveryTimes.at(-1):game.elapsed)],
                [t('heist.delivered'),game.bank],[t('heist.alarms'),game.alarm]];
            card.innerHTML+='<p>'+message+'</p><div class="heist-stats">'+stats.map(([label,value])=>
                '<div><strong>'+value+'</strong>'+label+'</div>').join('')+'</div>';
            if(gold)card.innerHTML+='<p class="heist-split">'+t('heist.split',{time:duration(game.deliveryTimes[2])})+'</p>';
            if(continueZen)card.innerHTML+='<p class="heist-marks">'+t('heist.marks',{n:marks})+'</p>';
            if(game.rewards){
                const {streak,titles}=game.rewards;
                const rewards=document.createElement('div');
                rewards.className='heist-awards';
                rewards.textContent=t('heist.streak',{n:streak})+(titles.length?' · '+titles.join('  ★  '):'');
                card.append(rewards);
            }
            const again=document.createElement('button');
            again.className='is-go';
            again.textContent=t(continueZen?'heist.continue':'heist.replay');
            again.onclick=()=>{close();if(continueZen)continueZen();else play(level);};
            list.append(again);
        }else{
            card.innerHTML+='<p>'+t('heist.brief')+'</p>';
            tiers.forEach(([time,count],i)=>{
                const b=document.createElement('button');
                b.className='is-go';
                b.innerHTML='<b>'+t('heist.tier'+i)+'</b><span>'+t('heist.guards',{n:count})+'  ·  '+heistClockText(time)+'</span>';
                b.onclick=()=>{level=i;close();play(i);};
                list.append(b);
            });
        }
        if(more){const note=document.createElement('p');note.className='mini-more';note.textContent=more;card.append(note);}
        card.append(list);list.classList.toggle('is-single',!!continueZen);
        const menu=document.createElement('button');
        menu.textContent=t('menu.mainMenu');
        menu.className='is-quit';
        menu.onclick=()=>{close();back();};
        if(continueZen);
        else if(result)list.append(menu);
        else {menu.className='heist-back is-quit';card.append(menu);}
        panel.showModal();
        list.children[result?0:level].focus();
        if(won)confetti.start();
    }
    return {show,update(pad,dt){
        if(!pad?.connected)return;
        const y=vertical(pad.menuY,dt),x=horizontal(pad.menuX,dt);
        if(y||x)move(y||x);
        if(pad.just.b){close();leave();}
        else if(pad.just.a||pad.just.start)document.activeElement?.click();
    }};
}
