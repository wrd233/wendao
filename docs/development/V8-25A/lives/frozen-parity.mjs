// Independent frozen-source rerun. No parsing shortcuts: compare every native settlement and every saved byte.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {policies} from './policies.mjs'
const [cohort,frozen]=process.argv.slice(2)
assert(cohort&&frozen,'usage: node frozen-parity.mjs FULL_CANDIDATE FROZEN_QUICK')
const read=async p=>JSON.parse(await readFile(p,'utf8')), digest=x=>createHash('sha256').update(x).digest('hex')
const [a,b]=await Promise.all([cohort,frozen].map(x=>read(join(x,'manifest.json'))))
assert(a.full&&!b.full);assert.deepEqual(a.driverDigests,b.driverDigests,'lives.frozen.tapes')
const seen=new Set(),rows=[]
for(const {scenario,role,seed} of b.queue){
 const id=[scenario,role,seed].join('-'),aDir=join(cohort,id),bDir=join(frozen,id)
 const old=await read(join(aDir,'row.json'))
 const artifacts=['row.json','bouts.json','ledger.json',...old.v21.map(x=>x.label+'.json')]
 const hashes={}
 for(const file of artifacts){
   const [oldBytes,newBytes]=await Promise.all([aDir,bDir].map(dir=>readFile(join(dir,file))))
   assert.equal(digest(oldBytes),digest(newBytes),'lives.frozen.'+id+'.'+file)
   hashes[file]=digest(newBytes)
 }
 assert.equal(hashes['terminal.json'],old.terminal)
 seen.add(scenario+'-'+role);rows.push({id,transactions:(await read(join(bDir,'ledger.json'))).length,hashes})
}
for(const role of Object.keys(policies))assert(seen.has('cohort-'+role),'lives.frozen.coverage.'+role)
for(const role of ['manual','daily'])assert(seen.has('lineage-'+role))
for(const role of ['manual','idle','alternating'])assert(seen.has('triad-'+role))
console.log(JSON.stringify({base:a.base,earlierCandidate:a.source,releaseSource:b.source,compiledNative:[a.hash,b.hash],driverDigests:b.driverDigests,
 runs:rows.length,transactions:rows.reduce((n,x)=>n+x.transactions,0),covered:rows.map(({id})=>id),rows}))
