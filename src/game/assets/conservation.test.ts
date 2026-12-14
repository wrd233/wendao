import { describe, expect, it } from 'vitest'
import { micros, pieces, readWorld, version, type Amount, type Title } from '../contracts'
import { auditHistory, inspect, propose, provenance, reconcile, type Book, type Scope } from './index'
import {
  accept, allowed, blade, carrier, empty, field, grass, his, home, me, mine, pill, qing, recipe,
  request, step, stone, store, supply, sword, target,
} from './fixtures'
import { payment } from './vectors'

describe('按产权和全世界分别核对', () => {
  const start = store(empty(), 'batch:石', 100n, stone)
  const paid = step(start, '付费', 'batch:石', 90n, { kind: 'pay', to: qing, site: '阵房',
    split: target(start, 'batch:收款') })
  const burned = step(paid, '燃阵', 'batch:收款', 30n, { kind: 'consume', demand: '授阵' }, qing)
  const self = step(start, '自燃', 'batch:石', 30n, { kind: 'consume', demand: '自用' })

  function account(b: Book, scope: Scope) {
    const result = reconcile(b, scope, start.world.version)
    if (!result.ok) throw new Error(JSON.stringify(result))
    expect(result.rows).toHaveLength(1)
    const { opening, closing, flows } = result.rows[0]
    return [opening.stock, flows.sent, flows.received, flows.consumed, closing.stock].map(n => n.value)
  }
  it('pays 90, burns 30 at recipient; only 30 leaves the world', () => {
    expect(account(burned, mine)).toEqual(payment.payer)
    expect(account(burned, his)).toEqual(payment.recipient)
    expect(account(burned, 'world')).toEqual(payment.world)
  })
  it('does not book self-use as income or allow a fictitious self-payment', () => {
    expect(account(self, mine)).toEqual(payment.self)
    const fake = request(start, '自付', 'batch:石', pieces(100n), { kind: 'pay', to: me, site: home })
    expect(propose(start, fake, allowed)).toMatchObject({ reason: 'already-owner' })
    expect(reconcile(start, mine, version(2n))).toMatchObject({ code: 'invalid', field: 'invalid-opening-version' })
  })

  it('counts reserved stones only once; reconciles both consumption and destruction', () => {
    const held = step(start, '留石', 'batch:石', 25n, { kind: 'reserve', demand: '练阵', use: 'consume' })
    const spent = step(held, '取石', 'batch:石', 25n, { kind: 'consume', demand: '练阵', lock: 'op:留石' })
    const broken = step(spent, '毁损', 'batch:石', 10n, { kind: 'destroy' })
    expect(reconcile(held)).toMatchObject({ rows: [{ closing: { stock: pieces(100n) },
      flows: { created: pieces(100n), stockOut: pieces(0n) } }] })
    expect(reconcile(broken)).toMatchObject({ rows: [{ closing: { stock: pieces(65n) },
      flows: { stockIn: pieces(100n), stockOut: pieces(35n), consumed: pieces(25n), destroyed: pieces(10n) } }] })
  })

  it('exhausts 54 small stock / hard lock / gift boundary cases against integer arithmetic', () => {
    let accepted = 0
    let refused = 0
    for (let total = 1n; total <= 4n; total++) {
      const stock = store(empty(), field, total)
      for (let locked = 0n; locked <= total; locked++) {
        const before = locked ? step(stock, '另留', field, locked,
          { kind: 'reserve', demand: '已约', use: 'ship' }) : stock
        const frozen = JSON.stringify(before)
        for (let n = 1n; n <= total + 1n; n++) {
          const req = request(before, '边界赠', field, pieces(n), { kind: 'gift', to: qing, site: '松台',
            ...(n < total && { split: target(before, 'batch:礼') }) })
          const answer = propose(before, req, allowed)
          expect(JSON.stringify(before)).toBe(frozen)
          if (n > total - locked) {
            expect(answer).toMatchObject({ kind: 'rejected', changes: [], facts: [] })
            refused++
          } else {
            if (answer.kind !== 'proposed') throw new Error('unexpected refusal')
            const { preview } = answer
            expect(reconcile(preview)).toMatchObject({ ok: true, rows: [{ closing: { stock: pieces(total) } }] })
            expect(reconcile(preview, mine)).toMatchObject({ rows: [{ closing: { stock: pieces(total - n) } }] })
            expect(reconcile(preview, his)).toMatchObject({ rows: [{ closing: { stock: pieces(n) } }] })
            if (locked) expect(inspect(preview, field, me).reserved).toEqual(pieces(locked))
            accepted++
          }
        }
      }
    }
    expect([accepted, refused]).toEqual([20, 34])
  })

  it('names the corrupted transfer leg, its event, destination and amount', () => {
    const tamper = (field: 'site' | 'quantity'): Book => ({ ...burned, history: burned.history.map(m =>
      m.request.operation !== 'op:付费' ? m : { ...m, legs: m.legs.map((leg, i) => i === 0 ? leg :
        field === 'site' ? { ...leg, after: { ...leg.after!, site: '假仓' } } : { ...leg, quantity: pieces(89n) }) }) })
    const common = { ok: false, code: 'conflict', subject: 'batch:收款', event: 'event:batch:收款', operation: 'op:付费' }
    expect(reconcile(tamper('site'))).toEqual({ ...common, field: 'legs.1.after.site', expected: '阵房', actual: '假仓' })
    expect(reconcile(tamper('quantity'))).toEqual({ ...common, field: 'legs.1.quantity.value', expected: '90', actual: '89' })
    const badFact = readWorld({ ...burned.world, receipts: burned.world.receipts.map(r => ({
      ...r, result: { ...r.result, facts: r.result.facts.map(f =>
        f.event === 'event:batch:收款' ? { ...f, where: '假仓' } : f) },
    })) })
    expect(reconcile({ ...burned, world: badFact })).toEqual({
      ...common, field: 'facts.1.where', expected: '阵房', actual: '假仓',
    })
    const altered = readWorld({ ...burned.world, assets: burned.world.assets.map(a =>
      a.subject === 'batch:收款' ? { ...a, quantity: pieces(59n) } : a) })
    expect(reconcile({ ...burned, world: altered })).toMatchObject({ code: 'conflict', field: 'quantity.value',
      subject: 'batch:收款', event: 'event:燃阵', expected: '60', actual: '59' })
  })
})

