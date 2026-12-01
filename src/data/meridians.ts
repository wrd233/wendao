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
    x: 24,
    y: 66,
    parents: ['dantian'],
    qiCost: 35,
    description: '吐纳效率显著提升。',
    modifiers: [{ id: 'm_qi1', source: '灵海穴', stat: 'qiPerSec', bucket: 'flat', value: 6 }],
  },
  {
    id: 'qi_2',
    name: '涌泉脉',
    branch: 'qi',
    x: 20,
    y: 40,
    parents: ['qi_1'],
    qiCost: 140,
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
    qiCost: 45,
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
    qiCost: 180,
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
    x: 76,
    y: 66,
    parents: ['dantian'],
    qiCost: 40,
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
    x: 80,
    y: 40,
    parents: ['spirit_1'],
    qiCost: 160,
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
    qiCost: 320,
    description: '三脉贯通成小周天闭环！全灵气产出独立 ×1.6，飞剑伤害 ×1.35（筑基必备）。',
    modifiers: [
      { id: 'm_cyc_q', source: '小周天闭环', stat: 'qiPerSec', bucket: 'more', value: 1.6 },
      { id: 'm_cyc_s', source: '小周天闭环', stat: 'swordDamage', bucket: 'more', value: 1.35 },
    ],
  },
];
