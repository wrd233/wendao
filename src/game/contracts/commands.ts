import { comparePosition, fact, type Fact } from './events'
import { empty, fail, field, flag, list, nullable, oneOf, shape, text, unique, type Reader } from './read'
import {
  amount, eventId, measure, operationId, personId, subject, worldId,
  type EventId, type Version, type WorldId,
} from './values'

const command = shape({
  world: worldId,
  operation: operationId,
  seen: measure('version'),
  actor: personId,
  authority: shape({ kind: oneOf('direct', 'delegated', 'natural'), basis: text }),
  input: shape({ action: text, subject, at: measure('ms'), quantity: nullable(amount) }),
})
export type Command = ReturnType<typeof command>
export const readCommand = (raw: unknown): Command => command(raw, '$')

const changeRef = { event: eventId, subject }
const amountChange = shape({ ...changeRef, field: oneOf('quantity'), before: amount, after: amount })
const personChange = shape({
  ...changeRef, field: oneOf('owner', 'holder'), before: nullable(personId), after: nullable(personId),
})
const switchChange = shape({ ...changeRef, field: oneOf('enabled', 'claimed'), before: flag, after: flag })
export type Change = ReturnType<typeof amountChange | typeof personChange | typeof switchChange>

const change: Reader<Change> = (raw, path) => {
  const key = field(raw, 'field', path)
  if (key === 'owner' || key === 'holder') return personChange(raw, path)
  if (key === 'enabled' || key === 'claimed') return switchChange(raw, path)
  if (key !== 'quantity') fail(path + '.field', 'unknown change field')
  const value = amountChange(raw, path)
  if (value.before.unit !== value.after.unit) fail(path + '.after.unit', 'cannot change dimension')
  return value
}

const origin = { source: operationId, before: measure('version'), after: measure('version') }
const accepted = shape({
  ...origin, status: oneOf('accepted'), facts: list(fact, 1), changes: list(change), stop: nullable(text),
})
const rejected = shape({
  ...origin, status: oneOf('rejected'), facts: empty, changes: empty, reason: text,
})
export type Outcome = ReturnType<typeof accepted | typeof rejected>
const outcome: Reader<Outcome> = (raw, path) => {
  const status = oneOf('accepted', 'rejected')(field(raw, 'status', path), path + '.status')
  if (status === 'rejected') {
    const result = rejected(raw, path)
    if (result.before.value !== result.after.value) fail(path + '.after', 'rejection cannot change version')
    return result
  }
  const result = accepted(raw, path)
  if (BigInt(result.after.value) !== BigInt(result.before.value) + 1n) {
    fail(path + '.after', 'an accepted operation advances one version')
  }
  const facts = new Map<EventId, Fact>()
  let previous: Fact | undefined
  result.facts.forEach((event, i) => {
    const p = `${path}.facts[${i}]`
    if (facts.has(event.event)) fail(p + '.event', 'duplicate event')
    if (event.kind === 'checkpoint' && event.stage !== 6) fail(p + '.stage', 'checkpoint requires phase 6')
    facts.set(event.event, event)
    if (event.source !== result.source) fail(p + '.source', 'unrelated operation')
    if (previous && comparePosition(previous, event) >= 0) fail(p, 'expected strictly increasing position')
    previous = event
  })
  const changed = new Set<string>()
  let lastChange: Fact | undefined
  result.changes.forEach((entry, i) => {
    const p = `${path}.changes[${i}]`
    const event = facts.get(entry.event)
    if (!event) fail(p + '.event', 'missing fact in operation')
    if (event.kind === 'knowledge' || event.kind === 'checkpoint') fail(p + '.event', 'not an effect-producing fact')
    if (lastChange && comparePosition(lastChange, event) > 0) fail(p + '.event', 'changes out of event order')
    lastChange = event
    unique(changed, JSON.stringify([entry.event, entry.subject, entry.field]), p)
  })
  return result
}

function envelope<K extends 'proposal' | 'receipt'>(kind: K) {
  const parse = shape({ kind: oneOf(kind), command, result: outcome })
  return (raw: unknown, path: string) => {
    const entry = parse(raw, path)
    if (entry.result.source !== entry.command.operation) fail(path + '.result.source', 'wrong source operation')
    if (entry.result.status === 'accepted' && entry.command.seen.value !== entry.result.before.value) {
      fail(path + '.command.seen', 'stale command cannot be accepted')
    }
    return entry
  }
}
const proposal = envelope('proposal')
export const receipt = envelope('receipt')
export type Proposal = ReturnType<typeof proposal>
export type Receipt = ReturnType<typeof receipt>
export const readProposal = (raw: unknown): Proposal => proposal(raw, '$')
export const readReceipt = (raw: unknown): Receipt => receipt(raw, '$')

export type Admission =
  | { readonly kind: 'ready' }
  | { readonly kind: 'replay'; readonly prior: Receipt; readonly changes: readonly [] }
  | { readonly kind: 'rejected'; readonly reason: 'wrong-world' | 'conflict' | 'stale' | 'forbidden'
      readonly changes: readonly [] }

// Only an admission decision: caller supplies an independently checked authority verdict.
// Never authorize a replay as a second operation; the prior result is a historical reference.
export function classify(
  ledger: { readonly world: WorldId; readonly version: Version; readonly receipts: readonly Receipt[] },
  input: Command,
  permitted: boolean,
): Admission {
  const request = readCommand(input)
  if (request.world !== ledger.world) return { kind: 'rejected', reason: 'wrong-world', changes: [] }
  const prior = ledger.receipts.find(r => r.command.operation === request.operation)
  if (prior) {
    return JSON.stringify(readCommand(prior.command)) === JSON.stringify(request)
      ? { kind: 'replay', prior, changes: [] }
      : { kind: 'rejected', reason: 'conflict', changes: [] }
  }
  if (request.seen.value !== ledger.version.value) return { kind: 'rejected', reason: 'stale', changes: [] }
  return permitted === true ? { kind: 'ready' } : { kind: 'rejected', reason: 'forbidden', changes: [] }
}
