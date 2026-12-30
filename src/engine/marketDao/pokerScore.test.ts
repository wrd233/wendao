import { describe, expect, it } from 'vitest'
import { relics } from '../../data/marketDao/artifacts.ts'
import { spells } from '../../data/marketDao/magic.ts'
import { cards, rules, sortCards, suits } from '../../data/marketDao/poker.ts'
import { appraise, maxShelf, rankHand, safeAdd } from './pokerScore.ts'
import { act, newSession } from './pokerSession.ts'
import type { Card, Pattern, Session } from './pokerTypes.ts'

const hand = (...ids: number[]) => ids.map(n => ({ ...cards[n - 1] }))
const keys = (items: Card[]) => items.map(c => c.id)
const seats = (...ids: string[]) => ids.map(id => ({ ...relics.find(r => r.id === id)! }))
const law = (id: string) => [rules.find(rule => rule.id === id)!]
const table = (chosen: Card[], ...names: string[]): Session => ({
  ...newSession(19, 1), hand: chosen, relics: seats(...names),
})
const plain = (items: Card[], ...names: string[]) => appraise(table(items, ...names), keys(items))

describe('灵牌 · 牌型只认同一组实牌', () => {
  it('四门各十三点，无重号；理牌只移动牌位，不改点数、镀层或目标', () => {
    expect(new Set(keys(cards)).size).toBe(52)
    for (const suit of suits) {
      expect(cards.filter(c => c.suit === suit).map(c => c.rank)).toEqual(Array.from({ length: 13 }, (_, i) => i + 1))
    }
    const shuffled = hand(52, 10, 14, 1, 27)
    shuffled[3].seal = '青灯紫印'
    expect(keys(sortCards(shuffled, 'suit'))).toEqual(['1', '10', '14', '27', '52'])
    expect(keys(sortCards(shuffled, 'rank'))).toEqual(['1', '14', '27', '10', '52'])
    expect(shuffled[3]).toMatchObject({ id: '1', seal: '青灯紫印' })
    expect(cards[0].seal).toBeUndefined()
  })

  const cases: [Pattern, number[], number[]][] = [
    ['散牌', [6, 15, 1, 11, 36], [1]],
    ['对子', [11, 9, 24, 3, 30], [11, 24]],
    ['两对', [9, 27, 3, 22, 16], [9, 3, 22, 16]],
    ['三条', [4, 29, 22, 17, 30], [4, 17, 30]],
    ['顺子', [4, 16, 27, 5, 41], [4, 16, 27, 5, 41]],
    ['顺子', [1, 23, 24, 25, 26], [1, 23, 24, 25, 26]],
    ['同花', [39, 28, 31, 30, 29], [39, 28, 31, 30, 29]],
    ['葫芦', [1, 11, 24, 14, 27], [1, 11, 24, 14, 27]],
    ['四条', [33, 34, 7, 20, 46], [33, 7, 20, 46]],
    ['同花顺', [10, 12, 11, 13, 1], [10, 12, 11, 13, 1]],
  ]
  it.each(cases)('%s · %j 只点亮真正参与的牌', (pattern, ids, scoring) => {
    const result = plain(hand(...ids))
    expect(result.pattern).toBe(pattern)
    expect(result.scoring).toEqual(scoring.map(String))
    expect(result.beats.filter(b => b.kind === 'good').map(b => ids[b.index])).toEqual(scoring)
  })

  it('五尊同堂必须有第五张实牌；双生鉴入备牌，再弃换实抽才成五条', () => {
    const s = newSession(18, 1)
    const ids = ['13', '26', '39', '52', '1', '2', '3', '4']
    const run = {
      ...s, hand: s.stock.filter(c => ids.includes(c.id)), reserve: keys(s.stock.filter(c => !ids.includes(c.id))),
      spells: [spells.find(p => p.id === 'clone')!],
    }
    expect(appraise(run, ['13', '26', '39', '52', '13']).beats).toEqual([])
    const copy = act(run, { type: 'cast', ids: ['13'], slot: 0 })
    expect(copy.hand).toEqual(run.hand)
    const drawn = act(copy, { type: 'swap', ids: ['1'] })
    const five = ['13', '26', '39', '52', 'copy-1']
    expect(appraise(drawn, five)).toMatchObject({ pattern: '五条', scoring: five })
    expect(drawn.stock).toHaveLength(53)
  })

  it('同花葫芦胜过普通葫芦和同花；万象只借花色、不借点数', () => {
    const full = hand(2, 15, 28, 7, 20)
    full[2].finish = '万象'
    expect(plain(full).pattern).toBe('葫芦')
    expect(plain(full, 'twin').pattern).toBe('同花葫芦')
    const mixed = hand(2, 3, 4, 5, 23)
    mixed[4].finish = '万象'
    expect(plain(mixed).pattern).toBe('同花')
    expect(plain(hand(13, 1, 15, 16, 17)).pattern).toBe('散牌')
  })

  it('太初可高可低，不可环绕；跳空与四张成局也遵此约', () => {
    expect(plain(hand(1, 12, 13, 11), 'compass').pattern).toBe('同花顺')
    expect(plain(hand(1, 3, 5, 7), 'compass', 'dice').pattern).toBe('同花顺')
    expect(plain(hand(1, 8, 10, 12), 'compass', 'dice').pattern).toBe('同花顺')
    expect(plain(hand(2, 4, 6, 8, 10), 'dice').pattern).toBe('同花顺')
    expect(plain(hand(12, 13, 1, 2), 'compass', 'dice').pattern).toBe('同花')
    expect(plain(hand(13, 1, 2, 3, 4), 'dice').pattern).toBe('同花')
    expect(plain(hand(2, 4, 6, 8, 11), 'dice').pattern).toBe('同花')
    expect(plain(hand(4, 17, 5, 6, 7), 'dice').pattern).toBe('对子')
  })

  it('四连与四色不能拼成假同花顺；多组同阶先选长、再选高货底', () => {
    const crossed = hand(2, 3, 4, 18, 9)
    expect(plain(crossed, 'compass')).toMatchObject({ pattern: '同花', scoring: ['2', '3', '4', '9'] })
    expect(plain(hand(2, 3, 4, 5, 9), 'compass')).toMatchObject({ pattern: '同花顺', scoring: ['2', '3', '4', '5'] })
    expect(plain(hand(2, 3, 4, 5, 6), 'compass').scoring).toHaveLength(5)
    expect(plain(hand(5, 18, 6, 7, 8), 'compass').scoring).toEqual(['5', '6', '7', '8'])
    const same = hand(5, 18, 32, 7, 8)
    same[1].finish = '包浆'
    expect(keys(rankHand(same, { compass: true }).scoring)).toEqual(['18', '32', '7', '8'])
  })

  it('黑灯让陪牌响，不把旁落的太初算入四连，也不抬高首尾跨度', () => {
    const line = hand(5, 19, 7, 21, 1)
    const base = plain(line, 'compass', 'black')
    const combo = plain(line, 'compass', 'black', 'horizon', 'crane', 'wind')
    expect(combo.pattern).toBe('顺子')
    expect(combo.scoring).toEqual(keys(line))
    expect(combo.eye).toBe(base.eye * 4)
  })
})

