import type { RealmConfig } from '../types/game';

/**
 * 境界配置表（V1 完整跑通：炼气 → 筑基 → 金丹 → 元婴 → 化神门槛）
 * Codex 后续可在此平滑追加 化神中后期 / 炼虚 / 合体 / 大乘 / 飞升上界。
 */
export const REALMS: RealmConfig[] = [
  {
    id: 'qi_1',
    index: 0,
    name: '炼气初期',
    stageLabel: '凡胎初醒',
    description: '初引天地灵气入体，点亮经脉、试剑林间。',
    qiCap: 200,
    spiritCapBonus: 30,
    breakthroughReq: { qi: 150, spiritMin: 0 },
    unlocksSystems: ['meridian', 'combat', 'codex'],
  },
  {
    id: 'qi_2',
    index: 1,
    name: '炼气圆满',
    stageLabel: '小周天成',
    description: '灵气贯通任督小周天，可破壁筑基、开辟五方洞府。',
    qiCap: 1600,
    spiritCapBonus: 60,
    breakthroughReq: {
      qi: 1100,
      spiritMin: 45,
      minTowerWave: 2,
      requireSmallCycle: true,
      spiritStones: 90,
    },
    unlocksSystems: ['meridian', 'combat', 'codex'],
  },
  {
    id: 'foundation_1',
    index: 2,
    name: '筑基初期',
    stageLabel: '道基初立',
    description: '解锁 5×5 五行洞府与灵田药圃，种下灵草静待岁华沉淀。',
    qiCap: 6500,
    spiritCapBonus: 140,
    tribulation: {
      lightning: [5, 6, 7, 8, 9, 10, 11, 13, 15],
      unlockHint: '洞府灵田与藏剑道法开启。装备古宝，并以剑池温养器灵。',
    },
    breakthroughReq: { qi: 5200, spiritMin: 95, minTowerWave: 5 },
    unlocksSystems: ['meridian', 'combat', 'cave', 'gear', 'codex'],
  },
  {
    id: 'foundation_2',
    index: 3,
    name: '筑基圆满',
    stageLabel: '凝丹前夜',
    description: '先建聚灵阵，再破锁妖塔第十层。蓄满灵气后可结丹启炉。',
    qiCap: 310000,
    spiritCapBonus: 260,
    breakthroughReq: {
      qi: 260000,
      spiritMin: 190,
      minTowerWave: 10,
      minCaveQi: 55,
      spiritStones: 420,
    },
    unlocksSystems: ['meridian', 'combat', 'cave', 'gear', 'codex'],
  },
  {
    id: 'golden_core_1',
    index: 4,
    name: '金丹大道',
    stageLabel: '流派觉醒',
    description: '在丹房选定流派。拓印塔层与温养器灵，可为碎丹成婴备足资源。',
    qiCap: 2000000,
    spiritCapBonus: 520,
    tribulation: {
      lightning: [6, 7, 8, 9, 10, 11, 12, 14, 17],
      unlockHint: '控火丹房与高阶功法开启。试投两味灵草可发现隐藏丹方。',
    },
    breakthroughReq: {
      qi: 1750000,
      spiritMin: 560,
      minTowerWave: 20,
      spiritStones: 2400,
    },
    unlocksSystems: ['meridian', 'combat', 'cave', 'gear', 'alchemy', 'codex'],
  },
  {
    id: 'nascent_soul_1',
    index: 5,
    name: '元婴出窍',
    stageLabel: '轮回启幕',
    description: '碎丹成婴，解锁【兵解转生】与肉鸽先天命格，历世重修问鼎长生！',
    qiCap: 12000000,
    spiritCapBonus: 1200,
    tribulation: {
      lightning: [7, 8, 9, 9, 10, 11, 13, 14, 17],
      unlockHint: '元婴出窍与兵解重修开启。两具分身可坐镇丹房、扫塔或游历。',
    },
    breakthroughReq: {
      qi: 10000000,
      spiritMin: 1120,
      minTowerWave: 35,
      minCodexCount: 24,
      spiritStones: 12000,
    },
    unlocksSystems: ['meridian', 'combat', 'cave', 'gear', 'alchemy', 'codex', 'clones', 'prestige'],
  },
  {
    id: 'deity_1',
    index: 6,
    name: '化神尊者',
    stageLabel: 'V2 宗门序章',
    description: '灵压盖世，已触及 V1 顶峰，可通过兵解重修集齐图鉴与极限流派！',
    qiCap: 24000000,
    spiritCapBonus: 3000,
    tribulation: {
      lightning: [7, 8, 9, 10, 11, 12, 13, 14, 18],
      unlockHint: '已抵达本世最高境界。可继续冲击锁妖塔，或兵解积攒历世道果。',
    },
    breakthroughReq: { qi: 24000000, spiritMin: 0 },
    unlocksSystems: ['meridian', 'combat', 'cave', 'gear', 'alchemy', 'codex', 'clones', 'prestige'],
  },
];

export function getRealmByIndex(index: number): RealmConfig {
  return REALMS[Math.max(0, Math.min(index, REALMS.length - 1))];
}
