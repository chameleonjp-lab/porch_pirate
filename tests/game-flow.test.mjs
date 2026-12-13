import test from 'node:test';
import {readFileSync} from 'node:fs';
import {daySpec,preciseAim,fromJSON} from '../src/game/core.mjs';
import assert from 'node:assert/strict';

class E extends EventTarget {
 constructor(k){super();this.tag=k;this.style={};this.dataset={};this.hidden=false;this.open=false;this.clientWidth=402;this.clientHeight=700;this.value=0;this.disabled=false;this.textContent='';this.children=[];this.attr={};}
 setAttribute(k,v){this.attr[k]=String(v);}
 prepend(...children){this.children.unshift(...children);}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=[...children];}
 querySelector(k){return this.children.find(x=>x.tag===k);}
 focus(){doc.activeElement=this;}
 showModal(){this.open=true;}
 close(){this.open=false;}
 click(){if(!this.disabled)this.dispatchEvent(new Event('click'));}
 remove(){}
 getContext(){return null;}
 getBoundingClientRect(){return {width:402,height:700};}
}
let stamp=0,seq=1;
const frames=new Map(),ids=new Map(),writes=[];
const get=id=>{if(!ids.has(id))ids.set(id,new E(id));return ids.get(id);};
const doc=new EventTarget();
Object.assign(doc,{hidden:false,body:{classList:{toggle(){}}},getElementById:get,createElement:k=>new E(k)});
get('scene').ownerDocument=doc;
doc.defaultView={navigator:{}};
doc.querySelector=()=>null;
const checkReportActions=()=>{
 const actions=get('dialogActions').children.filter(e=>e.tag==='button');
 assert.deepEqual(actions.map(b=>b.textContent),['次の日の準備へ','ガレージでLvアップ','結果をシェア']);
 assert.equal(actions[2].disabled,false);
 const panel=get('dialogBody').children.find(e=>e.className==='share-result');
 assert.deepEqual(panel.children.map(e=>e.tag),['img']);
};
globalThis.document=doc;globalThis.window=new EventTarget();
Object.defineProperty(globalThis,'performance',{value:{now:()=>stamp},configurable:true});
globalThis.matchMedia=()=>({matches:false});
globalThis.requestAnimationFrame=fn=>{const i=seq++;frames.set(i,fn);return i;};
globalThis.cancelAnimationFrame=i=>frames.delete(i);
let raw=JSON.stringify({v:3,day:10,cash:36795,owned:[0,3],pit:true,load:4,sound:false,best:9876});
globalThis.localStorage={getItem:()=>raw,setItem:(_,v)=>{raw=v;writes.push(fromJSON(v))}};
// Exercise actual DOM event callbacks and real model clock, with no GPU/network.
const {mountGame}=await import('../src/app.mjs');
const visits=[],effects=[];
let currentActor;
const scene={setup(day){visits.push(day)},frame(actors){currentActor=actors[0]},splash(t,color,slot,report){effects.push(report)}};
let displayChanged,starts=0;
const endings=[];
mountGame((root,notify)=>{displayChanged=notify;return scene},()=>{starts++},{preload(){},play(args){endings.push(args.day);args.finish()}});
const step=(seconds,until=()=>false)=>{
 for(let i=0;i<Math.round(seconds*60);i++){
  stamp+=1000/60;
  const q=[...frames.values()];frames.clear();
  for(const fn of q)fn(stamp);
  if(until())return true;
 }
 return false;
};
const modalButton=text=>get('dialogActions').children.find(x=>x.textContent===text);
const choose=(id,value)=>{get(id).value=String(value);get(id).dispatchEvent(new Event('change'));};

test('actual game: one double for the crew, visibility pauses timer, no extra awards on reopen',()=>{
 assert.equal(starts,0);
 choose('kit',3);get('begin').click();get('begin').click();
 assert.equal(starts,1,'a second tap during play is ignored');
 // Let the first two actors go, then hit the crew in the van.
 assert.ok(step(35,()=>get('visit').textContent==='夜'));
 assert.ok(step(8,()=>!get('trigger').disabled));
 get('trigger').click();
 assert.equal(get('trigger').textContent,'発動！');
 step(.42);
 assert.equal(get('trigger').disabled,true);
 get('trigger').click();
 assert.equal(get('trigger').textContent,'発動！');
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));step(3);
 assert.equal(get('dialog').open,true);
 assert.ok(modalButton('監視に戻る'));
 doc.hidden=false;modalButton('監視に戻る').click();
 step(.20);
 assert.equal(get('trigger').textContent,'発動！');
 assert.ok(step(7,()=>!get('recapNote').hidden));
 assert.match(get('recapNote').textContent,/pt/);
 assert.equal(writes.length,0);
 // Remaining events time out. Progress awards once and preserves old best.
 assert.ok(step(60,()=>get('dialogTitle').textContent==='監視レポート'));
 assert.equal(writes.length,1);
 assert.equal(starts,1,'visitors, pause, resume and reporting do not start a new day');
 checkReportActions();
 assert.equal(writes[0].day,11);
 assert.equal(writes[0].best,9876);
 step(6);assert.equal(writes.length,1);
 modalButton('次の日の準備へ').click();
 assert.match(get('begin').textContent,/Day\s11/);
});
test('a hit at pickup holds the signal and locks controls for the whole performance, including a pause',()=>{
 choose('kit',0);get('begin').click();
 assert.ok(step(9,()=>!get('trigger').disabled));
 get('trigger').click();
 step(.64);
 const signal=get('signalText').textContent;
 assert.equal(get('trigger').disabled,true);assert.equal(get('reaction').hidden,false);
 step(1.26);assert.equal(get('signalText').textContent,signal);
 const line=get('reaction').textContent;
 assert.ok(line.length>=1);
 get('controls').click();step(6);
 assert.equal(get('dialog').open,true);assert.equal(get('reaction').hidden,true);
 modalButton('監視に戻る').click();step(.24);
 assert.equal(get('reaction').textContent,line);assert.equal(get('signalText').textContent,signal);
 assert.ok(get('recapNote').hidden);
 step(.61);assert.equal(get('signalText').textContent,signal);
 assert.ok(step(4,()=>!get('recapNote').hidden));
 assert.equal(get('reaction').hidden,true);
 assert.ok(step(3,()=>get('signalText').textContent!==signal));
});
test('pit allows a follow-up once after landing, is used for the day, and resets on the next day',()=>{
 const before=starts;
 get('controls').click();modalButton('この日を最初から').click();
 assert.equal(starts,before+1);
 assert.ok(step(14,()=>!get('pit').hidden&&!get('pit').disabled));
 get('pit').click();
 assert.ok(get('pit').hidden&&get('trigger').disabled);
 const landed=+get('score').textContent.replaceAll(',','');
 step(.35);assert.equal(get('trigger').disabled,true);
 assert.ok(step(.95,()=>!get('trigger').disabled));
 assert.match(get('trigger').textContent,/450/);
 get('trigger').click();
 const after=+get('score').textContent.replaceAll(',','');
 const box=effects.at(-1);
 const extra=box.parts.filter(p=>p.key!=='timing').reduce((sum,p)=>sum+p.value,0);
 assert.equal(after,Math.max(0,landed+450+extra));
 get('trigger').click();assert.equal(+get('score').textContent.replaceAll(',',''),after);
 assert.ok(get('trigger').disabled);
 assert.ok(step(10,()=>!get('recapNote').hidden));
 assert.match(get('recapNote').textContent,/落とし穴 ＋ インク/);
 const points=get('score').textContent;
 assert.ok(step(16,()=>get('visit').textContent==='昼'&&!get('trigger').disabled));
 assert.ok(get('pit').hidden);get('pit').click();assert.equal(get('score').textContent,points);
 assert.ok(step(45,()=>get('dialogTitle').textContent==='監視レポート'&&get('dialog').open));
 assert.equal(writes.at(-1).day,12);
 modalButton('次の日の準備へ').click();get('begin').click();
 assert.equal(get('visit').textContent,'朝');assert.equal(get('pit').hidden,false);
});
test('only owned options are visible and only the garage sells upgrades',()=>{
 get('controls').click();modalButton('ホームへ').click();
 const before=writes.at(-1);
 assert.deepEqual(get('kit').children.map(c=>c.textContent),['インク','2段インク暴発']);
 choose('kit',1);
 assert.equal(get('dialog').open,false);
 assert.equal(writes.at(-1),before);
 get('openShop').click();
 assert.equal(get('dialogTitle').textContent,'ガレージ');
 assert.equal(get('kit').value,'0');
 const buttons=()=>get('dialogBody').children.flatMap(g=>g.children.flatMap(r=>r.children)).filter(b=>b.tag==='button');
 const buy=buttons().find(b=>b.attr['aria-label']?.startsWith('色の粉'));
 assert.equal(buy.disabled,false);
 buy.click();
 assert.equal(writes.at(-1).cash,before.cash-1250);assert.equal(get('kit').value,'1');
 assert.deepEqual(writes.at(-1).owned,[0,1,3]);
 assert.deepEqual(get('kit').children.map(c=>c.textContent),['インク','色の粉','2段インク暴発']);
 buy.click();assert.equal(writes.at(-1).cash,before.cash-1250);
 buttons().find(b=>b.attr['aria-label']?.startsWith('装備 Lv 4')).click();
 assert.equal(writes.at(-1).cash,before.cash-1250-11000);
 assert.equal(writes.at(-1).load,5);assert.equal(get('paintLevel').textContent,'装備 Lv 5');
 assert.equal(before.bestV2,writes.at(-1).bestV2);
 modalButton('閉じる').click();assert.equal(get('dialog').open,false);
});

