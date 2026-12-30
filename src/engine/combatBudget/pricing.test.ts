import { describe, expect, it, vi } from 'vitest'
import { COMBAT_BUDGET_RULES } from '../../data/combatBudget/rules'
import { GRAND_DOMAINS } from '../../data/grandTower'
import { domainBudgetFor } from '../../data/grandTowerContract'
import { createGrandInitialState, parseSave, serializeSave } from '../saveEngine'
import { applyGrowth } from '../natalCraft/growth'
import { enhanceMultiplierFor as edge, enhanceCapFor, MAX_LIFTED_ENHANCE } from '../natalCraft/growth/training'
import { readLifetime, projectLifetime } from '../natalCraft/lifetime/core'
import { makeHordeSetup } from '../towerFusion'
import { mainCredit } from '../domainBudget'
import { readResonanceView } from '../resonanceEngine'
import { channelIncrements, domainBudget, encounterIncrement, weaponAllocation } from './pricing'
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

describe('14G2 主兵与共享池', () => {
  it('极限、半饱和、平滑交接、共享池单调及每一级的边际', () => {
    for (const [i, spec] of GRAND_DOMAINS.entries()) {
      const d = i + 1
      const { maxSpreadL: L, primaryCapS: S, halfSatK: K } = domainBudgetFor(d)
      const R = COMBAT_BUDGET_RULES.mainReserve
      const knee = (L / S) * (1 - R)
      const x = (K * (knee - 1)) / (L / S - knee)
      const f = (u: number) => domainBudget(d, 10, u, 0).B
      const h = 1e-5
      expect(f(x)).toBeCloseTo(knee, 10)
      expect((f(x + h) - f(x)) / h).toBeCloseTo((f(x) - f(x - h)) / h, 5)
      expect(f(1e10)).toBeLessThanOrEqual(L / S / (1 + R))
      let prior = 0
      const limit = spec.endLevel
      for (const pool of [0, K, x * 0.99, x, x * 1.01, 30, 1e8]) {
        const start = domainBudget(d, 10, pool, 1e10)
        expect(start.spread).toBeGreaterThan(prior)
        prior = start.spread
        let prev = prior
        for (let n = limit + 1; n <= MAX_LIFTED_ENHANCE; n++) {
          const w = weaponAllocation(d, limit, limit, n, 0)
          const b = domainBudget(d, 10, pool, 1e10, w.excess)
          if (!(b.spread > prev && b.spread <= L && b.survival <= Math.sqrt(L)))
            throw Error([d, pool, n].join('/'))
          prev = b.spread
        }
      }
    }
    expect(encounterIncrement(0.6)).toBe(0)
    expect(encounterIncrement(1)).toBe(0)
    expect(encounterIncrement(2)).toBeCloseTo(COMBAT_BUDGET_RULES.encounterPoolCap / 2)
    expect(encounterIncrement(1e6)).toBeLessThan(COMBAT_BUDGET_RULES.encounterPoolCap)
  })

  it('超额仅减一次，双原件副锋和品质不随主锋缩水，转正后不再加额外锋', () => {
    const t = edge(70) / edge(60) - 1
    expect(channelIncrements({ edge: 1.3 + t }, { edge: 1 }, t).edge).toBeCloseTo(0.3, 12)
    const s = stateAt(70)
    const b = probe(s)
    expect(b.allocation?.paid).toBeCloseTo(t, 12)
    expect(b.allocation?.increments.edge).toBeCloseTo(0, 12)
    const promoted = { ...s, realmIndex: 4, minorSubStage: 0 as const, realmSubStage: 0 as const }
    const q = quoteCombatInvestment(s, promoted, plan, 165)
    if (!q.available) throw Error(q.reason)
    expect(q.reasons).toContain('DOMAIN_CHANGE')
    expect(q.after.fullCreditLevel).toBe(70)
    expect(q.after.excessLevel).toBe(0)
    expect(probe(promoted).allocation?.paid ?? 0).toBe(0)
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
    expect(a.allocation?.paid).toBe(0)
    expect(a.allocation?.excess).toBeCloseTo(edge(70) / edge(60) - 1)
    const b = probe(stateAt(70, 78))
    expect(b.allocation?.paid).toBeCloseTo(a.allocation!.excess)
    // Same excess. Personal temper (openingEcho) is not lent, so only the two response terms may differ.
    expect(b.allocation?.excess).toBe(a.allocation!.excess)
    expect(b.targetDps).toBeGreaterThan(a.targetDps)
    const delta =
      b.allocation!.increments.triggers -
      a.allocation!.increments.triggers +
      b.allocation!.encounter -
      a.allocation!.encounter
    expect(b.X - a.X).toBeCloseTo(delta, 12)
    const fixedResponse = domainBudget(3, b.P - 1, b.X - delta, 0, b.allocation!.excess)
    expect(b.baseDps * fixedResponse.spread).toBeCloseTo(a.targetDps, 6)
    const donor = s.relicLifetime!.items.find((o) => o.id !== s.relicLifetime!.slots.weapon)!
    donor.holder = 'sect:1'
    expect(readResonanceView(s).extraEdge).toBe(0)
    expect(probe(s).targetDps).toBeLessThan(a.targetDps)
    const limit = 60
    let last = 0
    for (let n = 0; n <= 70; n++) {
      const level = Math.min(n, limit)
      const w = weaponAllocation(3, level, limit, n, 70)
      const total = edge(level) * domainBudget(3, 0, w.trial, 0, w.excess).spread
      expect(total).toBeGreaterThanOrEqual(last - 1e-12)
      last = total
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
    const mock = vi.spyOn(price, 'channelIncrements').mockImplementation((actual, reference, paid) =>
      channelIncrementsReal({ ...actual, virtual: actual.sinks > base.channels.sinks ? 2*multiplier : 2 },
        { ...reference, virtual: 2 },paid))
    try {
      expect(probe(a).targetDps).toBe(base.targetDps)
      const z = probe(b)
      expect(z.X - plain.X).toBeCloseTo(0.25)
      expect(z.allocation?.increments).toMatchObject({ virtual: 0.25 })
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
const channelIncrementsReal = channelIncrements
