// Red team; all states synthetic, all battles in copied setup, never grant a real clear.
// Run at repo root. stdout is a small deterministic JSON. No production writes.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {seededRandom} from '../../../src/utils/random'
import {GRAND_DOMAINS} from '../../../src/data/grandTower'
import {STAGES_PER_DOMAIN as N, toGrandStageRef} from '../../../src/data/grandTowerContract'
import {REINCARNATION_ARTIFACTS} from '../../../src/data/playerLoopContract'
import {LAWS} from '../../../src/data/laws'
import {DAO_IDS,DAO_LADDER} from '../../../src/data/daoLadder'
import {createInitialState,createGrandInitialState,serializeSave,parseSave} from '../../../src/engine/saveEngine'
import {migrateSaveToGrandTower600} from '../../../src/engine/grandMigration'
import {runInkDuel,ARENA_HZ} from '../../../src/engine/towerInk'
import {makeHordeSetup,type InkSetup} from '../../../src/engine/towerFusion'
import {combatDomain} from '../../../src/engine/domainBudget'
import {lawSlots,activeLaws} from '../../../src/engine/lawEngine'
import {singularitySeats,singularityContributions} from '../../../src/engine/singularityEngine'
import {evaluateRealmSuppression} from '../../../src/engine/realmSuppression'
import {readLifetime,projectLifetime} from '../../../src/engine/natalCraft/lifetime/core'
import {applyGrowth} from '../../../src/engine/natalCraft/growth'
import {trainingPrice24,enhanceMultiplierFor,enhanceCapFor} from '../../../src/engine/natalCraft/growth/training'
import {planOldDomainSpeedSkip} from '../../../src/engine/towerInk/artifactCombat'
import type {GameState} from '../../../src/types/game'
import {buildCurveModel,candidateRankUnitScale} from './models/curve'
import {quoteMultiplier,compileClaims,grandfatherFrontier,legacyFactor,type FrontierInput,type EnvelopeMode} from './models/multipliers'
import {runProbe} from './models/multiplier-probe'
import {fixture,maximal} from './models/multiplier-fixtures'
import {weaponConstitution,weaponMultiplier,weaponEssencePolicy} from './models/weapon'
import {runLifecycle,smoothSkip,artifactComparison,type Profile} from './models/lifecycle'

