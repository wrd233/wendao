import {
  ms, pieces, readCommand, readProposal, readWorld, sequence, version, type BatchId, type Change,
  type Command, type Cursor, type Fact, type OperationId, type WorldId,
} from '../../../game/contracts'
import { auditHistory, reconcile } from '../../../game/assets'
import {
  create, open, type Decision, type Domain, type Json, type Session, type Snapshot, type View,
} from '../../runtime'
import { ensure, equal } from '../../storage'
import { act, beginJourney, openedCount, type Journey } from './journey'

export const cultivationWorld = 'world:g11-cultivation-v1'
const root = 'batch:g11-journey'
const rules = 'rule:g11-journey-v1'
const authority = { kind: 'direct', basis: '本人确认·山居独立试玩' } as const
const units = ['batch:g11-qi', 'batch:g11-mind', 'batch:g11-fruit', 'batch:g11-life', 'batch:g11-holes'] as const

function sourcesFor({ self }: Journey) {
  return [root, ...units, self.growth.actor, ...self.growth.book.world.assets.map(a => a.subject)]
}

function evidence(journey: Journey): Json {
  return { format: 'G11/1', journey: journey as unknown as Json }
}

// Render only a verified G05 publication. The storage layer checks plain JSON
// and integer safety; validate() below reconstructs the entire domain, including
// its independent G04 movement history and the original three-seat draw.
export function journeyOf(snapshot: Snapshot): Journey {
  const data = snapshot.domain as unknown as { format: string; journey: Journey }
  ensure(data?.format === 'G11/1' && data.journey?.self, 'g11:unknown-format')
  return data.journey
}

function random(prior: Cursor['random'], next: Journey): Cursor['random'] {
  const fresh = next.self.fate?.cursor.random
  if (!fresh) return prior
  ensure(prior.seed === fresh.seed, 'g11:seed-mismatch')
  const old = prior.streams.filter(a => !fresh.streams.some(b => a.lineage === b.lineage && a.purpose === b.purpose))
  return { seed: prior.seed, streams: [...old, ...fresh.streams] }
}

function carries({ self: { growth, road } }: Journey): Cursor['carries'] {
  return [
    { batch: units[0], remainder: growth.qiCarry },
    { batch: units[1], remainder: growth.mindCarry },
    { batch: 'batch:g11-foundation', remainder: growth.foundationCarry },
    ...(road ? [
      { batch: 'batch:g11-invested' as const, remainder: road.qiCarry },
      { batch: 'batch:g11-protected' as const, remainder: road.mindCarry },
    ] : []),
  ]
}

export function initialCultivation(world: WorldId = cultivationWorld): Snapshot {
  const initial = beginJourney(world)
  const seed = initial.self.growth.book.world
  return {
    world: readWorld({ ...seed, cursor: { ...seed.cursor, carries: carries(initial) } }),
    claims: {}, sources: Object.fromEntries(sourcesFor(initial).map(key => [key, '0'])),
    domain: evidence(initial),
  }
}

function commandFor(snapshot: Snapshot, action: string, operation: OperationId) {
  const { growth } = journeyOf(snapshot).self
  return readCommand({
    world: snapshot.world.world, actor: growth.actor, operation, seen: snapshot.world.version, authority,
    input: { subject: root, action, at: ms(BigInt(growth.elapsedMs)), quantity: null },
  })
}

function authorize(snapshot: Snapshot, command: Command) {
  return equal(command, commandFor(snapshot, command.input.action, command.operation))
}

function quantities({ self: { growth, fruit, life } }: Journey) {
  return [growth.qi, growth.mind, fruit, life, openedCount(growth)]
}

function changes(before: Journey, after: Journey, event: Fact['event']): Change[] {
  const old = quantities(before), current = quantities(after)
  return units.flatMap((subject: BatchId, i) => old[i] === current[i] ? [] : [{
    subject, event, field: 'quantity' as const, before: pieces(BigInt(old[i])), after: pieces(BigInt(current[i])),
  }])
}

