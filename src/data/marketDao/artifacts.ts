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
  relic('同花改色', 'twin', 'jade-1', '凑同花时，赤丹和鎏剑算同色，青阵和幽符算同色。', 2),
  relic('同花改色', 'triple', 'jade-7', '打出同花、同花顺或同花葫芦时，倍率×3。', 2),
  relic('同花改色', 'dew', 'odd-1', '每有1张万象牌参与计分，这一手倍率×2。'),
  relic('同花改色', 'lotus', 'porcelain-6', '打出5张同本色的牌，倍率×3.5。万象按原色算。', 3),
  relic('同花改色', 'crack', 'porcelain-3', '用2种本色凑成同花、同花顺或同花葫芦，倍率×4。', 2),
  relic('同花改色', 'sunset', 'porcelain-5', '每有1张赤丹参与计分，这一手倍率×1.4。'),

  relic('顺子跳空', 'compass', 'ring', '只用4张牌就能凑顺子、同花或同花顺。', 3, '无相罗盘'),
  relic('顺子跳空', 'dice', 'odd-6', '凑顺子时相邻牌可差2点，2、4、6、8、10也算顺子。', 2),
  relic('顺子跳空', 'crane', 'bronze-6', '用太初凑出顺子或同花顺时，倍率×5。', 2),
  relic('顺子跳空', 'horizon', 'jade-5', '用4张牌凑出顺子或同花顺时，倍率×4。'),
  relic('顺子跳空', 'amber', 'jade-8', '每有1张偶数牌参与计分，这一手倍率×1.4。'),
  relic('顺子跳空', 'wind', 'odd-4', '顺子或同花顺的两端相差至少6点时，倍率×5。', 3),

  relic('尊阶复判', 'bird', 'porcelain-4', '杰、凰、尊计分多响1次。留手时每张倍率×1.4。', 2),
  relic('尊阶复判', 'phoenix', 'jade-3', '每次出牌，第一张计分牌额外再响2次。', 2),
  relic('尊阶复判', 'mirror', 'bronze-1', '复制右边紧邻秘器的效果和成长，循环复制无效。', 3, '照妖铜镜'),
  relic('尊阶复判', 'shell', 'last', '复制最左边秘器的效果和成长，循环复制无效。', 3),
  relic('尊阶复判', 'axe', 'bronze-8', '每有1张13点的尊参与计分，就多响2次。'),
  relic('尊阶复判', 'dragon', 'porcelain-7', '杰、凰、尊同时参与计分，这一手倍率×6。', 2),

  relic('吞噬精简', 'moon', 'jade-4', '每市首次出牌吞掉最右留手牌，永久加双倍点数的底分和2倍率。', 2),
  relic('吞噬精简', 'wine', 'bronze-2', '每弃牌1次，本局这件秘器永久加2倍率。'),
  relic('吞噬精简', 'soil', 'odd-3', '用工艺或化骨散每删1张牌，倍率乘数永久增加0.35。', 2),
  relic('吞噬精简', 'bone', 'odd-7', '牌库只剩43张或更少时，每手倍率×3。', 3),
  relic('吞噬精简', 'kiln', 'bronze-3', '只出1张牌且点数不超过5时，倍率×5。'),
  relic('吞噬精简', 'grain', 'porcelain-2', '牌库比52张每少1张，每手多加15底分。'),

  relic('玄铁留手', 'bank', 'bank', '每存5两，倍率乘数加0.2。过关每剩1锤多得2两。', 2),
  relic('玄铁留手', 'snow', 'jade-6', '每留1张玄铁牌在手里，倍率额外×1.7。', 2),
  relic('玄铁留手', 'pearl', 'odd-2', '出牌后手里还留着至少5张牌，倍率×3。', 2),
  relic('玄铁留手', 'pillow', 'porcelain-8', '手里留下至少2张点数相同的牌，倍率×2.5。'),
  relic('玄铁留手', 'bowl', 'porcelain-1', '每留1张灵石牌在手里，这一手倍率×2。'),
  relic('玄铁留手', 'incense', 'odd-8', '手里留下至少3张同花色的牌，倍率×3。', 2),

  relic('血契豪赌', 'black', 'black', '打出的每张牌都计分，散牌也能全部触发。', 2, '鬼市黑灯'),
  relic('血契豪赌', 'thunder', 'bronze-4', '每打出1张带镀层或印记的牌，倍率×1.4。', 2),
  relic('血契豪赌', 'brush', 'odd-5', '每打出1张带血契红印的牌，倍率×2。'),
  relic('血契豪赌', 'chime', 'bronze-5', '本局开过至少2次血契暗匣，每手倍率×4。', 2),
  relic('血契豪赌', 'hook', 'bronze-7', '本局开启暗匣抽到过额外暗规，每手倍率×4。', 3),
  relic('血契豪赌', 'fish', 'jade-2', '只打出2张牌且凑成对子时，倍率×4。'),

  // Keep the guest tokens' IDs: discoveries and oath rewards survive the crossing.
  relic('同花改色', 'scroll', 'scroll', '计分牌的原始花色凑齐4种时，倍率×6。', 3, undefined, true),
  relic('尊阶复判', 'host', 'host', '场上刚好有5件秘器时，每手倍率×3。', 3, undefined, true),
  relic('吞噬精简', 'lantern', 'lantern', '至少2张牌计分且都带镀层时，倍率×5。', 3, undefined, true),
  relic('血契豪赌', 'tide', 'tide', '本市只剩最后1次出牌机会时，倍率×5。', 3, undefined, true),
]

