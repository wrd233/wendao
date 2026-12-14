import { describe, expect, it } from 'vitest'
import { micros, pieces } from '../contracts'
import { inspect, planOrder, propose, provenance, quoteSale, reconcile, type Book } from './index'
import {
  allowed, carrier, empty, field, grass, home, me, mine, pill, qing, recipe, request, scope, step, store, target,
} from './fixtures'
import { grassCases } from './vectors'

const stock = store(empty(), field, 300n)
const consent = step(stock, '许托卖', field, null, { kind: 'consign', floor: pieces(100n) })
const stove = step(consent, '备炉', field, 80n, { kind: 'reserve', use: 'feed', demand: '丹炉' })
const a = step(stove, '备交草', field, 50n, { kind: 'reserve', use: 'ship', demand: '草约' })
const b = step(a, '改交丹', field, 50n, { kind: 'release', lock: 'op:备交草' })
const feed = (book: Book) => step(book, '投料', field, 80n, { kind: 'feed', demand: '丹炉',
  lock: 'op:备炉', recipe: recipe(80n), site: '炉房', split: target(book, 'batch:炉中') })
const c = feed(b)
const loading = feed(a)
const d = step(loading, '装船', field, 50n, {
  kind: 'ship', demand: '草约', lock: 'op:备交草', carrier, route: '顺流', destination: '松台',
  to: qing, terms: '验收到货易主；中止则原库退回', split: target(loading, 'batch:船货'),
})
const recall = step(d, '撤运', 'batch:船货', 50n, { kind: 'recall' })
const back = step(recall, '实退', 'batch:船货', 50n, { kind: 'back' }, carrier)
const gift = step(c, '亲赠', field, 150n, { kind: 'gift', to: qing, site: '松台', split: target(c, 'batch:赠草') })
const release = step(a, '撤炉', field, 80n, { kind: 'release', lock: 'op:备炉' })
const withdraw = step(release, '撤托卖', field, null, { kind: 'withdraw' })

