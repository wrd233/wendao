import type { GauntletBoonId } from './arena';

export const SWORD_TIER_SHARES = {
  4: { combo: .35, set: .35, idle: .35, execute: .03, poise: .10 },
  5: { combo: .55, set: .55, idle: .55, execute: .06, poise: .13 },
  6: { combo: .75, set: .78, idle: .78, execute: .09, poise: .16 },
  7: { combo: 1, set: 1, idle: 1, execute: .12, poise: .20 },
} as const;

export const SWORD_LAYER_BUDGET = [0, 0, 0, 0, .005, .025, .041, .050] as const;

export const SWORD_SPIRITS = {
  lone: { name: '孤鸿剑格', description: '全身只穿这一件法宝时生效：大幅加剑伤并提高手动破定效率。', damage: .25, poise: .21 },
  blood: { name: '饮血剑格', description: '手动打空妖王定力时立刻回 8% 气血，兼顾输出与续航。', damage: .12, poise: .16 },
  thunder: { name: '惊蛰剑格', description: '配合本命雷铭放大招命中自动回 15 怒气，加快大招循环与破定。', damage: .18, poise: .15 },
  breaker: { name: '折锋破阵', description: '需穿四件套且手动开启：伤害降 36%，换取超高频削空妖王定力。', damage: 0, poise: .25 },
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