test('20 complete days: all scheduled visits, 7 porches, skipped shots, bursts, repeated taps, pause and fast forward',()=>{
 raw=JSON.stringify({...writes.at(-1),day:1});
 writes.push(fromJSON(raw));window.dispatchEvent(new Event('storage'));
 let rounds=0,seen=new Set(),locations=new Set(),weather=new Set();
 for(let k=0;k<20;k++){
  const before=writes.at(-1),day=before.day;
  const porch=daySpec(day).location;
  const cover='assets/art/'+(porch?'cover-'+porch:'camera-frame')+'.webp';
  assert.equal(get('coverArt').style.backgroundImage,'url(./'+cover+')');
  const image=readFileSync(new URL('../'+cover,import.meta.url));
  assert.equal(image.toString('ascii',8,12),'WEBP',cover);
  choose('kit',[3,0,1][k%3]);get('begin').click();
  if(k%2===0){get('controls').click();modalButton('早送り 2×').click();modalButton('監視に戻る').click()}
  for(let i=0;i<3;i++){
   const period=['朝','昼','夜'][i];
   assert.ok(step(24,()=>get('visit').textContent===period&&!get('trigger').disabled),day+' '+period);
   const visit=visits.at(-1);
   assert.equal(visit.period,period);assert.equal(visit.location,daySpec(day).location);
   seen.add(visit.actors[0]);locations.add(visit.location);weather.add(visit.weather);rounds++;
   const count=effects.length;
   if(i===0&&(k%3===0||visit.actors[0]==='scooter')){
    assert.ok(step(8,()=>!get('pit').disabled));
    get('pit').click();assert.ok(step(1,()=>!get('trigger').disabled));
    const score=get('score').textContent;
    window.dispatchEvent(new Event('pagehide'));step(5);
    get('trigger').click();assert.equal(get('score').textContent,score);
    modalButton('監視に戻る').click();
    if(k%2===0){
     for(let j=0;j<12;j++)get('trigger').click();
     assert.equal(effects.length,count+2);
    }else{
     step(5.4);assert.ok(get('trigger').disabled);
     get('trigger').click();assert.equal(effects.length,count+1);
    }
   }else if(i!==1||k%2){
    const label=get('trigger').textContent;
    assert.ok(step(12,()=>preciseAim(currentActor)),visit.actors[0]);
    assert.equal(get('trigger').textContent,label);
    assert.equal(get('trigger').dataset.perfect,undefined);
    assert.equal(get('trigger').dataset.edge,undefined);
    assert.doesNotMatch(label+get('hint').textContent,/今だ|×|チャンス|圏外寸前/);
    for(let j=0;j<8;j++)get('trigger').click();
    assert.equal(effects.length,count+1);
    assert.ok(effects.at(-1).bonuses.some(b=>b.x===1.32));
   }
  }
  assert.ok(step(35,()=>get('dialog').open&&get('dialogTitle').textContent==='監視レポート'));
  const entries=get('dialogBody').children.filter(e=>e.tag==='details');
  assert.equal(entries.length,3);
  const total=entries.reduce((sum,row)=>sum+Number(row.children[0].textContent.split('／ ')[1].replace(/[^0-9]/g,'')),0);
  assert.equal(writes.at(-1).cash,before.cash+total);
  assert.equal(writes.at(-1).bestV2,Math.max(before.bestV2,total));
  assert.equal(writes.at(-1).day,day+1);
  modalButton('次の日の準備へ').click();
 }
 assert.equal(rounds,60);assert.equal(seen.size,11);assert.equal(locations.size,7);assert.equal(weather.size,4);
});

test('an old load completion cannot enable play after a newer scene fails',async()=>{
 let done;
 scene.ready=new Promise(resolve=>{done=resolve});
 get('begin').click();get('controls').click();modalButton('ホームへ').click();
 assert.ok(get('begin').disabled);
 scene.ready=Promise.resolve(false);
 raw=JSON.stringify({...writes.at(-1),day:99});window.dispatchEvent(new Event('storage'));
 await Promise.resolve();done(true);await Promise.resolve();
 assert.match(get('begin').textContent,/再読み込み/);
 scene.ready=Promise.resolve(true);
 raw=JSON.stringify({...writes.at(-1),day:100});window.dispatchEvent(new Event('storage'));await Promise.resolve();
 assert.equal(get('begin').disabled,false);assert.match(get('begin').textContent,/Day\s100/);
});

