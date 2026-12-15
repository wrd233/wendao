import { describe, expect, it, vi } from 'vitest'
import { inspectCave, previewMove } from '../../../game/cave'
import { inspect, reconcile } from '../../../game/assets'
import { create, type Options, type Session } from '../../runtime'
import { connect, decodeSave, encodeSave, equal, type Repository, type Slot } from '../../storage'
import { act, forecastBrew, type Order } from './actions'
import {
  caveDomain, caveOf, initialCaveSave, intent, openCave, recoverCave, submitCave,
} from './adapter'
import { master } from './ledger'
import { CaveScreen, startCave } from './index'

// Node replaces only the IndexedDB boundary. The browser verifier repeats
// the player journey on real G05 storage, through the mounted component.
vi.mock('../../storage', async actual => ({
  ...await actual<typeof import('../../storage')>(), connect: vi.fn(),
}))

async function fixture(options?: Options) {
  let slot: Slot
  const unavailable = () => { throw Error('not part of this transport') }
  const repo: Repository = {
    async load() { return structuredClone(slot) },
    async write({ base, next, active, owner, review }) {
      if (!active() || (base && !equal(slot, base))) throw Error('lost-writer')
      if (base) review?.(structuredClone(slot.frame.snapshot))
      slot = structuredClone({ frame: next, head: {
        format: 'G05/1', pointer: next.pointer, branch: next.branch, world: next.snapshot.world.world,
        checksum: next.checksum, epoch: base?.head.epoch ?? '1', owner,
      } })
    },
    async transfer(head, owner) {
      if (!equal(slot.head, head)) return false
      slot.head = { ...head, owner, epoch: String(BigInt(head.epoch) + 1n) }
      return true
    },
    close() {}, at: unavailable, original: unavailable, raw: unavailable,
  }
  vi.mocked(connect).mockResolvedValue(repo)
  return create(initialCaveSave(), caveDomain, options)
}

const fire: Order = { kind: 'brew', fire: '武', press: 80 }
const warm: Order = { kind: 'water', warm: true }
const read = (session: Session) => caveOf(session.query()!.snapshot)
async function commit(session: Session, order: Order) {
  const result = await submitCave(session, intent(session.query()!, order))
  expect(result.kind, result.reason).toBe('committed')
  return read(session)
}

