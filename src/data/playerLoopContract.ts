/**
 * 11 / V11 跨模块冻结契约（纯类型与只读数学/配置常数）
 *
 * 本文件与 src/types/game.ts 由主分支预提交冻结，供 Round 1 三路并行会话
 * （Codex A · 电脑 1 / Codex B · 电脑 2 / Antigravity · 会话 3）共享导入。
 * Round 1 并行开发期间严禁修改本文件或 src/types/game.ts，以确保跨电脑零合并冲突。
 */

import type { GuardianId } from './starGuardians';
import type { SingularityId, SystemId } from '../types/game';

/* ============================================================================
 * 一、请星台首礼与旧塔三选一兼容常数
 * ========================================================================== */

/** 炼气圆满或打通 1-10 解锁请星台，600 关首礼用于常驻十连 */
export const STARTER_GUARDIAN_UNLOCK_STAGE = 10;
export const STARTER_GUARDIAN_UNLOCK_REALM = 1; // 炼气圆满
export const STARTER_GUARDIAN_BONUS_TOKENS = 10; // 600 关首礼只赠请星令

export const STARTER_GUARDIAN_CHOICE_IDS = ['long_gong', 'wu_yong', 'bo_qing'] as const satisfies readonly GuardianId[];
export type StarterGuardianChoiceId = (typeof STARTER_GUARDIAN_CHOICE_IDS)[number];

/* ============================================================================
 * 二、统一境界承载上限 × 大道自然经验与破限权限
 * ========================================================================== */

export interface UnifiedRealmCapSpec {
  realmIndex: number;
  realmName: string;
  /** 武器默认强化等级上限（未破限前） */
  weaponLevelCap: number;
  /** 武器默认星阶上限（1..5） */
  weaponStarCap: number;
  /** 护道人默认解封转数索引（0=五转 .. 11=九转圆满） */
  guardianRankCap: number;
  /** 护道人默认出战席位（1..4） */
  guardianSlots: number;
  /** 护道人本命仙蛊默认解封上限（0 / 10 / 20 / 30） */
  guardianGuCap: number;
  /** 护道人仙窍联动默认解封上限（0 / 3 / 9） */
  guardianApertureCap: number;
  /** 护道人道痕铭刻默认解封上限（0 / 30 / 60） */
  guardianEngraveCap: number;
  /** 洞府练功聚灵大阵默认倍率上限 */
  formationPracticeCap: number;
  /** 洞府默认阵盘边长（0=未开, 5=5x5, 6=6x6） */
  caveGridCap: 0 | 5 | 6;
  /** 丹药默认最高可服品阶（0=未开, 1..9） */
  pillTierCap: number;
  /** 战备丹默认席位数 */
  battlePillSlotsCap: number;
}

