import {L,locale,dayLabel,gameTitle} from '../i18n/index.mjs';
import {endingLines,desktopResult,downloadHint} from '../i18n/ending.mjs';
import {gameURL} from './public-url.mjs';
import {filePayload} from './share.mjs';
import {cue,smooth,filmFocus} from '../game/ending.mjs';
import {clearCard,endingArt,endingRenderer} from '../render/ending.mjs';

let loaded;
export function preloadEnding(site){
 if(loaded?.site!==site){
  const art=endingArt(site).catch(()=>{if(loaded?.art===art)loaded=null;return null});
  loaded={site,art};
 }
 return loaded.art;
}
function node(tag,style,text){
 const e=document.createElement(tag);e.className=style;
 if(text)e.textContent=text;
 return e;
}
export function endingText(day){
 return [gameTitle(),dayLabel(day)+'　GAME CLEAR','#置き配トラップ','#PouchPirateTrap',gameURL()].join('\n');
}
function shareButton(button,status,card,day){
 const filename='porch-pirate-trap-day-'+day+'.png';
 // Encode before the tap, keeping transient activation for the native sheet.
 let src;
 let payload;
 try{
  src=card.toDataURL('image/png');
  const bytes=Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0));
  const file=new File([bytes],filename,{type:'image/png'});
  payload=filePayload(navigator,file,endingText(day));
 }catch{/* Download the same PNG on browsers without File sharing. */}
 button.onclick=async()=>{
  if(button.disabled)return;
  button.disabled=true;status.textContent='';
  try{
   if(payload){
    try{await navigator.share(payload);return}
    catch(error){if(error.name==='AbortError')return}
   }
   if(!src){status.textContent=L.sharing[11];return}
   const a=document.createElement('a');a.download=filename;a.href=src;
   a.click();status.textContent=downloadHint[locale];
  }finally{button.disabled=false}
 };
}

