import { afterDissolution, clearPlannedGift, markSignatures, towerFinds } from '../engine/chronicle/livesCarry';
import { readGameBackup } from '../engine/historicalSave';
import { towerActions, type TowerActions } from './towerActions';
import { closedDaoTrial, settleClosedDaoTrial, swordTombBoonChoices, type ClosedDaoTrial } from '../engine/daoExamEngine';
import { bindSwordSpirit, swordCombat, toggleGrimoire } from '../engine/swordDaoEngine';
import { SWORD_GRIMOIRE, SWORD_SPIRITS, type SwordGrimoireId, type SwordSpiritId } from '../data/swordDao';
import type { GauntletBoonId } from '../data/arena';
import { bossInsightBonuses, buyBossInsight, buySinkLevels, canSetRetreatIntent, combinePills, refinePills, tributePills, type LevelSink } from '../engine/sinkEngine';
import { meetsPathRequirements } from '../engine/attentionEngine';
import { noteChestRedemption } from '../engine/returnLedger/boundary';
import { exchangeTravelMemoirs } from '../engine/cloneEngine';

import { type ChestFocus, type RetreatIntentId } from '../types/game';
import { availableDaoProofs, carriesUnusedProof, unlockCarriedProof } from '../engine/daoInheritanceEngine';
import { advanceDaoTier, daoTier, recordDaoActivity, mainTechniqueCombos, verifyDaoClue, verifyWeaponClue, witnessedDaoClue, fallingStarClue, FUSION_PROOFS, type DaoCombatMoment } from '../engine/daoLadderEngine';
import { DAO_LADDER } from '../data/daoLadder';
import type { GearSetId } from '../data/gearSets';
import type { TowerEventReward } from '../data/towerEvents';
import { toggleActiveSingularity } from '../engine/singularityEngine';
import { marketTokenMultiplier, singularityActive } from '../data/singularities';
import { canInscribe, finishKiln, takeOverWarmBatch, manualAlchemyProof, mutationTrialBatch, stabilizeFirstFire, successfulBrews } from '../engine/alchemyEngine';
import { alchemyExperimentsUnlocked, alchemyFireUnlocked, caveWondersUnlocked, gearCombosUnlocked, gearReforgeUnlocked, starFusionUnlocked } from '../engine/progressionUnlocks';
import { KARMA_REALM_MAP, type KarmaRealmId } from '../data/karmaRealms';
import { ARENA_GAUNTLET, ARENA_MASTER_MAP, ARENA_UNLOCK_REALM, arenaGauntletOpponents, type ArenaPactId, type MasterId } from '../data/arena';
import {
  activeArenaPacts, applyArenaPacts, arenaMasterUnlocked, battlePower, duelPlayerStats, duelPrimaryStyle,
  gauntletReward, recordMasterVictory,
} from '../engine/arenaRules';
import type { ArenaGauntlet, GauntletMode } from '../engine/arenaEngine';
import type { StoryChapterId, HeartChoice } from '../data/mainQuest';
import type { SideQuestId } from '../data/sideQuests';
import { getTowerSegment, specialTowerFloor } from '../data/roguelike';
import type { GreaterMeridianRoute } from '../data/meridians';
import type { CurioId, SynthesisRecipeId } from '../data/curios';
import { claimCodexMilestone, displayCurio, grantCurio, reconcileCurios, synthesizeRecipe } from '../engine/curioEngine';
import type { EquipmentSlot } from '../data/gearSets';
import { activeGearSets, equipRelicSlot, equipmentPatch, gearSlots } from '../engine/gearSetEngine';
import type { ConstellationId } from '../data/constellations';
import { TOWER_STAR_CORES, type StarCoreId } from '../data/starCores';
import { grantStarCore, lightConstellation, setConstellationActive, socketStarCore } from '../engine/constellationEngine';
import { COMBAT_FORMS, type CombatFormId } from '../engine/combat/combatForm';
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
import { daoUpgradeCost, DAO_UPGRADE_MAP, destinyBonuses, DESTINY_MAP } from '../data/destinies';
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
import { evaluatePillConsume, furnaceDanger, SUPPRESSION_THRESHOLD, fireSpiritRefund, alchemyPrivileges, canSuppress, collectSpiritFire, creditAlchemyResult, isKnownRecipe, startAlchemyBatch, startExperiment,
  purifyAlchemyResult, suppressedAlchemyResult, suppressionCost } from '../engine/alchemyEngine';
import { buildCaveCell, captureCaveBlueprint, restoreCaveBlueprint } from '../engine/caveBlueprint';
import { advanceAscension, buyImmortalTalent, completeAscension, guardAscension, recordAbyssProgress, returnToMortalRealm,
  rollUpperRelic, startAscension, validEpochInheritance } from '../engine/ascensionEngine';
import { addSchoolBazaarSlot, buyBazaarSlot, createBazaarState, rerollBazaar, syncTycoonOddity, toggleLockBazaarSlot } from '../engine/bazaarEngine';
import { drawTreasurePool, exchangeHeavenShards, setTreasureUp } from '../engine/gachaEngine';
import { tendCave, type CaveCareAction, infusionCost, canPlantHerb, herbSeedPrice } from '../engine/farmEngine';
import { planCaveTemplate, type CaveTemplateId } from '../engine/caveAdvisor';
import { caveOccupants, cavePositionKey, expandCave, moveCaveFootprint, withPlacement } from '../engine/caveFootprint';
import { caveBuildPayment, caveDemolitionRefund, caveUpgradeCost, createStarterCaveGrid, evaluateGameCave, recordCaveClue, recordCaveProof } from '../engine/caveGrid';
import { creditDaoEssence, learnLaw, pocketEssence, toggleLaw, recordLawProof } from '../engine/lawEngine';
import { assignClone, forgeFragmentRelic, resolveJourney } from '../engine/cloneEngine';
import type { CloneJob, DiscipleJob, DiscipleTier, EpochInheritance, JourneyDecision, SectRoot, SectSupply, SectTactic, SectTournament } from '../types/longLife';
import { calamityTokenReward, canSelectCalamity, clearedCalamityLevel, karmaBattleProfile, karmaRealmStatus, recordKarmaVictory } from '../engine/karmaEngine';
import { computeDerivedStats } from '../engine/modifierEngine';
import { createInitialState, encodeSave, makeLog, resumeCultivation, serializeSave } from '../engine/saveEngine';
import { checkpointUnlocked, towerWorldLimit } from '../engine/combat/runRules';
import { towerMilestoneAt } from '../engine/towerProgress';
import { canLearnTechnique, breakthroughReserve, DEW_SECONDS, MAX_WARP_SECONDS, meditationSeconds, myriadDeduce, settleCultivation, temperBody, type InvestmentFraction } from '../engine/progressionEngine';
import { placePocketCore, sealPocketCosmos, stowPocketCore } from '../engine/pocketCosmosEngine';
import { chooseStoryPath, claimSideQuestStage, recordStoryVictory, storyChapterView, fixedRewardReady, fixedRewardPatch, rememberCaveGeneration, rememberPillBrewed, rememberQuest, rememberTechnique, nascentCloneProgress } from '../engine/questEngine';
import { advanceIdleProduction, calculateOfflineProgress, redeemLongevityChests } from '../engine/offlineEngine';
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
import { advancePaidRefining, openImportedClock } from '../engine/returnLedger/strike';
import { guardRefining, startRefining, swordThunderExamOffer } from '../engine/refiningEngine';
import type { RefiningPayment } from '../engine/refiningEngine';
import { activePracticeTrial, completePracticeTrial, techniqueSlots } from '../engine/trialEngine';
import { canInheritRelic, canReincarnate, canReturnToMortalRealm, designateDestiny, reincarnationBagLimits, rerollDestinyChoices,
  resetMortalLife } from '../engine/prestigeEngine';
import {
  advanceTribulation,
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
    logs: [makeLog('prestige', `完成天道试炼【${completion.trial.name}】。永久获得${completion.trial.rewardText}。`), ...next.logs].slice(0, 40),
  };
}

