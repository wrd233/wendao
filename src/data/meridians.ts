import type { AttributeId } from '../types/attributes';
import type { StatId } from '../types/modifiers';
import type { MeridianNodeConfig } from '../types/game';

/**
 * 经脉周天节点图（V1 精简 9 穴位闭环，坐标基于 100×100 SVG 视口）
 */
export const MERIDIAN_NODES: MeridianNodeConfig[] = [
  {
    id: 'dantian',
    name: '气海丹田',
    branch: 'root',
    x: 50,
    y: 86,
    parents: [],
    qiCost: 0,
    description: '灵气之源，自动汲取天地稀薄灵气。',
    modifiers: [{ id: 'm_dantian', source: '气海丹田', stat: 'qiPerSec', bucket: 'flat', value: 4 }],
  },
  // 吐纳支脉（左）
  {
    id: 'qi_1',
    name: '灵海穴',
    branch: 'qi',
    x: 17,
    y: 66,
    parents: ['dantian'],
    qiCost: 70,
    description: '吐纳基础灵气 +9/s。',
    modifiers: [{ id: 'm_qi1', source: '灵海穴', stat: 'qiPerSec', bucket: 'flat', value: 9 }],
  },
  {
    id: 'qi_2',
    name: '涌泉脉',
    branch: 'qi',
    x: 17,
    y: 40,
    parents: ['qi_1'],
    qiCost: 420,
    description: '灵气流速额外增加 +45%。',
    modifiers: [{ id: 'm_qi2', source: '涌泉脉', stat: 'qiPerSec', bucket: 'additive', value: 0.45 }],
  },
  // 剑心支脉（中）
  {
    id: 'sword_1',
    name: '剑骨穴',
    branch: 'sword',
    x: 50,
    y: 62,
    parents: ['dantian'],
    qiCost: 140,
    description: '飞剑基础威力 +8，并凝聚第 2 柄灵剑。',
    modifiers: [
      { id: 'm_sw1_d', source: '剑骨穴', stat: 'swordDamage', bucket: 'flat', value: 8 },
      { id: 'm_sw1_c', source: '剑骨穴', stat: 'swordCount', bucket: 'flat', value: 1 },
    ],
  },
  {
    id: 'sword_2',
    name: '锋芒脉',
    branch: 'sword',
    x: 50,
    y: 38,
    parents: ['sword_1'],
    qiCost: 540,
    description: '飞剑攻速 +30%，暴击率 +10%。',
    modifiers: [
      { id: 'm_sw2_s', source: '锋芒脉', stat: 'swordAttackSpeed', bucket: 'additive', value: 0.3 },
      { id: 'm_sw2_cr', source: '锋芒脉', stat: 'critChance', bucket: 'flat', value: 0.1 },
    ],
  },
  // 悟道神识支脉（右）
  {
    id: 'spirit_1',
    name: '印堂穴',
    branch: 'spirit',
    x: 83,
    y: 66,
    parents: ['dantian'],
    qiCost: 120,
    description: '开启神识温养，神识回复 +1.5/s，上限 +25。',
    modifiers: [
      { id: 'm_sp1_r', source: '印堂穴', stat: 'spiritPerSec', bucket: 'flat', value: 1.5 },
      { id: 'm_sp1_m', source: '印堂穴', stat: 'spiritMax', bucket: 'flat', value: 25 },
    ],
  },
  {
    id: 'spirit_2',
    name: '泥丸宫',
    branch: 'spirit',
    x: 83,
    y: 40,
    parents: ['spirit_1'],
    qiCost: 480,
    description: '神识底蕴 +60，炼丹品质与神识压炉效率提升。',
    modifiers: [
      { id: 'm_sp2_m', source: '泥丸宫', stat: 'spiritMax', bucket: 'flat', value: 60 },
      { id: 'm_sp2_a', source: '泥丸宫', stat: 'alchemyQualityBonus', bucket: 'flat', value: 0.15 },
    ],
  },
  // 周天汇聚节点（顶部）
  {
    id: 'small_cycle',
    name: '百会·小周天',
    branch: 'cycle',
    x: 50,
    y: 16,
    parents: ['qi_2', 'sword_2', 'spirit_2'],
    qiCost: 960,
    description: '三脉贯通成小周天闭环！全灵气产出独立 ×1.6，飞剑伤害 ×1.35（筑基必备）。',
    modifiers: [
      { id: 'm_cyc_q', source: '小周天闭环', stat: 'qiPerSec', bucket: 'more', value: 1.6 },
      { id: 'm_cyc_s', source: '小周天闭环', stat: 'swordDamage', bucket: 'more', value: 1.35 },
    ],
  },
  {
    id: 'mingmen', name: '命门穴', branch: 'cycle', x: 83, y: 16, parents: ['small_cycle'], qiCost: 1840,
    description: '小周天后开命门，补益护体根骨。', modifiers: [],
  },
];


