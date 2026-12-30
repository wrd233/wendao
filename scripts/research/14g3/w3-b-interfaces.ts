// 14G3 integration seam probe: never copies B's pricing or A's forecast. Read-only on repo/saves.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {existsSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createInitialState,createGrandInitialState,migrateSaveToGrandTower600,parseSave,serializeSave,SCHEMA_VERSION} from '../../../src/engine/saveEngine'
import {grandMigrationWeaponFloor,grandIdleStonesPerMin} from '../../../src/data/grandTower'
import {toGrandStageRef} from '../../../src/data/grandTowerContract'
import {applyGrowth,type GrowthCommand} from '../../../src/engine/natalCraft/growth'
import {readLifetime,projectLifetime} from '../../../src/engine/natalCraft/lifetime/core'
import {enhanceMultiplierFor,trainingPrice24} from '../../../src/engine/natalCraft/growth/training'
import {makeHordeSetup,type TowerPlan} from '../../../src/engine/towerFusion'
import {towerTreasurePayout} from '../../../src/engine/towerProgress'
import {grandEnemy} from '../../../src/engine/domainBudget'
import type {GameState} from '../../../src/types/game'
import {weaponConstitution} from './models/weapon'
import {grandfatherFrontier,legacyFactor} from './models/multipliers'

