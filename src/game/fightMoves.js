import * as T from 'three';
import {gameSfx} from '../systems/gameSfx.js';
import {catStride} from './catStride.js';

// How the cat fights: the same steps, dodges and kicks in the Fight Club and in the throne room. The rules are in fightRules.js,
// this file only turns the keys into movement and the rules into a pose.

const {smoothstep} = T.MathUtils;
/** Length of a kick, as long as the rules make the cat wait for the next one. */
const KICK = .36;
/** The turn is quick at first, so that the paw arrives together with the blow, and then it settles. */
const spinAt = u => 1-(1-u)**2.3;
const turnTo = (from,to) => { const d = to-from; return Math.atan2(Math.sin(d),Math.cos(d)); };

/** The kick, `k` of the way through: weight on the front paws, once around, and a hind leg far out. */
export function kickPose(container,stride,k,yaw,floor = 0) {
    const out = smoothstep(k,0,.16)*(1-smoothstep(k,.62,1));
    stride?.kick(out); container.position.y = floor+.17*Math.sin(Math.PI*k); container.rotation.set(.48*out,yaw-Math.PI*2*spinAt(k),-.2*out,'YXZ');
}

/** A dodge is a low hop: `u` of the way through, how high it is and how far the cat leans. */
export const dodgePose = u => ({hop:.42*Math.sin(Math.PI*u),tilt:.3*Math.cos(Math.PI*u)});

export function createFightMoves({player,look,game}) {
    const cat = player.container.position, old = new T.Vector3();
    let stride = null, kicking = false;

    /** Where the movement keys point, seen from the camera. */
    function heading() {
        const x = player.padStick ? player.padMoveX : player.walkDirectionX, z = player.padStick ? player.padMoveZ : player.walkDirectionZ;
        const s = Math.sin(look.yaw), c = Math.cos(look.yaw);
        return [c*x+s*z,c*z-s*x];
    }
    /** One step of simulated time: walk, sprint and turn, then the rules. */
    function move(dt) {
        if (!dt) return;
        const busy = !!game.act;
        if (!busy && game.phase !== 'lost') {
            old.copy(cat);
            const yaw = player.headingYaw;
            player.runLocked = game.winded;
            player.update(dt,[],look.yaw,[],[],[],[]);
            if (player.isRunning && player.isMoving) game.sprint(dt);
            player.headingYaw += game.steer(cat,old);
            game.glide(dt,cat,old);
            if (player.isMoving) game.yaw = player.headingYaw;
            else {
                // Standing still, keep squared up to the closest opponent.
                const foe = game.nearest(cat,99);
                game.yaw = foe ? yaw+turnTo(yaw,Math.atan2(foe.x-cat.x,foe.z-cat.z))*(1-Math.exp(-9*dt)) : yaw;
            }
        }
        game.update(dt,cat);
        if (busy && game.act?.type === 'dodge') game.yaw = Math.atan2(game.act.dx,game.act.dz);
        player.headingYaw = game.yaw;
    }
    /** `floor` is the height of the ground under the cat. Answers how far a kick has come, from 0 to 1, or null. */
    function pose(floor = 0) {
        const act = game.act, u = act ? Math.min(1,act.t/act.len) : 0, lost = game.phase === 'lost';
        const hop = act ? Math.sin(Math.PI*u)*{dodge:dodgePose(.5).hop,pounce:.75,knock:.3}[act.type] : 0; let tilt = 0;
        if (act?.type === 'dodge') tilt = dodgePose(u).tilt;
        if (act?.type === 'pounce') tilt = -.45*Math.cos(Math.PI*u);
        if (act?.type === 'knock') tilt = -.5*Math.sin(Math.PI*u);
        const k = !act && !lost && game.swipeCool > 0 ? 1-game.swipeCool/KICK : null;
        if (k !== null) { stride ??= catStride(player.catModel); kicking = true; kickPose(player.container,stride,k,game.yaw,floor); }
        else {
            if (kicking) { stride?.rest(); kicking = false; }
            cat.y = floor+hop; player.container.rotation.set(tilt,game.yaw,lost ? Math.min(1,game.phaseTime*3)*1.45 : 0,'YXZ');
        }
        // Blink while protected after a hit.
        player.container.visible = !(game.safe > .1 && game.hits && !act && game.phase === 'fight' && !game.counter && Math.floor(game.safe*13)%2);
        return k;
    }
    /** Turn the camera toward the opponent unless the player is looking around. */
    function assistLook(dt) {
        const foe = game.assist && game.phase === 'fight' && game.nearest(cat,99);
        if (!foe || performance.now()-(look.touched ?? 0) < 700) return;
        const away = Math.hypot(foe.x-cat.x,foe.z-cat.z), turn = turnTo(look.yaw,Math.atan2(cat.x-foe.x,cat.z-foe.z));
        // Leave a loose band in the middle, and ease off up close, so the view does not swim.
        const extra = Math.abs(turn)-.3;
        if (extra <= 0) return;
        const speed = Math.min(1.9,extra*2.2)*smoothstep(away,.5,1.6)*game.assist;
        look.yaw += Math.sign(turn)*Math.min(extra,speed*dt);
    }
    /** Puts the cat back on its four paws. */
    function rest() {
        stride?.rest(); stride = null; kicking = false; player.runLocked = false; player.container.visible = true;
        player.container.rotation.set(0,player.headingYaw,0);
    }
    return {heading,move,pose,assistLook,rest};
}

