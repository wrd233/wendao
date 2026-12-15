import { describe, expect, it } from 'vitest'
import { auditHistory, inspect, propose, reconcile } from '../assets'
import { ms, pieces, sequence } from '../contracts'
import {
  ascend, buyTalent, clearAbyss, mapCore, newAscension, previewAscension, previewReturn, quoteSource,
  readArrival, rehearseThunder, returnMortal, startThunder, strikeThunder, validateAscension,
  type Ascension, type Inheritance, type ThunderSetup,
} from './index'

const setup: ThunderSetup = {
  realm: 'r10.2', full: true, proof: 'event:合变', spirit: 32400, quenches: 0, solved: ['身', '地', '时'],
}
const actions = ['引', '承', '承', '引', '消', '引', '引', '引', '引'] as const
const trial = actions.reduce((s, a) => strikeThunder(s, a), startThunder(setup))
const ready = { ...newAscension(), spirit: setup.spirit - trial.spent }
const cross = (choice: Inheritance = '空核') => ascend(ready, choice, trial)
const owner = (s: Ascension, what: 'core' | 'relic') => inspect(s.book, s[what].subject, s.actor)

describe('天门：一次真正的交割', () => {
  it('requires a formal nine-strike witness and actual matching spirit, not a preview or flag', () => {
    expect(trial.status).toBe('ready')
    expect(ready.spirit).toBe(0)
    expect(() => ascend(ready, '空核', rehearseThunder(setup, actions))).toThrow(/九劫/)
    expect(() => ascend(ready, '空核', { ...trial, steps: trial.steps.slice(1) })).toThrow()
    expect(() => ascend(ready, '空核', { ...startThunder(setup), status: 'ready' })).toThrow()
    expect(() => ascend(newAscension(), '空核', trial)).toThrow(/实耗/)
    expect(() => ascend({ ...ready, qi: ready.qi - 1 }, '空行', trial)).toThrow(/大乘/)
    expect(() => ascend({ ...ready, pending: ['未交接高险'] }, '空行', trial)).toThrow(/高险/)
  })

  it.each(['空行', '空核', '铭器'] as const)('%s: quotes change nothing; only chosen identity moves', choice => {
    const before = structuredClone(ready)
    const q = previewAscension(ready, choice)
    expect(q).toMatchObject({ first: 60, domains: 20, core: 6, laws: 6, gain: 92, blocked: [], dustScattered: 11 })
    const upper = cross(choice)
    expect(ready).toEqual(before)
    expect(upper).toMatchObject({ plane: '上界', qi: 42000000, spirit: 9500, stones: 30000, epoch: 1,
      life: ready.life, rebirths: ready.rebirths, source: 92, floor: 0, dust: 0, dao: 6, frontier: 0 })
    expect(upper.archive[0].frontier).toBe(ready.frontier)
    for (const slot of ['core', 'relic'] as const) {
      const id = upper[slot].subject
      const right = owner(upper, slot)
      expect(right.owner).toBe(slot === 'core' ? choice === '空核' : choice === '铭器')
      expect(inspect(upper.book, id, ready.actor).use).toBe(false)
      expect(right.lot?.asset.origin).toBe(owner(ready, slot).lot?.asset.origin)
      expect(upper.book.world.assets.filter(a => a.subject === id)).toHaveLength(1)
    }
    expect(inspect(upper.book, 'item:候潮', 'person:清玄').owner).toBe(true)
    expect(auditHistory(upper.book.world, upper.book.history).ok).toBe(true)
    expect(reconcile(upper.book).ok).toBe(true)
    expect(() => ascend(upper, choice, trial)).toThrow()
    validateAscension(upper)
  })

  it('maps all three original rates once; exact decimals survive persisted JSON', () => {
    expect(cross().mapped).toEqual({ originalGeneration: 2, generation: 1, qi: '62', spirit: '666.5', forge: '31' })
    expect(mapCore({ ...ready.core, qi: '0.01', spirit: '9007199254740993', forge: '71.250' }))
      .toMatchObject({ qi: '0.0062', spirit: '5584463537939415.66', forge: '44.175' })
    expect(() => mapCore({ ...ready.core, qi: '1e+4' })).toThrow()
    expect(cross('铭器').mapped).toBeNull()
  })

  it('rejects a loan, gift, unmounted requirement, promise, nonempty core, pending tempering, invalid title', () => {
    const { world } = ready.book
    const loan = propose(ready.book, {
      actor: ready.actor, world: world.world, seen: world.version, rules: world.cursor.rules,
      authority: { kind: 'direct', basis: '本人签字' }, operation: 'op:借出真器', subject: ready.relic.subject,
      reason: '真借出后再查去向', action: { kind: 'loan', to: 'person:清玄', site: '清玄行囊' },
      quantity: pieces(1n), position: { at: ms(100n), stage: 3, sequence: sequence(0n), event: 'event:出借' },
    }, { permitted: true })
    if (loan.kind !== 'proposed') throw Error('借持反例未建立')
    expect(() => ascend({ ...ready, book: loan.preview }, '铭器', trial)).toThrow(/真品/)
    for (const change of [{ subject: 'item:候潮' }, { grade: '地' }, { installed: true }, { washing: true },
      { inscription: ' ' }, { willing: false }, { promised: true }] as const) {
      const altered = { ...ready, relic: { ...ready.relic, ...change } }
      expect(previewAscension(altered, '铭器').blocked.length).toBeGreaterThan(0)
      expect(() => ascend(altered, '铭器', trial)).toThrow()
    }
    expect(() => ascend({ ...ready, core: { ...ready.core, empty: false } }, '空核', trial)).toThrow(/空核/)
  })

  it('prices the union of real events, never the count of requests or entries in an array', () => {
    const a = quoteSource(ready.facts, ready.paid)
    const b = quoteSource({ domains: ['真胜-域1', '新域', '新域'], coreGeneration: 8,
      laws: Array.from({ length: 20 }, (_, i) => '新律' + i) }, a.next)
    expect(b).toMatchObject({ first: 0, domains: 2, core: 9, laws: 30, gain: 41 })
    expect(quoteSource(ready.facts, b.next).gain).toBe(0)
    expect(() => quoteSource({ ...ready.facts, coreGeneration: 1.5 }, ready.paid)).toThrow()
    expect(() => quoteSource({ ...ready.facts, laws: [''] }, ready.paid)).toThrow()
  })
})

