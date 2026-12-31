import type { GameState } from '../../types/game'
import { mainCredit } from '../domainBudget'
import { readResonanceView } from '../resonanceEngine'
import { makeHordeSetup, prepareCombatReference, type TowerPlan } from '../towerFusion'
import { isFloor, isTowerPlan } from '../towerInkState'

// New-state construction creates a random UI log ID. Warm once on module load
// so even the very first quote does not call Date.now or Math.random.
prepareCombatReference()

export interface CombatQuotePoint {
  domain: number
  mainLevel: number
  fullCreditLevel: number
  excessLevel: number
  baseDps: number
  targetDps: number
  targetEhp: number
  spread: number
  spreadLimit: number
}
export type CombatInvestmentQuote =
  | { available: false, reason: string }
  | { available: true, before: CombatQuotePoint, after: CombatQuotePoint,
      targetDpsGain: number, targetEhpGain: number, reasons: readonly string[] }

/** First auto entry with the prepared loadout (including any prepared dose).
 * Target includes old-stage release, before suppression, barrier, king awe and encounter timing.
 * Uses the same bounded reference cache as setup. Read on selection, never during rendering. */
export function quoteCombatInvestment(
  before: GameState, after: GameState, plan: TowerPlan, floor: number,
): CombatInvestmentQuote {
  if (!isFloor(floor)) return { available: false, reason: 'INVALID_FLOOR' }
  if (!plan || !isTowerPlan(plan)) return { available: false, reason: 'UNSUPPORTED_MODE' }
  if (!plan.auto) return { available: false, reason: 'AUTO_ONLY' }
  if (before.grandTowerScale !== 600 || after.grandTowerScale !== 600)
    return { available: false, reason: 'GRAND_ONLY' }
  const reasons = new Set<string>()
  function point(s: GameState): CombatQuotePoint {
    const setup = makeHordeSetup(s, { ...plan, ecology: true }, floor)
    const { domain, baseDps, targetDps, targetEhp, spread, L } = setup.budget!
    const { main, mainLevel, fullCreditLevel, excessLevel } = mainCredit(s, domain)
    if (!main) reasons.add('NO_MAIN')
    else reasons.add(excessLevel ? 'EXCESS' : 'DOMAIN')
    if (readResonanceView(s).extraEdge > 0) reasons.add('RESONANCE')
    if (floor <= s.towerPeakWave) reasons.add('OLD_STAGE')
    if (setup.oldBossAwe) reasons.add('KING_AWE')
    if (setup.barrier?.active) reasons.add('BARRIER')
    if (setup.barrier) reasons.add(setup.barrier.suppression.kind.toUpperCase())
    if (setup.pills.length) reasons.add('PREPARED_DOSE')
    return { domain, mainLevel, fullCreditLevel, excessLevel, baseDps, targetDps, targetEhp,
      spread, spreadLimit: L }
  }
  const a = point(before)
  const b = point(after)
  if (a.domain !== b.domain) reasons.add('DOMAIN_CHANGE')
  return { available: true, before: a, after: b, targetDpsGain: b.targetDps / a.targetDps - 1,
    targetEhpGain: b.targetEhp / a.targetEhp - 1, reasons: [...reasons] }
}
