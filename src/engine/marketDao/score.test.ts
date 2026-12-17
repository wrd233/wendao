import { describe, expect, it } from 'vitest'
import { goods, patterns, relics } from '../../data/marketDao/catalog.ts'
import { rules } from '../../data/marketDao/rules.ts'
import { appraise, isHidden, maxShelf, schoolOf } from './score.ts'
import { act, newSession } from './session.ts'
import type { Session } from './types.ts'

const source = newSession(41, 1)
const ids = (names: string) => names.split(' ').filter(Boolean)

function table(wares: string, seats = '', signs = '', extra: Partial<Session> = {}): Session {
  return {
    ...source, ...extra,
    hand: ids(wares).map(id => goods.find(g => g.id === id)!),
    relics: ids(seats).map(id => relics.find(r => r.id === id)!),
    rules: ids(signs).map(id => rules.find(r => r.id === id)!),
  }
}

function hammer(wares: string, seats = '', signs = '', extra: Partial<Session> = {}) {
  return appraise(table(wares, seats, signs, extra), ids(wares))
}

const patternsByHand = {
  孤品单鉴: 'jade-1',
  成双成对: 'jade-1 jade-2',
  两两相映: 'jade-1 jade-2 bronze-3 bronze-4',
  同窑三绝: 'jade-1 jade-2 jade-3',
  三才清供: 'jade-1 bronze-3 porcelain-5',
  四象同朝: 'jade-1 jade-2 bronze-1 porcelain-2',
  五德镇堂: 'jade-1 bronze-1 porcelain-2 charm-2 odd-2',
  浑水摸鱼: 'jade-5 bronze-2 porcelain-2 charm-2 odd-2',
}
const one = patternsByHand.孤品单鉴
const pair = patternsByHand.成双成对
const trio = patternsByHand.三才清供
const five = patternsByHand.五德镇堂
const mixed = 'jade-1 jade-5'
const pairFake = 'jade-5 jade-8'
const pure = 'jade-1 porcelain-2'

describe('掌眼：从行话底价到最后一声', () => {
  it('八种行话都能组成，判真赝优先于五德，五德优先于同朝', () => {
    expect(Object.keys(patternsByHand).sort()).toEqual([...patterns].sort())
    for (const [pattern, wares] of Object.entries(patternsByHand)) expect(hammer(wares).pattern).toBe(pattern)
    expect(hammer('jade-1 jade-2 jade-3 bronze-3 porcelain-5').pattern).toBe('同窑三绝')
    expect(hammer('jade-1 jade-2 bronze-3 bronze-4 porcelain-5').pattern).toBe('三才清供')
  })

  it('先点睛再翻倍，原两件不动；预估、落槌、逐拍和无演出搜索同算', () => {
    const s = table(pair, 'bell ink')
    const frozen = structuredClone(s)
    const t = act(s, { type: 'move', from: 0, to: 1 })
    expect(appraise(s, ids(pair))).toMatchObject({ base: 152, eye: 8, total: 1216 })
    const result = appraise(t, ids(pair))
    expect(result).toMatchObject({ base: 152, eye: 12, total: 1824 })
    expect(result.beats.map(b => [b.kind, b.index, b.base, b.eye])).toEqual([
      ['pattern', 0, 20, 2], ['good', 0, 80, 2], ['good', 1, 152, 2],
      ['relic', 0, 152, 6], ['relic', 1, 152, 12], ['total', 0, 152, 12],
    ])
    expect(act(t, { type: 'hammer', ids: ids(pair) }).last).toEqual(result)
    expect(appraise(t, ids(pair), false)).toEqual({ ...result, beats: [] })
    expect(s).toEqual(frozen)
  })

  it('血契加眼与点翠依上架顺序分别结算，赝品无货底，包浆多三十', () => {
    expect(hammer('jade-4 jade-6')).toMatchObject({ base: 122, eye: 6, total: 732 })
    expect(hammer('jade-6 jade-4')).toMatchObject({ base: 122, eye: 5, total: 610 })
    expect(hammer('jade-5')).toMatchObject({ base: 0, eye: 1, total: 0 })
    expect(hammer('jade-3')).toMatchObject({ base: 98, eye: 1, total: 98 })
  })

  it('流派看实际搭配而非免费起手或空选偏好，平局先看所选再看靠前席位', () => {
    expect(schoolOf(table(pair, 'bell ink lamp'))).toBe('孤品独绝')
    expect(schoolOf(table(pair, 'ink dew lamp', '', { route: '孤品独绝' }))).toBe('孤品独绝')
    expect(schoolOf(table(pair, 'ink dew lamp', '', { route: '血契豪赌' }))).toBe('玉瓷清供')
    expect(schoolOf(table(pair, 'ink dew lamp pearl', '', { route: '玉瓷清供' }))).toBe('孤品独绝')
  })
})

