import {
  ms, pieces, readCommand, readProposal, readWorld, sequence, version,
  type Change, type Command, type Fact, type OperationId,
} from '../../../game/contracts'
import { auditHistory, reconcile } from '../../../game/assets'
import { create, open, type Decision, type Domain, type Session, type Snapshot, type View } from '../../runtime'
import { checked, ensure, equal } from '../../storage'
import { act, begin, orderText, type CaveRecord, type Order } from './actions'
import { master, rules } from './ledger'
import { assertCaveRecord } from './domainShape'

export const caveWorld = 'world:山中岁月-g13'
const root = 'item:g13-山居'
const mind = 'batch:g13-神识'

export function initialCaveSave(): Snapshot {
  const domain = begin(caveWorld)
  const { world } = domain.book
  const keys = [root, master, mind, ...world.assets.map(a => a.subject)]
  return checked({ world, sources: Object.fromEntries(keys.map(key => [key, '0'])), domain, claims: {} })
}

// For views already verified by G05. Validation below never infers any
// authority or quantity from an imported sidecar: derive and compare it.
export function caveOf(snapshot: Snapshot) {
  const data: unknown = snapshot.domain
  assertCaveRecord(data)
  return data
}

function build(s: Snapshot, text: string, operation: OperationId) {
  return readCommand({
    world: caveWorld, operation, seen: s.world.version, actor: master,
    authority: { kind: 'direct', basis: '本人确认山居安排' },
    input: { action: text, subject: root, at: ms(BigInt(caveOf(s).now)), quantity: null },
  })
}

function authorize(s: Snapshot, c: Command) {
  return s.world.world === caveWorld && equal(c, build(s, c.input.action, c.operation))
}

function plan(s: Snapshot, command: Command): Decision {
  const before = caveOf(s)
  const source = command.operation
  const base = { source, before: s.world.version }
  let after: CaveRecord
  try {
    after = act(before, command.input.action)
  } catch (e) {
    return {
      assets: s.world.assets, cursor: s.world.cursor, domain: s.domain, touched: [],
      proposal: readProposal({ kind: 'proposal', command, result: {
        ...base, status: 'rejected', reason: e instanceof Error ? e.message : '操作无效',
        after: s.world.version, facts: [], changes: [],
      } }),
    }
  }

  // Private G04 staging can span several independently checked movements.
  // Keep event identity, physical origin, instants and cause links intact;
  // bind them to ONE externally visible transaction and version increment.
  const { world } = after.book
  const added = world.receipts.slice(before.book.world.receipts.length)
  let order = BigInt(s.world.cursor.completed?.sequence.value ?? '0')
  const movements = added.flatMap(r => r.result.facts.map(f => ({ ...f, source, sequence: sequence(++order) })))
  const completed = {
    at: ms(BigInt(after.now)), event: `event:g13-安排:${source}`, stage: 3, sequence: sequence(++order),
  } as const
  const fact: Fact = {
    ...completed, source, actor: master, kind: 'control', rules, subject: root, where: '山居',
    cause: movements.at(-1)?.event ?? s.world.cursor.completed?.event ?? null,
    action: command.input.action, condition: command.authority.basis, effect: after.note,
    cost: '以本笔物权、神识差额为准', knownBy: [master],
  }
  const changes: Change[] = added.flatMap(r => r.result.changes)
  if (before.stock.focus !== after.stock.focus) {
    changes.push({
      field: 'quantity', event: completed.event, subject: mind,
      before: pieces(BigInt(before.stock.focus)), after: pieces(BigInt(after.stock.focus)),
    })
  }
  const touched = [...new Set([root, master, ...movements.map(f => f.subject), ...changes.map(c => c.subject)])]
  return {
    proposal: readProposal({ kind: 'proposal', command, result: {
      ...base, status: 'accepted', after: version(BigInt(command.seen.value) + 1n),
      facts: [...movements, fact], changes, stop: null,
    } }),
    domain: checked({ ...s, domain: after }).domain,
    assets: world.assets, cursor: { ...s.world.cursor, completed }, touched, irreversible: added.length > 0,
  }
}

export function recoverCave(snapshot: Snapshot) {
  assertCaveRecord(snapshot.domain)
  const actual = readWorld(snapshot.world)
  ensure(actual.world === caveWorld && !Object.keys(snapshot.claims).length, 'g13:wrong-save')
  let expected = initialCaveSave()
  const start = expected.world.receipts.length
  ensure(equal(expected.world.receipts, actual.receipts.slice(0, start)), 'g13:seed')
  for (const receipt of actual.receipts.slice(start)) {
    const { command, result } = receipt
    if (result.status === 'rejected') continue // carries no facts, version, assets or sidecar
    ensure(authorize(expected, command), 'g13:authority')
    const decision = plan(expected, command)
    ensure(equal(decision.proposal.result, result), 'g13:receipt')
    for (const key of decision.touched) expected.sources[key] = String(BigInt(expected.sources[key] ?? 0) + 1n)
    expected = {
      ...expected, domain: decision.domain,
      world: { ...expected.world, receipts: [...expected.world.receipts, receipt], version: result.after, assets: decision.assets, cursor: decision.cursor },
    }
  }
  ensure(equal(expected.world.version, actual.version) && equal(expected.sources, snapshot.sources), 'g13:revision')
  ensure(equal(expected.world.assets, actual.assets) && equal(expected.world.cursor, actual.cursor), 'g13:assets')
  ensure(equal(expected.domain, snapshot.domain), 'g13:domain')
  const state = caveOf(expected)
  ensure(auditHistory(state.book.world, state.book.history).ok && reconcile(state.book).ok, 'g13:ledger')
  return state
}

export const caveDomain: Domain = {
  authorize, plan, validate(snapshot) { recoverCave(snapshot) },
}

export async function openCave() {
  const existing = await open(caveWorld, caveDomain)
  if (existing.diagnostic !== 'not-found') return existing
  existing.close()
  try { return await create(initialCaveSave(), caveDomain) }
  catch (error) {
    if (error instanceof Error && error.message === 'already-exists') return open(caveWorld, caveDomain)
    throw error
  }
}

export function intent(view: View, order: Order, op: OperationId = `op:g13:${view.pointer}`) {
  return {
    command: build(view.snapshot, orderText(order), op),
    sources: { ...view.snapshot.sources }, branch: view.branch,
  }
}

export function submitCave(session: Session, { command, sources, branch }: ReturnType<typeof intent>) {
  ensure(branch?.trim() && sources && [root, mind, master].every(key => Object.hasOwn(sources, key)),
    'g13:missing-observation')
  const current = session.query()
  if (current?.branch === branch && current.snapshot.world.version.value === command.seen.value) {
    ensure(Object.keys(current.snapshot.sources).every(key => Object.hasOwn(sources, key)), 'g13:missing-source')
  }
  return session.submit(command, sources, branch)
}
