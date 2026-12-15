import { checkLives } from './chronicle/livesRead';
import { readTiandao } from './chronicle/tiandaoRead';
import { initialTowerInk, readSavedTower } from './towerInkState';
import { readBatchSettings, readKilnSettings } from './alchemyEngine';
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
import { equipmentPatch } from './gearSetEngine';
import { calculateOfflineProgress, OFFLINE_NOTICE_SEC } from './offlineEngine';
import { createSectState } from './sectEngine';
import { emptySectLegacySupplies } from './sectLegacyEngine';
import { DISCIPLE_TRAITS, SECT_FIELD_SUPPLY, SECT_STELE_LIMIT, SPIRIT_ROOTS, VEIN_MAP } from '../data/sect';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';

export { SAVE_KEY } from '../saveKey';
export const SCHEMA_VERSION = 21;

export { makeLog };

export function createInitialState(now = Date.now(), leylineRandom = seededRandom(now)): GameState {
  return {
    schemaVersion: SCHEMA_VERSION,
    lives: undefined, tiandao: undefined,
    lastSavedAt: now,
    activeTab: 'meridian',
    unlockedSystems: [...REALMS[0].unlocksSystems],
    soundEnabled: true, screenShakeEnabled: true,
    mainQuest: {}, storyChoices: {}, storyBossVictories: [], storyMarks: [],
    sideQuestProgress: {}, sideQuestBest: {},
    greaterMeridianRoute: null,
    chiefDiscipleId: null, sectDefenseWins: 0, sectInvasion: null,
    arenaGauntletWins: 0, lifeGauntletWins: 0,
    clearedSpecialFloors: [],
    starCoreShards: 0,
    realmIndex: 0, realmSubStage: 0, ascensionMirrorCleared: false, immortalRank: 0,
    realmCelebration: null,
    goldenCoreGrade: 0, tribulationFoundation: 0, tribulation: null,
    tribulationResult: null,
    qi: 20, spirit: 10, spiritStones: 75,
    retreatIntent: 'breakthrough', leylineLevel: 0, swordVaultLevel: 0,
    pillRefinedEssence: 0, combinedFinePills: {}, pillRefinedCounts: {}, pillTributeCounts: {}, discipleTraining: {}, retreatBonusQi: 0,
    bossInsightLevels: {}, bossBreakStacks: 0, bossBreakProgressSec: 0,
    towerManualFirstClears: [], lifeManualTowerWave: 0, goldenCoreCombatProof: false,
    sweepRelicPity: 0, sweepProgressSec: 0, sweepSerial: 0, caveStoneCarry: 0, dispatchStoneCarry: 0, caveStoneOverflow: 0, dispatchStoneOverflow: 0,
    starDust: 0, starDustLevel: 0, starDustProgressSec: 0,
    bodyTemperExp: 0, deductionPoints: 0, deductionPointsEarned: 0,
    talentPoints: 0, talentPointsEarned: 0, starIdleProgressSec: 0, starIdlePointsEarned: 0, unlockedTalents: [], talentRanks: {},
    litConstellations: [], activeConstellations: [], ownedStarCores: [],
    starCoreSockets: emptyStarCoreSockets(),
    talentPresets: Array(TALENT_PRESET_LIMIT).fill(null),
    rewardedTalentKeystones: [], talentRespecs: 0, deductionTalentExchanges: 0,
    defeatedMasters: [], lifeDefeatedMasters: [],
    activeSchoolId: null, schoolRank: 0, claimedSchoolTrials: [], earnedSchoolSeals: [],
    lifeStartTreasureDraws: 0,
    pendingCuratedPick: null, queuedCuratedPicks: [],
    longevityChests: {}, longevityChestProgressSec: 0, longevityEssenceOpens: 0,
    immortalSeekTokens: 0,
    wishArchetype: null,
    bazaar: createBazaarState(seededRandom(now)),
    gacha: createGachaState(),
    pillToxicity: 0, heartDemon: 0,
    timeDew: 3, // 赠送少量岁月凝露方便新玩家体验加速
    timeWarpRemainingSec: 0,
    unlockedMeridians: ['dantian'],
    meridianFlowFocus: 'qi',
    meridianOverclockLevel: 0,
    caveGrid: createEmptyCaveGrid(),
    caveCare: undefined, idleClock: undefined,
    caveLeylines: generateCaveLeylines(leylineRandom),
    caveBlueprint: null, pocketCores: [],
    selectedBuildingId: 'spirit_spring',
    selectedSeedId: 'green_spirit_grass',
    daoEssence: 0, learnedLaws: [], equippedLaws: [],
    herbs: { green_spirit_grass: 4, corrosive_vine: 2 },
    pills: {}, learnedRecipes: [], spiritFires: [], discoveredSpiritFires: [], spiritFire: null,
    battlePillSlots: [null, null],
    alchemy: {
      fireMode: 'gentle', selectedRecipeId: 'qi_gathering_pill', autoCraft: true, batch: null,
    },
    unlockedTechniques: ['tech_qingyun_sword'],
    equippedTechniques: ['tech_qingyun_sword'],
    ownedRelics: ['relic_wooden_sword'],
    ...equipmentPatch({ weapon: 'relic_wooden_sword', armor: null, artifact: null, ornament: null, natal: null }),
    historicalRelics: ['relic_wooden_sword'], historicalTechniques: ['tech_qingyun_sword'], starterReplicaIds: [], phantomRelicIds: [],
    relicAffixes: {}, pendingRelicRoll: null, rescueEvent: null, reforgeStones: 0, immortalReforge: { day: '', used: 0 },
    relicStars: { relic_wooden_sword: 1 },
    techniqueStars: { tech_qingyun_sword: 1 },
    relicRefineLevels: {}, techniqueRefineLevels: {},
    relicSpiritExp: { relic_wooden_sword: 0 },
    towerInk: initialTowerInk(),
    towerAuto: {
      enabled: true, mode: 'push', currentWave: 1, blockedBossWave: null, blockedKind: null, blockedRequiredPower: null, blockedPowerRatio: null, bossReadyToChallenge: false, progressSec: 0,
      bankedLoot: { spiritStones: 0, relicEssence: 0, herbs: 0 },
    },
    bestTowerWave: 0, towerStartWave: null, imprintedSweepWave: 0,
    towerPeakWave: 0, towerRewardWave: 0, towerTokenWave: 0,
    sceneIntrosSeen: [],
    clones: createCloneState(),
    sect: createSectState(),
    sectRts: initialSectRtsProgress(),
    sectTeaching: {}, sectSteles: [], sectLegacyPending: null, sectLegacySupplies: emptySectLegacySupplies(),
    sectLegacyElders: [], sectCauldronLife: null, hereditaryVeinId: null, sectTournament: null,
    relicInscriptions: {},
    refiningTrial: null,
    refiningResult: null,
    ownedCurios: [], equippedCurios: [],
    farmMutationRecords: [],
    claimedCodexMilestones: [],
    discoveredCodex: ['codex_herb_green', 'codex_relic_bamboo', 'codex_tech_qingyun'],
    daoTiers: {}, everDaoTiers: {}, daoClues: [], daoPity: {}, tracking: 'main', trackedDaoId: null, carriedProofId: null, daoEvidence: {},
    crossRealmRecords: [], swordGrimoire: [], equippedGrimoire: [],
    tamedSwordSpirits: [], boundSwordSpirits: {}, swordBreakerStance: false,
    swordTrials: { exams: {}, tombCleared: 0, tombBoons: [], thunderProof: false, nineThunderRelics: [] },
    legacyV20Privileges: null,
    lifeDoctrine: 'free', awakenedSingularities: [], activeSingularities: [], everAwakenedSingularities: [],
    alchemyBrewCount: 0, marketTurnover: 0,
    natalWeaponId: null, weaponForgeTier: {}, relicEssence: 0, relicLockedAffix: {},
    mainTechniqueId: 'tech_qingyun_sword', techniqueMasteryExp: {}, techniqueBranch: {}, techniqueManuals: [],
    gearFocusPath: 'solo',
    arenaPactClears: {}, schoolGrandmasterCleared: [],
    reincarnationChronicle: [],
    reincarnationCount: 0, lifeStartCodexCount: 3, daoFruits: 0, daoUpgrades: {},
    activeDestinyId: null, pendingDestinyChoices: [], inheritedRelicIds: [],
    inheritedStarCores: [], inheritedSpiritFire: null, inheritedCurios: [],
    clearedKarmaRealms: [], calamityLevel: 0, maxCalamityCleared: 0,
    trials: { activeId: null, completed: [] },
    ascensionCount: 0, immortalSource: 0, immortalTalents: {}, abyssBestWave: 0,
    epochInheritance: null, ascensionTrial: null,
    ascensionResult: null,
    pendingOfflineSummary: null,
    logs: [makeLog('info', '初入仙途，一盏玄灯伴身。先引气冲开穴位，或前往秘境试剑！')],
  };
}

