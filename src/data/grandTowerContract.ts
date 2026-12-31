/**
 * 10e / V9 跨模块冻结契约（纯类型与只读数学常数）
 *
 * 本文件由主分支预提交冻结，Codex A、Codex B 与前端 UI 共享导入，
 * 并行开发期间严禁修改本文件或 src/types/game.ts，以保证双机零合并冲突。
 */

export const GRAND_DOMAINS_COUNT = 12;
export const STAGES_PER_DOMAIN = 50;
export const MORTAL_GRAND_CAP = GRAND_DOMAINS_COUNT * STAGES_PER_DOMAIN; // 600
export const GRAND_ABYSS_START = MORTAL_GRAND_CAP + 1; // 601
export const GRAND_ABYSS_BAND_SIZE = 50;

export type GrandStageRole = 'blitz' | 'formation' | 'elite' | 'anomaly' | 'miniboss' | 'hardwall' | 'domain_boss';

export interface GrandStageRef {
  /** 1-based 全局连续关号（1..600 凡间，601+ 上界深渊） */
  stage: number;
  /** 1-based 域号（1..12 凡间，13+ 深渊） */
  domain: number;
  /** 1-based 域内关位（1..50） */
  slot: number;
  /** 展示标签，如 "1-1"、"1-15"、"12-50"、"13-1" */
  label: string;
  /** 是否进入上界无尽深渊（stage >= 601） */
  abyss: boolean;
  /** 微观 5 关 + 硬墙/镇域妖王角色定位 */
  role: GrandStageRole;
  /** 是否为硬墙关（15 / 30 / 45） */
  isHardWall: boolean;
  /** 是否为常规小头目（逢 5 且非 50） */
  isMiniBoss: boolean;
  /** 是否为镇域大妖王（逢 50） */
  isDomainBoss: boolean;
}

/** 纯坐标换算：将连续关号转为域-关结构与微观角色 */
export function toGrandStageRef(rawStage: number): GrandStageRef {
  const stage = Math.max(1, Math.floor(rawStage));
  const domain = Math.floor((stage - 1) / STAGES_PER_DOMAIN) + 1;
  const slot = ((stage - 1) % STAGES_PER_DOMAIN) + 1;
  const abyss = stage >= GRAND_ABYSS_START;
  const isDomainBoss = slot === STAGES_PER_DOMAIN;
  const isHardWall = slot === 15 || slot === 30 || slot === 45;
  const isMiniBoss = !isDomainBoss && slot % 5 === 0;
  let role: GrandStageRole;
  if (isDomainBoss) role = 'domain_boss';
  else if (isHardWall) role = 'hardwall';
  else if (isMiniBoss) role = 'miniboss';
  else if (slot % 5 === 4) role = 'anomaly';
  else if (slot % 5 === 3) role = 'elite';
  else if (slot % 5 === 2) role = 'formation';
  else role = 'blitz';
  return { stage, domain, slot, label: `${domain}-${slot}`, abyss, role, isHardWall, isMiniBoss, isDomainBoss };
}

/**
 * 10e §2.1 冻结域内陡峭锯齿曲线 domShape(slot)
 * j=1 -> 1.00, j=15 -> 1.95, j=30 -> 3.91, j=45 -> 7.82, j=49 -> 8.63, j=50 -> 12.19
 */
export function grandDomShape(slot: number): number {
  const j = Math.max(1, Math.min(STAGES_PER_DOMAIN, Math.floor(slot)));
  let m = 1.025 ** (j - 1) * 1.06 ** Math.floor(j / 5);
  if (j >= 15) m *= 1.16;
  if (j >= 30) m *= 1.16;
  if (j >= 45) m *= 1.16;
  if (j === 50) m *= 1.3;
  return m;
}

/** 10e §2.1 整关血量秒系数 B(slot) */
export function grandStageHpBudget(slot: number, domain = 1): number {
  const j = Math.max(1, Math.min(STAGES_PER_DOMAIN, Math.floor(slot)));
  if (j === 50) return 34;
  // 方案 I 在前期留出未解锁的主修席和超额主兵空间。第一道硬墙及
  // 随后的两名头目按上域预算渐进恢复血量。不读取玩家配置或蓄势。
  if (domain > 1 && (j === 15 || j === 20 || j === 25)) {
    const L = domainBudgetFor(domain - 1).maxSpreadL
    const low = DOMAIN_BUDGET_SPECS[0].from
    const high = DOMAIN_BUDGET_SPECS[1].to
    // 重甲未破时只承受 65% 伤害，首墙需另留连续作战的破甲时间。
    const entry = j === 15 ? .56 : .65
    const share = entry + (1 - entry) * ((L - low) / (high - low)) ** 2
    return (j === 15 ? 22 : 18) * share
  }
  if (j === 15 || j === 30 || j === 45) return 22;
  if (j % 5 === 0) return 18;
  const mod = j % 5;
  if (mod === 1) return 7;
  if (mod === 2) return 9;
  if (mod === 3) return 10;
  return 12; // mod === 4
}

