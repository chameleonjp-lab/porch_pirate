import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DEVIL,DEVIL_SCORE,DEVIL_RANK,DEVIL_TITLE,devilTime,dailyScore} from '../src/game/devil.mjs';
import {actorAt,TYPES,order,initial,fromJSON,outcome,rank,nextGrade,pitCombo,paintColor} from '../src/game/core.mjs';
import {pack,readableSave} from '../src/save/save-format.mjs';
import {settleDay,progressStore} from '../src/save/progress.mjs';
import {act,performanceFor,burstInPit,caption} from '../src/animation/performance.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {reactionSound,spokenLine} from '../src/audio/game-audio.mjs';
import {renderFanfare,musicRate} from '../src/audio/fanfare.mjs';
import {dayPhoto,photoTime,shareMessage,subjectCrop} from '../src/ui/share.mjs';

test('only a completed Day 11 opens a permanent, one-time 100,000 pt purchase',()=>{
 const prior={...initial(),day:11,cash:100000,owned:[0,2],pit:true,load:9};
 assert.equal(order(prior,'kit',DEVIL),prior);
 const short={...prior,day:12,cash:99999};
 assert.equal(order(short,'kit',DEVIL),short);
 const ready=settleDay(prior,11,0).data;
 const gift=order(ready,'kit',DEVIL);
 assert.equal(gift.cash,0);
 assert.deepEqual(gift.owned,[0,2,DEVIL]);
 assert.equal(order(gift,'kit',DEVIL),gift);
 assert.deepEqual(fromJSON(pack(gift)),gift);
 assert.equal(paintColor(gift,DEVIL),paintColor({...gift,colorMask:1,paint:1},DEVIL));
 assert.deepEqual(fromJSON(JSON.stringify({...gift,day:11})).owned,[0,2]);
 assert.equal(JSON.parse(pack(ready))[0],4);
 assert.equal(JSON.parse(pack({...ready,colorMask:7}))[0],5);
 assert.equal(JSON.parse(pack(gift))[0],6);
 for(const colorMask of [0,1,3,127])for(const paint of [0,1,2,7]){
  const record={...gift,colorMask,paint,best:1508,antenna:4,decoy:2,guide:true,zoom:true,sound:false};
  if(paint&&!(colorMask&(1<<(paint-1))))assert.equal(readableSave(JSON.parse(pack(record))),false);
  else assert.deepEqual(fromJSON(pack(record)),record);
 }
 for(const bad of [[6,11,1,2,3,0,0],[6,12,1,2,3],[6,12,1,2,3,128,0],[6,12,1,2,3,7,7],[7,13,1,2,3,0,0]]){
  assert.equal(readableSave(bad),false);
  const store=progressStore(()=>({getItem:()=>JSON.stringify(bad),setItem:()=>assert.fail('overwritten')}));
  store.update(d=>({...d,guide:true}));assert.ok(store.warning);
 }
});

test('daily score is fixed once, even after a pit, a miss and multiple activations',()=>{
 const shot=outcome(actorAt('cautious',3),DEVIL);
 const miss=outcome(actorAt('cautious',0),DEVIL);
 assert.ok(miss.miss);assert.equal(dailyScore([miss]),0);
 assert.equal(rank(0),'F');assert.equal(rank(-10000),'-SS');assert.equal(nextGrade(-10000),undefined);
 assert.equal(shot.title,'具現化した悪意');assert.equal(shot.penalty,0);assert.deepEqual(shot.bonuses,[]);
 const pit={score:993,parts:[{key:'pit',value:700}]};
 const combo=pitCombo(pit,shot);
 assert.ok(combo.devil);assert.equal(combo.score,-10000);
 assert.equal(dailyScore([shot,combo,pit,miss]),-10000);
 assert.equal(dailyScore([pit,miss]),993);
 for(const cash of [0,6000,10000,100000]){
  const {data,credit}=settleDay({...initial(),day:12,cash,bestV2:321},12,DEVIL_SCORE);
  assert.equal(data.cash,Math.max(0,cash-10000));assert.equal(data.bestV2,321);
  assert.equal(credit,-Math.min(cash,10000));
  assert.deepEqual(fromJSON(pack(data)),data);
  assert.equal(settleDay(data,12,DEVIL_SCORE).data.cash,data.cash);
 }
});

