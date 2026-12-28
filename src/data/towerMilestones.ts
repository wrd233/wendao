import { migrateLegacyFloorToGrandStage } from './grandTower';

export interface TowerMilestone {
  wave: number;
  title: string;
  boon: string;
  stones?: number;
  dew?: number;
  essence?: number;
  source?: number;
}

function milestone(wave: number, title: string, boon: string, dew: number, essence?: number): TowerMilestone {
  return { wave, title, boon, dew, ...(essence === undefined ? {} : { essence }) };
}

export const TOWER_MILESTONES: readonly TowerMilestone[] = [
  milestone(10, '重抽命签', '每次进幻境多 1 次免费换签，灵草变异率 +10%', 5),
  milestone(20, '聚灵宝骨', '灵气产出 +5%，器灵温养速度 +15%', 10),
  milestone(30, '延寿时沙', '离线满收益时长 +2 小时', 8),
  milestone(40, '灵田肥土', '灵田生长速度 +8%', 10),
  milestone(50, '聚火炉心', '丹房炼丹速度 +15%', 12),
  milestone(60, '养神灵莲', '神识恢复速度 +8%', 15),
  milestone(70, '养剑灵火', '器灵温养速度额外 ×1.10', 18),
  milestone(80, '护体金碑', '离线综合产出 ×1.06', 24, 180),
  milestone(90, '变异灵衣', '灵草变异率再 +5%', 28, 320),
  milestone(100, '离线仙符', '离线综合产出额外 ×1.04', 32, 600),
];

export const ABYSS_TREASURE = {
  title: '深渊仙印', boon: '持续累加离线加成，过了软上限依然增长', essence: 900, source: 24,
} as const;

// The old wave is the permanent privilege identity, independent of the new trigger.
export const GRAND_TOWER_MILESTONES = TOWER_MILESTONES.map(m =>
  ({ ...m, legacyId: m.wave, wave: migrateLegacyFloorToGrandStage(m.wave) }));
