// V13 weapon economics: production functions generate every baseline measurement.
// Invocation from the repo root; emits JSON to stdout. No working-tree writes.
import { execFileSync } from 'node:child_process'
import { strict as assert } from 'node:assert'
import { MAX_ITEM_STARS, MAX_ITEM_REFINE } from '../../../src/data/gacha'
import { GRAND_DOMAINS, grandIdleEssencePerMin, grandIdleStonesPerMin, grandRealmSpec } from '../../../src/data/grandTower'
import { GRAND_ABYSS_START, STAGES_PER_DOMAIN } from '../../../src/data/grandTowerContract'
import { DAO_CAP_OVERRIDE_TABLE, REALM_CAP_TABLE, REINCARNATION_ARTIFACT_MAP } from '../../../src/data/playerLoopContract'
import { getEffectiveCapsWithDao } from '../../../src/engine/realmCapEngine'
import { historicalEnhanceCap, MAX_ENHANCE_LEVEL, MAX_LIFTED_ENHANCE, enhanceCapFor, enhanceMultiplierFor as M,
  enhanceCumulativeCost as C, trainingPrice24 as p, isEnhanceMilestone, qualityWays24, smithPrice24 } from '../../../src/engine/natalCraft/growth/training'
import { applyGrowth } from '../../../src/engine/natalCraft/growth'
import { originalStarMultiplier } from '../../../src/engine/natalCraft/growth/battle'
import { readLifetime, projectLifetime } from '../../../src/engine/natalCraft/lifetime/core'
import { createGrandInitialState, serializeSave, parseSave } from '../../../src/engine/saveEngine'
import { makeHordeSetup } from '../../../src/engine/towerFusion'
import type { GameState } from '../../../src/types/game'

const referenceSha = '14891402409462bacffde61cc5507634e59dd128'
const srcTree = execFileSync('git', ['rev-parse','HEAD:src'], { encoding:'utf8' }).trim()
const sameSrc = srcTree === execFileSync('git',['rev-parse',referenceSha+':src'],{encoding:'utf8'}).trim()
const sourceSha = sameSrc ? referenceSha : execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const seed = 41017
const r = (v:number) => Number(v.toFixed(8))
const pct = (now:number,prev:number) => r(100*(now/prev-1))
const seq = (min:number,max:number) => Array.from({length:max-min+1},(_,i)=>min+i)
const levelCost = (i:number) => p('enhance',i).stones
const percent = (i:number) => pct(M(i),M(i-1))
const weapon = 'relic_wooden_sword'
const initial = createGrandInitialState(seed)
const forgeState = { ...initial, realmIndex:2 }
const maxTier = DAO_CAP_OVERRIDE_TABLE.swordWeaponLevelLift.length-1
const top = REALM_CAP_TABLE.at(-1)!.realmIndex
function rig(realmIndex:number, stars:number, level:number, tier=0, anvilStars=0, bestTowerWave=0) {
  const s: GameState = {...createGrandInitialState(seed), realmIndex,
    ...(realmIndex === top && {ascensionCount:1}), bestTowerWave, towerPeakWave:bestTowerWave,
    ...(tier>0 && {daoTiers:{...initial.daoTiers,gear_soul:tier}}),
    ...(anvilStars>0 && {reincarnationArtifacts:{owned:{kunlun_forge_anvil:anvilStars},pendingChoices:[]}})}
  const book=readLifetime(s),o=book.items.find(x=>x.id===book.slots.weapon)!
  assert.equal(o.species,weapon)
  o.stars=stars; o.enhance=level
  Object.assign(s,projectLifetime(s,book))
  return {s,o}
}
const usualCap = (realmIndex:number,stars:number,tier=0,anvilStars=0,best=0) => {
  const {s,o}=rig(realmIndex,stars,0,tier,anvilStars,best)
  return enhanceCapFor(o,s)
}
const capRows=REALM_CAP_TABLE.map(b=>{
  const state={...initial,realmIndex:b.realmIndex}
  return {realm:b.realmName,i:b.realmIndex,base:b.weaponLevelCap,starGate:b.weaponStarCap,
    physicalByStar:seq(1,MAX_ITEM_STARS).map(stars=>enhanceCapFor({species:weapon,stars},state)),
    // This is a quote helper, not a purchase receipt.
    noSpeciesPreview:enhanceCapFor({stars:MAX_ITEM_STARS},state),
    maxWithDaoAndAnvil:usualCap(b.realmIndex,MAX_ITEM_STARS,maxTier,5)}
})
const starGates=[64,65,99,100,164,165].map(f=>{
  const {s}=rig(1,1,0,0,0,f)
  const c=getEffectiveCapsWithDao(s)
  return {stage:f,starGate:c.weaponStarCap,base:c.realm.weaponLevelCap,
    oneStar:enhanceCapFor({species:weapon,stars:1},s),atStarGate:enhanceCapFor({species:weapon,stars:c.weaponStarCap},s)}
})
const oldValidation=seq(1,MAX_ITEM_STARS).map(stars=>({stars,
  grandWeapon:historicalEnhanceCap(initial,{stars,species:weapon}),
  oldMode:historicalEnhanceCap({grandTowerScale:undefined},{stars,species:weapon}),
  nonWeapon:historicalEnhanceCap(initial,{stars,species:'relic_jiuxiao_armor'})}))