test('each actor stretches, trembles and stays unconscious, including in a car and after a pit',()=>{
 for(const [id,b] of Object.entries(TYPES))for(const local of [b.grab+.29,b.dur-.1]){
  const a=actorAt(id,local,4,0,0,9),direct=performanceFor(a,{kit:DEVIL});
  const pit=performanceFor(a,{kit:4});pit.pitCenter=[-3.4,.047,1.3];pit.said=true;
  for(const plan of [direct,burstInPit(pit,DEVIL,2.13)]){
   const start=plan.burstAt??0;
   const pose=(age,reduced=false)=>act(samplePose(a),a,plan,age+start,reduced);
   assert.equal(plan.said,false);
   assert.equal(photoTime(plan),start+devilTime.photo);
   const up=pose(1),shut=pose(3.83),down=pose(5.72);
   assert.ok(up.hands.every(v=>v[1]>up.head[1]));
   assert.ok(Math.abs(up.hips[0]-pose(1.03).hips[0])>Math.abs(pose(1,true).hips[0]-pose(1.03,true).hips[0]));
   assert.equal(up.expression.blink,0);assert.equal(shut.expression.blink,1);
   assert.ok(shut.head[1]>down.head[1]+1.2);
   assert.ok(down.faint>.99&&down.expression.blink===1);
   assert.equal(caption(plan,start+3.5),'');
   for(const zoom of [true,false]){
    const crop=subjectCrop(a,plan,photoTime(plan),zoom,null,false);
    assert.ok(crop.size>0&&crop.x>=0&&crop.x+crop.size<=1&&crop.y>=0&&crop.y+crop.size<=1);
   }
  }
 }
});

test('male and female screams are different, exactly 3 seconds and resume at normal speed',async()=>{
 const tracks=[];
 for(const [id,sex] of [['cautious','f'],['sprinter','m'],['motorbike','m'],['scooter','f']]){
  const plan=performanceFor(actorAt(id,5),{kit:DEVIL});
  const log=[],sound={play:(name,opts)=>log.push([name,opts])};
  reactionSound(sound,plan,{},id);spokenLine(sound,plan,{},id,1.27);
  assert.deepEqual(log.map(([name])=>name),['cardboard','terror-'+sex]);
  assert.equal(log[1][1].offset,1.27);assert.equal(log[1][1].rate,1);assert.equal(plan.mouth.length,60);
  const wave=await readFile(new URL('../assets/sound/terror-'+sex+'.wav',import.meta.url));
  assert.equal(wave.readUInt32LE(24),24000);assert.equal(wave.readUInt16LE(22),1);
  assert.equal(wave.readUInt16LE(34),16);assert.equal(wave.readUInt32LE(40),144000);
  const samples=new Int16Array(wave.buffer,wave.byteOffset+44,72000);
  assert.ok(samples.every(x=>Math.abs(x)<30000));
  for(let i=0;i<6;i++)assert.ok(samples.slice(i*12000,i*12000+12000).some(x=>Math.abs(x)>6400));
  tracks.push(wave);
 }
 assert.ok(!tracks[0].equals(tracks[1]));
 const song=renderFanfare(DEVIL_RANK);
 assert.equal(song.length,musicRate*12);
 assert.ok(song.every(v=>Number.isFinite(v)&&Math.abs(v)<.7));
 assert.equal(Math.abs(song[0])+Math.abs(song.at(-1)),0);
 assert.ok(song.some(v=>Math.abs(v)>.1));
});
test('capture only the infested pose, before foam, with the special score and title in the post',()=>{
 const plan=performanceFor(actorAt('cautious',3),{kit:DEVIL}),calls=[];
 const day=dayPhoto((ui,a,p,t)=>{calls.push(t);return 'mosaic'});
 day.start(plan);
 for(const t of [.42,1.67,2.12,3.25,4.87])day.afterFrame(null,{},plan,t,false,null,false,'昼');
 assert.deepEqual(calls,[2.12]);
 assert.ok(calls[0]<devilTime.foam);
 const photo=day.take();
 const {body}=shareMessage('https://chameleonjp.com/porch_pirate/',{...photo,day:12,score:'-10,000',rank:DEVIL_RANK});
 for(const text of ['昼の箱　悪魔','-10,000 pt','-SS',DEVIL_TITLE])assert.ok(body.includes(text));
});
