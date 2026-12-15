import {
  draw, ms, readCommand, readProposal, readWorld, sequence, version,
  type Command, type Cursor, type OperationId, type Version,
} from '../../../game/contracts'
import {
  advanceJourney, IDENTITY_CLUES, jadeBattle, sendMessage, startJourney, WORLD_PLACES,
  type IdentityClue, type WorldSeason, type WorldSpeed,
} from '../../../game/world'
import { create, open, type Decision, type Domain, type Session, type Snapshot, type View } from '../../runtime'
import { ensure, equal } from '../../storage'

const id = 'world:g16-travel'
const actor = 'person:沈砚'
const subject = 'batch:g16-travel'
const basis = '九州行记·试卷'
type Departure = { from: string; to: string; speed: WorldSpeed; season: WorldSeason; startMs: number; arrivalMs: number }
type Notice = { from: string; to: string; sentMs: number; arrivalMs: number; mark: string }
export type TravelState = {
  at: string | null
  nowMs: number
  trip: Departure | null
  letter: Notice | null
  clues: IdentityClue[]
  trial: null | { general: boolean; remaining: number }
}
export type Intent = ['depart', string, WorldSpeed, WorldSeason] | ['arrive'] | ['wait']
  | ['inspect', IdentityClue] | ['trial', boolean]

export function initialTravel(): Snapshot {
  const seed: TravelState = { at: '仙山', nowMs: 0, trip: null, letter: null, clues: [], trial: null }
  return {
    world: readWorld({ schema: 1, world: id, version: version(0n), receipts: [], assets: [], cursor: {
      completed: null, rules: 'rule:g16-travel', carries: [],
      random: { seed: '16', streams: [{ lineage: subject, purpose: '试卷无抽取', triggered: draw(0n) }] },
    } }),
    sources: { [subject]: '0' }, claims: {}, domain: seed,
  }
}

// Publication order is a logical cursor. Actual P2 times are stored in
// domain; reading a book and trying a sand table cannot advance travel.
function commandAt(revision: Version, intent: Intent, operation: OperationId) {
  return readCommand({ world: id, operation, seen: revision, actor, authority: { kind: 'direct', basis },
    input: { action: JSON.stringify(intent), quantity: null, subject, at: ms(BigInt(revision.value) + 1n) } })
}

export function travelCommand(snapshot: Snapshot, intent: Intent, operation: OperationId) {
  return commandAt(snapshot.world.version, intent, operation)
}

function action(command: Command): Intent | null {
  try {
    const a: unknown = JSON.parse(command.input.action)
    if (!Array.isArray(a)) return null
    const allowed = a.length === 1 && ['arrive', 'wait'].includes(a[0])
      || a.length === 2 && ((a[0] === 'inspect' && IDENTITY_CLUES.includes(a[1]))
        || (a[0] === 'trial' && typeof a[1] === 'boolean'))
      || a.length === 4 && a[0] === 'depart' && WORLD_PLACES.some(p => p.id === a[1])
        && [1, 2, 4, 8, 12].includes(a[2]) && ['春', '夏', '秋', '冬'].includes(a[3])
    if (allowed && equal(commandAt(command.seen, a as Intent, command.operation), command)) return a as Intent
  } catch { /* malformed input is never a permitted operation */ }
  return null
}

function change(state: TravelState, intent: Intent, operation: OperationId): TravelState {
  switch (intent[0]) {
    case 'depart': {
      const [, to, speed, season] = intent
      const { at: from, nowMs: startMs } = state
      ensure(from && to !== from && !state.trip, '本人不在出发点')
      const moving = startJourney({ at: from, nowMs: startMs }, { to, speed, season })
      ensure(moving.trip, '未成行')
      const trip = { from, to, speed, season, startMs, arrivalMs: moving.trip.arrivalMs }
      const [letter] = sendMessage([], {
        eventId: operation, sender: '沈砚', recipient: '值驿人', from, to, sentMs: startMs,
        text: '沈砚自' + from + '启程。', channel: 'public', witness: true,
      })
      ensure(letter, '驿路不通')
      // Every notice has its own retained command and fact. This is the
      // projection of the latest journey, not a replacement of earlier mail.
      return { ...state, at: moving.at, trip,
        letter: { from, to, sentMs: startMs, arrivalMs: letter.arrivalMs, mark: letter.mark } }
    }
    case 'arrive': {
      ensure(state.trip, '尚未上路')
      const { from, startMs, arrivalMs, to, speed, season } = state.trip
      const moving = startJourney({ at: from, nowMs: startMs }, { to, speed, season })
      const settled = advanceJourney(moving, arrivalMs)
      ensure(settled.at === to && settled.nowMs === arrivalMs, '未到终点')
      return { ...state, nowMs: settled.nowMs, at: settled.at, trip: null }
    }
    case 'wait':
      ensure(!state.trip && state.letter && state.letter.arrivalMs > state.nowMs, '无待到驿信')
      return { ...state, nowMs: state.letter.arrivalMs }
    case 'inspect':
      ensure(!state.clues.includes(intent[1]), '这一处已查过')
      return { ...state, clues: [...state.clues, intent[1]] }
    case 'trial': {
      const { steps } = jadeBattle(intent[1])
      return { ...state, trial: { general: intent[1], remaining: steps.at(-1)!.remaining } }
    }
  }
}

