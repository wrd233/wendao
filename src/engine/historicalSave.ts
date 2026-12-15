import { HERB_MAP } from '../data/herbs';
import { PILL_MAP } from '../data/pills';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import { createInitialState, migrateV20ToV21, parseSave } from './saveEngine';
import { initialTowerInk } from './towerInkState';

// There was no V19 -> V20 migration in the release parser. These are the
// *actual* serializer keys at c1edf8a0d909a62c5655350fd0e77c314155ee48.
// Reject partial and re-labelled newer saves rather than guess what to keep.
const historical = new Set<string>([
  'schemaVersion', 'lastSavedAt', 'activeTab', 'unlockedSystems', 'soundEnabled', 'screenShakeEnabled', 'mainQuest',
  'storyChoices', 'storyBossVictories', 'storyMarks', 'sideQuestProgress', 'sideQuestBest', 'greaterMeridianRoute',
  'chiefDiscipleId', 'sectDefenseWins', 'sectInvasion', 'arenaGauntletWins', 'lifeGauntletWins',
  'clearedSpecialFloors', 'starCoreShards', 'realmIndex', 'realmSubStage', 'ascensionMirrorCleared', 'immortalRank',
  'realmCelebration', 'goldenCoreGrade', 'tribulationFoundation', 'tribulation', 'tribulationResult', 'qi',
  'spirit', 'spiritStones', 'bodyTemperExp', 'deductionPoints', 'deductionPointsEarned', 'talentPoints',
  'talentPointsEarned', 'starIdleProgressSec', 'starIdlePointsEarned', 'unlockedTalents', 'talentRanks',
  'litConstellations', 'activeConstellations', 'ownedStarCores', 'starCoreSockets', 'talentPresets',
  'rewardedTalentKeystones', 'talentRespecs', 'deductionTalentExchanges', 'defeatedMasters', 'lifeDefeatedMasters',
  'activeSchoolId', 'schoolRank', 'claimedSchoolTrials', 'earnedSchoolSeals', 'lifeStartTreasureDraws',
  'pendingCuratedPick', 'queuedCuratedPicks', 'longevityChests', 'longevityChestProgressSec', 'immortalSeekTokens',
  'wishArchetype', 'bazaar', 'gacha', 'pillToxicity', 'heartDemon', 'timeDew', 'timeWarpRemainingSec',
  'unlockedMeridians', 'meridianFlowFocus', 'meridianOverclockLevel', 'caveGrid', 'caveLeylines', 'caveBlueprint',
  'pocketCores', 'selectedBuildingId', 'selectedSeedId', 'daoEssence', 'learnedLaws', 'equippedLaws', 'herbs',
  'pills', 'learnedRecipes', 'spiritFires', 'discoveredSpiritFires', 'spiritFire', 'battlePillSlots', 'alchemy',
  'unlockedTechniques', 'equippedTechniques', 'ownedRelics', 'equippedBySlot', 'equippedRelics', 'historicalRelics',
  'historicalTechniques', 'starterReplicaIds', 'phantomRelicIds', 'relicAffixes', 'pendingRelicRoll', 'rescueEvent',
  'reforgeStones', 'relicStars', 'techniqueStars', 'relicRefineLevels', 'techniqueRefineLevels', 'relicSpiritExp',
  'towerAuto', 'bestTowerWave', 'towerStartWave', 'imprintedSweepWave', 'towerPeakWave', 'towerRewardWave',
  'towerTokenWave', 'sceneIntrosSeen', 'clones', 'sect', 'relicInscriptions', 'refiningTrial', 'refiningResult',
  'ownedCurios', 'equippedCurios', 'farmMutationRecords', 'claimedCodexMilestones', 'discoveredCodex', 'daoTiers',
  'everDaoTiers', 'daoClues', 'daoPity', 'trackedDaoId', 'carriedProofId', 'daoEvidence', 'lifeDoctrine',
  'awakenedSingularities', 'activeSingularities', 'everAwakenedSingularities', 'alchemyBrewCount', 'marketTurnover',
  'natalWeaponId', 'weaponForgeTier', 'relicEssence', 'relicLockedAffix', 'mainTechniqueId', 'techniqueMasteryExp',
  'techniqueBranch', 'techniqueManuals', 'gearFocusPath', 'arenaPactClears', 'schoolGrandmasterCleared',
  'reincarnationChronicle', 'reincarnationCount', 'lifeStartCodexCount', 'daoFruits', 'daoUpgrades',
  'activeDestinyId', 'pendingDestinyChoices', 'inheritedRelicIds', 'inheritedStarCores', 'inheritedSpiritFire',
  'inheritedCurios', 'clearedKarmaRealms', 'calamityLevel', 'maxCalamityCleared', 'trials', 'ascensionCount',
  'immortalSource', 'immortalTalents', 'abyssBestWave', 'epochInheritance', 'ascensionTrial', 'ascensionResult',
  'pendingOfflineSummary', 'logs',
]);
const earlierOmissions = new Set(['starIdleProgressSec', 'starIdlePointsEarned', 'towerAuto']);
const validQuantity = (n: number) => Number.isSafeInteger(n) && n >= 0;

