import type { PillConfig } from '../types/game';

export const SPIRIT_FIRES = {
  lotus: { name: '青莲灵火', short: '青莲', hue: '#4fd1c5', hint: '锁妖塔第 15 层', effect: '成丹必出上品，每颗返还 22 神识。' },
  nether: { name: '幽冥毒火', short: '幽冥', hue: '#a855f7', hint: '黑市奇货', effect: '废丹产量翻倍，吃炼出的剧毒废丹得双倍异煞。' },
  thunder: { name: '天雷真火', short: '天雷', hue: '#e5534b', hint: '击败天骄雷照衡', effect: '双丹概率 +35%。' },
  moon: { name: '寒冰灵火', short: '寒冰', hue: '#ebe4d5', hint: '分身游历 · 月渡寻种', effect: '普通丹方耗草减半（向上取整）。' },
  chaos: { name: '混沌仙火', short: '混沌', hue: '#e5b95c', hint: '黑市奇货', effect: '每炉 25% 概率触发丹劫，镇住直接出 2 颗仙品丹。' },
} as const;
export type SpiritFireId = keyof typeof SPIRIT_FIRES;

export const BATTLE_PILLS = {
  battle_fury: { name: '狂暴暴击丹', short: '狂暴', effect: '开战前 35 秒暴击伤害 +65%。', herb: 'crimson_ginseng' },
  battle_life: { name: '免死保命丹', short: '免死', effect: '抵挡一次致命伤，并回复 45% 血量。', herb: 'jade_dew_orchid' },
  battle_wind: { name: '疾风闪避丹', short: '疾风', effect: '擂台闪避冷却快 35%，爬塔移速更快。', herb: 'moon_spirit_rice' },
  battle_pierce: { name: '破甲穿防丹', short: '破甲', effect: '无视反伤金钟，打穿部分敌人护甲。', herb: 'thunder_fungus' },
  battle_focus: { name: '聚怒神通丹', short: '聚怒', effect: '开局直接满怒，立刻可放大招。', herb: 'ancient_star_lotus' },
} as const;

export const BATTLE_RECIPES: PillConfig[] = Object.entries(BATTLE_PILLS).map(([id, pill]) => ({
  id, name: pill.name, description: pill.effect, ingredients: { green_spirit_grass: 4, [pill.herb]: 2 },
  spiritCostToSuppress: 38, baseSuccessRate: .78, baseToxicity: 0, effects: {}, battleOnly: true,
}));

export const FLAME_GRADES = {
  fine: { name: '上品', factor: 1.2 },
  celestial: { name: '仙品', factor: 1.6 },
  nether: { name: '幽冥', factor: 2 },
} as const;

export function fireGradePills(recipe: PillConfig): PillConfig[] {
  const grades = recipe.id === 'refined_waste_pill' ? ['nether'] as const : recipe.isWaste ? [] : ['fine', 'celestial'] as const;
  return grades.map((grade) => ({
    ...recipe, id: `${recipe.id}_${grade}`, name: `${FLAME_GRADES[grade].name}·${recipe.name}`,
    basePillId: recipe.id, potency: FLAME_GRADES[grade].factor, hidden: undefined, ingredients: {},
  }));
}

export interface BattleMedicine { fury: number; revive: number; wind: number; pierce: number; focus: boolean; focusReserve?: number; aura?: boolean }
export const NO_MEDICINE: BattleMedicine = { fury: 0, revive: 0, wind: 0, pierce: 0, focus: false };
