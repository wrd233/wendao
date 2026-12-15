import {
  ms, readCommand, readProposal, readWorld, sequence, version,
  type Command, type Cursor, type Fact, type OperationId, type Receipt, type Version,
} from '../../../game/contracts'
import { auditHistory } from '../../../game/assets'
import { TREASURE_OWNER, TREASURE_WORLD } from '../../../game/treasures'
import { BATTLE_FORMS, BATTLE_STYLES } from '../../../game/tower'
import { create, open, type Decision, type Domain, type Json, type Session, type Snapshot, type View } from '../../runtime'
import { ensure, equal } from '../../storage'
import { array, fields, oneOf, record } from '../../runtime/domain-shape'
import { beginJourney, travel, type TowerIntent, type TowerState } from './journey'

const ledger = 'batch:G12'
const signature = 'G12/1'
const permission = '沈砚 · 塔内试行'
const allowed = ['copy', 'groove', 'water', 'note', 'hook', 'dodge', 'pick']

function actionOf(c: Command) {
  if (c.world !== TREASURE_WORLD || c.actor !== TREASURE_OWNER || c.authority.kind !== 'direct'
    || c.authority.basis !== permission || c.input.subject !== ledger || c.input.quantity !== null
    || !c.input.action.startsWith(signature + ':')) return null
  const payload = c.input.action.slice(signature.length + 1)
  let a: unknown
  try { a = JSON.parse(payload) } catch { return null }
  if (!Array.isArray(a) || JSON.stringify(a) !== payload) return null
  const valid = (a.length === 1 && ['box', 'push', 'pause', 'wait'].includes(a[0]))
    || (a.length === 3 && a[0] === 'equip' && BATTLE_FORMS.includes(a[1]) && BATTLE_STYLES.includes(a[2]))
    || (a[0] === 'enter' && a.length <= 3 && a.slice(1).every(id => typeof id === 'string' && id.length > 0))
    || (a.length === 2 && (
      (a[0] === 'prove' && [5, 35, 50].includes(a[1]))
      || (a[0] === 'assign' && ['青林', '火狱', '寒潭', '平分', '收队'].includes(a[1]))
      || (a[0] === 'advance' && [300, 600].includes(a[1]))
      || (a[0] === 'explore' && allowed.includes(a[1]))
    ))
  return valid ? a as unknown as TowerIntent : null
}

const stamp = (cursor: Cursor) => ms(BigInt(cursor.completed?.at.value ?? '0') + 1n)
export function towerCommand(s: Snapshot, intent: TowerIntent, operation: OperationId) {
  return readCommand({
    world: s.world.world, actor: TREASURE_OWNER, operation, seen: s.world.version,
    authority: { kind: 'direct', basis: permission },
    input: { subject: ledger, action: signature + ':' + JSON.stringify(intent), at: stamp(s.world.cursor), quantity: null },
  })
}

// G05 publishes one root operation even if a battle spent two pills and
// produced several distinct lots. The G04 ledger is reconstructed rather
// than accepted as a second independently mutable copy of the inventory.
function evidence({ gear, ...state }: TowerState): Json {
  const { book, ...worn } = gear
  const copy = structuredClone({ format: signature, history: book.history, state: { ...state, gear: worn } })
  return wireValue(copy)
}

// Preserve the G12/1 representation: optional object keys were omitted and
// fractional battle data was persisted as decimal text, never rounded.
function wireValue(value: unknown): Json {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return value
  if (typeof value === 'number') return Number.isSafeInteger(value) ? (value || 0) : String(value)
  if (Array.isArray(value)) return value.map(item => item === undefined ? null : wireValue(item))
  record(value, 'g12:invalid-evidence')
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)
    .map(([key, item]) => [key, wireValue(item)]))
}

const checkHeader = fields({
  format: oneOf(signature), history: array,
  state: fields({ gear: record, frontier: record, exploration: record, suppression: record,
    tab: oneOf('kit', 'frontier', 'route', 'explore') }),
})

