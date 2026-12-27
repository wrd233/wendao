import type { CaveBuildingConfig, ElementType, GameState } from '../types/game';

export const ELEMENT_META: Record<
  ElementType,
  { label: string; color: string; bg: string; generates: ElementType | null; counters: ElementType | null }
> = {
  water: { label: '水', color: '#38bdf8', bg: 'rgba(56,189,248,0.14)', generates: 'wood', counters: 'fire' },
  wood: { label: '木', color: '#4ade80', bg: 'rgba(74,222,128,0.14)', generates: 'fire', counters: 'earth' },
  fire: { label: '火', color: '#f87171', bg: 'rgba(248,113,113,0.14)', generates: 'earth', counters: 'metal' },
  earth: { label: '土', color: '#e5b95c', bg: 'rgba(229,185,92,0.14)', generates: 'metal', counters: 'water' },
  metal: { label: '金', color: '#e2e8f0', bg: 'rgba(226,232,240,0.14)', generates: 'water', counters: 'wood' },
  none: { label: '无', color: '#948e82', bg: 'rgba(148,142,130,0.1)', generates: null, counters: null },
};

export const WONDER_SOURCES = {
  sword_corridor: '墨玄机首胜 · 黑市',
  thunder_hall: '白问山血契称雄 · 黑市 · 宗门救援',
  taiji_pool: '黑市 · 分身救援',
} as const;
export const WONDER_IDS = Object.keys(WONDER_SOURCES) as (keyof typeof WONDER_SOURCES)[];

