import { caveExpansionUnlocked } from './progressionUnlocks';
import { CAVE_BUILDING_MAP } from '../data/buildings';
import type { CaveCellState, GameState } from '../types/game';
import type { GridPosition } from './caveGrid';

export const CAVE_EXPANSION = { realm: 5, size: 6, stones: 18_000, qi: 480_000 } as const;

export const cavePositionKey = ({ row, col }: GridPosition) => `${row}:${col}`;

export function footprintAt(buildingId: string, origin: GridPosition): GridPosition[] {
  const { rows = 1, cols = 1 } = CAVE_BUILDING_MAP[buildingId].footprint ?? {};
  return Array.from({ length: rows * cols }, (_, index) => ({
    row: origin.row + Math.floor(index / cols), col: origin.col + index % cols,
  }));
}

export function caveOccupants(grid: CaveCellState[][]) {
  const owners = new Map<string, CaveCellState>();
  for (const cell of grid.flat()) {
    if (!cell.buildingId) continue;
    for (const position of footprintAt(cell.buildingId, cell)) owners.set(cavePositionKey(position), cell);
  }
  return owners;
}

function hasValidFootprints(grid: CaveCellState[][]) {
  const seen = new Set<string>();
  for (const cell of grid.flat()) {
    if (!cell.buildingId) continue;
    for (const position of footprintAt(cell.buildingId, cell)) {
      const key = cavePositionKey(position);
      if (!grid[position.row]?.[position.col] || seen.has(key)) return false;
      seen.add(key);
    }
  }
  return true;
}

export function canPlaceFootprint(grid: CaveCellState[][], buildingId: string, origin: GridPosition) {
  const occupied = caveOccupants(grid);
  return footprintAt(buildingId, origin).every((position) =>
    grid[position.row]?.[position.col] && !occupied.has(cavePositionKey(position)));
}

export function withPlacement(grid: CaveCellState[][], cell: CaveCellState) {
  if (!cell.buildingId || !canPlaceFootprint(grid, cell.buildingId, cell)) return null;
  return grid.map((line, row) => row === cell.row ? line.map((old, col) => col === cell.col ? cell : old) : line);
}

export function moveCaveFootprint(grid: CaveCellState[][], origin: GridPosition, target: GridPosition) {
  const occupants = caveOccupants(grid);
  const from = occupants.get(cavePositionKey(origin));
  const targetOwner = occupants.get(cavePositionKey(target));
  if (!from?.buildingId || !grid[target.row]?.[target.col] || cavePositionKey(from) === cavePositionKey(target)) return null;
  const to = targetOwner === from ? grid[target.row][target.col] : targetOwner ?? grid[target.row][target.col];
  const moved = grid.map((line) => [...line]);
  moved[from.row][from.col] = { ...to, row: from.row, col: from.col };
  moved[to.row][to.col] = { ...from, row: to.row, col: to.col };
  return hasValidFootprints(moved) ? moved : null;
}

export function canExpandCave(state: GameState) {
  const { size, stones, qi } = CAVE_EXPANSION;
  return state.caveGrid.length < size && caveExpansionUnlocked(state) && state.spiritStones >= stones && state.qi >= qi;
}

export function expandCave(state: GameState) {
  if (!canExpandCave(state)) return null;
  const { size, stones, qi } = CAVE_EXPANSION;
  const caveGrid = Array.from({ length: size }, (_, row) => Array.from({ length: size }, (_, col) =>
    state.caveGrid[row]?.[col] ?? { row, col, buildingId: null }));
  return { caveGrid, qi: state.qi - qi, spiritStones: state.spiritStones - stones };
}
