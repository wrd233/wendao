// Pure reader. One place to re-count independent player decisions, duration, prices and combat controls.
// It never recompiles, rewrites evidence, spawns a player, or touches actual saves.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve,isAbsolute} from 'node:path'
import {createHash} from 'node:crypto'
const flag=process.argv.indexOf('--evidence'),root=flag<0?null:process.argv[flag+1]
if(!root||!isAbsolute(root))throw Error('pass --evidence /absolute/path/to/growth')
const read=async n=>JSON.parse(await readFile(resolve(root,n),'utf8'))
const hash=s=>createHash('sha256').update(typeof s==='string'?s:JSON.stringify(s)).digest('hex')
const id='old:relic_wooden_sword'
const validateDebit=row=>{
 const lookup=(w,k)=>w[k==='herb:green_spirit_grass'?'grass':k==='herb:corrosive_vine'?'vine':k]
 for(const d of row.changes){
  assert.equal(d.after-d.before,d.change,'growth-debit-not-durable')
  assert.equal(lookup(row.before,d.resource),d.before,'growth-debit-not-durable')
  assert.equal(lookup(row.after,d.resource),d.after,'growth-debit-not-durable')
  assert(Number.isFinite(d.change))
 }
}
const modes=['traditional','moderate','deep'],journeys=[]
for(const mode of modes)for(const hours of [2,12]){
 const name=mode+'-'+hours,r=await read(name+'/actual-growth.json'),income=await read(name+'/actual-income.json'),route=await read(name+'/journey-active.json')
 assert.equal(r.id,id);assert.equal(r.mode,mode);assert.equal(r.seed,17);assert.equal(r.visitHours,hours)
 if(process.argv.includes('--negative')){
  const tampered=structuredClone(r.records.find(x=>x.changes.length));tampered.changes[0].after+=1
  validateDebit(tampered);throw Error('a false receipt passed')
 }
 r.records.forEach(validateDebit)
 const first=Object.fromEntries(r.checkpoints.map(x=>[x.label,x])),born=first.new,upper=first.ascension,reborn=first.reentry
 assert.equal(born.floor,0);assert.equal(born.old.stars,1);assert.equal(born.wallet.stones,75)
 for(const cp of [born,first['first-major'],first['golden-core'],first['realm-6'],upper,reborn]){
  assert.equal(cp.old.id,id);const raw=JSON.parse(cp.bytes)
  assert.equal(cp.realm,raw.realmIndex);assert.equal(cp.floor,raw.bestTowerWave)
  if(raw.relicLifetime){const ledger=raw.relicLifetime.items.find(x=>x.id===id);assert(ledger);assert.equal(cp.old.stars,ledger.stars)}
 }
 assert.equal(upper.realm,11);assert.equal(upper.floor,100);assert.equal(upper.old.phase,'body')
 assert.equal(upper.old.enhance,5);assert.equal(upper.old.stars,5);assert.equal(upper.old.refine,10);assert.equal(upper.old.quality,3)
 assert(upper.old.inscription);assert.equal(reborn.old.phase,'projection');assert(reborn.old.carryWitness)
 assert.equal(upper.old.scars.length,9);assert.deepEqual(reborn.old.scars,upper.old.scars)
 assert.equal(r.records.filter(x=>x.request.type==='ritual'&&x.request.action.kind==='guard').length,9)
 assert(r.records.some(x=>x.request.action?.kind==='epoch'));assert(r.records.some(x=>x.receipt?.action==='inscribe'&&x.changes.some(d=>d.resource==='stones'&&d.change===-6800)))
 assert.equal(route.end.realm,11);assert(route.counters['mirror-fight']>0);assert(route.counters.guard>=9)
 assert.equal(!!upper.old.installed,mode!=='traditional');assert.equal(upper.old.scars.filter(z=>z.choice==='taken').length,mode==='deep'?8:0)
 const paid={};for(const p of r.records)for(const d of p.changes)if(d.change<0)paid[d.resource]=(paid[d.resource]??0)-d.change
 const away=income.filter(x=>x.stage==='away');assert(away.length>0)
 const grants={}; for(const a of away)for(const [k,v] of Object.entries(a.details?.stoneSources??{}))grants[k]=(grants[k]??0)+v
 // Supply-only pressure on the observed SAME first payment. Half/one-and-a-half of each *known*
 // offline source is superposed onto the factual balance before each edge; nothing is granted.
 // This sensitivity does not assert that removing income preserves the rest of a changed player's route.
 const supply=Object.fromEntries([.5,1,1.5].map(scale=>{
  const stalled=[]
  for(const p of r.records.filter(x=>x.request.type!=='ritual')){
   const before=away.filter(y=>y.sec<=p.sec),o={stones:0,essence:0}
   for(const v of before){o.stones+=Object.values(v.details?.stoneSources??{}).reduce((n,w)=>n+w,0);o.essence+=v.details?.essence??0}
   for(const k of ['stones','essence']){const cost=-Math.min(0,p.changes.find(d=>d.resource===k)?.change??0)
    if(cost>0&&p.before[k]+(scale-1)*o[k]+1e-9<cost)stalled.push([p.sec,p.request.action?.kind??p.request.type,k])}
  }
  return [scale,stalled]}))
 assert.equal(supply[1].length,0)
 const milestones=Object.fromEntries(['enhance','star','refine','quality','bind','consecrate','inscribe','epoch'].map(k=>{
  const t=r.records.find(v=>v.request.action?.kind===k);return [k,t?[t.sec,t.changes.map(x=>[x.resource,x.change])]:null]}))
 const firstDefeat=first['first-defeat'];journeys.push({mode,hours,seconds:upper.seconds,clockWaitHours:route.waitSeconds/3600,activeClockSeconds:route.combatSeconds+route.foregroundSeconds,actualPayments:r.records.length,paid,milestones,
  firstDefeat:firstDefeat?{floorAtSample:firstDefeat.floor,sec:firstDefeat.seconds}:null,sources:grants,sensitivity:supply})
}
const d=await read('same-price-comparisons.json')
assert.equal(d.rows.length,54);assert.equal(d.rows.flatMap(y=>y.fights).length,207)
const input=await read('c-2/actual-growth.json'),raw=new Map(input.checkpoints.map(x=>[x.label,hash(x.bytes)])),clusters=new Map()
for(const r of d.rows){
 assert.equal(r.source,raw.get(r.label));const debited=r.actions.flatMap(x=>x.changes).reduce((n,v)=>{assert.equal(v.resource,'stones');assert.equal(v.after-v.before,v.change);return n-v.change},0)
 assert.equal(debited,r.budget);assert.equal(debited,r.spent)
 for(const fight of r.fights){const key=[r.label,r.budget,fight.floor].join('/'),prev=clusters.get(key);if(prev)assert.equal(fight.enemyHash,prev);clusters.set(key,fight.enemyHash)}
}
assert(d.pair.length>=2)
for(const p of d.pair){assert.equal(p.comparison,'matched');assert.deepEqual(p.forecast,p.actual);assert.equal(p.beforeUse+1,p.afterUse);assert.equal(p.final.contract,id);assert.equal(p.final.slots.weapon,id)}
assert.deepEqual(d.scrap.paid.changes.map(x=>[x.resource,x.change]),[['stones',-12],['herb:green_spirit_grass',-1]])
assert.deepEqual(d.scrap.refund.changes.map(x=>[x.resource,x.change]),[['essence',2]])
assert(d.scrap.oneReturn&&d.scrap.protectedInvested===5)
const phase=d.phases.find(x=>x.donor)
const paidStars=phase.items.filter(x=>x.kind==='star'),untouched=phase.items.filter(x=>x.kind==='enhance').at(-1)
assert.equal(phase.items.length,23);assert.equal(paidStars.length,4)
for(const row of paidStars){
 assert(row.payment.changes.some(x=>x.resource==='essence'&&x.change<0))
 for(const [i,ab] of row.shadowAblation.entries()){
  assert.equal(ab.enemyHash,untouched.sims[i].enemyHash);assert(Math.abs(ab.openingEchoRate-untouched.sims[i].openingEchoRate)<1.e-10)
  assert.equal(ab.openingEcho,untouched.sims[i].openingEcho);assert.equal(ab.ticks,untouched.sims[i].ticks)
 }
}
assert(d.scan.length>0&&d.favourable?.check.comparison==='matched'&&d.favourable.positive>0)
assert(d.favourable.sample.other.ticks<d.favourable.sample.old.ticks&&d.favourable.restored.contract===id)
assert.deepEqual(d.favourable.actual,d.favourable.entry.after)