function validHistorical(data: GameState, base: GameState) {
  if (Object.keys(data).some((key) => !historical.has(key))) return false;
  for (const field of historical) {
    if (earlierOmissions.has(field) && !Object.hasOwn(data, field)) continue;
    const key = field as keyof GameState;
    const sample = base[key];
    const value = data[key];
    if (value === undefined || (typeof sample === 'number' && !Number.isFinite(value)) ||
      (typeof sample === 'boolean' && typeof value !== 'boolean') ||
      (Array.isArray(sample) && !Array.isArray(value)) ||
      (sample && typeof sample === 'object' && !Array.isArray(sample) &&
       (!value || typeof value !== 'object' || Array.isArray(value)))) return false;
  }
  if (![data.bestTowerWave, data.towerPeakWave, data.towerRewardWave, data.towerTokenWave,
    data.imprintedSweepWave, data.abyssBestWave, data.realmIndex, data.reincarnationCount, data.ascensionCount,
    data.immortalRank].every(validQuantity) || data.imprintedSweepWave > data.bestTowerWave ||
    data.towerRewardWave > Math.max(data.towerPeakWave, data.abyssBestWave) ||
    (data.towerStartWave !== null && (!validQuantity(data.towerStartWave) || !data.towerStartWave)) ||
    data.qi < 0 || data.spirit < 0 || data.spiritStones < 0 || !Array.isArray(data.clones.slots) ||
    !Array.isArray(data.sect.disciples) || !Array.isArray(data.sect.controlledVeins) ||
    !Array.isArray(data.bazaar.slots) || data.battlePillSlots.length !== 2 ||
    data.battlePillSlots.some((id) => id !== null && !PILL_MAP[id]?.battleOnly) ||
    !data.equippedRelics.every((id) => Object.hasOwn(RELIC_MAP, id)) ||
    !data.equippedTechniques.every((id) => Object.hasOwn(TECHNIQUE_MAP, id)) ||
    (data.mainTechniqueId !== null && !Object.hasOwn(TECHNIQUE_MAP, data.mainTechniqueId)) ||
    Object.entries(data.pills).some(([id, n]) => !Object.hasOwn(PILL_MAP, id) || !validQuantity(n)) ||
    Object.entries(data.herbs).some(([id, n]) => !Object.hasOwn(HERB_MAP, id) || !validQuantity(n))) return false;
  const auto = data.towerAuto;
  if (auto && (typeof auto.enabled !== 'boolean' || !['push', 'farm'].includes(auto.mode) ||
    !validQuantity(auto.currentWave) || !Number.isFinite(auto.progressSec) || auto.progressSec < 0 ||
    (auto.blockedBossWave !== null && !validQuantity(auto.blockedBossWave)) ||
    [auto.bankedLoot.herbs, auto.bankedLoot.relicEssence, auto.bankedLoot.spiritStones]
      .some((n) => !Number.isFinite(n) || n < -1e-8 || n >= 1))) return false;
  return true;
}

/** Read only. The session keeps the original bytes until a compare-and-swap save succeeds.
 * No write is attempted by this reader, including on corrupt historical records. */
export function readGameBackup(code: string, now = Date.now()): { state: GameState; historical: boolean } | null {
  try {
    const raw = code.trimStart().startsWith('{') ? code :
      new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(code.trim()), (c) => c.charCodeAt(0)));
    const data = JSON.parse(raw) as GameState | null;
    if (data?.schemaVersion !== 19) {
      const state = parseSave(raw, now);
      return state ? { state, historical: false } : null;
    }
    const base = createInitialState(now);
    if (!validHistorical(data, base)) return null;
    const upgraded = migrateV20ToV21({
      ...base, ...data, clones: { ...base.clones, ...data.clones },
      towerAuto: { ...base.towerAuto, ...data.towerAuto },
      towerInk: { ...initialTowerInk(), started: data.bestTowerWave > 0 },
    });
    // Recheck the expanded state against the current validator. Do not
    // manufacture any historical conquests from a floor or paid milestone.
    const state = parseSave(JSON.stringify(upgraded), now);
    return state ? { state, historical: true } : null;
  } catch {
    return null;
  }
}
