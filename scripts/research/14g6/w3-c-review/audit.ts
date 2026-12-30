import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createGrandInitialState,parseSave,serializeSave } from '../../../../src/engine/saveEngine'
import { WORLD_BOSS_BAR_MILESTONES, WORLD_BOSS_SPECS, REINCARNATION_GATE_SPECS, REINCARNATION_ARTIFACTS, ARTIFACT_UPGRADE_CRYSTAL_COST } from '../../../../src/data/playerLoopContract'
import { STAR_GUARDIAN_MAP, GUARDIAN_RANKS } from '../../../../src/data/starGuardians'
import { buyWorldBossShopItemPatch, readWorldBossState, settleWorldBossBattlePatch, sweepWorldBossPatch } from '../../../../src/engine/worldBossMetaEngine'
import { evaluateReincarnationGate, rollArtifactChoices, pickReincarnationArtifactPatch, upgradeReincarnationArtifactPatch } from '../../../../src/engine/reincarnationArtifactEngine'
import { canReincarnate, playerLoopRebirthPatch } from '../../../../src/engine/prestigeEngine'
import { REALMS } from '../../../../src/data/realms'
import { DISCLOSURE_REGISTRY } from '../../../../src/data/fiveDomainsContract'
import { toGrandStageRef } from '../../../../src/data/grandTowerContract'
import { planOldDomainSpeedSkip } from '../../../../src/engine/towerInk/artifactCombat'
import { towerRewardUpdate } from '../../../../src/engine/towerAutoEngine'
import { startAlchemyBatch, hasIngredients, herbBill } from '../../../../src/engine/alchemyEngine'
import { evaluateCaveGrid } from '../../../../src/engine/caveGrid'
import { PILL_MAP } from '../../../../src/data/pills'
import { HERB_MAP } from '../../../../src/data/herbs'
import { tendCave, caveCareOf } from '../../../../src/engine/farmEngine'
import { readStarGuardians, grantGuardianCopy, promoteGuardianRank } from '../../../../src/engine/starGuardians/engine'
import { seededRandom } from '../../../../src/utils/random'
import type { GameState } from '../../../../src/types/game'
const BASE='14891402409462bacffde61cc5507634e59dd128', G3='01baad0bd137049e746b111cd912eb5243067d86', G4='d2314518422fb958b5a606eda9936bc9508a5b9f', epoch=1767571200000,seed=140638
const upstream=(sha:string,path:string)=>JSON.parse(execFileSync('git',['show',sha+':'+path],{encoding:'utf8',maxBuffer:20*1024*1024}))
const local=(f:string)=>JSON.parse(fs.readFileSync('docs/design/14g6/'+f,'utf8'))
const g3=upstream(G3,'docs/design/14g3/data/w1-e-lifecycle.json'),g4=upstream(G4,'docs/design/14g4/w2-b/summary.json')
const b=local('w2-b/beats.json'),c=local('w2-c/budget.json'),d=local('w2-d/automation.json'),a=local('w2-a/decisions.json')
assert.equal(g3.sourceCommit,BASE);assert.equal(g4.baseline,BASE);assert.equal(b.base,BASE);assert.equal(c.metadata.base,BASE);assert.equal(d.base,BASE);assert.equal(a.baseline,BASE)
assert.ok(g4.findings.some(f=>f.id==='B01'&&f.signal.includes('500石')))
assert.equal(b.teaching.length,DISCLOSURE_REGISTRY.length)
const oldRegistry=new Map(DISCLOSURE_REGISTRY.map(d=>[d.id,d]))
for(const t of b.teaching){const old=oldRegistry.get(t.id);assert.ok(old&&t.permissionUnchanged&&t.nominalStage===old.unlockStage&&t.unlockRealmIndex===old.unlockRealmIndex&&t.unlockKind===old.unlockKind&&t.system===old.system);oldRegistry.delete(t.id)}
assert.equal(oldRegistry.size,0)
const fresh=createGrandInitialState(epoch)
const checkSave=(s:GameState)=>{const p=parseSave(serializeSave(s,epoch),epoch);assert.ok(p);return p}
const spec=REINCARNATION_GATE_SPECS[0],boss=spec.requiredWorldBossId
const hist=(bars:number,slain:boolean)=>({bestBarsBroken:bars,totalRaids:bars?1:0,everSlain:slain,lifeSlain:slain,claimedBarMilestones:WORLD_BOSS_BAR_MILESTONES.filter(x=>x<=bars)})
function qualified(life:number,slain:boolean,stamps:number,crystals=0):GameState{
 const z=REINCARNATION_GATE_SPECS[Math.min(3,life-1)]
 const base={...fresh,reincarnationCount:life-1,realmIndex:z.requiredRealmIndex,bestTowerWave:z.requiredTowerStage,towerPeakWave:700,
   unlockedSystems:[...REALMS[z.requiredRealmIndex].unlocksSystems]}
 return {...base,worldBoss:{...readWorldBossState(base,epoch),lifeRebirthSeals:stamps,crystals,tickets:2,records:{[z.requiredWorldBossId]:hist(8,slain)}}}
}
const gates=Array.from({length:5},(_,i)=>{
 const gate=REINCARNATION_GATE_SPECS[Math.min(i,3)]
 const x=checkSave(qualified(i+1,true,gate.requiredRebirthSeals))
 assert.ok(evaluateReincarnationGate(x).ready&&canReincarnate(x))
 const wrong=[{...x,bestTowerWave:gate.requiredTowerStage-1},{...x,realmIndex:gate.requiredRealmIndex-1},
   {...x,worldBoss:{...x.worldBoss!,lifeRebirthSeals:gate.requiredRebirthSeals-1}},
   {...x,worldBoss:{...x.worldBoss!,records:{[gate.requiredWorldBossId]:{...x.worldBoss!.records[gate.requiredWorldBossId],lifeSlain:false}}}}]
 assert.ok(wrong.every(r=>!evaluateReincarnationGate(r).ready))
 const chosen={...x,reincarnationArtifacts:{owned:{},pendingChoices:[REINCARNATION_ARTIFACTS[0].id]}}
 assert.ok(evaluateReincarnationGate(chosen).ready&&!canReincarnate(chosen))
 return {life:i+1,boss:gate.requiredWorldBossId,keeperCodec:'pass',fourRejected:wrong.length,pendingChoiceSeparatelyBlocks:true}
})
const before=checkSave(qualified(1,false,0))
const outcome=(mode:'daily_raid'|'true_kill',victory:boolean,bars:number)=>({bossId:boss,mode,victory,barsBroken:bars,totalDamage:0,hordeKills:0,shieldBreaks:0,pillarsBroken:0,starCoreBlasts:0,durationSec:75,usedManual:true})
const merge=(s:GameState,p:Partial<GameState>|null)=>p?{...s,...p}:s
const first=settleWorldBossBattlePatch(before,outcome('true_kill',true,0),epoch);assert.ok(first)
assert.equal(settleWorldBossBattlePatch(before,outcome('true_kill',false,0),epoch),null)
assert.equal(settleWorldBossBattlePatch({...before,bestTowerWave:spec.requiredTowerStage-1},outcome('true_kill',true,0),epoch),null)
const won=checkSave(merge(before,first)); assert.equal(won.worldBoss!.crystals,12)
assert.equal(settleWorldBossBattlePatch(won,outcome('true_kill',true,0),epoch),null)
const relive=merge(won,playerLoopRebirthPatch(won,seededRandom(seed))), rewon=merge(relive,settleWorldBossBattlePatch(relive,outcome('true_kill',true,0),epoch))
assert.equal(relive.worldBoss!.lifeRebirthSeals,0);assert.ok(!relive.worldBoss!.records[boss].lifeSlain&&relive.worldBoss!.records[boss].everSlain)
assert.equal(rewon.worldBoss?.crystals,12);assert.ok(rewon.worldBoss?.records[boss]?.lifeSlain)
const swept=merge(before,sweepWorldBossPatch(before,boss,epoch)); assert.ok(!swept.worldBoss?.records[boss]?.everSlain&&!swept.worldBoss?.records[boss]?.lifeSlain)
let pay=qualified(1,true,0,24);for(let i=0;i<3;i++)pay=merge(pay,buyWorldBossShopItemPatch(pay,'rebirth_seal'))
assert.equal(pay.worldBoss!.crystals,0);assert.equal(pay.worldBoss!.lifeRebirthSeals,3);assert.ok(canReincarnate(pay))
assert.equal(buyWorldBossShopItemPatch(pay,'rebirth_seal'),null);assert.equal(buyWorldBossShopItemPatch(qualified(1,true,0,7),'rebirth_seal'),null)
const pending=rollArtifactChoices(won,seededRandom(seed));assert.equal(pending.length,3)
const picks={...won,reincarnationArtifacts:{owned:{},pendingChoices:pending}},picked=merge(picks,pickReincarnationArtifactPatch(picks,pending[0]));assert.equal(pickReincarnationArtifactPatch(picked,pending[0]),null)
const artifacts=REINCARNATION_ARTIFACTS.map(x=>{
 const a={...qualified(4,true,0,12),reincarnationArtifacts:{owned:{[x.id]:1},pendingChoices:[]}}
 const z=upgradeReincarnationArtifactPatch(a,x.id);assert.ok(z);assert.equal(z.worldBoss!.crystals,0);assert.equal(z.reincarnationArtifacts!.owned[x.id],2)
 const insufficient={...a,worldBoss:{...a.worldBoss!,crystals:11}};assert.equal(upgradeReincarnationArtifactPatch(insufficient,x.id),null)
 const pending={...a,reincarnationArtifacts:{...a.reincarnationArtifacts,pendingChoices:[x.id]}}
 assert.equal(upgradeReincarnationArtifactPatch(pending,x.id),null)
 return {id:x.id,firstTier:x.minRebirthIndex,oneToTwo:ARTIFACT_UPGRADE_CRYSTAL_COST[1],allCaps:[1,2,3,4].map(i=>ARTIFACT_UPGRADE_CRYSTAL_COST[i])}
})
// Independent exhaustive legacy mirror-boundary enumeration; no copied W2-D route.
let mirrorCases=0
for(const star of [0,1,5])for(const stage of [1,49,50,51,99,100,199,200,249,350,599,600])for(const sec of [2.999,3,3.001]){
 const s={...fresh,towerPeakWave:600,reincarnationArtifacts:{owned:star?{spring_autumn_mirror:star}:{},pendingChoices:[]}}
 const result=toGrandStageRef(stage).isDomainBoss?{nextStage:stage+1,skippedStages:[]}:planOldDomainSpeedSkip(s,stage,sec)
 assert.ok(result.skippedStages.every(n=>n>stage&&n<=600&&!toGrandStageRef(n).isDomainBoss))
 assert.ok(result.skippedStages.length<=(star===5?10:star===1?5:0))
 if(sec>3)assert.equal(result.skippedStages.length,0);mirrorCases++
}
const old={...fresh,realmIndex:4,unlockedSystems:[...REALMS[4].unlocksSystems],bestTowerWave:200,towerPeakWave:200,towerRewardWave:200}
assert.ok(!towerRewardUpdate(old,200)&&towerRewardUpdate({...old,towerRewardWave:0},200))
type Mark={stage:number,account:string,life:number,era:number,revision:string,kind:'victory'|'passed',paid:boolean}
const mark=(stage:number):Mark=>({stage,account:'fixture-A',life:1,era:0,revision:'combat-r1',kind:'victory',paid:true})
function checkRoad(current:number,win:boolean,proofs:Mark[],enabled:boolean){
 if(!enabled||!win||current%50===0||current>=200)return []
 const proves=(stage:number)=>proofs.some(m=>m.stage===stage&&m.kind==='victory'&&m.paid&&m.account==='fixture-A'&&m.life===1&&m.era===0&&m.revision==='combat-r1')
 if(!proves(current))return []
 let list:number[]=[]
 for(let i=current+1;i<=current+2;i++){
   if(i>200||toGrandStageRef(i).isDomainBoss||!proves(i))break
   list.push(i)
 }return list
}
const roadCases=[
 {label:'valid',at:1,win:true,p:[mark(1),mark(2),mark(3)],enabled:true,expected:[2,3]},
 {label:'domain-king-even-known',at:48,win:true,p:[mark(48),mark(49),mark(50)],enabled:true,expected:[49]},
 {label:'hole',at:1,win:true,p:[mark(1),mark(3)],enabled:true,expected:[]},
 {label:'unpaid',at:1,win:true,p:[mark(1),{...mark(2),paid:false}],enabled:true,expected:[]},
 {label:'foreign',at:1,win:true,p:[mark(1),{...mark(2),account:'other'}],enabled:true,expected:[]},
 {label:'era',at:1,win:true,p:[mark(1),{...mark(2),era:1}],enabled:true,expected:[]},
 {label:'old-rule',at:1,win:true,p:[mark(1),{...mark(2),revision:'old'}],enabled:true,expected:[]},
 {label:'previous-skip-is-not-proof',at:1,win:true,p:[mark(1),{...mark(2),kind:'passed' as const}],enabled:true,expected:[]},
 {label:'not-won',at:1,win:false,p:[mark(1),mark(2)],enabled:true,expected:[]},
 {label:'stop',at:1,win:true,p:[mark(1),mark(2)],enabled:false,expected:[]},
]
for(const q of roadCases)assert.deepEqual(checkRoad(q.at,q.win,q.p,q.enabled),q.expected)
// Old settled receipt vs recomputing the same historical clear under a NEW modifier.
let curr=qualified(1,false,0);curr={...curr,realmIndex:3,bestTowerWave:115,towerPeakWave:115}
const payAt=(s:GameState,bars:number)=>merge(s,settleWorldBossBattlePatch(s,outcome('daily_raid',true,bars),epoch)).worldBoss!.crystals-s.worldBoss!.crystals
const historical=payAt(curr,8)
const later={...curr,reincarnationArtifacts:{owned:{world_bell:5},pendingChoices:[]}}
const repriced=payAt(later,8);assert.ok(repriced>historical)
// A later-life, old-red-ever-killed matched pair too: set past true kill in this controlled fixture.
const advanced={...curr,reincarnationCount:3,towerPeakWave:600,worldBoss:{...curr.worldBoss!,records:{[boss]:{...hist(8,true),lifeSlain:false}}}}
const advancedBonus={...advanced,reincarnationArtifacts:{owned:{world_bell:5},pendingChoices:[]}}
const laterLifeBefore=payAt(checkSave(advanced),8),laterLifeRepriced=payAt(checkSave(advancedBonus),8)
assert.ok(laterLifeRepriced>laterLifeBefore)
const plus=merge(curr,sweepWorldBossPatch(curr,boss,epoch)).worldBoss!.crystals-curr.worldBoss!.crystals
type Receipt={id:string,source:string,account:string,life:number,era:number,config:string,kind:'real'|'trial',settled:boolean,ordinary:number}
const rec=(i:number):Receipt=>({id:'receipt-'+i,source:'battle-and-ticket-debit-'+i,account:'fixture-A',life:1,era:0,config:'raid-r1|no-bell|formation-1',kind:'real',settled:true,ordinary:historical})
function eligible(r:Receipt[]){
 return r.length===3&&new Set(r.map(x=>x.id)).size===3&&new Set(r.map(x=>x.source)).size===3&&r.every(x=>x.account==='fixture-A'&&x.life===1&&x.era===0&&x.config==='raid-r1|no-bell|formation-1'&&x.kind==='real'&&x.settled)
}
const three=[rec(1),rec(2),rec(3)]
const receiptCases=[{id:'independent-positive',r:three,expected:true},
 ...[
  {id:'distinct-IDs-same-debit',r:[rec(1),{...rec(2),source:rec(1).source},{...rec(3),source:rec(1).source}]},
  {id:'same-ID',r:[rec(1),rec(1),rec(1)]},
  {id:'cross-era-rebirth-count-equal',r:[rec(1),rec(2),{...rec(3),era:1}]},
  {id:'cross-role',r:[rec(1),rec(2),{...rec(3),account:'other'}]},
  {id:'config-after-bell',r:[rec(1),rec(2),{...rec(3),config:'raid-r1|5-star-bell|formation-1'}]},
  {id:'trial',r:[rec(1),rec(2),{...rec(3),kind:'trial' as const}]},
  {id:'unsettled',r:[rec(1),rec(2),{...rec(3),settled:false}]}
 ].map(x=>({...x,expected:false}))]
