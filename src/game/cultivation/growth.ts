import { micros, ms, sequence, type PersonId, type WorldId } from '../contracts'
import type { Book } from '../assets'
import { newOrigin, recoverOrigin, type Origin } from './origin'
import {
  accumulate, advance, applyParticipation, begin, initialAttention, resume, untilWhole, workRate,
  type Attention, type Domain, type Quarters,
} from '../time'
import {
  BASE_SUPPLY, REALMS, carry, checkCount, least, replaceRow, ticks, whole,
  type CircuitPlan, type Growth, type Outlet,
} from './parameters'
import { followCircuit, hasCircuit, lockedMind, missingCost, rates, setCircuitPlan, spendGateMind } from './meridians'
import { burn, closeFuel, consumeDew, emptyBook, fuelQuote, grantStones, inventory, issueDew, openFuel } from './supplies'

export { originView, quoteOrigin, spendOrigin, setBodyExtension, startOriginCare, easeWound,
  type Origin, type LifeExtension, type OriginRisk } from './origin'
export { REALMS, TICKS, carry, whole, ticks, least,
  type Growth, type SupplyPlan, type Route, type Cycle, type Pattern, type CircuitPlan, type Outlet } from './parameters'
export { MERIDIANS, SMALL_CIRCUIT, hasCircuit, spendQi, reserveMind, spendMind, spendGateMind,
  deduce, setCircuitPlan, openMeridian, setCycle, setRoute, setPattern, deepen, meridianBenefits } from './meridians'
export { grantStones, grantCare, grantRelic, equippedRelics, grantTalisman, useTalisman,
  setSupply, fuelQuote, closeFuel, nourish, STONE_UNITS } from './supplies'

export type GrowthStart = Readonly<{
  actor?: PersonId; world?: WorldId; book?: Book; elapsedMs?: number; stones?: number; circuit?: CircuitPlan
  priorOrigin?: Origin; startingAge?: number
}>

export function newGrowth(options: GrowthStart = {}): Growth {
  const { world, actor = 'person:沈砚', elapsedMs = 0, stones = 75, circuit = '亲引' } = options
  const book = options.book ?? emptyBook(world ?? 'world:G11-仙途')
  if (world && world !== book.world.world) throw Error('非本世界的物账')
  const last = book.world.cursor.completed
  const earliest = last ? BigInt(last.at.value) + (last.stage > 5 ? 1n : 0n) : 0n
  const elapsed = BigInt(checkCount(elapsedMs))
  const at = ms(earliest > elapsed ? earliest : elapsed)
  const attention = { ...initialAttention(), settledAt: at, lastActive: at, effective: at }
  const zeros = () => REALMS.map(() => '0')
  const g: Growth = {
    actor, book, elapsedMs, origin: newOrigin(elapsedMs, options.priorOrigin, options.startingAge), epochMs: String(BigInt(at.value) - elapsed), attention, fate: null,
    r: 0, s: 0, qi: 20, qiCarry: carry(0n), mind: 10, mindCarry: carry(0n),
    guard: 0, lockedQi: 0, insight: 0, foundation: 0, foundationCarry: carry(0n),
    outlet: '凝露', dewResidue: zeros(), bodyResidue: zeros(), natural: zeros(), voluntary: 0,
    supply: BASE_SUPPLY, batch: null, fragments: 0, opened: [], firstPath: null, circuitPlan: circuit,
    route: null, cycle: null, depth: 0, pattern: '气',
  }
  const fresh = setCircuitPlan(g, circuit)
  return issueDew(checkCount(stones) ? grantStones(fresh, stones, '新身钱袋:' + book.world.version.value) : fresh, true)
}

export function growthAttention(g: Growth): Attention {
  const cap = { realm: REALMS[g.r].realm, traveler: g.fate === '岁华行者' }
  return applyParticipation(g.attention, g.attention.settledAt, { kind: 'cap', cap })
}

