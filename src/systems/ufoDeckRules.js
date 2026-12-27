// The run across the deck of the Harvester, without a scene. Angles are measured like a heading: 0 is the hatch, PI the box.
const TAU=Math.PI*2,rad=d=>d*Math.PI/180,gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const spot=(angle,r)=>({x:Math.sin(angle)*r,z:Math.cos(angle)*r});
const turnTo=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));

export const DECK={count:3,radius:9,hub:1.55,seconds:100,hits:4,hop:.62,height:.28,hatch:{x:0,z:7.3},core:{x:0,z:-7.7},start:{x:0,z:6.1}};
/** Glass tubes with things Nana has picked up. They stop beams and hide the cat. */
export const TUBES=[38,82,140,218,280,324].map(d=>({...spot(rad(d),4.6),r:.62}));
export const CHAIR={...spot(rad(207),7.9),r:.6};
const SOLID=[...TUBES,CHAIR];
/** Where a fuse can sit. Every run uses three of them, never all on one side. */
export const SOCKETS=[52,92,130,240,270,308].map(d=>rad(d));
export const FUSE_RADIUS=7.7,FUSE_REACH=1.15,FUSE_SECONDS=2.8;
/** The hatch takes this long to open once the box is gone. */
export const HATCH_SECONDS=11;
/** The outer ring of the floor is made of trapdoors. Those with the hatch and the box stay shut. */
export const PANELS={count:12,from:5.95,to:8.65,warn:1.15,open:2.5,every:.95};
export const CLEANER={ring:6.45,walk:1.5,chase:3.5,angry:3.95,sight:4.4,cone:rad(52),ears:4.6,memory:2.6,touch:.62,stun:6};

export const panelAt=p=>{const r=Math.hypot(p.x,p.z);return r<PANELS.from||r>PANELS.to?-1:Math.floor(((Math.atan2(p.x,p.z)/TAU+1)%1)*PANELS.count+.5)%PANELS.count;};
/** Whether something solid stands between two points. */
export function covered(a,b){
    const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz||1;
    return [...TUBES,{x:0,z:0,r:DECK.hub*.8}].some(s=>{const u=((s.x-a.x)*dx+(s.z-a.z)*dz)/l;return u>0&&u<1&&Math.hypot(a.x+dx*u-s.x,a.z+dz*u-s.z)<s.r*.9;});
}
/** How far a beam gets before a tube stops it. */
export function beamReach(angle){
    const dx=Math.sin(angle),dz=Math.cos(angle);let reach=DECK.radius-.15;
    for(const s of TUBES){const along=s.x*dx+s.z*dz,off=Math.abs(s.x*dz-s.z*dx);if(along>0&&off<s.r)reach=Math.min(reach,along-Math.sqrt(s.r*s.r-off*off));}
    return reach;
}

