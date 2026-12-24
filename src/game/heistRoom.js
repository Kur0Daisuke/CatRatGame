import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {textured,surface} from '../systems/surfaces.js';
import {cheeseWheel} from './cheese.js';
import {makeSleepZs,tickSleepZs} from './ratSleep.js';
import {Heist,guardKind} from './heist.js';
import {ratTemplate} from './rat.js';
import {entry,rayRange,dist,layout} from './heistRules.js';
import {gameSfx} from '../systems/gameSfx.js';
import {t} from '../i18n/index.js';
import {SPEECH_HEAR_RANGE,SPEECH_RENDER_ORDER} from '../ui/speechBubble.js';
import {ratChatColors,paintSpeechTexture,rememberSpeechTexture,speechCacheKey} from '../ui/speechCache.js';

export function createHeistRoom(){
    const game=new Heist(),scene=new T.Scene();
    scene.background=new T.Color(0x1b120f);
    const cube=new T.BoxGeometry(),wood=textured('wood',0xc79260),oak=textured('wood',0x73513b);
    const metal=new T.MeshStandardMaterial({color:0x504b44,roughness:.5,metalness:.35});
    const brass=new T.MeshStandardMaterial({color:0xc9974c});
    const amber=new T.MeshBasicMaterial({color:0xffcf61});
    const teal=new T.MeshBasicMaterial({color:0x78fff4});
    const earth=textured('ground',0xdcc2a2),stone=textured('wall',0xbca391);
    function mesh(parent,geo,mat,x,y,z){
        const obj=new T.Mesh(geo,mat);parent.add(obj);obj.position.set(x,y,z);return obj;
    }
    function box(parent,mat,x,y,z,w,h,d){
        const obj=mesh(parent,cube,mat,x,y,z);obj.scale.set(w,h,d);return obj;
    }
    function band(x,z,r,mat){
        const obj=mesh(scene,new T.RingGeometry(r-.055,r,48),mat,x,.054,z);
        obj.rotation.x=-Math.PI/2;return obj;
    }
    function lit(x,z,color,power){
        const bulb=new T.PointLight(color,power,8,1.75);
        bulb.position.set(x,2.35,z);scene.add(bulb);return bulb;
    }
    const ambient=new T.HemisphereLight(0xffe6c5,0x95725a,1.32);
    scene.add(ambient);
    const key=new T.DirectionalLight(0xffebcb,1.15);key.position.set(-5,9,4);scene.add(key);
    const floor=new T.PlaneGeometry(19,17);
    const uv=floor.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*7,uv.getY(i)*6);
    mesh(scene,floor,earth,0,0,0).rotation.x=-Math.PI/2;
    for(let i=-14;i<=14;i++){
        box(scene,i%3?wood:oak,i*.62,.012,0,.59,.024,1.5);
        if(i && Math.abs(i)<13)box(scene,i%4?wood:oak,0,.013,i*.62,1.66,.026,.59);
    }
    const fixtures=layout(()=>.99).map(b=>{
        const obj=new T.Group();scene.add(obj);obj.position.set(b.x,0,b.z);
        const w=b.hx*2,d=b.hz*2;
        if(b.type==='wall'){
            box(obj,stone,0,.88,0,w,1.76,d);
            box(obj,oak,0,1.77,0,w+.08,.1,d+.08);
            for(let j=-8;j<=8;j+=2)box(obj,wood,w>d?j:0,.96,w>d?0:j,.46,1.94,.46);
        }else if(b.type==='crate'){
            box(obj,wood,0,.465,0,.92,.93,.92);
            for(const s of [-1,1]){
                box(obj,oak,s*.395,.48,0,.1,.97,.98);
                box(obj,oak,0,.48,s*.395,.98,.97,.1);
            }
            box(obj,oak,0,.957,0,1.16,.05,.105).rotation.y=.78;
        }else if(b.type==='shelf'){
            box(obj,oak,0,.64,0,w,1.28,d);
            for(const h of [.12,.71,1.36])box(obj,wood,0,h,0,w+.1,.09,d+.1);
            for(const s of [-1,1])box(obj,brass,0,1.42,s*(d*.5-.09),w,.045,.08);
            if(w>.7 && d>2)for(let i=-1;i<=1;i++){
                box(obj,oak,0,1.62,i*.98,.59,.4,.72);
                box(obj,brass,0,1.835,i*.98,.59,.035,.09);
            }
        }else{
            for(let i=-4;i<=4;i++)box(obj,metal,w*i/9,.72,0,.082,1.44,d);
            for(const y of [.25,1.32])box(obj,brass,0,y,0,w,.105,d+.04);
        }
        return obj;
    });
    const echo=band(0,0,1,new T.MeshBasicMaterial({color:0xffdc94,transparent:true,depthWrite:false}));
    const lamps=[];
    for(const x of [-8.55,8.55])for(const z of [-6,0,6]){
        const glass=amber.clone();
        lamps.push({light:lit(x,z,0xffb04b,10),glass});
        box(scene,metal,x,1.32,z,.32,.8,.36);
        box(scene,glass,x-Math.sign(x)*.14,1.32,z,.21,.52,.27);
    }
    lit(0,entry.z,0x6fe9ec,9);lit(0,-6.6,0xffac22,11);
    band(0,entry.z,1.16,teal);
    for(const x of [-.52,.52])box(scene,wood,x,.96,7.78,.13,1.92,.16);
    for(let j=0;j<6;j++)box(scene,wood,0,.2+j*.31,7.78,1.08,.093,.14);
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
        const obj=prototype.clone();scene.add(obj);return obj;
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
        box(v,new T.MeshBasicMaterial({color:0x100e0c}),0,.026,0,1.15,.05,1.2);
        const lid=new T.Group();lid.position.set(0,.06,-.58);v.add(lid);
        for(const x of [-.54,.54])box(lid,metal,x,.02,.58,.08,.07,1.21);
        for(let i=-3;i<=3;i++)box(lid,brass,0,.02,.58+i*.17,1,.055,.055);
        return {v,lid};
    });
    const guards=Array.from({length:4},(_,i)=>{
        const body=new T.Group();scene.add(body);body.scale.setScalar(.21);
        for(const kind of new Set([guardKind(i,0),guardKind(i,1)])){
            ratTemplate(kind).then(template=>{
                const model=clone(template);
                model.name=kind;
                model.visible=kind===guardKind(i,game.level);
                body.add(model);
            });
        }
        const coneGeo=new T.CircleGeometry(1,32);
        const cone=mesh(scene,coneGeo,new T.MeshBasicMaterial({color:0xff8d45,side:T.DoubleSide,
            transparent:true,opacity:.27,depthWrite:false}),0,.049,0);
        cone.frustumCulled=false;
        const tag=new T.Sprite(new T.SpriteMaterial({depthTest:false,transparent:true}));
        tag.renderOrder=5;scene.add(tag);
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
            light.color.setHex(red?0xff2410:0xffb04b);
            light.intensity=red?15+(still.matches?0:5*Math.sin(elapsed*6)):10*flutter;
            glass.color.setHex(red?0xff5621:0xffcf61).multiplyScalar(flutter);
        });
    }
    function draw(p){
        echo.visible=!!game.sound;
        if(game.sound){
            const {x,z,life,radius}=game.sound;
            echo.position.set(x,.063,z);
            echo.scale.setScalar(.25+Math.min(radius,5)*(1-life/.72));
            echo.material.opacity=life*.52;
        }
        const red=game.lockdown;
        ambient.color.setHex(red?0xff8672:0xffe6c5);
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
            obj.rotation.y=b.type==='shelf' && b.hx>1 ? Math.PI/2 : 0;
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
