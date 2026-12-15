import { identity, ordered, unique, whole } from './units'
import type { Town } from './towns'

// One book per site, time and homogeneous good. owner is the ultimate
// beneficiary, not the shop sign. Distinct outlets can quote the same need.
type Quote = {
  id: string
  owner: string
  at: number
  contract?: boolean
  quantity: number
  price: number
}
export type Bid = Quote & { need: string; cash: number }
export type Purchase = { purchase: number; fee: number; samePlace: boolean; externalChange: boolean }
export type Ask = Quote & { lot: string; origin?: Purchase }
export type Fill = {
  bid: string
  ask: string
  buyer: string
  seller: string
  need: string
  lot: string
  quantity: number
  price: number
}

// Only an independent external event removes the cap, never the buyer's own shortage.
export function resaleLimit({ purchase, fee, bid, samePlace, externalChange }: Purchase & { bid: number }) {
  const cap = Math.max(0, whole(purchase) - whole(fee))
  return samePlace && !externalChange ? Math.min(cap, whole(bid)) : whole(bid)
}

function priority(a: Quote, b: Quote) {
  return Number(!!b.contract) - Number(!!a.contract) || a.at - b.at || ordered(a.id, b.id)
}

function agree<T>(index: Map<string, T>, key: string, value: T) {
  if (index.has(identity(key)) && index.get(key) !== value) throw RangeError('inconsistent claims on ' + key)
  index.set(key, value)
}

// All aliases of a need, lot or wallet share one remaining balance. Returned
// quotes are the next book, including exhausted orders, not a fresh forecast.
export function clearMarket(bids: readonly Bid[], asks: readonly Ask[]) {
  const cash = new Map<string, number>()
  const buyers = new Map<string, string>()
  const demand = new Map<string, number>()
  const sources = new Map<string, string>()
  const goods = new Map<string, number>()
  unique([...bids, ...asks].map(q => q.id))
  for (const q of [...bids, ...asks]) {
    identity(q.owner)
    whole(q.at)
    whole(q.price)
    whole(q.quantity)
  }
  for (const b of bids) {
    agree(cash, b.owner, whole(b.cash))
    agree(buyers, b.need, b.owner)
    agree(demand, b.need, b.quantity)
  }
  for (const a of asks) {
    const cap = a.origin ? resaleLimit({ ...a.origin, bid: Number.MAX_SAFE_INTEGER }) : Number.MAX_SAFE_INTEGER
    agree(sources, a.lot, JSON.stringify([a.owner, cap]))
    agree(goods, a.lot, a.quantity)
  }

  const queue = [...asks].sort((a, b) => a.price - b.price || priority(a, b))
  const fills: Fill[] = []
  let sold = 0, gross = 0
  for (const b of [...bids].sort((a, b) => b.price - a.price || priority(a, b))) {
    for (const a of queue) {
      if (!demand.get(b.need) || b.price < a.price) break
      if (a.owner === b.owner || !goods.get(a.lot)) continue
      const bid = a.origin ? resaleLimit({ ...a.origin, bid: b.price }) : b.price
      if (!bid || bid < a.price) continue
      // A zero floor means "take the bid", not a standing offer to give away.
      const askFirst = a.at < b.at || (a.at === b.at && priority(a, b) < 0)
      const price = a.price && askFirst ? a.price : bid
      const quantity = Math.min(demand.get(b.need)!, goods.get(a.lot)!, Math.floor(cash.get(b.owner)! / price))
      if (!quantity) continue
      demand.set(b.need, demand.get(b.need)! - quantity)
      goods.set(a.lot, goods.get(a.lot)! - quantity)
      cash.set(b.owner, cash.get(b.owner)! - quantity * price)
      sold = whole(sold + quantity)
      gross = whole(gross + quantity * price)
      fills.push({ bid: b.id, ask: a.id, buyer: b.owner, seller: a.owner, need: b.need, lot: a.lot, quantity, price })
    }
  }
  return {
    sold, gross, fills,
    bids: bids.map(b => ({ ...b, cash: cash.get(b.owner)!, quantity: demand.get(b.need)! })),
    asks: asks.map(a => ({ ...a, quantity: goods.get(a.lot)! })),
  }
}

