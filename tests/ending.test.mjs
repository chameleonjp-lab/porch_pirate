import {test} from 'node:test';
import assert from 'node:assert/strict';
import {statSync,readFileSync} from 'node:fs';
import {initial,fromJSON,order} from '../src/game/core.mjs';
import {GHOST,GHOST_SCORE} from '../src/game/patrol.mjs';
import {cast,cue,formation,fps,firstTurn,sheetFrames,route,framing,onCamera,filmFocus,filmZoom} from '../src/game/ending.mjs';
import {CAM,PORCH,VIEW,project,porchFloor} from '../src/render/doorcam.mjs';
import {looks} from '../src/render/outfits.mjs';
import {performer} from '../src/render/ending.mjs';
import {settleDay,progressStore} from '../src/save/progress.mjs';
import {pack,readableSave,MAX_DAY} from '../src/save/save-format.mjs';
import {endingSamples,sampleRate} from '../src/audio/ending.mjs';
import {languages,setLanguage} from '../src/i18n/index.mjs';
import {endingLines,desktopResult,downloadHint} from '../src/i18n/ending.mjs';
import {endingText} from '../src/ui/ending.mjs';

const start={...initial(),day:32,cash:191777,best:110,bestV2:321,owned:[0,7,8,9],pit:true,paint:1,colorMask:1};
test('only the first owned, fired, settled ghost creates a pending ending',()=>{
 const settle=(d,used=true)=>settleDay(d,start.day,GHOST_SCORE,start,used).data;
 assert.equal(settle(start,false).clearDay,undefined);
 assert.equal(settle({...start,day:33}).clearDay,undefined);
 assert.equal(settle({...start,cash:700}).clearDay,undefined);
 assert.equal(settleDay(initial(),1,GHOST_SCORE,initial(),true).data.clearDay,undefined);
 assert.equal(settleDay(start,32,900,start,true).data.clearDay,undefined);
 const receipt=settle(start);
 assert.deepEqual(receipt,{...start,day:33,cash:211777,clearDay:-32});
 assert.deepEqual(settle(receipt),receipt);
 const seen={...receipt,clearDay:32};
 const next=settleDay(seen,33,GHOST_SCORE,seen,true).data;
 assert.deepEqual(next,{...seen,day:34,cash:231777});
});
test('both receipt states survive purchases, legacy scores, reload and the last day',()=>{
 assert.equal(JSON.parse(pack(start))[0],8);
 assert.deepEqual(fromJSON(pack(start)),start);
 for(const day of [1,32,MAX_DAY-1,MAX_DAY]){
  const player={...start,day};
  const receipt=settleDay(player,day,GHOST_SCORE,player,true).data;
  assert.equal(receipt.clearDay,-day);
  for(const state of [receipt,{...receipt,clearDay:day}]){
   const purchase=order(state,'load',2),raw=pack(purchase);
   assert.ok(readableSave(JSON.parse(raw)));
   assert.deepEqual(fromJSON(raw),purchase);
   assert.ok(purchase.owned.includes(GHOST));
  }
 }
});
test('reject invalid clear receipts, keep future versions and avoid overwriting a backup',()=>{
 for(const [flag,stamp] of [[12,1],[28,0],[28,4],[28,-1],[28,-3],[28,2.4]]){
  assert.equal(readableSave([9,3,209,20,0,0,0,flag,stamp]),false);
 }
 const raw='[10,3,209,20,0,0,0,28,2]';
 const store=progressStore(()=>({getItem:()=>raw,setItem:()=>assert.fail('overwrote newer version')}));
 store.update(prev=>({...prev,sound:false}));
 assert.ok(store.warning);
});
test('all 20 thieves face the camera, point, turn, and clear the shot before the burst',()=>{
 const people=Object.keys(looks).filter(k=>!['officer','deputy','patrol','passer'].includes(k));
 assert.equal(cast.length,20);assert.deepEqual([...cast].sort(),people.sort());
 assert.equal(cue.light,5);assert.equal(cue.point-cue.assembled,2);assert.equal(cue.run-cue.point,4);
 const paths=new Set();
 for(const [i,name] of cast.entries()){
  assert.ok(statSync(new URL('../assets/ending/'+name+'.webp',import.meta.url)).size>8000);
  assert.equal(performer(i,cue.point-.001).frame,0);
  for(const sec of [.2,1.3,2.9,3.99])assert.ok([4,5].includes(performer(i,cue.point+sec).frame));
  const exit=performer(i,cue.run+.6);assert.ok(exit.frame>=firstTurn&&exit.frame<sheetFrames(i));
  paths.add(Math.round(exit.feet));
  assert.equal(onCamera(performer(i,cue.burst-.01)),false,name+' still visible');
 }
 assert.ok(paths.size>6);
});
test('audio durations, levels and loop endpoints are bounded',()=>{
 for(const loop of [false,true]){
  const pcm=endingSamples(loop);
  assert.equal(pcm.length,(loop?32:5)*sampleRate);
  assert.ok(pcm.every(v=>Number.isFinite(v)&&Math.abs(v)<1));
  assert.ok(pcm.slice(-sampleRate/5).some(v=>Math.abs(v)>.01));
  assert.equal(Math.abs(pcm.at(-1)),0);
 }
});
test('every locale has a shout, tap instruction and home label, with the clear day in share text',()=>{
 for(const [code] of languages){
  setLanguage(code);
  assert.equal(endingLines[code].filter(Boolean).length,3);
  assert.ok(desktopResult[code]?.trim()&&downloadHint[code]?.trim(),code);
  assert.match(endingText(32),/32.*GAME CLEAR/);
  assert.match(endingText(32),/https:\/\/chameleonjp\.com\/porch_pirate\/$/);
 }
 setLanguage('ja');
 assert.equal(endingLines.ja[0],'もう置き配泥棒なんてやってられるか！');
});