const ref='14891402409462bacffde61cc5507634e59dd128', git=(...x:string[])=>execFileSync('git',x,{encoding:'utf8'}).trim()
assert(!git('status','--porcelain','--','src'))
const srcTree=git('rev-parse','HEAD:src'); let sourceSha=git('rev-parse','HEAD')
try{if(git('rev-parse',ref+':src')===srcTree)sourceSha=ref}catch{/* shallow ref absent */}
const seeds=[17,42,73,1403], modes=['I','II'] as const
const r=(x:number)=>{if(!Number.isFinite(x))throw new Error('non-finite red-team measure');return +x.toPrecision(10)}
const percent=(x:number,y:number)=>r(100*(x/y-1));const seq=(a:number,b:number)=>Array.from({length:Math.max(0,b-a+1)},(_,i)=>a+i)
const plan={form:'sword',stance:'A',auto:true,ecology:true} as const
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const throws=(f:()=>unknown)=>{try{f();return false}catch{return true}}
const baselineRows=buildCurveModel(), rawAllowance={primary:0,weapon:0,condition:0,optional:[0,0,0,0] as const,ehp:0}
const modeGrid=modes.map(mode=>{
 let samples=0,monotoneViolations=0,ceilingViolations=0,largestCeilingError=0,flatAtSaturation=0
 for(const seed of seeds){
  const rnd=seededRandom(seed)
  for(let j=0;j<256;j++){
   const val=()=>10**(-6+18*rnd()),pos=1+12*rnd(),q:FrontierInput={primary:.6*rnd(),weapon:val(),optional:[val(),val(),val(),val()],condition:val(),ehp:val()}
   const b=quoteMultiplier(mode,pos,q)
   const next={...q,optional:[...q.optional] as [number,number,number,number]}
   const axis=j%6
   if(axis===0)next.weapon+=.25;else if(axis===5)next.condition+=.25;else next.optional[axis-1]+=.25
   const d=quoteMultiplier(mode,pos,next)
   const err=b.spread-b.L
   samples++;if(d.spread+1e-12<b.spread)monotoneViolations++
   if(b.spread>b.L+1e-12||b.survival>Math.sqrt(b.L)+1e-12)ceilingViolations++
   if(d.spread===b.spread)flatAtSaturation++
   largestCeilingError=Math.max(largestCeilingError,err)
  }
 }
 const rawZero=quoteMultiplier(mode,12,rawAllowance)
 const v=1e12;const full=quoteMultiplier(mode,12,{primary:.6,weapon:v,condition:v,optional:[v,v,v,v],ehp:v})
 return {mode,samples,rawZero,full,monotoneViolations,ceilingViolations,largestCeilingError,flatAtSaturation}
})
assert(modeGrid.every(x=>!x.monotoneViolations&&!x.ceilingViolations&&x.rawZero.spread===1))
const bounds={
  duplicateClaim:throws(()=>compileClaims([{sourceId:'weapon:same',owner:'weapon',value:1},{sourceId:'equipment:same',owner:'equipment',value:1}])),
  ownerMismatch:throws(()=>compileClaims([{sourceId:'equipment:x',owner:'weapon',value:.2}])),
  nonfinite:throws(()=>quoteMultiplier('II',12,{...rawAllowance,weapon:NaN})),
  excessive:throws(()=>quoteMultiplier('I',12,{...rawAllowance,weapon:1e13})),
  impossibleWall:throws(()=>buildCurveModel({hardWall:1.3001})),
  inventedActorRank:throws(()=>candidateRankUnitScale(900)),
  oldPremiumOnFreshFrontier:throws(()=>grandfatherFrontier(2,2,410,5.8,true)),
  positivePenalty:throws(()=>quoteMultiplier('I',12,{...rawAllowance,penaltyLog:1})),
  missingPhysicalQuote:throws(()=>weaponConstitution(createGrandInitialState(17),{stars:5,enhance:20} as never,1)),
  ordinaryMonotoneIsNotStrict:modeGrid.map(x=>({mode:x.mode,roundedTies:x.flatAtSaturation})),
}
const tuningCounters=seeds.map(seed=>{
 const random=seededRandom(seed),slope=.9+.2*random(),wall=.8+.4*random(),rows=buildCurveModel({domainSlope:slope,hardWall:wall})
 const harder=rows.filter(x=>x.relativeHpAtEqualRank>1+1e-8),easier=rows.filter(x=>x.relativeHpAtEqualRank<1-1e-8)
 const worst=rows.reduce((a,b)=>a.relativeHpAtEqualRank>b.relativeHpAtEqualRank?a:b),best=rows.reduce((a,b)=>a.relativeHpAtEqualRank<b.relativeHpAtEqualRank?a:b)
 return {seed,slope:r(slope),wall:r(wall),harder:harder.length,easier:easier.length,worst:[worst.stage,r(worst.relativeHpAtEqualRank)],best:[best.stage,r(best.relativeHpAtEqualRank)]}
})
// Real V21 records, synthesized through live serializer, parser and real migration,
// with a second reload; not a claim of having observed a historical player.
const migration=[40,55,100].map(oldStage=>{
 const now=seeds[oldStage%seeds.length],legacy=createInitialState(now)
 Object.assign(legacy,{realmIndex:oldStage===40?4:oldStage===55?5:10,realmSubStage:2,bestTowerWave:oldStage,towerPeakWave:oldStage,
  towerRewardWave:oldStage-1,spiritStones:123456,relicEssence:78})
 const legacyFile=serializeSave(legacy,now),inState=parseSave(legacyFile,now)!
 assert(inState&&inState.grandTowerScale!==600)
 const s=migrateSaveToGrandTower600(inState,now),roundTrip=parseSave(serializeSave(s,now),now)!
 assert(roundTrip&&migrateSaveToGrandTower600(roundTrip)===roundTrip)
 const book=readLifetime(s),o=book.items.find(x=>x.id===book.slots.weapon)!
 const dom=combatDomain(s),tgt=s.bestTowerWave+1,negative={...s,legacyMigrationFloorCap:0}
 const actual=makeHordeSetup(s,plan,tgt),lost=makeHordeSetup(negative,plan,tgt)
 const before=weaponConstitution(s,o,dom),after=weaponConstitution(negative,o,dom)
 return {oldStage,now,mapped:s.bestTowerWave,migrationMark:s.legacyMigrationFloorCap,reloadMark:roundTrip.legacyMigrationFloorCap,
   stableSecondMigration:true,walletUnchanged:legacy.spiritStones===s.spiritStones&&legacy.relicEssence===s.relicEssence,
   rawOriginalLevel:o.enhance??0,originalId:o.id,rawIdentityReloaded:readLifetime(roundTrip).slots.weapon===o.id,
   v13BaseKept:r(actual.budget!.baseDps),v13BaseIfMarkLost:r(lost.budget!.baseDps),
   lostMarkDeltaPct:percent(lost.budget!.baseDps,actual.budget!.baseDps),candidateSpineKept:before.spineLevel,candidateSpineLost:after.spineLevel}
})
assert(migration.every(x=>x.walletUnchanged&&x.rawIdentityReloaded&&x.reloadMark===x.mapped))
const noBudget=createGrandInitialState(seeds[0]);noBudget.spiritStones=0
const bag=readLifetime(noBudget),natural=bag.items.find(o=>o.id===bag.slots.weapon)!
const payment=applyGrowth(noBudget,{kind:'enhance',objectId:natural.id});assert(!payment.ok)
const pressBase={...createGrandInitialState(42),realmIndex:1,towerPeakWave:0,bestTowerWave:0}
const pressure=[1,51,151].map(stage=>({stage,fresh:evaluateRealmSuppression(pressBase,stage),
  elder:evaluateRealmSuppression({...pressBase,reincarnationArtifacts:{owned:{eternal_chronicle:5},pendingChoices:[]}},stage)}))
