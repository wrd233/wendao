// Editable master: schema and traditional displayed values.
import type { StatId, StatModifier } from '../../../types/modifiers';
import type { AttributeId } from '../../../types/attributes';
import type { GearFocusPath, TechniqueBranchChoice, WeaponForgeTier } from '../../../types/game';
import type { DuelStyle } from '../../../engine/combat/DuelEngine';

export const REFORGE_AFFIXES = {
  keen: { name: '暴击', effect: '暴击率', stat: 'critChance', value: .045 },
  fury: { name: '暴伤', effect: '暴击伤害', stat: 'critMultiplier', value: .19 },
  pierce: { name: '破甲', effect: '无视部分护甲', combat: 'pierce', value: .16 },
  wind: { name: '疾风', effect: '闪避与移速', combat: 'wind', value: .08 },
  hunter: { name: '斩首', effect: '打妖王与高手增伤', combat: 'hunter', value: .16 },
  qi: { name: '灵力', effect: '灵力', attribute: 'qiPower', value: 36 },
  luck: { name: '气运', effect: '气运', attribute: 'fortune', value: 38 },
  bane: { name: '异煞', effect: '异煞', attribute: 'karmaBane', value: 41 },
} as const satisfies Record<string, { name: string; effect: string; value: number; stat?: StatId; attribute?: AttributeId; combat?: string }>;
export const REFORGE_GRADES = [
  { name: '灵', rank: 'rare', scale: 1 },
  { name: '玄', rank: 'epic', scale: 1.55 },
  { name: '天', rank: 'mythic', scale: 2.2 },
] as const;
export type RelicAffix = { id: keyof typeof REFORGE_AFFIXES; grade: 0 | 1 | 2 };
export type RelicAffixes = [RelicAffix, RelicAffix];
export const affixValue = (affix: RelicAffix) => REFORGE_AFFIXES[affix.id].value * REFORGE_GRADES[affix.grade].scale;

export const NATAL_UNLOCK_REALM = 2; // 筑基起可立本命道兵
export const MAX_WEAPON_FORGE_TIER: WeaponForgeTier = 3;

export const NATAL_FORGE_TIERS = [
  { tier: 0 as WeaponForgeTier, name: '凡器', short: '凡', scale: 1, essence: 0, stones: 0, spiritExp: 0,
    desc: '刚立下本命法宝，剑池温养速度提高。' },
  { tier: 1 as WeaponForgeTier, name: '灵宝', short: '灵', scale: 1.25, essence: 80, stones: 1000, spiritExp: 100,
    desc: '剑光升级，剑道达到 1 阶后洗练可锁定 1 条词条。' },
  { tier: 2 as WeaponForgeTier, name: '古宝', short: '古', scale: 1.55, essence: 245, stones: 9000, spiritExp: 400,
    desc: '本命法宝特效强化，这件法宝的器灵与铭文收益翻倍。' },
  { tier: 3 as WeaponForgeTier, name: '通天至宝', short: '通天', scale: 1.95, essence: 640, stones: 35000, spiritExp: 900,
    desc: '器灵化形自动助战破防；包里每多 1 件闲置同流派法宝，独立 +8% 剑伤。' },
] as const;

export const OVERFLOW_RELIC_ESSENCE = { rare: 8, epic: 18, mythic: 40 } as const;
export const DISSOLVE_RELIC_ESSENCE = { rare: 25, epic: 60, mythic: 140 } as const;

export const TECHNIQUE_MASTERY_RANKS = [
  { rank: 1, name: '入门', exp: 0, scale: 1 },
  { rank: 2, name: '小成', exp: 120, scale: 1.2 },
  { rank: 3, name: '大成', exp: 360, scale: 1.45 },
  { rank: 4, name: '圆满', exp: 840, scale: 1.75 },
  { rank: 5, name: '登峰造极', exp: 1680, scale: 2.15 },
] as const;

export interface TechniqueBranchSpec {
  name: string;
  desc: string;
  modifiers: StatModifier[];
  flags?: {
    poiseMult?: number;
    parryCdMult?: number;
    poisonCounter?: boolean;
    thunderExtra?: number;
    hpMult?: number;
    damageReduction?: number;
    swordIntentDrop?: number;
    healOnSkill?: number;
    shieldOnSkill?: boolean;
    dashCdMult?: number;
  };
}

