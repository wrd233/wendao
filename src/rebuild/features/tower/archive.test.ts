import { expect, it, vi } from 'vitest'
import { auditHistory } from '../../../game/assets'
import { readCommand, readWorld } from '../../../game/contracts'
import { inspectStock } from '../../../game/tower'
import { gearView } from '../../../game/treasures'
import { create, type View } from '../../runtime'
import { connect, decodeSave, encodeSave, equal, type Repository, type Slot } from '../../storage'
import { initialTower, recoverTower, submitTower, towerCommand, towerDomain } from './archive'
import type { TowerIntent } from './journey'

// Replace only IndexedDB in Node. G05 still seals, plans, verifies and
// publishes. The production browser suite uses its own real IDB database.
vi.mock('../../storage', async original => ({
  ...await original<typeof import('../../storage')>(), connect: vi.fn(),
}))

async function fixture() {
  let slot: Slot
  const unused = () => { throw new Error('not a browser') }
  const repo: Repository = {
    async load() { return structuredClone(slot) },
    async write({ base, next, active, owner, review }) {
      if (!active() || (base && !equal(base, slot))) throw new Error('lost-writer')
      if (base) review?.(structuredClone(slot.frame.snapshot))
      slot = structuredClone({ frame: next, head: { format: 'G05/1', owner, epoch: '1',
        world: next.snapshot.world.world, pointer: next.pointer, checksum: next.checksum, branch: next.branch } })
    },
    raw: unused, close() {}, transfer: unused, original: unused, at: unused,
  }
  vi.mocked(connect).mockResolvedValue(repo)
  const session = await create(initialTower(), towerDomain)
  const view = () => session.query()!
  const current = () => recoverTower(view().snapshot)
  async function play(intent: TowerIntent) {
    const result = await submitTower(session, view(), intent)
    expect(result, JSON.stringify(intent)).toMatchObject({ kind: 'committed' })
    return current()
  }
  return { session, current, view, play }
}

it('观察到的完整来源与分支随原操作走，重发、旧分支、越权、缺来源、非法试案不生效', async () => {
  const { session, view, current } = await fixture()
  const seen = view()
  const submit = vi.spyOn(session, 'submit')
  const intent = ['equip', '千蛊', '乙'] as const
  const one = () => submitTower(session, seen, intent, 'op:换势')
  expect((await one()).kind).toBe('committed')
  expect(submit.mock.calls[0].slice(1)).toEqual([seen.snapshot.sources, seen.branch])
  expect(await one()).toMatchObject({ kind: 'replay', changes: [] })
  expect(await submitTower(session, { ...view(), branch: '另枝' }, ['push'])).toMatchObject({ reason: 'branch-changed' })
  expect(await submitTower(session, seen, ['push'])).toMatchObject({ reason: 'stale' })
  const missing: View = view()
  delete missing.snapshot.sources['batch:G12']
  expect(() => submitTower(session, missing, ['push'])).toThrow('g12:claims-or-sources')
  const { snapshot, branch } = view()
  const forged = readCommand({ ...towerCommand(snapshot, ['push'], 'op:冒用'), actor: 'person:他人' })
  expect(await session.submit(forged, snapshot.sources, branch)).toMatchObject({ reason: 'forbidden' })
  expect((await submitTower(session, view(), ['box'])).kind).toBe('rejected')
  expect((await submitTower(session, view(), ['assign', '寒潭'])).kind).toBe('rejected')
  expect(gearView(current().gear)).toMatchObject({ form: '千蛊', style: '乙', box: 0 })
  expect(current().frontier.cleared).toBe(0)
  expect(view().snapshot.world.assets).toEqual(seen.snapshot.world.assets)
  session.close()
})

it('实战双丹一次报账，消耗后不得直接镇守，换式无耗复证不重领', async () => {
  const { session, play, view } = await fixture()
  expect((await play(['push'])).frontier).toMatchObject({ cleared: 4, status: 'gate' })
  expect((await play(['wait'])).frontier.creditSeconds).toBe(480)
  const win = await play(['enter', 'blood', 'dew'])
  expect(win.frontier.cleared).toBe(5)
  const pills = gearView(win.gear).pills
  expect(pills.find(p => p.id === 'blood')).toMatchObject({ count: 1, locked: 0 })
  expect(pills.find(p => p.id === 'dew')).toMatchObject({ count: 1, locked: 0 })
  expect((await submitTower(session, view(), ['assign', '青林'])).kind).toBe('rejected')
  const first = win.frontier.prizes
  const upgraded = await play(['box'])
  expect(gearView(upgraded.gear).box).toBe(1)
  await play(['equip', '引雷', '甲'])
  expect((await play(['prove', 5])).frontier.prizes).toEqual(first)
  await play(['assign', '青林'])
  const { gear } = await play(['advance', 300])
  expect(inspectStock(gear.book)).toMatchObject({ prizes: { 旧鳞: 1 }, routes: { 旧鳞: 1 } })
  session.close()
}, 30000)

