import * as T from 'three';
import {bestiary} from './bestiary.js';

const NEAR = {rat:10,loud:16,dog:18,scarecrow:9};

/** Notes down whoever the cat gets a proper look at in the yard: near enough, and on the screen. */
export function createYardWatch(book = bestiary) {
    const at = new T.Vector3();
    let wait = 0;
    return {
        update(dt,{camera,cat,rats,thief,circle,dog,shadows,scarecrow,ufo}) {
            if ((wait -= dt) > 0) return;
            wait = .4;
            const inView = (p,reach) => {
                if (Math.hypot(p.x-cat.x,p.z-cat.z) > reach) return false;
                at.set(p.x,p.y+.4,p.z).project(camera);
                return at.z < 1 && Math.abs(at.x) < .95 && Math.abs(at.y) < .95;
            };
            for (const rat of rats) {
                if (!rat.ratModel || rat.isConsumed) continue;
                const page = rat === thief ? 'burglar' : rat.golden ? 'golden' : rat.guard ? 'royal-guard' : rat.kind;
                if (!book.met(page) && inView(rat.ratContainer.position,page === rat.kind ? NEAR.rat : NEAR.loud)) book.see(page);
            }
            if (circle && !book.met('council') && inView(circle,NEAR.dog)) book.see('council');
            if (dog && !book.met('shiba') && inView(dog.container.position,NEAR.dog)) book.see('shiba');
            for (const shadow of shadows) if (!book.met('shadow') && inView(shadow.container.position,NEAR.dog)) book.see('shadow');
            if (!book.met('scarecrow') && inView(scarecrow.position,NEAR.scarecrow)) book.see('scarecrow');
            if (ufo) book.see('harvester');
        }
    };
}
