import {routesFor} from '../src/audio/story.mjs';
import {isRider} from '../src/game/cast.mjs';
import {DEVIL} from '../src/game/devil.mjs';
import {GHOST_RANK,GHOST_SCORE} from "../src/game/patrol.mjs";
import ja from "../src/i18n/ja.mjs";
import {specialResult} from "../src/ui/special-result.mjs";
import {isScene,PATROL,SQUAD,GHOST} from '../src/game/patrol.mjs';
import {LOVE,isKnockout} from '../src/game/love.mjs';
import {colors,tintable} from '../src/game/palette.mjs';
import {makeScene} from '../src/render/scene.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {actorAt,daySpec,outcome,KITS,TYPES,carTravel} from '../src/game/core.mjs';
import {createColorPop} from '../src/render/color-pop.mjs';
import {playStory,landingSound,createGameAudio,movementCues,reactionSound,repeatImpact,spokenLine} from '../src/audio/game-audio.mjs';
import {passerAt,passerEnd,impactContext} from '../src/game/play-rules.mjs';
import {SECOND_BURST} from '../src/game/paint-contact.mjs';
import {syncTaunt} from '../src/audio/taunts.mjs';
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
const forced={love:LOVE,patrol:PATROL,squad:SQUAD,ghost:GHOST};
const finalScene=p=>isKnockout(p)||isScene(p)||p?.kit===DEVIL;
const options={
 pair:['duo',7.68,8.46,14.5,3,'車種・発動時点と箱の中身を選んで再生できます。'],
 patrol:['sprinter',2.72,3.52,4.1,3,'呼んでみた ／ 黒煙のあと、アメリカの白バイ隊員が到着します。'],
 squad:['sprinter',2.72,3.52,4.1,3,'終わったね ／ 感電から目を覚ますとパトカー2台が到着。4人が降りてきます。'],
 ghost:['sprinter',2.72,3.52,4.1,3,'ずっと一緒 ／ 気絶しても、逃げ出しても、幽霊は背中にいます。'],
 cruiser:['cruiser',-1.52,Infinity,10.74,2,'Day 12 ／ 大型バイクから降りて箱を運び、道路に沿って走り去ります。'],
 runner:['runner',-1.52,Infinity,10.1,3,'Day 15 ／ 走って近づき、荷物を抱えて道路に沿って逃げます。'],
 duo:['duo',-1.52,Infinity,16.14,2,'Day 20 ／ カメラの前で二人が挑発。もう一度押すと別の掛け合いを再生します（全10種類）。'],
 deep:['sprinter',3.34,4.32,6.4,3,'落とし穴 ／ Lv 9 の深さを確認できます。追撃なしで再生します。'],
 love:['sprinter',2.34,3.52,5.6,3,'愛の手 ／ もう一度タップすると、テープの絡み方が変わります。'],
 door:['car_team',6.13,7.27,9.6,2,'後席に座る直前に発動します。箱が車外に落ちてから乗り込みます。'],
 van:['boss',7.16,8.94,10.7,1,'バンのドアが閉じてから発動します。箱は車内に残ります。'],
 onfoot:['scooter',3.7,5.44,8.14,2,'キックボードに戻る途中で落下し、箱を放してから乗車します。'],
 male:['sprinter',3.51,4.04,5.26,3,'男性の叫び声と字幕をランダムで再生します。'],
 female:['cautious',3.39,3.96,5.15,1,'女性の叫び声と字幕をランダムで再生します。'],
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
 let [type,offset,hit,stop,route,message,custom]=options[kind];
 if(kind in forced&&$('sex').value==='f'){type='cautious';hit=3.64;offset=hit-.88}
 if(kind in forced){$('payload').value=String(forced[kind]);showColors()}
 const payload=Number($('payload').value);
 tuneVehicle();
 const timing=kind==='pair'?$('pairWhen').value:'';
 if(timing){
  if(matchMedia('(orientation:portrait)').matches)document.querySelector('.review-feed').scrollIntoView({block:'start'});
  type=$('pairCar').value;
  const b=TYPES[type],seat=b.dur-1.12;
  hit=isRider(type)?{walk:b.grab+.64,pit:5.46,fall:5.46,driver:5.85,door:6.17,seat:6.46,away:b.dur-.81}[timing]:{walk:b.grab+.92,pit:b.grab+1.84,fall:b.grab+1.84,driver:seat-.48,door:seat-.12,seat:seat+.28,away:b.dur+.19}[timing];
  offset=hit-(timing==='seat'||timing==='away'?1.65:.94);
  stop=b.dur+1.44;
  message=$('pairCar').selectedOptions[0].text+' ／ '+$('pairWhen').selectedOptions[0].text+' ／ '+(timing==='fall'?'落とし穴':KITS[payload].name);
 }
 const choice=timing&&payload===GHOST?{ghostRoute:$('ghostRoute').value,direction:Number($('escapeDir').value)}:{};
 const kit=['pit','onfoot','deep'].includes(kind)||['pit','fall'].includes(timing)?4:payload;
 const setup=daySpec(Number($('setting').value));setup.location=Number($('setting').value)-1;setup.weather='sunny';setup.events=[];
 const run=++ticket,level=kind==='deep'?9:Number($('load').value);
 pop.clear();buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.demo===kind)));
 $('fact').textContent=message;closeup(ui);
 sound.stop();sound.enable(true);scene.setup(setup);
 const event={actors:[type],crew:TYPES[type].car,delay:0},day=setup;
 let heckle,previous=null,plan=null,shade=null,last,t=offset,age=0,said=false,audio,spray=null,second=false;
 function frame(ms){
  if(ticket!==run)return;
  const rate=Number($('rate').value),dt=Math.min(.115,(ms-(previous??ms))/1000)*rate;previous=ms;
  if(!plan)t=Math.min(stop,hit,t+dt);
  else if(age<plan.duration)age=Math.min(plan.duration-(finalScene(plan)?.01:0),age+dt);
  else t=Math.min(stop,t+dt);
  const actor={...actorAt(type,t,4,0,route,level),local:t},zoom=$('zoom').checked;
  heckle=syncTaunt(actor,heckle,sound,true);
  if(t!==last)for(const cue of movementCues(actor,samplePose(actor),last,run))sound.play(cue.name,cue);
  last=t;
  if(t>=hit&&!plan){
   shade=shadeFor(kit);
   const random=['pair','male','female','pit','car','door','van','onfoot','deep'].includes(kind);
   plan=performanceFor(actor,random?{kit,take:drawTake(),...choice}:{kit,...(['shout','stare','protest','curse','duck','panic'].includes(kind)?{take:20}:{})},run,random?undefined:custom||kind);
   const context=impactContext(actor,0,event,t,day,kit,plan,reduced.matches);
   const r=outcome(actor,kit,context,day),at=samplePose(actor).parcel.center,depth=project(at)?.depth??5;
   spray=r.spray;
   if(kit===4)plan.pitCenter=spray.at;
  if(timing&&kit===GHOST){
   const label=[...$('ghostRoute').options].find(o=>o.value===plan.ghostRoute).text;
   message+=' ／ '+label+'・'+(plan.direction===1?'右':'左');
  }
   $('fact').textContent=timing||kit===DEVIL?(timing?message:KITS[kit].name):isScene(plan)?options[Object.keys(forced).find(key=>forced[key]===kit)][5]:kind==='deep'?message:kit===LOVE?options.love[5]+'　清掃費 '+r.penalty+' pt（通常の約半額）':(kit===4?'落とし穴':KITS[kit].name)+' ／ '+plan.english+'　'+plan.text;
   scene.splash(t,shade,0,r,at,{visual:0});
   audio={inside:actor.inCar,depth,actorId:type,crew:TYPES[type].car};
   reactionSound(sound,plan,audio,type);
  }
  if(kind!=='deep'&&timing!=='fall'&&plan?.pit&&plan.burstAt==null&&age>=1.48){
   plan=burstInPit(plan,payload,age);shade=shadeFor(payload);
   const context=impactContext(actor,0,event,t+age,day,payload,plan,reduced.matches);
   const r=outcome(actor,payload,context,day);spray=r.spray;
   scene.splash(t,shade,0,r,spray.at,{visual:age*1000});
   if(finalScene(plan)){sound.stop();said=false}
   repeatImpact(sound,plan,audio);
   $('fact').textContent='落とし穴 ＋ '+KITS[payload].name+(payload===GHOST?'　この日は −20,000 pt 固定です。':'　追加450点。');
  }
  landingSound(sound,actor,plan,age,reduced.matches);
  const elapsed=age-(plan?.burstAt??0);
  if(plan)playStory(sound,plan,audio,elapsed);
  if(spray?.kit===3&&!second&&elapsed>=SECOND_BURST){second=true;repeatImpact(sound,plan,audio,true)}
  if(spray&&!finalScene(plan))pop.draw(spray,elapsed,zoom,shade,reduced.matches,actor.inCar?carTravel(actor):0);
  if(plan&&age>=plan.delay&&!said){said=plan.said=true;spokenLine(sound,plan,audio,type)}
  const focus=closeup(ui,actor,plan,age,zoom,reduced.matches,true);
  scene.frame([actor],t,0,0,{zoom,level,focus,plan,actTime:age,impact:plan?[hit]:[],passer:kind==='cross'?passerAt(cross,t):null,
   visual:age*1000,reduced:reduced.matches});
  if(t<stop&&(!finalScene(plan)||age<plan.duration-.01))requestAnimationFrame(frame);
  else {active=null;buttons.forEach(b=>b.setAttribute('aria-pressed','false'))}
 }
 scene.ready.then(ok=>{
  if(ticket!==run)return;
  if(ok)requestAnimationFrame(frame);
  else loadFailed();
 });
}
buttons.forEach(b=>b.addEventListener('click',()=>paintLine(b.dataset.demo)));
$('payload').addEventListener('change',()=>{if(active)paintLine(active in forced?($('sex').value==='f'?'female':'male'):active)});
$('sex').addEventListener('change',()=>{if(active in forced)paintLine(active)});
$('load').addEventListener('change',()=>{if(active)paintLine(active==='love'&&Number($('payload').value)!==LOVE?'male':active)});
$('zoom').addEventListener('change',()=>{if(!active)scene.frame([],0,0,0,{zoom:$('zoom').checked})});
document.addEventListener('visibilitychange',()=>{if(document.hidden)sound.stop()});
function loadFailed(){
 active=null;sound.stop();pop.clear();closeup(ui);
 buttons.forEach(b=>b.setAttribute('aria-pressed','false'));
 $('fact').textContent='映像を読み込めませんでした。ページを再読み込みしてください。';
}
function changeScene(){
 if(active){paintLine(active);return}
 const d=daySpec(Number($('setting').value));d.location=Number($('setting').value)-1;d.weather='sunny';d.events=[];scene.setup(d);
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
function tuneVehicle(){
 const id=$('pairCar').value,ride=isRider(id),allowed=routesFor(id);
 $('escapeFields').hidden=Number($('payload').value)!==GHOST||$('pairWhen').value==='fall';
 for(const opt of $('ghostRoute').options)opt.hidden=opt.disabled=opt.value!=='random'&&!allowed.includes(opt.value);
 if(!allowed.includes($('ghostRoute').value))$('ghostRoute').value='random';
 const names=ride?['荷物を持った直後','落下後に発動','落とし穴のみ','荷物を載せる時','乗る途中','乗った直後','走行中']:['徒歩','落下後に発動','落とし穴のみ','運転手だけ乗車','後席に乗る直前','二人とも乗車','発車後'];
 [...$('pairWhen').options].forEach((o,i)=>{o.text=names[i]});
 buttons.find(b=>b.dataset.demo==='pair').textContent=ride?'この乗り物で再生':'二人組で再生';
}
$('payload').addEventListener('change',tuneVehicle);
for(const id of ['pairWhen','pairCar','ghostRoute','escapeDir'])$(id).addEventListener('change',()=>{tuneVehicle();if(active==='pair')paintLine('pair')});
const linked=location.hash.slice(1);
if(linked==='pair'){
 document.body.classList.add('pair-mode');
 const controls=document.querySelector('.controls');
 controls.prepend(document.querySelector('.pairReview'),$('payload').closest('.view'),$('fact'));
 const opts=new URLSearchParams(location.search);
 for(const [field,key] of [['pairWhen','when'],['pairCar','car'],['payload','kit'],['ghostRoute','route'],['escapeDir','dir'],['setting','porch']]){
  const value=opts.get(key);
  if([...$(field).options].some(o=>o.value===value))$(field).value=value;
 }
}
tuneVehicle();
if(Object.hasOwn(options,linked)){
 if(linked in forced)$('payload').value=String(forced[linked]);
 const target=buttons.find(b=>b.dataset.demo===linked);target.classList.add('suggested');
 $('fact').textContent='「'+target.textContent+'」をタップして音付きで再生。ポイントは消費しません。';
}
showColors();
$('setting').addEventListener('change',changeScene);
changeScene();

// Display the same title and score as a finished game without settling a day.
function previewResult(){
 if($('curseView').open)return;
 ticket++;active=null;
 buttons.forEach(b=>b.setAttribute('aria-pressed','false'));
 pop.clear();sound.stop();
 $('curseTitle').textContent=ja.ghostTitle;
 const note=document.createElement('p');note.textContent=ja.hauntedNote;
 $('curseBody').replaceChildren(specialResult(GHOST_RANK,ja.today,GHOST_SCORE.toLocaleString('ja-JP')),note);
 $('curseView').showModal();
 $('curseView').scrollTop=0;
}
$('curseResult').addEventListener('click',previewResult);
function showLinkedResult(){
 if(location.hash==='#result')previewResult();
 else if($('curseView').open)$('curseView').close();
}
window.addEventListener('hashchange',showLinkedResult);
$('curseView').addEventListener('close',()=>{
 if(location.hash==='#result')history.replaceState(null,'',location.pathname+location.search);
});
showLinkedResult();
