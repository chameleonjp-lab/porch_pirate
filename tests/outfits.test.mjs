import test from 'node:test';
import assert from 'node:assert/strict';
import {looks,alternatives,appearanceFor,outfit} from '../src/render/outfits.mjs';
import {daySpec} from '../src/game/core.mjs';
import {isFull,isWoman} from '../src/render/portrait.mjs';

test('seven added faces keep the build and voice class of their route, with four complete outfits each',()=>{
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

test('all 96 outfit choices occur on real visits and remain stable across calendar boundaries',()=>{
 const seen=new Set(),counts={},debuts=new Set();
 for(let n=1;n<=450;n++){
  for(const event of daySpec(n).events){
   const role=event.actors[0],day={n,...event};
   const slots=[role];
   if(event.crew)slots.push(role==='duo'?'dj':'partner');
   if(event.bystander)slots.push('passer');
   if(n>=12)slots.push('patrol','officer0','officer1','officer2','officer3');
   for(const slot of slots){
    const {id,color}=appearanceFor(slot,day);
    assert.ok(Object.hasOwn(looks,id));
    assert.deepEqual(appearanceFor(slot,{n,period:day.period}),{id,color});
    if(n<=10&&Object.values(alternatives).includes(id))debuts.add(id);
    if(n<=32)seen.add(id+'/'+color);
    if(slot.startsWith('officer')||slot==='patrol')continue;
    assert.ok(id===slot||id===alternatives[slot]);
    const count=counts[id]??0;
    assert.equal(color,count%4,id+' on '+n);
    counts[id]=count+1;
   }
  }
 }
 assert.equal(seen.size,96);assert.equal(debuts.size,7);
 assert.deepEqual(appearanceFor('cautious',{n:1,period:'昼'}),{id:'cautious',color:0});
 for(const event of daySpec(100000).events)assert.ok(looks[appearanceFor(event.actors[0],{n:100000,...event}).id]);
});
