import { advanceTowerAuto } from './towerAutoEngine';
import { carriesUnusedProof } from './daoInheritanceEngine';
import { journeyDaoClues, witnessedDaoClue } from './daoLadderEngine';
import { recordLawProof } from './lawEngine';
import { effectiveRelics } from './gearSetEngine';
import { alchemyFireUnlocked } from './progressionUnlocks';
import { marketTokenMultiplier } from '../data/singularities';
import { alchemyTravelClues, recordAlchemyProof, successfulBrews } from './alchemyEngine';
import { reconcileCurios } from './curioEngine';
import { seededRandom } from '../utils/random';
import { BAZAAR_FREE_REROLLS, BAZAAR_REFRESH_RESET_SEC } from '../data/bazaar';
import { SWEEP_RUNS_PER_TOKEN, SWEEP_TOKEN_MIN_WAVE } from '../data/gacha';
import { OFFLINE_BASE_HOURS, OFFLINE_EXTENSION_HOURS } from '../data/balance';
import { destinyBonuses } from '../data/destinies';
import { LONGEVITY_CHEST_INTERVAL_SEC, longevityChestContents } from '../data/longevity';
import { REALMS } from '../data/realms';
import { towerBenefits } from './towerProgress';
import { HERB_MAP, towerHerbs } from '../data/herbs';
import { RELICS } from '../data/relicsAndTechniques';
import type { GameState, LongevityChestRewards, OfflineSummary, SystemId } from '../types/game';
import { advanceFurnace, alchemyPrivileges } from './alchemyEngine';
import { divinedEssence, rollUpperRelic } from './ascensionEngine';
import { advanceClones, emptyCloneReport, hasFurnaceClone } from './cloneEngine';
import { evaluateGameCave } from './caveGrid';
import { rollFarmMutations } from './farmEngine';
import { creditDaoEssence, lawRules, sweepEssence } from './lawEngine';
import { computeDerivedStats } from './modifierEngine';
import { effectiveDropRate, effectiveSweepWave } from './mathCurves';
import { recordMeridianUse, settleMeridianCultivation } from './meridianEngine';
import { advanceSect, emptySectReport } from './sectEngine';
import { advanceRefining } from './refiningEngine';
import { completePracticeTrial } from './trialEngine';
import { relicSpiritLevel, toxicityDecayPerSec, warmRelic } from './progressionEngine';
import { rememberPillBrewed } from './questEngine';
import { collectRelics } from './equipmentCollection';
import { calamityTokenReward } from './karmaEngine';

export const OFFLINE_NOTICE_SEC = 600;
export const FULL_EFFICIENCY_CAP_SEC = OFFLINE_BASE_HOURS * 3600;
export const SWEEP_INTERVAL_SEC = 240;

export interface OfflineApplyResult {
  nextState: Partial<GameState>;
  summary: OfflineSummary;
}

export function offlineEfficiencyCap(state: Pick<GameState, 'daoUpgrades' | 'activeDestinyId' | 'realmIndex' | 'learnedLaws' | 'equippedLaws' | 'daoTiers' | 'awakenedSingularities' | 'daoEvidence'> & Parameters<typeof towerBenefits>[0]): number {
  const daoHours = (state.daoUpgrades.dao_offline_extend ?? 0) * OFFLINE_EXTENSION_HOURS;
  const destinyHours = destinyBonuses(state)?.offlineHours ?? 0;
  return FULL_EFFICIENCY_CAP_SEC + (daoHours + destinyHours + (lawRules(state).offlineHours ?? 0) +
    towerBenefits(state).offlineHours) * 3600;
}

