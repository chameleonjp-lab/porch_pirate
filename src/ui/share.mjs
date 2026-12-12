import {GHOST,GHOST_RANK,SQUAD,isScene,timeFor} from '../game/patrol.mjs';
import {L,locale,gameTitle,fmt,keepUnits,dayLabel,periodLabel,achievement} from '../i18n/index.mjs';
import {isKnockout,loveTime} from '../game/love.mjs';
import {DEVIL,DEVIL_RANK,devilTime} from '../game/devil.mjs';
import {gameURL} from './public-url.mjs';
import {SECOND_BURST} from '../game/paint-contact.mjs';
import {project,VIEW} from '../render/doorcam.mjs';
import {act} from '../animation/performance.mjs';
import {samplePose} from '../animation/pickup.mjs';
import {carTravel,KITS,PIT} from '../game/core.mjs';

export function photoTime(plan){
 if(!plan||plan.kit===PIT)return Infinity;
 if(isScene(plan))return (plan.burstAt??0)+timeFor(plan.kit).photo;
 if(isKnockout(plan))return (plan.burstAt??0)+loveTime.photo;
 if(plan.kit===DEVIL)return (plan.burstAt??0)+devilTime.photo;
 return (plan.burstAt??0)+(plan.kit===3?SECOND_BURST:0)+.42;
}
export function subjectCrop(actor,plan,age,zoom,focus,reduced){
 zoom=focus?.lensZoom??zoom;
 const pose=act(samplePose(actor),actor,plan,age,reduced);
 const devil=plan.kit===DEVIL;
 const anchor=plan.kit===SQUAD?[pose.hips[0],.8,pose.hips[2]]:plan.kit===GHOST?pose.head:isScene(plan)&&pose.dispatch?[pose.dispatch.x+.59*pose.dispatch.side,pose.dispatch.ground+.65,pose.dispatch.z]:isKnockout(plan)?pose.head.map((x,i)=>x*.55+pose.hips[i]*.45):devil?pose.head.map((x,i)=>x*.77+pose.hips[i]*.23):actor.inCar?[VIEW.lane[0]+carTravel(actor),1.04,VIEW.lane[2]]:
  pose.head.map((x,i)=>x*.68+pose.hips[i]*.32);
 // Frame the mouth, never a hidden subject below the photographed yard.
 const pit=plan.pitCenter;
 const below=pit&&anchor[1]<pit[1];
 const center=project(below?pit.slice(0,3):anchor,zoom),scale=focus?.scale??1;
 const size=Math.min(1,(below?(pit[3]?4.36:2.98):plan.kit===GHOST?2.25:plan.kit===SQUAD?5.3:isScene(plan)?4.32:isKnockout(plan)?1.49:devil?1.19:actor.inCar?3.94:1.76)*scale/(center.depth*(zoom?1.35:2.035)));
 const clamp=v=>Math.max(0,Math.min(1-size,v-size/2));
 return {size,x:clamp(.5+(center.x-.5)*scale+(focus?.dx??0)),y:clamp(.5+(center.y-.5)*scale+(focus?.dy??0))};
}
// Snapshot synchronously after the actual render, while the WebGL drawing
// buffer is valid. The 3D models already include the camera transform.
export function snapshot(ui,actor,plan,age,zoom,focus,reduced){
 const canvases=ui.scene.querySelectorAll?.('canvas');
 if(!canvases?.length)return null;
 const photo=document.createElement('canvas');photo.width=photo.height=720;
 const g=photo.getContext('2d');if(!g)return null;
 const {size,x,y}=subjectCrop(actor,plan,age,zoom,focus,reduced);
 const side=720/size;
 g.imageSmoothingQuality='high';
 g.scale(side,side);g.translate(-x,-y);
 const draw=c=>{
  if(!c)return;
  g.save();
  if(focus&&!c.classList.contains('models')){
   g.translate(.5+focus.dx,.5+focus.dy);g.scale(focus.scale,focus.scale);g.translate(-.5,-.5);
  }
  g.drawImage(c,0,0,1,1);g.restore();
 };
 for(const name of ['background','ground'])draw(ui.scene.querySelector('.'+name));
 if(plan.kit===DEVIL){
  const ok=ui.devilLayers?.((part,canvas)=>{
   if(part!=='silhouette'){draw(canvas);return}
   const tiny=document.createElement('canvas');tiny.width=tiny.height=38;
   const ctx=tiny.getContext('2d');if(!ctx)throw Error('Mosaic unavailable');
   ctx.imageSmoothingQuality='high';
   ctx.drawImage(canvas,x*canvas.width,y*canvas.height,size*canvas.width,size*canvas.height,0,0,38,38);
   g.save();g.resetTransform();g.imageSmoothingEnabled=false;g.drawImage(tiny,0,0,720,720);g.restore();
  });
  if(!ok)return null;
 }else draw(ui.scene.querySelector('.models'));
 draw(ui.scene.querySelector('.column'));
 // Powder can hide the whole face. Preserve the actual stains beneath the mist.
 if(plan.kit===1)g.globalAlpha=.14;
 draw(ui.colorLayer.querySelector('canvas'));
 return photo;
}

