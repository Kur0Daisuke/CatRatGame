import {t} from '../i18n/index.js';
import {job,RANKS,REWARDS,ROOMS} from '../game/zenGuild.js';
import {unlockHat,unlockCoat} from '../game/wardrobe.js';
import {gameSfx} from '../systems/gameSfx.js';
import {createHoldRepeat,usingGamepad,PAD_BINDS} from '../core/gamepad.js';
import {bindLabel,getBind,matchesBind} from '../core/keybinds.js';
import {crumple} from '../tutorial/paper.js';
import {pickDlg} from '../i18n/say.js';
import {JOB_IDS} from '../game/eveningRules.js';
import '../styles/journal.css';

const text=(id,vars)=>t('guild.'+id,vars);
export function el(parent,tag,cls,text=''){
    const node=document.createElement(tag);
    node.className=cls;
    node.textContent=text;
    parent.append(node);
    return node;
}
function button(parent,text,action,cls=''){
    const b=el(parent,'button',cls,text);
    b.type='button';b.onclick=action;return b;
}
export function bar(parent,value,max){
    const track=el(parent,'span','jc-meter');
    el(track,'i','').style.width=100*Math.min(1,value/max)+'%';
}
export const num=n=>Math.floor(n).toLocaleString();
const paw='<svg aria-hidden="true" viewBox="0 0 40 38" fill="currentColor"><ellipse cx="6" cy="15" rx="4" ry="6"/><ellipse cx="15" cy="8" rx="4" ry="6"/><ellipse cx="25" cy="8" rx="4" ry="6"/><ellipse cx="34" cy="15" rx="4" ry="6"/><path d="M8 26Q20 7 32 26Q38 37 26 35Q20 33 14 35Q2 37 8 26"/></svg>';
const titles=['Cheese Heist','Lucky Whisker','Fight Club','Project Pawl','Ratshot'];

const ROMAN=['I','II','III'];
// Who pinned it up. Drawn with the same pen as the handbook.
const FACES={
    farmer:'<path d="M3 17q17-7 34 0-4 3-8 2.500V26q-9 9-18 0v-6.500Q7 20 3 17z"/><path d="M11 14q1-9 9-9t9 9q-9-3-18 0z"/><path d="M13 27q7 6 14 0-1 8-7 8t-7-8z" class="b"/>',
    rat:'<circle cx="9" cy="12" r="7"/><circle cx="31" cy="12" r="7"/><path d="M8 18q12-12 24 0-2 13-12 18Q10 31 8 18z"/><path d="M9 18h22v5q-5 3-9 0h-4q-5 3-9 0z" class="b"/>',
    elder:'<path d="M7 4l8 7h10l8-7 1 17q-2 13-14 14Q8 34 6 21z"/><path d="M12 20l6 1m10-1-6 1M18 28q2 2 4 0M14 30l-4 8m16-8 4 8" class="l"/>',
    portal:'<circle cx="20" cy="20" r="17"/><path d="M12 10l5 5h6l5-5 1 12q-2 9-9 9t-9-9z" class="b"/><path d="M15 21h3m4 0h3" class="l"/>',
    dealer:'<path d="M8 11h24l3 5H5z"/><circle cx="20" cy="24" r="11"/><path d="M10 33l10-4 10 4v5H10z"/><path d="M13 20h14v3H13z" class="b"/><path d="M20 30l-5-3v6zm0 0 5-3v6z" class="b"/>',
    anon:'<path d="M20 3q14 3 13 22l3 13H4l3-13Q6 6 20 3z"/><path d="M12 19q8-8 16 0-1 10-8 13-7-3-8-13z" class="b"/><path d="M18 21q0-3 2.5-3t2 3q-.5 1.5-2 2v2m0 2.500v.5" class="l"/>'
};
const face=by=>'<svg viewBox="0 0 40 40" aria-hidden="true">'+FACES[by]+'</svg>';

