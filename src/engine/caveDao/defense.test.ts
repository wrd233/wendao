import { describe, expect, it } from 'vitest'
import { TOWERS } from '../../data/caveDao/defenseData.ts'
import {
  advanceDefense, authenticatedDefense, createDefense, forecast, issue, previewLinks, sellValue, snapRoad, specFor,
  stepDefense, TICKS, towerRange, triggerLessonWolf, type Command, type Defense, type TowerKind,
} from './defense.ts'

function firstPass(speed: 1 | 2, cadence: number[]) {
  const g = createDefense({ stage: 1, seed: 903 })
  const clock = { us: 0 }
  const orders: Command[] = []
  const opening: TowerKind[] = ['camp', 'sword', 'cannon', 'rune']
  opening.forEach((kind, pad) => orders.push({ type: 'build', pad, kind }))
  for (const pad of [2, 1, 3, 0]) {
    orders.push({ type: 'upgrade', pad }, { type: 'upgrade', pad }, { type: 'upgrade', pad, branch: 0 })
  }
  const play = (game: Defense) => {
    if (game.tick % TICKS) return
    if (game.early) issue(game, { type: 'early' })
    while (orders.length && issue(game, orders[0])) orders.shift()
  }
  let i = 0
  while (g.status === 'playing' && g.tick < 6000) {
    advanceDefense(g, clock, cadence[i++ % cadence.length], speed, play)
  }
  return g
}

describe('守关·命令与地形', () => {
  it.each([1, 3, 7, 12, 25])('第%s关由空基起步；空守失关后可回算，不可再下令', stage => {
    const g = createDefense({ stage })
    expect(g.towers).toEqual([])
    expect(g.hearts).toBe(20)
    expect(g.map.pads).toHaveLength([10, 11, 12, 12, 14][[1, 3, 7, 12, 25].indexOf(stage)])
    expect(g.map.waves.length).toBeGreaterThanOrEqual(6)
    expect(g.map.waves.length).toBeLessThanOrEqual(8)
    expect(forecast(g)).toBe(g.map.waves[0])
    expect(authenticatedDefense(g)).toBe(false)
    stepDefense(g, 6000)
    expect([g.status, g.stars, g.hearts]).toEqual(['lost', 0, 0])
    expect(authenticatedDefense(g)).toBe(true)
    const old = JSON.stringify(g)
    expect(issue(g, { type: 'build', pad: 0, kind: 'camp' })).toBe(false)
    stepDefense(g, 500)
    expect(JSON.stringify(g)).toBe(old)
  })

  it('无尽仅从章末开始；无尽结局只计已守住的波次', () => {
    expect(() => createDefense({ stage: 4, endless: true })).toThrow()
    expect(() => createDefense({ stage: 0 })).toThrow()
    const game = createDefense({ stage: 5, endless: true })
    stepDefense(game, 6000)
    expect(game.status).toBe('lost')
    expect(game.cleared).toBeLessThan(game.wave)
    expect(game.stars).toBe(0)
    expect(authenticatedDefense(game)).toBe(true)
  })

  it('气不足、非整阵位、越界命令、内外顺序错误一律原样返回', () => {
    const game = createDefense({ stage: 1 })
    expect(issue(game, { type: 'build', pad: 0, kind: 'cannon' })).toBe(true)
    expect(issue(game, { type: 'upgrade', pad: 0 })).toBe(true)
    const undo: Command[] = [
      { type: 'build', pad: 0, kind: 'camp' }, { type: 'build', pad: 1.5, kind: 'rune' },
      { type: 'build', pad: 1, kind: 'sword' }, { type: 'upgrade', pad: 0, branch: 0 },
      { type: 'sell', pad: 49 }, { type: 'rally', pad: 0, at: { x: 500, y: 400 } },
      { type: 'hero', at: { x: Infinity, y: 0 } }, { type: 'meteor', at: { x: NaN, y: 40 } },
      { type: 'clone', at: { x: 80, y: 751 } },
    ]
    const before = JSON.stringify(game)
    for (const c of undo) expect(issue(game, c)).toBe(false)
    expect(JSON.stringify(game)).toBe(before)
    expect(() => stepDefense(game, .5)).toThrow()
    expect(() => advanceDefense(game, { us: 0 }, -1000, 1)).toThrow()
    expect(() => triggerLessonWolf(game)).toThrow()
  })

  it('提前召波即时入气，未出齐绝不能反复点旗', () => {
    const g = createDefense({ stage: 1 })
    const initial = g.qi + g.bounty
    expect(issue(g, { type: 'early' })).toBe(true)
    expect(g.qi).toBe(initial)
    expect(g.enemies.length).toBeGreaterThan(0)
    expect(issue(g, { type: 'early' })).toBe(false)
    expect(g.stats.early).toBe(1)
    stepDefense(g, g.arrivals[0].at - 1)
    expect(g.early).toBe(false)
    stepDefense(g)
    expect(g.early).toBe(true)
    const bonus = g.bounty
    stepDefense(g, 4 * TICKS)
    expect(g.bounty).toBeLessThan(bonus)
    expect(issue(g, { type: 'early' })).toBe(true)
    expect(g.wave).toBe(2)
  })

  it('移旗限本营射程，改道归路，撤营即撤三傀；卖塔不生钱', () => {
    const g = createDefense({ stage: 1, talents: { cannon: 3 } })
    const start = g.qi
    issue(g, { type: 'build', pad: 0, kind: 'camp' })
    const t = g.towers[0]
    const target = { x: 266, y: 405 }
    expect(g.allies).toHaveLength(4)
    expect(issue(g, { type: 'rally', pad: 0, at: g.map.paths[0][0] })).toBe(false)
    expect(issue(g, { type: 'rally', pad: 0, at: target })).toBe(true)
    expect(t.rally).toEqual(snapRoad(g, target))
    stepDefense(g, 50)
    for (const a of g.allies.filter(a => a.kind === 'guard')) {
      expect([a.x, a.y]).toEqual([a.home.x, a.home.y])
    }
    const refund = Math.floor(TOWERS.camp[0].cost * .9)
    expect(sellValue(g, t)).toBe(refund)
    issue(g, { type: 'sell', pad: 0 })
    expect(g.allies).toEqual([g.hero])
    expect(g.qi).toBe(start - TOWERS.camp[0].cost + refund)
    expect(g.qi).toBeLessThan(start)
  })

  it.each([
    ['camp', 'sword', 'blade'], ['camp', 'rune', 'frost'], ['rune', 'sword', 'tide'], ['cannon', 'camp', 'blaze'],
  ] as const)('邻基%s与%s：先见共鸣，落地生效，拆一即息', (a, b, expected) => {
    for (const duo of [[a, b], [b, a]]) {
      const g = createDefense({ stage: 1 })
      issue(g, { type: 'build', pad: 0, kind: duo[0] })
      const preview = previewLinks(g, 1, duo[1])
      expect(g.links).toEqual([])
      expect(preview).toEqual([{ a: 0, b: 1, kind: expected }])
      issue(g, { type: 'build', pad: 1, kind: duo[1] })
      expect(g.links).toEqual(preview)
      if (expected === 'frost') expect(g.allies.filter(u => u.shield)).toHaveLength(3)
      issue(g, { type: 'sell', pad: 1 })
      expect(g.links).toHaveLength(0)
      expect(g.allies.filter(u => u.shield)).toHaveLength(0)
    }
  })

  it('三项剑台与法印天赋、洞天与图纸加成只带入局内', () => {
    const g = createDefense({ stage: 1, talents: { sword: 3, seal: 1 }, cores: 1, blueprints: 1 })
    expect(g.qi).toBe(g.map.qi + 50)
    issue(g, { type: 'build', pad: 0, kind: 'sword' })
    expect(towerRange(g, g.towers[0])).toBe(specFor(g.towers[0]).range * 1.15)
  })
})

