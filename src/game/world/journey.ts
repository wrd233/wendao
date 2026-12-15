import { ms } from '../contracts'
import { calendarAt } from '../time'
import type { Voyage } from '../economy'
import {
  WORLD_PLACES, WORLD_ROADS, joins, worldCount, worldPlace, type WorldPair, type WorldRoad,
  type WorldSeason, type WorldSpeed,
} from './map'

export type JourneyGate = Readonly<{
  ends: WorldPair
  known: boolean
  sameRealm: boolean
  connected: boolean
  open: boolean
  allowed: readonly [boolean, boolean]
  payAt: string // Actual stock at ONE end, never a global wallet.
}>
type Stores = Readonly<Record<string, number>>
type Conditions = Readonly<{
  speed?: WorldSpeed
  season?: WorldSeason // Present season at the starting instant; absent = C1 world clock.
  blocked?: readonly WorldPair[]
  unsafe?: readonly WorldPair[]
  gates?: readonly JourneyGate[]
  cancelledSailings?: readonly number[] // Absolute departure times (ms).
}>
export type JourneyRequest = Conditions & Readonly<{ from: string; to: string; startMs: number; stores?: Stores }>
export type JourneyLeg = Readonly<{
  from: string; to: string; kind: WorldRoad['kind'] | 'gate'
  startMs: number; waitMs: number; arrivalMs: number; durationMs: number
  edgeMs: number; unsafe: boolean; debitAt?: string
}>
export type JourneyPlan = Readonly<{
  from: string; to: string; startMs: number; arrivalMs: number; durationMs: number
  legs: readonly JourneyLeg[]
}>
export type JourneyState = Readonly<{
  nowMs: number
  at: string | null
  trip?: JourneyPlan | null
  stores?: Stores
}>

const seasonMs = 10_800_000
const seasonOrder: readonly WorldSeason[] = ['春', '夏', '秋', '冬']
const rank = new Map(WORLD_PLACES.map((p, index) => [p.id, String(index).padStart(2, '0')]))
const outgoing = new Map(WORLD_PLACES.map(place => [place.id,
  WORLD_ROADS.filter(r => r.from === place.id || r.to === place.id)]))

function checkLocation(from: string, to: string, t: number) {
  worldPlace(from)
  worldPlace(to)
  worldCount(t)
}

function itinerary(from: string, startMs: number, legs: readonly JourneyLeg[]): JourneyPlan {
  const last = legs.at(-1)
  const arrivalMs = last?.arrivalMs ?? startMs
  return { from, to: last?.to ?? from, startMs, arrivalMs, durationMs: arrivalMs - startMs, legs }
}

function leg(from: string, to: string, kind: JourneyLeg['kind'], startMs: number, waitMs: number,
  travel: number, unsafe: boolean, debitAt?: string): JourneyLeg {
  const durationMs = worldCount(waitMs + travel)
  return { from, to, kind, startMs, arrivalMs: worldCount(startMs + durationMs), durationMs,
    waitMs, edgeMs: travel, unsafe, ...(debitAt && { debitAt }) }
}

function sailingWait(start: number, cancelled: readonly number[]) {
  // M3 and G13: ready at the cutoff means the *next* departure.
  let depart = worldCount(start - start % 900_000 + 900_000)
  while (cancelled.includes(depart)) depart = worldCount(depart + 900_000)
  return depart - start
}

// Actual seat on a G13 cargo voyage, not the 600 s passenger ferry. No copies
// of, or title to, any of its loads enter the passenger's account.
export function journeyWithBoat(from: string, to: string, startMs: number, ship: Voyage): JourneyPlan {
  checkLocation(from, to, startMs)
  const water = WORLD_ROADS.some(r => r.kind === 'water' && joins([r.from, r.to], from, to))
    || joins(['芦津', '北岸'], from, to)
  const depart = worldCount(ship.depart * 1000), arrive = worldCount(ship.arrive * 1000)
  if (!water || ship.route !== '过江' || ship.interruption || startMs >= depart || arrive <= depart) {
    throw RangeError('no valid booked crossing')
  }
  return itinerary(from, startMs, [leg(from, to, 'water', startMs, depart - startMs, arrive - depart, false)])
}

