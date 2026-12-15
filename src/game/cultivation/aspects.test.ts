import { describe, expect, it } from 'vitest'
import {
  ASPECTS, aspectCandidates, aspectOptions, attemptGate, newGateBook, newGrowth, openMeridian,
  recordAspect, restoreGateBook, SMALL_CIRCUIT, train, type Aspect, type AspectEvidence,
} from './index'

describe('D2 · 凝丹不是选性格', () => {
  const g = newGrowth()
  const witness = { actor: g.actor, mode: '实事' } as const
  const cases: readonly [Aspect, AspectEvidence][] = [
    ['剑心', { ...witness, event: 'event:1', kind: '回锋', beforeMs: 1600, afterMs: 1400, secondHits: 1 }],
    ['天雷', { ...witness, event: 'event:2', kind: '传导', from: '甲', to: '乙', power: 20 }],
    ['五行', { ...witness, event: 'event:3', kind: '相生', from: '水', to: '木', flow: 1, checked: '改向' }],
    ['长青', { ...witness, event: 'event:4', kind: '留株', kept: 'item:种株', harvested: 'batch:新收', yield: 1 }],
    ['和鸣', { ...witness, event: 'event:5', kind: '交接', beforeMs: 0, afterMs: 100, peer: 'person:清玄', reply: 'event:回信' }],
    ['识用', { ...witness, event: 'event:6', kind: '异用', subject: 'item:旧鳞', normal: '温剑', applied: '补船', output: 1 }],
    ['清明', { ...witness, event: 'event:7', kind: '辨迹', signs: ['雾', '涌'], guess: '涨', result: '落', atMs: 1, observedMs: 2 }],
    ['守一', { ...witness, event: 'event:8', kind: '护断', by: '朴素外物', threat: 3, endured: 3 }],
    ['长青', { ...witness, event: 'event:9', kind: '连护', prepared: 'item:护符', phases: 2 }],
    ['识用', { ...witness, event: 'event:10', kind: '挽回', batch: 'batch:将损', atRisk: 53, saved: 28 }],
  ]

  it.each(cases)('%s 的真实支路保留出处，不让预演、试影或别人代开', (name, proof) => {
    const base = newGateBook()
    const updated = recordAspect(g, base, proof)
    expect(aspectCandidates(base)).toEqual(['混元'])
    expect(aspectCandidates(updated)).toEqual(['混元', name])
    expect(aspectOptions(updated)[1]).toMatchObject({ name, event: proof.event, learned: false, chosen: false })
    expect(() => recordAspect(g, base, { ...proof, mode: '试影' })).toThrow()
    expect(() => recordAspect(g, base, { ...proof, mode: '预演' })).toThrow()
    expect(() => recordAspect(g, base, { ...proof, actor: 'person:旁人' })).toThrow()
    expect(() => recordAspect(g, updated, proof)).toThrow()
  })

  it('无第二段命中、跳回同一目标、事后补断均不成证', () => {
    const w = { ...witness, event: 'event:错' } as const
    const bad: AspectEvidence[] = [
      { ...w, kind: '回锋', beforeMs: 1200, afterMs: 900, secondHits: 0 },
      { ...w, kind: '回锋', beforeMs: 900, afterMs: 900, secondHits: 2 },
      { ...w, kind: '传导', from: '甲', to: '甲', power: 2 },
      { ...w, kind: '辨迹', signs: ['雾', '涌'], guess: '涨', result: '涨', atMs: 3, observedMs: 2 },
      { ...w, kind: '挽回', batch: 'batch:危', atRisk: 12, saved: 13 },
    ]
    for (const fact of bad) expect(() => recordAspect(g, newGateBook(), fact)).toThrow()
  })

  it('实证可并列，只有亲选一相终身有效，重修只认已悟', () => {
    const ready = train(SMALL_CIRCUIT.reduce(openMeridian, train(g, 146_667)), 800_000)
    const built = attemptGate(ready, newGateBook(), { mind: [9] })
    const gate = train(built.growth, 59_040_000)
    expect(() => attemptGate(gate, built.gates, { mirror: '中留', aspect: '剑心' })).toThrow()
    const all = cases.reduce((book, [, proof]) => recordAspect(gate, book, proof), built.gates)
    expect(aspectCandidates(all)).toHaveLength(9)
    expect(aspectCandidates(all)[1]).toBe('识用')
    for (const aspect of Object.keys(ASPECTS) as Aspect[]) {
      const result = attemptGate(gate, all, { mirror: '中留', aspect })
      expect(result.gates).toMatchObject({ aspect, learned: [aspect] })
      expect(() => attemptGate(gate, result.gates, { mirror: '中留', aspect: '混元' })).toThrow()
      const reborn = newGateBook(result.gates.learned)
      expect(reborn.aspect).toBeNull()
      expect(reborn.evidence).toHaveLength(0)
      const restored = restoreGateBook(reborn, 4, aspect)
      expect(restored.aspect).toBe(aspect)
      expect(restoreGateBook(restored, 4, aspect)).toBe(restored)
      expect(() => restoreGateBook(restored, 4, aspect === '混元' ? '天雷' : '混元')).toThrow()
    }
    expect(() => restoreGateBook(newGateBook(), 4, '剑心')).toThrow()
    expect(() => restoreGateBook(newGateBook(), 11)).toThrow()
  })
})
