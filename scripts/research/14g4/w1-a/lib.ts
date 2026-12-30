// W1-A reproduction helpers. No src writes, localStorage, network or player saves.
import assert from 'node:assert/strict'
import { createGrandInitialState } from '../../../../src/engine/saveEngine'
import { claimFirstStarCallGiftPatch, offlineGuardianYield } from '../../../../src/engine/starGuardians/engine'
import { cofferEvolutionPatch } from '../../../../src/engine/cofferEvolutionEngine'
import { offlineEfficiencyCap } from '../../../../src/engine/offlineEngine'
import { isResourceSinkUnlocked } from '../../../../src/engine/resourceDisclosure'
import { GUARDIAN_RANKS, MAX_GUARDIAN_RANK, STAR_GUARDIAN_MAP, type GuardianId } from '../../../../src/data/starGuardians'
import { STARTER_GUARDIAN_BONUS_TOKENS, STARTER_GUARDIAN_UNLOCK_STAGE } from '../../../../src/data/playerLoopContract'
import { seededRandom } from '../../../../src/utils/random'
import type { GameState } from '../../../../src/types/game'

export const N = 10_000
export const SEED = 0x14d400a1
export const TARGET: GuardianId = 'bo_qing'
export const PARTNER: GuardianId = 'lu_weiyin'
export const RANKS = [3, 5, 8, MAX_GUARDIAN_RANK] as const
export const DAYS = [7, 14, 30] as const
export const STREAM = { standard: 1, faction: 2, venerable: 3, treasury: 4, income: 5, treasureWish: 6, treasureUp: 7 } as const
// Split by account and by subsystem: consuming more card RNG never changes that account’s income.
export function accountSeed(account: number, stream: number) {
  let x = (SEED ^ Math.imul(account + 1, 0x9e3779b9) ^ Math.imul(stream, 0x85ebca6b)) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return (x ^ (x >>> 16)) >>> 0
}
export const accountRng = (account: number, stream: number) => seededRandom(accountSeed(account, stream))
export const PCTS = [1, 10, 25, 50, 75, 90, 99] as const
export function round(v: number) { return Number(v.toFixed(5)) }
export function describe(values: readonly number[]) {
  assert(values.length > 0 && values.every(Number.isFinite), 'empty/nonfinite sample')
  const a = [...values].sort((x,y) => x-y), n=a.length
  const mean = a.reduce((s,v)=>s+v,0)/n
  const k = Math.max(1, Math.ceil(n/100))
  return {n, min:a[0], ...Object.fromEntries(PCTS.map(p=>['p'+String(p).padStart(2,'0'),a[Math.ceil(n*p/100)-1]])),
    max:a[n-1], mean:round(mean), variance:round(a.reduce((s,v)=>s+(v-mean)**2,0)/n),
    low1Mean:round(a.slice(0,k).reduce((s,v)=>s+v,0)/k), high1Mean:round(a.slice(-k).reduce((s,v)=>s+v,0)/k)}
}
const newGame=createGrandInitialState(1_700_000_000_000)
export function fixture() {
  const s:GameState={...newGame, bestTowerWave: STARTER_GUARDIAN_UNLOCK_STAGE, realmIndex:1, immortalSeekTokens:0}
  const gift=claimFirstStarCallGiftPatch(s)
  assert(gift && gift.immortalSeekTokens===STARTER_GUARDIAN_BONUS_TOKENS)
  return Object.assign(s,gift)
}
// Frozen access at 4-14 is an income anchor, not an invented tower run.
// Conditional neutral policy: only the coffer + actual offline guardian stream; no repeating first clears.
export function profileBudgets(account:number) {
  const initial=fixture()
  const frozen:GameState={...initial,bestTowerWave:164,imprintedSweepWave:0,realmIndex:3,
    idleClock:{...initial.idleClock!,seed:accountSeed(account,STREAM.income)}}
  assert(isResourceSinkUnlocked(frozen,'immortalSeekTokens'))
  const cap=offlineEfficiencyCap(frozen)
  const out:Record<string,number>={gift:initial.immortalSeekTokens}
  for(const [name,every,elapsed] of [['regular',1,8],['low',3,72]] as const){
    const s={...frozen}
    const effective=Math.min(elapsed*3600,cap)
    const legacy=offlineGuardianYield(s,effective).tokens
    for(let day=1;day<=30;day++){
      if(day%every===0){ Object.assign(s,cofferEvolutionPatch(s,effective)); s.immortalSeekTokens+=legacy }
      if((DAYS as readonly number[]).includes(day))out[name+day]=s.immortalSeekTokens
    }
  }
  return out
}
export const effectiveLowHours=()=>offlineEfficiencyCap({...fixture(),bestTowerWave:164,realmIndex:3})/3600
export function costs(id:GuardianId, rank:number) {
  const venerable=STAR_GUARDIAN_MAP[id].rarity==='venerable'
  const base = venerable?2:0
  let bodies=1, traces=0
  for(let i=base+1;i<=rank;i++){const c=GUARDIAN_RANKS[i][venerable?'venerableCost':'eliteCost'];bodies+=c.copies;traces+=c.traces}
  return {bodies,traces}
}
