import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GHOST,GHOST_RANK,GHOST_SCORE} from '../src/game/patrol.mjs';
import {languages,setLanguage,L,n} from '../src/i18n/index.mjs';
import {shareMessage,shareHome,shareReport} from '../src/ui/share.mjs';

const url='https://chameleonjp.com/porch_pirate/';
const tags='#置き配トラップ\n#PouchPirateTrap';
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
 const url='https://chameleonjp.com/porch_pirate/';
 const html=String(await fixture('index.html')),jpg=await fixture('assets/art/share-frame.jpg');
 assert.ok(html.includes('<link rel="canonical" href="'+url+'">'));
 for(const [key,value] of Object.entries({'og:url':url,'twitter:card':'summary_large_image','og:image':url+'assets/art/share-frame.jpg?v=2','twitter:image':url+'assets/art/share-frame.jpg?v=2','twitter:title':'置き配トラップ〜Porch Pirate Trap〜','og:image:width':'1200','og:image:height':'630'})){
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

test('one result action shares a prepared file and text without putting post copy or links in the report',async()=>{
 const b=browser(),panel=b.show(),{area,send}=panel;
 assert.deepEqual(area.children.map(el=>el.tag),['img']);
 assert.equal(send.textContent,'結果をシェア');
 assert.equal(send.disabled,true);assert.deepEqual(b.encode(),[1200,630,'image/jpeg',.9]);
 assert.deepEqual(b.images,[shot.image]);assert.ok(b.painted.includes('5,432 pt'));
 b.finish();
 const [image]=area.children,{status}=panel;
 assert.equal(send.disabled,false);assert.ok(image.src.startsWith('blob:'));
 await Promise.all([send.click(),send.click()]);
 assert.equal(b.sent.length,1);assert.equal(b.copied.length,0);
 const [{text,files}]=b.sent;
 assert.equal(text,shareMessage(url,result).text);
 assert.ok(text.startsWith('置き配トラップ〜Porch Pirate Trap〜'));
 assert.equal(files[0].name,'porch-day-17.jpg');assert.equal(files[0].type,'image/jpeg');
 assert.equal(await files[0].text(),'scoreboard');assert.equal(status.textContent,'');
 assert.equal(await (await fetch(image.src)).text(),'scoreboard');
 panel.dispose();panel.dispose();await assert.rejects(fetch(image.src));
});
test('no burst still produces a real day score card with an empty porch and no fictional hit',async()=>{
 const b=browser(),p=b.show(null),c=p;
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
 const [{files,text}]=b.sent;assert.equal(files[0].name,'porch-pirate-trap.jpg');
 assert.deepEqual(Buffer.from(await files[0].arrayBuffer()),jpg);
 assert.equal(text,shareMessage(url).text);assert.equal(c.x.hidden,false);
 assert.equal(c.x.href,shareMessage(url).x);p.dispose();
});
test('file-only, text-only and clipboard fallbacks need no extra result controls',async()=>{
 for(const mode of ['file','text','clipboard']){
  const b=browser();b.nav.canShare=payload=>mode==='file'&&!payload.text;
  if(mode==='clipboard')delete b.nav.share;
  const panel=b.show();b.finish();await panel.send.click();
  if(mode==='file')assert.ok(b.sent[0].files[0]&&!b.sent[0].text);
  if(mode==='text')assert.deepEqual(b.sent,[{text:shareMessage(url,result).text}]);
  if(mode==='clipboard')assert.deepEqual(b.copied,[shareMessage(url,result).text]);
  assert.equal(panel.area.children.length,1);
  assert.doesNotMatch(panel.status.textContent,/https:|#Pouch|投稿文をコピー$/);
  panel.dispose();
 }
});
test('keep the link if the recipient accepts text or files but rejects the combination',async()=>{
 const b=browser();b.nav.canShare=data=>!(data.files&&data.text);
 const p=b.show();b.finish();await p.send.click();
 assert.deepEqual(b.sent,[{text:shareMessage(url,result).text}]);p.dispose();
});
test('cancellation and failure keep the same button ready for another attempt',async()=>{
 const b=browser(),p=b.show();b.finish();
 const status=p.status;
 b.nav.share=async()=>{throw new DOMException('cancel','AbortError')};await p.send.click();
 assert.equal(status.textContent,'');assert.equal(p.send.disabled,false);
 b.nav.share=async()=>{throw Error('blocked')};await p.send.click();
 assert.match(status.textContent,/開けません/);
 b.nav.share=async data=>b.sent.push(data);await p.send.click();assert.equal(b.sent[0].files.length,1);
 p.dispose();await p.send.click();assert.equal(b.sent.length,1);
});
test('failed and late encodes cannot attach a stale image or expose a raw URL',async()=>{
 for(const value of [null,new Blob(),new Blob(['gate'],{type:'text/html'})]){
  const b=browser(),p=b.show();b.finish(value);
  assert.equal(p.area.children[0].hidden,true);
  await p.send.click();assert.deepEqual(b.sent,[{text:shareMessage(url,result).text}]);p.dispose();
 }
 const b=browser(),p=b.show();p.dispose();b.finish();
 assert.equal(p.area.children[0].src,undefined);assert.equal(p.send.disabled,true);
});
test('closing home share cancels the request and ignores any late response',async t=>{
 let signal;
 t.mock.method(globalThis,'fetch',async(src,options)=>{signal=options.signal;return new Response(new Blob(['photo'],{type:'image/jpeg'}))});
 const b=browser(),p=shareHome(b.doc),c=controls(p);p.dispose();assert.ok(signal.aborted);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(c.image.src,undefined);
});

test('home and result share only chameleonjp.com even with stale metadata',async t=>{
 const old='https://chameleonjp-lab.github.io/porch_pirate/';
 const jpg=await fixture('assets/art/share-frame.jpg');
 t.mock.method(globalThis,'fetch',async()=>new Response(jpg,{headers:{'Content-Type':'image/jpeg'}}));
 for(const [origin,canonical] of [
  ['https://chameleonjp.com',old],
  ['https://chameleonjp-lab.github.io',old],
  ['https://chameleonjp.com.example',old],
  ['https://preview.example',url],
  ['https://preview.example','https://unrelated.example/'],
 ]){
  const b=browser();
  b.doc.location=new URL(origin+'/porch_pirate/index.html?secret=1#test');
  b.doc.querySelector=()=>({href:canonical});
  const home=shareHome(b.doc),c=controls(home);
  assert.equal(new URL(c.x.href).searchParams.get('url'),url);
  await c.copy.click();assert.ok(b.copied.at(-1).endsWith('\n'+url));
  home.dispose();
  const panel=b.show();b.finish();await panel.send.click();
  assert.ok(b.sent[0].text.endsWith('\n'+url));
  assert.equal(b.sent[0].text.split('https://').length,2);
  panel.dispose();
 }
});
test('home links can wrap before the game path with no extra text in the copied URL',async t=>{
 t.mock.method(globalThis,'fetch',async()=>new Response(new Blob()));
 const b=browser(),panel=shareHome(b.doc),{caption}=controls(panel);
 const link=caption.children.at(-1);
 const [opportunity,slug]=link.children;
 assert.equal(opportunity.tag,'wbr');
 assert.equal(link.textContent+slug.textContent,'\n'+url);
 panel.dispose();
});

test('text stays shareable if the image encoder does not finish, without sending twice',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const b=browser(),panel=b.show();
 t.mock.timers.tick(8000);
 assert.equal(panel.send.disabled,false);
 let done;
 b.nav.share=data=>{b.sent.push(data);return new Promise(resolve=>{done=resolve})};
 const share=panel.send.click();
 b.finish();
 assert.equal(panel.send.disabled,true);
 assert.deepEqual(b.sent,[{text:shareMessage(url,result).text}]);
 done();await share;
 assert.equal(panel.send.disabled,false);panel.dispose();
});

test('an unavailable native text and image share falls back to copying the full post',async()=>{
 const b=browser();b.nav.canShare=()=>false;
 b.nav.share=async()=>{throw new TypeError('Unsupported share data')};
 const panel=b.show();b.finish();await panel.send.click();
 assert.deepEqual(b.copied,[shareMessage(url,result).text]);
 panel.dispose();
});

test('ghost reports share the real score and title without a rules notice in any locale',async()=>{
 try{
  for(const [lang] of languages){
   setLanguage(lang);
   const b=browser(),score=n(GHOST_SCORE),photo={...shot,kit:GHOST};
   const panel=shareReport({scene:{ownerDocument:b.doc}},photo,17,score,GHOST_RANK);
   try{
    b.finish();await panel.send.click();
    const alt=panel.area.children[0].children[1].alt;
    const msg=shareMessage(url,{...photo,score,day:17,rank:GHOST_RANK});
    const post=new URL(msg.x).searchParams.get('text');
    for(const content of [b.sent[0].text,post,alt,b.painted.join('\n')]){
     assert.ok(content.includes(L.ghostTitle),lang);
     assert.equal(content.split(score+' pt').length,2,lang);
     assert.ok(!content.includes(L.hauntedNote),lang);
    }
   }finally{panel.dispose()}
  }
 }finally{setLanguage('ja')}
});
