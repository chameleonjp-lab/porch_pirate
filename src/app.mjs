import {nextPasser,preparePasser,playPasser,victimCry} from './audio/passer.mjs';
import {incident,updateWindow,remaining,freeze,accept,credit,BONUS,WINDOW_MS} from './game/passer-response.mjs';
import {beginResponse,responseFrame,responseStep} from './animation/passer-response.mjs';
import {passerLabel} from './i18n/passer.mjs';
import {responseView} from './ui/passer-focus.mjs';
import {preloadEnding,playEnding} from './ui/ending.mjs';
import {specialResult} from './ui/special-result.mjs';
import {PATROL,SQUAD,GHOST,GHOST_RANK,isScene,available} from './game/patrol.mjs';
import {countDayStart} from './play-start.mjs';
import {L,words,n,locale,fmt,keepUnits,dayLabel,periodLabel,achievement,resultLabel,languages,setLanguage,localize} from './i18n/index.mjs';
import {isKnockout,LOVE} from './game/love.mjs';
import {DEVIL,DEVIL_DAY,DEVIL_RANK,dailyScore,devilAvailable} from './game/devil.mjs';
import {chooseColor,tintable} from './game/palette.mjs';
import {colorPicker,colorShopLink} from './ui/paint-picker.mjs';
import {dayPhoto,shareReport,shareHome} from './ui/share.mjs';
import {progressStore,settleDay,sameRun} from './save/progress.mjs';
import {closeup} from './ui/closeup.mjs';
import {canBurst,windowStart,windowEnd,pitDepth,pitExtra} from './render/excavation.mjs';
import {chargedCount,popTimes,SECOND_BURST} from './game/paint-contact.mjs';
import {rejoinTime} from './animation/pit-climb.mjs';
import {burstInPit,performanceFor} from './animation/performance.mjs';
import {project} from './render/doorcam.mjs';
import {actorsAt,expireShots,impactContext,passerAt,passerEnd,shotAction} from './game/play-rules.mjs';
import {syncTaunt} from './audio/taunts.mjs';
import {drawTake} from './audio/reactions.mjs';
import {playStory,sceneSound,landingSound,createGameAudio,movementCues,reactionSound,repeatImpact,spokenLine} from './audio/game-audio.mjs';
import {samplePose} from './animation/pickup.mjs';
import {createColorPop} from './render/color-pop.mjs';
import {PIT_COST,LOAD_COST,loadBonus,pitCombo,canPit,carTravel,rangeFor,PIT,KITS,kitIds,paintColor,TYPES,DECOYS,ANTENNA,daySpec,outcome,rank,nextGrade,order,LABEL,timingRates} from './game/core.mjs';
const percent=x=>'+'+Math.round((x-1)*100)+'%';
// Keep the game clock and input handlers usable independently of the renderer.
export function mountGame(makeScene,recordStart=countDayStart,ending={preload:preloadEnding,play:playEnding}){
const $=id=>document.getElementById(id), ui=Object.fromEntries(['scene','visit','day','score','cash','hint','signal','signalText','phaseBadge','target','zoom','zone','pit','trigger','counter','counterPaid','counterLabel','speed','pause','start','kit','begin','dialog','dialogTitle','dialogBody','dialogActions','dialogEyebrow','sound','announce','paintLevel','paintPick','rules','openShop','colorLayer','controls','reaction','recapNote'].map(id=>[id,$(id)]));
let displayLost=false,show;
const scene=makeScene(ui.scene,displayChanged),colorPop=createColorPop(ui.colorLayer),sounds=createGameAudio();
ui.devilLayers=scene.devilLayers;
const photo=dayPhoto();let sharing=null,disposeAd,mountResultAd,reportGarage,reportFields;
let adRequested=false;
let chance=null,passerSet;
function prepareWalk(){
 const ev=day.events[eventIdx];
 if(!ev?.bystander||selected>3)return;
 passerSet=nextPasser(selected,passerSet);
 preparePasser(sounds,passerSet);
}
function noticePasser(ev,street){
 chance=incident(ev,street,talk,spray);
 if(!chance)return;
 if(passerSet?.[2].index!==spray.kit)passerSet=nextPasser(spray.kit,passerSet);
 chance.voices=passerSet;
 preparePasser(sounds,chance.voices);
 talk.fx.nearPasser=chance.at-(talk.burstAt??0)<.54;
}
let acting=0,streetLead=0,pitUsed=false;
let heckle,talk=null,foley=[],spray=null,visualClock=0;
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
const progress=progressStore();let data=progress.read();
let selected=0,zoomOn=false,speed=false,modalType='',paused=false,frameTime=performance.now(),phase='home',eventIdx=0,active=0,spent=[],outcomes=[],t=0,shown=0,day=daySpec(data.day),fx=0;
const partName=key=>L.parts[Object.keys(LABEL).indexOf(key)];
const points=value=>n(value)+(locale==='ja'?'点':' pt');
const warn=(value)=>ui.announce.textContent=value;
function storageNotice(){
 const note=$('saveNotice');
 note.hidden=!progress.warning;note.textContent=progress.warning;
 if(progress.warning)warn(progress.warning);
}
function setSound(){ui.sound.setAttribute('aria-label',data.sound?L.soundOn:L.soundOff);ui.sound.setAttribute('aria-pressed',String(data.sound))}
function button(text,fn,primary=false){let b=document.createElement('button');b.textContent=keepUnits(text);if(primary)b.className='primary';b.addEventListener('click',fn);return b}
function row(label,value,cls=''){const r=document.createElement('div');r.className='detail';const a=document.createElement('span'),b=document.createElement('strong');a.textContent=keepUnits(label);b.textContent=value;b.className=cls;r.append(a,b);return r}
function paragraph(text){const p=document.createElement('p');p.textContent=keepUnits(text);return p}
function setModal(type,label,title,body,actions){
 const scroll=ui.dialog.open&&type==='shop'&&modalType===type?ui.dialog.scrollTop:0;
 $('rulesOverview').hidden=true;
 // Other dialogs use the same controls as a footer after the report.
 if(ui.dialogActions.parentElement===ui.dialogBody)ui.dialogBody.after(ui.dialogActions);
 modalType=type;ui.dialogEyebrow.textContent=label;ui.dialogTitle.textContent=title;ui.dialogBody.replaceChildren(...body);ui.dialogActions.replaceChildren(...actions);
 // Start a long report at its heading. WebKit can scroll to a focused
 // next-day button after showModal, even after scrollTop is reset.
 ui.dialogTitle.autofocus=type==='summary'||type==='rules';
 if(ui.dialogTitle.autofocus)ui.dialogTitle.tabIndex=-1;
 if(!ui.dialog.open)ui.dialog.showModal();
 const focus=ui.dialogTitle.autofocus?ui.dialogTitle:ui.dialogActions.querySelector('button');
 focus?.focus({preventScroll:true});
 ui.dialog.scrollTop=scroll;
}
function closeModal(){
 reportGarage=reportFields=null;
 disposeAd?.();disposeAd=undefined;
 ui.dialogTitle.className='';
 if(modalType==='share'){sharing?.dispose();sharing=null}
 ui.dialog.close();modalType='';frameTime=performance.now()}
let retry=false,loadTimer;
function prepareHome(){
 const ready=scene.ready;
 retry=displayLost;ui.begin.disabled=!displayLost&&!!ready;
 const label=data.clearDay<0?dayLabel(-data.clearDay)+' · GAME CLEAR':keepUnits(fmt(L.begin,{n:data.day}));
 $('locationName').textContent=L.locations[day.location];
 $('coverArt').style.backgroundImage=day.location?'url(./assets/art/cover-'+day.location+'.webp)':'url(./assets/art/camera-frame.webp)';
 ui.begin.textContent=displayLost?L.reload:ready?L.loading:label;
 clearTimeout(loadTimer);
 if(displayLost)return;
 if(ready)loadTimer=setTimeout(()=>{
  if(ready!==scene.ready||phase!=='home')return;
  retry=true;ui.begin.disabled=false;ui.begin.textContent=L.retry;
 },18000);
 ready?.then(ok=>{
  if(phase!=='home'||displayLost||ready!==scene.ready)return;
  clearTimeout(loadTimer);retry=!ok;ui.begin.disabled=false;
  ui.begin.textContent=ok?label:L.reload;
 });
}
function setupHome(){
 if(modalType!=='share'){sharing?.dispose();sharing=null}
 photo.clear();
 cancelFrame();
 data=progress.read();if(!data.owned.includes(selected))selected=0;
 setSound();storageNotice();
 eventIdx=0;pitUsed=false;spent=[];outcomes=[];t=fx=0;
 sounds.stop();colorPop.clear();spray=null;visualClock=0;acting=streetLead=0;chance=null;closeup(ui);
 phase='home';paused=false;speed=false;zoomOn=false;active=0;talk=null;foley=[];heckle=null;ui.reaction.hidden=true;shown=0;day=daySpec(data.day);scene.setup({...day,...day.events[eventIdx],kit:selected});ui.start.hidden=false;refreshHome();
}
// The daily report already paid and saved the next day. The ending may
// only acknowledge that receipt. It must never settle or count another play.
function enterEnding(){
 if(phase==='ending')return true;
 const receipt=progress.read();
 if(!(receipt.clearDay<0))return false;
 const dayNumber=-receipt.clearDay;
 cancelFrame();clearTimeout(loadTimer);photo.clear();sharing?.dispose();sharing=null;
 phase='ending';ui.start.hidden=true;paintUI([]);
 show=ending.play({site:daySpec(dayNumber).location,day:dayNumber,sounds,sound:receipt.sound,
  reduced:motionPreference.matches,finish:()=>{
   if(phase!=='ending')return;
   progress.update(prev=>prev.clearDay===-dayNumber&&sameRun(receipt,prev)?
    {...prev,clearDay:dayNumber}:prev);
   show=null;setupHome();ui.begin.focus();
  }});
 return true;
}
function returnFromReport(){
 if(phase!=='summary'||modalType!=='summary')return;
 closeModal();
 if(!enterEnding()){setupHome();ui.begin.focus()}
}
function closeShop(){
 if(phase!=='home'||modalType!=='shop')return;
 closeModal();enterEnding();
}
function refreshHome(){
 prepareHome();
 ui.kit.replaceChildren(...data.owned.map(i=>{
  const o=document.createElement('option');o.value=i;o.textContent=L.kits[i];return o;
 }));
 ui.kit.disabled=data.owned.length===1;
 ui.kit.value=String(selected);setPaint();ui.zoom.hidden=!data.zoom;paintUI([]);
}
function setPaint(){
 const secret=!!KITS[selected].secret;
 ui.paintLevel.hidden=secret;
 ui.paintLevel.textContent=secret?'':fmt(L.gear,{n:data.load});
 const hue=paintColor(data,selected);
 ui.kit.parentElement?.style?.setProperty?.('--paint',hue);
 ui.paintPick.hidden=!data.colorMask||!tintable(selected);
 ui.paintPick.style.setProperty?.('--paint',hue);
 ui.paintPick.setAttribute('aria-label',fmt(L.changeColor,{color:L.colors[data.paint]}));
}
function openColors(shop){
 if(phase!=='home')return;
 if(progress.read()!==data)setupHome();
 const done=message=>{
  if(shop)openShop(message);
  else{closeModal();ui.paintPick.focus()}
 };
 const displayed=data;
 const kit=tintable(selected)?selected:0;
 function apply(id,buy){
  if(phase!=='home'||modalType!=='colors'||buy&&!shop)return;
  let changed=false;
  data=progress.update(prev=>{
   if(prev!==displayed)return prev;
   const next=buy?order(prev,'color',id):chooseColor(prev,id);
   changed=next!==prev;return next;
  });
  setupHome();
  const message=changed?fmt(buy?L.colorBought:L.colorSet,{color:L.colors[id]}):L.synced;
  done(message);warn(progress.warning||message);
 }
 const picker=colorPicker(data,shop,KITS[kit].color,apply,button(shop?L.backShop:L.close,()=>done('')));
 if(progress.warning)picker.body.unshift(paragraph(progress.warning));
 setModal('colors',shop?L.garage:L.color,L.colorsTitle,picker.body,picker.actions);
 picker.focus.focus({preventScroll:true});
 ui.dialog.scrollTop=0;
}
ui.paintPick.addEventListener('click',()=>{
 if(!ui.dialog.open&&data.colorMask&&tintable(selected))openColors(false);
});
function openRules(){
 if(phase!=='home'){paused=true;ui.pause.textContent=L.menu}
 const steps=document.createElement('ol');steps.className='playSteps';
 const title=(tag,text)=>{
  const heading=document.createElement(tag);heading.textContent=text;return heading;
 };
 for(let i=0;i<3;i++){
  const step=document.createElement('li');
  step.append(title('h3',words.tabs[i]),paragraph(words.guide[i]));
  steps.append(step);
 }
 const combined=n(Math.round((timingRates.low*timingRates.closed-1)*1000)/10);
 const bonuses=document.createElement('section');bonuses.className='triggerBonuses';
 bonuses.append(title('h3',L.triggerBonus),row(L.events[5],percent(timingRates.low),'plus'),
  row(L.events[4],percent(timingRates.closed),'plus'),paragraph(fmt(L.bothApply,{n:combined})));
 const body=[steps,bonuses];
 for(let i=3;i<=5;i++){
  const section=document.createElement('details');section.className='playMore';
  section.append(title('summary',words.tabs[i]));
  if(i<5)section.append(paragraph(words.guide[i]));
  else for(const id of kitIds){
   if(KITS[id].secret)continue;
   const item=document.createElement('section');
   item.append(title('h4',L.kits[id]),paragraph(words.info[id]));
   section.append(item);
  }
  body.push(section);
 }
 setModal('rules','PORCH PIRATE TRAP',L.rules,body,[button(L.close,()=>{closeModal();paused=false;scheduleFrame()},true)]);
}
function upgradePreview(lv,full){
 const preview=document.createElement('div');
 preview.className='upgradePreview';
 const metrics=[
  [L.kits[0],v=>fmt(L.particles,{n:n(chargedCount(0,v))})],
  [L.kits[1],v=>fmt(L.particles,{n:n(chargedCount(1,v))})],
  [L.kits[2],v=>fmt(L.pops,{n:n(popTimes(v).length)})],
  [L.kits[3],v=>fmt(L.particles,{n:n(chargedCount(3,v))})+' × 2'],
  [L.kits[4],v=>pitDepth(v).toFixed(2)+' m'],
  [L.bonus,v=>'＋'+loadBonus(v)+'%']
 ];
 for(const [label,format] of metrics){
  const item=document.createElement('div');
  const name=document.createElement('span');name.textContent=label;
  item.append(name);
  if(!full){
   const now=document.createElement('span'),arrow=document.createElement('span');
   now.textContent=format(lv);arrow.textContent='→';item.append(now,arrow);
  }
  const amount=document.createElement('strong');amount.textContent=format(full?lv:lv+1);
  item.append(amount);preview.append(item);
 }
 return preview;
}
function openShop(message=''){
 if(phase!=='home')return;
 if(progress.read()!==data)setupHome();
 const displayed=data;
 const lv=data.load,signal=data.antenna+1,full=lv===9;
 const body=[paragraph(L.balance+'　'+n(data.cash)+' pt')];body[0].className='points';
 if(progress.warning)body.push(paragraph(progress.warning));
 if(message){const note=paragraph(message);note.className='notice';body.push(note)}
 body.push(colorShopLink(()=>openColors(true)));
 const loadText=full?L.maxGear:L.future;
 const maxSignal=signal===ANTENNA.length;
 const sets=[
  [L.upgrade,[[fmt(L.gear,{n:lv})+(full?'':' → '+(lv+1)),LOAD_COST[lv+1],'load',lv+1,loadText,full]]],
  [L.range,[
   [fmt(L.antenna,{n:signal})+(maxSignal?'':' → '+(signal+1)),ANTENNA[signal],'antenna',signal,
    rangeFor(signal)+' m'+(maxSignal?'':' → '+rangeFor(signal+1)+' m')+' · '+(signal>=4?L.carOK:L.carReq),maxSignal]
  ]],
  [L.unlock,[
   ...kitIds.filter(i=>available(data.owned,i)).map(i=>{
    const k=KITS[i],locked=i===DEVIL&&!devilAvailable(data.day);
    return [L.kits[i],k.price,'kit',i,k.secret?null:words.info[i],data.owned.includes(i),locked];
   }),
   [L.kits[PIT],PIT_COST,'pit',0,words.info[PIT]+(lv>1?' '+fmt(L.extra,{n:pitExtra(lv).toFixed(1)}):''),data.pit]
  ].sort(([,priceA],[,priceB])=>priceA-priceB)],
  [L.camera,[
   [L.marker,3600,'guide',0,L.markerInfo,data.guide],
   [L.zoom,3200,'zoom',0,L.zoomInfo,data.zoom]
  ]],
  [L.labels,DECOYS.slice(1).map(([,price,rate],n)=>[L.decoys[n],price,'decoy',n+1,fmt(L.decoyInfo,{n:rate}),data.decoy>=n+1])]
 ];
 sets.forEach(([title,rows])=>{
  const group=document.createElement('div');group.className='storeGroup';
  const heading=document.createElement('h3');heading.textContent=title;group.append(heading);
  for(const [label,cost,kind,i,sub,owned,locked] of rows){
   const r=document.createElement('div');r.className='detail';
   const l=document.createElement('span');l.textContent=keepUnits(label);
   if(kind==='kit'&&!KITS[i].secret){
    const dot=document.createElement('i');dot.className='swatch';dot.style.background=paintColor(data,i);l.prepend(dot);
   }
   if(sub){
    const small=document.createElement('small');small.textContent=keepUnits(sub);l.append(small);
   }
   const upgrade=kind==='antenna'||kind==='load';
   const b=button(owned?(upgrade?L.max:kind==='decoy'&&i===data.decoy?L.active:L.unlocked):n(cost)+' pt',()=>{
    if(modalType!=='shop'||phase!=='home')return;
    let paid=false;
    data=progress.update(prev=>{
     if(prev!==displayed)return prev;
     const next=order(prev,kind,i);paid=next!==prev;return next;
    });
    if(!paid){setupHome();openShop(L.check);return}
    if(kind==='kit')selected=i;
    setupHome();
    if(kind==='load')openShop(fmt(L.upgraded,{n:data.load}));
    else if(kind==='antenna')openShop(fmt(L.extended,{n:rangeFor(data.antenna+1)}));
    else openShop(fmt(kind==='kit'?L.equipped:L.purchased,{item:label}));
   });
   b.disabled=locked||owned||data.cash<cost||(kind==='decoy'&&i!==data.decoy+1);
   if(!owned)b.setAttribute('aria-label',label+'　'+n(cost)+' pt');
   if(owned)b.className='owned';
   r.append(l,b);group.append(r);
   if(kind==='load')group.append(upgradePreview(lv,full));
  }
  body.push(group);
 });
 setModal('shop','PORCH PIRATE TRAP',L.garage,body,[button(L.close,closeShop,true)]);
 if(message){ui.dialog.scrollTop=0;warn(message)}
}
function actorsNow(){
 return actorsAt(day.events[eventIdx],t,day.n,eventIdx,data.antenna,data.decoy,data.load);
}
function start(){
 if(document.hidden||displayLost)return;
 if(phase!=='home'&&modalType!=='pause')return;
 if(phase==='home'&&(ui.begin.disabled||ui.dialog.open))return;
 if(modalType==='pause'&&!sameRun(data,progress.read())){
  closeModal();setupHome();warn(L.refreshed);return;
 }
 if(phase==='home'&&progress.read()!==data){
  setupHome();warn(L.refreshed);return;
 }
 if(phase==='home'&&enterEnding())return;
 photo.clear();closeModal();sounds.stop();colorPop.clear();spray=null;visualClock=0;acting=streetLead=0;chance=null;closeup(ui);sounds.enable(data.sound);phase='play';paused=false;speed=false;ui.start.hidden=true;day=daySpec(data.day);eventIdx=0;t=0;active=0;spent=[];outcomes=[];pitUsed=false;talk=null;foley=[];heckle=null;ui.reaction.hidden=true;fx=0;scene.setup({...day,...day.events[eventIdx],kit:selected});prepareWalk();frameTime=performance.now();
 if(selected===DEVIL)sounds.prepareTerror();
 if(isScene({kit:selected}))for(const sex of ['m','f'])sounds.prepareCue?.('scene-'+selected+'-'+sex);
 warn(L.started);paintUI([]);ui.scene.focus();scheduleFrame();
 recordStart();
 // Load only the local helper, once play has started. A blocked or late
 // import must not delay the page, scoring or move an existing result.
 if(!adRequested&&window.location?.origin==='https://chameleonjp.com'){
  adRequested=true;
  import('./ui/result-ad.mjs').then(module=>{mountResultAd=module.mountResultAd}).catch(()=>{});
 }
}
function nextEvent(){
 sounds.stop();colorPop.clear();spray=null;visualClock=0;acting=streetLead=0;chance=null;closeup(ui);
 if(eventIdx>=day.events.length-1){summary();return}eventIdx++;t=0;active=0;spent=[];talk=null;foley=[];heckle=null;ui.reaction.hidden=true;fx=0;phase='play';scene.setup({...day,...day.events[eventIdx],kit:selected});prepareWalk();
}
function cleanup(reports){
 const byPlace=new Map();
 for(const r of reports)for(const part of r.parts){
  if(part.value<0)byPlace.set(part.key,(byPlace.get(part.key)||0)-part.value);
 }
 const total=reports.reduce((sum,r)=>sum+r.penalty,0);
 const amounts=[...byPlace].map(([key,value])=>partName(key)+' −'+points(value));
 return {total,amounts};
}
function closeEvent(){
 if(phase!=='resolve')return;
 phase='recap';fx=0;
 const batch=outcomes.filter(x=>x.event===eventIdx);
 const now=dailyScore(batch), headline=batch.find(x=>x.fail)?.title??batch.find(x=>!x.miss)?.title??batch[0]?.title??L.events[11];
 ui.target.textContent=resultLabel(headline)+'　'+n(now)+' pt';ui.target.hidden=false;ui.recapNote.textContent=ui.target.textContent;
 const loss=cleanup(batch);
 if(loss.total){
  const text=L.cleanup+' −'+points(loss.total),places=loss.amounts.join('　');
  const note=document.createElement('strong');note.className='cleanupLine';note.textContent=text;
  const detail=document.createElement('span');detail.className='cleanupPlaces';detail.textContent=places;
  ui.recapNote.append(note,detail);
  warn(ui.target.textContent+' · '+text+' · '+places);
 }else warn(ui.target.textContent);
}
function finishOne(r,slot,a,kit=selected,line=null){
 if(phase!=='play'||spent[slot])return;
 spent[slot]=true;
 const {spray:emission,...report}=r;
 spray=emission;outcomes.push({...report,event:eventIdx});
 if(a&&line&&spray){
  const at=samplePose(a,slot).parcel.center,depth=project(at,zoomOn)?.depth??6;
  const color=paintColor(data,kit);
  scene.splash(t,color,slot,r,at,{visual:visualClock});
  const audio={inside:a.inCar,depth,pan:Math.max(-.6,Math.min(.6,(project(at)?.x-.5)*2||0)),actorId:a.id,crew:!!TYPES[a.id].car};
  const liftLeft=Math.max(0,TYPES[a.id].grab+.42-a.local);
  acting=0;talk={...line,color,slot,fx:audio,said:false,liftLeft,radio:{active:true,signal:a.signal,distance:a.distance,limit:a.limit}};
  noticePasser(day.events[eventIdx],t);
  photo.start(talk);warn(isKnockout(line)?L.kits[LOVE]:line.cry);reactionSound(sounds,line,audio,a.id);
 }
 phase='resolve';fx=talk?.duration??.28;
}
function followUp(){
 if(paused||ui.dialog.open||phase!=='resolve'||!canBurst(talk,acting)||!data.owned.includes(selected))return false;
 const a=actorsNow()[active],ev=day.events[eventIdx];
 talk=burstInPit(talk,selected,acting);photo.start(talk);talk.color=paintColor(data,selected);
 const context=impactContext(a,active,ev,t+streetLead,day,selected,talk,motionPreference.matches);
 const box=outcome(a,selected,context,day);
 outcomes[outcomes.length-1]=pitCombo(outcomes.at(-1),box);
 spray=box.spray;noticePasser(ev,t+streetLead);fx=talk.duration-acting;
 scene.splash(t,talk.color,active,box,spray.at,{visual:visualClock});
 if(selected===LOVE||isScene({kit:selected}))sounds.stop();
 if(selected===DEVIL){
  sounds.stop();reactionSound(sounds,talk,talk.fx,a.id);
  warn(L.devilWarning);paintUI(actorsNow());return true;
 }
 repeatImpact(sounds,talk,talk.fx);
 const total=outcomes.at(-1);
 warn(total.ghost?L.kits[GHOST]+' '+n(total.score)+' pt':fmt(L.pitWarning,{cost:n(total.penalty),score:n(total.score)}));paintUI(actorsNow());return true;
}
function counter(){
 if(paused||document.hidden||displayLost||ui.dialog.open||phase!=='resolve'||ui.counter.hidden)return;
 if(!accept(chance,performance.now()))return;
 const a=actorsNow()[active];
 chance.action=beginResponse(chance,a,talk,acting,motionPreference.matches);
 fx=chance.action.finish-acting;
 ui.counter.hidden=ui.counter.disabled=true;
 document.body.classList.toggle('respond',false);
 ui.scene.focus();
}
function tickCounter(){
 if(!chance||chance.expired)return;
 const now=performance.now();
 const open=updateWindow(chance,acting,now);
 if(open){
  if(ui.counter.hidden)warn(passerLabel()+' +'+n(BONUS)+' pt');
  ui.counter.style.setProperty?.('--time-left',String(remaining(chance,now)/WINDOW_MS));
  fx=Math.max(.15,fx);
 }else if(chance.expired){
  // Resume the interrupted walk at the place where the passer stopped.
  streetLead-=acting-chance.at;
  fx=Math.max(1.53,fx);
 }else if(chance.action){
  const age=acting-chance.action.hit;
  if(age>=0&&credit(outcomes.at(-1))){
   sounds.stop();
   sounds.clang?.();
   victimCry(sounds,talk,age);
   warn(passerLabel()+' +'+n(BONUS)+' pt');
   paintUI(actorsNow());
  }
  const run=acting-chance.action.run;
  if(run>0){
   const step=Math.floor(3.85*(run<.32?run*run/.64:run-.16)/.74);
   if(step>(chance.lastStep??0)){
    chance.lastStep=step;
    sounds.play('shoe'+(1+step%4),{level:.19*Math.max(0,1-run/2.6),rate:1.05});
   }
  }
  ui.counterPaid.hidden=age<0||age>1.16;
 }
 if(ui.counter.hidden===open){
  ui.counter.hidden=ui.counter.disabled=!open;
  document.body.classList.toggle('respond',open);
 }
}
function fire(kit=selected){
 if(document.hidden||displayLost)return false;
 if(phase==='resolve'&&kit===selected)return followUp();
 if(phase!=='play'||paused||ui.dialog.open)return false;
 const a=actorsNow()[active],event=day.events[eventIdx];
 if(shotAction(a,kit,spent[active])==='none'||kit===PIT&&(!data.pit||pitUsed||!canPit(a))||kit!==PIT&&!data.owned.includes(kit))return false;
 const line=performanceFor(a,{take:drawTake(),kit});
 const context=impactContext(a,active,event,t,day,kit,line,motionPreference.matches);
 const report=outcome(a,kit,context,day);
 if(kit===PIT){pitUsed=true;line.pitCenter=report.spray.at;line.resumeAt=rejoinTime(a,line)}
 finishOne(report,active,a,kit,line);
 paintUI(actorsNow());return true;
}
function nextPorch(dayNumber){
 const debut={4:L.vehicles[0],7:L.vehicles[1],10:L.vehicles[2],12:L.vehicles[3],15:L.vehicles[4],20:L.vehicles[5]}[dayNumber];
 return fmt(L.next,{place:L.locations[daySpec(dayNumber).location]})+(debut?' '+fmt(L.debut,{vehicle:debut}):'');
}
function summary(){
 phase='summary';const total=dailyScore(outcomes);
 shown=total;
 let result;
 data=progress.update(prev=>{
  result=settleDay(prev,day.n,total,data,outcomes.some(r=>r.ghost));return result.data;
 });
 if(data.clearDay===-day.n){
  ending.preload(day.location);sounds.prepareCue?.('ending-shout');
 }
 const {credit,repeated,restored,atLimit,capped}=result,grade=rank(total),next=nextGrade(total);
 const notice=restored?L.restored:atLimit?L.dayLimit:'';
 const earnings=[row(L.earned,'+'+n(credit)+' pt','plus'),row(L.balance,n(data.cash)+' pt'),row(L.best,n(data.bestV2)+' pt')];
 reportFields={balance:earnings[1].children[1],best:earnings[2].children[1],warning:paragraph('')};
 const paymentNote=repeated?L.collected:capped?L.cap:'';
 if(grade===DEVIL_RANK||grade===GHOST_RANK){
  const stamp=specialResult(grade,L.today,n(total));
  const body=[stamp];
  sharing=shareReport(ui,photo.take(),day.n,n(total),grade);
  if(sharing)body.push(sharing.area);
  if(grade===DEVIL_RANK)body.push(paragraph(L.fixedNote));
  body.push(...earnings);
  if(notice)body.push(paragraph(notice));
  else if(paymentNote)body.push(paragraph(paymentNote));
  body.push(reportFields.warning);
  showReport(body,grade);return;
 }
 const body=[row(L.today,n(total)+' pt'),row(next?fmt(L.nextRank,{rank:next.rank,n:n(next.min-total)}):L.topRank,grade,'plus'),...earnings];
 if(!notice){reportFields.next=paragraph('');body.unshift(reportFields.next)}
 sharing=shareReport(ui,photo.take(),day.n,n(total),grade);
 body.unshift(ui.dialogActions);
 if(sharing)body.unshift(sharing.area);
 if(!repeated&&day.n===DEVIL_DAY-1&&data.day===DEVIL_DAY)body.unshift(paragraph(L.cleared));
 if(notice)body.unshift(paragraph(notice));
 else if(paymentNote)body.push(paragraph(paymentNote));
 body.push(reportFields.warning);
 for(const r of outcomes){
  const d=document.createElement('details');d.className='items';const k=document.createElement('summary');k.textContent=periodLabel(day.events[r.event].period)+'　'+resultLabel(r.title)+' ／ '+n(r.score)+'\u00a0pt';d.append(k);
  if(r.miss)d.append(paragraph(L.miss));
  for(const p of r.parts.filter(p=>p.value>0))d.append(row(partName(p.key),'+'+n(p.value),'plus'));
  for(const b of r.bonuses)d.append(row(resultLabel(b.label),b.x>1?percent(b.x):'×'+b.x,b.x>1?'plus':'loss'));
  for(const p of r.parts.filter(p=>p.value<0))d.append(row(L.cleanup+'　'+partName(p.key),points(p.value),'loss'));
  if(r.panBonus)d.append(row(passerLabel(),'+'+n(r.panBonus),'plus'));
  body.push(d)
 }
 const loss=cleanup(outcomes);
 if(loss.total){
  const bill=document.createElement('section');bill.className='cleanupBill';
  bill.append(row(L.bill,'−'+points(loss.total),'loss'));
  for(const text of loss.amounts)bill.append(paragraph(text));
  bill.append(paragraph(L.deducted));
  body.push(bill);
 }
 showReport(body,grade);
}
function refreshReport(save){
 // Keep today's score, credited amount, photo and open details unchanged.
 // Only values that can change while the report is open are live.
 if(!reportFields||!reportGarage)return;
 const fields=reportFields;
 fields.balance.textContent=n(save.cash)+' pt';
 fields.best.textContent=n(save.bestV2)+' pt';
 if(fields.next)fields.next.textContent=keepUnits(nextPorch(save.day));
 fields.warning.hidden=!progress.warning;
 fields.warning.textContent=keepUnits(progress.warning);
 // Read the same next prices as the garage. A capped level has no price.
 // Signal indices start at 0 while the displayed level starts at 1.
 const gear=save.load+1,signal=save.antenna+1;
 const levels=[];
 if(save.cash>=(LOAD_COST[gear]??Infinity))levels.push(fmt(L.gear,{n:gear}));
 if(save.cash>=(ANTENNA[signal]??Infinity))levels.push(fmt(L.antenna,{n:signal+1}));
 reportGarage.className=levels.length?'canLevelUp':'';
 reportGarage.setAttribute('aria-description',levels.join(' · '));
}
function showReport(body,grade){
 const devil=grade===DEVIL_RANK||grade===GHOST_RANK;
 reportGarage=button(L.goGarage,()=>{if(phase!=='summary'||modalType!=='summary')return;closeModal();setupHome();openShop()});
 refreshReport(data);
 const actions=[button(L.prepare,returnFromReport,true),reportGarage];
 if(sharing)actions.push(sharing.send);
 // Keep the dialog's accessible heading, including when the ad is blocked.
 ui.dialogTitle.className=devil?'':'sr';
 const summaryLabel=dayLabel(String(day.n).padStart(2,'0'))+
  (devil?' / '+(grade===GHOST_RANK?L.kits[GHOST]:L.special):' · '+n(shown)+' pt · '+fmt(L.rankText,{rank:grade}));
 paintUI([]);setModal('summary',summaryLabel,devil?achievement(grade):L.report,body,actions);
 if(sharing)ui.dialogActions.append(sharing.status);
 if(!devil){
  try{disposeAd=mountResultAd?.(ui.dialogBody,L)}catch{/* The result must remain usable. */}
  ui.dialog.scrollTop=0;
 }
 if(data.sound)sounds.fanfare(grade);
}
function displayChanged(available){
 if(displayLost===!available)return;
 displayLost=!available;
 if(phase==='home'){prepareHome();return}
 if(modalType==='pause')showPause();
 else if(displayLost)suspend();
}
function resume(){
 if(document.hidden||displayLost||modalType!=='pause')return;
 closeModal();sounds.enable(data.sound);if(selected===DEVIL)sounds.prepareTerror();
 if(isScene({kit:selected}))for(const sex of ['m','f'])sounds.prepareCue?.('scene-'+selected+'-'+sex);
 paused=false;
 if(chance&&chance.since==null&&!chance.used&&!chance.expired&&acting>=chance.at)updateWindow(chance,acting,performance.now());
 paintUI(actorsNow());ui.scene.focus();scheduleFrame();
 if(phase==='resolve'&&chance){
  preparePasser(sounds,chance.voices);
  playPasser(sounds,chance,acting,true);
 }
 if(phase==='resolve'&&chance?.action){
  victimCry(sounds,talk,acting-chance.action.hit);
  return;
 }
 if(phase==='resolve'&&talk)playStory(sounds,talk,talk.fx,acting-(talk.burstAt??0),true);
 if(phase==='resolve'&&isScene(talk))sceneSound(sounds,talk,talk.fx,acting-(talk.burstAt??0));
 if(phase==='resolve'&&talk?.said&&acting>=talk.delay&&acting-talk.delay<talk.mouth.length*.05/talk.rate)
  spokenLine(sounds,talk,talk.fx,actorsNow()[talk.slot].id,acting-talk.delay);
}
function togglePause(){
 if(modalType==='pause'){resume();return}
 if(!['play','resolve','recap'].includes(phase)||ui.dialog.open)return;
 freeze(chance,performance.now());ui.counter.hidden=ui.counter.disabled=ui.counterPaid.hidden=true;
 document.body.classList.toggle('respond',false);
 paused=true;cancelFrame();if(heckle)heckle.played=false;sounds.enable(false);colorPop.clear();ui.reaction.hidden=true;
 showPause();
}
function showPause(){
 const back=button(L.resume,resume,!displayLost),restart=button(L.restart,start);
 back.disabled=restart.disabled=displayLost;
 const actions=[
  back,
  button(data.sound?L.mute:L.unmute,e=>{ui.sound.click();e.currentTarget.textContent=data.sound?L.mute:L.unmute}),
  button(speed?L.normal:L.fast,e=>{speed=!speed;e.currentTarget.textContent=speed?L.normal:L.fast}),
  restart,
  button(L.home,()=>{closeModal();setupHome();ui.begin.focus()})
 ];
 if(data.zoom)actions.splice(2,0,button(zoomOn?L.unzoom:L.zoom,e=>{zoomOn=!zoomOn;e.currentTarget.textContent=zoomOn?L.unzoom:L.zoom;paintUI(actorsNow())}));
 const note=displayLost?L.lostNote:L.pauseNote;
 setModal('pause','PORCH PIRATE TRAP',displayLost?L.lost:L.paused,[row(L.score,ui.score.textContent+' pt'),row(L.signal,ui.signalText.textContent),paragraph(note)],actions);
}
function setSpeed(){if(!['play','recap'].includes(phase)||paused)return;speed=!speed;paintUI(actorsNow())}
function paintSignal(a){
 if(a&&!a.active&&a.stage!=='escape')a=null;
 const value=a?.signal??0;
 if(ui.signal.value!==value)ui.signal.value=value;
 const text=!a?'—':value===0?L.phases[3]:value+'% · '+a.distance.toFixed(1)+' / '+a.limit+' m';
 if(ui.signalText.textContent!==text)ui.signalText.textContent=text;
}
function paintUI(as){
 const playing=phase==='play', underway=['play','resolve','recap'].includes(phase), a=as[active], ev=day.events[eventIdx];
 document.body.classList.toggle('acting',phase==='resolve'&&!!talk);document.body.classList.toggle('report',phase==='summary');document.body.classList.toggle('watching',underway);ui.controls.hidden=!underway;ui.recapNote.hidden=phase!=='recap'||paused;
 ui.visit.textContent=periodLabel(ev.period);ui.day.textContent=dayLabel(String(day.n).padStart(2,'0'));ui.score.textContent=n(phase==='summary'?shown:dailyScore(outcomes));ui.cash.textContent=n(data.cash)+' pt';
 ui.phaseBadge.textContent=phase==='home'?L.phases[0]:phase==='recap'?L.phases[1]:phase==='resolve'?(talk?L.phases[2]:L.phases[3]):phase==='summary'?L.phases[4]:!as.length?L.phases[5]:a?.zone==='D'?L.phases[6]:L.phases[7];
 ui.pause.disabled=!underway;ui.speed.disabled=!underway;ui.speed.textContent=speed?L.fast:L.normal;ui.speed.setAttribute('aria-pressed',String(speed));ui.zoom.hidden=!data.zoom;ui.zoom.setAttribute('aria-pressed',String(zoomOn));ui.zoom.textContent=zoomOn?L.unzoom:L.zoom;

 // Lifting the carton can finish during the reaction. Preserve the scored frame.
 paintSignal(phase==='resolve'&&talk?talk.radio:underway?a:null);
 const can=playing&&!paused&&shotAction(a,selected,spent[active])!=='none';
 const follow=phase==='resolve'&&canBurst(talk,acting)&&!paused;
 document.body.classList.toggle('combo',!!follow);
 const offer=phase==='resolve'&&!paused&&remaining(chance,performance.now())>0;
 ui.counterLabel.textContent=passerLabel();
 ui.counter.hidden=ui.counter.disabled=!offer;
 if(!chance?.action||phase!=='resolve')ui.counterPaid.hidden=true;
 document.body.classList.toggle('respond',offer);
 ui.pit.hidden=!data.pit||pitUsed||!playing;
 ui.pit.disabled=ui.pit.hidden||!can||!canPit(a);
 ui.pit.textContent=ui.pit.disabled?L.kits[4]:L.drop;
 ui.trigger.disabled=!can&&!follow;
 const payload=L.kits[selected];
 ui.trigger.textContent=keepUnits(follow?(selected===DEVIL||selected===LOVE||isScene({kit:selected})?fmt(L.fire,{item:payload}):L.burst):can?fmt(L.fire,{item:payload}):phase==='resolve'?(talk?(talk.kit===PIT?L.events[6]:L.phases[2]):L.phases[3]):spent[active]?L.done:fmt(L.wait,{item:payload}));
 if(playing){
  ui.target.hidden=!a?.active||a.entered===false;
  if(a)ui.target.textContent=spent[active]?L.done:(ev.crew?L.pair+' ｜ ':'')+({A:L.zones[0],B:L.zones[1],C:a.distance<6.95?L.zones[1]:L.zones[2],D:L.phases[6]})[a.zone];
  ui.hint.textContent=!a?L.hints[0]:spent[active]?L.hints[1]:!a.active?L.hints[2]:fmt(L.hints[3],{item:payload});
 }else if(phase==='resolve')ui.hint.textContent=follow?L.hints[4]:'';
 else if(phase==='recap')ui.hint.textContent=eventIdx===2?L.hints[5]:L.hints[6];
 else if(phase==='summary')ui.hint.textContent='';
 else if(phase==='home'){ui.target.hidden=true;ui.hint.textContent=L.hints[7]}
}
let frameId=null;
function cancelFrame(){
 if(frameId!==null)cancelAnimationFrame(frameId);
 frameId=null;
}
function scheduleFrame(){
 if(frameId!==null||paused||phase==='home'||phase==='summary')return;
 frameId=requestAnimationFrame(frame);
}
function frame(ms){
 frameId=null;
 if(paused||phase==='home'||phase==='summary')return;
 let sampled;
 const delta=Math.min(phase==='resolve'?.125:.08,Math.max(0,(ms-frameTime)/1000));frameTime=ms;
 const dt=phase==='resolve'?responseStep(chance?.action,acting,delta):delta;
 if(!paused&&!document.hidden){
  visualClock+=dt*1000;
  if(phase==='play'){
   t+=dt*(speed?2:1);
   sampled=actorsNow();
   for(const {slot,actor,result,time} of expireShots({actors:sampled,now:t,spent})){
    if(phase!=='play')break;
    if(actor){t=time;sampled=null}
    finishOne(result,slot,actor);
   }

  }else if(phase==='resolve'){
   const lift=Math.min(dt,talk?.liftLeft||0);
   if(lift){t+=lift;talk.liftLeft-=lift}
   acting+=dt;streetLead+=dt-lift;fx-=dt;
   tickCounter();
   if(chance)playPasser(sounds,chance,acting);
   if(talk&&!chance?.action)playStory(sounds,talk,talk.fx,acting-(talk.burstAt??0));
   if(talk&&acting>=talk.release)landingSound(sounds,actorsNow()[active],talk,acting,motionPreference.matches);
   if(talk?.kit===3&&!talk.second&&acting-(talk.burstAt??0)>=SECOND_BURST){
    talk.second=true;repeatImpact(sounds,talk,talk.fx,true);
   }
   if(talk&&!chance?.action&&!talk.said&&acting>=talk.delay){
    talk.said=true;warn(talk.text);
    spokenLine(sounds,talk,talk.fx,actorsNow()[talk.slot].id);
   }
   if(fx<=0){
    if(chance?.action)acting=chance.action.finish;
    else if(talk?.kit===DEVIL||isKnockout(talk)||isScene(talk))acting=talk.duration-.01;
    else{
     if(talk?.pit){
      const resume=day.events[eventIdx].delay+talk.resumeAt;
      streetLead-=resume-t;t=resume;
      foley[active]=talk.resumeAt;
     }
     talk=null;closeup(ui);
    }
    closeEvent();
   }
  }else if(phase==='recap'&&chance?.action){
   fx+=dt;if(fx>1.54)nextEvent();
  }else if(phase==='recap'&&(talk?.kit===DEVIL||isKnockout(talk)||isScene(talk))){
   // Hold the unconscious pose instead of resuming the escape route.
   fx+=dt;if(fx>1.5)nextEvent();
  }else if(phase==='recap'){
   const event=day.events[eventIdx];
   const stop=Math.max(event.delay+Math.max(actorsNow()[0]?.end??0,TYPES[event.actors[0]].dur)+(event.crew?1.8:1.35),passerEnd(event)-streetLead);
   t+=dt*(speed?2:1.26);fx+=dt;
   if(t>=stop&&fx>(outcomes.at(-1)?.penalty?2.55:1.44))nextEvent();
  }
 }
 if(phase==='play'||phase==='recap'){
  const fade=phase==='play'?Math.min(1,t/.3):1;
  ui.scene.style.opacity=String(fade);
 }else ui.scene.style.opacity='1';
 const as=phase==='home'||phase==='summary'?[]:sampled??actorsNow();
 if(!paused&&!document.hidden&&!talk&&(phase==='play'||phase==='recap'))for(let slot=0;slot<as.length;slot++){
  const a=as[slot];
  if(!a.entered)continue;
  heckle=syncTaunt(a,heckle,sounds,data.sound);
  if(data.sound)for(const cue of movementCues(a,samplePose(a,slot),foley[slot],day.n+eventIdx+slot*3))sounds.play(cue.name,cue);
  foley[slot]=a.local;
 }
 const cross=passerAt(day.events[eventIdx],t+streetLead);
 const response=chance&&talk&&!paused&&as[active]?responseFrame(chance,as[active],talk,acting,motionPreference.matches,cross):null;
 const normal=!paused?closeup(ui,as[active],talk,acting,zoomOn,motionPreference.matches):null;
 const focus=responseView(ui,response,normal,zoomOn,motionPreference.matches);
 if(phase!=='home'&&phase!=='summary'&&!paused)scene.frame(as,t,active,fx,{zoom:zoomOn,waiting:day.events[eventIdx]?.actors[0],level:data.load,decoy:data.decoy,guide:data.guide,visual:visualClock,reduced:motionPreference.matches,focus,response,plan:talk,actTime:acting,passer:cross});
 if(!paused&&talk&&spray&&talk.kit!==DEVIL&&!isKnockout(talk)&&!isScene(talk))colorPop.draw(spray,acting-(talk.burstAt??0),focus?.lensZoom??zoomOn,talk.color,motionPreference.matches,as[0].inCar?carTravel(as[0]):0,focus);
 else colorPop.clear();
 if(talk&&!paused)photo.afterFrame(ui,as[active],talk,acting,zoomOn,focus,motionPreference.matches,day.events[eventIdx].period);
 // Only the meter is continuous. Replacing unchanged labels every few
 // frames invalidates layout while the camera is reading the same sizes.
 if(phase!=='home'&&phase!=='summary'&&!paused){
  const a=as[active],follow=phase==='resolve'&&canBurst(talk,acting);
  const cue=[phase,eventIdx,a?.active,a?.zone,a?.distance>=6.95,phase==='play'&&data.pit&&!pitUsed&&canPit(a),follow].join('/');
  if(cue!==lastCue){
   paintUI(as);lastCue=cue;
  }else if(phase==='play'&&a?.active)paintSignal(a);
  if(follow){
   const remaining=(windowEnd(talk)-acting)/(windowEnd(talk)-windowStart(talk));
   ui.trigger.style.setProperty?.('--remaining',String(remaining));
  }
 }
 scheduleFrame();
}
let lastCue='';
const language=$('language');
language.addEventListener('click',()=>{
 if(phase!=='home'||ui.dialog.open)return;
 const list=document.createElement('div');list.className='languages';
 for(const [code,name] of languages){
  const choice=button(name,()=>{
   closeModal();
   if(code!==locale){
    setLanguage(code,window);
    localize(document);
    setSound();storageNotice();refreshHome();
   }
   language.focus();
  });
  choice.lang=code;choice.dataset.lang=code;
  choice.setAttribute('aria-pressed',String(code===locale));
  list.append(choice);
 }
 setModal('language','PORCH PIRATE TRAP',L.language,[list],[button(L.close,closeModal)]);
});
$('shareHome').addEventListener('click',()=>{
 if(phase!=='home'||ui.dialog.open)return;
 sharing=shareHome(document);
 setModal('share','PORCH PIRATE TRAP',L.shareGame,[sharing.area],[button(L.close,closeModal)]);
});
ui.controls.addEventListener('click',togglePause);
ui.trigger.addEventListener('click',()=>fire());
ui.counter.addEventListener('click',counter);
ui.pit.addEventListener('click',()=>fire(PIT));
ui.speed.addEventListener('click',setSpeed);ui.pause.addEventListener('click',togglePause);ui.rules.addEventListener('click',openRules);ui.begin.addEventListener('click',()=>retry?location.reload():start());ui.openShop.addEventListener('click',()=>openShop());
ui.kit.addEventListener('change',()=>{
 const i=Number(ui.kit.value);
 if(phase!=='home'||ui.dialog.open||!ui.kit.value||!data.owned.includes(i)){ui.kit.value=String(selected);return}
 selected=i;setPaint();
});
ui.zoom.addEventListener('click',()=>{zoomOn=!zoomOn;paintUI(actorsNow())});
ui.sound.addEventListener('click',()=>{
 const sound=!data.sound;
 let refreshed=false;
 const saved=progress.update(prev=>{
  refreshed=prev!==data;
  if(phase!=='home'&&!sameRun(data,prev))return prev;
  return {...prev,sound};
 });
 // Keep the current day's loadout fixed even when another tab is in the garage.
 if(phase==='home'){
  data=saved;if(refreshed)setupHome();storageNotice();
 }else data={...data,sound};
 setSound();sounds.enable(sound&&!paused&&phase!=='home');
 if(sound&&!paused&&phase==='play'&&selected<=3&&day.events[eventIdx]?.bystander)preparePasser(sounds,passerSet);
 if(sound&&!paused&&phase==='resolve'&&chance){
  preparePasser(sounds,chance.voices);
  playPasser(sounds,chance,acting,true);
  if(chance.action)victimCry(sounds,talk,acting-chance.action.hit);
 }
 if(sound&&selected===DEVIL&&phase!=='home')sounds.prepareTerror();
});
ui.dialog.addEventListener('cancel',e=>{e.preventDefault();if(modalType==='pause')togglePause();else if(modalType==='rules'){closeModal();paused=false;scheduleFrame()}else if(modalType==='shop')closeShop();else if(modalType==='colors'||modalType==='share'||modalType==='language')closeModal()});
window.addEventListener('keydown',e=>{
 if(e.repeat&&(e.code==='Space'||e.code==='Enter'||e.code==='Escape')){e.preventDefault();return}
 if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;const interactive=e.target instanceof HTMLElement&&!!e.target.closest('button,select,input,summary,[contenteditable]');
 if(e.code==='Escape'&&!ui.dialog.open&&['play','resolve','recap'].includes(phase)){
  // The browser would otherwise cancel the dialog we just opened.
  e.preventDefault();togglePause();return;
 }
 if(ui.dialog.open)return;
 if((e.code==='Space'||e.code==='Enter')&&!interactive&&(phase==='play'||canBurst(talk,acting))){e.preventDefault();fire()}
 if(e.code==='ShiftLeft'&&!interactive)setSpeed();
 if(e.code==='KeyZ'&&data.zoom&&!interactive){zoomOn=!zoomOn;paintUI(actorsNow())}
});
function suspend(){
 if(phase==='ending'){show?.suspend();return}
 if(phase==='summary')sounds.stop();
 if(['play','resolve','recap'].includes(phase)&&!ui.dialog.open)togglePause();
}
function refreshSavedState(previousWarning=progress.warning){
 if(phase==='summary'){refreshReport(progress.read());return}
 if(phase!=='home')return;
 if(progress.read()===data&&previousWarning===progress.warning)return;
 setupHome();
 if(modalType==='colors')closeModal();
 if(modalType==='shop')openShop(L.refreshed);
}
function returnToPage(){
 if(document.hidden)return;
 if(phase==='ending')show?.resume();
 const warning=progress.warning;
 progress.retry();
 refreshSavedState(warning);
 if(phase==='home')storageNotice();
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){suspend();progress.retry();return}
 returnToPage();
 if(phase==='summary'&&[DEVIL_RANK,GHOST_RANK].includes(rank(shown))&&data.sound){sounds.stop();sounds.fanfare(rank(shown))}
});
window.addEventListener('pagehide',()=>{suspend();progress.retry()});
window.addEventListener('pageshow',returnToPage);
window.addEventListener('storage',()=>refreshSavedState());
setupHome();
}