// The original pool is replay data. The four guest relics also count as legends in V3.
export const commonGrowth = ['abacus', 'road', 'ledger', 'forge']
export const v3Relics: Relic[] = [...relics,
  relic('同花改色', 'rainbow', 'glaze', '凑同花时，所有花色都能互通。每种本色让倍率×1.3。', 3, '四海琉璃'),
  relic('同花改色', 'orchid', 'dew', '每打出1次同花类牌型，倍率乘数永久增加0.6。', 2, '叠香兰'),
  relic('同花改色', 'river', 'bridge', '每张计分的青阵或幽符牌，倍率×1.5。', 1, '双河印'),
  relic('同花改色', 'dye', 'pure', '打出同花类牌型时，每张计分牌额外加40底分。', 2, '染云盘'),
  relic('顺子跳空', 'stair', 'trim', '每次打出顺子或同花顺，倍率乘数永久增加1。', 2, '登天梯'),
  relic('顺子跳空', 'stride', 'left', '打出顺子或同花顺时，每张计分牌倍率×1.6。', 3, '踏星靴'),
  relic('顺子跳空', 'arc', 'bell', '打出顺子或同花顺时，每张计分牌多响1次。', 2, '连环铃'),
  relic('顺子跳空', 'low', 'bowl', '2至5点的牌参与计分时，每张多响2次。', 1, '童子钵'),
  relic('尊阶复判', 'empress', 'pearl', '每张计分的凰牌多响2次，每次再加6倍率。', 2, '凰珠'),
  relic('尊阶复判', 'courtier', 'crowd', '每张杰、凰、尊参与计分时，倍率×1.8。', 3, '万朝笏'),
  relic('尊阶复判', 'heir', 'stamp', '每有1张杰、凰、尊计分，倍率乘数永久增加0.2。', 2, '传国印'),
  relic('尊阶复判', 'ace', 'solitary', '太初计分时多响2次，每次额外加60底分。', 1, '太初石'),
  relic('吞噬精简', 'ash', 'scar', '本局每永久移除1张牌，倍率乘数增加0.5。', 3, '焚天灰'),
  relic('吞噬精简', 'hunger', 'debt', '牌库剩下30张或更少时，每手倍率×8。', 2, '饥兽牙'),
  relic('吞噬精简', 'seed', 'dew', '只出1张牌时，倍率乘数永久增加0.4。', 2, '独苗'),
  relic('吞噬精简', 'dust', 'trim', '每张2至5点的计分牌，每响1次加35底分。', 1, '沉砂'),
  relic('玄铁留手', 'magnet', 'vault', '每张留在手里的玄铁牌，额外加100底分。', 2, '磁山'),
  relic('玄铁留手', 'still', 'solitary', '本市还没弃过牌时，每次出牌倍率×4。', 2, '定心珠'),
  relic('玄铁留手', 'winter', 'glaze', '每留下1张玄铁牌，倍率乘数永久增加0.25。', 3, '积雪瓶'),
  relic('玄铁留手', 'reserve', 'lamp', '每留1张牌在手里，这一手的倍率×1.25。', 1, '守夜灯'),
  relic('血契豪赌', 'oath', 'oath', '每张参与计分的血契红印牌额外再响2次。', 2, '血盟书'),
  relic('血契豪赌', 'risk', 'debt', '本市只剩最后1次出牌机会时，倍率×6。', 2, '绝路钱'),
  relic('血契豪赌', 'scar', 'scar', '本局每开过1次血契暗匣，倍率乘数增加0.6。', 2, '鬼市契'),
  relic('血契豪赌', 'crystal', 'pact', '每张鎏金牌计分时，每响1次额外让倍率×1.5。', 3, '碎金盏'),
  relic('吞噬精简', 'abacus', 'cash', '本局每出1次牌，倍率乘数增加0.2。', 2, '百击算盘'),
  relic('顺子跳空', 'road', 'bridge', '本局每跳过1市，倍率乘数增加0.8。', 2, '过市桥'),
  relic('玄铁留手', 'ledger', 'abacus', '本局每花10两，倍率乘数增加0.5。', 2, '万利账'),
  relic('同花改色', 'forge', 'stamp', '本局每买1阶行会契券，倍率乘数增加1。', 2, '行会印'),
  relic('顺子跳空', 'tower', 'bell', '打出顺子或同花顺，倍率×8，所有计分牌再响1次。', 3, '镇妖钟', true),
  relic('玄铁留手', 'mountain', 'pearl', '手里每留1张玄铁牌，倍率额外×2.5。', 3, '洞天铁心', true),
  relic('尊阶复判', 'star', 'pure', '每张计分牌多响1次，每次额外加8倍率。', 3, '星海轮', true),
  relic('血契豪赌', 'abyss', 'pact', '每过1坊，倍率乘数永久增加1，进入九幽再翻倍。', 3, '九幽血玉', true),
]
