import type { CaveEvalSummary } from './caveGrid';
import { computeDerivedStats } from './modifierEngine';
import { sectElderSpeed } from './sectLegacyEngine';
import { singularityActive } from '../data/singularities';
import { getActiveSynergies } from '../data/codex';
import { immortalTalentRank } from '../data/ascension';
import { destinyBonuses } from '../data/destinies';
import { HERB_MAP, HERBS } from '../data/herbs';
import { readArtifactAggregateBonuses } from './reincarnationArtifactEngine';
import { reconcileCurios } from './curioEngine';
import { evaluateGameCave } from './caveGrid';
import { lawRules } from './lawEngine';
import type { CaveCare, FarmPlotState, GameState, HerbConfig } from '../types/game';
import { legacyUnsealScale } from './phantomEngine';

export function mutationBonus(state: Pick<GameState, 'discoveredCodex' | 'activeDestinyId' | 'realmIndex'>): number {
  const codexBonus = getActiveSynergies(state.discoveredCodex, state.realmIndex)
    .reduce((sum, synergy) => sum + (synergy.mutationChanceBonus ?? 0), 0);
  return codexBonus * legacyUnsealScale(state.realmIndex) + (destinyBonuses(state)?.mutationChance ?? 0);
}

export function mutationChance(herb: HerbConfig, nurturingNeighbors: number, bonus: number): number {
  return herb.mutatesIntoId ? Math.min(.45, (herb.mutationChance ?? .08) + .05 * nurturingNeighbors + bonus) : 0;
}

export function rollMutations(harvests: number, chance: number, random = Math.random): number {
  // Keep an imported backlog of millions of harvests from blocking the game clock.
  if (harvests > 1_000_000) return Math.floor(harvests * chance + random());
  let mutations = 0;
  for (let i = 0; i < harvests; i++) if (random() < chance) mutations++;
  return mutations;
}

type SeedState = Pick<GameState, 'discoveredCodex' | 'ascensionCount' | 'immortalTalents'>;

export function rollFarmMutations(
  state: SeedState & Pick<GameState, 'activeSingularities'>, herb: HerbConfig, harvests: number, neighbors: number, bonus: number, random = Math.random, rate = 1,
): { id: string; count: number }[] {
  const mutations: { id: string; count: number }[] = [];
  if (herb.mutatesIntoId) {
    const count = rollMutations(harvests, Math.min(1, mutationChance(herb, neighbors, bonus) * rate), random);
    if (count > 0) mutations.push({ id: herb.mutatesIntoId, count });
  }
  if (state.ascensionCount && herb.ascendedMutationId) {
    const garden = immortalTalentRank(state, 'heavenly_garden');
    const count = rollMutations(harvests, Math.min(.45, .05 + .04 * neighbors + .12 * garden + bonus), random);
    if (count > 0) mutations.push({ id: herb.ascendedMutationId, count });
  }
  if (singularityActive(state, 'cave_world')) {
    const count = rollMutations(harvests, .30, random);
    if (count > 0) mutations.push({ id: herb.ascendedMutationId ?? herb.mutatesIntoId ?? 'star_purple_lingzhi', count });
  }
  return mutations;
}

export function canPlantHerb(herb: HerbConfig | undefined, state: SeedState & Pick<GameState, 'bazaar'>): herb is HerbConfig {
  return !!herb && (state.bazaar.seeds[herb.id] > 0 || (herb.seedCostStones > 0 &&
    (!herb.upperRealm || (!!state.ascensionCount && immortalTalentRank(state, 'heavenly_garden') > 0)) &&
    (!herb.seedUnlockCodexId || state.discoveredCodex.includes(herb.seedUnlockCodexId))));
}

export function herbSeedPrice(herb: HerbConfig, state: Pick<GameState, 'bazaar'> & Partial<Pick<GameState, 'sectLegacySupplies'>>): number {
  if (herb.id === 'green_spirit_grass' && state.sectLegacySupplies?.grass) return 0;
  return state.bazaar.seeds[herb.id] > 0 ? 0 : herb.seedCostStones;
}

/**
 * 掌天青瓶 5★ 每日免费催熟：
 * - 将所有已栽种灵田瞬间推进至成熟态；
 * - 按当前灵田（或已解锁）最高品阶灵草，额外直赠 1 株极品变异仙草并收录图鉴。
 */
