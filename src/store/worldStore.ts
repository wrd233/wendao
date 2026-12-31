import { applyHerbImmediateUsePatch } from '../engine/herbImmediateUse';
import {
  REINCARNATION_ARTIFACT_MAP,
  WORLD_BOSS_MAP,
  WORLD_BOSS_SWEEP_RATIO,
  type DailyBeatId,
  type ReincarnationArtifactId,
  type StarterGuardianChoiceId,
  type WorldBossBattleOutcome,
  type WorldBossId,
} from '../data/playerLoopContract';
import { STAR_GUARDIAN_MAP } from '../data/starGuardians';
import {
  buyWorldBossShopItemPatch,
  markDailyBeatPatch,
  readWorldBossState,
  settleWorldBossBattlePatch,
  sweepWorldBossPatch,
  syncWorldBossTicketsPatch,
  WORLD_BOSS_SHOP_ITEMS,
} from '../engine/worldBossMetaEngine';
import {
  pickReincarnationArtifactPatch,
  upgradeReincarnationArtifactPatch,
} from '../engine/reincarnationArtifactEngine';
import { DAO_PRACTICE_XP_EVENTS, grantDaoPracticeExpPatch, grantFirstProof } from '../engine/daoMasteryEngine';
import { grandLifeDefaults } from '../engine/grandMigration';
import {
  calmHeartDemonPatch,
  igniteHeartDemonPatch,
  openGrandLootBoxPatch,
  recordExternalDemonSourcePatch,
} from '../engine/heartDemonEngine';
import { regularIdleChest } from '../engine/idleChestEngine';
import type { GrandLootBox } from '../data/grandTowerContract';
import { gateLoot, towerHerbDropUnlocked } from '../engine/resourceDisclosure';
import { equipmentDisclosure } from '../engine/equipmentDisclosure';
import { K_bestTowerWave, K_lastSavedAt, K_saveEpoch, K_spiritStones } from '../engine/natalCraft/sharedKeys';
import { afterDissolution, clearPlannedGift, markSignatures, towerFinds } from '../engine/chronicle/livesCarry';
import { readGameBackup } from '../engine/historicalSave';
import { combatWitnesses27, towerActions, type TowerActions } from './towerActions';
import { closedDaoTrial, settleClosedDaoTrial, swordTombBoonChoices, type ClosedDaoTrial } from '../engine/daoExamEngine';
import { bindSwordSpirit, swordCombat, toggleGrimoire } from '../engine/swordDaoEngine';
import { SWORD_GRIMOIRE, SWORD_SPIRITS, type SwordGrimoireId, type SwordSpiritId } from '../data/swordDao';
import type { GauntletBoonId } from '../data/arena';
import { bossInsightBonuses, buyBossInsight, buySinkLevels, canSetRetreatIntent, combinePills, refinePills, tributePills, type LevelSink } from '../engine/sinkEngine';
import { meetsPathRequirements } from '../engine/attentionEngine';
import { noteChestRedemption } from '../engine/returnLedger/boundary';
import { exchangeTravelMemoirs } from '../engine/cloneEngine';

import { type CaveDaoSyncPayload, type ChestFocus, type MarketDaoSyncPayload, type RetreatIntentId } from '../types/game';
import { availableDaoProofs, carriesUnusedProof, unlockCarriedProof } from '../engine/daoInheritanceEngine';
import { advanceDaoTier, daoTier, recordDaoActivity, verifyDaoClue, verifyWeaponClue, witnessedDaoClue, fallingStarClue, type DaoCombatMoment } from '../engine/daoLadderEngine';
import { DAO_IDS, DAO_LADDER } from '../data/daoLadder';
import type { GearSetId } from '../data/gearSets';
import type { TowerEventReward } from '../data/towerEvents';
import { syncAttachedDaoToPrimarySeat, toggleActiveSingularity } from '../engine/singularityEngine';
import { marketTokenMultiplier, singularityActive } from '../data/singularities';
import { canInscribe, finishKiln, manualKiln, stopWarm, takeOverWarmBatch, manualAlchemyProof, mutationTrialBatch, stabilizeFirstFire, successfulBrews } from '../engine/alchemyEngine';
import { alchemyExperimentsUnlocked, alchemyFireUnlocked, caveWondersUnlocked, gearReforgeUnlocked } from '../engine/progressionUnlocks';
import { KARMA_REALM_MAP, type KarmaRealmId } from '../data/karmaRealms';
import { ARENA_GAUNTLET, ARENA_UNLOCK_REALM, arenaGauntletOpponents, type ArenaPactId, type MasterId } from '../data/arena';
import {
  activeArenaPacts, arenaMasterUnlocked, battlePower, duelPlayerStats, duelPrimaryStyle,
  gauntletReward, recordMasterVictory,
} from '../engine/arenaRules';
import type { ArenaGauntlet, GauntletMode } from '../engine/arenaEngine';
import type { StoryChapterId, HeartChoice } from '../data/mainQuest';
import type { StoryActKind } from '../data/storyScript';
import type { SageEchoId } from '../data/sageEchoes';
import {
  chooseSageEchoPatch,
  markMilestoneBeatSeenPatch,
  markStoryActSeenPatch,
  resolveStoryDuelOpponent,
  setSkipStoryBeatsPatch,
  type MilestoneBeatId,
} from '../engine/storyJournalEngine';
import type { SideQuestId } from '../data/sideQuests';
import { getTowerSegment, specialTowerFloor } from '../data/roguelike';
import type { GreaterMeridianRoute } from '../data/meridians';
import { CURIO_MAP, type CurioId, type SynthesisRecipeId } from '../data/curios';
import { claimCodexMilestone, displayCurio, grantCurio, reconcileCurios, synthesizeRecipe } from '../engine/curioEngine';
import type { EquipmentSlot } from '../data/gearSets';
import { activeGearSets, equipRelicSlot, equipmentPatch, gearSlots } from '../engine/gearSetEngine';
import type { ConstellationId } from '../data/constellations';
import { TOWER_STAR_CORES, type StarCoreId } from '../data/starCores';
import { grantStarCore, lightConstellation, setConstellationActive, socketStarCore } from '../engine/constellationEngine';
import {
  ELITE_GUARDIAN_IDS,
  type GuardianId,
  type GuardianPoolId,
  type GuardianRegularFaction,
  type StarReflectionId,
  type StarTacticMode,
} from '../data/starGuardians';
import type { StarCallOutcome } from '../engine/starGuardians/types';
import {
  applyGuardianPreset as applyGuardianPresetEngine,
  claimFirstStarCallGiftPatch as claimFirstStarCallGiftEngine,
  claimStarterGuardianPatch as claimStarterGuardianEngine,
  claimStarterStarGift as claimStarterStarGiftEngine,
  completeStarChessStage as completeStarChessStageEngine,
  craftGuardianAperture as craftGuardianApertureEngine,
  engraveGuardian as engraveGuardianEngine,
  exchangeGuardianWithShards as exchangeGuardianWithShardsEngine,
  grantGuardianCopy as grantGuardianCopyEngine,
  hireMerchantGuest as hireMerchantGuestEngine,
  observeStarTide as observeStarTideEngine,
  performStarCall as performStarCallEngine,
  promoteGuardianRank as promoteGuardianRankEngine,
  readStarGuardians as readStarGuardiansEngine,
  realmBreakGuardianTokens,
  resetGuardianEngrave as resetGuardianEngraveEngine,
  saveGuardianPreset as saveGuardianPresetEngine,
  setActiveGuardians as setActiveGuardiansEngine,
  setApertureWishlist as setApertureWishlistEngine,
  setFactionPoolConfig as setFactionPoolConfigEngine,
  setFirstBond,
  setGuardianWishlist as setGuardianWishlistEngine,
  setStarTactic as setStarTacticEngine,
  setVenerableTarget as setVenerableTargetEngine,
  toggleStarReflection as toggleStarReflectionEngine,
  unlockedGuardianSlots as unlockedGuardianSlotsEngine,
  upgradeGuardianGu as upgradeGuardianGuEngine,
} from '../engine/starGuardians/engine';
import { type CombatFormId } from '../engine/combat/combatForm';
import { followImprint, followManualTowerClear, retryTowerPush, towerPowerBlock, towerRewardUpdate } from '../engine/towerAutoEngine';
import { isBattleActive, isTowerPaused } from '../engine/combat/battleActivity';
import { rescueChallenger, rescueSite, settleRescue } from '../engine/rescueEngine';
import { type BattleMedicine, type SpiritFireId } from '../data/alchemyDepth';
import { equipBattlePill, prepareBattleMedicine } from '../engine/battleMedicine';
import {
  chooseRelicReforge, deduceTechniqueMastery, dissolveIdleMinorRelics, dissolveIdleRelic, grantCombatTechniqueMastery,
  selectTechniqueBranch, setMainTechnique, setNatalWeapon, startRelicReforge, toggleLockAffix, upgradeNatalWeapon,
} from '../engine/gearDepthEngine';
import { collectTechniques } from '../engine/equipmentCollection';
import { awardOrigin23, collectWithOrigin } from '../engine/battleRewards/origin23';
import { excludedTowerRelics, recoverMissedFourth, targetTowerGathering, towerFrontierLoot, towerRelicFloor, towerRoll } from '../engine/battleRewards/tower';
import { heartDemonChallenger, immortalRankChallenger, immortalRankName, isGreaterPass, rankGateWave, subStageCost } from '../data/heartDemon';
import type { DuelEngine, DuelOptions } from '../engine/combat/DuelEngine';
import { TALENT_MAP, TALENT_BRANCHES, WISH_CHANGE_SPIRIT } from '../data/talents';
import { SCHOOLS, type SchoolId } from '../data/schools';
import { claimSchoolTrial, joinSchool, nextSchoolDuel, promoteSchoolRank } from '../engine/schoolEngine';
import { applyTalentPreset, renameTalentPreset, saveTalentPreset, validTalentConnections, goldenPill, convertDeductionToTalentPoint, realmTalentMilestones, respecTalents, talentPointGrant, towerTalentMilestones, unlockTalent } from '../engine/talentEngine';
import { queueCuratedPick, resolveCuratedPick } from '../engine/curatedPickEngine';
import { create } from 'zustand';
import { inkSynth } from '../audio/inkSynth';
import { ABYSS_CODEX_MILESTONES, ABYSS_START } from '../data/abyss';
import { ASCENSION_RITE, IMMORTAL_TALENT_MAP } from '../data/ascension';
import { canBuildCaveBuilding, CAVE_BUILDING_MAP, MAX_BUILDING_LEVEL, POCKET_CORE_BUILDING } from '../data/buildings';
import { CODEX_MAP } from '../data/codex';
import { TOWER_CODEX_MILESTONES } from '../data/roguelike';
import { daoUpgradeCost, DAO_UPGRADE_MAP, destinyBonuses, DESTINY_MAP, hasDestinyFlag } from '../data/destinies';
import { TOWER_BOSS_INTERVAL } from '../data/gacha';
import { HERB_MAP } from '../data/herbs';
import { LAW_MAP, lawCodexId } from '../data/laws';
import type { RewardPreview, RewardRequest } from '../engine/chapterRewards';
import { questRewardLabel, type MainQuestId, type MainQuestStep } from '../data/mainQuest';
import { meridianUnlockStatus, setGreaterMeridianRoute, overclockMeridian, recordMeridianUse } from '../engine/meridianEngine';
import { PILL_MAP } from '../data/pills';
import { PRACTICE_TRIAL_MAP } from '../data/trials';
import { getRealmByIndex, GOLDEN_CORE_REALM_INDEX, IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX } from '../data/realms';
import { INSCRIPTION_MAP } from '../data/refining';
import { SECT_STRATAGEMS, SECT_TACTICS, VEIN_MAP, type SectStratagem } from '../data/sect';
import { RELICS, RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import { evaluatePillConsume, furnaceDanger, SUPPRESSION_THRESHOLD, fireSpiritRefund, alchemyPrivileges, canSuppress, collectSpiritFire, settleAlchemyResult, storeBrew, isKnownRecipe, startAlchemyBatch, startExperiment,
  purifyAlchemyResult, suppressedAlchemyResult, suppressionCost } from '../engine/alchemyEngine';
import { buildCaveCell, captureCaveBlueprint, restoreCaveBlueprint } from '../engine/caveBlueprint';
import { advanceAscension, buyImmortalTalent, completeAscension, guardAscension, recordAbyssProgress, returnToMortalRealm,
  rollUpperRelic, startAscension, validEpochInheritance } from '../engine/ascensionEngine';
import { addSchoolBazaarSlot, buyBazaarSlot, createBazaarState, rerollBazaar, syncTycoonOddity, toggleLockBazaarSlot } from '../engine/bazaarEngine';
import { createVaultPayments28 } from './natalCraft/vault28';
import { setTreasureUp } from '../engine/gachaEngine';
import { tendCave, type CaveCareAction, infusionCost, canPlantHerb, herbSeedPrice } from '../engine/farmEngine';
import { planCaveTemplate, type CaveTemplateId } from '../engine/caveAdvisor';
import { caveOccupants, cavePositionKey, expandCave, moveCaveFootprint, withPlacement } from '../engine/caveFootprint';
import { caveBuildPayment, caveDemolitionRefund, caveUpgradeCost, createStarterCaveGrid, evaluateGameCave, recordCaveClue, recordCaveProof } from '../engine/caveGrid';
import { creditDaoEssence, learnLaw, pocketEssence, toggleLaw } from '../engine/lawEngine';
import { assignClone, forgeFragmentRelic, resolveJourney } from '../engine/cloneEngine';
import type { CloneJob, DiscipleJob, DiscipleTier, EpochInheritance, JourneyDecision, SectRoot, SectSupply, SectTactic, SectTournament } from '../types/longLife';
import { calamityTokenReward, canSelectCalamity, clearedCalamityLevel, karmaBattleProfile, karmaRealmStatus, recordKarmaVictory } from '../engine/karmaEngine';
import { computeDerivedStats } from '../engine/modifierEngine';
import { createInitialState, manualGarden, encodeSave, makeLog, resumeCultivation, serializeSave } from '../engine/saveEngine';
import { checkpointUnlocked, towerWorldLimit } from '../engine/combat/runRules';
import { towerMilestoneAt } from '../engine/towerProgress';
import { canLearnTechnique, breakthroughReserve, DEW_SECONDS, MAX_WARP_SECONDS, meditationSeconds, myriadDeduce, settleCultivation, temperBody, type InvestmentFraction } from '../engine/progressionEngine';
import { placePocketCore, sealPocketCosmos, stowPocketCore } from '../engine/pocketCosmosEngine';
import { STORY_ELITE_HP, chooseStoryPath, claimSideQuestStage, recordStoryVictory, storyChapterView, fixedRewardReady, fixedRewardPatch, rememberCaveGeneration, rememberPillBrewed, rememberQuest, rememberTechnique, nascentCloneProgress } from '../engine/questEngine';
import { advanceIdleProduction, calculateOfflineProgress, offlineEfficiencyCap, redeemLongevityChests } from '../engine/offlineEngine';
import {
  appointChiefDisciple, applyDiscipleTraitReroll, autoAssignOuterDisciples, dismissDisciple,
  generateRecruitPool, sectInvasionOpponent, recordSectDefense, assignDisciple,
  foundSect, infuseDisciple, manifestAtVein, recruitDisciple, recruitFromPool, refreshRecruitPool,
  setDiscipleTier, startExpedition,
} from '../engine/sectEngine';
import { rtsMapName } from '../data/sectRts';
import { settleSectRts, type SectRtsLaunchConfig, type SectRtsRewards } from '../engine/sectRtsBridge';
import type { SectRtsOutcome } from '../engine/sectRtsEngine';
import { claimSectLegacy, isSectRelicGifted, sectLegacyElderChoices } from '../engine/sectLegacyEngine';
import { canInscribeSectStele, inscribeSectStele, sectGiftCandidates, sectSupplyChoices, sectSupplyUses, sectTeachingUnlocked,
  spendSectSupplies, teachableSectArts } from '../engine/sectTeachingEngine';
import { canStartSectTournament, createSectTournament, finishMeet, prepareSectBout, sectEntrants, settleSectExchange } from '../engine/sectTournamentEngine';
import { advancePaidRefining } from '../engine/returnLedger/strike';
import { guardRefining, startRefining, swordThunderExamOffer } from '../engine/refiningEngine';
import type { RefiningPayment } from '../engine/refiningEngine';
import { activePracticeTrial, completePracticeTrial, techniqueSlots } from '../engine/trialEngine';
import { canInheritRelic, canReincarnate, canReturnToMortalRealm, designateDestiny, reincarnationBagLimits, rerollDestinyChoices,
  resetMortalLife } from '../engine/prestigeEngine';
import {
  advanceGrandTribulationPatch,
  advanceTribulation,
  beginGrandBreakthroughPatch,
  completeGrandAscension,
  gradeGoldenCore,
  spiritGuardCost,
  startTribulation,
  lightningGuard,
} from '../engine/tribulationEngine';
import type { CombatLoot } from '../types/combat';
import type { BazaarPayment, DrawResultItem, TreasureCurrency, TreasureKind } from '../types/market';
import type { ArchetypeTag, FireMode, GameState, GearFocusPath, LifeDoctrine, LongevityChestRewards, RecipeSignature, SceneIntroId, SingularityId, SystemId, TechniqueBranchChoice } from '../types/game';
import { formatDuration, formatNumber } from '../utils/format';

type SectLessonChoice =
  | { kind: 'art' | 'stele' | 'relic'; id: string | null }
  | { kind: 'supply'; supply: SectSupply | null };

const sectRtsTransactions = new WeakMap<SectRtsLaunchConfig, number>();

import { resumeSnapshot, saveSession, type SaveStatus } from './saveSession';
import type { TutorialId } from '../data/strongTutorials';
import { runPracticeEncounter, type PracticeOptions, type PracticeOverrides } from '../engine/towerInk/practiceArena';
import { previewDelegation, confirmDelegationPatch, type DelegationQuote, type DelegationRequest } from '../engine/progressionEconomy/delegation';
import { closeInvitation, emptyInvitations, sampleInvitations, type ActivitySample } from '../engine/progressionEconomy/invitationClock';
export { buildHomecomingSingleAction } from '../engine/progressionEconomy/homecoming';
import { initializeTutorials, markTutorialBeat, starterGrant, nextInvitation } from '../engine/tutorialDirector';
import { claimCofferStarterPatch } from '../engine/cofferEvolutionEngine';
import { resonancePatch } from '../engine/resonanceEngine';
import { frontierRushPatch } from '../engine/frontierRushEngine';

type PracticeMeta = Required<Pick<PracticeOptions, 'sourceSHA' | 'srcTree' | 'attemptID'>>
export function previewPractice(floor: number, overrides: PracticeOverrides, options: PracticeOptions & PracticeMeta) {
  const s = useWorldStore.getState()
  if (s.saveStatus !== 'ready' || s.grandTowerScale !== 600) return null
  return runPracticeEncounter(s, overrides, floor, {...options,saveEpoch:String(s.saveEpoch)})
}

type InvitationTicket = NonNullable<ReturnType<typeof nextInvitation>> & {epoch:number; life:number}
const foreground = () => typeof document === 'undefined' || (!document.hidden && document.hasFocus())
// The lock serializes competing tabs. keepMoment still checks the entire
// original save and publishes only after storage accepts the write.
async function exclusivePublication(publish: () => boolean) {
  if (typeof window === 'undefined') return publish()
  if (!navigator.locks) return false
  try {
    return await navigator.locks.request('wendao:world-approval',{ifAvailable:true},lock => !!lock && publish())
  } catch { return false }
}
function newLifeCare(state: GameState, next:GameState) {
  if (state.grandTowerScale !== 600) return {}
  return {invitations:state.invitations && {...state.invitations,visible:undefined,candidate:undefined},
    delegationReceipt:undefined, caveCare:next.caveCare ?? manualGarden(),
    alchemy:manualKiln({...next.alchemy, mastered:state.alchemy.mastered, gentleProof:state.alchemy.gentleProof})}
}

interface GameSession {
  lastHarvest: string;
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
    logs: worldLog('prestige', `完成天道试炼【${completion.trial.name}】。永久获得${completion.trial.rewardText}。`, next),
  };
}

