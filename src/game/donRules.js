import {deck,pokerRank,ranks,total} from './casinoRules.js';

// The Don's three games. No scene in here, so all of it can be tested.
// Both sides sit down with the same stack and play until one of them has it all.
export const DON_GAMES=['blackjack','indian','holdem'];
export const DON_INVITE=10000,DON_MIN=1000;
const value=c=>ranks.indexOf(c[0])+2;

/** One of the three, but never the same one twice in a row. */
export function pickDon(last,random=Math.random){
    const pool=DON_GAMES.filter(g=>g!==last);
    return pool[Math.floor(random()*pool.length)];
}

/** Two stacks, a pot, the Don's patience and how far the night has gone. */
export class DonMatch{
    constructor(stake,random=Math.random){
        if(!Number.isInteger(stake)||stake<1)throw Error('Invalid stake');
        this.random=random;this.stake=stake;
        this.mine=this.his=stake;this.pot=0;
        this.hand=0;this.phase=0;this.heat=0;this.calm=0;
        this.used=new Set();this.dirty=false;this.wary=false;this.angry=false;
    }
    get over(){return !this.pot && (this.mine<1||this.his<1);}
    get won(){return this.over && this.his<1;}
    /** What a hand costs at least. It grows with the night, and after the ninth hand it grows fast. */
    get minimum(){
        const late=Math.max(0,this.hand-9);
        const n=Math.round(this.stake*[.08,.15,.25][this.phase]*(this.wary?1.5:1)*2**late);
        return Math.max(1,Math.min(n,this.mine,this.his));
    }
    /** Starts a hand. True when a new phase begins: the prices rise and every trick is fresh again. */
    begin(){
        this.hand++;this.dirty=false;
        const low=Math.min(this.mine,this.his)/this.stake;
        const phase=Math.max(this.phase,this.hand>7||low<=.35?2:this.hand>3||low<=.7?1:0);
        const rose=phase>this.phase;
        this.phase=phase;
        if(rose)this.used.clear();
        return rose;
    }
    pay(side,n){n=Math.min(n,this[side]);this[side]-=n;this.pot+=n;return n;}
    /** The pot goes to 'mine' or 'his', or back to both. */
    award(side){
        if(side)this[side]+=this.pot;
        else{const half=Math.floor(this.pot/2);this.mine+=half;this.his+=this.pot-half;}
        this.pot=0;
        // Two honest hands and he looks away again.
        if(!this.dirty && this.heat && ++this.calm>=2){this.calm=0;this.heat--;}
    }
    /** The chance that he notices, from 0 to 1. */
    risk(extra=0){return Math.min(.8,.16+.17*this.heat+.05*this.phase+extra);}
    /** Every trick works once per phase. A third strike and his guards search the cat. */
    cheat(id,extra=0){
        if(this.used.has(id))return null;
        const caught=this.random()<this.risk(extra);
        this.used.add(id);this.dirty=true;this.calm=0;
        let fee=0,searched=false;
        if(caught){
            this.angry=true;
            if(++this.heat>=3){
                searched=true;this.heat=0;
                fee=Math.min(this.mine,Math.ceil(this.stake*.25));
                this.mine-=fee;this.his+=fee;
            }
        }
        return {caught,searched,fee};
    }
}

