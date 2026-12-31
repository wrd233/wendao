import { COFFER_PERIOD_SEC, RUSH_PERIODS, RUSH_STAGES } from '../data/balance';
import { DISCLOSURE_NODE_MAP as nodes } from '../data/fiveDomainsContract';
import { DAO_MASTERY_EXP_THRESHOLDS, MAX_ARTIFACT_STARS, REINCARNATION_ARTIFACT_MAP, REINCARNATION_GATE_SPECS,
  WORLD_BOSS_BAR_MILESTONES, WORLD_BOSS_MAP, WORLD_BOSS_MAX_BARS } from '../data/playerLoopContract';
import { validStudy } from './progressionEconomy/daoStudy';
import { daoExpToTier } from './daoMasteryEngine';
import { DAILY_BEATS, WORLD_BOSS_SHOP_ITEMS, worldBossTicketCap } from './worldBossMetaEngine';
import { grandLifeDefaults } from './grandMigration';
import type { DemonLedger } from './heartDemonEngine';
import type { GrandLootBox } from '../data/grandTowerContract';
import { Array_from, Array_isArray, JSON_parse, JSON_stringify, Math_max, Math_min, Number_isFinite, Number_isInteger, Number_isSafeInteger, Object_entries, Object_fromEntries, Object_hasOwn, Object_keys } from '../data/natalCraft/builtinRules';
import { K_abyssBestWave, K_activeDestinyId, K_activeSchoolId, K_activeSingularities, K_alchemy, K_ascensionCount, K_ascensionResult, K_ascensionTrial, K_awakenedSingularities, K_battlePillSlots, K_bestTowerWave, K_blockedBossWave, K_bodyTemperExp, K_bossBreakStacks, K_boundSwordSpirits, K_caveGrid, K_charCodeAt, K_clearedRivalSects, K_clearedRivalStages, K_clones, K_completed, K_crossRealmRecords, K_daoEssence, K_daoEvidence, K_daoFruits, K_daoTiers, K_deductionPoints, K_deductionPointsEarned, K_discoveredCodex, K_epochInheritance, K_equippedGrimoire, K_equippedRelics, K_equippedTechniques, K_everAwakenedSingularities, K_everDaoTiers, K_every, K_filter, K_firstClearedVeins, K_gacha, K_heartDemon, K_hereditaryVeinId, K_historicalRelics, K_historicalTechniques, K_immortalRank, K_immortalReforge, K_immortalSource, K_imprintedSweepWave, K_includes, K_inheritedRelicIds, K_inheritedSpiritFire, K_lastSavedAt, K_length, K_lifeDoctrine, K_lifeManualTowerWave, K_lifeNumber, K_lifeStartCodexCount, K_lives, K_mainTechniqueId, K_natalWeaponId, K_nextState, K_nineThunderRelics, K_ownedRelics, K_pendingDestinyChoices, K_pendingOfflineSummary, K_pendingRelicRoll, K_phantomRelicIds, K_pocketCores, K_realmIndex, K_realmSubStage, K_refiningResult, K_refiningTrial, K_reforgeStones, K_reincarnationChronicle, K_reincarnationCount, K_relicAffixes, K_relicEssence, K_relicId, K_relicInscriptions, K_relicLifetime, K_relicLockedAffix, K_relicRefineLevels, K_relicSpiritExp, K_relicStars, K_relic_wooden_sword, K_round, K_schemaVersion, K_schoolRank, K_screenShakeEnabled, K_sectCauldronLife, K_sectLegacyElders, K_sectLegacyPending, K_sectLegacySupplies, K_sectRts, K_sectSteles, K_sectTeaching, K_sect_court, K_slice, K_spirit, K_spiritStones, K_starterReplicaIds, K_status, K_stones, K_swordGrimoire, K_swordTrials, K_tamedSwordSpirits, K_tech_qingyun_sword, K_techniqueBranch, K_techniqueManuals, K_techniqueMasteryExp, K_techniqueRefineLevels, K_techniqueStars, K_thunderProof, K_tombCleared, K_towerAuto, K_towerInk, K_towerStartWave, K_trials, K_tribulation, K_tribulationFoundation, K_tribulationResult, K_unlockedMeridians, K_unlockedSystems, K_unlockedTalents, K_unlockedTechniques, K_weaponForgeTier, V_boolean, V_breakthrough, V_object, V_relic_wooden_sword, V_string, V_sword, V_tech_qingyun_sword } from '../data/natalCraft/compactKeys';
import {validLifetime23,validRites23} from './natalCraft/lifetime/validate';
import {readLifetime,reconcileGuardView24} from './natalCraft/lifetime/core';
import { checkLives } from './chronicle/livesRead';
import { readTiandao } from './chronicle/tiandaoRead';
import { initialTowerInk, readSavedTower } from './towerInkState';
import { validInvitations } from './progressionEconomy/invitationClock';
import { manualKiln, readBatchSettings, readKilnSettings, stopWarm, canAutoWarm } from './alchemyEngine';
import { makeLog } from '../utils/gameLog';
import { singularitySeats } from './singularityEngine';
import { DAO_IDS, DAO_LADDER } from '../data/daoLadder';
import { SWORD_GRIMOIRE, SWORD_SPIRITS, SWORD_TOMB_STAGES } from '../data/swordDao';
import { PILL_MAP } from '../data/pills';
import { REALMS } from '../data/realms';
import { RIVAL_BY_ID, RIVAL_STAGE_BY_ID } from '../data/sectRivals';
import { DRILL_RTS_MAPS } from '../data/sectRtsDrills';
import type { GameState, SectRtsProgress } from '../types/game';
import { seededRandom } from '../utils/random';
import { createBazaarState } from './bazaarEngine';
import { createEmptyCaveGrid, generateCaveLeylines } from './caveGrid';
import { createCloneState } from './cloneEngine';
import { emptyStarCoreSockets, TALENT_PRESET_LIMIT } from './constellationEngine';
import { unlockCarriedProof } from './daoInheritanceEngine';
import { createGachaState } from './gachaEngine';
import { readStarGuardians, validFirstBond } from './starGuardians/engine';
import { readStoryJournal } from './storyJournalEngine';
import { equipmentPatch } from './gearSetEngine';
import { calculateOfflineProgress, OFFLINE_NOTICE_SEC } from './offlineEngine';
import { createSectState } from './sectEngine';
import { emptySectLegacySupplies } from './sectLegacyEngine';
import { DISCIPLE_TRAITS, SECT_FIELD_SUPPLY, SECT_STELE_LIMIT, SPIRIT_ROOTS, VEIN_MAP } from '../data/sect';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';

