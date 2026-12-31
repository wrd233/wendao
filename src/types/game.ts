import type { StoryChapterId, StoryGoal, HeartChoice } from '../data/mainQuest';
import type { SideQuestProgress } from '../data/sideQuests';
import type { KarmaRealmId } from '../data/karmaRealms';
import type { GreaterMeridianRoute } from '../data/meridians';
import type { CurioId } from '../data/curios';
import type { EquippedBySlot, GearSetId, LegendaryEffect, RelicSlot } from '../data/gearSets';
import type { ConstellationId } from '../data/constellations';
import type { StarCoreId } from '../data/starCores';
import type { TalentPreset } from '../engine/constellationEngine';
import type { SpiritFireId } from '../data/alchemyDepth';
import type { RescueEvent } from './longLife';
import type { RelicAffixes } from '../data/gearDepth';
import type { MasterId } from '../data/arena';
import type { SchoolId, SchoolRank } from '../data/schools';
import type { CuratedPick } from './market';
import type { AttributeId } from './attributes';
import type { BazaarState, GachaState } from './market';
import type { MainQuestProgress } from '../data/mainQuest';
import type { AscensionResult, AscensionTrial, CloneReport, CloneState, EpochInheritance, LightningState, PracticeTrialState,
  RefiningResult, RefiningTrial, RelicInscription, SectLegacyPending, SectLegacySupplies, SectReport,
  SectState, SectStele, SectTeaching, SectTournament } from './longLife';
import type { StatModifier, TriggerRule } from './modifiers';

export type Tracking = 'main' | 'gates' | 'combat' | 'gear' | 'sect' | 'prestige' | 'dao' | 'off';

export type SystemId =
  | 'meridian'
  | 'combat'
  | 'arena'
  | 'cave'
  | 'alchemy'
  | 'market'
  | 'gear'
  | 'forge'
  | 'annals'
  | 'clones'
  | 'sect'
  | 'refining'
  | 'codex'
  | 'prestige'
  | 'laws'
  | 'talents'
  | 'school';

export type SceneIntroId = SystemId;

export type ElementType = 'metal' | 'wood' | 'water' | 'fire' | 'earth' | 'none';

export type FireMode = 'gentle' | 'fierce' | 'demonic';

export type ArchetypeTag = 'sword' | 'poison' | 'formation' | 'thunder' | 'universal';

export interface RealmConfig {
  id: string;
  index: number;
  name: string;
  stageLabel: string;
  description: string;
  qiCap: number;
  spiritCapBonus: number;
  cultivationMultiplier?: number;
  breakthroughReq: {
    qi: number;
    spiritMin: number;
    minTowerWave?: number;
    minCaveQi?: number;
    minCodexCount?: number;
    minFaith?: number;
    minControlledVeins?: number;
    minInscribedRelics?: number;
    minPocketGeneration?: number;
    minEquippedLaws?: number;
    requireSmallCycle?: boolean;
    spiritStones?: number;
  };
  unlocksSystems: SystemId[];
  tribulation?: {
    lightning: readonly number[];
    unlockHint: string;
  };
}

export interface TribulationState extends LightningState {
  targetRealmIndex: number;
}

export interface MeridianNodeConfig {
  group?: 'regular' | 'extraordinary';
  realm?: number;
  id: string;
  name: string;
  branch: 'root' | 'qi' | 'sword' | 'spirit' | 'cycle';
  x: number; // 0..100 SVG 逻辑坐标
  y: number;
  parents: string[];
  qiCost: number;
  description: string;
  modifiers: StatModifier[];
}

