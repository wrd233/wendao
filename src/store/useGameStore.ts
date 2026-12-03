import { availableDaoProofs, carriesUnusedProof, unlockCarriedProof } from '../engine/daoInheritanceEngine';
import { advanceDaoTier, daoTier, recordDaoActivity, mainTechniqueCombos, verifyDaoClue, verifyWeaponClue, witnessedDaoClue, fallingStarClue, journeyDaoClues, FUSION_PROOFS, type DaoCombatMoment } from '../engine/daoLadderEngine';
import { DAO_LADDER } from '../data/daoLadder';
import type { GearSetId } from '../data/gearSets';
import type { TowerEventReward } from '../data/towerEvents';
import { toggleActiveSingularity } from '../engine/singularityEngine';
import { marketTokenMultiplier, singularityActive } from '../data/singularities';
import { alchemyTravelClues, manualAlchemyProof, mutationTrialBatch, recordAlchemyProof, stabilizeFirstFire, successfulBrews } from '../engine/alchemyEngine';
import { alchemyExperimentsUnlocked, alchemyFireUnlocked, caveWondersUnlocked, gearCombosUnlocked, gearRefiningUnlocked, starFusionUnlocked } from '../engine/progressionUnlocks';
import { KARMA_REALM_MAP, type KarmaRealmId } from '../data/karmaRealms';
import { ARENA_GAUNTLET, ARENA_MASTER_MAP, ARENA_UNLOCK_REALM, arenaGauntletOpponents, type ArenaPactId, type MasterId } from '../data/arena';
import {
  ArenaGauntlet, activeArenaPacts, applyArenaPacts, arenaMasterUnlocked, battlePower, duelPlayerStats, duelPrimaryStyle,
  gauntletReward, recordMasterVictory, type GauntletMode,
} from '../engine/arenaEngine';
import type { StoryChapterId, HeartChoice } from '../data/mainQuest';
import type { SideQuestId } from '../data/sideQuests';
import { getTowerSegment, specialTowerFloor } from '../data/roguelike';
import type { GreaterMeridianRoute } from '../data/meridians';
import type { CurioId, SynthesisRecipeId } from '../data/curios';
import { claimCodexMilestone, displayCurio, grantCurio, reconcileCurios, synthesizeRecipe } from '../engine/curioEngine';
import type { EquipmentSlot } from '../data/gearSets';
import { activeGearSets, equipRelicSlot, gearSlots, effectiveRelics } from '../engine/gearSetEngine';
import type { ConstellationId } from '../data/constellations';
import { TOWER_STAR_CORES, type StarCoreId } from '../data/starCores';
import { grantStarCore, lightConstellation, setConstellationActive, socketStarCore } from '../engine/constellationEngine';
import { COMBAT_FORMS, type CombatFormId } from '../engine/combat/combatForm';
import { advanceTowerAuto, followManualTowerClear, retryTowerPush } from '../engine/towerAutoEngine';
import { isBattleActive } from '../engine/combat/battleActivity';
import { rescueChallenger, rescueSite, settleRescue } from '../engine/rescueEngine';
import { type BattleMedicine, type SpiritFireId } from '../data/alchemyDepth';
import { equipBattlePill, prepareBattleMedicine } from '../engine/battleMedicine';
import {
  chooseRelicReforge, deduceTechniqueMastery, dissolveIdleMinorRelics, dissolveIdleRelic, grantCombatTechniqueMastery,
  selectTechniqueBranch, setMainTechnique, setNatalWeapon, startRelicReforge, toggleLockAffix, upgradeNatalWeapon,
} from '../engine/gearDepthEngine';
import { collectRelics, collectTechniques } from '../engine/equipmentCollection';
import { heartDemonChallenger, immortalRankChallenger, immortalRankName, isGreaterPass, rankGateWave, subStageCost } from '../data/heartDemon';
import { DuelEngine, type DuelOptions } from '../engine/combat/DuelEngine';
import { TALENT_MAP, TALENT_BRANCHES, WISH_CHANGE_SPIRIT } from '../data/talents';
import { SCHOOLS, type SchoolId } from '../data/schools';
import { claimSchoolTrial, joinSchool, nextSchoolDuel, promoteSchoolRank } from '../engine/schoolEngine';
import { advanceStarIdle, applyTalentPreset, renameTalentPreset, saveTalentPreset, validTalentConnections, goldenPill, convertDeductionToTalentPoint, realmTalentMilestones, respecTalents, talentPointGrant, towerTalentMilestones, unlockTalent } from '../engine/talentEngine';
import { queueCuratedPick, resolveCuratedPick } from '../engine/curatedPickEngine';
import { create } from 'zustand';
import { inkSynth } from '../audio/inkSynth';
import { ABYSS_CODEX_MILESTONES, ABYSS_START } from '../data/abyss';
import { ASCENSION_RITE, IMMORTAL_TALENT_MAP } from '../data/ascension';
import { canBuildCaveBuilding, CAVE_BUILDING_MAP, MAX_BUILDING_LEVEL, POCKET_CORE_BUILDING } from '../data/buildings';
import { CODEX_MAP } from '../data/codex';
import { TOWER_CODEX_MILESTONES } from '../data/roguelike';
import { daoUpgradeCost, DAO_UPGRADE_MAP, destinyBonuses, DESTINY_MAP } from '../data/destinies';
import { CAVE_FORMATIONS } from '../data/formations';
import { TOWER_BOSS_INTERVAL } from '../data/gacha';
import { HERB_MAP } from '../data/herbs';
import { LAW_MAP, lawCodexId } from '../data/laws';
import { MAIN_QUEST, questRewardLabel, type MainQuestId } from '../data/mainQuest';
import { meridianUnlockStatus, setGreaterMeridianRoute, overclockMeridian, settleMeridianCultivation, recordMeridianUse } from '../engine/meridianEngine';
import { PILL_MAP } from '../data/pills';
import { PRACTICE_TRIAL_MAP } from '../data/trials';
import { getRealmByIndex, GOLDEN_CORE_REALM_INDEX, IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX } from '../data/realms';
import { INSCRIPTION_MAP } from '../data/refining';
import { VEIN_MAP } from '../data/sect';
import { RELICS, RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import { advanceFurnace, furnaceDanger, SUPPRESSION_THRESHOLD, fireSpiritRefund, alchemyPrivileges, canSuppress, collectSpiritFire, creditAlchemyResult, isKnownRecipe, startAlchemyBatch, startExperiment,
  purifyAlchemyResult, suppressedAlchemyResult, suppressionCost } from '../engine/alchemyEngine';
import { buildCaveCell, captureCaveBlueprint, restoreCaveBlueprint } from '../engine/caveBlueprint';
import { advanceAscension, buyImmortalTalent, completeAscension, divinedEssence, guardAscension, recordAbyssProgress, returnToMortalRealm,
  rollUpperRelic, startAscension, validEpochInheritance } from '../engine/ascensionEngine';
import { addSchoolBazaarSlot, buyBazaarSlot, rerollBazaar, syncTycoonOddity, toggleLockBazaarSlot } from '../engine/bazaarEngine';
import { drawTreasurePool, exchangeHeavenShards, setTreasureUp } from '../engine/gachaEngine';
import { canPlantHerb, herbSeedPrice, rollFarmMutations } from '../engine/farmEngine';
import { planCaveTemplate, type CaveTemplateId } from '../engine/caveAdvisor';
import { caveOccupants, cavePositionKey, expandCave, moveCaveFootprint, withPlacement } from '../engine/caveFootprint';
import { caveBuildCost, caveDemolitionRefund, caveUpgradeCost, createStarterCaveGrid, evaluateGameCave, recordCaveClue, recordCaveProof } from '../engine/caveGrid';
import { creditDaoEssence, learnLaw, pocketEssence, toggleLaw, recordLawProof } from '../engine/lawEngine';
import { advanceClones, assignClone, forgeFragmentRelic, hasFurnaceClone, resolveJourney } from '../engine/cloneEngine';
import type { CloneJob, DiscipleJob, EpochInheritance, JourneyDecision } from '../types/longLife';
import { calamityTokenReward, canSelectCalamity, clearedCalamityLevel, karmaBattleProfile, karmaRealmStatus, recordKarmaVictory } from '../engine/karmaEngine';
import { computeDerivedStats } from '../engine/modifierEngine';
import { createInitialState, decodeSave, encodeSave, makeLog, parseSave, resumeCultivation, SAVE_KEY, serializeSave } from '../engine/saveEngine';
import { checkpointUnlocked } from '../engine/combat/runRules';
import { towerMilestoneAt, towerTreasurePayout } from '../engine/towerProgress';
import { canLearnTechnique, MAX_WARP_SECONDS, myriadDeduce, settleCultivation, temperBody, toxicityDecayPerSec, warmRelic, type InvestmentFraction } from '../engine/progressionEngine';
import { placePocketCore, sealPocketCosmos, stowPocketCore } from '../engine/pocketCosmosEngine';
import { chooseStoryPath, claimSideQuestStage, recordStoryVictory, storyChaptersView, claimQuestReward, rememberCaveGeneration, rememberPillBrewed, rememberQuest, rememberTechnique } from '../engine/questEngine';
import { calculateOfflineProgress, redeemLongevityChests } from '../engine/offlineEngine';
import { appointChiefDisciple, sectInvasionOpponent, recordSectDefense, advanceSect, assignDisciple, foundSect, infuseDisciple, manifestAtVein, recruitDisciple, startExpedition } from '../engine/sectEngine';
import { advanceRefining, guardRefining, startRefining } from '../engine/refiningEngine';
import type { RefiningPayment } from '../engine/refiningEngine';
import { activePracticeTrial, completePracticeTrial, pillMultiplier, techniqueSlots } from '../engine/trialEngine';
import { canInheritRelic, canReincarnate, canReturnToMortalRealm, designateDestiny, reincarnationBagLimits, rerollDestinyChoices,
  resetMortalLife } from '../engine/prestigeEngine';
import {
  advanceTribulation,
  gradeGoldenCore,
  meetsBreakthroughRequirements,
  spiritGuardCost,
  startTribulation,
  lightningGuard,
} from '../engine/tribulationEngine';
import type { CombatLoot } from '../types/combat';
import type { BazaarPayment, DrawResultItem, TreasureCurrency, TreasureKind } from '../types/market';
import type { ArchetypeTag, FireMode, GameState, GearFocusPath, LifeDoctrine, LongevityChestRewards, SceneIntroId, SingularityId, SystemId, TechniqueBranchChoice } from '../types/game';
import { formatDuration, formatNumber } from '../utils/format';

function loadSavedState(): { state: GameState; saveStatus: SaveStatus } {
  const fallback = createInitialState();
  if (typeof window === 'undefined') return { state: fallback, saveStatus: 'ready' };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { state: fallback, saveStatus: 'ready' };
    const validated = parseSave(raw);
    return validated
      ? { state: resumeCultivation(validated), saveStatus: 'ready' }
      : { state: fallback, saveStatus: 'invalid' };
  } catch {
    return { state: fallback, saveStatus: 'unavailable' };
  }
}

type SaveStatus = 'ready' | 'invalid' | 'unavailable';

interface GameSession {
  nextLifeDoctrine: LifeDoctrine;
  nextProofId: SingularityId | null;
  saveStatus: SaveStatus;
  saveEpoch: number;
  trackedGearSetId: GearSetId | null;
}

function toggleBagSelection<T>(selected: T[], owned: T[], id: T, limit: number) {
  if (selected.includes(id)) return selected.filter((entry) => entry !== id);
  return selected.length < limit && owned.includes(id) ? [...selected, id] : null;
}

function withPracticeTrial(state: GameState, updates: Partial<GameState>): Partial<GameState> {
  const next = { ...state, ...updates };
  const completion = completePracticeTrial(next);
  if (!completion) return updates;
  return {
    ...updates, ...completion.nextState,
    logs: [makeLog('prestige', `完成天道试炼【${completion.trial.name}】。永久获得${completion.trial.rewardText}。`), ...next.logs].slice(0, 40),
  };
}

function towerRewardUpdate(state: GameState, wave: number): Partial<GameState> | null {
  const payout = towerTreasurePayout(state.towerRewardWave, wave, state.ascensionCount > 0);
  if (!payout) return null;
  const title = towerMilestoneAt(payout.through)?.title;
  const items = [
    payout.stones ? `灵石 +${payout.stones}` : '',
    payout.dew ? `凝露 +${payout.dew}` : '',
    payout.essence ? `道韵 +${payout.essence}` : '',
    payout.source ? `仙源 +${payout.source}` : '',
  ].filter(Boolean);
  return {
    towerRewardWave: payout.through,
    ...(wave >= 15 && !state.spiritFires.includes('lotus') ? collectSpiritFire(state, 'lotus') : {}),
    spiritStones: state.spiritStones + payout.stones,
    timeDew: state.timeDew + payout.dew,
    daoEssence: creditDaoEssence(state.daoEssence, payout.essence),
    immortalSource: Math.min(Number.MAX_SAFE_INTEGER, state.immortalSource + payout.source),
    logs: [
      makeLog('loot', `镇妖碑第 ${payout.through} 层 · 【${title}】等 ${payout.count} 份秘宝入库。\n${items.join(' · ')}`),
      ...state.logs,
    ].slice(0, 40),
  };
}

