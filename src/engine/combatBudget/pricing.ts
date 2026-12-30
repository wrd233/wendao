import { COMBAT_BUDGET_RULES as rules } from '../../data/combatBudget/rules'
import { domainBudgetFor } from '../../data/grandTowerContract'
import { hyperbolic } from '../mathCurves'

export type PermanentFamily = 'equipment' | 'cultivation' | 'world' | 'guardian'
export type BudgetClaim = Readonly<{
  /** Stable identity of the source, independent of its destination. */
  eventID: string
  axis: 'p' | 'w' | PermanentFamily | 'c' | 'e'
  /** Net contribution after cancelling the same source's indirect effects. */
  value: number
  active?: boolean
}>

export function compileClaims(claims: readonly BudgetClaim[]) {
  const seen = new Set<string>()
  const u = { equipment: 0, cultivation: 0, world: 0, guardian: 0 }
  let p = 0, w = 0, c = 0, e = 0, penaltyLog = 0
  let primary = false
  for (const { eventID, axis, value, active } of claims) {
    const id = eventID.trim()
    if (!id || seen.has(id) || !Number.isFinite(value)) throw new RangeError('Invalid or duplicate source: ' + id)
    seen.add(id)
    if (axis === 'p') {
      if (primary) throw new RangeError('Only one primary seat')
      primary = true
    }
    if (axis === 'c' && active !== true) continue
    if (axis === 'e') e += value
    else if (value < 0) penaltyLog += value
    else if (axis === 'p') p = value
    else if (axis === 'w') w += value
    else if (axis === 'c') c += value
    else if (Object.hasOwn(u, axis)) u[axis] += value
    else throw new RangeError('Invalid budget axis')
  }
  return { p, w, u, c, e: Math.max(0, e), penaltyLog }
}

/** One bounded frontier. All four permanent families share one saturation curve. */
export function domainBudget(domain: number, claims: readonly BudgetClaim[], k = 1) {
  if (!Number.isFinite(domain) || !Number.isFinite(k) || k <= 0) throw new RangeError('Invalid domain or scale')
  const { maxSpreadL: L } = domainBudgetFor(domain)
  const axes = compileClaims(claims)
  const { p, w, u, c, e, penaltyLog } = axes
  const U = u.equipment + u.cultivation + u.world + u.guardian
  const t = Math.min(1, p / rules.primaryMax)
  const { outputWeights: weights, half, conditionalShare } = rules
  const A = L ** (1 - conditionalShare) - 1
  const Z = L ** conditionalShare - 1
  const permanent = weights.primary * t + weights.weapon * hyperbolic(w, half.weapon * k)
    + weights.permanent * hyperbolic(U, half.permanent * k)
  const spread = Math.exp(penaltyLog) * (1 + A * permanent) * (1 + Z * hyperbolic(c, half.condition * k))
  const survival = 1 + (Math.sqrt(L) - 1) * hyperbolic(e, half.survival * k)
  return { domain, L, ...axes, U, t, spread: Math.min(L, spread), survival }
}
