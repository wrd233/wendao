import { describe, expect, it } from 'vitest'
import {
  available, classify, comparePosition, decodeWorld, encodeWorld, micros, ms, pieces, readCommand,
  readProposal, readReceipt, readWorld, rightsOf, sameWorld, sequence, version,
  type Asset, type Command, type Fact, type WorldRecord,
} from './index'
import { claim, claimed, fieldRecords, me, qing, sword, swords } from './vectors'
import { access, endpoints, fieldLedger } from './expected'

describe('C1/C2/C4: one persisted record for three consumers', () => {
  const world = decodeWorld(encodeWorld(fieldRecords.normal))
  const events = world.receipts.flatMap(r => r.result.facts)

  it('links each field change to its phase, source, and batch without simulating production', () => {
    const rows = world.receipts.flatMap(receipt => receipt.result.changes.flatMap(change => {
      if (change.field !== 'quantity' || change.after.unit !== 'piece') return []
      const point = receipt.result.facts.find(event => event.event === change.event)
      return [[point?.at.value, point?.stage, change.event, change.subject, change.before.value, change.after.value]]
    }))
    expect(rows).toEqual(fieldLedger)
    expect(events.find(e => e.event === 'event:开2')).toMatchObject({
      source: 'op:至600', cause: 'event:收4', action: '投料', cost: '出库两株转在制',
    })
    expect(world.assets.find(a => a.subject === 'batch:二炉投料')?.state).toBe('in-process')
  })

  it('keeps a loan usable, not disposable; retains acquisition evidence', () => {
    expect(rightsOf(world.assets, sword, qing)).toEqual(access.borrower)
    expect(rightsOf(world.assets, sword, me)).toEqual(access.lender)
    expect(world.assets.find(asset => asset.subject === sword)).toMatchObject({
      origin: 'event:入库', custody: 'event:交借',
    })
    expect(events.find(e => e.event === 'event:交借')?.cause).toBe('event:入库')
  })

  it('replays the old claim before testing the new head or current permission; no new effect', () => {
    const decision = classify(world, readCommand(claim), false)
    expect(decision).toEqual({ kind: 'replay', prior: claimed, changes: [] })
    expect(classify(world, claim, true)).toEqual(decision)
    expect(world.assets.find(a => a.subject === 'batch:首赏')?.quantity.value).toBe('9007199254740993')
    expect(world.receipts.filter(r => r.command.operation === claim.operation)).toHaveLength(1)
    expect(sameWorld(world, fieldRecords.normal)).toBe(true)
  })

  it.each(['normal', 'onTime', 'late'] as const)('distinguishes cancellation: %s', branch => {
    const after = decodeWorld(encodeWorld(fieldRecords[branch]))
    const qty = (id: Asset['subject']) => after.assets.find(a => a.subject === id)?.quantity.value ?? null
    const stages = after.receipts.flatMap(r => r.result.facts)
      .filter(f => BigInt(f.at.value) >= 600000n).map(f => f.stage)
    expect({
      herbs: qty('batch:田收'), pills: qty('batch:聚气丹'), second: qty('batch:二炉投料'),
      last: after.cursor.completed?.at.value, stages,
    }).toEqual(endpoints[branch])
    expect(after.cursor).toEqual(fieldRecords[branch].cursor)
    expect(after.cursor.completed?.stage).toBe(6)
    expect(after.receipts.at(-1)?.result.status).toBe('accepted')
    expect(encodeWorld(after)).toBe(encodeWorld(fieldRecords[branch]))
  })

  it('orders all seven phases and preserves explicitly assigned sequence, not ID spelling', () => {
    const marker = events[0]
    const unordered: Fact[] = ([6, 2, 5, 1, 3, 0, 4] as const).map(stage => ({ ...marker, stage }))
    expect(unordered.sort(comparePosition).map(row => row.stage)).toEqual([0, 1, 2, 3, 4, 5, 6])
    const ninth: Fact = { ...marker, sequence: sequence(9n), event: 'event:z' }
    const tenth: Fact = { ...marker, sequence: sequence(10n), event: 'event:a' }
    expect(comparePosition(ninth, tenth)).toBeLessThan(0)
    const prefix = swords.catalogue.receipts[0]
    const both = readReceipt({ ...prefix, result: { ...prefix.result, facts: [ninth, tenth] } })
    const ordered = readWorld({
      ...swords.catalogue, receipts: [both],
      cursor: { ...swords.catalogue.cursor, completed: {
        event: tenth.event, sequence: tenth.sequence, at: tenth.at, stage: tenth.stage,
      } },
    })
    expect(decodeWorld(encodeWorld(ordered)).receipts[0].result.facts.map(f => f.event)).toEqual(['event:z', 'event:a'])
    expect(comparePosition({ ...ninth, at: ms('9007199254740993') }, { ...tenth, at: ms('9007199254740992') })).toBeGreaterThan(0)
  })
})