// Only accepted player activity resets P. Opening a tab or splitting train()
// does not, and advancing a known road cannot impersonate the player.
export function attendGrowth(g: Growth): Growth {
  const a = growthAttention(g)
  return { ...g, attention: applyParticipation(a, a.settledAt, { kind: 'active', reason: 'progress' }) }
}

export function foundationCap(r: number): number {
  return r < 10 && REALMS[r].mindGate ? Math.min(REALMS[r].q / 4, REALMS[r + 1].q / 5) : 0
}

export function setOutlet(g: Growth, outlet: Outlet): Growth {
  if (outlet !== '凝露' && outlet !== '淬体') throw Error('盈余只可指定一个去向')
  return { ...g, outlet }
}

const cost600 = (r: number) => ticks(6 * REALMS[r].rate100)
const current = (g: Growth) => ticks(g.qi, g.qiCarry)
const stored = (g: Growth) => ticks(g.foundation, g.foundationCarry)
const waiting = (g: Growth) => g.r === 1 && !hasCircuit(g)
const target = (g: Growth) => waiting(g) ? missingCost(g) : REALMS[g.r].segments[g.s] ?? 0

export function growthView(g: Growth) {
  const row = REALMS[g.r]
  const nextQi = target(g)
  const freeQi = g.qi - g.lockedQi
  const gapQi = Math.max(0, nextQi - freeQi)
  const locked = lockedMind(g)
  const naturalByRow = g.natural.map((n, i) => Number(BigInt(n) / (4n * cost600(i))))
  const naturalCount = naturalByRow.reduce((a, b) => a + b, 0)
  const x = naturalCount + g.voluntary
  const atGate = g.s === 2 && g.r < 11 && !gapQi && g.mind >= row.mindGate && hasCircuit(g)
  return {
    ...inventory(g), ...rates(g), nextQi, gapQi, atGate, freeQi, lockedMind: locked, availableMind: g.mind - locked,
    condensed: row.segments.slice(0, g.s).reduce((a, b) => a + b, 0),
    foundationCap: foundationCap(g.r), naturalByRow, naturalCount, bodyCount: x, bodyBonus: 0.12 * x / (24 + x),
  }
}

function recordNatural(g: Growth, amount: bigint): Growth {
  if (amount <= 0n || g.r === 11) return g
  const next = least(24n * 4n * cost600(g.r), BigInt(g.natural[g.r]) + amount)
  return { ...g, natural: replaceRow(g.natural, g.r, next) }
}

function overflow(g: Growth, amount: bigint): Growth {
  if (!amount) return g
  const total = stored(g) + amount
  const saved = least(total, ticks(foundationCap(g.r)))
  g = { ...g, foundation: whole(saved), foundationCarry: carry(saved) }
  if (total === saved) return g
  const key = g.outlet === '凝露' ? 'dewResidue' : 'bodyResidue'
  const extra = total - saved + BigInt(g[key][g.r])
  const unit = cost600(g.r)
  const n = Number(extra / unit)
  g = { ...g, [key]: replaceRow(g[key], g.r, extra % unit) }
  if (key === 'bodyResidue') return { ...g, voluntary: checkCount(g.voluntary + n) }
  // G03 cuts at each issued drop so its G04 origin time and lot identity are
  // independent of the caller's split points.
  if (n > 1) throw Error('错过凝露到线点')
  return n ? issueDew(g) : g
}

const withQi = (g: Growth, n: bigint): Growth => ({ ...g, qi: whole(n), qiCarry: carry(n) })

// Input has already paid for its current segment. Carry across small levels,
// or close the old rate at an automatic row transition (0, 2, 6).
function settleSegment(g: Growth): Growth {
  while (g.r < 11 && !waiting(g)) {
    const cost = target(g)
    if (g.qi - g.lockedQi < cost || g.s === 2) break
    if (REALMS[g.r].segments.length === 1) {
      g = { ...closeFuel(g), r: g.r + 1, s: 0, qi: g.qi - cost }
    } else {
      g = { ...g, s: g.s + 1, qi: g.qi - cost }
    }
  }
  return followCircuit(g)
}