export const REALM_CAP_TABLE: readonly UnifiedRealmCapSpec[] = [
  { realmIndex: 0, realmName: '炼气初期', weaponLevelCap: 10, weaponStarCap: 1, guardianRankCap: 0, guardianSlots: 0, guardianGuCap: 0, guardianApertureCap: 0, guardianEngraveCap: 0, formationPracticeCap: 1.0, caveGridCap: 0, pillTierCap: 0, battlePillSlotsCap: 0 },
  { realmIndex: 1, realmName: '炼气圆满', weaponLevelCap: 20, weaponStarCap: 1, guardianRankCap: 1, guardianSlots: 1, guardianGuCap: 0, guardianApertureCap: 0, guardianEngraveCap: 0, formationPracticeCap: 1.0, caveGridCap: 0, pillTierCap: 0, battlePillSlotsCap: 0 },
  { realmIndex: 2, realmName: '筑基初期', weaponLevelCap: 40, weaponStarCap: 2, guardianRankCap: 2, guardianSlots: 2, guardianGuCap: 0, guardianApertureCap: 0, guardianEngraveCap: 0, formationPracticeCap: 1.8, caveGridCap: 5, pillTierCap: 1, battlePillSlotsCap: 0 },
  { realmIndex: 3, realmName: '筑基圆满', weaponLevelCap: 60, weaponStarCap: 3, guardianRankCap: 3, guardianSlots: 2, guardianGuCap: 0, guardianApertureCap: 0, guardianEngraveCap: 0, formationPracticeCap: 2.5, caveGridCap: 5, pillTierCap: 2, battlePillSlotsCap: 0 },
  { realmIndex: 4, realmName: '金丹大道', weaponLevelCap: 100, weaponStarCap: 5, guardianRankCap: 5, guardianSlots: 3, guardianGuCap: 20, guardianApertureCap: 0, guardianEngraveCap: 0, formationPracticeCap: 3.8, caveGridCap: 5, pillTierCap: 3, battlePillSlotsCap: 2 },
  { realmIndex: 5, realmName: '元婴出窍', weaponLevelCap: 132, weaponStarCap: 5, guardianRankCap: 6, guardianSlots: 3, guardianGuCap: 30, guardianApertureCap: 9, guardianEngraveCap: 0, formationPracticeCap: 5.5, caveGridCap: 6, pillTierCap: 4, battlePillSlotsCap: 2 },
  { realmIndex: 6, realmName: '化神尊者', weaponLevelCap: 148, weaponStarCap: 5, guardianRankCap: 8, guardianSlots: 4, guardianGuCap: 30, guardianApertureCap: 9, guardianEngraveCap: 30, formationPracticeCap: 8.0, caveGridCap: 6, pillTierCap: 5, battlePillSlotsCap: 2 },
  { realmIndex: 7, realmName: '化神圆满', weaponLevelCap: 164, weaponStarCap: 5, guardianRankCap: 9, guardianSlots: 4, guardianGuCap: 30, guardianApertureCap: 9, guardianEngraveCap: 60, formationPracticeCap: 9.5, caveGridCap: 6, pillTierCap: 5, battlePillSlotsCap: 2 },
  { realmIndex: 8, realmName: '炼虚初期', weaponLevelCap: 180, weaponStarCap: 5, guardianRankCap: 10, guardianSlots: 4, guardianGuCap: 30, guardianApertureCap: 9, guardianEngraveCap: 60, formationPracticeCap: 11.0, caveGridCap: 6, pillTierCap: 6, battlePillSlotsCap: 2 },
  { realmIndex: 9, realmName: '合体初期', weaponLevelCap: 190, weaponStarCap: 5, guardianRankCap: 11, guardianSlots: 4, guardianGuCap: 30, guardianApertureCap: 9, guardianEngraveCap: 60, formationPracticeCap: 13.5, caveGridCap: 6, pillTierCap: 7, battlePillSlotsCap: 2 },
  { realmIndex: 10, realmName: '大乘圆满', weaponLevelCap: 200, weaponStarCap: 5, guardianRankCap: 11, guardianSlots: 4, guardianGuCap: 30, guardianApertureCap: 9, guardianEngraveCap: 60, formationPracticeCap: 16.0, caveGridCap: 6, pillTierCap: 8, battlePillSlotsCap: 2 },
  { realmIndex: 11, realmName: '太初真仙', weaponLevelCap: 300, weaponStarCap: 5, guardianRankCap: 11, guardianSlots: 4, guardianGuCap: 30, guardianApertureCap: 9, guardianEngraveCap: 60, formationPracticeCap: 32.0, caveGridCap: 6, pillTierCap: 9, battlePillSlotsCap: 2 },
] as const;

export function realmCapFor(realmIndex: number): UnifiedRealmCapSpec {
  const idx = Math.max(0, Math.min(REALM_CAP_TABLE.length - 1, Math.floor(realmIndex)));
  return REALM_CAP_TABLE[idx];
}

/** 七大道自然经验 1..7 重阈值（跨世永久保留，与考官阶位取高合流） */
export const DAO_MASTERY_EXP_THRESHOLDS = [
  0, 120, 400, 1_200, 3_000, 7_500, 18_000, 40_000,
] as const;