export const CAVE_BUILDINGS: CaveBuildingConfig[] = [
  {
    id: 'spirit_spring', category: 'base', shortRole: '产灵气',
    name: '聚灵水泉',
    element: 'water',
    role: 'qi',
    costStones: 140,
    baseQiPerSec: 9,
    baseSpiritPerSec: 0.08,
    description: '【水】把水泉摆在灵田旁，灵草长得更快，也更容易变异。挨着丹台会多出废丹。',
  },
  {
    id: 'herb_plot', category: 'base', shortRole: '种灵草',
    name: '种草灵田',
    element: 'wood',
    role: 'farm',
    costStones: 190,
    baseQiPerSec: 4,
    baseSpiritPerSec: 0,
    description: '【木】点空田选种。常回山就种短周期灵草，睡前可换成长周期灵莲。',
  },
  {
    id: 'pill_furnace_node', category: 'base', shortRole: '助炼丹',
    name: '炼丹火台',
    element: 'fire',
    role: 'furnace',
    costStones: 285,
    baseQiPerSec: 7,
    baseSpiritPerSec: 0.1,
    description: '【火】建好丹台，出丹更快、品质更好。想多收废丹，可以试试让水泉紧挨丹台。',
  },
  {
    id: 'meditation_mat', category: 'base', shortRole: '补神识',
    name: '打坐蒲团',
    element: 'earth',
    role: 'spirit',
    costStones: 245,
    baseQiPerSec: 6,
    baseSpiritPerSec: 0.45,
    description: '【土】坐垫能提高神识上限，加快恢复。摆在养剑池旁还能以土生金。',
  },
  {
    id: 'sword_pool', category: 'base', shortRole: '养法宝',
    name: '养剑金池',
    element: 'metal',
    role: 'pool',
    sword: true,
    costStones: 340,
    baseQiPerSec: 10,
    baseSpiritPerSec: 0.12,
    description: '【金】离线时也能温养器灵。把养剑池接回水泉，补上五行循环的最后一环。',
  },
  {
    id: 'wind_bell_pavilion', category: 'craft', shortRole: '养剑道', name: '养剑风阁', element: 'metal', role: 'pool', sword: true, blueprint: true,
    costStones: 530, baseQiPerSec: 14.04, baseSpiritPerSec: .5, attributes: { swordDao: 16 },
    description: '【金】温养法宝器灵并增加剑道属性，可作为两仪剑阵的左右两侧。',
  },
  {
    id: 'thunder_pavilion', category: 'craft', shortRole: '增雷伤', name: '引雷塔', element: 'fire', role: 'qi', thunder: true, blueprint: true,
    costStones: 1470, baseQiPerSec: 17.16, baseSpiritPerSec: 1, attributes: { swordDao: 12 }, thunderDamageBonus: .12,
    description: '【火】提高剑道与落雷伤害，可放在两仪剑阵中间。',
  },
  {
    id: 'celestial_observatory', category: 'craft', shortRole: '提气运', name: '观星台', element: 'earth', role: 'spirit', blueprint: true,
    costStones: 2660, baseQiPerSec: 18.72, baseSpiritPerSec: 3, attributes: { fortune: 18, spiritSense: 10 },
    description: '【土】提高气运和神识属性。',
  },
  {
    id: 'treasure_basin', category: 'craft', shortRole: '产灵石', name: '聚宝盆', element: 'metal', role: 'qi', blueprint: true,
    costStones: 630, baseQiPerSec: 6.24, baseSpiritPerSec: 0, baseStonesPerSec: .12, attributes: { fortune: 12 },
    description: '【金】持续产出灵石并提高气运。',
  },
  {
    id: 'soul_stele', category: 'craft', shortRole: '炼根骨', name: '炼体石碑', element: 'earth', role: 'spirit', blueprint: true,
    costStones: 880, baseQiPerSec: 9.36, baseSpiritPerSec: 2.6, attributes: { physique: 15, spiritSense: 10 },
    description: '【土】提高根骨与神识属性。',
  },
  {
    id: 'aura_monolith', category: 'craft', shortRole: '邻格升阶', name: '增幅灵碑', element: 'earth', role: 'qi', aura: true, blueprint: true,
    costStones: 1260, baseQiPerSec: 12.48, baseSpiritPerSec: .5, attributes: { qiPower: 8 },
    description: '【土】把灵碑放在建筑中间，上下左右 4 格按高 2 级计算，斜角无效。',
  },
  {
    id: 'bane_banner', category: 'craft', shortRole: '聚阵煞', name: '聚毒魔幡', element: 'fire', role: 'qi', blueprint: true,
    costStones: 1050, baseQiPerSec: 7.8, baseSpiritPerSec: .3, attributes: { karmaBane: 20 },
    description: '【火】强制克制周围所有五行建筑，并直接激活逆行聚煞阵（毒修专用）。',
  },
  {
    id: 'jade_temper_pool', category: 'craft', shortRole: '倍温养', name: '温玉养剑池', element: 'water', role: 'qi', blueprint: true,
    costStones: 1580, baseQiPerSec: 10.92, baseSpiritPerSec: .8, swordWarmthMultiplier: 2,
    description: '【水】全洞府的器灵温养速度翻倍。先建养剑池，再放温玉池。',
  },
  {
    id: 'taiyin_pool', category: 'craft', shortRole: '水木合阵', name: '水木灵池', element: 'water', secondaryElement: 'wood', role: 'qi', blueprint: true,
    costStones: 2730, baseQiPerSec: 26.52, baseSpiritPerSec: 1.8, attributes: { qiPower: 18, fortune: 14 },
    description: '【水+木】一格兼有水、木两种属性，布天枢九宫阵时可摆在正中。',
  },
  {
    id: 'bagua_furnace', category: 'craft', shortRole: '火土炼丹', name: '八卦炼丹炉', element: 'fire', secondaryElement: 'earth', role: 'furnace', blueprint: true,
    costStones: 2980, baseQiPerSec: 19.5, baseSpiritPerSec: 2.4, attributes: { physique: 12, spiritSense: 18 },
    description: '【火+土】双属性奇观，可同时当炼丹火台与天枢九宫阵中心。',
  },
  {
    id: 'sword_tomb', category: 'craft', shortRole: '金火养剑', name: '古剑冢', element: 'metal', secondaryElement: 'fire', role: 'pool', sword: true, blueprint: true,
    costStones: 3330, baseQiPerSec: 21.84, baseSpiritPerSec: 1.2, attributes: { swordDao: 30 },
    description: '【金+火】双属性奇观，可当两仪剑阵两侧与天枢九宫阵中心。',
  },
  {
    id: 'sword_corridor', category: 'wonder', shortRole: '养剑共鸣', name: '养剑长廊', element: 'metal', secondaryElement: 'earth', role: 'pool',
    footprint: { rows: 1, cols: 2 }, blueprint: true, sword: true, outwardResonance: .15,
    costStones: 20160, baseQiPerSec: 20.28, baseSpiritPerSec: 3, attributes: { swordDao: 105 },
    swordWarmthMultiplier: 1.24, description: '占横向 2 格。大幅提升剑道与器灵温养，并把相生加成传给周围建筑。',
  },
  {
    id: 'thunder_hall', category: 'wonder', shortRole: '增雷引灵', name: '天雷大殿', element: 'fire', secondaryElement: 'wood', role: 'qi',
    footprint: { rows: 2, cols: 1 }, blueprint: true, thunder: true,
    costStones: 27440, baseQiPerSec: 59.28, baseSpiritPerSec: 9, attributes: { qiPower: 115 },
    thunderDamageBonus: .42, description: '占纵向 2 格。大量产出灵气，并让战斗中的落雷伤害 +42%。',
  },
  {
    id: 'taiji_pool', category: 'wonder', shortRole: '五行共鸣', name: '五行聚灵池', element: 'water', secondaryElement: 'earth', role: 'spirit',
    footprint: { rows: 2, cols: 2 }, blueprint: true, allElements: true, outwardResonance: .34,
    costStones: 44800, baseQiPerSec: 93.6, baseSpiritPerSec: 16, attributes: { qiPower: 85, spiritSense: 50 },
    description: '占 2×2 共 4 格。自带全五行属性，上下左右相邻建筑都能吃到相生加成。',
  },
];

