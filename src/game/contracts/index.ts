import { receipt } from './commands'
import { comparePosition, cursor, type Fact } from './events'
import { fail, list, oneOf, shape, unique } from './read'
import { asset } from './rights'
import { measure, worldId, type EventId } from './values'

export { ContractError } from './read'
export { ms, pieces, micros, version, sequence, draw } from './values'
export type {
  WorldId, PersonId, ItemId, BatchId, OperationId, EventId, Subject, RuleVersion,
  Millis, Pieces, Micros, Amount, Remainder, Version,
} from './values'
export { comparePosition } from './events'
export type { Stage, Position, Fact, Cursor } from './events'
export { available, rightsOf } from './rights'
export type { Asset, Title } from './rights'
export { classify, readCommand, readProposal, readReceipt } from './commands'
export type { Admission, Command, Proposal, Receipt, Outcome, Change } from './commands'

const parse = shape({
  schema: oneOf(1),
  world: worldId,
  version: measure('version'),
  cursor,
  receipts: list(receipt),
  assets: list(asset),
})
export type WorldRecord = ReturnType<typeof parse>

// v1 carries an ordered, uncompacted sequence. Never repair a broken history by sorting.
export function readWorld(raw: unknown): WorldRecord {
  const value = parse(raw, '$')
  const operations = new Set<string>()
  const events = new Map<EventId, Fact>()
  let latest: Fact | undefined
  let version: string | undefined
  for (const [i, entry] of value.receipts.entries()) {
    const base = `$.receipts[${i}]`
    const { command, result } = entry
    if (command.world !== value.world) fail(base + '.command.world', 'wrong world')
    unique(operations, command.operation, base + '.command.operation')
    if (version !== undefined && version !== result.before.value) fail(base + '.result.before', 'broken version chain')
    version = result.after.value
    for (const [j, fact] of result.facts.entries()) {
      const path = `${base}.result.facts[${j}]`
      if (events.has(fact.event)) fail(path + '.event', 'duplicate event')
      if (fact.cause !== null && !events.has(fact.cause)) fail(path + '.cause', 'expected an earlier fact')
      if (latest && comparePosition(latest, fact) >= 0) fail(path, 'expected strictly increasing position')
      events.set(fact.event, fact)
      latest = fact
    }
  }
  if (version !== undefined && version !== value.version.value) fail('$.version', 'not the last result version')
  const { completed } = value.cursor
  if (latest) {
    if (!completed || latest.event !== completed.event || comparePosition(latest, completed) !== 0) {
      fail('$.cursor.completed', 'not the final event and position')
    }
    if (latest.rules !== value.cursor.rules) fail('$.cursor.rules', 'not the last rule version')
  } else if (completed !== null) fail('$.cursor.completed', 'no completed event')

  const physical = new Set<string>()
  value.assets.forEach((entry, i) => {
    const path = `$.assets[${i}]`
    unique(physical, entry.subject, path + '.subject')
    const origin = events.get(entry.origin)
    const custody = events.get(entry.custody)
    if (!origin || origin.kind !== 'asset' || origin.subject !== entry.subject) fail(path + '.origin', 'missing origin for subject')
    if (!custody || custody.kind !== 'asset' || custody.subject !== entry.subject || comparePosition(origin, custody) > 0) {
      fail(path + '.custody', 'missing or premature custody fact for subject')
    }
  })
  return value
}

// v1's only JSON numbers are the small nonnegative schema/stage enums.
// Check decimal scale before trusting binary64: a fraction can round to 1 or
// underflow to 0. Skip entire quoted strings, including escaped keys/text.
// An impossible enum keeps the existing structural reader's exact error path.
function guardEnumToken(token: string): string {
  if (token.startsWith('"') || !/[.eE]/.test(token)) return token
  const [mantissa, exponent = '0'] = token.split(/[eE]/)
  const [whole, fraction = ''] = mantissa.split('.')
  const digits = whole + fraction
  const last = digits.search(/[1-9]0*$/)
  if (last < 0) return token
  // Only compare the exponent to a string length; never expand huge powers.
  return Number(exponent) >= last + 1 - whole.length ? token : '-1'
}

export function decodeWorld(json: string): WorldRecord {
  let raw: unknown
  try {
    raw = JSON.parse(json) // Validate syntax before processing any numeric token.
    const checked = json.replace(/"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g, guardEnumToken)
    if (checked !== json) raw = JSON.parse(checked)
  } catch {
    return fail('$', 'invalid JSON')
  }
  return readWorld(raw)
}

export function encodeWorld(value: WorldRecord): string {
  return JSON.stringify(readWorld(value))
}

export function sameWorld(a: WorldRecord, b: WorldRecord): boolean {
  return encodeWorld(a) === encodeWorld(b)
}