test('idle clock stops on home, page hide and report, then resumes only once',()=>{
 assert.equal(frames.size,0);get('begin').click();assert.equal(frames.size,1);
 step(1);window.dispatchEvent(new Event('pagehide'));step(1);
 assert.equal(frames.size,0);assert.ok(get('dialog').open);
 modalButton('監視に戻る').click();assert.equal(frames.size,1);
 step(70,()=>get('dialog').open);assert.equal(get('dialogTitle').textContent,'監視レポート');
 assert.equal(frames.size,0);
});

async function prepareRecoveryTest(){
 if(get('dialog').open)modalButton('次の日の準備へ').click();
 raw=JSON.stringify({v:3,day:4,owned:[0],pit:true,sound:false});
 window.dispatchEvent(new Event('storage'));await Promise.resolve();
 assert.ok(!get('begin').disabled);
}

test('3D loss freezes the pit bonus until the player resumes after recovery',async()=>{
 await prepareRecoveryTest();
 get('begin').click();
 assert.ok(step(10,()=>!get('pit').disabled));
 get('pit').click();
 assert.ok(step(2,()=>!get('trigger').disabled));
 const count=effects.length;
 displayChanged(false);
 assert.equal(get('dialog').open,true);
 assert.equal(frames.size,0);
 assert.ok(modalButton('監視に戻る').disabled);
 assert.ok(modalButton('この日を最初から').disabled);
 get('dialog').dispatchEvent(new Event('cancel',{cancelable:true}));
 get('trigger').click();step(12);
 assert.equal(effects.length,count);
 assert.equal(frames.size,0);
 displayChanged(true);step(12);
 assert.ok(get('dialog').open);
 assert.equal(frames.size,0);
 modalButton('監視に戻る').click();
 assert.equal(frames.size,1);
 get('trigger').click();get('trigger').click();
 assert.equal(effects.length,count+1);
 get('controls').click();modalButton('ホームへ').click();await Promise.resolve();
});

test('3D loss during pause or loading blocks play until the display recovers',async()=>{
 await prepareRecoveryTest();
 get('begin').click();step(1);get('controls').click();
 displayChanged(false);displayChanged(false);
 assert.ok(modalButton('監視に戻る').disabled);
 modalButton('ホームへ').click();await Promise.resolve();
 assert.match(get('begin').textContent,/再読み込み/);
 assert.equal(frames.size,0);
 displayChanged(true);await Promise.resolve();
 assert.match(get('begin').textContent,/Day\s4/);
 get('begin').click();step(1);
 get('controls').click();displayChanged(false);displayChanged(true);
 assert.ok(get('dialog').open);assert.equal(frames.size,0);
 modalButton('監視に戻る').click();assert.equal(frames.size,1);
 get('controls').click();modalButton('ホームへ').click();await Promise.resolve();
});

test('Escape opens the pause menu without letting the same keystroke cancel it',async()=>{
 await prepareRecoveryTest();
 globalThis.HTMLElement=E;
 get('begin').click();
 const key=Object.assign(new Event('keydown',{cancelable:true}),{code:'Escape'});
 window.dispatchEvent(key);
 if(!key.defaultPrevented&&get('dialog').open)get('dialog').dispatchEvent(new Event('cancel',{cancelable:true}));
 assert.ok(get('dialog').open);assert.equal(frames.size,0);
 get('dialog').dispatchEvent(new Event('cancel',{cancelable:true}));
 assert.ok(!get('dialog').open);assert.equal(frames.size,1);
 get('controls').click();modalButton('ホームへ').click();
});

test('display loss on the report keeps the result and never repeats the daily award',async()=>{
 await prepareRecoveryTest();
 const before=writes.length;
 get('begin').click();
 assert.ok(step(75,()=>get('dialog').open));
 assert.equal(get('dialogTitle').textContent,'監視レポート');
 assert.equal(doc.activeElement,get('dialogTitle'));
 assert.equal(writes.length,before+1);
 displayChanged(false);displayChanged(true);step(5);
 assert.ok(get('dialog').open);
 assert.equal(get('dialogTitle').textContent,'監視レポート');
 assert.equal(doc.activeElement,get('dialogTitle'));
 assert.equal(writes.length,before+1);
 modalButton('次の日の準備へ').click();await Promise.resolve();
 assert.match(get('begin').textContent,/Day\s5/);
});

function checkEarnings(earned,balance){
 const rows=get('dialogBody').children.filter(e=>e.className==='detail');
 const value=label=>rows.find(r=>r.children[0].textContent===label).children[1];
 assert.equal(value('獲得ポイント').textContent,earned);
 assert.equal(value('獲得ポイント').className,'plus');
 assert.equal(value('所持ポイント').textContent,balance);
}

test('Day 11 unlock, purchase, direct and pit releases share one negative score and one reward',async()=>{
 raw=JSON.stringify({v:3,day:11,owned:[0],pit:true,cash:110900,bestV2:7481,sound:false});
 window.dispatchEvent(new Event('storage'));await Promise.resolve();
 const shopDevil=()=>get('dialogBody').children.flatMap(x=>x.children)
  .flatMap(x=>x.children??[]).find(x=>x.attr?.['aria-label']?.startsWith('悪魔'));
 get('openShop').click();assert.equal(shopDevil().disabled,true);
 modalButton('閉じる').click();get('begin').click();
 assert.ok(step(75,()=>get('dialog').open));
 assert.match(get('dialogBody').children[0].textContent,/Day\s11 クリア/);
 modalButton('ガレージでLvアップ').click();await Promise.resolve();
 assert.equal(shopDevil().disabled,false);
 shopDevil().click();await Promise.resolve();
 assert.equal(fromJSON(raw).cash,10900);assert.equal(get('kit').value,'5');
 modalButton('閉じる').click();get('begin').click();
 const before=writes.length;
 assert.ok(step(12,()=>!get('trigger').disabled));get('trigger').click();
 assert.equal(get('score').textContent,'-10,000');
 step(1.25);get('controls').click();step(2);modalButton('監視に戻る').click();
 assert.ok(step(9,()=>!get('recapNote').hidden));
 assert.ok(step(19,()=>!get('pit').disabled));get('pit').click();
 assert.ok(step(2,()=>!get('trigger').disabled));
 assert.equal(get('trigger').textContent,'悪魔 発動');
 get('trigger').click();step(.7);
 assert.equal(get('score').textContent,'-10,000');
 assert.ok(step(9,()=>!get('recapNote').hidden));
 assert.match(get('recapNote').textContent,/具現化した悪意.*-10,000/);
 assert.ok(step(52,()=>get('dialog').open));
 assert.match(get('dialogTitle').textContent,/具現化した悪意/);
 checkReportActions();
 assert.equal(get('dialogBody').children[0].children[0].textContent,'-SS');
 assert.equal(get('dialogBody').children[0].children[2].textContent,'-10,000 pt');
 assert.equal(fromJSON(raw).cash,20900);assert.equal(fromJSON(raw).bestV2,7481);
 checkEarnings('+10,000 pt','20,900 pt');
 assert.equal(modalButton('ガレージでLvアップ').className,'canLevelUp','use the balance after the reward');
 assert.equal(fromJSON(raw).day,13);
 assert.equal(writes.length,before+1);
 modalButton('次の日の準備へ').click();await Promise.resolve();
 assert.equal(get('kit').value,'5');get('begin').click();
 assert.ok(step(75,()=>get('dialog').open));
 assert.equal(get('dialogTitle').textContent,'監視レポート');
 assert.equal(fromJSON(raw).cash,20900);
});

