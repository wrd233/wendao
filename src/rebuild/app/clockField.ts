import { reconcile } from '../../game/assets'
import { idle, inspectCave } from '../../game/cave'
import {
  ms, pieces, sequence, type Millis, type OperationId, type Remainder,
} from '../../game/contracts'
import { grantStones, setSupply, type Growth } from '../../game/cultivation'
import { initial, order, type Firing } from '../../game/production'
import {
  accumulate, advance, begin, nextSecond, nextThreshold, resume, untilWhole, workRate,
  type Attention, type Domain, type Scheduled,
} from '../../game/time'
import { ensure } from '../storage'
import { count, pharmacy } from './activitiesBook'
import type { ClockStep } from './clock'
import { automatic, applyFarmBook, emptyField, freeGrass, plantOrder } from './clockLedger'
import type { Grand } from './grand'
import { personalPaused } from './personal'
import type { Game } from './world'

type Player = Omit<Grand, 'evening'>
export type FieldAction = { kind: 'field'; mode: 'plant' | 'stop' | 'resume' }
export type ClockField = Readonly<{
  plantedAt: number | null; consent: OperationId | null; automatic: boolean
  carry: Remainder; stoneCarry: Remainder
  harvested: number; completed: number
  pending: Firing | null; history: readonly Firing[]
}>

export function newField(): ClockField {
  return {
    plantedAt: null, consent: null, automatic: emptyField.state.automatic,
    carry: emptyField.state.journal.book.world.cursor.carries[0].remainder, stoneCarry: idle,
    harvested: 0, completed: 0, pending: null, history: [],
  }
}

function changeGrowth(game: Grand, growth: Growth): Grand {
  return { ...game, personal: { ...game.personal, self: { ...game.personal.self, growth } } }
}

function open(game: Pick<Grand, 'personal'>) {
  return game.personal.self.growth.r >= 2 && !personalPaused(game)
}

export function prepareCave(game: Grand) {
  if (!open(game)) return game
  const { external } = inspectCave(game.activities.board)
  ensure(external === 0 || external === 4 || external === 8, '稳修水路超额')
  const g = game.personal.self.growth
  return external === g.supply.environment ? game : changeGrowth(game, setSupply(g, { environment: external }))
}

export function actField(game: Grand, action: FieldAction, operation: OperationId): Grand {
  const field = game.field
  ensure(open(game), '先筑基安定，再交代灵田')
  if (action.mode !== 'stop') ensure(!game.activities.manual, '手炼尚未出炉')
  if (action.mode === 'plant') {
    ensure(field.plantedAt === null, '本田已经落种')
    const consent = plantOrder(game.personal.self.growth.book.world.world, operation)
    return { ...game, field: { ...field, plantedAt: game.time, consent, automatic: true }, latest: '已许自收，草足两株便开炉。' }
  }
  ensure(action.mode === 'stop' || action.mode === 'resume', '未知炉令')
  const automatic = action.mode === 'resume'
  ensure(field.plantedAt !== null && field.automatic !== automatic, '续炉安排未改变')
  return { ...game, field: { ...field, automatic, consent: operation },
    latest: automatic ? '按方续炉，留草够数即可开炉。' : '已撤续炉，原炉照约，仍收青灵草。' }
}

function speed(board: Player['activities']['board']) {
  const { rates, stonePerHour } = inspectCave(board)
  const find = (name: string) => pieces(BigInt(rates.find(r => r.id === name)?.speed ?? 0))
  return { growth: find('field'), furnace: find('furnace'), stones: pieces(BigInt(stonePerHour)) }
}

const hour = ms(3_600_000n)
const stamp = (n: number) => ms(BigInt(n))
const atMs = (game: Player) => game.time - (game.field.plantedAt ?? game.time)
function event(at: Millis, stage: 1 | 3 | 5, action: string): Scheduled {
  return { at, stage, sequence: sequence(0n), action, event: `event:r10-田-${action}-${at.value}` }
}

// Pre-existing deliveries keep their promised due time. Only a new batch
// samples the water and participation rates. All field/craft stock is G04.
type Slice = {
  carry: Remainder; stoneCarry: Remainder; stones: number
  ready: boolean; grass: number; harvested: number; started: number; finished: number
  automatic: boolean; due: number | null; lastDelivery: number
}

function dueAt(field: ClockField) {
  return field.pending ? Number(field.pending.due.value) + (field.plantedAt ?? 0) : null
}

