import * as T from 'three';

// The bodies of the King's squad. `squadRules.js` says what somebody is doing and for how long, and here it becomes a stance,
// a punch or a stumble. They stand up like boxers, because a rat on two legs is twice as large.

const {sin,PI,max,abs} = Math,{smoothstep,lerp} = T.MathUtils,peak = (u,a,b,c) => smoothstep(u,a,b)*(1-smoothstep(u,b,c));
const tall = f => { f.tall = true; return f; };
/** On two legs with both paws up. `low` is how deep the knees are. */
function boxing(aim,time,low = 0,sway = 1) { const b = sin(time*7.4)*sway; aim('body',.86-low*.3+.025*b,.1*sin(time*3.7)*sway); aim('head',-.7+low*.2,.04*sin(time*2.2)); aim('FL',1.3+.07*b,0,.2); aim('FR',1.12-.07*b,0,-.2); aim('HL',-.52-low*.3,0,.16); aim('HR',-.78-low*.2,0,-.16); aim('tail',-.6,.3*sin(time*2.4)); aim('tail2',-.2,.3*sin(time*2.4-1)); aim('cape',-.08+.03*b); aim('armor',.02*b); }
const POSES = {
    ready:(g,u) => g.kind === 'ninja' ? (aim,time) => { aim('body',.12,.08*sin(time*3)); aim('head',.02+(g.look ? .45 : 0),.12*sin(time*1.3)); aim('FL',.5+.05*sin(time*5),0,.2); aim('FR',-.3,0,-.15); aim('HL',.35); aim('HR',-.35); aim('tail',-.7,.55*sin(time*4)); aim('tail2',-.3,.6*sin(time*4-1)); }
        : tall((aim,time) => { boxing(aim,time,g.kind === 'tank' ? .1 : .25,g.kind === 'tank' ? .5 : 1); if (g.look) aim('head',-.3,.1*sin(time*2)); if (g.kind === 'king') { aim('FR',1.35+.08*sin(time*3),0,-.35); aim('FL',.5,0,.25); } if (g.kind === 'champion') { aim('FL',1.5,0,.34); aim('FR',1.5,0,-.34); } }),
    rest:g => tall((aim,time,breath) => { aim('body',.98+.015*breath,.03*sin(time*.9)); aim('head',-.86,.3*sin(time*.6+g.id)); aim('FL',.32,0,-.26); aim('FR',.32,0,.26); aim('HL',-.7,0,.1); aim('HR',-.7,0,-.1); aim('tail',-.7,.35*sin(time*1.5)); aim('cape',-.05+.03*breath); if (g.kind === 'king') aim('FR',.7,0,.35); }),
    run:() => (aim,time) => { const r = time*17,s = sin(r)*.78; aim('FL',s); aim('HR',s*.9); aim('FR',-s); aim('HL',-s*.9); aim('head',-.28+.08*sin(r*2)); aim('body',.1+.07*sin(r*2),.06*sin(r)); aim('tail',-.4,.3*sin(r*.5)); aim('tail2',-.1,.4*sin(r*.5-1)); aim('cape',-.62+.1*sin(r*1.3)); aim('armor',.06*sin(r*2)); },
    // Left, right, and one from below that lifts it off its feet.
    combo:(g,u) => tall((aim,time) => { const l = peak(u,.04,.17,.32),r = peak(u,.26,.4,.54),up = peak(u,.5,.72,1),load = peak(u,.42,.56,.68); boxing(aim,time,.2+load*.9-up*.4,.3); aim('body',.86-load*.25+up*.34,.36*l-.36*r-.3*up); aim('FL',1.3+.62*l,0,.2-.12*l); aim('FR',1.12+.75*r+1.35*up-.9*load,0,-.2+.14*r+.1*up); aim('head',-.7+up*.25-load*.15); }),
    // A long swing from far behind.
    hook:(g,u) => tall((aim,time) => { const back = peak(u,0,.36,.52),hit = smoothstep(u,.4,.56)*(1-smoothstep(u,.78,1)),s = g.side; boxing(aim,time,.35*back,.2); aim('body',.86+.12*back,s*(.62*back-.7*hit)); const a = s > 0 ? 'FR' : 'FL',b = s > 0 ? 'FL' : 'FR'; aim(a,1.25+.35*hit-.5*back,s*(-.4*back+.6*hit),-s*(.95*back-.55*hit)); aim(b,1.1,0,s*.25); aim('head',-.7,s*-.3*hit); }),
    swat:(g,u) => POSES.hook(g,u),
    pound:(g,u) => tall((aim,time) => { const up = peak(u,0,.46,.62),down = smoothstep(u,.54,.62)*(1-smoothstep(u,.8,1)); boxing(aim,time,down*1.1,.1); aim('body',.95+.24*up-.62*down); for (const k of ['FL','FR']) aim(k,1.3+1.5*up-.75*down,0,(k === 'FL' ? 1 : -1)*(.12+.1*up)); aim('head',-.75+.4*up-.1*down); }),
    slash:(g,u) => tall((aim,time) => { const a = smoothstep(u,.1,.38),b = smoothstep(u,.5,.78),x = lerp(lerp(.95,-.7,a),.8,b); boxing(aim,time,.3,.1); aim('body',.86,x*-.5); aim('FR',1.5+.25*sin(u*PI*2),0,x*-.9); aim('FL',.35,0,.4); aim('head',-.7,x*-.2); }),
    ram:(g,u) => (aim,time) => { const r = time*24,s = sin(r)*.85; aim('body',-.1,.05*sin(r)); aim('head',.36); aim('FL',s); aim('FR',-s); aim('HL',-s); aim('HR',s); aim('armor',.12*sin(r*2)); aim('tail',-.2,.2*sin(r*.5)); },
    star:(g,u) => tall((aim,time) => { const back = peak(u,0,.3,.5),go = smoothstep(u,.34,.52)*(1-smoothstep(u,.8,1)); aim('body',.8,.5*back-.45*go); aim('head',-.6+(g.look ? .3 : 0)); aim('FR',1.5+.7*back,0,-.8*back+.5*go); aim('FL',1.1,0,.3); aim('HL',-.3); aim('HR',-.9); aim('tail',-.8,.4*sin(time*9)); }),
    weave:(g,u) => tall((aim,time) => { const k = sin(u*PI); boxing(aim,time,.4+.9*k,.1); aim('body',.7-.2*k,g.side*.34*k,g.side*.62*k); aim('head',-.5,0,-g.side*.3*k); }),
    vanish:(g,u) => (aim) => { aim('body',-.2); aim('head',.4); aim('FL',-.7); aim('FR',-.7); aim('HL',.7); aim('HR',.7); aim('tail',-.9); },
    brace:(g,u) => tall((aim,time) => { boxing(aim,time,.75,.05); aim('body',.62+.02*sin(time*50)); aim('FL',1.55,0,-.46); aim('FR',1.55,0,.46); aim('head',-.25); aim('HL',-.25,0,.2); aim('HR',-1,0,-.2); }),
    // Both paws over the head, and the whole hammer on top of them.
    hold:(g,u) => tall((aim,time) => { const press = peak(u,.38,.5,.95),shake = .03*sin(time*58)*(.3+press); aim('body',.98-.2*press+shake); aim('head',-.45+.3*press); aim('FL',2.55-.2*press+shake,0,.3); aim('FR',2.55-.2*press-shake,0,-.3); aim('HL',-.6-.3*press,0,.26); aim('HR',-.8-.2*press,0,-.26); aim('tail',-.9,.1*sin(time*30)); aim('armor',shake); }),
    hit:(g,u) => tall((aim,time) => { const k = 1-u; aim('body',.95+.4*k,.3*k*g.side,.2*k*g.side); aim('head',-.4+.5*k,.4*k*g.side); aim('FL',1.7*k,0,-.7*k); aim('FR',1.5*k,0,.7*k); aim('HL',-.9); aim('HR',-.4); }),
    cheer:g => tall((aim,time) => { const b = sin(time*11),big = g.kind === 'champion' || g.kind === 'tank'; aim('body',1.02+.05*b); aim('head',-.5+.08*b,.2*sin(time*4)); if (big) { aim('FL',1.6+.12*b,0,-.95); aim('FR',1.6+.12*b,0,.95); } else { aim('FL',.4,0,-.2); aim('FR',2.6+.2*b,0,-.1); } aim('HL',-.7); aim('HR',-.7); aim('tail',-.7,.6*sin(time*8)); }),
    duck:() => (aim,time) => POSES.run()(aim,time)
};
/** Which pose somebody is in right now. */
export function poseOf(g) { const u = g.span ? 1-max(0,g.t)/g.span : 0; if (g.act === 'ready' || g.act === 'rest') return g.moving > (g.act === 'rest' ? 1.2 : 1.9) ? POSES.run() : POSES[g.act](g,u); return (POSES[g.act] ?? POSES.ready)(g,u); }
/** What the whole body does on top of that: a step into a punch, a hop, a stumble. `out` is a direction forward. */
export function bodyOf(g,time) {
    const u = g.span ? 1-max(0,g.t)/g.span : 0,b = {y:0,forward:0,lean:0,roll:0,turn:0,squash:0};
    if (g.act === 'ready') { b.y = .03*abs(sin(time*7.4+g.id)); if (g.moving > .4) b.lean = .05; } else if (g.act === 'combo') { b.forward = .16*peak(u,.04,.17,.3)+.18*peak(u,.26,.4,.54)+.22*peak(u,.52,.72,1); b.y = .26*peak(u,.56,.74,1); }
    else if (g.act === 'hook' || g.act === 'swat') { b.forward = .34*smoothstep(u,.38,.55)*(1-smoothstep(u,.75,1))-.12*peak(u,0,.3,.42); b.turn = -g.side*.5*smoothstep(u,.38,.56)*(1-smoothstep(u,.8,1)); } else if (g.act === 'pound') { b.y = .55*peak(u,.18,.46,.6); b.squash = .16*peak(u,.56,.62,.8); }
    else if (g.act === 'slash') { b.forward = .25*sin(u*PI); b.turn = .5*sin(u*PI*2); } else if (g.act === 'ram') b.lean = .16; else if (g.act === 'weave') b.y = -.03; else if (g.act === 'hold') { b.y = -.05*peak(u,.38,.5,.95); b.squash = .1*peak(u,.38,.48,.8); }
    else if (g.act === 'hit') { b.forward = -.3*sin(u*PI); b.lean = -.3*sin(u*PI); } else if (g.act === 'cheer') b.y = .1*abs(sin(time*11)); else if (g.act === 'vanish') b.y = .5*sin(u*PI); return b;
}