export { SAVE_KEY } from '../saveKey';
import { permanentSwordProgress } from './swordDaoEngine';

export const SCHEMA_VERSION = 22;

export { makeLog };

export function createInitialState(now = Date.now(), leylineRandom = seededRandom(now)): GameState {
  return {
    [K_schemaVersion]: SCHEMA_VERSION,
    [K_lives]: undefined, tiandao: undefined, [K_relicLifetime]: undefined,
    [K_lastSavedAt]: now,
    activeTab: 'meridian',
    [K_unlockedSystems]: [...REALMS[0].unlocksSystems],
    soundEnabled: true, [K_screenShakeEnabled]: true,
    mainQuest: {}, storyChoices: {}, storyBossVictories: [], storyMarks: [],
    sideQuestProgress: {}, sideQuestBest: {},
    greaterMeridianRoute: null,
    chiefDiscipleId: null, sectDefenseWins: 0, sectInvasion: null,
    arenaGauntletWins: 0, lifeGauntletWins: 0,
    clearedSpecialFloors: [],
    starCoreShards: 0,
    [K_realmIndex]: 0, [K_realmSubStage]: 0, ascensionMirrorCleared: false, [K_immortalRank]: 0,
    realmCelebration: null,
    goldenCoreGrade: 0, [K_tribulationFoundation]: 0, [K_tribulation]: null,
    [K_tribulationResult]: null,
    qi: 20, [K_spirit]: 10, [K_spiritStones]: 75,
    retreatIntent: V_breakthrough, leylineLevel: 0, swordVaultLevel: 0,
    pillRefinedEssence: 0, combinedFinePills: {}, pillRefinedCounts: {}, pillTributeCounts: {}, discipleTraining: {}, retreatBonusQi: 0,
    bossInsightLevels: {}, [K_bossBreakStacks]: 0, bossBreakProgressSec: 0,
    towerManualFirstClears: [], [K_lifeManualTowerWave]: 0, goldenCoreCombatProof: false,
    sweepRelicPity: 0, sweepProgressSec: 0, sweepSerial: 0, caveStoneCarry: 0, dispatchStoneCarry: 0, cloneStoneCarry: 0, caveStoneOverflow: 0, dispatchStoneOverflow: 0,
    starDust: 0, starDustLevel: 0, starDustProgressSec: 0,
    [K_bodyTemperExp]: 0, [K_deductionPoints]: 0, [K_deductionPointsEarned]: 0,
    talentPoints: 0, talentPointsEarned: 0, starIdleProgressSec: 0, starIdlePointsEarned: 0, [K_unlockedTalents]: [], talentRanks: {},
    litConstellations: [], activeConstellations: [], ownedStarCores: [],
    starCoreSockets: emptyStarCoreSockets(),
    talentPresets: Array(TALENT_PRESET_LIMIT).fill(null),
    rewardedTalentKeystones: [], talentRespecs: 0, deductionTalentExchanges: 0,
    defeatedMasters: [], lifeDefeatedMasters: [],
    [K_activeSchoolId]: null, [K_schoolRank]: 0, claimedSchoolTrials: [], earnedSchoolSeals: [],
    lifeStartTreasureDraws: 0,
    pendingCuratedPick: null, queuedCuratedPicks: [],
    longevityChests: {}, longevityChestProgressSec: 0, longevityEssenceOpens: 0,
    immortalSeekTokens: 0,
    wishArchetype: null,
    bazaar: createBazaarState(seededRandom(now)),
    [K_gacha]: createGachaState(),
    pillToxicity: 0, [K_heartDemon]: 0,
    timeDew: 3, // 赠送少量岁月凝露方便新玩家体验加速
    timeWarpRemainingSec: 0,
    [K_unlockedMeridians]: ['dantian'],
    meridianFlowFocus: 'qi',
    meridianOverclockLevel: 0,
    [K_caveGrid]: createEmptyCaveGrid(),
    caveCare: undefined, idleClock: undefined,
    caveLeylines: generateCaveLeylines(leylineRandom),
    caveBlueprint: null, [K_pocketCores]: [],
    selectedBuildingId: 'spirit_spring',
    selectedSeedId: 'green_spirit_grass',
    [K_daoEssence]: 0, learnedLaws: [], equippedLaws: [],
    herbs: {},
    pills: {}, learnedRecipes: [], spiritFires: [], discoveredSpiritFires: [], spiritFire: null,
    [K_battlePillSlots]: [null, null],
    [K_alchemy]: {
      fireMode: 'gentle', selectedRecipeId: 'qi_gathering_pill', autoCraft: true, batch: null,
    },
    [K_unlockedTechniques]: [V_tech_qingyun_sword],
    [K_equippedTechniques]: [V_tech_qingyun_sword],
    [K_ownedRelics]: [V_relic_wooden_sword],
    ...equipmentPatch({ weapon: V_relic_wooden_sword, armor: null, artifact: null, ornament: null, natal: null }),
    [K_historicalRelics]: [V_relic_wooden_sword], [K_historicalTechniques]: [V_tech_qingyun_sword], [K_starterReplicaIds]: [], [K_phantomRelicIds]: [],
    [K_relicAffixes]: {}, [K_pendingRelicRoll]: null, rescueEvent: null, [K_reforgeStones]: 0, [K_immortalReforge]: { day: '', used: 0 },
    [K_relicStars]: { [K_relic_wooden_sword]: 1 },
    [K_techniqueStars]: { [K_tech_qingyun_sword]: 1 },
    [K_relicRefineLevels]: {}, [K_techniqueRefineLevels]: {},
    [K_relicSpiritExp]: { [K_relic_wooden_sword]: 0 },
    [K_towerInk]: initialTowerInk(),
    [K_towerAuto]: {
      enabled: true, mode: 'push', currentWave: 1, [K_blockedBossWave]: null, blockedKind: null, blockedRequiredPower: null, blockedPowerRatio: null, bossReadyToChallenge: false, progressSec: 0,
      bankedLoot: { [K_spiritStones]: 0, [K_relicEssence]: 0, herbs: 0 },
    },
    [K_bestTowerWave]: 0, [K_towerStartWave]: null, [K_imprintedSweepWave]: 0,
    towerPeakWave: 0, towerRewardWave: 0, towerTokenWave: 0,
    sceneIntrosSeen: [],
    [K_clones]: createCloneState(),
    sect: createSectState(),
    [K_sectRts]: initialSectRtsProgress(),
    [K_sectTeaching]: {}, [K_sectSteles]: [], [K_sectLegacyPending]: null, [K_sectLegacySupplies]: emptySectLegacySupplies(),
    [K_sectLegacyElders]: [], [K_sectCauldronLife]: null, [K_hereditaryVeinId]: null, sectTournament: null,
    [K_relicInscriptions]: {},
    [K_refiningTrial]: null,
    [K_refiningResult]: null,
    ownedCurios: [], equippedCurios: [],
    farmMutationRecords: [],
    claimedCodexMilestones: [],
    [K_discoveredCodex]: ['codex_relic_bamboo', 'codex_tech_qingyun'],
    [K_daoTiers]: {}, [K_everDaoTiers]: {}, daoClues: [], daoPity: {}, tracking: 'main', trackedDaoId: null, carriedProofId: null, [K_daoEvidence]: {},
    [K_crossRealmRecords]: [], [K_swordGrimoire]: [], [K_equippedGrimoire]: [],
    [K_tamedSwordSpirits]: [], [K_boundSwordSpirits]: {}, swordBreakerStance: false,
    [K_swordTrials]: { puzzlesCleared: [], shallowBestStage: 0, examinersCleared: [], deepClearedCount: 0, exams: {}, [K_tombCleared]: 0, tombBoons: [], [K_thunderProof]: false, [K_nineThunderRelics]: [] },
    [K_lifeDoctrine]: 'free', [K_awakenedSingularities]: [], [K_activeSingularities]: [], [K_everAwakenedSingularities]: [],
    alchemyBrewCount: 0, marketTurnover: 0,
    [K_natalWeaponId]: null, [K_weaponForgeTier]: {}, [K_relicEssence]: 0, [K_relicLockedAffix]: {},
    [K_mainTechniqueId]: V_tech_qingyun_sword, [K_techniqueMasteryExp]: {}, [K_techniqueBranch]: {}, [K_techniqueManuals]: [],
    gearFocusPath: 'solo',
    arenaPactClears: {}, schoolGrandmasterCleared: [],
    [K_reincarnationChronicle]: [],
    [K_reincarnationCount]: 0, [K_lifeStartCodexCount]: 3, [K_daoFruits]: 0, daoUpgrades: {},
    [K_activeDestinyId]: null, [K_pendingDestinyChoices]: [], [K_inheritedRelicIds]: [],
    inheritedStarCores: [], [K_inheritedSpiritFire]: null, inheritedCurios: [],
    clearedKarmaRealms: [], calamityLevel: 0, maxCalamityCleared: 0,
    [K_trials]: { activeId: null, [K_completed]: [] },
    [K_ascensionCount]: 0, [K_immortalSource]: 0, immortalTalents: {}, [K_abyssBestWave]: 0,
    [K_epochInheritance]: null, [K_ascensionTrial]: null,
    [K_ascensionResult]: null,
    [K_pendingOfflineSummary]: null,
    logs: [makeLog('info', '初入仙途，一盏玄灯伴身。先引气冲开穴位，或前往秘境试剑！')],
  };
}

