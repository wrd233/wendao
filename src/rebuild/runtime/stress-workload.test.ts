import { expect, it } from 'vitest'
import { prepare } from './commands'
import { checkSamples, marks, order, seed, workshop } from './stress-workload'

it('exercises an actual proposal, debit index, claim, irreversible boundary and replay', async () => {
  const start = seed()
  const first = order(start, 1)
  const plan = await prepare(start, first, start.sources, workshop)
  if ('kind' in plan) throw new Error('missing first proposal')
  expect(plan.irreversible).toBe(true)
  expect(plan.snapshot.domain).toEqual({ produced: 1 })
  expect(plan.snapshot.claims).toEqual({ 'g19:first': 'op:produce:1' })
  expect(plan.receipt.result.changes).toMatchObject([{ field: 'quantity', after: { value: '1' } }])
  const next = plan.snapshot
  const second = await prepare(next, order(next, 2), next.sources, workshop)
  if ('kind' in second) throw new Error('missing next proposal')
  expect(second.irreversible).toBe(false)
  expect(second.snapshot.domain).toEqual({ produced: 2 })
  expect(await prepare(second.snapshot, first, start.sources, workshop)).toEqual({
    kind: 'replay', receipt: plan.receipt, changes: [],
  })
  expect(() => workshop.validate({ ...next, domain: { produced: 2 } })).toThrow('g19:production')
})

it('fails the long-run gate for an absent sample, unbounded store, full frame or quadratic totals', () => {
  const samples = marks.map((n, i) => ({
    n, counts: { records: 8, facts: 8, indexes: 8, debits: 8, originals: 1 },
    frameReceipts: 16, frameBytes: 100, totalBytes: n * 100,
    submitMs: { n: n - (marks[i - 1] ?? 0), p50: 2, p95: 5 }, openMs: 9,
  }))
  expect(checkSamples(samples).bytes2000Over500).toBe(4)
  expect(() => checkSamples(samples.slice(1))).toThrow('samples.length')
  const tail = samples[4]
  tail.counts.debits = 17
  expect(() => checkSamples(samples)).toThrow('2000.debits')
  tail.counts.debits = 8
  tail.frameReceipts = 2000
  expect(() => checkSamples(samples)).toThrow('2000.frameReceipts')
  tail.frameReceipts = 16
  tail.totalBytes = 16 * samples[2].totalBytes
  expect(() => checkSamples(samples)).toThrow('totalBytes.2000/500')
})
