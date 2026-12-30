// Candidate specification and threshold tests. Does not implement a V15 production battle.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {STAR_GUARDIANS,GUARDIAN_RANKS,APERTURE_CRAFT_COST,MERCHANT_GUEST_COST,natalGuStepCost,engraveStepCost} from '../../../src/data/starGuardians'
import {createInitialState} from '../../../src/engine/saveEngine'
import {grantGuardianCopy,readStarGuardians,effectiveGuardianProgression} from '../../../src/engine/starGuardians/engine'
import {makeHordeSetup} from '../../../src/engine/towerFusion'
import {ARENA_HZ,createArena,stepArena} from '../../../src/engine/towerInk'
import {kits,nodeKeys} from './w2-a-kits'
type Kit=typeof kits[number]
type Fact={id:string; family:string;paidRank:number;paidGu:number;effectiveRank:number;effectiveGu:number;oldMode:boolean; tick:number; expiry:number; targets:number; range:number; targetUID:string; rootUID:string; phase:string; mode:'shadow'|'live'; lineage:'primary'|'secondary'; leased:boolean; real:boolean; ready:boolean; hostile:boolean; guard:boolean; wall:boolean; playerHP:number; before:number; amount:number; castRemaining:number; fired:boolean}
type Book={spent:Set<string>;ready:Map<string,number>;uses:Map<string,number>;ownerUses:Map<string,number>;closed:boolean}
const book=():Book=>({spent:new Set,ready:new Map,uses:new Map,ownerUses:new Map,closed:false})
const tags: Record<string,string>={
 LG_INTERCEPT:'interceptableCrossing',FJ_RELAY:'pendingAllySkill',CY_LANTERN:'downedLantern',BQ_FRACTURE:'sameShieldBroke',
 BN_FROST:'frostedDash',ZS_INTERRUPT:'visibleInterruptibleCast',WY_GATHER:'movableVisiblePack',LW_WALL:'realHeavyContact',
 HL_BREACH:'markedShieldDepleted',DF_ORB:'realOrbPicked',QH_RETURN:'blockedBulletAtReceiver',CD_ANCHOR:'lethalAfterMark',
 XS_GRID:'liveGridAndOrder',HLT_REWIND:'safePriorFootprint',YH_CHAIN:'terminalHoleActuallyKilled'}
const fixed=(k:Kit):Fact=>({id:k.id,family:k.core.family,paidRank:4,paidGu:20,effectiveRank:4,effectiveGu:20,oldMode:false,tick:100,expiry:101,targets:k.primitive==='WY_GATHER'?5:3,
  range:k.core.range,targetUID:'T1',rootUID:'R1',phase:'A',mode:'shadow',lineage:'primary',leased:false,real:true,ready:true,
  hostile:false,guard:true,wall:true,playerHP:1000,before:65,amount:650,castRemaining:48,fired:true})
