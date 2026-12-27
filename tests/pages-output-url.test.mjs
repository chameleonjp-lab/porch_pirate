import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPages, outputDirectory } from '../tools/pages.mjs';

test('output directory owns a URL snapshot separate from caller mutation', () => {
 const original=new URL('file:///fixture/stage/');
 const directory=outputDirectory(original);
 assert.notEqual(directory,original);
 assert.equal(directory.href,original.href);
 original.pathname='/elsewhere/';
 assert.equal(new URL('index.html',directory).href,'file:///fixture/stage/index.html');
});

test('directory URL accepts encoded literal punctuation, not URL queries or fragments', () => {
 assert.equal(outputDirectory(new URL('file:///fixture/a%3Fb%23c/')).href,'file:///fixture/a%3Fb%23c/');
});

test('listed malformed or ambiguous output URLs reject before reading source or staging', async () => {
 const invalid=[
  'file:///fixture/stage/', new URL('file:///fixture/stage'), new URL('https://example.invalid/'),
  new URL('file://remote.invalid/stage/'), new URL('file:///fixture/stage/?x=1'),
  new URL('file:///fixture/stage/?'), new URL('file:///fixture/stage/#x'), new URL('file:///fixture/stage/#'),
  new URL('file:///fixture/a%2Fb/'), new URL('file:///fixture/a%5Cb/'), new URL('file:///fixture/a%00b/')
 ];
 for(const output of invalid){
  await assert.rejects(buildPages('unused',output), {name:'TypeError',message:'Output must be a file directory URL ending in /'});
 }
});
