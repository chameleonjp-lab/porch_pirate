import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {shareMessage,shareHome,shareReport} from '../src/ui/share.mjs';

const url='https://chameleonjp-lab.github.io/porch_pirate/';
const tags='#置き配トラップ\n#PorchPirate';
const shot={period:'夜',kit:3,image:{id:'last-picture'}};
const result={...shot,day:17,score:'5,432',rank:'A'};
const fixture=filename=>readFile(new URL('../'+filename,import.meta.url));
test('home and report use the two exact tags once, strip incidental URL data and preserve the X caption',()=>{
 for(const data of [null,result]){
  const message=shareMessage(url+'index.html?tracking=1#debug',data);
  const intent=new URL(message.x);
  assert.equal(message.url,url);
  assert.equal(intent.searchParams.get('url'),url);
  assert.equal(intent.searchParams.get('text'),message.body);
  assert.equal(message.text,message.body+'\n'+url);
  assert.equal(message.body.split('#').length,3);
  assert.ok(message.body.endsWith(tags));
  if(data)assert.match(message.body,/Day 17　5,432 pt（Aランク）\n夜の箱　2段インク暴発/);
  else assert.doesNotMatch(message.body,/Day|pt|ランク|夜の箱/);
 }
});

test('plain URL has a canonical URL, large card, and the same existing 1200×630 JPEG for both services',async()=>{
 const html=String(await fixture('index.html')),jpg=await fixture('assets/art/share-frame.jpg');
 assert.ok(html.includes('<link rel="canonical" href="'+url+'">'));
 for(const [key,value] of Object.entries({'og:url':url,'twitter:card':'summary_large_image','og:image':url+'assets/art/share-frame.jpg','twitter:image':url+'assets/art/share-frame.jpg','twitter:title':'置き配トラップ | Porch Pirate','og:image:width':'1200','og:image:height':'630'})){
  assert.equal(html.split('"'+key+'"').length,2);
  assert.ok(html.includes('"'+key+'" content="'+value+'"'));
 }
 assert.equal(jpg.readUInt16BE(),0xffd8);
 let offset=2;
 while(offset<jpg.length&&![0xffc0,0xffc2].includes(jpg.readUInt16BE(offset)))offset+=2+jpg.readUInt16BE(offset+2);
 assert.equal(jpg.readUInt16BE(offset+5),630);assert.equal(jpg.readUInt16BE(offset+7),1200);
});

function browser(){
 const sent=[],copied=[],painted=[],images=[],blob=new Blob(['scoreboard'],{type:'image/jpeg'});
 const nav={canShare:()=>true,share:async data=>{sent.push(data)},clipboard:{writeText:async text=>{copied.push(text)}}};
 const ctx={fillRect(){},fillText:t=>painted.push(t),drawImage:image=>images.push(image),createLinearGradient:()=>({addColorStop(){}})};
 const state={sent,copied,painted,images,nav,blob};
 const doc={defaultView:{navigator:nav},querySelector:s=>s==='link[rel=canonical]'?{href:url}:{naturalWidth:0},
  createElement(tag){
   return {tag,children:[],hidden:false,append(...args){this.children.push(...args)},setAttribute(){},remove(){this.removed=true},
    addEventListener(type,fn){this[type]=fn},getContext:()=>ctx,toBlob(cb,type,quality){
     state.encoding=[this.width,this.height,type,quality];state.finish=cb;
    }};
  }};
 const scene={ownerDocument:doc,querySelector:s=>s==='canvas.background'?{id:'porch'}:null};
 const show=(picture=shot)=>shareReport({scene},picture,17,'5,432','A');
 return {...state,doc,show,encode:()=>state.encoding,finish:(v=blob)=>state.finish(v)};
}
function controls(panel){
 const [image,caption,hud,status]=panel.area.children,[send,save,copy,x]=hud.children;
 return {image,caption,send,save,copy,x,status};
}

