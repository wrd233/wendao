import { describe, expect, it } from 'vitest'
import { toGrandStageRef } from '../../data/grandTowerContract'
import { grandEnemy } from '../domainBudget'
import { createInitialState } from '../saveEngine'
import { makeHordeSetup, type InkSetup } from '../towerFusion'
import { createStarGuardiansState, grantGuardianCopy } from '../starGuardians/engine'
import { createArena, stepArena, nextMove, queueInput, runInkDuel } from './index'
import { advanceChainStage, chainSnapshot, setChainMomentum } from './chainPush'
import { distance } from './geometry'
import { gainCharge, strike } from './exchange'

function stage(floor: number): InkSetup {
  const grandStage = toGrandStageRef(floor)
  return { floor, grandStage, form: 'sword', stance: 'A', auto: true, fingerprint: 'chain',
    player: { hp: 1000, attack: 10, defense: 0, crit: 0, critDamage: 1.5, speed: 3, dodge: 0,
      lifesteal: 0, shield: 0, regen: 0, cdr: 0 },
    enemy: grandEnemy(grandStage), pills: [], sect: 0, momentum: 0, revive: 0, focus: false, ultimate: 1.5 }
}

function clear(a: ReturnType<typeof createArena>) {
  for (let wave = 1; wave <= a.flow.waves; wave++) {
    if (wave > 1) stepArena(a, 84)
    for (const e of a.enemies) strike(a, e, { kind: '清场', poise: 0, percent: 100, absolute: 1e24 })
    stepArena(a)
  }
  expect(a.status).toBe('win')
}