export interface CoreTechniqueSecret {
  style: DuelStyle;
  apexSkillName: string;
  apexDesc: string;
  apexFlags: {
    extraProjectiles?: number;
    poiseBonus?: number;
    poisonRadius?: number;
    healFraction?: number;
    thunderStrikes?: number;
    formationPulseScale?: number;
    bodyWardBonus?: number;
    bodyShockPoise?: number;
    piercing?: boolean;
  };
  branches: Record<TechniqueBranchChoice, TechniqueBranchSpec>;
}

const m = (id: string, source: string, stat: StatId, bucket: StatModifier['bucket'], value: number): StatModifier =>
  ({ id, source, stat, bucket, value });

export const CORE_TECHNIQUE_SECRETS: Record<string, CoreTechniqueSecret> = {
  tech_qingyun_sword: {
    style: 'sword',
    apexSkillName: '青霄天剑阵',
    apexDesc: 'Q 战技化作 7 道青霄剑芒并附带 60% 额外破定与贯穿追击。',
    apexFlags: { extraProjectiles: 2, poiseBonus: .6, piercing: true },
    branches: {
      a: {
        name: '青霄剑雨',
        desc: '清屏高频：飞剑 +1、攻速 +25%，暴击引雷威力增强。',
        modifiers: [m('tb_qy_a1', '青霄剑雨', 'swordCount', 'flat', 1), m('tb_qy_a2', '青霄剑雨', 'swordAttackSpeed', 'additive', .25)],
      },
      b: {
        name: '一剑破天',
        desc: '巨剑破定：剑伤 ×1.30，擂台与妖王破定效率 +50%。主修至大成时化为斩岳近战。',
        modifiers: [m('tb_qy_b1', '一剑破天', 'swordDamage', 'more', 1.30)],
        flags: { poiseMult: 1.5 },
      },
    },
  },
  tech_sword_rain_intent: {
    style: 'sword',
    apexSkillName: '万剑归宗·极',
    apexDesc: 'Q 战技齐射 9 道归宗剑影并暴击破定，合击剑雨全面升维。',
    apexFlags: { extraProjectiles: 4, poiseBonus: .45, piercing: true },
    branches: {
      a: {
        name: '千锋连绵',
        desc: '剑意门槛 −2，飞剑攻速 +28%。',
        modifiers: [m('tb_sr_a1', '千锋连绵', 'swordAttackSpeed', 'additive', .28)],
        flags: { swordIntentDrop: 2 },
      },
      b: {
        name: '剑极诛绝',
        desc: '暴击威力 +45%，剑伤 ×1.22。',
        modifiers: [m('tb_sr_b1', '剑极诛绝', 'critMultiplier', 'flat', .45), m('tb_sr_b2', '剑极诛绝', 'swordDamage', 'more', 1.22)],
      },
    },
  },
  tech_jade_dragon: {
    style: 'sword',
    apexSkillName: '照胆龙吟',
    apexDesc: 'Q 战技化为贯穿青龙剑气，附带强力破定与真伤爆发。',
    apexFlags: { extraProjectiles: 2, poiseBonus: .55, piercing: true },
    branches: {
      a: {
        name: '青龙贯日',
        desc: '飞剑真伤 +12%，剑伤 ×1.20。',
        modifiers: [m('tb_jd_a1', '青龙贯日', 'swordTrueFraction', 'flat', .12), m('tb_jd_a2', '青龙贯日', 'swordDamage', 'more', 1.20)],
      },
      b: {
        name: '龙影分锋',
        desc: '暴击率 +10%，暴击威力 +40%。',
        modifiers: [m('tb_jd_b1', '龙影分锋', 'critChance', 'flat', .10), m('tb_jd_b2', '龙影分锋', 'critMultiplier', 'flat', .40)],
      },
    },
  },
  tech_poison_sutra: {
    style: 'poison',
    apexSkillName: '万毒蚀天域',
    apexDesc: 'Q 战技引爆超大蚀骨毒域并瞬间再叠毒煞，破定与毒伤跃升。',
    apexFlags: { poisonRadius: 138, poiseBonus: .5 },
    branches: {
      a: {
        name: '蚀骨毒域',
        desc: '毒伤 ×1.38，飞剑附毒与毒域伤害显著放大。主修至大成时化为千蛊瘟域。',
        modifiers: [m('tb_ps_a1', '蚀骨毒域', 'poisonDamageMultiplier', 'more', 1.38)],
      },
      b: {
        name: '毒甲反刺',
        desc: '受击减伤 +10%，弹反/受击反溅剧毒并加速聚怒。',
        modifiers: [m('tb_ps_b1', '毒甲反刺', 'poisonDamageMultiplier', 'more', 1.18)],
        flags: { damageReduction: .10, poisonCounter: true },
      },
    },
  },
  tech_toad_codex: {
    style: 'poison',
    apexSkillName: '三足蟾噬',
    apexDesc: 'Q 战技引爆剧毒同时吞噬生机回复 14% 气血并重创定力。',
    apexFlags: { poisonRadius: 120, healFraction: .14, poiseBonus: .45 },
    branches: {
      a: {
        name: '蟾毒吞天',
        desc: '毒伤 ×1.35，暴击率 +8%。',
        modifiers: [m('tb_tc_a1', '蟾毒吞天', 'poisonDamageMultiplier', 'more', 1.35), m('tb_tc_a2', '蟾毒吞天', 'critChance', 'flat', .08)],
      },
      b: {
        name: '金蟾蜕壳',
        desc: '护体气血 +25%，Q 战技回血 10%。',
        modifiers: [m('tb_tc_b1', '金蟾蜕壳', 'poisonDamageMultiplier', 'more', 1.15)],
        flags: { hpMult: 1.25, healOnSkill: .10 },
      },
    },
  },
  tech_ember_script: {
    style: 'thunder',
    apexSkillName: '赤帝天雷狱',
    apexDesc: 'Q 战技连续唤落 5 道紫霄劫雷并延长破招压制。',
    apexFlags: { thunderStrikes: 5, poiseBonus: .55 },
    branches: {
      a: {
        name: '焚天劫火',
        desc: '暴击威力 +60%，神通威力 ×1.25。',
        modifiers: [m('tb_es_a1', '焚天劫火', 'critMultiplier', 'flat', .60), m('tb_es_a2', '焚天劫火', 'ultimateDamageMultiplier', 'more', 1.25)],
      },
      b: {
        name: '连锁紫霄',
        desc: '落雷伤害 ×1.35，Q 战技额外追落 1 道天雷。',
        modifiers: [m('tb_es_b1', '连锁紫霄', 'thunderDamageMultiplier', 'more', 1.35)],
        flags: { thunderExtra: 1 },
      },
    },
  },
  tech_thunder_gate: {
    style: 'thunder',
    apexSkillName: '九霄开天门',
    apexDesc: 'Q 战技轰落 4 道破防天雷柱，破定效率翻倍。',
    apexFlags: { thunderStrikes: 4, poiseBonus: .85 },
    branches: {
      a: {
        name: '天门轰顶',
        desc: '落雷伤害 ×1.40，神通威力 ×1.30。',
        modifiers: [m('tb_tg_a1', '天门轰顶', 'thunderDamageMultiplier', 'more', 1.40), m('tb_tg_a2', '天门轰顶', 'ultimateDamageMultiplier', 'more', 1.30)],
      },
      b: {
        name: '雷步御风',
        desc: '暴击率 +12%，闪避冷却缩减 25%。',
        modifiers: [m('tb_tg_b1', '雷步御风', 'critChance', 'flat', .12)],
        flags: { dashCdMult: .75 },
      },
    },
  },
  tech_five_elements_cannon: {
    style: 'formation',
    apexSkillName: '周天星陨炮',
    apexDesc: 'Q 战技星轨阵眼高频连射（威力 ×1.65）并强力削定。',
    apexFlags: { formationPulseScale: 1.65, poiseBonus: .6 },
    branches: {
      a: {
        name: '周天齐射',
        desc: '星轨威力 ×1.38，吐纳灵气 +30%。',
        modifiers: [m('tb_fe_a1', '周天齐射', 'caveLaserDps', 'more', 1.38), m('tb_fe_a2', '周天齐射', 'qiPerSec', 'additive', .30)],
      },
      b: {
        name: '灵脉聚核',
        desc: '飞剑真伤 +10%，神识恢复 +35%。',
        modifiers: [m('tb_fe_b1', '灵脉聚核', 'swordTrueFraction', 'flat', .10), m('tb_fe_b2', '灵脉聚核', 'spiritPerSec', 'additive', .35)],
      },
    },
  },
  tech_earth_manual: {
    style: 'formation',
    apexSkillName: '坤元星陨阵',
    apexDesc: 'Q 战技落阵瞬间赐予护体灵盾并高频镇压定力。',
    apexFlags: { formationPulseScale: 1.5, poiseBonus: .7 },
    branches: {
      a: {
        name: '坤元镇压',
        desc: '星轨威力 ×1.35，擂台破定效率 +35%。',
        modifiers: [m('tb_em_a1', '坤元镇压', 'caveLaserDps', 'more', 1.35)],
        flags: { poiseMult: 1.35 },
      },
      b: {
        name: '厚土载物',
        desc: '护体气血 +28%，Q 战技附带 15% 护体灵盾。',
        modifiers: [m('tb_em_b1', '厚土载物', 'caveLaserDps', 'more', 1.15)],
        flags: { hpMult: 1.28, shieldOnSkill: true },
      },
    },
  },
  tech_moon_guard: {
    style: 'body',
    apexSkillName: '月阙金刚震',
    apexDesc: 'Q 战技金身延长并瞬间爆发镇岳震波，直接削减 30% 定力。',
    apexFlags: { bodyWardBonus: .8, bodyShockPoise: .30 },
    branches: {
      a: {
        name: '明月反震',
        desc: '弹反冷却 −25%，破定效率 +40%。',
        modifiers: [m('tb_mg_a1', '明月反震', 'swordDamage', 'more', 1.18)],
        flags: { parryCdMult: .75, poiseMult: 1.4 },
      },
      b: {
        name: '月华归真',
        desc: '飞剑真伤 +14%，受击减伤 +10%。',
        modifiers: [m('tb_mg_b1', '月华归真', 'swordTrueFraction', 'flat', .14)],
        flags: { damageReduction: .10 },
      },
    },
  },
};

