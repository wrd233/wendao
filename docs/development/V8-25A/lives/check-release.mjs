// Small evidence travels with the PR. For an independent recomputation use audit.mjs --check on the raw ZIP.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {policies,training,holdouts,reps} from './policies.mjs'
const read=async name=>JSON.parse(await readFile(new URL(name,import.meta.url),'utf8'))
const evidence=await read('./release.json'),before=await read('./law-before.json'),after=await read('./law-after.json')
const frozen=await read('./frozen-parity.json')
assert.equal(frozen.runs,15);assert.equal(frozen.covered.length,15)
assert.equal(new Set(frozen.covered).size,15);assert(frozen.transactions>100)
assert.deepEqual(frozen.earlierCandidate,evidence.finalSource)
assert.deepEqual(frozen.driverDigests,evidence.driverDigests)
assert(frozen.rows.every(r=>r.hashes['terminal.json']?.length===64&&r.hashes['ledger.json']?.length===64))
const exact=await read('./exact-release.json')
assert.deepEqual(exact.expandedSource,frozen.releaseSource)
assert.deepEqual(exact.probes.map(p=>p.name),['cohort-manual-17','triad-idle-17'])
for(const p of exact.probes){
 const prior=frozen.rows.find(k=>k.id===p.name);assert(prior)
 for(const [name,sha] of Object.entries(p.hashes))assert.equal(sha,prior.hashes[name],'lives.release.exact-agrees')
}
const fixture=await readFile(new URL('./law-stall-seed17.v21.json',import.meta.url))
const hash=createHash('sha256').update(fixture).digest('hex')
assert.equal(hash,before.fixtureSHA256);assert.equal(hash,after.fixtureSHA256)
const intervention=await read('./guided-intervention.json')
const old=intervention.base.events.at(-1),win=intervention.final.events.at(-1)
assert.equal(intervention.base.fixtureSHA256,hash);assert.equal(intervention.final.fixtureSHA256,hash)
assert.deepEqual(old.missingGates,[{id:'laws',current:0,required:2}]);assert.deepEqual([old.life,old.realm],[3,10])
assert.deepEqual([win.life,win.realm,win.age],[3,11,2]);assert(win.actual[0].result==='victory'&&win.actual[0].mirrorTicks>0)
assert.deepEqual(win.actual.slice(1).map(x=>x.strike),[0,1,2,3,4,5,6,7,8],'lives.guided-nine-strikes')
const alternateWindows=await read('./law-holdouts.json')
assert.deepEqual(alternateWindows.map(x=>[x.continuationSeed,x.realizedHours]),[[4093,4],[5197,12],[7919,16]])
for(const r of alternateWindows){
 assert.equal(r.fixtureSHA256,hash);assert.deepEqual(r.events.filter(e=>e.action==='changeLaw').map(e=>e.witnessed),[[],[]])
 assert.equal(r.events.at(-1).seconds,r.realizedHours*3600);assert.deepEqual(r.events.at(-1).missingGates,[])
 assert.deepEqual(r.events.at(-1).witnessed.toSorted(),['emerald_rebirth','mirror_imprint'])
}
assert.equal(before.events[0].paceReason,'recorded-gate');assert.equal(after.events[0].paceReason,'specific-recovery')
assert.equal(before.events[0].opportunity,null)
assert.deepEqual(after.events.filter(x=>x.action==='changeLaw').map(x=>x.witnessed),[[],[]])
assert.deepEqual(after.events.at(-1).witnessed.toSorted(),['emerald_rebirth','mirror_imprint'])
assert.deepEqual(after.events.at(-1).missingGates,[])
const {metrics}=evidence
assert.equal(evidence.pinnedBase,'2aa5b7a2642f356beebad39e4a5ac1768a948130')
for(const v of [metrics.base,metrics.final]){
 assert.equal(v.totalRuns,153);assert.equal(v.cohortRuns,135)
 assert.equal(new Set(v.triads.map(t=>t.pairedStart)).size,3,'lives.start-differs-by-seed')
 assert.equal(new Set(v.triads.map(t=>t.pairedRng)).size,3,'lives.rng-differs-by-seed')
 for(const id of Object.keys(policies)){const x=v.profiles[id];assert.equal(x.n,training.length+holdouts.length);assert.equal(x.held,holdouts.length)}
 for(const seed of reps){
   const lanes=v.triads.filter(x=>x.seed===seed)
   assert.equal(lanes.length,3);assert.equal(new Set(lanes.map(x=>x.pairedStart)).size,1);assert(lanes.every(x=>x.worldMs===86400000&&x.activeMs===900000&&x.pairedStart))
   for(const role of ['manual','daily']){
     const x=v.lineages.find(x=>x.role===role&&x.seed===seed);assert(x&&x.firstAscensionAt>0,'lives.lineage.first-ascension')
     if(process.argv.includes('--negative')&&v===metrics.final&&role==='manual'&&seed===17)x.transitions.pop()
     assert.deepEqual(x.transitions.map(t=>t[0]),['return','reincarnate'],'lives.lineage.missing-transition')
     assert.deepEqual(x.stage,[3,11,0]);assert.equal(x.ascensions,2)
   }
 }
}
for(const b of evidence.sensitivities){assert(b.strictlyHigher.manual.length&&b.strictlyHigher.idle.length,'lives.material-dominance.'+b.seed)}
console.log(JSON.stringify({baseRuns:metrics.base.totalRuns,finalRuns:metrics.final.totalRuns,
 frozenRepresentativeWorlds:frozen.runs,frozenTransactions:frozen.transactions,matched24hAnd15min:metrics.final.triads.length,thirdLifeAscensions:metrics.final.lineages.length,oldSave:hash,ok:true}))