const domains=GRAND_DOMAINS.map((d,i)=>{
  const spec=grandRealmSpec(i), startStage=i*STAGES_PER_DOMAIN+1, endStage=(i+1)*STAGES_PER_DOMAIN
  const beforeBoss=grandIdleStonesPerMin(endStage-1), stones=C(d.endLevel)-C(d.startLevel)
  return {d:i+1,realm:d.realmIndex,startStage,endStage,startLv:d.startLevel,endLv:d.endLevel,stars:d.stars,
    baseRateIn:r(grandIdleStonesPerMin(startStage)),baseRateBeforeBoss:r(beforeBoss),
    baseRateOut:r(grandIdleStonesPerMin(endStage)),stoneBudget:stones,gearMinAtBeforeBoss:r(stones/beforeBoss),
    breakthroughStones:spec.spiritStones,breakthroughMinAtBeforeBoss:r(spec.spiritStones/beforeBoss),
    gearVsBreakthrough:r(stones/spec.spiritStones)}
})
// Nominal matched-stage *coordinate*, not inferred player route. No authored >200 destination.
// Split a decade at domain boundaries. Continued astral investment has paired fixed-stage controls.
function nominalStage(lv:number) {
  for (const row of domains) if (lv>row.startLv && lv<=row.endLv) {
    return Math.min(row.endStage,row.startStage-1+Math.ceil((lv-row.startLv)/(row.endLv-row.startLv)*STAGES_PER_DOMAIN))
  }
  return GRAND_ABYSS_START
}
const decades=seq(1,Math.ceil(MAX_LIFTED_ENHANCE/10)).map(k=>{
 const a=(k-1)*10+1,b=Math.min(MAX_LIFTED_ENHANCE,k*10), A=nominalStage(a),B=nominalStage(b)
 const ls=seq(a,b),cost=C(b)-C(a-1)
 const rateA=grandIdleStonesPerMin(A),rateB=grandIdleStonesPerMin(B)
 return {from:a-1,to:b,stoneCost:cost,unitCostFirst:levelCost(a),unitCostLast:levelCost(b),endMultiplier:M(b),
   firstPct:percent(a),lastPct:percent(b),ordinaryMinPct:Math.min(...ls.filter(n=>!isEnhanceMilestone(n)).map(percent)),
   endShareOfLogGain:r(Math.log(M(b)/M(b-1))/Math.log(M(b)/M(a-1))),stageFirst:A,stageLast:B,
   unitCostSlopeRatio:r(levelCost(b)/levelCost(a)),incomeSlopeRatio:r(rateB/rateA),
   eachLevelAtMatchedStageMin:r(ls.reduce((v,n)=>v+levelCost(n)/grandIdleStonesPerMin(nominalStage(n)),0)),
   entryRateOnlyMin:r(cost/rateA),exitRateOnlyMin:r(cost/rateB),
   ...(b>domains.at(-1)!.endLv && {fixed800Min:r(cost/grandIdleStonesPerMin(800))})}
})
const essence=[64,65,99,100,149,150,199,200,600,601].map(stage=>{
 const base=grandIdleEssencePerMin(forgeState,stage), fee=p('star',3).essence
 return {stage,basePerMin:r(base),stonesPerMin:r(grandIdleStonesPerMin(stage)),gateClosedRealm0:grandIdleEssencePerMin(initial,stage),
   constantFee:fee,baseMinutesForConstantFee:base?r(fee/base):null}
})
const valueSteps=[1,4,5,6,9,10,11,19,20,21,29,30,39,40,59,60,79,80,99,100,101,109,110,149,150,151,199,200,201,209,210,299,300,301,379,380,429,430]
const levels=valueSteps.filter(n=>n<=MAX_LIFTED_ENHANCE).map(lv=>({lv,mult:M(lv),stepPct:percent(lv),
 price:levelCost(lv),cumulative:C(lv),badge:isEnhanceMilestone(lv)}))
