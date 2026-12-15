import { suppressionYield } from './towerSuppression';
import { diagnoseOfflineReturn } from './offlineReturnEngine';
import { canSetRetreatIntent, swordVaultBonuses } from './sinkEngine';
import { advanceLivingTower, economySideRoutes } from './towerAutoEngine';
import { advanceStarIdle } from './talentEngine';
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
import { OFFLINE_BASE_HOURS, OFFLINE_EXTENSION_HOURS, OFFLINE_ECONOMY, RETREAT_INTENTS } from '../data/balance';
import { destinyBonuses } from '../data/destinies';
import { LONGEVITY_CHEST_INTERVAL_SEC, longevityChestContents } from '../data/longevity';
import { REALMS, realmSpiritReference } from '../data/realms';
import { towerBenefits, towerIncome } from './towerProgress';
import { HERB_MAP, towerHerbs } from '../data/herbs';
import { RELICS } from '../data/relicsAndTechniques';
import type { ChestFocus, GameState, LongevityChestRewards, OfflineSummary } from '../types/game';
import { advanceFurnace, alchemyPrivileges } from './alchemyEngine';
import { divinedEssence, rollUpperRelic } from './ascensionEngine';
import { advanceClones, emptyCloneReport, hasFurnaceClone } from './cloneEngine';
import { evaluateGameCave } from './caveGrid';
import { rollFarmMutations } from './farmEngine';
import { creditDaoEssence, lawRules, sweepEssence } from './lawEngine';
import { computeDerivedStats } from './modifierEngine';
import { effectiveDropRate, effectiveSweepWave, hyperbolic } from './mathCurves';
import { recordMeridianUse, settleMeridianCultivation } from './meridianEngine';
import { advanceSect, emptySectReport } from './sectEngine';
import { sectElderSpeed } from './sectLegacyEngine';
import { advanceRefining } from './refiningEngine';
import { completePracticeTrial } from './trialEngine';
import { overflowTemper, relicSpiritLevel, dewBonus, toxicityDecayPerSec, warmRelic } from './progressionEngine';
import { rememberPillBrewed } from './questEngine';
import { collectRelics } from './equipmentCollection';
import { calamityTokenReward } from './karmaEngine';

export const OFFLINE_NOTICE_SEC = 600;
export const FULL_EFFICIENCY_CAP_SEC = OFFLINE_BASE_HOURS * 3600;
export const SWEEP_INTERVAL_SEC = OFFLINE_ECONOMY.sweepSeconds;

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

export function redeemLongevityChests(state: GameState, all = false, focus: ChestFocus = 'balanced') {
  const rewards: LongevityChestRewards = {
    count: 0, relicEssence: 0, reforgeStones: 0, spiritStones: 0, spirit: 0, mutatedHerbs: {}, timeDew: 0, daoEssence: 0, immortalSeekTokens: 0,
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
    const canFocus = focus !== 'balanced' && (focus !== 'dao' || index >= 8);
    const converted = canFocus ? Math.floor(contents.spiritStones * .60 * count) : 0;
    rewards.spiritStones += contents.spiritStones * count - converted;
    const extraHerbs = focus === 'herbs' ? Math.floor(converted / (70 + 20 * index)) : 0;
    if (focus === 'dao') rewards.daoEssence += Math.floor(converted / 800);
    if (focus === 'essence') rewards.relicEssence += Math.floor(converted / 80);
    rewards.spirit += contents.spirit * count;
    rewards.timeDew += contents.timeDew * count;
    rewards.daoEssence += contents.daoEssence * count;
    rewards.immortalSeekTokens += contents.immortalSeekTokens * count;
    rewards.mutatedHerbs[contents.herbId] = (rewards.mutatedHerbs[contents.herbId] ?? 0) + contents.herbCount * count + extraHerbs;
    if (!all) break;
  }
  if (!rewards.count) return null;
  const longevityEssenceOpens = state.longevityEssenceOpens + (focus === 'essence' ? rewards.count : 0);
  rewards.reforgeStones = Math.floor(longevityEssenceOpens / 3) - Math.floor(state.longevityEssenceOpens / 3);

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
      relicEssence: state.relicEssence + rewards.relicEssence,
      reforgeStones: state.reforgeStones + rewards.reforgeStones, longevityEssenceOpens,
      spirit: state.spirit + rewards.spirit,
      spiritStones: state.spiritStones + rewards.spiritStones,
      timeDew: state.timeDew + rewards.timeDew,
      immortalSeekTokens: state.immortalSeekTokens + rewards.immortalSeekTokens,
    },
  };
}

