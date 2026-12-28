// Streets run along x = ±3 and ±13. Cross streets connect them between the
// houses. A stop is [x, z, seconds at work, activity, facing in radians].
import {repel} from './kingdomRules.js';

export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const facing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
export const jackpotKey='catrat-casino-jackpot';
const pi=Math.PI;
const pace={child:2.35,runner:1.92,guard:1.18,elder:.62,miner:.93};

export function population(){
    const people=[];
    function add(role,route,start=0){
        const [x,z,wait,task,yaw]=route[start];
        people.push({role,route,index:start,x,z,yaw:yaw??0,task:task??'walk',wait:wait??0,
            speed:pace[role]??1.1,stride:0,walking:false,hold:0,look:null,salute:0,noticed:false});
    }
    // Stall owners work behind their own counter. Porters load and unload
    // on the far side of the same market lane.
    for(const s of [-1,1]){
        add(s<0?'baker':'merchant',[[s*5.25,9.7,4,'work',-s*pi/2],[s*5.25,8.8,3,'inspect',-s*pi/2]]);
        add('porter',[[s*3.32,9.6,3,'deliver',s*pi/2],[s*3.27,13.9],[s*10,13.9],[s*13,13.9,4,'load',pi],
            [s*12,13.26],[s*2.95,13.26]],s<0?4:0);
        add('mechanic',[[s*3.85,-10.85,5,'work',s*pi/2],[s*3.23,-6.2],[s*3.27,-3.3,2,'inspect',0],
            [s*11,-3.3],[s*13,-3.3,4,'work',pi],[s*3.21,-3.3]],s<0?0:2);
        add('miner',[[s*13,-11.75,3,'load',pi],[s*13.3,-3.2],[s*13.3,5.35],[s*13.3,13.6,2,'deliver',0],
            [s*12.78,5.35],[s*12.78,-3.25]],s<0?1:3);
        add('guard',[[s*2.55,-18.69,3,'watch',0],[s*3.1,-12],[s*3.3,-4.2,2,'watch',-s*pi/2],
            [s*2.46,-8.5],[s*2.48,-14.6,1,'watch',0]],s<0?0:2);
        add('runner',[[s*2.9,15.4,2,'inspect',pi],[s*2.91,4.6],[s*3.29,1],[s*2.89,-4.7],
            [s*1.42,-15.8,2,'deliver',pi],[s*2.87,-3.6],[s*3.65,1],[s*2.95,5.25]],s<0?1:4);
        add('tourist',[[s*1.2,16.5,2,'inspect',pi],[s*1.75,6.1],[s*1.32,4.18,4,'wish',pi],
            [s*3.4,5.12],[s*3.35,12,2,'inspect',s*pi/2]],s<0?0:2);
        add('sentinel',[[s*2.97,-18.9,0,'watch',0]]);
    }
    const square=[[-3.26,4.35],[-3.26,-2.25],[3.26,-2.25],[3.26,4.35]];
    add('child',square);add('child',square,1);
    add('elder',[[.72,4.35,6,'wish',pi],[-2.73,4.38],[-3.14,.2,3,'inspect',pi/2],[-2.98,4.4]]);
    add('parent',[[1.3,5.1,4,'watch',pi],[-1.24,5.1,2,'watch',pi]]);
    add('herald',[[-2.64,15.76,6,'read',.8],[-2.7,14.48,3,'inspect',pi/2]]);
    add('musician',[[1.65,-3.62,0,'play',-.45]]);
    add('musician',[[2.44,-3.22,0,'play',-.69]]);
    add('clerk',[[.72,-5.1,3,'read',0],[-1,-5.3],[0,-13.1,4,'inspect',pi],[1.2,-6]]);
    return people;
}

// Segment against the same footprints used for cat collision and camera clipping.
export function clearStreet(a,b,walls){
    for(const w of walls){
        if(w.low)continue;
        let enter=0,exit=1;
        for(const axis of ['x','z']){
            const start=a[axis]-w[axis], delta=b[axis]-a[axis], half=(axis==='x'?w.w:w.d)*.5;
            if(Math.abs(delta)<1e-6){if(Math.abs(start)>half){exit=-1;break;}continue;}
            const p=(-half-start)/delta,q=(half-start)/delta;
            enter=Math.max(enter,Math.min(p,q));exit=Math.min(exit,Math.max(p,q));
        }
        if(enter<=exit)return false;
    }
    return true;
}

export function moveCitizens(people,walls,cat,dt){
    if(dt<=0)return;
    for(const r of people){
        const fixed=r.route.length===1, d=distance(cat,r);
        const guard=r.role==='guard'||r.role==='sentinel';
        r.salute=Math.max(0,r.salute-dt);
        if(d>4.3)r.noticed=false;
        if(guard&&!r.noticed&&d<3.2){
            r.noticed=true;r.salute=1.35;r.hold=Math.max(1.45,r.hold);
            if(!r.look)r.look=cat;
        }
        r.walking=false;
        let target=r.route[r.index][4]??r.yaw;
        if(r.hold>0){
            r.hold=Math.max(0,r.hold-dt);
            if(r.look)target=facing(r,r.look);
            if(!r.hold)r.look=null;
        }else if(fixed||r.wait>0){
            r.wait-=dt;
            if(d<2.1)target=facing(r,cat);
        }else{
            const next=(r.index+1)%r.route.length;
            const [x,z,wait=0,task='walk']=r.route[next];
            const dx=x-r.x,dz=z-r.z,len=Math.hypot(dx,dz);
            if(len<.13){
                r.index=next;r.wait=wait;r.task=task;
                if(task==='load'||task==='deliver')r.loaded=task==='load';
            }else{
                const step=Math.min(len,dt*r.speed);
                target=Math.atan2(dx,dz);
                r.x+=dx*step/len;r.z+=dz*step/len;r.stride+=step*12;
                r.walking=true;r.task='walk';
                // Ease around pedestrians and give the visiting cat extra room.
                for(const other of people){
                    if(r===other)continue;
                    const gap=distance(r,other);
                    if(gap<.52&&gap>.001){
                        const k=(.52-gap)*Math.min(1,dt*4)/gap;
                        r.x+=(r.x-other.x)*k;r.z+=(r.z-other.z)*k;
                    }
                }
                if(d<.95){
                    const side=(x-r.x)*(cat.z-r.z)-(z-r.z)*(cat.x-r.x)>0?1:-1;
                    r.x+=side*dz/len*step;r.z-=side*dx/len*step;
                }
                for(const wall of walls)repel(r,wall,.18);
            }
        }
        const angle=target-r.yaw;
        r.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*9));
    }
}

export function meet(a,b,seconds){
    a.look=b;a.hold=seconds;
    if(b.role){b.look=a;b.hold=seconds;}
}

export function closestCitizen(people,cat,walls,range=2.05){
    let best=null;
    for(const r of people){
        const d=distance(r,cat);
        if(d<range&&clearStreet(cat,r,walls)){best=r;range=d;}
    }
    return best;
}

export function personalLine({hat,champion,jackpot,rank},seen){
    const options=[hat==='thief'&&'thief',hat==='helmet'&&'helmet',champion&&'boxing',jackpot&&'casino',rank>=7&&'famous'];
    return options.find(id=>id&&!seen.has(id));
}
