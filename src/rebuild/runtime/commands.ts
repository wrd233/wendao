import {
  classify, readProposal, readReceipt, type Change, type Command, type Cursor,
  type Proposal, type Receipt, type WorldRecord,
} from '../../game/contracts'
import { checkedAppend, forDomain } from '../storage/format'
import { ensure, equal, type Json, type Snapshot } from '../storage'

export interface Decision {
  proposal: Proposal
  assets: WorldRecord['assets']
  cursor: Cursor
  domain: Json
  touched: string[]
  claim?: string
  irreversible?: boolean
}

export interface Domain {
  // Fast, trusted capability check, repeated on the final transaction snapshot.
  authorize(snapshot: Snapshot, command: Command): boolean
  plan(snapshot: Snapshot, command: Command): Decision | Promise<Decision>
  // Throws on unsupported rule sets, inconsistent evidence, or broken invariants.
  validate(snapshot: Snapshot): void
}

export interface Result {
  kind: 'committed' | 'rejected' | 'replay'
  changes: readonly Change[]
  receipt?: Receipt
  reason?: string
}

export const refused = (reason: string): Result => ({ kind: 'rejected', reason, changes: [] })

function admission(s: Snapshot, c: Command, domain: Domain, expected: Record<string, string>) {
  const preliminary = classify(s.world, c, true)
  if (preliminary.kind !== 'ready') return preliminary
  const permit = domain.authorize(forDomain(s), structuredClone(c))
  const authorized = classify(s.world, c, permit)
  if (authorized.kind !== 'ready') return authorized
  if ((Object.hasOwn(s.sources, c.input.subject) && !Object.hasOwn(expected, c.input.subject))
    || Object.entries(expected).some(([key, value]) => !Object.hasOwn(s.sources, key) || s.sources[key] !== value)) {
    return { kind: 'rejected', reason: 'source-changed' } as const
  }
  return authorized
}

function reject(s: Snapshot, c: Command, reason: string): Proposal {
  return readProposal({
    kind: 'proposal', command: c, result: {
      status: 'rejected', source: c.operation, before: s.world.version, after: s.world.version,
      facts: [], changes: [], reason,
    },
  })
}

interface Candidate {
  snapshot: Snapshot
  receipt: Receipt
  irreversible: boolean
  review: (actual: Snapshot) => void
}

// A plan can discover additional sources beyond the command's direct subject.
// Bad plans remain errors; missing observations are normal admission failures.
function observed(s: Snapshot, { assets, touched }: Decision, expected: Record<string, string>) {
  const keys = new Set(touched)
  ensure(Array.isArray(touched) && keys.size === touched.length, 'duplicate-source')
  const old = new Map(s.world.assets.map(a => [a.subject, a]))
  const next = new Map(assets.map(a => [a.subject, a]))
  for (const subject of new Set([...old.keys(), ...next.keys()])) {
    if (!equal(old.get(subject) ?? null, next.get(subject) ?? null)) ensure(keys.has(subject), 'untracked:' + subject)
  }
  for (const key of keys) {
    ensure(typeof key === 'string' && key.trim() && key !== '__proto__', 'invalid-source')
  }
  return touched.every(key => !Object.hasOwn(s.sources, key) || Object.hasOwn(expected, key))
}

function apply(s: Snapshot, c: Command, receipt: Receipt, decision: Decision | undefined) {
  const world = { ...s.world, receipts: [...s.world.receipts, receipt], version: receipt.result.after }
  // Rejection consumes only an operation id. No sidecar from a refused plan
  // (not even a notification bit, cursor or reservation) may escape.
  if (receipt.result.status === 'rejected') return checkedAppend(s, { ...s, world })
  ensure(decision, 'missing-decision')
  const { assets, cursor, domain, claim, touched } = decision
  const sources = { ...s.sources }
  for (const key of touched) {
    const known = Object.hasOwn(sources, key)
    sources[key] = (BigInt(known ? sources[key] : '0') + 1n).toString()
  }
  const claims = claim === undefined ? s.claims : { ...s.claims, [claim]: c.operation }
  return checkedAppend(s, { world: { ...world, assets, cursor }, sources, claims, domain })
}

// All slow computation, G02 encoding, and domain validation happen before the
// readwrite transaction. Its synchronous review catches mid-flight changes.
export async function prepare(
  s: Snapshot, command: Command, expected: Record<string, string>, domain: Domain,
): Promise<Result | Candidate> {
  const first = admission(s, command, domain, expected)
  if (first.kind === 'replay') return { kind: 'replay', receipt: first.prior, changes: [] }
  let decision: Decision | undefined
  let proposal: Proposal
  if (first.kind === 'rejected') {
    if (first.reason === 'wrong-world' || first.reason === 'conflict') return refused(first.reason)
    proposal = reject(s, command, first.reason)
  } else {
    decision = structuredClone(await domain.plan(forDomain(s), structuredClone(command)))
    proposal = readProposal(decision.proposal)
    ensure(equal(proposal.command, command), 'proposal-command')
    ensure(proposal.result.before.value === s.world.version.value, 'proposal-version')
    if (decision.claim !== undefined && proposal.result.status === 'accepted') {
      ensure(typeof decision.claim === 'string' && decision.claim.trim(), 'invalid-claim')
      if (Object.hasOwn(s.claims, decision.claim)) proposal = reject(s, command, 'already-claimed')
    }
    if (proposal.result.status === 'accepted' && !observed(s, decision, expected)) {
      proposal = reject(s, command, 'source-changed')
    }
  }

  // Private candidate only; never return this receipt to a caller before IDB
  // completion and verified readback. G02 checks the entire appended history.
  const receipt = readReceipt({ ...proposal, kind: 'receipt' })
  const snapshot = apply(s, command, receipt, decision)
  domain.validate(forDomain(snapshot))
  return {
    snapshot, receipt, irreversible: receipt.result.status === 'accepted' && decision?.irreversible === true,
    review(actual) {
      const final = admission(actual, command, domain, expected)
      ensure(equal(first, final), final.kind === 'rejected' ? final.reason : 'head-moved')
      if (decision?.claim && receipt.result.status === 'accepted') {
        ensure(!Object.hasOwn(actual.claims, decision.claim), 'already-claimed')
      }
    },
  }
}
