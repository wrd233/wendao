import { relics } from '../../data/marketDao/artifacts.ts'
import { spells } from '../../data/marketDao/magic.ts'
import { cards, crafts, patterns, payout, price, raiseCost, rules, schools, sortCards, start, targets } from '../../data/marketDao/poker.ts'
import { seededRandom } from '../../utils/random.ts'
import { castSpell } from './magic.ts'
import { growMoon, voices } from './pokerEffects.ts'
import { appraise, safeAdd } from './pokerScore.ts'
import type { Action, Card, Craft, Difficulty, Pattern, School, Session } from './pokerTypes.ts'

export { maxShelf, isHidden } from './pokerScore.ts'

const HAND = 8
const MIN_STOCK = 12
const starter: Record<School, string> = {
  同花改色: 'twin', 顺子跳空: 'dice', 尊阶复判: 'bird', 吞噬精简: 'moon', 玄铁留手: 'pearl', 血契豪赌: 'black',
}
const valid = (i: number, length: number) => Number.isInteger(i) && i >= 0 && i < length

/** Stable independent streams. A preview, seat move or sort cannot reroll
 * the next hand, stalls, curse, purple seal, or fortune of a blood box. */
export function stream(seed: number, watch: number, channel: number) {
  let x = seed ^ Math.imul(watch, 0x9e3779b9) ^ Math.imul(channel, 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return seededRandom(x ^ (x >>> 16))
}

export function shuffle<T>(items: readonly T[], random: () => number) {
  const deck = [...items]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

export function lookup(stock: Card[], ids: string[]) {
  const byId = new Map(stock.map(c => [c.id, c]))
  return ids.flatMap(id => byId.get(id) ?? [])
}

export function enterWatch(s: Session, watch: number): Session {
  const reserve = shuffle(s.stock, stream(s.seed, watch, 1))
  const priority = lookup(s.stock, s.reservedCraft)
  const deck = [...priority, ...reserve.filter(c => !priority.includes(c))]
  const night = shuffle(rules, stream(s.seed, 0, 2))
  const imposed = watch === 3 ? [night[0]] : watch === 5 ? [night[1]] : []
  if (s.omen) imposed.push(night[watch + 1])
  return {
    ...s, watch, phase: 'play', score: 0, target: targets[s.difficulty][watch - 1],
    hammers: 4, swaps: 3, hits: 0, played: [], rules: imposed.map(r => ({ ...r })),
    omen: false, offers: [], spellOffers: [], reservedCraft: [], last: undefined, note: undefined,
    hand: sortCards(deck.slice(0, HAND), s.sort), reserve: deck.slice(HAND).map(c => c.id),
  }
}

export function newSession(seed: number, difficulty: Difficulty, unlocked: string[] = [], school?: School): Session {
  const route = school && schools.includes(school) ? school : schools[0]
  return enterWatch({
    seed: seed >>> 0, difficulty, route, watch: 1, phase: 'play', target: 0, score: 0, best: 0,
    hammers: 0, swaps: 0, silver: start, opened: 0, curses: 0, treasures: 0, rules: [],
    relics: [starter[route], 'mirror'].map(id => ({ ...relics.find(r => r.id === id)! })),
    spells: ['recolor', 'destroy'].map(id => ({ ...spells.find(t => t.id === id)! })),
    stock: cards.map(c => ({ ...c })), hand: [], reserve: [], reservedCraft: [], offers: [], spellOffers: [], levels: {},
    unlocked: relics.filter(r => r.legendary && unlocked.includes(r.id)).map(r => r.id),
    sort: 'rank', serial: 0, destroyed: 0, hits: 0, played: [],
  }, 1)
}

/** Preserve the held cards. If the prepared draw is exhausted, recycle
 * older discards before the cards just played. No duplicate physical IDs. */
export function refill(s: Session, justPlayed: string[] = [], size = HAND): Session {
  const reserve = [...s.reserve]
  const need = Math.max(0, size - s.hand.length)
  if (reserve.length < need) {
    const used = new Set([...s.hand.map(c => c.id), ...reserve])
    const rest = s.stock.filter(c => !used.has(c.id))
    const draw = stream(s.seed, s.watch, 100 + s.hits * 17 + s.swaps)
    const old = shuffle(rest.filter(c => !justPlayed.includes(c.id)), draw)
    const recent = shuffle(rest.filter(c => justPlayed.includes(c.id)), draw)
    reserve.push(...old.map(c => c.id), ...recent.map(c => c.id))
  }
  const fresh = lookup(s.stock, reserve.splice(0, need))
  return { ...s, hand: sortCards([...s.hand, ...fresh], s.sort), reserve }
}

function available(s: Session) {
  return relics.filter(r => (!r.legendary || s.unlocked.includes(r.id)) && !s.relics.some(held => held.id === r.id))
}

export function shop(s: Session, result: string): Session {
  const wares = shuffle(available(s), stream(s.seed, s.watch, 3))
  const familiar = wares.filter(r => r.school === s.route).slice(0, 2)
  const offers = [...familiar, ...wares.filter(r => !familiar.includes(r))].slice(0, 5)
  const magic = shuffle(spells, stream(s.seed, s.watch, 5))
  const interest = Math.min(5, Math.floor(s.silver / 5))
  return {
    ...s, phase: 'shop', silver: s.silver + payout + interest, offers: offers.map(r => ({ ...r })),
    spellOffers: magic.slice(0, 3).map(spell => ({ ...spell })),
    note: result + '入银' + payout + '两，添息' + interest + '两。',
  }
}

function destroyed(s: Session, amount: number, deliberate = true): Session {
  if (!amount) return s
  const relics = s.relics.map(r => deliberate && r.id === 'soil' ? { ...r, growth: (r.growth ?? 0) + amount } : r)
  return { ...s, relics, destroyed: s.destroyed + amount }
}

function hammer(s: Session, ids: string[]): Session {
  if (s.hammers <= 0 || !Array.isArray(ids)) return s
  const last = appraise(s, ids)
  if (!last.scoring.length) return s
  const lost = [...last.eaten, ...last.shattered]
  const held = s.hand.filter(c => !ids.includes(c.id) && !lost.includes(c.id))
  const intact = (c: Card) => !lost.includes(c.id)
  const next = destroyed({
    ...s, last, hammers: s.hammers - 1, score: safeAdd(s.score, last.total), best: Math.max(s.best, last.total),
    hand: held, played: lookup(s.hand, ids), stock: lost.length ? s.stock.filter(intact) : s.stock,
    hits: s.hits + 1, silver: s.silver + last.bonus, relics: growMoon(s.relics, lookup(s.hand, last.eaten)),
  }, lost.length, false)
  if (next.score >= next.target) {
    const stones = 3 * held.filter(c => c.finish === '灵石').length
    const bank = 2 * next.hammers * voices(s).filter(v => v.id === 'bank').length
    const passed = { ...next, silver: next.silver + stones + bank }
    if (s.watch === 5) return { ...passed, phase: 'won' }
    return next.hammers ? { ...passed, phase: 'box' } : shop(passed, '压舱已稳。')
  }
  return next.hammers ? refill(next, ids) : { ...next, phase: 'lost' }
}

function swap(s: Session, ids: string[]): Session {
  if (s.swaps <= 0 || !Array.isArray(ids) || ids.length > 5 || new Set(ids).size !== ids.length ||
      ids.some(id => !s.hand.some(c => c.id === id))) return s
  const capacity = s.stock.length - s.hand.length
  if (ids.length > capacity) return s
  const chosen = ids.length ? ids : s.hand.slice(0, capacity).map(c => c.id)
  if (!chosen.length) return s
  const hand = s.hand.filter(c => !chosen.includes(c.id))
  const relics = s.relics.map(r => r.id === 'wine' ? { ...r, eye: (r.eye ?? 0) + 2 } : r)
  const pocket = [...s.spells]
  const draw = stream(s.seed, s.watch, 500 + s.hits * 17 + s.swaps)
  for (const c of s.hand) {
    if (c.seal !== '青灯紫印' || !chosen.includes(c.id) || pocket.length >= 2) continue
    pocket.push({ ...spells[Math.floor(draw() * spells.length)] })
  }
  return refill({ ...s, hand, swaps: s.swaps - 1, relics, spells: pocket }, chosen)
}

export function equip<T>(seats: T[], item: T, max: number, replace?: number): T[] | undefined {
  if (replace !== undefined && !valid(replace, seats.length)) return
  if (seats.length < max) return [...seats, item]
  if (replace === undefined) return
  return seats.map((r, i) => i === replace ? item : r)
}

function resolveBox(s: Session, open: boolean, replace?: number): Session {
  if (typeof open !== 'boolean' || (replace !== undefined && !valid(replace, s.relics.length))) return s
  if (!open) return shop(s, '见好就收。')
  const signed = { ...s, opened: s.opened + 1 }
  const draw = stream(s.seed, s.watch, 4)
  const face = Math.floor(draw() * 10)
  if (face < 4) return shop({ ...signed, curses: s.curses + 1, omen: true }, '凶匣染煞，下更添一条暗规。')
  if (face >= 6) {
    const gold = available(s).filter(r => r.rarity === 3)
    const gift = gold[Math.floor(draw() * gold.length)]
    const seats = gift && equip(s.relics, { ...gift }, 5, replace)
    if (seats) return shop({ ...signed, relics: seats }, '金光破匣，得「' + gift.name + '」。')
  }
  // A full table is never silently dismantled for an unopened gift.
  return shop({ ...signed, treasures: s.treasures + 1 }, '匣中见真奇珍。')
}

export const priceCraft = (craft: Craft) => price[craft]
export const priceRaise = (s: Session, p: Pattern) => raiseCost + (s.levels[p] ?? 0)

export function craft(s: Session, id: string, craft: Craft, cost = price[craft]): Session {
  const card = s.stock.find(c => c.id === id)
  if (!card || !crafts.includes(craft) || s.silver < cost) return s
  const paid = { ...s, silver: s.silver - cost }
  const other = s.reservedCraft.filter(key => key !== id)
  if (craft === '熔毁去杂') {
    if (s.stock.length <= MIN_STOCK) return s
    return destroyed({
      ...paid, hand: s.hand.filter(c => c.id !== id), stock: s.stock.filter(c => c.id !== id),
      reserve: s.reserve.filter(key => key !== id), reservedCraft: other,
    }, 1)
  }
  if (card.finish === craft || card.seal === craft) return s
  const updated: Card = craft === '血契红印' || craft === '青灯紫印'
    ? { ...card, seal: craft } : { ...card, finish: craft }
  const change = (item: Card) => item.id === id ? updated : item
  return { ...paid, hand: s.hand.map(change), stock: s.stock.map(change), reservedCraft: [id, ...other].slice(0, 2) }
}

/** A stale, malformed, unaffordable or ineffective command is an identity no-op. */
export function act(s: Session, a: Action): Session {
  if (!a || s.phase === 'won' || s.phase === 'lost') return s
  switch (a.type) {
    case 'move': {
      const { from, to } = a
      if (!valid(from, s.relics.length) || !valid(to, s.relics.length) || from === to) return s
      const seats = s.relics.slice()
      seats.splice(to, 0, ...seats.splice(from, 1))
      return { ...s, relics: seats }
    }
    case 'sort':
      if (s.sort === a.by || (a.by !== 'suit' && a.by !== 'rank')) return s
      return { ...s, hand: sortCards(s.hand, a.by), sort: a.by }
    case 'hammer': return s.phase === 'play' ? hammer(s, a.ids) : s
    case 'swap': return s.phase === 'play' ? swap(s, a.ids) : s
    case 'cast': {
      const cast = castSpell(s, a)
      if (cast === s || cast.stock.length >= s.stock.length) return cast
      const next = destroyed(cast, s.stock.length - cast.stock.length)
      return next.phase === 'play' ? refill(next) : next
    }
    case 'box': return s.phase === 'box' ? resolveBox(s, a.open, a.replace) : s
    case 'buy': {
      const item = s.offers.find(r => r.id === a.id)
      if (!item || s.phase !== 'shop' || item.price > s.silver || s.relics.some(r => r.id === a.id)) return s
      const seats = equip(s.relics, item, 5, a.replace)
      return seats ? { ...s, silver: s.silver - item.price, relics: seats, offers: s.offers.filter(r => r !== item) } : s
    }
    case 'buySpell': {
      const spell = s.spellOffers.find(r => r.id === a.id)
      if (!spell || s.phase !== 'shop' || spell.price > s.silver) return s
      const slots = equip(s.spells, spell, 2, a.replace)
      return slots ? { ...s, silver: s.silver - spell.price, spells: slots, spellOffers: s.spellOffers.filter(r => r !== spell) } : s
    }
    case 'craft': return s.phase === 'shop' ? craft(s, a.id, a.craft) : s
    case 'raise': {
      if (s.phase !== 'shop' || !patterns.includes(a.pattern)) return s
      const cost = priceRaise(s, a.pattern)
      if (s.silver < cost) return s
      return { ...s, silver: s.silver - cost, levels: { ...s.levels, [a.pattern]: (s.levels[a.pattern] ?? 0) + 1 } }
    }
    case 'next': return s.phase === 'shop' && s.watch < 5 ? enterWatch(s, s.watch + 1) : s
    default: return s
  }
}
