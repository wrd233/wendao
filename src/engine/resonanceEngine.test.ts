import { describe, expect, it } from 'vitest'
import { createGrandInitialState, parseSave, serializeSave } from './saveEngine'
import { readResonanceView as view, resonancePatch as swap } from './resonanceEngine'
import { projectLifetime, readLifetime } from './natalCraft/lifetime/core'
import { computeDerivedStats } from './modifierEngine'
import { makeHordeSetup } from './towerFusion'
import { enhanceMultiplierFor } from './natalCraft/growth/training'
import type { GameState } from '../types/game'

const silk = 'relic_silk_sword',
  wood = 'relic_wooden_sword'
function pair(level = 20, other = 0) {
  const s: GameState = {
    ...createGrandInitialState(1),
    bestTowerWave: 15,
    towerPeakWave: 15,
    realmIndex: 1,
    ownedRelics: [wood, silk],
  }
  const bag = readLifetime(s)
  bag.items.find((o) => o.species === wood)!.enhance = level
  if (other) bag.items.find((o) => o.species === silk)!.enhance = other
  return { ...s, ...projectLifetime(s, bag) }
}
const equip = (s: GameState) => ({ ...s, ...swap(s, silk) })

describe('共鸣试剑', () => {
  it('1-13 开放，沿用实物唯一性、空位和忙碌检查', () => {
    const s = pair()
    expect(view({ ...s, bestTowerWave: 13 }).unlocked).toBe(true)
    expect(swap({ ...s, bestTowerWave: 12 }, silk)).toBeNull()
    expect(swap({ ...s, grandTowerScale: undefined }, silk)).toBeNull()
    expect(swap(s, wood)).toBeNull()
    expect(swap(s, 'missing')).toBeNull()
    expect(swap({ ...s, pendingDestinyChoices: ['test'] }, silk)).toBeNull()
    expect(view(s).extraEdge).toBe(0)
  })
  it('试剑不搬强化、星级或灵石，读档后可换回，原输入不变', () => {
    const s = pair()
    const raw = serializeSave(s, 1)
    const t = equip(s)
    expect(serializeSave(s, 1)).toBe(raw)
    expect(view(t)).toMatchObject({ level: 0, effective: 18, donorId: s.relicLifetime!.slots.weapon })
    expect(t.spiritStones).toBe(s.spiritStones)
    const loaded = parseSave(serializeSave(t, 1), 1)!
    expect(view(loaded)).toEqual(view(t))
    expect(loaded.relicLifetime!.items.map((o) => [o.species, o.enhance, o.stars])).toEqual(
      s.relicLifetime!.items.map((o) => [o.species, o.enhance, o.stars]),
    )
    const back = { ...loaded, ...swap(loaded, wood) }
    expect(view(back)).toMatchObject({ level: 20, effective: 20, extraEdge: 0 })
  })
  it('只补差额，较强的新兵不降级，境界回退按当前破限截断', () => {
    const s = equip(pair(20, 10))
    expect(view(s).extraEdge).toBeCloseTo(enhanceMultiplierFor(18) - enhanceMultiplierFor(10))
    expect(view(equip(pair(20, 19))).extraEdge).toBe(0)
    expect(view({ ...s, realmIndex: 0 }).effective).toBe(10)
    expect(view(equip(pair(60))).effective).toBe(18)
  })
  it('虚影、传授、外借、另席和离手原件都不能供能', () => {
    const t = equip(pair())
    const donor = t.relicLifetime!.items.find((o) => o.species === wood)!
    expect(view({ ...t, ownedRelics: [silk] }).extraEdge).toBe(0)
    for (const change of [
      { phase: 'replica' },
      { phase: 'projection' },
      { form: 'other' },
      { holder: 'pupil:3' },
      { owner: 'lost' },
    ]) {
      const copy = structuredClone(t)
      Object.assign(
        copy.relicLifetime!.items.find((o) => o.id === donor.id)!,
        change,
      )
      expect(view(copy).extraEdge).toBe(0)
    }
    t.relicLifetime!.slots.natal = donor.id
    expect(view(t).extraEdge).toBe(0)
  })
  it('实际战斗提价，保持主轴和域内上限', () => {
    const loan = equip(pair()),
      bare = equip(pair(0))
    expect(computeDerivedStats(loan).swordDamage).toBeGreaterThan(computeDerivedStats(bare).swordDamage)
    const probe = (s: GameState) => makeHordeSetup(s, s.towerInk, 16).budget!
    const a = probe(loan),
      b = probe(bare)
    expect(a.targetDps).toBeGreaterThan(b.targetDps)
    expect(a.baseDps).toBe(b.baseDps)
    expect(a.spread).toBeLessThanOrEqual(a.L)
  })
})