const transientState = {
  realmCelebration: null, [K_pendingOfflineSummary]: null, [K_tribulationResult]: null, [K_refiningResult]: null, [K_ascensionResult]: null,
};

const inIntegerRange = (value: number, min: number, max: number) =>
  Number_isInteger(value) && value >= min && value <= max;
const objectRecord = (value: unknown): value is object =>
  value !== null && typeof value === V_object && !Array_isArray(value);

function validSectPhase2(state: GameState) {
  const life = state[K_reincarnationCount] + 1;
  const validArt = (art: import('../types/longLife').SectArt) =>
    Object_hasOwn(TECHNIQUE_MAP, art.techniqueId) && [1, 2, 3][K_includes](art.score);
  if (!Array_isArray(state[K_sectSteles]) || state[K_sectSteles][K_length] > SECT_STELE_LIMIT ||
    state[K_sectSteles].some((stele) => stele.id !== `${stele[K_lifeNumber]}:${stele.discipleId}` ||
      !inIntegerRange(stele[K_lifeNumber], 1, life) ||
      !Number_isInteger(stele.discipleId) || !Object_hasOwn(SPIRIT_ROOTS, stele.root) || !validArt(stele.art) ||
      stele.traits[K_length] !== 2 || stele.traits.some((id) => !Object_hasOwn(DISCIPLE_TRAITS, id)))) return false;
  const steles = new Set(state[K_sectSteles].map(({ id }) => id));
  const elders = new Set(state[K_sectLegacyElders]);
  if (steles.size !== state[K_sectSteles][K_length] || !Array_isArray(state[K_sectLegacyElders]) ||
    elders.size !== state[K_sectLegacyElders][K_length] || elders.size > 2 ||
    [...elders].some((id) => !state[K_sectSteles].some((stele) => stele.id === id && stele[K_lifeNumber] < life))) return false;
  if (state[K_sectCauldronLife] !== null && (!inIntegerRange(state[K_sectCauldronLife], 1, life) || state[K_everDaoTiers][K_sect_court] !== 7)) return false;
  if (state[K_hereditaryVeinId] !== null && (!state[K_sectCauldronLife] || !Object_hasOwn(VEIN_MAP, state[K_hereditaryVeinId]))) return false;
  const pending = state[K_sectLegacyPending];
  if (pending && (pending.sourceLife !== life - 1 || pending.claimLife !== life ||
    !Number_isFinite(pending.faith) || !Number_isInteger(pending.personalVeins) || typeof pending.claimed !== V_boolean)) return false;
  const caps = { [K_stones]: 432, grass: 11, fragments: 3, pages: 1 } as const;
  if ((Object_keys(caps) as (keyof typeof caps)[]).some((key) => !inIntegerRange(state[K_sectLegacySupplies][key], 0, caps[key]))) return false;
  const relics = new Set<string>();
  for (const [id, lesson] of Object_entries(state[K_sectTeaching])) {
    const { art, [K_relicId]: relicId, supply, practiceSec } = lesson;
    if (!state.sect.disciples.some((disciple) => disciple.id === Number(id)) ||
      (art && (!validArt(art) || (art.steleId && !steles.has(art.steleId)))) ||
      (practiceSec !== undefined && (!Number_isFinite(practiceSec) || practiceSec < 0)) ||
      (supply && !(supply.kind === 'pill' ? PILL_MAP[supply.id]?.battleOnly :
        supply.kind === 'curio' && SECT_FIELD_SUPPLY.some((curio) => curio === supply.id)))) return false;
    if (relicId) {
      if (!Object_hasOwn(RELIC_MAP, relicId) || !state[K_ownedRelics][K_includes](relicId) ||
        state[K_equippedRelics][K_includes](relicId) || state[K_inheritedRelicIds][K_includes](relicId) || relics.has(relicId)) return false;
      relics.add(relicId);
    }
  }
  const meet = state.sectTournament;
  if (meet && (!['regular', 'champion', 'challenge'][K_includes](meet.kind) || !['active', 'won', 'lost'][K_includes](meet[K_status]) ||
    !inIntegerRange(meet[K_round], 0, 2) ||
    (meet.veinId !== null && !Object_hasOwn(VEIN_MAP, meet.veinId)) || (meet.kind === 'challenge' && !meet.veinId) ||
    !Array_isArray(meet.results) || meet.results[K_length] > (meet[K_status] === 'active' ? 2 : 3) ||
    meet.results.some((result) => typeof result !== V_boolean))) return false;
  const bout = meet?.bout;
  return !bout || (bout.names[K_length] === (meet.results[K_length] === 1 ? 3 : 1) && bout.roots[K_length] === bout.names[K_length] &&
    bout.roots[K_every]((root) => Object_hasOwn(SPIRIT_ROOTS, root)) && Number_isFinite(bout.power) &&
    Number_isFinite(bout.bonus) && bout.bonus >= 0 && bout.bonus <= (bout.names[K_length] === 3 ? .065 : .10) &&
    bout.exchanges[K_length] <= 2 && bout.exchanges[K_every]((result) => typeof result === V_boolean));
}

