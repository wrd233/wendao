import {
  readWorld, type Asset, type EventId, type Fact, type OperationId, type Proposal, type Receipt, type Subject,
  type WorldRecord,
} from '../contracts'
import { envelope } from './envelope'
import type { Book, Movement, Problem } from './model'
import { emptyIndex, record, transition, type Index } from './transition'
import { canonical, explain, requireThat } from './values'

type Replayed = { ok: true; index: Index; world: WorldRecord }
type Ref = { subject: Subject; event: EventId; operation: OperationId }
type Difference = { field: string; expected: unknown; actual: unknown }

function diff(expected: unknown, actual: unknown, field: string): Difference | undefined {
  if (expected === actual) return
  if (expected && actual && typeof expected === 'object' && typeof actual === 'object' &&
      Array.isArray(expected) === Array.isArray(actual)) {
    const a = expected as Record<string, unknown>
    const b = actual as Record<string, unknown>
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const path = field ? field + '.' + key : key
      const mismatch = diff(a[key], b[key], path)
      if (mismatch) return mismatch
    }
    return
  }
  return { field, expected, actual }
}

// The human description can be rewritten. Only structured references participate in replay.
function binding({ source, event, at, stage, sequence, subject, actor, kind, cause, rules, knownBy, where }: Fact) {
  return { source, event, at, stage, sequence, subject, actor, kind, cause, rules, knownBy, where }
}

function compareEvents(expected: readonly ({ subject: Subject; event: EventId } | undefined)[],
  actual: readonly { subject: Subject; event: EventId }[], field: string) {
  for (let i = 0; i < Math.max(expected.length, actual.length); i++) {
    const mismatch = diff(expected[i], actual[i], field + '.' + i)
    if (mismatch) {
      const { subject, event } = expected[i] ?? actual[i]
      return { subject, event, ...mismatch }
    }
  }
}

function matchReceipt(proposal: Proposal, receipt: Receipt, legacy: boolean) {
  const { command, result } = receipt
  const planned = proposal.result
  requireThat(planned.status === 'accepted' && result.status === 'accepted', 'unexpected-rejection')
  const input = proposal.command.input
  // Older G02 records may have no amount or no changes. Check everything they *do* assert.
  const expectedCommand = !legacy ? proposal.command : { ...proposal.command,
    input: { ...input, action: command.input.action, quantity: command.input.quantity === null ? null : input.quantity } }
  const facts = planned.facts.map((fact, i) => {
    const expected = binding(fact)
    if (legacy && result.facts[i]) expected.knownBy = result.facts[i].knownBy
    return expected
  })
  const changes = !legacy ? planned.changes : result.changes.map(c => planned.changes.find(p =>
    p.event === c.event && p.subject === c.subject && p.field === c.field))
  return diff(expectedCommand, command, 'command') || compareEvents(facts, result.facts.map(binding), 'facts') ||
    compareEvents(changes, result.changes, 'changes') || diff(planned.stop, result.stop, 'stop')
}

function missing(ref?: Partial<Ref>): Problem {
  return { ok: false, code: 'insufficient-evidence', field: 'history', ...ref }
}

function replay(raw: Omit<WorldRecord, 'assets'>, history: readonly Movement[]): Replayed | Problem {
  let ref: Partial<Ref> = {}
  try {
    const log = readWorld({ ...raw, assets: [] })
    if ((log.receipts[0]?.result.before ?? log.version).value !== '0') return missing()
    const index = emptyIndex()
    const issued: Asset[] = []
    let next = 0
    for (const receipt of log.receipts) {
      const { command, result } = receipt
      if (result.status === 'rejected') continue
      const first = result.facts[0]
      ref = { operation: command.operation, subject: command.input.subject, event: first.event }
      // Neutral records from another domain may advance the version and switch rules.
      // Unknown asset facts and all G04 records (including policy-only ones) still require proof.
      const legacy = !command.input.action.startsWith('G04/')
      const trace = history[next]
      if (legacy && trace?.request.operation !== command.operation && !result.changes.length &&
          result.facts.every(f => f.kind !== 'asset')) continue
      if (!trace || trace.request.operation !== command.operation) return missing(ref)
      next++
      canonical(trace)
      if (legacy && !trace.legacy) return missing(ref)
      requireThat(legacy ? trace.legacy?.commandAction === command.input.action : !trace.legacy, 'wrong-binding')
      const expected = transition(index, trace.request, trace.verdict, trace.legacy)
      const mismatch = matchReceipt(envelope(index, expected), receipt, legacy)
      if (mismatch) return { ok: false, code: 'conflict', ...ref, ...mismatch }
      if (trace.legs.length !== expected.legs.length) {
        return { ok: false, code: 'conflict', ...ref, field: 'legs.length',
          expected: expected.legs.length, actual: trace.legs.length }
      }
      for (const [i, leg] of expected.legs.entries()) {
        ref = { ...ref, subject: leg.subject, event: leg.event }
        const delta = diff(leg, trace.legs[i], 'legs.' + i)
        if (delta) return { ok: false, code: 'conflict', ...ref, ...delta }
        if (!leg.before && leg.after) issued.push(leg.after.asset)
      }
      record(index, expected)
    }
    if (next !== history.length) return { ok: false, code: 'conflict', field: 'history.length',
      expected: next, actual: history.length }
    // Validate *also* the original shares, dimensions and item cardinality of assets since retired.
    readWorld({ ...log, assets: issued })
    const world = readWorld({ ...log, assets: Array.from(index.lots.values(), lot => lot.asset) })
    return { ok: true, index, world }
  } catch (error) {
    return { ok: false, code: 'invalid', field: explain(error), ...ref }
  }
}

