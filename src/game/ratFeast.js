import * as T from 'three';
import {applyTerrainPose,sampleTerrainHeight as ground} from '../core/collision.js';
import {moveRatOnGround} from './ratMovement.js';
import {interruptRatConversation} from './ratConversation.js';
import {setRatLure} from './ratLure.js';
import {yardCheese} from './traderStall.js';
import {gameSfx} from '../systems/gameSfx.js';
import {getSoftParticleTexture} from '../systems/softParticleTexture.js';
import {pickDlg} from '../i18n/say.js';
import {FEAST_SECONDS,danceStep,feastPlace} from './ritualRules.js';

const TAU=Math.PI*2,GUESTS=18,LINES=10,CAT_LINES=4,distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const WARM=new T.Color(0xfff0d0),COLORS=[0xff5a7a,0xffcf4a,0x6be0c0,0x8f7bff,0xff9a4a];

/**
 * Cheese has fallen from the sky. Every rat within reach drops what it is doing, comes over and dances around it. Nobody
 * looks out for cats. `lamp` is a lamp of the yard that turns into a very small disco.
 */
export function createFeast({scene,player,getRats,lamp}){
    let party=null;const cat=player.container.position;
    const paper=new T.InstancedMesh(new T.PlaneGeometry(.075,.05),new T.MeshBasicMaterial({side:T.DoubleSide}),70),pose=new T.Object3D(),tint=new T.Color();
    paper.frustumCulled=false;paper.visible=false;paper.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(paper);
    // Spots of light that wander over the grass.
    const spots=COLORS.map(color=>{const m=new T.Mesh(new T.PlaneGeometry(2.6,2.6).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:getSoftParticleTexture(),color,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending}));m.visible=false;m.renderOrder=2;scene.add(m);return m;});
    for(let i=0;i<paper.count;i++)paper.setColorAt(i,tint.setHex(COLORS[i%5]));
    const free=r=>r.ratModel&&!r.golden&&!r.ritualRole&&!r.isConsumed&&!r.isAbducted&&!r.isPinned&&!r.isEngaging&&!r.isEscorting&&!r.isBeingEscorted&&!(r.wizardHold>0)&&r.state!=='WHISTLING';

    function invite(r){
        interruptRatConversation(r);if(r.isSleeping||r.sleepBush)r.wakeFromSleep();r.hideChat();
        r.isEscaping=r.isInvestigating=r.isWarning=false;r.ritualRole='party';
        const m=r.ratModel;party.guests.push({r,at:party.guests.length,seed:Math.random()*9,rest:{y:m.position.y,x:m.rotation.x,z:m.rotation.z},here:false});
    }
    function release({r,rest}){
        if(r.ratModel){r.ratModel.position.y=rest.y;r.ratModel.rotation.x=rest.x;r.ratModel.rotation.z=rest.z;}
        if(r.ritualRole==='party')r.ritualRole=null;
        r.nextChatAt=r.worldTime+10;if(!r.isPinned&&!r.isConsumed){r.state='IDLE';r.idleTimer=0;r.idleDuration=.5+Math.random();}
    }
    function start(p){
        end();
        const wheels=[1.6,1,.85].map((size,i)=>{const mesh=yardCheese(size),a=i*TAU/3+.6,x=p.x+Math.sin(a)*(i?.95:0),z=p.z+Math.cos(a)*(i?.95:0);scene.add(mesh);applyTerrainPose(mesh,a);return {mesh,x,z,fall:7+i*2.5};});
        party={left:FEAST_SECONDS,wheels,p,time:0,guests:[],join:0,talk:1.4,beat:0,number:0};
        setRatLure({x:p.x,z:p.z,range:36});gameSfx.playLaugh();
    }
    function end(){
        if(!party)return;
        for(const w of party.wheels)w.mesh.removeFromParent();for(const g of party.guests)release(g);
        party=null;paper.visible=false;for(const s of spots)s.visible=false;lamp.intensity=0;setRatLure(null);
    }
    function update(dt){
        if(!party)return;
        const f=party,{p}=f;f.left-=dt;f.time+=dt;
        for(const w of f.wheels){const was=w.fall;w.fall=Math.max(0,w.fall-dt*(9-w.fall*.4));w.mesh.position.set(w.x,ground(w.x,w.z)+w.fall,w.z);if(was>0&&!w.fall){gameSfx.playLand();player.catVfx?.spawnLandingSmoke(w.mesh.position);}w.mesh.scale.setScalar(w.size??=w.mesh.scale.x);w.mesh.scale.multiplyScalar(.55+.45*Math.max(0,f.left/FEAST_SECONDS));}
        if((f.join-=dt)<=0&&f.guests.length<GUESTS&&f.left>5){
            f.join=.12;const next=getRats().filter(r=>free(r)&&distance(r.ratContainer.position,p)<36).sort((a,b)=>distance(a.ratContainer.position,p)-distance(b.ratContainer.position,p))[0];if(next)invite(next);
        }
        const count=f.guests.length,dancing=f.guests.filter(g=>g.here).length;
        f.guests=f.guests.filter(g=>{
            const {r}=g;
            // One less. The others have not noticed.
            if(!r.ratModel||r.isConsumed||r.isAbducted||!getRats().includes(r))return false;
            if(r.isPinned){r.ratModel.rotation.x=g.rest.x;r.ratModel.rotation.z=g.rest.z;return true;}
            r.worldTime+=dt;r.syncChatVisibility?.();
            const c=r.ratContainer.position,goal=feastPlace(p,g.at,Math.max(count,8),f.time),d=distance(c,goal);
            if(d>.12)moveRatOnGround(r,(goal.x-c.x)/d,(goal.z-c.z)/d,Math.min(d/dt,d>2.2?4.4:1.7),dt);
            g.here=d<1.1;
            const step=danceStep(g.at,f.time+g.seed*.02,g.here);
            const face=g.here?Math.atan2(p.x-c.x,p.z-c.z)+step.turn:Math.atan2(goal.x-c.x,goal.z-c.z);
            r.headingYaw+=Math.atan2(Math.sin(face-r.headingYaw),Math.cos(face-r.headingYaw))*Math.min(1,dt*(g.here?16:8));
            applyTerrainPose(r.ratContainer,r.headingYaw,0,dt);
            r.ratModel.position.y=g.rest.y+step.hop;r.ratModel.rotation.z=g.rest.z+step.sway;r.ratModel.rotation.x=g.rest.x+step.nod;
            r.collisionSphere.center.set(c.x,c.y+.2,c.z);
            return true;
        });
        f.guests.forEach((g,i)=>{g.at=i;});
        if((f.talk-=dt)<=0&&dancing){
            f.talk=1.15+Math.random()*.7;const here=f.guests.filter(g=>g.here&&!g.r.isPinned),near=here.filter(g=>distance(g.r.ratContainer.position,cat)<3.4),who=(near.length&&Math.random()<.6?near:here);
            const g=who[Math.floor(Math.random()*who.length)];if(g)g.r.showChatBubble(near.includes(g)?pickDlg('dlg.feast.cat',CAT_LINES):pickDlg('dlg.feast',LINES));
        }
        if((f.beat-=dt)<=0){f.beat+=.25;f.number++;if(dancing>2&&distance(cat,p)<24){if(f.number%2===0)gameSfx.perkTin?.('tick',f.number%8===0?3:f.number%4===0?1:0);if(f.number%8===4)gameSfx.playRatSqueak();}}
        // Lights and paper.
        const on=dancing>2;lamp.position.set(p.x+Math.sin(f.time*2)*1.6,ground(p.x,p.z)+3.1,p.z+Math.cos(f.time*2)*1.6);lamp.color.setHex(COLORS[Math.floor(f.time*2)%5]).lerp(WARM,.55);lamp.intensity=on?20+4*Math.abs(Math.sin(f.time*Math.PI*2)):8;
        spots.forEach((s,i)=>{s.visible=on;const a=f.time*(i%2?.9:-.7)+i*1.26,r=1.5+1.3*Math.sin(f.time*.8+i),x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r;s.position.set(x,ground(x,z)+.09,z);});
        paper.visible=on;
        if(on){for(let i=0;i<paper.count;i++){const a=i*2.4,r=.4+(i*7%13)*.27,k=(i*.137+f.time*(.16+(i%5)*.02))%1;pose.position.set(p.x+Math.sin(a+k)*r,ground(p.x,p.z)+3.2*(1-k)+.05,p.z+Math.cos(a+k)*r);pose.rotation.set(f.time*4+i,f.time*3+i*2,i);pose.updateMatrix();paper.setMatrixAt(i,pose.matrix);}paper.instanceMatrix.needsUpdate=true;}
        if(f.left<=0)end();
    }
    return {start,update,end,get left(){return party?party.left:0;},get at(){return party?.p??null;}};
}
