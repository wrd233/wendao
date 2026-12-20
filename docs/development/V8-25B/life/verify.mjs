// Default: recompute attribution and witnesses from a small, checked-in projection.
// Passing the external evidence directory adds full original V21 parses, receipts,
// checksums, all 512 paired choices, timings and witnessed-counter negative tests.
// Read only, no real Store, network, session, screenshot or writes.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const folder=process.argv.slice(2).find(s=>!s.startsWith('--')),negative=process.argv.includes('--negative'),now=1798471800000
const here=fileURLToPath(new URL('.',import.meta.url)),ref=JSON.parse(readFileSync(resolve(here,'reference.json'),'utf8'))
const txt=n=>readFileSync(resolve(folder,n),'utf8'),read=n=>JSON.parse(txt(n)),sha=s=>createHash('sha256').update(s).digest('hex'),old='old:relic_wooden_sword'
const {engine}=await import(pathToFileURL(resolve('docs/development/V8-22B/combat/api.mjs')))
const E=await engine(`export {readOriginalJourney24} from './src/engine/natalCraft/lifetime/journey';export {validLifetime23} from './src/engine/natalCraft/lifetime/validate';`)
const template=E.createInitialState(now,E.seededRandom(42))
const snapshot=n=>{if(!folder){const s={...template,...ref.saved[n]};assert(E.validLifetime23(s));return s}
 const s=E.parseSave(txt(n),now);assert(s,'invalid V21 '+n);return s}
