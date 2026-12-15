import { describe, expect, it } from 'vitest'
import { ms } from '../contracts'
import {
  FATES, canUseFate, chooseFate, circleFates, designateFate, designationPrice,
  fateEffects, fateFlowQuarters, fateImbalance, fateMindCost, fatePool, fateWorkTime,
  openFate, rerollFate, useFate, type Fate, type FateInput, type FateState,
} from './index'

const input: FateInput = { actor: 'person:沈砚', life: 2, seed: '17', fruit: 43 }
const names = (s: FateState) => s.seats.map(seat => seat.fate)
const draws = (s: FateState) => s.cursor.random.streams.map(stream => stream.triggered.value)
const restore = (s: FateState): FateState => JSON.parse(JSON.stringify(s))
const endowed = (name: Fate) => designateFate(openFate(input), name)

describe('E1 · 三席只在本人落笔时抽取', () => {
  it('locks a fixed 64-bit vector by seed, lineage and seat; no first-life lottery', () => {
    expect(() => openFate({ ...input, life: 1 })).toThrow('初世')
    expect(() => openFate({ ...input, seed: '017' })).toThrow()
    expect(() => openFate({ ...input, fruit: -1 })).toThrow()
    const chosen = openFate(input)
    // G03 residues: 883547587527990797 % 8 = 5, 17157968057043447818 % 7 = 2,
    // 16573496812589485132 % 6 = 4. Remove each selected name in E1 order.
    expect(names(chosen)).toEqual(['丹道宗师', '先天五行灵体', '万象老祖'])
    expect(chosen.seats.map(s => s.kind)).toEqual(['余韵', '天生', '宿缘'])
    expect(draws(chosen)).toEqual(['1', '1', '1'])
    expect(openFate(input)).toEqual(restore(chosen))
    expect(names(openFate({ ...input, life: 3 }))).toEqual(['雷劫道体', '气运掠夺者', '万象老祖'])
  })

  it('deduplicates each question per category, caps weights, and allows a shared judgment', () => {
    const evidence = [
      ...['救人', '护舟', '接力', '试剑', '试剑'].map(problem => ({ fate: '天生剑胎' as const, problem })),
      { fate: '万象老祖' as const, problem: '救人' },
    ]
    const pool = fatePool({ evidence }, '余韵')
    expect(pool.map(p => [p.fate, p.weight])).toEqual([['天生剑胎', 4], ['万象老祖', 2]])
    expect(pool[0].reason.match(/试剑/g)).toHaveLength(1)
    expect(openFate({ ...input, evidence }).seats[0].fate).toBe('万象老祖') // first ticket 5 of 6
    expect(fatePool({ evidence }, '天生', ['万象老祖']).map(p => p.weight)).toEqual(Array(7).fill(1))
    expect(fatePool({}, '余韵').map(p => p.weight)).toEqual(Array(8).fill(1))
  })

  it('gives three equally evidenced categories equal chance, then one in seven', () => {
    const evidence = FATES.slice(0, 3).map(fate => ({ fate, problem: '护舟' }))
    expect(fatePool({ evidence }, '余韵').map(p => p.weight)).toEqual([2, 2, 2])
    const a = openFate({ ...input, evidence })
    const b = openFate({ ...input, evidence: [...evidence].reverse() })
    expect(a.seats).toEqual(b.seats)
    expect(names(a).slice(0, 2)).toEqual(['先天五行灵体', '气运掠夺者'])
  })

  it('filters unreachable and resolved bonds, and weights names rather than the number of friends', () => {
    const bonds: NonNullable<FateInput['bonds']> = [
      { fate: '天生剑胎', relation: '清玄求教', unresolved: true, reachable: true },
      { fate: '天生剑胎', relation: '舟子问剑', unresolved: true, reachable: true },
      { fate: '雷劫道体', relation: '引雷之约', unresolved: true, reachable: true },
      { fate: '气运掠夺者', relation: '旧人不在', unresolved: true, reachable: false },
      { fate: '岁华行者', relation: '已还清', unresolved: false, reachable: true },
    ]
    expect(fatePool({ bonds }, '宿缘').map(p => [p.fate, p.weight]))
      .toEqual([['天生剑胎', 1], ['雷劫道体', 1]])
    expect(fatePool({ bonds }, '宿缘', ['天生剑胎', '雷劫道体'])).toHaveLength(6)
    const offer = openFate({ ...input, bonds })
    expect(offer.seats[2].fate).toBe('天生剑胎')
    expect(offer.seats[2].reason).toContain('清玄求教')
    expect(designateFate(offer, '岁华行者').bonds).toEqual(bonds)
  })

  it('retains the third seat without consuming its stream and resumes both rerolls across refresh', () => {
    const initial = openFate(input)
    const once = rerollFate(restore(initial), 2)
    expect(names(once)).toEqual(['天生剑胎', '岁华行者', '万象老祖'])
    expect(once.seats[2]).toEqual(initial.seats[2])
    expect([once.fruit, once.rerolls, draws(once)]).toEqual([38, 1, ['2', '2', '1']])
    const twice = rerollFate(restore(once))
    expect(names(twice)).toEqual(['先天五行灵体', '万象老祖', '气运掠夺者'])
    expect([twice.fruit, twice.rerolls, draws(twice)]).toEqual([33, 2, ['3', '3', '2']])
    expect(() => rerollFate(once, 1)).toThrow('首次')
    expect(() => rerollFate(twice)).toThrow('两次')
    expect(rerollFate(once)).toEqual(twice)
    expect([initial.fruit, initial.rerolls, draws(initial)]).toEqual([43, 0, ['1', '1', '1']])
  })

  it.each([0, 1, 2])('reserves slot %i before dealing, including a supported later slot', keep => {
    const state = openFate({ ...input, evidence: [{ fate: '天生剑胎', problem: '护舟' }] })
    const next = rerollFate(state, keep)
    expect(next.seats[keep]).toEqual(state.seats[keep])
    expect(new Set(names(next)).size).toBe(3)
    expect(draws(next)[keep]).toBe('1')
  })

  it('pays 5 per retry, 15 to designate, 0 to accept a seat and never rolls during final selection', () => {
    const initial = openFate(input)
    const snapshot = restore(initial)
    const free = chooseFate(initial, '丹道宗师')
    const specified = designateFate(initial, '雷劫道体')
    expect([free.fruit, specified.fruit]).toEqual([43, 28])
    expect(specified.seen).toContain('雷劫道体')
    expect(specified.cursor).toEqual(initial.cursor)
    expect(free.cursor).toEqual(initial.cursor)
    expect(() => chooseFate(initial, '雷劫道体')).toThrow('三席')
    expect(() => rerollFate(initial, 3)).toThrow()
    expect(() => chooseFate(free, '丹道宗师')).toThrow('定命')
    expect(() => designateFate(specified, '天生剑胎')).toThrow('定命')
    expect(() => rerollFate(specified)).toThrow('定命')
    expect(initial).toEqual(snapshot)
  })

  it('locks exactly two off-seat discounts at six distinct observations; a third still costs fifteen', () => {
    const initial = openFate(input)
    const twice = rerollFate(rerollFate(initial, 2))
    expect(twice.seen).toHaveLength(6)
    const options = ['万毒圣体', '雷劫道体'] as const
    expect(() => circleFates(initial, options)).toThrow('六种')
    expect(() => circleFates(twice, [options[0], options[0]])).toThrow('不同')
    expect(() => circleFates(twice, [options[0], twice.seats[0].fate])).toThrow('席外')
    const circled = circleFates(twice, options)
    expect(() => circleFates(circled, ['天生剑胎', '丹道宗师'])).toThrow('已圈定')
    expect(circled.cursor).toEqual(twice.cursor)
    expect(designationPrice(circled, '万毒圣体')).toBe(10)
    expect(designationPrice(circled, '天生剑胎')).toBe(15)
    expect(designationPrice(circled, '先天五行灵体')).toBe(0)
    expect(designateFate(restore(circled), '雷劫道体').fruit).toBe(23)
  })

  it('insufficient fruit, bad evidence and malformed input fail before spending or committing', () => {
    const poor = openFate({ ...input, fruit: 4 })
    expect(() => rerollFate(poor)).toThrow('五道果')
    expect(() => designateFate(poor, '天生剑胎')).toThrow('15')
    expect(() => openFate({ ...input, evidence: [{ fate: '天生剑胎', problem: '' }] })).toThrow('实证')
    expect(() => designateFate(poor, '伪命' as Fate)).toThrow('未知命格')
    expect(poor.fruit).toBe(4)
    expect(draws(poor)).toEqual(['1', '1', '1'])
  })

  it('does not let a stale stream or an invented discount bypass an actual receipt', () => {
    const original = openFate(input)
    const paid = rerollFate(original)
    const stale = { ...paid, cursor: { ...paid.cursor, random: original.cursor.random } }
    expect(() => rerollFate(stale)).toThrow('天命游标')
    expect(() => chooseFate({ ...paid, life: 3 }, paid.seats[0].fate)).toThrow('天命游标')
    expect(() => designateFate({ ...original, circled: ['岁华行者'] }, '岁华行者')).toThrow('命席记录')
    expect(draws(paid)).toEqual(['2', '2', '2'])
  })

  it('can mark two prior unoffered names while keeping a seat; all later selection is explicit', () => {
    const known = openFate({ ...input, seen: FATES.slice(0, 6) })
    const held = rerollFate(known, 2, ['雷劫道体', '万毒圣体'])
    expect(held.chosen).toBeNull()
    expect(held.fruit).toBe(38)
    expect(designateFate(restore(held), '雷劫道体').fruit).toBe(28)
  })
})

