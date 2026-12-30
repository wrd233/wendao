import { describe, it, expect } from 'vitest'
import { REINCARNATION_GATE_SPECS } from '../../data/playerLoopContract'
import { createInitialState } from '../saveEngine'
import { makeHordeSetup } from '../towerFusion'
import { createArena } from './index'
import { impact } from './exchange'
import { mortalBarrier } from './mortalBarrier'

describe('凡胎界壁', () => {
  it.each(REINCARNATION_GATE_SPECS)('$title：本世斩杀与永久刻碑独立', gate => {
    const s = createInitialState(1)
    const stage = gate.barrierStartStage
    s.reincarnationCount = gate.rebirthNumber - 1
    delete s.grandTowerScale
    expect(mortalBarrier(s, stage).active).toBe(false)
    s.grandTowerScale = 600
    expect(mortalBarrier(s, stage - 1).barrierDamageTakenMult).toBe(1)
    expect(mortalBarrier(s, stage)).toMatchObject({ active: true, barrierDamageTakenMult: .18 })
    expect(mortalBarrier(s, stage).hint).toContain('18%')
    const record = { bestBarsBroken: 30, claimedBarMilestones: [], totalRaids: 3, everSlain: true, lifeSlain: false }
    s.worldBoss = { tickets: 0, crystals: 0, lastTicketAt: 0, lifeRebirthSeals: 0,
      records: { [gate.requiredWorldBossId]: record } }
    expect(mortalBarrier(s, stage + 1).active).toBe(true)
    record.lifeSlain = true
    expect(mortalBarrier(s, stage + 1).barrierDamageTakenMult).toBe(1)
    record.lifeSlain = false
    s.reincarnationCount++
    expect(mortalBarrier(s, stage).active).toBe(gate.rebirthNumber === 4)
  })

  it.each([[4, 18], [0, 6.48]])('境界 %i：界壁与道压对直接命中各折算一次，派生伤害不重复折算', (realm, expected) => {
    const s = createInitialState(1)
    s.grandTowerScale = 600
    s.realmIndex = realm
    s.daoTiers = {}
    const a = createArena(makeHordeSetup(s, s.towerInk, 201))
    const e = a.enemies[0]
    const first = impact(a, e, '试剑', 100, 0, { absolute: 100, trueDamage: true })!
    expect(first.actual).toBe(expected)
    expect(impact(a, e, '回响', 100, 0, { absolute: first.actual / 2, settled: true, derived: true })!.actual).toBe(expected / 2)
  })

  it('取实证与自然阶位之高，多道可合力破界', () => {
    const s = createInitialState(1)
    s.grandTowerScale = 600
    s.realmIndex = 8
    const curve = [4, 5, 6, 7].map(tier => {
      s.daoMastery = { exp: { gear_soul: [4800, 13500, 36000, 90000][tier - 4] }, naturalTier: { gear_soul: tier } }
      return mortalBarrier(s, 201).barrierDamageTakenMult
    })
    expect(curve[0]).toBe(.18)
    expect(curve[1]).toBeGreaterThan(curve[0])
    expect(curve[2]).toBeGreaterThan(curve[1])
    expect(curve[3]).toBe(1)
    s.daoTiers.gear_soul = 6
    s.daoMastery = { exp: { gear_soul: 13500, talent_sovereign: 36000 }, naturalTier: { gear_soul: 5, talent_sovereign: 6 } }
    expect(mortalBarrier(s, 201).active).toBe(false)
  })
})
