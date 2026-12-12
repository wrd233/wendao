import type { GauntletBoonId } from './arena';

export const SWORD_TIER_SHARES = {
  4: { combo: .35, set: .35, idle: .35, execute: .03, poise: .10 },
  5: { combo: .55, set: .55, idle: .55, execute: .06, poise: .13 },
  6: { combo: .75, set: .78, idle: .78, execute: .09, poise: .16 },
  7: { combo: 1, set: 1, idle: 1, execute: .12, poise: .20 },
} as const;

export const SWORD_LAYER_BUDGET = [0, 0, 0, 0, .005, .025, .041, .050] as const;

export const SWORD_SPIRITS = {
  lone: { name: '孤鸿', description: '一器独占时提高剑伤与主动破定。', damage: .25, poise: .21 },
  blood: { name: '饮血', description: '主动破定时回复气血，取代击杀回血。', damage: .12, poise: .16 },
  thunder: { name: '惊蛰', description: '消耗本命雷铭回怒，强化绝学破定。', damage: .18, poise: .15 },
  breaker: { name: '折锋破阵', description: '四件套破定姿态。开启后伤害 −36%，主动命中可频繁削减妖王定力。', damage: 0, poise: .25 },
} as const;
export type SwordSpiritId = keyof typeof SWORD_SPIRITS;

export const SWORD_GRIMOIRE = {
  lake: { name: '沉潭剑谱', weight: .12 },
  echo: { name: '回锋残卷', weight: .12 },
  heart: { name: '照胆剑诀', weight: .12 },
} as const;
export type SwordGrimoireId = keyof typeof SWORD_GRIMOIRE;

export const SWORD_TOMB_STAGES = [
  { name: '剑门', patterns: ['spiral_barrage', 'blink_slash', 'hazard_zones'] },
  { name: '断桥', patterns: ['blink_slash', 'spiral_barrage', 'golden_reflect'] },
  { name: '沉潭', patterns: ['hazard_zones', 'turret_summon', 'blink_slash'], scroll: 'lake' },
  { name: '回锋', patterns: ['golden_reflect', 'spiral_barrage', 'blink_slash'], scroll: 'echo' },
  { name: '照影', patterns: ['turret_summon', 'hazard_zones', 'golden_reflect'] },
  { name: '葬剑台', patterns: ['blink_slash', 'golden_reflect', 'hazard_zones', 'spiral_barrage'], scroll: 'heart' },
] as const;

export const SWORD_TOMB_BOONS = [
  ['quick_skill', 'stagger_execute'],
  ['low_hp_poise', 'iron_lotus'],
  ['dodge_phantom', 'double_counter'],
  ['parry_heal', 'vampiric_blade'],
  ['crit_storm', 'rage_overflow'],
] as const satisfies readonly (readonly GauntletBoonId[])[];
