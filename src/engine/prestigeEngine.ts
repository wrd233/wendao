import { Math_floor, Math_max, Math_min, Object_entries, Object_fromEntries, Object_hasOwn, Object_keys } from '../data/natalCraft/builtinRules';
import { K_activeDestinyId, K_ascensionCount, K_ascensionResult, K_ascensionTrial, K_awakenedSingularities, K_bestTowerWave, K_bodyTemperExp, K_boundSwordSpirits, K_carriedProofName, K_clearedKarmaCount, K_daoEssence, K_daoFruits, K_discoveredCodex, K_equippedRelics, K_everAwakenedSingularities, K_everDaoTiers, K_filter, K_firstClearedVeins, K_holder, K_includes, K_inheritedRelicIds, K_inheritedSpiritFire, K_items, K_length, K_lifeDoctrine, K_lifeManualTowerWave, K_lifeNumber, K_lifeStartCodexCount, K_lives, K_natalWeaponId, K_ownedRelics, K_owner, K_peakTowerWave, K_pendingDestinyChoices, K_phantomRelicIds, K_phase, K_realmIndex, K_refiningResult, K_refiningTrial, K_reincarnationChronicle, K_reincarnationCount, K_relicAffixes, K_relicInscriptions, K_relicLifetime, K_relicLockedAffix, K_relicRefineLevels, K_relicSpiritExp, K_relicStars, K_screenShakeEnabled, K_sectRts, K_slice, K_species, K_starterReplicaIds, K_towerInk, K_trials, K_tribulation, K_unlockedSystems, K_unlockedTechniques, K_weaponForgeTier, V_ascension } from '../data/natalCraft/compactKeys';
import { retainFields } from './natalCraft/lifetime/retention';
import {ambiguous23} from './natalCraft/lifetime/core';
import {crossLife23} from './natalCraft/lifetime/carry';
import { departingItem, nextLives } from './chronicle/livesCarry';
import { initialTowerInk } from './towerInkState';
import { permanentSwordProgress } from './swordDaoEngine';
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
import { inheritanceSlots } from './trialEngine';
import { clearedCalamityLevel } from './karmaEngine';
import { isSectRelicGifted, sectLegacyAtRebirth } from './sectLegacyEngine';
import { carryStarGuardiansAcrossLife } from './starGuardians/engine';

export const DESTINY_REROLL_COST = 5;
export const DESTINY_DESIGNATION_COST = 15;

export function canReincarnate(state: GameState): boolean {
  return state[K_realmIndex] >= 5 && state[K_realmIndex] < IMMORTAL_REALM_INDEX && state[K_pendingDestinyChoices][K_length] === 0 &&
    !state[K_tribulation] && !state[K_refiningTrial] && !state[K_ascensionTrial] && !state[K_ascensionResult];
}

export function canReturnToMortalRealm(state: GameState) {
  return state[K_realmIndex] === IMMORTAL_REALM_INDEX && state[K_ascensionCount] > 0 &&
    !state[K_ascensionResult] && !state[K_refiningTrial] && !state[K_refiningResult];
}

export function reincarnationBagLimits(state: Pick<GameState, 'daoUpgrades' | 'trials'>) {
  return {
    relics: inheritanceSlots(state),
    cores: 1 + (state.daoUpgrades.dao_core_pouch ?? 0),
    curios: 1 + (state.daoUpgrades.dao_curio_pouch ?? 0),
    fire: 1,
  };
}

export const canInheritRelic = (state: Pick<GameState, 'ownedRelics' | 'starterReplicaIds'> & Partial<Pick<GameState, 'sectTeaching'|'relicLifetime'>>, id: string, originalId?:string) =>
  (!ambiguous23(state,id)||!!originalId&&state[K_relicLifetime]?.[K_items].some(o=>o.id===originalId&&o[K_species]===id&&o[K_owner]==='self'&&o[K_holder]==='self'&&o[K_phase]==='body'))&&state[K_ownedRelics][K_includes](id) && !state[K_starterReplicaIds][K_includes](id) && !isSectRelicGifted(state, id);

