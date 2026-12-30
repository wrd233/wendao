// Headless, no save device. Reports facts for paired synthetic snapshots, not player retention.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createGrandInitialState, resumeCultivation } from '../../../../src/engine/saveEngine'
import { offlineReturnFacts } from '../../../../src/engine/offlineReturnEngine'
import { readCofferEvolutionView } from '../../../../src/engine/cofferEvolutionEngine'
import { claimIdleChestPatch, previewIdleChest } from '../../../../src/engine/idleChestEngine'
import { frontierRushPatch, readFrontierRushView } from '../../../../src/engine/frontierRushEngine'
import { diagnosePrimaryBottleneck } from '../../../../src/engine/bottleneckDiagnosis'
import { pickSmartNextAction } from '../../../../src/engine/smartNextAction'
import { grandCultivationGoal, beginGrandBreakthroughPatch, advanceGrandTribulationPatch, lightningGuard, spiritGuardCost } from '../../../../src/engine/tribulationEngine'
import { grandTowerWorldLimit } from '../../../../src/engine/towerAutoEngine'
import { grantGuardianCopy, createStarGuardiansState } from '../../../../src/engine/starGuardians/engine'
import { useWorldStore as store } from '../../../../src/store/worldStore'
import { createArena, stepArena, inkResult, ARENA_HZ, advanceChainStage } from '../../../../src/engine/towerInk'
import { assignClone, cloneCapacity } from '../../../../src/engine/cloneEngine'
import { canUseCaveBlueprint, captureCaveBlueprint, restoreCaveBlueprint, buildCaveCell } from '../../../../src/engine/caveBlueprint'
import { canReincarnate, resetMortalLife } from '../../../../src/engine/prestigeEngine'
import { REINCARNATION_ARTIFACTS, REINCARNATION_GATE_SPECS, WORLD_BOSS_BAR_MILESTONES } from '../../../../src/data/playerLoopContract'
import { pickReincarnationArtifactPatch, evaluateReincarnationGate, readArtifactAggregateBonuses } from '../../../../src/engine/reincarnationArtifactEngine'
import { REALMS } from '../../../../src/data/realms'
import { affordableMeridians } from "../../../../src/engine/meridianEngine"
import { MERIDIAN_NODES } from '../../../../src/data/meridians'
import { seededRandom } from '../../../../src/utils/random'
import type { GameState } from '../../../../src/types/game'