// Unlike the other adapters, the tower never returns the supplied object.
// Every field (including optional battle fields) must match the exact shape,
// order and values derived from trusted replay. Report the offending path.
function checkEvidence(value: unknown, expected: Json, path: string) {
  if (Object.is(value, expected)) return
  if (Array.isArray(expected)) {
    array(value, path)
    ensure(value.length === expected.length, path + '.length')
    expected.forEach((item, i) => checkEvidence(value[i], item, path + '[' + i + ']'))
  } else if (expected !== null && typeof expected === 'object') {
    record(value, path)
    for (const key of Object.keys(expected)) {
      ensure(Object.hasOwn(value, key), path + '.' + key + ': missing')
      checkEvidence(value[key], expected[key], path + '.' + key)
    }
    for (const key of Object.keys(value)) ensure(Object.hasOwn(expected, key), path + '.' + key + ': unexpected')
  } else throw Error(path + ': inconsistent with replay')
}

interface Trace {
  state: TowerState
  revision: Version
  cursor: Cursor
  claims: Snapshot['claims']
  sources: Snapshot['sources']
}

function seed(): Trace {
  const state = beginJourney()
  const { world } = state.gear.book
  const sources = Object.fromEntries(world.assets.map(a => [a.subject, '1']))
  return { state, sources: { ...sources, [ledger]: '0' }, claims: {}, revision: world.version, cursor: world.cursor }
}

let origin: Trace | undefined
function start(): Trace {
  return origin ??= seed()
}

export function initialTower(): Snapshot {
  const { state, sources } = start()
  return structuredClone({ world: state.gear.book.world, domain: evidence(state), claims: {}, sources })
}

function calculate(t: Trace, command: Command) {
  const action = actionOf(command)
  ensure(action && command.seen.value === t.revision.value && command.input.at.value === stamp(t.cursor).value,
    'g12:invalid-intent')
  const next = travel(t.state, action, command.operation)
  const oldBook = t.state.gear.book
  const book = next.gear.book
  const events = book.world.receipts.slice(oldBook.world.receipts.length)

  // The outer clock is a logical publication order, NOT elapsed battle or
  // collection time. Preserve each G04 event, cause, subject and change;
  // only the enclosing operation and its ordered positions are remapped.
  const at = command.input.at
  const source = command.operation
  const facts: Fact[] = events.flatMap(r => r.result.facts).map((f, i) => ({
    ...f, source, at, stage: 3, sequence: sequence(BigInt(i)),
  }))
  const completed = { at, stage: 6, sequence: sequence(0n), event: `event:G12:seal:${source}` } as const
  const after = version(BigInt(t.revision.value) + 1n)
  const cause = facts.at(-1)?.event ?? t.cursor.completed?.event ?? null
  facts.push({
    ...completed, source, kind: 'checkpoint', cause, rules: t.cursor.rules, subject: ledger,
    actor: TREASURE_OWNER, knownBy: [TREASURE_OWNER], where: next.tab, action: command.input.action,
    condition: '实物、前沿与路线同笔核验', effect: '塔卷落笔 ' + after.value, cost: '逐件见物账',
  })
  const proposal = readProposal({ kind: 'proposal', command, result: {
    status: 'accepted', source, before: t.revision, after, facts,
    changes: events.flatMap(r => r.result.changes), stop: null,
  } })
  const touched = [...new Set([ledger, ...facts.map(f => f.subject)])]
  const prizes = next.frontier.prizes.slice(t.state.frontier.prizes.length)
  // G05 accepts one claim per publication. Multi-floor first grants are
  // grouped here and also individually protected by their G04 source IDs.
  const claim = action[0] === 'explore' && action[1] === 'pick' ? 'G12:浅岸:本季'
    : prizes.length ? 'G12:首赏:' + prizes.map(p => p.id).join('/') : undefined
  const cursor = { ...t.cursor, completed }
  const sources = { ...t.sources }
  for (const key of touched) sources[key] = (BigInt(sources[key] ?? '0') + 1n).toString()
  ensure(!claim || !Object.hasOwn(t.claims, claim), 'g12:duplicate-claim')
  const claims = claim ? { ...t.claims, [claim]: source } : t.claims
  const trace: Trace = { state: next, revision: after, cursor, sources, claims }
  return { trace, proposal, touched, claim }
}

