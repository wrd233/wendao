// Editable master: schema and traditional displayed values.
import type { ModifierBucket, StatId, TriggerRule } from '../../../types/modifiers';

export interface RefiningTier {
  id: string;
  name: string;
  realmIndex: number;
  minSpirit: number;
  stones: number;
  karma: number;
  guardCost: number;
  strength: number;
  lightning: readonly number[];
}

export const REFINING_TIERS: readonly RefiningTier[] = [
  { id: 'silver', name: '清霆', realmIndex: 6, minSpirit: 620, stones: 6800, karma: 75,
    guardCost: 28, strength: 1, lightning: [6, 7, 8, 9, 10, 10, 12, 14, 16] },
  { id: 'violet', name: '紫霄', realmIndex: 6, minSpirit: 1100, stones: 13600, karma: 125,
    guardCost: 46, strength: 1.35, lightning: [8, 9, 11, 12, 13, 14, 16, 18, 22] },
  { id: 'karmic', name: '业火', realmIndex: 7, minSpirit: 1850, stones: 24000, karma: 175,
    guardCost: 64, strength: 1.65, lightning: [11, 12, 14, 16, 18, 20, 22, 25, 30] },
];

export interface InscriptionConfig {
  id: string;
  name: string;
  description: string;
  effects: readonly { stat: StatId; bucket: ModifierBucket; value: number }[];
  triggers?: TriggerRule[];
}

export const INSCRIPTIONS: readonly InscriptionConfig[] = [
  {
    id: 'storm_etch', name: '暴击落雷', description: '飞剑暴击时额外落雷，并提高落雷伤害。',
    effects: [{ stat: 'thunderDamageMultiplier', bucket: 'additive', value: .23 }],
    triggers: [{ id: 'inscription_thunder', name: '暴击落雷', effectKey: 'inscribed_thunder', event: 'onCrit', description: '飞剑暴击时追加一道天雷。' }],
  },
  {
    id: 'piercing_etch', name: '飞剑破甲', description: '飞剑额外附加 20% 破甲真伤，随雷劫档次提高。',
    effects: [{ stat: 'swordTrueFraction', bucket: 'flat', value: .2 }],
  },
  {
    id: 'reflux_etch', name: '灵神双增', description: '灵气产出 ×1.22，神识恢复 +32%，随雷劫档次提高。',
    effects: [{ stat: 'qiPerSec', bucket: 'more', value: 1.22 }, { stat: 'spiritPerSec', bucket: 'additive', value: .32 }],
  },
  {
    id: 'venom_etch', name: '毒爆传染', description: '毒伤 ×1.30，并扩大毒爆传染范围，随雷劫档次提高。',
    effects: [{ stat: 'poisonDamageMultiplier', bucket: 'more', value: 1.30 }],
    triggers: [{ id: 'inscription_venom', name: '毒爆传染', effectKey: 'poison_chain_mastery', event: 'onPoisonExplode', description: '毒爆扩散传染给更多敌人。' }],
  },
  { id: 'set_wildcard', name: '万能套装', description: '装备后，任意套装只需穿 3 件就能激活 4 件套效果。', effects: [] },
  { id: 'moon_etch', name: '飞剑提速', description: '飞剑攻速 +20%。', effects: [{ stat: 'swordAttackSpeed', bucket: 'additive', value: .20 }] },
  { id: 'sun_etch', name: '神通增伤', description: '神通（大招）伤害 ×1.25。', effects: [{ stat: 'ultimateDamageMultiplier', bucket: 'more', value: 1.25 }] },
  { id: 'blood_etch', name: '暴伤提升', description: '暴击倍率 +0.40。', effects: [{ stat: 'critMultiplier', bucket: 'flat', value: .40 }] },
  { id: 'verdant_etch', name: '灵草催熟', description: '灵草生长速度 ×1.30。', effects: [{ stat: 'herbGrowthSpeed', bucket: 'more', value: 1.30 }] },
  { id: 'cannon_etch', name: '星阵增伤', description: '星轨光束伤害 ×1.28。', effects: [{ stat: 'caveLaserDps', bucket: 'more', value: 1.28 }] },
  { id: 'blade_etch', name: '额外飞剑', description: '飞剑数量 +1。', effects: [{ stat: 'swordCount', bucket: 'flat', value: 1 }] },
  { id: 'gold_etch', name: '掉落加成', description: '战利品掉率 ×1.25。', effects: [{ stat: 'dropRateMultiplier', bucket: 'more', value: 1.25 }] },
];

export const INSCRIPTION_MAP: Readonly<Record<string, InscriptionConfig>> = Object.fromEntries(INSCRIPTIONS.map((affix) => [affix.id, affix]));
export const REFINING_TIER_MAP: Readonly<Record<string, RefiningTier>> = Object.fromEntries(REFINING_TIERS.map((tier) => [tier.id, tier]));
