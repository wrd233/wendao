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
  { id: 'narrow', name: '一席留白', text: '每手最多出4张牌，想打顺子需要无相罗盘。' },
  { id: 'mute', name: '封尾禁鸣', text: '第5件秘器失效，照妖铜镜也不能复制它。' },
  { id: 'tithe', name: '夜深价重', text: '首次出牌倍率×0.7。只剩1次时优先按倍率×2算。' },
  { id: 'first', name: '河神借面', text: '打出的第1张牌不加底分，镀层与印记仍能触发。' },
  { id: 'single', name: '独钓寒江', text: '只打1张时倍率×3，打满5张时倍率×0.7。' },
  { id: 'court', name: '尊者退席', text: '杰、凰、尊不加底分，仍能触发重复计分。' },
  { id: 'red', name: '丹火熄尽', text: '赤丹不加底分。有青阵参与计分时倍率×1.5。' },
  { id: 'steel', name: '沉铁入江', text: '留手的玄铁牌失效，灵石牌过关仍能赚银两。' },
  { id: 'variety', name: '异色生财', text: '只打1种花色时倍率减半，打齐4色时倍率×3。' },
  { id: 'redseal', name: '印泥未干', text: '血契红印不再多响，弃掉紫印牌仍能获得法宝。' },
  { id: 'odd', name: '逢双失色', text: '偶数牌不加底分，计分牌全是奇数时倍率×2。' },
  { id: 'empty', name: '散尽千金', text: '存银达到15两时倍率减半，不足5两时倍率×2。' },
]

// Keep the first twelve in the historical shuffle. Only V3 samples beyond them.
export const v3Rules: Rule[] = [...rules,
  { id: 'tax', name: '过路钱', text: '每次出牌扣掉1两，不够时只扣到0两。' },
  { id: 'shrink', name: '越换越少', text: '每弃牌1次，本市手牌上限减1，最低留2张。' },
  { id: 'unique', name: '不收旧货', text: '本市打过的牌型不能再次出牌，换种牌型再打。' },
  { id: 'veil', name: '黑布遮眼', text: '本市最先摸到的2张牌背面朝上，打出后才揭晓。' },
  { id: 'even', name: '成双入场', text: '只打1、3或5张牌时，这一手的倍率减半。' },
  { id: 'poor', name: '免息令', text: '本市过关不发存银利息，底银与余锤奖励照发。' },
  { id: 'late', name: '赶集', text: '本市减少1次出牌机会，至少保留1次。' },
  { id: 'lock', name: '封宝令', text: '本市无法使用法宝，过关进商铺后恢复。' },
  { id: 'giant', name: '紫金鬼王', text: '本市目标分再乘3倍，尽量打出高倍率组合。' },
  { id: 'silence', name: '封神鬼王', text: '每次出牌随机禁用1件秘器，下一次重新抽。' },
  { id: 'devour', name: '吞银鬼王', text: '进市扣掉一半存银，每扣1两，本市倍率加1。' },
  { id: 'fate', name: '逆命鬼王', text: '每手随机翻转1张牌，必须打出，不能弃掉或销毁。' },
]

export const anteBases = [300, 800, 2000, 5000, 11000, 22000, 40000, 70000, 180000, 650000, 2600000, 12000000, 65000000]
export function anteBase(ante: number) {
  if (ante <= anteBases.length) return anteBases[ante - 1]
  const n = ante - anteBases.length
  return Math.min(1e300, Math.round(65000000 * 6 ** n * 1.09 ** (n * (n - 1) / 2)))
}
