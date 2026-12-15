import { describe, expect, it } from 'vitest'
import { auditHistory, reconcile } from '../assets'
import {
  abyssBenchmark, abyssLayer, abyssPhase, abyssReward, ascend, buyTalent, clearAbyss, defeatGuardian,
  GUARDIAN_RESPONSES, guardianAt, newAscension, readArrival, returnMortal, settleAbyssWatch, startThunder,
  strikeThunder, TALENTS, talentCost, talentEffects, validateAscension, type Ascension, type Talent,
} from './index'

const trial = (['引', '承', '承', '引', '消', '引', '引', '引', '引'] as const)
  .reduce((s, a) => strikeThunder(s, a), startThunder({
    realm: 'r10.2', full: true, proof: 'event:渡口', spirit: 32400, quenches: 0, solved: ['身', '地', '时'],
  }))
const upper = readArrival(ascend({ ...newAscension(), spirit: 0 }, '空行', trial))
const restore = (s: Ascension): Ascension => JSON.parse(JSON.stringify(s))
const hour = 3600000

function throughFive(split: boolean) {
  let s = upper
  for (let i = 0; i < 5; i++) {
    const g = guardianAt(i)!
    expect(() => defeatGuardian(s, g.response)).toThrow()
    expect(() => clearAbyss(s, g.at + 1)).toThrow()
    if (split) {
      for (let n = s.floor + 1; n <= g.at; n++) s = clearAbyss(restore(s), n)
    } else s = clearAbyss(s, g.at)
    expect(s.lastLayer).toMatchObject({ n: g.at, won: true, enemyHp: 0 })
    expect(s.lastLayer!.phase).toBe(['林', '火', '潭', '沼', '冢'][i])
    expect(s.lastLayer!.glances).toBeGreaterThan(0)
    if (i === 4) expect(s.endless).toBe(false)
    const lost = defeatGuardian(s, GUARDIAN_RESPONSES[(i + 1) % 5])
    expect(lost.lastDuel).toMatchObject({ won: false, hp: 0 })
    expect(lost).toMatchObject({ floor: g.at, rank: i, source: s.source })
    s = defeatGuardian(restore(lost), g.response)
    expect(s.lastDuel).toMatchObject({ won: true, enemyHp: 0 })
    expect(s.rank).toBe(i + 1)
    expect(s.guardianSource).toBe([20, 60, 120, 200, 300][i])
    expect(s.abyssSource).toBe([11, 20, 30, 41, 53][i])
    expect(() => defeatGuardian(s, g.response)).toThrow()
    validateAscension(s)
  }
  return s
}

describe('五域、仙阶与无尽', () => {
  it('same actual battles, no split bonus; rank five unlocks only on the last genuine duel', () => {
    const all = throughFive(false)
    expect(throughFive(true)).toEqual(all)
    expect(all).toMatchObject({ floor: 75, peak: 75, rank: 5, materials: 5,
      endless: true, inscriptions: true, source: 92 + 53 + 300 })
    expect(guardianAt(all.rank)).toBeNull()
    expect(() => validateAscension({ ...all, endless: false })).toThrow()
    const more = clearAbyss(all, 120)
    expect(more.floor).toBeGreaterThanOrEqual(76)
    expect(more.floor).toBeLessThan(120)
    expect(more.lastLayer).toMatchObject({ n: more.floor + 1, won: false, hp: 0 })
    expect(clearAbyss(more, more.floor + 1).source).toBe(more.source)
    expect(returnMortal(more)).toMatchObject({ peak: more.peak, rank: 5, source: more.source, combatAttack: 0 })
  })

  it('actual capped resistance uses penetration before the cap; the V4 projection grants nothing', () => {
    for (const n of [1, 5, 75, 76, 240, 2500]) {
      const x = abyssLayer(n)
      expect(x.pressure).toBe(Math.floor((23000 + 450 * n) * (100 + Math.max(0, n - 75)) / 100))
      expect(x.hp).toBe(x.pressure * (n % 5 ? 8 : 14))
      expect(x.resist).toBeLessThanOrEqual(60)
    }
    expect(abyssBenchmark(1, 0, '千蛊', 0).resist).toBe(60)
    expect(abyssBenchmark(1, 0, '千蛊', 15).resist).toBe(58)
    expect(abyssReward(16, 5)).toBe(14)
    expect(abyssReward(17, 5)).toBe(13)
    expect(abyssReward(100000, 5)).toBe(1)
    expect(upper.source).toBe(92)
    for (const i of [0, -1, 1.5, NaN]) expect(() => abyssLayer(i)).toThrow()
    expect(() => clearAbyss(upper, 0)).toThrow()
    expect(() => clearAbyss(upper, 1.3)).toThrow()
  })

  it('U2 swamp/tomb boundaries remain left-closed, right-open and specific to parts', () => {
    expect(abyssPhase('沼', 131, '劈')[1]).toBe(134)
    expect(abyssPhase('沼', 132, '劈')[1]).toBe(100)
    expect(abyssPhase('沼', 312, '爆')[1]).toBe(42)
    expect(abyssPhase('沼', 480, '爆')[1]).toBe(100)
    expect(abyssPhase('冢', 479, '回')[1]).toBe(58)
    expect(abyssPhase('冢', 480, '回')[1]).toBe(166)
    expect(abyssPhase('冢', 480, '去')[1]).toBe(100)
    expect(abyssPhase('冢', 720, '束')[1]).toBe(58)
  })

  it('rejects counterfeit advance, source, talent, materials, and win flags', () => {
    expect(() => validateAscension({ ...upper, source: 93 })).toThrow()
    expect(() => validateAscension({ ...upper, rank: 1 })).toThrow()
    expect(() => validateAscension({ ...upper, materials: 1 })).toThrow()
    expect(() => validateAscension({ ...upper, talents: { ...upper.talents, 四象: 2 } })).toThrow()
    // @ts-expect-error A public consumer cannot cast a self-reported win as an action.
    expect(() => defeatGuardian(clearAbyss(upper, 15), true)).toThrow(/应法/)
  })
})