/** 大道 0..7 重对应破限梯度常数（索引 = 阶位 0..7） */
export const DAO_CAP_OVERRIDE_TABLE = {
  /** 剑道：武器等级破限增量 & 跨阶虚影衰减削弱比例(0..1) */
  swordWeaponLevelLift: [0, 5, 10, 18, 28, 42, 58, 80] as readonly number[],
  swordSealDecayRelief: [0, 0.12, 0.24, 0.36, 0.50, 0.68, 0.85, 1.0] as readonly number[],
  /** 心道/星道：护道人转数提前解封增量 & 护道人战力承载增幅 */
  starGuardianRankLift: [0, 0, 1, 1, 2, 3, 4, 5] as readonly number[],
  starGuardianPowerCapBonus: [0, 0.10, 0.20, 0.32, 0.45, 0.62, 0.80, 1.0] as readonly number[],
  /** 阵道：洞府练功大阵效率上限额外倍率增幅（0..+2.00即最高×3） */
  formationPracticeCapBonus: [0, 0.15, 0.30, 0.52, 0.80, 1.15, 1.55, 2.0] as readonly number[],
  /** 丹道：可提前服用高品丹药跨境阶数 & 丹毒/精丹承载倍率 */
  alchemyPillTierLift: [0, 0, 0, 1, 1, 2, 2, 3] as readonly number[],
  alchemyDoseCapMult: [1, 1.15, 1.30, 1.55, 1.85, 2.20, 2.60, 3.0] as readonly number[],
  /** 脉道：气血与神识承载破限增幅 */
  meridianCapBonus: [0, 0.15, 0.30, 0.48, 0.68, 0.88, 1.05, 1.20] as readonly number[],
  /** 宗道：提前开放分身/亲传席位增量 */
  sectSlotLift: [0, 0, 0, 1, 1, 1, 2, 2] as readonly number[],
  /** 商道：黑市/客卿境界上限提前跨境数 */
  marketRealmLift: [0, 0, 0, 1, 1, 1, 2, 2] as readonly number[],
} as const;

type StudyAmounts = Partial<Record<SingularityId, number>>;
export interface DaoStudy {
  daySeconds: number;
  opening: number;
  practiceSeconds: number;
  demand: StudyAmounts;
  paid: StudyAmounts;
  caveSeconds: number;
  travelSeconds: number;
  travelReceipt: boolean;
  trips: number;
  first: Partial<Record<SingularityId, string[]>>;
  practiced: string[];
}

export interface DaoMasteryState {
  study?: DaoStudy;
  /** 七大道各自的自然累计经验（跨世保留） */
  exp: Partial<Record<SingularityId, number>>;
  /** 由自然经验折算的 0..7 阶位（运行时与 daoTiers 取 max） */
  naturalTier: Partial<Record<SingularityId, number>>;
}

export interface CapOverrideLine {
  dimension: 'weapon' | 'guardian' | 'formation' | 'alchemy' | 'meridian' | 'sect' | 'market';
  dao: SingularityId;
  daoTier: number;
  baseLabel: string;
  overrideLabel: string | null;
  effectiveLabel: string;
  baseValue: number;
  effectiveValue: number;
  lifted: boolean;
}

export interface EffectiveCapsSnapshot {
  realm: UnifiedRealmCapSpec;
  weaponLevelCap: number;
  weaponSealDecayRelief: number;
  guardianRankCap: number;
  guardianSlots: number;
  guardianGuCap: number;
  guardianApertureCap: number;
  guardianEngraveCap: number;
  guardianPowerCapBonus: number;
  formationPracticeCap: number;
  caveGridCap: 0 | 5 | 6;
  pillTierCap: number;
  alchemyDoseCapMult: number;
  meridianCapBonus: number;
  sectSlotLift: number;
  marketRealmLift: number;
  lines: Record<CapOverrideLine['dimension'], CapOverrideLine>;
}

/* ============================================================================
 * 三、世界 BOSS「割草 × 挑战 BOSS」冻结配置与状态契约
 * ========================================================================== */

export type WorldBossId =
  | 'red_furnace_lord'
  | 'nether_bone_emperor'
  | 'vermilion_phoenix'
  | 'abyss_kun'
  | 'chaos_sovereign';

export type WorldBossMechanicId =
  | 'horde_shield_shatter'   // 万妖护体 → 割草炸盾
  | 'bone_tide_snowball'     // 招魂骨海 + 魂火滚雪球
  | 'fire_pillars_nirvana'   // 火羽献祭柱 → 走位割草断涅槃 + 满怒球
  | 'bullet_star_core'       // 吞噬弹幕反吐核爆 + 双相割草
  | 'chaos_dual_rotation';   // 上界双机制轮换

export type WorldBossBattleMode = 'daily_raid' | 'true_kill';

export const WORLD_BOSS_DAILY_TICKETS = 2;
export const WORLD_BOSS_TICKET_CAP = 6; // 最多蓄积 3 日额度，防打卡焦虑
export const WORLD_BOSS_TICKET_REGEN_MS = 12 * 60 * 60 * 1000; // 每 12 小时补 1 枚（= 每日 2 枚）
export const WORLD_BOSS_SWEEP_RATIO = 0.9; // 一键扫荡取历史最高碎管数 90%
export const WORLD_BOSS_RAID_DURATION_SEC = 75;
export const WORLD_BOSS_KILL_DURATION_SEC = 120;
export const WORLD_BOSS_MAX_BARS = 30;
export const WORLD_BOSS_BAR_MILESTONES = [1, 3, 5, 8, 12, 18, 25, 30] as const;

