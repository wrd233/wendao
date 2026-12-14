import {
  readProposal, readWorld, type OperationId, type PersonId, type WorldId,
} from '../../../game/contracts'
import { auditHistory } from '../../../game/assets'
import {
  allowedIntent, beginGift, commandForGift, describeGift, planGift, qing, sword,
  type Intent, type Ledger, type Plan,
} from '../../../game/relationships'
import {
  create, open, type Decision, type Domain, type Json, type Session, type Snapshot, type View,
} from '../../runtime'
import { encodeSave, ensure, equal } from '../../storage'

export const giftWorld = 'world:g08-houchao-v1'
const lifeClaim = 'g08:芦津:首世:落笔'
const purse = 'g08:私财'
const mirror = 'g08:因果镜'

type Evidence = {
  format: 'G08/1'
  history: Ledger['book']['history']
  settlement: Ledger['settlement']
}

// G05 stores G02 once; the domain owns only G04 evidence and the structured
// allocation bound to the same operation. There is no second mutable inventory.
function evidence({ book, settlement }: Ledger): Json {
  const data: Evidence = { format: 'G08/1', history: book.history, settlement }
  return JSON.parse(JSON.stringify(data))
}

function ledger(s: Snapshot): Ledger {
  const data = s.domain as unknown as Evidence
  ensure(data?.format === 'G08/1' && Array.isArray(data.history), 'g08:unknown-format')
  return { book: { world: s.world, history: data.history }, settlement: data.settlement }
}

export function initialGift(id: WorldId = giftWorld): Snapshot {
  const seed = beginGift(id)
  return {
    world: seed.book.world, domain: evidence(seed), claims: {},
    sources: { [sword]: '1', [qing]: '0', [purse]: '0', [mirror]: '0' },
  }
}

function decision({ proposal, next }: Plan): Decision {
  const { assets, cursor } = next.book.world
  const touched = [sword, qing]
  return {
    proposal, assets, cursor, domain: evidence(next),
    ...(next.settlement
      ? { touched: [...touched, purse, mirror], irreversible: true, claim: lifeClaim }
      : { touched }),
  }
}

// Replay the allowlisted encounter from its independent receipt of supply.
// G04 checks actual provenance/title; G08 also proves the identity of that
// original, mutual exclusion, inherited purse, claims and all revision tokens.
function validate(s: Snapshot) {
  const world = readWorld(s.world)
  const audit = auditHistory(world, ledger(s).book.history)
  if (!audit.ok) throw new Error(`g08:${audit.subject}:${audit.field}`)
  ensure(audit.subjects === 1, 'g08:expected-one-original')
  const seed = initialGift(world.world)
  const start = seed.world.receipts.length
  ensure(equal(world.receipts.slice(0, start), seed.world.receipts), 'g08:invalid-source')
  let current = ledger(seed)
  const { sources, claims } = seed
  for (const receipt of world.receipts.slice(start)) {
    if (receipt.result.status === 'rejected') {
      const book = current.book
      const receipts = [...book.world.receipts, receipt]
      current = { ...current, book: { ...book, world: { ...book.world, receipts } } }
      continue
    }
    const plan = planGift(current, receipt.command)
    ensure(plan && equal(plan.proposal.result, receipt.result), 'g08:invalid-operation')
    const { touched, claim } = decision(plan)
    for (const key of touched) sources[key] = (BigInt(sources[key]) + 1n).toString()
    if (claim) claims[claim] = receipt.command.operation
    current = plan.next
  }
  ensure(equal(current.book.world, world), 'g08:invalid-world')
  ensure(equal(evidence(current), s.domain), 'g08:invalid-evidence')
  ensure(equal(claims, s.claims) && equal(sources, s.sources), 'g08:invalid-revisions')
}

export const giftDomain: Domain = {
  validate,
  authorize: (s, command) => allowedIntent(ledger(s), command) !== null,
  plan(s, command) {
    const plan = planGift(ledger(s), command)
    if (plan) return decision(plan)
    // A valid capability does not let a caller substitute another recipient,
    // change the G04 envelope or turn a different command into a gift.
    return {
      assets: s.world.assets, cursor: s.world.cursor, domain: s.domain, touched: [],
      proposal: readProposal({
        kind: 'proposal', command, result: {
          status: 'rejected', reason: 'g08:invalid-terms', source: command.operation,
          before: s.world.version, after: s.world.version, changes: [], facts: [],
        },
      }),
    }
  },
}

export function inspectGift(snapshot: Snapshot) {
  return describeGift(ledger(snapshot))
}

export function giftCommand(snapshot: Snapshot, intent: Intent, operation: OperationId, actor?: PersonId) {
  return commandForGift(ledger(snapshot), intent, operation, actor)
}

export function previewGift(view: View, intent: Intent, operation: OperationId = `op:${crypto.randomUUID()}`) {
  const { snapshot, branch } = view
  const command = giftCommand(snapshot, intent, operation)
  const plan = planGift(ledger(snapshot), command)
  return {
    intent, command, expectedSources: { ...snapshot.sources }, observedBranch: branch,
    before: inspectGift(snapshot), after: plan ? describeGift(plan.next) : null,
  }
}

export type GiftPreview = ReturnType<typeof previewGift>
export type Submission = Pick<GiftPreview, 'command' | 'expectedSources' | 'observedBranch'>

// Cancel = discard the preview. No reservation, event, write or re-issued
// operation. On retry retain the original evidence, never rebase the decision.
export function submitGift(session: Session, { command, expectedSources, observedBranch }: Submission) {
  // A JS caller must not accidentally enter G05's optional-argument path.
  // Validate the captured evidence, not current revisions: G05 adjudicates stale intents.
  const keys = [sword, qing, purse, mirror]
  ensure(typeof observedBranch === 'string' && observedBranch.trim().length, 'g08:missing-branch')
  ensure(expectedSources && Object.keys(expectedSources).length === keys.length && keys.every(key =>
    Object.hasOwn(expectedSources, key) && typeof expectedSources[key] === 'string' &&
    /^(0|[1-9][0-9]*)$/.test(expectedSources[key])), 'g08:incomplete-sources')
  return session.submit(command, expectedSources, observedBranch)
}

export async function openGift(id: WorldId = giftWorld) {
  const existing = await open(id, giftDomain)
  if (existing.diagnostic !== 'not-found') return existing
  existing.close()
  try { return await create(initialGift(id), giftDomain) }
  catch (error) {
    // An overlapping tab may have published its seed since our empty read.
    if (error instanceof Error && error.message === 'already-exists') return open(id, giftDomain)
    throw error
  }
}

export async function previewReset(session: Session) {
  const current = session.query()
  ensure(current, 'g08:no-current')
  return session.previewImport(await encodeSave(initialGift(current.snapshot.world.world)))
}
