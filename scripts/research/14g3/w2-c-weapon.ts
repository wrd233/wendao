// Candidate comparisons. Project-source functions stay authoritative for all baseline figures.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {GRAND_DOMAINS,grandIdleStonesPerMin,grandRealmSpec} from '../../../src/data/grandTower'
import {GRAND_ABYSS_START,STAGES_PER_DOMAIN} from '../../../src/data/grandTowerContract'
import {enhanceMultiplierFor as raw,enhanceCumulativeCost as C,trainingPrice24 as price,MAX_LIFTED_ENHANCE as max} from '../../../src/engine/natalCraft/growth/training'
import {createGrandInitialState} from '../../../src/engine/saveEngine'
import {makeHordeSetup} from '../../../src/engine/towerFusion'
import {readLifetime,projectLifetime} from '../../../src/engine/natalCraft/lifetime/core'
import {getEffectiveCapsWithDao} from '../../../src/engine/realmCapEngine'
import {weaponMultiplier as alt,weaponConstitution,weaponEssencePolicy,bridgedEssenceRate,DEFAULT_SMOOTH_SHARE as selected} from './models/weapon'

const ORIGIN='14891402409462bacffde61cc5507634e59dd128'
const DOCREF='08931af07b60fa6d83053f03fa3de6587b73e279'
const git=(...args:string[])=>execFileSync('git',args,{encoding:'utf8'}).trim()
const srcTree=git('rev-parse','HEAD:src')
let sourceSha=git('rev-parse','HEAD')
try {if(srcTree===git('rev-parse',ORIGIN+':src'))sourceSha=ORIGIN}catch{/* shallow A+B checkout */}
assert.equal(git('status','--porcelain','--','src'),'','dirty src')
const seq=(lo:number,hi:number)=>Array.from({length:Math.max(0,hi-lo+1)},(_,i)=>lo+i)
const r=(x:number)=>Number(x.toFixed(8))
const rel=(a:number,b:number)=>r((a/b-1)*100)
const seed=41017, state=createGrandInitialState(seed), actualState={...state,realmIndex:2}
const shareChecks=[0,.35,selected,.85,1].map(share=>{
  const all=seq(0,max), nonAnchor=all.filter(n=>n>10&&n<200&&n%10!==0)
  const advantages=all.map(n=>rel(alt(n,share),raw(n)))
  const step=(n:number)=>rel(alt(n,share),alt(n-1,share))
  return {share,monotone:all.slice(1).every(n=>alt(n,share)>alt(n-1,share)),oldLevelsReduced:advantages.filter(x=>x<-.00001).length,
    maxOldLevelGainPct:Math.max(...advantages),atLevel:all[advantages.indexOf(Math.max(...advantages))],
    minOrdinaryPct:Math.min(...nonAnchor.map(step)),maxOrdinaryPct:Math.max(...nonAnchor.map(step)),
    minPulsePct:Math.min(...all.filter(n=>n>=20&&n<=200&&n%10===0).map(step)),
    maxPulsePct:Math.max(...all.filter(n=>n>=20&&n<=200&&n%10===0).map(step)),
    sameAnchors:all.filter(n=>n<=10||n%10===0||n>=200).every(n=>alt(n,share)===raw(n))}
})
assert(shareChecks.every(x=>x.monotone&&x.sameAnchors))
const changes=seq(0,max).map(n=>[n,raw(n),r(alt(n)),rel(alt(n),raw(n))])
// Fixed audit policy, not an inferred optimum or evidence of retention:
// domain 1 onboarding separate; all other regions use the same stone-only window.
const tests={ordinaryMinPct:.65,remainingPulseMinPct:3,remainingPulseMaxPct:8,
  priceShareRange:[.1,.8],openingShareRange:[.1,1.65],minMeaningfulRawGain:.005,
  minComparableEfficiency:1}
