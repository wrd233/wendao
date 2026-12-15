import {
  comparePosition, draw, encodeWorld, ms, readCommand, readProposal, readReceipt, readWorld, sequence, version,
  type Change, type Command, type Fact, type Millis, type OperationId, type WorldId, type WorldRecord,
} from '../contracts'
import { auditHistory, reconcile, type Book } from '../assets'
import { advance, begin, initialAttention } from '../time'
import type { Decision, Domain, Json, Snapshot } from '../../rebuild/runtime'
import { garden, emptyCarry, eventsFor, type Garden, type RecordState } from './garden'
import { kiln, owner, plot } from './materials'

export const productionWorld: WorldId = 'world:山居第一炉-g07'
const rules = 'rule:G07.1'
export type Intent = '确认播种续炉' | '推进' | '撤续炉' | '许续炉'

// Compare JSON independently of IDB's canonical key order, preserving all array order.
function canonical(data: unknown): string {
  return JSON.stringify(data, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v)
}

function sidecar(data: RecordState): Json {
  return JSON.parse(canonical(data))
}

function seed(id: WorldId) {
  const world: WorldRecord = readWorld({
    schema: 1, world: id, version: version(0n), receipts: [], assets: [],
    cursor: {
      completed: null, rules, random: { seed: '17', streams: [{ lineage: plot, purpose: '田种', triggered: draw(0n) }] },
      carries: [emptyCarry],
    },
  })
  const state: RecordState = {
    format: 'G07/1', pending: [], attention: initialAttention(), growing: false, automatic: false,
    harvested: '0', ripe: false, journal: { book: { world, history: [] }, links: [], firings: [] },
  }
  const snapshot: Snapshot = { world, domain: sidecar(state), sources: { [plot]: '0', [kiln]: '0' }, claims: {} }
  return { state, snapshot }
}

export function initial(id = productionWorld) { return seed(id).snapshot }

export function order(snapshot: Snapshot, action: Intent, at: Millis, operation?: OperationId) {
  const { world } = snapshot
  return readCommand({
    world: world.world, seen: world.version, actor: owner,
    operation: operation ?? `op:G07-${world.version.value}-${action}-${at.value}`,
    authority: action === '推进'
      ? { kind: 'natural', basis: '按已确认安排结算' }
      : { kind: 'direct', basis: '山居本人确认' },
    input: { action, at, subject: plot, quantity: null },
  })
}

function authorize(s: Snapshot, c: Command) {
  const action = c.input.action
  if (action !== '确认播种续炉' && action !== '推进' && action !== '撤续炉' && action !== '许续炉') return false
  return JSON.stringify(order(s, action, c.input.at, c.operation)) === JSON.stringify(readCommand(c))
}

// Preserve the original G04 sub-command identities in links. G02 requires each
// top-level fact's source to be the enclosing G05 operation, not the preview.
function evidence(before: Book, state: RecordState, timeFacts: readonly Fact[], source: OperationId) {
  const facts: Fact[] = [...timeFacts]
  const changes: Change[] = []
  const touched = new Set<string>([plot])
  const { book, links } = state.journal
  for (let i = before.history.length; i < book.history.length; i++) {
    const { result, command } = book.world.receipts[i]
    const link = links[i]
    if (result.status !== 'accepted' || link.movement !== command.operation || link.transaction !== source) {
      throw Error('unbound-material-evidence')
    }
    for (const fact of result.facts) {
      facts.push({ ...fact, source, cause: fact.cause ?? link.trigger })
      touched.add(fact.subject)
    }
    changes.push(...result.changes)
  }
  if (timeFacts.some(f => f.subject === kiln)) touched.add(kiln)
  facts.sort(comparePosition)
  return { facts, changes, touched: [...touched] }
}

function calculate(s: Snapshot, previous: RecordState, c: Command): { decision: Decision; next: RecordState } {
  const { world } = s
  const at = c.input.at
  const base = { source: c.operation, before: world.version }
  function reject(reason: string) {
    const proposal = readProposal({ kind: 'proposal', command: c, result: {
      ...base, after: world.version, status: 'rejected', facts: [], changes: [], reason,
    } })
    return { next: previous, decision: { proposal, domain: s.domain, assets: world.assets, cursor: world.cursor, touched: [] } }
  }
  function accept(next: RecordState, timeFacts: readonly Fact[], cursor: WorldRecord['cursor']) {
    const { facts, changes, touched } = evidence(previous.journal.book, next, timeFacts, c.operation)
    const proposal = readProposal({ kind: 'proposal', command: c, result: {
      ...base, after: version(BigInt(world.version.value) + 1n), status: 'accepted', facts, changes, stop: null,
    } })
    return { next, decision: {
      proposal, cursor, assets: next.journal.book.world.assets, domain: sidecar(next), touched,
      irreversible: next.journal.firings.length > previous.journal.firings.length,
    } }
  }
  if (c.input.action === '确认播种续炉') {
    if (previous.growing || at.value !== '0') return reject('invalid-initial-order')
    const position = { at, stage: 3, sequence: sequence(0n), event: 'event:播种与续炉' } as const
    const fact: Fact = {
      ...position, kind: 'control', subject: kiln, actor: owner, action: c.input.action, cause: null, rules,
      source: c.operation, where: '山居', condition: '本人确认', effect: '自收青灵草，满两株续炉', cost: '无', knownBy: [owner],
    }
    return accept({ ...previous, growing: true, automatic: true }, [fact], { ...world.cursor, completed: position })
  }
  if (!previous.growing) return reject('not-arranged')
  if (BigInt(at.value) <= BigInt(previous.attention.settledAt.value)) return reject('already-settled')
  if ((c.input.action === '许续炉' && previous.automatic) || (c.input.action === '撤续炉' && !previous.automatic)) {
    return reject('unchanged-order')
  }
  const start = begin({
    anchor: world, command: c, attention: previous.attention, state: previous,
    events: eventsFor(c, previous.pending),
  })
  const result = advance(start, at, garden(c), 48)
  if (result.kind === 'paused') return reject('reduce-interval')
  const { state, facts, cursor, attention, pending } = result.draft
  return accept({ ...state, format: 'G07/1', attention, pending }, facts, cursor)
}