const transientState = {
  realmCelebration: null, pendingOfflineSummary: null, tribulationResult: null, refiningResult: null, ascensionResult: null,
};

function validSectPhase2(state: GameState) {
  const life = state.reincarnationCount + 1;
  const validArt = (art: import('../types/longLife').SectArt) =>
    Object.hasOwn(TECHNIQUE_MAP, art.techniqueId) && [1, 2, 3].includes(art.score);
  if (!Array.isArray(state.sectSteles) || state.sectSteles.length > SECT_STELE_LIMIT ||
    state.sectSteles.some((stele) => stele.id !== `${stele.lifeNumber}:${stele.discipleId}` ||
      !Number.isInteger(stele.lifeNumber) || stele.lifeNumber < 1 || stele.lifeNumber > life ||
      !Number.isInteger(stele.discipleId) || !Object.hasOwn(SPIRIT_ROOTS, stele.root) || !validArt(stele.art) ||
      stele.traits.length !== 2 || stele.traits.some((id) => !Object.hasOwn(DISCIPLE_TRAITS, id)))) return false;
  const steles = new Set(state.sectSteles.map(({ id }) => id));
  const elders = new Set(state.sectLegacyElders);
  if (steles.size !== state.sectSteles.length || !Array.isArray(state.sectLegacyElders) ||
    elders.size !== state.sectLegacyElders.length || elders.size > 2 ||
    [...elders].some((id) => !state.sectSteles.some((stele) => stele.id === id && stele.lifeNumber < life))) return false;
  if (state.sectCauldronLife !== null && (!Number.isInteger(state.sectCauldronLife) ||
    state.sectCauldronLife < 1 || state.sectCauldronLife > life || state.everDaoTiers.sect_court !== 7)) return false;
  if (state.hereditaryVeinId !== null && (!state.sectCauldronLife || !Object.hasOwn(VEIN_MAP, state.hereditaryVeinId))) return false;
  const pending = state.sectLegacyPending;
  if (pending && (pending.sourceLife !== life - 1 || pending.claimLife !== life ||
    !Number.isFinite(pending.faith) || !Number.isInteger(pending.personalVeins) || typeof pending.claimed !== 'boolean')) return false;
  const caps = { stones: 432, grass: 11, fragments: 3, pages: 1 } as const;
  if ((Object.keys(caps) as (keyof typeof caps)[]).some((key) => !Number.isInteger(state.sectLegacySupplies[key]) ||
    state.sectLegacySupplies[key] < 0 || state.sectLegacySupplies[key] > caps[key])) return false;
  const relics = new Set<string>();
  for (const [id, lesson] of Object.entries(state.sectTeaching)) {
    const { art, relicId, supply, practiceSec } = lesson;
    if (!state.sect.disciples.some((disciple) => disciple.id === Number(id)) ||
      (art && (!validArt(art) || (art.steleId && !steles.has(art.steleId)))) ||
      (practiceSec !== undefined && (!Number.isFinite(practiceSec) || practiceSec < 0)) ||
      (supply && !(supply.kind === 'pill' ? PILL_MAP[supply.id]?.battleOnly :
        supply.kind === 'curio' && SECT_FIELD_SUPPLY.some((curio) => curio === supply.id)))) return false;
    if (relicId) {
      if (!Object.hasOwn(RELIC_MAP, relicId) || !state.ownedRelics.includes(relicId) ||
        state.equippedRelics.includes(relicId) || state.inheritedRelicIds.includes(relicId) || relics.has(relicId)) return false;
      relics.add(relicId);
    }
  }
  const meet = state.sectTournament;
  if (meet && (!['regular', 'champion', 'challenge'].includes(meet.kind) || !['active', 'won', 'lost'].includes(meet.status) ||
    !Number.isInteger(meet.round) || meet.round < 0 || meet.round > 2 ||
    (meet.veinId !== null && !Object.hasOwn(VEIN_MAP, meet.veinId)) || (meet.kind === 'challenge' && !meet.veinId) ||
    !Array.isArray(meet.results) || meet.results.length > (meet.status === 'active' ? 2 : 3) ||
    meet.results.some((result) => typeof result !== 'boolean'))) return false;
  const bout = meet?.bout;
  return !bout || (bout.names.length === (meet.results.length === 1 ? 3 : 1) && bout.roots.length === bout.names.length &&
    bout.roots.every((root) => Object.hasOwn(SPIRIT_ROOTS, root)) && Number.isFinite(bout.power) &&
    Number.isFinite(bout.bonus) && bout.bonus >= 0 && bout.bonus <= (bout.names.length === 3 ? .065 : .10) &&
    bout.exchanges.length <= 2 && bout.exchanges.every((result) => typeof result === 'boolean'));
}