const timestamp=1700000001403
const frozen='14891402409462bacffde61cc5507634e59dd128'
const git=(...args:string[])=>execFileSync('git',args,{encoding:'utf8'}).trim()
const sourceTree=git('rev-parse','HEAD:src')
let revision=git('rev-parse','HEAD')
try{if(git('rev-parse',frozen+':src')===sourceTree)revision=frozen}catch{/* shallow checkout */}
const plan:TowerPlan={form:'sword',stance:'A',auto:true,ecology:true}
const wood='relic_wooden_sword'
const hash=(text:string)=>createHash('sha256').update(text).digest('hex')
const archive=(s:GameState)=>serializeSave(s,timestamp)
const snap=(s:GameState)=>hash(archive(s))
const round=(v:number)=>Number(v.toPrecision(13))
const merge=(s:GameState,p:Partial<GameState>)=>({...s,...p})
function fundedOld(){
  const s=createInitialState(timestamp)
  return merge(s,{logs:s.logs.map((e,i)=>({...e,id:'w3b-'+i,timestamp})),realmIndex:10,realmSubStage:2,bestTowerWave:100,towerPeakWave:100,
    towerRewardWave:100,imprintedSweepWave:90,spiritStones:1e10,relicEssence:600,
    qi:140000,spirit:2000,herbs:{green_spirit_grass:140,corrosive_vine:250,crimson_ginseng:300,jade_dew_orchid:250,scorpion_grass:200}})
}
function transact(s:GameState,c:GrowthCommand){
 const before=snap(s),r=applyGrowth(s,c);assert.equal(snap(s),before)
 if (!r.ok) throw Error(c.kind+': '+r.reason)
 return {state:merge(s,r.patch),receipt:r.receipt}
}
function weapon(s:GameState){
 const b=readLifetime(s), main=b.items.find(o=>o.id===b.slots.weapon);assert.ok(main)
 return main
}
function storeFacts(s:GameState){
 const b=readLifetime(s)
 return {wallet:{spiritStones:s.spiritStones,essence:s.relicEssence,qi:s.qi,spirit:s.spirit},
  uids:b.items.map(o=>({id:o.id,species:o.species,phase:o.phase,source:o.source,owner:o.owner,holder:o.holder,
    enhance:o.enhance??0,stars:o.stars,scars:o.scars.length})),
  weapon:b.slots.weapon,contract:b.contract,worldBoss:s.worldBoss??null,artifacts:s.reincarnationArtifacts??null,
  rank:s.immortalRank,reward:s.towerRewardWave,peak:s.towerPeakWave,current:s.bestTowerWave}
}
function setupPoint(s:GameState,floor:number,p:TowerPlan=plan){
 const hp=grandEnemy(toGrandStageRef(floor)).hp, before=snap(s)
 const q=makeHordeSetup(s,p,floor),b=q.budget;assert.ok(b);assert.equal(snap(s),before)
 const o=weapon(s)
 return {floor,domain:b.domain,uid:o.id,trueLevel:o.enhance??0,trueStars:o.stars,nominal:enhanceMultiplierFor(o.enhance??0),
   projected:grandMigrationWeaponFloor(s,o.enhance??0,o.stars),baseDps:round(b.baseDps),
   targetDps:round(b.targetDps),targetEhp:round(b.targetEhp),pool:round(b.X),spread:round(b.spread),
   spreadLimit:b.L,oldAwe:!!q.oldBossAwe,enemyHP:hp,directSetupEnemyHP:q.enemy.hp}
}
function migratedProbe(maxed:boolean){
 let s=fundedOld()
 const main=weapon(s).id
 const cast=transact(s,{kind:'smith',species:wood,method:'plain',keep:'all'});s=cast.state
 if(maxed){
  for (let i=weapon(s).stars;i<5;i++) s=transact(s,{kind:'star',objectId:main}).state
  for (let level=weapon(s).enhance??0;level<200;level++) s=transact(s,{kind:'enhance',objectId:main}).state
 }
 const v21=parseSave(archive(s),timestamp);assert.ok(v21,'real V21 parser must admit the controlled legacy fixture')
 const oldHash=snap(v21),s1=migrateSaveToGrandTower600(v21,timestamp),current=parseSave(archive(s1),timestamp)
 assert.ok(current,'migrated V21 parser')
 const input=storeFacts(v21),out=storeFacts(current)
 assert.deepEqual(out.uids,input.uids);assert.deepEqual(out.wallet,input.wallet);assert.equal(out.contract,input.contract)
 assert.deepEqual(out.worldBoss,input.worldBoss);assert.deepEqual(out.artifacts,input.artifacts);assert.equal(out.rank,input.rank)
 assert.equal(snap(v21),oldHash);assert.equal(migrateSaveToGrandTower600(current),current)
 assert.equal(snap(parseSave(archive(current),timestamp)!),snap(current))
 const clearAlreadyPaid=towerTreasurePayout(out.reward,out.reward,!!current.ascensionCount,current)
 assert.equal(clearAlreadyPaid,null)
 const without={...current,legacyMigrationFloorCap:undefined}
 const kept=setupPoint(current,600),withdrawn=setupPoint(without,600)
 const snapBeforeCandidate=snap(current),constitution=weaponConstitution(current,weapon(current),kept.domain)
 assert.equal(constitution.stored,kept.trueLevel)
 assert.equal(constitution.spineLevel,kept.projected.level)
 assert.equal(snap(current),snapBeforeCandidate,'candidate quote changed a paid item')
 const corrupt=JSON.parse(archive(current));corrupt.legacyMigrationFloorCap=-1
 assert.equal(parseSave(JSON.stringify(corrupt),timestamp),null)
 return {kind:maxed?'fully-paid-200-main':'weak-untrained-main',fixture:'controlled same r10/old100; not natural progression',inputs:input,after:out,
  sourceCost:{stones:fundedOld().spiritStones-s.spiritStones,essence:fundedOld().relicEssence-s.relicEssence},
  oldHash,migratedHash:snap(current),candidateMainReceipt:{stored:constitution.stored,purchaseCap:constitution.purchaseCap,spineLevel:constitution.spineLevel,migrationFloor:constitution.migrationFloor,excessRaw:constitution.excessRaw},projected:kept,removedFloorControl:withdrawn,
  floorLossFraction:round(withdrawn.targetDps/kept.targetDps-1),
  duplicatePaidReceipt:clearAlreadyPaid,migratingAgainSameObject:true,repeatRoundTripByteIdentical:true,negativeFloorRejected:true}
}
// A lawful, minimal one-step investment. A cold renderer, not the historic A0 save or an A/B forecast.
const start=createGrandInitialState(timestamp)
const before=merge(start,{realmIndex:3,bestTowerWave:164,towerPeakWave:164,spiritStones:1000})
const book=readLifetime(before);Object.assign(before,projectLifetime(before,book))
const main=weapon(before),step=transact(before,{kind:'enhance',objectId:main.id})
const after=step.state,p0=setupPoint(before,165),p1=setupPoint(after,165)
const bad=merge(before,{spiritStones:0}),badHash=snap(bad),denied=applyGrowth(bad,{kind:'enhance',objectId:main.id})
assert.equal(denied.ok,false);assert.equal(snap(bad),badHash)
assert.equal(p0.enemyHP,p1.enemyHP)
const ledger={floor:165,uid:main.id,receiptCost:step.receipt.cost,walletDelta:round(after.spiritStones-before.spiritStones),
 stablePrice:trainingPrice24('enhance',(main.enhance??0)+1).stones,
 costMinutesAtCurrentBase:round((before.spiritStones-after.spiritStones)/grandIdleStonesPerMin(before.bestTowerWave)),
 actualDelaySeconds:null,reason:'A-owned forecast/paired timeline required; nominal minutes are not actual delay',
 before:p0,after:p1,targetDpsRelative:round(p1.targetDps/p0.targetDps-1),renderedPercent:round(100*(p1.targetDps/p0.targetDps-1)),
 insufficientWallet:denied.ok?null:denied.reason}
