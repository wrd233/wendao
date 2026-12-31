import { describe, expect, it, vi } from 'vitest'
import { GRAND_DOMAINS } from '../../data/grandTower'
import { domainBudgetFor } from '../../data/grandTowerContract'
import { createGrandInitialState, parseSave, serializeSave } from '../saveEngine'
import { applyGrowth } from '../natalCraft/growth'
import { enhanceMultiplierFor as edge, enhanceCapFor, MAX_LIFTED_ENHANCE } from '../natalCraft/growth/training'
import { readLifetime, projectLifetime } from '../natalCraft/lifetime/core'
import { makeHordeSetup } from '../towerFusion'
import { mainCredit } from '../domainBudget'
import { readResonanceView } from '../resonanceEngine'
import { compileClaims, domainBudget, type BudgetClaim } from './pricing'
import { quoteCombatInvestment } from './quote'
import * as price from './pricing'
import type { GameState } from '../../types/game'

const plan = { form: 'sword', stance: 'A', auto: true, ecology: true } as const
function stateAt(enhance: number, donor = 0) {
  const s: GameState = {
    ...createGrandInitialState(13),
    realmIndex: 3,
    realmSubStage: 2,
    minorSubStage: 3,
    daoTiers: { gear_soul: 3 },
    spiritStones: 265873,
    bestTowerWave: 164,
    towerPeakWave: 164,
    ownedRelics: donor ? ['relic_wooden_sword', 'relic_silk_sword'] : ['relic_wooden_sword'],
  }
  const bag = readLifetime(s)
  const body = bag.items.find((o) => o.id === bag.slots.weapon)!
  Object.assign(body, { enhance, stars: 3 })
  if (donor)
    Object.assign(
      bag.items.find((o) => o.id !== body.id)!,
      { enhance: donor, stars: 3 },
    )
  return { ...s, ...projectLifetime(s, bag) }
}
const probe = (s: GameState) => makeHordeSetup(s, plan, 165).budget!

const claim = (axis: BudgetClaim['axis'], value: number, eventID: string = axis): BudgetClaim =>
  ({ eventID, axis, value, active: true })

