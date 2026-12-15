// One G05 world, one source: reading position and completed trial reports are
// committed together. Neither a report nor a checkpoint can award an item.
import {
  draw, ms, pieces, readCommand, readProposal, readReceipt, readWorld, sequence, version,
  type Command, type Fact, type OperationId, type Position, type Receipt,
} from '../../../game/contracts'
import type { FrostReport } from '../../../game/combat'
import { create, open, type Decision, type Domain, type Session, type Snapshot } from '../../runtime'
import { checked, ensure, equal } from '../../storage'
import { original, rematch, validBookmark, type CombatBookmark } from './trial'

const world = 'world:g09-frost-archive-v2'
const subject = 'item:g09-frost-bookmark'
const actor = 'person:沈砚'
const rules = 'rule:g09-frost-archive-v2'

export type CombatReports = {
  readonly original: FrostReport
  readonly late: FrostReport | null
}

// G05 accepts only safe integers for JSON numbers. Time is unambiguous in
// ticks; partial HP, damage and poise keep their exact decimal representation.
function record(run: FrostReport, source: OperationId | null) {
  return {
    source, style: run.options.style, options: { ...run.options },
    outcome: run.outcome, tick: run.tick, foeHp: String(run.foeHp), selfHp: String(run.selfHp),
    events: run.events.map(e => ({
      tick: e.tick, move: e.move, contact: e.contact, amount: String(e.amount),
      foeHp: String(e.foeHp), selfHp: String(e.selfHp), ward: String(e.ward),
      poise: String(e.poise), weakUntil: e.weakUntil === null ? null : String(e.weakUntil),
    })),
  }
}

// Prior encounter is part of this synthetic world's starting state. A trial
// victory is not: until the last hit is observed, it cannot appear in history.
const first: CombatBookmark = { style: original.options.style, step: original.events.length }
function archive(mark: CombatBookmark, win: OperationId | null) {
  return { ...mark, reports: { original: record(original, null), late: win ? record(rematch, win) : null } }
}

export function initialBookmark(): Snapshot {
  return {
    world: readWorld({
      schema: 1, world, version: version(0n), receipts: [], assets: [],
      cursor: {
        rules, completed: null, carries: [],
        random: { seed: original.options.seed, streams: [{ lineage: subject, purpose: 'archive', triggered: draw(0n) }] },
      },
    }),
    sources: { [subject]: '0' }, claims: {}, domain: archive(first, null),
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

function finish(mark: CombatBookmark) {
  return mark.style === rematch.options.style && mark.step === rematch.events.length && rematch.outcome === '胜'
}

function checkpoint(s: Snapshot, command: Command, mark: CombatBookmark) {
  const position: Position = {
    at: command.input.at, stage: 6, sequence: sequence(s.world.version.value), event: `event:${command.operation}`,
  }
  const fact: Fact = {
    ...position, kind: 'checkpoint', source: command.operation, rules, actor, subject,
    cause: s.world.cursor.completed?.event ?? null, where: '玄冰寒潭', knownBy: [actor],
    action: '记下试影', condition: mark.style, effect: `已阅 ${mark.step} 击${finish(mark) ? ' · 试胜无赏' : ''}`, cost: '无',
  }
  return {
    proposal: readProposal({
      kind: 'proposal', command, result: {
        status: 'accepted', source: command.operation, before: command.seen,
        after: version(BigInt(command.seen.value) + 1n), facts: [fact], changes: [], stop: null,
      },
    }),
    touched: [subject], assets: [], cursor: { ...s.world.cursor, completed: position },
  }
}

// Replaying a battle never replaces the evidence for the first completed win.
// Rejected receipts reserve an operation ID, but cannot move the playhead or
// establish victory. Rebuild only the two final reports, not a copy per hit.
function reconstruct(actual: Snapshot) {
  const expected = initialBookmark()
  const history: Receipt[] = []
  let mark = first
  let win: OperationId | null = null
  for (const entry of actual.world.receipts) {
    if (entry.result.status === 'rejected') {
      history.push(entry)
      continue
    }
    const next = readMark(entry.command)
    ensure(next && authorize(expected, entry.command), 'invalid-bookmark-command')
    mark = next
    if (finish(mark)) win ??= entry.command.operation
    const decision = checkpoint(expected, entry.command, mark)
    history.push(readReceipt({ ...decision.proposal, kind: 'receipt' }))
    expected.world = { ...expected.world, version: decision.proposal.result.after, cursor: decision.cursor }
    expected.sources[subject] = expected.world.version.value
  }
  expected.world = { ...expected.world, receipts: history }
  expected.domain = archive(mark, win)
  ensure(equal(expected, actual), 'inconsistent-bookmark-history')
  return { mark, win }
}

function plan(s: Snapshot, command: Command): Decision {
  const mark = readMark(command)
  ensure(mark && authorize(s, command), 'invalid-bookmark-command')
  const { win } = reconstruct(s)
  return {
    ...checkpoint(s, command, mark),
    domain: archive(mark, win ?? (finish(mark) ? command.operation : null)),
  }
}

export const bookmarks: Domain = { authorize, plan, validate: s => { reconstruct(s) } }

// Display only recomputed, verified projections of the published G05 snapshot.
// Keep the same model available to G10 without importing the demonstration shell.
export function readCombatArchive(s: Snapshot): { mark: CombatBookmark; reports: CombatReports } {
  const { mark, win } = reconstruct(checked(s))
  return { mark: { ...mark }, reports: { original, late: win ? rematch : null } }
}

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
