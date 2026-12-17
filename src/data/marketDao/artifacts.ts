import type { Relic, School } from '../../engine/marketDao/pokerTypes.ts'
import { treasureName } from './legacyTreasures.ts'

// Rules use stable IDs; the art (and hence its old inscription) follows the
// object, not its position in a shop, a player's seats, or the route list.
function relic(
  school: School, id: string, art: string, text: string,
  rarity: Relic['rarity'] = 1, name = treasureName(art), legendary = false,
): Relic {
  return { id, name, art, school, text, price: rarity * 2 + 1, rarity, ...(legendary ? { legendary } : {}) }
}

export const relics: Relic[] = [
  relic('同花改色', 'twin', 'jade-1', '赤丹与鎏剑同色，青阵与幽符同色。', 2),
  relic('同花改色', 'triple', 'jade-7', '同花、同花顺或同花葫芦，眼力×3。', 2),
  relic('同花改色', 'dew', 'odd-1', '每张计分的万象牌，眼力×2。'),
  relic('同花改色', 'lotus', 'porcelain-6', '五张本色相同，眼力×3.5。万象仍看本色。', 3),
  relic('同花改色', 'crack', 'porcelain-3', '恰用两种本色凑成同花、同花顺或同花葫芦，眼力×4。', 2),
  relic('同花改色', 'sunset', 'porcelain-5', '每张计分的赤丹，眼力×1.4。'),

  relic('顺子跳空', 'compass', 'ring', '四张便可成顺子、同花或同花顺。', 3, '无相罗盘'),
  relic('顺子跳空', 'dice', 'odd-6', '相邻点数可跳过一点。二、四、六、八、十也成顺。', 2),
  relic('顺子跳空', 'crane', 'bronze-6', '顺子或同花顺里有太初，眼力×5。', 2),
  relic('顺子跳空', 'horizon', 'jade-5', '四张成顺子或同花顺，眼力×4。'),
  relic('顺子跳空', 'amber', 'jade-8', '每张计分的双数牌，眼力×1.4。'),
  relic('顺子跳空', 'wind', 'odd-4', '顺子或同花顺首尾相差至少六点，眼力×5。', 3),

  relic('尊阶复判', 'bird', 'porcelain-4', '杰、凰、尊计分各再响一次，留在手里则每张眼力×1.4。', 2),
  relic('尊阶复判', 'phoenix', 'jade-3', '头一张计分灵牌额外响两次。', 2),
  relic('尊阶复判', 'mirror', 'bronze-1', '照出紧邻右席的神效，养成也一并照出。两镜互照则无效。', 3, '照妖铜镜'),
  relic('尊阶复判', 'shell', 'last', '借来最左一席的神效，连同养成。绕回自身则无效。', 3),
  relic('尊阶复判', 'axe', 'bronze-8', '每张十三点的尊牌计分时额外响两次。'),
  relic('尊阶复判', 'dragon', 'porcelain-7', '杰、凰、尊齐参与计分，眼力×6。', 2),

  relic('吞噬精简', 'moon', 'jade-4', '每更首槌吞掉最右未出牌，永久添双倍点数的货底与两点眼力。照镜共吞一张。', 2),
  relic('吞噬精简', 'wine', 'bronze-2', '每次弃牌换货，永久添两点眼力。'),
  relic('吞噬精简', 'soil', 'odd-3', '暗摊熔毁或化骨散每毁一张，眼力倍数永久添0.35。吞月、碎金不算。', 2),
  relic('吞噬精简', 'bone', 'odd-7', '牌库剩四十三张或更少，眼力×3。', 3),
  relic('吞噬精简', 'kiln', 'bronze-3', '只打一张且点数不超五，眼力×5。'),
  relic('吞噬精简', 'grain', 'porcelain-2', '牌库比五十二张每少一张，货底添十五。'),

  relic('玄铁留手', 'bank', 'bank', '每存五两，眼力倍数添零点二。过关每剩一槌多生二两。', 2),
  relic('玄铁留手', 'snow', 'jade-6', '每张留手的玄铁牌，眼力再×1.7。', 2),
  relic('玄铁留手', 'pearl', 'odd-2', '落槌后手里还留至少五张，眼力×3。', 2),
  relic('玄铁留手', 'pillow', 'porcelain-8', '留手牌里有两张同点，眼力×2.5。'),
  relic('玄铁留手', 'bowl', 'porcelain-1', '每张留手的灵石牌，眼力×2。'),
  relic('玄铁留手', 'incense', 'odd-8', '手里留下三张或更多同色牌，眼力×3。', 2),

  relic('血契豪赌', 'black', 'black', '打出的牌全都计分，散牌也逐张鸣响。', 2, '鬼市黑灯'),
  relic('血契豪赌', 'thunder', 'bronze-4', '每打出一张带镀层或印记的牌，眼力×1.4。', 2),
  relic('血契豪赌', 'brush', 'odd-5', '每打出一张血契红印牌，眼力×2。'),
  relic('血契豪赌', 'chime', 'bronze-5', '今夜开过两只或更多血契暗匣，眼力×4。', 2),
  relic('血契豪赌', 'hook', 'bronze-7', '今夜沾过煞印，眼力×4。', 3),
  relic('血契豪赌', 'fish', 'jade-2', '只打两张且成对子，眼力×4。'),

  // Keep the guest tokens' IDs: discoveries and oath rewards survive the crossing.
  relic('同花改色', 'scroll', 'scroll', '计分牌的本色凑齐四色，眼力×6。', 3, undefined, true),
  relic('尊阶复判', 'host', 'host', '秘器坐满五席，眼力×3。', 3, undefined, true),
  relic('吞噬精简', 'lantern', 'lantern', '至少两张计分牌，张张有镀层，眼力×5。', 3, undefined, true),
  relic('血契豪赌', 'tide', 'tide', '本更仅剩最后一槌时，眼力×5。', 3, undefined, true),
]
