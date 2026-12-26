import * as T from 'three';
import {applyTerrainPose,sampleTerrainHeight} from '../core/collision.js';
import {getSoftParticleTexture} from '../systems/softParticleTexture.js';
import {catStride} from './catStride.js';
import {t} from '../i18n/index.js';

const {smoothstep:smooth,lerp}=T.MathUtils;
export const WAKE_SECONDS=5.7;
/** After the first morning the film starts with the cat already on its way out. */
export const WAKE_AGAIN=4.15;

// Trapezoidal walking speed keeps the paws moving in proportion to distance.
export function wakeMotion(time){
    const u=T.MathUtils.clamp((time-2.32)/2.55,0,1);
    const ease=.14;
    const walk=(u<ease?u*u/(2*ease):u>1-ease?1-ease-(1-u)**2/(2*ease):u-ease/2)/(1-ease);
    return {
        sleep:1-smooth(time,.53,1.29),
        bow:smooth(time,1.22,1.77)*(1-smooth(time,1.95,2.46)),
        walk,
        stride:smooth(u,0,ease)*(1-smooth(u,1-ease,1)),
        turn:smooth(time,3.03,WAKE_SECONDS)
    };
}

// The yard cats share an unrigged mesh in centimetres. Only the temporary
// geometry is posed, so menu previews and cached coats remain at rest.
export function poseCat(model){
    let body;
    model?.traverse(o=>{
        if(!body&&o.isMesh&&o.geometry.attributes.position.count>5000)body=o;
    });
    if(!body)return;
    const original=body.geometry;
    const geo=original.clone();
    body.geometry=geo;
    const stride=catStride(model);
    const p=geo.attributes.position,base=original.attributes.position;
    const hat=body.getObjectByName('cat-hat');
    const hatStart=hat?.position.clone(),hatRotation=hat?.quaternion.clone();
    const pivot=new T.Vector3(0,21,12),axis=new T.Vector3(1,0,0);
    const point=new T.Vector3(),rotation=new T.Quaternion();
    const weights=[];
    for(let i=0;i<p.count;i++){
        const y=p.getY(i),z=p.getZ(i);
        weights.push({
            head:smooth(z,6,17)*smooth(y,12,20),
            paw:smooth(z,6,13)*(1-smooth(y,2,16)),
            shoulder:smooth(z,-13,13),
            tail:1-smooth(z,-43,-20)
        });
    }
    function reset(){
        p.array.set(base.array);p.needsUpdate=true;
        geo.attributes.normal.array.set(original.attributes.normal.array);
        geo.attributes.normal.needsUpdate=true;
        if(hat){hat.position.copy(hatStart);hat.quaternion.copy(hatRotation);}
    }
    let standing=false;
    return {
        update(time,{sleep,bow,stride:amount},beat){
            if(time>=2.46){
                if(!standing){reset();standing=true;}
                stride?.step(beat,amount*1.6);
                return;
            }
            const breath=Math.cos(time*4.2)*sleep*.46;
            const angle=sleep*.72+bow*.48-.12*Math.sin(Math.PI*smooth(time,.75,1.42));
            const drop=13.2*sleep+10.2*bow-breath;
            rotation.setFromAxisAngle(axis,angle);
            function head(v){
                v.sub(pivot).applyQuaternion(rotation).add(pivot);
                v.y-=drop;
                v.z+=sleep*1.5+bow*3;
                return v;
            }
            if(hat&&!hat.userData.butt){
                head(hat.position.copy(hatStart));
                hat.quaternion.copy(rotation).multiply(hatRotation);
            }
            for(let i=0;i<p.count;i++){
                const {head:h,shoulder,paw,tail}=weights[i];
                point.fromBufferAttribute(base,i);
                const {x,y,z}=point;
                const dy=(-sleep*(10+3*shoulder)+bow*(2.2-12*shoulder)+breath)*smooth(y,0,20);
                const reach=paw*(7.5*sleep+14*bow);
                head(point);
                p.setXYZ(i,x*(1-.48*sleep*paw)+tail*tail*(sleep*13+bow*6),
                    lerp(y+dy,point.y,h)+tail*tail*(bow*22-sleep*9),
                    lerp(z+reach,point.z,h)+tail*tail*sleep*6);
            }
            p.needsUpdate=true;
            geo.computeVertexNormals();
        },
        dispose(){reset();body.geometry=original;geo.dispose();}
    };
}

