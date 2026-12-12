import {scripts} from '../src/audio/story-lines.mjs';
import {companionReply} from '../src/audio/partner.mjs';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const trap=['インク','色の粉','爆竹','2段インク暴発','落とし穴','悪魔','愛の手','呼んでみた','終わったね','ずっと一緒'];
const rows=[['話者','場面','きっかけ','候補番号','日本語の吹き出し']];
function add(who,scene,when,list){
 assert.ok(list.every(Boolean));assert.equal(list.length,10);assert.equal(new Set(list).size,10);
 list.forEach((t,i)=>rows.push([who,scene,when,i+1,t]));
}
const names={
 bikeOrder:['警官','呼んでみた','停止を求める'],arrest:['警官','終わったね','逮捕を告げる'],
 protest:['犯人','白バイ・パトカー','一人で抗議'],pairProtest:['犯人','白バイ・パトカー','二人組で抗議'],
 ride:['犯人','ずっと一緒','車で逃げる'],chase:['犯人','ずっと一緒','車を追いかける'],backseat:['犯人','ずっと一緒','後席に気づく'],foot:['犯人','ずっと一緒','徒歩で逃げる'],
 driverRide:['運転手','ずっと一緒','仲間を車に呼ぶ'],driverSeated:['運転手','ずっと一緒','車内で仲間を起こす'],driverChase:['運転手','ずっと一緒','仲間を置いて逃げる'],driverEject:['運転手','ずっと一緒','仲間を降ろして逃げる'],driverBack:['運転手','ずっと一緒','後部座席に気づく'],
 glove:['犯人','愛の手','パンチ後'],bugs:['犯人','悪魔','虫が飛び出す'],
 motor:['犯人','バイク・大型バイク','被害を嘆く'],kick:['犯人','キックボード','被害を嘆く'],pitRide:['犯人','乗り物と落とし穴','穴からの声'],
 remount:['犯人','ずっと一緒','乗り直す'],abandon:['犯人','ずっと一緒','乗り物を残す']
};
for(const [key,desc] of Object.entries(names))add(...desc,scripts[key]);
for(const [id,title] of [['rider','バイク'],['cruiser','大型バイク'],['scooter','キックボード']]){
 trap.forEach((name,k)=>add('犯人',title,name,scripts[id+k]));
}
trap.forEach((name,k)=>add('相棒','二人組',name,Array.from({length:10},(_,answer)=>companionReply({kit:k,answer,delay:5},[.45,.45,.45,1,.6,.8,1.4,2.4,3,1][k]))));
assert.equal(rows.length,601);
assert.equal(new Set(rows.slice(1).map(row=>row.at(-1))).size,600);
await writeFile(new URL('../docs/qa/REACTIONS-30-LINES.csv',import.meta.url),'\ufeff'+rows.map(row=>row.map(a=>'"'+String(a).replaceAll('"','""')+'"').join(',')).join('\n')+'\n');
console.log('Lines:',rows.length-1,'Unique across groups:',new Set(rows.slice(1).map(row=>row.at(-1))).size);