export function redeemLongevityChests(state: GameState, all = false) {
  const rewards: LongevityChestRewards = {
    count: 0, spiritStones: 0, spirit: 0, mutatedHerbs: {}, timeDew: 0, daoEssence: 0, immortalSeekTokens: 0,
  };
  const longevityChests = { ...state.longevityChests };
  for (const { index } of REALMS) {
    const available = longevityChests[index];
    if (!available) continue;
    const count = all ? available : 1;
    const contents = longevityChestContents(index);
    if (count === available) delete longevityChests[index];
    else longevityChests[index] = available - count;
    rewards.count += count;
    rewards.spiritStones += contents.spiritStones * count;
    rewards.spirit += contents.spirit * count;
    rewards.timeDew += contents.timeDew * count;
    rewards.daoEssence += contents.daoEssence * count;
    rewards.immortalSeekTokens += contents.immortalSeekTokens * count;
    rewards.mutatedHerbs[contents.herbId] = (rewards.mutatedHerbs[contents.herbId] ?? 0) + contents.herbCount * count;
    if (!all) break;
  }
  if (!rewards.count) return null;

  const herbs = { ...state.herbs };
  const discovered = new Set(state.discoveredCodex);
  for (const [id, count] of Object.entries(rewards.mutatedHerbs)) {
    herbs[id] = (herbs[id] ?? 0) + count;
    discovered.add(HERB_MAP[id].codexId);
  }
  const daoEssence = creditDaoEssence(state.daoEssence, rewards.daoEssence);
  rewards.daoEssence = daoEssence - state.daoEssence;
  return {
    rewards,
    nextState: {
      longevityChests, herbs, daoEssence, discoveredCodex: [...discovered],
      spirit: state.spirit + rewards.spirit,
      spiritStones: state.spiritStones + rewards.spiritStones,
      timeDew: state.timeDew + rewards.timeDew,
      immortalSeekTokens: state.immortalSeekTokens + rewards.immortalSeekTokens,
    },
  };
}

export function offlineFollowUps(summary: OfflineSummary, unlocked: readonly SystemId[]) {
  const options: { system: SystemId; label: string; relevant: boolean }[] = [
    { system: 'sect', label: '查看灵脉战况', relevant: !!summary.sect.contestedVeinId },
    { system: 'clones', label: '查收游历信札', relevant: summary.clones.notices.length > 0 },
    { system: 'gear', label: '查看新获古宝', relevant: summary.relicDrops.length > 0 },
    { system: 'refining', label: '查看淬铭法宝', relevant: !!summary.refining?.inscription },
    { system: 'alchemy', label: '用异变灵草试药', relevant: Object.keys(summary.mutatedHerbs).length > 0 },
    { system: 'cave', label: '查看异变灵田', relevant: Object.keys(summary.mutatedHerbs).length > 0 && !unlocked.includes('alchemy') },
  ];
  return options.filter((option) => option.relevant && unlocked.includes(option.system)).slice(0, 2);
}

