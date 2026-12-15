import { departingItem, nextLives } from './chronicle/livesCarry';
import { initialTowerInk } from './towerInkState';
import { crossRealmDaoFruits } from './daoLadderEngine';
import { hyperbolic } from './mathCurves';
import { activeRelicInscription } from './phantomEngine';
import { availableDaoProofs, daoProofName, unlockCarriedProof } from './daoInheritanceEngine';
import { DESTINIES, DESTINY_MAP } from '../data/destinies';
import { IMMORTAL_REALM_INDEX } from '../data/realms';
import type { GameState, ReincarnationEntry } from '../types/game';
import { startingEquipment } from './gearSetEngine';
import { rememberBeforeRebirth, rememberStoryAchievements } from './questEngine';
import { schoolLegacy } from './schoolEngine';
import { towerHistory } from './towerProgress';
import { inheritanceSlots } from './trialEngine';
import { clearedCalamityLevel } from './karmaEngine';
import { isSectRelicGifted, sectLegacyAtRebirth } from './sectLegacyEngine';

export const DESTINY_REROLL_COST = 5;
export const DESTINY_DESIGNATION_COST = 15;

export function canReincarnate(state: GameState): boolean {
  return state.realmIndex >= 5 && state.realmIndex < IMMORTAL_REALM_INDEX && state.pendingDestinyChoices.length === 0 &&
    !state.tribulation && !state.refiningTrial && !state.ascensionTrial && !state.ascensionResult;
}

export function canReturnToMortalRealm(state: GameState) {
  return state.realmIndex === IMMORTAL_REALM_INDEX && state.ascensionCount > 0 &&
    !state.ascensionResult && !state.refiningTrial && !state.refiningResult;
}

export function reincarnationBagLimits(state: Pick<GameState, 'daoUpgrades' | 'trials'>) {
  return {
    relics: inheritanceSlots(state),
    cores: 1 + (state.daoUpgrades.dao_core_pouch ?? 0),
    curios: 1 + (state.daoUpgrades.dao_curio_pouch ?? 0),
    fire: 1,
  };
}

export const canInheritRelic = (state: Pick<GameState, 'ownedRelics' | 'starterReplicaIds'> & Partial<Pick<GameState, 'sectTeaching'>>, id: string) =>
  state.ownedRelics.includes(id) && !state.starterReplicaIds.includes(id) && !isSectRelicGifted(state, id);

export function prestigeBreakdown(state: GameState) {
  const realmScore = [0, 0, 0, 0, 0, 28, 39, 48, 56, 63, 70, 78][state.realmIndex];
  const towerScore = 28 * hyperbolic(state.lifeManualTowerWave, 48);
  const codexScore = 16 * hyperbolic(Math.max(0, new Set(state.discoveredCodex).size - state.lifeStartCodexCount), 18);
  const veinScore = 18 * hyperbolic(state.sectRts.firstClearedVeins.length, 1.5);
  const leaving = departingItem(state);
  const inscriptionScore = 12 * hyperbolic(Object.keys(state.relicInscriptions)
    .filter((id) => id !== leaving && activeRelicInscription(state, id)).length, 1.5);
  const leylineScore = 12 * hyperbolic(Math.floor(state.leylineLevel / 5), 2);
  const vaultScore = 12 * hyperbolic(Math.floor(state.swordVaultLevel / 5), 2);
  const temperScore = 6 * hyperbolic(state.bodyTemperExp, 84_000);
  const coreMult = state.goldenCoreGrade > 0 ? 1 + (9 - state.goldenCoreGrade) * .015 : 1;
  const calamityMult = 1 + .10 * clearedCalamityLevel(state);
  const eligible = canReincarnate(state) || canReturnToMortalRealm(state);
  const score = realmScore + towerScore + codexScore + veinScore + inscriptionScore + leylineScore + vaultScore + temperScore;
  const crossRealmFruits = eligible ? crossRealmDaoFruits(state) : 0;
  return { realmScore, towerScore, codexScore, veinScore, inscriptionScore, leylineScore, vaultScore, temperScore, coreMult, calamityMult,
    crossRealmFruits, fruits: eligible ? Math.floor(score * coreMult * calamityMult) + crossRealmFruits : 0 };
}

