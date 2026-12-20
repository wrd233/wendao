import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join,isAbsolute,relative,sep} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
const argv=process.argv.slice(2),arg=(k,d)=>argv.includes(k)?argv[argv.indexOf(k)+1]:d
const out=arg('--check'),base=arg('--base',process.env.BASE_SOURCE),negative=argv.includes('--negative'),summary=arg('--summary')
const source=fileURLToPath(new URL('../../../../',import.meta.url)),sha=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex')
assert(isAbsolute(out)&&relative(source,out).startsWith('..'+sep),'--check ABSOLUTE_EXTERNAL_GROWTH_DIR')
const json=async p=>JSON.parse(await readFile(p,'utf8'))
const declared=await readFile(new URL('./seeds-before-tuning.json',import.meta.url),'utf8');assert.equal(sha(declared),'62a5906020cca51c7efd1b39c7b9c0ab8aa11c5d11873a3e03a01a1cfcdf8a09')
const held=JSON.parse(declared).seeds,dev=JSON.parse(declared).development,routes=JSON.parse(declared).routes
const game=async tree=>{const {engine}=await import(pathToFileURL(join(tree,'docs/development/V8-22B/combat/api.mjs')).href);return engine("export {readLifetime} from './src/engine/natalCraft/lifetime/core'")}
const final=await game(source),baseline=base?await game(base):null
const results=[];let nativeReplays=0,nextEpochs=0,matchedFitted=0,readbacks=0,checkedPrices=0
function debits(receipt,where){
 const {changes,quote,quoted}=receipt
 if(!changes)return
 for(const l of changes)assert.equal(l.after-l.before,l.change,'nonlinear debit at '+where)
 if(quote||quoted){const q=quote??quoted
  for(const k of ['stones','essence','spirit'])assert.equal(q[k],changes.find(l=>l.resource===k)?.change??0,'growth-price-different-at-confirm:'+where)
  checkedPrices++
 }
}
for(const [phase,seeds,engine] of [['baseline',[17],baseline],['extension',[...dev,...held],final]]){
 for(const seed of seeds)for(const route of routes){
  if(arg('--case')&&arg('--case')!==[phase,route,seed].join('-'))continue
  const leaf=join(out,[phase,route,seed].join('-')),note=await json(join(leaf,'route-summary.json')),
    saves=await json(join(leaf,'route-saves.json')),fights=await json(join(leaf,'route-battles.json')),
    rows=(await readFile(join(leaf,'route.jsonl'),'utf8')).trim().split('\n').map(s=>JSON.parse(s))
  assert.equal(note.seed,seed);assert.equal(note.route,route);assert.equal(note.phase,phase)
  assert.equal(note.end.realm,11,'life-ascension-not-reached:'+leaf)
  const closed=note.singleLifeChecks.return;assert.deepEqual(closed.before,[11,0,1]);assert.deepEqual(closed.after,[0,1,1]);nextEpochs++
  const req=['seed','route','life','stage','worldMs','activeMs','floor','objectId','event','cost','delta','source']
  let prev=0
  for(const r of rows){assert(req.every(k=>Object.hasOwn(r,k)));assert(r.seed===seed&&r.route===route&&r.life>=1&&r.stage>=0&&r.worldMs>=prev&&r.activeMs<=r.worldMs+1&&typeof r.source==='string');prev=r.worldMs
    // The negative fixture tampers with the raw quote only, not the durable debit or any save.
    if(negative&&r.event==='craft'&&r.data.quote?.stones<0)r.data.quote.stones--
    if(r.data.changes)debits(r.data,leaf+'/'+r.event)
  }
  assert(rows.some(r=>r.event==='node')&&rows.some(r=>r.event==='meditate')&&rows.some(r=>r.event==='second-meditation'))
  for(const k of ['new','first-drop','first-personal-temper','first-major','golden-core','ascension','reentry','next-life-started'])assert(saves[k],'required milestone:'+leaf+'/'+k)
  for(const [k,cp] of Object.entries(saves)){
    assert.equal(sha(cp.bytes),cp.digest,'raw-checkpoint-digest:'+k)
    assert.equal(cp.rngBeforeAudit,cp.rngAfterAudit);assert(cp.readback)
    if(engine){const s=engine.parseSave(cp.bytes,JSON.parse(cp.bytes).lastSavedAt);assert(s,'failed V21 checkpoint: '+k)
     const physical=engine.readLifetime(s).items.find(o=>o.id===cp.objectId)??null
     for(const field of ['id','phase','owner','holder','stars','refine','used','scars','installed','study26'])assert.deepEqual(physical?.[field],cp.object?.[field],k+':'+field)
     readbacks++
    }
  }
  assert.equal(saves.new.participant.life,1);assert.equal(saves.reentry.participant.life,2)
  assert.equal(saves.ascension.object.phase,'body');assert.equal(saves.reentry.object?.phase,'projection')
  const craft=rows.filter(r=>r.event==='craft'),research=craft.find(r=>r.data.request?.type==='study'&&r.data.request?.action?.kind==='learn'),
    sought=rows.find(r=>r.event==='reunion-result');assert(sought)
  if(route==='traditional'){
   assert(!research&&!note.learned);assert.equal(saves.ascension.object.installed,undefined)
   assert(saves.ascension.object.scars.every(s=>s.choice!=='taken'));assert.equal(saves.ascension.object.stars,5);assert.equal(saves.ascension.object.refine,10)
  }
  if(route==='adaptive'){
   const sw=rows.find(r=>r.event==='choose-body');assert(sw&&sw.objectId!==saves.new.objectId);assert.equal(saves.ascension.objectId,sw.objectId)
   assert(fights.some(x=>x.manual&&x.inputs.length)&&fights.some(x=>!x.manual))
  }
  if(route==='free'&&phase==='extension'){
   assert(note.learned&&research&&research.data.quote.stones===-48&&research.data.quote.essence===-4)
   const fit=saves['first-study'];assert(fit?.fitted?.recipientId===saves.new.objectId&&fit.fitted.originId!==fit.objectId)
   const sourceSave=final.parseSave(fit.bytes,JSON.parse(fit.bytes).lastSavedAt),sourceLedger=final.readLifetime(sourceSave),offered=sourceLedger.items.find(x=>x.id===fit.fitted.originId)
   assert(offered?.phase==='body'&&offered.holder==='self'&&offered.owner==='self'&&offered.species==='relic_silk_sword')
   assert(sourceLedger.contract===fit.objectId&&Object.values(sourceLedger.slots).includes(fit.objectId))
   const studyRow=rows.find(r=>r.event==='study-fitted');assert(studyRow.data.trial.before&&studyRow.data.trial.after&&!studyRow.data.trial.reason)
   const shaped=saves['three-thunder-personal-shape'];assert.equal(shaped.object.installed.sources.length,3)
   assert.equal(saves.ascension.object.scars.filter(s=>s.choice==='taken').length,3)
   assert(fights.some(f=>f.opening?.living?.some(x=>x.objectId===fit.objectId&&x.study26?.key==='silk-recall')))
   assert(fights.some(f=>f.opening?.living?.some(x=>x.objectId===fit.objectId&&x.sources?.length===3&&x.study26?.key==='silk-recall')))
   assert.equal(saves.reentry.fitted,null)
   if(sought.data.returned)assert.deepEqual(saves['reunited-same-original'].fitted,fit.fitted)
   matchedFitted++
  }
  for(const f of fights){
   assert(Number.isInteger(f.result.ticks)&&f.result.ticks>=0&&f.opening.fingerprint===f.setup&&f.opening.enemy.name===f.opponent)
   if(f.gear.phase==='body')assert.equal(f.usedAfter,f.usedBefore+1,'not the physical participant:'+leaf)
   assert(f.manual===!f.opening.auto)
   if(engine){const actual=engine.runInkDuel(f.opening,f.inputs);assert.equal(sha(actual),f.outcomeDigest,'issued-replay-diverges:'+leaf+':'+f.floor)
    assert.equal(actual.won,f.result.won);assert.equal(actual.ticks,f.result.ticks);nativeReplays++}
  }
  const losses=fights.filter(x=>x.life===1&&!x.result.won),payments=Object.create(null)
  for(const row of craft)for(const d of row.data.changes)if(d.change<0)payments[d.resource]=(payments[d.resource]??0)-d.change
  let side=null
  if(!losses.length)side=await json(join(leaf,'reachable-challenge.json'))
  else {assert(rows.some(r=>r.event==='adjust-after-loss'));assert(fights.some((x,i)=>x===losses[0]&&fights[i+1]?.floor===x.floor&&x.manual!==fights[i+1]?.manual))}
  results.push({phase,route,seed,holdout:held.includes(seed),firstLifeWorldSeconds:note.end.time,worldSecondsThroughReentry:Math.round(rows.at(-1).worldMs/1000),
   activeSecondsThroughReentry:Math.round(rows.at(-1).activeMs/1000),firstLoss:losses[0]?.floor??null,
   reachedSecondLife:true,nativeFights:fights.length,manual:fights.filter(x=>x.manual).length,
   paidCasts:craft.length,payments,inscriptionGuardSpirit:rows.filter(r=>r.event==='guard-inscription').reduce((n,r)=>n+(r.cost.spirit??0),0),
   paidReunionDrawStones:rows.filter(r=>r.event==='seek-original').reduce((n,r)=>n+(r.cost.stones??0),0),contract:saves.ascension.objectId,learned:note.learned,rights:saves.ascension.object.scars.length,taken:saves.ascension.object.scars.filter(s=>s.choice==='taken').length,
   reunited:sought.data.returned,waitingVisits:sought.data.visits,paidTenDraws:sought.data.paidDraws,challengeIfNeeded:side?.tries?.length??null})
 }
}
const tables=[]
let independentlyPricedFights=0
function fightCheck(engine,s,f){
 if(!engine)return
 assert.equal(sha(f.openingInput.enemy),f.enemyHash)
 const rebuilt=engine.makeHordeSetup(s,{form:'sword',auto:f.auto,stance:'A'},f.floor)
 assert.equal(rebuilt.fingerprint,f.setup,'training save/rebuilt setup diverged at F'+f.floor)
 const a=engine.stepArena(engine.createArena(rebuilt),engine.ARENA_LIMIT),r=engine.inkResult(a)
 assert.deepEqual([r.won,r.ticks,r.hp,r.enemyHp],[f.won,f.ticks,f.hp,f.remaining],'training actual terminal')
 assert.equal(sha(a.log.filter(x=>x.actual>0)),f.fullImpactDigest,'training hit ledger')
 independentlyPricedFights++
}
for(const phase of (argv.includes('--routes-only')?[]:['baseline','extension'])){
 const engine=phase==='extension'?final:baseline;const r=await json(join(out,'audit-'+phase,'training.json'));assert.equal(r.phase,phase)
 const w=r.ladders.filter(k=>k.species==='relic_wooden_sword')
 assert.equal(w.length,3)
 for(const s of r.ladders){
  const nativePos=s.serial.filter(x=>['enhance','star','refine','quality'].includes(x.label));assert.equal(nativePos.length,22)
  if(s.species==='relic_wooden_sword')assert(nativePos.every(x=>x.transaction.ok))
  for(const p of s.serial){if(p.transaction?.ok)debits(p.transaction,phase+'/ladder');const start=engine?.parseSave(p.savedOpening,JSON.parse(p.savedOpening).lastSavedAt);for(const f of p.fights)fightCheck(engine,start,f)
   for(const q of p.fights)for(const v of Object.values(q.channels))assert(v.hits===0?v.first===null&&v.hp===0:v.first.actual>0&&v.hp>=v.first.actual)
  }
 }
 assert.equal(r.expert.length,4)
 for(const x of r.expert){
   assert.equal(x.calibration.walletInjected,false);assert.equal(x.serial.length,6)
   assert.equal(x.serial[3].stats.forge,3);assert.equal(x.serial[4].stats.swordSpirit,'blood');assert.equal(x.serial[5].stats.swordSpirit,null)
   for(const p of x.serial){if(p.transaction){assert(p.transaction.ok);debits(p.transaction,'expert:'+x.species)}
     const start=engine?.parseSave(p.savedOpening,JSON.parse(p.savedOpening).lastSavedAt);for(const f of p.fights)fightCheck(engine,start,f)
   }
 }
 const families=new Set(r.budget.map(x=>x.label))
 if(phase==='extension'){
  assert.equal(families.size,5)
  for(const tag of families){const cluster=r.budget.filter(x=>x.label===tag);assert.deepEqual(cluster.map(x=>x.mode).sort(),['deep','light','traditional','zero'])
   for(const x of cluster){assert.equal(x.origin,cluster[0].origin);assert.deepEqual(x.allocated,cluster[0].allocated)
    const start=final.parseSave(x.savedOpening,JSON.parse(x.savedOpening).lastSavedAt);for(const f of [...x.fights,...x.manualNoInput])fightCheck(final,start,f)
    for(const p of x.acts)if(p.ok)debits(p,'allocation:'+tag)
    for(const p of x.fights)assert.equal(p.enemyHash,cluster[0].fights.find(k=>k.floor===p.floor)?.enemyHash)
    for(const l of x.spent)assert(-l.change<=(x.allocated[l.resource]??0))
    if(x.mode==='zero')assert.equal(x.spent.length,0)
   }
  }
 }
 tables.push({phase,ladders:r.ladders.length,ladderFights:r.ladders.flatMap(s=>s.serial.flatMap(x=>x.fights)).length,expertFights:r.expert.flatMap(x=>x.serial.flatMap(p=>p.fights)).length,equalAllowance:r.budget.length,
  equalAllowanceFights:r.budget.flatMap(s=>[...s.fights,...s.manualNoInput]).length})
}
assert(results.length=== (arg('--case')?1:21),'wrong number of source/route pairs');
const result={seedDeclaration:sha(declared),readbacks,nativeReplays,independentlyPricedFights,matchedFitted,checkedPrices,nextEpochs,tables,rows:results}
result.totals=Object.fromEntries(['baseline','extension'].map(phase=>{
 const r=results.filter(x=>x.phase===phase),sum=k=>r.reduce((n,x)=>n+Number(x[k]),0)
 return [phase,{paths:r.length,knownSeeds:[...new Set(r.map(x=>x.seed))].sort((a,b)=>a-b),firstLifeSuccess:sum('reachedSecondLife'),uidReunions:sum('reunited'),
   nativeFights:sum('nativeFights'),manual:sum('manual'),paidCasts:sum('paidCasts')}]
}))
if(summary){assert(isAbsolute(summary)&&relative(source,summary).startsWith('..'+sep));await writeFile(summary,JSON.stringify(result,null,2)+'\n')}
console.log(JSON.stringify({status:'passed',readbacks,nativeReplays,independentlyPricedFights,matchedFitted,checkedPrices,nextEpochs,tables}))