// Keep at most one picture until the player leaves today's report.
// Never export the DOM, a person's details, storage or a whole play history.
export function dayPhoto(capture=snapshot){
 let pending=false,latest=null;
 return {
  start(plan){
   if(photoTime(plan)<Infinity){
    pending=true;
    if(latest?.kit!==DEVIL&&latest?.kit!==GHOST)latest=null;
   }
  },
  afterFrame(ui,actor,plan,age,zoom,focus,reduced,period){
   if(!pending||!actor||age<photoTime(plan))return;
   pending=false;
   try{
    const image=capture(ui,actor,plan,age,zoom,focus,reduced);
    if(image&&(latest?.kit!==GHOST||plan.kit===GHOST)&&(latest?.kit!==DEVIL||[DEVIL,GHOST].includes(plan.kit)))latest={image,period,kit:plan.kit};
   }catch{if(latest?.kit!==DEVIL&&latest?.kit!==GHOST)latest=null}
  },
  take(){const last=latest;latest=null;pending=false;return last},
  clear(){latest=null;pending=false}
 };
}
export function scoreCard(canvas,picture,logo,day,score,rank){
 canvas.width=1200;canvas.height=630;
 const g=canvas.getContext('2d');if(!g)return false;
 const devil=rank===DEVIL_RANK||rank===GHOST_RANK,bg=rank===GHOST_RANK?'#10262a':devil?'#1c0912':'#071425';
 g.fillStyle=bg;g.fillRect(0,0,1200,630);
 if(picture.image)g.drawImage(picture.image,554,-8,646,646);
 else{
  g.fillStyle='#12334b';g.fillRect(554,0,646,630);
  g.fillStyle='#ffce45';g.font='900 245px system-ui,sans-serif';g.fillText(rank,785,398,320);
 }
 const fade=g.createLinearGradient(554,0,694,0);
 fade.addColorStop(0,bg);fade.addColorStop(1,bg+'00');
 g.fillStyle=fade;g.fillRect(554,0,140,630);
 if(logo?.naturalWidth)g.drawImage(logo,68,10,426,286);
 else {g.fillStyle='white';g.font='900 58px sans-serif';g.fillText(gameTitle(),42,186,472)}
 g.fillStyle='#e0eeff';g.font='bold 40px system-ui,sans-serif';
 g.fillText(dayLabel(day)+(picture.period?'  /  '+periodLabel(picture.period):''),60,339,480);
 g.fillStyle=devil?'#ff6475':'#ffcf4a';g.font='900 80px system-ui,sans-serif';
 g.fillText(score+' pt',56,438,480);
 g.fillStyle=devil?'#ffb2ae':'#40e4fa';g.font='800 45px system-ui,sans-serif';
 g.fillText(fmt(L.rankText,{rank}),59,508,472);
 g.fillStyle='white';g.font='bold 39px system-ui,sans-serif';
 g.fillText(rank===GHOST_RANK?L.ghostTitle:devil?L.devilTitle:L.kits[picture.kit]??L.report,60,584,472);
 return true;
}
export function filePayload(nav,file,text){
 if(!file||!nav.share||!nav.canShare)return null;
 const payload={files:[file],text};
 try{if(nav.canShare(payload))return payload}catch{}
 try{if(nav.canShare({files:[file]}))return {files:[file]}}catch{}
 return null;
}

const tags='#置き配トラップ\n#PouchPirateTrap';