describe('同画布推进', () => {
  it('真身过门，调息、自由移动、残珠与星念在 84 帧内吸收，安全落怪', () => {
    const a = createArena(stage(1))
    const p = a.player
    expect(() => advanceChainStage(a, stage(2))).toThrow()
    clear(a)
    expect(() => advanceChainStage(a, stage(3))).toThrow()
    p.hp = 150
    p.shield = 55
    p.x = 13
    p.y = 8
    p.charge = p.charge12 = 0
    p.ready.art = 900
    a.pickups = [{ x: -12, y: -6, id: 5, until: 22, kind: 'star_orb', color: '', power: 1 }]
    expect(advanceChainStage(a, stage(2))).toBe(a)
    expect(p.hp).toBe(270)
    expect(a.chainTransition).toMatchObject({ fromStage: 1, toStage: 2, remainingTicks: 84 })
    expect(a.player).toBe(p)
    expect(p.shield).toBe(55)
    expect(a.chainMomentum.stacks).toBe(1)
    expect(() => advanceChainStage(a, stage(3))).toThrow()
    queueInput(a, { type: 'move', x: 1, y: 0 })
    stepArena(a, 83)
    expect(p.x).toBeGreaterThan(15)
    expect(a.enemies.every(e => !e.hp)).toBe(true)
    expect(a.chainTransition?.remainingTicks).toBe(1)
    stepArena(a)
    expect(a.tick).toBe(170)
    expect(a.chainTransition).toBeUndefined()
    expect(a.pickups).toHaveLength(0)
    expect(p.charge).toBeGreaterThan(40)
    expect(p.ready.art).toBe(900)
    expect(a.enemies).toHaveLength(14)
    for (const e of a.enemies) {
      expect(e.spawnTick).toBe(a.tick + (e.wave === 1 ? 0 : 350))
      expect(distance(p, e)).toBeGreaterThanOrEqual(4)
    }
    const snapshot = chainSnapshot(a)
    expect(snapshot.summary).toMatchObject({ clears: 1, lastCleared: 1, kills: 25 })
    snapshot.momentum.stacks = 0
    expect(a.chainMomentum.stacks).toBe(1)
    expect(a.status).toBe('running')
  })
  it('通关头目回 25%，不刷新护道、盾、怒气或大招', () => {
    const state = createInitialState(12)
    state.realmIndex = 10
    const sg = grantGuardianCopy(createStarGuardiansState(), 'long_gong').sg
    sg.activeSquad = ['long_gong']
    state.starGuardians = sg
    const { starSquad } = makeHordeSetup(state, { form: 'sword', stance: 'A', auto: true }, 5)
    const a = createArena({ ...stage(5), starSquad, wideArena: true })
    const guard = a.guardians![0]
    guard.energy = 49
    guard.hp /= 2
    clear(a)
    const hp = guard.hp
    const energy = guard.energy
    a.player.hp = 200
    a.blueShield = 15
    a.player.charge12 = 12
    a.player.charge = 1
    advanceChainStage(a, { ...stage(6), starSquad, wideArena: true, focus: true },
      { intrusion: { kind: 'corrupted_general', seed: 21 } })
    stepArena(a, 84)
    expect(a.player.hp).toBe(450)
    expect(a.player.charge).toBeLessThan(10)
    expect(a.blueShield).toBe(15)
    expect(a.guardians![0]).toBe(guard)
    expect(guard).toMatchObject({ hp, energy })
    expect(a.enemies.at(-1)?.intrusion).toBe('corrupted_general')
    expect(a.chainRun?.bosses).toBe(1)
  })
  it('连过 13 关封顶，重新进塔清零，出招相位保持连续', () => {
    const a = createArena(stage(1))
    for (let i = 2; i <= 14; i++) {
      clear(a)
      const left = nextMove(a).at - a.tick
      advanceChainStage(a, stage(i))
      stepArena(a, 84)
      expect(nextMove(a).at - a.tick).toBeGreaterThanOrEqual(1)
      expect(nextMove(a).at - a.tick).toBeLessThanOrEqual(left + 1)
    }
    expect(a.chainMomentum.stacks).toBe(12)
    expect(a.config.frequency).toBe(218)
    expect(a.config.attack).toBe(15)
    expect(a.config.magicPower).toBe(22.5)
    expect(chainSnapshot(a).summary.clears).toBe(13)
    expect(createArena(stage(14)).chainMomentum.stacks).toBe(0)
  })
  it('仅正回能享受 15%，只增加手操步幅，高速不再凝击', () => {
    const a = createArena(stage(2))
    stepArena(a, 4)
    const prev = nextMove(a).at
    setChainMomentum(a, 12)
    expect(nextMove(a).at - a.tick).toBe(Math.round((prev - a.tick) * 200 / 218))
    const initial = a.player.charge
    gainCharge(a, 10)
    expect(a.player.charge).toBeCloseTo(initial + 11.5)
    gainCharge(a, -10)
    expect(a.player.charge).toBeCloseTo(initial + 1.5)
    gainCharge(a, 100)
    expect(a.player.charge12).toBe(1200)
    for (const auto of [false, true]) {
      const strides = [0, 12].map(chainStacks => {
        const b = createArena({ ...stage(2), auto, chainStacks })
        if (!auto) queueInput(b, { type: 'move', x: 1, y: 0 })
        stepArena(b)
        return Math.hypot(b.player.x, b.player.y)
      })
      expect(strides[0]).toBeGreaterThan(0)
      expect(strides[1] / strides[0]).toBeCloseTo(auto ? 1 : 1.18)
    }
  })
  it('托管斩岳在接敌以前保留挥砍，真实过关续战可复演', () => {
    const setup = { ...stage(5), form: 'blade' as const }
    const a = createArena(setup)
    stepArena(a, 40)
    expect(a.nextPart).toBe(0)
    stepArena(a, 480)
    expect(a.log.some(h => h.kind === '劈' && h.actual > 0)).toBe(true)
    expect(a.log.some(h => h.description.includes('落空'))).toBe(false)
    const opener = stage(1)
    opener.player.attack = 10000
    const b = stepArena(createArena(opener), 3600)
    expect(b.status).toBe('win')
    expect(runInkDuel(opener).ticks).toBe(b.tick)
    const next = stage(2)
    next.player.attack = opener.player.attack
    advanceChainStage(b, next)
    stepArena(b, 3700)
    expect(b.status).toBe('win')
    expect(chainSnapshot(b).summary.clears).toBe(2)
  })
})
