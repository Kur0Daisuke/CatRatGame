// The invasion up to the mothership, without a scene. It runs apart from ordinary rat catches and the Zen wallet. The cat fights
// by the rules of the Rat Fight Club: a ring that closes, three breaths of stamina, a dodge in the last moment, and a pounce
// on whoever is open. Its paws have learned something new since then: three blows in a row.
import {PERFECT_WINDOW,STAMINA} from './fightRules.js';
import {Colossus} from './colossusRules.js';
import {Gravity,Harvest} from './collectorRules.js';
import {Ascent} from './ascentRules.js';
import {Archive,ARM,TURN} from './archiveRules.js';
import {Release} from './releaseRules.js';
import {catcher,crew,meet,rival,squad} from './squadRules.js';
export {STAMINA};
export const calls={medic:20,pounce:25,recon:25,dog:35,artillery:50,shield:60,decree:100};
/** The step at which the King hands out each command. Seven at once would be a manual and not a battle. */
export const granted={medic:0,pounce:0,dog:0,recon:3,artillery:3,shield:6,decree:6};
export const invasionKey='catrat-defense-v1';
export const LIFE=6,INSTALL=13,SIEGE=9,HARVEST=12,GRAVITY=15,ASCENT=17,ARCHIVE=18,RELEASE=21,LAST=22,POUNCE_RANGE=4.8;
/** Every step has a twist of its own. Three families' runs, three cannons, three waves at home, three parts of the Colossus,
 * three modules of the mothership, the two machines that lift the yard, the flight, three rings of the Archive, and its cages. */
export const STEPS=['scout','barrage','twins','power','thief','leeches','pack','shields','last','legs','guns','core','first','searching','storm','tilt','upside','ascent','eye','arms','reverse','code'];
/** `tell` is the warning before a blow and `open` how long it is helpless after one. */
export const FOES={
    crawler:{hp:6,speed:2.9,tell:.72,open:1.3,size:.55},
    drone:{hp:7,speed:3,tell:.95,open:2.2,size:.6},
    collector:{hp:12,speed:0,tell:0,open:0,size:1},
    leech:{hp:4,speed:2.3,tell:0,open:0,size:.5},
    sentinel:{hp:20,speed:1.35,tell:1.1,open:2.4,size:.8},
    // Parts of the Archive that can be reached for a moment.
    tendril:{hp:ARM.hp,speed:0,tell:0,open:9,size:1},
    bolt:{hp:TURN.hp,speed:0,tell:0,open:9,size:1}
};
/** Everything from the Colossus on has one large opponent. */
const BOSSES={siege:[SIEGE,Colossus],harvest:[HARVEST,Harvest],gravity:[GRAVITY,Gravity],ascent:[ASCENT,Ascent],archive:[ARCHIVE,Archive],release:[RELEASE,Release]};
export const SLAM=2.1,BLAST=2.2;
const REACH=3.7,DIVE=8;
/** Seconds a blow needs from the end of its warning until it is there, and what the cat gets and gives. */
const LEAP=.26,PLUNGE=.52,FALL=.16;
const SWIPE=2,COUNTER=4,POUNCE=5,POUNCE_COUNTER=9,REGEN=.8,REST=.75,SPRINT=.3,SAFE=.2;
export const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=p=>({x:p.x,z:p.z});
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const yawTo=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const bend=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const walk=(a,b,step)=>{const d=gap(a,b);if(d>.001){const k=Math.min(1,step/d);a.x+=(b.x-a.x)*k;a.z+=(b.z-a.z)*k;}};
const nearest=(items,p)=>items.reduce((a,b)=>!a||gap(b,p)<gap(a,p)?b:a,null);
const ahead=(p,yaw,d)=>({x:p.x+Math.sin(yaw)*d,z:p.z+Math.cos(yaw)*d});
/** Distance of `p` from the line between `a` and `b`. */
const beside=(p,a,b)=>{const x=b.x-a.x,z=b.z-a.z,u=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1),0,1);return Math.hypot(p.x-a.x-x*u,p.z-a.z-z*u);};

export function readDefense(storage,preview){
    let raw={};
    if(!preview)try{raw=JSON.parse(storage?.getItem(invasionKey))||{};}catch{}
    // Before there were nine steps, a save counted four families and three of everything else.
    let step=Number.isInteger(raw.step)?clamp(raw.step,0,raw.v===2?LAST:SIEGE+1):0;
    if(raw.v!==2&&step>2)step--;
    if(preview)step={home:6,cells:3,legs:9,guns:10,core:11,ship:12,ray:13,storm:14,gravity:15,flip:16,nana:17,archive:18,arms:19,reverse:20,release:21,end:21}[preview]??0;
    return {v:2,step,energy:!preview&&Number.isFinite(raw.energy)?clamp(raw.energy,0,100):40,
        started:preview?step>0:raw.started===true,flawless:!!preview||raw.flawless!==false,
        branch:['together','apart'].includes(raw.branch)?raw.branch:'footage'};
}