export function calculateOfflineProgress(
  state: GameState,
  rawElapsedSec: number,
  random = seededRandom(state.lastSavedAt),
  towerPaused = false,
): OfflineApplyResult {
  const elapsedSec = Number.isFinite(rawElapsedSec) ? Math.max(0, Math.floor(rawElapsedSec)) : 0;
  const effectiveSec = Math.min(elapsedSec, offlineEfficiencyCap(state));
  const overflowSec = elapsedSec - effectiveSec;
  const accumulated = state.longevityChestProgressSec + overflowSec;
  const longevityChestsGained = Math.floor(accumulated / LONGEVITY_CHEST_INTERVAL_SEC);
  const longevityChestProgressSec = accumulated % LONGEVITY_CHEST_INTERVAL_SEC;
  const summary: OfflineSummary = {
    elapsedSec, effectiveSec, overflowSec, longevityChestsGained, longevityChestProgressSec, qiGained: 0, spiritGained: 0, timeDewGained: 0,
    spiritStonesGained: 0, daoEssenceGained: 0, immortalSeekTokensGained: 0, lawBounty: 0, herbsHarvested: {}, mutatedHerbs: {}, relicGrowth: [], relicDrops: [],
    pillsCrafted: {}, sweepRuns: 0, newCodexUnlocked: [], openedMeridians: [], clones: emptyCloneReport(), sect: emptySectReport(), refining: null,
  };
  if (elapsedSec === 0) return { nextState: {}, summary };

  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const rules = stats.lawRules ?? {};
  const warpSeconds = Math.min(effectiveSec, state.timeWarpRemainingSec) * 4;
  const productionSec = (effectiveSec + warpSeconds) * stats.tower.offlineRate;
  summary.spiritStonesGained = cave.totalStonesPerSec * productionSec;
  const { opened, ...cultivation } = settleMeridianCultivation(state, stats.qiPerSec, productionSec,
    (current) => computeDerivedStats(current, cave).qiPerSec);
  summary.openedMeridians = opened.map((node) => node.name);
  const destiny = destinyBonuses(state);
  const herbs = { ...state.herbs };
  const discovered = new Set(state.discoveredCodex);
  const recordHerb = (id: string, count: number) => {
    herbs[id] = (herbs[id] ?? 0) + count;
    summary.herbsHarvested[id] = (summary.herbsHarvested[id] ?? 0) + count;
    discovered.add(HERB_MAP[id].codexId);
  };

  let harvestCount = 0;
  const caveGrid = state.caveGrid.map((row, r) => row.map((cell, c) => {
    const herb = cell.buildingId === 'herb_plot' && cell.farm?.herbId ? HERB_MAP[cell.farm.herbId] : null;
    if (!herb || !cell.farm) return cell;
    const cellEval = cave.cells[r][c];
    const progress = cell.farm.progressSec + productionSec * stats.herbGrowthSpeed * cellEval.efficiencyMult;
    const harvests = Math.floor(progress / herb.growthSec);
    if (harvests > 0) {
      harvestCount += harvests;
      recordHerb(herb.id, harvests * (rules.cropCopies ?? 1));
      for (const { id, count } of rollFarmMutations(state, herb, harvests, cellEval.generatesBonusCount, stats.farmMutationBonus, random)) {
        recordHerb(id, count);
        summary.mutatedHerbs[id] = (summary.mutatedHerbs[id] ?? 0) + count;
      }
    }
    return { ...cell, farm: { ...cell.farm, progressSec: progress % herb.growthSec } };
  }));

  const bounty = rules.offlineBounty;
  if (bounty) {
    const windows = Math.floor(effectiveSec / (bounty.intervalHour * 3600));
    for (let window = 0; window < windows; window++) {
      const id = bounty.herbs[Math.floor(random() * bounty.herbs.length)];
      const count = random() < bounty.chance ? bounty.criticalYield : 1;
      recordHerb(id, count);
      summary.lawBounty += count;
    }
  }

  const relicSpiritExp = { ...state.relicSpiritExp };
  for (const id of effectiveRelics(state)) {
    const before = relicSpiritExp[id] ?? 0;
    const after = warmRelic(before, cave.relicExpPerSec * stats.tower.relicRate, productionSec);
    if (after <= before) continue;
    relicSpiritExp[id] = after;
    summary.relicGrowth.push({ id, exp: after - before, fromLevel: relicSpiritLevel(before), toLevel: relicSpiritLevel(after) });
  }

  const furnace = advanceFurnace({
    alchemy: state.alchemy, spirit: state.spirit, herbs, pills: state.pills,
    learnedRecipes: state.learnedRecipes, discoveredCodex: [...discovered],
  }, {
    enabled: state.unlockedSystems.includes('alchemy'), autoGuard: hasFurnaceClone(state),
    seconds: productionSec, spiritRate: stats.spiritPerSec, heatRelief: stats.suppressionHeatRelief,
    quality: stats.alchemyQualityBonus, stableFirstFire: carriesUnusedProof(state, 'alchemy_sage'), cave, speed: stats.furnaceSpeed, spiritFire: alchemyFireUnlocked(state) ? state.spiritFire ?? undefined : undefined, bonusPills: destiny?.bonusPills, privileges: alchemyPrivileges(state),
  }, random);
  Object.assign(herbs, furnace.state.herbs);
  furnace.state.discoveredCodex.forEach((id) => discovered.add(id));
  for (const { pillId, count } of furnace.produced) {
    summary.pillsCrafted[pillId] = (summary.pillsCrafted[pillId] ?? 0) + count;
  }

  const owned = new Set(state.ownedRelics.filter((id) => !state.phantomRelicIds.includes(id)));
  const wave = state.imprintedSweepWave;
  if (wave > 0) {
    const regularRuns = Math.floor(effectiveSec / SWEEP_INTERVAL_SEC);
    const runs = regularRuns + (rules.sweepEchoEvery ? Math.floor(regularRuns / rules.sweepEchoEvery) : 0);
    const dropRate = effectiveDropRate(stats.dropRateMultiplier * 1.12 ** (state.daoUpgrades.dao_offline_extend ?? 0));
    summary.sweepRuns = runs;
    if (wave >= SWEEP_TOKEN_MIN_WAVE) summary.immortalSeekTokensGained = calamityTokenReward(Math.floor(runs / SWEEP_RUNS_PER_TOKEN) * marketTokenMultiplier(state), state.calamityLevel);
    summary.spiritStonesGained += Math.floor(runs * (6 + effectiveSweepWave(wave) * 1.7) * dropRate * stats.tower.offlineRate);
    const forage = towerHerbs(wave, !!state.ascensionCount);
    if (forage.length > 0) {
      for (let i = 0; i < Math.floor(runs / 6); i++) recordHerb(forage[Math.floor(random() * forage.length)].id, 1);
    }
    const candidates = RELICS.filter((relic) => !relic.upperRealm && relic.sweepMinWave && wave >= relic.sweepMinWave && !owned.has(relic.id));
    if (candidates.length && runs >= 1 && (runs >= 24 || random() < Math.min(.5, runs * .015 * dropRate))) {
      const picked = candidates[Math.floor(random() * candidates.length)];
      owned.add(picked.id);
      summary.relicDrops.push(picked.id);
    }
    const upperRelic = runs > 0 && rollUpperRelic(state, wave, owned, Math.min(.55, runs * .012), random);
    if (upperRelic) {
      summary.relicDrops.push(upperRelic.id);
    }
  }

  const astralSchool = state.activeSchoolId === 'xingqiong';
  if (astralSchool) summary.immortalSeekTokensGained = Math.floor(summary.immortalSeekTokensGained * 1.75);
  const resetBazaar = elapsedSec >= BAZAAR_REFRESH_RESET_SEC && state.unlockedSystems.includes('market');
  const bonusRefresh = state.activeSchoolId === 'wanbao' && elapsedSec >= OFFLINE_NOTICE_SEC;
  const production: Partial<GameState> = {
    ...furnace.state, ...cultivation, longevityChestProgressSec,
    longevityChests: longevityChestsGained ? {
      ...state.longevityChests,
      [state.realmIndex]: (state.longevityChests[state.realmIndex] ?? 0) + longevityChestsGained,
    } : state.longevityChests,
    spiritStones: state.spiritStones + summary.spiritStonesGained,
    immortalSeekTokens: state.immortalSeekTokens + summary.immortalSeekTokensGained,
    ...(resetBazaar || bonusRefresh ? {
      bazaar: { ...state.bazaar,
        rerollCount: resetBazaar ? 0 : state.bazaar.rerollCount,
        freeRerolls: Math.max(state.bazaar.freeRerolls, resetBazaar ? BAZAAR_FREE_REROLLS : 0) + Number(bonusRefresh),
      },
    } : {}),
    daoEssence: creditDaoEssence(divinedEssence(state, effectiveSec), sweepEssence(wave, summary.sweepRuns) * stats.tower.offlineRate * (astralSchool ? 1.75 : 1)),
    ...recordAlchemyProof(state, furnace.produced),
    alchemyBrewCount: state.alchemyBrewCount + successfulBrews(furnace.produced),
    mainQuest: rememberPillBrewed(state.mainQuest, furnace.produced),
    pillToxicity: Math.max(0, state.pillToxicity - (effectiveSec + warpSeconds) * toxicityDecayPerSec(state)),
    timeWarpRemainingSec: Math.max(0, state.timeWarpRemainingSec - elapsedSec),
    caveGrid, herbs, relicSpiritExp,
    ...collectRelics({ ...state, discoveredCodex: [...discovered] }, summary.relicDrops),
  };
  const clones = advanceClones({ ...state, ...production }, effectiveSec, stats.dropRateMultiplier, random);
  summary.clones = { ...clones.report, suppressions: furnace.produced.filter((entry) => entry.suppression).length };

  let dispatched = { ...state, ...production, ...clones.nextState };
  dispatched = { ...dispatched, ...recordLawProof(dispatched, [
    ...(harvestCount ? ['emerald_rebirth'] : []),
    ...(cave.relations.some(({ kind }) => kind === 'resonate') ? ['inverted_elements'] : []),
    ...(rules.sweepEchoEvery && summary.sweepRuns > Math.floor(effectiveSec / SWEEP_INTERVAL_SEC) ? ['mirror_imprint'] : []),
    ...(bounty && effectiveSec >= bounty.intervalHour * 3600 || cultivation.timeDew > state.timeDew ? ['sumeru_wheel'] : []),
  ]) };
  if (furnace.usedStableFire) dispatched.daoEvidence = { ...dispatched.daoEvidence, carriedProofSpent: true };
  if (clones.report.towerRuns || furnace.produced.some(({ suppression }) => suppression)) {
    dispatched.daoEvidence = { ...dispatched.daoEvidence, cloneService: true };
  }
  if (cultivation.qi > state.qi) dispatched = { ...dispatched, ...recordMeridianUse(dispatched, 'gathering') };
  if (cave.hasFiveElementCycle) dispatched = { ...dispatched, ...witnessedDaoClue(dispatched, 'meridian_innate', 'cave', random) };
  dispatched = { ...dispatched, ...journeyDaoClues(dispatched, clones.report.trips, random) };
  const clues = alchemyTravelClues(dispatched, Object.keys(summary.mutatedHerbs).length ? 4 : harvestCount, clones.report.trips, random);
  const sect = advanceSect(dispatched, effectiveSec, random);
  summary.sect = sect.report;
  const refining = advanceRefining({ ...dispatched, ...clues }, effectiveSec);
  summary.refining = refining.result;
  const settled = {
    ...production, ...clones.nextState, daoEvidence: dispatched.daoEvidence, ownedStarCores: dispatched.ownedStarCores,
    ...sect.nextState, ...clues, ...refining.nextState,
    ...(refining.result && elapsedSec < OFFLINE_NOTICE_SEC ? { refiningResult: refining.result } : {}),
  };
  const completion = completePracticeTrial({ ...state, ...settled });
  const reconciled = { ...settled, ...completion?.nextState };
  const updated = { ...reconciled, ...reconcileCurios({ ...state, ...reconciled }, Object.keys(summary.mutatedHerbs)) };
  const beforeTower = { ...state, ...updated };
  const tower = towerPaused ? {} : advanceTowerAuto(beforeTower, effectiveSec, stats);
  const nextState = { ...updated, ...tower };
  if (tower.spiritStones !== undefined) summary.spiritStonesGained += tower.spiritStones - beforeTower.spiritStones;
  if (tower.herbs) {
    const id = 'green_spirit_grass';
    summary.herbsHarvested[id] = (summary.herbsHarvested[id] ?? 0) + tower.herbs[id] - (beforeTower.herbs[id] ?? 0);
  }
  summary.qiGained = cultivation.qi - state.qi;
  summary.spiritGained = furnace.state.spirit - state.spirit;
  summary.immortalSeekTokensGained = (nextState.immortalSeekTokens ?? state.immortalSeekTokens) - state.immortalSeekTokens;
  summary.timeDewGained = cultivation.timeDew - state.timeDew;
  summary.daoEssenceGained = (nextState.daoEssence ?? state.daoEssence) - state.daoEssence;
  summary.newCodexUnlocked = (nextState.discoveredCodex ?? []).filter((id) => !state.discoveredCodex.includes(id));
  return { nextState, summary };
}
