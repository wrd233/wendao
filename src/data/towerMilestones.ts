export interface TowerMilestone {
  wave: number;
  title: string;
  boon: string;
  stones?: number;
  dew?: number;
  essence?: number;
  source?: number;
}

export const TOWER_MILESTONES: readonly TowerMilestone[] = [
  { wave: 10, title: '换命签', boon: '每次入塔可换签 1 次，灵草异变率 +10 个百分点', stones: 710, dew: 5 },
  { wave: 20, title: '引灵骨', boon: '灵气吐纳 +5%，器灵温养速度 +15%', stones: 2180, dew: 10 },
  { wave: 30, title: '驻岁沙', boon: '闭关满效时长 +2 小时', stones: 2100, dew: 8 },
  { wave: 40, title: '琉璃灵壤', boon: '灵田生长速度 +8%', stones: 3200, dew: 10 },
  { wave: 50, title: '琉璃炉心', boon: '丹房炼制速度 +15%', stones: 4800, dew: 12 },
  { wave: 60, title: '照神莲', boon: '神识回复 +8%', stones: 7000, dew: 15 },
  { wave: 70, title: '照剑青焰', boon: '器灵温养额外 ×1.10', stones: 10_000, dew: 18 },
  { wave: 80, title: '明王石偈', boon: '离线综合产出 ×1.06', stones: 16_000, dew: 24, essence: 180 },
  { wave: 90, title: '九幽鳞衣', boon: '灵草异变率再 +5 个百分点', stones: 22_000, dew: 28, essence: 320 },
  { wave: 100, title: '太虚界契', boon: '离线综合产出额外 ×1.04', stones: 32_000, dew: 32, essence: 600 },
];

export const ABYSS_TREASURE = {
  title: '深渊道印', boon: '累积离线加成，软上限后仍增长', essence: 900, source: 24,
} as const;