it('五十层两停、抵路、双域、两次水变和一季一支；由 G05 复读还原同一 G04 账', async () => {
  const { session, play, view } = await fixture()
  await play(['push'])
  await play(['wait'])
  await play(['enter'])
  expect((await play(['push'])).frontier).toMatchObject({ status: 'gate', cleared: 49, spentSeconds: 480 })
  const top = (await play(['enter'])).frontier
  expect(top).toMatchObject({ cleared: 50, status: 'complete' })
  await play(['assign', '青林'])
  await play(['advance', 300])
  await play(['assign', '寒潭'])
  await play(['advance', 600])
  await play(['assign', '平分'])
  for (const act of ['copy', 'groove', 'water', 'water', 'note', 'hook', 'dodge', 'pick'] as const) {
    await play(['explore', act])
  }
  const snapshot = await decodeSave(await encodeSave(view().snapshot))
  expect((await submitTower(session, view(), ['explore', 'pick'])).kind).toBe('rejected')
  expect(view().snapshot.world.assets).toEqual(snapshot.world.assets)
  const { gear, frontier, exploration } = recoverTower(snapshot)
  expect(frontier).toEqual(top)
  expect(exploration).toMatchObject({
    shore: { phase: 'stems', previous: 486, current: 32 }, stele: { retained: 2, learned: true },
  })
  expect(inspectStock(gear.book)).toMatchObject({ prizes: { 寒髓: 3 }, routes: { 旧鳞: 1, 寒髓: 2 }, shore: { 寒莲: 1 } })
  expect(auditHistory(gear.book.world, gear.book.history).ok).toBe(true)
  for (const field of ['claims', 'sources', 'domain'] as const) {
    expect(() => recoverTower({ ...snapshot, [field]: {} })).toThrow('g12:')
  }
  const tampered = structuredClone(snapshot)
  const asset = tampered.world.assets.find(a => a.subject === exploration.shore.lotus)!
  const assets = tampered.world.assets.map(a => a === asset ? { ...a, title: { kind: 'sole', owner: 'person:旁人' } } : a)
  const world = readWorld({ ...tampered.world, assets })
  expect(() => recoverTower({ ...snapshot, world })).toThrow('g12:physical-inventory')
  const forged = structuredClone(snapshot)
  const receipt = forged.world.receipts.at(-1)!
  const facts = receipt.result.facts.map(f => ({ ...f, effect: '调包' }))
  const receipts = [...forged.world.receipts.slice(0, -1), { ...receipt, result: { ...receipt.result, facts } }]
  expect(() => recoverTower({ ...snapshot, world: readWorld({ ...forged.world, receipts }) })).toThrow('g12:receipt-evidence')
  session.close()
}, 60000)

it('G12 rejects damaged tower evidence with a path; no caller field overrides the replayed tower', async () => {
  const original = initialTower()
  for (const [path, value] of [
    ['state.frontier.cleared', '0'], ['state.gear.box', null], ['state.suppression.split', 0],
    ['state.tab', 'unseen'], ['state.exploration.shore', undefined], ['history', {}],
  ] as const) {
    const copy = structuredClone(original)
    const keys = path.split('.')
    const leaf = keys.pop()!
    let node: unknown = copy.domain
    for (const key of keys) {
      if (!node || typeof node !== 'object') throw Error('bad fixture: ' + key)
      node = Reflect.get(node, key)
    }
    if (!node || typeof node !== 'object' || !Object.hasOwn(node, leaf)) throw Error('bad fixture: ' + path)
    if (value === undefined) Reflect.deleteProperty(node, leaf)
    else Reflect.set(node, leaf, value)
    const damaged = await decodeSave(await encodeSave(copy))
    expect(() => recoverTower(damaged)).toThrow('g12:domain-evidence.' + path)
    expect(() => towerDomain.validate(damaged)).toThrow('g12:domain-evidence.' + path)
  }
  expect(initialTower()).toEqual(original)
})
