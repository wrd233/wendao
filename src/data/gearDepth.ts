import type { StatId } from '../types/modifiers';
import type { AttributeId } from '../types/attributes';

export const REFORGE_AFFIXES = {
  keen: { name: '剑芒', effect: '暴击率', stat: 'critChance', value: .045 },
  fury: { name: '赤锋', effect: '暴击威力', stat: 'critMultiplier', value: .19 },
  pierce: { name: '破甲', effect: '贯穿护甲', combat: 'pierce', value: .16 },
  wind: { name: '御风', effect: '闪避与移速', combat: 'wind', value: .08 },
  hunter: { name: '诛强', effect: '对妖王与高手伤害', combat: 'hunter', value: .16 },
  qi: { name: '纳灵', effect: '灵力', attribute: 'qiPower', value: 36 },
  luck: { name: '聚福', effect: '气运', attribute: 'fortune', value: 38 },
  bane: { name: '藏煞', effect: '异煞', attribute: 'karmaBane', value: 41 },
} as const satisfies Record<string, { name: string; effect: string; value: number; stat?: StatId; attribute?: AttributeId; combat?: string }>;
export const REFORGE_GRADES = [
  { name: '灵', rank: 'rare', scale: 1 },
  { name: '玄', rank: 'epic', scale: 1.55 },
  { name: '天', rank: 'mythic', scale: 2.2 },
] as const;
export type RelicAffix = { id: keyof typeof REFORGE_AFFIXES; grade: 0 | 1 | 2 };
export type RelicAffixes = [RelicAffix, RelicAffix];
export const affixValue = (affix: RelicAffix) => REFORGE_AFFIXES[affix.id].value * REFORGE_GRADES[affix.grade].scale;

export const TECHNIQUE_COMBOS = [
  { id: 'sky_swords', name: '青霄万剑劫', pair: ['tech_qingyun_sword', 'tech_sword_rain_intent'], stat: 'swordDamage', scale: 1.48, effect: '飞剑伤害增近五成。' },
  { id: 'venom_field', name: '九幽蚀骨域', pair: ['tech_poison_sutra', 'tech_toad_codex'], stat: 'poisonDamageMultiplier', scale: 1.75, effect: '腐蚀剑锋，毒伤大涨。' },
  { id: 'earth_stars', name: '星陨地脉阵', pair: ['tech_five_elements_cannon', 'tech_earth_manual'], stat: 'caveLaserDps', scale: 1.65, effect: '星轨威力提高六成半。' },
  { id: 'thunder_fire', name: '九霄焚天雷', pair: ['tech_ember_script', 'tech_thunder_gate'], stat: 'ultimateDamageMultiplier', scale: 1.9, effect: '神通化天雷，威力几近翻倍。' },
  { id: 'cloud_dragon', name: '游龙踏云式', pair: ['tech_cloud_step', 'tech_jade_dragon'], stat: 'swordAttackSpeed', scale: 1.4, effect: '出剑提速四成。' },
  { id: 'still_mind', name: '太虚照神光', pair: ['tech_taixu_heart', 'tech_quiet_light'], stat: 'spiritPerSec', scale: 1.55, effect: '神识恢复大增，神通积蓄更快。' },
  { id: 'guard_moon', name: '明月照金身', pair: ['tech_moon_guard', 'tech_earth_manual'], stat: 'swordTrueFraction', scale: 1.75, effect: '随星轨转劲，飞剑真伤提高七成半。' },
  { id: 'viper_venom', name: '碧磷千劫', pair: ['tech_viper_heart', 'tech_poison_sutra'], stat: 'poisonDamageMultiplier', scale: 1.60, effect: '毒伤提高六成。' },
  { id: 'storm_pivot', name: '雷枢荡尘', pair: ['tech_storm_return', 'tech_sacred_pivot'], stat: 'thunderDamageMultiplier', scale: 1.65, effect: '落雷提高六成半。' },
  { id: 'immortal_sword', name: '太乙万剑天', pair: ['tech_immortal_blade', 'tech_sword_rain_intent'], stat: 'swordDamage', scale: 1.70, effect: '飞剑伤害提高七成。' },
] as const satisfies readonly { id: string; name: string; pair: readonly [string, string]; stat: StatId; scale: number; effect: string }[];

export const activeTechniqueCombos = (equipped: readonly string[]) =>
  TECHNIQUE_COMBOS.filter(({ pair }) => pair.every((id) => equipped.includes(id)));