export interface CaveBuildingConfig {
  category: 'base' | 'craft' | 'wonder';
  shortRole: string;
  id: string;
  name: string;
  element: ElementType;
  secondaryElement?: Exclude<ElementType, 'none'>;
  footprint?: { rows: number; cols: number };
  allElements?: boolean;
  outwardResonance?: number;
  blueprint?: boolean;
  sword?: boolean;
  thunder?: boolean;
  aura?: boolean;
  baseStonesPerSec?: number;
  attributes?: Partial<Record<AttributeId, number>>;
  swordWarmthMultiplier?: number;
  thunderDamageBonus?: number;
  role: 'qi' | 'farm' | 'furnace' | 'pool' | 'spirit' | 'pocket';
  costStones: number;
  baseQiPerSec: number;
  baseSpiritPerSec: number;
  description: string;
}

export interface FarmPlotState {
  herbId: string | null;
  plantedAt: number; // ms timestamp
  progressSec: number; // 累计生长秒数（支持离线+灵力灌注）
  keptSec?: number; // 留养标记与真实经过秒数，0 也表示留养
}

export interface CaveCare {
  autoGather: boolean;
  decor: ('pine' | 'sword' | 'tea')[];
  gentleSealUsed: boolean;
}

export interface CaveCellState {
  row: number;
  col: number;
  buildingId: string | null;
  level?: number;
  farm?: FarmPlotState;
  pocketCoreId?: number;
  carriedWonder?: true;
  boundBuildCashPaid?: number;
}

export interface CaveLeyline {
  row: number;
  col: number;
  kind: 'qi' | 'sword' | 'fortune' | 'spirit';
}

export interface PocketCore {
  id: number;
  generation: number;
  qiPerSec: number;
  spiritPerSec: number;
  relicExpPerSec: number;
}

export type CaveBlueprint = (string | null)[][];

export interface HerbConfig {
  id: string;
  name: string;
  rarity: 'common' | 'rare' | 'epic' | 'mythic';
  element: ElementType;
  growthSec: number; // 短/中/长周期（含 8 小时过夜太古灵药）
  seedCostStones: number;
  seedUnlockCodexId?: string;
  upperRealm?: true;
  sellValue: number;
  isToxic?: boolean;
  dropWave?: number;
  mutationChance?: number;
  mutatesIntoId?: string;
  ascendedMutationId?: string;
  codexId: string;
  acquisition?: string;
  description: string;
}

export interface PillConfig {
  id: string;
  name: string;
  description: string;
  ingredients: Record<string, number>;
  spiritCostToSuppress: number;
  baseSuccessRate: number;
  baseToxicity: number;
  effects: {
    qiGain?: number;
    spiritGain?: number;
    toxicityDelta?: number; // 负数代表清毒，正数代表增毒
    tempBreakthroughBonus?: number;
  };
  isWaste?: boolean;
  battleOnly?: boolean;
  basePillId?: string;
  potency?: number;
  hidden?: { codexId: string; hint: string; byproductHerbId?: string };
}

export interface RelicConfig {
  slot: RelicSlot;
  gearSet?: GearSetId;
  legendaryEffect?: LegendaryEffect;
  id: string;
  name: string;
  rarity: 'rare' | 'epic' | 'mythic';
  archetype: ArchetypeTag;
  codexId: string;
  dropWave?: number;
  sweepMinWave?: number;
  upperRealm?: true;
  acquisition?: string;
  description: string;
  modifiers: StatModifier[];
  triggers?: TriggerRule[];
  /** 是否开启跨系统桥接（如洞府灵气 → 激光炮台） */
  bridgeEffect?: 'cave_qi_to_laser' | 'toxicity_to_damage';
}

export interface TechniqueConfig {
  id: string;
  name: string;
  archetype: ArchetypeTag;
  codexId: string;
  unlockCostStones: number;
  treasureOnly?: true;
  unlockWave?: number;
  minRealmIndex?: number;
  description: string;
  modifiers: StatModifier[];
  triggers?: TriggerRule[];
  bridgeEffect?: 'toxicity_to_damage' | 'cave_qi_to_laser';
}

export interface CodexEntryConfig {
  id: string;
  category: 'herb' | 'relic' | 'technique' | 'event' | 'recipe' | 'trial' | 'law' | 'upper';
  name: string;
  rarity: 'common' | 'rare' | 'epic' | 'mythic';
  description: string;
  acquisition?: string;
  passiveModifier: StatModifier;
}

