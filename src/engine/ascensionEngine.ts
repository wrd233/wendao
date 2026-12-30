import { Math_ceil, Math_floor, Math_max, Math_min, Math_sqrt, Number_MAX_SAFE_INTEGER, Number_isFinite, Object_entries, Object_fromEntries, Object_hasOwn } from '../data/natalCraft/builtinRules';
import { K_abyssBestWave, K_activeSchoolId, K_ascensionCount, K_ascensionResult, K_ascensionTrial, K_bestTowerWave, K_boundSwordSpirits, K_companion23, K_completed, K_daoEssence, K_daoEvidence, K_daoTiers, K_discoveredCodex, K_epochInheritance, K_epochOriginal, K_equippedRelics, K_filter, K_guard, K_heartDemon, K_immortalRank, K_immortalSource, K_imprintedSweepWave, K_includes, K_inheritedRelicIds, K_inscription, K_items, K_legacyV20Privileges, K_length, K_lifeDoctrine, K_lightning, K_maxHp, K_ownedRelics, K_pendingDestinyChoices, K_phantomRelicIds, K_pocketCores, K_qiPerSec, K_rarity, K_realmIndex, K_realmSubStage, K_reincarnationChronicle, K_relicInscriptions, K_relicLifetime, K_remainingSec, K_sectTeaching, K_sect_court, K_source, K_species, K_spirit, K_spiritPerSec, K_spiritStones, K_starterReplicaIds, K_strikeTimeLeft, K_sweepMinWave, K_targetRealmIndex, K_trials, K_tribulationFoundation, K_unlockedSystems, K_unlockedTalents, K_upperRealm, V_ascension, V_relic } from '../data/natalCraft/compactKeys';
import { retainFields } from './natalCraft/lifetime/retention';
import {ambiguous23,body23} from './natalCraft/lifetime/core';
import {crossLife23} from './natalCraft/lifetime/carry';
import {startRite23,finishRite23} from './natalCraft/lifetime/rites';
import { hyperbolic, softcap } from './mathCurves';
import { startingEquipment } from './gearSetEngine';
import { goldenPill, realmTalentMilestones, talentPointGrant, towerTalentMilestones } from './talentEngine';
import { canReturnToMortalRealm, inscribeLife, rebirthLegacy, resetMortalLife, retainRelicTraits, starterReplicas } from './prestigeEngine';
import { ASCENSION_CODEX_ID, ASCENSION_RITE, IMMORTAL_TALENT_MAP, immortalTalentRank, type ImmortalTalentConfig } from '../data/ascension';
import { ABYSS_BAND_SIZE, ABYSS_START } from '../data/abyss';
import { IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX, REALMS } from '../data/realms';
import { RELICS, RELIC_MAP } from '../data/relicsAndTechniques';
import { PRACTICE_TRIAL_MAP } from '../data/trials';
import type { GameState } from '../types/game';
import type { AscensionTrial, EpochInheritance } from '../types/longLife';
import { activeLaws, creditDaoEssence, verifiedActiveLaws } from './lawEngine';
import { effectiveSweepWave } from './mathCurves';
import { highestPocketGeneration } from './pocketCosmosEngine';
import { advanceLightning, lightningGuard, meetsBreakthroughRequirements, startTribulation, TRIBULATION_GUARD_WINDOW } from './tribulationEngine';
import { legacyUnsealScale, scaleBonus } from './phantomEngine';
import { canSelectCalamity } from './karmaEngine';
import { isSectRelicGifted } from './sectLegacyEngine';

export function validEpochInheritance(state: Pick<GameState, 'ownedRelics' | 'relicInscriptions' | 'pocketCores'> &
  Partial<Pick<GameState, 'sectTeaching'|'relicLifetime'|'equippedBySlot'|'equippedRelics'|'natalWeaponId'>>, choice: EpochInheritance | null, originalId?: string) {
  if (!choice) return null;
  if (choice.kind === 'core') return state[K_pocketCores].some((core) => core.id === choice.id) ? choice : null;
  const relic = RELIC_MAP[choice.id];
  const selected = originalId && state[K_relicLifetime]?.[K_items].find(o=>o.id===originalId&&o[K_species]===choice.id&&body23(o));
  if((originalId||ambiguous23(state,choice.id))&&!selected)return null;
  // Grade is earned by this body. A preference/species alias, a phantom, an unworn twin or its
  // catalogue rarity cannot grant an epoch seat. Old unnamed eligibility stays exactly as before.
  const trained=selected&&selected.form===choice.id&&selected.used>0&&selected.bonded&&
    (selected.quality??0)>0&&state.relicLifetime!.contract===selected.id&&state.natalWeaponId===choice.id&&
    state.equippedRelics?.includes(choice.id)&&Object.entries(state.relicLifetime!.slots).some(
      ([slot,id])=>id===selected.id&&state.equippedBySlot?.[slot as keyof NonNullable<typeof state.equippedBySlot>]===choice.id);
  return relic && (relic[K_rarity] !== 'rare'||trained) && state[K_ownedRelics][K_includes](choice.id) &&
    !!(selected?selected[K_inscription]:state[K_relicInscriptions][choice.id]) && !isSectRelicGifted(state, choice.id) ? choice : null;
}

