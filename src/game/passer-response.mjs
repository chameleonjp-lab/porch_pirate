import {passerAt} from './play-rules.mjs';
import {popTimes} from './paint-contact.mjs';

export const BONUS=1000;
export const WINDOW_MS=2000;
export const STARTLE_RANGE=3;

// Particle impacts are sorted, and hitMs already includes the second wave.
// Noise uses the walker at each actual pop, without creating a paint mark.
export function incident(event,street,plan,spray){
 if(!event?.bystander||!spray||spray.kit>3||spray.inside&&!spray.openTop)return null;
 const found=(age,person)=>person?{at:(plan.burstAt??0)+age,person,left:WINDOW_MS,target:plan.pitCenter??spray.at}:null;
 if(spray.kit===2){
  const [x,y,z]=spray.at;
  for(const age of popTimes(spray.level)){
   const p=passerAt(event,street+age);
   if(p&&Math.hypot(p.x-x,1.48-y,p.z-z)<=STARTLE_RANGE)return found(age,p);
  }
  return null;
 }
 const first=spray.groups.passer?.[0];
 if(!first)return null;
 const age=first.hitMs/1000;
 // Collisions are integrated at 52 Hz. Near entry the first sample can
 // already include a walker who crosses the boundary during this tick.
 return found(age,passerAt(event,street+age)??passerAt(event,street+age+1/52));
}

// Start the two seconds on the first rendered impact. A slow frame may
// delay drawing, but must never extend the deadline for the click handler.
export function remaining(c,now){
 return !c||c.used||c.expired||c.since==null?0:Math.max(0,c.left-(now-c.since));
}
export function freeze(c,now){
 if(c?.since==null)return;
 c.left=remaining(c,now);c.since=null;
}
export function updateWindow(c,age,now){
 if(!c||c.used||c.expired||age<c.at)return false;
 c.since??=now;
 if(remaining(c,now)>0)return true;
 c.expired=true;c.resume=age;
 return false;
}
export function accept(c,now){
 if(!remaining(c,now))return false;
 c.used=true;
 return true;
}
export function credit(report){
 if(!report||report.miss||report.devil||report.ghost||report.panBonus)return false;
 // This is a flat addition after fees, rounding and every multiplier.
 report.panBonus=BONUS;
 report.score+=BONUS;
 return true;
}