const initialSectRtsProgress = (): SectRtsProgress => ({
  [K_firstClearedVeins]: [], everVictories: 0, everClearedRoots: [], bestClearSec: {},
  [K_clearedRivalStages]: [], [K_clearedRivalSects]: [], clearedDrills: [], maxUpsetGap: 0,
});

function readSectRtsProgress(saved: Partial<SectRtsProgress> | undefined): SectRtsProgress | null {
  if (saved !== undefined && !objectRecord(saved)) return null;
  const progress = { ...initialSectRtsProgress(), ...saved };
  const ids = (value: unknown, table: object) => Array_isArray(value) &&
    value[K_every]((id) => typeof id === V_string && Object_hasOwn(table, id)) && new Set(value).size === value[K_length];
  if (!ids(progress[K_clearedRivalStages], RIVAL_STAGE_BY_ID) || !ids(progress[K_clearedRivalSects], RIVAL_BY_ID) ||
    !ids(progress.clearedDrills, DRILL_RTS_MAPS) || !inIntegerRange(progress.maxUpsetGap, 0, 7)) return null;
  const clearedStages = new Set(progress[K_clearedRivalStages]);
  if (progress[K_clearedRivalSects].some((id) => !RIVAL_BY_ID[id as keyof typeof RIVAL_BY_ID].stages[K_every](
    ({ mapId }) => clearedStages.has(mapId)))) return null;
  return progress;
}