/** Twenty-one with one deck that stays on the table, so counting it pays. */
export class DonBlackjack{
    constructor(match){this.match=match;this.shoe=deck(match.random);this.done=true;}
    get minimum(){return this.match.minimum;}
    get maximum(){return Math.min(this.match.mine,this.match.his);}
    /** How the rest of the shoe looks to a cat that counts. */
    get count(){
        const high=this.shoe.filter(c=>'TJQKA'.includes(c[0])).length/this.shoe.length;
        return high>.43?'rich':high<.34?'poor':'even';
    }
    fresh(){this.shoe=deck(this.match.random);}
    deal(bet){
        const m=this.match,r=m.random,events=[];
        bet=Math.max(this.minimum,Math.min(this.maximum,Math.floor(bet)||0));
        if(this.shoe.length<16){this.fresh();events.push('fresh');}
        // His answers to a cat that knows too much.
        else if(m.angry||(m.phase && r()<.1+.08*m.phase+.1*m.heat)){
            const aces=this.shoe.filter(c=>c[0]==='A');
            if(aces.length>1 && r()<.5){let n=2;this.shoe=this.shoe.filter(c=>c[0]!=='A'||n--<=0);events.push('burn');}
            else{this.fresh();events.push('shuffle');}
        }
        m.angry=m.wary=false;
        this.bet=bet;this.peeked=[];this.done=false;this.result='';this.doubled=false;
        m.pay('mine',bet);m.pay('his',bet);
        this.cards=[this.shoe.shift(),this.shoe.shift()];
        this.dealer=[this.shoe.shift(),this.shoe.shift()];
        const natural=total(this.cards)===21;
        if(!natural && m.phase && this.maximum>=bet && r()<.14+.1*m.phase){this.raise();events.push('press');}
        if(natural)this.finish();
        return events;
    }
    raise(){this.match.pay('mine',this.bet);this.match.pay('his',this.bet);this.bet*=2;}
    get actions(){return this.done?[]:['Hit','Stand',...(this.cards.length===2 && !this.doubled && this.maximum>=this.bet?['Double']:[])];}
    play(action){
        if(!this.actions.includes(action))return;
        if(action==='Double'){this.doubled=true;this.raise();}
        if(action!=='Stand')this.cards.push(this.shoe.shift());
        this.peeked.shift();
        if(action!=='Hit'||total(this.cards)>=21)this.finish();
    }
    /** The next two cards of the shoe. */
    peek(){const c=this.match.cheat('peek');if(c && !c.caught)this.peeked=this.shoe.slice(0,2);return c;}
    /** The last card goes up a sleeve and another one comes out. */
    sleeve(){
        const c=this.match.cheat('sleeve',.06);
        if(c && !c.caught){this.gone=this.cards.pop();this.cards.push(this.shoe.shift());this.peeked=[];if(total(this.cards)===21)this.finish();}
        return c;
    }
    finish(){
        if(this.done)return;
        this.done=true;
        const mine=total(this.cards),natural=mine===21 && this.cards.length===2 && !this.gone;
        if(mine<=21 && !natural)while(total(this.dealer)<17)this.dealer.push(this.shoe.shift());
        const his=total(this.dealer);
        const side=mine>21?'his':his>21||mine>his||(natural && this.dealer.length===2 && his<21)?'mine':mine===his?'':'his';
        this.result=mine>21?'Bust':side==='mine'?natural?'Blackjack':'Won':side?'Lost':'Push';
        this.gone=null;
        // Twenty-one straight from the deal costs him half a bet more.
        if(this.result==='Blackjack')this.match.pay('his',Math.floor(this.bet/2));
        this.match.award(side);
    }
}

/** Turns shared by the two poker games. Whoever is asked may raise by any amount that both can still pay. */
class Betting{
    constructor(match){this.match=match;this.log=[];this.done=true;}
    open(){
        this.log=[];this.done=false;this.owe=0;this.raises=0;this.waiting=false;this.result='';this.folded='';
        this.ante=this.match.minimum;this.match.wary=this.match.angry=false;
        this.match.pay('mine',this.ante);this.match.pay('his',this.ante);
    }
    note(who,did,n=0){this.log.push({who,did,n,all:n>0 && !this.match[who]});}
    /** The most the cat can put on top. */
    get room(){return Math.max(0,Math.min(this.match.mine-this.owe,this.match.his));}
    get actions(){
        if(this.done)return [];
        return [this.owe?'Call':'Check',...(this.room && this.raises<4?['Raise','AllIn']:[]),'Fold'];
    }
    play(action,amount){
        if(!this.actions.includes(action))return;
        const m=this.match;
        if(action==='Fold')return this.fold('mine');
        if(action==='Check'){this.note('mine','Check');return this.waiting?this.next():this.don(0);}
        if(action==='Call'){const n=m.pay('mine',this.owe);this.owe=0;this.note('mine','Call',n);return this.next();}
        const by=action==='AllIn'?this.room:Math.max(1,Math.min(this.room,Math.floor(amount)||1));
        this.raises++;
        m.pay('mine',this.owe+by);this.owe=0;this.note('mine','Raise',by);
        this.don(by);
    }
    /** The Don answers a raise of `price`, or a check. */
    don(price){
        const m=this.match,{move,by=0}=this.think(price);
        if(price && move==='Fold')return this.fold('his');
        if(price)m.pay('his',price);
        const top=Math.min(m.mine,m.his,Math.floor(by));
        if(move==='Raise' && top>0 && this.raises<4){
            this.raises++;this.waiting=false;
            m.pay('his',top);this.owe=top;this.note('his','Raise',top);
            return;
        }
        this.note('his',price?'Call':'Check',price);
        this.next();
    }
}