describe('守关·独立步进与回放', () => {
  it('四步演练确有分身卡位、协剑和召波赏金，但没有记功凭据', () => {
    const g = createDefense({ stage: 1, lesson: true })
    stepDefense(g, 40 * TICKS)
    expect(g.wave).toBe(0)
    issue(g, { type: 'build', kind: 'camp', pad: 0 })
    issue(g, { type: 'build', kind: 'sword', pad: 1 })
    expect(g.links[0].kind).toBe('blade')
    const at = triggerLessonWolf(g)
    stepDefense(g, 3 * TICKS)
    issue(g, { type: 'clone', at })
    stepDefense(g, 30)
    expect(g.stats.cloneBlocks).toBe(1)
    expect(g.early).toBe(true)
    const before = g.qi
    issue(g, { type: 'early' })
    expect(g.qi).toBeGreaterThan(before)
    stepDefense(g, 6000)
    expect(authenticatedDefense(g)).toBe(false)
  })

  it('伪造终局和自报序列化不能把未开阵或战败改作三星', () => {
    for (const ticks of [0, 6000]) {
      const g = createDefense({ stage: 1 })
      stepDefense(g, ticks)
      const original = JSON.parse(JSON.stringify(g))
      Object.assign(g, { status: 'won', stars: 3, cleared: 6, toJSON: () => original })
      expect(authenticatedDefense(g)).toBe(false)
    }
  })

  it('同指令混合切片与倍速回放完全一致；改动结算、克隆及冒充战果均失败', () => {
    const g = firstPass(1, [16_666, 16_667, 16_667])
    const other = firstPass(2, [7_892, 0, 41_104, 92_041, 53_267])
    expect(g.stars).toBe(3)
    expect(g.stats.branches).toBeGreaterThanOrEqual(1)
    expect(JSON.stringify(other)).toBe(JSON.stringify(g))
    expect(authenticatedDefense(g)).toBe(true)
    expect(authenticatedDefense({ ...g })).toBe(false)
    expect(Object.isFrozen(g.map.waves[0].groups[0])).toBe(true)
    g.qi++
    expect(authenticatedDefense(g)).toBe(false)
  })
})
