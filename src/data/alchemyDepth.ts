import type { PillConfig } from '../types/game';

export const SPIRIT_FIRES = {
  lotus: { name: '青莲地心火', short: '青莲', hue: '#4fd1c5', hint: '锁妖塔第 15 层', effect: '成丹必出上品，每枚返还 22 神识。' },
  nether: { name: '幽冥毒火', short: '幽冥', hue: '#a855f7', hint: '黑市奇货', effect: '废丹翻倍，服其所炼的淬煞废丹可得双份异煞。' },
  thunder: { name: '紫霄雷火', short: '紫霄', hue: '#e5534b', hint: '击败天骄雷照衡', effect: '双丹机会提高 35 个百分点。' },
  moon: { name: '太阴寒焰', short: '太阴', hue: '#ebe4d5', hint: '分身游历 · 月渡寻种', effect: '普通炉方每味灵草减半，余数向上取整。' },
  chaos: { name: '混沌神火', short: '混沌', hue: '#e5b95c', hint: '黑市奇货', effect: '每炉有四分之一机会引动丹劫，出炉两枚仙品丹。' },
} as const;
export type SpiritFireId = keyof typeof SPIRIT_FIRES;

export const BATTLE_PILLS = {
  battle_fury: { name: '燃血狂暴丹', short: '燃血', effect: '开战 35 秒内暴击伤害提高 65%。', herb: 'crimson_ginseng' },
  battle_life: { name: '替死玉露丸', short: '替死', effect: '挡一次致命伤，回复 45% 气血。', herb: 'jade_dew_orchid' },
  battle_wind: { name: '凌波御风丹', short: '凌波', effect: '擂台闪避快 35%，登塔移步更轻快。', herb: 'moon_spirit_rice' },
  battle_pierce: { name: '破甲震岳丹', short: '震岳', effect: '无视金钟反伤，打穿部分妖甲。', herb: 'thunder_fungus' },
  battle_focus: { name: '凝神天元丹', short: '凝神', effect: '开局蓄满神通。', herb: 'ancient_star_lotus' },
} as const;
export type BattlePillId = keyof typeof BATTLE_PILLS;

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

export interface BattleMedicine { fury: number; revive: number; wind: number; pierce: number; focus: boolean }
export const NO_MEDICINE: BattleMedicine = { fury: 0, revive: 0, wind: 0, pierce: 0, focus: false };