/** Everybody sees the other one's card and nobody sees his own. */
export class IndianPoker extends Betting{
    constructor(match){super(match);this.cards=deck(match.random);}
    deal(){
        const m=this.match;
        if(this.cards.length<10)this.cards=deck(m.random);
        this.sly=m.angry;
        this.open();
        this.yours=this.cards.shift();this.his=this.cards.shift();
        this.known=false;this.stared=false;this.fee=0;
        // His face shows what he sees on the cat's forehead: a low card pleases him. Later in the night he starts to act.
        const honest=m.random()<(this.sly?.35:[.88,.74,.6][m.phase]);
        this.tell=honest?this.truth:{proud:'nervous',nervous:'proud',sit:m.random()<.5?'proud':'nervous'}[this.truth];
        return [];
    }
    get truth(){const v=value(this.yours);return v<=6?'proud':v>=11?'nervous':'sit';}
    /** How likely a card he cannot see beats the one that he can. */
    get odds(){return (14-value(this.yours)+.5)/13;}
    think(price){
        const m=this.match,p=this.odds,r=m.random(),size=this.ante*(1+Math.floor(m.random()*3))*(p>.75?1.5:1);
        if(!price)return r<Math.max(0,p-.42)*1.25+.07+.05*m.phase?{move:'Raise',by:size}:{move:'Check'};
        const steep=price/(price+m.pot);
        if(p>.7 && r<.3+.1*m.phase)return {move:'Raise',by:size};
        return r<p*1.15+.12-steep*.45?{move:'Call'}:{move:'Fold'};
    }
    fold(side){
        const m=this.match;
        this.folded=side;this.note(side,'Fold');
        // Running away with a king or an ace on your head costs extra.
        if(value(side==='mine'?this.yours:this.his)>=13)this.fee=m.pay(side,this.ante);
        this.finish(side==='mine'?'his':'mine');
    }
    next(){const a=value(this.yours),b=value(this.his);this.finish(a>b?'mine':a<b?'his':'');}
    finish(side){this.done=true;this.owe=0;this.result=side==='mine'?'Won':side?'Lost':'Push';this.match.award(side);}
    /** The cat's own card in the back of a spoon. */
    mirror(){const c=this.match.cheat('mirror',.04);if(c && !c.caught)this.known=true;return c;}
    /** Another card on his forehead. */
    swap(){const c=this.match.cheat('swap',.1);if(c && !c.caught)this.his=this.cards.shift();return c;}
    /** A hard look. Nobody can call it cheating, but the next ante goes up and he learns to act. */
    stare(){
        const m=this.match;
        if(this.stared||m.used.has('stare'))return '';
        m.used.add('stare');this.stared=true;m.wary=true;m.angry=true;
        return this.tell=this.truth;
    }
}

