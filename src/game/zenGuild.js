export const RANKS=[0, 250, 750, 1500, 3000, 5000, 8000, 12000, 18000, 25000];
/** What every rank brings, in the order of the tags. `show` names three real notices of the new kind for the sneak peek. */
export const REWARDS=[
    {kind:'letters',show:['catch','run','scout']},
    {kind:'slot'},
    {kind:'letters',show:['nap','burrow','ritual']},
    {kind:'hat',id:'collar'},
    {kind:'letters',show:['wheel','ghost','dawn']},
    {kind:'coat',id:'moonstone'},
    {kind:'letters',show:['ufo','rooms','nuggets']},
    {kind:'plate'},
    {kind:'lights'},
    {kind:'hat',id:'royal'}
];
export const ROOMS=['heist','casino','fight','lab','ratshot','race'];
/** Every adventure leaves something in the yard. The race asks for a whole cup. */
const keepsake=data=>data.room!=='race'||data.cup===true;
export const ROTATION=900;
export const JOBS=[
    ['catch',10,300,50,'farmer',0],
    ['run',250,150,25,'elder',0],
    ['tree',5,200,30,'portal',0],
    ['night',5,350,50,'farmer',0],
    ['qte',5,250,40,'elder',0],
    ['scout',3,400,60,'rat',0],
    ['pouncer',3,450,65,'farmer',0],
    ['dodge',5,600,90,'elder',1],
    ['sneak',5,500,75,'elder',1],
    ['safe',15,700,100,'portal',1],
    ['nap',8,650,90,'rat',1],
    ['perfect',5,750,100,'elder',1],
    ['ritual',1,800,100,'portal',1],
    ['burrow',1,850,110,'anon',1],
    ['gold',1,1200,150,'farmer',2],
    ['wheel',1,1500,180,'anon',2],
    ['profit',1,1200,150,'dealer',2],
    ['ghost',1,1500,200,'rat',2],
    ['fight',1,1000,125,'elder',2],
    ['dawn',1,1300,175,'portal',2],
    ['ufo',1,3000,250,'portal',3],
    ['untouched',50,2500,250,'elder',3],
    ['nuggets',3,3000,250,'dealer',3],
    ['rooms',5,4000,250,'anon',3],
    ['legend',200,3500,250,'farmer',3]
].map(([id,goal,marks,rep,by,tier])=>({id,goal,marks,rep,by,tier,kind:id}));
/** Three notices in a row from one sender. `kind` is the ordinary contract that is counted, and the last one pays a souvenir. */
export const CHAINS={boot:3,cake:3};
JOBS.push(...[
    ['boot1',15,500,60,'farmer',0,'catch'],
    ['boot2',400,700,80,'farmer',0,'run'],
    ['boot3',2,1200,150,'farmer',0,'pouncer'],
    ['cake1',3,600,70,'rat',1,'tree'],
    ['cake2',3,800,90,'rat',1,'sneak'],
    ['cake3',1,1500,180,'rat',1,'burrow']
].map(([id,goal,marks,rep,by,tier,kind])=>({id,goal,marks,rep,by,tier,kind,chain:id.slice(0,-1),step:Number(id.at(-1))-1})));
export const job=id=>JOBS.find(j=>j.id===id);
export function rankOf(rep){
    let rank=1;
    while(rank<RANKS.length&&rep>=RANKS[rank])rank++;
    return rank;
}
const catchRep=data=>data.golden?25:({dumb:1,scout:2,pouncer:3}[data.kind]||1);
const nonnegative=n=>Number.isFinite(n)&&n>=0?n:0;
const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;

