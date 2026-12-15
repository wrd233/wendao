import { ms } from '../../game/contracts'
import { REALMS } from '../../game/cultivation'
import {
  accrue, applyParticipation, initialAttention, initialClock, nextThreshold, sampleClock, validateAttention,
  type Attention, type Cap, type Clock,
} from '../../game/time'
import { ensure } from '../storage'
import type { Grand } from './grand'
import { advanceActivities } from './activities'
import { manualLeft } from './activitiesCommerce'
import { advancePersonal, attendPersonal, personalBoundary, personalCap } from './personal'
import { advanceVoyage } from './voyage'
import { advanceForge } from './g20-forge'
import { advanceField, fieldView, nextStone, prepareCave } from './clockField'

// Wall elapsed and explicitly requested time are separate coordinates. Simulating
// eight hours never sets tomorrow's Date.now() as a barrier to the next return.
export type ClockState = Readonly<{ wall: Clock; controlledMs: number; attention: Attention }>
export type ClockStep = Readonly<{
  clock: ClockState; elapsedMs: number; effectiveMs: number
  fromMs: number; toMs: number; summary: string
}>

function safe(n: number) {
  ensure(Number.isSafeInteger(n) && n >= 0, '时刻须为非负安全整数毫秒')
  return n
}

export function createClock(wall: number, cap: Cap = { realm: '炼气' }): ClockState {
  return participate({
    wall: initialClock(ms(BigInt(safe(wall)))), attention: initialAttention(), controlledMs: 0,
  }, cap, false)
}

export function participate(clock: ClockState, cap: Cap, active: boolean): ClockState {
  const at = clock.attention.settledAt
  const limited = applyParticipation(clock.attention, at, { kind: 'cap', cap })
  const attention = active ? applyParticipation(limited, at, { kind: 'active', reason: 'accepted' }) : limited
  return { ...clock, attention }
}

