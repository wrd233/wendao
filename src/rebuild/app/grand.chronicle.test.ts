import { describe, expect, it } from 'vitest'
import { auditHistory } from '../../game/assets'
import { ms, type OperationId } from '../../game/contracts'
import { cancelMigration, previewMigration } from '../../game/migration'
import { sword } from '../../game/relationships'
import { chronicledAt } from '../../game/world'
import { prepare } from '../runtime/commands'
import type { Snapshot } from '../runtime'
import { decodeSave, encodeSave } from '../storage'
import { count } from './activitiesBook'
import type { Move } from './grand'
import { grandDomain, grandOrder, initialGrand, inspectGrand, readGrandBook } from './grandCore'
import { register, soul } from './grandBalances'
import { confirmed, legacySample, migrationTime } from './grandMigration'
import { edition } from './voyage'

const t = 1_790_000_000_000

async function apply(base: Snapshot, intent: Move, op: OperationId, hostTime?: number) {
  const command = grandOrder(base, intent, op, hostTime)
  const candidate = await prepare(base, command, base.sources, grandDomain)
  if ('kind' in candidate) throw Error(candidate.reason)
  candidate.review(base)
  const { result } = candidate.receipt
  if (result.status === 'rejected') throw Error(result.reason)
  for (const line of result.changes) {
    expect(result.facts.some(e => e.event === line.event && e.subject === line.subject)).toBe(true)
  }
  return candidate.snapshot
}

describe('G17 · 归来、物证与长生录', () => {
  it('按许可生效时点切割真实墙钟；首次落种与实际入炉不可倒签', async () => {
    const first = await apply(initialGrand('lujin', t), { kind: 'field', mode: 'plant' }, 'op:新种', t + 300_000)
    const before = inspectGrand(first)!
    expect(before.field.plantedAt).toBe(300_000)
    expect(before.field.harvested).toBe(0)
    const half = await apply(first, { kind: 'resume', wall: t + 600_000 }, 'op:回望')
    expect(inspectGrand(half)!.field).toMatchObject({ harvested: 1, pending: null, completed: 0 })
    const later = await apply(half, { kind: 'theme', theme: 'paper' }, 'op:落纸', t + 920_000)
    const game = inspectGrand(await decodeSave(await encodeSave(later)))!
    expect(game.field.completed).toBe(1)
    const item = edition(game).entries.find(e => e.title === '聚气丹出炉')!
    expect(item.occurred).toEqual(chronicledAt(ms(880_000n)))
    expect(item.learned).toEqual(chronicledAt(ms(920_000n)))
    const receipt = later.world.receipts.at(-1)!.result
    const product = game.field.history[0].product
    expect(receipt.facts.find(f => f.event === item.evidence)?.subject).toBe(product)
    expect(receipt.changes.find(c => c.subject === product && c.field === 'quantity')?.event).toBe(item.evidence)
    const replay = await prepare(later, later.world.receipts.at(-1)!.command, half.sources, grandDomain)
    expect(replay).toMatchObject({ kind: 'replay', changes: [] })
    expect(readGrandBook(later).world.assets).toEqual(later.world.assets)
  })

  it('旅程与驿信各有实期，未达不预知，玉壶演阵不改财富与战果', async () => {
    const s = await apply(initialGrand('fresh', t), { kind: 'voyage', to: '芦津' }, 'op:启程', t + 2000)
    const before = inspectGrand(s)!
    const trip = before.voyage.body.trip!
    const mail = before.voyage.letters[0]
    expect(trip.startMs).toBe(2000)
    expect(edition(before).received).toHaveLength(0)
    const end = Math.max(trip.arrivalMs, mail.arrivalMs) + 1000
    const reached = await apply(s, { kind: 'advance', ms: end - 2000 }, 'op:抵达')
    const acting = await apply(reached, { kind: 'exercise', general: true }, 'op:演阵')
    const world = inspectGrand(acting)!
    const { entries, trials, received } = edition(world)
    expect(received.map(l => l.eventId)).toEqual(['op:启程'])
    const letter = entries.find(e => e.title === '驿书到芦津')!
    expect(letter.occurred).toEqual(chronicledAt(ms(BigInt(mail.sentMs))))
    expect(letter.learned).toEqual(chronicledAt(ms(BigInt(mail.arrivalMs))))
    const arrived = entries.find(e => e.title === '抵达芦津')!
    expect(arrived.occurred).toEqual(chronicledAt(ms(BigInt(trip.arrivalMs))))
    expect(arrived.learned).toEqual(chronicledAt(ms(BigInt(end))))
    expect(world.voyage.body.at).toBe('芦津')
    expect(acting.world.assets).toEqual(reached.world.assets)
    expect(trials).toMatchObject([{ id: 'op:演阵', realVictory: false }])
  })

  it.each(['v20', 'v21'] as const)('旧卷 %s：单一历世账，无候潮实物，寒潭试影不借题增发', async kind => {
    const ticket = await previewMigration(legacySample(kind), migrationTime)
    const report = ticket.report!
    const seed = initialGrand('legacy', t, confirmed(ticket))
    cancelMigration(ticket)
    expect(Object.keys(seed.claims)).toHaveLength(report.refunds.length)
    const s = await apply(seed, { kind: 'combat', mark: { style: '迟归', step: 1 } }, 'op:试影')
    const book = readGrandBook(s)
    expect(auditHistory(book.world, book.history).ok).toBe(true)
    expect(count(book, soul, '道果', register)).toBe(report.fruitAfter)
    expect(count(book, soul, '仙源', register)).toBe(report.sourceAfter)
    expect(book.world.assets.some(a => a.subject === sword)).toBe(false)
    expect(s.world.assets).toEqual(seed.world.assets)
    expect(edition(inspectGrand(s)!).trials).toHaveLength(1)
  })

  it('与 G16 共用私有试迁凭证：改字节、改报告、复制或取消均不能兑换', async () => {
    const ticket = await previewMigration(legacySample('v21'), migrationTime)
    expect(() => confirmed(structuredClone(ticket))).toThrow()
    ticket.originalBytes[0] ^= 1
    expect(() => confirmed(ticket)).toThrow()
    ticket.originalBytes[0] ^= 1
    ticket.report!.fruitAfter++
    expect(() => confirmed(ticket)).toThrow()
    ticket.report!.fruitAfter--
    expect(confirmed(ticket).sha256).toBe(ticket.sha256)
    cancelMigration(ticket)
    expect(() => confirmed(ticket)).toThrow()
  })
})
