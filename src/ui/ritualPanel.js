import {t} from '../i18n/index.js';
import {createHoldRepeat,navigateDialog} from '../core/gamepad.js';
import {CALLS,DON_LEAST,FOLD_SHARE,dealFaces,settleFaces} from '../game/ritualRules.js';

const ART={boss:'🛸',golden:'🐀',scarecrow:'🎃',champion:'🥊',don:'🎩',xenorat:'👾',tank:'🥫',race:'🏁'};
const num=n=>n.toLocaleString(),face=n=>['J','Q','K','A'][n-11]??String(n);
function el(parent,tag,cls='',text=''){const e=document.createElement(tag);if(cls)e.className=cls;e.textContent=text;parent?.append(e);return e;}

/** Two cards of the ritual: the leader's empty place, and a hand with the Don. */
export function ritualPanel(done){
    const panel=el(document.body,'dialog','heist-panel trader-panel ritual-panel'),card=el(panel,'div','wood-board heist-card');
    panel.setAttribute('aria-labelledby','ritual-title');
    const vertical=createHoldRepeat(),horizontal=createHoldRepeat();
    let leave=()=>{};
    const close=then=>{panel.close();done();then?.();};
    panel.oncancel=e=>{e.preventDefault();leave();};
    panel.onkeydown=e=>{
        if(e.key.startsWith('Arrow')&&e.target.tagName!=='INPUT'){
            e.preventDefault();const all=[...card.querySelectorAll('button:not(:disabled),input')],i=all.indexOf(document.activeElement);
            all[(i+(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1)+all.length)%all.length].focus();
        }
        e.stopPropagation();
    };
    function open(kicker,title,line){
        card.replaceChildren();el(card,'p','wood-kicker',kicker);el(card,'h1','',title).id='ritual-title';if(line)el(card,'p','',line);
        if(!panel.open)panel.showModal();
    }
    const button=(parent,cls,label,run)=>{const b=el(parent,'button',cls,label);b.type='button';b.onclick=run;return b;};
    return {
        /** `answer` gets the call the cat has picked, or null. */
        seat(choices,answer){
            leave=()=>close(()=>answer(null));
            open(t('ritual.kicker'),t('ritual.seat'),t('ritual.seatText'));
            const shelf=el(card,'div','trader-shelf');
            for(const id of choices){
                const good=el(shelf,'article','trader-good');good.style.boxShadow='inset 0 0 0 2px #'+CALLS[id].color.toString(16).padStart(6,'0')+'99';
                el(good,'i','',ART[id]);el(good,'b','',t('ritual.name.'+id));el(good,'p','',t('ritual.what.'+id));
                button(good,'is-go',t('ritual.callIt'),()=>close(()=>answer(id)));
            }
            button(card,'heist-back is-quit',t('ritual.callNone'),()=>leave());
            shelf.querySelector('button').focus();
        },
        /** One hand. `answer` gets what was won or lost. */
        don(pocket,answer){
            leave=()=>close(()=>answer(0));
            const hand=dealFaces();let bet=0,sure=false;
            function stake(){
                open(t('ritual.don.kicker'),t('ritual.don.title'),t('ritual.don.rules'));
                const row=el(card,'div','don-bet'),field=el(row,'input');field.type='number';field.min=DON_LEAST;field.max=pocket;field.step=1;field.inputMode='numeric';field.value=Math.min(pocket,500);field.setAttribute('aria-label',t('trader.stakeAmount'));
                el(row,'span','',t('trader.pocket',{n:num(pocket)}));
                const buttons=el(card,'div','heist-tiers'),go=button(buttons,'is-go',t('ritual.don.deal'),()=>{
                    bet=Math.floor(Number(field.value));
                    if(!(bet>=DON_LEAST&&bet<=pocket)){field.focus();return;}
                    if(!sure&&bet*2>=pocket){sure=true;go.textContent=t('trader.sure');return;}
                    look();
                });
                field.oninput=()=>{sure=false;go.textContent=t('ritual.don.deal');};
                button(buttons,'is-quit',t('ritual.don.leave'),()=>leave());go.focus();
            }
            const cards=shown=>{const row=el(card,'div','don-cards');for(const [who,value] of [['his',hand.his],['mine',shown?hand.mine:null]]){const c=el(row,'div','don-card'+(value===null?' is-back':''));el(c,'b','',value===null?'?':face(value));el(c,'small','',t('ritual.don.'+who));}};
            function look(){
                open(t('ritual.don.bet',{n:num(bet)}),t('ritual.don.look'),t(hand.worried?'ritual.don.worried':'ritual.don.grins'));cards(false);
                const row=el(card,'div','heist-tiers is-three'),enough=bet*2<=pocket;
                button(row,'is-go',t('ritual.don.call'),()=>show('call'));
                const raise=button(row,'is-go',t('ritual.don.raise',{n:num(bet*2)}),()=>show('raise'));raise.disabled=!enough;
                button(row,'is-quit',t('ritual.don.fold',{n:num(Math.max(1,Math.floor(bet*FOLD_SHARE)))}),()=>show('fold'));
                leave=()=>show('fold');row.firstChild.focus();
            }
            function show(move){
                const result=settleFaces(hand,bet,move);leave=()=>close(()=>answer(result));
                open(t('ritual.don.kicker'),t(result>0?'ritual.don.won':result<0?'ritual.don.lost':'ritual.don.tie'),t(result>0?'ritual.don.wonText':move==='fold'?'ritual.don.foldText':result<0?'ritual.don.lostText':'ritual.don.tieText'));
                cards(true);if(result)el(card,'p','heist-marks',(result>0?'+':'−')+num(Math.abs(result)));
                button(card,'heist-back is-go',t('heist.continue'),()=>leave()).focus();
            }
            stake();
        },
        update(pad,dt){if(!pad?.connected||!panel.open)return;if(pad.just.b)leave();else navigateDialog(card,pad,dt,vertical,horizontal);}
    };
}
