import { describe, expect, it } from 'vitest'
import {
  decodeWorld, encodeWorld, ms, pieces, readProposal, readReceipt, readWorld, rightsOf, sameWorld,
  sequence, version,
} from '../contracts'
import { auditHistory, inspect, propose, provenance, rebuild, reconcile, type Book } from './index'
import {
  accept, allowed, blade, carrier, empty, field, grass, home, me, mine, position, qing, request, step,
  store, supply, sword, swordBooks, target,
} from './fixtures'
import { conflict03, swordPath } from './vectors'

describe('C2/C4 · 青锋的物权与原始凭据', () => {
  const { catalogue, stock, loan, returned, gift } = swordBooks()

  it('does not mint from a catalogue, from an altered supply, or from an unverified request', () => {
    expect(inspect(catalogue, sword, me)).toMatchObject({ known: true, exists: false, lot: null, free: null })
    expect(inspect(catalogue, sword, qing).known).toBe(false)
    const { req, proof } = supply(catalogue, sword, pieces(1n), blade)
    expect(propose(catalogue, req, allowed)).toMatchObject({ kind: 'rejected', reason: 'unverified-source' })
    expect(propose(catalogue, req, { ...proof, source: { ...proof.source, site: '另一库' } }))
      .toMatchObject({ kind: 'rejected', reason: 'unverified-source' })
    expect(propose(catalogue, request(catalogue, '臆赠', sword, pieces(1n),
      { kind: 'gift', to: qing, site: home }), allowed)).toMatchObject({ reason: 'no-physical-asset' })
  })

  it('distinguishes holding, ownership, use, disposal, location and return', () => {
    expect(inspect(stock, sword, me)).toMatchObject({ owner: true, holder: true, use: true, dispose: true })
    expect(inspect(loan, sword, qing)).toMatchObject({
      owner: false, holder: true, use: true, dispose: false, lot: { site: '清玄行囊' },
    })
    expect(inspect(loan, sword, me)).toMatchObject({ owner: true, holder: false, use: false, dispose: false })
    expect(inspect(returned, sword, me)).toMatchObject({ holder: true, dispose: true, lot: { site: home } })
    expect(inspect(gift, sword, me)).toMatchObject({ owner: false, dispose: false })
    expect(inspect(gift, sword, qing)).toMatchObject({ owner: true, holder: true, dispose: true })
    const ledger = reconcile(loan, mine)
    expect(ledger).toMatchObject({ ok: true, rows: [{ closing: { stock: pieces(0n), otherHeld: pieces(1n) } }] })
    expect(reconcile(returned, mine, loan.world.version))
      .toMatchObject({ rows: [{ flows: { returned: pieces(1n), created: pieces(0n) } }] })
  })

  it.each([
    ['借持人转赠', loan, qing, 'not-owner'], ['出借人隔空转赠', loan, me, 'not-in-stock'],
    ['旧主再次转赠', gift, me, 'not-owner'],
  ] as const)('%s is rejected without facts', (name, book, actor, reason) => {
    const old = JSON.stringify(book)
    const attempt = request(book, name, sword, pieces(1n), { kind: 'gift', to: carrier, site: '船' }, actor)
    expect(propose(book, attempt, allowed)).toMatchObject({ kind: 'rejected', reason, facts: [], changes: [] })
    expect(JSON.stringify(book)).toBe(old)
  })

  it('preserves the physical chain apart from the catalogue', () => {
    const { knowledge, chain } = provenance(gift, sword)
    expect(knowledge.map(f => f.event)).toEqual(['event:图录'])
    expect(chain.map(({ fact, leg }) => [fact.event, fact.cause,
      leg.after?.asset.title.kind === 'sole' && leg.after.asset.title.owner, leg.after?.asset.holder]))
      .toEqual(swordPath)
    expect(chain.at(-1)?.leg.before?.asset.title).toEqual(mine)
    expect(chain.at(-1)?.movement.request.reason).toBe('本人确认：赠剑')
  })

  it('round-trips the complete chain through G02; reconstructs without trusting its final assets', () => {
    const world = decodeWorld(encodeWorld(gift.world))
    const { assets, ...log } = world
    const history = JSON.parse(JSON.stringify(gift.history))
    const result = rebuild(log, history)
    if (!result.ok) throw new Error(JSON.stringify(result))
    expect(sameWorld(world, result.world)).toBe(true)
    for (const person of [me, qing] as const) {
      expect(rightsOf(result.world.assets, sword, person)).toEqual(rightsOf(assets, sword, person))
    }
    expect(auditHistory(world, history)).toEqual({ ok: true, subjects: 1 })
  })

  it('03: G02 admits the owner-only edit, G04 locates the subject, field and last transfer', () => {
    const bad = readWorld({ ...gift.world, assets: [{ ...gift.world.assets[0], title: mine }] })
    expect(bad.receipts).toEqual(gift.world.receipts)
    expect(bad.assets[0].title).toEqual(mine)
    expect(auditHistory(bad, gift.history)).toEqual(conflict03)
    expect(auditHistory(bad)).toEqual(conflict03)
    expect(reconcile({ world: bad, history: gift.history })).toEqual(conflict03)
    const legitimate = step(gift, '回赠', sword, 1n, { kind: 'gift', to: me, site: home }, qing)
    expect(auditHistory(legitimate.world, legitimate.history)).toEqual({ ok: true, subjects: 1 })
    expect(inspect(legitimate, sword, me).dispose).toBe(true)
  })

  it('does not infer title from rewritten narrative, nor claim proof without structured history', () => {
    const rewritten = readWorld({ ...gift.world, receipts: gift.world.receipts.map(r => ({
      ...r, result: { ...r.result, facts: r.result.facts.map(f => ({ ...f, effect: '此剑一直归原主' })) },
    })) })
    expect(auditHistory(rewritten, gift.history).ok).toBe(true)
    expect(auditHistory(rewritten)).toMatchObject({ code: 'insufficient-evidence' })
    expect(auditHistory(rewritten, gift.history.slice(0, -1)))
      .toMatchObject({ code: 'insufficient-evidence', event: 'event:赠剑' })
    const legacy = readWorld({ ...rewritten, receipts: rewritten.receipts.map(r => ({
      ...r, result: { ...r.result, changes: [] },
    })) })
    expect(auditHistory(legacy)).toMatchObject({ code: 'insufficient-evidence' })
    expect(auditHistory(legacy, gift.history)).toMatchObject({ code: 'conflict', field: 'changes.0' })
  })

  it('checks a changed fact link and a forged latest holder even with a valid G02 shape', () => {
    const wrong = readWorld({ ...gift.world, receipts: gift.world.receipts.map(r => ({
      ...r, result: { ...r.result, facts: r.result.facts.map(f =>
        f.event === 'event:赠剑' ? { ...f, cause: 'event:入库' } : f) },
    })) })
    expect(auditHistory(wrong, gift.history)).toMatchObject({ field: 'facts.0.cause',
      expected: 'event:归还', actual: 'event:入库', operation: 'op:赠剑' })
    const holder = readWorld({ ...gift.world, assets: [{ ...gift.world.assets[0], holder: me }] })
    expect(auditHistory(holder, gift.history)).toMatchObject({ field: 'holder', subject: sword, event: 'event:赠剑' })
  })
})