test('a different day restored while paused cancels restart without counting another play',async()=>{
 await prepareRecoveryTest();
 get('begin').click();step(1);get('controls').click();
 const before=starts,restored='[4,2,8900,333,64]';
 raw=restored;window.dispatchEvent(new Event('storage'));
 modalButton('この日を最初から').click();await Promise.resolve();
 assert.equal(get('dialog').open,false);
 assert.equal(get('start').hidden,false);
 assert.match(get('begin').textContent,/Day\s2/);
 assert.equal(raw,restored);assert.equal(starts,before);
});

async function auditHome(record){
 if(get('dialog').open)modalButton('次の日の準備へ')?.click();
 if(get('start').hidden){
  if(!get('dialog').open)get('controls').click();
  modalButton('ホームへ').click();
 }
 raw=JSON.stringify({v:3,day:12,cash:11700,owned:[0,5],sound:false,...record});
 window.dispatchEvent(new Event('storage'));await Promise.resolve();
 assert.equal(get('begin').disabled,false);
}

test('a same-day restore cannot earn a reward for a Devil the restored player never owned',async()=>{
 await auditHome();
 choose('kit',5);get('begin').click();
 assert.ok(step(18,()=>!get('trigger').disabled));
 get('trigger').click();assert.equal(get('score').textContent,'-10,000');
 const restored=raw='[4,12,11700,344,64]';
 window.dispatchEvent(new Event('storage'));
 assert.ok(step(80,()=>get('dialog').open));
 assert.equal(raw,restored);
 assert.ok(get('dialogBody').children.some(e=>e.textContent.includes('復元')));
});

test('restarting cannot keep equipment removed by a same-day restore',async()=>{
 await auditHome();choose('kit',5);get('begin').click();
 get('controls').click();
 const before=starts;
 raw='[4,12,11700,0,64]';window.dispatchEvent(new Event('storage'));
 modalButton('この日を最初から').click();await Promise.resolve();
 assert.equal(starts,before);
 assert.equal(get('start').hidden,false);
 assert.equal(get('kit').value,'0');
});

test('sound change synchronizes equipment even if a replacement save has the same balance and day',async()=>{
 await auditHome();choose('kit',5);
 raw='[4,12,11700,0,0]';
 get('sound').click();await Promise.resolve();
 assert.equal(get('kit').value,'0');
 assert.deepEqual(get('kit').children.map(e=>e.value),[0]);
 get('begin').click();
 assert.ok(step(18,()=>!get('trigger').disabled));
 const before=effects.length;get('trigger').click();
 assert.equal(effects.length,before+1);
});

test('stale purchase button cannot spend a different restored day’s balance before storage notification',async()=>{
 await auditHome();
 get('openShop').click();
 const item=get('dialogBody').children.flatMap(g=>g.children.flatMap(r=>r.children))
  .find(b=>b.attr['aria-label']?.startsWith('色の粉'));
 const restored=raw='[4,2,8900,333,64]';
 item.click();
 modalButton('閉じる').click();
 assert.equal(raw,restored);
});

test('a color confirmation is bound to the balance shown when the picker opened',async()=>{
 await auditHome();
 get('openShop').click();
 get('dialogBody').children.find(e=>e.className==='colorShop').click();
 const choices=get('dialogBody').children.find(e=>e.className==='paintChoices');
 choices.children[1].click();
 const restored=raw='[4,2,8900,333,64]';
 get('dialogActions').children[0].click();
 modalButton('閉じる').click();
 assert.equal(raw,restored);
});

test('zoom and the pause menu describe the same lens without promising a fixed 2x magnification',async()=>{
 await auditHome({zoom:true});
 get('begin').click();get('controls').click();
 assert.equal(get('zoom').textContent,modalButton('ズーム').textContent);
 modalButton('ホームへ').click();await Promise.resolve();
});

test('report highlights only affordable level increases and never buys on entry',async()=>{
 for(const [load,antenna,cash,levels] of [
  [1,0,3199,'通信 Lv 2'],[1,0,3200,'装備 Lv 2 · 通信 Lv 2'],
  [1,4,3199,''],[1,4,3200,'装備 Lv 2'],[8,4,32999,''],[8,4,33000,'装備 Lv 9'],
  [9,0,1299,''],[9,0,1300,'通信 Lv 2'],
  [9,1,2399,''],[9,1,2400,'通信 Lv 3'],
  [9,2,4199,''],[9,2,4200,'通信 Lv 4'],
  [9,3,6599,''],[9,3,6600,'通信 Lv 5'],
  [9,4,100000,'']
 ]){
  await auditHome({day:1,owned:[0],load,antenna,cash});
  get('begin').click();
  assert.ok(step(75,()=>get('dialog').open));
  const garage=modalButton('ガレージでLvアップ');
  const saved=raw;
  assert.equal(fromJSON(saved).cash,cash);
  assert.equal(garage.className,levels?'canLevelUp':'');
  assert.equal(garage.attr['aria-description'],levels);
  garage.click();await Promise.resolve();
  assert.equal(get('dialogTitle').textContent,'ガレージ');
  assert.equal(raw,saved);
  modalButton('閉じる').click();
 }
});

test('garage shows and charges each range price once in all languages, then stops at Lv 5',async()=>{
 const {languages,setLanguage,keepUnits,n,fmt}=await import('../src/i18n/index.mjs');
 try{
  for(const [code,,pack] of languages){
   setLanguage(code);
   let cash=14500;
   await auditHome({day:1,owned:[0],cash});
   get('openShop').click();
   const offer=()=>get('dialogBody').children.find(g=>g.children[0]?.textContent===pack.range)
    .children[1].children[1];
   for(const [i,cost] of [1300,2400,4200,6600].entries()){
    const buy=offer(),price=n(cost)+' pt',level=fmt(pack.antenna,{n:i+1});
    assert.equal(buy.textContent,keepUnits(price),code);
    assert.equal(buy.attr['aria-label'],level+' → '+(i+2)+'　'+price,code);
    assert.equal(buy.disabled,false);
    const before=writes.length;
    buy.click();buy.click();await Promise.resolve();
    cash-=cost;
    const saved=fromJSON(raw);
    assert.equal(writes.length,before+1);
    assert.equal(saved.cash,cash);
    assert.equal(saved.antenna,i+1);
    assert.equal(saved.load,1);
   }
   assert.equal(cash,0);
   assert.equal(offer().textContent,keepUnits(pack.max));
   assert.equal(offer().disabled,true);
   modalButton(keepUnits(pack.close)).click();
  }
 }finally{setLanguage('ja')}
});

