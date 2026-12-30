import { describe, expect, it, vi } from 'vitest'
import type { GameState } from '../../types/game'
import { createGrandInitialState, serializeSave } from '../saveEngine'
import { projectLifetime, readLifetime } from '../natalCraft/lifetime/core'
import { applyGrowth } from '../natalCraft/growth'
import { makeHordeSetup, type TowerPlan } from '../towerFusion'
import { quoteCombatInvestment, type CombatInvestmentQuote, type CombatQuotePoint } from './quote'

const plan: TowerPlan = { form: 'sword', stance: 'A', auto: true, ecology: true }
const quote: (before: GameState, after: GameState, plan: TowerPlan, floor: number) => CombatInvestmentQuote =
  quoteCombatInvestment

function equipped(level: number) {
  const s: GameState = {
    ...createGrandInitialState(13), realmIndex: 3, minorSubStage: 3, realmSubStage: 2,
    bestTowerWave: 164, towerPeakWave: 164, daoTiers: { gear_soul: 3 }, spiritStones: 265873,
  }
  const book = readLifetime(s)
  const w = book.items.find(o => o.id === book.slots.weapon)!
  Object.assign(w, { stars: 3, enhance: level })
  return { ...s, ...projectLifetime(s, book) }
}

describe('方案 I 购前和购后共用实战快照', () => {
  it('真实扣款后匹配托管，正反向可读，既不碰物品也不推进随机', () => {
    const before = equipped(60)
    const op = applyGrowth(before, { kind: 'train-to', objectId: before.relicLifetime!.slots.weapon!,
      axis: 'enhance', to: 70, goal: 'own', credits: 'preserve' })
    if (!op.ok) throw Error(op.reason)
    const after = { ...before, ...op.patch }
    const inputs = [before, after]
    const saved = inputs.map(s => serializeSave(s, 12))
    const original = structuredClone(inputs)
    const random = vi.spyOn(Math, 'random')
    const clock = vi.spyOn(Date, 'now')
    try {
      const q = quote(before, after, plan, 165)
      if (!q.available) throw Error(q.reason)
      expect(q).toEqual(quote(before, after, plan, 165))
      expect(q.reasons).toEqual(expect.arrayContaining(['DOMAIN', 'EXCESS', 'CROSS_ONE']))
      const points: CombatQuotePoint[] = [q.before, q.after]
      for (const [i,s] of inputs.entries()) {
        const b = makeHordeSetup(s, plan, 165).budget!
        expect(points[i]).toEqual({
          domain: 3, mainLevel: 60 + 10 * i, fullCreditLevel: 60, excessLevel: 10 * i,
          baseDps: b.baseDps, targetDps: b.targetDps, targetEhp: b.targetEhp, spread: b.spread, spreadLimit: b.L,
        })
      }
      expect(q.targetDpsGain).toBe(q.after.targetDps / q.before.targetDps - 1)
      expect(q.targetEhpGain).toBe(q.after.targetEhp / q.before.targetEhp - 1)
      expect(q.targetDpsGain).toBeGreaterThan(0)
      const inverse = quote(after, before, plan, 165)
      if (!inverse.available) throw Error(inverse.reason)
      expect((1 + inverse.targetDpsGain) * (1 + q.targetDpsGain)).toBeCloseTo(1, 12)
      expect(inverse.targetDpsGain).toBeLessThan(0)
      expect(random).not.toHaveBeenCalled()
      expect(clock).not.toHaveBeenCalled()
    } finally { random.mockRestore(); clock.mockRestore() }
    expect(inputs).toEqual(original)
    expect(inputs.map(s => serializeSave(s, 12))).toEqual(saved)
  })

  it('回追和威压均标注，旧塔、手操与非法关位明确拒绝', () => {
    const s = equipped(1)
    const q = quote(s, s, plan, 50)
    if (!q.available) throw Error(q.reason)
    expect(q.before).toMatchObject({ mainLevel: 1, fullCreditLevel: 1, excessLevel: 0 })
    expect(q.reasons).toEqual(expect.arrayContaining(['OLD_STAGE', 'KING_AWE']))
    expect(q.targetDpsGain).toBe(0)
    for (const floor of [NaN, -1, .5, Infinity]) {
      expect(quote(s, s, plan, floor)).toEqual({ available: false, reason: 'INVALID_FLOOR' })
    }
    expect(quote(s, s, { ...plan, stance: 'Z' } as unknown as TowerPlan, 165))
      .toEqual({ available: false, reason: 'UNSUPPORTED_MODE' })
    expect(quote(s, s, plan, 0)).toEqual({ available: false, reason: 'INVALID_FLOOR' })
    expect(quote(s, s, { ...plan, auto: false }, 165)).toEqual({ available: false, reason: 'AUTO_ONLY' })
    expect(quote(s, { ...s, grandTowerScale: undefined }, plan, 165)).toEqual({ available: false, reason: 'GRAND_ONLY' })
  })
})