export class Defense {
    constructor(layout,checkpoint,save=()=>{},random=Math.random){
        Object.assign(this,{layout,save,random,checkpoint:{...checkpoint},events:[],serial:0,
            life:LIFE,energy:checkpoint.energy,step:checkpoint.step,flawless:checkpoint.flawless,
            time:0,cool:0,guard:0,roll:0,safe:0,counter:0,queued:0,act:null,stamina:STAMINA,rest:0,winded:false,perfects:0,kos:0,chain:0,chainLeft:0,recon:0,decree:0,shield:0,
            push:null,blow:null,supply:null,supplyIn:8,aid:0,volley:0,why:'',
            help:checkpoint.help??{},boss:null,
            status:'play',cat:point(layout.gate),face:0,speed:0,squad:[]});
        this.next();
    }
    get stage(){return this.step<3?'evac':this.step<6?'cells':this.step<SIEGE?'home':this.step<HARVEST?'siege':this.step<GRAVITY?'harvest':this.step<ASCENT?'gravity':this.step<ARCHIVE?'ascent':this.step<RELEASE?'archive':'release';}
    /** Far away from the lawn, where nobody comes when they are called. */
    get aloft(){return this.step>=ASCENT;}
    get twist(){return STEPS[this.step]??'';}
    /** Seconds until a cannon has its power. With new springs the engineer needs less. */
    get installs(){return this.help.springs?INSTALL-4:INSTALL;}
    get count(){return this.step===ASCENT?0:this.step%3;}
    get rescued(){return this.step>2?8:this.step*2+(this.families??[]).filter(f=>f.safe).length*2;}
    get cannons(){return clamp(this.step-3,0,3);}
    emit(type,data={}){this.events.push({type,...data});}
    gain(n){this.energy=Math.min(100,this.energy+n);}
    commit(){
        this.checkpoint={...this.checkpoint,v:2,started:true,step:this.step,energy:Math.round(this.energy),flawless:this.flawless};
        this.save(this.checkpoint);
    }

    // --- the steps ---
    next(){
        const {families,cells,guns,home}=this.layout,{stage,step}=this;
        Object.assign(this,{enemies:[],strikes:[],waves:[],families:[],engaged:false,elapsed:0,cell:null,install:0,bomb:5});
        if(step>=LAST){this.status='won';this.emit('won');return;}
        if(stage==='evac'){
            const who=step===2?[2,3]:[step];
            this.families=who.map(i=>({...point(families[i]),n:i,free:false,safe:false,lift:0,shy:0}));
            this.site=this.families[0];
        }else if(stage==='cells'){
            this.socket=guns[step-3];
            this.cell={...point(cells[step-3]),held:false,thief:null};
            this.site=this.cell;
        }else if(stage==='home'){this.site=home;this.integrity=100;}
        else{
            // It is there already. There is nothing to run to first.
            const [from,Boss]=BOSSES[stage];this.boss=new Boss(this,step-from,this.boss instanceof Boss?this.boss:null);this.site=this.boss;this.engaged=true;this.bomb=Infinity;
            // A bandage between the parts, and full hearts before the first one.
            this.life=this.count===0?LIFE:Math.min(LIFE,this.life+1);if(this.aloft)this.squad=[];
        }
        crew(this);
        this.emit('step',{stage,twist:this.twist});if(this.boss)this.emit('engage',{twist:this.twist});
    }
    finish(){
        this.gain(15);this.life=Math.min(LIFE,this.life+1);this.step++;
        this.push=this.blow=this.act=null;this.commit();this.next();
    }
    spawn(kind,p,angle=0,r=0,extra={}){
        const q=ahead(p,angle,r),e={...q,kind,id:++this.serial,hp:FOES[kind].hp,most:FOES[kind].hp,
            state:'drop',t:.75+(this.serial%3)*.12,yaw:angle+Math.PI,cool:.5+this.random()*.8,hurt:0,chips:0,cover:0,spin:this.serial%2?1:-1,...extra};
        this.enemies.push(e);this.emit('spawn',{x:q.x,z:q.z,kind,id:e.id});return e;
    }
    /** `list` is made of [seconds, kind, how many]. */
    plan(list){this.waves=list.map(([at,kind,n])=>({at:this.elapsed+at,kind,n}));}
    engage(){
        this.engaged=true;const {twist}=this;
        if(this.stage==='evac'){
            for(const f of this.families)this.spawn('collector',f,0,0,{family:f,state:'pull'});
            this.plan({scout:[[1.2,'crawler',2],[8,'crawler',2]],barrage:[[1,'crawler',2],[3,'drone',2],[9,'crawler',3]],twins:[[1,'crawler',3],[4,'drone',2],[11,'crawler',3]]}[twist]);
        }else if(this.stage==='cells'){
            if(twist==='thief'){
                this.cell.thief=this.spawn('crawler',this.cell,0,0,{state:'flee',t:3.4,hp:6,most:6,thief:true});
                this.plan([[2,'drone',1]]);
            }else this.plan(twist==='power'?[[.2,'crawler',3],[3,'drone',2]]:[[.2,'sentinel',1],[1,'crawler',3]]);
        }else this.plan({
            pack:[[.2,'crawler',4],[6,'drone',2],[12,'crawler',4],[16,'drone',2]],
            shields:[[.2,'sentinel',1],[1,'crawler',3],[9,'drone',2],[14,'crawler',3],[20,'sentinel',2]],
            last:[[.2,'crawler',3],[2,'drone',2],[10,'sentinel',2],[13,'crawler',3],[20,'leech',3],[21,'drone',2],[28,'sentinel',2],[29,'crawler',3]]
        }[twist]);
        this.emit('engage',{twist});
    }