// Derive the expected state from trusted rules + the receipt sequence. Do not
// reinterpret unvalidated Json as a Book or accept a caller-supplied inventory.
function reproduce(s: Snapshot) {
  let { snapshot, state } = seed(s.world.world)
  for (const receipt of s.world.receipts) {
    const { command, result } = receipt
    if (result.status === 'rejected') {
      snapshot = { ...snapshot, world: { ...snapshot.world, receipts: [...snapshot.world.receipts, receipt] } }
      continue
    }
    if (!authorize(snapshot, command)) throw Error('G07:invalid-authority')
    const { next, decision } = calculate(snapshot, state, command)
    const proof = readReceipt({ ...decision.proposal, kind: 'receipt' })
    if (proof.result.status !== 'accepted' || canonical(proof) !== canonical(receipt)) throw Error('G07:invalid-receipt')
    const sources = { ...snapshot.sources }
    for (const key of decision.touched) sources[key] = String(BigInt(sources[key] ?? '0') + 1n)
    snapshot = {
      domain: decision.domain, sources, claims: {},
      world: { ...snapshot.world, version: proof.result.after, assets: decision.assets, cursor: decision.cursor,
        receipts: [...snapshot.world.receipts, receipt] },
    }
    state = next
  }
  if (encodeWorld(snapshot.world) !== encodeWorld(s.world)) throw Error('G07:invalid-world')
  if (canonical(s.domain) !== canonical(snapshot.domain)) throw Error('G07:invalid-sidecar')
  if (canonical(snapshot.sources) !== canonical(s.sources) || Object.keys(s.claims).length) throw Error('G07:invalid-sources')
  return state
}

export function readProduction(snapshot: Snapshot) {
  const state = reproduce(snapshot)
  const { book } = state.journal
  const audit = auditHistory(book.world, book.history)
  if (!audit.ok) throw Error('G04:' + audit.field)
  const balance = reconcile(book)
  if (!balance.ok) throw Error('G04:' + balance.field)
  const herb = balance.rows.find(r => r.material.name === '青灵草')?.closing
  const pills = balance.rows.find(r => r.material.name === '聚气丹')?.closing.stock.value ?? '0'
  const herbs = herb?.stock.value ?? '0'
  const inProcess = herb?.inProcess.value ?? '0'
  if (BigInt(herbs) + BigInt(inProcess) + 2n * BigInt(pills) !== BigInt(state.harvested)) throw Error('G07:conservation')
  const at = state.attention.settledAt
  const firing = state.journal.firings.at(-1)
  const remaining = firing && !firing.finished ? ms(BigInt(firing.due.value) - BigInt(at.value)) : null
  return { state, at, herbs, inProcess, pills, remaining, balance }
}

// 只读预演：不插入记时、交给 G05 或公开预演账。时间来自同一套 G03
// 边界与已开炉承诺，不能把示例中的首丹时刻当成玩家撤令后的时刻。
export function productionTargets(snapshot: Snapshot): { next: Millis | null; firstPill: Millis | null } {
  const { state, at } = readProduction(snapshot)
  if (!state.growing) return { next: null, firstPill: null }
  const used = new Set(snapshot.world.receipts.map(r => r.command.operation))
  let serial = used.size
  while (used.has(`op:G07-preview-${serial}`)) serial++
  const command = order(snapshot, '推进', at, `op:G07-preview-${serial}`)
  const domain = garden(command)
  let draft = begin<Garden>({
    anchor: snapshot.world, command, state, attention: state.attention, events: state.pending,
  })
  const { next } = advance(draft, at, domain)
  const first = state.journal.firings[0]
  if (first || !state.automatic) return { next, firstPill: first && !first.finished ? first.due : null }

  // 单田首炉最多等两次收获，其间 G03 最多跨过三条参与工时分界。
  let target = next
  for (let i = 0; target && i < 5; i++) {
    const step = advance(draft, target, domain, 1)
    if (step.kind !== 'ready') throw Error('G07:unexpected-boundary')
    draft = step.draft
    const opening = draft.state.journal.firings[0]
    if (opening) return { next, firstPill: opening.due }
    target = step.next
  }
  return { next, firstPill: null }
}

export const production: Domain = {
  authorize,
  plan(s, c) { return calculate(s, reproduce(s), c).decision },
  validate(s) { readProduction(s) },
}
