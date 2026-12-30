/**
 * Audit-only table players. No future draws, other shops, chest outcomes or
 * seed are consulted by nextAction. The only counterfactuals use public
 * previews, pure spell eligibility and moving one instrument on the table.
 */
import { cardValue, schools, suits } from '../../data/marketDao/poker.ts'
import { canCast } from './magic.ts'
import { appraise, maxShelf, schoolOf } from './pokerScore.ts'
import { act, newSession, priceCraft, priceRaise } from './pokerSession.ts'
import type { Action, Card, Cast, Craft, Difficulty, Pattern, Relic, School, Session, Suit } from './pokerTypes.ts'

export type Plan = School | '盲打' | '留色对照'
export const plans: Plan[] = [...schools, '盲打', '留色对照']
const has = (s: Session, id: string) => s.relics.some(r => r.id === id)
const ids = (cards: Card[]) => cards.map(c => c.id)
const prestige = (c: Card) => c.rank >= 11
const power = (c: Card) => cardValue(c) + (c.seal === '血契红印' ? 25 : 0)
  + (c.finish === '点翠' ? 90 : c.finish === '鎏金' ? 60 : c.finish === '玄铁' ? -60 : 0)

// Rank signatures only prune the search. All bids and awards come from the
// production scorer. One can be low or high but never wraps in the middle.
function linked(cards: Card[], step: number): boolean {
  const ranks = cards.map(c => c.rank).sort((a, b) => a - b)
  const fits = (from: number) => {
    for (let i = from + 1; i < ranks.length; i++) {
      if (ranks[i] === ranks[i - 1] || ranks[i] > ranks[i - 1] + step) return false
    }
    return true
  }
  return fits(0) || ranks[0] === 1 && ranks[1] !== 1 && 14 - ranks[ranks.length - 1] <= step && fits(1)
}

function sameSuit(hand: Card[], twin: boolean) {
  let suit: Suit | undefined
  for (const card of hand) {
    if (card.finish === '万象') continue
    const effective = twin && card.suit === '幽符' ? '青阵' : twin && card.suit === '鎏剑' ? '赤丹' : card.suit
    if (suit && suit !== effective) return false
    suit = effective
  }
  return true
}

function coherent(group: Card[], minimum: number, step: number, twin: boolean) {
  if (group.length === 1 || group.every(c => c.rank === group[0].rank)) return true
  if (group.length < 4) return false
  if (group.length >= minimum && (sameSuit(group, twin) || linked(group, step))) return true
  // Two pairs, a house, or a flush house.
  const second = group.find(c => c.rank !== group[0].rank)!
  let count = 0
  for (const c of group) {
    if (c.rank === group[0].rank) count++
    else if (c.rank !== second.rank) return false
  }
  return count >= 2 && group.length - count >= 2
}

function combinations(hand: Card[], size: number, visit: (group: Card[]) => void) {
  const group: Card[] = []
  function extend(i: number) {
    for (; i < hand.length; i++) {
      group.push(hand[i])
      visit(group)
      if (group.length < size) extend(i + 1)
      group.pop()
    }
  }
  extend(0)
}

function bestBid(s: Session) {
  const hand = [...s.hand].sort((a, b) => power(b) - power(a))
  const minimum = has(s, 'compass') ? 4 : 5
  const step = has(s, 'dice') ? 2 : 1
  const twin = has(s, 'twin')
  const first = s.rules.some(r => r.id === 'first') && !has(s, 'phoenix')
  const all = has(s, 'black') || s.rules.some(r => r.id === 'variety')
  const limit = maxShelf(s)
  let award = -1
  let chosen: Card[] = []
  combinations(hand, limit, group => {
    if (!(all && group.length === limit) && !coherent(group, minimum, step, twin)) return
    const cards = first ? [...group].reverse() : group
    const value = appraise(s, ids(cards), false).total
    if (!Number.isSafeInteger(value) || value < 0) throw Error('预价越界：' + ids(cards).join('、'))
    if (value > award || value === award && cards.length < chosen.length) {
      chosen = cards.slice()
      award = value
    }
  })
  if (!chosen.length) throw Error('无牌可打')
  return { cards: chosen, award }
}