assert.equal(phase.plateau.filter(x=>x.equalOpening).length,0)
assert(phase.plateau.some(x=>x.sameAtAllMeasuredEnds),'terminal ties should not become promised wins')
const reunions=[]
for(const mode of ['traditional','deep']){const v=await read('natural-return-'+mode+'.json')
 assert.equal(v.atStart.phase,'projection');assert(!v.invalid.ok);assert(v.held.ok)
 assert.equal(v.final.id,id);assert.equal(v.final.phase,'body');assert.equal(v.final.scars.length,9)
 assert.equal(v.final.scars.filter(x=>x.choice==='taken').length,mode==='deep'?9:0)
 if(mode==='deep')assert.equal(v.final.installed.sources.length,9);else assert(!v.final.installed)
 const draws=v.receipts.filter(x=>x.via==='paid-draw');assert(draws.length);assert(draws.some(x=>x.ids.includes('relic_wooden_sword')))
 for(const a of draws)assert.equal(a.before-a.after,3000)
 reunions.push({mode,elapsedHours:v.elapsedHours,draws:draws.length,cost:draws.length*3000,choices:v.final.scars.map(x=>x.choice)})}
const ep=await read('epoch-same-archive.json');assert.equal(ep.length,2)
assert.equal(ep[0].source,ep[1].source);assert.deepEqual(ep[0].observed,ep[1].observed)
assert(!ep[0].ok&&ep[0].reason==='epoch-eligibility'&&ep[1].ok&&ep[1].selected===id)
assert.equal(ep[1].view.wrongName,null)
const price=await read('v824-price-recheck/price-table.json'),oldPay=await read('v824-price-recheck/A-actual-debits.json')
assert.equal(price.catalogueByRealm.flatMap(x=>x.washAll).length,588);assert.equal(oldPay.ledger.length,46)
console.log(JSON.stringify({journeys,reunions,samePrice:{arms:d.rows.length,fights:d.rows.flatMap(x=>x.fights).length,verifiedRematches:d.pair.length+1,swapScan:d.scan.length,favourable:d.favourable.positive,fullTraining:d.phases.length*22,oldMaskedStars:4,nowMaskedOpeners:0},unmodifiedPriceRows:588,priorReceiptReplay:46},null,2))
