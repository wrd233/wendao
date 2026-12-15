import { micros, ms, type Remainder } from '../contracts'
import {
  REALMS, SMALL_CIRCUIT, TICKS, carry, familiarStep, growthAttention, growthView, least,
  newGateBook, newGrowth, restoreGateBook, setRoute, ticks, train, whole,
  type Aspect, type GateBook, type Growth, type Route,
} from '../cultivation'
import { accumulate, accrue, nextThreshold, untilWhole, workRate, type Quarters } from '../time'
import type { Fate } from './fate'
import { releaseSeal, type Seal } from './legacy'

export type Stage = Readonly<{ r: number; s: number }>
export type RoadPlan = Readonly<{
  target?: Stage
  startEarly?: boolean
  aspect?: Aspect
  route?: Route
  needsFate?: Fate
  emptyBoundary?: boolean
  useLaw?: boolean
}>
type Step = Readonly<{
  from: Stage; to: Stage; kind: '六穴' | '小重' | '过关'
  elapsedMs: number; qi: number; mind: number; protectedMind: number
  protectedCarry: Remainder
}>
export type Road = Readonly<{
  target: Stage; k: number; known: readonly number[]
  aspect: Aspect; route: Route | null; needsFate: Fate | null
  emptyBoundary: boolean; useLaw: boolean
  elapsedMs: number; recoveredAtMs: number | null
  status: 'await-fate' | 'running' | 'blocked' | 'recovered'; reason: string | null
  investedQi: number; qiCarry: Remainder
  protectedMind: number; mindCarry: Remainder
  steps: readonly Step[]
}>

const gates = [2, 4, 5, 6, 8, 9, 10]
export function stageOf({ r, s }: Stage): Stage { return { r, s } }
export function compareStage(a: Stage, b: Stage) { return a.r - b.r || a.s - b.s }
export function mortalStage(a: Stage) {
  return Number.isInteger(a.r) && a.r >= 0 && a.r < 11 &&
    Number.isInteger(a.s) && a.s >= 0 && a.s < REALMS[a.r].segments.length
}

export function insightCount(peak: Stage) {
  if (!mortalStage(peak)) throw Error('未证凡身阶位')
  return [6, 8, 9, 10].filter(r => peak.r >= r).length
}

/** Exact percentage, not a floating multiplier. No inheritance of supplies or elixirs. */
export function familiarPercent(r: number, k: number) {
  if (!Number.isInteger(r) || r < 0 || r > 10 || !Number.isInteger(k) || k < 0 || k > 4) {
    throw Error('熟路止于大乘，历世理解至多四类')
  }
  return REALMS[r].familiar * (100 + 45 * k)
}

export function startRoad(peak: Stage, known: readonly number[], old: GateBook, plan: RoadPlan): Road {
  const target = stageOf(plan.target ?? peak)
  if (!mortalStage(target) || compareStage(target, peak) > 0) throw Error('止境越过历世实绩')
  const aspect = plan.aspect ?? old.aspect ?? '混元'
  const waiting = !plan.startEarly || !!plan.needsFate || (aspect !== '混元' && !old.learned.includes(aspect))
  const done = target.r === 0
  return {
    target, k: insightCount(peak), known: [...known], aspect, route: plan.route ?? null,
    needsFate: plan.needsFate ?? null, emptyBoundary: !!plan.emptyBoundary, useLaw: !!plan.useLaw,
    elapsedMs: 0, recoveredAtMs: done ? 0 : null,
    status: done ? 'recovered' : waiting ? 'await-fate' : 'running',
    reason: done || !waiting ? null : '在等你选命',
    investedQi: 0, qiCarry: carry(0n), protectedMind: 0, mindCarry: carry(0n), steps: [],
  }
}

const period = ms(1_000_000_000n)

// The G03 unit here is 1 qi / 1 mind with rates in millionths per second.
// Each saved carry uses the same 4e9 denominator as Growth, including at 1/4 rate.
function add(previous: bigint, dt: number, rateMicro: number, speed: Quarters) {
  const part = accumulate(carry(previous), ms(BigInt(dt)), micros(BigInt(rateMicro)), period, speed)
  return previous - previous % TICKS + ticks(Number(part.whole.value), part.remainder)
}