test('report shares the actual card once per tap, including the last shot, with copy and revocation on close',async()=>{
 const b=browser(),panel=b.show(),{image,send,save,copy,x}=controls(panel);
 assert.equal(send.disabled,true);assert.equal(x.hidden,true);
 assert.deepEqual(b.encode(),[1200,630,'image/jpeg',.9]);
 assert.deepEqual(b.images,[shot.image]);assert.ok(b.painted.includes('5,432 pt'));
 b.finish();
 assert.equal(image.src,save.href);assert.equal(send.disabled,false);assert.equal(x.hidden,true);
 await Promise.all([send.click(),send.click(),copy.click()]);
 assert.equal(b.sent.length,1);
 const [{text,files}]=b.sent;assert.equal(files.length,1);
 assert.equal(text,shareMessage(url,result).text);assert.deepEqual(b.copied,[text]);
 assert.equal(files[0].name,'porch-day-17.jpg');assert.equal(files[0].type,'image/jpeg');
 assert.equal(await files[0].text(),await b.blob.text());
 assert.equal(await (await fetch(image.src)).text(),await files[0].text());
 panel.dispose();panel.dispose();await assert.rejects(fetch(image.src));
});
test('no burst still produces a real day score card with an empty porch and no fictional hit',async()=>{
 const b=browser(),p=b.show(null),c=controls(p);
 b.finish();await c.send.click();
 assert.deepEqual(b.images,[{id:'porch'}]);assert.ok(b.painted.includes('監視レポート'));
 assert.equal(b.sent[0].files.length,1);assert.doesNotMatch(b.sent[0].text,/の箱/);
 assert.ok(b.sent[0].text.includes(tags));p.dispose();
});
test('home share fetches the canonical thumbnail only on demand and attaches its exact bytes',async t=>{
 const b=browser(),jpg=await fixture('assets/art/share-frame.jpg'),urls=[];
 t.mock.method(globalThis,'fetch',async src=>{urls.push(src.pathname);return new Response(jpg,{headers:{'Content-Type':'image/jpeg'}})});
 assert.equal(urls.length,0);
 const p=shareHome(b.doc),c=controls(p);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(urls.length,1);assert.ok(urls[0].endsWith('/assets/art/share-frame.jpg'));
 await c.send.click();
 const [{files,text}]=b.sent;assert.equal(files[0].name,'porch-pirate.jpg');
 assert.deepEqual(Buffer.from(await files[0].arrayBuffer()),jpg);
 assert.equal(text,shareMessage(url).text);assert.equal(c.x.hidden,false);
 assert.equal(c.x.href,shareMessage(url).x);p.dispose();
});
test('no attachment API or image-only targets give explicit alternatives, never silently send text alone',async()=>{
 for(const supports of [true,false]){
  const b=browser();b.nav.canShare=payload=>supports&&!payload.text;
  const p=b.show(),c=controls(p);b.finish();
  assert.equal(c.save.hidden,false);assert.equal(c.x.hidden,supports);assert.equal(c.send.hidden,!supports);
  assert.match(c.x.textContent,/手動/);assert.ok(decodeURIComponent(c.x.href).includes(tags));
  if(supports){await c.send.click();assert.equal(b.sent[0].files.length,1);assert.equal(b.sent[0].text,undefined);assert.match(c.status.textContent,/コピー/)}
  else assert.match(c.status.textContent,/自動添付できません/);
  await c.copy.click();assert.equal(b.copied[0],shareMessage(url,result).text);
  p.dispose();
 }
});
test('cancellation stays in the report, failure offers manual save and a retry still sends the file',async()=>{
 const b=browser(),p=b.show(),c=controls(p);b.finish();
 b.nav.share=async()=>{throw new DOMException('cancel','AbortError')};await c.send.click();
 assert.equal(c.x.hidden,true);assert.equal(c.send.disabled,false);
 b.nav.share=async()=>{throw Error('blocked')};await c.send.click();
 assert.equal(c.x.hidden,false);assert.match(c.status.textContent,/添付/);
 b.nav.share=async data=>b.sent.push(data);await c.send.click();assert.equal(b.sent[0].files.length,1);
 p.dispose();
});
test('failed and late encodes cannot attach an incorrect image or reuse another report',()=>{
 for(const value of [null,new Blob(),new Blob(['gate'],{type:'text/html'})]){
  const b=browser(),p=b.show(),c=controls(p);b.finish(value);
  assert.equal(c.image.hidden,true);assert.equal(c.send.hidden,true);assert.equal(c.save.hidden,true);
  assert.equal(c.x.hidden,false);assert.match(c.x.textContent,/だけ/);p.dispose();
 }
 const b=browser(),p=b.show(),c=controls(p);p.dispose();b.finish();
 assert.equal(c.save.href,undefined);assert.equal(c.send.disabled,true);
});
test('closing home share cancels the request and ignores any late response',async t=>{
 let signal;
 t.mock.method(globalThis,'fetch',async(src,options)=>{signal=options.signal;return new Response(new Blob(['photo'],{type:'image/jpeg'}))});
 const b=browser(),p=shareHome(b.doc),c=controls(p);p.dispose();assert.ok(signal.aborted);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(c.image.src,undefined);
});

test('home and result share the active public site even if the cached canonical still points elsewhere',async t=>{
 const next='https://chameleonjp.com/porch_pirate/';
 const jpg=await fixture('assets/art/share-frame.jpg');
 t.mock.method(globalThis,'fetch',async()=>new Response(jpg,{headers:{'Content-Type':'image/jpeg'}}));
 for(const [origin,canonical,expected] of [
  ['https://chameleonjp.com',url,next],
  ['https://chameleonjp-lab.github.io',next,url],
  ['https://chameleonjp.com.example',url,url],
  ['https://preview.example',next,next],
  ['https://preview.example','https://unrelated.example/',url],
 ]){
  const b=browser();
  b.doc.location=new URL(origin+'/porch_pirate/index.html?secret=1#test');
  b.doc.querySelector=()=>({href:canonical});
  for(const panel of [shareHome(b.doc),b.show()]){
   const c=controls(panel);
   assert.equal(new URL(c.x.href).searchParams.get('url'),expected);
   await c.copy.click();
   assert.ok(b.copied.at(-1).endsWith('\n'+expected));
   panel.dispose();
  }
 }
});
test('report links can wrap before the game path with no extra text in the copied URL',()=>{
 const b=browser(),panel=b.show(),{caption}=controls(panel);
 const link=caption.children.at(-1);
 const [opportunity,slug]=link.children;
 assert.equal(opportunity.tag,'wbr');
 assert.equal(link.textContent+slug.textContent,'\n'+url);
 panel.dispose();
});
