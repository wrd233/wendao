import { describe, expect, it } from 'vitest'
import { initial, request, sample } from '../runtime/sample'
import { checked, decodeSave, encodeSave, hash, join, partition, seal } from './format'

const links = {
  branch: 'main', previous: null, irreversible: null, forkedFrom: null, originalPointer: null, originalHash: null,
}

describe('storage boundary', () => {
  it('round trips a canonical G02 document, evidence, exact source revisions and JSON domain data', async () => {
    const s = initial()
    s.sources['batch:kiln'] = '900719925474099312345'
    s.domain = { ...Object(s.domain), evidence: [null, true, 5, { ratio: '2/3' }] }
    const bytes = await encodeSave(s)
    expect(await decodeSave(bytes)).toEqual(s)
    expect(await encodeSave(await decodeSave(bytes))).toEqual(bytes)
    const frame = await seal(s, links, 'fixed-pointer')
    const blocks = partition(frame)
    expect(await join(blocks, s.world.world, frame.pointer)).toEqual(frame)
  })

  it('rejects missing or impossible source revisions independently of G02', () => {
    const s = initial()
    s.sources['batch:stock'] = '0'
    expect(() => sample.validate(checked(s))).toThrow()
    delete s.sources['batch:stock']
    expect(() => checked(s)).toThrow('missing-source:batch:stock')
    s.sources['batch:stock'] = '01'
    expect(() => checked(s)).toThrow('decimal')
  })

  it('distinguishes structural checks from trusted domain validation', async () => {
    const s = initial()
    s.claims['life:demo:first'] = request(s, 'claim').operation
    expect(() => checked(s)).toThrow('invalid-claim')
    s.claims = {}
    s.domain = { unexpected: 'passes JSON, not the sample' }
    const decoded = await decodeSave(await encodeSave(s))
    expect(() => sample.validate(decoded)).toThrow('demo:')
    expect(() => checked({ ...s, domain: { unsafe: Number.MAX_SAFE_INTEGER + 1 } })).toThrow('non-json-value')
  })

  it('checks facts, effects, operation indexes and the current snapshot, not just pointer integrity', async () => {
    const s = initial()
    const frame = await seal(s, links)
    for (const key of ['facts', 'changes', 'operations'] as const) {
      const blocks = partition(frame)
      if (key === 'facts') blocks.facts.pop()
      else blocks.indexes[key].pop()
      await expect(join(blocks, s.world.world, frame.pointer)).rejects.toThrow('index-mismatch')
    }
    const blocks = partition(frame)
    blocks.debits.sources['batch:stock'] = '2'
    await expect(join(blocks, s.world.world, frame.pointer)).rejects.toThrow('checksum')
    await expect(join(partition(frame), s.world.world, 'different')).rejects.toThrow('checksum')
  })

  it('does not round a malformed G02 numeric enum during import, even with a recomputed digest', async () => {
    const bytes = await encodeSave(initial())
    const wire = JSON.parse(new TextDecoder().decode(bytes))
    const body = JSON.parse(wire.content)
    body.world = body.world.replace('"schema":1,', '"schema":1.0000000000000001,')
    wire.content = JSON.stringify(body)
    const encoder = new TextEncoder()
    const broken = () => encoder.encode(JSON.stringify(wire))
    await expect(decodeSave(broken())).rejects.toThrow('checksum')
    wire.checksum = await hash(encoder.encode(wire.content))
    await expect(decodeSave(broken())).rejects.toThrow('$.schema')
    wire.format = 'G05/99'
    await expect(decodeSave(broken())).rejects.toThrow('unknown-format')
  })
})