export function prestigeBreakdown(state: GameState) {
  const realmScore = [0, 0, 0, 0, 0, 28, 39, 48, 56, 63, 70, 78][state[K_realmIndex]];
  const towerScore = 28 * hyperbolic(state[K_lifeManualTowerWave], 48);
  const codexScore = 16 * hyperbolic(Math_max(0, new Set(state[K_discoveredCodex]).size - state[K_lifeStartCodexCount]), 18);
  const veinScore = 18 * hyperbolic(state[K_sectRts][K_firstClearedVeins][K_length], 1.5);
  const leaving = departingItem(state);
  const inscriptionScore = 12 * hyperbolic(Object_keys(state[K_relicInscriptions])
    [K_filter]((id) => id !== leaving && activeRelicInscription(state, id))[K_length], 1.5);
  const leylineScore = 12 * hyperbolic(Math_floor(state.leylineLevel / 5), 2);
  const vaultScore = 12 * hyperbolic(Math_floor(state.swordVaultLevel / 5), 2);
  const temperScore = 6 * hyperbolic(state[K_bodyTemperExp], 84_000);
  const coreMult = state.goldenCoreGrade > 0 ? 1 + (9 - state.goldenCoreGrade) * .015 : 1;
  const calamityMult = 1 + .10 * clearedCalamityLevel(state);
  const eligible = canReincarnate(state) || canReturnToMortalRealm(state);
  const score = realmScore + towerScore + codexScore + veinScore + inscriptionScore + leylineScore + vaultScore + temperScore;
  const crossRealmFruits = eligible ? crossRealmDaoFruits(state) : 0;
  return { realmScore, towerScore, codexScore, veinScore, inscriptionScore, leylineScore, vaultScore, temperScore, coreMult, calamityMult,
    crossRealmFruits, fruits: eligible ? Math_floor(score * coreMult * calamityMult) + crossRealmFruits : 0 };
}

export function calculatePrestigeDaoFruits(state: GameState): number {
  return prestigeBreakdown(state).fruits;
}

export function rollDestinyChoices(count = 3, random = Math.random): string[] {
  const pool = [...DESTINIES];
  const picked: string[] = [];
  while (picked[K_length] < count && pool[K_length] > 0) {
    const idx = Math_floor(random() * pool[K_length]);
    picked.push(pool.splice(idx, 1)[0].id);
  }
  return picked;
}

export function rerollDestinyChoices(state: GameState, random = Math.random) {
  if (!state[K_pendingDestinyChoices][K_length] || state[K_daoFruits] < DESTINY_REROLL_COST) return null;
  return { [K_daoFruits]: state[K_daoFruits] - DESTINY_REROLL_COST, [K_pendingDestinyChoices]: rollDestinyChoices(3, random) };
}

export function designateDestiny(state: GameState, id: string) {
  if (!state[K_pendingDestinyChoices][K_length] || state[K_daoFruits] < DESTINY_DESIGNATION_COST || !Object_hasOwn(DESTINY_MAP, id)) return null;
  return { [K_daoFruits]: state[K_daoFruits] - DESTINY_DESIGNATION_COST, [K_activeDestinyId]: id, [K_pendingDestinyChoices]: [] };
}

export function rebirthLegacy(state: GameState, base: GameState) {
  return {
    ...schoolLegacy(state, base),
    // Ascension stays in this life. Only a mortal reset closes the leaf.
    [K_lives]: state[K_lives] && { ...state[K_lives], finds: undefined, plan: {} }, ...retainFields(state, 'tiandao retreatIntent sweepRelicPity sweepSerial towerManualFirstClears'),
    ...rememberStoryAchievements(state),
    soundEnabled: state.soundEnabled, [K_screenShakeEnabled]: state[K_screenShakeEnabled],
    mainQuest: rememberBeforeRebirth(state), ...retainFields(state, 'storyChoices storyBossVictories sideQuestProgress discoveredCodex'), [K_lifeStartCodexCount]: state[K_discoveredCodex][K_length],
    ...(state.storyJournal ? { storyJournal: state.storyJournal } : {}),
    ...retainFields(state, 'claimedCodexMilestones farmMutationRecords learnedRecipes discoveredSpiritFires learnedLaws'), [K_daoEssence]: state[K_daoEssence] + Math_min(6, Math_floor(state.starDust / 16)),
    ...retainFields(state, 'daoFruits daoUpgrades ascensionCount immortalSource immortalTalents immortalRank abyssBestWave'),
    [K_towerInk]: initialTowerInk(state[K_towerInk]),
    ...(state.starGuardians ? { starGuardians: carryStarGuardiansAcrossLife(state) } : {}),
    ...retainFields(state, 'towerPeakWave towerRewardWave towerTokenWave clearedSpecialFloors starCoreShards reforgeStones immortalReforge gacha immortalSeekTokens longevityChests longevityChestProgressSec longevityEssenceOpens defeatedMasters arenaGauntletWins arenaPactClears pendingCuratedPick queuedCuratedPicks sceneIntrosSeen caveBlueprint historicalRelics historicalTechniques relicStars techniqueStars relicRefineLevels techniqueRefineLevels techniqueManuals gearFocusPath clearedKarmaRealms maxCalamityCleared'),
  };
}

