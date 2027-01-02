import {sheet,stampMap} from './royalCrest.js';
import {shadowRes} from '../core/graphics.js';
import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {textured,surface} from '../systems/surfaces.js';
import {cheeseWheel} from './cheese.js';
import {barrel,crate,dice,gate,ladder,litter,rack,sacks,storeMaterials,vaultWall,vent,walkway,wall,wallLamp} from './heistProps.js';
import {makeSleepZs,tickSleepZs} from './ratSleep.js';
import {Heist,guardKind} from './heist.js';
import {ratTemplate} from './rat.js';
import {entry,rayRange,dist,layout} from './heistRules.js';
import {gameSfx} from '../systems/gameSfx.js';
import {t} from '../i18n/index.js';
import {SPEECH_HEAR_RANGE,SPEECH_RENDER_ORDER,markSpeech} from '../ui/speechBubble.js';
import {ratChatColors,paintSpeechTexture,rememberSpeechTexture,speechCacheKey} from '../ui/speechCache.js';

export function createHeistRoom(){
    const game=new Heist(),scene=new T.Scene();
    scene.background=new T.Color(0x1b120f);
    scene.fog=new T.Fog(0x120b08,15,27);
    const materials=storeMaterials();
    const wood=textured('wood',0xc79260),oak=textured('wood',0x73513b);
    const brass=new T.MeshStandardMaterial({color:0xc9974c,roughness:.4});
    const amber=new T.MeshBasicMaterial({color:0xffcf61});
    const teal=new T.MeshBasicMaterial({color:0x78fff4});
    function mesh(parent,geo,mat,x,y,z){
        const obj=new T.Mesh(geo,mat);parent.add(obj);obj.position.set(x,y,z);return obj;
    }
    function band(x,z,r,mat){
        const obj=mesh(scene,new T.RingGeometry(r-.055,r,48),mat,x,.054,z);
        obj.rotation.x=-Math.PI/2;return obj;
    }
    function lit(x,z,color,power){
        const bulb=new T.PointLight(color,power,8,1.75);
        bulb.position.set(x,2.35,z);scene.add(bulb);return bulb;
    }
    // Low warm fill, with one overhead lamp casting the shadows.
    const ambient=new T.HemisphereLight(0xb9b2bd,0x3b3336,.86);
    scene.add(ambient);
    const key=new T.DirectionalLight(0xe6d3c4,.82);key.position.set(-4.5,11,3.5);
    key.castShadow=true;
    key.shadow.mapSize.setScalar(shadowRes(2048));
    key.shadow.bias=-.0006;key.shadow.normalBias=.025;key.shadow.radius=3;
    Object.assign(key.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:2,far:22});
    scene.add(key);
    const floor=new T.PlaneGeometry(19,17,38,34).rotateX(-Math.PI/2);
    {
        // Flagstones, dirtier toward the walls.
        const {position,uv}=floor.attributes,tone=new Float32Array(position.count*3),random=dice(5);
        for(let i=0;i<position.count;i++){
            const x=position.getX(i),z=position.getZ(i);
            uv.setXY(i,x*.36,z*.36);
            const edge=Math.min(9.1-Math.abs(x),8.1-Math.abs(z));
            tone.fill((.5+.5*T.MathUtils.smoothstep(edge,-.1,1.7))*random(.88,1.06),i*3,i*3+3);
        }
        floor.setAttribute('color',new T.BufferAttribute(tone,3));
        mesh(scene,floor,materials.floor,0,0,0).receiveShadow=true;
    }
    scene.add(walkway(),litter());
    // Packed earth above the room, so it reads as dug out of the ground.
    const soil=textured('ground',0x5c4638,.06);
    for(const [x,z,w,d] of [[0,-12.4,34,8],[0,12.4,34,8],[-13.4,0,8,17],[13.4,0,8,17]]){
        const bank=new T.PlaneGeometry(w,d,16,8),{position,uv}=bank.attributes,random=dice(x*3+z*7+90);
        for(let i=0;i<position.count;i++){
            uv.setXY(i,(position.getX(i)+x)*.3,(position.getY(i)+z)*.3);
            position.setZ(i,random(-.05,.16));
        }
        bank.computeVertexNormals();
        mesh(scene,bank,soil,x,1.72,z).rotation.x=-Math.PI/2;
    }
    // Soft dirt line where each thing meets the floor.
    const smudge=document.createElement('canvas');smudge.width=smudge.height=64;
    {
        const ctx=smudge.getContext('2d');
        ctx.filter='blur(6px)';ctx.fillStyle='#160b05';ctx.fillRect(11,11,42,42);
    }
    const contact=new T.MeshBasicMaterial({map:new T.CanvasTexture(smudge),transparent:true,opacity:.75,depthWrite:false});
    // The crown is burnt into the crates. Nobody down here explains why.
    const brand=sheet(stampMap(),.44,.44,true);
    let crates=0;
    const fixtures=layout(()=>.99).map((b,i)=>{
        const w=b.hx*2,d=b.hz*2,thin=Math.min(w,d)<.5;
        let obj;
        if(b.type==='wall')obj=wall(w,d,i+1);
        else if(b.type==='shelf')obj=thin?vaultWall(w,d,i+1):rack(w,d,i+1);
        else if(b.type==='crate'){
            const kind=crates++%7;
            obj=kind===2||kind===5?barrel(i):kind===4?sacks(i):crate(i,kind===6);
            obj.rotation.y=kind%2?Math.PI/2:0;
            if([0,1,3,6].includes(kind))for(const m of [1,-1]){const mark=brand.clone();mark.position.set(0,.47,m*.468);if(m<0)mark.rotation.y=Math.PI;obj.add(mark);}
        }else obj=gate(w,d,b.type==='shutter');
        if(b.type!=='wall' && b.type!=='shutter'){
            const shade=mesh(obj,new T.PlaneGeometry(w*1.52+.1,d*1.52+.1),contact,0,.009,0);
            shade.rotation.x=-Math.PI/2;
        }
        scene.add(obj);obj.position.set(b.x,0,b.z);
        return obj;
    });
    const echo=band(0,0,1,new T.MeshBasicMaterial({color:0xffdc94,transparent:true,depthWrite:false}));
    const lamps=[];
    for(const x of [-8.55,8.55])for(const z of [-5,3]){
        const glass=amber.clone();
        lamps.push({light:lit(x*.94,z,0xff9a3c,15),glass});
        const lamp=wallLamp(glass);
        lamp.position.set(x-Math.sign(x)*.02,1.14,z);lamp.rotation.y=x>0?Math.PI:0;lamp.scale.setScalar(1.25);
        scene.add(lamp);
    }
    lit(0,entry.z,0x6fe9ec,8);lit(0,-6.6,0xffac22,9);
    // Faint light around the cat, so a dark coat never melts into the floor.
    const near=lit(0,entry.z,0xffdcb8,4);near.distance=3.4;near.position.y=1.7;
    band(0,entry.z,1.16,teal);
    // A pool of cool light under the hatch marks the way out.
    const pool=document.createElement('canvas');pool.width=pool.height=128;
    {
        const ctx=pool.getContext('2d'),fade=ctx.createRadialGradient(64,64,6,64,64,64);
        fade.addColorStop(0,'#9ffff6b0');fade.addColorStop(.7,'#5fe9e052');fade.addColorStop(1,'#5fe9e000');
        ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
    }
    const glow=mesh(scene,new T.PlaneGeometry(2.5,2.5),new T.MeshBasicMaterial({map:new T.CanvasTexture(pool),
        transparent:true,opacity:.42,depthWrite:false,blending:T.AdditiveBlending}),0,.066,entry.z);
    glow.rotation.x=-Math.PI/2;
    const steps=ladder();steps.position.set(0,0,7.72);scene.add(steps);
    const wheel=cheeseWheel();
    const wheels=Array.from({length:4},(_,i)=>{
        const obj=wheel.clone();scene.add(obj);
        if(i===3)obj.material=obj.material.map(()=>new T.MeshStandardMaterial({
            map:surface('gold'),bumpMap:surface('gold'),bumpScale:.017,
            color:0xffedb3,metalness:.46,roughness:.27,emissive:0x8b4906,emissiveIntensity:.4
        }));
        return {obj,halo:band(0,0,.72,amber)};
    });
    const carried=wheel.clone();carried.scale.setScalar(.38);scene.add(carried);
    carried.children[0].visible=false;
    // Molded glass heel, shoulder and rolled lip. All five bottles share geometry.
    const profile=[[0,0],[.106,0],[.13,.012],[.138,.035],[.138,.35],[.134,.39],
        [.123,.42],[.086,.46],[.061,.48],[.052,.51],[.049,.65],[.061,.655],
        [.061,.688],[.055,.697],[.04,.697],[.04,.65]];
    const glassGeo=new T.LatheGeometry(profile.map(pair=>new T.Vector2(...pair)),28);
    const greenGlass=new T.MeshPhysicalMaterial({color:0x38634a,roughness:.17,clearcoat:.85,
        clearcoatRoughness:.09,transparent:true,opacity:.82});
    const liquor=new T.MeshStandardMaterial({color:0x423419,roughness:.15});
    const paper=textured('wood',0xffe4ae,.005);
    const prototype=new T.Group();
    mesh(prototype,glassGeo,greenGlass,0,0,0);
    mesh(prototype,new T.CylinderGeometry(.124,.124,.32,24),liquor,0,.185,0);
    mesh(prototype,new T.CylinderGeometry(.043,.039,.087,16),wood,0,.686,0);
    mesh(prototype,new T.CylinderGeometry(.14,.14,.16,28,1,true),paper,0,.218,0);
    for(const y of [.155,.282])mesh(prototype,new T.CylinderGeometry(.141,.141,.009,28,1,true),brass,0,y,0);
    mesh(prototype,new T.CylinderGeometry(.044,.044,.012,16),oak,0,.22,.14).rotation.x=Math.PI/2;
    const bottles=Array.from({length:5},()=>{
        const obj=prototype.clone();scene.add(obj);
        obj.traverse(part=>{part.castShadow=part.isMesh;});
        return obj;
    });
    // Each broken bottle reuses its own small set of green glass fragments.
    const chipGeo=new T.TetrahedronGeometry(1);
    const chips=bottles.map(()=>Array.from({length:14},(_,i)=>{
        const chip=mesh(scene,chipGeo,greenGlass,0,0,0);
        chip.scale.set(.032+i%3*.014,.012,.081);
        return chip;
    }));
    function breakBottle(b){
        b.brokenAt=elapsed;
        gameSfx.heistSound('shatter');
    }
    const vents=[-1,1].map(()=>{
        const v=new T.Group();scene.add(v);
        mesh(v,new T.BoxGeometry(1.15,.03,1.2),new T.MeshBasicMaterial({color:0x0b0908}),0,.015,0);
        const parts=vent();v.add(parts.frame);
        const lid=new T.Group();lid.position.set(0,.05,-.58);lid.add(parts.lid);v.add(lid);
        return {v,lid};
    });
    const guards=Array.from({length:4},(_,i)=>{
        const body=new T.Group();scene.add(body);body.scale.setScalar(.21);
        for(const kind of new Set([guardKind(i,0),guardKind(i,1)])){
            ratTemplate(kind).then(template=>{
                const model=clone(template);
                model.name=kind;
                model.traverse(part=>{if(part.isMesh)part.castShadow=true;});
                model.visible=kind===guardKind(i,game.level);
                body.add(model);
            });
        }
        const coneGeo=new T.CircleGeometry(1,32);
        const cone=mesh(scene,coneGeo,new T.MeshBasicMaterial({color:0xff8d45,side:T.DoubleSide,
            transparent:true,opacity:.27,depthWrite:false}),0,.049,0);
        cone.frustumCulled=false;
        const tag=new T.Sprite(new T.SpriteMaterial({depthTest:false,transparent:true}));
        tag.renderOrder=5;tag.onBeforeRender=markSpeech;scene.add(tag);
        return {body,cone,tag,sleepZs:null,ratContainer:body,get isSleeping(){return game.guards[i]?.sleep;}};
    });
    const speech=new Map();
    let voicedChat=null, voicedTurn=-1;
    const badges=new Map();
    function badge(label){
        if(!badges.has(label)){
            const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
            const ctx=canvas.getContext('2d');
            ctx.fillStyle='#21150eed';ctx.beginPath();ctx.arc(48,48,42,0,Math.PI*2);ctx.fill();
            ctx.fillStyle=label==='!'?'#ff7651':'#ffdc88';ctx.font='bold 62px Georgia';
            ctx.textAlign='center';ctx.fillText(label,48,69);
            const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;badges.set(label,map);
        }
        return badges.get(label);
    }
    let elapsed=0;
    const still=window.matchMedia('(prefers-reduced-motion: reduce)');
    function illuminate(red){
        lamps.forEach(({light,glass},i)=>{
            const phase=elapsed+i*17;
            const flutter=still.matches?1:1+.055*Math.sin(phase*8.7)+.038*Math.sin(phase*14.1)
                -.22*Math.pow(Math.max(0,Math.sin(phase*1.08)),38);
            light.color.setHex(red?0xff2410:0xffa544);
            light.intensity=red?24+(still.matches?0:7*Math.sin(elapsed*6)):15*flutter;
            glass.color.setHex(red?0xff5621:0xffcf61).multiplyScalar(flutter);
        });
    }
    function draw(p){
        near.position.x=p.x;near.position.z=p.z;
        echo.visible=!!game.sound;
        if(game.sound){
            const {x,z,life,radius}=game.sound;
            echo.position.set(x,.063,z);
            echo.scale.setScalar(.25+Math.min(radius,5)*(1-life/.72));
            echo.material.opacity=life*.52;
        }
        const red=game.lockdown;
        ambient.color.setHex(red?0xff8672:0xb9b2bd);
        key.color.setHex(red?0xff9a78:0xe6d3c4);
        illuminate(red);
        fixtures.forEach((obj,i)=>{
            const b=game.boxes[i];if(b.type==='gate'||b.type==='shutter')obj.position.y=T.MathUtils.lerp(obj.position.y,b.open?-1.6:0,.23);
        });
        [...game.cheeses,game.gold].forEach((c,i)=>{
            const {obj,halo}=wheels[i];
            obj.visible=halo.visible=!c.taken;
            obj.position.set(c.x,.034,c.z);halo.position.set(c.x,.052,c.z);
        });
        carried.visible=!!game.carry;
        carried.material=game.carry?.gold?wheels[3].obj.material:wheel.material;
        carried.position.set(p.x,.62+(p.y||0),p.z);
        bottles.forEach((obj,i)=>{
            const b=game.bottles[i],age=b.used?elapsed-b.brokenAt:-1;
            obj.visible=!b.used;
            obj.position.set(b.x,.01,b.z);
            chips[i].forEach((chip,j)=>{
                chip.visible=age>=0&&age<1.4;
                if(!chip.visible)return;
                const a=j*2.4,duration=.36+.085*(j%5);
                const u=Math.min(1,age/duration),r=(.3+.11*(j%6))*u*(2-u);
                chip.position.set(b.x+r*Math.cos(a),.055+.26*(j%3+1)*4*u*(1-u),b.z+r*Math.sin(a));
                chip.rotation.set(Math.sin(u*Math.PI)*j,a+u*5,0);
                chip.scale.set(.032+j%3*.014,.012,.081).multiplyScalar(1-T.MathUtils.smoothstep(age,1,1.4));
            });
        });
        vents.forEach(({v},i)=>v.position.set(game.vents[i].x,0,game.vents[i].z));
        guards.forEach((guard,i)=>{
            const {body,cone,tag}=guard;
            const g=game.guards[i];
            body.visible=!!g;cone.visible=!!g&&!g.sleep;tag.visible=false;tag.renderOrder=5;
            if(guard.sleepZs)guard.sleepZs.group.visible=false;
            if(!g)return;
            body.position.set(g.x,.14+.02*Math.sin(elapsed*13+i),g.z);
            body.rotation.y=g.yaw+Math.PI;
            if(g.sleep){
                if(!guard.sleepZs){
                    guard.sleepZs=makeSleepZs();
                    scene.add(guard.sleepZs.group);
                }
                guard.sleepZs.group.position.set(g.x,.25,g.z);
                tickSleepZs(guard.sleepZs,elapsed);
                return;
            }
            const chat=game.chat;
            if(chat?.pair.includes(g)){
                cone.visible=false;
                const turn=game.chatTurn;
                if(g===chat.pair[turn] && dist(p,g)<=SPEECH_HEAR_RANGE){
                    const line=t('heist.chat'+(chat.exchange*2+turn));
                    const color=ratChatColors[[3,5,6,1][i]];
                    const key=speechCacheKey(line,color);
                    tag.material.map=speech.get(key) || rememberSpeechTexture(speech,key,
                        paintSpeechTexture(line,color,{compact:true}));
                    tag.scale.set(1.85,.925,1);
                    tag.renderOrder=SPEECH_RENDER_ORDER;
                    tag.position.set(g.x,.96,g.z);
                    tag.visible=true;
                }
                return;
            }
            const label=g.suspicion>.45?'!':g.suspicion>0||g.search>0?'?':'';
            if(label){
                tag.scale.set(.61,.61,1);
                tag.material.map=badge(label);tag.visible=true;tag.position.set(g.x,1.03,g.z);
            }
            cone.position.set(g.x,.046,g.z);
            const a=cone.geometry.attributes.position;
            for(let j=0;j<=32;j++){
                const angle=g.yaw+g.width*(j/16-1),x=Math.sin(angle),z=Math.cos(angle);
                const reach=rayRange(g,x,z,g.range,game.boxes);
                a.setXYZ(j+1,x*reach,0,z*reach);
            }
            a.needsUpdate=true;
            cone.material.color.setHex(g.suspicion>.2?0xff3020:g.scout?0xffce54:0xff8040);
            cone.material.opacity=.24+.36*g.suspicion;
        });
    }
    function reset(level){
        vents.forEach(({lid})=>lid.rotation.x=0);
        game.reset(level);
        guards.forEach(({body},i)=>body.children.forEach(model=>model.visible=model.name===guardKind(i,level)));
        fixtures.forEach((obj,i)=>{
            const b=game.boxes[i];
            obj.position.set(b.x,b.open?-1.6:0,b.z);
            if(b.type==='shelf')obj.rotation.y=b.hx>1 ? Math.PI/2 : 0;
        });
        draw(entry);
    }
    function update(dt,p,player,useLabel){
        elapsed+=dt;
        const bank=game.bank,carry=game.carry;
        const result=game.update(dt,p,player.isSneaking,player.isRunning,player.isMoving);
        if(game.chat){
            const turn=game.chatTurn;
            if(voicedChat!==game.chat || voicedTurn!==turn){
                voicedChat=game.chat;
                voicedTurn=turn;
                gameSfx.playRatSqueak(game.chat.pair[turn]);
            }
        }
        if(game.tick!==null)gameSfx.heistCountdown(game.tick);
        if(game.creak)gameSfx.woodCreak();
        if(game.bank>bank){
            gameSfx.tutorialSound('success');
            if(game.bank===3)gameSfx.heistSound('door');
        }else if(!carry&&game.carry)gameSfx.heistSound('swipe');
        draw(p);
        const action=game.action===entry?'leave':game.vents.includes(game.action)?'vent':'bottle';
        const destination=game.carry?entry:game.bank>=3?game.gold:game.cheeses.filter(c=>!c.taken)
            .sort((a,b)=>dist(a,p)-dist(b,p))[0];
        const cue=game.action?useLabel+'  '+t('heist.'+action):
            t('heist.'+(game.noticeTime>0?game.notice:game.carry?'carry':game.lockdown?'recover':game.bank>=3?'vault':game.time%10<5?'tip':'hide'));
        return {result,cue,destination,reveal:bank===2 && game.bank===3 && !result};
    }
    function animateShot(dt,p,vent,openness){
        elapsed+=dt;
        vents.forEach(({lid},i)=>{
            lid.rotation.x=game.vents[i]===vent?-openness*1.37:0;
        });
        draw(p);
        if(!vent)wheels[3].halo.visible=false;
    }
    // Cut away foreground cover only for the camera. Keep the collision map intact.
    function film(eye,aim){
        guards.forEach(({tag,cone})=>{tag.visible=cone.visible=false;});
        const dx=eye.x-aim.x,dz=eye.z-aim.z;
        fixtures.forEach((obj,i)=>{
            obj.visible=rayRange(aim,dx,dz,1,[game.boxes[i]],.18)>=1;
        });
    }
    function restoreCover(){fixtures.forEach(obj=>obj.visible=true);}
    return {scene,game,guards,reset,update,animateShot,breakBottle,film,restoreCover};
}