export function playEnding({site,day,sounds,sound,reduced,finish}){
 const [line,tap,home]=endingLines[locale];
 const panel=node('dialog','finale'),stage=node('div','finale-stage');
 panel.setAttribute('aria-label',gameTitle()+' · '+dayLabel(day));
 panel.addEventListener('cancel',event=>event.preventDefault());
 const view=node('div','finale-view'),cues=node('div','finale-cues');
 const canvas=node('canvas','finale-film'),subtitle=node('p','finale-caption',line);
 canvas.width=canvas.height=1000;
 canvas.style.setProperty('--focus',filmFocus(0,reduced));
 subtitle.setAttribute('aria-live','polite');
 const next=node('button','finale-next');
 next.append(node('span','touch-label',tap),node('span','pointer-label',desktopResult[locale]));
 // Reserve the larger instruction in advance. The camera must not jump
 // when a translated caption appears or the click target replaces it.
 view.append(canvas);cues.append(subtitle,next);
 next.hidden=subtitle.hidden=true;
 const spill=node('div','finale-light');
 spill.setAttribute('aria-hidden','true');
 panel.append(spill,stage);
 document.body.append(panel);panel.showModal();
 let active=true,showing=false,frozen=false,ready=false,frame,draw,card;
 let age=0,stamp=0,last=-1,clockBase=0;
 sounds.stop();sounds.enable(sound);sounds.prepareEnding();
 function leave(){
  if(!active)return;
  active=false;cancelAnimationFrame(frame);
  sounds.stop();panel.close();panel.remove();loaded=null;
  finish();
 }
 function result(){
  if(!active||showing||age<cue.clear)return;
  showing=true;cancelAnimationFrame(frame);spill.remove();
  const actions=node('div','finale-actions');
  const share=node('button','primary',L.share),back=node('button','',home);
  const status=node('p','finale-note');
  status.setAttribute('role','status');
  back.onclick=()=>leave();
  actions.append(share,back);
  card.setAttribute('role','img');
  card.setAttribute('aria-label',gameTitle()+' · '+dayLabel(day)+' · GAME CLEAR');
  const picture=node('div','finale-picture');
  picture.append(card);
  stage.replaceChildren(picture,actions,status);stage.className='finale-result';
  shareButton(share,status,card,day);share.focus({preventScroll:true});
 }
 function audio(t,prev){
  if(!sound)return;
  if(prev<0&&t<cue.light)sounds.endingMusic(false,t);
  if(prev<cue.point&&t>=cue.point&&t<cue.run)
   sounds.play('ending-shout',{offset:t-cue.point,until:4,level:.94});
  if(t>=cue.run&&t<cue.run+1.9){
   const beat=Math.floor((t-cue.run)/.115);
   if(beat!==Math.floor((prev-cue.run)/.115))
    sounds.play('shoe'+(beat%4+1),{pan:beat%2?-.55:.58,level:.19-beat*.009,rate:1+(beat%3)*.09});
  }
  if(prev<cue.burst&&t>=cue.burst&&t<cue.burst+.5){
   sounds.play('cardboard',{level:.64,rate:1.32});sounds.play('wet',{level:.85});
  }
  if(prev<cue.clear&&t>=cue.clear){
   clockBase=(sounds.seconds()||0)-(t-cue.clear);
   sounds.endingMusic(true,t-cue.clear);
  }
 }
 function tick(now){
  if(!active||showing||frozen)return;
  age+=Math.max(0,now-stamp)/1000;stamp=now;
  audio(age,last);
  if(age>=cue.light||last<0)draw(age);
  if(age>=cue.light&&last<cue.assembled)spill.style.opacity=.48*smooth((age-cue.light)/(cue.assembled-cue.light));
  if(age>=cue.burst&&last<cue.clear)spill.style.opacity=.48+.25*Math.sin(Math.PI*(age-cue.burst)/(cue.clear-cue.burst));
  if(last<cue.burst&&age>=cue.burst)spill.classList.add('wet');
  if(!reduced&&last<cue.clear&&age>=cue.push)canvas.style.setProperty('--focus',filmFocus(age));
  if(last<cue.point&&age>=cue.point)subtitle.hidden=false;
  if(last<cue.run&&age>=cue.run)subtitle.hidden=true;
  if(last<cue.clear&&age>=cue.clear){
   next.hidden=false;next.focus({preventScroll:true});
  }
  last=age;
  if(age<cue.clear||!reduced&&age<cue.clear+6)frame=requestAnimationFrame(tick);
 }
 next.onclick=result;
 // The whole screen including letterboxing is a target after the last drop.
 panel.addEventListener('click',e=>{if(e.target!==next)result()});
 function suspend(){
  if(!active||frozen)return;
  frozen=true;cancelAnimationFrame(frame);
  if(age>=cue.clear&&sound)age=cue.clear+Math.max(0,(sounds.seconds()||0)-clockBase);
  sounds.stop();
 }
 function resume(){
  if(!active||!frozen||document.hidden)return;
  frozen=false;sounds.enable(sound);
  if(!ready)return;
  audio(age,-1);stamp=performance.now();
  if(!showing)frame=requestAnimationFrame(tick);
 }
 async function load(){
  stage.replaceChildren(view,cues);
  let timer;
  try{
   const art=await Promise.race([preloadEnding(site),
    new Promise(resolve=>{timer=setTimeout(()=>resolve(null),12000)})]);
   if(!active)return;
   if(!art)throw Error('Missing artwork');
   spill.style.backgroundImage='url("'+art.yard.src+'")';
   draw=endingRenderer(canvas,art,site,reduced);
   card=clearCard(art,dayLabel(day));ready=true;
   if(!frozen){stamp=performance.now();tick(stamp)}
  }catch{
   // A failed request must not trap the player in an endless retry loop.
   // Explicitly returning home here also dismisses the pending receipt.
   sounds.stop();loaded=null;
   const retry=node('button','primary',L.retry),back=node('button','',home);
   retry.onclick=()=>{sounds.enable(sound);sounds.prepareEnding();load()};back.onclick=()=>leave();
   stage.replaceChildren(retry,back);
  }finally{clearTimeout(timer)}
 }
 load();
 return {suspend,resume};
}
