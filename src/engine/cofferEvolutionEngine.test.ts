import { describe, expect, it } from 'vitest'
import { COFFER_PERIOD_SEC as period } from '../data/balance'
import { createGrandInitialState, createInitialState, parseSave, serializeSave } from './saveEngine'
import {
  claimCofferStarterPatch as claim,
  cofferEvolutionPatch as roll,
  readCofferEvolutionView as view,
} from './cofferEvolutionEngine'
import { advanceIdleProduction, calculateOfflineProgress } from './offlineEngine'
import { claimFirstStarCallGiftPatch } from './starGuardians/engine'
import { gateCofferLoot, convertBlockedLootToStones } from './resourceDisclosure'
import { readLifetime } from './natalCraft/lifetime/core'
import { applyGrowth } from './natalCraft/growth'
import { resetMortalLife } from './prestigeEngine'
import type { GameState } from '../types/game'

const at = (bestTowerWave: number, realmIndex = 0): GameState => ({
  ...createGrandInitialState(125),
  realmIndex,
  bestTowerWave,
  towerPeakWave: bestTowerWave,
})
const reload = (s: GameState) => parseSave(serializeSave(s, 125), 125)
const advance = (s: GameState, sec: number) => ({ ...s, ...roll(s, sec) })

describe('聚宝盆按当世有效时间保底', () => {
  it('V22 未启用大塔或未开盆时不计时，可选进度缺省时仍能续玩', () => {
    for (const s of [at(4), { ...createInitialState(1), bestTowerWave: 100 }]) {
      expect(view(s).tier).toBe(0)
      expect(roll(s, period)).toEqual({})
      expect(claim(s)).toBeNull()
    }
    const s = reload(at(5))!
    expect(s.schemaVersion).toBe(22)
    expect(s.idleClock?.cofferEvolution).toBeUndefined()
    expect(view(advance(s, 1)).remainingSec).toBe(period - 1)
    for (const sec of [0, -1, NaN, Infinity]) expect(roll(s, sec)).toEqual({})
  })
  it('四阶临界点只随当世首破走，越档不重掷也不清空尾数', () => {
    const s = advance(at(5), period - 0.05)
    for (const [i, wave] of [5, 28, 78, 163].entries()) {
      expect(view({ ...s, bestTowerWave: wave - 1, towerPeakWave: 600 }).tier).toBe(i)
      const post = advance({ ...s, bestTowerWave: wave, towerPeakWave: 600 }, 0.05)
      expect(view(post)).toMatchObject({ tier: i + 1, serial: 1, remainingSec: period })
    }
    expect(view(at(600)).nextStage).toBeUndefined()
  })
  it('拆段、跨保存、小数边界都不重复出货，余量与序号越界拒读', () => {
    const s = at(165, 4)
    const prev = reload(advance(s, period - 0.05))!
    expect(view(prev).serial).toBe(0)
    expect(advance(advance(prev, 0.05), 3 * period)).toMatchObject(roll(s, 4 * period))
    for (const bad of [{ carrySec: period }, { carrySec: -1 }, { serial: 1.5 }, { starterStage: 78 }]) {
      const invalid = structuredClone(prev)
      Object.assign(invalid.idleClock!.cofferEvolution!, bad)
      expect(reload(invalid)).toBeNull()
    }
    expect(view(resetMortalLife(prev, createGrandInitialState(126, prev), null, 0))).toMatchObject({
      tier: 0,
      serial: 0,
      remainingSec: period,
    })
  })
  it('未领首礼的令、未开炉的魄和未开放的洗练石各自折现', () => {
    const s = at(10, 1)
    const locked = gateCofferLoot(s, { token: 2, essence: 3, reforge: 4 })
    expect(locked).toMatchObject({
      token: 0,
      essence: 0,
      reforge: 0,
      stones:
        convertBlockedLootToStones('token', 2, 1) +
        convertBlockedLootToStones('essence', 3, 1) +
        convertBlockedLootToStones('reforge', 4, 1),
    })
    const opened = { ...s, ...claimFirstStarCallGiftPatch(s) }
    expect(view(opened).guaranteed?.token).toBe(2)
    expect(advance(opened, 4 * period).immortalSeekTokens).toBeGreaterThanOrEqual(opened.immortalSeekTokens + 8)
    expect(calculateOfflineProgress(opened, 4 * period).summary.immortalSeekTokensGained).toBeGreaterThanOrEqual(
      10,
    )
    expect(gateCofferLoot(at(164, 3), { token: 0, reforge: 1 }).reforge).toBe(0)
    expect(gateCofferLoot(at(165, 3), { token: 0, reforge: 1 }).reforge).toBe(1)
  })
  it('十六个种子都满足八小时最低产量，额外掉落实含三种材料', () => {
    const s = at(165, 4)
    const results = Array.from({ length: 16 }, (_, seed) =>
      advance({ ...s, idleClock: { ...s.idleClock!, seed } }, 4 * period),
    )
    for (const r of results) expect(r.immortalSeekTokens - s.immortalSeekTokens).toBeGreaterThanOrEqual(8)
    expect(results.some((r) => r.immortalSeekTokens > s.immortalSeekTokens + 8)).toBe(true)
    expect(results.some((r) => r.reforgeStones > s.reforgeStones)).toBe(true)
    expect(results.some((r) => r.relicEssence > s.relicEssence)).toBe(true)
  })
  it('在线、离线走同一个时钟，超额时长不增加保底，战报按实际入账', () => {
    const s = at(78, 2)
    Object.assign(s, claimFirstStarCallGiftPatch(s))
    const online = advanceIdleProduction(s, 4 * period, true)
    const { nextState, summary } = calculateOfflineProgress(s, 4 * period)
    expect(online.idleClock?.cofferEvolution).toEqual(nextState.idleClock?.cofferEvolution)
    expect(online.idleClock?.cofferEvolution?.serial).toBe(4)
    expect(summary.immortalSeekTokensGained).toBeGreaterThanOrEqual(8)
    expect(summary.relicEssenceGained).toBe(nextState.relicEssence! - s.relicEssence)
    expect(summary.spiritStonesGained).toBe(nextState.spiritStones! - s.spiritStones)
    const long = calculateOfflineProgress(s, 48 * 3600)
    expect(long.summary.overflowSec).toBeGreaterThan(0)
    expect(long.nextState.idleClock?.cofferEvolution?.serial).toBe(Math.floor(long.summary.effectiveSec / period))
  })
  it('首次备料能实升二星，迟领可合并两份，已领记录跨读档', () => {
    expect(claim(at(64, 2))).toBeNull()
    const s = at(65, 2)
    s.spiritStones = 24
    const first = { ...s, ...claim(s) }
    expect(first.relicEssence - s.relicEssence).toBe(6)
    const star = applyGrowth(first, { kind: 'star', objectId: readLifetime(first).slots.weapon! })
    expect(star.ok).toBe(true)
    if (star.ok) expect(star.receipt.cost).toMatchObject({ stones: 24, essence: 6 })
    const next = reload(first)!
    expect(claim(next)).toBeNull()
    const later = at(165, 4)
    const separate = claim({ ...later, idleClock: next.idleClock })
    expect(separate).toMatchObject({ reforgeStones: later.reforgeStones + 1, relicEssence: later.relicEssence })
    const both = { ...later, ...claim(later) }
    expect(both).toMatchObject({ reforgeStones: later.reforgeStones + 1, relicEssence: later.relicEssence + 6 })
    expect(claim(reload(both)!)).toBeNull()
    const funded = { ...both, spirit: 100000, spiritStones: 1000000 }
    const wash = applyGrowth(funded, { kind: 'wash', boosted: true, objectId: readLifetime(funded).slots.weapon! })
    expect(wash).toMatchObject({ ok: true, receipt: { cost: { reforgeStones: 1 } } })
  })
})