describe('C2: explicit ownership, custody, and availability', () => {
  it('catalogue, acquisition, loan, and gift are separate snapshots of one identity', () => {
    expect(rightsOf(readWorld(swords.catalogue).assets, sword, me)).toEqual(access.none)
    expect(rightsOf(readWorld(swords.owner).assets, sword, me)).toEqual(access.full)
    expect(rightsOf(readWorld(swords.loan).assets, sword, qing)).toEqual(access.borrower)
    const gifted = decodeWorld(encodeWorld(swords.gift))
    expect(rightsOf(gifted.assets, sword, me)).toEqual(access.outsider)
    expect(rightsOf(gifted.assets, sword, qing)).toEqual(access.full)
    expect(gifted.assets[0]).toMatchObject({ origin: 'event:入库', custody: 'event:赠与' })
    expect(gifted.receipts[3].result.facts[0].cause).toBe('event:交借')
  })

  it('treats legitimate fractional shares as one physical item, not two physical titles', () => {
    const joint = readWorld(swords.joint)
    expect(joint.assets).toHaveLength(1)
    expect(rightsOf(joint.assets, sword, me).owner).toBe(true)
    expect(rightsOf(joint.assets, sword, qing)).toMatchObject({ owner: true, dispose: false })
  })

  it('deducts hard reservations once; no in-process material is free stock', () => {
    const world = readWorld(fieldRecords.normal)
    const stock = world.assets.find(entry => entry.subject === 'batch:首赏')!
    const working = world.assets.find(entry => entry.subject === 'batch:二炉投料')!
    const locked: Asset = { ...stock, reservations: [{ operation: 'op:预留', quantity: micros(3n) }] }
    const parsed = readWorld({ ...world, assets: [locked, working] })
    expect(available(parsed.assets[0])).toEqual({ unit: 'micro', value: '9007199254740990' })
    expect(available(parsed.assets[1])).toEqual(pieces(0n))
  })
})

describe('G05 admission and result boundary', () => {
  const before = readWorld(swords.loan)
  const committed = readWorld(fieldRecords.normal)

  it('does not equate an admitted command or a proposal with a binding receipt', () => {
    expect(classify(before, claim, true)).toEqual({ kind: 'ready' })
    const plan = readProposal({ ...claimed, kind: 'proposal' })
    expect(plan.kind).toBe('proposal')
    expect(readReceipt(claimed)).toEqual(claimed)
    expect(() => readReceipt(plan)).toThrow('$.kind')
    expect(() => readWorld({ ...before, receipts: [plan] })).toThrow('$.receipts[0].kind')
  })

  it('compares all request fields before stale version or permission', () => {
    const modified: Command[] = [
      { ...claim, input: { ...claim.input, quantity: micros(1n) } },
      { ...claim, seen: version(6n) },
      { ...claim, actor: qing },
      { ...claim, authority: { ...claim.authority, basis: '另一授权' } },
    ]
    for (const req of modified) {
      expect(classify(committed, req, false)).toEqual({ kind: 'rejected', reason: 'conflict', changes: [] })
    }
    expect(classify(committed, { ...claim, operation: 'op:新' }, false))
      .toEqual({ kind: 'rejected', reason: 'stale', changes: [] })
    expect(classify(before, claim, false)).toEqual({ kind: 'rejected', reason: 'forbidden', changes: [] })
    expect(classify(before, { ...claim, world: 'world:别处' }, true))
      .toEqual({ kind: 'rejected', reason: 'wrong-world', changes: [] })
  })

  it('keeps a recorded refusal final, even if authorization subsequently changes', () => {
    const denied = readReceipt({
      kind: 'receipt', command: claim, result: {
        source: claim.operation, status: 'rejected', before: version(3n), after: version(3n),
        reason: '无权限', facts: [], changes: [],
      },
    })
    const ledger = readWorld({ ...before, receipts: [...before.receipts, denied] })
    expect(classify(ledger, claim, true)).toEqual({ kind: 'replay', prior: denied, changes: [] })
  })
})

describe('v1 deterministic wire format', () => {
  function reverseKeys(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(reverseKeys)
    if (value === null || typeof value !== 'object') return value
    return Object.fromEntries(Object.entries(value).reverse().map(([k, v]) => [k, reverseKeys(v)]))
  }

  it('canonicalizes deep object key order, never the sequence of events', () => {
    const original = fieldRecords.normal
    const reversed = readWorld(reverseKeys(original))
    expect(encodeWorld(reversed)).toBe(encodeWorld(original))
    expect(sameWorld(reversed, original)).toBe(true)
    expect(sameWorld(reversed, fieldRecords.late)).toBe(false)
    expect(classify(reversed, readCommand(reverseKeys(claim)), true).kind).toBe('replay')
  })

  it('preserves large integers and unreduced rational remainders exactly', () => {
    const source = fieldRecords.normal
    const large: WorldRecord = { ...source, cursor: {
      ...source.cursor, random: { seed: '90071992547409931234', streams: [{
        lineage: 'batch:田收', purpose: '作物品相', triggered: { unit: 'draw', value: '9007199254740993' },
      }] },
      carries: [{ batch: 'batch:田收', remainder: { unit: 'piece', numerator: '100', denominator: '300' } }],
    } }
    expect(decodeWorld(encodeWorld(large))).toEqual(large)
  })
})
