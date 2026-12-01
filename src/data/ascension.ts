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
  { id: 'primordial_memory', name: '太初道忆', baseCost: 14, maxRank: 1,
    description: '前世道忆常驻。修行和闭关时，灵气足够便自动冲开穴位。' },
  { id: 'everlasting_chart', name: '不灭阵图', baseCost: 16, maxRank: 1,
    description: '阵图铭心常驻。开辟洞府后，可按阵图与现有灵石一键复阵。' },
  { id: 'mortal_tide', name: '返照人间', baseCost: 12, maxRank: 10,
    description: '每阶使下界吐纳独立倍率增加 1.2，初阶即为 ×2.2。' },
  { id: 'fourth_heaven', name: '四象天轮', baseCost: 22, maxRank: 1,
    description: '大乘即可启用第四法则槽，合体仍有两槽。' },
  { id: 'heavenly_garden', name: '九天种庭', baseCost: 18, maxRank: 1,
    description: '解锁上界灵田种子，并使灵田更容易异变出仙草。' },
  { id: 'treasure_luck', name: '先天仙藏', baseCost: 20, maxRank: 6,
    description: '每阶提升深渊首领和闭关扫荡的额外太古仙宝掉率。' },
  { id: 'dao_divination', name: '太乙推演', baseCost: 17, maxRank: 8,
    description: '每阶每小时推演 7.2 道韵。在线与满效闭关均可结算。' },
  { id: 'immortal_vigor', name: '不朽道体', baseCost: 18, maxRank: 20,
    description: '每阶增加 28% 飞剑、星轨、香火及焰雷伤害，同时增强入塔气血。' },
];

export const IMMORTAL_TALENT_MAP: Readonly<Record<string, ImmortalTalentConfig>> =
  Object.fromEntries(IMMORTAL_TALENTS.map((talent) => [talent.id, talent]));

export function immortalTalentRank(state: Pick<GameState, 'immortalTalents'>, id: string): number {
  return state.immortalTalents[id] ?? 0;
}
