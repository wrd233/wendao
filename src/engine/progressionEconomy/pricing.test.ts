import { describe, expect, it } from 'vitest'
import { createGrandInitialState, parseSave, serializeSave } from '../saveEngine'
import { readFrontierRushView } from '../frontierRushEngine'
import { settleWorldBossBattlePatch } from '../worldBossMetaEngine'
import { grandIdleStonesPerMin } from '../../data/grandTower'
import { RUSH_PRICE } from '../../data/progressionEconomy/rush'
import { trainingPrice24 } from '../natalCraft/growth/training'
import type { GameState } from '../../types/game'

const raid = (s: GameState, barsBroken: number) =>
  settleWorldBossBattlePatch(
    s,
    {
      bossId: 'red_furnace_lord',
      mode: 'daily_raid',
      victory: barsBroken > 0,
      barsBroken,
      totalDamage: 12345,
      hordeKills: 0,
      shieldBreaks: 0,
      pillarsBroken: 0,
      starCoreBlasts: 0,
      durationSec: 90,
      usedManual: false,
    },
    1000,
  )

describe('14G1 · 首破与下一段收入', () => {
  it('每关价格为正整数，守住保留金，且同一档位不靠亏损攒次数', () => {
    for (let wave = 5; wave < 600; wave++) {
      const s = { ...createGrandInitialState(1), bestTowerWave: wave, towerPeakWave: wave }
      const price = readFrontierRushView(s)
      const rate = grandIdleStonesPerMin(wave)
      expect(price.stones).toBeGreaterThanOrEqual(Math.ceil(rate * RUSH_PRICE.floorMinutes))
      expect(price.stones).toBeLessThanOrEqual(Math.ceil(rate * RUSH_PRICE.ceilingMinutes))
      expect(price.marginal).toBeGreaterThan(0)
      expect(price.lead).toBeLessThanOrEqual(price.through)
      expect(Number.isSafeInteger(price.stones)).toBe(true)
    }
  })
  it('赤炉首次一档足以支付三星器魄，零档不发，重载扫尾不重发', () => {
    const s = { ...createGrandInitialState(1), realmIndex: 2, bestTowerWave: 100, towerPeakWave: 100 }
    expect(raid({ ...s, bestTowerWave: 99 }, 1)).toBeNull()
    const failed = { ...s, ...raid(s, 0) }
    expect(failed.relicEssence).toBe(s.relicEssence)
    const first = { ...s, ...raid(s, 1) }
    expect(first.relicEssence - s.relicEssence).toBe(trainingPrice24('star', 3).essence)
    const reload = parseSave(serializeSave(first, 1000), 1000)!
    expect(raid(reload, 1)!.relicEssence).toBe(first.relicEssence + 1)
    expect(raid(s, 30)!.relicEssence).toBe(s.relicEssence + 16)
    expect(raid({ ...s, relicEssence: 100 }, 1)!.relicEssence).toBe(100 + first.relicEssence)
  })
})