type MeridianRow = readonly [string, string, number, AttributeId, StatId, number, string[]];
const REGULAR_ROWS: readonly MeridianRow[] = [
  ['taiyin_hand', '手太阴少商', 600, 'spiritSense', 'spiritPerSec', 1.12, ['small_cycle']],
  ['yangming_hand', '手阳明商阳', 760, 'swordDao', 'swordAttackSpeed', 1.12, ['taiyin_hand']],
  ['taiyin_foot', '足太阴隐白', 950, 'qiPower', 'qiPerSec', 1.15, ['small_cycle']],
  ['yangming_foot', '足阳明厉兑', 1100, 'physique', 'swordDamage', 1.12, ['taiyin_foot']],
  ['shaoyin', '手足少阴', 1450, 'karmaBane', 'thunderDamageMultiplier', 1.18, ['yangming_hand', 'yangming_foot']],
  ['jueyin', '手足厥阴', 1800, 'fortune', 'dropRateMultiplier', 1.12, ['shaoyin']],
];
const EXTRA_ROWS: readonly MeridianRow[] = [
  ['chong_dai', '冲脉·带脉', 4600, 'physique', 'swordDamage', 1.16, ['jueyin']],
  ['yang_qiao', '阴阳跷脉', 6200, 'swordDao', 'swordAttackSpeed', 1.18, ['chong_dai']],
  ['yin_wei', '阴阳维脉', 7800, 'spiritSense', 'spiritMax', 1.25, ['chong_dai']],
  ['great_cycle', '任督·大周天', 9500, 'qiPower', 'qiPerSec', 1.25, ['yang_qiao', 'yin_wei']],
];

function expandedMeridians(rows: readonly MeridianRow[], realm: number, group: 'regular' | 'extraordinary') {
  return rows.map(([id, name, qiCost, attribute, stat, value, parents], i) => ({
    id, name, qiCost: qiCost * (group === 'regular' ? 3 : 4), parents, attribute, realm, group, branch: 'cycle' as const,
    x: 25 + i % 2 * 50, y: 82 - Math.floor(i / 2) * 28,
    description: '打通后直接放大对应六维属性与基础产出/战力。',
    modifiers: [{ id, source: name, stat, value, bucket: 'more' as const }],
  }));
}
export const REGULAR_MERIDIANS = expandedMeridians(REGULAR_ROWS, 1, 'regular');
export const EXTRAORDINARY_MERIDIANS = expandedMeridians(EXTRA_ROWS, 2, 'extraordinary');
export const GREATER_MERIDIANS = [...REGULAR_MERIDIANS, ...EXTRAORDINARY_MERIDIANS];
export const ALL_MERIDIANS: MeridianNodeConfig[] = [...MERIDIAN_NODES, ...GREATER_MERIDIANS];
export const GREATER_MERIDIAN_ROUTES = {
  sword: { name: '剑脉行气', description: '飞剑攻速 ×1.32，额外 +10% 无视护甲真伤。', bonuses: [['swordAttackSpeed', 'more', 1.32], ['swordTrueFraction', 'flat', .10]] },
  gathering: { name: '聚灵行气', description: '灵气产出 ×1.38，神识回复 ×1.25（挂机破境首选）。', bonuses: [['qiPerSec', 'more', 1.38], ['spiritPerSec', 'more', 1.25]] },
  body: { name: '霸体行气', description: '气血上限 ×1.23，再加 8% 常驻减伤（扛高压妖王首选）。', bonuses: [] },
  thunder: { name: '雷神行气', description: '雷伤 ×1.45、大招伤害 ×1.20，神通充能加快 25%。', bonuses: [['thunderDamageMultiplier', 'more', 1.45], ['ultimateDamageMultiplier', 'more', 1.20]] },
} as const;
export type GreaterMeridianRoute = keyof typeof GREATER_MERIDIAN_ROUTES;