test('a report follows other tabs without repeating a payout or changing the score',async()=>{
 await auditHome({day:1,owned:[0],cash:3200});
 get('begin').click();
 assert.ok(step(75,()=>get('dialog').open));
 const garage=modalButton('ガレージでLvアップ'),before=writes.length,label=get('dialogEyebrow').textContent;
 assert.equal(garage.className,'canLevelUp');
 raw=JSON.stringify({v:3,day:2,load:2,cash:0,sound:false});
 window.dispatchEvent(new Event('storage'));
 assert.equal(garage.className,'');
 checkEarnings('+0 pt','0 pt');
 assert.equal(garage.attr['aria-description'],'');
 raw=JSON.stringify({v:3,day:3,load:2,cash:1300,bestV2:6187,sound:false});
 doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
 assert.equal(garage.className,'canLevelUp');
 assert.equal(garage.attr['aria-description'],'通信 Lv 2');
 checkEarnings('+0 pt','1,300 pt');
 const report=get('dialogBody').children;
 assert.equal(report.find(e=>e.children[0]?.textContent==='自己ベスト').children[1].textContent,'6,187 pt');
 assert.equal(report[2].textContent,'次の玄関は「山あいのロッジ」です。');
 assert.equal(writes.length,before);
 assert.equal(get('dialogEyebrow').textContent,label);
 modalButton('次の日の準備へ').click();
});

test('earning the missing point lights the frame without a trial purchase or save clone',async()=>{
 await auditHome({day:1,owned:[0],cash:1299});
 const before=writes.length;
 get('begin').click();
 assert.ok(step(15,()=>currentActor&&!get('trigger').disabled&&preciseAim(currentActor)));
 get('trigger').click();
 const clone=globalThis.structuredClone;
 try{
  globalThis.structuredClone=undefined;
  assert.ok(step(80,()=>get('dialog').open));
 }finally{globalThis.structuredClone=clone}
 const save=fromJSON(raw);
 assert.equal(writes.length,before+1);
 assert.equal(save.load,1);
 assert.equal(save.antenna,0);
 assert.ok(save.cash>=1300);
 assert.equal(modalButton('ガレージでLvアップ').className,'canLevelUp');
 modalButton('次の日の準備へ').click();
});

test('Day 1 report places the controls between the photo and the next porch, and cleanup last',async()=>{
 for(const fire of [true,false]){
  await auditHome({day:1,owned:[0],cash:0});
  get('begin').click();
  if(fire){
   for(const period of ['朝','昼','夜']){
    assert.ok(step(25,()=>get('visit').textContent===period&&!get('trigger').disabled));
    get('trigger').click();
   }
  }
  assert.ok(step(75,()=>get('dialog').open));
  checkReportActions();
  const body=get('dialogBody').children;
  assert.equal(body[0].className,'share-result');
  assert.equal(body[1],get('dialogActions'));
  assert.equal(body[2].textContent,'次の玄関は「海辺の家」です。');
  assert.equal(body.filter(e=>e.className==='cleanupBill').length,Number(fire));
  if(fire){
   const bill=body.at(-1);
   assert.equal(bill.className,'cleanupBill');
   assert.equal(bill.children[0].children[0].textContent,'今日の清掃費');
   assert.match(bill.children[0].children[1].textContent,/^−[\d,]+点$/);
   assert.match(bill.children.at(-1).textContent,/得点に反映済み/);
  }
  modalButton('次の日の準備へ').click();
 }
});

test('Love Tap shop, equip, pause and double dispatch preserve a single charge and payout',async()=>{
 await prepareRecoveryTest();
 raw=JSON.stringify({v:3,day:1,owned:[0],pit:true,cash:50000,sound:false});
 window.dispatchEvent(new Event('storage'));await Promise.resolve();
 get('openShop').click();
 const buy=get('dialogBody').children.flatMap(x=>x.children).flatMap(x=>x.children??[])
  .find(x=>x.attr?.['aria-label']==='愛の手　50,000 pt');
 assert.equal(buy.disabled,false);
 const before=writes.length;
 buy.click();buy.click();await Promise.resolve();
 assert.equal(get('kit').value,'6');assert.equal(fromJSON(raw).cash,0);
 assert.equal(writes.length,before+1);
 modalButton('閉じる').click();get('begin').click();
 assert.ok(step(10,()=>!get('trigger').disabled));
 assert.equal(get('trigger').textContent,'愛の手 発動');
 get('trigger').click();step(.58);get('controls').click();step(4);
 assert.equal(get('dialog').open,true);
 modalButton('監視に戻る').click();step(.48);
 assert.match(get('reaction').textContent,/ノックアウト/);
 assert.ok(step(10,()=>!get('recapNote').hidden));
 assert.ok(step(18,()=>!get('pit').disabled));get('pit').click();
 assert.ok(step(3,()=>!get('trigger').disabled));
 assert.equal(get('trigger').textContent,'愛の手 発動');
 get('trigger').click();get('trigger').click();
 assert.ok(step(8,()=>!get('recapNote').hidden));
 assert.match(get('recapNote').textContent,/落とし穴 ＋ 愛の手/);
 assert.ok(step(55,()=>get('dialog').open));
 const data=fromJSON(raw);
 assert.ok(data.cash>0);assert.equal(data.day,2);assert.deepEqual(data.owned,[0,6]);
 assert.equal(writes.length,before+2);
 modalButton('次の日の準備へ').click();await Promise.resolve();
 assert.equal(get('kit').value,'6');
});

