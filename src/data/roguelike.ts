import type { RoguelikeBoon } from '../types/combat';

export const ROGUELIKE_BOONS: RoguelikeBoon[] = [
  {
    id: 'boon_extra_sword',
    name: '分影化剑',
    rarity: 'rare',
    archetype: 'sword',
    description: '本局秘境飞剑数量 +2，飞剑攻速 +20%。',
    effect: { swordCountFlat: 2, swordSpeedAdditive: 0.2 },
  },
  {
    id: 'boon_crit_edge',
    name: '太阿锋锐',
    rarity: 'common',
    archetype: 'sword',
    description: '暴击率 +15%，暴击伤害倍率 +0.6。',
    effect: { critChanceFlat: 0.15, critMultFlat: 0.6 },
  },
  {
    id: 'boon_thunder_chain',
    name: '紫霄剑雷印',
    rarity: 'epic',
    archetype: 'sword',
    description: '激活暴击落雷与雷击叠剑意，飞剑伤害独立 ×1.35。',
    effect: { swordDamageMore: 1.35, triggerKey: 'crit_spawn_thunder' },
  },
  {
    id: 'boon_toxic_nova',
    name: '蚀心毒爆符',
    rarity: 'epic',
    archetype: 'poison',
    description: '丹毒转化倍率额外 ×1.75，击杀敌人必定引爆范围毒煞！',
    effect: { poisonMultMore: 1.75, triggerKey: 'poison_explode_spread' },
  },
  {
    id: 'boon_cave_overdrive',
    name: '地脉超频阵眼',
    rarity: 'epic',
    archetype: 'formation',
    description: '洞府灵脉光束伤害独立 ×2.0，无视高护甲妖兽减伤。',
    effect: { caveLaserMore: 2.0 },
  },
  {
    id: 'boon_heavenly_might',
    name: '金丹威压',
    rarity: 'mythic',
    archetype: 'universal',
    description: '全飞剑伤害独立 ×1.6，暴击率 +12%，攻速 +35%。',
    effect: { swordDamageMore: 1.6, critChanceFlat: 0.12, swordSpeedAdditive: 0.35 },
  },
];

/**
 * 锁妖塔分段规则词缀（控速防单一流派无脑打穿全场）
 */
export interface TowerSegmentRule {
  minWave: number;
  maxWave: number;
  title: string;
  description: string;
  armorReduction: number; // 0..1 物理飞剑减伤（真伤/毒爆/灵脉光束无视）
  poisonResist: number; // 0..1 毒伤减免
}

export const TOWER_SEGMENTS: TowerSegmentRule[] = [
  {
    minWave: 1,
    maxWave: 10,
    title: '青冥外域',
    description: '妖兽无特殊法则，适合任意流派试剑与收集初始灵草。',
    armorReduction: 0,
    poisonResist: 0,
  },
  {
    minWave: 11,
    maxWave: 20,
    title: '玄铁重甲域',
    description: '妖兽护甲极厚（普通剑伤 -45%），【丹毒真伤】与【洞府灵脉炮】可降维碾压！',
    armorReduction: 0.45,
    poisonResist: 0,
  },
  {
    minWave: 21,
    maxWave: 35,
    title: '净世琉璃域',
    description: '佛光净毒（毒伤 -60%），【万剑高频暴击引雷】与【星轨炮】大显神威！',
    armorReduction: 0.15,
    poisonResist: 0.6,
  },
  {
    minWave: 36,
    maxWave: 999,
    title: '太古混沌渊',
    description: '全法则高压，唯有跨世道果、多图鉴羁绊与完美构筑方可争锋。',
    armorReduction: 0.35,
    poisonResist: 0.35,
  },
];

export function getTowerSegment(wave: number): TowerSegmentRule {
  return (
    TOWER_SEGMENTS.find((s) => wave >= s.minWave && wave <= s.maxWave) ??
    TOWER_SEGMENTS[TOWER_SEGMENTS.length - 1]
  );
}