function timeTo(total: bigint, current: bigint, rateMicro: number, speed: Quarters) {
  if (current >= total) return 0
  // Scale one G03 unit to this exact boundary, not one intermediate qi.
  const due = untilWhole({ unit: 'micro', numerator: String(current), denominator: String(total) },
    micros(BigInt(rateMicro) * 4n), ms(total), speed)
  return due ? Number(due.value) : Infinity
}

function authorization(road: Road, target: number, book: GateBook) {
  if (!road.known.includes(target)) return '没有这一关的旧证'
  if (target === 4 && road.aspect !== '混元' && !book.learned.includes(road.aspect)) return '新相未悟，停于丹前'
  if (target === 9 && (!road.emptyBoundary || !road.useLaw)) return '尚未预选空辟一尺与沿用旧法'
  return null
}

function idle(g: Growth, dt: number) {
  const cursor = growthAttention(g)
  return {
    ...g, elapsedMs: g.elapsedMs + dt,
    attention: accrue(cursor, cursor.settledAt, ms(BigInt(cursor.settledAt.value) + BigInt(dt))),
  }
}

function surplus(g: Growth, price: number, dt: number) {
  // The already dedicated progress is not a purse. Restore it only inside
  // ordinary training to route post-threshold earnings to D1 foundation/dew.
  const grown = train({ ...g, qi: price, qiCarry: carry(0n) }, dt)
  return { ...grown, qi: 0 }
}

function afterStop(g: Growth, road: Road, dt: number) {
  if (road.status === 'recovered') return train(g, dt)
  if (road.status !== 'blocked' || g.s !== 2 || road.investedQi !== REALMS[g.r].segments[g.s]) {
    return idle(g, dt)
  }
  return surplus(g, road.investedQi, dt)
}

