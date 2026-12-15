import { describe, expect, it, vi } from 'vitest'
import { auditHistory, inspect, reconcile } from '../../game/assets'
import { simulateFrost } from '../../game/combat'
import { comparePosition, decodeWorld, encodeWorld, ms, readCommand } from '../../game/contracts'
import { house, qing, shen, sword } from '../../game/relationships'
import { create, open, type Options, type Snapshot } from '../runtime'
import { connect, decodeSave, encodeSave, equal, type Repository, type Slot } from '../storage'
import {
  Evening, eveningDomain, eveningOrder, eveningWorld, initialEvening, inspectEvening, openEvening, readLedger, type Order,
} from './index'

// Substitute only the IDB driver for Node. G05 FIFO, sealing, review, retries,
// imports and version changes are real; the browser suite tests IDB itself.
vi.mock('../storage', async importOriginal => ({
  ...await importOriginal<typeof import('../storage')>(), connect: vi.fn(),
}))

function database() {
  let cell: Slot | undefined
  const frames = new Map<string, Slot['frame']>()
  const originals = new Map<string, Uint8Array>()
  const db: Repository = {
    async load() {
      if (!cell) throw Error('not-found')
      return structuredClone(cell)
    },
    async write({ base, next, original, owner, active, review }) {
      if (!active()) throw Error('lost-writer')
      if (!base && cell) throw Error('already-exists')
      if (base) {
        if (!cell || cell.head.owner !== owner || cell.head.epoch !== base.head.epoch) throw Error('lost-writer')
        if (cell.head.pointer !== base.head.pointer) throw Error('head-moved')
        review?.(structuredClone(cell.frame.snapshot))
      }
      const head: Slot['head'] = {
        format: 'G05/1', world: eveningWorld, branch: next.branch, pointer: next.pointer,
        epoch: cell?.head.epoch ?? '1', owner, checksum: next.checksum,
      }
      cell = structuredClone({ head, frame: next })
      frames.set(next.pointer, cell.frame)
      if (original) originals.set(next.pointer, new Uint8Array(original))
    },
    async at(pointer) {
      const frame = frames.get(pointer)
      if (!frame) throw Error('missing-frame')
      return structuredClone(frame)
    },
    async transfer(head, owner) {
      if (!cell || !equal(cell.head, head)) return false
      cell.head = { ...head, owner, epoch: String(BigInt(head.epoch) + 1n) }
      return true
    },
    async original(pointer) { return new Uint8Array(originals.get(pointer)!) },
    async raw() { return new TextEncoder().encode(JSON.stringify([...frames])) },
    close() {},
  }
  vi.mocked(connect).mockResolvedValue(db)
  return db
}

async function start(options: Options = {}) {
  const db = database()
  const session = await create(initialEvening(), eveningDomain, options)
  const desk = new Evening(session)
  return { db, session, desk, state: () => desk.current().game!, here: () => desk.current().view! }
}

const farm = (seconds: number, action: '确认播种续炉' | '推进' | '撤续炉' | '许续炉' = '推进'): Order =>
  ({ kind: 'production', action, at: ms(BigInt(seconds) * 1000n) })
const sow = farm(0, '确认播种续炉')
const loan: Order = { kind: 'gift', action: 'loan' }
const back: Order = { kind: 'gift', action: 'return' }
const trial = (step: number, style: '迟归' | '照水' = '迟归'): Order => ({ kind: 'combat', mark: { style, step } })
const won = trial(simulateFrost({ style: '迟归' }).events.length)