function finishBreakthrough(state: GameState, insight: number): Partial<GameState> {
  const current = getRealmByIndex(state.realmIndex);
  const next = getRealmByIndex(state.realmIndex + 1);
  const grade = next.id === 'golden_core_1'
    ? gradeGoldenCore(state, evaluateGameCave(state).hasFiveElementCycle, insight)
    : state.goldenCoreGrade;
  const foundationGain = next.tribulation ? 1 + Math.min(6, Math.floor(insight / 3)) : 0;
  const coreMessage = next.id === 'golden_core_1' ? ` 凝成【${grade}品金丹】！` : '';
  const patch = withPracticeTrial(state, {
    realmIndex: next.index,
    ...(next.index === 6 ? { maxCalamityCleared: clearedCalamityLevel(state) } : {}),
    realmSubStage: isGreaterPass(state.realmIndex) ? 0 : state.realmSubStage,
    ...talentPointGrant(state, realmTalentMilestones(next.index) - realmTalentMilestones(state.realmIndex)),
    goldenCoreGrade: grade,
    qi: Math.max(0, state.qi - current.breakthroughReq.qi * 0.65),
    spiritStones: state.spiritStones - (current.breakthroughReq.spiritStones ?? 0),
    unlockedSystems: Array.from(new Set([...state.unlockedSystems, ...next.unlocksSystems])),
    ...(!state.unlockedSystems.includes('alchemy') && next.unlocksSystems.includes('alchemy') && {
      alchemy: { ...state.alchemy, autoCraft: true },
    }),
    tribulationFoundation: state.tribulationFoundation + foundationGain,
    tribulation: null,
    tribulationResult: next.tribulation && !isGreaterPass(state.realmIndex) ? { targetRealmIndex: next.index, success: true, foundationGain } : null,
    logs: [makeLog('breakthrough', `晋升【${next.name}】！${coreMessage}`), ...state.logs].slice(0, 40),
  });
  if (next.index === 2 && !state.unlockedSystems.includes('cave') && state.caveGrid.every((row) => row.every((cell) => !cell.buildingId))) {
    const caveGrid = createStarterCaveGrid(state.caveGrid.length, Date.now());
    const opened = { ...state, ...patch };
    Object.assign(patch, { caveGrid, ...recordCaveProof(opened, caveGrid), mainQuest: rememberCaveGeneration(opened, caveGrid) });
  }
  const redeemed = { ...patch, ...unlockCarriedProof({ ...state, ...patch }) };
  return isGreaterPass(state.realmIndex) ? { ...redeemed, realmCelebration: celebration(state, { ...state, ...redeemed }) } : redeemed;
}

function celebration(before: GameState, after: GameState) {
  return { before: battlePower(computeDerivedStats(before)), after: battlePower(computeDerivedStats(after)) };
}

function finishRite(state: GameState) {
  const next = getRealmByIndex(state.realmIndex + 1);
  if (next.tribulation) return { tribulation: startTribulation(state) };
  return finishBreakthrough(state, 0);
}

export type CultivationDuelKind = 'mirror' | 'rank' | 'rescue';

export function cultivationOpponent(state: GameState, kind: CultivationDuelKind) {
  if (kind === 'rescue') return rescueChallenger(state);
  if (kind === 'rank') {
    const rank = state.immortalRank + 1;
    return state.realmIndex === IMMORTAL_REALM_INDEX && state.abyssBestWave >= rankGateWave(rank)
      ? immortalRankChallenger(rank) : null;
  }
  if (state.realmSubStage !== 2 || !isGreaterPass(state.realmIndex) || state.realmIndex + 1 < GOLDEN_CORE_REALM_INDEX ||
    state.ascensionMirrorCleared || !meetsBreakthroughRequirements(state)) return null;
  return heartDemonChallenger(state.realmIndex, duelPrimaryStyle(state));
}

export interface GameActions {
  advanceDaoTier: (id: SingularityId) => boolean;
  trackDao: (id: SingularityId | null) => void;
  toggleActiveSingularity: (id: SingularityId) => boolean;
  selectDaoProof: (id: SingularityId | null) => void;
  selectLifeDoctrine: (doctrine: LifeDoctrine) => void;
  tick: (dtSec: number) => void;
  unlockTalent: (nodeId: string) => boolean;
  lightConstellation: (id: ConstellationId) => boolean;
  setConstellationActive: (id: ConstellationId, active: boolean) => boolean;
  socketStarCore: (slot: number, id: StarCoreId | null) => boolean;
  saveTalentPreset: (slot: number, name: string) => boolean;
  renameTalentPreset: (slot: number, name: string) => boolean;
  applyTalentPreset: (slot: number) => boolean;
  respecTalents: () => boolean;
  convertDeductionToTalentPoint: () => boolean;
  createMasterDuel: (masterId: MasterId, options?: DuelOptions, pacts?: readonly ArenaPactId[]) => DuelEngine | null;
  createSchoolDuel: (options?: DuelOptions) => DuelEngine | null;
  recordMasterVictory: (masterId: MasterId, pacts?: readonly ArenaPactId[]) => boolean;
  promoteSchoolRank: (gateId?: string) => boolean;
  joinSchool: (schoolId: SchoolId) => boolean;
  claimSchoolTrial: (trialId: string) => boolean;
  resolveCuratedPick: (optionId: string) => boolean;
  setActiveTab: (tab: SystemId) => void;
  toggleSound: () => void;
  toggleScreenShake: () => void;
  manualMeditate: () => void;
  temperBody: (fraction: InvestmentFraction) => boolean;
  myriadDeduce: (fraction: InvestmentFraction) => boolean;
  openLongevityChest: (all?: boolean) => LongevityChestRewards | null;
  claimMainQuest: (id: MainQuestId) => boolean;
  unlockMeridian: (nodeId: string) => void;
  setGreaterMeridianRoute: (route: GreaterMeridianRoute | null) => boolean;
  chooseStoryPath: (id: StoryChapterId, choice: HeartChoice) => boolean;
  createStoryDuel: (id: StoryChapterId, options?: DuelOptions) => DuelEngine | null;
  createKarmaDuel: (id: KarmaRealmId, options?: DuelOptions) => DuelEngine | null;
  claimSideQuestStage: (id: SideQuestId) => boolean;
  appointChiefDisciple: (id: number | null) => boolean;
  createSectDefenseDuel: (options?: DuelOptions) => DuelEngine | null;
  createArenaGauntlet: (mode?: GauntletMode) => ArenaGauntlet | null;
  overclockMeridian: () => boolean;
  setMeridianFlowFocus: (focus: 'qi' | 'sword' | 'spirit') => void;
  attemptBreakthrough: () => 'mirror' | 'ascension' | undefined;
  createCultivationDuel: (kind: CultivationDuelKind, options?: DuelOptions) => DuelEngine | null;
  dismissRealmCelebration: () => void;
  guardTribulation: (guard: 'spirit' | 'relic') => void;
  dismissTribulationResult: () => void;

  // 万宝仙坊与问剑寻宝
  setWishArchetype: (wish: ArchetypeTag | null) => boolean;
  rerollBazaar: (payWith: BazaarPayment, reserved?: CurioId) => boolean;
  toggleLockBazaarSlot: (index: number) => boolean;
  buyBazaarSlot: (index: number) => boolean;
  drawTreasurePool: (count: 1 | 10, currency: TreasureCurrency) => DrawResultItem[];
  setTreasureUp: (kind: TreasureKind, id: string | null) => boolean;
  exchangeHeavenShards: (kind: TreasureKind, id: string) => DrawResultItem | null;

  // 洞府与灵田
  selectBuilding: (buildingId: string | null) => void;
  selectSeed: (herbId: string) => void;
  clickCaveCell: (row: number, col: number) => void;
  expandCave: () => boolean;
  arrangeCaveTemplate: (id: CaveTemplateId, supplement?: boolean) => boolean;
  placeCaveBuilding: (row: number, col: number, buildingId: string) => boolean;
  moveOrSwapCaveCell: (fromRow: number, fromCol: number, toRow: number, toCol: number) => boolean;
  demolishCaveCell: (row: number, col: number) => boolean;
  upgradeCaveCell: (row: number, col: number) => boolean;
  infuseQiIntoFarm: (row: number, col: number) => void;
  saveCaveBlueprint: () => void;
  rebuildCaveBlueprint: () => void;
  sealPocket: (slot?: number) => boolean;
  installPocket: (id: number, row: number, col: number) => boolean;
  stowPocket: (row: number, col: number) => boolean;
  comprehendLaw: (id: string) => boolean;
  changeLaw: (id: string) => boolean;

  // 炼丹与丹毒
  setSpiritFire: (id: SpiritFireId | null) => boolean;
  setBattlePill: (slot: 0 | 1, id: string | null) => boolean;
  consumeBattlePills: () => BattleMedicine;
  rollRelicReforge: (id: string, boosted?: boolean) => boolean;
  settleRelicReforge: (accept: boolean) => boolean;
  setFireMode: (mode: FireMode) => void;
  selectRecipe: (pillId: string) => void;
  toggleAutoCraft: () => void;
  craftPillNow: () => void;
  experimentPill: (first: string, second: string) => void;
  suppressFurnaceWithSpirit: () => void;
  consumePill: (pillId: string, count?: number) => void;

  // 功法与法宝
  setGearFocusPath: (path: GearFocusPath) => void;
  trackGearSet: (id: GearSetId | null) => void;
  setNatalWeapon: (relicId: string) => boolean;
  upgradeNatalWeapon: (relicId: string) => boolean;
  dissolveIdleRelic: (relicId: string) => boolean;
  dissolveIdleMinorRelics: () => boolean;
  toggleLockAffix: (relicId: string, index: 0 | 1) => boolean;
  setMainTechnique: (techId: string) => boolean;
  selectTechniqueBranch: (techId: string, branch: TechniqueBranchChoice) => boolean;
  deduceTechniqueMastery: (techId: string, payWith: 'spirit' | 'deduction') => boolean;
  recordDaoCombat: (moment: DaoCombatMoment) => void;
  attestLaw: (id: string) => void;
  recordWeaponForm: (form: CombatFormId, combo?: boolean) => string | undefined;
  recordPoisonBurst: () => void;
  gainTechniqueMastery: (baseAmount: number) => void;
  inspectRelic: (relicId: string) => void;
  unlockTechnique: (techId: string) => void;
  toggleEquipTechnique: (techId: string) => void;
  displayCurio: (id: CurioId, active: boolean) => boolean;
  synthesizeRecipe: (id: SynthesisRecipeId) => boolean;
  claimCodexMilestone: (entries: number) => boolean;
  equipRelicSlot: (slot: EquipmentSlot, relicId: string | null) => boolean;
  toggleEquipRelic: (relicId: string) => void;

  // 秘境战斗结算与拓印
  toggleTowerAuto: () => void;
  retryTowerAuto: () => void;
  recordCombatProgress: (waveReached: number, loot: CombatLoot) => void;
  takeTowerEventReward: (reward: TowerEventReward, outcome: string, event?: string) => void;
  recordTowerBossDefeat: (wave: number) => void;
  claimLegacyTowerTreasures: () => void;
  chooseTowerStart: (wave: number | null) => void;
  rememberSceneIntro: (scene: SceneIntroId) => void;
  spendEncounterStones: (cost: number) => boolean;
  imprintBestWave: () => void;

  // 离线简报 & 岁月凝露加速 & 调试模拟过夜
  dismissOfflineSummary: () => void;
  resumeFromBackground: (hiddenSince: number) => void;
  useTimeDewWarp: () => void;
  simulateOfflineHours: (hours: number) => void;

  // 兵解转生
  buyDaoUpgrade: (upgradeId: string) => void;
  toggleInheritedRelic: (relicId: string) => void;
  toggleInheritedStarCore: (coreId: StarCoreId) => void;
  toggleInheritedCurio: (curioId: CurioId) => void;
  chooseInheritedSpiritFire: (fireId: SpiritFireId | null) => void;
  performReincarnation: (trialId?: string | null, calamityLevel?: number) => boolean;
  chooseDestiny: (destinyId: string) => void;
  rerollDestinyChoices: () => boolean;
  designateDestiny: (destinyId: string) => boolean;
  assignCloneJob: (slot: number, job: CloneJob) => void;
  settleJourney: (serial: number, decision: JourneyDecision) => void;
  forgeAncientRelic: () => void;
  establishSect: (name: string) => void;
  recruitSectDisciple: () => void;
  assignDiscipleJob: (id: number, job: DiscipleJob) => void;
  infuseSectDisciple: (id: number) => void;
  dispatchVeinExpedition: (veinId: string, discipleId: number) => void;
  manifestSectAvatar: () => void;
  withdrawSectExpedition: () => void;
  beginRefinement: (relicId: string, tierId: string, payment: RefiningPayment) => void;
  defendRefinement: (guard: 'spirit' | 'relic') => void;
  dismissRefinementResult: () => void;
  chooseEpochInheritance: (choice: EpochInheritance | null) => void;
  beginAscension: () => boolean;
  defendAscension: (guard: 'spirit' | 'relic' | 'law') => void;
  dismissAscensionResult: () => void;
  beginMortalEpoch: (trialId?: string | null, calamityLevel?: number) => boolean;
  learnImmortalTalent: (id: string) => boolean;

  // 存档管理
  saveNow: () => void;
  exportSaveBase64: () => string;
  importSaveBase64: (code: string) => boolean;
  hardReset: () => void;
}

const loaded = loadSavedState();