// Use a clean game URL, never the location of a preview, query or session.
export function shareMessage(link,result=null){
 const {day,score,rank,period,kit}=result??{};
 const title=gameTitle();
 const grade=fmt(L.rankText,{rank});
 const subtitle=result?'\n'+dayLabel(day)+'　'+score+' pt'+(locale==='ja'?'（'+grade+'）':' · '+grade)+
  (period&&KITS[kit]?'\n'+fmt(L.boxText,{period:periodLabel(period),item:L.kits[kit]}):''):'';
 const body=title+subtitle+([DEVIL_RANK,GHOST_RANK].includes(rank)?'\n'+achievement(rank):'')+'\n'+tags;
 const url=new URL('./',link).href;
 return {body,text:body+'\n'+url,url,x:'https://twitter.com/intent/tweet?'+new URLSearchParams({text:body,url})};
}

// The file must be ready before the click. In particular, awaiting a JPEG
// encoder or a fetch in that click can lose the sharing gesture on phones.
export function shareHome(doc){
 const name='porch-pirate-trap.jpg';
 const nav=doc.defaultView.navigator;
 const message=shareMessage(gameURL(doc));
 const item=(tag,text)=>{const e=doc.createElement(tag);if(text)e.textContent=text;return e};
 const area=item('div');area.className='share-result';
 const image=item('img');image.alt=L.thumbnail;image.width=1200;image.height=630;
 const caption=item('div',keepUnits(message.body));caption.className='post-text';caption.tabIndex=0;
 // A narrow landscape card may need a new line before the game slug.
 // A soft break makes no change to the selected text or clipboard URL.
 const url=new URL(message.url);
 const link=item('span','\n'+url.origin+'/');link.className='share-url';
 if(url.pathname!=='/')link.append(item('wbr'),item('span',url.pathname.slice(1)));
 caption.append(link);
 const controls=item('div');controls.className='share-controls';
 const status=item('small',L.sharing[0]);status.setAttribute('role','status');
 const copy=item('button',L.sharing[1]);
 const send=item('button',L.sharing[3]);send.className='send-photo';send.disabled=true;
 const x=item('a',L.sharing[5]);
 x.hidden=false;x.href=message.x;x.target='_blank';x.rel='noopener noreferrer';x.className='share-intent';
 const save=item('a',L.sharing[6]);save.download=name;save.target='_blank';save.rel='noopener';save.hidden=true;
 controls.append(send,save,copy,x);
 area.append(image,caption,controls,status);
 let current=true,objectURL,abort=null;
 const dispose=()=>{
  if(!current)return;
  current=false;abort?.abort();
  if(objectURL)URL.revokeObjectURL(objectURL);
  area.remove();
 };
 copy.addEventListener('click',async()=>{
  try{
   await nav.clipboard.writeText(message.text);
   status.textContent=L.sharing[7];
  }catch{
   const selection=doc.getSelection?.();
   if(selection){const range=doc.createRange();range.selectNodeContents(caption);selection.removeAllRanges();selection.addRange(range)}
   status.textContent=L.sharing[8];
  }
 });
 const manual=L.sharing[9];
 function fail(){
  if(!current)return;
  send.hidden=true;image.hidden=true;copy.className='full';
  x.hidden=false;x.textContent=L.sharing[10];
  status.textContent=L.sharing[11];
 }
 function ready(blob){
  if(!current)return;
  if(!blob?.size||!['image/jpeg','image/png'].includes(blob.type)){fail();return}
  try{
   objectURL=URL.createObjectURL(blob);
   save.href=objectURL;image.src=objectURL;save.hidden=false;
  }catch{fail();return}
  const filename=blob.type==='image/png'?name.replace(/\.jpg$/,'.png'):name;
  save.download=filename;
  let file;
  try{file=new File([blob],filename,{type:blob.type})}catch{}
  const payload=filePayload(nav,file,message.text);
  if(!payload){
   send.hidden=true;x.hidden=false;
   status.textContent=L.sharing[12]+' '+manual;
   return;
  }
  const prompt=payload.text?L.sharing[13]:
   L.sharing[14];
  status.textContent=prompt;
  send.disabled=false;
  send.addEventListener('click',async()=>{
   if(send.disabled||!current)return;
   send.disabled=true;
   try{
    await nav.share(payload);
    status.textContent=prompt;
   }catch(e){
    if(e?.name!=='AbortError'){
     status.textContent=L.sharing[15]+' '+manual;x.hidden=false;
    }
   }finally{send.disabled=false}
  });
 }
 function loadThumbnail(){
  abort=new AbortController();
  fetch(new URL('../../assets/art/share-frame.jpg?v=2',import.meta.url),{signal:abort.signal})
   .then(response=>{if(!response.ok)throw Error('thumbnail');return response.blob()})
   .then(ready,fail);
 }
 loadThumbnail();
 return {area,dispose};
}

