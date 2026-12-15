import { describe, expect, it } from 'vitest'
import { attemptGate, newGateBook, newGrowth, proposeAspectEffect, restoreGateBook, train, type AspectUse } from './index'

describe('凝丹实用提案：机会来自上游，实耗与领取需同笔提交', () => {
  const first = train(newGrowth({ circuit: '均引' }), 946_667)
  const built = attemptGate(first, newGateBook(), {})
  const pending = train(built.growth, 59_040_000)
  const g = attemptGate(pending, built.gates, { mirror: '中留', aspect: '混元' }).growth
  const w = { event: 'event:本次', mode: '实事', actor: g.actor } as const
  const cases: readonly [AspectUse, object][] = [
    [{ ...w, aspect: '混元', method: '试招', nextMethod: '试招', sameProcess: false, use: '减识', cost: 123 }, { tenths: 123 }],
    [{ ...w, aspect: '剑心', effectiveReturns: 4, additional: false, sword: true }, { returnPercent: 55, countsAsReturn: false }],
    [{ ...w, aspect: '天雷', targets: 2, returned: false, stored: true, atMs: 5000, lastMs: 1000 }, { initialPercent: 35, clearStored: true }],
    [{ ...w, aspect: '五行', source: '泉', storedSource: '泉', storedMs: 120000, stepMs: 10000, interrupted: true }, { steps: 1, restMs: 110000 }],
    [{ ...w, aspect: '长青', target: '旧株', reservedDrops: 2, oldTarget: null }, { durationPercent: 120 }],
    [{ ...w, aspect: '和鸣', partnerExtensionMs: 400 }, { extensionMs: 400, extraCasts: 0 }],
    [{ ...w, aspect: '识用', batch: 'batch:药泥', free: 3, firstExpiry: true, slots: 11, activeSeal: false }, { slots: 2, durationPercent: 120 }],
    [{ ...w, aspect: '清明', primary: '砂塞', alternative: '潮急', condition: '下游涨', exclusive: true }, { alternative: '潮急' }],
    [{ ...w, aspect: '守一', firstGuard: true, hit: 2, input: 14, needed: 5 }, { forHit: 3, amount: 2 }],
  ]

  function restored(aspect: AspectUse['aspect']) {
    return restoreGateBook(newGateBook([aspect]), 4, aspect)
  }

  it.each(cases)('%o 仅在已凝成相且本次未领取时给出受限结果', (entry, expected) => {
    const gates = restored(entry.aspect)
    const proposal = proposeAspectEffect(g, gates, entry)
    expect(proposal?.effect).toMatchObject(expected)
    expect(proposeAspectEffect(pending, gates, entry)).toBeNull()
    expect(proposeAspectEffect(g, gates, { ...entry, mode: '试影' })).toBeNull()
    expect(proposeAspectEffect(g, newGateBook(), entry)).toBeNull()
    expect(proposeAspectEffect(g, gates, entry, { [proposal!.claim]: 'op:已结' })).toBeNull()
  })

  it('同一循环不能既省识又护身，试封也不能换一趟再领', () => {
    const use = { ...w, aspect: '混元', method: '炉', nextMethod: '炉', sameProcess: false, use: '减识', cost: 400 } as const
    const discount = proposeAspectEffect(g, restored('混元'), use)!
    expect(discount.effect).toMatchObject({ tenths: 200 })
    const shield = proposeAspectEffect(g, restored('混元'), { ...use, use: '护身' })!
    expect(shield.effect).toMatchObject({ baseHpPercent: 5 })
    expect(shield.claim).toBe(discount.claim)
    const seal = { ...w, aspect: '识用', batch: 'batch:泥', firstExpiry: true, free: 2, activeSeal: false, slots: null } as const
    const attempt = proposeAspectEffect(g, restored('识用'), seal)!
    expect(attempt.effect).toMatchObject({ slots: 1 })
    expect(proposeAspectEffect(g, restored('识用'), { ...seal, event: 'event:另一次' }, { [attempt.claim]: 'op:封' })).toBeNull()
  })

  it('拦住同工序返还、追加再触发、冷却内再传、超存、跨株借用、无剩留护', () => {
    const rejected: AspectUse[] = [
      { ...w, aspect: '混元', method: '炉', nextMethod: '炉', sameProcess: true, use: '减识', cost: 10 },
      { ...w, aspect: '剑心', effectiveReturns: 4, additional: true, sword: true },
      { ...w, aspect: '天雷', targets: 2, returned: false, stored: true, atMs: 4999, lastMs: 1000 },
      { ...w, aspect: '天雷', targets: 1, returned: false, stored: true, atMs: 9000, lastMs: null },
      { ...w, aspect: '五行', source: '泉', storedSource: '泉', storedMs: 120001, stepMs: 10000, interrupted: true },
      { ...w, aspect: '长青', target: '新株', reservedDrops: 1, oldTarget: '旧株' },
      { ...w, aspect: '和鸣', partnerExtensionMs: -1 },
      { ...w, aspect: '识用', batch: 'batch:药泥', free: 0, firstExpiry: true, slots: 11, activeSeal: false },
      { ...w, aspect: '清明', primary: '潮急', alternative: '潮急', condition: '下游涨', exclusive: true },
      { ...w, aspect: '守一', firstGuard: true, hit: 2, input: 10, needed: 10 },
    ]
    for (const entry of rejected) expect(proposeAspectEffect(g, restored(entry.aspect), entry)).toBeNull()
  })
})
