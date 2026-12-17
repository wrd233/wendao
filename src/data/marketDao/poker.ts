import type { Card, Craft, Difficulty, Order, Pattern, Rule, School, Suit } from '../../engine/marketDao/pokerTypes.ts'

export const suits: Suit[] = ['赤丹', '鎏剑', '青阵', '幽符']
export const schools: School[] = ['同花改色', '顺子跳空', '尊阶复判', '吞噬精简', '玄铁留手', '血契豪赌']
export const cuts: Partial<Record<number, string>> = { 1: '太初', 11: '杰', 12: '凰', 13: '尊' }

export const cards: Card[] = suits.flatMap((suit, i) =>
  Array.from({ length: 13 }, (_, j) => ({ id: String(13 * i + j + 1), suit, rank: j + 1 })))

export function cardValue(card: Card) {
  return (card.rank === 1 ? 14 : card.rank) + (card.finish === '包浆' ? 50 : 0)
}

/** Equal faces can coexist after alchemy: stable order is deliberately the draw order. */
export function sortCards(cards: readonly Card[], by: Order) {
  return [...cards].sort((a, b) => {
    const face = a.rank - b.rank
    const suit = suits.indexOf(a.suit) - suits.indexOf(b.suit)
    return by === 'rank' ? face || suit : suit || face
  })
}

export const baseValues: Record<Pattern, [number, number]> = {
  散牌: [10, 1], 对子: [20, 2], 两对: [35, 3], 三条: [50, 4], 顺子: [75, 5], 同花: [85, 5],
  葫芦: [110, 7], 四条: [145, 9], 同花顺: [200, 12], 五条: [250, 16], 同花葫芦: [300, 20],
}
export const patterns = Object.keys(baseValues) as Pattern[]
export const targets: Record<Difficulty, number[]> = {
  1: [640, 2100, 6600, 18000, 52000],
  2: [960, 3300, 10500, 32000, 88000],
  3: [1350, 5000, 18500, 60000, 166000],
}
export const price: Record<Craft, number> = {
  包浆: 2, 点翠: 4, 鎏金: 3, 玄铁: 4, 灵石: 2, 万象: 3, 血契红印: 4, 青灯紫印: 2, 熔毁去杂: 1,
}
export const crafts = Object.keys(price) as Craft[]
export const raiseCost = 3
export const payout = 8
export const start = 4
export const rules: Rule[] = [
  { id: 'narrow', name: '一席留白', text: '只许摆四张，四条也能压场。' },
  { id: 'mute', name: '封尾禁鸣', text: '第五席秘器不响，照妖铜镜也照不出。' },
  { id: 'tithe', name: '夜深价重', text: '头槌眼力只计七成，末槌眼力翻倍。' },
  { id: 'first', name: '河神借面', text: '打头灵牌不计货底，镀层与印记照常。' },
  { id: 'single', name: '独钓寒江', text: '只摆一张眼力翻三倍，摆满五张只计七成。' },
  { id: 'court', name: '尊者退席', text: '杰、凰、尊不添货底，仍能连响。' },
  { id: 'red', name: '丹火熄尽', text: '赤丹不添货底。计分灵牌中有青阵，眼力乘一点五。' },
  { id: 'steel', name: '沉铁入江', text: '留手玄铁不再生光，灵石仍可生银。' },
  { id: 'variety', name: '异色生财', text: '只摆一色眼力减半，摆齐四色眼力翻三倍。' },
  { id: 'redseal', name: '印泥未干', text: '血契红印不再连响，青灯紫印仍可生宝。' },
  { id: 'odd', name: '逢双失色', text: '偶数牌不计货底，计分牌皆奇数则眼力翻倍。' },
  { id: 'empty', name: '散尽千金', text: '存银满十五两眼力减半，不足五两眼力翻倍。' },
]
