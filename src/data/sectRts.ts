import { SPIRIT_ROOTS, VEIN_MAP } from './sect';

export type RtsSide = 'player' | 'enemy';
export type RtsOwner = RtsSide | 'neutral';
export type RtsRoot = keyof typeof SPIRIT_ROOTS;
export type RtsNodeKind = 'camp' | 'tower' | 'shrine' | 'pass' | 'portal';
export type RtsAi = 'rusher' | 'turtle' | 'flanker';
export type RtsRatio = 0.25 | 0.5 | 1;
export type RtsSkill = 'minor' | 'major';
export type RtsBonus = 0 | 0.10 | 0.15;

interface RtsNodeSetup {
  id: string;
  name: string;
  kind: RtsNodeKind;
  x: number;
  y: number;
  troops: number;
  owner?: RtsSide;
  hq?: true;
}

type RtsRoad = readonly [from: string, to: string];

interface RtsMap {
  defaultAi: RtsAi;
  tactic: string;
  nodes: readonly RtsNodeSetup[];
  roads: readonly RtsRoad[];
  portal?: RtsRoad;
}

export const RTS_MAPS = {
  jade_spring: {
    defaultAi: 'rusher',
    tactic: '抢占兵营增产，再从两路夹击敌方前哨。',
    nodes: [
      { id: 'home', name: '我方祖庭', kind: 'camp', x: 13, y: 70, troops: 29, owner: 'player', hq: true },
      { id: 'west', name: '松风营', kind: 'camp', x: 34, y: 32, troops: 7 },
      { id: 'east', name: '听泉营', kind: 'camp', x: 62, y: 72, troops: 8 },
      { id: 'shrine', name: '玉壶神坛', kind: 'shrine', x: 40, y: 76, troops: 7 },
      { id: 'tower', name: '照影剑塔', kind: 'tower', x: 65, y: 29, troops: 10 },
      { id: 'enemy', name: '敌方前哨', kind: 'camp', x: 86, y: 52, troops: 27, owner: 'enemy', hq: true },
    ],
    roads: [['home', 'west'], ['home', 'shrine'], ['west', 'shrine'], ['west', 'tower'], ['shrine', 'east'], ['tower', 'east'], ['tower', 'enemy'], ['east', 'enemy']],
  },
  dragon_crown: {
    defaultAi: 'turtle',
    tactic: '关隘难以强攻。占住神坛，或沿北线绕过关隘。',
    nodes: [
      { id: 'home', name: '我方祖庭', kind: 'camp', x: 13, y: 66, troops: 31, owner: 'player', hq: true },
      { id: 'west', name: '藏锋营', kind: 'camp', x: 24, y: 28, troops: 8 },
      { id: 'pass', name: '古渡关隘', kind: 'pass', x: 49, y: 50, troops: 14 },
      { id: 'shrine', name: '龙首神坛', kind: 'shrine', x: 45, y: 81, troops: 8 },
      { id: 'tower', name: '龙脊剑塔', kind: 'tower', x: 54, y: 19, troops: 11 },
      { id: 'east', name: '鸣沙营', kind: 'camp', x: 74, y: 69, troops: 10 },
      { id: 'enemy', name: '敌方前哨', kind: 'camp', x: 86, y: 33, troops: 30, owner: 'enemy', hq: true },
    ],
    roads: [['home', 'west'], ['home', 'shrine'], ['west', 'pass'], ['west', 'tower'], ['pass', 'shrine'], ['pass', 'east'], ['shrine', 'east'], ['tower', 'enemy'], ['east', 'enemy']],
  },
  cloud_seat: {
    defaultAi: 'flanker',
    tactic: '双坛能快速蓄香火，留兵守住后方神坛。',
    nodes: [
      { id: 'home', name: '我方祖庭', kind: 'camp', x: 12, y: 52, troops: 30, owner: 'player', hq: true },
      { id: 'west', name: '归云营', kind: 'camp', x: 33, y: 23, troops: 8 },
      { id: 'south', name: '伏鹤营', kind: 'camp', x: 36, y: 83, troops: 8 },
      { id: 'lower', name: '栖鹤神坛', kind: 'shrine', x: 35, y: 51, troops: 7 },
      { id: 'upper', name: '飞仙神坛', kind: 'shrine', x: 62, y: 23, troops: 9 },
      { id: 'tower', name: '断云剑塔', kind: 'tower', x: 62, y: 56, troops: 11 },
      { id: 'east', name: '踏霞营', kind: 'camp', x: 70, y: 83, troops: 9 },
      { id: 'enemy', name: '敌方前哨', kind: 'camp', x: 87, y: 43, troops: 30, owner: 'enemy', hq: true },
    ],
    roads: [['home', 'west'], ['home', 'lower'], ['home', 'south'], ['west', 'upper'], ['lower', 'upper'], ['lower', 'tower'], ['south', 'lower'], ['south', 'east'], ['upper', 'enemy'], ['tower', 'enemy'], ['east', 'enemy']],
  },
  nine_horizons: {
    defaultAi: 'flanker',
    tactic: '占住残阵即可直取敌后，也要守住己方祖庭。',
    nodes: [
      { id: 'home', name: '我方祖庭', kind: 'camp', x: 12, y: 54, troops: 33, owner: 'player', hq: true },
      { id: 'west', name: '河洛营', kind: 'camp', x: 23, y: 25, troops: 8 },
      { id: 'pass', name: '古渡关隘', kind: 'pass', x: 44, y: 20, troops: 12 },
      { id: 'shrine', name: '祖脉神坛', kind: 'shrine', x: 37, y: 53, troops: 8 },
      { id: 'portal', name: '残破传送阵', kind: 'portal', x: 26, y: 81, troops: 10 },
      { id: 'tower', name: '镇脉剑塔', kind: 'tower', x: 64, y: 54, troops: 10 },
      { id: 'east', name: '沧溟营', kind: 'camp', x: 55, y: 82, troops: 8 },
      { id: 'north', name: '北岭前哨', kind: 'camp', x: 83, y: 26, troops: 19, owner: 'enemy', hq: true },
      { id: 'enemy', name: '敌后前哨', kind: 'camp', x: 86, y: 78, troops: 17, owner: 'enemy', hq: true },
    ],
    roads: [['home', 'west'], ['home', 'shrine'], ['home', 'portal'], ['west', 'pass'], ['pass', 'north'], ['pass', 'tower'], ['shrine', 'tower'], ['shrine', 'east'], ['portal', 'east'], ['tower', 'north'], ['tower', 'enemy'], ['east', 'enemy']],
    portal: ['portal', 'enemy'],
  },
} as const satisfies Record<string, RtsMap>;

