import { describe, expect, it } from 'vitest'
import { relics } from '../../data/marketDao/artifacts.ts'
import { spells } from '../../data/marketDao/magic.ts'
import { schools, sortCards, suits } from '../../data/marketDao/poker.ts'
import { blank, type Page } from './archive.ts'
import { play, replay } from './pokerArchive.ts'
import { nextAction } from './pokerSweep.ts'
import { canCast, castSpell } from './magic.ts'
import { act, newSession } from './pokerSession.ts'
import type { Action, Cast, Session } from './pokerTypes.ts'

const spell = (id: string) => spells.find(item => item.id === id)!
const cast = (ids: string[] = [], form: Partial<Cast> = {}): Cast => ({ type: 'cast', ids, slot: 0, ...form })
const read = (s: Session, id: string) => s.stock.find(c => c.id === id)

function tray(...tools: string[]): Session {
  const s = newSession(1901, 1)
  const inHand = ['1', '2', '7', '10', '11', '13', '15', '39']
  return {
    ...s, spells: tools.map(spell), relics: [], target: 9999999,
    hand: sortCards(s.stock.filter(c => inHand.includes(c.id)), s.sort),
    reserve: s.stock.map(c => c.id).filter(id => !inHand.includes(id)),
  }
}

function refused(s: Session, a: Cast) {
  expect(canCast(s, a)).toBe(false)
  expect(castSpell(s, a)).toBe(s)
  expect(act(s, a)).toBe(s)
}