export function calculatePrestigeDaoFruits(state: GameState): number {
  return prestigeBreakdown(state).fruits;
}

export function rollDestinyChoices(count = 3, random = Math.random): string[] {
  const pool = [...DESTINIES];
  const picked: string[] = [];
  while (picked.length < count && pool.length > 0) {
    const idx = Math.floor(random() * pool.length);
    picked.push(pool.splice(idx, 1)[0].id);
  }
  return picked;
}

export function rerollDestinyChoices(state: GameState, random = Math.random) {
  if (!state.pendingDestinyChoices.length || state.daoFruits < DESTINY_REROLL_COST) return null;
  return { daoFruits: state.daoFruits - DESTINY_REROLL_COST, pendingDestinyChoices: rollDestinyChoices(3, random) };
}

export function designateDestiny(state: GameState, id: string) {
  if (!state.pendingDestinyChoices.length || state.daoFruits < DESTINY_DESIGNATION_COST || !Object.hasOwn(DESTINY_MAP, id)) return null;
  return { daoFruits: state.daoFruits - DESTINY_DESIGNATION_COST, activeDestinyId: id, pendingDestinyChoices: [] };
}

export function rebirthLegacy(state: GameState, base: GameState) {
  return {
    ...schoolLegacy(state, base),
    // Ascension stays in this life. Only a mortal reset closes the leaf.
    lives: state.lives && { ...state.lives, finds: undefined, plan: {} }, tiandao: state.tiandao,
    retreatIntent: state.retreatIntent, sweepRelicPity: state.sweepRelicPity, sweepSerial: state.sweepSerial,
    towerManualFirstClears: state.towerManualFirstClears,
    ...rememberStoryAchievements(state),
    soundEnabled: state.soundEnabled, screenShakeEnabled: state.screenShakeEnabled,
    mainQuest: rememberBeforeRebirth(state), storyChoices: state.storyChoices, storyBossVictories: state.storyBossVictories,
    sideQuestProgress: state.sideQuestProgress,
    discoveredCodex: state.discoveredCodex, lifeStartCodexCount: state.discoveredCodex.length,
    claimedCodexMilestones: state.claimedCodexMilestones, farmMutationRecords: state.farmMutationRecords,
    learnedRecipes: state.learnedRecipes, discoveredSpiritFires: state.discoveredSpiritFires, learnedLaws: state.learnedLaws, daoEssence: state.daoEssence + Math.min(6, Math.floor(state.starDust / 16)),
    daoFruits: state.daoFruits, daoUpgrades: state.daoUpgrades,
    ascensionCount: state.ascensionCount, immortalSource: state.immortalSource, immortalTalents: state.immortalTalents,
    immortalRank: state.immortalRank, abyssBestWave: state.abyssBestWave,
    towerInk: initialTowerInk(state.towerInk),
    towerPeakWave: state.towerPeakWave, towerRewardWave: state.towerRewardWave, towerTokenWave: state.towerTokenWave,
    clearedSpecialFloors: state.clearedSpecialFloors, starCoreShards: state.starCoreShards, reforgeStones: state.reforgeStones,
    immortalReforge: state.immortalReforge,
    gacha: state.gacha, immortalSeekTokens: state.immortalSeekTokens, longevityChests: state.longevityChests,
    longevityChestProgressSec: state.longevityChestProgressSec, longevityEssenceOpens: state.longevityEssenceOpens,
    defeatedMasters: state.defeatedMasters, arenaGauntletWins: state.arenaGauntletWins,
    arenaPactClears: state.arenaPactClears,
    pendingCuratedPick: state.pendingCuratedPick, queuedCuratedPicks: state.queuedCuratedPicks,
    sceneIntrosSeen: state.sceneIntrosSeen, caveBlueprint: state.caveBlueprint,
    historicalRelics: state.historicalRelics, historicalTechniques: state.historicalTechniques,
    relicStars: state.relicStars, techniqueStars: state.techniqueStars,
    relicRefineLevels: state.relicRefineLevels, techniqueRefineLevels: state.techniqueRefineLevels,
    techniqueManuals: state.techniqueManuals, gearFocusPath: state.gearFocusPath,
    clearedKarmaRealms: state.clearedKarmaRealms, maxCalamityCleared: state.maxCalamityCleared,
  };
}

