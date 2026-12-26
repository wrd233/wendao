import { patterns, sortCards, anteBase, v3Rules } from '../../data/marketDao/poker.ts'
import { spells } from '../../data/marketDao/magic.ts'
import { skipTags, type TagId } from '../../data/marketDao/skipTags.ts'
import { stakes } from '../../data/marketDao/stakes.ts'
import { lookup, newSession, shuffle, stream } from './pokerSession.ts'
import { addArtifact, addSpells, voucherFor } from './pokerV3Shop.ts'
import { hasRule, type V3Session, type V3Setup } from './pokerV3Types.ts'
import { v3Relics } from '../../data/marketDao/artifacts.ts'
import type { Card, Rule } from './pokerTypes.ts'

export const markets = ['散市', '珍市', '鬼王'] as const
export const marketName = (s: V3Session) => '第' + s.ante + (s.ante > 8 ? '坊 · 九幽' : '/8坊') + ' · ' + markets[s.market]
export const baseSilver = (s: V3Session, market = s.market) => !market && s.stake >= 2 ? 0 : 3 + market
export const handSize = (s: V3Session) => Math.max(2, (s.challenge === 8 ? 6 : s.deck === 'iron' ? 9 :
  s.deck === 'blood' ? 7 : 8) + (s.vouchers.hand ?? 0) - (hasRule(s, 'shrink') ? s.discards : 0))

export function tagFor(s: V3Session, market = s.market) {
  const valid = skipTags.filter(t => !(s.challenge === 15 && t.id === 'magic') &&
    !(s.challenge === 7 && ['free', 'rare', 'copy'].includes(t.id)) &&
    !(t.id === 'copy' && !s.relics.some(r => !r.legendary && r.fragile !== 0)))
  return shuffle(valid, stream(s.seed, s.ante, 52))[market]
}

export function forecast(s: V3Session, market = s.market) {
  const { stake, ante, challenge } = s
  const random = stream(s.seed, ante, 61 + market)
  const pool = shuffle(v3Rules.slice(0, 20), random)
  const rules: Rule[] = []
  if (market === 2) {
    rules.push(ante === 8 ? shuffle(v3Rules.slice(20), random)[0] : pool.pop()!)
    if (challenge === 6 && !rules.some(r => r.id === 'court')) rules.push(v3Rules[5])
    if (stake === 8 && (ante === 4 || ante === 8)) rules.push(pool.pop()!)
  } else if (market === 1 && challenge === 9 && ante >= 3 && ante <= 8) rules.push(pool.pop()!)
  if (s.omen && market === s.market && !rules.some(r => r.id === pool[0].id)) rules.push(pool[0])
  if (market === 2 && s.broken) rules.length = 0
  if (s.vouchers.ward === 2) rules.shift()
  const target = Math.round(anteBase(ante) * (1 + market / 2) * stakes[stake - 1].rate / 100 *
    (challenge === 13 ? 1.8 : challenge === 19 && market === 1 ? 2 : 1) *
    (rules.some(r => r.id === 'giant') ? 3 : 1) * (rules.length && s.vouchers.ward ? .8 : 1))
  return { rules, target }
}

export function nextMarket(s: V3Session): V3Session {
  const next: V3Session = { ...s, market: s.market === 2 ? 0 : s.market === 1 ? 2 : 1, watch: s.watch + 1,
    choosing: true, phase: 'play', score: 0, hits: 0, discards: 0, played: [], used: [], hand: [], reserve: [],
    concealed: [], forced: undefined, muted: undefined, note: undefined, offers: [], spellOffers: [], rules: [],
    half: s.choosing && s.half, last: undefined }
  if (!next.market) {
    next.ante++
    next.broken = false
    next.extraInterest = 0
    next.voucher = voucherFor(next)
  }
  return { ...next, ...forecast(next) }
}

function mark(s: V3Session, n: number, patch: Partial<Card>, reserve = false): V3Session {
  const chosen = shuffle(s.stock, stream(s.seed, s.watch, 71 + n)).slice(0, n)
  const stock = s.stock.map(c => chosen.includes(c) ? { ...c, ...patch } : c)
  return { ...s, stock, reservedCraft: reserve ? [...new Set([...chosen.map(c => c.id), ...s.reservedCraft])] : s.reservedCraft }
}
const allLevels = (n: number) => Object.fromEntries(patterns.map(p => [p, n]))
export function newV3Session(seed: number, setup: V3Setup = { deck: 'lantern', stake: 1 }, unlocked: string[] = []): V3Session {
  const { challenge, school } = setup
  const deck = challenge ? 'lantern' : setup.deck
  const stake = challenge ? challenge === 20 ? 8 : 1 : setup.stake
  const base = newSession(seed, 1, [], school)
  let s: V3Session = { ...base, edition: 'spirit_v3', deck, stake, challenge, school: base.route,
    unlocked: [...unlocked], ante: 0, market: 2, watch: 0, choosing: false, vouchers: {}, gifts: [], extras: [],
    rerolls: 0, skips: 0, spent: 0, plays: 0, discards: 0, used: [], concealed: [], tribute: 0, free: [],
    half: false, broken: false, extraInterest: 0, spring: 0 }
  if (deck === 'crimson_gold') s.stock = s.stock.map((c, i) => ({ ...c, suit: s.stock[i % 26].suit }))
  if (deck === 'furnace') s.stock = s.stock.filter(c => c.rank === 1 || c.rank >= 6)
  if (deck === 'iron') s = mark(s, 6, { finish: '玄铁' })
  if (deck === 'blood') s.silver += 6
  switch (challenge) {
    case 1: s = mark(s, 52, { finish: '鎏金' }); break
    case 2: s.silver = 0; break
    case 3: s.relics = [{ ...s.relics[1], bound: true }, s.relics[0]]; break
    case 6: s.stock = s.stock.filter(c => c.rank === 1 || c.rank >= 11); break
    case 7: s.relics = []; s.silver = 60; s.levels = allLevels(3); break
    case 8: s = mark(s, 10, { finish: '玄铁' }); break
    case 11: s = mark(s, 2, { finish: '万象' }); break
    case 12: s.levels = { 散牌: 5, 对子: 5 }; break
    case 13: s = mark(s, 15, { seal: '血契红印' }); break
    case 15: s.spells = []; s = mark(s, 8, { seal: '青灯紫印' }); break
    case 17: s.relics = shuffle(v3Relics.filter(r => !r.legendary), stream(seed, 0, 17)).slice(0, 5)
      .map(r => ({ ...r, bound: true })); break
  }
  return nextMarket(s)
}

