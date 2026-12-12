import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {shuffledTakes} from '../src/audio/reactions.mjs';
import {actorAt,outcome,miss} from '../src/game/core.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {performanceFor} from '../src/animation/performance.mjs';
import {readings} from '../src/audio/dialogue.mjs';
test('20 unique English takes for each cast, without repeats at bag boundaries',()=>{
 const next=shuffledTakes(),lines=new Set(),counts={};
 for(let i=0;i<20;i++){
  const a=performanceFor(actorAt('sprinter',4),{take:i}),b=performanceFor(actorAt('cautious',4),{take:i});
  assert.equal(a.key[0],'m');assert.equal(b.key[0],'f');assert.equal(a.english,b.english);
  assert.ok(/[a-z]/.test(a.english));assert.equal(a.text,b.text);
  lines.add(a.english);counts[a.feeling]=(counts[a.feeling]||0)+1;
 }
 assert.equal(lines.size,20);assert.equal(Object.keys(readings).length,40);
 assert.deepEqual(Object.values(counts).sort(),[6,7,7]);
 let prior;
 for(let j=0;j<15;j++){
  const bag=Array.from({length:20},()=>next());
  assert.equal(new Set(bag).size,20);assert.notEqual(bag[0],prior);prior=bag.at(-1);
 }
});
test('arrival direction, exit direction and suspicious head turns are not identical',()=>{
 const p=(time,route)=>samplePose({...actorAt('sprinter',time),route},0);
 assert.ok(p(.20,0).hips[0]<p(.20,1).hips[0]-2);
 assert.ok(p(5.06,0).hips[0]<p(5.06,1).hips[0]-1);
 assert.ok(Math.abs(p(1.45,3).look[0]-p(1.45,4).look[0])>.13);
});
test('distinct local English voice, scream, footsteps, liquid and door audio are valid WAV',async()=>{
 const names=['pops','earth','dust','wet','shoe','shoe-deck','door','cardboard','shout','yelp','angry','angry-low','hey','no','look','what'];
 const buffers=await Promise.all(names.map(name=>readFile(new URL('../assets/sound/'+name+'.wav',import.meta.url))));
 const unique=new Set();
 for(const b of buffers){assert.equal(b.subarray(0,4).toString(),'RIFF');assert.ok(b.length>4000&&b.length<200000);unique.add(b.toString('base64'));}
 assert.equal(unique.size,names.length);
});
test('running follows pickup and is not just the walk at double playback',()=>{
 const a=samplePose(actorAt('sprinter',1.1)), b=samplePose(actorAt('sprinter',4.3)),c=samplePose(actorAt('cautious',4.3));
 assert.equal(a.run,0);assert.equal(c.run,0);assert.ok(b.run>.96);
});
test('paint marks arrive after flight time and the closed cabin cannot stain the ground',async()=>{
 assert.deepEqual(outcome(actorAt('car_team',8,3)).spray.floor,[]);
 const entries=outcome(actorAt('sprinter',3.1)).spray.floor;
 assert.ok(entries.length>30);
 assert.ok(entries.every(e=>e.hitMs>=0&&e.hitMs<=1300));
 assert.ok(new Set(entries.map(p=>Math.round(p.hitMs))).size>6);
});
