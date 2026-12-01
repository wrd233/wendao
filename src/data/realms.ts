import type { RealmConfig } from '../types/game';

export const GOLDEN_CORE_REALM_INDEX = 4;
export const VOID_REALM_INDEX = 8;
export const CONCORD_REALM_INDEX = 9;
export const MAHAYANA_REALM_INDEX = 10;
export const IMMORTAL_REALM_INDEX = 11;

/** 境界的破境资源、试炼与系统解锁。 */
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
    unlocksSystems: ['meridian', 'combat', 'arena', 'codex', 'talents'],
  },
  {
    id: 'foundation_1',
    index: 2,
    name: '筑基初期',
    stageLabel: '道基初立',
    description: '解锁 5×5 五行洞府与灵田药圃，种下灵草静待岁华沉淀。',
    qiCap: 7800,
    spiritCapBonus: 140,
    tribulation: {
      lightning: [5, 6, 7, 8, 9, 10, 11, 13, 15],
      unlockHint: '洞府灵田、藏剑道法与万宝仙坊开启。装备古宝，并以剑池温养器灵。',
    },
    breakthroughReq: { qi: 6500, spiritMin: 95, minTowerWave: 5 },
    unlocksSystems: ['meridian', 'combat', 'arena', 'cave', 'gear', 'talents', 'market', 'school', 'codex'],
  },
  {
    id: 'foundation_2',
    index: 3,
    name: '筑基圆满',
    stageLabel: '凝丹前夜',
    description: '用相生建筑聚灵，再破锁妖塔第十层。备足灵气后可结丹启炉。',
    qiCap: 310000,
    spiritCapBonus: 260,
    breakthroughReq: {
      qi: 120000,
      spiritMin: 190,
      minTowerWave: 10,
      minCaveQi: 45,
      spiritStones: 420,
    },
    unlocksSystems: ['meridian', 'combat', 'arena', 'cave', 'gear', 'talents', 'market', 'school', 'codex'],
  },
  {
    id: 'golden_core_1',
    index: GOLDEN_CORE_REALM_INDEX,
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
      qi: 1250000,
      spiritMin: 520,
      minTowerWave: 20,
      spiritStones: 2400,
    },
    unlocksSystems: ['meridian', 'combat', 'arena', 'cave', 'gear', 'talents', 'market', 'school', 'alchemy', 'codex'],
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
    unlocksSystems: ['meridian', 'combat', 'arena', 'cave', 'gear', 'talents', 'market', 'school', 'alchemy', 'codex', 'clones', 'prestige'],
  },
  {
    id: 'deity_1',
    index: 6,
    name: '化神尊者',
    stageLabel: '初开山门',
    description: '立宗招徒，夺取第一条灵脉；在引雷台为法宝淬铭。',
    qiCap: 28000000,
    spiritCapBonus: 3000,
    tribulation: {
      lightning: [7, 8, 9, 10, 11, 12, 13, 14, 18],
      unlockHint: '宗门与引雷台开启。第三具分身亦可受命。',
    },
    breakthroughReq: { qi: 24000000, spiritMin: 1950, minTowerWave: 40, minFaith: 480, minControlledVeins: 1, spiritStones: 16000 },
    unlocksSystems: ['meridian', 'combat', 'arena', 'cave', 'gear', 'talents', 'market', 'school', 'alchemy', 'codex', 'clones', 'prestige', 'sect', 'refining'],
  },
  {
    id: 'deity_2', index: 7, name: '化神圆满', stageLabel: '天脉问道',
    description: '凝聚香火、稳固两处灵脉，并携天劫神兵登塔问道。',
    qiCap: 90000000, spiritCapBonus: 4400,
    breakthroughReq: {
      qi: 80000000, spiritMin: 3200, minTowerWave: 50, minCodexCount: 32, minFaith: 4500,
      minControlledVeins: 2, minInscribedRelics: 1, spiritStones: 32000,
    },
    unlocksSystems: ['meridian', 'combat', 'arena', 'cave', 'gear', 'talents', 'market', 'school', 'alchemy', 'codex', 'clones', 'prestige', 'sect', 'refining'],
  },
  {
    id: 'void_refiner_1', index: VOID_REALM_INDEX, name: '炼虚初期', stageLabel: '掌中洞天',
    description: '可将五行大周天封作洞天核，在新阵中继续养出下一代。',
    qiCap: 240_000_000, spiritCapBonus: 7200, cultivationMultiplier: 7,
    tribulation: {
      lightning: [11, 12, 13, 14, 15, 16, 17, 19, 24],
      unlockHint: '已晋炼虚。前往洞府封装第一枚掌中洞天核。',
    },
    breakthroughReq: { qi: 180_000_000, spiritMin: 4500, minTowerWave: 55, minPocketGeneration: 1, spiritStones: 60_000 },
    unlocksSystems: ['meridian', 'combat', 'arena', 'cave', 'gear', 'talents', 'market', 'school', 'alchemy', 'codex', 'clones', 'prestige', 'sect', 'refining'],
  },
  {
    id: 'concord_1', index: CONCORD_REALM_INDEX, name: '合体初期', stageLabel: '身合法则',
    description: '混元归一，炼化洞天之中的洞天。',
    qiCap: 860_000_000, spiritCapBonus: 10_000, cultivationMultiplier: 18,
    tribulation: {
      lightning: [13, 14, 15, 17, 18, 20, 22, 25, 31],
      unlockHint: '已晋合体。大道开启天道法则编织，初有两枚承载槽。',
    },
    breakthroughReq: { qi: 680_000_000, spiritMin: 8200, minTowerWave: 60, minPocketGeneration: 2, minEquippedLaws: 2, spiritStones: 96_000 },
    unlocksSystems: ['meridian', 'combat', 'arena', 'cave', 'gear', 'talents', 'market', 'school', 'alchemy', 'codex', 'clones', 'prestige', 'sect', 'refining', 'laws'],
  },
  {
    id: 'mahayana', index: MAHAYANA_REALM_INDEX, name: '大乘圆满', stageLabel: '九霄叩关',
    description: '人间道身圆满。待九霄雷劫，登临上界。',
    qiCap: 2_800_000_000, spiritCapBonus: 16_000, cultivationMultiplier: 45,
    tribulation: {
      lightning: [16, 18, 20, 23, 24, 26, 28, 32, 37],
      unlockHint: '已晋大乘。天道星盘开放第三枚承载槽。',
    },
    breakthroughReq: { qi: 2_200_000_000, spiritMin: 14_200, minTowerWave: 60, minPocketGeneration: 2,
      minEquippedLaws: 2, spiritStones: 150_000 },
    unlocksSystems: ['meridian', 'combat', 'arena', 'cave', 'gear', 'talents', 'market', 'school', 'alchemy', 'codex', 'clones', 'prestige', 'sect', 'refining', 'laws'],
  },
  {
    id: 'primordial_immortal', index: IMMORTAL_REALM_INDEX, name: '太初真仙', stageLabel: '仙道无尽',
    description: '登临上界，深渊纪录推进仙阶。也可开新一轮下界修行。',
    qiCap: 12_000_000_000, spiritCapBonus: 23_500, cultivationMultiplier: 72,
    breakthroughReq: { qi: 12_000_000_000, spiritMin: 0 },
    unlocksSystems: ['meridian', 'combat', 'arena', 'cave', 'gear', 'talents', 'market', 'school', 'alchemy', 'codex', 'clones', 'prestige', 'sect', 'refining', 'laws'],
  },
];

export function getRealmByIndex(index: number): RealmConfig {
  return REALMS[Math.max(0, Math.min(index, REALMS.length - 1))];
}
