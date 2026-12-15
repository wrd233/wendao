import { describe, expect, it } from 'vitest'
import { classify, decodeWorld, encodeWorld, ms, readReceipt, type Command } from '../contracts'
import { auditHistory, inspect, provenance, reconcile } from '../assets'
import { advance, begin } from '../time'
import type { Snapshot } from '../../rebuild/runtime'
import { initial, order, production, productionTargets, readProduction, type Intent } from './index'
import { eventsFor, garden, type Garden } from './garden'
import { expected } from './expected'

// Pure consumer applies only the proposed data for a candidate fixture. G05
// publication and loss of the page are tested separately with real IndexedDB.
async function preview(s: Snapshot, at: string, action: Intent = '推进') {
  const c = order(s, action, ms(at))
  expect(production.authorize(s, c)).toBe(true)
  const d = await production.plan(s, c)
  const receipt = readReceipt({ ...d.proposal, kind: 'receipt' })
  expect(receipt.result.status).toBe('accepted')
  const sources = { ...s.sources }
  for (const key of d.touched) sources[key] = String(BigInt(sources[key] ?? '0') + 1n)
  const world = decodeWorld(encodeWorld({
    ...s.world, assets: d.assets, version: receipt.result.after, cursor: d.cursor, receipts: [...s.world.receipts, receipt],
  }))
  return { world, sources, claims: {}, domain: JSON.parse(JSON.stringify(d.domain)) } satisfies Snapshot
}
const start = () => preview(initial(), '0', '确认播种续炉')