function duration(n: number) {
  if (n < 1000) return n + ' 毫秒'
  const seconds = Math.floor(n / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  return (hours ? hours + ' 小时' : '') + (minutes % 60 ? minutes % 60 + ' 分' : '') +
    (seconds % 60 ? seconds % 60 + ' 秒' : '')
}

function headline(extraMs: number, elapsedMs: number, effectiveMs: number, sampled: Clock) {
  const message = elapsedMs ? '天地过了 ' + duration(elapsedMs) + '，个人工时 ' + duration(effectiveMs) : '未重复结算'
  const notice = sampled.notice ? '。墙钟回拨，追平前不重复计时' : ''
  return (extraMs ? '受控推进' : '归山简报') + ' · ' + message + notice
}

// Both entry points go through the same G03 high-water mark and C1 brackets.
// Only an accepted participation in attendGrand starts a new attention window.
export function settleClock(before: ClockState, wall: number, extraMs = 0): ClockStep {
  validateAttention(before.attention)
  const sampled = sampleClock(before.wall, ms(BigInt(safe(wall))))
  const fromMs = safe(Number(before.attention.settledAt.value))
  ensure(BigInt(before.wall.elapsed.value) + BigInt(safe(before.controlledMs)) === BigInt(fromMs), '墙钟与已结时点不符')
  const controlledMs = safe(before.controlledMs + safe(extraMs))
  const toMs = safe(Number(BigInt(sampled.elapsed.value) + BigInt(controlledMs)))
  const elapsedMs = toMs - fromMs
  const attention = accrue(before.attention, before.attention.settledAt, ms(BigInt(toMs)))
  const effectiveMs = safe(Number(BigInt(attention.effective.value) - BigInt(before.attention.effective.value)))
  return {
    clock: { wall: sampled, controlledMs, attention }, elapsedMs, effectiveMs, fromMs, toMs,
    summary: headline(extraMs, elapsedMs, effectiveMs, sampled),
  }
}

// Gameplay, not switching tabs, viewing a passive summary or pressing a time
// control, is what refreshes P. Keep G11's internal growth cursor in lockstep.
export function attendGrand(game: Grand): Grand {
  const current = prepareCave(attendPersonal(game))
  return { ...current, clock: participate(current.clock, personalCap(current), true) }
}

export function nextBoundary(game: Grand) {
  const field = fieldView(game).nextMs
  const growth = personalBoundary(prepareCave(game))
  const a = game.clock.attention
  const limit = nextThreshold(a, a.settledAt)
  const times = [field, growth, manualLeft(game.activities), nextStone(game),
    limit && Number(BigInt(limit.value) - BigInt(a.settledAt.value))]
    .filter((n): n is number => n !== null && Number.isSafeInteger(n) && n > 0)
  return times.length ? Math.min(...times) : 600_000
}

// G11's unguarded small-step transitions (0→1, 2→3, 6→7) stay in the
// same C1 realm. Only a previously authorised E2 road can change P in
// the middle of an absence. Ask its own pure engine for actual transition
// instants; the preview is discarded, never paid to a book or published.
function roadCuts(game: Grand, durationMs: number) {
  const prior = game.personal.self.road
  if (prior?.status !== 'running') return []
  const projected = advancePersonal(game, durationMs).personal.self.road
  ensure(projected, '熟路记录缺失')
  const cuts = projected.steps.slice(prior.steps.length)
    .filter(s => REALMS[s.from.r].realm !== REALMS[s.to.r].realm || s.elapsedMs === projected.recoveredAtMs)
    .map(s => s.elapsedMs - prior.elapsedMs).filter(n => n > 0 && n < durationMs)
  return [...new Set(cuts)]
}

export function advanceGrand(
  game: Grand, wall: number, extraMs = 0, terminal?: 'stop' | 'resume', fighting = false,
): Grand {
  const before = participate(game.clock, personalCap(game), false)
  ensure(game.time === Number(before.attention.settledAt.value) && game.wall === Number(before.wall.wallHighWater.value),
    '归山时点与已落档游标不符')
  const full = settleClock(before, wall, extraMs)
  if (!full.elapsedMs) {
    ensure(!terminal, '已经过了撤令时点')
    return { ...game, clock: full.clock, summary: full.summary }
  }
  // Each adapter is a pure proposal. In particular, no migration, signature,
  // tribulation stroke, new battle or rebirth operation is reachable from here.
  const cuts = roadCuts(game, full.elapsedMs)
  let next = { ...game, clock: before }
  const realMs = full.elapsedMs - extraMs
  for (const end of [...cuts, full.elapsedMs]) {
    const final = end === full.elapsedMs
    const point = final ? wall : game.wall + Math.min(realMs, end)
    const controlled = Math.max(0, end - realMs) - (next.clock.controlledMs - before.controlledMs)
    const step = cuts.length ? settleClock(next.clock, point, controlled) : full
    next = advancePersonal(prepareCave(next), step.elapsedMs)
    next = advanceField(next, step, final ? terminal : undefined)
    next = advanceActivities(next, step.elapsedMs, step.effectiveMs, fighting)
    next = advanceVoyage(next, step.elapsedMs)
    next = { ...next, time: step.toMs, wall: Number(step.clock.wall.wallHighWater.value),
      clock: participate(step.clock, personalCap(next), false) }
    if (next.forge) next = advanceForge(next, step.effectiveMs)
  }
  const work = Number(BigInt(next.clock.attention.effective.value) - BigInt(before.attention.effective.value))
  const byHand = game.activities.manual && !next.activities.manual ? next.activities.brew?.output ?? 0 : 0
  const gained = next.field.completed - game.field.completed + byHand
  const arrived = game.voyage.body.trip && !next.voyage.body.trip
  const gathered = next.field.harvested - game.field.harvested
  const summary = headline(extraMs, full.elapsedMs, work, next.clock.wall) +
    (gathered ? ' · 收草 ' + gathered + ' 株' : '') + (gained ? ' · 入库聚气丹 ' + gained + ' 枚' : '') +
    (arrived ? ' · 已至' + next.voyage.body.at : '') + '。未替你渡劫或兵解。'
  return { ...next, summary }
}
