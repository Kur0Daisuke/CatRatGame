export const BUY_IN=1000;
export const games=['Find the Cheese','Blackjack','Texas Hold’em'];
export const minimum=[1,1,1];
export const shellLevels=[
    {name:'Easy',cups:3,steps:8,ms:470,payout:1.5},
    {name:'Normal',cups:4,steps:11,ms:375,payout:2},
    {name:'Hard',cups:5,steps:14,ms:310,payout:3},
    {name:'Expert',cups:6,steps:18,ms:255,payout:4}
];
export function shufflePlan(level,random=Math.random){
    const {cups,steps}=shellLevels[level];
    const slots=Array.from({length:cups},(_,i)=>i);
    const cheese=Math.floor(random()*cups),moves=[];
    for(let i=0;i<steps;i++){
        const a=Math.floor(random()*cups),b=(a+1+Math.floor(random()*(cups-1)))%cups;
        moves.push([slots[a],slots[b]]);
        [slots[a],slots[b]]=[slots[b],slots[a]];
    }
    return {cheese,moves,slots};
}

export const ranks='23456789TJQKA',suits='♠♥♦♣';
export function deck(random=Math.random){
    const cards=Array.from({length:52},(_,i)=>ranks[i%13]+suits[Math.floor(i/13)]);
    for(let i=51;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [cards[i],cards[j]]=[cards[j],cards[i]];
    }
    return cards;
}
const rank=c=>ranks.indexOf(c[0])+2;
export function total(cards){
    let sum=0,aces=0;
    for(const c of cards){
        if(rank(c)===14){aces++;sum+=11;}
        else sum+=Math.min(10,rank(c));
    }
    while(sum>21 && aces-->0)sum-=10;
    return sum;
}

// A round owns the uncommitted balance. Only settle once, after every split hand.
export class Blackjack {
    constructor(balance,bet,cards=deck()){
        if(!Number.isInteger(bet)||bet<1||bet>balance)throw Error('Invalid bet');
        this.balance=balance-bet;
        this.cards=cards;
        this.dealer=cards.splice(0,2);
        this.hands=[{cards:cards.splice(0,2),bet}];
        this.index=0;
        if(total(this.dealer)===21||total(this.hand.cards)===21)this.settle();
    }
    get hand(){return this.hands[this.index];}
    get actions(){
        if(this.done)return [];
        const {cards,bet}=this.hand;
        const options=['Hit','Stand'];
        if(cards.length===2 && this.balance>=bet){
            options.push('Double');
            if(this.hands.length===1 && rank(cards[0])===rank(cards[1]))options.push('Split');
        }
        return options;
    }
    play(action){
        if(!this.actions.includes(action))return;
        const h=this.hand;
        if(action==='Split'){
            this.balance-=h.bet;
            this.hands.push({bet:h.bet,cards:[h.cards.pop(),this.cards.shift()]});
            h.cards.push(this.cards.shift());
            if(rank(h.cards[0])===14)return this.settle();
        }else{
            if(action==='Double'){this.balance-=h.bet;h.bet*=2;}
            if(action!=='Stand')h.cards.push(this.cards.shift());
            if(action!=='Hit')this.index++;
        }
        while(this.hand && total(this.hand.cards)>=21)this.index++;
        if(!this.hand)this.settle();
    }
    settle(){
        if(this.done)return;
        this.done=true;
        const natural=this.hands.length===1 && this.hands[0].cards.length===2 && total(this.hands[0].cards)===21;
        const dealerNatural=this.dealer.length===2 && total(this.dealer)===21;
        if(!natural && this.hands.some(h=>total(h.cards)<=21)){
            while(total(this.dealer)<17)this.dealer.push(this.cards.shift());
        }
        const d=total(this.dealer);
        for(const h of this.hands){
            const t=total(h.cards);
            const factor=natural?(dealerNatural?1:2.5):t>21||dealerNatural?0:d>21||t>d?2:t===d?1:0;
            h.result=natural&&!dealerNatural?'Blackjack':t>21?'Bust':factor===2?'Won':factor?'Push':'Lost';
            this.balance+=Math.floor(h.bet*factor);
        }
    }
}

