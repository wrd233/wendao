import { badges } from './badges'
import { flight } from './relicBrush'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RelicRack } from './relicInk'
import { BattleScore } from './score'
import { inkSynth } from '../../audio/inkSynth'
import { createInitialState } from '../../engine/saveEngine'
import { makeHordeSetup } from '../../engine/towerFusion'
import { createArena, type ArenaEffect } from '../../engine/towerInk'
import { InkMotion } from './motion'
import { projection } from './view'

const fight = () => createArena(makeHordeSetup(createInitialState(1), { form: 'sword', stance: 'A', auto: true }, 1))
function cue(kind: string, start = 3): ArenaEffect {
  return { kind, start, end: start + 48, from: { x: 0, y: 0 }, to: { x: 2, y: 0 }, radius: 1, q: false }
}

describe('妖潮落墨', () => {
  it('新到的第三十三只不复用第一只衣身，不改到场位置', () => {
    const s = fight()
    const motion = new InkMotion(s)
    const model = s.enemies[0]
    const id = 33
    s.enemies = [model, { ...model, id, x: -4, y: -3, spawnTick: 1 }]
    s.tick = 1
    const before = structuredClone(s.enemies)
    motion.observe(s)
    const samples = motion.frame(projection(true), s.tick, .5, false)
    expect(samples.actors[id].dx).toBe(0)
    expect(samples.actors[id].dy).toBe(0)
    expect(samples.actors[id]).not.toBe(samples.actors[model.id])
    expect(s.enemies).toEqual(before)
  })

  it.each([false, true])('先保留每种命中；百道雷不挤掉毒瘴、金钟和回元。窄屏 %s', small => {
    const rack = new RelicRack()
    const effects = ['化解', '毒雾', '金钟', '回元', '星阵', '巨刃', '分剑', '毒爆'].map(k => cue(k))
    for (let i = 0; i < 240; i++) effects.push(cue('链雷', 3 + i % 9))
    effects.push(cue('虚空剑', 22), cue('拾珠', -80))
    rack.select(effects, 21, small)
    const first = rack.primary.map(e => e.kind)
    expect(first).toEqual(['链雷', '毒爆', '分剑', '巨刃', '星阵', '回元', '金钟', '毒雾'])
    expect(rack.echoes.length).toBeGreaterThan(0)
    expect(rack.echoes.length).toBeLessThanOrEqual(small ? 10 : 16)
    expect(rack.primary[0]).toBe(effects.at(-3))
    expect(rack.mask).toBe(0) // candidates are not proof of paint
    rack.select(effects, 1000, small)
    expect(rack.primary.length + rack.echoes.length).toBe(0)
  })

  it('同一灵珠在转屏时沿真轨迹取样；拾取后无滞留提示', () => {
    const s = fight()
    const motion = new InkMotion(s)
    const bead = { x: 5, y: 3, origin: { x: 5, y: 3 }, arcX: .4, arcY: .2, id: 17, gold: false, start: 1, end: 27 }
    s.flow.beads = [bead]
    s.tick = 1
    motion.observe(s)
    bead.x = 4
    bead.y = 2
    s.tick = 2
    motion.observe(s)
    expect(motion.frame(projection(false), 2, .5, false).pearls[17]).toMatchObject({ x: 4, y: 2, dx: -1, dy: -1 })
    expect(motion.frame(projection(true), 2, .25, true).pearls).toHaveLength(0)
    expect(bead).toMatchObject({ x: 4, y: 2 })
  })
})

describe('连斩与拾珠分声，不在同一刻堆音', () => {
  afterEach(() => vi.restoreAllMocks())
  it('多道链雷只响一次，分剑落雷用雷音；下一批连斩音高上行，减动不影响声音', () => {
    const tap = vi.spyOn(inkSynth, 'playInk').mockImplementation(() => {})
    const score = new BattleScore()
    const s = fight()
    s.tick = 3
    s.effects.push(cue('分剑'), cue('链雷'), cue('链雷'))
    s.flow.kills = s.flow.streak = 2
    score.listen(s)
    expect(tap.mock.calls.map(c => c[0])).toEqual(['链雷', '连斩'])
    const low = tap.mock.calls[1][2][0][1]
    s.tick++
    score.listen(s)
    expect(tap).toHaveBeenCalledTimes(2)
    s.tick += 20
    s.flow.kills = s.flow.streak = 5
    s.flow.picked++
    score.listen(s)
    expect(tap.mock.calls.at(-2)![2][0][1]).toBeGreaterThan(low)
    expect(tap.mock.calls.at(-1)![0]).toBe('拾珠')
  })
})

describe('连战回看 · 第一笔不穿身，散墨不盖珠', () => {
  it('第九只入场前后，只给有伤、破定、挂瘴者留记号', () => {
    const s = fight()
    const rank = s.enemies.slice(0, 9).map((e, i) => ({
      ...e, x: ((i % 3) - 1) * 3.5, y: (Math.floor(i / 3) - 1) * 3,
    }))
    rank[0].hp /= 2
    rank[1].openUntil = 24
    rank[2].mireUntil = 24
    s.player.x = -8
    const view = projection(true)
    for (const n of [7, 8, 9, 8]) {
      const plan = badges(view, s, rank.slice(0, n), true)
      expect(plan.bars.filter(Boolean).map(b => b!.id)).toEqual(rank.slice(0, 3).map(e => e.id))
    }
  })
  it('远近分剑都从前方起势，止于真实命中点，不靠运动区分虚实', () => {
    for (const len of [4, 24, 80, 180, 370]) {
      const first = flight(len, 0, false)
      const mid = flight(len, .22, false)
      expect(first).toBeGreaterThan(0)
      expect(first).toBeLessThan(mid)
      expect(mid).toBeLessThanOrEqual(len)
      expect(flight(len, .8, false)).toBe(len)
      expect(flight(len, 0, true)).toBe(len)
    }
  })
  it('一簇毒爆只浓画一朵，远端仍有自己的花；隐藏的候选不计作现身', () => {
    const rack = new RelicRack()
    const effects = [cue('毒爆'), cue('链雷'), cue('毒爆'), cue('毒爆'), cue('毒爆')]
    effects[0].to.x = -3
    effects[2].to.x += .65
    rack.select(effects, 8, true)
    expect(rack.blossoms).toEqual([effects[4], effects[0]])
    expect(rack.mask).toBe(0)
    rack.select(effects, 80, true)
    expect(rack.blossoms).toHaveLength(0)
  })
})
