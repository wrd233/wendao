// Run from repo root. --csv: all stage rows; --duels: controlled arena probes;
// --summary: numeric curves without arena; --write: regenerate all four exhibits.
import { execFile, execFileSync } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { STAGES_PER_DOMAIN as N, GRAND_ABYSS_START, GRAND_ABYSS_BAND_SIZE as BAND, MORTAL_GRAND_CAP as CAP,
  OLD_DOMAIN_BOSS_AWE_MULT,
  toGrandStageRef } from '../../../src/data/grandTowerContract'
import { GRAND_DOMAINS, GRAND_MINOR_FORCE, grandIdleStonesPerMin, grandRealmForce,
  isEligibleForOldDomainBossAwe } from '../../../src/data/grandTower'
import { grandAbyssMultiplier } from '../../../src/data/abyss'
import { curveProbeLoadout as fixture } from './models/w1-a-loadout'
import { grandEnemy } from '../../../src/engine/domainBudget'
import { buildCurveV13, type V13CurveRow as Row } from './models/w1-a-baseline'
export { buildCurveV13 } from './models/w1-a-baseline'
import { makeHordeSetup } from '../../../src/engine/towerFusion'
import { runInkDuel, ARENA_HZ } from '../../../src/engine/towerInk'

const ORIGIN = '14891402409462bacffde61cc5507634e59dd128'
const SEED = 14030001
const prec = (n: number) => Number(n.toPrecision(12))
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim()
function source() {
  const tree = git('rev-parse', 'HEAD:src')
  const sourceSha = git('log', '-1', '--format=%H', '--', 'src')
  let baseline = sourceSha
  try { if (git('rev-parse', ORIGIN + ':src') === tree) baseline = ORIGIN } catch { /* shallow integration clone */ }
  if (git('status', '--porcelain', '--', 'src')) throw Error('Dirty production source: cannot identify baseline')
  return { baseline, srcTree: tree, lastSrcCommit: sourceSha, seed: SEED }
}
export function curveDuels(firstDomain=1,lastDomain=CAP/N+4) {
  const P = {form:'sword', stance:'A', ecology:true, auto:true} as const
  const records = []
  for(let domain=firstDomain;domain<=lastDomain;domain++) for(let slot=1;slot<=N;slot++) for(const profile of ['entry','exit'] as const){
    const stage=(domain-1)*N+slot
    const {s,level,stars,legalCap}=fixture(stage,profile)
    const setup=makeHordeSetup(s,P,stage)
    const r=runInkDuel(setup)
    records.push({stage,domain,slot,profile,level,stars,legalCap,withinCap:+(level<=legalCap),
      seed:setup.eventSeed,reason:r.reason,ticks:r.ticks,seconds:prec(r.ticks/ARENA_HZ),remainingEnemy:prec(r.enemyHp/setup.enemy.hp),
      budgetDps:prec(setup.budget!.targetDps),spread:prec(setup.budget!.spread),oldAwe:+!!setup.oldBossAwe})
  }
  return records
}
async function allDuels() {
  const count=CAP/N+4
  const jobs=Math.max(1,Math.min(4,Number(process.env.W1_A_JOBS)||4))
  if(jobs===1) return curveDuels()
  const per=Math.ceil(count/jobs)
  const chunks=await Promise.all(Array.from({length:Math.ceil(count/per)},async(_,i)=>{
    const from=1+i*per, to=Math.min(count,from+per-1)
    const {stdout}=await promisify(execFile)(process.execPath,[process.argv[1],'--shard',String(from),String(to)],
      {maxBuffer:16*1024*1024})
    return JSON.parse(stdout) as ReturnType<typeof curveDuels>
  }))
  return chunks.flat()
}
function csv<T extends object>(rows: T[]) {
  const cols = Object.keys(rows[0]) as (keyof T)[]
  return [cols.join(','), ...rows.map(r=>cols.map(k=>r[k]).join(','))].join('\n')+'\n'
}
// Classify only supplied controlled fixtures; "unbroken" does not mean impossible for players.
function duelRollup(rows: Row[], raw: string) {
  const [header,...lines] = raw.trim().split('\n')
  const h=header.split(',')
  const groups=new Map<number,Record<string,Record<string,string>>>()
  const outcomes:Record<string,number>={}
  let capExceptions=0
  for(const line of lines) {
    const fields=line.split(','); const r=Object.fromEntries(h.map((k,i)=>[k,fields[i]]))
    const k=Number(r.stage), profiles=groups.get(k)??{}
    if(profiles[r.profile] || !['entry','exit'].includes(r.profile)) throw Error('Duplicate/unknown profile')
    profiles[r.profile]=r;groups.set(k,profiles)
    const key=r.profile+'_'+r.reason;outcomes[key]=(outcomes[key]??0)+1
    if(r.withinCap!=='1') capExceptions++
  }
  const classes: Record<string,number[]>={}
  const ds: {domain:number;firstEntryFailure:number|null;firstExitFailure:number|null;entryWins:number;exitWins:number}[]=[]
  let nominalWinActualFailure=0, nominalMissActualWin=0
  for(const r of rows) {
    const g=groups.get(r.stage); if(!g?.entry||!g.exit) throw Error('Missing pair '+r.stage)
    if(!ds[r.domain-1]) ds[r.domain-1]={domain:r.domain,firstEntryFailure:null,firstExitFailure:null,entryWins:0,exitWins:0}
    const s=ds[r.domain-1], e=g.entry.reason==='won', x=g.exit.reason==='won'
    if(e) s.entryWins++; else s.firstEntryFailure??=r.slot
    if(x) s.exitWins++; else s.firstExitFailure??=r.slot
    if(e && r.entryIdealTtkOverLimit>1) nominalMissActualWin++
    if(!e && r.entryIdealTtkOverLimit<=1) nominalWinActualFailure++
    const tagged=r.role==='hardwall'||r.role==='domain_boss'
    const label=tagged?(e&&x?'nominalWallClearedOnEntry':!e&&x?'nominalWallClearedAtExit':!e&&!x?'nominalWallUnbrokenByBoth':'nominalWallInversion')
      :(e&&x?'ordinaryBothClear':!e&&x?'ordinaryRecovered':!e&&!x?'ordinaryUnbroken':'ordinaryInversion')
    ;(classes[label]??=[]).push(r.stage)
  }
  if(groups.size!==rows.length) throw Error('Unexpected stages')
  return { source:source(), totalDuels:lines.length, capExceptions, outcomes, nominalWinActualFailure,nominalMissActualWin,
    labelScope:'Paired no-optional bamboo sword fixtures; classification applies only to these isolated fights, not player win rates.',
    domains:ds, stagesByClass:classes }
}
function summary(rows: Row[]) {
  const at = (stage: number)=>rows[stage-1]
  const divided = (domain: number)=>rows.filter(r=>r.domain===domain)
  const ratio = (s1:number,s0:number,k:keyof Row)=>prec(Number(at(s1)[k])/Number(at(s0)[k]))
  const essenceDrops = rows.filter((r,i)=>i && r.essenceForgeOpen<rows[i-1].essenceForgeOpen).map(r=>
    ({stage:r.stage,before:at(r.stage-1).essenceForgeOpen,after:r.essenceForgeOpen,ratio:ratio(r.stage,r.stage-1,'essenceForgeOpen')}))
  const domains = Array.from({length:rows.length/N},(_,i)=>{
    const d=i+1, ss=divided(d), first=ss[0], last=ss.at(-1)!
    const bad=ss.filter(r=>Math.abs(r.probeShape/r.liveShape-1)>1e-9)
    const firstOver = (mult:number)=>ss.find(r=>r.entryIdealTtkOverLimit>mult)?.slot??null
    return {domain:d, start:first.stage, end:last.stage, bossRaw:last.rawShape, bossLive:last.liveShape,
      bossProbe:last.probeShape,probeMismatchCount:bad.length,probeMismatchAt:bad.length?[bad[0].slot,bad.at(-1)!.slot]:null,
      maxProbeOverLive:prec(Math.max(...ss.map(r=>r.probeShape/r.liveShape))),maxContractOverLive:prec(Math.max(...ss.map(r=>r.rawShape/r.liveShape))),
      hpFromPrevBoss:first.hpVsPrev, hpEntryOverPrevEntry:i?ratio(first.stage,first.stage-N,'hp'):null, stonesFromPrevBoss:first.stoneGainVsPrev,
      bossHpOver49:last.hpVsPrev, bossStonesOver49:last.stoneGainVsPrev,
      firstIdealOverLimitAtEntry:firstOver(1),firstIdealOverLimitAtMinor3:firstOver(GRAND_MINOR_FORCE[3]),
      bossIdealTtkEntry:last.entryIdealTtk,stoneGainWithinDomain:ratio(last.stage,first.stage,'stonesPerMin')}
  })
  const total=rows.length
  return {source:source(),count:total,mortal:CAP,abyssCount:total-CAP,firstAbyss:GRAND_ABYSS_START,
    constants:{minorForce:GRAND_MINOR_FORCE,oldBossAwe:OLD_DOMAIN_BOSS_AWE_MULT,
      realmForcesByIndex:Array.from({length:GRAND_DOMAINS.length+1},(_,d)=>prec(grandRealmForce(d)))},
    domainForceNote:'realmForceAtPlayerIndex uses capped mortal/immortal player index, not abyss band index; grandEnemy has a separate spine.',
    oldAweControl:(()=>{const {s}=fixture(N+1,'entry');return [N-1,N,N+1,2*N].map(stage=>
      ({stage,eligible:isEligibleForOldDomainBossAwe(s,stage)}))})(),
    essenceDrops,domains,stone600over1:ratio(CAP,1,'stonesPerMin'),
    abyss:{hp751over601:ratio(751,601,'hp'),stone751over601:ratio(751,601,'stonesPerMin'),attack751over601:ratio(751,601,'attack'),
      hp800over650:ratio(800,650,'hp'),stone800over650:ratio(800,650,'stonesPerMin'),stone800over600:ratio(800,600,'stonesPerMin'),
      probes:[601,651,701,751,801,851,901,1001,5001,10001].map(stage=>{const r=toGrandStageRef(stage);
        return {stage,enemyHp:prec(grandEnemy(r).hp),enemyAttack:prec(grandEnemy(r).attack),bandMult:prec(grandAbyssMultiplier(stage)),
          stones:prec(grandIdleStonesPerMin(stage)),stoneOver600:prec(grandIdleStonesPerMin(stage)/grandIdleStonesPerMin(CAP))}})},
    counts:{hardWalls:rows.filter(r=>r.role==='hardwall').length,domainBosses:rows.filter(r=>r.role==='domain_boss').length,
      liveRawMismatch:rows.filter(r=>Math.abs(r.liveShape/r.rawShape-1)>1e-9).length,liveProbeMismatch:rows.filter(r=>Math.abs(r.liveShape/r.probeShape-1)>1e-9).length},
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode=process.argv[2]??'--summary'
  if (mode==='--shard') {
    const from=Number(process.argv[3]),to=Number(process.argv[4]);
    if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||to>CAP/N+4||from>to) throw Error('Invalid shard')
    process.stdout.write(JSON.stringify(curveDuels(from,to)));
  } else {
  const rows=buildCurveV13()
  const data=summary(rows)
  if(rows.length!==CAP+4*BAND || rows.some((r,i)=>r.stage!==i+1 || !Number.isFinite(r.hp) || r.hp<=0 || r.attack<=0))
    throw Error('Invalid source sweep')
  if(mode==='--csv') process.stdout.write(csv(rows))
  else if(mode==='--summary') console.log(JSON.stringify(data,null,2))
  else if(mode==='--duels') process.stdout.write(csv(await allDuels()))
  else if(mode==='--write'){
    const out='docs/design/14g3/evidence'
    mkdirSync(out,{recursive:true})
    writeFileSync(out+'/w1-a-curve.csv',csv(rows))
    writeFileSync(out+'/w1-a-summary.json',JSON.stringify(data,null,2)+'\n')
    const raw=csv(await allDuels())
    writeFileSync(out+'/w1-a-duels.csv',raw)
    writeFileSync(out+'/w1-a-duel-rollup.json',JSON.stringify(duelRollup(rows,raw),null,2)+'\n')
    console.log('W1-A: wrote '+rows.length+' floor rows and controlled duel exhibits.')
  } else if(mode==='--rollup') console.log(JSON.stringify(duelRollup(rows,readFileSync('docs/design/14g3/evidence/w1-a-duels.csv','utf8')),null,2))
  else throw Error('Expected --csv, --summary, --duels, --rollup, or --write')
}
}