function finishBreakthrough(state: GameState, insight: number, lateGuards = 0, hp = 0): Partial<GameState> {
  const current = getRealmByIndex(state.realmIndex);
  const next = getRealmByIndex(state.realmIndex + 1);
  const grade = next.id === 'golden_core_1'
    ? gradeGoldenCore(state, evaluateGameCave(state).hasFiveElementCycle, insight, lateGuards, hp)
    : state.goldenCoreGrade;
  const foundationGain = next.tribulation ? 1 + Math.min(6, Math.floor(insight / 3)) : 0;
  const breakTokens = gateLoot({ ...state, realmIndex: next.index }, {
    token: realmBreakGuardianTokens(state.realmIndex, next.index),
  });
  const coreMessage = next.id === 'golden_core_1' ? ` 凝成【${grade}品金丹】！` : '';
  const patch = withPracticeTrial(state, {
    realmIndex: next.index,
    ...(breakTokens.token ? { immortalSeekTokens: state.immortalSeekTokens + breakTokens.token } : {}),
    ...(next.index === 6 ? { maxCalamityCleared: clearedCalamityLevel(state) } : {}),
    realmSubStage: isGreaterPass(state.realmIndex) ? 0 : state.realmSubStage,
    ...talentPointGrant(state, realmTalentMilestones(next.index) - realmTalentMilestones(state.realmIndex)),
    goldenCoreGrade: grade,
    ...breakthroughReserve(state),
    spiritStones: state[K_spiritStones] + breakTokens.stones - (current.breakthroughReq[K_spiritStones] ?? 0),
    unlockedSystems: Array.from(new Set([...state.unlockedSystems, ...next.unlocksSystems])),
    ...(!state.unlockedSystems.includes('market') && next.unlocksSystems.includes('market') && { bazaar: createBazaarState(Math.random, next.index) }),
    ...(!state.unlockedSystems.includes('alchemy') && next.unlocksSystems.includes('alchemy') && {
      alchemy: { ...state.alchemy, autoCraft: true },
    }),
    tribulationFoundation: state.tribulationFoundation + foundationGain,
    tribulation: null,
    tribulationResult: next.tribulation && !isGreaterPass(state.realmIndex) ? { targetRealmIndex: next.index, success: true, foundationGain } : null,
    logs: worldLog('breakthrough', `晋升【${next.name}】！${coreMessage}`, state),
  });
  if (next.index === 2 && !state.unlockedSystems.includes('cave')) {
    patch.herbs = { ...state.herbs, green_spirit_grass: (state.herbs.green_spirit_grass ?? 0) + 4 };
    patch.discoveredCodex = [...new Set([...state.discoveredCodex, HERB_MAP.green_spirit_grass.codexId])];
    if (state.caveGrid.every((row) => row.every((cell) => !cell.buildingId))) {
      const caveGrid = createStarterCaveGrid(state.caveGrid.length, Date.now());
      const opened = { ...state, ...patch };
      Object.assign(patch, { caveGrid, ...recordCaveProof(opened, caveGrid), mainQuest: rememberCaveGeneration(opened, caveGrid) });
    }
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
    state.ascensionMirrorCleared || !meetsPathRequirements(state)) return null;
  return heartDemonChallenger(state.realmIndex, duelPrimaryStyle(state));
}

function combatProgress(state: GameState, waveReached: number, loot: CombatLoot, manual: boolean): Partial<GameState> {
  return applyCombatProgress(state, waveReached, loot, manual, true);
}

function applyCombatProgress(state: GameState, waveReached: number, loot: CombatLoot, manual: boolean, ticket: boolean): Partial<GameState> {
  const herbs = { ...state.herbs };
  const discovered = new Set(state.discoveredCodex);
  const allowHerbs = towerHerbDropUnlocked(state, waveReached);
  for (const id of loot.newCodexIds) {
    if (CODEX_MAP[id] && (allowHerbs || !id.startsWith('codex_herb_'))) discovered.add(id);
  }
  let blockedHerbs = 0;
  for (const [id, count] of Object.entries(ticket && waveReached === state[K_bestTowerWave] + 1
    ? targetTowerGathering(waveReached, loot.herbs, loot[K_spiritStones] > 0 ? state.herbs : undefined, state) : loot.herbs)) {
    const herb = HERB_MAP[id];
    if (!herb || (herb.upperRealm && !state.ascensionCount)) continue;
    if (!allowHerbs) { blockedHerbs += count; continue; }
    herbs[id] = (herbs[id] ?? 0) + count;
    discovered.add(herb.codexId);
  }
  const owned = excludedTowerRelics(state);
  const settlement = ticket ? towerFrontierLoot(state, waveReached, owned) : { items: [], essence: 0 };
  const relicDrops = settlement.items;
  const logs = [...state.logs];
  for (const id of relicDrops) {
    owned.add(id);
    logs.unshift(makeLog('loot', `锁妖塔第 ${waveReached} 层 · 斩获【${RELIC_MAP[id].name}】！`));
  }
  for (const milestone of TOWER_CODEX_MILESTONES) if (waveReached >= milestone.wave) discovered.add(milestone.id);
  if (state.ascensionCount && waveReached >= ABYSS_START) {
    const reed = HERB_MAP.heaven_reed;
    if (state.abyssBestWave < ABYSS_START && !discovered.has(reed.codexId)) {
      herbs[reed.id] = (herbs[reed.id] ?? 0) + 1;
      discovered.add(reed.codexId);
    }
    for (const milestone of ABYSS_CODEX_MILESTONES) if (waveReached >= milestone.wave) discovered.add(milestone.id);
    if (ticket && waveReached % 5 === 0 && (loot.daoEssence ?? 0) > 0) {
      const relic = rollUpperRelic(state, waveReached, owned, .15, towerRoll(state, waveReached));
      if (relic) {
        owned.add(relic.id);
        relicDrops.push(relic.id);
        logs.unshift(makeLog('loot', `混沌深渊第 ${waveReached} 层首领掉落【${relic.name}】。`));
      }
    }
  }
  const pages = [...discovered];
  const equipment = relicDrops.length ? collectWithOrigin({ ...state, discoveredCodex: pages }, relicDrops,
    awardOrigin23(state, 'tower', String(waveReached), 'frontier')) : { discoveredCodex: pages };
  const floor = loot.specialFloor;
  const special = floor && floor === specialTowerFloor(waveReached) && !state.clearedSpecialFloors.includes(waveReached);
  const firstClear = special ? {
    clearedSpecialFloors: [...state.clearedSpecialFloors, waveReached],
    ...(floor === 'altar' ? { ownedStarCores: grantStarCore(state, 'boundary_core'), starCoreShards: state.starCoreShards + 2 }
      : grantCurio({ ...state, ...equipment }, floor === 'treasure' ? 'old_vault_key' : 'altar_censer')),
  } : {};
  const paid = gateLoot(state, {
    herb: blockedHerbs, daoEssence: loot.daoEssence,
    token: special && floor === 'twin_kings' ? calamityTokenReward(2 * marketTokenMultiplier(state), state.calamityLevel) : 0,
  }, waveReached);
  const progress = {
    ...recordAbyssProgress(state, waveReached),
    bestTowerWave: Math.max(state[K_bestTowerWave], waveReached),
    ...followImprint(state, waveReached),
    towerAuto: followManualTowerClear(state.towerAuto, waveReached, towerWorldLimit(state.ascensionCount > 0, state.immortalRank)),
    ...talentPointGrant(state, Math.max(0, towerTalentMilestones(waveReached) - towerTalentMilestones(state[K_bestTowerWave]))),
    towerPeakWave: Math.max(state.towerPeakWave, waveReached),
    lifeManualTowerWave: manual ? Math.max(state.lifeManualTowerWave, waveReached) : state.lifeManualTowerWave,
    spiritStones: state[K_spiritStones] + loot[K_spiritStones] + paid.stones + (settlement.stones ?? 0),
    relicEssence: state.relicEssence + settlement.essence,
    immortalSeekTokens: state.immortalSeekTokens + paid.token,
    daoEssence: creditDaoEssence(state.daoEssence, paid.daoEssence),
    herbs,
    ...equipment,
    ...(relicDrops.length && { lives: towerFinds(state, waveReached, relicDrops) }),
    ...firstClear,
    logs: logs.slice(0, 40),
  };
  return withPracticeTrial(state, { ...progress, ...reconcileCurios({ ...state, ...progress }, [], waveReached) });
}

function bossDefeat(state: GameState, wave: number, manual: boolean, doubleBreak: boolean, nativeTicket = false): Partial<GameState> | undefined {
  if (wave <= 0 || wave % TOWER_BOSS_INTERVAL !== 0 || wave > state[K_bestTowerWave] + 1) return;
  const catchup = wave === 5 && nativeTicket ? recoverMissedFourth(state) : undefined;
  if (catchup) state = { ...state, ...catchup };
  const isNew = !state.towerManualFirstClears.includes(wave);
  const patch = towerMilestoneAt(wave) ? towerRewardUpdate(state, wave) : null;
  if (isNew && !manual) return catchup ? { ...catchup, ...patch } : patch ?? undefined;
  const firstBossDefeat = wave > state.towerTokenWave;
  const core = TOWER_STAR_CORES[wave];
  const rekindleLotus = wave === 15 && !state.spiritFires.includes('lotus');
  // A manual first king can fall before the frontier closes. The following progress
  // callback sees this entire patch: there cannot be two copies or a duplicate conversion.
  const cleaver = wave === 5 && manual && isNew && !excludedTowerRelics(state).has('relic_iron_cleaver') &&
    !(state.lives?.finds?.relic_iron_cleaver && !state.phantomRelicIds.includes('relic_iron_cleaver'))
    ? collectWithOrigin(state, ['relic_iron_cleaver'], awardOrigin23(state, 'tower', '5', 'king')) : null;
  const verified = verifyWeaponClue(state, 'combat');
  const paid = gateLoot(state, {
    essence: (verified.relicEssence ?? state.relicEssence) - state.relicEssence,
    token: firstBossDefeat ? calamityTokenReward(marketTokenMultiplier(state), state.calamityLevel) : 0,
  }, wave);
  const market = wave >= 10 ? verifyDaoClue({ ...state, ...verified }, 'market_tycoon', 'combat') : {};
  const newSets = getTowerSegment(wave + 1).minWave === wave + 1
    ? activeGearSets(state).filter(({ four }) => four).map(({ id }) => id) : [];
  if (!manual && !isNew && !patch && !firstBossDefeat && !core && !rekindleLotus && !catchup && !cleaver && !verified.daoClues && !market.daoClues && !newSets.length) return;
  return {
    ...catchup, ...patch, ...verified, ...market,
    ...(manual || cleaver ? { lives: {
      ...towerFinds(state, wave, cleaver ? ['relic_iron_cleaver'] : []),
      ...(manual && { kingFloor: wave }),
    } } : {}),
    ...(isNew ? {
      towerManualFirstClears: [...state.towerManualFirstClears, wave],
      lifeManualTowerWave: Math.max(state.lifeManualTowerWave, wave),
      towerPeakWave: Math.max(state.towerPeakWave, wave),
      goldenCoreCombatProof: state.goldenCoreCombatProof || wave === 25 && doubleBreak,
    } : {}),
    ...(newSets.length ? { daoEvidence: { ...state.daoEvidence, bossSets: [...new Set([...(state.daoEvidence.bossSets ?? []), ...newSets])] } } : {}),
    spiritStones: (patch?.[K_spiritStones] ?? state[K_spiritStones]) + paid.stones +
      (isNew ? (11 + 3 * wave) * (wave >= 40 ? 2 : 1) : 0),
    ...(verified.relicEssence !== undefined && { relicEssence: state.relicEssence + paid.essence }),
    ...cleaver,
    ...(cleaver ? { logs: [makeLog('loot', '锁妖塔第 5 层 · 斩获【玄铁重刀】！'), ...(patch?.logs ?? state.logs)].slice(0, 40) } : {}),
    ...(rekindleLotus ? collectSpiritFire(state, 'lotus') : {}),
    ...(core ? { ownedStarCores: grantStarCore(state, core) } : {}),
    ...(firstBossDefeat ? { towerTokenWave: wave, immortalSeekTokens: state.immortalSeekTokens + paid.token } : {}),
  };
}

export interface GameActions extends TowerActions {
  previewPractice: typeof previewPractice;
  observeInvitation: (input:boolean, blocked:boolean) => InvitationTicket | null;
  presentInvitation: (ticket:InvitationTicket, canShow:()=>boolean) => Promise<boolean>;
  answerInvitation: (ticket:Pick<InvitationTicket,'id'|'epoch'|'life'>, skipped:boolean) => boolean;
  previewDelegation: (request:DelegationRequest) => DelegationQuote | null;
  confirmDelegation: (quote:DelegationQuote) => Promise<boolean>;
  revokeWarmOrder: () => boolean;
  chronicleAction: (resolve: (state: GameState) => Partial<GameState> | null) => boolean;
  advanceDaoTier: (id: SingularityId) => boolean;
  createClosedDaoDuel: (trial: ClosedDaoTrial, options?: DuelOptions) => DuelEngine | null;
  beginSwordThunderExam: () => boolean;
  chooseSwordTombBoon: (id: GauntletBoonId) => boolean;
  bindSwordSpirit: (relic: string, spirit: SwordSpiritId | null) => boolean;
  toggleGrimoire: (id: SwordGrimoireId) => boolean;
  toggleSwordBreaker: () => boolean;
  trackDao: (id: SingularityId | null) => void;
  setAttachedDao: (dao: SingularityId | null) => boolean;
  syncCaveDaoProgress: (payload: CaveDaoSyncPayload) => void;
  syncMarketDaoProgress: (payload: MarketDaoSyncPayload) => void;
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
  openLongevityChest: (all?: boolean, focus?: ChestFocus) => LongevityChestRewards | null;
  claimMainQuest: (id: MainQuestId) => boolean;
  settleQuestReward: (request: RewardRequest, expectedEpoch?: number) => Promise<RewardPreview>;
  unlockMeridian: (nodeId: string) => void;
  setGreaterMeridianRoute: (route: GreaterMeridianRoute | null) => boolean;
  chooseStoryPath: (id: StoryChapterId, choice: HeartChoice) => boolean;
  markStoryActSeen: (chapterId: StoryChapterId, act: StoryActKind) => void;
  markMilestoneBeatSeen: (beatId: MilestoneBeatId) => void;
  initializeTutorials: () => boolean;
  markTutorialBeat: (key: string) => boolean;
  claimTutorialStarterGrant: (id: TutorialId) => boolean;
  claimCofferStarter: () => boolean;
  equipWithResonance: (itemId: string) => boolean;
  activateFrontierRush: () => boolean;
  markGrandBeatSeen: (beatId: string) => void;
  setSkipStoryBeats: (skip: boolean) => void;
  chooseSageEcho: (echoId: SageEchoId, choiceId: string) => boolean;
  createStoryDuel: (id: StoryChapterId, options?: DuelOptions) => DuelEngine | null;
  createKarmaDuel: (id: KarmaRealmId, options?: DuelOptions) => DuelEngine | null;
  claimSideQuestStage: (id: SideQuestId) => boolean;
  appointChiefDisciple: (id: number | null) => boolean;
  createSectDefenseDuel: (options?: DuelOptions) => DuelEngine | null;
  createArenaGauntlet: (mode?: GauntletMode) => ArenaGauntlet | null;
  overclockMeridian: () => boolean;
  setMeridianFlowFocus: (focus: 'qi' | 'sword' | 'spirit') => void;
  attemptBreakthrough: (useDemonRite?: boolean) => 'mirror' | 'ascension' | undefined;
  ensureGrandTower600: () => void;
  igniteHeartDemon: (targetTier: 30 | 70) => boolean;
  calmHeartDemon: () => boolean;
  openGrandLootBox: (boxId: string) => GrandLootBox | null;
  // V11/V12 玩家循环：请星台首十连、世界 BOSS、太古轮回神器与每日四拍
  claimStarterGuardian: (choice: StarterGuardianChoiceId) => boolean;
  claimFirstStarCallGift: () => boolean;
  syncWorldBossTickets: () => void;
  settleWorldBossBattle: (outcome: WorldBossBattleOutcome) => {
    crystalsEarned: number;
    previousBestBars: number;
    milestonesUnlocked: number[];
    firstKillSealLit: boolean;
  } | null;
  sweepWorldBoss: (bossId: WorldBossId) => {
    barsBroken: number;
    crystalsEarned: number;
    previousBestBars: number;
  } | null;
  buyWorldBossShopItem: (itemId: string) => boolean;
  pickReincarnationArtifact: (id: ReincarnationArtifactId) => boolean;
  upgradeReincarnationArtifact: (id: ReincarnationArtifactId) => boolean;
  markDailyBeat: (beatId: DailyBeatId, stagesPushed?: number) => void;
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

  // 星道 · 请星与护道人体系
  claimStarterStarGift: () => boolean;
  performStarCall: (pool: GuardianPoolId, count: 1 | 10) => StarCallOutcome[];
  exchangeGuardianShard: (id: GuardianId) => StarCallOutcome | null;
  promoteGuardianRank: (id: GuardianId) => boolean;
  upgradeGuardianGu: (id: GuardianId, steps?: number) => boolean;
  craftGuardianAperture: (id: GuardianId, useScroll?: boolean) => boolean;
  engraveGuardian: (id: GuardianId, steps?: number) => boolean;
  resetGuardianEngrave: (id: GuardianId) => boolean;
  syncMeridianProofs: (proofs: number) => void;
  setFirstBond: (ids: GuardianId[]) => boolean;
  setGuardianWishlist: (faction: GuardianRegularFaction, ids: GuardianId[]) => boolean;
  setApertureWishlist: (ids: GuardianId[]) => boolean;
  setFactionPoolConfig: (faction: GuardianRegularFaction, target: GuardianId | null) => boolean;
  setVenerableTarget: (target: GuardianId) => boolean;
  observeStarTide: () => boolean;
  setActiveGuardians: (ids: GuardianId[]) => boolean;
  saveGuardianPreset: (index: number, name: string) => boolean;
  applyGuardianPreset: (index: number) => boolean;
  toggleStarReflection: (id: StarReflectionId) => boolean;
  setStarTactic: (tactic: StarTacticMode) => boolean;
  hireMerchantGuest: (id: GuardianId | null) => boolean;
  completeStarChessStage: (stage: number) => boolean;

  // 洞府与灵田
  selectBuilding: (buildingId: string | null) => void;
  convertHerb: (herbId: string, mode: 'qi' | 'stones', count?: number) => boolean;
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
  tendCave: (action: CaveCareAction) => boolean;
  sealPocket: (slot?: number, gentle?: boolean) => boolean;
  installPocket: (id: number, row: number, col: number) => boolean;
  stowPocket: (row: number, col: number) => boolean;
  comprehendLaw: (id: string) => boolean;
  changeLaw: (id: string, replace?: string) => boolean;

