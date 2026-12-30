import { grandCultivationBarView, grandDomainIndex, grandRealmSpec, GRAND_DOMAINS } from './grandTower';
import type { RealmConfig, GameState, SystemId } from '../types/game';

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
  realm('qi_1', 0, '炼气初期', '刚入仙途',
    '开始吸收灵气，冲开穴位、进锁妖塔试手。', 400, 1, 30,
    gate(360, 0, 1, 0), 'combat'),
  realm('qi_2', 1, '炼气圆满', '小周天通',
    '打通小周天后就能渡劫筑基，解锁五方洞府。', 39_000, 1, 145,
    gate(21_000, 120, 5, 270, { requireSmallCycle: true }), 'gear'),
  realm('foundation_1', 2, '筑基初期', '筑基成功',
    '解锁 5×5 五方洞府和灵田，可以建建筑、种灵草挂机。', 16_472_618, 1.08, 380,
    gate(12_769_471, 330, 15, 730), 'cave',
    lightningRite([5, 6, 7, 8, 9, 10, 11, 13, 15], '五方洞府已开启！把水泉挨着灵田放，涨灵气还能收青灵草。')),
  realm('foundation_2', 3, '筑基圆满', '准备结丹',
    '解锁万宝仙坊和图鉴。摆好相生阵涨灵气，再打过锁妖塔第 25 层。', 21_514_702, 1.15, 820,
    gate(16_678_063, 720, 25, 2_800, { minCaveQi: 45 }), 'codex'),
  realm('golden_core_1', GOLDEN_CORE_REALM_INDEX, '金丹大道', '流派成型',
    '解锁控火丹房和天骄论道榜，选好主力流派冲向元婴。', 74_268_197, 1.55, 2_170,
    gate(57_572_245, 1_850, 40, 36_000), 'arena',
    lightningRite([6, 7, 8, 9, 10, 11, 12, 14, 17], '控火丹房与天骄论道榜已开启！可以挂机炼丹，也能登台打高手。')),
  realm('nascent_soul_1', 5, '元婴出窍', '开启轮回',
    '解锁天赋星盘、五大名门、元婴分身和轮回台转生重修！', 189_666_339, 2.1, 4_270,
    gate(147_028_169, 3_600, 55, 87_000, { minCodexCount: 24 }), 'prestige',
    lightningRite([7, 8, 9, 9, 10, 11, 13, 14, 17], '问道天赋星盘、五大名门、元婴分身与轮回台全部解锁！')),
  realm('deity_1', 6, '化神尊者', '开宗立派',
    '解锁宗门灵脉和铭纹殿：收弟子抢灵脉，还能引雷刻强力铭文。', 431_238_239, 2.65, 7_370,
    gate(334_293_208, 6_250, 70, 145_000, { minFaith: 480, minControlledVeins: 1 }), 'refining',
    lightningRite([7, 8, 9, 10, 11, 12, 13, 14, 18], '宗门灵脉与铭纹殿已开启！同时开放第 3 个分身位置。')),
  realm('deity_2', 7, '化神圆满', '宗门大成',
    '攒够香火、占下 2 条灵脉，再给 1 件法宝刻上天劫铭文。', 465_089_801, 3.1, 11_370,
    gate(360_534_729, 9_600, 80, 240_000, { minCodexCount: 32, minFaith: 4500, minControlledVeins: 2, minInscribedRelics: 1 }), 'refining'),
  realm('void_refiner_1', VOID_REALM_INDEX, '炼虚初期', '袖珍洞天',
    '可以把整座洞府封进 1 格袖珍洞天核，在新阵里继续叠加培养。', 1_226_238_909, 5.6, 17_470,
    gate(950_572_797, 14_800, 90, 400_000, { minPocketGeneration: 1 }), 'refining',
    lightningRite([11, 12, 13, 14, 15, 16, 17, 19, 24], '已突破到炼虚！去五方洞府封装第一颗袖珍洞天核吧。')),
  realm('concord_1', CONCORD_REALM_INDEX, '合体初期', '领悟法则',
    '解锁天道星盘，可以花道韵学习并装备终局法则。', 2_703_952_821, 9.5, 25_570,
    gate(2_096_087_458, 21_800, 100, 670_000, { minPocketGeneration: 2, minEquippedLaws: 2 }), 'laws',
    lightningRite([13, 14, 15, 17, 18, 20, 22, 25, 31], '已突破到合体！天道星盘已开启，初始开放 2 个法则槽位。')),
  realm('mahayana', MAHAYANA_REALM_INDEX, '大乘圆满', '准备飞升',
    '凡间修行圆满，去轮回台准备渡九霄仙劫、飞升上界。', 5_526_284_239, 16, 38_570,
    gate(4_283_941_270, 32_400, 100, 830_000, { minPocketGeneration: 2, minEquippedLaws: 2 }), 'laws',
    lightningRite([16, 18, 20, 23, 24, 26, 28, 32, 37], '已突破到大乘！天道星盘开放第 3 个法则槽位。')),
  realm('primordial_immortal', IMMORTAL_REALM_INDEX, '太初真仙', '上界无尽',
    '飞升成功！挑战无尽深渊提升仙阶，也可随时重入凡间再刷纪元。', 10_508_940_345, 26, 57_970,
    gate(8_146_465_383, 0, 175, 0), 'laws'),
];

export const realmStonePrice = (index: number) => index === IMMORTAL_REALM_INDEX ? 1_620_000 : REALMS[index].breakthroughReq.spiritStones ?? 0;
export const realmSpiritReference = (index: number, state?: GameState) => state?.grandTowerScale === 600 && index > 0 && index < 11
  ? grandRealmSpec(grandDomainIndex(state)).spiritMin : REALMS[index].spiritCapBonus + 30;

export function getRealmByIndex(index: number): RealmConfig {
  return REALMS[Math.max(0, Math.min(index, REALMS.length - 1))];
}

export function realmForState(state: GameState): RealmConfig {
  const old = getRealmByIndex(state.realmIndex);
  if (state.grandTowerScale !== 600) return old;
  const { cap, cultivationMultiplier } = grandCultivationBarView(state);
  const { Q, spiritMin, minTowerWave, spiritStones } = grandRealmSpec(grandDomainIndex(state));
  const breakthroughReq = state.realmIndex === 0 ? gate(360, 0, 10, 0)
    : gate(Q, spiritMin, minTowerWave, spiritStones, state.realmIndex === 1 ? { requireSmallCycle: true } : {});
  return { ...old, qiCap: cap, cultivationMultiplier, breakthroughReq };
}

export function nextGrandRealm(state: GameState) {
  const d = state.realmIndex === 0 ? 0 : grandDomainIndex(state) + 1;
  const next = GRAND_DOMAINS[d];
  return { realmIndex: next?.realmIndex ?? IMMORTAL_REALM_INDEX, domainSegment: next?.domainSegment ?? 0 };
}
