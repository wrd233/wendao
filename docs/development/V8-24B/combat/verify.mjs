// Read-only, engine-independent evidence verification. No sample/expected value is rewritten.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const root=process.argv[2];if(!root)throw Error('usage: verify.mjs /path/to/evidence/combat [--negative]')
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const parse=async (name,sub='current')=>JSON.parse(await readFile(join(root,sub,name+'.json'),'utf8'))
const rows=await parse('matrix'),dead=await parse('failed'),traces=await parse('sample-traces')
const inputs=await parse('fixed-seal'),builds=await parse('builds-v21'),summary=await parse('summary')
assert.equal(sha(inputs.groups),inputs.sha)
assert.equal(rows.length,472);assert.equal(builds.length,8);assert.equal(traces.length,40)
const seen=new Set(),round=n=>Math.round(n*1e4)/1e4
for(const g of inputs.groups){
 const a=rows.filter(x=>x.block===g.id);assert.equal(a.length,g.floors.length*g.inputs.length*8)
 for(const f of g.floors)for(const [i,t] of g.inputs.entries()){
  const rs=a.filter(x=>x.floor===f&&x.input===i);assert.equal(rs.length,8)
  assert.equal(new Set(rs.map(x=>x.build)).size,8)
  assert.equal(new Set(rs.map(x=>x.environment)).size,1)
  assert.equal(new Set(rs.map(x=>x.roster)).size,1)
  assert(rs.every(x=>x.tape===sha(t)&&x.issued&&x.accepted&&x.peakFlights<=9))
 }
 for(const b of builds){
  const m=a.filter(x=>x.build===b.id),s=summary[g.id][b.id]
  assert.equal(s.n,m.length);assert.equal(s.wins,m.filter(x=>x.status==='win').length)
  assert.equal(s.slain,m.filter(x=>x.status==='lose').length);assert.equal(s.timeouts,m.filter(x=>x.status==='timeout').length)
  for(const [k,v] of Object.entries(s.sums))assert.equal(v,round(m.reduce((n,x)=>n+x[k],0)))
  assert.equal(s.leaked,m.reduce((n,x)=>n+x.standingIds.length,0))
  assert.equal(s.reserved,m.reduce((n,x)=>n+x.reserveIds.length,0))
 }
}
// Recompute hit counts/damage and match each positive physical contact to a native impact once.
let checkedHits=0,physics=0
for(const t of traces){
 const r=rows.find(x=>x.block==='fixed'&&x.floor===t.floor&&x.build===t.build&&x.input===0)
 if(process.argv.includes('--negative')&&!checkedHits){
  const contact=t.hits.find(x=>x.target&&x.actual>0);contact.actual+=1
 }
 const positive=t.hits.filter(h=>h.target>0&&h.actual>0);checkedHits+=positive.length
 assert.equal(r.hits,positive.length,'evidence-hit-count-mismatch')
 assert.equal(r.damage,round(positive.reduce((n,h)=>n+h.actual,0)),'evidence-hit-damage-mismatch')
 assert.equal(r.damageTaken,round(t.hits.filter(h=>h.source>0&&h.kind==='来').reduce((n,h)=>n+h.actual,0)),'evidence-incoming-damage-mismatch')
 assert.equal(r.logic,sha(t.hits));assert.equal(r.effects,sha(t.trail));assert.equal(r.roster,sha(t.startingRoster))
 assert.equal(r.ticks,t.result.ticks);assert.equal(r.status==='win',t.result.won)
 assert.equal(r.defeated+r.standingIds.length+r.reserveIds.length,t.startingRoster.length)
 assert.equal(new Set([...r.standingIds,...r.reserveIds]).size,r.standingIds.length+r.reserveIds.length)
 assert.equal(r.intercepted,t.trail.filter(e=>e.why==='intercepted-locked-threat').length)
 const tally=new Map(),key=(t,i,k,n)=>JSON.stringify([t,i,k,n])
 for(const h of positive){const k=key(h.tick,h.target,h.kind,h.actual);tally.set(k,(tally.get(k)??0)+1)}
 for(const e of t.trail.filter(e=>e.phase==='hit'&&e.amount>0)){
  const k=key(e.tick,e.target,e.mechanism,e.amount),n=tally.get(k);assert(n>0,'unmatched-physical-contact')
  tally.set(k,n-1);physics++
 }
}
assert(checkedHits>0&&physics>0);assert.equal(sha(dead),sha(rows.filter(x=>x.status!=='win')))
assert.equal(sha(rows),'8a460237313fd81e143317a9f48b00786790b3c097a1577c9ff4a84d6eb1fe03','fixed/held-out matrix drift')
const links=await parse('cross-sets');assert.equal(links.length,12)
for(const l of links){
 assert(l.sets[0]!==l.sets[1]&&l.sets.every(Boolean));const n=l.samples.reduce((a,x)=>a+x.batches.length,0)
 assert.equal(n>0,l.mode==='both')
}
const ring=await parse('arena-scope'),rites=await parse('rite-scope');assert.equal(ring.length,10)
assert.equal(ring.filter(x=>x.released?.verifiedSameTrace).length,3)
assert.equal(new Set(ring.map(x=>x.form)).size,5)
assert(rites.length===3&&rites.every(x=>x.controls[0].charged===0&&x.controls[1].charged===1&&x.controls[1].afterHP>x.controls[0].afterHP))
const tickets=await parse('ticket-controls')
assert.equal(tickets.medicine.refused.reason,'different-opponent-or-supplies')
assert.equal(tickets.medicine.three.used[0],tickets.medicine.four.used[0])
assert.notDeepEqual(tickets.medicine.three.spent,tickets.medicine.four.spent)
assert(tickets.ticket.saveUnchangedDuringTrial&&tickets.ticket.sameInThisOneEncounter)
assert.equal(tickets.ticket.paidAndSettled.comparison,'matched-prefix')
assert.notEqual(tickets.asymmetric.before.used,tickets.asymmetric.after.used)
const legacy=await parse('formal-145','candidate'),seal=sha(legacy.map(v=>[v.floor,v.label,v.mask,v.ticks,v.logic,v.hits,v.hp,v.enemy,v.outcome]))
assert.equal(seal,'c47c29ac669e95a7ba13b77d197d6106aaad9963ae783965dc935b588ad6179c')
const hold=legacy.find(x=>x.floor===61&&x.label==='hold')
assert.deepEqual([hold.ticks,hold.outcome,hold.hits,hold.exitedEndpoint],[14400,'timeout',8,41])
const original=await parse('old-opponents','candidate'),[high,low]=original.negative
assert(high.openingAttack>low.openingAttack&&!high.result.won&&low.result.won)
console.log(JSON.stringify({schema:1,matrix:rows.length,wins:rows.length-dead.length,failures:dead.length,fullNativeSamples:traces.length,
 checkedHits,physicalContacts:physics,comparisonGroups:links.length,arena:ring.length,sharedRites:rites.length,original:legacy.length,seal}))
