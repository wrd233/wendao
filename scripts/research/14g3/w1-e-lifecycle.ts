// W1-E: production-function probes on explicit counterfactual save fixtures. No gameplay edits.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {REINCARNATION_GATE_SPECS as gates, REINCARNATION_ARTIFACTS as arts, ARTIFACT_UPGRADE_CRYSTAL_COST as prices,
  REBIRTH_SEAL_CRYSTAL_COST as sealPrice, WORLD_BOSS_SPECS, WORLD_BOSS_MAX_BARS, MAX_ARTIFACT_STARS, type ReincarnationArtifactId as Id} from '../../../src/data/playerLoopContract'
import {DAO_IDS, DAO_LADDER} from '../../../src/data/daoLadder'
import {ASCENSION_RITE} from '../../../src/data/ascension'
import {KARMA_REALMS, MAX_CALAMITY_LEVEL} from '../../../src/data/karmaRealms'
import {GRAND_DOMAINS} from '../../../src/data/grandTower'
import {toGrandStageRef, MORTAL_GRAND_CAP, GRAND_ABYSS_START} from '../../../src/data/grandTowerContract'
import {realmForState, MAHAYANA_REALM_INDEX, IMMORTAL_REALM_INDEX} from '../../../src/data/realms'
import {LAWS} from '../../../src/data/laws'
import {createGrandInitialState} from '../../../src/engine/saveEngine'
import {evaluateReincarnationGate, readArtifactAggregateBonuses as aggregate, pickReincarnationArtifactPatch as pick, upgradeReincarnationArtifactPatch as upgrade} from '../../../src/engine/reincarnationArtifactEngine'
import {canReincarnate, resetMortalLife, playerLoopRebirthPatch} from '../../../src/engine/prestigeEngine'
import {artifactCombatModifiers as arena, planOldDomainSpeedSkip} from '../../../src/engine/towerInk/artifactCombat'
import {getEffectiveCapsWithDao} from '../../../src/engine/realmCapEngine'
import {materialRates} from '../../../src/engine/resourceDisclosure'
import {cultivationRate} from '../../../src/engine/progressionEngine'
import {readWorldBossState, settleWorldBossBattlePatch, getWorldBossAvailability} from '../../../src/engine/worldBossMetaEngine'
import {beginGrandBreakthroughPatch, completeGrandAscension, grandCultivationGoal} from '../../../src/engine/tribulationEngine'
import {CORE_RETENTION, advanceAscension, guardAscension, astralPower, immortalProtection} from '../../../src/engine/ascensionEngine'
import {settleGrandTowerClearPatch, grandTowerWorldLimit} from '../../../src/engine/towerAutoEngine'
import {highestPocketGeneration} from '../../../src/engine/pocketCosmosEngine'
import {pocketYield} from '../../../src/engine/mathCurves'
import {lawSlots, activeLaws, verifiedActiveLaws, pocketEssence} from '../../../src/engine/lawEngine'
import {karmaBreakPower, daoPressure, towerDaoPressureTier, calamityModifiers} from '../../../src/engine/karmaEngine'
import {singularityMultiplier, singularitySeats, sealChannels} from '../../../src/engine/singularityEngine'
import type {GameState} from '../../../src/types/game'