export function migrateV20ToV21(data: GameState): GameState {
  const oldTier = (tier = 0) => Number.isInteger(tier) && tier >= 0 && tier <= 4 ? tier : 0;
  const daoTiers: GameState['daoTiers'] = {};
  const everDaoTiers: GameState['everDaoTiers'] = {};
  for (const id of DAO_IDS) {
    const tier = Math.max(oldTier(data.daoTiers[id]), data.awakenedSingularities.includes(id) ? 4 : 0);
    const historical = Math.max(tier, oldTier(data.everDaoTiers[id]), data.everAwakenedSingularities.includes(id) ? 4 : 0);
    if (tier) daoTiers[id] = tier;
    if (historical) everDaoTiers[id] = historical;
  }
  return {
    ...data, schemaVersion: SCHEMA_VERSION, daoTiers, everDaoTiers,
    crossRealmRecords: [], swordGrimoire: [], equippedGrimoire: [],
    tamedSwordSpirits: [], boundSwordSpirits: {}, swordBreakerStance: false,
    swordTrials: { exams: {}, tombCleared: 0, tombBoons: [], thunderProof: false, nineThunderRelics: [] },
    legacyV20Privileges: {
      natalSlot: data.realmIndex >= 6 && (daoTiers.gear_soul ?? 0) >= 3,
      fullSeals: [...data.awakenedSingularities],
      sectInfusion: data.realmIndex >= 7 && (daoTiers.sect_court ?? 0) >= 3,
    },
  };
}