// The report never mounts the home caption, URL or manual sharing controls.
// Encode ahead of the tap so a phone can share immediately with user activation.
export function shareReport(ui,photo,day,score,rank){
 const doc=ui.scene.ownerDocument;
 if(!doc)return null;
 const result={day,score,rank,period:photo?.period,kit:photo?.kit};
 const alt=rank===GHOST_RANK?[L.kits[GHOST],L.ghostTitle,score+' pt',rank].join(' '):rank===DEVIL_RANK?[L.kits[DEVIL],L.devilTitle,score+' pt',fmt(L.rankText,{rank}),photo?L.swarm:''].join(' '):
  photo?fmt(L.photo,{period:periodLabel(photo.period),item:L.kits[photo.kit]}):L.noPhoto;
 const message=shareMessage(gameURL(doc),result);
 const nav=doc.defaultView.navigator;
 const area=doc.createElement('div');area.className='share-result';
 const image=doc.createElement('img');image.alt=alt;image.width=1200;image.height=630;image.hidden=true;
 const status=doc.createElement('small');status.setAttribute('role','status');
 status.className='share-status';
 if(rank===GHOST_RANK){
  const fold=doc.createElement('details'),title=doc.createElement('summary');
  title.textContent=L.sharePreview;
  fold.append(title,image);area.append(fold);
 }else area.append(image);
 const send=doc.createElement('button');send.className='send-photo';
 send.textContent=L.sharing[2];send.disabled=true;
 let current=true,objectURL,payload,waiting=true;
 // Some mobile encoders never invoke their callback under memory pressure.
 // Once the text fallback is enabled a late callback must not unlock a busy button.
 const deadline=setTimeout(()=>ready(null),4000);
 const dispose=()=>{
  if(!current)return;
  current=false;clearTimeout(deadline);payload=null;
  if(objectURL)URL.revokeObjectURL(objectURL);
  area.remove();
 };
 send.addEventListener('click',async()=>{
  if(!current||send.disabled)return;
  send.disabled=true;status.textContent='';
  try{
   if(nav.share){
    try{await nav.share(payload??{text:message.text});return}
    catch(error){
     // Only an unsupported payload may fall back to copy. A user cancelling
     // their share sheet must never change the clipboard.
     if(!current||!['TypeError','NotSupportedError'].includes(error?.name))throw error;
    }
   }
   await nav.clipboard.writeText(message.text);
   if(current)status.textContent=L.sharing[7];
  }catch(error){
   if(current&&error?.name!=='AbortError')status.textContent=L.sharing[15];
  }finally{if(current)send.disabled=false}
 });
 function ready(blob){
  if(!current||!waiting)return;
  waiting=false;clearTimeout(deadline);send.disabled=false;
  if(!blob?.size||!['image/jpeg','image/png'].includes(blob.type))return;
  try{
   objectURL=URL.createObjectURL(blob);
   image.src=objectURL;image.hidden=false;
  }catch{/* A preview is optional. */}
  try{
   const name='porch-day-'+day+(blob.type==='image/png'?'.png':'.jpg');
   payload=filePayload(nav,new File([blob],name,{type:blob.type}),message.text);
   // Keep the link if a browser accepts text and files separately.
   if(payload&&!payload.text&&nav.canShare({text:message.text}))payload={text:message.text};
  }catch{/* Text sharing still works on browsers without File. */}
 }
 const picture=photo??{image:ui.scene.querySelector('canvas.background')};
 const card=doc.createElement('canvas'),logo=doc.querySelector('#start-title img');
 try{
  if(!scoreCard(card,picture,logo,day,score,rank))throw Error('card');
  card.toBlob(ready,'image/jpeg',.9);
 }catch{ready(null)}
 return {area,send,status,dispose};
}