// Under every tag: a letter, one more letter, a collar, a coat, a plate, a bulb or a crown.
const PRIZES={
    letters:'M3 5h18v14H3zm2.600 2L12 12.200 18.400 7zM5 9v8h14V9l-7 5.700z',
    slot:'M3 4h13v3h-2V6H5v9h3v2H3zm7 5h11v11H10zm4.600 2v2.600H12v1.900h2.600V18h1.900v-2.500H19v-1.900h-2.500V11z',
    collar:'M4 5c1 6 4 8 8 8s7-2 8-8l2 .6c-.7 5.400-3.400 8.300-7 9.200a3.600 3.600 0 1 1-6 0c-3.600-.9-6.300-3.800-7-9.200z',
    moonstone:'M14.500 2.500A9.500 9.500 0 1 0 21.500 15 8 8 0 0 1 14.500 2.500z',
    plate:'M2 7h20v10H2zm2.500 3.700a1.300 1.300 0 1 0 .1 0zm15 0a1.300 1.300 0 1 0 .1 0zM8 11v2h8v-2z',
    lights:'M9 2h6v4H9zm-.5 5h7c2 2.500 2.500 4.500 2.500 6.500 0 4-2.500 7.500-6 8.500-3.500-1-6-4.500-6-8.500 0-2 .5-4 2.500-6.500z',
    royal:'M3 7l5 4 4-7 4 7 5-4-2 10H5zm2 11.500h14V21H5z'
};
/** What a rank brings, as a picture: real notices, a photo, or the thing itself. */
function peek(parent,i,name){
    const {kind,id,show}=REWARDS[i],box=el(parent,'div','jc-peek is-'+kind);
    box.setAttribute('aria-hidden','true');
    if(show)for(const n of show){
        const j=job(n),paper=el(box,'div','jc-paper jc-mini tier'+j.tier);
        paper.dataset.by=j.by;
        el(paper,'i','').innerHTML=face(j.by);
        el(paper,'b','',text(j.id+'.title'));
        el(paper,'span','','◉ '+num(j.marks));
    }
    else if(kind==='slot')for(const n of [1,2])el(box,'div','jc-paper jc-mini'+(n===2?' is-new':'')).innerHTML=n===1?paw:'<b>+1</b>';
    else if(kind==='plate')el(box,'strong','',name||t('casa.title'));
    else{
        const img=el(box,'img','');
        img.src=kind==='lights'?'/casa/lights.webp':'/wardrobe/'+id+'.webp';img.alt='';img.draggable=false;
    }
}

/**
 * The collar: ten tags, the way to the next one, and a look at what every rank brings. Used at the board and at home.
 * `onPick(reward)` is told what is being looked at, so the yard can show it too.
 */
export function rankPage(parent,guild,{short=false,name='',onPick}={}){
    const r=guild.rank(),{rep}=guild.state,min=RANKS[r-1],next=RANKS[r];
    const box=el(parent,'section','jc-rank'+(r>=8?' gilded':''));
    el(box,'div','jc-tag',String(r));
    el(box,'strong','',text('rank'+(r-1)+'.title'));
    el(box,'span','',next?text('next',{n:num(rep-min),all:num(next-min)}):num(rep)+' REP');
    bar(box,next?rep-min:1,next?next-min:1);
    if(short)return;
    const collar=el(parent,'ol','jc-collar');
    const prize=el(parent,'section','jc-next');
    let picked=-1;
    const tags=RANKS.map((at,i)=>{
        const {kind,id}=REWARDS[i],item=el(collar,'li',(r>i?'earned':'')+(r===i+1?' now':''));
        const tag=button(item,String(i+1),()=>pick(i,true));
        tag.setAttribute('aria-label',text('rank')+' '+(i+1)+' · '+text('rank'+i+'.title')+' · '+text('rank'+i+'.task'));
        tag.onfocus=()=>pick(i,true);
        tag.onpointerenter=e=>{if(e.pointerType==='mouse')pick(i,false);};
        el(item,'i','').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="'+PRIZES[id??kind]+'"/></svg>';
        return tag;
    });
    /** Hovering only turns the page. Choosing a tag also shows the reward in the yard. */
    function pick(i,choose){
        if(choose)onPick?.(REWARDS[i]);
        if(picked===i)return;
        picked=i;
        tags.forEach((tag,n)=>{if(n===i)tag.setAttribute('aria-current','true');else tag.removeAttribute('aria-current');});
        prize.replaceChildren();
        prize.classList.toggle('earned',r>i);
        const words=el(prize,'div','');
        el(words,'small','',text('rank')+' '+(i+1)+'  ·  '+text('rank'+i+'.title'));
        el(words,'b','',text('rank'+i+'.task'));
        el(words,'span','',r>i?'✓ '+text('unlock'):text('togo',{n:num(RANKS[i]-rep)}));
        peek(prize,i,name);
    }
    pick(Math.min(r,RANKS.length-1),false);
}

