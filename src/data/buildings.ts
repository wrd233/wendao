import type { CaveBuildingConfig, ElementType } from '../types/game';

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

export const CAVE_BUILDINGS: CaveBuildingConfig[] = [
  {
    id: 'spirit_spring',
    name: '玄阴灵泉',
    element: 'water',
    role: 'qi',
    costStones: 40,
    baseQiPerSec: 12,
    baseSpiritPerSec: 0.4,
    description: '【水】生木：贴近灵田大幅提升灵草生长与变异概率；贴近丹炉则相克猛产废丹。',
  },
  {
    id: 'herb_plot',
    name: '青木灵田',
    element: 'wood',
    role: 'farm',
    costStones: 55,
    baseQiPerSec: 5,
    baseSpiritPerSec: 0,
    description: '【木】可种植短/中/长周期灵草（支持睡一晚收太古灵药），生火。',
  },
  {
    id: 'pill_furnace_node',
    name: '赤炎丹台',
    element: 'fire',
    role: 'furnace',
    costStones: 80,
    baseQiPerSec: 10,
    baseSpiritPerSec: 0.5,
    description: '【火】提升炼丹品质与成丹速度；若故意被【水】克，则大幅增加废丹丹毒凝练。',
  },
  {
    id: 'meditation_mat',
    name: '厚土蒲团',
    element: 'earth',
    role: 'spirit',
    costStones: 70,
    baseQiPerSec: 8,
    baseSpiritPerSec: 2.2,
    description: '【土】稳固道心、快速增长神识上限与回复，生金。',
  },
  {
    id: 'sword_pool',
    name: '庚金剑池',
    element: 'metal',
    role: 'pool',
    costStones: 95,
    baseQiPerSec: 14,
    baseSpiritPerSec: 0.6,
    description: '【金】持续温养本命法宝灵性（离线照常涨灵性），并生水构成五行闭环！',
  },
];

export const POCKET_CORE_BUILDING = 'pocket_core';
const pocketCore: CaveBuildingConfig = {
  id: POCKET_CORE_BUILDING,
  name: '掌中洞天核',
  element: 'none',
  role: 'pocket',
  costStones: 0,
  baseQiPerSec: 0,
  baseSpiritPerSec: 0,
  description: '封存一座洞府，与正交相邻的五行建筑互相引灵。',
};

export const CAVE_BUILDING_MAP: Record<string, CaveBuildingConfig> = Object.fromEntries(
  [...CAVE_BUILDINGS, pocketCore].map((b) => [b.id, b]),
);
