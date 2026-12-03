import { ABYSS_BAND_SIZE, ABYSS_START } from './abyss';
import type { HerbConfig } from '../types/game';

export const HERBS: HerbConfig[] = [
  {
    id: 'green_spirit_grass',
    dropWave: 1,
    name: '青灵草',
    rarity: 'common',
    element: 'wood',
    growthSec: 60, // 1 分钟快节奏日常草
    seedCostStones: 8,
    sellValue: 18,
    mutatesIntoId: 'jade_dew_orchid',
    ascendedMutationId: 'pearl_fern',
    codexId: 'codex_herb_green',
    description: '最常见的基础灵草，1 分钟成熟，聚气丹主药。',
  },
  {
    id: 'corrosive_vine',
    dropWave: 3,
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
    dropWave: 6,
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
    dropWave: 14,
    name: '太古星辰莲',
    rarity: 'epic',
    element: 'water',
    mutationChance: 0.21,
    growthSec: 28800, // 8 小时过夜专属！
    seedCostStones: 180,
    sellValue: 1400,
    mutatesIntoId: 'star_purple_lingzhi',
    codexId: 'codex_herb_ancient_lotus',
    ascendedMutationId: 'heaven_orchid',
    description: '【过夜大菜】需 8 小时沉淀，睡醒收获海量灵药与极高变异概率！',
  },
  // 变异稀有产出，部分种子由万宝仙坊出售
  {
    id: 'jade_dew_orchid',
    name: '碧玉凝露兰',
    rarity: 'epic',
    element: 'water',
    growthSec: 7200,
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
    growthSec: 14400,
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
  {
    id: 'scorpion_grass', name: '幽蝎草', rarity: 'rare', element: 'earth',
    growthSec: 360, seedCostStones: 35, sellValue: 54, dropWave: 9, isToxic: true,
    mutatesIntoId: 'black_jade_scales', codexId: 'codex_herb_scorpion',
    description: '根如蝎尾，受灵脉冲刷时可结出墨玉毒鳞。',
  },
  {
    id: 'snowbell', name: '霜铃花', rarity: 'rare', element: 'water',
    growthSec: 720, seedCostStones: 45, sellValue: 66, dropWave: 8,
    mutatesIntoId: 'frost_pollen', codexId: 'codex_herb_snowbell',
    description: '半刻薄霜凝成白铃，可变异成月霜花粉。',
  },
  {
    id: 'thunder_fungus', name: '雷纹赤芝', rarity: 'epic', element: 'fire',
    growthSec: 3600, seedCostStones: 110, sellValue: 220, dropWave: 13, isToxic: true,
    codexId: 'codex_herb_thunder', description: '雷火烧灼而成，丹师以根茎凝炼火毒。',
  },
  {
    id: 'black_jade_scales', name: '墨玉毒鳞', rarity: 'mythic', element: 'metal',
    growthSec: 99999, seedCostStones: 0, sellValue: 380, isToxic: true,
    codexId: 'codex_herb_black_jade', description: '幽蝎草变异后的漆鳞，片片藏毒。',
  },
  {
    id: 'frost_pollen', name: '月霜花粉', rarity: 'epic', element: 'water',
    growthSec: 99999, seedCostStones: 0, sellValue: 160,
    codexId: 'codex_herb_frost', description: '只有变异的霜铃花能长出这种银粉。',
  },
  {
    id: 'moon_spirit_rice', name: '月华灵稻', rarity: 'epic', element: 'wood',
    growthSec: 14400, seedCostStones: 230, sellValue: 860,
    seedUnlockCodexId: 'codex_world_moon_ferry', mutatesIntoId: 'jade_dew_orchid', mutationChance: .18,
    codexId: 'codex_herb_moon_rice', description: '月渡游历得来的稻种，四小时成熟，可变异出凝露兰。',
  },
  {
    id: 'heaven_reed', name: '太清天芒', rarity: 'epic', element: 'metal', upperRealm: true,
    growthSec: 900, seedCostStones: 240, sellValue: 630, dropWave: ABYSS_START,
    ascendedMutationId: 'pearl_fern', codexId: 'codex_herb_heaven_reed',
    description: '细芒映出仙门微光，可培育成星露蕨。',
    acquisition: '飞升后初破深渊第 101 层，或由更高层掉落与扫荡取得。',
  },
  {
    id: 'cloud_lotus', name: '天游仙莲', rarity: 'mythic', element: 'water', upperRealm: true,
    growthSec: 14400, seedCostStones: 680, sellValue: 3600, dropWave: ABYSS_START + ABYSS_BAND_SIZE,
    ascendedMutationId: 'heaven_orchid', codexId: 'codex_herb_cloud_lotus',
    description: '清辉如水，四小时一熟，偶有虚空兰伴生。',
    acquisition: '飞升后由深渊第 116 层起掉落，可在同层拓印扫荡。',
  },
  {
    id: 'pearl_fern', name: '星露蕨', rarity: 'epic', element: 'wood', upperRealm: true,
    growthSec: 1800, seedCostStones: 300, sellValue: 900,
    codexId: 'codex_herb_pearl_fern', description: '幼芽沾有星露，枝尖微明。',
    acquisition: '飞升后从青灵草或太清天芒的灵田异变取得。',
  },
  {
    id: 'heaven_orchid', name: '虚空兰', rarity: 'mythic', element: 'water', upperRealm: true,
    growthSec: 28800, seedCostStones: 880, sellValue: 5600,
    codexId: 'codex_herb_heaven_orchid', description: '一蕊藏于虚空，入夜呈紫。',
    acquisition: '飞升后从太古星辰莲或天游仙莲的灵田异变取得。',
  },
  {
    id: 'immortal_peach', name: '长生蟠桃', rarity: 'mythic', element: 'wood', upperRealm: true,
    growthSec: 21600, seedCostStones: 820, sellValue: 4600,
    codexId: 'codex_herb_immortal_peach', description: '长生果木结下的仙桃，六小时一熟。',
    acquisition: '飞升后每第四趟分身游历带回仙草，与混元云茶轮换。',
  },
  {
    id: 'chaos_tea', name: '混元云茶', rarity: 'epic', element: 'earth', upperRealm: true,
    growthSec: 3600, seedCostStones: 410, sellValue: 1600,
    codexId: 'codex_herb_chaos_tea', description: '嫩叶卷成淡墨云纹，味有回甘。',
    acquisition: '飞升后每第四趟分身游历带回仙草，与长生蟠桃轮换。',
  },
];

export const PLANTABLE_HERBS = HERBS.filter((h) => h.seedCostStones > 0);
export const HERB_MAP: Record<string, HerbConfig> = Object.fromEntries(HERBS.map((h) => [h.id, h]));

export function towerHerbs(wave: number, ascended: boolean) {
  return HERBS.filter((herb) => herb.dropWave !== undefined && herb.dropWave <= wave && (!herb.upperRealm || ascended));
}
