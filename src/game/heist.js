import {tiers,entry,vault,clear,dist,pushOut,navigation,layout} from './heistRules.js';

const chatCount=12;
const routes=[
    [[-7,4.5],[-6,0],[-6,-4],[-3,-5.4]],
    [[7,-4],[6,0],[6,4.7],[3.7,6]],
    [[-3.2,0],[3.2,0],[3,-3],[0,-2.8],[-3,-3]],
    [[0,3.6],[3.3,3.4],[0,2.7],[-3.3,3.4]],

];
const point=([x,z])=>({x,z});
const clamp=(x,n)=>Math.max(-n,Math.min(x,n));
export function guardKind(index,level){
    if(index===3 || (level===0 && index===1))return 'scout';
    return index===2?'pouncer':'dumb';
}

export class Heist {
    reset(level=1,random=Math.random){
        this.boxes=layout(random);
        this.level=level;
        const [time,count,speed,spot,strikes]=tiers[level];
        Object.assign(this,{time,speed,spot,strikes,elapsed:0,deliveryTimes:[],firstDelivery:null,alarm:0,bank:0,carry:null,grace:0,lockdown:false,
            chat:null,nextChat:5,conversations:[],random,escape:false,noise:0,creak:false,tick:null,sound:null,notice:'',noticeTime:0,ventCooldown:0,action:null,closeIn:0});
        this.changeDoor('gate',false);
        this.changeDoor('shutter',true);
        this.route=navigation(this.boxes);
        // Keep loot in three different storage bays. The two vents span opposite sides.
        const pick=list=>list[Math.floor(random()*list.length)];
        const bays=[[-1,-1],[1,-1],[-1,1],[1,1]];
        bays.splice(Math.floor(random()*4),1);
        this.cheeses=bays.map(([side,end])=>({
            x:side*pick([6.5,7.25,7.75]),z:end<0?pick([-5.5,-6.45]):pick([3.25,4.1]),taken:false
        }));
        this.gold={...vault,gold:true,taken:false};
        this.bottles=[[-3.45,5.9],[3.45,5.9],[0,-1.5],[-6,.4],[6,.4]].map(point);
        const north=pick([-1,1]);
        this.vents=[{x:north*pick([3.2,3.55]),z:pick([-6.85,-5.6])},
            {x:-north*8.05,z:pick([.15,6.65])}];
        this.guards=routes.slice(0,count).map((path,i)=>{
            path=path.map(pair=>{
                const p=point(pair);
                pushOut(p,this.boxes,.37);
                return [p.x,p.z];
            });
            const index=Math.floor(random()*path.length);
            return {...point(path[index]),path,index,yaw:i*1.8,sleep:level===1 && i===1,scout:guardKind(i,level)==='scout',
                suspicion:0,search:0,pause:0,replan:0,range:0,width:.51};
        });
    }
    changeDoor(type,open){this.boxes.find(b=>b.type===type).open=open;}
    message(key){this.notice=key;this.noticeTime=2;}
    alert(p,radius,seconds){
        this.sound={x:p.x,z:p.z,radius,life:.72};
        for(const g of this.guards){
            if(dist(g,p)>radius)continue;
            g.sleep=false;g.search=seconds;g.last={x:p.x,z:p.z};g.replan=0;g.pause=0;
        }
    }
    get chatTurn(){
        return this.chat && this.chat.end-this.elapsed>1.2 ? 0 : 1;
    }
    updateChat(){
        if(this.chat){
            const {pair,end}=this.chat;
            if(this.elapsed<end && !this.lockdown && pair.every(g=>g.search<=0))return;
            this.chat=null;
            this.nextChat=this.elapsed+9;
        }
        if(this.lockdown || this.elapsed<this.nextChat)return;
        this.nextChat=this.elapsed+.5;
        const idle=this.guards.filter(g=>!g.sleep && g.search<=0 && !g.suspicion);
        let nearest=7, pair;
        for(let i=0;i<idle.length;i++){
            for(let j=i+1;j<idle.length;j++){
                const a=idle[i], b=idle[j], distance=dist(a,b);
                if(distance<nearest && clear(a,b,this.boxes)){
                    pair=[a,b];
                    nearest=distance;
                }
            }
        }
        if(!pair)return;
        if(!this.conversations.length){
            this.conversations=Array.from({length:chatCount},(_,i)=>i);
        }
        const index=Math.floor(this.random()*this.conversations.length);
        const [exchange]=this.conversations.splice(index,1);
        if(this.random()<.5)pair.reverse();
        this.chat={pair,end:this.elapsed+2.4,exchange};
        for(const g of pair){
            const other=g===pair[0]?pair[1]:pair[0];
            g.yaw=Math.atan2(other.x-g.x,other.z-g.z);
        }
    }
    use(pos){
        const item=this.action;
        if(!item||dist(pos,item)>1.25)return;
        this.action=null;
        if(item===entry){this.escape=true;return;}
        if(this.vents.includes(item)){
            const target=this.vents.find(v=>v!==item);
            return {from:item,to:target};
        }else{
            item.used=true;this.alert(item,7,4);this.message('clink');
        }
    }
    finishVent(pos,target){
        pos.x=target.x;pos.z=target.z;
        this.ventCooldown=1;
        this.message('vented');
    }
    update(dt,p,sneak,run,moving){
        const previous=Math.ceil(this.time);
        this.elapsed+=dt;
        this.time=Math.max(0,this.time-dt);
        const seconds=Math.ceil(this.time);
        this.tick=seconds<=10 && seconds<previous ? seconds : null;
        this.creak=false;
        this.grace-=dt;this.noise-=dt;this.noticeTime-=dt;this.ventCooldown-=dt;
        if(this.sound && (this.sound.life-=dt)<=0)this.sound=null;
        if(this.closeIn>0 && (this.closeIn-=dt)<=0){
            this.changeDoor('shutter',false);
            // A dropped wheel can be directly under the closing shutter.
            if(!this.gold.taken)pushOut(this.gold,this.boxes);
            this.route=navigation(this.boxes);
            for(const g of this.guards){pushOut(g,this.boxes,.26);g.replan=0;}
        }
        pushOut(p,this.boxes);
        if(dist(p,entry)>1.18 && this.noise<=0 && moving && !sneak){
            const boards=(Math.abs(p.x)<.83 && Math.abs(p.z)<7.75)||Math.abs(p.z)<.75;
            this.creak=boards;
            if(run||boards){
                const hearing=this.level===1 ? (run?4.4:2.2) : (run?5.3:2.8);
                this.alert(p,hearing,this.level===1?1.9:2.3);
                this.noise=.86;
            }
        }
        if(!this.carry){
            const wheel=this.bank===3?this.gold:this.cheeses.find(c=>!c.taken&&dist(c,p)<.86);
            if(wheel && !wheel.taken && dist(wheel,p)<.86 && clear(p,wheel,this.boxes)){
                this.carry=wheel;wheel.taken=true;
                if(wheel.gold && !this.lockdown){
                    this.lockdown=true;this.time=Math.min(this.time,24);
                    this.closeIn=2.6;this.alert(p,30,8);this.message('lock');
                }else this.message('carry');
            }
        }
        this.action=null;
        if(dist(p,entry)<1.17){
            if(this.carry){
                this.bank++;this.deliveryTimes.push(this.elapsed);this.carry=null;
                if(this.bank===3){
                    this.changeDoor('gate',true);this.route=navigation(this.boxes);this.message('vault');
                }else this.message('bank');
            }
            if(this.bank>=3 && !this.lockdown)this.action=entry;
        }else{
            this.action=this.bottles.find(b=>!b.used&&dist(b,p)<1.1&&clear(p,b,this.boxes));
            if(!this.action && this.ventCooldown<=0)this.action=this.vents.find(v=>dist(v,p)<.94);
        }
        this.updateChat();
        let spotted=null;
        for(const g of this.guards){
            if(this.chat?.pair.includes(g))continue;
            this.patrol(g,dt,p,sneak);
            if(g.suspicion>=1)spotted=g;
        }
        if(spotted && this.grace<=0){
            this.chat=null;
            this.alarm++;this.grace=2.1;this.message('caught');
            this.action=null;
            this.alert(p,spotted.scout?30:6,4);
            for(const g of this.guards)g.suspicion=0;
            if(this.carry){
                Object.assign(this.carry,{x:p.x,z:p.z,taken:false});
                this.carry=null;
                this.message('dropped');
            }
        }
        return this.escape||this.bank===4?'won':this.time<=0||this.alarm>=this.strikes?'lost':null;
    }
    patrol(g,dt,p,sneak){
        const d=dist(p,g);
        if(g.sleep && d<(sneak ? .58:1.7))g.sleep=false;
        if(g.sleep)return;
        g.search-=dt;g.pause-=dt;g.replan-=dt;
        if(g.search<=0 && this.lockdown){g.search=1.3;g.last={x:p.x,z:p.z};g.replan=0;}
        const target=g.search>0?g.last:point(g.path[g.index]);
        if(dist(g,target)<.19){
            if(g.search>0)g.yaw+=dt*2.3;
            else{g.index=(g.index+1)%g.path.length;g.pause=.65;g.replan=0;}
        }else if(g.pause<=0){
            if(g.replan<=0||dist(g,g.step)<.1){
                g.step=this.route(g,target);g.replan=.45;
            }
            const angle=Math.atan2(g.step.x-g.x,g.step.z-g.z);
            const turn=angle-g.yaw;
            g.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),dt*4.2);
            const step=Math.cos(turn)<.45?0:Math.min(dist(g,g.step),this.speed*dt*(g.search>0?(this.level===1?1.32:1.5):1));
            g.x+=Math.sin(angle)*step;g.z+=Math.cos(angle)*step;
            pushOut(g,this.boxes,.245);
        }
        g.range=(this.lockdown?5.4:4.1)+(g.scout ? .6:0);
        const facing=(p.x-g.x)*Math.sin(g.yaw)+(p.z-g.z)*Math.cos(g.yaw);
        const sees=dist(p,entry)>1.17 && d<g.range && (d<.66||facing>d*Math.cos(g.width)) && clear(g,p,this.boxes);
        if(sees && this.grace<=0){
            g.suspicion+=dt*(sneak ? .57:1)*(d<1.1?1.65:1)/this.spot;
            if(g.suspicion>(this.level===1 ? .34:.18)){g.last={x:p.x,z:p.z};g.search=3;g.replan=Math.min(.23,g.replan);}
        }else g.suspicion=Math.max(0,g.suspicion-dt*1.2);
    }
}