// Fixed candidate order is independent of seat order. Every chosen drag
// strictly raises this hand's bid, so a prior seating cannot recur.
function improve(s: Session, cards: Card[], value: number) {
  let better: Action | undefined
  const picked = ids(cards)
  for (let from = 0; from < s.relics.length; from++) {
    for (let to = 0; to < s.relics.length; to++) {
      if (from === to) continue
      const move: Action = { type: 'move', from, to }
      const score = appraise(act(s, move), picked, false).total
      if (score > value) {
        better = move
        value = score
      }
    }
  }
  return better
}

// Prefer an actual same-suit sequence, not merely recolouring three cards.
function dye(s: Session, slot: number) {
  let choice: Cast | undefined
  let best = -Infinity
  const minimum = has(s, 'compass') ? 4 : 5
  const step = has(s, 'dice') ? 2 : 1
  const twin = has(s, 'twin')
  const limit = maxShelf(s)
  const favorRed = has(s, 'sunset')
  combinations(s.hand, limit, group => {
    if (group.length < minimum) return
    const straight = linked(group, step)
    const boost = group.reduce((n, card) => n + power(card), 0)
    for (const suit of suits) {
      const changed = group.filter(c => c.suit !== suit && c.finish !== '万象')
      if (changed.length < 1 || changed.length > 3) continue
      const weight = (straight ? 1000 : 0) + boost + (suit === '赤丹' && favorRed ? 150 : 0)
        - (sameSuit(group, twin) ? 200 : 0) - changed.length
      if (weight > best) {
        choice = { type: 'cast', slot, ids: ids(changed), suit }
        best = weight
      }
    }
  })
  return choice
}

function useSpell(s: Session, plan: School, cards: Card[], award: number) {
  const held = s.hand.filter(c => !cards.includes(c)).sort((a, b) => power(a) - power(b))
  const weak = held.filter(c => c.finish !== '玄铁' && c.finish !== '灵石' && !c.seal
    && !(plan === '尊阶复判' && prestige(c)))
  for (let slot = 0; slot < s.spells.length; slot++) {
    const spell = s.spells[slot]
    let a: Cast = { type: 'cast', slot, ids: [] }
    switch (spell.id) {
      case 'recolor': {
        if (s.watch !== 1 && award >= s.target - s.score && plan !== '同花改色') continue
        const candidate = dye(s, slot)
        if (!candidate) continue
        a = candidate
        break
      }
      case 'destroy':
        if (weak.length < 2) continue
        a.ids = ids(weak.slice(0, 2))
        break
      case 'swap': case 'revive': case 'silver': break
      case 'iron': case 'stone': case 'purple':
        if (!weak.length) continue
        a.ids = [weak[0].id]
        break
      case 'gild':
        a.ids = [cards[0].id]
        a.choice = cards[0].finish ? '血契红印' : '鎏金'
        break
      case 'jade': case 'patina': case 'clone': case 'wild':
        a.ids = [cards[0].id]
        break
      case 'raise': case 'lower': case 'flip':
        a.ids = ids(weak.slice(0, spell.min))
        break
      default: continue
    }
    if (canCast(s, a)) return a
  }
}

// Keep the best pattern unless weak enough to chase a new one. Save steel
// and court cards for their held multipliers; feed a purple seal to the river.
function discard(s: Session, plan: School, cards: Card[], award: number) {
  const need = s.target - s.score
  const train = plan === '吞噬精简' && has(s, 'wine') && s.hits === 0
  if (!s.swaps || (!train && award * s.hammers >= need)) return
  const preserve = (card: Card) => {
    if (card.seal === '青灯紫印') return -100
    if (card.finish === '玄铁' || card.finish === '灵石') return 300
    return power(card) + (cards.includes(card) ? 100 : 0)
      + (plan === '尊阶复判' && prestige(card) ? 100 : 0)
  }
  const rest = s.hand.filter(c => !cards.includes(c) && preserve(c) < 100)
    .sort((a, b) => preserve(a) - preserve(b))
  if (rest.length) return { type: 'swap' as const, ids: ids(rest.slice(0, maxShelf(s))) }
}