export interface WorldBossSpec {
  id: WorldBossId;
  order: 1 | 2 | 3 | 4 | 5;
  name: string;
  title: string;
  lifeIndex: number;
  /** 解锁日常 75s 割草讨伐所需塔层 */
  raidUnlockStage: number;
  /** 解锁 120s 真身斩杀战所需塔层 */
  killUnlockStage: number;
  mechanic: WorldBossMechanicId;
  mechanicName: string;
  mechanicSummary: string;
  /** 每日讨伐基础镇世魂晶基准（按碎管阶梯发放） */
  baseCrystalsPerRaid: number;
  /** 首杀真身奖励魂晶 */
  firstKillCrystals: number;
  /** 视觉主色与辅色 */
  color: string;
  accent: string;
  /** 真身血量相对同段镇域妖王的基准倍率 */
  trueKillHpScale: number;
  /** 日常单管起始血量相对当段基准 */
  barHpBaseScale: number;
}

export const WORLD_BOSS_SPECS: readonly WorldBossSpec[] = [
  {
    id: 'red_furnace_lord',
    order: 1,
    name: '赤炉冥渊主',
    title: '第一世镇世凶兽',
    lifeIndex: 1,
    raidUnlockStage: 100, // 2-50 筑基圆满
    killUnlockStage: 200, // 4-50 金丹末
    mechanic: 'horde_shield_shatter',
    mechanicName: '万妖护体 · 割草炸盾',
    mechanicSummary: 'BOSS 展开 75% 减伤冥壳并召出冥炉妖潮，每割死 1 只小妖化作煞火轰盾，炸碎护盾进入 8 秒 2.8 倍易伤瘫痪！',
    baseCrystalsPerRaid: 4,
    firstKillCrystals: 12,
    color: '#d9573b',
    accent: '#f5b85b',
    trueKillHpScale: 2.4,
    barHpBaseScale: 0.42,
  },
  {
    id: 'nether_bone_emperor',
    order: 2,
    name: '九幽万骨皇',
    title: '第二世镇世魔皇',
    lifeIndex: 2,
    raidUnlockStage: 250, // 5-50 元婴初
    killUnlockStage: 350, // 7-50 元婴圆满
    mechanic: 'bone_tide_snowball',
    mechanicName: '招魂骨海 · 魂火滚雪球',
    mechanicSummary: '无尽骨兵涌入战场，每割 10 只叠一层「杀意沸腾」（范围/攻速/伤害暴涨），拾取碧绿魂火触发万魂齐射狂轰骨皇！',
    baseCrystalsPerRaid: 6,
    firstKillCrystals: 18,
    color: '#7c5cbf',
    accent: '#5ce1b8',
    trueKillHpScale: 2.8,
    barHpBaseScale: 0.46,
  },
  {
    id: 'vermilion_phoenix',
    order: 3,
    name: '焚天朱雀残灵',
    title: '第三世焚空古神',
    lifeIndex: 3,
    raidUnlockStage: 400, // 8-50 化神圆满
    killUnlockStage: 500, // 10-50 炼虚圆满
    mechanic: 'fire_pillars_nirvana',
    mechanicName: '火羽妖柱 · 割草断涅槃',
    mechanicSummary: '蓄力焚天涅槃时降下 3 座火灵簇拥的献祭柱；冲阵割草拆柱瞬间打断大招，爆出满地满怒灵珠全队连开大招！',
    baseCrystalsPerRaid: 9,
    firstKillCrystals: 24,
    color: '#e86a3a',
    accent: '#ffe07a',
    trueKillHpScale: 3.1,
    barHpBaseScale: 0.5,
  },
  {
    id: 'abyss_kun',
    order: 4,
    name: '太古噬界鲲',
    title: '第四世飞升守界巨兽',
    lifeIndex: 4,
    raidUnlockStage: 550, // 11-50 大乘初
    killUnlockStage: 600, // 12-50 大乘圆满
    mechanic: 'bullet_star_core',
    mechanicName: '吞弹星核 · 反吐核爆',
    mechanicSummary: '闪避擦弹、护道人挡弹与割杀幼鲲皆为中央「反噬星核」充能，满能引爆瞬间清空全屏弹幕反炸巨额真伤！',
    baseCrystalsPerRaid: 12,
    firstKillCrystals: 32,
    color: '#3e7bb6',
    accent: '#9ee6ff',
    trueKillHpScale: 3.5,
    barHpBaseScale: 0.54,
  },
  {
    id: 'chaos_sovereign',
    order: 5,
    name: '混沌原初魔神',
    title: '上界深渊无尽魔尊',
    lifeIndex: 5,
    raidUnlockStage: 601, // 13-1 飞升上界
    killUnlockStage: 650, // 13-50 深渊一重
    mechanic: 'chaos_dual_rotation',
    mechanicName: '混沌双相 · 机制轮转',
    mechanicSummary: '每周轮转两套镇世割草机制并附带深渊词缀，专产上界仙源、神器满星材料与无限荣誉碎管榜！',
    baseCrystalsPerRaid: 16,
    firstKillCrystals: 45,
    color: '#9b4fd4',
    accent: '#f7c96e',
    trueKillHpScale: 4.0,
    barHpBaseScale: 0.6,
  },
] as const;

