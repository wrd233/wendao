import { rememberStoryAchievements } from './questEngine';
import { normalizeEquipment } from './gearSetEngine';
import { goldenPill, hasTalent, realmTalentMilestones, talentPointGrant, towerTalentMilestones } from './talentEngine';
import { schoolLegacy } from './schoolEngine';
import { ASCENSION_CODEX_ID, ASCENSION_RITE, IMMORTAL_TALENT_MAP, immortalTalentRank, type ImmortalTalentConfig } from '../data/ascension';
import { ABYSS_BAND_SIZE, ABYSS_START } from '../data/abyss';
import { SOFT_CAPS } from '../data/balance';
import { IMMORTAL_REALM_INDEX, MAHAYANA_REALM_INDEX, REALMS } from '../data/realms';
import { RELICS, RELIC_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import { towerHistory } from './towerProgress';
import type { AscensionTrial, EpochInheritance } from '../types/longLife';
import { activeLaws, creditDaoEssence } from './lawEngine';
import { effectiveSweepWave, softcap } from './mathCurves';
import { highestPocketGeneration } from './pocketCosmosEngine';
import { advanceLightning, lightningGuard, meetsBreakthroughRequirements, startTribulation, TRIBULATION_GUARD_WINDOW } from './tribulationEngine';

export function validEpochInheritance(state: Pick<GameState, 'ownedRelics' | 'relicInscriptions' | 'pocketCores'>, choice: EpochInheritance | null) {
  if (!choice) return null;
  if (choice.kind === 'core') return state.pocketCores.some((core) => core.id === choice.id) ? choice : null;
  const relic = RELIC_MAP[choice.id];
  return relic && relic.rarity !== 'rare' && state.ownedRelics.includes(choice.id) && !!state.relicInscriptions[choice.id] ? choice : null;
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
    lawCharges: activeLaws(state).length,
    strain: state.activeSchoolId === 'jiuyou' || goldenPill(state) ? 0 : Math.max(0, Math.min(6, Math.floor(state.pillToxicity / 600 + state.heartDemon / 200)) - Math.floor(foundation / 6)),
    inheritance: validEpochInheritance(state, state.epochInheritance),
  };
}

export const ascensionSpiritCost = (state: Pick<GameState, 'unlockedTalents'>) =>
  Math.ceil(ASCENSION_RITE.spiritCost * (hasTalent(state, 'thunder_ward') ? .65 : 1));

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

function resetEpoch(state: GameState, base: GameState, choice: EpochInheritance | null, toUpperRealm: boolean): GameState {
  const carriedRelic = choice?.kind === 'relic' ? choice.id : null;
  const core = choice?.kind === 'core' ? state.pocketCores.find((entry) => entry.id === choice.id) : undefined;
  const embryo = core && toUpperRealm ? {
    ...core, generation: 1, qiPerSec: core.qiPerSec * .62, spiritPerSec: core.spiritPerSec * .62, relicExpPerSec: core.relicExpPerSec * .62,
  } : core;
  const inherited = [...new Set([...(carriedRelic ? [carriedRelic] : []), ...state.permanentRelicIds])];
  const ownedRelics = [...new Set([...base.ownedRelics, ...inherited])];
  const initialEquipment = toUpperRealm ? [...base.equippedRelics, ...(carriedRelic ? [carriedRelic] : [])]
    : carriedRelic ? [carriedRelic] : base.equippedRelics;
  return {
    ...base,
    ...(toUpperRealm ? talentPointGrant(base, realmTalentMilestones(IMMORTAL_REALM_INDEX) + towerTalentMilestones(60)) : {}),
    realmIndex: toUpperRealm ? IMMORTAL_REALM_INDEX : 0,
    unlockedSystems: toUpperRealm ? [...REALMS[IMMORTAL_REALM_INDEX].unlocksSystems] : [...base.unlockedSystems, 'prestige'],
    activeTab: toUpperRealm ? 'prestige' : 'meridian',
    qi: toUpperRealm ? 42_000_000 : base.qi,
    spirit: toUpperRealm ? 9500 : base.spirit,
    spiritStones: toUpperRealm ? 30_000 : base.spiritStones,
    bestTowerWave: toUpperRealm ? 60 : 0, imprintedSweepWave: toUpperRealm ? 60 : 0,
    ownedRelics, ...normalizeEquipment({ realmIndex: toUpperRealm ? IMMORTAL_REALM_INDEX : 0, trials: base.trials },
      ownedRelics, initialEquipment),
    relicSpiritExp: { ...base.relicSpiritExp, ...Object.fromEntries(inherited.map((id) => [id, state.relicSpiritExp[id] ?? 0])) },
    spiritFires: state.spiritFires,
    spiritFire: state.spiritFire,
    reforgeStones: state.reforgeStones,
    relicAffixes: Object.fromEntries(ownedRelics.filter((id) => state.relicAffixes[id]).map((id) => [id, state.relicAffixes[id]])),
    relicInscriptions: Object.fromEntries(inherited.filter((id) => state.relicInscriptions[id]).map((id) => [id, state.relicInscriptions[id]])),
    pocketCores: embryo ? [embryo] : [],
    epochInheritance: choice,
    ascensionCount: state.ascensionCount,
    immortalSource: state.immortalSource,
    immortalTalents: state.immortalTalents,
    ownedStarCores: state.ownedStarCores,
    ownedCurios: state.ownedCurios,
    storyChoices: state.storyChoices,
    storyBossVictories: state.storyBossVictories,
    ...rememberStoryAchievements(state),
    sideQuestProgress: state.sideQuestProgress,
    clearedSpecialFloors: state.clearedSpecialFloors,
    permanentRelicIds: state.permanentRelicIds, starCoreShards: state.starCoreShards,
    arenaGauntletWins: state.arenaGauntletWins,
    daoFruits: state.daoFruits,
    claimedCodexMilestones: state.claimedCodexMilestones,
    farmMutationRecords: state.farmMutationRecords,
    abyssBestWave: state.abyssBestWave,
    immortalRank: state.immortalRank,
    towerPeakWave: towerHistory(state),
    towerRewardWave: state.towerRewardWave,
    towerTokenWave: state.towerTokenWave,
    gacha: state.gacha,
    ...schoolLegacy(state, base),
    defeatedMasters: state.defeatedMasters,
    pendingCuratedPick: state.pendingCuratedPick,
    queuedCuratedPicks: state.queuedCuratedPicks,
    relicStars: { ...base.relicStars, ...Object.fromEntries(inherited.map((id) => [id, state.relicStars[id] ?? 1])) },
    longevityChests: state.longevityChests,
    longevityChestProgressSec: state.longevityChestProgressSec,
    immortalSeekTokens: state.immortalSeekTokens,
    sceneIntrosSeen: state.sceneIntrosSeen,
    discoveredCodex: state.discoveredCodex,
    learnedRecipes: state.learnedRecipes,
    learnedLaws: state.learnedLaws,
    equippedLaws: toUpperRealm ? activeLaws(state).map((law) => law.id) : [],
    mainQuest: state.mainQuest,
    trials: { activeId: null, completed: state.trials.completed },
    caveBlueprint: state.caveBlueprint,
    reincarnationCount: state.reincarnationCount,
    lifeStartCodexCount: state.discoveredCodex.length,
    soundEnabled: state.soundEnabled,
    screenShakeEnabled: state.screenShakeEnabled,
  };
}

