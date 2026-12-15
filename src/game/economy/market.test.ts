import { describe, expect, it } from 'vitest'
import {
  PRICES, REFERENCE_BASKET, TOWNS, basketPrice, buyout, clearMarket, consignPills, initialPillMarket,
  matchLadder, newDemand, quotePrice, resaleLimit, settleConsignment, withdrawConsignment,
  type Ask, type Bid, type Consignment, type Town,
} from './index'

const bid: Bid = { id: '甲铺', owner: '船户', need: '渡船', quantity: 4, price: 20, cash: 80, at: 1 }
const ask: Ask = { id: '卖方', owner: '丹师', lot: '首炉', quantity: 10, price: 10, at: 2 }

describe('M2 · 需要、现款、实物分别计量', () => {
  it('三地的供求线是开区间，边界本身按基准价', () => {
    expect(PRICES).toMatchObject({ 草: 2, 枝: 3, 矿: 5, 青丹: 18, 参: 6, 寒莲: 24 })
    expect(REFERENCE_BASKET).toBe(12)
    const quotes = (town: Town) => {
      const { need } = TOWNS[town]
      return [need - 1, need, 3 * need, 3 * need + 1].map(n => basketPrice(town, n))
    }
    expect([quotes('南岸'), quotes('北岸'), quotes('西山')])
      .toEqual([[15, 12, 12, 10], [16, 13, 13, 11], [19, 15, 15, 13]])
    expect(quotePrice(18, 10, 10, '上')).toBe(23)
    expect(quotePrice(18, 10, 10, '仙', 24)).toBe(24)
    expect(quotePrice(18, 10, 10, '仙')).toBe(29)
  })

  it('库存、未到、可履约自供先去重，再受可用钱和容物所限', () => {
    const d = { target: 20, safety: 4, usable: 3, inbound: 4, guaranteed: 2, cash: 1000, space: 18, price: 12 }
    expect(newDemand(d)).toBe(15)
    expect(newDemand({ ...d, cash: 35 })).toBe(2)
    expect(newDemand({ ...d, space: 4 })).toBe(4)
    expect(newDemand({ ...d, guaranteed: 17 })).toBe(0)
    expect(newDemand({ ...d, cash: 0 })).toBe(0)
    expect(() => newDemand({ ...d, target: 0.5 })).toThrow()
  })

  it('卷三十三：先排序、逐档成交；一单或任意切分均同账，底价不改高档成交价', () => {
    const rows = [[120, 13], [30, 30], [150, 18], [100, 24]] as const
    const inputs = [[500], Array(500).fill(1), [3, 17, 126, 301, 53]]
    for (const [floor, sold, gross] of [[0, 400, 7560], [20, 130, 3300], [25, 30, 900], [31, 0, 0]]) {
      const expected = matchLadder(rows, inputs[0], floor)
      expect(expected).toMatchObject({ sold, remaining: 500 - sold, gross })
      for (const batches of inputs.slice(1)) expect(matchLadder(rows, batches, floor)).toEqual(expected)
    }
    expect(matchLadder(rows, [500]).fills.map(f => [f.quantity, f.price]))
      .toEqual([[30, 30], [100, 24], [150, 18], [120, 13]])
  })

  it('同价先旧约、再到达、再身份；交叉按在先报价，非交叉的余货不动', () => {
    const bids = ['d', 'c', 'b', 'a'].map((id, i) =>
      ({ ...bid, id, owner: id, need: id, contract: i === 0, at: i === 1 ? 1 : 2, quantity: 1 }))
    const trades = clearMarket(bids, [{ ...ask, price: 15, at: 5 }])
    expect(trades.fills.map(f => f.bid)).toEqual(['d', 'c', 'a', 'b'])
    expect(trades.gross).toBe(80)
    expect(clearMarket([bid], [{ ...ask, at: 0, price: 15 }])).toMatchObject({ gross: 60, sold: 4 })
    expect(clearMarket([{ ...bid, contract: true }], [{ ...ask, at: 0, price: 15 }]).gross).toBe(60)
    expect(clearMarket([bid], [{ ...ask, at: 0, price: 21 }])).toMatchObject({ gross: 0, sold: 0 })
  })

  it('同货多挂牌、同受益人多铺和共用钱袋不能制造双重成交', () => {
    const alias = { ...bid, id: '乙铺', price: 19 }
    const otherNeed = { ...alias, id: '第三铺', need: '第二条船' }
    const seller = { ...ask, id: '另一行' }
    const single = clearMarket([bid, alias], [ask, seller])
    expect(single).toMatchObject({ sold: 4, gross: 80 })
    expect(single.asks.map(a => a.quantity)).toEqual([6, 6])
    expect(single.bids.map(b => b.quantity)).toEqual([0, 0])
    expect(clearMarket([bid, otherNeed], [ask]).sold).toBe(4)
    expect(clearMarket([bid, { ...otherNeed, owner: '他人' }],
      [{ ...ask, quantity: 3 }, { ...seller, quantity: 3 }]).sold).toBe(3)
    expect(() => clearMarket([bid, { ...alias, cash: 79 }], [ask])).toThrow('inconsistent')
    expect(() => clearMarket([bid], [ask, { ...seller, quantity: 11 }])).toThrow('inconsistent')
    expect(clearMarket([{ ...bid, owner: ask.owner }], [ask]).fills).toEqual([])
    expect([bid.cash, ask.quantity]).toEqual([80, 10])
  })

  it('涨价回卖穿透店号：同地无外因只收原价扣费，低于所定底价就不卖', () => {
    const origin = { purchase: 18, fee: 1, samePlace: true, externalChange: false }
    const inflated = { ...bid, price: 35, cash: 200 }
    expect(resaleLimit({ ...origin, bid: 35 })).toBe(17)
    expect(buyout({ origin, stock: 0, hourlySales: 10, expectedPrice: 35, quantity: 1, cash: 100 }).paid).toBe(17)
    expect(clearMarket([inflated], [{ ...ask, origin }]).gross).toBe(68)
    expect(clearMarket([inflated], [{ ...ask, origin, price: 18 }]).sold).toBe(0)
    expect(clearMarket([inflated], [{ ...ask, origin: { ...origin, externalChange: true } }]).gross).toBe(140)
    expect(resaleLimit({ ...origin, samePlace: false, bid: 35 })).toBe(35)
    expect(() => clearMarket([inflated], [{ ...ask, origin }, { ...ask, id: '冒名' }])).toThrow('inconsistent')
  })

  it('买断：八折下取整、库存抵两小时预售、先看自有钱和卖家底线', () => {
    const input = { quantity: 10, cash: 180, stock: 0, hourlySales: 5, expectedPrice: 18 }
    expect(buyout(input)).toEqual({ price: 14, sold: 10, remaining: 0, paid: 140, shopStock: 10, shopCash: 40 })
    expect(buyout({ ...input, stock: 6 }).sold).toBe(4)
    expect(buyout({ ...input, cash: 13 }).sold).toBe(0)
    expect(buyout({ ...input, floor: 15 }).sold).toBe(0)
  })

  it('同一委托累计向上整，不逐笔重复收费，撤回余六只释放一次', () => {
    const start: Consignment = { ask, gross: 0, commission: 0 }
    const sold = settleConsignment(start, [bid])
    expect(sold).toMatchObject({ sold: 4, gross: 80, net: 76, commission: 4, remaining: 6 })
    const first = settleConsignment(start, [{ ...bid, quantity: 1, price: 13 }])
    const second = settleConsignment(first.order, [{ ...bid, id: '北', quantity: 2, price: 13 }])
    expect([first.commission, second.commission, second.order.gross]).toEqual([1, 1, 39])
    expect(sold.order.ask.owner).toBe(ask.owner)
    expect(() => withdrawConsignment(sold.order, '药铺')).toThrow('not the consignor')
    const withdrawal = withdrawConsignment(sold.order, ask.owner)
    expect(withdrawal.released).toBe(6)
    expect(withdrawConsignment(withdrawal.order, ask.owner).released).toBe(0)
  })

  it('北岸寄售余货留驿；刷新不能补买盘，西山实需独立', () => {
    const origin = initialPillMarket('北岸')
    const limited = consignPills(origin, 8, 20)
    expect(limited).toMatchObject({ remaining: 4, sold: 4, gross: 96, commission: 5, net: 91 })
    const next = consignPills(JSON.parse(JSON.stringify(limited.market)), 7)
    expect(next).toMatchObject({ remaining: 1, sold: 6, gross: 108, market: { sold: 10, consigned: 5 } })
    expect(consignPills(next.market, 1)).toMatchObject({ remaining: 1, sold: 0, net: 0 })
    expect(consignPills(initialPillMarket('西山'), 1).gross).toBe(24)
    expect(origin.sold).toBe(0)
  })
})