describe('算珠 · 只在各自阶段连响', () => {
  it('逐拍先红印鸣凤，再留手玄铁，再按席复刻；只收一次碎金', () => {
    const items = hand(10, 23, 3)
    items[0].finish = '鎏金'
    items[0].seal = '血契红印'
    items[2].finish = '玄铁'
    const s = table(items, 'mirror', 'phoenix', 'thunder')
    const bill = appraise(s, ['10', '23'])
    expect(bill.beats.map(b => b.kind)).toEqual([
      'pattern', 'good', 'good', 'good', 'good', 'good', 'good', 'good', 'held', 'relic', 'relic', 'relic', 'total',
    ])
    expect(bill.beats.filter(b => b.kind === 'good').map(b => b.index)).toEqual([0, 0, 0, 0, 0, 0, 1])
    expect(bill.beats.find(b => b.kind === 'held')).toMatchObject({ index: 2 })
    expect(bill.beats.find(b => b.kind === 'relic')).toMatchObject({ index: 0, echo: 1 })
    expect(bill.shattered.length).toBeLessThanOrEqual(1)
    expect(bill.bonus).toBe(bill.shattered.length * 6)
    expect(appraise(s, ['23', '10']).total).toBeLessThan(bill.total)
  })

  it('过满的乘区先限幅；最终槌价与跨槌累计不越过安全整数', () => {
    const items: Card[] = Array.from({ length: 5 }, (_, i) => ({
      id: '金' + i, rank: 13, suit: '鎏剑', finish: '鎏金', seal: '血契红印',
    }))
    const s = table(items, 'mirror', 'axe', 'bird', 'phoenix', 'shell')
    s.levels.五条 = 99_999
    const bill = appraise(s, keys(items))
    expect(bill.total).toBe(Number.MAX_SAFE_INTEGER)
    expect(safeAdd(bill.total, bill.total)).toBe(Number.MAX_SAFE_INTEGER)
    expect(bill.beats.every(b => Number.isFinite(b.eye) && Number.isSafeInteger(b.base))).toBe(true)
    expect(bill.beats.map(b => b.label).join('')).not.toMatch(/NaN|Infinity/)
  })

  it('空镜、归潮自指与相互照见皆静默，封掉的末席不被唤醒', () => {
    const items = hand(2, 3, 4, 5, 7)
    const price = plain(items).total
    for (const names of [['shell'], ['mirror'], ['mirror', 'shell'], ['shell', 'mirror']]) {
      const score = plain(items, ...names)
      expect(score.total).toBe(price)
      expect(score.beats.filter(b => b.kind === 'relic').every(b => b.label.endsWith('空照'))).toBe(true)
    }
    const s = table(items, 'twin', 'black', 'crane', 'mirror', 'triple')
    expect(appraise(s, keys(items)).total).toBe(price * 9)
    expect(appraise({ ...s, rules: law('mute') }, keys(items)).total).toBe(price)
  })
})

