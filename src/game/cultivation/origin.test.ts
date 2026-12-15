import { describe, expect, it } from 'vitest'
import { reconcile } from '../assets'
import {
  easeWound, equippedRelics, grantCare, grantRelic, growthView, newGrowth, originView,
  quoteOrigin, setBodyExtension, spendOrigin, startOriginCare, train,
} from './index'

const hour = 3_600_000
const rescue = { event: 'event:山洪', kind: '借命', occasion: '危急救援' } as const
const risk = { event: 'event:护器', kind: '护物', item: 'item:海棠', signed: true, expected: '毁' } as const
const channel = {
  event: 'event:改道', kind: '借脉', channel: '侧脉', understood: true, optional: true, blocked: true,
} as const

describe('D4 · separate life, origin and physical consequences', () => {
  it('protects a real doomed item 35→5; rebirth carries the real 95 deficit but no immortal upgrade', () => {
    const g = grantRelic(grantRelic(newGrowth(), 'item:海棠'), 'item:芦花')
    const hurt = spendOrigin(spendOrigin(g, rescue), { ...risk, item: 'item:芦花', event: 'event:护芦' })
    const prior = train(hurt, 10 * hour)
    expect(originView(prior).available).toBe(35)
    expect(quoteOrigin(prior, risk).remaining).toBe(5)
    expect(equippedRelics(prior)).toEqual(['item:海棠'])
    const spent = spendOrigin(prior, risk)
    expect(equippedRelics(spent)).toEqual([])
    expect(reconcile(spent.book).ok).toBe(true)
    const next = newGrowth({ priorOrigin: setBodyExtension(spent, 20).origin })
    expect([next.origin.debt, originView(next).available]).toEqual([95, 5])
    expect(() => spendOrigin(next, rescue)).toThrow(/不足/)
    const restored = train(next, 10 * hour)
    expect(originView(restored).available).toBe(10)
    expect(growthView(next).qiRateMicro).toEqual(growthView(newGrowth()).qiRateMicro)
  })

  it('deducts only after a deliberate choice and never buys compulsory proof or extra uses', () => {
    const g = grantRelic(newGrowth(), 'item:海棠')
    expect(() => spendOrigin(g, { ...risk, expected: '损' })).toThrow()
    expect(() => spendOrigin(g, { ...risk, signed: false })).toThrow()
    expect(() => spendOrigin(g, { ...rescue, occasion: '九劫' })).toThrow()
    expect(() => spendOrigin(g, { ...rescue, occasion: '公共关' })).toThrow()
    expect(() => spendOrigin(g, { ...channel, understood: false })).toThrow()
    expect(() => setBodyExtension(g, 21)).toThrow()
    expect(originView(g).available).toBe(100)
    const once = spendOrigin(g, rescue)
    expect(() => spendOrigin(once, rescue)).toThrow()
    expect(originView(once).limit).toBe(80)
  })

  it('allows only the strongest extension per category, caps each at 1/5 and never slows late life', () => {
    const g = newGrowth()
    expect(originView(g, { medicine: [9, 8, 10], body: [100], practice: [1] }).limit).toBe(119)
    const old = newGrowth({ startingAge: 1_900 })
    expect(quoteOrigin(old, rescue)).toMatchObject({ cost: 50, years: 0 })
    expect(() => quoteOrigin(newGrowth({ startingAge: 81 }), rescue)).toThrow()
    expect(() => quoteOrigin(train(newGrowth({ startingAge: 80 }), 1), rescue)).toThrow()
    expect(train(old, 10_000).qi).toBe(train(g, 10_000).qi)
    expect(originView(train(g, 12 * hour)).age).toBe(19)
  })

  it('spends real paid care once per two hours and never accelerates the free counter', () => {
    const owed = spendOrigin(newGrowth(), rescue)
    expect(() => startOriginCare(owed)).toThrow()
    const paid = startOriginCare(grantCare(owed, '调养供给', 1, '以供养换调养'))
    expect(() => startOriginCare(paid)).toThrow()
    const before = train(paid, 2 * hour - 1)
    expect(before.origin.debt).toBe(40)
    const after = train(before, 1)
    expect(after.origin.debt).toBe(38)
    expect(after).toEqual(train(paid, 2 * hour))
    expect(train(after, 2 * hour).origin.debt).toBe(37)
    expect(() => startOriginCare(after)).toThrow()
    expect(reconcile(after.book).ok).toBe(true)
  })

  it('a one-use pill shortens only an existing wound; prior healing fractions survive while the wound does not', () => {
    const g = spendOrigin(grantCare(newGrowth(), '调养丹', 2, '炼制两丹'), channel)
    const once = easeWound(g, '侧脉')
    expect(() => easeWound(once, '侧脉')).toThrow()
    expect(() => spendOrigin(once, { ...channel, event: 'event:重借' })).toThrow()
    expect(train(once, 2 * hour).origin.wounds).toEqual([])
    expect(train(g, 4 * hour - 1).origin.wounds).toHaveLength(1)
    expect(train(g, 4 * hour).origin.wounds).toEqual([])
    const next = newGrowth({ priorOrigin: train(g, 2 * hour - 1).origin })
    expect(next.origin.wounds).toEqual([])
    expect(train(next, 1).origin.debt).toBe(19)
  })
})
