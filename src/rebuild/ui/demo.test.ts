import { describe, expect, it, vi } from 'vitest'
import { EveningAdapter, ReadingDesk, prepare, scenarioFrom, sessionKey, type Scenario } from './demo'
import { decisions, defeat, ice, original, trial, victory, waterPlan } from './evening'

const instant = async () => {}
const tab = () => {
  const contents = new Map([['neighbour', 'untouched']])
  return {
    contents,
    getItem: vi.fn((key: string) => contents.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { contents.set(key, value) }),
    removeItem: vi.fn((key: string) => { contents.delete(key) }),
  }
}
const session = async (scenario: Scenario = 'normal') => {
  const storage = tab()
  const adapter = new EveningAdapter(storage, instant)
  const desk = new ReadingDesk(adapter, scenario)
  await desk.read()
  return { adapter, desk, storage }
}
function queued() {
  const gates: (() => void)[] = []
  const delay = vi.fn(() => new Promise<void>(resolve => gates.push(resolve)))
  const adapter = new EveningAdapter(undefined, delay)
  const desk = new ReadingDesk(adapter)
  return { adapter, desk, gates, delay }
}

describe('the early spring evening', () => {
  it('keeps both occurrences at 2.9s and only labels returning blades as ice traces', () => {
    expect(original).toHaveLength(24)
    expect(original.filter(h => h.second === 2.9).map(h => h.amount)).toEqual([92.16, 288])
    expect(ice.map(h => h.second)).toEqual([0.9, 2.9, 6.9, 8.9, 12.9])
    expect(ice.every(h => h.amount === 92.16)).toBe(true)
    expect(defeat).toMatchObject({ second: 14.4, enemy: 163.2, self: 0 })
  })
  it('uses the single-change record, including the final non-gap hit', () => {
    expect(trial).toHaveLength(18)
    expect(trial[1]).toEqual({ second: 1.6, move: '回剑', contact: '穿隙', amount: 823.68, enemy: 5416.32, self: 4800 })
    expect(trial.filter(h => h.contact === '穿隙').map(h => h.second)).toEqual([1.6, 3.6, 7.6, 9.6])
    expect(victory).toEqual({ second: 11.6, move: '回剑', contact: '常', amount: 624, enemy: 0, self: 1200 })
  })
  it('does not invent production when reviewing the schedule', async () => {
    expect(waterPlan).toMatchObject({ prior: 580, next: 520, batches: [520, 920, 1320], cost: '每小时少凝 12 石' })
    const { desk, adapter } = await session()
    desk.open('water')
    await desk.confirm()
    expect(desk.snapshot().model).toMatchObject({ arranged: true, stones: 900, rewards: 0 })
    expect(await adapter.read()).toBe(desk.snapshot().model)
    expect(desk.open('water')).toBe(false)
    expect(desk.open('restore')).toBe(true)
    await desk.confirm()
    expect(adapter.current.arranged).toBe(false)
    expect(adapter.current.receipts.map(r => r.choice)).toEqual(['water', 'restore'])
  })
  it('replaying the trial adds one bookmark, no assets, commands or rewards', async () => {
    const { desk, storage } = await session()
    for (let n = 0; n < 3; n++) desk.finishTrial()
    expect(storage.setItem).toHaveBeenCalledTimes(1)
    expect(desk.snapshot()).toMatchObject({ requests: 0, model: { won: true, rewards: 0, receipts: [], version: 0 } })
    expect(new EveningAdapter(storage).current.won).toBe(true)
  })
  it.each([['gift', '清玄', 375], ['carry', '沈砚', 75]] as const)(
    'retains the receipt for %s, including on a clean remount', async (choice, owner, stones) => {
      const { desk, storage } = await session()
      const before = desk.snapshot().model
      desk.open(choice)
      expect(desk.snapshot().model).toBe(before)
      expect(storage.setItem).not.toHaveBeenCalled()
      const receipt = await desk.confirm()
      expect(receipt).toEqual({ choice, version: 1, id: 'LJ-1-' + choice })
      desk.leave()
      const restored = new EveningAdapter(storage)
      expect(restored.current).toEqual(desk.snapshot().model)
      expect(restored.current).toMatchObject({ owner, stones, fate: choice, receipts: [receipt] })
      expect(Object.isFrozen(restored.current)).toBe(true)
      expect(Object.isFrozen(restored.current.receipts)).toBe(true)
      expect(Object.isFrozen(restored.current.receipts[0])).toBe(true)
      expect(decisions[choice].owner).toBe(owner)
      for (const next of ['gift', 'carry', 'water', 'restore'] as const) {
        expect(prepare(restored.current, next)).toBeNull()
      }
    },
  )
})

