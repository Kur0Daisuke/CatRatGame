import '../styles/compass.css';
import {compassPlace,compassTalker} from '../game/compassRules.js';

// One slim strip at the top of the yard instead of a list of names. Every place is a small sign where it lies, and only the
// one the cat looks at says what it is.

const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${d}"/></svg>`;
const ICONS = {
    home:svg('M12 3 2.500 11.200l1.500 1.700L5 12v8h5v-5h4v5h5v-8l1 .9 1.500-1.700z'),
    gate:svg('M3 7.500 7.500 11 12 4l4.500 7L21 7.500 19 18H5zM5 19.500h14V21H5z'),
    trader:svg('M10 2h4v2h1.500l1.500 4v10l-1.500 3h-7L7 18V8l1.500-4H10zm-.8 7v8h5.600V9zM12 10.500c1.300 1.500 1.800 2.500 1.800 3.500a1.800 1.800 0 0 1-3.600 0c0-1 .5-2 1.800-3.500z'),
    ritual:svg('M12 1.500l2.600 7H22l-6 4.300 2.300 7.200-6.300-4.400L5.700 20 8 12.800 2 8.500h7.400z'),
    poster:svg('M5 3h14v18l-3-1.500-4 1.500-4-1.500L5 21zm3 3v2h8V6zm0 4v2h8v-2zm0 4v2h5v-2z'),
    guard:svg('M12 2l8 3v6c0 5.500-3.300 9.200-8 11-4.700-1.800-8-5.500-8-11V5zm0 3.200L7 7v4c0 3.700 2 6.200 5 7.700z'),
    sack:svg('M9 2h6l-1.500 4c4 1.500 6.500 6 6.500 9.500C20 19.500 17 22 12 22s-8-2.500-8-6.500C4 12 6.500 7.500 10.500 6zM11 10v1.300c-1.500.3-2.300 1.200-2.300 2.300 0 2.700 4.300 1.800 4.300 3 0 .9-2.300.9-3.600-.1l-.9 1.700c.7.500 1.500.8 2.500.9V20h2v-1c1.500-.3 2.400-1.200 2.400-2.500 0-2.800-4.300-2-4.300-3 0-.7 1.700-.8 3 0l.8-1.600c-.6-.4-1.200-.6-1.900-.7V10z'),
    cheese:svg('M2 13 14 5c4 0 7.500 3 8 8zm0 1.500h20V20H2zM7 16a1.300 1.300 0 1 0 0 2.600A1.300 1.300 0 0 0 7 16zm8-.5a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z'),
    gold:svg('M12 2l2.400 6.200 6.600.4-5.100 4.200 1.700 6.400L12 15.600 6.400 19.200l1.700-6.400L3 8.600l6.600-.4z'),
    burrow:svg('M2 18c.5-7.500 4.500-12 10-12s9.500 4.500 10 12zm5.500 0h9c0-4-1.800-6.500-4.500-6.500S7.500 14 7.500 18z'),
    ufo:svg('M12 4c3 0 5 2 5.400 4.700C20.500 9.500 22.500 11 22.500 12.500 22.500 15 18 17 12 17S1.500 15 1.500 12.500c0-1.500 2-3 5.100-3.800C7 6 9 4 12 4zM9 18.500h1.800L10 22H7zm4.200 0H15L17 22h-3z'),
    cinema:svg('M3 4h13v10H3zm2 2v6h9V6zM17.500 7 22 4.500v9L17.500 11zM8 15h3l3 6h-2.300L9.500 17l-2.200 4H5z'),
    thief:svg('M12 3c5 0 9 2.500 9 6 0 1-.4 1.800-1 2.500V21H4v-9.500C3.400 10.800 3 10 3 9c0-3.500 4-6 9-6zM6 11v3.500c2.500 1 4.500.6 6-.7 1.500 1.300 3.500 1.700 6 .7V11z'),
    sign:svg('M11 2h2v2h6l3 3.500L19 11h-6v11h-2V11H4V4h7z'),
    spring:svg('M6 3h12v2.500L9 8h9v2.500L9 13h9v2.500L9 18h9v3H6v-2.500L15 16H6v-2.500L15 11H6V8.500L15 6H6z'),
    letter:svg('M2.500 5h19v14h-19zM5 7.500l7 5.500 7-5.500zm-.5 2.200v7.300h15V9.700L12 15.500z')
};

export function createCompass() {
    const root = document.createElement('div'); root.className = 'compass'; root.hidden = true; root.setAttribute('aria-hidden','true');
    root.innerHTML = '<i class="compass-line"></i><p class="compass-name"></p>'; document.body.append(root);
    const name = root.querySelector('p'), signs = new Map(); let clock = 0;
    return {
        element:root,
        hide() { root.hidden = true; },
        /** `items` are {id, icon, label, at, urgent}. `yaw` is where the camera looks. */
        update(dt, items, from, yaw) {
            clock += dt; root.hidden = !items.length; if (root.hidden) { for (const s of signs.values()) s.el.remove(); signs.clear(); return; }
            const live = new Set(), placed = [];
            for (const [i,item] of items.entries()) {
                const id = item.id ?? item.icon+i; live.add(id);
                let s = signs.get(id);
                if (!s) { const el = document.createElement('span'); root.append(el); signs.set(id,s = {el,born:clock,icon:''}); }
                if (s.icon !== item.icon) { s.icon = item.icon; s.el.innerHTML = ICONS[item.icon] ?? ICONS.gold; }
                const p = compassPlace(from,item.at,yaw); placed.push({...p,id,item,age:clock-s.born});
                s.el.style.left = (50+p.x*50).toFixed(2)+'%'; s.el.className = 'compass-sign'+(item.urgent ? ' is-urgent' : '')+(p.behind ? ' is-behind' : '')+(p.far < 12 ? ' is-near' : '');
            }
            for (const [id,s] of signs) if (!live.has(id)) { s.el.remove(); signs.delete(id); }
            const talk = compassTalker(placed);
            for (const [id,s] of signs) s.el.classList.toggle('is-talking',id === talk?.id);
            const line = talk ? talk.item.label+'   '+Math.ceil(talk.far)+' m' : ''; if (name.textContent !== line) name.textContent = line;
            name.classList.toggle('is-on',!!talk); if (talk) name.style.left = `clamp(${Math.min(48,line.length*1.1).toFixed(0)}%,${(50+talk.x*50).toFixed(2)}%,${Math.max(52,100-line.length*1.1).toFixed(0)}%)`;
        }
    };
}