export const POCKET_CORE_BUILDING = 'pocket_core';
const pocketCore: CaveBuildingConfig = {
  id: POCKET_CORE_BUILDING, category: 'craft', shortRole: '封界引灵',
  name: '袖珍洞天核',
  element: 'none',
  role: 'pocket',
  costStones: 0,
  baseQiPerSec: 0,
  baseSpiritPerSec: 0,
  description: '把整座洞府封进 1 格继续产灵气，并与相邻五行建筑互相增益。',
};

export const CAVE_BUILDING_MAP: Record<string, CaveBuildingConfig> = Object.fromEntries(
  [...CAVE_BUILDINGS, pocketCore].map((b) => [b.id, b]),
);

export const MAX_BUILDING_LEVEL = 12;
export const BUILDING_TIERS = ['凡', '灵', '玄', '天'] as const;

export function buildingTier(level = 1) {
  return BUILDING_TIERS[Math.floor((Math.min(MAX_BUILDING_LEVEL, level) - 1) / 3)];
}

export function buildingLevelMultiplier(level = 1) {
  return 1 + (level - 1) * .18 + Math.floor((level - 1) / 3) * .2;
}

/** 从当前等级升到下一级的费用。 */
export function buildingUpgradeCost(buildingId: string, level: number) {
  const stones = CAVE_BUILDING_MAP[buildingId].costStones;
  return { qi: Math.ceil(160 * level ** 2 + stones * level), stones: Math.ceil(stones * .60 * 1.63 ** (level - 1)) };
}

export function canBuildCaveBuilding(state: Pick<GameState, 'bazaar'>, buildingId: string) {
  if (!Object.hasOwn(CAVE_BUILDING_MAP, buildingId) || buildingId === POCKET_CORE_BUILDING) return false;
  return !CAVE_BUILDING_MAP[buildingId].blueprint || (state.bazaar.blueprints[buildingId] ?? 0) > 0;
}

export function buildingBlueprintMultiplier(copies = 0) {
  return 1 + .12 * Math.log2(Math.max(1, copies));
}
