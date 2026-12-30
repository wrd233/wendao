import type { GameState } from '../../types/game'
import { applyGrowth, type GrowthCommand } from '../natalCraft/growth'
import { weaponDamageRatio } from '../natalCraft/growth/battle'
import { readLifetime } from '../natalCraft/lifetime/core'
import { enhanceCapFor, enhanceCumulativeCost, nextEnhanceMilestone } from '../natalCraft/growth/training'
import { makeHordeSetup } from '../towerFusion'
import { incomeLead, minutesToBreakthrough, stoneMinutes } from './forecast'
import { MORTAL_GRAND_CAP } from '../../data/grandTowerContract'

export const trainWeapon = (objectId: string, to: number) =>
  ({
    kind: 'train-to',
    objectId,
    axis: 'enhance',
    to,
    goal: 'own',
    credits: 'preserve',
  }) as const satisfies GrowthCommand

// A uses the live setup until the combat branch supplies the joint quote.
function towerChange(s: GameState, after: GameState, floor: number) {
  const before = makeHordeSetup(s, { ...s.towerInk, ecology: true }, floor).budget
  const next = makeHordeSetup(after, { ...s.towerInk, ecology: true }, floor).budget
  if (!before || !next || !before.targetDps || !before.targetEhp) return null
  return {
    targetDpsGain: next.targetDps / before.targetDps - 1,
    targetEhpGain: next.targetEhp / before.targetEhp - 1,
  }
}

// Expensive. Invoke once when the player opens a comparison, never during a frame or idle tick.
export function readInvestment(s: GameState, floor = s.bestTowerWave + 1) {
  if (s.grandTowerScale !== 600 || floor < 1 || floor > MORTAL_GRAND_CAP || floor !== s.bestTowerWave + 1)
    return null
  const book = readLifetime(s)
  const item = book.items.find((o) => o.id === book.slots.weapon)
  if (!item) return null
  const from = item.enhance ?? 0
  const cap = enhanceCapFor(item, s)
  const next = nextEnhanceMilestone(from, cap) ?? cap
  const targets = [...new Set([from + 1, Math.min(from + 5, cap), next, Math.min(cap, from + 20)])]
    .filter((n) => n > from && n <= cap)
    .sort((a, b) => a - b)
  const wait = minutesToBreakthrough(s)
  const choices = targets.map((to) => {
    const command = to === from + 1 ? { kind: 'enhance' as const, objectId: item.id } : trainWeapon(item.id, to)
    const result = applyGrowth(s, command)
    const ceiling = enhanceCumulativeCost(to) - enhanceCumulativeCost(from)
    if (!result.ok)
      return {
        ok: false as const,
        to,
        ceiling,
        shortfall: Math.max(0, ceiling - s.spiritStones),
        reason: result.reason,
      }
    const after = { ...s, ...result.patch }
    const cost = result.receipt.cost.stones
    const eta = wait === null ? null : minutesToBreakthrough(after)
    const attained = result.receipt.after ?? to
    return {
      ok: true as const,
      to,
      attained,
      command,
      cost,
      priceMinutes: stoneMinutes(s, cost),
      eta,
      delay: eta === null || wait === null ? null : eta - wait,
      intrinsic: weaponDamageRatio(s, item.id, attained) - 1,
      combat: towerChange(s, after, floor),
    }
  })
  return { floor, from, cap, next, wait, choices, extraPerHour: incomeLead(s, floor, 60) }
}
