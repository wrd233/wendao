import { BATTLE_RECIPES, fireGradePills } from './alchemyDepth';
import type { FireMode, PillConfig, RecipeSignature } from '../types/game';

export const FIRE_MODES: Record<FireMode, { seconds: number; risk: number; peak: number; extraYield: number }> = {
  gentle: { seconds: 7.2, risk: 0, peak: 78, extraYield: .08 },
  fierce: { seconds: 5.8, risk: .22, peak: 93, extraYield: .55 },
  demonic: { seconds: 5.5, risk: .55, peak: 100, extraYield: .28 },
};

const BASE_PILLS: PillConfig[] = [
  {
    id: 'qi_gathering_pill',
    name: '聚气丹',
    description: '服下增加灵气（随境界放大），带少量丹毒。自动炼出的普通丹适合合成上品或转化增益；手压上品给大量破境灵气。',
    ingredients: { green_spirit_grass: 2 },
    spiritCostToSuppress: 20,
    baseSuccessRate: 0.85,
    baseToxicity: 12,
    effects: { qiGain: 1800 },
  },
  {
    id: 'spirit_focus_pill',
    name: '清毒凝神丹',
    description: '回复 45 神识并清除 45 点丹毒，正派突破必备。',
    ingredients: { green_spirit_grass: 2, crimson_ginseng: 1 },
    spiritCostToSuppress: 35,
    baseSuccessRate: 0.78,
    baseToxicity: 0,
    effects: { spiritGain: 45, toxicityDelta: -45 },
  },
  {
    id: 'toxic_fiend_pill',
    name: '万毒丹',
    description: '【毒修专用】服下直接 +90 丹毒并给少量灵气，配合《化毒真经》大幅提高毒伤。',
    ingredients: { corrosive_vine: 2 },
    spiritCostToSuppress: 25,
    baseSuccessRate: 0.8,
    baseToxicity: 90,
    effects: { qiGain: 1600, toxicityDelta: 90 },
  },
  {
    id: 'star_breakthrough_pill',
    name: '星莲破境丹',
    description: '用星辰灵莲炼成，按当前境界给大量灵气并回 120 神识；手压上品更强。',
    ingredients: { ancient_star_lotus: 1, crimson_ginseng: 1 },
    spiritCostToSuppress: 60,
    baseSuccessRate: 0.7,
    baseToxicity: 18,
    effects: { qiGain: 26000, spiritGain: 120 },
  },
  {
    id: 'waste_pill',
    name: '焦黑废丹',
    description: '普通炸炉产物。服下 +45 丹毒，毒修可配合《化毒真经》转为高额毒伤。',
    ingredients: {},
    spiritCostToSuppress: 0,
    baseSuccessRate: 1,
    baseToxicity: 45,
    effects: { qiGain: 30, toxicityDelta: 45 },
    isWaste: true,
  },
  {
    id: 'refined_waste_pill', name: '剧毒废丹',
    description: '丹台被水克制或用魔火猛炼炸炉所得。服下 +80 丹毒。',
    ingredients: {}, spiritCostToSuppress: 0, baseSuccessRate: 1, baseToxicity: 80,
    effects: { qiGain: 50, toxicityDelta: 80 }, isWaste: true,
  },
  {
    id: 'frost_thunder_pill', name: '冰雷清毒丹',
    description: '回复 140 神识，并清除 95 点丹毒。',
    ingredients: { frost_pollen: 1, thunder_fungus: 1 },
    spiritCostToSuppress: 46, baseSuccessRate: .76, baseToxicity: 0,
    effects: { spiritGain: 140, toxicityDelta: -95 },
  },
  {
    id: 'hidden_venom_pill', name: '烈毒煞丹', description: '双毒合炼，服下直接 +165 丹毒。',
    ingredients: { corrosive_vine: 1, scorpion_grass: 1 }, spiritCostToSuppress: 32,
    baseSuccessRate: .84, baseToxicity: 165, effects: { toxicityDelta: 165 },
    hidden: { codexId: 'codex_recipe_venom', hint: '把「剧毒青藤」和「毒蝎草」一起放进炉里试炼。' },
  },
  {
    id: 'hidden_reverie_pill', name: '大凝神仙丹', description: '回复 380 神识，并清除 135 点丹毒。',
    ingredients: { ancient_star_lotus: 1, jade_dew_orchid: 1 }, spiritCostToSuppress: 58,
    baseSuccessRate: .82, baseToxicity: 0, effects: { spiritGain: 380, toxicityDelta: -135 },
    hidden: { codexId: 'codex_recipe_reverie', hint: '用「星辰灵莲」配变异出的「凝露玉兰」试炼。' },
  },
  {
    id: 'hidden_frost_breath', name: '冰霜清毒丹', description: '回复 115 神识、清 72 丹毒，出炉还附送 1 份冰霜花粉。',
    ingredients: { snowbell: 1, green_spirit_grass: 1 }, spiritCostToSuppress: 31,
    baseSuccessRate: .92, baseToxicity: 0, effects: { spiritGain: 115, toxicityDelta: -72 },
    hidden: { codexId: 'codex_recipe_frost_breath', hint: '用「青灵草」搭配「冰霜铃花」试炼。', byproductHerbId: 'frost_pollen' },
  },
  {
    id: 'hidden_crimson_light', name: '赤雷聚气丹', description: '回复 230 神识，并按当前境界给大量灵气。',
    ingredients: { crimson_ginseng: 1, thunder_fungus: 1 }, spiritCostToSuppress: 42,
    baseSuccessRate: .83, baseToxicity: 34, effects: { qiGain: 42000, spiritGain: 230 },
    hidden: { codexId: 'codex_recipe_crimson_light', hint: '用「赤血参」搭配「雷火灵芝」试炼。' },
  },
  {
    id: 'hidden_void_bloom', name: '仙芝聚气丹', description: '回复 320 神识并按当前境界给巨量灵气，增加 42 丹毒。',
    ingredients: { star_purple_lingzhi: 1, nether_lotus: 1 }, spiritCostToSuppress: 62,
    baseSuccessRate: .78, baseToxicity: 42, effects: { qiGain: 100000, spiritGain: 320 },
    hidden: { codexId: 'codex_recipe_void_bloom', hint: '用「紫星仙芝」搭配「幽冥毒莲」试炼。' },
  },
];

