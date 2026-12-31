import { describe, it, expect } from 'vitest'
import { DAO_IDS, DAO_LADDER } from '../../data/daoLadder'
import { BAZAAR_PRODUCT_MAP } from '../../data/bazaar'
import { DAO_MASTERY_EXP_THRESHOLDS as xp } from '../../data/playerLoopContract'
import { createGrandInitialState, parseSave, serializeSave } from '../saveEngine'
import { daoExpToTier, effectiveDaoTier } from '../daoMasteryEngine'
import { assignClone, cloneCapacity } from '../cloneEngine'
import { buyBazaarSlot, makeBazaarSlot, isBazaarProductEligible } from '../bazaarEngine'
import { applyGrowth } from '../natalCraft/growth'
import { readLifetime, projectLifetime } from '../natalCraft/lifetime/core'
import { trainWeapon, readInvestment } from './investment'
import { canConsumePillTier } from '../alchemyEngine'
import { equipBattlePill, prepareBattleMedicine } from '../battleMedicine'
import { createStarterCaveGrid, evaluatePracticeArrayBonus, evaluateGameCave } from '../caveGrid'
import { makeHordeSetup } from '../towerFusion'
import {
  applyGuardianPreset,
  saveGuardianPreset,
  grantGuardianCopy,
  createStarGuardiansState,
  setActiveGuardians,
} from '../starGuardians/engine'
import type { GameState, SingularityId } from '../../types/game'
import { minutesToBreakthrough } from './forecast'
import { weaponReserve } from './reserve'

