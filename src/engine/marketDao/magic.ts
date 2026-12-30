import { spellLimit, hasRule, isV3 } from './pokerV3Types.ts'
import { spells } from '../../data/marketDao/magic.ts'
import { cardValue, sortCards, suits } from '../../data/marketDao/poker.ts'
import type { Card, Cast, Session, Spell } from './pokerTypes.ts'

function validChoice(spell: Spell, a: Cast): boolean {
  if (spell.choice === 'suit') {
    return a.choice === undefined && a.suit !== undefined && suits.includes(a.suit)
  }
  if (spell.choice === 'gold') {
    return a.suit === undefined && (a.choice === '鎏金' || a.choice === '血契红印')
  }
  return a.suit === undefined && a.choice === undefined
}

// Shop magic, like handcraft, places at most two recent changes at the next
// watch's head. Never duplicate a card if two spells touch the same face.
function reserved(s: Session, ids: string[]) {
  return s.phase === 'shop' ? [...new Set([...ids, ...s.reservedCraft])].slice(0, 2) : s.reservedCraft
}

function duplicate(s: Session, source: Card): Session {
  const serial = s.serial + 1
  const id = 'copy-' + serial
  if (!Number.isSafeInteger(serial) || s.stock.some(c => c.id === id)) return s
  return {
    ...s, serial, stock: [...s.stock, { ...source, id }], reserve: [id, ...s.reserve],
    reservedCraft: reserved(s, [id]),
  }
}

function alter(c: Card, id: string, a: Cast): Card {
  switch (id) {
    case 'recolor': return { ...c, suit: a.suit ?? c.suit }
    case 'gild': return a.choice === '鎏金' ? { ...c, finish: '鎏金' } : { ...c, seal: '血契红印' }
    case 'raise': return { ...c, rank: c.rank === 13 ? 1 : c.rank + 1 }
    case 'lower': return { ...c, rank: c.rank === 1 ? 13 : c.rank - 1 }
    case 'flip': return { ...c, rank: 14 - c.rank }
    case 'iron': return { ...c, finish: '玄铁' }
    case 'jade': return { ...c, finish: '点翠' }
    case 'stone': return { ...c, finish: '灵石' }
    case 'wild': return { ...c, finish: '万象' }
    case 'purple': return { ...c, seal: '青灯紫印' }
    case 'patina': return { ...c, finish: '包浆' }
    default: return c
  }
}

function apply(s: Session, id: string, targets: Card[], a: Cast): Session {
  switch (id) {
    case 'revive': {
      if (s.phase !== 'play' || !s.played.length) return s
      // Taking the first on ties makes a replay independent of sort order.
      const best = s.played.reduce((x, y) => cardValue(y) > cardValue(x) ? y : x)
      const next = duplicate(s, best)
      return next === s ? s : { ...next, hammers: s.hammers + 1 }
    }
    case 'clone': return duplicate(s, targets[0])
    case 'swap': return s.phase === 'play' ? { ...s, swaps: s.swaps + 2 } : s
    case 'silver': return s.silver > 0 ? { ...s, silver: s.silver + Math.min(s.silver, 10) } : s
    case 'destroy': {
      if (s.stock.length - targets.length < 12) return s
      const keep = (c: Card) => !a.ids.includes(c.id)
      return {
        ...s, stock: s.stock.filter(keep), hand: s.hand.filter(keep),
        reserve: s.reserve.filter(key => !a.ids.includes(key)),
        reservedCraft: s.reservedCraft.filter(key => !a.ids.includes(key)),
      }
    }
  }
  const changes = new Map<string, Card>()
  for (const c of targets) {
    const next = alter(c, id, a)
    if (next.suit !== c.suit || next.rank !== c.rank || next.finish !== c.finish || next.seal !== c.seal) {
      changes.set(c.id, next)
    }
  }
  if (!changes.size) return s
  const replace = (c: Card) => changes.get(c.id) ?? c
  return {
    ...s, stock: s.stock.map(replace), hand: sortCards(s.hand.map(replace), s.sort),
    reservedCraft: reserved(s, [...changes.keys()]),
  }
}

/** Only commit the slot removal after a legal, effective cast. Deck losses,
 * seat growth and drawing replacements are settled together by the session. */
export function castSpell(s: Session, a: Cast): Session {
  if (s.phase !== 'play' && s.phase !== 'shop') return s
  if (a.type !== 'cast' || !Number.isInteger(a.slot) || a.slot < 0 || a.slot >= spellLimit(s)) return s
  if (isV3(s) && s.phase === 'play' && (s.choosing || hasRule(s, 'lock') ||
      (s.forced && s.spells[a.slot]?.id === 'destroy' && a.ids.includes(s.forced)))) return s
  const item = s.spells[a.slot]
  const spell = item && spells.find(sp => sp.id === item.id)
  if (!spell || !validChoice(spell, a) || !Array.isArray(a.ids) ||
      a.ids.length < spell.min || a.ids.length > spell.max || new Set(a.ids).size !== a.ids.length) return s
  const targets: Card[] = []
  for (const id of a.ids) {
    const card = s.stock.find(c => c.id === id)
    if (!card || (s.phase === 'play' && !s.hand.some(c => c.id === id))) return s
    targets.push(card)
  }
  const next = apply(s, spell.id, targets, a)
  if (next === s) return s
  return { ...next, spells: s.spells.filter((_, i) => i !== a.slot) }
}

export function canCast(s: Session, a: Cast): boolean {
  return castSpell(s, a) !== s
}
