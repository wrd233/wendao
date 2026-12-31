import { describe, it, expect } from 'vitest'
import { grandRealmSpec } from '../../data/grandTower'
import { createGrandInitialState, parseSave, serializeSave } from '../saveEngine'
import {
  buyWorldBossShopItemPatch,
  readWorldBossState,
  sweepWorldBossPatch,
  worldBossTicketCap,
  ticketPeriodMs,
} from '../worldBossMetaEngine'
import { diagnosePrimaryBottleneck } from '../bottleneckDiagnosis'
import { calculateOfflineProgress } from '../offlineEngine'
import { sealPlan } from './seals'
import { incomeLead, minutesToBreakthrough } from './forecast'
import { grandCultivationGoal } from '../tribulationEngine'
import type { GameState } from '../../types/game'

const now = Date.UTC(2026, 0, 5)
const spec = grandRealmSpec(2)
const state = (): GameState => ({
  ...createGrandInitialState(now),
  realmIndex: 3,
  minorSubStage: 3,
  realmSubStage: 2,
  bestTowerWave: 164,
  towerPeakWave: 164,
  qi: spec.Q,
  spirit: spec.spiritMin - 90,
  spiritStones: spec.spiritStones + 10000,
  unlockedSystems: ['gear', 'meridian', 'combat', 'cave'],
})
const withBoss = (): GameState => {
  const s = state()
  return {
    ...s,
    worldBoss: {
      ...readWorldBossState(s, now),
      tickets: 1,
      crystals: 24,
      records: {
        red_furnace_lord: {
          bestBarsBroken: 10,
          claimedBarMilestones: [1, 3, 5, 8],
          totalRaids: 2,
          lifeSlain: false,
          everSlain: false,
        },
      },
    },
  }
}
describe('同一个目标比较机会成本', () => {
  it('只差神识就先看冲关，缺少关位不给假时间', () => {
    const s = state()
    expect(diagnosePrimaryBottleneck(s, { blockedFloor: 165 })).toMatchObject({
      kind: 'breakthrough_wait',
      shortfall: 90,
      anchor: 'breakthrough',
    })
    const eta = minutesToBreakthrough(s)!
    expect(eta).toBeGreaterThan(0)
    const ready = (m: number) =>
      grandCultivationGoal({ ...s, ...calculateOfflineProgress(s, m * 60, () => 0.5, true).nextState }).ready
    expect(ready(eta - 1)).toBe(false)
    expect(ready(eta)).toBe(true)
    expect(minutesToBreakthrough({ ...s, bestTowerWave: 149 })).toBeNull()
    expect(minutesToBreakthrough({ ...s, spiritStones: s.spiritStones - 9000 })).toBe(eta)
    const delayed = minutesToBreakthrough({ ...s, spiritStones: 0 })!
    expect(delayed).toBeGreaterThan(eta)
    expect(minutesToBreakthrough({ ...s, spiritStones: 0 }, eta)).toBe(delayed)
    expect(minutesToBreakthrough(s, delayed)).toBe(eta)
    expect(incomeLead(s, 165, 0)).toBe(0)
    expect(incomeLead(s, 165, 60)).toBe(33908)
  })
  it('十连、定向和轮回信物按同一付费动作，扫荡估算逐次对回实际到账', () => {
    let s = withBoss()
    const old = serializeSave(s, now)
    const p = sealPlan(s, now)
    expect(p.reserve).toBe(24)
    expect(p.best).toBe(3)
    expect(p.trade(10)).toMatchObject({ gap: 10, after: { raids: 4 }, delay: 2160 })
    expect(serializeSave(s, now)).toBe(old)
    const seal = buyWorldBossShopItemPatch(s, 'rebirth_seal')!
    expect(sealPlan({ ...s, ...seal }, now)).toMatchObject({ shortfall: 0, missing: 2, reserve: 16 })
    const fragment = buyWorldBossShopItemPatch(s, 'fragment_bo_qing')
    expect(fragment).not.toBeNull()
    const cost = s.worldBoss!.crystals - fragment!.worldBoss!.crystals
    expect(sealPlan({ ...s, ...fragment }, now).shortfall).toBe(p.trade(cost)!.gap)
    const tokens = buyWorldBossShopItemPatch(s, 'star_tokens')!
    s = { ...s, ...tokens }
    expect(s.immortalSeekTokens).toBe(10)
    for (let i = 0; i < 4; i++) {
      const stamp = now + i * ticketPeriodMs(0)
      const old = s.worldBoss!.crystals
      const next = sweepWorldBossPatch(s, 'red_furnace_lord', stamp)!
      expect(next.worldBoss!.crystals - old).toBe(p.best)
      s = { ...s, ...next }
      expect(sweepWorldBossPatch(s, 'red_furnace_lord', stamp)).toBeNull()
    }
    expect(sealPlan(s, now + 3 * ticketPeriodMs(0)).shortfall).toBe(0)
  })
  it('跨日保留余时，满票不囤后续时间；塞满时空过的补令不能补发', () => {
    const s = withBoss(),
      period = ticketPeriodMs(0)
    const w = readWorldBossState(s, now + period * 10)
    expect(w.tickets).toBe(worldBossTicketCap(s))
    const paid = sweepWorldBossPatch({ ...s, worldBoss: w }, 'red_furnace_lord', w.lastTicketAt)!
    const reload = parseSave(serializeSave({ ...s, ...paid }, w.lastTicketAt), w.lastTicketAt)!
    expect(readWorldBossState(reload, w.lastTicketAt + period - 1).tickets).toBe(w.tickets - 1)
    expect(readWorldBossState(reload, w.lastTicketAt + period).tickets).toBe(w.tickets)
  })
})
