import { describe, expect, it } from 'vitest'
import {
  attendGrowth, deepen, growthView, landGate, meridianBenefits,
  newGrowth, openMeridian, reserveQi, setCycle, setPattern, setRoute, setSupply,
  spendMind, train,
} from './index'

const foundation = () => landGate(train(newGrowth({ circuit: '识' }), 946_667))
const gold = () => landGate(train(foundation(), 59_040_000))

describe('D1 · real meridian choices and actual costs', () => {
  it('requires both branches for 少阴 and never spends 47,520 already condensed or 500 reserved', () => {
    const first = train(foundation(), 11_520_000 + 9_504_000 + 982_000)
    const branch = ['手太阴', '手阳明'].reduce(openMeridian, first)
    expect(() => openMeridian(branch, '少阴')).toThrow(/前置/)
    const both = ['足太阴', '足阳明'].reduce(openMeridian, branch)
    const locked = reserveQi(both, 500)
    expect([growthView(locked).condensed, locked.qi, growthView(locked).freeQi]).toEqual([47_520, 1_500, 1_000])
    expect(() => openMeridian(locked, '少阴')).toThrow(/可动气/)
    const after = openMeridian(train(locked, 90_000), '少阴')
    expect([growthView(after).condensed, after.qi, after.lockedQi]).toEqual([47_520, 500, 500])
  })

  it('charges all twelve regular channels and 命门 once; land bonus requires available land', () => {
    const g = train(foundation(), 3_000_000)
    const regular = ['命门', '足太阴', '手太阴', '手阳明', '足阳明', '少阴', '厥阴'].reduce(openMeridian, g)
    expect(regular.qi).toBe(1_740)
    expect(meridianBenefits(regular)).toMatchObject({
      mindBonus: 8, attackSpeed: 5, lifeBonus: 10, conversion: 6, relativeDrop: 5,
    })
    expect(growthView(regular).external).toBe(0)
    expect(growthView(setSupply(regular, { environment: 8 })).external).toBe(10)
    expect(() => openMeridian(regular, '命门')).toThrow()
  })

  it('opens the four extraordinary groups early only with 脉道二阶 and keeps exactly one active cycle', () => {
    const initial = setCycle(train(foundation(), 10_000_000), '剑脉')
    expect(meridianBenefits(initial).cycle).toBeNull()
    expect(() => openMeridian(initial, '冲带')).toThrow(/脉道/)
    const g = setSupply(initial, { meridianRank: 2 })
    const partial = ['冲带', '维脉'].reduce(openMeridian, g)
    expect(() => openMeridian(partial, '任督大周天')).toThrow(/前置/)
    const full = ['跷脉', '任督大周天'].reduce(openMeridian, partial)
    expect(full.qi).toBe(1_900)
    expect(meridianBenefits(setRoute(full, '运剑'))).toMatchObject({
      shield: 6, returnSpeed: 8, capacityBonus: 10, firstStrike: 6, returnAdvanceMs: 250,
      returnDelayMs: 350, penetration: 6, cycle: '剑脉',
    })
    const collection = setCycle(full, '聚灵')
    expect(meridianBenefits(collection)).toMatchObject({ mindBonus: 12, penetration: 0 })
    expect(growthView(collection).external).toBe(4)
    expect(meridianBenefits(setCycle(full, '霸体'))).toMatchObject({ lifeBonus: 10, earlyStop: true })
    expect(meridianBenefits(setCycle(full, '雷神'))).toMatchObject({ relay: true, skillRecovery: 8 })
    expect(setCycle(full, '雷神').opened).toEqual(full.opened)
  })

  it('charges qi and mind atomically on deepening; replacement only redistributes the paid points', () => {
    const prepared = train(gold(), 1_000_000)
    expect(() => deepen(prepared)).toThrow()
    const ready = ['手太阴', '手阳明'].reduce(openMeridian, prepared)
    const empty = spendMind(ready, ready.mind - 44)
    const snapshot = JSON.stringify(empty)
    expect(() => deepen(empty)).toThrow(/还差 1/)
    expect(JSON.stringify(empty)).toBe(snapshot)
    const paid = deepen(ready)
    expect([ready.qi - paid.qi, ready.mind - paid.mind]).toEqual([2_400, 45])
    const shift = setPattern(paid, '剑')
    expect(meridianBenefits(shift)).toMatchObject({ qiPattern: 0.25, swordPattern: 1, mindPattern: 0.25 })
    expect([paid.qi, paid.mind]).toEqual([shift.qi, shift.mind])
    expect(growthView(shift).qiRateMicro).toBe(9_022_500)
  })

  it('halves deepening from the eleventh purchase, stops at 15 points and caps internal improvement at 32', () => {
    let g = gold()
    for (const h of [22, 48, 76, 74]) g = landGate(train(attendGrowth(g), h * 3_600_000))
    g = train(attendGrowth(g), 80 * 3_600_000)
    g = ['足太阴', '足阳明'].reduce(openMeridian, g)
    const before = g.qi
    for (let n = 1; n <= 20; n++) {
      g = deepen(g)
      if (n === 11) expect(meridianBenefits(g).qiPattern).toBe(10.5)
    }
    expect(before - g.qi).toBe(6_888_000)
    expect(meridianBenefits(g).qiPattern).toBe(15)
    expect(() => deepen(g)).toThrow()
    const max = setSupply(setRoute(g, '聚气'), { practice: 12, guidance: 10 })
    expect(growthView(max).internal).toBe(32)
  })

  it('computes additive mind rate and capacity caps; changing direction grants no stock', () => {
    expect(() => setRoute(newGrowth(), '聚气')).toThrow()
    const g = foundation()
    const directed = setRoute(g, '凝神')
    expect(growthView(directed).mindRate10000).toBe(3_840)
    expect(meridianBenefits(directed).fireAdvanceMs).toBe(5_000)
    expect(directed.mind).toBe(g.mind)
    const max = setSupply(directed, { mindBonus: 80, capacityBonus: 100 })
    expect([growthView(max).mindRate10000, growthView(max).mindCap]).toEqual([5_760, 896])
    const full = train(max, 1_500_000)
    expect(full.mind).toBe(896)
    const clamped = setSupply(full, { capacityBonus: 0 })
    expect([clamped.mind, clamped.mindCarry.numerator]).toEqual([560, '0'])
  })
})
