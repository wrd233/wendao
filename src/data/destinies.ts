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
  {
    id: 'destiny_thunder_body', name: '雷劫道体', archetype: 'thunder',
    description: '落雷与老祖神通各自 ×1.65，引雷台耗材、入场神识与护雷神识 −30%。',
    modifiers: [
      { id: 'dst_tb_thunder', source: '命格·雷劫道体', stat: 'thunderDamageMultiplier', bucket: 'more', value: 1.65 },
      { id: 'dst_tb_ultimate', source: '命格·雷劫道体', stat: 'ultimateDamageMultiplier', bucket: 'more', value: 1.65 },
    ],
    bonuses: { refiningCost: .7 },
  },
  {
    id: 'destiny_pill_master', name: '丹道宗师', archetype: 'poison',
    description: '炼丹速度 ×1.5，正常试药或神识压炉成丹额外 +1 枚，神识底蕴 ×1.25。',
    modifiers: [{ id: 'dst_pm_spirit', source: '命格·丹道宗师', stat: 'spiritMax', bucket: 'more', value: 1.25 }],
    bonuses: { furnaceSpeed: 1.5, bonusPills: 1 },
  },
  {
    id: 'destiny_sect_ancestor', name: '万象老祖', archetype: 'formation',
    description: '香火合击与法相降临战力 ×1.35，分身游历耗时缩短 25%。',
    modifiers: [],
    bonuses: { sectFormation: 1.35, manifestationPower: 1.35, travelSpeed: 4 / 3 },
  },
  {
    id: 'destiny_year_walker', name: '岁华行者', archetype: 'universal',
    description: '离线满效时长 +6 小时，最高 24 小时；凝露转换效率 ×1.6，灵田异变率 +8 个百分点。',
    modifiers: [],
    bonuses: { offlineHours: 6, dewYield: 1.6, mutationChance: .08 },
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
    description: '每级永久增加 +80 神识底蕴与 +25% 溢出灵气的凝露转化效率。',
  },
  {
    id: 'dao_auto_meridian', name: '自动冲穴', maxLevel: 1, baseCost: 36, costMult: 1,
    description: '灵气够了就自动冲开已解锁前置的穴位，离线挂机同样生效。',
  },
  {
    id: 'dao_cave_blueprint', name: '保存洞府阵图', maxLevel: 1, baseCost: 48, costMult: 1,
    description: '跨世记住 5×5 洞府布局，下世筑基后可按当前灵石一键复原。',
  },
  {
    id: 'dao_offline_extend', name: '延长离线收益', maxLevel: 3, baseCost: 68, costMult: 1.75,
    description: '每级让离线满收益时长 +4 小时，离线扫荡掉率 ×1.12。',
  },
  {
    id: 'dao_sect_resonance', name: '宗门分身提速', maxLevel: 5, baseCost: 90, costMult: 1.7,
    description: '每级让宗门合击伤害和分身扫塔、游历速度永久 ×1.28。',
  },
  {
    id: 'dao_core_pouch', name: '多带星核', maxLevel: 1, baseCost: 55, costMult: 1,
    description: '轮回行囊永久多带 1 颗星核到下一世。',
  },
  {
    id: 'dao_curio_pouch', name: '多带奇珍', maxLevel: 1, baseCost: 55, costMult: 1,
    description: '轮回行囊永久多带 1 件奇珍到下一世。',
  },
];

export const DESTINY_MAP = Object.fromEntries(DESTINIES.map((d) => [d.id, d]));

export const DAO_UPGRADE_MAP = Object.fromEntries(DAO_UPGRADES.map((upgrade) => [upgrade.id, upgrade]));
export const daoUpgradeCost = (upgrade: DaoUpgradeConfig, level: number) => Math.floor(upgrade.baseCost * upgrade.costMult ** level);

export interface ActiveDestinySource {
  activeDestinyId: string | null;
  reincarnationArtifacts?: { owned?: { eternal_chronicle?: number } };
  reincarnationChronicle?: readonly { destinyId: string | null }[];
}

/**
 * 返回当前生效的全部先天命格：
 * - 常态下为当世 `activeDestinyId`（0 或 1 道）；
 * - 持有太古神器「轮回长生录（eternal_chronicle）」时，自动保留上一世命格并行生效（零存档字段扩张）。
 */
export function activeDestinies(state: ActiveDestinySource): DestinyConfig[] {
  const result: DestinyConfig[] = [];
  if (state.activeDestinyId && DESTINY_MAP[state.activeDestinyId]) {
    result.push(DESTINY_MAP[state.activeDestinyId]);
  }
  if ((state.reincarnationArtifacts?.owned?.eternal_chronicle ?? 0) >= 1 && state.reincarnationChronicle?.length) {
    for (let i = state.reincarnationChronicle.length - 1; i >= 0; i--) {
      const prevId = state.reincarnationChronicle[i]?.destinyId;
      if (prevId && prevId !== state.activeDestinyId && DESTINY_MAP[prevId]) {
        result.push(DESTINY_MAP[prevId]);
        break;
      }
    }
  }
  return result;
}

export function hasDestinyFlag(
  state: ActiveDestinySource,
  flag: keyof NonNullable<DestinyConfig['specialFlags']>,
): boolean {
  return activeDestinies(state).some((d) => !!d.specialFlags?.[flag]);
}

export function destinyBonuses(state: ActiveDestinySource): DestinyConfig['bonuses'] {
  const list = activeDestinies(state);
  if (list.length === 0) return undefined;
  if (list.length === 1) return list[0].bonuses;
  const merged: NonNullable<DestinyConfig['bonuses']> = {};
  let any = false;
  for (const d of list) {
    const b = d.bonuses;
    if (!b) continue;
    any = true;
    if (b.refiningCost !== undefined) merged.refiningCost = (merged.refiningCost ?? 1) * b.refiningCost;
    if (b.furnaceSpeed !== undefined) merged.furnaceSpeed = (merged.furnaceSpeed ?? 1) * b.furnaceSpeed;
    if (b.bonusPills !== undefined) merged.bonusPills = (merged.bonusPills ?? 0) + b.bonusPills;
    if (b.sectFormation !== undefined) merged.sectFormation = (merged.sectFormation ?? 1) * b.sectFormation;
    if (b.manifestationPower !== undefined) merged.manifestationPower = (merged.manifestationPower ?? 1) * b.manifestationPower;
    if (b.travelSpeed !== undefined) merged.travelSpeed = (merged.travelSpeed ?? 1) * b.travelSpeed;
    if (b.offlineHours !== undefined) merged.offlineHours = (merged.offlineHours ?? 0) + b.offlineHours;
    if (b.dewYield !== undefined) merged.dewYield = (merged.dewYield ?? 1) * b.dewYield;
    if (b.mutationChance !== undefined) merged.mutationChance = (merged.mutationChance ?? 0) + b.mutationChance;
  }
  return any ? merged : undefined;
}

export function sectResonance(level = 0) {
  return 1.28 ** level;
}