test('garage reveals only the next special and a haunted day is credited exactly once',async()=>{
 await prepareRecoveryTest();
 raw=JSON.stringify({v:3,day:1,owned:[0],pit:true,cash:430000,sound:false});
 window.dispatchEvent(new Event('storage'));await Promise.resolve();
 get('openShop').click();
 const offer=name=>get('dialogBody').children.flatMap(x=>x.children).flatMap(x=>x.children??[])
  .find(x=>x.attr?.['aria-label']?.startsWith(name));
 for(const [i,name] of ['呼んでみた','終わったね','ずっと一緒'].entries()){
  if(i<2)assert.equal(offer('ずっと一緒'),undefined);
  if(i===0)assert.equal(offer('終わったね'),undefined);
  const buy=offer(name);assert.ok(buy&&!buy.disabled,name);
  buy.click();buy.click();await Promise.resolve();
  assert.equal(get('kit').value,String(7+i));
 }
 assert.equal(fromJSON(raw).cash,30000);
 modalButton('閉じる').click();get('begin').click();
 assert.ok(step(12,()=>!get('trigger').disabled));get('trigger').click();
 step(1.55);get('controls').click();step(7);modalButton('監視に戻る').click();
 assert.equal(get('score').textContent,'-20,000');
 assert.ok(step(80,()=>get('dialog').open));
 assert.match(get('dialogTitle').textContent,/人を呪わば穴2つ/);
 const seal=get('dialogBody').children[0];
 assert.equal(seal.dataset.ghost,'true');
 assert.equal(seal.children[0].textContent,'-SSS');
 assert.equal(seal.children[2].textContent,'-20,000 pt');
 assert.ok(get('dialogBody').children.every(e=>!e.textContent?.includes('固定')));
 const fold=get('dialogBody').children.find(e=>e.className==='share-result').children[0];
 assert.equal(fold.tag,'details');assert.ok(!fold.open);
 assert.equal(fold.children[0].textContent,'シェア画像を見る');
 assert.equal(fold.children[1].tag,'img');
 assert.equal(fromJSON(raw).cash,50000);assert.equal(fromJSON(raw).day,2);
 checkEarnings('+20,000 pt','50,000 pt');
});

test('a ghost after a pit announces the score without rules and pays once even on double tap',async()=>{
 await prepareRecoveryTest();
 raw=JSON.stringify({v:3,day:1,owned:[0,7,8,9],pit:true,cash:23000,sound:false});
 window.dispatchEvent(new Event('storage'));await Promise.resolve();
 choose('kit',9);get('begin').click();
 assert.ok(step(12,()=>!get('pit').disabled));get('pit').click();
 assert.ok(step(3,()=>!get('trigger').disabled));get('trigger').click();get('trigger').click();
 assert.match(get('announce').textContent,/20,000/);
 assert.doesNotMatch(get('announce').textContent,/450|固定/);
 assert.ok(step(80,()=>get('dialog').open));
 assert.equal(fromJSON(raw).cash,43000);assert.equal(fromJSON(raw).day,2);
});

test('a pit and ghost with a low balance preserve best score and enable the next day',async()=>{
 await prepareRecoveryTest();
 raw=JSON.stringify({v:3,day:1,cash:13000,owned:[0,7,8,9],pit:true,sound:false,bestV2:9777});
 window.dispatchEvent(new Event('storage'));await Promise.resolve();
 choose('kit',9);get('begin').click();
 assert.ok(step(13,()=>!get('pit').disabled));get('pit').click();
 assert.ok(step(4,()=>!get('trigger').disabled));get('trigger').click();get('trigger').click();
 const notice=get('announce').textContent;
 assert.equal(get('score').textContent,'-20,000');
 assert.ok(step(80,()=>get('dialog').open));
 const final=fromJSON(raw);
 assert.equal(final.cash,33000);assert.equal(final.bestV2,9777);assert.equal(final.day,2);
 assert.equal(get('dialogBody').children[0].dataset.ghost,'true');
 const before=endings.length;
 assert.equal(final.clearDay,-1);
 const prepare=modalButton('次の日の準備へ');
 prepare.click();prepare.click();await Promise.resolve();
 assert.equal(endings.length,before+1);assert.equal(endings.at(-1),1);
 assert.deepEqual(fromJSON(raw),{...final,clearDay:1});
 assert.equal(get('begin').disabled,false);
 assert.doesNotMatch(notice,/450/);assert.match(notice,/20,000/);
});

test('special reports keep the negative score and pay in full across the old one-billion boundary',async()=>{
 for(const [kit,score] of [[5,'-10,000 pt'],[9,'-20,000 pt']]){
  await auditHome({cash:999999999,bestV2:333,owned:[0,5,7,8,9]});
  choose('kit',kit);get('begin').click();
  assert.ok(step(18,()=>!get('trigger').disabled));get('trigger').click();
  assert.ok(step(80,()=>get('dialog').open));
  assert.equal(get('dialogBody').children[0].children[2].textContent,score);
  const reward=kit===5?10000:20000;
  checkEarnings(kit===5?'+10,000 pt':'+20,000 pt',kit===5?'1,000,009,999 pt':'1,000,019,999 pt');
  assert.ok(get('dialogBody').children.every(e=>!e.textContent.includes('所持上限')));
  const saved=fromJSON(raw);
  assert.equal(saved.cash,999999999+reward);assert.equal(saved.bestV2,333);
 }
 modalButton('次の日の準備へ').click();
});

test('rules open with three readable actions, with equipment details folded away',async()=>{
 await auditHome({owned:[0]});
 get('rules').click();
 const [steps,bonuses,...details]=get('dialogBody').children;
 assert.equal(bonuses.children[0].textContent,'発動ボーナス');
 assert.match(bonuses.children[3].textContent,/＋28\.8%.*固定得点/);
 assert.deepEqual(bonuses.children.slice(1,3).map(r=>r.children.map(c=>c.textContent)),
  [['電波の残りが10%未満','+12%'],['車のドアが閉じた後','+15%']]);
 assert.equal(steps.tag,'ol');
 assert.deepEqual(steps.children.map(e=>e.children[0].textContent),['玄関を見張る','箱を作動させる','結果を見る']);
 assert.ok(steps.children.every(e=>e.children[1].textContent.length<65));
 assert.match(steps.children[2].children[1].textContent,/清掃費/);
 assert.equal(doc.activeElement,get('dialogTitle'));
 assert.equal(details.length,3);
 assert.ok(details.every(e=>e.tag==='details'&&!e.open));
 assert.match(details[0].children[1].textContent,/ゲージ/);
 const regular=details[2].children.slice(1);
 assert.deepEqual(regular.map(item=>item.children[0].textContent),['インク','色の粉','爆竹','2段インク暴発']);
 for(const item of regular)assert.ok(item.children[1].textContent);
 modalButton('閉じる').click();
});

test('the displayed signal matches the tapped frame and the report itemizes matching bonuses',async()=>{
 await auditHome({day:10,owned:[0,2],antenna:3,decoy:2});
 choose('kit',2);get('begin').click();get('speed').click();
 assert.ok(step(10,()=>{
  if(get('trigger').disabled)return false;
  assert.equal(get('signal').value,currentActor.signal);
  assert.ok(get('signalText').textContent.startsWith(currentActor.signal+'%'));
  return currentActor.enclosed&&currentActor.signal<10;
 }));
 const count=effects.length;
 get('trigger').click();get('trigger').click();
 assert.equal(effects.length,count+1);
 const r=effects.at(-1);
 assert.equal(r.score,Math.round(r.base*1.15*1.12*1.12));
 assert.ok(step(70,()=>get('dialog').open));
 const rows=get('dialogBody').children.find(e=>e.tag==='details').children.slice(1);
 for(const [name,value] of [['電波の残りが10%未満','+12%'],['車のドアが閉じた後','+15%'],['特急配送ラベル','+12%']]){
  assert.deepEqual(rows.filter(row=>row.children[0]?.textContent===name).map(row=>row.children[1].textContent),[value]);
 }
 modalButton('次の日の準備へ').click();
});