type Ladder = readonly (readonly [quantity: number, price: number])[]

function orderBook(rows: Ladder, prefix: string) {
  return rows.map(([quantity, price], i): Bid => {
    const id = prefix + i
    return { id, owner: id, need: id, at: i, quantity, price, cash: whole(quantity * price) }
  })
}

export function matchLadder(rows: Ladder, batches: readonly number[], floor = 0) {
  let book = orderBook(rows, 'buyer:')
  let sold = 0, remaining = 0, gross = 0
  const fills: { price: number; quantity: number }[] = []
  for (const quantity of batches) {
    const trade = clearMarket(book, [{ id: 'ask', lot: 'lot', owner: 'seller', at: rows.length, quantity, price: floor }])
    book = trade.bids
    sold = whole(sold + trade.sold)
    remaining = whole(remaining + (quantity - trade.sold))
    gross = whole(gross + trade.gross)
    for (const fill of trade.fills) {
      const last = fills.at(-1)
      if (last?.price === fill.price) last.quantity += fill.quantity
      else fills.push({ price: fill.price, quantity: fill.quantity })
    }
  }
  return { sold, remaining, gross, fills }
}

export function buyout(input: { quantity: number; cash: number; stock: number; hourlySales: number;
  expectedPrice: number; floor?: number; origin?: Purchase }) {
  const bid = Math.floor(whole(whole(input.expectedPrice) * 4) / 5)
  const price = input.origin ? resaleLimit({ ...input.origin, bid }) : bid
  const capacity = Math.max(0, whole(whole(input.hourlySales) * 2) - whole(input.stock))
  const quantity = whole(input.quantity)
  const cash = whole(input.cash)
  const floor = whole(input.floor ?? 0)
  const sold = price && price >= floor ? Math.min(quantity, capacity, Math.floor(cash / price)) : 0
  const paid = sold * price
  return { price, sold, paid, remaining: quantity - sold, shopStock: input.stock + sold, shopCash: cash - paid }
}

export type Consignment = { ask: Ask; gross: number; commission: number }

export function settleConsignment(order: Consignment, bids: readonly Bid[]) {
  if (Math.ceil(whole(order.gross) / 20) !== whole(order.commission)) throw RangeError('commission mismatch')
  const trade = clearMarket(bids, [order.ask])
  const gross = whole(order.gross + trade.gross)
  const commission = Math.ceil(gross / 20)
  const fee = commission - order.commission
  return { order: { ask: trade.asks[0], gross, commission }, bids: trade.bids, fills: trade.fills,
    sold: trade.sold, remaining: trade.asks[0].quantity, gross: trade.gross, commission: fee, net: trade.gross - fee }
}

export function withdrawConsignment(order: Consignment, owner: string) {
  if (owner !== order.ask.owner) throw Error('not the consignor')
  const released = whole(order.ask.quantity)
  return { order: { ...order, ask: { ...order.ask, quantity: 0 } }, released }
}

export type PillMarket = {
  town: Town
  bids: Bid[]
  orders: Consignment[]
  gross: number
  commission: number
  consigned: number
  sold: number
}

// model/market.py river: the initial local medical round; a new screen must
// not replenish the ten buyers. Each user listing is a separate mandate.
export function initialPillMarket(town: Town): PillMarket {
  return { town, bids: orderBook([[4, 24], [6, 18]], town + ':医馆:'), orders: [],
    gross: 0, commission: 0, consigned: 0, sold: 0 }
}

export function consignPills(market: PillMarket, quantity: number, floor = 0) {
  const id = market.town + ':托卖:' + market.orders.length
  const ask = { id, lot: id, owner: '本人', at: market.orders.length + 2, quantity: whole(quantity, 'pill', 1), price: floor }
  const { bids, order, sold, remaining, gross, commission, net, fills } =
    settleConsignment({ ask, gross: 0, commission: 0 }, market.bids)
  const next: PillMarket = {
    town: market.town, bids, orders: [...market.orders, order], gross: whole(market.gross + gross),
    commission: whole(market.commission + commission), consigned: whole(market.consigned + remaining),
    sold: whole(market.sold + sold),
  }
  return { market: next, sold, remaining, gross, commission, net, fills }
}
