import { describe, expect, it } from 'vitest'
import { classify, readReceipt, type OperationId } from '../../../game/contracts'
import { simulateFrost } from '../../../game/combat'
import type { Snapshot } from '../../runtime'
import { checked, decodeSave, encodeSave } from '../../storage'
import {
  bookmarkCommand, bookmarks, initialBookmark, readCombatArchive, type CombatBookmark,
} from './index'

// Public G02 + G05 consumer: use the real decision and receipt, then exercise
// both codec and semantic validation. The browser verifier separately drives
// actual create/open/submit, writer handoff, page reload and IndexedDB.
async function publish(s: Snapshot, mark: CombatBookmark, id: OperationId) {
  const command = bookmarkCommand(s, mark, id)
  const decision = await bookmarks.plan(s, command)
  expect(decision.touched).toEqual([command.input.subject])
  expect(decision.proposal.result.changes).toEqual([])
  expect(decision.assets).toEqual([])
  expect(decision.claim).toBeUndefined()
  const receipt = readReceipt({ ...decision.proposal, kind: 'receipt' })
  const next: Snapshot = {
    ...s, domain: decision.domain, sources: { [command.input.subject]: receipt.result.after.value },
    world: {
      ...s.world, cursor: decision.cursor, version: receipt.result.after,
      receipts: [...s.world.receipts, receipt],
    },
  }
  const restored = await decodeSave(await encodeSave(next))
  bookmarks.validate(restored)
  expect(classify(restored.world, command, false)).toEqual({ kind: 'replay', prior: receipt, changes: [] })
  expect(restored.world.cursor.random).toEqual(s.world.cursor.random)
  return restored
}

const late = { style: '迟归', step: 18 } as const

describe('G09 · 同敌交手录，不是领取凭证', () => {
  it('试影到最后一击才入录；换回照水、重看、再胜不冲掉第一次试胜依据', async () => {
    const seed = initialBookmark()
    const original = simulateFrost()
    const rematch = simulateFrost({ style: '迟归' })
    expect(readCombatArchive(seed)).toEqual({
      mark: { style: '照水', step: 24 }, reports: { original, late: null },
    })
    const midway = await publish(seed, { style: '迟归', step: 17 }, 'op:trial:17')
    expect(readCombatArchive(midway).reports.late).toBeNull()
    const won = await publish(midway, late, 'op:trial:first')
    const again = await publish(won, { style: '照水', step: 5 }, 'op:review')
    expect(readCombatArchive(again)).toEqual({
      mark: { style: '照水', step: 5 }, reports: { original, late: rematch },
    })
    const replayed = await publish(again, late, 'op:trial:second')
    expect(replayed.domain).toEqual(won.domain)
    expect(replayed.domain).toMatchObject({ reports: {
      original: { source: null, tick: 1728, foeHp: '163.2', selfHp: '0' },
      late: { source: 'op:trial:first', tick: 1392, foeHp: '0', selfHp: '1200' },
    } })
    expect(replayed.world.assets).toEqual([])
    expect(replayed.claims).toEqual({})
    expect(replayed.world.receipts.flatMap(r => r.result.facts).every(f => f.kind === 'checkpoint')).toBe(true)
  })

  it('伪造战果、删试胜、挪动试胜来源和改任意逐击量都不能通过历史复算', async () => {
    const start = initialBookmark()
    const saved = await publish(start, late, 'op:trial:win')
    const { reports } = saved.domain as { reports: { late: { events: { amount: string }[] } } }
    const edited = structuredClone(reports)
    edited.late.events[1].amount = '823.67'
    for (const candidate of [
      { ...start, domain: { style: '照水', step: 24, reports } },
      { ...saved, domain: { ...late, reports: { ...reports, late: null } } },
      { ...saved, domain: { ...late, reports: { ...reports, late: { ...reports.late, source: 'op:other' } } } },
      { ...saved, domain: { ...late, reports: edited } },
      { ...saved, domain: { ...late, reports, reward: '900' } },
    ]) {
      // Even a syntactically valid snapshot with a freshly computed checksum is insufficient.
      const wire = await decodeSave(await encodeSave(candidate))
      expect(() => readCombatArchive(wire)).toThrow('inconsistent-bookmark-history')
    }
  })

  it('遭拒绝的终局命令不是胜利；下次提交仍按原版续读', async () => {
    const start = initialBookmark()
    const command = bookmarkCommand(start, late, 'op:trial:stale')
    const refusal = readReceipt({
      kind: 'receipt', command,
      result: {
        status: 'rejected', source: command.operation, before: command.seen,
        after: command.seen, facts: [], changes: [], reason: 'source-changed',
      },
    })
    const refused = checked({ ...start, world: { ...start.world, receipts: [refusal] } })
    expect(readCombatArchive(refused)).toEqual(readCombatArchive(start))
    const resumed = await publish(refused, { style: '迟归', step: 2 }, 'op:trial:2')
    expect(readCombatArchive(resumed)).toMatchObject({ mark: { style: '迟归', step: 2 }, reports: { late: null } })
    expect(resumed.world.version.value).toBe('1')
  })
})
