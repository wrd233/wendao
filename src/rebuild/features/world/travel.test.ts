import { expect, it, vi } from 'vitest'
import { readCommand } from '../../../game/contracts'
import { connect, decodeSave, encodeSave, equal, type Repository, type Slot } from '../../storage'
import { create } from '../../runtime'
import { initialTravel, readTravel, submitTravel, travelCommand, travelDomain } from './travel'

// Only the byte repository is substituted; use the real G05 session through
// the public entry, plus an independent production IndexedDB browser run.
vi.mock('../../storage', async original => ({
  ...await original<typeof import('../../storage')>(), connect: vi.fn(),
}))

async function fixture() {
  let slot: Slot
  function notUsed(): never { throw Error('no history calls in the travel fixture') }
  const repo: Repository = {
    async load() { return structuredClone(slot) },
    async write({ base, next, active, owner, review }) {
      if (!active() || (base && !equal(base, slot))) throw Error('lost-writer')
      if (base) review?.(structuredClone(slot.frame.snapshot))
      slot = structuredClone({ frame: next, head: { format: 'G05/1', epoch: '1', owner,
        world: next.snapshot.world.world, branch: next.branch, pointer: next.pointer, checksum: next.checksum } })
    },
    raw: notUsed, transfer: notUsed, at: notUsed, original: notUsed, close() {},
  }
  vi.mocked(connect).mockResolvedValue(repo)
  const session = await create(initialTravel(), travelDomain)
  const view = () => session.query()!
  const state = () => readTravel(view().snapshot)
  return { session, view, state }
}

it('一身在途，抵达后仍须等信；重复落笔不重走，回读保留行程', async () => {
  const { session, view, state } = await fixture()
  const first = view()
  const publish = vi.spyOn(session, 'submit')
  const depart = () => submitTravel(session, first, ['depart', '芦津', 1, '春'], 'op:首程')
  expect((await depart()).kind).toBe('committed')
  expect(publish.mock.calls[0].slice(1)).toEqual([first.snapshot.sources, first.branch])
  expect(await depart()).toMatchObject({ kind: 'replay', changes: [] })
  expect(state()).toMatchObject({ at: null, trip: { from: '仙山', to: '芦津', arrivalMs: 90000 },
    letter: { arrivalMs: 120000 } })
  const before = state()
  expect((await submitTravel(session, view(), ['depart', '梁关', 4, '秋'])).kind).toBe('rejected')
  expect(state()).toEqual(before)
  expect((await submitTravel(session, view(), ['arrive'])).kind).toBe('committed')
  expect(state()).toMatchObject({ at: '芦津', nowMs: 90000, trip: null })
  expect(readTravel(await decodeSave(await encodeSave(view().snapshot)))).toEqual(state())
  expect((await submitTravel(session, view(), ['wait'])).kind).toBe('committed')
  expect(state().nowMs).toBe(120000)
  expect((await submitTravel(session, view(), ['wait'])).kind).toBe('rejected')
  session.close()
})

it('异本试读不生真胜，四线索乱序并存，闲读不能补造事实', async () => {
  const { session, view, state } = await fixture()
  for (const clue of ['深渊星孔', '北崖拓片', '水印', '旧观守书'] as const) {
    expect((await submitTravel(session, view(), ['inspect', clue])).kind).toBe('committed')
  }
  expect((await submitTravel(session, view(), ['inspect', '水印'])).kind).toBe('rejected')
  expect((await submitTravel(session, view(), ['trial', true])).kind).toBe('committed')
  expect(state().clues).toHaveLength(4)
  expect(state().trial).toMatchObject({ general: true, remaining: 4 })
  expect(view().snapshot.claims).toEqual({})
  expect(view().snapshot.world.assets).toEqual([])
  expect(state().nowMs).toBe(0)
  session.close()
})

it('错误分支、缺失来源和越权不能写；改快照或已受理回执必须报错', async () => {
  const { session, view, state } = await fixture()
  const start = view()
  expect(await submitTravel(session, { ...start, branch: '别枝' }, ['trial', true])).toMatchObject({ reason: 'branch-changed' })
  const noSource = view()
  noSource.snapshot.sources = {}
  expect(() => submitTravel(session, noSource, ['trial', true])).toThrow()
  const fake = readCommand({ ...travelCommand(start.snapshot, ['trial', true], 'op:无权'), actor: 'person:他人' })
  expect(await session.submit(fake, start.snapshot.sources, start.branch)).toMatchObject({ reason: 'forbidden' })
  expect(state().trial).toBeNull()
  expect((await submitTravel(session, view(), ['trial', false])).kind).toBe('committed')
  expect(await submitTravel(session, start, ['trial', true])).toMatchObject({ reason: 'stale' })
  const changed = view()
  changed.snapshot.domain = { ...state(), at: '扬州镇' }
  expect(() => readTravel(changed.snapshot)).toThrow()
  const edited = view().snapshot
  const receipts = edited.world.receipts.map(r => r.result.status !== 'accepted' ? r : {
    ...r, result: { ...r.result, facts: r.result.facts.map(f => ({ ...f, effect: '改作真胜' })) },
  })
  expect(() => readTravel({ ...edited, world: { ...edited.world, receipts } })).toThrow()
  session.close()
})

it('候船仍在岸边，跨州渡船须足时，不得同时另启一程', async () => {
  const { session, view, state } = await fixture()
  for (const intent of [['depart', '芦津', 1, '春'], ['arrive'], ['depart', '断潮渡', 1, '春']] as const) {
    expect((await submitTravel(session, view(), [...intent])).kind).toBe('committed')
  }
  expect(state()).toMatchObject({ at: '芦津', trip: { arrivalMs: 1500000 } })
  expect((await submitTravel(session, view(), ['depart', '荒泉', 1, '春'])).kind).toBe('rejected')
  expect((await submitTravel(session, view(), ['arrive'])).kind).toBe('committed')
  expect(state()).toMatchObject({ at: '断潮渡', nowMs: 1500000, trip: null })
  session.close()
})