export function retainRelicTraits(state: GameState, ids: readonly string[]) {
  return {
    relicSpiritExp: Object.fromEntries(ids.map((id) => [id, state.relicSpiritExp[id] ?? 0])),
    relicAffixes: Object.fromEntries(ids.filter((id) => state.relicAffixes[id]).map((id) => [id, state.relicAffixes[id]])),
    relicInscriptions: Object.fromEntries(ids.filter((id) => state.relicInscriptions[id]).map((id) => [id, state.relicInscriptions[id]])),
    weaponForgeTier: Object.fromEntries(ids.filter((id) => state.weaponForgeTier[id]).map((id) => [id, state.weaponForgeTier[id]])),
    relicLockedAffix: Object.fromEntries(ids.filter((id) => state.relicLockedAffix[id] !== undefined).map((id) => [id, state.relicLockedAffix[id]])),
    natalWeaponId: state.natalWeaponId && ids.includes(state.natalWeaponId) ? state.natalWeaponId : null,
  };
}

export function starterReplicas(base: GameState, carriedRelics: readonly string[]) {
  return [...base.ownedRelics.filter((id) => !carriedRelics.includes(id)), ...base.unlockedTechniques];
}

const LIFE_EPITHETS = {
  free: '云游', polymath: '万象', sword: '青锋', alchemy: '丹霞', formation: '五行',
  body: '金身', star: '星垣', sect: '开宗', merchant: '聚宝',
} satisfies Record<ReincarnationEntry['doctrine'], string>;

export function lifeEpithet(entry: ReincarnationEntry) {
  const awakens = entry.awakenedSingularities.length;
  const grade = entry.natalForgeTier;
  const suffix = entry.ending === 'ascension' ? (awakens > 0 || grade >= 3 ? '仙尊' : '真仙')
    : awakens > 0 ? (grade >= 3 ? '圣君' : '道君')
      : grade >= 3 ? '真人' : grade > 0 ? '居士' : '散人';
  return LIFE_EPITHETS[entry.doctrine] + suffix;
}

export function chronicleTotals(state: GameState) {
  const entries = state.reincarnationChronicle;
  return {
    reincarnations: state.reincarnationCount,
    ascensions: state.ascensionCount,
    peakTower: Math.max(towerHistory(state), ...entries.map(({ peakTowerWave }) => peakTowerWave)),
    awakenings: new Set([...state.everAwakenedSingularities, ...state.awakenedSingularities, ...entries.flatMap(({ awakenedSingularities }) => awakenedSingularities)]).size,
  };
}

export function inscribeLife(state: GameState, ending: ReincarnationEntry['ending'], selected: GameState['carriedProofId'] = null): ReincarnationEntry[] {
  const lifeNumber = state.reincarnationCount + 1;
  const previous = state.reincarnationChronicle.at(-1);
  const best = availableDaoProofs(state)[0];
  const entry: ReincarnationEntry = {
    lifeNumber, ending,
    ...(best ? { proofName: daoProofName(state, best) } : {}),
    ...(selected ? { carriedProofName: daoProofName(state, selected) } : {}),
    doctrine: state.lifeDoctrine, destinyId: state.activeDestinyId,
    peakRealmIndex: ending === 'ascension' ? IMMORTAL_REALM_INDEX : state.realmIndex,
    peakTowerWave: state.bestTowerWave, natalWeaponId: state.natalWeaponId,
    natalForgeTier: state.natalWeaponId ? state.weaponForgeTier[state.natalWeaponId] ?? 0 : 0,
    awakenedSingularities: [...state.awakenedSingularities],
    clearedKarmaCount: state.clearedKarmaRealms.length,
    timestamp: Date.now(),
  };
  if (previous?.lifeNumber === lifeNumber) {
    return [...state.reincarnationChronicle.slice(0, -1), {
      ...previous,
      peakTowerWave: Math.max(previous.peakTowerWave, entry.peakTowerWave),
      awakenedSingularities: [...new Set([...previous.awakenedSingularities, ...entry.awakenedSingularities])],
      clearedKarmaCount: entry.clearedKarmaCount,
      ...(entry.proofName ? { proofName: entry.proofName } : {}),
      ...(entry.carriedProofName ? { carriedProofName: entry.carriedProofName } : {}),
    }];
  }
  return [...state.reincarnationChronicle.slice(-19), entry];
}

