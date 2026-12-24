import {Vector3} from 'three';

const point = new Vector3();

/** Short lines that hang over a speaker in the scene and stay inside the screen. */
export function createSpeechBubbles(parent) {
    const bubbles = new Map();
    /** `where` writes the speaker's world position into the vector it is given. */
    function say(who, text, where, seconds = 2.6, tone = '') {
        bubbles.get(who)?.el.remove();
        const el = document.createElement('p');
        el.className = 'fight-bubble '+tone;
        el.textContent = text;
        el.style.visibility = 'hidden';
        parent.append(el);
        bubbles.set(who,{el,where,left:seconds});
    }
    function hush(who) {
        bubbles.get(who)?.el.remove();
        bubbles.delete(who);
    }
    function update(dt, camera) {
        const w = innerWidth, h = innerHeight, taken = [];
        for (const [who,bubble] of bubbles) {
            const {el} = bubble;
            if ((bubble.left -= dt) <= 0) { hush(who); continue; }
            bubble.where(point);
            point.project(camera);
            const half = el.offsetWidth/2, high = el.offsetHeight;
            const sx = (point.x*.5+.5)*w, sy = (.5-point.y*.5)*h;
            // Keep clear of the health bar. Without room above the speaker, sit beside it instead of covering it.
            const top = Math.max(h*.17,74)+high, beside = sy < top && !el.classList.contains('is-crowd');
            const side = sx+half*2+46 < w ? 1 : -1;
            const x = Math.max(half+12,Math.min(w-half-12,beside ? sx+side*(half+34) : sx));
            let y = Math.max(top,Math.min(h*.8,sy));
            for (const other of taken) if (Math.abs(other.x-x) < other.half+half+8 && Math.abs(other.y-y) < high+8) y = other.y+high+10;
            taken.push({x,y,half});
            el.style.transform = `translate(${x-half}px,${y-high}px)`;
            el.style.setProperty('--tail',Math.max(14,Math.min(half*2-14,sx-x+half))+'px');
            el.style.opacity = Math.min(1,bubble.left*5);
            el.style.visibility = '';
        }
    }
    return {say,hush,update,
        speaking:who => bubbles.has(who),
        clear() { for (const who of [...bubbles.keys()]) hush(who); }};
}
