import {STORY_END} from './ufoStory.js';
import {palaceRecord} from './throneRules.js';
import {createEvening} from './eveningRules.js';

export const campaignKey='catrat-chapter-five-v1';
const steps=['city','audience','captain','king','knight','rescued','truth','alliance','ready'];
export function pawlBranch(saga){
    if(saga.reunited)return 'together';
    return saga.chapter>=STORY_END?'apart':'footage';
}

// The original throne save only proves that the fight ended. Never infer a rescue.
export function campaign(storage,preview,forced){
    const record=palaceRecord(preview?null:storage);
    let index=record.knight?4:record.king?3:record.captain?2:-1,branch=null,failed=false,evening=createEvening(null,()=>persist());
    if(preview==='rescue')index=4;
    if(preview==='truth')index=5;
    if(preview==='evening')index=7;
    if(preview==='invasion')index=8;
    if(!preview)try{
        const saved=JSON.parse(storage?.getItem(campaignKey)||'null');
        index=Math.max(index,steps.indexOf(saved?.step));
        evening=createEvening(index>=7?saved?.evening:null,()=>persist());
        if(['together','apart','footage'].includes(saved?.branch))branch=saved.branch;
    }catch{failed=true;}
    const has=id=>steps.includes(id)&&index>=steps.indexOf(id);
    function persist(){
        if(preview)return;
        try{storage.setItem(campaignKey,JSON.stringify({step:steps[index],branch,evening:evening.save()}));failed=false;}
        catch{failed=true;}
    }
    function reach(id){
        const n=steps.indexOf(id);
        if(n<=index||n!==index+1)return false;
        index=n;
        if(['captain','king','knight'].includes(id))record.beat(id);
        persist();return true;
    }
    return {has,reach,get stage(){return steps[index];},get failed(){return failed;},
        get allied(){return has('alliance');},
        /** The four jobs of the last evening. Older saves that are ready already may still do them. */
        get evening(){return evening;},
        get resume(){return ['knight','rescued','truth'].includes(steps[index]);},
        branch(saga){
            if(!branch){
                branch=preview&&['together','apart','footage'].includes(forced)?forced:pawlBranch(saga);
                persist();
            }
            return branch;
        },
        objectives(count,opened){
            const rows=[['seals',count>=6],['gate',opened],...steps.map(id=>[id,has(id)])];
            return rows.slice(0,Math.min(rows.length,index+4));
        }
    };
}
