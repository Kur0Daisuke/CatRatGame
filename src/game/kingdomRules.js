// Chapter IV has its own progress. Earning six seals and seeing the gate are distinct.
const flag = import.meta.env?.DEV && new URLSearchParams(location.search).get('kingdom');
const invasion=import.meta.env?.DEV&&new URLSearchParams(location.search).get('invasion');
export const invasionPreview=['1','cells','home','legs','guns','core','ship','ray','storm','gravity','flip','nana','archive','arms','reverse','release','end'].includes(invasion)?invasion:null;
export const previewKingdom = invasionPreview?'invasion': ['1','city','palace','rescue','truth','evening'].includes(flag) ? flag : null;
export const gateKey = 'catrat-royal-gate-v1';

export function gateProgress(storage, preview = false) {
    let state = 'waiting', hour;
    if (!preview) {
        try {
            const saved = storage?.getItem(gateKey);
            if (['pending','open','visited'].includes(saved)) state = saved;
        } catch { /* Private browsing. */ }
    }
    function save(next) {
        state = next;
        if (!preview) {
            try { storage?.setItem(gateKey, state); } catch { /* Keep session progress. */ }
        }
    }
    return {
        get state() { return state; },
        get opened() { return state === 'open' || state === 'visited'; },
        start(at) { hour = at; },
        tick(now, seals, safe) {
            const crossed = hour >= 18 && now < 6;
            hour = now;
            if (seals < 6 && !preview) return false;
            if (state === 'waiting' && (crossed || preview)) save('pending');
            return state === 'pending' && safe;
        },
        open() { if (state === 'pending') save('open'); },
        visit() { if (state === 'open') save('visited'); }
    };
}

export function repel(p, box, pad=.3) {
    const dx=p.x-box.x, dz=p.z-box.z;
    const x=box.w/2+pad-Math.abs(dx), z=box.d/2+pad-Math.abs(dz);
    if (x<=0 || z<=0) return;
    if (x<z) p.x+=dx<0?-x:x;
    else p.z+=dz<0?-z:z;
}
