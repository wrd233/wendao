import { auditHistory, reconcile } from '../../../game/assets'
import {
  ms, pieces, readCommand, readProposal, readReceipt, readWorld, sequence, version,
  type Change, type Command, type Cursor, type Fact, type OperationId, type WorldId,
} from '../../../game/contracts'
import { validateAscension, validateThunder } from '../../../game/heaven'
import type { Decision, Domain, Snapshot } from '../../runtime'
import { checked, ensure, equal } from '../../storage'
import { assertHeavenRecord } from './runtimeShape'
import { applyAction, newRecord, parseAction, proof, type HeavenAction, type HeavenRecord } from './runtimeState'

const root = 'item:g15-天门'
const rules = 'rule:g15-r1-r2'
// Stone changes already appear as physical G04 lot movements; never count
// the derived wallet balance as a second material deposit.
const amounts = {
  qi: 'batch:g15-气', spirit: 'batch:g15-神识', fruit: 'batch:g15-道果',
  dao: 'batch:g15-道韵', dust: 'batch:g15-星尘', materials: 'batch:g15-仙纹余材',
  source: 'batch:g15-仙源', epoch: 'batch:g15-纪元', life: 'batch:g15-世次',
  rank: 'batch:g15-仙阶', floor: 'batch:g15-深渊当层', peak: 'batch:g15-历世深渊',
} as const

function atCursor(cursor: Cursor) {
  const p = cursor.completed
  return ms(p ? BigInt(p.at.value) + (p.stage > 3 ? 1n : 0n) : 0n)
}

export function initialHeaven(worldId: WorldId): Snapshot {
  const domain = newRecord(worldId)
  const { actor, book } = domain.ascension
  const { world } = book
  const at = atCursor(world.cursor)
  const completed = { at, event: proof, sequence: sequence(BigInt(world.cursor.completed?.sequence.value ?? 0) + 1n), stage: 3 } as const
  const operation = 'op:g15-药船合变'
  const command = readCommand({
    world: worldId, seen: world.version, actor, operation,
    authority: { kind: 'natural', basis: '独立试玩：本世既有合证' },
    input: { action: '回望药船', at, quantity: null, subject: root },
  })
  const evidence: Fact = {
    ...completed, rules, source: operation, actor, kind: 'knowledge', subject: root, where: '药船',
    action: '潮早、断供、承者只可即受二份', condition: '三段实供五、零、三',
    effect: '首尾各二立受、一延接；船中留二过堤移交。合变亲证，身地时已解。',
    cost: '合计八份，未重复取用；不另授力', knownBy: [actor], cause: null,
  }
  const after = version(BigInt(world.version.value) + 1n)
  const witness = readReceipt({ kind: 'receipt', command, result: {
    status: 'accepted', source: operation, before: world.version, after, facts: [evidence], changes: [], stop: null,
  } })
  const keys = [root, actor, ...Object.values(amounts), ...world.assets.map(a => a.subject)]
  return checked({
    world: { ...world, version: after, receipts: [...world.receipts, witness], cursor: { ...world.cursor, rules, completed } },
    sources: Object.fromEntries(keys.map(key => [key, '0'])), claims: {}, domain,
  })
}

// Check structure even at direct adapter entry points. Recovery additionally
// compares every field against the deterministic replay of the original commands.
export function recordOf(snapshot: Snapshot): HeavenRecord {
  assertHeavenRecord(snapshot.domain)
  return snapshot.domain
}

export function heavenCommand(snapshot: Snapshot, action: string, operation: OperationId) {
  const { world } = snapshot
  return readCommand({
    world: world.world, operation, seen: world.version, actor: recordOf(snapshot).ascension.actor,
    authority: { kind: 'direct', basis: '本人选择应法或亲签去向' },
    input: { action, at: atCursor(world.cursor), subject: root, quantity: null },
  })
}

function authorize(snapshot: Snapshot, c: Command) {
  return equal(c, heavenCommand(snapshot, c.input.action, c.operation))
}

function claimFor(action: HeavenAction, before: HeavenRecord, after: HeavenRecord) {
  const a = before.ascension
  const b = after.ascension
  if (action.type === 'strike' && after.trial?.status === 'ready') return 'g15:trial:' + a.life
  if (action.type === 'ascend') return 'g15:ascend:' + a.life
  if (action.type === 'return') return 'g15:return:' + a.epoch
  if (action.type === 'guard' && b.rank > a.rank) return 'g15:rank:' + b.rank
  if (action.type === 'clear' && b.source > a.source) return 'g15:abyss:' + b.peak
  if (action.type === 'buy') return 'g15:talent:' + action.id + ':' + b.talents[action.id]
}

