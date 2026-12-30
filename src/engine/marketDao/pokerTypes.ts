import type { Difficulty, Rule } from './types.ts'

export type { Difficulty, Rule } from './types.ts'
export type Suit = '赤丹' | '鎏剑' | '青阵' | '幽符'
export type Finish = '包浆' | '点翠' | '鎏金' | '玄铁' | '灵石' | '万象'
export type Seal = '血契红印' | '青灯紫印'
export type Order = 'rank' | 'suit'
export type Pattern = '散牌' | '对子' | '两对' | '三条' | '顺子' | '同花' | '葫芦' | '四条' | '同花顺' | '五条' | '同花葫芦'
export type School = '同花改色' | '顺子跳空' | '尊阶复判' | '吞噬精简' | '玄铁留手' | '血契豪赌'
export type Craft = Finish | Seal | '熔毁去杂'

export interface Card { id: string; suit: Suit; rank: number; finish?: Finish; seal?: Seal }
export interface Relic {
  id: string
  name: string
  school: School
  text: string
  art: string
  price: number
  rarity: 1 | 2 | 3
  legendary?: boolean
  /** Growth belongs to this seat's object, never a mutable catalogue singleton. */
  growth?: number
  eye?: number
}
export interface Spell {
  id: string
  name: string
  text: string
  art: string
  price: number
  min: number
  max: number
  choice?: 'suit' | 'gold'
}
export interface Beat {
  kind: 'pattern' | 'good' | 'held' | 'relic' | 'rule' | 'total'
  /** good: chosen shelf index; held: unmodified full hand index; relic: seat. */
  index: number
  echo?: number
  label: string
  base: number
  eye: number
}
export interface Score {
  pattern: Pattern
  base: number
  eye: number
  total: number
  beats: Beat[]
  scoring: string[]
  /** First-hammer devouring occurs before held effects and persists only on commit. */
  eaten: string[]
  shattered: string[]
  bonus: number
}
export interface Session {
  seed: number
  difficulty: Difficulty
  watch: number
  phase: 'play' | 'box' | 'shop' | 'won' | 'lost'
  target: number
  score: number
  best: number
  hammers: number
  swaps: number
  silver: number
  curses: number
  treasures: number
  opened: number
  omen?: boolean
  reserve: string[]
  route?: School
  reservedCraft: string[]
  rules: Rule[]
  relics: Relic[]
  stock: Card[]
  hand: Card[]
  offers: Relic[]
  levels: Partial<Record<Pattern, number>>
  unlocked: string[]
  last?: Score
  note?: string
  spells: Spell[]
  spellOffers: Spell[]
  sort: Order
  serial: number
  destroyed: number
  hits: number
  played: Card[]
}
export type Cast = { type: 'cast'; slot: number; ids: string[]; suit?: Suit; choice?: '鎏金' | '血契红印' }
export type Action =
  | { type: 'hammer'; ids: string[] }
  | { type: 'swap'; ids: string[] }
  | { type: 'move'; from: number; to: number }
  | { type: 'sort'; by: Order }
  | { type: 'box'; open: boolean; replace?: number }
  | { type: 'buy'; id: string; replace?: number }
  | { type: 'buySpell'; id: string; replace?: number }
  | Cast
  | { type: 'craft'; id: string; craft: Craft }
  | { type: 'raise'; pattern: Pattern }
  | { type: 'next' }
