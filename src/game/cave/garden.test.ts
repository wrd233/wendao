import { describe, expect, it } from 'vitest'
import { grow, harvest, irrigate, moveToPot, plant, type Garden, type Species } from './index'

const cold = { cold: true, shade: true }
const warm = { cold: false, shade: true }

describe('K3 一畦与一株', () => {
  const species: [Species, number][] = [
    ['青草', 300], ['毒藤', 600], ['赤参', 600], ['蝎草', 600], ['霜铃', 600],
    ['星辰莲', 1200], ['凝露兰', 1200], ['雷芝', 1200], ['灵稻', 1200], ['毒莲', 2400], ['紫芝', 2400],
  ]
  it.each(species)('%s 一株满 %i 工秒才可收，默认续根不送额外种', (name, seconds) => {
    const almost = grow(plant(name), seconds * 1000 - 1, warm)
    expect(() => harvest(almost)).toThrow('未熟')
    const ready = grow(almost, 1, warm)
    expect(harvest(ready)).toMatchObject({ crop: name, seeds: 0, plot: { ripe: false, species: name } })
    expect(harvest(ready, '留母')).toEqual({ crop: null, seeds: 2, plot: null })
    expect(harvest(ready, '全收')).toEqual({ crop: name, seeds: 0, plot: null })
  })

  it('移盆不抹历史，续田须备真种，赠壳只抵一次', () => {
    const seedling = grow(plant('霜铃'), 440_000, warm)
    const garden: Garden = { field: seedling, pot: null, freeShell: true, branches: 1, seeds: { 青草: 1 } }
    expect(() => moveToPot(garden, '赤参')).toThrow('缺种')
    const moved = moveToPot(garden, '青草')
    expect(moved).toMatchObject({ freeShell: false, branches: 1, seeds: { 青草: 0 }, field: { species: '青草' } })
    expect(moved.pot).toEqual(seedling)
    expect(() => moveToPot(moved)).toThrow('空盆')
    expect(harvest(grow(moved.pot!, 160_000, cold)).crop).toBe('霜铃')
    expect(moveToPot({ ...moved, pot: null }).branches).toBe(0)
  })

  it('花期末三成按工量，断水一毫秒也留证；实储覆盖才可补缺', () => {
    const mature = (reserve: number) => {
      const p = grow(plant('霜铃', reserve), 420_000, { ...cold, shade: false })
      const late = grow(JSON.parse(JSON.stringify(p)), 1, warm)
      return harvest(grow(late, 179_999, cold)).crop
    }
    expect(mature(0)).toBe('霜铃')
    expect(mature(1)).toBe('青背')
    expect(harvest(grow(grow(plant('霜铃'), 599_999, warm), 1, cold)).crop).toBe('霜铃')
    expect(harvest(grow(plant('霜铃'), 600_000, { cold: true, shade: false })).crop).toBe('霜铃')
    const fast = grow(plant('霜铃'), 280_000, { ...warm, speed: 1500 })
    expect(harvest(grow(fast, 180_000, cold)).crop).toBe('青背')
  })

  it('灌注加三十基础工秒而非株龄；碎时跨轮保留余数', () => {
    const speed = { ...cold, speed: 1750 }
    const watered = irrigate(plant('青草'), 20, speed)
    expect(watered).toMatchObject({ focus: 0, plot: { ageMs: 0 } })
    expect(() => irrigate(plant('青草'), 19, speed)).toThrow('不足')
    const ready = grow(watered.plot, 270_000, cold)
    expect(ready.ripe).toBe(true)
    expect(irrigate(ready, 20, cold).focus).toBe(20)
    let current = plant('青草')
    for (let i = 1; i <= 7; i++) {
      const chunk = Math.ceil(i * 1_200_000 / 7) - Math.ceil((i - 1) * 1_200_000 / 7)
      current = harvest(grow(current, chunk, speed)).plot!
    }
    expect(current.carry.numerator).toBe('0')
  })
})
