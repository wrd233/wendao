import { describe, expect, it } from 'vitest'
import {
  carry, deduce, growthView, newGateBook, newGrowth, restoreGateBook, setSupply, spendMind, spendQi, ticks,
} from '../cultivation'
import {
  advanceRebirth, amendRoad, benchmarkRoad, chooseRebirthFate, confirmRebirth, familiarPercent,
  insightCount, newRebirth, previewRebirth, specifyRebirthFate, type MirrorPlan,
} from './index'

// Controlled E2 counterfactuals. rebirth.test.ts separately earns 5.0 from a fresh character.
function second(r = 5, s = 0, options: MirrorPlan = {}) {
  const old = [2, 4, 5, 6, 8, 9, 10].filter(x => x <= r).reduce(
    (book, target) => restoreGateBook(book, target), newGateBook(),
  )
  const first = newRebirth({ ...newGrowth(), r, s }, old)
  return confirmRebirth(first, previewRebirth(first, { startEarly: true, ...options }))
}

describe('E2 · 气入本段，识只用来验旧关', () => {
  it('每行倍率与四次理解是两个独立因素，重走同阶无新因子', () => {
    expect(Array.from({ length: 11 }, (_, r) => familiarPercent(r, 0)))
      .toEqual([400, 400, 2000, 2000, 2800, 3600, 4400, 5200, 6000, 7200, 8400])
    expect([5, 6, 7, 8, 9, 10].map(r => insightCount({ r, s: 0 }))).toEqual([0, 1, 1, 2, 3, 4])
    expect(familiarPercent(10, 4)).toBe(23_520)
    expect(() => familiarPercent(11, 0)).toThrow()
    expect(() => familiarPercent(0, 5)).toThrow()
    expect(() => second(5, 0, { target: { r: 5, s: 1 } })).toThrow(/止境/)
    expect(() => second(5, 0, { target: { r: 2, s: 1 } })).toThrow(/止境/)
  })

  it.each([
    [5, 0, 0, 6_017_240, 1.6715],
    [5, 1, 0, 6_977_240, 1.9381],
    [5, 2, 0, 8_417_240, 2.3381],
    [10, 2, 4, 9_412_957, 2.615],
  ])('真实达到 %i.%i；k=%i；按段上取整到第 %i 毫秒', (r, s, k, time, hours) => {
    const { recoveredAtMs, steps } = benchmarkRoad(r, s)
    expect(recoveredAtMs).toBe(time)
    expect(time / 3_600_000).toBeCloseTo(hours, 3)
    const initial = second(r, s, { emptyBoundary: true, useLaw: true })
    const last = advanceRebirth(initial, time - 1)
    expect(last.road?.recoveredAtMs).toBeNull()
    const reached = advanceRebirth(last, 1)
    expect(reached.growth).toMatchObject({ r, s, qi: 0, foundation: 0, fate: null })
    expect(reached.road).toMatchObject({
      k, elapsedMs: time, recoveredAtMs: time, status: 'recovered', protectedMind: 0, investedQi: 0,
    })
    expect(reached.road?.steps).toStrictEqual(steps)
    if (r === 5 && s === 2) expect(steps.at(-1)?.qi).toBe(725_760)
    const total = time + 45_123
    const whole = advanceRebirth(initial, total)
    const boundaries = new Set([1, 5, 58_897, 109_123, 780_001, time - 11, total])
    for (const step of steps) for (const delta of [-1, 0, 1]) boundaries.add(step.elapsedMs + delta)
    let sliced = initial, prior = 0
    for (const at of [...boundaries].sort((a, b) => a - b)) {
      sliced = advanceRebirth(JSON.parse(JSON.stringify(sliced)), at - prior)
      prior = at
    }
    expect(JSON.stringify(sliced)).toBe(JSON.stringify(whole))
    expect(whole.growth.qi).toBe(r === 5 ? 631 : 4_331) // only base-rate time after arrival
    expect(whole.fate).toEqual(initial.fate)
    expect(whole.fruit).toBe(initial.fruit)
    expect(whole.growth.book).toEqual(initial.growth.book)
  })

  it('所有十六种可能的首次旧峰均在一至三小时，末点实到而非估算', () => {
    const peaks = [5, 6, 7, 8, 9, 10].flatMap(r => (r === 6 ? [0] : [0, 1, 2]).map(s => ({ r, s })))
    expect(peaks).toHaveLength(16)
    for (const peak of peaks) {
      const result = benchmarkRoad(peak.r, peak.s)
      expect(result.recoveredAtMs).toBeGreaterThan(3_600_000)
      expect(result.recoveredAtMs).toBeLessThan(10_800_000)
      expect(result.steps.at(-1)?.to).toEqual(peak)
    }
  })

  it('旧筑基关前约 81 真识，不能用受护部分推演，自动验明即释放', () => {
    const beginning = second()
    const prior = advanceRebirth(beginning, 236_666)
    const { growth, road } = prior
    // 10 + 236.666 × 0.3 = 80.9998; even this near the line only 80 are spendable.
    expect(growth).toMatchObject({ r: 1, s: 2, mind: 80, qi: 0 })
    expect(ticks(growth.mind, growth.mindCarry)).toBe(323_999_200_000n)
    expect(road?.investedQi).toBe(899)
    expect(ticks(road!.protectedMind, road!.mindCarry) + ticks(growth.mind, growth.mindCarry)).toBe(ticks(120))
    expect(growthView(growth).availableMind).toBe(80)
    expect(() => spendMind(growth, 81)).toThrow()
    expect(() => deduce(growth)).toThrow()
    expect(() => spendQi(growth, 1)).toThrow()
    const passed = advanceRebirth(prior, 1)
    expect(passed.growth).toMatchObject({ r: 2, mind: 81, qi: 0 })
    expect(ticks(passed.growth.mind, passed.growth.mindCarry)).toBe(324_000_400_000n)
    expect(passed.road!.protectedMind).toBe(0)
    expect(passed.road!.mindCarry).toEqual(carry(0n))
    expect(passed.road!.steps.at(-1)).toMatchObject({ kind: '过关', elapsedMs: 236_667, qi: 900 })
    expect(growthView(passed.growth).naturalCount).toBe(0)
  })

  it('主动花掉最后一识后，够气不偷过；等识的 833 毫秒只有普通气进底蕴', () => {
    const edge = advanceRebirth(second(), 236_666)
    const paid = { ...edge, growth: spendMind(edge.growth, 1) }
    const waiting = advanceRebirth(paid, 833)
    expect(waiting.growth.r).toBe(1)
    expect(waiting.road!.investedQi).toBe(900)
    expect(ticks(waiting.growth.foundation, waiting.growth.foundationCarry)).toBe(7_488_000_000n)
    const passed = advanceRebirth(waiting, 1)
    expect(passed).toEqual(advanceRebirth(paid, 834))
    expect(passed.growth.r).toBe(2)
    expect(ticks(passed.growth.qi, passed.growth.qiCarry)).toBe(7_497_000_000n)
    expect(passed.road?.protectedMind).toBe(0)
  })

  it('短返未定命只能走已许自修，择命不补给；未勾选仍从落笔时计复境钟', () => {
    const early = second(), waiting = second(5, 0, { startEarly: false })
    const fast = advanceRebirth(early, 240_000)
    expect(fast.growth).toMatchObject({ r: 2, fate: null })
    expect(fast.fate?.seats).toEqual(early.fate?.seats)
    expect(fast.road?.status).toBe('running')
    const quiet = advanceRebirth(waiting, 240_000)
    expect(quiet.road).toMatchObject({ elapsedMs: 240_000, status: 'await-fate', steps: [] })
    expect(quiet.growth).toMatchObject({ qi: 20, mind: 10, r: 0, s: 0, fate: null })
    const chosen = chooseRebirthFate(quiet, quiet.fate!.seats[0].fate)
    expect(chosen.road?.status).toBe('running')
    expect(advanceRebirth(chosen, 6_017_240).road?.recoveredAtMs).toBe(6_257_240)
    const traveler = specifyRebirthFate(fast, '岁华行者')
    expect(traveler.growth.mind).toBe(fast.growth.mind)
    expect(traveler.road).toEqual(fast.road)
    expect(traveler.growth.attention.limit.value).toBe(String(42 * 3_600_000))
    expect(() => advanceRebirth({ ...early, growth: setSupply(early.growth, { fuel: '普通' }) }, 1)).toThrow()
    expect(() => advanceRebirth(early, -1)).toThrow()
  })

  it('未悟新相停丹前，换回旧相后只注入一次底蕴，不重凝已付的段', () => {
    const pending = second(5, 0, { aspect: '清明' })
    expect(pending.road?.status).toBe('await-fate')
    const running = chooseRebirthFate(pending, pending.fate!.seats[0].fate)
    const paused = advanceRebirth(running, 3_193_667)
    expect(paused.road).toMatchObject({ status: 'blocked', investedQi: 118_800 })
    expect(paused.growth).toMatchObject({ r: 3, s: 2, foundation: 25, qi: 0 })
    expect(paused.gates.aspect).toBeNull()
    const fixed = amendRoad(paused, { aspect: '混元' })
    const after = advanceRebirth(fixed, 1_000)
    expect(after.growth).toMatchObject({ r: 4, s: 0, qi: 0, foundation: 0 })
    expect(after.road?.investedQi).toBe(277) // 25 injected + 9 × 28
    expect(after.gates.aspect).toBe('混元')
    expect(after.road?.steps.filter(step => step.to.r === 4)).toHaveLength(1)
    expect(() => amendRoad(after, { aspect: '天雷' })).toThrow()
  })

  it('空辟与旧法均须预选，不代迁居民；熟路到止境即撤，不得替人飞升', () => {
    const high = second(10, 2)
    const stopped = advanceRebirth(high, 10_800_000)
    expect(stopped.growth).toMatchObject({ r: 8, s: 2 })
    expect(stopped.road).toMatchObject({ status: 'blocked', recoveredAtMs: null })
    expect(stopped.road?.reason).toContain('空辟')
    expect(stopped.growth.foundation).toBeGreaterThan(0)
    const arranged = amendRoad(stopped, { startEarly: true, emptyBoundary: true, useLaw: true })
    const restored = advanceRebirth(arranged, 3_600_000)
    expect(restored.road?.status).toBe('recovered')
    expect(restored.growth.r).toBe(10)
    expect(restored.gates.passed).toEqual([2, 4, 5, 6, 8, 9, 10])
    expect(restored.gates.proofs).toHaveLength(0)
    expect(restored.growth.book).toEqual(high.growth.book)
  })

  it('依赖某命格的安排不能提前启动，改约不消耗或重抽', () => {
    const input = second(5, 0, { needsFate: '岁华行者' })
    expect(input.road?.status).toBe('await-fate')
    const other = input.fate!.seats.find(s => s.fate !== '岁华行者')!
    const picked = chooseRebirthFate(input, other.fate)
    expect(picked.road?.status).toBe('blocked')
    const amended = amendRoad(picked, { target: { r: 2, s: 0 } })
    const result = advanceRebirth(amended, 240_000)
    expect(result.fate).toEqual(picked.fate)
    expect(result.growth.r).toBe(2)
    expect(result.road?.recoveredAtMs).toBe(236_667)
    expect(result.growth.qi).toBe(9)
    expect(result.road?.protectedMind).toBe(0)
  })
})
