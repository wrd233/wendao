import type { HerbConfig } from '../types/game';

export const HERBS: HerbConfig[] = [
  {
    id: 'green_spirit_grass',
    name: '青灵草',
    rarity: 'common',
    element: 'wood',
    growthSec: 60, // 1 分钟快节奏日常草
    seedCostStones: 8,
    sellValue: 18,
    mutatesIntoId: 'jade_dew_orchid',
    codexId: 'codex_herb_green',
    description: '最常见的基础灵草，1 分钟成熟，聚气丹主药。',
  },
  {
    id: 'corrosive_vine',
    name: '蚀骨毒藤',
    rarity: 'rare',
    element: 'wood',
    growthSec: 180, // 3 分钟
    seedCostStones: 22,
    sellValue: 45,
    isToxic: true,
    mutatesIntoId: 'nether_lotus',
    codexId: 'codex_herb_vine',
    description: '剧毒灵植，邪修炼制毒煞丹与叠丹毒流的核心原料。',
  },
  {
    id: 'crimson_ginseng',
    name: '赤血参',
    rarity: 'rare',
    element: 'fire',
    growthSec: 1800, // 30 分钟摸鱼档
    seedCostStones: 60,
    sellValue: 160,
    mutatesIntoId: 'star_purple_lingzhi',
    codexId: 'codex_herb_ginseng',
    description: '阳气充沛，凝神与破境丹药的珍稀辅药。',
  },
  {
    id: 'ancient_star_lotus',
    name: '太古星辰莲',
    rarity: 'epic',
    element: 'water',
    growthSec: 28800, // 8 小时过夜专属！
    seedCostStones: 180,
    sellValue: 1400,
    mutatesIntoId: 'star_purple_lingzhi',
    codexId: 'codex_herb_ancient_lotus',
    description: '【过夜大菜】需 8 小时沉淀，睡醒收获海量灵药与极高变异概率！',
  },
  // 变异稀有产出（无种子，靠五行相生灵田或秘境掉落）
  {
    id: 'jade_dew_orchid',
    name: '碧玉凝露兰',
    rarity: 'epic',
    element: 'water',
    growthSec: 99999,
    seedCostStones: 0,
    sellValue: 220,
    codexId: 'codex_herb_jade_orchid',
    description: '【变异珍品】青灵草受灵泉滋养异变而成，可直接点亮稀有图鉴。',
  },
  {
    id: 'nether_lotus',
    name: '九幽冥毒莲',
    rarity: 'mythic',
    element: 'water',
    growthSec: 99999,
    seedCostStones: 0,
    sellValue: 550,
    isToxic: true,
    codexId: 'codex_herb_nether_lotus',
    description: '【变异绝品】蚀骨毒藤异变出的幽冥毒莲，丹毒流梦幻材料。',
  },
  {
    id: 'star_purple_lingzhi',
    name: '紫微太虚芝',
    rarity: 'mythic',
    element: 'earth',
    growthSec: 99999,
    seedCostStones: 0,
    sellValue: 2600,
    codexId: 'codex_herb_star_lingzhi',
    description: '【变异绝品】历经漫长岁月方能长出的太虚仙芝，价值连城。',
  },
];

export const PLANTABLE_HERBS = HERBS.filter((h) => h.seedCostStones > 0);
export const HERB_MAP: Record<string, HerbConfig> = Object.fromEntries(HERBS.map((h) => [h.id, h]));