// G04 may make many private sub-transfers. Keep its original book as
// structured evidence; rebind each new fact to the one G05 operation, with
// G02 event ids, provenance, changes and causal links left intact.
function publish(s: Snapshot, command: Command, next: Journey): Decision {
  const prior = journeyOf(s)
  const g = next.self.growth
  const { world: book } = g.book
  const start = prior.self.growth.book.world.receipts.length
  const payments = book.receipts.slice(start)
  const turn = next.self.life !== prior.self.life
  const source = command.operation
  const at = ms(BigInt(g.elapsedMs))
  const stage = 3
  let order = BigInt(s.world.cursor.completed?.sequence.value ?? '0')
  const movements: Fact[] = payments.flatMap(r => r.result.facts.map(fact => ({
    ...fact, source, at, stage, sequence: sequence(++order),
  })))
  const completed = { event: ('event:g11-journey:' + source) as Fact['event'],
    at, stage, sequence: sequence(++order) } as const
  const decision: Fact = {
    ...completed, source, kind: 'control', rules, subject: root, actor: command.actor, where: '山居',
    cause: movements.at(-1)?.event ?? s.world.cursor.completed?.event ?? null,
    action: command.input.action, condition: command.authority.basis, effect: next.note,
    cost: '见本笔气、识、道果及实物差额', knownBy: [...new Set([command.actor, g.actor])],
  }
  const delta = [...payments.flatMap(r => r.result.changes), ...changes(prior, next, completed.event)]
  return {
    proposal: readProposal({
      kind: 'proposal', command, result: {
        status: 'accepted', source, before: command.seen, after: version(BigInt(command.seen.value) + 1n),
        facts: [...movements, decision], changes: delta, stop: null,
      },
    }),
    assets: book.assets,
    cursor: {
      rules, completed, random: random(s.world.cursor.random, next), carries: carries(next),
    },
    domain: evidence(next),
    touched: [...new Set([root, ...delta.map(change => change.subject), ...movements.map(f => f.subject),
      prior.self.growth.actor, g.actor])],
    ...(turn ? { irreversible: true, claim: 'g11:兵解:' + prior.self.life } : {}),
  }
}

function plan(s: Snapshot, command: Command): Decision {
  let next: Journey
  try {
    next = act(journeyOf(s).self, command.input.action)
  } catch (error) {
    return {
      assets: s.world.assets, cursor: s.world.cursor, domain: s.domain, touched: [],
      proposal: readProposal({
        kind: 'proposal', command, result: {
          status: 'rejected', reason: error instanceof Error ? error.message : '操作未能落笔',
          source: command.operation, before: s.world.version, after: s.world.version, changes: [], facts: [],
        },
      }),
    }
  }
  return publish(s, command, next)
}

export function recoverCultivation(s: Snapshot) {
  const world = readWorld(s.world)
  let expected = initialCultivation(world.world)
  const start = expected.world.receipts.length
  ensure(equal(expected.world.receipts, world.receipts.slice(0, start)), 'g11:seed')
  for (const { command, result } of world.receipts.slice(start)) {
    if (result.status === 'rejected') continue
    ensure(authorize(expected, command), 'g11:authority')
    const step = plan(expected, command)
    ensure(equal(step.proposal.result, result), 'g11:invalid-action')
    if (step.claim) {
      ensure(!Object.hasOwn(expected.claims, step.claim), 'g11:already-awarded')
      expected.claims[step.claim] = command.operation
    }
    for (const key of step.touched) expected.sources[key] = String(BigInt(expected.sources[key] ?? '0') + 1n)
    expected = {
      ...expected, domain: step.domain,
      world: { ...expected.world, assets: step.assets, cursor: step.cursor, version: result.after },
    }
  }
  ensure(equal(expected.domain, s.domain), 'g11:journey')
  ensure(equal(expected.sources, s.sources) && equal(expected.claims, s.claims), 'g11:revisions')
  ensure(equal(expected.world.assets, world.assets), 'g11:assets')
  ensure(equal(expected.world.cursor, world.cursor), 'g11:cursor')
  const current = journeyOf(expected)
  const { book } = current.self.growth
  ensure(auditHistory(book.world, book.history).ok && reconcile(book).ok, 'g11:ledger')
  return current
}

export const cultivationDomain: Domain = {
  authorize, plan,
  validate(snapshot) { recoverCultivation(snapshot) },
}

export function intent(view: View, action: string, operation: OperationId = `op:g11:${view.pointer}`) {
  return {
    command: commandFor(view.snapshot, action, operation), expectedSources: { ...view.snapshot.sources },
    observedBranch: view.branch, sourceNames: Object.keys(view.snapshot.sources),
  }
}

export type Submission = ReturnType<typeof intent>

export function submitCultivation(session: Session, submission: Submission) {
  const { command, expectedSources, observedBranch, sourceNames } = submission
  // A replay keeps the original observation even after new sources appeared
  // (for example, the new body's purse) or a new writer took over.
  ensure(observedBranch?.trim(), 'g11:branch-required')
  const visible = session.query()
  const current = visible?.branch === observedBranch && visible.snapshot.world.version.value === command.seen.value
  const required = current ? Object.keys(visible.snapshot.sources) : sourceNames
  ensure(expectedSources && required && Object.keys(expectedSources).length === required.length
    && [root, ...units, command.actor, ...required].every(key => Object.hasOwn(expectedSources, key)
      && typeof expectedSources[key] === 'string' && /^(0|[1-9][0-9]*)$/.test(expectedSources[key])),
  'g11:incomplete-sources')
  return session.submit(command, expectedSources, observedBranch)
}

export async function openCultivation(id: WorldId = cultivationWorld) {
  const existing = await open(id, cultivationDomain)
  if (existing.diagnostic !== 'not-found') return existing
  existing.close()
  try { return await create(initialCultivation(id), cultivationDomain) }
  catch (error) {
    if (error instanceof Error && error.message === 'already-exists') return open(id, cultivationDomain)
    throw error
  }
}
