import type { PillConfig } from '../types/game';

export const PILLS: PillConfig[] = [
  {
    id: 'qi_gathering_pill',
    name: '聚气丹',
    description: '吞服立刻增长大量灵气，略微积攒丹毒。',
    ingredients: { green_spirit_grass: 2 },
    spiritCostToSuppress: 20,
    baseSuccessRate: 0.85,
    baseToxicity: 12,
    effects: { qiGain: 420 },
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
    effects: { qiGain: 680, toxicityDelta: 90 },
  },
  {
    id: 'star_breakthrough_pill',
    name: '太虚破境丹',
    description: '用过夜太古星辰莲炼成，巨幅增长修为与神识！',
    ingredients: { ancient_star_lotus: 1, crimson_ginseng: 1 },
    spiritCostToSuppress: 60,
    baseSuccessRate: 0.7,
    baseToxicity: 18,
    effects: { qiGain: 6500, spiritGain: 120 },
  },
  {
    id: 'waste_pill',
    name: '焦黑废丹',
    description: '炸炉或水克火副产物。常人弃之如敝履，但邪修吞服可零成本狂叠 +45 丹毒！',
    ingredients: {},
    spiritCostToSuppress: 0,
    baseSuccessRate: 1,
    baseToxicity: 45,
    effects: { qiGain: 30, toxicityDelta: 45 },
    isWaste: true,
  },
];

export const CRAFTABLE_PILLS = PILLS.filter((p) => !p.isWaste);
export const PILL_MAP: Record<string, PillConfig> = Object.fromEntries(PILLS.map((p) => [p.id, p]));