export function retainRelicTraits(state: GameState, ids: readonly string[]) {
  return {
    [K_relicSpiritExp]: Object_fromEntries(ids.map((id) => [id, state[K_relicSpiritExp][id] ?? 0])),
    [K_relicAffixes]: Object_fromEntries(ids[K_filter]((id) => state[K_relicAffixes][id]).map((id) => [id, state[K_relicAffixes][id]])),
    [K_relicInscriptions]: Object_fromEntries(ids[K_filter]((id) => state[K_relicInscriptions][id]).map((id) => [id, state[K_relicInscriptions][id]])),
    [K_weaponForgeTier]: Object_fromEntries(ids[K_filter]((id) => state[K_weaponForgeTier][id]).map((id) => [id, state[K_weaponForgeTier][id]])),
    [K_relicLockedAffix]: Object_fromEntries(ids[K_filter]((id) => state[K_relicLockedAffix][id] !== undefined).map((id) => [id, state[K_relicLockedAffix][id]])),
    [K_natalWeaponId]: state[K_natalWeaponId] && ids[K_includes](state[K_natalWeaponId]) ? state[K_natalWeaponId] : null,
  };
}

export function starterReplicas(base: GameState, carriedRelics: readonly string[]) {
  return [...base[K_ownedRelics][K_filter]((id) => !carriedRelics[K_includes](id)), ...base[K_unlockedTechniques]];
}

export {chronicleTotals,lifeEpithet} from './natalCraft/growth/relicViews.ts?scene'

export function inscribeLife(state: GameState, ending: ReincarnationEntry['ending'], selected: GameState['carriedProofId'] = null): ReincarnationEntry[] {
  const lifeNumber = state[K_reincarnationCount] + 1;
  const previous = state[K_reincarnationChronicle].at(-1);
  const best = availableDaoProofs(state)[0];
  const entry: ReincarnationEntry = {
    [K_lifeNumber]: lifeNumber, ending,
    ...(best ? { proofName: daoProofName(state, best) } : {}),
    ...(selected ? { [K_carriedProofName]: daoProofName(state, selected) } : {}),
    doctrine: state[K_lifeDoctrine], destinyId: state[K_activeDestinyId],
    peakRealmIndex: ending === V_ascension ? IMMORTAL_REALM_INDEX : state[K_realmIndex],
    [K_peakTowerWave]: state[K_bestTowerWave], [K_natalWeaponId]: state[K_natalWeaponId],
    natalForgeTier: state[K_natalWeaponId] ? state[K_weaponForgeTier][state[K_natalWeaponId]] ?? 0 : 0,
    [K_awakenedSingularities]: [...state[K_awakenedSingularities]],
    [K_clearedKarmaCount]: state.clearedKarmaRealms[K_length],
    timestamp: Date.now(),
  };
  if (previous?.[K_lifeNumber] === lifeNumber) {
    return [...state[K_reincarnationChronicle][K_slice](0, -1), {
      ...previous,
      [K_peakTowerWave]: Math_max(previous[K_peakTowerWave], entry[K_peakTowerWave]),
      [K_awakenedSingularities]: [...new Set([...previous[K_awakenedSingularities], ...entry[K_awakenedSingularities]])],
      [K_clearedKarmaCount]: entry[K_clearedKarmaCount],
      ...(entry.proofName ? { proofName: entry.proofName } : {}),
      ...(entry[K_carriedProofName] ? { [K_carriedProofName]: entry[K_carriedProofName] } : {}),
    }];
  }
  return [...state[K_reincarnationChronicle][K_slice](-19), entry];
}

