import type { LifeDoctrine, SingularityId, SystemId } from '../types/game';
import type { StarPalace } from './talents';

export const SINGULARITIES = {
  cave_world: { system: 'cave', systemName: '五方洞府', doctrine: 'formation', name: '洞天化界 · 阵道主印', multiplier: 4.2,
    effect: '洞府相生叠乘并把产量换算成全系攻击与六维；附身入塔落阵柱拉杀线，高阶放大招召半屏剑雨滞敌。' },
  alchemy_sage: { system: 'alchemy', systemName: '控火丹房', doctrine: 'alchemy', name: '万药成圣 · 丹道主印', multiplier: 3.5,
    effect: '丹效大幅抬升、双战备丹零消耗常驻，丹毒转毒伤与最高 50% 血量护盾；附身入塔引爆九转丹雷劫。' },
  gear_soul: { system: 'gear', systemName: '藏剑阁', doctrine: 'sword', name: '人剑合一 · 剑道主印', multiplier: 4,
    effect: '闲置同系法宝叠剑伤，附身入塔激活残血斩杀、破定真伤回怒，高阶唤出万兵虚影齐射。' },
  meridian_innate: { system: 'meridian', systemName: '经脉气海', doctrine: 'body', name: '先天道体 · 脉道主印', multiplier: 3.8,
    effect: '四条大周天同时生效，血量上限大幅跃升；附身入塔自动换档攻防、挨打反震定力并震碎弹幕。' },
  talent_sovereign: { system: 'talents', systemName: '问道星盘', doctrine: 'star', name: '帝星临世 · 星道主印', multiplier: 4.8,
    effect: '专精星宫收益升华、星宿触发提速，附身入塔强化战技 Q 破定并在放大招时连轰三颗帝星。' },
  sect_court: { system: 'sect', systemName: '开宗立派', doctrine: 'sect', name: '九州立庭 · 宗道主印', multiplier: 4.5,
    effect: '宗门产出随阶位放大至 2.5 倍，附身入塔叠杀敌士气，高阶唤出历世祖庭长老轮番入场横扫。' },
  market_tycoon: { system: 'market', systemName: '万宝仙坊', doctrine: 'merchant', name: '万宝化道 · 商道主印', multiplier: 3.6,
    effect: '黑市奇货常驻半价、寻仙令收益翻三倍；附身入塔杀怪爆钱叠伤、周期砸无视护甲金雨真伤。' },
} as const satisfies Record<SingularityId, { system: SystemId; systemName: string; doctrine: LifeDoctrine; name: string; multiplier: number; effect: string }>;

export const LIFE_DOCTRINES = {
  free: '无拘散修', polymath: '万象通才',
  sword: '剑道专精', alchemy: '丹道专精', formation: '阵道专精', body: '脉道专精', star: '星道专精', sect: '宗道专精', merchant: '商道专精',
} as const satisfies Record<LifeDoctrine, string>;

export function doctrineSummary(doctrine: LifeDoctrine): string {
  if (doctrine === 'free') return '不绑死单一流派，所有大道均衡发展，随时按塔层需求切换爬塔附身。';
  if (doctrine === 'polymath') return '常规加算属性额外 +45%，副印可用席位 +1（上限 5 席），装满 2 枚极境印起额外 +0.15 副印池点数。';
  const target = (Object.values(SINGULARITIES) as Array<(typeof SINGULARITIES)[SingularityId]>).find((s) => s.doctrine === doctrine);
  return `${target?.systemName ?? '本系'}深养消耗 -20%，本道担任爬塔主印时乘区再 ×1.15，提前越境挑战门槛更低。`;
}

export const SINGULARITY_SEAT_LABELS = ['主印（爬塔附身）', '二号副印', '三号副印', '四号副印', '五号副印', '尊印'] as const;

export const SINGULARITY_WEIGHTS = [1, .65, .45, .30, .30, .20] as const;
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
