/** Seconds asleep and on patrol. The dog is up about two thirds of the time. */
export const SLEEP=[45,25],PATROL=[110,60],WHISTLED=70;

/**
 * The day of the yard dog in Zen. It sleeps, gets up by itself for a long round of the garden and goes back to bed.
 * No noise wakes it. A scout's whistle does, and then it stays out for a while. At the last pressure stage it does not
 * go to bed any more. `update` answers 'up', 'asleep' or null.
 */
export function createPatrol(random=Math.random){
    const some=([least,more])=>least+random()*more;
    let rest,out,lying;
    function reset(){rest=some(SLEEP);out=0;lying=true;}
    reset();
    return {
        reset,
        update(dt,dog,{busy=false,goToBed}){
            if(dog.state==='sleep'){
                if(!lying){lying=true;rest=some(SLEEP);return 'asleep';}
                if((rest-=dt)>0||busy)return null;
                out=some(PATROL);lying=false;
                dog.leaveNap('wander');
                return 'up';
            }
            // Somebody whistled.
            if(lying){lying=false;out=WHISTLED;}
            if(dog.napping||dog.tier>=4)return null;
            out-=dt;
            if(out<=0&&!busy&&!dog.homebound&&!dog.bait&&['wander','greet'].includes(dog.state))goToBed();
            return null;
        }
    };
}
