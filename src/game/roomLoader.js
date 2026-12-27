import {t} from '../i18n/index.js';

const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
const patience = (promise, ms) => Promise.race([Promise.resolve(promise).catch(() => {}),new Promise(resolve => setTimeout(resolve,ms))]);

/**
 * Gets a minigame's room ready behind a curtain: builds it, waits for its models, compiles its shaders and
 * uploads its textures. Without this, all of that happens inside the first frame and the game freezes.
 * `rooms` maps a name to a function that fetches the minigame's code and returns the room's scene, a promise for its models and, if it has one,
 * a function that draws what is hidden at first.
 */
export function createRoomLoader({renderer,camera,player,rooms}) {
    const curtain = document.createElement('div'), done = new Set();
    curtain.className = 'room-curtain'; curtain.hidden = true; curtain.setAttribute('role','status');
    curtain.innerHTML = '<strong></strong><i aria-hidden="true"></i>';
    document.body.append(curtain);
    let busy = 0;

    async function prepare(name) {
        const {scene,ready,warm} = await rooms[name]();
        await frame();
        await patience(ready,15000);
        const textures = new Set();
        for (const root of [scene,player.container]) root.traverse(o => {
            for (const m of [o.material ?? []].flat()) for (const map of Object.values(m)) if (map?.isTexture) textures.add(map);
        });
        await patience(renderer.compileAsync(scene,camera),12000);
        // The cat is lit differently in every room.
        await patience(renderer.compileAsync(player.container,camera,scene),6000);
        let since = performance.now();
        for (const map of textures) {
            if (!map.image || map.image.complete === false) continue;
            renderer.initTexture(map);
            if (performance.now()-since > 12) { await frame(); since = performance.now(); }
        }
        // Things that are still hidden, such as smoke, get their first drawing here too.
        if (warm) await warm(renderer,camera,player,frame);
        done.add(name);
    }
    return {
        /** The yard stands still while the curtain is down. */
        get busy() { return busy > 0; },
        /** Call before starting `name`, then start it at once: the curtain stays for its first frames. False if its code could not be fetched. */
        async load(name, title) {
            if (done.has(name)) return true;
            let ok = true;
            busy++;
            curtain.firstChild.textContent = t(title); curtain.hidden = false; curtain.classList.remove('is-up');
            await frame(); await frame();
            try { await prepare(name); } catch (error) { ok = !error.missing; console.error('Could not prepare '+name,error); }
            busy--;
            void (async () => { for (let i=0;i<4;i++) await frame(); if (busy) return; curtain.classList.add('is-up'); setTimeout(() => { if (!busy) curtain.hidden = true; },380); })();
            return ok;
        }
    };
}
