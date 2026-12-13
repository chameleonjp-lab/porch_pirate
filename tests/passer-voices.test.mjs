import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {victimCry,nextPasser,passerVoices,preparePasser,playPasser,passerCue} from '../src/audio/passer.mjs';
import {languages,setLanguage} from '../src/i18n/index.mjs';
import {mouth} from '../src/audio/passer-mouth.mjs';
import {createGameAudio} from '../src/audio/game-audio.mjs';
test('twelve distinct, audible mono files with complete jaw envelopes and captions',()=>{
 const hashes=new Set();
 for(const [name,keys] of Object.entries(mouth)){
  const file=readFileSync(new URL('../assets/sound/'+name+'.wav',import.meta.url));
  assert.equal(file.toString('ascii',0,4),'RIFF');
  assert.equal(file.readUInt16LE(22),1);
  assert.equal(file.readUInt32LE(24),24000);
  assert.equal(file.readUInt16LE(34),16);
  assert.equal(file.readUInt32LE(40),file.length-44);
  assert.equal(keys.length,Math.ceil((file.length-44)/2400));
  let power=0,peak=0;
  for(let i=44;i<file.length;i+=2){
   const v=file.readInt16LE(i)/32768;
   power+=v*v;peak=Math.max(peak,Math.abs(v));
  }
  assert.ok(peak<.96&&Math.sqrt(power*2/(file.length-44))>.095);
  hashes.add(createHash('sha256').update(file).digest('hex'));
 }
 assert.equal(hashes.size,12);
 for(const [lang] of languages){
  setLanguage(lang);
  const sets=[0,1,2,3].map(i=>passerVoices(i,i,i));
  for(let j=0;j<3;j++){
   assert.ok(sets.every(v=>v[j].text.trim().length));
   assert.equal(new Set(sets.map(v=>v[j].text)).size,4);
  }
 }
 setLanguage('ja');
});
test('every bag covers all four cries and shouts. Comments match the actual item',()=>{
 const take=Array.from({length:8},(_,i)=>passerVoices(i%4));
 for(let j=0;j<2;j++){
  assert.equal(new Set(take.slice(0,4).map(row=>row[j].index)).size,4);
  assert.equal(new Set(take.slice(4).map(row=>row[j].index)).size,4);
  assert.notEqual(take[3][j].name,take[4][j].name);
 }
 assert.deepEqual(take.slice(0,4).map(v=>v[2].text),['シャツが台無し！','前が見えない！','耳がキーンとする！','またなの！？']);
});
test('fast, late, pit and missed presses keep the three lines timed independently, even on resume',()=>{
 for(let i=0;i<4;i++)for(const delay of [0,1.97,5,null]){
  const calls=[],prep=[];
  const audio={play:(name,opts)=>calls.push([name,opts.offset]),prepareCue:name=>prep.push(name)};
  const c={voices:passerVoices(i,i,i),at:.65,person:{x:-3.8}};
  preparePasser(audio,c.voices);assert.equal(prep.length,3);
  if(delay==null){c.expired=true;c.resume=2.65}
  else c.action={now:c.at+Math.min(1.97,delay),hit:c.at+delay+1.13};
  const hit=c.action?.hit;
  for(let j=0;j<90;j++){
   const t=j*.112;playPasser(audio,c,t);
   const cue=passerCue(c,t);
   if(cue){
    assert.ok(cue.open>=0&&cue.open<=1);
    assert.ok(t>=c.at);
    if(hit)assert.ok(t<hit||t>=hit+1.03,'no speech over the thief scream');
   }
  }
  assert.deepEqual(calls.map(v=>v[0]),c.voices.filter(v=>delay!=null||v.group!=='shout').map(v=>v.name));
  if(hit){
   playPasser(audio,c,hit+1.27,true);
   assert.ok(Math.abs(calls.at(-1)[1]-.24)<.0001);
  }
 }
});
test('voice playback remains silent until enabled',()=>{
 const sound=createGameAudio();
 for(const name of Object.keys(mouth))assert.equal(sound.play(name),false);
});

test('misses, muted visits and retries do not consume unplayed voice variants',()=>{
 let previous;
 const heard={scream:[],shout:[]};
 for(let i=0;i<8;i++){
  // An unaffected visitor, then a different kit and a muted visit.
  const held=nextPasser(0,previous);
  const muted={voices:nextPasser(2,held),at:0,person:{x:0}};
  playPasser({play:()=>false},muted,.05);
  const voices=nextPasser(i%4,muted.voices);
  for(let j=0;j<2;j++)assert.equal(voices[j].index,held[j].index);
  assert.equal(voices[2].index,i%4);
  const c={voices,at:0,person:{x:0}};
  const audio={play:name=>{heard[name.split('-')[1]].push(name);return true}};
  playPasser(audio,c,.03);playPasser(audio,c,.09);
  if(i%2){c.action={now:.32,hit:2};playPasser(audio,c,1.16)}
  previous=voices;
 }
 assert.equal(heard.scream.length,8);
 assert.equal(heard.shout.length,4);
 assert.equal(new Set(heard.shout).size,4);
 for(const i of [0,4])assert.equal(new Set(heard.scream.slice(i,i+4)).size,4);
});

test('restoring sound just after the clang retains the cry without replaying it over the comment',()=>{
 for(const key of ['f1','m3']){
  const calls=[],audio={play:(clip,args)=>calls.push({clip,...args})};
  for(const age of [-.1,0,.035,.055,.213,1.03,2])victimCry(audio,{key},age);
  assert.equal(calls.length,4);
  assert.ok(calls.every(c=>c.clip==='reaction-'+key[0]+'3'));
  assert.equal(calls[0].delay,.055);
  assert.ok(Math.abs(calls[1].delay-.02)<1e-6);
  assert.equal(calls[2].delay,0);
  assert.equal(calls[2].offset,0);
  assert.ok(Math.abs(calls[3].offset-.158)<1e-6);
 }
});
