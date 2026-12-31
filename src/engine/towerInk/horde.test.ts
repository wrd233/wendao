import { describe, expect, it } from 'vitest'
import { fallen, gather } from './tide'
import { createInitialState } from '../saveEngine'
import { collectRelics } from '../equipmentCollection'
import { equipmentPatch } from '../gearSetEngine'
import { makeHordeSetup, makeInkSetup, type InkSetup } from '../towerFusion'
import {
  ARENA_LIMIT, createArena, inkResult, queueInput, runInkDuel, stepArena,
  type ArenaState, type RecordedInput,
} from './index'

const blank = { split: 0, storm: 0, venom: 0, bell: 0, orbit: 0, reflux: 0 } as const
type Load = Partial<Record<keyof typeof blank, 0 | 1 | 2>>
function scene(floor = 1, load: Load = {}, form: InkSetup['form'] = 'blade'): InkSetup {
  return {
    ...makeInkSetup(createInitialState(812), { form, stance: 'A', auto: true }, floor),
    mechanisms: { ...blank, ...load },
  }
}

const damage = (s: ArenaState, kind: string) => s.log.filter(h => h.kind === kind && h.actual > 0)
function durable(floor: number, load: Load): InkSetup {
  const setup = scene(floor, load, 'sword')
  setup.player = { ...setup.player, attack: 100, crit: 1, speed: 1, hp: 3000, shield: 0 }
  setup.enemy = { ...setup.enemy, hp: 120000, attack: 40 }
  setup.auto = false
  return setup
}

describe('分潮和一道王关', () => {
  it.each([[1, 6, 3, 2], [2, 8, 4, 2], [3, 10, 5, 2], [4, 12, 4, 3]])('第 %i 层的总血只拆一次，未入场者不能受击', (floor, count, opening, waves) => {
    const setup = scene(floor)
    const s = createArena(setup)
    expect(s.enemies).toHaveLength(count)
    expect(s.enemies.filter(e => !e.spawnTick)).toHaveLength(opening)
    expect(new Set(s.enemies.map(e => e.id)).size).toBe(count)
    expect(new Set(s.enemies.map(e => e.role))).toEqual(new Set(['追', '挡', '射'].slice(0, floor)))
    expect(s.enemies.reduce((n, e) => n + e.hp, 0)).toBe(setup.enemy.hp)
    stepArena(s, ARENA_LIMIT)
    expect(s.status).toBe('win')
    expect(s.flow).toMatchObject({ kills: count, picked: count, wave: waves, waves })
    for (const hit of s.log) {
      if (hit.target) expect(s.enemies[hit.target - 1].spawnTick).toBeLessThanOrEqual(hit.tick)
    }
    expect(s.log.reduce((sum, h) => sum + (h.target ? h.actual : 0), 0)).toBeCloseTo(setup.enemy.hp, 5)
  })

  it('青玉先散后吸，势与神通在入体时才上涨；一次死亡只落一珠', () => {
    const s = createArena(scene())
    while (!s.flow.beads.length && s.tick < 500) stepArena(s)
    const first = s.flow.beads[0]
    expect(first).toBeDefined()
    const { id, x, y, end } = first
    expect(s.flow.picked).toBe(0)
    expect(s.flow.momentum).toBe(0)
    stepArena(s, 9)
    expect(Math.hypot(first.x - x, first.y - y)).toBeGreaterThan(.05)
    stepArena(s, end - s.tick - 1)
    const near = Math.hypot(first.x - s.player.x, first.y - s.player.y)
    expect(near).toBeLessThan(.5)
    const before = s.player.charge
    stepArena(s)
    expect(s.flow.beads.some(b => b.id === id)).toBe(false)
    expect(s.player.charge).toBeGreaterThan(before + .2)
    expect(s.flow.momentum).toBeGreaterThan(0)
    expect(s.flow.picked + s.flow.beads.length).toBe(s.flow.kills)
  })

  it.each([false, true])('经典分潮第五颗金珠保留势，派生击杀不还怒气，派生 %s', derived => {
    const s = createArena(scene(101))
    const start = s.player.charge
    for (const [i, foe] of s.enemies.slice(0, 5).entries()) {
      foe.hp = 0
      fallen(s, foe, derived && i === 4)
    }
    expect(s.flow.beads[4].gold).toBe(true)
    expect(s.player.charge).toBe(start)
    gather(s, true)
    expect(s.flow).toMatchObject({ earned: 6, picked: 5 })
    expect(s.player.charge - start).toBe(derived ? 4 : 8)
    gather(s, true)
    expect(s.player.charge - start).toBe(derived ? 4 : 8)
  })

  it('只传真实剩余神通与战内余势，不挪用等候路程；王后重起', () => {
    const previous = { carryCharge: 8, carryMomentum: 79, momentum: 1800 }
    const fresh = createArena({ ...scene(), ...previous })
    expect(fresh.player.charge).toBe(71)
    expect(fresh.flow.momentum).toBe(0)
    const next = createArena({ ...scene(3), ...previous })
    expect(next.player.charge).toBe(8)
    expect(next.flow.momentum).toBe(79)
    const absent = createArena({ ...scene(5), momentum: 1800 })
    expect(absent.flow.momentum).toBe(0)
    const fourth = runInkDuel({ ...scene(4), carryCharge: 83, carryMomentum: 75 })
    expect(fourth).toMatchObject({ won: true, carryCharge: 100, carryMomentum: 100, casts: 0 })
    const boss = createArena({ ...scene(5), carryCharge: fourth.carryCharge, carryMomentum: fourth.carryMomentum })
    expect(boss.enemies).toHaveLength(1)
    expect(boss.player.charge).toBe(100)
    expect(boss.flow.momentum).toBe(100)
    stepArena(boss, 215)
    expect(boss.tally.casts).toBe(0)
    stepArena(boss, ARENA_LIMIT)
    expect(inkResult(boss)).toMatchObject({ won: true, carryCharge: 0, carryMomentum: 0 })
    expect(() => createArena({ ...scene(3), carryCharge: Infinity })).toThrow()
    expect(() => createArena({ ...scene(4), carryMomentum: -1 })).toThrow()
  })
})