describe('十二夜规 · 不靠遮住牌面加难', () => {
  it('四席限摆、首件免底、尊者退席、逢双失色、丹火熄尽', () => {
    expect(rules).toHaveLength(12)
    expect(new Set(rules.map(r => r.id)).size).toBe(12)
    const items = hand(2, 28, 3, 4, 13)
    const under = (id: string, ids: string[]) => appraise({ ...table(items), rules: law(id) }, ids)
    expect(maxShelf({ ...table(items), rules: law('narrow') })).toBe(4)
    expect(under('narrow', keys(items)).beats).toEqual([])
    expect(under('first', ['2', '28'])).toMatchObject({ base: 22, eye: 2 })
    expect(under('court', ['13'])).toMatchObject({ base: 10, eye: 1 })
    expect(under('odd', ['4'])).toMatchObject({ base: 10, eye: 1 })
    expect(under('odd', ['3'])).toMatchObject({ base: 13, eye: 2 })
    expect(under('red', ['2', '28'])).toMatchObject({ base: 22, eye: 3 })
  })

  it('首末槌、单张与满摆、异色、存银均有对应的解法', () => {
    const items = hand(2, 3, 4, 7, 9, 17, 33, 48)
    const check = (id: string, ids: string[], change: Partial<Session> = {}) =>
      appraise({ ...table(items), ...change, rules: law(id) }, ids).eye
    expect(check('tithe', ['2'])).toBe(0.7)
    expect(check('tithe', ['2'], { hits: 3, hammers: 1 })).toBe(2)
    expect(check('single', ['2'])).toBe(3)
    expect(check('single', ['2', '3', '4', '7', '9'])).toBe(3.5)
    expect(check('variety', ['2'])).toBe(0.5)
    expect(check('variety', ['2', '17', '33', '48'])).toBe(3)
    expect(check('empty', ['2'])).toBe(2)
    expect(check('empty', ['2'], { silver: 15 })).toBe(0.5)
  })

  it('禁玄铁不禁红印，禁红印不禁玄铁，两条并行也只扣各自效果', () => {
    const items = hand(2, 4)
    items[0].seal = '血契红印'
    items[1].finish = '玄铁'
    const s = table(items, 'snow')
    expect(appraise(s, ['2'])).toMatchObject({ base: 14, eye: 2.55 })
    expect(appraise({ ...s, rules: law('steel') }, ['2'])).toMatchObject({ base: 14, eye: 1 })
    expect(appraise({ ...s, rules: law('redseal') }, ['2'])).toMatchObject({ base: 12, eye: 2.55 })
    expect(appraise({ ...s, rules: [...law('redseal'), ...law('steel')] }, ['2'])).toMatchObject({ base: 12, eye: 1 })
  })
})
