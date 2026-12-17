import { orbit } from './skyOrbit';
import { starBenefit } from './starReading';
import { STAR_PALACES, TALENT_BRANCHES, TALENT_NODES, type TalentBranch, type TalentNode } from '../../../data/talents';

export type StarView = TalentBranch | 'constellations';
export const compass = ['path', ...STAR_PALACES] as const;
export type CompassId = typeof compass[number];
export const BRANCH_STYLE: Record<TalentBranch, { short: string; pigment: string; rune: string }> = {
  path: { short: '大道', pigment: '#f4ce8b', rune: '道' },
  cave: { short: '洞天', pigment: '#8adacc', rune: '阵' },
  sword: { short: '剑道', pigment: '#dee6f5', rune: '剑' },
  alchemy: { short: '丹毒', pigment: '#edb692', rune: '丹' },
  fortune: { short: '天机', pigment: '#f3d294', rune: '机' },
  spirit: { short: '神念', pigment: '#c9b9f6', rune: '念' },
  body: { short: '体修', pigment: '#efaba1', rune: '体' },
  thunder: { short: '雷火', pigment: '#9fbff2', rune: '雷' },
  outer: { short: '辅星', pigment: '#b9c9ed', rune: '垣' },
  hybrid: { short: '跨系融合', pigment: '#a2dacb', rune: '合' },
};

// One unbroken stream rather than a chain of tiny points across the phone.
// Fork addresses are the original (x,y) seats. These are drawing positions,
// never prerequisites; the lines come from the actual rule graph below.
const stream = [[15, 19], [45, 14], [77, 19], [86, 48], [54, 47], [23, 49], [14, 78], [45, 83], [78, 77]];
const house: Record<string, number[]> = {
  '5:50': [16, 7], '16:26': [46, 8], '16:74': [76, 7],
  '31:26': [39, 21], '31:74': [23, 34], '43:50': [20, 47],
  '30:3': [63, 24], '30:97': [87, 23],
  '52:26': [71, 43], '52:74': [30, 59], '61:50': [51, 66],
  '77:26': [13, 78], '77:74': [87, 78], '77:50': [37, 80],
  '92:74': [63, 80], '96:50': [50, 94],
};

function plot(node: TalentNode, index: number, count: number) {
  if (node.branch === 'hybrid') return orbit(index, count, 38);
  if (node.branch === 'outer') return { x: node.x, y: node.y };
  const [x, y] = node.branch === 'path' ? stream[index] : house[node.x + ':' + node.y];
  return { x, y };
}

function region(id: TalentBranch) {
  const nodes = TALENT_NODES.filter(node => node.branch === id);
  // 星图的下一步和点开后的详签共用短句。只替换画面副本，不污染真实星印表。
  const points = nodes.map((node, i) => ({
    node: { ...node, description: node.id === 'body_rage' ? '以 30% 气血上限换暴伤和吸血。' : starBenefit(node) },
    ...plot(node, i, nodes.length),
  }));
  return points.map(point => ({
    ...point,
    parents: points.filter(({ node }) => point.node.requires === node.id || point.node.requiresAny?.includes(node.id)),
  }));
}

export const branchMap = Object.fromEntries(
  (Object.keys(TALENT_BRANCHES) as TalentBranch[]).map(id => [id, region(id)]),
) as Record<TalentBranch, ReturnType<typeof region>>;