describe('C2 · 三百株草，每个分岔都执行真实操作', () => {
  const branches = { 甲: a, 乙: b, 丙: c, 丁: d, 戊归途: recall, 戊退回: back, 己: gift, 庚: release, 撤托卖: withdraw }
  for (const name of Object.keys(grassCases) as (keyof typeof grassCases)[]) {
    it(name + ' verifies stock, hard reservation, processing, transit and sale cap', () => {
      const book = branches[name]
      const sale = quoteSale(book, scope)
      const report = reconcile(book, mine)
      if (!report.ok) throw new Error(JSON.stringify(report))
      const closing = report.rows[0].closing
      expect([sale.stock.value, sale.hard.value, closing.inProcess.value, closing.inTransit.value, sale.sellable.value])
        .toEqual(grassCases[name])
      expect(closing.stock).toEqual(sale.stock)
    })
  }

  it('ties the replacement pill order to the existing furnace need rather than locking 80 twice', () => {
    const formula = recipe(80n)
    const need = planOrder(b, { owner: me, site: home, material: pill }, pieces(3n), pieces(3n))
    expect(need.batches).toEqual(pieces(1n))
    const batch = [{ demand: '丹炉', quantity: formula.input.quantity }]
    expect(quoteSale(b, scope, batch)).toMatchObject({ protected: pieces(80n), sellable: pieces(120n) })
    expect(quoteSale(c, scope, batch)).toMatchObject({ protected: pieces(0n), sellable: pieces(120n) })
    const finished = step(c, '成丹', 'batch:炉中', 80n,
      { kind: 'finish', product: target(c, 'batch:交丹'), site: home })
    const dedicated = step(finished, '备交成丹', 'batch:交丹', 3n, { kind: 'reserve', demand: '丹约', use: 'ship' })
    expect(inspect(dedicated, 'batch:交丹', me).free).toEqual(pieces(0n))
    expect(quoteSale(dedicated, scope, batch).sellable).toEqual(pieces(120n))
  })

  it('allows a personal gift beneath the automatic floor; never reallocates the invested 80', () => {
    expect(quoteSale(gift, scope)).toMatchObject({ stock: pieces(70n), floor: pieces(100n), sellable: pieces(0n) })
    expect(inspect(gift, 'batch:赠草', qing)).toMatchObject({ owner: true, free: pieces(150n) })
    const req = request(gift, '再赠炉料', 'batch:炉中', pieces(80n), { kind: 'gift', to: qing, site: home })
    expect(propose(gift, req, allowed)).toMatchObject({ kind: 'rejected', reason: 'not-in-stock', facts: [] })
    expect(inspect(gift, 'batch:炉中', me)).toMatchObject({ free: pieces(0n), owner: true, dispose: false })
    expect(quoteSale(stock, scope).sellable).toEqual(pieces(0n))
    expect(quoteSale(withdraw, scope).enabled).toBe(false)
  })

  it('does not reuse a lock, duplicate its demand or redirect it to another purpose', () => {
    const wrong = request(a, '错用', field, pieces(80n),
      { kind: 'consume', lock: 'op:备炉', demand: '丹炉' })
    const double = request(a, '再备炉', field, pieces(80n), { kind: 'reserve', demand: '丹炉', use: 'feed' })
    const spent = request(c, '撤已投', field, pieces(80n), { kind: 'release', lock: 'op:备炉' })
    const wrongSize = request(a, '少解', field, pieces(70n), { kind: 'release', lock: 'op:备炉' })
    expect(propose(a, wrong, allowed)).toMatchObject({ reason: 'wrong-purpose' })
    expect(propose(a, double, allowed)).toMatchObject({ reason: 'demand-already-reserved' })
    expect(propose(c, spent, allowed)).toMatchObject({ reason: 'lock-mismatch' })
    expect(propose(a, wrongSize, allowed)).toMatchObject({ reason: 'lock-mismatch' })
    expect(inspect(a, field, me)).toMatchObject({ free: pieces(170n), reserved: pieces(130n) })
    const valid = step(a, '吃掉一株', field, 1n, { kind: 'consume', demand: '试药' })
    expect(inspect(valid, field, me)).toMatchObject({ free: pieces(169n), reserved: pieces(130n) })
  })

  it('rejects an overbooking, a new spend of reserved grass, and reuse of an existing child ID', () => {
    for (const action of [
      { kind: 'reserve', demand: '他约', use: 'ship' },
      { kind: 'gift', to: qing, site: home, split: target(a, 'batch:他赠') },
      { kind: 'destroy' },
    ] as const) {
      const req = request(a, '抢占', field, pieces(171n), action)
      expect(propose(a, req, allowed)).toMatchObject({ reason: 'insufficient-free-stock', facts: [], changes: [] })
    }
    const duplicate = request(c, '改写子批', field, pieces(20n),
      { kind: 'gift', to: qing, site: home, split: target(c, 'batch:炉中') })
    expect(propose(c, duplicate, allowed)).toMatchObject({ reason: 'invalid-child-identity' })
  })

  it('tracks physical return rather than the recall request; never credits the same goods twice', () => {
    expect(inspect(recall, 'batch:船货', carrier)).toMatchObject({ holder: true, owner: false, free: pieces(0n),
      lot: { site: '顺流', placement: { home, destination: '松台', returning: true } } })
    const second = request(back, '重退', 'batch:船货', pieces(50n), { kind: 'back' }, carrier)
    expect(propose(back, second, allowed)).toMatchObject({ reason: 'wrong-route-state' })
    const original = back.history.at(-1)!.request
    expect(propose(back, original, allowed).kind).toBe('replay')
    expect(reconcile(back, mine, d.world.version)).toMatchObject({ ok: true, rows: [
      { opening: { stock: pieces(170n), inTransit: pieces(50n) }, flows: { returned: pieces(50n) },
        closing: { stock: pieces(220n), inTransit: pieces(0n) } },
    ] })
    const early = request(d, '未转回先入库', 'batch:船货', pieces(50n), { kind: 'back' }, carrier)
    expect(propose(d, early, allowed)).toMatchObject({ reason: 'wrong-route-state' })
  })

  it('on the other branch, delivery goes to its contracted recipient exactly once', () => {
    const done = step(d, '到货', 'batch:船货', 50n, { kind: 'arrive' }, carrier)
    expect(inspect(done, 'batch:船货', qing)).toMatchObject({
      owner: true, free: pieces(50n), lot: { site: '松台', root: field },
    })
    expect(quoteSale(done, scope).sellable.value).toBe('70')
    expect(reconcile(done, mine, d.world.version)).toMatchObject({ rows: [{ flows: { sent: pieces(50n) } }] })
    expect(provenance(done, 'batch:船货').chain.map(x => x.fact.event)).toEqual([
      'event:入库-batch:田收', 'event:备炉', 'event:备交草', 'event:投料', 'event:装船', 'event:batch:船货', 'event:到货',
    ])
    const late = request(done, '迟撤', 'batch:船货', pieces(50n), { kind: 'recall' })
    expect(propose(done, late, allowed).kind).toBe('rejected')
    const redirected = request(recall, '中止后仍交付', 'batch:船货', pieces(50n), { kind: 'arrive' }, carrier)
    expect(propose(recall, redirected, allowed)).toMatchObject({ reason: 'wrong-route-state' })
  })

  it('can withdraw by original consent while everything is on the boat, but only as its owner', () => {
    const away = step(consent, '全船', field, 300n, { kind: 'ship', demand: '举库', carrier,
      route: '外江', destination: '灯台', to: qing, terms: '实到方收' })
    const action = { kind: 'withdraw', consent: 'op:许托卖' } as const
    expect(propose(away, request(away, '他人撤许', field, null, action, qing), allowed))
      .toMatchObject({ reason: 'not-consigned' })
    const off = step(away, '在途撤托卖', field, null, action)
    const inbound = step(off, '转回', field, 300n, { kind: 'recall' })
    const restored = step(inbound, '抵库', field, 300n, { kind: 'back' }, carrier)
    expect(quoteSale(restored, scope)).toMatchObject({ enabled: false, stock: pieces(300n), sellable: pieces(0n) })
  })

  it('does not pool a different source, location, owner, nature, or measure', () => {
    const extra = store(consent, 'batch:另田', 200n)
    expect(quoteSale(extra, scope).stock.value).toBe('300')
    for (const other of [
      { ...scope, root: 'batch:另田' as const }, { ...scope, site: '远库' }, { ...scope, owner: qing },
      { ...scope, material: { ...grass, nature: '枯' } },
    ] as const) expect(quoteSale(extra, other)).toMatchObject({ enabled: false, sellable: pieces(0n) })
    expect(() => quoteSale(extra, { ...scope, material: { ...grass, unit: 'micro' } })).toThrow('unit-mismatch')
  })
})

