import { chapters, progress } from './progress.js';
import { crumple, warmPaper } from './paper.js';
import { certifyHunter } from '../systems/achievements.js';
import { unlockHat } from '../game/wardrobe.js';
import { applyEquippedHat } from '../game/catHats.js';
import { gameSfx } from '../systems/gameSfx.js';
import { createHoldRepeat, gamepadFrame } from '../core/gamepad.js';
import { onLanguageChange, t } from '../i18n/index.js';
import './training.css';

export function createHandbook({player, menu, train}) {
    const shade=document.createElement('div');
    shade.className='handbook-shade';
    shade.hidden=true;
    shade.innerHTML=`<section class="training-paper handbook" role="dialog" aria-modal="true" data-i18n-aria="handbook.title" aria-label="The Hunter’s Handbook">
        <button class="book-close" data-i18n-aria="handbook.close" aria-label="Close handbook">×</button>
        <div class="book-kicker" data-i18n-html="handbook.kicker">GATO RATO &nbsp; / &nbsp; FIELD NOTES</div>
        <h1 data-i18n="handbook.title">The Hunter’s Handbook</h1>
        <div class="book-count"></div><div class="book-progress"><i></i></div>
        <div class="book-list"></div>
        <div class="book-award" hidden data-i18n="handbook.certified">Certified Rat Hunter</div>
        <p class="book-note" aria-live="polite"></p>
        <button class="book-go"></button>
        <button class="book-skip" hidden data-i18n="handbook.skip">Skip tutorial &amp; unlock Hunt</button>
    </section>`;
    document.body.append(shade);
    const page=shade.firstElementChild;
    const find=s=>page.querySelector(s);
    const skip=find('.book-skip');
    const start=find('.book-go'), note=find('.book-note'), stamp=find('.book-award');
    const repeatY=createHoldRepeat(),repeatX=createHoldRepeat();
    let selected, busy=false;
    function select(i) {
        selected=i;
        stamp.hidden=true;
        for (const b of page.querySelectorAll('[data-chapter]')) b.classList.toggle('chosen',Number(b.dataset.chapter)===i);
        const replay=i<progress.done;
        note.textContent=t('chapter.'+i+'.detail');
        start.textContent=replay?t('handbook.replay',{n:i+1}):i?t('handbook.continue'):t('handbook.start');
    }
    function open({locked=false,award=false,index}={}) {
        if (busy) return;
        void gameSfx.unlock().then(()=>gameSfx.paper());
        const done=progress.done;
        skip.hidden=progress.unlocked;
        find('.book-count').textContent=t('handbook.completed',{done,total:chapters.length});
        find('.book-progress i').style.width=(done/chapters.length*100)+'%';
        find('.book-list').innerHTML=chapters.map((_,i)=>
            '<button data-chapter="'+i+'" '+(i>done?'disabled':'')+'><b>'+(i<done?'✓':i===done?'›':'□')+
            '</b><small>0'+(i+1)+'</small>'+t('chapter.'+i+'.name')+'<span>'+(i<done?t('handbook.replayShort'):i===done?t('handbook.next'):t('handbook.locked'))+'</span></button>').join('');
        for(const b of page.querySelectorAll('[data-chapter]')) b.onclick=()=>select(+b.dataset.chapter);
        select(index??Math.min(done,chapters.length-1));
        stamp.hidden=!award;
        if (locked) note.textContent=t('handbook.lockedNote');
        if (award) {
            note.textContent=t('handbook.awardNote');
            start.textContent=t('handbook.back');
        }
        shade.hidden=page.hidden=false;
        page.scrollTop=0;
        menu.element.inert=true;
        start.focus({preventScroll:true});
        warmPaper();
    }
    async function close(play=false) {
        if (busy || shade.hidden) return;
        busy=true;
        await crumple(page);
        shade.hidden=true;
        menu.element.inert=false;
        busy=false;
        if (play) train(selected);
        else menu.element.querySelector('.menu-item.is-active')?.focus({preventScroll:true});
    }
    skip.onclick=()=>{
        if (busy || skip.hidden) return;
        progress.skip();
        menu.refreshTraining();
        void close();
    };
    function move(direction) {
        const last=Math.min(progress.done,chapters.length-1);
        if(document.activeElement===skip){
            if(direction<0) start.focus();
            return;
        }
        if(!skip.hidden && direction>0 && selected===last) return skip.focus();
        select(Math.min(last,Math.max(0,selected+direction)));
        find('[data-chapter="'+selected+'"]').focus();
    }
    start.onclick=()=>close(stamp.hidden);
    shade.onclick=e=>{ if(e.target===shade || e.target===find('.book-close')) close(); };
    shade.onkeydown=e=>{
        if (e.key==='Escape') {e.preventDefault();close();}
        if(e.key==='ArrowDown'||e.key==='ArrowUp') {
            e.preventDefault();
            move(e.key==='ArrowDown'?1:-1);
        }
    };
    onLanguageChange(() => {
        if (shade.hidden) return;
        open({award: !stamp.hidden, index: selected});
    });
    return {
        get visible(){return !shade.hidden;},
        open,
        update(dt) {
            if(busy) return;
            const pad=gamepadFrame();
            if (!pad?.connected) return;
            if (pad.just.b) return close();
            if (pad.just.a || pad.just.start) return document.activeElement===skip ? skip.click() : close(stamp.hidden);
            const direction = repeatY(pad.menuY, dt) || repeatX(pad.menuX, dt);
            if (direction) move(direction);
        },
        async graduate() {
            certifyHunter();
            unlockHat('graduate',{equip:true,silent:true});
            await applyEquippedHat(player.catModel,{roll:false});
            menu.refreshTraining();
            gameSfx.heartChime();
            open({award:true});
        }
    };
}
