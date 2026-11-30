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
    qiCap: 150,
    spiritCapBonus: 30,
    breakthroughReq: { qi: 120, spiritMin: 0 },
    unlocksSystems: ['meridian', 'combat', 'codex'],
  },
  {
    id: 'qi_2',
    index: 1,
    name: '炼气圆满',
    stageLabel: '小周天成',
    description: '灵气贯通任督小周天，可破壁筑基、开辟五方洞府。',
    qiCap: 600,
    spiritCapBonus: 60,
    breakthroughReq: {
      qi: 500,
      spiritMin: 25,
      requireSmallCycle: true,
      spiritStones: 80,
    },
    unlocksSystems: ['meridian', 'combat', 'codex'],
  },
  {
    id: 'foundation_1',
    index: 2,
    name: '筑基初期',
    stageLabel: '道基初立',
    description: '解锁 5×5 五行洞府与灵田药圃，种下灵草静待岁华沉淀。',
    qiCap: 3200,
    spiritCapBonus: 140,
    tribulation: {
      lightning: [5, 6, 7, 8, 9, 10, 11, 13, 15],
      unlockHint: '洞府灵田开启。布置灵泉和灵田，提高聚灵与灵草产出。',
    },
    breakthroughReq: { qi: 2600, spiritMin: 70, minTowerWave: 4 },
    unlocksSystems: ['meridian', 'combat', 'cave', 'codex'],
  },
  {
    id: 'foundation_2',
    index: 3,
    name: '筑基圆满',
    stageLabel: '凝丹前夜',
    description: '洞府聚灵渐盛，蓄势凝结大道金丹，解锁控火炼丹与流派功法。',
    qiCap: 12000,
    spiritCapBonus: 260,
    breakthroughReq: {
      qi: 10000,
      spiritMin: 150,
      minTowerWave: 8,
      spiritStones: 450,
    },
    unlocksSystems: ['meridian', 'combat', 'cave', 'codex'],
  },
  {
    id: 'golden_core_1',
    index: 4,
    name: '金丹大道',
    stageLabel: '流派觉醒',
    description: '丹成九转，控火炼丹与丹毒博弈开启，三大黑科技流派初显锋芒！',
    qiCap: 65000,
    spiritCapBonus: 520,
    tribulation: {
      lightning: [6, 7, 8, 9, 10, 11, 12, 14, 17],
      unlockHint: '丹房功法开启。炼丹、叠丹毒，或把洞府灵气引入星轨阵盘。',
    },
    breakthroughReq: {
      qi: 55000,
      spiritMin: 360,
      minTowerWave: 15,
      spiritStones: 2000,
    },
    unlocksSystems: ['meridian', 'combat', 'cave', 'alchemy', 'codex'],
  },
  {
    id: 'nascent_soul_1',
    index: 5,
    name: '元婴出窍',
    stageLabel: '轮回启幕',
    description: '碎丹成婴，解锁【兵解转生】与肉鸽先天命格，历世重修问鼎长生！',
    qiCap: 400000,
    spiritCapBonus: 1200,
    tribulation: {
      lightning: [7, 8, 9, 9, 10, 11, 13, 14, 17],
      unlockHint: '兵解重修开启。保留图鉴，携一件法宝入下一世，择新命格重修。',
    },
    breakthroughReq: {
      qi: 360000,
      spiritMin: 900,
      minTowerWave: 30,
      spiritStones: 12000,
    },
    unlocksSystems: ['meridian', 'combat', 'cave', 'alchemy', 'codex', 'prestige'],
  },
  {
    id: 'deity_1',
    index: 6,
    name: '化神尊者',
    stageLabel: 'V2 宗门序章',
    description: '灵压盖世，已触及 V1 顶峰，可通过兵解重修集齐图鉴与极限流派！',
    qiCap: 3000000,
    spiritCapBonus: 3000,
    tribulation: {
      lightning: [7, 8, 9, 10, 11, 12, 13, 14, 18],
      unlockHint: '已抵达本世最高境界。可继续冲击锁妖塔，或兵解积攒历世道果。',
    },
    breakthroughReq: { qi: 99999999, spiritMin: 9999 },
    unlocksSystems: ['meridian', 'combat', 'cave', 'alchemy', 'codex', 'prestige'],
  },
];

export function getRealmByIndex(index: number): RealmConfig {
  return REALMS[Math.max(0, Math.min(index, REALMS.length - 1))];
}
