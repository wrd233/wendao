import { v3Relics } from '../../data/marketDao/artifacts.ts'
import { spells } from '../../data/marketDao/magic.ts'
import { crafts, patterns, suits } from '../../data/marketDao/poker.ts'
import { castSpell } from './magic.ts'
import { growMoon, voices } from './pokerEffects.ts'
import { appraise } from './pokerScore.ts'
import { act, lookup, refill, shuffle, stream } from './pokerSession.ts'
import { baseSilver, enterMarket, handSize, nextMarket, skipMarket, turnRules } from './pokerV3Route.ts'
import { growth } from './pokerV3Score.ts'
import { addArtifact, addSpells, interestCap, openShop, shopAction } from './pokerV3Shop.ts'
import { hasRule, spellLimit, type V3Action, type V3Session } from './pokerV3Types.ts'
export { newV3Session } from './pokerV3Route.ts'

// Only intentions are accepted, including on replay. Reject unrelated fields even on valid moves.
export function validAction(a: V3Action) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return false
  const only = (...keys: string[]) => Object.keys(a).every(k => k === 'type' || keys.includes(k))
  const slot = (n: number) => Number.isInteger(n) && n >= 0 && n < 8
  const ids = (v: string[]) => Array.isArray(v) && v.length <= 5 && new Set(v).size === v.length &&
    v.every(id => typeof id === 'string' && id.length <= 32)
  switch (a.type) {
    case 'hammer': case 'swap': return only('ids') && ids(a.ids)
    case 'sort': return only('by') && (a.by === 'rank' || a.by === 'suit')
    case 'move': return only('from', 'to') && slot(a.from) && slot(a.to)
    case 'cast': return only('slot', 'ids', 'suit', 'choice') && slot(a.slot) && ids(a.ids) &&
      (a.suit === undefined || suits.includes(a.suit)) && (a.choice === undefined || a.choice === '鎏金' || a.choice === '血契红印')
    case 'box': return only('open') && typeof a.open === 'boolean'
    case 'buy': case 'buySpell': return only('id', 'replace') && typeof a.id === 'string' && (a.replace === undefined || slot(a.replace))
    case 'voucher': return only('id') && typeof a.id === 'string'
    case 'sell': case 'take': return only('slot') && Number.isInteger(a.slot) && a.slot >= 0
    case 'craft': return only('id', 'craft') && typeof a.id === 'string' && crafts.includes(a.craft)
    case 'raise': return only('pattern') && patterns.includes(a.pattern)
    case 'enter': case 'skip': case 'endless': case 'next': case 'refresh': return only()
    default: return false
  }
}

function draw(s: V3Session, ids: string[] = [], rotateSeat = false) {
  const next = refill(s, ids, handSize(s))
  return turnRules({ ...s, ...next }, next.hand.filter(c => !s.hand.some(old => old.id === c.id)), false, rotateSeat)
}

function discard(s: V3Session, ids: string[]) {
  if (!s.swaps || ids.some(id => !s.hand.some(c => c.id === id) || id === s.forced)) return s
  const capacity = s.stock.length - s.hand.length
  const chosen = ids.length ? ids : s.hand.filter(c => c.id !== s.forced).slice(0, capacity).map(c => c.id)
  if (!chosen.length || chosen.length > capacity) return s
  const pocket = [...s.spells]
  const random = stream(s.seed, s.watch, 1200 + s.discards)
  for (const card of lookup(s.hand, chosen)) {
    if (card.seal === '青灯紫印' && pocket.length < spellLimit(s)) pocket.push({ ...spells[Math.floor(random() * spells.length)] })
  }
  const relics = s.relics.map(r => r.id === 'wine' ? { ...r, eye: (r.eye ?? 0) + 2 } : r)
  return draw({ ...s, spells: pocket, relics, swaps: s.swaps - 1, discards: s.discards + 1,
    hand: s.hand.filter(c => !chosen.includes(c.id)) }, chosen)
}

