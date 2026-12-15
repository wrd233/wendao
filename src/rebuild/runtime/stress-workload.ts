import { ms, pieces, readCommand, readProposal, sequence, version, type Command, type Fact } from '../../game/contracts'
import type { Domain, Snapshot } from './index'
import { initial } from './sample'
import { ensure, equal } from '../storage'

export * as storage from '../storage'
export * as runtime from './index'
export * as sample from './sample'
export const worldId = 'world:g19-stress'
const subject = 'batch:reward'
const actor = 'person:demo'

export function seed() {
  return { ...initial(worldId), domain: { produced: 0 } }
}

// Intentionally independent of wall time, UUIDs, UI and production rules.
// Absolute operation numbers don't repeat after the single rollback.
export function order(snapshot: Snapshot, n: number): Command {
  return readCommand({
    world: worldId, operation: 'op:produce:' + n, seen: snapshot.world.version,
    actor, authority: { kind: 'direct', basis: 'g19-operator' },
    input: { action: 'produce', subject, at: ms(BigInt(n)), quantity: pieces(1n) },
  })
}

export const workshop: Domain = {
  authorize(s, c) {
    return equal(c, order(s, Number(c.input.at.value)))
      && s.world.assets.some(a => a.subject === subject && a.users.includes(actor))
  },
  plan({ world }, command) {
    const { at } = command.input
    const position = { at, stage: 3, sequence: sequence(0n), event: `event:produce:${at.value}` } as const
    const fact: Fact = {
      ...position, source: command.operation, kind: 'asset', cause: null, rules: world.cursor.rules,
      subject, actor, action: 'produce', where: '合成验收作坊', condition: '工序完成', effect: '入账一件', cost: '无', knownBy: [actor],
    }
    const before = world.assets.find(a => a.subject === subject)!.quantity
    const after = pieces(BigInt(before.value) + 1n)
    return {
      proposal: readProposal({
        kind: 'proposal', command, result: {
          status: 'accepted', source: command.operation, before: world.version,
          after: version(BigInt(world.version.value) + 1n), facts: [fact],
          changes: [{ event: fact.event, subject, field: 'quantity', before, after }], stop: null,
        },
      }),
      assets: world.assets.map(a => a.subject === subject ? { ...a, quantity: after } : a),
      cursor: { ...world.cursor, completed: position }, domain: { produced: Number(after.value) },
      touched: [subject], irreversible: BigInt(at.value) % 128n === 1n,
      ...(at.value === '1' && { claim: 'g19:first' }),
    }
  },
  validate(s) {
    const produced = BigInt(s.world.version.value) - 1n
    ensure(produced >= 0n && equal(s.domain, { produced: Number(produced) }), 'g19:production')
    ensure(s.sources[subject] === s.world.version.value, 'g19:revision')
    ensure(s.world.assets.find(a => a.subject === subject)?.quantity.value === String(produced), 'g19:stock')
    ensure(equal(s.claims, produced ? { 'g19:first': 'op:produce:1' } : {}), 'g19:claim')
  },
}

export const marks = [50, 200, 500, 1000, 2000]
export const pointers = ['records', 'facts', 'debits', 'indexes']
interface Sample {
  n: number
  counts: Record<string, number>
  totalBytes: number
  frameBytes: number
  frameReceipts: number
  submitMs: { n: number; p50: number; p95: number }
  openMs: number
}

// Specific to this fixed-size three-asset vector: one world, no growing sidecars.
// No latency cut-offs: process contention must not change functional acceptance.
export function checkSamples(samples: Sample[]) {
  ensure(samples.length === marks.length, 'samples.length')
  for (const [i, s] of samples.entries()) {
    ensure(s.n === marks[i], 'samples.order')
    for (const table of pointers) {
      const n = s.counts[table]
      ensure(Number.isSafeInteger(n) && n > 0 && n <= 16 && n === s.counts.records, s.n + '.' + table)
    }
    ensure(s.counts.originals === 1, s.n + '.originals')
    ensure(s.frameReceipts >= 0 && s.frameReceipts <= 256, s.n + '.frameReceipts')
    ensure(s.frameBytes > 0 && s.frameBytes <= 384 * 1024 && s.totalBytes > s.frameBytes, s.n + '.frameBytes')
    const { n, p50, p95 } = s.submitMs
    ensure(n === s.n - (marks[i - 1] ?? 0) && p50 > 0 && p95 >= p50 && s.openMs > 0, s.n + '.timing')
  }
  const ratio = samples[4].totalBytes / samples[2].totalBytes
  // Four times as many operations; allow linear archival growth plus 25% overhead.
  ensure(ratio <= 5, 'totalBytes.2000/500')
  return { bytes2000Over500: Number(ratio.toFixed(4)), maxGrowth: 5, maxPointers: 16 }
}