test('all 15 languages omit secrets from rules and show only titles in price-sorted garage offers',async()=>{
 const {languages,setLanguage,keepUnits,n}=await import('../src/i18n/index.mjs');
 const {KITS}=await import('../src/game/core.mjs');
 const ids=[5,6,7,8,9],children=()=>get('dialogBody').children;
 try{
  for(const [code,,pack] of languages){
   setLanguage(code);
   await auditHome({day:12,owned:[0,1,2,3,...ids],cash:900000});
   get('rules').click();
   const items=children().at(-1).children.slice(1);
   assert.deepEqual(items.map(item=>item.children[0].textContent),pack.kits.slice(0,4),code);
   assert.ok(items.every(item=>item.children[1].textContent),code);
   modalButton(keepUnits(pack.close)).click();
   for(const id of ids){
    choose('kit',id);
    assert.equal(get('kit').value,String(id));
    assert.equal(get('paintLevel').textContent,'');
    assert.equal(get('paintLevel').hidden,true);
   }
   choose('kit',0);
   assert.equal(get('paintLevel').hidden,false);
   assert.ok(get('paintLevel').textContent);
   for(const state of [{day:1,owned:[0]},{day:12,owned:[0,7,8]},{day:12,owned:[0,...ids]}]){
    await auditHome({...state,cash:900000});
    get('openShop').click();
    const group=children().find(g=>g.children[0]?.textContent===pack.unlock);
    const offers=group.children.slice(1);
    assert.ok(offers[0].children[0].children.some(c=>c.tag==='small'&&c.textContent));
    const order=[0,1,2,4,3,6,5,7,...(state.day===1?[]:[8,9])];
    assert.deepEqual(offers.map(r=>r.children[0].textContent),order.map(id=>keepUnits(pack.kits[id])),code);
    assert.ok(offers[3].children[0].children.some(c=>c.tag==='small'&&c.textContent));
    for(const id of ids){
     const title=keepUnits(pack.kits[id]),offer=offers.find(r=>r.children[0].textContent===title);
     if(state.day===1&&id>=8){assert.equal(offer,undefined);continue}
     assert.ok(offer,code+'/'+id);
     const [name,buy]=offer.children;
     assert.equal(name.children.length,0,code+'/'+id);
     if(!state.owned.includes(id)){
      const price=n(KITS[id].price)+' pt';
      assert.equal(buy.attr['aria-label'],pack.kits[id]+'　'+price);
      assert.equal(buy.textContent,keepUnits(price));
      assert.equal(buy.disabled,state.day===1&&id===5);
     }else{
      assert.equal(buy.disabled,true);
      assert.equal(buy.textContent,keepUnits(pack.unlocked));
     }
    }
    modalButton(keepUnits(pack.close)).click();
   }
  }
 }finally{setLanguage('ja')}
});

test('price-sorted rows still buy the right item once and keep their position as new offers appear',async()=>{
 const {KITS,PIT,PIT_COST}=await import('../src/game/core.mjs');
 const {L,n}=await import('../src/i18n/index.mjs');
 const ids=[1,2,PIT,3,6,5,7,8,9];
 const price=id=>id===PIT?PIT_COST:KITS[id].price;
 let balance=ids.reduce((sum,id)=>sum+price(id),0);
 await auditHome({day:12,owned:[0],cash:balance});
 get('openShop').click();
 const rows=()=>get('dialogBody').children.find(g=>g.children[0]?.textContent===L.unlock).children.slice(1);
 for(const [i,id] of ids.entries()){
  const offers=rows();
  const [name,buy]=offers[i+1].children;
  assert.equal(name.textContent,L.kits[id]);
  assert.equal(buy.attr['aria-label'],L.kits[id]+'　'+n(price(id))+' pt');
  assert.equal(buy.disabled,false);
  buy.click();buy.click();await Promise.resolve();
  const save=fromJSON(raw);
  balance-=price(id);
  assert.equal(save.cash,balance);
  if(id===PIT)assert.equal(save.pit,true);
  else assert.equal(get('kit').value,String(id));
  const [same,owned]=rows()[i+1].children;
  assert.equal(same.textContent,L.kits[id]);
  assert.equal(owned.textContent,L.unlocked);
  assert.equal(owned.disabled,true);
 }
 assert.equal(balance,0);
 modalButton('閉じる').click();
});

test('no radio or false 1% while approaching, then show the exact pickup frame even at double speed',async()=>{
 await auditHome({day:4,owned:[0],antenna:0});
 get('begin').click();get('speed').click();
 assert.ok(step(3,()=>currentActor&&currentActor.distance>currentActor.limit));
 assert.ok(get('trigger').disabled);
 assert.equal(get('target').hidden,true);
 assert.equal(get('signal').value,0);
 assert.equal(get('signalText').textContent,'—');
 assert.ok(step(6,()=>!get('trigger').disabled));
 assert.equal(get('target').hidden,false);
 assert.equal(get('signal').value,currentActor.signal);
 assert.ok(get('signal').value>0);
 get('controls').click();modalButton('ホームへ').click();
});

test('return from browser history refreshes balance, available purchases and inventory without starting another play',async()=>{
 await auditHome({day:1,owned:[0],cash:4000});
 get('openShop').click();
 const before=starts;
 raw='[4,2,520,0,65]';
 window.dispatchEvent(new Event('pageshow'));await Promise.resolve();
 assert.equal(get('cash').textContent,'520 pt');
 assert.equal(get('kit').children.length,2);
 assert.match(get('dialogBody').children[0].textContent,/520/);
 assert.equal(starts,before);
 modalButton('閉じる').click();
});

test('the score and controls stay still between transitions, while the meter matches every frame',async()=>{
 await auditHome({day:1,owned:[0],cash:7400});
 const ids=['cash','score','trigger','visit','day','phaseBadge','hint'];
 let writes=0;
 for(const id of ids){
  const el=get(id);let text=el.textContent;
  Object.defineProperty(el,'textContent',{configurable:true,get:()=>text,set:value=>{writes++;text=value}});
 }
 try{
  get('begin').click();
  step(7,()=>{
   if(!currentActor)return false;
   assert.equal(get('signal').value,currentActor.signal);
   assert.equal(get('trigger').disabled,!currentActor.active);
   return false;
  });
  assert.ok(writes<=100,'stable HUD writes in 420 frames: '+writes);
 }finally{
  for(const id of ids){
   const el=get(id),v=el.textContent;
   delete el.textContent;el.textContent=v;
  }
 }
});