describe('配方逐物复算与批次来源', () => {
  const raw = store(empty(), field, 100n)
  const work = step(raw, '入炉', field, 20n, { kind: 'feed', site: '炉房', demand: '炼丹',
    recipe: recipe(20n), split: target(raw, 'batch:炉料') })
  const done = step(work, '成丹', 'batch:炉料', 20n, { kind: 'finish', product: target(work, 'batch:成丹'), site: home })

  it('does not recognize projected output, and accounts 20 grass and 3 pills separately on completion', () => {
    expect(inspect(work, 'batch:成丹', me).exists).toBe(false)
    expect(reconcile(work)).toMatchObject({ rows: [{ material: grass,
      closing: { stock: pieces(80n), inProcess: pieces(20n) }, flows: { consumed: pieces(0n) } }] })
    const ledger = reconcile(done, 'world', raw.world.version)
    if (!ledger.ok) throw new Error(JSON.stringify(ledger))
    expect(ledger.conversions).toEqual([{ event: 'event:成丹', recipe: recipe(20n) }])
    expect(ledger.rows).toHaveLength(2)
    expect(ledger.rows.find(r => r.material.name === grass.name)).toMatchObject({
      material: grass, opening: { stock: pieces(100n) }, closing: { stock: pieces(80n), inProcess: pieces(0n) },
      flows: { created: pieces(0n), consumed: pieces(20n), stockOut: pieces(20n) },
    })
    expect(ledger.rows.find(r => r.material.name === pill.name)).toMatchObject({
      material: pill, closing: { stock: pieces(3n) }, flows: { stockIn: pieces(3n), created: pieces(3n) },
    })
    expect(provenance(done, 'batch:成丹').chain.map(x => x.fact.event)).toEqual([
      'event:入库-batch:田收', 'event:入炉', 'event:batch:炉料', 'event:成丹', 'event:batch:成丹',
    ])
    expect(inspect(done, 'batch:炉料', me).exists).toBe(false)
  })

  it('rejects an incompatible ingredient, a partial finish, or a second output from the same material', () => {
    const bad = request(raw, '无料开炉', field, pieces(20n), { kind: 'feed', demand: '假方', site: home,
      recipe: recipe(21n), split: target(raw, 'batch:虚料') })
    expect(propose(raw, bad, allowed)).toMatchObject({ reason: 'recipe-input-mismatch' })
    const partial = request(work, '少料成丹', 'batch:炉料', pieces(19n),
      { kind: 'finish', site: home, product: target(work, 'batch:虚丹') })
    expect(propose(work, partial, allowed)).toMatchObject({ reason: 'whole-placement-required' })
    const doubled = request(done, '再成丹', 'batch:炉料', pieces(20n),
      { kind: 'finish', site: home, product: target(done, 'batch:重丹') })
    expect(propose(done, doubled, allowed)).toMatchObject({ reason: 'no-physical-asset' })
    const failed = step(work, '焦炉', 'batch:炉料', 20n, { kind: 'destroy' })
    expect(reconcile(failed)).toMatchObject({ conversions: [], rows: [{ flows: { destroyed: pieces(20n) } }] })
  })
})

