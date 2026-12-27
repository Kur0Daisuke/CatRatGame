/** Points a second that come back by themselves: a little on the walk, a little more standing still. */
export const WALK_RECOVERY=1.2,REST_RECOVERY=3;
/** With the Harvester overhead nobody feels tired: running costs half, and breath comes back fast. */
export const ALARM_RECOVERY=18,ALARM_DRAIN=.5;
/** Below the first the cat is out of breath, and it has to get back to the second before it can run again. */
export const WINDED=8,FRESH=20;

/** `fast` is the rate of a pond or of the cat's own home, and 0 anywhere else. Running gives nothing back. */
export function recoverStamina(value,max,dt,{moving=false,running=false,fast=0}={}){
    const rate=fast||(running?0:moving?WALK_RECOVERY:REST_RECOVERY);
    return Math.min(max,value+rate*dt);
}
/** Without the second threshold a cat holding the run key would stutter between running and walking. */
export const isWinded=(value,winded)=>value<=WINDED||winded&&value<FRESH;