export function parseSave(raw: string, now = Date.now()): GameState | null {
  try {
    const data = JSON_parse(raw) as GameState | null;
    if (data?.[K_schemaVersion] !== SCHEMA_VERSION || !Number_isFinite(data[K_lastSavedAt])) return null;
    if (!Number_isInteger(data[K_realmIndex]) || !REALMS[data[K_realmIndex]] ||
        ![data.qi, data[K_spirit], data[K_spiritStones], data[K_bestTowerWave]][K_every](Number_isFinite) ||
        !Array_isArray(data[K_unlockedMeridians]) || !Array_isArray(data[K_unlockedSystems]) ||
        !data.mainQuest || !Array_isArray(data[K_caveGrid]) || ![5, 6][K_includes](data[K_caveGrid][K_length]) ||
        data[K_caveGrid].some(row => !Array_isArray(row) || row[K_length] !== data[K_caveGrid][K_length] || row.some(cell => !cell)) ||
        !Object_hasOwn(PILL_MAP, data[K_alchemy]?.selectedRecipeId) ||
        (data[K_alchemy].batch && (!Object_hasOwn(PILL_MAP, data[K_alchemy].batch.recipeId) ||
          !Number_isFinite(data[K_alchemy].batch.durationSec) || data[K_alchemy].batch.durationSec <= 0))) return null;
    if (!validGrandFields(data) || !validPlayerLoop(data)) return null;
    if (data.invitations !== undefined && !validInvitations(data.invitations)) return null;
    const receipt = data.delegationReceipt;
    if (receipt !== undefined && (!objectRecord(receipt) || !Number.isSafeInteger(receipt.serial) ||
        receipt.serial < 1 || typeof receipt.intent !== 'string' || !receipt.intent.length || receipt.intent.length > 16384)) return null;
    const clock = data.idleClock;
    if (clock !== undefined && (!objectRecord(clock) ||
        ![clock.seed, clock.farms, clock.furnace, clock.sweepRuns, clock.drops][K_every](n => Number_isSafeInteger(n) && n >= 0) ||
        clock.seed > 0xffffffff || ![clock.bountySec, clock.dropSec][K_every](n => Number_isFinite(n) && n >= 0) ||
        (clock.sweepCarry !== undefined && (!Number_isFinite(clock.sweepCarry) || clock.sweepCarry < 0 || clock.sweepCarry >= 1)) ||
        (clock.temperQi !== undefined && (!Number_isFinite(clock.temperQi) || clock.temperQi < 0)) ||
        (clock.temperRealm !== undefined && (!Number_isSafeInteger(clock.temperRealm) || !REALMS[clock.temperRealm])))) return null;
    const breath = clock?.breath;
    if (breath !== undefined && (!objectRecord(breath) ||
        ![breath.realm, breath.peak, breath.reward, breath.codex][K_every](n => Number_isSafeInteger(n) && n >= 0) ||
        !REALMS[breath.realm] || !Number_isFinite(breath.seconds) || breath.seconds < 0 || breath.seconds >= 28_800)) return null;
    const care = data.caveCare;
    if (care !== undefined && (!objectRecord(care) ||
        typeof care.autoGather !== V_boolean || typeof care.gentleSealUsed !== V_boolean ||
        !Array_isArray(care.decor) || care.decor[K_length] > 2 || new Set(care.decor).size !== care.decor[K_length] ||
        care.decor.some(id => !['pine', V_sword, 'tea'][K_includes](id)))) return null;
    const kept = data[K_caveGrid].flat()[K_filter](cell => cell.farm?.keptSec !== undefined);
    if (kept[K_length] > 2 || kept.some(cell => cell.buildingId !== 'herb_plot' || !cell.farm?.herbId ||
        !Number_isFinite(cell.farm.keptSec) || cell.farm.keptSec! < 0)) return null;
    const alchemy = { ...data[K_alchemy], ...readKilnSettings(data[K_alchemy]),
      batch: data[K_alchemy].batch && { ...data[K_alchemy].batch, ...readBatchSettings(data[K_alchemy].batch) } };
    const sectRts = readSectRtsProgress(data[K_sectRts]);
    const towerInk = readSavedTower(data[K_towerInk], data[K_bestTowerWave]);
    if (!sectRts || !towerInk) return null;
    if (data[K_clones] !== undefined && !objectRecord(data[K_clones])) return null;
    const storyJournal = data.storyJournal !== undefined ? readStoryJournal(data.storyJournal) : undefined;
    if (storyJournal === null) return null;
    const carry = data.sect?.outerCarry;
    const fraction = (n: number) => Number.isFinite(n) && n >= 0 && n < 1;
    if (![data.caveStoneCarry, data.dispatchStoneCarry, data.cloneStoneCarry].every(fraction) ||
        (carry !== undefined && (!objectRecord(carry) || !fraction(carry.crimson_ginseng) || !fraction(carry.scorpion_grass)))) return null;
    // Only project persisted fields. An imported object must never replace a Store action.
    const fields = Object_fromEntries(SAVE_FIELDS.filter(key => Object_hasOwn(data, key)).map(key => [key, data[key]]));
    const base = createInitialState(now, seededRandom(clock?.seed ?? 0));
    const loaded: GameState = {
      ...base, ...fields, ...transientState, [K_alchemy]: alchemy, [K_sectRts]: sectRts, [K_towerInk]: towerInk,
      ...(data.starGuardians !== undefined ? { starGuardians: readStarGuardians(data) } : {}),
      ...(storyJournal !== undefined ? { storyJournal } : {}),
      [K_clones]: { ...base[K_clones], ...data[K_clones] }, [K_lastSavedAt]: Math_min(now, data[K_lastSavedAt]),
    };
    if (loaded.grandTowerScale === 600) {
      loaded.caveCare ??= manualGarden();
      const k = loaded.alchemy, order = k.order;
      if (!order) loaded.alchemy = manualKiln(k);
      else if (!k.autoCraft || !k.orderOnly || !receipt || !canAutoWarm(k,loaded.spiritFire ?? undefined) ||
          !loaded.unlockedSystems.includes('alchemy') || order.life !== loaded.reincarnationCount ||
          order.ascension !== loaded.ascensionCount || order.reserve !== (k.reserve ?? 0))
        loaded.alchemy = stopWarm(manualKiln(k),'changed');
    }
    const trials = loaded.swordTrials;
    loaded.swordTrials = { ...trials, ...permanentSwordProgress(trials) };
    if (!Number.isSafeInteger(trials.lastDeepRun)) delete loaded.swordTrials.lastDeepRun;
    if ((data[K_relicLifetime] !== undefined && !validLifetime23(loaded)) || !validRites23(loaded)) return null;
    if (loaded[K_lives] !== undefined && !checkLives(loaded)) return null;
    if (loaded.tiandao !== undefined) loaded.tiandao = readTiandao(loaded.tiandao, loaded);
    if (!validSectPhase2(loaded) || !Array_isArray(loaded[K_activeSingularities]) || loaded[K_activeSingularities][K_length] > singularitySeats(loaded) ||
      !Array_isArray(loaded[K_crossRealmRecords]) || !Array_isArray(loaded[K_equippedGrimoire]) || loaded[K_equippedGrimoire][K_length] > 3 ||
      !Array_isArray(loaded[K_swordGrimoire]) || !loaded[K_swordGrimoire][K_every]((id) => Object_hasOwn(SWORD_GRIMOIRE, id)) ||
      !Array_isArray(loaded[K_tamedSwordSpirits]) || !loaded[K_tamedSwordSpirits][K_every]((id) => Object_hasOwn(SWORD_SPIRITS, id)) ||
      Object_keys(loaded[K_boundSwordSpirits])[K_length] > 2 ||
      !inIntegerRange(loaded[K_swordTrials][K_tombCleared], 0, SWORD_TOMB_STAGES[K_length])) return null;
    for (const tiers of [loaded[K_daoTiers], loaded[K_everDaoTiers]]) {
      if (DAO_IDS.some((id) => {
        const tier = tiers[id] ?? 0;
        return !inIntegerRange(tier, 0, DAO_LADDER[id].maxTier);
      })) return null;
    }
    const ev = loaded[K_daoEvidence];
    if (ev) {
      const nonNegInts = [
        ev.caveTdPaidChapters, ev.marketPokerPaidWins, ev.caveTdStars, ev.caveTdChapters, ev.caveTdHeroicClears, ev.caveTdIronClears,
        ev.caveTdBestEndless, ev.caveTdBossesCleared,
        ev.marketPokerWins, ev.marketPokerMaxStake, ev.marketPokerDeckStamps,
        ev.marketPokerUniqueDecks, ev.marketPokerChallenges, ev.marketPokerBestEndless,
      ];
      if (nonNegInts.some((n) => n !== undefined && (!Number_isSafeInteger(n) || n < 0))) return null;
      if (ev.caveTdPaidBosses !== undefined && (!Array_isArray(ev.caveTdPaidBosses) ||
        new Set(ev.caveTdPaidBosses).size !== ev.caveTdPaidBosses.length ||
        ev.caveTdPaidBosses.some(n => !inIntegerRange(n, 1, 5)))) return null;
      if ((ev.caveTdPaidChapters ?? 0) > Math_min(5, ev.caveTdChapters ?? 0) ||
          (ev.marketPokerPaidWins ?? 0) > (ev.marketPokerWins ?? 0)) return null;
      if (ev.caveTdClaimedChapters !== undefined && (!Array_isArray(ev.caveTdClaimedChapters) ||
        ev.caveTdClaimedChapters.some((n) => !Number_isSafeInteger(n) || n < 0))) return null;
      if (ev.caveTdClaimedMilestones !== undefined && (!Array_isArray(ev.caveTdClaimedMilestones) ||
        ev.caveTdClaimedMilestones.some((s) => typeof s !== V_string))) return null;
      if (ev.marketPokerClaimedMilestones !== undefined && (!Array_isArray(ev.marketPokerClaimedMilestones) ||
        ev.marketPokerClaimedMilestones.some((s) => typeof s !== V_string))) return null;
    }
    return reconcileGuardView24(loaded);
  } catch {
    return null;
  }
}

