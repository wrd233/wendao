// Conditional macro-time model. Public entry is deterministic, never persists a save or reaches the network.
// All clocks here are model clocks; an accepted settlement is not a live combat win.
import {GRAND_DOMAINS, grandRealmSpec, grandIdleStonesPerMin} from '../../../../src/data/grandTower'
import {GRAND_ABYSS_START, GRAND_ABYSS_BAND_SIZE, MORTAL_GRAND_CAP, STAGES_PER_DOMAIN, grandStageHpBudget, grandStageTimeLimitSec,toGrandStageRef} from '../../../../src/data/grandTowerContract'
import {REINCARNATION_GATE_SPECS as GATES, REINCARNATION_ARTIFACTS as ARTS, ARTIFACT_UPGRADE_CRYSTAL_COST as PRICES, MAX_ARTIFACT_STARS,
  REBIRTH_SEAL_CRYSTAL_COST, WORLD_BOSS_SPECS as BOSSES, WORLD_BOSS_MAX_BARS, WORLD_BOSS_RAID_DURATION_SEC, WORLD_BOSS_KILL_DURATION_SEC, type ReincarnationArtifactId as Id} from '../../../../src/data/playerLoopContract'
import {MAHAYANA_REALM_INDEX, realmForState} from '../../../../src/data/realms'
import {rankGateWave} from '../../../../src/data/heartDemon'
import {ASCENSION_RITE} from '../../../../src/data/ascension'
import {createGrandInitialState} from '../../../../src/engine/saveEngine'
import {materialRates} from '../../../../src/engine/resourceDisclosure'
import {readArtifactAggregateBonuses as agg, pickReincarnationArtifactPatch as pick, upgradeReincarnationArtifactPatch as upgrade} from '../../../../src/engine/reincarnationArtifactEngine'
import {canReincarnate,canReturnToMortalRealm,resetMortalLife,recoverOldDomainPatch} from '../../../../src/engine/prestigeEngine'
import {getWorldBossAvailability,settleWorldBossBattlePatch as settleRaid,readWorldBossState,buyWorldBossShopItemPatch} from '../../../../src/engine/worldBossMetaEngine'
import {artifactCombatModifiers as artCombat,planOldDomainSpeedSkip} from '../../../../src/engine/towerInk/artifactCombat'
import {beginGrandBreakthroughPatch,completeGrandAscension} from '../../../../src/engine/tribulationEngine'
import {advanceAscension,guardAscension} from '../../../../src/engine/ascensionEngine'
import {grandTowerWorldLimit,settleGrandTowerClearPatch} from '../../../../src/engine/towerAutoEngine'
import type {GameState} from '../../../../src/types/game'