test('a successful storage retry clears the warning on the current report without a second credit',async()=>{
 await auditHome({day:12,cash:7600,owned:[0,5]});
 choose('kit',5);
 const write=localStorage.setItem;
 try{
  localStorage.setItem=()=>{throw Error('quota')};
  get('begin').click();
  assert.ok(step(18,()=>!get('trigger').disabled));get('trigger').click();
  assert.ok(step(75,()=>get('dialog').open));
  const visibleWarning=()=>get('dialogBody').children.some(e=>!e.hidden&&e.textContent.includes('端末に保存できませんでした'));
  assert.equal(visibleWarning(),true);
  assert.equal(fromJSON(raw).cash,7600);
  localStorage.setItem=write;
  const before=writes.length;
  for(let i=0;i<2;i++)window.dispatchEvent(new Event('pageshow'));
  assert.equal(writes.length,before+1);
  assert.equal(fromJSON(raw).cash,17600);
  checkEarnings('+10,000 pt','17,600 pt');
  assert.equal(visibleWarning(),false);
 }finally{
  localStorage.setItem=write;
  modalButton('次の日の準備へ')?.click();
 }
});

test('the report refreshes a changed balance and next porch, without paying twice or replacing today’s score',async()=>{
 await auditHome({day:1,cash:9000,owned:[0]});
 get('begin').click();
 assert.ok(step(75,()=>get('dialog').open));
 const before=writes.length,heading=get('dialogEyebrow').textContent;
 raw='[4,3,6800,1234,64]';
 window.dispatchEvent(new Event('pageshow'));
 checkEarnings('+0 pt','6,800 pt');
 assert.equal(get('dialogBody').children[2].textContent,'次の玄関は「山あいのロッジ」です。');
 assert.equal(get('dialogEyebrow').textContent,heading);
 assert.equal(writes.length,before);
 modalButton('次の日の準備へ').click();
});

test('background recovery removes the failed write notice with exactly one successful commit',async t=>{
 await auditHome({day:1,cash:9000,owned:[0]});
 const original=localStorage.setItem;
 let blocked=true;
 t.mock.method(localStorage,'setItem',(key,value)=>{
  if(blocked)throw Error('no space');
  original(key,value);
 });
 get('begin').click();
 const before=writes.length;
 assert.ok(step(75,()=>get('dialog').open));
 const notice=get('dialogBody').children.find(e=>e.textContent.includes('端末に保存できませんでした'));
 assert.ok(notice);assert.equal(writes.length,before);
 blocked=false;
 window.dispatchEvent(new Event('pagehide'));
 window.dispatchEvent(new Event('pageshow'));
 doc.dispatchEvent(new Event('visibilitychange'));
 assert.equal(writes.length,before+1);
 assert.equal(notice.hidden,true);
 assert.equal(fromJSON(raw).day,2);
 modalButton('次の日の準備へ').click();
});

test('hidden pages ignore queued starts, restart and resumption until visible',async()=>{
 await auditHome({day:4,owned:[0]});
 const before=starts;
 doc.hidden=true;get('begin').click();
 assert.equal(starts,before);
 doc.hidden=false;get('begin').click();step(1);
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
 modalButton('監視に戻る').click();
 modalButton('この日を最初から').click();
 assert.equal(frames.size,0);assert.equal(starts,before+1);
 doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
 modalButton('監視に戻る').click();assert.equal(frames.size,1);
 get('controls').click();modalButton('ホームへ').click();
});

test('no ending on selection, early return or three misses, then play once after leaving the garage',async()=>{
 await auditHome({owned:[0,7,8,9],cash:20000});
 const seen=endings.length;
 choose('kit',9);get('begin').click();get('controls').click();modalButton('ホームへ').click();
 await Promise.resolve();assert.equal(endings.length,seen);
 get('begin').click();assert.ok(step(85,()=>get('dialog').open));
 modalButton('次の日の準備へ').click();await Promise.resolve();
 assert.equal(endings.length,seen);assert.equal(fromJSON(raw).clearDay,undefined);
 const day=fromJSON(raw).day;
 for(let round=0;round<2;round++){
  choose('kit',9);get('begin').click();
  assert.ok(step(18,()=>!get('trigger').disabled));get('trigger').click();
  assert.ok(step(86,()=>get('dialog').open));
  const count=starts;
  modalButton('ガレージでLvアップ').click();
  assert.equal(endings.length,seen+round);
  modalButton('閉じる').click();await Promise.resolve();
  assert.equal(endings.length,seen+1);assert.equal(starts,count);
  assert.equal(fromJSON(raw).clearDay,day);assert.equal(fromJSON(raw).day,day+round+1);
 }
});

test('passer: a real firecracker, pause, double input, +1000 once in the report and in savings',async()=>{
 await auditHome({day:3,owned:[0,2],cash:12345,antenna:4,load:6});
 choose('kit',2);get('begin').click();
 assert.ok(step(12,()=>currentActor?.local>=6.84&&currentActor?.active));
 get('trigger').click();step(.24);
 assert.equal(get('counter').hidden,false);
 const before=effects.at(-1).score;
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));step(4);
 assert.equal(get('counter').hidden,true);
 doc.hidden=false;modalButton('監視に戻る').click();
 assert.equal(get('counter').disabled,false);
 step(1.56);get('counter').click();get('counter').click();get('trigger').click();
 assert.equal(get('counter').hidden,true);
 assert.ok(step(6,()=>!get('counterPaid').hidden));
 assert.equal(get('score').textContent,(before+1000).toLocaleString('ja'));
 assert.ok(step(15,()=>get('visit').textContent==='昼'));
 assert.equal(get('counter').hidden,true);
 assert.ok(step(64,()=>get('dialog').open));
 assert.equal(fromJSON(raw).cash,12345+before+1000);
 const items=get('dialogBody').children.filter(e=>e.tag==='details')[0];
 assert.equal(items.children.filter(e=>e.children[0]?.textContent==='通行人の反撃').length,1);
 modalButton('次の日の準備へ').click();
});
test('passer: a stale tap before the next visual frame and restart cannot award a bonus',async()=>{
 await auditHome({day:3,owned:[0,2],antenna:4});
 choose('kit',2);get('begin').click();
 assert.ok(step(12,()=>currentActor?.local>=6.84&&currentActor.active));
 get('trigger').click();step(.1);
 assert.equal(get('counter').hidden,false);
 stamp+=2100;get('counter').click();step(.1);
 assert.equal(get('counter').hidden,true);
 assert.ok(step(9,()=>!get('recapNote').hidden));
 assert.equal(get('score').textContent,effects.at(-1).score.toLocaleString('ja'));
 get('controls').click();modalButton('この日を最初から').click();step(.35);
 assert.equal(get('counter').disabled,true);
 assert.equal(get('score').textContent,'0');
 get('controls').click();modalButton('ホームへ').click();
});