assert.deepEqual(pressure.map(x=>x.fresh.kind),['even','cross_one','cross_two_plus'])
const historyDenied=(()=>{const s=fixture(1,430);s.bestTowerWave=0
 const o=s.relicLifetime!.items.find(i=>i.id===s.relicLifetime!.slots.weapon)!
 const displayed=weaponConstitution(s,o,1),p={...s,spiritStones:2e12}
 const result=applyGrowth(p,{kind:'enhance',objectId:o.id})
 return {displayed,purchaseRefused:!result.ok,reason:result.ok?null:result.reason,validPersistEnvelope:displayed.historyLimit>=430}})()
function snapshot(z:InkSetup,seed:number){
 const input={...z,eventSeed:seed},end=runInkDuel(input)
 return {outcome:end.reason,ticks:end.ticks,remaining:r(Math.max(0,end.enemyHp)/input.enemy.hp)}
}
const pressureDuels=[51,151].map(stage=>{
 const s={...fixture(1,20),bestTowerWave:stage-1,towerPeakWave:stage-1}
 const z=makeHordeSetup(s,plan,stage),neutral=structuredClone(z)
 neutral.barrier!.suppression={...neutral.barrier!.suppression,damageDealtMult:1,damageTakenMult:1}
 return {stage,kind:z.barrier!.suppression.kind,damageIn:z.barrier!.suppression.damageTakenMult,damageOut:z.barrier!.suppression.damageDealtMult,
  controls:seeds.map(seed=>({seed,original:snapshot(z,seed),onlySuppressionRemoved:snapshot(neutral,seed)}))}
})
const zeroDuel=seeds.map(seed=>({seed,result:snapshot(makeHordeSetup(noBudget,plan,1),seed)}))
const soft=fixture(3,75);soft.bestTowerWave=soft.towerPeakWave=149
const mid=fixture(4,75);mid.bestTowerWave=mid.towerPeakWave=164
const rich=maximal(false)
const all={...maximal(false)}
all.learnedLaws=LAWS.map(l=>l.id);all.equippedLaws=all.learnedLaws.slice(0,lawSlots(all))
all.awakenedSingularities=[...DAO_IDS];all.daoTiers=Object.fromEntries(DAO_IDS.map(id=>[id,DAO_LADDER[id].maxTier]))
all.activeSingularities=[...DAO_IDS].slice(0,singularitySeats(all))
const fullProof={lawsKnown:all.learnedLaws.length,lawsEquipped:activeLaws(all).map(x=>x.id),lawSlots:lawSlots(all),allPaths:all.awakenedSingularities.length,
 pathTiers:all.daoTiers,activeSeats:singularitySeats(all),seatedPaths:singularityContributions(all).map(x=>x.id),
 artifacts:REINCARNATION_ARTIFACTS.map(a=>[a.id,all.reincarnationArtifacts!.owned[a.id]])}