export function packedInheritance(state: GameState) {
  const limits = reincarnationBagLimits(state);
  const inheritedRelicIds = state.inheritedRelicIds.filter((id) => canInheritRelic(state, id)).slice(0, limits.relics);
  const inheritedStarCores = state.inheritedStarCores.filter((id) => state.ownedStarCores.includes(id)).slice(0, limits.cores);
  const inheritedCurios = state.inheritedCurios.filter((id) => state.ownedCurios.includes(id)).slice(0, limits.curios);
  const inheritedSpiritFire = state.inheritedSpiritFire && state.spiritFires.includes(state.inheritedSpiritFire)
    ? state.inheritedSpiritFire : null;
  return { inheritedRelicIds, inheritedStarCores, inheritedCurios, inheritedSpiritFire };
}

export function resetMortalLife(state: GameState, base: GameState, trialId: string | null, calamityLevel: number, lifeDoctrine = state.lifeDoctrine, selected: GameState['carriedProofId'] = null): GameState {
  const { inheritedRelicIds, inheritedStarCores, inheritedCurios, inheritedSpiritFire } = packedInheritance(state);
  const trials = { ...state.trials, activeId: trialId };
  const leaving = departingItem(state);
  const legacy = rebirthLegacy(state, base);
  if (leaving) {
    // A new drop of the same catalogue item must not recreate the old sword.
    legacy.relicStars = { ...legacy.relicStars };
    legacy.relicRefineLevels = { ...legacy.relicRefineLevels };
    delete legacy.relicStars[leaving];
    delete legacy.relicRefineLevels[leaving];
  }
  const traits = retainRelicTraits(state, inheritedRelicIds);
  const carriedProofId = selected && availableDaoProofs(state).includes(selected) ? selected : null;
  const next: GameState = {
    ...base, carriedProofId,
    ...sectLegacyAtRebirth(state),
    sectRts: { ...state.sectRts, firstClearedVeins: [] },
    ...legacy, lives: nextLives(state),
    ...traits, relicSpiritExp: { ...base.relicSpiritExp, ...traits.relicSpiritExp },
    ...startingEquipment({ ...base, realmIndex: base.realmIndex, trials }, [...inheritedRelicIds, ...base.equippedRelics]),
    ownedRelics: [...new Set([...base.ownedRelics, ...inheritedRelicIds])],
    starterReplicaIds: starterReplicas(base, inheritedRelicIds),
    phantomRelicIds: inheritedRelicIds, inheritedRelicIds, inheritedStarCores, inheritedCurios, inheritedSpiritFire,
    ownedStarCores: inheritedStarCores, ownedCurios: inheritedCurios,
    spiritFires: inheritedSpiritFire ? [inheritedSpiritFire] : [],
    crossRealmRecords: state.crossRealmRecords,
    tamedSwordSpirits: state.tamedSwordSpirits, swordGrimoire: state.swordGrimoire,
    boundSwordSpirits: Object.fromEntries(Object.entries(state.boundSwordSpirits).filter(([id]) => inheritedRelicIds.includes(id))),
    lifeDoctrine, everDaoTiers: state.everDaoTiers, everAwakenedSingularities: state.everAwakenedSingularities,
    reincarnationChronicle: inscribeLife(state, 'rebirth', carriedProofId),
    reincarnationCount: state.reincarnationCount + 1,
    daoFruits: state.daoFruits + calculatePrestigeDaoFruits(state),
    calamityLevel, maxCalamityCleared: clearedCalamityLevel(state),
    trials,
    unlockedSystems: [...base.unlockedSystems, 'prestige'],
    activeTab: 'prestige',
    pendingDestinyChoices: rollDestinyChoices(),
  };
  return { ...next, ...unlockCarriedProof(next) };
}
