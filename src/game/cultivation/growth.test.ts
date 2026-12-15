import { describe, expect, it } from 'vitest'
import { auditHistory, reconcile } from '../assets'
import { workRate } from '../time'
import {
  REALMS, SMALL_CIRCUIT, TICKS, attendGrowth, deduce, foundationCap, growthView, landGate,
  newGrowth, nextBoundaryMs, openMeridian, reserveMind, reserveQi, setCircuitPlan, setOutlet,
  setSupply, spendMind, spendQi, ticks, train, useDew, type Growth,
} from './index'

const hour = 3_600_000
const firstGate = () => train(newGrowth({ circuit: '均引' }), 946_667)
const foundation = () => landGate(firstGate())
const gold = () => landGate(train(foundation(), 59_040_000))

describe('D1 · actual prices, no extra deduction on small levels', () => {
  it('matches all numeric columns of the independent params table', () => {
    expect(REALMS.map(x => [x.rate, x.q, x.segments, x.mindGate, x.mindRate, x.mindCap,
      x.external, x.fullHours, x.familiar, x.stones])).toEqual([
      [1.5, 150, [150], 0, 0.3, 80, 0, 24, 4, 60],
      [2.25, 1800, [360, 540, 900], 120, 0.3, 300, 0, 24, 4, 60],
      [3, 34560, [34560], 0, 0.32, 560, 16, 36, 20, 90],
      [5, 237600, [47520, 71280, 118800], 720, 0.44, 1100, 16, 36, 20, 100],
      [9, 712800, [142560, 213840, 356400], 1850, 0.6, 2400, 20, 48, 28, 150],
      [14, 2419200, [483840, 725760, 1209600], 3600, 0.8, 4800, 24, 72, 36, 210],
      [24, 1728000, [1728000], 0, 1.2, 8000, 26, 96, 44, 290],
      [30, 6048000, [1209600, 1814400, 3024000], 9600, 1.4, 12500, 26, 96, 52, 320],
      [48, 12787200, [2557440, 3836160, 6393600], 14800, 2, 19000, 30, 120, 60, 420],
      [72, 20736000, [4147200, 6220800, 10368000], 21800, 2.8, 28000, 32, 144, 72, 560],
      [96, 25574400, [5114880, 7672320, 12787200], 32400, 4, 41000, 36, 168, 84, 720],
      [120, 0, [], 0, 5.2, 52000, 40, 168, 1, 900],
    ])
    expect(REALMS.map((_, i) => foundationCap(i))).toEqual([
      0, 450, 0, 59_400, 178_200, 345_600, 0, 1_512_000, 3_196_800, 5_114_880, 0, 0,
    ])
  })

  it('runs the B1 first 150, then all six real prices at 1.5/s before switching to 2.25/s', () => {
    const g = newGrowth()
    expect(nextBoundaryMs(g)).toBe(86_667)
    expect(train(g, 86_666).r).toBe(0)
    const intro = train(g, 86_667)
    expect([intro.r, intro.qi, growthView(intro).qiRate10000]).toEqual([1, 0, 15_000])
    expect(() => openMeridian(intro, '灵海')).toThrow(/可动气/)
    const auto = train(setCircuitPlan(g, '剑'), 146_667)
    const manual = ['剑骨', '锋芒', '印堂', '泥丸', '灵海', '涌泉'].reduce(openMeridian, train(g, 146_667))
    expect(auto.opened).toEqual(manual.opened)
    expect(auto.firstPath).toBe('剑')
    expect([manual.qi, manual.qiCarry, manual.natural]).toEqual([auto.qi, auto.qiCarry, auto.natural])
    expect(ticks(auto.qi, auto.qiCarry)).toBe(TICKS / 2_000n)
    expect(growthView(auto).qiRate10000).toBe(22_500)
    expect(() => openMeridian(auto, '灵海')).toThrow(/已/)
    expect(SMALL_CIRCUIT).toHaveLength(6)
  })

  it('splits millisecond-for-millisecond at 360, 540, 900; G03 offline attention is never refreshed implicitly', () => {
    const g = newGrowth({ circuit: '气' })
    const pieces = [86_666, 1, 60_000, 159_999, 1, 239_999, 1, 399_999, 1]
    const states: Growth[] = [g]
    for (const dt of pieces) states.push(train(JSON.parse(JSON.stringify(states.at(-1))), dt))
    const last = states.at(-1)!
    expect(last).toEqual(train(g, 946_667))
    expect(states.slice(4).map(s => [s.s, s.qi])).toEqual([
      [0, 359], [1, 0], [1, 539], [2, 0], [2, 899], [2, 900],
    ])
    expect(ticks(last.foundation, last.foundationCarry)).toBe(TICKS / 2_000n)
    expect(last.mind).toBe(294)
    expect(last.attention.lastActive.value).toBe('0')
  })

  it('does not let a hard reservation fund an automatic threshold or an ordinary gate', () => {
    const before = reserveQi(train(newGrowth({ circuit: '均引' }), 300_000), 30)
    const held = train(before, 10_000)
    expect([held.s, held.qi, held.lockedQi]).toEqual([0, 360, 30])
    const released = reserveQi(held, 0)
    expect([released.s, released.qi]).toEqual([1, 0])
    const full = reserveQi(firstGate(), 1)
    expect(() => landGate(full)).toThrow()
    expect(landGate(reserveQi(full, 0)).r).toBe(2)
  })

  it('matches the D1 筑基 example: two condensed segments, then 91,000 liquid and 27,800 missing', () => {
    const start = foundation()
    expect(nextBoundaryMs(start)).toBe(11_520_000)
    const advanced = train(start, 11_520_000 + 9_504_000 + 14_256_000 + 18_200_000)
    const view = growthView(advanced)
    expect([advanced.r, advanced.s, view.condensed, advanced.qi, view.gapQi])
      .toEqual([3, 2, 118_800, 91_000, 27_800])
    expect(advanced.mind).toBe(1_100)
    expect(advanced.mindCarry.numerator).toBe('0')
  })

  it('locks only actual mind, refills toward the accepted threshold and rejects inference 70 short', () => {
    const start = reserveMind(train(foundation(), 11_520_000), 600)
    expect(growthView(start).lockedMind).toBe(560)
    const full = train(start, 1_300_000)
    const ready = spendMind(full, 370)
    expect(ready.mind).toBe(730)
    const first = deduce(ready)
    expect([first.mind, first.insight, growthView(first).availableMind]).toEqual([630, 1, 30])
    expect(() => deduce(first)).toThrow(/70/)
    expect(first.mind).toBe(630)
    expect(reserveMind(first, 0).mind).toBe(630)
    expect(() => reserveMind(first, 721)).toThrow()
  })

  it('splits full, half, quarter and rest time without inventing participation or resetting P', () => {
    const g = newGrowth() // pause at a manual decision, avoiding issuance of unrequested goods
    const direct = train(g, 170 * hour)
    const split = [24 * hour - 1, 1, 48 * hour, 96 * hour, 2 * hour].reduce(train, g)
    expect(split).toEqual(direct)
    expect(direct.attention.effective.value).toBe(String(72 * hour))
    expect(workRate(direct.attention, direct.attention.settledAt)).toBe(0)
    const resumed = attendGrowth(direct)
    expect(workRate(resumed.attention, resumed.attention.settledAt)).toBe(4)
    expect(() => train(g, -1)).toThrow()
    expect(() => train(g, 1.5)).toThrow()
    expect(() => train(g, Number.MAX_SAFE_INTEGER + 1)).toThrow()
  })
})