const initialSectRtsProgress = (): SectRtsProgress => ({
  firstClearedVeins: [], everVictories: 0, everClearedRoots: [], bestClearSec: {},
  clearedRivalStages: [], clearedRivalSects: [], clearedDrills: [], maxUpsetGap: 0,
});

function readSectRtsProgress(saved: Partial<SectRtsProgress> | undefined): SectRtsProgress | null {
  if (saved !== undefined && (!saved || typeof saved !== 'object' || Array.isArray(saved))) return null;
  const progress = { ...initialSectRtsProgress(), ...saved };
  const ids = (value: unknown, table: object) => Array.isArray(value) &&
    value.every((id) => typeof id === 'string' && Object.hasOwn(table, id)) && new Set(value).size === value.length;
  if (!ids(progress.clearedRivalStages, RIVAL_STAGE_BY_ID) || !ids(progress.clearedRivalSects, RIVAL_BY_ID) ||
    !ids(progress.clearedDrills, DRILL_RTS_MAPS) || !Number.isInteger(progress.maxUpsetGap) ||
    progress.maxUpsetGap < 0 || progress.maxUpsetGap > 7) return null;
  const clearedStages = new Set(progress.clearedRivalStages);
  if (progress.clearedRivalSects.some((id) => !RIVAL_BY_ID[id as keyof typeof RIVAL_BY_ID].stages.every(
    ({ mapId }) => clearedStages.has(mapId)))) return null;
  return progress;
}

