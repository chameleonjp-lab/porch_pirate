import {daySpec,periods} from '../game/core.mjs';

// An appearance changes the body and its clothes, never the gameplay role.
// Shell, pants, headwear, trim, cut, build, skin.
export const looks={
 cruiser:['#862535','#24232d','#17181c','#f9dec0','helmet',1.18,'#f0b891'],
 runner:['#00bdb4','#191c28','#27151b','#ff3893','puff',.97,'#75432d'],
 duo:['#f69919','#332846','#20202a','#f8d444','cap',1.09,'#bc714c'],
 dj:['#126483','#212733','#281e1b','#d7ebf6','shades',1.06,'#875137'],
 officer:['#1b2d50','#11192f','#162341','#f1c767','cap',1.04,'#cf9d7d'],
 deputy:['#24375a','#11192f','#162341','#efc16b','cap',1.08,'#7c4b37'],
 patrol:['#1e355e','#152846','#ffffff','#e7b546','helmet',1.08,'#d79d74'],
 sprinter:['#263446','#222636','#191b23','#eba13d','knit',1.10,'#d69972'],
 car_team:['#783c32','#27323c','#242329','#e09c52','cap',1.05,'#996044'],
 cautious:['#426487','#483b32','#b77940','#e6cba6','knit',.99,'#ecc197'],
 motorbike:['#137d85','#192534','#ebf2df','#fb8d32','helmet',1.07,'#b97850'],
 scooter:['#db6334','#263444','#19252e','#ffb849','helmet',.94,'#d19167'],
 impostor:['#913955','#222a36','#40221d','#f4b680','hair',1.08,'#b87d5f'],
 scout:['#6f8050','#353645','#5d392d','#e0ae66','cap',1.03,'#c18a60'],
 boss:['#3d303e','#1d212b','#241d2a','#dcab59','shades',1.18,'#965d42'],
 partner:['#298886','#282f41','#472825','#edcf89','hair',1,'#b97850'],
 passer:['#d95069','#373346','#ffebd6','#f0efe8','phones',.95,'#d68c67'],
 varsity:['#922642','#183352','#251922','#ffe8b3','curls',1.16,'#75432f'],
 beret:['#254e4a','#222b38','#ae2636','#e6b769','beret',.91,'#c3815e'],
 ranger:['#c18a31','#343e3a','#484e36','#efe6b4','bucket',1.12,'#9b6346'],
 wrap:['#643579','#2a2139','#142b38','#f2a751','bun',1.02,'#834d37'],
 retro:['#2160a5','#2c3039','#c0c5be','#f9b44a','sweep',.94,'#dcab86'],
 courier:['#ecae21','#193a42','#196664','#fff5d6','visor',1.02,'#b9754d'],
 rally:['#d62e27','#1b2028','#141b2a','#ffedbe','fullface',1.14,'#edb583']
};

// Carefully paired fabrics are shared across outfits. The first colourway
// remains the model's own. Hair, skin and the cut never change with colour.
const swatches={
 berry:['#aa294c','#262039','#44293f','#ffcd91'],
 lake:['#106a83','#23324c','#0c353f','#f7c663'],
 saffron:['#e7a02b','#2a3849','#523732','#f6eacf'],
 moss:['#47734c','#32362e','#d7b67a','#f8de8e'],
 frost:['#d7e3e6','#314052','#4d6a8a','#b63b32'],
 lilac:['#8654ac','#302943','#272342','#ffe4aa'],
 orange:['#d4582e','#203041','#36262a','#ffdc78'],
 surf:['#13a99a','#193841','#ece8d7','#ffce46'],
 denim:['#365a9f','#232736','#14203e','#f2efe3'],
 pink:['#ec5083','#282440','#592640','#f9dc62'],
 wine:['#662d42','#352e33','#cf8e4f','#f8dcb2'],
 slate:['#424755','#1a202c','#232532','#a6ede7'],
 cobalt:['#1b4a86','#111f37','#162543','#ffce58'],
 pine:['#214841','#102a2d','#1b3436','#e4c477'],
 steel:['#546582','#1d293f','#19273f','#efc160'],
 marine:['#156084','#1b2f47','#182949','#f8da78']
};
const changes={
 sprinter:['moss','berry','saffron'],car_team:['denim','surf','frost'],
 cautious:['wine','moss','lilac'],scout:['orange','denim','wine'],
 impostor:['lake','saffron','slate'],scooter:['surf','lilac','frost'],
 motorbike:['orange','berry','denim'],cruiser:['slate','lake','saffron'],
 runner:['pink','denim','orange'],duo:['berry','lake','lilac'],dj:['orange','moss','lilac'],
 boss:['moss','denim','wine'],partner:['berry','saffron','denim'],passer:['lake','moss','lilac'],
 officer:['steel','pine','cobalt'],deputy:['pine','marine','steel'],patrol:['marine','steel','pine'],
 varsity:['lake','moss','lilac'],beret:['wine','denim','saffron'],
 ranger:['lake','wine','slate'],wrap:['surf','orange','denim'],
 retro:['berry','moss','saffron'],courier:['denim','pink','surf'],rally:['lake','saffron','lilac']
};
export const colorCount=4;
export function outfit(id,index=0){
 const base=looks[id];
 if(index===0)return base;
 const [cloth,pants,hat,trim]=swatches[changes[id][index-1]];
 return [cloth,pants,id==='patrol'?'#f2f5ef':hat,trim,...base.slice(4)];
}

export const alternatives={
 sprinter:'varsity',cautious:'beret',scout:'ranger',impostor:'wrap',
 car_team:'retro',scooter:'courier',motorbike:'rally'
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
   if(event.crew)record(id==='duo'?'dj':'partner');
   if(event.bystander)record('passer');
   return seen;
  });
 }
}

export function appearanceFor(slot,day){
 const officer=slot.startsWith('officer'),badge=officer?Number(slot.at(-1)):0;
 const role=officer?(badge%2?'deputy':'officer'):slot;
 if(!day.n)return {id:role,color:0};
 const period=Math.max(0,periods.indexOf(day.period));
 if(officer||slot==='patrol'){
  return {id:role,color:((day.n-1)*3+period+Math.floor(badge/2))%colorCount};
 }
 if(!visits.length)buildCalendar();
 const repeats=Math.max(0,Math.floor((day.n-first)/cycle));
 const seen=visits[day.n-cycle*repeats][period][role];
 if(seen===undefined)return {id:role,color:0};
 const count=seen+repeats*(cycleCounts[role]??0);
 const other=alternatives[role];
 const swap=other&&count%2===(role==='scout'||role==='car_team'?0:1);
 return {id:swap?other:role,color:Math.floor(count/(other?2:1))%colorCount};
}