export function rebuild(raw: Omit<WorldRecord, 'assets'>, history: readonly Movement[]) {
  const result = replay(raw, history)
  return result.ok ? { ok: true as const, world: result.world } : result
}

// A v1 owner change can refute a snapshot even if a full G04 sidecar is missing.
// It cannot by itself prove the provenance or the terms of a loan or reservation.
function checkOwners(world: WorldRecord): Problem | undefined {
  const owners = new Map<Subject, { ref: Ref; owner: string | null }>()
  const latest = new Map<Subject, EventId>()
  for (const { result } of world.receipts) {
    for (const fact of result.facts) if (fact.kind === 'asset') latest.set(fact.subject, fact.event)
    for (const c of result.changes) {
      if (c.field !== 'owner') continue
      const old = owners.get(c.subject)
      const ref = { operation: result.source, subject: c.subject, event: c.event }
      if (!result.facts.some(f => f.kind === 'asset' && f.event === c.event && f.subject === c.subject)) {
        return { ok: false, code: 'conflict', ...ref, field: 'owner.event' }
      }
      if (old && old.owner !== c.before) {
        return { ok: false, code: 'conflict', ...ref, field: 'owner.before', lastTransfer: old.ref.event,
          expected: old.owner, actual: c.before }
      }
      owners.set(c.subject, { ref, owner: c.after })
    }
  }
  for (const [subject, { ref, owner }] of owners) {
    // A later, opaque physical event could itself be a transfer. Do not guess.
    if (latest.get(subject) !== ref.event) continue
    const title = world.assets.find(a => a.subject === subject)?.title
    const current = title?.kind === 'sole' ? title.owner : null
    if (owner !== current) {
      return { ok: false, code: 'conflict', ...ref, lastTransfer: ref.event,
        field: 'title.owner', expected: owner, actual: current }
    }
  }
}

export function checked(world: WorldRecord, history?: readonly Movement[]): Replayed | Problem {
  try {
    const snapshot = readWorld(world)
    const result = replay(snapshot, history ?? [])
    if (!result.ok && result.code !== 'insufficient-evidence') return result
    if (!result.ok) return checkOwners(snapshot) ?? result
    const transfers = new Map<Subject, Ref>()
    for (const move of history ?? []) {
      for (const leg of move.legs) {
        if (diff(leg.before?.asset.title, leg.after?.asset.title, 'title')) {
          transfers.set(leg.subject, { subject: leg.subject, event: leg.event, operation: move.request.operation })
        }
      }
    }
    const actual = new Map(snapshot.assets.map(a => [a.subject, a]))
    for (const expected of result.world.assets) {
      const { subject, custody } = expected
      const mismatch = diff(expected, actual.get(subject), '')
      const transfer = transfers.get(subject)
      if (mismatch?.field.startsWith('title.') && transfer) {
        return { ok: false, code: 'conflict', ...transfer, lastTransfer: transfer.event, ...mismatch }
      }
      if (mismatch) return { ok: false, code: 'conflict', subject, event: custody, ...mismatch,
        field: mismatch.field || 'asset' }
      actual.delete(subject)
    }
    const extra = actual.keys().next().value
    if (extra) return { ok: false, code: 'conflict', subject: extra, field: 'unexpected-asset' }
    return result
  } catch (error) {
    return { ok: false, code: 'invalid', field: explain(error) }
  }
}

export function auditHistory(world: WorldRecord, history?: readonly Movement[]) {
  const result = checked(world, history)
  return result.ok ? { ok: true as const, subjects: result.index.issued.size } : result
}

export function verified(book: Book) {
  const view = checked(book.world, book.history)
  requireThat(view.ok, view.ok ? '' : view.code + ':' + view.field)
  return view.index
}
