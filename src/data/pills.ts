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
    description: '温补灵气（随境界增益），略微积攒丹毒。自动成丹宜作「十丹合一」或「丹气反哺」之材；黄金窗口手压上品可得巨量破境灵气。',
    ingredients: { green_spirit_grass: 2 },
    spiritCostToSuppress: 20,
    baseSuccessRate: 0.85,
    baseToxicity: 12,
    effects: { qiGain: 1800 },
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
    description: '用过夜太古星辰莲炼成，按当前境界大幅增益灵气并回复 120 神识；手压上品更佳。',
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
  {
    id: 'hidden_venom_pill', name: '太玄毒煞丹', description: '聚两味烈毒入丹，吞服沁入 165 丹毒。',
    ingredients: { corrosive_vine: 1, scorpion_grass: 1 }, spiritCostToSuppress: 32,
    baseSuccessRate: .84, baseToxicity: 165, effects: { toxicityDelta: 165 },
    hidden: { codexId: 'codex_recipe_venom', hint: '藤有蚀骨毒，草生蝎尾根，两煞相聚。' },
  },
  {
    id: 'hidden_reverie_pill', name: '顿悟凝神仙丹', description: '长夜星辉入识海，补 380 神识、清 135 丹毒。',
    ingredients: { ancient_star_lotus: 1, jade_dew_orchid: 1 }, spiritCostToSuppress: 58,
    baseSuccessRate: .82, baseToxicity: 0, effects: { spiritGain: 380, toxicityDelta: -135 },
    hidden: { codexId: 'codex_recipe_reverie', hint: '星辰莲纳夜气，取一枝变异凝露兰相合。' },
  },
  {
    id: 'hidden_frost_breath', name: '霜华涤脉丹', description: '恢复 115 神识，清 72 丹毒，出炉时留下一撮月霜花粉。',
    ingredients: { snowbell: 1, green_spirit_grass: 1 }, spiritCostToSuppress: 31,
    baseSuccessRate: .92, baseToxicity: 0, effects: { spiritGain: 115, toxicityDelta: -72 },
    hidden: { codexId: 'codex_recipe_frost_breath', hint: '最常见的青灵草，遇冷铃可凝霜。', byproductHerbId: 'frost_pollen' },
  },
  {
    id: 'hidden_crimson_light', name: '赤雷归元丹', description: '炼雷火入体，回复 230 神识并按当前境界增益可观灵气。',
    ingredients: { crimson_ginseng: 1, thunder_fungus: 1 }, spiritCostToSuppress: 42,
    baseSuccessRate: .83, baseToxicity: 34, effects: { qiGain: 42000, spiritGain: 230 },
    hidden: { codexId: 'codex_recipe_crimson_light', hint: '赤参为引，雷纹作火，二阳同炉。' },
  },
  {
    id: 'hidden_void_bloom', name: '太虚养道丹', description: '回复 320 神识并按当前境界大幅增益灵气，累积 42 丹毒。',
    ingredients: { star_purple_lingzhi: 1, nether_lotus: 1 }, spiritCostToSuppress: 62,
    baseSuccessRate: .78, baseToxicity: 42, effects: { qiGain: 100000, spiritGain: 320 },
    hidden: { codexId: 'codex_recipe_void_bloom', hint: '太虚仙芝须配冥莲，一阴一阳唤醒药性。' },
  },
];

const recipes = [...BASE_PILLS, ...BATTLE_RECIPES];
// Names are player data, not item keys. Each note has a bounded set of
// separate bottles, so a new inscription cannot change medicine already owned.
export const RECIPE_NOTES = {
  warm: { title: '暖玉', effect: '多养 18 神识', fire: 'fierce', preset: '松窗照雪' },
  clear: { title: '清露', effect: '多化 8 丹毒', fire: 'gentle', preset: '竹露凝秋' },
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