export type RtsMapId = keyof typeof RTS_MAPS;
export const RTS_MAP_IDS = Object.keys(RTS_MAPS) as RtsMapId[];
export const rtsMapName = (id: RtsMapId) => VEIN_MAP[id].name;
export const RTS_AI_LABELS: Record<RtsAi, string> = { rusher: '快攻', turtle: '固守', flanker: '奇袭' };
export const RTS_NODE_LABELS: Record<RtsNodeKind, string> = {
  camp: '兵营', tower: '剑意塔', shrine: '灵脉神坛', pass: '古渡关隘', portal: '残破传送阵',
};
export const RTS_NODES = {
  camp: { capacity: [35, 55, 85], production: [1.1, 1.7, 2.5], upgrade: [14, 28], defense: [1, 1, 1] },
  tower: { capacity: [40, 40], production: [0, 0], upgrade: [18], defense: [1.25, 1.25] },
  shrine: { capacity: [35], production: [0], upgrade: [], defense: [1] },
  pass: { capacity: [60, 60], production: [0.5, 0.5], upgrade: [20], defense: [1.4, 1.55] },
  portal: { capacity: [30], production: [0], upgrade: [], defense: [1] },
} satisfies Record<RtsNodeKind, { capacity: number[]; production: number[]; upgrade: number[]; defense: number[] }>;

export const RTS_TOWER = { range: 24, intervals: [1.2, 0.8], conversionCost: 16 };
export const RTS_SKILLS = { minor: { cost: 45, cooldown: 12 }, major: { cost: 100, cooldown: 28 } };
export const RTS_FAITH_CAP = 120;

export const RTS_COMMANDERS = {
  fire: { minor: '炎锋突进', major: '焚城剑雨', passive: '全军移速 +16%', minorTip: '点选己方行军：4 秒加速，破城 +20%', majorTip: '点选敌方据点：削减 28% 驻军，至少 8 兵' },
  metal: { minor: '庚金破甲', major: '万剑归巢', passive: '合围倍率 1.45 倍', minorTip: '点选敌方塔或关隘：失效 5 秒', majorTip: '己方所有兵营立即增援 7 兵' },
  earth: { minor: '磐石固守', major: '移山填脉', passive: '升阶与改塔兵耗 −22%', minorTip: '点选己方据点：无敌 6 秒', majorTip: '点选可升阶的己方据点：免费升 1 阶' },
  water: { minor: '玄冰封道', major: '沧澜倒卷', passive: '来犯部队攻城损耗 +12%', minorTip: '点选敌方据点：停产、禁发兵 6 秒', majorTip: '敌方全体行军折损 35%，减速 50% 持续 5 秒' },
  wood: { minor: '青木催生', major: '枯荣逆转', passive: '己方兵营产兵 +14%', minorTip: '点选己方据点：产兵翻倍 6 秒', majorTip: '点选己方据点：召回全场近 6 秒阵亡兵力的 35%' },
} satisfies Record<RtsRoot, { minor: string; major: string; passive: string; minorTip: string; majorTip: string }>;

export const RTS_ROOTS = Object.keys(RTS_COMMANDERS) as RtsRoot[];
export const rtsRootName = (root: RtsRoot) => SPIRIT_ROOTS[root].name;

export function rtsMap(id: RtsMapId): RtsMap {
  return RTS_MAPS[id];
}