/** Hold'em for two. */
export class DonHoldem extends Betting{
    deal(){
        const m=this.match;
        this.cards=deck(m.random);this.open();
        this.yours=this.cards.splice(0,2);this.his=this.cards.splice(0,2);
        this.board=[];this.street=0;this.seen='';this.picks=null;this.palmed=false;this.first=m.hand%2===0;
        if(!m.mine||!m.his)this.runOut();
        else if(this.first)this.lead();
        return [];
    }
    /** He speaks first on every other hand. */
    lead(){
        const m=this.match,{move,by=0}=this.think(0),n=Math.min(m.mine,m.his,Math.floor(by));
        if(move==='Raise' && n>0){this.raises++;m.pay('his',n);this.owe=n;this.note('his','Raise',n);}
        else{this.waiting=true;this.note('his','Check');}
    }
    /** His share of the wins against a random hand, from a handful of deals. */
    odds(tries=70){
        const r=this.match.random,gone=new Set([...this.his,...this.board]),rest=deck(r).filter(c=>!gone.has(c)),need=5-this.board.length;
        let sum=0;
        for(let k=0;k<tries;k++){
            for(let i=0;i<2+need;i++){const j=i+Math.floor(r()*(rest.length-i));[rest[i],rest[j]]=[rest[j],rest[i]];}
            const board=[...this.board,...rest.slice(2,2+need)];
            const a=pokerRank([...this.his,...board]).score,b=pokerRank([rest[0],rest[1],...board]).score;
            sum+=a>b?1:a===b?.5:0;
        }
        return sum/tries;
    }
    think(price){
        const m=this.match,s=this.odds(),r=m.random(),short=m.his<this.ante*4;
        // Late in the night he bets more than the pot, so that chasing a card gets expensive.
        const by=Math.max(this.ante,m.pot*(m.phase>1?1.1:.45)*(.7+m.random()*.6));
        if(!price){
            if(short && s>.55)return {move:'Raise',by:m.his};
            return s>.62-.05*m.phase && r<.75||r<.07+.06*m.phase?{move:'Raise',by}:{move:'Check'};
        }
        const need=price/(price+m.pot);
        if(s>.74 && r<.5)return {move:'Raise',by};
        return s>need+.07-(r<.12?.2:0)?{move:'Call'}:{move:'Fold'};
    }
    fold(side){this.folded=side;this.note(side,'Fold');this.finish(side==='mine'?'his':'mine');}
    next(){
        const m=this.match;
        if(this.street===3)return this.show();
        this.turn();
        if(!m.mine||!m.his)return this.runOut();
        if(this.first)this.lead();
    }
    turn(){
        this.street++;this.raises=0;this.waiting=false;this.owe=0;this.picks=null;
        this.board.push(...this.cards.splice(0,this.street===1?3:1));
        this.log.push({who:'house',did:'Street',n:this.street});
    }
    runOut(){while(this.street<3)this.turn();this.show();}
    show(){
        const a=this.rank(this.yours),b=this.rank(this.his);
        this.shown=true;this.finish(a.score>b.score?'mine':a.score<b.score?'his':'');
    }
    rank(cards){return this.board.length>2?pokerRank([...cards,...this.board]):null;}
    finish(side){this.done=true;this.owe=0;this.result=side==='mine'?'Won':side?'Lost':'Push';this.match.award(side);}
    /** One of his two cards. */
    peek(){const c=this.match.cheat('hole');if(c && !c.caught)this.seen=this.his[0];return this.answer(c);}
    /** The next card of the table comes from a pair that the cat gets to choose from. Only before the turn and the river. */
    get riggable(){return !this.done && (this.street===1||this.street===2) && !this.picks;}
    rig(){
        if(!this.riggable)return null;
        const c=this.match.cheat('rig',.1);
        if(c && !c.caught)this.picks=this.cards.slice(0,2);
        return this.answer(c);
    }
    choose(i){if(this.picks && i===1)[this.cards[0],this.cards[1]]=[this.cards[1],this.cards[0]];this.stacked=this.cards[0];}
    /** Caught cats play against a Don with a card up his own sleeve. */
    answer(c){
        if(c?.caught && !this.palmed){
            const low=value(this.his[0])<value(this.his[1])?0:1,[a,b]=this.cards.splice(-2);
            this.palmed=true;this.his[low]=value(a)>value(b)?a:b;
            if(low===0)this.seen='';
        }
        return c;
    }
}