// Expected values are hand-calculated, independent of the implementation and the simulation policy.
const effects: [string, string, string, number, number, Partial<Session>?][] = [
  ['ink', one, 'ink', 60, 5],
  ['bell', one, 'bell', 60, 2],
  ['dew', pure, 'dew', 142, 7],
  ['bowl', pure, 'bowl', 302, 1],
  ['pure', pure, 'pure', 142, 2.5],
  ['glaze', 'porcelain-2 porcelain-5', 'glaze', 170, 3.92],
  ['bridge', pure, 'bridge', 142, 2],
  ['mirror', pairFake, 'mirror', 100, 19],
  ['black', pairFake, 'black', 100, 12.5],
  ['seal', pairFake, 'seal', 420, 5],
  ['crowd', pairFake, 'crowd', 100, 15],
  ['mask', mixed, 'mask', 80, 4],
  ['bank', one, 'bank', 60, 13, { silver: 47 }],
  ['abacus', one, 'abacus', 300, 1, { silver: 37 }],
  ['vault', one, 'vault', 60, 2, { silver: 12 }],
  ['debt', one, 'debt', 60, 2.2, { silver: 4 }],
  ['cash', one, 'cash', 60, 2.0736, { silver: 48 }],
  ['lamp', one, 'lamp', 360, 1],
  ['pearl', one, 'pearl', 60, 17],
  ['solitary', one, 'solitary', 60, 3],
  ['stamp', 'jade-6', 'stamp', 46, 6],
  ['trim', one, 'trim', 60, 2, { stock: goods.slice(2) }],
  ['first', one, 'ink bell first', 60, 14],
  ['last', one, 'ink last bell', 60, 20],
  ['left', one, 'ink bell left', 60, 20],
  ['twin', one, 'ink bell twin', 60, 28],
  ['ring', one, 'ring ink bell', 60, 22],
  ['oath', one, 'oath', 60, 13, { opened: 3 }],
  ['scar', one, 'scar', 60, 3, { curses: 1 }],
  ['blade', 'jade-4', 'blade', 56, 6],
  ['bone', 'jade-4 bronze-5', 'bone', 364, 5],
  ['pact', one, 'pact', 60, 2, { opened: 2 }],
  ['scroll', trio, 'scroll', 253, 13],
  ['host', one, 'host ink', 140, 5],
  ['lantern', 'jade-3', 'lantern', 98, 2.5],
  ['tide', trio, 'tide', 253, 12],
]