describe('E1–E3 · 当世能力与历世所知分账', () => {
  it('does not grant any seat early, spend a chance on preview or carry active traits to a new body', () => {
    const pending = openFate(input)
    const medicine = { kind: '陌药辨火', ref: '青灵草迟发' } as const
    expect(canUseFate(pending, medicine)).toBe(false)
    expect(() => useFate(pending, medicine)).toThrow('机缘')
    expect(fateEffects(pending.chosen)).toMatchObject({
      fullHoursBonus: 0, furnaceWorkPercent: 100, lightningMindPercent: 100, extraNearbyClues: 0,
    })
    const chosen = chooseFate(pending, '丹道宗师')
    expect(canUseFate(chosen, medicine)).toBe(true)
    expect(canUseFate(chosen, medicine)).toBe(true)
    const learned = useFate(chosen, medicine).state
    expect(learned.knowledge).toEqual(['青灵草迟发'])
    expect(canUseFate(restore(learned), { ...medicine, ref: '另一味药' })).toBe(false)
    const next = openFate({ ...input, life: 3, seen: learned.seen, knowledge: learned.knowledge })
    expect(next.knowledge).toEqual(learned.knowledge)
    expect(next.seen).toEqual(expect.arrayContaining([...learned.seen]))
    expect(next.chosen).toBeNull()
    expect(next.uses).toEqual([])
    expect(learned.cursor).toEqual(pending.cursor)
  })

  it('天生剑胎: one initial preview, one forty-percent branch sharing the main trigger', () => {
    const lesson = { kind: '初授双轨', ref: '初学双轨' } as const
    const { state } = useFate(endowed('天生剑胎'), lesson)
    expect(fateEffects(state.chosen)).toMatchObject({ splitPercent: 40, sharedTrigger: true })
    expect(() => useFate(restore(state), lesson)).toThrow('机缘')
  })

  it('万毒圣体: split applications cannot evade imbalance from the third layer', () => {
    const { state } = useFate(endowed('万毒圣体'), { kind: '首试毒相', ref: '首次试雾' })
    expect(fateImbalance(state.chosen, 0, 2)).toBe(0)
    expect(fateImbalance(state.chosen, 0, 5)).toBe(3)
    expect(fateImbalance(state.chosen, 1, 4)).toBe(3)
    expect(fateImbalance(null, 0, 2)).toBe(2)
  })

  it('先天五行灵体: preview is not water, the first real connection transmits 5/4 at most', () => {
    const { state } = useFate(endowed('先天五行灵体'), { kind: '首府水路', ref: '药田引水' })
    const link = { kind: '自然相生', ref: '东渠', connected: true } as const
    expect(fateFlowQuarters(state, link.ref, 7, 30)).toBe(28n)
    expect(canUseFate(state, { ...link, connected: false })).toBe(false)
    const live = useFate(state, link).state
    expect(fateFlowQuarters(live, '东渠', 7, 30)).toBe(35n)
    expect(fateFlowQuarters(live, '东渠', 7, 8)).toBe(32n)
    expect(fateFlowQuarters(live, '东渠', 7, 0)).toBe(0n)
    expect(fateFlowQuarters(live, '西渠', 7, 30)).toBe(28n)
    expect(canUseFate(live, { ...link, ref: '西渠' })).toBe(false)
  })

  it('气运掠夺者: one nearby clue, one extra step per directed first miss, no item', () => {
    const search = { kind: '定向落空', ref: '寻剑初访', search: '候潮' } as const
    const { state, searchProgress } = useFate(endowed('气运掠夺者'), search)
    expect(fateEffects(state.chosen).extraNearbyClues).toBe(1)
    expect(searchProgress).toBe(1)
    expect(canUseFate(restore(state), { ...search, ref: '寻剑再访' })).toBe(false)
    expect(canUseFate(state, { ...search, ref: '寻草初访', search: '青灵草' })).toBe(true)
    expect(state.knowledge).toEqual(['寻剑初访'])
  })

  it('雷劫道体: round each use upward independently and show two routes for the first strike', () => {
    expect(fateEffects('雷劫道体').firstLightningDirections).toBe(2)
    expect(fateMindCost('雷劫道体', 34)).toBe(24)
    expect(fateMindCost('雷劫道体', 16)).toBe(12)
    expect(fateMindCost(null, 34)).toBe(34)
  })

  it('丹道宗师 and 万象老祖: limit exact time reductions to ordinary furnaces and companion messages', () => {
    expect(fateEffects('丹道宗师').description).toContain('生来辨火')
    expect(fateEffects('万象老祖').teachingComparison).toBe(true)
    expect(fateWorkTime('丹道宗师', '常炉', ms(1001n))).toEqual(ms(801n))
    expect(fateWorkTime('万象老祖', '同行传讯', ms(1000n))).toEqual(ms(750n))
    expect(fateWorkTime('万象老祖', '常炉', ms(1000n))).toEqual(ms(1000n))
    expect(fateWorkTime('丹道宗师', '其他', ms(1000n))).toEqual(ms(1000n))
  })

  it('岁华行者: six more hours, a common trace per season and no reopening a forfeited route', () => {
    const chosen = endowed('岁华行者')
    const trace = { kind: '存回寻痕', ref: '春汛', season: '景和三年春', common: true, forfeited: false } as const
    expect(fateEffects(chosen.chosen).fullHoursBonus).toBe(6)
    expect(canUseFate(chosen, { ...trace, common: false })).toBe(false)
    expect(canUseFate(chosen, { ...trace, forfeited: true })).toBe(false)
    const learned = useFate(chosen, trace).state
    expect(canUseFate(learned, { ...trace, ref: '春雷' })).toBe(false)
    expect(canUseFate(learned, { ...trace, ref: '夏雨', season: '景和三年夏' })).toBe(true)
  })
})
