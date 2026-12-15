import { describe, expect, it, vi } from 'vitest'
import { encodeWorld, readCommand, type Command } from '../../game/contracts'
import { connect, type Repository, type Slot } from '../storage'
import { create, open, type Domain, type Options, type Snapshot } from './index'
import { initial, request, sample } from './sample'

// Substitute only persistence for these Node tests. Real IDB transaction
// boundaries and cross-process persistence are mandatory in verify.mjs.
vi.mock('../storage', async importOriginal => ({
  ...await importOriginal<typeof import('../storage')>(), connect: vi.fn(),
}))

function memory(): Repository {
  let cell: Slot
  const history = new Map<string, Slot['frame']>()
  const unsupported = () => { throw new Error('use the browser matrix') }
  const repository: Repository = {
    async load() { return structuredClone(cell) },
    async write({ active, base, review, next, owner }) {
      if (!active()) throw new Error('lost-writer')
      if (base) {
        expect(base).toEqual(cell)
        review?.(structuredClone(cell.frame.snapshot))
      }
      cell = structuredClone({ frame: next, head: {
        format: 'G05/1', owner, epoch: '1', branch: next.branch, world: next.snapshot.world.world,
        pointer: next.pointer, checksum: next.checksum,
      } })
      history.set(next.pointer, cell.frame)
    },
    async transfer(head, owner) {
      expect(head).toEqual(cell.head)
      cell.head = { ...head, owner, epoch: (BigInt(head.epoch) + 1n).toString() }
      return true
    },
    async at(pointer) {
      const frame = history.get(pointer)
      if (!frame) throw new Error('missing-frame')
      return structuredClone(frame)
    },
    raw: unsupported, original: unsupported, close() {},
  }
  return repository
}

async function fixture(domain: Domain = sample, options: Options = {}, seed = initial(), repository = memory()) {
  vi.mocked(connect).mockResolvedValueOnce(repository)
  return create(seed, domain, options)
}

function amounts(s: Snapshot) {
  return s.world.assets.map(a => a.quantity.value)
}