const domains=GRAND_DOMAINS.map((d,i)=>{
 const {startLevel:a,endLevel:b}=d,gate=grandRealmSpec(i),I=grandIdleStonesPerMin((i+1)*STAGES_PER_DOMAIN-1)
 const fee=C(b)-C(a), t=fee/I,g=gate.spiritStones/I, ratio=t/g,window=i===0?tests.openingShareRange:tests.priceShareRange
 const lo=a>0?a:0, endRaw=raw(b)/raw(lo), endAlt=alt(b)/alt(lo)
 const mid=Math.floor((a+b)/2), step=mid+1, next=price('enhance',step).stones
 // Give two independent clocks for a portfolio with no stones and a non-stone deficit.
 // WaitR is hypothetical time remaining on Q/spirit; using g and 2g is a sensitivity control.
 const wait=(cash:number,other:number,spend:number)=>Math.max(other,Math.max(0,gate.spiritStones+spend-cash)/I)
 const delta=(cash:number,other:number)=>wait(cash,other,next)-wait(cash,other,0)
 const realmFactor=grandRealmSpec(i+1).realmForce/gate.realmForce
 return {domain:i+1,name:d.name,from:a,to:b,stars:d.stars,rate49:r(I),price:fee,gearMin:r(t),breakMin:r(g),
   priceShare:r(ratio),window,stoneSharePass:ratio>=window[0]&&ratio<=window[1],rawEndGainPct:rel(endRaw,1),candidateEndGainPct:rel(endAlt,1),
   nextFrom:mid,nextPrice:next,nextGainRawPct:rel(raw(step),raw(mid)),nextGainCandidatePct:rel(alt(step),alt(mid)),
   nextStoneCostMin:r(next/I),extraWaitIfStoneBottleneck:r(delta(0,0)),
   extraWaitIfAnotherClockTwoBreakWindows:r(delta(0,2*g)),approxRealmFactor:r(realmFactor),
   // marginal utility comparison, not a budget multiplier: cap frontier damage is not this ratio.
   rawMarginalEfficiency:r((Math.log(raw(step)/raw(mid))/(next/I))/(Math.log(realmFactor)/g)),
   candidateMarginalEfficiency:r((Math.log(alt(step)/alt(mid))/(next/I))/(Math.log(realmFactor)/g))}
})
const traceLevels=[0,11,19,20,59,60,69,70,74,75,76,78,99,100,109,110,115,116,117,131,132,147,148,163,164,199,200,201,299,300,429,430]
const trace=traceLevels.filter(n=>n<=max).map(n=>({lv:n,raw:raw(n),alt:r(alt(n)),vsOldPct:rel(alt(n),raw(n)),
  ...(n>0&&{price:price('enhance',n).stones,oldStepPct:rel(raw(n),raw(n-1)),candidateStepPct:rel(alt(n),alt(n-1))})}))
const states=[{name:'zero',realm:1,stars:1,level:0,domain:1,best:0,tier:0,anvil:0,migr:0},
 {name:'mid',realm:4,stars:4,level:75,domain:4,best:164,tier:0,anvil:0,migr:0},
 {name:'domain-locked-overspine',realm:5,stars:5,level:160,domain:6,best:250,tier:7,anvil:5,migr:0},
 {name:'return-low-realm-owned-430',realm:1,stars:5,level:max,domain:1,best:0,tier:0,anvil:0,migr:0},
 {name:'migration-floor-only',realm:5,stars:1,level:5,domain:6,best:300,tier:0,anvil:0,migr:250},
 ...[200,300,max].map(level=>({name:'upper-'+level,realm:11,stars:5,level,domain:13,best:600,tier:7,anvil:5,migr:0}))]
const portfolios=states.map(s=>{
 const g={...createGrandInitialState(seed),realmIndex:s.realm,...(s.realm===11&&{ascensionCount:1}),bestTowerWave:s.best,towerPeakWave:s.best,
  ...(s.tier>0&&{daoTiers:{...state.daoTiers,gear_soul:s.tier}}),
  ...(s.anvil>0&&{reincarnationArtifacts:{owned:{kunlun_forge_anvil:s.anvil},pendingChoices:[]}}),
  ...(s.migr>0&&{legacyMigrationFloorCap:s.migr})}
 const book=readLifetime(g),o=book.items.find(b=>b.id===book.slots.weapon)!
 Object.assign(o,{stars:s.stars,enhance:s.level})
 Object.assign(g,projectLifetime(g,book))
 const old=weaponConstitution(g,o,s.domain,0),candidate=weaponConstitution(g,o,s.domain)
 const b=makeHordeSetup(g,{form:'sword',stance:'A',auto:true,ecology:true},s.realm===11?GRAND_ABYSS_START:(s.best+1)).budget!
 const ref={baseDps:r(b.baseDps),targetDps:r(b.targetDps),edge:r(b.channels.edge),X:r(b.X)}
 return {...s,old,candidate,rawTarget:ref,candidateSpineChangePct:rel(candidate.mainSpine,old.mainSpine),
  candidateExcessChange:r(candidate.excessRaw-old.excessRaw),rawCombatOverrideCase:'not-a-candidate-duel',
  zeroStateWrite:g.relicLifetime?.items.find(i=>i.id===o.id)?.enhance===s.level}
})
const essenceRows=[64,65,99,100,149,150,199,200,300,600,800].map(stage=>{
 const {old,monotone,surplus}=weaponEssencePolicy(actualState,stage),gateClosed=weaponEssencePolicy({...state,realmIndex:0,unlockedSystems:[]},stage).monotone
 const bridge=bridgedEssenceRate(actualState,stage)
 return {stage,v13PerMinute:r(old),candidatePerMinute:r(monotone),rampControl:r(bridge),rampMinsFor3star:bridge?r(price('star',3).essence/bridge):null,delta:r(surplus),gateClosed,
   oldMinsFor3star:old?r(price('star',3).essence/old):null,altMinsFor3star:monotone?r(price('star',3).essence/monotone):null,
   upperBoundExtraPer8EffectiveH:r(surplus*480),constantStageExtra30EffectiveDays:r(surplus*30*1440)}
})
const sweep=seq(1,800).map(stage=>weaponEssencePolicy(actualState,stage))
assert(sweep.every((x,i)=>!i||x.monotone>=sweep[i-1].monotone))
const bridges=seq(1,800).map(stage=>bridgedEssenceRate(actualState,stage))
const bridgeSum=bridges.reduce((a,b)=>a+b,0), oldSum=sweep.reduce((a,b)=>a+b.old,0)
const rampControl={fixture:'exactly one effective minute per stage 1..800, no other income',stageHalfWidth:8,oldTotal:r(oldSum),
  bridgeTotal:r(bridgeSum),difference:r(bridgeSum-oldSum),nonmonotoneSteps:bridges.filter((b,i)=>i>0&&b<bridges[i-1]).length}
