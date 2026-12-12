import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';

const repo = new URL('../',import.meta.url);
const base = new URL('https://chameleonjp-lab.github.io/porch_pirate/');
const read = path => readFile(new URL(path,repo),'utf8');

// Resolve with the same project subdirectory as GitHub Pages. File checks
// run locally and never depend on a running server or public deployment.
async function resolveFile(page,reference) {
  const url = new URL(reference,new URL(page,base));
  const context = page+' → '+reference;
  assert.equal(url.origin,base.origin,context);
  assert.ok(url.pathname.startsWith(base.pathname),context);
  const path = url.pathname.slice(base.pathname.length);
  const target = url.pathname.endsWith('/') ? path+'index.html' : path;
  assert.ok((await stat(new URL(target,repo))).isFile(),context);
  return target;
}

test('all game and review pages stay inside the project and link to real files',async()=>{
  const reviews = (await readdir(new URL('review/',repo))).filter(file=>file.endsWith('.html'));
  const pages = ['index.html',...reviews.map(file=>'review/'+file)];
  for(const page of pages) {
    const html = await read(page);
    for(const [,tag,ref] of html.matchAll(/<(\w+)\b[^>]*?\s(?:href|src)=["']([^"']+)["']/g)) {
      if(tag==='link' && ref==='https://chameleonjp.com/porch_pirate/')continue;
      if(ref.startsWith('#') || (tag==='a' && ref.startsWith('https://')))continue;
      await resolveFile(page,ref);
    }
    for(const [,ref] of html.matchAll(/\bfrom\s*['"](\.\.?\/[^'"]+\.m?js)['"]/g))await resolveFile(page,ref);
  }
  const app = await read('src/app.mjs');
  for(const [,ref] of app.matchAll(/\.href='(\.\/review\/[^']+)'/g))await resolveFile('index.html',ref);
  for(const cover of ['camera-frame','cover-1','cover-2','cover-3'])await resolveFile('index.html','./assets/art/'+cover+'.webp');
});

test('runtime module graph and assets resolve without accessing tools or tests',async()=>{
  const html = await read('index.html');
  const entry = html.match(/<script type="module" src="([^"]+)"/)[1];
  const pending = new Set([await resolveFile('index.html',entry),'review/scenes.mjs']);
  for(const file of pending) {
    assert.match(file,/^(src|vendor|review)\//);
    const code = await read(file);
    for(const [,ref] of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.\.?\/[^'"]+\.m?js)['"]/g)) {
      pending.add(await resolveFile(file,ref));
    }
    for(const [,ref] of code.matchAll(/new URL\(['"](\.\.?\/[^'"]+)['"]\s*,\s*import\.meta\.url\)/g)) {
      await resolveFile(file,ref);
    }
    for(const [,ref] of code.matchAll(/new URL\(['"](\.\.?\/[^'"]+\/)['"]\s*\+/g)) {
      const url = new URL(ref,new URL(file,base));
      assert.ok(url.href.startsWith(base.href+'assets/'),file);
      assert.ok((await stat(new URL(url.pathname.slice(base.pathname.length),repo))).isDirectory(),file);
    }
  }
  for(const file of ['src/app.mjs','src/render/scene.mjs','src/audio/game-audio.mjs','src/ui/share.mjs','vendor/three/three.module.min.js']) {
    assert.ok(pending.has(file),file);
  }
});
