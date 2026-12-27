import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {gameURL} from '../src/ui/public-url.mjs';

export function renderPage(html,configured){
 // GitHub may report http while a certificate is being provisioned.
 const url=String(configured).replace(/^http:/,'https:').replace(/\/?$/,'/');
 const target=gameURL();
 if(html.split(target).length!==8)throw Error('Check canonical, Open Graph X and JSON-LD metadata');
 if(url===target)return html;
 if(url!=='https://chameleonjp-lab.github.io/porch_pirate/')throw Error('Unexpected Pages URL: '+url);
 // A legacy bookmark is an entry point only. Never start the game or
 // touch records on that origin. Carry only the optional language tag.
 const head=html.split('<link rel="stylesheet"')[0];
 if(head===html||head.includes('<body'))throw Error('Check legacy entry point');
 return head+`<script>
 const target=new URL('${target}');
 const lang=new URLSearchParams(location.search).get('lang');
 if(lang&&/^[a-zA-Z_-]{2,12}$/.test(lang))target.searchParams.set('lang',lang);
 location.replace(target.href);
</script>
<noscript><meta http-equiv="refresh" content="0;url=${target}"></noscript>
</head><body><a href="${target}">置き配トラップ〜Porch Pirate Trap〜</a></body></html>`;
}

/** Own a single fresh directory URL for the entire build. */
export function outputDirectory(output){
 if(!(output instanceof URL))throw new TypeError('Output must be a file directory URL ending in /');
 const directory=new URL(output.href);
 if(directory.protocol!=='file:'||!directory.pathname.endsWith('/')||directory.host||/[?#]/.test(directory.href)||/%(?:00|2f|5c)/i.test(directory.pathname))throw new TypeError('Output must be a file directory URL ending in /');
 fileURLToPath(directory);
 return directory;
}

export async function buildPages(configured,output=new URL('../dist/',import.meta.url)){
 output=outputDirectory(output);
 const root=new URL('../',import.meta.url);
 const html=renderPage(await readFile(new URL('index.html',root),'utf8'),configured);
 // Only build in a fresh directory. Never include tests or development tools.
 await mkdir(output);
 for(const path of ['assets','src','styles','vendor']){
  await cp(new URL(path,root),new URL(path,output),{recursive:true});
 }
 await writeFile(new URL('index.html',output),html);
}

if(import.meta.main)await buildPages(process.argv[2]);
