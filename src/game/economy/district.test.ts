import { describe, expect, it } from 'vitest'
import { reserveStaples, satisfactionRate, simulateShock } from './index'

const residents = { town: '西山', kind: '篮', hours: 2, served: 16, shortfall: 16, policy: 16,
  stock: 32, locked: 0, cash: 10000, willing: true, renewed: true } as const
const rush = { mint: 720, sink: 25, quota: 32, policy: 16 }

describe('M2.5 · 西山先约不是凭空补货', () => {
  it('结满两时且历史累计不足，从第三时起，不能追补旧缺', () => {
    expect([1, 2, 3, 4].map(hours => {
      const r = simulateShock({ ...rush, hours })
      return [r.served, r.reserved]
    })).toEqual([[16, 0], [16, 0], [32, 16], [48, 32]])
    expect(reserveStaples({ ...residents, served: 32 }).reserved).toBe(0)
    expect(reserveStaples({ ...residents, hours: 1, served: 0 }).reserved).toBe(0)
    expect(reserveStaples({ ...residents, shortfall: 50, policy: 99 })).toEqual({ reserved: 16, paid: 240 })
    expect(reserveStaples({ ...residents, shortfall: 3 })).toEqual({ reserved: 3, paid: 45 })
  })

  it('只买本地常用篮：先约不得挪用旧货，拒签、解约或没钱就停', () => {
    expect(reserveStaples({ ...residents, locked: 30 })).toEqual({ reserved: 2, paid: 30 })
    expect(reserveStaples({ ...residents, cash: 44 }).reserved).toBe(2)
    for (const override of [{ willing: false }, { renewed: false }, { cash: 14 }, { kind: '丹' as const }]) {
      expect(reserveStaples({ ...residents, ...override })).toEqual({ reserved: 0, paid: 0 })
    }
    expect(() => reserveStaples({ ...residents, locked: 33 })).toThrow()
  })

  it('V3 · 12,000 小时巨富抢购：不保护、半保、全保钱货逐组守恒', () => {
    const rows = [0, 8, 16].map(policy => simulateShock({ ...rush, policy }))
    expect(rows.map(r => [r.satisfaction, r.paid, r.held, r.buyer])).toEqual([
      [0.008, 240, 383200, 742000], [50, 1440000, 287216, 2179616], [99.992, 2879760, 191232, 3618640],
    ])
    for (const r of rows) {
      expect(r.total).toBe(6510000)
      expect(r.total).toBe(r.producer + r.buyer + r.cash)
      expect(32 + r.made).toBe(r.stock + r.held + r.served)
      expect(r.maxPrice).toBe(19)
      expect(r.basketsPerHour).toBe(3)
    }
    expect(simulateShock({ ...rush, quota: 0 })).toMatchObject({ reserved: 0, satisfaction: 100, held: 0 })
  })

  it('对齐 V3 报表三位小数；真二进制半值取偶，不给略低于半值的数加 epsilon', () => {
    expect(satisfactionRate(191496, 192000)).toBe(99.737)
    expect(satisfactionRate(191640, 192000)).toBe(99.812)
    expect(satisfactionRate(191880, 192000)).toBe(99.938)
    expect(simulateShock({ ...rush, mint: 0 })).toMatchObject({ satisfaction: 99.737, held: 536, buyer: 8 })
  })
})