for(const t of receiptCases)assert.equal(eligible(t.r),t.expected)
const floor=Math.min(...three.map(x=>x.ordinary));assert.equal(floor,historical)
// Distinct origin for authorizations: even after ticket recharge restores identical balance,
// stale epoch/account/sequence prevents another debit. This is candidate pure policy, not production transactions.
function permit(input:{id:string,clock:number,revision:number,expectedTickets:number},latest:{clock:number,revision:number,tickets:number,consumed:string[]}){
 return input.clock===latest.clock&&input.revision===latest.revision&&input.expectedTickets===latest.tickets&&!latest.consumed.includes(input.id)
}
const one={id:'once',clock:epoch,revision:1,expectedTickets:2}
const stale=[
 {label:'original',state:{clock:epoch,revision:1,tickets:2,consumed:[]},ok:true},
 {label:'after-consume',state:{clock:epoch,revision:2,tickets:0,consumed:['once']},ok:false},
 {label:'ticket-balance-same-after-regen',state:{clock:epoch+86400000,revision:3,tickets:2,consumed:[]},ok:false},
 {label:'same-clock-revision-changed',state:{clock:epoch,revision:2,tickets:2,consumed:[]},ok:false},
 {label:'duplicate-on-restored-balance',state:{clock:epoch,revision:1,tickets:2,consumed:['once']},ok:false}
];for(const q of stale)assert.equal(permit(one,q.state),q.ok)
// Faction separation from real promote rules. bo_qing owns rank 1: 60 correct faction marks required, even no copy.
const hero='bo_qing',faction=STAR_GUARDIAN_MAP[hero].faction,need=GUARDIAN_RANKS[2].eliteCost.traces
const sg0=grantGuardianCopy(readStarGuardians(fresh),hero).sg
const guardFixture={...fresh,realmIndex:8,starGuardians:{...sg0,owned:{[hero]:{...sg0.owned[hero]!,rank:1}},materials:{...sg0.materials,traces:{court:60,shadow:0,domains:60,rogue:60}}}}
assert.equal(faction,'shadow');assert.equal(promoteGuardianRank(guardFixture,hero),null)
const proper={...guardFixture,starGuardians:{...guardFixture.starGuardians,materials:{...guardFixture.starGuardians.materials,traces:{court:60,shadow:60,domains:60,rogue:60}}}}
const promoted=promoteGuardianRank(proper,hero);assert.ok(promoted);assert.deepEqual(promoted.starGuardians!.materials.traces,{court:60,shadow:0,domains:60,rogue:60})
const recipe=PILL_MAP.qi_gathering_pill, wrongFarm={green_spirit_grass:1,ancient_star_lotus:99}
assert.equal(hasIngredients(recipe,wrongFarm),false)
const bill=herbBill(recipe,{green_spirit_grass:2,ancient_star_lotus:9});assert.equal(bill[0].left,0)
const mature={...fresh,unlockedSystems:[...new Set([...fresh.unlockedSystems,'cave'])],caveCare:{...caveCareOf(fresh),autoGather:false},caveGrid:fresh.caveGrid.map((row,i)=>row.map((cell,j)=>i===0&&j===0?{...cell,buildingId:'herb_plot',farm:{herbId:'ancient_star_lotus',progressSec:HERB_MAP.ancient_star_lotus.growthSec,keptSec:0}}:cell))}
assert.equal(tendCave(mature,{type:'gather'},0,seededRandom(seed)),null)
const protection=local('w2-a/decisions.json').protection
const summary={schema:'14g6.w3-c-cross-audit.v1',baseline:BASE,g3:G3,g4:G4,
 sourceAndScope:'冻结表与纯函数复算；调用者提供胜利/历史实绩不等于赢得真实战斗，候选守门纯函数不是生产原子事务。',
 crossRead:{disclosureNodes:DISCLOSURE_REGISTRY.length,exactNodePermissionsRetained:DISCLOSURE_REGISTRY.length,proposedBeatCount:b.beats.length,candidateArtifacts:d.artifacts.length,referenceArtifacts:REINCARNATION_ARTIFACTS.length,protectedResourceRows:a.rows.length,actualG4B01Marked:g4.findings.some(f=>f.id==='B01'),G3RepeatedFirstKillZero:g3.upper.sourceAwardRepeat===0},
 gates,firstKill:{first:won.worldBoss?.crystals,afterRepeatSameLifeNoPatch:true,secondLifeNoFirstReward:rewon.worldBoss!.crystals-won.worldBoss!.crystals,sweepsDontProduceTrueKill:true,shop:{threeCost:24,shortOneRejects:true},firstChoiceCount:pending.length,pickReplayBlocked:true},
 artifacts,mirrorCases,roadCases:roadCases.map(q=>({id:q.label,pass:true,admitted:q.expected})),oldTowerReward:{paidNoNewReward:true,unpaidFound:true},
 witness:{syntheticIsolatedFirstLifeModifierCounterexample:true,laterLifeCodecPair:[laterLifeBefore,laterLifeRepriced],originalHistoricalOneRaidCrystals:historical,newModifierRepriceOneRaidCrystals:repriced,plainSweepOneRaidCrystals:plus,
  proposalOriginalReceiptFloor:floor,warning:'三证必须从原真实结算取常规实际收益，不得把历史bars按新神器、道阶、纪元重新铸价；新条件下可重新验证。',cases:receiptCases.map(x=>({id:x.id,authorized:x.expected}))},
 stale:stale.map(t=>({id:t.label,authorized:t.ok})),
 ownProperty:{crossFactionDeniedDespiteOther180:true,correctFactionDebit:need,ordinaryRecipeRejectsRareSubstitute:true,protectedLivePlantNoAutoGather:true,
 w2aSelfReviewLimit:`W2-A 原型未接生产读写、结算／跨端原子性、真实档迁移与辅助书复盘；独立不以自验 ${protection.rejectedDiscreteValues} 种值替代上线验证。`}
}
assert.equal(artifacts.length,9);assert.equal(g3.gateRows.length,5)
console.log(JSON.stringify(summary,null,2))