const game = (realmIndex: number, bestTowerWave: number): GameState => ({
  ...createGrandInitialState(1),
  realmIndex,
  bestTowerWave,
  towerPeakWave: bestTowerWave,
  spiritStones: 300000,
  unlockedSystems: ['meridian', 'combat', 'gear', 'market', 'alchemy', 'cave'],
})
function study(s: GameState, id: SingularityId, tier: number) {
  return { ...s, daoMastery: { exp: { ...s.daoMastery?.exp, [id]: xp[tier] }, naturalTier: { ...s.daoMastery?.naturalTier, [id]: tier } } }
}
describe('七道价值 · 同一关位的可执行选择', () => {
  it('49 阶逐档检验自然经验边界，试炼与练习不相加', () => {
    for (const dao of DAO_IDS)
      for (let tier = 1; tier <= DAO_LADDER[dao].maxTier; tier++) {
        const s = game(10, 600)
        const low = { ...s, daoMastery: { exp: { [dao]: xp[tier] - 1 }, naturalTier: { [dao]: daoExpToTier(xp[tier] - 1) } } }
        expect(effectiveDaoTier(low, dao)).toBe(tier - 1)
        expect(effectiveDaoTier({ ...study(s, dao, tier), daoTiers: { [dao]: tier } }, dao)).toBe(tier)
      }
  })
  it('剑道让三星主兵可以从 60 买至 78，既有余额与动作回执严格一致', () => {
    const s = game(3, 164),
      book = readLifetime(s)
    const w = book.items.find((x) => x.id === book.slots.weapon)!
    w.stars = 3
    w.enhance = 60
    const before = { ...s, ...projectLifetime(s, book) }
    const cmd = trainWeapon(w.id, 78)
    expect(applyGrowth(before, cmd).ok).toBe(false)
    const after = study(before, 'gear_soul', 3)
    expect(weaponReserve(after)).toBe(27)
    const old = serializeSave(after, 1)
    const view = readInvestment(after)!
    expect(serializeSave(after, 1)).toBe(old)
    const quote = view.choices.find((x) => x.to === 78)!
    if (!quote.ok) throw Error(quote.reason)
    const paid = applyGrowth(after, quote.command)
    if (!paid.ok) throw Error(paid.reason)
    expect(paid.receipt.cost.stones).toBe(quote.cost)
    expect(paid.patch.spiritStones).toBe(after.spiritStones - quote.cost)
    expect(applyGrowth({ ...after, spiritStones: quote.cost - 1 }, cmd).ok).toBe(false)
    expect(applyGrowth({ ...after, ...paid.patch }, cmd).ok).toBe(false)
    expect(quote.combat?.targetDpsGain).toBeGreaterThan(0)
    expect(quote.combatQuote.available).toBe(true)
    if (quote.combatQuote.available) expect(quote.combat?.reasons).toEqual(quote.combatQuote.reasons)
    const manualView = readInvestment({ ...after, towerInk: { ...after.towerInk, auto: false } })!
    const manualQuote = manualView.choices.find((x) => x.to === 78)!
    if (!manualQuote.ok) throw Error(manualQuote.reason)
    expect(manualQuote.combat).toBeNull()
    expect(manualQuote.combatQuote).toEqual({ available: false, reason: 'AUTO_ONLY' })
  })
  it('脉道在同一关位增加实际开局护盾', () => {
    const s = game(3, 164)
    const shield = (state: GameState) => makeHordeSetup(state, s.towerInk, 165).player.shield
    expect(shield(study(s, 'meridian_innate', 2))).toBeGreaterThan(shield(s))
  })
  it('阵道从空洞府到首个相生阵，破境等待不增加', () => {
    const s = game(2, 100)
    const t = { ...s, caveGrid: createStarterCaveGrid(5, 1) }
    expect(evaluatePracticeArrayBonus(t, evaluateGameCave(t))).toBeGreaterThan(
      evaluatePracticeArrayBonus(s, evaluateGameCave(s)),
    )
    expect(minutesToBreakthrough(t)).not.toBeNull()
    expect(minutesToBreakthrough(t)!).toBeLessThanOrEqual(minutesToBreakthrough(s)!)
  })
  it('丹道放开高品丹，临战可在复生与狂战中择一', () => {
    const s = { ...game(4, 200), pills: { battle_fury: 1, battle_life: 1 } }
    const t = study(s, 'alchemy_sage', 3)
    expect(canConsumePillTier(s, 'hidden_crimson_light')).toBe(false)
    expect(canConsumePillTier(t, 'hidden_crimson_light')).toBe(true)
    for (const id of ['battle_life', 'battle_fury']) {
      const slots = equipBattlePill(t, 0, id)!
      const paid = prepareBattleMedicine({ ...t, battlePillSlots: slots }, () => 0.9)
      expect(paid.spent).toEqual([id])
      expect(paid.pills[id]).toBe(0)
    }
  })
  it('星道可保存两人小队再切回，不消耗抽取或重复培养', () => {
    let sg = createStarGuardiansState()
    for (const id of ['bo_qing', 'wu_yong', 'long_gong'] as const) sg = grantGuardianCopy(sg, id).sg
    const s = { ...game(3, 164), starGuardians: sg }
    const a = { ...s, ...setActiveGuardians(s, ['bo_qing', 'wu_yong']) }
    const saved = { ...a, ...saveGuardianPreset(a, 0, '守势') }
    const b = { ...saved, ...setActiveGuardians(saved, ['long_gong', 'bo_qing']) }
    const restored = { ...b, ...applyGuardianPreset(b, 0) }
    expect(b.starGuardians!.activeSquad).not.toEqual(a.starGuardians!.activeSquad)
    expect(restored.starGuardians!.activeSquad).toEqual(a.starGuardians!.activeSquad)
    expect(restored.starGuardians!.owned).toEqual(sg.owned)
    expect(restored.immortalSeekTokens).toBe(s.immortalSeekTokens)
  })
  it('商道三阶让已开奇观的金丹修士买到观星台，付款一次即退出货池', () => {
    const s = study(game(4, 200), 'cave_world', 1)
    const t = study(s, 'market_tycoon', 3)
    const product = BAZAAR_PRODUCT_MAP['blueprint:celestial_observatory']
    expect(isBazaarProductEligible(product, s)).toBe(false)
    expect(isBazaarProductEligible(product, t)).toBe(true)
    const offer = {
      ...t,
      bazaar: { ...t.bazaar, slots: [makeBazaarSlot(product), ...t.bazaar.slots.slice(1)] },
    }
    const sold = { ...offer, ...buyBazaarSlot(offer, 0, 1) }
    expect(sold.spiritStones).toBeLessThan(t.spiritStones)
    expect(isBazaarProductEligible(product, sold)).toBe(false)
    expect(buyBazaarSlot(sold, 0, 1)).toBeNull()
  })
  it('宗道在元婴提前委派第三人，存档往返不增加岗位', () => {
    const s = game(5, 250)
    expect(assignClone(s, 2, 'travel')).toBeNull()
    const t = study(s, 'sect_court', 3)
    const clones = assignClone(t, 2, 'travel')!
    expect(clones.slots[2].job).toBe('travel')
    expect(cloneCapacity(t)).toBe(3)
    expect(assignClone(t, 3, 'travel')).toBeNull()
    const reload = parseSave(serializeSave({ ...t, clones }, 1), 1)!
    expect(reload.clones.slots[2].job).toBe('travel')
  })
})
