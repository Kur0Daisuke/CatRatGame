import {cast,gap,sees,PERFECT} from './ratshotGeometry.js';

import {deploy,vanish} from './ratshotElites.js';
import {ACTS,vulnerable,ward,nextRound,dismiss} from './ratshotBosses.js';

export const SPECIALISTS = {
    berserker:{hp:4,speed:2.95,wait:[.85,1.35],aim:.78,near:1,far:5},
    boxer:{hp:6,speed:2.25,wait:[1,1.65],aim:.72,near:1,far:4},
    scout:{hp:3,speed:2.4,wait:[1.6,2.3],aim:1.5,near:5,far:8},
    medic:{hp:4,speed:2,wait:[1.2,2],aim:1.35,near:5,far:8},
    ninja:{hp:4,speed:2.6,wait:[1.5,2],aim:.55,near:2,far:5},
    grenadier:{hp:4,speed:1.7,wait:[1.3,2],aim:.7,near:6,far:9},
    engineer:{hp:5,speed:1.9,wait:[1,2],aim:1.5,near:4,far:7},
    juggernaut:{hp:9,speed:1.55,wait:[1.2,2],aim:1.12,near:2,far:6},
    champion:{hp:90,speed:2.45,wait:[.45,.8],aim:.75,near:1,far:6},
    summoner:{hp:58,speed:1.9,wait:[.8,1.2],aim:.8,near:4.5,far:8},
    alien:{hp:60,speed:2.1,wait:[.8,1.2],aim:.8,near:4.5,far:8}
};
export const warning = r => ['aim','aimOpen','windup','punch','slam','throw','signal','treat','lob','build','vanish'].includes(r.state);
export const committed = r => ['vanish','windup','dash','punch','leap'].includes(r.state) || (r.kind==='pouncer' && r.state==='aim');
export const guarded = r => (r.kind==='boxer' || (r.kind==='champion' && !r.round)) && ['move','windup'].includes(r.state);
const yaw = (a,b) => Math.atan2(b.x-a.x,b.z-a.z);
const radius = r => r.kind==='champion' ? .63 : .32;
const reach = r => r.kind==='champion' ? 1.65 : 1.13;

export function squad(game,wave,index) {
    if (game.stage===0) return wave;
    if (game.floor===1) {
        // One new face a room, always in the first squad.
        if (index===0 && !game.inElite) wave[Math.max(0,wave.indexOf('recruit'))]=['berserker','boxer','scout'][game.stage-1];
        return wave;
    }
    // Replace ordinary slots, keeping the original wave sizes and the long-range specialists.
    const choices=['berserker','boxer','scout'];
    if (game.floor>=3) choices.push('medic');
    const recruit=wave.indexOf('recruit');
    // Deeper floors can replace every recruit before this pass. Keep a slot for support.
    const required=!game.inElite && (index===0 || (game.floor>=3 && game.stage===3 && index===1));
    const slot=recruit<0 && required ? 0 : recruit;
    if (slot>=0) wave[slot]=choices[(game.stage+index-1)%choices.length];
    if (game.floor>=3 && wave.length>=4 && wave.includes('recruit')) wave[wave.indexOf('recruit')]='berserker';
    if(wave.length>1) {
        const pool=game.floor>=4?['ninja','grenadier','engineer','juggernaut']:game.floor===3?['grenadier','ninja']:['ninja'];
        const debut=game.floor===2?(game.stage===2 && index===0 && !game.inElite?'ninja':null):game.stage===1?pool[index]:index===0?pool[game.stage]:null;
        const pick=debut || (game.floor>=3 && (game.inElite || game.random()<.45) ? pool[Math.floor(game.random()*pool.length)] : null);
        if(pick) {
            const spare=wave.findIndex((kind,i)=>i!==slot && kind==='recruit');
            wave[spare>=0?spare:slot===0?1:0]=pick;
        }
    }
    return wave;
}

export function meleeThreat(game,p) {
    for (const r of game.rats) {
        if (r.hp<=0) continue;
        const d=gap(r,p);
        if (r.state==='punch' && r.t<=PERFECT && d<reach(r) && Math.cos(yaw(r,p)-r.yaw)>.12) return r;
        if (r.state==='dash' || r.state==='windup') {
            const time=PERFECT-(r.state==='windup'?r.t:0);
            const dx=p.x-r.x,dz=p.z-r.z,x=Math.sin(r.lock),z=Math.cos(r.lock);
            const along=dx*x+dz*z, width=radius(r)+.34;
            if (time>=0 && along>=-.1 && along<Math.min(r.range,time*r.speed)+width && Math.abs(dx*z-dz*x)<width) return r;
        }
    }
    const wave=game.shock;
    if (wave && Math.abs(gap(wave,p)-wave.radius)<.28+PERFECT*wave.speed && gap(wave,p)>=wave.radius-.28) return wave;
    const target=game.toss;
    if (target && target.t<=PERFECT && gap(target,p)<1.25) return target;
}