  // 炼丹与丹毒
  setSpiritFire: (id: SpiritFireId | null) => boolean;
  setBattlePill: (slot: 0 | 1, id: string | null) => boolean;
  consumeBattlePills: () => BattleMedicine;
  rollRelicReforge: (id: string, boosted?: boolean | 'immortal') => boolean;
  settleRelicReforge: (accept: boolean) => boolean;
  setFireMode: (mode: FireMode) => void;
  selectRecipe: (pillId: string) => void;
  toggleAutoCraft: () => void;
  craftPillNow: (signature?: RecipeSignature) => void;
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
  recordCombatProgress: (waveReached: number, loot: CombatLoot, manual?: boolean) => void;
  takeTowerEventReward: (reward: TowerEventReward, outcome: string, event?: string) => void;
  recordTowerBossDefeat: (wave: number, manual?: boolean, doubleBreak?: boolean) => void;
  claimLegacyTowerTreasures: () => void;
  chooseTowerStart: (wave: number | null) => void;
  rememberSceneIntro: (scene: SceneIntroId) => void;
  spendEncounterStones: (cost: number) => boolean;
  imprintBestWave: () => void;
  setRetreatIntent: (intent: RetreatIntentId) => void;
  investSink: (id: LevelSink, milestone?: boolean) => void;
  combineBasePills: (id: string, battlePillId?: string) => void;
  refineBasePills: (id: string) => void;
  tributeBasePills: (id: string, discipleId: number) => void;
  studyBoss: (target: 'tower' | 'demon', index: number) => void;
  spendBossBreakStacks: (stacks: number) => void;
  exchangeMemoirs: (reward: 'refresh' | 'herbs') => void;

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
  ensureSectRecruitPool: () => void;
  refreshSectRecruitPool: (payment: 'free' | 'faith' | 'stones', biasRoot?: SectRoot | null) => boolean;
  recruitFromSectPool: (uid: string) => boolean;
  setSectDiscipleTier: (id: number, tier: DiscipleTier) => boolean;
  dismissSectDisciple: (id: number) => boolean;
  autoAssignSectOuter: () => boolean;
  rerollSectDiscipleTrait: (id: number, newTrait: string | null) => boolean;
  assignDiscipleJob: (id: number, job: DiscipleJob) => void;
  infuseSectDisciple: (id: number) => void;
  dispatchVeinExpedition: (veinId: string, discipleId: number) => void;
  setSectLesson: (discipleId: number, choice: SectLessonChoice) => boolean;
  inscribeDiscipleStele: (discipleId: number) => boolean;
  claimAncestralSupplies: () => boolean;
  toggleSectLegacyElder: (steleId: string) => boolean;
  startSectMeet: (kind: SectTournament['kind'], veinId: string | null) => boolean;
  playSectExchange: (entrantIds: number[], tactic: SectTactic, stratagem: SectStratagem) => boolean;
  forfeitSectMeet: () => boolean;
  commitSectRts: (launch: SectRtsLaunchConfig) => boolean;
  finishSectRts: (launch: SectRtsLaunchConfig, outcome: SectRtsOutcome) => Promise<SectRtsRewards | false>;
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

const loaded = saveSession.load();
function withRegularIdle(state: GameState, seconds: number) {
  return { ...state, ...regularIdleChest(state, Math.min(seconds, offlineEfficiencyCap(state))) };
}
// Credit only the span that the loader just settled.
if (loaded.saveStatus === 'ready' && loaded.state.grandTowerScale !== 600 && saveSession.original()) {
  const prior = readGameBackup(saveSession.original()!, loaded.state.lastSavedAt)?.state;
  if (prior) loaded.state = withRegularIdle(loaded.state, (loaded.state.lastSavedAt - prior.lastSavedAt) / 1000);
}
// The handle is a consumed wake, not a general save timestamp: players can
// autosave during a still-agreed absence. Never fence an unpaid/failed wake.
let settledWake: { epoch: number; starts: Set<number>; through: number } | undefined;

// A single store, a single resume and a single writer. Only the synchronous
// one-on-one constructors are optional here; useGameStore binds them before
// it exposes the full API. No setState, asynchronous action or second clock.
type DuelRuntime = { DuelEngine: typeof DuelEngine; ArenaGauntlet: typeof ArenaGauntlet };
let duelRuntime: DuelRuntime | undefined;
function duels() {
  if (!duelRuntime) throw new Error('请从 useGameStore 进入论道');
  return duelRuntime;
}
export function withDuels(runtime: DuelRuntime) {
  duelRuntime = runtime;
  return store;
}

type Session = GameState & GameActions & GameSession;
const OPTIONAL_GAME_STATE_RESET = {
  invitations: undefined, delegationReceipt: undefined,
  relicLifetime: undefined,
  lives: undefined,
  tiandao: undefined,
  storyJournal: undefined,
  starGuardians: undefined,
  caveCare: undefined,
  idleClock: undefined,
  grandTowerScale: undefined,
  domainSegment: undefined,
  minorSubStage: undefined,
  heartDemonGauge: undefined,
  heartDemonFrontier: undefined,
  heartDemonPool: undefined,
  idleChestBank: undefined,
  demonTribulationBonus: undefined,
  demonTribulationBoxRealms: undefined,
  chainPushBest: undefined,
  demonSlayCount: undefined,
  daoClarityUntil: undefined,
  worldBoss: undefined,
  reincarnationArtifacts: undefined,
  daoMastery: undefined,
  dailyRoutine: undefined,
  starterGuardianPicked: undefined,
} as const;
const newLifeSelections = { lastHarvest: '', nextLifeDoctrine: 'free' as const, nextProofId: null };
const newArchiveSelections = { ...newLifeSelections, trackedGearSetId: null };

// Shared bounded journal append; keep the original log creation and update order.
function worldLog(kind: Parameters<typeof makeLog>[0], message: string, state: Pick<GameState, 'logs'>) {
  return [makeLog(kind, message), ...state.logs].slice(0, 40);
}

// Resolve the live snapshot at the same point as the action's original call.
// A single trigger keeps repeated save call sites out of the cold bundle.

// Materialize a consequential choice only after this tab still owns the save.
// The lazy chronicle obtains exactly one snapshot; JSON never supplies code here.
function keepMoment(s: Session, patch: Partial<GameState & GameSession>, set: (value: Partial<Session>) => void, settled?: number) {
  if (typeof window === 'undefined') {
    set(patch);
    return true;
  }
  // A successful write cannot rewind an already settled wake after a wall-clock correction.
  const lastSavedAt = Math.max(Date.now(), settled ?? s[K_lastSavedAt], patch[K_lastSavedAt] ?? 0, saveSession.paidThrough());
  const saveStatus = saveSession.write(serializeSave({ ...s, ...patch }, lastSavedAt), false, settled);
  if (saveStatus !== 'ready') {
    set({ saveStatus, ...(s.alchemy.order && {alchemy:stopWarm(s.alchemy,'save')}) });
    return false;
  }
  set({ ...patch, lastSavedAt, saveStatus });
  return true;
}
// All three reward actions share the existing durable writer.
function questRewardActions(get: () => Session, set: (patch: Partial<Session>) => void) {
  function commit(patch: Partial<GameState>, step?: MainQuestStep) {
    const s = get();
    if (step) patch.logs = worldLog('loot', `仙途已成【${step.title}】 · ${questRewardLabel(step.reward)}。`, s);
    const saved = keepMoment(s, patch, set);
    if (step && saved) inkSynth.playBreakthrough();
    return saved;
  }
  return {
    claimMainQuest(id: MainQuestId) {
      const s = get(), step = fixedRewardReady(s);
      return step?.id === id && commit(fixedRewardPatch(s, step), step);
    },
    chooseStoryPath(id: StoryChapterId, choice: HeartChoice) {
      const patch = chooseStoryPath(get(), id, choice);
      return !!patch && commit(patch);
    },
    settleQuestReward(request: RewardRequest, epoch = get()[K_saveEpoch]) {
      // Read after loading: never settle from the snapshot that rendered a button.
      return import('../engine/chapterRewards').then(({ settleRewardNow }) => settleRewardNow(get(), request, epoch, commit));
    },
  };
}
const store = create<Session>((set, get) => {
  let anchor: ActivitySample | undefined, lastInput = -Infinity, activeEpoch = -1
  const payments = createVaultPayments28({getState:get});
  function persistWorld(): true {
    get().saveNow();
    return true;
  }
  // Keep the existing set → attempt save order and action return semantics.
  // This is not an atomic writer; consequential receipts still use keepMoment.
  function persistPatch(patch: Partial<Session> | ((state: Session) => Partial<Session>)): true {
    set(patch);
    return persistWorld();
  }
  /** Minigame sync persistence: preserves lastSavedAt as owner seed until idleClock starts. */
  function persistSyncPatch(patch: Partial<Session>): void {
    set(patch);
    const current = get();
    const collection = reconcileCurios(current);
    if (collection.discoveredCodex !== current.discoveredCodex || collection.ownedCurios !== current.ownedCurios) set(collection);
    const state = get();
    if (typeof window === 'undefined' || state.saveStatus === 'stale') return;
    const wall = Date.now();
    if (typeof document !== 'undefined' && document.hidden) saveSession.pause(wall);
    const now = state.idleClock ? Math.max(wall, state[K_lastSavedAt], saveSession.paidThrough()) : state[K_lastSavedAt];
    const saveStatus = saveSession.write(serializeSave(state, now));
    if (saveStatus === 'ready') set({ lastSavedAt: now, saveStatus });
    else if (saveStatus !== state.saveStatus || state.alchemy.order)
      set({ saveStatus, ...(state.alchemy.order && {alchemy:stopWarm(state.alchemy,'save')}) });
  }
  // A rejected rule quote never publishes a patch or attempts a save.
  function persistQuote(patch: Partial<Session> | null | undefined | false): boolean {
    return !!patch && persistPatch(patch);
  }
  // A successful scene update keeps its existing set, chime, save order.
  function persistChime(patch: Partial<Session>, note: number): true {
    set(patch);
    inkSynth.playChime(note);
    return persistWorld();
  }
  function persistQuoteChime(patch: Partial<Session> | null | undefined | false, note: number): boolean {
    return !!patch && persistChime(patch, note);
  }
  // Duel scenes share the same live character check. After a new world is
  // opened, a callback from the previous life can never spend or earn anything.
  function duelWitnesses(state: Session): DuelOptions {
    const sameLife = () => get()[K_saveEpoch] === state[K_saveEpoch];
    return {
      karma: karmaBattleProfile(state),
      onStart: () => sameLife() ? get().consumeBattlePills() : undefined,
      onDaoMoment: moment => { if (sameLife()) get().recordDaoCombat(moment); },
      onLawWitness: law => { if (sameLife()) get().attestLaw(law); },
      onDaoForm: (form, combo) => sameLife() ? get().recordWeaponForm(form, combo) : undefined,
      onTechniqueMastery: exp => { if (sameLife()) get().gainTechniqueMastery(exp); },
    };
  }
  // Share the ordinary opening and same-life callback; each scene keeps its own victory rule.
  function openWitnessedDuel(state: Session, opponent: ConstructorParameters<typeof DuelEngine>[0],
    options: DuelOptions | undefined,
    onVictory: (current: Session, proof: Parameters<NonNullable<DuelOptions['onEnd']>>[1]) => void,
    local?: DuelOptions) {
    return new (duels().DuelEngine)(opponent, duelPlayerStats(state), {
      ...options, ...local, ...duelWitnesses(state),
      onEnd(result, proof) {
        const current = get();
        if (result === 'victory' && current[K_saveEpoch] === state[K_saveEpoch]) onVictory(current, proof);
        options?.onEnd?.(result);
      },
    });
  }

  return {
  ...loaded.state,
  ...questRewardActions(get, set),
  ...towerActions(get, set, combatProgress, (s,w,m,b) => bossDefeat(s,w,m,b,true),
    patch => keepMoment(get(),patch,set)),
  ...newArchiveSelections,
  saveStatus: loaded.saveStatus,
  saveEpoch: 0,
  previewPractice,
  observeInvitation(input,blocked) {
    const s = get()
    if (activeEpoch !== s.saveEpoch || !foreground() || s.saveStatus !== 'ready') {
      anchor = undefined
      lastInput = -Infinity
      activeEpoch = s.saveEpoch
    }
    if (s.grandTowerScale !== 600 || !foreground() || s.saveStatus !== 'ready') return null
    const wall = Date.now(), mono = Math.floor(performance.now())
    if (input) lastInput = mono
    const engaged = mono >= lastInput && mono-lastInput <= 30_000
    const sample = {wall,mono,engaged}
    const invitations = sampleInvitations(s,anchor,sample)
    anchor = invitations ? sample : undefined
    if (!invitations) return null
    // Normal autosaves retain activity. A visible seat has its own durable write.
    set({invitations})
    if (!engaged || blocked || isTowerPaused()) return null
    const target = nextInvitation(get(),wall)
    return target ? {...target,epoch:s.saveEpoch,life:s.reincarnationCount} : null
  },
  async presentInvitation(ticket,canShow) {
    const publish = () => {
      if (!ticket || !foreground() || isTowerPaused() || !canShow()) return false
      const s = get(), wall = Date.now(), mono = Math.floor(performance.now())
      if (s.saveEpoch !== ticket.epoch || s.reincarnationCount !== ticket.life || s.saveStatus !== 'ready' ||
          !anchor?.engaged || mono < anchor.mono || mono-lastInput > 30_000 || wall-anchor.wall > 30_000) return false
      const target = nextInvitation(s,wall)
      if (!target || JSON.stringify({...target,epoch:s.saveEpoch,life:s.reincarnationCount}) !== JSON.stringify(ticket)) return false
      const l = s.invitations!, id = target.id
      return keepMoment(s,{invitations:{...l,candidate:undefined,visible:id,wallMs:wall,
        shown:[...l.shown,{id,wallMs:wall,activeMs:l.activeMs}]}},set)
    }
    if (typeof window === 'undefined') return publish()
    return exclusivePublication(publish)
  },
  answerInvitation(ticket,skipped) {
    const s = get()
    if (s.saveStatus !== 'ready' || ticket?.epoch !== s.saveEpoch || ticket.life !== s.reincarnationCount) return false
    const invitations = closeInvitation(s.invitations,ticket.id,skipped)
    return !!invitations && keepMoment(s,{invitations},set)
  },
  previewDelegation: request => isBattleActive() ? null : previewDelegation(get(),request,Date.now()),
  confirmDelegation(quote) {
    // Freeze the user's intent before yielding for the browser lock.
    const authorized = structuredClone(quote)
    return exclusivePublication(() => {
      const s = get()
      if (isBattleActive()) return false
      const result = confirmDelegationPatch(s,authorized,Date.now())
      return result === 'already' || !!result && keepMoment(s,result,set)
    })
  },
  revokeWarmOrder() {
    const s = get()
    if (!s.alchemy.order) return false
    return keepMoment(s,{alchemy:stopWarm(s.alchemy,'revoked')},set)
  },

  chronicleAction: (resolve) => {
    const s = get();
    if (isBattleActive() || s.tribulation || s.ascensionTrial || s.refiningTrial || s.pendingDestinyChoices.length) return false;
    const patch = resolve(s);
    return !!patch && keepMoment(s, patch, set);
  },

  setRetreatIntent: (retreatIntent) => {
    if (!canSetRetreatIntent(get(), retreatIntent)) return;
    persistPatch({ retreatIntent });
  },
  investSink: (id, milestone) => {
    const patch = buySinkLevels(get(), id, milestone);
    if (!patch) return;
    persistPatch(patch);
  },
  combineBasePills: (id, battlePillId) => {
    const patch = combinePills(get(), id, battlePillId);
    if (!patch) return;
    persistPatch(patch);
  },
  refineBasePills: (id) => {
    const patch = refinePills(get(), id);
    if (!patch) return;
    persistPatch(patch);
  },
  tributeBasePills: (id, discipleId) => {
    const patch = tributePills(get(), id, discipleId);
    if (!patch) return;
    persistPatch(patch);
  },
  studyBoss: (target, index) => {
    const patch = buyBossInsight(get(), target, index);
    if (!patch) return;
    persistPatch(patch);
  },
  spendBossBreakStacks: (stacks) => {
    persistPatch((state) => ({ bossBreakStacks: Math.max(0, state.bossBreakStacks - stacks) }));
  },
  exchangeMemoirs: (reward) => {
    const patch = exchangeTravelMemoirs(get(), reward);
    if (!patch) return;
    persistPatch(patch);
  },

  tick: (dtSec) => {
    if (!Number.isFinite(dtSec) || dtSec <= 0) return;
    const currentRescue = get().rescueEvent;
    const previousTrial = get().tribulation;
    const before = get();
    const inheritance = unlockCarriedProof(before);
    const next = { ...before, ...inheritance };
    const tickets = next.grandTowerScale === 600 ? syncWorldBossTicketsPatch(next, Date.now()) : {};
    const production = { ...inheritance, ...advanceIdleProduction(next, dtSec, isTowerPaused()), ...regularIdleChest(next, dtSec), ...tickets };
    // Persist only an actual order transition, never every animation frame.
    if (before.alchemy.order && production.alchemy && production.alchemy.order !== before.alchemy.order) {
      if (!keepMoment(before,production,set)) return;
    } else set(production);
    const state = get();
    if (state.rescueEvent && !currentRescue) state.saveNow();
    if (state.ascensionTrial) {
      const { trial, outcome } = advanceAscension(state.ascensionTrial, dtSec);
      if (outcome === 'success') {
        const next = state.grandTowerScale === 600
          ? completeGrandAscension(state, trial, createInitialState(Date.now(), Math.random))
          : completeAscension(state, trial, createInitialState(Date.now(), Math.random));
        if (next) {
          set({ ...next, ...newLifeCare(state,next), realmCelebration: celebration(state, next), saveEpoch: state[K_saveEpoch] + 1, logs: [makeLog('prestige',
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
      if (outcome !== 'waiting') persistWorld();
      return;
    }
    if (state.refiningTrial) {
      const { nextState, result, struck } = advancePaidRefining(state, dtSec);
      if (result) {
        const affix = result.inscription ? INSCRIPTION_MAP[result.inscription.id].name : null;
        set({ ...nextState, refiningResult: result,
          logs: worldLog(affix || result.daoProof ? 'loot' : 'info', result.daoProof ? '亲承九雷，获得剑道承雷凭证。' : affix ? `【${RELIC_MAP[result.relicId].name}】铭刻天劫词条【${affix}】。`
            : `【${RELIC_MAP[result.relicId].name}】淬宝未成。`, state),
        });
        if (affix || result.daoProof) inkSynth.playBreakthrough();
        else inkSynth.playThunder();
      } else {
        set(nextState);
        if (struck) inkSynth.playThunder();
      }
      if (struck) persistWorld();
      return;
    }
    if (!previousTrial) return;
    const immune = goldenPill(state) || hasDestinyFlag(state, 'toxicImmunityAndBoost');
    const strain = state.activeSchoolId === 'jiuyou' || goldenPill(state) ? 0 : Math.max(0, Math.min(4, Math.floor(((immune ? 0 : state.pillToxicity) + state.heartDemon) / 120))
      - Math.floor(state.tribulationFoundation / 4));
    if (state.grandTowerScale === 600) {
      const patch = advanceGrandTribulationPatch(state, dtSec, strain);
      if (!patch) return;
      if (patch.tribulationResult) {
        const after: GameState = { ...state, ...patch };
        if (patch.tribulationResult.success) {
          const tribXp = grantDaoPracticeExpPatch(after, 'meridian_innate', DAO_PRACTICE_XP_EVENTS.meridian_innate.tribulation, 'tribulation', String(after.realmIndex));
          const afterXp: GameState = { ...after, ...tribXp };
          set({
            ...patch,
            ...tribXp,
            realmCelebration: celebration(state, afterXp),
            logs: worldLog('breakthrough', `渡劫成功，晋升【${getRealmByIndex(afterXp.realmIndex).name}】！`, afterXp),
          });
          inkSynth.playBreakthrough();
        } else {
          set({ ...patch, logs: worldLog('info', '天雷未过，调息再战。', state) });
          inkSynth.playThunder();
        }
        persistWorld();
      } else {
        set(patch);
        if (patch.tribulation && patch.tribulation.strike > previousTrial.strike) {
          inkSynth.playThunder();
          persistWorld();
        }
      }
      return;
    }
    const { trial, outcome } = advanceTribulation(previousTrial, dtSec, strain);
    if (outcome === 'waiting') {
      set({ tribulation: trial });
      return;
    }

    if (outcome === 'success') {
      set(finishBreakthrough(state, trial.insight, trial.lateGuards, trial.hp));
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
    persistWorld();
  },

  trackDao: (id) => {
    persistPatch({ trackedDaoId: id, tracking: id ? 'dao' : 'main' });
  },

  advanceDaoTier: (id) => {
    const state = get();
    if (isBattleActive() || !Object.hasOwn(DAO_LADDER, id) || state.refiningTrial || state.tribulation || state.ascensionTrial) return false;
    const patch = advanceDaoTier(state, id);
    if (!patch) return false;
    const next = { ...state, ...patch };
    const tier = daoTier(next, id);
    set({ ...patch, bazaar: id === 'market_tycoon' && tier === 4 ? syncTycoonOddity(next) : state.bazaar,
      logs: worldLog('breakthrough', `大道破壁【${DAO_LADDER[id].tiers[tier - 1][0]}】。`, state) });
    if (tier === 4) inkSynth.playSingularityAwaken();
    else inkSynth.playBreakthrough();
    return persistWorld();
  },

  createClosedDaoDuel: (trial, options) => {
    const state = get();
    if (isBattleActive() || state.refiningTrial || state.refiningResult || state.tribulation || state.tribulationResult ||
      state.ascensionTrial || state.ascensionResult || (trial.kind === 'exam' && !Object.hasOwn(DAO_LADDER, trial.dao))) return null;
    const encounter = closedDaoTrial(state, trial);
    if (!encounter) return null;
    const player = duelPlayerStats(state);
    const stele = 'ancestral' in encounter ? encounter.ancestral : undefined;
    return new (duels().DuelEngine)(encounter.opponent, {
      ...player, ...(trial.kind === 'tomb' ? { gauntletBoons: state.swordTrials.tombBoons } : {}),
      ...(stele ? { chief: { name: stele.name, interval: 4, force: .65 + .15 * stele.art.score,
        style: stele.root === 'water' || stele.root === 'wood' ? 'ward' : stele.root === 'fire' ? 'thunder' : 'sword' } } : {}),
    }, {
      manualOnly: true,
      closedExam: { ...encounter.terms, peer: encounter.ruler },
      onHud: options?.onHud, screenShakeEnabled: options?.screenShakeEnabled,
      onEnd: (result, proof) => {
        const current = get();
        if (current[K_saveEpoch] === state[K_saveEpoch]) {
          const patch = settleClosedDaoTrial(current, trial, encounter, result);
          if (patch) {
            persistPatch(patch);
          }
        }
        options?.onEnd?.(result, proof);
      },
    });
  },

  beginSwordThunderExam: () => {
    const state = get();
    const offer = swordThunderExamOffer(state);
    if (!offer || isBattleActive()) return false;
    return persistQuote(startRefining(state, offer.relicId, 'silver', 'stones', Math.random, true));
  },

  chooseSwordTombBoon: (id) => {
    const state = get();
    if (isBattleActive() || !swordTombBoonChoices(state).includes(id)) return false;
    return persistPatch({ swordTrials: { ...state.swordTrials, tombBoons: [...state.swordTrials.tombBoons, id] } });
  },

  bindSwordSpirit: (relic, spirit) => {
    const state = get();
    if (isBattleActive() || (spirit !== null && !Object.hasOwn(SWORD_SPIRITS, spirit))) return false;
    const boundSwordSpirits = bindSwordSpirit(state, relic, spirit);
    if (!boundSwordSpirits) return false;
    return persistPatch({ boundSwordSpirits, ...(spirit ? { tamedSwordSpirits: [...new Set([...state.tamedSwordSpirits, spirit])] } : {}) });
  },

  toggleGrimoire: (id) => {
    if (isBattleActive() || !Object.hasOwn(SWORD_GRIMOIRE, id)) return false;
    const equippedGrimoire = toggleGrimoire(get(), id);
    if (!equippedGrimoire) return false;
    return persistPatch({ equippedGrimoire });
  },

  toggleSwordBreaker: () => {
    const state = get();
    if (isBattleActive() || (!state.swordBreakerStance &&
      !swordCombat({ ...state, swordBreakerStance: true }, activeGearSets(state)).breaker)) return false;
    return persistPatch({ swordBreakerStance: !state.swordBreakerStance });
  },

  toggleActiveSingularity: (id) => {
    const state = get();
    if (isBattleActive()) return false;
    const activeSingularities = toggleActiveSingularity(state, id);
    if (!activeSingularities) return false;
    return persistPatch({ activeSingularities, bazaar: id === 'market_tycoon'
      ? syncTycoonOddity({ ...state, activeSingularities }) : state.bazaar });
  },

  setAttachedDao: (dao) => {
    const state = get();
    if (isBattleActive()) return false;
    if (dao !== null && (!DAO_IDS.includes(dao) || daoTier(state, dao) < 1)) return false;
    const activeSingularities = syncAttachedDaoToPrimarySeat(state, dao);
    const towerInk = { ...state.towerInk, attachedDao: dao };
    const bazaar = dao === 'market_tycoon' || state.activeSingularities.includes('market_tycoon')
      ? syncTycoonOddity({ ...state, activeSingularities })
      : state.bazaar;
    return persistPatch({ towerInk, activeSingularities, bazaar });
  },

  syncCaveDaoProgress: (payload) => {
    const state = get();
    const e = state.daoEvidence;
    const cleanInt = (n: number, cap = 9999) => Math.max(0, Math.min(cap, Math.floor(Number.isFinite(n) ? n : 0)));
    const nextEvidence: GameState['daoEvidence'] = { ...e };
    let changed = false;
    const bump = (key: 'caveTdStars' | 'caveTdChapters' | 'caveTdHeroicClears' | 'caveTdIronClears' | 'caveTdBestEndless' | 'caveTdBossesCleared', val: number, cap: number) => {
      const nextVal = Math.max(e[key] ?? 0, cleanInt(val, cap));
      if (nextVal > (e[key] ?? 0)) {
        nextEvidence[key] = nextVal;
        changed = true;
      }
    };
    bump('caveTdStars', payload.stars, 75);
    bump('caveTdChapters', payload.chaptersCleared, 5);
    bump('caveTdHeroicClears', payload.heroicClears, 25);
    bump('caveTdIronClears', payload.ironClears, 25);
    bump('caveTdBestEndless', payload.bestEndlessWave, 9999);
    bump('caveTdBossesCleared', payload.bossesCleared, 5);

    const bosses = new Set(e.caveTdPaidBosses);
    const ids = payload.bossIds ?? Array.from({ length: cleanInt(payload.bossesCleared, 5) }, (_, i) => i + 1);
    for (const id of ids) if (Number.isInteger(id) && id >= 1 && id <= 5) bosses.add(id);
    const paidChapters = nextEvidence.caveTdChapters ?? 0;
    const tdProgressDelta = paidChapters - (e.caveTdPaidChapters ?? 0) + bosses.size - (e.caveTdPaidBosses?.length ?? 0);
    if (tdProgressDelta > 0) {
      nextEvidence.caveTdPaidChapters = paidChapters;
      nextEvidence.caveTdPaidBosses = [...bosses];
      bump('caveTdBossesCleared', bosses.size, 5);
      changed = true;
    }
    const claimed = new Set<string>(e.caveTdClaimedMilestones ?? []);
    const claimedChapters = new Set<number>(e.caveTdClaimedChapters ?? []);
    let relicEssence = state.relicEssence;
    let spiritStones = state.spiritStones;
    let blueprints = state.bazaar.blueprints;
    const notes: string[] = [];
    for (const reward of payload.milestoneRewards ?? []) {
      if (!reward?.id || claimed.has(reward.id)) continue;
      claimed.add(reward.id);
      changed = true;
      const chMatch = /^cave_ch(\d+)$/.exec(reward.id);
      if (chMatch) claimedChapters.add(Number(chMatch[1]));
      if (reward.relicEssence && reward.relicEssence > 0) {
        const gain = Math.min(500, Math.floor(reward.relicEssence));
        relicEssence += gain;
        notes.push(`器魄 +${gain}`);
      }
      if (reward.spiritStones && reward.spiritStones > 0) {
        const gain = Math.min(500_000, Math.floor(reward.spiritStones));
        spiritStones += gain;
        notes.push(`灵石 +${gain}`);
      }
      if (reward.blueprintId && Object.hasOwn(CAVE_BUILDING_MAP, reward.blueprintId)) {
        if ((blueprints[reward.blueprintId] ?? 0) > 0) {
          relicEssence += 30;
          notes.push(`${CAVE_BUILDING_MAP[reward.blueprintId].name}图纸已拥有→器魄 +30`);
        } else {
          blueprints = { ...blueprints, [reward.blueprintId]: 1 };
          notes.push(`获图纸【${CAVE_BUILDING_MAP[reward.blueprintId].name}】`);
        }
      }
    }
    if (!changed) return;
    if (claimed.size) nextEvidence.caveTdClaimedMilestones = [...claimed];
    if (claimedChapters.size) nextEvidence.caveTdClaimedChapters = [...claimedChapters];
    const tdXp = state.grandTowerScale === 600 && tdProgressDelta > 0
      ? grantFirstProof(state, 'cave_world', [
        ...Array.from({ length: paidChapters }, (_, i) => 'chapter:' + (i + 1)),
        ...[...bosses].map(id => 'boss:' + id),
      ])
      : {};
    const patch: Partial<GameState> = {
      daoEvidence: nextEvidence,
      ...tdXp,
      ...(relicEssence !== state.relicEssence ? { relicEssence } : {}),
      ...(spiritStones !== state.spiritStones ? { spiritStones } : {}),
      ...(blueprints !== state.bazaar.blueprints ? { bazaar: { ...state.bazaar, blueprints } } : {}),
      ...(notes.length ? { logs: worldLog('loot', `护山大阵战绩回流：${notes.join(' · ')}。`, state) } : {}),
    };
    persistSyncPatch(patch);
  },

  syncMarketDaoProgress: (payload) => {
    const state = get();
    const e = state.daoEvidence;
    const cleanInt = (n: number, cap = 9999) => Math.max(0, Math.min(cap, Math.floor(Number.isFinite(n) ? n : 0)));
    const nextEvidence: GameState['daoEvidence'] = { ...e };
    let changed = false;
    const bump = (key: 'marketPokerWins' | 'marketPokerMaxStake' | 'marketPokerDeckStamps' | 'marketPokerUniqueDecks' | 'marketPokerChallenges' | 'marketPokerBestEndless', val: number, cap: number) => {
      const nextVal = Math.max(e[key] ?? 0, cleanInt(val, cap));
      if (nextVal > (e[key] ?? 0)) {
        nextEvidence[key] = nextVal;
        changed = true;
      }
    };
    bump('marketPokerWins', payload.totalWins, 9999);
    bump('marketPokerMaxStake', payload.maxStakeCleared, 8);
    bump('marketPokerDeckStamps', payload.deckStamps, 64);
    bump('marketPokerUniqueDecks', payload.uniqueDecksCleared, 8);
    bump('marketPokerChallenges', payload.challengesCleared, 20);
    bump('marketPokerBestEndless', payload.bestEndlessAnte, 999);

    const claimed = new Set<string>(e.marketPokerClaimedMilestones ?? []);
    let relicEssence = state.relicEssence;
    let spiritStones = state.spiritStones;
    let draft: GameState = { ...state, daoEvidence: nextEvidence };
    const notes: string[] = [];
    for (const reward of payload.milestoneRewards ?? []) {
      if (!reward?.id || claimed.has(reward.id)) continue;
      claimed.add(reward.id);
      changed = true;
      if (reward.relicEssence && reward.relicEssence > 0) {
        const gain = Math.min(500, Math.floor(reward.relicEssence));
        relicEssence += gain;
        notes.push(`器魄 +${gain}`);
      }
      if (reward.spiritStones && reward.spiritStones > 0) {
        const gain = Math.min(500_000, Math.floor(reward.spiritStones));
        spiritStones += gain;
        notes.push(`灵石 +${gain}`);
      }
      if (reward.curioId && Object.hasOwn(CURIO_MAP, reward.curioId)) {
        const curioId = reward.curioId as CurioId;
        if (draft.ownedCurios.includes(curioId)) {
          relicEssence += 30;
          notes.push(`奇珍【${CURIO_MAP[curioId].name}】已拥有→器魄 +30`);
        } else {
          const item = grantCurio(draft, curioId);
          draft = { ...draft, ...item, ...reconcileCurios({ ...draft, ...item }) };
          notes.push(`获奇珍【${CURIO_MAP[curioId].name}】`);
        }
      }
    }
    if (!changed) return;
    if (claimed.size) nextEvidence.marketPokerClaimedMilestones = [...claimed];
    const pokerWinDelta = Math.max(0, (nextEvidence.marketPokerWins ?? 0) - (e.marketPokerPaidWins ?? 0));
    nextEvidence.marketPokerPaidWins = nextEvidence.marketPokerWins ?? 0;
    const pokerXp = state.grandTowerScale === 600 && pokerWinDelta > 0
      ? grantDaoPracticeExpPatch(state, 'market_tycoon', DAO_PRACTICE_XP_EVENTS.market_tycoon.appraisal * pokerWinDelta, 'appraisal')
      : {};
    const patch: Partial<GameState> = {
      daoEvidence: nextEvidence,
      ...pokerXp,
      ...(relicEssence !== state.relicEssence ? { relicEssence } : {}),
      ...(spiritStones !== state.spiritStones ? { spiritStones } : {}),
      ...(draft.ownedCurios !== state.ownedCurios ? {
        ownedCurios: draft.ownedCurios,
        equippedCurios: draft.equippedCurios,
        discoveredCodex: draft.discoveredCodex,
      } : {}),
      ...(notes.length ? { logs: worldLog('loot', `掌眼乘局战绩回流：${notes.join(' · ')}。`, state) } : {}),
    };
    persistSyncPatch(patch);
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
      persistWorld();
      return;
    }
    if (canReincarnate(state) || canReturnToMortalRealm(state)) set({ nextLifeDoctrine: doctrine });
  },

  setActiveTab: (tab) => {
    const state = get();
    const d = equipmentDisclosure(state);
    const allowed =
      state.unlockedSystems.includes(tab) ||
      (tab === 'forge' && d.showForgeHall) ||
      (tab === 'refining' && d.showInscribeHall) ||
      (tab === 'annals' && d.showAnnalsHall);
    if (allowed) set({ activeTab: tab });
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
    return persistWorld();
  },

  lightConstellation: (id) => {
    return persistQuote(lightConstellation(get(), id));
  },

  setConstellationActive: (id, active) => {
    if (isBattleActive()) return false;
    return persistQuote(setConstellationActive(get(), id, active));
  },

  socketStarCore: (slot, id) => {
    const state = get();
    if (isBattleActive()) return false;
    const next = socketStarCore(state, slot, id);
    if (!next || !validTalentConnections({ ...state, ...next })) return false;
    return persistPatch(next);
  },

  saveTalentPreset: (slot, name) => {
    return persistQuote(saveTalentPreset(get(), slot, name));
  },

  renameTalentPreset: (slot, name) => {
    return persistQuote(renameTalentPreset(get(), slot, name));
  },

  applyTalentPreset: (slot) => {
    if (isBattleActive()) return false;
    const state = get();
    const next = applyTalentPreset(state, slot);
    if (!next) return false;
    return persistPatch({ ...next, ...unlockCarriedProof({ ...state, ...next }) });
  },

  respecTalents: () => {
    return persistQuote(respecTalents(get()));
  },

  convertDeductionToTalentPoint: () => {
    return persistQuote(convertDeductionToTalentPoint(get()));
  },

  createMasterDuel: (masterId,options,pacts=[]) =>
    duels().ArenaGauntlet.ranked(get,masterId,options??{},pacts)?.duel??null,

  createSchoolDuel: (options) => {
    const state = get();
    const gate = nextSchoolDuel(state);
    if (!gate) return null;
    return openWitnessedDuel(state, gate, options, current => { current.promoteSchoolRank(gate.id); });
  },

  recordMasterVictory: (masterId, pacts = []) => {
    const state = get();
    if (state.realmIndex < ARENA_UNLOCK_REALM || !arenaMasterUnlocked(state, masterId)) return false;
    const signed = activeArenaPacts(state, masterId, pacts);
    const next = recordMasterVictory(state, masterId, signed);
    const paid = { ...state, ...next };
    const clue = signed.length ? recordDaoActivity(paid, 'gear_soul', [{ source: 'arena' }]) : {};
    const traced = signed.length ? verifyWeaponClue({ ...paid, ...clue }, 'arena') : {};
    let aftermath = { ...paid, ...clue, ...traced };
    const streak = (state.daoEvidence.arenaWinStreak ?? 0) + 1;
    if (streak >= 2) aftermath = { ...aftermath, ...fallingStarClue(aftermath, 'arena') };
    set({ ...next, relicEssence: aftermath.relicEssence, daoClues: aftermath.daoClues, daoPity: aftermath.daoPity, ownedStarCores: aftermath.ownedStarCores,
      daoEvidence: { ...aftermath.daoEvidence, arenaWinStreak: streak } });
    persistWorld();
    return !!next;
  },

  promoteSchoolRank: (gateId) => {
    return persistQuote(promoteSchoolRank(get(), gateId));
  },

  joinSchool: (id) => {
    const state = get();
    const next = joinSchool(state, id);
    if (!next) return false;
    return persistPatch({ ...next, bazaar: addSchoolBazaarSlot({ ...state, ...next }, next.activeSchoolId) });
  },

  claimSchoolTrial: (trialId) => {
    const state = get();
    const next = claimSchoolTrial(state, trialId);
    if (!next) return false;
    return persistPatch({ ...next, ...queueCuratedPick(state, SCHOOLS[state.activeSchoolId!].archetype) });
  },

  resolveCuratedPick: (optionId) => {
    return persistQuote(resolveCuratedPick(get(), optionId));
  },

  setWishArchetype: (wishArchetype) => {
    const state = get();
    const cost = state.wishArchetype ? WISH_CHANGE_SPIRIT : 0;
    if (state.wishArchetype === wishArchetype || state.realmIndex < 1 || state.spirit < cost) return false;
    return persistPatch({ wishArchetype, spirit: state.spirit - cost });
  },

  rerollBazaar: (payWith, reserved) => {
    return persistQuote(rerollBazaar(get(), payWith, Math.random, Date.now(), reserved));
  },

  toggleLockBazaarSlot: (index) => {
    return persistQuote(toggleLockBazaarSlot(get(), index));
  },

  buyBazaarSlot: (index) => {
    const state = get();
    const wasLocked = index < state.bazaar.slots.length ? !!state.bazaar.slots[index]?.locked : !!state.bazaar.oddity?.slot?.locked;
    const next = buyBazaarSlot(state, index);
    if (!next) return false;
    const merged: GameState = { ...state, ...next };
    const marketXp = state.grandTowerScale === 600
      ? grantDaoPracticeExpPatch(
        merged,
        'market_tycoon',
        wasLocked ? DAO_PRACTICE_XP_EVENTS.market_tycoon.lockPurchase : DAO_PRACTICE_XP_EVENTS.market_tycoon.buy,
        wasLocked ? 'lockPurchase' : 'buy',
      )
      : {};
    const afterXp: GameState = { ...merged, ...marketXp };
    return persistPatch({
      ...next,
      ...marketXp,
      ...(singularityActive(afterXp, 'market_tycoon') ? { bazaar: syncTycoonOddity(afterXp) } : {}),
    });
  },

  drawTreasurePool: (count, currency) => {
    const receipt = payments.draw(count, currency);
    return receipt.ok ? receipt.result : [];
  },

  setTreasureUp: (kind, id) => {
    return persistQuote(setTreasureUp(get(), kind, id));
  },

  exchangeHeavenShards: (kind, id) => {
    const receipt = payments.exchange(kind, id);
    return receipt.ok ? receipt.result : null;
  },

  claimStarterGuardian: (choice) => {
    const state = get();
    const patch = claimStarterGuardianEngine(state, choice);
    if (!patch) return false;
    const unlockedSystems = state.unlockedSystems.includes('talents')
      ? state.unlockedSystems
      : [...state.unlockedSystems, 'talents' as const];
    const ok = persistPatch({
      ...patch,
      unlockedSystems,
      logs: worldLog(
        'loot',
        `星宿初降！迎请五转护道人【${STAR_GUARDIAN_MAP[choice].name}】入阵，获赠 10 张请星令！`,
        state,
      ),
    });
    if (ok) inkSynth.playBreakthrough();
    return ok;
  },

  claimFirstStarCallGift: () => {
    const state = get();
    const patch = claimFirstStarCallGiftEngine(state);
    if (!patch) return false;
    const unlockedSystems = state.unlockedSystems.includes('talents')
      ? state.unlockedSystems
      : [...state.unlockedSystems, 'talents' as const];
    const ok = persistPatch({
      ...patch,
      unlockedSystems,
      logs: worldLog(
        'loot',
        '星盘裂隙初开！请星台已启，获赠 10 张请星令——首十连必得一位随机核心五转护道人！',
        state,
      ),
    });
    if (ok) inkSynth.playBreakthrough();
    return ok;
  },

  syncWorldBossTickets: () => {
    const state = get();
    const patch = syncWorldBossTicketsPatch(state, Date.now());
    if (Object.keys(patch).length > 0) set(patch);
  },

  settleWorldBossBattle: (outcome) => {
    const state = get();
    const now = Date.now();
    const prevWorld = readWorldBossState(state, now);
    const prevRec = prevWorld.records[outcome.bossId];
    const previousBestBars = prevRec?.bestBarsBroken ?? 0;
    const prevClaimed = new Set(prevRec?.claimedBarMilestones ?? []);
    const wasLifeSlain = !!prevRec?.lifeSlain;
    const patch = settleWorldBossBattlePatch(state, outcome, now);
    if (!patch || !patch.worldBoss) return null;
    const nextRec = patch.worldBoss.records[outcome.bossId];
    const crystalsEarned = Math.max(0, patch.worldBoss.crystals - prevWorld.crystals);
    const milestonesUnlocked = (nextRec?.claimedBarMilestones ?? []).filter((m) => !prevClaimed.has(m));
    const firstKillSealLit = outcome.mode === 'true_kill' && !wasLifeSlain && !!nextRec?.lifeSlain;
    const spec = WORLD_BOSS_MAP[outcome.bossId];
    const logMsg = outcome.mode === 'true_kill'
      ? `真身斩杀【${spec.name}】！点亮本世轮回「镇世印」${crystalsEarned > 0 ? `，镇世魂晶 +${crystalsEarned}` : ''}。`
      : `世界 BOSS 讨伐【${spec.name}】打碎 ${outcome.barsBroken} 管血，镇世魂晶 +${crystalsEarned}。`;
    if (!persistPatch({ ...patch, logs: worldLog('loot', logMsg, state) })) return null;
    if (firstKillSealLit || milestonesUnlocked.length > 0) inkSynth.playBreakthrough();
    else inkSynth.playChime(4);
    return { crystalsEarned, previousBestBars, milestonesUnlocked, firstKillSealLit };
  },

  sweepWorldBoss: (bossId) => {
    const state = get();
    const now = Date.now();
    const prevWorld = readWorldBossState(state, now);
    const previousBestBars = prevWorld.records[bossId]?.bestBarsBroken ?? 0;
    const patch = sweepWorldBossPatch(state, bossId, now);
    if (!patch || !patch.worldBoss) return null;
    const barsBroken = Math.max(1, Math.floor(previousBestBars * WORLD_BOSS_SWEEP_RATIO));
    const crystalsEarned = Math.max(0, patch.worldBoss.crystals - prevWorld.crystals);
    const spec = WORLD_BOSS_MAP[bossId];
    if (!persistPatch({
      ...patch,
      logs: worldLog('loot', `一键扫荡【${spec.name}】（90% 基准 ${barsBroken} 管），镇世魂晶 +${crystalsEarned}。`, state),
    })) return null;
    inkSynth.playChime(3);
    return { barsBroken, crystalsEarned, previousBestBars };
  },

  buyWorldBossShopItem: (itemId) => {
    const state = get();
    const patch = buyWorldBossShopItemPatch(state, itemId);
    if (!patch) return false;
    const item = WORLD_BOSS_SHOP_ITEMS.find((i) => i.id === itemId);
    const ok = persistPatch({
      ...patch,
      logs: worldLog('loot', `镇世珍宝阁兑换【${item?.name ?? itemId}】。`, state),
    });
    if (ok) inkSynth.playChime(4);
    return ok;
  },

  pickReincarnationArtifact: (id) => {
    const state = get();
    const patch = pickReincarnationArtifactPatch(state, id);
    if (!patch) return false;
    const spec = REINCARNATION_ARTIFACT_MAP[id];
    const ok = persistPatch({
      ...patch,
      logs: worldLog('prestige', `太古神器【${spec.name}】入魂！跨世永不封印，开局即生效。`, state),
    });
    if (ok) inkSynth.playBreakthrough();
    return ok;
  },

  upgradeReincarnationArtifact: (id) => {
    const state = get();
    const patch = upgradeReincarnationArtifactPatch(state, id);
    if (!patch) return false;
    const spec = REINCARNATION_ARTIFACT_MAP[id];
    const nextStars = patch.reincarnationArtifacts?.owned[id] ?? 1;
    const ok = persistPatch({
      ...patch,
      logs: worldLog('prestige', `太古神器【${spec.name}】升至 ${nextStars}★！`, state),
    });
    if (ok) inkSynth.playBreakthrough();
    return ok;
  },

  markDailyBeat: (beatId, stagesPushed = 0) => {
    const state = get();
    const patch = markDailyBeatPatch(state, beatId, Date.now(), stagesPushed);
    if (Object.keys(patch).length > 0) persistPatch(patch);
  },

  claimStarterStarGift: () => persistQuote(claimStarterStarGiftEngine(get())),

  performStarCall: (pool, count) => {
    const state = get();
    const beforeSg = readStarGuardiansEngine(state);
    const hadZeroGuardians = Object.keys(beforeSg.owned).length === 0;
    const res = performStarCallEngine(state, pool, count, Math.random);
    if (!res) return [];
    const outcomes = [...res.outcomes];
    let nextState = { ...res.nextState };
    let nextSg = nextState.starGuardians
      ? readStarGuardiansEngine({ starGuardians: nextState.starGuardians })
      : beforeSg;

    // 兜底保障（合并 Codex 前后均生效）：全账号首十连（原本 0 护道人）必随机出 1 位核心五转护道人
    if (
      state.grandTowerScale === 600 &&
      pool === 'standard' &&
      count === 10 &&
      hadZeroGuardians &&
      !outcomes.some((o) => o.kind === 'guardian')
    ) {
      const idx = Math.floor(Math.random() * ELITE_GUARDIAN_IDS.length);
      const gid = ELITE_GUARDIAN_IDS[Math.min(ELITE_GUARDIAN_IDS.length - 1, idx)];
      const granted = grantGuardianCopyEngine(nextSg, gid);
      nextSg = {
        ...granted.sg,
        pity: { ...granted.sg.pity, standardPity: 0, standardTenPity: 0 },
      };
      outcomes[outcomes.length - 1] = {
        kind: 'guardian',
        guardianId: gid,
        faction: STAR_GUARDIAN_MAP[gid].faction,
        isNew: granted.isNew,
        convertedShards: granted.convertedShards,
      };
      nextState = { ...nextState, starGuardians: nextSg };
    }

    // 抽到首位护道人且出战席为空时，自动编入出战席，进塔即可并肩作战
    const firstHero = outcomes.find((o) => o.kind === 'guardian' && o.guardianId)?.guardianId;
    const previewState = { ...state, ...nextState };
    if (
      firstHero &&
      nextSg.activeSquad.length === 0 &&
      unlockedGuardianSlotsEngine(previewState) >= 1
    ) {
      nextSg = { ...nextSg, activeSquad: [firstHero] };
      nextState = { ...nextState, starGuardians: nextSg };
    }

    const beat = state.grandTowerScale === 600
      ? markDailyBeatPatch({ ...state, ...nextState }, 'star_dao_craft', Date.now())
      : {};
    return persistPatch({ ...nextState, ...beat }) ? outcomes : [];
  },

  exchangeGuardianShard: (id) => {
    const res = exchangeGuardianWithShardsEngine(get(), id);
    if (!res) return null;
    return persistPatch(res.nextState) ? res.outcome : null;
  },

  promoteGuardianRank: (id) => persistQuoteChime(promoteGuardianRankEngine(get(), id), 4),

  upgradeGuardianGu: (id, steps = 1) => persistQuoteChime(upgradeGuardianGuEngine(get(), id, steps), 3),

  craftGuardianAperture: (id, useScroll = false) => persistQuoteChime(craftGuardianApertureEngine(get(), id, useScroll), 3),

  engraveGuardian: (id, steps = 1) => persistQuoteChime(engraveGuardianEngine(get(), id, steps), 2),

  resetGuardianEngrave: (id) => persistQuoteChime(resetGuardianEngraveEngine(get(), id), 1),

  syncMeridianProofs: count => {
    const state = get();
    if (state.grandTowerScale !== 600 || !Number.isInteger(count) || count < 1 || count > 6) return;
    const patch = grantFirstProof(state, 'meridian_innate', Array.from({ length: count }, (_, i) => String(i + 1)));
    if (patch.daoMastery !== state.daoMastery) persistSyncPatch(patch);
  },
  setFirstBond: ids => persistQuote(setFirstBond(get(), ids)),
  setGuardianWishlist: (faction, ids) => persistQuote(setGuardianWishlistEngine(get(), faction, ids)),

  setApertureWishlist: (ids) => persistQuote(setApertureWishlistEngine(get(), ids)),

  setFactionPoolConfig: (faction, target) => persistQuote(setFactionPoolConfigEngine(get(), faction, target)),

  setVenerableTarget: (target) => persistQuote(setVenerableTargetEngine(get(), target)),

  observeStarTide: () => persistQuoteChime(observeStarTideEngine(get(), Date.now()), 2),

  setActiveGuardians: (ids) => persistQuote(setActiveGuardiansEngine(get(), ids)),

  saveGuardianPreset: (index, name) => persistQuote(saveGuardianPresetEngine(get(), index, name)),

  applyGuardianPreset: (index) => persistQuoteChime(applyGuardianPresetEngine(get(), index), 2),

  toggleStarReflection: (id) => persistQuoteChime(toggleStarReflectionEngine(get(), id), 3),

  setStarTactic: (tactic) => persistQuote(setStarTacticEngine(get(), tactic)),

  hireMerchantGuest: (id) => persistQuoteChime(hireMerchantGuestEngine(get(), id), 3),

  completeStarChessStage: (stage) => persistQuoteChime(completeStarChessStageEngine(get(), stage), 4),

  toggleSound: () => {
    const soundEnabled = !get().soundEnabled;
    inkSynth.enabled = soundEnabled;
    persistPatch({ soundEnabled });
  },

  toggleScreenShake: () => {
    persistPatch((state) => ({ screenShakeEnabled: !state.screenShakeEnabled }));
  },

  manualMeditate: () => {
    set((s) => {
      const stats = computeDerivedStats(s);
      const seconds = meditationSeconds(stats.qiPerSec);
      inkSynth.playChime(0);
      const growth = settleCultivation(s, stats.qiPerSec, seconds);
      const circulating = growth.qi > s.qi ? recordMeridianUse(s, 'gathering') : {};
      const trace = stats.caveQiPerSec > 0 && evaluateGameCave(s).hasFiveElementCycle
        ? witnessedDaoClue(s, 'meridian_innate', 'cave') : {};
      return { ...growth, ...circulating, ...trace, mainQuest: rememberQuest(s.mainQuest, 'meditate') };
    });
  },

  temperBody: (fraction) => {
    const state = get();
    const res = temperBody(state, fraction);
    if (!res) return false;
    const xp = state.grandTowerScale === 600
      ? grantDaoPracticeExpPatch({ ...state, ...res }, 'meridian_innate', DAO_PRACTICE_XP_EVENTS.meridian_innate.temper, 'temper')
      : {};
    return persistQuote({ ...res, ...xp });
  },

  myriadDeduce: (fraction) => {
    return persistQuote(myriadDeduce(get(), fraction));
  },

  openLongevityChest: (all = false, focus = 'balanced') => {
    const state = get();
    const opened = redeemLongevityChests(state, all, focus);
    if (!opened) return null;
    // Opening a chest after returning is a separate transaction, not part
    // of last night's harvest, inventory deltas or tower income.
    if (!keepMoment(state, opened.nextState, patch => {
      if (patch.longevityChests) noteChestRedemption(state.pendingOfflineSummary, opened.rewards);
      set(patch);
    })) return null;
    return opened.rewards;
  },

  setGreaterMeridianRoute: (route) => {
    if (isBattleActive()) return false;
    return persistQuote(setGreaterMeridianRoute(get(), route));
  },

  markStoryActSeen: (chapterId, act) => {
    const patch = markStoryActSeenPatch(get(), chapterId, act);
    if (patch) persistPatch(patch);
  },

  markMilestoneBeatSeen: (beatId) => {
    const patch = markMilestoneBeatSeenPatch(get(), beatId);
    if (patch) persistPatch(patch);
  },

  initializeTutorials: () => {
    const state = get();
    const patch = initializeTutorials(state);
    return state.saveStatus === 'ready' && !!patch && keepMoment(state, patch, set);
  },
  markTutorialBeat: key => {
    const state = get();
    const patch = markTutorialBeat(state, key);
    return state.saveStatus === 'ready' && !!patch && keepMoment(state, patch, set);
  },
  claimTutorialStarterGrant: id => {
    const state = get();
    const patch = starterGrant(state, id, Date.now());
    return state.saveStatus === 'ready' && !!patch && keepMoment(state, patch, set);
  },
  claimCofferStarter: () => {
    const state = get();
    if (state.saveStatus !== 'ready' || isBattleActive()) return false;
    const patch = claimCofferStarterPatch(state);
    if (!patch) return false;
    const gainedEssence = (patch.relicEssence ?? state.relicEssence) - state.relicEssence;
    const gainedReforge = (patch.reforgeStones ?? state.reforgeStones) - state.reforgeStones;
    const gainedStones = (patch.spiritStones ?? state.spiritStones) - state.spiritStones;
    const parts = [
      gainedEssence > 0 ? `器魄 +${gainedEssence}` : '',
      gainedReforge > 0 ? `洗练石 +${gainedReforge}` : '',
      gainedStones > 0 ? `灵石 +${Math.round(gainedStones)}` : '',
    ].filter(Boolean);
    return persistChime({
      ...patch,
      logs: worldLog('loot', `领取聚宝盆初开备料：${parts.join('、') || '已入库'}。`, state),
    }, 4);
  },
  equipWithResonance: (itemId) => {
    const state = get();
    if (state.saveStatus !== 'ready' || isBattleActive()) return false;
    const patch = resonancePatch(state, itemId);
    if (!patch) return false;
    return persistChime({
      ...patch, invitations:{...(state.invitations ?? emptyInvitations()),compared:true},
      logs: worldLog('info', '已启用共鸣试剑换装（原件星阶与归属不变，随时可换回）。', state),
    }, 3);
  },
  activateFrontierRush: () => {
    const state = get();
    if (state.saveStatus !== 'ready' || isBattleActive()) return false;
    const patch = frontierRushPatch(state);
    if (!patch) return false;
    const through = patch.idleClock?.frontierRush?.through ?? state.bestTowerWave;
    return persistChime({
      ...patch,
      logs: worldLog('breakthrough', `已启「越境蓄势」：新关至第 ${through} 关内抵消一重越境道压。`, state),
    }, 5);
  },
  markGrandBeatSeen: (beatId) => {
    const s = get();
    const journal = s.storyJournal ?? { seenActs: [], seenBeats: [], sageChoices: {}, skipStoryBeats: false };
    const seenBeats = journal.seenBeats ?? [];
    if (seenBeats.includes(beatId)) return;
    persistPatch({
      storyJournal: {
        ...journal,
        seenBeats: [...seenBeats, beatId],
      },
    });
  },

  setSkipStoryBeats: (skip) => {
    const patch = setSkipStoryBeatsPatch(get(), skip);
    if (patch) persistPatch(patch);
  },

  chooseSageEcho: (echoId, choiceId) => {
    const patch = chooseSageEchoPatch(get(), echoId, choiceId);
    if (!patch) return false;
    return keepMoment(get(), patch, set);
  },

  createStoryDuel: (id, options) => {
    const state = get();
    const chapter = storyChapterView(state, id);
    if (!chapter?.challengeReady || isBattleActive()) return null;
    const { opponent } = resolveStoryDuelOpponent(state, id);
    return openWitnessedDuel(state, { ...opponent, maxHp: STORY_ELITE_HP[id] }, options, current => {
      const patch = recordStoryVictory(current, id);
      if (patch) keepMoment(current, patch, set);
    });
  },

  createKarmaDuel: (id, options) => {
    const state = get();
    if (isBattleActive() || !Object.hasOwn(KARMA_REALM_MAP, id) || !karmaRealmStatus(state, id).canEnter) return null;
    const realm = KARMA_REALM_MAP[id];
    return openWitnessedDuel(state, realm.opponent, options, current => {
      const reward = recordKarmaVictory(current, id);
      if (reward) {
        set({ ...reward, logs: worldLog('prestige', `首破【${realm.name}】。${realm.reward}`, current) });
        current.saveNow();
      }
    });
  },

  claimSideQuestStage: (id) => {
    return persistQuote(claimSideQuestStage(get(), id));
  },

  appointChiefDisciple: (id) => {
    if (isBattleActive()) return false;
    return persistQuote(appointChiefDisciple(get(), id));
  },

  createSectDefenseDuel: (options) => {
    const state = get();
    const opponent = sectInvasionOpponent(state);
    if (!opponent || isBattleActive()) return null;
    const serial = state.sectInvasion!.serial;
    return openWitnessedDuel(state, opponent, options, current => {
      const patch = recordSectDefense(current, serial);
      if (patch) persistPatch(patch);
    });
  },

  createArenaGauntlet: (mode = 'five') => {
    const state = get();
    if (state.realmIndex < ARENA_GAUNTLET.unlockRealm || isBattleActive()) return null;
    return new (duels().ArenaGauntlet)(arenaGauntletOpponents(state.realmIndex), duelPlayerStats(state),
      (roundsCleared, victory) => {
        const current = get();
        if (state[K_saveEpoch] !== current[K_saveEpoch]) return;
        persistPatch(gauntletReward(current, roundsCleared, victory));
      }, () => get()[K_saveEpoch] === state[K_saveEpoch] ? get().consumeBattlePills() : undefined, karmaBattleProfile(state), mode, {
        onDaoMoment: (moment) => { if (get()[K_saveEpoch] === state[K_saveEpoch]) get().recordDaoCombat(moment); },
        onLawWitness: (id) => { if (get()[K_saveEpoch] === state[K_saveEpoch]) get().attestLaw(id); },
        onTechniqueMastery: (exp) => { if (get()[K_saveEpoch] === state[K_saveEpoch]) get().gainTechniqueMastery(exp); },
      }, (won) => {
        const current = get();
        if (current[K_saveEpoch] !== state[K_saveEpoch]) return;
        const streak = won ? (current.daoEvidence.arenaWinStreak ?? 0) + 1 : 0;
        persistPatch({ ...(streak >= 2 ? fallingStarClue(current, 'arena') : {}), daoEvidence: { ...current.daoEvidence, arenaWinStreak: streak } });
      });
  },

  unlockMeridian: (nodeId) => {
    set((s) => {
      const node = meridianUnlockStatus(s, nodeId);
      if (!node) return s;
      inkSynth.playChime(3);
      const meridianXp = s.grandTowerScale === 600
        ? grantDaoPracticeExpPatch(s, 'meridian_innate', DAO_PRACTICE_XP_EVENTS.meridian_innate.node, 'node', nodeId)
        : {};
      return {
        qi: s.qi - node.qiCost,
        unlockedMeridians: [...s.unlockedMeridians, nodeId],
        ...meridianXp,
        ...(nodeId === 'great_cycle' && s.carriedProofId === 'meridian_innate' && s.daoEvidence.selectedMeridianRoute
          ? { greaterMeridianRoute: s.daoEvidence.selectedMeridianRoute } : {}),
        logs: worldLog('info', `冲开穴位【${node.name}】：${node.description}`, s),
      };
    });
  },

  overclockMeridian: () => {
    return persistQuote(overclockMeridian(get()));
  },

  setMeridianFlowFocus: (focus) => {
    inkSynth.playChime(1);
    set({ meridianFlowFocus: focus });
  },

  attemptBreakthrough: (useDemonRite = false) => {
    const state = get();
    if (state.grandTowerScale === 600) {
      if (state.realmCelebration) return;
      const patch = beginGrandBreakthroughPatch(state, useDemonRite);
      if (!patch) return;
      const after: GameState = { ...state, ...patch };
      const crossed = after.realmIndex > state.realmIndex || (after.domainSegment ?? 0) > (state.domainSegment ?? 0);
      set({
        ...patch,
        ...(crossed && !patch.tribulation && !patch.ascensionTrial ? { realmCelebration: celebration(state, after) } : {}),
      });
      if (crossed && !patch.tribulation && !patch.ascensionTrial) inkSynth.playBreakthrough();
      else inkSynth.playChime(4);
      persistWorld();
      return patch.ascensionTrial ? 'ascension' : undefined;
    }
    if (!meetsPathRequirements(state) || state.realmCelebration) return;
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
    persistWorld();
    return;
  },

  ensureGrandTower600: () => {
    const state = get();
    if (state.grandTowerScale === 600 || state.saveStatus !== 'ready') return;
    set({...grandLifeDefaults(state), alchemy:manualKiln(state.alchemy), caveCare:state.caveCare ?? manualGarden()});
    persistWorld();
  },

  igniteHeartDemon: (targetTier) => {
    const state = get();
    const patch = igniteHeartDemonPatch(state, targetTier);
    if (!Object.keys(patch).length || patch.heartDemonGauge === state.heartDemonGauge) return false;
    return persistChime({ ...patch, logs: worldLog('info', `主动引煞燃魔，当前心魔升至 ${patch.heartDemonGauge}。`, state) }, 3);
  },

  calmHeartDemon: () => {
    const state = get();
    const patch = calmHeartDemonPatch(state);
    if (!Object.keys(patch).length || (state.heartDemonGauge ?? 0) === 0) return false;
    return persistChime({ ...patch, logs: worldLog('info', '静心涤魔，心魔尽散，复归清澄。', state) }, 1);
  },

  openGrandLootBox: (boxId) => {
    const state = get();
    const target = state.heartDemonPool?.pendingBoxes.find((b) => b.id === boxId);
    if (!target) return null;
    const patch = openGrandLootBoxPatch(state, boxId);
    if (!patch) return null;
    persistPatch({
      ...patch,
      logs: worldLog('loot', `启封【${target.label}】！`, state),
    });
    inkSynth.playBreakthrough();
    return target;
  },

  createCultivationDuel: (kind, options) => {
    const state = get();
    const opponent = cultivationOpponent(state, kind);
    if (!opponent || state.realmCelebration) return null;
    const mirror = kind === 'mirror';
    const insight = state.bossInsightLevels['demon:' + (state.realmIndex + 1)] ?? 0;
    return new (duels().DuelEngine)(opponent, duelPlayerStats(state), {
      ...options,
      manualOnly: kind !== 'rescue',
      bossInsight: mirror ? bossInsightBonuses(insight, state.bossBreakStacks) : undefined,
      onSpendBossIntent: (stacks) => {
        if (get()[K_saveEpoch] === state[K_saveEpoch]) get().spendBossBreakStacks(stacks);
      },
      ...duelWitnesses(state),
      onEnd: (result, proof) => {
        const current = get();
        if (result === 'victory' && current[K_saveEpoch] === state[K_saveEpoch] && cultivationOpponent(current, kind)?.id === opponent.id) {
          if (kind === 'rescue') {
            const rescue = settleRescue(current, opponent.id);
            if (rescue && current.rescueEvent) set({ ...rescue,
              logs: worldLog('loot', `老祖护回${rescueSite(current.rescueEvent)}同门，双份珍宝入囊。`, current) });
          } else if (kind === 'rank') {
            const rank = current.immortalRank + 1;
            set({ immortalRank: rank, immortalSource: current.immortalSource + 20 * rank,
              logs: worldLog('breakthrough', `登临【${immortalRankName(rank)}】！`, current) });
          } else if (current.realmIndex === MAHAYANA_REALM_INDEX) {
            set({ ascensionMirrorCleared: true });
          } else {
            const quality = current.realmIndex === 3 && !!proof && proof.hpFraction >= .35 && proof.manualCounters >= 2;
            set({ ...finishRite(current), goldenCoreCombatProof: current.goldenCoreCombatProof || quality });
          }
          persistWorld();
        }
        options?.onEnd?.(result, proof);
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
    persistChime({ spirit: defense.spirit, tribulation: defense.trial }, 3);
  },

  dismissTribulationResult: () => set({ tribulationResult: null }),

  selectBuilding: (buildingId) => {
    if (buildingId === null || canBuildCaveBuilding(get(), buildingId)) {
      set({ selectedBuildingId: buildingId });
    }
  },
  convertHerb: (herbId, mode, count) => {
    const patch = applyHerbImmediateUsePatch(get(), herbId, mode, count);
    return patch !== null && persistPatch(patch);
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
        if (cell.farm?.keptSec !== undefined || !canPlantHerb(herb, s) || cell.farm?.herbId === herb.id) return s;
        const boundSeed = herb.id === 'green_spirit_grass' && s.sectLegacySupplies.grass > 0;
        const seedPrice = herbSeedPrice(herb, s);
        if (s[K_spiritStones] < seedPrice) return s;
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
          spiritStones: s[K_spiritStones] - seedPrice,
          bazaar: !boundSeed && seedPrice === 0 ? { ...s.bazaar, seeds: { ...s.bazaar.seeds, [herb.id]: s.bazaar.seeds[herb.id] - 1 } } : s.bazaar,
          ...(boundSeed ? { sectLegacySupplies: { ...s.sectLegacySupplies, grass: s.sectLegacySupplies.grass - 1 } } : {}),
          logs: worldLog('info', `灵田播下【${herb.name}】（成熟需 ${formatDuration(herb.growthSec)}）。`, s),
        };
      }

      return s;
    });
  },

  expandCave: () => {
    return persistQuote(expandCave(get()));
  },

  arrangeCaveTemplate: (id, supplement = false) => {
    const state = get();
    if (!state.unlockedSystems.includes('cave')) return false;
    const plan = planCaveTemplate(state, id, Date.now());
    const cost = supplement ? plan.cost : 0;
    if (cost > state[K_spiritStones] || (!cost && !plan.changed)) return false;
    const caveGrid = supplement ? plan.withNew : plan.grid;
    const anchor = state.daoClues.find(({ dao }) => dao === 'cave_world')?.anchor;
    const previous = anchor && state.caveGrid[anchor.row][anchor.col];
    const placed = anchor && caveGrid[anchor.row][anchor.col];
    const movedWonder = placed?.buildingId && previous?.buildingId !== placed.buildingId &&
      CAVE_BUILDING_MAP[placed.buildingId].footprint ? anchor : undefined;
    return persistPatch({ caveGrid, ...recordCaveProof(state, caveGrid, movedWonder), spiritStones: state[K_spiritStones] - cost,
      mainQuest: rememberCaveGeneration(state, caveGrid) });
  },

  placeCaveBuilding: (row, col, buildingId) => {
    const state = get();
    const cell = state.caveGrid[row]?.[col];
    const building = CAVE_BUILDING_MAP[buildingId];
    const freeWonder = !!building?.footprint && carriesUnusedProof(state, 'cave_world');
    if (!state.unlockedSystems.includes('cave') || !cell || cell.buildingId || !building ||
      !freeWonder && !canBuildCaveBuilding(state, buildingId)) return false;
    if (building.blueprint && !caveWondersUnlocked(state)) return false;
    const { stones: costStones, bound: boundStones } = caveBuildPayment(state, buildingId, freeWonder);
    if (state[K_spiritStones] < costStones) return false;
    const placement = buildCaveCell(row, col, buildingId, Date.now());
    if (freeWonder) placement.carriedWonder = true;
    if (boundStones) placement.boundBuildCashPaid = costStones;
    const caveGrid = withPlacement(state.caveGrid, placement);
    if (!caveGrid) return false;
    const proof = recordCaveProof(state, caveGrid, building.footprint ? { row, col } : undefined);
    const beat = state.grandTowerScale === 600 ? markDailyBeatPatch(state, 'star_dao_craft', Date.now()) : {};
    set({ caveGrid, ...proof, ...beat, ...(freeWonder ? { daoEvidence: { ...proof.daoEvidence, carriedProofSpent: true } } : {}),
      ...(boundStones ? { sectLegacySupplies: { ...state.sectLegacySupplies, stones: state.sectLegacySupplies.stones - boundStones } } : {}),
      spiritStones: state[K_spiritStones] - costStones, mainQuest: rememberCaveGeneration(state, caveGrid) });
    if (freeWonder || boundStones) persistWorld();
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
    return persistPatch({ caveGrid, ...recordCaveProof(state, caveGrid, movedWonder), mainQuest: rememberCaveGeneration(state, caveGrid) });
  },

  demolishCaveCell: (row, col) => {
    const state = get();
    const cell = caveOccupants(state.caveGrid).get(cavePositionKey({ row, col }));
    if (!state.unlockedSystems.includes('cave') || !cell?.buildingId || cell.farm?.keptSec !== undefined) return false;
    ({ row, col } = cell);
    if (cell.buildingId === POCKET_CORE_BUILDING) return state.stowPocket(row, col);
    const caveGrid = state.caveGrid.map((line) => [...line]);
    caveGrid[row][col] = { row, col, buildingId: null };
    set({ caveGrid, spiritStones: state[K_spiritStones] + caveDemolitionRefund(cell) });
    return true;
  },

  upgradeCaveCell: (row, col) => {
    const state = get();
    const cell = state.caveGrid[row]?.[col];
    const level = cell?.level ?? 1;
    if (!state.unlockedSystems.includes('cave') || !cell?.buildingId || cell.buildingId === POCKET_CORE_BUILDING ||
      level >= MAX_BUILDING_LEVEL) return false;
    const cost = caveUpgradeCost(state, cell.buildingId, level);
    if (state.qi < cost.qi || state[K_spiritStones] < cost.stones) return false;
    const caveGrid = state.caveGrid.map((line) => [...line]);
    caveGrid[row][col] = { ...cell, level: level + 1 };
    set({ caveGrid, qi: state.qi - cost.qi, spiritStones: state[K_spiritStones] - cost.stones });
    return true;
  },

  saveCaveBlueprint: () => {
    const state = get();
    const caveBlueprint = captureCaveBlueprint(state);
    if (!caveBlueprint) return;
    persistPatch({ caveBlueprint, logs: worldLog('info', '已将当世洞府排布铭入跨世阵图。', state) });
  },

  rebuildCaveBlueprint: () => {
    const state = get();
    // Legacy worlds keep their single-click path. A V22 plan must be confirmed as a group.
    if (state.grandTowerScale === 600) return;
    const restored = restoreCaveBlueprint(state, Date.now());
    if (!restored) return;
    const { restored: count, cost, ...updates } = restored;
    persistPatch({ ...updates, mainQuest: rememberCaveGeneration(state, updates.caveGrid), logs: worldLog('info', `阵图复原 ${count} 格，耗用 ${cost} 灵石。`, state) });
  },

  tendCave: (action) => {
    const state = get();
    const source = state.grandTowerScale === 600 && !state.caveCare ? {...state,caveCare:manualGarden()} : state;
    const patch = tendCave(source, action, action.type === 'gather' ? computeDerivedStats(state).farmMutationBonus : undefined);
    return !!patch && keepMoment(state,patch,set);
  },

  sealPocket: (slot, gentle) => {
    const state = get();
    if (!gentle && state.caveGrid.some(row => row.some(cell => cell.farm?.keptSec !== undefined))) return false;
    const sealed = sealPocketCosmos(state, slot, gentle);
    if (!sealed) return false;
    const { core, ...updates } = sealed;
    const progress = rememberQuest(state.mainQuest, 'seal_pocket');
    const essence = pocketEssence(core.generation);
    set({
      ...updates, mainQuest: core.generation >= 2 ? rememberQuest(progress, 'nest_pocket') : progress,
      daoEssence: creditDaoEssence(state.daoEssence, essence),
      logs: worldLog('breakthrough', `封装第 ${core.generation} 代掌中洞天，道韵 +${essence}。`, state),
    });
    inkSynth.playBreakthrough();
    return persistWorld();
  },

  installPocket: (id, row, col) => {
    const state = get();
    const caveGrid = placePocketCore(state, id, row, col);
    if (!caveGrid) return false;
    return persistChime({ caveGrid, ...recordCaveProof(state, caveGrid), mainQuest: rememberQuest(rememberCaveGeneration(state, caveGrid), 'place_pocket') }, 4);
  },

  stowPocket: (row, col) => {
    const caveGrid = stowPocketCore(get(), row, col);
    if (!caveGrid) return false;
    return persistPatch({ caveGrid });
  },

  comprehendLaw: (id) => {
    const state = get();
    const updates = learnLaw(state, id);
    if (!updates) return false;
    set({ ...updates,
      discoveredCodex: [...new Set([...state.discoveredCodex, lawCodexId(id)])],
      mainQuest: updates.equippedLaws?.includes(id) ? rememberQuest(state.mainQuest, 'weave_law') : state.mainQuest,
      logs: worldLog('breakthrough', `领悟天道法则【${LAW_MAP[id].name}】。`, state),
    });
    inkSynth.playBreakthrough();
    return persistWorld();
  },

  changeLaw: (id, replace) => {
    const state = get();
    const updates = toggleLaw(state, id, replace);
    if (!updates) return false;
    return persistChime({ ...updates, mainQuest: updates.equippedLaws.includes(id) ? rememberQuest(state.mainQuest, 'weave_law') : state.mainQuest }, 4);
  },

  infuseQiIntoFarm: (row, col) => {
    set((s) => {
      const cell = s.caveGrid[row]?.[col];
      if (!cell || cell.buildingId !== 'herb_plot' || !cell.farm?.herbId || cell.farm.keptSec !== undefined) return s;
      const costQi = infusionCost(s.qi);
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
        logs: worldLog('info', `以真元灌注灵田，消耗 ${formatNumber(costQi)} 灵气催熟 35% 进度！`, s),
      };
    });
  },

  setSpiritFire: (id) => {
    const state = get();
    if (id !== null && (!alchemyFireUnlocked(state) || !state.spiritFires.includes(id))) return false;
    return keepMoment(state,{ spiritFire:id, ...(id !== state.spiritFire && state.alchemy.order &&
      {alchemy:stopWarm(state.alchemy,'changed')}) },set);
  },

  setBattlePill: (slot, id) => {
    const battlePillSlots = equipBattlePill(get(), slot, id);
    if (!battlePillSlots) return false;
    return persistPatch({ battlePillSlots });
  },

  consumeBattlePills: () => {
    const state = get();
    const { effects, pills, spent } = prepareBattleMedicine(state);
    if (spent.length) {
      const xp = state.grandTowerScale === 600 ? grantDaoPracticeExpPatch(state, 'alchemy_sage',
        DAO_PRACTICE_XP_EVENTS.alchemy_sage.battlePill * spent.length, 'battlePill') : {};
      persistPatch({ pills, ...xp, logs: worldLog('alchemy', `战前服下 ${spent.map((id) => PILL_MAP[id].name).join('、')}。`, state) });
    }
    return effects;
  },

  rollRelicReforge: (id, boosted = false) => {
    const state = get();
    if (isSectRelicGifted(state, id)) return false;
    if (!gearReforgeUnlocked(state, id)) return false;
    const patch = startRelicReforge(state, id, boosted);
    if (!patch) return false;
    set(patch);
    inkSynth.playForge();
    return persistWorld();
  },

  settleRelicReforge: (accept) => {
    return persistQuote(chooseRelicReforge(get(), accept));
  },

  setFireMode: (mode) => {
    const s = get()
    if (s.alchemy.fireMode === mode) return
    const kiln = s.alchemy.order ? stopWarm(s.alchemy,'changed') : s.alchemy
    keepMoment(s,{alchemy:{...kiln,fireMode:mode}},set)
  },
  selectRecipe: (pillId) => {
    if (!Object.hasOwn(PILL_MAP, pillId) || !isKnownRecipe(PILL_MAP[pillId], get().learnedRecipes)) return;
    const s = get()
    if (s.alchemy.selectedRecipeId === pillId) return
    const kiln = s.alchemy.entrusted ? stopWarm(s.alchemy,'changed') : s.alchemy
    keepMoment(s,{alchemy:{...kiln,selectedRecipeId:pillId}},set)
  },
  toggleAutoCraft: () => {
    if (get().grandTowerScale === 600) { get().revokeWarmOrder(); return }
    persistPatch((s) => ({ alchemy: { ...s.alchemy, autoCraft: !s.alchemy.autoCraft, entrusted: false } }));
  },

  craftPillNow: (signature) => {
    const state = get();
    const recipe = PILL_MAP[state.alchemy.selectedRecipeId];
    if (signature && !canInscribe(state.alchemy, signature)) return;
    const fireMode = signature ? (signature.note === 'clear' ? 'gentle' : 'fierce') : state.alchemy.fireMode;
    if (state.alchemy.batch?.autoWarm) {
      if (signature && state.alchemy.batch.recipeId !== recipe.id) return;
      const cave = evaluateGameCave(state);
      const stats = computeDerivedStats(state, cave);
      const warm = signature ? { ...state.alchemy.batch, fireMode, signature } : state.alchemy.batch;
      const batch = takeOverWarmBatch(warm, stats.alchemyQualityBonus, cave, stats.furnaceSpeed);
      set({ alchemy: { ...stopWarm(state.alchemy,'revoked'), batch } });
      persistWorld();
      return;
    }
    if (!state.unlockedSystems.includes('alchemy') || state.alchemy.batch || !isKnownRecipe(recipe, state.learnedRecipes)) return;
    const cave = evaluateGameCave(state);
    const stats = computeDerivedStats(state, cave);
    const started = startAlchemyBatch(recipe, fireMode, state.herbs, stats.alchemyQualityBonus, cave,
      stats.furnaceSpeed, alchemyPrivileges(state).saveHerb, alchemyFireUnlocked(state) ? state.spiritFire ?? undefined : undefined, alchemyPrivileges(state).deepMaterials);
    if (!started) return;
    const trial = mutationTrialBatch(state, started.batch, Object.keys(recipe.ingredients));
    const stable = stabilizeFirstFire(trial, carriesUnusedProof(state, 'alchemy_sage'));
    const batch = signature ? { ...stable, signature } : stable;
    const beat = state.grandTowerScale === 600 ? markDailyBeatPatch(state, 'star_dao_craft', Date.now()) : {};
    persistChime({
      ...(fireMode === 'demonic' ? recordExternalDemonSourcePatch(state, 'demonic_fire') : {}),
      ...(stable !== trial ? { daoEvidence: { ...state.daoEvidence, carriedProofSpent: true } } : {}),
      ...beat,
      herbs: started.herbs,
      alchemy: { ...(state.alchemy.order ? stopWarm(state.alchemy,'changed') : state.alchemy), batch, ...(signature ? { autoCraft: false, entrusted: false } : {}) },
      logs: worldLog('alchemy', `投药入炉，开始炼制【${recipe.name}】。`, state),
    }, 2);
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
    persistChime({ ...(batch !== trial ? { daoEvidence: { ...state.daoEvidence, carriedProofSpent: true } } : {}),
      herbs: started.herbs, alchemy: { ...(state.alchemy.order ? stopWarm(state.alchemy,'changed') : state.alchemy), batch } }, 2);
  },

  suppressFurnaceWithSpirit: () => {
    const state = get();
    const { batch } = state.alchemy;
    if (!batch) return;
    const cave = evaluateGameCave(state);
    if (!canSuppress(batch, state.spirit, computeDerivedStats(state, cave).suppressionHeatRelief)) return;
    const privileges = alchemyPrivileges(state);
    const result = settleAlchemyResult(state, purifyAlchemyResult(suppressedAlchemyResult(batch, destinyBonuses(state)?.bonusPills, cave.extraWastePills,
      Math.random, privileges.firePower, privileges.celestialRate, true), privileges.purifyWaste));
    const credited = storeBrew(state, result);
    const proof = manualAlchemyProof(state, batch, result);
    const trueGold = !!PILL_MAP[result.pillId].basePillId && !PILL_MAP[result.pillId].isWaste &&
      (batch.mutationTrial || furnaceDanger(batch) >= SUPPRESSION_THRESHOLD);
    const trialSuccess = batch.mutationTrial ? {
      ...verifyDaoClue({ ...state, ...proof }, 'alchemy_sage', 'alchemy'),
      daoEvidence: { ...proof.daoEvidence, potionTrials: (state.daoEvidence.potionTrials ?? 0) + 1 },
    } : {};
    const trace = trueGold ? witnessedDaoClue({ ...state, ...proof, ...trialSuccess }, 'meridian_innate', 'alchemy') : {};
    const alchemy = finishKiln(state.alchemy, batch, result);
    const name = PILL_MAP[result.pillId].name;
    const message = batch.mutationTrial ? `镇住异变丹劫，【${name}】出炉 ×${result.count}！` : PILL_MAP[result.pillId].isWaste ? `试药无成，炉底留下【${name}】。`
      : `神识镇住赤焰，【${name}】出炉 ×${result.count}！${credited.learnedRecipes !== state.learnedRecipes ? '已收录古丹方。' : ''}`;
    const beat = state.grandTowerScale === 600 ? markDailyBeatPatch(state, 'star_dao_craft', Date.now()) : {};
    set({
      ...credited,
      ...proof, ...trialSuccess, ...trace, ...beat,
      alchemyBrewCount: state.alchemyBrewCount + successfulBrews([result]),
      mainQuest: rememberPillBrewed(state.mainQuest, [result]),
      spirit: state.spirit - suppressionCost(batch) + (PILL_MAP[result.pillId].isWaste ? 0 : privileges.spiritPerPill * result.count + fireSpiritRefund(batch, result, privileges.firePower)),
      alchemy,
      ...(batch.signature && { lives: markSignatures(state, alchemy) }),
      logs: worldLog('alchemy', message, state),
    });
    inkSynth.playBreakthrough();
    persistWorld();
  },

  consumePill: (pillId, count = 1) => {
    persistPatch((state) => {
      if (activePracticeTrial(state)?.rules.forbidPills || !Number.isFinite(count)) return state;
      const pill = PILL_MAP[pillId];
      const amount = Math.min(Math.max(0, Math.floor(count)), state.pills[pillId] ?? 0);
      if (!pill || pill.battleOnly || !amount) return state;
      const effect = evaluatePillConsume(state, pillId, amount);
      if (!effect) return state;
      inkSynth.playChime(2);
      const qiPart = effect.totalQi > 0 ? `，灵气 +${formatNumber(effect.totalQi)}` : '';
      const spiritPart = effect.totalSpirit > 0 ? `，神识 +${formatNumber(effect.totalSpirit)}` : '';
      return {
        ...(pill.isWaste ? recordExternalDemonSourcePatch(state, 'waste_pill') : {}),
        pills: { ...state.pills, [pillId]: state.pills[pillId] - amount },
        combinedFinePills: effect.combinedUsed
          ? { ...state.combinedFinePills, [pillId]: (state.combinedFinePills[pillId] ?? 0) - effect.combinedUsed }
          : state.combinedFinePills,
        retreatBonusQi: state.retreatBonusQi + effect.scaledBonus,
        qi: state.qi + effect.totalQi,
        spirit: state.spirit + effect.totalSpirit,
        pillToxicity: effect.nextToxicity,
        logs: worldLog('alchemy', `吞服【${pill.name}】×${amount}${qiPart}${spiritPart}，当前丹毒 ${Math.floor(effect.nextToxicity)} 层。`, state),
      };
    });
  },

  trackGearSet: (trackedGearSetId) => set({ trackedGearSetId }),

  setGearFocusPath: (gearFocusPath) => {
    persistPatch({ gearFocusPath });
  },

  setNatalWeapon: (relicId) => {
    const patch = setNatalWeapon(get(), relicId);
    if (!patch) return false;
    return persistChime(patch, 4);
  },

  upgradeNatalWeapon: (relicId) => {
    const patch = upgradeNatalWeapon(get(), relicId);
    if (!patch) return false;
    set(patch);
    inkSynth.playForge();
    return persistWorld();
  },

  dissolveIdleRelic: (relicId) => {
    const patch = dissolveIdleRelic(get(), relicId);
    if (!patch) return false;
    set(afterDissolution(get(), patch));
    inkSynth.playForge();
    return persistWorld();
  },

  dissolveIdleMinorRelics: () => {
    const state = get();
    const patch = dissolveIdleMinorRelics(state, state.trackedGearSetId);
    if (!patch) return false;
    set(afterDissolution(state, patch));
    inkSynth.playForge();
    state.saveNow();
    return true;
  },

  toggleLockAffix: (relicId, index) => {
    return persistQuote(toggleLockAffix(get(), relicId, index));
  },

  setMainTechnique: (techId) => {
    const patch = setMainTechnique(get(), techId);
    if (!patch) return false;
    return persistChime(patch, 3);
  },

  selectTechniqueBranch: (techId, branch) => {
    const patch = selectTechniqueBranch(get(), techId, branch);
    if (!patch) return false;
    return persistChime(patch, 4);
  },

  deduceTechniqueMastery: (techId, payWith) => {
    const patch = deduceTechniqueMastery(get(), techId, payWith);
    if (!patch) return false;
    return persistChime(patch, 5);
  },

  ...combatWitnesses27(get, set, persistWorld),

  inspectRelic: (relicId) => {
    const state = get();
    if (!state.ownedRelics.includes(relicId) || state.mainQuest.inspect_sword) return;
    persistPatch({ mainQuest: rememberQuest(state.mainQuest, 'inspect_sword') });
  },

  unlockTechnique: (techId) => {
    const state = get();
    const tech = TECHNIQUE_MAP[techId];
    if (!tech || !canLearnTechnique(state, tech)) return;
    const equippedTechniques = state.equippedTechniques.length < techniqueSlots(state)
      ? [...state.equippedTechniques, techId] : state.equippedTechniques;
    inkSynth.playBreakthrough();
    persistPatch({
      spiritStones: state[K_spiritStones] - tech.unlockCostStones,
      ...collectTechniques(state, [techId]),
      equippedTechniques,
      mainQuest: rememberTechnique(state.mainQuest, equippedTechniques),
      logs: worldLog('loot', `参悟功法【${tech.name}】并收录《万象仙录》！`, state),
    });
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
    return persistQuote(displayCurio(get(), id, active));
  },

  synthesizeRecipe: (id) => {
    return persistQuote(synthesizeRecipe(get(), id));
  },

  claimCodexMilestone: (entries) => {
    return persistQuote(claimCodexMilestone(get(), entries));
  },

  equipRelicSlot: (slot, relicId) => {
    if (isBattleActive()) return false;
    const state = get();
    if (state.saveStatus === 'stale') return false;
    const next = equipRelicSlot(state, slot, relicId);
    if (!next) return false;
    // Headless adapters serialize through their callback's Store read and
    // have no browser disk to commit. Preserve that existing adapter order.
    if (typeof window === 'undefined') return persistPatch(next) && get().saveStatus === 'ready';
    // Publish the species and original seat only after a successful primary write.
    return keepMoment(state, { ...next, ...reconcileCurios({ ...state, ...next }) }, set);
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
    persistPatch(({ towerAuto }) => ({ towerAuto: { ...towerAuto, enabled: !towerAuto.enabled } }));
  },

  retryTowerAuto: () => {
    const { towerAuto, bestTowerWave, ascensionCount, immortalRank } = get();
    const block = towerPowerBlock(towerAuto, bestTowerWave, towerWorldLimit(ascensionCount > 0, immortalRank));
    if (!block) return;
    persistPatch({ towerAuto: retryTowerPush(towerAuto, block.wave) });
  },

  // Old hosts reported up to one five-floor segment in one callback. Modern sessions
  // use the verified towerActions closures exclusively. Never turn a reported jump into
  // a new frontier grant or rebuild all thresholds at the destination.
  recordCombatProgress: (waveReached, loot, manual = false) => {
    const s = get();
    if (s.towerInk.started || !Number.isSafeInteger(waveReached) || waveReached <= s[K_bestTowerWave] ||
      waveReached > towerWorldLimit(s.ascensionCount > 0, s.immortalRank)) return;
    const historical = s.realmIndex > 0 ? (getRealmByIndex(s.realmIndex - 1).breakthroughReq.minTowerWave ?? 0) : 0;
    if (!isBattleActive() && historical === 0 && !s[K_bestTowerWave] && !s.towerPeakWave) return;
    if (waveReached > Math.max(historical, s[K_bestTowerWave] ? s[K_bestTowerWave] + 5 : 1)) {
      // Imported, previously owned echoes whose *old* threshold has independently been
      // proved by the character's existing realm. No floor, purse or new identity is minted.
      const restore = s.phantomRelicIds.filter(id => (RELIC_MAP[id]?.dropWave ?? Infinity) <= historical &&
        (!RELIC_MAP[id].upperRealm || s.ascensionCount) && !excludedTowerRelics(s).has(id));
      if (restore.length) { set(collectWithOrigin(s, restore, awardOrigin23(s, 'tower', String(historical), 'legacy-echo'))); s.saveNow(); }
      return;
    }
    const old = manual && waveReached <= historical && waveReached > s[K_bestTowerWave] + 1
      ? RELICS.filter(r => towerRelicFloor(r.id) === waveReached && (!r.upperRealm || s.ascensionCount) &&
        !excludedTowerRelics(s).has(r.id)).map(r => r.id) : [];
    const correction = old.length ? collectWithOrigin(s, old, awardOrigin23(s, 'tower', String(waveReached), 'legacy-due')) : {};
    const merged = { ...s, ...correction };
    set({ ...correction, ...applyCombatProgress(merged, waveReached, loot, manual, false),
      ...(old.length ? { lives: towerFinds(s, waveReached, old) } : {}) });
    s.saveNow();
  },

  takeTowerEventReward: (reward, outcome, event) => {
    const state = get();
    const paid = gateLoot(state, { herb: reward.herb?.[1], essence: reward.essence }, state.bestTowerWave);
    const herb = paid.herb ? reward.herb : undefined;
    const deduction = reward.deduction ?? 0;
    const mastery = reward.mastery ? grantCombatTechniqueMastery(state, reward.mastery) : null;
    let activity = { ...state, ...recordCaveClue(state) };
    if (event === 'abandoned_furnace') activity = { ...activity, ...recordDaoActivity(activity, 'alchemy_sage', [{ source: 'combat' }]) };
    if (event === 'star_stele') activity = { ...activity, ...fallingStarClue(activity, 'combat') };
    if (event === 'sword_grave') activity = { ...activity, ...recordDaoActivity(activity, 'gear_soul', [{ source: 'combat' }]) };
    persistPatch({
      ...mastery, daoClues: activity.daoClues, daoPity: activity.daoPity, ownedStarCores: activity.ownedStarCores,
      relicEssence: state.relicEssence + paid.essence,
      spiritStones: state[K_spiritStones] + (reward.stones ?? 0) + paid.stones,
      deductionPoints: state.deductionPoints + deduction,
      deductionPointsEarned: state.deductionPointsEarned + deduction,
      ...(herb ? {
        herbs: { ...state.herbs, [herb[0]]: (state.herbs[herb[0]] ?? 0) + herb[1] },
        discoveredCodex: [...new Set([...state.discoveredCodex, HERB_MAP[herb[0]].codexId])],
      } : {}),
      logs: worldLog('loot', paid.stones ? `奇遇折得灵石 +${paid.stones}。` : outcome, state),
    });
  },

  recordTowerBossDefeat: (wave, manual = false, doubleBreak = false) => {
    const s = get();
    if (s.towerInk.started || !Number.isSafeInteger(wave)) return;
    // Having reached four is not evidence of defeating the fifth king. Older
    // hosts may repair a fifth-floor right only when the attained realm proves it.
    if (wave === 5 && !isBattleActive() && !s.towerManualFirstClears.includes(5) &&
      (getRealmByIndex(s.realmIndex - 1).breakthroughReq.minTowerWave ?? 0) < 5) return;
    const patch = bossDefeat(s, wave, manual, doubleBreak);
    if (!patch) return;
    persistPatch(patch);
  },

  claimLegacyTowerTreasures: () => {
    const state = get();
    const patch = towerRewardUpdate(state, state.towerPeakWave);
    if (!patch) return;
    persistPatch(patch);
  },

  chooseTowerStart: (wave) => {
    const state = get();
    if (wave === state.towerStartWave || (wave !== null && !checkpointUnlocked(wave, state[K_bestTowerWave], towerWorldLimit(state.ascensionCount > 0, state.immortalRank)))) return;
    persistPatch({ towerStartWave: wave });
  },

  rememberSceneIntro: (scene) => {
    const state = get();
    if (scene !== state.activeTab || state.sceneIntrosSeen.includes(scene)) return;
    persistPatch({ sceneIntrosSeen: [...state.sceneIntrosSeen, scene] });
  },

  spendEncounterStones: (cost) => {
    const state = get();
    if (!Number.isSafeInteger(cost) || cost < 0 || state[K_spiritStones] < cost) return false;
    if (cost) set({ spiritStones: state[K_spiritStones] - cost });
    return true;
  },

  imprintBestWave: () => {
    persistPatch((s) => {
      if (s[K_bestTowerWave] <= s.imprintedSweepWave) return s;
      inkSynth.playChime(5);
      return {
        imprintedSweepWave: s[K_bestTowerWave],
        logs: worldLog('info', `成功拓印锁妖塔第 ${s[K_bestTowerWave]} 层战绩，此后新纪录会自动拓印。`, s),
      };
    });
  },

  resumeFromBackground: (hiddenSince) => {
    anchor = undefined
    lastInput = -Infinity
    const state = get();
    if (!Number.isFinite(hiddenSince)) return;
    const local = typeof window === 'undefined' ? null : saveSession;
    const prior = settledWake?.epoch === state[K_saveEpoch] && Math.max(state[K_lastSavedAt], local?.paidThrough() ?? 0) >= settledWake.through ? settledWake : null;
    // An observed new pause is an event, not a wall-clock ID: the same
    // clock face may recur after rollback. A delayed callback without a new
    // pause may not reopen a settled window.
    const pause = typeof document !== 'undefined' && !document.hidden ? local?.pauseStart() : null;
    if (pause == null && prior?.starts.has(hiddenSince)) return;
    const start = Math.max(pause ?? hiddenSince, prior?.through ?? 0, local?.paidThrough(true) ?? 0), end = Date.now();
    if (end <= start) { if (pause != null) local?.endPause(); return; }
    const resumed = resumeCultivation({ ...state, lastSavedAt: start }, end, state.pendingOfflineSummary, isTowerPaused());
    keepMoment(state, withRegularIdle(resumed, (end - start) / 1000), patch => {
      if (patch[K_lastSavedAt] !== undefined) {
        const starts = prior?.starts ?? new Set<number>();
        starts.add(hiddenSince);
        settledWake = { epoch: state[K_saveEpoch], starts, through: end };
      }
      set(patch);
    }, end);
  },

  dismissOfflineSummary: () => set({ pendingOfflineSummary: null }),

  useTimeDewWarp: () => {
    set((s) => {
      if (s.timeDew < 1 || s.timeWarpRemainingSec > MAX_WARP_SECONDS - DEW_SECONDS) return s;
      inkSynth.playChime(4);
      return {
        timeDew: s.timeDew - 1,
        timeWarpRemainingSec: s.timeWarpRemainingSec + DEW_SECONDS,
        logs: worldLog('info', '引动 1 滴【岁月凝露】，加速 900 秒，额外聚灵受本境补灵额度限制。', s),
      };
    });
  },

  simulateOfflineHours: (hours) => {
    persistPatch((s) => {
      const { nextState, summary } = calculateOfflineProgress(s, hours * 3600);
      inkSynth.playBreakthrough();
      return {
        ...nextState,
        ...regularIdleChest(s, summary.effectiveSec),
        pendingOfflineSummary: summary,
      };
    });
  },

  buyDaoUpgrade: (upgradeId) => {
    persistPatch((s) => {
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
  },

  toggleInheritedRelic: (id) => {
    const state = get();
    if (!canInheritRelic(state, id)) return;
    const selected = toggleBagSelection(state.inheritedRelicIds, state.ownedRelics, id, reincarnationBagLimits(state).relics);
    if (!selected) return;
    persistPatch({ inheritedRelicIds: selected, ...clearPlannedGift(state, id) });
  },

  toggleInheritedStarCore: (id) => {
    const state = get();
    const selected = toggleBagSelection(state.inheritedStarCores, state.ownedStarCores, id, reincarnationBagLimits(state).cores);
    if (!selected) return;
    persistPatch({ inheritedStarCores: selected });
  },

  toggleInheritedCurio: (id) => {
    const state = get();
    const selected = toggleBagSelection(state.inheritedCurios, state.ownedCurios, id, reincarnationBagLimits(state).curios);
    if (!selected) return;
    persistPatch({ inheritedCurios: selected });
  },

  chooseInheritedSpiritFire: (id) => {
    const state = get();
    if (id && !state.spiritFires.includes(id)) return;
    persistPatch({ inheritedSpiritFire: id });
  },

  performReincarnation: (trialId = null, calamityLevel = 0) => {
    const state = get();
    if (isBattleActive() || !canReincarnate(state) || !canSelectCalamity(state, calamityLevel) || (trialId && !Object.hasOwn(PRACTICE_TRIAL_MAP, trialId))) return false;
    const next = resetMortalLife(state, createInitialState(Date.now(), Math.random), trialId, calamityLevel, state.nextLifeDoctrine, state.nextProofId);
    const grand = state.grandTowerScale === 600 ? grandLifeDefaults(state) : {};
    const saved = keepMoment(state, { ...next, ...grand, ...newLifeCare(state,next), ...newLifeSelections, saveEpoch: state[K_saveEpoch] + 1,
      logs: [makeLog('prestige', `兵解重修，得 ${next.daoFruits - state.daoFruits} 枚历世道果。请选择本世先天命格。`)] }, set);
    if (saved) inkSynth.playBreakthrough();
    return saved;
  },

  chooseDestiny: (destinyId) => {
    if (!get().pendingDestinyChoices.includes(destinyId)) return;
    persistPatch((s) => ({
      activeDestinyId: destinyId,
      pendingDestinyChoices: [],
      activeTab: 'meridian',
      logs: worldLog('prestige', '先天命格已定，携前世图鉴与护道法宝重踏仙途！', s),
    }));
  },

  rerollDestinyChoices: () => {
    return persistQuote(rerollDestinyChoices(get()));
  },

  designateDestiny: (id) => {
    const state = get();
    const next = designateDestiny(state, id);
    if (!next) return false;
    return persistPatch({ ...next, activeTab: 'meridian',
      logs: worldLog('prestige', `以历世道果钦定命格【${DESTINY_MAP[id].name}】。`, state) });
  },

  assignCloneJob: (slot, job) => {
    const state = get();
    const clones = assignClone(state, slot, job);
    if (!clones) return;
    keepMoment(state, { clones, ...(state.grandTowerScale === 600 && job !== 'idle' &&
      {invitations:{...(state.invitations ?? emptyInvitations()),dispatched:true as const}}), mainQuest: nascentCloneProgress({ ...state, clones }) === 2
      ? rememberQuest(state.mainQuest, 'dispatch_clone') : state.mainQuest }, set);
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
    const seizeDemon = chosen && (decision.choice === 'seize' || decision.choice === 'intimidate')
      ? recordExternalDemonSourcePatch(state, 'auction_seize') : {};
    const sectXp = state.grandTowerScale === 600
      ? grantDaoPracticeExpPatch(state, 'sect_court', DAO_PRACTICE_XP_EVENTS.sect_court.dispatch, 'dispatch')
      : {};
    persistChime({ ...result.nextState, ...seizeDemon, ...market, ...trace, ...sectXp,
      ...(chosen ? { daoEvidence: { ...state.daoEvidence, journeyChoice: true } } : {}), mainQuest: rememberQuest(state.mainQuest, 'journey_letter'), logs: worldLog('loot', result.text, state) }, 4);
  },

  forgeAncientRelic: () => {
    const state = get();
    const forged = forgeFragmentRelic(state);
    if (!forged) return;
    persistPatch({ ...forged, logs: worldLog('loot', '合成古宝【巡天道印】。', state) });
  },

  establishSect: (name) => {
    const state = get();
    const updates = foundSect(state, name);
    if (!updates) return;
    set({ ...updates, logs: worldLog('breakthrough', `开山立宗，【${updates.sect.name}】告成。`, state) });
    inkSynth.playBreakthrough();
    persistWorld();
  },

  recruitSectDisciple: () => {
    const state = get();
    const entry = recruitDisciple(state);
    if (!entry) return;
    const sectXp = state.grandTowerScale === 600
      ? grantDaoPracticeExpPatch(state, 'sect_court', DAO_PRACTICE_XP_EVENTS.sect_court.disciple, 'disciple')
      : {};
    persistPatch({ ...entry.nextState, ...sectXp, logs: worldLog('info', `【${entry.disciple.name}】拜入宗门。`, state) });
  },

  ensureSectRecruitPool: () => {
    const state = get();
    if (state.realmIndex < 6 || !state.sect.name) return;
    if (state.sect.recruitPool && state.sect.recruitPool.length > 0) return;
    const pool = generateRecruitPool(state);
    persistPatch({
      sect: {
        ...state.sect,
        recruitPool: pool,
        freeRecruitRefreshes: state.sect.freeRecruitRefreshes ?? 1,
      },
    });
  },

  refreshSectRecruitPool: (payment, biasRoot) => {
    const state = get();
    const updates = refreshRecruitPool(state, payment, biasRoot);
    if (!updates) return false;
    return persistChime(updates, 2);
  },

  recruitFromSectPool: (uid) => {
    const state = get();
    const entry = recruitFromPool(state, uid);
    if (!entry) return false;
    const tag = (entry.disciple.tier ?? 'inner') === 'inner' ? '列为内门真传' : '入外门执事';
    const sectXp = state.grandTowerScale === 600
      ? grantDaoPracticeExpPatch(state, 'sect_court', DAO_PRACTICE_XP_EVENTS.sect_court.disciple, 'disciple')
      : {};
    return persistChime({ ...entry.nextState, ...sectXp, logs: worldLog('info', `【${entry.disciple.name}】拜入山门，${tag}。`, state) }, 4);
  },

  setSectDiscipleTier: (id, tier) => {
    const state = get();
    if (isBattleActive()) return false;
    const updates = setDiscipleTier(state, id, tier);
    if (!updates) return false;
    const target = state.sect.disciples.find((d) => d.id === id);
    return persistChime({
      ...updates,
      logs: worldLog('info', `【${target?.name ?? '弟子'}】${tier === 'inner' ? '晋升内门真传' : '退居外门执事'}。`, state),
    }, tier === 'inner' ? 4 : 2);
  },

  dismissSectDisciple: (id) => {
    const state = get();
    if (isBattleActive()) return false;
    const res = dismissDisciple(state, id);
    if (!res) return false;
    const giftNote = res.refundFaith > 0 || res.refundStones > 0
      ? `，临行留奉${res.refundFaith > 0 ? `香火 +${res.refundFaith}` : ''}${res.refundFaith > 0 && res.refundStones > 0 ? '、' : ''}${res.refundStones > 0 ? `灵石 +${res.refundStones}` : ''}`
      : '';
    return persistChime({
      ...res.nextState,
      logs: worldLog('info', `【${res.disciple.name}】拜别山门、放归红尘${giftNote}。`, state),
    }, 1);
  },

  autoAssignSectOuter: () => {
    const state = get();
    const sect = autoAssignOuterDisciples(state);
    if (!sect) return false;
    return persistChime({ sect, logs: worldLog('info', '已按灵根与天赋重新统筹外门四堂差事。', state) }, 3);
  },

  rerollSectDiscipleTrait: (id, newTrait) => {
    const state = get();
    if (isBattleActive()) return false;
    const updates = applyDiscipleTraitReroll(state, id, newTrait);
    if (!updates) return false;
    const target = state.sect.disciples.find((d) => d.id === id);
    const note = newTrait ? `【${target?.name ?? '弟子'}】道心洗炼有成，重悟新天赋。` : `【${target?.name ?? '弟子'}】洗髓问心，仍守本心不变。`;
    return persistChime({ ...updates, logs: worldLog('info', note, state) }, newTrait ? 5 : 2);
  },

  assignDiscipleJob: (id, job) => {
    const sect = assignDisciple(get(), id, job);
    if (!sect) return;
    persistPatch({ sect });
  },

  infuseSectDisciple: (id) => {
    const updates = infuseDisciple(get(), id);
    if (!updates) return;
    persistChime(updates, 5);
  },

  dispatchVeinExpedition: (veinId, discipleId) => {
    const state = get();
    if (state.sectTournament?.status === 'active' || isBattleActive()) return;
    const sect = startExpedition(state, veinId, discipleId);
    if (!sect) return;
    persistPatch({ sect });
  },

  setSectLesson: (id, choice) => {
    const state = get();
    if (!sectTeachingUnlocked(state) || isBattleActive() || state.ascensionTrial ||
      !sectEntrants(state).some((disciple) => disciple.id === id)) return false;
    const lesson = { ...state.sectTeaching[id] };
    const patch: Partial<GameState> = {};
    if (choice.kind === 'art') {
      const art = teachableSectArts(state).find(({ techniqueId }) => techniqueId === choice.id);
      if ((choice.id && !art) || (art && lesson.art?.techniqueId === art.techniqueId && !lesson.art.steleId)) return false;
      const pages = state.sectLegacySupplies.pages;
      if (art && pages > 0) {
        patch.sectLegacySupplies = { ...state.sectLegacySupplies, pages: pages - 1 };
        lesson.practiceSec = (lesson.practiceSec ?? 0) + 180;
      }
      lesson.art = art;
    } else if (choice.kind === 'stele') {
      const stele = state.sectSteles.find(({ id: steleId, lifeNumber }) => steleId === choice.id && lifeNumber <= state.reincarnationCount);
      if (!stele || lesson.art?.steleId === stele.id) return false;
      lesson.art = { ...stele.art, steleId: stele.id };
      if (!lesson.studiedStele) {
        lesson.practiceSec = (lesson.practiceSec ?? 0) + 180;
        lesson.studiedStele = true;
      }
    } else if (choice.kind === 'relic') {
      const relicId = choice.id;
      if (relicId && !sectGiftCandidates(state).includes(relicId)) return false;
      if (relicId) {
        const slots = { ...state.equippedBySlot };
        for (const slot of Object.keys(slots) as EquipmentSlot[]) if (slots[slot] === relicId) slots[slot] = null;
        Object.assign(patch, equipmentPatch(slots), clearPlannedGift(state, relicId), {
          inheritedRelicIds: state.inheritedRelicIds.filter((relic) => relic !== relicId),
          epochInheritance: state.epochInheritance?.kind === 'relic' && state.epochInheritance.id === relicId ? null : state.epochInheritance,
          boundSwordSpirits: Object.fromEntries(Object.entries(state.boundSwordSpirits).filter(([relic]) => relic !== relicId)),
        });
      }
      lesson.relicId = relicId ?? undefined;
    } else if (choice.kind === 'supply') {
      const { supply } = choice;
      if (supply && !sectSupplyChoices(state).some(({ kind, id }) => kind === supply.kind && id === supply.id)) return false;
      lesson.supply = supply ?? undefined;
    }
    return persistPatch({ ...patch, sectTeaching: { ...state.sectTeaching, [id]: lesson } });
  },

  inscribeDiscipleStele: (id) => {
    const state = get();
    const disciple = sectEntrants(state).find((member) => member.id === id);
    if (isBattleActive() || !disciple || !canInscribeSectStele(state, disciple)) return false;
    return persistPatch({ sectSteles: [...state.sectSteles, inscribeSectStele(state, disciple)] });
  },

  claimAncestralSupplies: () => {
    return persistQuote(claimSectLegacy(get()));
  },

  toggleSectLegacyElder: (id) => {
    const state = get();
    const elders = state.sectLegacyElders;
    if (!sectLegacyElderChoices(state).some((stele) => stele.id === id) || (!elders.includes(id) && elders.length >= 2)) return false;
    return persistPatch({ sectLegacyElders: elders.includes(id) ? elders.filter((elder) => elder !== id) : [...elders, id] });
  },

  startSectMeet: (kind, veinId) => {
    const state = get();
    if (isBattleActive() || !['regular', 'champion', 'challenge'].includes(kind) || !canStartSectTournament(state, kind, veinId)) return false;
    return persistPatch({ sectTournament: createSectTournament(kind, veinId) });
  },

  playSectExchange: (ids, tactic, stratagem) => {
    const state = get();
    const meet = state.sectTournament;
    if (isBattleActive() || meet?.status !== 'active' || !Object.hasOwn(SECT_TACTICS, tactic) || !Object.hasOwn(SECT_STRATAGEMS, stratagem)) return false;
    const entrants = sectEntrants(state);
    const lineup = ids.flatMap((id) => entrants.filter((disciple) => disciple.id === id));
    if (!meet.bout && (lineup.length !== (meet.results.length === 1 ? 3 : 1) || new Set(ids).size !== lineup.length ||
      (meet.kind !== 'challenge' && meet.results.length === 0 && ids[0] !== state.chiefDiscipleId))) return false;
    const frozen = meet.bout ? { sectTournament: meet } : prepareSectBout(state, meet, lineup);
    return persistPatch({ ...frozen, ...settleSectExchange({ ...state, ...frozen }, frozen.sectTournament, tactic, stratagem) });
  },

  forfeitSectMeet: () => {
    const state = get();
    if (state.sectTournament?.status !== 'active') return false;
    return persistPatch(finishMeet(state, state.sectTournament, false));
  },

  commitSectRts: (launch) => {
    const state = get();
    if (sectRtsTransactions.has(launch) || state.sectTournament?.status === 'active' ||
      (launch.supply && !sectSupplyUses(state, launch.supply))) return false;
    sectRtsTransactions.set(launch, state[K_saveEpoch]);
    if (launch.supply) {
      persistPatch(spendSectSupplies(state, [launch.supply]));
    }
    return true;
  },

  finishSectRts: async (launch, outcome) => {
    const state = get();
    if (sectRtsTransactions.get(launch) !== state[K_saveEpoch]) return false;
    sectRtsTransactions.delete(launch);
    const updates = settleSectRts(state, launch, outcome);
    if (!updates) return false;
    const rewards = {
      faith: Math.max(0, (updates.sect?.faith ?? state.sect.faith) - state.sect.faith),
      stones: (updates[K_spiritStones] ?? state[K_spiritStones]) - state[K_spiritStones],
      points: Math.max(0, (updates.talentPoints ?? state.talentPoints) - state.talentPoints),
      curio: updates.ownedCurios?.find((id) => !state.ownedCurios.includes(id)),
      upset: outcome.won && launch.mode !== 'drill' && launch.daoGap > 0,
      rivalSeal: updates.sectRts?.clearedRivalSects.find((id) => !state.sectRts.clearedRivalSects.includes(id)),
    };
    if (outcome.won) {
      if (state.grandTowerScale === 600 && launch.mode === 'conquest') {
        Object.assign(updates, grantFirstProof(state, 'sect_court', [launch.veinId]));
      }
      const action = { conquest: '弟子挂帅，夺得', defense: '护宗告捷，守住', rival: '叩山告捷，攻破', drill: '演武过关' }[launch.mode];
      const honor = rewards.upset ? '以弱胜强 · 越阶破宗。' : '';
      updates.logs = worldLog('loot', `${action}【${rtsMapName(launch.mapId)}】。${honor}`, state);
    }
    set(updates);
    persistWorld();
    return rewards;
  },

  manifestSectAvatar: () => {
    const state = get();
    const updates = manifestAtVein(state, computeDerivedStats(state));
    if (!updates) return;
    set({ ...updates, logs: worldLog('loot', `法相降临，夺得【${VEIN_MAP[state.sect.expedition!.veinId].name}】。`, state) });
    inkSynth.playBreakthrough();
    persistWorld();
  },

  withdrawSectExpedition: () => {
    const state = get();
    if (!state.sect.expedition) return;
    persistPatch({ sect: { ...state.sect, expedition: null } });
  },

  beginRefinement: (relicId, tierId, payment) => {
    const state = get();
    if (isSectRelicGifted(state, relicId)) return;
    const updates = startRefining(state, relicId, tierId, payment);
    if (!updates) return;
    persistChime(updates, 1);
  },

  defendRefinement: (guard) => {
    const updates = guardRefining(get(), guard);
    if (!updates) return;
    persistChime(updates, 3);
  },

  dismissRefinementResult: () => set({ refiningResult: null }),

  chooseEpochInheritance: (choice) => {
    const state = get();
    if (state.ascensionTrial || (state.realmIndex < MAHAYANA_REALM_INDEX && !state.ascensionCount) ||
      (choice && !validEpochInheritance(state, choice))) return;
    persistPatch({ epochInheritance: choice, ...(choice?.kind === 'relic' && clearPlannedGift(state, choice.id)) });
  },

  beginAscension: () => {
    const state = get();
    const trial = startAscension(state);
    if (!trial) return false;
    return persistChime({ ascensionTrial: trial }, 1);
  },

  defendAscension: (guard) => {
    const defense = guardAscension(get(), guard);
    if (!defense) return;
    persistChime(defense, 3);
  },

  dismissAscensionResult: () => set({ ascensionResult: null, realmCelebration: null }),

  beginMortalEpoch: (trialId = null, calamityLevel = 0) => {
    const state = get();
    if (isBattleActive()) return false;
    const next = returnToMortalRealm(state, createInitialState(Date.now(), Math.random), trialId, calamityLevel, state.nextLifeDoctrine, state.nextProofId);
    if (!next) return false;
    const grand = state.grandTowerScale === 600 ? grandLifeDefaults(state) : {};
    return keepMoment(state, { ...next, ...grand, ...newLifeCare(state,next), ...newLifeSelections, saveEpoch: state[K_saveEpoch] + 1,
      logs: [makeLog('prestige', `重入凡尘，得 ${next.daoFruits - state.daoFruits} 枚历世道果。请选择本世先天命格。`)] }, set);
  },

  learnImmortalTalent: (id) => {
    const state = get();
    const upgrades = buyImmortalTalent(state, id);
    if (!upgrades) return false;
    return persistChime({ ...upgrades, logs: worldLog('prestige', `铭入上界天赋【${IMMORTAL_TALENT_MAP[id].name}】。`, state) }, 5);
  },

  saveNow: () => {
    const current = get();
    const collection = reconcileCurios(current);
    if (collection.discoveredCodex !== current.discoveredCodex || collection.ownedCurios !== current.ownedCurios) set(collection);
    const state = get();
    if (typeof window === 'undefined' || state.saveStatus === 'stale') return;
    const wall = Date.now();
    if (typeof document !== 'undefined' && document.hidden) saveSession.pause(wall);
    const now = Math.max(wall, state[K_lastSavedAt], saveSession.paidThrough());
    const saveStatus = saveSession.write(serializeSave(state, now));
    if (saveStatus === 'ready') set({ lastSavedAt: now, saveStatus });
    else if (saveStatus !== state.saveStatus || state.alchemy.order)
      set({ saveStatus, ...(state.alchemy.order && {alchemy:stopWarm(state.alchemy,'save')}) });
  },

  exportSaveBase64: () => {
    const s = get();
    return encodeSave(serializeSave(s, Math.max(Date.now(), s[K_lastSavedAt], saveSession.paidThrough())));
  },

  importSaveBase64: (code) => {
    const validated = readGameBackup(code)?.state;
    if (!validated) return false;
    const resumed = resumeSnapshot(validated);
    if (!resumed) return false;
    const next = withRegularIdle(resumed, (resumed.lastSavedAt - validated.lastSavedAt) / 1000);
    const saveStatus = saveSession.write(serializeSave(next, next[K_lastSavedAt]), true);
    if (saveStatus !== 'ready') {
      set({ saveStatus });
      return false;
    }
    inkSynth.enabled = next.soundEnabled;
    set({ ...OPTIONAL_GAME_STATE_RESET, ...next, ...newArchiveSelections, saveEpoch: get()[K_saveEpoch] + 1, saveStatus: 'ready' });
    return true;
  },

  hardReset: () => {
    const wasGrand = get().grandTowerScale === 600;
    const base = createInitialState();
    const initial = wasGrand ? { ...base, ...grandLifeDefaults(), alchemy:manualKiln(base.alchemy), caveCare:manualGarden() } : base;
    const saveStatus = saveSession.write(serializeSave(initial), true);
    if (saveStatus !== 'ready') return set({ saveStatus });
    inkSynth.enabled = initial.soundEnabled;
    set({ ...OPTIONAL_GAME_STATE_RESET, ...initial, ...newArchiveSelections, saveStatus: 'ready', saveEpoch: get()[K_saveEpoch] + 1 });
  },
  };
});

// Keep the startup/view contract incapable of calling a constructor before
// its module is loaded. In particular, tower combat needs no arena/school duel.
type World = Omit<Session, Extract<keyof GameActions, `create${string}`>>;
export const useWorldStore: {
  (): World;
  <T>(select: (state: World) => T): T;
  getState(): World;
  setState(patch: Partial<World>): void;
} = store;