    // --- the cat ---
    /** What the cat would hit now: close by, and rather in front of it than behind. */
    get prey(){
        let best=null,score=REACH+1.4;
        for(const e of this.enemies){
            const d=gap(e,this.cat);if(d>REACH)continue;
            const s=d+Math.abs(bend(this.face,yawTo(this.cat,e)))*.55-(e.state==='open'?1:0);
            if(s<score){score=s;best=e;}
        }
        return best;
    }
    /** Whoever is helpless and close enough to be jumped at. */
    get target(){return nearest(this.enemies.filter(e=>this.soft(e)&&e.state!=='stun'&&gap(e,this.cat)<POUNCE_RANGE),this.cat);}
    soft(e){return ['open','stun','latch'].includes(e.state);}
    /** Seconds until this one reaches the cat, or Infinity. A bluff never lands, so nobody can dodge it. */
    impact(e,p=this.cat){
        if(!['tell','strike'].includes(e.state)||e.bluff||!e.mark)return Infinity;
        const wait=e.state==='tell'?e.t:0,gone=e.state==='strike'?e.done:0;
        if(e.kind==='sentinel')return gap(e.mark,p)<SLAM?wait+Math.max(0,FALL-gone):Infinity;
        const from=e.state==='strike'?e.from:e,len=gap(from,e.mark),span=e.kind==='drone'?PLUNGE:LEAP,wide=e.kind==='drone'?.85:.75;
        if(beside(p,from,e.mark)>wide+.15)return Infinity;
        const yaw=yawTo(from,e.mark),along=(p.x-from.x)*Math.sin(yaw)+(p.z-from.z)*Math.cos(yaw),at=clamp((along-wide)/(len||1),0,1)*span;
        return at+.1<gone?Infinity:wait+Math.max(0,at-gone);
    }
    /** For the ring that closes around the cat. A bluff counts down as well and then stops short. */
    warning(p=this.cat){
        return Math.min(this.boss?.impact(p)??Infinity,...this.enemies.map(e=>e.bluff&&e.state==='tell'&&e.at===this.cat?e.t+.3:this.impact(e,p)),...this.strikes.filter(s=>!s.ours&&gap(s,p)<s.r).map(s=>s.left));
    }
    /** Running is free on the way. In a fight it costs breath. */
    sprint(dt){
        if(!this.enemies.some(e=>gap(e,this.cat)<9))return;
        this.stamina=Math.max(0,this.stamina-SPRINT*dt);this.rest=Math.max(this.rest,.4);
        if(!this.stamina&&!this.winded){this.winded=true;this.emit('tired');}
    }
    /** The leap at somebody who is open. After a perfect dodge an early press waits for the moment. */
    pounce(){
        if(this.boss?.check)return this.boss.press();
        if(this.status!=='play'||this.act||this.boss?.seat>=0)return false;
        // With a stone in its paws, or one within reach, this key does the same as the other one.
        if(this.boss?.kind==='gravity'&&(this.boss.held||!this.target))return this.attack();
        const e=this.target;
        if(!e){if(this.counter>0){this.queued=.7;return true;}return false;}
        this.queued=0;this.face=yawTo(this.cat,e);this.push=this.blow=null;
        this.act={type:'pounce',t:0,len:.32,e,from:point(this.cat),power:(this.counter>0?POUNCE_COUNTER:POUNCE)+(this.recon>0?2:0),counter:this.counter>0};
        this.safe=Math.max(this.safe,.62);if(e.state!=='latch')e.t=Math.max(e.t,.55);this.emit('leapt');return true;
    }
    attack(){
        if(this.boss?.check)return this.boss.press();
        if(this.boss?.seat>=0)return this.boss.pull();
        if(this.cool>0||this.act||this.status!=='play')return false;
        if(this.boss?.cage){this.cool=.24;this.chain=this.chain%3+1;this.emit('swing',{yaw:this.face,chain:this.chain,high:false,hit:true});return this.boss.claw();}
        if(['ascent','release'].includes(this.boss?.kind))return this.boss.attack();
        // Whatever floats can be taken, and whatever has been taken can be thrown. Somebody close by comes first.
        if(this.boss?.held&&this.boss.kind==='gravity')return this.boss.hurl();
        if(this.boss?.kind==='gravity'&&!(this.prey&&gap(this.prey,this.cat)<1.9)&&this.boss.grab()){this.cool=.2;return true;}
        // A paw is all it takes to send a shell back.
        const shell=this.boss?.parry();
        if(shell){const yaw=yawTo(this.cat,shell);this.face=yaw;this.chain=3;this.chainLeft=0;this.cool=.3;this.safe=Math.max(this.safe,.15);this.emit('swing',{yaw,chain:3,high:true,hit:true});return true;}
        if(this.target?.kind==='core')return this.pounce();
        const e=this.prey;
        this.chain=this.chainLeft>0?this.chain%3+1:1;this.chainLeft=.95;
        const heavy=this.chain===3;this.cool=heavy ? .52 : .3;
        const yaw=e?yawTo(this.cat,e):this.face,d=e?Math.max(0,gap(e,this.cat)-.75):1;
        this.face=yaw;this.push={yaw,speed:d/.13,left:.13};this.blow={e,left:.1,heavy,yaw};
        this.emit('swing',{yaw,chain:this.chain,high:!!e&&high(e),hit:!!e});
        return true;
    }
    land({e,heavy}){
        if(!e||e.hp<=0||!this.enemies.includes(e)||gap(e,this.cat)>2.3)return;
        // A shield is a shield, until it is lowered or somebody is behind it.
        const front=Math.abs(bend(e.yaw,yawTo(e,this.cat)))<1.25;
        if(e.kind==='sentinel'&&e.state!=='open'&&front){
            this.push={yaw:yawTo(e,this.cat),speed:7,left:.16};this.chain=0;this.cool=.45;
            this.emit('clang',{x:e.x,z:e.z,id:e.id});return;
        }
        // Somebody who is ready only gets a scratch, and then covers up. The third blow goes through that.
        const soft=this.soft(e)||e.kind==='sentinel',counter=soft&&this.counter>0;
        if(!soft&&e.cover>0&&!heavy){this.chain=Math.max(this.chain,2);this.chainLeft=.95;e.cover=Math.max(e.cover,.5);this.emit('block',{x:e.x,z:e.z,id:e.id});return;}
        if(!soft&&!heavy&&e.kind==='crawler'&&++e.chips>=2){e.chips=0;e.cover=1.1;}
        if(heavy){e.cover=0;e.chips=0;}
        this.hit(e,(counter?COUNTER:soft?SWIPE:1)+(heavy?1:0)+(this.recon>0?1:0),{crit:soft||this.recon>0,heavy,counter,from:this.cat});
        if(counter)this.counter=0;
        this.gain(1);
    }
    hit(e,n,{crit=false,heavy=false,counter=false,from=null,last=true,mate='',pounce=false}={}){
        if(!e||e.hp<=0||e.kind==='core')return;
        // The guards leave the last blow to the cat.
        e.hp-=last?n:Math.min(n,Math.max(0,e.hp-1));e.hurt=.22;
        if(e.kind==='collector'){
            e.family.lift=Math.max(0,e.family.lift-.14);e.sore=(e.sore??0)+n;
            // Enough of that and it sags, with its brain in reach.
            if(e.sore>=4&&e.state==='pull'&&e.hp>0){e.sore=0;e.state='open';e.t=1.9;this.emit('sag',{x:e.x,z:e.z,id:e.id});}
        }
        if(from&&!e.boss&&e.kind!=='collector'&&e.kind!=='sentinel'){
            const a=yawTo(from,e),k=heavy?1.7:.5;e.x+=Math.sin(a)*k;e.z+=Math.cos(a)*k;
            if(e.state==='latch')e.state='walk';
            if(!['open','drop','flee'].includes(e.state)&&e.hp>0&&(!mate||heavy)){e.state='stun';e.t=heavy ? 1 : .2;}
        }
        this.emit('hit',{x:e.x,z:e.z,kind:e.kind,id:e.id,crit,heavy,counter,pounce,mate,high:high(e)});
        if(e.hp>0)return;
        this.enemies=this.enemies.filter(o=>o!==e);this.gain(6);
        if(!mate)this.kos++;this.emit('kill',{x:e.x,z:e.z,kind:e.kind,id:e.id,yaw:e.yaw,mate,pounce});
        if(e.boss)this.boss.broke(e);
        if(e.kind==='collector'){e.family.free=true;e.family.lift=0;this.gain(5);this.emit('free',{n:e.family.n});}
        if(e.thief){Object.assign(this.cell,point(e),{thief:null});this.emit('dropped');}
    }
    /** `yaw` is where the cat wants to go. Without a direction it slips past whoever strikes, or steps back, as in the ring. */
    dodge(yaw=this.face){
        if(this.boss?.check)return this.boss.press();
        if(this.roll>0||this.act||this.status!=='play')return false;
        if(this.stamina<1){this.emit('tired');return false;}
        const seated=this.boss?.leave?.();
        let threat=null,soonest=PERFECT_WINDOW+.03;
        for(const e of this.enemies){const s=this.impact(e);if(s<=soonest){soonest=s;threat=e;}}
        if(this.boss){const s=this.boss.impact(this.cat);if(s<=soonest){soonest=s;threat=this.boss;}}
        const ring=!threat&&this.strikes.find(s=>!s.ours&&gap(s,this.cat)<s.r&&s.left<=PERFECT_WINDOW+.05);
        this.roll=.62;this.blow=null;this.safe=Math.max(this.safe,SAFE);this.rest=REST;
        yaw??=threat?.well?yawTo(threat.well,this.cat):threat?(threat.yaw??this.face)+Math.PI/2:this.face+Math.PI;
        this.push={yaw,speed:7,left:.3,span:.3,dodge:true};this.emit('dodge',{yaw});
        if(!threat&&!ring){this.stamina--;return true;}
        // In the last moment: it costs nothing, time stretches, and the one who struck stumbles.
        this.perfects++;this.safe=Math.max(this.safe,.75);this.counter=3;this.gain(8);if(threat)threat.slipped=true;if(ring?.foot)this.boss.slipped=true;if(seated)this.boss.charge=8;
        this.emit('perfect');return true;
    }
    hurt(from=null){
        if(this.status!=='play')return false;
        if(this.safe>0||this.guard>0||this.act)return false;
        if(this.shield>0||this.decree>0){this.guard=.4;this.emit('ward');return false;}
        this.guard=1.35;this.life--;this.flawless=false;this.chain=0;this.blow=null;
        if(from)this.push={yaw:gap(from,this.cat)>.05?yawTo(from,this.cat):this.face+Math.PI,speed:8,left:.2};
        this.emit('hurt');
        if(this.life<=0)this.fail('cat');
        return true;
    }
    fail(why){this.status='lost';this.why=why;this.emit('lost',{why});}
    /** The one thing that can be done here with the use key. */
    get action(){
        if(this.status==='play'&&this.boss?.kind==='harvest')return this.boss.reach>=0?'mount':'';
        if(this.status==='play'&&this.boss?.kind==='gravity')return this.boss.state==='fallen'?'':this.boss.held?this.boss.open||this.enemies.length?'throw':'':this.boss.near()?'grab':'';
        if(this.status==='play'&&this.boss?.kind==='ascent')return this.boss.rest>0?'':'bubble';
        if(this.status!=='play'||!this.engaged||this.stage!=='cells'||this.install)return '';
        if(this.cell.held)return gap(this.cat,this.socket)<2.4?'plug':'';
        return !this.cell.thief&&gap(this.cat,this.cell)<1.9?'take':'';
    }
    use(){
        const {action}=this;
        if(action==='mount')return this.boss.mount();
        if(action==='grab'||action==='throw')return this.attack();
        if(action==='bubble')return this.boss.ward();
        if(action==='take'){this.cell.held=true;this.site=this.socket;this.emit('take');}
        else if(action==='plug'){
            this.cell.held=false;this.install=.01;this.emit('plug');
            this.plan({power:[[.4,'leech',1],[4,'leech',2],[8,'crawler',2]],thief:[[.4,'leech',2],[3.5,'drone',2],[7,'leech',2]],
                leeches:[[.3,'leech',2],[2.5,'sentinel',1],[5,'leech',3],[10,'leech',2]]}[this.twist]);
        }else return false;
        this.gain(4);return true;
    }