const single= (level:number,tier:number,anvilStars:number)=>{
 const {s,o}=rig(top,MAX_ITEM_STARS,level,tier,anvilStars)
 const cap=enhanceCapFor(o,s), next=level+1, fee=levelCost(next)
 const cmd={kind:'train-to',axis:'enhance',objectId:o.id,to:next,goal:'own',credits:'preserve'} as const
 const good=applyGrowth({...s,spiritStones:fee},cmd)
 const before={...s,spiritStones:fee-1}
 const rawBefore=serializeSave(before,seed)
 const under=applyGrowth(before,cmd)
 const snapshot=good.ok ? {...s,...good.patch} : null
 const load=snapshot?parseSave(serializeSave(snapshot,seed),seed):null
 return {from:level,to:next,cap,fee,accepted:good.ok,reason:good.ok?null:good.reason,
   charged:good.ok?good.receipt.cost.stones:null,walletAfter:good.ok?good.patch.spiritStones:null,
   exactLevelAtReload:load?.relicLifetime?.items.find(x=>x.id===o.id)?.enhance??null,
   shortByOne:under.ok?'accepted':under.reason,unchangedOnRejection:!under.ok && serializeSave(before,seed)===rawBefore}
}
const paidCases=[[199,0,0],[200,0,0],[299,0,0],[300,0,0],[379,maxTier,0],[429,maxTier,5],[430,maxTier,5]].map(([l,t,a])=>single(l,t,a))
function fight(level:number){
  const {s}=rig(top,MAX_ITEM_STARS,level,maxTier,5,600)
  const snap=makeHordeSetup(s,{form:'sword',stance:'A',auto:true,ecology:true},GRAND_ABYSS_START)
  const b=snap.budget!
  return {level,enhanceMult:M(level),baseDps:r(b.baseDps),edge:r(b.channels.edge),X:r(b.X),
    spread:r(b.spread),targetDps:r(b.targetDps),playerAttack:r(snap.player.attack)}
}
const combat=[199,200,201,300,MAX_LIFTED_ENHANCE].map(fight)
const star=seq(2,MAX_ITEM_STARS).map(n=>({next:n,mult:originalStarMultiplier(n),...p('star',n)}))
const refine=seq(1,MAX_ITEM_REFINE).map(n=>({next:n,...p('refine',n)}))
const forge={star,refine,quality:seq(1,3).map(n=>({next:n,...p('quality',n)})),
 smith:(['plain','field','directed'] as const).map(method=>({method,...smithPrice24(method)})),
 qualityRoutes:[{stars:3,enhance:2,spirit:0},{stars:4,enhance:0,spirit:0},{stars:1,enhance:4,spirit:0},
  {stars:1,enhance:0,spirit:225}].map(o=>({...o,ways:qualityWays24(o)}))}
for(const row of paidCases) if(row.to<=row.cap){
 assert.ok(row.accepted);assert.equal(row.walletAfter,0);assert.equal(row.charged,row.fee)
 assert.equal(row.exactLevelAtReload,row.to);assert.equal(row.shortByOne,'materials');assert.ok(row.unchangedOnRejection)
}else assert.ok(!row.accepted)
assert.equal(decades.reduce((a,b)=>a+b.stoneCost,0),C(MAX_LIFTED_ENHANCE))
const report={method:'V13 production function probes, fixed clock & birth seed; not a player cohort, cleared floor, or paid-click forecast.',
 referenceSha,sourceSha,srcTree,seed,curveSegmentEnd:MAX_ENHANCE_LEVEL,maxPurchasedInFixture:MAX_LIFTED_ENHANCE,
 dao:DAO_CAP_OVERRIDE_TABLE.swordWeaponLevelLift,anvil:REINCARNATION_ARTIFACT_MAP.kunlun_forge_anvil.starValues,
 starGates,capRows,oldValidation,forge,levels,decades,domains,essence,paidCases,combat,
 isolatedCombat200to430Pct:pct(combat.at(-1)!.targetDps,combat[1].targetDps),
 rawWeapon200to430Pct:pct(M(MAX_LIFTED_ENHANCE),M(MAX_ENHANCE_LEVEL))}
console.log(JSON.stringify(report,null,2))