/** 10e §2.1 敌方攻势威胁倍率（硬墙与镇域妖王提供真实生存压迫） */
export function grandStageThreatMult(slot: number): number {
  const j = Math.max(1, Math.min(STAGES_PER_DOMAIN, Math.floor(slot)));
  if (j === 50) return 1.45;
  if (j === 15 || j === 30 || j === 45) return 1.28;
  if (j % 5 === 0) return 1.12;
  return 1.0;
}

/** 10e §2.1 宽容战斗限时（秒），杜绝 0.2 秒脆弱限时卡点 */
export function grandStageTimeLimitSec(slot: number): number {
  const j = Math.max(1, Math.min(STAGES_PER_DOMAIN, Math.floor(slot)));
  if (j === 50) return 60;
  if (j === 15 || j === 30 || j === 45 || j % 5 === 0) return 45;
  return 30;
}

/** V15 同域上限。保留小数域坐标，窗口两端的一阶导数均为零。 */
export const DOMAIN_BUDGET_SPECS = [
  { start: 2, end: 5, from: 2.5, to: 4.5 },
  { start: 6, end: 9, from: 4.5, to: 5.8 },
] as const

export function domainBudgetFor(domain: number) {
  for (const { start, end, from, to } of DOMAIN_BUDGET_SPECS) {
    if (domain >= end) continue
    const t = Math.max(0, (domain - start) / (end - start))
    return { maxSpreadL: from + (to - from) * t * t * (3 - 2 * t) }
  }
  return { maxSpreadL: DOMAIN_BUDGET_SPECS[1].to }
}

/** 10e §4.1 外部心魔三档常数 */
export type HeartDemonTierId = 'clear' | 'restless' | 'calamity';

export interface HeartDemonTierSpec {
  id: HeartDemonTierId;
  name: string;
  minGauge: number;
  maxGauge: number;
  enemyHpMult: number;
  enemySpeedMult: number;
  baseIntrusionRate: number;
  anomalyIntrusionRate: number;
  poolMultiplier: number;
}

export const HEART_DEMON_TIERS: readonly HeartDemonTierSpec[] = [
  {
    id: 'clear',
    name: '清澄',
    minGauge: 0,
    maxGauge: 29,
    enemyHpMult: 1.0,
    enemySpeedMult: 1.0,
    baseIntrusionRate: 0.03,
    anomalyIntrusionRate: 0.054,
    poolMultiplier: 1.0,
  },
  {
    id: 'restless',
    name: '躁动',
    minGauge: 30,
    maxGauge: 69,
    enemyHpMult: 1.15,
    enemySpeedMult: 1.1,
    baseIntrusionRate: 0.18,
    anomalyIntrusionRate: 0.324,
    poolMultiplier: 1.6,
  },
  {
    id: 'calamity',
    name: '魔劫',
    minGauge: 70,
    maxGauge: 100,
    enemyHpMult: 1.32,
    enemySpeedMult: 1.18,
    baseIntrusionRate: 0.35,
    anomalyIntrusionRate: 0.63,
    poolMultiplier: 2.5,
  },
] as const;

export const HEART_DEMON_LIMITS = {
  maxGauge: 100,
  igniteTier2Target: 30,
  igniteTier3Target: 70,
  externalSourceCap: 85,
  fullGaugePoolMult: 3.2,
  slayBonusMult: 1.25,
  defeatRetainRatio: 0.6,
  goblinCashCooldownMin: 360,
  avatarCashCooldownMin: 720,
  poolRollingWindowMin: 60,
  poolRollingCashCapMin: 6,
  clarityDurationSec: 600,
  clarityYieldBonus: 0.3,
  minPressureForCash: 0.7,
} as const;

export function heartDemonTierFor(gauge: number): HeartDemonTierSpec {
  const g = Math.max(0, Math.min(100, Math.floor(gauge)));
  if (g >= 70) return HEART_DEMON_TIERS[2];
  if (g >= 30) return HEART_DEMON_TIERS[1];
  return HEART_DEMON_TIERS[0];
}

export type HeartDemonIntrusionKind = 'light_pouch' | 'crimson_goblin' | 'corrupted_general' | 'demon_avatar';