    // --- the alliance ---
    /** The one that a called friend goes for: whoever is most dangerous nearby. */
    aim(){
        const near=this.enemies.filter(e=>gap(e,this.cat)<15&&e.state!=='drop');
        return nearest(near.filter(e=>e.kind==='sentinel'),this.cat)??nearest(near,this.cat)??this.boss;
    }
    unavailable(id){
        if(this.status!=='play'||this.aloft||!Object.hasOwn(calls,id))return 'busy';
        if(this.step<granted[id])return 'locked';
        if(calls[id]>this.energy)return 'low';
        if(id==='medic'&&this.life>=LIFE)return 'full';
        if(['shield','recon','decree'].includes(id)&&this[id]>0)return 'busy';
        if(id==='artillery'&&!this.aim()||['dog','pounce'].includes(id)&&!this.enemies.some(e=>e.kind!=='core'&&e.state!=='drop'&&gap(e,this.cat)<15))return 'noTarget';
        if(id==='artillery'&&this.boss?.busy)return 'busy';
        return '';
    }
    call(id){
        const why=this.unavailable(id);
        if(why){this.emit('refused',{why});return false;}
        this.energy-=calls[id];this.emit('call',{id});
        if(id==='medic')this.life=Math.min(LIFE,this.life+3);
        if(id==='recon')this.recon=12;
        if(id==='shield')this.shield=10;
        if(id==='pounce')this.ambush();
        if(id==='dog')this.charge();
        if(id==='artillery'||id==='decree')this.boss?.assist();
        if(id==='artillery')if(this.boss&&this.boss.kind!=='colossus')this.emit('fire');else for(let i=0;i<4;i++)this.shell(.55+i*.22,i?1.7:0,i*2.1);
        if(id==='decree'){this.decree=8;this.volley=0;this.life=LIFE;}
        return true;
    }
    /** Three of them jump at whoever is closest. */
    ambush(){
        const list=[...this.enemies].filter(e=>e.kind!=='core'&&gap(e,this.cat)<15).sort((a,b)=>gap(a,this.cat)-gap(b,this.cat));
        if(list.length)for(let i=0;i<3;i++){
            const e=list[i%list.length];this.emit('leap',{x:e.x,z:e.z,i});
            if(e.kind==='sentinel'){e.state='open';e.t=2.4;}
            this.hit(e,2,{from:this.cat});
        }
    }
    /** The dog runs down one lane, and a shield does not help against a dog. */
    charge(){
        const target=this.aim();if(!target||target===this.boss)return;
        const yaw=yawTo(this.cat,target),from=ahead(this.cat,yaw,-3),to=ahead(this.cat,yaw,14);
        this.emit('charge',{from,to});
        for(const e of [...this.enemies])if(beside(e,this.cat,to)<2.3)this.hit(e,4,{from,heavy:true});
    }
    /** A round from the tank. It lands `left` seconds from now where the target is standing by then. */
    shell(left,off=0,a=0){this.strikes.push({...point(ahead(this.aim()??this.cat,a,off)),left,span:left,ours:true,r:2.6});this.emit('fire');}

