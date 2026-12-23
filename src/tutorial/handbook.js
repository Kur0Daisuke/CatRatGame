import { chapters, progress } from './progress.js';
import { crumple, warmPaper } from './paper.js';
import { certifyHunter } from '../systems/achievements.js';
import { unlockHat } from '../game/wardrobe.js';
import { applyEquippedHat } from '../game/catHats.js';
import { gameSfx } from '../systems/gameSfx.js';
import { createHoldRepeat, gamepadFrame } from '../core/gamepad.js';
import './training.css';

export function createHandbook({player, menu, train}) {
    const shade=document.createElement('div');
    shade.className='handbook-shade';
    shade.hidden=true;
    shade.innerHTML=`<section class="training-paper handbook" role="dialog" aria-modal="true" aria-label="The Hunter’s Handbook">
        <button class="book-close" aria-label="Close handbook">×</button>
        <div class="book-kicker">GATO RATO &nbsp; / &nbsp; FIELD NOTES</div>
        <h1>The Hunter’s Handbook</h1>
        <div class="book-count"></div><div class="book-progress"><i></i></div>
        <div class="book-list"></div>
        <div class="book-award" hidden>Certified Rat Hunter</div>
        <p class="book-note" aria-live="polite"></p>
        <button class="book-go"></button>
    </section>`;
    document.body.append(shade);
    const page=shade.firstElementChild;
    const find=s=>page.querySelector(s);
    const start=find('.book-go'), note=find('.book-note'), stamp=find('.book-award');
    const repeatY=createHoldRepeat(),repeatX=createHoldRepeat();
    let selected, busy=false;
    function select(i) {
        selected=i;
        stamp.hidden=true;
        for (const b of page.querySelectorAll('[data-chapter]')) b.classList.toggle('chosen',Number(b.dataset.chapter)===i);
        const replay=i<progress.done;
        note.textContent=chapters[i][1];
        start.textContent=replay?'Replay chapter '+(i+1):i?'Continue training':'Start training';
    }
    function open({locked=false,award=false,index}={}) {
        if (busy) return;
        void gameSfx.unlock().then(()=>gameSfx.paper());
        const done=progress.done;
        find('.book-count').textContent=done+' of '+chapters.length+' chapters completed';
        find('.book-progress i').style.width=(done/chapters.length*100)+'%';
        find('.book-list').innerHTML=chapters.map(([name],i)=>
            '<button data-chapter="'+i+'" '+(i>done?'disabled':'')+'><b>'+(i<done?'✓':i===done?'›':'□')+
            '</b><small>0'+(i+1)+'</small>'+name+'<span>'+(i<done?'Replay':i===done?'Next':'Locked')+'</span></button>').join('');
        for(const b of page.querySelectorAll('[data-chapter]')) b.onclick=()=>select(+b.dataset.chapter);
        select(index??Math.min(done,chapters.length-1));
        stamp.hidden=!award;
        if (locked) note.textContent='“Finish my lessons first!” Complete all eight chapters to unlock Hunt.';
        if (award) {
            note.textContent='“Finally. You’re qualified to operate me.” Hunt unlocked. Your graduation cap is in Customization.';
            start.textContent='Back to menu';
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
    start.onclick=()=>close(stamp.hidden);
    shade.onclick=e=>{ if(e.target===shade || e.target===find('.book-close')) close(); };
    shade.onkeydown=e=>{
        if (e.key==='Escape') {e.preventDefault();close();}
        if(e.key==='ArrowDown'||e.key==='ArrowUp') {
            e.preventDefault();
            const i=Math.min(progress.done,chapters.length-1,Math.max(0,selected+(e.key==='ArrowDown'?1:-1)));
            select(i);
            find('[data-chapter="'+i+'"]').focus();
        }
    };
    return {
        get visible(){return !shade.hidden;},
        open,
        update(dt) {
            if(busy) return;
            const pad=gamepadFrame();
            if (!pad?.connected) return;
            if (pad.just.b) return close();
            if (pad.just.a || pad.just.start) return close(stamp.hidden);
            const direction = repeatY(pad.menuY, dt) || repeatX(pad.menuX, dt);
            if (!direction) return;
            select(Math.min(progress.done,chapters.length-1,Math.max(0,selected+direction)));
            find('[data-chapter="'+selected+'"]').focus();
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
