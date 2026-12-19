// Complete a streamed verification quarantined because it conservatively stopped after producing every raw result
// but before sealing a non-semantic EOF change. Require independent current-code reconstruction of every opening,
// exact thread outputs, valid official example receipts, whole-raw equality/diff accounting, and the EOF proof.
import assert from 'node:assert/strict'
import {join,relative,isAbsolute} from 'node:path'
import {readFile,readdir,stat,writeFile} from 'node:fs/promises'
import {arms,hash} from './cases.mjs'
import {here,json,jsonl,write,rowKey} from './io.mjs'
import {stamp} from './stamp.mjs'
import {equivalent} from './equivalence.mjs'
import {stock,opening} from './stock.mjs'
const [input,out]=process.argv.slice(2);assert(isAbsolute(input)&&isAbsolute(out)&&relative(process.cwd(),out).startsWith('..'))
const now=await stamp(),world=stock(),design=await json(join(here,'schedule.json')),foes={},ledger=[]
for(const b of arms)for(const t of design.schedule)for(const blk of ['validation','heldout']){
 const f=opening(world.get(b.id),t[blk],t.realm),k=[b.id,t.context,blk].join(':');foes[k]={digest:hash(f.setup),enemy:f.meta.enemyDigest,realm:t.realm,floor:t[blk]}
}
await write(join(out,'final-setup-seals.json'),foes)
for(const dn of (await readdir(out)).filter(n=>/^shard-\d+$/.test(n)).sort()){
 const path=join(out,dn),rpath=join(input,dn),prior=await json(join(rpath,'complete.json'))
 const before=await json(join(path,'source-before.json')),after=await json(join(path,'source-after.json'))
 const eq=await equivalent(before,after);assert.equal(after.modelHash,now.modelHash,'source still moving')
 await write(join(path,'compiled-equivalence.json'),eq)
 const src=await jsonl(join(rpath,'battles.jsonl')),newRows=await jsonl(join(path,'battles.jsonl'));assert.equal(src.length,prior.total);assert.equal(newRows.length,src.length)
 let diffs=0;const sealExamples=new Map(),rosters={}
 for(let i=0;i<src.length;i++){
  const x=src[i],y=newRows[i];assert.equal(rowKey(x),rowKey(y));assert.equal(x.seed,y.seed);assert.equal(x.play.tape,y.play.tape);assert.equal(x.credited,y.credited)
  if(hash(x)!==hash(y))diffs++
  const k=[y.build,y.context,y.block].join(':');assert.equal(y.enemy,foes[k].enemy)
  if(y.credited)sealExamples.set(rowKey(y),y)
 }
 const differences=await readFile(join(path,'differences.jsonl'),'utf8');assert.equal(diffs,differences.trim()?differences.trim().split('\n').length:0)
 const sampleIds=new Set();for(const name of await readdir(join(path,'examples'))){const x=await json(join(path,'examples',name)),k=rowKey(x.row)
  assert(sealExamples.has(k));sampleIds.add(k);assert.equal(hash(x.row),hash(sealExamples.get(k)));assert.equal(hash(x.setup),foes[[x.row.build,x.row.context,x.row.block].join(':')].digest)
  assert.equal(hash(x.log),x.row.native);assert.equal(hash(x.trail),x.row.physical);assert.equal(x.result.ticks,x.row.ticks)}
 assert.equal(sampleIds.size,sealExamples.size);assert.equal(sampleIds.size,prior.sealed)
 // All participants share this exact native opponent; reconstruct from production via one lawful example per scenario.
 for(const t of design.schedule)for(const block of ['validation','heldout']){
  const f=opening(world.get(prior.builds[0]),t[block],t.realm);rosters[t[block]]=f.meta
 }
 await writeFile(join(path,'enemies.json'),JSON.stringify(rosters)+'\n')
 const c={...prior,sealed:sealExamples.size,allFinalSource:true,exactMatches:src.length-diffs,changedSincePrior:diffs,modelHash:now.modelHash,startingRawModelHash:before.modelHash,experimentHash:now.experimentHash,equivalence:eq.kind}
 await write(join(path,'complete.json'),c);ledger.push(c)
}
await write(join(out,'source-before.json'),await json(join(out,'shard-0','source-before.json')));await write(join(out,'source-after.json'),now)
await write(join(out,'compiled-source-equivalence.json'),await equivalent(await json(join(out,'source-before.json')),now))
await write(join(out,'all-rows.json'),{rows:ledger.reduce((n,s)=>n+s.total,0),exact:ledger.reduce((n,s)=>n+s.exactMatches,0),deltas:ledger.reduce((n,s)=>n+s.changedSincePrior,0),seals:ledger})
console.log(JSON.stringify(ledger.map(c=>[c.shard,c.total,c.exactMatches,c.changedSincePrior,c.equivalence])))