const tools: Record<School, string[]> = {
  同花改色: ['twin', 'triple', 'crack', 'lotus', 'sunset', 'dew'],
  顺子跳空: ['dice', 'compass', 'wind', 'horizon', 'crane', 'amber'],
  尊阶复判: ['bird', 'phoenix', 'axe', 'dragon'],
  吞噬精简: ['moon', 'grain', 'soil', 'bone', 'wine', 'kiln'],
  玄铁留手: ['pearl', 'snow', 'bank', 'pillow', 'incense', 'bowl'],
  血契豪赌: ['black', 'chime', 'hook', 'brush', 'thunder', 'fish'],
}

function worth(s: Session, plan: School, relic: Relic) {
  const id = relic.id
  if (id === 'mirror') return 160
  if (id === 'shell') return 125
  if (id === 'hook' && !s.curses) return 10
  if (id === 'chime' && !s.opened) return 10
  const rank = tools[plan].indexOf(id)
  if (rank >= 0) return 150 - rank * 10
  if (id === 'phoenix') return 97
  if (id === 'grain' && s.stock.length < 51) return 95
  if (id === 'compass' || id === 'bird') return 90
  if (id === 'dice' || id === 'twin' || id === 'moon' || id === 'bank') return 85
  if (id === 'thunder' || id === 'pearl' || id === 'wine') return 78
  if (id === 'soil' || id === 'pillow' || id === 'fish') return 70
  return 45
}

const focus: Record<School, Pattern> = {
  同花改色: '同花', 顺子跳空: '顺子', 尊阶复判: '对子', 吞噬精简: '散牌', 玄铁留手: '对子', 血契豪赌: '两对',
}
const preferred: Record<School, string[]> = {
  同花改色: ['recolor', 'wild', 'jade'],
  顺子跳空: ['recolor', 'swap', 'jade'],
  尊阶复判: ['gild', 'jade', 'clone'],
  吞噬精简: ['destroy', 'swap', 'jade'],
  玄铁留手: ['iron', 'stone', 'silver'],
  血契豪赌: ['gild', 'revive', 'recolor'],
}

function forge(s: Session, plan: School): Action | undefined {
  const free = s.stock.filter(c => !s.reservedCraft.includes(c.id))
  if (plan === '吞噬精简' && s.stock.length > 46 && s.silver >= priceCraft('熔毁去杂')) {
    const scrap = free.filter(c => !c.seal && !c.finish).sort((a, b) => power(a) - power(b))[0]
    if (scrap) return { type: 'craft', craft: '熔毁去杂', id: scrap.id }
  }
  if (s.reservedCraft.length >= 2) return
  const craft: Craft = plan === '玄铁留手' ? '玄铁'
    : plan === '尊阶复判' ? '鎏金'
    : plan === '血契豪赌' ? '血契红印'
    : plan === '同花改色' && has(s, 'dew') ? '万象' : '点翠'
  const price = priceCraft(craft)
  if (s.silver < price) return
  const value = (c: Card) => {
    if (plan === '玄铁留手') return -power(c)
    if (plan === '尊阶复判') return c.rank * 10 + (c.seal ? 20 : 0)
    if (plan === '同花改色') return cardValue(c) + (c.suit === '赤丹' ? 25 : 0)
    if (plan === '顺子跳空') return cardValue(c) + (c.rank === 1 ? 25 : 0)
    return power(c)
  }
  const card = free.filter(c => craft === '血契红印' ? !c.seal : !c.finish)
    .sort((a, b) => value(b) - value(a))[0]
  if (card) return { type: 'craft', id: card.id, craft }
}

