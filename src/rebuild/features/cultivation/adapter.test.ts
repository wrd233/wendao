import { describe, expect, it, vi } from 'vitest'
import { readWorld, rightsOf } from '../../../game/contracts'
import { growthView } from '../../../game/cultivation'
import { create, type Options, type Session } from '../../runtime'
import { connect, decodeSave, encodeSave, equal, type Frame, type Repository, type Slot } from '../../storage'
import {
  cultivationDomain, initialCultivation, intent, journeyOf, openCultivation, recoverCultivation, submitCultivation,
} from './adapter'
import { act, jade, phaseOf, readStorm, readTurning, turningAction } from './journey'

// The browser verifier uses actual IDB. In Node replace only the database
// boundary so G05 still does admission, readback, sealing, claims and replay.
vi.mock('../../storage', async load => ({
  ...await load<typeof import('../../storage')>(), connect: vi.fn(),
}))

async function fixture(options?: Options) {
  let slot: Slot
  const history = new Map<string, Frame>()
  const unsupported = () => { throw Error('unsupported in test') }
  const repository: Repository = {
    async load() { return structuredClone(slot) },
    async write({ base, next, owner, review, active, fault }) {
      if (!active() || (base && !equal(base, slot))) throw Error('lost-writer')
      if (base) review?.(structuredClone(base.frame.snapshot))
      fault?.('before-pointer')
      slot = structuredClone({ frame: next, head: {
        format: 'G05/1', pointer: next.pointer, branch: next.branch, world: next.snapshot.world.world,
        epoch: base?.head.epoch ?? '1', owner, checksum: next.checksum,
      } })
      history.set(next.pointer, slot.frame)
    },
    async at(pointer) {
      const frame = history.get(pointer)
      if (!frame) throw Error('not-found')
      return structuredClone(frame)
    },
    async transfer(head, owner) {
      if (!equal(head, slot.head)) return false
      slot.head = { ...head, owner, epoch: String(1n + BigInt(head.epoch)) }
      return true
    },
    close() {}, original: unsupported, raw: unsupported,
  }
  vi.mocked(connect).mockResolvedValue(repository)
  return create(initialCultivation(), cultivationDomain, options)
}

const post = (session: Session, action: string) => submitCultivation(session, intent(session.query()!, action))
const self = (session: Session) => journeyOf(session.query()!.snapshot).self

const steps = [
  '吐纳', '冲穴:剑骨', '冲穴:灵海', '冲穴:锋芒', '冲穴:涌泉', '冲穴:印堂', '冲穴:泥丸',
  '吐纳', '筑基:self', '吐纳', '试镜', '凝丹:混元', '吐纳', '分用',
]
async function ready(session: Session) {
  for (const action of steps) {
    const result = await post(session, action)
    expect(result.kind, action + ': ' + result.reason).toBe('committed')
  }
  expect(self(session).growth).toMatchObject({ r: 5, s: 0, qi: 0 })
}

