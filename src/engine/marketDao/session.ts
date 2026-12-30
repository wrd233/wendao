import { goods, patterns, relics, schools, starter } from '../../data/marketDao/catalog.ts'
import { payout, price, raiseCost, rules, start, targets } from '../../data/marketDao/rules.ts'
import { seededRandom } from '../../utils/random.ts'
import { appraise } from './score.ts'
import type { Action, Craft, Difficulty, Era, Good, Pattern, Relic, School, Session } from './types.ts'

export { isHidden, maxShelf } from './score.ts'

const HAND = 8
const SEATS = 5
const eras: Era[] = ['前朝', '上古', '宗门', '蛮荒']
const validIndex = (i: number, n: number) => Number.isInteger(i) && i >= 0 && i < n

/** Separate streams: swapping, previewing or moving a seal cannot reroll a box or a shop. */
function stream(seed: number, watch: number, streamId: number) {
  let x = seed ^ Math.imul(watch, 0x9e3779b9) ^ Math.imul(streamId, 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return seededRandom(x ^ (x >>> 16))
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function stockById(stock: Good[], ids: string[]): Good[] {
  const lookup = new Map(stock.map(g => [g.id, g]))
  return ids.flatMap(id => lookup.get(id) ?? [])
}

function enterWatch(s: Session, watch: number): Session {
  const deck = shuffled(s.stock, stream(s.seed, watch, 1))
  const held = stockById(s.stock, s.reservedCraft)
  const pool = [...held, ...deck.filter(g => !held.includes(g))]
  // 首两条留给三、五更，其余各挑一条做凶匣的下更附规，不会重签。
  const night = shuffled(rules, stream(s.seed, 0, 2))
  const imposed = watch === 3 ? [night[0]] : watch === 5 ? [night[1]] : []
  if (s.omen) imposed.push(night[watch + 1])
  return {
    ...s, watch, phase: 'play', score: 0, target: targets[s.difficulty][watch - 1],
    hammers: 3, swaps: 1, rules: imposed.map(r => ({ ...r })), omen: false, offers: [], reservedCraft: [],
    hand: pool.slice(0, HAND), reserve: pool.slice(HAND).map(g => g.id), last: undefined, note: undefined,
  }
}

export function newSession(seed: number, difficulty: Difficulty, unlocked: string[] = [], school?: School): Session {
  const available = new Set(unlocked)
  return enterWatch({
    seed, difficulty, route: school && schools.includes(school) ? school : undefined,
    watch: 1, phase: 'play', target: 0, score: 0, best: 0, hammers: 0, swaps: 0,
    silver: start, opened: 0, curses: 0, treasures: 0, rules: [],
    relics: starter.map(id => ({ ...relics.find(r => r.id === id)! })),
    stock: goods.map(g => ({ ...g })), hand: [], reserve: [], reservedCraft: [], offers: [], levels: {},
    unlocked: relics.filter(r => r.legendary && available.has(r.id)).map(r => r.id),
  }, 1)
}

/** Refill only holes, never duplicate a piece in hand. After long smelting runs the
 * discard can circulate, but never return what was just sent away in this draw. */
function replaceGoods(s: Session, ids: string[], swap = false): Session {
  if (new Set(ids).size !== ids.length || ids.some(id => !s.hand.some(g => g.id === id))) return s
  // 手边八件、货池只剩十二件时，空手换货最多换四件。落槌可暂留七件。
  const sent = new Set(swap ? ids.slice(0, s.stock.length - s.hand.length) : ids)
  if (!sent.size) return s
  const reserve = s.reserve.slice()
  if (reserve.length < sent.size) {
    const used = new Set([...s.hand.map(g => g.id), ...reserve])
    const discard = s.stock.filter(g => !used.has(g.id))
    reserve.push(...shuffled(discard, stream(s.seed, s.watch, 20 + s.hammers * 2 + s.swaps)).map(g => g.id))
  }
  const fresh = stockById(s.stock, reserve.splice(0, sent.size))
  let index = 0
  const hand = s.hand.flatMap(g => sent.has(g.id) ? fresh[index++] ?? [] : g)
  return { ...s, hand, reserve }
}

function availableRelics(s: Session): Relic[] {
  return relics.filter(r => (!r.legendary || s.unlocked.includes(r.id)) && !s.relics.some(held => held.id === r.id))
}

function shop(s: Session, result: string): Session {
  const stock = shuffled(availableRelics(s), stream(s.seed, s.watch, 3))
  const match = stock.findIndex(r => r.school === s.route)
  if (match > 0) stock.unshift(...stock.splice(match, 1))
  const interest = Math.min(5, Math.floor(s.silver / 5))
  return {
    ...s, phase: 'shop', silver: s.silver + payout + interest, offers: stock.slice(0, 4).map(r => ({ ...r })),
    note: result + '入银' + payout + '两，添息' + interest + '两。',
  }
}

function hammer(s: Session, ids: string[]): Session {
  const last = appraise(s, ids)
  if (!last.beats.length || s.hammers < 1) return s
  const next = { ...s, last, hammers: s.hammers - 1, score: s.score + last.total, best: Math.max(s.best, last.total) }
  if (next.score >= next.target) {
    if (s.watch === 5) return { ...next, phase: 'won' }
    return next.hammers ? { ...next, phase: 'box' } : shop(next, '压舱已稳。')
  }
  return next.hammers ? replaceGoods(next, ids) : { ...next, phase: 'lost' }
}

function equip(s: Session, r: Relic, replace?: number): Relic[] | undefined {
  if (s.relics.some(held => held.id === r.id) || (replace !== undefined && !validIndex(replace, s.relics.length))) return
  if (s.relics.length < SEATS) return [...s.relics, r]
  if (replace === undefined) return
  return s.relics.map((held, i) => i === replace ? r : held)
}

function resolveBox(s: Session, open: boolean, replace?: number): Session {
  if (!open) return shop(s, '见好就收。')
  if (replace !== undefined && !validIndex(replace, s.relics.length)) return s
  const signed = { ...s, opened: s.opened + 1 }
  const draw = stream(s.seed, s.watch, 4)
  const face = Math.floor(draw() * 10)
  if (face < 4) {
    return shop({ ...signed, curses: s.curses + 1, omen: true }, '凶匣染煞，下更添一条暗规。')
  }
  if (face >= 6) {
    const gold = availableRelics(s).filter(r => r.rarity === 3)
    const gift = gold[Math.floor(draw() * gold.length)]
    const seats = gift && equip(s, { ...gift }, replace)
    if (seats) return shop({ ...signed, relics: seats }, '金光破匣，得「' + gift.name + '」。')
  }
  // 五席满且没有明确指名换下谁，绝不擅自拆掉已成的连环。
  return shop({ ...signed, treasures: s.treasures + 1 }, '匣中见真奇珍。')
}

export function priceCraft(c: Craft): number { return price[c] }
export function priceRaise(s: Session, p: Pattern): number { return raiseCost + (s.levels[p] ?? 0) }

function craft(s: Session, a: Extract<Action, { type: 'craft' }>): Session {
  const g = s.stock.find(item => item.id === a.id)
  const cost = priceCraft(a.craft)
  if (!g || !Number.isInteger(cost) || s.silver < cost) return s
  let changed: Good | undefined
  switch (a.craft) {
    case '包浆做旧': {
      const era = a.era ?? eras[(eras.indexOf(g.era) + 1) % eras.length]
      if (!eras.includes(era) || g.finish === '裂纹赝品' || (g.era === era && g.finish === '包浆古韵')) return s
      changed = { ...g, era, finish: '包浆古韵' }
      break
    }
    case '识伪化真':
      if (g.finish !== '裂纹赝品') return s
      changed = { ...g, finish: '素坯' }
      break
    case '点翠贴金':
      if (g.finish === '点翠贴金' || g.finish === '裂纹赝品') return s
      changed = { ...g, finish: '点翠贴金' }
      break
    case '熔毁去杂':
      if (s.stock.length <= 12) return s
      break
  }
  const change = (items: Good[]) => items.flatMap(item => item.id === g.id ? changed ?? [] : item)
  const other = s.reservedCraft.filter(id => id !== g.id)
  return {
    ...s, silver: s.silver - cost,
    stock: change(s.stock), hand: change(s.hand), reserve: changed ? s.reserve : s.reserve.filter(id => id !== g.id),
    reservedCraft: changed ? [g.id, ...other].slice(0, 2) : other,
  }
}

/** Illegal/stale actions preserve object identity. Economy outside the night is settled elsewhere. */
export function act(s: Session, a: Action): Session {
  if (s.phase === 'won' || s.phase === 'lost') return s
  switch (a.type) {
    case 'move': {
      const { from, to } = a
      if (!validIndex(from, s.relics.length) || !validIndex(to, s.relics.length) || from === to) return s
      const seats = s.relics.slice()
      seats.splice(to, 0, ...seats.splice(from, 1))
      return { ...s, relics: seats }
    }
    case 'hammer': return s.phase === 'play' ? hammer(s, a.ids) : s
    case 'swap': {
      if (s.phase !== 'play' || !s.swaps) return s
      const ids = a.ids.length ? a.ids : s.hand.map(g => g.id)
      const next = replaceGoods(s, ids, true)
      return next === s ? s : { ...next, swaps: s.swaps - 1 }
    }
    case 'box': return s.phase === 'box' ? resolveBox(s, a.open, a.replace) : s
    case 'buy': {
      const offered = s.offers.find(r => r.id === a.id)
      if (s.phase !== 'shop' || !offered || offered.price > s.silver) return s
      const seats = equip(s, offered, a.replace)
      return seats ? {
        ...s, silver: s.silver - offered.price, relics: seats,
        offers: s.offers.filter(r => r.id !== a.id),
      } : s
    }
    case 'craft': return s.phase === 'shop' ? craft(s, a) : s
    case 'raise': {
      if (s.phase !== 'shop' || !patterns.includes(a.pattern)) return s
      const cost = priceRaise(s, a.pattern)
      if (s.silver < cost) return s
      return { ...s, silver: s.silver - cost, levels: { ...s.levels, [a.pattern]: (s.levels[a.pattern] ?? 0) + 1 } }
    }
    case 'next': return s.phase === 'shop' && s.watch < 5 ? enterWatch(s, s.watch + 1) : s
  }
}
