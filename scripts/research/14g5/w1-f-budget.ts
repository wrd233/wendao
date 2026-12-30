// Run from repository root. Pure research: stdout JSON only, no writeback or settlement.
import { createHash } from 'node:crypto'
import { strict as check } from 'node:assert'
import { createInitialState } from '../../../src/engine/saveEngine'
import { grantGuardianCopy, readStarGuardians, setStarTactic } from '../../../src/engine/starGuardians/engine'
import { MERIDIAN_NODES } from '../../../src/data/meridians'
import type { GuardianId } from '../../../src/data/starGuardians'
import { readLifetime } from '../../../src/engine/natalCraft/lifetime/core'
import { makeHordeSetup, type InkSetup } from '../../../src/engine/towerFusion'
import { ARENA_HZ, createArena, inkResult, stepArena, queueInput } from '../../../src/engine/towerInk'
import { damageGuardian } from '../../../src/engine/towerInk/guardians'
import type { ArenaState } from '../../../src/engine/towerInk'
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const round=(n:number)=>+n.toFixed(6)
const plan={form:'sword',stance:'A',auto:true,ecology:true} as const
function state(id:GuardianId, aperture:number, tactic:'balanced'|'interrupt'='balanced', gu=20, engraving=0,weaponLevel=180){
  // Static investment fixture. Same birth, instance identity, paid-level vector and opponent.
  // No assertion about time to earn these checkpoints; no live save or rolling economic model.
  const s=createInitialState(1405); s.grandTowerScale=600; s.realmIndex=10; s.realmSubStage=2; s.minorSubStage=3
  s.bestTowerWave=0;s.towerPeakWave=0
  s.daoTiers.talent_sovereign=7;s.unlockedMeridians=MERIDIAN_NODES.map(n=>n.id)
  const w='relic_wooden_sword';s.starterReplicaIds=[];s.equippedBySlot={weapon:w,armor:null,artifact:null,ornament:null,natal:null};s.equippedRelics=[w];s.ownedRelics=[w];delete s.relicLifetime
  const bag=s.relicLifetime=readLifetime(s), main=bag.items.find(x=>x.id===bag.slots.weapon)!;main.enhance=weaponLevel;main.stars=5
  let sg=grantGuardianCopy(readStarGuardians(s),id).sg;sg.activeSquad=[id];Object.assign(sg.owned[id]!,{rank:9,natalGuLevel:gu,apertureCount:aperture,engraveLevel:engraving})
  s.starGuardians=sg;Object.assign(s,setStarTactic(s,tactic));return s
}
type Setup=ReturnType<typeof makeHordeSetup>
function describe(q:Setup){
  const b=q.budget!,m=q.starSquad!.members[0]
  return {stage:q.floor,role:q.grandStage!.role,targetDps:round(b.targetDps),pacing:round(b.pacing),budgetAttack:round(q.player.attack),targetEhp:round(b.targetEhp),spread:round(b.spread),limit:b.L,
    inferredUnit:round(b.targetDps*b.pacing/q.player.attack),effective:{id:m.id,rank:m.effectiveRank,gu:m.guLevel,ap:m.apertureCount,engr:m.engraveLevel},opponent:hash(q.enemy)}
}
function trace(q:Setup,shiftTape:readonly number[]=[]){
  const a=createArena(q);const casts:number[]=[], noWarning:number[]=[], zones=new Set<number>(), touched=new Set<number>();let i=0,sum=0,firstTick:number|null=null,firstRadius:number|null=null,peak=0
  while(a.status==='running'){
    if(shiftTape.includes(a.tick+1))queueInput(a,{type:'starShift'})
    stepArena(a)
    for(const z of a.zones??[])if(z.kind==='tornado'){if(!zones.has(z.id)){zones.add(z.id);casts.push(a.tick);if(!a.hazards.length)noWarning.push(a.tick);firstRadius??=z.radius
      }const count=a.enemies.filter(e=>e.hp>0&&e.spawnTick<=a.tick&&(e.x-z.x)**2+(e.y-z.y)**2<=z.radius*z.radius).length;peak=Math.max(peak,count)}
    for(;i<a.log.length;i++){const h=a.log[i];if(h.kind==='青风绞杀'&&h.actual>0){sum+=h.actual;touched.add(h.target);firstTick??=h.tick}}
  }
  const r=inkResult(a)
  return {status:a.status,ticks:a.tick,enemyHp:round(r.enemyHp),playerHp:round(r.hp),firstVortex:casts[0]??null,birthWithoutWarning:noWarning,casts,firstRadius,peakTargetsInsideRadius:peak,firstVortexDamage:firstTick,distinctVortexDamaged:[...touched].sort((a,b)=>a-b),vortexDamage:round(sum),actualShifts:a.log.filter(h=>h.kind==='星移').map(h=>h.tick),logCount:a.log.length,logSha256:hash(a.log)}
}
const rows=[],neutral=[]
for(const stage of [565,580,595,600,601]){
  const a=state('wu_yong',2), b=state('wu_yong',3)
  const pre=makeHordeSetup(a,plan,stage),post=makeHordeSetup(b,plan,stage)
  // Diagnostic counterfactual isolates reciprocal attack normalization, not a legal alternate save.
  // Hold post T, pacing and every other post dimension, including all enemy stats, unchanged;
  // swap the reference unit only. Do NOT present the counterfactual as a V15 balance recommendation.
  const unitPre=pre.budget!.targetDps*pre.budget!.pacing/pre.player.attack
  const noRepriceAtk=post.budget!.targetDps*post.budget!.pacing/unitPre
  const factor=noRepriceAtk/post.player.attack
  const shadow:Setup={...post,player:{...post.player,attack:noRepriceAtk},starSquad:{...post.starSquad!,members:post.starSquad!.members.map(m=>({...m,attack:m.attack*factor}))}}
  const arms=[['ap2-v13',pre],['ap3-v13',post],['ap3-fixed-ap2-unit',shadow]] as const
  const results=arms.map(([arm,kit])=>({arm,setup:describe(kit),...trace(kit)}));rows.push({stage,results})
  check.equal(hash(pre.enemy),hash(post.enemy));check.equal(hash(post.enemy),hash(shadow.enemy));check.equal(post.starSquad!.members[0].apertureCount,3)
  const alt=makeHordeSetup(state('wu_yong',3,'interrupt'),plan,stage)
  const t=trace(alt),before=results[1];check.equal(t.logSha256,before.logSha256);check.deepEqual(t.casts,before.casts)
  neutral.push({stage,referenceTactic:'balanced',variantTactic:alt.starSquad!.tactic,sameCompleteHitLog:t.logSha256,events:t.logCount,casts:t.casts,birthWithoutWarning:t.birthWithoutWarning,role:alt.grandStage!.role})
}
const fixedShift=(ap:number,startEnergy:number,starDao=false)=>{
  const snap=makeHordeSetup(state('xing_su',ap),{...plan,attachedDao:starDao?'talent_sovereign':null},600),setup={...snap,enemy:{...snap.enemy,hp:snap.enemy.hp*10000,attack:1}},a=createArena(setup),g=a.guardians![0];g.energy=startEnergy
  // Boundary injection only: prolonged target (10,000× HP, ATK=1), initial energy, inputs at known tick; all following timing via stepArena.
  const at=(tick:number,count:number)=>{while(a.tick<tick-1&&a.status==='running')stepArena(a)
    check.equal(a.status,'running')
    const before=a.nextZoneId
    for(let i=0;i<count;i++)queueInput(a,{type:'starShift'});stepArena(a)
    return {tick:a.tick,inputs:count,accepted:a.log.filter(h=>h.kind==='星移'&&h.tick===tick).length,newChess:(a.zones??[]).filter(z=>z.id>before&&z.kind==='star_chess').length,nextReady:a.starShiftReady,energy:round(g.energy)}}
  const trials=[at(1,3),at(2,1),at(1440,1),at(1441,1)]
  check.deepEqual(trials.map(x=>x.accepted),starDao?[1,0,1,0]:[1,0,0,1])
  return {effective:setup.starSquad!.members[0].apertureCount,startEnergy,attachedDao:setup.daoAttach?.dao??null,daoRefunds:a.log.filter(x=>x.kind==='独断万古').map(x=>x.tick),trials}
}
const shifts=[fixedShift(8,65),fixedShift(9,65),fixedShift(9,64),fixedShift(9,65,true)]
check.deepEqual(shifts.map(x=>x.trials[0].newChess),[1,2,1,2])
function lethal(id:'chu_du'|'bai_ningbing',gu:number,engraving:number,first:'oneShot'|'threshold'){
  const q=makeHordeSetup(state(id,3,'balanced',gu,engraving),plan,600),a=createArena(q),g=a.guardians![0];stepArena(a,1)
  // Fixed lethal laboratory: real damageGuardian consumer; no guessed interpolation.
  // Keep environment out of later expiry probe: two branches fast-forward the isolated tick clock.
  const tick=a.tick; const burst=()=>damageGuardian(a,g,1e15)
  if(first==='oneShot')burst();else damageGuardian(a,g,g.shield+g.hp*.72)
  const before={tick,alive:g.alive,hp:round(g.hp),spent:g.specialUsed,until:g.invulnUntil}
  const boundary=[]
  if(g.alive&&g.invulnUntil>tick){a.tick=g.invulnUntil-1;burst();boundary.push({tick:a.tick,alive:g.alive});a.tick++;burst();boundary.push({tick:a.tick,alive:g.alive})}
  return {id,gu:q.starSquad!.members[0].guLevel,engraving:q.starSquad!.members[0].engraveLevel,first,initial:before,boundary}
}
const rescues=[lethal('chu_du',29,0,'oneShot'),lethal('chu_du',30,0,'oneShot'),lethal('chu_du',30,30,'oneShot'),lethal('bai_ningbing',30,0,'oneShot'),lethal('bai_ningbing',30,0,'threshold')]
check.deepEqual(rescues.map(x=>[x.initial.alive,x.initial.until-x.initial.tick]),[[false,-1],[true,720],[true,960],[false,-1],[true,480]])
for(const row of rescues)if(row.boundary.length)check.deepEqual(row.boundary.map(b=>b.alive),[true,false])
// A predeclared finite level panel, not an optimization or population win rate.
// All teammates and their paid levels match across each pair except the one additional aperture.
const heldPairs=[]
for(const floor of [565,600,601,606])for(const level of [0,30,60,90,120,150,180]){
  const arms=[2,3].map(ap=>{
    const q=makeHordeSetup(state('wu_yong',ap,'balanced',20,0,level),plan,floor),t=trace(q);
    return {ap,status:t.status,ticks:t.ticks,hpLeft:t.playerHp,enemyLeft:t.enemyHp,firstVortex:t.firstVortex,vortexTargets:t.distinctVortexDamaged.length,hitSha256:t.logSha256,opponent:hash(q.enemy)}
  })
  check.equal(arms[0].opponent,arms[1].opponent)
  heldPairs.push({floor,level,arms})
}
// Same owned save, same opponent, same budget. Fixed finite input schedule, never an enemy-HP script.
const tapePanel=[]
for(const floor of [601,606])for(const level of [30,40,50,60])for(const ap of [2,3]){
 const q=makeHordeSetup(state('wu_yong',ap,'balanced',20,0,level),plan,floor)
 const arms=[[],[240,1680,3120]].map(tape=>{const v=trace(q,tape);return {tape,accepted:v.actualShifts,status:v.status,ticks:v.ticks,enemyLeft:v.enemyHp,aliveHp:v.playerHp,firstVortex:v.firstVortex,vortexTargets:v.distinctVortexDamaged.length,logSha256:v.logSha256}})
 tapePanel.push({floor,level,ap,setupFingerprint:q.fingerprint,opponent:hash(q.enemy),arms})
}
// Candidate ONLY: deliberately small executable authoring example; not a new game API.
// Demonstrate per-target shared refractory, root-only evidence, true boss-cast ID and replay rejection.
function examplePermit(){
  type Proof={battle:string,mode:'tower'|'raid',tick:number,root:string,derived:boolean,owner:string,target:string,cast:string|null,scope:'mob'|'boss',vulnerable:boolean}
  const seed:Proof={battle:'fixture',mode:'tower',tick:1,root:'p0',derived:false,owner:'A',target:'e1',cast:'c1',scope:'mob',vulnerable:true}
  const seen=new Set<string>(),next=new Map<string,number>()
  const gate=(p:Proof)=>{
    if(p.battle!=='fixture'||!Number.isSafeInteger(p.tick)||p.tick<1||!p.root||!p.target||!p.owner)return 'INVALID'
    if(p.derived)return 'SECONDARY'
    if(p.mode!=='tower'||p.scope==='boss'||!p.vulnerable||!p.cast)return 'NOT_ELIGIBLE'
    const event=[p.battle,p.target,p.cast,'interrupt'].join(':')
    if(seen.has(event))return 'SAME_CAST'
    const lane=[p.battle,p.target,'cc'].join(':')
    if(p.tick<(next.get(lane)??0))return 'TEAM_REFRACTORY'
    // 48 ticks control then 192 ticks of recovery; never touch damage, stamina, save or rewards.
    seen.add(event);next.set(lane,p.tick+240);return 'ACCEPT'
  }
  const probes=[
    {...seed,derived:true}, {...seed,scope:'boss'}, {...seed,mode:'raid'}, {...seed,cast:null},
    seed,{...seed,owner:'B',root:'p1'},{...seed,owner:'B',root:'p2',cast:'c2',tick:240},
    {...seed,owner:'B',root:'p2',cast:'c2',tick:241},{...seed,tick:5000},{...seed,battle:'stale'},
  ] as Proof[]
  const observed=probes.map(p=>gate(p))
  check.deepEqual(observed,['SECONDARY','NOT_ELIGIBLE','NOT_ELIGIBLE','NOT_ELIGIBLE','ACCEPT','SAME_CAST','TEAM_REFRACTORY','ACCEPT','SAME_CAST','INVALID'])
  const ticks=[];for(let t=1;t<=7200;t++)for(const owner of ['A','B','C','D']){
    if(gate({...seed,tick:t,owner,target:'stress',cast:'s'+t,root:owner+t})==='ACCEPT')ticks.push(t)
  }
  check.equal(ticks.length,30);check.equal(ticks.reduce((sum,t)=>sum+Math.min(48,7201-t),0),1440)
  return {classification:'V15 illustrative candidate model only; non-CC interactions need separate caps',observed,order:['derived','towerBoss','raid','noCast','eligible','otherOwnerSameCast','240tooEarly','241ready','oldCastReplay','foreignBattle'],stress:{tryCount:7200*4,legalCount:ticks.length,controlledTicks:1440,totalTicks:7200,occupiedFraction:.2,first:ticks[0],last:ticks.at(-1)}}
}
const output={schema:'14g5/w1-f@1',baseline:'14891402409462bacffde61cc5507634e59dd128',hz:ARENA_HZ,fixture:'R10 minor3, five-star wooden sword 180, R9 own guardian, talent_sovereign 7, no history and no economy path asserted; D12/D13 placements use V13 stage eventSeed',arms:'ap2-v13, ap3-v13=unchanged production snapshots; ap3-fixed-ap2-unit=post-budget counterfactual only',rows,heldPairs,tapePanel,interruptNeutral:neutral,controlledBoundaries:{shifts,rescues},candidateExample:examplePermit()}
console.log(JSON.stringify(output,null,2))