export const handNames=['High card','Pair','Two pair','Three of a kind','Straight','Flush','Full house','Four of a kind','Straight flush'];
// Compare five-card hands by category, grouped ranks and then kickers.
function five(cards){
    const counts=new Map();
    for(const c of cards)counts.set(rank(c),(counts.get(rank(c))||0)+1);
    const r=[...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a)||b-a);
    const flush=cards.every(c=>c[1]===cards[0][1]);
    const straight=r.length===5 && (r[0]-r[4]===4?r[0]:r[0]===14&&r[1]===5?5:0);
    const n=counts.get(r[0]),m=counts.get(r[1]);
    const category=straight&&flush?8:n===4?7:n===3&&m===2?6:flush?5:straight?4:n===3?3:n===2&&m===2?2:n===2?1:0;
    let score=category;
    for(let i=0;i<5;i++)score=score*15+(straight?(i?0:straight):r[i]||0);
    return score;
}
export function pokerRank(cards){
    let score=-1;
    for(let a=0;a<cards.length-4;a++)
    for(let b=a+1;b<cards.length-3;b++)
    for(let c=b+1;c<cards.length-2;c++)
    for(let d=c+1;d<cards.length-1;d++)
    for(let e=d+1;e<cards.length;e++)
        score=Math.max(score,five([cards[a],cards[b],cards[c],cards[d],cards[e]]));
    return {score,name:handNames[Math.floor(score/15**5)]};
}

// A rat's body follows its cards: proud with two pair or better, nervous without. The better the player, the better the mask.
const honesty=[0,.92,.78,.62];
export function readTell(i,strong,random=Math.random){
    const roll=random();
    if(roll<honesty[i])return strong?'proud':'nervous';
    return roll<honesty[i]+(1-honesty[i])*.55?'':strong?'nervous':'proud';
}
export const streets=['Pre-flop','Flop','Turn','River'];
// Ante game with equal effective stacks, so there are no side pots. The cat may raise by any amount.
// Rats never raise the price past a third of the cat's chips: only the cat can bet the whole purse.
export class Poker {
    constructor(balance,bet,random=Math.random){
        if(!Number.isInteger(bet)||bet<1||bet>balance)throw Error('Invalid ante');
        this.random=random;
        this.bet=bet;
        this.limit=balance;
        this.cards=deck(random);
        this.board=[];
        this.seats=['You','Nib • Rookie','Pip • Scout','Fang • Pouncer'].map(name=>({
            name,cards:this.cards.splice(0,2),paid:bet,action:'Ante',folded:false
        }));
        this.street=0;
        this.price=bet;
        this.raises=0;
        this.pending=[1,2,3,0];
        this.log=[];
        this.advance();
    }
    /** One hard look per hand. The rat cannot hide what it holds. */
    stare(i){
        const s=this.seats[i];
        if(this.done||this.stared||s.folded)return '';
        this.stared=true;s.known=true;
        return s.tell=s.strong?'proud':'nervous';
    }
    /** One hiss per hand. Rats without a hand to hold may drop out. */
    hiss(){
        if(this.done||this.hissed)return [];
        this.hissed=true;
        const scared=[1,2,3].filter(i=>!this.seats[i].folded && !this.seats[i].strong && this.random()<.62-i*.08);
        for(const i of scared)this.act(i,'Fold');
        this.pending=this.pending.filter(i=>!scared.includes(i));
        const live=this.seats.filter(s=>!s.folded);
        if(live.length===1)this.finish(live);
        return scared;
    }
    get balance(){return this.limit-this.seats[0].paid+(this.winnings||0);}
    get pot(){return this.seats.reduce((n,s)=>n+s.paid,0);}
    get raise(){return this.raises<5?Math.min(this.limit-this.price,this.bet*(this.street>=2?2:1)):0;}
    get call(){return this.price-this.seats[0].paid;}
    get actions(){return this.done?[]:[this.call?'Call':'Check',...(this.raise?['Raise']:[]),'Fold',...(this.raise?['AllIn']:[])];}
    get room(){return this.limit-this.price;}
    get ceiling(){return Math.max(this.bet*2,Math.floor(this.limit*.35));}
    play(action,amount){
        if(!this.actions.includes(action))return;
        if(action==='AllIn')this.act(0,'Raise',this.room);
        else this.act(0,action,amount);
        this.advance();
    }
    act(i,action,amount=this.raise){
        const s=this.seats[i];
        s.action=action;
        const entry={i,action,street:this.street,paid:s.paid};
        this.log.push(entry);
        if(action==='Fold'){s.folded=true;return;}
        if(action==='Raise'){
            this.price+=Math.max(1,Math.min(this.room,Math.floor(amount)||this.raise));
            this.raises++;
            this.pending=[1,2,3].map(k=>(k+i)%4).filter(k=>!this.seats[k].folded);
        }
        entry.paid=s.paid=this.price;
        if(action==='Raise' && this.price===this.limit)entry.all=true;
    }
    advance(){
        for(;;){
            const live=this.seats.filter(s=>!s.folded);
            if(this.seats[0].folded||live.length===1)return this.finish(live);
            if(!this.pending.length){
                if(this.street===3)return this.finish(live);
                this.board.push(...this.cards.splice(0,this.street===0?3:1));
                this.street++;this.raises=0;
                this.pending=[1,2,3,0].filter(i=>!this.seats[i].folded);
            }
            const i=this.pending.shift();
            if(this.price===this.limit && this.seats[i].paid===this.limit)continue;
            if(i===0)return;
            const s=this.seats[i];
            const strength=this.board.length?Math.floor(pokerRank([...s.cards,...this.board]).score/15**5):
                rank(s.cards[0])===rank(s.cards[1])?2:Math.max(...s.cards.map(rank))>=12?1:0;
            const roll=this.random(), facing=s.paid<this.price;
            const push=[0,.03,.04,.22][i]+strength*.13;
            // The steeper the price, the better the hand has to be.
            const steep=Math.max(0,this.price-s.paid-this.bet*2)/this.limit;
            const fold=[0,.13,.5,.3][i]-strength*.19+steep*(strength?.25:.75);
            const by=this.raise*(1+Math.floor(this.random()*(strength>1?3:2)));
            const bold=this.raise && this.raises<2 && this.price+by<=this.ceiling;
            this.act(i,bold && roll<push?'Raise':facing&&roll>1-fold?'Fold':facing?'Call':'Check',by);
            s.strong=strength>=2;this.log.at(-1).tell=s.tell=readTell(i,s.strong,this.random);
        }
    }
    /** After the cat folds, the rest of the board shows what would have happened. No chips move. */
    runOut(){
        this.board.push(...this.cards.splice(0,5-this.board.length));
        for(const s of this.seats)s.rank=pokerRank([...s.cards,...this.board]);
    }
    finish(live){
        this.done=true;
        if(this.seats[0].folded){this.result='You folded';return;}
        if(live.length>1){
            for(const s of live)s.rank=pokerRank([...s.cards,...this.board]);
            const best=Math.max(...live.map(s=>s.rank.score));
            live=live.filter(s=>s.rank.score===best);
        }
        this.winnings=live.includes(this.seats[0])?Math.ceil(this.pot/live.length):0;
        this.result=live.map(s=>s.name.split(' •')[0]).join(' & ')+(live.length>1?' split the pot':' won the pot');
    }
}