describe('方案 I 主轴与来源净差', () => {
  it('解析式、带符号净差、条件激活、四族拆分与独立生存轴', () => {
    const inputs = [claim('p', .15), claim('w', .4), claim('equipment', 5.2), claim('c', 3.3),
      claim('world', -.3, 'tradeoff'), claim('cultivation', -.2, 'debit')]
    const b = domainBudget(5, inputs)
    const expected = Math.exp(-.5) * (1 + (4.5 ** .88 - 1) * (.20 / 4 + .32 / 3 + .48 * 2 / 3))
      * (1 + (4.5 ** .12 - 1) * .75)
    expect(b.spread).toBeCloseTo(expected, 13)
    expect(b.penaltyLog).toBe(-.5)
    expect(domainBudget(5, [...inputs, claim('e', 1e9)]).spread).toBe(b.spread)
    expect(domainBudget(5, [{ ...claim('c', 1), active: false }]).spread).toBe(1)
    const split = [claim('equipment', .2), claim('guardian', 2), claim('world', 1), claim('cultivation', 2)]
    expect(domainBudget(5, [...inputs.filter(x => x.axis !== 'equipment'), ...split]).spread).toBeCloseTo(expected, 13)
    expect(() => compileClaims([claim('w', 1), claim('world', 1, ' w ')])).toThrow()
    expect(() => compileClaims([claim('p', .4), claim('p', .1, 'other')])).toThrow()
    expect(() => compileClaims([claim('guardian', NaN)])).toThrow()
    expect(() => compileClaims([claim('world', 3, '')])).toThrow()
  })

  it('两段三次连续移交、全域上限、各轴同向单调与超额每一级边际', () => {
    const limit = (d: number) => domainBudgetFor(d).maxSpreadL
    for (const [d, l] of [[2, 2.5], [3.5, 3.5], [5, 4.5], [6, 4.5], [7.5, 5.15], [9, 5.8]]) {
      expect(limit(d)).toBeCloseTo(l, 12)
      const h = 1e-5
      expect((limit(d+h) - l) / h).toBeCloseTo((l - limit(d-h)) / h, 4)
    }
    const axes = ['p', 'w', 'equipment', 'guardian', 'world', 'cultivation', 'c', 'e'] as const
    for (const [i, spec] of GRAND_DOMAINS.entries()) {
      const d = i + 1, L = limit(d)
      for (const axis of axes) {
        let previous = 1
        for (const n of [0, .01, .3, .6, 1, 3, 100, 1e12]) {
          const b = domainBudget(d, axes.map(a => claim(a, a === axis ? n : 1e12)))
          expect(b.spread).toBeLessThanOrEqual(L)
          expect(b.survival).toBeLessThanOrEqual(Math.sqrt(L))
          const value = axis === 'e' ? b.survival : b.spread
          expect(value).toBeGreaterThanOrEqual(previous)
          previous = value
        }
      }
      let previous = 0
      for (let n = spec.endLevel; n <= MAX_LIFTED_ENHANCE; n++) {
        const b = domainBudget(d, [claim('w', Math.log(edge(n) / edge(spec.endLevel))), claim('world', 1e12)])
        if (!(b.spread > previous && b.spread <= L)) throw Error([d, n].join('/'))
        previous = b.spread
      }
    }
  })

  it('超额仅减一次，双原件副锋和品质不随主锋缩水，转正后不再加额外锋', () => {
    const s = stateAt(70)
    const b = probe(s)
    expect(b.w).toBeGreaterThanOrEqual(Math.log(edge(70) / edge(60)))
    expect(b.u.equipment).toBeCloseTo(probe(stateAt(60)).u.equipment, 12)
    expect(b.claims.filter(x => x.axis === 'w')).toHaveLength(1)
    const promoted = { ...s, realmIndex: 4, minorSubStage: 0 as const, realmSubStage: 0 as const }
    const q = quoteCombatInvestment(s, promoted, plan, 165)
    if (!q.available) throw Error(q.reason)
    expect(q.reasons).toContain('DOMAIN_CHANGE')
    expect(q.after.fullCreditLevel).toBe(70)
    expect(q.after.excessLevel).toBe(0)
    expect(probe(promoted).w).toBe(0)
    expect(q.targetDpsGain).toBeGreaterThan(0)
    expect(probe({ ...promoted, domainSegment: 1 }).baseDps).toBeGreaterThan(probe(promoted).baseDps)
  })

  it('真实逐级、分批与一次购入，目标一致时存取和报价可重放', () => {
    const start = stateAt(60)
    const objectId = start.relicLifetime!.slots.weapon!
    function buy(state: GameState, to?: number) {
      const op = applyGrowth(
        state,
        to === undefined
          ? { kind: 'enhance', objectId }
          : { kind: 'train-to', axis: 'enhance', to, objectId, goal: 'own', credits: 'preserve' },
      )
      if (!op.ok) throw Error(op.reason)
      return { ...state, ...op.patch }
    }
    const batch = buy(start, 70)
    const split = buy(buy(start, 65), 70)
    let single: GameState = start
    while (mainCredit(single).mainLevel < 70) single = buy(single)
    const saved = parseSave(serializeSave(batch, 13), 13)
    expect(saved).toBeTruthy()
    const expected = probe(batch)
    for (const s of [single, split, saved!]) {
      expect(mainCredit(s).mainLevel).toBe(70)
      expect(s.spiritStones).toBe(batch.spiritStones)
      expect(probe(s).targetDps).toBeCloseTo(expected.targetDps, 8)
    }
  })

  it('试剑不计原件，追平时仅移除差额，供体外借后立即失效', () => {
    const s = stateAt(60, 78)
    expect(readResonanceView(s).effective).toBe(70)
    const a = probe(s)
    expect(a.w).toBeCloseTo(Math.log(edge(70) / edge(60)), 12)
    const b = probe(stateAt(70, 78))
    expect(b.targetDps).toBeGreaterThan(a.targetDps)
    // The real personal echo joins the same w receipt. It does not earn U or c.
    expect(b.w).toBeGreaterThan(a.w)
    expect(b.U).toBeCloseTo(a.U, 10)
    expect(b.c).toBeCloseTo(a.c, 10)
    const donor = s.relicLifetime!.items.find((o) => o.id !== s.relicLifetime!.slots.weapon)!
    donor.holder = 'sect:1'
    expect(readResonanceView(s).extraEdge).toBe(0)
    expect(probe(s).targetDps).toBeLessThan(a.targetDps)
    for (const n of [0, 20, 35, 59]) {
      const level = edge(n)
      const borrowed = Math.log(edge(60) / level)
      const total = level * domainBudget(3, [claim('equipment', borrowed)]).spread
      const next = edge(n+1) * domainBudget(3, [claim('equipment', Math.log(edge(60) / edge(n+1)))]).spread
      expect(next).toBeGreaterThan(total)
    }
  })

  it('外借主兵不能触发五星砧，无兵、满级和星限照实读', () => {
    const s = stateAt(60)
    s.reincarnationArtifacts = { owned: { kunlun_forge_anvil: 5 }, pendingChoices: [] }
    const main = mainCredit(s).main!
    expect(enhanceCapFor(main, s)).toBe(128)
    expect(makeHordeSetup(s, plan, 165).artifacts?.armorBreak).toBeCloseTo(0.09)
    main.holder = 'sect:1'
    expect(mainCredit(s).mainLevel).toBe(0)
    expect(makeHordeSetup(s, plan, 165).artifacts?.armorBreak).toBe(0)
    const q = quoteCombatInvestment(s, s, plan, 165)
    if (!q.available) throw Error(q.reason)
    expect(q.reasons).toContain('NO_MAIN')
    expect(q.targetDpsGain).toBe(0)
    const full = stateAt(MAX_LIFTED_ENHANCE)
    full.realmIndex = 10
    full.reincarnationArtifacts = s.reincarnationArtifacts
    full.daoTiers.gear_soul = 7
    const w = mainCredit(full).main!
    w.stars = 5
    expect(enhanceCapFor(w, full)).toBe(330)
    full.realmIndex = 11
    full.ascensionCount = 1
    full.spiritStones = 1e12
    expect(enhanceCapFor(w, full)).toBe(MAX_LIFTED_ENHANCE)
    expect(applyGrowth(full, { kind: 'enhance', objectId: w.id }).ok).toBe(false)
    expect(enhanceCapFor({ ...w, stars: 1 }, full)).toBe(150)
  })

  it('只在测试插入虚拟来源，经过相对归因、上限、整队冻结与报价，再移除', () => {
    const a = stateAt(70)
    const b = { ...a, swordVaultLevel: 1, spiritStones: a.spiritStones - 1 }
    const base = probe(a)
    const plain = probe(b)
    // A temporary companion to a real source. A threshold in the state's own channels makes
    // the experiment independent of evaluation order. Keep the native sink contribution intact.
    expect(plain.channels.sinks).toBeGreaterThan(base.channels.sinks)
    let multiplier = 1.25
    const mock = vi.spyOn(price, 'domainBudget').mockImplementation((domain, claims) =>
      realBudget(domain, [...claims, claim('world',
        claims.find(x => x.eventID === 'sinks')!.value > base.claims.find(x => x.eventID === 'sinks')!.value
          ? Math.log(multiplier) : 0, 'virtual')]))
    try {
      expect(probe(a).targetDps).toBe(base.targetDps)
      const z = probe(b)
      expect(z.U - plain.U).toBeCloseTo(Math.log(1.25))
      const q = quoteCombatInvestment(a, b, plan, 165)
      if (!q.available) throw Error(q.reason)
      expect(q.before.targetDps).toBe(base.targetDps)
      expect(q.after.targetDps).toBe(z.targetDps)
      expect(q.targetDpsGain).toBeGreaterThan(0)
      const reverse = quoteCombatInvestment(b,a,plan,165)
      if (!reverse.available) throw Error(reverse.reason)
      expect(reverse.before).toEqual(q.after)
      multiplier = 1e15
      const max = probe(b)
      expect(max.spread).toBeLessThanOrEqual(max.L)
    } finally {
      mock.mockRestore()
    }
    expect(probe(b).targetDps).toBe(plain.targetDps)
  })
})
const realBudget = domainBudget