const round = (x:number)=>+x.toFixed(6)
const seed=20261230, t=1700000000000
let rng=seed
const random=()=>((rng=(Math.imul(1664525,rng)+1013904223)>>>0)/2**32)
const g=createGrandInitialState(t)
const git=(...args:string[])=>execFileSync('git',args,{encoding:'utf8'}).trim()
const sourceTree=git('rev-parse','HEAD:src')
const pinned='14891402409462bacffde61cc5507634e59dd128'
const sourceCommit=sourceTree===git('rev-parse',pinned+':src')?pinned:git('rev-parse','HEAD')
const all=(n:number)=>Object.fromEntries(arts.map(a=>[a.id,n]))
const art=(s:GameState,owned:Partial<Record<Id,number>>):GameState=>({...s,reincarnationArtifacts:{owned,pendingChoices:[]}})
const gateRows=gates.concat(gates.slice(-1)).map((sp,i)=>{
  const rec={lifeSlain:true,everSlain:true,bestBarsBroken:0,totalRaids:0,claimedBarMilestones:[]}
  const w={tickets:0,lastTicketAt:t,crystals:0,lifeRebirthSeals:sp.requiredRebirthSeals,records:{[sp.requiredWorldBossId]:rec}}
  const s={...g,reincarnationCount:i,realmIndex:sp.requiredRealmIndex,bestTowerWave:sp.requiredTowerStage,towerPeakWave:700,worldBoss:w}
  assert(canReincarnate(s))
  const defects=[{realmIndex:s.realmIndex-1},{bestTowerWave:s.bestTowerWave-1},{worldBoss:{...w,records:{[sp.requiredWorldBossId]:{...rec,lifeSlain:false}}}},{worldBoss:{...w,lifeRebirthSeals:w.lifeRebirthSeals-1}}].map(p=>{
    const short={...s,...p};assert(!canReincarnate(short));return evaluateReincarnationGate(short).seals.filter(x=>!x.met).map(x=>x.id)
  })
  const reborn=resetMortalLife(s,createGrandInitialState(t+1,s),null,0,s.lifeDoctrine,null,random)
  return {life:i+1,realm:sp.requiredRealmIndex,stage:sp.requiredTowerStage,boss:sp.requiredWorldBossId,seals:sp.requiredRebirthSeals,sealCost:sp.requiredRebirthSeals*sealPrice,firstKill:WORLD_BOSS_SPECS.find(b=>b.id===sp.requiredWorldBossId)!.firstKillCrystals,
    missingOne:defects,pendingStops:!canReincarnate({...s,pendingDestinyChoices:['held']}),
    reset:{stage:reborn.bestTowerWave,best:reborn.towerPeakWave,seals:reborn.worldBoss?.lifeRebirthSeals,everSlain:reborn.worldBoss?.records[sp.requiredWorldBossId]?.everSlain,lifeSlain:reborn.worldBoss?.records[sp.requiredWorldBossId]?.lifeSlain,choiceCount:reborn.reincarnationArtifacts?.pendingChoices.length}}
})
const paid=arts.map(a=>{
  let s=art({...g,worldBoss:{tickets:0,lastTicketAt:t,crystals:10000,lifeRebirthSeals:0,records:{}}},{[a.id]:1})
  const charged:number[]=[]
  for(let n=1;n<MAX_ARTIFACT_STARS;n++){
    const old=s.worldBoss!, p=upgrade(s,a.id)!
    charged.push(old.crystals-p.worldBoss!.crystals);assert.equal(charged.at(-1),prices[n])
    assert.equal(upgrade({...s,worldBoss:{...old,crystals:prices[n]-1}},a.id),null)
    s={...s,...p}
  }
  assert.equal(upgrade(s,a.id),null)
  return {id:a.id,name:a.name,firstTurn:a.minRebirthIndex,starValues:a.starValues,charged,fullPaid:charged.reduce((x,y)=>x+y,0)}
})
function pickPath(){
  let s=art({...g,worldBoss:{tickets:0,lastTicketAt:t,crystals:0,lifeRebirthSeals:0,records:{}}},{})
  const n=arts.length*MAX_ARTIFACT_STARS, samples=[]
  for(let i=0;i<n;i++){
    // Direct reward endpoint: assumes a settled qualifying turn, does not simulate collection time.
    const pending=playerLoopRebirthPatch({...s,reincarnationCount:i},random)
    s={...s,...pending,reincarnationCount:i+1}
    const id=s.reincarnationArtifacts!.pendingChoices[0];assert(id)
    s={...s,...pick(s,id)}
    if(i<arts.length||i===n-1)samples.push({turn:i+1,id,stars:s.reincarnationArtifacts!.owned[id],count:aggregate(s).count,crystals:s.worldBoss!.crystals})
  }
  assert.deepEqual(s.reincarnationArtifacts!.owned,all(MAX_ARTIFACT_STARS))
  const spentOut=playerLoopRebirthPatch(s,random)
  return {samples,fullCollectionAt:arts.length,fullNoSpendAt:n,afterMaxDuplicateCrystals:spentOut.worldBoss!.crystals-s.worldBoss!.crystals}
}
const choices=pickPath()
const peak=200
function mirrorRoute(n:number,sec:number,frontier:number){
 const s=art({...g,towerPeakWave:frontier},n?{spring_autumn_mirror:n}:{});let fights=0,skip=0,bosses=0,stage=1
 while(stage<=frontier){
   const boss=toGrandStageRef(stage).isDomainBoss
   fights++;bosses+=+boss
   const p=boss?{nextStage:stage+1,skippedStages:[]}:planOldDomainSpeedSkip(s,stage,sec)
   assert(!p.skippedStages.some(x=>toGrandStageRef(x).isDomainBoss||x>frontier))
   skip+=p.skippedStages.length;stage=p.nextStage
 }
 assert.equal(fights+skip,frontier)
 return {stars:n,clearSec:sec,frontier,fights,skipped:skip,bosses,combatSecondsIfUniform:fights*sec}
}
const mirror=[0,1,5].flatMap(n=>[2.999,3,3.001].flatMap(sec=>[peak,600].map(f=>mirrorRoute(n,sec,f))))
function channelSample(id:'none'|Id|'all',stars:number,realmIndex:number){
 const s=art({...g,realmIndex,towerPeakWave:peak,bestTowerWave:peak},id==='all'?all(stars):id==='none'?{}:{[id]:stars})
 const a=aggregate(s),old=arena(s,{stage:peak}),front=arena(s,{stage:peak+1}),raid=arena(s,{stage:peak,worldBoss:true}),caps=getEffectiveCapsWithDao(s)
 return {id,stars,realmIndex,idleStonesPerSec:round(materialRates(s,peak,0,false).stones),qiAtDerived100:round(cultivationRate(s,100)),collection:a.collectionBonus,teamEcon:a.teamBonus,combatBond:old.bond,combatTeam:round(old.team),cultivationMult:round(a.cultivationMult),idleStonesMult:round(a.idleStonesMult),oldDamage:old.oldDamage,newDamage:front.oldDamage,raidOldDamage:raid.oldDamage,guardianRankCap:caps.guardianRankCap,guardianGuCap:caps.guardianGuCap,guardianMult:old.guardian,guardianFullRage:old.fullRage,oldStride:a.oldStageStride,raidCrystals:a.raidCrystalBonus,weaponLift:a.weaponLevelLift,teamSize:a.count}
}
const channels=(['none',...arts.map(a=>a.id),'all'] as const).flatMap(id=>[1,5].map(k=>channelSample(id,k,1)))
const raids=WORLD_BOSS_SPECS.flatMap(b=>[false,true].map(full=>{
 const record={totalRaids:1,everSlain:true,lifeSlain:true,bestBarsBroken:WORLD_BOSS_MAX_BARS,claimedBarMilestones:[]}
 const w={tickets:1,lastTicketAt:t,crystals:0,lifeRebirthSeals:0,records:{[b.id]:record,red_furnace_lord:record}}
 const s=art({...g,worldBoss:w,realmIndex:11,bestTowerWave:b.killUnlockStage},full?all(5):{})
 const rewards=[0,1,WORLD_BOSS_MAX_BARS].map(bars=>settleWorldBossBattlePatch(s,{bossId:b.id,mode:'daily_raid',victory:true,barsBroken:bars,totalDamage:0,hordeKills:0,shieldBreaks:0,pillarsBroken:0,starCoreBlasts:0,durationSec:75,usedManual:true},t)!.worldBoss!.crystals)
 return {id:b.id,full,base:b.baseCrystalsPerRaid,repeatedRewardAt0_1_max:rewards,fromEmptyAfter1day:readWorldBossState({...s,worldBoss:{...w,tickets:0}},t+86400000).tickets,accessWithZeroRebirths:getWorldBossAvailability(s,b.id,t).killUnlocked}
}))
// Controlled eligibility fixture: valid V13 grand last-domain formula, NOT an organically progressed save.
function ready(core:boolean):GameState{
 const last=GRAND_DOMAINS[GRAND_DOMAINS.length-1]
 const s:GameState={...g,realmIndex:MAHAYANA_REALM_INDEX,realmSubStage:2,minorSubStage:3,domainSegment:last.domainSegment,
   bestTowerWave:MORTAL_GRAND_CAP,towerPeakWave:MORTAL_GRAND_CAP,ascensionMirrorCleared:true,realmCelebration:null,
   pocketCores:core?[{id:1,generation:3,qiPerSec:1000,spiritPerSec:100,relicExpPerSec:10}]:[],epochInheritance:core?{kind:'core',id:1}:null}
 const req=realmForState(s).breakthroughReq
 return {...s,qi:req.qi,spirit:req.spiritMin,spiritStones:req.spiritStones??0}
}
function rite(guard:boolean,core:boolean){
 let s=ready(core);const pay=beginGrandBreakthroughPatch(s)!;assert(pay?.ascensionTrial)
 const paid=s.spiritStones-(pay.spiritStones??s.spiritStones), before=s.spirit
 s={...s,...pay}
 const hits:number[]=[]
 for(let i=0;i<ASCENSION_RITE.lightning.length;i++){
   let tr=s.ascensionTrial!
   if(guard){
     tr=advanceAscension(tr,tr.strikeTimeLeft-.4).trial;s={...s,ascensionTrial:tr,...guardAscension({...s,ascensionTrial:tr},'spirit')};tr=s.ascensionTrial!
   }
   const res=advanceAscension(tr,tr.strikeTimeLeft); hits.push(res.trial.hp)
   if(res.outcome==='failed')return {hits,paid,spentSpirit:before-s.spirit,success:false,upper:null}
   if(res.outcome==='success'){
     const upper=completeGrandAscension(s,res.trial,createGrandInitialState(t+1,s))!
     assert(upper);assert.equal(upper.bestTowerWave,MORTAL_GRAND_CAP)
     return {hits,paid,spentSpirit:before-s.spirit,success:true,upper}
   }
   s={...s,ascensionTrial:res.trial}
 }
 throw new Error('Unresolved ninth strike')
}
const after=rite(true,true), u=after.upper!
const blank=rite(true,false)
const failed=rite(false,false)
const unable=ready(false);assert.equal(beginGrandBreakthroughPatch({...unable,ascensionMirrorCleared:false}),null)
const chain=settleGrandTowerClearPatch(u,{stage:GRAND_ABYSS_START,seed})
assert(chain?.bestTowerWave===GRAND_ABYSS_START)
const repeated=settleGrandTowerClearPatch({...u,...chain},{stage:GRAND_ABYSS_START,seed})
const upper={gates:grandCultivationGoal(unable).gates,nomirrorRejected:true,noCoreNoLawsNoFourSealsAscends:blank.success,preRebirths:unable.reincarnationCount,needFourSeals:canReincarnate(unable),bolts:ASCENSION_RITE.lightning,rawBoltSum:ASCENSION_RITE.lightning.reduce((a,b)=>a+b,0),
 paid:after.paid,spiritSpent:after.spentSpirit,guardedHp:after.hits,unguardedHp:failed.hits,retention:CORE_RETENTION,retainedCore:u.pocketCores,highestGeneration:highestPocketGeneration(u),
 wave:u.bestTowerWave,rank0Limit:grandTowerWorldLimit(u),first:chain.bestTowerWave,sourceAwardFirst:(chain.immortalSource??u.immortalSource)-u.immortalSource,sourceAwardRepeat:(repeated?.immortalSource??chain.immortalSource!)-chain.immortalSource!,
 firstEraSource:u.immortalSource,astralPower:astralPower(u),protection:immortalProtection(u)}
