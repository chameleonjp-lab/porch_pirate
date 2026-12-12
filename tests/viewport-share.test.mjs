import test from 'node:test';
import assert from 'node:assert/strict';
import {visibleFrame,fitBrowser,sensorSize} from '../src/ui/viewport.mjs';
import {filePayload,subjectCrop,dayPhoto,photoTime} from '../src/ui/share.mjs';
import {actorAt,TYPES} from '../src/game/core.mjs';
import {project,VIEW} from '../src/render/doorcam.mjs';
import {performanceFor,burstInPit} from '../src/animation/performance.mjs';
import {reactionSound,spokenLine,repeatImpact} from '../src/audio/game-audio.mjs';

test('frame fits toolbars, safe offsets and desktop fallback without undoing user zoom',()=>{
 const win={innerWidth:402,innerHeight:874};
 assert.deepEqual(visibleFrame(win),[402,874,0,0]);
 win.visualViewport={width:402.2,height:627.8,offsetLeft:0,offsetTop:43.1,scale:1};
 assert.deepEqual(visibleFrame(win),[402,627,0,43]);
 win.visualViewport.scale=2;assert.equal(visibleFrame(win),null);
 assert.equal(visibleFrame({innerWidth:0,innerHeight:0}),null);
});
test('resize events are combined into a single frame even with browser bars moving',()=>{
 const v=Object.assign(new EventTarget(),{width:402,height:700,scale:1}),frames=[],changes=[];
 const win=Object.assign(new EventTarget(),{innerWidth:402,innerHeight:874,visualViewport:v,requestAnimationFrame:cb=>frames.push(cb)});
 fitBrowser(win,{style:{setProperty:(k,s)=>changes.push([k,s])}});
 assert.equal(changes.length,4);
 for(let i=0;i<40;i++){v.height-=2;v.dispatchEvent(new Event('resize'));v.dispatchEvent(new Event('scroll'))}
 assert.equal(frames.length,1);frames.shift()();assert.deepEqual(changes[5],['--view-h','620px']);
 win.dispatchEvent(new Event('pageshow'));frames.shift()();assert.equal(changes.length,8);
 Object.assign(win,{innerWidth:874,innerHeight:402});Object.assign(v,{width:874,height:352});
 win.dispatchEvent(new Event('orientationchange'));frames.shift()();
 assert.deepEqual(changes.slice(-4,-2).map(x=>x[1]),['874px','352px']);
});
test('camera and overlays use the same fit. Near parcel remains framed over a wide aspect range',()=>{
 for(const zoom of [false,true])for(let h=240;h<=1440;h+=40)for(let w=280;w<=3440;w+=40){
  const side=sensorSize(w,h,zoom);
  const {x,y}=project(VIEW.package,zoom);
  assert.ok(Math.abs(x-.5)*side<w/2&&Math.abs(y-.5)*side<h*.39);
  assert.equal(sensorSize(w,h,zoom,true),Math.max(w,h));
 }
});
test('one photo per burst, last real box survives missed visitors and pit-only outcomes',()=>{
 const captures=[],photo=dayPhoto((_,a,p,age)=>{captures.push(age);return a.id});
 const a=actorAt('sprinter',3),ink=performanceFor(a,{kit:0,take:2}),pit=performanceFor(a,{kit:4,take:0});
 photo.start(ink);for(const age of [.12,.419,.45,.53,1])photo.afterFrame(null,a,ink,age,false,null,false,'朝');
 photo.start(pit);photo.afterFrame(null,a,pit,2,false,null,false,'昼');
 assert.equal(photo.take().period,'朝');assert.deepEqual(captures,[.45]);
 assert.equal(photo.take(),null);
 photo.start(pit);assert.equal(photo.take(),null);
 photo.start(ink);photo.afterFrame(null,a,ink,.52,false,null,false,'朝');
 const last=burstInPit(pit,3,1.4);
 photo.start(last);assert.ok(photoTime(last)>2.6);
 photo.afterFrame(null,a,last,2.56,false,null,false,'夜');assert.equal(captures.length,2);
 photo.afterFrame(null,a,last,2.7,false,null,false,'夜');
 assert.deepEqual(photo.take(),{image:'sprinter',kit:3,period:'夜'});
 photo.start(ink);photo.afterFrame(null,a,ink,.45,false,null,false,'朝');
 photo.clear();assert.equal(photo.take(),null);
});
test('capture failure never revives an older image or interrupts play',()=>{
 let fail=false;const photo=dayPhoto(()=>{if(fail)throw Error('canvas');return 'first'});
 for(fail of [false,true]){photo.start({kit:0});photo.afterFrame(null,{}, {kit:0},.5)}
 assert.equal(photo.take(),null);
});
test('each cast, camera mode and kit produces finite crop coordinates within the rendered frame',()=>{
 for(const [id,d] of Object.entries(TYPES))for(const t of [d.grab+.1,d.dur-.55])for(const kit of [0,1,2,3]){
  const a=actorAt(id,t),plan=performanceFor(a,{kit,take:4});
  for(const zoom of [false,true])for(const reduced of [true,false]){
   const c=subjectCrop(a,plan,photoTime(plan),zoom,{scale:1.25,dx:-.06,dy:.11},reduced);
   assert.ok(c.x>=0&&c.y>=0&&c.size>0&&c.x+c.size<=1.00001&&c.y+c.size<=1.00001);
  }
 }
});
test('image sharing prefers a file with text, then just the file, then manual save',()=>{
 const file={name:'result.jpg'},nav={share(){},canShare:()=>true};
 assert.deepEqual(filePayload(nav,file,'Day 1'),{files:[file],text:'Day 1'});
 nav.canShare=p=>!p.text;assert.deepEqual(filePayload(nav,file,'Day 1'),{files:[file]});
 nav.canShare=()=>{throw Error()};assert.equal(filePayload(nav,file,'Day 1'),null);
 assert.equal(filePayload({},file,''),null);
});
test('different takes use real reaction cues, a second shock and rate-aligned jaw animation',()=>{
 const a=actorAt('scout',3),p=performanceFor(a,{kit:3,take:8});
 const log=[],sound={play:(name,options)=>log.push({name,...options})};
 reactionSound(sound,p,{},a.id);repeatImpact(sound,p,{},true);spokenLine(sound,p,{},a.id,.4);
 assert.deepEqual(log.map(o=>o.name),['wet','reaction-m3','wet','reaction-m2','say-m08']);
 assert.equal(log.at(-1).offset,.4*p.rate);
 assert.ok(p.delay>1.2&&p.duration>p.delay+p.mouth.length*.05/p.rate);
 const pit=performanceFor(a,{kit:4,take:11}),hit=burstInPit(pit,3,.8);
 assert.ok(hit.delay>.8+1.2);
 assert.equal(burstInPit({...pit,said:true},0,2).delay,pit.delay);
});
test('the bilingual logo appears on the home and thumbnail, and the optional film is off the main load path',async()=>{
 const {readFile}=await import('node:fs/promises');
 const get=path=>readFile(new URL('../'+path,import.meta.url));
 const [home,logo,thumb,movie,screen]=await Promise.all(['index.html','assets/art/wordmark.svg','assets/art/share-frame.jpg','review/reactions.mp4','review/reactions.html'].map(get));
 assert.match(String(home),/og:title" content="置き配トラップ〜Porch Pirate Trap〜"/);
 assert.match(String(home),/twitter:image.*share-frame\.jpg/);
 assert.match(String(logo),/Porch Pirate Trap/);assert.match(String(logo),/viewBox="0 0 580 390"/);
 assert.ok(thumb.length>10000);assert.equal(thumb.readUInt16BE(0),0xffd8);
 assert.doesNotMatch(String(home),/reactions\.mp4/);
 assert.match(String(screen),/reactions\.mp4/);assert.equal(movie.toString('ascii',4,8),'ftyp');
 assert.ok(movie.includes('avc1')&&movie.includes('mp4a'));
});
