// Generate full-rig scene footage with exactly the same perspective and camera cuts as the review page.
import './render-setup.mjs';
import {createCanvas} from '@napi-rs/canvas';
import {once} from 'node:events';
import {writeFile} from 'node:fs/promises';
import {makeScene} from '../src/render/scene.mjs';
import {performanceFor} from '../src/animation/performance.mjs';
import {actorAt,daySpec,outcome,KITS} from '../src/game/core.mjs';
import {impactContext} from '../src/game/play-rules.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {closeup} from '../src/ui/closeup.mjs';
const layers=[],W=480,root={clientWidth:W,clientHeight:W,append:c=>layers.push(c),getBoundingClientRect:()=>({width:W,height:W}),style:{setProperty(){}}};
const scene=makeScene(root),ui={scene:root,reaction:{style:{},dataset:{}},colorLayer:{style:{}}};
const screen=createCanvas(W,W),g=screen.getContext('2d'),fps=20;
const [dir,mode,sex='m']=process.argv.slice(2);
for(const kit of mode==='proof'?[7,8,9]:[Number(mode)]){
 const id=sex==='m'?'sprinter':'cautious',time=sex==='m'?3.52:3.64;
 const day={...daySpec(1),location:kit-3,weather:'sunny',events:[],myCar:false};
 scene.setup(day);if(!await scene.ready)throw Error('scene setup');
 const a=actorAt(id,time,4,0,3,6),plan=performanceFor(a,{kit});
 const context=impactContext(a,0,{actors:[id],delay:0},time,day,kit,plan);
 const r=outcome(a,kit,context,day);
 scene.splash(time,KITS[kit].color,0,r,samplePose(a).parcel.center,{visual:0});
 const shots=mode==='proof'?({7:[.8,2.6,3.7,5.72],8:[.51,2.22,6.5,8.6,10.38,12.9,13.6,14.8],9:[.54,3.25,5.3,9.45,11.55,13.86]})[kit]:
 Array.from({length:[3,1,5][kit-7]*fps},(_,i)=>[.22,.14,.32][kit-7]+i/fps);
 for(const age of shots){
  const focus=closeup(ui,a,plan,age,false,false,true);
  scene.frame([a],time,0,0,{zoom:false,level:6,plan,focus,actTime:age,impact:[time],visual:age*1000});
  g.fillStyle='#182533';g.fillRect(0,0,W,W);
  for(const c of [layers[0],layers[1],layers[3],layers[2]]){
   const s=c===layers[3]?1:focus?.scale??1;
   const x=c===layers[3]?0:focus?.dx??0,y=c===layers[3]?0:focus?.dy??0;
   g.drawImage(c,W*(x+.5-s/2),W*(y+.5-s/2),s*W,s*W);
  }
  if(mode==='proof')await writeFile(dir+'/'+kit+'-'+Math.round(age*100).toString().padStart(4,'0')+'.png',screen.toBuffer('image/png'));
  else if(!process.stdout.write(Buffer.from(g.getImageData(0,0,W,W).data)))await once(process.stdout,'drain');
  screen.width=W;if(shots.indexOf(age)%8===0)globalThis.gc?.();
 }
}
