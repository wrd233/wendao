import {
  readCommand, readProposal, readWorld, sameWorld, type OperationId, type PersonId, type WorldId,
} from '../../../game/contracts'
import { auditHistory, rebuild, reconcile } from '../../../game/assets'
import {
  allowedIntent, beginGift, commandForGift, deposit, describeGift, grant, house, planGift, purse,
  qing, shen, sword, type Intent, type Ledger, type Plan, type Settlement,
} from '../../../game/relationships'
import {
  create, open, type Decision, type Domain, type Json, type Session, type Snapshot, type View,
} from '../../runtime'
import { encodeSave, ensure, equal } from '../../storage'
import { event, fields, history, natural, nullable, oneOf, operation, record } from '../../runtime/domain-shape'

export const giftWorld = 'world:g08-houchao-v2'
const lifeClaim = 'g08:芦津:首世:落笔'
const mirror = 'g08:因果镜'
const sourceKeys = [sword, shen, qing, house, purse, deposit, grant, mirror]

type Evidence = {
  format: 'G08/2'
  history: Ledger['book']['history']
  settlement: Ledger['settlement']
}

// G04 handles proof replay below. Check the wire shape first, including the
// nullable (but never absent) settlement used by the authorization path.
const checkEvidence = fields<Evidence>({
  format: oneOf('G08/2'), history,
  settlement: nullable(fields<Settlement>({
    choice: oneOf('gift', 'carry'), operation, event, subject: oneOf(sword), life: oneOf(2),
    before: natural, limit: natural, carried: natural, medicineHouse: natural, allowance: natural, stones: natural,
  })),
})

function assertEvidence(value: unknown): asserts value is Evidence & Json {
  record(value, 'g08:domain')
  ensure(value.format === 'G08/2', 'g08:unknown-format:domain.format')
  checkEvidence(value, 'g08:domain')
}

// One published inventory. G04's structured movement proofs and the derived
// allocation belong to the same immutable G05 frame as the parent receipt.
function evidence({ book, settlement }: Ledger): Json {
  const data: Evidence = { format: 'G08/2', history: book.history, settlement }
  const copy: unknown = structuredClone(data)
  assertEvidence(copy)
  return copy
}

function sidecar(s: Snapshot): Evidence {
  assertEvidence(s.domain)
  return s.domain
}

function initialSources() {
  return { [sword]: '1', [purse]: '1', [shen]: '0', [qing]: '0', [house]: '0',
    [deposit]: '0', [grant]: '0', [mirror]: '0' } as Record<string, string>
}

export function initialGift(id: WorldId = giftWorld): Snapshot {
  const seed = beginGift(id)
  return {
    world: seed.book.world, domain: evidence(seed), claims: {}, sources: initialSources(),
  }
}

function decision({ proposal, next }: Plan): Decision {
  const { assets, cursor } = next.book.world
  const touched = [sword, shen, qing]
  const given = assets.some(a => a.subject === sword && a.title.kind === 'sole' && a.title.owner === qing)
  return {
    proposal, assets, cursor, domain: evidence(next),
    ...(next.settlement
      ? { touched: [...touched, purse, house, grant, mirror, ...(next.settlement.carried ? [deposit] : [])],
        irreversible: true, claim: lifeClaim }
      : { touched, irreversible: given }),
  }
}

// G05 owns operation ids (including rejected ones) and increments once per
// decision. G04's private *calculation* increments once per physical movement.
// Expand from verified root commands rather than manufacturing sub-receipts
// from display text. No G04 preview becomes public before G05 publishes.
function replay(s: Snapshot) {
  const data = sidecar(s)
  const world = readWorld(s.world)
  const seed = beginGift(world.world)
  const start = seed.book.world.receipts.length
  ensure(equal(world.receipts.slice(0, start), seed.book.world.receipts), 'g08:invalid-source')
  let current = seed
  const sources = initialSources()
  const claims: Snapshot['claims'] = {}
  for (const receipt of world.receipts.slice(start)) {
    if (receipt.result.status === 'rejected') continue
    const plan = planGift(current, receipt.command)
    ensure(plan && equal(plan.proposal.result, receipt.result), 'g08:invalid-operation')
    const { touched, claim } = decision(plan)
    for (const key of touched) sources[key] = (BigInt(sources[key]) + 1n).toString()
    if (claim) claims[claim] = receipt.command.operation
    current = plan.next
  }
  return { current, sources, claims, data }
}

