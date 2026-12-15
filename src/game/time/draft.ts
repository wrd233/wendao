import {
  comparePosition, readCommand, readProposal, readWorld, version,
  type Command, type Cursor, type EventId, type Fact, type Millis, type Proposal, type WorldRecord,
} from '../contracts'
import { Agenda, positionOf, type Scheduled } from './agenda'
import { initialAttention, validateAttention, type Attention } from './attention'
import { checkedMillis } from './clock'

export interface View<S> {
  readonly state: S
  readonly through: Millis                 // settled time, including quiet intervals
  readonly cursor: Cursor                  // last business event, not host save time
  readonly attention: Attention
}

export interface Draft<S> extends View<S> {
  readonly anchor: WorldRecord             // unchanged committed input from G05
  readonly command: Command
  readonly facts: readonly Fact[]          // pending, never new receipts
  readonly pending: readonly Scheduled[]
  // Host-only reservations, not facts or causes. Pre-fix snapshots omitted
  // these IDs; a missing list can only carry forward an empty history.
  readonly passiveEventIds?: readonly EventId[]
}

export function begin<S>(input: {
  anchor: WorldRecord
  command: Command
  state: S
  events?: readonly Scheduled[]
  attention?: Attention
  passiveEventIds?: readonly EventId[]
}): Draft<S> {
  const anchor = readWorld(input.anchor)
  const attention = input.attention ?? initialAttention()
  const { passiveEventIds = [] } = input
  const draft = {
    anchor, command: readCommand(input.command), state: input.state, attention, passiveEventIds,
    through: attention.settledAt, cursor: anchor.cursor, pending: input.events ?? [], facts: [],
  }
  const { agenda } = inspect(draft)
  return { ...draft, passiveEventIds: [...passiveEventIds], pending: agenda.remaining() }
}

// v1 requires at least one fact on an accepted operation. No fake save event
// for an empty slice. Material execution is deliberately not part of G03.
export function proposalFor<S>({ facts, command }: Draft<S>): Proposal | null {
  if (!facts.length) return null
  return readProposal({
    kind: 'proposal', command,
    result: {
      source: command.operation, before: command.seen, after: version(BigInt(command.seen.value) + 1n),
      status: 'accepted', facts, changes: [], stop: null,
    },
  })
}

/** A quiet interval can round-trip a complete G02 world without inventing a receipt. */
export function quietWorld<S>(draft: Draft<S>): WorldRecord {
  if (draft.facts.length) throw Error('pending facts require G05, not a receipt')
  inspect(draft)
  return readWorld({ ...draft.anchor, cursor: draft.cursor })
}

function checkResources(base: Cursor, pending: Cursor) {
  if (base.rules !== pending.rules || base.random.seed !== pending.random.seed) throw Error('changed rules or seed')
  for (const { batch, remainder } of base.carries) {
    if (pending.carries.find(c => c.batch === batch)?.remainder.unit !== remainder.unit) {
      throw Error('missing or retyped carry: ' + batch)
    }
  }
  for (const { lineage, purpose, triggered } of base.random.streams) {
    const stream = pending.random.streams.find(s => s.lineage === lineage && s.purpose === purpose)
    if (!stream || BigInt(stream.triggered.value) < BigInt(triggered.value)) throw Error('lost random cursor')
  }
}

// Recheck a typed G05 snapshot. The supplied domain remains responsible for
// its own state schema. G02 validates the actual base, units and proposal.
export function inspect<S>(draft: Draft<S>) {
  const { anchor, command, through, cursor, attention } = draft
  const base = readWorld(anchor)
  readCommand(command)
  if (base.world !== command.world || base.version.value !== command.seen.value
    || base.receipts.some(r => r.command.operation === command.operation)) throw Error('not a fresh operation')
  validateAttention(attention)
  if (checkedMillis(attention.settledAt) !== checkedMillis(through)) throw Error('mismatched time cursors')
  // Use the committed position only for structural validation of **resources**.
  // A non-committed tail position is checked below, never placed in the ledger.
  checkResources(base.cursor, readWorld({
    ...base, cursor: { ...cursor, completed: base.cursor.completed },
  }).cursor)
  const past = new Map<EventId, Fact>()
  for (const entry of base.receipts) for (const fact of entry.result.facts) past.set(fact.event, fact)
  let last = base.cursor.completed
  for (const fact of proposalFor(draft)?.result.facts ?? []) {
    if (past.has(fact.event)) throw Error('duplicate event: ' + fact.event)
    if (last && comparePosition(last, fact) >= 0) throw Error('unordered history')
    if (fact.cause && !past.has(fact.cause)) throw Error('unknown prior cause')
    if (fact.rules !== cursor.rules) throw Error('mismatched rule version')
    past.set(fact.event, fact)
    last = positionOf(fact)
  }
  if (last && checkedMillis(last.at) > checkedMillis(through)) throw Error('future completion')
  const completed = cursor.completed
  if (last ? !completed || last.event !== completed.event || comparePosition(last, completed) !== 0
    || completed.at.unit !== 'ms' || completed.sequence.unit !== 'sequence' : completed !== null) {
    throw Error('wrong completed position')
  }
  return { past, agenda: new Agenda(draft.pending, past, through, draft.passiveEventIds) }
}
