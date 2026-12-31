import type { GameState } from '../../types/game'
import { materialRates } from '../resourceDisclosure'
import { grandCultivationGoal } from '../tribulationEngine'
import { calculateOfflineProgress, offlineEfficiencyCap } from '../offlineEngine'
import { seededRandom } from '../../utils/random'

// Idle time is never added across parallel currencies. An attempt is valid only if the
// actual offline receipt satisfies *all* gates. No boss, choice or box is auto-claimed.
export function minutesToBreakthrough(s: GameState, hint?: number): number | null {
  const goal = grandCultivationGoal(s)
  if (s.grandTowerScale !== 600) return null
  if (goal.ready) return 0
  if (
    !goal.gates.length ||
    s.alchemy.batch ||
    s.pendingDestinyChoices.length ||
    s.realmCelebration ||
    goal.gates.some((g) => g.current < g.required && !['qi', 'stones', 'spirit'].includes(g.id))
  )
    return null
  const limit = Math.floor(offlineEfficiencyCap(s) / 60)
  function reaches(minutes: number) {
    const { nextState } = calculateOfflineProgress(s, minutes * 60, seededRandom(13), true)
    return grandCultivationGoal({ ...s, ...nextState }).ready
  }
  // The other choices often wait on the same non-stone gate. Prove the
  // boundary on this purchase's own two receipts before reusing the minute.
  if (hint && Number.isInteger(hint) && hint > 0 && hint <= limit &&
      reaches(hint) && (hint === 1 || !reaches(hint - 1))) return hint
  let lo = 0,
    hi = 1
  while (!reaches(hi)) {
    if (hi >= limit) return null
    lo = hi
    hi = Math.min(hi * 2, limit)
  }
  while (hi - lo > 1) {
    const mid = Math.floor((hi + lo) / 2)
    if (reaches(mid)) hi = mid
    else lo = mid
  }
  return hi
}

export function stoneMinutes(s: GameState, cost: number) {
  const rate = materialRates(s, s.bestTowerWave, 0, false).stones * 60
  return rate > 0 ? Math.ceil(cost / rate) : null
}

// The extra income only lasts until both routes reach the same frontier.
export function incomeLead(s: GameState, to: number, minutes: number) {
  const rate = (wave: number) => materialRates(s, wave, 0, false).stones
  return Math.floor((rate(to) - rate(s.bestTowerWave)) * 60 * minutes)
}
