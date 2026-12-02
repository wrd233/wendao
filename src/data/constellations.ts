import type { StarPalace } from './talents';

export const CONSTELLATIONS = [
  { id: 'ziwei', name: '紫微帝星', palaces: ['spirit', 'body'], affinity: 5, description: '提高六维及随境界成长的神通威力。' },
  { id: 'pojun', name: '破军杀星', palaces: ['sword', 'thunder'], affinity: 6, description: '每八息落下破军巨剑。' },
  { id: 'qisha', name: '七杀孤星', palaces: ['sword', 'body'], affinity: 6, description: '飞剑减半，攻速与贯甲提升。' },
  { id: 'tanlang', name: '贪狼星', palaces: ['fortune', 'sword'], affinity: 5, description: '溢出暴击化为吸血，掉落加倍。' },
  { id: 'tianji', name: '天机星', palaces: ['fortune', 'spirit'], affinity: 5, description: '提高黑市奇货率，叠加仙坊折扣。' },
  { id: 'taiyin', name: '太阴星', palaces: ['cave', 'spirit'], affinity: 5, description: '周期冻结敌方弹幕，缩短闪避恢复。' },
  { id: 'xuanwu', name: '玄武星', palaces: ['body', 'cave'], affinity: 6, description: '周期结盾，护盾受击时反伤。' },
  { id: 'qinglong', name: '青龙星', palaces: ['cave', 'alchemy'], affinity: 5, description: '催熟灵田，暴击可引连环青雷。' },
  { id: 'zhuque', name: '朱雀星', palaces: ['alchemy', 'thunder'], affinity: 5, description: '强化异火，剑击附加灼烧。' },
  { id: 'baihu', name: '白虎星', palaces: ['sword', 'fortune'], affinity: 6, description: '首击斩首，暴击附加破甲真伤。' },
  { id: 'tianfu', name: '天府星', palaces: ['cave', 'body'], affinity: 5, description: '每座运转中的洞府阵法提高全系伤害。' },
  { id: 'gouchen', name: '勾陈星', palaces: ['spirit', 'fortune'], affinity: 5, description: '提高分身、宗门与闭关收益。' },
] as const satisfies readonly { id: string; name: string; palaces: readonly StarPalace[]; affinity: number; description: string }[];

export const constellationCodexId = (id: string) => 'codex_constellation_' + id;

export type ConstellationId = typeof CONSTELLATIONS[number]['id'];
export const CONSTELLATION_MAP = Object.fromEntries(CONSTELLATIONS.map((star) => [star.id, star])) as Record<ConstellationId, typeof CONSTELLATIONS[number]>;
export const CONSTELLATION_POINT_COST = 2;