describe('双席奇术 · 选牌与交割', () => {
  it.each(spells)('$name：可预演、可复现，只有成交才移去所用一席', item => {
    const table = tray('purple', item.id)
    const s = { ...table, hits: 1, played: [read(table, '12')!] }
    const form: Partial<Cast> = { slot: 1 }
    if (item.choice === 'suit') form.suit = '幽符'
    if (item.choice === 'gold') form.choice = '鎏金'
    const targets = ['1', '2', '15', '39']
    const a = cast(targets.slice(0, item.min), form)
    const before = structuredClone(s)
    expect(canCast(s, a)).toBe(true)
    const output = act(s, a)
    expect(output.spells).toEqual([spell('purple')])
    expect(act(structuredClone(s), a)).toEqual(output)
    expect(s).toEqual(before)
    if (item.min) refused(s, cast(targets.slice(0, item.min - 1), form))
    refused(s, cast(targets.slice(0, item.max + 1), form))
    for (const phase of ['box', 'won', 'lost'] as const) refused({ ...s, phase }, a)
  })

  it('残缺手势、伪造花色、错印、重复与越席一概不扣宝', () => {
    const s = tray('recolor', 'gild')
    const valid = cast(['1'], { suit: '青阵' })
    for (const slot of [-1, 0.5, 2, NaN]) refused(s, { ...valid, slot })
    for (const ids of [['1', '1'], ['1', '52'], ['1', '?'], ['1', '2', '7', '10']]) refused(s, { ...valid, ids })
    refused(s, { ...valid, ids: null } as unknown as Cast)
    refused(s, { ...valid, suit: '靛青' } as unknown as Cast)
    refused(s, { ...valid, choice: '鎏金' })
    refused(s, { ...valid, suit: '赤丹' })
    refused(s, cast(['2']))
    refused(s, cast(['2'], { slot: 1 }))
    refused(s, cast(['2'], { slot: 1, choice: '血契红印', suit: '青阵' }))
    refused(tray('raise'), cast(['1', '2'], { choice: '鎏金' }))
    refused(tray('raise'), cast(['1', '1']))
    refused(tray('flip'), cast(['7']))
    refused(tray(), valid)
  })

  it('改色可以夹着同色牌；手牌与牌库同步，不改点数、镀层和双层共存的印', () => {
    const gold = act(tray('gild', 'gild'), cast(['1'], { choice: '鎏金' }))
    refused(gold, cast(['1'], { choice: '鎏金' }))
    const red = act(gold, cast(['1'], { choice: '血契红印' }))
    const s: Session = { ...red, sort: 'suit', spells: [spell('recolor'), spell('purple')] }
    const paint = cast(['1', '15', '39'], { suit: '青阵' })
    const next = act(s, paint)
    expect(read(next, '1')).toMatchObject({ rank: 1, suit: '青阵', seal: '血契红印', finish: '鎏金' })
    expect(read(next, '15')).toMatchObject({ rank: 2, suit: '青阵' })
    expect(read(next, '39')).toBe(read(s, '39'))
    expect(next.hand).toEqual(sortCards(next.hand, 'suit'))
    expect(next.hand.every(c => read(next, c.id) === c)).toBe(true)
    const purple = act(next, cast(['1']))
    expect(read(purple, '1')).toMatchObject({ finish: '鎏金', seal: '青灯紫印' })
    const discard = act(purple, { type: 'swap', ids: ['1'] })
    expect(discard.spells).toHaveLength(1)
    expect(spells).toContainEqual(discard.spells[0])
  })

  it.each([['patina', '包浆'], ['jade', '点翠'], ['iron', '玄铁'], ['stone', '灵石'], ['wild', '万象']])(
    '%s：只覆镀层，保留旧印，同样品相不再施法', (id, finish) => {
      const signed = act(tray('gild', id), cast(['2'], { choice: '血契红印' }))
      const next = act(signed, cast(['2']))
      expect(read(next, '2')).toMatchObject({ finish, seal: '血契红印' })
      refused({ ...next, spells: [spell(id)] }, cast(['2']))
    },
  )

  it('升降各改两张，尊与太初相接；换面以七为轴', () => {
    const s = tray('raise', 'lower')
    const up = act(s, cast(['13', '10']))
    expect([read(up, '13')?.rank, read(up, '10')?.rank]).toEqual([1, 11])
    expect(act(up, cast(['10', '13'])).stock).toEqual(s.stock)
    expect(read(act(tray('flip'), cast(['2'])), '2')?.rank).toBe(12)
  })

  it('还阳丹返槌，按上一槌实际货底择首位最贵者；复刻有独立号，下一抽先来', () => {
    const s = tray('patina', 'revive')
    refused(s, cast([], { slot: 1 }))
    const aged = act(s, cast(['2']))
    const after = act(aged, { type: 'hammer', ids: ['1', '2', '13'] })
    const back = act(after, cast())
    expect(back.hammers).toBe(s.hammers)
    expect(back.hits).toBe(1)
    expect(back.reserve[0]).toBe('copy-1')
    expect(read(back, 'copy-1')).toEqual({ ...read(s, '2'), finish: '包浆', id: 'copy-1' })
    const more = act({ ...back, spells: [spell('clone')] }, cast(['15']))
    expect(read(more, 'copy-2')).toEqual({ ...read(s, '15'), id: 'copy-2' })
    expect(more.stock).toHaveLength(54)
    const ties = act({ ...after, played: [read(s, '39')!, read(s, '13')!] }, cast())
    expect(read(ties, 'copy-1')?.suit).toBe('青阵')
    refused({ ...after, phase: 'shop' }, cast())
  })

  it('化骨散只销整对：实战即补两张，暗摊清除预留，息壤跨更留成', () => {
    const s = { ...tray('destroy', 'destroy'), relics: [relics.find(r => r.id === 'soil')!] }
    const inPlay = act(s, cast(['2', '13']))
    expect(inPlay.hand).toHaveLength(8)
    expect(inPlay.hand.slice().map(c => c.id)).toEqual(expect.arrayContaining(s.reserve.slice(0, 2)))
    expect(inPlay.stock).toHaveLength(50)
    const shop: Session = { ...inPlay, phase: 'shop', reservedCraft: ['52', '3'] }
    const sold = act(shop, cast(['52', '51']))
    expect(sold.reservedCraft).toEqual(['3'])
    expect(sold.reserve).not.toContain('52')
    const entered = act(sold, { type: 'next' })
    expect(entered.destroyed).toBe(4)
    expect(entered.relics[0].growth).toBe(4)
    expect(entered.stock).toHaveLength(48)
    for (const id of ['2', '13', '52', '51']) expect(read(entered, id)).toBeUndefined()
    const small: Session = { ...s, phase: 'shop', stock: s.stock.slice(0, 13) }
    refused(small, cast(['1', '2']))
    expect(act({ ...small, stock: s.stock.slice(0, 14) }, cast(['1', '2'])).stock).toHaveLength(12)
  })

  it('暗摊能直改牌库且只留最近两张，不重复预留；复刻可在下一更上手', () => {
    const shop: Session = { ...tray('recolor', 'clone'), phase: 'shop', reservedCraft: ['30', '29'] }
    const changed = act(shop, cast(['30', '31', '32'], { suit: '赤丹' }))
    expect(changed.reservedCraft).toEqual(['30', '31'])
    const cloned = act(changed, cast(['30']))
    expect(cloned.reservedCraft).toEqual(['copy-1', '30'])
    const next = act(cloned, { type: 'next' })
    expect(next.hand.map(c => c.id)).toEqual(expect.arrayContaining(cloned.reservedCraft))
    expect(next.hand.filter(c => c.id === '30' || c.id === 'copy-1').every(c => c.suit === '赤丹')).toBe(true)
  })

  it('钱生钱无银不耗、最多生十两；回头雁只在本更尚可落槌时生效', () => {
    const s = tray('silver', 'swap')
    refused({ ...s, silver: 0 }, cast())
    expect(act({ ...s, silver: 6 }, cast()).silver).toBe(12)
    expect(act({ ...s, silver: 12 }, cast()).silver).toBe(22)
    expect(act(s, cast([], { slot: 1 })).swaps).toBe(s.swaps + 2)
    refused({ ...s, phase: 'shop' }, cast([], { slot: 1 }))
  })
})

