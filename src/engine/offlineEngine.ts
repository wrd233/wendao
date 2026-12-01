import { towerBenefits } from './towerProgress';
import { HERB_MAP, towerHerbs } from '../data/herbs';
import { RELICS } from '../data/relicsAndTechniques';
import type { GameState, OfflineSummary, SystemId } from '../types/game';
import { advanceFurnace } from './alchemyEngine';
import { divinedEssence, rollUpperRelic } from './ascensionEngine';
import { advanceClones, emptyCloneReport, hasFurnaceClone } from './cloneEngine';
import { evaluateGameCave } from './caveGrid';
import { mutationBonus, rollFarmMutations } from './farmEngine';
import { creditDaoEssence, lawRules, sweepEssence } from './lawEngine';
import { computeDerivedStats } from './modifierEngine';
import { effectiveDropRate, effectiveSweepWave } from './mathCurves';
import { settleMeridianCultivation } from './meridianEngine';
import { advanceSect, emptySectReport } from './sectEngine';
import { advanceRefining } from './refiningEngine';
import { completePracticeTrial } from './trialEngine';
import { relicSpiritLevel, toxicityDecayPerSec, warmRelic } from './progressionEngine';
import { rememberPillBrewed } from './questEngine';

export const OFFLINE_NOTICE_SEC = 600;
export const FULL_EFFICIENCY_CAP_SEC = OFFLINE_BASE_HOURS * 3600;
export const SWEEP_INTERVAL_SEC = 240;

export interface OfflineApplyResult {
  nextState: Partial<GameState>;
  summary: OfflineSummary;
}

