import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {renderPage,buildPages} from '../tools/pages.mjs';

const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const old='https://chameleonjp-lab.github.io/porch_pirate/';
const next='https://chameleonjp.com/porch_pirate/';
test('use one public game, including in metadata served to old bookmarks',()=>{
 for(const base of [old,next]){
  for(const configured of [base,base.slice(0,-1),base.replace('https:','http:')]){
   const output=renderPage(html,configured);
   assert.ok(!output.includes(old));
   if(base===next)assert.equal(output,html);
   else{
    assert.match(output,/location\.replace\(target.href\)/);
    assert.ok(output.includes("new URL('"+next+"')"));
    assert.ok(output.includes('content="0;url='+next+'"'));
    assert.doesNotMatch(output,/src\/main\.mjs|localStorage|indexedDB/);
   }
   assert.ok(output.includes('rel="canonical" href="'+next+'"'));
   assert.ok(output.includes('"og:url" content="'+next+'"'));
   for(const key of ['og:image','og:image:secure_url','twitter:image']){
    assert.ok(output.includes('"'+key+'" content="'+next+'assets/art/share-frame.jpg?v=2"'));
   }
  }
 }
});
test('reject unrelated deployment targets and incomplete metadata',()=>{
 for(const base of [undefined,'',next+'other/',next+'?a',next+'#x','https://chameleonjp.com.example/porch_pirate/','https://chameleonjp.com/']){
  assert.throws(()=>renderPage(html,base));
 }
 assert.throws(()=>renderPage(html.replace(next,'./'),next));
});
test('the public game and its guide have no preview route',async()=>{
 const app=await readFile(new URL('../src/app.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(html+app,/\.\/review\//);
 assert.doesNotMatch(app,/今だ！|自宅の外まで待つ|dataset\.(perfect|edge)/);
 assert.match(app,/L\.cleanup/);
 assert.equal((await import('../src/i18n/ja.mjs')).default.cleanup,'清掃費');
});

test('the public title, accessible artwork, rules, game data and social preview agree without running the game',async()=>{
 const {languages}=await import('../src/i18n/index.mjs');
 const title='置き配トラップ〜Porch Pirate Trap〜';
 const logo=await readFile(new URL('../assets/art/wordmark.svg',import.meta.url),'utf8');
 assert.ok(logo.includes('<title>'+title+'</title>'));
 for(const base of [old,next]){
  const page=renderPage(html,base);
  const data=JSON.parse(page.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1]);
  assert.equal(data['@type'],'VideoGame');assert.equal(data.name,title);
  assert.equal(data.url,next);assert.equal(data.image,next+'assets/art/share-frame.jpg?v=2');
  assert.deepEqual(data.inLanguage,languages.map(([code])=>code));
  if(base===next){
   assert.ok(page.includes('alt="'+title+'"'));
   assert.ok(page.includes(languages[0][2].overview));
  }
  for(const piece of ['<title>'+title+'</title>',
    'name="description" content="'+data.description+'"', 'property="og:title" content="'+title+'"',
    'name="twitter:title" content="'+title+'"'])assert.ok(page.includes(piece),piece);
  assert.doesNotMatch(page,/<script[^>]+src="https?:|<link[^>]+rel="preload"[^>]+share-frame/);
 }
});

test('both deployment packages exclude the private viewer, its controls and recordings',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'porch-package-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const [name,url] of [['game',next],['redirect',old]]){
  const output=pathToFileURL(join(dir,name)+'/');
  await buildPages(url,output);
  assert.deepEqual((await readdir(output)).sort(),['assets','index.html','src','styles','vendor']);
  assert.equal(await readFile(new URL('index.html',output),'utf8'),renderPage(html,url));
  const files=await readdir(output,{recursive:true});
  for(const path of files){
   assert.doesNotMatch(path,/(^|\/)(review|preview|tests|tools|docs)(\/|$)|\.(mp4|mov|webm|zip|csv)$/i);
   if(!/^(index\.html|(?:src|styles)\/.*\.(?:m?js|css))$/.test(path))continue;
   const text=await readFile(new URL(path,output),'utf8');
   assert.doesNotMatch(text,/\.chatgpt\.site|\/(?:review|preview)\/|reviewTake|pauseReview|stepReview|\breview\b|data-preview|#pair\b/i,path);
  }
 }
});
