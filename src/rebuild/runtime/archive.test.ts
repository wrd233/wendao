import { describe, expect, it } from 'vitest'
import { readReceipt } from '../../game/contracts'
import { decodeSave, encodeSave, hash, seal, type Links } from '../storage'
import { canonical, join, normalizeFrame, partition } from '../storage/format'
import { prepare } from './commands'
import { initial, request, sample } from './sample'

const links: Links = {
  branch: 'main', previous: null, irreversible: null, forkedFrom: null, originalPointer: null, originalHash: null,
}

function refusals(n: number) {
  const s = initial()
  const receipts = [...s.world.receipts]
  while (receipts.length < n) {
    const command = request(s, 'spend', `op:denied-${receipts.length}`)
    receipts.push(readReceipt({ kind: 'receipt', command, result: {
      source: command.operation, status: 'rejected', before: s.world.version, after: s.world.version,
      reason: 'forbidden', changes: [], facts: [],
    } }))
  }
  return { ...s, world: { ...s.world, receipts } }
}

describe('G19 exact ledger, bounded materialization', () => {
  it('keeps 256 logical and physical receipts unchanged; first seal retains the original public save', async () => {
    const short = await seal(refusals(256), links)
    expect(partition(short).indexes).not.toHaveProperty('archive')
    expect(partition(short).records.receipts).toHaveLength(256)
    const s = refusals(257)
    const frame = await seal(s, links)
    const blocks = partition(frame)
    expect(blocks.records.receipts).toEqual(s.world.receipts.slice(-1))
    expect(blocks.indexes.archive?.count).toBe(256)
    expect(blocks.indexes.operations).toEqual(['op:denied-256'])
    expect(await decodeSave(await encodeSave(frame.snapshot))).toEqual(s)
    await expect(join(blocks, s.world.world, frame.pointer)).rejects.toThrow('invalid-archive-prefix')
    const first = s.world.receipts[1]
    expect(await prepare(frame.snapshot, first.command, s.sources, sample))
      .toEqual({ kind: 'replay', receipt: first, changes: [] })
  })

  it('accepts an old unpaged G05/1 frame above threshold with its original checksum', async () => {
    const snapshot = refusals(289)
    const body = { ...links, snapshot, pointer: 'old-long-ledger' }
    const checksum = await hash(new TextEncoder().encode(canonical(body)))
    const old = { ...body, checksum }
    const frame = await join(partition(old), snapshot.world.world, old.pointer)
    expect(frame).toEqual(old)
    const next = await seal(frame.snapshot, links, old.pointer)
    expect(next.checksum).not.toEqual(checksum)
    expect(next.snapshot).toEqual(frame.snapshot)
    const copied = await normalizeFrame(structuredClone(next))
    expect(partition(copied)).toEqual(partition(next))
    await expect(normalizeFrame({ ...next, checksum: 'broken' })).rejects.toThrow('checksum')
  })

  it('commits the prefix, not merely the last page or newest operation', async () => {
    const a = refusals(321)
    const b = structuredClone(a)
    const first = b.world.receipts[1]
    b.world.receipts[1] = readReceipt({ ...first, result: { ...first.result, reason: 'stale' } })
    const left = await seal(a, links, 'same')
    const right = await seal(b, links, 'same')
    expect(partition(left).records).toEqual(partition(right).records)
    expect(partition(left).indexes.archive?.hash).not.toBe(partition(right).indexes.archive?.hash)
    expect(left.checksum).not.toBe(right.checksum)
  })
})