export const useGameStore = create<GameState & GameActions & GameSession>((set, get) => ({
  ...loaded.state,
  nextLifeDoctrine: 'free',
  nextProofId: null,
  saveStatus: loaded.saveStatus,
  saveEpoch: 0,
  trackedGearSetId: null,

  tick: (dtSec) => {
    const currentRescue = get().rescueEvent;
    const previousTrial = get().tribulation;
    set((before) => {
      const inheritance = unlockCarriedProof(before);
      const state = { ...before, ...inheritance };
      const effDt = dtSec + Math.min(dtSec, state.timeWarpRemainingSec) * 4;
      const caveEval = evaluateGameCave(state);
      const stats = computeDerivedStats(state, caveEval);
      const rules = stats.lawRules ?? {};
      const { opened, ...cultivation } = settleMeridianCultivation(state, stats.qiPerSec, effDt,
        (current) => computeDerivedStats(current, caveEval).qiPerSec);
      const destiny = destinyBonuses(state);
      const nextTox = Math.max(0, state.pillToxicity - toxicityDecayPerSec(state) * effDt);

      // 灵田成熟后自动收获，下一个生长周期承接剩余进度。
      const herbs = { ...state.herbs };
      const discovered = new Set(state.discoveredCodex);
      const mutations: string[] = [];
      let harvestCount = 0;
      let gridChanged = false;
      const nextGrid = state.caveGrid.map((row, r) =>
        row.map((cell, c) => {
          if (cell.buildingId !== 'herb_plot' || !cell.farm?.herbId) return cell;
          const herb = HERB_MAP[cell.farm.herbId];
          if (!herb) return cell;
          const mult = stats.herbGrowthSpeed * (caveEval.cells[r]?.[c]?.efficiencyMult ?? 1);
          const nextProg = cell.farm.progressSec + effDt * mult;
          gridChanged = true;
          const harvests = Math.floor(nextProg / herb.growthSec);
          if (harvests > 0) {
            harvestCount += harvests;
            herbs[herb.id] = (herbs[herb.id] ?? 0) + harvests * (rules.cropCopies ?? 1);
            discovered.add(herb.codexId);
            for (const { id, count } of rollFarmMutations(state, herb, harvests, caveEval.cells[r][c].generatesBonusCount, stats.farmMutationBonus)) {
              herbs[id] = (herbs[id] ?? 0) + count;
              discovered.add(HERB_MAP[id].codexId);
              mutations.push(id);
            }
            return { ...cell, farm: { ...cell.farm, progressSec: nextProg % herb.growthSec } };
          }
          return { ...cell, farm: { ...cell.farm, progressSec: nextProg } };
        }),
      );

      // 剑池法宝灵性温养
      const relicSpiritExp = { ...state.relicSpiritExp };
      if (caveEval.relicExpPerSec > 0) {
        for (const rid of effectiveRelics(state)) {
          relicSpiritExp[rid] = warmRelic(relicSpiritExp[rid] ?? 0, caveEval.relicExpPerSec * stats.tower.relicRate, effDt);
        }
      }

      const furnace = advanceFurnace({
        alchemy: state.alchemy, herbs, pills: state.pills, learnedRecipes: state.learnedRecipes,
        discoveredCodex: [...discovered], spirit: state.spirit,
      }, {
        enabled: state.unlockedSystems.includes('alchemy'), autoGuard: hasFurnaceClone(state),
        seconds: effDt, spiritRate: stats.spiritPerSec, heatRelief: stats.suppressionHeatRelief,
        quality: stats.alchemyQualityBonus, cave: caveEval, speed: stats.furnaceSpeed, spiritFire: alchemyFireUnlocked(state) ? state.spiritFire ?? undefined : undefined, bonusPills: destiny?.bonusPills, privileges: alchemyPrivileges(state),
      });
      const logs = furnace.produced.map((result) => {
        const message = result.missedTrial ? '镇焰失利，炉底留下火候遗痕' : result.discovery ? '参透古丹方' : result.suppression ? '分身压炉' : '丹炉出货';
        return makeLog('alchemy', `${message}【${PILL_MAP[result.pillId].name}】×${result.count}。`);
      });
      if (opened.length) logs.push(makeLog('info', `前世道忆贯通 ${opened.map((node) => node.name).join('、')}。`));
      const production = {
        ...cultivation, ...advanceStarIdle(state, dtSec), ...furnace.state, ...recordAlchemyProof(state, furnace.produced),
        spiritStones: state.spiritStones + caveEval.totalStonesPerSec * effDt,
        alchemyBrewCount: state.alchemyBrewCount + successfulBrews(furnace.produced),
        mainQuest: rememberPillBrewed(state.mainQuest, furnace.produced),
        pillToxicity: nextTox, timeWarpRemainingSec: Math.max(0, state.timeWarpRemainingSec - dtSec),
        caveGrid: gridChanged ? nextGrid : state.caveGrid, relicSpiritExp,
        logs: logs.length ? [...logs.reverse(), ...state.logs].slice(0, 40) : state.logs,
      };
      const clones = advanceClones({ ...state, ...production }, dtSec, stats.dropRateMultiplier);
      let witnessed = { ...state, ...production, ...clones.nextState };
      if (harvestCount || caveEval.relations.some(({ kind }) => kind === 'resonate')) {
        witnessed = { ...witnessed, ...recordLawProof(witnessed, [
          ...(harvestCount ? ['emerald_rebirth'] : []),
          ...(caveEval.relations.some(({ kind }) => kind === 'resonate') ? ['inverted_elements'] : []),
        ]) };
      }
      if (cultivation.qi > state.qi) {
        witnessed = { ...witnessed, ...recordMeridianUse(witnessed, 'gathering') };
      }
      const serviced = clones.report.towerRuns > 0 || furnace.produced.some(({ suppression }) => suppression);
      if (serviced && !witnessed.daoEvidence.cloneService) witnessed = { ...witnessed, daoEvidence: { ...witnessed.daoEvidence, cloneService: true } };
      if (clones.report.trips) witnessed = { ...witnessed, ...journeyDaoClues(witnessed, clones.report.trips) };
      const dispatched = { ...production, ...clones.nextState, daoEvidence: witnessed.daoEvidence, daoClues: witnessed.daoClues,
        daoPity: witnessed.daoPity, ownedStarCores: witnessed.ownedStarCores };
      const sect = advanceSect({ ...state, ...dispatched }, dtSec);
      const updated = { ...dispatched, ...sect.nextState };
      if (state.ascensionCount) updated.daoEssence = divinedEssence({ ...state, ...updated }, dtSec);
      if (sect.report.securedVeinId) {
        updated.logs = [makeLog('loot', `弟子攻占【${VEIN_MAP[sect.report.securedVeinId].name}】。`), ...updated.logs].slice(0, 40);
      }
      if (sect.report.contestedVeinId) {
        updated.logs = [makeLog('info', `【${VEIN_MAP[sect.report.contestedVeinId].name}】遇强敌，等候法相降临。`), ...updated.logs].slice(0, 40);
      }
      const settled = { ...inheritance, ...updated, ...alchemyTravelClues({ ...state, ...updated }, mutations.length ? 4 : harvestCount, clones.report.trips),
        ...reconcileCurios({ ...state, ...updated }, mutations) };
      return isBattleActive() ? settled : { ...settled, ...advanceTowerAuto({ ...state, ...settled }, dtSec, stats) };
    });
    const state = get();
    if (state.rescueEvent && !currentRescue) state.saveNow();
    if (state.ascensionTrial) {
      const { trial, outcome } = advanceAscension(state.ascensionTrial, dtSec);
      if (outcome === 'success') {
        const next = completeAscension(state, trial, createInitialState(Date.now(), Math.random));
        if (next) {
          set({ ...next, realmCelebration: celebration(state, next), saveEpoch: state.saveEpoch + 1, logs: [makeLog('prestige',
            `九霄仙劫已过，登临太初真仙。第 ${next.ascensionCount} 纪元，仙源 +${next.ascensionResult?.source ?? 0}。`)] });
          inkSynth.playBreakthrough();
        }
      } else if (outcome === 'failed') {
        set({ qi: Math.max(0, state.qi - getRealmByIndex(state.realmIndex).breakthroughReq.qi * ASCENSION_RITE.failedQiFraction),
          ascensionTrial: null, ascensionResult: { success: false, era: state.ascensionCount, source: 0, inheritance: null } });
        inkSynth.playThunder();
      } else {
        set({ ascensionTrial: trial });
        if (outcome === 'struck') inkSynth.playThunder();
      }
      if (outcome !== 'waiting') get().saveNow();
      return;
    }
    if (state.refiningTrial) {
      const { nextState, result, struck } = advanceRefining(state, dtSec);
      if (result) {
        const affix = result.inscription ? INSCRIPTION_MAP[result.inscription.id].name : null;
        set({ ...nextState, refiningResult: result,
          logs: [makeLog(affix ? 'loot' : 'info', affix ? `【${RELIC_MAP[result.relicId].name}】铭刻天劫词条【${affix}】。`
            : `【${RELIC_MAP[result.relicId].name}】淬宝未成。`), ...state.logs].slice(0, 40),
        });
        if (affix) inkSynth.playBreakthrough();
        else inkSynth.playThunder();
      } else {
        set(nextState);
        if (struck) inkSynth.playThunder();
      }
      if (struck) get().saveNow();
      return;
    }
    if (!previousTrial) return;
    const immune = goldenPill(state) || state.activeDestinyId && DESTINY_MAP[state.activeDestinyId]?.specialFlags?.toxicImmunityAndBoost;
    const strain = state.activeSchoolId === 'jiuyou' || goldenPill(state) ? 0 : Math.max(0, Math.min(4, Math.floor(((immune ? 0 : state.pillToxicity) + state.heartDemon) / 120))
      - Math.floor(state.tribulationFoundation / 4));
    const { trial, outcome } = advanceTribulation(previousTrial, dtSec, strain);
    if (outcome === 'waiting') {
      set({ tribulation: trial });
      return;
    }

    if (outcome === 'success') {
      set(finishBreakthrough(state, trial.insight));
      inkSynth.playBreakthrough();
    } else {
      inkSynth.playThunder();
      if (outcome === 'failed') {
        const loss = getRealmByIndex(state.realmIndex).breakthroughReq.qi * 0.1;
        set({
          qi: Math.max(0, state.qi - loss),
          tribulation: null,
          tribulationResult: { targetRealmIndex: trial.targetRealmIndex, success: false, foundationGain: 0 },
        });
      } else {
        set({ tribulation: trial });
      }
    }
    get().saveNow();
  },

  trackDao: (id) => {
    set({ trackedDaoId: id });
    get().saveNow();
  },

  advanceDaoTier: (id) => {
    const state = get();
    if (isBattleActive()) return false;
    const patch = advanceDaoTier(state, id);
    if (!patch) return false;
    const next = { ...state, ...patch };
    const tier = daoTier(next, id);
    set({ ...patch, bazaar: id === 'market_tycoon' && tier === 4 ? syncTycoonOddity(next) : state.bazaar,
      logs: [makeLog('breakthrough', `大道破壁【${DAO_LADDER[id].tiers[tier - 1][0]}】。`), ...state.logs].slice(0, 40) });
    if (tier === 4) inkSynth.playSingularityAwaken();
    else inkSynth.playBreakthrough();
    get().saveNow();
    return true;
  },

  toggleActiveSingularity: (id) => {
    const state = get();
    if (isBattleActive()) return false;
    const activeSingularities = toggleActiveSingularity(state, id);
    if (!activeSingularities) return false;
    set({ activeSingularities, bazaar: id === 'market_tycoon'
      ? syncTycoonOddity({ ...state, activeSingularities }) : state.bazaar });
    get().saveNow();
    return true;
  },

  selectDaoProof: (id) => {
    const state = get();
    if ((canReincarnate(state) || canReturnToMortalRealm(state)) && (!id || availableDaoProofs(state).includes(id))) {
      set({ nextProofId: id });
    }
  },

  selectLifeDoctrine: (doctrine) => {
    const state = get();
    if (state.pendingDestinyChoices.length > 0) {
      set({ lifeDoctrine: doctrine });
      get().saveNow();
      return;
    }
    if (canReincarnate(state) || canReturnToMortalRealm(state)) set({ nextLifeDoctrine: doctrine });
  },

  setActiveTab: (tab) => {
    if (get().unlockedSystems.includes(tab)) set({ activeTab: tab });
  },

  unlockTalent: (nodeId) => {
    const state = get();
    const next = unlockTalent(state, nodeId);
    if (!next) return false;
    const inheritance = unlockCarriedProof({ ...state, ...next });
    const node = TALENT_MAP[nodeId];
    if (node.keystone && !state.rewardedTalentKeystones.includes(nodeId)) {
      set({ ...next, ...inheritance, rewardedTalentKeystones: [...state.rewardedTalentKeystones, nodeId],
        ...queueCuratedPick({ ...state, ...next, ...inheritance }, TALENT_BRANCHES[node.branch].archetype) });
    } else set({ ...next, ...inheritance });
    get().saveNow();
    return true;
  },

  lightConstellation: (id) => {
    const next = lightConstellation(get(), id);
    if (!next) return false;
    set(next);
    get().saveNow();
    return true;
  },

  setConstellationActive: (id, active) => {
    if (isBattleActive()) return false;
    const next = setConstellationActive(get(), id, active);
    if (!next) return false;
    set(next);
    get().saveNow();
    return true;
  },

  socketStarCore: (slot, id) => {
    const state = get();
    if (isBattleActive()) return false;
    const next = socketStarCore(state, slot, id);
    if (!next || !validTalentConnections({ ...state, ...next })) return false;
    set(next);
    get().saveNow();
    return true;
  },

  saveTalentPreset: (slot, name) => {
    const next = saveTalentPreset(get(), slot, name);
    if (!next) return false;
    set(next);
    get().saveNow();
    return true;
  },

  renameTalentPreset: (slot, name) => {
    const next = renameTalentPreset(get(), slot, name);
    if (!next) return false;
    set(next);
    get().saveNow();
    return true;
  },

  applyTalentPreset: (slot) => {
    if (isBattleActive()) return false;
    const state = get();
    const next = applyTalentPreset(state, slot);
    if (!next) return false;
    set({ ...next, ...unlockCarriedProof({ ...state, ...next }) });
    get().saveNow();
    return true;
  },

  respecTalents: () => {
    const next = respecTalents(get());
    if (!next) return false;
    set(next);
    get().saveNow();
    return true;
  },

  convertDeductionToTalentPoint: () => {
    const next = convertDeductionToTalentPoint(get());
    if (!next) return false;
    set(next);
    get().saveNow();
    return true;
  },

  createMasterDuel: (masterId, options, pacts = []) => {
    const state = get();
    if (state.realmIndex < ARENA_UNLOCK_REALM || !arenaMasterUnlocked(state, masterId)) return null;
    const activePacts = activeArenaPacts(state, masterId, pacts);
    const { stats, duelMods } = applyArenaPacts(masterId, duelPlayerStats(state), activePacts);
    return new DuelEngine(ARENA_MASTER_MAP[masterId], stats, {
      ...options,
      ...duelMods,
      karma: karmaBattleProfile(state),
      onStart: () => get().saveEpoch === state.saveEpoch ? get().consumeBattlePills() : undefined,
      onDaoMoment: (moment) => { if (get().saveEpoch === state.saveEpoch) get().recordDaoCombat(moment); },
      onLawWitness: (id) => { if (get().saveEpoch === state.saveEpoch) get().attestLaw(id); },
      onDaoForm: (form, combo) => get().saveEpoch === state.saveEpoch ? get().recordWeaponForm(form, combo) : undefined,
      onTechniqueMastery: (exp) => {
        if (get().saveEpoch === state.saveEpoch) get().gainTechniqueMastery(exp);
      },
      onEnd: (result) => {
        const current = get();
        if (current.saveEpoch === state.saveEpoch) {
          if (result === 'victory') current.recordMasterVictory(masterId, activePacts);
          else if (current.daoEvidence.arenaWinStreak) set({ daoEvidence: { ...current.daoEvidence, arenaWinStreak: 0 } });
        }
        options?.onEnd?.(result);
      },
    });
  },

  createSchoolDuel: (options) => {
    const state = get();
    const gate = nextSchoolDuel(state);
    if (!gate) return null;
    return new DuelEngine(gate, duelPlayerStats(state), {
      ...options,
      karma: karmaBattleProfile(state),
      onStart: () => get().saveEpoch === state.saveEpoch ? get().consumeBattlePills() : undefined,
      onDaoMoment: (moment) => { if (get().saveEpoch === state.saveEpoch) get().recordDaoCombat(moment); },
      onLawWitness: (id) => { if (get().saveEpoch === state.saveEpoch) get().attestLaw(id); },
      onDaoForm: (form, combo) => get().saveEpoch === state.saveEpoch ? get().recordWeaponForm(form, combo) : undefined,
      onTechniqueMastery: (exp) => {
        if (get().saveEpoch === state.saveEpoch) get().gainTechniqueMastery(exp);
      },
      onEnd: (result) => {
        const current = get();
        if (result === 'victory' && current.saveEpoch === state.saveEpoch) current.promoteSchoolRank(gate.id);
        options?.onEnd?.(result);
      },
    });
  },

  recordMasterVictory: (masterId, pacts = []) => {
    const state = get();
    if (state.realmIndex < ARENA_UNLOCK_REALM || !arenaMasterUnlocked(state, masterId)) return false;
    const signed = activeArenaPacts(state, masterId, pacts);
    const next = recordMasterVictory(state, masterId, signed);
    const clue = signed.length ? recordDaoActivity(state, 'gear_soul', [{ source: 'arena' }]) : {};
    const traced = signed.length ? verifyWeaponClue({ ...state, ...clue }, 'arena') : {};
    let aftermath = { ...state, ...next, ...clue, ...traced };
    const streak = (state.daoEvidence.arenaWinStreak ?? 0) + 1;
    if (streak >= 2) aftermath = { ...aftermath, ...fallingStarClue(aftermath, 'arena') };
    set({ ...next, relicEssence: aftermath.relicEssence, daoClues: aftermath.daoClues, daoPity: aftermath.daoPity, ownedStarCores: aftermath.ownedStarCores,
      daoEvidence: { ...aftermath.daoEvidence, arenaWinStreak: streak } });
    get().saveNow();
    return !!next;
  },

  promoteSchoolRank: (gateId) => {
    const next = promoteSchoolRank(get(), gateId);
    if (!next) return false;
    set(next);
    get().saveNow();
    return true;
  },

  joinSchool: (id) => {
    const state = get();
    const next = joinSchool(state, id);
    if (!next) return false;
    set({ ...next, bazaar: addSchoolBazaarSlot({ ...state, ...next }, next.activeSchoolId) });
    get().saveNow();
    return true;
  },

  claimSchoolTrial: (trialId) => {
    const state = get();
    const next = claimSchoolTrial(state, trialId);
    if (!next) return false;
    set({ ...next, ...queueCuratedPick(state, SCHOOLS[state.activeSchoolId!].archetype) });
    get().saveNow();
    return true;
  },

  resolveCuratedPick: (optionId) => {
    const next = resolveCuratedPick(get(), optionId);
    if (!next) return false;
    set(next);
    get().saveNow();
    return true;
  },

  setWishArchetype: (wishArchetype) => {
    const state = get();
    const cost = state.wishArchetype ? WISH_CHANGE_SPIRIT : 0;
    if (state.wishArchetype === wishArchetype || state.realmIndex < 1 || state.spirit < cost) return false;
    set({ wishArchetype, spirit: state.spirit - cost });
    get().saveNow();
    return true;
  },

  rerollBazaar: (payWith, reserved) => {
    const next = rerollBazaar(get(), payWith, Math.random, Date.now(), reserved);
    if (!next) return false;
    set(next);
    get().saveNow();
    return true;
  },

  toggleLockBazaarSlot: (index) => {
    const next = toggleLockBazaarSlot(get(), index);
    if (!next) return false;
    set(next);
    get().saveNow();
    return true;
  },

  buyBazaarSlot: (index) => {
    const state = get();
    const next = buyBazaarSlot(state, index);
    if (!next) return false;
    set(singularityActive(state, 'market_tycoon') ? { ...next, bazaar: syncTycoonOddity({ ...state, ...next }) } : next);
    get().saveNow();
    return true;
  },

  drawTreasurePool: (count, currency) => {
    const draw = drawTreasurePool(get(), count, currency);
    if (!draw) return [];
    set(draw.nextState);
    get().saveNow();
    return draw.items;
  },

  setTreasureUp: (kind, id) => {
    const next = setTreasureUp(get(), kind, id);
    if (!next) return false;
    set(next);
    get().saveNow();
    return true;
  },

  exchangeHeavenShards: (kind, id) => {
    const exchange = exchangeHeavenShards(get(), kind, id);
    if (!exchange) return null;
    set(exchange.nextState);
    get().saveNow();
    return exchange.result;
  },

  toggleSound: () => {
    const soundEnabled = !get().soundEnabled;
    inkSynth.enabled = soundEnabled;
    set({ soundEnabled });
    get().saveNow();
  },

  toggleScreenShake: () => {
    set((state) => ({ screenShakeEnabled: !state.screenShakeEnabled }));
    get().saveNow();
  },

  manualMeditate: () => {
    set((s) => {
      const stats = computeDerivedStats(s);
      const seconds = Math.max(6 / stats.qiPerSec, 1.4);
      inkSynth.playChime(0);
      const growth = settleCultivation(s, stats.qiPerSec, seconds);
      const circulating = growth.qi > s.qi ? recordMeridianUse(s, 'gathering') : {};
      const trace = stats.caveQiPerSec > 0 && evaluateGameCave(s).hasFiveElementCycle
        ? witnessedDaoClue(s, 'meridian_innate', 'cave') : {};
      return { ...growth, ...circulating, ...trace, mainQuest: rememberQuest(s.mainQuest, 'meditate') };
    });
  },

  temperBody: (fraction) => {
    const updates = temperBody(get(), fraction);
    if (!updates) return false;
    set(updates);
    get().saveNow();
    return true;
  },

  myriadDeduce: (fraction) => {
    const updates = myriadDeduce(get(), fraction);
    if (!updates) return false;
    set(updates);
    get().saveNow();
    return true;
  },

  openLongevityChest: (all = false) => {
    const opened = redeemLongevityChests(get(), all);
    if (!opened) return null;
    set(opened.nextState);
    get().saveNow();
    return opened.rewards;
  },

  claimMainQuest: (id) => {
    const state = get();
    const updates = claimQuestReward(state, id);
    const step = MAIN_QUEST.find((candidate) => candidate.id === id);
    if (!updates || !step) return false;
    set({ ...updates, logs: [makeLog('loot', `仙途已成【${step.title}】 · ${questRewardLabel(step.reward)}。`), ...state.logs].slice(0, 40) });
    get().saveNow();
    inkSynth.playBreakthrough();
    return true;
  },

  setGreaterMeridianRoute: (route) => {
    if (isBattleActive()) return false;
    const patch = setGreaterMeridianRoute(get(), route);
    if (!patch) return false;
    set(patch);
    get().saveNow();
    return true;
  },

  chooseStoryPath: (id, choice) => {
    const patch = chooseStoryPath(get(), id, choice);
    if (!patch) return false;
    set(patch);
    get().saveNow();
    return true;
  },

  createStoryDuel: (id, options) => {
    const state = get();
    const chapter = storyChaptersView(state).find((chapter) => chapter.id === id);
    if (!chapter?.challengeReady || isBattleActive()) return null;
    return new DuelEngine(chapter.opponent, duelPlayerStats(state), {
      ...options,
      karma: karmaBattleProfile(state),
      onStart: () => get().saveEpoch === state.saveEpoch ? get().consumeBattlePills() : undefined,
      onDaoMoment: (moment) => { if (get().saveEpoch === state.saveEpoch) get().recordDaoCombat(moment); },
      onLawWitness: (id) => { if (get().saveEpoch === state.saveEpoch) get().attestLaw(id); },
      onDaoForm: (form, combo) => get().saveEpoch === state.saveEpoch ? get().recordWeaponForm(form, combo) : undefined,
      onTechniqueMastery: (exp) => {
        if (get().saveEpoch === state.saveEpoch) get().gainTechniqueMastery(exp);
      },
      onEnd: (result) => {
        const current = get();
        if (result === 'victory' && state.saveEpoch === current.saveEpoch) {
          const patch = recordStoryVictory(current, id);
          if (patch) { set(patch); get().saveNow(); }
        }
        options?.onEnd?.(result);
      },
    });
  },

  createKarmaDuel: (id, options) => {
    const state = get();
    if (isBattleActive() || !Object.hasOwn(KARMA_REALM_MAP, id) || !karmaRealmStatus(state, id).canEnter) return null;
    const realm = KARMA_REALM_MAP[id];
    return new DuelEngine(realm.opponent, duelPlayerStats(state), {
      ...options,
      karma: karmaBattleProfile(state),
      onStart: () => get().saveEpoch === state.saveEpoch ? get().consumeBattlePills() : undefined,
      onDaoMoment: (moment) => { if (get().saveEpoch === state.saveEpoch) get().recordDaoCombat(moment); },
      onLawWitness: (id) => { if (get().saveEpoch === state.saveEpoch) get().attestLaw(id); },
      onDaoForm: (form, combo) => get().saveEpoch === state.saveEpoch ? get().recordWeaponForm(form, combo) : undefined,
      onTechniqueMastery: (exp) => {
        if (get().saveEpoch === state.saveEpoch) get().gainTechniqueMastery(exp);
      },
      onEnd: (result) => {
        const current = get();
        if (result === 'victory' && current.saveEpoch === state.saveEpoch) {
          const reward = recordKarmaVictory(current, id);
          if (reward) {
            set({ ...reward, logs: [makeLog('prestige', `首破【${realm.name}】。${realm.reward}`), ...current.logs].slice(0, 40) });
            current.saveNow();
          }
        }
        options?.onEnd?.(result);
      },
    });
  },

  claimSideQuestStage: (id) => {
    const patch = claimSideQuestStage(get(), id);
    if (!patch) return false;
    set(patch);
    get().saveNow();
    return true;
  },

  appointChiefDisciple: (id) => {
    if (isBattleActive()) return false;
    const patch = appointChiefDisciple(get(), id);
    if (!patch) return false;
    set(patch);
    get().saveNow();
    return true;
  },

  createSectDefenseDuel: (options) => {
    const state = get();
    const opponent = sectInvasionOpponent(state);
    if (!opponent || isBattleActive()) return null;
    const serial = state.sectInvasion!.serial;
    return new DuelEngine(opponent, duelPlayerStats(state), {
      ...options,
      karma: karmaBattleProfile(state),
      onStart: () => get().saveEpoch === state.saveEpoch ? get().consumeBattlePills() : undefined,
      onDaoMoment: (moment) => { if (get().saveEpoch === state.saveEpoch) get().recordDaoCombat(moment); },
      onLawWitness: (id) => { if (get().saveEpoch === state.saveEpoch) get().attestLaw(id); },
      onDaoForm: (form, combo) => get().saveEpoch === state.saveEpoch ? get().recordWeaponForm(form, combo) : undefined,
      onTechniqueMastery: (exp) => {
        if (get().saveEpoch === state.saveEpoch) get().gainTechniqueMastery(exp);
      },
      onEnd: (result) => {
        const current = get();
        if (result === 'victory' && state.saveEpoch === current.saveEpoch) {
          const patch = recordSectDefense(current, serial);
          if (patch) { set(patch); get().saveNow(); }
        }
        options?.onEnd?.(result);
      },
    });
  },

  createArenaGauntlet: (mode = 'five') => {
    const state = get();
    if (state.realmIndex < ARENA_GAUNTLET.unlockRealm || isBattleActive()) return null;
    return new ArenaGauntlet(arenaGauntletOpponents(state.realmIndex), duelPlayerStats(state),
      (roundsCleared, victory) => {
        const current = get();
        if (state.saveEpoch !== current.saveEpoch) return;
        set(gauntletReward(current, roundsCleared, victory));
        get().saveNow();
      }, () => get().saveEpoch === state.saveEpoch ? get().consumeBattlePills() : undefined, karmaBattleProfile(state), mode, {
        onDaoMoment: (moment) => { if (get().saveEpoch === state.saveEpoch) get().recordDaoCombat(moment); },
        onLawWitness: (id) => { if (get().saveEpoch === state.saveEpoch) get().attestLaw(id); },
        onTechniqueMastery: (exp) => { if (get().saveEpoch === state.saveEpoch) get().gainTechniqueMastery(exp); },
      }, (won) => {
        const current = get();
        if (current.saveEpoch !== state.saveEpoch) return;
        const streak = won ? (current.daoEvidence.arenaWinStreak ?? 0) + 1 : 0;
        set({ ...(streak >= 2 ? fallingStarClue(current, 'arena') : {}), daoEvidence: { ...current.daoEvidence, arenaWinStreak: streak } });
        get().saveNow();
      });
  },

  unlockMeridian: (nodeId) => {
    set((s) => {
      const node = meridianUnlockStatus(s, nodeId);
      if (!node) return s;
      inkSynth.playChime(3);
      return {
        qi: s.qi - node.qiCost,
        unlockedMeridians: [...s.unlockedMeridians, nodeId],
        ...(nodeId === 'great_cycle' && s.carriedProofId === 'meridian_innate' && s.daoEvidence.selectedMeridianRoute
          ? { greaterMeridianRoute: s.daoEvidence.selectedMeridianRoute } : {}),
        logs: [makeLog('info', `冲开穴位【${node.name}】：${node.description}`), ...s.logs].slice(0, 40),
      };
    });
  },

  overclockMeridian: () => {
    const updates = overclockMeridian(get());
    if (!updates) return false;
    set(updates);
    get().saveNow();
    return true;
  },

  setMeridianFlowFocus: (focus) => {
    inkSynth.playChime(1);
    set({ meridianFlowFocus: focus });
  },

  attemptBreakthrough: () => {
    const state = get();
    if (!meetsBreakthroughRequirements(state) || state.realmCelebration) return;
    if (isGreaterPass(state.realmIndex) && state.realmSubStage < 2) {
      set({ realmSubStage: state.realmSubStage === 0 ? 1 : 2, qi: state.qi - subStageCost(state) });
      inkSynth.playChime(4);
    } else if (state.realmIndex === MAHAYANA_REALM_INDEX) {
      return 'ascension';
    } else if (cultivationOpponent(state, 'mirror')) {
      return 'mirror';
    } else {
      set(finishRite(state));
      inkSynth.playChime(4);
    }
    get().saveNow();
    return;
  },

  createCultivationDuel: (kind, options) => {
    const state = get();
    const opponent = cultivationOpponent(state, kind);
    if (!opponent || state.realmCelebration) return null;
    return new DuelEngine(opponent, duelPlayerStats(state), {
      ...options,
      karma: karmaBattleProfile(state),
      onStart: () => get().saveEpoch === state.saveEpoch ? get().consumeBattlePills() : undefined,
      onDaoMoment: (moment) => { if (get().saveEpoch === state.saveEpoch) get().recordDaoCombat(moment); },
      onLawWitness: (id) => { if (get().saveEpoch === state.saveEpoch) get().attestLaw(id); },
      onDaoForm: (form, combo) => get().saveEpoch === state.saveEpoch ? get().recordWeaponForm(form, combo) : undefined,
      onTechniqueMastery: (exp) => {
        if (get().saveEpoch === state.saveEpoch) get().gainTechniqueMastery(exp);
      },
      onEnd: (result) => {
        const current = get();
        if (result === 'victory' && current.saveEpoch === state.saveEpoch && cultivationOpponent(current, kind)?.id === opponent.id) {
          if (kind === 'rescue') {
            const rescue = settleRescue(current, opponent.id);
            if (rescue && current.rescueEvent) set({ ...rescue,
              logs: [makeLog('loot', `老祖护回${rescueSite(current.rescueEvent)}同门，双份珍宝入囊。`), ...current.logs].slice(0, 40) });
          } else if (kind === 'rank') {
            const rank = current.immortalRank + 1;
            set({ immortalRank: rank, immortalSource: current.immortalSource + 20 * rank,
              logs: [makeLog('breakthrough', `登临【${immortalRankName(rank)}】！`), ...current.logs].slice(0, 40) });
          } else if (current.realmIndex === MAHAYANA_REALM_INDEX) {
            set({ ascensionMirrorCleared: true });
          } else {
            set(finishRite(current));
          }
          get().saveNow();
        }
        options?.onEnd?.(result);
      },
    });
  },

  dismissRealmCelebration: () => set({ realmCelebration: null }),

  guardTribulation: (guard) => {
    const state = get();
    const trial = state.tribulation;
    if (!trial) return;
    const defense = lightningGuard(trial, guard, state.spirit, spiritGuardCost(trial.targetRealmIndex, state));
    if (!defense) return;
    set({ spirit: defense.spirit, tribulation: defense.trial });
    inkSynth.playChime(3);
    get().saveNow();
  },

  dismissTribulationResult: () => set({ tribulationResult: null }),

  selectBuilding: (buildingId) => {
    if (buildingId === null || canBuildCaveBuilding(get(), buildingId)) {
      set({ selectedBuildingId: buildingId });
    }
  },
  selectSeed: (herbId) => set({ selectedSeedId: herbId }),

  clickCaveCell: (row, col) => {
    const state = get();
    const cell = state.caveGrid[row]?.[col];
    if (!cell || !state.unlockedSystems.includes('cave')) return;
    if (state.selectedBuildingId === null) {
      state.demolishCaveCell(row, col);
      return;
    }
    if (!cell.buildingId) {
      if (state.placeCaveBuilding(row, col, state.selectedBuildingId)) inkSynth.playChime(4);
      return;
    }
    set((s) => {
      // 若格子已是灵田，点击则种下当前选中种子
      if (cell.buildingId === 'herb_plot') {
        const herb = HERB_MAP[s.selectedSeedId];
        if (!canPlantHerb(herb, s) || cell.farm?.herbId === herb.id) return s;
        const seedPrice = herbSeedPrice(herb, s);
        if (s.spiritStones < seedPrice) return s;
        const nextGrid = s.caveGrid.map((r, ri) =>
          r.map((c, ci) =>
            ri === row && ci === col
              ? { ...c, farm: { herbId: herb.id, plantedAt: Date.now(), progressSec: 0 } }
              : c,
          ),
        );
        inkSynth.playChime(2);
        return {
          caveGrid: nextGrid,
          mainQuest: rememberQuest(s.mainQuest, 'plant_herb'),
          spiritStones: s.spiritStones - seedPrice,
          bazaar: seedPrice === 0 ? { ...s.bazaar, seeds: { ...s.bazaar.seeds, [herb.id]: s.bazaar.seeds[herb.id] - 1 } } : s.bazaar,
          logs: [makeLog('info', `灵田播下【${herb.name}】（成熟需 ${formatDuration(herb.growthSec)}）。`), ...s.logs].slice(0, 40),
        };
      }

      return s;
    });
  },

  expandCave: () => {
    const patch = expandCave(get());
    if (!patch) return false;
    set(patch);
    get().saveNow();
    return true;
  },

  arrangeCaveTemplate: (id, supplement = false) => {
    const state = get();
    if (!state.unlockedSystems.includes('cave')) return false;
    const plan = planCaveTemplate(state, id, Date.now());
    const cost = supplement ? plan.cost : 0;
    if (cost > state.spiritStones || (!cost && !plan.changed)) return false;
    const caveGrid = supplement ? plan.withNew : plan.grid;
    const anchor = state.daoClues.find(({ dao }) => dao === 'cave_world')?.anchor;
    const previous = anchor && state.caveGrid[anchor.row][anchor.col];
    const placed = anchor && caveGrid[anchor.row][anchor.col];
    const movedWonder = placed?.buildingId && previous?.buildingId !== placed.buildingId &&
      CAVE_BUILDING_MAP[placed.buildingId].footprint ? anchor : undefined;
    set({ caveGrid, ...recordCaveProof(state, caveGrid, movedWonder), spiritStones: state.spiritStones - cost,
      mainQuest: rememberCaveGeneration(state, caveGrid) });
    get().saveNow();
    return true;
  },

  placeCaveBuilding: (row, col, buildingId) => {
    const state = get();
    const cell = state.caveGrid[row]?.[col];
    const building = CAVE_BUILDING_MAP[buildingId];
    const freeWonder = !!building?.footprint && carriesUnusedProof(state, 'cave_world');
    if (!state.unlockedSystems.includes('cave') || !cell || cell.buildingId || !building ||
      !freeWonder && !canBuildCaveBuilding(state, buildingId)) return false;
    if (building.blueprint && !caveWondersUnlocked(state)) return false;
    const costStones = freeWonder ? 0 : caveBuildCost(state, buildingId);
    if (state.spiritStones < costStones) return false;
    const placement = buildCaveCell(row, col, buildingId, Date.now());
    if (freeWonder) placement.carriedWonder = true;
    const caveGrid = withPlacement(state.caveGrid, placement);
    if (!caveGrid) return false;
    const proof = recordCaveProof(state, caveGrid, building.footprint ? { row, col } : undefined);
    set({ caveGrid, ...proof, ...(freeWonder ? { daoEvidence: { ...proof.daoEvidence, carriedProofSpent: true } } : {}),
      spiritStones: state.spiritStones - costStones, mainQuest: rememberCaveGeneration(state, caveGrid) });
    if (freeWonder) get().saveNow();
    return true;
  },

  moveOrSwapCaveCell: (fromRow, fromCol, toRow, toCol) => {
    const state = get();
    if (!state.unlockedSystems.includes('cave')) return false;
    const caveGrid = moveCaveFootprint(state.caveGrid, { row: fromRow, col: fromCol }, { row: toRow, col: toCol });
    if (!caveGrid) return false;
    const moved = caveOccupants(state.caveGrid).get(cavePositionKey({ row: fromRow, col: fromCol }));
    const clue = state.daoClues.find(({ dao }) => dao === 'cave_world');
    const movedWonder = clue?.anchor && moved?.buildingId && CAVE_BUILDING_MAP[moved.buildingId].footprint &&
      caveGrid[clue.anchor.row][clue.anchor.col].buildingId === moved.buildingId &&
      state.caveGrid[clue.anchor.row][clue.anchor.col] !== caveGrid[clue.anchor.row][clue.anchor.col] ? clue.anchor : undefined;
    set({ caveGrid, ...recordCaveProof(state, caveGrid, movedWonder), mainQuest: rememberCaveGeneration(state, caveGrid) });
    return true;
  },

  demolishCaveCell: (row, col) => {
    const state = get();
    const cell = caveOccupants(state.caveGrid).get(cavePositionKey({ row, col }));
    if (!state.unlockedSystems.includes('cave') || !cell?.buildingId) return false;
    ({ row, col } = cell);
    if (cell.buildingId === POCKET_CORE_BUILDING) return state.stowPocket(row, col);
    const caveGrid = state.caveGrid.map((line) => [...line]);
    caveGrid[row][col] = { row, col, buildingId: null };
    set({ caveGrid, spiritStones: state.spiritStones + caveDemolitionRefund(cell) });
    return true;
  },

  upgradeCaveCell: (row, col) => {
    const state = get();
    const cell = state.caveGrid[row]?.[col];
    const level = cell?.level ?? 1;
    if (!state.unlockedSystems.includes('cave') || !cell?.buildingId || cell.buildingId === POCKET_CORE_BUILDING ||
      level >= MAX_BUILDING_LEVEL) return false;
    const cost = caveUpgradeCost(state, cell.buildingId, level);
    if (state.qi < cost.qi || state.spiritStones < cost.stones) return false;
    const caveGrid = state.caveGrid.map((line) => [...line]);
    caveGrid[row][col] = { ...cell, level: level + 1 };
    set({ caveGrid, qi: state.qi - cost.qi, spiritStones: state.spiritStones - cost.stones });
    return true;
  },

  saveCaveBlueprint: () => {
    const state = get();
    const caveBlueprint = captureCaveBlueprint(state);
    if (!caveBlueprint) return;
    set({ caveBlueprint, logs: [makeLog('info', '已将当世洞府排布铭入跨世阵图。'), ...state.logs].slice(0, 40) });
    get().saveNow();
  },

  rebuildCaveBlueprint: () => {
    const state = get();
    const restored = restoreCaveBlueprint(state, Date.now());
    if (!restored) return;
    const { restored: count, cost, ...updates } = restored;
    set({ ...updates, mainQuest: rememberCaveGeneration(state, updates.caveGrid), logs: [makeLog('info', `阵图复原 ${count} 格，耗用 ${cost} 灵石。`), ...state.logs].slice(0, 40) });
    get().saveNow();
  },

  sealPocket: (slot) => {
    const state = get();
    const sealed = sealPocketCosmos(state, slot);
    if (!sealed) return false;
    const { core, ...updates } = sealed;
    const progress = rememberQuest(state.mainQuest, 'seal_pocket');
    const essence = pocketEssence(core.generation);
    set({
      ...updates, mainQuest: core.generation >= 2 ? rememberQuest(progress, 'nest_pocket') : progress,
      daoEssence: creditDaoEssence(state.daoEssence, essence),
      logs: [makeLog('breakthrough', `封装第 ${core.generation} 代掌中洞天，道韵 +${essence}。`), ...state.logs].slice(0, 40),
    });
    inkSynth.playBreakthrough();
    get().saveNow();
    return true;
  },

  installPocket: (id, row, col) => {
    const state = get();
    const caveGrid = placePocketCore(state, id, row, col);
    if (!caveGrid) return false;
    set({ caveGrid, ...recordCaveProof(state, caveGrid), mainQuest: rememberQuest(rememberCaveGeneration(state, caveGrid), 'place_pocket') });
    inkSynth.playChime(4);
    get().saveNow();
    return true;
  },

  stowPocket: (row, col) => {
    const caveGrid = stowPocketCore(get(), row, col);
    if (!caveGrid) return false;
    set({ caveGrid });
    get().saveNow();
    return true;
  },

  comprehendLaw: (id) => {
    const state = get();
    const updates = learnLaw(state, id);
    if (!updates) return false;
    set({ ...updates,
      discoveredCodex: [...new Set([...state.discoveredCodex, lawCodexId(id)])],
      mainQuest: updates.equippedLaws?.includes(id) ? rememberQuest(state.mainQuest, 'weave_law') : state.mainQuest,
      logs: [makeLog('breakthrough', `领悟天道法则【${LAW_MAP[id].name}】。`), ...state.logs].slice(0, 40),
    });
    inkSynth.playBreakthrough();
    get().saveNow();
    return true;
  },

  changeLaw: (id) => {
    const state = get();
    const updates = toggleLaw(state, id);
    if (!updates) return false;
    set({ ...updates, mainQuest: updates.equippedLaws.includes(id) ? rememberQuest(state.mainQuest, 'weave_law') : state.mainQuest });
    inkSynth.playChime(4);
    get().saveNow();
    return true;
  },

  infuseQiIntoFarm: (row, col) => {
    set((s) => {
      const cell = s.caveGrid[row]?.[col];
      if (!cell || cell.buildingId !== 'herb_plot' || !cell.farm?.herbId) return s;
      const costQi = Math.max(80, s.qi * 0.2);
      if (s.qi < costQi) return s;
      const herb = HERB_MAP[cell.farm.herbId];
      if (!herb) return s;
      const nextGrid = s.caveGrid.map((r, ri) =>
        r.map((c, ci) =>
          ri === row && ci === col && c.farm
            ? { ...c, farm: { ...c.farm, progressSec: c.farm.progressSec + herb.growthSec * 0.35 } }
            : c,
        ),
      );
      inkSynth.playChime(5);
      return {
        qi: s.qi - costQi,
        caveGrid: nextGrid,
        logs: [makeLog('info', `以真元灌注灵田，消耗 ${formatNumber(costQi)} 灵气催熟 35% 进度！`), ...s.logs].slice(0, 40),
      };
    });
  },

  setSpiritFire: (id) => {
    const state = get();
    if (id !== null && (!alchemyFireUnlocked(state) || !state.spiritFires.includes(id))) return false;
    set({ spiritFire: id });
    get().saveNow();
    return true;
  },

  setBattlePill: (slot, id) => {
    const battlePillSlots = equipBattlePill(get(), slot, id);
    if (!battlePillSlots) return false;
    set({ battlePillSlots });
    get().saveNow();
    return true;
  },

  consumeBattlePills: () => {
    const state = get();
    const { effects, pills, spent } = prepareBattleMedicine(state);
    if (spent.length) {
      set({ pills, logs: [makeLog('alchemy', `战前服下 ${spent.map((id) => PILL_MAP[id].name).join('、')}。`), ...state.logs].slice(0, 40) });
      get().saveNow();
    }
    return effects;
  },

  rollRelicReforge: (id, boosted = false) => {
    const state = get();
    if (!gearRefiningUnlocked(state)) return false;
    const patch = startRelicReforge(state, id, boosted);
    if (!patch) return false;
    set(patch);
    inkSynth.playForge();
    get().saveNow();
    return true;
  },

  settleRelicReforge: (accept) => {
    const patch = chooseRelicReforge(get(), accept);
    if (!patch) return false;
    set(patch);
    get().saveNow();
    return true;
  },

  setFireMode: (mode) => set((s) => ({ alchemy: { ...s.alchemy, fireMode: mode } })),
  selectRecipe: (pillId) => {
    if (Object.hasOwn(PILL_MAP, pillId) && isKnownRecipe(PILL_MAP[pillId], get().learnedRecipes)) set((s) => ({ alchemy: { ...s.alchemy, selectedRecipeId: pillId } }));
  },
  toggleAutoCraft: () =>
    set((s) => ({ alchemy: { ...s.alchemy, autoCraft: !s.alchemy.autoCraft } })),

  craftPillNow: () => {
    const state = get();
    const recipe = PILL_MAP[state.alchemy.selectedRecipeId];
    if (!state.unlockedSystems.includes('alchemy') || state.alchemy.batch || !isKnownRecipe(recipe, state.learnedRecipes)) return;
    const cave = evaluateGameCave(state);
    const stats = computeDerivedStats(state, cave);
    const started = startAlchemyBatch(recipe, state.alchemy.fireMode, state.herbs, stats.alchemyQualityBonus, cave,
      stats.furnaceSpeed, alchemyPrivileges(state).saveHerb, alchemyFireUnlocked(state) ? state.spiritFire ?? undefined : undefined, alchemyPrivileges(state).deepMaterials);
    if (!started) return;
    const trial = mutationTrialBatch(state, started.batch, Object.keys(recipe.ingredients));
    const batch = stabilizeFirstFire(trial, carriesUnusedProof(state, 'alchemy_sage'));
    set({
      ...(batch !== trial ? { daoEvidence: { ...state.daoEvidence, carriedProofSpent: true } } : {}),
      herbs: started.herbs,
      alchemy: { ...state.alchemy, batch },
      logs: [makeLog('alchemy', `投药入炉，开始炼制【${recipe.name}】。`), ...state.logs].slice(0, 40),
    });
    inkSynth.playChime(2);
    get().saveNow();
  },

  experimentPill: (first, second) => {
    const state = get();
    if (!alchemyExperimentsUnlocked(state) || state.alchemy.batch) return;
    const cave = evaluateGameCave(state);
    const stats = computeDerivedStats(state, cave);
    const started = startExperiment(first, second, state.alchemy.fireMode, state.herbs, stats.alchemyQualityBonus, cave, stats.furnaceSpeed, alchemyPrivileges(state).protectMainHerb, alchemyFireUnlocked(state) ? state.spiritFire ?? undefined : undefined);
    if (!started) return;
    const trial = mutationTrialBatch(state, started.batch, [first, second]);
    const batch = stabilizeFirstFire(trial, carriesUnusedProof(state, 'alchemy_sage'));
    set({ ...(batch !== trial ? { daoEvidence: { ...state.daoEvidence, carriedProofSpent: true } } : {}),
      herbs: started.herbs, alchemy: { ...state.alchemy, batch } });
    inkSynth.playChime(2);
    get().saveNow();
  },

  suppressFurnaceWithSpirit: () => {
    const state = get();
    const { batch } = state.alchemy;
    if (!batch) return;
    const cave = evaluateGameCave(state);
    if (!canSuppress(batch, state.spirit, computeDerivedStats(state, cave).suppressionHeatRelief)) return;
    const privileges = alchemyPrivileges(state);
    const result = purifyAlchemyResult(suppressedAlchemyResult(batch, destinyBonuses(state)?.bonusPills, cave.extraWastePills,
      Math.random, privileges.firePower, privileges.celestialRate, true), privileges.purifyWaste);
    const credited = creditAlchemyResult(state, result);
    const proof = manualAlchemyProof(state, batch, result);
    const trueGold = !!PILL_MAP[result.pillId].basePillId && !PILL_MAP[result.pillId].isWaste &&
      (batch.mutationTrial || furnaceDanger(batch) >= SUPPRESSION_THRESHOLD);
    const trialSuccess = batch.mutationTrial ? {
      ...verifyDaoClue({ ...state, ...proof }, 'alchemy_sage', 'alchemy'),
      daoEvidence: { ...proof.daoEvidence, potionTrials: (state.daoEvidence.potionTrials ?? 0) + 1 },
    } : {};
    const trace = trueGold ? witnessedDaoClue({ ...state, ...proof, ...trialSuccess }, 'meridian_innate', 'alchemy') : {};
    const name = PILL_MAP[result.pillId].name;
    const message = batch.mutationTrial ? `镇住异变丹劫，【${name}】出炉 ×${result.count}！` : PILL_MAP[result.pillId].isWaste ? `试药无成，炉底留下【${name}】。`
      : `神识镇住赤焰，【${name}】出炉 ×${result.count}！${credited.learnedRecipes !== state.learnedRecipes ? '已收录古丹方。' : ''}`;
    set({
      ...credited,
      ...proof, ...trialSuccess, ...trace,
      alchemyBrewCount: state.alchemyBrewCount + successfulBrews([result]),
      mainQuest: rememberPillBrewed(state.mainQuest, [result]),
      spirit: state.spirit - suppressionCost(batch) + (PILL_MAP[result.pillId].isWaste ? 0 : privileges.spiritPerPill * result.count + fireSpiritRefund(batch, result, privileges.firePower)),
      alchemy: { ...state.alchemy, batch: null },
      logs: [makeLog('alchemy', message), ...state.logs].slice(0, 40),
    });
    inkSynth.playBreakthrough();
    get().saveNow();
  },

  consumePill: (pillId, count = 1) => {
    set((state) => {
      if (activePracticeTrial(state)?.rules.forbidPills || !Number.isFinite(count)) return state;
      const pill = PILL_MAP[pillId];
      const amount = Math.min(Math.max(0, Math.floor(count)), state.pills[pillId] ?? 0);
      if (!pill || pill.battleOnly || !amount) return state;
      const effectiveness = pillMultiplier(state) * (pill.potency ?? 1);
      const tox = pill.effects.toxicityDelta === undefined ? pill.baseToxicity : pill.effects.toxicityDelta * effectiveness;
      const wastePotency = pill.isWaste && evaluateGameCave(state).formations.some(({ id }) => id === 'reverse_bane')
        ? CAVE_FORMATIONS.reverse_bane.wastePotencyMultiplier : 1;
      const nextTox = Math.max(0, state.pillToxicity + (goldenPill(state) && !singularityActive(state, 'alchemy_sage') ? Math.min(0, tox) : tox) * amount * wastePotency);
      inkSynth.playChime(2);
      return {
        pills: { ...state.pills, [pillId]: state.pills[pillId] - amount },
        qi: state.qi + (pill.effects.qiGain ?? 0) * amount * effectiveness,
        spirit: state.spirit + (pill.effects.spiritGain ?? 0) * amount * effectiveness,
        pillToxicity: nextTox,
        logs: [makeLog('alchemy', `吞服【${pill.name}】×${amount}，当前丹毒 ${Math.floor(nextTox)} 层。`), ...state.logs].slice(0, 40),
      };
    });
    get().saveNow();
  },

  trackGearSet: (trackedGearSetId) => set({ trackedGearSetId }),

  setGearFocusPath: (gearFocusPath) => {
    set({ gearFocusPath });
    get().saveNow();
  },

  setNatalWeapon: (relicId) => {
    const patch = setNatalWeapon(get(), relicId);
    if (!patch) return false;
    set(patch);
    inkSynth.playChime(4);
    get().saveNow();
    return true;
  },

  upgradeNatalWeapon: (relicId) => {
    const patch = upgradeNatalWeapon(get(), relicId);
    if (!patch) return false;
    set(patch);
    inkSynth.playForge();
    get().saveNow();
    return true;
  },

  dissolveIdleRelic: (relicId) => {
    const patch = dissolveIdleRelic(get(), relicId);
    if (!patch) return false;
    set(patch);
    inkSynth.playForge();
    get().saveNow();
    return true;
  },

  dissolveIdleMinorRelics: () => {
    const state = get();
    const patch = dissolveIdleMinorRelics(state, state.trackedGearSetId);
    if (!patch) return false;
    set(patch);
    inkSynth.playForge();
    state.saveNow();
    return true;
  },

  toggleLockAffix: (relicId, index) => {
    const patch = toggleLockAffix(get(), relicId, index);
    if (!patch) return false;
    set(patch);
    get().saveNow();
    return true;
  },

  setMainTechnique: (techId) => {
    const patch = setMainTechnique(get(), techId);
    if (!patch) return false;
    set(patch);
    inkSynth.playChime(3);
    get().saveNow();
    return true;
  },

  selectTechniqueBranch: (techId, branch) => {
    const patch = selectTechniqueBranch(get(), techId, branch);
    if (!patch) return false;
    set(patch);
    inkSynth.playChime(4);
    get().saveNow();
    return true;
  },

  deduceTechniqueMastery: (techId, payWith) => {
    const patch = deduceTechniqueMastery(get(), techId, payWith);
    if (!patch) return false;
    set(patch);
    inkSynth.playChime(5);
    get().saveNow();
    return true;
  },

  recordDaoCombat: (moment) => {
    const state = get();
    const e = state.daoEvidence;
    const activity = moment === 'break' ? witnessedDaoClue(state, 'meridian_innate', 'combat') : {};
    let proof: Partial<Pick<GameState, 'daoEvidence'>> = moment === 'guard' ? recordMeridianUse(state, 'body')
      : moment === 'ultimate' || moment === 'thunder' ? recordMeridianUse(state, 'thunder')
        : moment === 'sword' ? recordMeridianUse(state, 'sword') : {};
    const next = { ...e, ...proof.daoEvidence };
    const star = moment === 'star' && !e.constellationTriggered && state.activeConstellations.length > 0;
    const fusion = moment in FUSION_PROOFS && !e.fusionTriggered && starFusionUnlocked(state) &&
      FUSION_PROOFS[moment as keyof typeof FUSION_PROOFS].some((id) => state.unlockedTalents.includes(id));
    if (star || fusion) proof = { daoEvidence: { ...next, ...(star ? { constellationTriggered: true } : {}), ...(fusion ? { fusionTriggered: true } : {}) } };
    if (!proof.daoEvidence && !activity.daoClues && !activity.daoPity) return;
    set({ ...proof, ...activity });
    get().saveNow();
  },

  attestLaw: (id) => {
    const patch = recordLawProof(get(), [id]);
    if (!patch.daoEvidence) return;
    set(patch);
    get().saveNow();
  },

  recordWeaponForm: (form, combo = false) => {
    const state = get();
    const e = state.daoEvidence;
    const forms = e.weaponForms ?? [];
    const main = state.mainTechniqueId;
    const matchingForm = main && TECHNIQUE_MAP[main].archetype === COMBAT_FORMS[form].archetype;
    const link = combo && matchingForm && gearCombosUnlocked(state) ? mainTechniqueCombos(state)[0] : undefined;
    const key = link ? link.id + ':' + main : null;
    const combos = e.combatCombos ?? [];
    const started = !!key && !combos.includes(key);
    if (forms.includes(form) && !started) return undefined;
    set({ daoEvidence: { ...e, weaponForms: [...new Set([...forms, form])],
      combatCombos: key && started ? [...combos, key] : combos } });
    get().saveNow();
    return started ? link?.name : undefined;
  },

  recordPoisonBurst: () => {
    const { daoEvidence } = get();
    if ((daoEvidence.poisonBursts ?? 0) < 20) set({ daoEvidence: { ...daoEvidence, poisonBursts: (daoEvidence.poisonBursts ?? 0) + 1 } });
  },

  gainTechniqueMastery: (baseAmount) => {
    const state = get();
    const patch = grantCombatTechniqueMastery(state, baseAmount);
    if (!(patch || state.mainTechniqueId)) return;
    const e = state.daoEvidence;
    const main = state.mainTechniqueId;
    set({ ...patch, ...(main && state.equippedTechniques.includes(main) ? {
      daoEvidence: { ...e, combatMastery: { ...e.combatMastery, [main]: Math.min(1680, (e.combatMastery?.[main] ?? 0) + Math.round(baseAmount * 2)) } },
    } : {}) });
  },

  inspectRelic: (relicId) => {
    const state = get();
    if (!state.ownedRelics.includes(relicId) || state.mainQuest.inspect_sword) return;
    set({ mainQuest: rememberQuest(state.mainQuest, 'inspect_sword') });
    get().saveNow();
  },

  unlockTechnique: (techId) => {
    const state = get();
    const tech = TECHNIQUE_MAP[techId];
    if (!tech || !canLearnTechnique(state, tech)) return;
    const equippedTechniques = state.equippedTechniques.length < techniqueSlots(state)
      ? [...state.equippedTechniques, techId] : state.equippedTechniques;
    inkSynth.playBreakthrough();
    set({
      spiritStones: state.spiritStones - tech.unlockCostStones,
      ...collectTechniques(state, [techId]),
      equippedTechniques,
      mainQuest: rememberTechnique(state.mainQuest, equippedTechniques),
      logs: [makeLog('loot', `参悟功法【${tech.name}】并收录《万象仙录》！`), ...state.logs].slice(0, 40),
    });
    get().saveNow();
  },

  toggleEquipTechnique: (techId) => {
    set((s) => {
      if (!s.unlockedTechniques.includes(techId)) return s;
      const exists = s.equippedTechniques.includes(techId);
      if (exists) {
        return { equippedTechniques: s.equippedTechniques.filter((id) => id !== techId) };
      }
      if (s.equippedTechniques.length >= techniqueSlots(s)) return s;
      const equippedTechniques = [...s.equippedTechniques, techId];
      return { equippedTechniques, mainQuest: rememberTechnique(s.mainQuest, equippedTechniques) };
    });
  },

  displayCurio: (id, active) => {
    if (isBattleActive()) return false;
    const patch = displayCurio(get(), id, active);
    if (!patch) return false;
    set(patch);
    get().saveNow();
    return true;
  },

  synthesizeRecipe: (id) => {
    const patch = synthesizeRecipe(get(), id);
    if (!patch) return false;
    set(patch);
    get().saveNow();
    return true;
  },

  claimCodexMilestone: (entries) => {
    const patch = claimCodexMilestone(get(), entries);
    if (!patch) return false;
    set(patch);
    get().saveNow();
    return true;
  },

  equipRelicSlot: (slot, relicId) => {
    if (isBattleActive()) return false;
    const next = equipRelicSlot(get(), slot, relicId);
    if (!next) return false;
    set(next);
    get().saveNow();
    return true;
  },

  toggleEquipRelic: (relicId) => {
    const state = get();
    if (!state.ownedRelics.includes(relicId)) return;
    const equipped = gearSlots(state, state.trials.completed).find((slot) => state.equippedBySlot[slot] === relicId);
    const native = RELIC_MAP[relicId].slot;
    if (equipped) state.equipRelicSlot(equipped, null);
    else if (!state.equippedBySlot[native] && gearSlots(state, state.trials.completed).includes(native)) state.equipRelicSlot(native, relicId);
    else if (!state.equippedBySlot.natal) state.equipRelicSlot('natal', relicId);
  },

  toggleTowerAuto: () => {
    set(({ towerAuto }) => ({ towerAuto: { ...towerAuto, enabled: !towerAuto.enabled } }));
    get().saveNow();
  },

  retryTowerAuto: () => {
    const { towerAuto } = get();
    if (towerAuto.blockedBossWave === null) return;
    set({ towerAuto: retryTowerPush(towerAuto, towerAuto.blockedBossWave) });
    get().saveNow();
  },

  recordCombatProgress: (waveReached, loot) => {
    set((state) => {
      const herbs = { ...state.herbs };
      const discovered = new Set(state.discoveredCodex);
      for (const id of loot.newCodexIds) if (CODEX_MAP[id]) discovered.add(id);
      for (const [id, count] of Object.entries(loot.herbs)) {
        const herb = HERB_MAP[id];
        if (!herb || (herb.upperRealm && !state.ascensionCount)) continue;
        herbs[id] = (herbs[id] ?? 0) + count;
        discovered.add(herb.codexId);
      }
      const owned = new Set(state.ownedRelics.filter((id) => !state.phantomRelicIds.includes(id)));
      const relicDrops: string[] = [];
      const logs = [...state.logs];
      for (const relic of RELICS) {
        if (relic.dropWave === undefined || waveReached < relic.dropWave || owned.has(relic.id) ||
          (relic.upperRealm && !state.ascensionCount)) continue;
        owned.add(relic.id);
        relicDrops.push(relic.id);
        logs.unshift(makeLog('loot', `锁妖塔第 ${relic.dropWave} 层 · 斩获【${relic.name}】！`));
      }
      for (const milestone of TOWER_CODEX_MILESTONES) if (waveReached >= milestone.wave) discovered.add(milestone.id);
      if (state.ascensionCount && waveReached >= ABYSS_START) {
        const reed = HERB_MAP.heaven_reed;
        if (state.abyssBestWave < ABYSS_START && !discovered.has(reed.codexId)) {
          herbs[reed.id] = (herbs[reed.id] ?? 0) + 1;
          discovered.add(reed.codexId);
        }
        for (const milestone of ABYSS_CODEX_MILESTONES) if (waveReached >= milestone.wave) discovered.add(milestone.id);
        if (waveReached % 5 === 0 && (loot.daoEssence ?? 0) > 0) {
          const relic = rollUpperRelic(state, waveReached, owned, .15);
          if (relic) {
            owned.add(relic.id);
            relicDrops.push(relic.id);
            logs.unshift(makeLog('loot', `混沌深渊第 ${waveReached} 层首领掉落【${relic.name}】。`));
          }
        }
      }
      const equipment = collectRelics({ ...state, discoveredCodex: [...discovered] }, relicDrops);
      const floor = loot.specialFloor;
      const special = floor && floor === specialTowerFloor(waveReached) && !state.clearedSpecialFloors.includes(waveReached);
      const firstClear = special ? {
        clearedSpecialFloors: [...state.clearedSpecialFloors, waveReached],
        ...(floor === 'altar' ? { ownedStarCores: grantStarCore(state, 'boundary_core'), starCoreShards: state.starCoreShards + 2 }
          : grantCurio({ ...state, ...equipment }, floor === 'treasure' ? 'old_vault_key' : 'altar_censer')),
      } : {};
      const progress = {
        ...recordAbyssProgress(state, waveReached),
        bestTowerWave: Math.max(state.bestTowerWave, waveReached),
        towerAuto: followManualTowerClear(state.towerAuto, waveReached),
        ...talentPointGrant(state, Math.max(0, towerTalentMilestones(waveReached) - towerTalentMilestones(state.bestTowerWave))),
        towerPeakWave: Math.max(state.towerPeakWave, waveReached),
        spiritStones: state.spiritStones + loot.spiritStones,
        immortalSeekTokens: state.immortalSeekTokens + (special && floor === 'twin_kings' ? calamityTokenReward(2 * marketTokenMultiplier(state), state.calamityLevel) : 0),
        daoEssence: creditDaoEssence(state.daoEssence, loot.daoEssence ?? 0),
        herbs,
        ...equipment,
        ...firstClear,
        logs: logs.slice(0, 40),
      };
      return withPracticeTrial(state, { ...progress, ...reconcileCurios({ ...state, ...progress }, [], waveReached) });
    });
    get().saveNow();
  },

  takeTowerEventReward: (reward, outcome, event) => {
    const state = get();
    const herb = reward.herb;
    const deduction = reward.deduction ?? 0;
    const mastery = reward.mastery ? grantCombatTechniqueMastery(state, reward.mastery) : null;
    let activity = { ...state, ...recordCaveClue(state) };
    if (event === 'abandoned_furnace') activity = { ...activity, ...recordDaoActivity(activity, 'alchemy_sage', [{ source: 'combat' }]) };
    if (event === 'star_stele') activity = { ...activity, ...fallingStarClue(activity, 'combat') };
    if (event === 'sword_grave') activity = { ...activity, ...recordDaoActivity(activity, 'gear_soul', [{ source: 'combat' }]) };
    set({
      ...mastery, daoClues: activity.daoClues, daoPity: activity.daoPity, ownedStarCores: activity.ownedStarCores,
      relicEssence: state.relicEssence + (reward.essence ?? 0),
      spiritStones: state.spiritStones + (reward.stones ?? 0),
      deductionPoints: state.deductionPoints + deduction,
      deductionPointsEarned: state.deductionPointsEarned + deduction,
      ...(herb ? {
        herbs: { ...state.herbs, [herb[0]]: (state.herbs[herb[0]] ?? 0) + herb[1] },
        discoveredCodex: [...new Set([...state.discoveredCodex, HERB_MAP[herb[0]].codexId])],
      } : {}),
      logs: [makeLog('loot', outcome), ...state.logs].slice(0, 40),
    });
    get().saveNow();
  },

  recordTowerBossDefeat: (wave) => {
    const state = get();
    if (wave <= 0 || wave % TOWER_BOSS_INTERVAL !== 0 || wave > state.bestTowerWave + 1) return;
    const patch = towerMilestoneAt(wave) ? towerRewardUpdate(state, wave) : null;
    const firstBossDefeat = wave > state.towerTokenWave;
    const core = TOWER_STAR_CORES[wave];
    const rekindleLotus = wave === 15 && !state.spiritFires.includes('lotus');
    const cleaver = wave === 5 && (!state.ownedRelics.includes('relic_iron_cleaver') ||
      state.phantomRelicIds.includes('relic_iron_cleaver'))
      ? collectRelics(state, ['relic_iron_cleaver']) : null;
    const verified = verifyWeaponClue(state, 'combat');
    const market = wave >= 10 ? verifyDaoClue({ ...state, ...verified }, 'market_tycoon', 'combat') : {};
    const newSets = getTowerSegment(wave + 1).minWave === wave + 1
      ? activeGearSets(state).filter(({ four }) => four).map(({ id }) => id) : [];
    if (!patch && !firstBossDefeat && !core && !rekindleLotus && !cleaver && !verified.daoClues && !market.daoClues && !newSets.length) return;
    set({
      ...patch, ...verified, ...market,
      ...(newSets.length ? { daoEvidence: { ...state.daoEvidence, bossSets: [...new Set([...(state.daoEvidence.bossSets ?? []), ...newSets])] } } : {}),
      ...cleaver,
      ...(cleaver ? { logs: [makeLog('loot', '锁妖塔第 5 层 · 斩获【玄铁重刀】！'), ...(patch?.logs ?? state.logs)].slice(0, 40) } : {}),
      ...(rekindleLotus ? collectSpiritFire(state, 'lotus') : {}),
      ...(core ? { ownedStarCores: grantStarCore(state, core) } : {}),
      ...(firstBossDefeat ? { towerTokenWave: wave, immortalSeekTokens: state.immortalSeekTokens + calamityTokenReward(marketTokenMultiplier(state), state.calamityLevel) } : {}),
    });
    get().saveNow();
  },

  claimLegacyTowerTreasures: () => {
    const state = get();
    const patch = towerRewardUpdate(state, state.towerPeakWave);
    if (!patch) return;
    set(patch);
    get().saveNow();
  },

  chooseTowerStart: (wave) => {
    const state = get();
    if (wave === state.towerStartWave || (wave !== null && !checkpointUnlocked(wave, state.bestTowerWave))) return;
    set({ towerStartWave: wave });
    get().saveNow();
  },

  rememberSceneIntro: (scene) => {
    const state = get();
    if (scene !== state.activeTab || state.sceneIntrosSeen.includes(scene)) return;
    set({ sceneIntrosSeen: [...state.sceneIntrosSeen, scene] });
    get().saveNow();
  },

  spendEncounterStones: (cost) => {
    const state = get();
    if (state.spiritStones < cost) return false;
    set({ spiritStones: state.spiritStones - cost });
    return true;
  },

  imprintBestWave: () => {
    set((s) => {
      if (s.bestTowerWave <= s.imprintedSweepWave) return s;
      inkSynth.playChime(5);
      return {
        imprintedSweepWave: s.bestTowerWave,
        logs: [
          makeLog('info', `成功拓印锁妖塔第 ${s.bestTowerWave} 层战绩，今后离线扫荡将按此效率爆宝！`),
          ...s.logs,
        ].slice(0, 40),
      };
    });
    get().saveNow();
  },

  resumeFromBackground: (hiddenSince) => {
    const state = get();
    set(resumeCultivation({ ...state, lastSavedAt: hiddenSince }, Date.now(), state.pendingOfflineSummary, isBattleActive()));
    get().saveNow();
  },

  dismissOfflineSummary: () => set({ pendingOfflineSummary: null }),

  useTimeDewWarp: () => {
    set((s) => {
      if (s.timeDew < 1 || s.timeWarpRemainingSec > MAX_WARP_SECONDS - 60) return s;
      inkSynth.playChime(4);
      return {
        timeDew: s.timeDew - 1,
        timeWarpRemainingSec: s.timeWarpRemainingSec + 60,
        logs: [makeLog('info', '引动 1 滴【岁月凝露】，洞府与丹炉进入 5× 流速 60 秒！'), ...s.logs].slice(0, 40),
      };
    });
  },

  simulateOfflineHours: (hours) => {
    set((s) => {
      const { nextState, summary } = calculateOfflineProgress(s, hours * 3600, undefined, isBattleActive());
      inkSynth.playBreakthrough();
      return {
        ...nextState,
        pendingOfflineSummary: summary,
      };
    });
    get().saveNow();
  },

  buyDaoUpgrade: (upgradeId) => {
    set((s) => {
      if (!Object.hasOwn(DAO_UPGRADE_MAP, upgradeId)) return s;
      const cfg = DAO_UPGRADE_MAP[upgradeId];
      const lv = s.daoUpgrades[upgradeId] ?? 0;
      if (lv >= cfg.maxLevel) return s;
      const cost = daoUpgradeCost(cfg, lv);
      if (s.daoFruits < cost) return s;
      inkSynth.playChime(5);
      return {
        daoFruits: s.daoFruits - cost,
        daoUpgrades: { ...s.daoUpgrades, [upgradeId]: lv + 1 },
      };
    });
    get().saveNow();
  },

  toggleInheritedRelic: (id) => {
    const state = get();
    if (!canInheritRelic(state, id)) return;
    const selected = toggleBagSelection(state.inheritedRelicIds, state.ownedRelics, id, reincarnationBagLimits(state).relics);
    if (!selected) return;
    set({ inheritedRelicIds: selected });
    get().saveNow();
  },

  toggleInheritedStarCore: (id) => {
    const state = get();
    const selected = toggleBagSelection(state.inheritedStarCores, state.ownedStarCores, id, reincarnationBagLimits(state).cores);
    if (!selected) return;
    set({ inheritedStarCores: selected });
    get().saveNow();
  },

  toggleInheritedCurio: (id) => {
    const state = get();
    const selected = toggleBagSelection(state.inheritedCurios, state.ownedCurios, id, reincarnationBagLimits(state).curios);
    if (!selected) return;
    set({ inheritedCurios: selected });
    get().saveNow();
  },

  chooseInheritedSpiritFire: (id) => {
    const state = get();
    if (id && !state.spiritFires.includes(id)) return;
    set({ inheritedSpiritFire: id });
    get().saveNow();
  },

  performReincarnation: (trialId = null, calamityLevel = 0) => {
    const state = get();
    if (isBattleActive() || !canReincarnate(state) || !canSelectCalamity(state, calamityLevel) || (trialId && !Object.hasOwn(PRACTICE_TRIAL_MAP, trialId))) return false;
    const next = resetMortalLife(state, createInitialState(Date.now(), Math.random), trialId, calamityLevel, state.nextLifeDoctrine, state.nextProofId);
    inkSynth.playBreakthrough();
    set({ ...next, nextLifeDoctrine: 'free', nextProofId: null, saveEpoch: state.saveEpoch + 1, logs: [makeLog('prestige',
      `兵解重修，得 ${next.daoFruits - state.daoFruits} 枚历世道果。请选择本世先天命格。`)] });
    get().saveNow();
    return true;
  },

  chooseDestiny: (destinyId) => {
    if (!get().pendingDestinyChoices.includes(destinyId)) return;
    set((s) => ({
      activeDestinyId: destinyId,
      pendingDestinyChoices: [],
      activeTab: 'meridian',
      logs: [makeLog('prestige', '先天命格已定，携前世图鉴与护道法宝重踏仙途！'), ...s.logs].slice(0, 40),
    }));
    get().saveNow();
  },

  rerollDestinyChoices: () => {
    const next = rerollDestinyChoices(get());
    if (!next) return false;
    set(next);
    get().saveNow();
    return true;
  },

  designateDestiny: (id) => {
    const state = get();
    const next = designateDestiny(state, id);
    if (!next) return false;
    set({ ...next, activeTab: 'meridian',
      logs: [makeLog('prestige', `以历世道果钦定命格【${DESTINY_MAP[id].name}】。`), ...state.logs].slice(0, 40) });
    get().saveNow();
    return true;
  },

  assignCloneJob: (slot, job) => {
    const state = get();
    const clones = assignClone(state, slot, job);
    if (!clones) return;
    set({ clones, ...(job !== 'idle' ? { mainQuest: rememberQuest(state.mainQuest, 'dispatch_clone') } : {}) });
    get().saveNow();
  },

  settleJourney: (serial, decision) => {
    const state = get();
    const result = resolveJourney(state, serial, decision);
    if (!result) return;
    const chosen = 'choice' in decision;
    const market = chosen ? verifyDaoClue(state, 'market_tycoon', 'clones') : {};
    const rumor = state.daoClues.find(({ dao }) => dao === 'sect_court');
    const trace = chosen && rumor && serial > (rumor.afterTrip ?? 0)
      ? verifyDaoClue({ ...state, ...market }, 'sect_court', 'clones') : {};
    set({ ...result.nextState, ...market, ...trace,
      ...(chosen ? { daoEvidence: { ...state.daoEvidence, journeyChoice: true } } : {}), mainQuest: rememberQuest(state.mainQuest, 'journey_letter'), logs: [makeLog('loot', result.text), ...state.logs].slice(0, 40) });
    inkSynth.playChime(4);
    get().saveNow();
  },

  forgeAncientRelic: () => {
    const state = get();
    const forged = forgeFragmentRelic(state);
    if (!forged) return;
    set({ ...forged, logs: [makeLog('loot', '合成古宝【巡天道印】。'), ...state.logs].slice(0, 40) });
    get().saveNow();
  },

  establishSect: (name) => {
    const state = get();
    const updates = foundSect(state, name);
    if (!updates) return;
    set({ ...updates, logs: [makeLog('breakthrough', `开山立宗，【${updates.sect.name}】告成。`), ...state.logs].slice(0, 40) });
    inkSynth.playBreakthrough();
    get().saveNow();
  },

  recruitSectDisciple: () => {
    const state = get();
    const entry = recruitDisciple(state);
    if (!entry) return;
    set({ ...entry.nextState, logs: [makeLog('info', `【${entry.disciple.name}】拜入宗门。`), ...state.logs].slice(0, 40) });
    get().saveNow();
  },

  assignDiscipleJob: (id, job) => {
    const sect = assignDisciple(get(), id, job);
    if (!sect) return;
    set({ sect });
    get().saveNow();
  },

  infuseSectDisciple: (id) => {
    const updates = infuseDisciple(get(), id);
    if (!updates) return;
    set(updates);
    inkSynth.playChime(5);
    get().saveNow();
  },

  dispatchVeinExpedition: (veinId, discipleId) => {
    const sect = startExpedition(get(), veinId, discipleId);
    if (!sect) return;
    set({ sect });
    get().saveNow();
  },

  manifestSectAvatar: () => {
    const state = get();
    const updates = manifestAtVein(state, computeDerivedStats(state));
    if (!updates) return;
    set({ ...updates, logs: [makeLog('loot', `法相降临，夺得【${VEIN_MAP[state.sect.expedition!.veinId].name}】。`), ...state.logs].slice(0, 40) });
    inkSynth.playBreakthrough();
    get().saveNow();
  },

  withdrawSectExpedition: () => {
    const state = get();
    if (!state.sect.expedition) return;
    set({ sect: { ...state.sect, expedition: null } });
    get().saveNow();
  },

  beginRefinement: (relicId, tierId, payment) => {
    const updates = startRefining(get(), relicId, tierId, payment);
    if (!updates) return;
    set(updates);
    inkSynth.playChime(1);
    get().saveNow();
  },

  defendRefinement: (guard) => {
    const updates = guardRefining(get(), guard);
    if (!updates) return;
    set(updates);
    inkSynth.playChime(3);
    get().saveNow();
  },

  dismissRefinementResult: () => set({ refiningResult: null }),

  chooseEpochInheritance: (choice) => {
    const state = get();
    if (state.ascensionTrial || (state.realmIndex < MAHAYANA_REALM_INDEX && !state.ascensionCount) ||
      (choice && !validEpochInheritance(state, choice))) return;
    set({ epochInheritance: choice });
    get().saveNow();
  },

  beginAscension: () => {
    const state = get();
    const trial = startAscension(state);
    if (!trial) return false;
    set({ ascensionTrial: trial });
    inkSynth.playChime(1);
    get().saveNow();
    return true;
  },

  defendAscension: (guard) => {
    const defense = guardAscension(get(), guard);
    if (!defense) return;
    set(defense);
    inkSynth.playChime(3);
    get().saveNow();
  },

  dismissAscensionResult: () => set({ ascensionResult: null, realmCelebration: null }),

  beginMortalEpoch: (trialId = null, calamityLevel = 0) => {
    const state = get();
    if (isBattleActive()) return false;
    const next = returnToMortalRealm(state, createInitialState(Date.now(), Math.random), trialId, calamityLevel, state.nextLifeDoctrine, state.nextProofId);
    if (!next) return false;
    set({ ...next, nextLifeDoctrine: 'free', nextProofId: null, saveEpoch: state.saveEpoch + 1, logs: [makeLog('prestige',
      `重入凡尘，得 ${next.daoFruits - state.daoFruits} 枚历世道果。请选择本世先天命格。`)] });
    get().saveNow();
    return true;
  },

  learnImmortalTalent: (id) => {
    const state = get();
    const upgrades = buyImmortalTalent(state, id);
    if (!upgrades) return false;
    set({ ...upgrades, logs: [makeLog('prestige', `铭入上界天赋【${IMMORTAL_TALENT_MAP[id].name}】。`), ...state.logs].slice(0, 40) });
    inkSynth.playChime(5);
    get().saveNow();
    return true;
  },

  saveNow: () => {
    const current = get();
    const collection = reconcileCurios(current);
    if (collection.discoveredCodex !== current.discoveredCodex || collection.ownedCurios !== current.ownedCurios) set(collection);
    const state = get();
    if (typeof window === 'undefined' || state.saveStatus === 'invalid') return;
    try {
      const now = Date.now();
      localStorage.setItem(SAVE_KEY, serializeSave(state, now));
      set({ lastSavedAt: now, saveStatus: 'ready' });
    } catch {
      if (state.saveStatus !== 'unavailable') set({ saveStatus: 'unavailable' });
    }
  },

  exportSaveBase64: () => encodeSave(serializeSave(get())),

  importSaveBase64: (code) => {
    const validated = decodeSave(code);
    if (!validated) return false;
    const next = resumeCultivation(validated);
    try {
      localStorage.setItem(SAVE_KEY, serializeSave(next, next.lastSavedAt));
    } catch {
      set({ saveStatus: 'unavailable' });
      return false;
    }
    inkSynth.enabled = next.soundEnabled;
    set({ ...next, nextLifeDoctrine: 'free', nextProofId: null, trackedGearSetId: null, saveEpoch: get().saveEpoch + 1, saveStatus: 'ready' });
    return true;
  },

  hardReset: () => {
    const initial = createInitialState();
    inkSynth.enabled = initial.soundEnabled;
    set({ ...initial, nextLifeDoctrine: 'free', nextProofId: null, trackedGearSetId: null, saveStatus: 'ready', saveEpoch: get().saveEpoch + 1 });
    get().saveNow();
  },
}));
