import { describe, expect, it } from 'vitest'
import { readWorld, version, type WorldRecord } from '../contracts'
import { auditHistory, inspect, rebuild, type Movement } from './index'
import { me, mine, qing, sword, swordBooks } from './fixtures'
import { conflict03 } from './vectors'

// Synthetic pre-G04 records: no quantity on the command and no structured changes.
// Preserve their original event references; add a separately checked physical journal.
const { gift, loan } = swordBooks()
const label = (operation: string) => '旧命令/' + operation
const old = readWorld({ ...gift.world, receipts: gift.world.receipts.map(({ command, result }) => ({
  kind: 'receipt', command: { ...command,
    input: { ...command.input, action: label(command.operation), quantity: null } },
  result: { ...result, changes: [], facts: result.facts.map(f => ({
    ...f, knownBy: [me, qing], effect: '传闻归主，不作凭证',
  })) },
})) })
const trace: readonly Movement[] = gift.history.map(m => ({
  ...m, legacy: { commandAction: label(m.request.operation) },
}))

describe('旧 G02 回执与额外结构证据', () => {
  it('needs a separate journal bound to the exact command, operation, subject and event', () => {
    expect(auditHistory(old)).toMatchObject({ code: 'insufficient-evidence', event: 'event:入库' })
    expect(auditHistory(old, gift.history)).toMatchObject({ code: 'insufficient-evidence' })
    expect(auditHistory(old, trace)).toEqual({ ok: true, subjects: 1 })
    expect(auditHistory(old, trace.slice(1)).ok).toBe(true) // neutral foreign knowledge, not a physical source
    const bad = readWorld({ ...old, assets: [{ ...old.assets[0], title: mine }] })
    expect(auditHistory(bad, trace)).toEqual(conflict03)
    const wrong = trace.map((m, i) => i === 4 ? { ...m, legacy: { commandAction: '他笔' } } : m)
    expect(auditHistory(old, wrong)).toMatchObject({ code: 'invalid', field: 'wrong-binding' })
    expect(auditHistory(gift.world, trace)).toMatchObject({ code: 'invalid', field: 'wrong-binding' })
  })

  it('checks each surviving change and never waives a contradictory value', () => {
    const partial = (after: string): WorldRecord => readWorld({ ...old, receipts: old.receipts.map((r, i) =>
      i !== 4 ? r : { ...r, result: { ...r.result, changes: [
        { field: 'owner', subject: sword, event: 'event:赠剑', before: me, after },
      ] } }) })
    expect(auditHistory(partial(qing), trace).ok).toBe(true)
    expect(auditHistory(partial(me), trace)).toMatchObject({ code: 'conflict', field: 'changes.0.after' })
  })

  it('requires explicit evidence when a legacy loan was settled by transfer to its custodian', () => {
    const revision = version(3n)
    const last = old.receipts[4]
    const world = readWorld({ ...old, version: version(4n), receipts: [...old.receipts.slice(0, 3), {
      ...last, command: { ...last.command, seen: revision }, result: { ...last.result,
        before: revision, after: version(4n), facts: [{ ...last.result.facts[0], cause: 'event:借剑' }],
        changes: [{ field: 'owner', subject: sword, event: 'event:赠剑', before: me, after: qing }] },
    }] })
    const lastMove = trace[4]
    const settled: Movement = { ...lastMove, request: { ...lastMove.request, seen: revision },
      legacy: { commandAction: label('op:赠剑'), settledLoan: qing },
      verdict: { permitted: true, coSigners: [qing] },
      legs: [{ ...lastMove.legs[0], before: loan.history[2].legs[0].after }] }
    const history = [...trace.slice(0, 3), settled]
    const result = rebuild(world, history)
    if (!result.ok) throw new Error(JSON.stringify(result))
    expect(inspect({ world, history }, sword, qing)).toMatchObject({ owner: true, holder: true, dispose: true })
    expect(auditHistory(world, [...trace.slice(0, 3), { ...settled, verdict: { permitted: true } }]))
      .toMatchObject({ code: 'invalid', field: 'unverified-settlement' })
  })
})
