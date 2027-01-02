// Opening the cages, without a scene. The Archive has lost its armour and wants to delete whatever it has collected. Pawl reads
// the codes aloud and the cat puts them in: four locks, a row of arrows each, and three glass cages behind every lock. A wrong
// arrow starts the row again. In the last row the Archive cheats, and the red arrows mean the opposite.

const {max,min,abs,hypot,floor} = Math;
export const ARROWS = ['up','right','down','left'],OPPOSITE = {up:'down',down:'up',left:'right',right:'left'};
/** How many arrows each lock has, and how many of them lie. */
export const LOCKS = [{need:4,lies:0},{need:5,lies:0},{need:6,lies:0},{need:7,lies:3}],EACH = 3;
/** Seconds: all of them, a present for every try that failed, the walk to the next lock, the cages opening, and the price of a mistake. */
export const CLOCK = 40,GRACE = 10,CUT = 1.5,OPEN = 1.7,COST = 2;

export class Release {
    constructor(game,part = 0) {
        const full = CLOCK+GRACE*min(3,game.checkpoint.tries ?? 0);
        Object.assign(this,{kind:'release',id:'release',game,part,x:0,z:0,n:0,done:0,row:[],clock:full,full,mistakes:0,state:'cut',t:CUT,time:0,was:'',hurt:0,pressed:9,opened:[],seat:-1,shells:[],check:null,flips:0}); this.code();
    }
    get lock() { return LOCKS[this.n]; }
    /** Cages that are open. */
    get free() { return this.opened.length; }
    get share() { return max(0,this.clock/this.full); }
    get busy() { return true; }
    get goal() { return this; }
    get hint() { return this.state === 'won' ? 'won' : 'code'; }
    /** What has to be pressed now. */
    get wanted() { const a = this.row[this.done]; return a && (a.lie ? OPPOSITE[a.way] : a.way); }
    /** A new row. Never the same arrow three times, because nobody can count that in a hurry. */
    code() {
        const {need,lies} = this.lock,{random} = this.game,list = [],pick = n => min(n-1,floor(random()*n)); this.done = 0;
        while (list.length < need) { const way = ARROWS[pick(4)]; if (list.length > 1 && list.at(-1).way === way && list.at(-2).way === way) continue; list.push({way,lie:false}); }
        // The first arrow is honest, so that the first red one can be seen coming.
        for (let left = lies,i = 1;i < need && left;i++) if (need-i <= left || random() < left/(need-i)) { list[i].lie = true; left--; }
        this.row = list;
    }
    /** One arrow. Answers whether it meant anything. */
    press(way) {
        if (this.state !== 'play' || !ARROWS.includes(way)) return false; const {game} = this;
        if (way !== this.wanted) { const lie = this.row[this.done].lie; this.mistakes++; this.clock -= COST; this.hurt = .6; this.done = 0; game.emit('wrong',{lie}); return true; }
        this.done++; this.pressed = 0; game.emit('arrow',{way,n:this.done,of:this.row.length}); if (this.done < this.row.length) return true;
        for (let i = 0;i < EACH;i++) this.opened.push(this.n*EACH+i); game.emit('unlock',{n:this.n,free:this.free}); const last = this.n === LOCKS.length-1; this.state = last ? 'won' : 'open'; this.t = last ? OPEN+1.1 : OPEN; if (last) game.emit('allfree',{flawless:!this.mistakes}); return true;
    }
    /** The stick: y is down. Letting go and pushing again is a new press. */
    steer(x,y) { const d = hypot(x,y) < .55 ? '' : abs(x) > abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up'; if (d && d !== this.was) this.press(d); this.was = d; }
    attack() { return false; }
    parry() { return null; }
    impact() { return Infinity; }
    assist() { return false; }
    broke() {}
    solid() {}
    /** The clock only runs while there is a row to put in. */
    update(dt) {
        const {game} = this; this.time += dt; this.pressed += dt; this.hurt = max(0,this.hurt-dt);
        if (this.state !== 'play') {
            if ((this.t -= dt) > 0) return; if (this.state === 'won') { game.finish(); return; }
            if (this.state === 'open') { this.n++; this.code(); this.state = 'cut'; this.t = CUT; game.emit('walk0',{n:this.n}); return; } this.state = 'play'; game.emit('ready0',{n:this.n}); return;
        }
        if ((this.clock -= dt) > 0) return; this.clock = 0; game.checkpoint.tries = (game.checkpoint.tries ?? 0)+1; game.save(game.checkpoint); game.fail('purge');
    }
}
