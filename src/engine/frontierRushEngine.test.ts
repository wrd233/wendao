import { describe, expect, it } from 'vitest'
import { grandCultivationBarView } from '../data/grandTower'
import { createGrandInitialState, parseSave, serializeSave } from './saveEngine'
import { frontierRushPatch as buy, readFrontierRushView as view } from './frontierRushEngine'
import { evaluateRealmSuppression as pressure } from './realmSuppression'
import { calculateOfflineProgress } from './offlineEngine'
import { createStarGuardiansState, grantGuardianCopy } from './starGuardians/engine'
import { makeHordeSetup, makeWorldBossSetup } from './towerFusion'
import { createArena, stepArena, inkResult } from './towerInk'
import { grandTowerWorldLimit } from './towerAutoEngine'
import type { GameState } from '../types/game'

function resting(sec = 28800) {
  const starGuardians = grantGuardianCopy(createStarGuardiansState(), 'bo_qing').sg
  starGuardians.activeSquad = ['bo_qing']
  const s: GameState = {
    ...createGrandInitialState(1),
    bestTowerWave: 64,
    towerPeakWave: 64,
    starGuardians,
    realmIndex: 1,
    minorSubStage: 3,
    realmSubStage: 2,
  }
  return { ...s, ...calculateOfflineProgress(s, sec).nextState }
}
const reload = (s: GameState) => parseSave(serializeSave(s, 1), 1)

describe('蓄势只给下一道越境新关', () => {
  it('八小时才可买，保留灵气与破境灵石，支付一次且不改变原档', () => {
    const before = resting(28799)
    expect(view(before).periodsLeft).toBe(1)
    expect(buy(before)).toBeNull()
    const s = resting()
    const v = view(s)
    expect(v.ready).toBe(true)
    const target = grandCultivationBarView(s).target
    expect(buy({ ...s, qi: target + v.qi - 1 })).toBeNull()
    expect(buy({ ...s, spiritStones: v.stones + v.reserve - 1 })).toBeNull()
    const exact = { ...s, spiritStones: v.stones + v.reserve, qi: target + v.qi }
    const t = { ...exact, ...buy(exact) }
    expect(t).toMatchObject({ qi: target, spiritStones: v.reserve, bestTowerWave: 64 })
    expect(exact.idleClock?.frontierRush).toBeUndefined()
    expect(view(t)).toMatchObject({ remaining: 11, periodsLeft: 4, ready: false })
    expect(buy(t)).toBeNull()
  })
  it('同境、越两境、无护道人或已到 600 不消耗，世界边界不松动', () => {
    const s = resting()
    for (const state of [
      { ...s, bestTowerWave: 49 },
      { ...s, bestTowerWave: 150 },
      { ...s, starGuardians: undefined },
      { ...s, realmIndex: 0 },
      { ...s, bestTowerWave: 600 },
      { ...s, grandTowerScale: undefined },
    ]) {
      expect(buy(state)).toBeNull()
    }
    expect(grandTowerWorldLimit({ ...s, ...buy(s) })).toBe(65)
  })
  it('无滚存，不因失败、重载而丢失，通关 11 关后过期', () => {
    const s = resting(86400)
    const t = reload({ ...s, ...buy(s) })!
    expect(t.idleClock?.frontierRush).toEqual({ serial: 12, through: 75 })
    expect(view(t).periodsLeft).toBe(4)
    const a = stepArena(createArena(makeHordeSetup(t, t.towerInk, 65)), 14400)
    expect(inkResult(a)).toMatchObject({
      won: false,
      suppression: { kind: 'cross_one', damageDealtMult: 1, damageTakenMult: 1 },
    })
    expect(view(t).remaining).toBe(11)
    const next = { ...t, bestTowerWave: 74, towerPeakWave: 74 }
    expect(pressure(next, 75).damageDealtMult).toBe(1)
    expect(pressure({ ...next, bestTowerWave: 75 }, 76).damageDealtMult).toBe(0.74)
    const recharged = { ...t, ...calculateOfflineProgress(t, 28800).nextState }
    expect(buy(recharged)).toBeNull()
    expect(buy({ ...recharged, bestTowerWave: 75 })).not.toBeNull()
  })
  it('只免一重差额，不叠长生录、不借旧关、不作用于世界首领或两重道压', () => {
    const s = resting()
    const t = { ...s, ...buy(s) }
    const book = { ...t, reincarnationArtifacts: { owned: { eternal_chronicle: 5 }, pendingChoices: [] } }
    expect(pressure(book, 65)).toMatchObject({
      damageDealtMult: 1,
      damageTakenMult: 1,
      detailText: expect.stringContaining('蓄势'),
    })
    expect(pressure(book, 64).damageDealtMult).toBeCloseTo(0.87)
    expect(pressure({ ...t, starGuardians: undefined }, 65).damageDealtMult).toBe(0.74)
    expect(pressure(t, 66).damageDealtMult).toBe(0.74)
    expect(pressure(t, 165)).toMatchObject({ damageDealtMult: 0.36, damageTakenMult: 1.85 })
    const boss = (state: GameState) => makeWorldBossSetup(state, 'red_furnace_lord', 'daily_raid').player.attack
    expect(boss(t)).toBe(boss({ ...t, idleClock: s.idleClock }))
  })
  it('伪造的未付款区间、超额进度、缺失时钟拒读', () => {
    const s = resting()
    const t = { ...s, ...buy(s) }
    for (const bad of [{ serial: 0 }, { serial: 5 }, { through: 76 }, { through: -1 }]) {
      const invalid = structuredClone(t)
      Object.assign(invalid.idleClock!.frontierRush!, bad)
      expect(reload(invalid)).toBeNull()
    }
    delete t.idleClock!.cofferEvolution
    expect(reload(t)).toBeNull()
  })
})
