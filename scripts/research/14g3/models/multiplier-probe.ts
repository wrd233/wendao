// Research-only live V13 counterfactual adapter. Importing this module starts no simulations.
import {computeDerivedStats,coreMeridians,tribulationGrade} from '../../../../src/engine/modifierEngine'
import {computeAttributeBasis} from '../../../../src/engine/attributeEngine'
import {evaluateGameCave} from '../../../../src/engine/caveGrid'
import {runInkDuel,ARENA_HZ} from '../../../../src/engine/towerInk'
import {makeHordeSetup} from '../../../../src/engine/towerFusion'
import {towerTrainingState} from '../../../../src/engine/towerInk/attunement'
import {sealChannels} from '../../../../src/engine/singularityEngine'
import type {GameState} from '../../../../src/types/game'
import {fixture} from './multiplier-fixtures'
import {compileClaims,quoteMultiplier,quoteV13,legacyFactor,grandfatherFrontier,type Claim,type EnvelopeMode} from './multipliers'

const round=(x:number)=>{if(!Number.isFinite(x))throw Error('nonfinite');return Number(x.toPrecision(12))}
const plan={form:'sword',stance:'A',auto:true,ecology:true} as const
const check=(v:unknown,k:string)=>{if(!v)throw Error(k)}
const clone=<T>(x:T):T=>structuredClone(x)
type StateFields=(keyof GameState)[]
function copy(s:GameState,from:GameState,keys:StateFields){for(const k of keys)Object.assign(s,{[k]:clone(from[k])})}
function read(s:GameState,stage:number){
  const trained=towerTrainingState(s),stats=computeDerivedStats(trained),z=makeHordeSetup(s,plan,stage,stats),b=z.budget!
  const mod=computeAttributeBasis(trained,evaluateGameCave(trained)).modifiers.filter(a=>a.stat==='swordDamage')
  // These late-added flat/additive sources are not present in our four fixtures.
  // Fail rather than silently misreport a raw projection for a different save.
  if(s.unlockedTalents.includes('body_blood')||s.starCoreSockets.includes('dual_core'))throw Error('unsupported late flat')
  const f0=coreMeridians([]).sword.flat,flat=f0+mod.filter(m=>m.bucket==='flat').reduce((n,m)=>n+m.value,0)
  const add=Math.max(.1,1+mod.filter(m=>m.bucket==='additive').reduce((n,m)=>n+m.value,0))
  const correction=(flat*add)/(stats.combatLayers.sword.flat*stats.combatLayers.sword.additive)
  const seal=sealChannels(s),values=Object.values(b.channels)
  if(values.some(v=>!Number.isFinite(v)||v<=0)||!(correction>0))throw Error('undefined log receipt')
  // One scalar probe BEFORE per-channel positive clipping and the outer X. Fixed marker for each paired loadout.
  const logIndex=values.reduce((n,v)=>n+Math.log(v),Math.log(correction))+seal.base-1+seal.secondary+tribulationGrade(s)
  return {logIndex,rawCorrection:correction,p:b.P-1,X:b.X,spread:b.spread,baseDps:b.baseDps,targetDps:b.targetDps,
    survival:b.survival,targetEhp:b.targetEhp,domain:b.domain,old:!!z.artifacts?.old,oldDamage:z.artifacts?.oldDamage??1,
    panel:stats.swordDamage,positiveCore:b.P,budget:b}
}
const priceGroups:readonly {id:string;owner:Claim['owner'];keys:StateFields}[]=[
  {id:'g1-equipment',owner:'equipment',keys:['discoveredCodex','ownedRelics','equippedRelics','equippedBySlot','relicInscriptions','equippedTechniques','techniqueMasteryExp']},
  {id:'g2-practice',owner:'cultivation',keys:['unlockedMeridians','meridianFlowFocus','goldenCoreGrade','tribulationFoundation','bodyTemperExp','deductionPointsEarned','pillToxicity','heartDemon','daoUpgrades','demonTribulationBonus']},
  {id:'g3-world',owner:'world',keys:['reincarnationArtifacts','leylineLevel','swordVaultLevel','starDustLevel','litConstellations','activeConstellations','learnedLaws','equippedLaws','immortalTalents','pocketCores','caveGrid','caveLeylines']},
  {id:'g4-guardians',owner:'guardian',keys:['starGuardians']},
  {id:'c1-active-medicine',owner:'condition',keys:['pills','battlePillSlots']},
]
export function runProbe(name:string,s:GameState,anchorLevel:number,stage:number,pos:number,reverse=false){
  const actual=read(s,stage)
  // Price all ingredients in the FRONTIER context, even for a grandfathered replay. A box execute must not be sold as an ordinary attack boost.
  const t=clone(s);t.towerPeakWave=Math.min(stage-1,s.towerPeakWave)
  const a=fixture(s.realmIndex,anchorLevel)
  copy(a,t,['realmSubStage','minorSubStage','domainSegment','bestTowerWave','towerPeakWave','reincarnationCount','immortalRank','legacyMigrationFloorCap','ascensionCount','epochInheritance'])
  const nominal=a.relicLifetime!.items.find(o=>o.id===a.relicLifetime!.slots.weapon)!
  const targetMain=t.relicLifetime!.items.find(o=>o.id===t.relicLifetime!.slots.weapon)!
  nominal.stars=Math.min(targetMain.stars,1+Math.floor(anchorLevel/20),actual.domain)
  const first=read(a,stage),ledger:Claim[]=[],steps:object[]=[]
  let previous=first,excludedPrimeLog=0
  function tick(id:string,owner:Claim['owner'],change:()=>void){
    change()
    const now=read(a,stage),diff=now.logIndex-previous.logIndex
    const value=owner==='primary'?now.p-previous.p:(Math.abs(diff)<1e-12?0:diff)
    if(owner==='primary')excludedPrimeLog=diff
    ledger.push({sourceId:owner+':'+id,owner,value}); steps.push({id,logIndexDelta:round(diff),ticket:round(value),P:round(now.p+1),X:round(now.X)})
    previous=now
  }
  tick('p1-main-seat','primary',()=>{
    const main=t.activeSingularities[0]
    if(main){a.daoTiers={[main]:t.daoTiers[main]??0};a.activeSingularities=[main];a.awakenedSingularities=[main]}
    a.lifeDoctrine=t.lifeDoctrine
  })
  tick('w1-main-object','weapon',()=>{a.relicLifetime=clone(t.relicLifetime)})
  tick('g0-secondary-seats','cultivation',()=>copy(a,t,['daoTiers','awakenedSingularities','activeSingularities']))
  const groups=reverse?[...priceGroups].reverse():priceGroups
  for(const g of groups)tick(g.id,g.owner,()=>copy(a,t,g.keys))
  const end=read(t,stage)
  check(Math.abs(end.logIndex-previous.logIndex)<1e-8,'missing ownership '+name)
  check(Math.abs(actual.baseDps-end.baseDps)/end.baseDps<1e-10,'spine changed across old frontier')
  const attributed=ledger.filter(l=>l.owner!=='primary').reduce((v,l)=>v+l.value,excludedPrimeLog)
  check(Math.abs((end.logIndex-first.logIndex)-attributed)<1e-8,'non telescoping '+name)
  // Only use the V13 EHP ledger for the same input when delta is identifiable;
  // inversion is for this migration fixture, not an in-game user-data dependency.
  const maxE=Math.sqrt(quoteV13(actual.domain,0,0).L)-1
  const h=Math.max(0,(end.survival-1)/maxE)
  check(h<1,'survival limit not finite')
  const input=compileClaims(ledger,h*1.5/(1-h))
  const v13Factor=actual.targetDps/actual.baseDps,oldPremium=actual.old&&v13Factor/actual.oldDamage>actual.spread+1e-7?v13Factor/actual.oldDamage:0
  const originalSetup=makeHordeSetup(s,plan,stage)
  const battle=(factor:number,ehpFactor:number)=>{const z=clone(originalSetup);z.player.attack*=factor;z.player.hp*=ehpFactor;z.player.shield*=ehpFactor;if(z.steleShield)z.steleShield*=ehpFactor;if(z.starSquad)z.starSquad.members.forEach(g=>g.attack*=factor);const r=runInkDuel(z);return {ticks:r.ticks,seconds:r.ticks/ARENA_HZ,outcome:r.reason,remainingHpFraction:round(Math.max(0,r.enemyHp)/z.enemy.hp)}}
  const out=(mode:EnvelopeMode)=>{
    const q=quoteMultiplier(mode,pos,input),beforeCredit=(actual.old?Math.max(q.spread,oldPremium)*actual.oldDamage:q.spread)
    const keep=legacyFactor(beforeCredit,v13Factor,actual.old)
    const protectedFrontier=grandfatherFrontier(q.spread,q.spread,end.spread,q.L,!actual.old)
    const nextInput={...input,weapon:input.weapon+.25},nextRaw=quoteMultiplier(mode,pos,nextInput).spread
    const retainedNext=grandfatherFrontier(nextRaw,q.spread,end.spread,q.L,!actual.old)
    const protectedSurvival=grandfatherFrontier(q.survival,q.survival,actual.survival,Math.sqrt(q.L),true)
    const initialFactor=actual.old?keep:protectedFrontier
    return {duelAfterEligibleReceipt:battle(initialFactor/v13Factor,protectedSurvival/actual.survival),
      initialProtectedDeltaPct:round(100*(initialFactor/v13Factor-1)),protectedSurvivalAtReceipt:round(protectedSurvival),spread:round(q.spread),L:round(q.L),survival:round(q.survival),protectedFrontierAtReceipt:round(protectedFrontier),
      rawAfterWeapon025:round(nextRaw),protectedAfterWeapon025:round(retainedNext),
      duelBeforeFrontierCredit:battle(beforeCredit/v13Factor,q.survival/actual.survival),target:round(beforeCredit*actual.baseDps),
      deltaPct:round((beforeCredit/v13Factor-1)*100),lockedOldFactor:round(keep),legacyDebtFactor:round(Math.max(0,v13Factor-beforeCredit)),
      targetEhpNoMigration:round(actual.targetEhp/actual.survival*q.survival)}
  }
  return {name,order:reverse?'reverseOptional':'forward',fixture:{stage,pos,baseLevel:anchorLevel,old:actual.old},
    v13:{duel:battle(1,1),panel:round(actual.panel),P:round(actual.p+1),X:round(actual.X),baseDps:round(actual.baseDps),spread:round(actual.spread),
      targetDps:round(actual.targetDps),factor:round(v13Factor),rawSwordUncapCorrection:round(end.rawCorrection),
      oldDamage:actual.oldDamage,oldPremiumIfIdentifiable:round(oldPremium)},ledger:steps,input,
    logIdentityError:round((end.logIndex-first.logIndex)-attributed),unpricedMainSideEffectsLog:round(excludedPrimeLog),
    candidates:{I:out('I'),II:out('II')}}
}