describe('G13 · 山居事务与跨域实物', () => {
  it('挂载前不接触 DOM，已悟重合与亲历偏温缺一时不授仙品', () => {
    expect(CaveScreen).toBeTypeOf('function')
    expect(startCave).toBeTypeOf('function')
    const seed = caveOf(initialCaveSave())
    for (const key of ['deviationSeen', 'overlapLearned'] as const) {
      const training = { ...seed.training, [key]: false }
      expect(forecastBrew({ ...seed, training }, '武', 80).grade).toBe('上')
    }
    expect(forecastBrew(seed, '武', 80).grade).toBe('仙')
    expect(() => act(seed, '炉:武:100')).toThrow()
    expect(() => act(seed, '移:field:0:2')).toThrow('泉眼不可移动')
  })

  it('移动预演可弃，落笔才换位；水路缩短同炉工时，不改变炉温或白送丹', async () => {
    const session = await fixture()
    const first = session.query()!
    const { board } = read(session)
    const preview = previewMove(board, 'field', 3, 2)
    expect(preview.reason).toBe('换位')
    expect(session.query()).toEqual(first)
    const moved = await commit(session, { kind: 'move', id: 'field', x: 3, y: 2 })
    expect(moved.board).toEqual(preview.board)
    const restored = await commit(session, { kind: 'move', id: 'field', x: 1, y: 3 })
    expect(restored.board).toEqual(board)
    expect(inspectCave(restored.board).firstPillSeconds).toBe(580)
    const heated = await commit(session, warm)
    expect(inspectCave(heated.board).firstPillSeconds).toBe(520)
    expect(heated.stock).toEqual(restored.stock)
    const result = await commit(session, fire)
    expect(result.lastBrew).toMatchObject({ grade: '仙', duration: 96000, heat: 4, focus: 20 })
    expect(result.stock).toMatchObject({ grass: 18, focus: 100, pills: 3, local: { 南岸: 1 } })
    expect(result.book.history.slice(-2).map(m => m.request.action.kind)).toEqual(['feed', 'finish'])
    session.close()
  })

  it('越权、分支不符、缺来源和落后版本均不扣款；失权旧页不可再写', async () => {
    const session = await fixture()
    const first = session.query()!
    const order = intent(first, fire)
    const sources = { ...order.sources }
    delete sources[first.snapshot.world.assets[0].subject]
    expect(() => submitCave(session, { ...order, sources })).toThrow('missing-source')
    expect(() => submitCave(session, { ...order, branch: '' })).toThrow('missing-observation')
    expect((await submitCave(session, { ...order, branch: 'other' })).reason).toBe('branch-changed')
    const forged = { ...order.command, actor: 'person:伪签' }
    expect((await session.submit(forged, order.sources, order.branch)).reason).toBe('forbidden')
    expect(read(session)).toEqual(caveOf(first.snapshot))
    await commit(session, warm)
    expect((await submitCave(session, intent(first, fire, 'op:stale'))).reason).toBe('stale')
    const second = await openCave()
    expect(second.mode).toBe('observer')
    await second.takeOver()
    expect(second.mode).toBe('writer')
    expect((await submitCave(session, intent(session.query()!, fire))).kind).toBe('rejected')
    expect(read(second).stock).toEqual(caveOf(first.snapshot).stock)
    second.close()
    session.close()
  })

  it('回包丢失重读再交原令不重复；售丹佣金、待发、过江至换仓均守恒，先约不动钱货', async () => {
    let lost = true
    const session = await fixture({ fault(point) { if (lost && point === 'after-commit') throw Error('lost') } })
    const request = intent(session.query()!, fire)
    await expect(submitCave(session, request)).rejects.toThrow('lost')
    lost = false
    await session.refresh()
    expect(await submitCave(session, request)).toMatchObject({ kind: 'replay', changes: [] })
    const made = read(session)
    expect(made.lastBrew).toMatchObject({ grade: '仙', duration: 144000 })
    expect(made.stock).toMatchObject({ focus: 100, grass: 18 })
    const sold = await commit(session, { kind: 'sell', town: '西山' })
    expect(sold.lastSale).toMatchObject({ gross: 24, commission: 2, net: 22 })
    expect(sold.stock).toMatchObject({ stones: 82, pills: 2, local: { 西山: 0, 北岸: 1, 南岸: 1 } })
    expect(inspect(sold.book, sold.lastSale!.subject, master).owner).toBe(false)
    const queued = await commit(session, { kind: 'ship' })
    expect(queued.shipment).toMatchObject({
      subject: made.lastBrew!.subject, status: '待发', voyage: { fee: 6, weight: 2, depart: 900, arrive: 2700 },
    })
    expect(queued.stock).toMatchObject({ stones: 76, pills: 1, local: { 南岸: 0 } })
    expect(inspect(queued.book, made.lastBrew!.subject, master)).toMatchObject({ owner: true, holder: false })
    expect(() => act(queued, '寄售:南岸')).toThrow()
    expect(() => act(queued, '过江')).toThrow()
    const underway = await commit(session, { kind: 'advance-boat' })
    expect(underway.shipment?.status).toBe('在途')
    expect(underway.stock).toEqual(queued.stock)
    const arrived = await commit(session, { kind: 'advance-boat' })
    expect(arrived.shipment?.status).toBe('到岸')
    expect(arrived.stock).toMatchObject({ stones: 76, pills: 2, local: { 北岸: 2 } })
    expect(inspect(arrived.book, made.lastBrew!.subject, master).lot?.site).toBe('北岸')
    expect(() => act(arrived, '行船')).toThrow()
    const simulated = await commit(session, { kind: 'shock' })
    expect(Number(simulated.shock!.protected)).toBeGreaterThanOrEqual(95)
    expect(Number(simulated.shock!.unprotected)).toBeLessThan(95)
    expect(simulated.book).toEqual(arrived.book)
    const recovered = await decodeSave(await encodeSave(session.query()!.snapshot))
    expect(recoverCave(recovered)).toEqual(simulated)
    expect(reconcile(simulated.book).ok).toBe(true)
    session.close()
  })

  it('焦丹留实物不退料，伪造库存、署名或异地托卖均不能通过复核', async () => {
    const session = await fixture()
    const burnt = await commit(session, { kind: 'brew', fire: '魔', press: null })
    expect(burnt.stock).toMatchObject({ focus: 120, grass: 18, pills: 2, burnt: 1 })
    expect(burnt.lastBrew?.grade).toBe('焦黑')
    const blocked = await submitCave(session, intent(session.query()!, { kind: 'sell', town: '南岸' }))
    expect(blocked.kind).toBe('rejected')
    expect(read(session)).toEqual(burnt)
    const forged = session.query()!.snapshot
    caveOf(forged).stock.pills++
    expect(() => recoverCave(forged)).toThrow('g13:domain')
    const wrongName = session.query()!.snapshot
    Reflect.set(wrongName.world.receipts.at(-2)!.result.facts.at(-1)!, 'effect', '已得十枚')
    expect(() => recoverCave(wrongName)).toThrow('g13:receipt')
    session.close()
  })
})

it('G13 rejects malformed boards, stock and market records even when the G05 checksum is correct', async () => {
  const cases: [string, (state: ReturnType<typeof caveOf>) => boolean][] = [
    ['board.warm', s => Reflect.set(s.board, 'warm', 'false')],
    ['board.pieces[1].width', s => Reflect.deleteProperty(s.board.pieces[1], 'width')],
    ['stock.grass', s => Reflect.set(s.stock, 'grass', -1)],
    ['markets.南岸.bids[0].cash', s => Reflect.set(s.markets.南岸.bids[0], 'cash', '96')],
    ['shipment.voyage', s => Reflect.set(s, 'shipment', { subject: 'batch:药' })],
    ['book.history[0].legs[0].after.asset.holder', s =>
      Reflect.set(s.book.history[0].legs[0].after!.asset, 'holder', true)],
  ]
  for (const [path, corrupt] of cases) {
    const copy = initialCaveSave()
    expect(corrupt(caveOf(copy))).toBe(true)
    const damaged = await decodeSave(await encodeSave(copy))
    expect(() => caveOf(damaged)).toThrow('g13:domain.' + path)
    expect(() => caveDomain.validate(damaged)).toThrow('g13:domain.' + path)
  }
})