// Distinguish "all discovered" from the most expensive actually admitted 4-law / 6-path fixture.
const fullSlots=structuredClone(all)
fullSlots.immortalTalents={...all.immortalTalents,fourth_heaven:1}
fullSlots.everDaoTiers={...all.daoTiers,sect_court:7}
fullSlots.sectCauldronLife=1
fullSlots.equippedLaws=fullSlots.learnedLaws.slice(0,lawSlots(fullSlots))
fullSlots.activeSingularities=[...DAO_IDS].slice(0,singularitySeats(fullSlots))
const illegal=structuredClone(fullSlots);illegal.equippedLaws=[...illegal.learnedLaws];illegal.activeSingularities=[...DAO_IDS]
const highZ=makeHordeSetup(fullSlots,plan,600)
const absoluteSlotProof={allOwned:fullProof.artifacts,lawCount:fullSlots.learnedLaws.length,lawSlots:lawSlots(fullSlots),
  laws:activeLaws(fullSlots).map(x=>x.id),pathCount:fullSlots.awakenedSingularities.length,pathSlots:singularitySeats(fullSlots),
  paths:singularityContributions(fullSlots).map(x=>x.id),overfilledActiveLawCount:activeLaws(illegal).length,
  overfilledContributions:singularityContributions(illegal).length,rawTarget:r(highZ.budget!.targetDps),
  v13:seeds.map(seed=>({seed,...snapshot(highZ,seed)})),note:'Controlled V13 four-law/six-seat observation; no natural unlock or V15 receipt for extra cauldron is inferred.'}
assert(absoluteSlotProof.lawSlots===4 && absoluteSlotProof.pathSlots===6 && absoluteSlotProof.laws.length===4 &&
  absoluteSlotProof.paths.length===6 && absoluteSlotProof.overfilledActiveLawCount===4 && absoluteSlotProof.overfilledContributions===6)
const witnessed=maximal(true)
const cases=[{id:'d3-overspine',s:soft,stage:150},{id:'f165-mid',s:mid,stage:165},
 {id:'max-legacy-frontier',s:rich,stage:600},{id:'all-max-legal-slots',s:all,stage:600},
 {id:'witnessed-old-king',s:witnessed,stage:600}]
const composed=cases.map(({id,s,stage})=>{
 const z=makeHordeSetup(s,plan,stage),current=z.budget!,curve=baselineRows[stage-1]
 const i=combatDomain(s),oldObj=readLifetime(s).items.find(o=>o.id===s.relicLifetime!.slots.weapon)!
 const w0=weaponConstitution(s,oldObj,i,0),w1=weaponConstitution(s,oldObj,i,.65)
 const slot=Math.max(1,Math.min(N,s.bestTowerWave-(i-1)*N))
 const pos=i+(slot-1)/(N-1),p=runProbe(id,s,w0.spineLevel,stage,pos),b0=p.v13
 const baseDuels=seeds.map(seed=>({seed,...snapshot(z,seed)}))
 const q=modes.map(mode=>{
   const claimAdjust=Math.log((1+w1.excessRaw)/(1+w0.excessRaw))
   const raw={...p.input,weapon:Math.max(0,p.input.weapon+claimAdjust),penaltyLog:(p.input.penaltyLog??0)+Math.min(0,p.input.weapon+claimAdjust)}
   const env=quoteMultiplier(mode,pos,raw), atAnchor=quoteMultiplier(mode,pos,p.input)
   const entitled=grandfatherFrontier(env.spread,atAnchor.spread,b0.spread,env.L,!p.fixture.old)
   const ng=curve.candidateHp/curve.baselineHp
   const scale=(spread:number)=>w1.mainSpine/w0.mainSpine*spread/b0.factor
   function variant(kind:'raw'|'protected'){
     // Preserve unchanged replay as an entire pre-change snapshot, not a product of old-layer spikes.
     if(p.fixture.old&&kind==='protected')return z
     const fact=p.fixture.old?Math.max(env.spread,b0.oldPremiumIfIdentifiable)*b0.oldDamage:kind==='protected'?entitled:env.spread
     const attack=scale(fact),ehp=env.survival/current.survival,out=structuredClone(z)
     out.player.attack*=attack;out.player.hp*=ehp;out.player.shield*=ehp;if(out.steleShield)out.steleShield*=ehp
     out.enemy.hp*=ng;if(out.starSquad)for(const g of out.starSquad.members)g.attack*=attack
     return out
   }
   const xr=variant('raw'),xp=variant('protected')
   return {mode,claimAdjust:r(claimAdjust),rawSpread:r(env.spread),protectedSpread:r(entitled),ceiling:r(env.L),sourceHpFactor:r(ng),
    rawAtkRatio:r(xr.player.attack/z.player.attack),rawEhpRatio:r(xr.player.hp/z.player.hp),protectedAtkRatio:r(xp.player.attack/z.player.attack),
    rawPaired:seeds.map(seed=>({seed,...snapshot(xr,seed)})),protectedPaired:seeds.map(seed=>({seed,...snapshot(xp,seed)}))}
 })
 return {id,stage,actorPos:r(pos),sourceLevel:w0.stored,sourceSpine:w0.spineLevel,originalFrontier:!p.fixture.old,ledgerHash:hash(p.ledger),
   sourceAllowance:r(b0.spread),sourceFactor:r(b0.factor),v13:baseDuels,q}
})
const witness=composed.find(x=>x.id==='witnessed-old-king')!
assert(!witness.originalFrontier)
assert(witness.q.every(q=>q.protectedAtkRatio===1 && hash(q.protectedPaired)===hash(witness.v13)),
  'Existing exact witnessed setup must preserve the complete replay')
