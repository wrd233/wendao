// The second G05 world is a reader's position, never a battle payout or a clock.
// A step counts viewed events; HP, damage and outcomes are re-derived by G09.
import {
  draw, ms, pieces, readCommand, readProposal, readReceipt, readWorld, sequence, version,
  type Command, type Fact, type OperationId, type Position, type Receipt,
} from '../../src/game/contracts'
import { create, open, type Decision, type Domain, type Session, type Snapshot } from '../../src/rebuild/runtime'
import { ensure, equal } from '../../src/rebuild/storage'
import { validBookmark, type CombatBookmark } from '../../src/rebuild/features/combat'

const world = 'world:g09-frost-bookmark-v1'
const subject = 'item:g09-frost-bookmark'
const actor = 'person:沈砚'
const rules = 'rule:g09-frost-bookmark-v1'

export function initialBookmark(): Snapshot {
  return {
    world: readWorld({
      schema: 1, world, version: version(0n), receipts: [], assets: [],
      cursor: {
        rules, completed: null, carries: [],
        random: { seed: '0', streams: [{ lineage: subject, purpose: 'archive', triggered: draw(0n) }] },
      },
    }),
    sources: { [subject]: '0' }, claims: {}, domain: null,
  }
}

export function bookmarkCommand(s: Snapshot, mark: CombatBookmark, operation: OperationId): Command {
  ensure(validBookmark(mark), 'invalid-bookmark')
  return readCommand({
    world, actor, operation, seen: s.world.version,
    authority: { kind: 'direct', basis: '本人试影书签' },
    input: { subject, action: mark.style, quantity: pieces(BigInt(mark.step)), at: ms(0n) },
  })
}

function readMark(c: Command) {
  const mark = { style: c.input.action, step: Number(c.input.quantity?.value) }
  return validBookmark(mark) ? mark : null
}

function authorize(s: Snapshot, c: Command): boolean {
  const mark = readMark(c)
  return mark !== null && equal(c, bookmarkCommand(s, mark, c.operation))
}

function plan(s: Snapshot, command: Command): Decision {
  const mark = readMark(command)
  ensure(mark && authorize(s, command), 'invalid-bookmark-command')
  const position: Position = {
    at: command.input.at, stage: 6, sequence: sequence(s.world.version.value), event: `event:${command.operation}`,
  }
  const fact: Fact = {
    ...position, kind: 'checkpoint', source: command.operation, rules, actor, subject,
    cause: s.world.cursor.completed?.event ?? null, where: '芦津', knownBy: [actor],
    action: '记下试影', condition: mark.style, effect: `已阅 ${mark.step} 击`, cost: '无',
  }
  return {
    proposal: readProposal({
      kind: 'proposal', command, result: {
        status: 'accepted', source: command.operation, before: command.seen,
        after: version(BigInt(command.seen.value) + 1n), facts: [fact], changes: [], stop: null,
      },
    }),
    touched: [subject], domain: { ...mark }, assets: [], cursor: { ...s.world.cursor, completed: position },
  }
}

// Reconstruct every accepted checkpoint from the original command. Rejected
// receipts use up operation ids but never move the bookmark or the sources.
function validate(actual: Snapshot) {
  const expected = initialBookmark()
  const history: Receipt[] = []
  for (const entry of actual.world.receipts) {
    if (entry.result.status === 'rejected') {
      history.push(entry)
      continue
    }
    const decision = plan(expected, entry.command)
    history.push(readReceipt({ ...decision.proposal, kind: 'receipt' }))
    expected.world = { ...expected.world, version: decision.proposal.result.after, cursor: decision.cursor }
    expected.sources[subject] = expected.world.version.value
    expected.domain = decision.domain
  }
  expected.world = { ...expected.world, receipts: history }
  ensure(equal(expected, actual), 'inconsistent-bookmark-history')
}

export const bookmarks: Domain = { authorize, plan, validate }

export async function openBookmarks() {
  const current = await open(world, bookmarks)
  if (current.diagnostic !== 'not-found') return current
  current.close()
  try {
    return await create(initialBookmark(), bookmarks)
  } catch (error) {
    // Two first visits may both observe an empty world. Never overwrite the winner.
    if (error instanceof Error && error.message === 'already-exists') return open(world, bookmarks)
    throw error
  }
}

export async function saveBookmark(session: Session, mark: CombatBookmark) {
  const seen = session.query()
  ensure(seen && session.mode === 'writer', 'not-writer')
  const command = bookmarkCommand(seen.snapshot, mark, `op:g09:${crypto.randomUUID()}`)
  const result = await session.submit(command, seen.snapshot.sources, seen.branch)
  ensure(result.receipt?.result.status === 'accepted', result.reason ?? 'bookmark-not-saved')
}
