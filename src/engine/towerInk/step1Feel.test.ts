import { describe, expect, it } from 'vitest'
import { createInitialState } from '../saveEngine'
import { makeHordeSetup, type TowerPlan } from '../towerFusion'
import { ARENA_LIMIT, createArena, inkResult, runInkDuel, stepArena } from './index'
import { distance, inLane } from './geometry'
import { nextMove, playForm } from './forms'
import { waveCleared } from './tide'

const initial = createInitialState(17)
const setup = (floor: number, form: TowerPlan['form'] = 'sword', auto = true) =>
  makeHordeSetup(initial, { form, stance: 'A', auto }, floor)

describe('潮涌首段与后续大潮', () => {
  it('按位次分波，整队与逐只万分位血量均守恒', () => {
    for (let floor = 1; floor <= 1000; floor++) {
      const s = createArena(setup(floor))
      const place = (floor - 1) % 5
      const count =
        floor % 5 === 0 ? 1 : floor <= 4 ? 6 + place * 2 : floor <= 20 ? 14 + place * 2 : 24 + place * 4
      expect(s.enemies.map((e) => e.id)).toEqual(Array.from({ length: count }, (_, i) => i + 1))
      expect(s.enemies.reduce((n, e) => n + e.hp, 0)).toBe(s.setup.enemy.hp)
      expect(new Set(s.enemies.map((e) => e.wave)).size).toBe(s.flow.waves)
      if (count === 1) continue
      if (floor <= 4) {
        const roles = ['追追追', '追追挡追', '追追挡射追', '追追挡射'][place]
        expect(s.enemies.map((e) => e.role).join('')).toBe(roles.repeat(s.flow.waves))
      } else expect(new Set(s.enemies.map((e) => e.role)).size).toBe(3)
      const weight = { 追: 4, 挡: 7, 射: 3, 王: 1 }
      const quantum = Math.floor(
        (s.setup.enemy.hp * 10000) / s.enemies.reduce((n, e) => n + weight[e.role], 0),
      )
      // At high tower values one floating-point ULP can exceed a ten-thousandth.
      if (s.setup.enemy.hp < 1e9)
        for (const e of s.enemies.slice(1)) {
          expect(Math.round(e.hp * 10000)).toBe(weight[e.role] * quantum)
        }
    }
  })

  it('残敌阻止拉波，清空后所有未入场时钟一起提前', () => {
    const s = createArena(setup(4, 'sword', false))
    const future = s.enemies.slice(4).map((e) => ({ ...e }))
    for (const e of s.enemies.slice(1, 4)) e.hp = 0
    stepArena(s, 10)
    expect(s.enemies.slice(4)).toEqual(future)
    s.enemies[0].hp = 0
    expect(waveCleared(s)).toBe(false)
    const shift = future[0].spawnTick - 16
    expect(s.enemies.slice(4)).toEqual(
      future.map((e) => ({
        ...e,
        spawnTick: e.spawnTick - shift,
        nextCast: e.nextCast - shift,
      })),
    )
    expect(s.enemies[8].spawnTick).toBeGreaterThan(16)
  })

  it.each([1, 2, 3, 4, 6, 14, 16, 21, 24])('第 %i 层贴脸、步幅、三圈及预警预算', (floor) => {
    const config = setup(floor, 'sword', false)
    config.enemy.hp = 120000
    config.player.hp = 1000000
    const s = createArena(config)
    const shieldGaps: number[] = []
    const rings: number[][] = [[], [], []]
    let peak = 0,
      close = 0,
      stride = 0
    for (let t = 0; t < 960; t++) {
      const before = s.enemies.map((e) => ({ ...e }))
      stepArena(s)
      peak = Math.max(peak, s.hazards.length)
      let wolves = 0,
        n = 0
      for (const e of s.enemies) {
        if (!e.hp || e.spawnTick > s.tick) continue
        stride = Math.max(stride, distance(e, before[e.id - 1]))
        if (t >= 360 && e.role === '挡' && floor >= 21) {
          const peers = s.enemies.filter(
            (other) => other !== e && other.role === '挡' && other.hp && other.spawnTick <= s.tick,
          )
          if (peers.length) shieldGaps.push(Math.min(...peers.map((other) => distance(e, other))))
        }
        const d = distance(e, s.player)
        if (e.role === '追' && d < 1.6) n++
        if (t >= 360 && (e.role !== '追' || ++wolves <= 2)) rings['追挡射'.indexOf(e.role)].push(d)
      }
      close = Math.max(close, n)
    }
    expect(peak).toBe(floor <= 3 ? 1 : floor <= 15 ? 2 : 3)
    expect(stride).toBeLessThan(0.1)
    expect(close).toBeLessThanOrEqual(2)
    if (floor >= 21)
      expect(shieldGaps.sort((a, b) => a - b)[shieldGaps.length >> 1]).toBeGreaterThanOrEqual(0.95)
    if (floor === 4 || floor === 21) {
      const [inner, shield, ranged] = rings.map((r) => r.sort((a, b) => a - b)[r.length >> 1])
      expect(inner).toBeCloseTo(1.2, 1)
      expect(shield).toBeCloseTo(2.35, 1)
      expect(ranged).toBeCloseTo(4.3, 1)
    }
  })

  it('同一小周天从炼气圆满到筑基初期，第 4 层御剑用时至少缩短两成', () => {
    const unlockedMeridians = [
      'dantian',
      'qi_1',
      'qi_2',
      'sword_1',
      'sword_2',
      'spirit_1',
      'spirit_2',
      'small_cycle',
    ]
    const [before, after] = [1, 2].map((realmIndex) =>
      runInkDuel(
        makeHordeSetup(
          { ...initial, realmIndex, unlockedMeridians },
          { form: 'sword', stance: 'A', auto: true },
          4,
        ),
      ),
    )
    expect(before.won && after.won).toBe(true)
    expect(after.ticks).toBeLessThanOrEqual(0.8 * before.ticks)
  })

  it('五兵形八档相邻配对，强化不转败，御剑首层不再倒退一秒', () => {
    let slow = 0
    for (const form of ['sword', 'blade', 'thunder', 'gu', 'star'] as const)
      for (const floor of [1, 2, 3, 4]) {
        const base = setup(floor, form)
        const times = [1, 1.25, 1.5, 2, 3, 5, 10, 30].map((mult) => {
          const result = runInkDuel({
            ...base,
            player: { ...base.player, attack: base.player.attack * mult },
          })
          expect(result.won).toBe(true)
          return result.ticks
        })
        if (form === 'sword' && floor === 1) expect(times[3]).toBeLessThanOrEqual(times[2])
        if (floor === 4) expect(times[4]).toBeLessThanOrEqual(0.8 * times[0])
        slow += times.filter((t, i) => i && t > times[i - 1] + 12).length
      }
    expect(slow / 140).toBeLessThanOrEqual(0.05)
  })

  it('回剑只救托管空线，手动、已消费的瞄准、原线命中均不转向', () => {
    for (const mode of ['auto', 'manual', 'aim', 'hit']) {
      const s = createArena(setup(1, 'sword', mode !== 'manual'))
      s.nextPart = 1
      s.sword = { from: { x: 0, y: 0 }, tip: { x: 8, y: 0 } }
      s.enemies.length = 1
      const e = s.enemies[0]
      e.x = 3
      e.y = mode === 'hit' ? 0.4 : 2
      if (mode === 'aim') s.player.aim = { x: 0, y: 0 }
      const { at } = nextMove(s)
      s.tick = at - 30
      playForm(s)
      expect(s.player.aim).toBeUndefined()
      expect(s.effects[0].to).toEqual({ x: 0, y: 0 })
      s.tick = at
      playForm(s)
      const path = s.effects.find((f) => f.kind === '回' && !f.windup)!
      expect(path.to.y !== 0).toBe(mode === 'auto')
      expect(inLane(e, path.from, path.to, 0.65)).toBe(mode === 'auto' || mode === 'hit')
      expect(e.hp < e.maxHp).toBe(mode === 'auto' || mode === 'hit')
    }
  })

  it('逐刻、整局及无头日志相同，逐珠入账，四层满势进王关', () => {
    let carry = { carryMomentum: 0, carryCharge: 0 }
    for (let floor = 1; floor <= 4; floor++) {
      const config = { ...setup(floor), ...carry }
      const s = createArena(config)
      while (s.status === 'running') {
        stepArena(s)
        expect(s.flow.picked + s.flow.beads.length).toBe(s.flow.kills)
      }
      const log = JSON.stringify(s.log)
      expect(JSON.stringify(stepArena(createArena(config), ARENA_LIMIT).log)).toBe(log)
      expect(runInkDuel(config, [], (replay) => expect(JSON.stringify(replay.log)).toBe(log))).toEqual(
        inkResult(s),
      )
      expect(s.flow.picked).toBe(s.enemies.length)
      expect(s.flow.momentum).toBe(25 * floor)
      carry = { carryMomentum: s.flow.momentum, carryCharge: s.player.charge }
    }
    expect(createArena({ ...setup(5), ...carry }).flow.momentum).toBe(100)
  })
})