export const GEAR_FOCUS_PATHS: ReadonlyArray<{ id: GearFocusPath; name: string; short: string; tip: string }> = [
  { id: 'solo', name: '一剑通天 · 单兵流', short: '单兵流', tip: '立本命道兵 → 炼魄喂至通天至宝 + 满星/双天品/六阶器灵' },
  { id: 'set', name: '古宝归阵 · 套装流', short: '套装流', tip: '追踪目标古宝套装 → 凑齐核心套装 + 套装平均六阶器灵' },
  { id: 'technique', name: '万法归宗 · 绝学流', short: '绝学流', tip: '定主修核心功法 → 悟至登峰造极(5重) + 激活功法合击' },
];

export const TECHNIQUE_COMBOS = [
  { id: 'sky_swords', name: '青霄万剑劫', pair: ['tech_qingyun_sword', 'tech_sword_rain_intent'], stat: 'swordDamage', scale: 1.48, effect: '飞剑伤害 +48%。' },
  { id: 'venom_field', name: '九幽蚀骨域', pair: ['tech_poison_sutra', 'tech_toad_codex'], stat: 'poisonDamageMultiplier', scale: 1.75, effect: '毒伤 +75%。' },
  { id: 'earth_stars', name: '星陨地脉阵', pair: ['tech_five_elements_cannon', 'tech_earth_manual'], stat: 'caveLaserDps', scale: 1.65, effect: '星轨光束伤害 +65%。' },
  { id: 'thunder_fire', name: '九霄焚天雷', pair: ['tech_ember_script', 'tech_thunder_gate'], stat: 'ultimateDamageMultiplier', scale: 1.9, effect: '神通大招伤害 +90%。' },
  { id: 'cloud_dragon', name: '游龙踏云式', pair: ['tech_cloud_step', 'tech_jade_dragon'], stat: 'swordAttackSpeed', scale: 1.4, effect: '飞剑攻速 +40%。' },
  { id: 'still_mind', name: '太虚照神光', pair: ['tech_taixu_heart', 'tech_quiet_light'], stat: 'spiritPerSec', scale: 1.55, effect: '神识恢复 +55%，攒怒更快。' },
  { id: 'guard_moon', name: '明月照金身', pair: ['tech_moon_guard', 'tech_earth_manual'], stat: 'swordTrueFraction', scale: 1.75, effect: '飞剑真实伤害 +75%。' },
  { id: 'viper_venom', name: '碧磷千劫', pair: ['tech_viper_heart', 'tech_poison_sutra'], stat: 'poisonDamageMultiplier', scale: 1.60, effect: '毒伤 +60%。' },
  { id: 'storm_pivot', name: '雷枢荡尘', pair: ['tech_storm_return', 'tech_sacred_pivot'], stat: 'thunderDamageMultiplier', scale: 1.65, effect: '落雷伤害 +65%。' },
  { id: 'immortal_sword', name: '太乙万剑天', pair: ['tech_immortal_blade', 'tech_sword_rain_intent'], stat: 'swordDamage', scale: 1.70, effect: '飞剑伤害 +70%。' },
] as const satisfies readonly { id: string; name: string; pair: readonly [string, string]; stat: StatId; scale: number; effect: string }[];

export const activeTechniqueCombos = (equipped: readonly string[]) =>
  TECHNIQUE_COMBOS.filter(({ pair }) => pair.every((id) => equipped.includes(id)));
