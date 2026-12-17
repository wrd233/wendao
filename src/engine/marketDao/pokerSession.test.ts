import { describe, expect, it } from 'vitest'
import { relics } from '../../data/marketDao/artifacts.ts'
import { crafts, patterns, sortCards, targets } from '../../data/marketDao/poker.ts'
import { appraise } from './pokerScore.ts'
import { act, enterWatch, newSession, priceCraft, priceRaise } from './pokerSession.ts'
import type { Action, Card, Session } from './pokerTypes.ts'

const ids = (items: Card[]) => items.map(c => c.id)
const seats = (...names: string[]) => names.map(id => ({ ...relics.find(r => r.id === id)! }))
const asShop = (s: Session): Session => ({ ...s, phase: 'shop', silver: 100 })

function intact(s: Session) {
  expect(new Set(ids(s.stock)).size).toBe(s.stock.length)
  const deck = [...ids(s.hand), ...s.reserve]
  expect(new Set(deck).size).toBe(deck.length)
  expect(deck.every(id => s.stock.some(c => c.id === id))).toBe(true)
  expect(s.hand).toEqual(sortCards(s.hand, s.sort))
  for (const face of s.hand) expect(face).toEqual(s.stock.find(c => c.id === face.id))
}

describe('局中契约 · 每笔有来处', () => {
  it('三档五更各自定价；初始牌、器与法宝不共享可变对象', () => {
    const a = newSession(123, 1), b = newSession(123, 1)
    expect(a).toEqual(b)
    a.hand[0].rank = 99
    a.relics[0].eye = 200
    a.spells.length = 0
    expect(b).toEqual(newSession(123, 1))
    expect(b.stock).toHaveLength(52)
    expect(b.hand).toHaveLength(8)
    expect(b.reserve).toHaveLength(44)
    expect(b.spells.map(p => p.id)).toEqual(['recolor', 'destroy'])
    for (const difficulty of [1, 2, 3] as const) {
      for (let watch = 1; watch <= 5; watch++) {
        const run = enterWatch(newSession(123, difficulty), watch)
        expect(run.target).toBe(targets[difficulty][watch - 1])
        if (difficulty > 1) expect(run.target).toBeGreaterThan(targets[1][watch - 1])
        expect(run.rules.length).toBe(Number(watch === 3 || watch === 5))
        intact(run)
      }
    }
  })

  it('非法、过期或跨阶段的指令一概不动原局', () => {
    const s = newSession(11, 2)
    const id = s.hand[0].id
    const stale: Action[] = [
      { type: 'move', from: -1, to: 0 }, { type: 'move', from: 1.2, to: 0 },
      { type: 'sort', by: 'rank' }, { type: 'box', open: true }, { type: 'next' },
      { type: 'hammer', ids: [id, id] }, { type: 'hammer', ids: [] }, { type: 'hammer', ids: [s.reserve[0]] },
      { type: 'swap', ids: [id, id] }, { type: 'swap', ids: ids(s.hand) },
      { type: 'cast', slot: 1, ids: [id] }, { type: 'raise', pattern: '对子' },
      { type: 'buy', id: 'mirror' }, { type: 'buySpell', id: 'revive' }, { type: 'craft', id, craft: '包浆' },
    ]
    for (const action of stale) expect(act(s, action)).toBe(s)
    expect(s).toEqual(newSession(11, 2))
    for (const phase of ['lost', 'won'] as const) {
      const over = { ...s, phase }
      for (const a of [...stale, { type: 'sort', by: 'suit' } as const]) expect(act(over, a)).toBe(over)
    }
  })

  it('按色理牌即改变最右未出牌；预显、首槌与实际牌库一致，弃牌不算首槌', () => {
    const run = newSession(19, 1, [], '吞噬精简')
    const sorted = act(run, { type: 'sort', by: 'suit' })
    const swapped = act(sorted, { type: 'swap', ids: [sorted.hand[0].id] })
    const chosen = [swapped.hand[0].id, swapped.hand[7].id]
    const before = structuredClone(swapped)
    const predicted = appraise(swapped, chosen)
    expect(predicted.eaten).toEqual([swapped.hand[6].id])
    const next = act(swapped, { type: 'hammer', ids: chosen })
    expect(next.last).toEqual(predicted)
    expect(next.destroyed).toBe(1)
    expect(next.stock.some(c => predicted.eaten.includes(c.id))).toBe(false)
    expect(swapped).toEqual(before)
    intact(next)
  })

  it('荒牌只余十二张时仍能反复换整手、落五张；不丢牌、不重号', () => {
    let run = asShop(newSession(7, 1))
    for (let i = 0; i < 40; i++) run = act(run, { type: 'craft', craft: '熔毁去杂', id: run.stock[0].id })
    expect(run.stock).toHaveLength(12)
    expect(act(run, { type: 'craft', craft: '熔毁去杂', id: run.stock[0].id })).toBe(run)
    run = { ...act(run, { type: 'next' }), target: 9999999 }
    for (let n = 0; n < 3; n++) {
      const old = ids(run.hand)
      run = act(run, { type: 'swap', ids: [] })
      expect(run.hand.filter(c => old.includes(c.id))).toHaveLength(4)
      run = act(run, { type: 'hammer', ids: ids(run.hand.slice(0, 5)) })
      expect(run.hand).toHaveLength(8)
      intact(run)
    }
    expect(run).toMatchObject({ hammers: 1, swaps: 0, hits: 3 })
    const lost = act(run, { type: 'hammer', ids: [run.hand[0].id] })
    expect(lost.phase).toBe('lost')
  })

  it('暗摊两种改造独立保留，近两张优先；熔毁撤销预约，涨签只收一次', () => {
    let s = asShop(newSession(29, 1))
    for (const [i, craft] of crafts.filter(c => c !== '熔毁去杂').entries()) {
      const id = String(1 + Math.floor(i / 2))
      const next = act(s, { type: 'craft', id, craft })
      expect(next.silver).toBe(s.silver - priceCraft(craft))
      expect(act(next, { type: 'craft', id, craft })).toBe(next)
      s = next
    }
    s = act(s, { type: 'craft', id: '3', craft: '血契红印' })
    expect(s.stock.find(c => c.id === '3')).toMatchObject({ finish: '万象', seal: '血契红印' })
    expect(s.reservedCraft).toEqual(['3', '4'])
    s = act(s, { type: 'craft', id: '4', craft: '熔毁去杂' })
    expect(s.reservedCraft).toEqual(['3'])
    s = act(s, { type: 'craft', id: '32', craft: '包浆' })
    for (const pattern of patterns) {
      const prior = s
      s = act(s, { type: 'raise', pattern })
      expect(s.silver).toBe(prior.silver - priceRaise(prior, pattern))
      expect(priceRaise(s, pattern)).toBe(priceRaise(prior, pattern) + 1)
    }
    const next = act(s, { type: 'next' })
    expect(ids(next.hand)).toEqual(expect.arrayContaining(['3', '32']))
    expect(next.reservedCraft).toEqual([])
    expect(next.levels.同花葫芦).toBe(1)
    intact(next)
  })

  it('紫印弃牌只补空槽，灵石只奖留手；聚宝盆与镜照按剩槌结算', () => {
    const s = newSession(2, 1)
    for (const c of s.hand.slice(0, 2)) c.seal = '青灯紫印'
    const swapped = act({ ...s, spells: s.spells.slice(0, 1) }, { type: 'swap', ids: ids(s.hand.slice(0, 2)) })
    expect(swapped.spells).toHaveLength(2)
    expect(swapped.spells[0]).toBe(s.spells[0])
    for (const c of swapped.hand.slice(0, 2)) c.finish = '灵石'
    const run = { ...swapped, target: 1, relics: seats('mirror', 'bank') }
    const pass = act(run, { type: 'hammer', ids: [run.hand[0].id] })
    expect(pass.phase).toBe('box')
    expect(pass.silver).toBe(run.silver + 3 + 3 * 2 * 2)
    const stall = act(pass, { type: 'box', open: false })
    expect(stall.silver).toBe(pass.silver + 8 + Math.min(5, Math.floor(pass.silver / 5)))
    expect(act(stall, { type: 'box', open: false })).toBe(stall)
  })

  it('鎏金碎裂只掷一次、只加六两；十二张封底时不再碎裂', () => {
    let cracked = 0, intactCount = 0
    for (let seed = 0; seed < 48; seed++) {
      const s = newSession(seed, 1)
      s.hand[0].finish = '鎏金'
      s.hand[0].seal = '血契红印'
      s.relics = seats('phoenix')
      const chosen = [s.hand[0].id]
      const preview = appraise(s, chosen)
      const next = act(s, { type: 'hammer', ids: chosen })
      expect(next.last).toEqual(preview)
      expect(next.silver - s.silver).toBe(preview.bonus)
      if (preview.shattered.length) {
        expect(preview.bonus).toBe(6)
        expect(next.stock).toHaveLength(51)
        const minimum = { ...s, stock: [...s.hand, ...s.stock.filter(c => !s.hand.includes(c)).slice(0, 4)] }
        expect(appraise(minimum, chosen).shattered).toEqual([])
        cracked++
      } else intactCount++
    }
    expect(cracked).toBeGreaterThan(0)
    expect(intactCount).toBeGreaterThan(0)
  })

  it('凶匣只加下一更暗规，金匣不擅撤满席；末槌和第五更不再开匣', () => {
    const kinds = new Set<string>()
    for (let seed = 0; seed < 32; seed++) {
      const s = { ...newSession(seed, 1), target: 1 }
      const strike: Action = { type: 'hammer', ids: [s.hand[0].id] }
      const box = act(s, strike)
      expect(box.phase).toBe('box')
      const opened = act(box, { type: 'box', open: true })
      expect(opened.phase).toBe('shop')
      if (opened.omen) {
        kinds.add('煞')
        const next = act(opened, { type: 'next' })
        expect(next.rules).toHaveLength(1)
        expect(next.omen).toBe(false)
        expect(enterWatch(next, 3).rules).toHaveLength(1)
      } else if (opened.treasures) kinds.add('真')
      else {
        kinds.add('器')
        expect(opened.relics.at(-1)?.rarity).toBe(3)
        const full = { ...box, relics: seats('twin', 'mirror', 'moon', 'wine', 'soil') }
        const kept = act(full, { type: 'box', open: true })
        expect(kept.relics).toEqual(full.relics)
        expect(kept.treasures).toBe(1)
      }
      expect(act({ ...s, hammers: 1 }, strike).phase).toBe('shop')
      expect(act({ ...s, watch: 5 }, strike).phase).toBe('won')
    }
    expect(kinds).toEqual(new Set(['器', '煞', '真']))
  })
})
