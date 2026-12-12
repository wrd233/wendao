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
    qiCap: 220, cultivationMultiplier: 1,
    spiritCapBonus: 30,
    breakthroughReq: { qi: 150, spiritMin: 0, minTowerWave: 1, spiritStones: 0 },
    unlocksSystems: ['meridian', 'combat'],
  },
  {
    id: 'qi_2',
    index: 1,
    name: '炼气圆满',
    stageLabel: '小周天成',
    description: '灵气贯通任督小周天，可破壁筑基、开辟五方洞府。',
    qiCap: 11_200, cultivationMultiplier: 1,
    spiritCapBonus: 145,
    breakthroughReq: {
      qi: 9_000, spiritMin: 120,
      minTowerWave: 5,
      requireSmallCycle: true,
      spiritStones: 270,
    },
    unlocksSystems: ['meridian', 'combat', 'gear'],
  },
  {
    id: 'foundation_1',
    index: 2,
    name: '筑基初期',
    stageLabel: '道基初立',
    description: '解锁 5×5 五行洞府与灵田药圃，种下灵草静待岁华沉淀。',
    qiCap: 16_472_618, cultivationMultiplier: 1.08,
    spiritCapBonus: 380,
    tribulation: {
      lightning: [5, 6, 7, 8, 9, 10, 11, 13, 15],
      unlockHint: '五方洞府开启。灵泉与灵田相生，可聚灵、轮收青灵草。',
    },
    breakthroughReq: { qi: 12_769_471, spiritMin: 330, minTowerWave: 15, spiritStones: 730 },
    unlocksSystems: ['meridian', 'combat', 'gear', 'cave'],
  },
  {
    id: 'foundation_2',
    index: 3,
    name: '筑基圆满',
    stageLabel: '凝丹前夜',
    description: '万宝仙坊与万象仙录开启。借相生阵聚灵，再破锁妖塔第二十五层。',
    qiCap: 21_514_702, cultivationMultiplier: 1.15,
    spiritCapBonus: 820,
    breakthroughReq: {
      qi: 16_678_063, spiritMin: 720,
      minTowerWave: 25,
      minCaveQi: 45,
      spiritStones: 2_800,
    },
    unlocksSystems: ['meridian', 'combat', 'gear', 'cave', 'market', 'codex'],
  },
  {
    id: 'golden_core_1',
    index: GOLDEN_CORE_REALM_INDEX,
    name: '金丹大道',
    stageLabel: '流派觉醒',
    description: '在丹房选定流派。拓印塔层与温养器灵，可为碎丹成婴备足资源。',
    qiCap: 74_268_197, cultivationMultiplier: 1.55,
    spiritCapBonus: 2_170,
    tribulation: {
      lightning: [6, 7, 8, 9, 10, 11, 12, 14, 17],
      unlockHint: '控火丹房与论道台开启。可用文火温炉，也可登台试招。',
    },
    breakthroughReq: {
      qi: 57_572_245, spiritMin: 1_850,
      minTowerWave: 40,
      spiritStones: 36_000,
    },
    unlocksSystems: ['meridian', 'combat', 'gear', 'cave', 'market', 'codex', 'alchemy', 'arena'],
  },
  {
    id: 'nascent_soul_1',
    index: 5,
    name: '元婴出窍',
    stageLabel: '轮回启幕',
    description: '碎丹成婴，解锁【兵解转生】与肉鸽先天命格，历世重修问鼎长生！',
    qiCap: 189_666_339, cultivationMultiplier: 2.1,
    spiritCapBonus: 4_270,
    tribulation: {
      lightning: [7, 8, 9, 9, 10, 11, 13, 14, 17],
      unlockHint: '问道星盘、天下名门、元婴分身与兵解重修开启。',
    },
    breakthroughReq: {
      qi: 147_028_169, spiritMin: 3_600,
      minTowerWave: 55,
      minCodexCount: 24,
      spiritStones: 87_000,
    },
    unlocksSystems: ['meridian', 'combat', 'gear', 'cave', 'market', 'codex', 'alchemy', 'arena', 'talents', 'school', 'clones', 'prestige'],
  },
  {
    id: 'deity_1',
    index: 6,
    name: '化神尊者',
    stageLabel: '初开山门',
    description: '立宗招徒，夺取第一条灵脉；在引雷台为法宝淬铭。',
    qiCap: 431_238_239, cultivationMultiplier: 2.65,
    spiritCapBonus: 7_370,
    tribulation: {
      lightning: [7, 8, 9, 10, 11, 12, 13, 14, 18],
      unlockHint: '宗门与引雷台开启。第三具分身亦可受命。',
    },
    breakthroughReq: { qi: 334_293_208, spiritMin: 6_250, minTowerWave: 70, minFaith: 480, minControlledVeins: 1, spiritStones: 145_000 },
    unlocksSystems: ['meridian', 'combat', 'gear', 'cave', 'market', 'codex', 'alchemy', 'arena', 'talents', 'school', 'clones', 'prestige', 'sect', 'refining'],
  },
  {
    id: 'deity_2', index: 7, name: '化神圆满', stageLabel: '天脉问道',
    description: '凝聚香火、稳固两处灵脉，并携天劫神兵登塔问道。',
    qiCap: 465_089_801, cultivationMultiplier: 3.1, spiritCapBonus: 11_370,
    breakthroughReq: {
      qi: 360_534_729, spiritMin: 9_600, minTowerWave: 80, minCodexCount: 32, minFaith: 4500,
      minControlledVeins: 2, minInscribedRelics: 1, spiritStones: 240_000,
    },
    unlocksSystems: ['meridian', 'combat', 'gear', 'cave', 'market', 'codex', 'alchemy', 'arena', 'talents', 'school', 'clones', 'prestige', 'sect', 'refining'],
  },
  {
    id: 'void_refiner_1', index: VOID_REALM_INDEX, name: '炼虚初期', stageLabel: '掌中洞天',
    description: '可将五行大周天封作洞天核，在新阵中继续养出下一代。',
    qiCap: 1_226_238_909, cultivationMultiplier: 5.6, spiritCapBonus: 17_470,
    tribulation: {
      lightning: [11, 12, 13, 14, 15, 16, 17, 19, 24],
      unlockHint: '已晋炼虚。前往洞府封装第一枚掌中洞天核。',
    },
    breakthroughReq: { qi: 950_572_797, spiritMin: 14_800, minTowerWave: 90, minPocketGeneration: 1, spiritStones: 400_000 },
    unlocksSystems: ['meridian', 'combat', 'gear', 'cave', 'market', 'codex', 'alchemy', 'arena', 'talents', 'school', 'clones', 'prestige', 'sect', 'refining'],
  },
  {
    id: 'concord_1', index: CONCORD_REALM_INDEX, name: '合体初期', stageLabel: '身合法则',
    description: '混元归一，炼化洞天之中的洞天。',
    qiCap: 2_703_952_821, cultivationMultiplier: 9.5, spiritCapBonus: 25_570,
    tribulation: {
      lightning: [13, 14, 15, 17, 18, 20, 22, 25, 31],
      unlockHint: '已晋合体。大道开启天道法则编织，初有两枚承载槽。',
    },
    breakthroughReq: { qi: 2_096_087_458, spiritMin: 21_800, minTowerWave: 100, minPocketGeneration: 2, minEquippedLaws: 2, spiritStones: 670_000 },
    unlocksSystems: ['meridian', 'combat', 'gear', 'cave', 'market', 'codex', 'alchemy', 'arena', 'talents', 'school', 'clones', 'prestige', 'sect', 'refining', 'laws'],
  },
  {
    id: 'mahayana', index: MAHAYANA_REALM_INDEX, name: '大乘圆满', stageLabel: '九霄叩关',
    description: '人间道身圆满。待九霄雷劫，登临上界。',
    qiCap: 5_526_284_239, cultivationMultiplier: 16, spiritCapBonus: 38_570,
    tribulation: {
      lightning: [16, 18, 20, 23, 24, 26, 28, 32, 37],
      unlockHint: '已晋大乘。天道星盘开放第三枚承载槽。',
    },
    breakthroughReq: { qi: 4_283_941_270, spiritMin: 32_400, minTowerWave: 100, minPocketGeneration: 2,
      minEquippedLaws: 2, spiritStones: 830_000 },
    unlocksSystems: ['meridian', 'combat', 'gear', 'cave', 'market', 'codex', 'alchemy', 'arena', 'talents', 'school', 'clones', 'prestige', 'sect', 'refining', 'laws'],
  },
  {
    id: 'primordial_immortal', index: IMMORTAL_REALM_INDEX, name: '太初真仙', stageLabel: '仙道无尽',
    description: '登临上界，深渊纪录推进仙阶。也可开新一轮下界修行。',
    qiCap: 10_508_940_345, cultivationMultiplier: 26, spiritCapBonus: 57_970,
    breakthroughReq: { qi: 8_146_465_383, spiritMin: 0, minTowerWave: 175, spiritStones: 0 },
    unlocksSystems: ['meridian', 'combat', 'gear', 'cave', 'market', 'codex', 'alchemy', 'arena', 'talents', 'school', 'clones', 'prestige', 'sect', 'refining', 'laws'],
  },
];

export const realmStonePrice = (index: number) => index === IMMORTAL_REALM_INDEX ? 1_620_000 : REALMS[index].breakthroughReq.spiritStones ?? 0;
export const realmSpiritReference = (index: number) => REALMS[index].spiritCapBonus + 30;

export function getRealmByIndex(index: number): RealmConfig {
  return REALMS[Math.max(0, Math.min(index, REALMS.length - 1))];
}
