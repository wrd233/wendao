import { describe, expect, it } from 'vitest'
import { goods, relics, schools } from '../../data/marketDao/catalog.ts'
import { payout, targets } from '../../data/marketDao/rules.ts'
import { appraise, schoolOf } from './score.ts'
import { act, newSession, priceCraft, priceRaise } from './session.ts'
import type { Action, Good, Session } from './types.ts'

const hammer = (ware: string): Action => ({ type: 'hammer', ids: ware.split(' ') })
const move = (from: number, to: number): Action => ({ type: 'move', from, to })
const enter: Action = { type: 'next' }
const accept: Action = { type: 'box', open: true }
const decline: Action = { type: 'box', open: false }
const first = (n: Session, k: number) => n.hand.slice(0, k).map(g => g.id)
const after = (s: Session, ...steps: Action[]) => steps.reduce(act, s)
const get = (s: Session, id: string) => s.stock.find(g => g.id === id)
const chest = (seed: number): Session => ({ ...newSession(seed, 1), phase: 'box', hammers: 2 })
const stall = (silver = 20): Session => ({ ...act(chest(1), decline), silver })
const seats = (...keys: string[]) => keys.map(id => relics.find(r => r.id === id)!)
const ids = (things: Good[]) => things.map(g => g.id)
const signed = (id: string): Action => ({ type: 'craft', id, craft: '点翠贴金' })
const melt = (id: string): Action => ({ type: 'craft', id, craft: '熔毁去杂' })

// A recorded, legal night. No extra starting seals, injected silver or modified ware values.
const route: Action[] = [
  move(0, 1), hammer('charm-1 jade-4 bronze-5 porcelain-6 odd-8'), accept,
  { type: 'buy', id: 'twin' }, { type: 'buy', id: 'seal' }, enter,
  hammer('bronze-5 charm-3 bronze-6 bronze-2 porcelain-8'), decline,
  { type: 'buy', id: 'first' }, { type: 'buy', id: 'left', replace: 0 }, enter,
  move(0, 1), hammer('porcelain-7 jade-4 charm-8 porcelain-2 bronze-7'), decline,
  signed('odd-2'), signed('porcelain-2'), enter,
  hammer('jade-8 porcelain-3 charm-2 porcelain-2 odd-2'), decline,
  { type: 'buy', id: 'trim', replace: 3 }, melt('jade-5'), melt('jade-8'), enter,
  move(3, 0), hammer('odd-7 charm-7 odd-8 odd-2'),
]

