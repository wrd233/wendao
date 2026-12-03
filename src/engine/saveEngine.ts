import { REALMS } from '../data/realms';
import type { GameState, LogEntry } from '../types/game';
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

export const SAVE_KEY = 'wendao_changsheng_save_v1';
export const SCHEMA_VERSION = 19;

export function makeLog(kind: LogEntry['kind'], text: string): LogEntry {
  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    kind,
    text,
  };
}

export function createInitialState(now = Date.now(), leylineRandom = seededRandom(now)): GameState {
  return {
    schemaVersion: SCHEMA_VERSION,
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
    longevityChests: {}, longevityChestProgressSec: 0,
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
    relicAffixes: {}, pendingRelicRoll: null, rescueEvent: null, reforgeStones: 0,
    relicStars: { relic_wooden_sword: 1 },
    techniqueStars: { tech_qingyun_sword: 1 },
    relicRefineLevels: {}, techniqueRefineLevels: {},
    relicSpiritExp: { relic_wooden_sword: 0 },
    towerAuto: {
      enabled: true, mode: 'push', currentWave: 1, blockedBossWave: null, progressSec: 0,
      bankedLoot: { spiritStones: 0, relicEssence: 0, herbs: 0 },
    },
    bestTowerWave: 0, towerStartWave: null, imprintedSweepWave: 0,
    towerPeakWave: 0, towerRewardWave: 0, towerTokenWave: 0,
    sceneIntrosSeen: [],
    clones: createCloneState(),
    sect: createSectState(),
    relicInscriptions: {},
    refiningTrial: null,
    refiningResult: null,
    ownedCurios: [], equippedCurios: [],
    farmMutationRecords: [],
    claimedCodexMilestones: [],
    discoveredCodex: ['codex_herb_green', 'codex_relic_bamboo', 'codex_tech_qingyun'],
    daoTiers: {}, everDaoTiers: {}, daoClues: [], daoPity: {}, trackedDaoId: null, carriedProofId: null, daoEvidence: {},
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

export function parseSave(raw: string, now = Date.now()): GameState | null {
  try {
    const data = JSON.parse(raw) as GameState | null;
    if (data?.schemaVersion !== SCHEMA_VERSION) return null;
    return { ...createInitialState(now), ...data, ...transientState, lastSavedAt: Math.min(now, data.lastSavedAt) };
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
  const elapsed = Math.max(0, Math.floor((now - state.lastSavedAt) / 1000));
  const opened = { ...state, ...unlockCarriedProof(state) };
  const { nextState, summary } = calculateOfflineProgress(opened, elapsed, undefined, towerPaused);
  return { ...opened, ...nextState, lastSavedAt: now, pendingOfflineSummary: elapsed >= OFFLINE_NOTICE_SEC ? summary : pending };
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
