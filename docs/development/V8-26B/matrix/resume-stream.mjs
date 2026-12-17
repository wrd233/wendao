// Physical continuation after the supervising shell exited on the first worker's conservative text-change stop.
// Never copy an old fight to fill a gap. Independently produce a complete suffix in an isolated directory;
// confirm the entire existing prefix and compare another worker's completion rather than overwriting a live writer.
import assert from 'node:assert/strict'
import {join,isAbsolute,relative} from 'node:path'
import {mkdir,readFile,writeFile,stat,rename,readdir} from 'node:fs/promises'
import {setTimeout as wait} from 'node:timers/promises'
import {hash} from './cases.mjs'
import {stock,opening,get} from './stock.mjs'
import {runOpened} from './sim.mjs'
import {stamp} from './stamp.mjs'
import {equivalent} from './equivalence.mjs'
import {json,jsonl,write,rowKey} from './io.mjs'
import {assertActual} from './replay.mjs'
const [previous,out,ix,scratch]=process.argv.slice(2),n=Number(ix);assert([1,2].includes(n)&&[previous,out,scratch].every(x=>isAbsolute(x)&&relative(process.cwd(),x).startsWith('..')))
const p=join(out,'shard-'+n),f=join(p,'battles.jsonl'),ref=join(previous,'shard-'+n),work=join(scratch,'shard-'+n);await mkdir(work,{recursive:true})
const all=await jsonl(join(ref,'battles.jsonl')),beforeBytes=await readFile(f,'utf8'),live=beforeBytes.trim().split('\n').map(JSON.parse),start=await stamp(),before=await json(join(p,'source-before.json')),old=await json(join(ref,'complete.json'))
assert.equal(live.length<=all.length,true);assert.equal(all.length,old.total);await equivalent(before,start)
for(let i=0;i<live.length;i++){assert.equal(rowKey(live[i]),rowKey(all[i]));assert.equal(hash(live[i]),hash(all[i]),'no silent normalization of an earlier physical difference')}
const pending=[],dat=stock(),ex={}
for(const r of all.slice(live.length)){
 const a=dat.get(r.build),{setup,meta}=opening(a,r.floor,r.realm)
 const y=runOpened(setup,meta,a.record.b,r.block,r.rep,r.policy,r.credited),actual={...y.row,context:r.context,credited:r.credited};assertActual(y.row,r);assert.equal(hash(actual),hash(r))
 if(r.credited){assert(get().settleInk(setup,y.z));assert(!get().settleInk(setup,y.z));const name=[r.context,r.block,r.build,['occasional','practised'].includes(r.policy)?'common':r.policy,r.rep].join('--')+'.json';ex[name]=JSON.stringify({row:actual,...y.extra})+'\n'}
 pending.push(actual)
}
const after=await stamp();assert.deepEqual(start,after);await write(join(work,'source-for-suffix.json'),after)
const suffix=pending.map(x=>JSON.stringify(x)+'\n').join('');await writeFile(join(work,'new-physical-suffix.jsonl'),suffix)
const current=await readFile(f,'utf8');assert(current.startsWith(beforeBytes));if(current!==beforeBytes){assert(current===beforeBytes+suffix,'the earlier worker is still writing: no replacement allowed')}else if(pending.length){
 // An interrupted worker must have stayed stopped throughout the independent re-simulation plus this watch.
 const a=await stat(f);await wait(1600);const b=await stat(f);assert.equal(a.mtimeMs,b.mtimeMs);assert.equal(a.size,b.size)
 const tmp=join(p,'continued.tmp');await writeFile(tmp,beforeBytes+suffix);await rename(tmp,f)
}
for(const [name,text] of Object.entries(ex))await writeFile(join(p,'examples',name),text)
const evidence={sourceBefore:before.modelHash,suffixModel:after.modelHash,whole:all.length,firstPrefix:live.length,newPhysical:pending.length,firstSuffix:pending.length?rowKey(pending[0]):null,lastSuffix:pending.length?rowKey(pending.at(-1)):null,differences:0,actualReceipts:Object.keys(ex).length,finishedUTC:new Date().toISOString()}
await write(join(p,'continued-physical.json'),evidence);await write(join(p,'source-after.json'),after);console.log(JSON.stringify(evidence))
