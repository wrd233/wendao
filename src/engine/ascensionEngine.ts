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
  Partial<Pick<GameState, 'sectTeaching'>>, choice: EpochInheritance | null) {
  if (!choice) return null;
  if (choice.kind === 'core') return state.pocketCores.some((core) => core.id === choice.id) ? choice : null;
  const relic = RELIC_MAP[choice.id];
  return relic && relic.rarity !== 'rare' && state.ownedRelics.includes(choice.id) &&
    !!state.relicInscriptions[choice.id] && !isSectRelicGifted(state, choice.id) ? choice : null;
}

export function inheritanceLabel(state: Pick<GameState, 'pocketCores'>, choice: EpochInheritance | null) {
  if (!choice) return null;
  if (choice.kind === 'relic') return RELIC_MAP[choice.id]?.name ?? null;
  const core = state.pocketCores.find((entry) => entry.id === choice.id);
  return core ? `第 ${core.generation} 代洞天核` : null;
}

export function canStartAscension(state: GameState) {
  return state.realmIndex === MAHAYANA_REALM_INDEX && state.realmSubStage === 2 && !state.pendingDestinyChoices.length && meetsBreakthroughRequirements(state);
}

export function startAscension(state: GameState): AscensionTrial | null {
  if (!canStartAscension(state) || !state.ascensionMirrorCleared) return null;
  const foundation = Math.min(24, Math.floor(state.tribulationFoundation * .6));
  const maxHp = ASCENSION_RITE.baseHp + foundation;
  const { targetRealmIndex: _target, ...trial } = startTribulation(state);
  return {
    ...trial, hp: maxHp, maxHp,
    lawCharges: verifiedActiveLaws(state).length,
    strain: state.activeSchoolId === 'jiuyou' || goldenPill(state) ? 0 : Math.max(0, Math.min(6, Math.floor(state.pillToxicity / 600 + state.heartDemon / 200)) - Math.floor(foundation / 6)),
    inheritance: validEpochInheritance(state, state.epochInheritance),
  };
}

export const ascensionSpiritCost = (state: Pick<GameState, 'unlockedTalents'>) =>
  Math.ceil(ASCENSION_RITE.spiritCost * (state.unlockedTalents.includes('thunder_ward') ? .65 : 1));

export function guardAscension(state: GameState, guard: 'spirit' | 'relic' | 'law'): Pick<GameState, 'ascensionTrial' | 'spirit'> | null {
  const trial = state.ascensionTrial;
  if (!trial || trial.guard || trial.strikeTimeLeft > TRIBULATION_GUARD_WINDOW) return null;
  if (guard === 'law') {
    if (trial.lawCharges < 1) return null;
    return { ascensionTrial: { ...trial, guard, lawCharges: trial.lawCharges - 1 }, spirit: state.spirit };
  }
  const defense = lightningGuard(trial, guard, state.spirit, ascensionSpiritCost(state));
  return defense ? { ascensionTrial: defense.trial, spirit: defense.spirit } : null;
}

export function advanceAscension(trial: AscensionTrial, seconds: number) {
  const result = advanceLightning(trial, ASCENSION_RITE.lightning, seconds, trial.strain);
  return { ...result, trial: { ...result.trial, strikeTimeLeft: Math.max(0, result.trial.strikeTimeLeft - result.remainingSec) } };
}

export function ascensionReward(state: GameState, insight = 0) {
  return Math.floor(34 + 4 * Math.sqrt(effectiveSweepWave(state.bestTowerWave)) +
    3 * effectiveSweepWave(highestPocketGeneration(state)) + state.learnedLaws.length * 3 + insight * .75);
}

export const UPPER_START_STONES = 30_000;
export const CORE_RETENTION = .62;

export function keepsAscendedSect(state: GameState) {
  return (state.daoTiers.sect_court ?? 0) >= 5 || !!state.daoEvidence.sectTournamentWon;
}