function finishBreakthrough(state: GameState, insight: number, lateGuards = 0, hp = 0): Partial<GameState> {
  const current = getRealmByIndex(state.realmIndex);
  const next = getRealmByIndex(state.realmIndex + 1);
  const grade = next.id === 'golden_core_1'
    ? gradeGoldenCore(state, evaluateGameCave(state).hasFiveElementCycle, insight, lateGuards, hp)
    : state.goldenCoreGrade;
  const foundationGain = next.tribulation ? 1 + Math.min(6, Math.floor(insight / 3)) : 0;
  const coreMessage = next.id === 'golden_core_1' ? ` 凝成【${grade}品金丹】！` : '';
  const patch = withPracticeTrial(state, {
    realmIndex: next.index,
    ...(next.index === 6 ? { maxCalamityCleared: clearedCalamityLevel(state) } : {}),
    realmSubStage: isGreaterPass(state.realmIndex) ? 0 : state.realmSubStage,
    ...talentPointGrant(state, realmTalentMilestones(next.index) - realmTalentMilestones(state.realmIndex)),
    goldenCoreGrade: grade,
    ...breakthroughReserve(state),
    spiritStones: state.spiritStones - (current.breakthroughReq.spiritStones ?? 0),
    unlockedSystems: Array.from(new Set([...state.unlockedSystems, ...next.unlocksSystems])),
    ...(!state.unlockedSystems.includes('market') && next.unlocksSystems.includes('market') && { bazaar: createBazaarState(Math.random, next.index) }),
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
    state.ascensionMirrorCleared || !meetsPathRequirements(state)) return null;
  return heartDemonChallenger(state.realmIndex, duelPrimaryStyle(state));
}

function combatProgress(state: GameState, waveReached: number, loot: CombatLoot, manual: boolean): Partial<GameState> {
  return applyCombatProgress(state, waveReached, loot, manual, true);
}

function applyCombatProgress(state: GameState, waveReached: number, loot: CombatLoot, manual: boolean, ticket: boolean): Partial<GameState> {
  const herbs = { ...state.herbs };
  const discovered = new Set(state.discoveredCodex);
  for (const id of loot.newCodexIds) if (CODEX_MAP[id]) discovered.add(id);
  for (const [id, count] of Object.entries(ticket && waveReached === state.bestTowerWave + 1
    ? targetTowerGathering(waveReached, loot.herbs) : loot.herbs)) {
    const herb = HERB_MAP[id];
    if (!herb || (herb.upperRealm && !state.ascensionCount)) continue;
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
  const progress = {
    ...recordAbyssProgress(state, waveReached),
    bestTowerWave: Math.max(state.bestTowerWave, waveReached),
    ...followImprint(state, waveReached),
    towerAuto: followManualTowerClear(state.towerAuto, waveReached, towerWorldLimit(state.ascensionCount > 0, state.immortalRank)),
    ...talentPointGrant(state, Math.max(0, towerTalentMilestones(waveReached) - towerTalentMilestones(state.bestTowerWave))),
    towerPeakWave: Math.max(state.towerPeakWave, waveReached),
    lifeManualTowerWave: manual ? Math.max(state.lifeManualTowerWave, waveReached) : state.lifeManualTowerWave,
    spiritStones: state.spiritStones + loot.spiritStones,
    relicEssence: state.relicEssence + settlement.essence,
    immortalSeekTokens: state.immortalSeekTokens + (special && floor === 'twin_kings' ? calamityTokenReward(2 * marketTokenMultiplier(state), state.calamityLevel) : 0),
    daoEssence: creditDaoEssence(state.daoEssence, loot.daoEssence ?? 0),
    herbs,
    ...equipment,
    ...(relicDrops.length && { lives: towerFinds(state, waveReached, relicDrops) }),
    ...firstClear,
    logs: logs.slice(0, 40),
  };
  return withPracticeTrial(state, { ...progress, ...reconcileCurios({ ...state, ...progress }, [], waveReached) });
}

function bossDefeat(state: GameState, wave: number, manual: boolean, doubleBreak: boolean, nativeTicket = false): Partial<GameState> | undefined {
  if (wave <= 0 || wave % TOWER_BOSS_INTERVAL !== 0 || wave > state.bestTowerWave + 1) return;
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
      spiritStones: (patch?.spiritStones ?? state.spiritStones) + (11 + 3 * wave) * (wave >= 40 ? 2 : 1),
      goldenCoreCombatProof: state.goldenCoreCombatProof || wave === 25 && doubleBreak,
    } : {}),
    ...(newSets.length ? { daoEvidence: { ...state.daoEvidence, bossSets: [...new Set([...(state.daoEvidence.bossSets ?? []), ...newSets])] } } : {}),
    ...cleaver,
    ...(cleaver ? { logs: [makeLog('loot', '锁妖塔第 5 层 · 斩获【玄铁重刀】！'), ...(patch?.logs ?? state.logs)].slice(0, 40) } : {}),
    ...(rekindleLotus ? collectSpiritFire(state, 'lotus') : {}),
    ...(core ? { ownedStarCores: grantStarCore(state, core) } : {}),
    ...(firstBossDefeat ? { towerTokenWave: wave, immortalSeekTokens: state.immortalSeekTokens + calamityTokenReward(marketTokenMultiplier(state), state.calamityLevel) } : {}),
  };
}

