// Synthetic G07/G08 consumer, not a production inventory or clock.
import {
  draw, encodeWorld, ms, pieces, readCommand, readProposal, readReceipt, readWorld, rightsOf, sequence, version,
  type Asset, type BatchId, type Command, type EventId, type Fact, type OperationId, type WorldId,
} from '../../game/contracts'
import type { Decision, Domain, Snapshot } from './index'

const actor = 'person:demo'
const rules = 'rule:g05-demo'
const authority = { kind: 'direct', basis: 'demo-owner' } as const
const entitlement = 'life:demo:first'
const subjects = { spend: 'batch:stock', claim: 'batch:reward' } as const

function evidence(lastAction: OperationId) {
  return { kind: 'g05-demo-v1', inProcess: 'batch:kiln', consumedNotification: 'event:seed-kiln', lastAction }
}

function event(c: Command, subject: BatchId, id: EventId, order: bigint, effect: string): Fact {
  return {
    at: c.input.at, stage: 3, sequence: sequence(order), event: id, source: c.operation,
    kind: 'asset', cause: null, rules, subject, actor, where: '合成账房',
    action: c.input.action, condition: c.authority.basis, effect,
    cost: c.input.action === 'spend' ? '库存一件' : '无', knownBy: [actor],
  }
}

function position({ at, stage, sequence, event }: Fact) {
  return { at, stage, sequence, event }
}

export function initial(id: WorldId = 'world:demo'): Snapshot {
  const command = readCommand({
    world: id, operation: 'op:seed', seen: version(0n), actor, authority,
    input: { action: 'seed', subject: subjects.spend, at: ms(0n), quantity: pieces(2n) },
  })
  const facts = [
    event(command, subjects.spend, 'event:seed-stock', 0n, '库存二件'),
    event(command, subjects.claim, 'event:seed-reward', 1n, '奖励账为空'),
    event(command, 'batch:kiln', 'event:seed-kiln', 2n, '一件在制'),
  ]
  const assets = facts.map(({ event, subject }, i): Asset => ({
    subject, origin: event, custody: event, title: { kind: 'sole', owner: actor },
    holder: actor, state: i === 2 ? 'in-process' : 'stock',
    users: [actor], disposers: [actor], quantity: pieces([2n, 0n, 1n][i]), reservations: [],
  }))
  const seed = readReceipt({
    kind: 'receipt', command, result: {
      status: 'accepted', source: command.operation, before: command.seen, after: version(1n), facts,
      changes: assets.filter(a => a.quantity.value !== '0').map(a => ({
        event: a.origin, subject: a.subject, field: 'quantity', before: pieces(0n), after: a.quantity,
      })), stop: null,
    },
  })
  const world = readWorld({
    schema: 1, world: id, version: seed.result.after, receipts: [seed], assets,
    cursor: {
      rules, completed: position(facts[2]),
      random: { seed: '17', streams: [{ lineage: 'batch:kiln', purpose: 'demo', triggered: draw(3n) }] },
      carries: [{ batch: 'batch:kiln', remainder: { unit: 'piece', numerator: '1', denominator: '3' } }],
    },
  })
  return {
    world, domain: evidence(command.operation), claims: {},
    sources: Object.fromEntries(assets.map(a => [a.subject, '1'])),
  }
}

export function request({ world }: Snapshot, action: keyof typeof subjects, op?: OperationId): Command {
  return readCommand({
    world: world.world, operation: op ?? 'op:' + action + '-' + world.version.value,
    seen: world.version, actor, authority,
    input: { action, subject: subjects[action], at: ms(world.version.value), quantity: pieces(1n) },
  })
}

// This harness is bound to one trusted principal and fixed, one-unit actions.
// Real callers must supply their own identity/permission check, not trust "basis".
function authorize(s: Snapshot, c: Command): boolean {
  const action = c.input.action
  if (action !== 'spend' && action !== 'claim') return false
  const rights = rightsOf(s.world.assets, subjects[action], actor)
  return rights.owner && rights.holder
    && JSON.stringify(readCommand(c)) === JSON.stringify(request(s, action, c.operation))
}

function plan({ world, domain }: Snapshot, command: Command): Decision {
  const claim = command.input.action === 'claim'
  const subject = claim ? subjects.claim : subjects.spend
  const before = world.assets.find(a => a.subject === subject)!.quantity
  const after = BigInt(before.value) + (claim ? 1n : -1n)
  const base = { source: command.operation, before: world.version }
  if (after < 0n) {
    return {
      proposal: readProposal({
        kind: 'proposal', command, result: {
          ...base, status: 'rejected', after: world.version, reason: 'insufficient-stock', facts: [], changes: [],
        },
      }),
      assets: world.assets, cursor: world.cursor, domain, touched: [],
    }
  }
  const fact = event(command, subject, `event:apply:${command.operation}`, 0n, claim ? '首奖入账一件' : '扣用一件')
  const quantity = pieces(after)
  return {
    proposal: readProposal({
      kind: 'proposal', command, result: {
        ...base, status: 'accepted', after: version(BigInt(world.version.value) + 1n), facts: [fact],
        changes: [{ event: fact.event, subject, field: 'quantity', before, after: quantity }], stop: null,
      },
    }),
    assets: world.assets.map(a => a.subject === subject ? { ...a, quantity } : a),
    cursor: { ...world.cursor, completed: position(fact) }, domain: evidence(command.operation),
    touched: [subject], ...(claim ? { claim: entitlement } : { irreversible: true }),
  }
}

// G02 checks the shape and references. The sample has stronger invariants: derive
// its accepted effects from the synthetic seed and account for each entitlement.
function validate(s: Snapshot) {
  let expected = initial(s.world.world)
  const history = [...expected.world.receipts]
  for (const receipt of s.world.receipts.slice(1)) {
    if (receipt.result.status === 'rejected') {
      history.push(receipt)
      continue
    }
    if (!authorize(expected, receipt.command)) throw new Error('demo: invalid action')
    const step = plan(expected, receipt.command)
    if (step.proposal.result.status !== 'accepted') throw new Error('demo: invalid debit')
    if (step.claim && expected.claims[step.claim]) throw new Error('demo: duplicate award')
    history.push(readReceipt({ ...step.proposal, kind: 'receipt' }))
    for (const key of step.touched) expected.sources[key] = (BigInt(expected.sources[key]) + 1n).toString()
    expected = {
      ...expected, domain: step.domain,
      claims: step.claim ? { ...expected.claims, [step.claim]: receipt.command.operation } : expected.claims,
      world: { ...expected.world, version: step.proposal.result.after, assets: step.assets, cursor: step.cursor, receipts: history },
    }
  }
  if (encodeWorld(s.world) !== encodeWorld({ ...expected.world, receipts: history })) throw new Error('demo: inconsistent ledger')
  if (JSON.stringify(s.claims) !== JSON.stringify(expected.claims)) throw new Error('demo: inconsistent claims')
  // External source revisions may advance independently, never behind recorded effects.
  for (const [key, minimum] of Object.entries(expected.sources)) {
    if (!Object.hasOwn(s.sources, key) || BigInt(version(s.sources[key]).value) < BigInt(minimum)) {
      throw new Error('demo: invalid source version:' + key)
    }
  }
  const data = s.domain
  if (!data || typeof data !== 'object' || Array.isArray(data)
      || Object.keys(data).length !== Object.keys(expected.domain ?? {}).length
      || Object.entries(expected.domain ?? {}).some(([key, value]) => data[key] !== value)) {
    throw new Error('demo: inconsistent domain')
  }
}

export const sample: Domain = { authorize, plan, validate }
