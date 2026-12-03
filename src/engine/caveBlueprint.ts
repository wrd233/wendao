import { caveWondersUnlocked, pocketUpgradeUnlocked } from './progressionUnlocks';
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
  const placements: { row: number; col: number; buildingId: string }[] = [];
  let missing = 0;
  let conflicts = 0;
  let totalCost = 0;
  let cost = 0;
  const blueprint = state.caveBlueprint;
  if (!blueprint || !canUseCaveBlueprint(state)) {
    return { placements, missing, conflicts, totalCost, cost };
  }
  const staged = state.caveGrid.map((row) => [...row]);
  blueprint.forEach((row, r) => row.forEach((buildingId, c) => {
    if (!buildingId || !canBuildCaveBuilding(state, buildingId) || (CAVE_BUILDING_MAP[buildingId].blueprint && !caveWondersUnlocked(state))) return;
    const existing = staged[r]?.[c]?.buildingId;
    if (existing === buildingId) return;
    if (!canPlaceFootprint(staged, buildingId, { row: r, col: c })) {
      conflicts++;
      return;
    }
    const price = caveBuildCost(state, buildingId);
    missing++;
    totalCost += price;
    if (cost + price <= state.spiritStones) {
      placements.push({ row: r, col: c, buildingId });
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
  for (const { row, col, buildingId } of plan.placements) caveGrid[row][col] = buildCaveCell(row, col, buildingId, now);
  return { caveGrid, spiritStones: state.spiritStones - plan.cost, restored: plan.placements.length, cost: plan.cost };
}