export const sideStoneCap = (state: GameState) =>
  towerIncome(state.bestTowerWave) * OFFLINE_ECONOMY.sideShare * 1.40 / OFFLINE_ECONOMY.referenceSeconds;

export function settleSideIncome(state: GameState, seconds: number, cave: number, clones: number, sect: number) {
  const cap = sideStoneCap(state) * seconds;
  const dispatch = clones + sect;
  const cavePaid = Math.min(cave, cap) + state.caveStoneCarry;
  const dispatchPaid = Math.min(dispatch, cap) + state.dispatchStoneCarry;
  const caveOverflow = state.caveStoneOverflow + Math.max(0, cave - cap);
  const dispatchOverflow = state.dispatchStoneOverflow + Math.max(0, dispatch - cap);
  const caveStones = Math.floor(cavePaid);
  const dispatchStones = Math.floor(dispatchPaid);
  const cloneStones = dispatch > 0 ? Math.floor(dispatchStones * clones / dispatch) : 0;
  return {
    caveStones, cloneStones, sectStones: dispatchStones - cloneStones,
    essence: Math.floor(caveOverflow / 80), memoirs: Math.floor(dispatchOverflow / 300),
    progress: { caveStoneCarry: cavePaid % 1, dispatchStoneCarry: dispatchPaid % 1,
      caveStoneOverflow: caveOverflow % 80, dispatchStoneOverflow: dispatchOverflow % 300 },
  };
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
  const intent = canSetRetreatIntent(state, state.retreatIntent) ? state.retreatIntent : 'breakthrough';
  const summary: Omit<OfflineSummary, 'diagnosis'> = {
    sweepBasisWave: Math.min(state.imprintedSweepWave, state.bestTowerWave),
    retreatIntentApplied: intent,
    spiritStonesBreakdown: { sweep: 0, towerAuto: 0, cave: 0, clones: 0, sect: 0 },
    relicEssenceGained: 0, bodyTemperGained: 0, towerAutoFromWave: state.bestTowerWave, towerAutoToWave: state.bestTowerWave,
    towerAutoBlockedWave: state.towerAuto.blockedBossWave, towerAutoAutoRetried: false,
    starPointsGained: 0, starDustGained: 0, bossBreakStacksGained: 0, travelMemoirsGained: 0,
    urgentDispatchSpawned: false, sweepRelicRemnants: 0,
    elapsedSec, effectiveSec, overflowSec, longevityChestsGained, longevityChestProgressSec, qiGained: 0, spiritGained: 0, timeDewGained: 0,
    spiritStonesGained: 0, daoEssenceGained: 0, immortalSeekTokensGained: 0, lawBounty: 0, herbsHarvested: {}, mutatedHerbs: {}, relicGrowth: [], relicDrops: [],
    pillsCrafted: {}, sweepRuns: 0, newCodexUnlocked: [], openedMeridians: [], clones: emptyCloneReport(), sect: emptySectReport(), refining: null,
  };

  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  if (elapsedSec === 0) return { nextState: {}, summary: { ...summary, diagnosis: diagnoseOfflineReturn(state, state, summary, stats) } };
  const rules = stats.lawRules ?? {};
  const treasure = intent === 'treasure';
  const alchemy = intent === 'alchemy';
  const breakthrough = intent === 'breakthrough';
  const sides = economySideRoutes(state, cave.totalStonesPerSec);
  const warpSeconds = Math.min(effectiveSec, state.timeWarpRemainingSec) * 4;
  const productionSec = effectiveSec * stats.tower.offlineRate;
  const dewQi = dewBonus(state, stats.qiPerSec, effectiveSec);
  const { opened, ...cultivation } = settleMeridianCultivation(state, stats.qiPerSec, productionSec,
    (current) => computeDerivedStats(current, cave).qiPerSec, breakthrough);
  summary.openedMeridians = opened.map((node) => node.name);
  const grownQi = cultivation.qi + dewQi;
  const realm = REALMS[state.realmIndex];
  const excess = state.realmIndex >= 2 ? Math.max(0, grownQi - Math.max(state.qi, realm.qiCap)) : 0;
  const temper = overflowTemper(excess, realm.breakthroughReq.qi, breakthrough ? RETREAT_INTENTS.breakthrough.conversion : 1);
  const destiny = destinyBonuses(state);
  const herbs = { ...state.herbs };
  const discovered = new Set(state.discoveredCodex);
  const recordHerb = (id: string, count: number) => {
    herbs[id] = (herbs[id] ?? 0) + count;
    summary.herbsHarvested[id] = (summary.herbsHarvested[id] ?? 0) + count;
    discovered.add(HERB_MAP[id].codexId);
  };

  let harvestCount = 0;
  const farmSpeed = sectElderSpeed(state);
  const caveGrid = state.caveGrid.map((row, r) => row.map((cell, c) => {
    const herb = cell.buildingId === 'herb_plot' && cell.farm?.herbId ? HERB_MAP[cell.farm.herbId] : null;
    if (!herb || !cell.farm) return cell;
    const cellEval = cave.cells[r][c];
    const growth = productionSec * stats.herbGrowthSpeed * cellEval.efficiencyMult;
    const naturalHarvests = Math.floor((cell.farm.progressSec + growth) / herb.growthSec);
    const progress = cell.farm.progressSec + growth * farmSpeed;
    const harvests = Math.floor(progress / herb.growthSec);
    if (harvests > 0) {
      harvestCount += harvests;
      recordHerb(herb.id, harvests * (rules.cropCopies ?? 1));
      const farmRate = alchemy ? RETREAT_INTENTS.alchemy.mutation : 1;
      const mutations = rollFarmMutations(state, herb, naturalHarvests, cellEval.generatesBonusCount, stats.farmMutationBonus, random, farmRate);
      if (harvests > naturalHarvests) mutations.push(...rollFarmMutations(state, herb, harvests - naturalHarvests,
        cellEval.generatesBonusCount, stats.farmMutationBonus, seededRandom(state.lastSavedAt + r * 17 + c), farmRate));
      for (const { id, count } of mutations) {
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
    const after = warmRelic(before, cave.relicExpPerSec * stats.tower.relicRate * swordVaultBonuses(state.swordVaultLevel).warmth, productionSec);
    if (after <= before) continue;
    relicSpiritExp[id] = after;
    summary.relicGrowth.push({ id, exp: after - before, fromLevel: relicSpiritLevel(before), toLevel: relicSpiritLevel(after) });
  }

  const furnace = advanceFurnace({
    alchemy: state.alchemy, spirit: state.spirit, herbs, pills: state.pills,
    learnedRecipes: state.learnedRecipes, discoveredCodex: [...discovered],
  }, {
    enabled: state.unlockedSystems.includes('alchemy'), autoGuard: hasFurnaceClone(state),
    seconds: productionSec, spiritRate: stats.spiritPerSec, spiritReference: realmSpiritReference(state.realmIndex), heatRelief: stats.suppressionHeatRelief,
    quality: stats.alchemyQualityBonus, cave, speed: stats.furnaceSpeed, autoWarmRate: alchemy ? RETREAT_INTENTS.alchemy.furnace : 1, spiritFire: alchemyFireUnlocked(state) ? state.spiritFire ?? undefined : undefined, bonusPills: destiny?.bonusPills, privileges: alchemyPrivileges(state),
  }, random);
  Object.assign(herbs, furnace.state.herbs);
  furnace.state.discoveredCodex.forEach((id) => discovered.add(id));
  for (const { pillId, count } of furnace.produced) {
    summary.pillsCrafted[pillId] = (summary.pillsCrafted[pillId] ?? 0) + count;
  }

  const owned = new Set(state.ownedRelics.filter((id) => !state.phantomRelicIds.includes(id)));
  const wave = summary.sweepBasisWave;
  let { sweepProgressSec, sweepSerial, sweepRelicPity } = state;
  let remnants = 0;
  if (wave > 0) {
    const sweepTime = sweepProgressSec + effectiveSec;
    const regularRuns = Math.floor(sweepTime / SWEEP_INTERVAL_SEC);
    sweepProgressSec = sweepTime % SWEEP_INTERVAL_SEC;
    const runs = regularRuns + (rules.sweepEchoEvery ? Math.floor(regularRuns / rules.sweepEchoEvery) : 0);
    const dropRate = effectiveDropRate(stats.dropRateMultiplier * 1.12 ** (state.daoUpgrades.dao_offline_extend ?? 0));
    summary.sweepRuns = runs;
    if (wave >= SWEEP_TOKEN_MIN_WAVE) summary.immortalSeekTokensGained = calamityTokenReward(Math.floor(runs / SWEEP_RUNS_PER_TOKEN) * marketTokenMultiplier(state), state.calamityLevel);
    const intent = treasure ? RETREAT_INTENTS.treasure.sweep : 1;
    const sync = wave === state.bestTowerWave ? 1 : 1 / 1.15;
    const loot = 1 + .12 * (2 * hyperbolic(dropRate, 1) - 1);
    const perRun = (OFFLINE_ECONOMY.sweepShare - .0125 * sides) * towerIncome(wave) * sync * intent * loot / 120;
    summary.spiritStonesBreakdown.sweep = Math.floor((sweepSerial + runs) * perRun) - Math.floor(sweepSerial * perRun);
    const forage = towerHerbs(wave, !!state.ascensionCount);
    if (forage.length > 0) {
      for (let i = 0; i < Math.floor(runs / 6); i++) recordHerb(forage[Math.floor(random() * forage.length)].id, 1);
    }
    const candidates = RELICS.filter((relic) => !relic.upperRealm && relic.sweepMinWave && wave >= relic.sweepMinWave && !owned.has(relic.id));
    const cap = Math.min(3, Math.max(1, Math.floor(effectiveSec / OFFLINE_ECONOMY.referenceSeconds)));
    for (let i = 0; i < runs; i++) {
      const trial = seededRandom(++sweepSerial);
      sweepRelicPity += 5 / 6 * intent;
      const guaranteed = sweepRelicPity >= 100 - 1e-8;
      const opportunity = sweepSerial % 24 === 0 && trial() < Math.min(.14, .07 * dropRate);
      if (!guaranteed && !opportunity) continue;
      if (guaranteed) sweepRelicPity = Math.max(0, sweepRelicPity - 100);
      if (summary.relicDrops.length < cap) {
        const upper = rollUpperRelic(state, wave, owned, guaranteed ? 1 : .14, trial);
        const picked = upper ?? candidates.splice(Math.floor(trial() * candidates.length), 1)[0];
        if (picked) {
          owned.add(picked.id);
          summary.relicDrops.push(picked.id);
          continue;
        }
      }
      if (guaranteed) remnants++;
    }
  }
  const stars = advanceStarIdle(state, effectiveSec, alchemy ? RETREAT_INTENTS.alchemy.travel : 1);
  const swordIntentTime = state.bossBreakProgressSec + (treasure ? effectiveSec : 0);
  const bossBreakStacks = Math.min(4, state.bossBreakStacks + Math.floor(swordIntentTime / 7200));
  summary.sweepRelicRemnants = remnants;

  const astralSchool = state.activeSchoolId === 'xingqiong';
  if (astralSchool) summary.immortalSeekTokensGained = Math.floor(summary.immortalSeekTokensGained * 1.75);
  const resetBazaar = elapsedSec >= BAZAAR_REFRESH_RESET_SEC && state.unlockedSystems.includes('market');
  const bonusRefresh = state.activeSchoolId === 'wanbao' && elapsedSec >= OFFLINE_NOTICE_SEC;
  const production: Partial<GameState> = {
    ...furnace.state, ...cultivation, ...stars, longevityChestProgressSec,
    qi: grownQi - excess, bodyTemperExp: state.bodyTemperExp + temper, retreatBonusQi: state.retreatBonusQi + dewQi,
    sweepProgressSec, sweepSerial, sweepRelicPity, bossBreakStacks, bossBreakProgressSec: swordIntentTime % 7200,
    relicEssence: state.relicEssence + remnants * (20 + Math.floor(.6 * effectiveSweepWave(wave))),
    reforgeStones: state.reforgeStones + remnants,
    longevityChests: longevityChestsGained ? {
      ...state.longevityChests,
      [state.realmIndex]: (state.longevityChests[state.realmIndex] ?? 0) + longevityChestsGained,
    } : state.longevityChests,
    spiritStones: state.spiritStones + summary.spiritStonesBreakdown.sweep,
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
  const clones = advanceClones({ ...state, ...production }, effectiveSec, stats.dropRateMultiplier, random, alchemy ? RETREAT_INTENTS.alchemy.travel : 1);
  summary.clones = { ...clones.report, suppressions: furnace.produced.filter((entry) => entry.suppression).length };

  let dispatched = { ...state, ...production, ...clones.nextState };
  dispatched = { ...dispatched, ...recordLawProof(dispatched, [
    ...(harvestCount ? ['emerald_rebirth'] : []),
    ...(cave.relations.some(({ kind }) => kind === 'resonate') ? ['inverted_elements'] : []),
    ...(rules.sweepEchoEvery && summary.sweepRuns > Math.floor(effectiveSec / SWEEP_INTERVAL_SEC) ? ['mirror_imprint'] : []),
    ...(bounty && effectiveSec >= bounty.intervalHour * 3600 || cultivation.timeDew > state.timeDew ? ['sumeru_wheel'] : []),
  ]) };
  if (clones.report.towerRuns || furnace.produced.some(({ suppression }) => suppression)) {
    dispatched.daoEvidence = { ...dispatched.daoEvidence, cloneService: true };
  }
  if (cultivation.qi > state.qi) dispatched = { ...dispatched, ...recordMeridianUse(dispatched, 'gathering') };
  if (cave.hasFiveElementCycle) dispatched = { ...dispatched, ...witnessedDaoClue(dispatched, 'meridian_innate', 'cave', random) };
  dispatched = { ...dispatched, ...journeyDaoClues(dispatched, clones.report.trips, random) };
  const clueRate = alchemy ? RETREAT_INTENTS.alchemy.furnace : 1;
  const clues = alchemyTravelClues(dispatched, Object.keys(summary.mutatedHerbs).length ? 4 : harvestCount, clones.report.trips, random, clueRate);
  const sect = advanceSect(dispatched, effectiveSec, random);
  summary.sect = sect.report;
  const side = settleSideIncome(state, effectiveSec, cave.totalStonesPerSec * effectiveSec, clones.report.stones, sect.report.stones);
  summary.spiritStonesBreakdown.cave = side.caveStones;
  summary.spiritStonesBreakdown.clones = side.cloneStones;
  summary.spiritStonesBreakdown.sect = side.sectStones;
  summary.clones.stones = side.cloneStones;
  summary.sect.stones = side.sectStones;
  const refining = advanceRefining({ ...dispatched, ...clues }, effectiveSec);
  summary.refining = refining.result;
  const settled = {
    ...production, ...clones.nextState, daoEvidence: dispatched.daoEvidence, ownedStarCores: dispatched.ownedStarCores,
    ...sect.nextState, ...clues, ...refining.nextState,
    ...side.progress,
    spiritStones: state.spiritStones + summary.spiritStonesBreakdown.sweep + side.caveStones + side.cloneStones + side.sectStones,
    relicEssence: dispatched.relicEssence + side.essence,
    clones: { ...(sect.nextState.clones ?? dispatched.clones), memoirs: dispatched.clones.memoirs + side.memoirs },
    ...(refining.result && elapsedSec < OFFLINE_NOTICE_SEC ? { refiningResult: refining.result } : {}),
  };
  const completion = completePracticeTrial({ ...state, ...settled });
  const reconciled = { ...settled, ...completion?.nextState };
  const updated = { ...reconciled, ...reconcileCurios({ ...state, ...reconciled }, Object.keys(summary.mutatedHerbs)) };
  const beforeTower = { ...state, ...updated };
  const tower = advanceLivingTower(beforeTower, effectiveSec, computeDerivedStats(beforeTower), sides, treasure, towerPaused);
  const nextState = { ...updated, ...tower };
  const after = { ...state, ...nextState };
  summary.spiritStonesBreakdown.towerAuto = after.spiritStones - beforeTower.spiritStones;
  summary.spiritStonesGained = after.spiritStones - state.spiritStones;
  summary.relicEssenceGained = after.relicEssence - state.relicEssence;
  summary.bodyTemperGained = after.bodyTemperExp - state.bodyTemperExp;
  summary.towerAutoToWave = after.bestTowerWave;
  summary.towerAutoBlockedWave = after.towerAuto.blockedBossWave;
  summary.towerAutoAutoRetried = state.towerAuto.mode === 'farm' &&
    (after.towerAuto.mode === 'push' || after.bestTowerWave > state.bestTowerWave);
  summary.starPointsGained = after.talentPointsEarned - state.talentPointsEarned;
  summary.starDustGained = after.starDust - state.starDust;
  summary.bossBreakStacksGained = after.bossBreakStacks - state.bossBreakStacks;
  summary.travelMemoirsGained = after.clones.memoirs - state.clones.memoirs;
  summary.urgentDispatchSpawned = after.clones.urgentNotice !== state.clones.urgentNotice && !!after.clones.urgentNotice;
  if (tower.herbs) {
    for (const [id, count] of Object.entries(tower.herbs)) {
      const gained = count - (beforeTower.herbs[id] ?? 0);
      if (gained > 0) summary.herbsHarvested[id] = (summary.herbsHarvested[id] ?? 0) + gained;
    }
    const wave = beforeTower.towerInk.suppression;
    if (wave !== null) {
      const { material: herb, count } = suppressionYield(wave);
      const gained = tower.herbs[herb] - (beforeTower.herbs[herb] ?? 0);
      if (gained > 0) summary.suppression = { wave, herb, count: gained, rounds: gained / count };
    }
  }
  summary.qiGained = after.qi - state.qi;
  summary.spiritGained = furnace.state.spirit - state.spirit;
  summary.immortalSeekTokensGained = (nextState.immortalSeekTokens ?? state.immortalSeekTokens) - state.immortalSeekTokens;
  summary.timeDewGained = after.timeDew - state.timeDew;
  summary.daoEssenceGained = (nextState.daoEssence ?? state.daoEssence) - state.daoEssence;
  summary.newCodexUnlocked = (nextState.discoveredCodex ?? []).filter((id) => !state.discoveredCodex.includes(id));
  return { nextState, summary: { ...summary, diagnosis: diagnoseOfflineReturn(state, after, summary, computeDerivedStats(after)) } };
}