export function inheritanceLabel(state: Pick<GameState, 'pocketCores'>, choice: EpochInheritance | null) {
  if (!choice) return null;
  if (choice.kind === V_relic) return RELIC_MAP[choice.id]?.name ?? null;
  const core = state[K_pocketCores].find((entry) => entry.id === choice.id);
  return core ? `第 ${core.generation} 代洞天核` : null;
}

export function canStartAscension(state: GameState) {
  return state[K_realmIndex] === MAHAYANA_REALM_INDEX && state[K_realmSubStage] === 2 && !state[K_pendingDestinyChoices][K_length] && meetsBreakthroughRequirements(state);
}

export function startAscension(state: GameState): AscensionTrial | null {
  if (!canStartAscension(state) || !state.ascensionMirrorCleared) return null;
  const foundation = Math_min(24, Math_floor(state[K_tribulationFoundation] * .6));
  const maxHp = ASCENSION_RITE.baseHp + foundation;
  const { [K_targetRealmIndex]: _target, [K_companion23]: _deferred, ...trial } = startTribulation(state);
  return {
    ...trial, ...startRite23(state,V_ascension,String(state[K_ascensionCount]+1)), hp: maxHp, [K_maxHp]: maxHp,
    lawCharges: verifiedActiveLaws(state)[K_length],
    strain: state[K_activeSchoolId] === 'jiuyou' || goldenPill(state) ? 0 : Math_max(0, Math_min(6, Math_floor(state.pillToxicity / 600 + state[K_heartDemon] / 200)) - Math_floor(foundation / 6)),
    inheritance: validEpochInheritance(state,state[K_epochInheritance],state[K_relicLifetime]?.[K_epochOriginal]),
  };
}

export const ascensionSpiritCost = (state: Pick<GameState, 'unlockedTalents'>) =>
  Math_ceil(ASCENSION_RITE.spiritCost * (state[K_unlockedTalents][K_includes]('thunder_ward') ? .65 : 1));

export function guardAscension(state: GameState, guard: 'spirit' | 'relic' | 'law'): Pick<GameState, 'ascensionTrial' | 'spirit'> | null {
  const trial = state[K_ascensionTrial];
  if (!trial || trial[K_guard] || trial[K_strikeTimeLeft] > TRIBULATION_GUARD_WINDOW) return null;
  if (guard === 'law') {
    if (trial.lawCharges < 1) return null;
    return { [K_ascensionTrial]: { ...trial, [K_guard]: guard, lawCharges: trial.lawCharges - 1 }, [K_spirit]: state[K_spirit] };
  }
  const defense = lightningGuard(trial, guard, state[K_spirit], ascensionSpiritCost(state));
  return defense ? { [K_ascensionTrial]: defense.trial, [K_spirit]: defense[K_spirit] } : null;
}

export function advanceAscension(trial: AscensionTrial, seconds: number) {
  const result = advanceLightning(trial, ASCENSION_RITE[K_lightning], seconds, trial.strain);
  return { ...result, trial: { ...result.trial, [K_strikeTimeLeft]: Math_max(0, result.trial[K_strikeTimeLeft] - result[K_remainingSec]) } };
}

export function ascensionReward(state: GameState, insight = 0) {
  return Math_floor(34 + 4 * Math_sqrt(effectiveSweepWave(state[K_bestTowerWave])) +
    3 * effectiveSweepWave(highestPocketGeneration(state)) + state.learnedLaws[K_length] * 3 + insight * .75);
}

export const UPPER_START_STONES = 30_000;
export const CORE_RETENTION = .62;

export function keepsAscendedSect(state: GameState) {
  return (state[K_daoTiers][K_sect_court] ?? 0) >= 5 || !!state[K_daoEvidence].sectTournamentWon;
}