describe('C2 · 明示需求而非排程', () => {
  const order = { owner: me, site: home, material: pill } as const
  const mineTwo = store(empty(), 'batch:丹', 2n, pill)
  const hisTwo = store(empty(), 'batch:丹', 2n, pill, qing)
  it('requires one vs two whole batches for five pills and a minimum yield of three', () => {
    expect(planOrder(mineTwo, order, pieces(5n), pieces(3n))).toEqual({
      free: pieces(2n), missing: pieces(3n), batches: pieces(1n),
    })
    expect(planOrder(hisTwo, order, pieces(5n), pieces(3n))).toEqual({
      free: pieces(0n), missing: pieces(5n), batches: pieces(2n),
    })
    const committed = step(mineTwo, '另约', 'batch:丹', 1n, { kind: 'reserve', use: 'ship', demand: '别约' })
    expect(planOrder(committed, order, pieces(5n), pieces(3n)).batches).toEqual(pieces(2n))
    expect(planOrder(mineTwo, order, pieces(5n), null).batches).toBeNull()
    expect(planOrder(mineTwo, order, pieces(2n), null).batches).toEqual(pieces(0n))
  })

  const reserve = step(consent, '首炉', field, 20n, { kind: 'reserve', use: 'feed', demand: '炉1' })
  const window = Array.from({ length: 12 }, (_, i) => ({ demand: '炉' + (i + 1), quantity: pieces(20n) }))
  it('does not count a reserved or started first batch twice in an explicit 12-start window', () => {
    expect(quoteSale(reserve, scope, window)).toMatchObject({
      stock: pieces(300n), hard: pieces(20n), windowOnly: pieces(220n), protected: pieces(240n),
    })
    const started = step(reserve, '开首炉', field, 20n, { kind: 'feed', site: '炉房', recipe: recipe(20n),
      demand: '炉1', lock: 'op:首炉', split: target(reserve, 'batch:首炉') })
    expect(quoteSale(started, scope, window)).toMatchObject({
      stock: pieces(280n), hard: pieces(0n), windowOnly: pieces(220n), protected: pieces(220n),
    })
    expect(quoteSale(started, scope, window.slice(1)).protected).toEqual(pieces(220n))
  })

  it('rejects a repeated or mismatched need instead of silently altering the safety stock', () => {
    expect(() => quoteSale(reserve, scope, [window[0], window[0]])).toThrow('duplicate-window-demand')
    expect(() => quoteSale(reserve, scope, [{ demand: '炉1', quantity: pieces(19n) }]))
      .toThrow('incompatible-window-demand')
    expect(() => quoteSale(a, scope, [{ demand: '草约', quantity: pieces(50n) }]))
      .toThrow('incompatible-window-demand')
    expect(() => quoteSale(reserve, scope, [{ demand: '炉1', quantity: micros(20n) }])).toThrow('unit-mismatch')
  })
})