describe('one immutable request and one publication', () => {
  it('commits the exact proposal only after storage, preserves inputs, rights and sidecars', async () => {
    const seed = initial()
    const command = request(seed, 'spend')
    const untouched = structuredClone({ seed, command })
    const notify = vi.fn()
    const session = await fixture(sample, { notify }, seed)
    const before = session.query()!
    const posted = session.submit(command, seed.sources)
    expect(notify).not.toHaveBeenCalled()
    expect(session.query()).toEqual(before)
    const result = await posted
    expect({ seed, command }).toEqual(untouched)
    expect(result).toMatchObject({ kind: 'committed', receipt: { kind: 'receipt', command } })
    const { snapshot, irreversible, previous } = session.query()!
    expect(previous).toBe(before.pointer)
    expect(irreversible).toBe(before.pointer)
    expect(snapshot.sources).toEqual({ ...seed.sources, 'batch:stock': '2' })
    expect(amounts(snapshot)).toEqual(['1', '0', '1'])
    expect(snapshot.world.cursor.carries).toEqual(seed.world.cursor.carries)
    expect(snapshot.world.cursor.random).toEqual(seed.world.cursor.random)
    expect(snapshot.world.assets[2]).toEqual(seed.world.assets[2])
    expect(notify).toHaveBeenCalledExactlyOnceWith(session.query(), result.receipt)
    snapshot.sources['batch:stock'] = '100'
    expect(session.query()!.snapshot.sources['batch:stock']).toBe('2')
  })

  it('replays a lost receipt before checking current permission or source/root versions', async () => {
    let permitted = true
    const session = await fixture({ ...sample, authorize: () => permitted })
    const initial = session.query()!.snapshot
    const command = request(initial, 'spend')
    const first = await session.submit(command)
    const settled = session.query()
    permitted = false
    const replay = await session.submit(command, initial.sources)
    expect(replay).toEqual({ kind: 'replay', receipt: first.receipt, changes: [] })
    expect(session.query()).toEqual(settled)
    const conflict = readCommand({ ...command, input: { ...command.input, action: 'claim' } })
    expect(await session.submit(conflict)).toEqual({ kind: 'rejected', changes: [], reason: 'conflict' })
    expect(session.query()).toEqual(settled)
  })

  it('does not consult another world’s ledger or add a local receipt', async () => {
    const session = await fixture()
    const before = session.query()
    const foreign = request(initial('world:other'), 'claim')
    expect(await session.submit(foreign)).toEqual({ kind: 'rejected', reason: 'wrong-world', changes: [] })
    expect(session.query()).toEqual(before)
  })

  it('does not trust the command’s own bearer assertion, and replays even a refusal', async () => {
    const plan = vi.fn(sample.plan)
    const session = await fixture({ ...sample, authorize: () => false, plan })
    const before = session.query()!.snapshot
    const command = request(before, 'spend')
    const denial = await session.submit(command)
    expect(denial).toMatchObject({ kind: 'rejected', reason: 'forbidden', changes: [],
      receipt: { result: { status: 'rejected', facts: [], changes: [] } } })
    expect(plan).not.toHaveBeenCalled()
    const snapshot = session.query()!.snapshot
    expect(snapshot.sources).toEqual(before.sources)
    expect(snapshot.domain).toEqual(before.domain)
    expect(snapshot.world.assets).toEqual(before.world.assets)
    expect(snapshot.world.version).toEqual(before.world.version)
    expect(await session.submit(command)).toEqual({ kind: 'replay', changes: [], receipt: denial.receipt })
    expect(session.query()!.snapshot).toEqual(snapshot)
  })

  it('rejects changed source evidence even at the same root revision', async () => {
    const seed = initial()
    const seen = structuredClone(seed.sources)
    seed.sources['batch:stock'] = '9007199254740994'
    const session = await fixture(sample, {}, seed)
    const stale = await session.submit(request(seed, 'spend'), seen)
    expect(stale).toMatchObject({ kind: 'rejected', reason: 'source-changed', changes: [] })
    expect(amounts(session.query()!.snapshot)).toEqual(['2', '0', '1'])
    const ok = await session.submit(request(seed, 'spend', 'op:recheck'), seed.sources)
    expect(ok.kind).toBe('committed')
    expect(session.query()!.snapshot.sources['batch:stock']).toBe('9007199254740995')
  })

  it('records an unseen second source as a replayable rejection without any planned effects', async () => {
    const notify = vi.fn()
    const session = await fixture({ ...sample, async plan(s, c) {
      const decision = await sample.plan(s, c)
      return { ...decision, touched: [...decision.touched, 'batch:kiln'] }
    } }, { notify })
    const before = session.query()!
    const command = request(before.snapshot, 'claim')
    const refusal = await session.submit(command, { 'batch:reward': '1' })
    expect(refusal).toMatchObject({ kind: 'rejected', reason: 'source-changed', changes: [],
      receipt: { command, result: { status: 'rejected', facts: [], changes: [], reason: 'source-changed' } } })
    const after = session.query()!
    expect(after.previous).toBe(before.pointer)
    expect(after.snapshot).toEqual({ ...before.snapshot, world: {
      ...before.snapshot.world, receipts: [...before.snapshot.world.receipts, refusal.receipt],
    } })
    expect(await session.submit(command)).toEqual({ kind: 'replay', receipt: refusal.receipt, changes: [] })
    expect(session.query()).toEqual(after)
    expect(notify).not.toHaveBeenCalled()
    const fresh = request(after.snapshot, 'claim', 'op:observed')
    expect((await session.submit(fresh, after.snapshot.sources)).kind).toBe('committed')
    expect(session.query()!.snapshot.sources['batch:kiln']).toBe('2')
  })

  it('binds omitted branches to the observed fork without resurrecting discarded operations', async () => {
    const session = await fixture()
    const original = session.query()!
    const old = request(original.snapshot, 'spend', 'op:old')
    expect((await session.submit(old)).kind).toBe('committed')
    const fork = await session.restore(await session.previewRollback('previous'))
    expect(fork.branch).not.toBe(original.branch)
    expect(fork.snapshot).toEqual(original.snapshot)
    const blocked = { kind: 'rejected', reason: 'branch-changed', changes: [] }
    expect(await session.submit(old, original.snapshot.sources, original.branch)).toEqual(blocked)
    expect(await session.submit(old, original.snapshot.sources)).toEqual(blocked)
    expect(session.query()).toEqual(fork)
    const first = request(fork.snapshot, 'claim', 'op:new')
    const accepted = await session.submit(first)
    expect(accepted.kind).toBe('committed')
    const seen = session.query()!
    const second = request(seen.snapshot, 'spend', 'op:next')
    expect((await session.submit(second, seen.snapshot.sources)).kind).toBe('committed')
    const nextFork = await session.restore(await session.previewRollback('previous'))
    expect(await session.submit(first)).toEqual({ kind: 'replay', receipt: accepted.receipt, changes: [] })
    expect(await session.submit(old)).toEqual(blocked)
    expect(session.query()).toEqual(nextFork)
  })

  it('fails closed instead of dereferencing a missing writer slot, even with explicit evidence', async () => {
    const session = await fixture()
    const before = session.query()!
    const command = request(before.snapshot, 'spend')
    // Inject the otherwise transient state directly: writer mode but no verified pointer.
    Reflect.set(session, 'slot', null)
    const blocked = { kind: 'rejected', reason: 'no-save', changes: [] }
    expect(await session.submit(command)).toEqual(blocked)
    expect(await session.submit(command, before.snapshot.sources, before.branch)).toEqual(blocked)
    expect(await session.refresh()).toEqual(before)
  })

  it('guards restore at admission and again when a queued writer is fenced', async () => {
    const session = await fixture()
    const contents = await session.exportSave()
    const pending = await session.previewImport(contents)
    const before = session.query()!
    await session.readOnly()
    await expect(session.restore(pending)).rejects.toThrow('readonly')
    await session.takeOver()
    await expect(session.restore(pending)).rejects.toThrow('lost-writer')
    const preview = await session.previewImport(contents)
    const restoring = session.restore(preview)
    const fenced = session.readOnly()
    await expect(restoring).rejects.toThrow('lost-writer')
    await fenced
    expect(session.query()!.pointer).toEqual(before.pointer)
    session.close()
    await expect(session.restore(preview)).rejects.toThrow('closed')
  })

  it('allows inspection but not restoration in either observer or read-only mode', async () => {
    const repo = memory()
    const seed = initial()
    const writer = await fixture(sample, {}, seed, repo)
    const bytes = await writer.exportSave()
    const debit = request(seed, 'spend')
    await writer.submit(debit)
    const current = writer.query()
    vi.mocked(connect).mockResolvedValueOnce(repo)
    const viewer = await open(seed.world.world, sample)
    const write = vi.spyOn(repo, 'write')
    for (const reason of ['not-writer', 'readonly']) {
      if (reason === 'readonly') await viewer.readOnly()
      for (const preview of [await viewer.previewRollback('irreversible'), await viewer.previewImport(bytes)]) {
        expect(preview.lost).toEqual([debit.operation])
        expect(preview.target.snapshot).toEqual(seed)
        await expect(viewer.restore(preview)).rejects.toThrow(reason)
      }
      expect(await viewer.refresh()).toEqual(current)
    }
    expect(write).not.toHaveBeenCalled()
  })

  it.each(['rollback', 'import'])('never upgrades an in-flight %s preview into write authority', async kind => {
    const repo = memory()
    const seed = initial()
    const session = await fixture(sample, {}, seed, repo)
    const bytes = await session.exportSave()
    await session.submit(request(seed, 'spend'))
    await session.readOnly()
    const inspect = () => kind === 'rollback' ? session.previewRollback('previous') : session.previewImport(bytes)
    // Simulate a read that sees the newly transferred owner only after takeover.
    const load = repo.load
    let release!: () => void
    const barrier = new Promise<void>(resolve => { release = resolve })
    vi.spyOn(repo, 'load').mockImplementationOnce(async () => { await barrier; return load() })
    const pending = inspect()
    const claimed = await session.takeOver()
    release()
    expect(session.mode).toBe('writer')
    await expect(session.restore(await pending)).rejects.toThrow('lost-writer')
    expect(await session.refresh()).toEqual(claimed)
    expect((await session.restore(await inspect())).snapshot).toEqual(seed)
  })

  it('keeps the actual storage diagnostic distinct from an absent rollback target', async () => {
    const repo = memory()
    const session = await fixture(sample, {}, initial(), repo)
    const bytes = await session.exportSave()
    await expect(session.previewRollback('previous')).rejects.toThrow('no-rollback')
    vi.spyOn(repo, 'load').mockRejectedValue(new Error('missing-block:debits'))
    await expect(session.previewRollback('previous')).rejects.toThrow('missing-block:debits')
    await expect(session.previewImport(bytes)).rejects.toThrow('missing-block:debits')
    expect(session.mode).toBe('readonly')
    expect(session.query()).toBeNull()
  })

  it('serializes two distinct operations on the same version and chains all durable responses', async () => {
    const session = await fixture()
    const seed = session.query()!.snapshot
    const [a, b] = await Promise.all([
      session.submit(request(seed, 'spend')), session.submit(request(seed, 'claim')),
    ])
    expect(a.kind).toBe('committed')
    expect(b).toMatchObject({ kind: 'rejected', reason: 'stale', changes: [] })
    const now = session.query()!.snapshot
    await session.submit(request(now, 'claim', 'op:fresh'))
    const settled = session.query()!.snapshot
    expect(amounts(settled)).toEqual(['1', '1', '1'])
    expect(settled.world.receipts.map(r => [r.result.before.value, r.result.after.value]))
      .toEqual([['0', '1'], ['1', '2'], ['2', '2'], ['2', '3']])
    expect(encodeWorld(settled.world)).toContain('op:fresh')
  })

  it('serializes a double-click and blocks the same reward under a different operation', async () => {
    const session = await fixture()
    const command = request(initial(), 'claim')
    const results = await Promise.all([session.submit(command), session.submit(command)])
    expect(results.map(r => r.kind)).toEqual(['committed', 'replay'])
    const before = session.query()!.snapshot
    const second = await session.submit(request(before, 'claim', 'op:another-route'))
    expect(second).toMatchObject({ kind: 'rejected', reason: 'already-claimed', changes: [] })
    expect(session.query()!.snapshot.claims).toEqual({ 'life:demo:first': command.operation })
    expect(amounts(session.query()!.snapshot)).toEqual(['2', '1', '1'])
  })

  it('does not apply a rejected plan’s fabricated extra state', async () => {
    const session = await fixture({ ...sample, async plan(s, c) {
      const plan = await sample.plan(s, c)
      return plan.proposal.result.status === 'accepted' ? plan
        : { ...plan, domain: null, assets: [], touched: ['batch:stock'], irreversible: true }
    } })
    for (let i = 0; i < 2; i++) await session.submit(request(session.query()!.snapshot, 'spend'))
    const before = session.query()!
    const rejection = await session.submit(request(before.snapshot, 'spend'))
    expect(rejection.reason).toBe('insufficient-stock')
    const after = session.query()!
    expect(after.irreversible).toBe(before.irreversible)
    expect(after.snapshot.domain).toEqual(before.snapshot.domain)
    expect(after.snapshot.sources).toEqual(before.snapshot.sources)
    expect(amounts(after.snapshot)).toEqual(['0', '0', '1'])
  })

  it('refuses a changed proposal and unpublished effects without poisoning the queue', async () => {
    let broken = true
    const session = await fixture({ ...sample, async plan(s, c) {
      const decision = await sample.plan(s, c)
      if (broken) return { ...decision, touched: [] }
      return decision
    } })
    const before = session.query()!
    const command = request(before.snapshot, 'spend')
    await expect(session.submit(command)).rejects.toThrow('untracked:batch:stock')
    expect(session.query()).toEqual(before)
    broken = false
    expect((await session.submit(command)).kind).toBe('committed')
  })

  it('cannot sneak a foreign proposal under a previously authorized command', async () => {
    const session = await fixture({ ...sample, plan(s) { return sample.plan(s, request(s, 'claim')) } })
    const before = session.query()
    await expect(session.submit(request(initial(), 'spend'))).rejects.toThrow('proposal-command')
    expect(session.query()).toEqual(before)
  })

  it('rechecks the trusted permission after planning, before writing', async () => {
    let allowed = true
    const session = await fixture({ ...sample, authorize: () => allowed, plan(s, c) {
      allowed = false
      return sample.plan(s, c)
    } })
    const before = session.query()
    expect(await session.submit(request(initial(), 'spend'))).toEqual({ kind: 'rejected', reason: 'forbidden', changes: [] })
    expect(session.query()).toEqual(before)
  })

  it('invalidates a slow in-flight plan and queued requests on explicit read-only', async () => {
    let start!: () => void, resume!: () => void
    const started = new Promise<void>(resolve => { start = resolve })
    const wait = new Promise<void>(resolve => { resume = resolve })
    const session = await fixture({ ...sample, async plan(s: Snapshot, c: Command) {
      start()
      await wait
      return sample.plan(s, c)
    } })
    const first = session.submit(request(initial(), 'spend'))
    const queued = session.submit(request(initial(), 'claim'))
    await started
    await session.readOnly()
    resume()
    expect((await Promise.all([first, queued])).map(r => r.reason)).toEqual(['lost-writer', 'lost-writer'])
    expect((await session.submit(request(initial(), 'claim'))).reason).toBe('readonly')
    expect(session.query()!.snapshot).toEqual(initial())
    await session.takeOver()
    expect((await session.submit(request(initial(), 'claim'))).kind).toBe('committed')
  })

  it('a later read-only request fences an earlier queued takeover', async () => {
    const session = await fixture()
    await session.readOnly()
    const claim = session.takeOver()
    await session.readOnly()
    await claim
    expect(session.mode).toBe('readonly')
    expect((await session.submit(request(initial(), 'spend'))).reason).toBe('readonly')
  })
})