function enterUpperRealm(state: GameState, base: GameState, choice: EpochInheritance | null): GameState {
  const carriedRelics = choice?.kind === 'relic' ? [choice.id] : [];
  const core = choice?.kind === 'core' ? state.pocketCores.find((entry) => entry.id === choice.id) : undefined;
  const trials = { activeId: null, completed: state.trials.completed };
  const ownedRelics = [...new Set([...base.ownedRelics, ...carriedRelics])];
  return {
    ...base,
    ...rebirthLegacy(state, base),
    ...talentPointGrant(base, realmTalentMilestones(IMMORTAL_REALM_INDEX) + towerTalentMilestones(ABYSS_START - 1)),
    ...retainRelicTraits(state, carriedRelics),
    ...startingEquipment({ ...base, realmIndex: IMMORTAL_REALM_INDEX, trials, daoTiers: state.daoTiers, legacyV20Privileges: state.legacyV20Privileges }, [...base.equippedRelics, ...carriedRelics]),
    realmIndex: IMMORTAL_REALM_INDEX,
    unlockedSystems: [...REALMS[IMMORTAL_REALM_INDEX].unlocksSystems],
    activeTab: 'prestige',
    qi: 42_000_000, spirit: 9500, spiritStones: UPPER_START_STONES, bestTowerWave: ABYSS_START - 1, imprintedSweepWave: ABYSS_START - 1,
    ownedRelics, phantomRelicIds: carriedRelics.filter((id) => state.phantomRelicIds.includes(id)),
    starterReplicaIds: starterReplicas(base, carriedRelics),
    inheritedRelicIds: state.inheritedRelicIds.filter((id) => ownedRelics.includes(id)),
    inheritedStarCores: state.inheritedStarCores, inheritedCurios: state.inheritedCurios, inheritedSpiritFire: state.inheritedSpiritFire,
    spiritFires: state.spiritFires, spiritFire: state.spiritFire,
    ownedStarCores: state.ownedStarCores, ownedCurios: state.ownedCurios,
    pocketCores: core ? [{
      ...core, generation: 1, qiPerSec: core.qiPerSec * CORE_RETENTION, spiritPerSec: core.spiritPerSec * CORE_RETENTION, relicExpPerSec: core.relicExpPerSec * CORE_RETENTION,
    }] : [],
    epochInheritance: choice,
    sectSteles: state.sectSteles, sectLegacyPending: state.sectLegacyPending, sectLegacySupplies: state.sectLegacySupplies,
    sectLegacyElders: state.sectLegacyElders, sectCauldronLife: state.sectCauldronLife, hereditaryVeinId: state.hereditaryVeinId,
    ...(keepsAscendedSect(state) ? {
      sect: state.sect, sectRts: state.sectRts, sectInvasion: state.sectInvasion,
      sectDefenseWins: state.sectDefenseWins, chiefDiscipleId: state.chiefDiscipleId, discipleTraining: state.discipleTraining,
      sectTournament: state.sectTournament,
      sectTeaching: Object.fromEntries(Object.entries(state.sectTeaching).map(([id, { art, practiceSec, studiedStele }]) =>
        [id, { art, practiceSec, studiedStele }])),
    } : {}),
    equippedLaws: activeLaws(state).map((law) => law.id),
    crossRealmRecords: state.crossRealmRecords, swordTrials: state.swordTrials,
    swordGrimoire: state.swordGrimoire, equippedGrimoire: state.equippedGrimoire, tamedSwordSpirits: state.tamedSwordSpirits,
    boundSwordSpirits: Object.fromEntries(Object.entries(state.boundSwordSpirits).filter(([id]) => ownedRelics.includes(id))),
    legacyV20Privileges: state.legacyV20Privileges, swordBreakerStance: state.swordBreakerStance,
    daoEvidence: state.daoEvidence, daoTiers: state.daoTiers, daoClues: state.daoClues, daoPity: state.daoPity,
    trackedDaoId: state.trackedDaoId, carriedProofId: state.carriedProofId,
    awakenedSingularities: state.awakenedSingularities, activeSingularities: state.activeSingularities,
    trials,
    reincarnationCount: state.reincarnationCount,
    calamityLevel: state.calamityLevel,
    activeDestinyId: state.activeDestinyId,
    lifeDoctrine: state.lifeDoctrine, everDaoTiers: state.everDaoTiers, everAwakenedSingularities: state.everAwakenedSingularities,
    lifeDefeatedMasters: state.lifeDefeatedMasters, lifeGauntletWins: state.lifeGauntletWins,
  };
}

export function completeAscension(state: GameState, trial: AscensionTrial, base: GameState): GameState | null {
  if (!state.ascensionTrial || state.realmIndex !== MAHAYANA_REALM_INDEX || trial.strike !== ASCENSION_RITE.lightning.length || trial.hp <= 0) return null;
  const inheritance = validEpochInheritance(state, trial.inheritance);
  const next = enterUpperRealm(state, base, inheritance);
  const era = Math.min(Number.MAX_SAFE_INTEGER, state.ascensionCount + 1);
  const source = ascensionReward(state, trial.insight);
  return {
    ...next, ascensionCount: era, immortalSource: Math.min(Number.MAX_SAFE_INTEGER, next.immortalSource + source),
    reincarnationChronicle: inscribeLife(state, 'ascension'),
    discoveredCodex: [...new Set([...next.discoveredCodex, ASCENSION_CODEX_ID])],
    ascensionResult: { success: true, era, source, inheritance: inheritanceLabel(state, inheritance) },
  };
}