function scheduleField(game: Grand, step: ClockStep, terminal?: 'stop' | 'resume') {
  const { field, clock } = game
  const g = game.personal.self.growth
  const target = stamp(step.toMs)
  const water = speed(game.activities.board)
  const enabled = open(game)
  // A hanging decision freezes the actor, not crops already planted. The
  // real owner keeps harvests and any previous promise; no new private
  // batch is started until that decision is resolved.
  const planted = field.plantedAt !== null && field.consent !== null
  const source = initial(g.book.world.world)
  const command = order(source, '推进', target, `op:r10-续田-${step.fromMs}-${step.toMs}`)
  const events: Scheduled[] = []
  if (terminal) {
    ensure(planted && (terminal === 'stop' ? field.automatic : !field.automatic && !game.activities.manual), '无效的续炉令')
    events.push(event(target, 3, terminal === 'stop' ? '撤续炉' : '许续炉'))
  }
  const state: Slice = {
    carry: field.carry, stoneCarry: field.stoneCarry, stones: 0, ready: false, grass: freeGrass(g),
    harvested: 0, started: 0, finished: 0, automatic: field.automatic, due: dueAt(field), lastDelivery: 0,
  }
  const canStart = (s: Slice) => planted && enabled && !game.activities.manual && s.automatic &&
    s.grass >= automatic.cost && s.due === null && water.furnace.value !== '0'
  // Do not reopen an already settled automatic dispatch before the next
  // global second. A new, explicit stage-3 command below is distinct.
  const retry = canStart(state) && workRate(clock.attention, clock.attention.settledAt)
    ? nextSecond(clock.attention.settledAt) : null
  if (retry) events.push(event(retry, 5, '恢复开炉'))
  const draft = begin({ anchor: source.world, command, attention: clock.attention, state, events })
  const domain: Domain<Slice> = {
    boundary({ state: s, through, attention }) {
      const wait = planted && untilWhole(s.carry, water.growth, automatic.cropPeriod, workRate(attention, through))
      const due = s.due ?? Infinity
      const harvest = wait ? Number(through.value) + Number(wait.value) : Infinity
      const next = Math.min(due, harvest)
      return Number.isFinite(next) ? event(stamp(next), 1, due === harvest ? '同刻出丹收草' : due < harvest ? '聚气丹入库' : '采青灵草') : null
    },
    elapse({ state: s, through }, to, rate) {
      const duration = ms(BigInt(to.value) - BigInt(through.value))
      const herbs = accumulate(s.carry, duration, water.growth, automatic.cropPeriod, planted ? rate : 0)
      const stones = accumulate(s.stoneCarry, duration, water.stones, hour, enabled && game.activities.stoneOrder ? rate : 0)
      ensure(BigInt(herbs.whole.value) <= 1n, '漏过收草末点')
      return { state: { ...s, carry: herbs.remainder, stoneCarry: stones.remainder,
        ready: herbs.whole.value === '1', stones: s.stones + Number(stones.whole.value) } }
    },
    react({ state: s, attention }, e) {
      const at = Number(e.at.value)
      let next = { ...s }
      let effect = e.action
      if (e.stage === 1) {
        ensure(next.due === at || next.ready, '未到交付时点')
        if (next.due === at) {
          next.due = null
          next.finished++
          next.lastDelivery = at
        }
        if (next.ready) {
          next.grass++
          next.harvested++
          next.ready = false
        }
      } else if (e.stage === 3) {
        next.automatic = terminal === 'resume'
      } else {
        const firing = untilWhole(idle, water.furnace, automatic.furnacePeriod, workRate(attention, e.at))
        if (canStart(next) && firing) {
          next = { ...next, grass: next.grass - automatic.cost, started: next.started + 1, due: at + Number(firing.value) }
        } else effect = '未开新炉，不扣草'
      }
      const start = e.stage < 5 && canStart(next) && !(e.stage === 1 && terminal && e.at.value === target.value) &&
        !(retry && BigInt(e.at.value) <= BigInt(retry.value))
      return {
        state: next, schedule: start ? [event(e.at, 5, '按方开炉')] : [],
        detail: { kind: 'control', subject: command.input.subject, where: '洞府', condition: '已许续田与原炉承诺',
          effect, cost: next.started > s.started ? '两株草转在制' : '无', knownBy: [g.actor] },
      }
    },
  }
  let result = advance(draft, target, domain)
  while (result.kind === 'paused') result = resume(result.checkpoint, domain)
  return result.draft.state
}