export interface CodexSynergyConfig {
  id: string;
  name: string;
  requiredCodexIds: string[];
  description: string;
  modifiers: StatModifier[];
  triggers?: TriggerRule[];
  elementBoost?: boolean;
  mutationChanceBonus?: number;
  minRealm?: number;
}

export interface DestinyConfig {
  id: string;
  name: string;
  archetype: ArchetypeTag;
  description: string;
  modifiers: StatModifier[];
  specialFlags?: {
    toxicImmunityAndBoost?: boolean;
    extraRelicSlot?: boolean;
    doubleDropRate?: boolean;
    caveElementBoost?: boolean;
  };
  bonuses?: {
    refiningCost?: number;
    furnaceSpeed?: number;
    bonusPills?: number;
    sectFormation?: number;
    manifestationPower?: number;
    travelSpeed?: number;
    offlineHours?: number;
    dewYield?: number;
    mutationChance?: number;
  };
}

/** Counts by the realm index at which the chests condensed. */
export type LongevityChests = Partial<Record<number, number>>;

export interface LongevityChestRewards {
  count: number;
  relicEssence: number;
  reforgeStones: number;
  spiritStones: number;
  spirit: number;
  mutatedHerbs: Record<string, number>;
  timeDew: number;
  daoEssence: number;
  immortalSeekTokens: number;
}

export type RetreatIntentId = 'breakthrough' | 'treasure' | 'alchemy';
export type ChestFocus = 'balanced' | 'herbs' | 'essence' | 'dao';

export interface OfflineStoneBreakdown {
  sweep: number;
  towerAuto: number;
  cave: number;
  clones: number;
  sect: number;
}

export interface TowerAutoState {
  enabled: boolean;
  mode: 'push' | 'farm';
  currentWave: number;
  blockedBossWave: number | null;
  blockedKind: 'normal' | 'minor_boss' | 'major_boss' | null;
  blockedRequiredPower: number | null;
  blockedPowerRatio: number | null;
  bossReadyToChallenge: boolean;
  progressSec: number;
  bankedLoot: { spiritStones: number; relicEssence: number; herbs: number };
}

export interface IdleClock {
  /** V21 可选，当世有效时长保底与首次工艺备料。 */
  frontierRush?: { through: number; serial: number };
  cofferEvolution?: { serial: number; carrySec: number; starterStage: number };
  seed: number;
  farms: number;
  furnace: number;
  bountySec: number;
  sweepRuns: number;
  sweepCarry?: number;
  dropSec: number;
  drops: number;
  temperQi?: number;
  temperRealm?: number;
  breath?: { realm: number; seconds: number; peak: number; reward: number; codex: number };
}

export interface OfflineSummary {
  garden?: { picked: number; used: number; stored: number; stopped?: string; remainingSec?: number };
  retreatIntentApplied: RetreatIntentId;
  spiritStonesBreakdown: OfflineStoneBreakdown;
  relicEssenceGained: number;
  bodyTemperGained: number;
  sweepBasisWave: number;
  suppression?: { wave: number; herb: string; count: number; rounds: number };
  towerAutoFromWave: number;
  towerAutoToWave: number;
  towerAutoBlockedWave: number | null;
  towerAutoAutoRetried: boolean;
  starPointsGained: number;
  starDustGained: number;
  bossBreakStacksGained: number;
  travelMemoirsGained: number;
  urgentDispatchSpawned: boolean;
  sweepRelicRemnants: number;
  diagnosis: import('../engine/offlineReturnEngine').OfflineReturnDiagnosis;
  elapsedSec: number;
  effectiveSec: number;
  qiGained: number;
  spiritGained: number;
  overflowSec: number;
  longevityChestsGained: number;
  longevityChestProgressSec: number;
  timeDewGained: number;
  spiritStonesGained: number;
  daoEssenceGained: number;
  immortalSeekTokensGained: number;
  lawBounty: number;
  herbsHarvested: Record<string, number>;
  mutatedHerbs: Record<string, number>;
  relicGrowth: { id: string; exp: number; fromLevel: number; toLevel: number }[];
  relicDrops: string[];
  pillsCrafted: Record<string, number>;
  sweepRuns: number;
  newCodexUnlocked: string[];
  openedMeridians: string[];
  clones: CloneReport;
  sect: SectReport;
  refining: RefiningResult | null;
}