describe('生产：同一安排，逐笔查来源', () => {
  it('只读预演沿真实边界找下一步与首丹，撤令、晚开和已开承诺分开计算', async () => {
    expect(productionTargets(initial())).toEqual({ next: null, firstPill: null })
    const s = await start()
    const old = JSON.stringify(s)
    expect(productionTargets(s)).toEqual({ next: ms(200000n), firstPill: ms(580000n) })
    expect(JSON.stringify(s)).toBe(old)
    const off = await preview(s, '400000', '撤续炉')
    expect(productionTargets(off)).toEqual({ next: ms(600000n), firstPill: null })
    const delayed = await preview(off, '400001', '许续炉')
    const revoked = await preview(delayed, '400002', '撤续炉')
    expect(productionTargets(revoked)).toEqual({ next: ms(580001n), firstPill: ms(580001n) })
    expect(productionTargets(await preview(revoked, '580001'))).toEqual({ next: ms(600000n), firstPill: null })
  })
  it('走过每一个临界前后，逐段编码恢复，炉料不能取用', async () => {
    let s = await start()
    for (const [at, herbs, inProcess, pills, remaining] of expected) {
      s = await preview(s, at)
      const value = readProduction(s)
      expect([value.at.value, value.herbs, value.inProcess, value.pills, value.remaining?.value ?? null])
        .toEqual([at, herbs, inProcess, pills, remaining])
      if (at === '490000') {
        const { book, firings } = value.state.journal
        expect(value.state.pending).toMatchObject([{ action: '聚气丹入库', at: ms(580000n) }])
        expect(inspect(book, firings[0].batch, 'person:山居主人')).toMatchObject({
          free: { value: '0' }, dispose: false, lot: { placement: { kind: 'in-process' } },
        })
      }
    }
  })
  it('400→490 只落真实的安静工时；重读再到 580 与直达同账、同余数、同归属', async () => {
    const open = await preview(await start(), '400000')
    const quiet = await preview(open, '490000')
    const progress = readProduction(quiet)
    expect(quiet.world.receipts.at(-1)!.result).toMatchObject({
      status: 'accepted', changes: [], facts: [{ kind: 'checkpoint', action: '记时', stage: 6, at: ms(490000n) }],
    })
    expect(quiet.world.assets).toEqual(open.world.assets)
    expect(progress.state.journal).toEqual(readProduction(open).state.journal)
    expect(progress.state.attention.effective).toEqual(ms(490000n))
    expect(quiet.world.cursor.carries[0].remainder).toMatchObject({ numerator: '270000', denominator: '600000' })
    expect(progress).toMatchObject({ inProcess: '2', remaining: ms(90000n), pills: '0' })
    const noop = await production.plan(quiet, order(quiet, '推进', ms(490000n)))
    expect(noop.proposal.result).toMatchObject({ status: 'rejected', facts: [], changes: [] })
    expect(noop.touched).toEqual([])

    const direct = await preview(open, '580000')
    const restored = await preview(quiet, '580000')
    expect(restored.world.cursor).toEqual(direct.world.cursor)
    expect(restored.world.assets).toEqual(direct.world.assets)
    const a = readProduction(direct), b = readProduction(restored)
    expect(b.state.journal.book).toEqual(a.state.journal.book)
    expect(b.balance).toEqual(a.balance)
    expect(b).toMatchObject({ herbs: '0', inProcess: '0', remaining: null, pills: '1' })
    const { book, firings } = b.state.journal
    expect(inspect(book, firings[0].product, 'person:山居主人')).toMatchObject({
      owner: true, holder: true, dispose: true, free: { value: '1' }, lot: { site: '山居药库' },
    })
    expect(reconcile(book, { kind: 'sole', owner: 'person:山居主人' })).toEqual(b.balance)
  })
  it('同一命令每 100 毫秒细分并在半炉时序列化，全部 G03 草稿与 G04 账等于整段', { timeout: 30_000 }, async () => {
    const s = await start()
    const { state } = readProduction(s)
    const command = order(s, '推进', ms(980000n))
    const handler = garden(command)
    const seed = begin<Garden>({
      anchor: s.world, command, attention: state.attention, state, events: eventsFor(command, state.pending),
    })
    const whole = advance(seed, command.input.at, handler)
    if (whole.kind !== 'ready') throw Error('whole paused')
    let draft = seed
    for (let at = 100n; at <= 980000n; at += 100n) {
      const sliced = advance(draft, ms(at), handler)
      if (sliced.kind !== 'ready') throw Error('slice paused')
      draft = at === 490000n ? JSON.parse(JSON.stringify(sliced.draft)) : sliced.draft
    }
    expect(draft).toEqual(whole.draft)
  })
  it('合段和非整秒切段的 G04 权益、工时、炉次、业务事实一致', async () => {
    const whole = await preview(await start(), '980000')
    let split = await start()
    for (const at of ['100001', '300021', '490000', '580000', '980000']) split = await preview(split, at)
    const read = (s: Snapshot) => {
      const { state } = readProduction(s)
      const facts = s.world.receipts.flatMap(r => r.result.facts).filter(f => f.kind !== 'checkpoint')
        .map(({ event, stage, at, sequence, subject, cause, action }) => ({ event, stage, at, sequence, subject, cause, action }))
      return { ...state, journal: { ...state.journal, links: undefined }, cursor: s.world.cursor, facts }
    }
    expect(read(split)).toEqual(read(whole))
  })
  it('保留逐株双亲、G04 投料与成品来源、G02 主回执链', async () => {
    const s = await preview(await start(), '980000')
    const { state, balance } = readProduction(s)
    const { book, firings, links } = state.journal
    expect(balance.conversions).toHaveLength(2)
    expect(auditHistory(book.world, book.history).ok).toBe(true)
    expect(book.world.assets).toEqual(s.world.assets)
    expect(new Set(firings.flatMap(f => f.parents)).size).toBe(4)
    expect(firings[0].parents).toEqual(['batch:青灵草-1', 'batch:青灵草-2'])
    expect(provenance(book, firings[0].product).chain.map(h => h.fact.action)).toEqual(['receive', 'feed', 'finish', 'finish'])
    expect(links.map(x => x.movement)).toEqual(book.history.map(h => h.request.operation))
    for (const link of links) {
      expect(s.world.receipts.find(r => r.command.operation === link.transaction)?.result.facts.some(f => f.event === link.trigger)).toBe(true)
    }
  })
  it('同刻撤令保留两株；过线才撤不拆已开原炉', async () => {
    const s = await start()
    const early = await preview(s, '400000', '撤续炉')
    expect(readProduction(early)).toMatchObject({ herbs: '2', inProcess: '0', pills: '0' })
    const late = await preview(await preview(s, '400000'), '400001', '撤续炉')
    expect(readProduction(late)).toMatchObject({ herbs: '0', inProcess: '2', remaining: ms(179999n) })
    expect(readProduction(await preview(late, '980000'))).toMatchObject({ herbs: '2', pills: '1' })
    const again = await preview(early, '401000', '许续炉')
    expect(readProduction(again)).toMatchObject({ herbs: '0', inProcess: '2', remaining: ms(180000n) })
  })
  it('不足两株时恢复续炉不透支；第二株交付后才能同时扣入', async () => {
    const off = await preview(await start(), '1', '撤续炉')
    const waiting = await preview(off, '399999', '许续炉')
    const { state, herbs, inProcess } = readProduction(waiting)
    expect([herbs, inProcess, state.journal.firings.length]).toEqual(['1', '0', 0])
    expect(state.journal.book.history.map(m => m.request.action.kind)).toEqual(['receive'])
    const ready = await preview(waiting, '400000')
    expect(readProduction(ready)).toMatchObject({ herbs: '0', inProcess: '2', remaining: ms(180000n) })
    const facts = ready.world.receipts.at(-1)!.result.facts
    expect(facts.filter(f => f.kind === 'control').map(f => [f.stage, f.action]))
      .toEqual([[1, '采青灵草'], [5, '按方开炉']])
  })
  it('两次点击按所见版本竞争，原操作重取首丹回执，另号过期不能再发', async () => {
    const before = await preview(await start(), '490000')
    const first = order(before, '推进', ms(580000n))
    const second = order(before, '推进', ms(580000n), 'op:第二次点击')
    expect(classify(before.world, second, production.authorize(before, second))).toEqual({ kind: 'ready' })
    const done = await preview(before, '580000')
    expect(classify(done.world, first, true)).toEqual({ kind: 'replay', prior: done.world.receipts.at(-1), changes: [] })
    expect(classify(done.world, second, true)).toEqual({ kind: 'rejected', reason: 'stale', changes: [] })
    expect(classify(done.world, order(before, '推进', ms(580001n), first.operation), true))
      .toEqual({ kind: 'rejected', reason: 'conflict', changes: [] })
    expect(readProduction(done).balance.conversions).toHaveLength(1)
  })
  it('拒绝未授权、未安排、倒退及同一时刻的新请求；原号重放只给旧回执', async () => {
    const fresh = initial()
    const no = await production.plan(fresh, order(fresh, '推进', ms(1000n)))
    expect(no.proposal.result).toMatchObject({ status: 'rejected', reason: 'not-arranged', changes: [] })
    const s = await preview(await start(), '580000')
    const accepted = s.world.receipts.at(-1)!.command
    expect(classify(s.world, accepted, true)).toMatchObject({ kind: 'replay', changes: [] })
    for (const t of ['579999', '580000']) {
      const command = order(s, '推进', ms(t))
      const denied: Command = { ...command, actor: 'person:访客' }
      expect(production.authorize(s, denied)).toBe(false)
      expect((await production.plan(s, command)).proposal.result).toMatchObject({
        status: 'rejected', reason: 'already-settled', facts: [], changes: [],
      })
    }
  })
  it('故意丢弃在制、伪造双亲或虚增草数均不能通过恢复校验', async () => {
    const s = await preview(await start(), '490000')
    const { state } = readProduction(s)
    for (const corrupt of [
      { ...state, pending: [] }, { ...state, harvested: '3' },
      { ...state, journal: { ...state.journal, firings: [{ ...state.journal.firings[0], parents: ['batch:青灵草-1'] }] } },
    ]) {
      expect(() => production.validate({ ...s, domain: JSON.parse(JSON.stringify(corrupt)) })).toThrow('G07:invalid-sidecar')
    }
  })
})