describe('五更夜渡', () => {
  it('实走五更与中途重读逐项一致：一匣、换器、贴金、熔货、冲破压轴', () => {
    let night = newSession(8, 1, [], '连环复判')
    const totals: number[] = []
    const limits: string[][] = []
    for (const action of route) {
      const before = structuredClone(night)
      const next = act(night, action)
      expect(next).not.toBe(night)
      expect(night).toEqual(before)
      expect(act(JSON.parse(JSON.stringify(before)), action)).toEqual(next)
      expect(next.silver).toBeGreaterThanOrEqual(0)
      expect(new Set(next.relics.map(r => r.id)).size).toBe(next.relics.length)
      expect(next.relics.length).toBeLessThanOrEqual(5)
      if (action.type === 'hammer') {
        expect(appraise(night, action.ids)).toEqual(next.last)
        totals.push(next.last!.total)
        limits.push(night.rules.map(r => r.id))
      }
      night = next
    }
    expect(totals).toEqual([12992, 37128, 71616, 122400, 198144])
    expect(limits).toEqual([[], [], ['veil'], [], ['clan']])
    expect(night).toMatchObject({ watch: 5, phase: 'won', best: 198144, opened: 1, treasures: 1, curses: 0 })
    expect(schoolOf(night)).toBe('连环复判')
    expect(after(newSession(8, 1, [], '连环复判'), ...route)).toEqual(night)
    for (const a of route) expect(act(night, a)).toBe(night)
  })

  it('三档起手同器、五更依次涨价，偏好只影响暗摊而非首手或暗匣', () => {
    for (const difficulty of [1, 2, 3] as const) {
      const curve = targets[difficulty]
      expect(curve).toHaveLength(5)
      expect(curve.every((t, i) => t > (curve[i - 1] ?? 0))).toBe(true)
      const normal = newSession(13, difficulty)
      for (const school of schools) {
        const n = newSession(13, difficulty, [], school)
        expect(n).toMatchObject({ relics: seats('bell', 'ink'), hand: normal.hand, target: curve[0] })
        const offered = act({ ...n, phase: 'box' }, decline)
        expect(offered.offers).toHaveLength(4)
        expect(offered.offers[0].school).toBe(school)
      }
    }
  })

  it('末槌才够，直接收摊；三槌估值相加，不足即散，不能再领匣', () => {
    const n = newSession(0, 1)
    const action: Action = { type: 'hammer', ids: first(n, 2) }
    const amount = appraise(n, action.ids).total
    const edge = { ...n, target: amount + 10, hammers: 1 }
    const enough = act({ ...edge, score: 10 }, action)
    expect(enough).toMatchObject({ phase: 'shop', score: amount + 10, hammers: 0, best: amount })
    expect(act(enough, accept)).toBe(enough)
    const lost = act({ ...edge, score: 9 }, action)
    expect(lost).toMatchObject({ phase: 'lost', score: amount + 9, hammers: 0 })
    for (const a of route) expect(act(lost, a)).toBe(lost)
  })

  it('未落槌前，不接受重复货、越界、非手货、提前翻匣、偷买和提前换更', () => {
    const n = newSession(9, 1)
    const id = n.hand[0].id
    const invalid: Action[] = [
      move(0, 2), move(1, 1), move(0.5, 1), move(-1, 0),
      { type: 'hammer', ids: [] }, { type: 'hammer', ids: [id, id] },
      { type: 'hammer', ids: first(n, 6) }, hammer(n.reserve[0]),
      { type: 'swap', ids: [id, id] }, { type: 'swap', ids: ['?'] },
      { type: 'buy', id: 'ring' }, { type: 'raise', pattern: '孤品单鉴' },
      signed(id), accept, decline, enter,
    ]
    for (const a of invalid) expect(act(n, a)).toBe(n)
  })

  it('每更只换一次，未选货位不动，不立刻发回换掉的旧货', () => {
    const n = newSession(9, 1)
    const keys = [n.hand[1].id, n.hand[3].id]
    const swapped = act(n, { type: 'swap', ids: keys })
    expect(swapped.swaps).toBe(0)
    expect(swapped.hammers).toBe(3)
    expect(swapped.hand.some(g => keys.includes(g.id))).toBe(false)
    expect(swapped.hand[2]).toEqual(n.hand[2])
    expect(act(swapped, { type: 'swap', ids: [] })).toBe(swapped)
    const whole = act(n, { type: 'swap', ids: [] })
    expect(ids(whole.hand)).toEqual(n.reserve.slice(0, 8))
  })

  it('货池熔至十二件仍能换货、连续满架，不重号、不发已熔之物', () => {
    let shop = stall(50)
    for (const g of goods.slice(12)) shop = act(shop, melt(g.id))
    expect(shop.stock).toHaveLength(12)
    expect(act(shop, melt(goods[1].id))).toBe(shop)
    const watch = act(shop, enter)
    const fresh = act(watch, { type: 'swap', ids: [] })
    expect(ids(fresh.hand).filter(id => !ids(watch.hand).includes(id))).toHaveLength(4)
    let n = { ...fresh, target: 999999 }
    for (let k = 0; k < 2; k++) {
      const picks = first(n, 5)
      n = act(n, { type: 'hammer', ids: picks })
      expect(n.hand.length).toBeGreaterThanOrEqual(7)
      expect(n.hand.every(g => get(n, g.id) && !picks.includes(g.id))).toBe(true)
      expect(new Set(ids(n.hand)).size).toBe(n.hand.length)
    }
  })
})

