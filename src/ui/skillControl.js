import {applyI18n,onLanguageChange,t} from '../i18n/index.js';
import {QTE_LEVELS,qteSkill} from '../systems/qteDifficulty.js';

const panes=[];
/**
 * Skill checks as a slider: all the way left the game adapts, every other stop is one fixed rank.
 * It stands in both settings screens, and both always show the same.
 */
export function mountSkillControl(pane,{after=null}={}){
    if(!pane||pane.querySelector('[data-skill-level]'))return;
    const wrap=document.createElement('div');
    wrap.className='skill-setting';
    wrap.innerHTML=`<label class="wood-slider"><span data-i18n="settings.skill"></span><input type="range" data-skill-level min="0" max="${QTE_LEVELS.length}" step="1"></label>
        <p class="about-hint" aria-live="polite"><b></b> <span></span></p>`;
    if(after)after.after(wrap);else pane.append(wrap);
    const slider=wrap.querySelector('input'),name=wrap.querySelector('b'),hint=wrap.querySelector('p span');
    function sync(){
        const {fixed,level}=qteSkill,rank=t('ach.rank.'+QTE_LEVELS[level].name.toLowerCase());
        slider.value=String(fixed===null?0:fixed+1);
        name.textContent=fixed===null?t('settings.skillAuto'):rank;
        hint.textContent=fixed===null?t('settings.skillAutoHint',{rank}):t('settings.skillFixedHint');
        slider.setAttribute('aria-valuetext',name.textContent);
    }
    slider.addEventListener('input',()=>{const at=Number(slider.value);qteSkill.fix(at?at-1:null);for(const update of panes)update();});
    panes.push(sync);
    onLanguageChange(()=>{applyI18n(wrap);sync();});
    applyI18n(wrap);sync();
    return sync;
}
/** The adaptive rank moves while playing. Call when a settings screen opens. */
export const refreshSkillControls=()=>{for(const update of panes)update();};