describe('D1 · no double use of foundation, dew and tempering', () => {
  it('preserves the exact G04 source, split boundaries and the 6h 金丹 example', () => {
    const ready = train(gold(), 22 * hour)
    const single = train(ready, 6 * hour)
    const split = [19_799_999, 2, 599_999, 599_993, 7, 600_000].reduce(train, ready)
    expect(split).toEqual(single)
    expect([single.qi, single.foundation, growthView(single).dewCount]).toEqual([356_400, 178_200, 3])
    expect(auditHistory(single.book.world, single.book.history).ok).toBe(true)
    expect(reconcile(single.book).ok).toBe(true)
    expect(() => useDew(single)).toThrow(/缺口/)
    const landed = landGate(single)
    expect([landed.r, landed.qi, landed.foundation, growthView(landed).dewCount]).toEqual([5, 178_200, 0, 0])
    expect(() => landGate(landed)).toThrow()
    expect(() => useDew(landed)).toThrow(/可用凝露/)
  })

  it('refills from foundation first; only the remaining gap accepts a drop, with no second return', () => {
    const g = train(gold(), 28 * hour)
    const refill = spendQi(g, 50_000)
    expect([refill.qi, refill.foundation]).toEqual([356_400, 128_200])
    const lower = spendQi(refill, 130_000)
    expect([lower.qi, lower.foundation]).toEqual([354_600, 0])
    const twice = useDew(useDew(lower))
    expect([twice.qi, twice.foundation, growthView(twice).dewCount]).toEqual([356_400, 0, 1])
    expect(twice.natural).toEqual(g.natural)
    expect(twice.dewResidue).toEqual(g.dewResidue)
    expect(() => useDew(twice)).toThrow()
    expect(reconcile(twice.book).ok).toBe(true)
  })

  it('charges a starter drop only for nourishment and gives no direct opening acceleration', () => {
    const g = newGrowth()
    expect(growthView(g).starterDew).toBe(3)
    expect(() => useDew(g)).toThrow()
  })

  it('separates the two outlets, caps natural tempering at 24 per row and follows 0.12x/(24+x)', () => {
    const goldFull = train(gold(), 22 * hour)
    const body = train(setOutlet(goldFull, '淬体'), 6 * hour)
    const view = growthView(body)
    expect([body.voluntary, view.dewCount, view.naturalByRow[4]]).toEqual([3, 0, 24])
    expect(view.bodyCount).toBe(view.naturalCount + 3)
    expect(view.bodyBonus).toBe(0.12 * view.bodyCount / (24 + view.bodyCount))
    const mixed = train(setOutlet(train(body, 300_000), '凝露'), 300_000)
    expect([mixed.voluntary, growthView(mixed).dewCount]).toEqual([3, 0])
    expect(train(setOutlet(mixed, '淬体'), 300_000).voluntary).toBe(4)
  })

  it('never multiplies separate point sources or allows a pre-foundation bonus', () => {
    const infant = setSupply(newGrowth(), { guidance: 10, environment: 12, practice: 12, medicine: 20, mindBonus: 80 })
    expect(growthView(infant).qiRate10000).toBe(15_000)
    expect(growthView(infant).external).toBe(0)
    expect(growthView(infant).mindRate10000).toBe(3_000)
    expect(() => setSupply(infant, { guidance: 11 })).toThrow()
  })
})