function propose(before: TravelState, cursor: Cursor, c: Command, intent: Intent) {
  const state = change(before, intent, c.operation)
  const completed = { at: c.input.at, stage: 6, sequence: sequence(0n), event: `event:g16:${c.operation}` } as const
  const fact = {
    ...completed, source: c.operation, kind: 'checkpoint', cause: cursor.completed?.event ?? null,
    actor, knownBy: [actor], subject, rules: cursor.rules, action: c.input.action,
    where: state.at ?? '在途', condition: basis, cost: '不耗真实物资',
    effect: JSON.stringify(state),
  }
  const proposal = readProposal({ kind: 'proposal', command: c, result: {
    source: c.operation, status: 'accepted', before: c.seen, after: version(BigInt(c.seen.value) + 1n),
    facts: [fact], changes: [], stop: null,
  } })
  return { proposal, cursor: { ...cursor, completed }, state }
}

// Reconstruct from accepted commands instead of trusting a UI-owned location,
// trial or clue counter. A rejected receipt never changes a fact.
export function readTravel(s: Snapshot): TravelState {
  const world = readWorld(s.world)
  const seed = initialTravel()
  let { cursor, version: revision } = seed.world
  let state = seed.domain as TravelState
  ensure(world.world === id && !world.assets.length && equal(s.claims, {}), 'g16:wrong-ledger')
  for (const { command, result } of world.receipts) {
    if (result.status !== 'accepted') continue
    const intent = action(command)
    ensure(intent && equal(command.seen, revision), 'g16:invalid-command')
    const step = propose(state, cursor, command, intent)
    ensure(equal(result, step.proposal.result), 'g16:invalid-receipt')
    state = step.state
    cursor = step.cursor
    revision = result.after
  }
  ensure(equal(cursor, world.cursor) && equal(revision, world.version), 'g16:cursor')
  ensure(equal(s.sources, { [subject]: revision.value }) && equal(state, s.domain), 'g16:inconsistent-projection')
  return state
}

export const travelDomain: Domain = {
  authorize(s, c) { return s.world.world === id && action(c) !== null },
  validate(s) { readTravel(s) },
  plan(s, c): Decision {
    const before = readTravel(s)
    const intent = action(c)
    ensure(intent, 'g16:forbidden')
    try {
      const { proposal, state, cursor } = propose(before, s.world.cursor, c, intent)
      return { proposal, domain: state, cursor, touched: [subject], assets: [] }
    } catch (error) {
      return { touched: [], assets: [], cursor: s.world.cursor, domain: s.domain,
        proposal: readProposal({ kind: 'proposal', command: c, result: {
          status: 'rejected', source: c.operation, before: c.seen, after: c.seen, facts: [], changes: [],
          reason: error instanceof Error ? error.message : '此次未落笔',
        } }) }
    }
  },
}

export async function openTravel() {
  const reader = await open(id, travelDomain)
  if (reader.diagnostic !== 'not-found') return reader
  reader.close()
  try { return await create(initialTravel(), travelDomain) }
  catch (error) {
    if (error instanceof Error && error.message === 'already-exists') return open(id, travelDomain)
    throw error
  }
}

export function submitTravel(session: Session, seen: View, intent: Intent,
  operation: OperationId = `op:g16:${crypto.randomUUID()}`) {
  ensure(seen.branch && seen.branch.trim(), 'g16:missing-branch')
  readTravel(seen.snapshot)
  return session.submit(travelCommand(seen.snapshot, intent, operation), { ...seen.snapshot.sources }, seen.branch)
}
