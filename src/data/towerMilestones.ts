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
  milestone(10, '换命签', '每次入幻境可多换签一次，灵草异变率 +10 个百分点', 5),
  milestone(20, '引灵骨', '灵气吐纳 +5%，器灵温养速度 +15%', 10),
  milestone(30, '驻岁沙', '闭关满效时长 +2 小时', 8),
  milestone(40, '琉璃灵壤', '灵田生长速度 +8%', 10),
  milestone(50, '琉璃炉心', '丹房炼制速度 +15%', 12),
  milestone(60, '照神莲', '神识回复 +8%', 15),
  milestone(70, '照剑青焰', '器灵温养额外 ×1.10', 18),
  milestone(80, '明王石偈', '离线综合产出 ×1.06', 24, 180),
  milestone(90, '九幽鳞衣', '灵草异变率再 +5 个百分点', 28, 320),
  milestone(100, '太虚界契', '离线综合产出额外 ×1.04', 32, 600),
];

export const ABYSS_TREASURE = {
  title: '深渊道印', boon: '累积离线加成，软上限后仍增长', essence: 900, source: 24,
} as const;