/** Over the roof, but not down on the cat's back. */
export const wakePitch=owned=>owned.includes('mansion') ? .62:owned.includes('cottage') ? .59:.54;

export function createZenWake({player,camera,look,cameraDistance,start,owned,again=false,skipKey,onEnd}){
    const {yaw,origin}=start;
    const has=id=>owned.includes(id);
    const floor=has('cushion') ? .29:has('cottage') ? .19:.194;
    const pitch=wakePitch(owned);
    const {container,catModel:model}=player;
    const pose=poseCat(model);
    const forward=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
    const right=new T.Vector3(forward.z,0,-forward.x);
    const target=new T.Vector3(),upright=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw);
    const length=Math.hypot(start.x-origin.x,start.z-origin.z);
    const shadow=new T.Mesh(new T.PlaneGeometry(.58,1.1),new T.MeshBasicMaterial({
        map:getSoftParticleTexture(),color:0x190d05,transparent:true,depthWrite:false
    }));
    shadow.rotation.x=-Math.PI/2;
    container.add(shadow);
    const matte=document.createElement('div');
    matte.className='ritual-shot zen-wake';
    const skip=document.createElement('button');
    skip.type='button';skip.className='zen-wake-skip';
    matte.append(skip);document.body.append(matte);
    let elapsed=again?WAKE_AGAIN:0,finished=false;
    function frame(time){
        const motion=wakeMotion(time);
        const {walk,stride,turn}=motion;
        const distance=lerp(has('cushion') ? .36:.22,length,walk);
        const step=smooth(distance,has('cushion') ? .57:.47,has('mansion')?1.35:.98);
        const pos=container.position.copy(origin).addScaledVector(forward,distance);
        applyTerrainPose(container,yaw,0);
        pos.y=lerp(origin.y+floor,pos.y,step);
        container.quaternion.slerp(upright,1-step);
        const beat=walk*Math.PI*Math.round(length*5.4);
        shadow.position.y=.006+(has('cushion') ? .01:0)*(1-step);
        shadow.material.opacity=(.75+.18*motion.sleep)*(1-turn);
        pose?.update(time,motion,beat);
        if(model){
            model.position.y=.012*stride*Math.sin(beat)**2;
            model.rotation.z=.037*stride*Math.sin(beat);
        }

        // Ease back from the doorway, arc past the porch, then match the
        // normal follow camera exactly, including its pitch and distance.
        const pull=smooth(time,.55,3.75);
        const lift=smooth(time,3.38,WAKE_SECONDS);
        const angle=-.12-.27*pull-(Math.PI-.39)*turn;
        const radius=lerp((.85+.68*pull)*Math.max(1,.95/camera.aspect),Math.cos(pitch)*cameraDistance,lift);
        const height=lerp(.33+.22*pull,Math.sin(pitch)*cameraDistance,lift);
        camera.position.copy(pos).addScaledVector(forward,radius*Math.cos(angle)).addScaledVector(right,radius*Math.sin(angle));
        camera.position.y=pos.y+height;
        target.copy(pos).addScaledVector(forward,.13*(1-pull));
        target.y+=lerp(.18-.055*motion.sleep,.45,lift);
        camera.lookAt(target);
        matte.style.opacity=String(again?0:1-smooth(time,5.12,WAKE_SECONDS));
        const key=skipKey();
        const label=(key?key+'  ·  ':'')+t('zen.skip');
        if(skip.textContent!==label)skip.textContent=label;
    }
    function finish(){
        if(finished)return;
        finished=true;
        frame(WAKE_SECONDS);
        pose?.dispose();matte.remove();
        shadow.removeFromParent();shadow.material.dispose();shadow.geometry.dispose();
        player.headingYaw=yaw;
        look.yaw=yaw-Math.PI;look.pitch=pitch;look.touched=performance.now();
        onEnd();
    }
    skip.onclick=finish;
    frame(elapsed);
    return {skip:finish,update(dt){elapsed+=dt;if(elapsed>=WAKE_SECONDS)finish();else frame(elapsed);}};
}
