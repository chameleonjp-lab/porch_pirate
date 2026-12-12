// Render the home and share frames with the same rig, skin, camera,
// environment, box and ink as play. Build only. Requires @napi-rs/canvas.
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {art} from './render-setup.mjs';
import {makeScene} from '../src/render/scene.mjs';
import {performanceFor} from '../src/animation/performance.mjs';
import {actorAt,daySpec,outcome,LOCATIONS} from '../src/game/core.mjs';
import {impactContext} from '../src/game/play-rules.mjs';
import {samplePose} from '../src/animation/pickup.mjs';
import {createColorPop} from '../src/render/color-pop.mjs';
const layers=[],root={clientWidth:1200,clientHeight:1200,append:c=>layers.push(c)};
const scene=makeScene(root);

const pop=createColorPop(root);
const W=1200;
const image=createCanvas(W,W),g=image.getContext('2d');
async function frame(id,t,kind,age,zoom=true,paint='#39e6ff',fx=0,level=3,route=2,location=0){
 scene.setup({...daySpec(1),events:[],location,weather:'sunny'});if(!await scene.ready)throw new Error('scene setup failed');
 const a={...actorAt(id,t),route},plan=kind?performanceFor(a,{kit:0},0,kind):null;
 const at=samplePose(a).parcel.center;
 const result=outcome(a,0,{...impactContext(a,0,{actors:[id],delay:0},t,daySpec(1),0,plan),level,seed:5});
 if(paint&&kind)scene.splash(t,paint,0,result,at,{level,visual:0});
 scene.frame([a],t,0,0,{plan,actTime:age,zoom,visual:age*1000,level});
 pop.clear();if(fx>0){pop.draw(result.spray,fx,zoom,paint)}
 for(const c of [layers[0],layers[1],layers[3],layers[2],layers[4]])g.drawImage(c,0,0,W,W);
 return image;
}

// Refresh new locations independently, without disturbing shared artwork.
const additional=process.argv.includes('--new-porches');
if(!additional){
// The frame immediately after the splash when the eyes, hand and logo are clear.
await frame('sprinter',2.95,'shout',.54,true,'#39e6ff',.54,1,3);
await writeFile(new URL('camera-frame.webp',art),image.toBuffer('image/webp',94));
const card=createCanvas(1200,630),ctx=card.getContext('2d');
ctx.fillStyle='#061324';ctx.fillRect(0,0,1200,630);
ctx.drawImage(image,248,-103,1210,1210);
const fade=ctx.createLinearGradient(240,0,744,0);
fade.addColorStop(0,'#061324');fade.addColorStop(.52,'#061324c7');fade.addColorStop(1,'#06132400');
ctx.fillStyle=fade;ctx.fillRect(232,0,520,630);
const title=await loadImage(fileURLToPath(new URL('wordmark.svg',art)));
ctx.drawImage(title,29,98,625,420);
await writeFile(new URL('share-frame.jpg',art),card.toBuffer('image/jpeg',94));

}
for(let location=additional?4:1;location<LOCATIONS.length;location++){
 await frame('sprinter',2.95,'shout',.54,true,'#39e6ff',.54,1,3,location);
 await writeFile(new URL('cover-'+location+'.webp',art),image.toBuffer('image/webp',90));
}