assert(composed.filter(x=>x.id!=='witnessed-old-king').every(x=>x.originalFrontier))
assert(Object.values(bounds).slice(0,9).every(v=>v===true),'one or more guards accepted an invalid input')
// The 30-day projections deliberately repeat one measured encounter's attack:HP ratio.
// It is a transfer sensitivity experiment, not sequential repricing/all-stage natural progression.
const reference=composed.find(x=>x.id==='d3-overspine')!
const lifecycle:object[]=[]
for(const profile of ['low','regular'] as Profile[])for(const seed of seeds){
 const config=[{label:'V13',mode:'v13' as const,power:1},...reference.q.map(q=>({label:'V15-'+q.mode,mode:'v15' as const,power:q.rawAtkRatio/q.sourceHpFactor}))]
 for(const c of config){
   const value=runLifecycle(profile,c.mode,seed,c.mode==='v13'?0:1,{days:30,powerFactor:c.power})
   assert.equal(value.economy.accountingDiff,0)
   lifecycle.push({seed,profile,mode:c.label,powerStress:r(c.power),minute:value.atMinute,day30:value.day30,
    terminal:value.terminal.reason,lastStage:value.terminal.stage,turns:value.terminal.completedTurns,stars:value.terminal.stars,
    netCrystals:value.economy.crystals,accountingDifference:value.economy.accountingDiff})
 }
}
const noPower=runLifecycle('regular','v15',73,1,{days:30,powerFactor:.08})
const noRaid=runLifecycle('low','v15',42,1,{days:90,raidBars:0})
const mirrorState={...fixture(3,75),towerPeakWave:200,reincarnationArtifacts:{owned:{spring_autumn_mirror:5} as const,pendingChoices:[]}}
const skips=[45,49,50,51,199,200,201].map(stage=>({stage,
 v13:planOldDomainSpeedSkip(mirrorState,stage,2).skippedStages,v15:smoothSkip(mirrorState,stage,3.8,'v15',1)}))
assert(skips.every(x=>x.v15.every(f=>f<=200&&f%N!==0)))
const alternatives=artifactComparison().rows.map(a=>({id:a.id,old200Minutes:a.five.old200Minutes,front201Seconds:a.five.front201Seconds,
 stonesSec:a.five.stonesSec,extraTickets:a.five.extraTickets,raidMechanic:a.five.raidMechanic,
 sealRelief:a.five.sealRelief,weaponCapacity:a.five.weaponCapacity}))
const owners=(field:'old200Minutes'|'front201Seconds'|'stonesSec'|'extraTickets'|'weaponCapacity',sign:1|-1)=>{
 const best=Math.max(...alternatives.map(x=>x[field]*sign));return alternatives.filter(x=>Math.abs(x[field]*sign-best)<1e-7).map(x=>x.id)}
const frontiers={oldTime:owners('old200Minutes',-1),frontTime:owners('front201Seconds',-1),stones:owners('stonesSec',1),tickets:owners('extraTickets',1),cap:owners('weaponCapacity',1)}
const acrossAxes=frontiers.oldTime.filter(id=>Object.values(frontiers).every(ids=>ids.includes(id)))
const report={ref,sourceSha,srcTree,seeds,scope:'Research fixtures and seeded replays, no production writes or claims of natural play.',modeGrid,bounds,tuningCounters,migration,
 money:{zeroWallet:!payment.ok&&payment.reason,price:trainingPrice24('enhance',1).stones,historical:historyDenied},
 pressure,pressureDuels,zeroDuel,fullProof,absoluteSlotProof,composed,lifeStress:{calibration:reference.id,activeMinutes:{low:5,regular:15},lifecycle,
  noPower:noPower.terminal,noRaid:noRaid.terminal,skips},
 concentration:{alternatives,frontiers,acrossAxes},otherTradeoffs:{
  lateEssence:weaponEssencePolicy({...createGrandInitialState(73),realmIndex:10},600),maxRawWeaponGrowth:percent(weaponMultiplier(430),enhanceMultiplierFor(200))}}
console.log(JSON.stringify(report,null,2))