/** `award(marks)` pays into the bank, `gift(id)` puts a souvenir in the yard and `news(id)` tells the home what is new. */
export function createGuild(saved,save,{award,gift,news},random=Math.random){
    const state={
        rep:count(saved?.rep),claimed:count(saved?.claimed),remaining:Math.min(ROTATION,nonnegative(saved?.remaining)||ROTATION),
        rerolled:saved?.rerolled===true,active:[],offers:[],chains:{}
    };
    for(const id of Object.keys(CHAINS))state.chains[id]=Math.min(CHAINS[id],count(saved?.chains?.[id]));
    const rank=()=>rankOf(state.rep);
    const slots=()=>rank()>=5?3:rank()>=2?2:1;
    const tier=()=>rank()>=7?3:rank()>=5?2:rank()>=3?1:0;
    const available=id=>{const j=job(id);return j?.tier<=tier()&&!state.active.some(a=>a.id===id)&&(!j.chain||state.chains[j.chain]===j.step);};
    for(const a of Array.isArray(saved?.active)?saved.active:[]){
        if(!available(a?.id)||state.active.length>=slots())continue;
        const seen=Array.isArray(a.seen)?[...new Set(a.seen.filter(x=>typeof x==='string'&&(job(a.id).kind==='tree'||ROOMS.includes(x))))].slice(0,5):[];
        state.active.push({id:a.id,n:['tree','rooms'].includes(job(a.id).kind)?seen.length:Math.min(job(a.id).kind==='run'?nonnegative(a.n):count(a.n),job(a.id).goal),seen});
    }
    if(Array.isArray(saved?.offers))state.offers=[...new Set(saved.offers.filter(available))].slice(0,3);
    function fill(exclude=[]){
        while(state.offers.length<3){
            const pool=JOBS.filter(j=>available(j.id)&&!state.offers.includes(j.id));
            const fresh=pool.filter(j=>!exclude.includes(j.id));
            const choices=fresh.length?fresh:pool;
            state.offers.push(choices[Math.floor(random()*choices.length)].id);
        }
    }
    fill();
    function rotate(){
        const old=state.offers;
        state.offers=[];fill(old);
    }
    let running=false,dark=null,nightWatch=false,dirty=false,elapsed=0;
    const changes=new Set();
    function gain(points){
        const before=rank();
        state.rep+=points;
        if(rank()!==before){changes.add('rank');news('rank');}
        dirty=true;
    }
    function commit(){if(dirty){save();dirty=false;}}
    function advance(kind,amount=1,key){
        for(const a of state.active)if(job(a.id).kind===kind)push(a,amount,key);
    }
    function push(a,amount,key){
        const {id}=a;
        if(a.n===job(id).goal)return;
        if(key!==undefined){
            if(a.seen.includes(key))return;
            a.seen.push(key);
        }
        const n=amount?Math.min(job(id).goal,a.n+amount):0;
        if(a.n!==n){
            if(Math.floor(a.n)!==Math.floor(n))changes.add(id);
            a.n=n;dirty=true;
        }
    }
    function event(type,data={}){
        if(!running)return;
        switch(type){
            case 'catch':
                gain(catchRep(data));
                for(const id of ['catch','safe','untouched','legend'])advance(id);
                if(data.kind==='scout'||data.kind==='pouncer')advance(data.kind);
                if(data.golden){advance('gold');advance('nuggets');}
                if(data.sneak)advance('sneak');
                if(data.night)advance('night');
                if(data.nap)advance('nap');
                break;
            case 'qte':
                if(data.success)advance('qte');
                if(data.success&&data.perfect){gain(2);advance('perfect');}
                else advance('perfect',0);
                break;
            case 'damage':
                nightWatch=false;advance('safe',0);advance('untouched',0);break;
            case 'tree':advance('tree',1,data.key);break;
            case 'dodge':case 'fight':advance(type);break;
            case 'ritual':gain(15);advance(type);break;
            case 'ufo':gain(100);advance(type);break;
            case 'win':
                if(!ROOMS.includes(data.room)||(data.room==='casino'&&!(data.profit>0)))return;
                gain(30);if(keepsake(data))gift(data.room);advance('burrow');advance('rooms',1,data.room);
                if(data.room==='heist'){
                    if(data.bank===4)advance('wheel');
                    if(data.alarm===0)advance('ghost');
                }
                if(data.room==='casino'&&data.profit>=1000)advance('profit');
                if(data.room==='fight')advance('fight');
                break;
        }
        commit();
    }
    /** Hunts and minigames outside Zen. They build the name and fill the yard, but contracts wait for Zen. */
    function outside(type,data={}){
        if(running)return;
        if(type==='catch')gain(catchRep(data));
        else if(type==='clear')gain(20);
        else if(type==='win'&&ROOMS.includes(data.room)&&(data.room!=='casino'||data.profit>0)){gain(30);if(keepsake(data))gift(data.room);}
        commit();
    }
    return {
        outside,
        state,changes,rank,slots,event,commit,
        begin(){running=true;dark=null;nightWatch=false;save();},
        finish(){running=false;changes.clear();commit();},
        tick(dt,isDark,distance){
            if(!running)return;
            if(dark!==null&&dark!==isDark){
                if(!isDark&&nightWatch)advance('dawn');
                nightWatch=isDark&&state.active.some(a=>a.id==='dawn');
            }
            dark=isDark;
            if(distance>0)advance('run',distance);
            state.remaining-=dt;elapsed+=dt;dirty=true;
            if(state.remaining<=0){rotate();state.rerolled=false;state.remaining=ROTATION;changes.add('rotation');commit();}
            if(elapsed>=10){elapsed=0;commit();}
        },
        accept(id){
            if(!running||state.active.length>=slots()||!state.offers.includes(id))return false;
            state.active.push({id,n:0,seen:[]});state.offers.splice(state.offers.indexOf(id),1);
            fill();save();return true;
        },
        reroll(){
            if(!running||state.rerolled)return false;
            state.rerolled=true;rotate();save();return true;
        },
        resolve(id,claim){
            const a=state.active.find(x=>x.id===id);
            // A finished contract can be claimed at home too.
            if(!(running||claim)||!a||claim!==(a.n===job(id).goal))return false;
            if(claim){
                const j=job(id);
                award(j.marks);gain(j.rep);state.claimed++;
                if(j.chain){
                    state.chains[j.chain]=j.step+1;
                    if(j.step+1===CHAINS[j.chain])gift(j.chain);
                    // The next letter arrives at once.
                    else if(available(j.chain+(j.step+2)))state.offers[0]=j.chain+(j.step+2);
                }
            }
            if(id==='dawn')nightWatch=false;
            state.active.splice(state.active.indexOf(a),1);
            changes.delete(id);save();return true;
        }
    };
}