// --- slot machines -------------------------------------------------------
/** The picture strip on every reel, and how often each stop comes up. */
export const REEL=['crown','fish','yarn','cheese','fish','bell','yarn','paw'];
const weights=[1,7,5,4,7,2,5,2], hotWeights=[1,7,5,7,7,2,5,2];
export const slotPays={fish:3,yarn:9,cheese:30,bell:100,paw:150,crown:500};
export function slotWin(stops){
    const shown=stops.map(i=>REEL[i]);
    if(shown.every(s=>s===shown[0]))return slotPays[shown[0]];
    // Two cheeses still make a snack, and two balls of yarn pay the spin back.
    const pair=id=>shown.filter(s=>s===id).length===2;
    return pair('cheese')?4:pair('yarn')?1:0;
}
export function spinSlot(hot=false,random=Math.random){
    const list=hot?hotWeights:weights,sum=list.reduce((a,b)=>a+b,0);
    return [0,1,2].map(()=>{
        let roll=random()*sum;
        const i=list.findIndex(w=>(roll-=w)<0);
        return i<0?1:i;
    });
}
/** Average return for one chip, over every possible stop. */
export function slotReturn(hot=false){
    const list=hot?hotWeights:weights,sum=list.reduce((a,b)=>a+b,0);
    let back=0;
    for(let a=0;a<8;a++)for(let b=0;b<8;b++)for(let c=0;c<8;c++)back+=slotWin([a,b,c])*list[a]*list[b]*list[c]/sum**3;
    return back;
}

