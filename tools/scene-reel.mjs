// Build an optional audio check reel with the game's own scene, rig, impact
// simulation, jaw movement, cues and subtitles. Nothing loads during play.
import './render-setup.mjs';
import {createCanvas} from '@napi-rs/canvas';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,writeFile,unlink,rmdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {makeScene} from '../src/render/scene.mjs';
import {performanceFor,caption,act} from '../src/animation/performance.mjs';
import {actorAt,daySpec,outcome,KITS} from '../src/game/core.mjs';
import {impactContext} from '../src/game/play-rules.mjs';
import {createColorPop} from '../src/render/color-pop.mjs';
import {reactionSound,spokenLine,repeatImpact,landingSound} from '../src/audio/game-audio.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {project} from '../src/render/doorcam.mjs';
import {SECOND_BURST} from '../src/game/paint-contact.mjs';

if(!process.argv[2]){
 const out=await mkdtemp(tmpdir()+'/acting-');
 for(let i=0;i<3;i++)execFileSync(process.execPath,['--expose-gc',process.argv[1],String(i),out+'/'+i+'.mp4'],{stdio:'inherit'});
 await writeFile(out+'/list.txt',[0,1,2].map(i=>'file '+i+'.mp4').join('\n'));
 execFileSync('ffmpeg',['-v','error','-y','-f','concat','-i',out+'/list.txt','-c','copy','-movflags','+faststart',fileURLToPath(new URL('../review/reactions.mp4',import.meta.url))]);
 for(const f of ['0.mp4','1.mp4','2.mp4','list.txt'])await unlink(out+'/'+f);
 await rmdir(out);
 process.exit(0);
}
const layers=[],side=864,root={clientWidth:side,clientHeight:side,append:c=>layers.push(c)};
const scene=makeScene(root),pop=createColorPop(root);
const w=720,h=540,screen=createCanvas(w,h),g=screen.getContext('2d'),fps=20,sr=24000;
const dir=await mkdtemp(tmpdir()+'/paint-reel-');
const video=dir+'/video.mp4',audio=dir+'/sound.raw';
const ff=spawn('ffmpeg',['-nostdin','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgba','-video_size',w+'x'+h,'-r',String(fps),'-i','pipe:0','-an','-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-crf','21','-preset','fast',video],{stdio:['pipe','inherit','inherit']});
const events=[];let frame=0;
const mixer={play:(name,opts)=>events.push({name,time:frame/fps,...opts})};
for(const [id,t,take,kit,location,route,label] of [
 ['sprinter',2.95,7,0,0,3,'叫び声'],
 ['impostor',3.62,8,3,1,1,'悲鳴'],
 ['scout',2.98,0,1,3,2,'怒号']
].slice(+process.argv[2],+process.argv[2]+1)){
 const day={...daySpec(1),location,weather:'sunny',events:[]},paint=KITS[kit].color;
 scene.setup(day);if(!await scene.ready)throw Error('scene setup');
 const a=actorAt(id,t,0,0,route),plan=performanceFor(a,{take,kit});
 const r=outcome(a,kit,{...impactContext(a,0,{actors:[id],delay:0},t,day,kit,plan),level:3,seed:5});
 const fx={depth:project(r.spray.at).depth};
 console.log(label,plan.english,plan.delay,plan.duration);
 const max=Math.ceil(plan.duration*fps);
 for(let n=-12;n<max;n++,frame++){
  const age=n/fps,actor=n<0?actorAt(id,t+age,0,0,route):a;
  if(n===0){scene.splash(t,paint,0,r,r.spray.at,{visual:0});reactionSound(mixer,plan,fx,id)}
  if(kit===3&&n===Math.ceil(fps*SECOND_BURST))repeatImpact(mixer,plan,fx,true);
  if(n===Math.ceil(fps*plan.delay))spokenLine(mixer,plan,fx,id);
  landingSound(mixer,actor,plan,age,false);
  const focus=act(samplePose(actor),actor,plan,age,false);
  const head=project(focus.head,true);
  const x=Math.max(w-side,Math.min(0,w/2-head.x*side)),y=Math.max(h-side,Math.min(0,h*.33-head.y*side));
  scene.frame([actor],actor.local,0,0,{plan:n<0?null:plan,actTime:age,zoom:true,visual:age*1000,level:3});
  pop.draw(r.spray,age,true,paint);
  g.fillStyle='#071425';g.fillRect(0,0,w,h);
  for(const c of [layers[0],layers[1],layers[3],layers[2],layers[4]])g.drawImage(c,x,y,side,side);
  g.textAlign='left';g.font='bold 23px "Noto Sans CJK JP",sans-serif';
  g.fillStyle='#06101dc9';g.fillRect(13,14,115,42);g.fillStyle='#fff';g.fillText(label,31,43);
  const line=caption(plan,age);
  if(line){
   g.font='bold 31px "Noto Sans CJK JP",sans-serif';g.textAlign='center';
   const width=g.measureText(line).width+44;
   g.fillStyle='#04101dde';g.fillRect((w-width)/2,h-76,width,52);
   g.fillStyle='#fff';g.fillText(line,w/2,h-39);
  }
  if(!ff.stdin.write(Buffer.from(g.getImageData(0,0,w,h).data)))await once(ff.stdin,'drain');
  screen.width=w;if(frame%8===0)globalThis.gc?.();
 }
}
ff.stdin.end();if((await once(ff,'close'))[0])throw Error('encode');
const samples=new Float32Array(frame*sr/fps);
for(const {name,time,delay=0,rate=1,level=1,offset=0} of events){
 const raw=await readFile(new URL('../assets/sound/'+name+'.wav',import.meta.url));
 const pos=raw.indexOf('data')+8;
 const start=Math.round((time+delay)*sr);
 for(let i=start;i<samples.length;i++){
  const idx=pos+2*Math.round(offset*sr+(i-start)*rate);if(idx+2>raw.length)break;
  samples[i]+=.75*level*raw.readInt16LE(idx)/32768;
 }
}
for(let i=0;i<samples.length;i++)samples[i]=Math.tanh(samples[i]);
await writeFile(audio,new Uint8Array(samples.buffer));
const path=process.argv[3];
const mux=spawn('ffmpeg',['-loglevel','error','-nostdin','-y','-i',video,'-f','f32le','-ar',String(sr),'-ac','1','-i',audio,'-c:v','copy','-c:a','aac','-b:a','80k','-movflags','+faststart',path],{stdio:'inherit'});
if((await once(mux,'close'))[0])throw Error('audio');
await unlink(audio);await unlink(video);await rmdir(dir);
console.log(frame,'frames',events.length,'cues');