describe('掌眼秘器：逐件核算', () => {
  it('秘器与断言一一匹配', () => {
    expect(effects.map(row => row[0]).sort()).toEqual(relics.map(r => r.id).sort())
  })
  it.each(effects)('%s', (_key, wares, seats, base, eye, extra) => {
    const score = hammer(wares, seats, '', extra)
    expect(score).toMatchObject({ base, eye, total: Math.floor(base * Math.round(eye * 10000) / 10000) })
  })
  it('恰好不足门槛不应，未开匣不凭空加眼', () => {
    expect(hammer(one, 'oath pact scar blade bone', '', { opened: 0, curses: 0 }).eye).toBe(1)
    expect(hammer(one, 'debt vault trim stamp pure', '', { silver: 11, stock: goods.slice(1) }).eye).toBe(1)
    expect(hammer('jade-6 jade-1', 'stamp lamp pearl solitary mask')).toMatchObject({ base: 126, eye: 3 })
    expect(hammer(one, 'bank abacus cash', '', { silver: 7 })).toMatchObject({ base: 116, eye: 3 })
    expect(hammer(mixed, 'crowd tide')).toMatchObject({ base: 80, eye: 2 })
  })
  it('空席、自己、复判相邻不递归；同源触发二十响仍结清且不出现非有限数', () => {
    expect(hammer(one, 'left first twin last').beats.map(b => b.label)).toEqual([
      '孤品单鉴', '+60', '无应', '无应', '无应', '无应', '60',
    ])
    const stock = 'porcelain-1 porcelain-2 porcelain-4 porcelain-5 porcelain-6'
    const s = table(stock, 'glaze pure twin first bell')
    const score = appraise(s, ids(stock))
    expect(score).toMatchObject({ base: 434, eye: 11667.5918, total: 5063734 })
    expect(score.beats.filter(b => b.kind === 'relic')).toHaveLength(20)
    expect(score.beats.every(b => Number.isFinite(b.eye) && Number.isFinite(b.base))).toBe(true)
    expect(appraise(s, ids(stock), false).total).toBe(5063734)
  })
})

describe('鬼市暗规：边界、反制与叠加', () => {
  it('十二道暗规都有定值或可操作性断言', () => {
    expect(rules.map(r => r.id).sort()).toEqual(ids('copper judge narrow veil ice crowd clan first tithe rust mute solitary').sort())
  })
  it('青铜失色、碎瓷沉江可叠；同件货底至多扣一次', () => {
    expect(hammer(trio, '', 'copper')).toMatchObject({ base: 173, eye: 6 })
    expect(hammer(trio, '', 'ice')).toMatchObject({ base: 185, eye: 6 })
    expect(hammer(trio, '', 'copper ice')).toMatchObject({ base: 105, eye: 9 })
    expect(hammer('bronze-1 jade-2', '', 'first copper')).toMatchObject({ base: 72, eye: 1.5 })
    expect(hammer('jade-2 bronze-1', '', 'first')).toMatchObject({ base: 88, eye: 1 })
  })
  it('真赝混搭眼力减半，纯赝不减；黑灯可抵，封尾不借位', () => {
    expect(hammer(mixed, 'ink', 'judge').eye).toBe(3)
    expect(hammer(pairFake, '', 'judge').eye).toBe(5)
    expect(hammer(mixed, 'black', 'judge').eye).toBe(5)
    expect(hammer(mixed, 'ink last vault pact black', 'judge mute', { silver: 4 }).eye).toBe(3)
    expect(hammer(one, 'ink last vault pact bell', 'mute', { silver: 4 }).eye).toBe(5)
  })
  it('限定三件的暗规不吞槌；覆面遮前两件，离案解封', () => {
    const s = table(five, '', 'narrow veil')
    expect(maxShelf(s)).toBe(3)
    expect(act(s, { type: 'hammer', ids: ids(five) })).toBe(s)
    expect(act(s, { type: 'hammer', ids: ids(five).slice(0, 3) }).hammers).toBe(2)
    expect(s.hand.map(g => isHidden(s, g))).toEqual([true, true, false, false, false])
    expect(isHidden({ ...s, phase: 'shop' }, s.hand[0])).toBe(false)
  })
  it('五件留白折半、一两件加成；三种脉络降价', () => {
    expect(hammer(five, '', 'crowd').eye).toBe(3)
    expect(hammer(trio, '', 'crowd').eye).toBe(4)
    expect(hammer(pair, '', 'crowd').eye).toBe(3)
    expect(hammer(trio, '', 'clan').eye).toBe(2)
    expect(hammer(pair, '', 'clan').eye).toBe(2)
  })
  it('头槌、次槌、末槌各有时价；重古轻金双重折算；孤灯一件才翻倍', () => {
    expect([3, 2, 1].map(hammers => hammer(pair, '', 'tithe', { hammers }).eye)).toEqual([1.5, 2, 3])
    expect(hammer('jade-3 jade-6', '', 'rust').eye).toBe(3.375)
    expect(hammer(one, '', 'solitary').eye).toBe(2)
    expect(hammer(pair, '', 'solitary').eye).toBe(1.6)
  })
})
