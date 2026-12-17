// node docs/development/V8-26B/matrix/verify.mjs --check /outside/matrix/accepted [--negative]
// Without --write this does not modify anything. --negative deliberately corrupts an input hash in memory and must be rejected for the right reason.
import assert from 'node:assert/strict'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {arms,dirs,groups,hash,seedFor,donors} from './cases.mjs'
import {describe,groupBy,gkey,unit,won,sum,quant,paired} from './stats.mjs'
import {eligible,exposed} from './criteria.mjs'
import {load,contextKey,rowKey,write,here,json} from './io.mjs'
export const active=arms.filter(x=>x.tag==='studied'||x.tag==='hybrid'),common=r=>r.policy==='practised'||r.policy==='occasional'
export function audit(d){
 const {rows,samples,enemies,parts,schedule}=d
 assert.equal(hash(schedule.schedule),schedule.id,'schedule integrity')
 assert.deepEqual(new Set(schedule.schedule.map(r=>r.context)),new Set(groups))
 const unique=new Set(rows.map(rowKey));assert.equal(unique.size,rows.length,'duplicate recorded specimen')
 assert.equal(rows.length,16752,'missing or extra primary measurement');assert(rows.every(x=>['won','slain','timeout'].includes(x.reason)),'unknown terminal status');assert.equal(samples.length,33);assert.equal(new Set(samples.map(s=>s.b.id)).size,samples.length)
 const cash=Object.keys(samples[0].remaining),head=samples.find(x=>x.b.tag==='studied'),chargedKeys=new Set
 for(const s of samples){
  assert.equal(s.learner,head.learner)
  if(s.b.tag==='traditional'){assert.equal(s.prior.length,0);assert.equal(s.body?.study26??null,null);continue}
  const fits=s.prior.filter(x=>x.command.type==='study'&&x.command.action.kind==='learn')
  assert.equal(fits.length,6);assert.equal(new Set(fits.map(x=>x.command.action.sourceId)).size,6)
  assert.equal(s.body?.study26?.key??null,s.b.key,'unfitted or wrong learner')
  if(s.b.key){assert.equal(s.body.study26.recipientId,s.learner);assert.equal(s.body.study26.originId,s.donorIds[s.b.key]);chargedKeys.add(s.b.key)}
  assert.deepEqual(s.paidFrom,head.paidFrom);assert.deepEqual(s.remaining,head.remaining,'unequal actual material spend for capitalised arms')
 }
 assert.equal(chargedKeys.size,6)
 const byCase=groupBy(rows,gkey),base=rows.filter(common),matched=groupBy(base,r=>unit(r)),seen=new Set
 for(const [k,rs] of matched){
  assert.equal(rs.length,arms.length)
  assert.equal(new Set(rs.map(r=>r.enemy)).size,1,'paired enemy changed');assert.equal(new Set(rs.map(r=>r.seed)).size,1,'paired seed changed')
  if(new Set(rs.map(r=>r.play.tape)).size!==1)throw Error('wrong-paired-control-fingerprint:'+k)
 }
 const cells=[],coverage=[]
 for(const t of schedule.schedule)for(const block of ['validation','heldout']){
  const ck=t.context+':'+block,floor=t[block],m=enemies[floor],z=base.filter(r=>contextKey(r)===ck)
  assert(eligible(t.context,m),'illegal pressure assignment '+ck)
  assert.equal(z.length,30*arms.length);assert.equal(new Set(z.map(r=>r.floor)).size,1);assert.equal(z[0].floor,floor);assert(z.every(r=>r.realm===t.realm&&r.enemy===m.enemyDigest))
  const nc=rs=>new Set(rs.map(r=>r.play.tape)).size
  for(const b of arms){
   const cell=byCase.get(ck+':'+b.id+':common')
   assert.equal(cell?.length,30);assert.equal(nc(cell),30);assert.equal(new Set(cell.map(r=>r.play.path)).size,30,'phantom input independence');assert.equal(new Set(cell.map(r=>r.play.applied)).size,30)
   for(const r of cell){assert.equal(r.seed,seedFor(block,floor,r.rep,r.policy));assert(Number.isFinite(r.hp)&&Number.isFinite(r.taken)&&Number.isFinite(r.damage));assert.equal(m.bodies,r.killed+r.standing+r.reserve)}
   cells.push({context:t.context,block,floor,realm:t.realm,build:b.id,...describe(cell)})
   for(const mode of ['none','idle']){assert.equal(byCase.get(ck+':'+b.id+':'+mode)?.length,1)}
  }
  const both=groupBy(z,r=>r.rep),swing=[...both.values()].filter(a=>a.some(won)&&a.some(r=>!won(r))),phys=z.filter(r=>exposed(t.context,r))
  coverage.push({context:t.context,block,floor,realm:t.realm,name:m.name,bodies:m.bodies,armor:m.armor,maxPoise:m.poise,chasers:m.chasers,casters:m.casters,n:z.length,
   differentControls:nc(z),differentSeeds:new Set(z.map(r=>r.seed)).size,exposed:phys.length,physicalDistinctControls:nc(phys),
   mixedInputPairs:swing.length,pairedInputs:both.size,saturated:swing.length===0,allWins:z.filter(won).length,
   nativeVolleyRuns:z.filter(r=>r.abilities.volleyEmissions>0).length,maxPursuit:Math.max(...z.map(r=>r.abilities.peakObservedChaserSpeed)),
   shortest:z.reduce((a,b)=>Math.min(a,b.ticks),Infinity),longest:z.reduce((a,b)=>Math.max(a,b.ticks),0)})
  for(const r of z)seen.add([r.floor,r.realm,r.seed,r.play.tape].join('/'))
 }
 const effects=[],adaption=[],blind=[],passive=[]
 for(const t of schedule.schedule)for(const block of ['validation','heldout']){
  const ck=[t.context,block].join(':'),get=(id,mode='common')=>byCase.get([ck,id,mode].join(':'))
  for(const b of active){
   effects.push({context:t.context,block,floor:t[block],build:b.id,key:b.key,...paired(get(b.id),get(b.id+'-bare'))})
   const a=get(b.id,'adaptive'),f=get(b.id,'fixed-adaptive')
   assert.equal(a.length,10);assert.equal(f.length,10)
   adaption.push({context:t.context,block,floor:t[block],build:b.id,commands:sum(a,r=>r.play.adapted),...paired(a,f)})
  }
  for(const b of [...active,arms.find(x=>x.tag==='traditional')]){
   const auto=get(b.id,'none')[0],idle=get(b.id,'idle')[0],fixed=get(b.id)
   passive.push({context:t.context,block,build:b.id,auto:{win:won(auto),hp:auto.hp,ticks:auto.ticks},idle:{win:won(idle),hp:idle.hp,ticks:idle.ticks},activeWins:fixed.filter(won).length,activeN:fixed.length})
  }
  const selected=[]
  for(let rep=0;rep<30;rep++){
   const b=active[seedFor('blind',t[block],rep,'fit')%active.length]
   const r=get(b.id).find(r=>r.rep===rep)
   selected.push({build:b.id,rep,reason:r.reason,ticks:r.ticks,pairSeed:r.seed,fitSeed:seedFor('blind',t[block],rep,'fit')})
  }
  const preregisteredSelector=active.map(b=>({id:b.id,w:byCase.get([t.context,'validation',b.id,'common'].join(':')).filter(won).length})).sort((a,b)=>b.w-a.w||a.id.localeCompare(b.id))[0].id
  const compared=selected.map(s=>get(s.build).find(v=>v.rep===s.rep)),trained=get(preregisteredSelector)
  blind.push({context:t.context,block,floor:t[block],n:selected.length,w:selected.filter(r=>r.reason==='won').length,publicChosenArm:preregisteredSelector,
    selectedOn:'validation only; lexical tie break; in-sample regular selector on validation, heldout as independent test',chosenVersusBlind:paired(trained,compared),samples:selected})
 }
 const hybrids=[]
 for(const h of active.filter(x=>x.tag==='hybrid'))for(const t of schedule.schedule)for(const block of ['validation','heldout']){
    const [parentA,parentB]=h.id.split('+'),ck=[t.context,block],all=id=>byCase.get([...ck,id,'common'].join(':'))
    const A=new Map(all(parentA).map(r=>[r.rep,r])),B=new Map(all(parentB).map(r=>[r.rep,r]))
    let betterThanBoth=0,losesToBoth=0,differentNativeVsBoth=0,oneParentBetter=0
    for(const r of all(h.id)){const a=A.get(r.rep),b=B.get(r.rep);assert(r.play.tape===a.play.tape&&a.play.tape===b.play.tape)
      betterThanBoth+=Number(won(r)&&!won(a)&&!won(b));losesToBoth+=Number(!won(r)&&won(a)&&won(b))
      differentNativeVsBoth+=Number(r.contactShape!==a.contactShape&&r.contactShape!==b.contactShape);oneParentBetter+=Number(!won(r)&&(won(a)||won(b)))}
    hybrids.push({build:h.id,parentA,parentB,context:t.context,block,n:30,betterThanBoth,losesToBoth,differentNativeVsBoth,oneParentBetter})
 }
 const reverse=[],poss=[],weak=[],pareto=[],duplicates=[]
 const blockWins=(b,g,q)=>cells.find(c=>c.context===g&&c.block===q&&c.build===b)
 for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
   const a=active[i].id,b=active[j].id,delta=(g,k)=>blockWins(a,g,k).w-blockWins(b,g,k).w
   const mapRows= z=>new Map(base.filter(v=>v.build===z).map(v=>[unit(v),v])),A=mapRows(a),B=mapRows(b)
   let sameOutcome=0,sameNative=0;for(const [u,x] of A){const y=B.get(u);sameOutcome+=Number(won(x)===won(y));sameNative+=Number(x.contactShape===y.contactShape)}
   if(sameNative===A.size||sameOutcome===A.size)duplicates.push({a,b,n:A.size,sameOutcome,sameNative})
   const D=groups.map(g=>({g,v:delta(g,'validation'),h:delta(g,'heldout')}))
   const all=D.flatMap(z=>[z.v,z.h])
   for(const sign of [1,-1]){
    if(all.some(k=>k*sign>0)&&all.every(k=>k*sign>=0))weak.push(sign===1?[a,b]:[b,a])
    const better=sign===1?a:b,worse=sign===1?b:a
    const allobj=groups.flatMap(g=>['validation','heldout'].map(q=>{const x=blockWins(better,g,q),y=blockWins(worse,g,q)
     const am=byCase.get([g,q,better,'common'].join(':')),bm=new Map(byCase.get([g,q,worse,'common'].join(':')).map(z=>[z.rep,z]))
     const joint=am.filter(z=>won(z)&&won(bm.get(z.rep))).map(z=>bm.get(z.rep).ticks-z.ticks)
     return [(x.w-y.w),x.medianHp-y.medianHp,x.medianKills-y.medianKills,quant(joint)]})).flat().filter(x=>x!==null)
    if(allobj.some(x=>x>0)&&allobj.every(x=>x>=0))pareto.push([better,worse])
   }
   for(const u of D)for(const v of D)if(u.v>0&&v.v<0){
    const replicated=u.h>0&&v.h<0,score=Math.min(u.v,-v.v,replicated?u.h:Infinity,replicated?-v.h:Infinity)
    poss.push({a,b,favour:u.g,against:v.g,validation:[u.v,v.v],heldout:[u.h,v.h],replicated,score})
   }
 }
 poss.sort((a,b)=>Number(b.replicated)-Number(a.replicated)||b.score-a.score||a.a.localeCompare(b.a)||a.b.localeCompare(b.b))
 const distinct=new Set();for(const r of poss){const k=[r.a,r.b].join('/');if(distinct.has(k))continue;distinct.add(k)
  const k2=(g,block,id)=>[g,block,id,'common'].join(':')
  if(reverse.length<12){r.details={};for(const g of [r.favour,r.against])for(const block of ['validation','heldout'])r.details[g+':'+block]=paired(byCase.get(k2(g,block,r.a)),byCase.get(k2(g,block,r.b)))}
  reverse.push(r)
 }
 const study=active.map(b=>{const x=base.filter(r=>r.build===b.id);return {id:b.id,key:b.key,
  fights:x.length,paidEventRuns:x.filter(r=>r.studied.events).length,paidHitRuns:x.filter(r=>r.studied.hits).length,
  actualContactHits:sum(x,r=>r.studied.hits),actualContactDamage:sum(x,r=>r.studied.damage),nativeInterceptions:sum(x,r=>r.studied.intercepted)}})
 const coverageByGroup=Object.fromEntries(groups.map(g=>[g,{differentExposedControls:sum(coverage.filter(r=>r.context===g),r=>r.physicalDistinctControls),
   inputPairsWithSplitWins:sum(coverage.filter(r=>r.context===g),r=>r.mixedInputPairs),
   hasPublicAndHeldWinsAndLosses:coverage.filter(r=>r.context===g).every(r=>r.allWins>0&&r.allWins<r.n)}]))
 const allWinner=active.filter(b=>active.every(other=>groups.every(g=>['validation','heldout'].every(k=>blockWins(b.id,g,k).w>=blockWins(other.id,g,k).w)))).map(b=>b.id)
 const summary={schedule:schedule.id,counts:{actualRows:rows.length,common:base.length,pairedDistinctConditionInputs:seen.size,uniqueAssignedSeedValues:new Set(rows.map(r=>r.seed)).size,nonzeroControlSeedValues:new Set(rows.filter(r=>!['none','idle'].includes(r.policy)).map(r=>r.seed)).size,uniquePlannedTapesAcrossAll:new Set(rows.map(r=>r.play.tape)).size,uniqueAppliedInputPrefixesAcrossAll:new Set(rows.map(r=>r.play.applied)).size,uniqueOpponentFingerprints:new Set(rows.map(r=>r.enemy)).size,scenarios:coverage.length,
    highestConcurrentFlights:Math.max(...rows.map(r=>r.peak)),realLearningInterceptions:sum(rows,r=>r.studied.intercepted),fixedAuto:rows.filter(r=>r.policy==='none').length,manualIdle:rows.filter(r=>r.policy==='idle').length,adaptive:rows.filter(r=>r.policy==='adaptive').length,matchedAdaptive:rows.filter(r=>r.policy==='fixed-adaptive').length,
    recordedIndependentStores:rows.filter(r=>r.credited).length,totalWins:rows.filter(won).length,slain:rows.filter(r=>r.reason==='slain').length,timeout:rows.filter(r=>r.reason==='timeout').length},
  controls:{active:active.length,armCount:arms.length,heldSources:chargedKeys.size,allTrainedSpend:Object.fromEntries(cash.map(k=>[k,head.paidFrom[k]-head.remaining[k]])),
   reversals:reverse.length,replicatedReversals:reverse.filter(x=>x.replicated).length,weakWinOnlyDominations:weak.length,weakAbsoluteMultiObjectiveDominations:pareto.length,universalWinOnlyWinners:allWinner},
  criteria:{allSixThirtyDistinctPressureExposed:Object.values(coverageByGroup).every(g=>g.differentExposedControls>=30),atLeastFourScenarioReversals:reverse.length>=4,coverageByGroup},
  study,coverage,cells,effects,adaption,passive,blind,hybrids,duplicates,reversals:reverse,weakWinOnly:weak,weakPareto:pareto}
 return summary
}
export async function check(out,opts={}){
 const d=await load(out)
 if(opts.negative){const r=d.rows.find(common);r.play.tape='deliberately altered';let caught;try{audit(d)}catch(e){caught=e}assert(caught?.message.startsWith('wrong-paired-control-fingerprint:'),'wrong or untripped negative');console.log(JSON.stringify({rejected:caught.message}));return}
 const report=audit(d)
 const fingerprint=hash([...d.rows].sort((a,b)=>rowKey(a)<rowKey(b)?-1:1).map(r=>hash(r)))
 report.canonicalRawSHA256=fingerprint
 try{const record=await json(join(here,'record.json'));assert.equal(fingerprint,record.canonicalRawSHA256,'published physical record changed');assert.deepEqual(report.counts,record.counts)}catch(e){if(e.code!=='ENOENT')throw e}
 if(opts.write)await write(join(out,'analysis.json'),report)
 assert(report.criteria.allSixThirtyDistinctPressureExposed,'missing genuine pressure exposures')
 assert(report.criteria.atLeastFourScenarioReversals,'fewer than four realized environmental reversals')
 console.log(JSON.stringify({counts:report.counts,controls:report.controls,coverage:report.coverage.map(x=>[x.context,x.block,x.floor,x.realm,x.exposed,x.allWins,x.mixedInputPairs]),reversals:report.reversals.slice(0,4).map(({a,b,favour,against,validation,heldout})=>({a,b,favour,against,validation,heldout}))}))
 return report
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const a=process.argv.slice(2),i=a.indexOf('--check');assert(i>=0&&a[i+1]);await check(resolve(a[i+1]),{negative:a.includes('--negative'),write:a.includes('--write')})}