export interface HeartDemonPoolState {
  /** 已锁定可安全落袋的劫池灵石（斩魔即锁） */
  lockedStones: number;
  /** 未锁定本趟在途劫池灵石（主动撤离 100%，战败折半） */
  unlockedStones: number;
  /** 滚动 60 有效分钟内已兑现的劫池等效挂机分钟 */
  rollingCashMinUsed: number;
  /** 上次滚动窗口更新时间（有效分钟累计） */
  effectiveMinutes: number;
  /** 上次领取贪宝妖现金大货的有效分钟时刻 */
  lastGoblinCashMin: number;
  /** 上次领取心魔化身现金大货的有效分钟时刻 */
  lastAvatarCashMin: number;
  /** 合格新关计数（每 10 关产 1 次跨阶胚机会） */
  qualifiedFrontierClears: number;
  /** 上次发放跨阶胚的有效分钟时刻（≥30 分间隔） */
  lastEmbryoMin: number;
  /** 上次发放特材包的有效分钟时刻（≥10 分间隔） */
  lastMaterialPackMin: number;
  /** 待手拆秘匣队列（按 09 门禁过滤内容） */
  pendingBoxes: GrandLootBox[];
}

export type GrandLootBoxKind = 'blood_pouch' | 'essence_coffer' | 'demon_relic_box' | 'idle_fortune_box' | 'tribulation_box';

export interface GrandLootBox {
  id: string;
  kind: GrandLootBoxKind;
  stage: number;
  rarity: 'jade' | 'gold' | 'crimson';
  stones: number;
  essence: number;
  reforgeStones?: number;
  seekTokens?: number;
  embryo?: boolean;
  label: string;
}

export interface IdleChestUnit {
  seq: number;
  /** 该 5 分钟单元封存的基础灵石 */
  baseStones: number;
  /** 封存时确定的金光奇遇结果（领取仅展示，防 5 分钟定闹钟套利） */
  crit: 'none' | 'double' | 'box';
  /** 仅当 crit === 'box' 时生成 */
  box?: GrandLootBox;
}

export interface IdleChestBankState {
  /** 单调递增的 5 分钟抽样单元序号 */
  nextUnitSeq: number;
  /** 尚未凑满 5 分钟（300 秒）的累计有效秒数 */
  carrySec: number;
  /** 当前残余秒内已积分的基础灵石（提前领本金不抹掉残余抽样基数） */
  carryBaseStones: number;
  /** 已封存但尚未被玩家一键领取的 5 分钟单元 */
  sealedUnits: IdleChestUnit[];
  /** 已累计但未领走的零散基础灵石（不足 5 分钟或已抽完本金） */
  looseStones: number;
  /** 已累计待领的器魄（65 关且开炉后才计） */
  pendingEssence: number;
}

/** 10e §5.1 校准后的无缝连闯「战意连斩」常数 */
export const CHAIN_MOMENTUM_LIMITS = {
  maxStacks: 12,
  /** 仅放大出招节拍 config.frequency，绝不回写 attack/magicPower */
  maxAtkSpdBonus: 0.09,
  /** 仅放大 charge12 正增量，绝不借用 cdr */
  maxChargeGainBonus: 0.15,
  /** 仅对手动走位生效，自动托管保持原步幅 */
  maxManualMoveBonus: 0.18,
  normalClearHealRatio: 0.12,
  bossClearHealRatio: 0.25,
  transitionSec: 0.7,
} as const;

export interface ChainMomentumState {
  stacks: number;
  atkSpdBonus: number;
  chargeGainBonus: number;
  manualMoveBonus: number;
}

export function chainMomentumAt(stacks: number): ChainMomentumState {
  const s = Math.max(0, Math.min(CHAIN_MOMENTUM_LIMITS.maxStacks, Math.floor(stacks)));
  const t = s / CHAIN_MOMENTUM_LIMITS.maxStacks;
  return {
    stacks: s,
    atkSpdBonus: CHAIN_MOMENTUM_LIMITS.maxAtkSpdBonus * t,
    chargeGainBonus: CHAIN_MOMENTUM_LIMITS.maxChargeGainBonus * t,
    manualMoveBonus: CHAIN_MOMENTUM_LIMITS.maxManualMoveBonus * t,
  };
}

/** 10e §2.4 前方目标预告带数据结构 */
export interface HorizonMilestone {
  stage: number;
  label: string;
  stagesAway: number;
  title: string;
  previewSummary: string;
  kind: 'system' | 'weapon' | 'idle_jump' | 'boss' | 'demon';
  /** 可选预览关联系统或奖励角标 */
  badge: string;
}

/** 10e §5.2 旧域妖王返场专属境界威压倍率（仅限已通且已破境的旧域第 50 关妖王） */
export const OLD_DOMAIN_BOSS_AWE_MULT = 2.6;