// --- the visit -------------------------------------------------------------
export const DARES={cups:3,hard:1,swat:1,exact:1,double:1,showdown:1,hiss:1,triple:1,paw:1,band:1,beatRat:2};
export const DARE_PRIZE=150,DON_STAKE=1000,DON_CHIPS=3000,HOUSE_GIFT=1000,SNAP_STAKE=100,SNAP_PAYS=1.9,LOAN=300,DEBT=400,FINE=150;
/** Security, favours, debts and dares of one evening. No scene, so it can be tested. */
export class Visit {
    constructor(random=Math.random){
        this.random=random;
        this.heat=0;this.calm=0;this.debt=0;
        this.slow=0;this.sober=0;this.insured=false;this.alert=0;
        this.hot=Math.floor(random()*4);this.hotSpins=14;
        this.knows=new Set();this.met=new Set();this.swiped=new Set();
        const pool=Object.keys(DARES);
        this.dares=Array.from({length:3},()=>{const id=pool.splice(Math.floor(random()*pool.length),1)[0];return {id,need:DARES[id],have:0};});
    }
    /** Counts toward the dares. Returns the ones finished by it. */
    note(id){
        const done=[];
        for(const d of this.dares)if(d.id===id && d.have<d.need && ++d.have===d.need)done.push(d);
        return done;
    }
    get swept(){return this.dares.every(d=>d.have>=d.need);}
    /** True when the bouncer has seen enough. */
    suspicion(n=1){
        this.calm=0;this.heat=Math.min(3,this.heat+n);
        return this.heat>=3;
    }
    /** Three quiet rounds make security look elsewhere. */
    behaved(){if(this.heat && ++this.calm>=3){this.calm=0;this.heat--;}}
    fine(cash){this.heat=0;return Math.min(cash,FINE);}
    /** A round for the house buys back half of the next loss. */
    refund(loss){if(!this.insured||loss<=0)return 0;this.insured=false;return Math.floor(loss/2);}
    owed(cash){return Math.min(cash,this.debt);}
}

/** When the cup dealer tries something: the swap during which the cheese hops, and where to. */
export function plotCheat(plan,level,chance,random=Math.random){
    if(random()>=chance)return null;
    const at=2+Math.floor(random()*(plan.moves.length-3));
    let to=Math.floor(random()*(shellLevels[level].cups-1));
    if(to>=plan.cheese)to++;
    return {at,to};
}
/** Honest advice at the blackjack table, from the usual chart in short form. */
export function advise(round){
    const {cards}=round.hand,t=total(cards),up=Math.min(11,total([round.dealer[0]]));
    const soft=t!==cards.reduce((n,c)=>n+(c[0]==='A'?1:Math.min(10,rank(c))),0);
    const can=a=>round.actions.includes(a);
    if(can('Split') && (cards[0][0]==='A'||cards[0][0]==='8'))return 'Split';
    if(can('Double') && !soft && (t===11||(t===10 && up<10)))return 'Double';
    if(soft)return t>=19||(t===18 && up<9)?'Stand':'Hit';
    return t>=17||(t>=13 && up<7)||(t===12 && up>3 && up<7)?'Stand':'Hit';
}

/** What one visit leaves for the next. Chips in the safe cannot be bet, and nobody starts with less than the house gives, safe included. */
export const openPurse=saved=>{
    const whole=n=>Number.isFinite(+n) && +n>0?Math.floor(+n):0;
    const chips=whole(saved?.chips),safe=whole(saved?.safe),gift=Math.max(0,HOUSE_GIFT-chips-safe);
    return {chips:chips+gift,safe,gift};
};
/** The most one round can cost, so that a full purse cannot simply be doubled. For poker it counts for the whole hand. */
export const LIMITS={cups:200,blackjack:500,poker:1000,ante:100,slot:100,side:100,don:5000};
/** Six traps, one with a live spring. The cat goes first and may have the table spun again once. */
export class Snap{
    constructor(random=Math.random){this.random=random;this.spun=false;this.load();}
    load(){this.left=6;this.live=Math.floor(this.random()*6);}
    spin(){
        if(this.spun||this.bitten)return false;
        this.spun=true;this.load();
        return true;
    }
    /** True when this trap bites. */
    pull(){
        this.left--;
        return this.bitten=this.live--===0;
    }
}
/** Slick's suitcase. Nobody asks where it comes from. */
export const GOODS=[
    {kind:'hat',id:'propeller',price:5000},{kind:'coat',id:'tuxedo',price:12000},
    {kind:'hat',id:'fedora',price:15000},{kind:'coat',id:'tiger',price:25000},
    {kind:'hat',id:'crown',price:50000},{kind:'coat',id:'gold',price:100000}
];