const current=folder?read('seats-r2.json').seeds:ref.current,base=folder?read('seats-base.json').seeds:ref.base
const requireState=(valid,message)=>{if(!valid)throw Error(message)}
if(negative)current.find(l=>l.seed===17).rematch[0].after.used.r1++
for(const l of current){
 const eq=l.seed===17,uid=eq?'r1':old,other=eq?old:'r1';assert.equal(l.before.bouts,5);assert.equal(l.end.bouts,8)
 assert.equal(l.immediate.slot,uid);assert.deepEqual(l.immediate.carriers,[uid]);assert.equal(l.diskImmediate.slot,uid)
 assert.deepEqual(l.rematch.map(r=>r.won),[true,false,false])
 for(const r of l.rematch){
  requireState(r.after.used[uid]-r.before.used[uid]===+!!r.lastHit,'F5-use-not-earned-by-sealed-original')
  assert.equal(r.before.used[other],r.after.used[other]);assert.deepEqual(r.reloaded.used,r.after.used);assert.equal(r.before.slot,uid);assert.equal(r.after.slot,uid)
  assert.equal(r.floor,5)
 }
 assert.deepEqual(l.end.used,l.reopened.used);assert.equal(l.end.used.r1,eq?3:0);assert.equal(l.end.used[old],eq?5:8)
}
const broken=base.find(l=>l.seed===17);assert.equal(broken.immediate.weapon,'relic_silk_sword');assert.equal(broken.immediate.slot,old);assert.deepEqual(broken.immediate.carriers,[]);assert.equal(broken.end.used.r1,0)
for(const life of [1,10,50,100]){
 const s=snapshot('life-'+life+'.json'),v=E.readOriginalJourney24(s,old);assert.equal(s.reincarnationCount+1,life);assert.equal(v.encounterFacts.count,life);assert.equal(v.rights.issued,Math.min(9,life))
 assert.equal(v.rights.taken,life===1?0:1);assert.equal(v.rights.deferred,life===1?1:0);assert.equal(v.encounterFacts.last,life+'/0/breakthrough/2/'+life)
 if(folder){const r=read('hundred-lives.json').find(x=>x.life===life);assert.equal(r.sha,sha(txt('life-'+life+'.json')))
  assert.equal(r.bytes,Buffer.byteLength(txt('life-'+life+'.json')));assert.equal(r.ledgerBytes,Buffer.byteLength(JSON.stringify(s.relicLifetime)));assert.equal(r.usedAfter-r.usedBefore,r.repeatedNativeReducerCalls);assert(r.parseMs.p95>=r.parseMs.median&&r.queryMs.p95>=r.queryMs.median)}
}
const previous=E.readOriginalJourney24(snapshot('legacy-twelve-v21.json'),old),after=E.readOriginalJourney24(snapshot('legacy-confirmed-after-13.json'),old)
assert.deepEqual([previous.rights.issued,previous.rights.taken,previous.rights.deferred,previous.rights.open],[12,10,1,1])
assert.deepEqual([after.rights.issued,after.rights.taken,after.rights.legacyExcess,after.encounterFacts.count],[12,12,3,13]);assert.deepEqual(after.rites.map(x=>x.id),previous.rites.map(x=>x.id))
const killState=snapshot('original-with-first-kill-v21.json'),named=killState.relicLifetime.items.find(o=>o.journal?.some(k=>k[0]==='kill'));assert(named)
const kill=E.readOriginalJourney24(killState,named.id);assert(kill.firstKill?.tick>0);assert.equal(E.readOriginalJourney24(killState,old).firstKill,null)
if(folder){
 const fix=read('seats-r2.json'),control=fix.zeroContact;assert.equal(control.result.lastHit,'');assert.deepEqual(control.before.used,control.after.used)
 assert(fix.failed.durableUnchanged&&!fix.failed.canOpen&&fix.failed.immediate.slot===fix.failed.recovered.slot)
 assert(fix.directFailed.durableUnchanged&&!fix.directFailed.canOpen&&fix.directFailed.immediate.slot!==fix.directFailed.recovered.slot)
 assert.equal(fix.entrances.length,6)
 for(const r of fix.entrances){
   assert.equal(r.immediate.slot,r.readAfterAction.slot);assert.deepEqual(r.immediate.used,r.readAfterAction.used)
   for(const id of Object.keys(r.before.used)){const expected=+(r.immediate.slot===id&&!!r.battle.lastHit)
     requireState(r.battle.after.used[id]-r.before.used[id]===expected,'direct-seat-recipient-mismatch')}
   assert.deepEqual(r.battle.after.used,r.battle.reloaded.used)
 }
 assert.equal(fix.staleTicket.launch,false);assert.equal(fix.staleTicket.committed.used.r1,1)
 assert.deepEqual(fix.riteRemoved.stamp.objects,[old]);assert.deepEqual(fix.riteRemoved.inProgress.objects,[])
 assert.equal(fix.riteRemoved.returnedSeat,old);assert.equal(fix.riteRemoved.post.realm,2);assert(!Object.values(fix.riteRemoved.post.rights).some(Boolean))
 const matrix=read('choice-matrix.json');assert.equal(new Set(matrix.map(m=>m.mask)).size,512)
 for(const r of matrix){assert(r.mask>=0&&r.mask<=511);const expect=Array.from({length:9},(_,i)=>+(!!(r.mask&(1<<i))));assert.deepEqual(r.chosen,expect);const pop=expect.reduce((a,b)=>a+b);assert.deepEqual([r.stones,r.essence,r.issued,r.encounters],[2*pop,pop,9,12]);assert.equal(new Set(r.permutation).size,9)}
 for(const mask of [0,73,511]){const key='rights-mask-'+mask+'.json',s=snapshot(key),v=E.readOriginalJourney24(s,old);assert.equal(sha(txt(key)),matrix.find(r=>r.mask===mask).sha);assert.equal(v.encounterFacts.count,12);assert.deepEqual(v.rites.map(r=>+(r.choice==='taken')),matrix.find(r=>r.mask===mask).chosen)}
 const live=snapshot('in-progress-save.json');assert(live.tribulation?.companion23.objects.includes(old));assert.equal(E.readOriginalJourney24(live,old).rights.issued,9)
 const o=read('objects.json');assert.deepEqual(kill.firstKill,o.realPersonalKill.fact);assert.equal(o.saveSha,sha(txt('original-with-first-kill-v21.json')))
 assert.equal(o.failedRetry.failure.rights.issued,0);assert.equal(o.failedRetry.success.rights.issued,1)
 assert.equal(o.recycle.smith.stones,12);assert.equal(o.recycle.returnedEssence,2);assert.equal(o.unearned.reason,'no-witness')
 const guards=read('property/summary.json');assert.equal(guards.bodies.unselected,'absent');assert.equal(guards.bodies.carried,'projection');assert(guards.bodies.met.holder.startsWith('pupil:'))
 assert(guards.save.walletAndBytesRetained);assert.equal(guards.handGuard.siblingPoise,1)
}
console.log('Original seats/first attributable kill, 9 choices, grandfathered 12, cross-life 100: PASS'+(folder?' (full native V21 evidence + 512 masks)':' (portable projections; supply evidence/life for all raw saves)'))
