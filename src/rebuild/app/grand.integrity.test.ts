import { describe, expect, it } from 'vitest'
import { auditHistory, reconcile } from '../../game/assets'
import { type OperationId } from '../../game/contracts'
import { cancelMigration, previewMigration } from '../../game/migration'
import { qing, shen, sword } from '../../game/relationships'
import { prepare } from '../runtime/commands'
import type { Snapshot } from '../runtime'
import { grandDomain, grandOrder, grandWorld, initialGrand, inspectGrand, readGrandBook } from './grandCore'
import type { Move } from './grand'
import { confirmed, legacySample, migrationTime } from './grandMigration'

const time = 1_800_000_000_000

// Use G05's real pre-write validator, not a parallel implementation of either
// game's reducers. IDB publication, branch/lease and notification ordering are
// independently tested through the actual production browser entry point.
async function issue(s: Snapshot, move: Move, key: string, sampledWall?: number) {
  const operation: OperationId = `op:r10-proof:${key}`
  const command = grandOrder(s, move, operation, sampledWall)
  const result = await prepare(s, command, { ...s.sources }, grandDomain)
  if ('kind' in result) throw Error('No prepared publication: ' + result.kind)
  result.review(s)
  return result
}

describe('G17 · shared proof ledger', () => {
  it('cold-verifies both worlds from the same signed world identity', () => {
    const fresh = initialGrand('fresh', time)
    const quick = initialGrand('lujin', time)
    expect(fresh.world.world).toBe(grandWorld)
    expect(quick.world.world).toBe(grandWorld)
    expect(inspectGrand(fresh)?.personal.self.growth).toMatchObject({ r: 0, s: 0, qi: 20 })
    expect(inspectGrand(quick)?.personal.self.growth).toMatchObject({ r: 5, s: 1 })
    for (const snapshot of [fresh, quick]) {
      const book = readGrandBook(snapshot)
      expect(book.world.assets).toEqual(snapshot.world.assets)
      expect(auditHistory(book.world, book.history).ok).toBe(true)
      expect(reconcile(book).ok).toBe(true)
      expect(new Set(book.world.assets.map(a => a.subject)).size).toBe(book.world.assets.length)
    }
  })

  it('uses one shared physical book for crop, loan, refusal, and gifting across a new life', async () => {
    let root = initialGrand('lujin', time)
    const grown = await issue(root, { kind: 'field', mode: 'plant' }, 'plant')
    expect(grown.receipt.result.status).toBe('accepted')
    root = (await issue(grown.snapshot, { kind: 'advance', ms: 580_000 }, 'harvest')).snapshot
    expect(inspectGrand(root)?.evening.production).toMatchObject({ pills: '1', inProcess: '0' })
    root = (await issue(root, { kind: 'gift', action: 'loan' }, 'loan')).snapshot
    expect(root.world.assets.find(a => a.subject === sword)).toMatchObject({
      holder: qing, title: { kind: 'sole', owner: shen },
    })
    const refusal = await issue(root, { kind: 'gift', action: 'gift' }, 'blocked')
    expect(refusal.receipt.result).toMatchObject({ status: 'rejected', facts: [], changes: [] })
    expect(refusal.snapshot.world.assets).toEqual(root.world.assets)
    expect(refusal.snapshot.domain).toEqual(root.domain)
    root = (await issue(refusal.snapshot, { kind: 'gift', action: 'return' }, 'return')).snapshot
    root = (await issue(root, { kind: 'gift', action: 'gift' }, 'gift')).snapshot
    expect(inspectGrand(root)?.personal.self.life).toBe(2)
    expect(inspectGrand(root)?.evening.gift.stones).toBe(375)
    expect(root.world.assets.find(a => a.subject === sword)).toMatchObject({
      holder: qing, title: { kind: 'sole', owner: qing },
    })
    expect(reconcile(readGrandBook(root)).ok).toBe(true)
  })

  it('settles equivalent wall and debug durations with equal work and no duplicate reward', async () => {
    const planted = (await issue(initialGrand('lujin', time), { kind: 'field', mode: 'plant' }, 'common')).snapshot
    const wall = await issue(planted, { kind: 'resume', wall: time + 580_000 }, 'wall')
    const debug = await issue(planted, { kind: 'advance', ms: 580_000 }, 'debug')
    expect(wall.receipt.result.status).toBe('accepted')
    expect(debug.receipt.result.status).toBe('accepted')
    const a = inspectGrand(wall.snapshot)
    const b = inspectGrand(debug.snapshot)
    expect(a?.time).toBe(580_000)
    expect(a?.time).toBe(b?.time)
    expect(a?.personal.self.growth.qi).toBe(b?.personal.self.growth.qi)
    expect(a?.field.carry).toEqual(b?.field.carry)
    expect(a?.evening.production.pills).toBe('1')
    expect(a?.evening.production.pills).toBe(b?.evening.production.pills)
    const same = await issue(wall.snapshot, { kind: 'resume', wall: time + 580_000 }, 'same')
    expect(same.snapshot.world.assets).toEqual(wall.snapshot.world.assets)
  })

  it('settles past wall time before a new approval, instead of backdating the crop', async () => {
    const opening = initialGrand('lujin', time)
    const waited = await issue(opening, { kind: 'field', mode: 'plant' }, 'late-plant', time + 300_000)
    expect(waited.receipt.result.status, JSON.stringify(waited.receipt.result)).toBe('accepted')
    expect(inspectGrand(waited.snapshot)?.field).toMatchObject({ plantedAt: 300_000, harvested: 0 })
    const after = await issue(waited.snapshot, { kind: 'resume', wall: time + 600_000 }, 'late-reload')
    expect(inspectGrand(after.snapshot)?.field).toMatchObject({ plantedAt: 300_000, harvested: 1 })
    expect(inspectGrand(after.snapshot)?.evening.production.pills).toBe('0')
  })

  it('reopens a legally suspended nine-thunder state without auto-spending or changing lives', async () => {
    const ticket = await previewMigration(legacySample('summit'), migrationTime)
    expect(ticket.ok).toBe(true)
    expect(ticket.report).toMatchObject({ fruitBefore: 7, fruitAfter: 91, sourceBefore: 5, sourceAfter: 35 })
    const genesis = initialGrand('legacy', time, confirmed(ticket))
    cancelMigration(ticket)
    expect(() => confirmed(ticket)).toThrow()
    const proof = await issue(genesis, { kind: 'personal', action: '天门:合证' }, 'heaven-proof')
    expect(proof.receipt.result.status, JSON.stringify(proof.receipt.result)).toBe('accepted')
    const start = await issue(proof.snapshot, { kind: 'personal', action: '天门:引劫' }, 'heaven-start')
    expect(start.receipt.result.status, JSON.stringify(start.receipt.result)).toBe('accepted')
    const stroke = await issue(start.snapshot, { kind: 'personal', action: '天门:引' }, 'heaven-strike')
    expect(stroke.receipt.result.status, JSON.stringify(stroke.receipt.result)).toBe('accepted')
    const held = await issue(stroke.snapshot, { kind: 'personal', action: '天门:挂起' }, 'heaven-hold')
    expect(held.receipt.result.status, JSON.stringify(held.receipt.result)).toBe('accepted')
    const before = inspectGrand(held.snapshot)?.personal
    expect(before?.trial?.status).toBe('paused')
    const after = await issue(held.snapshot, { kind: 'resume', wall: time + 28_800_000 }, 'heaven-return')
    expect(after.receipt.result.status, JSON.stringify(after.receipt.result)).toBe('accepted')
    const p = inspectGrand(after.snapshot)?.personal
    expect(p?.trial).toEqual(before?.trial)
    expect(p?.self.life).toBe(before?.self.life)
    expect(p?.epoch).toBe(before?.epoch)
    expect(p?.source).toBe(before?.source)
    expect(p?.self.growth.mind).toBe(before?.self.growth.mind)
    expect(after.snapshot.world.assets).toEqual(held.snapshot.world.assets)
  })

  it('rejects an altered UI balance even if the file has valid JSON and intact receipts', async () => {
    const s = (await issue(initialGrand('fresh', time), { kind: 'theme', theme: 'paper' }, 'theme')).snapshot
    const domain = s.domain
    if (!domain || typeof domain !== 'object' || Array.isArray(domain)) throw Error('Invalid evidence')
    expect(() => grandDomain.validate({ ...s, domain: { ...domain, reading: { stones: '99000' } } })).toThrow()
    expect(inspectGrand(s)?.theme).toBe('paper')
  })
})