export interface RecipeSignature {
  name: string;
  note: 'clear' | 'warm';
}

export interface AlchemyBatch {
  recipeId: string;
  fireMode: FireMode;
  elapsedSec: number;
  durationSec: number;
  failChance: number;
  corrupted: boolean;
  experiment?: true;
  autoWarm?: true;
  entrusted?: true;
  signature?: RecipeSignature;
  mutationTrial?: { opens: number; closes: number };
  spiritFire?: SpiritFireId;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  kind: 'info' | 'breakthrough' | 'loot' | 'alchemy' | 'prestige';
  text: string;
}

export type SingularityId = 'cave_world' | 'alchemy_sage' | 'gear_soul' | 'meridian_innate' |
  'talent_sovereign' | 'sect_court' | 'market_tycoon';
export type LifeDoctrine = 'free' | 'polymath' | 'sword' | 'alchemy' | 'formation' | 'body' | 'star' | 'sect' | 'merchant';
export type DaoClueSource = 'cave' | 'combat' | 'clones' | 'alchemy' | 'arena' | 'refining';
export interface DaoClue {
  dao: SingularityId;
  source: DaoClueSource;
  verified: boolean;
  purchased?: boolean;
  recipeId?: string;
  starCoreId?: import('../data/starCores').StarCoreId;
  afterTrip?: number;
  anchor?: { row: number; col: number };
}

export interface SectRtsProgress {
  firstClearedVeins: string[];
  everVictories: number;
  everClearedRoots: string[];
  bestClearSec: Record<string, number>;
  clearedRivalStages: string[];
  clearedRivalSects: string[];
  clearedDrills: string[];
  maxUpsetGap: number;
}

export interface DaoEvidence {
  manualBrews?: number;
  fireBrews?: number;
  potionTrials?: number;
  failedPotionTrials?: number;
  poisonBursts?: number;
  experimentalRecipes?: string[];
  lockedPurchase?: boolean;
  craftedCurios?: number;
  displayedCurioResonance?: number;
  weaponForms?: string[];
  lockedMythic?: boolean;
  combatMastery?: Record<string, number>;
  combatCombos?: string[];
  thunderInscribed?: boolean;
  bossSets?: string[];
  formations?: string[];
  placedWonder?: boolean;
  wonderAtCrossing?: string;
  sealedCore?: number;
  secondaryCycle?: boolean;
  reversedResonance?: boolean;
  selectedMeridianRoute?: import('../data/meridians').GreaterMeridianRoute | null;
  usedMeridianRoutes?: import('../data/meridians').GreaterMeridianRoute[];
  constellationTriggered?: boolean;
  fusionTriggered?: boolean;
  verifiedLaws?: string[];
  journeyChoice?: boolean;
  cloneService?: boolean;
  sectRescueWon?: boolean;
  sectRtsWins?: number;
  sectRtsFlankTriggered?: boolean;
  sectRtsRecaptureTriggered?: boolean;
  sectRtsFfaWon?: boolean;
  sectHighDefenseWon?: boolean;
  sectTournamentWon?: boolean;
  sectChampionshipWon?: boolean;
  arenaWinStreak?: number;
  crownedMasters?: import('../data/arena').MasterId[];
  carriedProofOpened?: boolean;
  carriedProofSpent?: boolean;
  previousMeridianRoute?: import('../data/meridians').GreaterMeridianRoute | null;

