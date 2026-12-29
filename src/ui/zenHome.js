import {applyI18n,t} from '../i18n/index.js';
import {createHoldRepeat,navigateDialog} from '../core/gamepad.js';
import {setEquippedHat,setEquippedCoat} from '../game/wardrobe.js';
import {applyEquippedHat} from '../game/catHats.js';
import {bestiary} from '../game/bestiary.js';
import {seals,sealPage,SEAL_ROOMS} from '../game/royalSeals.js';
import {trophies,zenHomeModel} from '../game/zenHomeModel.js';
import {SOUVENIRS,STYLES,UPGRADES,napThief,visitorFor} from '../game/zenProfile.js';
import {job} from '../game/zenGuild.js';
import {INSTINCTS,SECOND_SLOT_RANK} from '../game/instincts.js';
import {achievementSummary,renderAchievementsHtml} from '../systems/achievements.js';
import {LEADERBOARD_ON,loadLeaderboard,renderHighScoresHtml} from '../systems/highScores.js';
import {gameSfx} from '../systems/gameSfx.js';
import {START_LIVES} from '../systems/huntSession.js';
import {bindWardrobe,wardrobeHtml} from './wardrobePanel.js';
import {bar,el,num,rankPage} from './zenJournal.js';
import {RATE} from '../game/royalMarket.js';
import '../styles/zenHome.css';

const label=(id,vars)=>t('home.'+id,vars),casa=(id,vars)=>t('casa.'+id,vars);
const icon=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${d}"/></svg>`;
// Everything you can pick up in the yard: a picture for the row of buttons, and a name from the text files.
const PLACES={
    cushion:icon('M3 13c0-3 4-4 9-4s9 1 9 4-4 5-9 5-9-2-9-5zm12-9h5v1.4L17.2 8H20v1.5h-5V8.1L17.8 5.500H15z'),
    tag:icon('M12 2a3 3 0 0 1 2.8 4.100A8 8 0 1 1 9.2 6.1 3 3 0 0 1 12 2zm0 1.800a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.400zM9 13.500a1.2 1.6 0 1 0 0-.1zm3.8-1.700a1.2 1.6 0 1 0 0-.1zm-3 6.200c0-1.8 1-2.8 2.2-2.800s2.2 1 2.2 2.800z'),
    board:icon('M3 4h18v12h-3v5h-2v-5H8v5H6v-5H3zm3 2.500v6h3.500v-6zm5 0v5h3.200v-5zm4.7 0v6.500H18v-6.500z'),
    instincts:icon('M12 4.500C6.500 4.500 2.700 9 1.500 12c1.200 3 5 7.500 10.500 7.500S21.300 15 22.500 12C21.300 9 17.500 4.500 12 4.500zm0 3a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9zm0 .8c-1 1.300-1.400 2.500-1.400 3.700s.4 2.400 1.400 3.700c1-1.300 1.400-2.500 1.400-3.700s-.4-2.400-1.400-3.700z'),
    cabinet:icon('M7 3h10v2h3v2.500c0 2.5-1.5 4-3.6 4.200A5 5 0 0 1 13 14.400V17h3v3H8v-3h3v-2.600a5 5 0 0 1-3.4-2.700C5.5 11.5 4 10 4 7.500V5h3zm0 3.600H5.600v.9c0 1.3.5 2.1 1.4 2.400zm10 0v3.300c.9-.3 1.4-1.1 1.4-2.400v-.9z'),
    fence:icon('M4 7l2-3 2 3v2h2.500V5L12 2.5 13.5 5v4H16V7l2-3 2 3v13h-4v-3h-2.500v3h-3v-3H8v3H4zm4 4.500v3h2.500v-3zm5.5 0v3H16v-3z'),
    trunk:icon('M12 3a2.6 2.6 0 0 1 1.2 4.900v1.300l8 5.800c1.5 1.1.8 3-1 3H3.800c-1.8 0-2.5-1.9-1-3l8.4-6V6.600c1.3 0 1.7-.5 1.7-1.100a.9.9 0 0 0-1.8 0H9.400A2.6 2.6 0 0 1 12 3zm0 7.800L5.5 15.600h13z'),
    notes:icon('M2 5.500C5 4 9 4 11.200 5.800V20C9 18.300 5 18.300 2 19.500zm20 0C19 4 15 4 12.800 5.800V20c2.200-1.700 6.200-1.700 9.200-.5zM4 8v1.500c2-.6 3.800-.5 5.200.2V8.100C7.800 7.500 6 7.400 4 8zm0 4v1.500c2-.6 3.800-.5 5.200.2v-1.600C7.800 11.500 6 11.400 4 12zm16-4c-2-.6-3.800-.5-5.200.1v1.600c1.400-.7 3.200-.8 5.200-.2z'),
    tin:icon('M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3v12c0 1.7-3.1 3-7 3s-7-1.3-7-3zm7-1.300c-3 0-5 .8-5 1.300s2 1.3 5 1.3 5-.8 5-1.3-2-1.3-5-1.300zM12 11l-3.5 2.500L12 16l3.5-2.500z'),
    purse:icon('M8 3h8l-1.6 3.600C18 8.500 21 12.800 21 16c0 3.500-3 5-9 5s-9-1.500-9-5c0-3.200 3-7.500 6.600-9.400zM8.500 16.500h7v1.700h-7zm0-5 2 1.500L12 10.500l1.500 2.500 2-1.500-.5 4h-6z')
};
const TIN='<svg viewBox="0 0 30 30" aria-hidden="true"><ellipse cx="15" cy="23" rx="11" ry="4" fill="#143047"/><path d="M4 11h22v12c0 2.200-4.900 4-11 4S4 25.200 4 23z" fill="#2f6f9c"/><path d="M4 14.500c3 2 19 2 22 0v3c-3 2-19 2-22 0z" fill="#f0e3c8"/><ellipse cx="15" cy="11" rx="11" ry="4" fill="#e8ab3f"/><circle cx="11" cy="8.500" r="4" fill="#ffd978" stroke="#a86f1c"/><circle cx="18" cy="8" r="4.300" fill="#f7c04b" stroke="#a86f1c"/></svg>';