export const WORLD_BOSS_MAP: Record<WorldBossId, WorldBossSpec> = Object.fromEntries(
  WORLD_BOSS_SPECS.map((s) => [s.id, s]),
) as Record<WorldBossId, WorldBossSpec>;

export interface WorldBossRecord {
  bestBarsBroken: number;
  claimedBarMilestones: number[];
  everSlain: boolean;
  lifeSlain: boolean;
  totalRaids: number;
}

export interface WorldBossState {
  tickets: number;
  lastTicketAt: number;
  crystals: number;
  lifeRebirthSeals: number;
  records: Partial<Record<WorldBossId, WorldBossRecord>>;
  /** 已兑换的每周/当世商店计数（防无限刷） */
  shopPurchases?: Record<string, number>;
}

/** 战中向 HUD 与世界 BOSS 渲染器输出的实时只读快照 */
export interface WorldBossLiveHud {
  bossId: WorldBossId;
  mode: WorldBossBattleMode;
  mechanic: WorldBossMechanicId;
  timeRemainingSec: number;
  timeLimitSec: number;
  /** 日常讨伐：已打碎血管数 & 当前管血占比(0..1) */
  barsBroken: number;
  maxBars: number;
  currentBarRatio: number;
  /** 真身斩杀：总血占比(0..1) & 当前阶段(1|2|3) */
  bossHpRatio: number;
  phase: 1 | 2 | 3;
  /** 机制状态（供 HUD 与 Canvas 渲染器共用） */
  shieldActive: boolean;
  shieldRatio: number;
  vulnerableSec: number;
  frenzyStacks: number;
  frenzyMax: number;
  pillarsAlive: number;
  nirvanaCastRatio: number;
  starCoreRatio: number;
  hordeKills: number;
  totalDamage: number;
  bannerText: string | null;
}

export interface WorldBossBattleOutcome {
  bossId: WorldBossId;
  mode: WorldBossBattleMode;
  victory: boolean;
  barsBroken: number;
  totalDamage: number;
  hordeKills: number;
  shieldBreaks: number;
  pillarsBroken: number;
  starCoreBlasts: number;
  durationSec: number;
  usedManual: boolean;
}

/* ============================================================================
 * 四、中长线轮回天门四印 × 九件太古轮回神器体系
 * ========================================================================== */

export type ReincarnationArtifactId =
  | 'ten_thousand_swords_box'
  | 'spring_autumn_mirror'
  | 'star_myriad_seal'
  | 'heaven_palm_bottle'
  | 'demon_blood_gourd'
  | 'kunlun_forge_anvil'
  | 'primordial_dao_stele'
  | 'world_bell'
  | 'eternal_chronicle';

export type ArtifactTier = 'genesis' | 'breach' | 'sovereign';

export interface ReincarnationArtifactSpec {
  id: ReincarnationArtifactId;
  tier: ArtifactTier;
  name: string;
  tag: string;
  /** 最早允许进入 3 选 1 候选池的轮回次数（1=首转启世必现） */
  minRebirthIndex: number;
  color: string;
  effectSummary1Star: string;
  effectSummary5Star: string;
  /** 1★..5★ 核心数值系数表 */
  starValues: readonly [number, number, number, number, number];
}

