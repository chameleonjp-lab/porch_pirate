import test from 'node:test';
import assert from 'node:assert/strict';
import {looks,alternatives,appearanceFor,outfit} from '../src/render/outfits.mjs';
import {actorsAt} from '../src/game/play-rules.mjs';
import {performanceFor} from '../src/animation/performance.mjs';
import {TYPES,daySpec} from '../src/game/core.mjs';
import {isFull,isWoman} from '../src/render/portrait.mjs';

test('seven added faces match their initial roles, with four complete outfits each',()=>{
 assert.equal(Object.keys(looks).length,24);
 assert.equal(new Set(Object.values(alternatives)).size,7);
 for(const [role,id] of Object.entries(alternatives)){
  assert.equal(isWoman(role),isWoman(id));
  assert.equal(isFull(role),isFull(id));
  assert.notEqual(looks[role][4],looks[id][4]);
  assert.notEqual(looks[role][5],looks[id][5]);
 }
 for(const id of Object.keys(looks)){
  const colors=[0,1,2,3].map(i=>outfit(id,i));
  for(const style of colors){
   for(const c of style.slice(0,4))assert.match(c,/^#[0-9a-f]{6}$/i);
   assert.deepEqual(style.slice(4),looks[id].slice(4));
  }
  assert.equal(new Set(colors.map(c=>c[0])).size,4,id);
  assert.equal(new Set(colors.map(c=>c[1])).size,4,id);
 }
});

const vehicles=['scooter','motorbike','cruiser','car_team','boss','duo'];
const additions=Object.values(alternatives);
test('each vehicle carries eight people in turn, while the police and patrol remain fixed',()=>{
 const seen=new Set(),last={},debuts=new Set(),cycles={},drivers={};
 for(let n=1;n<=900;n++){
  for(const [idx,event] of daySpec(n).events.entries()){
   const slot=event.actors[0],day={n,...event};
   const {id,color}=appearanceFor(slot,day);
   assert.deepEqual(appearanceFor(slot,{n,period:event.period}),{id,color});
   const remember=(model,i)=>{
    assert.ok(Object.hasOwn(looks,model));
    assert.ok(i>=0&&i<4);
    seen.add(model+'/'+i);
   };
   remember(id,color);
   if(n<=10&&additions.includes(id))debuts.add(id);
   if(event.bystander){
    const passer=appearanceFor('passer',day);
    assert.equal(passer.id,'passer');remember(passer.id,passer.color);
   }
   for(const [badge,cop] of [['patrol','patrol'],['officer0','officer'],['officer1','deputy'],['officer2','officer'],['officer3','deputy']])
    assert.deepEqual(appearanceFor(badge,day),{id:cop,color:0});
   if(!vehicles.includes(slot))continue;
   assert.ok(id===slot||additions.includes(id));
   const history=cycles[slot]??=[];
   if(history.length>=8){
    assert.equal(id,history.at(-8).id);
    assert.equal(color,(history.at(-8).color+1)%4);
   }
   history.push({id,color});
   if(history.length>=8)assert.equal(new Set(history.slice(-8).map(v=>v.id)).size,8);
   if(event.crew){
    const partner=appearanceFor(slot==='duo'?'dj':'partner',day);
    remember(partner.id,partner.color);
    assert.notEqual(partner.id,id);
    assert.notEqual(last[slot],partner.id);
    assert.equal(isWoman(partner.id),slot!=='duo');
    (drivers[slot]??=new Set()).add(partner.id);
    last[slot]=partner.id;
   }
   if(history.length<=8){
    for(const t of [.5,TYPES[slot].grab,TYPES[slot].dur-.7]){
     const [a]=actorsAt(event,event.delay+t,n,idx,4);
     assert.equal(a.model,id);
     if(event.crew)assert.equal(a.driverModel,last[slot]);
     const plan=performanceFor(a,{take:1,kit:0});
     assert.equal(plan.key[0],isWoman(id)?'f':'m');
    }
   }
  }
 }
 assert.equal(seen.size,21*4);assert.equal(debuts.size,7);
 for(const id of vehicles)assert.ok(cycles[id].length>=32);
 for(const role of ['car_team','boss','duo'])assert.equal(drivers[role].size,4);
 assert.deepEqual(appearanceFor('cautious',{n:1,period:'昼'}),{id:'cautious',color:0});
 for(const event of daySpec(100000).events)assert.ok(looks[appearanceFor(event.actors[0],{n:100000,...event}).id]);
});