export function offlineEfficiencyCap(state: Pick<GameState, 'daoUpgrades' | 'activeDestinyId' | 'realmIndex' | 'learnedLaws' | 'equippedLaws'> & Parameters<typeof towerBenefits>[0]): number {
  const daoHours = (state.daoUpgrades.dao_offline_extend ?? 0) * OFFLINE_EXTENSION_HOURS;
  const destinyHours = destinyBonuses(state)?.offlineHours ?? 0;
  const mortalCap = Math.min(OFFLINE_MAX_HOURS * 3600, FULL_EFFICIENCY_CAP_SEC + (daoHours + destinyHours) * 3600);
  return mortalCap + ((lawRules(state).offlineHours ?? 0) + towerBenefits(state).offlineHours) * 3600;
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

function seededRandom(seed: number): () => number {
  let value = Math.trunc(seed) >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function calculateOfflineProgress(
  state: GameState,
  rawElapsedSec: number,
  random = seededRandom(state.lastSavedAt),
): OfflineApplyResult {
  const elapsedSec = Number.isFinite(rawElapsedSec) ? Math.max(0, Math.floor(rawElapsedSec)) : 0;
  const effectiveSec = Math.min(elapsedSec, offlineEfficiencyCap(state));
  const condensedSec = (elapsedSec - effectiveSec) * OFFLINE_OVERFLOW_EFFICIENCY;
  const summary: OfflineSummary = {
    elapsedSec, effectiveSec, condensedSec, qiGained: 0, spiritGained: 0, timeDewGained: 0,
    spiritStonesGained: 0, daoEssenceGained: 0, lawBounty: 0, herbsHarvested: {}, mutatedHerbs: {}, relicGrowth: [], relicDrops: [],
    pillsCrafted: {}, sweepRuns: 0, newCodexUnlocked: [], openedMeridians: [], clones: emptyCloneReport(), sect: emptySectReport(), refining: null,
  };
  if (elapsedSec === 0) return { nextState: {}, summary };

  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const rules = stats.lawRules ?? {};
  const warpSeconds = Math.min(effectiveSec, state.timeWarpRemainingSec) * 4;
  const productionSec = (effectiveSec + warpSeconds) * stats.tower.offlineRate;
  const { opened, ...cultivation } = settleMeridianCultivation(state, stats.qiPerSec, productionSec,
    (current) => computeDerivedStats(current, cave).qiPerSec, condensedSec);
  summary.openedMeridians = opened.map((node) => node.name);
  const destiny = destinyBonuses(state);
  const herbs = { ...state.herbs };
  const discovered = new Set(state.discoveredCodex);
  const recordHerb = (id: string, count: number) => {
    herbs[id] = (herbs[id] ?? 0) + count;
    summary.herbsHarvested[id] = (summary.herbsHarvested[id] ?? 0) + count;
    discovered.add(HERB_MAP[id].codexId);
  };

  const farmMutationBonus = mutationBonus(state) + (rules.mutationChance ?? 0) + stats.tower.mutChance;
  const caveGrid = state.caveGrid.map((row, r) => row.map((cell, c) => {
    const herb = cell.buildingId === 'herb_plot' && cell.farm?.herbId ? HERB_MAP[cell.farm.herbId] : null;
    if (!herb || !cell.farm) return cell;
    const cellEval = cave.cells[r][c];
    const progress = cell.farm.progressSec + productionSec * stats.herbGrowthSpeed * cellEval.efficiencyMult;
    const harvests = Math.floor(progress / herb.growthSec);
    if (harvests > 0) {
      recordHerb(herb.id, harvests * (rules.cropCopies ?? 1));
      for (const { id, count } of rollFarmMutations(state, herb, harvests, cellEval.generatesBonusCount, farmMutationBonus, random)) {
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
  for (const id of state.equippedRelics) {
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
    seconds: productionSec, spiritRate: stats.spiritPerSec, spiritMax: stats.spiritMax,
    quality: stats.alchemyQualityBonus, cave, speed: stats.furnaceSpeed, bonusPills: destiny?.bonusPills,
  }, random);
  Object.assign(herbs, furnace.state.herbs);
  furnace.state.discoveredCodex.forEach((id) => discovered.add(id));
  for (const { pillId, count } of furnace.produced) {
    summary.pillsCrafted[pillId] = (summary.pillsCrafted[pillId] ?? 0) + count;
  }

  const owned = new Set(state.ownedRelics);
  const wave = state.imprintedSweepWave;
  if (wave > 0) {
    const regularRuns = Math.floor(effectiveSec / SWEEP_INTERVAL_SEC);
    const runs = regularRuns + (rules.sweepEchoEvery ? Math.floor(regularRuns / rules.sweepEchoEvery) : 0);
    const dropRate = effectiveDropRate(stats.dropRateMultiplier * 1.12 ** (state.daoUpgrades.dao_offline_extend ?? 0));
    summary.sweepRuns = runs;
    summary.spiritStonesGained = Math.floor(runs * (6 + effectiveSweepWave(wave) * 1.7) * dropRate * stats.tower.offlineRate);
    const forage = towerHerbs(wave, !!state.ascensionCount);
    if (forage.length > 0) {
      for (let i = 0; i < Math.floor(runs / 6); i++) recordHerb(forage[Math.floor(random() * forage.length)].id, 1);
    }
    const candidates = RELICS.filter((relic) => !relic.upperRealm && relic.sweepMinWave && wave >= relic.sweepMinWave && !owned.has(relic.id));
    if (candidates.length && runs >= 1 && (runs >= 24 || random() < Math.min(.5, runs * .015 * dropRate))) {
      const picked = candidates[Math.floor(random() * candidates.length)];
      owned.add(picked.id);
      discovered.add(picked.codexId);
      summary.relicDrops.push(picked.id);
    }
    const upperRelic = runs > 0 && rollUpperRelic(state, wave, owned, Math.min(.55, runs * .012), random);
    if (upperRelic) {
      owned.add(upperRelic.id);
      discovered.add(upperRelic.codexId);
      summary.relicDrops.push(upperRelic.id);
    }
  }

  const production: Partial<GameState> = {
    ...furnace.state, ...cultivation, spiritStones: state.spiritStones + summary.spiritStonesGained,
    daoEssence: creditDaoEssence(divinedEssence(state, effectiveSec), sweepEssence(wave, summary.sweepRuns) * stats.tower.offlineRate),
    mainQuest: rememberPillBrewed(state.mainQuest, furnace.produced),
    pillToxicity: Math.max(0, state.pillToxicity - (effectiveSec + warpSeconds) * toxicityDecayPerSec(state)),
    timeWarpRemainingSec: Math.max(0, state.timeWarpRemainingSec - elapsedSec),
    caveGrid, herbs, relicSpiritExp, ownedRelics: [...owned], discoveredCodex: [...discovered],
  };
  const clones = advanceClones({ ...state, ...production }, effectiveSec, stats.dropRateMultiplier);
  summary.clones = { ...clones.report, suppressions: furnace.produced.filter((entry) => entry.suppression).length };

  const dispatched = { ...state, ...production, ...clones.nextState };
  const sect = advanceSect(dispatched, effectiveSec);
  summary.sect = sect.report;
  const refining = advanceRefining(dispatched, effectiveSec);
  summary.refining = refining.result;
  const settled = {
    ...production, ...clones.nextState, ...sect.nextState, ...refining.nextState,
    ...(refining.result && elapsedSec < OFFLINE_NOTICE_SEC ? { refiningResult: refining.result } : {}),
  };
  const completion = completePracticeTrial({ ...state, ...settled });
  const nextState = { ...settled, ...completion?.nextState };
  summary.qiGained = cultivation.qi - state.qi;
  summary.spiritGained = furnace.state.spirit - state.spirit;
  summary.timeDewGained = cultivation.timeDew - state.timeDew;
  summary.daoEssenceGained = (nextState.daoEssence ?? state.daoEssence) - state.daoEssence;
  summary.newCodexUnlocked = (nextState.discoveredCodex ?? []).filter((id) => !state.discoveredCodex.includes(id));
  return { nextState, summary };
}
import { OFFLINE_BASE_HOURS, OFFLINE_EXTENSION_HOURS, OFFLINE_MAX_HOURS, OFFLINE_OVERFLOW_EFFICIENCY } from '../data/balance';
import { destinyBonuses } from '../data/destinies';
