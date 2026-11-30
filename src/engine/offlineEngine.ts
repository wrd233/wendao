import { HERBS, HERB_MAP } from '../data/herbs';
import { PILL_MAP } from '../data/pills';
import { RELICS } from '../data/relicsAndTechniques';
import type { GameState, OfflineSummary } from '../types/game';
import { advanceAlchemyBatch, creditAlchemyResult, isKnownRecipe, startAlchemyBatch } from './alchemyEngine';
import { evaluateCaveGrid, hasElementBoost } from './caveGrid';
import { mutationBonus, mutationChance, rollMutations } from './farmEngine';
import { computeDerivedStats } from './modifierEngine';
import { relicSpiritLevel, settleCultivation, toxicityDecayPerSec, warmRelic } from './progressionEngine';

export const OFFLINE_NOTICE_SEC = 600;
export const FULL_EFFICIENCY_CAP_SEC = 12 * 3600;
export const SWEEP_INTERVAL_SEC = 240;
const MAX_OFFLINE_BATCHES = 160;

export interface OfflineApplyResult {
  nextState: Partial<GameState>;
  summary: OfflineSummary;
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
  const effectiveSec = Math.min(elapsedSec, FULL_EFFICIENCY_CAP_SEC);
  const condensedSec = (elapsedSec - effectiveSec) * .35;
  const summary: OfflineSummary = {
    elapsedSec, effectiveSec, condensedSec, qiGained: 0, spiritGained: 0, timeDewGained: 0,
    spiritStonesGained: 0, herbsHarvested: {}, mutatedHerbs: {}, relicGrowth: [], relicDrops: [],
    pillsCrafted: {}, sweepRuns: 0, newCodexUnlocked: [],
  };
  if (elapsedSec === 0) return { nextState: {}, summary };

  const cave = evaluateCaveGrid(state.caveGrid, hasElementBoost(state));
  const stats = computeDerivedStats(state, cave);
  const warpSeconds = Math.min(effectiveSec, state.timeWarpRemainingSec) * 4;
  const productionSec = effectiveSec + warpSeconds;
  const cultivation = settleCultivation(state, stats.qiPerSec, productionSec, condensedSec);
  const spiritGain = Math.max(0, Math.min(stats.spiritMax - state.spirit, stats.spiritPerSec * productionSec));
  const herbs = { ...state.herbs };
  const discovered = new Set(state.discoveredCodex);
  const recordHerb = (id: string, count: number) => {
    herbs[id] = (herbs[id] ?? 0) + count;
    summary.herbsHarvested[id] = (summary.herbsHarvested[id] ?? 0) + count;
    discovered.add(HERB_MAP[id].codexId);
  };

  const farmMutationBonus = mutationBonus(state.discoveredCodex);
  const caveGrid = state.caveGrid.map((row, r) => row.map((cell, c) => {
    const herb = cell.buildingId === 'herb_plot' && cell.farm?.herbId ? HERB_MAP[cell.farm.herbId] : null;
    if (!herb || !cell.farm) return cell;
    const cellEval = cave.cells[r][c];
    const progress = cell.farm.progressSec + productionSec * stats.herbGrowthSpeed * cellEval.efficiencyMult;
    const harvests = Math.floor(progress / herb.growthSec);
    if (harvests > 0) {
      recordHerb(herb.id, harvests);
      if (herb.mutatesIntoId) {
        const chance = mutationChance(herb, cellEval.generatesBonusCount, farmMutationBonus);
        const mutations = rollMutations(harvests, chance, random);
        if (mutations > 0) {
          recordHerb(herb.mutatesIntoId, mutations);
          summary.mutatedHerbs[herb.mutatesIntoId] = (summary.mutatedHerbs[herb.mutatesIntoId] ?? 0) + mutations;
        }
      }
    }
    return { ...cell, farm: { ...cell.farm, progressSec: progress % herb.growthSec } };
  }));

