import {DEVIL} from '../src/game/devil.mjs';
import {colors,tintable} from '../src/game/palette.mjs';
import {makeScene} from '../src/render/scene.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {actorAt,daySpec,outcome,KITS,TYPES,carTravel} from '../src/game/core.mjs';
import {createColorPop} from '../src/render/color-pop.mjs';
import {landingSound,createGameAudio,movementCues,reactionSound,repeatImpact,spokenLine} from '../src/audio/game-audio.mjs';
import {passerAt,passerEnd,impactContext} from '../src/game/play-rules.mjs';
import {SECOND_BURST} from '../src/game/paint-contact.mjs';
import {drawTake} from '../src/audio/reactions.mjs';
import {closeup} from '../src/ui/closeup.mjs';
import {performanceFor,burstInPit} from '../src/animation/performance.mjs';
import {project} from '../src/render/doorcam.mjs';
const $=id=>document.getElementById(id);
for(const [i,c] of colors.entries())$('hue').append(new Option(c.name,String(i)));
const shadeFor=kit=>tintable(kit)&&colors[Number($('hue').value)]?.hex||KITS[kit]?.color||'#906937';
const ui={scene:$('scene'),colorLayer:$('colorLayer'),reaction:$('reaction')};
const scene=makeScene(ui.scene),pop=createColorPop(ui.colorLayer),sound=createGameAudio();
const buttons=[...document.querySelectorAll('[data-demo]')], reduced=matchMedia('(prefers-reduced-motion:reduce)');
let ticket=0,active=null;
const cross={delay:0,bystander:true,actors:['cautious']};
const options={
 door:['car_team',6.13,7.27,9.6,2,'後席に座る直前に発動します。箱が車外に落ちてから乗り込みます。'],
 van:['boss',7.16,8.94,10.7,1,'バンのドアが閉じてから発動します。箱は車内に残ります。'],
 onfoot:['scooter',3.7,5.44,8.14,2,'キックボードに戻る途中で落下し、箱を放してから乗車します。'],
 male:['sprinter',3.51,4.04,5.26,3,'男性の英語音声をランダムで再生します。'],
 female:['cautious',3.39,3.96,5.15,1,'女性の英語音声をランダムで再生します。'],
 pit:['sprinter',3.32,4.32,5.86,3,'落ちた後に選んだ箱が炸裂する場面を再生します。'],
 protest:['sprinter',3.33,4.68,5.9,3,'走り出した人がその場で向き直り、カメラに向かって文句を言います。'],
 shout:['sprinter',1.57,2.95,4.62,3,'タイトルと同じ人物です。中身や量を変えて何度でも比較できます。'],
 stare:['cautious',2.03,3.66,5.17,2,'手元の箱に目を落とし、言葉を失ってから、ぽつりとつぶやきます。'],
 duck:['scout',2.76,4.21,5.4,1,'膝を折って地面に伏せ、頭をかばったあとに起き上がります。'],
 panic:['impostor',1.87,3.62,5.65,2,'その場で足踏みしながら、慌てて手を振り回します。'],
 curse:['sprinter',1.77,3.05,4.64,2,'カメラをにらんで、握った拳を振りながら悪態をつきます。'],
 walk:['sprinter',-.83,Infinity,6.6,4,'芝生を踏む音、玄関の板の音、段ボールを持ち上げる小さな擦れ音を聞き比べられます。'],
 bike:['motorbike',0,7.42,8.86,2,'バイクを止めて箱を拾い、前の荷台に載せて出発します。','shout'],
 ride:['scooter',0,7.03,9.1,2,'キックボードで来て、同じ車体で出発します。命中すると一度停車します。','shout'],
 cross:['cautious',.75,Infinity,passerEnd(cross),2,'箱を持ち上げたあとで、通行人が庭の奥を横切ります。'],
 car:['car_team',3.93,7.84,9.7,2,'2人が乗り込んだ直後に発動。車内と車外の違いを確認できます。'],
 scout:['scout',0,2.85,5.9,1,'叫び声を上げ、炸裂した段ボールを投げ捨てて逃げます。','shout'],
 impostor:['impostor',0,3.61,6.72,3,'左右の様子をうかがってから箱を持ち上げ、カメラに文句を言います。','protest']
};
function paintLine(kind){
 active=kind;
 const [type,offset,hit,stop,route,message,custom]=options[kind];
 const kit=['pit','onfoot'].includes(kind)?4:Number($('payload').value);
 const setup=daySpec(Number($('setting').value));setup.weather='sunny';setup.events=[];
 const run=++ticket,level=Number($('load').value);
 pop.clear();buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.demo===kind)));
 $('fact').textContent=message;closeup(ui);
 sound.stop();sound.enable(true);if(Number($('payload').value)===DEVIL)sound.prepareTerror();scene.setup(setup);
 const event={actors:[type],crew:TYPES[type].car,delay:0},day=setup;
 let previous=null,plan=null,shade=null,last,t=offset,age=0,said=false,audio,spray=null,second=false;
 function frame(ms){
  if(ticket!==run)return;
  const rate=Number($('rate').value),dt=Math.min(.115,(ms-(previous??ms))/1000)*rate;previous=ms;
  if(!plan)t=Math.min(stop,hit,t+dt);
  else if(plan.kit===DEVIL&&age+dt>=plan.duration){
   active=null;buttons.forEach(b=>b.setAttribute('aria-pressed','false'));return;
  }else if(age<plan.duration)age=Math.min(plan.duration,age+dt);
  else t=Math.min(stop,t+dt);
  const actor={...actorAt(type,t,4,0,route,level),local:t},zoom=$('zoom').checked;
  if(t!==last)for(const cue of movementCues(actor,samplePose(actor),last,run))sound.play(cue.name,cue);
  last=t;
  if(t>=hit&&!plan){
   shade=shadeFor(kit);
   const random=['male','female','pit','car','door','van','onfoot'].includes(kind);
   plan=performanceFor(actor,random?{kit,take:drawTake()}:{kit},run,random?undefined:custom||kind);
   const context=impactContext(actor,0,event,t,day,kit,plan,reduced.matches);
   const r=outcome(actor,kit,context,day),at=samplePose(actor).parcel.center,depth=project(at)?.depth??5;
   spray=r.spray;
   if(kit===4)plan.pitCenter=spray.at;
   $('fact').textContent=kit===DEVIL?'悪魔　全身が震え、泡を吹いて気絶します。':(kit===4?'落とし穴':KITS[kit].name)+' ／ '+plan.english+'　'+plan.text;
   scene.splash(t,shade,0,r,at,{visual:0});
   audio={inside:actor.inCar,depth,crew:TYPES[type].car};
   reactionSound(sound,plan,audio,type);
  }
  if(plan?.pit&&plan.burstAt==null&&age>=1.48){
   const payload=Number($('payload').value);
   plan=burstInPit(plan,payload,age);shade=shadeFor(payload);
   const context=impactContext(actor,0,event,t+age,day,payload,plan,reduced.matches);
   const r=outcome(actor,payload,context,day);spray=r.spray;
   scene.splash(t,shade,0,r,spray.at,{visual:age*1000});
   if(payload===DEVIL){sound.stop();said=false}
   repeatImpact(sound,plan,audio);
   $('fact').textContent=payload===DEVIL?'落とし穴 ＋ 悪魔　今日の得点は −10,000 pt 固定です。':'落とし穴 ＋ '+KITS[payload].name+'　追加450点。箱を投げ捨てて逃げます。';
  }
  landingSound(sound,actor,plan,age,reduced.matches);
  const elapsed=age-(plan?.burstAt??0);
  if(spray?.kit===3&&!second&&elapsed>=SECOND_BURST){second=true;repeatImpact(sound,plan,audio,true)}
  if(spray)pop.draw(spray,elapsed,zoom,shade,reduced.matches,actor.inCar?carTravel(actor):0);
  if(plan&&age>=plan.delay&&!said){said=plan.said=true;spokenLine(sound,plan,audio,type)}
  const focus=closeup(ui,actor,plan,age,zoom,reduced.matches,true);
  scene.frame([actor],t,0,0,{zoom,level,focus,plan,actTime:age,impact:plan?[hit]:[],passer:kind==='cross'?passerAt(cross,t):null,
   visual:age*1000,reduced:reduced.matches});
  if(t<stop)requestAnimationFrame(frame);
  else {active=null;buttons.forEach(b=>b.setAttribute('aria-pressed','false'))}
 }
 scene.ready.then(ok=>{
  if(ticket!==run)return;
  if(ok)requestAnimationFrame(frame);
  else loadFailed();
 });
}
buttons.forEach(b=>b.addEventListener('click',()=>paintLine(b.dataset.demo)));
$('payload').addEventListener('change',()=>{if(active)paintLine(active)});
$('load').addEventListener('change',()=>{if(active)paintLine(active)});
$('zoom').addEventListener('change',()=>{if(!active)scene.frame([],0,0,0,{zoom:$('zoom').checked})});
document.addEventListener('visibilitychange',()=>{if(document.hidden)sound.stop()});
function loadFailed(){
 active=null;sound.stop();pop.clear();closeup(ui);
 buttons.forEach(b=>b.setAttribute('aria-pressed','false'));
 $('fact').textContent='映像を読み込めませんでした。ページを再読み込みしてください。';
}
function changeScene(){
 if(active){paintLine(active);return}
 const d=daySpec(Number($('setting').value));d.weather='sunny';d.events=[];scene.setup(d);
 const ready=scene.ready;
 ready.then(ok=>{
  if(active||ready!==scene.ready)return;
  if(!ok){loadFailed();return}
  scene.frame([],0,0,0,{zoom:$('zoom').checked});
 });
}
function showColors(){
 $('hue').disabled=!tintable(Number($('payload').value));
}
$('hue').addEventListener('change',changeScene);
$('payload').addEventListener('change',showColors);
showColors();
$('setting').addEventListener('change',changeScene);
changeScene();