/** Pull the fuses, take the box, get out. `cat` moves by itself; this keeps it on the deck and tells what happened to it. */
export class DeckRun{
    constructor({twist=null,random=Math.random}={}){
        this.random=random;this.twist=twist;this.pace=twist==='swift'?1.2:1;this.extra=twist==='double'?1:0;
        this.angle=.9;this.spin=.4;this.time=this.grace=this.jump=this.next=0;this.left=DECK.seconds;this.hits=this.opening=0;this.core=this.told=false;this.events=[];
        const sides=[SOCKETS.slice(0,3),SOCKETS.slice(3)].map(list=>[...list].sort(()=>random()-.5)),more=random()<.5?0:1;
        this.fuses=[sides[0][0],sides[1][0],sides[more][1]].map(angle=>({angle,...spot(angle,FUSE_RADIUS),pulled:0,out:false}));
        this.panels=Array.from({length:PANELS.count},()=>({state:'shut',time:0}));
        this.cleaner={...spot(Math.PI*.75,CLEANER.ring),yaw:0,state:'patrol',time:0,way:random()<.5?1:-1};
    }
    get arms(){return 2+this.extra+(this.core?1:0);}
    /** From 0 to 1. */
    get hatch(){return this.core?Math.min(1,this.opening/HATCH_SECONDS):0;}
    get unlocked(){return this.fuses.every(f=>f.out);}
    get height(){return this.jump>0?Math.sin(Math.PI*this.jump/DECK.hop)*.85:0;}
    hop(){if(this.jump>0)return false;this.jump=DECK.hop;return true;}
    hold(p,size=.3){
        for(const s of SOLID){const d=gap(p,s),min=s.r+size;if(d<min){const k=min/(d||1);p.x=s.x+(d?(p.x-s.x)*k:min);p.z=s.z+(p.z-s.z)*k;}}
        const r=Math.hypot(p.x,p.z),max=DECK.radius-.15-size,min=DECK.hub+size,k=r>max?max/r:r<min?min/(r||1):1;
        if(!r)p.z=min;else{p.x*=k;p.z*=k;}
    }
    armAngle(i){return this.angle+i*TAU/this.arms;}
    /** Metres to the nearest beam that is not stopped before it gets here. */
    gap(cat){
        const r=Math.hypot(cat.x,cat.z),at=Math.atan2(cat.x,cat.z);let best=Infinity;
        for(let i=0;i<this.arms;i++){
            const a=this.armAngle(i),off=Math.abs(turnTo(a,at));
            if(off<Math.PI/2&&beamReach(a)>r-.1)best=Math.min(best,Math.sin(off)*r);
        }
        return best;
    }
    hurt(type,seconds=2.4){this.grace=seconds;this.hits++;for(const f of this.fuses)if(!f.out)f.pulled=0;this.events.push(type);return this.hits>=DECK.hits;}
    /** It hears a running cat and sees one in front of it. A tube in between is enough to lose it. */
    sweep(dt,cat,running){
        const c=this.cleaner,angry=this.core;c.time-=dt;
        if(c.state==='stunned'){if(c.time<=0){c.state='patrol';this.events.push('awake');}return;}
        const d=gap(c,cat),to=Math.atan2(cat.x-c.x,cat.z-c.z),clear=!covered(c,cat);
        const notice=clear&&!this.grace&&(d<CLEANER.sight&&Math.abs(turnTo(c.yaw,to))<(angry?Math.PI:CLEANER.cone)||running&&d<CLEANER.ears);
        if(notice){if(c.state!=='chase')this.events.push('spotted');c.state='chase';c.time=CLEANER.memory;c.goal={x:cat.x,z:cat.z};}
        else if(c.state==='chase'&&c.time<=0)c.state='patrol';
        let goal=c.goal,speed=(angry?CLEANER.angry:CLEANER.chase)*this.pace;
        if(c.state==='patrol'){goal=spot(Math.atan2(c.x,c.z)+c.way*.3,CLEANER.ring);speed=CLEANER.walk*(angry?1.6:1)*this.pace;}
        const yaw=Math.atan2(goal.x-c.x,goal.z-c.z),turn=turnTo(c.yaw,yaw);
        c.yaw+=Math.sign(turn)*Math.min(Math.abs(turn),dt*(c.state==='chase'?4.2:2.4));
        const step=Math.min(gap(c,goal),speed*dt*Math.max(.15,Math.cos(turn)));
        c.x+=Math.sin(c.yaw)*step;c.z+=Math.cos(c.yaw)*step;this.hold(c,.38);
    }
    /** After the box is gone the ship opens its floor, mostly right in front of the cat. */
    drop(dt,cat){
        for(const p of this.panels){if(p.state==='shut')continue;p.time-=dt;if(p.time>0)continue;if(p.state==='warn'){p.state='open';p.time=PANELS.open;}else p.state='shut';}
        if((this.next-=dt)>0)return;
        this.next=PANELS.every/this.pace;
        const here=Math.floor(((Math.atan2(cat.x,cat.z)/TAU+1)%1)*PANELS.count+.5),i=(here+Math.floor(this.random()*5)-2+PANELS.count)%PANELS.count,p=this.panels[i];
        if(i%(PANELS.count/2)&&p.state==='shut'){p.state='warn';p.time=PANELS.warn;this.events.push('panel');}
    }
    tick(dt,cat,running=false){
        this.time+=dt;this.left-=dt;this.jump=Math.max(0,this.jump-dt);this.grace=Math.max(0,this.grace-dt);
        const pulled=this.fuses.filter(f=>f.out).length;
        this.spin+=((this.core?-.62:.4+pulled*.07)*this.pace-this.spin)*Math.min(1,dt*2);this.angle+=this.spin*dt;
        this.hold(cat);this.sweep(dt,cat,running);
        if(this.core)this.drop(dt,cat);
        const {height}=this,c=this.cleaner;
        if(c.state!=='stunned'&&gap(c,cat)<CLEANER.touch){
            // On its head, not into its brushes.
            if(height>.2){c.state='stunned';c.time=CLEANER.stun;this.jump=DECK.hop;this.events.push('bonk');}
            else if(!this.grace){c.state='patrol';if(this.hurt('swept'))return 'thrown';}
        }
        const hole=height<=0?panelAt(cat):-1;
        if(hole>=0&&this.panels[hole].state==='open'){
            const a=Math.atan2(cat.x,cat.z);Object.assign(cat,spot(a,5.4));this.hold(cat);
            if(!this.grace&&this.hurt('fell'))return 'thrown';
        }
        if(!this.grace&&this.time>1.5&&height<DECK.height&&this.gap(cat)<.24&&this.hurt('hit'))return 'thrown';
        for(const f of this.fuses){
            if(f.out)continue;
            if(gap(f,cat)<FUSE_REACH){
                f.pulled+=dt/FUSE_SECONDS;
                // It squeaks. The cleaner comes to see what is wrong.
                if(f.pulled>.3&&c.state==='patrol'){c.state='chase';c.time=CLEANER.memory;c.goal={x:f.x,z:f.z};this.events.push('squeak');}
            }else f.pulled=Math.max(0,f.pulled-dt*.12);
            if(f.pulled>=1){f.out=true;this.events.push(this.unlocked?'unlocked':'fuse');}
        }
        if(!this.core&&gap(cat,DECK.core)<1.2){
            if(this.unlocked){this.core=true;this.next=.6;this.events.push('core');}
            else if(!this.told){this.told=true;this.events.push('locked');}
        }
        if(this.core){
            const shut=this.hatch<1;this.opening+=dt;
            if(shut&&this.hatch===1)this.events.push('hatch');
            if(this.hatch===1&&gap(cat,DECK.hatch)<.85)return 'jumped';
        }
        return this.left<=0?'thrown':undefined;
    }
}
