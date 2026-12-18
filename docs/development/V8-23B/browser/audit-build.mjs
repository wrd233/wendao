// Build the thin, offline-only renderer separately from the production app.
import {build} from 'esbuild';
import {mkdir,readFile,copyFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const dest=resolve(process.argv[2]);await mkdir(dest,{recursive:true});
const page=fileURLToPath(new URL('probe-page.mjs',import.meta.url));const p=await build({entryPoints:[page],absWorkingDir:process.cwd(),platform:'browser',bundle:true,format:'esm',target:'chrome120',minify:true,write:false,metafile:true,
 define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true','import.meta.env.BASE_URL':'"/"','process.env.NODE_ENV':'"production"'}});
await copyFile(new URL('probe.html',import.meta.url),join(dest,'index.html'));const js=p.outputFiles[0].contents;await writeFile(join(dest,'probe.js'),js);
// Keep the logical module variant in the manifest, but digest its real file.
const sources=[];for(const f of Object.keys(p.metafile.inputs).sort()){const b=await readFile(resolve(f.split('?')[0]));sources.push([f,createHash('sha256').update(b).digest('hex')]);}
await writeFile(join(dest,'inputs.json'),JSON.stringify(sources)+'\n');console.log(js.length,sources.length);
