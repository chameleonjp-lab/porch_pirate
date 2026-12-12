// Project the speaker's actual head through the same lens and viewport as
// gameplay. This checks framing, not occlusion by props or facial geometry.
import assert from 'node:assert/strict';
import {actorAt,TYPES,carTravel} from '../src/game/core.mjs';
import {samplePose,partnerPose} from '../src/animation/pickup.mjs';
import {act,performanceFor} from '../src/animation/performance.mjs';
import {companionReply} from '../src/audio/partner.mjs';
import {routesFor} from '../src/audio/story.mjs';
import {closeup} from '../src/ui/closeup.mjs';
import {project,selectLens} from '../src/render/doorcam.mjs';
import {sensorSize} from '../src/ui/viewport.mjs';
import {post} from '../src/animation/officer-step.mjs';
import {arrestRoute} from '../src/animation/encounters.mjs';
import {officerPose} from '../src/animation/patrol.mjs';

const sizes=[[320,526],[390,710],[402,744],[430,809],[874,337]];
const stats={samples:0,missing:0,cropped:0};
const issues=new Map();
const make=(w,h)=>({clientWidth:w,clientHeight:h,style:{},dataset:{},getBoundingClientRect:()=>({width:w,height:h})});
const companionTimes=[[.15,.45,.83],[.15,.45,.83],[.14,.45,.83],[.85,1,1.16],[.4,.6,1.2],
 [.4,.8,1.3],[.99,1.4,1.99],[1.96,2.4,3.19],[2.05,3,4.13],[.59,1,1.8]];
function* samples(a,b){
 for(const line of b.script){
  for(const t of [line.start+.01,(line.start+line.end)/2,line.end-.02])yield {line,t};
 }
 if(TYPES[a.id].car)for(const t of companionTimes[b.kit]){
  const text=companionReply(b,t);
  if(text)yield {line:{text,who:'companion',group:'companion'+b.kit},t};
 }
}
function speaker(a,b,line,t,reduced){
 const p=act(samplePose(a),a,b,t,reduced);
 if(line.who==='companion'){
  const plan={...b,carrier:p,partnerDispatch:p.dispatch};
  const head=act(partnerPose(a),a,plan,t,reduced,true).head;
  if(a.inCar&&b.kit<=4)head[0]+=carTravel(a);
  return head;
 }
 if(line.who!=='police')return p.head;
 if(b.kit===7)return officerPose(p.dispatch,t,reduced).head;
 const [x,z]=post(arrestRoute(p.dispatch),0,0);
 return [x,1.72,z];
}
function check(a,b,line,t,reduced){
 const face=speaker(a,b,line,t,reduced);
 for(const [w,h] of sizes)for(const zoom of [true,false])for(const porch of [3,4]){
  selectLens(porch);
  const ui={scene:make(w,h),reaction:make(w,h),colorLayer:make(w,h)};
  const lens=closeup(ui,a,b,t,zoom,reduced);
  const pos=project(face,zoom),size=sensorSize(w,h,zoom);
  stats.samples++;
  const missing=!lens||ui.reaction.hidden||ui.reaction.textContent!==line.text;
  const x=lens&&.5+(lens.dx+(pos.x-.5)*lens.scale)*size/w;
  const y=lens&&.5+(lens.dy+(pos.y-.5)*lens.scale)*size/h;
  const cropped=!(x>=0&&x<=1&&y>=0&&y<=1);
  if(missing||cropped){
   stats.missing+=+missing;stats.cropped+=+cropped;
   const key=[line.group,reduced?'reduced':'normal',missing?'text':'head'].join('/');
   const report=issues.get(key)??{count:0,id:a.id,at:a.local,t,dir:b.direction,zoom,w,porch,x,y};
   report.count++;issues.set(key,report);
  }
 }
}
for(const id of ['duo','car_team','boss','cruiser','motorbike','scooter','sprinter']){
 const {dur,grab}=TYPES[id];
 const kits=TYPES[id].car?[0,1,2,3,4,5,6,7,8,9]:[5,6,7,8,9];
 for(const time of [grab+.92,dur-.8,dur+.17])for(const kit of kits){
  const a=actorAt(id,time,4,0,3,6);
  for(const ghostRoute of kit===9?routesFor(id):[''])for(const direction of kit===9?[-1,1]:[1]){
   const b=performanceFor(a,{kit,ghostRoute,direction});
   for(const {line,t} of samples(a,b))for(const reduced of [false,true])check(a,b,line,t,reduced);
  }
 }
}
console.log(stats);
if(issues.size)console.table(Object.fromEntries(issues));
assert.ok(stats.samples>=50000);
assert.equal(stats.missing+stats.cropped,0);
