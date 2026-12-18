// Test-only browser consumer: isolated Vite build to an explicit temporary directory.
import {build} from 'vite';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {writeFile} from 'node:fs/promises';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const dir=process.argv[2]; if (!dir) throw Error('usage: node build-proof.mjs /absolute/empty/scratch');
const file='virtual:isolated-natal-art';
const bundle=await build({root,configFile:false,publicDir:false,logLevel:'warn',plugins:[{
 name:'isolated-art-entry',resolveId(s){if(s===file)return '\0'+file;},
 load(s){if(s!=='\0'+file)return;return `
 export {getNatalPlate,getNatalPlateByArtKey,STUDY_PLATES,getStudyPlate,loadNatalPlate} from '${root}/src/data/natalCraft/art.ts';
 export {listItemCatalog,getMarketItemIdentity} from '${root}/src/engine/itemCatalog.ts';
 export {loadItemArt} from '${root}/src/data/itemArt.ts';`;}
}],build:{outDir:dir,emptyOutDir:false,rollupOptions:{input:file,preserveEntrySignatures:'strict'}}});
const chunks=bundle.output.filter(x=>x.type==='chunk'), entry=chunks.find(x=>x.isEntry);
const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#101b20;color:#e8dcc3}canvas{display:block;font-family:serif;max-width:100%}button{font-size:16px}</style><button id="load">打开审样</button><main></main><script type="module">document.querySelector("button").onclick=async()=>{window.art=await import("/'+entry.fileName+'");document.body.dataset.ready="yes"}</script>';
await writeFile(join(dir,'index.html'),html);
console.log(JSON.stringify({files:bundle.output.length, svg:bundle.output.filter(x=>x.fileName.endsWith('.svg')).length,chunks:chunks.length,entryBytes:entry.code.length,maxChunk:Math.max(...chunks.map(x=>x.code.length))}));
