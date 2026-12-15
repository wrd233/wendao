import { describe, expect, it } from 'vitest'
import { cargoBalance, closeRoute, scheduleBoats, voyageStatus, type Cargo } from './index'

const dan: Cargo = { id: '丹一', owner: '本人', good: '丹', ready: 0, quantity: 1 }

describe('M3 · 水运只计真实班次和锁货', () => {
  it('截止前整件上船；整点才备好顺延，三条航程分别计时', () => {
    const bookings = [{ ...dan, id: '整点', ready: 900 }, { ...dan, ready: 899 }, { ...dan, id: '上一炉', quantity: 9 }]
    const trips = scheduleBoats(bookings, '过江')
    expect(trips.map(t => [t.depart, t.arrive, t.weight, t.fee]))
      .toEqual([[900, 2700, 20, 6], [1800, 3600, 2, 6]])
    expect(trips[0].loads.map(t => t.id)).toEqual(['上一炉', '丹一'])
    expect([899, 900, 2699, 2700].map(t => voyageStatus(trips[0], t))).toEqual(['待发', '在途', '在途', '到岸'])
    expect(scheduleBoats([dan], '同岸')[0].arrive).toBe(1800)
    expect(scheduleBoats([dan], '远海')[0].arrive).toBe(8100)
  })

  it('超载拆至下一班，不把一件拆开；装过 20 株和在途的 10 株不能再次计入可用', () => {
    const trips = scheduleBoats([{ ...dan, good: '草', quantity: 30 }], '过江')
    expect(trips.map(t => t.weight)).toEqual([20, 10])
    expect(cargoBalance(trips, dan.id, 2699)).toEqual({ locked: 30, delivered: 0, returned: 0 })
    expect(cargoBalance(trips, dan.id, 2700)).toEqual({ locked: 10, delivered: 20, returned: 0 })
    expect(cargoBalance(JSON.parse(JSON.stringify(trips)), dan.id, 3600)).toEqual({ locked: 0, delivered: 30, returned: 0 })
    const heavy = scheduleBoats([{ ...dan, good: '奇珍', quantity: 2 }], '同岸')
    expect(heavy.map(t => t.weight)).toEqual([12, 12])
    expect(() => scheduleBoats([dan, dan], '过江')).toThrow('duplicate')
    expect(() => scheduleBoats([{ ...dan, quantity: 0.5 }], '过江')).toThrow()
  })

  it('拼舱按受益人汇重再分费，余石归先；同主拆票不减费、不扩容', () => {
    const wood: Cargo = { id: '灵木', owner: '木客', good: '材料', ready: 0, quantity: 5 }
    const other = { ...dan, id: '丹二' }
    const split = scheduleBoats([dan, wood, other], '过江')[0]
    const whole = scheduleBoats([{ ...dan, quantity: 2 }, wood], '过江')[0]
    expect(split.shares).toEqual(whole.shares)
    expect(split.shares).toEqual([{ owner: '本人', weight: 4, fee: 3 }, { owner: '木客', weight: 5, fee: 3 }])
    const cabin = scheduleBoats([{ ...dan, quantity: 10 }], '过江')[0]
    const returns = scheduleBoats([{ ...dan, quantity: 11 }], '过江', cabin)
    expect(returns.map(t => [t.depart, t.fee])).toEqual([[3600, 0], [4500, 6]])
    expect(scheduleBoats([dan, wood], '过江', cabin)[0].shares.map(s => s.fee)).toEqual([0, 4])
  })

  it('封航先候一航，届期原路退运不二收费；途上仍锁定，绝路则留驿', () => {
    const leg = scheduleBoats([dan], '过江')[0]
    const blocked = closeRoute(leg, { since: 1000, latest: 3000, safeReturn: true })
    expect([999, 1000, 2999, 3000, 4799, 4800].map(t => voyageStatus(blocked, t)))
      .toEqual(['在途', '候航', '候航', '退运', '退运', '返仓'])
    expect(blocked.fee).toBe(6)
    expect(cargoBalance([blocked], dan.id, 4799)).toEqual({ locked: 1, delivered: 0, returned: 0 })
    expect(cargoBalance([blocked], dan.id, 4800)).toEqual({ locked: 0, delivered: 0, returned: 1 })
    const stranded = closeRoute(leg, { since: 1000, latest: 3000, safeReturn: false })
    expect(voyageStatus(stranded, 9000)).toBe('驿存')
    expect(cargoBalance([stranded], dan.id, 9000).locked).toBe(1)
    expect(() => closeRoute(blocked, { since: 2000, latest: 3000, safeReturn: true })).toThrow()
  })

  it('有明示绕路预算且能赶上时限才加收一程；同主拼舱账与班费相等', () => {
    const leg = scheduleBoats([dan, { ...dan, owner: '他人', id: '别炉' }], '过江')[0]
    const route = { since: 1000, latest: 4600, safeReturn: true, detourBudget: 6 }
    const via = closeRoute(leg, route)
    expect(via.shares.reduce((sum, s) => sum + s.fee, 0)).toBe(12)
    expect(via.fee).toBe(12)
    expect([2799, 2800, 4600].map(t => voyageStatus(via, t))).toEqual(['候航', '在途', '到岸'])
    expect(closeRoute(leg, { ...route, detourBudget: 5 }).fee).toBe(6)
    expect(closeRoute(leg, { ...route, latest: 4599 }).interruption?.action).toBe('退运')
    expect(leg.fee).toBe(6)
  })
})
