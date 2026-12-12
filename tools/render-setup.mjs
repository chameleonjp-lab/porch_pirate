// Build-only scene adapter for Node. No browser or network required.
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
globalThis.self=globalThis;
globalThis.createImageBitmap=async b=>loadImage(Buffer.from(await b.arrayBuffer()));
export const art=new URL('../assets/art/',import.meta.url);
const images=new Map();
for(const file of ['coachwork','tail','sunny','coast','alpine','maple','mesa','snow','orleans','evening','night','rain'])images.set(new URL(file+'.webp',art).href,await loadImage(fileURLToPath(new URL(file+'.webp',art))));
globalThis.Image=class {
 constructor(){
  const c=createCanvas(1,1);
  Object.defineProperty(c,'src',{set(url){
   const img=images.get(url);
   c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0);queueMicrotask(()=>c.onload());
  }});
  return c;
 }
};
GLTFLoader.prototype.loadAsync=async function(url){
 const data=await readFile(new URL(url));
 return this.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
};
globalThis.document={createElement:()=>{const c=createCanvas(128,128);c.style={};c.setAttribute=()=>{};return c}};
globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};
Object.defineProperty(globalThis,'performance',{value:{now:()=>0}});
globalThis.matchMedia=()=>({matches:false});