const quotePath='src/engine/combatBudget/quote.ts'
async function checkB(){
 if (!existsSync(quotePath)) return {status:'not-present-at-inspected-src',path:quotePath,executed:false}
 // Build the actual B module if a later immutable checkout provides it. No static import or V13 fake.
 const scratch=mkdtempSync(join(tmpdir(),'14g3-w3b-quote-')),out=join(scratch,'quote.mjs')
 execFileSync('./node_modules/.bin/esbuild',[quotePath,'--bundle','--platform=node','--format=esm','--log-level=error','--outfile='+out])
 const mod=await import(pathToFileURL(out).href)
 if(typeof mod.quoteCombatInvestment!=='function')throw Error('B quote path exists but export missing')
 const h0=snap(before),h1=snap(after)
 const call=()=>mod.quoteCombatInvestment(before,after,plan,165)
 const q=call();assert.deepEqual(q,call(),'B non-deterministic');assert.equal(snap(before),h0);assert.equal(snap(after),h1)
 if(!q.available)throw Error('B did not quote valid normal-tower funded pair: '+q.reason)
 const same=(a:number,b:number)=>assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(b)),a+' != '+b)
 for(const [point,actual] of [[q.before,p0],[q.after,p1]]){
  same(point.domain,actual.domain);same(point.mainLevel,actual.trueLevel);same(point.targetDps,actual.targetDps)
  same(point.targetEhp,actual.targetEhp);same(point.baseDps,actual.baseDps);same(point.spread,actual.spread);same(point.spreadLimit,actual.spreadLimit)
  same(point.fullCreditLevel+point.excessLevel,point.mainLevel)
 }
 same(q.targetDpsGain,q.after.targetDps/q.before.targetDps-1);same(q.targetEhpGain,q.after.targetEhp/q.before.targetEhp-1)
 return {status:'paired-setup-verified',path:quotePath,executed:true,quote:q}
}
// Explicitly synthetic key-decision controls: these validate the formula and mode split, not a persisted V15 receipt.
const L=p1.spreadLimit, oldFactor=L*.9, anchor=L*.7
const credit={synthetic:true,L,oldFactor,anchor,
 unchangedAtImport:grandfatherFrontier(anchor,anchor,oldFactor,L,true),
 correctedOnUpgrade:grandfatherFrontier(L,anchor,oldFactor,L,true),
 withdrawOnDowngrade:grandfatherFrontier(anchor/2,anchor,oldFactor,L,true),
 otherUIDorFrontier:grandfatherFrontier(anchor,anchor,oldFactor,L,false),
 oldOnlyRematch:legacyFactor(anchor,2*L,true),newEncounter:legacyFactor(anchor,2*L,false),
 oversizedOldReadAsFrontierRejected:false}
try {grandfatherFrontier(anchor,anchor,2*L,L,true)} catch {credit.oversizedOldReadAsFrontierRejected=true}
assert.equal(credit.unchangedAtImport,oldFactor);assert.equal(credit.correctedOnUpgrade,L)
assert.equal(credit.otherUIDorFrontier,anchor);assert.equal(credit.oldOnlyRematch,2*L);assert.equal(credit.newEncounter,anchor)
assert.ok(credit.oversizedOldReadAsFrontierRejected)
const frozenContracts=['src/data/grandTowerContract.ts','src/data/fiveDomainsContract.ts','src/data/playerLoopContract.ts','src/engine/natalCraft/growth/training.ts']
console.log(JSON.stringify({sourceRef:revision,sourceTree,timestamp,saveVersion:SCHEMA_VERSION,
 gitBlobByFrozenPath:Object.fromEntries(frozenContracts.map(p=>[p,git('rev-parse','HEAD:'+p)])),
 B:await checkB(),A:{frozenSignature:null,forecastNamespacePresent:existsSync('src/engine/progressionEconomy'),assertion:'A taskbook leaves economic API naming to integration owner'},
 pairedInvestment:ledger,entitlementFormulaControl:credit,archives:[migratedProbe(false),migratedProbe(true)]},null,2))