const familyCaps:Record<string,number>={intercept:3,clock:2,revive:1,opening:3,projectile:3,control:2,geometry:3,survival:1,movement:2,conversion:3}
function eligible(k:Kit, e:Fact,b:Book){
 if(b.closed)return 'terminal'
 const sid=(x:unknown)=>typeof x==='string'&&x.length>0&&x.length<=192&&x===x.trim()
 const i=(x:unknown,max=Number.MAX_SAFE_INTEGER-14400)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=max
 const f=(x:unknown,max=Number.MAX_SAFE_INTEGER)=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=max
 if(![e.id,e.family,e.rootUID,e.targetUID,e.phase].every(sid)||!['shadow','live'].includes(e.mode)||
   !['primary','secondary'].includes(e.lineage)||![e.leased,e.real,e.ready,e.hostile,e.guard,e.wall,e.fired,e.oldMode].every(b=>typeof b==='boolean')||
   !i(e.tick)||!i(e.expiry)||!i(e.targets,256)||!i(e.castRemaining)||!i(e.paidRank,11)||!i(e.effectiveRank,11)||
   !i(e.paidGu,30)||!i(e.effectiveGu,30)||!f(e.range,64)||!f(e.playerHP)||e.playerHP===0||!f(e.before,100)||!f(e.amount))return 'invalidEnvelope'
 if(e.id!==k.id||e.family!==k.core.family)return 'sourceMismatch'
 if(e.oldMode)return 'oldModeDoesNotMintNewTicket'
 if(e.leased && e.mode==='live')return 'trialNotOwned'
 if(e.mode==='live'&&(e.paidRank<4||e.paidGu<20))return 'notOwned'
 if(e.effectiveRank<4||e.effectiveGu<20)return 'sealed'
 if(!e.real||!e.ready||!e.guard||!e.fired)return 'noMatchingCause'
 if(e.lineage!=='primary')return 'secondaryNoRoot'
 if(e.tick>=e.expiry)return 'expired'
 if(e.phase!=='A')return 'staleGeneration'
 if(e.range>k.core.range)return 'outOfReach'
 if(!e.targets||e.hostile)return 'immuneOrWrongTarget'
 if(k.primitive==='WY_GATHER'&&e.targets<2)return 'noPack'
 if(k.primitive==='LW_WALL'&&(!e.wall||e.amount<e.playerHP*.25))return 'noWallOrNotHeavy'
 if(k.primitive==='ZS_INTERRUPT'&&(e.castRemaining<1||e.castRemaining>48))return 'outOfCastWindow'
 if(k.primitive==='FJ_RELAY'&&(e.castRemaining<24||e.castRemaining>72))return 'outOfRelayWindow'
 if(b.spent.has(e.rootUID))return 'rootAlreadySpent'
 if(e.tick<(b.ready.get(k.core.family)??-1))return 'teamFamilyICD'
 if((b.uses.get(k.core.family)??0)>=familyCaps[k.core.family])return 'teamFamilySpent'
 if((b.ownerUses.get(k.id)??0)>=k.core.limit)return 'ownerSpent'
 return null
}
function grant(k:Kit,e:Fact,b:Book){
 const why=eligible(k,e,b)
 if(why)return {ok:false,why}
 b.spent.add(e.rootUID);b.ready.set(k.core.family,e.tick+k.core.cd);b.uses.set(k.core.family,(b.uses.get(k.core.family)??0)+1)
 b.ownerUses.set(k.id,(b.ownerUses.get(k.id)??0)+1)
 const seen:string[]=[tags[k.primitive]]
 let delta:Record<string,number|boolean|string>={}
 switch(k.primitive) {
 case 'LG_INTERCEPT': delta={originalBulletsRemoved:1,repositionPause:30,lifeRefund:0};break
 case 'FJ_RELAY': delta={oldTick:e.tick+e.castRemaining,newTick:e.tick+Math.max(1,e.castRemaining-36),energyDelta:0};break
 case 'CY_LANTERN': delta={move:1.2,progress:54,revived:false};break
 case 'BQ_FRACTURE': delta={seamUntil:e.tick+72,addDamage:0,extraPoise:0};break
 case 'BN_FROST': delta={frozen:Math.min(e.targets,2),end:e.tick+48,destroyed:0};break
 case 'ZS_INTERRUPT': delta={cancelled:e.targetUID,until:e.tick+36,controlRecovery:192};break
 case 'WY_GATHER': delta={offset:1.2,moved:Math.min(e.targets,4),zoneUntil:e.tick+300};break
 case 'LW_WALL': delta={durabilitySpent:1,original:e.amount,after:e.amount*.5};break
 case 'HL_BREACH': delta={guardsMoved:1,displacement:1,openUntil:e.tick+60};break
 case 'DF_ORB': delta={orbSpent:1,owner:e.targetUID,gauge:Math.min(100,e.before+18),partyGaugesCredited:0};break
 case 'QH_RETURN': delta={oneProjectileConsumed:1,coreInteractions:1,reflectedDamage:0};break
 case 'CD_ANCHOR': delta={remainingHP:1,window:e.tick+120,attackAllowed:false,canHeal:false};break
 case 'XS_GRID': delta={zoneCountDelta:0,offset:1.8,oldGridRetired:true,touched:Math.min(e.targets,3)};break
 case 'HLT_REWIND': delta={positionOnly:true,resourceRefund:0,newInvulnerability:0};break
 case 'YH_CHAIN': delta={tertiaryDepth:0,children:Math.min(1,e.targets-1),newBudget:0};break
 default: throw Error(k.primitive)
 }
 return {ok:true,seen,action:k.core.action,delta,record:{period:1,from:e.tick,to:e.tick+k.core.until,targets:Math.min(k.core.maxTargets,e.targets),parent:e.rootUID,id:e.targetUID,phase:e.phase,trial:e.mode==='shadow'}}
}
function tests(k:Kit){
 const e=fixed(k), b=book();const positive=grant(k,e,b);assert(positive.ok)
 const negative:Record<string,string>={}
 function check(n:string,x:Partial<Fact>,reason:string,B=book()){
  const shot=grant(k,{...e,...x},B);assert.deepEqual(shot,{ok:false,why:reason},k.id+'/'+n);negative[n]=reason
 }
 for(const [name,patch] of Object.entries({nanTick:{tick:NaN},infiniteTick:{tick:Infinity},unsafeTick:{tick:Number.MAX_SAFE_INTEGER},negativeTick:{tick:-1},nanRange:{range:NaN},negativeRange:{range:-1},fractionTargets:{targets:1.5},negativeTargets:{targets:-1},nanExpiry:{expiry:NaN},emptyRoot:{rootUID:''},blankTarget:{targetUID:' '},missingSource:{id:''},unknownMode:{mode:'other' as Fact['mode']},nanOwned:{paidGu:NaN},nanDamage:{amount:NaN},badCauseFlag:{fired:1 as unknown as boolean}}))
  check(name,patch,'invalidEnvelope')
 check('sameRootTwice',{},'rootAlreadySpent',b)
 check('notOwnedRank',{mode:'live',paidRank:3},'notOwned')
 check('notOwnedGu',{mode:'live',paidGu:19},'notOwned')
 check('deployedRankCapped',{effectiveRank:3},'sealed')
 check('deployedGuCapped',{effectiveGu:19},'sealed')
 check('originalModeMayNotUseNewTicket',{oldMode:true},'oldModeDoesNotMintNewTicket')
 check('differentGuardianSameNumber',{id:'not-owner'},'sourceMismatch')
 check('secondary',{rootUID:'R2',lineage:'secondary'},'secondaryNoRoot',b)
 check('expiresAtTick',{tick:101},'expired')
 check('oneUnitOutside',{range:e.range+0.001},'outOfReach')
 check('differentPhase',{phase:'B'},'staleGeneration')
 check('noCause',{fired:false},'noMatchingCause')
 check('noEligibleRecipient',{targets:0},'immuneOrWrongTarget')
 check('shadowCannotEnterLive',{leased:true,mode:'live'},'trialNotOwned')
 const at=e.tick+k.core.cd
 check('oneTickBeforeCD',{rootUID:'R2',tick:at-1,expiry:at+1},'teamFamilyICD',b)
 let count=1
 for(let i=1;i<k.core.limit;i++){
  assert(grant(k,{...e,tick:e.tick+i*k.core.cd,expiry:e.tick+i*k.core.cd+1,rootUID:'Add'+i},b).ok);count++
 }
 check('finiteBudgetAtNextCD',{rootUID:'last',tick:at+k.core.limit*k.core.cd,expiry:at+k.core.limit*k.core.cd+1},familyCaps[k.core.family]===k.core.limit?'teamFamilySpent':'ownerSpent',b)
 b.closed=true;check('afterSettlement',{},'terminal',b)
 if(k.primitive==='LW_WALL'){check('noWall',{wall:false},'noWallOrNotHeavy');check('249.99of1000',{amount:249.99},'noWallOrNotHeavy');assert(grant(k,{...e,amount:250},book()).ok)}
 if(k.primitive==='ZS_INTERRUPT'){check('cast49',{castRemaining:49},'outOfCastWindow');check('castAlreadyEnded',{castRemaining:0},'outOfCastWindow');assert(grant(k,{...e,castRemaining:1},book()).ok)}
 if(k.primitive==='FJ_RELAY'){check('relay23',{castRemaining:23},'outOfRelayWindow');check('relay73',{castRemaining:73},'outOfRelayWindow')}
 if(k.primitive==='WY_GATHER')check('justOneEnemy',{targets:1},'noPack')
 return {input:e,positive,negative,acceptedBeforeTeamCap:count}
}
const baseline=JSON.parse(readFileSync('docs/design/14g5/data/w1-a-guardians.json','utf8'));assert.equal(ARENA_HZ,baseline.hz)
const cost=(f:(i:number)=>{tier:string,amount:number}|null,until:number)=>{const m:Record<string,number>={};for(let i=0;i<until;i++){const x=f(i)!;m[x.tier]=(m[x.tier]??0)+x.amount}return m}
const genesis=createInitialState(1700000000042)
const v13=STAR_GUARDIANS.map(g=>{
 const sg=grantGuardianCopy(readStarGuardians(genesis),g.id).sg
 const s={...genesis,realmIndex:11,daoTiers:{...genesis.daoTiers,talent_sovereign:7},starGuardians:{...sg,activeSquad:[g.id],activeReflections:[]}}
 const ar=createArena(makeHordeSetup(s,{form:'sword',auto:true,stance:'A'},45));stepArena(ar)
 assert.equal(ar.tick,1);return {id:g.id,rankOnFirstCopy:sg.owned[g.id]!.rank,presentAtTick:1,role:ar.guardians![0].role,
   effective:effectiveGuardianProgression(s,sg.owned[g.id]!)}
})
const heroes=STAR_GUARDIANS.map(g=>{
 const k=kits.find(k=>k.id===g.id)!;assert(k&&k.nodes.length===7&&new Set(k.nodes.map(n=>n.key)).size===7)
 assert(k.questions.every(q=>!k.weakness.includes(q)));assert(k.questions.every(q=>/^Q[1-8]$/.test(q)))
 const old=baseline.heroes.find((h:{id:string})=>h.id===g.id)
 return {...k,name:g.name,faction:g.faction,role:g.role,towerRole:v13.find(x=>x.id===g.id)!.role,rarity:g.rarity,
    v13Ref:'data/w1-a-guardians.json#heroes[id='+g.id+']',v13Nodes:old.nodes.filter((n:{key:string})=>n.key!=='G1'),
    minOwned:{G10:4,G20:4,G30:4,A3:6,A9:6,E30:7,E60:7},candidateTest:tests(k)}
})
// Same underlying token can never be redeemed by two different consumers, including two families.
const shared=book(),i=kits.find(k=>k.id==='qihai_laozu')!,r=kits.find(k=>k.id==='long_gong')!
assert(grant(r,fixed(r),shared).ok);assert.equal(grant(i,fixed(i),shared).why,'rootAlreadySpent')
assert.equal(grant(i,{...fixed(i),rootUID:'fresh'},shared).why,'teamFamilyICD')
assert.equal(kits.length,15);assert.equal(new Set(kits.map(k=>k.primitive)).size,15)
const costs={R4:'rank 4 / 七转启蛊',R6:'rank 6 / 八转启窍',R7:'rank 7 / 九转一重启铭',G10:cost(natalGuStepCost,10),
 G20:cost(natalGuStepCost,20),G30:cost(natalGuStepCost,30),A3:3*APERTURE_CRAFT_COST,A9:9*APERTURE_CRAFT_COST,
 E30:cost(engraveStepCost,30),E60:cost(engraveStepCost,60),guestStones:MERCHANT_GUEST_COST}
assert.equal(GUARDIAN_RANKS[4].rank,4)
const out={schema:'14g5/w2-a/1',source:'V13 frozen plus separately labelled V15 candidate',hz:ARENA_HZ,sourceRefs:{
 v13:'14891402409462bacffde61cc5507634e59dd128',horizontal:'d2314518422fb958b5a606eda9936bc9508a5b9f',macro:'01baad0bd137049e746b111cd912eb5243067d86'},
 costs,familyCaps,nodeKeys,v13FirstTick:v13,heroes,checks:{candidateKits:heroes.length,nodes:heroes.length*7,candidateCorePositive:heroes.length,
 candidateNegative:Object.values(heroes).reduce((a,h)=>a+Object.keys(h.candidateTest.negative).length,0),crossOwnerTickets:2,
 boundaries:'Synthetic proposal only; no V15 integration, balance estimate, item transfer, live reward or save mutation.'}}
console.log(JSON.stringify(out,null,2))