  /** 阵道 · 护山大阵同步快照（由 caveDao/worldBridge 回写，单调取高） */
  caveTdStars?: number;
  caveTdChapters?: number;
  caveTdHeroicClears?: number;
  caveTdIronClears?: number;
  caveTdBestEndless?: number;
  caveTdBossesCleared?: number;
  caveTdPaidBosses?: number[];
  caveTdPaidChapters?: number;
  caveTdClaimedChapters?: number[];
  caveTdClaimedMilestones?: string[];

  /** 商道 · 掌眼乘局同步快照（由 marketDao/worldBridge 回写，单调取高） */
  marketPokerPaidWins?: number;
  marketPokerWins?: number;
  marketPokerMaxStake?: number;
  marketPokerDeckStamps?: number;
  marketPokerUniqueDecks?: number;
  marketPokerChallenges?: number;
  marketPokerBestEndless?: number;
  marketPokerClaimedMilestones?: string[];
}

export interface CaveDaoSyncPayload {
  stars: number;
  chaptersCleared: number;
  heroicClears: number;
  ironClears: number;
  bestEndlessWave: number;
  bossesCleared: number;
  bossIds?: readonly number[];
  milestoneRewards?: readonly {
    id: string;
    relicEssence?: number;
    spiritStones?: number;
    blueprintId?: string;
  }[];
}

export interface MarketDaoSyncPayload {
  totalWins: number;
  maxStakeCleared: number;
  deckStamps: number;
  uniqueDecksCleared: number;
  challengesCleared: number;
  bestEndlessAnte: number;
  milestoneRewards?: readonly {
    id: string;
    relicEssence?: number;
    spiritStones?: number;
    curioId?: string;
  }[];
}

export type GearFocusPath = 'solo' | 'set' | 'technique';
export type WeaponForgeTier = 0 | 1 | 2 | 3;
export type TechniqueBranchChoice = 'a' | 'b';

export interface ReincarnationEntry {
  lifeNumber: number;
  proofName?: string;
  carriedProofName?: string;
  ending: 'rebirth' | 'ascension';
  doctrine: LifeDoctrine;
  destinyId: string | null;
  peakRealmIndex: number;
  peakTowerWave: number;
  natalWeaponId: string | null;
  natalForgeTier: WeaponForgeTier;
  awakenedSingularities: SingularityId[];
  clearedKarmaCount: number;
  timestamp: number;
}

export interface CrossRealmRecord {
  lifeNumber: number;
  dao: SingularityId;
  tier: import('../data/daoLadder').DaoTargetTier;
  realmIndex: number;
  gap: 1 | 2;
  reward: number;
}

export interface SwordTrials {
  /** 跨世剑意，独立于本世道证、借招与剑谱。 */
  puzzlesCleared?: number[];
  shallowBestStage?: number;
  examinersCleared?: number[];
  deepClearedCount?: number;
  lastDeepRun?: number;
  exams: Partial<Record<SingularityId, Partial<Record<import('../data/daoLadder').DaoTargetTier, import('../data/daoLadder').DaoGap>>>>;
  tombCleared: number;
  tombBoons: import('../data/arena').GauntletBoonId[];
  thunderProof: boolean;
  nineThunderRelics: string[];
}

type InvitationId = import('../data/progressionEconomy/invitations').InvitationId
export interface InvitationLedger {
  activeMs: number
  wallMs: number
  high: number
  candidate?: InvitationId
  visible?: InvitationId
  compared?: true
  dispatched?: true
  shown: { id: InvitationId; activeMs: number; wallMs: number; skipped?: true }[]
}

export interface WarmOrder {
  recipeId: string
  life: number
  ascension: number
  remaining: number
  target?: number
  offline: boolean
  reserve: number
  bill: { id: string; need: number; cost: number }[]
}

