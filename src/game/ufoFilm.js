import * as T from 'three';
import {t} from '../i18n/index.js';
import {gameSfx} from '../systems/gameSfx.js';
import {applyTerrainPose,sampleTerrainHeight as ground} from '../core/collision.js';
import {DECK} from '../systems/ufoDeckRules.js';
import {yardLamps} from '../world/yardLamps.js';
import {pawlPortrait} from '../ui/pawlPortrait.js';
import {createFilm} from './casinoFilm.js';

const {smoothstep:smooth,lerp}=T.MathUtils,TAU=Math.PI*2;
/** Shots that play inside the ship. */
const ABOARD=new Set(['wheel','wall','box','rules','cleaner','leap']);

/**
 * Every film about the Harvester. `ufo.stage` puts the ship where a shot wants it, and the cat is a player like any other.
 * Shots are laid out around the cat and the ship when a film starts, so they fit every garden.
 */
export function createUfoFilm({scene,camera,player,ufo,environment,house,isClear,getRats,keys}){
    const films={},during={},cues={},cat=player.container,home=new T.Vector3(),back=new T.Vector3(),eye=new T.Vector3(),aim=new T.Vector3(),hidden=[];
    let shake=0,place={x:0,z:0},dir={x:0,z:1},side={x:1,z:0},yaw=0,twist=null,rider=null,cast={},flash=0,roof=0,done=null;
    const film=createFilm({films,cues,during,text:id=>id==='back'||id==='stranger'?t('ufo.film.'+id,{twist:t('ufo.twist.'+twist)}):t('ufo.film.'+id,keys()),wait:()=>!rider||rider.ready});
    const wash=document.createElement('div');wash.className='ufo-flash';wash.hidden=true;document.body.append(wash);

    // A film needs a lamp, also at three in the morning.
    const lamp=yardLamps(scene).add(0xffd9b0,11,1.2,0);
    /** A point `ahead` metres from `p` toward the ship and `across` to its side. */
    const at=(p,ahead,across,up)=>{const x=p.x+dir.x*ahead+side.x*across,z=p.z+dir.z*ahead+side.z*across;return [x,ground(x,z)+up,z];};
    const ship=(x,y,z,options)=>ufo.stage({x,y:ground(x,z)+y,z,...options});
    /** Puts the cat down. `turn` is measured from the way to the ship. */
    function pose(ahead=0,turn=0,up=0,across=0){
        const [x,y,z]=at(home,ahead,across,up);cat.visible=true;cat.position.set(x,0,z);applyTerrainPose(cat,yaw+turn,0);cat.position.y=y;
        if(player.catModel){player.catModel.position.y=0;player.catModel.rotation.set(0,0,0);}
    }
    const shot=(id,seconds,a,b,c,d,run,cue)=>{during[id]=run??(()=>{});cues[id]=()=>{shake=0;cue?.();};return [id,seconds,a,b,c,d];};
    const hover=({over:above=place,...options}={})=>(u,dt,time)=>{pose();ship(above.x,5.5+.15*Math.sin(time*3),above.z,{beam:'scan',...options});};
    const gone=()=>{pose();ufo.stage(null);};

    // --- the shots ------------------------------------------------------------------------------------------------
    const quiet=id=>shot(id,4.2,at(home,-4.4,1.2,.75+roof),at(home,-3.6,.7,.62+roof),at(home,7,0,3.4),at(home,7,0,4.4),u=>{pose();ufo.stage(null);ufo.flicker(u);},()=>gameSfx.harvesterCue('scan'));
    /** Two rats who asked for this. */
    function crowd(id){
        const rat=getRats().filter(r=>r.ratModel&&!r.isConsumed&&!r.isAbducted).sort((a,b)=>a.ratContainer.position.distanceToSquared(home)-b.ratContainer.position.distanceToSquared(home))[0];
        if(!rat)return null;
        const p=rat.ratContainer.position,h=rat.headingYaw??0,near=(d,s,up)=>{const x=p.x+Math.sin(h)*d+Math.cos(h)*s,z=p.z+Math.cos(h)*d-Math.sin(h)*s;return [x,ground(x,z)+up,z];};
        return shot(id,4.2,near(1.9,.7,.3),near(1.35,.35,.26),near(0,0,.2),near(0,0,.24),u=>{gone();if(rat.ratModel)rat.ratModel.rotation.x=-.4*smooth(u,.1,.4);},()=>gameSfx.playRatSqueak());
    }
    const descend=id=>shot(id,4.8,at(place,-7.5,3.4,1+roof),at(place,-6.6,2,.7+roof),at(place,0,0,8),at(place,0,0,4.6),(u,dt,time)=>{
        pose();const k=1-smooth(u,.05,.78);ship(place.x+dir.x*k*16,5.5+k*13,place.z+dir.z*k*16,{beam:u>.8?'scan':'off',tilt:-.35*k*(1-u)});ufo.flicker(1-u*.7);shake=u>.72&&u<.86?.06:.012*(1-k);
    },()=>{gameSfx.playUfoEnter();gameSfx.harvesterCue('arrival');});
    /** It passes right over the ears. */
    const flyby=id=>shot(id,4,at(home,-3.4,.8,.5+roof),at(home,-2.9,.5,.42+roof),at(home,6,0,5),at(home,9,0,4.2),u=>{
        pose();const k=lerp(-26,14,smooth(u,0,.9)),[x,,z]=at(home,k,0,0);ship(x,4.6+1.2*u,z,{beam:'off',tilt:.12});shake=Math.max(0,.09-.012*Math.abs(k));
    },()=>gameSfx.playUfoEnter());
    const face=(id,mood=0)=>shot(id,3.6,at(home,1.75,.55,.42),at(home,1.15,.25,.36),at(home,0,0,.3),at(home,0,0,.32),(u,dt,time)=>{
        pose();ship(place.x,5.5,place.z,{beam:'scan'});if(player.catModel)player.catModel.rotation.x=-.1*smooth(u,.2,.5)*(1-mood);
    },()=>gameSfx.playMeow());
    const over=(id,p,seconds,options)=>shot(id,seconds,at(p,-5.4,2.2,4.6),at(p,-3.8,1.2,3.2),at(p,0,0,.3),at(p,0,0,.5),hover({visit:true,...options}),()=>gameSfx.harvesterCue('warning'));
    const close=(id,p,seconds)=>shot(id,seconds,at(p,-3.3,1.4,.8),at(p,-2.5,-.4,1.1),at(p,0,0,.75),at(p,0,0,.85),hover({visit:true}),()=>gameSfx.playBubblePop());
    const cores=id=>shot(id,4.4,at(place,-4.6,2.4,3.4),at(place,-4.1,-2.2,3.9),at(place,0,0,5),at(place,0,0,5),(u,dt,time)=>{pose();ship(place.x,5.5,place.z,{beam:'off',red:true});shake=.012;},()=>gameSfx.harvesterCue('detected'));
    const deckShot=(id,seconds,a,b,c,d,cue)=>shot(id,seconds,a,b,c,d,()=>{cat.visible=true;cat.position.set(DECK.start.x,0,DECK.start.z);cat.rotation.set(0,Math.PI,0);},cue);

    /** Open ground for the cat and the ship, away from Casa Gato and from trees. Null if the garden has none. */
    function clearing(casa){
        const far=(p,list,gap)=>list.every(o=>Math.hypot(o.x-p.x,o.z-p.z)>gap);
        for(let i=0;i<500;i++){
            const a=Math.random()*TAU,r=13+Math.random()*16,b=Math.random()*TAU,c={x:casa.x+Math.sin(a)*r,z:casa.z+Math.cos(a)*r},q={x:c.x+Math.sin(b)*6.5,z:c.z+Math.cos(b)*6.5},gap=5.5-i*.006;
            if([c,q].every(p=>Math.hypot(p.x-casa.x,p.z-casa.z)>11&&isClear(p)&&far(p,environment().trees,gap)&&far(p,environment().bushes,gap*.45)))return [c,q];
        }
        return null;
    }
    function lay(p){
        back.copy(cat.position);home.copy(cat.position);place={x:p.x,z:p.z};
        const casa=house(),near=q=>casa&&Math.hypot(casa.x-q.x,casa.z-q.z)<9,open=near(home)||near(place)?clearing(casa):null;
        if(open){home.set(open[0].x,0,open[0].z);place=open[1];}
        let dx=p.x-home.x,dz=p.z-home.z;const d=Math.hypot(dx,dz);
        if(d<.5){dx=Math.sin(player.headingYaw);dz=Math.cos(player.headingYaw);}else{dx/=d;dz/=d;}
        dir={x:dx,z:dz};side={x:dz,z:-dx};yaw=Math.atan2(dx,dz);
        // Too near for a good picture of both.
        if(d<4){const [x,,z]=at(home,6,0,0);place={x,z};}
        player.headingYaw=yaw;
        // Over the roof of Casa Gato instead of through it.
        roof=casa&&Math.hypot(casa.x-home.x,casa.z-home.z)<7?2.1:0;
    }

    // --- the films ------------------------------------------------------------------------------------------------
    /** `chapter` tells its part of the story and `teach` how this visit works. `target` is something the cat has to go to. */
    function arrival({kind,chapter,target,teach,known,bare}){
        const p=target??place,list=[];
        if(chapter===0)list.push(quiet('quiet'),crowd('chant'),descend('notCheese'),face('yours'));
        else if(chapter===1)list.push(flyby('steered'),...bare?[]:[close('beacon',p,4.4)],face('driving'));
        else if(chapter===2)list.push(quiet('lullaby'),descend('hanging'),face('door'));
        else if(chapter===3)list.push(crowd('spare'),descend('angry'),cores('red'));
        else list.push(flyby(known?'back':'stranger'));
        if(teach){
            if(kind==='rescue')list.push(close('howRescue',p,5.2));
            if(kind==='sabotage')list.push(over('howSabotage',p,5.4));
            if(kind==='heist')list.push(over('howHeist',p,4.2,{beam:'abduct',over:p}));
            if(kind==='showdown')list.push(over('howLure',p,4.8,{ring:p}),shot('howParry',5.4,at(place,-9,2.6,1.3+roof),at(place,-8.2,1.9,1.1+roof),at(place,-3.4,0,.75),at(place,-3.2,0,.7),(u,dt,time)=>{const [cx,,cz]=at(place,-4.6,0,0);cat.visible=true;cat.position.set(cx,0,cz);applyTerrainPose(cat,yaw,0);cat.position.y+=Math.max(0,Math.sin((time-1.7)*3.4))*(time>1.7&&time<2.7?.9:0);ship(place.x,lerp(5.5,1.7,smooth(u,.55,.72)),place.z,{beam:'off',tilt:.3*smooth(u,.55,.72)});},()=>gameSfx.harvesterCue('emp')));
        }
        return list.filter(Boolean);
    }
    const boarding=(chapter,teach)=>[
        shot('rise',3.2,at(place,-2.6,1.1,.35),at(place,-2.1,.7,.3),at(place,0,0,.8),at(place,0,0,4.4),u=>{
            const y=4.1*smooth(u,.08,.95);cat.visible=y<3.9;cat.position.set(place.x,ground(place.x,place.z)+y,place.z);cat.rotation.set(.25*Math.sin(u*9),yaw+u*2.4,.2*Math.sin(u*7));ship(place.x,5.4,place.z,{beam:'abduct'});
        },()=>{gameSfx.harvesterCue('lift');gameSfx.playMeow();}),
        ...(chapter===2?[
            deckShot('wheel',4.4,[-.9,1.45,-3.6],[-1.75,1.05,-4.7],[-3.5,.75,-7],[-3.6,.62,-7.2],()=>gameSfx.creak?.({x:0,y:0,z:0})),
            deckShot('wall',5,[1.1,1.5,-5.3],[3.1,1.6,-4.5],[3,1.85,-8.6],[6,1.8,-6.6],()=>gameSfx.heartChime()),
            deckShot('box',4.2,[-1.7,1.5,-4.4],[-.7,1.15,-4.9],[0,.85,-7.8],[0,.85,-7.8],()=>gameSfx.harvesterCue('detected'))
        ]:[]),
        ...(teach?[deckShot('rules',5.4,[0,2.7,8.3],[2.6,2.9,7.6],[0,.3,1.5],[0,.4,-1.5],()=>gameSfx.harvesterCue('warning')),
            deckShot('cleaner',5,[2.4,.75,-5.6],[2.9,.5,-6.1],[4.4,.15,-4.6],[4.7,.15,-4.4],()=>gameSfx.harvesterCue('scan'))]:[])
    ];
    /** Out of the hatch, a very long way down, and on all four feet. */
    const escape=()=>[
        shot('leap',1.7,[2.1,.95,4.9],[1.6,.75,5.4],[0,.35,6.9],[0,.25,DECK.hatch.z],u=>{cat.visible=u<.86;cat.position.set(0,.55*Math.sin(Math.PI*Math.min(1,u*1.15))-(u>.7?(u-.7)*3:0),lerp(5.6,DECK.hatch.z,smooth(u,.1,.7)));cat.rotation.set(0,0,0);},()=>gameSfx.playJump()),
        shot('fall',3.4,at(place,-3.4,1.4,.35),at(place,-2.5,1,.4),at(place,0,0,5.2),at(place,0,0,.45),(u,dt,time)=>{
            const y=4.6*(1-smooth(u,.05,.9)**1.5);cat.visible=true;cat.position.set(place.x,ground(place.x,place.z)+y,place.z);cat.rotation.set(y>.05?u*TAU*2:0,yaw+Math.PI,0);ship(place.x,5.6+3*u*u,place.z,{beam:'off',tilt:.22*Math.sin(time*14)*(1-u)});
            if(y<.05&&!cast.landed){cast.landed=true;player.catVfx?.spawnLandingSmoke(cat.position);gameSfx.playLand();shake=.07;}
        },()=>{cast.landed=false;gameSfx.harvesterCue('overload');})
    ];
    const goodbye=known=>[
        shot(known?'offItGoes':'offUnknown',4,at(place,-4.6,1.4,.7),at(place,-4.2,1,.6),at(place,3,0,1.9),at(place,9,0,5),(u,dt,time)=>{
            cat.visible=true;cat.position.set(place.x,ground(place.x,place.z),place.z);applyTerrainPose(cat,yaw,0);const k=smooth(u,.25,1);ship(place.x+dir.x*(9+k*k*30),5+k*k*13,place.z+dir.z*(9+k*k*30),{beam:'off',tilt:-.3*k});
        },()=>gameSfx.playUfoFlyaway())
    ];
    /** Whoever was in a bubble runs, and the ship goes home without them. */
    const away=(id,chapter)=>[
        shot(id,4.2,at(home,-3,1.1,.55),at(home,-2.6,.7,.5),at(home,2,0,1.2),at(home,6,0,6),u=>{pose();const k=smooth(u,.15,1);ship(place.x+dir.x*k*k*36,5.5+k*k*17,place.z+dir.z*k*k*36,{beam:'off',tilt:-.32*k});},()=>gameSfx.playUfoFlyaway()),
        ...(chapter===null?[]:[face(chapter?'notAlone':'thanks',1)])
    ];
    /** The last core goes. The cat does not look back. */
    function crash({ending,known}){
        const low=ground(place.x,place.z),list=[
            shot('burst',2.6,at(place,-4.4,1.6,2.6),at(place,-3.6,-1.4,2.2),at(place,0,0,2.4),at(place,0,0,3.4),(u,dt,time)=>{pose(-2);ship(place.x,2+2.6*smooth(u,0,.8),place.z,{beam:'off',red:u<.7,tilt:.35*Math.sin(time*23)*(1-u*.5),smoke:true});shake=.05+.05*u;},()=>{gameSfx.harvesterCue('finalHit');}),
            shot('cool',4.2,at(home,-4.6,.5,.42),at(home,-4.9,.35,.5),at(home,0,0,.75),at(home,0,0,.85),(u,dt,time)=>{
                const walk=-2.6*u;pose(walk,Math.PI,Math.abs(Math.sin(time*7))*.02);if(player.catModel)player.catModel.rotation.z=.04*Math.sin(time*7);
                const k=smooth(u,.08,.42)**2;ship(place.x,lerp(4.6,1.1,k),place.z,{beam:'off',tilt:.55*k,smoke:true});
                if(k>.98&&!cast.boom){cast.boom=true;flash=1;gameSfx.harvesterCue('groundHit');gameSfx.harvesterCue('boom');player.catVfx?.spawnYardSmoke({x:place.x,y:low,z:place.z},true);}
                shake=cast.boom?Math.max(0,.13-.13*(u-.4)*2.4):0;
            },()=>{cast.boom=false;})
        ];
        if(!ending)return [...list,...goodbye(known)];
        return [...list,...ending==='home'?home_():alone()];
    }
    /** The ship on the ground, tired and humming. */
    const down=(beam='off',lift=0)=>ship(place.x,1.25+lift,place.z,{beam,tilt:.16*(1-Math.min(1,lift))});
    const hum=(id='hum')=>shot(id,4.2,at(place,-4.2,1.6,1.2),at(place,-3.4,1,1),at(place,0,0,1.2),at(place,0,0,1.3),(u,dt,time)=>{pose(0,0,0,-1.1);if(rider)rider.group.visible=false;down(u>.45?'scan':'off');},()=>gameSfx.harvesterCue('scan'));
    /** A picture in a brass frame, from the wall of the ship. */
    let photo=null;
    function frameOf(){
        if(photo)return photo;
        photo=new T.Group();photo.visible=false;scene.add(photo);
        const map=new T.CanvasTexture(Object.assign(document.createElement('canvas'),{width:192,height:192}));map.colorSpace=T.SRGBColorSpace;
        // He sits for it once he is here, a shot before anybody sees the picture.
        photo.userData.paint=()=>{
            if(photo.userData.done||!rider?.ready)return;
            photo.userData.done=true;
            const c=map.image.getContext('2d'),g=c.createLinearGradient(0,0,0,192);g.addColorStop(0,'#e6cf98');g.addColorStop(1,'#b98d57');c.fillStyle=g;c.fillRect(0,0,192,192);rider.group.visible=true;c.drawImage(pawlPortrait(rider),0,0,160,160,6,10,182,182);rider.group.visible=false;map.needsUpdate=true;
        };
        const edge=new T.Mesh(new T.BoxGeometry(.5,.5,.035),new T.MeshStandardMaterial({color:0xb98a45,roughness:.35,metalness:.8})),face_=new T.Mesh(new T.PlaneGeometry(.41,.41),new T.MeshStandardMaterial({map,roughness:.5,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.25}));
        face_.position.z=.019;edge.castShadow=true;photo.add(edge,face_);
        return photo;
    }
    /** Nobody knows the face on the pictures yet. She waits, and she leaves one behind. */
    function alone(){
        const frame=frameOf(),p=at(home,1.5,.1,0),lean=k=>{frame.visible=true;frame.position.set(p[0],p[1]+.24+k,p[2]);frame.rotation.set(-.28,yaw+Math.PI,0,'YXZ');};
        const first=hum(),cue=cues.hum;cues.hum=()=>{cue();frame.userData.paint();};
        return [first,
            shot('nobody',4.8,at(place,-7,3.4,2.4),at(place,-6.2,2.6,1.9),at(place,0,0,1),at(place,0,0,1),(u,dt,time)=>{pose(0,0,0,-1.1);const a=Math.sin(time*1.1)*.5;ship(place.x+a,1.7,place.z,{beam:'scan',tilt:.06*Math.sin(time*1.1)});},()=>gameSfx.harvesterCue('scan')),
            shot('picture',5.2,at(home,-.35,.75,.62),at(home,.15,.5,.5),at(home,1.4,.05,.26),at(home,1.5,.05,.27),(u,dt,time)=>{pose(.2,0,0,-.5);lean(Math.max(0,1-u*4)*1.4);down('off',1+u*2.5);},()=>gameSfx.heartChime()),
            shot('someone',4.8,at(home,-2.9,1,.6),at(home,-2.5,.7,.5),at(home,1,0,.8),at(home,5,0,7),u=>{pose(.2,0,0,-.5);lean(0);const k=smooth(u,.15,1);ship(place.x+dir.x*k*k*26,3.8+k*k*18,place.z+dir.z*k*k*26,{beam:'off',tilt:-.25*k});},()=>gameSfx.playUfoFlyaway())];
    }
    /** The way it should end. `late`: she had to come back for it. */
    function home_(late=false){
        const spot=at(place,-2.1,.9,0),stand=(walk=0)=>{const k=1-walk;rider.group.position.set(spot[0]+side.x*3.2*k,0,spot[2]+side.z*3.2*k);rider.group.position.y=ground(rider.group.position.x,rider.group.position.z);};
        const near=(a,b,up)=>[spot[0]-dir.x*a+side.x*b,ground(spot[0],spot[2])+up,spot[2]-dir.z*a+side.z*b];
        const act=(pose_,talk,turn)=>(u,dt,time)=>{pose(0,.4,0,-1.1);down();rider.group.visible=true;stand(1);rider.pose=pose_;rider.talk=talk?1:0;rider.step=0;rider.group.rotation.y=turn;rider.update(dt,time);};
        const toCam=yaw+Math.PI;
        return [...late?[descend('oneMore')]:[hum()],
            shot('knowHum',4.4,near(3,.2,.6),near(2.2,.1,.5),near(0,0,.34),near(0,0,.34),(u,dt,time)=>{pose(0,.4,0,-1.1);down();rider.group.visible=true;const k=smooth(u,0,.62);stand(k);rider.pose=k<1?'stand':'alarm';rider.step=k<1?1:0;rider.talk=u>.55?1:0;rider.wide=u>.6?.7:0;rider.group.rotation.y=k<1?Math.atan2(-side.x,-side.z):toCam;rider.update(dt,time);},()=>gameSfx.playBubblePop()),
            shot('nana',4.8,near(1.5,-.55,.45),near(1.2,-.35,.42),near(0,0,.36),near(0,0,.38),act('explain',true,toCam-.3),()=>gameSfx.playLaugh()),
            shot('looking',5.4,near(4.4,2.6,1.3),near(3.6,1.6,1.1),at(place,-.6,0,.8),at(place,-.3,0,1),(u,dt,time)=>{act('grin',false,yaw)(u,dt,time);down('scan');},()=>gameSfx.heartChime()),
            shot('rematch',5,near(1.6,-.9,.5),near(1.4,-.6,.48),near(0,-.1,.32),near(0,-.1,.34),act('point',true,toCam-.5),()=>gameSfx.playLaugh()),
            shot('goodbye',5,at(home,-3.6,.9,.6),at(home,-3.1,.6,.5),at(home,2,0,1.4),at(home,5,0,8),(u,dt,time)=>{pose(0,0,0,-.4);const k=smooth(u,.2,1);rider.group.visible=u<.14;ship(place.x+dir.x*k*k*26,1.3+4*smooth(u,0,.3)+k*k*18,place.z+dir.z*k*k*26,{beam:u<.2?'abduct':'scan',tilt:-.25*k});},()=>gameSfx.playUfoFlyaway())
        ];
    }

    // --- playing them -----------------------------------------------------------------------------------------------
    function reveal(){for(const mesh of hidden)mesh.visible=true;hidden.length=0;}
    /** Leaves between the camera and what it looks at are hidden for one shot. */
    function clear(){
        reveal();
        const dx=aim.x-eye.x,dz=aim.z-eye.z,length=Math.hypot(dx,dz)||1;
        for(const item of [...environment().trees,...environment().bushes]){
            const view=item.mesh??item.view;if(!view?.visible)continue;
            const x=item.x-eye.x,z=item.z-eye.z,along=(x*dx+z*dz)/length,across=Math.abs(x*dz-z*dx)/length;
            if(along>-1&&along<Math.min(length,9)&&across<.9+(item.coverRadius??item.trunkRadius??.4)){view.visible=false;hidden.push(view);}
        }
    }
    function finish(){
        reveal();flash=shake=lamp.intensity=0;if(photo)photo.visible=false;wash.hidden=true;if(rider)rider.group.visible=false;ufo.stage(null);
        cat.visible=true;if(player.catModel){player.catModel.rotation.set(0,0,0);player.catModel.position.y=0;}
        cat.position.set(back.x,0,back.z);applyTerrainPose(cat,player.headingYaw,0);
        const next=done;done=null;next?.();
    }
    return {
        get active(){return film.active;},
        /** True while the picture shows the inside of the ship. */
        get aboard(){return ABOARD.has(film.shot);},
        /** `name` is a film below, `p` where the ship is. */
        play(name,p,options,onDone){
            film.stop();reveal();lay(p);twist=options.twist;done=onDone;
            films.now={arrival,boarding:o=>boarding(o.chapter,o.teach),escape:()=>escape(),reunion:()=>home_(true),rescue:o=>away('free',o.chapter),sabotage:o=>away('leash',o.chapter),crash:o=>crash(o)}[name](options);
            film.start('now',finish);
        },
        cast(who){rider=who;},
        frame(dt){
            flash=Math.max(0,flash-dt*1.1);wash.hidden=flash<=0;wash.style.opacity=flash;
            const cut=film.frame(dt,eye,aim,camera.aspect);
            if(!film.active)return;
            if(!this.aboard){if(cut)clear();eye.y=Math.max(eye.y,ground(eye.x,eye.z)+.2);}
            camera.position.copy(eye);
            lamp.intensity=this.aboard?0:3.2;lamp.position.copy(aim).lerp(eye,.45);lamp.position.y=Math.min(lamp.position.y,ground(lamp.position.x,lamp.position.z)+2.4)+.7;
            if(shake)camera.position.add(aim.clone().set((Math.random()-.5)*shake,(Math.random()-.5)*shake,(Math.random()-.5)*shake));
            camera.lookAt(aim);
        },
        skip(){film.skip();},
        stop(){film.stop();done=null;lamp.intensity=0;if(photo)photo.visible=false;reveal();wash.hidden=true;if(rider)rider.group.visible=false;}
    };
}
