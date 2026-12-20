// Optional two-process equivalent to run.mjs run. No resampling, overwriting, filtering or re-scoring.
import assert from 'node:assert/strict'
import {mkdir,copyFile,readFile,writeFile,appendFile} from 'node:fs/promises'
import {join,isAbsolute,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tiers} from './protocol.mjs'
const [root,mode]=process.argv.slice(2),repo=fileURLToPath(new URL('../../../../',import.meta.url))
assert(isAbsolute(root)&&relative(repo,root).startsWith('..')&&['pre','post'].includes(mode))
const out=join(root,mode);await mkdir(out);await mkdir(join(out,'examples'))
const all={jobs:[],raw:0,pairs:0,reused:0,tallies:{},enemies:{},examples:[]};let cfg
for(const tier of tiers){
 const dir=join(root,mode+'-part-'+tier),get=async k=>JSON.parse(await readFile(join(dir,k+'.json'),'utf8')),C=await get('complete'),P=await get('plan')
 assert(C.mode===mode&&C.stage==='run'&&P.jobs.every(r=>r.tier===tier))
 all.raw+=C.total;all.pairs+=C.distinctPairs;all.reused+=C.reusedCells;all.jobs.push(...P.jobs)
 for(const [k,v]of Object.entries(C.tallies)){const t=all.tallies[k]??={n:0,win:0};t.n+=v.n;t.win+=v.win}
 Object.assign(all.enemies,await get('enemies'));const samples=await get('examples');all.examples.push(...samples)
 await copyFile(join(dir,'stock-'+tier+'.json'),join(out,'stock-'+tier+'.json'))
 for(const n of samples)await copyFile(join(dir,'examples',n+'.json'),join(out,'examples',n+'.json'))
 await appendFile(join(out,'battles.ndjson'),await readFile(join(dir,'battles.ndjson')));cfg=P
}
const put=(k,v)=>writeFile(join(out,k+'.json'),JSON.stringify(v)+'\n')
await put('enemies',all.enemies);await put('examples',all.examples);await put('plan',{...cfg,jobs:all.jobs})
await put('complete',{mode,stage:'run',total:all.raw,distinctPairs:all.pairs,reusedCells:all.reused,tallies:all.tallies})