const recipes = [...BASE_PILLS, ...BATTLE_RECIPES];
// Names are player data, not item keys. Each note has a bounded set of
// separate bottles, so a new inscription cannot change medicine already owned.
export const RECIPE_NOTES = {
  warm: { title: '加神识', effect: '多加 18 神识', fire: 'fierce', preset: '加神识方' },
  clear: { title: '减丹毒', effect: '少增 8 丹毒', fire: 'gentle', preset: '减丹毒方' },
} as const;

function inscribedPills(source: PillConfig): PillConfig[] {
  if (source.isWaste || source.battleOnly) return [];
  return (Object.keys(RECIPE_NOTES) as RecipeSignature['note'][]).flatMap(note => {
    const { title, effect } = RECIPE_NOTES[note];
    const pill: PillConfig = {
      ...source, id: `${source.id}_${note}`, name: `${title}·${source.name}`,
      description: `独门改方 · 服后较原方${effect}（基础值）。`,
      hidden: undefined, ingredients: {}, basePillId: source.id,
      baseToxicity: note === 'clear' ? Math.max(0, source.baseToxicity - 8) : source.baseToxicity,
      effects: { ...source.effects, ...(note === 'clear'
        ? source.effects.toxicityDelta === undefined ? {} : { toxicityDelta: source.effects.toxicityDelta - 8 }
        : { spiritGain: (source.effects.spiritGain ?? 0) + 18 }) },
    };
    return [pill, ...fireGradePills(pill).map(graded => ({ ...graded, basePillId: source.id }))];
  });
}

export const PILLS = [...recipes, ...recipes.flatMap(fireGradePills), ...recipes.flatMap(inscribedPills)];
export const CRAFTABLE_PILLS = recipes.filter((p) => !p.isWaste);
export const HIDDEN_PILLS = CRAFTABLE_PILLS.filter((pill) => pill.hidden);
export const PILL_MAP: Record<string, PillConfig> = Object.fromEntries(PILLS.map((p) => [p.id, p]));

export const BATTLE_PILL_CONDENSATION: Partial<Record<string, string>> = {
  qi_gathering_pill: 'battle_wind',
  spirit_focus_pill: 'battle_focus',
  toxic_fiend_pill: 'battle_fury',
  star_breakthrough_pill: 'battle_life',
};
