import { describe, expect, it } from 'vitest'
import { relics } from '../../data/marketDao/artifacts.ts'
import { goods, relics as oldTools } from '../../data/marketDao/catalog.ts'
import { treasureOrigin } from '../../data/marketDao/legacyTreasures.ts'
import { spells } from '../../data/marketDao/magic.ts'
import { schools, sortCards } from '../../data/marketDao/poker.ts'
import { appraise, relicBadge } from './pokerScore.ts'
import { act, newSession } from './pokerSession.ts'
import type { Card, Pattern, Relic, Session } from './pokerTypes.ts'

const seat = (id: string) => ({ ...relics.find(item => item.id === id)! })
const flush = [2, 4, 7, 10, 13]
const twoColors = [2, 17, 7, 23, 13]
const stepped = [2, 17, 6, 21, 10]
const four = [2, 16, 4, 18]

interface Probe {
  play: number[]
  keep?: number[]
  upgrades?: Record<number, Partial<Card>>
  before?: Relic[]
  after?: Relic[]
  night?: Partial<Session>
  count?: number
  growth?: number
  eye?: number
  pattern?: Pattern
  factor?: number
  addBase?: number
  addEye?: number
  repeats?: number
}

// A witness for each piece. Numbers are physical IDs in the initial 52-card
// deck. Both runs use the same cards, stamps, silver, other seats and watch.
// Removing ONLY the named seat must undo the advertised effect.
const probes: Record<string, Probe> = {
  twin: { play: twoColors, pattern: '同花' },
  triple: { play: flush, factor: 3 },
  dew: { play: [2, 15], upgrades: { 2: { finish: '万象' }, 15: { finish: '万象' } }, factor: 4 },
  lotus: { play: flush, factor: 3.5 },
  crack: { play: twoColors, before: [seat('twin')], factor: 4 },
  sunset: { play: [2, 15], factor: 1.4 },

  compass: { play: four, pattern: '顺子' },
  dice: { play: stepped, pattern: '顺子' },
  crane: { play: [10, 24, 12, 26, 1], factor: 5 },
  horizon: { play: four, before: [seat('compass')], factor: 4 },
  amber: { play: [2, 15], factor: 1.96 },
  wind: { play: stepped, before: [seat('dice')], factor: 5 },

  bird: { play: [11], keep: [12, 13], repeats: 1, addBase: 11, factor: 1.96 },
  phoenix: { play: [10], upgrades: { 10: { finish: '鎏金', seal: '血契红印' } }, repeats: 2, addBase: 20, factor: 2.25 },
  mirror: { play: [10], after: [{ ...seat('soil'), growth: 10 }], factor: 4.5 },
  shell: { play: [10], before: [seat('phoenix')], repeats: 2, addBase: 20 },
  axe: { play: [13], repeats: 2, addBase: 26 },
  dragon: { play: [9, 23, 11, 25, 13], factor: 6 },

  moon: { play: [3], keep: [12], addBase: 24, addEye: 2 },
  wine: { play: [3], eye: 6, addEye: 6 },
  soil: { play: [3], growth: 4, count: 48, factor: 2.4 },
  bone: { play: [3], count: 43, factor: 3 },
  kiln: { play: [5], factor: 5 },
  grain: { play: [3], count: 48, addBase: 60 },

  bank: { play: [10], night: { silver: 29 }, factor: 2 },
  snow: { play: [10], keep: [2], upgrades: { 2: { finish: '玄铁' } }, factor: 1.7 },
  pearl: { play: [10, 11, 12], factor: 3 },
  pillow: { play: [10], keep: [2, 15], factor: 2.5 },
  bowl: { play: [10], keep: [2], upgrades: { 2: { finish: '灵石' } }, factor: 2 },
  incense: { play: [10], keep: [15, 16, 17], factor: 3 },

  black: { play: [2, 17, 10, 25, 5], repeats: 4, addBase: 21 },
  thunder: { play: [2, 13], upgrades: { 2: { finish: '玄铁', seal: '血契红印' }, 13: { seal: '青灯紫印' } }, factor: 1.96 },
  brush: { play: [2, 13], upgrades: { 2: { seal: '血契红印' } }, factor: 2 },
  chime: { play: [10], night: { opened: 2 }, factor: 4 },
  hook: { play: [10], night: { curses: 1 }, factor: 4 },
  fish: { play: [2, 15], factor: 4 },

  scroll: { play: [2, 16, 30, 44, 6], factor: 6 },
  host: { play: [10], before: ['twin', 'bank', 'hook', 'dice'].map(seat), factor: 3 },
  lantern: { play: [2, 15], upgrades: { 2: { finish: '包浆' }, 15: { finish: '点翠' } }, factor: 5 },
  tide: { play: [10], night: { hammers: 1 }, factor: 5 },
}

function witness(r: Relic, p: Probe): Session {
  const s = newSession(19, 1)
  const stock = s.stock.slice(0, p.count ?? 52).map(c => ({ ...c, ...p.upgrades?.[Number(c.id)] }))
  const wanted = [...p.play, ...(p.keep ?? [])].map(String)
  const chosen = stock.filter(c => wanted.includes(c.id))
  const rest = stock.filter(c => !chosen.includes(c))
  const hand = sortCards([...chosen, ...rest.filter(c => c.rank <= 10)].slice(0, 8), s.sort)
  return {
    ...s, ...p.night, stock, hand, reserve: rest.filter(c => !hand.includes(c)).map(c => c.id),
    relics: [...(p.before ?? []), { ...r, growth: p.growth, eye: p.eye }, ...(p.after ?? [])],
  }
}