describe('血契与暗摊', () => {
  it('三种匣果固定：凶不判负，印只加压下一更；真珍与金器互斥', () => {
    const bad = act(chest(0), accept)
    expect(bad).toMatchObject({ phase: 'shop', opened: 1, treasures: 0, curses: 1, omen: true })
    const second = act(bad, enter)
    expect(second.rules).toHaveLength(1)
    expect(second.omen).toBe(false)
    const third = act({ ...second, phase: 'shop' }, enter)
    expect(third.rules).toHaveLength(1)
    const stacked = act({ ...second, phase: 'shop', omen: true }, enter)
    expect(stacked.rules).toHaveLength(2)
    expect(stacked.rules[0]).toEqual(third.rules[0])
    expect(stacked.rules[1]).not.toEqual(third.rules[0])
    const rare = act(chest(1), accept)
    expect(rare).toMatchObject({ opened: 1, treasures: 1, curses: 0, relics: seats('bell', 'ink') })
    const gold = act(chest(2), accept)
    expect(gold).toMatchObject({ opened: 1, treasures: 0, curses: 0, relics: seats('bell', 'ink', 'twin') })
    for (const settled of [bad, rare, gold]) expect(act(settled, accept)).toBe(settled)
  })

  it('不重掷，不拆席：换位不改匣果，五席已满默认折作真珍，可明示替换', () => {
    const c = { ...chest(2), relics: seats('bell', 'ink', 'first', 'mask', 'bridge') }
    expect(act(c, accept)).toMatchObject({ treasures: 1, relics: c.relics })
    const named: Action = { type: 'box', open: true, replace: 2 }
    expect(act(c, named)).toMatchObject({ treasures: 0, relics: seats('bell', 'ink', 'twin', 'mask', 'bridge') })
    expect(after(c, move(0, 1), named).relics[2].id).toBe('twin')
    expect(act(c, { type: 'box', open: true, replace: 5 })).toBe(c)
    expect(act(c, decline)).toMatchObject({ opened: 0, curses: 0, treasures: 0 })
  })

  it('留银每五两添一、上限五；每张涨价签只抬对应行话，花费递增且不能透支', () => {
    for (const [silver, extra] of [[4, 0], [5, 1], [24, 4], [25, 5], [40, 5]]) {
      expect(act({ ...chest(0), silver }, decline).silver).toBe(silver + payout + extra)
    }
    const n = stall()
    const sign: Action = { type: 'raise', pattern: '成双成对' }
    const up = after(n, sign, sign)
    expect(up.silver).toBe(n.silver - priceRaise(n, sign.pattern) * 2 - 1)
    const s = { ...up, hand: goods.slice(0, 3), relics: [] }
    expect(appraise(s, first(s, 2))).toMatchObject({ base: 212, eye: 4 })
    expect(appraise(s, first(s, 1))).toMatchObject({ base: 60, eye: 1 })
    const broke = stall(0)
    expect(act(broke, sign)).toBe(broke)
    expect(act(broke, signed('jade-1'))).toBe(broke)
    expect(act(broke, { type: 'buy', id: broke.offers[0].id })).toBe(broke)
  })

  it('做旧改脉络、识伪才能贴金；下更只保最后两件，不留已熔物', () => {
    const n = stall()
    const fake = 'jade-5'
    const gild = signed(fake)
    const patina: Action = { type: 'craft', id: 'jade-2', craft: '包浆做旧', era: '宗门' }
    expect(act(n, gild)).toBe(n)
    expect(act(n, { ...patina, id: fake })).toBe(n)
    const washed = act(n, { type: 'craft', id: fake, craft: '识伪化真' })
    expect(get(washed, fake)?.finish).toBe('素坯')
    const gilded = act(washed, gild)
    expect(gilded.silver).toBe(washed.silver - priceCraft('点翠贴金'))
    expect(act(gilded, gild)).toBe(gilded)
    const fixed = act(gilded, patina)
    expect(act(fixed, patina)).toBe(fixed)
    const next = act(fixed, enter)
    expect(next.hand.slice(0, 2)).toMatchObject([
      { id: 'jade-2', era: '宗门', finish: '包浆古韵' }, { id: fake, value: 84, finish: '点翠贴金' },
    ])
    const third = act(fixed, signed('jade-1'))
    expect(third.reservedCraft).toEqual(['jade-1', 'jade-2'])
    const scrapped = act(third, melt('jade-2'))
    expect(scrapped.reservedCraft).toEqual(['jade-1'])
    expect(get(scrapped, 'jade-2')).toBeUndefined()
    expect(get(n, fake)?.finish).toBe('裂纹赝品')
  })

  it('秘器不能重复买，满席须指名，传奇解锁只影响准入而不是强塞入席', () => {
    const n = stall()
    const buy: Action = { type: 'buy', id: n.offers[0].id }
    const next = act(n, buy)
    expect(next.silver).toBe(n.silver - n.offers[0].price)
    expect(act(next, buy)).toBe(next)
    const full = { ...n, relics: seats('bell', 'ink', 'pearl', 'vault', 'left') }
    expect(act(full, buy)).toBe(full)
    expect(act(full, { ...buy, replace: 1 }).relics.map(r => r.id)).toEqual(['bell', buy.id, 'pearl', 'vault', 'left'])
    const legends = relics.filter(r => r.legendary).map(r => r.id)
    const seen = new Set<string>()
    for (let seed = 0; seed < 128; seed++) {
      const hidden = act(chest(seed), decline)
      expect(hidden.offers.every(r => !r.legendary)).toBe(true)
      const open = newSession(seed, 1, legends)
      expect(open.relics).toEqual(hidden.relics)
      for (const r of act({ ...open, phase: 'box' }, decline).offers) if (r.legendary) seen.add(r.id)
    }
    expect([...seen].sort()).toEqual([...legends].sort())
  })
})
