import type { AttributeId } from '../types/attributes';
import type { StatId } from '../types/modifiers';

export const ATTRIBUTE_LABELS = {
  qiPower: '灵力', physique: '根骨', swordDao: '剑道',
  spiritSense: '神识', fortune: '气运', karmaBane: '异煞',
} satisfies Record<AttributeId, string>;

export const ATTRIBUTE_BASE = 100;
export const BODY_TEMPER_SCALE = 1_000;
export const DEDUCTION_SPIRIT_COST = 100;

// Flat references put legacy modifiers in comparable units. Existing flat, additive and more layers still apply.
export const ATTRIBUTE_STAT_WEIGHTS: Partial<Record<StatId, [AttributeId, flatReference: number]>> = {
  qiPerSec: ['qiPower', 12],
  caveLaserDps: ['qiPower', 50],
  swordDamage: ['swordDao', 25],
  swordCount: ['swordDao', 3],
  swordAttackSpeed: ['swordDao', 1],
  swordTrueFraction: ['swordDao', .5],
  spiritPerSec: ['spiritSense', 2],
  spiritMax: ['spiritSense', 200],
  critChance: ['spiritSense', .25],
  critMultiplier: ['spiritSense', 2],
  alchemyQualityBonus: ['spiritSense', .5],
  herbGrowthSpeed: ['fortune', 1],
  dropRateMultiplier: ['fortune', 1],
  poisonDamageMultiplier: ['karmaBane', 1],
  thunderDamageMultiplier: ['karmaBane', 1],
  ultimateDamageMultiplier: ['karmaBane', 1],
};

export function fortunePotential(score: number) {
  const growth = Math.max(0, score - ATTRIBUTE_BASE);
  return growth / (200 + growth);
}
