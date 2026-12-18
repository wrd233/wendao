// A read-only verifier. Has no game-code, Store or rendering dependency. Node 24.
// --damage-negative deliberately corrupts ONE in-memory ledger entry. It must exit nonzero and alter no file.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const dir=process.argv[2]
if(!dir)throw Error('node verify-traces.mjs /path/to/combat/formal [--damage-negative]')
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const read=async n=>JSON.parse(await readFile(join(dir,n+'.json'),'utf8'))
const refs=await read('formal-145')
assert.equal(refs.length,145)
assert.equal(hash(refs.map(v=>[v.floor,v.label,v.mask,v.ticks,v.logic,v.hits,v.hp,v.enemy,v.outcome])),
 'c47c29ac669e95a7ba13b77d197d6106aaad9963ae783965dc935b588ad6179c')
const key=(tick,target,kind,amount)=>JSON.stringify([tick,target,kind,amount])
let genuine=0,all=0
for(const label of ['net','hold','guard','displacement']){
 const {row,nativeHits,relicEvents,result,setup}=await read('trace-'+label)
 if(process.argv.includes('--damage-negative')&&label==='net'){
  const e=relicEvents.find(e=>e.phase==='hit'&&e.amount>0);assert(e);e.amount+=1
 }
 const quota=new Map()
 for(const h of nativeHits){
  const k=key(h.tick,h.target,h.kind,h.actual);quota.set(k,(quota.get(k)||0)+1)
 }
 let positive=0
 for(const event of relicEvents){
  assert(event.tick>0&&event.tick<=result.ticks)
  assert(setup.living.some(c=>c.objectId===event.objectId))
  if(event.phase!=='hit'||event.amount<=0)continue
  const k=key(event.tick,event.target,event.mechanism,event.amount),count=quota.get(k)||0
  assert(count>0,'no real native contact at that tick for target/mechanism/actual damage: '+k)
  quota.set(k,count-1);positive++
 }
 assert.equal(row.logic,hash(nativeHits));assert.equal(row.trace,hash(relicEvents))
 assert.equal(row.hits,relicEvents.filter(e=>e.phase==='hit').length)
 assert.equal(row.outcome,result.reason);assert.equal(row.ticks,result.ticks)
 assert(positive>0);genuine+=positive;all+=relicEvents.length
}
const holders=await read('carriers')
assert.equal(holders.rows.length,14)
assert.equal(new Set(holders.rows.map(x=>x.species)).size,6)
assert(holders.rows.every(x=>x.hits>0&&x.firstImpact>=x.firstWindup))
assert.equal(holders.robe.fittedRetaliations,holders.robe.coreNativeRetaliations)
assert(holders.robe.fittedSeparateLaunches>0)
const pole=await read('fresh-proof');assert.equal(pole.passage.simulatedTicks,pole.exact.ticks)
assert.notEqual(pole.changed,pole.newProof);assert(!pole.unentrusted.allowed)
const perf=await read('profile');assert.equal(new Set(perf.map(x=>x.logic)).size,1)
assert(perf.every(x=>x.maxFlights<=9))
const mo=(await read('old-opponents')).mo;assert.equal(mo.issuedControls[0].ticks,884)
assert.equal(mo.issuedControls[1].ticks,885);assert(mo.issuedControls[0].bolts[0].damage>0)
assert.equal(mo.issuedControls[1].bolts.length,0)
console.log(JSON.stringify({cases:refs.length,completeTapes:4,positiveContacts:genuine,logicalEventsReviewed:all,carriers:6,innate:14,robe:true,mo:[884,885]}))
