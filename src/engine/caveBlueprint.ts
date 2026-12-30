import { caveWondersUnlocked, pocketUpgradeUnlocked } from './progressionUnlocks';
import { carriesUnusedProof } from './daoInheritanceEngine';
import { canPlaceFootprint } from './caveFootprint';
import { caveBuildCost } from './caveGrid';
import { immortalTalentRank } from '../data/ascension';
import { canBuildCaveBuilding, CAVE_BUILDING_MAP, POCKET_CORE_BUILDING } from '../data/buildings';
import type { CaveBlueprint, CaveCellState, GameState } from '../types/game';

export function buildCaveCell(row: number, col: number, buildingId: string, now: number): CaveCellState {
  return {
    row, col, buildingId, level: 1,
    farm: CAVE_BUILDING_MAP[buildingId].role === 'farm'
      ? { herbId: 'green_spirit_grass', plantedAt: now, progressSec: 0 }
      : undefined,
  };
}

export function canUseCaveBlueprint(state: GameState) {
  return state.unlockedSystems.includes('cave') && ((state.daoUpgrades.dao_cave_blueprint ?? 0) > 0 ||
    immortalTalentRank(state, 'everlasting_chart') > 0 || pocketUpgradeUnlocked(state));
}

export function captureCaveBlueprint(state: GameState): CaveBlueprint | null {
  if (!canUseCaveBlueprint(state)) return null;
  const blueprint = state.caveGrid.map((row) => row.map((cell) => cell.buildingId === POCKET_CORE_BUILDING ? null : cell.buildingId));
  return blueprint.some((row) => row.some(Boolean)) ? blueprint : null;
}

export function planCaveRestoration(state: GameState) {
  const placements: { row: number; col: number; buildingId: string; carriedWonder?: true }[] = [];
  let missing = 0;
  let conflicts = 0;
  let totalCost = 0;
  let cost = 0;
  const blueprint = state.caveBlueprint;
  if (!blueprint || !canUseCaveBlueprint(state)) {
    return { placements, missing, conflicts, totalCost, cost };
  }
  const staged = state.caveGrid.map((row) => [...row]);
  let freeWonderAvailable = carriesUnusedProof(state, 'cave_world');
  blueprint.forEach((row, r) => row.forEach((buildingId, c) => {
    if (!buildingId) return;
    const carriedWonder = freeWonderAvailable && !!CAVE_BUILDING_MAP[buildingId]?.footprint;
    if ((!carriedWonder && !canBuildCaveBuilding(state, buildingId)) ||
        (CAVE_BUILDING_MAP[buildingId].blueprint && !caveWondersUnlocked(state))) return;
    const existing = staged[r]?.[c]?.buildingId;
    if (existing === buildingId) return;
    if (!canPlaceFootprint(staged, buildingId, { row: r, col: c })) {
      conflicts++;
      return;
    }
    const price = carriedWonder ? 0 : caveBuildCost(state, buildingId);
    missing++;
    totalCost += price;
    if (cost + price <= state.spiritStones) {
      placements.push({ row: r, col: c, buildingId, ...(carriedWonder ? { carriedWonder: true } : {}) });
      if (carriedWonder) freeWonderAvailable = false;
      staged[r][c] = buildCaveCell(r, c, buildingId, state.lastSavedAt);
      cost += price;
    }
  }));
  return { placements, missing, conflicts, totalCost, cost };
}

export function restoreCaveBlueprint(state: GameState, now: number) {
  const plan = planCaveRestoration(state);
  if (plan.placements.length === 0) return null;
  const caveGrid = state.caveGrid.map((row) => [...row]);
  const usedProof = plan.placements.some(({ carriedWonder }) => carriedWonder);
  for (const { row, col, buildingId, carriedWonder } of plan.placements) {
    caveGrid[row][col] = { ...buildCaveCell(row, col, buildingId, now), ...(carriedWonder ? { carriedWonder } : {}) };
  }
  return { caveGrid, spiritStones: state.spiritStones - plan.cost, restored: plan.placements.length, cost: plan.cost,
    ...(usedProof ? { daoEvidence: { ...state.daoEvidence, carriedProofSpent: true } } : {}) };
}