assert(Math.abs(bridgeSum-oldSum)<1e-8)
// Read pinned external contract fixtures if fetched; do not install/copy the artifact or assume
// a historical paired test on V13 is a V15 outcome. Always run all production-source probes.
function a0(){
 const path='docs/design/14g/v13-stage165.csv'
 let rawText:string
 try{rawText=execFileSync('git',['show',DOCREF+':'+path],{encoding:'utf8',stdio:['ignore','pipe','ignore']})}
 catch{return {status:'not-fetched',source:DOCREF,path,reason:'Fetch contract ref for historical comparison; numerical probes above still execute.'}}
 const [header,...data]=rawText.trimEnd().split(/\r?\n/),cols=header.split(',')
 const rows=data.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[cols[i],v])))
 const cases=rows.filter(x=>[70,75,76].includes(+x.level)&&+x.realm===4&&
   ((x.guardians==='chen_yi+lu_weiyin'&&x.stance==='A')||(x.guardians==='lu_weiyin+bo_qing'&&x.stance==='B')))
 return {status:'historical source only; not rerun in V15',source:DOCREF,path,sha256:createHash('sha256').update(rawText).digest('hex'),rows:rows.length,
   controls:cases.map(x=>({lv:+x.level,stance:x.stance,team:x.guardians,cost:+x.cost,waitSec:+x.waitSeconds,ttkSec:+x.seconds,
     measuredWeapon:+x.weaponMultiplier,matchedRawImportDiff:r(raw(+x.level)-Number(x.weaponMultiplier))}))}
}
const a0Control=a0()
const funds=()=>{const s={...state,realmIndex:11},noId={stars:5},o={stars:5,species:'relic_wooden_sword'}
 return {capSameForExplicitPhysicalQuote:weaponConstitution(s,{...o,enhance:200},13).purchaseCap,
  realmDefault:getEffectiveCapsWithDao(s).weaponLevelCap,missingSpeciesPreviewIsRejectedInCandidate:
   (()=>{try{weaponConstitution(s,noId as never,13);return false}catch{return true}})()}}
console.log(JSON.stringify({referenceSha:ORIGIN,sourceSha,srcTree,seed,selected,tests,
 qualification:'Conditional matched-state comparisons. V15 primary/envelope proposals are not implemented production play.',
 versionedCaps:funds(),shareChecks,domains,trace,portfolios,essenceRows,essenceSweep:{stages:sweep.length,decliningCandidateSteps:0,rampControl},
 failures:{efficiencyBelowBreak:domains.filter(d=>d.candidateMarginalEfficiency<1).map(d=>d.domain),
    cheapestGainsBelowTarget:domains.filter(d=>d.nextGainCandidatePct<tests.minMeaningfulRawGain*100).map(d=>d.domain),
    slowestClosingShare:shareChecks.find(x=>x.share===1),permanentGlobalFaucetIncreases:essenceRows.filter(x=>x.delta>0).length},
 a0Control,levelAxis:{columns:['level','raw','candidate','changePct'],rows:changes}},null,2))