describe('G05 admission and C1 event boundaries', () => {
  const book = store(empty(), field, 30n)
  const order = request(book, '配料', field, pieces(10n), { kind: 'reserve', demand: '首炉', use: 'feed' })
  const after = accept(book, order)

  it('offers a pure, readable G02 proposal, not a committed write', () => {
    const before = JSON.stringify(book)
    const answer = propose(book, order, allowed)
    if (answer.kind !== 'proposed') throw new Error(answer.kind)
    expect(readProposal(answer.proposal)).toMatchObject({ kind: 'proposal', result: {
      status: 'accepted', before: version(1n), after: version(2n), facts: [{ event: 'event:配料' }],
    } })
    expect(answer.movement.legs[0]).toMatchObject({ before: { locks: [] }, after: { locks: [
      { operation: order.operation, demand: '首炉' },
    ] } })
    expect(answer.preview).toEqual(after)
    expect(JSON.stringify(book)).toBe(before)
  })

  it('classifies wrong-world, replay, conflict, stale, forbidden in G02 order', () => {
    const denied = { permitted: false }
    expect(propose(after, { ...order, world: 'world:另世' }, denied)).toMatchObject({ reason: 'wrong-world' })
    expect(propose(after, order, denied)).toEqual({
      kind: 'replay', prior: after.world.receipts[1], facts: [], changes: [],
    })
    expect(propose(after, { ...order, action: { kind: 'reserve', demand: '另炉', use: 'feed' } }, denied))
      .toMatchObject({ reason: 'conflict' })
    expect(propose(after, { ...order, operation: 'op:争用' }, denied)).toMatchObject({ reason: 'stale' })
    expect(propose(book, order, denied)).toMatchObject({ reason: 'forbidden' })
  })

  it('binds destinations, side effects and split IDs to the operation number', () => {
    const original = request(book, '赠', field, pieces(5n),
      { kind: 'gift', to: qing, site: '松台', split: target(book, 'batch:给清玄') })
    const sent = accept(book, original)
    for (const replacement of [
      { kind: 'gift', site: '松台', to: carrier, split: target(book, 'batch:给清玄') },
      { kind: 'gift', site: '松台', to: qing, split: target(book, 'batch:别号') },
    ] as const) {
      expect(propose(sent, { ...original, action: replacement }, allowed)).toMatchObject({ reason: 'conflict' })
    }
    const reordered = { ...original, action: { site: '松台', split: target(book, 'batch:给清玄'),
      to: qing, kind: 'gift' } } as const
    expect(propose(sent, reordered, allowed).kind).toBe('replay')
  })

  it('replays an explicit rejected receipt without facts, even after authority changes', () => {
    const no = propose(book, order, { permitted: false })
    if (no.kind !== 'rejected' || !no.proposal) throw new Error(no.kind)
    const prior = readReceipt({ ...no.proposal, kind: 'receipt' })
    const kept: Book = { ...book, world: readWorld({ ...book.world, receipts: [...book.world.receipts, prior] }) }
    expect(propose(kept, order, allowed)).toEqual({ kind: 'replay', prior, changes: [], facts: [] })
    expect(kept.world.version).toEqual(book.world.version)
    expect(auditHistory(kept.world, kept.history).ok).toBe(true)
  })

  it('requires an independent delegate principal and rejects an automatic manual gift', () => {
    const delegated = { ...order, actor: qing, authority: { kind: 'delegated', basis: '已核委托' } } as const
    expect(propose(book, delegated, allowed).kind).toBe('rejected')
    expect(propose(book, delegated, { ...allowed, principal: me }).kind).toBe('proposed')
    const transfer = request(book, '暗赠', field, pieces(30n), { kind: 'gift', to: qing, site: home })
    expect(propose(book, { ...transfer, authority: { kind: 'natural', basis: '自然' } }, allowed))
      .toMatchObject({ reason: 'natural-not-permitted' })
  })

  it('honors supplied same-time sequence and phases; cannot reuse IDs, reorder, or use a checkpoint', () => {
    const sameTime = { ...order, position: { ...order.position, at: ms(1n), sequence: sequence(1n) } }
    expect(propose(book, sameTime, allowed).kind).toBe('proposed')
    for (const point of [
      { ...sameTime.position, stage: 1 as const }, { ...sameTime.position, sequence: sequence(0n) },
      { ...sameTime.position, stage: 6 as const }, { ...position(book, '新'), event: 'event:入库-batch:田收' as const },
    ]) expect(propose(book, { ...order, position: point }, allowed).kind).toBe('rejected')
    const split = { subject: 'batch:他人', position: { ...position(book, '另处', true), at: ms(3n) } } as const
    const transfer = request(book, '跨刻', field, pieces(1n), { kind: 'gift', site: home, to: qing, split })
    expect(propose(book, transfer, allowed)).toMatchObject({ reason: 'different-event-boundary' })
  })

  it('binds prior facts to their own rules and permits only neutral foreign records without evidence', () => {
    const point = { ...position(book, '异域界标'), stage: 6 as const }
    const source = 'op:异域界标'
    const checkpoint = readReceipt({
      kind: 'receipt',
      command: { ...book.world.receipts[0].command, operation: source, seen: book.world.version,
        input: { subject: field, action: '另域落档', at: point.at, quantity: null } },
      result: { status: 'accepted', source, before: book.world.version, after: version(2n), stop: null,
        changes: [], facts: [{ ...book.world.receipts[0].result.facts[0], ...point,
          kind: 'checkpoint', source, rules: 'rule:下一版', cause: null }] },
    })
    const mixed = readWorld({ ...book.world, version: version(2n), receipts: [...book.world.receipts, checkpoint],
      cursor: { ...book.world.cursor, completed: point, rules: 'rule:下一版' } })
    expect(auditHistory(mixed, book.history).ok).toBe(true)
    const continued = step({ world: mixed, history: book.history }, '换版后', field, 1n, { kind: 'destroy' })
    expect(auditHistory(continued.world, continued.history).ok).toBe(true)
    const foreign = readWorld({ ...mixed, receipts: [...book.world.receipts,
      { ...checkpoint, result: { ...checkpoint.result, facts: [{ ...checkpoint.result.facts[0], kind: 'asset' }] } },
    ] })
    expect(auditHistory(foreign, book.history)).toMatchObject({
      code: 'insufficient-evidence', operation: source, event: point.event,
    })
  })

  it('does not accept an unaudited snapshot as an opening balance', () => {
    const prior = { world: book.world, history: [] }
    expect(propose(prior, order, allowed)).toMatchObject({ kind: 'rejected', reason: 'insufficient-evidence:history' })
    const supplyOnly = store(empty(), field, 30n, grass)
    expect(inspect(supplyOnly, field, me).free).toEqual(pieces(30n))
  })
})
