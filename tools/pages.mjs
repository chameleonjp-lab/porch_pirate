import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {sites,project} from '../src/ui/public-url.mjs';

export function renderPage(html,configured){
 // GitHub may report http while a certificate is being provisioned.
 const url=String(configured).replace(/^http:/,'https:').replace(/\/?$/,'/');
 if(!sites.some(site=>url===site+project))throw Error('Unexpected Pages URL: '+url);
 const original=sites[0]+project;
 if(html.split(original).length!==6)throw Error('Check canonical, Open Graph and X metadata');
 return html.replaceAll(original,url);
}

if(import.meta.main){
 const root=new URL('../',import.meta.url);
 const output=new URL('dist/',root);
 const html=renderPage(await readFile(new URL('index.html',root),'utf8'),process.argv[2]);
 // Only build in a fresh directory. Never include tests or development tools.
 await mkdir(output);
 for(const path of ['assets','src','styles','vendor','review']){
  await cp(new URL(path,root),new URL(path,output),{recursive:true});
 }
 await writeFile(new URL('index.html',output),html);
}