export interface GameState {
  invitations?: InvitationLedger
  delegationReceipt?: { serial: number; intent: string }
  relicLifetime?: import('../engine/natalCraft/lifetime/types').Lifetime23;
  reincarnationChronicle: ReincarnationEntry[];
  daoTiers: Partial<Record<SingularityId, number>>;
  everDaoTiers: Partial<Record<SingularityId, number>>;
  crossRealmRecords: CrossRealmRecord[];
  swordGrimoire: import('../data/swordDao').SwordGrimoireId[];
  equippedGrimoire: import('../data/swordDao').SwordGrimoireId[];
  tamedSwordSpirits: import('../data/swordDao').SwordSpiritId[];
  boundSwordSpirits: Record<string, import('../data/swordDao').SwordSpiritId>;
  swordTrials: SwordTrials;
  swordBreakerStance: boolean;
  daoClues: DaoClue[];
  daoPity: Partial<Record<SingularityId, number>>;
  tracking: Tracking;
  trackedDaoId: SingularityId | null;
  carriedProofId: SingularityId | null;
  daoEvidence: DaoEvidence;
  lifeDoctrine: LifeDoctrine;
  awakenedSingularities: SingularityId[];
  activeSingularities: SingularityId[];
  everAwakenedSingularities: SingularityId[];
  alchemyBrewCount: number;
  marketTurnover: number;
  natalWeaponId: string | null;
  weaponForgeTier: Record<string, WeaponForgeTier>;
  relicEssence: number;
  relicLockedAffix: Record<string, 0 | 1>;
  mainTechniqueId: string | null;
  techniqueMasteryExp: Record<string, number>;
  techniqueBranch: Record<string, TechniqueBranchChoice>;
  techniqueManuals: string[];
  gearFocusPath: GearFocusPath;
  arenaPactClears: Partial<Record<MasterId, number>>;
  schoolGrandmasterCleared: SchoolId[];

  lives?: import('../engine/chronicle/livesTypes').LivesState;
  tiandao?: import('../engine/chronicle/tiandaoProtocol').TiandaoState;
  schemaVersion: number;
  lastSavedAt: number;
  activeTab: SystemId;
  unlockedSystems: SystemId[];
  soundEnabled: boolean;
  screenShakeEnabled: boolean;
  mainQuest: MainQuestProgress;
  storyChoices: Partial<Record<StoryChapterId, HeartChoice>>;
  storyBossVictories: StoryChapterId[];
  storyMarks: StoryGoal[];
  storyJournal?: import('../engine/storyJournalEngine').StoryJournalState;
  sideQuestProgress: SideQuestProgress;
  sideQuestBest: SideQuestProgress;
  greaterMeridianRoute: GreaterMeridianRoute | null;
  chiefDiscipleId: number | null;
  sectDefenseWins: number;
  sectInvasion: { veinId: string; serial: number } | null;
  arenaGauntletWins: number;
  lifeGauntletWins: number;
  clearedSpecialFloors: number[];
  starCoreShards: number;

