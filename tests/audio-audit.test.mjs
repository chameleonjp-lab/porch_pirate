import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameAudio,playStory,sceneSound,spokenLine} from '../src/audio/game-audio.mjs';

const tick=()=>new Promise(resolve=>setImmediate(resolve));

async function audioRig(t){
 const saved=['document','window','fetch'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]);
 t.after(()=>{for(const [k,d] of saved)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]});
 const fetched=[],played=[],pending=new Map();
 const node=()=>({gain:{},frequency:{},Q:{},playbackRate:{},connect(){},disconnect(){},
  start(at,offset,duration){played.push({file:this.buffer.file,at,offset,duration})},
  stop(){this.onended?.()}
 });
 class Context {
  state='running';currentTime=0;createGain=node;createBiquadFilter=node;createBufferSource=node;
  async decodeAudioData(file){return {file,duration:6}}
 }
 globalThis.window={AudioContext:Context};globalThis.document={hidden:false};
 globalThis.fetch=async url=>{
  const name=url.pathname.split('/').at(-1).slice(0,-4);
  fetched.push(name);
  return {ok:true,arrayBuffer:()=>pending.get(name)??name};
 };
 const delay=name=>{
  let release;
  pending.set(name,new Promise(resolve=>release=()=>resolve(name)));
  return release;
 };
 const audio=createGameAudio();audio.enable(true);await tick();
 fetched.length=0;
 return {audio,fetched,played,delay};
}

test('resuming a late-game scene does not discard its prepared dialogue or refetch at the first syllable',async t=>{
 const {audio,fetched,played}=await audioRig(t);
 const history=[...Array.from({length:10},(_,i)=>'order-'+i),
  ...[7,8,9].flatMap(k=>['scene-'+k+'-m','scene-'+k+'-f']),
  'bike-rest','bike-brake','bike-away','wheel-rest','wheel-brake','wheel-away','car-away','dispatch','haunt','zap'];
 for(const clip of history){audio.prepareCue(clip);await tick()}
 // As at the start of each day, preload both possible voices for the equipped kit.
 audio.prepareCue('scene-7-m');audio.prepareCue('scene-7-f');
 const line={kit:7,key:'m-7',words:{last:{file:'cue-bike-m2'},second:3.3},
  script:[{who:'police',start:4.65}],effects:[{name:'cue-extra-m8',time:6.18,end:7.3,rate:1}]};
 audio.prepareCue(line.effects[0].name);sceneSound(audio,line,{});await tick();
 fetched.length=0;played.length=0;
 for(let i=0;i<4;i++){
  audio.enable(false);audio.enable(true);
  audio.prepareCue('scene-7-m');audio.prepareCue('scene-7-f');
  sceneSound(audio,line,{},4.1);spokenLine(audio,line,{},'duo',.8);
  await tick();
  playStory(audio,line,{},6.49,true);await tick();
 }
 assert.deepEqual(fetched,[]);
 assert.equal(played.filter(r=>r.file==='cue-extra-m8').length,4);
 for(const voice of played.filter(r=>r.file==='cue-bike-m2')){
  assert.equal(voice.offset,.8);
  assert.ok(Math.abs(voice.offset+voice.duration-1.305)<1e-6,'speech ends before the police command');
 }
 assert.equal(played.filter(r=>r.file==='cue-bike-m2').length,4);
});

test('concurrent loads keep recent clips even if obsolete clips finish decoding last',async t=>{
 const {audio,fetched,played,delay}=await audioRig(t);
 const clips=['bike','extra','ghost','squad'].flatMap(group=>Array.from({length:10},(_,i)=>'cue-'+group+'-m'+i));
 const release=clips.map(delay);
 for(const name of clips)audio.prepareCue(name);
 release.reverse().forEach(f=>f());await tick();
 fetched.length=0;
 for(const name of clips.slice(-6))audio.play(name);
 assert.equal(played.length,6);
 assert.deepEqual(fetched,[]);
 audio.play(clips[0]);await tick();
 assert.deepEqual(fetched,[clips[0]],'the oldest request must not stay cached');
});

test('a pending command resumes once inside its own window and cannot leak into a later scene',async t=>{
 const {audio,delay,played,fetched}=await audioRig(t);
 const release=delay('order-2');
 const line={effects:[{name:'order-2',time:4.65,end:6.11,rate:1}]};
 playStory(audio,line,{},4.68);
 audio.enable(false);audio.enable(true);playStory(audio,line,{},5.16,true);
 release();await tick();playStory(audio,line,{},5.19);
 assert.deepEqual(fetched,['order-2']);assert.equal(played.length,1);
 assert.ok(Math.abs(played[0].offset-.51)<1e-6);
 assert.ok(Math.abs(played[0].duration-.95)<1e-6);
 const later=delay('cue-extra-f7');
 audio.play('cue-extra-f7');audio.stop();later();await tick();
 assert.equal(played.length,1);
});