// Expose only a reconstructed, checked G04 book for independent inspection.
export function recoverGift(s: Snapshot) {
  const { current, sources, claims, data } = replay(s)
  const { world } = s
  // Keep the stored root assets for comparison. A forged title must identify
  // the exact asset/field even if the G02 structural reader accepts it.
  const expanded = { ...current.book.world, assets: world.assets }
  const audit = auditHistory(expanded, data.history)
  if (!audit.ok) throw new Error(`g08:${audit.subject}:${audit.field}`)
  const original = world.assets.filter(a => a.subject.startsWith('item:'))
  ensure(original.length === 1 && original[0].subject === sword, 'g08:expected-one-original')
  const rebuilt = rebuild(expanded, data.history)
  ensure(rebuilt.ok && sameWorld(rebuilt.world, expanded), 'g08:invalid-rebuild')
  ensure(reconcile({ world: expanded, history: data.history }).ok, 'g08:unbalanced')
  ensure(equal(current.book.world.cursor, world.cursor), 'g08:invalid-cursor')
  ensure(equal(evidence(current), s.domain), 'g08:invalid-evidence')
  ensure(equal(claims, s.claims) && equal(sources, s.sources), 'g08:invalid-revisions')
  return current
}

export const giftDomain: Domain = {
  validate(s) { recoverGift(s) },
  authorize(s, command) {
    // Only inspect current ownership in the final IDB authorization check.
    // G04 planning, replay and verification stay outside the transaction.
    const data = sidecar(s)
    return allowedIntent({ book: { world: s.world, history: data.history }, settlement: data.settlement }, command) !== null
  },
  plan(s, command) {
    const plan = planGift(replay(s).current, command)
    if (plan) return decision(plan)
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
  return describeGift(recoverGift(snapshot))
}

export function giftCommand(snapshot: Snapshot, intent: Intent, operation: OperationId, actor?: PersonId) {
  const command = commandForGift(replay(snapshot).current, intent, operation, actor)
  return readCommand({ ...command, seen: snapshot.world.version })
}

// An uncommitted choice has a deterministic tentative id, not an advancing
// counter, UUID allocation or saved reservation. Retrying uses the original id.
export function previewGift(view: View, intent: Intent, operation: OperationId = `op:g08:${view.pointer}:${intent}`) {
  const { snapshot, branch } = view
  const current = recoverGift(snapshot)
  const command = readCommand({ ...commandForGift(current, intent, operation), seen: snapshot.world.version })
  const plan = planGift(current, command)
  return {
    intent, command, expectedSources: { ...snapshot.sources }, observedBranch: branch,
    before: describeGift(current), after: plan ? describeGift(plan.next) : null,
  }
}

export type GiftPreview = ReturnType<typeof previewGift>
export type Submission = Pick<GiftPreview, 'command' | 'expectedSources' | 'observedBranch'>

export function submitGift(session: Session, { command, expectedSources, observedBranch }: Submission) {
  // Never replace an old branch/source with the current one during retry.
  ensure(typeof observedBranch === 'string' && observedBranch.trim().length, 'g08:missing-branch')
  ensure(expectedSources && Object.keys(expectedSources).length === sourceKeys.length && sourceKeys.every(key =>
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
    if (error instanceof Error && error.message === 'already-exists') return open(id, giftDomain)
    throw error
  }
}

async function writer(session: Session) {
  ensure(session.mode === 'writer', 'g08:not-writer')
  const current = await session.refresh()
  ensure(current && session.mode === 'writer', 'g08:not-writer')
  return current
}

export async function previewReset(session: Session) {
  const current = await writer(session)
  const bytes = await encodeSave(initialGift(current.snapshot.world.world))
  ensure(session.mode === 'writer', 'g08:not-writer')
  const preview = await session.previewImport(bytes)
  if (session.mode !== 'writer' || current.pointer !== preview.current.pointer) {
    session.cancel(preview)
    throw new Error('g08:stale-reset')
  }
  return preview
}

// Check the actual irreversible anchor. Do not hand a redeemable rollback
// token to the view: this page only offers a read-only comparison.
export async function inspectBeforeGift(session: Session) {
  const current = await writer(session)
  ensure(current.irreversible && session.mode === 'writer', 'g08:no-anchor')
  const preview = await session.previewRollback('irreversible')
  session.cancel(preview)
  ensure(session.mode === 'writer' && current.pointer === preview.current.pointer &&
    current.irreversible === preview.target.pointer, 'g08:stale-anchor')
  return { before: inspectGift(preview.target.snapshot), lost: preview.lost, pointer: preview.target.pointer }
}
