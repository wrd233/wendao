// Actual V13 comparisons + auditable counterfactual receipt adapter + candidate stress grid.
import {execFileSync} from 'node:child_process'
import {domainBudgetFor} from '../../../src/data/grandTowerContract'
import {fixture,maximal} from './models/multiplier-fixtures'
import {runProbe} from './models/multiplier-probe'
import {compileClaims,quoteMultiplier,grandfatherFrontier,type FrontierInput} from './models/multipliers'
const ARCHIVE='14891402409462bacffde61cc5507634e59dd128'
const git=(...args:string[])=>execFileSync('git',args,{encoding:'utf8'}).trim()
const tree=git('rev-parse','HEAD:src'),sourceSha=tree===git('rev-parse',ARCHIVE+':src')?ARCHIVE:git('rev-parse','HEAD')
const round=(x:number)=>{if(!Number.isFinite(x))throw Error('nonfinite');return Number(x.toPrecision(12))}
const check=(v:unknown,k:string)=>{if(!v)throw Error(k)}
const low=fixture(3,75);low.relicLifetime!.items.find(o=>o.id===low.relicLifetime!.slots.weapon)!.stars=3;low.bestTowerWave=low.towerPeakWave=149
const mid=fixture(10,180);mid.leylineLevel=40;mid.daoUpgrades.dao_sword_mult=2;mid.demonTribulationBonus=.12
mid.pills={battle_fury:1};mid.battlePillSlots=['battle_fury',null]
const weak=fixture(10,180);weak.meridianFlowFocus='qi'
const samples=[
  runProbe('bare',fixture(10,180),180,600,12),
  runProbe('d3-edge-60-to-75',low,60,150,3),
  runProbe('mid-mixed',mid,180,600,12),
  runProbe('weaker-stance',weak,180,600,12),
  runProbe('rich-front',maximal(false),200,600,12),
  runProbe('rich-front-reverse',maximal(false),200,600,12,true),
  runProbe('rich-old',maximal(true),200,600,12),
]
const tiers:Record<string,FrontierInput>={zero:{primary:0,weapon:0,optional:[0,0,0,0],condition:0,ehp:0},
  low:{primary:.12,weapon:.15,optional:[.1,.15,.05,0],condition:.05,ehp:.15},
  mid:{primary:.32,weapon:.8,optional:[1,.8,.3,.35],condition:.7,ehp:.9},
  high:{primary:.6,weapon:3,optional:[4,5,2,3],condition:3,ehp:5}}
const modes=['I','II'] as const
const packet='0.25 absolute units, one axis at a time'
function add(q:FrontierInput,idx:number):FrontierInput{
  const t={...q,optional:[...q.optional] as [number,number,number,number]}
  if(idx===0)t.weapon+=.25;else if(idx===5)t.condition+=.25;else t.optional[idx-1]+=.25
  return t
}
const marginal=Object.entries(tiers).flatMap(([tier,q])=>modes.flatMap(mode=>[1,3,4,7,8,12].map(pos=>{
  const b=quoteMultiplier(mode,pos,q),deltas=Array.from({length:6},(_,i)=>round(100*(quoteMultiplier(mode,pos,add(q,i)).spread/b.spread-1)))
  return {tier,mode,pos,baseline:round(b.spread),deltas,minPct:Math.min(...deltas),maxPct:Math.max(...deltas)}
})))
const carry=Object.entries(tiers).flatMap(([tier,q])=>modes.flatMap(mode=>[3,7].map(d=>{
  const before=quoteMultiplier(mode,d+(50-1)/49,q),after=quoteMultiplier(mode,(d+1)+(1-1)/49,q)
  return {tier,mode,from:d,to:d+1,exit:round(before.spread),entry:round(after.spread),difference:round(after.spread-before.spread)}
})))
const tradeoffs=modes.map(mode=>{const base=tiers.zero, concentrated={...base,optional:[4,0,0,0] as const},wide={...base,optional:[1,1,1,1] as const}
  const a=quoteMultiplier(mode,8,concentrated).spread,b=quoteMultiplier(mode,8,wide).spread
  return {mode,concentrated:round(a),diversified:round(b),wideVsConcentratedPct:round(100*(b/a-1))}
})
let checks=0,largestNegative=0,worstCeiling=0
for(const v of Object.values(tiers))for(const m of modes){let prev=0;for(let i=0;i<=1200;i++){
  const p=1+i/100,b=quoteMultiplier(m,p,v)
  largestNegative=Math.min(largestNegative,b.spread-prev);worstCeiling=Math.max(worstCeiling,b.spread-b.L)
  for(let axis=0;axis<6;axis++){const up=quoteMultiplier(m,p,add(v,axis));check(up.spread>=b.spread-1e-12,'nonmonotone axis');checks++}
  prev=b.spread;checks++
}}
check(largestNegative>=-1e-11&&worstCeiling<1e-11,'domain conditions')
let dupRejected=false
try{compileClaims([{sourceId:'weapon:abc',owner:'weapon',value:.2},{sourceId:'guardian:abc',owner:'guardian',value:.3}])}catch{dupRejected=true}
check(dupRejected,'duplicate got two prices')
let impossibleFloorRejected=false
try{grandfatherFrontier(3,3,410.039649289,5.8,true)}catch{impossibleFloorRejected=true}
check(impossibleFloorRejected,'historical release leaked forward')
console.log(JSON.stringify({schema:1,importedBaseLimit:domainBudgetFor(12).maxSpreadL,sourceSha,sourceTree:tree,seed:1403,packet,samples,marginal,carry,tradeoffs,verification:{checks,largestNegative,worstCeiling,dupRejected,impossibleFloorRejected}},null,1))