function enterUpperRealm(state: GameState, base: GameState, choice: EpochInheritance | null): GameState {
  const carriedRelics = choice?.kind === V_relic ? [choice.id] : [];
  const core = choice?.kind === 'core' ? state[K_pocketCores].find((entry) => entry.id === choice.id) : undefined;
  const trials = { activeId: null, [K_completed]: state[K_trials][K_completed] };
  const ownedRelics = [...new Set([...base[K_ownedRelics], ...carriedRelics])];
  return {
    ...base,
    ...rebirthLegacy(state, base),
    ...talentPointGrant(base, realmTalentMilestones(IMMORTAL_REALM_INDEX) + towerTalentMilestones(ABYSS_START - 1)),
    ...retainRelicTraits(state, carriedRelics),
    ...startingEquipment({ ...base, [K_realmIndex]: IMMORTAL_REALM_INDEX, [K_trials]: trials, [K_daoTiers]: state[K_daoTiers], [K_legacyV20Privileges]: state[K_legacyV20Privileges] }, [...base[K_equippedRelics], ...carriedRelics]),
    [K_realmIndex]: IMMORTAL_REALM_INDEX,
    [K_unlockedSystems]: [...REALMS[IMMORTAL_REALM_INDEX].unlocksSystems],
    activeTab: 'prestige',
    qi: 42_000_000, [K_spirit]: 9500, [K_spiritStones]: UPPER_START_STONES, [K_bestTowerWave]: ABYSS_START - 1, [K_imprintedSweepWave]: ABYSS_START - 1,
    [K_ownedRelics]: ownedRelics, [K_phantomRelicIds]: carriedRelics[K_filter]((id) => state[K_phantomRelicIds][K_includes](id)),
    [K_starterReplicaIds]: starterReplicas(base, carriedRelics),
    [K_inheritedRelicIds]: state[K_inheritedRelicIds][K_filter]((id) => ownedRelics[K_includes](id)),
    ...retainFields(state, 'inheritedStarCores inheritedCurios inheritedSpiritFire spiritFires spiritFire ownedStarCores ownedCurios'),
    [K_pocketCores]: core ? [{
      ...core, generation: 1, [K_qiPerSec]: core[K_qiPerSec] * CORE_RETENTION, [K_spiritPerSec]: core[K_spiritPerSec] * CORE_RETENTION, relicExpPerSec: core.relicExpPerSec * CORE_RETENTION,
    }] : [],
    [K_epochInheritance]: choice,
    ...retainFields(state, 'sectSteles sectLegacyPending sectLegacySupplies sectLegacyElders sectCauldronLife hereditaryVeinId'),
    ...(keepsAscendedSect(state) ? {
      ...retainFields(state, 'sect sectRts sectInvasion sectDefenseWins chiefDiscipleId discipleTraining sectTournament'),
      [K_sectTeaching]: Object_fromEntries(Object_entries(state[K_sectTeaching]).map(([id, { art, practiceSec, studiedStele }]) =>
        [id, { art, practiceSec, studiedStele }])),
    } : {}),
    equippedLaws: activeLaws(state).map((law) => law.id),
    ...retainFields(state, 'crossRealmRecords swordTrials swordGrimoire equippedGrimoire tamedSwordSpirits'),
    [K_boundSwordSpirits]: Object_fromEntries(Object_entries(state[K_boundSwordSpirits])[K_filter](([id]) => ownedRelics[K_includes](id))),
    ...retainFields(state, 'legacyV20Privileges swordBreakerStance daoEvidence daoTiers daoClues daoPity trackedDaoId carriedProofId awakenedSingularities activeSingularities'),
    [K_trials]: trials,
    ...retainFields(state, 'reincarnationCount calamityLevel activeDestinyId lifeDoctrine everDaoTiers everAwakenedSingularities lifeDefeatedMasters lifeGauntletWins'),
  };
}

export function completeAscension(state: GameState, trial: AscensionTrial, base: GameState): GameState | null {
  if (!state[K_ascensionTrial] || state[K_realmIndex] !== MAHAYANA_REALM_INDEX || trial.strike !== ASCENSION_RITE[K_lightning][K_length] || trial.hp <= 0) return null;
  const inheritance = validEpochInheritance(state,trial.inheritance,state[K_relicLifetime]?.[K_epochOriginal]);
  const awarded={...state,...finishRite23(state,trial[K_companion23],true)};
  const next = crossLife23(awarded,enterUpperRealm(awarded, base, inheritance),inheritance?.kind===V_relic?[inheritance.id]:[],V_ascension);
  const era = Math_min(Number_MAX_SAFE_INTEGER, state[K_ascensionCount] + 1);
  const source = ascensionReward(state, trial.insight);
  return {
    ...next, [K_ascensionCount]: era, [K_immortalSource]: Math_min(Number_MAX_SAFE_INTEGER, next[K_immortalSource] + source),
    [K_reincarnationChronicle]: inscribeLife(state, V_ascension),
    [K_discoveredCodex]: [...new Set([...next[K_discoveredCodex], ASCENSION_CODEX_ID])],
    [K_ascensionResult]: { success: true, era, [K_source]: source, inheritance: inheritanceLabel(next, inheritance) },
  };
}