function earn(g: Growth, incoming: bigint): Growth {
  if (g.r === 11) return withQi(g, current(g) + incoming)
  const before = current(g)
  const cap = ticks(target(g))
  if ((waiting(g) || (g.s !== 2 && g.lockedQi)) && before >= cap) return g
  const accepted = least(incoming, cap - before)
  if (waiting(g)) {
    // Under manual control wait at the six unpaid prices; retain the exact
    // fraction from the crossing millisecond, not subsequent idle production.
    return followCircuit(withQi(recordNatural(g, incoming), before + incoming))
  }
  if (g.s === 2) {
    const full = withQi(recordNatural(g, accepted), before + accepted)
    return overflow(full, incoming - accepted)
  }
  if (g.lockedQi) return withQi(recordNatural(g, accepted), before + accepted)
  return settleSegment(withQi(recordNatural(g, incoming), before + incoming))
}

// A reservation changes what can be drawn, not the biological capacity.
// Releasing a lock can therefore complete an already full automatic step.
export function reserveQi(g: Growth, amount: number): Growth {
  if (checkCount(amount) > g.qi) throw Error('不能预留未得之气')
  return settleSegment({ ...g, lockedQi: amount })
}

export function useDew(g: Growth): Growth {
  const row = REALMS[g.r]
  const room = g.lockedQi ? target(g) : row.segments.slice(g.s).reduce((a, b) => a + b, 0)
  const remaining = ticks(room) - current(g)
  if (remaining <= 0n || waiting(g) || g.r === 11) throw Error('本阶没有可补的缺口')
  const credit = least(remaining, cost600(g.r) / 5n)
  return settleSegment(withQi(consumeDew(g), current(g) + credit))
}

/** Resource side of a successful D2 decision; the gate engine owns evidence, mirror and thunder. */
export function landGate(g: Growth, mindSpent = 0): Growth {
  if (g.r >= 10 || !growthView(g).atGate) throw Error('未具普通落境资格')
  const paid = closeFuel(spendGateMind(g, mindSpent))
  const injection = stored(paid)
  const next = settleSegment(withQi({
    ...paid, r: g.r + 1, s: 0, guard: 0, foundation: 0, foundationCarry: carry(0n),
  }, injection))
  return { ...next, attention: growthAttention(next) }
}

function threshold(g: Growth): bigint | null {
  if (g.r === 11) return null
  if (waiting(g)) {
    const need = g.circuitPlan === '亲引' ? missingCost(g) : Math.min(15 + g.lockedQi, missingCost(g))
    const gap = ticks(need) - current(g)
    return gap > 0n ? gap : null
  }
  const gap = ticks(target(g)) - current(g)
  if (gap > 0n) return gap
  if (g.s !== 2 || g.outlet === '淬体') return null
  return ticks(foundationCap(g.r)) - stored(g) + cost600(g.r) - BigInt(g.dewResidue[g.r])
}

function until(g: Growth, quarters: Quarters) {
  const gap = threshold(g)
  if (!gap || !quarters) return null
  // A progress token is worth precisely the outstanding tick count.
  return untilWhole(carry(0n), micros(4n * BigInt(rates(g).qiRateMicro)), ms(gap), quarters)
}

/** Next resource boundary at the current rate. External supply changes and attention bands may cut earlier. */
export function nextBoundaryMs(g: Growth): number | null {
  const a = growthAttention(g)
  const rate = workRate(a, a.settledAt)
  const delta = until(g, rate)
  const fuel = rate ? fuelQuote(g).duration || Infinity : Infinity
  const next = Math.min(delta ? Number(delta.value) : Infinity, fuel)
  return Number.isFinite(next) ? checkCount(next) : null
}

const period = ms(1_000_000_000n)

