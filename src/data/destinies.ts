import type { DestinyConfig } from '../types/game';

/**
 * 兵解转生 · 肉鸽先天命格（每世开局 3 选 1，彻底重塑当世流派重心）
 */
export const DESTINIES: DestinyConfig[] = [
  {
    id: 'destiny_toxic_body',
    name: '万毒圣体',
    archetype: 'poison',
    description: '丹毒不再降低突破成功率，且丹毒转化为战力的倍率直接 ×2.2，开局即走邪修无敌路！',
    modifiers: [{ id: 'dst_tox_m', source: '命格·万毒圣体', stat: 'poisonDamageMultiplier', bucket: 'more', value: 2.2 }],
    specialFlags: { toxicImmunityAndBoost: true },
  },
  {
    id: 'destiny_sword_fetus',
    name: '天生剑胎',
    archetype: 'sword',
    description: '天生亲和万剑：飞剑数量 +2、暴击率 +15%、飞剑伤害独立 ×1.5！',
    modifiers: [
      { id: 'dst_sw_c', source: '命格·天生剑胎', stat: 'swordCount', bucket: 'flat', value: 2 },
      { id: 'dst_sw_cr', source: '命格·天生剑胎', stat: 'critChance', bucket: 'flat', value: 0.15 },
      { id: 'dst_sw_d', source: '命格·天生剑胎', stat: 'swordDamage', bucket: 'more', value: 1.5 },
    ],
  },
  {
    id: 'destiny_five_elements',
    name: '先天五行灵体',
    archetype: 'formation',
    description: '洞府灵气产出独立 ×1.8，灵田生长速度 +80%，轻松打造核爆级五行大阵！',
    modifiers: [
      { id: 'dst_fe_q', source: '命格·五行灵体', stat: 'qiPerSec', bucket: 'more', value: 1.8 },
      { id: 'dst_fe_h', source: '命格·五行灵体', stat: 'herbGrowthSpeed', bucket: 'additive', value: 0.8 },
    ],
    specialFlags: { caveElementBoost: true },
  },
  {
    id: 'destiny_treasure_hunter',
    name: '气运掠夺者',
    archetype: 'universal',
    description: '秘境灵石与稀有古宝掉率翻倍（×2.0），快速点亮《万象仙录》图鉴！',
    modifiers: [{ id: 'dst_th_d', source: '命格·气运掠夺', stat: 'dropRateMultiplier', bucket: 'more', value: 2.0 }],
    specialFlags: { doubleDropRate: true },
  },
];

export interface DaoUpgradeConfig {
  id: string;
  name: string;
  maxLevel: number;
  baseCost: number;
  costMult: number;
  description: string;
}

export const DAO_UPGRADES: DaoUpgradeConfig[] = [
  {
    id: 'dao_clone_slot', name: '三心化身诀', maxLevel: 1, baseCost: 95, costMult: 1,
    description: '元婴期即可派遣第三具分身。化神本身也会开放第三席。',
  },
  {
    id: 'dao_qi_mult',
    name: '太初引灵诀',
    maxLevel: 10,
    baseCost: 5,
    costMult: 1.8,
    description: '每级使全灵气产出永久 ×1.35（跨世生效）。',
  },
  {
    id: 'dao_sword_mult',
    name: '历世剑魂',
    maxLevel: 10,
    baseCost: 6,
    costMult: 1.85,
    description: '每级使全飞剑与阵法伤害永久 ×1.30。',
  },
  {
    id: 'dao_spirit_cap',
    name: '紫府扩容',
    maxLevel: 8,
    baseCost: 5,
    costMult: 1.75,
    description: '每级永久增加 +80 神识上限与 +25% 离线岁月凝露转换效率。',
  },
];

export const DESTINY_MAP = Object.fromEntries(DESTINIES.map((d) => [d.id, d]));