  const relicSpiritExp = { ...state.relicSpiritExp };
  for (const id of state.equippedRelics) {
    const before = relicSpiritExp[id] ?? 0;
    const after = warmRelic(before, cave.swordPoolCount, productionSec);
    if (after <= before) continue;
    relicSpiritExp[id] = after;
    summary.relicGrowth.push({ id, exp: after - before, fromLevel: relicSpiritLevel(before), toLevel: relicSpiritLevel(after) });
  }

  let pills = state.pills;
  let learnedRecipes = state.learnedRecipes;
  let alchemy = state.alchemy;
  let seconds = productionSec;
  for (let i = 0; state.unlockedSystems.includes('alchemy') && i < MAX_OFFLINE_BATCHES && seconds > 0; i++) {
    let batch = alchemy.batch;
    if (!batch && alchemy.autoCraft) {
      const recipe = PILL_MAP[alchemy.selectedRecipeId];
      const started = isKnownRecipe(recipe, learnedRecipes) ? startAlchemyBatch(recipe, alchemy.fireMode, herbs, stats.alchemyQualityBonus, cave) : null;
      if (!started) break;
      batch = started.batch;
      Object.assign(herbs, started.herbs);
    }
    if (!batch) break;
    const advanced = advanceAlchemyBatch(batch, seconds, random);
    alchemy = { ...alchemy, batch: advanced.batch };
    seconds = advanced.remainingSec;
    if (advanced.result) {
      const { pillId, count } = advanced.result;
      const credited = creditAlchemyResult({ herbs, pills, learnedRecipes, discoveredCodex: [...discovered] }, advanced.result);
      ({ pills, learnedRecipes } = credited);
      Object.assign(herbs, credited.herbs);
      credited.discoveredCodex.forEach((id) => discovered.add(id));
      summary.pillsCrafted[pillId] = (summary.pillsCrafted[pillId] ?? 0) + count;
    }
  }

  const owned = new Set(state.ownedRelics);
  const wave = state.imprintedSweepWave;
  if (wave > 0) {
    const runs = Math.floor(effectiveSec / SWEEP_INTERVAL_SEC);
    summary.sweepRuns = runs;
    summary.spiritStonesGained = Math.floor(runs * (6 + Math.min(50, wave) * 1.7) * Math.min(4, stats.dropRateMultiplier));
    const forage = HERBS.filter((herb) => herb.dropWave && herb.dropWave <= wave);
    if (forage.length > 0) {
      for (let i = 0; i < Math.floor(runs / 6); i++) recordHerb(forage[Math.floor(random() * forage.length)].id, 1);
    }
    const candidates = RELICS.filter((relic) => relic.sweepMinWave && wave >= relic.sweepMinWave && !owned.has(relic.id));
    if (candidates.length && runs >= 1 && (runs >= 24 || random() < Math.min(.5, runs * .015 * stats.dropRateMultiplier))) {
      const picked = candidates[Math.floor(random() * candidates.length)];
      owned.add(picked.id);
      discovered.add(picked.codexId);
      summary.relicDrops.push(picked.id);
    }
  }

  summary.qiGained = cultivation.qi - state.qi;
  summary.spiritGained = spiritGain;
  summary.timeDewGained = cultivation.timeDew - state.timeDew;
  summary.newCodexUnlocked = [...discovered].filter((id) => !state.discoveredCodex.includes(id));
  return {
    nextState: {
      ...cultivation, spirit: state.spirit + spiritGain, spiritStones: state.spiritStones + summary.spiritStonesGained,
      pillToxicity: Math.max(0, state.pillToxicity - productionSec * toxicityDecayPerSec(state)),
      timeWarpRemainingSec: Math.max(0, state.timeWarpRemainingSec - elapsedSec),
      caveGrid, herbs, pills, learnedRecipes, alchemy, relicSpiritExp, ownedRelics: [...owned], discoveredCodex: [...discovered],
    },
    summary,
  };
}