describe('confirmation and asynchronous ordering', () => {
  it('cancellation leaves no response to re-submit or persist', async () => {
    const { desk, storage } = await session()
    const before = desk.snapshot().model
    desk.open('gift')
    desk.leave()
    await desk.confirm()
    expect(desk.snapshot().model).toBe(before)
    expect(desk.snapshot()).toMatchObject({ preview: null, phase: 'ready', requests: 0 })
    expect(storage.setItem).not.toHaveBeenCalled()
  })
  it('rejects once, does not mutate, and permits explicit retry', async () => {
    const { desk, storage } = await session('reject')
    const before = desk.snapshot().model
    desk.open('water')
    await desk.confirm()
    expect(desk.snapshot()).toMatchObject({ phase: 'rejected', requests: 1 })
    expect(desk.snapshot().model).toBe(before)
    expect(storage.setItem).not.toHaveBeenCalled()
    await desk.confirm()
    expect(desk.snapshot()).toMatchObject({ phase: 'success', requests: 2, model: { arranged: true } })
    expect(storage.setItem).toHaveBeenCalledTimes(1)
  })
  it('requires another read and a new confirmation after a stale version', async () => {
    const { desk, storage } = await session('stale')
    desk.open('gift')
    await desk.confirm()
    await desk.confirm()
    expect(desk.snapshot()).toMatchObject({ phase: 'stale', requests: 1, model: { version: 0, owner: '沈砚' } })
    await desk.read()
    expect(desk.snapshot()).toMatchObject({ phase: 'preview', reads: 2, preview: { choice: 'gift', version: 1 } })
    expect(storage.setItem).not.toHaveBeenCalled()
    await desk.confirm()
    expect(desk.snapshot().model).toMatchObject({ owner: '清玄', version: 2, receipts: [{ id: 'LJ-2-gift' }] })
  })
  it('admits only the first confirmation even before React repaints', async () => {
    const { desk, adapter } = await session()
    desk.open('gift')
    const first = desk.confirm()
    expect(desk.snapshot()).toMatchObject({ phase: 'submitting', model: { owner: '沈砚', stones: 900 } })
    const duplicate = desk.confirm()
    expect(desk.open('carry')).toBe(false)
    expect((await Promise.all([first, duplicate])).filter(Boolean)).toHaveLength(1)
    expect(adapter.requests).toBe(1)
    expect(adapter.current.receipts).toHaveLength(1)
  })
  it('rejects a stale proposal even without injected faults', async () => {
    const { adapter } = await session()
    const duplicate = prepare(adapter.current, 'water')!
    await adapter.send(duplicate, 'normal')
    expect(await adapter.send(duplicate, 'normal')).toEqual({ status: 'stale' })
    expect(adapter.current.receipts).toHaveLength(1)
  })
  it('lets an in-flight command commit, but not replace another page', async () => {
    const { desk, adapter, gates, delay } = queued()
    desk.leave()
    desk.arm('late')
    desk.open('water')
    const pending = desk.confirm()
    desk.leave()
    const otherPage = desk.snapshot()
    expect(desk.open('gift')).toBe(false)
    expect(delay).toHaveBeenCalledWith(2200)
    gates.shift()!()
    expect(await pending).toBeUndefined()
    expect(desk.snapshot()).toBe(otherPage)
    expect(adapter.current.arranged).toBe(true)
    desk.leave()
    expect(desk.snapshot().model.arranged).toBe(true)
  })
  it('discards the response after reset and does not release a newer request lock', async () => {
    const { desk, adapter, gates } = queued()
    desk.leave()
    desk.open('gift')
    const old = desk.confirm()
    desk.reset()
    desk.open('carry')
    const next = desk.confirm()
    gates.shift()!()
    await old
    expect(adapter.busy).toBe(true)
    expect(adapter.current.receipts).toHaveLength(0)
    gates.shift()!()
    await next
    expect(adapter.current).toMatchObject({ fate: 'carry', owner: '沈砚', stones: 75 })
    expect(adapter.requests).toBe(1)
  })
  it('a delayed load cannot remove a newer preview', async () => {
    const { desk, gates, delay } = queued()
    const load = desk.arm('loading')
    expect(delay).toHaveBeenCalledWith(1400)
    expect(desk.snapshot().phase).toBe('loading')
    desk.leave()
    desk.open('carry')
    gates.shift()!()
    await load
    expect(desk.snapshot()).toMatchObject({ phase: 'preview', preview: { choice: 'carry' } })
  })
})

describe('tab isolation', () => {
  it('only touches the owned key on load, write, and reset', async () => {
    const { desk, storage } = await session()
    desk.open('gift')
    await desk.confirm()
    desk.reset()
    for (const f of [storage.getItem, storage.setItem, storage.removeItem]) {
      expect(f.mock.calls.map(call => call[0])).toEqual([sessionKey])
    }
    expect([...storage.contents]).toEqual([['neighbour', 'untouched']])
    expect(desk.snapshot().model).toMatchObject({ version: 0, stones: 900, owner: '沈砚', fate: null })
  })
  it('can still sign and reset if all storage is forbidden', async () => {
    const blocked = () => { throw Error('blocked') }
    const adapter = new EveningAdapter({ getItem: blocked, setItem: blocked, removeItem: blocked }, instant)
    expect(adapter.mode).toBe('memory')
    await adapter.send(prepare(adapter.current, 'gift')!, 'normal')
    expect(adapter.current.owner).toBe('清玄')
    expect(adapter.reset().fate).toBeNull()
  })
  it('keeps the in-memory result on a write failure', async () => {
    const storage = tab()
    storage.setItem.mockImplementation(() => { throw Error('full') })
    const adapter = new EveningAdapter(storage, instant)
    await adapter.send(prepare(adapter.current, 'water')!, 'normal')
    expect(adapter.mode).toBe('memory')
    expect(adapter.current.arranged).toBe(true)
  })
  it.each(['{', '{"won":true,"owner":"清玄"}', '{"won":false,"receipts":[{"choice":"gift","version":1},{"choice":"carry","version":2}]}'])(
    'fails closed on malformed demo data %s', value => {
      const storage = tab()
      storage.contents.set(sessionKey, value)
      expect(new EveningAdapter(storage).current).toMatchObject({ receipts: [], fate: null, owner: '沈砚', stones: 900 })
      expect(storage.removeItem).not.toHaveBeenCalled()
    },
  )
  it('restricts fault names to known presets', () => {
    expect(scenarioFrom('?scenario=__proto__')).toBe('normal')
    expect(scenarioFrom('?scenario=stale')).toBe('stale')
  })
})