export const manualGarden = (): NonNullable<GameState['caveCare']> =>
  ({ autoGather:false, decor:[], gentleSealUsed:false });

export function createGrandInitialState(now = Date.now(), previousLife?: GameState): GameState {
  const initial = createInitialState(now);
  return { ...initial, ...grandLifeDefaults(previousLife),
    alchemy:manualKiln(initial.alchemy), caveCare:manualGarden(),
    swordTrials: { ...initial.swordTrials, ...previousLife && permanentSwordProgress(previousLife.swordTrials) },
    idleClock: { seed: previousLife?.idleClock?.seed ?? (now >>> 0), farms: 0, furnace: 0, bountySec: 0, sweepRuns: 0, dropSec: 0, drops: 0 },
    towerAuto: { ...initial.towerAuto, mode: 'farm' } };
}

const SAVE_FIELDS = Object_keys({ ...createInitialState(), ...grandLifeDefaults(),
  starGuardians: undefined, storyJournal: undefined, invitations:undefined, delegationReceipt:undefined,
  worldBoss: undefined, reincarnationArtifacts: undefined, daoMastery: undefined, dailyRoutine: undefined, starterGuardianPicked: undefined }) as (keyof GameState)[];

export function serializeSave(state: GameState, now = Date.now()): string {
  const values = Object_fromEntries(SAVE_FIELDS.map((key) => [key, state[key]]));
  // No victories yet: preserve the original save bytes, including field order.
  const { puzzlesCleared, shallowBestStage, examinersCleared, deepClearedCount, ...life } = state.swordTrials;
  if (!puzzlesCleared?.length && !shallowBestStage && !examinersCleared?.length && !deepClearedCount) {
    values[K_swordTrials] = life;
  }
  return JSON_stringify({
    ...values, ...(state[K_relicLifetime]&&{[K_relicLifetime]:readLifetime(state)}), ...transientState, [K_schemaVersion]: SCHEMA_VERSION, [K_lastSavedAt]: now, logs: state.logs[K_slice](0, 25),
  });
}