export function packedInheritance(state: GameState) {
  const limits = reincarnationBagLimits(state);
  const inheritedRelicIds = state[K_inheritedRelicIds][K_filter]((id) => canInheritRelic(state,id,state[K_relicLifetime]?.carry?.[id]))[K_slice](0, limits.relics);
  const inheritedStarCores = state.inheritedStarCores[K_filter]((id) => state.ownedStarCores[K_includes](id))[K_slice](0, limits.cores);
  const inheritedCurios = state.inheritedCurios[K_filter]((id) => state.ownedCurios[K_includes](id))[K_slice](0, limits.curios);
  const inheritedSpiritFire = state[K_inheritedSpiritFire] && state.spiritFires[K_includes](state[K_inheritedSpiritFire])
    ? state[K_inheritedSpiritFire] : null;
  return { [K_inheritedRelicIds]: inheritedRelicIds, inheritedStarCores, inheritedCurios, [K_inheritedSpiritFire]: inheritedSpiritFire };
}

export function resetMortalLife(state: GameState, base: GameState, trialId: string | null, calamityLevel: number, lifeDoctrine = state[K_lifeDoctrine], selected: GameState['carriedProofId'] = null): GameState {
  const { [K_inheritedRelicIds]: inheritedRelicIds, inheritedStarCores, inheritedCurios, [K_inheritedSpiritFire]: inheritedSpiritFire } = packedInheritance(state);
  const trials = { ...state[K_trials], activeId: trialId };
  const leaving = departingItem(state);
  const legacy = rebirthLegacy(state, base);
  if (leaving) {
    // A new drop of the same catalogue item must not recreate the old sword.
    legacy[K_relicStars] = { ...legacy[K_relicStars] };
    legacy[K_relicRefineLevels] = { ...legacy[K_relicRefineLevels] };
    delete legacy[K_relicStars][leaving];
    delete legacy[K_relicRefineLevels][leaving];
  }
  const traits = retainRelicTraits(state, inheritedRelicIds);
  const carriedProofId = selected && availableDaoProofs(state)[K_includes](selected) ? selected : null;
  const next: GameState = {
    ...base, carriedProofId,
    swordTrials: { ...base.swordTrials, ...permanentSwordProgress(state.swordTrials) },
    ...sectLegacyAtRebirth(state),
    [K_sectRts]: { ...state[K_sectRts], [K_firstClearedVeins]: [] },
    ...legacy, [K_lives]: nextLives(state),
    ...traits, [K_relicSpiritExp]: { ...base[K_relicSpiritExp], ...traits[K_relicSpiritExp] },
    ...startingEquipment({ ...base, [K_realmIndex]: base[K_realmIndex], [K_trials]: trials }, [...inheritedRelicIds, ...base[K_equippedRelics]]),
    [K_ownedRelics]: [...new Set([...base[K_ownedRelics], ...inheritedRelicIds])],
    [K_starterReplicaIds]: starterReplicas(base, inheritedRelicIds),
    [K_phantomRelicIds]: inheritedRelicIds, [K_inheritedRelicIds]: inheritedRelicIds, inheritedStarCores, inheritedCurios, [K_inheritedSpiritFire]: inheritedSpiritFire,
    ownedStarCores: inheritedStarCores, ownedCurios: inheritedCurios,
    spiritFires: inheritedSpiritFire ? [inheritedSpiritFire] : [],
    ...retainFields(state, 'crossRealmRecords tamedSwordSpirits swordGrimoire'),
    [K_boundSwordSpirits]: Object_fromEntries(Object_entries(state[K_boundSwordSpirits])[K_filter](([id]) => inheritedRelicIds[K_includes](id))),
    [K_lifeDoctrine]: lifeDoctrine, [K_everDaoTiers]: state[K_everDaoTiers], [K_everAwakenedSingularities]: state[K_everAwakenedSingularities],
    [K_reincarnationChronicle]: inscribeLife(state, 'rebirth', carriedProofId),
    [K_reincarnationCount]: state[K_reincarnationCount] + 1,
    [K_daoFruits]: state[K_daoFruits] + calculatePrestigeDaoFruits(state),
    calamityLevel, maxCalamityCleared: clearedCalamityLevel(state),
    [K_trials]: trials,
    [K_unlockedSystems]: [...base[K_unlockedSystems], 'prestige'],
    activeTab: 'prestige',
    [K_pendingDestinyChoices]: rollDestinyChoices(),
  };
  return crossLife23(state,{ ...next, ...unlockCarriedProof(next) },inheritedRelicIds);
}