export function counterMelee(g,threat) {
    if (threat===g.shock) g.shock=null;
    else if (threat===g.toss) g.toss.dodged=true;
    else if (threat.kind==='champion'||['boxer','ninja','juggernaut'].includes(threat.kind)) vulnerable(threat,1.6);
}

export function bossHit(g,r,n) {
    if (r.hp<=0) return;
    n*=ward(r);
    if (!n) { g.emit('clang',r); return; }
    const threshold=[.67,.34,0][r.round]*r.full;
    r.hp=Math.max(threshold,r.hp-n);
    r.flash=.12;
    g.emit('hit',r,{rat:r});
    if (r.hp>threshold) return;
    if (!r.hp) {
        r.state='dizzy';r.t=Infinity;dismiss(g);g.emit('driver',r);
        return;
    }
    r.round++;r.pattern=0;
    nextRound(g,r);
    vulnerable(r,1.2);
    g.emit('armor',r);
    g.drops.push({kind:'ammo',x:0,z:2},{kind:'heart',x:0,z:-2});
}

function advance(g,r,p,dt) {
    const d=gap(r,p), step=Math.min(d,r.def.speed*dt*(r.round===2?1.5:1));
    if (d<.12) return;
    r.x+=(p.x-r.x)*step/d;r.z+=(p.z-r.z)*step/d;r.moving=true;
}

function dash(g,r,p) {
    const boss=r.kind==='champion', fast=r.round===2;
    const feint=r.kind==='boxer' && g.random()<.28;
    Object.assign(r,{state:'windup',t:fast?.5:r.def.aim+(feint?.36:0),lock:yaw(r,p),
        range:r.kind==='juggernaut'?10:r.kind==='ninja'?3:r.kind==='berserker'?8:Math.min(boss?12:6,gap(r,p)+.65),speed:fast?15:boss?12:10,feint});
    r.yaw=r.lock;
    g.meleeDelay=.85;
    g.emit('alert',r,{rat:r});
}

function support(g,r,cat,dt) {
    if(r.kind==='grenadier'||r.kind==='engineer') {
        if((r.state!=='move'||(r.wait<=0&&!g.ghost)) && deploy(g,r,cat)) return;
        if(r.kind==='engineer' && g.turrets.some(t=>t.owner===r) && r.wait<=0 && !g.ghost && sees(r,cat,g.boxes)) {
            r.state='aim';r.t=.85;g.emit('alert',r,{rat:r});return;
        }
        if(!r.goal||gap(r,r.goal)<.2||(r.rest-=dt)<=0){g.seekGoal(r,cat);r.rest=2;}
        if(r.goal) advance(g,r,r.goal,dt);
        return;
    }
    const medic=r.kind==='medic';
    if (r.state==='treat'||r.state==='signal') {
        if (r.t>0) return;
        const ally=r.patient;
        if (medic && g.rats.includes(ally) && !ally.gone && ally.state!=='flag' && g.act?.prey!==ally && gap(r,ally)<4 && sees(r,ally,g.boxes)) {
            if (ally.state==='dizzy') { g.wake(ally);ally.revived=true; }
            else ally.hp=Math.min(ally.full,ally.hp+2);
            g.emit('aid',r,{to:{x:ally.x,z:ally.z}});
        } else if (!medic && !r.called && g.rats.length<8) {
            r.called=true;
            const points=[-5,5].flatMap(x=>[-7,7,0].map(z=>({x,z}))).filter(p=>g.free(p)&&gap(cat,p)>4&&!g.rats.some(o=>gap(o,p)<1));
            if (points.length) g.addRat('recruit',points[0]).extra=true;
            for (const o of g.standing) if(o.kind==='berserker'&&o.state==='move') o.wait=0;
            g.emit('whistle',r);
        }
        g.relax(r);r.wait=3.4;return;
    }
    const patient=medic && g.rats.filter(o=>o!==r && o.state!=='vanish' && !o.gone && o.kind!=='medic' && o!==g.boss &&
        o.state!=='flag' && o.hp<o.full && (o.hp>0 || !o.revived)).sort((a,b)=>a.hp-b.hp)[0];
    if (patient && gap(r,patient)>2.9 && sees(r,patient,g.boxes,.3)) { advance(g,r,patient,dt);return; }
    if (r.wait<=0 && !g.ghost && (medic ? patient && sees(r,patient,g.boxes) && gap(r,patient)<3 : !r.called && sees(r,cat,g.boxes) && g.rats.length<8)) {
        r.state=medic?'treat':'signal';r.patient=patient;r.t=r.def.aim;g.emit('alert',r,{rat:r});return;
    }
    if (!r.goal || gap(r,r.goal)<.2 || (r.rest-=dt)<=0) {g.seekGoal(r,cat);r.rest=2;}
    if (r.goal) advance(g,r,r.goal,dt);
}