type Label = { at: string; t: number; risk: number; order: string; used: Stores; legs: JourneyLeg[] }
function compare(a: Label, b: Label) {
  return a.t - b.t || a.risk - b.risk || (a.order < b.order ? -1 : a.order > b.order ? 1 : 0)
}
// A faster unsafe approach can tie a later safe one at a ferry. Keep both
// alternatives, and never discard a path that leaves a gate's actual reserve free.
function dominates(a: Label, b: Label) {
  return a.t <= b.t && (a.risk < b.risk || (a.risk === b.risk && a.order <= b.order))
    && Object.entries(a.used).every(([key, n]) => n <= (b.used[key] ?? 0))
}

function route(request: JourneyRequest, post: boolean): JourneyPlan {
  const { from, to, startMs, speed = 1, gates = [], stores = {}, blocked = [], unsafe = [],
    cancelledSailings = [] } = request
  checkLocation(from, to, startMs)
  if (![1, 2, 4, 8, 12].includes(speed)) throw RangeError('invalid flying speed')
  const season = seasonOrder.indexOf(request.season ?? calendarAt(ms(BigInt(startMs))).season)
  if (season < 0) throw RangeError('unknown season')
  for (const [a, b] of [...blocked, ...unsafe]) checkLocation(a, b, startMs)
  for (const t of cancelledSailings) worldCount(t)
  for (const { ends: [a, b], payAt } of gates) {
    checkLocation(a, b, startMs)
    if (a === b || (payAt !== a && payAt !== b)) throw RangeError('gate stock must be at one end')
    worldCount(stores[payAt] ?? 0)
  }
  const initial: Label = { at: from, t: startMs, risk: 0, order: '', used: {}, legs: [] }
  const queue: Label[] = [initial]
  const known = new Map<string, Label[]>([[from, [initial]]])
  while (queue.length) {
    queue.sort(compare)
    const current = queue.shift()!
    const { at, t, legs } = current
    if (!known.get(at)!.includes(current)) continue
    if (at === to) return itinerary(from, startMs, legs)
    function visit(next: string, kind: JourneyLeg['kind'], travel: number, wait = 0, debitAt?: string) {
      if (legs.some(l => l.from === next) || blocked.some(p => joins(p, at, next))) return
      const danger = unsafe.some(p => joins(p, at, next))
      const step = leg(at, next, kind, t, wait, travel, danger, debitAt)
      const used = debitAt ? { ...current.used, [debitAt]: (current.used[debitAt] ?? 0) + 1 } : current.used
      if (debitAt && used[debitAt] > (stores[debitAt] ?? 0)) return
      const candidate: Label = { at: next, t: step.arrivalMs, risk: current.risk + Number(danger),
        order: current.order + rank.get(next), used, legs: [...legs, step] }
      const prior = known.get(next) ?? []
      if (prior.some(label => dominates(label, candidate))) return
      known.set(next, [...prior.filter(label => !dominates(candidate, label)), candidate])
      queue.push(candidate)
    }
    for (const edge of outgoing.get(at)!) {
      const next = edge.from === at ? edge.to : edge.from
      if (post) {
        // Relay stations cover permanent roads only; no passenger fares, gate
        // credentials or seasonal access can accelerate an ordinary letter.
        if (!edge.season) visit(next, edge.kind, worldPlace(at).province === worldPlace(next).province ? 120_000 : 600_000)
      } else if (edge.season) {
        const elapsed = Math.floor(t / seasonMs) - Math.floor(startMs / seasonMs)
        if (seasonOrder[(season + elapsed) % 4] === edge.season) visit(next, 'path', edge.baseMs)
      } else if (edge.kind === 'water') {
        visit(next, 'water', edge.baseMs, sailingWait(t, cancelledSailings))
      } else {
        visit(next, 'land', Math.ceil(edge.baseMs / speed))
      }
    }
    if (!post) for (const g of gates) {
      const [a, b] = g.ends
      if ((at === a || at === b) && g.known && g.connected && g.open && g.sameRealm && g.allowed[0] && g.allowed[1]) {
        visit(at === a ? b : a, 'gate', 10_000, 0, g.payAt)
      }
    }
  }
  throw RangeError('no open route')
}