export function resumeCultivation(state: GameState, now = Date.now(), pending = state[K_pendingOfflineSummary], towerPaused = false): GameState {
  const elapsed = Math_max(0, (now - state[K_lastSavedAt]) / 1000);
  const opened = { ...state, ...unlockCarriedProof(state) };
  const { [K_nextState]: nextState, summary } = calculateOfflineProgress(opened, elapsed, undefined, towerPaused);
  return { ...opened, ...nextState, [K_lastSavedAt]: Math_max(now, state[K_lastSavedAt]), [K_pendingOfflineSummary]: elapsed >= OFFLINE_NOTICE_SEC ? summary : pending };
}

export function encodeSave(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  return btoa(Array_from(bytes, (byte) => String.fromCharCode(byte)).join(''));
}

export function decodeSave(code: string): GameState | null {
  try {
    const bytes = Uint8Array.from(atob(code.trim()), (char) => char[K_charCodeAt](0));
    return parseSave(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
}

function validGrandFields(s: GameState) {
  const nat = (n: number) => Number.isSafeInteger(n) && n >= 0;
  const amount = (n: number) => Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER;
  const optionalNat = (n?: number) => n === undefined || nat(n);
  const trial = s.tribulation as (GameState['tribulation'] & { demonRite?: number }) | null;
  const ascension = s.ascensionTrial as (GameState['ascensionTrial'] & { demonRite?: number }) | null;
  if (s.grandTowerScale !== undefined && s.grandTowerScale !== 600 ||
      s.domainSegment !== undefined && ![0,1].includes(s.domainSegment) ||
      s.minorSubStage !== undefined && ![0,1,2,3].includes(s.minorSubStage) ||
      s.heartDemonGauge !== undefined && !inIntegerRange(s.heartDemonGauge, 0, 100) ||
      s.demonTribulationBonus !== undefined && ![0,.12,.25].includes(s.demonTribulationBonus) ||
      s.daoClarityUntil !== undefined && !amount(s.daoClarityUntil) ||
      [trial?.demonRite, ascension?.demonRite].some(g => g !== undefined && (s.grandTowerScale !== 600 || ![.12,.25].includes(g))) ||
      ![s.heartDemonFrontier,s.chainPushBest,s.demonSlayCount].every(optionalNat)) return false;
  if (s.grandTowerScale === 600 && (!nat(s.bestTowerWave) || ![0,1,2].includes(s.realmSubStage) ||
      s.domainSegment === 1 && ![4,5].includes(s.realmIndex))) return false;
  const earned = s.demonTribulationBoxRealms;
  if (earned !== undefined && (!Array.isArray(earned) || new Set(earned).size !== earned.length ||
      !earned.every(r => inIntegerRange(r, 1, 11)))) return false;
  const ids = new Set<string>();
  function box(b: GrandLootBox) {
    if (!objectRecord(b) || typeof b.id !== 'string' || !b.id.trim() || ids.has(b.id) ||
        typeof b.label !== 'string' || !b.label.trim() || !nat(b.stage) || b.stage === 0 ||
        !['blood_pouch','essence_coffer','demon_relic_box','idle_fortune_box','tribulation_box'].includes(b.kind) ||
        !['jade','gold','crimson'].includes(b.rarity) || !nat(b.stones) || !nat(b.essence) ||
        !optionalNat(b.reforgeStones) || !optionalNat(b.seekTokens) ||
        b.embryo !== undefined && typeof b.embryo !== 'boolean') return false;
    ids.add(b.id);
    return true;
  }
  const pool: DemonLedger | undefined = s.heartDemonPool;
  if (pool !== undefined) {
    if (!objectRecord(pool) || ![pool.lockedStones,pool.unlockedStones,pool.effectiveMinutes,pool.rollingCashMinUsed].every(amount) ||
        pool.rollingCashMinUsed > 6 || !nat(pool.qualifiedFrontierClears) ||
        !optionalNat(pool.chain) || !optionalNat(pool.embryosUsed) ||
        pool.unlockedMinutes !== undefined && !amount(pool.unlockedMinutes) ||
        pool.runClosed !== undefined && typeof pool.runClosed !== 'boolean' ||
        !Array.isArray(pool.pendingBoxes) || !pool.pendingBoxes.every(box)) return false;
    const timestamp = (n: number, cooldown: number) => n === -cooldown || amount(n) && n <= pool.effectiveMinutes;
    if (!timestamp(pool.lastGoblinCashMin,360) || !timestamp(pool.lastAvatarCashMin,720) ||
        !timestamp(pool.lastEmbryoMin,30) || !timestamp(pool.lastMaterialPackMin,10)) return false;
    const rows = pool.receipts;
    if (rows !== undefined && (!Array.isArray(rows) || !rows.every(r => objectRecord(r) && amount(r.at) &&
        r.at <= pool.effectiveMinutes && amount(r.minutes) && r.minutes <= 6) ||
        Math.abs(rows.reduce((sum,r) => sum + r.minutes, 0) - pool.rollingCashMinUsed) > 1e-8)) return false;
    const e = pool.encounter;
    if (e !== undefined && (!objectRecord(e) || !nat(e.stage) || !e.stage || !inIntegerRange(e.seed,0,0xffffffff) ||
        !inIntegerRange(e.gauge,0,100) || e.qualified !== true || !amount(e.pressureZ) || !amount(e.q) || e.q > 1 ||
        !amount(e.rate) || !e.rate || ![null,'light_pouch','crimson_goblin','corrupted_general','demon_avatar'].includes(e.intrusion))) return false;
  }
  const coffer = s.idleClock?.cofferEvolution;
  if (coffer !== undefined && (!objectRecord(coffer) || !nat(coffer.serial) ||
      !amount(coffer.carrySec) || coffer.carrySec >= COFFER_PERIOD_SEC || ![0, nodes.gear_forge_star.unlockStage, nodes.gear_affix_reforge.unlockStage].includes(coffer.starterStage))) return false;
  const rush = s.idleClock?.frontierRush;
  if (rush !== undefined && (!objectRecord(rush) || !coffer || !nat(rush.serial) ||
      rush.serial < RUSH_PERIODS || rush.serial > coffer.serial || !inIntegerRange(rush.through, 1, Math.min(600, s.bestTowerWave + RUSH_STAGES)))) return false;
  const bank = s.idleChestBank;
  if (bank === undefined) return true;
  return objectRecord(bank) && nat(bank.nextUnitSeq) && amount(bank.carrySec) && bank.carrySec < 300 &&
    [bank.carryBaseStones,bank.looseStones,bank.pendingEssence].every(amount) && Array.isArray(bank.sealedUnits) &&
    bank.sealedUnits.every((u,i,units) => objectRecord(u) && nat(u.seq) && u.seq < bank.nextUnitSeq &&
      (!i || u.seq > units[i-1].seq) && amount(u.baseStones) && ['none','double','box'].includes(u.crit) &&
      (u.crit === 'box' ? u.box !== undefined && box(u.box) && u.box.kind === 'idle_fortune_box' : u.box === undefined));
}

function validPlayerLoop(s: GameState) {
  const nat = (x: number, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(x) && x >= 0 && x <= max;
  const unique = (a: unknown[]) => Array.isArray(a) && new Set(a).size === a.length;
  const keys = (obj: object, allowed: readonly string[]) => objectRecord(obj) && Object.keys(obj).every(k => allowed.includes(k));
  if (s.starterGuardianPicked !== undefined && typeof s.starterGuardianPicked !== 'boolean') return false;
  const pair = s.starGuardians?.firstBond;
  if (pair !== undefined && (!validFirstBond(pair) || !objectRecord(s.starGuardians!.owned))) return false;
  const m = s.daoMastery;
  if (m !== undefined) {
    if (!keys(m, ['exp', 'naturalTier', 'study']) || m.study !== undefined && !validStudy(m.study) || !keys(m.exp, DAO_IDS) || !keys(m.naturalTier, DAO_IDS)) return false;
    for (const dao of DAO_IDS) {
      const exp = m.exp[dao] === undefined ? 0 : m.exp[dao];
      const tier = m.naturalTier[dao] === undefined ? 0 : m.naturalTier[dao];
      if (!nat(exp) || !nat(tier, DAO_MASTERY_EXP_THRESHOLDS.length - 1) || daoExpToTier(exp) !== tier) return false;
    }
  }
  const a = s.reincarnationArtifacts;
  if (a !== undefined) {
    if (!keys(a, ['owned', 'pendingChoices']) || !keys(a.owned, Object.keys(REINCARNATION_ARTIFACT_MAP)) ||
      Object.values(a.owned).some(n => !nat(n, MAX_ARTIFACT_STARS) || n < 1) ||
      !unique(a.pendingChoices) || a.pendingChoices.length > 3) return false;
    const canUpgrade = Object.keys(a.owned).length === Object.keys(REINCARNATION_ARTIFACT_MAP).length;
    for (const id of a.pendingChoices) {
      if (typeof id !== 'string' || !Object.hasOwn(REINCARNATION_ARTIFACT_MAP, id) ||
        (a.owned[id] && (!canUpgrade || a.owned[id] === MAX_ARTIFACT_STARS))) return false;
    }
  }
  const w = s.worldBoss;
  if (w !== undefined) {
    if (!keys(w, ['records', 'crystals', 'tickets', 'lastTicketAt', 'lifeRebirthSeals', 'shopPurchases']) ||
      !nat(w.tickets, worldBossTicketCap(s)) || !nat(w.lastTicketAt, 8640000000000000) || !nat(w.crystals) ||
      !nat(w.lifeRebirthSeals, REINCARNATION_GATE_SPECS[Math.min(3, s.reincarnationCount)].requiredRebirthSeals) ||
      !keys(w.records, Object.keys(WORLD_BOSS_MAP))) return false;
    if (w.shopPurchases !== undefined && (!keys(w.shopPurchases, WORLD_BOSS_SHOP_ITEMS.map(i => i.id)) ||
      Object.values(w.shopPurchases).some(n => !nat(n)))) return false;
    for (const rec of Object.values(w.records)) {
      if (!keys(rec, ['bestBarsBroken', 'claimedBarMilestones', 'lifeSlain', 'everSlain', 'totalRaids']) ||
        typeof rec.everSlain !== 'boolean' || typeof rec.lifeSlain !== 'boolean' || (rec.lifeSlain && !rec.everSlain) ||
        !nat(rec.bestBarsBroken, WORLD_BOSS_MAX_BARS) || !nat(rec.totalRaids) || !unique(rec.claimedBarMilestones) ||
        (rec.bestBarsBroken > 0 && !rec.totalRaids) ||
        rec.claimedBarMilestones.length !== WORLD_BOSS_BAR_MILESTONES.filter(n => n <= rec.bestBarsBroken).length ||
        rec.claimedBarMilestones.some(n => n > rec.bestBarsBroken || !WORLD_BOSS_BAR_MILESTONES.some(k => k === n))) return false;
    }
  }
  const d = s.dailyRoutine;
  if (d !== undefined) {
    if (!keys(d, ['dayKey', 'completedBeats', 'raidsDoneToday', 'stagesPushedToday']) ||
      typeof d.dayKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.dayKey) ||
      new Date(d.dayKey).toISOString().slice(0, 10) !== d.dayKey || !nat(d.raidsDoneToday) ||
      !nat(d.stagesPushedToday) || !unique(d.completedBeats) || !d.completedBeats.every(id => DAILY_BEATS.includes(id))) return false;
  }
  return true;
}
