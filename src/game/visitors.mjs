import {daySpec,periods} from './core.mjs';
export const colorCount=4;
export const alternatives={
 sprinter:'varsity',cautious:'beret',scout:'ranger',impostor:'wrap',
 car_team:'retro',scooter:'courier',motorbike:'rally'
};
// The key is a route (timing and vehicle), the values are people. Each
// vehicle gets its original passenger plus all seven new faces, once per
// round. Two-person cars also vary the driver. Each pair is distinct and
// keeps the driver's voice consistent with the recorded dialogue.
const casts={
 scooter:['scooter','courier','beret','retro','wrap','varsity','ranger','rally'],
 motorbike:['motorbike','rally','varsity','wrap','ranger','retro','courier','beret'],
 cruiser:['cruiser','ranger','retro','courier','rally','beret','wrap','varsity'],
 car_team:['retro','car_team','wrap','ranger','beret','courier','varsity','rally'],
 boss:['boss','varsity','rally','beret','retro','wrap','ranger','courier'],
 duo:['duo','wrap','beret','varsity','ranger','retro','courier','rally']
};
const drivers={
 car_team:['partner','beret','courier','wrap','partner','beret','courier','wrap'],
 boss:['wrap','courier','partner','wrap','beret','courier','beret','partner'],
 duo:['dj','retro','varsity','ranger','dj','varsity','retro','ranger']
};
// Count actual appearances, not elapsed days. A visitor who comes every
// fourth day must still get all four colours. From day 21 the schedule
// repeats every 420 days (7 routes, 3-day passers, 4-day arrivals, 5-day vans).
const first=21,cycle=420,visits=[],counts={},cycleCounts={};
function buildCalendar(){
 for(let n=1;n<first+cycle;n++){
  visits[n]=daySpec(n).events.map(event=>{
   const id=event.actors[0],seen={};
   const record=role=>{
    seen[role]=counts[role]??0;
    counts[role]=seen[role]+1;
    if(n>=first)cycleCounts[role]=(cycleCounts[role]??0)+1;
   };
   record(id);
   if(event.crew)seen[id==='duo'?'dj':'partner']=id;
   if(event.bystander)record('passer');
   return seen;
  });
 }
}

export function appearanceFor(slot,day){
 const officer=slot.startsWith('officer'),badge=officer?Number(slot.at(-1)):0;
 const role=officer?(badge%2?'deputy':'officer'):slot;
 // The squad, its uniforms and the police motorcycle stay unchanged.
 if(!day.n||officer||slot==='patrol')return {id:role,color:0};
 const period=Math.max(0,periods.indexOf(day.period));
 if(!visits.length)buildCalendar();
 const repeats=Math.max(0,Math.floor((day.n-first)/cycle));
 const event=visits[day.n-cycle*repeats][period];
 const driver=typeof event[role]==='string';
 const route=driver?event[role]:role;
 const seen=event[route];
 if(seen===undefined)return {id:role,color:0};
 const count=seen+repeats*(cycleCounts[route]??0);
 const roster=driver?drivers[route]:casts[route];
 if(roster){
  const i=count%roster.length,round=Math.floor(count/roster.length);
  return {id:roster[i],color:(round+i+(driver?1:0))%colorCount};
 }
 const other=alternatives[role];
 const swap=other&&count%2===(role==='scout'?0:1);
 return {id:swap?other:role,color:Math.floor(count/(other?2:1))%colorCount};
}