export function planJourney(request: JourneyRequest) {
  return route(request, false)
}

export function messengerRoute(from: string, to: string, startMs = 0, blocked: readonly WorldPair[] = []) {
  return route({ from, to, startMs, blocked }, true)
}

function spend(stores: Stores, point: string): Stores {
  if (worldCount(stores[point] ?? 0) < 1) throw RangeError('gate stock depleted')
  return { ...stores, [point]: stores[point] - 1 }
}

// A plan is never an input command: re-plan from this body's actual position.
// Crossing a gate consumes only on entry; repeating an advance cannot pay twice.
export function startJourney(body: JourneyState, intent: Conditions & { to: string }): JourneyState {
  if (!body.at || body.trip) throw Error('already travelling')
  const trip = planJourney({ ...intent, from: body.at, startMs: body.nowMs, stores: body.stores })
  const first = trip.legs[0]
  if (!first) return body
  const stores = first.debitAt ? spend(body.stores ?? {}, first.debitAt) : body.stores
  return { ...body, trip, at: first.waitMs ? body.at : null, ...(stores && { stores }) }
}

function currentLeg(trip: JourneyPlan, nowMs: number) {
  const active = trip.legs.find(l => l.startMs <= nowMs && nowMs < l.arrivalMs)
  if (!active) throw RangeError('invalid journey cursor')
  return active
}

export function advanceJourney(body: JourneyState, nowMs: number): JourneyState {
  if (worldCount(nowMs) < worldCount(body.nowMs)) throw RangeError('cannot reverse world time')
  if (nowMs === body.nowMs) return body
  const trip = body.trip
  if (!trip) return { ...body, nowMs }
  let stores = body.stores
  for (const step of trip.legs) {
    if (step.debitAt && body.nowMs < step.startMs && step.startMs <= nowMs) {
      stores = spend(stores ?? {}, step.debitAt)
    }
  }
  const next = { ...body, nowMs, ...(stores && { stores }) }
  if (nowMs >= trip.arrivalMs) return { ...next, at: trip.to, trip: null }
  const active = currentLeg(trip, nowMs)
  return { ...next, at: nowMs < active.startMs + active.waitMs ? active.from : null }
}

export function redirectJourney(body: JourneyState, intent: Conditions & { to: string }): JourneyState {
  if (!body.trip) return startJourney(body, intent)
  if (body.at) return startJourney({ ...body, trip: null }, intent) // Waiting, not yet aboard.
  const active = currentLeg(body.trip, body.nowMs)
  const tail = planJourney({ ...intent, from: active.to, startMs: active.arrivalMs, stores: body.stores })
  return { ...body, trip: itinerary(active.from, active.startMs, [active, ...tail.legs]) }
}

export function turnBack(body: JourneyState): JourneyState {
  if (!body.trip) return body
  const step = currentLeg(body.trip, body.nowMs)
  const elapsed = step.edgeMs - (step.arrivalMs - body.nowMs)
  if (step.kind === 'water' && !body.at) throw Error('must reach a safe end first')
  if (elapsed <= 0) {
    if (step.kind === 'gate') throw Error('gate already entered')
    return { ...body, at: step.from, trip: null }
  }
  if (step.kind === 'gate' || step.kind === 'water') throw Error('must reach a safe end first')
  const back = leg(step.to, step.from, step.kind, body.nowMs, 0, elapsed, step.unsafe)
  return { ...body, trip: itinerary(step.to, body.nowMs, [{ ...back, edgeMs: step.edgeMs }]) }
}

export function interruptJourney(body: JourneyState, safeEnds: readonly string[]): JourneyState {
  if (!body.trip) return body
  const step = currentLeg(body.trip, body.nowMs)
  const remaining = step.arrivalMs - body.nowMs
  const endpoints = remaining * 2 >= step.edgeMs ? [step.from, step.to] : [step.to, step.from]
  const safe = endpoints.find(id => safeEnds.includes(id) && (!body.at || id === body.at))
  if (!safe) throw Error('no safe end on current edge')
  return { ...body, at: safe, trip: null }
}