export function returnToMortalRealm(state: GameState, base: GameState, trialId: string | null = null, calamityLevel = 0, lifeDoctrine = state.lifeDoctrine, selected: GameState['carriedProofId'] = null): GameState | null {
  if (!canReturnToMortalRealm(state) || !canSelectCalamity(state, calamityLevel) ||
      (trialId && !Object.hasOwn(PRACTICE_TRIAL_MAP, trialId))) return null;
  return resetMortalLife(state, base, trialId, calamityLevel, lifeDoctrine, selected);
}

export function immortalTalentCost(talent: ImmortalTalentConfig, rank: number) {
  return Math.floor(talent.baseCost * (1 + rank * .8));
}

export function buyImmortalTalent(state: GameState, id: string): Pick<GameState, 'immortalSource' | 'immortalTalents'> | null {
  const talent = Object.hasOwn(IMMORTAL_TALENT_MAP, id) ? IMMORTAL_TALENT_MAP[id] : undefined;
  if (!state.ascensionCount || !talent) return null;
  const rank = immortalTalentRank(state, id);
  const cost = immortalTalentCost(talent, rank);
  return rank < talent.maxRank && state.immortalSource >= cost
    ? { immortalSource: state.immortalSource - cost, immortalTalents: { ...state.immortalTalents, [id]: rank + 1 } } : null;
}

export function divinedEssence(state: GameState, seconds: number) {
  return state.ascensionCount ? creditDaoEssence(state.daoEssence, seconds * .002 * immortalTalentRank(state, 'dao_divination')) : state.daoEssence;
}

export function abyssRewardBand(state: Pick<GameState, 'abyssBestWave'>) {
  return 1 + Math.floor(Math.max(0, state.abyssBestWave - (ABYSS_START - 1)) / ABYSS_BAND_SIZE);
}

export function astralPower(state: GameState): number {
  return 1 + .65 * hyperbolic(state.immortalRank, 3) + .45 * hyperbolic(abyssRewardBand(state) - 1, 4) +
    .25 * hyperbolic(Math.max(0, state.ascensionCount - 1), 6);
}

export function immortalProtection(state: GameState) {
  const vigor = scaleBonus(1 + .12 * immortalTalentRank(state, 'immortal_vigor'), legacyUnsealScale(state.realmIndex));
  return vigor * (state.realmIndex === IMMORTAL_REALM_INDEX ? 2.25 + (astralPower(state) - 1) * .07 : 1);
}

export function recordAbyssProgress(state: GameState, clearedWave: number): Pick<GameState, 'abyssBestWave' | 'immortalSource'> {
  const best = Math.floor(Math.min(Number.MAX_SAFE_INTEGER, clearedWave));
  if (!state.ascensionCount || !Number.isFinite(clearedWave) || best < ABYSS_START || best <= state.abyssBestWave) {
    return { abyssBestWave: state.abyssBestWave, immortalSource: state.immortalSource };
  }
  const from = abyssRewardBand(state) - 1;
  const to = abyssRewardBand({ abyssBestWave: best }) - 1;
  const advanced = to - from;
  const domainSource = Math.max(advanced, Math.floor(8 * (softcap(to, 16, .54) - softcap(from, 16, .54))));
  const source = Math.floor((domainSource + (state.abyssBestWave < ABYSS_START ? 3 : 0)) * (1 + .15 * state.immortalRank));
  return { abyssBestWave: best, immortalSource: Math.min(Number.MAX_SAFE_INTEGER, state.immortalSource + source) };
}

export function rollUpperRelic(
  state: Pick<GameState, 'ascensionCount' | 'immortalTalents'>, wave: number, owned: ReadonlySet<string>,
  baseChance: number, random = Math.random,
) {
  if (!state.ascensionCount || wave < ABYSS_START) return;
  const available = RELICS.filter((relic) => relic.upperRealm && relic.sweepMinWave && wave >= relic.sweepMinWave && !owned.has(relic.id));
  const chance = Math.min(.92, baseChance + .08 * immortalTalentRank(state, 'treasure_luck'));
  if (available.length && random() < chance) return available[Math.floor(random() * available.length)];
}