describe('one G05 world, one expanded G04 ledger', () => {
  it('seeds one original, a purse, a lost old battle and no played victory', () => {
    const s = initialEvening()
    const { gift, combat, production } = inspectEvening(s)
    expect(s.world.world).toBe('world:芦津一夜-r2')
    expect(s.world.receipts.map(r => r.command.operation)).toEqual(['op:register', 'op:issue', 'op:fifth', 'op:purse'])
    expect(s.world.assets.filter(a => a.subject === sword)).toHaveLength(1)
    expect(gift).toMatchObject({ stones: 900, owner: shen, holder: shen, canLend: true })
    expect(combat.reports.original).toMatchObject({ seconds: 14.4, outcome: '败', selfHp: 0 })
    expect(combat.reports.late).toBeNull()
    expect(production).toMatchObject({ pills: '0', herbs: '0', remaining: null })
    expect(decodeWorld(encodeWorld(s.world))).toEqual(s.world)
  })

  it('interleaves actual commands, keeps the 490 s carry across a cold restart, and credits each pill once', async () => {
    const { desk, state, here, session } = await start()
    for (const [action, herbs, inProcess, remaining] of [
      [sow, '0', '0', null], [farm(200), '1', '0', null],
      [farm(400), '0', '2', ms(180000n)], [farm(490), '0', '2', ms(90000n)],
    ] as const) {
      expect(await desk.run(action), desk.current().message).toBe(true)
      expect(state().production).toMatchObject({ herbs, inProcess, pills: '0', remaining })
    }
    const a = here()
    const saved = await decodeSave(await encodeSave(a.snapshot))
    expect(inspectEvening(saved).production.remaining).toEqual(ms(90000n))
    expect(readLedger(saved).world.assets).toEqual(saved.world.assets)
    expect(await desk.run(loan)).toBe(true)
    expect(await desk.run(won)).toBe(true)
    expect(state().gift).toMatchObject({ holder: qing, owner: shen, borrowed: true })
    expect(state().production.remaining).toEqual(ms(90000n))
    expect(await desk.run(farm(580))).toBe(true)
    const first = here()
    const receipt = first.snapshot.world.receipts.at(-1)!
    const delivery = receipt.result.facts.find(f => f.action === '聚气丹入库')
    expect(delivery).toMatchObject({ source: receipt.command.operation, at: ms(580000n) })
    expect(state().production).toMatchObject({ pills: '1', inProcess: '0', remaining: null })
    expect(await session.submit(receipt.command, a.snapshot.sources, a.branch)).toMatchObject({ kind: 'replay', changes: [] })
    expect(session.query()).toEqual(first)
    expect(await desk.run(back)).toBe(true)
    const preview = desk.preview('gift')
    expect(await desk.run({ kind: 'confirm', preview })).toBe(true)
    expect(await desk.run(farm(980))).toBe(true)
    expect(state().production.pills).toBe('2')
    expect(state().gift).toMatchObject({ owner: qing, holder: qing, stones: 375 })
    expect(state().combat.reports.late?.outcome).toBe('胜')
    const { snapshot } = here()
    const ledger = readLedger(snapshot)
    expect(auditHistory(ledger.world, ledger.history).ok).toBe(true)
    expect(ledger.world.assets).toEqual(snapshot.world.assets)
    expect(inspect(ledger, sword, qing)).toMatchObject({ owner: true, holder: true })
    expect(reconcile(ledger, { kind: 'sole', owner: house })).toMatchObject({ ok: true })
    const all = reconcile(ledger)
    expect(all.ok && all.rows.find(row => row.material.name === '灵石')?.closing.stock.value).toBe('975000000')
    expect(all.ok && all.rows.find(row => row.material.name === '聚气丹')?.closing.stock.value).toBe('2')
    const { receipts } = snapshot.world
    expect(receipts.every((r, index) => r.command.seen.value === String(index))).toBe(true)
    const facts = receipts.flatMap(r => r.result.facts)
    expect(facts.slice(1).every((f, i) => comparePosition(facts[i], f) < 0)).toBe(true)
    expect(decodeWorld(encodeWorld(snapshot.world))).toEqual(snapshot.world)
  })

  it('does not advance the garden from a trial; sowing after another same-instant action works', async () => {
    const { desk, state, here } = await start()
    expect(await desk.run(trial(2))).toBe(true)
    expect(await desk.run(loan)).toBe(true)
    expect(await desk.run(sow)).toBe(true)
    expect(state().production.at).toEqual(ms(0n))
    expect(await desk.run(farm(400, '撤续炉'))).toBe(true)
    expect(state().production).toMatchObject({ herbs: '2', pills: '0', inProcess: '0', remaining: null })
    expect(state().production.state.automatic).toBe(false)
    expect(state().targets.firstPill).toBeNull()
    expect(await desk.run(farm(580))).toBe(true)
    expect(state().production.pills).toBe('0')
    expect(readLedger(here().snapshot).world.assets).toEqual(here().snapshot.world.assets)
  })

  it('chooses the first real winning G09 trace only, no reward or inventory mutation', async () => {
    const { desk, here, state } = await start()
    const initial = here().snapshot
    expect(await desk.run(trial(2))).toBe(true)
    expect(state().combat.reports.late).toBeNull()
    expect(state().combat.mark).toEqual({ step: 2, style: '迟归' })
    expect(await desk.run(won)).toBe(true)
    const win = here().snapshot.world.receipts.at(-1)!
    expect(win.result.changes).toEqual([])
    const { late } = state().combat.reports
    expect(late).toMatchObject({ outcome: '胜', seconds: 11.6, selfHp: 1200, rewards: [] })
    expect(late?.events[1]).toMatchObject({ seconds: 1.6, move: '回', amount: 823.68 })
    expect(await desk.run(trial(1, '照水'))).toBe(true)
    expect(await desk.run(won)).toBe(true)
    const s = here().snapshot
    expect(s.domain).toMatchObject({ combat: { reports: { late: { source: win.command.operation, selfHp: '1200' } } } })
    expect(s.world.assets).toEqual(initial.world.assets)
    expect(s.world.cursor.carries).toEqual(initial.world.cursor.carries)
    expect(s.world.cursor.random).toEqual(initial.world.cursor.random)
    expect(s.claims).toEqual({})
    expect(() => eveningOrder(s, trial(200), 'op:bad')).toThrow('invalid-step')
  })

  it.each([
    ['gift', qing, 375, 600, 300], ['carry', shen, 75, 900, 0],
  ] as const)('%s: previews are pure, one irreversible receipt, an anchor and no second transfer', async (
    path, owner, stones, medicineHouse, carried,
  ) => {
    const { desk, here, state, session } = await start()
    const before = here()
    const cancelled = desk.preview(path)
    expect(cancelled.after).toMatchObject({ owner, stones, settlement: { medicineHouse, carried } })
    expect(here()).toEqual(before)
    expect(session.query()).toEqual(before)
    const preview = desk.preview(path)
    expect(await desk.run({ kind: 'confirm', preview })).toBe(true)
    const settled = here()
    expect(settled.irreversible).toBe(before.pointer)
    expect(Object.values(settled.snapshot.claims)).toEqual([preview.command.operation])
    expect(state().gift).toMatchObject({ owner, holder: owner, stones, settlement: { medicineHouse, carried } })
    expect(state().gift.stones + medicineHouse).toBe(975)
    const rollback = await session.previewRollback('irreversible')
    expect(rollback.target.snapshot).toEqual(before.snapshot)
    session.cancel(rollback)
    expect(await desk.run({ kind: 'confirm', preview })).toBe(false)
    expect(await desk.run(loan)).toBe(false)
    expect(await desk.run({ kind: 'gift', action: 'give' })).toBe(false)
    expect(here().snapshot.world.receipts.at(-1)?.result).toMatchObject({ status: 'rejected', reason: 'forbidden', changes: [] })
    expect(here().snapshot.world.assets).toEqual(settled.snapshot.world.assets)
    expect(here().snapshot.world.version).toEqual(settled.snapshot.world.version)
    expect(await desk.run(won)).toBe(true)
    expect(state().combat.reports.late?.outcome).toBe('胜')
    expect(state().gift.owner).toBe(owner)
  })

  it('requires a voluntary return before mirror handover, and rejects an old preview', async () => {
    const { desk, state } = await start()
    const offer = desk.preview('gift')
    expect(await desk.run(loan)).toBe(true)
    expect(state().gift.friend).toMatchObject({ holder: true, use: true, dispose: false })
    expect(desk.preview('gift').after).toBeNull()
    expect(await desk.run({ kind: 'gift', action: 'reclaim' })).toBe(false)
    expect(await desk.run(back)).toBe(true)
    expect(await desk.run({ kind: 'confirm', preview: offer })).toBe(false)
    expect(state().gift).toMatchObject({ owner: shen, holder: shen, stones: 900 })
  })
})

