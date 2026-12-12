import test from 'node:test';
import assert from 'node:assert/strict';
import {languages,L,initialLanguage,setLanguage,localize,locale,fmt,resultLabel,periodLabel,keepUnits} from '../src/i18n/index.mjs';
import {KITS,LABEL,LOCATIONS,periods,actorAt,kitIds} from '../src/game/core.mjs';
import {DEVIL,DEVIL_RANK,DEVIL_TITLE} from '../src/game/devil.mjs';
import {caption,performanceFor} from '../src/animation/performance.mjs';
import {shareMessage} from '../src/ui/share.mjs';
import {progressStore} from '../src/save/progress.mjs';
import {readings} from '../src/audio/dialogue.mjs';

const ja=languages[0][2];
test('all 15 languages cover every string and preserve placeholders and order',()=>{
 assert.equal(new Set(languages.map(row=>row[0])).size,15);
 assert.deepEqual(ja.parts,Object.values(LABEL));
 assert.deepEqual(ja.locations,LOCATIONS);
 assert.deepEqual(ja.periods,periods);
 for(const k of kitIds)assert.equal(ja.kits[k],KITS[k].name);
 assert.equal(ja.devilTitle,DEVIL_TITLE);
 const fields=s=>s.match(/\{\w+\}/g)?.sort()??[];
 for(const [lang,,pack] of languages){
  assert.deepEqual(Object.keys(pack).sort(),Object.keys(ja).sort(),lang);
  for(const [key,original] of Object.entries(ja)){
   assert.equal(Array.isArray(pack[key]),Array.isArray(original),lang+' '+key);
   const values=[].concat(pack[key]),template=[].concat(original);
   assert.equal(values.length,template.length,lang+' '+key);
   values.forEach((v,i)=>{
    assert.ok(typeof v==='string'&&v.trim(),lang+' '+key);
    assert.deepEqual(fields(v),fields(template[i]),lang+' '+key);
   });
  }
 }
 for(const [key,[text]] of Object.entries(readings))assert.equal(ja.lines[+key.slice(1)],text);
});
test('explicit links, saved language and fallback are independent of the game record',()=>{
 const record='porch-paint-trap:v1',data=new Map([[record,'[6,12,12000,4000,1,0,0]'],['chameleonjp_lab_language','en']]);
 const win={location:new URL('https://example.test/game/?lang=zh-TW&src=lab#home'),localStorage:{
  getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)
 },history:{replaceState:(_,title,url)=>{win.location=url}}};
 assert.equal(initialLanguage(win),'zh-Hant');
 win.location.searchParams.set('lang','unknown');
 assert.equal(initialLanguage(win),'en');
 setLanguage('de',win);
 assert.equal(win.location.searchParams.get('lang'),'de');
 assert.equal(win.location.hash,'#home');
 assert.equal(win.location.searchParams.get('src'),'lab');
 win.location.search='';
 assert.equal(initialLanguage(win),'de');
 assert.equal(data.get(record),'[6,12,12000,4000,1,0,0]');
 assert.equal(data.get('chameleonjp_lab_language'),'en');
 Object.defineProperty(win,'localStorage',{get(){throw Error('disabled')}});
 assert.equal(initialLanguage(win),'ja');
 assert.equal(setLanguage('ko',win),true);
 assert.equal(setLanguage('__proto__',win),false);
 assert.equal(locale,'ko');
 setLanguage('ja');
});
test('captions, score events, share text and storage errors switch with the locale',()=>{
 const store=progressStore(()=>{throw Error('disabled')});store.read();
 const actor=actorAt('sprinter',3.5);
 for(const [code,,pack] of languages){
  setLanguage(code);
  assert.equal(L,pack);
  assert.equal(periodLabel('夜'),L.periods[2]);
  assert.equal(resultLabel('落とし穴 ＋ インク'),L.kits[4]+' ＋ '+L.kits[0]);
  assert.equal(resultLabel('絶好のタイミング！'),L.events[7]);
  assert.equal(store.warning,L.warnings[3]);
  for(let take=0;take<20;take++){
   const plan=performanceFor(actor,{kit:0,take});
   assert.equal(caption(plan,plan.delay+.01),L.lines[take]);
  }
  const photo={day:12,score:'-10,000',rank:DEVIL_RANK,kit:DEVIL,period:'朝'};
  const {body}=shareMessage('https://example.test/game/',photo);
  for(const text of [L.devilTitle,L.periods[0],L.kits[DEVIL],'-10,000','-SS'])assert.ok(body.includes(text),code+' '+text);
  assert.ok(!body.includes('undefined'));
  assert.equal(fmt(L.day,{n:12}).includes('12'),true);
 }
 setLanguage('ja');
});
test('keep prices, ranges, levels and date numbers on one line',()=>{
 assert.equal(keepUnits('Day 11 · Lv 4 · 100 000 pt · 5.5 m'),'Day 11 · Lv 4 · 100 000 pt · 5.5 m');
});
test('local day names and adjacent units stay together without altering other words',()=>{
 for(const day of ['Día','Dia','Jour','Tag','Giorno','Hari','Ngày','День','день']){
  assert.equal(keepUnits(day+' 12'),day+' 12');
 }
 assert.equal(keepUnits('第 12 天 · ур. 4 · − 10 000 pt'),'第 12 天 · ур. 4 · − 10 000 pt');
 assert.equal(keepUnits('holiday 12'),'holiday 12');
});

test('Other games opens the new Lab with only the selected language',()=>{
 const lab={href:'https://chameleonjp.com/chameleonjp_lab/'};
 const label={dataset:{label:'otherGames'}},title={setAttribute(){},querySelector:()=>({})};
 const doc={documentElement:{},getElementById:id=>id==='otherGames'?lab:title,
  querySelectorAll:sel=>sel==='[data-label]'?[label]:[]};
 try{
  for(const [code,,pack] of languages){
   setLanguage(code);localize(doc);
   assert.equal(label.textContent,pack.otherGames);
   assert.equal(lab.href,'https://chameleonjp.com/chameleonjp_lab/?lang='+code);
  }
 }finally{setLanguage('ja')}
});

test('the guide stores descriptions only for the four ordinary boxes and the pit',async()=>{
 const {dialogueFor}=await import('../src/i18n/dialogue.mjs');
 const secrets=kitIds.filter(id=>KITS[id].secret);
 assert.deepEqual(secrets,[5,6,7,8,9]);
 for(const id of secrets)assert.equal(KITS[id].style,undefined);
 for(const [code,,pack] of languages){
  const {info}=dialogueFor(code);
  assert.equal(info.length,5,code);
  assert.ok(info.every(line=>line.trim()),code);
  for(const id of secrets)assert.equal(info[id],undefined);
  if(code==='es')assert.equal(pack.kits[7],'Hice una llamada');
 }
});
