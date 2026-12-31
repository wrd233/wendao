import { expect, it } from 'vitest'
import { grandIdleEssencePerMin } from '../../data/grandTower'
import { createGrandInitialState, parseSave, serializeSave } from '../saveEngine'
import { materialRates } from '../resourceDisclosure'
import { accrueIdleChestPatch, claimIdleChestPatch } from '../idleChestEngine'
import { buySinkLevels } from '../sinkEngine'
import { readLifetime, projectLifetime } from '../natalCraft/lifetime/core'
import { applyGrowth } from '../natalCraft/growth'
import { weaponReserve } from './reserve'

it.each([65, 95, 99, 100, 120, 150, 164, 199, 200, 600, 800])('F%i 真账保留不足一魄，跨刷新与整笔 8 小时相同', bestTowerWave => {
  const s = { ...createGrandInitialState(100), realmIndex: 4, bestTowerWave, towerPeakWave: bestTowerWave }
  const rate = materialRates(s, bestTowerWave, 0, false)
  const raw = grandIdleEssencePerMin(s, bestTowerWave) * 480
  const original = s.relicEssence
  for (const dt of [299, 1, 1234, 28800 - 1534]) {
    Object.assign(s, accrueIdleChestPatch(s, dt, rate.stones, rate.essence, false))
    Object.assign(s, claimIdleChestPatch(s, true))
    const loaded = parseSave(serializeSave(s))
    expect(loaded).not.toBeNull()
    Object.assign(s, loaded)
  }
  expect(s.relicEssence - original).toBe(Math.floor(raw + 1e-8))
  expect(s.relicEssence - original + s.idleChestBank!.pendingEssence).toBeCloseTo(raw, 8)
  expect(claimIdleChestPatch(s).relicEssence).toBe(s.relicEssence)
})

it('剑匣消耗 48，留足升星 12+15，余额 62→63 不改变主兵路径，75 恰好可买', () => {
  const s = { ...createGrandInitialState(1), realmIndex: 3, bestTowerWave: 164, spiritStones: 2091578 }
  const book = readLifetime(s)
  const weapon = book.items.find(w => w.id === book.slots.weapon)!
  weapon.enhance = 60
  weapon.stars = 3
  for (const balance of [62, 63, 74, 75]) {
    const state = { ...s, ...projectLifetime(s, book), relicEssence: balance }
    const offer = buySinkLevels(state, 'swordVault')!
    expect(offer.relicEssence).toBe(balance - 48)
    expect(weaponReserve(state)).toBe(27)
    expect(offer.relicEssence! >= weaponReserve(state)).toBe(balance === 75)
    if (offer.relicEssence! >= weaponReserve(state)) Object.assign(state, offer)
    state.realmIndex = 4
    for (const price of [12,15]) {
      const step = applyGrowth(state, { kind: 'star', objectId: weapon.id })
      if (!step.ok) throw Error(step.reason)
      expect(step.receipt.cost.essence).toBe(price)
      Object.assign(state, step.patch)
    }
    expect(weaponReserve(state)).toBe(0)
    expect(state.relicEssence).toBe(balance === 75 ? 0 : balance - 27)
  }
})
