import { describe, expect, it } from 'vitest'
import { readReceipt } from '../../src/game/contracts'
import { decodeSave, encodeSave } from '../../src/rebuild/storage'
import { bookmarkCommand, bookmarks, initialBookmark, readCombatArchive } from './bookmark'

describe('G09 试影书签 · G05 独立世界', () => {
  it('从检查点复算书签；随 G05 编解码恢复，不附带奖励、财产或时间推进', async () => {
    const snapshot = initialBookmark()
    bookmarks.validate(snapshot)
    for (const [i, mark] of ([
      { style: '照水', step: 24 }, { style: '迟归', step: 0 },
      { style: '迟归', step: 2 }, { style: '迟归', step: 18 },
      { style: '照水', step: 0 }, { style: '照水', step: 24 },
    ] as const).entries()) {
      const command = bookmarkCommand(snapshot, mark, `op:read:${i}`)
      expect(bookmarks.authorize(snapshot, command)).toBe(true)
      const decision = await bookmarks.plan(snapshot, command)
      expect(decision.claim).toBeUndefined()
      expect(decision.assets).toEqual([])
      expect(decision.proposal.result.changes).toEqual([])
      expect(decision.cursor.completed?.at.value).toBe('0')
      snapshot.domain = decision.domain
      snapshot.sources['item:g09-frost-bookmark'] = String(i + 1)
      snapshot.world = {
        ...snapshot.world, cursor: decision.cursor, version: decision.proposal.result.after,
        receipts: [...snapshot.world.receipts, readReceipt({ ...decision.proposal, kind: 'receipt' })],
      }
      const restored = await decodeSave(await encodeSave(snapshot))
      bookmarks.validate(restored)
      const archive = readCombatArchive(restored)
      expect(archive.mark).toEqual(mark)
      expect(archive.reports.original.events).toHaveLength(24)
      if (i < 3) expect(archive.reports.late).toBeNull()
      else {
        expect(archive.reports.late?.events).toHaveLength(18)
        expect(archive.reports.late).toMatchObject({ selfHp: 1200, outcome: '胜', rewards: [] })
        expect(restored.domain).toMatchObject({ reports: { late: { source: 'op:read:3' } } })
      }
    }
    expect(() => bookmarks.validate({ ...snapshot, domain: { style: '照水', step: 1 } })).toThrow()
    expect(() => bookmarks.validate({ ...snapshot, claims: { award: 'op:read:3' } })).toThrow()
    Object.assign(snapshot.world.receipts[0].result.facts[0], { effect: '发赏' })
    expect(() => bookmarks.validate(snapshot)).toThrow()
  })

  it('拒绝越过结局、伪造权限、混用量纲以及冒填本人存档', () => {
    const s = initialBookmark()
    const c = bookmarkCommand(s, { style: '迟归', step: 18 }, 'op:trial')
    expect(bookmarks.authorize(s, { ...c, actor: 'person:not-me' })).toBe(false)
    expect(bookmarks.authorize(s, { ...c, world: 'world:other' })).toBe(false)
    expect(bookmarks.authorize(s, { ...c, input: { ...c.input, quantity: { unit: 'micro', value: '1' } } })).toBe(false)
    for (const step of [-1, 0.1, 19, Number.NaN, Infinity]) {
      expect(() => bookmarkCommand(s, { style: '迟归', step }, 'op:bad')).toThrow()
    }
    expect(() => bookmarkCommand(s, { style: '照水', step: 25 }, 'op:bad')).toThrow()
  })
})
