import { cardValue } from '../../data/marketDao/poker.ts'
import type { Card, Pattern, Suit } from './pokerTypes.ts'

export interface RankRules { rainbow?: boolean; twin?: boolean; compass?: boolean; dice?: boolean; black?: boolean }
interface Verdict { pattern: Pattern; scoring: Card[] }
const colors: Record<Suit, number> = { 赤丹: 0, 鎏剑: 1, 青阵: 2, 幽符: 3 }

function sameSuit(cards: Card[], twin: boolean) {
  let color = -1
  for (const card of cards) {
    if (card.finish === '万象') continue
    const shade = colors[card.suit] >> Number(twin)
    if (color !== -1 && color !== shade) return false
    color = shade
  }
  return true
}

/** 1 is a single endpoint, never a link joining 13 back to 2. */
function consecutive(cards: Card[], dice: boolean) {
  const ranks = cards.map(card => card.rank).sort((a, b) => a - b)
  const gap = dice ? 2 : 1
  for (let i = 1; i < ranks.length; i++) {
    const distance = ranks[i] - ranks[i - 1]
    if (!distance) return false
    if (distance > gap && !(i === 1 && ranks[0] === 1 && 14 - ranks[ranks.length - 1] <= gap)) return false
  }
  return true
}

function line(cards: Card[], rules: RankRules) {
  const flush = rules.rainbow || sameSuit(cards, !!rules.twin)
  const straight = consecutive(cards, !!rules.dice)
  return straight ? flush ? 3 : 1 : flush ? 2 : 0
}
const lines: Pattern[] = ['散牌', '顺子', '同花', '同花顺']

/** Evaluate the chosen shelf, not the other cards held by the player.
 * With a compass the very same four must satisfy both halves of a straight flush.
 * Prefer five contributors, then greater visible cargo, then earlier selection. */
export function rankHand(cards: Card[], rules: RankRules = {}): Verdict {
  const group = new Map<number, number>()
  let high = cards[0]
  let pairs = 0, three = 0, four = 0
  for (const card of cards) {
    if (card.rank === 1 || (high.rank !== 1 && card.rank > high.rank)) high = card
    const size = (group.get(card.rank) ?? 0) + 1
    group.set(card.rank, size)
    if (size === 2) pairs++
    if (size === 3) three = card.rank
    if (size === 4) four = card.rank
    if (size === 5) return { pattern: '五条', scoring: cards }
  }
  if (three && pairs === 2) {
    return { pattern: rules.rainbow || sameSuit(cards, !!rules.twin) ? '同花葫芦' : '葫芦', scoring: cards }
  }
  const kept = (fn: (card: Card) => boolean) => rules.black ? cards : cards.filter(fn)
  if (four) return { pattern: '四条', scoring: kept(c => c.rank === four) }
  if (cards.length >= 5 || (rules.compass && cards.length === 4)) {
    let strength = line(cards, rules)
    let best = cards
    if (rules.compass && cards.length === 5 && strength < 3) {
      let cost = Infinity
      for (let skip = 4; skip >= 0; skip--) {
        const four = cards.filter((_, i) => i !== skip)
        const value = line(four, rules)
        if (value > strength || (best !== cards && value === strength && cardValue(cards[skip]) < cost)) {
          strength = value
          cost = cardValue(cards[skip])
          best = four
        }
      }
    }
    if (strength) return { pattern: lines[strength], scoring: rules.black ? cards : best }
  }
  if (three) return { pattern: '三条', scoring: kept(c => c.rank === three) }
  if (pairs) return { pattern: pairs === 2 ? '两对' : '对子', scoring: kept(c => group.get(c.rank) === 2) }
  return { pattern: '散牌', scoring: !high ? [] : rules.black ? cards : [high] }
}
