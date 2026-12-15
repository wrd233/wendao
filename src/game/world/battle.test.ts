import { describe, expect, it } from 'vitest'
import {
  assessWar, chooseTarget, casualties, decideFate, jadeBattle, resolveImpact, supplyFront, warMandate,
  concludeField, reviewStakes,
  type WarCause, type FallenSect,
} from './battle'

const cause: WarCause = {
  shortage: true, grievance: false, allies: true, attack: 100, defense: 100,
  strongRelief: false, mobilized: true, truce: false,
}
const fallen: FallenSect = {
  kind: 'conquest', defeated: true, mandate: true, territory: ['玉壶'], residents: ['药户'],
  covenants: ['给药'], unpaid: 7, privateGoods: ['候潮'], teachings: ['回潮'],
  independent: ['外山支脉'], agreedReturn: ['玉壶'],
}

describe('P3 · 先问因由，不拿整数分遮住停战约', () => {
  it('the exact boundaries are four, 1.2 inclusive, .8 exclusive', () => {
    expect(assessWar(cause)).toMatchObject({ score: 4, allowed: true })
    expect(assessWar({ ...cause, attack: 120, grievance: true }).score).toBe(8)
    expect(assessWar({ ...cause, attack: 119 }).score).toBe(4)
    expect(assessWar({ ...cause, attack: 80 }).score).toBe(4)
    expect(assessWar({ ...cause, attack: 79 }).score).toBe(0)
    expect(assessWar({ ...cause, strongRelief: true })).toMatchObject({ score: 2, allowed: false })
    expect(assessWar({ ...cause, shortage: false }).allowed).toBe(false)
  })
  it('excludes non-neighbours, unready and repeated defeats; ties nearest first', () => {
    const target = { id: 'near', distance: 90, adjacent: true, cause }
    expect(chooseTarget([{ ...target, id: 'far', distance: 110 }, target,
      { ...target, id: 'not-adjacent', adjacent: false, cause: { ...cause, grievance: true } }])?.id).toBe('near')
    expect(chooseTarget([{ ...target, cause: { ...cause, mobilized: false } }])).toBeNull()
    expect(assessWar({ ...cause, truce: true }).allowed).toBe(false)
    expect(assessWar({ ...cause, lastDefeat: { replenished: false, changedPlan: false } }).allowed).toBe(false)
    expect(assessWar({ ...cause, lastDefeat: { replenished: true, changedPlan: true } }).allowed).toBe(true)
    expect(() => assessWar({ ...cause, defense: -1 })).toThrow()
  })
  it('a route needs every supporting vein or permission, actual victory and a garrison', () => {
    const at = { vein: 'dragon_crown', arrived: true, won: true, holding: true, owned: ['ember_valley'], permits: [] }
    expect(supplyFront(at)).toMatchObject({ canIntervene: true, supplied: false, missing: ['bamboo_glen'] })
    const supplied = { ...at, permits: ['bamboo_glen'] }
    expect(supplyFront(supplied)).toMatchObject({ seconds: 720, recommendedSpirit: 2200, supplied: true })
    for (const key of ['arrived', 'won', 'holding']) expect(supplyFront({ ...supplied, [key]: false }).supplied).toBe(false)
    expect(supplyFront({ ...supplied, exercise: true }).supplied).toBe(false)
  })
  it('no ally without consent, absent persons, or officers outside their command', () => {
    const line = { role: 'commander', actor: '沈砚', kind: 'line', id: '东', assigned: ['东'], allies: [], busy: false } as const
    expect(warMandate(line)).toBe(true)
    expect(warMandate({ ...line, id: '西' })).toBe(false)
    expect(warMandate({ ...line, kind: 'ally', role: 'leader' })).toBe(false)
    expect(warMandate({ ...line, kind: 'ally', allies: ['东'] })).toBe(true)
    expect(warMandate({ ...line, busy: true })).toBe(false)
    expect(warMandate({ ...line, kind: 'person', id: '沈砚', role: 'guest' })).toBe(true)
  })
})

describe('P3 · 同脉实伤与持旗', () => {
  it.each([
    [false, [[480, 0, 6, 6, 30], [420, 0, 6, 0, 0]]],
    [true, [[480, 300, 2, 10, 30], [420, 0, 6, 4, 0]]],
  ] as const)('玉壶：有将 %s', (general, expected) => {
    const result = jadeBattle(general)
    expect(result.unitHp).toBe(75)
    expect(result.steps.map(s => [s.damage, s.absorbed, s.lost, s.remaining, s.carry])).toEqual(expected)
  })
  it('rounds each unit up, keeps exact fractional damage and discards excess at group end', () => {
    const group = { defense: 301, troops: 2, generalHp: 0, carry: 0 }
    const first = resolveImpact(group, 75.99)
    expect(first).toMatchObject({ unitHp: 76, lost: 0, carry: 75.99 })
    expect(resolveImpact(first.next, 0.01)).toMatchObject({ lost: 1, carry: 0, remaining: 1 })
    expect(resolveImpact(first.next, 180)).toMatchObject({ lost: 2, remaining: 0, carry: 0, discarded: 103.99 })
    expect(group.troops).toBe(2)
    for (const bad of [-1, NaN, Infinity, Number.MAX_SAFE_INTEGER]) expect(() => resolveImpact(group, bad)).toThrow()
    expect(() => resolveImpact({ ...group, carry: 76 }, 0)).toThrow()
  })
})

