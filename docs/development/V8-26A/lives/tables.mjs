// A compact human-facing view of comparison.json. Run lives.mjs --check on the complete raw
// directory first. Calculations below retain all 120 paired rows, including censored lives.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {profiles,holdouts} from './policies.mjs'
const dir=resolve(process.argv[2]??''),v=JSON.parse(await readFile(join(dir,'comparison.json')))
assert.equal(v.raw.length,120)
const dist=xs=>{const a=xs.filter(x=>x!==null&&Number.isFinite(x)).sort((a,b)=>a-b),at=p=>a.length?a[Math.min(a.length-1,Math.ceil(p*a.length)-1)]:null;return {observed:a.length,missing:xs.length-a.length,p50:at(.5),p90:at(.90)}}
const stat=(rows,arm)=>{const a=rows.map(x=>x.armAccounting[arm]);return {
  worlds:a.length,endingRealm:dist(a.map(x=>x.stage[0])),frontier:dist(a.map(x=>x.frontier)),reachedImmortal:a.filter(x=>x.stage[0]===11).length,
  firstProvenTrainingWorldMs:dist(a.map(x=>x.firstEffectiveInvestment)),firstFailureWorldMs:dist(a.map(x=>x.firstLoss)),
  encounters:a.reduce((t,q)=>t+q.encounters,0),losses:a.reduce((t,q)=>t+q.losses,0),retries:a.reduce((t,q)=>t+q.retries,0),
  firstSampledPaidWithoutImmediateResult:a.reduce((t,q)=>t+q.paidWithoutObservedImmediateChange.length,0),
  secondIntents:a.filter(x=>x.secondGoal).length,secondIntentNativeActs:a.filter(x=>x.secondRealAction).length,
  endingStones:dist(a.map(x=>x.owned.stones)),deliberatelyUnusedMs:dist(a.map(x=>x.unspentAttention)),
  voluntary:Object.fromEntries(Object.keys(a[0].voluntary).map(k=>[k,a.reduce((s,x)=>s+x.voluntary[k],0)])),
  regretIntents:a.reduce((t,q)=>t+q.regret.length,0),regretReturnsConfirmed:a.reduce((t,q)=>t+q.regret.filter(e=>e.confirmed).length,0),
  currentBarriers:[...new Set(a.flatMap(x=>x.endingGates.missing.map(g=>g.id)))].sort()}}
const name=x=>x.role+'-'+x.seed
const severity=(b,a)=>{for(const k of ['realmSteps','floor','losses','owned','stones','herbs']){
  const n=(b.delta[k]-a.delta[k])*(k==='losses'?-1:1);if(n)return n}return name(b)<name(a)?-1:name(b)>name(a)?1:0}
const dataset={};for(const p of Object.keys(profiles)){
 const all=v.raw.filter(x=>x.role===p);dataset[p]=Object.fromEntries(['base','adopt','ignore'].map(a=>[a,stat(all,a)]))
}
const selected=[],seenRoles=new Set(),seenSeeds=new Set(),eligible=v.raw.filter(x=>x.holdout&&(x.verdict==='unambiguous-benefit'||x.milestoneBenefits.length))
const allMeasured=x=>x.verdict==='unambiguous-benefit'&&x.allEndingInventoriesNotLower||x.milestoneBenefits.some(m=>m.allMeasuredDebitsNotHigher)
for(const condition of [x=>!seenSeeds.has(x.seed)&&!seenRoles.has(x.role),x=>!seenRoles.has(x.role),()=>true]){
 for(const x of [...eligible.filter(allMeasured),...eligible.filter(y=>!allMeasured(y))]){if(selected.length===6||selected.includes(x)||!condition(x))continue;selected.push(x);seenRoles.add(x.role);seenSeeds.add(x.seed)}
}
const prior=v.pilot.paired.map(z=>{const i=v.raw.find(x=>x.seed===z.seed&&x.role===z.profile).armAccounting.ignore
 const ix=s=>s[0]*4+s[1];return {...z,role:z.profile,delta:{realmSteps:ix(z.before.stage)-ix(i.stage),floor:z.before.floor-i.frontier,losses:z.before.losses-i.losses,stones:z.before.stones-i.owned.stones,owned:0,herbs:0}}})
const releaseWorst=v.raw.filter(x=>x.adopted&&x.verdict!=='unambiguous-benefit').sort(severity)
const pilotWorst=prior.filter(x=>x.delta.realmSteps<0||x.delta.floor<0||x.delta.losses>0||x.delta.stones<0).sort(severity)
const summary={
 schema:1,control:'120 paired worlds × 3 arms, 12 actual seeds; not 360 independent people',sourceSHA:createHash('sha256').update(await readFile(join(dir,'comparison.json'))).digest('hex'),
 rawCases:{worlds:v.raw.length,held:v.raw.filter(x=>x.holdout).length,legacy:v.legacy.count,commonPaired:v.realmComparisons.length,uniqueSeeds:[...new Set(v.raw.map(x=>x.seed))].length,
   distinctFirstV21:new Set(v.raw.map(x=>x.sameStart)).size,matchingBaseIgnoredEnd:v.raw.filter(x=>x.baseIgnoreSaveEqual).length},
 aggregate:Object.fromEntries(['base','adopt','ignore'].map(a=>[a,stat(v.raw,a)])),
 role:dataset,heldOut:{seeds:holdouts,strictAtEnd:v.positiveHeld.length,reachedSameMilestoneForLess:v.milestoneHeld.length,either:eligible.length,wholeMeasuredWalletAtOneOrBothEndpoints:eligible.filter(allMeasured).length,
 examples:selected.map(x=>({id:name(x),endingVerdict:x.verdict,milestone:x.milestoneBenefits.find(m=>m.allMeasuredDebitsNotHigher)??x.milestoneBenefits[0]??null,allEndingInventoriesNotLower:x.allEndingInventoriesNotLower,achievements:x.achievements,delta:x.delta,changed:x.adopted,evidence:'cohort-adopt/'+name(x)+'/route.jsonl'}))},
 worstPilot:pilotWorst.slice(0,3),worstFinal:releaseWorst.slice(0,4).map(x=>({id:name(x),delta:x.delta,verdict:x.verdict,achievements:x.achievements})),
 common:v.realmComparisons.map(x=>({route:x.route,seed:x.seed,life:x.life,hours:x.world/3600000,minutes:Number((x.active/60000).toFixed(3)),losses:x.losses,firstEffectiveInvestment:x.firstEffectiveInvestment,wood:x.wood})),
 singleChoiceCarry:v.singleCarry,thirdAndTenth:{law:v.thirdLifeLaw,changed:v.switchedLife,ten:v.decade}}
if(process.argv.includes('--csv')){
 console.log('role,seed,held,arm,realm,substage,frontier,first_observed_investment_world_ms,first_loss_world_ms,losses,retries,encounters,stones,end_herbs,end_sweeps,unspent_attending_ms,second_intent,second_action,ready_at_end,missing_gate_ids,save_sha')
 for(const pair of v.raw)for(const arm of ['base','adopt','ignore']){const x=pair.armAccounting[arm];console.log([pair.role,pair.seed,pair.holdout,arm,...x.stage,x.frontier,x.firstEffectiveInvestment??'',x.firstLoss??'',x.losses,x.retries,x.encounters,x.owned.stones,x.owned.loot,x.owned.sweeps,x.unspentAttention,x.secondGoal?.aim??'',x.secondRealAction?.action??'',x.endingGates.ready,x.endingGates.missing.map(y=>y.id).join('|'),x.saveSHA].join(','))}
}else console.log(JSON.stringify(summary,null,2))