function elapse(g: Growth, delta: number, rate: Quarters, protectedRoad: boolean): Growth {
  if (!rate) return { ...closeFuel(g), elapsedMs: g.elapsedMs + delta }
  const { mindRateMicro, qiRateMicro, mindCap, fuel } = rates(g)
  const duration = ms(BigInt(delta))
  const breath = accumulate(g.qiCarry, duration, micros(BigInt(qiRateMicro)), period, rate)
  const thought = accumulate(g.mindCarry, duration, micros(BigInt(mindRateMicro)), period, rate)
  const gained = ticks(Number(breath.whole.value), breath.remainder) - ticks(0, g.qiCarry)
  const mind = Math.min(mindCap, g.mind + Number(thought.whole.value))
  const after = burn({
    ...g, elapsedMs: g.elapsedMs + delta, origin: recoverOrigin(g.origin, delta, rate),
    mind, mindCarry: mind === mindCap ? carry(0n) : carry(ticks(0, thought.remainder)),
  }, delta, fuel)
  // E2 owns its restricted segment. Neither the bonus nor the ordinary part
  // backing it may also become free qi, foundation or dew.
  return protectedRoad ? recordNatural(after, gained) : earn(after, gained)
}

function advanceGrowth(input: Growth, elapsedMs: number, protectedRoad: boolean): Growth {
  checkCount(elapsedMs)
  checkCount(input.elapsedMs + elapsedMs)
  if (!elapsedMs) return input
  const attention = growthAttention(input)
  const start = BigInt(attention.settledAt.value)
  if (start !== BigInt(input.epochMs) + BigInt(input.elapsedMs)) throw Error('修炼时钟不一致')
  const end = ms(start + BigInt(elapsedMs))
  const prepare = (g: Growth, a: Attention) =>
    protectedRoad || !workRate(a, a.settledAt) ? closeFuel(g) : openFuel(g)
  const state = prepare(protectedRoad ? input : followCircuit(input), attention)
  const anchor = state.book.world
  const draft = begin({
    anchor, state, attention, command: {
      world: anchor.world, operation: `op:G11-工时-${start}`, seen: anchor.version, actor: state.actor,
      authority: { kind: 'direct', basis: '已选修炼安排' },
      input: { action: '修炼', at: end, subject: 'batch:G11-吐纳', quantity: null },
    },
  })
  const domain: Domain<Growth> = {
    boundary(view) {
      if (protectedRoad) return null
      const g = view.state
      const boundary = until(g, workRate(view.attention, view.through))
      const remaining = g.batch ? g.batch.endsAt - g.elapsedMs : Infinity
      const step = Math.min(remaining, boundary ? Number(boundary.value) : Infinity)
      if (!Number.isFinite(step)) return null
      const at = ms(BigInt(view.through.value) + BigInt(checkCount(step, 1)))
      return { at, stage: 2, sequence: sequence(0n), event: `event:G11-工时-${at.value}`, action: '修炼到线' }
    },
    elapse(view, to, rate) {
      const delta = Number(BigInt(to.value) - BigInt(view.through.value))
      return { state: elapse(view.state, delta, rate, protectedRoad) }
    },
    react(view) {
      const g = view.state
      return {
        state: view.through.value === end.value ? g : prepare(g, view.attention),
        detail: {
          subject: 'batch:G11-吐纳', kind: 'control', where: '仙山', condition: '修炼到线',
          effect: REALMS[g.r].name + '·' + g.s, cost: '按本段实际承载结算', knownBy: [g.actor],
        },
      }
    },
  }
  let result = advance(draft, end, domain)
  while (result.kind === 'paused') result = resume(result.checkpoint, domain)
  return { ...result.draft.state, attention: result.draft.attention }
}

export const train = (g: Growth, elapsedMs: number) => advanceGrowth(g, elapsedMs, false)
export const familiarStep = (g: Growth, elapsedMs: number) => advanceGrowth(g, elapsedMs, true)
