import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,order,fromJSON,paintColor,KITS,PIT} from '../src/game/core.mjs';
import {colors,COLOR_COST,chooseColor,fluorescent} from '../src/game/palette.mjs';
import {pack,readableSave} from '../src/save/save-format.mjs';
import {progressStore} from '../src/save/progress.mjs';

test('each new shade costs 6,000 once and works for ink, powder and double ink',()=>{
 const base={...initial(),cash:42000};
 assert.equal(COLOR_COST,6000);
 assert.equal(colors.length,8);
 assert.equal(new Set(colors.slice(1).map(c=>c.hex)).size,7);
 let game=base;
 for(let id=1;id<=7;id++){
  assert.equal(chooseColor(game,id),game);
  const short={...game,cash:5999};
  assert.equal(order(short,'color',id),short);
  game=order(game,'color',id);
  assert.equal(game.cash,42000-6000*id);
  assert.equal(game.paint,id);
  assert.equal(order(game,'color',id),game);
  assert.equal(fluorescent(colors[id].hex),id<=5);
  for(const kit of [0,1,3]){
   assert.equal(paintColor(game,kit),colors[id].hex);
   assert.equal(paintColor(chooseColor(game,0),kit),KITS[kit].color);
  }
  for(const kit of [2,PIT])assert.equal(paintColor(game,kit),paintColor(base,kit));
 }
 assert.equal(game.colorMask,127);
 assert.deepEqual(chooseColor(game,1),{...game,paint:1});
 for(const id of [-1,0,'1',1.1,8,33,NaN])assert.equal(order(base,'color',id),base);
});
test('all shade combinations and equipped colours round-trip with legacy scores',()=>{
 const old='[4,16,80000,5010,17279,531]';
 const data=fromJSON(old);
 assert.equal(pack(data),old);
 for(let colorMask=0;colorMask<128;colorMask++)for(let paint=0;paint<8;paint++){
  if(paint&&!(colorMask&(1<<(paint-1))))continue;
  const d={...data,colorMask,paint};
  assert.deepEqual(fromJSON(pack(d)),d);
 }
});
test('bad purchases cannot wipe an existing record or equip an unowned shade',()=>{
 for(const tail of [[0,0],[128,0],[2,1],[1,8],[1,-1],[1,1.1],[1],[1,1,-1],[1,1,0,0]]){
  let a=[5,2,8000,1,0,...tail];
  assert.equal(readableSave(a),false);
  let storage={getItem:()=>JSON.stringify(a),setItem:()=>assert.fail('overwriting unreadable save')};
  let store=progressStore(()=>storage);
  store.read();store.update(d=>({...d,sound:false}));
 }
});
test('a second open tab cannot charge for an already purchased shade',()=>{
 let raw='[4,2,12000,400,3]',writes=0;
 const storage={getItem:()=>raw,setItem:(_,s)=>{raw=s;writes++}};
 const tabs=[progressStore(()=>storage),progressStore(()=>storage)];
 for(const t of tabs)t.read();
 for(const t of tabs)t.update(game=>order(game,'color',7));
 assert.equal(raw,'[5,2,6000,400,3,64,7]');
 assert.equal(writes,1);
});