export function stepRoad(g: Growth, book: GateBook, road: Road, seal: Seal | null, elapsedMs: number) {
  if (!Number.isSafeInteger(elapsedMs) || elapsedMs < 0 || !Number.isSafeInteger(g.elapsedMs + elapsedMs)) {
    throw Error('复境时长须为非负安全整数毫秒')
  }
  let left = elapsedMs
  while (left > 0 && road.status === 'running') {
    const { r, s } = g
    if (!mortalStage(g) || compareStage(g, road.target) >= 0) throw Error('熟路已越界')
    const row = REALMS[r]
    const opening = r === 1 && !SMALL_CIRCUIT.every(name => g.opened.includes(name))
    const price = opening ? SMALL_CIRCUIT.filter(name => !g.opened.includes(name)).length * 15 : row.segments[s]
    const last = !opening && s === row.segments.length - 1
    const gate = last && row.mindGate > 0
    const canGuard = road.target.r > r && road.known.includes(r + 1)
    const need = canGuard ? ticks(row.mindGate) : 0n
    const extraPercent = familiarPercent(r, road.k) - 100
    const extraQi = (opening ? REALMS[0] : row).rate100 * extraPercent * 100
    const extraMind = canGuard ? row.mind100 * extraPercent * 100 : 0
    const ordinary = growthView(g)
    if (g.batch || g.supply.fuel !== '静修' || (!g.fate && ordinary.external)) {
      throw Error('先修段只用自身，不代签外供或燃石')
    }
    const qiRate = ordinary.qiRateMicro + extraQi
    const qiBefore = ticks(road.investedQi, road.qiCarry) + ticks(g.qi, g.qiCarry)
    const protectedBefore = ticks(road.protectedMind, road.mindCarry)
    const cursor = growthAttention(g)
    const speed = workRate(cursor, cursor.settledAt)
    const limit = nextThreshold(cursor, cursor.settledAt)
    const toQi = timeTo(ticks(price), qiBefore, qiRate, speed)
    const toMind = gate ? timeTo(need, ticks(g.mind, g.mindCarry) + protectedBefore,
      ordinary.mindRateMicro + extraMind, speed) : 0
    // Cut when either resource first reaches its line. In particular, ordinary
    // qi after filling the last segment must still enter D1 while awaiting mind.
    const due = toQi && toMind ? Math.min(toQi, toMind) : Math.max(toQi, toMind)
    const dt = Math.min(left, due,
      limit ? Number(BigInt(limit.value) - BigInt(cursor.settledAt.value)) : Infinity)
    const invested = least(ticks(price), add(qiBefore, dt, qiRate, speed))
    g = !toQi && gate ? surplus(g, price, dt) : familiarStep({ ...g, qi: 0, qiCarry: carry(0n) }, dt)
    const actual = ticks(g.mind, g.mindCarry)
    const reserve = need > actual ? least(need - actual, add(protectedBefore, dt, extraMind, speed)) : 0n
    road = {
      ...road, elapsedMs: road.elapsedMs + dt, investedQi: whole(invested), qiCarry: carry(invested),
      protectedMind: whole(reserve), mindCarry: carry(reserve),
    }
    left -= dt
    if (invested < ticks(price) || (gate && actual + reserve < need)) {
      if (!dt) throw Error('复境切点未前进')
      continue
    }
    const from = stageOf(g)
    if (gate) {
      const reason = authorization(road, r + 1, book)
      if (reason) {
        road = { ...road, status: 'blocked', reason }
        break
      }
      book = restoreGateBook({ ...book, actor: g.actor }, r + 1, r === 3 ? road.aspect : undefined)
    }
    if (opening) {
      g = { ...g, opened: [...new Set([...g.opened, ...SMALL_CIRCUIT])], firstPath: g.firstPath ?? '气' }
    } else if (last) {
      g = {
        ...g, r: r + 1, s: 0, qi: g.foundation, qiCarry: g.foundationCarry, guard: 0,
        foundation: 0, foundationCarry: carry(0n),
      }
      if (g.r === 2 && road.route) g = setRoute(g, road.route)
      g = { ...g, attention: growthAttention(g) }
      if (seal && g.r >= seal.atRank) {
        g = releaseSeal(g, seal)
        seal = null
      }
    } else {
      g = { ...g, s: s + 1 }
    }
    const step: Step = {
      from, to: stageOf(g), kind: opening ? '六穴' : gate ? '过关' : '小重',
      elapsedMs: road.elapsedMs, qi: price, mind: g.mind,
      protectedMind: road.protectedMind, protectedCarry: road.mindCarry,
    }
    const hit = compareStage(g, road.target) === 0
    road = {
      ...road, steps: [...road.steps, step], investedQi: 0, qiCarry: carry(0n),
      protectedMind: last || hit ? 0 : road.protectedMind, mindCarry: last || hit ? carry(0n) : road.mindCarry,
      status: hit ? 'recovered' : 'running', recoveredAtMs: hit ? road.elapsedMs : null,
    }
  }
  if (left > 0) {
    g = afterStop(g, road, left)
    const gap = ticks(REALMS[g.r].mindGate) - ticks(g.mind, g.mindCarry)
    const reserve = gap > 0n ? least(gap, ticks(road.protectedMind, road.mindCarry)) : 0n
    road = { ...road, elapsedMs: road.elapsedMs + left, protectedMind: whole(reserve), mindCarry: carry(reserve) }
  }
  return { growth: g, gates: book, road, seal }
}

/** Trusted historical proof fixture for the E2 neutral counterfactual, not a player command. */
export function benchmarkRoad(r: number, s: number) {
  const peak = { r, s }
  if (r < 5 || !mortalStage(peak)) throw Error('请用有效的主动轮回旧峰')
  const known = gates.filter(n => n <= r)
  const road = startRoad(peak, known, newGateBook(), { startEarly: true, emptyBoundary: true, useLaw: true })
  const outcome = stepRoad(newGrowth(), newGateBook(), road, null, 3 * 3_600_000)
  const { recoveredAtMs, k, steps } = outcome.road
  if (recoveredAtMs === null) throw Error('三小时未复：' + outcome.road.reason)
  return { recoveredAtMs, k, steps }
}