describe('approval, fencing and recovery through the public host', () => {
  it('opens one empty world once, with a writer and a strictly observational second visit', async () => {
    database()
    const [a, b] = await Promise.all([openEvening(), openEvening()])
    const [writer, observer] = a.current().mode === 'writer' ? [a, b] : [b, a]
    expect(observer.current().mode).toBe('observer')
    const head = writer.current().view
    expect(observer.current().view).toEqual(head)
    expect(await observer.run(loan)).toBe(false)
    expect(await writer.run({ kind: 'refresh' })).toBe(true)
    expect(writer.current().view).toEqual(head)
    expect(vi.mocked(connect).mock.calls.every(([world]) => world === eveningWorld)).toBe(true)
    writer.close()
    observer.close()
  })

  it('submits exactly the observed branch and all sources, gating a double click synchronously', async () => {
    const { desk, session, here } = await start()
    const before = here()
    const send = vi.spyOn(session, 'submit')
    const first = desk.run(sow)
    expect(desk.current().pending).toBe(true)
    expect(here()).toEqual(before)
    expect(await desk.run(sow)).toBe(false)
    expect(await first).toBe(true)
    expect(send).toHaveBeenCalledExactlyOnceWith(expect.anything(), before.snapshot.sources, before.branch)
    const next = here()
    expect(await desk.run(farm(400))).toBe(true)
    expect(send).toHaveBeenLastCalledWith(expect.anything(), next.snapshot.sources, next.branch)
    const field = here()
    expect(Object.keys(field.snapshot.sources)).toContain('batch:入炉-1')
    expect(await desk.run(loan)).toBe(true)
    expect(send).toHaveBeenLastCalledWith(expect.anything(), field.snapshot.sources, field.branch)
    expect(here().snapshot.world.receipts).toHaveLength(before.snapshot.world.receipts.length + 3)
  })

  it('does not sign a cancelled, relabelled or bypassed irreversible choice', async () => {
    const { desk, here } = await start()
    const before = here()
    const offer = desk.preview('gift')
    desk.cancel(offer)
    expect(await desk.run({ kind: 'confirm', preview: offer })).toBe(false)
    const altered = desk.preview('gift')
    altered.action = 'carry'
    expect(await desk.run({ kind: 'confirm', preview: altered })).toBe(false)
    for (const action of ['gift', 'give', 'carry'] as const) {
      expect(await desk.run({ kind: 'gift', action })).toBe(false)
    }
    expect(here()).toEqual(before)
  })

  it('rechecks G08 actor, real title and G05 source observations; neither stale nor forged changes take effect', async () => {
    const { session, here } = await start()
    const { snapshot, branch } = here()
    const request = eveningOrder(snapshot, loan, 'op:lend')
    const fake = readCommand({ ...request, actor: qing })
    expect(await session.submit(fake, snapshot.sources, branch)).toMatchObject({ kind: 'rejected', reason: 'forbidden' })
    const stale = { ...snapshot.sources }
    delete stale[qing]
    const second = readCommand({ ...request, operation: 'op:unseen' })
    expect(await session.submit(second, stale, branch)).toMatchObject({ kind: 'rejected', reason: 'source-changed' })
    const current = session.query()!.snapshot
    expect(current.world.assets).toEqual(snapshot.world.assets)
    expect(current.sources).toEqual(snapshot.sources)
    expect(await session.submit(readCommand({ ...request, operation: 'op:permitted' }), snapshot.sources, branch))
      .toMatchObject({ kind: 'committed' })
    expect(await session.submit(readCommand({ ...request, operation: 'op:stale' }), snapshot.sources, branch))
      .toMatchObject({ kind: 'rejected', reason: 'stale' })
    expect(inspectEvening(session.query()!.snapshot).gift.holder).toBe(qing)
  })

  it('saves an old branch intact, retaining winning evidence and refusing retries from the previous fork', async () => {
    const { desk, here, state, session } = await start()
    const seed = here()
    const oldRequest = eveningOrder(seed.snapshot, loan, 'op:late')
    expect(await desk.run(won)).toBe(true)
    const preview = desk.preview('gift')
    expect(await desk.run({ kind: 'confirm', preview })).toBe(true)
    const old = here()
    expect(await desk.run({ kind: 'reset' })).toBe(true)
    const current = here()
    expect(current.branch).not.toBe(old.branch)
    expect(current.forkedFrom).toBe(old.pointer)
    expect(current.snapshot).toEqual(seed.snapshot)
    expect(await decodeSave(await session.original(current.pointer))).toEqual(seed.snapshot)
    expect(await session.submit(oldRequest, seed.snapshot.sources, seed.branch)).toMatchObject({ reason: 'branch-changed' })
    const other = desk.preview('carry')
    const spy = vi.spyOn(session, 'submit')
    expect(await desk.run({ kind: 'confirm', preview: other })).toBe(true)
    expect(spy).toHaveBeenLastCalledWith(other.command, current.snapshot.sources, current.branch)
    expect(state().gift.stones).toBe(75)
    const original = await session.readAt(old.pointer)
    expect(original.snapshot).toEqual(old.snapshot)
    expect(inspectEvening(original.snapshot).gift.stones).toBe(375)
    expect(inspectEvening(original.snapshot).combat.reports.late?.outcome).toBe('胜')
    expect((await desk.exportRaw()).byteLength).toBeGreaterThan(0)
  })

  it('fences an actual in-flight proposal when a second G05 session takes over before publication', async () => {
    const { db, desk, here } = await start()
    const before = here()
    const other = new Evening(await open(eveningWorld, eveningDomain))
    const write = db.write.bind(db)
    let locked!: () => void
    let release!: () => void
    const entered = new Promise<void>(resolve => { locked = resolve })
    const gate = new Promise<void>(resolve => { release = resolve })
    db.write = async change => {
      locked()
      await gate
      return write(change)
    }
    const pending = desk.run(loan)
    await entered
    expect(await other.run({ kind: 'takeover' })).toBe(true)
    release()
    expect(await pending).toBe(false)
    expect(desk.current().mode).toBe('observer')
    expect(desk.current().message).toContain('写权')
    expect(here().pointer).toBe(before.pointer)
    expect(here().snapshot).toEqual(before.snapshot)
    expect(await other.run(sow)).toBe(true)
    expect(await desk.run({ kind: 'refresh' })).toBe(true)
    expect(desk.current().game?.production.state.growing).toBe(true)
    expect(desk.current().game?.gift.holder).toBe(shen)
  })

  it('recovers a lost acknowledgement with the original command, source set and branch, never a fresh grant', async () => {
    let fail = true
    const { desk, here, state, session } = await start({
      fault: point => {
        if (point === 'after-commit' && fail) {
          fail = false
          throw Error('lost-ack')
        }
      },
    })
    const spy = vi.spyOn(session, 'submit')
    const before = here()
    const preview = desk.preview('gift')
    expect(await desk.run({ kind: 'confirm', preview })).toBe(false)
    expect(desk.current().uncertain).toBe(true)
    expect(here()).toEqual(before)
    expect(await desk.run(sow)).toBe(false)
    expect(await desk.run({ kind: 'retry' })).toBe(true)
    expect(spy.mock.calls[0]).toEqual(spy.mock.calls[1])
    expect(here().snapshot.world.receipts).toHaveLength(before.snapshot.world.receipts.length + 1)
    expect(state().gift.stones).toBe(375)
    expect(desk.current().uncertain).toBe(false)
  })

  it('preserves the original pointer when replaying an operation, and refuses a changed payload under its id', async () => {
    const { desk, session, here } = await start()
    const before = here()
    expect(await desk.run(sow)).toBe(true)
    const done = here()
    const request = done.snapshot.world.receipts.at(-1)!.command
    expect((await session.submit(request, before.snapshot.sources, before.branch)).kind).toBe('replay')
    const conflict = eveningOrder(before.snapshot, loan, request.operation)
    expect((await session.submit(conflict, before.snapshot.sources, before.branch)).reason).toBe('conflict')
    expect(session.query()).toEqual(done)
    expect(await desk.run(sow)).toBe(false)
    expect(here().snapshot.world.version).toEqual(done.snapshot.world.version)
    expect(here().snapshot.world.assets).toEqual(done.snapshot.world.assets)
    expect(here().snapshot.world.receipts.at(-1)?.result).toMatchObject({ reason: 'invalid-initial-order' })
  })
})