export function returnToMortalRealm(state: GameState, base: GameState, trialId: string | null = null, calamityLevel = 0, lifeDoctrine = state[K_lifeDoctrine], selected: GameState['carriedProofId'] = null): GameState | null {
  if (!canReturnToMortalRealm(state) || !canSelectCalamity(state, calamityLevel) ||
      (trialId && !Object_hasOwn(PRACTICE_TRIAL_MAP, trialId))) return null;
  return resetMortalLife(state, base, trialId, calamityLevel, lifeDoctrine, selected);
}

export function immortalTalentCost(talent: ImmortalTalentConfig, rank: number) {
  return Math_floor(talent.baseCost * (1 + rank * .8));
}

export function buyImmortalTalent(state: GameState, id: string): Pick<GameState, 'immortalSource' | 'immortalTalents'> | null {
  const talent = Object_hasOwn(IMMORTAL_TALENT_MAP, id) ? IMMORTAL_TALENT_MAP[id] : undefined;
  if (!state[K_ascensionCount] || !talent) return null;
  const rank = immortalTalentRank(state, id);
  const cost = immortalTalentCost(talent, rank);
  return rank < talent.maxRank && state[K_immortalSource] >= cost
    ? { [K_immortalSource]: state[K_immortalSource] - cost, immortalTalents: { ...state.immortalTalents, [id]: rank + 1 } } : null;
}

export function divinedEssence(state: GameState, seconds: number) {
  return state[K_ascensionCount] ? creditDaoEssence(state[K_daoEssence], seconds * .002 * immortalTalentRank(state, 'dao_divination')) : state[K_daoEssence];
}

export function abyssRewardBand(state: Pick<GameState, 'abyssBestWave'>) {
  return 1 + Math_floor(Math_max(0, state[K_abyssBestWave] - (ABYSS_START - 1)) / ABYSS_BAND_SIZE);
}

export function astralPower(state: GameState): number {
  return 1 + .65 * hyperbolic(state[K_immortalRank], 3) + .45 * hyperbolic(abyssRewardBand(state) - 1, 4) +
    .25 * hyperbolic(Math_max(0, state[K_ascensionCount] - 1), 6);
}

export function immortalProtection(state: GameState) {
  const vigor = scaleBonus(1 + .12 * immortalTalentRank(state, 'immortal_vigor'), legacyUnsealScale(state[K_realmIndex]));
  return vigor * (state[K_realmIndex] === IMMORTAL_REALM_INDEX ? 2.25 + (astralPower(state) - 1) * .07 : 1);
}

export function recordAbyssProgress(state: GameState, clearedWave: number): Pick<GameState, 'abyssBestWave' | 'immortalSource'> {
  const best = Math_floor(Math_min(Number_MAX_SAFE_INTEGER, clearedWave));
  if (!state[K_ascensionCount] || !Number_isFinite(clearedWave) || best < ABYSS_START || best <= state[K_abyssBestWave]) {
    return { [K_abyssBestWave]: state[K_abyssBestWave], [K_immortalSource]: state[K_immortalSource] };
  }
  const from = abyssRewardBand(state) - 1;
  const to = abyssRewardBand({ [K_abyssBestWave]: best }) - 1;
  const advanced = to - from;
  const domainSource = Math_max(advanced, Math_floor(8 * (softcap(to, 16, .54) - softcap(from, 16, .54))));
  const source = Math_floor((domainSource + (state[K_abyssBestWave] < ABYSS_START ? 3 : 0)) * (1 + .15 * state[K_immortalRank]));
  return { [K_abyssBestWave]: best, [K_immortalSource]: Math_min(Number_MAX_SAFE_INTEGER, state[K_immortalSource] + source) };
}

export function rollUpperRelic(
  state: Pick<GameState, 'ascensionCount' | 'immortalTalents'>, wave: number, owned: ReadonlySet<string>,
  baseChance: number, random = Math.random,
) {
  if (!state[K_ascensionCount] || wave < ABYSS_START) return;
  const available = RELICS[K_filter]((relic) => relic[K_upperRealm] && relic[K_sweepMinWave] && wave >= relic[K_sweepMinWave] && !owned.has(relic.id));
  const chance = Math_min(.92, baseChance + .08 * immortalTalentRank(state, 'treasure_luck'));
  if (available[K_length] && random() < chance) return available[Math_floor(random() * available[K_length])];
}
