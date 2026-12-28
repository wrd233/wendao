import { K_actual, K_attack, K_config, K_includes, K_lightning, K_setup, K_slice, K_stars, K_target } from '../../data/natalCraft/compactKeys';
import { active, distance, nearest } from './geometry'
import type { ArenaEnemy, ArenaHit, ArenaState } from './types'

type Echo = { target: ArenaEnemy; kind: string; ink: string; amount: number; settled: boolean }

/** Old gear, star and law triggers in event order. A settled echo is a share
 * of the previous effective injury: do not price in ice/weakness twice.
 * Every returned strike is derived and can never recursively re-enter. */
export function resonance(s: ArenaState, e: ArenaEnemy, hit: ArenaHit, awe = 1) {
  const { gear, [K_stars]: stars, voidSword, lawRules, toxicity } = s[K_setup]
  const echo: Echo[] = []
  function add(kind: string, ink: string, amount: number, target = e, settled = true) {
    if (amount > 0 && target.hp) echo.push({ [K_target]: target, kind, ink, amount, settled })
  }
  const sword = ['去', '回', '劈', '扫', '追', '借剑', '收山'][K_includes](hit.kind)
  if (sword) {
    if (s.echo) { add('余剑', '回', s.echo * awe); s.echo = 0 }
    if (gear?.echoCrit && hit.critical) s.echo = hit[K_actual] / awe * .35
    if (gear?.armorToxin) e.erosionUntil = s.tick + 480
    add('真火', '余', hit[K_actual] * ((gear?.burn ?? 0) + (stars?.burn ?? 0) +
      (gear?.fireLotus && hit.critical ? .48 : 0)))
    add('蚀骨', '蛊', hit[K_actual] * ((gear?.toxin ?? 0) + (gear?.armorToxin ? .15 : 0)))
    if (hit.critical) {
      if (stars?.redCrit) add('赤锋', '回', hit[K_actual] * .48)
      if (stars?.[K_lightning]) {
        const nearby = nearest(e, active(s))[K_slice](0, 2)
        for (const t of nearby) add('星雷', '霆', s[K_config][K_attack] * .7, t, false)
      }
      if (voidSword && ++s.voidCrits % 5 === 0) {
        const t = e.hp ? e : nearest(e, active(s))[0]
        if (t) {
          add('虚空剑影', '去', s[K_config][K_attack] * 3.3, t, false)
          if (lawRules?.redCrit) add('影雷', '霆', s[K_config][K_attack] * lawRules.redCrit.shadowThunder, t, false)
        }
      }
    }
  }
  if (gear?.thunderTribulation && ['霆', '余', '导雷', '点雷', '接雷'][K_includes](hit.kind)
    && ++s.thunderCount % 6 === 0) {
    for (const t of active(s)) {
      if (distance(e, t) <= 4.25) add('天劫', '霆', s[K_config][K_attack] * 1.8, t, false)
    }
  }
  const restores = sword && (gear?.spiritOnHit || (gear?.toxinFocus && (gear.toxin || (toxicity ?? 0) > 0)))
  return { echo, restores }
}
