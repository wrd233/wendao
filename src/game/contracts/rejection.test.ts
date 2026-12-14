import { describe, expect, it } from 'vitest'
import {
  ContractError, decodeWorld, ms, pieces, readCommand, readReceipt, readWorld, version,
} from './index'
import { claim, claimed, fieldRecords, me, qing, swords } from './vectors'

function fails(run: () => unknown, path: string, reason: string) {
  try {
    run()
  } catch (error) {
    expect(error).toBeInstanceOf(ContractError)
    expect(error).toMatchObject({ path, reason: expect.stringContaining(reason) })
    return
  }
  throw new Error('Negative control did not reject ' + path)
}

describe('malformed unknown input fails at the offending path', () => {
  const base = swords.owner
  const item = base.assets[0]
  const entry = base.receipts[1]
  const damaged = (overrides: object) => readWorld({ ...base, ...overrides })
  const alteredItem = (overrides: object) => damaged({ assets: [{ ...item, ...overrides }] })

  it('rejects unknown envelope versions, foreign identity kinds and malformed JSON', () => {
    fails(() => decodeWorld('{'), '$', 'invalid JSON')
    fails(() => damaged({ schema: 2 }), '$.schema', 'expected 1')
    fails(() => damaged({ world: 'person:主人' }), '$.world', 'world:')
    fails(() => damaged({ version: version(9n) }), '$.version', 'not the last')
    fails(() => readCommand({ ...claim, operation: 'event:冒充' }), '$.operation', 'op:')
    fails(() => readCommand({ ...claim, extra: true }), '$.extra', 'unexpected field')
  })

  it.each(['0.5', '01', '-1', '1e6', ' 2', '', 1, 0.1, 9007199254740992, 2n, null])(
    'rejects non-canonical quantity %s', value => {
      fails(() => alteredItem({ quantity: { unit: 'piece', value } }), '$.assets[0].quantity.value', 'decimal')
    },
  )

  it('rejects unit confusion, zero denominators, overflowed remainders and missing RNG coordinates', () => {
    const carry = (numerator: string, denominator: string) => damaged({ cursor: {
      ...base.cursor, carries: [{ batch: 'batch:甲', remainder: { unit: 'piece', numerator, denominator } }],
    } })
    fails(() => carry('1', '0'), '$.cursor.carries[0].remainder.denominator', 'positive')
    fails(() => carry('5', '5'), '$.cursor.carries[0].remainder.numerator', 'below denominator')
    fails(() => readCommand({ ...claim, input: { ...claim.input, at: pieces(1n) } }), '$.input.at.unit', 'ms')
    fails(() => damaged({ cursor: { ...base.cursor, random: { seed: '17' } } }), '$.cursor.random.streams', 'missing')
    fails(() => damaged({ cursor: { ...base.cursor, random: {
      seed: '17', streams: [{ lineage: 'batch:甲', purpose: '样例' }],
    } } }), '$.cursor.random.streams[0].triggered', 'missing')
    const stream = base.cursor.random.streams[0]
    fails(() => damaged({ cursor: { ...base.cursor, random: {
      seed: '17', streams: [stream, stream],
    } } }), '$.cursor.random.streams[1]', 'duplicate')
  })

  it('rejects an invented physical sword, two titles, oversized reservations and duplicate use of a loan', () => {
    fails(() => alteredItem({ origin: 'event:见图' }), '$.assets[0].origin', 'origin')
    fails(() => damaged({ assets: [item, { ...item, title: { kind: 'sole', owner: qing } }] }),
      '$.assets[1].subject', 'duplicate')
    fails(() => alteredItem({ quantity: pieces(2n) }), '$.assets[0].quantity', 'whole piece')
    fails(() => alteredItem({ reservations: [
      { operation: 'op:甲', quantity: pieces(1n) }, { operation: 'op:乙', quantity: pieces(1n) },
    ] }), '$.assets[0].reservations[1].quantity.value', 'reserved above')
    fails(() => alteredItem({ state: 'loan', holder: qing, disposers: [qing] }), '$.assets[0].disposers', 'borrowing')
    const half = { owner: me, numerator: '1', denominator: '2' }
    const joint = (share: object) => alteredItem({ title: { kind: 'shared', shares: [half, share] } })
    fails(() => joint(half), '$.assets[0].title.shares[1].owner', 'duplicate')
    fails(() => joint({ ...half, owner: qing, denominator: '3' }), '$.assets[0].title.shares', 'one')
    fails(() => joint({ ...half, owner: qing, denominator: '1' }), '$.assets[0].title.shares[1].numerator', 'exceed')
  })

  it('catches deliberate corruption of the fixed 600s vector without editing the source', () => {
    const input = fieldRecords.normal
    const end = input.receipts.at(-1)!
    const facts = end.result.facts
    const corrupt = (rows: unknown[]) => readWorld({ ...input, receipts: [
      ...input.receipts.slice(0, -1), { ...end, result: { ...end.result, facts: rows } },
    ] })
    fails(() => corrupt([facts[0], { ...facts[1], event: facts[0].event }, facts[2]]),
      '$.receipts[5].result.facts[1].event', 'duplicate')
    fails(() => corrupt([facts[1], facts[0], facts[2]]), '$.receipts[5].result.facts[1]', 'increasing')
    fails(() => corrupt([facts[0], { ...facts[1], stage: 7 }, facts[2]]),
      '$.receipts[5].result.facts[1].stage', 'expected')
    fails(() => corrupt([facts[0], { ...facts[1], cause: facts[2].event }, facts[2]]),
      '$.receipts[5].result.facts[1].cause', 'earlier')
    fails(() => corrupt([facts[0], { ...facts[1], source: 'op:其他' }, facts[2]]),
      '$.receipts[5].result.facts[1].source', 'unrelated')
    expect(readWorld(input).cursor.completed?.event).toBe('event:存600')
  })

  it('rejects reinserted operations, cursor drift, broken authority and cross-world records', () => {
    fails(() => damaged({ receipts: [...base.receipts, entry] }), '$.receipts[2].command.operation', 'duplicate')
    fails(() => damaged({ cursor: { ...base.cursor, completed: { ...base.cursor.completed, at: ms(42n) } } }),
      '$.cursor.completed', 'final event')
    fails(() => damaged({ receipts: [{ ...entry, command: { ...entry.command, world: 'world:隔壁' } }] }),
      '$.receipts[0].command.world', 'wrong world')
    fails(() => readCommand({ ...claim, authority: { ...claim.authority, basis: '' } }), '$.authority.basis', 'text')
  })

  it('rejects false versions, missing operation links, and untraceable changes', () => {
    const mutate = (overrides: object) => readReceipt({ ...claimed, result: { ...claimed.result, ...overrides } })
    fails(() => mutate({ after: version(3n) }), '$.result.after', 'advances')
    fails(() => mutate({ changes: [{ ...claimed.result.changes[0], event: 'event:不存在' }] }),
      '$.result.changes[0].event', 'missing fact')
    fails(() => mutate({ changes: [{ ...claimed.result.changes[0], after: pieces(2n) }] }),
      '$.result.changes[0].after.unit', 'dimension')
    fails(() => readReceipt({ ...claimed, command: { ...claim, operation: 'op:另一请求' } }),
      '$.result.source', 'wrong source')
    fails(() => readReceipt({ ...claimed, command: { ...claim, seen: version(1n) } }),
      '$.command.seen', 'stale')
  })

  it('prevents a catalogue fact from creating goods, and a receipt from reversing change order', () => {
    const seen = swords.catalogue.receipts[0]
    const materialize = { event: 'event:见图', subject: 'item:青锋-7', field: 'owner', before: null, after: me }
    fails(() => readReceipt({ ...seen, result: { ...seen.result, changes: [materialize] } }),
      '$.result.changes[0].event', 'not an effect')
    const end = fieldRecords.normal.receipts.at(-1)!
    const reversed = [...end.result.changes].reverse()
    fails(() => readReceipt({ ...end, result: { ...end.result, changes: reversed } }),
      '$.result.changes[2].event', 'order')
  })

  it('cannot attach an effect or a version advance to a rejection', () => {
    const result = {
      status: 'rejected', source: claim.operation, before: version(3n), after: version(3n),
      facts: [], changes: [], reason: '未获准',
    }
    const attempt = (overrides: object) => readReceipt({ ...claimed, result: { ...result, ...overrides } })
    fails(() => attempt({ changes: claimed.result.changes }), '$.result.changes', 'empty array')
    fails(() => attempt({ facts: claimed.result.facts }), '$.result.facts', 'empty array')
    fails(() => attempt({ after: version(4n) }), '$.result.after', 'cannot change')
  })
})