export const PROFILES={
 low:{activeMinutes:5,claimHours:8,raidSlots:1,bars:3,power:.86,oldPower:2.7,guardianShare:0,picks:['spring_autumn_mirror','world_bell','ten_thousand_swords_box','eternal_chronicle']},
 regular:{activeMinutes:15,claimHours:12,raidSlots:2,bars:8,power:1.05,oldPower:3.4,guardianShare:.18,picks:['spring_autumn_mirror','ten_thousand_swords_box','world_bell','star_myriad_seal','eternal_chronicle']},
 specialist:{activeMinutes:30,claimHours:12,raidSlots:2,bars:18,power:1.33,oldPower:4.2,guardianShare:.3,picks:['ten_thousand_swords_box','spring_autumn_mirror','star_myriad_seal','world_bell','eternal_chronicle']},
} as const
export type Profile=keyof typeof PROFILES
export type Mode='v13'|'v15'
export type LifeRow={life:number,catchupMinutes:number,exploreMinutes:number,elapsedDays:number,catchupDay:number|null,firstNewDay:number|null,ownedCount:number,startDay:number,oldPeak:number,goal:number,crystalWaitDays:number,stoneWaitDays:number,fights:number,skipped:number}
export type Knobs={days?:number,raidBars?:number,powerFactor?:number,clearMirrorTrial?:boolean,forcedFirst?:Id,allowGuard?:boolean}
const epoch=Date.UTC(2026,0,5), daySec=86400
const round=(n:number)=>Math.round(n*1e4)/1e4
function mix(seed:number,life:number,stage:number,stream:number){
 let x=(seed^Math.imul(life,0x9e3779b1)^Math.imul(stage,0x85ebca6b)^Math.imul(stream,0xc2b2ae35))>>>0
 x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return ((x^(x>>>16))>>>0)/4294967296
}
// V15 old-record-only fork: retain all <=3s rights; between 3s and 3+3w seconds
// offer an integer fraction of the baseline fast-win skip. No frontier or king bypass.
export function smoothSkip(s:GameState,stage:number,clearSec:number,mode:Mode,w:number):number[]{
 if(toGrandStageRef(stage).isDomainBoss)return []
 const v13=planOldDomainSpeedSkip(s,stage,clearSec).skippedStages
 if(mode==='v13'||w<=0||clearSec<=3||clearSec>3+3*w)return v13
 const max=planOldDomainSpeedSkip(s,stage,3).skippedStages
 return max.slice(0,Math.floor(max.length*(1-(clearSec-3)/(3*w))))
}
const plan=(profile:Profile,forcedFirst?:Id)=>[...new Set([...(forcedFirst?[forcedFirst]:[]),...PROFILES[profile].picks,...ARTS.map(a=>a.id)])] as Id[]
function addArt(s:GameState,id:Id,stars:number):GameState{
 return {...s,reincarnationArtifacts:{owned:{...s.reincarnationArtifacts?.owned,[id]:stars},pendingChoices:[]}}
}
function formation(s:GameState,stage:number){
 const oldPeak=s.towerPeakWave
 const ref=toGrandStageRef(stage)
 if(!ref.abyss){
   const d=GRAND_DOMAINS[ref.domain-1]
   s={...s,realmIndex:stage<=10?0:d.realmIndex,domainSegment:d.domainSegment,minorSubStage:3,realmSubStage:2}
 }
 return {...s,towerPeakWave:oldPeak}
}
// Response model conditional on the current stage's reference investment. Unpriced event skills
// are returned in artifactVector, not smuggled into raw combat time by multiplying unrelated stats.
export function secondsAt(s:GameState,stage:number,profile:Profile,seed:number,factor=1){
 const p=PROFILES[profile],a=artCombat(s,{stage}),ref=toGrandStageRef(stage)
 const build=(1+p.guardianShare*(a.guardian-1))*(1+Math.min(.2,Math.max(0,a.team-1)*.12))
 const base=grandStageHpBudget(ref.slot)/p.power/factor
 const bossOpening=(a.fullRage&&p.guardianShare)?Math.min(1.5,grandStageHpBudget(ref.slot)*.05):0
 const response=base/build/(a.old?p.oldPower*a.oldDamage:1)
 return Math.max(.7,response*(.92+.16*mix(seed,s.reincarnationCount+1,stage,1))-bossOpening)
}
function preparedRite(s:GameState,spiritGuard:boolean,mirror:boolean){
 const d=GRAND_DOMAINS.at(-1)!
 const a={...s,realmIndex:MAHAYANA_REALM_INDEX,domainSegment:d.domainSegment,minorSubStage:3 as const,realmSubStage:2 as const,ascensionMirrorCleared:mirror,realmCelebration:null}
 const req=realmForState(a).breakthroughReq
 // Model conditions: Q/spirit and mirror performance input, not supplied in a production run.
 let b={...a,qi:req.qi,spirit:req.spiritMin} as GameState
 const patch=beginGrandBreakthroughPatch(b)
 if(!patch?.ascensionTrial)return null
 b={...b,...patch}
 for(let i=0;i<ASCENSION_RITE.lightning.length;i++){
   let tr=b.ascensionTrial!
   if(spiritGuard){
    tr=advanceAscension(tr,tr.strikeTimeLeft-.4).trial;b={...b,ascensionTrial:tr,...guardAscension({...b,ascensionTrial:tr},'spirit')};tr=b.ascensionTrial!
   }
   const hit=advanceAscension(tr,tr.strikeTimeLeft)
   if(hit.outcome==='failed')return null
   if(hit.outcome==='success')return completeGrandAscension(b,hit.trial,createGrandInitialState(epoch,b))
   b={...b,ascensionTrial:hit.trial}
 }
 return null
}
export function artifactVector(s:GameState,profile:Profile,seed:number,mode:Mode='v13'){
 const m=agg(s),stage=150
 const formationAt=(stage:number)=>formation({...s,towerPeakWave:200,bestTowerWave:200},stage)
 const a=artCombat(s,{stage:201,worldBoss:true})
 let fights=0,active=0
 for(let j=1;j<=200;){const st=formationAt(j),sec=secondsAt(st,j,profile,seed);active+=sec+2;fights++;j+=1+smoothSkip(st,j,sec,mode,mode==='v13'?0:1).length}
 const front=secondsAt(formationAt(201),201,profile,seed),stone=materialRates(s,stage,0,false).stones
 return {old200Minutes:round(active/60),oldFights:fights,front201Seconds:round(front),stonesSec:round(stone),cultivation:m.cultivationMult,guardianRankLift:m.guardianRankLift,fullRage:m.guardianFullRage,raidBonus:m.raidCrystalBonus,raidMechanic:a.bell,extraTickets:m.extraTicketsPerDay,herbArray:m.arrayAndHerbMult,alchemyYield:m.alchemyYieldMult,demonPool:m.demonPoolBonus,demonLoss:m.demonLossRate,weaponCapacity:m.weaponLevelLift,salvage:m.salvageMult,daoXp:m.daoExpMult,secondaryDaoShare:m.secondaryDaoShare,extraDestiny:m.extraDestinySlots,sealRelief:m.mortalSealRelief}
}
export function artifactComparison(){
 const s={...createGrandInitialState(epoch),towerPeakWave:200,bestTowerWave:200}
 const full=ARTS.reduce((q,a)=>addArt(q,a.id,MAX_ARTIFACT_STARS),s)
 return {empty:artifactVector(s,'regular',17),full:artifactVector(full,'regular',17),v15Full:artifactVector(full,'regular',17,'v15'),
 rows:ARTS.map(a=>({id:a.id,name:a.name,one:artifactVector(addArt(s,a.id,1),'regular',17),five:artifactVector(addArt(s,a.id,5),'regular',17),without:artifactVector(addArt(full,a.id,0),'regular',17),v15Solo5OldMinutes:artifactVector(addArt(s,a.id,5),'regular',17,'v15').old200Minutes,v15DropOneOldMinutes:artifactVector(addArt(full,a.id,0),'regular',17,'v15').old200Minutes}))}
}
export function runLifecycle(profile:Profile,mode:Mode,seed:number,smoothScale=1,knobs:Knobs={}){
 const p=PROFILES[profile],order=plan(profile,knobs.forcedFirst), maxDays=knobs.days??730
 let s=createGrandInitialState(epoch),seedCounter=0
 const rewardRng=()=>mix(seed,s.reincarnationCount+1,++seedCounter,73)
 const face=()=>ARTS.reduce((n,a)=>n+(s.reincarnationArtifacts?.owned[a.id]??0),0)
 let wall=0, ds=0, spent=0, gateAt=0, oldPeak=0, sealPaid=0,starsPaid=0,raidEarned=0,killEarned=0, raids=0, turn=0,stage=0,ascendedDay:null|number=null,abyssStage=0,nineDay:null|number=null,maxDay:null|number=null
 let reason='horizon',stopped=false,lastWait='',lastDay=0,atMinute:null|{life:number,stage:number}=null,day30:null|{life:number,stage:number,stars:number}=null
 let caught=0,explored=0,lStart=0,cDay:null|number=null,fDay:null|number=null,wCrystal=0,wStone=0,fights=0,skipped=0,maxOldWall=0,maxRiteWall=0
 const lives:LifeRow[]=[]
 const clock=()=>round(ds+spent/daySec)
 const active=(n:number,priorStage=stage)=>{if(ds===0&&spent<60&&spent+n>=60&&!atMinute)atMinute={life:turn+1,stage:spent+n===60?stage:priorStage};spent+=n;wall=clock()}
 const goal=()=>turn===4&&s.realmIndex===11?grandTowerWorldLimit(s):GATES[Math.min(turn,GATES.length-1)].requiredTowerStage
 const snapshot=()=>({life:turn+1,catchupMinutes:round(caught/60),exploreMinutes:round(explored/60),elapsedDays:clock(),catchupDay:cDay,firstNewDay:fDay,ownedCount:agg(s).count,startDay:lStart,oldPeak,goal:goal(),crystalWaitDays:wCrystal,stoneWaitDays:wStone,fights,skipped})
 function rest(r:string){lastWait=r; if(r==='crystals')wCrystal++;if(r==='stones')wStone++}
 function stop(r:string){reason=r;stopped=true}
 function trypass(id:Id, reserve:number){
  const n=s.reincarnationArtifacts?.owned[id]??0
  if(!n||n>=MAX_ARTIFACT_STARS||!s.worldBoss||s.worldBoss.crystals-reserve<PRICES[n])return false
  const up=upgrade(s,id);if(!up)return false
  starsPaid+=s.worldBoss.crystals-up.worldBoss!.crystals;s={...s,...up};return true
 }
 function upgradeSpare(){
  const reserve=GATES[Math.min(turn,GATES.length-1)].requiredRebirthSeals*REBIRTH_SEAL_CRYSTAL_COST
  for(const id of order)while(trypass(id,reserve)){}
  if(face()===ARTS.length*MAX_ARTIFACT_STARS&&maxDay===null)maxDay=clock()
 }
 function endLife(fromUpper=false){
  if(!(fromUpper?canReturnToMortalRealm(s):canReincarnate(s)))throw new Error('Refused transition:')
  const previousPeak=s.towerPeakWave
  lives.push(snapshot())
  const next=resetMortalLife(s,createGrandInitialState(epoch+turn+1,s),null,0,s.lifeDoctrine,null,rewardRng)
  const choices=next.reincarnationArtifacts?.pendingChoices??[]
  const id=order.find(id=>choices.includes(id)),picked=id?pick(next,id):{}
  if(id&&!picked)throw new Error('Choice rejected')
  s={...next,...picked,pendingDestinyChoices:[],activeDestinyId:next.pendingDestinyChoices[0]??null,unlockedMeridians:[...new Set([...next.unlockedMeridians,'small_cycle'])]}
  turn++;gateAt=0;stage=0;oldPeak=previousPeak
  caught=0;explored=0;cDay=null;fDay=null;wStone=0;wCrystal=0;fights=0;skipped=0;lStart=clock()
  if(agg(s).count===ARTS.length&&nineDay===null)nineDay=clock()
  upgradeSpare()
 }
 for(ds=0;ds<maxDays&&!stopped;ds++){
  const now=epoch+ds*daySec*1000,lastStage=stage
  lastDay=ds;spent=0;lastWait=''
  if(ds>0)s={...s,spiritStones:s.spiritStones+Math.floor(materialRates(s,lastStage,0,false).stones*p.claimHours*3600)}
  if(s.worldBoss||stage>=BOSSES[0].raidUnlockStage)s={...s,worldBoss:readWorldBossState(s,now)}
  const available=BOSSES.filter(b=>stage>=b.raidUnlockStage).at(-1)
  if(available&&s.worldBoss){
   const count=Math.min(p.raidSlots,s.worldBoss.tickets)
   for(let i=0;i<count;i++){
    if(spent+WORLD_BOSS_RAID_DURATION_SEC>p.activeMinutes*60)break
    const baselineBars=knobs.raidBars??p.bars
    const bars=baselineBars?Math.min(WORLD_BOSS_MAX_BARS,baselineBars+Math.floor(mix(seed,turn+1,ds*8+i,3)*2)):0
    const before=s.worldBoss!.crystals
    const outcome=settleRaid(s,{bossId:available.id,mode:'daily_raid',victory:bars>0,barsBroken:bars,totalDamage:0,hordeKills:0,shieldBreaks:0,pillarsBroken:0,starCoreBlasts:0,durationSec:WORLD_BOSS_RAID_DURATION_SEC,usedManual:true},now)
    if(!outcome)throw new Error('Ticket/ledger mismatch')
    s={...s,...outcome};raidEarned+=s.worldBoss!.crystals-before;raids++;active(WORLD_BOSS_RAID_DURATION_SEC)
   }
  }
  upgradeSpare()
  for(let step=0;step<3000&&!stopped;step++){
   if(maxDay!==null&&abyssStage>=GRAND_ABYSS_START){stop('full-stars-after-verified-abyss-settlement');break}
   const spec=GATES[Math.min(turn,GATES.length-1)]
   const normalEnd=turn!==4&&stage>=spec.requiredTowerStage
   if(normalEnd){
    const b=BOSSES.find(x=>x.id===spec.requiredWorldBossId)!
    if(!s.worldBoss?.records[b.id]?.lifeSlain){
     if(spent+WORLD_BOSS_KILL_DURATION_SEC>p.activeMinutes*60)break
     if(!getWorldBossAvailability(s,b.id,now).canTrueKill){stop('true-kill-locked');break}
     const prev=s.worldBoss?.crystals??0
     const receipt=settleRaid(s,{bossId:b.id,mode:'true_kill',victory:true,barsBroken:0,totalDamage:0,hordeKills:0,shieldBreaks:0,pillarsBroken:0,starCoreBlasts:0,durationSec:WORLD_BOSS_KILL_DURATION_SEC,usedManual:true},now)
     if(!receipt)throw new Error('Failed modeled kill receipt')
     s={...s,...receipt};killEarned+=s.worldBoss!.crystals-prev;active(WORLD_BOSS_KILL_DURATION_SEC)
    }
    while(s.worldBoss!.lifeRebirthSeals<spec.requiredRebirthSeals){
     const buy=buyWorldBossShopItemPatch(s,'rebirth_seal');if(!buy)break
     sealPaid+=s.worldBoss!.crystals-buy.worldBoss!.crystals;s={...s,...buy}
    }
    if(!canReincarnate(s)){rest('crystals');break}
    endLife();continue
   }
   if(turn===4&&stage===MORTAL_GRAND_CAP&&s.realmIndex!==11){
    const spec=grandRealmSpec(GRAND_DOMAINS.length-1)
    if(s.spiritStones<spec.spiritStones){rest('stones');break}
    const riteBudget=45
    if(spent+riteBudget>p.activeMinutes*60)break
    const asc=preparedRite(s,knobs.allowGuard!==false,knobs.clearMirrorTrial!==false)
    if(!asc){stop(knobs.clearMirrorTrial===false?'mirror-trial-not-proved':'nine-bolts-failed');break}
    active(riteBudget);s={...asc,ascensionResult:null};ascendedDay=clock();continue
   }
   if(turn===4&&s.realmIndex===11&&stage>=grandTowerWorldLimit(s)){
    // No granted upper rank or off-by-one 115 -> 650 proxy. Accept first-rank wall, then explicitly return.
    maxRiteWall=stage;endLife(true);continue
   }
   // At every 50-stage border, before entering next domain, pay the frozen stone gate once.
   // Q, spirit, small-cycle and trial skill are conditioned available: not V13 natural acquisition time.
   if(stage>0&&stage<MORTAL_GRAND_CAP&&stage%STAGES_PER_DOMAIN===0&&stage!==gateAt){
    const spiritStones=grandRealmSpec(stage/STAGES_PER_DOMAIN-1).spiritStones
    const recovered=recoverOldDomainPatch({...s,minorSubStage:3,realmSubStage:2})
    if(!recovered&&s.spiritStones<spiritStones){rest('stones');break}
    s=recovered?{...s,...recovered}:{...s,spiritStones:s.spiritStones-spiritStones}
    gateAt=stage
   }
   const dest=stage+1, st=formation(s,dest), ref=toGrandStageRef(dest)
   const seconds=secondsAt(st,dest,profile,seed,knobs.powerFactor??1)
   if(seconds>grandStageTimeLimitSec(ref.slot)){stop('encounter-timeout');break}
   const elapsed=seconds+2 // common assumed switching/settling time, outside speed-skip test
   if(spent+elapsed>p.activeMinutes*60)break
   const skip=smoothSkip(st,dest,seconds,mode,smoothScale)
   const nextStage=skip.at(-1)??dest
   if(nextStage>Math.max(dest,oldPeak)||skip.some(x=>toGrandStageRef(x).isDomainBoss))throw new Error('Skipped new frontier or king')
   const old=dest<=oldPeak
   if(old)caught+=elapsed;else explored+=elapsed
   const priorStage=stage;stage=nextStage;fights++;skipped+=skip.length;active(elapsed,priorStage)
   if(old&&stage>=oldPeak&&cDay===null)cDay=clock()
   if(!old&&fDay===null)fDay=clock()
   const idleIncome=Math.floor(materialRates(st,dest,0,false).stones*elapsed)
   let reward=0
   for(const cleared of [dest,...skip]){
    const r=toGrandStageRef(cleared)
    reward+=Math.floor(grandIdleStonesPerMin(cleared)*(cleared!==dest?.22:r.isDomainBoss?.9:r.isHardWall||r.isMiniBoss?.45:.22))
   }
   // Distinguish a settlement unit test from an actual arena win. Only 601+ uses live settlement.
   if(ref.abyss){
    const receipt=settleGrandTowerClearPatch(st,{stage:dest,seed})
    if(!receipt||receipt.bestTowerWave!==dest){stop('upper-settlement-refused');break}
    s={...st,...receipt,spiritStones:(receipt.spiritStones??st.spiritStones)+idleIncome+reward};abyssStage=Math.max(abyssStage,dest)
   }else s={...st,bestTowerWave:nextStage,towerPeakWave:Math.max(st.towerPeakWave,nextStage),heartDemonFrontier:Math.max(st.heartDemonFrontier??0,nextStage),spiritStones:st.spiritStones+reward+idleIncome}
   maxOldWall=Math.max(maxOldWall,oldPeak)
  }
  if(ds===0&&!atMinute)atMinute={life:turn+1,stage}
  if(ds===29)day30={life:turn+1,stage,stars:face()}
 }
 const terminal={reason:reason==='horizon'&&lastWait?reason+'-'+lastWait:reason,day:round(lastDay+spent/daySec),stage,fullNineDay:nineDay,fullStarsDay:maxDay,ascendedDay,abyssStage,rank0Stop:maxRiteWall||null,completedTurns:turn,owned:agg(s).count,stars:face()}
 return {profile,mode,seed,smoothScale,atMinute,day30,rank1Gate:{grand:rankGateWave(1,s),legacy:rankGateWave(1)},lives:lives.slice(0,5),partialLife:stopped&&maxDay!==null?null:{...snapshot(),elapsedDays:terminal.day},terminal,
  economy:{raidEarned,killEarned,sealPaid,starsPaid,raids,crystals:s.worldBoss?.crystals??0,accountingDiff:raidEarned+killEarned-sealPaid-starsPaid-(s.worldBoss?.crystals??0)},maxOldWall}
}