export function parseSave(raw: string, now = Date.now()): GameState | null {
  try {
    const data = JSON.parse(raw) as GameState | null;
    if ((data?.schemaVersion !== 20 && data?.schemaVersion !== SCHEMA_VERSION) || !Number.isFinite(data.lastSavedAt)) return null;
    if (!Number.isInteger(data.realmIndex) || !REALMS[data.realmIndex] ||
        ![data.qi, data.spirit, data.spiritStones, data.bestTowerWave].every(Number.isFinite) ||
        !Array.isArray(data.unlockedMeridians) || !Array.isArray(data.unlockedSystems) ||
        !data.mainQuest || !Array.isArray(data.caveGrid) || ![5, 6].includes(data.caveGrid.length) ||
        data.caveGrid.some(row => !Array.isArray(row) || row.length !== data.caveGrid.length || row.some(cell => !cell)) ||
        !Object.hasOwn(PILL_MAP, data.alchemy?.selectedRecipeId) ||
        (data.alchemy.batch && (!Object.hasOwn(PILL_MAP, data.alchemy.batch.recipeId) ||
          !Number.isFinite(data.alchemy.batch.durationSec) || data.alchemy.batch.durationSec <= 0))) return null;
    const clock = data.idleClock;
    if (clock !== undefined && (!clock || typeof clock !== 'object' || Array.isArray(clock) ||
        ![clock.seed, clock.farms, clock.furnace, clock.sweepRuns, clock.drops].every(n => Number.isSafeInteger(n) && n >= 0) ||
        clock.seed > 0xffffffff || ![clock.bountySec, clock.dropSec].every(n => Number.isFinite(n) && n >= 0) ||
        (clock.sweepCarry !== undefined && (!Number.isFinite(clock.sweepCarry) || clock.sweepCarry < 0 || clock.sweepCarry >= 1)) ||
        (clock.temperQi !== undefined && (!Number.isFinite(clock.temperQi) || clock.temperQi < 0)) ||
        (clock.temperRealm !== undefined && (!Number.isSafeInteger(clock.temperRealm) || !REALMS[clock.temperRealm])))) return null;
    const breath = clock?.breath;
    if (breath !== undefined && (!breath || typeof breath !== 'object' || Array.isArray(breath) ||
        ![breath.realm, breath.peak, breath.reward, breath.codex].every(n => Number.isSafeInteger(n) && n >= 0) ||
        !REALMS[breath.realm] || !Number.isFinite(breath.seconds) || breath.seconds < 0 || breath.seconds >= 28_800)) return null;
    const care = data.caveCare;
    if (care !== undefined && (!care || typeof care !== 'object' || Array.isArray(care) ||
        typeof care.autoGather !== 'boolean' || typeof care.gentleSealUsed !== 'boolean' ||
        !Array.isArray(care.decor) || care.decor.length > 2 || new Set(care.decor).size !== care.decor.length ||
        care.decor.some(id => !['pine', 'sword', 'tea'].includes(id)))) return null;
    const kept = data.caveGrid.flat().filter(cell => cell.farm?.keptSec !== undefined);
    if (kept.length > 2 || kept.some(cell => cell.buildingId !== 'herb_plot' || !cell.farm?.herbId ||
        !Number.isFinite(cell.farm.keptSec) || cell.farm.keptSec! < 0)) return null;
    const alchemy = { ...data.alchemy, ...readKilnSettings(data.alchemy),
      batch: data.alchemy.batch && { ...data.alchemy.batch, ...readBatchSettings(data.alchemy.batch) } };
    const sectRts = readSectRtsProgress(data.sectRts);
    const towerInk = readSavedTower(data.towerInk, data.bestTowerWave);
    if (!sectRts || !towerInk) return null;
    if (data.clones !== undefined && (!data.clones || typeof data.clones !== 'object' || Array.isArray(data.clones))) return null;
    const base = createInitialState(now);
    const loaded = {
      ...base, ...data, ...transientState, alchemy, sectRts, towerInk,
      // Old rolls did not keep dispatch memoir counters beside the assignments.
      clones: { ...base.clones, ...data.clones }, lastSavedAt: Math.min(now, data.lastSavedAt),
    };
    if (loaded.lives !== undefined && !checkLives(loaded)) return null;
    if (loaded.tiandao !== undefined) loaded.tiandao = readTiandao(loaded.tiandao, loaded);
    if (data.schemaVersion === 20) return migrateV20ToV21(loaded);
    if (!validSectPhase2(loaded) || !Array.isArray(loaded.activeSingularities) || loaded.activeSingularities.length > singularitySeats(loaded) ||
      !Array.isArray(loaded.crossRealmRecords) || !Array.isArray(loaded.equippedGrimoire) || loaded.equippedGrimoire.length > 3 ||
      !Array.isArray(loaded.swordGrimoire) || !loaded.swordGrimoire.every((id) => Object.hasOwn(SWORD_GRIMOIRE, id)) ||
      !Array.isArray(loaded.tamedSwordSpirits) || !loaded.tamedSwordSpirits.every((id) => Object.hasOwn(SWORD_SPIRITS, id)) ||
      Object.keys(loaded.boundSwordSpirits).length > 2 ||
      !Number.isInteger(loaded.swordTrials.tombCleared) || loaded.swordTrials.tombCleared < 0 ||
      loaded.swordTrials.tombCleared > SWORD_TOMB_STAGES.length) return null;
    for (const tiers of [loaded.daoTiers, loaded.everDaoTiers]) {
      if (DAO_IDS.some((id) => {
        const tier = tiers[id] ?? 0;
        return !Number.isInteger(tier) || tier < 0 || tier > DAO_LADDER[id].maxTier;
      })) return null;
    }
    return loaded;
  } catch {
    return null;
  }
}

const SAVE_FIELDS = Object.keys(createInitialState()) as (keyof GameState)[];

export function serializeSave(state: GameState, now = Date.now()): string {
  const values = Object.fromEntries(SAVE_FIELDS.map((key) => [key, state[key]]));
  return JSON.stringify({
    ...values, ...transientState, schemaVersion: SCHEMA_VERSION, lastSavedAt: now, logs: state.logs.slice(0, 25),
  });
}

export function resumeCultivation(state: GameState, now = Date.now(), pending = state.pendingOfflineSummary, towerPaused = false): GameState {
  const elapsed = Math.max(0, (now - state.lastSavedAt) / 1000);
  const opened = { ...state, ...unlockCarriedProof(state) };
  const { nextState, summary } = calculateOfflineProgress(opened, elapsed, undefined, towerPaused);
  return { ...opened, ...nextState, lastSavedAt: Math.max(now, state.lastSavedAt), pendingOfflineSummary: elapsed >= OFFLINE_NOTICE_SEC ? summary : pending };
}

export function encodeSave(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
}

export function decodeSave(code: string): GameState | null {
  try {
    const bytes = Uint8Array.from(atob(code.trim()), (char) => char.charCodeAt(0));
    return parseSave(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
}
