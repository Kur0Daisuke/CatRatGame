import {t} from '../i18n/index.js';
import {createHoldRepeat,navigateDialog} from '../core/gamepad.js';
import {GOODS,STAKE_CATCHES,STAKE_MIN} from '../game/nightTrader.js';

const num=n=>n.toLocaleString();
function el(parent,tag,cls='',text=''){
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    e.textContent=text;parent?.append(e);
    return e;
}

/** The stall of the night trader, and the map that asks which burrow to dig. `done` gives the yard back. */
export function traderPanel(done){
    const panel=el(document.body,'dialog','heist-panel trader-panel'),card=el(panel,'div','wood-board heist-card');
    panel.setAttribute('aria-labelledby','trader-title');
    const vertical=createHoldRepeat(),horizontal=createHoldRepeat();
    let leave=()=>{};
    function close(then){panel.close();done();then?.();}
    panel.oncancel=e=>{e.preventDefault();leave();};
    panel.onkeydown=e=>{
        if(e.key.startsWith('Arrow')&&e.target.tagName!=='INPUT'){
            e.preventDefault();
            const all=[...card.querySelectorAll('button:not(:disabled),input')],i=all.indexOf(document.activeElement);
            all[(i+(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1)+all.length)%all.length].focus();
        }
        e.stopPropagation();
    };
    function open(kicker,title,line){
        card.replaceChildren();
        el(card,'p','wood-kicker',kicker);el(card,'h1','',title).id='trader-title';el(card,'p','',line);
        if(!panel.open)panel.showModal();
    }
    const button=(parent,cls,label,run)=>{const b=el(parent,'button',cls,label);b.type='button';b.onclick=run;return b;};

    /** `stock` are three goods, `pocket` the loose marks, and `buy` answers whether the deal went through. */
    function trade({stock,pocket,full,buy}){
        let sure='';
        leave=()=>close();
        function paint(){
            open(t('trader.pocket',{n:num(pocket)}),t('trader.title'),t(full?'trader.fullPaws':'trader.offer'));
            const shelf=el(card,'div','trader-shelf');
            for(const id of stock){
                const {price,art,carry}=GOODS[id],blocked=carry&&full,poor=pocket<(price||STAKE_MIN);
                const good=el(shelf,'article','trader-good'+(id==='scroll'?' is-rare':''));
                el(good,'i','',art);el(good,'b','',t('trader.'+id));el(good,'p','',t('trader.how.'+id,{n:STAKE_CATCHES}));
                // The cat may bet any amount.
                let field=null;
                if(id==='stake'){field=el(good,'input','');field.type='number';field.min=STAKE_MIN;field.max=pocket;field.step=1;field.inputMode='numeric';field.value=Math.min(pocket,500);field.disabled=poor;field.setAttribute('aria-label',t('trader.stakeAmount'));field.oninput=()=>{sure='';go.textContent=words();};}
                const amount=()=>field?Math.floor(Number(field.value)):price,words=()=>sure===id?t('trader.sure'):field?t('trader.stakeGo'):num(price);
                const go=button(good,'is-go',words(),()=>{
                    const n=amount();
                    if(!(n>=(field?STAKE_MIN:1)&&n<=pocket)){field?.focus();return;}
                    // Half of what the cat carries is worth a second thought.
                    if(sure!==id&&n*2>=pocket){sure=id;go.textContent=words();return;}
                    close(()=>buy(id,n));
                });
                go.disabled=blocked||poor;
                if(poor)el(good,'small','',t('trader.poor'));
            }
            button(card,'heist-back is-quit',t('trader.leave'),()=>leave());
        }
        paint();
        (card.querySelector('.trader-good button:not(:disabled)')??card.querySelector('.is-quit')).focus();
    }
    /** `names` maps a burrow to the key of its title. */
    function burrows(answer,names){
        leave=()=>close(()=>answer(null));
        open(t('trader.map'),t('trader.mapTitle'),t('trader.how.map'));
        const row=el(card,'div','heist-tiers');
        for(const [id,title] of Object.entries(names))button(row,'is-go',t(title),()=>close(()=>answer(id)));
        button(card,'heist-back is-quit',t('trader.later'),()=>leave());
        row.firstChild.focus();
    }
    return {trade,burrows,update(pad,dt){
        if(!pad?.connected||!panel.open)return;
        if(pad.just.b)leave();
        else navigateDialog(card,pad,dt,vertical,horizontal);
    }};
}
