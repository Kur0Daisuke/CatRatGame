import {PLAY_RADIUS} from '../core/worldBounds.js';
import {SPOTS} from '../world/farmPlan.js';
import {clearGardenSpot,distance} from '../systems/harvester.js';

export const BOARD_X=2.95, BOARD_Z=.15;

export function zenHomeSpot(environment,props,owned=[]){
    // Leave enough room behind the cat for the camera to clear taller roofs.
    const exit=owned.includes('mansion')?5.2:owned.includes('cottage')?3.45:2.35;
    // The playable circle is centred on the origin. Point the doorway back
    // toward the centre, starting on the diameter through the doghouse.
    const den=SPOTS.doghouse;
    const opposite=Math.atan2(den.x,den.z);
    const open=(point,margin)=>clearGardenSpot(point,environment,margin)
        && props.every(o=>o.used||distance(point,o)>margin+(o.radius||.4));
    let best, bestScore=-Infinity;
    for(let step=0;step<=45;step++){
        for(const sign of step?[1,-1]:[1]){
            const yaw=opposite+sign*step*Math.PI/90;
            const sx=Math.sin(yaw),cz=Math.cos(yaw);
            for(let inset=3;inset<=8;inset++){
                const radius=PLAY_RADIUS-inset;
                const at=(right,front)=>({
                    x:cz*right-sx*(radius-front),
                    z:-sx*right-cz*(radius-front)
                });
                const house=at(0,0),spawn=at(0,exit);
                const score=(open(house,2.3)?8:0)
                    +(open(at(BOARD_X,BOARD_Z),1.4)?4:0)
                    +(open(spawn,1)?16:0)
                    +(open(at(0,2.25),1.25)&&open(at(0,3.32),1.1)&&(exit<4||open(at(0,4.3),1.1))?32:0)
                    +(open(at(BOARD_X,2),.85)?1:0)
                    // Costumes and souvenirs stand to the left of the door.
                    +(open(at(-2.3,1),1.1)?1:0);
                if(score>bestScore){
                    best={...house,yaw,spawn};
                    bestScore=score;
                    if(score===62)return best;
                }
            }
        }
    }
    return best;
}
