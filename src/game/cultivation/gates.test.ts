import { describe, expect, it } from 'vitest'
import { auditHistory, reconcile } from '../assets'
import {
  aspectCandidates, attemptGate, attemptMirror, attendGrowth, equippedRelics, grantRelic, grantTalisman,
  growthView, newGateBook, newGrowth, openMeridian, previewGate, recordGateProof, reserveMind, reserveQi,
  SMALL_CIRCUIT, solveMirror, spendMind, train, type GatePlan, type GateProof,
} from './index'

function firstGate() {
  return train(SMALL_CIRCUIT.reduce(openMeridian, train(newGrowth(), 146_667)), 800_000)
}

function secondGate() {
  const built = attemptGate(firstGate(), newGateBook(), {})
  return { growth: train(attendGrowth(built.growth), 59_040_000), gates: built.gates }
}

describe('G11 · 一笔受理，先验门槛、过镜再承雷', () => {
  it('小关不许代渡，缺气先于认物，门槛一识之差不能用假护持绕开', () => {
    const book = newGateBook()
    const g = firstGate()
    const fake = { guards: [{ id: 'item:空影', hit: 9 }] }
    expect(() => attemptGate(newGrowth(), book, {})).toThrow(/大关/)
    expect(() => attemptGate(reserveQi(g, 1), book, fake)).toThrow(/气不足/)
    expect(() => attemptGate(spendMind(g, g.mind - 119), book, fake)).toThrow(/关前识/)
    expect(() => attemptGate(g, book, fake)).toThrow(/实际在手/)
    expect(() => attemptGate({ ...g, opened: g.opened.slice(1) }, book, {})).toThrow(/小周天/)
  })

  it('本关预留计入门槛并可实耗，入场只查一次，预演不锁、不改、不添守一', () => {
    const g = firstGate()
    const reserved = reserveMind(spendMind(g, g.mind - 120))
    const initial = newGateBook()
    const plan = { mind: [9] }
    const preview = previewGate(reserved, initial, plan)
    expect(preview.growth).toBe(reserved)
    expect(preview.gates).toBe(initial)
    expect(preview.receipt).toMatchObject({ mindThreshold: 120, reservedAtEntry: 120, mindAtEntry: 120 })
    expect(aspectCandidates(preview.gates)).toEqual(['混元'])
    const settled = attemptGate(reserved, initial, plan)
    expect(settled.receipt).toEqual(preview.receipt)
    expect(settled.growth).toMatchObject({ mind: 110, guard: 0, r: 2, elapsedMs: 946_667 })
    expect(aspectCandidates(settled.gates)).toEqual(['混元'])
  })

  it('真正的 G04 护器挡一击，不耗真品；伪造最终持有或处所不可用', () => {
    const id = 'item:护身玉'
    const ready = grantRelic(firstGate(), id)
    const plan = { guards: [{ id, hit: 9 }] }
    const result = attemptGate(ready, newGateBook(), plan)
    expect(result.thunder?.remaining).toBe(31)
    expect(equippedRelics(result.growth)).toEqual([id])
    expect(result.growth.book).toEqual(ready.book)
    const fake = structuredClone(ready)
    const relic = fake.book.world.assets.find(a => a.subject === id)!
    Object.assign(relic, { holder: 'person:清玄' })
    expect(() => attemptGate(fake, newGateBook(), plan)).toThrow()
  })

  it('B1 首关多出的气只随落境注入一次，不向演出再收 14.85 秒', () => {
    const ready = train(firstGate(), 66_000)
    expect(ready.foundation).toBe(148)
    const projected = previewGate(ready, newGateBook(), {})
    expect(projected.gates.evidence).toEqual([])
    const built = attemptGate(ready, newGateBook(), {})
    expect(built.growth).toMatchObject({ r: 2, qi: 148, foundation: 0, elapsedMs: 1_012_667 })
    expect(built.growth.qiCarry).toEqual(ready.foundationCarry)
    expect(aspectCandidates(built.gates)).toEqual(['混元', '守一'])
    expect(() => attemptGate(ready, built.gates, {})).toThrow(/已落境/)
    expect(() => attemptGate(built.growth, built.gates, {})).toThrow()
  })

  it('合流两种真实失利，中间一股不能倒流；重来保留旧缺口和底蕴', () => {
    const { growth, gates } = secondGate()
    const full = train(growth, 11_880_000)
    expect(full.foundation).toBe(59_400)
    const failed = attemptGate(full, gates, { mirror: '即用', aspect: '混元', mind: [1] })
    expect(failed.success).toBe(false)
    expect(failed.thunder).toBeNull()
    expect(failed.mirror).toMatchObject({ supply: [3, 1, 4], need: [2, 2, 2], deficit: [0, 1, 0] })
    expect(failed.growth).toEqual(full)
    expect(failed.gates.aspect).toBeNull()
    expect(failed.gates.history.at(-1)?.mirror?.detail).toContain('中段缺 1')
    const retry = attemptGate(full, failed.gates, { mirror: '后留' })
    expect(retry.mirror).toMatchObject({ received: [2, 1, 5], deficit: [0, 1, 0] })
    expect(retry.growth).toEqual(full)
    const ok = attemptGate(full, retry.gates, { mirror: '中留', aspect: '守一' })
    expect(ok.mirror).toMatchObject({ received: [2, 2, 4], deficit: [0, 0, 0], remainder: 2 })
    expect(ok.growth).toMatchObject({ r: 4, qi: 59_400, foundation: 0 })
    expect(ok.gates.history.map(e => e.outcome)).toEqual(['落境', '镜失', '镜失', '落境'])
    expect(ok.gates.aspect).toBe('守一')
    expect(() => attemptGate(full, retry.gates, { mirror: '分用', aspect: '混元' })).toThrow(/合流/)
    expect(() => attemptGate(full, retry.gates, { mirror: '中留' })).toThrow(/选相/)
  })

  it('实符仅用一次，镜成离场可保存，另日先重查 720 识再渡', () => {
    const { growth, gates } = secondGate()
    expect(() => attemptMirror(growth, gates, '符护')).toThrow(/缺少实有护符/)
    const supplied = grantTalisman(growth, 1, 'G11-自制一符')
    const preview = previewGate(supplied, gates, { mirror: '符护', aspect: '混元' })
    expect(growthView(preview.growth).talismans).toBe(1)
    const mirror = attemptMirror(supplied, gates, '符护')
    expect(mirror.growth).toMatchObject({ r: 3, s: 2 })
    expect(mirror.gates).toMatchObject({ aspect: null, mirrored: [4] })
    expect(growthView(mirror.growth).talismans).toBe(0)
    expect(mirror.growth.book.history.length).toBe(supplied.book.history.length + 1)
    expect(auditHistory(mirror.growth.book.world, mirror.growth.book.history).ok).toBe(true)
    expect(reconcile(mirror.growth.book).ok).toBe(true)
    const under = spendMind(mirror.growth, mirror.growth.mind - 719)
    expect(() => attemptGate(under, mirror.gates, { aspect: '混元' })).toThrow(/关前识/)
    const restored = JSON.parse(JSON.stringify(mirror)) as typeof mirror
    const success = attemptGate(restored.growth, restored.gates, { aspect: '混元' })
    expect(success.mirror).toBeNull()
    expect(success.growth.r).toBe(4)
    expect(success.growth.book).toEqual(mirror.growth.book)
    // Resuming the same plan must not consume a second talisman.
    const same = attemptGate(restored.growth, restored.gates, { mirror: '符护', aspect: '混元' })
    expect(same).toEqual(success)
    expect(() => attemptMirror(restored.growth, restored.gates, '符护')).toThrow()
  })

  it('不得把镜案预演或试影凭据直接写成已过；天命护识只读受理时真实选择', () => {
    const { growth, gates } = secondGate()
    const fake = { ...gates, mirrored: [4] as const }
    expect(() => attemptGate(growth, fake, { aspect: '混元' })).toThrow(/问心记录/)
    const unconfirmed = {
      event: 'event:演', actor: growth.actor, mode: '试影', kind: '合流',
      before: [3, 1, 4], after: [2, 2, 4],
    } as const
    expect(() => attemptGate(growth, { ...gates, proofs: [unconfirmed] }, { aspect: '混元' })).toThrow(/失效/)
    const plan = { mirror: '中留', aspect: '混元', mind: [9] } as const
    expect(attemptGate(growth, gates, plan).thunder?.mindSpent).toBe(16)
    const reborn = attemptGate({ ...growth, fate: '雷劫道体' }, gates, plan)
    expect(reborn.thunder?.mindSpent).toBe(12)
    expect(reborn.growth.mind).toBe(growth.mind - 12)
  })

  it('同关实证免问心，不把另一路的量再用一次，不替本人选相', () => {
    const { growth, gates } = secondGate()
    const proof = {
      event: 'event:亲手改道', mode: '实事', actor: growth.actor, kind: '合流',
      before: [3, 1, 4], after: [2, 2, 4],
    } as const
    expect(() => recordGateProof(growth, gates, { ...proof, after: [3, 2, 4] })).toThrow()
    const proved = recordGateProof(growth, gates, proof)
    expect(() => attemptGate(growth, proved, {})).toThrow(/选相/)
    const result = attemptGate(growth, proved, { aspect: '混元' })
    expect(result.receipt).toMatchObject({ proof: proof.event, mirror: null, outcome: '落境' })
    expect(solveMirror('分用')).toMatchObject({ success: true, received: [4, 4], remainder: 1 })
    expect(solveMirror('偏用')).toMatchObject({ success: false, deficit: [0, 1] })
    const next = train(attendGrowth(result.growth), 79_200_000)
    expect(() => attemptGate(next, result.gates, { mirror: '中留' })).toThrow(/分念/)
    const dual = {
      event: 'event:一念两用', mode: '实事', actor: next.actor, kind: '分念', give: [[4, 0], [0, 3], [0, 1]],
    } as const
    expect(() => recordGateProof(next, result.gates, { ...dual, give: [[4, 0], [1, 3], [0, 1]] })).toThrow()
    const done = attemptGate(next, recordGateProof(next, result.gates, dual), { mind: [8, 9] })
    expect(done.growth).toMatchObject({ r: 5, mind: 2362 })
  })
})