const stamp = Date.UTC(2026,0,5,0), seed = 14060604, hour = 3600
const base = '14891402409462bacffde61cc5507634e59dd128'
const g3 = '01baad0bd137049e746b111cd912eb5243067d86'
const g4 = 'd2314518422fb958b5a606eda9936bc9508a5b9f'
const git = (...cmd:string[]) => execFileSync('git', cmd, {encoding:'utf8'}).trim()
const ref = (sha:string,path:string) => JSON.parse(git('show',sha+':'+path))
Date.now = () => stamp
const fresh = store.getState(), get = store.getState
const goal = (s:GameState) => {
  const g = grandCultivationGoal(s)
  return { ready:g.ready, title:g.title, unmet:g.gates.filter(x=>x.current<x.required).map(x=>({id:x.id,gap:Math.ceil(x.required-x.current)})) }
}
const wallet = (s:GameState) => [s.spiritStones,s.qi,s.relicEssence,s.immortalSeekTokens]
const delta = (s:GameState,b:GameState) => wallet(s).map((x,i)=>Math.round((x-wallet(b)[i])*1e3)/1e3)
function control(id:string) {
  let s:GameState=createGrandInitialState(stamp)
  if (id==='unstarted') return s
  const nine=id==='before10', deep=id==='crossNoGuard'||id==='crossWithGuard'
  const floor = nine?9:deep?64:150, realm=nine?0:deep?1:3
  s={...s,bestTowerWave:floor,towerPeakWave:floor,lifeManualTowerWave:floor,towerRewardWave:floor,imprintedSweepWave:floor,heartDemonFrontier:floor,
    realmIndex:realm,domainSegment:0,minorSubStage:deep||realm===3?3:0,realmSubStage:deep||realm===3?2:0,
    unlockedSystems:[...new Set([...s.unlockedSystems,...REALMS[realm].unlocksSystems])],unlockedMeridians:realm>=3?MERIDIAN_NODES.map(m=>m.id):s.unlockedMeridians}
  if(id==='crossWithGuard'){
    const sg=grantGuardianCopy(createStarGuardiansState(),'bo_qing').sg
    s={...s,starGuardians:{...sg,activeSquad:['bo_qing']},starterGuardianPicked:true}
  }
  return s
}
function apply(s:GameState,p:Partial<GameState>|null):GameState{return p?{...s,...p}:s}
function reset(s:GameState){
  const blank=Object.fromEntries(Object.keys(get()).filter(k=>!(k in fresh)).map(k=>[k,undefined]))
  store.setState({...blank,...fresh,...s,saveStatus:'ready',saveEpoch:get().saveEpoch+1})
}
// 180 seconds of *logic*, never a stopwatch claim. No free make-believe win.
// Conditional benchmark: if a chain naturally ends (e.g. a domain boss), stop there.
// No external save service, no wall-clock production while manually testing this isolated branch.
function actualFight(s:GameState){
  reset(s)
  const begin=s.bestTowerWave+1,plan={form:'sword',stance:'A',auto:true,ecology:true} as const
  let budget=180*ARENA_HZ, ticks=0, why='not-admitted', won=0
  const logs:{stage:number;ticks:number;result:string}[]=[]
  const start=get().beginGrandChain(plan,begin)
  if(start){
    const a=createArena(start.setup)
    while(budget>0){
      const stage=a.setup.floor, t=a.tick
      stepArena(a,Math.min(budget,120*ARENA_HZ))
      const spent=a.tick-t; assert(spent>0 && spent<=budget)
      ticks+=spent;budget-=spent
      if(a.status==='running'){logs.push({stage,ticks:spent,result:'window-ended'});why='window-ended';break}
      const r=inkResult(a)
      const receip=get().commitGrandChainStage(stage,r.won,{plan,treasureSlain:r.treasureSlain,intrusionKilled:!!r.intrusionOutcome&&r.intrusionOutcome!=='escaped'})
      assert(receip && receip.won===r.won)
      logs.push({stage,ticks:spent,result:r.won?'win':r.reason})
      if(!r.won){why=r.reason;break}
      assert(receip.newlyCleared && get().bestTowerWave===stage);won++
      if(!receip.nextSetup){why='chain-stop';break}
      if(!budget){why='window-ended';break}
      advanceChainStage(a,receip.nextSetup)
    }
    get().finishGrandChain(logs.at(-1)?.result==='win'||why==='window-ended'?'voluntary':'defeat')
  }
  assert(won===get().bestTowerWave-s.bestTowerWave)
  return {admitted:!!start,won,ticks,stop:why,logs}
}
// Alternative 3-minute route: no second copy of the chest. Open dependencies of the small cycle
// only if it is the lone gate; otherwise choose one affordable early meridian. If the realm
// is then genuinely ready, complete its own nine timed guards, not just a "ready" label.
function cultivate(s:GameState){
  reset(s); const before=goal(s), opened:string[]=[]
  const wanted=new Set<string>()
  const include=(id:string)=>{if(wanted.has(id))return; wanted.add(id);for(const v of MERIDIAN_NODES.find(n=>n.id===id)?.parents??[])include(v)}
  const chasing=before.unmet.length===1&&before.unmet[0].id==='cycle'
  if(chasing) include('small_cycle')
  if(!before.ready){
    for(let i=0;i<(chasing?MERIDIAN_NODES.length:1);i++){
      const m=affordableMeridians(get()).find(n=>!chasing||wanted.has(n.id));if(!m)break
      get().unlockMeridian(m.id);assert(get().unlockedMeridians.includes(m.id));opened.push(m.id)
    }
  }
  const route=beginGrandBreakthroughPatch(get());let guards=0,elapsed=0,cost=0
  if(route)store.setState(route)
  while(get().tribulation && guards<12){
    const t=get().tribulation!,sec=t.strikeTimeLeft;elapsed+=sec
    const lead=Math.max(0,sec-.4),beforeHit=advanceGrandTribulationPatch(get(),lead)
    assert(beforeHit);store.setState(beforeHit)
    const t2=get().tribulation!;const price=spiritGuardCost(t2.targetRealmIndex,get())
    const guarded=lightningGuard(t2,'spirit',get().spirit,price)
    if(guarded){store.setState({tribulation:guarded.trial,spirit:guarded.spirit});guards++;cost+=price}
    const hit=advanceGrandTribulationPatch(get(),sec-lead);assert(hit);store.setState(hit)
  }
  assert(elapsed<=180)
  return {opened,entered:!!route,guards,guardCost:cost,logicSeconds:Math.round(elapsed*1000)/1000,
    realmFrom:s.realmIndex,realmTo:get().realmIndex,minorFrom:s.minorSubStage,minorTo:get().minorSubStage,
    breakthroughCompleted:get().realmIndex!==s.realmIndex||get().minorSubStage!==s.minorSubStage,
    distinctCompletedKinds:Number(opened.length>0)+Number(get().realmIndex!==s.realmIndex||get().minorSubStage!==s.minorSubStage),
    remaining:goal(get()).unmet.map(g=>g.id)}
}
const hours=[2,8,24], profiles=['unstarted','before10','crossNoGuard','crossWithGuard','at150']
const rows=profiles.flatMap(profile=>hours.map(h=>{
  Math.random=seededRandom(seed)
  const before=control(profile), after=resumeCultivation(before,stamp+h*hour*1000), receipt=after.pendingOfflineSummary
  assert(receipt)
  const facts=offlineReturnFacts(after,receipt,before)
  const v=readFrontierRushView(after), chest=previewIdleChest(after)
  const claimed=apply(after,claimIdleChestPatch(after))
  const again=apply(claimed,claimIdleChestPatch(claimed))
  assert.deepEqual(wallet(again),wallet(claimed))
  const second=resumeCultivation(after,after.lastSavedAt)
  assert.deepEqual(wallet(second),wallet(after))
  const p=frontierRushPatch(after),charged=apply(after,p)
  if(p){assert(!frontierRushPatch(charged));assert(charged.spiritStones>=v.reserve)}
  const known=offlineReturnFacts(after,null)
  assert.equal(known.ledger,null)
  assert.equal(facts.tower.manualVictoriesDuringAbsence,null)
  const recom=diagnosePrimaryBottleneck(after,{blockedFloor:after.bestTowerWave+1}), smart=pickSmartNextAction(after)
  // The legacy coffer grant is an engine-only counterfactual: NO sealed dividend is spent in either player route.
  Math.random=seededRandom(seed);const plain=actualFight(after)
  Math.random=seededRandom(seed);const bought=p?actualFight(charged):null
  const d=receipt.diagnosis, paid=!!(chest.boxes.length||claimed.spiritStones>after.spiritStones||claimed.relicEssence>after.relicEssence)
  const g=goal(after), best=before.bestTowerWave
  return {profile,hours:h,stage:best,realm:before.realmIndex,worldLimit:grandTowerWorldLimit(after),offline:{elapsed:receipt.elapsedSec,effective:receipt.effectiveSec,overflow:receipt.overflowSec,net:delta(after,before),earnedFloor:after.bestTowerWave-best,cofferSerial:readCofferEvolutionView(after).serial,bankUnits:chest.unitCount,claimDelta:delta(claimed,after),claimBoxes:chest.boxes.length,repeatClaimNet:delta(again,claimed),sameTimestampNet:delta(second,after)},
    goals:{before:goal(before),after:g,receipt:d.primaryAction.kind,receiptLabel:d.primaryAction.label,smart:smart?.kind??null,smartLabel:smart?.label??null,blockedHint:recom?.kind??null,blockedLabel:recom?.headline??null},
    rush:{crossing:v.crossing,guard:v.deployed,periodsLeft:v.periodsLeft,readyAfterResume:!!p,price:p?v.stones:null,qiPrice:p?v.qi:null,breakthroughStonesReserve:v.reserve,opportunitiesBought:p?1:0,immediateWins:p?charged.bestTowerWave-after.bestTowerWave:0},
    // These are distinct actions on ONE optional path, not independent purchases summed from the same balance.
    actions:{bankClaimEngineOnly:paid,activateRush:!!p,beatNewStage:(bought??plain).won>0,executedTypes:Number(!!p)+Number((bought??plain).won>0)},
    cultivation: cultivate(after),arena:{plan:'sword:A:auto',ticksPerSecond:ARENA_HZ,plain,charged:bought}}
}))
function rebirthTrial(){
  const spec=REINCARNATION_GATE_SPECS[1],floor=spec.requiredTowerStage,realm=spec.requiredRealmIndex
  let old:GameState={...createGrandInitialState(stamp),reincarnationCount:1,realmIndex:realm,bestTowerWave:floor,towerPeakWave:floor,
    unlockedSystems:[...REALMS[realm].unlocksSystems],unlockedMeridians:MERIDIAN_NODES.map(x=>x.id),daoUpgrades:{dao_auto_meridian:1,dao_cave_blueprint:1,dao_clone_slot:1},reincarnationArtifacts:{owned:{spring_autumn_mirror:1},pendingChoices:[]},worldBoss:{tickets:3,lastTicketAt:stamp,crystals:100,lifeRebirthSeals:spec.requiredRebirthSeals,records:{[spec.requiredWorldBossId]:{lifeSlain:true,everSlain:true,bestBarsBroken:3,totalRaids:2,claimedBarMilestones:WORLD_BOSS_BAR_MILESTONES.filter(n=>n<=3)}}}}
  for(const [i,job] of (['travel','tower','furnace'] as const).entries()){const c=assignClone(old,i,job);assert(c);old={...old,clones:c}}
  const grid=old.caveGrid.map(r=>r.slice())
  grid[0][0]=buildCaveCell(0,0,'herb_plot',stamp);grid[0][1]=buildCaveCell(0,1,'spirit_spring',stamp)
  old={...old,caveGrid:grid,battlePillSlots:['battle_fury',null],pills:{...old.pills,battle_fury:1},retreatIntent:'breakthrough'}
  const bp=captureCaveBlueprint(old);assert(bp);old={...old,caveBlueprint:bp}
  assert(canReincarnate(old));const next=resetMortalLife(old,createGrandInitialState(stamp+1,old),null,0,old.lifeDoctrine,null,seededRandom(seed))
  const gates=evaluateReincarnationGate(old);assert.equal(gates.metCount,4)
  assert(!canUseCaveBlueprint(next));assert.deepEqual(next.caveBlueprint,bp);assert.equal(cloneCapacity(next),0)
  const chosen=next.reincarnationArtifacts!.pendingChoices[0], pick=pickReincarnationArtifactPatch(next,chosen);assert(pick)
  const n=apply(next,pick);assert(!pickReincarnationArtifactPatch(n,chosen))
  // Controlled tests AFTER the corresponding entry has reopened; no imitation of natural leveling.
  const caveOpen={...n,realmIndex:2,unlockedSystems:[...REALMS[2].unlocksSystems],spiritStones:0}
  const paid=restoreCaveBlueprint({...caveOpen,spiritStones:100000},stamp);assert(paid)
  const clonesOpen={...n,realmIndex:5},secondJobs=clonesOpen.clones.slots.map(x=>x.job)
  assert(secondJobs.every(x=>x==='idle'));assert.equal(cloneCapacity(clonesOpen),3)
  const withMem=resumeCultivation({...n,realmIndex:1,unlockedSystems:[...REALMS[1].unlocksSystems],pendingDestinyChoices:[],lastSavedAt:stamp},stamp+7200000)
  const noMem=resumeCultivation({...n,daoUpgrades:{...n.daoUpgrades,dao_auto_meridian:0},realmIndex:1,unlockedSystems:[...REALMS[1].unlocksSystems],pendingDestinyChoices:[],lastSavedAt:stamp},stamp+7200000)
  assert((withMem.pendingOfflineSummary?.openedMeridians.length??0)>(noMem.pendingOfflineSummary?.openedMeridians.length??0))
  const end=(s:GameState)=>({realm:s.realmIndex,stage:s.bestTowerWave,life:s.reincarnationCount+1,peak:s.towerPeakWave,cloneCapacity:cloneCapacity(s),cloneJobs:s.clones.slots.map(x=>x.job),meridians:s.unlockedMeridians.length,blueprintCells:s.caveBlueprint?.flat().filter(Boolean).length??0,battlePillSlots:s.battlePillSlots,retreatIntent:s.retreatIntent,seals:s.worldBoss?.lifeRebirthSeals,artifacts:s.reincarnationArtifacts?.owned})
  return {from:end(old),to:end(next),cave:{canRestoreOnReturn:canUseCaveBlueprint(next),whenReopenedCanRestore:canUseCaveBlueprint(caveOpen),unfundedPlacements:restoreCaveBlueprint(caveOpen,stamp)?.restored??0,fundedPlacements:paid.restored,cost:paid.cost},clones:{whenReopened:cloneCapacity(clonesOpen),jobs:secondJobs,restoredByHistory:secondJobs.filter(x=>x!=='idle').length},
    meridians:{at2hWithMemory:withMem.pendingOfflineSummary?.openedMeridians,at2hWithout:noMem.pendingOfflineSummary?.openedMeridians},paidGates:gates.seals.map(s=>s.id),newArtifactCandidates:next.reincarnationArtifacts!.pendingChoices}
}
const extinct=ref(g3,'docs/design/14g3/data/w1-e-lifecycle.json')
const matrix=ref(g4,'docs/design/14g4/w2-a/matrix.json')
const a=rows.filter(r=>r.profile==='crossWithGuard')
assert.deepEqual(a.map(x=>x.rush.readyAfterResume),[false,true,true])
assert(rows.filter(r=>r.profile==='crossNoGuard').every(r=>!r.rush.readyAfterResume))
assert(rows.every(r=>r.offline.earnedFloor===0))
assert(a.some(r=>r.rush.readyAfterResume && r.arena.charged?.won===0))
const rebirth=rebirthTrial()
const artifactEvidence=REINCARNATION_ARTIFACTS.map(spec=>{
  const bonus=readArtifactAggregateBonuses({reincarnationArtifacts:{owned:{[spec.id]:1},pendingChoices:[]}})
  const zero=readArtifactAggregateBonuses({})
  const delta=Object.fromEntries(Object.entries(bonus).filter(([k,v])=>typeof v!=='object' && k!=='count' && v!==zero[k as keyof typeof zero]))
  return {id:spec.id,name:spec.name,minRebirthIndex:spec.minRebirthIndex,firstStarChanged:delta}
})
assert.equal(artifactEvidence.length,9)
assert.deepEqual(extinct.mirror.filter(r=>r.frontier===200 && r.stars===1 && [3,3.001].includes(r.clearSec)).map(r=>r.fights),[40,200])
assert.equal(matrix.rows.length,40)
for(const r of rows){
  if(r.profile==='crossWithGuard' || r.profile==='crossNoGuard'){
    assert(r.cultivation.breakthroughCompleted && r.cultivation.realmTo===2)
    assert(r.cultivation.opened.length===7 && r.cultivation.guards===9)
  }
  if(r.profile==='at150')assert(r.cultivation.breakthroughCompleted && r.cultivation.realmTo===4)
  assert(r.cultivation.logicSeconds<180 && r.arena.plain.ticks<=180*ARENA_HZ)
}
assert.equal(rebirth.cave.unfundedPlacements,0)
assert.equal(rebirth.from.blueprintCells,rebirth.to.blueprintCells)
const shortVisit=resumeCultivation(control('before10'),stamp+599000)
assert.equal(shortVisit.pendingOfflineSummary,null)
const anchors = [
  ['src/App.tsx','return <ImmortalMountainMap state='],
  ['src/components/hub/GatheringCoffer.tsx','state.claimIdleChest()'],
  ['src/engine/towerAutoEngine.ts','claimIdleChestPatch({ ...state, ...accrued }, true)'],
  ['src/components/panels/tower/CofferAndRushSheets.tsx','state.activateFrontierRush()'],
  ['src/engine/returnLedger/readiness28.ts','after.bestTowerWave >= worldLimit'],
].map(([path,needle])=>{const txt=git('show',base+':'+path);const line=txt.split('\n').findIndex(s=>s.includes(needle))+1;assert(line>0);return {path,line,needle}})
const claimCallers = git('grep','-l','-F','state.claimIdleChest()',base,'--','src/components','src/App.tsx').split('\n').map(x=>x.slice(x.indexOf(':')+1))
assert.deepEqual(claimCallers,['src/components/hub/GatheringCoffer.tsx'])
const out={anchors,claimCallers,schema:'14g6.w1d.v1',base,seed,epoch:stamp,netFields:['spiritStones','qi','relicEssence','immortalSeekTokens'],hours,profiles,rows,rebirth,artifactEvidence,
upstream:{lifespan:g3,ledger:g4,oldStage200:extinct.mirror.filter((r:{frontier:number;clearSec:number;stars:number})=>r.frontier===200&&r.stars===1&&[3,3.001].includes(r.clearSec)).map((r:{clearSec:number;fights:number;skipped:number})=>({seconds:r.clearSec,fights:r.fights,skipped:r.skipped})),resourceCount:matrix.rows.length,srcTree:git('rev-parse',base+':src')},
negativeControls:['same time no second income','second chest claim net zero','unrecorded receipt unknown','same 64 without squad no rush','rush does not directly clear stage','even charged 65 can lose','clone assignment not inherited','unfunded blueprint no free construction','without old meridian memory no passive opens']}
process.stdout.write(JSON.stringify(out,null,2)+'\n')
