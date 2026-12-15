import { comparePosition, ms, sequence, type EventId, type Fact, type Millis, type Position } from '../contracts'
import type { Participation } from './attention'
import { checkedMillis } from './clock'

export interface Scheduled extends Position {
  readonly action: string
  readonly cause?: EventId
  /** Pre-verified observation/authorization or entitlement snapshot, never a UI guess. */
  readonly participation?: Participation
}

export function positionOf({ at, stage, sequence, event }: Position): Position {
  return { at, stage, sequence, event }
}

function validEventId(id: EventId) {
  return typeof id === 'string' && /^event:\S+$/u.test(id)
}

function check(point: Scheduled) {
  checkedMillis(point.at)
  if (!Number.isInteger(point.stage) || point.stage < 0 || point.stage > 6 || Object.is(point.stage, -0)) {
    throw Error('invalid stage')
  }
  if (point.sequence.unit !== 'sequence') throw Error('invalid sequence')
  sequence(point.sequence.value)
  if (!validEventId(point.event) || !point.action.trim()) throw Error('invalid event or action')
  const kind = point.participation?.kind
  if (kind === 'active' && point.stage !== 3) throw Error('active participation requires stage 3')
  if (kind === 'cap' && point.stage !== 2 && point.stage !== 4) throw Error('cap update requires stage 2 or 4')
}

export function nextSecond(at: Millis) {
  return ms((checkedMillis(at) / 1000n + 1n) * 1000n)
}

/** Local to one call. Descending order makes removal of the next item constant-time. */
export class Agenda {
  private readonly queue: Scheduled[]
  private readonly ids: Set<EventId>
  private readonly slots = new Set<string>()

  constructor(
    pending: readonly Scheduled[],
    private readonly history: ReadonlyMap<EventId, Fact>,
    through: Millis,
    passiveEventIds: readonly EventId[] = [],
  ) {
    this.ids = new Set(history.keys())
    if (!Array.isArray(passiveEventIds)) throw Error('invalid passive event IDs')
    for (const id of passiveEventIds) {
      if (!validEventId(id)) throw Error('invalid event ID')
      this.reserveId(id)
    }
    this.queue = [...pending].sort((a, b) => comparePosition(b, a))
    for (const item of this.queue) {
      this.reserve(item)
      if (checkedMillis(item.at) <= checkedMillis(through)) throw Error('event at an already settled endpoint')
    }
  }

  private reserveId(id: EventId) {
    if (this.ids.has(id)) throw Error('duplicate event: ' + id)
    this.ids.add(id)
  }

  private reserve(item: Scheduled) {
    check(item)
    if (this.barrier(item)) throw Error('premature preplanned automatic dispatch')
    this.reserveId(item.event)
    const slot = [item.at.value, item.stage, item.sequence.value].join('/')
    if (this.slots.has(slot)) throw Error('conflicting position: ' + slot)
    this.slots.add(slot)
  }

  first() { return this.queue.at(-1) }
  take() {
    const due = this.queue.pop()
    if (due && this.barrier(due)) throw Error('premature preplanned automatic dispatch')
    return due
  }
  remaining() { return this.queue.slice().reverse() }

  add(item: Scheduled) {
    this.reserve(item)
    let lo = 0
    let hi = this.queue.length
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2)
      if (comparePosition(this.queue[mid], item) > 0) lo = mid + 1
      else hi = mid
    }
    this.queue.splice(lo, 0, item)
  }

  // Follow the verified causal chain, even across a saved checkpoint. An
  // independent delivery in the same second must not inherit a sale's delay.
  private barrier(item: Scheduled): Millis | null {
    if (item.stage !== 5 || !item.cause) return null
    const second = checkedMillis(item.at) / 1000n
    let origin = this.history.get(item.cause)
    while (origin && checkedMillis(origin.at) / 1000n === second) {
      if (origin.stage >= 5) return nextSecond(origin.at)
      origin = origin.cause ? this.history.get(origin.cause) : undefined
    }
    return null
  }

  follow(parent: Scheduled, item: Scheduled) {
    if (item.participation?.kind === 'active') throw Error('cannot synthesize participation')
    if (checkedMillis(item.at) < checkedMillis(parent.at)) throw Error('backdated follow-up')
    // Completed delivery can feed stage 5 immediately. The result of stage
    // 5 (including an eventual notification) cannot reopen the same round.
    const edge = { ...item, cause: parent.event }
    const at = this.barrier(edge) ?? item.at
    // Pre-planned same-stage sequences are finite. A generated edge at t
    // must move to a strictly higher phase; there are at most seven.
    if (at.value === parent.at.value && item.stage <= parent.stage) throw Error('zero-time cycle')
    this.add({ ...edge, at })
  }
}