describe('D3 · 一条当世实证路线，不借上界、不重复资产', () => {
  it('分念、荒泉、一尺界、换物归一、撤法比照；失败留证、重试首击、落至大乘', () => {
    const second = secondGate()
    const made = attemptGate(second.growth, second.gates, { mirror: '中留', aspect: '混元' })
    const gold = train(attendGrowth(made.growth), 79_200_000)
    const miss = attemptGate(gold, made.gates, { mirror: '偏用' })
    expect(miss.success).toBe(false)
    let current = attemptGate(gold, miss.gates, { mirror: '分用', mind: [8, 9] })
    expect(current.growth.r).toBe(5)
    const actor = current.growth.actor
    const real = { mode: '实事', actor } as const
    const path: readonly [number, GateProof, GatePlan, number][] = [
      [48, { ...real, event: 'event:泉', kind: '入世', site: '山外荒泉', divert: 2, cycles: 1, regrowth: true },
        { mind: [7, 8, 9] }, 30],
      [76, { ...real, event: 'event:界', kind: '立界', boundary: '灵台', inside: 4, outside: 2, afterClose: 3 },
        { mind: [5, 6, 7, 8, 9] }, 23],
      [74, { ...real, event: 'event:复', kind: '初境', boundary: '灵台', law: '归一',
        samples: [{ subject: '甲石', left: 1, right: 1 }, { subject: '乙石', left: 2, right: 2 }] },
        { mind: [4, 5, 6, 7, 8, 9] }, 18],
      [80, { ...real, event: 'event:撤', kind: '入法', boundary: '灵台', law: '归一', left: 2, right: 2, loss: 1, need: 3 },
        { mind: [3, 4, 5, 6, 7, 8, 9] }, 9],
    ]
    for (const [hours, proof, plan, remaining] of path) {
      const ready = train(attendGrowth(current.growth), hours * 3_600_000)
      expect(() => attemptGate(ready, current.gates, plan)).toThrow(/尚缺/)
      expect(() => recordGateProof(ready, current.gates, { ...proof, mode: '试影' })).toThrow()
      const withProof = recordGateProof(ready, current.gates, proof)
      const failed = attemptGate(ready, withProof, proof.kind === '入法' ? { mind: [1, 9] } : {})
      expect(failed.receipt.outcome).toBe('退雷')
      expect(failed.gates.proofs).toContainEqual(proof)
      expect(failed.growth).toMatchObject({
        r: ready.r, qi: ready.qi, foundation: ready.foundation,
        mind: ready.mind - (proof.kind === '入法' ? 34 : 0),
      })
      current = attemptGate(failed.growth, failed.gates, plan)
      expect(current.thunder?.hits[0]).toMatchObject({ hit: 1, before: 100 })
      expect(current.thunder?.remaining).toBe(remaining)
      expect(current.receipt.proof).toBe(proof.event)
    }
    expect(current.gates.passed).toEqual([2, 4, 5, 6, 8, 9, 10])
    expect(current.growth.r).toBe(10)
    expect(() => attemptGate(current.growth, current.gates, {})).toThrow(/九霄/)
  })
})