    // --- time ---
    update(dt,cat,face=this.face,speed=0){
        if(dt<=0||this.status!=='play')return;
        this.cat=point(cat);if(!this.push)this.face=face;this.speed=speed;this.time+=dt;
        for(const k of ['safe','roll','cool','guard','counter','queued','rest','recon','shield','decree','aid','chainLeft'])this[k]=Math.max(0,this[k]-dt);
        if(this.push&&(this.push.left-=dt)<=0)this.push=null;
        if(this.blow&&(this.blow.left-=dt)<=0){const b=this.blow;this.blow=null;this.land(b);if(this.status!=='play')return;}
        if(this.stamina<STAMINA&&!this.rest){this.stamina=Math.min(STAMINA,this.stamina+REGEN*dt);if(this.stamina>=1)this.winded=false;}
        if(this.queued&&this.target)this.pounce();
        if(this.act&&(this.act.t+=dt)>=this.act.len)this.arrive();
        squad(this,dt);
        if(!this.engaged){if(this.places().some(p=>gap(this.cat,p)<11))this.engage();else return;}
        this.elapsed+=dt;
        for(const w of [...this.waves])if(w.at<=this.elapsed&&this.enemies.length<8){
            this.waves.splice(this.waves.indexOf(w),1);
            if(this.twist==='last'&&w.kind==='sentinel'){this.energy=100;this.emit('rally');}
            for(let i=0;i<w.n;i++)this.spawn(w.kind,this.front(),this.time*2.4+i*2.2+this.serial,w.kind==='leech'?5.5:5+i*.5);
        }
        this.fire(dt);if(this.status!=='play')return;
        this.support(dt);
        if(this.boss){const {boss}=this;boss.update(dt);if(this.status!=='play'||this.boss!==boss||!this.engaged)return;}
        // Not everybody at once: two may get ready to strike, and the others wait for their turn.
        this.ready=this.enemies.filter(e=>(e.state==='tell'||e.state==='strike')&&!this.squad.includes(e.at)).length;
        for(const e of [...this.enemies]){if(this.enemies.includes(e))this.behave(e,dt);if(this.status!=='play')return;}
        this.goalkeep(dt);
    }
    /** The end of a leap. */
    arrive(){
        const {e,power,counter}=this.act;this.act=null;this.cool=.18;this.chain=0;
        if(!this.enemies.includes(e))return;
        if(e.kind==='core'){this.emit('pounced',{x:e.x,z:e.z,kind:e.kind,counter});this.boss.climb();return;}
        if(counter)this.counter=0;this.emit('pounced',{x:e.x,z:e.z,kind:e.kind,counter});
        this.hit(e,power,{crit:true,heavy:true,counter,pounce:true,from:this.cat});
    }
    /** Where the King stands when he is not swinging anything. */
    kingPost(){const s=this.stage==='cells'?this.socket:this.layout.home,a=yawTo(s,this.layout.gate)+.9;return ahead(s,a,4.2);}
    places(){return this.stage==='evac'?this.families:[this.site];}
    /** Around whom they land. */
    front(){return this.stage==='evac'?this.families.some(f=>!f.free)?this.families.find(f=>!f.free):this.cat:this.site;}
    /** Where the arrow points. */
    get goal(){
        if(this.stage==='evac'){
            const held=this.families.filter(f=>!f.free&&!f.safe),left=this.families.filter(f=>f.free&&!f.safe),lost=nearest(left.filter(f=>gap(f,this.cat)>7),this.cat);
            return held.length?nearest(held,this.cat):lost??this.layout.gate;
        }
        if(this.boss)return this.boss.goal;
        return this.cell?.thief??this.site;
    }
    fire(dt){
        const evac=this.stage==='evac',walking=evac&&this.families.some(f=>f.free&&!f.safe);
        if((this.bomb-=dt)<=0){
            // On the second run the ship has seen the family, and shells the lawn between it and the gate.
            const heavy=this.twist==='barrage'&&walking,yaw=yawTo(this.cat,this.layout.gate),n=heavy?3:1;
            this.bomb=heavy?3.4:this.stage==='home'?9:11;
            for(let i=0;i<n;i++){
                const p=heavy?ahead(ahead(this.cat,yaw,2.4+i*2.2),yaw+Math.PI/2,(i%2?1:-1)*(1+this.random())):this.cat;
                this.strikes.push({...point(p),left:1.7+i*.35,span:1.7+i*.35,r:BLAST});
            }
            this.emit('whistle');
        }
        for(const s of [...this.strikes])if((s.left-=dt)<=0){
            this.strikes.splice(this.strikes.indexOf(s),1);
            if(s.foot){this.boss.land(s);if(this.status!=='play')return;continue;}
            this.emit('blast',{...point(s),ours:!!s.ours,r:s.r,rock:!!s.rock});
            if(s.gun>=0)this.boss.struck(s.gun);if(s.rock||s.arm)this.boss.landed(s);
            if(!s.ours){if(gap(s,this.cat)<s.r)this.hurt(s);if(this.status!=='play')return;}
            for(const e of [...this.enemies])if(gap(e,s)<s.r+.3&&e.kind!=='collector'&&!e.boss){if(s.ours&&e.kind==='sentinel'){e.state='open';e.t=2.6;}this.hit(e,s.ours?3:2,{from:s,heavy:true});}
        }
    }
    support(dt){
        // Cannons that work shoot at whatever flies, and then at everything else.
        if(this.cannons&&!this.aid&&!this.aloft&&(!this.boss||this.boss.kind==='colossus')){
            const near=this.enemies.filter(e=>!e.boss&&gap(e,this.cat)<16&&!['drop','flee','tell','strike'].includes(e.state)),e=near.find(e=>e.kind==='drone')??near[0];
            if(e){const n=this.step%this.cannons;this.aid=6.5/this.cannons;this.emit('flak',{n,x:e.x,z:e.z,high:high(e)});this.hit(e,1,{last:false,from:this.layout.guns[n]});}
            // Against that armour they only keep it busy.
            else if(this.boss){const n=Math.floor(this.time)%3;this.aid=1.7;this.emit('flak',{n,x:this.boss.x,z:this.boss.z,high:true,tall:true});}
        }
        if(this.decree>0&&(this.volley-=dt)<=0){
            this.volley=.85;const k=Math.round(this.decree/.85)%3;
            if(this.aim()){if(k===0)this.charge();else if(k===1)this.ambush();else if(this.aim()!==this.boss||this.boss.kind==='colossus')this.shell(.4);}
        }
        // A runner leaves a bandage nearby when it gets tight.
        if(this.aloft&&this.stage!=='archive')return;
        if(this.supply){if(gap(this.supply,this.cat)<1){this.life=Math.min(LIFE,this.life+1);this.supply=null;this.supplyIn=this.help.bread?7:15;this.emit('supply');}}
        else if(this.life<=(this.help.bread?4:3)&&(this.supplyIn-=dt)<=0){const p=point(ahead(this.cat,this.time*3,3.2));this.supply=this.boss?.floor?.(p)??p;this.emit('parcel');}
    }
    behave(e,dt){
        const def=FOES[e.kind],{cat}=this;e.hurt=Math.max(0,e.hurt-dt);e.cover=Math.max(0,e.cover-dt);e.cool-=dt;if(e.boss)return;
        // Nobody stands on top of the cat.
        const room=e.kind==='sentinel'?1.15:.95,close=gap(e,cat);
        if(close<room&&!high(e)&&!['drop','strike'].includes(e.state))walk(e,ahead(cat,close>.02?yawTo(cat,e):this.face,room),5*dt);
        if(e.state==='drop'){if((e.t-=dt)<=0){e.state='walk';this.emit('thud',point(e));}return;}
        if(['stun','open'].includes(e.state)){if((e.t-=dt)<=0){e.state=e.kind==='collector'?'pull':'walk';e.cool=Math.max(e.cool,.5);}return;}
        if(e.kind==='collector'){
            const f=e.family;f.lift+=dt/38;
            if(f.lift>=1)this.fail('taken');
            return;
        }
        if(e.thief){this.flee(e,dt);return;}
        const quarry=this.quarry(e),d=gap(e,quarry);
        if(e.kind==='leech'){
            if(e.state==='latch')return;
            this.turn(e,quarry,dt,8);
            if(d>1.15)walk(e,quarry,def.speed*dt);else{e.state='latch';this.emit('latch',point(e));}
            return;
        }
        if(e.state==='tell'){
            // The first part of the warning still follows the cat, the last part does not.
            if(e.t>def.tell*.45&&e.kind!=='sentinel')this.lock(e,quarry);
            if((e.t-=dt)<=0&&e.bluff){e.bluff=false;e.state='walk';e.cool=.25+this.random()*.3;this.emit('bluff',{x:e.x,z:e.z,id:e.id});return;}
            if(e.t<=0){e.state='strike';e.done=0;e.from=point(e);this.emit('lunge',{kind:e.kind,x:e.x,z:e.z,id:e.id});}
            return;
        }
        if(e.state==='strike'){this.strike(e,dt,quarry);return;}
        if(e.kind==='drone'){
            // It circles, and does not come any closer until it dives.
            const a=yawTo(quarry,e)+e.spin*.62*dt*(def.speed/4.4),r=clamp(d,3.4,4.8),p=ahead(quarry,a,r);
            walk(e,p,def.speed*dt*1.5);this.turn(e,quarry,dt,6);
        }else{
            this.turn(e,quarry,dt,e.kind==='sentinel'?1.7:9);
            const near=e.kind==='sentinel'?1.7:2.1;
            if(d>near){
                const p=ahead(e,e.kind==='sentinel'?yawTo(e,quarry):yawTo(e,quarry)+.5*Math.sin(this.time*2.3+e.id*2),1);walk(e,p,def.speed*dt);
                // They walk around each other.
                for(const o of this.enemies)if(o!==e&&o.kind!=='drone'&&o.kind!=='collector'){const g=gap(o,e);if(g<.95&&g>.01)walk(e,ahead(e,yawTo(o,e),1),(.95-g)*4*dt);}
            }
        }
        const reach=e.kind==='drone'?5.4:e.kind==='sentinel'?2.2:2.5;
        const mate=this.squad.includes(quarry);
        if(e.cool<=0&&d<reach&&(mate||this.ready<(this.step>6?3:2))&&!e.cover){
            e.state='tell';e.t=def.tell;e.at=quarry;this.lock(e,quarry);if(!mate)this.ready++;
            // From the cannons on they have learned to pretend.
            e.bluff=quarry===this.cat&&this.step>3&&e.kind!=='drone'&&this.random()<(e.kind==='sentinel' ? .22 : .2);this.emit('tell',{kind:e.kind,x:e.x,z:e.z,id:e.id});}
    }
    /** Whom it is after. */
    quarry(e){
        if(e.kind==='leech')return this.stage==='cells'?this.socket:this.site;
        if(this.stage==='evac'&&e.kind==='crawler'){
            const f=nearest(this.families.filter(f=>f.free&&!f.safe),e);
            if(f&&gap(f,e)<gap(this.cat,e)-1)return f;
        }
        // Somebody from the squad may be in its way.
        const g=e.kind!=='drone'&&rival(this,e);if(g)return g;
        // Every other one goes for the house, unless the cat is in its way.
        if(this.stage==='home'&&e.kind!=='drone'&&e.id%2&&gap(e,this.cat)>2.6)return this.layout.home;
        return this.cat;
    }
    turn(e,p,dt,rate){const d=bend(e.yaw,yawTo(e,p));e.yaw+=clamp(d,-rate*dt,rate*dt);}
    lock(e,p){
        e.yaw=yawTo(e,p);
        e.mark=e.kind==='sentinel'?ahead(e,e.yaw,1.5):ahead(e,e.yaw,e.kind==='drone'?DIVE:2.9);
    }
    strike(e,dt,quarry){
        const def=FOES[e.kind];e.done+=dt;
        if(e.kind==='sentinel'){
            if(e.done<FALL)return;
            const mate=catcher(this,e);
            if(mate){meet(this,mate,e);e.slipped=true;}
            else{
                this.emit('slam',point(e.mark));if(gap(e.mark,this.cat)<SLAM)this.hurt(e);
                for(const g of this.squad)if(gap(g,e.mark)<SLAM-.5)meet(this,g,e);
                this.bite(e.mark,SLAM,14);
            }
        }else{
            const span=e.kind==='drone'?PLUNGE:LEAP,u=Math.min(1,e.done/span),was=point(e);
            e.x=e.from.x+(e.mark.x-e.from.x)*u;e.z=e.from.z+(e.mark.z-e.from.z)*u;
            if(!e.struck&&beside(this.cat,was,e)<(e.kind==='drone'?.85:.75)){e.struck=true;this.hurt(e);}
            const mate=this.squad.includes(e.at)?e.at:null;if(mate&&!e.struck&&beside(mate,was,e)<.8){e.struck=true;if(meet(this,mate,e))e.slipped=true;}
            if(u<1)return;
            if(quarry!==this.cat)this.bite(e,1.6,e.kind==='drone'?6:5);
            // A drone that misses is stuck in the lawn.
            if(e.kind==='drone')this.emit('stuck',point(e));
        }
        e.struck=false;e.state='open';e.t=def.open+(e.slipped?1:0);e.slipped=false;e.cool=.8+this.random()*1.1;
    }
    /** Something other than the cat was hit. */
    bite(p,r,n){
        if(this.stage==='home'&&gap(p,this.layout.home)<r+1.4){this.integrity=Math.max(0,this.integrity-n);this.emit('damage');}
        for(const f of this.families)if(f.free&&!f.safe&&gap(p,f)<r){if(!f.shy)this.emit('scared');f.shy=1.6;}
    }
    /** The thief runs in circles, always away from the cat, and stops now and then to look around. */
    flee(e,dt){
        e.t-=dt;if(e.t<-1.15)e.t=2.6;
        if(e.t>0){
            const away=yawTo(this.cat,e),home=yawTo(e,this.layout.cells[1]),far=gap(e,this.layout.cells[1]);
            const want=far>7.5?home:gap(e,this.cat)<6?away+e.spin*(.35+far*.08):e.yaw+e.spin*.9*dt;
            e.yaw+=clamp(bend(e.yaw,want),-4.5*dt,4.5*dt);Object.assign(e,ahead(e,e.yaw,3.9*dt));
        }
        Object.assign(this.cell,point(e));
    }
    goalkeep(dt){
        const {cat}=this;
        if(this.stage==='evac'){
            // A family runs after the cat. It stops when a circle lies ahead, or when somebody frightens it.
            for(const [i,f] of this.families.entries()){
                if(!f.free||f.safe)continue;
                f.shy=Math.max(0,f.shy-dt);const d=gap(f,cat),home=gap(f,this.layout.gate);
                if(home<2.3){f.safe=true;this.gain(5);this.emit('safe',{n:f.n});continue;}
                const to=home<5?this.layout.gate:cat,step=ahead(f,yawTo(f,to),.8);
                f.wait=!!f.shy||d>10||this.strikes.some(s=>!s.ours&&gap(step,s)<s.r+.35&&gap(f,s)>s.r);
                f.moving=!f.wait&&(to!==cat||d>1.3+i%2*.8);
                if(f.moving){f.yaw=yawTo(f,to);walk(f,to,dt*Math.min(3.9,2.4+d*.35)*(this.help.signs?1.25:1));}
            }
            if(this.families.every(f=>f.safe))this.finish();
        }else if(this.stage==='cells'){
            if(this.cell.held)Object.assign(this.cell,cat);
            if(this.install){
                this.drained=this.enemies.some(e=>e.state==='latch');
                if(this.drained)this.install=Math.max(.01,this.install-dt*.35);
                else if(gap(cat,this.socket)<9)this.install+=dt;
                if(this.install>=this.installs){this.emit('online',{n:this.step-3});this.finish();}
            }
        }else if(this.stage==='home'){
            const leeches=this.enemies.filter(e=>e.state==='latch').length;this.drained=leeches>0;
            this.integrity=Math.max(0,this.integrity-leeches*2.2*dt);
            if(this.integrity<=0)this.fail('home');
            else if(!this.waves.length&&!this.enemies.length)this.finish();
        }
    }
}
/** Out of reach for somebody who stays on the ground. The cat jumps. */
export const high=e=>e.kind==='collector'||e.kind==='drone'&&['walk','tell','stun'].includes(e.state);
