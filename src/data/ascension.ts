import type { GameState } from '../types/game';

export const ASCENSION_CODEX_ID = 'codex_event_ascension';

export const ASCENSION_RITE = {
  name: '九霄飞升仙劫',
  phases: ['叩玄门', '照心劫', '开仙门'],
  lightning: [17, 19, 21, 24, 26, 29, 33, 38, 46],
  baseHp: 132,
  spiritCost: 48,
  failedQiFraction: .08,
} as const;

export interface ImmortalTalentConfig {
  id: string;
  name: string;
  description: string;
  baseCost: number;
  maxRank: number;
}

export const IMMORTAL_TALENTS: readonly ImmortalTalentConfig[] = [
  { id: 'primordial_memory', name: '永久自动冲穴', baseCost: 14, maxRank: 1,
    description: '永久生效：在线和离线时，灵气够了就自动冲开穴位。' },
  { id: 'everlasting_chart', name: '永久保存阵图', baseCost: 16, maxRank: 1,
    description: '永久生效：新开洞府后，可按上次保存的阵图一键复原建筑。' },
  { id: 'mortal_tide', name: '返照人间', baseCost: 12, maxRank: 10,
    description: '每级让下界灵气产出倍率 +1.2（1 级就是 ×2.2）。' },
  { id: 'fourth_heaven', name: '提前四法则槽', baseCost: 22, maxRank: 1,
    description: '大乘期就提前解锁第 4 个法则槽（合体期保持 2 个）。' },
  { id: 'heavenly_garden', name: '上界仙田', baseCost: 18, maxRank: 1,
    description: '解锁上界灵草种子，并提高灵田变异出仙草的概率。' },
  { id: 'treasure_luck', name: '仙宝掉率', baseCost: 20, maxRank: 6,
    description: '每级提高深渊妖王和离线扫荡掉落上界仙宝的概率。' },
  { id: 'dao_divination', name: '自动产道韵', baseCost: 17, maxRank: 8,
    description: '每级每小时自动产出 7.2 点道韵，在线和离线都结算。' },
  { id: 'immortal_vigor', name: '不朽仙体', baseCost: 18, maxRank: 20,
    description: '每级让飞剑、星轨、香火、雷法伤害 +28%，同时加进塔血量。' },
];

export const IMMORTAL_TALENT_MAP: Readonly<Record<string, ImmortalTalentConfig>> =
  Object.fromEntries(IMMORTAL_TALENTS.map((talent) => [talent.id, talent]));

export function immortalTalentRank(state: Pick<GameState, 'immortalTalents'>, id: string): number {
  return state.immortalTalents[id] ?? 0;
}
