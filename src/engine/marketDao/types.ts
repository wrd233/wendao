/** Exchange values are local to one night. No realm resources enter this state. */
export type Kind = '玉器' | '青铜' | '古瓷' | '丹符' | '异宝'
export type Era = '前朝' | '上古' | '宗门' | '蛮荒'
export type Finish = '素坯' | '包浆古韵' | '点翠贴金' | '裂纹赝品' | '血契异珍'
export type Pattern = '孤品单鉴' | '成双成对' | '两两相映' | '同窑三绝' | '三才清供' | '四象同朝' | '五德镇堂' | '浑水摸鱼'
export type School = '玉瓷清供' | '浑水摸鱼' | '聚宝生息' | '孤品独绝' | '连环复判' | '血契豪赌'
export type Craft = '包浆做旧' | '点翠贴金' | '识伪化真' | '熔毁去杂'
export type Difficulty = 1 | 2 | 3

export interface Good { id: string; name: string; kind: Kind; era: Era; finish: Finish; value: number }
export interface Relic { id: string; name: string; school: School; text: string; price: number; rarity: 1 | 2 | 3; legendary?: boolean }
export interface Rule { id: string; name: string; text: string }
export interface Beat { kind: 'pattern' | 'good' | 'relic' | 'rule' | 'total'; index: number; label: string; base: number; eye: number }
export interface Score { pattern: Pattern; base: number; eye: number; total: number; beats: Beat[] }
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
  stock: Good[]
  hand: Good[]
  offers: Relic[]
  levels: Partial<Record<Pattern, number>>
  unlocked: string[]
  last?: Score
  note?: string
}
export type Action =
  | { type: 'hammer'; ids: string[] }
  | { type: 'swap'; ids: string[] }
  | { type: 'move'; from: number; to: number }
  | { type: 'box'; open: boolean; replace?: number }
  | { type: 'buy'; id: string; replace?: number }
  | { type: 'craft'; id: string; craft: Craft; era?: Era }
  | { type: 'raise'; pattern: Pattern }
  | { type: 'next' }
