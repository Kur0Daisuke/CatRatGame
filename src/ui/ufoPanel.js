import {t} from '../i18n/index.js';
import {createHoldRepeat,navigateDialog} from '../core/gamepad.js';
import {GOODS} from '../game/nightTrader.js';
import {REWARD_MARKS} from '../game/ufoStory.js';

const ART={star:'🌟',wind:'🌬️',heart:'❤️'},num=n=>n.toLocaleString();
function el(parent,tag,cls='',text=''){
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    e.textContent=text;parent?.append(e);
    return e;
}

/** What the ship leaves behind: three presents, and the cat takes one of them. */
export function ufoPanel(done){
    const panel=el(document.body,'dialog','heist-panel trader-panel ufo-panel'),card=el(panel,'div','wood-board heist-card');
    panel.setAttribute('aria-labelledby','ufo-title');
    const vertical=createHoldRepeat(),horizontal=createHoldRepeat();
    panel.oncancel=e=>e.preventDefault();
    panel.onkeydown=e=>{
        if(e.key.startsWith('Arrow')){
            e.preventDefault();
            const all=[...card.querySelectorAll('button')],i=all.indexOf(document.activeElement);
            all[(i+(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1)+all.length)%all.length].focus();
        }
        e.stopPropagation();
    };
    return {
        /** `take` gets the id of the present, and the good if it is one, or null. */
        open({visit,marks,told,left,rewards,take}){
            card.replaceChildren();
            const close=reward=>{panel.close();done();take(reward);};
            el(card,'p','wood-kicker',visit.kind==='reunion'?t('ufo.title'):told.chapter?t('ufo.chapterDone',{n:visit.chapter+1}):t('ufo.twist.'+(visit.twist??'none')));
            el(card,'h1','',t(told.finale?'ufo.theEnd':told.open?'ufo.openEnd':'ufo.won.'+visit.kind)).id='ufo-title';
            el(card,'p','heist-marks',t('ufo.marks',{n:num(marks)}));
            el(card,'p','',t(told.finale?'ufo.epilogue':told.open?'ufo.openText':told.chapter&&left?'ufo.next'+visit.chapter:'ufo.choose'));
            const shelf=el(card,'div','trader-shelf');
            for(const reward of rewards){
                const {id,item}=reward,good=el(shelf,'article','trader-good');
                el(good,'i','',reward.art??(item?GOODS[item].art:ART[id]));
                el(good,'b','',t(item?'trader.'+item:'ufo.gift.'+id,{n:num(REWARD_MARKS)}));
                el(good,'p','',t(item?'trader.how.'+item:'ufo.how.'+id,{n:num(REWARD_MARKS*(id==='double'?1.5:1))}));
                const b=el(good,'button','is-go',t('ufo.take'));b.type='button';b.onclick=()=>close(reward);
            }
            const leave=el(card,'button','heist-back is-quit',t('ufo.nothing'));leave.type='button';leave.onclick=()=>close(null);
            if(!panel.open)panel.showModal();
            shelf.querySelector('button').focus();
        },
        /** Thrown out. The door is still open: `answer` gets true for another go. */
        retry(reason,answer){
            card.replaceChildren();const close=yes=>{panel.close();done();answer(yes);};
            el(card,'p','wood-kicker',t('ufo.title'));el(card,'h1','',t('ufo.retry.'+reason)).id='ufo-title';el(card,'p','',t('ufo.retry.text'));
            const row=el(card,'div','heist-tiers');
            for(const [cls,label,yes] of [['is-go','ufo.retry.again',true],['is-quit','ufo.retry.leave',false]]){const b=el(row,'button',cls,t(label));b.type='button';b.onclick=()=>close(yes);}
            if(!panel.open)panel.showModal();row.firstChild.focus();
        },
        update(pad,dt){if(pad?.connected&&panel.open)navigateDialog(card,pad,dt,vertical,horizontal);}
    };
}