test('the widest crop keeps each visible pose, parcel and final title above the controls',()=>{
 const atlas=JSON.parse(readFileSync(new URL('../assets/ending/frames.json',import.meta.url)));
 const css=readFileSync(new URL('../styles/game.css',import.meta.url),'utf8');
 const [,limit]=css.match(/--side:min\(100cqw,(\d+)cqh\)/);
 const radius=50/Number(limit);
 const parcelBottom=project(VIEW.package,false,0).y+.056; // contact shadow
 for(const reduced of [false,true]){
  for(let frame=0;frame<=cue.burst*60;frame++){
   const t=frame/60,z=filmZoom(t,reduced),focus=filmFocus(t,reduced);
   const y=v=>.5+(v-.5)*z;
   assert.ok(y(parcelBottom)<focus+radius,'carton at '+t);
   if(t<cue.light)continue;
   for(const [i,id] of cast.entries()){
    const pose=performer(i,t);
    if(!onCamera(pose))continue;
    const sheet=atlas[id],[,,,height,,dy]=sheet.rects[pose.frame];
    const top=(pose.top+dy*pose.h/sheet.h)/1000;
    assert.ok(y(top)>focus-radius&&y(top+height*pose.h/sheet.h/1000)<focus+radius,id+' at '+t);
   }
  }
  const title=filmFocus(cue.clear,reduced);
  assert.ok(title-radius<.238&&title+radius>.70);
 }
});

test('reduced motion fixes both the lens and the wide-screen framing',()=>{
 for(let frame=0;frame<=60*(cue.clear+6);frame++){
  assert.equal(filmFocus(frame/60,true),filmFocus(0,true));
  assert.equal(filmZoom(frame/60,true),filmZoom(0,true));
 }
});

test('all running poses use the door lens, floor and depth of the actual yard',()=>{
 const point=project(VIEW.package,false,0);
 for(const [i,name] of cast.entries()){
  const start=performer(i,cue.assembled);
  assert.ok(start.feet>457&&start.feet<649,name+' must start between road and porch');
  assert.ok(start.feet<point.y*1000);
  let previous=start;
  for(let tick=0;tick<=(cue.burst-cue.run)*60;tick++){
   const current=performer(i,cue.run+tick/60);
   const {path,feet,unit,frame}=current;
   const {x,z,ground}=path;
   assert.ok(z<PORCH.stepOne&&ground===porchFloor(x,z));
   assert.ok(Math.hypot(x-VIEW.package[0],z-VIEW.package[2])>1.25);
   assert.equal(feet,project([x,ground,z],false,0).y*1000);
   assert.ok(path.depth>=previous.path.depth&&feet<=previous.feet&&unit<=previous.unit);
   assert.ok(unit>0&&Math.abs(current.top+2.06*unit-feet)<1e-6);
   if(frame>=firstTurn){
    const baked=framing(route(i,(frame-firstTurn)/fps));
    assert.equal(baked.left,current.left);
    assert.equal(baked.feet,current.feet);
    if(onCamera(current))assert.ok(frame<sheetFrames(i));
   }
   previous=current;
  }
 }
 const rows=[0,8,15].map(i=>performer(i,cue.assembled));
 assert.ok(rows[0].unit<rows[1].unit&&rows[1].unit<rows[2].unit);
 assert.ok(rows[0].feet<rows[1].feet&&rows[1].feet<rows[2].feet);
 assert.equal(formation.length,20);
 assert.ok(CAM.from[2]>VIEW.package[2]);
});

test('the escape paths never cross a neighbour or turn towards the parcel',()=>{
 for(let tick=0;tick<=(cue.burst-cue.run)*60;tick++){
  const castAt=cast.map((_,i)=>performer(i,cue.run+tick/60).path);
  for(const [i,a] of castAt.entries())for(const b of castAt.slice(i+1))
   assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.65);
 }
});

test('every packed pose fits its own sheet with room for filtering and no overlap',()=>{
 const atlas=JSON.parse(readFileSync(new URL('../assets/ending/frames.json',import.meta.url)));
 assert.deepEqual(Object.keys(atlas),cast);
 let pixels=0;
 for(const [i,id] of cast.entries()){
  const {w,h,width,height,rects}=atlas[id];
  pixels+=width*height;
  assert.equal(rects.length,sheetFrames(i));
  const file=readFileSync(new URL('../assets/ending/'+id+'.webp',import.meta.url));
  assert.equal(file.toString('ascii',12,16),'VP8X');
  assert.equal(file.readUIntLE(24,3)+1,width);
  assert.equal(file.readUIntLE(27,3)+1,height);
  for(const [f,[x,y,a,b,dx,dy]] of rects.entries()){
   assert.ok(x>0&&y>0&&a>0&&b>0&&x+a<width&&y+b<height);
   assert.ok(dx>=0&&dy>=0&&dx+a<=w&&dy+b<=h);
   for(const [u,v,c,d] of rects.slice(0,f))
    assert.ok(x+a+1<u||u+c+1<x||y+b+1<v||v+d+1<y);
  }
 }
 assert.ok(pixels*4<48*1024*1024);
});
