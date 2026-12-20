// In addition to the step-level contact verifier, reconstruct actual warehouse-to-duel options and field counterexamples.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
const d=resolve(process.argv[2]),read=n=>readFile(join(d,n+'.json'),'utf8').then(JSON.parse)
const disk=await read('rescue-disk'),prior=await read('rescue')
for(const r of disk){
 assert(r.oldReferenceUnmodified,'prior object mutated');assert.equal(r.after.donor,null)
 if(r.which==='accepted'){
  assert.deepEqual(r.after.live,r.after.onDisk);assert(r.accepted)
  for(const [k,v] of Object.entries(prior.witness))if(k!=='objectId')assert.equal(r.after.onDisk[k],v)
 }else{
  assert.equal(r.accepted,false);assert.equal(r.after.hash,r.before.hash);assert.equal(r.before.held,r.after.held)
  assert.equal(r.after.live,null);assert.equal(r.after.onDisk,null);assert.equal(r.recovered.onDisk,null)
  if(r.which==='quota'){assert.equal(r.after.status,'unavailable');assert.equal(r.recovered.status,'ready')}
 }
}
assert.deepEqual(disk.map(x=>x.which),['quota','forged','accepted'])
const api=await read('public-study-api')
assert.equal(api.on.fact.study.recipientId,prior.witness.objectId)
assert.equal(api.on.fact.study.originId,prior.witness.originId)
assert.equal(api.on.fact.guards.length,1);assert.equal(api.on.fact.guards[0].tick,prior.witness.tick)
assert.equal(api.off.fact.guards.length,0);assert.equal(api.on.fact.thunderRightsUsed.length,3)
execFileSync(process.execPath,['docs/development/V8-26B/combat/zero-source.mjs',d,'--check'],{stdio:'inherit'})
const other=await read('supported-domains')
assert.equal(other.length,7)
for(const v of other){assert(v.arenaReadOnlyObserverParity&&v.arenaEntry==='real-store-createMasterDuel')
 for(const k of ['arena','classic','rites'])assert.deepEqual(v[k],other[0][k])}
for(const r of Object.values(other[0].rites))assert(r.actual>=1)
const a=await read('acquisition-three-way'),pool=new Map(a.rows.map(v=>[v.id,v])),examples=[]
for(const k of Object.keys(a.armData)){const q=a.armData[k]
 if(q.unavailable){assert.equal(q.unavailable,'slot-or-trial');assert(!a.rows.some(x=>x.build===k));continue}
 assert(q.oldRetained&&q.donorRetained);assert.deepEqual(q.costs,q.how==='learn'?[48,4]:[0,0])
}
const family=(k,f,m)=>{
 const vs=['shared-keep',k+'/direct',k+'/learn'].map(b=>pool.get([b,f,m].join(':')))
 assert(vs.every(Boolean));assert.equal(new Set(vs.map(v=>v.roster)).size,1)
 examples.push({k,f,m,arms:vs.map(v=>[v.result,v.ticks,v.hpLost,v.studyContacts])});return vs
}
let [keep,direct,learn]=family('gourd-cache',25,'idle')
assert(direct.result==='won'&&keep.result!=='won'&&learn.result!=='won')
assert(direct.move['毒雾']?.damage>0&&!learn.move['毒雾'],'borrowed hand stole donor poison')
;[keep,direct,learn]=family('seal-pin',25,'idle')
assert(learn.result==='won'&&direct.result!=='won'&&keep.result!=='won'&&learn.studyContacts>0)
;[keep,direct,learn]=family('iron-set',5,'auto')
assert(keep.result==='won'&&keep.ticks===learn.ticks&&keep.ticks<direct.ticks)
;[keep,direct,learn]=family('silk-recall',29,'idle')
assert(direct.result==='won'&&direct.ticks<.7*keep.ticks&&direct.ticks<.7*learn.ticks)
;[keep,direct,learn]=family('silk-recall',25,'auto')
assert(learn.result==='won'&&learn.ticks<direct.ticks&&learn.ticks<keep.ticks&&learn.studyContacts>0)
execFileSync(process.execPath,['docs/development/V8-26B/combat/acquisition-branches.mjs',d,'--check'],{stdio:'inherit'})
const legacy={}
for(const [key,p] of Object.entries({'145':'formal-145.json','472':'matrix.json','440':'rows.json'})){
 const files=await Promise.all(['base','final'].map(k=>readFile(join(d,'legacy',k,key,p))))
 const dig=files.map(x=>createHash('sha256').update(x).digest('hex'))
 // Same deterministic input closure must remain runnable. Real changes need explicit, independently traceable justification, never a switched reference.
 assert(files[0].equals(files[1]),'legacy-outcome-changed:'+key+':'+dig.join('/'))
 legacy[key]=dig[0]
}
console.log(JSON.stringify({paidStudyArms:other.length,scopeRites:Object.keys(other[0].rites),realDiscoveryFights:a.rows.length,unavailable:Object.values(a.armData).filter(i=>i.unavailable).map(i=>i.species),examples,legacy}))