  // 核心境界与资源
  realmIndex: number;
  realmSubStage: 0 | 1 | 2;
  ascensionMirrorCleared: boolean;
  immortalRank: number;
  realmCelebration: { before: number; after: number } | null;
  goldenCoreGrade: number; // 0 未结丹, 1..9 (1 = 一品天道金丹)
  tribulationFoundation: number;
  tribulation: TribulationState | null;
  tribulationResult: { targetRealmIndex: number; success: boolean; foundationGain: number } | null;
  qi: number;
  spirit: number;
  bodyTemperExp: number;
  retreatIntent: RetreatIntentId;
  leylineLevel: number;
  swordVaultLevel: number;
  pillRefinedEssence: number;
  combinedFinePills: Record<string, number>;
  pillRefinedCounts: Record<string, number>;
  pillTributeCounts: Record<number, number>;
  discipleTraining: Record<number, number>;
  retreatBonusQi: number;
  bossInsightLevels: Record<string, number>;
  bossBreakStacks: number;
  bossBreakProgressSec: number;
  towerManualFirstClears: number[];
  lifeManualTowerWave: number;
  goldenCoreCombatProof: boolean;
  sweepRelicPity: number;
  sweepProgressSec: number;
  sweepSerial: number;
  caveStoneCarry: number;
  dispatchStoneCarry: number; // 宗门封顶后零头
  cloneStoneCarry: number;
  caveStoneOverflow: number;
  dispatchStoneOverflow: number;
  starDust: number;
  starDustLevel: number;
  starDustProgressSec: number;
  deductionPoints: number;
  deductionPointsEarned: number; // 当世累计，用于推演属性成长
  talentPoints: number;
  talentPointsEarned: number;
  starIdleProgressSec: number;
  starIdlePointsEarned: number;
  unlockedTalents: string[];
  talentRanks: Record<string, number>;
  litConstellations: ConstellationId[];
  activeConstellations: ConstellationId[];
  ownedStarCores: StarCoreId[];
  starCoreSockets: (StarCoreId | null)[];
  talentPresets: (TalentPreset | null)[];
  rewardedTalentKeystones: string[];
  talentRespecs: number;
  deductionTalentExchanges: number;
  defeatedMasters: MasterId[];
  lifeDefeatedMasters: MasterId[];
  activeSchoolId: SchoolId | null;
  schoolRank: SchoolRank | 0;
  claimedSchoolTrials: string[];
  earnedSchoolSeals: SchoolId[];
  lifeStartTreasureDraws: number;
  pendingCuratedPick: CuratedPick | null;
  queuedCuratedPicks: (ArchetypeTag | null | 'tower-weapons')[];
  longevityChests: LongevityChests;
  longevityChestProgressSec: number;
  longevityEssenceOpens: number;
  immortalSeekTokens: number;
  wishArchetype: ArchetypeTag | null;
  bazaar: BazaarState;
  gacha: GachaState;
  starGuardians?: import('../engine/starGuardians/types').StarGuardiansState;
  spiritStones: number;
  pillToxicity: number;
  heartDemon: number;
  timeDew: number; // 岁月凝露（时间加速燃料）
  timeWarpRemainingSec: number; // 5x 加速剩余秒数

  // 经脉系统
  unlockedMeridians: string[];
  meridianFlowFocus: 'qi' | 'sword' | 'spirit';
  meridianOverclockLevel: number;

  // 5x5 洞府与灵田
  caveGrid: CaveCellState[][];
  caveCare?: CaveCare;
  idleClock?: IdleClock;
  caveLeylines: CaveLeyline[];
  caveBlueprint: CaveBlueprint | null;
  pocketCores: PocketCore[];
  selectedBuildingId: string | null;
  selectedSeedId: string;

  // 天道法则图谱
  daoEssence: number;
  learnedLaws: string[];
  equippedLaws: string[];

  // 库存、丹药与炼丹炉
  herbs: Record<string, number>;
  pills: Record<string, number>;
  learnedRecipes: string[];
  spiritFires: SpiritFireId[];
  discoveredSpiritFires: SpiritFireId[];
  spiritFire: SpiritFireId | null;
  battlePillSlots: [string | null, string | null];
  alchemy: {
    fireMode: FireMode;
    selectedRecipeId: string;
    autoCraft: boolean;
    batch: AlchemyBatch | null;
    mastered?: Partial<Record<string, FireMode>>;
    orderOnly?: true;
    gentleProof?: string[];
    order?: WarmOrder;
    stopped?: 'stock' | 'reserve' | 'complete' | 'revoked' | 'changed' | 'offline' | 'save';
    entrusted?: boolean;
    reserve?: number;
    signatures?: Partial<Record<string, RecipeSignature>>;
  };

