import { REBIRTH_SEAL_CRYSTAL_COST, WORLD_BOSS_SPECS } from '../../data/playerLoopContract'
import type { GameState } from '../../types/game'
import { evaluateReincarnationGate, readArtifactAggregateBonuses } from '../reincarnationArtifactEngine'
import { raidCrystalRate, readWorldBossState, sweepPreview, ticketPeriodMs } from '../worldBossMetaEngine'

// Compare repeatable sweeps only. First-break and true-kill payouts cannot recur.
export function sealPlan(s: GameState, now = Date.now()) {
  const w = readWorldBossState(s, now)
  const missing = Math.max(0, evaluateReincarnationGate(s).spec.requiredRebirthSeals - w.lifeRebirthSeals)
  const reserve = missing * REBIRTH_SEAL_CRYSTAL_COST
  const rate = raidCrystalRate(s)
  const period = ticketPeriodMs(readArtifactAggregateBonuses(s).extraTicketsPerDay)
  const best = Math.max(
    0,
    ...WORLD_BOSS_SPECS.filter((b) => b.raidUnlockStage <= s.bestTowerWave).map(
      (b) => sweepPreview(b.baseCrystalsPerRaid, w.records[b.id]?.bestBarsBroken ?? 0, rate).crystals,
    ),
  )
  function refill(gap: number) {
    if (!gap) return { raids: 0, minutes: 0 }
    if (!best) return null
    const raids = Math.ceil(gap / best)
    const later = Math.max(0, raids - w.tickets)
    return {
      raids,
      minutes: later ? Math.max(0, Math.ceil((w.lastTicketAt + later * period - now) / 60000)) : 0,
    }
  }
  const shortfall = Math.max(0, reserve - w.crystals)
  const before = refill(shortfall)
  function trade(cost: number) {
    if (cost > w.crystals || !missing) return null
    const gap = Math.max(0, reserve - w.crystals + cost)
    const after = refill(gap)
    return {
      gap,
      additional: gap - shortfall,
      after,
      delay: before && after ? after.minutes - before.minutes : null,
    }
  }
  return { missing, reserve, shortfall, before, best, trade }
}