export function turnRules(s: V3Session, fresh: Card[], first = false, rotateSeat = false): V3Session {
  const random = stream(s.seed, s.watch, 600 + s.hits * 37 + s.discards)
  const concealed = s.concealed.filter(id => s.hand.some(c => c.id === id))
  if (first && hasRule(s, 'veil')) concealed.push(...fresh.slice(0, 2).map(c => c.id))
  if (s.challenge === 5) concealed.push(...shuffle(fresh, random).slice(0, Math.round(fresh.length / 2)).map(c => c.id))
  const order = stream(s.seed, s.watch, 900 + s.hits)
  const candidates = s.relics.map((_, i) => i).filter(i => s.relics[i].fragile !== 0)
  const rotate = candidates.length > 1 ? candidates.filter(i => i !== s.muted) : candidates
  const muted = hasRule(s, 'silence') ? !rotateSeat && s.muted !== undefined ? s.muted : rotate[Math.floor(order() * rotate.length)] : undefined
  const forced = s.forced ?? (hasRule(s, 'fate') ? s.hand[Math.floor(order() * s.hand.length)]?.id : undefined)
  return { ...s, concealed: [...new Set(concealed)], muted, forced }
}

export function enterMarket(s: V3Session): V3Session {
  const priority = lookup(s.stock, s.reservedCraft)
  const deck = [...priority, ...shuffle(s.stock.filter(c => !priority.includes(c)), stream(s.seed, s.watch, 1))]
  const fresh = deck.slice(0, handSize(s))
  const tribute = hasRule(s, 'devour') ? Math.floor(s.silver / 2) : 0
  const hammers = s.challenge === 4 ? 1 : Math.max(1, (s.deck === 'allin' ? 2 : s.deck === 'vault' ? 3 : 4) +
    (s.vouchers.hammer ?? 0) + (s.challenge === 16 ? 2 : 0) - Number(hasRule(s, 'late')))
  const swaps = s.challenge === 16 ? 0 : Math.max(1, (s.challenge === 4 ? 6 : 3) +
    (s.vouchers.swap ?? 0) - Number(s.deck === 'iron') - Number(s.stake >= 5))
  return turnRules({ ...s, choosing: false, omen: false, tribute, silver: s.silver - tribute, hammers, swaps,
    hand: sortCards(fresh, s.sort), reservedCraft: [], reserve: deck.slice(fresh.length).map(c => c.id) }, fresh, true)
}

export function claimTag(s: V3Session, tag: TagId): V3Session {
  const draw = stream(s.seed, s.watch, 47)
  switch (tag) {
    case 'free': case 'rare': return { ...s, free: [...s.free, tag] }
    case 'double': return { ...s, silver: s.silver + Math.min(s.silver, 30) }
    case 'raise': {
      const p = shuffle(patterns.slice(6), draw)[0]
      return { ...s, levels: { ...s.levels, [p]: (s.levels[p] ?? 0) + 3 } }
    }
    case 'magic': return addSpells(s, shuffle(spells.filter(p => p.max > 0), draw).slice(0, 2))
    case 'break': return { ...s, broken: true }
    case 'half': return { ...s, half: true }
    case 'gold': return mark(s, 3, { finish: '鎏金' }, true)
    case 'iron': return mark(s, 2, { finish: '玄铁' })
    case 'seal': return mark(s, 2, { seal: '血契红印' })
    case 'bank': return { ...s, extraInterest: s.extraInterest + 2 }
    case 'trim': {
      const gone = [...s.stock].sort((a, b) => (a.rank === 1 ? 14 : a.rank) - (b.rank === 1 ? 14 : b.rank))
        .slice(0, Math.min(3, s.stock.length - 1))
      return { ...s, stock: s.stock.filter(c => !gone.includes(c)), destroyed: s.destroyed + gone.length,
        reservedCraft: s.reservedCraft.filter(id => !gone.some(c => c.id === id)) }
    }
    case 'spring': return { ...s, spring: s.spring + 3 }
    case 'copy': {
      const item = shuffle(s.relics.filter(r => !r.legendary && r.fragile !== 0), draw)[0]
      return item ? addArtifact(s, { ...item, price: 0 }) : s
    }
  }
}

export function skipMarket(s: V3Session) {
  const tag = tagFor(s)
  const next = claimTag(s, tag.id)
  const levels = { ...next.levels }
  if (s.challenge === 19) for (const p of patterns) levels[p] = (levels[p] ?? 0) + 1
  return { ...nextMarket({ ...next, levels, skips: s.skips + 1,
    silver: next.silver + (s.deck === 'allin' ? 5 : 0) + 3 * (s.vouchers.skip ?? 0) }), note: tag.name + ' · ' + tag.text }
}
