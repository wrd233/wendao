export type AttributeId = 'qiPower' | 'physique' | 'swordDao' | 'spiritSense' | 'fortune' | 'karmaBane';

export interface AttributeSource {
  label: string;
  value: number;
}

export interface AttributeReading<Effects> {
  label: string;
  value: number;
  sources: AttributeSource[];
  effects: Effects;
  summary: string;
}

export interface SixAttributes {
  qiPower: AttributeReading<{ qiRateMultiplier: number; laserMultiplier: number }>;
  physique: AttributeReading<{ healthMultiplier: number; damageReduction: number }>;
  swordDao: AttributeReading<{ swordDamageMultiplier: number; attackSpeedMultiplier: number }>;
  spiritSense: AttributeReading<{ critChanceBonus: number; critMultiplierBonus: number; suppressionHeatRelief: number }>;
  fortune: AttributeReading<{ mutationChanceBonus: number; dropRateMultiplier: number }>;
  karmaBane: AttributeReading<{ poisonMultiplier: number; thunderMultiplier: number; ultimateMultiplier: number }>;
}