describe('独一物、共有、来源、量纲与大整数', () => {
  const initial = empty()
  const single = store(initial, sword, 1n, blade)
  const shares = [
    { owner: me, numerator: '1', denominator: '3' }, { owner: qing, numerator: '2', denominator: '3' },
  ] as const
  const shared = { kind: 'shared', shares } as const
  it('rejects double title, double source, duplicate identity in G02, and resurrection after destruction', () => {
    const extra = supply(single, sword, pieces(1n), blade, his, qing, home, '另一来历')
    const duplicate = { ...extra.req, operation: 'op:重复' } as const
    expect(propose(single, duplicate, extra.proof)).toMatchObject({ reason: 'identity-already-issued' })
    const reused = supply(single, 'item:冒领', pieces(1n), blade, mine, me, home, '田册-' + sword)
    expect(propose(single, reused.req, reused.proof)).toMatchObject({ reason: 'source-already-used' })
    expect(() => readWorld({ ...single.world, assets: [...single.world.assets, ...single.world.assets] }))
      .toThrow('duplicate identity')
    const removed = step(single, '毁去', sword, 1n, { kind: 'destroy' })
    expect(provenance(removed, sword).chain.at(-1)?.leg.after).toBeNull()
    const revive = supply(removed, sword, pieces(1n), blade, mine, me, home, '假冒旧物')
    expect(propose(removed, { ...revive.req, operation: 'op:复生' }, revive.proof)).toMatchObject({
      reason: 'identity-already-issued',
    })
  })

  it('rejects a fractional or multi-piece unique item and an unnecessary split', () => {
    for (const quantity of [micros(1n), pieces(2n), pieces(0n)]) {
      const { req, proof } = supply(initial, sword, quantity, { ...blade, unit: quantity.unit })
      expect(propose(initial, req, proof).kind).toBe('rejected')
    }
    const split = request(single, '拆剑', sword, pieces(1n),
      { kind: 'gift', to: qing, site: home, split: target(single, 'batch:残件') })
    expect(propose(single, split, allowed)).toMatchObject({ reason: 'unneeded-split' })
  })

  it('requires all co-owners; exact rational title scopes work independent of order or reduction', () => {
    const { req, proof } = supply(initial, field, pieces(12n), grass, shared)
    const joint = accept(initial, req, { ...proof, coSigners: [qing] })
    expect(inspect(joint, field, me)).toMatchObject({ owner: true, dispose: false })
    const give = request(joint, '共有赠', field, pieces(12n), { kind: 'gift', to: carrier, site: home })
    expect(propose(joint, give, allowed)).toMatchObject({ reason: 'joint-consent-required' })
    const transferred = accept(joint, give, { ...allowed, coSigners: [qing] })
    expect(inspect(transferred, field, carrier).dispose).toBe(true)
    const equivalent: Title = { kind: 'shared', shares: [shares[1], { ...shares[0], numerator: '2', denominator: '6' }] }
    expect(reconcile(joint, equivalent)).toMatchObject({ rows: [{ closing: { stock: pieces(12n) } }] })
    expect(reconcile(transferred, shared)).toMatchObject({ rows: [{ flows: { sent: pieces(12n) } }] })
    expect(reconcile(joint, mine)).toEqual({ ok: true, rows: [], conversions: [] })
  })

  it.each([
    ['short', [shares[0], { ...shares[1], numerator: '1' }]],
    ['over', [shares[0], { ...shares[1], numerator: '3' }]],
    ['zero', [shares[0], { ...shares[1], denominator: '0' }]],
    ['duplicate', [shares[0], { ...shares[1], owner: me }]],
    ['one part short above 2^53', [
      { ...shares[0], numerator: '9007199254740992', denominator: '9007199254740994' },
      { ...shares[1], numerator: '1', denominator: '9007199254740994' },
    ]],
  ] as const)('rejects invalid shares: %s', (_, fractions) => {
    const { req, proof } = supply(initial, field, pieces(1n), grass, { kind: 'shared', shares: fractions })
    expect(propose(initial, req, { ...proof, coSigners: [qing] })).toMatchObject({
      kind: 'rejected', changes: [], facts: [],
    })
  })

  it('rejects mixing piece/micro within an operation or under the same material and grade', () => {
    const book = store(initial, field, 10n)
    const wrong = request(book, '异量纲', field, micros(1n), { kind: 'destroy' })
    expect(propose(book, wrong, allowed)).toMatchObject({ reason: 'unit-mismatch' })
    const other = supply(book, 'batch:同品', micros(1n), { ...grass, unit: 'micro' })
    expect(propose(book, other.req, other.proof)).toMatchObject({ reason: 'unit-mismatch' })
    expect(propose(book, request(book, '负量', field, { unit: 'piece', value: '-1' }, { kind: 'destroy' }), allowed))
      .toMatchObject({ kind: 'rejected' })
  })

  it('keeps exact decimal strings beyond 2^53 while refusing JS numbers, floating point and noncanonical text', () => {
    const dust = { name: '灵尘', nature: '细', unit: 'micro' } as const
    const { req, proof } = supply(initial, field, micros('9007199254740995'), dust)
    const full = accept(initial, req, proof)
    const spend = request(full, '耗尘', field, micros(2n), { kind: 'consume', demand: '打磨' })
    const end = accept(full, spend)
    expect(reconcile(end)).toMatchObject({ rows: [{ closing: { stock: micros('9007199254740993') } }] })
    expect(auditHistory(end.world, end.history).ok).toBe(true)
    for (const n of [Number.MAX_SAFE_INTEGER + 1, 0.1, '01', '1.5', '1e9']) {
      const invalid = { ...spend, quantity: { unit: 'micro', value: n } as Amount }
      expect(propose(full, invalid, allowed)).toMatchObject({ kind: 'rejected', changes: [], facts: [] })
    }
  })
})
