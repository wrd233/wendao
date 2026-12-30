// Default stdout: deterministic summary and fixed-input real replays; --write: persist JSON + CSV.
// The model never imports game saves. Candidate numbers enter only copied, never-settled battles.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { GRAND_ABYSS_START, MORTAL_GRAND_CAP, STAGES_PER_DOMAIN, toGrandStageRef } from '../../../src/data/grandTowerContract'
import { grandIdleStonesPerMin } from '../../../src/data/grandTower'
import { IMMORTAL_RANKS } from '../../../src/data/heartDemon'
import { grandAbyssMultiplier } from '../../../src/data/abyss'
import { makeHordeSetup, type InkSetup } from '../../../src/engine/towerFusion'
import { runInkDuel, ARENA_HZ } from '../../../src/engine/towerInk'
import { buildCurveModel, candidateAbyssBand, candidateRankUnitScale, curveGrid, type CurveStage } from './models/curve'
import { buildCurveV13 } from './models/w1-a-baseline'
import { curveProbeLoadout } from './models/w1-a-loadout'

const baseRows=buildCurveV13()
const model=buildCurveModel({},baseRows)
const BASE='14891402409462bacffde61cc5507634e59dd128'
const git=(...a:string[])=>execFileSync('git',a,{encoding:'utf8'}).trim()
const tree=git('rev-parse','HEAD:src')
let source=git('log','-1','--format=%H','--','src')
try { if(git('rev-parse',BASE+':src')===tree)source=BASE } catch { /* shallow checkout */ }
assert(!git('status','--porcelain','--','src'))
const pr=(n:number)=>Number(n.toPrecision(9))
const stat=(xs:number[])=>{
  assert(xs.length);const sort=[...xs].sort((a,b)=>a-b)
  const q=(p:number)=>pr(sort[Math.round((sort.length-1)*p)])
  return {count:xs.length,min:q(0),p10:q(.1),median:q(.5),p90:q(.9),max:q(1)}
}
const reportSec=(r:CurveStage[])=>({v13:stat(r.map(c=>c.baselineEntrySeconds)),v15:stat(r.map(c=>c.candidateEntrySeconds))})
const byDomain=(r:CurveStage[],d:number)=>r.filter(c=>c.domain===d)
const domains=Array.from(new Set(model.map(r=>r.domain)))
const roleGroups=[
  ['flat', (r:CurveStage)=>r.role==='blitz'||r.role==='formation'],
  ['soft', (r:CurveStage)=>r.role==='elite'||r.role==='anomaly'||r.role==='miniboss'],
  ['hard', (r:CurveStage)=>r.role==='hardwall'],
  ['king', (r:CurveStage)=>r.role==='domain_boss'],
  ['openingOverlay', (r:CurveStage)=>r.slot<=14],
] as const
function curvature(rows:CurveStage[],key:'baselineShape'|'candidateShape'){
  const inc=rows.slice(1,-1).map((r,i)=>Math.log(r[key]/rows[i][key]))
  return pr(inc.reduce((tot,v,i)=>tot+(i?Math.abs(v-inc[i-1]):0),0))
}
function checkModel(rows:CurveStage[]){
  assert.equal(rows.length,baseRows.length)
  let up=0,down=0;const movedOutside5:number[]=[]
  for(const [i,r] of rows.entries()){
    assert(r.candidateHp>0 && Number.isFinite(r.candidateHp))
    assert(r.candidateAttack===r.baselineAttack)
    assert(r.stonesPerMin===baseRows[i].stonesPerMin && r.essencePerMin===baseRows[i].essenceForgeOpen)
    if(r.slot>1)assert(r.candidateShape>rows[i-1].candidateShape)
    if(r.slot===1)assert(r.candidateShape===1)
    if(r.relativeHpAtEqualRank>1.00001)up++
    if(r.relativeHpAtEqualRank<.99999)down++
    if(Math.abs(r.relativeHpAtEqualRank-1)>.05)movedOutside5.push(r.stage)
  }
  for(const s of [MORTAL_GRAND_CAP,GRAND_ABYSS_START]) assert.equal(rows[s-1].candidateHp,rows[s-1].baselineHp)
  return {harderAtMatchedRank:up,easierAtMatchedRank:down,outsideFivePercent:movedOutside5.length,
    ratio:stat(rows.map(r=>r.relativeHpAtEqualRank))}
}
assert.throws(()=>candidateRankUnitScale(IMMORTAL_RANKS.length+1))
const profiles=curveGrid.domainSlope.flatMap(domainSlope=>curveGrid.hardWall.map(hardWall=>{
  const rows=buildCurveModel({domainSlope,hardWall},baseRows)
  return {domainSlope,hardWall,...checkModel(rows)}
}))
function desiredStageLedger(c:CurveStage,setup:InkSetup,band:number,legacyWitness:ReadonlySet<number>=new Set()):InkSetup {
  if(legacyWitness.has(c.stage)) return setup // documented proposed route: old witnessed rematches stay on the frozen setup; no reward claim
  const actor=toGrandStageRef(c.stage).abyss?candidateRankUnitScale(band):1
  const hpFactor=c.candidateHp/c.baselineHp
  return {...setup, enemy:{...setup.enemy,hp:setup.enemy.hp*hpFactor},
    player:{...setup.player,attack:setup.player.attack*actor},
    ...(setup.starSquad?{starSquad:{...setup.starSquad,members:setup.starSquad.members.map(m=>({...m,attack:m.attack*actor}))}}:{})}
}
const cases=[15,30,49,50,51,65,100,149,150,151,164,165,249,250,251,265,286,295,299,300,345,350,351,395,400,450,500,550,595,599,600,601,615,650,651,665,700,701,715,750,751,765,799,800]
function realPairs(){
  const samples=[]
  for(const stage of cases) for(const profile of ['entry','exit'] as const){
    const {s,level,stars,legalCap}=curveProbeLoadout(stage,profile)
    const z=makeHordeSetup(s,{form:'sword',stance:'A',ecology:true,auto:true},stage)
    const row=model[stage-1]
    const v=desiredStageLedger(row,z,s.immortalRank), old=runInkDuel(z), newer=runInkDuel(v)
    const pair=[old,newer].map(r=>({reason:r.reason,ticks:r.ticks,sec:pr(r.ticks/ARENA_HZ)}))
    const witness=new Set([stage-1])
    assert.notStrictEqual(desiredStageLedger(row,z,s.immortalRank,witness),z)
    witness.add(stage)
    assert.strictEqual(desiredStageLedger(row,z,s.immortalRank,witness),z)
    samples.push({stage,profile,level,stars,legalCap,old:pair[0],candidate:pair[1],
      oldRemain:pr(old.enemyHp/z.enemy.hp),candidateRemain:pr(newer.enemyHp/v.enemy.hp)})
  }
  return samples
}
const run=process.argv[2]??'--summary'
if(!['--summary','--quick','--write'].includes(run)) throw Error('Expected --summary, --quick, or --write')
const pairs=run==='--quick'?[]:realPairs()
const wins=pairs.filter(p=>p.old.reason==='won'&&p.candidate.reason==='won')
const summary={baselineSha:source,srcTree:tree,seed:14030001,
  units:'entrySeconds is continuous same-domain opening DPS time, not actual win time. Real pairs use a fixed white-box thin loadout and floor seed.',
  sanity:checkModel(model),grid:profiles,
  domains:domains.map(d=>{
    const r=byDomain(model,d), p=d>1?byDomain(model,d-1).at(-1)!:null,k=r.at(-1)!,f=r[0]
    return {domain:d,kingShape13:pr(k.baselineShape),kingShape15:pr(k.candidateShape),shapeRoughness13:curvature(r,'baselineShape'),
      shapeRoughness15:curvature(r,'candidateShape'),opening:reportSec(r.filter(c=>c.slot<=14)),
      hpResetVsPreviousKing13:p?pr(f.baselineHp/p.baselineHp):null,hpResetVsPreviousKing15:p?pr(f.candidateHp/p.candidateHp):null,
      baseStoneEntry:f.stonesPerMin,baseStoneKing:k.stonesPerMin}
  }),
  roles:roleGroups.map(([name,p])=>({name,...reportSec(model.filter(p))})),
  // This is a research envelope for an equal-slot gate. b=0 anchors 601; actor band is not copied from target at runtime.
  deep:[0,1,2,3,4,5,6,10,30,100,1000].map(b=>{
    const s=GRAND_ABYSS_START+b*STAGES_PER_DOMAIN, rank=Math.min(IMMORTAL_RANKS.length,b)
    return {band:b,stage:s,v13:pr(grandAbyssMultiplier(s)),v15:pr(candidateAbyssBand(b)),
      incomeRatio:pr(grandIdleStonesPerMin(s)/grandIdleStonesPerMin(GRAND_ABYSS_START)),reachableRank:rank,actorScale:pr(candidateRankUnitScale(rank)),
      enemyPerRank13:pr(grandAbyssMultiplier(s)/grandAbyssMultiplier(GRAND_ABYSS_START+rank*STAGES_PER_DOMAIN)),
      enemyPerRank15:pr(candidateAbyssBand(b)/candidateAbyssBand(rank))}
  }),
  interventions:{oldReplay:'use frozen witnessed encounter only; assigning eligibility, drops, or currency is outside this model',
    newFrontier:'shape difficulty tradeoffs are explicit incl. harder cells; no transfer of raw source band factor across rank systems',
    day30:'Do not annualize the row income delta. Consumer must supply time spent at each attained stage, offline caps and production ledger.',
    rebirth:'Provide life, verified old peak, attained stage, rank and actual income modifiers. Distinguish old rematch from new frontier.'},
  actual:{pairedSnapshots:pairs.length,engineRuns:2*pairs.length,
    oldWins:pairs.filter(p=>p.old.reason==='won').length,candidateWins:pairs.filter(p=>p.candidate.reason==='won').length,
    winToLoss:pairs.filter(p=>p.old.reason==='won'&&p.candidate.reason!=='won').map(p=>[p.stage,p.profile,p.candidate.reason]),
    lossToWin:pairs.filter(p=>p.old.reason!=='won'&&p.candidate.reason==='won').map(p=>[p.stage,p.profile,p.old.reason]),
    slowerWins:wins.filter(p=>p.candidate.ticks>p.old.ticks).map(p=>[p.stage,p.profile,p.old.ticks,p.candidate.ticks]),
    fasterWins:wins.filter(p=>p.candidate.ticks<p.old.ticks).length,
    bothLost:pairs.filter(p=>p.old.reason!=='won'&&p.candidate.reason!=='won').length,
    grossMismatch:pairs.filter(p=>p.candidate.reason!=='won'&&model[p.stage-1].candidateEntrySeconds<model[p.stage-1].limitSeconds&&p.profile==='entry').length,
    pairs},
}
if(run==='--write'){
  const out='scripts/research/14g3/data'; mkdirSync(out,{recursive:true})
  writeFileSync(out+'/w2-b-curve.json',JSON.stringify(summary,null,2)+'\n')
  const keys=(Object.keys(model[0]) as (keyof CurveStage)[])
  writeFileSync(out+'/w2-b-curve.csv',[keys.join(','),...model.map(r=>keys.map(k=>typeof r[k]==='number'?pr(r[k] as number):r[k]).join(','))].join('\n')+'\n')
  console.log('W2-B: '+model.length+' stage projections, '+pairs.length+' paired snapshots / '+2*pairs.length+' real engine runs.')
}else console.log(JSON.stringify(summary,null,2))