it('不改起银与货架：十六件都能在首更买到、次更施用，逐招读回结果相同', () => {
  const seen = new Set<string>()
  const commit = (p: Page, s: Session, a: Action) => {
    const result = play(p, s, a)
    if (!result) throw Error('招式未记入商册：' + JSON.stringify(a))
    return result
  }
  for (let seed = 0; seed < 96 && seen.size < spells.length; seed++) {
    const school = schools[seed % schools.length]
    const page: Page = {
      ...blank({ life: 1, start: 1, era: 0, seed, replaced: 0 }), revision: 1, nights: 1,
      night: { edition: 'spirit', difficulty: 1, school, unlocked: [], moves: [],
        reward: { stones: 0, marks: 0, curios: [], capped: false, uncertain: false } },
    }
    let s = newSession(seed, 1, [], school)
    while (s.phase === 'play' || s.phase === 'box') s = commit(page, s, nextAction(s, school))
    if (s.phase !== 'shop') continue
    for (const item of s.spellOffers) {
      if (seen.has(item.id)) continue
      const book = structuredClone(page)
      const slot = Math.min(1, s.spells.length)
      const bought = commit(book, s, { type: 'buySpell', id: item.id, replace: s.spells.length === 2 ? slot : undefined })
      expect(bought.silver).toBe(s.silver - item.price)
      let run = commit(book, bought, { type: 'next' })
      if (item.id === 'revive') run = commit(book, run, { type: 'hammer', ids: [run.hand[0].id] })
      const targets = run.hand.filter(c => item.id !== 'flip' || c.rank !== 7).slice(0, item.max)
      const command = cast(targets.map(c => c.id), { slot })
      if (item.choice === 'gold') command.choice = '血契红印'
      if (item.choice === 'suit') command.suit = suits.find(suit => suit !== targets[0].suit)
      const used = commit(book, run, command)
      expect(used.spells).toHaveLength(run.spells.length - 1)
      expect(replay(JSON.parse(JSON.stringify(book)))).toEqual(used)
      seen.add(item.id)
    }
  }
  expect(seen).toEqual(new Set(spells.map(item => item.id)))
})