export const REINCARNATION_ARTIFACTS: readonly ReincarnationArtifactSpec[] = [
  {
    id: 'ten_thousand_swords_box',
    tier: 'genesis',
    name: '万剑归宗匣',
    tag: '割草清屏',
    minRebirthIndex: 1,
    color: '#5ad6b0',
    effectSummary1Star: '开局永久展开护体太古剑域自动割草，对历世已通关旧层伤害 ×2.5',
    effectSummary5Star: '剑域范围翻倍，旧层伤害 ×4.0，每斩 12 怪齐射无视防御太古剑雨',
    starValues: [2.5, 2.85, 3.2, 3.6, 4.0],
  },
  {
    id: 'spring_autumn_mirror',
    tier: 'genesis',
    name: '春秋轮回镜',
    tag: '极速跳关印钞',
    minRebirthIndex: 1,
    color: '#e5b95c',
    effectSummary1Star: '挂机灵石与修为速度永久 ×2.0；旧域战力碾压时每战缩地连跳 5 关并补全额基础石',
    effectSummary5Star: '挂机速度 ×3.2；旧域可直跳每 10 关与镇域大妖王，20 分钟重返前世巅峰',
    starValues: [2.0, 2.3, 2.6, 2.9, 3.2],
  },
  {
    id: 'star_myriad_seal',
    tier: 'genesis',
    name: '星宿万灵印',
    tag: '护道人养爹',
    minRebirthIndex: 1,
    color: '#b78bfa',
    effectSummary1Star: '护道人境界解封永久额外 +2 阶，全属性 +35%，每日世界 BOSS 镇世魂晶 +25%',
    effectSummary5Star: '护道人提前解封 +3 阶、全属性 +75%，进战全队满怒起手放大招',
    starValues: [0.35, 0.45, 0.55, 0.65, 0.75],
  },
  {
    id: 'heaven_palm_bottle',
    tier: 'breach',
    name: '掌天青瓶',
    tag: '丹阵永动机',
    minRebirthIndex: 2,
    color: '#4fd1c5',
    effectSummary1Star: '洞府灵草生长与练功大阵效率 ×2.2，成丹必出双份，丹/阵道经验 +80%',
    effectSummary5Star: '洞府练功效率 ×3.5，炼丹无视火候稳出上品/仙品，丹阵经验翻倍',
    starValues: [2.2, 2.5, 2.8, 3.15, 3.5],
  },
  {
    id: 'demon_blood_gourd',
    tier: 'breach',
    name: '噬魔血葫芦',
    tag: '心魔暴富',
    minRebirthIndex: 2,
    color: '#e5534b',
    effectSummary1Star: '心魔贪宝妖与妖将乱入率翻倍，劫池倍率 +0.5×，战败劫池折损降至 15%',
    effectSummary5Star: '劫池倍率 +1.2×，斩杀心魔化身额外产 1 份镇世魂晶并刷新金光单元',
    starValues: [0.5, 0.65, 0.8, 1.0, 1.2],
  },
  {
    id: 'kunlun_forge_anvil',
    tier: 'breach',
    name: '昆仑锻神砧',
    tag: '武器破限',
    minRebirthIndex: 2,
    color: '#f0944d',
    effectSummary1Star: '所有武器强化上限无视境界额外 +25 级，淬锋「剑鸣大成」连跳率翻倍，器魄 +60%',
    effectSummary5Star: '武器上限额外 +50 级，器魄 +120%，每强化 20 级附加额外锻神破甲伤',
    starValues: [25, 30, 36, 43, 50],
  },
  {
    id: 'primordial_dao_stele',
    tier: 'sovereign',
    name: '鸿蒙悟道碑',
    tag: '大道飞升',
    minRebirthIndex: 3,
    color: '#6ec3ff',
    effectSummary1Star: '全七大道自然经验获取永久 ×2.0，每总计提升 1 重大道给主角独立增伤 +3%',
    effectSummary5Star: '七大道经验 ×3.2，大道破限同时享有副大道 50% 破限联动额度',
    starValues: [2.0, 2.3, 2.6, 2.9, 3.2],
  },
  {
    id: 'world_bell',
    tier: 'sovereign',
    name: '镇世镇魂钟',
    tag: '世界 BOSS 核弹',
    minRebirthIndex: 3,
    color: '#f5c26b',
    effectSummary1Star: '世界 BOSS 战割草炸盾与魂火叠层效率翻倍，讨伐令上限 +2、每日多送 1 次免费讨伐',
    effectSummary5Star: '世界 BOSS 最后 15 秒触发洪钟镇界（全队必定暴击且攻速暴涨），魂晶 +40%',
    starValues: [2.0, 2.3, 2.6, 2.9, 3.2],
  },
  {
    id: 'eternal_chronicle',
    tier: 'sovereign',
    name: '轮回长生录',
    tag: '万法归一',
    minRebirthIndex: 3,
    color: '#f4d993',
    effectSummary1Star: '每拥有 1 件其他太古神器，全队攻防与修为产速 +12%；轮回可额外保留 1 道命格',
    effectSummary5Star: '每件神器增益升至 +20%；凡间全部境界压制衰减统一减半',
    starValues: [0.12, 0.14, 0.16, 0.18, 0.20],
  },
] as const;

