import { COMBAT_BUDGET_RULES as rules } from '../../data/combatBudget/rules'
import { domainBudgetFor } from '../../data/grandTowerContract'
import { hyperbolic } from '../mathCurves'
import { enhanceMultiplierFor as edge } from '../natalCraft/growth/training'

/** A trial supplies missing edge once. Inside the domain it remains optional, never part of the spine.
 * Normalise its log slope by the maximum slope of B so catching up with a donor cannot lose base power. */
export function weaponAllocation(
  domain: number,
  level: number,
  ceiling: number,
  actual: number,
  borrowed: number,
) {
  const { maxSpreadL: L, primaryCapS: S, halfSatK: K } = domainBudgetFor(domain)
  const effective = Math.max(actual, borrowed)
  const paid = Math.max(0, edge(actual) / edge(level) - 1)
  const excess = Math.max(0, edge(effective) / edge(ceiling) - 1)
  const trial = (Math.max(0, Math.log(edge(Math.min(ceiling, effective)) / edge(level))) * K) / (L / S - 1)
  return { paid, excess, trial }
}

// Recover only the advantage over the same compulsory loadout's change of pace.
// A king has no second sample. No live enemy, outcome, seed, or player identity enters.
export function encounterIncrement(relativeResponse: number) {
  return relativeResponse > 1 ? rules.encounterPoolCap * (1 - 1 / relativeResponse) : 0
}

export function channelIncrements<T extends Record<string, number>>(actual: T, reference: T, paid: number) {
  const contributions = {} as Record<keyof T, number>
  for (const key of Object.keys(actual) as (keyof T)[]) {
    // Quality and side weapons add to the edge. Dividing the whole channel by the new main
    // would make those other investments shrink every time the player buys a level.
    contributions[key] = Math.max(0, actual[key] / reference[key] - 1 - (key === 'edge' ? paid : 0))
  }
  return contributions
}

/** B includes both the optional pool and the reserved edge. P and sqrt(L) survival stay independent. */
export function domainBudget(domain: number, primaryOnly: number, pool: number, deltaEhp: number, excess = 0) {
  const { maxSpreadL: L, primaryCapS: S, halfSatK: K } = domainBudgetFor(domain)
  const P = 1 + Math.min(S - 1, Math.max(0, primaryOnly))
  const X = Math.max(0, pool)
  const M = L / S
  const raw = 1 + (M - 1) * hyperbolic(X, K)
  const R = rules.mainReserve
  const knee = M * (1 - R)
  const width = M / (1 + R) - knee
  const shared = raw <= knee ? raw : knee + width * hyperbolic(raw - knee, width)
  const weapon = R * hyperbolic(Math.max(0, excess), R)
  const B = shared * (1 + weapon)
  const survival = 1 + (Math.sqrt(L) - 1) * hyperbolic(Math.max(0, deltaEhp), 1.5)
  return { domain, L, P, X, B, spread: P * B, survival }
}
