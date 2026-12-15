import type { GameState } from '../../types/game'

// A field has one primary custodian; the runtime does not load checks/fields.csv
// or construct a destination by falling back to the input key. Views like tower
// and growth join these ledgers; the original field remains independently visible.
const owners = {
  W1: 'schemaVersion lastSavedAt realmCelebration tribulationResult refiningResult ascensionResult pendingOfflineSummary',
  W2: 'qi spirit spiritStones leylineLevel swordVaultLevel starterReplicaIds phantomRelicIds legacyV20Privileges daoUpgrades',
  W3: 'tribulation sweepProgressSec caveStoneCarry dispatchStoneCarry caveStoneOverflow dispatchStoneOverflow refiningTrial ascensionTrial',
  S1: 'activeTab unlockedSystems tracking trackedDaoId',
  S2: 'soundEnabled screenShakeEnabled selectedBuildingId selectedSeedId sceneIntrosSeen',
  Q1: 'mainQuest storyChoices storyBossVictories storyMarks sideQuestProgress sideQuestBest learnedLaws learnedRecipes discoveredSpiritFires farmMutationRecords claimedCodexMilestones discoveredCodex logs',
  Q2: 'reincarnationChronicle',
  D1: 'greaterMeridianRoute bodyTemperExp deductionPoints deductionPointsEarned pillToxicity heartDemon unlockedMeridians meridianFlowFocus meridianOverclockLevel',
  D2: 'realmIndex realmSubStage goldenCoreGrade tribulationFoundation lifeManualTowerWave goldenCoreCombatProof',
  D3: 'starDust starDustLevel starDustProgressSec talentPoints talentPointsEarned starIdleProgressSec starIdlePointsEarned unlockedTalents talentRanks litConstellations activeConstellations starCoreSockets talentPresets rewardedTalentKeystones talentRespecs deductionTalentExchanges',
  O1: 'activeSchoolId schoolRank claimedSchoolTrials earnedSchoolSeals schoolGrandmasterCleared',
  O2: 'chiefDiscipleId sectDefenseWins sectInvasion discipleTraining sect sectSteles sectLegacyPending sectLegacySupplies sectLegacyElders sectCauldronLife hereditaryVeinId sectTournament',
  O3: 'sectRts',
  N2: 'sectTeaching',
  G3: 'bossInsightLevels bossBreakStacks bossBreakProgressSec',
  G4: 'arenaGauntletWins lifeGauntletWins defeatedMasters lifeDefeatedMasters arenaPactClears',
  I1: 'towerManualFirstClears bestTowerWave imprintedSweepWave towerPeakWave towerRewardWave towerTokenWave',
  I2: 'sweepRelicPity sweepSerial towerAuto towerStartWave',
  I3: 'clearedSpecialFloors starCoreShards',
  R1: 'ascensionMirrorCleared',
  R2: 'immortalRank ascensionCount immortalSource immortalTalents abyssBestWave epochInheritance',
  C1: 'retreatBonusQi longevityChests longevityChestProgressSec longevityEssenceOpens timeDew timeWarpRemainingSec',
  C3: 'retreatIntent',
  L1: 'herbs pills',
  L2: 'pillRefinedEssence combinedFinePills pillRefinedCounts pillTributeCounts spiritFire battlePillSlots alchemy alchemyBrewCount',
  E1: 'lifeStartTreasureDraws reincarnationCount lifeStartCodexCount activeDestinyId pendingDestinyChoices',
  E2: 'carriedProofId daoFruits',
  E3: 'ownedStarCores spiritFires ownedCurios inheritedRelicIds inheritedStarCores inheritedSpiritFire inheritedCurios',
  E4: 'clearedKarmaRealms calamityLevel maxCalamityCleared trials',
  M1: 'marketTurnover',
  M4: 'pendingCuratedPick queuedCuratedPicks immortalSeekTokens wishArchetype bazaar gacha',
  K1: 'caveGrid caveLeylines caveBlueprint equippedCurios',
  K3: 'pocketCores',
  F1: 'daoTiers everDaoTiers daoClues daoPity daoEvidence crossRealmRecords swordTrials lifeDoctrine awakenedSingularities activeSingularities everAwakenedSingularities',
  F3: 'daoEssence equippedLaws',
  H1: 'ownedRelics equippedBySlot equippedRelics gearFocusPath',
  H2: 'relicAffixes pendingRelicRoll reforgeStones immortalReforge relicStars techniqueStars relicRefineLevels techniqueRefineLevels relicSpiritExp relicInscriptions natalWeaponId weaponForgeTier relicEssence relicLockedAffix',
  H3: 'unlockedTechniques equippedTechniques historicalRelics historicalTechniques mainTechniqueId techniqueMasteryExp techniqueBranch techniqueManuals',
  H4: 'swordGrimoire equippedGrimoire tamedSwordSpirits boundSwordSpirits swordBreakerStance',
  J1: 'clones',
  J3: 'rescueEvent',
} as const

const entries = Object.entries(owners).flatMap(([owner, keys]) => keys.split(' ').map(k => [k, owner]))
export const MIGRATION_FIELDS: Readonly<Record<string, string>> = Object.freeze(Object.fromEntries(entries))
if (entries.length !== 217 || Object.keys(MIGRATION_FIELDS).length !== entries.length) {
  throw Error('旧卷键归口不完整或重号')
}

const transient = new Set(['realmCelebration','tribulationResult','refiningResult','ascensionResult','pendingOfflineSummary'])
const reprice = new Set(['daoFruits','daoUpgrades','immortalTalents','immortalSource','qi','spirit','spiritStones',
  'realmIndex','realmSubStage','bestTowerWave','abyssBestWave','towerAuto','ownedRelics','sectTeaching','pocketCores',
  'daoTiers','everDaoTiers','starCoreSockets','herbs','pills','caveGrid','epochInheritance','alchemy'])
const freeze = new Set(['ascensionTrial','tribulation','refiningTrial','pendingDestinyChoices','pendingRelicRoll',
  'pendingCuratedPick','queuedCuratedPicks','clones','rescueEvent','sectInvasion','sectTournament'])

export function indexFields(raw: Record<string, unknown>, atBoundary: GameState) {
  const fields = Object.entries(MIGRATION_FIELDS).map(([key, owner]) => {
    const present = Object.hasOwn(raw, key)
    const value = atBoundary[key as keyof GameState]
    if (value === undefined) throw Error('分界副本缺字段：' + key)
    const policy = transient.has(key) ? '只认底账，不重放提示' : !present ? '旧卷未详；解析缺省不作原有凭证'
      : reprice.has(key) ? '另列换账，原值仅供追溯' : freeze.has(key) ? '冻结旧约、次序与已付'
        : '按原归口承接，不重发旧奖'
    return { key, owner, present, policy, value: JSON.stringify(value) }
  })
  return {
    fields,
    preserved: fields.filter(x => x.present).length,
    unknownKeys: Object.keys(raw).filter(k => !Object.hasOwn(MIGRATION_FIELDS, k)).sort(),
  }
}