export interface GameActions extends TowerActions {
  chronicleAction: (resolve: (state: GameState) => Partial<GameState> | null) => boolean;
  advanceDaoTier: (id: SingularityId) => boolean;
  createClosedDaoDuel: (trial: ClosedDaoTrial, options?: DuelOptions) => DuelEngine | null;
  beginSwordThunderExam: () => boolean;
  chooseSwordTombBoon: (id: GauntletBoonId) => boolean;
  bindSwordSpirit: (relic: string, spirit: SwordSpiritId | null) => boolean;
  toggleGrimoire: (id: SwordGrimoireId) => boolean;
  toggleSwordBreaker: () => boolean;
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
  openLongevityChest: (all?: boolean, focus?: ChestFocus) => LongevityChestRewards | null;
  claimMainQuest: (id: MainQuestId) => boolean;
  settleQuestReward: (request: RewardRequest, expectedEpoch?: number) => Promise<RewardPreview>;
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
// The handle is a consumed wake, not a general save timestamp: players can
// autosave during a still-agreed absence. Never fence an unpaid/failed wake.
let settledWake: { epoch: number; since: number; through: number } | undefined;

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

// Resolve the live snapshot at the same point as the action's original call.
// A single trigger keeps repeated save call sites out of the cold bundle.
function persistWorld(get: () => Session) {
  get().saveNow();
}

// Materialize a consequential choice only after this tab still owns the save.
// The lazy chronicle obtains exactly one snapshot; JSON never supplies code here.
function keepMoment(s: Session, patch: Partial<GameState & GameSession>, set: (value: Partial<Session>) => void) {
  if (typeof window === 'undefined') {
    set(patch);
    return true;
  }
  // A successful write cannot rewind an already settled wake after a wall-clock correction.
  const lastSavedAt = Math.max(Date.now(), s.lastSavedAt, patch.lastSavedAt ?? 0);
  const saveStatus = saveSession.write(serializeSave({ ...s, ...patch }, lastSavedAt));
  if (saveStatus !== 'ready') {
    set({ saveStatus });
    return false;
  }
  set({ ...patch, lastSavedAt, saveStatus });
  return true;
}
// All three reward actions share the existing durable writer.
function questRewardActions(get: () => Session, set: (patch: Partial<Session>) => void) {
  function commit(patch: Partial<GameState>, step?: MainQuestStep) {
    const s = get();
    if (step) patch.logs = [makeLog('loot', `仙途已成【${step.title}】 · ${questRewardLabel(step.reward)}。`), ...s.logs].slice(0, 40);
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
    settleQuestReward(request: RewardRequest, epoch = get().saveEpoch) {
      // Read after loading: never settle from the snapshot that rendered a button.
      return import('../engine/chapterRewards').then(({ settleRewardNow }) => settleRewardNow(get(), request, epoch, commit));
    },
  };
}
const store = create<Session>((set, get) => {
  // Keep the existing set → attempt save order and action return semantics.
  // This is not an atomic writer; consequential receipts still use keepMoment.
  function persistPatch(patch: Partial<Session>): true {
    set(patch);
    persistWorld(get);
    return true;
  }
  return {
  ...loaded.state,
  ...questRewardActions(get, set),
  ...towerActions(get, set, combatProgress, (s,w,m,b) => bossDefeat(s,w,m,b,true)),
  nextLifeDoctrine: 'free',
  nextProofId: null,
  saveStatus: loaded.saveStatus,
  saveEpoch: 0,
  lastHarvest: '', trackedGearSetId: null,

  chronicleAction: (resolve) => {
    const s = get();
    if (isBattleActive() || s.tribulation || s.ascensionTrial || s.refiningTrial || s.pendingDestinyChoices.length) return false;
    const patch = resolve(s);
    return !!patch && keepMoment(s, patch, set);
  },

  setRetreatIntent: (retreatIntent) => {
    if (!canSetRetreatIntent(get(), retreatIntent)) return;
    set({ retreatIntent });
    persistWorld(get);
  },
  investSink: (id, milestone) => {
    const patch = buySinkLevels(get(), id, milestone);
    if (!patch) return;
    set(patch);
    persistWorld(get);
  },
  combineBasePills: (id, battlePillId) => {
    const patch = combinePills(get(), id, battlePillId);
    if (!patch) return;
    set(patch);
    persistWorld(get);
  },
  refineBasePills: (id) => {
    const patch = refinePills(get(), id);
    if (!patch) return;
    set(patch);
    persistWorld(get);
  },
  tributeBasePills: (id, discipleId) => {
    const patch = tributePills(get(), id, discipleId);
    if (!patch) return;
    set(patch);
    persistWorld(get);
  },
  studyBoss: (target, index) => {
    const patch = buyBossInsight(get(), target, index);
    if (!patch) return;
    set(patch);
    persistWorld(get);
  },
  spendBossBreakStacks: (stacks) => {
    set((state) => ({ bossBreakStacks: Math.max(0, state.bossBreakStacks - stacks) }));
    persistWorld(get);
  },
  exchangeMemoirs: (reward) => {
    const patch = exchangeTravelMemoirs(get(), reward);
    if (!patch) return;
    set(patch);
    persistWorld(get);
  },

  tick: (dtSec) => {
    if (!Number.isFinite(dtSec) || dtSec <= 0) return;
    const currentRescue = get().rescueEvent;
    const previousTrial = get().tribulation;
    set((before) => {
      const inheritance = unlockCarriedProof(before);
      const next = { ...before, ...inheritance };
      return { ...inheritance, ...advanceIdleProduction(next, dtSec, isTowerPaused()) };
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
      if (outcome !== 'waiting') persistWorld(get);
      return;
    }
    if (state.refiningTrial) {
      const { nextState, result, struck } = advancePaidRefining(state, dtSec);
      if (result) {
        const affix = result.inscription ? INSCRIPTION_MAP[result.inscription.id].name : null;
        set({ ...nextState, refiningResult: result,
          logs: [makeLog(affix || result.daoProof ? 'loot' : 'info', result.daoProof ? '亲承九雷，获得剑道承雷凭证。' : affix ? `【${RELIC_MAP[result.relicId].name}】铭刻天劫词条【${affix}】。`
            : `【${RELIC_MAP[result.relicId].name}】淬宝未成。`), ...state.logs].slice(0, 40),
        });
        if (affix || result.daoProof) inkSynth.playBreakthrough();
        else inkSynth.playThunder();
      } else {
        set(nextState);
        if (struck) inkSynth.playThunder();
      }
      if (struck) persistWorld(get);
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
    persistWorld(get);
  },

  trackDao: (id) => {
    set({ trackedDaoId: id, tracking: id ? 'dao' : 'main' });
    persistWorld(get);
  },

  advanceDaoTier: (id) => {
    const state = get();
    if (isBattleActive() || !Object.hasOwn(DAO_LADDER, id) || state.refiningTrial || state.tribulation || state.ascensionTrial) return false;
    const patch = advanceDaoTier(state, id);
    if (!patch) return false;
    const next = { ...state, ...patch };
    const tier = daoTier(next, id);
    set({ ...patch, bazaar: id === 'market_tycoon' && tier === 4 ? syncTycoonOddity(next) : state.bazaar,
      logs: [makeLog('breakthrough', `大道破壁【${DAO_LADDER[id].tiers[tier - 1][0]}】。`), ...state.logs].slice(0, 40) });
    if (tier === 4) inkSynth.playSingularityAwaken();
    else inkSynth.playBreakthrough();
    persistWorld(get);
    return true;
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
        if (current.saveEpoch === state.saveEpoch) {
          const patch = settleClosedDaoTrial(current, trial, encounter, result);
          if (patch) {
            set(patch);
            persistWorld(get);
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
    const patch = startRefining(state, offer.relicId, 'silver', 'stones', Math.random, true);
    if (!patch) return false;
    return persistPatch(patch);
  },

  chooseSwordTombBoon: (id) => {
    const state = get();
    if (isBattleActive() || !swordTombBoonChoices(state).includes(id)) return false;
    set({ swordTrials: { ...state.swordTrials, tombBoons: [...state.swordTrials.tombBoons, id] } });
    persistWorld(get);
    return true;
  },

  bindSwordSpirit: (relic, spirit) => {
    const state = get();
    if (isBattleActive() || (spirit !== null && !Object.hasOwn(SWORD_SPIRITS, spirit))) return false;
    const boundSwordSpirits = bindSwordSpirit(state, relic, spirit);
    if (!boundSwordSpirits) return false;
    set({ boundSwordSpirits, ...(spirit ? { tamedSwordSpirits: [...new Set([...state.tamedSwordSpirits, spirit])] } : {}) });
    persistWorld(get);
    return true;
  },

  toggleGrimoire: (id) => {
    if (isBattleActive() || !Object.hasOwn(SWORD_GRIMOIRE, id)) return false;
    const equippedGrimoire = toggleGrimoire(get(), id);
    if (!equippedGrimoire) return false;
    set({ equippedGrimoire });
    persistWorld(get);
    return true;
  },

  toggleSwordBreaker: () => {
    const state = get();
    if (isBattleActive() || (!state.swordBreakerStance &&
      !swordCombat({ ...state, swordBreakerStance: true }, activeGearSets(state)).breaker)) return false;
    set({ swordBreakerStance: !state.swordBreakerStance });
    persistWorld(get);
    return true;
  },

  toggleActiveSingularity: (id) => {
    const state = get();
    if (isBattleActive()) return false;
    const activeSingularities = toggleActiveSingularity(state, id);
    if (!activeSingularities) return false;
    set({ activeSingularities, bazaar: id === 'market_tycoon'
      ? syncTycoonOddity({ ...state, activeSingularities }) : state.bazaar });
    persistWorld(get);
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
      persistWorld(get);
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
    persistWorld(get);
    return true;
  },

  lightConstellation: (id) => {
    const next = lightConstellation(get(), id);
    if (!next) return false;
    return persistPatch(next);
  },

  setConstellationActive: (id, active) => {
    if (isBattleActive()) return false;
    const next = setConstellationActive(get(), id, active);
    if (!next) return false;
    return persistPatch(next);
  },

  socketStarCore: (slot, id) => {
    const state = get();
    if (isBattleActive()) return false;
    const next = socketStarCore(state, slot, id);
    if (!next || !validTalentConnections({ ...state, ...next })) return false;
    return persistPatch(next);
  },

  saveTalentPreset: (slot, name) => {
    const next = saveTalentPreset(get(), slot, name);
    if (!next) return false;
    return persistPatch(next);
  },

  renameTalentPreset: (slot, name) => {
    const next = renameTalentPreset(get(), slot, name);
    if (!next) return false;
    return persistPatch(next);
  },

  applyTalentPreset: (slot) => {
    if (isBattleActive()) return false;
    const state = get();
    const next = applyTalentPreset(state, slot);
    if (!next) return false;
    set({ ...next, ...unlockCarriedProof({ ...state, ...next }) });
    persistWorld(get);
    return true;
  },

  respecTalents: () => {
    const next = respecTalents(get());
    if (!next) return false;
    return persistPatch(next);
  },

  convertDeductionToTalentPoint: () => {
    const next = convertDeductionToTalentPoint(get());
    if (!next) return false;
    return persistPatch(next);
  },

  createMasterDuel: (masterId, options, pacts = []) => {
    const state = get();
    if (state.realmIndex < ARENA_UNLOCK_REALM || !arenaMasterUnlocked(state, masterId)) return null;
    const activePacts = activeArenaPacts(state, masterId, pacts);
    const { stats, duelMods } = applyArenaPacts(masterId, duelPlayerStats(state), activePacts);
    return new (duels().DuelEngine)(ARENA_MASTER_MAP[masterId], stats, {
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
    return new (duels().DuelEngine)(gate, duelPlayerStats(state), {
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
    const paid = { ...state, ...next };
    const clue = signed.length ? recordDaoActivity(paid, 'gear_soul', [{ source: 'arena' }]) : {};
    const traced = signed.length ? verifyWeaponClue({ ...paid, ...clue }, 'arena') : {};
    let aftermath = { ...paid, ...clue, ...traced };
    const streak = (state.daoEvidence.arenaWinStreak ?? 0) + 1;
    if (streak >= 2) aftermath = { ...aftermath, ...fallingStarClue(aftermath, 'arena') };
    set({ ...next, relicEssence: aftermath.relicEssence, daoClues: aftermath.daoClues, daoPity: aftermath.daoPity, ownedStarCores: aftermath.ownedStarCores,
      daoEvidence: { ...aftermath.daoEvidence, arenaWinStreak: streak } });
    persistWorld(get);
    return !!next;
  },

  promoteSchoolRank: (gateId) => {
    const next = promoteSchoolRank(get(), gateId);
    if (!next) return false;
    return persistPatch(next);
  },

  joinSchool: (id) => {
    const state = get();
    const next = joinSchool(state, id);
    if (!next) return false;
    set({ ...next, bazaar: addSchoolBazaarSlot({ ...state, ...next }, next.activeSchoolId) });
    persistWorld(get);
    return true;
  },

  claimSchoolTrial: (trialId) => {
    const state = get();
    const next = claimSchoolTrial(state, trialId);
    if (!next) return false;
    set({ ...next, ...queueCuratedPick(state, SCHOOLS[state.activeSchoolId!].archetype) });
    persistWorld(get);
    return true;
  },

  resolveCuratedPick: (optionId) => {
    const next = resolveCuratedPick(get(), optionId);
    if (!next) return false;
    return persistPatch(next);
  },

  setWishArchetype: (wishArchetype) => {
    const state = get();
    const cost = state.wishArchetype ? WISH_CHANGE_SPIRIT : 0;
    if (state.wishArchetype === wishArchetype || state.realmIndex < 1 || state.spirit < cost) return false;
    set({ wishArchetype, spirit: state.spirit - cost });
    persistWorld(get);
    return true;
  },

  rerollBazaar: (payWith, reserved) => {
    const next = rerollBazaar(get(), payWith, Math.random, Date.now(), reserved);
    if (!next) return false;
    return persistPatch(next);
  },

  toggleLockBazaarSlot: (index) => {
    const next = toggleLockBazaarSlot(get(), index);
    if (!next) return false;
    return persistPatch(next);
  },

  buyBazaarSlot: (index) => {
    const state = get();
    const next = buyBazaarSlot(state, index);
    if (!next) return false;
    set(singularityActive(state, 'market_tycoon') ? { ...next, bazaar: syncTycoonOddity({ ...state, ...next }) } : next);
    persistWorld(get);
    return true;
  },

  drawTreasurePool: (count, currency) => {
    const draw = drawTreasurePool(get(), count, currency);
    if (!draw) return [];
    set(draw.nextState);
    persistWorld(get);
    return draw.items;
  },

  setTreasureUp: (kind, id) => {
    const next = setTreasureUp(get(), kind, id);
    if (!next) return false;
    return persistPatch(next);
  },

  exchangeHeavenShards: (kind, id) => {
    const exchange = exchangeHeavenShards(get(), kind, id);
    if (!exchange) return null;
    set(exchange.nextState);
    persistWorld(get);
    return exchange.result;
  },

  toggleSound: () => {
    const soundEnabled = !get().soundEnabled;
    inkSynth.enabled = soundEnabled;
    set({ soundEnabled });
    persistWorld(get);
  },

  toggleScreenShake: () => {
    set((state) => ({ screenShakeEnabled: !state.screenShakeEnabled }));
    persistWorld(get);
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
    const updates = temperBody(get(), fraction);
    if (!updates) return false;
    return persistPatch(updates);
  },

  myriadDeduce: (fraction) => {
    const updates = myriadDeduce(get(), fraction);
    if (!updates) return false;
    return persistPatch(updates);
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
    const patch = setGreaterMeridianRoute(get(), route);
    if (!patch) return false;
    return persistPatch(patch);
  },

  createStoryDuel: (id, options) => {
    const state = get();
    const chapter = storyChapterView(state, id);
    if (!chapter?.challengeReady || isBattleActive()) return null;
    const sameLife = () => get().saveEpoch === state.saveEpoch;
    return new (duels().DuelEngine)(chapter.opponent, duelPlayerStats(state), {
      ...options,
      karma: karmaBattleProfile(state),
      onStart: () => sameLife() ? get().consumeBattlePills() : undefined,
      onDaoMoment: moment => { if (sameLife()) get().recordDaoCombat(moment); },
      onLawWitness: law => { if (sameLife()) get().attestLaw(law); },
      onDaoForm: (form, combo) => sameLife() ? get().recordWeaponForm(form, combo) : undefined,
      onTechniqueMastery: exp => { if (sameLife()) get().gainTechniqueMastery(exp); },
      onEnd: (result) => {
        if (result === 'victory' && sameLife()) {
          const current = get();
          const patch = recordStoryVictory(current, id);
          if (patch) keepMoment(current, patch, set);
        }
        options?.onEnd?.(result);
      },
    });
  },

  createKarmaDuel: (id, options) => {
    const state = get();
    if (isBattleActive() || !Object.hasOwn(KARMA_REALM_MAP, id) || !karmaRealmStatus(state, id).canEnter) return null;
    const realm = KARMA_REALM_MAP[id];
    return new (duels().DuelEngine)(realm.opponent, duelPlayerStats(state), {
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
    return persistPatch(patch);
  },

  appointChiefDisciple: (id) => {
    if (isBattleActive()) return false;
    const patch = appointChiefDisciple(get(), id);
    if (!patch) return false;
    return persistPatch(patch);
  },

  createSectDefenseDuel: (options) => {
    const state = get();
    const opponent = sectInvasionOpponent(state);
    if (!opponent || isBattleActive()) return null;
    const serial = state.sectInvasion!.serial;
    return new (duels().DuelEngine)(opponent, duelPlayerStats(state), {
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
          if (patch) { set(patch); persistWorld(get); }
        }
        options?.onEnd?.(result);
      },
    });
  },

  createArenaGauntlet: (mode = 'five') => {
    const state = get();
    if (state.realmIndex < ARENA_GAUNTLET.unlockRealm || isBattleActive()) return null;
    return new (duels().ArenaGauntlet)(arenaGauntletOpponents(state.realmIndex), duelPlayerStats(state),
      (roundsCleared, victory) => {
        const current = get();
        if (state.saveEpoch !== current.saveEpoch) return;
        set(gauntletReward(current, roundsCleared, victory));
        persistWorld(get);
      }, () => get().saveEpoch === state.saveEpoch ? get().consumeBattlePills() : undefined, karmaBattleProfile(state), mode, {
        onDaoMoment: (moment) => { if (get().saveEpoch === state.saveEpoch) get().recordDaoCombat(moment); },
        onLawWitness: (id) => { if (get().saveEpoch === state.saveEpoch) get().attestLaw(id); },
        onTechniqueMastery: (exp) => { if (get().saveEpoch === state.saveEpoch) get().gainTechniqueMastery(exp); },
      }, (won) => {
        const current = get();
        if (current.saveEpoch !== state.saveEpoch) return;
        const streak = won ? (current.daoEvidence.arenaWinStreak ?? 0) + 1 : 0;
        set({ ...(streak >= 2 ? fallingStarClue(current, 'arena') : {}), daoEvidence: { ...current.daoEvidence, arenaWinStreak: streak } });
        persistWorld(get);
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
    return persistPatch(updates);
  },

  setMeridianFlowFocus: (focus) => {
    inkSynth.playChime(1);
    set({ meridianFlowFocus: focus });
  },

  attemptBreakthrough: () => {
    const state = get();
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
    persistWorld(get);
    return;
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
        if (get().saveEpoch === state.saveEpoch) get().spendBossBreakStacks(stacks);
      },
      karma: karmaBattleProfile(state),
      onStart: () => get().saveEpoch === state.saveEpoch ? get().consumeBattlePills() : undefined,
      onDaoMoment: (moment) => { if (get().saveEpoch === state.saveEpoch) get().recordDaoCombat(moment); },
      onLawWitness: (id) => { if (get().saveEpoch === state.saveEpoch) get().attestLaw(id); },
      onDaoForm: (form, combo) => get().saveEpoch === state.saveEpoch ? get().recordWeaponForm(form, combo) : undefined,
      onTechniqueMastery: (exp) => {
        if (get().saveEpoch === state.saveEpoch) get().gainTechniqueMastery(exp);
      },
      onEnd: (result, proof) => {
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
            const quality = current.realmIndex === 3 && !!proof && proof.hpFraction >= .35 && proof.manualCounters >= 2;
            set({ ...finishRite(current), goldenCoreCombatProof: current.goldenCoreCombatProof || quality });
          }
          persistWorld(get);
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
    set({ spirit: defense.spirit, tribulation: defense.trial });
    inkSynth.playChime(3);
    persistWorld(get);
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
        if (cell.farm?.keptSec !== undefined || !canPlantHerb(herb, s) || cell.farm?.herbId === herb.id) return s;
        const boundSeed = herb.id === 'green_spirit_grass' && s.sectLegacySupplies.grass > 0;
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
          bazaar: !boundSeed && seedPrice === 0 ? { ...s.bazaar, seeds: { ...s.bazaar.seeds, [herb.id]: s.bazaar.seeds[herb.id] - 1 } } : s.bazaar,
          ...(boundSeed ? { sectLegacySupplies: { ...s.sectLegacySupplies, grass: s.sectLegacySupplies.grass - 1 } } : {}),
          logs: [makeLog('info', `灵田播下【${herb.name}】（成熟需 ${formatDuration(herb.growthSec)}）。`), ...s.logs].slice(0, 40),
        };
      }

      return s;
    });
  },

  expandCave: () => {
    const patch = expandCave(get());
    if (!patch) return false;
    return persistPatch(patch);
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
    persistWorld(get);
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
    const { stones: costStones, bound: boundStones } = caveBuildPayment(state, buildingId, freeWonder);
    if (state.spiritStones < costStones) return false;
    const placement = buildCaveCell(row, col, buildingId, Date.now());
    if (freeWonder) placement.carriedWonder = true;
    if (boundStones) placement.boundBuildCashPaid = costStones;
    const caveGrid = withPlacement(state.caveGrid, placement);
    if (!caveGrid) return false;
    const proof = recordCaveProof(state, caveGrid, building.footprint ? { row, col } : undefined);
    set({ caveGrid, ...proof, ...(freeWonder ? { daoEvidence: { ...proof.daoEvidence, carriedProofSpent: true } } : {}),
      ...(boundStones ? { sectLegacySupplies: { ...state.sectLegacySupplies, stones: state.sectLegacySupplies.stones - boundStones } } : {}),
      spiritStones: state.spiritStones - costStones, mainQuest: rememberCaveGeneration(state, caveGrid) });
    if (freeWonder || boundStones) persistWorld(get);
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
    persistWorld(get);
    return true;
  },

  demolishCaveCell: (row, col) => {
    const state = get();
    const cell = caveOccupants(state.caveGrid).get(cavePositionKey({ row, col }));
    if (!state.unlockedSystems.includes('cave') || !cell?.buildingId || cell.farm?.keptSec !== undefined) return false;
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
    persistWorld(get);
  },

  rebuildCaveBlueprint: () => {
    const state = get();
    const restored = restoreCaveBlueprint(state, Date.now());
    if (!restored) return;
    const { restored: count, cost, ...updates } = restored;
    set({ ...updates, mainQuest: rememberCaveGeneration(state, updates.caveGrid), logs: [makeLog('info', `阵图复原 ${count} 格，耗用 ${cost} 灵石。`), ...state.logs].slice(0, 40) });
    persistWorld(get);
  },

  tendCave: (action) => {
    const state = get();
    const patch = tendCave(state, action, action.type === 'gather' ? computeDerivedStats(state).farmMutationBonus : undefined);
    if (!patch) return false;
    return persistPatch(patch);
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
      logs: [makeLog('breakthrough', `封装第 ${core.generation} 代掌中洞天，道韵 +${essence}。`), ...state.logs].slice(0, 40),
    });
    inkSynth.playBreakthrough();
    persistWorld(get);
    return true;
  },

  installPocket: (id, row, col) => {
    const state = get();
    const caveGrid = placePocketCore(state, id, row, col);
    if (!caveGrid) return false;
    set({ caveGrid, ...recordCaveProof(state, caveGrid), mainQuest: rememberQuest(rememberCaveGeneration(state, caveGrid), 'place_pocket') });
    inkSynth.playChime(4);
    persistWorld(get);
    return true;
  },

  stowPocket: (row, col) => {
    const caveGrid = stowPocketCore(get(), row, col);
    if (!caveGrid) return false;
    set({ caveGrid });
    persistWorld(get);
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
    persistWorld(get);
    return true;
  },

  changeLaw: (id, replace) => {
    const state = get();
    const updates = toggleLaw(state, id, replace);
    if (!updates) return false;
    set({ ...updates, mainQuest: updates.equippedLaws.includes(id) ? rememberQuest(state.mainQuest, 'weave_law') : state.mainQuest });
    inkSynth.playChime(4);
    persistWorld(get);
    return true;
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
        logs: [makeLog('info', `以真元灌注灵田，消耗 ${formatNumber(costQi)} 灵气催熟 35% 进度！`), ...s.logs].slice(0, 40),
      };
    });
  },

  setSpiritFire: (id) => {
    const state = get();
    if (id !== null && (!alchemyFireUnlocked(state) || !state.spiritFires.includes(id))) return false;
    set({ spiritFire: id });
    persistWorld(get);
    return true;
  },

  setBattlePill: (slot, id) => {
    const battlePillSlots = equipBattlePill(get(), slot, id);
    if (!battlePillSlots) return false;
    set({ battlePillSlots });
    persistWorld(get);
    return true;
  },

  consumeBattlePills: () => {
    const state = get();
    const { effects, pills, spent } = prepareBattleMedicine(state);
    if (spent.length) {
      set({ pills, logs: [makeLog('alchemy', `战前服下 ${spent.map((id) => PILL_MAP[id].name).join('、')}。`), ...state.logs].slice(0, 40) });
      persistWorld(get);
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
    persistWorld(get);
    return true;
  },

  settleRelicReforge: (accept) => {
    const patch = chooseRelicReforge(get(), accept);
    if (!patch) return false;
    return persistPatch(patch);
  },

  setFireMode: (mode) => set((s) => ({ alchemy: { ...s.alchemy, fireMode: mode } })),
  selectRecipe: (pillId) => {
    if (!Object.hasOwn(PILL_MAP, pillId) || !isKnownRecipe(PILL_MAP[pillId], get().learnedRecipes)) return;
    set((s) => ({ alchemy: { ...s.alchemy, selectedRecipeId: pillId,
      ...(s.alchemy.entrusted && s.alchemy.selectedRecipeId !== pillId ? { entrusted: false, autoCraft: false } : {}),
    } }));
    persistWorld(get);
  },
  toggleAutoCraft: () => {
    set((s) => ({ alchemy: { ...s.alchemy, autoCraft: !s.alchemy.autoCraft, entrusted: false } }));
    persistWorld(get);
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
      set({ alchemy: { ...state.alchemy, batch, autoCraft: false, entrusted: false } });
      persistWorld(get);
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
    set({
      ...(stable !== trial ? { daoEvidence: { ...state.daoEvidence, carriedProofSpent: true } } : {}),
      herbs: started.herbs,
      alchemy: { ...state.alchemy, batch, ...(signature ? { autoCraft: false, entrusted: false } : {}) },
      logs: [makeLog('alchemy', `投药入炉，开始炼制【${recipe.name}】。`), ...state.logs].slice(0, 40),
    });
    inkSynth.playChime(2);
    persistWorld(get);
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
    persistWorld(get);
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
    const alchemy = finishKiln(state.alchemy, batch, result);
    const name = PILL_MAP[result.pillId].name;
    const message = batch.mutationTrial ? `镇住异变丹劫，【${name}】出炉 ×${result.count}！` : PILL_MAP[result.pillId].isWaste ? `试药无成，炉底留下【${name}】。`
      : `神识镇住赤焰，【${name}】出炉 ×${result.count}！${credited.learnedRecipes !== state.learnedRecipes ? '已收录古丹方。' : ''}`;
    set({
      ...credited,
      ...proof, ...trialSuccess, ...trace,
      alchemyBrewCount: state.alchemyBrewCount + successfulBrews([result]),
      mainQuest: rememberPillBrewed(state.mainQuest, [result]),
      spirit: state.spirit - suppressionCost(batch) + (PILL_MAP[result.pillId].isWaste ? 0 : privileges.spiritPerPill * result.count + fireSpiritRefund(batch, result, privileges.firePower)),
      alchemy,
      ...(batch.signature && { lives: markSignatures(state, alchemy) }),
      logs: [makeLog('alchemy', message), ...state.logs].slice(0, 40),
    });
    inkSynth.playBreakthrough();
    persistWorld(get);
  },

  consumePill: (pillId, count = 1) => {
    set((state) => {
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
        pills: { ...state.pills, [pillId]: state.pills[pillId] - amount },
        combinedFinePills: effect.combinedUsed
          ? { ...state.combinedFinePills, [pillId]: (state.combinedFinePills[pillId] ?? 0) - effect.combinedUsed }
          : state.combinedFinePills,
        retreatBonusQi: state.retreatBonusQi + effect.scaledBonus,
        qi: state.qi + effect.totalQi,
        spirit: state.spirit + effect.totalSpirit,
        pillToxicity: effect.nextToxicity,
        logs: [makeLog('alchemy', `吞服【${pill.name}】×${amount}${qiPart}${spiritPart}，当前丹毒 ${Math.floor(effect.nextToxicity)} 层。`), ...state.logs].slice(0, 40),
      };
    });
    persistWorld(get);
  },

  trackGearSet: (trackedGearSetId) => set({ trackedGearSetId }),

  setGearFocusPath: (gearFocusPath) => {
    set({ gearFocusPath });
    persistWorld(get);
  },

  setNatalWeapon: (relicId) => {
    const patch = setNatalWeapon(get(), relicId);
    if (!patch) return false;
    set(patch);
    inkSynth.playChime(4);
    persistWorld(get);
    return true;
  },

  upgradeNatalWeapon: (relicId) => {
    const patch = upgradeNatalWeapon(get(), relicId);
    if (!patch) return false;
    set(patch);
    inkSynth.playForge();
    persistWorld(get);
    return true;
  },

  dissolveIdleRelic: (relicId) => {
    const patch = dissolveIdleRelic(get(), relicId);
    if (!patch) return false;
    set(afterDissolution(get(), patch));
    inkSynth.playForge();
    persistWorld(get);
    return true;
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
    const patch = toggleLockAffix(get(), relicId, index);
    if (!patch) return false;
    return persistPatch(patch);
  },

  setMainTechnique: (techId) => {
    const patch = setMainTechnique(get(), techId);
    if (!patch) return false;
    set(patch);
    inkSynth.playChime(3);
    persistWorld(get);
    return true;
  },

  selectTechniqueBranch: (techId, branch) => {
    const patch = selectTechniqueBranch(get(), techId, branch);
    if (!patch) return false;
    set(patch);
    inkSynth.playChime(4);
    persistWorld(get);
    return true;
  },

  deduceTechniqueMastery: (techId, payWith) => {
    const patch = deduceTechniqueMastery(get(), techId, payWith);
    if (!patch) return false;
    set(patch);
    inkSynth.playChime(5);
    persistWorld(get);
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
    persistWorld(get);
  },

  attestLaw: (id) => {
    const patch = recordLawProof(get(), [id]);
    if (!patch.daoEvidence) return;
    set(patch);
    persistWorld(get);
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
    persistWorld(get);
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
    persistWorld(get);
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
    persistWorld(get);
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
    return persistPatch(patch);
  },

  synthesizeRecipe: (id) => {
    const patch = synthesizeRecipe(get(), id);
    if (!patch) return false;
    return persistPatch(patch);
  },

  claimCodexMilestone: (entries) => {
    const patch = claimCodexMilestone(get(), entries);
    if (!patch) return false;
    return persistPatch(patch);
  },

  equipRelicSlot: (slot, relicId) => {
    if (isBattleActive()) return false;
    const next = equipRelicSlot(get(), slot, relicId);
    if (!next) return false;
    return persistPatch(next);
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
    persistWorld(get);
  },

  retryTowerAuto: () => {
    const { towerAuto, bestTowerWave, ascensionCount, immortalRank } = get();
    const block = towerPowerBlock(towerAuto, bestTowerWave, towerWorldLimit(ascensionCount > 0, immortalRank));
    if (!block) return;
    set({ towerAuto: retryTowerPush(towerAuto, block.wave) });
    persistWorld(get);
  },

  // Old hosts reported up to one five-floor segment in one callback. Modern sessions
  // use the verified towerActions closures exclusively. Never turn a reported jump into
  // a new frontier grant or rebuild all thresholds at the destination.
  recordCombatProgress: (waveReached, loot, manual = false) => {
    const s = get();
    if (s.towerInk.started || !Number.isSafeInteger(waveReached) || waveReached <= s.bestTowerWave ||
      waveReached > towerWorldLimit(s.ascensionCount > 0, s.immortalRank)) return;
    const historical = s.realmIndex > 0 ? (getRealmByIndex(s.realmIndex - 1).breakthroughReq.minTowerWave ?? 0) : 0;
    if (!isBattleActive() && historical === 0 && !s.bestTowerWave && !s.towerPeakWave) return;
    if (waveReached > Math.max(historical, s.bestTowerWave ? s.bestTowerWave + 5 : 1)) {
      // Imported, previously owned echoes whose *old* threshold has independently been
      // proved by the character's existing realm. No floor, purse or new identity is minted.
      const restore = s.phantomRelicIds.filter(id => (RELIC_MAP[id]?.dropWave ?? Infinity) <= historical &&
        (!RELIC_MAP[id].upperRealm || s.ascensionCount) && !excludedTowerRelics(s).has(id));
      if (restore.length) { set(collectWithOrigin(s, restore, awardOrigin23(s, 'tower', String(historical), 'legacy-echo'))); s.saveNow(); }
      return;
    }
    const old = manual && waveReached <= historical && waveReached > s.bestTowerWave + 1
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
    persistWorld(get);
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
    set(patch);
    persistWorld(get);
  },

  claimLegacyTowerTreasures: () => {
    const state = get();
    const patch = towerRewardUpdate(state, state.towerPeakWave);
    if (!patch) return;
    set(patch);
    persistWorld(get);
  },

  chooseTowerStart: (wave) => {
    const state = get();
    if (wave === state.towerStartWave || (wave !== null && !checkpointUnlocked(wave, state.bestTowerWave, towerWorldLimit(state.ascensionCount > 0, state.immortalRank)))) return;
    set({ towerStartWave: wave });
    persistWorld(get);
  },

  rememberSceneIntro: (scene) => {
    const state = get();
    if (scene !== state.activeTab || state.sceneIntrosSeen.includes(scene)) return;
    set({ sceneIntrosSeen: [...state.sceneIntrosSeen, scene] });
    persistWorld(get);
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
          makeLog('info', `成功拓印锁妖塔第 ${s.bestTowerWave} 层战绩，此后新纪录会自动拓印。`),
          ...s.logs,
        ].slice(0, 40),
      };
    });
    persistWorld(get);
  },

  resumeFromBackground: (hiddenSince) => {
    const state = get();
    if (!Number.isFinite(hiddenSince)) return;
    const prior = settledWake?.epoch === state.saveEpoch && state.lastSavedAt >= settledWake.through ? settledWake : null;
    if (prior && hiddenSince <= prior.since) return;
    const start = Math.max(hiddenSince, prior?.through ?? hiddenSince), end = Date.now();
    if (end <= start) return;
    keepMoment(state, resumeCultivation({ ...state, lastSavedAt: start }, end, state.pendingOfflineSummary, isTowerPaused()), patch => {
      if (patch.lastSavedAt !== undefined) settledWake = { epoch: state.saveEpoch, since: hiddenSince, through: end };
      set(patch);
    });
  },

  dismissOfflineSummary: () => set({ pendingOfflineSummary: null }),

  useTimeDewWarp: () => {
    set((s) => {
      if (s.timeDew < 1 || s.timeWarpRemainingSec > MAX_WARP_SECONDS - DEW_SECONDS) return s;
      inkSynth.playChime(4);
      return {
        timeDew: s.timeDew - 1,
        timeWarpRemainingSec: s.timeWarpRemainingSec + DEW_SECONDS,
        logs: [makeLog('info', '引动 1 滴【岁月凝露】，加速 900 秒，额外聚灵受本境补灵额度限制。'), ...s.logs].slice(0, 40),
      };
    });
  },

  simulateOfflineHours: (hours) => {
    set((s) => {
      const { nextState, summary } = calculateOfflineProgress(s, hours * 3600);
      inkSynth.playBreakthrough();
      return {
        ...nextState,
        pendingOfflineSummary: summary,
      };
    });
    persistWorld(get);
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
    persistWorld(get);
  },

  toggleInheritedRelic: (id) => {
    const state = get();
    if (!canInheritRelic(state, id)) return;
    const selected = toggleBagSelection(state.inheritedRelicIds, state.ownedRelics, id, reincarnationBagLimits(state).relics);
    if (!selected) return;
    set({ inheritedRelicIds: selected, ...clearPlannedGift(state, id) });
    persistWorld(get);
  },

  toggleInheritedStarCore: (id) => {
    const state = get();
    const selected = toggleBagSelection(state.inheritedStarCores, state.ownedStarCores, id, reincarnationBagLimits(state).cores);
    if (!selected) return;
    set({ inheritedStarCores: selected });
    persistWorld(get);
  },

  toggleInheritedCurio: (id) => {
    const state = get();
    const selected = toggleBagSelection(state.inheritedCurios, state.ownedCurios, id, reincarnationBagLimits(state).curios);
    if (!selected) return;
    set({ inheritedCurios: selected });
    persistWorld(get);
  },

  chooseInheritedSpiritFire: (id) => {
    const state = get();
    if (id && !state.spiritFires.includes(id)) return;
    set({ inheritedSpiritFire: id });
    persistWorld(get);
  },

  performReincarnation: (trialId = null, calamityLevel = 0) => {
    const state = get();
    if (isBattleActive() || !canReincarnate(state) || !canSelectCalamity(state, calamityLevel) || (trialId && !Object.hasOwn(PRACTICE_TRIAL_MAP, trialId))) return false;
    const next = resetMortalLife(state, createInitialState(Date.now(), Math.random), trialId, calamityLevel, state.nextLifeDoctrine, state.nextProofId);
    const saved = keepMoment(state, { ...next, lastHarvest: '', nextLifeDoctrine: 'free', nextProofId: null, saveEpoch: state.saveEpoch + 1,
      logs: [makeLog('prestige', `兵解重修，得 ${next.daoFruits - state.daoFruits} 枚历世道果。请选择本世先天命格。`)] }, set);
    if (saved) inkSynth.playBreakthrough();
    return saved;
  },

  chooseDestiny: (destinyId) => {
    if (!get().pendingDestinyChoices.includes(destinyId)) return;
    set((s) => ({
      activeDestinyId: destinyId,
      pendingDestinyChoices: [],
      activeTab: 'meridian',
      logs: [makeLog('prestige', '先天命格已定，携前世图鉴与护道法宝重踏仙途！'), ...s.logs].slice(0, 40),
    }));
    persistWorld(get);
  },

  rerollDestinyChoices: () => {
    const next = rerollDestinyChoices(get());
    if (!next) return false;
    return persistPatch(next);
  },

  designateDestiny: (id) => {
    const state = get();
    const next = designateDestiny(state, id);
    if (!next) return false;
    set({ ...next, activeTab: 'meridian',
      logs: [makeLog('prestige', `以历世道果钦定命格【${DESTINY_MAP[id].name}】。`), ...state.logs].slice(0, 40) });
    persistWorld(get);
    return true;
  },

  assignCloneJob: (slot, job) => {
    const state = get();
    const clones = assignClone(state, slot, job);
    if (!clones) return;
    keepMoment(state, { clones, mainQuest: nascentCloneProgress({ ...state, clones }) === 2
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
    set({ ...result.nextState, ...market, ...trace,
      ...(chosen ? { daoEvidence: { ...state.daoEvidence, journeyChoice: true } } : {}), mainQuest: rememberQuest(state.mainQuest, 'journey_letter'), logs: [makeLog('loot', result.text), ...state.logs].slice(0, 40) });
    inkSynth.playChime(4);
    persistWorld(get);
  },

  forgeAncientRelic: () => {
    const state = get();
    const forged = forgeFragmentRelic(state);
    if (!forged) return;
    set({ ...forged, logs: [makeLog('loot', '合成古宝【巡天道印】。'), ...state.logs].slice(0, 40) });
    persistWorld(get);
  },

  establishSect: (name) => {
    const state = get();
    const updates = foundSect(state, name);
    if (!updates) return;
    set({ ...updates, logs: [makeLog('breakthrough', `开山立宗，【${updates.sect.name}】告成。`), ...state.logs].slice(0, 40) });
    inkSynth.playBreakthrough();
    persistWorld(get);
  },

  recruitSectDisciple: () => {
    const state = get();
    const entry = recruitDisciple(state);
    if (!entry) return;
    set({ ...entry.nextState, logs: [makeLog('info', `【${entry.disciple.name}】拜入宗门。`), ...state.logs].slice(0, 40) });
    persistWorld(get);
  },

  ensureSectRecruitPool: () => {
    const state = get();
    if (state.realmIndex < 6 || !state.sect.name) return;
    if (state.sect.recruitPool && state.sect.recruitPool.length > 0) return;
    const pool = generateRecruitPool(state);
    set({
      sect: {
        ...state.sect,
        recruitPool: pool,
        freeRecruitRefreshes: state.sect.freeRecruitRefreshes ?? 1,
      },
    });
    persistWorld(get);
  },

  refreshSectRecruitPool: (payment, biasRoot) => {
    const state = get();
    const updates = refreshRecruitPool(state, payment, biasRoot);
    if (!updates) return false;
    set(updates);
    inkSynth.playChime(2);
    persistWorld(get);
    return true;
  },

  recruitFromSectPool: (uid) => {
    const state = get();
    const entry = recruitFromPool(state, uid);
    if (!entry) return false;
    const tag = (entry.disciple.tier ?? 'inner') === 'inner' ? '列为内门真传' : '入外门执事';
    set({ ...entry.nextState, logs: [makeLog('info', `【${entry.disciple.name}】拜入山门，${tag}。`), ...state.logs].slice(0, 40) });
    inkSynth.playChime(4);
    persistWorld(get);
    return true;
  },

  setSectDiscipleTier: (id, tier) => {
    const state = get();
    if (isBattleActive()) return false;
    const updates = setDiscipleTier(state, id, tier);
    if (!updates) return false;
    const target = state.sect.disciples.find((d) => d.id === id);
    set({
      ...updates,
      logs: [makeLog('info', `【${target?.name ?? '弟子'}】${tier === 'inner' ? '晋升内门真传' : '退居外门执事'}。`), ...state.logs].slice(0, 40),
    });
    inkSynth.playChime(tier === 'inner' ? 4 : 2);
    persistWorld(get);
    return true;
  },

  dismissSectDisciple: (id) => {
    const state = get();
    if (isBattleActive()) return false;
    const res = dismissDisciple(state, id);
    if (!res) return false;
    const giftNote = res.refundFaith > 0 || res.refundStones > 0
      ? `，临行留奉${res.refundFaith > 0 ? `香火 +${res.refundFaith}` : ''}${res.refundFaith > 0 && res.refundStones > 0 ? '、' : ''}${res.refundStones > 0 ? `灵石 +${res.refundStones}` : ''}`
      : '';
    set({
      ...res.nextState,
      logs: [makeLog('info', `【${res.disciple.name}】拜别山门、放归红尘${giftNote}。`), ...state.logs].slice(0, 40),
    });
    inkSynth.playChime(1);
    persistWorld(get);
    return true;
  },

  autoAssignSectOuter: () => {
    const state = get();
    const sect = autoAssignOuterDisciples(state);
    if (!sect) return false;
    set({ sect, logs: [makeLog('info', '已按灵根与天赋重新统筹外门四堂差事。'), ...state.logs].slice(0, 40) });
    inkSynth.playChime(3);
    persistWorld(get);
    return true;
  },

  rerollSectDiscipleTrait: (id, newTrait) => {
    const state = get();
    if (isBattleActive()) return false;
    const updates = applyDiscipleTraitReroll(state, id, newTrait);
    if (!updates) return false;
    const target = state.sect.disciples.find((d) => d.id === id);
    const note = newTrait ? `【${target?.name ?? '弟子'}】道心洗炼有成，重悟新天赋。` : `【${target?.name ?? '弟子'}】洗髓问心，仍守本心不变。`;
    set({ ...updates, logs: [makeLog('info', note), ...state.logs].slice(0, 40) });
    inkSynth.playChime(newTrait ? 5 : 2);
    persistWorld(get);
    return true;
  },

  assignDiscipleJob: (id, job) => {
    const sect = assignDisciple(get(), id, job);
    if (!sect) return;
    set({ sect });
    persistWorld(get);
  },

  infuseSectDisciple: (id) => {
    const updates = infuseDisciple(get(), id);
    if (!updates) return;
    set(updates);
    inkSynth.playChime(5);
    persistWorld(get);
  },

  dispatchVeinExpedition: (veinId, discipleId) => {
    const state = get();
    if (state.sectTournament?.status === 'active' || isBattleActive()) return;
    const sect = startExpedition(state, veinId, discipleId);
    if (!sect) return;
    set({ sect });
    persistWorld(get);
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
    set({ ...patch, sectTeaching: { ...state.sectTeaching, [id]: lesson } });
    persistWorld(get);
    return true;
  },

  inscribeDiscipleStele: (id) => {
    const state = get();
    const disciple = sectEntrants(state).find((member) => member.id === id);
    if (isBattleActive() || !disciple || !canInscribeSectStele(state, disciple)) return false;
    set({ sectSteles: [...state.sectSteles, inscribeSectStele(state, disciple)] });
    persistWorld(get);
    return true;
  },

  claimAncestralSupplies: () => {
    const patch = claimSectLegacy(get());
    if (!patch) return false;
    return persistPatch(patch);
  },

  toggleSectLegacyElder: (id) => {
    const state = get();
    const elders = state.sectLegacyElders;
    if (!sectLegacyElderChoices(state).some((stele) => stele.id === id) || (!elders.includes(id) && elders.length >= 2)) return false;
    set({ sectLegacyElders: elders.includes(id) ? elders.filter((elder) => elder !== id) : [...elders, id] });
    persistWorld(get);
    return true;
  },

  startSectMeet: (kind, veinId) => {
    const state = get();
    if (isBattleActive() || !['regular', 'champion', 'challenge'].includes(kind) || !canStartSectTournament(state, kind, veinId)) return false;
    set({ sectTournament: createSectTournament(kind, veinId) });
    persistWorld(get);
    return true;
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
    set({ ...frozen, ...settleSectExchange({ ...state, ...frozen }, frozen.sectTournament, tactic, stratagem) });
    persistWorld(get);
    return true;
  },

  forfeitSectMeet: () => {
    const state = get();
    if (state.sectTournament?.status !== 'active') return false;
    set(finishMeet(state, state.sectTournament, false));
    persistWorld(get);
    return true;
  },

  commitSectRts: (launch) => {
    const state = get();
    if (sectRtsTransactions.has(launch) || state.sectTournament?.status === 'active' ||
      (launch.supply && !sectSupplyUses(state, launch.supply))) return false;
    sectRtsTransactions.set(launch, state.saveEpoch);
    if (launch.supply) {
      set(spendSectSupplies(state, [launch.supply]));
      persistWorld(get);
    }
    return true;
  },

  finishSectRts: async (launch, outcome) => {
    const state = get();
    if (sectRtsTransactions.get(launch) !== state.saveEpoch) return false;
    sectRtsTransactions.delete(launch);
    const updates = settleSectRts(state, launch, outcome);
    if (!updates) return false;
    const rewards = {
      faith: Math.max(0, (updates.sect?.faith ?? state.sect.faith) - state.sect.faith),
      stones: (updates.spiritStones ?? state.spiritStones) - state.spiritStones,
      points: Math.max(0, (updates.talentPoints ?? state.talentPoints) - state.talentPoints),
      curio: updates.ownedCurios?.find((id) => !state.ownedCurios.includes(id)),
      upset: outcome.won && launch.mode !== 'drill' && launch.daoGap > 0,
      rivalSeal: updates.sectRts?.clearedRivalSects.find((id) => !state.sectRts.clearedRivalSects.includes(id)),
    };
    if (outcome.won) {
      const action = { conquest: '弟子挂帅，夺得', defense: '护宗告捷，守住', rival: '叩山告捷，攻破', drill: '演武过关' }[launch.mode];
      const honor = rewards.upset ? '以弱胜强 · 越阶破宗。' : '';
      updates.logs = [makeLog('loot', `${action}【${rtsMapName(launch.mapId)}】。${honor}`), ...state.logs].slice(0, 40);
    }
    set(updates);
    persistWorld(get);
    return rewards;
  },

  manifestSectAvatar: () => {
    const state = get();
    const updates = manifestAtVein(state, computeDerivedStats(state));
    if (!updates) return;
    set({ ...updates, logs: [makeLog('loot', `法相降临，夺得【${VEIN_MAP[state.sect.expedition!.veinId].name}】。`), ...state.logs].slice(0, 40) });
    inkSynth.playBreakthrough();
    persistWorld(get);
  },

  withdrawSectExpedition: () => {
    const state = get();
    if (!state.sect.expedition) return;
    set({ sect: { ...state.sect, expedition: null } });
    persistWorld(get);
  },

  beginRefinement: (relicId, tierId, payment) => {
    const state = get();
    if (isSectRelicGifted(state, relicId)) return;
    const updates = startRefining(state, relicId, tierId, payment);
    if (!updates) return;
    set(updates);
    inkSynth.playChime(1);
    persistWorld(get);
  },

  defendRefinement: (guard) => {
    const updates = guardRefining(get(), guard);
    if (!updates) return;
    set(updates);
    inkSynth.playChime(3);
    persistWorld(get);
  },

  dismissRefinementResult: () => set({ refiningResult: null }),

  chooseEpochInheritance: (choice) => {
    const state = get();
    if (state.ascensionTrial || (state.realmIndex < MAHAYANA_REALM_INDEX && !state.ascensionCount) ||
      (choice && !validEpochInheritance(state, choice))) return;
    set({ epochInheritance: choice, ...(choice?.kind === 'relic' && clearPlannedGift(state, choice.id)) });
    persistWorld(get);
  },

  beginAscension: () => {
    const state = get();
    const trial = startAscension(state);
    if (!trial) return false;
    set({ ascensionTrial: trial });
    inkSynth.playChime(1);
    persistWorld(get);
    return true;
  },

  defendAscension: (guard) => {
    const defense = guardAscension(get(), guard);
    if (!defense) return;
    set(defense);
    inkSynth.playChime(3);
    persistWorld(get);
  },

  dismissAscensionResult: () => set({ ascensionResult: null, realmCelebration: null }),

  beginMortalEpoch: (trialId = null, calamityLevel = 0) => {
    const state = get();
    if (isBattleActive()) return false;
    const next = returnToMortalRealm(state, createInitialState(Date.now(), Math.random), trialId, calamityLevel, state.nextLifeDoctrine, state.nextProofId);
    if (!next) return false;
    return keepMoment(state, { ...next, lastHarvest: '', nextLifeDoctrine: 'free', nextProofId: null, saveEpoch: state.saveEpoch + 1,
      logs: [makeLog('prestige', `重入凡尘，得 ${next.daoFruits - state.daoFruits} 枚历世道果。请选择本世先天命格。`)] }, set);
  },

  learnImmortalTalent: (id) => {
    const state = get();
    const upgrades = buyImmortalTalent(state, id);
    if (!upgrades) return false;
    set({ ...upgrades, logs: [makeLog('prestige', `铭入上界天赋【${IMMORTAL_TALENT_MAP[id].name}】。`), ...state.logs].slice(0, 40) });
    inkSynth.playChime(5);
    persistWorld(get);
    return true;
  },

  saveNow: () => {
    const current = get();
    const collection = reconcileCurios(current);
    if (collection.discoveredCodex !== current.discoveredCodex || collection.ownedCurios !== current.ownedCurios) set(collection);
    const state = get();
    if (typeof window === 'undefined' || state.saveStatus === 'stale') return;
    const now = Math.max(Date.now(), state.lastSavedAt);
    const saveStatus = saveSession.write(serializeSave(state, now));
    if (saveStatus === 'ready') set({ lastSavedAt: now, saveStatus });
    else if (saveStatus !== state.saveStatus) set({ saveStatus });
  },

  exportSaveBase64: () => encodeSave(serializeSave(get())),

  importSaveBase64: (code) => {
    const validated = readGameBackup(code)?.state;
    if (!validated) return false;
    const next = openImportedClock(validated, code, resumeSnapshot);
    if (!next) return false;
    const saveStatus = saveSession.write(serializeSave(next, next.lastSavedAt), true);
    if (saveStatus !== 'ready') {
      set({ saveStatus });
      return false;
    }
    inkSynth.enabled = next.soundEnabled;
    set({ ...next, lastHarvest: '', nextLifeDoctrine: 'free', nextProofId: null, trackedGearSetId: null, saveEpoch: get().saveEpoch + 1, saveStatus: 'ready' });
    return true;
  },

  hardReset: () => {
    const initial = createInitialState();
    const saveStatus = saveSession.write(serializeSave(initial), true);
    if (saveStatus !== 'ready') return set({ saveStatus });
    inkSynth.enabled = initial.soundEnabled;
    set({ ...initial, nextLifeDoctrine: 'free', nextProofId: null, lastHarvest: '', trackedGearSetId: null, saveStatus: 'ready', saveEpoch: get().saveEpoch + 1 });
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