const maxDaos=Object.fromEntries(DAO_IDS.map(id=>[id,DAO_LADDER[id].maxTier]))
const systems=[1,2,3,4,5].flatMap(life=>[false,true].map(max=>{
 const s:GameState={...g,reincarnationCount:life-1,realmIndex:max?IMMORTAL_REALM_INDEX:1,ascensionCount:max?1:0,
  learnedLaws:LAWS.map(x=>x.id),equippedLaws:LAWS.map(x=>x.id),daoEvidence:{verifiedLaws:LAWS.map(x=>x.id)},
  ...(max?{daoTiers:maxDaos,awakenedSingularities:[...DAO_IDS],activeSingularities:[...DAO_IDS],clearedKarmaRealms:KARMA_REALMS.map(x=>x.id)}:{})}
 const power=karmaBreakPower(s),tier=KARMA_REALMS.at(-1)!.opponent.daoPressureTier
 return {life,fixture:max?'upper-full':'mortal-no-clears',karmaPower:power,lastKarmaTarget:tier,karmaOpponentDamageFactor:round(daoPressure(tier,{breakPower:power,reincarnationCount:s.reincarnationCount,calamityLevel:0}).damageTaken),
  towerKarmaPressureTier:towerDaoPressureTier(800),lawSlots:lawSlots(s),equippedLaws:activeLaws(s).length,verifiedCount:verifiedActiveLaws(s).length,seatCount:singularitySeats(s),seal:round(singularityMultiplier(s)),sealChannels:sealChannels(s)}
}))
const report={sourceCommit,sourceTree,seed,scope:'Controlled exact-function V13 probes; imposed gates/ticket damage/clear times are not natural play or elapsed player days.',
 gateRows,paid,allPaid:paid.reduce((a,b)=>a+b.fullPaid,0),choices,mirror,channels,raids,upper,systems,calamityMax:calamityModifiers(MAX_CALAMITY_LEVEL),
 pocket:[1,2,3,100].map(generation=>({generation,essence:pocketEssence(generation)})),pocketYield:[330,1000,10000,1000000].map(input=>({input,output:round(pocketYield(input,'pocketQi'))}))}
console.log(JSON.stringify(report,null,2))
