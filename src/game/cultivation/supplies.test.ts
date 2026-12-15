import { describe, expect, it } from 'vitest'
import { auditHistory, reconcile } from '../assets'
import {
  STONE_UNITS, closeFuel, equippedRelics, fuelQuote, grantRelic, grantStones, grantTalisman,
  growthView, landGate, newGrowth, nourish, setRoute, setSupply, ticks, train, useTalisman,
} from './index'

function first(stones = 75) {
  return landGate(train(newGrowth({ stones, circuit: '均引' }), 946_667))
}

function infant() {
  return landGate(train(landGate(train(first(), 59_040_000)), 79_200_000))
}

describe('D1 · actual G04 lots and prepaid fuel', () => {
  it('reproduces 元婴 22+24, half-rate ordinary burn, full-hour price and exact G04 history under splits', () => {
    const g = setSupply(setRoute(infant(), '聚气'), {
      guidance: 3, practice: 8, environment: 8, medicine: 12, fuel: '普通', borrowed: 12,
    })
    const v = growthView(g)
    expect([v.internal, v.free, v.drug, v.fuel, v.extra, v.qiRate10000]).toEqual([22, 8, 12, 4, 0, 204_400])
    expect(fuelQuote(g)).toEqual({ points: 4, duration: 900_000, required: 7 })
    expect(g.batch).toBeNull()
    const single = train(g, 3_600_000)
    const split = [1, 99_999, 799_999, 1, 1_800_003, 899_997].reduce(train, g)
    expect(split).toEqual(single)
    const after = growthView(single)
    expect(ticks(single.qi, single.qiCarry) - ticks(g.qi, g.qiCarry)).toBe(ticks(73_584))
    expect([after.stoneCount, after.lockedStones, after.fuelRemainder]).toEqual([48, 0, 0.75])
    expect(single.book.history.filter(m => m.request.action.kind === 'reserve')).toHaveLength(4)
    expect(auditHistory(single.book.world, single.book.history).ok).toBe(true)
    expect(reconcile(single.book).ok).toBe(true)
  })

  it('locks exactly one quarter-hour and releases only the unspent share upon interruption', () => {
    const g = setSupply(first(), { fuel: '普通' }) // B=90; 22.5/h, 5.625/quarter
    const minute = train(g, 60_000)
    expect([growthView(minute).stoneCount, growthView(minute).lockedStones]).toEqual([69, 6])
    const held = minute.book.world.assets.find(a => a.reservations.length)!
    expect(held.reservations[0].quantity.value).toBe('6')
    const stopped = setSupply(minute, { fuel: '静修' })
    expect(stopped.batch).toBeNull()
    expect(stopped.fragments).toBe(5 * STONE_UNITS / 8)
    expect(growthView(stopped).stoneCount).toBe(74)
    expect(stopped.book.history.slice(-3).map(m => m.request.action.kind)).toEqual(['reserve', 'release', 'consume'])
    expect(closeFuel(stopped)).toBe(stopped)
    expect(reconcile(stopped.book).ok).toBe(true)
    const next = train(setSupply(stopped, { fuel: '普通' }), 900_000)
    expect([growthView(next).stoneCount, next.fragments]).toEqual([69, 0])
  })

  it('never borrows, and partial mode stops at the exact funded millisecond', () => {
    const g = setSupply(first(1), { fuel: '普通' })
    const dry = train(g, 900_000)
    expect([growthView(dry).stoneCount, dry.qi]).toEqual([1, 2_700])
    expect(dry.book).toEqual(g.book)
    const partial = setSupply(g, { partial: true })
    expect(fuelQuote(partial)).toEqual({ points: 8, duration: 160_000, required: 1 })
    const done = train(partial, 900_000)
    expect([growthView(done).stoneCount, done.fragments, done.batch]).toEqual([0, 0, null])
    expect(done.qi).toBe(2_738)
    expect(done).toEqual([159_999, 1, 100_000, 640_000].reduce(train, partial))
    expect(reconcile(done.book).ok).toBe(true)
  })

  it('does not upgrade within a paid batch when a spring disappears; a full free supply ends billing', () => {
    const g = setSupply(infant(), { environment: 8, medicine: 12, fuel: '普通' })
    const half = train(g, 450_000)
    const dry = setSupply(half, { environment: 0, medicine: 0 })
    expect(growthView(dry).fuel).toBe(4)
    const full = train(dry, 450_000)
    expect(growthView(full).fuel).toBe(8)
    const next = train(full, 1)
    expect(next.batch?.points).toBe(8)
    const saturated = train(setSupply(next, { environment: 12, medicine: 12 }), 899_999)
    expect(growthView(saturated).fuel).toBe(0)
    const rest = train(saturated, 900_000)
    expect(rest.book).toEqual(saturated.book)
    expect(reconcile(rest.book).ok).toBe(true)
  })

  it('can fund a refined batch across two source lots without inventing a second whole stone', () => {
    const g = setSupply(grantStones(first(2), 20, '城中酬劳'), { fuel: '精炼' })
    const active = train(g, 1)
    expect(active.batch?.locks.map(l => l.count)).toEqual([2, 15])
    const done = train(active, 899_999)
    expect([growthView(done).stoneCount, growthView(done).fuelRemainder]).toEqual([5, 0.125])
    expect(done.qi).toBe(3_024)
    expect(reconcile(done.book).ok).toBe(true)
    expect(() => grantStones(done, 5, '城中酬劳')).toThrow(/source/)
  })

  it('authenticates an actual unique guard, a spent talisman and non-training starter dew', () => {
    const g = grantRelic(grantTalisman(newGrowth(), 1, '城中护符'), 'item:青玉护器')
    expect(equippedRelics(g)).toEqual(['item:青玉护器'])
    expect(() => grantRelic(g, 'item:青玉护器')).toThrow()
    const after = nourish(useTalisman(g))
    expect([growthView(after).talismans, growthView(after).starterDew, after.qi]).toEqual([0, 2, 20])
    expect(() => useTalisman(after)).toThrow()
    expect(reconcile(after.book).ok).toBe(true)
  })
})
