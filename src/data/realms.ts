import type { RealmConfig, SystemId } from '../types/game';

export const GOLDEN_CORE_REALM_INDEX = 4;
export const VOID_REALM_INDEX = 8;
export const CONCORD_REALM_INDEX = 9;
export const MAHAYANA_REALM_INDEX = 10;
export const IMMORTAL_REALM_INDEX = 11;

// A single ordered registry keeps each stage a prefix, with a distinct array
// per realm for the same V21 readers. Visibility and teaching are not listed here.
const UNLOCK_ORDER: readonly SystemId[] = [
  'meridian', 'combat', 'gear', 'cave', 'market', 'codex', 'alchemy', 'arena',
  'talents', 'school', 'clones', 'prestige', 'sect', 'refining', 'laws',
];
const unlockThrough = (system: SystemId) => UNLOCK_ORDER.slice(0, UNLOCK_ORDER.indexOf(system) + 1);

function gate(qi: number, spiritMin: number, minTowerWave: number, spiritStones: number,
  extras?: Omit<RealmConfig['breakthroughReq'], 'qi' | 'spiritMin' | 'minTowerWave' | 'spiritStones'>) {
  return { qi, spiritMin, minTowerWave, ...extras, spiritStones };
}

/** Keep the same named record for consumers and the same independent unlock array. */
function realm(id: string, index: number, name: string, stageLabel: string,
  description: string, qiCap: number, cultivationMultiplier: number, spiritCapBonus: number,
  breakthroughReq: RealmConfig['breakthroughReq'], unlock: SystemId,
  tribulation?: RealmConfig['tribulation']): RealmConfig {
  return { id, index, name, stageLabel, description, qiCap, cultivationMultiplier, spiritCapBonus,
    ...(tribulation ? { tribulation } : {}), breakthroughReq, unlocksSystems: unlockThrough(unlock) };
}

const lightningRite = (lightning: number[], unlockHint: string): NonNullable<RealmConfig['tribulation']> =>
  ({ lightning, unlockHint });

/** 境界的破境资源、试炼与系统解锁。 */
export const REALMS: RealmConfig[] = [
  realm('qi_1', 0, '炼气初期', '凡胎初醒',
    '初引天地灵气入体，点亮经脉、试剑林间。', 220, 1, 30,
    gate(150, 0, 1, 0), 'combat'),
  realm('qi_2', 1, '炼气圆满', '小周天成',
    '灵气贯通任督小周天，可破壁筑基、开辟五方洞府。', 11_200, 1, 145,
    gate(9_000, 120, 5, 270, { requireSmallCycle: true }), 'gear'),
  realm('foundation_1', 2, '筑基初期', '道基初立',
    '解锁 5×5 五行洞府与灵田药圃，种下灵草静待岁华沉淀。', 16_472_618, 1.08, 380,
    gate(12_769_471, 330, 15, 730), 'cave',
    lightningRite([5, 6, 7, 8, 9, 10, 11, 13, 15], '五方洞府开启。灵泉与灵田相生，可聚灵、轮收青灵草。')),
  realm('foundation_2', 3, '筑基圆满', '凝丹前夜',
    '万宝仙坊与万象仙录开启。借相生阵聚灵，再破锁妖塔第二十五层。', 21_514_702, 1.15, 820,
    gate(16_678_063, 720, 25, 2_800, { minCaveQi: 45 }), 'codex'),
  realm('golden_core_1', GOLDEN_CORE_REALM_INDEX, '金丹大道', '流派觉醒',
    '在丹房选定流派。拓印塔层与温养器灵，可为碎丹成婴备足资源。', 74_268_197, 1.55, 2_170,
    gate(57_572_245, 1_850, 40, 36_000), 'arena',
    lightningRite([6, 7, 8, 9, 10, 11, 12, 14, 17], '控火丹房与论道台开启。可用文火温炉，也可登台试招。')),
  realm('nascent_soul_1', 5, '元婴出窍', '轮回启幕',
    '碎丹成婴，解锁【兵解转生】与肉鸽先天命格，历世重修问鼎长生！', 189_666_339, 2.1, 4_270,
    gate(147_028_169, 3_600, 55, 87_000, { minCodexCount: 24 }), 'prestige',
    lightningRite([7, 8, 9, 9, 10, 11, 13, 14, 17], '问道星盘、天下名门、元婴分身与兵解重修开启。')),
  realm('deity_1', 6, '化神尊者', '初开山门',
    '立宗招徒，夺取第一条灵脉；在引雷台为法宝淬铭。', 431_238_239, 2.65, 7_370,
    gate(334_293_208, 6_250, 70, 145_000, { minFaith: 480, minControlledVeins: 1 }), 'refining',
    lightningRite([7, 8, 9, 10, 11, 12, 13, 14, 18], '宗门与引雷台开启。第三具分身亦可受命。')),
  realm('deity_2', 7, '化神圆满', '天脉问道',
    '凝聚香火、稳固两处灵脉，并携天劫神兵登塔问道。', 465_089_801, 3.1, 11_370,
    gate(360_534_729, 9_600, 80, 240_000, { minCodexCount: 32, minFaith: 4500, minControlledVeins: 2, minInscribedRelics: 1 }), 'refining'),
  realm('void_refiner_1', VOID_REALM_INDEX, '炼虚初期', '掌中洞天',
    '可将五行大周天封作洞天核，在新阵中继续养出下一代。', 1_226_238_909, 5.6, 17_470,
    gate(950_572_797, 14_800, 90, 400_000, { minPocketGeneration: 1 }), 'refining',
    lightningRite([11, 12, 13, 14, 15, 16, 17, 19, 24], '已晋炼虚。前往洞府封装第一枚掌中洞天核。')),
  realm('concord_1', CONCORD_REALM_INDEX, '合体初期', '身合法则',
    '混元归一，炼化洞天之中的洞天。', 2_703_952_821, 9.5, 25_570,
    gate(2_096_087_458, 21_800, 100, 670_000, { minPocketGeneration: 2, minEquippedLaws: 2 }), 'laws',
    lightningRite([13, 14, 15, 17, 18, 20, 22, 25, 31], '已晋合体。大道开启天道法则编织，初有两枚承载槽。')),
  realm('mahayana', MAHAYANA_REALM_INDEX, '大乘圆满', '九霄叩关',
    '人间道身圆满。待九霄雷劫，登临上界。', 5_526_284_239, 16, 38_570,
    gate(4_283_941_270, 32_400, 100, 830_000, { minPocketGeneration: 2, minEquippedLaws: 2 }), 'laws',
    lightningRite([16, 18, 20, 23, 24, 26, 28, 32, 37], '已晋大乘。天道星盘开放第三枚承载槽。')),
  realm('primordial_immortal', IMMORTAL_REALM_INDEX, '太初真仙', '仙道无尽',
    '登临上界，深渊纪录推进仙阶。也可开新一轮下界修行。', 10_508_940_345, 26, 57_970,
    gate(8_146_465_383, 0, 175, 0), 'laws'),
];

export const realmStonePrice = (index: number) => index === IMMORTAL_REALM_INDEX ? 1_620_000 : REALMS[index].breakthroughReq.spiritStones ?? 0;
export const realmSpiritReference = (index: number) => REALMS[index].spiritCapBonus + 30;

export function getRealmByIndex(index: number): RealmConfig {
  return REALMS[Math.max(0, Math.min(index, REALMS.length - 1))];
}
