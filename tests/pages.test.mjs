import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {renderPage} from '../tools/pages.mjs';

const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const old='https://chameleonjp-lab.github.io/porch_pirate/';
const next='https://chameleonjp.com/porch_pirate/';
test('publish the correct static URL and image before and after migration',()=>{
 for(const base of [old,next]){
  for(const configured of [base,base.slice(0,-1),base.replace('https:','http:')]){
   const output=renderPage(html,configured);
   assert.equal(output.split(base).length,6);
   assert.ok(output.includes('rel="canonical" href="'+base+'"'));
   assert.ok(output.includes('"og:url" content="'+base+'"'));
   for(const key of ['og:image','og:image:secure_url','twitter:image']){
    assert.ok(output.includes('"'+key+'" content="'+base+'assets/art/share-frame.jpg"'));
   }
   assert.equal(output.replaceAll(base,old),html);
  }
 }
});
test('reject unrelated deployment targets and incomplete metadata',()=>{
 for(const base of [undefined,'',next+'other/',next+'?a',next+'#x','https://chameleonjp.com.example/porch_pirate/','https://chameleonjp.com/']){
  assert.throws(()=>renderPage(html,base));
 }
 assert.throws(()=>renderPage(html.replace(old,'./'),next));
});
