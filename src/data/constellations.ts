import type { StarPalace } from './talents';

export const CONSTELLATIONS = [
  { id: 'ziwei', name: '紫微帝星', palaces: ['spirit', 'body'], affinity: 5, description: '提高六维属性，并随境界提升大招威力。' },
  { id: 'pojun', name: '破军杀星', palaces: ['sword', 'thunder'], affinity: 6, description: '每 8 秒自动落下一道破军巨剑砸伤敌人。' },
  { id: 'qisha', name: '七杀孤星', palaces: ['sword', 'body'], affinity: 6, description: '飞剑数量减半，但攻速与破甲大幅提升。' },
  { id: 'tanlang', name: '贪狼星', palaces: ['fortune', 'sword'], affinity: 5, description: '溢出暴击率转为吸血，战利品掉落翻倍。' },
  { id: 'tianji', name: '天机星', palaces: ['fortune', 'spirit'], affinity: 5, description: '黑市奇货出率更高，万宝仙坊叠加打折。' },
  { id: 'taiyin', name: '太阴星', palaces: ['cave', 'spirit'], affinity: 5, description: '每隔几秒冻结敌方弹幕，并缩短闪避冷却。' },
  { id: 'xuanwu', name: '玄武星', palaces: ['body', 'cave'], affinity: 6, description: '每隔几秒自动加护盾，带盾挨打会反伤敌人。' },
  { id: 'qinglong', name: '青龙星', palaces: ['cave', 'alchemy'], affinity: 5, description: '加快灵田生长，暴击时还能触发连环天雷。' },
  { id: 'zhuque', name: '朱雀星', palaces: ['alchemy', 'thunder'], affinity: 5, description: '强化异火效果，飞剑命中附带持续灼烧。' },
  { id: 'baihu', name: '白虎星', palaces: ['sword', 'fortune'], affinity: 6, description: '首击爆发斩杀，暴击额外附带破甲真伤。' },
  { id: 'tianfu', name: '天府星', palaces: ['cave', 'body'], affinity: 5, description: '洞府每激活 1 个阵法，全流派伤害提高。' },
  { id: 'gouchen', name: '勾陈星', palaces: ['spirit', 'fortune'], affinity: 5, description: '提高分身、宗门与离线挂机的综合收益。' },
] as const satisfies readonly { id: string; name: string; palaces: readonly StarPalace[]; affinity: number; description: string }[];

export const constellationCodexId = (id: string) => 'codex_constellation_' + id;

export type ConstellationId = typeof CONSTELLATIONS[number]['id'];
export const CONSTELLATION_MAP = Object.fromEntries(CONSTELLATIONS.map((star) => [star.id, star])) as Record<ConstellationId, typeof CONSTELLATIONS[number]>;
export const CONSTELLATION_POINT_COST = 2;