  // 功法、法宝与温养
  unlockedTechniques: string[];
  equippedTechniques: string[];
  ownedRelics: string[];
  equippedRelics: string[];
  equippedBySlot: EquippedBySlot;
  historicalRelics: string[];
  historicalTechniques: string[];
  starterReplicaIds: string[];
  phantomRelicIds: string[];
  relicStars: Record<string, number>;
  relicRefineLevels: Record<string, number>;
  relicAffixes: Record<string, RelicAffixes>;
  pendingRelicRoll: { relicId: string; affixes: RelicAffixes; lockIndex?: 0 | 1; original23?: string } | null;
  reforgeStones: number;
  immortalReforge: { day: string; used: number };
  techniqueStars: Record<string, number>;
  techniqueRefineLevels: Record<string, number>;
  relicSpiritExp: Record<string, number>; // 法宝温养灵性

  // 肉鸽秘境与锁妖塔拓印
  bestTowerWave: number;
  towerInk: import('../engine/towerInkState').TowerInk;
  towerAuto: TowerAutoState;
  towerStartWave: number | null;
  towerPeakWave: number;
  towerRewardWave: number;
  towerTokenWave: number;
  sceneIntrosSeen: SceneIntroId[];
  imprintedSweepWave: number;

  // V9 大盘 600 关、外部心魔劫煞与 5 分钟封存挂机箱
  grandTowerScale?: 600;
  domainSegment?: 0 | 1;
  minorSubStage?: 0 | 1 | 2 | 3;
  heartDemonGauge?: number;
  heartDemonFrontier?: number;
  heartDemonPool?: import('../data/grandTowerContract').HeartDemonPoolState;
  idleChestBank?: import('../data/grandTowerContract').IdleChestBankState;
  demonTribulationBonus?: number;
  demonTribulationBoxRealms?: number[];
  chainPushBest?: number;
  demonSlayCount?: number;
  daoClarityUntil?: number;

  // V11 玩家视角每日循环、世界 BOSS 割草攻坚、太古轮回神器与大道自然经验
  worldBoss?: import('../data/playerLoopContract').WorldBossState;
  reincarnationArtifacts?: import('../data/playerLoopContract').ReincarnationArtifactState;
  daoMastery?: import('../data/playerLoopContract').DaoMasteryState;
  dailyRoutine?: import('../data/playerLoopContract').DailyRoutineState;
  starterGuardianPicked?: boolean;
  clones: CloneState;
  sect: SectState & { outerCarry?: { crimson_ginseng: number; scorpion_grass: number } };
  sectRts: SectRtsProgress;
  sectTeaching: Record<number, SectTeaching>;
  sectSteles: SectStele[];
  sectLegacyPending: SectLegacyPending | null;
  sectLegacySupplies: SectLegacySupplies;
  sectLegacyElders: string[];
  sectCauldronLife: number | null;
  hereditaryVeinId: string | null;
  sectTournament: SectTournament | null;
  relicInscriptions: Record<string, RelicInscription>;
  refiningTrial: RefiningTrial | null;
  refiningResult: RefiningResult | null;

  // 万象仙录（永久跨转生保留）
  discoveredCodex: string[];
  ownedCurios: CurioId[];
  equippedCurios: CurioId[];
  farmMutationRecords: string[];
  claimedCodexMilestones: number[];

  // 兵解转生（永久跨世保留）
  reincarnationCount: number;
  lifeStartCodexCount: number;
  daoFruits: number;
  daoUpgrades: Record<string, number>;
  activeDestinyId: string | null;
  pendingDestinyChoices: string[];
  inheritedRelicIds: string[];
  inheritedStarCores: StarCoreId[];
  inheritedSpiritFire: SpiritFireId | null;
  inheritedCurios: CurioId[];
  clearedKarmaRealms: KarmaRealmId[];
  calamityLevel: number;
  maxCalamityCleared: number;
  trials: PracticeTrialState;

  // 上界与纪元传承
  ascensionCount: number;
  immortalSource: number;
  immortalTalents: Record<string, number>;
  abyssBestWave: number;
  epochInheritance: EpochInheritance | null;
  ascensionTrial: AscensionTrial | null;
  ascensionResult: AscensionResult | null;

  // UI 通知与日志
  pendingOfflineSummary: OfflineSummary | null;
  rescueEvent: RescueEvent | null;
  logs: LogEntry[];
}