describe('战印相牵不自启', () => {
  it('暴击分剑也引雷；相同种子并非独穿两件的简单相加', () => {
    const fire = (load: Load) => stepArena(createArena(durable(1, load)), 96)
    const sword = fire({ split: 1 })
    const storm = fire({ storm: 1 })
    const joint = fire({ split: 1, storm: 1 })
    expect(damage(sword, '分剑')).toHaveLength(2)
    expect(damage(sword, '虚空剑').length).toBeGreaterThan(0)
    expect(damage(sword, '链雷')).toHaveLength(0)
    expect(damage(storm, '分剑')).toHaveLength(0)
    expect(damage(joint, '链雷').length).toBeGreaterThan(damage(storm, '链雷').length)
    expect(damage(joint, '链雷').length).toBeLessThanOrEqual(6)
    expect(joint.moments.has('thunder')).toBe(true)
  })

  it('极闪留瘴，雷击提前催爆；未死不会无限传染，毒杀可继续殉爆', () => {
    const setup = durable(1, { storm: 1, venom: 2 })
    const s = createArena(setup)
    queueInput(s, { type: 'dash' })
    stepArena(s, 1)
    expect(s.effects.find(f => f.kind === '毒雾')?.to).toEqual({ x: 0, y: 0 })
    stepArena(s, 89)
    expect(damage(s, '毒爆').length).toBeGreaterThan(0)
    expect(s.flow.kills).toBe(0)
    const tidal = stepArena(createArena(scene(3, { venom: 2 }, 'gu')), ARENA_LIMIT)
    expect(tidal.poisonBurst).toBe(true)
    expect(damage(tidal, '毒爆').length).toBeGreaterThan(0)
    expect(tidal.flow.kills).toBe(10)
    expect(tidal.log.length).toBeLessThan(800)
  })

  it('白尖真化解后清近弹，借下一击斩定，晚按不生钟', () => {
    const setup = durable(5, { bell: 2 })
    const s = stepArena(createArena(setup), 277)
    queueInput(s, { type: 'guard' })
    stepArena(s, 28)
    s.shots.push({ x: s.player.x + 2, y: s.player.y, vx: 0, vy: 0, damage: 20, until: 560, source: 1 })
    stepArena(s)
    expect(s.shots).toHaveLength(0)
    expect(s.effects.some(f => f.kind === '金钟')).toBe(true)
    expect(damage(s, '巨刃')).toHaveLength(0)
    stepArena(s, 90)
    expect(damage(s, '巨刃')).toHaveLength(1)
    expect(damage(s, '巨刃')[0].poise).toBeGreaterThan(0)
    const late = stepArena(createArena(setup), 307)
    queueInput(late, { type: 'guard' })
    stepArena(late, 90)
    expect(damage(late, '巨刃')).toHaveLength(0)
  })

  it('星环擦身、星阵落剑，分锋附阵；命中回元先补血再化盾', () => {
    const s = createArena(durable(2, { orbit: 2, split: 1, reflux: 2 }))
    s.player.hp -= 2
    stepArena(s, 198)
    expect(damage(s, '星环').length).toBeGreaterThan(0)
    expect(damage(s, '星阵').length).toBeGreaterThan(0)
    expect(damage(s, '分剑').length).toBeGreaterThan(4)
    expect(s.player.hp).toBe(s.player.maxHp)
    expect(s.player.shield).toBeGreaterThan(0)
    expect(s.player.shield).toBeLessThanOrEqual(s.player.maxHp * .25)
    expect(s.moments.has('star')).toBe(true)
  })

  it('逐刻、跨帧、无头输入重演严格一致；战印效力不穿透画布预算', () => {
    const setup = scene(4, { split: 2, storm: 2, bell: 2, venom: 2, orbit: 2, reflux: 2 }, 'sword')
    const tape: RecordedInput[] = [
      { tick: 1, input: { type: 'hold', hold: true } },
      { tick: 33, input: { type: 'move', x: -.8, y: .6 } },
      { tick: 34, input: { type: 'dash' } },
      { tick: 62, input: { type: 'mode', mode: 'auto' } },
    ]
    const live = createArena(setup)
    let peak = 0
    while (live.status === 'running') {
      for (const row of tape) if (row.tick === live.tick + 1) queueInput(live, row.input)
      stepArena(live)
      peak = Math.max(peak, live.flow.beads.length)
    }
    const bulk = createArena(setup)
    bulk.inputs = structuredClone(tape)
    stepArena(bulk, ARENA_LIMIT)
    expect(peak).toBeGreaterThan(0)
    expect(peak).toBeLessThanOrEqual(36)
    expect(JSON.stringify(live.log)).toEqual(JSON.stringify(bulk.log))
    expect(inkResult(live)).toEqual(runInkDuel(setup, tape))
    expect(live.flow.bestStreak).toBeGreaterThanOrEqual(6)
  })
})

