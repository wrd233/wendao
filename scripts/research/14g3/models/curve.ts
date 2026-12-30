// Candidate only. Parameters shape dimensionless growth, not combat time limits or real save values.
import { STAGES_PER_DOMAIN as N, MORTAL_GRAND_CAP as CAP, GRAND_ABYSS_START, GRAND_ABYSS_BAND_SIZE as BAND } from '../../../../src/data/grandTowerContract'
import { IMMORTAL_RANKS } from '../../../../src/data/heartDemon'
import { grandIdleStonesPerMin } from '../../../../src/data/grandTower'
import { grandAbyssMultiplier } from '../../../../src/data/abyss'
import { buildCurveV13, type V13CurveRow } from './w1-a-baseline'

export interface CurveParams {domainSlope?:number;hardWall?:number}
export const curveDefault = {domainSlope:1,hardWall:1} as const
export const curveGrid = {domainSlope:[.9,1,1.1],hardWall:[.8,1,1.2]} as const
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))
const logDiff=(a:number,b:number)=>Math.log(a/b)
// Candidate policy: retain the first immortal band exactly; use bounded income progress + a separately bounded challenge premium.
export function candidateAbyssBand(b:number) {
  if(!Number.isSafeInteger(b)||b<0) throw Error('Expected nonnegative integer abyss band')
  const entry=GRAND_ABYSS_START+b*BAND
  if(!Number.isSafeInteger(entry)) throw Error('Band outside safe stage coordinates')
  const y=grandIdleStonesPerMin(entry)/grandIdleStonesPerMin(GRAND_ABYSS_START)
  return y**1.35*(1+.5*b/(3+b))
}
// Nominal actor unit conversion for an earned immortal rank; use that rank, never the target's rank.
export function candidateAbyssUnitScale(band:number) {
  const n=candidateAbyssBand(band)
  return n/grandAbyssMultiplier(GRAND_ABYSS_START+band*BAND)
}
export function candidateRankUnitScale(playerRank:number) {
  if(playerRank>IMMORTAL_RANKS.length) throw Error('Unreachable immortal rank')
  return candidateAbyssUnitScale(playerRank)
}
export function buildCurveModel(params:CurveParams={},rows:V13CurveRow[]=buildCurveV13()) {
  const {domainSlope=1,hardWall=1}=params
  if(!Number.isFinite(domainSlope)||domainSlope<.85||domainSlope>1.15||!Number.isFinite(hardWall)||hardWall<.7||hardWall>1.3) {
    throw Error('Curve parameter outside audited envelope')
  }
  if(rows.length%N!==0||!rows.length||rows.some((r,i)=>r.stage!==i+1||r.liveShape<=0||r.hp<=0)) throw Error('Incomplete or nonmonotone stage index')
  const domains=rows.length/N
  const result=[]
  for(let d=1;d<=domains;d++) {
    const cells=rows.slice((d-1)*N,d*N), preBoss=cells[N-2]
    const logs=cells.slice(1,N-1).map((v,i)=>logDiff(v.liveShape,cells[i].liveShape))
    if(logs.some(x=>x<=0)) throw Error('Baseline has a nonpositive normalized increment in domain '+d)
    const capDomain=CAP/N
    const nbor=(other:number)=>rows[(clamp(other,1,domains))*N-2].liveShape
    const endBlend=.2*(logDiff(nbor(d-1),preBoss.liveShape)+logDiff(nbor(d+1),preBoss.liveShape))
    // Preserve the mortal last king and both sides of ascension. Other end-shape changes stay within ±4%.
    const endTarget=preBoss.liveShape*Math.exp(d===1||d===capDomain||d===capDomain+1?0:clamp(endBlend,-Math.log(1.04),Math.log(1.04)))
    const weights=logs.map((u,i)=>{
      const before=logs[Math.max(0,i-1)],after=logs[Math.min(logs.length-1,i+1)]
      const smoothed=.6*u+.4*(.25*before+.5*u+.25*after)
      const tilt=Math.exp((domainSlope-1)*4*(2*i/(logs.length-1)-1))
      return smoothed*tilt*(cells[i+1].role==='hardwall'?hardWall:1)
    })
    const w=weights.reduce((a,b)=>a+b,0), b=Math.max(0,d-capDomain-1)
    const bandUnit=d>capDomain?candidateAbyssUnitScale(b):1
    let cumulative=0
    for(let i=0;i<cells.length;i++){
      const r=cells[i]
      if(i>=1&&i<N-1)cumulative+=weights[i-1]
      const c=i===N-1 ? (endTarget===preBoss.liveShape?r.liveShape:endTarget*r.liveShape/preBoss.liveShape) : i===N-2 ? endTarget : Math.exp(Math.log(endTarget)*cumulative/w)
      const factor=c/r.liveShape
      result.push({stage:r.stage,domain:d,slot:r.slot,role:r.role,baselineHp:r.hp,candidateHp:r.hp*factor*bandUnit,
        baselineShape:r.liveShape,candidateShape:c,baselineEntrySeconds:r.entryIdealTtk,candidateEntrySeconds:r.entryIdealTtk*factor,
        baselineAttack:r.attack,candidateAttack:r.attack,stonesPerMin:r.stonesPerMin,essencePerMin:r.essenceForgeOpen,
        baselineBand:r.abyssEnemyBandMultiplier,candidateBand:d>capDomain?candidateAbyssBand(b):1,
        matchingRankScale:bandUnit,relativeHpAtEqualRank:factor,limitSeconds:r.timeLimit,roleBudgetSeconds:r.hpSeconds})
    }
  }
  return result
}
export type CurveStage=ReturnType<typeof buildCurveModel>[number]