export function completeAscension(state: GameState, trial: AscensionTrial, base: GameState): GameState | null {
  if (!state.ascensionTrial || state.realmIndex !== MAHAYANA_REALM_INDEX || trial.strike !== ASCENSION_RITE.lightning.length || trial.hp <= 0) return null;
  const inheritance = validEpochInheritance(state, trial.inheritance);
  const next = resetEpoch(state, base, inheritance, true);
  const era = Math.min(Number.MAX_SAFE_INTEGER, state.ascensionCount + 1);
  const source = ascensionReward(state, trial.insight);
  return {
    ...next, ascensionCount: era, immortalSource: Math.min(Number.MAX_SAFE_INTEGER, next.immortalSource + source),
    discoveredCodex: [...new Set([...next.discoveredCodex, ASCENSION_CODEX_ID])],
    ascensionResult: { success: true, era, source, inheritance: inheritanceLabel(state, inheritance) },
  };
}

export function returnToMortalRealm(state: GameState, base: GameState): GameState | null {
  if (state.realmIndex !== IMMORTAL_REALM_INDEX || !state.ascensionCount || state.ascensionResult || state.refiningTrial || state.refiningResult) return null;
  return resetEpoch(state, base, validEpochInheritance(state, state.epochInheritance), false);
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
  const rank = SOFT_CAPS.immortalRank;
  const eras = SOFT_CAPS.ascensionCount;
  return 1 + .28 * state.immortalRank + .48 * softcap(abyssRewardBand(state) - 1, rank.threshold, rank.exponent) +
    .27 * softcap(Math.max(0, state.ascensionCount - 1), eras.threshold, eras.exponent);
}

export function immortalProtection(state: GameState) {
  const vigor = 1 + .12 * immortalTalentRank(state, 'immortal_vigor');
  return vigor * (state.realmIndex === IMMORTAL_REALM_INDEX ? 2.25 + (astralPower(state) - 1) * .07 : 1);
}

export function recordAbyssProgress(state: GameState, clearedWave: number): Pick<GameState, 'abyssBestWave' | 'immortalSource'> {
  const best = Math.floor(Math.min(Number.MAX_SAFE_INTEGER, clearedWave));
  if (!state.ascensionCount || !Number.isFinite(clearedWave) || best < ABYSS_START || best <= state.abyssBestWave) {
    return { abyssBestWave: state.abyssBestWave, immortalSource: state.immortalSource };
  }
  const advanced = abyssRewardBand({ abyssBestWave: best }) - abyssRewardBand(state);
  const source = Math.floor((advanced * 8 + (state.abyssBestWave < ABYSS_START ? 3 : 0)) * (1 + .15 * state.immortalRank));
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
