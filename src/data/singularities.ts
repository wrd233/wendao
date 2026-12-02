import type { LifeDoctrine, SingularityId, SystemId } from '../types/game';
import type { StarPalace } from './talents';

export const SINGULARITIES = {
  cave_world: { system: 'cave', systemName: '五方洞府', doctrine: 'formation', name: '洞天化界 · 自生灵海', multiplier: 4.2,
    effect: '相生叠乘，灵海滋养六维并反哺全系伤害。灵田额外催生变异灵草。' },
  alchemy_sage: { system: 'alchemy', systemName: '控火丹房', doctrine: 'alchemy', name: '丹道通神 · 万药成圣', multiplier: 3.5,
    effect: '增强丹效，双战备丹无耗常驻，丹毒反转为毒伤与丹盾。' },
  gear_soul: { system: 'gear', systemName: '藏剑阁', doctrine: 'sword', name: '剑魂通灵 · 人剑合一', multiplier: 4,
    effect: '闲置同系法宝供给剑意，飞剑强化破定并斩杀残血敌人。' },
  meridian_innate: { system: 'meridian', systemName: '经脉气海', doctrine: 'body', name: '先天道体 · 四脉同流', multiplier: 3.8,
    effect: '同时运转四条大周天，灵气生息，六维与护体气血跃升。' },
  talent_sovereign: { system: 'talents', systemName: '问道星盘', doctrine: 'star', name: '帝星临世 · 独断万古', multiplier: 4.8,
    effect: '专精星宫星印收益升华，星宿触发提速，战技伤害与破定增强。' },
  sect_court: { system: 'sect', systemName: '开宗立派', doctrine: 'sect', name: '无上仙庭 · 九州朝拜', multiplier: 4.5,
    effect: '六位护法长老轮番助战，提高香火合击、宗门产出与闭关道韵。' },
  market_tycoon: { system: 'market', systemName: '万宝仙坊', doctrine: 'merchant', name: '财通天地 · 万宝化道', multiplier: 3.6,
    effect: '灵石化为金雨真伤，黑市奇货常驻半价，战利品与寻仙令增多。' },
} as const satisfies Record<SingularityId, { system: SystemId; systemName: string; doctrine: LifeDoctrine; name: string; multiplier: number; effect: string }>;

export const LIFE_DOCTRINES = {
  free: '无拘散修', polymath: '万象通才',
  sword: '剑道', alchemy: '丹道', formation: '阵道', body: '苦修', star: '星道', sect: '宗道', merchant: '商道',
} as const satisfies Record<LifeDoctrine, string>;

export function doctrineSummary(doctrine: LifeDoctrine): string {
  if (doctrine === 'free') return '不立偏途，诸系均衡历练，全凭先天命格与临阵机变破局。';
  if (doctrine === 'polymath') return '诸系常规加算 +45%，极境印上限 +1 席，装满 2 枚及以上触发万象共鸣 ×1.28。';
  const target = (Object.values(SINGULARITIES) as Array<(typeof SINGULARITIES)[SingularityId]>).find((s) => s.doctrine === doctrine);
  return `${target?.systemName ?? '本系'}极境门槛 −25%，深挖耗材 −20%，本系极境独立乘区 ×1.35。`;
}

export const SINGULARITY_SEAT_LABELS = ['主印', '次印', '三印', '四印', '五印'] as const;

export const SINGULARITY_WEIGHTS = [1, .65, .45, .3, .3] as const;
export const MARKET_TURNOVER_GOAL = 120_000;
export const MORTAL_TEMPER_GOAL = 210_000;

export const PALACE_CONSTELLATIONS = {
  sword: 'pojun', alchemy: 'zhuque', cave: 'tianfu', fortune: 'tianji', spirit: 'gouchen', body: 'xuanwu', thunder: 'qinglong',
} as const satisfies Record<StarPalace, string>;

export const singularityActive = (state: { activeSingularities: readonly SingularityId[] }, id: SingularityId) =>
  state.activeSingularities.includes(id);

export const doctrineCost = (state: { lifeDoctrine: LifeDoctrine }, id: SingularityId) =>
  state.lifeDoctrine === SINGULARITIES[id].doctrine ? .8 : 1;


export const marketTokenMultiplier = (state: { activeSingularities: readonly SingularityId[] }) =>
  singularityActive(state, 'market_tycoon') ? 3 : 1;