export function createJournal({wallet,hud,close,say,onRank,chapter}){
    const {guild}=wallet,{state}=guild;
    const book=el(document.body,'dialog','jc-book');
    book.setAttribute('aria-label',text('board'));
    const wrap=el(book,'section','jc-wrap');
    const badge=el(hud,'span','jc-badge');
    const toast=el(document.body,'aside','jc-toast');
    toast.setAttribute('role','status');
    const banner=el(document.body,'section','jc-banner');
    const x=createHoldRepeat(),y=createHoldRepeat();
    let atBoard=false,tab=0,busy=false,confirm='',prior=-1,show=0,party=0,tracker='';
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    function rewards(){
        if(guild.rank()>=4)unlockHat('collar',{silent:true});
        if(guild.rank()>=6)unlockCoat('moonstone',{silent:true});
        if(guild.rank()>=10)unlockHat('royal',{silent:true});
    }
    rewards();
    function hide(){
        if(prior>=0)rewards();
        badge.hidden=toast.hidden=banner.hidden=true;
        party=show=0;prior=-1;
    }
    hide();
    function card(row,j,a){
        const paper=el(row,'article','jc-paper tier'+j.tier);
        const ready=a?.n===j.goal;
        paper.dataset.by=j.by;
        const header=el(paper,'div','jc-by');
        el(header,'i','').innerHTML=face(j.by);
        el(header,'span','',text(j.by)+(j.chain?'  ·  '+ROMAN[j.step]:''));
        el(header,'strong','',text('tier'+j.tier));
        el(paper,'h3','',text(j.id+'.title'));
        if(ready)el(paper,'div','jc-stamp jc-finished','✓ '+text('complete'));
        else el(paper,'q','',text(j.id+'.line'));
        el(paper,'p','',text(j.id+'.task'));
        if(a){
            if(j.kind==='rooms')el(paper,'small','',titles.map((n,i)=>(a.seen.includes(ROOMS[i])?'✓ ':'○ ')+n).join(' · '));
            el(paper,'strong','jc-count',num(a.n)+' / '+j.goal);
            bar(paper,a.n,j.goal);
        }
        el(paper,'b','jc-price','◉ '+num(j.marks)+' '+text('marks')+'  ·  +'+j.rep+' REP');
        const full=state.active.length>=guild.slots();
        const label=!a?!atBoard?text('atBoard'):full?text('full'):text('accept'):ready?text('claim'):confirm===j.id?text('confirm'):text('quit');
        const action=button(paper,label,async()=>{
            if(busy)return;
            if(!a){
                if(!atBoard||!guild.accept(j.id))return;
                busy=true;gameSfx.paper();
                el(paper,'div','jc-stamp').innerHTML=paw+' '+text('accepted');
                await new Promise(resolve=>setTimeout(resolve,reduced.matches?0:520));
                busy=false;paint(text(j.id+'.title')+' · '+text('notice'));
            }else if(ready){
                if(!guild.resolve(j.id,true))return;
                rewards();gameSfx.tutorialSound('success');
                paint(j.step===2?t('casa.chain.'+j.chain):text('banked')+' '+num(j.marks)+' '+text('marks')+'  ·  +'+j.rep+' REP');
            }else if(confirm!==j.id){
                confirm=j.id;action.textContent=text('confirm');
            }else{
                if(!guild.resolve(j.id,false))return;
                busy=true;
                try{await crumple(paper,true);}finally{busy=false;paint(text('dropped'));}
            }
        },a&&!ready?'jc-drop':'jc-go');
        action.disabled=!a&&(full||!atBoard);
    }
    function paint(message=''){
        confirm='';wrap.replaceChildren();
        const head=el(wrap,'header','');
        const name=el(head,'div','');
        el(name,'small','',wallet.profile.name||t('casa.title'));
        el(name,'h2','',[text('board'),text('journal'),text('rep'),t('five.story')][tab]);
        if(tab!==2)rankPage(head,guild,{short:true});
        const nav=el(wrap,'nav','');
        const pending=state.active.filter(a=>job(a.id).goal===a.n).length;
        [text('boardTab'),text('logTab')+'  '+state.active.length+'/'+guild.slots()+(pending?'  ✓ '+pending:''),text('rankTab'),t('five.story')].forEach((label,i)=>{
            const b=button(nav,label,()=>{if(!busy){tab=i;paint();}});
            b.setAttribute('aria-pressed',String(tab===i));
        });
        const row=el(wrap,'div','jc-row'+(tab===1?' jc-active':''));
        if(tab===0)for(const id of state.offers)card(row,job(id));
        if(tab===1){
            for(const a of state.active)card(row,job(a.id),a);
            if(!state.active.length){
                const blank=el(row,'article','jc-paper');
                el(blank,'h3','',text('empty'));
                el(blank,'p','',text('hint'));
                button(blank,text('browse'),()=>{tab=0;paint();},'jc-go');
            }
        }
        if(tab===2){
            const list=el(row,'section','jc-list');
            rankPage(list,guild,{name:wallet.profile.name});
            el(list,'p','',text('rules'));
        }
        if(tab===3){
            const {story,objectives}=chapter(),page=el(row,'section','jc-story');
            if(story.has('city'))el(page,'h3','',t('five.title'));
            const list=el(page,'ol','');
            for(const [id,done] of objectives()){
                el(list,'li',done?'done':'next',(done?'✓  ':'◆  ')+t('five.'+id));
            }
            if(story.allied){
                const {evening}=story;
                el(page,'p','',t(story.has('ready')?'five.wait':evening.all?'eve.gather':'five.brief'));
                if(!evening.met){
                    el(page,'h3','',t('eve.title'));
                    const jobs=el(page,'ol','');
                    for(const id of JOB_IDS)el(jobs,'li',evening.done(id)?'done':'next',(evening.done(id)?'✓  ':'◆  ')+t('eve.'+id)+'  ·  '+t('eve.help.'+id));
                }
            }
        }
        const foot=el(wrap,'footer','');
        if(tab===0&&atBoard)button(foot,state.rerolled?text('used'):text('reroll'),()=>{
            if(!busy&&guild.reroll()){gameSfx.paper();paint(text('fresh'));}
        }).disabled=state.rerolled;
        const left=Math.ceil(state.remaining);
        const time=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
        const hints=[text('timer',{time}),text('bank'),text('claimed')+'  ·  '+state.claimed,tab===3&&chapter().story.failed?t('home.error'):''];
        el(foot,'span','',wallet.failed?t('home.error'):message||hints[tab]).setAttribute('role','status');
        button(foot,text('close'),done);
        nav.children[tab].focus();
    }
    function done(){if(!busy){book.close();close();}}
    function step(dir){
        const all=[...wrap.querySelectorAll('button:not(:disabled)')];
        const i=all.indexOf(document.activeElement);
        all[(i+dir+all.length)%all.length]?.focus();
    }
    book.oncancel=e=>{e.preventDefault();done();};
    book.onkeydown=e=>{
        e.stopPropagation();
        if(!e.repeat&&matchesBind('journal',e)){e.preventDefault();done();return;}
        if(e.key.startsWith('Arrow')){
            e.preventDefault();step(['ArrowDown','ArrowRight'].includes(e.key)?1:-1);
        }
    };
    function celebrate(){
        rewards();onRank();
        banner.replaceChildren();
        const rank=guild.rank(),name=text('rank'+(rank-1)+'.title'),prize=text('rank'+(rank-1)+'.task');
        const icon=el(banner,'div','');icon.innerHTML=paw;
        el(banner,'small','',text('rank')+' '+rank+'  /  '+text('rep'));
        el(banner,'strong','',name);
        el(banner,'span','',text('unlock')+'  ·  '+prize);
        if(!reduced.matches)for(let i=0;i<22;i++){
            const dust=el(banner,'i','');
            dust.style.cssText='left:'+Math.random()*100+'%;animation-delay:'+Math.random()+'s';
        }
        party=3.4;
        gameSfx.tutorialSound('success');
        say(pickDlg('dlg.fame.4',3));
    }
    function tick(dt,safe){
        if(!wallet.active){if(!badge.hidden)hide();return;}
        badge.hidden=false;
        if(prior!==state.rep){
            if(guild.changes.has('rank'))rewards();
            const r=guild.rank(),min=RANKS[r-1],max=RANKS[r];
            badge.innerHTML=paw;el(badge,'b','','Lv. '+r);
            bar(badge,max?state.rep-min:1,max?max-min:1);
            prior=state.rep;
        }
        if(!safe){toast.hidden=banner.hidden=true;return;}
        if(guild.changes.delete('rank'))celebrate();
        party=Math.max(0,party-dt);banner.hidden=party<=0;
        if(party){toast.hidden=true;return;}
        const updates=state.active.filter(a=>guild.changes.has(a.id));
        const a=updates.find(a=>a.n===job(a.id).goal)||updates[0];
        if(a&&(!show||a.id===tracker||a.n===job(a.id).goal)){
            guild.changes.delete(a.id);
            const j=job(a.id),ready=a.n===j.goal;
            if(ready)gameSfx.tutorialSound('success');
            toast.replaceChildren();
            const key=usingGamepad()?PAD_BINDS.journal:bindLabel(getBind('journal'));
            el(toast,'small','',(ready?'✓ '+text('complete'):text('contract'))+'   /   '+key+'  '+text('logTab'));
            el(toast,'strong','',text(j.id+'.title')+'    '+num(a.n)+' / '+j.goal);
            bar(toast,a.n,j.goal);
            tracker=j.id;show=ready?5:3;
        }else if(!show&&[...guild.changes].some(id=>id.startsWith('gift:'))){
            const id=[...guild.changes].find(id=>id.startsWith('gift:'));
            guild.changes.delete(id);
            toast.replaceChildren();
            el(toast,'small','',t('casa.title'));
            el(toast,'strong','',t('casa.found',{item:t('casa.gift.'+id.slice(5))}));
            tracker='';show=4;
        }else if(!show&&guild.changes.delete('rotation')){
            toast.textContent=text('fresh');
            tracker='';show=3;
        }
        show=Math.max(0,show-dt);toast.hidden=!show;
    }
    return {hide,tick,
        rewards,
        open(board){atBoard=board;tab=board?0:1;guild.commit();book.showModal();paint();gameSfx.paper();},
        get zoom(){return !banner.hidden&&!reduced.matches?Math.sin(Math.PI*party/3.4):0;},
        frame(pad,dt){
            if(!pad.connected||busy)return;
            const dir=x(pad.menuX,dt)||y(pad.menuY,dt);
            if(dir)step(dir);
            if(pad.just.b||pad.just.start||pad.just.back)done();
            else if(pad.just.a)document.activeElement?.click();
        }
    };
}
