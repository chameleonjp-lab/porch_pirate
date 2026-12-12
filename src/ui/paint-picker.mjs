import {colors,COLOR_COST,hasColor} from '../game/palette.mjs';

function tag(name,cls,text=''){
 const e=document.createElement(name);e.className=cls;e.textContent=text;return e;
}
function dot(hex){
 const item=tag('i','pigment');item.style.background=hex;
 item.setAttribute('aria-hidden','true');return item;
}
export function colorShopLink(open){
 const b=tag('button','colorShop'),row=tag('span','pigments');
 for(const c of colors.slice(1))row.append(dot(c.hex));
 b.append(tag('span','','インクと粉の色'),row);
 b.addEventListener('click',open);return b;
}

// Fixed sample on a two-tone surface: even black and white have contrast.
// This swatch has no effect on the gameplay random stream.
function drawSample(canvas,hex){
 const g=canvas.getContext('2d');if(!g)return;
 g.clearRect(0,0,288,144);
 g.fillStyle=hex;g.strokeStyle=hex;
 g.save();g.translate(124,72);g.rotate(-.23);
 g.lineCap='round';
 for(let i=0;i<43;i++){
  const a=i*2.4,x=Math.cos(a),y=Math.sin(a);
  const len=42+27*Math.sin(i*1.42),width=1.5+4*Math.abs(Math.cos(i*.6));
  g.lineWidth=width;g.beginPath();g.moveTo(25*x,19*y);g.lineTo(len*x*1.42,len*y*.81);g.stroke();
  g.beginPath();g.ellipse((len+16)*x*1.5,(len+16)*y*.83,width*.7,width*.55,a,0,Math.PI*2);g.fill();
 }
 g.beginPath();g.ellipse(0,0,60,40,0,0,Math.PI*2);g.fill();
 g.strokeStyle='#ffffff99';g.lineWidth=4;g.beginPath();g.ellipse(-9,-5,41,23,0,3.55,4.48);g.stroke();
 g.restore();
 for(let i=0;i<63;i++){
  const x=185+Math.sin(2.4*i)*i*1.15,y=72+Math.cos(2.4*i)*i,r=12+i%19;
  const powder=g.createRadialGradient(x,y,0,x,y,r);
  powder.addColorStop(0,hex+'91');powder.addColorStop(1,hex+'00');
  g.fillStyle=powder;g.fillRect(x-r,y-r,r*2,r*2);
 }
}
export function colorPicker(data,shop,base,apply,back){
 const choices=tag('div','paintChoices'),sample=tag('div','paintSample');
 const label=tag('div',''),name=tag('strong',''),status=tag('span','');
 const canvas=tag('canvas','');canvas.width=288;canvas.height=144;canvas.setAttribute('aria-hidden','true');
 label.append(name,status);sample.append(label,canvas);
 sample.setAttribute('aria-live','polite');
 const rows=[],money=n=>n.toLocaleString('ja-JP')+' pt';
 const action=tag('button','primary paintConfirm');
 let selected=data.paint;
 function preview(id){
  selected=id;
  const c=colors[id],own=hasColor(data.colorMask,id),active=data.paint===id;
  name.textContent=c.name;
  status.textContent=active?'使用中':own?'無料で切り替え':money(COLOR_COST);
  drawSample(canvas,c.hex??base);
  for(const [key,b] of rows)b.setAttribute('aria-pressed',String(key===id));
  action.disabled=active||!own&&data.cash<COLOR_COST;
  action.textContent=active?'この色を使用中':own?'この色を使う':
   data.cash<COLOR_COST?'あと '+money(COLOR_COST-data.cash)+' 必要':money(COLOR_COST)+' で購入して使う';
 }
 for(const [i,c] of colors.entries()){
  const own=hasColor(data.colorMask,i);
  if(!own&&!shop)continue;
  const b=tag('button','paintChoice');
  const note=i===data.paint?'使用中':i===0?'無料':own?'購入済み':money(COLOR_COST);
  b.dataset.color=String(i);b.dataset.active=String(i===data.paint);
  b.setAttribute('aria-label',c.name+'　'+note);
  b.append(dot(c.hex??base),tag('span','',c.name.replace('蛍光','')),tag('small','',note));
  b.addEventListener('click',()=>preview(i));rows.push([i,b]);choices.append(b);
 }
 preview(data.paint);
 action.addEventListener('click',()=>{if(!action.disabled)apply(selected,!hasColor(data.colorMask,selected))});
 const body=[sample,choices,tag('p','paintHelp','インク・色の粉・2段インクで共通です。初期色に戻すと、中身ごとの元の色になります。')];
 if(shop)body.unshift(tag('p','points','所持ポイント　'+money(data.cash)));
 return {body,actions:[action,back],focus:rows.find(([i])=>i===data.paint)[1]};
}