export function specialist(g,r,dt,cat) {
    if (ACTS[r.kind]) return ACTS[r.kind](g,r,dt,cat);
    const boss=r.kind==='champion';
    if(r.state==='vanish') {
        if(r.t<=0) {
            g.emit('smoke',r);
            r.chain=1;dash(g,r,r.ambush);
        }
        return;
    }
    if(r.state==='aim' && r.kind==='engineer') {
        if(r.t<=0){if(!g.ghost)g.shoot(r,cat,.1);g.relax(r);}
        return;
    }
    if(r.state==='lob'||r.state==='build') return support(g,r,cat,dt);
    if (r.state==='recover') {
        if (r.t<=0) { g.relax(r);r.wait=boss?.4:.75; }
        return;
    }
    if (r.state==='move') {
        r.wait-=dt;
        r.yaw=yaw(r,cat);
        if (['medic','scout','grenadier','engineer'].includes(r.kind)) return support(g,r,cat,dt);
        const d=gap(r,cat), open=sees(r,cat,g.boxes,radius(r));
        if (r.wait<=0 && !g.ghost && !g.shock && g.meleeDelay<=0 && g.rats.filter(committed).length<2 && (boss || r.kind==='ninja' || (r.kind==='juggernaut'?d<9:d<6 && open))) {
            if(r.kind==='ninja' && vanish(g,r,cat)) return;
            if (boss && r.round===1) {
                const pattern=r.pattern++%3;
                if (pattern===0) {r.state='slam';r.t=1.05;g.emit('alert',r,{rat:r});return;}
                if (pattern===1 && g.boxes.length) {
                    r.state='throw';r.t=1.1;r.box=g.boxes.slice().sort((a,b)=>gap(r,a)-gap(r,b))[0];
                    g.boxes=g.boxes.filter(b=>b!==r.box);
                    g.toss={x:cat.x,z:cat.z,t:1.1,from:r.box};g.emit('alert',r,{rat:r});return;
                }
            }
            r.chain=r.round===2?3:boss && g.twist?2:1;dash(g,r,cat);return;
        }
        if (d>1.35) {
            if (!open && !boss) {
                if (!r.goal || gap(r,r.goal)<.25 || (r.rest-=dt)<=0) {g.seekGoal(r,cat);r.rest=1.3;}
                if(r.goal)advance(g,r,r.goal,dt);
            } else {
                const flank=!boss && d>3 && g.rats.some(o=>o!==r && committed(o)) ? 2*r.side : 0;
                advance(g,r,{x:cat.x+Math.cos(r.yaw)*flank,z:cat.z-Math.sin(r.yaw)*flank},dt);
            }
        }
        return;
    }
    if (r.state==='signal'||r.state==='treat') return support(g,r,cat,dt);
    if (r.state==='slam') {
        if (r.t<=0) {g.shock={x:r.x,z:r.z,radius:0,speed:6.8};g.emit('impact',r);vulnerable(r,1.35);}
        return;
    }
    if (r.state==='throw') {
        g.toss.t=Math.max(0,r.t);
        if (r.t<=0) {
            if (!g.toss.dodged && gap(g.toss,cat)<1.25) g.hurt(cat,r);
            g.emit('impact',g.toss);g.toss=null;vulnerable(r,1.15);
        }
        return;
    }
    if (r.state==='windup') {
        if (r.t<=0) {r.state='dash';g.emit('ratLeap',r);}
        return;
    }
    if (r.state==='dash') {
        const x=Math.sin(r.lock),z=Math.cos(r.lock),step=Math.min(r.range,r.speed*dt);
        const wall=cast(r,x,z,step+.01,g.boxes,radius(r));
        const move=wall?wall.t:step;r.x+=move*x;r.z+=move*z;r.range-=move;
        if (wall?.box && ((boss && r.round>0)||r.kind==='juggernaut')) {
            g.boxes=g.boxes.filter(b=>b!==wall.box);g.emit('impact',wall.box);return;
        }
        const close=gap(r,cat)<radius(r)+.4;
        if (close && (['berserker','ninja','juggernaut'].includes(r.kind)||r.round>0)) g.hurt(cat,r);
        if (wall || r.range<=.001 || close) {
            if (r.kind==='berserker') {
                if(wall){r.state='stunned';r.t=1;g.emit('bump',r);}
                else vulnerable(r,.65);
            } else if (--r.chain>0) dash(g,r,cat);
            else if ((boss||r.kind==='boxer') && !r.round && gap(r,cat)<2) { r.state='punch';r.combo=0;r.t=.26; }
            else vulnerable(r,1.15);
        }
        return;
    }
    if (r.state==='punch' && r.t<=0) {
        if (gap(r,cat)<reach(r) && Math.cos(yaw(r,cat)-r.yaw)>.12 && sees(r,cat,g.boxes)) g.hurt(cat,r);
        r.swing=.21;g.emit('jab',r);
        if (++r.combo===3) vulnerable(r,1.1);
        else r.t=r.combo===2?.63:.33;
    }
}