export function advanceField(game: Grand, step: ClockStep, terminal?: 'stop' | 'resume'): Grand {
  const f = game.field
  if (f.plantedAt === null && !game.activities.stoneOrder && !terminal) return game
  const run = scheduleField(game, step, terminal)
  const since = f.plantedAt ?? 0
  const ledger = applyFarmBook(game.personal.self.growth, {
    harvested: run.harvested, prior: f.pending, at: step.toMs, finished: run.finished, started: run.started,
    openDue: run.due === null ? null : run.due - since, finalDue: run.lastDelivery - since,
  })
  const growth = run.stones ? grantStones(ledger.growth, run.stones, '已许凝石:' + step.fromMs + ':' + step.toMs) : ledger.growth
  ensure(freeGrass(growth) === run.grass, '灵田物账与到线事实不符')
  const field: ClockField = {
    ...f, automatic: run.automatic, carry: run.carry, stoneCarry: run.stoneCarry, pending: ledger.pending,
    harvested: f.harvested + run.harvested, completed: f.completed + run.finished,
    history: [...f.history, ...ledger.firings],
  }
  return { ...changeGrowth(game, growth), field }
}

// Forecast across C1 discontinuities. A panel is not a trigger; this cannot
// grant a crop, move a cursor, acknowledge a decision or consume a draw.
function prediction(game: Player, herbs: number, remainingMs: number | null) {
  const f = game.field
  if (f.plantedAt === null) return { nextMs: null, firstPillMs: null }
  const water = speed(game.activities.board)
  const attention: Attention = game.clock.attention
  let at = attention.settledAt
  let carry = f.carry
  let nextMs = remainingMs
  const scheduled = f.automatic && !game.activities.manual && open(game) && water.furnace.value !== '0'
  const retry = Number(nextSecond(at).value) - game.time
  if (!remainingMs && scheduled && herbs >= automatic.cost && workRate(attention, at)) nextMs = retry
  for (let i = 0; i < 6; i++) {
    const rate = workRate(attention, at)
    if (!rate) break
    if (scheduled && herbs >= automatic.cost && !f.completed && !remainingMs) {
      const duration = untilWhole(idle, water.furnace, automatic.furnacePeriod, rate)
      if (duration) return { nextMs, firstPillMs: (Number(at.value) - game.time || retry) + Number(duration.value) }
    }
    const threshold = nextThreshold(attention, at)
    const wait = untilWhole(carry, water.growth, automatic.cropPeriod, rate)
    if (!wait) break
    const dt = threshold ? Math.min(Number(wait.value), Number(threshold.value) - Number(at.value)) : Number(wait.value)
    const tick = accumulate(carry, stamp(dt), water.growth, automatic.cropPeriod, rate)
    carry = tick.remainder
    at = stamp(Number(at.value) + dt)
    if (tick.whole.value === '1') {
      herbs++
      nextMs = Math.min(nextMs ?? Infinity, Number(at.value) - game.time)
      if (f.completed || !scheduled || remainingMs) break
    }
  }
  return { nextMs, firstPillMs: f.completed ? null : remainingMs }
}

// The shared next-boundary control also considers C1 band changes. If a
// threshold wins it re-evaluates this projection at the new rate.
export function nextStone(game: Grand) {
  if (!game.activities.stoneOrder || !open(game)) return null
  const a = game.clock.attention
  const wait = untilWhole(game.field.stoneCarry, speed(game.activities.board).stones, hour, workRate(a, a.settledAt))
  return wait && Number(wait.value)
}

export function fieldView(game: Player) {
  const { field: f } = game
  const g = game.personal.self.growth
  const herbs = freeGrass(g)
  const pills = count(g.book, g.actor, automatic.recipe.output.material.name, pharmacy)
  const remainingMs = f.pending ? Number(f.pending.due.value) - atMs(game) : null
  return {
    atMs: atMs(game), growing: f.plantedAt !== null, automatic: f.automatic, herbs, pills,
    inProcess: f.pending ? automatic.cost : 0, remainingMs, firings: f.pending ? [...f.history, f.pending] : f.history,
    ...prediction(game, herbs, remainingMs),
  }
}

// The old chapter consumes only this read projection; it never has an
// independent save, free stock or time. Physical evidence is the shared book.
export function asEveningField(game: Player): Pick<Game, 'production' | 'targets'> {
  const v = fieldView(game)
  const book = game.personal.self.growth.book
  const balance = reconcile(book)
  ensure(balance.ok, '全域药库不平')
  const state = { ...emptyField.state, growing: v.growing, automatic: v.automatic,
    harvested: String(game.field.harvested), attention: game.clock.attention,
    journal: { ...emptyField.state.journal, book, firings: v.firings } }
  const at = stamp(v.atMs)
  return {
    production: { state, at, herbs: String(v.herbs), pills: String(v.pills), inProcess: String(v.inProcess),
      remaining: v.remainingMs === null ? null : stamp(v.remainingMs), balance },
    targets: { next: v.nextMs === null ? null : stamp(v.atMs + v.nextMs),
      firstPill: v.firstPillMs === null ? null : stamp(v.atMs + v.firstPillMs) },
  }
}