describe('G11 · independent journey on G05', () => {
  it('prices six real holes, strictly previews the three nine-strike plans, and only charges the chosen one', () => {
    const opening = journeyOf(initialCultivation()).self
    expect(opening.growth).toMatchObject({ qi: 20, mind: 10, r: 0, s: 0 })
    expect(growthView(opening.growth).stoneCount).toBe(75)
    expect(() => act(opening, '分用')).toThrow()
    const current = steps.slice(0, 8).reduce((state, action) => act(state, action).self, opening)
    expect(phaseOf(current)).toBe('storm')
    const before = structuredClone(current)
    expect(readStorm(current, 'self')).toMatchObject({ remaining: 16, total: 84, mindSpent: 0 })
    expect(readStorm(current, 'amulet')).toMatchObject({ remaining: 31, mindSpent: 0 })
    expect(readStorm(current, 'mind')).toMatchObject({ remaining: 27, mindSpent: 10 })
    expect(current).toEqual(before)
    const result = act(current, '筑基:mind')
    expect(result.self.growth).toMatchObject({ r: 2, mind: current.growth.mind - 10 })
    expect(result.self.growth.book.world.assets).toEqual(current.growth.book.world.assets)
  })

  it('does not accept candidates from missing, malformed or old observations and does not permit a forged actor', async () => {
    const session = await fixture()
    const first = session.query()!
    const attempt = intent(first, '吐纳')
    expect(attempt.expectedSources).toEqual(first.snapshot.sources)
    expect(() => submitCultivation(session, { ...attempt, expectedSources: {} })).toThrow('incomplete-sources')
    const partial = { ...attempt.expectedSources }
    delete partial[jade]
    expect(() => submitCultivation(session, {
      ...attempt, expectedSources: partial, sourceNames: Object.keys(partial),
    })).toThrow('incomplete-sources')
    expect(() => submitCultivation(session, { ...attempt, observedBranch: '' })).toThrow('branch-required')
    expect(() => submitCultivation(session, {
      ...attempt, expectedSources: { ...attempt.expectedSources, [jade]: '01' },
    })).toThrow('incomplete-sources')
    expect((await submitCultivation(session, { ...attempt, observedBranch: 'branch:lost' })).reason).toBe('branch-changed')
    expect(session.query()).toEqual(first)
    const other = intent(first, '吐纳', 'op:borrow')
    const forged = { ...other.command, actor: 'person:清玄' as const }
    expect((await session.submit(forged, first.snapshot.sources, first.branch)).reason).toBe('forbidden')
    expect((await submitCultivation(session, {
      ...attempt, expectedSources: { ...attempt.expectedSources, [jade]: '99' },
    })).reason).toBe('source-changed')
    expect((await post(session, '凝丹:混元')).kind).toBe('rejected')
    expect(session.query()!.snapshot.domain).toEqual(first.snapshot.domain)
    expect((await post(session, '吐纳')).kind).toBe('committed')
    expect((await submitCultivation(session, intent(first, '吐纳', 'op:stale'))).reason).toBe('stale')
    expect(self(session).growth.qi).toBe(90)
    session.close()
  })

  it('reads back a lost acknowledgement and never runs the same breath twice', async () => {
    let interrupt = false
    const session = await fixture({ fault(point) { if (interrupt && point === 'after-commit') throw Error('reply-lost') } })
    const request = intent(session.query()!, '吐纳')
    interrupt = true
    await expect(submitCultivation(session, request)).rejects.toThrow('reply-lost')
    interrupt = false
    const publication = await session.refresh()
    expect(self(session).growth).toMatchObject({ elapsedMs: 146_667, qi: 90 })
    expect(await submitCultivation(session, request)).toMatchObject({ kind: 'replay', changes: [] })
    expect(session.query()).toEqual(publication)
    session.close()
  })

  it('mirrors without a write, survives failure at the pointer, commits once and restores the identical seats after a takeover', async () => {
    let fault = false
    const session = await fixture({ fault(point) { if (fault && point === 'before-pointer') throw Error('interrupted') } })
    await ready(session)
    const original = session.query()!
    const before = self(session)
    expect(readTurning(before, 'leave', false).pages).toHaveLength(4)
    expect(readTurning(before, 'stones', false).maxStones).toBe(49)
    const mirror = readTurning(before, 'jade', true)
    expect(mirror.canConfirm).toBe(true)
    expect(await session.refresh()).toEqual(original)
    expect(before.fate).toBeNull()
    const sign = intent(original, turningAction('jade', true))
    fault = true
    await expect(submitCultivation(session, sign)).rejects.toThrow('interrupted')
    expect(await session.refresh()).toEqual(original)
    fault = false
    const [first, repeat] = await Promise.all([submitCultivation(session, sign), submitCultivation(session, sign)])
    expect(first.kind).toBe('committed')
    expect(repeat).toMatchObject({ kind: 'replay', changes: [], receipt: first.receipt })
    const committed = session.query()!
    expect(committed.irreversible).toBe(original.pointer)
    expect(Object.values(committed.snapshot.claims)).toEqual([sign.command.operation])
    expect(committed.snapshot.world.receipts.length).toBe(original.snapshot.world.receipts.length + 1)
    expect(self(session)).toMatchObject({ life: 2, fruit: 28, road: { status: 'running' }, fate: { chosen: null } })
    const seats = self(session).fate!.seats
    expect(new Set(seats.map(seat => seat.fate)).size).toBe(3)
    expect(rightsOf(committed.snapshot.world.assets, jade, before.growth.actor).owner).toBe(false)
    const copy = await decodeSave(await session.exportSave())
    expect(recoverCultivation(copy).self.fate!.seats).toEqual(seats)
    const reopened = await openCultivation()
    expect(reopened.mode).toBe('observer')
    expect(reopened.query()?.snapshot).toEqual(committed.snapshot)
    await reopened.takeOver()
    expect((await post(session, '再行四分')).kind).toBe('rejected')
    expect((await post(reopened, '再行四分')).kind).toBe('committed')
    expect(self(reopened)).toMatchObject({ growth: { r: 2, fate: null }, fate: { chosen: null }, road: { elapsedMs: 240_000 } })
    expect((await post(reopened, '择命:' + seats[0].fate)).kind).toBe('committed')
    expect((await post(reopened, '复境')).kind).toBe('committed')
    expect(self(reopened)).toMatchObject({ growth: { r: 5, s: 0 }, road: { status: 'recovered' }, fruit: 28, seal: null })
    expect(self(reopened).road!.elapsedMs).toBe(self(reopened).road!.recoveredAtMs)
    expect(self(reopened).fate!.seats).toEqual(seats)
    expect(reopened.query()!.irreversible).toBe(original.pointer)
    expect((await post(reopened, turningAction('jade', true))).kind).toBe('rejected')
    expect(self(reopened).life).toBe(2)
    session.close()
    reopened.close()
  }, 30_000)

  it('charges exactly one reroll, denies retrospective use, and rejects altered balances or a new draw cursor', async () => {
    const session = await fixture()
    await ready(session)
    expect((await post(session, turningAction('stones', false))).kind).toBe('committed')
    expect(growthView(self(session).growth).stoneCount).toBe(124)
    expect((await post(session, '再行四分')).kind).toBe('rejected')
    const original = self(session).fate!
    const retry = intent(session.query()!, '重推:2')
    expect((await submitCultivation(session, retry)).kind).toBe('committed')
    expect((await submitCultivation(session, retry)).kind).toBe('replay')
    expect(self(session).fate!.seats[2]).toEqual(original.seats[2])
    expect(self(session).fruit).toBe(23)
    const altered = structuredClone(session.query()!.snapshot)
    Object.assign(journeyOf(altered).self, { fruit: 28 })
    expect(() => recoverCultivation(altered)).toThrow('g11:journey')
    const cursor = session.query()!.snapshot
    cursor.world = readWorld({ ...cursor.world, cursor: { ...cursor.world.cursor, random: original.cursor.random } })
    expect(() => recoverCultivation(cursor)).toThrow('g11:cursor')
    const duplicate = intent(session.query()!, '重推:0')
    expect((await submitCultivation(session, duplicate)).kind).toBe('rejected')
    expect(self(session).fruit).toBe(23)
    session.close()
  }, 30_000)
})