export const REINCARNATION_ARTIFACT_MAP: Record<ReincarnationArtifactId, ReincarnationArtifactSpec> =
  Object.fromEntries(REINCARNATION_ARTIFACTS.map((a) => [a.id, a])) as Record<
    ReincarnationArtifactId,
    ReincarnationArtifactSpec
  >;

export const MAX_ARTIFACT_STARS = 5;
export const ARTIFACT_UPGRADE_CRYSTAL_COST = [0, 12, 24, 42, 68] as const; // 1★->2★ .. 4★->5★
export const REBIRTH_SEAL_CRYSTAL_COST = 8; // 8 镇世魂晶兑换 1 枚轮回信物

export interface ReincarnationArtifactState {
  owned: Partial<Record<ReincarnationArtifactId, number>>;
  pendingChoices: ReincarnationArtifactId[];
}

export interface ReincarnationGateSpec {
  /** 面向第几次轮回（1=首世结束开启第1次轮回, 2=第2次, 3=第3次, 4=第4次及以上） */
  rebirthNumber: 1 | 2 | 3 | 4;
  title: string;
  requiredRealmIndex: number;
  requiredTowerStage: number;
  requiredWorldBossId: WorldBossId;
  requiredRebirthSeals: number;
  /** 柔性凡胎界壁生效起始关（仅在未达标时给予显性界壁压制，不硬锁死空气墙） */
  barrierStartStage: number;
}

export const REINCARNATION_GATE_SPECS: readonly ReincarnationGateSpec[] = [
  {
    rebirthNumber: 1,
    title: '第一世轮回天门',
    requiredRealmIndex: 4, // 金丹大道
    requiredTowerStage: 200, // 4-50
    requiredWorldBossId: 'red_furnace_lord',
    requiredRebirthSeals: 3,
    barrierStartStage: 201,
  },
  {
    rebirthNumber: 2,
    title: '第二世轮回天门',
    requiredRealmIndex: 5, // 元婴出窍
    requiredTowerStage: 350, // 7-50
    requiredWorldBossId: 'nether_bone_emperor',
    requiredRebirthSeals: 4,
    barrierStartStage: 351,
  },
  {
    rebirthNumber: 3,
    title: '第三世轮回天门',
    requiredRealmIndex: 8, // 炼虚初期
    requiredTowerStage: 500, // 10-50
    requiredWorldBossId: 'vermilion_phoenix',
    requiredRebirthSeals: 5,
    barrierStartStage: 501,
  },
  {
    rebirthNumber: 4,
    title: '第四世轮回天门',
    requiredRealmIndex: 10, // 大乘圆满
    requiredTowerStage: 600, // 12-50
    requiredWorldBossId: 'abyss_kun',
    requiredRebirthSeals: 6,
    barrierStartStage: 601,
  },
] as const;

export interface ReincarnationSealStatus {
  id: 'realm' | 'tower' | 'world_boss' | 'rebirth_seals';
  label: string;
  currentText: string;
  targetText: string;
  met: boolean;
  jumpSystem: SystemId | 'world_boss' | 'hub';
}

export interface ReincarnationGateStatus {
  spec: ReincarnationGateSpec;
  seals: readonly ReincarnationSealStatus[];
  metCount: number;
  ready: boolean;
  /** 若刚完成轮回尚有神器待选 */
  hasPendingArtifactChoice: boolean;
}

/* ============================================================================
 * 五、每日 15 分钟四拍 Routine & 未来三站前瞻预告契约
 * ========================================================================== */

export type DailyBeatId = 'coffer_harvest' | 'world_boss_raid' | 'core_upgrade_push' | 'star_dao_craft';

