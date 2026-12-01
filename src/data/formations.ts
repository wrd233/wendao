import type { AttributeId } from '../types/attributes';
import type { CaveLeyline } from '../types/game';

export const CAVE_FORMATIONS = {
  water_wood: { name: '水木生息阵', qiPower: 20, herbGrowthMultiplier: 1.5, farmMutationBonus: .12 },
  yin_yang_swords: { name: '两仪剑阵', swordDao: 65, critChanceBonus: .12 },
  samadhi_fire: { name: '三昧真火阵', spiritSense: 35, furnaceQualityBonus: .15, doublePillChance: .35 },
  four_symbols: { name: '四象聚灵阵', attributeMultiplier: 1.45 },
  reverse_bane: { name: '逆行聚煞阵', karmaBane: 60, wastePillToxicityBonus: .6, extraWastePills: 2, wastePotencyMultiplier: 1.5, poisonMultiplier: 1.5 },
  five_element_cycle: { name: '五行大周天', outputMultiplier: 2.2 },
  celestial_palace: { name: '天枢九宫阵', attributeMultiplier: 1.8 },
} as const;

export type CaveFormationId = keyof typeof CAVE_FORMATIONS;

export const LEYLINE_OUTPUT_MULTIPLIER = 1.5;
export const CAVE_LEYLINE_COUNT = 3;
export const CAVE_LEYLINES = {
  qi: { attribute: 'qiPower', points: 10 },
  sword: { attribute: 'swordDao', points: 14 },
  fortune: { attribute: 'fortune', points: 12 },
  spirit: { attribute: 'spiritSense', points: 12 },
} as const satisfies Record<CaveLeyline['kind'], { attribute: AttributeId; points: number }>;
export const CAVE_LEYLINE_KINDS = Object.keys(CAVE_LEYLINES) as CaveLeyline['kind'][];