export function applyBottleDailyRipenPatch(state: GameState): { patch: Partial<GameState>; herbName: string } | null {
  if (state.grandTowerScale !== 600 || !state.unlockedSystems.includes('cave')) return null;
  if (!readArtifactAggregateBonuses(state).guaranteedFine) return null;
  let maturedPlots = false;
  let bestCandidate: HerbConfig | null = null;
  const caveGrid = state.caveGrid.map((row) =>
    row.map((cell) => {
      const herb = cell.buildingId === 'herb_plot' && cell.farm?.herbId ? HERB_MAP[cell.farm.herbId] : undefined;
      if (!herb || !cell.farm) return cell;
      if (herb.mutatesIntoId && (!bestCandidate || herb.growthSec >= bestCandidate.growthSec)) {
        bestCandidate = herb;
      }
      if (cell.farm.progressSec < herb.growthSec) {
        maturedPlots = true;
        return { ...cell, farm: { ...cell.farm, progressSec: herb.growthSec } };
      }
      return cell;
    }),
  );
  if (!bestCandidate) {
    for (let i = HERBS.length - 1; i >= 0; i--) {
      const h = HERBS[i];
      if (h.mutatesIntoId && canPlantHerb(h, state)) {
        bestCandidate = h;
        break;
      }
    }
  }
  const mutatedId = bestCandidate?.mutatesIntoId ?? 'star_purple_lingzhi';
  const mutatedHerb = HERB_MAP[mutatedId];
  if (!mutatedHerb) return null;
  const herbs = { ...state.herbs, [mutatedHerb.id]: (state.herbs[mutatedHerb.id] ?? 0) + 1 };
  const discoveredCodex = state.discoveredCodex.includes(mutatedHerb.codexId)
    ? state.discoveredCodex
    : [...state.discoveredCodex, mutatedHerb.codexId];
  return {
    patch: {
      ...(maturedPlots ? { caveGrid } : {}),
      herbs,
      discoveredCodex,
    },
    herbName: mutatedHerb.name,
  };
}

export function infusionCost(qi: number) {
  return Math.max(80, qi * .2);
}

/** 一圈年轮只由留养后实际经过的时间长成，灵田倍率只加速成熟。 */
export const GARDEN_YEAR_SEC = 600;

export function herbRings(seconds: number) {
  const years = Math.floor((seconds + 1e-8) / GARDEN_YEAR_SEC);
  return years >= 1000 ? { years, tier: '千年', aroma: '月魄回香' }
    : years >= 100 ? { years, tier: '百年', aroma: '露凝玉髓' }
    : { years, tier: '留养', aroma: '一叶清露' };
}

/** 在线与闭关共用。手采只等一茬，不积欠产量；留养是从手采队列中也摘出的那一株。 */
export function advanceGarden(
  farm: FarmPlotState, herb: HerbConfig, elapsedSec: number, growth: number, autoGather: boolean,
) {
  const total = farm.progressSec + elapsedSec * growth;
  // 只抹平小数拍在成熟边界上的浮点误差，不把每一步取整。
  const next = Math.round(total / herb.growthSec) * herb.growthSec;
  const progress = Math.abs(total - next) <= 1e-8 ? next : total;
  if (farm.keptSec !== undefined || !autoGather) {
    const held = { ...farm, progressSec: Math.min(herb.growthSec, progress) };
    if (farm.keptSec !== undefined) held.keptSec = farm.keptSec + elapsedSec;
    return { farm: held, harvests: 0 };
  }
  const harvests = Math.floor(progress / herb.growthSec);
  return { farm: { ...farm, progressSec: progress - harvests * herb.growthSec }, harvests };
}

export function caveCareOf(state: Pick<GameState, 'caveCare'>): CaveCare {
  return state.caveCare ?? { autoGather: true, decor: [], gentleSealUsed: false };
}

const AGED_HERB_YEARS = 100;

/** 只采成熟珍株，取一茬和至多两份本草的既有异变物，不越过飞升药种门槛。 */
export function agedHerbYield(farm?: FarmPlotState) {
  if (!farm?.herbId || farm.keptSec === undefined) return null;
  const herb = HERB_MAP[farm.herbId];
  const { years } = herbRings(farm.keptSec);
  if (!herb || farm.progressSec < herb.growthSec || years < AGED_HERB_YEARS) return null;
  const count = years >= 1000 ? 2 : 1;
  return herb.mutatesIntoId ? [{ id: herb.id, count: 1 }, { id: herb.mutatesIntoId, count }]
    : [{ id: herb.id, count: count + 1 }];
}

export type CaveCareAction =
  | { type: 'auto' }
  | { type: 'keep' | 'pluck'; row: number; col: number }
  | { type: 'decor'; id: CaveCare['decor'][number] }
  | { type: 'gather' };