export interface DailyRoutineState {
  dayKey: string; // YYYY-MM-DD 本地自然日
  completedBeats: DailyBeatId[];
  raidsDoneToday: number;
  stagesPushedToday: number;
}

export interface DailyBeatStatus {
  id: DailyBeatId;
  title: string;
  subtitle: string;
  estMinutes: number;
  done: boolean;
  unlocked: boolean;
  jumpSystem: SystemId | 'world_boss' | 'hub';
}

export interface DailyRoutineSummary {
  dayKey: string;
  beats: readonly DailyBeatStatus[];
  doneCount: number;
  unlockedCount: number;
  worldBossTickets: number;
  worldBossTicketCap: number;
}

export interface FutureHorizonStation {
  id: string;
  title: string;
  unlockStage: number;
  unlockRealmIndex: number;
  unlockConditionText: string;
  rewardHook: string;
  hoardTip: string;
  hoardResourceLabel?: string;
  hoardCurrent?: number;
  hoardRecommended?: number;
  system: SystemId | 'world_boss';
}

export const FUTURE_HORIZON_SYSTEMS: readonly FutureHorizonStation[] = [
  {
    id: 'horizon_starter_guardian',
    title: '星宿初降 · 首位护道人',
    unlockStage: 10,
    unlockRealmIndex: 1,
    unlockConditionText: '打通第 1-10 关或破炼气圆满',
    rewardHook: '领 10 张请星令，常驻首十连必得护道人，首位自动入阵。',
    hoardTip: '开阁后留 180 灵石，主兵可直升 Lv.5',
    system: 'talents',
  },
  {
    id: 'horizon_cave_array',
    title: '五方洞府 · 聚灵练功大阵',
    unlockStage: 50,
    unlockRealmIndex: 2,
    unlockConditionText: '斩杀玄鳞妖蟒（1-50）并渡劫筑基',
    rewardHook: '开启 5×5 洞府摆五行练功大阵翻倍涨修为，同步开 2 号护道席位与武器 Lv.40 上限',
    hoardTip: '筑基后产出的青灵草可先应急换灵气，建议留 20 株给金丹丹房翻三倍价值',
    system: 'cave',
  },
  {
    id: 'horizon_first_world_boss',
    title: '1 号世界 BOSS · 赤炉冥渊主',
    unlockStage: 100,
    unlockRealmIndex: 3,
    unlockConditionText: '打通第 2-50 关（筑基圆满）',
    rewardHook: '开启每日 75 秒割草炸盾讨伐，稳定产限量「镇世魂晶」换轮回信物与尊者',
    hoardTip: '每天 2 枚讨伐令最多蓄积 6 枚（3 天不浪费），早开早攒第一世轮回信物',
    system: 'world_boss',
  },
  {
    id: 'horizon_alchemy_hall',
    title: '金丹控火丹房 · 战备神丹',
    unlockStage: 150,
    unlockRealmIndex: 4,
    unlockConditionText: '打通第 3-50 关并渡劫结丹',
    rewardHook: '灵草炼丹价值 ×3，开第 3 护道席位，金丹且通 4-13 可备双丹。',
    hoardTip: '先留 20 株青灵草，按丹方补齐配药再开炉',
    system: 'alchemy',
  },
  {
    id: 'horizon_first_reincarnation',
    title: '第一世轮回天门 · 太古神器三选一',
    unlockStage: 200,
    unlockRealmIndex: 4,
    unlockConditionText: '金丹通第 4-50 关 + 本世斩杀赤炉冥渊主真身 + 集齐 3 枚轮回信物',
    rewardHook: '开启太古轮回神器殿，自选 1 件永不封印的启世神器，转生割草碾穿前 200 关！',
    hoardTip: '每 8 枚镇世魂晶可换 1 枚信物，先留足 24 枚再换其他物品',
    system: 'prestige',
  },
  {
    id: 'horizon_nascent_stars',
    title: '元婴星盘 · 八转仙窍与 2 号世界 BOSS',
    unlockStage: 250,
    unlockRealmIndex: 5,
    unlockConditionText: '打通第 5-50 关破境元婴',
    rewardHook: '元婴开分身，6-15 深入星宫，6-35 再战九幽万骨皇',
    hoardTip: '先备好第四位护道人，再用仙窍灵材开格，激活 3 格和 9 格加成',
    system: 'clones',
  },
] as const;