/** The very same two pairs as the browser run. No attack overrides: even the
 * second cohort is a consequence of the first, not a mocked end-of-floor. */
function worn(bell: boolean) {
  const state = createInitialState(888)
  const patch = equipmentPatch({
    weapon: bell ? 'relic_iron_cleaver' : 'relic_cloud_sword',
    artifact: bell ? 'relic_venom_gourd' : 'relic_thunder_box',
    armor: null, ornament: null, natal: null,
  })
  return { ...state, ...patch, ...collectRelics(state, patch.equippedRelics) }
}

describe('实穿复盘 · 收紧空场、把判断留给人', () => {
  it.each(['gu', 'blade', 'sword'] as const)('%s 斩完一拨不用空等，下一拨仍有独立入场节奏', form => {
    const state = worn(form !== 'sword')
    let carry = { carryMomentum: 0, carryCharge: 0 }
    for (let floor = 1; floor <= 4; floor++) {
      const setup = makeHordeSetup(state, { form, stance: 'A', auto: true }, floor, undefined, carry)
      const s = createArena(setup)
      let gap = 0, maxGap = 0
      const openings = new Set<number>()
      while (s.status === 'running') {
        stepArena(s)
        openings.add(s.flow.wave)
        const enemy = s.enemies.some(e => e.hp && e.spawnTick <= s.tick)
        gap = !enemy && s.status === 'running' ? gap + 1 : 0
        maxGap = Math.max(maxGap, gap)
      }
      expect(maxGap).toBeLessThanOrEqual(6)
      expect(openings.size).toBe(floor === 4 ? 3 : 2)
      const result = inkResult(s)
      expect(result.won).toBe(true)
      expect(result).toEqual(runInkDuel(setup))
      carry = { carryMomentum: result.carryMomentum!, carryCharge: result.carryCharge! }
    }
  })

  it.each([true, false])('神识不会在白尖冒头同一刻抢断，携钟 %s', bell => {
    const setup = makeHordeSetup(worn(bell), { form: bell ? 'blade' : 'sword', stance: 'A', auto: true },
      5, undefined, { carryCharge: 100, carryMomentum: 100 })
    const s = stepArena(createArena(setup), 273)
    expect(s.hazards[0]).toMatchObject({ start: 216, end: 306, white: true })
    expect(s.tally.casts).toBe(0)
    stepArena(s, ARENA_LIMIT)
    const sequence = s.log.filter(h => ['化解', '金钟', '巨刃', '神'].includes(h.kind)).map(h => [h.tick, h.kind])
    if (bell) expect(sequence.slice(0, 4)).toEqual([[306, '化解'], [306, '金钟'], [312, '巨刃'], [330, '神']])
    else expect(sequence[0]).toEqual([274, '神'])
    expect(inkResult(s)).toEqual(runInkDuel(setup))
    const pressed = stepArena(createArena(setup), 222)
    queueInput(pressed, { type: 'art' })
    stepArena(pressed)
    expect(pressed.tally).toMatchObject({ casts: 1, interrupts: 1, manual: true })
    expect(pressed.hazards).toHaveLength(0)
  })

  it('越界或缺损的战印不能绕过层数与联动上限', () => {
    const setup = scene(5)
    Reflect.set(setup.mechanisms!, 'split', 3)
    expect(() => createArena(setup)).toThrow()
    Reflect.set(setup.mechanisms!, 'split', 1)
    Reflect.deleteProperty(setup.mechanisms!, 'bell')
    expect(() => createArena(setup)).toThrow()
  })
})