describe('numeric enum tokens at the JSON boundary', () => {
  const wire = JSON.stringify(swords.catalogue)
  const factPath = '$.receipts[0].result.facts[0].stage'

  it('rejects schema fractions that round to 1', () => {
    fails(() => decodeWorld(wire.replace('"schema":1', '"schema":1.00000000000000001')), '$.schema', 'expected')
  })

  it('rejects rounded facts and cursor stages, even under escaped keys', () => {
    const bad = '"st\\u0061ge":29999999999999999999e-19'
    fails(() => decodeWorld(wire.replace('"stage":3', bad)), factPath, 'expected')
    const last = wire.lastIndexOf('"stage":3')
    fails(() => decodeWorld(wire.slice(0, last) + wire.slice(last).replace('"stage":3', bad)),
      '$.cursor.completed.stage', 'expected')
  })

  it('rejects underflow instead of interpreting a positive fraction as stage zero', () => {
    fails(() => decodeWorld(wire.replaceAll('"stage":3', '"stage":1e-9999')), '$.cursor.completed.stage', 'expected')
  })

  it('preserves exact integer values and quoted lookalikes', () => {
    const note = '引号 "stage":1e-9999 \\ "schema":1.00000000000000001'
    const valid = wire.replace('"查阅图录"', JSON.stringify(note))
    const exact = valid.replace('"schema":1', '"schema":10e-1').replaceAll('"stage":3', '"stage":3.000')
    expect(decodeWorld(exact)).toEqual(decodeWorld(valid))
    expect(decodeWorld(exact).receipts[0].result.facts[0].action).toBe(note)
  })
})