describe('因果镜：新身而非再次登临', () => {
  it('cannot return before reading, in battle or mid-craft; need not defeat a single guardian', () => {
    const unread = cross()
    expect(() => returnMortal(unread)).toThrow(/未读/)
    const s = readArrival(unread)
    expect(() => readArrival(s)).toThrow()
    expect(() => returnMortal({ ...s, pending: ['战中', '炼器未决'] })).toThrow(/战中/)
    const q = previewReturn(s)
    expect(q).toMatchObject({ gain: 18, depth: 10, rank: 8, maxStones: 3870 })
    const m = returnMortal(s)
    expect(m).toMatchObject({ plane: '凡间', realm: 'r0', life: s.life + 1, epoch: s.epoch,
      qi: 20, spirit: 10, stones: 75, combatAttack: 0, source: 92, familiar: { r: 10, s: 2 } })
    expect(m.archive.map(a => a.kind)).toEqual(['登临', '回凡'])
    expect(m.fate?.seats).toHaveLength(3)
    expect(() => returnMortal(m)).toThrow()
    expect(() => ascend(m, '空行', trial)).toThrow()
    expect(() => buyTalent(m, '四象')).toThrow()
    expect(() => clearAbyss(m, 1)).toThrow()
    validateAscension(m)
  })

  it('E3 money is a real split, or one sealed heirloom, never both', () => {
    const upper = readArrival(cross('铭器'))
    const item = upper.relic.subject
    for (const invalid of [-1, 0.5, 3871, Infinity]) expect(() => returnMortal(upper, invalid)).toThrow()
    expect(() => returnMortal(upper, 10, item)).toThrow(/并带/)
    expect(() => returnMortal(upper, 0, 'item:候潮')).toThrow(/真物/)
    const cash = returnMortal(upper, 3870)
    const kept = returnMortal(upper, 0, item)
    expect(cash.stones).toBe(3945)
    expect(kept.stones).toBe(75)
    expect(owner(kept, 'relic')).toMatchObject({ owner: true, holder: true, dispose: false, free: { value: '0' } })
    expect(owner(cash, 'relic').use).toBe(false)
    for (const after of [cash, kept]) {
      validateAscension(after)
      expect(reconcile(after.book).ok).toBe(true)
    }
  })

  it('two life transitions do not issue old facts, rank reward, depth or paid proofs twice', () => {
    const first = returnMortal(readArrival(cross()))
    const again = ascend({ ...first, realm: 'r10.2', qi: ready.qi, spirit: 0 }, '空行',
      actions.reduce((s, a) => strikeThunder(s, a), startThunder({ ...setup, proof: 'event:再合变' })))
    expect(again.source).toBe(first.source)
    expect(again.archive.at(-1)?.gain).toBe(0)
    expect(previewReturn(readArrival(again)).gain).toBe(0)
    validateAscension(again)
  })
})