describe('掌眼秘器 · 一器一验', () => {
  it('旧四十件悉数入席，图格、题铭、六门、四信物均可追溯', () => {
    const items = [...relics, ...spells]
    const art = new Set(items.map(item => item.art))
    const old = [...goods, ...oldTools].map(item => item.id)
    expect(relics.length).toBeGreaterThanOrEqual(36)
    expect(spells.length).toBeGreaterThanOrEqual(16)
    expect(new Set(items.map(item => item.id)).size).toBe(items.length)
    expect(art.size).toBe(items.length)
    expect(goods.every(g => art.has(g.id))).toBe(true)
    expect(new Set(items.map(i => treasureOrigin(i.art))).size).toBe(items.length)
    for (const item of items) {
      expect(old).toContain(item.art)
      expect(treasureOrigin(item.art).length).toBeLessThanOrEqual(18)
      expect(item.name + item.text + treasureOrigin(item.art)).not.toMatch(/[a-z]/i)
    }
    for (const school of schools) expect(relics.filter(r => r.school === school && !r.legendary)).toHaveLength(6)
    expect(relics.filter(r => r.legendary).map(r => r.id)).toEqual(oldTools.filter(r => r.legendary).map(r => r.id))
  })

  it.each(relics)('$name：撤席后同手失去本器神效，疾算与逐拍相符', relic => {
    const p = probes[relic.id]
    const s = witness(relic, p)
    const without = { ...s, relics: s.relics.filter(r => r.id !== relic.id) }
    const ids = p.play.map(String)
    const off = appraise(without, ids)
    const on = appraise(s, ids)
    expect(on.total).toBeGreaterThan(off.total)
    expect(appraise(s, ids, false)).toEqual({ ...on, beats: [] })
    if (p.pattern) {
      expect(on.pattern).toBe(p.pattern)
      expect(off.pattern).not.toBe(p.pattern)
    }
    if (p.factor) expect(on.eye).toBeCloseTo(off.eye * p.factor, 4)
    if (p.addBase) expect(on.base - off.base).toBe(p.addBase)
    if (p.addEye) expect(on.eye - off.eye).toBe(p.addEye)
    if (p.repeats) {
      const sounds = (beats: typeof on.beats) => beats.filter(b => b.kind === 'good').length
      expect(sounds(on.beats) - sounds(off.beats)).toBe(p.repeats)
    }
  })

  it('首槌吞月、弃牌养爵、毁牌生壤：数值写在器物上，不写回图录', () => {
    const s = { ...witness(seat('moon'), probes.moon), target: 999999 }
    s.relics.push(seat('wine'), seat('soil'))
    const first = act(s, { type: 'hammer', ids: ['3'] })
    expect(first.last?.eaten).toEqual(['12'])
    expect(first.stock.find(c => c.id === '12')).toBeUndefined()
    expect(first.relics[0]).toMatchObject({ growth: 24, eye: 2 })
    const swapped = act(first, { type: 'swap', ids: [first.hand[0].id] })
    expect(swapped.relics[1].eye).toBe(2)
    expect(swapped.relics[2].growth).toBeUndefined()
    const second = act(swapped, { type: 'hammer', ids: [swapped.hand[0].id] })
    expect(second.last?.eaten).toEqual([])
    const shop = act({ ...second, phase: 'shop', silver: 10 }, { type: 'craft', id: '2', craft: '熔毁去杂' })
    expect(shop.relics[2].growth).toBe(1)
    const next = act(shop, { type: 'next' })
    expect(next.relics).toEqual(shop.relics)
    expect(relicBadge(next, 0)).toBe('+24底 +2眼')
    expect(relicBadge(next, 1)).toBe('+2眼')
    expect(relicBadge(next, 2)).toBe('×1.35')
    expect(relics.every(r => !r.growth && !r.eye)).toBe(true)
  })

  it('镜与吞月共食一张，双取同一段养成；息壤不食吞月余灰', () => {
    const p = { ...probes.moon, before: [seat('mirror')], after: [seat('soil')] }
    const s = witness(seat('moon'), p)
    const alone = appraise({ ...s, relics: [] }, ['3'])
    const next = act(s, { type: 'hammer', ids: ['3'] })
    expect(next.last?.eaten).toEqual(['12'])
    expect(next.last?.base).toBe(alone.base + 48)
    expect(next.last?.eye).toBe(alone.eye + 4)
    expect(next.relics[1]).toMatchObject({ growth: 24, eye: 2 })
    expect(next.relics[2].growth).toBeUndefined()
  })

  it('聚宝盆与右席照影分别结余槌利息，留手灵石只收一次', () => {
    const p = { ...probes.bank, keep: [2], upgrades: { 2: { finish: '灵石' as const } }, before: [seat('mirror')] }
    const s = { ...witness(seat('bank'), p), target: 1 }
    const next = act(s, { type: 'hammer', ids: ['10'] })
    expect(next.phase).toBe('box')
    expect(next.silver - s.silver).toBe(3 + 2 * 2 * (s.hammers - 1))
  })
})
