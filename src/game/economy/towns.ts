import { whole } from './units'

export const TOWNS = {
  南岸: { base: 12, need: 20 },
  北岸: { base: 13, need: 24 },
  西山: { base: 15, need: 16 },
} as const
export type Town = keyof typeof TOWNS
export const PRICES = { 草: 2, 枝: 3, 矿: 5, 青丹: 18, 参: 6, 寒莲: 24, 晶: 30, 普通器: 72 } as const
export const REFERENCE_BASKET = PRICES.草 * 2 + PRICES.枝 + PRICES.矿

// Whole-stone quotes are rounded half up once, not once per multiplier.
export function quotePrice(base: number, stock: number, need: number, grade: '普' | '上' | '仙' = '普',
  willingness = Number.MAX_SAFE_INTEGER) {
  whole(need, 'need', 1)
  whole(stock, 'stock')
  const supply = stock < need ? 125 : stock > 3 * need ? 85 : 100
  const quality = { 普: 100, 上: 125, 仙: 160 }[grade]
  const price = whole(whole(base, 'base', 1) * supply * quality + 5000, 'quote')
  return Math.min(Math.floor(price / 10000), whole(willingness, 'willingness'))
}

export function basketPrice(town: Town, stock: number) {
  const { base, need } = TOWNS[town]
  return quotePrice(base, stock, need)
}

export type Demand = {
  target: number
  safety: number
  usable: number
  inbound: number
  guaranteed: number
  cash: number        // unlocked
  space: number       // free after all earlier commitments
  price: number
}

export function newDemand(d: Demand) {
  const target = whole(whole(d.target) + whole(d.safety))
  const covered = whole(whole(d.usable) + whole(d.inbound) + whole(d.guaranteed))
  return Math.min(Math.max(0, target - covered), whole(d.space), Math.floor(whole(d.cash) / whole(d.price, 'price', 1)))
}

type Reservation = {
  town: Town
  kind: '篮' | '丹'
  hours: number       // fully settled before the opening
  served: number      // cumulative delivered, not orders or offers
  shortfall: number   // current need, never the backlog
  policy: number
  stock: number
  locked: number
  cash: number        // uncommitted household cash
  willing: boolean
  renewed: boolean
}

// M2.5: a bilateral, cash-backed purchase, not a price cap on the remaining market.
export function reserveStaples(r: Reservation) {
  const { need, base } = TOWNS[r.town]
  const stock = whole(whole(r.stock) - whole(r.locked), 'unlocked stock')
  const due = whole(whole(r.hours) * need)
  const quantity = Math.min(need, whole(r.shortfall), whole(r.policy), stock, Math.floor(whole(r.cash) / base))
  const eligible = r.kind === '篮' && r.willing && r.renewed && r.hours >= 2 && whole(r.served) < due
  const reserved = eligible ? quantity : 0
  return { reserved, paid: reserved * base }
}

export type Shock = { policy: number; mint: number; sink: number; quota: number; hours?: number }

// Python round(x, 3) uses nearest-even on the binary input. A *true*
// halfway point (odd/2000) is binary-exact only after cancelling 125,
// i.e. odd/16. A value like 99.7375 is slightly below its decimal tie.
export function satisfactionRate(served: number, due: number) {
  const percent = whole(served) * 100 / whole(due, 'due', 1)
  if (percent > 100) throw RangeError('served above demand')
  if ((percent * 16) % 2 === 1) {
    const lower = Math.floor(percent * 1000)
    return (lower + lower % 2) / 1000
  }
  return Number(percent.toFixed(3))
}

// V3, 西山. Stocks, wages and all three purses carry across hours. The CSV is
// independent reference data; none of it is read by this simulation.
export function simulateShock({ policy, mint, sink, quota, hours = 12000 }: Shock) {
  const town = '西山'
  const { need, base } = TOWNS[town]
  whole(hours, 'hours', 1)
  whole(policy, 'policy')
  whole(quota, 'quota')
  if (whole(sink, 'sink') > 100) throw RangeError('sink > 100%')
  const inflow = Math.floor(whole(whole(mint) * (100 - sink)) / 100)
  const initial = 10000
  const expected = whole(initial * 3 + hours * inflow)
  const opening = 2 * need
  let buyer = initial, cash = initial, producer = initial
  let stock = opening, capacity: number = need
  let served = 0, held = 0, made = 0, paid = 0, reserved = 0, maxPrice = 0

  for (let h = 0; h < hours; h++) {
    buyer += inflow
    stock += capacity
    made += capacity
    const wages = Math.min(producer, need * base)
    producer -= wages
    cash += wages

    const prior = reserveStaples({ town, kind: '篮', hours: h, served, shortfall: need, policy,
      stock, locked: 0, cash, willing: true, renewed: true })
    reserved += prior.reserved
    stock -= prior.reserved
    producer += prior.paid
    cash -= prior.paid

    const openingPrice = basketPrice(town, stock)
    const bought = Math.min(stock, quota, Math.floor(buyer / openingPrice))
    stock -= bought
    held += bought
    buyer -= bought * openingPrice
    producer += bought * openingPrice

    // Reprice after the outsider's purchase, even if there is nothing left.
    const localPrice = basketPrice(town, stock)
    maxPrice = Math.max(maxPrice, openingPrice, localPrice)
    const local = Math.min(stock, need - prior.reserved, Math.floor(cash / localPrice))
    stock -= local
    served += prior.reserved + local
    cash -= local * localPrice
    producer += local * localPrice
    paid += prior.paid + local * localPrice
    if ((h + 1) % 6 === 0) {
      const change = stock < need ? 1 : stock > 2 * need ? -1 : 0
      capacity = Math.max(1, Math.min(2 * need, capacity + change))
    }
  }
  const total = cash + producer + buyer
  if (total !== expected || opening + made !== stock + served + held) throw Error('district conservation')
  return { satisfaction: satisfactionRate(served, hours * need),
    paid, held, buyer, total, maxPrice, basketsPerHour: Math.floor(60 / maxPrice),
    reserved, served, made, stock, cash, producer, hours }
}