const TOKEN='<svg viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="13" fill="#a3182b" stroke="#ffd467" stroke-width="2.500"/><path d="M7.500 11.500l3.500 2.800L15 8.500l4 5.800 3.500-2.800L21 20.500H9z" fill="#ffd467"/></svg>';
const LOOSE='<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M11 4h8l-2 4.500c5 2 8 7 8 11 0 4.500-4 6.500-10 6.500S5 24 5 19.500c0-4 3-9 8-11z" fill="#8a5a2e"/><path d="M10.500 9h9" stroke="#ffd467" stroke-width="2"/><circle cx="15" cy="18" r="4" fill="#f7c04b" stroke="#7a4a12"/></svg>';
const CHIP='<svg viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="13" fill="#f2e8d5"/><circle cx="15" cy="15" r="11" fill="none" stroke="#b3261f" stroke-width="4" stroke-dasharray="6 5.500"/><circle cx="15" cy="15" r="7" fill="#b3261f"/></svg>';
/** Chips that are waiting at the Lucky Whisker of the minigame menu. */
function chips(){try{const p=JSON.parse(localStorage.getItem('lucky-whisker-purse'));return Math.max(0,(Number(p?.chips)||0)+(Number(p?.safe)||0));}catch{return 0;}}

export function createZenHome({scene,environment,player,huntSession,close,useLabel,news,onTheft,openNotes,world}){
    const wallet=huntSession.wallet,{profile}=wallet;
    let art,board=false,near=false,inYard=false,at='all',timer=0,nap=0,wait=0,loading=false,yaw=0,drag=null,scores='hunt',guest=null,loot=0,choice=null,prize=null;
    const marker=document.createElement('button');
    marker.className='zen-compass';marker.hidden=true;
    marker.innerHTML='<i aria-hidden="true"></i><b></b><span></span><em></em>';
    const panel=document.createElement('dialog');
    panel.className='casa';
    panel.innerHTML=`<header class="casa-sign"><small></small><h1></h1></header>
        <button type="button" class="casa-marks" data-purse>${TIN}<b></b><span></span><em>${TOKEN}<b></b></em></button>
        <div class="casa-slip" role="status" hidden></div>
        <p class="casa-bubble" hidden></p><span class="casa-zzz" hidden>Z z z</span><span class="casa-point" hidden></span>
        <section class="wood-board casa-board" aria-labelledby="casa-title" hidden>
            <button type="button" class="wood-close" data-back>×</button>
            <p class="wood-kicker"></p><h2 id="casa-title"></h2>
            <div class="casa-page"></div><p class="casa-note" role="status"></p>
        </section>
        <div class="casa-trunk" hidden>${wardrobeHtml().replace('data-close','data-back')}</div>
        <nav class="casa-dock"></nav>
        <button type="button" class="wood-btn is-quit casa-leave"></button>`;
    document.body.append(marker,panel);
    const find=c=>panel.querySelector('.casa-'+c);
    const sheet=find('board'),page=find('page'),note=find('note'),dock=find('dock'),slip=find('slip'),bubble=find('bubble'),zzz=find('zzz'),point=find('point'),trunk=find('trunk'),leave=find('leave');
    const wardrobe=bindWardrobe(trunk,{player,wear});
    const vertical=createHoldRepeat(),horizontal=createHoldRepeat();
    const button=(parent,title,run,cls='')=>{
        const b=el(parent,'button',cls,title);
        b.type='button';b.onclick=()=>{if(!loading&&!nap)run(b);};
        return b;
    };
    const open=()=>at!=='all';

    async function wear(kind,id){
        loading=true;wardrobe.busy=true;
        try{
            if(kind==='hat'){
                setEquippedHat(id==='none'?null:id);
                await applyEquippedHat(player.catModel,{roll:false});
            }else{
                await player.setCatModel(id);
                setEquippedCoat(id);
            }
            if(panel.open)art.dress();
        }catch{slipIn([t('menu.coatLoadFail')]);}
        finally{loading=false;wardrobe.busy=false;wardrobe.refresh();header();}
    }

    // --- Frame ---------------------------------------------------------------------------------
    function header(){
        const house=profile.owned.includes('mansion')?'mansion':profile.owned.includes('cottage')?'cottage':'box';
        find('sign').querySelector('small').textContent=casa('title')+'  ·  '+label(house);
        find('sign').querySelector('h1').textContent=profile.name||t('coat.'+player.catModelId);
        find('marks').querySelector('b').textContent=num(profile.bank);find('marks').querySelector('em b').textContent=num(profile.market.tokens);find('marks').setAttribute('aria-label',casa('purse'));
        find('marks').querySelector('span').textContent=inYard?label('pocket')+' '+num(wallet.pocket):label('bank');
        find('sign').classList.toggle('gilded',wallet.guild.rank()>=8||prize?.kind==='plate');
        leave.textContent=label(inYard?'yard':'back');
    }
    function places(){return Object.keys(PLACES).filter(id=>(id!=='cushion'||inYard)&&(id!=='fence'||LEADERBOARD_ON));}
    const fresh={instincts:()=>wallet.instincts.idle,notes:()=>bestiary.unread.length>0,cabinet:()=>news.pending('achievements').size>0||profile.souvenirs.some(id=>unseen.has(id)),trunk:()=>news.pending('customize').size>0,board:()=>unseen.has('rank')||wallet.guild.state.active.some(a=>a.n===job(a.id).goal)};
    let unseen=new Set();
    function paintDock(){
        const focused=document.activeElement?.dataset?.place;
        dock.replaceChildren();
        for(const id of places()){
            const b=button(dock,'',()=>go(at===id?'all':id));
            b.dataset.place=id;b.innerHTML=PLACES[id];el(b,'span','',casa(id));
            b.setAttribute('aria-pressed',String(at===id));
            b.classList.toggle('has-new',!!fresh[id]?.());
        }
        if(focused)dock.querySelector(`[data-place="${focused}"]`)?.focus({preventScroll:true});
    }
    function slipIn(lines){
        slip.replaceChildren();
        for(const line of lines)el(slip,'p','',line);
        slip.hidden=!lines.length;
    }
    function notify(message=''){note.textContent=wallet.failed?label('error'):message;}

    // --- What is on the boards --------------------------------------------------------------------
    const pages={
        tag(){
            const row=el(page,'label','casa-name',label('name')),input=el(row,'input','');
            input.maxLength=24;input.placeholder=t('coat.'+player.catModelId);input.value=profile.name;
            input.onchange=()=>{wallet.rename(input.value);header();notify(label('local'));};
            rankPage(page,wallet.guild,{short:true});
            const stats=el(page,'dl','casa-stats');
            for(const [key,n] of [['runs',num(profile.runs)],['rats',num(profile.rats)],['best',num(profile.best)],['lifetime',num(profile.lifetime)],['owned',profile.owned.length+' / '+UPGRADES.length]]){
                const line=el(stats,'div','');el(line,'dt','',label(key));el(line,'dd','',n);
            }
        },
        board(){
            if(prize)showPrize(null);
            rankPage(page,wallet.guild,{name:profile.name||t('coat.'+player.catModelId),onPick:showPrize});
            const {active}=wallet.guild.state;
            el(page,'h3','',casa('contracts')+'  '+active.length+' / '+wallet.guild.slots());
            if(!active.length)el(page,'p','casa-copy',casa('noContracts'));
            for(const a of active){
                const j=job(a.id),ready=a.n===j.goal,row=el(page,'article','casa-contract');
                el(row,'b','',t('guild.'+j.id+'.title'));el(row,'span','',num(a.n)+' / '+num(j.goal));bar(row,a.n,j.goal);
                el(row,'small','',t('guild.'+j.id+'.task'));
                if(ready)button(row,t('guild.claim')+'  ·  '+num(j.marks),()=>{
                    if(!wallet.guild.resolve(j.id,true))return;
                    news.rewards();gameSfx.tutorialSound('success');art.refresh(profile,wallet.guild.rank());paint(j.chain&&profile.souvenirs.includes(j.chain)&&j.step===2?casa('chain.'+j.chain):t('guild.banked')+' '+num(j.marks));
                },'wood-btn is-go');
            }
            el(page,'p','casa-copy',t('guild.rules'));
        },
        instincts(){
            const {instincts}=wallet,rank=wallet.guild.rank();
            el(page,'p','casa-copy is-big',t('instinct.worn',{n:instincts.worn().length,all:instincts.slots()}));
            for(const {id,rank:need,art:sign} of INSTINCTS){
                const known=instincts.known(id),on=instincts.wears(id),row=el(page,'article','casa-instinct'+(on?' is-worn':known?'':' is-far'));
                el(row,'i','',known?sign:'？');el(row,'b','',known||need?t('instinct.'+id):t('instinct.secret'));el(row,'p','',known||need?t('instinct.'+id+'.how'):t('instinct.scroll'));
                if(!known){el(row,'small','',need?t('guild.rank')+' '+need:'📜');row.tabIndex=-1;row.dataset.pad='';continue;}
                const b=button(row,t(on?'instinct.off':'instinct.on'),()=>{instincts.toggle(id);gameSfx.tutorialSound('success');paint();page.querySelector(`[data-instinct="${id}"]`)?.focus({preventScroll:true});},'wood-btn'+(on?'':' is-go'));
                b.dataset.instinct=id;b.setAttribute('aria-pressed',String(on));
            }
            el(page,'p','casa-copy',rank<SECOND_SLOT_RANK?t('instinct.second',{n:SECOND_SLOT_RANK}):t('instinct.rule'));
        },
        cabinet(){
            const pending=news.pending('achievements'),got=trophies();
            // The same crown on every one of them. Two are enough to notice.
            const row=el(page,'div','casa-seals'+(seals.count>1?' is-linked':''));
            el(row,'h3','',t('seal.title')+'  '+seals.count+' / '+SEAL_ROOMS.length);
            for(const room of SEAL_ROOMS){
                const has=seals.has(room),img=el(row,'img',has?'':'is-missing');
                img.src='/journal/'+sealPage(room)+'.webp';img.alt=has?t('notes.'+sealPage(room)+'.name'):t('notes.'+sealPage(room)+'.how');img.title=img.alt;
            }
            el(row,'p','',t('seal.'+['none','one','two','two','four','four','six'][seals.count]));
            const things=el(page,'div','casa-finds');
            el(things,'h3','',casa('souvenirs')+'  '+profile.souvenirs.length+' / '+SOUVENIRS.length);
            for(const id of SOUVENIRS){
                const has=profile.souvenirs.includes(id),row=el(things,'p',has?'is-found':'');
                row.classList.toggle('has-new',unseen.has(id));
                el(row,'b','',has?casa('gift.'+id):'？');el(row,'span','',casa('how.'+id));
            }
            el(things,'small','',label('prizes')+'  '+got.filter(Boolean).length+' / '+got.length);
            const list=el(page,'div','achievements-body');
            list.innerHTML=renderAchievementsHtml();
            for(const row of list.querySelectorAll('[data-achievement]'))row.classList.toggle('has-new',pending.has('award:'+row.dataset.achievement));
            news.acknowledge('achievements');SOUVENIRS.forEach(id=>unseen.delete(id));
        },
        fence(){
            const paper=el(page,'section','training-paper score-page');
            const tabs=el(paper,'div','score-tabs');tabs.setAttribute('role','tablist');
            const body=document.createElement('div');body.className='high-scores-body';
            const foot=document.createElement('p');foot.className='wood-foot';
            const show=()=>{
                body.innerHTML=renderHighScoresHtml(scores);foot.textContent=t(scores==='zen'?'menu.zenFoot':'menu.huntFoot');
                for(const b of tabs.children){const on=b.dataset.boardTab===scores;b.classList.toggle('is-active',on);b.setAttribute('aria-selected',String(on));}
            };
            for(const id of ['hunt','zen']){const b=button(tabs,t('menu.'+id+'Tab'),()=>{scores=id;show();});b.dataset.boardTab=id;b.setAttribute('role','tab');}
            paper.append(body,foot);
            const loading=loadLeaderboard();show();
            void loading.then(()=>{if(at==='fence'&&body.isConnected)show();});
        },
        tin(){
            if(inYard){
                const bank=button(page,label('deposit',{n:num(wallet.pocket)}),()=>{
                    const n=wallet.deposit();gameSfx.tutorialSound('success');paint(label('saved',{n:num(n)}));
                },'wood-btn is-go casa-wide');
                bank.disabled=!wallet.pocket;
            }
            shelf('shop',UPGRADES,u=>profile.owned.includes(u.id),u=>u.requires&&!profile.owned.includes(u.requires)?label('requires'):null,id=>label(id));
            shelf('looks',STYLES,s=>profile.styles.includes(s.id),()=>null,id=>casa('style.'+id));
            el(page,'p','casa-copy',label('policy'));
        },
        /** Everything the cat owns, and the counter where one becomes the other. */
        purse(){
            const list=el(page,'div','casa-purse'),row=(art,name,n,how)=>{const r=el(list,'article','');r.innerHTML=art;const words=el(r,'div','');el(words,'b','',name);el(words,'small','',how);el(r,'strong','',num(n));};
            row(TIN,t('purse.bank'),profile.bank,t('purse.bank.how'));
            if(inYard)row(LOOSE,t('purse.loose'),wallet.pocket,t('purse.loose.how'));
            row(TOKEN,t('market.tokens'),profile.market.tokens,t('purse.tokens.how'));
            if(chips())row(CHIP,t('purse.chips'),chips(),t('purse.chips.how'));
            if(inYard&&wallet.pocket)button(page,label('deposit',{n:num(wallet.pocket)}),()=>{const n=wallet.deposit();gameSfx.tutorialSound('success');paint(label('saved',{n:num(n)}));},'wood-btn is-go casa-wide');
            el(page,'h3','',t('purse.exchange'));
            const {market}=wallet,desk=(buying)=>{
                const box=el(page,'div','casa-change'),head=el(box,'p','');head.innerHTML=buying?TIN+'<i>→</i>'+TOKEN:TOKEN+'<i>→</i>'+TIN;el(head,'span','',t(buying?'purse.buy':'purse.sell',{n:buying?RATE.buy:RATE.sell}));
                const max=buying?Math.floor(profile.bank/RATE.buy):profile.market.tokens,line=el(box,'div',''),input=el(line,'input','');
                input.type='number';input.min=1;input.max=Math.max(1,max);input.step=1;input.inputMode='numeric';input.value=Math.max(1,Math.min(max,5));input.setAttribute('aria-label',t('purse.amount'));
                let sure=false;const all=button(line,t('purse.all'),()=>{input.value=Math.max(1,max);tell();},'wood-btn'),go=button(line,'',()=>{
                    const n=Math.floor(Number(input.value));if(!(n>=1&&n<=max)){input.focus();return;}
                    if(!sure&&n*2>=max&&n>1){sure=true;go.textContent=t('purse.sure');return;}
                    if(!(buying?market.exchange(n):market.sell(n)))return;
                    gameSfx.perkTin('coins');paint(t(buying?'purse.bought':'purse.sold',{n:num(n),marks:num(n*(buying?RATE.buy:RATE.sell))}));page.querySelectorAll('.casa-change')[buying?0:1]?.querySelector('.is-go:not(:disabled)')?.focus({preventScroll:true});
                },'wood-btn is-go');
                function tell(){sure=false;const n=Math.floor(Number(input.value)),fine=n>=1&&n<=max;go.disabled=!fine;go.textContent=max?t(buying?'purse.give':'purse.get',{n:fine?num(n):'…',marks:fine?num(n*(buying?RATE.buy:RATE.sell)):'…'}):t('purse.none');}
                all.disabled=input.disabled=!max;input.oninput=tell;tell();
            };
            desk(true);desk(false);
            el(page,'p','casa-copy',t('purse.earn'));
        },
        cushion(){
            el(page,'p','casa-copy is-big',casa('nap'));
            const rest=button(page,'',()=>{nap=3;zzz.hidden=false;notify(label('sleeping'));restLabel();paintDock();},'wood-btn is-go casa-wide');
            rest.dataset.rest='';restLabel();
            el(page,'p','casa-copy',casa('napRisk'));
        }
    };
    /** The reward of the chosen rank, on the cat or on the house. Everything else stays on the board. */
    function showPrize(reward){
        prize=reward;
        const worn=reward?.kind==='hat'||reward?.kind==='coat';
        if(panel.open)void art.tryOn(worn?reward:null);
        art.preview(reward?.kind==='lights'?'lights':null);
        find('sign').classList.toggle('gilded',reward?.kind==='plate'||wallet.guild.rank()>=8);
    }
    /** Flyers from the hardware shop. Choosing one shows it on the house before any marks change hands. */
    function shelf(title,items,has,locked,name){
        el(page,'h3','',casa(title));
        const grid=el(page,'div','casa-flyers');
        for(const item of items){
            const owned=has(item),why=locked(item),worn=profile.style===item.id;
            const b=button(grid,'',()=>{choice=choice===item.id?null:item.id;paint();page.querySelector(`[data-flyer="${item.id}"]`)?.focus({preventScroll:true});page.querySelector('.casa-deal')?.scrollIntoView({block:'nearest'});},'casa-flyer');
            b.dataset.flyer=item.id;b.classList.toggle('is-owned',owned);b.classList.toggle('is-far',!owned&&(!!why||item.price>profile.bank));
            b.setAttribute('aria-pressed',String(choice===item.id));
            const img=el(b,'img','');img.src='/casa/'+item.id+'.webp';img.alt='';img.draggable=false;
            el(b,'b','',name(item.id));el(b,'span','',worn?'✓ '+casa('worn'):owned?'✓':num(item.price));
            if(choice!==item.id)continue;
            const deal=el(grid,'div','casa-deal');
            const missing=item.price-profile.bank;
            el(deal,'span','',why??(owned?casa('note.'+item.id):missing>0?casa('short',{n:num(missing)}):casa('note.'+item.id)));
            const style=items===STYLES;
            if(!why&&(owned?style&&!worn:missing<=0))button(deal,owned?casa('use'):label('buy',{n:num(item.price)}),()=>{
                if(!(style?wallet.paint(item.id):wallet.buy(item.id)))return;
                choice=null;art.refresh(profile,wallet.guild.rank());gameSfx.tutorialSound('success');
                paint(owned?'':label('built',{item:name(item.id)}));
            },'wood-btn is-go');
        }
    }
    function restLabel(){
        const rest=page.querySelector('[data-rest]');
        if(!rest)return;
        const full=huntSession.getLives()>=START_LIVES;
        rest.disabled=full||wait>0||nap>0;
        rest.textContent=full?label('full'):wait>0?label('wait',{n:Math.ceil(wait)}):label('sleep');
    }
    function paint(message=''){
        const scroll=page.scrollTop;
        header();
        if(['trunk','all','notes'].includes(at)){sheet.hidden=true;}
        else{
            sheet.hidden=false;sheet.dataset.page=at;page.replaceChildren();
            sheet.querySelector('.wood-kicker').textContent=at==='cabinet'?achievementSummary():at==='tin'?label('bank')+'  '+num(profile.bank):at==='purse'?t('purse.kicker'):casa('title');
            sheet.querySelector('h2').textContent=casa(at);
            pages[at]();page.scrollTop=scroll;
            notify(message);
        }
        if(!prize)art.preview(at==='tin'&&choice&&!profile.owned.includes(choice)&&profile.style!==choice?choice:null);
        trunk.hidden=at!=='trunk';
        panel.classList.toggle('is-open',open());
        paintDock();
    }
    function go(id){
        if(loading||nap)return;
        const from=at;
        if(prize)showPrize(null);
        at=id;choice=null;yaw=0;point.hidden=true;
        if(open()){slip.hidden=true;bubble.hidden=true;if(id!=='notes')gameSfx.paper();}
        page.scrollTop=0;paint();
        if(id==='board')unseen.delete('rank');
        if(id==='trunk'){wardrobe.news(news.pending('customize'));news.acknowledge('customize');wardrobe.open();}
        // The field journal is a book of its own. Closing it puts it back on its stump.
        else if(id==='notes')openNotes(()=>go('all'));
        else if(open())(page.querySelector('.jc-collar [aria-current]')??page.querySelector('[role="tab"].is-active,button:not(:disabled),input')??sheet.querySelector('[data-back]')).focus({preventScroll:true});
        // What a controller has selected has to be on the page as well.
        if(open()&&page.contains(document.activeElement))document.activeElement.scrollIntoView({block:'nearest'});
        else dock.querySelector(`[data-place="${from}"]`)?.focus({preventScroll:true});
        // The purse is there to be looked at first.
        if(id==='purse')page.scrollTop=0;
        paintDock();
    }
    function done(){
        if(loading||nap)return;
        panel.close();prize=null;art.undress();art.preview(null);art.visit(null);
        if(inYard)player.container.visible=true;
        else art.off();
        close(inYard);
        if(loot){onTheft(loot);loot=0;}
    }
    const back=()=>open()?go('all'):done();

    panel.oncancel=e=>{e.preventDefault();back();};
    for(const b of panel.querySelectorAll('[data-back]')){b.onclick=back;b.setAttribute('aria-label',t('menu.close'));}
    leave.onclick=()=>done();find('marks').onclick=()=>go('purse');
    panel.onkeydown=e=>{
        e.stopPropagation();
        const input=e.target.tagName==='INPUT';
        if(input&&e.key==='Enter'){e.preventDefault();e.target.blur();return;}
        if(e.defaultPrevented||input||!e.key.startsWith('Arrow'))return;
        e.preventDefault();step(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1);
    };
    function step(by){
        const root=at==='trunk'?trunk:open()?sheet:dock;
        const all=[...root.querySelectorAll('button:not(:disabled),input'),...(open()?[]:[leave])];
        const i=all.indexOf(document.activeElement);
        all[(i+by+all.length)%all.length]?.focus();
    }
    // The things in the yard can be picked up directly. In front of the mirror, dragging turns the cat.
    const onScene=e=>e.target===panel;
    panel.addEventListener('pointerdown',e=>{if(onScene(e))drag={x:e.clientX,from:e.clientX,yaw};});
    panel.addEventListener('pointermove',e=>{
        if(drag&&at==='trunk')yaw=drag.yaw+(e.clientX-drag.x)*.012;
        const id=!drag&&onScene(e)&&!open()&&e.pointerType==='mouse'?art.pick(e.clientX,e.clientY,places()):null;
        point.hidden=!id;panel.classList.toggle('is-pointing',!!id);
        if(id){const p=art.anchor(id);point.textContent=casa(id);point.style.left=p.x+'px';point.style.top=p.y+'px';}
    });
    panel.addEventListener('pointerup',e=>{
        const tapped=drag&&onScene(e)&&Math.abs(e.clientX-drag.from)<8;
        drag=null;
        if(!tapped||at==='trunk')return;
        if(open())return go('all');
        const id=art.pick(e.clientX,e.clientY,places());
        if(id)go(id);
    });

    // --- In the yard -------------------------------------------------------------------------------
    function ensure(){return art??=zenHomeModel(scene,player,environment);}
    function hide(){marker.hidden=true;near=false;mark=null;art?.off();}
    /** For the compass: the way home, or to the rat with the marks. */
    let mark=null;
    function track(allowed,dt,thief){
        mark=null;
        if(!art?.site.visible)return;
        wait=Math.max(0,wait-dt);
        const p=player.container.position,h=art.site.position;
        const d=Math.hypot(h.x-p.x,h.z-p.z),b=art.boardPos,bd=Math.hypot(b.x-p.x,b.z-p.z);
        board=allowed&&bd<2.45&&bd<d;
        near=board||(allowed&&d<2.85);
        // The board only comes out at the door. Until then a small house on the compass is enough.
        marker.hidden=!allowed||!near;marker.disabled=!near;
        if(!allowed)return;
        if(!near)mark=thief?{icon:'thief',urgent:true,label:casa('thief')+'  '+Math.ceil(thief.time)+' s',at:thief}:{icon:'home',label:label('home'),at:h};
        const parts=['⌂',label(board?'board':'home'),useLabel(),num(wallet.pocket)];
        [...marker.children].forEach((node,i)=>{if(node.textContent!==parts[i])node.textContent=parts[i];});
    }
    return {
        marker,hide,track,get mark(){return mark;},get site(){return art?.site;},get board(){return near&&board;},get near(){return near;},
        refresh(){art?.refresh(profile,wallet.guild.rank());},
        place(props){
            const start=ensure().place(props,profile.owned);
            art.refresh(profile,wallet.guild.rank());
            wait=0;
            return start;
        },
        warm:(renderer,camera)=>ensure().warm(renderer,camera),
        lightYard(night){if(art?.site.visible)art.lightYard(night);},
        collide(x,z){if(art?.site.visible)art.collide(player.container.position,x,z);},
        open(atHome,props,night=0){
            inYard=atHome;at='all';timer=nap=loot=0;choice=prize=null;zzz.hidden=true;marker.hidden=true;
            ensure();
            if(!atHome)art.place(props,profile.owned);
            else player.container.visible=false;
            art.refresh(profile,wallet.guild.rank());art.lightYard(night);art.dress();art.enter();
            unseen=new Set(wallet.takeNews());
            const rank=wallet.guild.rank(),saved=wallet.takeRecovered(),refund=wallet.takeRefund();
            slipIn([
                saved&&casa('recovered',{n:num(saved)}),
                refund&&casa('refund',{n:num(refund)}),
                unseen.has('rank')&&t('guild.rank')+' '+rank+'  ·  '+t('guild.rank'+(rank-1)+'.title'),
                ...[...unseen].filter(id=>id!=='rank').map(id=>casa('found',{item:casa('gift.'+id)}))
            ].filter(Boolean));
            guest=atHome?null:visitorFor(profile,rank);art.visit(guest);
            bubble.hidden=!guest;if(guest)bubble.textContent=casa('guest.'+guest+'.'+profile.runs%3);
            panel.setAttribute('aria-label',casa('title'));
            applyI18n(panel);for(const b of panel.querySelectorAll('[data-back]'))b.setAttribute('aria-label',t('menu.close'));panel.showModal();wardrobe.refresh();paint();dock.firstChild.focus({preventScroll:true});
        },
        frame(renderer,dt,pad){
            timer+=dt;
            if(nap>0){
                nap=Math.max(0,nap-dt);
                if(!nap){
                    zzz.hidden=true;
                    if(huntSession.rest()){gameSfx.heartChime();wait=90;}
                    loot=wallet.steal(napThief(wallet.pocket));
                    header();restLabel();paintDock();notify(loot?casa('stolen',{n:num(loot)}):label('healed'));
                }
            }
            const box=(open()?(at==='trunk'?trunk.firstElementChild:sheet):dock).getBoundingClientRect(),rail=dock.getBoundingClientRect();
            const free={left:0,top:open()?0:innerHeight*.06,right:open()&&box.left>innerWidth*.2?box.left:innerWidth,bottom:rail.top};
            world(art.camera,dt);
            const look=at==='purse'?'tin':choice?'shop':prize?.kind==='lights'||prize?.kind==='plate'?'tag':prize?.id?'trunk':at;
            art.draw(renderer,free,timer,dt,{at:look,resting:nap>0,yaw:yaw+(look==='trunk'&&!drag?.35*Math.sin(timer*.5):0)});
            if(!bubble.hidden){const p=art.anchor('guest');bubble.style.left=Math.min(innerWidth-20,p.x)+'px';bubble.style.top=p.y+'px';}
            if(!zzz.hidden){const p=art.anchor('cushion');zzz.style.left=p.x+'px';zzz.style.top=p.y-30+'px';}
            if(!pad?.connected||loading||nap)return;
            if(pad.just.b||pad.just.start)return back();
            if(at==='trunk'){if(Math.abs(pad.lookX)>.15)yaw+=pad.lookX*2.6*dt;if(!wardrobe.pad(pad,dt))navigateDialog(trunk,pad,dt,vertical,horizontal);return;}
            if(open()){
                const tabs=sheet.querySelector('[role="tab"]'),turn=Number(pad.just.rb)-Number(pad.just.lb);
                if(turn&&!tabs){const all=places();return go(all[(all.indexOf(at)+turn+all.length)%all.length]);}
                if(Math.abs(pad.lookY)>.15)page.scrollTop+=pad.lookY*540*dt;
                else navigateDialog(sheet,pad,dt,vertical,horizontal);
                return;
            }
            const by=horizontal(pad.menuX,dt)||vertical(pad.menuY,dt);
            if(by)step(by);
            if(pad.just.a)document.activeElement?.click();
        }
    };
}
