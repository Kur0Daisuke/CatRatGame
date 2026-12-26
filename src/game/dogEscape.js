import {PLAY_RADIUS} from '../core/worldBounds.js';
import {clearGardenSpot,distance} from '../systems/harvester.js';
import {DOG} from './dogPursuit.js';

// Look beyond sight and sprint hearing for every dog, including the summoned one.
// Keep scenery checks mandatory even if a crowded yard requires a smaller gap.
export function dogEscapeSpot(origin,world,{dogs,props,pouncers,home,burrow,ritual},random=Math.random){
    const safeRange=Math.max(DOG.vision,DOG.hearing.sprint)+5;
    const offset=random()*Math.PI*2;
    let best=null, bestGap=-Infinity;
    function check(p){
        if(Math.hypot(p.x,p.z)>PLAY_RADIUS-3||distance(p,origin)<10)return false;
        if(home&&distance(p,home)<6 || burrow&&distance(p,burrow)<3 || ritual&&distance(p,ritual)<7)return false;
        if(!clearGardenSpot(p,world,1.15))return false;
        if(props.some(o=>!o.used&&distance(p,o)<(o.radius||.4)+1.15))return false;
        let gap=Infinity;
        for(const dog of dogs)gap=Math.min(gap,distance(p,dog)-safeRange);
        for(const rat of pouncers)gap=Math.min(gap,distance(p,rat)-6);
        if(gap>bestGap){best=p;bestGap=gap;}
        return gap>=0;
    }
    // Prefer a nearby clearing so an escape doesn't usually cross the entire map.
    for(const radius of [19,23,28,35,44,54]){
        for(let i=0;i<32;i++){
            const a=offset+i*2.4;
            if(check({x:origin.x+Math.cos(a)*radius,z:origin.z+Math.sin(a)*radius}))return best;
        }
    }
    return best;
}
