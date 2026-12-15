// D2: keyed by the destination row, not the row on which the player is waiting.
// Only these seven mortal gates use the old lightning spectra. No classic runtime import.
const SPECTRA = {
  2: [5, 6, 7, 8, 9, 10, 11, 13, 15],
  4: [6, 7, 8, 9, 10, 11, 12, 14, 17],
  5: [7, 8, 9, 9, 10, 11, 13, 14, 17],
  6: [7, 8, 9, 10, 11, 12, 13, 14, 18],
  8: [11, 12, 13, 14, 15, 16, 17, 19, 24],
  9: [13, 14, 15, 17, 18, 20, 22, 25, 31],
  10: [16, 18, 20, 23, 24, 26, 28, 32, 37],
} as const

export type OrdinaryTarget = keyof typeof SPECTRA

export function isOrdinaryTarget(target: number): target is OrdinaryTarget {
  return Number.isInteger(target) && Object.hasOwn(SPECTRA, target)
}

export type ThunderPlan = {
  readonly guards?: readonly { readonly id: string; readonly hit: number }[]
  readonly mind?: readonly number[]
}

export type ThunderHit = {
  readonly hit: number
  /** Relative presentation time. The host advances any elapsed time once. */
  readonly atMs: number
  readonly power: number
  readonly before: number
  readonly guard: string | null
  readonly mindSpent: number
  readonly blocked: number
  readonly remaining: number
}

export type Thunder = {
  readonly target: OrdinaryTarget
  readonly success: boolean
  readonly total: number
  readonly remaining: number
  /** Extra absorption needed to survive the strike that ended this run. */
  readonly shortfall: number
  readonly unitCost: number
  readonly mindLocked: number
  readonly mindSpent: number
  readonly mindReleased: number
  readonly hits: readonly ThunderHit[]
}

/**
 * Counterfactual for the UI even before qi is full. Does not grant permission or
 * touch inventory. attemptGate checks actual G04 rights and the live mind pool.
 */
export function ordinaryThunder(target: number, plan: ThunderPlan = {}, thunderBody = false): Thunder {
  if (!isOrdinaryTarget(target)) throw new Error('不属于普通九雷，飞升另行亲历')
  const { guards = [], mind = [] } = plan
  if (!Array.isArray(guards) || !Array.isArray(mind)) throw new Error('护持须逐击预排')
  if (guards.length > 3) throw new Error('至多三件护器')
  const relics = new Set<string>()
  const slots = new Map<number, string | null>()
  function reserve(hit: number, id: string | null) {
    if (!Number.isInteger(hit) || hit < 1 || hit > 9 || slots.has(hit)) throw new Error('击次越界或重复护持')
    slots.set(hit, id)
  }
  for (const { id, hit } of guards) {
    if (typeof id !== 'string' || !id.trim() || relics.has(id)) throw new Error('须备不同护器')
    relics.add(id)
    reserve(hit, id)
  }
  for (const hit of mind) reserve(hit, null)

  const spectrum = SPECTRA[target]
  const cost = 4 + 3 * target
  const unitCost = thunderBody ? Math.ceil(cost * 7 / 10) : cost
  const mindLocked = mind.length * unitCost
  const hits: ThunderHit[] = []
  let remaining = 100
  let mindSpent = 0
  let atMs = 0
  let shortfall = 0
  for (const power of spectrum) {
    const hit = hits.length + 1
    atMs += hit <= 3 ? 1850 : hit <= 6 ? 1650 : 1450
    const guard = slots.get(hit) // undefined: self, null: mind, string: real relic
    const blocked = guard === undefined ? 0 : guard === null ? Math.ceil(power * 68 / 100) : power
    const spent = guard === null ? unitCost : 0
    const before = remaining
    const net = before - (power - blocked)
    remaining = Math.max(0, net)
    mindSpent += spent
    hits.push({ hit, atMs, power, before, guard: guard ?? null, mindSpent: spent, blocked, remaining })
    if (net <= 0) {
      shortfall = 1 - net
      break // A reserved later action is not a debit.
    }
  }
  return {
    target, success: remaining > 0, total: spectrum.reduce<number>((a, b) => a + b, 0),
    remaining, shortfall, unitCost, mindLocked, mindSpent, mindReleased: mindLocked - mindSpent, hits,
  }
}
