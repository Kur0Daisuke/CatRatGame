import {Vector3} from 'three';
import {t} from '../i18n/index.js';
import {gameSfx} from '../systems/gameSfx.js';
import {createSpeechBubbles} from '../ui/speechBubbles.js';
import {equippedHatId,isHatUnlocked} from './wardrobe.js';
import {clearStreet,closestCitizen,distance,jackpotKey,meet,moveCitizens,personalLine} from './kingdomPeople.js';

/** What each raid of the cat has done to somebody down here. They say it before they know the cat better. */
const DEEDS={baker:'heist',guard:'fight',clerk:'casino',mechanic:'ratshot',runner:'race',miner:'lab'};
/** Conversations of the last evening. */
const EVENING=[8,9,10];

function topic(a,b,last,mood){
    if(mood!=='base'&&Math.random()<.7){const pool=EVENING.filter(i=>i!==last);return pool[Math.floor(Math.random()*pool.length)];}
    const roles=[a.role,b.role];
    if(roles.includes('child')&&roles.includes('parent'))return 0;
    if(roles.includes('baker'))return 1;
    if(a.role===b.role&&a.role==='sentinel')return 5;
    if(a.role===b.role&&a.role==='musician')return 6;
    if(a.task==='wish'||b.task==='wish')return 4;
    const pool=[2,3,7].filter(i=>i!==last);
    return pool[Math.floor(Math.random()*pool.length)];
}

export function kingdomLife(people,walls,rank){
    const layer=document.createElement('div');
    layer.className='kingdom-talk';layer.setAttribute('aria-live','polite');
    document.body.append(layer);
    const bubbles=createSpeechBubbles(layer),point=new Vector3(),seen=new Set();
    let guest=null,speaker,reply,delay=1,last=-1,previous,lock=0;
    const nearby=cat=>closestCitizen(people,cat,walls);
    const line=id=>t(id.startsWith('five.')?id:'city.'+id);
    function speak(r,id,cat,seconds){
        if(speaker)speaker.speaking=false;
        speaker=r;r.speaking=true;
        bubbles.say(r,line(id),v=>v.set(r.x,r.role==='child'?.5:.86,r.z),seconds);
        if(distance(r,cat)<3.6)gameSfx.playRatSqueak();
    }
    function stop(){
        bubbles.clear();
        for(const r of people)if(r.look){r.look=null;r.hold=r.salute;}
        if(speaker)speaker.speaking=false;
        speaker=reply=null;
    }
    /** First what is on everybody's mind right now, and then small talk. */
    function lineOf(r){
        const mood=life.mood(),room=DEEDS[r.role],n=r.lines??0;
        const list=mood==='base'?[...(room&&life.deeds().includes(room)?['deed.'+room]:[]),r.role+0,r.role+1]:[mood+'.'+r.role,r.role+(n%4===1?0:1)];
        return list[n%list.length];
    }
    function talk(cat){
        const r=nearby(cat);
        if(!r||lock>0)return;
        stop();
        let jackpot=false;
        try{jackpot=localStorage.getItem(jackpotKey)==='1';}catch{}
        const special=personalLine({hat:equippedHatId(),champion:isHatUnlocked('gloves'),jackpot,rank:rank()},seen);
        if(special)seen.add(special);
        meet(r,cat,3.7);
        speak(r,special||lineOf(r),cat,3.7);
        if(!special)r.lines=(r.lines??0)+1;
        delay=7;lock=.65;
    }
    function update(dt,cat,camera){
        if(dt<=0)return;
        moveCitizens(people,walls,cat,dt);
        camera.updateMatrixWorld();
        function visible(r){
            point.set(r.x,.6,r.z).project(camera);
            return Math.abs(point.x)<.94&&Math.abs(point.y)<.94&&Math.abs(point.z)<1
                &&distance(cat,r)<7&&clearStreet(cat,r,walls);
        }
        delay-=dt;lock-=dt;
        if(speaker&&(!visible(speaker)||distance(cat,speaker)>(speaker.look===cat?3.4:7)))stop();
        if(delay<=0&&reply){
            if(visible(reply))speak(reply,'b'+last,cat,2.65);
            reply=null;delay=6+Math.random()*4;
        }else if(delay<=0){
            delay=.7;
            const candidates=people.filter(r=>!r.hold&&visible(r)).sort((a,b)=>distance(a,cat)-distance(b,cat));
            for(const a of candidates){
                const b=candidates.find(r=>r!==a&&distance(a,r)<2.65&&clearStreet(a,r,walls));
                if(!b)continue;
                const id=topic(a,b,last,life.mood());
                if(id===last&&previous===a)continue;
                previous=a;last=id;
                const first=id===0&&b.role==='child'?b:a;
                reply=first===a?b:a;
                meet(first,reply,5.4);
                speak(first,'a'+id,cat,2.6);
                delay=2.68;break;
            }
        }
        // Nobody shouts after a cat that is long around the corner.
        if(guest&&(!bubbles.speaking(guest.who)||distance(cat,guest.at)>7)){bubbles.hush(guest.who);guest=null;}
        bubbles.update(dt,camera);
        if(speaker&&!bubbles.speaking(speaker)){speaker.speaking=false;if(!reply)speaker=null;}
    }
    const life={talk,update,nearby,
        /** 'base' before the alliance, 'eve' on the last evening, 'held' once the yard has been defended. */
        mood:()=>'base',deeds:()=>[],
        /** A line for somebody who is not one of the residents. */
        tell(who,words,at,seconds){if(guest)bubbles.hush(guest.who);guest={who,at};bubbles.say(who,words,v=>v.set(at.x,.86,at.z),seconds);delay=Math.max(delay,seconds);},
        telling:who=>bubbles.speaking(who),
        prompt(cat){
            const r=nearby(cat);
            return r?line('talk')+'  ·  '+line(r.role):'';
        },
        clear(){stop();seen.clear();delay=1;lock=0;last=-1;}
    };
    return life;
}