describe('仙源天赋与真实守时', () => {
  it('charges 92→35→5, rejects removed talents, protects caps and failed purchases', () => {
    const paid = buyTalent(buyTalent(buyTalent(upper, '四象'), '种庭'), '推演')
    expect(paid.source).toBe(35)
    expect(talentCost('推演', 1)).toBe(30)
    const end = buyTalent(paid, '推演')
    expect(end.source).toBe(5)
    expect(() => buyTalent(end, '返照')).toThrow(/不足/)
    expect(() => buyTalent(paid, '四象')).toThrow(/满/)
    for (const id of ['太初道忆', '不灭阵图', 'constructor']) expect(() => buyTalent(end, id as Talent)).toThrow()
    expect(Object.keys(TALENTS)).toHaveLength(6)
    expect(talentEffects(end.talents, 10).fourthLaw).toBe(true)
    expect(talentEffects(end.talents, 9).fourthLaw).toBe(false)
    expect(buyTalent(upper, '道体').combatAttack).toBeGreaterThan(upper.combatAttack)
    expect(talentEffects(buyTalent(upper, '道体').talents, 0).upperPoints).toBe(0)
    validateAscension(end)
  })

  it('split-hour exact divination, persistent G03 draws, G04 stock and six-hour post-75 credit', () => {
    const entered = clearAbyss(buyTalent(buyTalent(throughFive(false), '推演'), '仙藏'), 76)
    const at = 6 * hour
    const short = settleAbyssWatch(entered, at - 1)
    expect(short.materials).toBe(5)
    const together = settleAbyssWatch(entered, at)
    expect(together.materials).toBe(6)
    expect(together.dao - entered.dao).toBe(43)
    expect(together.watch.daoMicros).toBe(200000)
    expect(settleAbyssWatch(restore(short), at)).toEqual(together)
    expect(settleAbyssWatch(together, at)).toBe(together)
    expect(() => settleAbyssWatch(together, at - 1)).toThrow()
    const rich = settleAbyssWatch(together, 250 * hour)
    const names = rich.book.history.flatMap(m => m.request.action.kind === 'receive' &&
      m.request.action.material.nature === '上界真器' ? [m.request.action.material.name] : [])
    expect(new Set(names).size).toBe(6)
    expect(names).toHaveLength(6)
    expect(settleAbyssWatch(rich, 260 * hour).watch.cursor).toEqual(rich.watch.cursor)
    expect(auditHistory(rich.book.world, rich.book.history).ok).toBe(true)
    expect(reconcile(rich.book).ok).toBe(true)
    validateAscension(rich)
  })
})
