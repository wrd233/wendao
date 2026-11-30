import type { FireMode } from '../types/game';
import type { PillConfig } from '../types/game';

export const FIRE_MODES: Record<FireMode, { seconds: number; risk: number; peak: number; extraYield: number }> = {
  gentle: { seconds: 7.2, risk: 0, peak: 78, extraYield: .08 },
  fierce: { seconds: 5.8, risk: .22, peak: 93, extraYield: .55 },
  demonic: { seconds: 5.5, risk: .55, peak: 100, extraYield: .28 },
};

export const PILLS: PillConfig[] = [
  {
    id: 'qi_gathering_pill',
    name: '聚气丹',
    description: '吞服立刻增长大量灵气，略微积攒丹毒。',
    ingredients: { green_spirit_grass: 2 },
    spiritCostToSuppress: 20,
    baseSuccessRate: 0.85,
    baseToxicity: 12,
    effects: { qiGain: 2400 },
  },
  {
    id: 'spirit_focus_pill',
    name: '凝神清心丹',
    description: '增长神识并洗去 45 点丹毒，正统修仙突破良药。',
    ingredients: { green_spirit_grass: 2, crimson_ginseng: 1 },
    spiritCostToSuppress: 35,
    baseSuccessRate: 0.78,
    baseToxicity: 0,
    effects: { spiritGain: 45, toxicityDelta: -45 },
  },
  {
    id: 'toxic_fiend_pill',
    name: '万毒煞元丹',
    description: '【邪修黑科技】吞服瞬间暴涨 +90 丹毒并附带可观灵气，供化毒真经引爆伤害！',
    ingredients: { corrosive_vine: 2 },
    spiritCostToSuppress: 25,
    baseSuccessRate: 0.8,
    baseToxicity: 90,
    effects: { qiGain: 1600, toxicityDelta: 90 },
  },
  {
    id: 'star_breakthrough_pill',
    name: '太虚破境丹',
    description: '用过夜太古星辰莲炼成，巨幅增长修为与神识！',
    ingredients: { ancient_star_lotus: 1, crimson_ginseng: 1 },
    spiritCostToSuppress: 60,
    baseSuccessRate: 0.7,
    baseToxicity: 18,
    effects: { qiGain: 26000, spiritGain: 120 },
  },
  {
    id: 'waste_pill',
    name: '焦黑废丹',
    description: '一般炸炉余烬。吞服增加 45 点丹毒，可用化毒真经逆转为毒伤。',
    ingredients: {},
    spiritCostToSuppress: 0,
    baseSuccessRate: 1,
    baseToxicity: 45,
    effects: { qiGain: 30, toxicityDelta: 45 },
    isWaste: true,
  },
  {
    id: 'refined_waste_pill', name: '淬煞废丹',
    description: '丹台被水克时炸炉所得，或用魔火猛炼所得。吞服增加 80 点丹毒。',
    ingredients: {}, spiritCostToSuppress: 0, baseSuccessRate: 1, baseToxicity: 80,
    effects: { qiGain: 50, toxicityDelta: 80 }, isWaste: true,
  },
  {
    id: 'frost_thunder_pill', name: '霜雷归元丹',
    description: '以月霜花粉抚平雷纹赤芝的火毒，回复 140 神识并清去 95 丹毒。',
    ingredients: { frost_pollen: 1, thunder_fungus: 1 },
    spiritCostToSuppress: 46, baseSuccessRate: .76, baseToxicity: 0,
    effects: { spiritGain: 140, toxicityDelta: -95 },
  },
];

export const CRAFTABLE_PILLS = PILLS.filter((p) => !p.isWaste);
export const PILL_MAP: Record<string, PillConfig> = Object.fromEntries(PILLS.map((p) => [p.id, p]));