describe('P4 · 累计真实兵损与战后界限', () => {
  it('accumulates partial losses, every fifth casualty is a death, never more than those present', () => {
    const a = casualties(19, 8)
    const b = casualties(80, 8, a)
    expect(b).toMatchObject({ remainder: 19, wounded: 4, dead: 0 })
    expect(casualties(1, 8, b)).toEqual(casualties(100, 8))
    expect(casualties(100, 8)).toMatchObject({ wounded: 4, dead: 1 })
    expect(casualties(2000, 6)).toMatchObject({ wounded: 5, dead: 1 })
    expect(casualties(200, 0)).toMatchObject({ wounded: 0, dead: 0 })
    expect(casualties(500, 8, a, true)).toEqual(a)
    expect(() => casualties(0.4, 2)).toThrow()
  })
  it('only a confirmed, successful conquest opens the three dispositions', () => {
    for (const denied of [{ kind: 'rescue' }, { kind: 'repel' }, { kind: 'exercise' }, { defeated: false }, { mandate: false }] as const) {
      expect(() => decideFate({ ...fallen, ...denied }, { kind: 'receive' })).toThrow()
    }
    expect(() => decideFate(fallen, { kind: 'peace', truceMonths: 0 })).toThrow()
    expect(() => decideFate(fallen, { kind: 'dissolve', checkedBranches: [] })).toThrow()
    expect(decideFate(fallen, { kind: 'peace', truceMonths: 12 })).toMatchObject({ returned: ['玉壶'], truceMonths: 12 })
    expect(decideFate(fallen, { kind: 'receive' })).toMatchObject({ inherited: { residents: ['药户'], covenants: ['给药'], unpaid: 7 }, privateTransfer: [] })
    expect(decideFate(fallen, { kind: 'dissolve', checkedBranches: ['外山支脉'] })).toMatchObject({
      disbanded: true, deaths: [], retainedTeachings: ['回潮'], privateTransfer: [], independent: ['外山支脉'],
    })
  })
})

it('P4 · an invalid partial casualty ledger cannot replace the actual deployment', () => {
  expect(() => casualties(0, 9, { dead: 1, wounded: 0, remainder: 0 })).toThrow()
  expect(() => casualties(10, 8, { dead: 0, wounded: 0, remainder: 20 })).toThrow()
  expect(() => casualties(1, 2, { dead: 0, wounded: 3, remainder: 1 })).toThrow()
})

it('P3 · a noninteger strength near the exact threshold is not rounded into an advantage', () => {
  expect(assessWar({ ...cause, attack: 1.199999, defense: 1 }).score).toBe(4)
  expect(assessWar({ ...cause, attack: .8, defense: 1 }).score).toBe(4)
  expect(assessWar({ ...cause, attack: 1.2, defense: 1 }).score).toBe(6)
})

describe('P4 · 指到人和去处的确认，不是万能同意书', () => {
  const plan = { objective: 'break-sect', persons: ['沈砚', '莫离'], pledged: ['药坡'], retreatClosesAt: 1200,
    gate: '守败迁旧观' } as const
  it('requires the exact current stakes; an interruption does not rewrite an earlier permission', () => {
    expect(reviewStakes(plan, null, 1199)).toMatchObject({ start: false, withdraw: true })
    expect(reviewStakes(plan, plan, 1199)).toMatchObject({ start: true, withdraw: true })
    expect(reviewStakes(plan, plan, 1200)).toMatchObject({ start: true, withdraw: false })
    for (const changed of [{ gate: '弃门' }, { persons: ['莫离'] }, { pledged: ['药坡', '山门'] }, { retreatClosesAt: 1199 }]) {
      expect(reviewStakes({ ...plan, ...changed }, plan, 900).start).toBe(false)
    }
    expect(reviewStakes({ ...plan, objective: 'escort' }, null, 300).start).toBe(false)
  })
  it('does not assign a victory or property to a rehearsal or an unfinished rescue', () => {
    const victory = { objective: 'vein', exercise: false, won: true, supplied: true, peopleSafe: false, reachedExit: false } as const
    expect(concludeField(victory).openProduction).toBe(true)
    expect(concludeField({ ...victory, supplied: false }).openProduction).toBe(false)
    expect(concludeField({ ...victory, exercise: true })).toMatchObject({ realWin: false, openProduction: false, disposition: false })
    expect(concludeField({ ...victory, objective: 'rescue' }).realWin).toBe(false)
    expect(concludeField({ ...victory, objective: 'rescue', won: false, peopleSafe: true, reachedExit: true })).toMatchObject({
      realWin: true, disposition: false, openProduction: false,
    })
  })
})