// Replay from immutable seed. Keep one exact, fully checked prefix in memory,
// so appending a water observation need not simulate 50 old fights again.
// Compare complete normalized receipts (including result and effects), never
// an operation count or a caller-supplied digest. Reload starts cold.
let prefix: { accepted: string[]; trace: Trace } | undefined
function inspect(s: Snapshot) {
  checkHeader(s.domain, 'g12:domain-evidence')
  const world = readWorld(s.world)
  const root = start()
  const initial = root.state.gear.book.world
  ensure(world.world === initial.world && equal(world.receipts.slice(0, initial.receipts.length), initial.receipts),
    'g12:unknown-seed')
  const receipts = world.receipts.slice(initial.receipts.length)
    .filter((r: Receipt) => r.result.status === 'accepted')
  const accepted = receipts.map(r => JSON.stringify(r))
  const memo = prefix?.accepted.every((entry, i) => accepted[i] === entry) ? prefix : undefined
  let trace = memo?.trace ?? root
  for (const receipt of receipts.slice(memo?.accepted.length ?? 0)) {
    const step = calculate(trace, receipt.command)
    ensure(equal(step.proposal.result, receipt.result), 'g12:receipt-evidence')
    trace = step.trace
  }
  const book = trace.state.gear.book
  ensure(world.version.value === trace.revision.value && equal(world.cursor, trace.cursor), 'g12:cursor')
  ensure(equal(world.assets, book.world.assets), 'g12:physical-inventory')
  checkEvidence(s.domain, evidence(trace.state), 'g12:domain-evidence')
  ensure(equal(trace.sources, s.sources) && equal(trace.claims, s.claims), 'g12:claims-or-sources')
  if (!memo || memo.trace.state.gear.book !== book) {
    const check = auditHistory(book.world, book.history)
    if (!check.ok) throw new Error(`g12:${check.subject}:${check.field}`)
  }
  prefix = { accepted, trace }
  return trace
}

export function recoverTower(snapshot: Snapshot): TowerState {
  return structuredClone(inspect(snapshot).state)
}

export const towerDomain: Domain = {
  authorize(s, c) {
    return s.world.world === TREASURE_WORLD && actionOf(c) !== null
      && c.input.at.value === stamp(s.world.cursor).value
  },
  validate(s) { inspect(s) },
  plan(s, command): Decision {
    const t = inspect(s)
    try {
      const { trace, proposal, touched, claim } = calculate(t, command)
      return structuredClone({ proposal, touched, claim, irreversible: !!claim,
        assets: trace.state.gear.book.world.assets, cursor: trace.cursor, domain: evidence(trace.state) })
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'g12:refused'
      return { touched: [], assets: s.world.assets, cursor: s.world.cursor, domain: s.domain,
        proposal: readProposal({ kind: 'proposal', command, result: {
          status: 'rejected', source: command.operation, before: s.world.version, after: s.world.version,
          facts: [], changes: [], reason,
        } }) }
    }
  },
}

export async function openTower() {
  const reader = await open(TREASURE_WORLD, towerDomain)
  if (reader.diagnostic !== 'not-found') return reader
  reader.close()
  try { return await create(initialTower(), towerDomain) }
  catch (error) {
    if (error instanceof Error && error.message === 'already-exists') return open(TREASURE_WORLD, towerDomain)
    throw error
  }
}

// Keep the *original* observed frame for retries. An old branch must not
// acquire a new authorization merely because the numerical revision matches.
export function submitTower(session: Session, seen: View, intent: TowerIntent,
  operation: OperationId = `op:g12:${crypto.randomUUID()}`) {
  ensure(typeof seen.branch === 'string' && seen.branch.trim(), 'g12:missing-branch')
  inspect(seen.snapshot)
  const expectedSources = { ...seen.snapshot.sources }
  return session.submit(towerCommand(seen.snapshot, intent, operation), expectedSources, seen.branch)
}
