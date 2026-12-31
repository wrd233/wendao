import { expect, it } from 'vitest'
import { MERIDIAN_NODES } from '../../data/meridians'
import { realmForState } from '../../data/realms'
import { createGrandInitialState, parseSave, serializeSave } from '../saveEngine'
import { advanceIdleProduction, calculateOfflineProgress } from '../offlineEngine'
import { canUnlockMeridian } from '../meridianEngine'
import { evaluateDisclosureNode } from '../disclosureEngine'
import { applyGrowth } from '../natalCraft/growth'
import { projectLifetime, readLifetime } from '../natalCraft/lifetime/core'
import { quoteCombatInvestment } from '../combatBudget/quote'
import { makeHordeSetup } from '../towerFusion'
import { minutesToBreakthrough } from './forecast'
import { readInvestment } from './investment'

it('初修保留一次小周天的气，穴位仍须亲开，未到十关不开放淬锋与破境', () => {
  const fresh = createGrandInitialState(13)
  const node = MERIDIAN_NODES.find(n => n.id === 'small_cycle')!
  const realm = realmForState(fresh)
  expect(realm.qiCap).toBe(node.qiCost)
  expect(realm.breakthroughReq).toMatchObject({ minTowerWave: 10, qi: 360 })
  for (const patch of [advanceIdleProduction(fresh, 1800, true), calculateOfflineProgress(fresh, 28800).nextState]) {
    const s = parseSave(serializeSave({ ...fresh, ...patch }, 13), 13)!
    expect(s.qi).toBe(node.qiCost)
    expect(s.bodyTemperExp).toBeGreaterThan(0)
    expect(canUnlockMeridian(s, node)).toBe(false)
    expect(evaluateDisclosureNode(s,'gear_enhance_main').unlocked).toBe(false)
    const unlockedMeridians = [...s.unlockedMeridians, ...node.parents]
    expect(canUnlockMeridian({ ...s, unlockedMeridians }, node)).toBe(true)
    expect(canUnlockMeridian({ ...s, unlockedMeridians, qi: node.qiCost-1 }, node)).toBe(false)
  }
})

it('4-15 同一兵器实付 60→70→78，报价逐次等于实战准备，原档无写入', () => {
  const s = { ...createGrandInitialState(13), realmIndex: 3, bestTowerWave: 164, towerPeakWave: 164,
    minorSubStage: 3 as const, realmSubStage: 2 as const, daoTiers: { gear_soul: 3 }, spiritStones: 265873 }
  const book = readLifetime(s)
  Object.assign(book.items.find(o => o.id === book.slots.weapon)!, { stars: 3, enhance: 60 })
  let before = { ...s, ...projectLifetime(s, book) }
  for (const to of [70, 78]) {
    const bytes = serializeSave(before, 13)
    const offer = readInvestment(before, 165)!.choices.find(c => c.to === to)!
    if (!offer.ok) throw Error(offer.reason)
    const paid = applyGrowth(before, offer.command)
    if (!paid.ok) throw Error(paid.reason)
    const after = { ...before, ...paid.patch }
    expect(offer.eta).toBe(minutesToBreakthrough(after))
    const q = quoteCombatInvestment(before, after, before.towerInk, 165)
    if (!q.available) throw Error(q.reason)
    expect(offer.combatQuote).toEqual(q)
    expect(offer.cost).toBe(before.spiritStones - after.spiritStones)
    const [a,b] = [before,after].map(p => makeHordeSetup(p,{ ...p.towerInk, ecology:true },165).budget!)
    expect(offer.combat!.targetDpsGain).toBe(b.targetDps / a.targetDps - 1)
    expect(offer.combat!.targetEhpGain).toBe(b.targetEhp / a.targetEhp - 1)
    expect(q.after.mainLevel).toBe(to)
    expect(serializeSave(before, 13)).toBe(bytes)
    before = after
  }
})
