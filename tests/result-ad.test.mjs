import {test} from 'node:test';
import assert from 'node:assert/strict';
import {placement,mountResultAd} from '../src/ui/result-ad.mjs';
import {languages} from '../src/i18n/index.mjs';
import {readFile} from 'node:fs/promises';
function environment(ua,width=1440,height=900,touch=false){
 return Object.assign(new EventTarget(),{
  navigator:{userAgent:ua,maxTouchPoints:touch?5:0},screen:{width,height},
  location:new URL('https://chameleonjp.com/porch_pirate/?lang=fr'),
  matchMedia:()=>({matches:touch})
 });
}
test('pick one supplied banner by phone type, not by dialog width',()=>{
 for(const phone of [environment('iPhone',874,402),environment('Android 14 Mobile'),
  environment('Safari',844,390,true)]){
  const {width,height,tag}=placement(phone);
  assert.deepEqual([width,height],[320,50]);
  assert.equal(tag,'<!-- admax -->\n<script src="https://adm.shinobi.jp/s/e93358fefa47a7a7a0ca0e7fa7bef6ef"></script>\n<!-- admax -->');
 }
 for(const pc of [environment('Windows',390,844),environment('Macintosh'),environment('Linux')]){
  const {width,height,tag}=placement(pc);
  assert.deepEqual([width,height],[300,250]);
  assert.equal(tag,'<!-- admax -->\n<script src="https://adm.shinobi.jp/s/4fcb0938236c460dd4075ec83b1deadb"></script>\n<!-- admax -->');
 }
});
test('defer hidden result, isolate frame, dismiss it and ignore unrelated messages',()=>{
 const win=environment('iPhone',390,844,true);
 const doc=Object.assign(new EventTarget(),{defaultView:win,hidden:true,createElement(tag){
  return Object.assign(new EventTarget(),{tag,clientWidth:320,children:[],contentWindow:{},
   append(...children){this.children.push(...children)},remove(){this.removed=true},
   setAttribute(attr,v){this[attr]=v}});
 }});
 const container={ownerDocument:doc,prepend(e){this.ad=e}};
 const dispose=mountResultAd(container,languages[0][2]);
 assert.equal(container.ad,undefined);
 doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
 const {ad}=container,[label,close,frame]=ad.children;
 assert.equal(label.textContent,'広告');assert.equal(frame.width,'320');
 assert.equal(frame.height,'50');assert.equal(frame.title,'広告');
 assert.ok(frame.sandbox.includes('allow-same-origin'));
 assert.equal(frame.srcdoc,undefined);
 assert.ok(frame.src.startsWith('data:text/html;charset=utf-8,'));
 const wrapper=decodeURIComponent(frame.src.split(',')[1]);
 assert.ok(wrapper.includes('<base href="https://chameleonjp.com/">'));
 assert.equal(wrapper.match(/adm\.shinobi\.jp/g).length,1);
 const error=(source,origin='null')=>win.dispatchEvent(Object.assign(new Event('message'),{source,origin,data:'porch:ad-unavailable'}));
 error(frame.contentWindow,'https://chameleonjp.com');assert.ok(!ad.removed);
 error({});assert.ok(!ad.removed);error(frame.contentWindow);assert.ok(ad.removed);
 dispose();delete container.ad;
 mountResultAd(container,languages[0][2]);
 container.ad.children[1].dispatchEvent(new Event('click'));
 assert.ok(container.ad.removed);
 delete container.ad;win.location=new URL('https://chameleonjp.com.example/porch_pirate/');
 mountResultAd(container,languages[0][2]);assert.equal(container.ad,undefined);
});
test('the lab link follows garage and help and the ad is not in startup HTML',async()=>{
 const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/id="openShop"[^]*id="rules"[^]*id="otherGames" href="https:\/\/chameleonjp\.com\/chameleonjp_lab\/"/);
 assert.doesNotMatch(html,/adm\.shinobi\.jp/);
 assert.match(html,/porch:boot/);
});

test('the ad module is optional when the browser blocks it',async()=>{
 const app=await readFile(new URL('../src/app.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(app,/from\s*['"]\.\/ui\/result-ad\.mjs['"]/);
 const start=app.slice(app.indexOf('function start()'),app.indexOf('function nextEvent()'));
 assert.match(start,/recordStart\(\);[^]*import\(['"]\.\/ui\/result-ad\.mjs['"]\)/);
});

test('removing a narrow or empty slot cancels its observers and timers',()=>{
 const win=environment('iPhone',390,844,true);
 let resize,expire;
 win.ResizeObserver=class{
  constructor(fn){resize=fn}
  observe(){}
  disconnect(){resize=null}
 };
 win.setTimeout=fn=>{expire=fn;return 1};
 win.clearTimeout=()=>{expire=null};
 const doc=Object.assign(new EventTarget(),{defaultView:win,createElement(tag){
  return Object.assign(new EventTarget(),{tag,clientWidth:320,children:[],contentWindow:{},
   append(...items){this.children.push(...items)},remove(){this.removed=true},
   setAttribute(attr,v){this[attr]=v}});
 }});
 const container={ownerDocument:doc,prepend(e){this.ad=e}};
 const mount=()=>mountResultAd(container,languages[0][2]);
 mount();
 const frame=container.ad.children[2];
 const ready=source=>win.dispatchEvent(Object.assign(new Event('message'),{source,origin:'null',data:'porch:ad-ready'}));
 ready({});assert.ok(expire);
 ready(frame.contentWindow);assert.equal(expire,null);
 resize();assert.ok(!container.ad.removed);
 container.ad.clientWidth=290;resize();
 assert.ok(container.ad.removed);assert.equal(resize,null);
 mount();ready(frame.contentWindow);expire();
 assert.ok(container.ad.removed);assert.equal(resize,null);
 doc.hidden=true;delete container.ad;
 mount()();doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
 assert.equal(container.ad,undefined);
});