function settle(s: V3Session): V3Session {
  const rent = 3 * s.relics.filter(r => r.rental).length
  const relics = s.relics.map(r => r.fragile ? { ...r, fragile: r.fragile - 1 } : r)
  let next = { ...s, relics, silver: Math.max(0, s.silver - rent), spring: 0 }
  if (s.challenge === 10 && s.stock.length) {
    const burned = shuffle(s.stock, stream(s.seed, s.watch, 82))[0]
    next.stock = s.stock.filter(c => c !== burned)
    next.destroyed++
  }
  if (!next.stock.length || s.score < s.target) return { ...next, phase: 'lost' }
  const interest = hasRule(s, 'poor') ? 0 : Math.min(interestCap(s), Math.floor(s.silver / 5))
  const spare = s.hammers * (1 + s.extraInterest + 2 * voices(s).filter(v => v.id === 'bank').length)
  const stones = 3 * s.hand.filter(c => c.finish === '灵石').length
  next.silver = Math.max(0, s.silver + baseSilver(s) + spare + interest + stones - rent)
  next.note = '底银' + baseSilver(s) + ' · 余锤' + spare + ' · 利息' + interest + (stones ? ' · 灵石牌' + stones : '') +
    (rent ? ' · 租金−' + rent : '') + ' 两'
  if (s.market === 2 && s.deck === 'mirage') next = addSpells(next, shuffle(spells, stream(s.seed, s.watch, 83)).slice(0, 2))
  if (s.market === 2 && s.ante === 8) return { ...next, phase: 'won' }
  return s.hammers ? { ...next, phase: 'box' } : openShop(next)
}

function hammer(s: V3Session, ids: string[]): V3Session {
  const last = appraise(s, ids)
  if (!s.hammers || !last.scoring.length) return s
  const gone = [...last.shattered, ...last.eaten]
  const hand = s.hand.filter(c => !ids.includes(c.id) && !gone.includes(c.id))
  const scoring = lookup(s.hand, last.scoring)
  const active = voices(s)
  const relics = growMoon(s.relics, lookup(s.hand, last.eaten)).map((r, index) => {
    const amount = active[index].id ? growth(r.id, last.pattern, scoring, hand, ids.length) : 0
    return amount ? { ...r, growth: (r.growth ?? 0) + amount } : r
  })
  const next = { ...s, last, hand, relics, forced: undefined, used: [...s.used, last.pattern],
    hammers: s.hammers - 1, hits: s.hits + 1, plays: s.plays + 1, played: lookup(s.hand, ids),
    score: s.score + last.total, best: Math.max(s.best, last.total), destroyed: s.destroyed + gone.length,
    silver: Math.max(0, s.silver + last.bonus + s.spring - Number(hasRule(s, 'tax'))),
    stock: s.stock.filter(c => !gone.includes(c.id)) }
  if (!next.stock.length || next.score >= s.target || !next.hammers) return settle(next)
  return draw(next, ids, true)
}

function box(s: V3Session, open: boolean) {
  if (!open) return openShop(s)
  const random = stream(s.seed, s.watch, 4)
  const face = random()
  const next = { ...s, opened: s.opened + 1 }
  if (face < .4) return openShop({ ...next, curses: s.curses + 1, omen: true, note: '下市多1条暗规。' + s.note })
  if (face >= .6 && s.challenge !== 7) {
    const gift = shuffle(v3Relics.filter(r => r.rarity === 3 && (!r.legendary || s.unlocked.includes(r.id))), random)[0]
    return openShop(addArtifact({ ...next, note: '获得' + gift.name + '。' + s.note }, { ...gift, price: 0 }))
  }
  return openShop({ ...next, silver: s.silver + 8, treasures: s.treasures + 1, note: '暗匣送8两。' + s.note })
}

export function actV3(s: V3Session, a: V3Action): V3Session {
  if (!validAction(a) || s.phase === 'lost') return s
  if (s.phase === 'won') return a.type === 'endless' && !s.challenge ? openShop(s) : s
  if (s.choosing) return a.type === 'enter' ? enterMarket(s) : a.type === 'skip' && s.market < 2 ? skipMarket(s) : s
  if (s.phase === 'box') return a.type === 'box' ? box(s, a.open) : s
  if (a.type === 'cast') {
    const result = castSpell(s, a)
    if (result === s) return s
    const lost = s.stock.length - result.stock.length
    const next = addSpells({ ...s, ...result }, [])
    if (lost <= 0) return next
    next.destroyed += lost
    next.relics = next.relics.map(r => r.id === 'soil' ? { ...r, growth: (r.growth ?? 0) + lost } : r)
    return s.phase === 'play' ? draw(next) : next
  }
  if (a.type === 'move' || a.type === 'sort') {
    const result = act(s, a)
    if (result === s) return s
    // The seal follows the physical item when its owner moves it.
    const muted = s.muted === undefined ? undefined : result.relics.indexOf(s.relics[s.muted])
    return { ...s, ...result, muted }
  }
  if (s.phase === 'shop') return a.type === 'next' ? nextMarket(s) : shopAction(s, a)
  if (a.type === 'hammer') return hammer(s, a.ids)
  if (a.type === 'swap') return discard(s, a.ids)
  return s
}
