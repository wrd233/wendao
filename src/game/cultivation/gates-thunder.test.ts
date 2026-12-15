import { describe, expect, it } from 'vitest'
import { ordinaryThunder, type ThunderPlan } from './index'

describe('D2 · 普通九雷', () => {
  // Independent model/results/standard-events.csv, all seven 过关 rows.
  it.each([
    [2, 84, 0, 16, 0],
    [4, 94, 0, 6, 0],
    [5, 98, 2, 24, 38],
    [6, 102, 3, 30, 66],
    [8, 141, 5, 23, 140],
    [9, 175, 6, 18, 186],
    [10, 224, 7, 9, 238],
  ])('入 r%i 累计 %i，按明示末 %i 击承雷', (target, total, count, remaining, mindSpent) => {
    const mind = Array.from({ length: count }, (_, i) => 9 - i)
    const trace = ordinaryThunder(target, { mind })
    expect(trace).toMatchObject({ total, remaining, mindSpent, mindLocked: mindSpent, mindReleased: 0, success: true })
    expect(trace.hits.map(h => h.atMs)).toEqual([1850, 3700, 5550, 7200, 8850, 10500, 11950, 13400, 14850])
    expect(trace.hits.every(h => h.remaining === h.before + h.blocked - h.power)).toBe(true)
  })

  it('筑基，末击实物全挡、护识挡十一，皆与自守分开', () => {
    const self = ordinaryThunder(2)
    expect(self.hits.map(h => h.power)).toEqual([5, 6, 7, 8, 9, 10, 11, 13, 15])
    expect(self.hits.at(-1)).toMatchObject({ before: 31, blocked: 0, remaining: 16 })
    const relic = ordinaryThunder(2, { guards: [{ id: 'item:珠', hit: 9 }] })
    expect(relic.hits.at(-1)).toMatchObject({ before: 31, guard: 'item:珠', blocked: 15, remaining: 31 })
    expect(ordinaryThunder(2, { mind: [9] }).hits.at(-1)).toMatchObject({ mindSpent: 10, blocked: 11, remaining: 27 })
    expect(ordinaryThunder(4).hits.map(h => h.power)).toEqual([6, 7, 8, 9, 10, 11, 12, 14, 17])
  })

  it('大乘，六护差六，七护余九，零耐也退，不可只看总伤', () => {
    const short = ordinaryThunder(10, { mind: [9, 8, 7, 6, 5, 4] })
    expect(short.hits.map(h => h.blocked)).toEqual([0, 0, 0, 16, 17, 18, 20, 22, 26])
    expect(short).toMatchObject({ success: false, shortfall: 6, remaining: 0, mindSpent: 204 })
    const barely = ordinaryThunder(10, { mind: [2, 3, 4, 5, 6, 7, 9] })
    expect(barely).toMatchObject({ success: false, shortfall: 1, remaining: 0 })
    expect(ordinaryThunder(10, { mind: [3, 4, 5, 6, 7, 8, 9] }).hits.map(h => h.power))
      .toEqual([16, 18, 20, 23, 24, 26, 28, 32, 37])
  })

  it('提早败退只耗已用的护识，未到的第九击解锁', () => {
    const retreat = ordinaryThunder(10, { mind: [1, 9] })
    expect(retreat.hits).toHaveLength(6)
    expect(retreat).toMatchObject({ mindLocked: 68, mindSpent: 34, mindReleased: 34, success: false })
    expect(ordinaryThunder(10).hits[0]).toMatchObject({ hit: 1, before: 100 })
  })

  it('E1 雷劫道体在每一击先向上取整，不在最后才取整', () => {
    const plan = { mind: [3, 4, 5, 6, 7, 8, 9] }
    expect(ordinaryThunder(10, plan, true)).toMatchObject({ unitCost: 24, mindSpent: 168, remaining: 9 })
    expect(ordinaryThunder(10, plan).mindSpent).toBe(238)
  })

  it('护器不同件、最多三件、同击不重复，击次必须为一至九', () => {
    const guards = ['A', 'B', 'C'].map((id, i) => ({ id, hit: i + 1 }))
    expect(ordinaryThunder(2, { guards }).remaining).toBe(34)
    const invalid: ThunderPlan[] = [
      { guards: [...guards, { id: 'D', hit: 5 }] }, { guards: [...guards.slice(1), { id: 'C', hit: 5 }] },
      { guards, mind: [2] }, { mind: [2, 2] }, { mind: [0] }, { mind: [2.5] }, { mind: [10] },
    ]
    for (const plan of invalid) expect(() => ordinaryThunder(2, plan)).toThrow()
    for (const r of [-1, 0, 1, 3, 7, 11, 2.5, NaN]) expect(() => ordinaryThunder(r)).toThrow()
  })
})