function shop(s: Session, plan: School): Action {
  const priority = (r: Relic) => worth(s, plan, r)
  const weakest = s.relics.reduce((a, b) => priority(a) < priority(b) ? a : b)
  const full = s.relics.length === 5
  const floor = full ? priority(weakest) : 65
  const candidate = s.offers.filter(r => r.price <= s.silver && priority(r) > floor)
    .sort((a, b) => priority(b) - priority(a))[0]
  if (candidate && (priority(candidate) >= 100 || s.relics.length < 4 || s.silver >= candidate.price + 4)) {
    return full ? { type: 'buy', id: candidate.id, replace: s.relics.indexOf(weakest) }
      : { type: 'buy', id: candidate.id }
  }
  const spell = preferred[plan].flatMap(id => s.spellOffers.filter(p => p.id === id && p.price <= s.silver))[0]
  if (s.spells.length < 2 && spell && spell.id === preferred[plan][0]) return { type: 'buySpell', id: spell.id }
  const craft = forge(s, plan)
  if (craft) return craft
  if (plan === '玄铁留手' && has(s, 'bank')) return { type: 'next' }
  if (s.spells.length < 2 && spell) return { type: 'buySpell', id: spell.id }
  const pattern = focus[plan]
  if (s.silver >= priceRaise(s, pattern)) return { type: 'raise', pattern }
  return { type: 'next' }
}

/** Same starting money, inventory, shop and limits. No search, no selection
 * by face or price preview: refresh two cards once, play left-to-right, use
 * the first available simple charm and fill seats in the order offered.
 * A separate sensitivity control sacrifices the other end (so it does not
 * immediately undo the opening dye). It still never searches or previews. */
function blind(s: Session, retainDye: boolean): Action {
  if (s.phase === 'box') return { type: 'box', open: true }
  if (s.phase === 'shop') {
    const tool = s.offers.find(r => r.price <= s.silver)
    if (tool && s.relics.length < 5) return { type: 'buy', id: tool.id }
    const spell = s.spellOffers.find(p => p.price <= s.silver)
    if (spell && s.spells.length < 2) return { type: 'buySpell', id: spell.id }
    return { type: 'next' }
  }
  if (!s.hits && s.swaps === 3) return { type: 'swap', ids: ids(s.hand.slice(-2)) }
  for (let slot = 0; slot < s.spells.length; slot++) {
    const p = s.spells[slot]
    const a: Cast = { type: 'cast', slot, ids: ids(retainDye && p.id === 'destroy' ? s.hand.slice(-p.max) : s.hand.slice(0, p.max)) }
    if (p.choice === 'suit') a.suit = '赤丹'
    if (p.choice === 'gold') a.choice = '鎏金'
    if (canCast(s, a)) return a
  }
  return { type: 'hammer', ids: ids(s.hand.slice(0, maxShelf(s))) }
}

export function nextAction(s: Session, plan: Plan): Action {
  if (s.phase === 'lost' || s.phase === 'won') throw Error('散场后不可操作')
  if (plan === '盲打' || plan === '留色对照') return blind(s, plan === '留色对照')
  if (s.phase === 'box') return { type: 'box', open: plan === '血契豪赌' }
  if (s.phase === 'shop') return shop(s, plan)
  const { cards, award } = bestBid(s)
  return useSpell(s, plan, cards, award)
    ?? improve(s, cards, award)
    ?? discard(s, plan, cards, award)
    ?? { type: 'hammer', ids: ids(cards) }
}

export function playNight(
  seed: number, difficulty: Difficulty, plan: Plan,
  trace?: (s: Session, action: Action, next: Session) => void,
) {
  let s = newSession(seed, difficulty, [], plan === '盲打' || plan === '留色对照' ? undefined : plan)
  let turns = 0
  while (s.phase !== 'won' && s.phase !== 'lost') {
    const action = nextAction(s, plan)
    const next = act(s, action)
    if (next === s || ++turns > 256) {
      throw Error([difficulty, seed, plan, s.watch, s.phase, JSON.stringify(action), turns].join(' · '))
    }
    trace?.(s, action, next)
    s = next
  }
  return {
    seed, difficulty, plan, won: s.phase === 'won', watch: s.watch, turns,
    best: s.best, school: schoolOf(s), relics: s.relics.map(r => r.id),
    opened: s.opened, curses: s.curses, destroyed: s.destroyed, cards: s.stock.length,
  }
}