it('G11 rejects structurally damaged but correctly sealed sidecars before exposing the journey', async () => {
  const original = initialCultivation()
  const cases: [string, (s: ReturnType<typeof journeyOf>) => boolean][] = [
    ['growth.qi', s => Reflect.set(s.self.growth, 'qi', '20')],
    ['growth.attention.cap.realm', s => Reflect.set(s.self.growth.attention.cap, 'realm', 'unknown')],
    ['growth.mindCarry.denominator', s => Reflect.set(s.self.growth.mindCarry, 'denominator', '0')],
    ['gates.passed', s => Reflect.deleteProperty(s.self.gates, 'passed')],
    ['growth.book.history[0].request.action.kind', s =>
      Reflect.set(s.self.growth.book.history[0].request.action, 'kind', 'forged')],
    ['road', s => Reflect.set(s.self, 'road', [])],
  ]
  for (const [path, corrupt] of cases) {
    const copy = structuredClone(original)
    expect(corrupt(journeyOf(copy))).toBe(true)
    const damaged = await decodeSave(await encodeSave(copy))
    expect(() => journeyOf(damaged)).toThrow('g11:domain.journey.self.' + path)
    expect(() => cultivationDomain.validate(damaged)).toThrow('g11:domain.journey.self.' + path)
  }
  expect(recoverCultivation(original)).toEqual(journeyOf(original))
})