describe('recompute, never trust the stored sidecar', () => {
  it('rejects forged victory, wrong custody, a missing movement, a modified fact or a lost remainder', async () => {
    const { desk, here } = await start()
    expect(await desk.run(sow)).toBe(true)
    expect(await desk.run(farm(490))).toBe(true)
    expect(await desk.run(won)).toBe(true)
    const source = here().snapshot
    const corrupt = (from: Snapshot, edit: (s: Snapshot) => void) => {
      const changed = structuredClone(from)
      edit(changed)
      expect(() => eveningDomain.validate(changed)).toThrow()
      expect(() => readLedger(changed)).toThrow()
    }
    corrupt(source, s => {
      const data = s.domain as { combat: { reports: { late: { selfHp: string } } } }
      data.combat.reports.late.selfHp = '1201'
    })
    corrupt(source, s => {
      const data = s.domain as { ledger: unknown[] }
      data.ledger.pop()
    })
    corrupt(source, s => {
      s.world = { ...s.world, assets: s.world.assets.map(a => a.subject === sword ? { ...a, holder: qing } : a) }
    })
    corrupt(source, s => {
      const last = s.world.receipts.at(-1)!
      const fact = last.result.facts[0]
      Object.assign(fact, { effect: '发真赏' })
    })
    corrupt(source, s => {
      s.world = { ...s.world, cursor: { ...s.world.cursor, carries: [] } }
    })
    expect(inspectEvening(source).production.remaining).toEqual(ms(90000n))
  })
})