/** The thin streak that the kicking paw leaves in the air. */
export function createKickTrail(scene) {
    const mesh = new T.Mesh(new T.RingGeometry(.56,.64,64,1).rotateX(-Math.PI/2),new T.ShaderMaterial({
        transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{head:{value:0},power:{value:0}},
        vertexShader:'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:'uniform float head,power; varying vec2 p; void main(){ float a=mod(atan(p.x,p.y)-head,6.28318)/6.28318, r=abs(length(p)-.6)/.04; gl_FragColor=vec4(vec3(1.,.93,.78)*pow(max(0.,1.-a*1.7),2.2)*(1.-r*r)*power,1.); }'
    }));
    mesh.visible = false; mesh.renderOrder = 7; scene.add(mesh);
    return {
        mesh,
        /** `k` is what the pose answered. The paw starts behind the cat. */
        draw(k,at,yaw) {
            mesh.visible = k !== null && k > .04; if (!mesh.visible) return;
            mesh.position.set(at.x,at.y+.3,at.z); mesh.material.uniforms.head.value = yaw+Math.PI-Math.PI*2*spinAt(k); mesh.material.uniforms.power.value = .95*(1-smoothstep(k,.55,1));
        }
    };
}

/** What one event of the rules sounds like. */
export function fightSound(event) {
    const {type} = event;
    if (type === 'swipe') gameSfx.heistSound('swipe');
    else if (type === 'hit') { if (event.strong) gameSfx.heistSound('groundHit'); gameSfx.playMouseHit(); }
    else if (type === 'hurt') gameSfx.playStun();
    else if (type === 'perfect') gameSfx.playSkillHit(3);
    else if (type === 'tired') gameSfx.playStun();
    else if (type === 'dodge' || type === 'leap') gameSfx.playJump();
    else if (type === 'shake') gameSfx.heistCountdown(3);
    else if (type === 'smoke') gameSfx.heistSound('teleport');
    else if (type === 'bluff') gameSfx.heistCountdown(1);
    else if (type === 'lunge' && event.move === 'slam') gameSfx.heistSound('groundHit');
    else if (type === 'lunge' && (event.move === 'throw' || event.move === 'spin')) gameSfx.heistSound('swipe');
    else if (type === 'crash' || type === 'crates' || type === 'barricade') gameSfx.heistSound('obstacleHit');
    else if (type === 'creak') gameSfx.woodCreak();
    else if (type === 'clang' || type === 'block') gameSfx.playShield();
    else if (type === 'splat' || type === 'snack') gameSfx.playBubblePop();
    else if (type === 'ko') { gameSfx.heistSound('finalHit'); gameSfx.playRatSqueak(); }
    else if (type === 'bell') gameSfx.fightBell(1);
    else if (type === 'cleared') gameSfx.fightBell(3);
    else if (type === 'lost' || type === 'rogue') gameSfx.playLaugh();
}