function plan(snapshot: Snapshot, command: Command): Decision {
  const before = recordOf(snapshot)
  const base = { source: command.operation, before: snapshot.world.version }
  let action: HeavenAction
  let next: HeavenRecord
  try {
    action = parseAction(command.input.action)
    next = applyAction(before, action)
  } catch (error) {
    return {
      assets: snapshot.world.assets, cursor: snapshot.world.cursor, domain: snapshot.domain, touched: [],
      proposal: readProposal({ kind: 'proposal', command, result: {
        ...base, status: 'rejected', reason: error instanceof Error ? error.message : '天门条件不符',
        after: snapshot.world.version, changes: [], facts: [],
      } }),
    }
  }

  const a = before.ascension
  const b = next.ascension
  const prior = snapshot.world.cursor
  // G04 privately stages several movements. Bind their original object, event
  // and cause IDs to the ONE G05 version in which they become externally true.
  const added = b.book.world.receipts.slice(a.book.world.receipts.length)
  const at = ms(BigInt(command.input.at.value) + BigInt(next.restMs - before.restMs))
  let order = BigInt(prior.completed?.sequence.value ?? 0)
  const position = () => ({ at, stage: 3, sequence: sequence(++order) }) as const
  const movements = added.flatMap(r => r.result.facts.map(f => ({ ...f, ...position(), source: command.operation })))
  const completed = { ...position(), event: `event:g15:${command.operation}` } as const
  const trial = next.trial
  const fact: Fact = {
    ...completed, rules, source: command.operation, actor: a.actor, kind: 'control', subject: root,
    where: a.plane, cause: movements.at(-1)?.event ?? prior.completed?.event ?? null,
    action: command.input.action, condition: command.authority.basis, knownBy: [a.actor],
    effect: trial && b.plane === '凡间'
      ? `第${trial.steps.length}击，身地时余${trial.hp.join('/')}，${trial.status}`
      : `${b.plane}·第${b.life}世·纪元${b.epoch}，深渊${b.floor}层，仙源${b.source}`,
    cost: `神识${a.spirit}→${b.spirit}；仙源${a.source}→${b.source}；实物见同笔物账`,
  }
  const changes: Change[] = added.flatMap(r => r.result.changes)
  for (const key of Object.keys(amounts) as Array<keyof typeof amounts>) {
    if (a[key] !== b[key]) changes.push({
      event: completed.event, subject: amounts[key], field: 'quantity',
      before: pieces(BigInt(a[key])), after: pieces(BigInt(b[key])),
    })
  }
  const touched = [...new Set([root, a.actor, b.actor, ...movements.map(f => f.subject), ...changes.map(c => c.subject)])]
  const cursor: Cursor = { ...prior, rules, completed }
  return {
    proposal: readProposal({ kind: 'proposal', command, result: {
      ...base, status: 'accepted', after: version(BigInt(command.seen.value) + 1n),
      changes, facts: [...movements, fact], stop: null,
    } }),
    assets: b.book.world.assets, touched, cursor,
    domain: checked({ ...snapshot, domain: next }).domain,
    claim: claimFor(action, before, next),
    irreversible: action.type === 'ascend' || action.type === 'return',
  }
}

// Replay starts with a fixed, inspectable scenario. Never trust the candidate
// sidecar as evidence of a pass, title, victory, prize or predecessor life.
function replay(input: Snapshot, prefix: Snapshot): Snapshot {
  assertHeavenRecord(input.domain)
  const world = readWorld(input.world)
  const n = prefix.world.receipts.length
  ensure(equal(prefix.world.receipts, world.receipts.slice(0, n)), 'g15:genesis')
  let expected = structuredClone(prefix)
  for (const receipt of world.receipts.slice(n)) {
    const { command, result } = receipt
    if (result.status === 'accepted') {
      ensure(authorize(expected, command), 'g15:authority')
      const decision = plan(expected, command)
      ensure(equal(result, decision.proposal.result), 'g15:receipt')
      for (const key of decision.touched) expected.sources[key] = String(BigInt(expected.sources[key] ?? '0') + 1n)
      if (decision.claim) {
        ensure(!Object.hasOwn(expected.claims, decision.claim), 'g15:duplicate')
        expected.claims[decision.claim] = command.operation
      }
      expected = {
        ...expected, domain: decision.domain,
        world: { ...expected.world, version: result.after, cursor: decision.cursor, assets: decision.assets },
      }
    }
    expected.world = { ...expected.world, receipts: [...expected.world.receipts, receipt] }
  }
  ensure(equal(expected.world, world) && equal(expected.sources, input.sources), 'g15:world')
  ensure(equal(expected.claims, input.claims), 'g15:claims')
  ensure(equal(expected.domain, input.domain), 'g15:domain')
  const { ascension, trial } = recordOf(expected)
  validateAscension(ascension)
  if (trial) validateThunder(trial)
  const { book } = ascension
  ensure(auditHistory(book.world, book.history).ok && reconcile(book).ok, 'g15:ledger')
  return expected
}

export function recoverHeaven(input: Snapshot) {
  return recordOf(replay(input, initialHeaven(input.world.world)))
}

export function heavenDomain(id: WorldId): Domain {
  const seed = initialHeaven(id)
  // Only reuse an exact, already recomputed prefix. No live session, accepted
  // command or render can observe this cache. Reopening always starts at seed.
  let last = seed
  return {
    authorize(snapshot, command) { return snapshot.world.world === id && authorize(snapshot, command) },
    plan,
    validate(snapshot) {
      ensure(snapshot.world.world === id, 'g15:wrong-world')
      const prefix = snapshot.world.receipts.slice(0, last.world.receipts.length)
      last = replay(snapshot, equal(prefix, last.world.receipts) ? last : seed)
    },
  }
}
