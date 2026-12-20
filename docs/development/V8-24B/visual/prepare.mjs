// Compile against an explicitly selected source root; no import from its product HTML and no dist mutation.
import assert from 'node:assert/strict';import {build} from 'esbuild';import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {resolve,join,relative} from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';

const [rootP,outP,witnessP]=process.argv.slice(2),root=resolve(rootP),out=resolve(outP);assert(relative(root,out).startsWith('..'));
const dir=join(out,'sources');await mkdir(dir,{recursive:true});const sha=b=>createHash('sha256').update(b).digest('hex');
const base=await readFile(new URL('probe.mjs',import.meta.url),'utf8');const p=await build({stdin:{contents:base,sourcefile:'isolated-probe.mjs',resolveDir:root},absWorkingDir:root,platform:'browser',bundle:true,format:'esm',target:'chrome120',minify:true,write:false,metafile:true,logLevel:'silent',define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true','import.meta.env.BASE_URL':'"/"','process.env.NODE_ENV':'"production"'}});
await writeFile(join(dir,'probe.js'),p.outputFiles[0].contents);await copyFile(new URL('probe.html',import.meta.url),join(dir,'index.html'));
const manifest=[];for(const f of Object.keys(p.metafile.inputs).sort()){if(f==='isolated-probe.mjs')manifest.push([f,sha(base)]);else manifest.push([f,sha(await readFile(resolve(root,f.split('?')[0])))]);}
await writeFile(join(dir,'inputs.json'),JSON.stringify(manifest)+'\n');const fix=join(out,'fixtures');await mkdir(fix,{recursive:true});// The comparison fixtures belong to the selected tree. Date.now and the log id RNG are
// otherwise ambient even when createInitialState already receives a fixed simulated timestamp.
const files={vectors:'docs/development/V8-21B/fixtures/browser-inputs.ts',check:'docs/development/V8-23B/browser/checkpoint.ts'};const opts={platform:'node',bundle:true,format:'esm',target:'node24',write:false,absWorkingDir:root,logLevel:'silent',define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'}};
const bundle=async o=>{const r=await build({...opts,...o});return import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].contents).toString('base64'));};
const vectors=await bundle({entryPoints:[resolve(root,files.vectors)]});const check=await bundle({stdin:{contents:await readFile(resolve(root,files.check),'utf8'),sourcefile:'checkpoint.ts',resolveDir:root,loader:'ts'}});
const oldDate=Date.now,oldRandom=Math.random;let x=17;try{Date.now=()=>vectors.fixtureTime;Math.random=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};for(const [key,raw] of Object.entries(vectors.browserInputs()))await writeFile(join(fix,'fixture-'+key+'.json'),raw);await writeFile(join(fix,'two-smith.json'),check.start());}finally{Date.now=oldDate;Math.random=oldRandom;}
if(witnessP){const w=JSON.parse(await readFile(witnessP));const candidate=w.owner;assert.equal(candidate.schemaVersion,21);assert.equal(candidate.relicLifetime.items.find(x=>x.id===w.original).scars.filter(x=>x.choice==='open').length,9);await writeFile(join(fix,'owner-nine.json'),JSON.stringify(candidate));await copyFile(witnessP,join(fix,'nine-provenance.json'));}
console.log(JSON.stringify({probe:sha(p.outputFiles[0].contents),manifest:sha(JSON.stringify(manifest)),count:manifest.length,dir,fix}));
