import type {
  GuardianFaction,
  GuardianId,
  GuardianPoolId,
  GuardianRegularFaction,
  GuardianRole,
  StarReflectionId,
  StarTacticMode,
} from '../../data/starGuardians';

export interface OwnedGuardian {
  id: GuardianId;
  /** 转数索引：0=五转, 1=五转巅峰, 2=六转, 3=六转巅峰, 4=七转, 5=七转巅峰, 6=八转, 7~11=九转一重~圆满 */
  rank: number;
  /** 尚未消耗的重复本体魂印数 */
  copies: number;
  /** L2 本命仙蛊等级 (0..30)，七转起开启 */
  natalGuLevel: number;
  /** L3 仙窍联动格数 (0..9)，八转起开启 */
  apertureCount: number;
  /** L4 道痕铭刻等级 (0..60)，九转一重起开启 */
  engraveLevel: number;
  /** 累计投入的道痕星砂（便于 100% 无损洗点返还） */
  engraveSpentCyan: number;
  engraveSpentViolet: number;
}

export interface GuardianPreset {
  name: string;
  squad: GuardianId[];
  reflections: StarReflectionId[];
}

export interface StarGuardianMaterials {
  /** 阵营星池货币 */
  factionTickets: number;
  /** 尊者占星台货币 */
  starJade: number;
  /** 四阵营通用升转道痕（狗粮） */
  traces: Record<GuardianRegularFaction, number>;
  /** 本命仙蛊精粹（凡/仙/尊三档） */
  guMortal: number;
  guImmortal: number;
  guVenerable: number;
  /** 仙窍联动灵材 */
  apertureMat: number;
  /** 仙窍自选秘卷（每 30 次抽仙窍送 1 张） */
  apertureSelectScrolls: number;
  /** 道痕铭刻星砂（青/紫两档） */
  sandCyan: number;
  sandViolet: number;
  /** 满转溢出/兑换用天机碎玉（跨世留存） */
  starShards: number;
}

export interface StarCallPityState {
  standardPity: number;
  standardTenPity: number;
  factionPity: number;
  factionMiss: number;
  venerablePity: number;
  totalCalls: number;
  apertureCraftCount: number;
}

export interface StarGuardiansState {
  /** 已请到的护道人档案（跨世永久保留） */
  owned: Partial<Record<GuardianId, OwnedGuardian>>;
  /** 当前编入出战队列的护道人（最多 4 位） */
  activeSquad: GuardianId[];
  /** 3 套快捷编阵预设 */
  presets: (GuardianPreset | null)[];
  /** 当前激活的「诸道映星」（星道 4 重 1 槽，6 重 2 槽） */
  activeReflections: StarReflectionId[];
  /** 战前 AI 战术指令（星道 5 重开启精细指令） */
  tactic: StarTacticMode;
  /** 四阵营心愿单（每阵营最多选 2 位，共 8 席） */
  /** 两席只记录选择，任意渠道首次实得即锁定，持有两人后永久退出。 */
  firstBond?: [GuardianId, GuardianId];
  wishlist: Record<GuardianRegularFaction, GuardianId[]>;
  /** 阵营星池当前选中的阵营与首选定轨大能 */
  factionPool: GuardianRegularFaction;
  factionTarget: GuardianId | null;
  /** 尊者占星台当前锁定的目标（默认星宿仙尊） */
  venerableTarget: GuardianId;
  /** 仙窍 3 席心愿单 */
  apertureWishlist: GuardianId[];
  /** 观星星潮索引 (0..3) 与上次观测时间戳 */
  tideIndex: number;
  tideObservedAt: number;
  /** 星穹棋局试炼已通关最高关 (0..6) */
  chessCleared: number;
  /** 商道映星本场临时雇佣的满配客卿 */
  merchantGuestId: GuardianId | null;
  /** 本世是否已完成首次请星助战实证 */
  firstBattleCleared: boolean;
  /** 是否领取过筑基开盘首礼（20 张请星令） */
  starterGiftClaimed: boolean;
  /** 养成材料库 */
  materials: StarGuardianMaterials;
  /** 卡池保底计数 */
  pity: StarCallPityState;
}

export interface StarCallOutcome {
  kind: 'guardian' | 'traces' | 'material';
  guardianId?: GuardianId;
  faction?: GuardianFaction;
  isNew?: boolean;
  isVenerable?: boolean;
  onWishlist?: boolean;
  convertedShards?: number;
  tracesFaction?: GuardianRegularFaction;
  tracesAmount?: number;
  bonusLabel?: string;
}

export interface GuardianBattleSpec {
  id: GuardianId;
  name: string;
  sigil: string;
  faction: GuardianFaction;
  role: GuardianRole;
  /** 经过本世境界解封后的实际生效转数 */
  effectiveRank: number;
  /** 完整转数（用于展示） */
  trueRank: number;
  /** 实际生效的本命仙蛊等级 (0..30) */
  guLevel: number;
  /** 实际生效的仙窍格数 (0..9) */
  apertureCount: number;
  /** 实际生效的道痕铭刻 (0..60) */
  engraveLevel: number;
  /** 是否为商道临时雇佣客卿 */
  isGuest?: boolean;
  maxHp: number;
  maxShield: number;
  attack: number;
  color: string;
  accent: string;
  anchorDistance: number;
  attackRange: number;
  speedScale: number;
  basicInterval: number;
  skillCooldown: number;
  blocksProjectiles: boolean;
}

export interface StarBattleSquad {
  members: GuardianBattleSpec[];
  /** 阵营光环汇总（气血、攻击、护盾、暴伤、开场怒气加成） */
  aura: {
    synergy?: GuardianRegularFaction;
    hpBonus: number;
    damageBonus: number;
    shieldBonus: number;
    critDamageBonus: number;
    openingCharge: number;
    label: string;
  };
  /** 生效中的诸道映星 */
  reflections: StarReflectionId[];
  /** 孤星破军单人增幅（空出席位换主角无敌强化） */
  loneStar: {
    emptySlots: number;
    damageMult: number;
    speedMult: number;
    extraSwords: number;
    dashBonusTicks: number;
  };
  /** 洞府五行阵法倍率（供周天星阵放大连线伤害） */
  formationPower: number;
  /** 主角丹毒与异火（供丹火炼星共享） */
  toxicity: number;
  hasFire: boolean;
  /** 是否解锁战中主动技「斗转星移」 */
  starShiftUnlocked: boolean;
  /** 战前 AI 战术指令 */
  tactic: StarTacticMode;
}

export type StarPoolId = GuardianPoolId;
