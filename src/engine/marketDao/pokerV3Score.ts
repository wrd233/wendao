import type { Card, Pattern } from './pokerTypes.ts'
import { hasRule, type V3Session } from './pokerV3Types.ts'

export const flushHand = (p: Pattern) => p === '同花' || p === '同花顺' || p === '同花葫芦'
export const straightHand = (p: Pattern) => p === '顺子' || p === '同花顺'

// Preview and commit see the same growth, including the hand being played.
export function growth(id: string, pattern: Pattern, scoring: Card[], held: Card[], size: number) {
  switch (id) {
    case 'orchid': return flushHand(pattern) ? 60 : 0
    case 'stair': return straightHand(pattern) ? 100 : 0
    case 'heir': return scoring.filter(c => c.rank >= 11).length * 20
    case 'seed': return size === 1 ? 40 : 0
    case 'winter': return held.filter(c => c.finish === '玄铁').length * 25
    default: return 0
  }
}

export function repeatCount(s: V3Session, count: (id: string) => number, c: Card, first: boolean, pattern: Pattern) {
  const blood = s.deck === 'blood' && !s.hits && first
  const seal = !hasRule(s, 'redseal') && (blood || c.seal === '血契红印')
  return count('star') + (seal ? Number(blood && c.seal !== '血契红印') + 2 * count('oath') : 0) +
    (c.rank >= 2 && c.rank <= 5 ? 2 * count('low') : 0) + (c.rank === 12 ? 2 * count('empress') : 0) +
    (c.rank === 1 ? 2 * count('ace') : 0) + (straightHand(pattern) ? count('arc') + count('tower') : 0)
}

export function v3Effect(s: V3Session, id: string, source: number, pattern: Pattern, scoring: Card[], held: Card[],
  shelf: Card[], times: (n: number) => void, add: (n: number) => void) {
  const iron = (c: Card) => c.finish === '玄铁' && !hasRule(s, 'steel')
  const repeat = (n: number, percent: number) => { for (let i = 0; i < n; i++) times(percent) }
  switch (id) {
    case 'orchid': case 'stair': case 'heir': case 'seed': case 'winter':
      times(100 + (s.relics[source].growth ?? 0) + growth(id, pattern, scoring, held, shelf.length)); break
    case 'rainbow': repeat(new Set(scoring.map(c => c.suit)).size, 130); break
    case 'river': repeat(scoring.filter(c => c.suit === '青阵' || c.suit === '幽符').length, 150); break
    case 'dye': if (flushHand(pattern)) add(40 * scoring.length); break
    case 'stride': if (straightHand(pattern)) repeat(scoring.length, 160); break
    case 'courtier': repeat(scoring.filter(c => c.rank >= 11).length, 180); break
    case 'ash': times(100 + 50 * s.destroyed); break
    case 'hunger': if (s.stock.length <= 30) times(800); break
    case 'magnet': add(100 * held.filter(iron).length); break
    case 'still': if (!s.discards) times(400); break
    case 'reserve': repeat(held.length, 125); break
    case 'risk': if (s.hammers === 1) times(600); break
    case 'scar': times(100 + 60 * s.opened); break
    case 'abacus': times(100 + 20 * (s.plays + 1)); break
    case 'road': times(100 + 80 * s.skips); break
    case 'ledger': times(100 + 50 * Math.floor(s.spent / 10)); break
    case 'forge': times(100 + 100 * Object.values(s.vouchers).reduce((n, x) => n + x, 0)); break
    case 'tower': if (straightHand(pattern)) times(800); break
    case 'mountain': repeat(held.filter(iron).length, 250); break
    case 'abyss': times(s.ante * (s.ante >= 9 ? 200 : 100)); break
  }
}
