import { identity, unique, whole } from './units'

export const WEIGHTS = { 草: 1, 材料: 1, 丹: 2, 整器: 8, 奇珍: 12, 石袋: 1 } as const
export const DURATION = { 同岸: 900, 过江: 1800, 远海: 7200 } as const
const CAPACITY = 20
const INTERVAL = 900
const FARE = 6

// One physical lot per ticket; a 石袋 is at most 100 loose stones.
export type Cargo = { id: string; owner: string; good: keyof typeof WEIGHTS; quantity: number; ready: number }
export type Route = keyof typeof DURATION
type Load = Cargo & { weight: number }
type Interruption = { since: number; until: number; action: '退运' | '驿存' | '绕路' }
export type Voyage = {
  route: Route
  depart: number
  arrive: number
  weight: number
  fee: number
  loads: Load[]
  shares: { owner: string; weight: number; fee: number }[]
  interruption: Interruption | null
}

function apportion(weights: Map<string, number>, weight: number) {
  const shares = Array.from(weights, ([owner, n]) => ({ owner, weight: n, fee: Math.floor(n * FARE / weight) }))
  shares[0].fee += FARE - shares.reduce((sum, s) => sum + s.fee, 0)
  return shares
}

function manifest(route: Route, depart: number, loads: Load[], prepaid: Set<string>): Voyage {
  const totals = new Map<string, number>()
  let weight = 0
  for (const load of loads) {
    totals.set(load.owner, (totals.get(load.owner) ?? 0) + load.weight)
    weight += load.weight
  }
  // Aggregate by actual beneficiary before division. Map preserves first booking.
  const shares = apportion(totals, weight)
  for (const share of shares) if (prepaid.has(share.owner)) share.fee = 0
  const fee = shares.reduce((sum, s) => sum + s.fee, 0)
  return { route, depart, arrive: whole(depart + DURATION[route]), weight, fee, loads, shares, interruption: null }
}

// Plan the complete pending queue for this route at once. Equal readiness uses
// the supplied booking order. A paid round-trip leg covers the one return cabin,
// not a second departure and not somebody else's cargo in the same cabin.
export function scheduleBoats(tickets: readonly Cargo[], route: Route, roundTrip?: Voyage) {
  const trips: Voyage[] = []
  const prepaid = new Set<string>()
  if (roundTrip) {
    if (roundTrip.route !== route || roundTrip.interruption || roundTrip.fee !== FARE) throw Error('invalid return leg')
    for (const s of roundTrip.shares) prepaid.add(s.owner)
  }
  unique(tickets.map(t => t.id))
  let loads: Load[] = [], space = CAPACITY, depart = 0
  function close() {
    if (loads.length) trips.push(manifest(route, depart, loads, prepaid))
    prepaid.clear()
    loads = []
    space = CAPACITY
  }
  for (const ticket of [...tickets].sort((a, b) => a.ready - b.ready)) {
    identity(ticket.owner)
    const unit = whole(WEIGHTS[ticket.good], 'weight', 1)
    let left = whole(ticket.quantity, 'quantity', 1)
    const ready = Math.max(whole(ticket.ready, 'ready'), roundTrip?.arrive ?? 0)
    const first = whole((Math.floor(ready / INTERVAL) + 1) * INTERVAL)
    if (first > depart) {
      if (loads.length) close()
      depart = first
    }
    while (left) {
      const quantity = Math.min(left, Math.floor(space / unit))
      if (!quantity) {
        close()
        depart = whole(depart + INTERVAL)
        continue
      }
      const weight = quantity * unit
      loads.push({ ...ticket, quantity, weight })
      space -= weight
      left -= quantity
    }
  }
  close()
  return trips
}

export function closeRoute(v: Voyage, input: {
  since: number; latest: number; safeReturn: boolean; detourBudget?: number
}): Voyage {
  const since = whole(input.since)
  const latest = whole(input.latest)
  if (v.interruption || since < v.depart || since >= v.arrive || latest < since) throw Error('not an open crossing')
  const duration = DURATION[v.route]
  const waited = whole(since + duration)
  if (whole(input.detourBudget ?? 0) >= FARE && waited + duration <= latest) {
    const extra = apportion(new Map(v.shares.map(s => [s.owner, s.weight])), v.weight)
    const shares = v.shares.map((s, i) => ({ ...s, fee: s.fee + extra[i].fee }))
    return { ...v, arrive: waited + duration, fee: v.fee + FARE, shares,
      interruption: { since, until: waited, action: '绕路' } }
  }
  const until = Math.max(waited, latest)
  const action = input.safeReturn ? '退运' : '驿存'
  return { ...v, arrive: input.safeReturn ? whole(until + duration) : until, interruption: { since, until, action } }
}

export function voyageStatus(v: Voyage, now: number) {
  if (whole(now) < v.depart) return '待发'
  const block = v.interruption
  if (block && now >= block.since) {
    if (now < block.until) return '候航'
    if (block.action === '驿存') return '驿存'
    if (block.action === '退运') return now < v.arrive ? '退运' : '返仓'
  }
  return now < v.arrive ? '在途' : '到岸'
}

// A projection, never an additive credit. Re-reading an arrival does not duplicate it.
export function cargoBalance(trips: readonly Voyage[], id: string, now: number) {
  let locked = 0, delivered = 0, returned = 0
  for (const trip of trips) {
    const status = voyageStatus(trip, now)
    for (const load of trip.loads) {
      if (load.id !== id) continue
      if (status === '到岸') delivered += load.quantity
      else if (status === '返仓') returned += load.quantity
      else locked += load.quantity
    }
  }
  return { locked, delivered, returned }
}
