import { applyI18n, onLanguageChange, t } from '../i18n/index.js';
import { GRAPHICS, graphics } from '../core/graphics.js';
import { applyTouchLayout, touchLayout, TOUCH_EDGE, TOUCH_OPACITY } from '../core/touchLayout.js';

const syncs = [];
const refresh = () => { for (const sync of syncs) sync(); };
graphics.onChange(refresh);

/** Two more pages for both settings screens: the graphics, and the buttons on a touch screen. Call before the tabs are bound. */
export function mountDisplaySettings(root) {
    const tab = (id, extra = '') => `<button type="button" class="settings-tab${extra}" role="tab" aria-selected="false" data-settings-tab="${id}" data-i18n="menu.${id}"></button>`;
    const slider = (key, name, { min, max, step }) => `<label class="wood-slider"><span data-i18n="${key}"></span><input type="range" data-display="${name}" min="${min}" max="${max}" step="${step}"><output></output></label>`;
    root.querySelector('[data-settings-tab="controls"]').insertAdjacentHTML('afterend', tab('graphics') + tab('buttons', ' touch-only'));
    root.querySelector('[data-settings-pane="controls"]').insertAdjacentHTML('afterend', `
        <div class="settings-pane" data-settings-pane="graphics" hidden>
            ${slider('settings.graphics', 'graphics', { min: 0, max: GRAPHICS.length - 1, step: 1 })}
            <p class="about-hint" data-graphics-hint aria-live="polite"></p>
        </div>
        <div class="settings-pane" data-settings-pane="buttons" hidden>
            ${slider('settings.touchEdge', 'edge', TOUCH_EDGE)}
            ${slider('settings.touchOpacity', 'opacity', TOUCH_OPACITY)}
            <div class="touch-sample" aria-hidden="true"><div class="touch-controls">
                <div class="touch-stick"><div class="touch-stick-knob"></div></div>
                <div class="touch-actions"><span class="touch-btn" data-action="run" data-i18n="touch.run"></span><span class="touch-btn" data-action="pounce" data-i18n="touch.pounce"></span></div>
            </div></div>
        </div>`);
    const input = name => root.querySelector(`[data-display="${name}"]`), level = input('graphics'), edge = input('edge'), opacity = input('opacity');
    const hint = root.querySelector('[data-graphics-hint]');
    function show(el, value, text) { el.value = String(value); el.nextElementSibling.textContent = text; el.setAttribute('aria-valuetext', text); }
    function showLevel(name) { show(level, GRAPHICS.indexOf(name), t('settings.graphics.' + name)); hint.textContent = t('settings.graphics.' + name + '.hint'); }
    function sync() {
        showLevel(graphics.level);
        show(edge, touchLayout.edge, touchLayout.edge + ' px'); show(opacity, touchLayout.opacity, touchLayout.opacity + '%');
    }
    // A new level builds new shadow maps, so a dragging finger only applies it when it lets go.
    level.addEventListener('input', () => showLevel(GRAPHICS[level.value]));
    level.addEventListener('change', () => graphics.set(GRAPHICS[level.value]));
    edge.addEventListener('input', () => { applyTouchLayout({ edge: Number(edge.value) }); refresh(); });
    opacity.addEventListener('input', () => { applyTouchLayout({ opacity: Number(opacity.value) }); refresh(); });
    syncs.push(sync);
    onLanguageChange(() => { applyI18n(root); sync(); });
    applyI18n(root); sync();
}