export function tendCave(
  state: GameState, action: CaveCareAction, bonus?: number, random = Math.random,
): Partial<GameState> | null {
  if (!state.unlockedSystems.includes('cave')) return null;
  const care = caveCareOf(state);
  if (action.type === 'auto') return { caveCare: { ...care, autoGather: !care.autoGather } };
  if (action.type === 'decor') {
    const placed = care.decor.includes(action.id);
    if (!placed && care.decor.length >= 2) return null;
    return { caveCare: { ...care, decor: placed
      ? care.decor.filter(id => id !== action.id) : [...care.decor, action.id] } };
  }
  if (action.type === 'keep' || action.type === 'pluck') {
    const { row, col } = action;
    const cell = state.caveGrid[row]?.[col];
    if (cell?.buildingId !== 'herb_plot' || !cell.farm?.herbId) return null;
    const caveGrid = state.caveGrid.map(line => [...line]);
    if (action.type === 'pluck') {
      const yieldList = agedHerbYield(cell.farm);
      if (!yieldList) return null;
      const herbs = { ...state.herbs };
      const known = new Set(state.discoveredCodex);
      for (const { id, count } of yieldList) {
        herbs[id] = (herbs[id] ?? 0) + count;
        known.add(HERB_MAP[id].codexId);
      }
      caveGrid[row][col] = { ...cell, farm: { ...cell.farm, progressSec: 0, keptSec: 0 } };
      return { caveGrid, herbs, discoveredCodex: [...known] };
    }
    const farm = { ...cell.farm };
    if (farm.keptSec !== undefined) delete farm.keptSec;
    else {
      if (state.caveGrid.flat().filter(c => c.farm?.keptSec !== undefined).length >= 2) return null;
      farm.keptSec = 0;
    }
    caveGrid[row][col] = { ...cell, farm };
    return { caveGrid };
  }

  // 手采也按当前位置、法则与全套变异加成结算。仅手采请求需要传入派生值。
  if (care.autoGather || bonus === undefined || action.type !== 'gather') return null;
  const cave = evaluateGameCave(state);
  const copies = lawRules(state).cropCopies ?? 1;
  const herbs = { ...state.herbs };
  const discovered = new Set(state.discoveredCodex);
  const mutations: string[] = [];
  let picked = false;
  const caveGrid = state.caveGrid.map(line => line.map(cell => {
    const farm = cell.farm;
    if (cell.buildingId !== 'herb_plot' || !farm?.herbId || farm.keptSec !== undefined) return cell;
    const herb = HERB_MAP[farm.herbId];
    if (!herb || farm.progressSec < herb.growthSec) return cell;
    picked = true;
    herbs[herb.id] = (herbs[herb.id] ?? 0) + copies;
    discovered.add(herb.codexId);
    const neighbors = cave.cells[cell.row][cell.col].generatesBonusCount;
    for (const { id, count } of rollFarmMutations(state, herb, 1, neighbors, bonus, random)) {
      herbs[id] = (herbs[id] ?? 0) + count;
      discovered.add(HERB_MAP[id].codexId);
      mutations.push(id);
    }
    return { ...cell, farm: { ...farm, progressSec: 0 } };
  }));
  if (!picked) return null;
  // 与自动归仓共享异变履历；仅采得同名药材（如采珍留根）不冒充真实异变。
  return { caveGrid, herbs, ...reconcileCurios({ ...state, discoveredCodex: [...discovered] }, mutations) };
}

/** Compare the actual producing cells to the same plants and buildings at base speed.
 * Mutation is additional plants per harvest, never an extra multiplier on elapsed time. */
export function caveEfficiencyProfile(state: GameState, caveEval: CaveEvalSummary, stats = computeDerivedStats(state, caveEval)) {
  let baseQi = 0, baseGrowth = 0, growth = 0, mutations = 0, natural = 0;
  const work = state.alchemy.batch && !state.alchemy.batch.autoWarm ? 1 : stats.tower.offlineRate;
  const speed = work * stats.herbGrowthSpeed * sectElderSpeed(state);
  for (const { row, col, buildingId, farm } of state.caveGrid.flat()) {
    if (!buildingId) continue;
    const slot = caveEval.cells[row][col];
    baseQi += slot.qiPerSec / slot.efficiencyMult;
    if (buildingId !== 'herb_plot' || farm?.keptSec !== undefined) continue;
    const herb = farm?.herbId && HERB_MAP[farm.herbId];
    if (!herb) continue;
    const perSec = slot.efficiencyMult * speed / herb.growthSec;
    growth += perSec;
    baseGrowth += 1 / herb.growthSec;
    natural += perSec * mutationChance(herb, 0, 0);
    const neighbors = slot.generatesBonusCount;
    let bonus = mutationChance(herb, neighbors, stats.farmMutationBonus);
    if (state.ascensionCount && herb.ascendedMutationId) {
      bonus += Math.min(.45, .05 + .04 * neighbors + .12 * immortalTalentRank(state, 'heavenly_garden') + stats.farmMutationBonus);
    }
    if (singularityActive(state, 'cave_world')) bonus += .30;
    mutations += perSec * bonus;
  }
  const copies = stats.lawRules?.cropCopies ?? 1;
  return {
    qiMultiplier: baseQi ? caveEval.totalQiPerSec / baseQi : 1,
    herbGrowthMultiplier: baseGrowth ? growth / baseGrowth : speed,
    mutationBonus: growth ? (mutations - natural) / growth : stats.farmMutationBonus,
    mutationMultiplier: growth ? 1 + mutations / (growth * copies) : 1,
    herbsPerSec: caveCareOf(state).autoGather ? growth * copies + mutations : 0,
  };
}
