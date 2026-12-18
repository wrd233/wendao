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
    id: 'storm_etch', name: '霆鸣', description: '飞剑暴击额外落雷，并放大雷击伤害。',
    effects: [{ stat: 'thunderDamageMultiplier', bucket: 'additive', value: .23 }],
    triggers: [{ id: 'inscription_thunder', name: '霆鸣', effectKey: 'inscribed_thunder', event: 'onCrit', description: '飞剑暴击追加一道天劫雷鸣。' }],
  },
  {
    id: 'piercing_etch', name: '裂甲', description: '飞剑额外附带相当于剑伤 20% 的破甲真伤，随雷劫强度提高。',
    effects: [{ stat: 'swordTrueFraction', bucket: 'flat', value: .2 }],
  },
  {
    id: 'reflux_etch', name: '回元', description: '灵气独立增产 22%，神识恢复 +32%，随雷劫强度提高。',
    effects: [{ stat: 'qiPerSec', bucket: 'more', value: 1.22 }, { stat: 'spiritPerSec', bucket: 'additive', value: .32 }],
  },
  {
    id: 'venom_etch', name: '万蛊', description: '毒伤独立 ×1.30，并扩大毒爆传染，随雷劫强度提高。',
    effects: [{ stat: 'poisonDamageMultiplier', bucket: 'more', value: 1.30 }],
    triggers: [{ id: 'inscription_venom', name: '万蛊', effectKey: 'poison_chain_mastery', event: 'onPoisonExplode', description: '毒爆扩散到更多妖兽。' }],
  },
  { id: 'set_wildcard', name: '万象铭文', description: '穿戴时，任意套装只需三件即可激活四件效果。', effects: [] },
  { id: 'moon_etch', name: '太阴', description: '加快飞剑出手。', effects: [{ stat: 'swordAttackSpeed', bucket: 'additive', value: .20 }] },
  { id: 'sun_etch', name: '太阳', description: '提升神通伤害。', effects: [{ stat: 'ultimateDamageMultiplier', bucket: 'more', value: 1.25 }] },
  { id: 'blood_etch', name: '赤魄', description: '提升暴击倍率。', effects: [{ stat: 'critMultiplier', bucket: 'flat', value: .40 }] },
  { id: 'verdant_etch', name: '青帝', description: '催熟灵草。', effects: [{ stat: 'herbGrowthSpeed', bucket: 'more', value: 1.30 }] },
  { id: 'cannon_etch', name: '垣枢', description: '强化星轨。', effects: [{ stat: 'caveLaserDps', bucket: 'more', value: 1.28 }] },
  { id: 'blade_etch', name: '千锋', description: '多御飞剑。', effects: [{ stat: 'swordCount', bucket: 'flat', value: 1 }] },
  { id: 'gold_etch', name: '天钱', description: '提高寻珍掉率。', effects: [{ stat: 'dropRateMultiplier', bucket: 'more', value: 1.25 }] },
];

export const INSCRIPTION_MAP: Readonly<Record<string, InscriptionConfig>> = Object.fromEntries(INSCRIPTIONS.map((affix) => [affix.id, affix]));
export const REFINING_TIER_MAP: Readonly<Record<string, RefiningTier>> = Object.fromEntries(REFINING_TIERS.map((tier) => [tier.id, tier]));
